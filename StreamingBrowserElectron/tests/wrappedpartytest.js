"use strict";
// Die Rueckblick-Party: Relay-Modul, Zusammenfassung, Vergleichskarten, Verdrahtung.

const fs = require("node:fs");
const path = require("node:path");
const relay = require("../../sync-server/wrapped-party");
const party = require("../src/wrapped-party");
const statistik = require("../src/statistik");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

// --- Zusammenfassung aus einer echten Auswertung ------------------------------
const zeit = (tag, stunde = 21) => new Date(2026, 9, tag, stunde, 0).toISOString();
const satz = (zusatz) => ({
  id: `s${Math.random()}`, favoriteId: "f", url: "u", titel: "Bleach", anbieter: "Aniworld", gattung: "anime",
  season: 1, episode: 1, begonnenAm: zeit(1), beendetAm: zeit(1, 22), sekunden: 1400, laufzeit: 1440,
  abgeschlossen: true, wiederholung: false, qualitaet: statistik.GEMESSEN, ...zusatz
});
const sitzungen = [];
for (let folge = 1; folge <= 12; folge += 1) sitzungen.push(satz({ episode: folge, begonnenAm: zeit(3, 12 + (folge % 10)) }));
for (let tag = 4; tag <= 20; tag += 1) sitzungen.push(satz({ titel: "Naruto", favoriteId: "r", episode: tag, begonnenAm: zeit(tag) }));
const daten = statistik.auswerten(sitzungen, {
  heute: "2026-10-30",
  titelKarte: [{ id: "r", titel: "Naruto", bild: "https://x/n.jpg", raum: "Bangus" }, { id: "f", titel: "Bleach", bild: "C:/lokal.jpg" }]
});
pruefe("Rekordtag je Titel: 12 Folgen Bleach an einem Tag", daten.bingeRekord?.folgen === 12 && daten.bingeRekord.titel === "Bleach");
pruefe("Gemeinsam: Zeit an Raum-Eintraegen", daten.gemeinsam.sekunden === 17 * 1400 && daten.gemeinsam.raeume.join() === "Bangus");
pruefe("Der Raum kommt ueber die Kennung, nicht ueber den Titel",
  daten.gemeinsam.titel.every((eintrag) => eintrag.titel === "Naruto"));
pruefe("Schau-Typ mit belegender Zahl", Boolean(daten.typ?.name) && /\d/.test(daten.typ.satz), JSON.stringify(daten.typ));

const karte = party.zusammenfassung(daten, 2026);
const text = JSON.stringify(karte);
pruefe("Zusammenfassung ist klein", text.length < relay.MAX_BYTES, `${text.length} Bytes`);
pruefe("Keine Sitzungen, Tage oder Adressen in der Zusammenfassung",
  !/begonnenAm|"url"|sitzungen|verlauf/.test(text) && !karte.verlauf);
pruefe("Lokale Bildpfade gehen nicht hinaus", !text.includes("C:/lokal.jpg"));
pruefe("Die Zusammenfassung erhaelt die Gattung fuer die Opening-Zuordnung",
  karte.titel.every((eintrag) => eintrag.gattung === "anime"));

// --- Relay ----------------------------------------------------------------------
relay.zuruecksetzen();
const gesendet = [];
const verteilt = [];
const umgebung = (geraetId, name, nachricht) => ({
  nachricht, raumcode: "R", geraetId, name,
  senden: (antwort) => gesendet.push(antwort),
  verteilen: (antwort) => verteilt.push(antwort)
});
relay.behandeln(umgebung("a", "Anna", { type: "wrapped:teilen", jahr: 2026, karte }));
relay.behandeln(umgebung("b", "Ben", { type: "wrapped:teilen", jahr: 2026, karte: { ...karte, sekunden: 5 } }));
const letzter = verteilt.at(-1);
pruefe("Relay verteilt den Stand mit beiden", letzter.type === "wrapped:stand" && letzter.teilnehmer.length === 2);
relay.behandeln(umgebung("c", "Zaungast", { type: "wrapped:stelle", stelle: 4 }));
pruefe("Wer nicht mitmacht, blaettert nicht fuer die Runde", verteilt.at(-1).type === "wrapped:stand");
relay.behandeln(umgebung("a", "Anna", { type: "wrapped:stelle", stelle: 4 }));
pruefe("Wer mitmacht, blaettert fuer alle", verteilt.at(-1).type === "wrapped:stelle" && verteilt.at(-1).stelle === 4);
relay.behandeln(umgebung("a", "Anna", { type: "wrapped:teilen", jahr: 2026, karte: { gross: "x".repeat(relay.MAX_BYTES) } }));
pruefe("Zu grosse Zusammenfassungen werden abgelehnt", gesendet.at(-1).type === "wrapped:fehler");
relay.behandeln(umgebung("b", "Ben", { type: "wrapped:zurueckziehen" }));
pruefe("Zurueckziehen nimmt nur den eigenen Eintrag", verteilt.at(-1).teilnehmer.map((t) => t.deviceId).join() === "a");
relay.behandeln({ ...umgebung("a", "Anna", { type: "wrapped:holen" }), jetzt: Date.now() + relay.LEBENSDAUER_MS + 1000 });
pruefe("Nach zwoelf Stunden ist die Zusammenfassung weg", gesendet.at(-1).teilnehmer.length === 0);
const server = fs.readFileSync(path.join(__dirname, "../../sync-server/server.js"), "utf8");
const modul = fs.readFileSync(path.join(__dirname, "../../sync-server/wrapped-party.js"), "utf8");
pruefe("Relay schreibt die Party nie auf die Platte",
  !/writeFile|zustandSpeichern|speichern\(/.test(modul) && /wrappedParty\.behandeln\(/.test(server));

// --- Karten ---------------------------------------------------------------------
const anna = { name: "Anna", deviceId: "a", karte: { ...karte, sekunden: 360000, folgen: 300, nacht: 0.5, strecke: 30,
  titel: [{ titel: "Black Clover", sekunden: 100 }, { titel: "Bleach", sekunden: 50 }], gemeinsam: 90000,
  binge: { titel: "Death Note", folgen: 16 }, typ: { typ: "nachteule", name: "Nachteule" },
  genres: [{ label: "Action", sekunden: 100000 }, { label: "Drama", sekunden: 20000 }] } };
const ben = { name: "Ben", deviceId: "b", karte: { ...karte, sekunden: 180000, folgen: 400, nacht: 0.2, strecke: 10,
  titel: [{ titel: "Black Clover!", sekunden: 80 }], gemeinsam: 70000, binge: { titel: "One Piece", folgen: 9 },
  typ: { typ: "marathon", name: "Marathon-Modus" }, genres: [{ label: "Action", sekunden: 50000 }, { label: "Comedy", sekunden: 30000 }] } };
const karten = party.partyKarten([anna, ben], 2026);
const nach = (s) => karten.find((k) => k.schluessel === s);
pruefe("Allein gibt es keine Vergleiche", party.partyKarten([anna], 2026).length === 0);
pruefe("Auftakt und Finale rahmen die Party", karten[0].schluessel === "auftakt" && karten.at(-1).schluessel === "finale");
pruefe("Meiste Zeit: Anna vorn, Summe der Runde", nach("zeit").zeilen[0].name === "Anna" && nach("zeit").zahl === 150);
pruefe("Meiste Folgen: Ben vorn", nach("folgen").zeilen[0].name === "Ben");
pruefe("Gemeinsamer Titel trotz anderer Schreibweise", nach("geteilt")?.titel === "Black Clover"
  && nach("geteilt").eyebrow === "Das habt ihr alle geschaut");
pruefe("Die gemeinsame Titelkarte hat eine eigene Opening-Quelle statt eines Teilnehmernamens",
  nach("geteilt")?.musik?.titel === "Black Clover" && !nach("zeit")?.musik);
const filmParty = party.partyKarten([
  { ...anna, karte: { ...anna.karte, titel: [{ titel: "Ein Film", gattung: "film" }] } },
  { ...ben, karte: { ...ben.karte, titel: [{ titel: "Ein Film" }] } }
], 2026);
pruefe("Film bleibt bei aelteren Party-Teilnehmern ohne Gattung von Anime-Openings ausgeschlossen",
  filmParty.find((k) => k.schluessel === "geteilt")?.musik?.gattung === "film");
const folgenParty = party.partyKarten([
  { ...anna, karte: { ...anna.karte, lieblingsfolge: { titel: "Naruto", gattung: "anime", season: 2, episode: 4, ansichten: 5 } } }, ben
], 2026);
pruefe("Lieblingsfolgen-Musik sucht den Anime ohne angehaengte Folgennummer",
  folgenParty.find((k) => k.schluessel === "lieblingsfolge")?.musik?.titel === "Naruto");
pruefe("Nachteule, Marathon-Krone, Streak, Genre, Typen",
  nach("nacht").titel === "Anna" && nach("binge").titel === "Anna" && nach("binge").zahl === 16
  && nach("streak").titel === "Anna" && nach("genre").titel === "Action" && nach("typen").zeilen.length === 2);

// --- Verdrahtung ----------------------------------------------------------------
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8");
const watchparty = fs.readFileSync(path.join(__dirname, "../src/watchparty.js"), "utf8");
const gradle = fs.readFileSync(path.join(__dirname, "../../android/app/build.gradle"), "utf8");
const bruecke = fs.readFileSync(path.join(__dirname, "../../android/app/src/main/assets/kern/eigen/watchparty-bruecke.js"), "utf8");
pruefe("Geteilt wird nur auf Klick (eigener IPC-Weg)",
  /ipcMain\.handle\("wrapped-party:teilen"/.test(main) && /wrappedPartyShare/.test(renderer)
  && !/wrapped:teilen[\s\S]{0,40}wrapped-party:oeffnen/.test(main));
pruefe("Watchparty reicht wrapped:-Nachrichten durch", /startsWith\("wrapped:"\)/.test(watchparty)
  && /onWrapped: \(nachricht\) => ereignis\("watchparty:wrapped"/.test(bruecke));
pruefe("Android-Kern bekommt die Party-Regeln", /"src\/wrapped-party\.js"/.test(gradle));

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
