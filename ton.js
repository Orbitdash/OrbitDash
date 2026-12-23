/* Orbit Dash 5 – Ton
   Alle Klänge und die Musik entstehen im Browser. Keine Audiodateien, kein fremdes Material. */
'use strict';

const Ton = (() => {
  let ac = null, aus = null, musikBus = null, effektBus = null, filter = null, hall = null, echo = null;
  let effekteAn = true, musikAn = true, welt = 'neon', laeuft = false, uhr = 0, schrittNr = 0, naechste = 0;
  let kraft = 0, kraftZiel = 0, rauschen = null, stumm = false;

  const hz = n => 440 * Math.pow(2, (n - 69) / 12); // Notennummer (MIDI) -> Frequenz

  // Jede Welt hat Tempo, Akkordfolge (Notennummern) und eigene Klangfarbe
  const STIL = {
    neon:  { bpm: 104, grund: 72, akkorde: [[57,60,64,71],[53,57,60,67],[48,55,64,67],[55,59,62,69]], bass: [33,29,36,31], zupf: 'square',   zupfOkt: 12, hell: 2600, muster: [0,2,1,3,2,1,3,2], kick: [0,4,8,12], hat: 2, pad: 'sawtooth' },
    nature:{ bpm: 96, grund: 72, akkorde: [[60,64,67,74],[59,62,67,71],[57,60,64,72],[53,60,65,69]], bass: [36,31,33,29], zupf: 'sine',     zupfOkt: 12, hell: 3400, muster: [0,1,2,3,2,1,2,3], kick: [0,8], hat: 2, pad: 'triangle' },
    lava:  { bpm: 112, grund: 65, akkorde: [[50,57,62,65],[46,53,58,65],[43,50,58,62],[45,52,57,61]], bass: [26,34,31,33], zupf: 'sawtooth', zupfOkt: 12, hell: 1700, muster: [0,0,2,0,3,0,2,1], kick: [0,3,6,8,11,14], hat: 4, pad: 'sawtooth' },
    ice:   { bpm: 84, grund: 67, akkorde: [[52,59,66,71],[48,55,64,71],[55,59,62,69],[50,57,62,66]], bass: [28,36,31,26], zupf: 'glocke',   zupfOkt: 24, hell: 3000, muster: [0,3,1,2,3,1,2,0], kick: [0,10], hat: 4, pad: 'triangle' },
    sunset:{ bpm: 90, grund: 72, akkorde: [[53,57,60,64],[55,59,62,64],[52,55,59,62],[57,60,64,67]], bass: [29,31,28,33], zupf: 'triangle', zupfOkt: 12, hell: 2100, muster: [0,2,3,1,2,3,1,2], kick: [0,7,10], hat: 2, pad: 'triangle' }
  };

  function aufbauen(kontext) {
    ac = kontext;
    const presse = ac.createDynamicsCompressor();
    presse.threshold.value = -11; presse.knee.value = 8; presse.ratio.value = 10; presse.attack.value = 0.003; presse.release.value = 0.16;
    aus = ac.createGain(); aus.gain.value = 2.1; aus.connect(presse); presse.connect(ac.destination);
    effektBus = ac.createGain(); effektBus.gain.value = effekteAn ? 1.05 : 0; effektBus.connect(aus);
    filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 9000; filter.Q.value = 0.4; filter.connect(aus);
    musikBus = ac.createGain(); musikBus.gain.value = 0; musikBus.connect(filter);

    // Rauschen für Hi-Hat, Wind und Aufprall
    const n = ac.sampleRate; rauschen = ac.createBuffer(1, n, ac.sampleRate);
    const d = rauschen.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    // Raumhall aus auslaufendem Rauschen
    const l = Math.floor(ac.sampleRate * 1.7), ir = ac.createBuffer(2, l, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const k = ir.getChannelData(c); for (let i = 0; i < l; i++) k[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 2.8); }
    hall = ac.createConvolver(); hall.buffer = ir; const hg = ac.createGain(); hg.gain.value = 0.22; hall.connect(hg); hg.connect(filter);

    // Echo für die gezupften Töne
    echo = ac.createDelay(1); echo.delayTime.value = 0.29; const rueck = ac.createGain(); rueck.gain.value = 0.34;
    const eg = ac.createGain(); eg.gain.value = 0.30; echo.connect(rueck); rueck.connect(echo); echo.connect(eg); eg.connect(filter);
  }

  // Muss aus einem Tippen heraus aufgerufen werden (Vorgabe der Browser)
  function wecken() {
    try {
      if (!ac) { const K = window.AudioContext || window.webkitAudioContext; if (!K) return; aufbauen(new K()); }
      if (ac.state !== 'running' && !stumm) ac.resume().catch(() => {});
    } catch (e) { ac = null; }
  }

  function ton(ziel, art, freq, t, dauer, laut, o = {}) {
    const v = ac.createGain(); let q;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(laut, t + (o.an || 0.006));
    v.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    if (art === 'glocke') { // Grundton plus schräger Oberton
      const m = ac.createOscillator(), mg = ac.createGain();
      m.frequency.setValueAtTime(freq * 2.76, t); mg.gain.setValueAtTime(0.35, t); mg.gain.exponentialRampToValueAtTime(0.001, t + dauer * 0.4);
      m.connect(mg); mg.connect(v); m.start(t); m.stop(t + dauer); q = ac.createOscillator(); q.type = 'sine';
    } else { q = ac.createOscillator(); q.type = art; }
    q.frequency.setValueAtTime(freq, t);
    if (o.nach) q.frequency.exponentialRampToValueAtTime(o.nach, t + (o.gleit || dauer));
    if (o.verstimmt) q.detune.setValueAtTime(o.verstimmt, t);
    q.connect(v); let ende = v;
    if (o.tief) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.tief, t); if (o.tiefNach) f.frequency.exponentialRampToValueAtTime(o.tiefNach, t + dauer); f.Q.value = o.q || 0.8; v.connect(f); ende = f; }
    if (o.seite && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.seite; ende.connect(p); ende = p; }
    ende.connect(ziel); if (o.hall) ende.connect(hall); if (o.echo) ende.connect(echo);
    q.start(t); q.stop(t + dauer + 0.03);
  }

  function zisch(ziel, t, dauer, laut, art, f1, f2, q = 0.8) {
    const s = ac.createBufferSource(); s.buffer = rauschen; const f = ac.createBiquadFilter(); f.type = art; f.Q.value = q;
    f.frequency.setValueAtTime(f1, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dauer);
    const g = ac.createGain(); g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    s.connect(f); f.connect(g); g.connect(ziel); s.start(t, Math.random() * 0.5, dauer + 0.05);
  }

  // Ein Sechzehntel der Musik. Mit steigender Punktzahl kommen Bass, Schlagzeug und hohe Töne dazu.
  function spieleSchritt(n, t) {
    const s = STIL[welt] || STIL.neon, takt = Math.floor(n / 16), im = n % 16, a = s.akkorde[takt % 4], sek = 60 / s.bpm / 4;
    if (im === 0) for (let i = 0; i < a.length; i++) {
      const l = 16 * sek * 1.02, laut = s.pad === 'sawtooth' ? 0.030 : 0.050;
      ton(musikBus, s.pad, hz(a[i]), t, l, laut, { an: 0.35, tief: 700 + 900 * kraft, verstimmt: -6, seite: -0.5 + i * 0.33, hall: true });
      ton(musikBus, s.pad, hz(a[i]), t, l, laut, { an: 0.45, tief: 600 + 700 * kraft, verstimmt: 7, seite: 0.5 - i * 0.33 });
    }
    if (n % 2 === 0) {
      const i = s.muster[(n / 2) % 8], hoch = (takt % 2 === 1 && im >= 8) ? 12 : 0;
      if (kraft > 0.02 || im % 4 === 0) ton(musikBus, s.zupf, hz(a[i] + s.zupfOkt + (kraft > 0.55 ? hoch : 0)), t, s.zupf === 'glocke' ? 0.9 : 0.24, (s.zupf === 'square' || s.zupf === 'sawtooth' ? 0.030 : 0.075) * (0.55 + 0.45 * kraft + (im % 8 === 0 ? 0.25 : 0)), { tief: s.hell, tiefNach: s.hell * 0.35, seite: (i - 1.5) * 0.25, echo: true });
    }
    if (kraft > 0.10) {
      const b = s.bass[takt % 4]; const m = welt === 'lava' ? im % 2 === 0 : (im % 4 === 0 || im === 6 || im === 14);
      if (m) ton(musikBus, 'triangle', hz(b + 12), t, sek * 2.4, 0.17, { tief: 420 });
      if (m && s.pad === 'sawtooth') ton(musikBus, 'sawtooth', hz(b + 12), t, sek * 1.8, 0.035, { tief: 520 });
    }
    if (kraft > 0.22 && s.kick.includes(im)) { ton(musikBus, 'sine', 125, t, 0.20, 0.34, { nach: 44, gleit: 0.12, an: 0.002 }); }
    if (kraft > 0.35 && im % s.hat === (s.hat === 4 ? 2 : 0)) zisch(musikBus, t, im % 4 === 2 ? 0.07 : 0.03, 0.045, 'highpass', 7800);
    if (kraft > 0.50 && (im === 4 || im === 12)) { zisch(musikBus, t, 0.14, 0.10, 'bandpass', 1900, 1200, 0.7); ton(musikBus, 'triangle', 190, t, 0.09, 0.07, { nach: 120 }); }
  }

  function planen() {
    if (!ac || !laeuft || ac.state !== 'running') return;
    kraft += (kraftZiel - kraft) * 0.06;
    const sek = 60 / (STIL[welt] || STIL.neon).bpm / 4;
    if (naechste < ac.currentTime - 0.2) naechste = ac.currentTime + 0.05; // nach einer Pause neu ansetzen
    while (naechste < ac.currentTime + 0.16) { spieleSchritt(schrittNr++, naechste); naechste += sek; }
  }

  function musikStart() {
    if (!ac || !musikAn || laeuft) return;
    laeuft = true; schrittNr = 0; naechste = ac.currentTime + 0.06;
    musikBus.gain.cancelScheduledValues(ac.currentTime); musikBus.gain.setValueAtTime(0.0001, ac.currentTime); musikBus.gain.linearRampToValueAtTime(0.95, ac.currentTime + 1.2);
    clearInterval(uhr); uhr = setInterval(planen, 45);
  }
  function musikStopp() {
    laeuft = false; clearInterval(uhr); if (!ac) return;
    const t = ac.currentTime; musikBus.gain.cancelScheduledValues(t); musikBus.gain.setValueAtTime(musikBus.gain.value, t); musikBus.gain.linearRampToValueAtTime(0.0001, t + 0.3);
  }

  const LEITER = [0, 2, 4, 7, 9, 12, 14, 16]; // Fünftonleiter: klingt mit jedem Akkord sauber
  const EFFEKT = {
    flug: t => { ton(effektBus, 'sine', 330, t, 0.13, 0.13, { nach: 620, gleit: 0.08, an: 0.003 }); zisch(effektBus, t, 0.10, 0.05, 'bandpass', 900, 2600, 0.9); },
    punkt: (t, n) => { const g = (STIL[welt] || STIL.neon).grund + LEITER[n % 8]; ton(effektBus, 'triangle', hz(g), t, 0.16, 0.12); ton(effektBus, 'sine', hz(g + 12), t + 0.05, 0.22, 0.08, { hall: true }); },
    coin: (t, n) => { const g = 84 + (n % 3) * 2; ton(effektBus, 'glocke', hz(g), t, 0.16, 0.10); ton(effektBus, 'glocke', hz(g + 5), t + 0.06, 0.30, 0.12, { hall: true }); },
    extra: t => [72, 76, 79, 84, 88].forEach((g, i) => ton(effektBus, 'triangle', hz(g), t + i * 0.05, 0.28, 0.10, { hall: true })),
    schild: t => { ton(effektBus, 'glocke', 440, t, 0.7, 0.20, { nach: 330, hall: true }); zisch(effektBus, t, 0.35, 0.12, 'bandpass', 3800, 900, 1.4); },
    crash: t => { zisch(effektBus, t, 0.55, 0.42, 'lowpass', 2600, 160); ton(effektBus, 'sine', 150, t, 0.45, 0.42, { nach: 38, an: 0.002 }); ton(effektBus, 'sawtooth', 92, t, 0.28, 0.09, { nach: 40, tief: 700 }); },
    rekord: t => [67, 72, 76, 79, 84].forEach((g, i) => { ton(effektBus, 'triangle', hz(g), t + i * 0.09, i === 4 ? 0.9 : 0.24, 0.14, { hall: true }); ton(effektBus, 'square', hz(g), t + i * 0.09, i === 4 ? 0.6 : 0.18, 0.022, { tief: 2200 }); }),
    kauf: t => [79, 83, 86, 91].forEach((g, i) => ton(effektBus, 'glocke', hz(g), t + i * 0.07, 0.5, 0.11, { hall: true })),
    klick: t => { ton(effektBus, 'sine', 780, t, 0.06, 0.08, { nach: 1040 }); },
    nein: t => { ton(effektBus, 'triangle', 220, t, 0.12, 0.12); ton(effektBus, 'triangle', 185, t + 0.10, 0.16, 0.12); },
    zaehl: t => ton(effektBus, 'triangle', 660, t, 0.12, 0.12)
  };

  return {
    wecken,
    effekt(name, n = 0) { if (!ac || !effekteAn || stumm || ac.state !== 'running') return; try { EFFEKT[name](ac.currentTime + 0.001, n); } catch (e) {} },
    musik(an) { musikAn = an; if (an) musikStart(); else musikStopp(); },
    effekte(an) { effekteAn = an; if (ac) effektBus.gain.setTargetAtTime(an ? 1.05 : 0, ac.currentTime, 0.02); },
    welt(w) { if (welt !== w) { welt = w; schrittNr = 0; } },
    // 0 = Menü, 1 = volle Kraft
    kraft(k) { kraftZiel = k; },
    // Klangfilter: normal, Zeitlupe (dumpf), Crash (sehr dumpf)
    farbe(art) { if (!ac) return; const f = art === 'zeitlupe' ? 750 : art === 'crash' ? 420 : 9000; filter.frequency.cancelScheduledValues(ac.currentTime); filter.frequency.setTargetAtTime(f, ac.currentTime, art === 'normal' ? 0.35 : 0.10); },
    ruhe(an) { stumm = an; if (!ac) return; if (an) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); },
    // nur zum Prüfen: Musik und Effekte in einen Offline-Kontext rechnen
    probe(k, w, kr, schritte) { const alt = [ac, aus, musikBus, effektBus, filter, hall, echo, kraft, welt, rauschen]; aufbauen(k); welt = w; kraft = kr; musikBus.gain.value = 0.95; const s = 60 / STIL[w].bpm / 4; for (let i = 0; i < schritte; i++) spieleSchritt(i, 0.05 + i * s); return { dauer: s * schritte, effekt: (n, t, x) => EFFEKT[n](t, x || 0), zurueck() { [ac, aus, musikBus, effektBus, filter, hall, echo, kraft, welt, rauschen] = alt; } }; }
  };
})();
