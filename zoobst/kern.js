/* Spielkern: Kreise fallen, stapeln sich und verschmelzen. Kennt keine Anzeige und läuft deshalb auch in den Tests.
   Maße in Einheiten: Kiste 330 breit, 410 hoch, x nach rechts, y nach unten, 0 = Rand der Kiste. */
'use strict';
const BREITE = 330, HOEHE = 410, GREIFER_Y = -58, TAKT = 1 / 60, UNTERSCHRITTE = 6;
const SCHWERKRAFT = 1450, REIBUNG = 0.10, FEDERN = 0.16, TRENNTEMPO = 190;
const NACHSCHUB = 0.40;          // Sekunden, bis das nächste Tier am Greifer hängt
const GEDULD = 2.3;              // so lange darf ein Tier über den Rand ragen
const BLITZ_KOSTEN = 20, BLITZ_MAX = 2;   // so oft verschmelzen, bis es einen neuen Blitz gibt
const ABWURF = [0.27, 0.25, 0.21, 0.16, 0.11]; // Häufigkeit der fünf kleinsten Tiere
const punkteFuer = k => k * (k + 1) / 2;       // k = Nummer des entstandenen Tiers (1 = Blaumeise)

function saatAusText(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

class Kern {
  constructor(saat, modus = 'frei') {
    this.saat = saat >>> 0; this.wuerfel = saat >>> 0; this.modus = modus; this.tiere = []; this.nr = 1; this.zeit = 0; this.punkte = 0; this.wuerfe = 0; this.groesstes = 0;
    this.kette = 0; this.ketteRest = 0; this.ladung = 0; this.blitze = 1; this.ende = false; this.bereitIn = 0; this.ereignisse = []; this.gefahr = 0;
    this.aktuell = this.ziehe(); this.danach = this.ziehe();
  }
  zufall() { this.wuerfel = (this.wuerfel + 0x6D2B79F5) >>> 0; let t = this.wuerfel; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  ziehe() { let z = this.zufall(); for (let k = 0; k < ABWURF.length; k++) { z -= ABWURF[k]; if (z < 0) return k; } return 0; }
  grenze(x, k = this.aktuell) { const r = TIERE[k].r; return Math.min(BREITE - r, Math.max(r, x)); }
  neu(k, x, y, teil) { const t = { id: this.nr++, k, x, y, vx: 0, vy: 0, r: TIERE[k].r * teil, alt: 0, gelandet: false, ueber: 0, w: 0, wv: 0, q: 0, qv: 0, qx: 0, qy: 1, froh: 0 }; this.tiere.push(t); this.groesstes = Math.max(this.groesstes, k); return t; }
  wirf(x) {
    if (this.ende || this.bereitIn > 0) return null; const t = this.neu(this.aktuell, this.grenze(x) + (this.wuerfe % 2 ? 0.25 : -0.25), GREIFER_Y, 1); t.vy = 60;
    this.wuerfe++; this.aktuell = this.danach; this.danach = this.ziehe(); this.bereitIn = NACHSCHUB; this.ereignisse.push({ art: 'wurf', k: t.k, x: t.x }); return t;
  }
  zwilling(id) { // das nächste gleiche Tier
    const t = this.tiere.find(a => a.id === id); let z = null, b = Infinity; if (t) for (const a of this.tiere) if (a !== t && a.k === t.k) { const d = Math.hypot(a.x - t.x, a.y - t.y); if (d < b) { b = d; z = a; } } return z;
  }
  hole(id) { // Blitz: der Zwilling springt zum angetippten Tier und beide verschmelzen dort
    const t = this.tiere.find(a => a.id === id), z = this.zwilling(id); if (!t || !z || this.ende || this.blitze < 1) return false;
    this.blitze--; this.verschmelze(t, z, t.x, t.y); return true;
  }
  stoss(t, nx, ny, v) { if (v > 70) { const s = Math.min(1, v / 620); if (s > Math.abs(t.q)) { t.qx = nx; t.qy = ny; } t.qv += s * 7.5; } }
  schritt() {
    const h = TAKT / UNTERSCHRITTE, T = this.tiere, paare = [];
    if (this.ende) return; this.zeit += TAKT; this.bereitIn = Math.max(0, this.bereitIn - TAKT); if (this.ketteRest > 0 && (this.ketteRest -= TAKT) <= 0) this.kette = 0;
    for (const t of T) { t.alt += TAKT; t.froh = Math.max(0, t.froh - TAKT); const R = TIERE[t.k].r; if (t.r < R) t.r = Math.min(R, t.r + R * TAKT * 2.6); }
    let laut = 0, lautK = 0, lautX = 0;
    for (let u = 0; u < UNTERSCHRITTE; u++) {
      for (const t of T) { t.vy += SCHWERKRAFT * h; t.px = t.x; t.py = t.y; t.x += t.vx * h; t.y += t.vy * h; t.dx = 0; t.dy = 0; }
      for (let lauf = 0; lauf < 2; lauf++) {
        for (let i = 0; i < T.length; i++) { const a = T[i];
          for (let j = i + 1; j < T.length; j++) { const b = T[j]; let nx = b.x - a.x, ny = b.y - a.y; const s = a.r + b.r; if (nx > s || nx < -s || ny > s || ny < -s) continue; const d2 = nx * nx + ny * ny; const gleich = a.k === b.k && !a.weg && !b.weg;
            if (d2 >= s * s) { if (gleich && d2 < (s + 0.9) * (s + 0.9)) { a.weg = b.weg = true; paare.push([a, b]); } continue; }
            if (gleich) { a.weg = b.weg = true; paare.push([a, b]); }
            const d = Math.sqrt(d2) || 0.001; nx /= d; ny /= d; const ma = 1 / (a.r * a.r), mb = 1 / (b.r * b.r), tief = (s - d) * 0.92, wa = ma / (ma + mb), wb = 1 - wa;
            if (!lauf) { const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (vn > 0) { if (vn > 90 && !(a.gelandet && b.gelandet && a.alt > 1.5 && b.alt > 1.5 && vn < 160)) { const e = FEDERN * vn; a.vx -= e * wa * nx; a.vy -= e * wa * ny; b.vx += e * wb * nx; b.vy += e * wb * ny; if (vn > laut) { laut = vn; lautK = Math.max(a.k, b.k); lautX = a.x; } this.stoss(a, nx, ny, vn * wa * 1.3); this.stoss(b, nx, ny, vn * wb * 1.3); }
                const vt = -(a.vx - b.vx) * ny + (a.vy - b.vy) * nx, dv = Math.max(-REIBUNG * vn - 2.2, Math.min(REIBUNG * vn + 2.2, vt)); a.vx += dv * wa * ny; a.vy -= dv * wa * nx; b.vx -= dv * wb * ny; b.vy += dv * wb * nx; a.wv += vt / a.r * 0.030; b.wv += vt / b.r * 0.030; } a.gelandet = b.gelandet = true; }
            const ax = nx * tief * wa, ay = ny * tief * wa, bx = nx * tief * wb, by = ny * tief * wb; a.x -= ax; a.y -= ay; a.dx -= ax; a.dy -= ay; b.x += bx; b.y += by; b.dx += bx; b.dy += by; } }
        for (const t of T) { if (t.x < t.r) { t.dx += t.r - t.x; t.x = t.r; if (!lauf && t.vx < -90) { this.stoss(t, 1, 0, -t.vx); t.vx *= -FEDERN; } } else if (t.x > BREITE - t.r) { t.dx += BREITE - t.r - t.x; t.x = BREITE - t.r; if (!lauf && t.vx > 90) { this.stoss(t, 1, 0, t.vx); t.vx *= -FEDERN; } }
          if (t.y > HOEHE - t.r) { t.dy += HOEHE - t.r - t.y; t.y = HOEHE - t.r; if (!lauf) { if (t.vy > 90) { if (t.vy > laut) { laut = t.vy; lautK = t.k; lautX = t.x; } this.stoss(t, 0, 1, t.vy); } t.gelandet = true; const b = Math.min(Math.abs(t.vx), 3.2); t.vx -= Math.sign(t.vx) * b; t.wv += t.vx / t.r * 0.05; } } }
      }
      // Geschwindigkeit aus der Bewegung, aber Auseinanderdrücken wird gebremst, damit beim Wachsen nichts wegspringt
      for (const t of T) { let cx = t.dx / h, cy = t.dy / h; const c = Math.hypot(cx, cy); if (c > 0) { const nx = cx / c, ny = cy / c, vn = t.vx * nx + t.vy * ny; const soll = Math.min(c, Math.max(0, -vn) + TRENNTEMPO * Math.min(1, c / 900)); t.vx += nx * soll; t.vy += ny * soll; } t.vx *= 0.9994; t.vy *= 0.9997; }
    }
    if (laut > 130) this.ereignisse.push({ art: 'aufprall', v: laut, k: lautK, x: lautX });
    for (const [a, b] of paare) this.verschmelze(a, b);
    // Aussehen: Tiere kippen beim Rollen und richten sich wieder auf, beim Aufprall werden sie kurz gestaucht
    for (const t of T) { t.wv += (-26 * t.w - 7.5 * t.wv) * TAKT; t.w = Math.max(-0.85, Math.min(0.85, t.w + t.wv * TAKT)); t.qv += (-520 * t.q - 19 * t.qv) * TAKT; t.q = Math.max(-0.5, Math.min(1, t.q + t.qv * TAKT)); }
    let g = 0; for (const t of T) { if (t.gelandet && t.y - t.r < 0 && t.alt > 0.7) t.ueber += TAKT; else t.ueber = Math.max(0, t.ueber - TAKT * 2.5); g = Math.max(g, t.ueber / GEDULD); } this.gefahr = g;
    if (g >= 1) { this.ende = true; this.ereignisse.push({ art: 'ende' }); }
  }
  verschmelze(a, b, zx, zy) {
    this.tiere = this.tiere.filter(t => t !== a && t !== b); this.kette++; this.ketteRest = 1.15; const mal = Math.min(5, this.kette), geholt = zx !== undefined, x = geholt ? zx : (a.x + b.x) / 2, y = geholt ? zy : (a.y + b.y) / 2, letzte = a.k === TIERE.length - 1, k = letzte ? a.k : a.k + 1; const p = (letzte ? 150 : punkteFuer(k)) * mal; this.punkte += p;
    if (!letzte) { const t = this.neu(k, x, Math.min(y, HOEHE - TIERE[k].r * 0.7), 0.70); t.x = Math.min(BREITE - t.r, Math.max(t.r, t.x)); t.vx = geholt ? 0 : (a.vx + b.vx) * 0.25; t.vy = geholt ? 0 : (a.vy + b.vy) * 0.25; t.gelandet = true; t.alt = 0.2; t.froh = 1.1; t.q = -0.35; t.w = (a.w + b.w) / 2; }
    if (++this.ladung >= BLITZ_KOSTEN) { if (this.blitze < BLITZ_MAX) { this.blitze++; this.ladung = 0; this.ereignisse.push({ art: 'blitzbereit' }); } else this.ladung = BLITZ_KOSTEN; }
    this.ereignisse.push({ art: 'verschmolzen', von: a.k, k, x, y, ax: a.x, ay: a.y, bx: b.x, by: b.y, punkte: p, kette: mal, letzte, geholt });
  }
  packe() { const f = v => Math.round(v * 100) / 100; return { v: 1, saat: this.saat, wuerfel: this.wuerfel, modus: this.modus, zeit: f(this.zeit), punkte: this.punkte, wuerfe: this.wuerfe, groesstes: this.groesstes, ladung: this.ladung, blitze: this.blitze, aktuell: this.aktuell, danach: this.danach, tiere: this.tiere.map(t => [t.k, f(t.x), f(t.y)]) }; }
  static entpacke(d) { // prüft alles, bevor es übernommen wird
    const z = (v, a, b) => typeof v === 'number' && v >= a && v <= b; if (!d || d.v !== 1 || !z(d.saat, 0, 4294967295) || !z(d.wuerfel, 0, 4294967295) || !z(d.punkte, 0, 1e9) || !Array.isArray(d.tiere) || d.tiere.length > 200 || !z(d.aktuell, 0, 4) || !z(d.danach, 0, 4)) return null;
    const k = new Kern(d.saat, d.modus === 'tag' ? 'tag' : 'frei'); k.wuerfel = d.wuerfel; for (const s of ['punkte', 'wuerfe', 'groesstes', 'ladung', 'blitze', 'aktuell', 'danach', 'zeit']) if (z(d[s], 0, 1e9)) k[s] = d[s]; k.groesstes = Math.min(TIERE.length - 1, k.groesstes); k.blitze = Math.min(BLITZ_MAX, k.blitze);
    for (const t of d.tiere) { if (!Array.isArray(t) || !z(t[0], 0, TIERE.length - 1) || !z(t[1], 0, BREITE) || !z(t[2], -400, HOEHE)) return null; const n = k.neu(t[0], t[1], t[2], 1); n.gelandet = true; n.alt = 1; } return k;
  }
}
if (typeof module !== 'undefined') module.exports = { Kern, saatAusText, BREITE, HOEHE, GREIFER_Y, TAKT };
