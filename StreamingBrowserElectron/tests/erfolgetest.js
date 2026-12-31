"use strict";

// Erfolge und Meisterungen: Zaehlung, Stufen, Uebernahme, Meldungen, Karte.
const assert = require("node:assert/strict");
const erfolge = require("../src/erfolge");
const statistik = require("../src/statistik");
const karten = require("../src/freunde-karte");

let anzahl = 0;
const pruefe = (name, tun) => { tun(); anzahl += 1; console.log(`OK    ${name}`); };

let nr = 0;
/** Eine Sitzung in Ortszeit. */
function s(titel, episode, [j, m, d, h = 20, min = 0], mehr = {}) {
  const beginn = new Date(j, m - 1, d, h, min);
  const sekunden = mehr.sekunden ?? 1400;
  return { id: `s${nr += 1}`, titel, season: 1, episode, gattung: "anime", providerId: "p", anbieter: "A", url: `https://x.test/${titel}/${episode}`, qualitaet: "gemessen",
    begonnenAm: beginn.toISOString(), beendetAm: new Date(+beginn + sekunden * 1000).toISOString(), sekunden, laufzeit: 1440, abgeschlossen: true, wiederholung: false, ...mehr };
}
const messen = (sitzungen, mehr = {}) => erfolge.messen({ sitzungen, alles: statistik.auswerten(sitzungen, {}), ...mehr });
const reihe = (n, tun) => Array.from({ length: n }, (_, i) => tun(i));

pruefe("Katalog: eindeutige Ids, jede Stufe schwerer, hoechstens zehn, jede messbar", () => {
  assert.equal(erfolge.NACH_ID.size, erfolge.ERFOLGE.length);
  assert.equal(erfolge.ERFOLGE.length, 1000);
  assert.equal(new Set(erfolge.ERFOLGE.map((e) => e.name)).size, 1000, "kein Name doppelt");
  const werte = messen([]).werte;
  for (const m of erfolge.MEISTERUNGEN) {
    assert.equal(m.stufen.length, erfolge.RAENGE.length, m.id);
    m.stufen.forEach((st, i) => { if (i) assert.ok(st.ziel > m.stufen[i - 1].ziel, st.id); assert.ok(m.text(st.ziel) && st.titel, st.id); });
    if (!["sammler", "vollendet"].includes(m.id)) assert.equal(werte[m.id], 0, `${m.id} wird gezaehlt`);
  }
  erfolge.RAENGE.forEach((r, i) => { if (i) assert.ok(r.punkte > erfolge.RAENGE[i - 1].punkte); });
});

pruefe("Serie komplett an einem Wochenende - und nur dann", () => {
  // 4. bis 6. Dezember 2026: Freitag bis Sonntag.
  const wochenende = reihe(12, (i) => s("Kurz", i + 1, [2026, 12, 4 + Math.floor(i / 4), 12 + (i % 4)]));
  const fertig = [{ title: "Kurz", completed: true, finalSeason: 1, finalEpisode: 12 }];
  let w = messen(wochenende, { favoriten: fertig }).werte;
  assert.deepEqual([w.blitz, w.tagserie, w.wochenende, w.tagfolgen], [1, 0, 12, 4]);
  assert.equal(messen(wochenende, { favoriten: [{ ...fertig[0], finalEpisode: 24 }] }).werte.blitz, 0, "es fehlen Folgen");
  assert.equal(messen(wochenende).werte.blitz, 0, "nicht beendet");
  assert.equal(messen([...wochenende.slice(0, 11), s("Kurz", 12, [2026, 12, 7])], { favoriten: fertig }).werte.blitz, 0, "Montag zaehlt nicht dazu");
  w = messen(reihe(12, (i) => s("Kurz", i + 1, [2026, 12, 8, 8 + i])), { favoriten: fertig }).werte;
  assert.deepEqual([w.blitz, w.tagserie], [0, 1]);
});

pruefe("Nachgetragenes macht keine Rekorde, ein offen gelassener Player keinen Marathon", () => {
  const alt = reihe(30, (i) => s(`T${i}`, 1, [2026, 8, 16, 12], { qualitaet: "rekonstruiert", sekunden: 0 }));
  let w = messen(alt).werte;
  assert.deepEqual([w.tagfolgen, w.zapper, w.monat], [0, 0, 0]);
  const offen = s("Lang", 1, [2026, 9, 1, 20]);
  offen.beendetAm = new Date(Date.parse(offen.begonnenAm) + 90 * 3600000).toISOString();
  assert.equal(messen([offen, s("Lang", 2, [2026, 9, 4, 20])]).werte.abend, 0);
  w = messen(reihe(9, (i) => s("Lang", i + 1, [2026, 9, 1, 14, i * 24]))).werte;
  assert.equal(w.abend, 3);
});

pruefe("YouTube zaehlt nirgends", () => {
  const v = reihe(20, (i) => s(`Video ${i}`, 0, [2026, 9, 1, 1, i], { url: `https://www.youtube.com/watch?v=${i}`, anbieter: "YouTube", gattung: "video" }));
  const m = messen(v);
  assert.equal(Object.values(m.werte).reduce((a, b) => a + b, 0), 0);
  assert.equal(m.geheim.size, 0);
});

pruefe("Geheime: Feiertage, Uhrzeiten, Pausen, Folgennummern", () => {
  const hat = (...liste) => [...messen(liste).geheim].sort();
  assert.deepEqual(hat(s("A", 1, [2026, 12, 31, 23, 50])), ["silvester"]);
  assert.deepEqual(hat(s("A", 1, [2026, 12, 24])), ["heiligabend"]);
  assert.deepEqual(hat(s("A", 1, [2026, 11, 13])), ["dreizehn"]);
  assert.deepEqual(hat(s("A", 1, [2026, 10, 5, 3, 44], { sekunden: 1210 })), ["404"]);
  assert.deepEqual(hat(s("A", 42, [2026, 10, 5])), ["zweiundvierzig"]);
  assert.deepEqual(hat(s("A", 1100, [2026, 10, 5])), ["hundertste", "tausendste"]);
  assert.deepEqual(hat(s("A", 1, [2026, 10, 5]), s("B", 1, [2026, 11, 5])), ["frankenstein"]);
  assert.deepEqual(hat(...reihe(5, (i) => s("A", i + 1, [2026, 10, 6, 0, 30 + i * 25]))), ["nureinenoch"]);
  assert.deepEqual(hat(s("A", 1, [2026, 10, 5]), s("A", 1, [2026, 10, 6]), s("A", 1, [2026, 10, 7])), ["dreimal"]);
  assert.deepEqual(hat(s("A", 1, [2026, 10, 5], { sekunden: 40, abgeschlossen: false })), [], "kurz hineingeschaut zaehlt nicht");
});

pruefe("Genres, Watchparty-Tage, Wochentage, Monate und Tageszeiten", () => {
  const info = () => ({ genres: [{ key: "romantische-komoedie" }, { key: "actiondrama" }, { key: "unbekannt" }], raum: "r" });
  // Dienstag, 6. Oktober 2026, 18 Uhr, und Mittwoch.
  const w = messen([s("A", 1, [2026, 10, 6, 18]), s("A", 2, [2026, 10, 6, 19]), s("A", 3, [2026, 10, 7, 10])], { info }).werte;
  assert.deepEqual([w["genre-romanze"], w["genre-action"], w["genre-drama"], w.genres, w.partytage], [3, 3, 0, 2, 2]);
  assert.deepEqual([w.dienstag, w.mittwoch, w.montag, w.monat10, w.monat9, w.primetime, w.morgen, w.premieren, w.monatstreue], [1, 1, 0, 2, 0, 2, 1, 1, 1]);
});

pruefe("Staffeln, lange Serien, Binge-Tage, Marathons, Rekorde", () => {
  const w = messen(reihe(60, (i) => s("Lang", i + 1, [2026, 10, 5 + Math.floor(i / 8), 12, (i % 8) * 25]))).werte;
  assert.deepEqual([w.staffeln, w.langserien, w.bingetage, w.marathons, w.wochenfolgen, w.jahrfolgen, w.tagstunden], [1, 1, 7, 7, 56, 60, 3]);
});

pruefe("Geheime: bewegliche Feiertage, bestimmte Titel, Wochen", () => {
  const hat = (...liste) => [...messen(liste).geheim].sort();
  assert.deepEqual(hat(s("A", 1, [2026, 4, 5])), ["ostern"]);
  assert.deepEqual(hat(s("A", 1, [2027, 3, 28])), ["ostern"]);
  assert.deepEqual(hat(s("One Piece", 1, [2026, 10, 5])), ["titel-onepiece"]);
  assert.deepEqual(hat(s("Dark", 1, [2026, 10, 5])), ["titel-dark"]);
  assert.deepEqual(hat(s("Darker than Black", 1, [2026, 10, 5])), []);
  assert.deepEqual(hat(...reihe(7, (i) => s("A", i + 1, [2026, 10, 5 + i]))), ["siebentage"]);
  assert.deepEqual(hat(...reihe(10, (i) => s("A", i + 1, [2026, 10, 5, 13, i * 24]))), ["punktlandung"]);
});

pruefe("Neuer Katalog: laengst Verdientes kommt still dazu, Altes bleibt", () => {
  const alt = { _katalog: 1, "folgen-10": 500, "geheim-404": 700 };
  const a = erfolge.auswerten({ werte: { folgen: 120 }, geheim: new Set() }, alt, 9000);
  assert.deepEqual([a.neu.length, a.uebernommen, a.uebernommenPunkte, a.erstesMal, a.bekannt["folgen-10"], a.bekannt["geheim-404"]], [0, 1, 10, false, 500, 700]);
});

pruefe("Fast geschafft verspricht nur, was Weiterschauen bringt", () => {
  const m = erfolge.auswerten({ werte: {}, geheim: new Set() }, null, Date.UTC(2026, 11, 15)).meisterungen;
  const nah = (id) => m.find((x) => x.id === id).nah;
  assert.deepEqual(["folgen", "monat12", "monat11", "wochenfolgen", "sammler"].map(nah), [true, true, false, false, false]);
});

pruefe("Erster Lauf uebernimmt still, danach meldet jede Stufe genau einmal", () => {
  const leer = { werte: { folgen: 120 }, geheim: new Set() };
  const erst = erfolge.auswerten(leer, null, 1000);
  assert.deepEqual([erst.neu.length, erst.uebernommen], [0, 2]);
  const dann = erfolge.auswerten({ werte: { folgen: 600 }, geheim: new Set(["404"]) }, erst.bekannt, 2000);
  assert.deepEqual(dann.neu.map((e) => e.id), ["folgen-250", "folgen-500", "geheim-404"]);
  assert.equal(erfolge.auswerten({ werte: { folgen: 600 }, geheim: new Set() }, dann.bekannt, 3000).neu.length, 0);
  // Verlauf geleert: einmal erreicht bleibt erreicht.
  const leerer = erfolge.auswerten({ werte: {}, geheim: new Set() }, dann.bekannt);
  assert.equal(leerer.meisterungen.find((m) => m.id === "folgen").stufe, 4);
  assert.equal(leerer.stand.punkte, dann.stand.punkte);
});

pruefe("Mehrere Stufen auf einmal sind eine Meldung, das Beste kommt zuletzt", () => {
  const a = erfolge.auswerten({ werte: { folgen: 600, hey: 1 }, geheim: new Set() }, { _katalog: erfolge.KATALOG });
  const m = erfolge.meldungen(a.neu);
  assert.deepEqual(m.map((x) => [x.id, x.stufen, x.rangName]), [["hey-1", 1, "Bronze"], ["folgen-500", 4, "Platin"]]);
  assert.equal(m[1].punkte, 5 + 10 + 20 + 35);
});

pruefe("Ein grosser Schub sind hoechstens vier Karten, und keine Punkte gehen verloren", () => {
  const werte = Object.fromEntries(erfolge.MEISTERUNGEN.filter((m) => m.gruppe === "Genres").map((m) => [m.id, 80]));
  const a = erfolge.auswerten({ werte: { ...werte, folgen: 600 }, geheim: new Set() }, { _katalog: erfolge.KATALOG });
  const m = erfolge.meldungen(a.neu);
  assert.equal(m.length, 4);
  assert.equal(m.at(-1).id, "folgen-500");
  assert.match(m[0].name, /^\d+ Erfolge auf einmal$/);
  assert.equal(m.reduce((n, x) => n + x.punkte, 0), a.stand.punkte);
  assert.equal(erfolge.meldungen(a.neu.slice(0, 4)).length <= 4, true);
});

pruefe("Level: jedes kostet mehr als das davor", () => {
  assert.deepEqual([0, 49, 50, 149, 150].map((p) => erfolge.level(p).level), [1, 1, 2, 2, 3]);
  for (let p = 0; p < 60000; p += 7) { const l = erfolge.level(p); assert.ok(l.seit >= 0 && l.seit < l.bis, String(p)); }
});

pruefe("Verborgene Erfolge verraten nichts", () => {
  const a = erfolge.auswerten({ werte: {}, geheim: new Set() }, null);
  for (const g of a.geheime) assert.deepEqual(Object.keys(g), ["id", "da"]);
});

pruefe("Vergleichskarte: Zahl aller, einzeln nur die juengsten, und sie passt durchs Relay", () => {
  const erreicht = erfolge.ERFOLGE.map((e, i) => ({ ...e, at: Date.UTC(2026, 5, 1) + i }));
  const favoriten = reihe(400, (i) => ({ title: `Ein ziemlich langer Titel mit Umlauten äöü und Nummer ${i} `.repeat(2), completed: true, lastWatchedAt: new Date(2026, 1, 1, 0, i).toISOString() }));
  const karte = karten.bauen({ woche: {}, alles: {}, favoriten, erfolge: erreicht, level: 9 });
  assert.equal(karte.erfolgeZahl, erfolge.ERFOLGE.length);
  assert.equal(karte.erfolge.length, 24);
  assert.ok(Buffer.byteLength(JSON.stringify(karte)) * 4 / 3 < 46 * 1024);
  const da = karten.saeubern(JSON.parse(JSON.stringify(karte)));
  assert.deepEqual([da.erfolgeZahl, da.level, da.erfolge.length, da.aktivitaeten.filter((a) => a.art === "erfolg").length > 0], [erfolge.ERFOLGE.length, 9, 24, true]);
  assert.equal(karten.saeubern({ v: 1, erfolge: [{ id: "gibtesnicht" }], aktivitaeten: [{ art: "erfolg", titel: "<b>" }] }).aktivitaeten.length, 0);
});

pruefe("Was auf dem Handy oder Fernseher lief, zaehlt am Rechner mit", () => {
  // Die echte Funktion aus main.js, mit Sitzungen in der Form des Geraeteabgleichs.
  const main = require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
  const ab = main.indexOf("\nfunction uebernimmGeraeteSitzung(");
  let gerechnet = 0;
  const c = require("node:vm").createContext({ statistik, sitzungenSpeicher: [s("Hier", 1, [2026, 12, 1])], sitzungenSchmutzig: false,
    erfolgeSpaeter: () => { gerechnet += 1; } });
  c.loadSitzungen = () => c.sitzungenSpeicher;
  require("node:vm").runInContext(main.slice(ab, main.indexOf("\n}\n", ab) + 2), c);
  const vorher = messen([...c.sitzungenSpeicher]);
  const vomHandy = JSON.parse(JSON.stringify(reihe(12, (i) => s("Dort", i + 1, [2026, 12, 2 + i]))));
  for (const sitzung of vomHandy) assert.equal(c.uebernimmGeraeteSitzung(sitzung), true);
  assert.equal(c.uebernimmGeraeteSitzung(vomHandy[0]), false, "doppelt zaehlt nicht");
  assert.equal(gerechnet, 12);
  const nachher = messen([...c.sitzungenSpeicher]);
  assert.equal(nachher.werte.folgen - vorher.werte.folgen, 12);
  const stand = (m) => erfolge.auswerten(m, erfolge.auswerten(vorher, null).bekannt);
  assert.ok(stand(nachher).neu.length > 0, "und bringt Erfolge");
});

console.log(`${anzahl}/${anzahl} bestanden`);
