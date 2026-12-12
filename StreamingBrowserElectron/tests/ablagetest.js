"use strict";

// src/ablage.js: Nutzerdaten ueberleben einen Absturz mitten im Schreiben, und
// eine kaputte Datei wird nicht still durch eine leere ersetzt.

const fs = require("fs");
const os = require("os");
const path = require("path");
const ablage = require("../src/ablage");
const sicherung = require("../src/sicherung");

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-ablage-"));
try {
  const datei = path.join(wurzel, "favorites.json");
  const alt = JSON.stringify([{ id: "a", title: "Naruto" }, { id: "b", title: "Bleach" }]);

  // --- Sicheres Schreiben ------------------------------------------------------
  ablage.sicherSchreiben(datei, alt);
  pruefe("Geschrieben wird der ganze Inhalt", fs.readFileSync(datei, "utf8") === alt);
  pruefe("Keine Zwischendatei bleibt liegen", fs.readdirSync(wurzel).length === 1, fs.readdirSync(wurzel).join(","));

  // Der Absturz mitten im Schreiben: writeSync bricht nach der Haelfte ab.
  const abbrechend = { ...fs, writeSync: (handle, text) => {
    fs.writeSync(handle, String(text).slice(0, 10));
    throw new Error("Stromausfall");
  } };
  let geworfen = false;
  try { ablage.sicherSchreiben(datei, JSON.stringify([{ id: "neu" }]).repeat(50), { fs: abbrechend }); }
  catch (_) { geworfen = true; }
  pruefe("Ein Abbruch mitten im Schreiben laesst die alte Datei unversehrt",
    geworfen && fs.readFileSync(datei, "utf8") === alt);
  pruefe("und hinterlaesst keine halbe Zwischendatei", fs.readdirSync(wurzel).length === 1, fs.readdirSync(wurzel).join(","));

  const keinPlatz = () => { const fehler = new Error("disk full"); fehler.code = "ENOSPC"; throw fehler; };
  for (const [phase, methode] of [["Schreiben", "writeSync"], ["Abschluss", "fsyncSync"], ["Umbenennen", "renameSync"]]) {
    let fehlgeschlagen = false;
    try { ablage.sicherSchreiben(datei, '[{"id":"neu"}]', { fs: { ...fs, [methode]: keinPlatz } }); }
    catch (fehler) { fehlgeschlagen = fehler.code === "ENOSPC"; }
    pruefe(`Platzmangel beim ${phase} behaelt die alte Datei`, fehlgeschlagen && fs.readFileSync(datei, "utf8") === alt);
    pruefe(`Platzmangel beim ${phase} hinterlaesst keine Zwischendatei`, fs.readdirSync(wurzel).length === 1);
  }
  const kurzGeschrieben = { ...fs, writeSync: (handle, text) => fs.writeSync(handle, String(text).slice(0, 5)) };
  let erkannt = false;
  try { ablage.sicherSchreiben(datei, '[{"id":"neu"}]', { fs: kurzGeschrieben }); }
  catch (fehler) { erkannt = fehler.code === "ENOSPC"; }
  pruefe("Eine unvollstaendige Schreiboperation wird erkannt und bewahrt die alte Datei",
    erkannt && fs.readFileSync(datei, "utf8") === alt && fs.readdirSync(wurzel).length === 1);

  // Unter Windows haelt manchmal ein Virenscanner das Ziel kurz fest.
  let versuche = 0;
  const festgehalten = { ...fs, renameSync: (von, nach) => {
    versuche += 1;
    if (versuche < 3) { const e = new Error("busy"); e.code = "EBUSY"; throw e; }
    return fs.renameSync(von, nach);
  } };
  ablage.sicherSchreiben(datei, "[1]", { fs: festgehalten });
  pruefe("Ein kurz festgehaltenes Ziel wird nach einem Moment ersetzt",
    versuche === 3 && fs.readFileSync(datei, "utf8") === "[1]");
  const dauerhaftGesperrt = { ...fs, renameSync: () => { const fehler = new Error("busy"); fehler.code = "EBUSY"; throw fehler; } };
  let nichtUeberschrieben = false;
  try { ablage.sicherSchreiben(datei, "[2]", { fs: dauerhaftGesperrt }); }
  catch (fehler) { nichtUeberschrieben = fehler.code === "EBUSY"; }
  pruefe("Dauerhaft gesperrtes Ziel wird nicht unsicher direkt ueberschrieben",
    nichtUeberschrieben && fs.readFileSync(datei, "utf8") === "[1]" && fs.readdirSync(wurzel).length === 1);

  // Alte eigene Zwischendateien raeumt der Start weg, fremde bleiben.
  const eigene = path.join(wurzel, `.favorites.json${ablage.ZWISCHEN_MARKE}1-1-x.tmp`);
  const fremde = path.join(wurzel, ".taste-cache.json.123-0-1-uuid.tmp");
  fs.writeFileSync(eigene, "x");
  fs.writeFileSync(fremde, "x");
  const alt2 = new Date(Date.now() - 2 * 60 * 60 * 1000);
  fs.utimesSync(eigene, alt2, alt2);
  fs.utimesSync(fremde, alt2, alt2);
  ablage.zwischenAufraeumen(wurzel);
  pruefe("Liegengebliebene eigene Zwischendateien verschwinden, fremde bleiben",
    !fs.existsSync(eigene) && fs.existsSync(fremde));
  fs.rmSync(fremde);

  // --- Lesen -------------------------------------------------------------------
  ablage.sicherSchreiben(datei, alt);
  pruefe("Eine gesunde Datei wird gelesen", ablage.jsonLesen(datei).daten?.length === 2);
  pruefe("Eine fehlende Datei ist kein Schaden", ablage.jsonLesen(path.join(wurzel, "gibtsnicht.json")).zustand === "fehlt");

  fs.writeFileSync(datei, alt.slice(0, 25));
  const kaputt = ablage.jsonLesen(datei, { jetzt: () => new Date(2026, 11, 2, 12, 0, 0) });
  pruefe("Eine abgeschnittene Datei gilt als defekt und wird zur Seite gelegt",
    kaputt.zustand === "defekt" && kaputt.beiseite === `${datei}.defekt-20261202-120000`
    && !fs.existsSync(datei) && fs.readFileSync(kaputt.beiseite, "utf8") === alt.slice(0, 25), JSON.stringify(kaputt));
  fs.writeFileSync(datei, "");
  pruefe("Eine leere Datei ebenso", ablage.jsonLesen(datei).zustand === "defekt" && !fs.existsSync(datei));

  // --- Rueckfall auf die Sicherung ---------------------------------------------
  const sicherungen = path.join(wurzel, "sicherungen");
  fs.mkdirSync(sicherungen);
  const sichern = (name, favorites, alterMs) => {
    const pfad = path.join(sicherungen, name);
    fs.writeFileSync(pfad, JSON.stringify(sicherung.bauen({ favorites, settings: { theme: "dunkel" }, providers: [] })));
    const zeit = new Date(Date.now() - alterMs);
    fs.utimesSync(pfad, zeit, zeit);
  };
  sichern("ELFIX-vor-update-alt.elfix.json", [{ id: "x" }], 3 * 86400000);
  sichern("ELFIX-vor-update-neu.elfix.json", [{ id: "a" }, { id: "b" }, { id: "c" }], 86400000);
  fs.writeFileSync(path.join(sicherungen, "ELFIX-vor-update-kaputt.elfix.json"), "{ halb");
  fs.writeFileSync(path.join(sicherungen, "ELFIX-vor-update-leer.elfix.json"),
    JSON.stringify(sicherung.bauen({ favorites: [] })));
  const optionen = { sicherungen, teil: "favorites", pruefen: sicherung.pruefen,
    brauchbar: (wert) => Array.isArray(wert) && wert.length > 0 };

  fs.writeFileSync(datei, alt.slice(0, 25));
  const gerettet = ablage.ladenMitRueckfall(datei, optionen);
  pruefe("Eine kaputte Mediathek kommt aus der neuesten brauchbaren Sicherung",
    gerettet.zustand === "wiederhergestellt" && gerettet.daten.length === 3
    && gerettet.sicherung.endsWith("neu.elfix.json") && fs.existsSync(gerettet.beiseite), JSON.stringify(gerettet).slice(0, 200));
  pruefe("Kaputte und leere Sicherungen werden uebergangen", gerettet.daten.map((e) => e.id).join("") === "abc");

  const fehlend = ablage.ladenMitRueckfall(path.join(wurzel, "neu.json"), optionen);
  pruefe("Eine fehlende Datei holt nichts aus einer Sicherung", fehlend.zustand === "fehlt" && fehlend.daten === undefined);

  fs.writeFileSync(datei, "{");
  const ohne = ablage.ladenMitRueckfall(datei, { ...optionen, sicherungen: path.join(wurzel, "keine") });
  pruefe("Ohne Sicherung bleibt die kaputte Datei wenigstens erhalten",
    ohne.zustand === "verloren" && fs.existsSync(ohne.beiseite));

  const gesund = ablage.ladenMitRueckfall((ablage.sicherSchreiben(datei, alt), datei), optionen);
  pruefe("Eine gesunde Datei wird nie durch eine Sicherung ersetzt", gesund.zustand === "ok" && gesund.daten.length === 2);
} finally {
  fs.rmSync(wurzel, { recursive: true, force: true });
}

const fehler = pruefungen.filter((p) => !p).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
