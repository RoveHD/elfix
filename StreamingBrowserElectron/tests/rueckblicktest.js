"use strict";
// Die Statistikbasis: Wiedergabezeit, Sitzungen, Auswertung, Migration.
//
// Der ganze Sinn dieser Datenbasis ist, dass ihre Zahlen in einem Jahr noch
// stimmen. Dann kann sie niemand mehr nachrechnen - eine zu hohe Stundenzahl
// faellt nicht auf, sie steht einfach da. Deshalb liegt der Schwerpunkt hier
// nicht darauf, dass gezaehlt wird, sondern darauf, dass **nicht** gezaehlt
// wird, wo nichts war: Pause, Sprung, Schlaf, doppelte Meldungen, und vor allem
// alte Daten, zu denen es nie eine Messung gab.
//
// Gepruefte Faelle (die Liste aus dem Auftrag):
// normale Wiedergabe, Pause, Sprung vor, Sprung zurueck, Folgenwechsel,
// Serienwechsel, Anbieterwechsel, App zu waehrend der Wiedergabe, Absturz,
// erneute Wiedergabe, abgeschlossene Folge erneut geoeffnet, Hintergrund,
// Ruhezustand, haengender Player, sehr kurze Wiedergabe, mehrere Sitzungen
// derselben Folge, mehrere Folgen hintereinander, Tageswechsel, alte Daten ohne
// Zeit, Titel ohne Genres.

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const statistik = require("../src/statistik.js");

const WURZEL = path.join(__dirname, "..");
const MAIN = fs.readFileSync(path.join(WURZEL, "src/main.js"), "utf8").replace(/\r/g, "");
const RENDERER = fs.readFileSync(path.join(WURZEL, "src/renderer/renderer.js"), "utf8").replace(/\r/g, "");
const PRELOAD = fs.readFileSync(path.join(WURZEL, "src/preload.js"), "utf8").replace(/\r/g, "");
// Die Fortschrittsregeln stehen seit der Verschiebung in einem eigenen Modul,
// das sich Desktop und Android teilen - dort ist jetzt nachzusehen.
const FORTSCHRITT = fs.readFileSync(path.join(WURZEL, "src/fortschritt.js"), "utf8").replace(/\r/g, "");
// Der Schritt von der Messung zur Sitzung steht ebenfalls in einem geteilten
// Modul. Er stand in main.js, und genau deshalb hat Android nie eine Sekunde
// Wiedergabezeit gezaehlt - ein Rueckblick dort haette zwangslaeufig eine leere
// Bilanz gezeigt.
const SITZUNGSLAUF = fs.readFileSync(path.join(WURZEL, "src/sitzungslauf.js"), "utf8").replace(/\r/g, "");

const pruefungen = [];
const pruefe = (name, bedingung, detail) => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

function abschnitt(anfang, ende = "}") {
  const zeilen = MAIN.split("\n");
  const von = zeilen.findIndex((z) => z.startsWith(anfang));
  if (von < 0) throw new Error("nicht gefunden: " + anfang);
  let bis = von;
  while (bis < zeilen.length && zeilen[bis] !== ende) bis += 1;
  return zeilen.slice(von, bis + 1).join("\n");
}

// --- Ein Player, den man steuern kann ---------------------------------------
// Der Takt in der Anbieterseite meldet alle paar Sekunden die kumulativ
// gemessene Zeit. Genau das wird hier nachgestellt - inklusive der Faelle, in
// denen die Zeit gerade *nicht* weiterlaeuft.

function abspieler(grunddaten, start = Date.parse("2026-08-21T20:00:00.000Z")) {
  const zustand = { uhr: start, position: 0, gemessen: 0, offen: null, fertig: [] };
  const melden = (zusatz = {}) => {
    const ergebnis = statistik.meldungEinarbeiten(zustand.offen, {
      ...grunddaten, ...zusatz,
      sekunden: zustand.gemessen,
      position: zustand.position
    }, zustand.uhr);
    if (ergebnis.geschlossen) zustand.fertig.push(ergebnis.geschlossen);
    zustand.offen = ergebnis.offen;
  };
  return {
    zustand,
    // Wiedergabe: Position und gemessene Zeit laufen gemeinsam weiter.
    spielen(sekunden, zusatz) {
      for (let i = 0; i < sekunden; i += 5) {
        zustand.uhr += 5000; zustand.position += 5; zustand.gemessen += 5;
        melden(zusatz);
      }
      return this;
    },
    // Pause: der Takt meldet weiter, aber nichts bewegt sich.
    pausieren(sekunden) {
      for (let i = 0; i < sekunden; i += 5) { zustand.uhr += 5000; melden(); }
      return this;
    },
    // Sprung: die Position springt, die gemessene Zeit nicht - so wie es der
    // Zaehler in der Seite haelt.
    springen(sekunden) { zustand.position = Math.max(0, zustand.position + sekunden); return this; },
    // Ruhezustand oder zugeklappter Deckel: lange Stille, dann meldet sich der
    // Takt wieder, ohne dass sich etwas bewegt haette.
    schlafen(sekunden) { zustand.uhr += sekunden * 1000; melden(); return this; },
    // Neu geladen: der Zaehler in der Seite faengt wieder bei null an.
    neuLaden() { zustand.gemessen = 0; zustand.position = 0; return this; },
    wechseln(zusatz) { melden(zusatz); return this; },
    schliessen() {
      if (zustand.offen) zustand.fertig.push(statistik.sitzungSchliessen(zustand.offen));
      zustand.offen = null;
      return zustand.fertig.filter(Boolean);
    },
    sitzungen: () => zustand.fertig.filter(Boolean),
    laufend: () => zustand.offen
  };
}

const FOLGE1 = { url: "https://s.to/serie/loki/s1/e1", favoriteId: "loki", titel: "Loki", providerName: "S.to", type: "serie", season: 1, episode: 1, laufzeit: 1440 };
const FOLGE2 = { ...FOLGE1, url: "https://s.to/serie/loki/s1/e2", episode: 2 };

// --- Wiedergabezeit ----------------------------------------------------------

{
  const p = abspieler(FOLGE1);
  p.spielen(300).pausieren(600).spielen(420).springen(480).spielen(120);
  const [sitzung] = p.schliessen();
  pruefe("Normale Wiedergabe, Pause, Sprung vor: nur echt Abgespieltes zaehlt",
    Math.abs(sitzung.sekunden - 840) <= 10,
    `${sitzung.sekunden}s statt rund 840s (5+7+2 Minuten) - die Folge dauert 1440s`);
  pruefe("Die Pause traegt nichts bei",
    sitzung.sekunden < 900,
    "zehn Minuten Pause duerften sonst als Wiedergabe dastehen");
  pruefe("Der Sprung nach vorn traegt nichts bei",
    sitzung.sekunden < 900 && sitzung.endPosition > 1300,
    `Position ${sitzung.endPosition}s, Zeit ${sitzung.sekunden}s - die Position ist weiter als die Zeit`);
}

{
  const p = abspieler(FOLGE1);
  p.spielen(600).springen(-500).spielen(120);
  const [sitzung] = p.schliessen();
  pruefe("Ein Sprung zurueck erzeugt keine Zeit",
    Math.abs(sitzung.sekunden - 720) <= 10,
    `${sitzung.sekunden}s - zurueckspringen ist kein Schauen`);
}

{
  const p = abspieler(FOLGE1);
  p.spielen(300).schlafen(3600).spielen(60);
  const sitzungen = p.schliessen();
  const summe = sitzungen.reduce((a, s) => a + s.sekunden, 0);
  pruefe("Eine Stunde Ruhezustand erzeugt keine Stunde Wiedergabe",
    summe < 400,
    `${summe}s insgesamt - erwartet rund 360s`);
  pruefe("Nach langer Stille beginnt eine neue Sitzung",
    sitzungen.length === 2,
    `${sitzungen.length} Sitzungen - wer stundenlang pausiert, schaut zweimal`);
}

{
  const p = abspieler(FOLGE1);
  p.spielen(120);
  // Ein haengender Player meldet immer denselben Stand.
  for (let i = 0; i < 20; i += 1) p.pausieren(5);
  const [sitzung] = p.schliessen();
  pruefe("Ein haengender Player laesst die Zeit nicht wachsen",
    Math.abs(sitzung.sekunden - 120) <= 10,
    `${sitzung.sekunden}s`);
}

{
  const p = abspieler(FOLGE1);
  p.spielen(60);
  const vorher = p.laufend().sekunden;
  p.wechseln(); p.wechseln(); p.wechseln();
  pruefe("Dieselbe Meldung mehrfach aendert nichts",
    p.laufend().sekunden === vorher,
    "doppelte Ereignisse duerfen die Zeit nicht vervielfachen");
}

// --- Sitzungsgrenzen ---------------------------------------------------------

{
  const p = abspieler(FOLGE1);
  p.spielen(600);
  // Eine neue Folge heisst eine neu geladene Seite: der Zaehler dort faengt
  // wieder bei null an. Alles andere waere ein Pruefstand, der die App nicht
  // abbildet.
  p.neuLaden();
  p.spielen(600, FOLGE2);
  const sitzungen = p.schliessen();
  pruefe("Ein Folgenwechsel schliesst die Sitzung und beginnt eine neue",
    sitzungen.length === 2 && sitzungen[0].episode === 1 && sitzungen[1].episode === 2,
    sitzungen.map((s) => `E${s.episode}:${s.sekunden}s`).join(" "));
  pruefe("Beide Sitzungen tragen ihre eigene Zeit",
    sitzungen.every((s) => Math.abs(s.sekunden - 600) <= 10),
    sitzungen.map((s) => s.sekunden + "s").join(" "));
}

{
  const p = abspieler(FOLGE1);
  p.spielen(300).neuLaden().spielen(200);
  const sitzungen = p.schliessen();
  pruefe("Ein Neuladen derselben Folge ist eine zweite Sitzung",
    sitzungen.length === 2,
    "der Zaehler der Seite faengt neu an - das ist ein zweites Anschauen");
  pruefe("Dabei geht die erste Sitzung nicht verloren",
    Math.abs(sitzungen[0].sekunden - 300) <= 10 && Math.abs(sitzungen[1].sekunden - 200) <= 10,
    sitzungen.map((s) => s.sekunden + "s").join(" "));
}

{
  // ELFIX startet neu, waehrend die Seite schon laenger laeuft: der Zaehler
  // steht bereits bei 400 Sekunden, die aber nicht zu dieser Sitzung gehoeren.
  let offen = null;
  const jetzt = Date.parse("2026-08-21T21:00:00.000Z");
  offen = statistik.meldungEinarbeiten(offen, { ...FOLGE1, sekunden: 400, position: 400 }, jetzt).offen;
  offen = statistik.meldungEinarbeiten(offen, { ...FOLGE1, sekunden: 460, position: 460 }, jetzt + 60000).offen;
  const sitzung = statistik.sitzungSchliessen(offen);
  pruefe("Was vor dem Beginn der Sitzung gemessen wurde, zaehlt nicht zu ihr",
    sitzung.sekunden === 60,
    `${sitzung.sekunden}s statt 60s - sonst zaehlte ein Neustart 400 Sekunden doppelt`);
}

{
  const p = abspieler(FOLGE1);
  p.spielen(15);
  const sitzung = statistik.sitzungSchliessen(p.laufend());
  pruefe("Sehr kurze Wiedergabe wird gespeichert, aber",
    statistik.sitzungLohnt(sitzung));
  const winzig = statistik.sitzungSchliessen(abspieler(FOLGE1).spielen(0).laufend()
    || { sekunden: 0, abgeschlossen: false });
  pruefe("eine Sitzung ohne jede Wiedergabe lohnt nicht",
    !statistik.sitzungLohnt(winzig),
    "sonst fuellte jedes Durchklicken die Ablage");
}

// --- Auswerten ---------------------------------------------------------------

const zeit = (tag, stunde = 20, minute = 0) =>
  new Date(2026, 7, tag, stunde, minute).toISOString();

function satz(zusatz = {}) {
  return {
    id: `s${Math.random()}`, favoriteId: "loki", url: "u", titel: "Loki",
    anbieter: "S.to", gattung: "serie", season: 1, episode: 1,
    begonnenAm: zeit(10), beendetAm: zeit(10, 20, 25), sekunden: 1500,
    abgeschlossen: true, wiederholung: false, qualitaet: statistik.GEMESSEN,
    ...zusatz
  };
}

const GENRES = { genres: [{ key: "action", label: "Action" }, { key: "drama", label: "Drama" }] };
const info = () => GENRES;

{
  const d = statistik.auswerten([
    satz({ episode: 1, begonnenAm: zeit(10, 20, 0), beendetAm: zeit(10, 20, 25) }),
    satz({ episode: 2, begonnenAm: zeit(10, 20, 30), beendetAm: zeit(10, 20, 55) }),
    satz({ episode: 3, begonnenAm: zeit(11, 20, 0), beendetAm: zeit(11, 20, 25) })
  ], { titel: info, heute: "2026-08-11" });
  pruefe("Mehrere Folgen hintereinander ergeben eine Sitzung",
    d.laengsteSitzung === 3000,
    `${d.laengsteSitzung}s - zwei Folgen am selben Abend, die dritte am naechsten Tag`);
  pruefe("Die Zeit wird vollstaendig gezaehlt", d.sekunden === 4500);
  pruefe("Folgen zaehlen einzeln", d.folgen === 3);
  pruefe("Schautage zaehlen Tage, nicht Folgen", d.tage === 2);
  pruefe("Die Genre-Zeit wird anteilig verteilt",
    d.genres.length === 2 && d.genres[0].sekunden === 2250 && d.genres[1].sekunden === 2250,
    `${d.genres.map((g) => g.label + ":" + g.sekunden).join(" ")} - zusammen 4500, nicht 9000`);
  pruefe("Die Summe ueber die Genres uebersteigt die Watchtime nicht",
    d.genres.reduce((a, g) => a + g.sekunden, 0) <= d.sekunden,
    "sonst waechst die Gesamtzeit mit jedem zusaetzlichen Genre");
}

{
  const d = statistik.auswerten([
    satz({ episode: 1, begonnenAm: zeit(1) }),
    satz({ episode: 1, begonnenAm: zeit(2), wiederholung: true }),
    satz({ episode: 1, begonnenAm: zeit(3), wiederholung: true })
  ], { titel: info, heute: "2026-08-03" });
  pruefe("Dieselbe Folge mehrfach gesehen bleibt eine Folge",
    d.folgen === 1,
    `${d.folgen} - sonst stuenden mehr Folgen da, als es gibt`);
  pruefe("Die Wiederholungen werden eigens gezaehlt", d.wiederholungen === 2);
  pruefe("Ihre Zeit zaehlt trotzdem mit",
    d.sekunden === 4500,
    "gesehen wurde sie ja");
  pruefe("Der meistwiederholte Titel steht fest",
    d.wiederholteste[0]?.titel === "Loki" && d.wiederholteste[0].wiederholungen === 2);
}

// "Code Geass: 21x noch einmal gesehen" (7.12.2026): gezaehlt waren Sitzungen,
// darunter eine leere, eine angespielte und Folgen, die nach einer Pause als
// zweite Sitzung weiterliefen. Ein Wiedersehen ist mindestens die halbe Folge,
// dieselbe Folge binnen zwoelf Stunden einmal - und bei Serien heisst es "Folgen".
// An der echten Ablage steht danach "19 Folgen".
{
  const d = statistik.auswerten([
    satz({ episode: 1, begonnenAm: zeit(1), laufzeit: 1500 }),
    satz({ episode: 2, begonnenAm: zeit(1, 21), laufzeit: 1500 }),
    satz({ episode: 1, begonnenAm: zeit(5), wiederholung: true, sekunden: 0, laufzeit: 1500 }),
    satz({ episode: 1, begonnenAm: zeit(5, 20, 5), wiederholung: true, sekunden: 600, laufzeit: 1500 }),
    satz({ episode: 1, begonnenAm: zeit(5, 20, 20), wiederholung: true, sekunden: 900, laufzeit: 1500 }),
    satz({ episode: 1, begonnenAm: zeit(5, 21, 0), wiederholung: true, sekunden: 1500, laufzeit: 1500 }),
    satz({ episode: 2, begonnenAm: zeit(6), wiederholung: true, sekunden: 111, laufzeit: 1500 }),
    satz({ episode: 2, begonnenAm: zeit(7), wiederholung: true, sekunden: 1400, laufzeit: 1500 })
  ], { titel: info, heute: "2026-08-08" });
  pruefe("Leere, angespielte und doppelte Wiederholungs-Sitzungen zaehlen nicht",
    d.wiederholungen === 2, `${d.wiederholungen} - gesehen wurden Folge 1 und Folge 2 je einmal`);
  pruefe("Bei einer Serie heisst es Folgen, nicht x",
    d.wiederholteste[0]?.wiederholtText === "2 Folgen");
  const film = statistik.auswerten([
    satz({ gattung: "film", episode: 0, season: 0, begonnenAm: zeit(1) }),
    satz({ gattung: "film", episode: 0, season: 0, begonnenAm: zeit(3), wiederholung: true })
  ], { titel: info, heute: "2026-08-08" });
  pruefe("Ein Film bleibt beim x", film.wiederholteste[0]?.wiederholtText === "1×");
}

{
  const d = statistik.auswerten([
    satz({ begonnenAm: zeit(1) }), satz({ begonnenAm: zeit(2) }), satz({ begonnenAm: zeit(3) }),
    satz({ begonnenAm: zeit(6) }), satz({ begonnenAm: zeit(7) })
  ], { titel: info, heute: "2026-08-07" });
  pruefe("Die laengste Strecke bricht an der Luecke ab",
    d.strecke.tage === 3 && d.strecke.von === "2026-08-01",
    JSON.stringify(d.strecke));
  pruefe("Die laufende Strecke reicht bis heute", d.laufendeStrecke === 2);
  const gestern = statistik.auswerten([satz({ begonnenAm: zeit(6) })], { titel: info, heute: "2026-08-07" });
  pruefe("Sie bleibt stehen, wenn heute noch nichts lief",
    gestern.laufendeStrecke === 1,
    "sonst waere die Strecke jeden Morgen weg");
  const vorgestern = statistik.auswerten([satz({ begonnenAm: zeit(5) })], { titel: info, heute: "2026-08-07" });
  pruefe("Nach einem ganzen Tag Pause ist sie vorbei", vorgestern.laufendeStrecke === 0);
}

{
  // Tageswechsel waehrend der Wiedergabe: die Sitzung zaehlt zu dem Tag, an dem
  // sie begonnen hat - sonst zerfiele ein Abend in zwei halbe.
  const d = statistik.auswerten([
    satz({ begonnenAm: new Date(2026, 7, 10, 23, 40).toISOString(), beendetAm: new Date(2026, 7, 11, 0, 20).toISOString() })
  ], { titel: info, heute: "2026-08-11" });
  pruefe("Eine Sitzung ueber Mitternacht zaehlt zu ihrem Anfangstag",
    d.tage === 1 && d.verlauf[0].tag === "2026-08-10",
    JSON.stringify(d.verlauf.map((v) => v.tag)));
}

// --- Alte Daten ohne Zeit ----------------------------------------------------

{
  const d = statistik.auswerten([
    satz({ episode: 1, sekunden: 0, qualitaet: statistik.REKONSTRUIERT, begonnenAm: zeit(1) }),
    satz({ episode: 2, sekunden: 0, qualitaet: statistik.REKONSTRUIERT, begonnenAm: zeit(2) })
  ], { titel: info, heute: "2026-08-02" });
  pruefe("Aus alten Abschluessen entsteht keine Wiedergabezeit",
    d.sekunden === 0 && d.sekundenBekannt === 0,
    "eine Folge mit 24 Minuten Laufzeit ist keine 24 Minuten Wiedergabe");
  pruefe("Die Seite kann erkennen, dass nichts gemessen wurde",
    d.sekundenGesamt === 2 && d.sekundenBekannt === 0,
    "0 von 2 - daran haengt, ob eine Stundenkarte gezeigt wird");
  pruefe("Folgen und Abschluesse sind trotzdem belegt",
    d.folgen === 2 && d.folgenAbgeschlossen === 2);
  pruefe("Und die Tage ebenso",
    d.tage === 2 && d.strecke.tage === 2,
    "dass an diesen Tagen geschaut wurde, steht fest - nur nicht wie lange");
}

{
  const gemischt = statistik.auswerten([
    satz({ episode: 1, sekunden: 0, qualitaet: statistik.REKONSTRUIERT, begonnenAm: zeit(1) }),
    satz({ episode: 2, sekunden: 1500, begonnenAm: zeit(2) })
  ], { titel: info, heute: "2026-08-02" });
  pruefe("Gemischte Daten zaehlen nur die gemessene Zeit",
    gemischt.sekunden === 1500 && gemischt.sekundenBekannt === 1 && gemischt.sekundenGesamt === 2,
    `${gemischt.sekunden}s aus ${gemischt.sekundenBekannt}/${gemischt.sekundenGesamt}`);
}

{
  const ohne = statistik.auswerten([satz({})], { titel: () => ({}), heute: "2026-08-10" });
  pruefe("Ein Titel ohne Genres bringt nichts zum Absturz",
    ohne.genres.length === 0 && ohne.folgen === 1);
  pruefe("Ohne Sitzungen kommt eine leere Bilanz zurueck",
    statistik.auswerten([], {}).folgen === 0);
}

// --- Mehrere Geraete ---------------------------------------------------------
//
// Seit 1.32.0 tauschen die Geraete ihre Saetze aus, und die Bilanz zaehlt alles
// zusammen. Damit steht und faellt sie an einer Frage: wann sind zwei Saetze
// dieselbe Folge? Frueher entschied das die Kennung des Favoriten - und die ist
// auf jedem Geraet eine andere.

{
  // Dieselbe Folge, auf zwei Geraeten geschaut. Verschiedene Favoriten-
  // Kennungen, verschiedene Sitzungskennungen, derselbe Titel.
  const zwei = statistik.auswerten([
    satz({ id: "a", favoriteId: "hier-1", sekunden: 600 }),
    satz({ id: "b", favoriteId: "drueben-9", sekunden: 900 })
  ], { titel: info, heute: "2026-08-10" });
  pruefe("Dieselbe Folge von zwei Geraeten ist eine Folge",
    zwei.folgen === 1,
    `${zwei.folgen} Folgen`);
  pruefe("Die Zeit beider Geraete zaehlt aber zusammen",
    zwei.sekunden === 1500,
    `${zwei.sekunden}s`);
  pruefe("und der Titel steht einmal da, nicht zweimal",
    zwei.titel.length === 1 && zwei.titel[0].folgen === 1,
    `${zwei.titel.length} Titel, ${zwei.titel[0]?.folgen} Folgen`);
  pruefe("Auch der Tag zaehlt sie einmal",
    zwei.aktivsterTag?.folgen === 1,
    `${zwei.aktivsterTag?.folgen} Folgen an diesem Tag`);
  pruefe("Ein abgeschlossener Titel ebenso",
    zwei.abschluesse.gesamt === 1,
    `${zwei.abschluesse.gesamt} Abschluesse`);
}

{
  // Zwei verschiedene Folgen bleiben zwei - die Zusammenlegung darf nicht
  // ueber das Ziel hinausschiessen.
  const echte = statistik.auswerten([
    satz({ id: "a", episode: 1 }),
    satz({ id: "b", episode: 2 })
  ], { titel: info, heute: "2026-08-10" });
  pruefe("Zwei verschiedene Folgen bleiben zwei",
    echte.folgen === 2 && echte.aktivsterTag?.folgen === 2);
}

{
  // Gemessen schlaegt rekonstruiert: das eine Geraet hat die Folge gemessen,
  // das andere sie beim Einrichten aus dem Verlauf nachgetragen.
  const gemischt = [
    satz({ id: "gemessen", sekunden: 1200 }),
    satz({ id: "alt:loki:s1:e1", sekunden: 0, qualitaet: statistik.REKONSTRUIERT })
  ];
  const bereinigt = statistik.bereinigen(gemischt);
  pruefe("Der rekonstruierte Satz faellt weg, wo gemessen wurde",
    bereinigt.length === 1 && bereinigt[0].id === "gemessen",
    bereinigt.map((e) => e.id).join(","));

  const zahlen = statistik.auswerten(gemischt, { titel: info, heute: "2026-08-10" });
  pruefe("Die Bilanz zaehlt ihn deshalb nicht mit",
    zahlen.folgen === 1 && zahlen.sekundenGesamt === 1,
    `${zahlen.folgen} Folgen, ${zahlen.sekundenGesamt} Saetze`);

  pruefe("Ohne gemessenen Satz bleibt der rekonstruierte stehen",
    statistik.bereinigen([gemischt[1]]).length === 1,
    "sonst verschwaende die ganze Vorgeschichte");
}

{
  // Die Reihenfolge in der Ablage ist seit dem Abgleich die des Eintreffens,
  // nicht die des Schauens.
  const saetze = [
    satz({ id: "a", episode: 1, begonnenAm: zeit(9), beendetAm: zeit(9, 20) }),
    satz({ id: "b", episode: 2, begonnenAm: zeit(10), beendetAm: zeit(10, 20) }),
    satz({ id: "c", episode: 3, begonnenAm: zeit(11), beendetAm: zeit(11, 20) })
  ];
  const vorwaerts = statistik.auswerten(saetze, { titel: info, heute: "2026-08-10" });
  const rueckwaerts = statistik.auswerten([...saetze].reverse(), { titel: info, heute: "2026-08-10" });
  pruefe("Die Reihenfolge der Saetze aendert nichts am Ergebnis",
    JSON.stringify(vorwaerts) === JSON.stringify(rueckwaerts),
    "sonst haenge die Bilanz daran, welches Geraet zuerst gemeldet hat");
  pruefe("und der erste Titel ist der zeitlich erste",
    vorwaerts.erster?.wann === saetze[0].begonnenAm);
}

{
  // Zusammenlegen: eine abgeschlossene Sitzung aendert sich nie wieder.
  const bestand = [satz({ id: "a" }), satz({ id: "b" })];
  const eins = statistik.vereinen(bestand, [satz({ id: "b", sekunden: 99 }), satz({ id: "c" })]);
  pruefe("Zusammengelegt wird ueber die Kennung",
    eins.sitzungen.length === 3 && eins.dazu === 1,
    `${eins.sitzungen.length} Saetze, ${eins.dazu} dazu`);
  pruefe("Ein bekannter Satz wird nicht ueberschrieben",
    eins.sitzungen.find((e) => e.id === "b").sekunden === 1500,
    "zwei Geraete koennen denselben Satz nicht verschieden wissen");
  pruefe("Saetze ohne Kennung kommen nicht herein",
    statistik.vereinen([], [{ titel: "X" }]).sitzungen.length === 0,
    "ohne Kennung liesse sich nie feststellen, ob er schon dasteht");
}

// --- Migration ---------------------------------------------------------------

// taste ist kein Platzhalter: die Kennung eines nachgetragenen Satzes wird aus
// dem Titel gerechnet, und zwar mit derselben Normalisierung wie ueberall
// sonst. Sie muss auf jedem Geraet dieselbe sein - daran haengt, ob zwei
// Geraete dieselbe Vorgeschichte einmal oder zweimal fuehren.
const umgebung = {
  statistik, taste: require("../src/taste"),
  console, Date, Number, String, Boolean, Array, Object, Set, Map, Math, JSON
};
vm.createContext(umgebung);
vm.runInContext(abschnitt("function altSchluessel("), umgebung);
vm.runInContext(abschnitt("function sitzungenAusAltdaten("), umgebung);
const ausAlt = vm.runInContext("sitzungenAusAltdaten", umgebung);

{
  const alt = ausAlt([{
    id: "a", title: "Loki", providerName: "S.to", type: "serie", url: "https://s.to/serie/loki",
    completed: true, completedAt: zeit(5),
    completedEpisodes: [{ key: "loki:s1:e1", season: 1, episode: 1, url: "u1", completedAt: zeit(3) }],
    activity: [
      { at: zeit(3), label: "Staffel 1 Folge 1", season: 1, episode: 1 },
      { at: zeit(4), label: "Staffel 1 Folge 2", season: 1, episode: 2 },
      { at: zeit(4), label: "Geöffnet", season: 1, episode: 2 },
      { at: zeit(5), label: "Abgeschlossen", season: 1, episode: 2 }
    ]
  }]);
  pruefe("Uebernommen wird ohne jede Wiedergabezeit",
    alt.every((eintrag) => eintrag.sekunden === 0),
    "das ist der Kern: kein Hochrechnen");
  pruefe("und ausdruecklich als rekonstruiert gekennzeichnet",
    alt.every((eintrag) => eintrag.qualitaet === statistik.REKONSTRUIERT));
  pruefe("\"Geöffnet\" wird nicht uebernommen",
    alt.length === 2,
    `${alt.length} Saetze - erwartet 2 (Folge 1 aus dem Abschluss, Folge 2 aus dem Verlauf)`);
  pruefe("Eine Folge steht nicht doppelt drin",
    new Set(alt.map((e) => `${e.season}:${e.episode}`)).size === alt.length,
    "der Abschluss von Folge 1 und ihre Verlaufszeile sind dieselbe Folge");
  pruefe("Der Abschluss bleibt erhalten",
    alt.find((e) => e.episode === 1)?.abgeschlossen === true);
}

{
  const film = ausAlt([{
    id: "f", title: "Spider-Man", providerName: "Filmo", type: "film",
    url: "https://filmo.to/film/spiderman", completed: true, completedAt: zeit(6),
    completedEpisodes: [],
    activity: [{ at: zeit(6), label: "Film geöffnet", season: 0, episode: 0 }]
  }]);
  pruefe("Ein abgeschlossener Film wird uebernommen, obwohl sein Verlauf nur \"geöffnet\" kennt",
    film.length === 1 && film[0].abgeschlossen && film[0].gattung === "film",
    "ohne diesen Zweig fehlten saemtliche Filme in der Bilanz");
}

{
  pruefe("Aniworld gilt als Anime",
    statistik.gattungBestimmen({ type: "serie", providerName: "Aniworld", url: "https://aniworld.to/anime/x" }) === "anime");
  pruefe("Ein Film bleibt ein Film, auch bei Aniworld",
    statistik.gattungBestimmen({ type: "film", providerName: "Aniworld" }) === "film",
    "die Gattung Film schlaegt jedes Anzeichen fuer Anime");
  pruefe("Eine gewoehnliche Serie bleibt Serie",
    statistik.gattungBestimmen({ type: "serie", providerName: "S.to", url: "https://s.to/serie/loki" }) === "serie");
  pruefe("Der bestehende Typ an den Favoriten wird nicht angefasst",
    /if \(type === "serie" \|\| type === "series" \|\| type === "anime"\) return "serie";/.test(FORTSCHRITT),
    "Mediathek, Empfehlungen und Fortschritt haengen daran");
}

// --- Anbindung ---------------------------------------------------------------

pruefe("Die gemessene Zeit wird bei jedem Takt gemeldet",
  /sitzungMelden\(provider, url, entry, progress\);/.test(MAIN));
pruefe("Sie stammt aus dem vorhandenen Messwert der Seite",
  /sekunden: Number\(fortschritt\.playedSeconds\) \|\| 0/.test(SITZUNGSLAUF),
  "playedSeconds gab es schon - es wurde nur nie gespeichert");
pruefe("Der Schritt zur Sitzung steht im geteilten Modul, nicht in main.js",
  /sitzungslauf\.schritt\(vorher, \{ provider, url, entry, fortschritt: progress/.test(MAIN)
    && /function schritt\(vorher, angaben = \{\}, jetzt = Date\.now\(\)\)/.test(SITZUNGSLAUF),
  "sonst zaehlt das Telefon wieder gar keine Wiedergabezeit");
pruefe("Ob es eine Wiederholung ist, wird beim Beginn der Sitzung entschieden",
  /wiederholung: vorher && vorher\.url === url \? Boolean\(vorher\.wiederholung\) : istWiederholung\(entry, url\)/
    .test(SITZUNGSLAUF),
  "am Ende gefragt saehe jede Erstansicht wie eine Wiederholung aus");
pruefe("Die Android-App reicht denselben Schritt in den Kern",
  /sitzungslauf\.schritt/.test(fs.readFileSync(
    path.join(WURZEL, "../android/app/src/main/java/local/elflix/android/Statistik.java"), "utf8")),
  "sonst waere die geteilte Regel auf dem Telefon nur eine Behauptung");
pruefe("Beim Beenden der App wird offen Stehendes geschlossen",
  /sitzungenSchliessen\(\);/.test(MAIN));
pruefe("Beim Anbieterwechsel ebenso",
  /sitzungenSchliessen\(providerId\);/.test(MAIN));
pruefe("Die laufende Sitzung wird regelmaessig gesichert",
  /jetzt - sitzungenZuletztGespeichert >= SITZUNG_SICHERN_MS/.test(MAIN),
  "ein Absturz kostet damit hoechstens eine halbe Minute");
pruefe("Sitzungen liegen in einer eigenen Datei",
  /const SESSION_FILE = path\.join\(PROFIL_DIR, "sitzungen\.json"\)/.test(MAIN),
  "der Verlauf an den Favoriten ist auf 120 Eintraege gekappt");
pruefe("Die Migration laeuft einmalig",
  /if \(settings\.migrations\?\.sitzungen === true\) return 0;/.test(MAIN)
  && /settings\.migrations = \{ \.\.\.\(settings\.migrations \|\| \{\}\), sitzungen: true \};/.test(MAIN));
pruefe("Der Merker ueberlebt das Speichern der Einstellungen",
  /sitzungen: raw\?\.migrations\?\.sitzungen === true/.test(MAIN));
pruefe("Die Auswertung loest keine Abrufe aus",
  /loadTasteCache\(\)\?\.pages/.test(MAIN)
  && !/await .*metadaten/i.test(abschnitt("function watchStatistik(")),
  "gelesen wird nur, was ohnehin im Cache liegt");
pruefe("Genres werden unter der Titeladresse nachgesehen",
  /seiten\[String\(favorite\?\.url \|\| ""\)\]/.test(MAIN),
  "eine Folgenadresse steht nie im Geschmack-Cache");
pruefe("Die Oberflaeche fragt nach Zeitraeumen",
  /getReview: \(jahr\) => ipcRenderer\.invoke\("review:data", jahr\)/.test(PRELOAD));
pruefe("Sie zeigt keine Stundenkarte ohne gemessene Zeit",
  /if \(zeitBekannt\) kopf\.append\(reviewGross\(reviewDauer\(daten\.sekunden\), "geschaut"\)\);/.test(RENDERER),
  "0 Stunden waere falsch, wenn die Wahrheit \"unbekannt\" lautet");
pruefe("und sagt stattdessen, ab wann gemessen wird",
  /Wiedergabezeit wird erst seit dieser Version gemessen/.test(RENDERER));
pruefe("Der Zeitraum wird benannt, nicht behauptet",
  /tage >= 90 \? `Dein Jahr \$\{zeitraum\}` : `Dein ELFIX-Rückblick · \$\{zeitraum\}`/.test(RENDERER),
  "drei Wochen in einem Jahr sind kein Jahresrueckblick");


// --- YouTube zaehlt eigens ---------------------------------------------------
//
// Gemeldet: "youtube videos muessen als extra statistik rein und duerfen nicht
// normal reingerechnet werden". Sie wurden es: gattungBestimmen kannte nur
// film/anime/serie, alles andere fiel auf "serie". An der echten Ablage waren
// das 2 von 224 Sitzungen - aber eine von siebzehn Stunden, also fast sechs
// Prozent der gemessenen Zeit, und das Video stand in "Deine meistgesehenen
// Serien".
{
  const stunde = 3600;
  const sitzung = (id, titel, url, anbieter, sekunden, tag) => ({
    id, titel, url, anbieter, sekunden,
    providerId: anbieter, favoriteId: id, season: 1, episode: 1,
    qualitaet: "gemessen", abgeschlossen: true, wiederholung: false,
    begonnenAm: `2026-08-${tag}T18:00:00.000Z`,
    beendetAm: `2026-08-${tag}T19:00:00.000Z`,
    gattung: statistik.gattungBestimmen({ url, providerName: anbieter })
  });
  const saetze = [
    sitzung("a", "Eine Serie", "https://aniworld.to/anime/stream/x/staffel-1/episode-1", "Aniworld", stunde, "20"),
    sitzung("b", "Ein Video", "https://www.youtube.com/watch?v=abc", "Youtube", stunde, "21")
  ];
  const aus = statistik.auswerten(saetze, {});

  pruefe("YouTube faellt nicht mehr auf die Gattung Serie",
    statistik.gattungBestimmen({ url: "https://www.youtube.com/watch?v=abc" }) === "youtube",
    statistik.gattungBestimmen({ url: "https://www.youtube.com/watch?v=abc" }));
  pruefe("Die Gesamtzeit enthaelt kein YouTube",
    aus.sekunden === stunde, `${aus.sekunden} statt ${stunde}`);
  pruefe("Ein Video steht nicht unter den Serien",
    !aus.serien.some((eintrag) => /Video/.test(eintrag.titel)),
    aus.serien.map((e) => e.titel).join(", ") || "(leer)");
  pruefe("Es steht stattdessen unter den Videos",
    aus.videos.videos === 1 && aus.videos.sekunden === stunde && aus.videos.liste[0].titel === "Ein Video",
    JSON.stringify({ videos: aus.videos.videos, sekunden: aus.videos.sekunden }));
  pruefe("Auch die Tage zaehlen ohne YouTube",
    aus.tage === 1, `${aus.tage} statt 1`);
  pruefe("Und der Zaehler der gemessenen Saetze ebenfalls",
    aus.sekundenGesamt === 1, `${aus.sekundenGesamt} statt 1`);

  // Der Grund, warum nicht die abgelegte Gattung gefragt wird: Saetze von vor
  // dieser Aenderung tragen "serie". Sie muessen trotzdem als Video zaehlen -
  // sonst bliebe jeder Rueckblick auf die Vergangenheit falsch.
  const alt = { ...saetze[1], gattung: "serie" };
  pruefe("Ein alter Satz mit gattung:serie zaehlt trotzdem als Video",
    statistik.istVideoQuelle(alt) === true);
  const ausAlt = statistik.auswerten([saetze[0], alt], {});
  pruefe("Und faellt damit auch rueckwirkend aus der Gesamtzeit",
    ausAlt.sekunden === stunde && ausAlt.videos.videos === 1,
    JSON.stringify({ sekunden: ausAlt.sekunden, videos: ausAlt.videos.videos }));

  // Ohne Videos darf die Anzeige nicht auf Sonderfaelle pruefen muessen.
  const ohne = statistik.auswerten([saetze[0]], {});
  pruefe("Ohne Videos steht dort trotzdem ein Objekt",
    ohne.videos && ohne.videos.videos === 0 && Array.isArray(ohne.videos.liste));
}

// Der Bildplatz einer Statistikzeile steht immer - auch ohne Bild. Vorher
// entstand ohne Bild gar kein Element, und die Zeile sah anders aus als alle
// anderen ("Horse Camp": vier Sitzungen, aber kein Eintrag in der Ablage mehr,
// also kein Bild).
pruefe("Die Statistikzeile hat immer einen Bildplatz",
  /zeile\.append\(reviewPoster\(eintrag\)\);/.test(RENDERER)
  && /review-poster-leer/.test(RENDERER));
pruefe("Ein kaputtes Bild faellt genau einmal auf den Platzhalter",
  /removeEventListener\("error", beiFehler\)/.test(RENDERER),
  "sonst koennte der Austausch sich selbst erneut ausloesen");
pruefe("Der Rueckblick zeigt YouTube als eigenen Abschnitt",
  /reviewTitelliste\("Deine YouTube-Videos"/.test(RENDERER)
  && /in keiner Zahl oben enthalten/.test(RENDERER));

// --- Der Rueckblick rechnet nicht mehr, als er muss --------------------------
//
// Die Reiterleiste des Rueckblicks bot nur Zeitraeume an, in denen wirklich
// etwas liegt - und rechnete dafuer jeden einzeln durch: vier feste, einen je
// Jahr, und danach noch einmal den gewaehlten. Bei drei Jahren acht
// vollstaendige Auswertungen ueber alle Sitzungen, fuer eine Frage, die mit
// "ja" oder "nein" zu beantworten ist. Gemessen: 14 ms bei 250 Sitzungen,
// 214 ms bei 5000 - im Hauptprozess, der solange nichts anderes tut, und bei
// jedem Klick auf einen Reiter erneut.
//
// Hier wird nicht der Quelltext verglichen, sondern gezaehlt: wie oft laeuft
// die Auswertung wirklich? Ein Quelltextvergleich haette den Rueckfall nicht
// bemerkt.
{
  const kontext = { Date, Number, String, Math, Array, Object, JSON, console };
  vm.createContext(kontext);
  vm.runInContext(abschnitt("function zeitraumGrenzen("), kontext);
  const grenzenFuer = kontext.zeitraumGrenzen;

  const heute = Date.now();
  const sitzungen = [];
  for (let i = 0; i < 200; i += 1) {
    // Ueber drei Jahre verteilt, ein Teil davon aus den letzten Tagen.
    const alter = i % 4 === 0 ? i * 3600000 : i * 5 * 86400000;
    const t = new Date(heute - alter);
    sitzungen.push({
      id: "s" + i, favoriteId: "f" + (i % 10), url: "u" + (i % 10),
      titel: "Serie " + (i % 10), anbieter: "S.to", gattung: "serie",
      season: 1, episode: 1 + (i % 12), sekunden: 1500, abgeschlossen: true,
      wiederholung: false, qualitaet: statistik.GEMESSEN,
      begonnenAm: t.toISOString(), beendetAm: new Date(t.getTime() + 1.5e6).toISOString()
    });
  }

  // Die Auswertung mitzaehlen, ohne sie zu veraendern.
  let laeufe = 0;
  const echt = statistik.auswerten;
  const zaehlend = (liste, optionen) => { laeufe += 1; return echt(liste, optionen); };

  const jahre = [...new Set(sitzungen
    .map((eintrag) => new Date(Date.parse(eintrag.begonnenAm)).getFullYear()))]
    .sort((links, rechts) => rechts - links);
  const werte = ["7tage", "30tage", "monat", ...jahre.map(String), "alles"];
  const auswerten = (wert) => {
    const g = grenzenFuer(wert);
    return zaehlend(sitzungen, { von: g.von, bis: g.bis, titel: () => ({}) });
  };

  // So lief es vorher: jeder Zeitraum einzeln, danach der gewaehlte.
  laeufe = 0;
  const vorher = werte.filter((wert) => auswerten(wert).sitzungen > 0);
  auswerten("alles");
  const laeufeVorher = laeufe;

  // Und so jetzt: eine Auswertung, danach entscheidet `verlauf`.
  laeufe = 0;
  const gesamt = auswerten("alles");
  const tage = (gesamt.verlauf || []).map((eintrag) => eintrag.tag);
  const nachher = werte.filter((wert) => {
    if (!tage.length) return false;
    const g = grenzenFuer(wert);
    const vonTag = Number.isFinite(g.von) ? statistik.tagesschluessel(new Date(g.von)) : "";
    const bisTag = statistik.tagesschluessel(new Date(g.bis));
    return tage.some((tag) => tag >= vonTag && tag <= bisTag);
  });
  const laeufeNachher = laeufe;

  pruefe("Es kommen dieselben Reiter heraus",
    vorher.join(",") === nachher.join(","),
    `${vorher.join(",")} vs ${nachher.join(",")}`);
  pruefe("Aber mit einer einzigen Auswertung statt einer je Reiter",
    laeufeNachher === 1 && laeufeVorher > laeufeNachher,
    `${laeufeVorher} Auswertungen vorher, ${laeufeNachher} jetzt`);
  pruefe("Die Auskunft dafuer steht in derselben Rechnung",
    Array.isArray(gesamt.verlauf) && gesamt.verlauf.length > 0,
    "verlauf nennt jeden Tag, an dem etwas lief - bereinigt und ohne YouTube");

  // Und der Hauptprozess macht es wirklich so.
  const daten = abschnitt('ipcMain.handle("review:data"', "});");
  pruefe("Und der Hauptprozess rechnet auch so",
    /const gesamt = watchStatistik\("alles"\);/.test(daten)
    && /\.filter\(\(eintrag\) => hatEtwas\(eintrag\.wert\)\)/.test(daten)
    && !/watchStatistik\(eintrag\.wert\)/.test(daten));
  pruefe("Und liefert \u201eGesamt\u201c nicht ein zweites Mal",
    /gewaehlt === "alles" \? gesamt : watchStatistik\(gewaehlt\)/.test(daten));
}

// --- Der Nachschlag je Sitzung ----------------------------------------------
//
// sitzungTitelInfo suchte fuer *jede* Sitzung linear durch *alle* Favoriten.
// Bei 5000 Sitzungen und 600 Favoriten sind das drei Millionen Vergleiche je
// Auswertung; gemessen 1,5-fache Laufzeit gegenueber einer Karte.
pruefe("Die Favoriten werden ueber eine Karte nachgeschlagen",
  /const nachId = new Map\(favorites\.map\(\(eintrag\) => \[eintrag\.id, eintrag\]\)\);/.test(MAIN)
  && /nachId\s*\n?\s*\? nachId\.get\(sitzung\?\.favoriteId\)/.test(MAIN),
  "und die Karte einmal je Auswertung, nicht einmal je Sitzung");

// Fremde/veraltete Favoritenkennungen duerfen vorhandene Filmcover nicht
// verschwinden lassen. Hier laeuft der Desktop-Datenweg, keine Nachbildung.
{
  const favorit = (id, title, type = "film", extra = {}) => ({
    id, title, type, url: `https://filmo.to/movies/${id}`, thumbnail: `https://bilder.example/${id}.jpg`, ...extra
  });
  const sitzung = (titel, favoriteId, extra = {}) => ({
    id: `${titel}-${favoriteId}`, titel, favoriteId, gattung: "film", sekunden: 600,
    begonnenAm: "2026-06-01T18:00:00Z", beendetAm: "2026-06-01T18:10:00Z", ...extra
  });
  const favorites = [
    favorit("spider", "Spider-Man: A New Universe"),
    favorit("red", "One Piece Film: Red One Piece Movie: Red [Movie]"),
    favorit("avatar", "Avatar Aang: Der Herr der Elemente", "film", { watchpartyRoom: "fremder-raum" }),
    favorit("dune-alt", "Dune"), favorit("dune-neu", "Dune"),
    favorit("serie", "Nur eine Serie", "serie"),
    favorit("privat", "Doppelt", "film", { thumbnail: "", url: "https://filmo.to/movies/doppelt" }),
    favorit("raum", "Doppelt", "film", { url: "https://filmo.to/movies/doppelt", watchpartyRoom: "runde" })
  ];
  const sitzungen = [
    sitzung("Spider-Man: A New Universe", "alte-kennung"),
    sitzung("One Piece Film: Red One Piece Movie: Red [Movie]", "anderes-geraet"),
    sitzung("Avatar Aang: Der Herr der Elemente", "geloeschter-favorit"),
    sitzung("Dune", "unbekannt"), sitzung("Nur eine Serie", "unbekannt"),
    sitzung("Doppelt", "unbekannt"),
    sitzung("Abweichender alter Titel", "avatar")
  ];
  const kontext = vm.createContext({
    statistik, taste: require("../src/taste"), favorites, raumName: require("../shared/raumname").raumName,
    loadSitzungen: () => sitzungen, loadTasteCache: () => ({ pages: {} })
  });
  vm.runInContext([
    abschnitt("function sitzungTitelSchluessel("), abschnitt("function sitzungTitelInfo("),
    abschnitt("function werkPfad("), abschnitt("function seitenNachWerk("), abschnitt("function sitzungInfoFinden("),
    abschnitt("function zeitraumGrenzen("), abschnitt("function watchStatistik(")
  ].join("\n"), kontext);
  // Einzeln auswerten: die Filmbestenliste zeigt hoechstens fuenf Titel.
  const filme = new Map(sitzungen.map((satz) => {
    kontext.loadSitzungen = () => [satz];
    const film = kontext.watchStatistik("2026").filme[0];
    return [film.titel, film];
  }));
  pruefe("Alte und fremde Kennungen finden die drei vorhandenen Filmcover",
    filme.get(favorites[0].title)?.bild === favorites[0].thumbnail
    && filme.get(favorites[1].title)?.bild === favorites[1].thumbnail
    && filme.get(favorites[2].title)?.bild === favorites[2].thumbnail);
  {
    // Bis 2.1.32 fand eine Folgenadresse die gemerkte Serienseite nicht.
    const seiten = { "https://s.to/serie/stream/beispiel": { genres: [{ key: "krimi", label: "Krimi" }] } };
    kontext.loadTasteCache = () => ({ pages: seiten });
    const genres = (url) => kontext.sitzungInfoFinden()({ url, titel: "Beispiel" }).genres.map((g) => g.key).join();
    pruefe("Genres kommen auch ueber Folgenadresse und umgezogenen Anbieter an",
      genres("https://s.to/serie/stream/beispiel/staffel-2/episode-4") === "krimi" && genres("http://186.2.175.5/serie/stream/beispiel/staffel-1/episode-1") === "krimi"
      && genres("https://s.to/serie/stream/anderes/staffel-1/episode-1") === "");
    kontext.loadTasteCache = () => ({ pages: {} });
  }
  pruefe("Gleichnamige verschiedene Filme bleiben ohne geratenes Cover", !filme.get("Dune")?.bild);
  pruefe("Eine gleichnamige Serie liefert kein Filmcover", !filme.get("Nur eine Serie")?.bild);
  pruefe("Doppelte Eintraege derselben Adresse liefern das vorhandene Bild",
    filme.get("Doppelt")?.bild === favorites[7].thumbnail);
  pruefe("Ein Titelfallback uebernimmt keine fremde Raumzuordnung",
    kontext.sitzungTitelInfo(sitzungen[2], {}, new Map(),
      new Map([[kontext.sitzungTitelSchluessel(sitzungen[2]), favorites[2]]])).raum === "");
  pruefe("Eine exakte Favoritenkennung behaelt Bild und Raum trotz altem Titel",
    filme.get("Abweichender alter Titel")?.bild === favorites[2].thumbnail
    && kontext.sitzungTitelInfo(sitzungen[6], {}, new Map([["avatar", favorites[2]]])).raum === "fremder-raum");
}

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
