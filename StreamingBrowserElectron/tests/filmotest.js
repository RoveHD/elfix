"use strict";
// Filmo (7.12.2026): Deutsch/Englisch liegen als Tonspuren in EINER Datei, und
// Filmo-Filme bekamen im Direktbetrieb nie Bild und Titel.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const pruefungen = [];
const pruefe = (name, bedingung) => { pruefungen.push(Boolean(bedingung)); console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}`); };
const spieler = fs.readFileSync(path.join(__dirname, "../src/renderer/spieler.js"), "utf8");
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
function stueck(quelle, anfang, ende) { const a = quelle.indexOf(anfang); return quelle.slice(a, quelle.indexOf(ende, a)); }
const k = {};
vm.createContext(k);
vm.runInContext(stueck(spieler, "const SPRACH_KUERZEL", "function fassungWechseln(").replace("const SPRACH_KUERZEL", "var SPRACH_KUERZEL"), k);
const hls = { audioTracks: [{ lang: "de", name: "Deutsch" }, { lang: "en", name: "English" }], audioTrack: 0 };
pruefe("Englisch findet die englische Spur", k.tonspurIndex(hls, "Englisch") === 1);
pruefe("Deutsch findet die deutsche Spur", k.tonspurIndex(hls, "Deutsch") === 0);
k.tonspurWaehlen(hls, "Englisch");
pruefe("Spurwechsel setzt audioTrack", hls.audioTrack === 1);
pruefe("Eine einzige Spur ist keine Wahl", k.tonspurIndex({ audioTracks: [{ lang: "de" }] }, "Englisch") === -1);
pruefe("Spur wird beim Laden und bei neuen Spurlisten gewaehlt",
  /tonspurWaehlen\(instanz, fassungWahl\.value\);\s*instanz\.startLoad\(0\);/.test(spieler) && /Hls\.Events\.AUDIO_TRACKS_UPDATED/.test(spieler));
pruefe("Fassungswechsel per Spur laedt nicht neu, merkt aber",
  /if \(hls && tonspurIndex\(hls, name\) >= 0\) \{[\s\S]{0,400}bruecke\.fassungGemerkt/.test(spieler)
  && /ipcMain\.handle\("spieler:fassung-gemerkt"/.test(main));
pruefe("Filmo bekommt Bild und Titel ueber die eigene Seite",
  /isFilmoFavoriteRecord\(favorite\)\) return fetchFilmoArtwork/.test(main) && /img\/poster\/desktop\/\$\{poster\[1\]\}\?format=jpg/.test(main));
const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
