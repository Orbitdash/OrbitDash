# Zoobst

Obst trifft Zoo: Zwei gleiche Tiere verschmelzen zum nächsten. Spielen: https://muratyilmaz575-alt.github.io/OrbitDash/zoobst/

## Dateien

- `index.html`: Aufbau der Seite
- `stil.css`: Aussehen von Menü, Karten und Anzeigen
- `tiere.js`: die elf Tiere mit Namen, Sprüchen, Farben und Größen
- `kern.js`: Spiellogik (Fallen, Stapeln, Verschmelzen, Blitz), ohne Anzeige
- `ton.js`: Musik, Effekte und Tierstimmen, entstehen komplett im Browser
- `spiel.js`: Zeichnen, Bedienung, Menü, Sammelbuch
- `bilder/`: Tiere, Kiste, Greifer, Gewächshaus, Schriftzug, App-Symbol
- `schrift/`: Archivo Black und DM Sans (SIL Open Font License, siehe `schrift/LIZENZ.txt`)

## Datenschutz

Kein eigener Server, kein Konto, keine Werbung, kein Tracking. Der Spielstand bleibt auf dem Gerät des Spielers.

## Werte zum Einstellen (oben in `kern.js`)

- Wie schnell das nächste Tier kommt: `NACHSCHUB`
- Wie lange ein Tier über den Rand ragen darf: `GEDULD`
- Wie oft man für einen neuen Blitz verschmelzen muss: `BLITZ_KOSTEN`
- Welche Tiere wie oft fallen: `ABWURF`
- Größe der Tiere: `r` in `tiere.js`
