"use strict";
// Ton-Einstellungen: Angleichen, Nachtmodus, Start-Lautstaerke, Boost, Ausgabegeraet.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};
const lesen = (datei) => fs.readFileSync(path.join(__dirname, "..", datei), "utf8").replace(/\r/g, "");
const spieler = lesen("src/renderer/spieler.js");
const main = lesen("src/main.js");
const html = lesen("src/renderer/index.html");
const renderer = lesen("src/renderer/renderer.js");
const netz = lesen("src/spieler-netz.js");
const funktion = (quelle, name) => {
  const start = quelle.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(name);
  return quelle.slice(start, quelle.indexOf("\n}\n", start) + 2);
};

// --- Angleichen als reine Rechnung ------------------------------------------
const kontext = vm.createContext({ Math, Number });
vm.runInContext(spieler.slice(spieler.indexOf("const TON_ZIEL_DB"), spieler.indexOf("let tonEinstellung")), kontext);
vm.runInContext(funktion(spieler, "tonAngleichSchritt"), kontext);
const schritt = kontext.tonAngleichSchritt;
let stand = null;
for (let i = 0; i < 40; i++) stand = schritt(stand, -32, 0.25);
pruefe("Leise Folge (-32 dB) wird angehoben, Richtung -20 dB", stand.verstaerkungDb > 11 && stand.verstaerkungDb <= 12,
  stand.verstaerkungDb.toFixed(1));
stand = null;
for (let i = 0; i < 40; i++) stand = schritt(stand, -10, 0.25);
pruefe("Laute Folge (-10 dB) wird gedaempft, hoechstens um 10 dB", Math.abs(stand.verstaerkungDb + 10) < 0.01);
const vorPause = stand.verstaerkungDb;
for (let i = 0; i < 40; i++) stand = schritt(stand, -70, 0.25);
pruefe("Stille Pausen veraendern die Verstaerkung nicht", stand.verstaerkungDb === vorPause);
stand = null;
for (let i = 0; i < 80; i++) stand = schritt(stand, -20, 0.25);
const eingependelt = stand.verstaerkungDb;
stand = schritt(stand, -5, 0.25);
pruefe("Ein kurzer Knall reisst die Verstaerkung nicht herum (traege nach dem Einpendeln)",
  Math.abs(stand.verstaerkungDb - eingependelt) < 1, `${eingependelt.toFixed(2)} -> ${stand.verstaerkungDb.toFixed(2)}`);

// --- Kette und Geraete -------------------------------------------------------
pruefe("Die Kette entsteht erst, wenn eine Einstellung sie braucht",
  /if \(!tonKette && !tonBrauchtKette\(tonEinstellung\)\)/.test(spieler));
pruefe("Angleichen misst bereinigt um den Lautstaerkeregler",
  /20 \* Math\.log10\(effektiv \/ bild\.volume\)/.test(spieler));
pruefe("Ein Begrenzer faengt Boost und Angleichen ab", /begrenzer\.ratio\.value = 20/.test(spieler)
  && /boost\.connect\(begrenzer\)/.test(spieler));
pruefe("Ausgabegeraet ueber den Namen, mit Kette ueber ein <audio> (kein AudioContext.setSinkId in Electron 45)",
  /eintrag\.label === name/.test(spieler) && /createMediaStreamDestination\(\)/.test(spieler)
  && /kette\.element\.setSinkId\(kennung\)/.test(spieler));
pruefe("Start-Lautstaerke nur beim ersten Auftrag, danach bleibt der Regler",
  /if \(!tonStartGesetzt && typeof tonEinstellung\.start === "number"\)/.test(spieler)
  && /tonAuftrag\(auftrag\.ton\)/.test(spieler));

// --- Einstellungen -------------------------------------------------------------
const normal = vm.createContext({ Number, Math });
vm.runInContext(funktion(main, "tonNormalisieren"), normal);
const leer = normal.tonNormalisieren({});
pruefe("Von Haus aus: Angleichen an, Rest aus", leer.angleichen === true && leer.nachtmodus === false
  && leer.start === "zuletzt" && leer.boost === 100 && leer.ausgabe === "");
const kaputt = normal.tonNormalisieren({ boost: 900, start: 250, ausgabe: 5, angleichen: false });
pruefe("Unsinnige Werte fallen auf sichere zurueck", kaputt.boost === 100 && kaputt.start === "zuletzt"
  && kaputt.ausgabe === "" && kaputt.angleichen === false);
pruefe("Gewaehltes bleibt", JSON.stringify(normal.tonNormalisieren({ boost: 150, start: 50, nachtmodus: true, ausgabe: "Boxen" }))
  === JSON.stringify({ angleichen: true, nachtmodus: true, start: 50, boost: 150, ausgabe: "Boxen" }));
pruefe("Der Player bekommt die Einstellung im Auftrag und bei jeder Aenderung",
  /ton: settings\.ton \|\| tonNormalisieren\(\{\}\)/.test(main) && /send\("spieler:ton"/.test(main));
pruefe("Eigene Seite Ton mit allen Feldern", /data-tab="ton"/.test(html) && /data-page="ton"/.test(html)
  && ["tonAngleichen", "tonNachtmodus", "tonStart", "tonBoost", "tonAusgabe", "tonKlickToene", "tonMikrofon"]
    .every((id) => html.includes(`id="${id}"`)));
pruefe("Gespeichert wird beim Aendern", /settings\.ton = tonAuslesen\(\)/.test(renderer)
  && /\[tonAngleichen, tonNachtmodus, tonStart, tonBoost, tonAusgabe\]\) feld\?\.addEventListener\("change", saveSettings\)/.test(renderer));

// --- Berechtigungen bleiben eng --------------------------------------------------
pruefe("Hauptfenster: nur die Pruefung fuer Geraetenamen, Anfragen weiter abgelehnt",
  /setPermissionRequestHandler\(\(_inhalt, _recht, antwort\) => antwort\(false\)\)/.test(main)
  && /recht === "media" && details\?\.mediaType === "audio"\) \|\| recht === "speaker-selection"/.test(main)
  && /inhalt !== mainWindow\.webContents/.test(main));
pruefe("Player: ebenso eng, nur fuer die eigene Seite",
  /setPermissionRequestHandler\(\(_inhalt, _recht, antwort\) => antwort\(false\)\)/.test(netz)
  && /String\(herkunft \|\| ""\)\.startsWith\("file:\/\/"\)/.test(netz));

// --- Das ELFIX-Intro (23.12.2026: "leiser") ----------------------------------
{
  const intro = vm.createContext({ Math, Number });
  vm.runInContext(`${/const INTRO_PEGEL = [^;]+;/.exec(spieler)[0]}\n${funktion(spieler, "introLautstaerke")}`, intro);
  const laut = intro.introLautstaerke;
  pruefe("Intro: deutlich leiser als die Folge und folgt dem Regler",
    laut("100") <= 0.25 && laut("100") > 0.1 && Math.abs(laut("50") - laut("100") / 2) < 1e-9);
  pruefe("Intro: Regler auf 0 ist still, nicht volle Lautstaerke", laut("0") === 0 && laut(0) === 0);
}

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
