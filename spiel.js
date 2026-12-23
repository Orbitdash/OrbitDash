/* Orbit Dash 5
   1 Grundlagen   2 Speicher   3 Welten und Figuren   4 Bilder laden   5 Bauplan der Balken
   6 Lauf         7 Zeichnen   8 Oberfläche           9 Start
   Alles läuft auf dem Gerät des Spielers. Es gibt keinen Server und keine fremden Dateien. */
'use strict';

/* ============================== 1 Grundlagen ============================== */
const VERSION = '5.2';
const SEITE = location.hostname.endsWith('github.io') ? location.origin + location.pathname : 'https://muratyilmaz575-alt.github.io/OrbitDash/';

// Das Spielfeld rechnet in Einheiten statt in Pixeln. So fliegt es sich auf jedem Bildschirm gleich.
const FELD_H = 660, FELD_B = 393;
const TAKT = 1 / 120;                 // fester Rechentakt, unabhängig von 60 oder 120 Hz
const SCHWERKRAFT = 715, SPRUNG = 302, FALL_MAX = 440; // weicher Flug wie in Version 4; schwerer wird es nur durch die Balken
const RADIUS = 11, NACHSICHT = 2;     // Trefferfläche der Figur und kleine Kulanz am Balken
const BALKEN_B = 58, BODEN = 58;

const $ = id => document.getElementById(id);
const coins = n => n === 1 ? '1 Coin' : n + ' Coins', punkteText = n => n === 1 ? '1 Punkt' : n + ' Punkte';
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mische = (a, b, t) => a + (b - a) * t;
const wuerfel = (a, b) => a + Math.random() * (b - a); // nur für Effekte, nie für Balken
const wenigBewegung = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Zufall aus Startzahl, Balkennummer und Kanal: gleiche Startzahl ergibt immer dieselbe Strecke
function zufall(saat, nr, kanal) {
  let h = saat ^ Math.imul(nr + 1, 0x9E3779B1) ^ Math.imul(kanal + 1, 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function saatAusText(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const neueSaat = () => (Math.random() * 4294967296) >>> 0;
function tag(vorTagen = 0) { const d = new Date(); d.setDate(d.getDate() - vorTagen); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const tagSchoen = t => { const [j, m, d] = t.split('-').map(Number); return new Date(j, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }); };

/* ============================== 2 Speicher ============================== */
// Gleiche Schlüssel wie in Version 4: Coins, Rekord, Figuren und Welten bleiben erhalten.
const SCHLUESSEL = 'orbit_tap_v2', NAMENSCHLUESSEL = 'orbit_tap_player_name';
const ablage = { // funktioniert auch, wenn der Browser das Speichern verbietet
  geht: true,
  lies(k) { try { return localStorage.getItem(k); } catch (e) { this.geht = false; return null; } },
  schreib(k, v) { try { localStorage.setItem(k, v); this.geht = true; } catch (e) { this.geht = false; } }
};
const ganz = (v, d = 0) => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : d;

function pruefeStand(d) {
  d = d && typeof d === 'object' ? d : {};
  const liste = (v, alle, muss) => { const r = Array.isArray(v) ? v.filter(k => alle.some(a => a.key === k)) : []; if (!r.includes(muss)) r.unshift(muss); return [...new Set(r)]; };
  const alles = d.erfinder === true, alleKeys = l => l.map(a => a.key);
  const s = {
    erfinder: alles, coins: ganz(d.coins), best: ganz(d.best), sound: d.sound !== false, music: d.music !== false, vib: d.vib !== false, ruhig: d.ruhig === true,
    unlockedThemes: alles ? alleKeys(WELTEN) : liste(d.unlockedThemes, WELTEN, 'neon'), unlockedSkins: alles ? alleKeys(FIGUREN) : liste(d.unlockedSkins, FIGUREN, 'orb'), dailyBest: {},
    laeufe: (Array.isArray(d.laeufe) ? d.laeufe : []).filter(l => l && ganz(l.p) > 0).map(l => ({ p: ganz(l.p), c: ganz(l.c), d: String(l.d || '').slice(0, 10), m: ['daily', 'duell'].includes(l.m) ? l.m : 'normal' })).slice(0, 10),
    duelle: (Array.isArray(d.duelle) ? d.duelle : []).filter(u => u && Number.isFinite(+u.saat)).map(u => ({ saat: u.saat >>> 0, name: String(u.name || 'Freund').slice(0, 18), punkte: ganz(u.punkte), meine: ganz(u.meine), gespielt: !!u.gespielt })).slice(0, 20),
    serie: ganz(d.serie), dailyZuletzt: typeof d.dailyZuletzt === 'string' ? d.dailyZuletzt : '', dailyVersuche: ganz(d.dailyVersuche), runden: ganz(d.runden)
  };
  s.theme = s.unlockedThemes.includes(d.theme) ? d.theme : 'neon';
  s.skin = s.unlockedSkins.includes(d.skin) ? d.skin : 'orb';
  if (d.dailyBest && typeof d.dailyBest === 'object') Object.keys(d.dailyBest).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-60).forEach(k => { s.dailyBest[k] = ganz(d.dailyBest[k]); });
  return s;
}
function ladeStand() { let d = {}; try { d = JSON.parse(ablage.lies(SCHLUESSEL) || '{}'); } catch (e) {} return pruefeStand(d); }
const speichere = () => ablage.schreib(SCHLUESSEL, JSON.stringify(stand));
const spielerName = () => (ablage.lies(NAMENSCHLUESSEL) || '').trim().slice(0, 18);

/* ============================== 3 Welten und Figuren ============================== */
// Ebenen: [Bild, Abstand der Oberkante vom unteren Rand, Höhe, Breite, Tempo]. Tempo 1 = so schnell wie die Balken.
const WELTEN = [
  { key: 'neon', name: 'Neon Sky', klasse: 'Gewöhnlich', preis: 0, bild: 'neon', balken: ['balken-neon0', 'balken-neon1'], daempfung: 0.24, grund: '#130f38', funken: '#7fefff',
    ebenen: [['neon-fern', 455, 450, 1260, 0.07], ['neon-mitte', 178, 230, 1300, 0.30]], boden: ['neon-nah', 127, 150, 900, 1] },
  { key: 'nature', name: 'Natur', klasse: 'Gewöhnlich', preis: 300, bild: 'natur', balken: ['balken-natur'], daempfung: 0, grund: '#6f97b4', funken: '#fff2a8',
    ebenen: [['natur-wolken', 575, 330, 1500, 0.03], ['natur-fern', 410, 380, 1260, 0.07], ['natur-mitte', 196, 210, 1300, 0.30]], boden: ['natur-nah', 98, 120, 900, 1] },
  { key: 'lava', name: 'Lava', klasse: 'Selten', preis: 650, bild: 'lava', balken: ['balken-lava'], daempfung: 0.08, grund: '#230a08', funken: '#ffb14a',
    ebenen: [['lava-wolken', 672, 360, 1500, 0.03], ['lava-fern', 420, 385, 1260, 0.07], ['lava-mitte', 196, 210, 1300, 0.30]], boden: ['lava-nah', 98, 120, 900, 1] },
  { key: 'ice', name: 'Ice World', klasse: 'Episch', preis: 850, bild: 'eis', balken: ['balken-eis'], daempfung: 0.17, grund: '#1c5570', funken: '#d6fbff',
    ebenen: [['eis-fern', 410, 380, 1260, 0.07], ['eis-mitte', 196, 210, 1300, 0.30]], boden: ['eis-nah', 116, 130, 900, 1] },
  { key: 'sunset', name: 'Sunset', klasse: 'Legendär', preis: 1300, bild: 'abend', balken: ['balken-abend'], daempfung: 0.05, grund: '#a75a30', funken: '#ffd9a0',
    ebenen: [['abend-wolken', 610, 330, 1500, 0.03], ['abend-fern', 420, 335, 1260, 0.07], ['abend-mitte', 218, 210, 1300, 0.30]], boden: ['abend-nah', 172, 190, 900, 1] }
];
const FIGUREN = [
  { key: 'orb', name: 'Orb', klasse: 'Gewöhnlich', preis: 0, bilder: 24, tempo: 16, schweif: ['#e9fbff', '#4fb8ff', '#1d5dff'] },
  { key: 'comet', name: 'Comet', klasse: 'Gewöhnlich', preis: 250, bilder: 24, tempo: 14, schweif: ['#fff1b0', '#ff9a2e', '#e2321a'], feuer: true },
  { key: 'cube', name: 'Cube', klasse: 'Selten', preis: 450, bilder: 20, tempo: 15, schweif: ['#f2ffff', '#5fe9ff', '#1384d6'] },
  { key: 'star', name: 'Star', klasse: 'Episch', preis: 750, bilder: 24, tempo: 14, schweif: ['#fffbe0', '#ffd84a', '#f08a00'], funkeln: true },
  { key: 'ufo', name: 'UFO', klasse: 'Legendär', preis: 1100, bilder: 24, tempo: 16, schweif: ['#f1e9ff', '#a98bff', '#3fd9ff'], strahl: true }
];
const welt = () => WELTEN.find(w => w.key === stand.theme) || WELTEN[0];
const figurArt = () => FIGUREN.find(f => f.key === stand.skin) || FIGUREN[0];

// Erfundene Gegner für die Offline-Rangliste
const RIVALEN = {
  de: [['BERLIN-X', 62], ['HESSEN-ONE', 55], ['MUC-TAP', 48], ['KÖLN-FLOW', 41], ['FRANKFURT', 36], ['NEON-TR', 31], ['RUHRPOTT', 27], ['HAMBURG', 23], ['STUTTGART', 20], ['BREMEN', 17]],
  welt: [['NEON-KAI', 87], ['LUNA', 73], ['SKYBIT', 64], ['TAPKING', 58], ['ORBIT-X', 51], ['MIRA', 45], ['NOAH', 39], ['ZARA', 34], ['PIXEL', 29], ['JUNO', 24]]
};

let stand = ladeStand();

/* ============================== 4 Bilder laden ============================== */
const bildLager = new Map();
function daempfe(g, name, c) { // Hintergründe etwas abdunkeln, damit Balken und Figur klar davor stehen
  const w = WELTEN.find(w => name.startsWith(w.bild + '-')); if (!w || !w.daempfung || name === w.boden[0]) return;
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = w.daempfung; g.fillStyle = '#05061c'; g.fillRect(0, 0, c.width, c.height);
}
function hole(name) {
  if (bildLager.has(name)) return bildLager.get(name);
  const e = { ok: false, bild: null, b: 0, h: 0, fertig: null };
  e.fertig = new Promise(gut => {
    const im = new Image();
    im.onload = () => { // in eine eigene Fläche kopieren: dann ruckelt beim Spielen nichts nach
      try { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); daempfe(g, name, c); e.bild = c; } catch (x) { e.bild = im; }
      e.b = im.naturalWidth; e.h = im.naturalHeight; e.ok = true; gut(e);
    };
    im.onerror = () => { bildLager.delete(name); gut(e); };
    im.src = 'bilder/' + name + '.webp';
  });
  bildLager.set(name, e); return e;
}
function weltBilder(w) {
  const l = [w.bild + '-himmel', ...w.ebenen.map(e => e[0]), w.boden[0], ...w.balken];
  if (w.key === 'neon') l.push('neon-planet'); if (w.key === 'ice') l.push('eis-licht1', 'eis-licht2');
  return l;
}
const grundBilder = () => ['fig-' + stand.skin, 'coin', 'extras'];
async function ladeAlles(namen, melde) {
  let da = 0; const n = namen.length;
  const erg = await Promise.all(namen.map(k => hole(k).fertig.then(e => { da++; if (melde) melde(Math.round(da / n * 100)); return e.ok; })));
  return erg.every(Boolean);
}
function raeumeAuf() { // nicht gebrauchte Welten freigeben, damit ältere Handys genug Speicher haben
  const behalten = new Set([...weltBilder(welt()), ...grundBilder()]);
  for (const k of [...bildLager.keys()]) if (!behalten.has(k) && !k.startsWith('fig-')) bildLager.delete(k);
}

/* ============================== 5 Bauplan der Balken ============================== */
// Tempo und Lücke hängen nur von der Balkennummer ab. Der Abstand wird als Weg festgelegt, nicht als Zeit:
// Eine Zeitlupe kann die Balken deshalb nie mehr zusammenschieben.
const START_WEG = 330, DREI_LUFT = 4, DREI_STUFE = 16, DREI_PLUS = 24;
const tempoFuer = n => 160 + 130 * (1 - Math.exp(-n / 30));   // Einheiten je Sekunde
const lueckeFuer = n => 100 + 18 * Math.exp(-n / 30) + 24 * Math.exp(-n / 6); // Höhe der Öffnung: 142 am Anfang, 117 bei Balken 10, 105 bei Balken 40
const taktFuer = n => 1.05 + 0.23 * Math.exp(-n / 18);        // Sekunden von Balken zu Balken
const weiteFuer = n => 60 + 32 * (1 - Math.exp(-n / 14));     // wie weit die Öffnung wandert
const stufeFuer = n => 90 + 52 * (1 - Math.exp(-n / 17));     // größter Höhenunterschied zum vorigen Balken

function bauplan(saat) {
  let nr = 0, x = START_WEG, y = 0, sperre = 0, seitSchild = 99, bisExtra = 6 + Math.floor(zufall(saat, 0, 90) * 3);
  return () => {
    const i = nr++, z = k => zufall(saat, i, k);
    const drei = i >= 14 && sperre <= 0 && z(0) < 0.10;
    sperre = drei ? 11 + Math.floor(z(1) * 5) : sperre - 1;
    const luecke = lueckeFuer(i) + (drei ? DREI_PLUS : 0), weite = weiteFuer(i) * (i === 0 ? 0.3 : 1), grenze = stufeFuer(i);
    const ein = klemme(klemme((z(2) * 2 - 1) * weite, y - grenze, y + grenze), -weite, weite);
    const richtung = ein > 26 ? -1 : ein < -26 ? 1 : z(3) < 0.5 ? -1 : 1;
    const saeulen = drei ? [0, 1, 2].map(j => ({ x: x + j * (BALKEN_B + DREI_LUFT), y: ein + richtung * j * DREI_STUFE })) : [{ x, y: ein }];
    const laenge = drei ? 3 * BALKEN_B + 2 * DREI_LUFT : BALKEN_B, aus = saeulen[saeulen.length - 1].y;
    const frei = tempoFuer(i) * taktFuer(i) - BALKEN_B;
    const b = { nr: i, x, laenge, luecke, drei, saeulen, passiert: false, farbe: i % 2, blitz: 0, muenze: null, extra: null };
    // Extras sitzen mitten in der Öffnung
    bisExtra--; seitSchild++;
    if (bisExtra <= 0 && !drei) {
      const w = z(8); let art = w < 0.76 ? 'doppelt' : 'zeitlupe';
      if (i >= 18 && seitSchild >= 30 && z(10) < 0.42) { art = 'schild'; seitSchild = 0; }
      b.extra = { art, x: x + laenge / 2, y: ein, weg: false }; bisExtra = 8 + Math.floor(z(9) * 4);
    }
    // Münze: mal bequem in der Mitte, mal mutig am Rand. Jede fünfte ist eine große.
    const mutig = i >= 8 && z(4) < 0.46, versatz = mutig ? (z(5) < 0.5 ? -1 : 1) * luecke * mische(0.20, 0.31, z(6)) : (z(6) * 2 - 1) * luecke * 0.12;
    const ort = b.extra ? 2 : z(7) < 0.62 ? 1 : z(7) < 0.81 ? 0 : 2, mitte = saeulen[drei ? 1 : 0];
    b.muenze = { x: ort === 1 ? x + laenge / 2 : ort === 0 ? x - 36 : x + laenge + Math.min(44, frei * 0.4), y: (ort === 1 ? mitte.y : ort === 0 ? ein : aus) + versatz * (ort === 1 ? 1 : 0.6), wert: i % 5 === 4 ? 3 : 1, weg: false };
    x += laenge + frei; y = aus;
    return b;
  };
}

/* ============================== 6 Lauf ============================== */
const lauf = { status: 'laden', modus: 'normal', saat: 0, duell: null, fern: 0, fernAlt: 0, punkte: 0, coins: 0, tempo: 160, bremse: 1, zeit: 0, balken: [], naechster: null, rekordVorher: 0, rekordGemeldet: false, serie: 0, crash: 0, grund: '' };
const fig = { y: 0, yAlt: 0, vy: 0, dreh: 0, druck: 0, schild: false, schutz: 0, schutzBalken: null };
const extra = { zeitlupe: 0, doppelt: 0 };
const ZEITLUPE = 4.4, DOPPELT = 7, ZEITLUPE_TEMPO = 0.55;

function neuerLauf(modus = 'normal', saat = neueSaat(), duell = null, mitSprung = false) {
  Object.assign(lauf, { status: 'lauf', modus, saat: saat >>> 0, duell, fern: 0, fernAlt: 0, punkte: 0, coins: 0, tempo: tempoFuer(0), bremse: 1, zeit: 0, balken: [], naechster: bauplan(saat >>> 0), rekordVorher: stand.best, rekordGemeldet: false, serie: 0, crash: 0, grund: '', wartet: !mitSprung });
  Object.assign(fig, { y: 0, yAlt: 0, vy: 0, dreh: 0, druck: 0, schild: false, schutz: 0, schutzBalken: null });
  extra.zeitlupe = extra.doppelt = 0; teilchen.length = 0; ringe.length = 0; zettel.length = 0; spur.length = 0;
  if (modus === 'daily') {
    const h = tag(); if (stand.dailyZuletzt !== h) { stand.serie = stand.dailyZuletzt === tag(1) ? stand.serie + 1 : 1; stand.dailyZuletzt = h; stand.dailyVersuche = 0; } stand.dailyVersuche++;
  }
  Ton.farbe('normal'); Ton.kraft(0.16);
  zeigeLage(null); document.body.classList.toggle('wartet', lauf.wartet); document.body.classList.remove('zeitlupe'); zeigeStand();
  if (mitSprung) tippen();
}

function tippen() {
  if (lauf.status !== 'lauf') return;
  if (lauf.wartet) { lauf.wartet = false; document.body.classList.remove('wartet'); }
  fig.vy = -SPRUNG; fig.druck = 1; Ton.effekt('flug');
  const f = figurArt();
  for (let i = 0; i < 5; i++) teilchen.push({ x: lauf.fern - 6, y: fig.y + 8, vx: wuerfel(-60, 10), vy: wuerfel(40, 120), leben: 0.42, alter: 0, g: wuerfel(3, 6), farbe: f.schweif[1] });
}

// Kreis gegen Balken: geprüft wird genau die Fläche, die man sieht
function beruehrt(b, y) {
  for (const s of b.saeulen) {
    const dx = lauf.fern < s.x ? s.x - lauf.fern : lauf.fern > s.x + BALKEN_B ? lauf.fern - s.x - BALKEN_B : 0;
    if (dx >= RADIUS) continue;
    const r = Math.sqrt(RADIUS * RADIUS - dx * dx) - NACHSICHT, oben = s.y - b.luecke / 2, unten = s.y + b.luecke / 2;
    if (y - r < oben) return { oben, unten, r, seite: -1 };
    if (y + r > unten) return { oben, unten, r, seite: 1 };
  }
  return null;
}

function schritt(dt) {
  lauf.fernAlt = lauf.fern; fig.yAlt = fig.y; lauf.zeit += dt;
  if (lauf.status === 'crash' || lauf.status === 'ende') { // Figur trudelt aus, die Welt rollt aus
    lauf.crash += dt; lauf.fern += lauf.tempo * lauf.bremse * Math.exp(-lauf.crash * 7) * dt;
    fig.vy = Math.min(fig.vy + SCHWERKRAFT * 1.25 * dt, 700); fig.y += fig.vy * dt; fig.dreh += 7 * dt;
    if (fig.y > bodenY()) { fig.y = bodenY(); fig.vy = Math.abs(fig.vy) < 60 ? 0 : fig.vy * -0.32; fig.dreh = mische(fig.dreh, Math.round(fig.dreh / 6.2832) * 6.2832, 0.06); }
    return;
  }
  if (lauf.status !== 'lauf') return;
  if (lauf.wartet) { lauf.fern = 0; fig.y = Math.sin(lauf.zeit * 3.4) * 9; fig.vy = 0; fig.dreh = 0; baueWeiter(); return; }

  // Tempo: steigt sanft. In der Zeitlupe läuft nur die Welt langsamer, die Figur fliegt immer gleich
  extra.zeitlupe = Math.max(0, extra.zeitlupe - dt); extra.doppelt = Math.max(0, extra.doppelt - dt); fig.schutz = Math.max(0, fig.schutz - dt);
  lauf.bremse += ((extra.zeitlupe > 0 ? ZEITLUPE_TEMPO : 1) - lauf.bremse) * Math.min(1, dt * 7);
  lauf.tempo += (tempoFuer(lauf.punkte) - lauf.tempo) * Math.min(1, dt * 3);
  lauf.fern += lauf.tempo * lauf.bremse * dt;

  fig.vy = Math.min(fig.vy + SCHWERKRAFT * dt, FALL_MAX); fig.y += fig.vy * dt; fig.druck = Math.max(0, fig.druck - dt * 5);
  fig.dreh += (klemme(fig.vy / 700, -0.42, 0.75) - fig.dreh) * Math.min(1, dt * (fig.vy < 0 ? 18 : 6));
  const decke = -feldMitte() + 14; if (fig.y < decke) { fig.y = decke; fig.vy = Math.max(fig.vy, 0); } // oben nur anstoßen, nicht verlieren
  baueWeiter();

  for (const b of lauf.balken) {
    if (b.x - lauf.fern > 60) break;
    if (b.muenze && !b.muenze.weg && Math.hypot(b.muenze.x - lauf.fern, b.muenze.y - fig.y) < RADIUS + 13) nimmMuenze(b.muenze);
    if (b.extra && !b.extra.weg && Math.hypot(b.extra.x - lauf.fern, b.extra.y - fig.y) < RADIUS + 16) nimmExtra(b.extra);
    if (!b.passiert) {
      const t = beruehrt(b, fig.y);
      if (t) {
        if (fig.schild) nutzeSchild(b, t);
        if (fig.schutzBalken === b || fig.schutz > 0) { // geschützt: an der Kante entlanggleiten statt verlieren
          fig.y = klemme(fig.y, t.oben + t.r, t.unten - t.r); fig.vy = t.seite < 0 ? Math.max(fig.vy, 40) : Math.min(fig.vy, -150);
        } else return absturz('balken');
      }
      if (b.x + b.laenge < lauf.fern) { b.passiert = true; punkt(b); }
    }
  }
  if (fig.y > bodenY()) {
    if (fig.schild || fig.schutz > 0) { if (fig.schild) nutzeSchild(null, null); fig.y = bodenY(); fig.vy = -SPRUNG * 1.25; }
    else return absturz('boden');
  }
}
function baueWeiter() {
  const sicht = Math.max(feldB, 420) + 420;
  while (!lauf.balken.length || lauf.balken[lauf.balken.length - 1].x - lauf.fern < sicht) lauf.balken.push(lauf.naechster());
  while (lauf.balken.length && lauf.balken[0].x + lauf.balken[0].laenge - lauf.fern < -figX() - 60) lauf.balken.shift();
}

function punkt(b) {
  lauf.punkte++; b.blitz = 1; stand.best = Math.max(stand.best, lauf.punkte); if (fig.schutzBalken === b) { fig.schutzBalken = null; fig.schutz = 0.25; }
  Ton.effekt('punkt', lauf.punkte - 1); Ton.kraft(klemme(0.16 + lauf.punkte / 26, 0, 1)); zeigeStand(true);
  if (!lauf.rekordGemeldet && lauf.rekordVorher > 0 && lauf.punkte > lauf.rekordVorher) {
    lauf.rekordGemeldet = true; ansage('Neuer Rekord'); Ton.effekt('rekord'); funkenregen(lauf.fern, fig.y, ['#fff3b0', '#ffd84a', welt().funken], 34, 210);
  } else if (lauf.duell && lauf.punkte === lauf.duell.punkte + 1) { ansage('Duell gewonnen, weiter!'); Ton.effekt('rekord'); } else if (lauf.punkte % 10 === 0) ansage(lauf.punkte + ' Punkte');
}
function nimmMuenze(m) {
  m.weg = true; const w = m.wert * (extra.doppelt > 0 ? 2 : 1); lauf.coins += w; stand.coins += w; lauf.serie++;
  zettel.push({ x: m.x, y: m.y - 14, text: '+' + w, alter: 0 }); funkenregen(m.x, m.y, ['#fff3b0', '#ffc93a'], m.wert > 1 ? 16 : 8, 120);
  Ton.effekt('coin', lauf.serie); zeigeStand();
}
function nimmExtra(e) {
  e.weg = true; Ton.effekt('extra'); ringe.push({ x: e.x, y: e.y, alter: 0, gross: true }); funkenregen(e.x, e.y, [welt().funken, '#ffffff'], 18, 150);
  if (e.art === 'schild') { fig.schild = true; ansage('Schild'); }
  if (e.art === 'zeitlupe') { extra.zeitlupe = ZEITLUPE; ansage('Zeitlupe'); document.body.classList.add('zeitlupe'); Ton.farbe('zeitlupe'); }
  if (e.art === 'doppelt') { extra.doppelt = DOPPELT; ansage('Doppelte Coins'); }
  zeigeExtras();
}
function nutzeSchild(b) {
  fig.schild = false; fig.schutzBalken = b; fig.schutz = 0.5; wackeln = 0.5; Ton.effekt('schild'); ansage('Schild hat dich gerettet'); zeigeExtras();
  ringe.push({ x: lauf.fern, y: fig.y, alter: 0, gross: true }); funkenregen(lauf.fern, fig.y, ['#b8ffd2', '#5cf09a', '#ffffff'], 26, 190); summen(25);
}
function absturz(grund) {
  Object.assign(lauf, { status: 'crash', crash: 0, grund }); fig.vy = grund === 'boden' ? -120 : -170; fig.schutzBalken = null;
  wackeln = 1; blitz = 1; standbild = wenigBewegung || stand.ruhig ? 0 : 0.07; summen(45);
  Ton.effekt('crash'); Ton.farbe('crash'); Ton.kraft(0);
  const f = figurArt(); funkenregen(lauf.fern, fig.y, [...f.schweif, '#ffffff'], 44, 260); ringe.push({ x: lauf.fern, y: fig.y, alter: 0, gross: true });
  document.body.classList.remove('zeitlupe'); extra.zeitlupe = 0;
  bucheLauf(); setTimeout(() => { if (lauf.status === 'crash') zeigeEnde(); }, 520);
}
function bucheLauf() {
  const p = lauf.punkte; stand.runden++; stand.best = Math.max(stand.best, p);
  if (p > 0) { stand.laeufe.push({ p, c: lauf.coins, d: tag(), m: lauf.modus }); stand.laeufe.sort((a, b) => b.p - a.p); stand.laeufe.length = Math.min(stand.laeufe.length, 10); }
  if (lauf.modus === 'daily') { const h = stand.dailyZuletzt; stand.dailyBest[h] = Math.max(stand.dailyBest[h] || 0, p); }
  if (lauf.duell) { const d = stand.duelle.find(u => u.saat === lauf.duell.saat && u.name === lauf.duell.name); if (d) { d.meine = Math.max(d.meine, p); d.gespielt = true; } }
  speichere();
}
function summen(ms) { if (stand.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

function pausiere() {
  if (lauf.status !== 'lauf') return;
  lauf.status = 'pause'; speichere(); $('pauseText').textContent = punkteText(lauf.punkte); zeigeLage('pause'); Ton.kraft(0);
}
let zaehlUhr = 0;
function weiter() {
  if (lauf.status !== 'pause') return;
  if (lauf.wartet) { lauf.status = 'lauf'; zeigeLage(null); return; }
  let n = 3; const z = $('zaehler'); zeigeLage(null); lauf.status = 'zaehlt'; z.hidden = false; z.textContent = n; Ton.effekt('zaehl');
  clearInterval(zaehlUhr); zaehlUhr = setInterval(() => {
    n--; if (n > 0) { z.textContent = n; Ton.effekt('zaehl'); return; }
    clearInterval(zaehlUhr); z.hidden = true; if (lauf.status !== 'zaehlt') return;
    lauf.status = 'lauf'; letzteZeit = 0; Ton.kraft(klemme(0.16 + lauf.punkte / 26, 0, 1)); tippen(); // kleiner Schwung, damit man nicht sofort fällt
  }, 480);
}

/* ============================== 7 Zeichnen ============================== */
const flaeche = $('spiel'), ctx = flaeche.getContext('2d', { alpha: false });
let breite = 0, hoehe = 0, skala = 1, S = 1, feldB = FELD_B, feldH = FELD_H, dprGrenze = 2.6;
let wackeln = 0, blitz = 0, standbild = 0, weltZeit = 0, ruheFern = 0;
const teilchen = [], ringe = [], zettel = [], spur = [];

function groesse() {
  const r = $('buehne').getBoundingClientRect(); if (!r.width || !r.height) return;
  breite = r.width; hoehe = r.height; skala = Math.min(hoehe / FELD_H, breite / FELD_B);
  const dpr = Math.min(window.devicePixelRatio || 1, dprGrenze); S = skala * dpr;
  flaeche.width = Math.round(breite * dpr); flaeche.height = Math.round(hoehe * dpr); feldB = breite / skala; feldH = hoehe / skala;
}
const feldMitte = () => feldH * 0.47, bodenY = () => feldH - BODEN - feldMitte() - RADIUS;
const figX = () => klemme(feldB * 0.27, 90, 300);
const px = v => Math.round(v * S);

// Lichtpunkt als fertiges kleines Bild (statt teurer Schatten bei jedem Bild)
const lichtLager = new Map();
function licht(farbe) {
  if (lichtLager.has(farbe)) return lichtLager.get(farbe);
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, farbe); v.addColorStop(0.22, farbe + 'cc'); v.addColorStop(0.5, farbe + '40'); v.addColorStop(1, farbe + '00'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); lichtLager.set(farbe, c); return c;
}
function schein(farbe, x, y, r, deck, ry = r) { ctx.globalAlpha = deck; ctx.drawImage(licht(farbe), (x - r) * S, (y - ry) * S, 2 * r * S, 2 * ry * S); }

let schattenBild = null;
function schatten() { // weicher Schatten neben dem Balken: Spalte 0 läuft oben aus, Spalte 1 unten aus, darunter der volle Streifen
  if (schattenBild) return schattenBild; const c = schattenBild = document.createElement('canvas'); c.width = 204; c.height = 36; const g = c.getContext('2d'), bild = g.createImageData(204, 36);
  for (let y = 0; y < 36; y++) for (let x = 0; x < 204; x++) { const q = x % 102, s = weich(0, 24, Math.min(q, 101 - q)) * 0.42, k = y >= 32 ? 1 : x < 102 ? weich(0, 30, y) : 1 - weich(0, 30, y); const i = (y * 204 + x) * 4; bild.data[i] = 4; bild.data[i + 1] = 5; bild.data[i + 2] = 24; bild.data[i + 3] = 255 * s * k; }
  g.putImageData(bild, 0, 0); return c;
}
function streifen(name, weg, oben, h, b, deck = 1) {
  const e = bildLager.get(name); if (!e || !e.ok) return;
  const off = ((weg % b) + b) % b, y0 = px(oben), y1 = px(oben + h); ctx.globalAlpha = deck;
  for (let x = -off; x < feldB; x += b) { const a = px(x), z = px(x + b); ctx.drawImage(e.bild, a, y0, z - a, y1 - y0); }
}

// feste Plätze für Sterne, Flocken, Glut und Staub
const punkteFeld = Array.from({ length: 64 }, (_, i) => ({ x: zufall(7, i, 1), y: zufall(7, i, 2), g: zufall(7, i, 3), p: zufall(7, i, 4) * 6.28, v: zufall(7, i, 5) }));

function maleHintergrund(weg) {
  const w = welt(), t = weltZeit, him = bildLager.get(w.bild + '-himmel');
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (him && him.ok) { const h = feldH * 1.03, b = Math.max(feldB * 1.02, h * him.b / him.h); ctx.drawImage(him.bild, (feldB - b) * 0.5 * S, 0, b * S, h * S); }
  else { ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--flaeche') || '#101440'; ctx.fillRect(0, 0, flaeche.width, flaeche.height); }

  if (w.key === 'neon' || w.key === 'ice') { // funkelnde Sterne
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) { const p = punkteFeld[i]; schein('#dfeaff', p.x * feldB, p.y * feldH * 0.46, 1.6 + p.g * 2.6, (0.25 + 0.75 * Math.abs(Math.sin(t * (0.5 + p.v) + p.p))) * (1 - p.y * 0.6)); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (w.key === 'neon') { const e = bildLager.get('neon-planet'); if (e && e.ok) { const g = 1.0; ctx.globalAlpha = 1; ctx.drawImage(e.bild, (feldB * 0.84 - 150 * g - (weg * 0.004) % 60) * S, (feldH * 0.265 - 108 * g) * S, 300 * g * S, 216 * g * S); } }
  if (w.key === 'nature') { const x = feldB * 0.85, y = feldH * 0.235; schein('#fff0c0', x, y, 175 + 4 * Math.sin(t), 0.62); schein('#fffbe6', x, y, 62, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#fffef6'; ctx.beginPath(); ctx.arc(x * S, y * S, 20 * S, 0, 6.2832); ctx.fill(); }
  if (w.key === 'sunset') {
    const x = feldB * 0.66, y = feldH - 318; ctx.globalCompositeOperation = 'lighter'; schein('#ffb35a', x, y, 220, 0.55); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const v = ctx.createLinearGradient(0, (y - 52) * S, 0, (y + 52) * S); v.addColorStop(0, '#fff6cf'); v.addColorStop(1, '#ffb04e'); ctx.fillStyle = v; ctx.beginPath(); ctx.arc(x * S, y * S, 50 * S, 0, 6.2832); ctx.fill();
  }
  if (w.key === 'ice') { // Polarlicht: zwei Vorhänge, die gegeneinander wandern
    ctx.globalCompositeOperation = 'lighter';
    streifen('eis-licht1', weg * 0.015 + t * 5, feldH * 0.02 + Math.sin(t * 0.23) * 8, feldH * 0.58, 1400, 0.62 + 0.26 * Math.sin(t * 0.5));
    streifen('eis-licht2', 500 + weg * 0.02 - t * 4, feldH * 0.05 + Math.sin(t * 0.31 + 2) * 8, feldH * 0.56, 1400, 0.50 + 0.30 * Math.sin(t * 0.37 + 2)); ctx.globalCompositeOperation = 'source-over';
  }
  w.ebenen.forEach(([n, u, h, b, v], i) => {
    if (n.endsWith('fern')) { const y = px(feldH - 128); ctx.globalAlpha = 1; ctx.fillStyle = w.grund; ctx.fillRect(0, y, flaeche.width, flaeche.height - y); } // Boden, damit in Senken kein Himmel durchscheint
    streifen(n, weg * v + (n.endsWith('wolken') ? t * 3.5 : 0), feldH - u, h, b);
    if (i === w.ebenen.length - 2) maleZwischen(w, weg * v, t);
  });
  ctx.globalAlpha = 1;
}
function maleZwischen(w, weg, t) { // Leben zwischen Ferne und Vordergrund
  if (w.key === 'neon') { // Flugautos auf festen Bahnen
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) { const p = punkteFeld[i + 40], r = i % 2 ? 1 : -1, l = feldB + 80, x = (((p.x * l + r * t * (26 + 30 * p.v) - weg * 1.6) % l) + l) % l - 40, y = feldH - 262 + (i % 6) * 17; schein(r > 0 ? '#ff5a6e' : '#e9f6ff', x, y, 8, 0.75, 1.7); schein(r > 0 ? '#ff5a6e' : '#bfe6ff', x + r * 3.500, y, 2.600, 0.9); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (w.key === 'lava') { // Glut über den Kratern
    ctx.globalCompositeOperation = 'lighter';
    for (const [kx, ky, g] of [[329, 107, 1], [985, 166, 0.75]]) for (let k = 0; k < 2; k++) { const x = kx - (((weg % 1260) + 1260) % 1260) + k * 1260; if (x < -160 || x > feldB + 160) continue; const y = feldH - 420 + ky; schein('#ff6a1a', x, y - 8, 96 * g, 0.42 + 0.12 * Math.sin(t * 2.3 + kx)); for (let i = 0; i < 9; i++) { const p = punkteFeld[i + 20], a = (t * (0.35 + p.v * 0.35) + p.x) % 1; schein('#ffb14a', x + (p.y - 0.5) * 120 * g * a, y - 4 - 90 * g * a * (1.5 - a) * (0.5 + p.g), 2.6 * (1.2 - a), 1 - a); } }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (w.key === 'nature' || w.key === 'sunset') { // Vogelschwarm
    ctx.strokeStyle = w.key === 'nature' ? '#33526a' : '#4a2350'; ctx.lineWidth = 1.5 * S; ctx.lineCap = 'round'; const l = feldB + 260, gx = ((((t * 13 - weg * 0.4) % l) + l) % l) - 90, gy = feldH * 0.30 + Math.sin(t * 0.4) * 10;
    ctx.globalAlpha = 0.75; for (let i = 0; i < 6; i++) { const x = gx - Math.abs(i - 2) * 15 + i * 2, y = gy + (i - 2) * 11, f = Math.sin(t * 7 + i * 0.9) * 4, b = 6; ctx.beginPath(); ctx.moveTo((x - b) * S, (y - f) * S); ctx.quadraticCurveTo((x - b * 0.4) * S, (y - f * 0.2 - 1.5) * S, x * S, y * S); ctx.quadraticCurveTo((x + b * 0.4) * S, (y - f * 0.2 - 1.5) * S, (x + b) * S, (y - f) * S); ctx.stroke(); } ctx.globalAlpha = 1;
  }
}
function maleVordergrund(weg) { // Schnee, Glut, Pollen und Staub vor der Szene
  const w = welt(), t = weltZeit; if (stand.ruhig || w.key === 'neon') return;
  ctx.globalCompositeOperation = w.key === 'ice' ? 'source-over' : 'lighter';
  const n = w.key === 'ice' ? 54 : 22;
  for (let i = 0; i < n; i++) {
    const p = punkteFeld[i], tiefe = 0.35 + 0.65 * p.g, l = feldB + 40, hh = feldH + 40;
    const x = (((p.x * l - weg * 0.55 * tiefe - t * 9 * tiefe + Math.sin(t * (0.6 + p.v) + p.p) * 14) % l) + l) % l - 20;
    if (w.key === 'ice') { const y = (p.y * hh + t * (26 + 40 * tiefe)) % hh - 20; ctx.globalAlpha = 0.35 + 0.5 * p.g; ctx.fillStyle = '#ffffff'; const r = (0.7 + 1.7 * p.g * tiefe) * S; ctx.beginPath(); ctx.arc(x * S, y * S, r, 0, 6.2832); ctx.fill(); }
    else if (w.key === 'lava') { const a = (p.y + t * (0.05 + 0.07 * tiefe)) % 1; schein(i % 3 ? '#ff7a1f' : '#ffd070', x, feldH * (1 - a), 2 + 2.6 * p.g, (1 - a) * (0.5 + 0.5 * Math.sin(t * 6 + p.p))); }
    else { const y = (p.y * hh * 0.9 + Math.sin(t * 0.5 + p.p) * 26 + hh) % hh; schein(w.funken, x, y, 1.8 + 2.4 * p.g, 0.25 + 0.4 * Math.abs(Math.sin(t * 0.8 + p.p))); }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

// Balkenbild: links der untere Balken (Kopf oben), rechts der obere (Kopf unten). 1 Einheit = b/156 Bildpunkte.
function maleBalken(b, weg, deckFern) {
  const w = welt(), e = bildLager.get(w.balken[b.farbe % w.balken.length]), mitte = feldMitte(), fx = figX();
  for (const s of b.saeulen) {
    const x = s.x - weg + fx - 10, nah = weich(620, 500, s.x - weg), schub = (1 - nah) * 230; if (x > feldB + 4 || x < -82 || nah <= 0) continue;
    const oben = mitte + s.y - b.luecke / 2 - schub, unten = mitte + s.y + b.luecke / 2 + schub, x0 = px(x), x1 = px(x + 78);
    // weicher Schatten löst den Balken vom Hintergrund
    const sb = schatten(), sx0 = (x - 12) * S, sw = 102 * S, yo = px(oben - 22), yu = px(unten + 22); ctx.globalAlpha = 1;
    ctx.drawImage(sb, 0, 33, 102, 2, sx0, 0, sw, Math.max(1, yo)); ctx.drawImage(sb, 102, 0, 102, 32, sx0, yo, sw, px(oben + 6) - yo); ctx.drawImage(sb, 0, 0, 102, 32, sx0, px(unten - 6), sw, yu - px(unten - 6)); ctx.drawImage(sb, 0, 33, 102, 2, sx0, yu, sw, flaeche.height - yu);
    if (e && e.ok) {
      const q = e.b / 156, bb = e.b / 2;
      // unterer Balken
      let y = unten - 10; ctx.drawImage(e.bild, 0, 0, bb, 70 * q, x0, px(y), x1 - x0, px(y + 70) - px(y)); y += 70;
      for (; y < feldH; y += 160) ctx.drawImage(e.bild, 0, 70 * q, bb, 160 * q, x0, px(y), x1 - x0, px(y + 160) - px(y));
      // oberer Balken
      y = oben - 60; ctx.drawImage(e.bild, bb, 160 * q, bb, 70 * q, x0, px(y), x1 - x0, px(y + 70) - px(y));
      for (y -= 160; y > -160; y -= 160) ctx.drawImage(e.bild, bb, 0, bb, 160 * q, x0, px(y), x1 - x0, px(y + 160) - px(y));
    } else { ctx.fillStyle = b.farbe ? '#ff4fd8' : '#35e7ff'; ctx.fillRect(px(x + 10), 0, px(58), px(oben)); ctx.fillRect(px(x + 10), px(unten), px(58), flaeche.height); }
    // Lichtpuls im Neon-Balken und Aufleuchten beim Durchfliegen
    ctx.globalCompositeOperation = 'lighter';
    if (w.key === 'neon') { const f = b.farbe ? '#ff9be8' : '#b8f8ff', p = (weltZeit * 0.9 + b.nr * 0.37) % 1; schein(f, x + 39, unten + 30 + (1 - p) * 190, 9, 0.75 * p, 24); schein(f, x + 39, oben - 30 - (1 - p) * 190, 9, 0.75 * p, 24); }
    if (b.blitz > 0) { schein(w.funken, x + 39, unten + 2, 62, 0.75 * b.blitz, 26); schein(w.funken, x + 39, oben - 2, 62, 0.75 * b.blitz, 26); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
}
function bildAusFolge(name, nr, spalten, zeilen, x, y, g, dreh = 0, sx = 1, sy = 1) {
  const e = bildLager.get(name); if (!e || !e.ok) return false;
  const b = e.b / spalten, h = e.h / zeilen, i = ((Math.floor(nr) % (spalten * zeilen)) + spalten * zeilen) % (spalten * zeilen);
  if (dreh || sx !== 1 || sy !== 1) { ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(dreh); ctx.scale(sx, sy); ctx.drawImage(e.bild, (i % spalten) * b, Math.floor(i / spalten) * h, b, h, -g / 2 * S, -g / 2 * S, g * S, g * S); ctx.restore(); }
  else ctx.drawImage(e.bild, (i % spalten) * b, Math.floor(i / spalten) * h, b, h, (x - g / 2) * S, (y - g / 2) * S, g * S, g * S);
  return true;
}
const EXTRA_NR = { schild: 0, zeitlupe: 1, doppelt: 2 };
function maleSammelbares(b, weg) {
  const m = b.muenze, e = b.extra, fx = figX(), mi = feldMitte();
  if (m && !m.weg) { const x = m.x - weg + fx, y = m.y + mi + Math.sin(weltZeit * 3 + b.nr) * 2; if (x > -30 && x < feldB + 30 && m.x - weg < 560) { const g = m.wert > 1 ? 40 : 28; ctx.globalCompositeOperation = 'lighter'; schein('#ffcf4a', x, y, g * 0.78, 0.34); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; bildAusFolge('coin', weltZeit * 13 + b.nr * 3, 8, 2, x, y, g); if (extra.doppelt > 0) schrift('×2', x, y + g * 0.62, 11, '#ffe9a0'); } }
  if (e && !e.weg) {
    const x = e.x - weg + fx, y = e.y + mi + Math.sin(weltZeit * 2.6) * 3; if (x < -40 || x > feldB + 40 || e.x - weg > 560) return;
    ctx.globalCompositeOperation = 'lighter'; schein(e.art === 'schild' ? '#5cf09a' : e.art === 'zeitlupe' ? '#7fd8ff' : '#ffd84a', x, y, 38, 0.55); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient((x - 6) * S, (y - 8) * S, 2 * S, x * S, y * S, 21 * S); v.addColorStop(0, 'rgba(255,255,255,.30)'); v.addColorStop(0.7, 'rgba(180,220,255,.12)'); v.addColorStop(1, 'rgba(255,255,255,.42)'); ctx.fillStyle = v; ctx.beginPath(); ctx.arc(x * S, y * S, 21 * S, 0, 6.2832); ctx.fill();
    bildAusFolge('extras', EXTRA_NR[e.art], 3, 1, x, y, 38);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse((x - 8) * S, (y - 12) * S, 5 * S, 2.8 * S, -0.6, 0, 6.2832); ctx.fill();
  }
}
function schrift(text, x, y, g, farbe, deck = 1) { ctx.globalAlpha = deck; ctx.font = `700 ${g * S}px Adventor,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = g * 0.22 * S; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(5,6,28,.55)'; ctx.strokeText(text, x * S, y * S); ctx.fillStyle = farbe; ctx.fillText(text, x * S, y * S); ctx.globalAlpha = 1; }

function maleSchweif(weg, f) {
  if (spur.length < 3) return; const fx = figX(), mi = feldMitte(), n = spur.length;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const [farbe, dick, deck] of [[f.schweif[2], 21, 0.30], [f.schweif[1], 13, 0.42], [f.schweif[0], 5.5, 0.55]]) {
    ctx.strokeStyle = farbe;
    for (let i = 1; i < n; i++) { const a = spur[i - 1], b = spur[i], k = i / n; ctx.globalAlpha = deck * k * k; ctx.lineWidth = dick * k * S; ctx.beginPath(); ctx.moveTo((a.x - weg + fx) * S, (a.y + mi) * S); ctx.lineTo((b.x - weg + fx) * S, (b.y + mi) * S); ctx.stroke(); }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
function maleFigur(x, y, g, dreh, druck) {
  const f = figurArt(); ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter'; schein(f.schweif[1], x, y, g * 0.56, 0.42);
  if (f.strahl) { const v = ctx.createLinearGradient(0, y * S, 0, (y + g * 0.95) * S); v.addColorStop(0, 'rgba(120,235,255,' + (0.20 + 0.45 * druck) + ')'); v.addColorStop(1, 'rgba(120,235,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = v; ctx.beginPath(); ctx.moveTo((x - g * 0.11) * S, (y + g * 0.08) * S); ctx.lineTo((x + g * 0.11) * S, (y + g * 0.08) * S); ctx.lineTo((x + g * 0.34) * S, (y + g * 0.95) * S); ctx.lineTo((x - g * 0.34) * S, (y + g * 0.95) * S); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const z = f.bilder / 6 > 3 ? 4 : Math.ceil(f.bilder / 6), nr = (weltZeit * f.tempo) % f.bilder;
  if (!bildAusFolge('fig-' + f.key, nr, 6, z, x, y, g, dreh, 1 + 0.10 * druck, 1 - 0.12 * druck)) { ctx.fillStyle = f.schweif[1]; ctx.beginPath(); ctx.arc(x * S, y * S, g * 0.2 * S, 0, 6.2832); ctx.fill(); }
}
function maleSchild(x, y) {
  const t = weltZeit, r = 27 + Math.sin(t * 5) * 0.8, ge = fig.schild, k = ge ? 1 : klemme(fig.schutz * 3, 0, 1) * (0.5 + 0.5 * Math.sin(t * 30)); if (k <= 0) return;
  const v = ctx.createRadialGradient(x * S, y * S, r * 0.45 * S, x * S, y * S, r * S); v.addColorStop(0, 'rgba(92,240,154,0)'); v.addColorStop(0.8, `rgba(92,240,154,${0.20 * k})`); v.addColorStop(1, `rgba(200,255,224,${0.85 * k})`); ctx.fillStyle = v; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * k})`; ctx.lineWidth = 1.6 * S; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x * S, y * S, r * S, t * 1.6 + i * 2.094, t * 1.6 + i * 2.094 + 0.8); ctx.stroke(); }
}

function funkenregen(x, y, farben, n, kraft) { if (wenigBewegung || stand.ruhig) n = Math.ceil(n * 0.4); for (let i = 0; i < n && teilchen.length < 190; i++) { const w = Math.random() * 6.2832, k = kraft * (0.25 + 0.75 * Math.random()); teilchen.push({ x, y, vx: Math.cos(w) * k + lauf.tempo * 0.35, vy: Math.sin(w) * k - 30, leben: wuerfel(0.35, 0.85), alter: 0, g: wuerfel(2.4, 6), farbe: farben[i % farben.length] }); } }
function bewegeEffekte(dt) {
  const f = figurArt();
  if (lauf.status === 'lauf' || lauf.status === 'crash') {
    spur.push({ x: lauf.fern - (f.feuer ? 4 : 0), y: fig.y }); while (spur.length > 26) spur.shift();
    if (lauf.status === 'lauf' && !lauf.wartet && !stand.ruhig) {
      if (f.feuer && Math.random() < dt * 60) teilchen.push({ x: lauf.fern - 8, y: fig.y + wuerfel(-7, 7), vx: wuerfel(-30, 50), vy: wuerfel(-40, 20), leben: 0.5, alter: 0, g: wuerfel(5, 10), farbe: Math.random() < 0.5 ? '#ff8a2a' : '#ffd070' });
      if (f.funkeln && Math.random() < dt * 26) teilchen.push({ x: lauf.fern - 8, y: fig.y + wuerfel(-9, 9), vx: wuerfel(0, 40), vy: wuerfel(-20, 40), leben: 0.7, alter: 0, g: wuerfel(2, 5), farbe: '#fff0a0' });
    }
  }
  for (let i = teilchen.length - 1; i >= 0; i--) { const p = teilchen[i]; p.alter += dt; if (p.alter > p.leben) { teilchen.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.8; p.vy = p.vy * (1 - dt * 1.4) + 150 * dt; }
  for (let i = ringe.length - 1; i >= 0; i--) if ((ringe[i].alter += dt) > 0.6) ringe.splice(i, 1);
  for (let i = zettel.length - 1; i >= 0; i--) if ((zettel[i].alter += dt) > 0.8) zettel.splice(i, 1);
  for (const b of lauf.balken) b.blitz = Math.max(0, b.blitz - dt * 2.4);
  wackeln = Math.max(0, wackeln - dt * 2.6); blitz = Math.max(0, blitz - dt * 6);
}
function maleEffekte(weg) {
  const fx = figX(), mi = feldMitte(); ctx.globalCompositeOperation = 'lighter';
  for (const p of teilchen) { const k = 1 - p.alter / p.leben; schein(p.farbe, p.x - weg + fx, p.y + mi, p.g * (0.5 + 0.7 * k), k); }
  for (const r of ringe) { const k = r.alter / 0.6; ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = welt().funken; ctx.lineWidth = (r.gross ? 5 : 3) * (1 - k) * S; ctx.beginPath(); ctx.arc((r.x - weg + fx) * S, (r.y + mi) * S, (10 + 78 * Math.sqrt(k)) * S, 0, 6.2832); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  for (const z of zettel) { const k = z.alter / 0.8; schrift(z.text, z.x - weg + fx, z.y + mi - 34 * k, 17, '#fff0a8', 1 - k * k); }
}

const homeFigur = { x: 0, y: 0, r: 0 };
function maleStart() { // Figur im Orbit-Ring: der Ring zeigt den Weg zur nächsten Freischaltung
  const p = $('platz').getBoundingClientRect(), x = (p.left + p.width / 2) / skala, y = (p.top + p.height / 2) / skala, r = Math.min(p.height / 2 / skala - 6, p.width / 2 / skala, 104); if (r < 24) return;
  const n = naechstes(), anteil = n ? klemme(stand.coins / n.preis, 0, 1) : 1, akzent = farbeAkzent;
  ctx.lineCap = 'round'; ctx.lineWidth = 4 * S; ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, 0, 6.2832); ctx.stroke();
  if (anteil > 0) { ctx.strokeStyle = akzent; ctx.lineWidth = 5 * S; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, -1.5708, -1.5708 + 6.2832 * Math.max(0.004, anteil)); ctx.stroke(); }
  const w = -1.5708 + 6.2832 * anteil; ctx.globalCompositeOperation = 'lighter'; schein(akzent, x + Math.cos(w) * r, y + Math.sin(w) * r, 16, 0.8); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc((x + Math.cos(w) * r) * S, (y + Math.sin(w) * r) * S, 5.5 * S, 0, 6.2832); ctx.fill();
  maleFigur(x, y + Math.sin(weltZeit * 1.7) * 4, r * 2.05, Math.sin(weltZeit * 0.9) * 0.05, 0);
}

let letzteZeit = 0, vorrat = 0, zeitSumme = 0, zeitZahl = 0;
function bildlauf(jetzt) {
  requestAnimationFrame(bildlauf); // zuerst: ein Fehler im Bild darf das Spiel nie einfrieren
  if (!breite) return;
  const roh = letzteZeit ? (jetzt - letzteZeit) / 1000 : 0; letzteZeit = jetzt; let dt = Math.min(roh, 0.05);
  passeQualitaetAn(roh); weltZeit += dt * (lauf.status === 'lauf' ? mische(0.5, 1, lauf.bremse) : 1);
  if (standbild > 0) { standbild -= dt; dt = 0; }
  if (['lauf', 'crash', 'ende'].includes(lauf.status)) { vorrat += dt; while (vorrat >= TAKT) { vorrat -= TAKT; schritt(TAKT); } }
  if (lauf.status !== 'pause' && lauf.status !== 'zaehlt') bewegeEffekte(dt);
  if (lauf.status === 'lauf' && !lauf.wartet) aktualisiereUhren();
  zeichne(dt);
}
function zeichne(dt) {
  const imSpiel = ['lauf', 'crash', 'pause', 'zaehlt', 'ende'].includes(lauf.status), k = ['lauf', 'crash', 'ende'].includes(lauf.status) ? vorrat / TAKT : 1;
  if (!imSpiel) ruheFern += dt * 46;
  const weg = imSpiel ? mische(lauf.fernAlt, lauf.fern, k) : 0, y = mische(fig.yAlt, fig.y, k), wackel = wenigBewegung || stand.ruhig ? 0 : wackeln * wackeln;
  ctx.setTransform(1, 0, 0, 1, Math.round(wuerfel(-7, 7) * wackel * S), Math.round(wuerfel(-6, 6) * wackel * S));
  maleHintergrund(ruheFern + weg);
  if (imSpiel) { for (const b of lauf.balken) maleBalken(b, weg); for (const b of lauf.balken) maleSammelbares(b, weg); }
  const [n, u, h, br] = welt().boden; streifen(n, ruheFern + weg, feldH - u, h, br);
  if (imSpiel) {
    maleSchweif(weg, figurArt()); maleFigur(figX(), y + feldMitte(), 76, fig.dreh, fig.druck);
    if (fig.schild || fig.schutz > 0) maleSchild(figX(), y + feldMitte());
    maleEffekte(weg);
  }
  maleVordergrund(ruheFern + weg);
  if (lauf.status === 'start' && $('blatt').hidden) maleStart();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (blitz > 0) { ctx.globalAlpha = blitz * (wenigBewegung ? 0.2 : 0.65); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, flaeche.width, flaeche.height); ctx.globalAlpha = 1; }
}
let vorher = 0, alteGrenze = 0, qualitaetFest = false;
function passeQualitaetAn(dt) { // ruckelt es, sinkt die Auflösung. Hilft das nicht (z. B. Stromsparmodus mit 30 Bildern), kommt sie zurück.
  if (qualitaetFest || dt <= 0 || dt > 0.25 || document.hidden) return; zeitSumme += dt; if (++zeitZahl < 70) return;
  const m = zeitSumme / zeitZahl, jetzt = Math.min(window.devicePixelRatio || 1, dprGrenze); zeitSumme = zeitZahl = 0;
  if (vorher && m > vorher * 0.92) { dprGrenze = alteGrenze; qualitaetFest = true; groesse(); return; }
  vorher = 0; if (m > 0.0225 && jetzt > 1.25) { vorher = m; alteGrenze = dprGrenze; dprGrenze = Math.max(1.25, jetzt * 0.8); groesse(); }
}

/* ============================== 8 Oberfläche ============================== */
let farbeAkzent = '#35e7ff';
const bau = (art, eig = {}, ...kinder) => { const e = document.createElement(art); for (const [k, v] of Object.entries(eig)) { if (k === 'klick') e.addEventListener('click', v); else if (k === 'text') e.textContent = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } kinder.flat().forEach(c => c != null && e.append(c)); return e; };
const zeichen = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'zeichen'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#z-' + name); s.append(u); return s; };

function zeigeLage(name) { for (const n of ['start', 'pause', 'ende', 'blatt']) $(n).hidden = n !== name; document.body.classList.toggle('imLauf', name === null); }
function zeigeStand(stoss) { $('hudCoins').textContent = stand.coins; const p = $('punkte'); p.textContent = lauf.punkte; if (stoss) { p.classList.remove('stoss'); void p.offsetWidth; p.classList.add('stoss'); } zeigeExtras(); }
function zeigeExtras() {
  const a = $('aktiv'), soll = [fig.schild && 'schild', extra.zeitlupe > 0 && 'zeitlupe', extra.doppelt > 0 && 'doppelt'].filter(Boolean).join();
  if (a.dataset.da === soll) return; a.dataset.da = soll; a.replaceChildren(...soll.split(',').filter(Boolean).map(k => { const i = bau('i'); i.style.setProperty('--bild', -33 * EXTRA_NR[k] + 'px'); const u = bau('span', { class: 'uhr', 'data-art': k }, i); return u; }));
}
function aktualisiereUhren() {
  zeigeExtras(); if (!extra.zeitlupe && document.body.classList.contains('zeitlupe')) { document.body.classList.remove('zeitlupe'); Ton.farbe('normal'); }
  for (const u of $('aktiv').children) { const k = u.dataset.art; u.style.setProperty('--rest', (k === 'zeitlupe' ? extra.zeitlupe / ZEITLUPE : k === 'doppelt' ? extra.doppelt / DOPPELT : 1) * 100 + '%'); }
}
function ansage(t) { const a = $('ansage'); a.textContent = t; a.classList.remove('an'); void a.offsetWidth; a.classList.add('an'); }
let toastUhr = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('an'); clearTimeout(toastUhr); toastUhr = setTimeout(() => e.classList.remove('an'), 2200); }

function naechstes() { return [...FIGUREN.filter(f => !stand.unlockedSkins.includes(f.key)), ...WELTEN.filter(w => !stand.unlockedThemes.includes(w.key))].sort((a, b) => a.preis - b.preis)[0] || null; }
function setzeWelt() {
  document.body.dataset.welt = stand.theme; const c = getComputedStyle(document.body); farbeAkzent = c.getPropertyValue('--a').trim() || '#35e7ff';
  document.querySelector('meta[name=theme-color]').content = c.getPropertyValue('--tief').trim(); Ton.welt(stand.theme);
}
function zeigeStart() {
  clearInterval(zaehlUhr); $('zaehler').hidden = true; document.body.classList.remove('zeitlupe', 'wartet'); lauf.status = 'start'; ruheFern += lauf.fern; lauf.fern = lauf.fernAlt = 0; zeigeLage('start'); Ton.farbe('normal'); Ton.kraft(0);
  $('startCoins').textContent = stand.coins; const n = naechstes(), z = $('ziel'), rekord = stand.best ? 'Rekord ' + stand.best : 'Wie weit kommst du?';
  z.replaceChildren(bau('b', { text: rekord }), n ? (stand.coins >= n.preis ? n.name + ' wartet im Shop auf dich' : 'Noch ' + coins(n.preis - stand.coins) + ' bis ' + n.name) : 'Alles freigeschaltet');
  $('dailyNeu').hidden = stand.dailyZuletzt === tag(); $('shopNeu').hidden = !(n && stand.coins >= n.preis);
}

let endeSperre = 0;
function zeigeEnde() {
  lauf.status = 'ende'; endeSperre = performance.now() + 330;
  const p = lauf.punkte, neu = p > lauf.rekordVorher && p > 0, d = lauf.duell, e = $('ende'); let titel = neu ? 'Neuer Rekord' : lauf.grund === 'boden' ? 'Auf dem Boden gelandet' : 'Am Balken erwischt', text = !neu ? [bau('b', { text: stand.best }), ' ist dein Rekord'] : lauf.rekordVorher ? ['Vorher waren es ', bau('b', { text: lauf.rekordVorher })] : ['Dein erster Rekord'], ziel = Math.max(stand.best, 1);
  if (d) { titel = p > d.punkte ? 'Duell gewonnen' : p === d.punkte ? 'Gleichstand' : 'Dir fehlen ' + (d.punkte - p + 1) + ' Punkte zum Sieg'; text = [d.name + ' hat ', bau('b', { text: d.punkte })]; ziel = Math.max(d.punkte, 1); }
  else if (lauf.modus === 'daily') { const h = stand.dailyBest[stand.dailyZuletzt] || 0; if (!neu) titel = p >= h && p > 0 ? 'Deine beste Daily heute' : 'Daily Challenge'; text = [bau('b', { text: h }), ' heute dein Bestes']; ziel = Math.max(h, 1); }
  e.classList.toggle('rekord', neu || !!(d && p > d.punkte)); $('endeTitel').textContent = titel; $('endePunkte').textContent = p;
  $('endeText').replaceChildren(...text, ...(lauf.coins ? [bau('br'), bau('b', { text: '+' + lauf.coins }), lauf.coins === 1 ? ' Coin' : ' Coins'] : []));
  const ring = $('endeRing'); ring.style.transition = 'none'; ring.style.strokeDashoffset = 590.6; void ring.getBoundingClientRect(); ring.style.transition = ''; ring.style.strokeDashoffset = 590.6 * (1 - klemme(p / ziel, 0, 1)); ring.style.opacity = p ? 1 : 0;
  const n = naechstes(), f = $('endeFortschritt'); f.hidden = !n;
  if (n) { const i = bau('i'); f.replaceChildren(bau('div', { class: 'zeile' }, bau('span', { text: n.name }), bau('span', { text: stand.coins >= n.preis ? 'Jetzt im Shop holen' : 'noch ' + coins(n.preis - stand.coins) })), bau('div', { class: 'balken' }, i)); i.style.width = klemme((stand.coins - lauf.coins) / n.preis, 0, 1) * 100 + '%'; requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = klemme(stand.coins / n.preis, 0, 1) * 100 + '%'; })); }
  zeigeLage('ende'); e.classList.remove('auf'); void e.offsetWidth; e.classList.add('auf'); if (neu && !lauf.rekordGemeldet) Ton.effekt('rekord');
}
function nochmal() { if (lauf.status !== 'ende' || performance.now() < endeSperre) return; const gleich = lauf.modus !== 'normal'; neuerLauf(lauf.modus, gleich ? lauf.saat : neueSaat(), lauf.duell); } // die Figur schwebt, bis man tippt

/* ---- Blätter ---- */
let blattVon = 'start', vorschauen = [];
function oeffne(name, titel, inhalt, coins = false) {
  if ($('blatt').hidden) blattVon = lauf.status === 'ende' ? 'ende' : 'start';
  $('blattTitel').textContent = titel; $('blattCoins').hidden = !coins; $('blattCoins').lastElementChild.textContent = stand.coins; if (name !== 'shop-figuren') vorschauen = [];
  const i = $('blattInhalt'); i.replaceChildren(...inhalt.flat().filter(Boolean)); if (i.dataset.name !== name) i.scrollTop = 0; i.dataset.name = name; zeigeLage('blatt'); if (blattVon === 'ende') lauf.status = 'ende';
}
function schliesse() { $('blattInhalt').dataset.name = ''; vorschauen = []; if (blattVon === 'ende' && lauf.status === 'ende') { zeigeLage('ende'); } else zeigeStart(); }
const reiter = (liste, jetzt, fn) => bau('div', { class: 'reiter', role: 'tablist' }, liste.map(([k, t]) => bau('button', { type: 'button', role: 'tab', 'aria-selected': String(k === jetzt), text: t, klick: () => { Ton.effekt('klick'); fn(k); } })));

function blattShop(art = 'figuren') {
  vorschauen = [];
  const figuren = art === 'figuren', alle = figuren ? FIGUREN : WELTEN, frei = figuren ? stand.unlockedSkins : stand.unlockedThemes, jetzt = figuren ? stand.skin : stand.theme;
  const regal = bau('div', { class: 'regal' }, alle.map(a => {
    const da = frei.includes(a.key), an = a.key === jetzt, reicht = stand.coins >= a.preis; let bild;
    if (figuren) { bild = bau('canvas', { width: 288, height: 288, 'aria-hidden': 'true' }); vorschauen.push({ c: bild, f: a }); hole('fig-' + a.key); } else bild = bau('img', { src: 'bilder/welt-' + a.bild + '.webp', alt: 'Vorschau ' + a.name, loading: 'lazy' });
    const knopf = bau('button', { type: 'button', class: !da && reicht ? 'kaufen' : null, 'aria-label': (an ? 'Ausgewählt: ' : da ? 'Auswählen: ' : 'Kaufen: ') + a.name, klick: () => waehle(a, figuren) }, an ? [zeichen('haken'), 'Ausgewählt'] : da ? 'Auswählen' : [bau('i'), String(a.preis)]);
    return bau('div', { class: 'ware' + (figuren ? '' : ' welt') + (an ? ' gewaehlt' : '') + (da ? '' : ' zu') }, bau('div', { class: 'bild' }, bild, da ? null : bau('span', { class: 'schloss' }, zeichen('schloss'))), bau('div', { class: 'name' }, bau('span', { text: a.name }), bau('small', { text: a.klasse })), knopf);
  }));
  oeffne('shop-' + art, 'Shop', [reiter([['figuren', 'Figuren'], ['welten', 'Welten']], art, blattShop), regal, bau('p', { class: 'klein', style: 'margin-top:22px', text: 'Figuren und Welten ändern nur das Aussehen. Die Strecke bleibt für alle gleich schwer.' })], true);
}
async function waehle(a, figuren) {
  const frei = figuren ? stand.unlockedSkins : stand.unlockedThemes, da = frei.includes(a.key);
  if ((figuren ? stand.skin : stand.theme) === a.key) return;
  if (!da) { if (stand.coins < a.preis) { Ton.effekt('nein'); toast((a.preis - stand.coins === 1 ? 'Dir fehlt noch ' : 'Dir fehlen noch ') + coins(a.preis - stand.coins) + ' für ' + a.name); return; } stand.coins -= a.preis; frei.push(a.key); Ton.effekt('kauf'); toast(a.name + ' gehört jetzt dir'); } else Ton.effekt('klick');
  if (figuren) { stand.skin = a.key; hole('fig-' + a.key); } else { const alt = stand.theme; toast(a.name + ' wird geladen'); const ok = await ladeAlles(weltBilder(a)); if (!ok) { stand.theme = alt; toast('Laden hat nicht geklappt. Prüfe deine Verbindung.'); } else { stand.theme = a.key; toast(da ? a.name + ' ausgewählt' : a.name + ' gehört jetzt dir'); setzeWelt(); raeumeAuf(); } }
  speichere(); if (!$('blatt').hidden) blattShop(figuren ? 'figuren' : 'welten');
}

function blattRang(art = 'ich') {
  let teil;
  if (art === 'ich') {
    teil = stand.laeufe.length ? bau('ol', { class: 'liste' }, stand.laeufe.map((l, i) => bau('li', { class: i ? null : 'ich' }, bau('span', { text: i + 1 }), bau('span', { class: 'wer' }, tagSchoen(l.d), bau('small', { text: (l.m === 'daily' ? 'Daily' : l.m === 'duell' ? 'Duell' : 'Normaler Lauf') + ', ' + coins(l.c) })), bau('span', { class: 'wert', text: l.p })))) : bau('p', { class: 'leer', text: 'Noch keine Runde gespielt. Flieg los, dann steht hier deine Bestenliste.' });
    teil = [teil, bau('p', { class: 'klein', style: 'margin-top:18px', text: 'Deine zehn besten Runden. Sie liegen nur auf diesem Gerät.' })];
  } else {
    const r = [...RIVALEN[art].map(([n, p]) => ({ n, p })), { n: spielerName() || 'Du', p: stand.best, ich: true }].sort((a, b) => b.p - a.p || (a.ich ? -1 : 1));
    teil = [bau('ol', { class: 'liste' }, r.map((z, i) => bau('li', { class: z.ich ? 'ich' : null }, bau('span', { text: i + 1 }), bau('span', { class: 'wer', text: z.n }), bau('span', { class: 'wert', text: z.p })))), bau('p', { class: 'klein', style: 'margin-top:18px', text: 'Die Gegner sind erfundene Computerspieler. Deine Punkte bleiben auf deinem Gerät, es wird nichts übertragen.' })];
  }
  oeffne('rang-' + art, 'Rangliste', [reiter([['ich', 'Meine'], ['de', 'Deutschland'], ['welt', 'Welt']], art, blattRang), teil]);
}

function blattDaily() {
  const h = tag(), heute = stand.dailyBest[h] || 0, serie = [h, tag(1)].includes(stand.dailyZuletzt) ? stand.serie : 0, tage = Object.keys(stand.dailyBest).filter(k => k !== h).sort().reverse().slice(0, 7);
  oeffne('daily', 'Daily Challenge', [
    bau('p', { text: 'Jeden Tag eine neue Strecke. Heute sind die Balken auf jedem Handy genau gleich, egal wie oft du startest.' }), bau('div', { class: 'gross', style: 'margin-top:20px' }, bau('div', {}, bau('b', { text: heute }), 'heute dein Bestes'), bau('div', {}, bau('b', { text: stand.dailyZuletzt === h ? stand.dailyVersuche : 0 }), 'Versuche'), bau('div', {}, bau('b', { text: serie }), serie === 1 ? 'Tag in Folge' : 'Tage in Folge')),
    bau('button', { type: 'button', class: 'haupt', text: 'Daily starten', klick: () => { Ton.wecken(); Ton.effekt('klick'); neuerLauf('daily', saatAusText('OrbitDashDaily-' + tag())); } }),
    tage.length ? [bau('h3', { text: 'Letzte Tage' }), bau('ul', { class: 'liste ohne' }, tage.map(k => bau('li', {}, bau('span', { class: 'wer', text: tagSchoen(k) }), bau('span', { class: 'wert', text: stand.dailyBest[k] }))))] : null]);
}

/* ---- Duelle ohne Server: Startzahl und Punkte stecken im Link ---- */
const nurAscii = t => t.replace(/[äöüßıÄÖÜ]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', ı: 'i', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue' })[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const duellCode = (saat, punkte) => 'duell-' + (saat >>> 0).toString(36) + '-' + punkte + '-' + (nurAscii(spielerName()) || 'Freund');
function liesDuell(t) { const m = /duell-([0-9a-z]{1,7})-(\d{1,4})(?:-([A-Za-z0-9-]{1,18}))?/i.exec(t || ''); if (!m) return null; const saat = parseInt(m[1], 36); return saat <= 0xffffffff ? { saat: saat >>> 0, punkte: ganz(m[2]), name: (m[3] || 'Freund').replace(/-/g, ' ').trim() || 'Freund' } : null; }
function merkeDuell(d) { if (!stand.duelle.some(u => u.saat === d.saat && u.name === d.name && u.punkte === d.punkte)) { stand.duelle.unshift({ ...d, meine: 0, gespielt: false }); stand.duelle.length = Math.min(stand.duelle.length, 20); speichere(); } }
async function sendeDuell() {
  const link = SEITE + '#' + duellCode(lauf.saat, lauf.punkte), text = 'Ich habe ' + punkteText(lauf.punkte) + ' in Orbit Dash. Schaffst du mehr? Du bekommst genau dieselben Balken:';
  if (navigator.share) { try { await navigator.share({ title: 'Orbit Dash Duell', text, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  if (await kopiere(text + ' ' + link)) toast('Duell-Link kopiert. Schick ihn an einen Freund.'); else oeffne('link', 'Duell senden', [bau('p', { text: 'Kopiere diesen Link und schick ihn an einen Freund.' }), bau('div', { class: 'feld' }, bau('input', { id: 'linkFeld', readonly: true, value: link, 'aria-label': 'Duell-Link' }))]);
}
async function kopiere(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { try { const f = bau('textarea', { style: 'position:fixed;opacity:0' }); f.value = t; document.body.append(f); f.select(); const ok = document.execCommand('copy'); f.remove(); return ok; } catch (x) { return false; } } }
function starteDuell(d) { Ton.wecken(); Ton.effekt('klick'); neuerLauf('duell', d.saat, d); }
function blattDuell(neu = null) {
  const feld = bau('input', { id: 'duellFeld', type: 'text', placeholder: 'Link oder Code einfügen', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Duell-Link oder Code' });
  const annehmen = () => { const d = liesDuell(feld.value); if (!d) { Ton.effekt('nein'); toast('Das ist kein gültiger Duell-Link'); return; } merkeDuell(d); blattDuell(d); };
  oeffne('duell', neu ? 'Du wirst herausgefordert' : 'Duell', neu ? [
    bau('p', { text: neu.name + ' hat ' + punkteText(neu.punkte) + ' geschafft. Du bekommst genau dieselben Balken. Schlägst du das?' }), bau('button', { type: 'button', class: 'haupt', text: 'Annehmen', klick: () => starteDuell(neu) }), bau('div', { class: 'reihe', style: 'margin-top:14px' }, bau('button', { type: 'button', class: 'neben', text: 'Später', klick: () => blattDuell() }))
  ] : [
    bau('p', { text: 'Spiel eine Runde und tippe danach auf „Duell senden“. Dein Freund öffnet den Link und bekommt genau dieselben Balken. Startzahl, Punkte und dein Name stehen nur im Link, nirgendwo sonst.' }),
    bau('button', { type: 'button', class: 'haupt', text: 'Runde für ein Duell spielen', klick: () => { Ton.wecken(); Ton.effekt('klick'); neuerLauf('normal'); } }),
    bau('h3', { text: 'Herausforderung annehmen' }), bau('div', { class: 'feld' }, feld, bau('button', { type: 'button', class: 'neben', text: 'Öffnen', klick: annehmen })),
    stand.duelle.length ? [bau('h3', { text: 'Deine Duelle' }), bau('ul', { class: 'liste' }, stand.duelle.map(d => bau('li', { role: 'button', tabindex: 0, class: d.gespielt && d.meine > d.punkte ? 'ich' : null, klick: () => starteDuell(d) }, bau('span', {}, zeichen('duell')), bau('span', { class: 'wer' }, d.name, bau('small', { text: !d.gespielt ? 'noch nicht gespielt' : d.meine > d.punkte ? 'gewonnen' : d.meine === d.punkte ? 'Gleichstand' : 'noch offen, tippe zum Spielen' })), bau('span', { class: 'wert', text: (d.gespielt ? d.meine : '–') + ' : ' + d.punkte }))))] : null]);
}

function blattOptionen() {
  const schalter = (text, an, fn) => bau('button', { type: 'button', class: 'schalter', role: 'switch', 'aria-checked': String(an), klick: e => { const neu = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', String(neu)); fn(neu); speichere(); Ton.effekt('klick'); } }, text, bau('span'));
  const name = bau('input', { id: 'nameFeld', type: 'text', maxlength: 18, placeholder: 'Dein Name', value: spielerName(), autocomplete: 'nickname', 'aria-label': 'Dein Name' }); name.addEventListener('input', () => ablage.schreib(NAMENSCHLUESSEL, name.value.trim().slice(0, 18)));
  const code = bau('input', { id: 'codeFeld', type: 'text', placeholder: 'Code einfügen', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Sicherungscode' }), iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  oeffne('optionen', 'Einstellungen', [
    schalter('Musik', stand.music, v => { stand.music = v; Ton.wecken(); Ton.musik(v); }), schalter('Effekte', stand.sound, v => { stand.sound = v; Ton.wecken(); Ton.effekte(v); }), navigator.vibrate ? schalter('Vibration', stand.vib, v => { stand.vib = v; }) : null, schalter('Weniger Bewegung', stand.ruhig, v => { stand.ruhig = v; }),
    bau('h3', { text: 'Dein Name' }), bau('p', { text: 'Steht in deiner Rangliste und in Duell-Links, die du verschickst.' }), bau('div', { class: 'feld' }, name),
    bau('h3', { text: 'So spielst du' }), bau('p', { text: 'Ein Tipp hebt dich kurz an. Flieg durch die Öffnungen, jeder Balken bringt einen Punkt. Das Schild rettet dich einmal, die Uhr bremst die Welt, die Doppelmünze verdoppelt deine Coins. Am Computer fliegst du mit der Leertaste, Pause ist P.' }),
    bau('h3', { text: 'Spielstand sichern' }), bau('p', { text: 'Dein Spielstand liegt nur in diesem Browser. Safari kann ihn löschen, wenn du das Spiel länger nicht öffnest. Mit dem Code holst du alles zurück oder nimmst es auf ein anderes Gerät mit.' }),
    iphone ? bau('p', { text: 'Am sichersten: In Safari auf Teilen tippen und „Zum Home-Bildschirm“ wählen. Danach das Spiel immer von dort öffnen.' }) : null,
    bau('div', { class: 'reihe', style: 'margin-top:12px' }, bau('button', { type: 'button', class: 'neben', style: 'background:var(--flaeche)', text: 'Code kopieren', klick: async () => { const c = sicherung(); if (await kopiere(c)) toast('Code kopiert. Heb ihn gut auf.'); else { code.value = c; code.select(); toast('Markiere den Code und kopiere ihn'); } } })),
    bau('div', { class: 'feld' }, code, bau('button', { type: 'button', class: 'neben', text: 'Laden', klick: async () => { const s = ausSicherung(code.value); if (!s) { if (await istErfinderCode(code.value)) return werdeErfinder(); Ton.effekt('nein'); toast('Dieser Code ist nicht gültig'); return; } if (stand.erfinder) s.erfinder = true; stand = pruefeStand(s); speichere(); toast('Spielstand geladen'); ladeAlles([...weltBilder(welt()), ...grundBilder()]).then(() => { setzeWelt(); raeumeAuf(); }); blattOptionen(); } })),
    bau('h3', { text: 'Datenschutz' }), bau('p', { text: 'Orbit Dash hat kein Konto, keine Werbung und kein Tracking. Rekord, Coins, Name und Duelle bleiben auf deinem Gerät.' }), bau('p', { text: 'Die Seite liegt bei GitHub. Beim Laden sieht GitHub deine IP-Adresse, so wie jeder Anbieter, bei dem eine Webseite liegt.' }), bau('p', { class: 'klein', style: 'margin-top:18px', text: 'Version ' + VERSION + (ablage.geht ? '' : '. Dein Browser erlaubt kein Speichern, der Stand geht beim Schließen verloren.') })]);
}
// Erfinder-Code: öffnet alle Figuren und Welten. Hier steht nur die Prüfsumme, aus ihr lässt sich der Code nicht ablesen.
const ERFINDER_SUMME = '07b88a59565275b0e0a14230130ab6f63ed2cb4d763f70411fa0d0630fee44ec';
async function istErfinderCode(text) {
  const c = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^ERFINDER/, ''); if (c.length !== 12 || !window.crypto || !crypto.subtle) return false;
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('orbit-dash-erfinder:' + c)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('') === ERFINDER_SUMME; } catch (e) { return false; }
}
function werdeErfinder() { stand.erfinder = true; stand = pruefeStand(stand); speichere(); if (lauf.status === 'lauf') pausiere(); zeigeStart(); blattShop(); Ton.effekt('rekord'); toast('Willkommen, Erfinder! Alles ist offen.'); }
async function pruefeErfinderLink() { // Link #erfinder-…: danach verschwindet der Code aus der Adresse, damit man ihn nicht versehentlich mitschickt
  if (!/^#erfinder-/i.test(location.hash)) return; const c = location.hash.slice(1); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (await istErfinderCode(c)) werdeErfinder(); else toast('Dieser Code ist nicht gültig');
}
const pruefzahl = t => (saatAusText(t) % 46656).toString(36).padStart(3, '0');
function sicherung() { const t = btoa(unescape(encodeURIComponent(JSON.stringify({ ...stand, name: spielerName() })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return 'ORBIT5.' + t + '.' + pruefzahl(t); }
function ausSicherung(c) { try { const m = /ORBIT5\.([A-Za-z0-9_-]+)\.([0-9a-z]{3})/.exec(c || ''); if (!m || pruefzahl(m[1]) !== m[2]) return null; const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); if (typeof d.name === 'string') ablage.schreib(NAMENSCHLUESSEL, d.name.slice(0, 18)); return pruefeStand(d); } catch (e) { return null; } }

setInterval(() => { // drehende Vorschau im Shop
  if ($('blatt').hidden || !vorschauen.length) return; const t = performance.now() / 1000;
  for (const { c, f } of vorschauen) { const e = bildLager.get('fig-' + f.key); if (!e || !e.ok) continue; const g = c.getContext('2d'), b = e.b / 6, i = Math.floor(t * f.tempo) % f.bilder; g.clearRect(0, 0, 288, 288); const v = g.createRadialGradient(144, 150, 10, 144, 150, 150); v.addColorStop(0, f.schweif[2] + '90'); v.addColorStop(1, f.schweif[2] + '00'); g.fillStyle = v; g.fillRect(0, 0, 288, 288); g.drawImage(e.bild, (i % 6) * b, Math.floor(i / 6) * b, b, b, -36, -36, 360, 360); }
}, 60);

/* ============================== 9 Start ============================== */
const erstes = fn => () => { Ton.wecken(); Ton.musik(stand.music); Ton.effekt('klick'); fn(); };
$('spielenKnopf').addEventListener('click', erstes(() => neuerLauf('normal')));
$('optionenKnopf').addEventListener('click', erstes(blattOptionen));
document.querySelectorAll('[data-blatt]').forEach(k => k.addEventListener('click', erstes(() => ({ daily: blattDaily, duell: () => blattDuell(), shop: () => blattShop(), rang: () => blattRang() })[k.dataset.blatt]())));
$('blattZu').addEventListener('click', erstes(schliesse));
$('blatt').addEventListener('click', e => { if (e.target === $('blatt')) schliesse(); });
$('pauseKnopf').addEventListener('click', pausiere); $('weiterKnopf').addEventListener('click', erstes(weiter));
$('pauseNeu').addEventListener('click', erstes(() => { if (lauf.punkte) bucheLauf(); neuerLauf(lauf.modus, lauf.modus === 'normal' ? neueSaat() : lauf.saat, lauf.duell); }));
$('pauseMenue').addEventListener('click', erstes(() => { if (lauf.punkte) bucheLauf(); zeigeStart(); }));
$('nochmalKnopf').addEventListener('click', nochmal); $('endeMenue').addEventListener('click', erstes(zeigeStart)); $('endeDuell').addEventListener('click', erstes(sendeDuell));
flaeche.addEventListener('pointerdown', e => { e.preventDefault(); Ton.wecken(); if (lauf.status === 'lauf') tippen(); });
$('ende').addEventListener('pointerdown', e => { if (!e.target.closest('button')) { e.preventDefault(); Ton.wecken(); nochmal(); } }); // irgendwo tippen = sofort nochmal
$('ende').addEventListener('click', () => {});

addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input')) { if (e.key === 'Escape') e.target.blur(); return; }
  const flug = e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w';
  if (e.key === 'Escape' || e.key === 'p') { if (!$('blatt').hidden) schliesse(); else if (lauf.status === 'lauf') pausiere(); else if (lauf.status === 'pause') weiter(); return; }
  if (e.repeat) { if (flug && lauf.status === 'lauf') e.preventDefault(); return; }
  if (flug && lauf.status === 'lauf') { e.preventDefault(); Ton.wecken(); tippen(); return; }
  const knopf = document.activeElement && document.activeElement.matches('button,[role=button]') && !document.activeElement.closest('[hidden]');
  if ((flug || e.key === 'Enter') && !knopf) { if (lauf.status === 'ende' && $('blatt').hidden) { e.preventDefault(); Ton.wecken(); nochmal(); } else if (lauf.status === 'start' && $('blatt').hidden) { e.preventDefault(); erstes(() => neuerLauf('normal'))(); } }
  else if (e.key === 'Enter' && document.activeElement.matches('[role=button]:not(button)')) document.activeElement.click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (lauf.status === 'zaehlt') { clearInterval(zaehlUhr); $('zaehler').hidden = true; lauf.status = 'lauf'; } pausiere(); speichere(); Ton.ruhe(true); } else { letzteZeit = 0; Ton.ruhe(false); } });
addEventListener('pagehide', speichere);
let groesseUhr = 0; const neuVermessen = () => { const alt = feldB / feldH; groesse(); if (lauf.status === 'lauf' && !lauf.wartet && Math.abs(feldB / feldH - alt) > 0.35) pausiere(); };
addEventListener('resize', () => { cancelAnimationFrame(groesseUhr); groesseUhr = requestAnimationFrame(neuVermessen); });
document.addEventListener('gesturestart', e => e.preventDefault());
addEventListener('hashchange', () => { pruefeErfinderLink(); const d = liesDuell(location.hash); if (d) { merkeDuell(d); if (lauf.status === 'lauf') pausiere(); zeigeStart(); blattDuell(d); } });

async function starte() {
  setzeWelt(); groesse(); Ton.effekte(stand.sound); requestAnimationFrame(bildlauf);
  const ring = document.querySelector('#laden .ring'), melde = p => ring.style.setProperty('--stand', p);
  let ok = await ladeAlles([...weltBilder(welt()), ...grundBilder()], melde);
  if (!ok) ok = await ladeAlles([...weltBilder(welt()), ...grundBilder()], melde); // einmal nachfassen; notfalls läuft das Spiel mit einfachen Formen
  if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('700 20px Adventor'), new Promise(r => setTimeout(r, 1200))]).catch(() => {});
  groesse(); $('laden').classList.add('weg'); zeigeStart(); setTimeout(() => { $('laden').hidden = true; }, 450);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  pruefeErfinderLink(); const d = liesDuell(location.hash); if (d) { merkeDuell(d); blattDuell(d); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
}
starte();
