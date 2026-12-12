"use strict";

// Die Verdrahtung in main.js: nutzerdatenLesen/nutzerdatenSchreiben, wie die
// App sie beim Start benutzt. Die echten Funktionen werden aus dem Quelltext
// geschnitten und gegen einen Datenordner mit Sicherungen ausgefuehrt.
//
// Der Fall, um den es geht: favorites.json ist nach einem Absturz abgeschnitten.
// Vorher wurde daraus beim Start still eine leere Mediathek, und das naechste
// Speichern schrieb sie fest.

const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const ablage = require("../src/ablage");
const sicherung = require("../src/sicherung");

const quelle = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
const von = quelle.indexOf("// Was beim Start geschehen ist und angezeigt werden muss");
const bis = quelle.indexOf("function ablageHinweiseZeigen(", von);
if (von < 0 || bis < 0) throw new Error("nutzerdatenLesen in main.js nicht gefunden");

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-nutzerdaten-"));
const SICHERUNGEN_DIR = path.join(DATA_DIR, "sicherungen");
fs.mkdirSync(SICHERUNGEN_DIR);
const meldungen = [];
const dialoge = [];
const kontext = vm.createContext({
  ablage, sicherung, path, SICHERUNGEN_DIR, Date, Array, Boolean, Set,
  ensureDataDir: () => true, mainWindow: null,
  dialog: { showMessageBox: (hinweis) => { dialoge.push(hinweis); return Promise.resolve({ response: 0 }); } },
  console: { warn: (...t) => meldungen.push(t.join(" ")), error: (...t) => meldungen.push(t.join(" ")), log() {} }
});
vm.runInContext(`${quelle.slice(von, bis)}\nthis.nutzerdatenLesen = nutzerdatenLesen; this.nutzerdatenSchreiben = nutzerdatenSchreiben;`
  + " this.ablageHinweise = ablageHinweise; this.ablageGesperrt = ablageGesperrt;", kontext);

try {
  const FAVORITES_FILE = path.join(DATA_DIR, "favorites.json");
  const SESSION_FILE = path.join(DATA_DIR, "sitzungen.json");
  const bestand = [{ id: "a", title: "Naruto" }, { id: "b", title: "Bleach" }, { id: "c", title: "One Piece" }];
  fs.writeFileSync(path.join(SICHERUNGEN_DIR, "ELFIX-vor-update-20261201-214126.elfix.json"),
    JSON.stringify(sicherung.bauen({ favorites: bestand, sitzungen: [{ id: "s1" }], providers: [] })));

  // 1. Gesund: wird gelesen, nichts wird gemeldet.
  kontext.nutzerdatenSchreiben(FAVORITES_FILE, JSON.stringify(bestand));
  pruefe("Eine gesunde Mediathek wird gelesen",
    kontext.nutzerdatenLesen(FAVORITES_FILE, "favorites", []).length === 3 && kontext.ablageHinweise.length === 0);

  const vorPlatzmangel = fs.readFileSync(FAVORITES_FILE, "utf8");
  const schreiben = kontext.ablage.sicherSchreiben;
  kontext.ablage.sicherSchreiben = () => { const fehler = new Error("ENOSPC"); fehler.code = "ENOSPC"; throw fehler; };
  const nichtGespeichert = kontext.nutzerdatenSchreiben(FAVORITES_FILE, "[]");
  kontext.ablage.sicherSchreiben = schreiben;
  pruefe("Volle Festplatte beendet den Hauptprozess nicht und behaelt die Daten",
    nichtGespeichert === false && fs.readFileSync(FAVORITES_FILE, "utf8") === vorPlatzmangel);
  pruefe("Der Platzmangel wird dem Nutzer angezeigt", dialoge.length === 1 && /Festplatte ist voll/.test(dialoge[0].message));

  // 2. Abgeschnitten nach einem Absturz: kommt aus der Sicherung zurueck.
  fs.writeFileSync(FAVORITES_FILE, JSON.stringify(bestand).slice(0, 30));
  const gerettet = kontext.nutzerdatenLesen(FAVORITES_FILE, "favorites", []);
  pruefe("Eine abgeschnittene Mediathek wird aus der Sicherung wiederhergestellt, nicht geleert",
    Array.isArray(gerettet) && gerettet.length === 3, JSON.stringify(gerettet));
  const beiseite = fs.readdirSync(DATA_DIR).filter((name) => name.startsWith("favorites.json.defekt-"));
  pruefe("Die kaputte Datei liegt daneben", beiseite.length === 1);
  pruefe("Und der gerettete Stand steht sofort wieder auf der Platte",
    JSON.parse(fs.readFileSync(FAVORITES_FILE, "utf8")).length === 3);
  pruefe("Und das wird gemeldet - mit Datum der Sicherung und Hinweis auf Fehlendes",
    kontext.ablageHinweise.length === 1 && /wiederhergestellt/.test(kontext.ablageHinweise[0])
    && /fehlt/.test(kontext.ablageHinweise[0]) && kontext.ablageHinweise[0].includes(beiseite[0]),
    kontext.ablageHinweise.join(" | "));
  kontext.ablageHinweise.length = 0;

  // 3. Die Sitzungen haben in der Sicherung eine andere Form als in der Datei.
  fs.writeFileSync(SESSION_FILE, "{\"sitzungen\": [");
  const sitzungen = kontext.nutzerdatenLesen(SESSION_FILE, "sitzungen", null, (liste) => ({ sitzungen: liste }));
  pruefe("Sitzungen kommen in Dateiform aus der Sicherung", sitzungen?.sitzungen?.[0]?.id === "s1", JSON.stringify(sitzungen));
  kontext.ablageHinweise.length = 0;

  // 4. Fehlt die Datei: Ersatz, keine Sicherung (ein bewusst geleerter Bestand
  //    darf nicht zurueckkommen).
  const PROVIDER_FILE = path.join(DATA_DIR, "providers.json");
  pruefe("Eine fehlende Datei liefert den Ersatz und holt nichts zurueck",
    kontext.nutzerdatenLesen(PROVIDER_FILE, "providers", null) === null && kontext.ablageHinweise.length === 0);

  // 5. Gesperrt beim Start: Ersatz im Speicher, aber die Datei wird nie
  //    ueberschrieben.
  const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ theme: "eigen" }));
  const echtesLesen = fs.readFileSync;
  fs.readFileSync = (pfad, ...rest) => {
    if (pfad === SETTINGS_FILE) { const e = new Error("gesperrt"); e.code = "EBUSY"; throw e; }
    return echtesLesen(pfad, ...rest);
  };
  let gelesen;
  try { gelesen = kontext.nutzerdatenLesen(SETTINGS_FILE, "settings", null); } finally { fs.readFileSync = echtesLesen; }
  kontext.nutzerdatenSchreiben(SETTINGS_FILE, JSON.stringify({ theme: "standard" }));
  pruefe("Eine beim Start gesperrte Datei wird in der Sitzung nicht ueberschrieben",
    gelesen === null && JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")).theme === "eigen"
    && kontext.ablageGesperrt.has(SETTINGS_FILE));
  pruefe("Auch das wird gemeldet", kontext.ablageHinweise.some((text) => /nicht lesen/.test(text)));
  pruefe("Und nichts wurde zur Seite gelegt", !fs.readdirSync(DATA_DIR).some((n) => n.startsWith("settings.json.defekt")));
} finally {
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
}

const fehler = pruefungen.filter((p) => !p).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
