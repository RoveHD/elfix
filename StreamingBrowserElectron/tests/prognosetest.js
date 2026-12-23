"use strict";
// "Noch 98 Folgen · durch ~4. März" (src/prognose.js).
const prognose = require("../src/prognose");
const pruefungen = [];
const pruefe = (name, ok, mehr = "") => { pruefungen.push(Boolean(ok)); console.log(`${ok ? "OK   " : "FAIL "} ${name}${mehr ? `   -> ${mehr}` : ""}`); };
const TAG = 86400000;
const jetzt = Date.parse("2026-12-23T20:00:00Z");
const zeile = (n, de, en, hoster = true) => `<tr class="episode-row" onclick="window.location='/anime/x/staffel-2/episode-${n}'">
 <th class="episode-number-cell">${n}</th><td class="episode-title-cell"><strong class="d-block episode-title-ger" title="${de}">${de}</strong>
 <span class="episode-title-eng">${en}</span></td><td class="episode-watch-cell">${hoster ? '<img src="voe.svg">' : ""}</td></tr>`;
const seite = (...z) => `<table>${z.join("")}</table>`;
const sitzung = (id, s, e, vorTagen, fertig = true) => ({ favoriteId: id, season: s, episode: e, abgeschlossen: fertig,
  beendetAm: new Date(jetzt - vorTagen * TAG).toISOString() });

(async () => {
  const gelesen = prognose.staffelLesen(seite(zeile(2, "Zwei &amp; Drei", "Two [Episode 022]"), zeile(1, "Eins", "One"),
    zeile(3, "[in E02 enthalten]", "", true), zeile(4, "Vier", "Four", false)), 2);
  pruefe("Folgen mit Nummer und beiden Titeln, ohne die absolute Nummer",
    gelesen.map((f) => f.folge).join() === "1,2,3,4" && gelesen[1].titel === "Zwei & Drei" && gelesen[1].titelAlternativen[0] === "Two");
  pruefe("Doppelfolge und Folge ohne Hoster zaehlen nicht", gelesen[2].gesperrt && gelesen[3].gesperrt && !gelesen[0].gesperrt);
  pruefe("Eine leere Seite gibt keine Folgen", prognose.staffelLesen("", 1).length === 0 && prognose.staffelLesen(null, 1).length === 0);

  const neun = Array.from({ length: 10 }, (_, i) => sitzung("a", 1, i + 1, 34 - i * 3));
  const t = prognose.tempo([...neun, sitzung("a", 1, 10, 7), sitzung("b", 1, 1, 1), sitzung("a", 1, 99, 60)], "a", jetzt);
  pruefe("Tempo: jede Folge einmal, nur diese Serie, nur das Fenster", t?.folgen === 10 && t.tage === 35, JSON.stringify(t));
  pruefe("Unfertige Folgen zaehlen nicht", prognose.tempo(neun.map((s) => ({ ...s, abgeschlossen: false })), "a", jetzt) === null);
  pruefe("Unter fuenf Folgen gibt es kein Tempo", prognose.tempo(neun.slice(6), "a", jetzt) === null);
  pruefe("Nach zwei Wochen Pause auch nicht", prognose.tempo(neun, "a", jetzt + 9 * TAG) === null);
  const frisch = Array.from({ length: 6 }, (_, i) => sitzung("n", 1, i + 1, 1 - i * 0.1));
  pruefe("Ein Marathon am ersten Tag wird auf eine Woche gerechnet", prognose.tempo(frisch, "n", jetzt)?.tage === 7);

  const folgen = [1, 2, 3, 4].map((folge) => ({ staffel: 1, folge })).concat([{ staffel: 2, folge: 1, filler: true },
    { staffel: 2, folge: 2 }, { staffel: 2, folge: 3, gesperrt: true }]);
  const steht = { id: "a", season: 1, episode: 3, episodeCompleted: false };
  pruefe("Die offene Folge zaehlt mit, Gesperrtes nie", prognose.verbleibend(folgen, steht, false) === 4);
  pruefe("Filler faellt weg, wenn er uebersprungen wird", prognose.verbleibend(folgen, steht, true) === 3);
  pruefe("Eine abgehakte Folge zaehlt nicht mehr", prognose.verbleibend(folgen, { ...steht, episodeCompleted: true }, true) === 2);
  const p = prognose.berechnen({ favorit: steht, folgen, sitzungen: neun, ohneFiller: true, jetzt });
  pruefe("Rest durch Tempo ergibt das Datum", p.rest === 3 && p.jeWoche === 2.1 && p.durchAm.startsWith("2027-01-03") && p.ohneFiller, JSON.stringify(p));
  pruefe("Am Ende steht keine Prognose", prognose.berechnen({ favorit: { ...steht, season: 2, episode: 9 }, folgen, sitzungen: neun, jetzt }) === null);

  let abrufe = [];
  let kaputt = false;
  let uhr = jetzt;
  let abgelegt = null;
  const bauen = () => prognose.erstellen({
    holen: async (url) => { abrufe.push(url); return kaputt && url.endsWith("3") ? null : { html: seite(zeile(1, "A", "A"), zeile(2, "B", "B")) }; },
    staffelUrl: (_f, n) => `https://x/staffel-${n}`,
    anreichern: async (stand) => ({ ...stand, folgen: stand.folgen.map((f) => (f.folge === 2 ? { ...f, filler: { type: "filler" } }
      : { ...f, filler: { type: "mixed_canon/filler" } })) }),
    laden: () => abgelegt, speichern: (d) => { abgelegt = JSON.parse(JSON.stringify(d)); }, jetzt: () => uhr, pause: async () => {} });
  let lager = bauen();
  const serie = { title: "X", season: 2, episode: 1, finalSeason: 3, finalEpisode: 2 };
  kaputt = true;
  pruefe("Fehlt eine Staffel, wird nichts gemerkt", await lager.nachladen("x", serie) === false && lager.folgen("x", serie) === null);
  kaputt = false; abrufe = [];
  uhr += 15000;
  await lager.nachladen("x", serie);
  pruefe("Nach einem Fehlschlag fragt es nicht alle 15 Sekunden nach", abrufe.length === 0);
  uhr += 3600000;
  await lager.nachladen("x", serie);
  pruefe("Geholt wird nur ab der laufenden Staffel", abrufe.join() === "https://x/staffel-2,https://x/staffel-3");
  pruefe("Nur reiner Filler gilt als Filler", lager.folgen("x", serie).filter((f) => f.filler).length === 2);
  lager = bauen(); abrufe = [];
  await lager.nachladen("x", { ...serie, season: 3 });
  pruefe("Nach einem Neustart und eine Staffel weiter ohne neuen Abruf", abrufe.length === 0 && lager.folgen("x", { ...serie, season: 3 }).length === 4);
  pruefe("Waechst die Serie, gilt die alte Liste nicht mehr", lager.folgen("x", { ...serie, finalEpisode: 3 }) === null);
  uhr += 8 * TAG;
  await lager.nachladen("x", serie);
  pruefe("Nach einer Woche wird neu geholt", abrufe.length === 2);
  let mal = 0;
  const ohne = prognose.erstellen({ holen: async () => { mal += 1; return { html: seite(zeile(1, "A", "A")) }; }, staffelUrl: () => "https://x/1",
    jetzt: () => uhr, pause: async () => {} });
  const kurz = { title: "Y", season: 1, episode: 1, finalSeason: 1, finalEpisode: 1 };
  await ohne.nachladen("y", kurz); uhr += 3600000; await ohne.nachladen("y", kurz);
  const frueh = mal; uhr += TAG; await ohne.nachladen("y", kurz);
  pruefe("Ohne Filler-Angaben wird schon am naechsten Tag nachgesehen", frueh === 1 && mal === 2);
  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})();
