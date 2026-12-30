"use strict";

/*
 * Die Vergleichskarte: was ein Freund sieht, wenn man
 * "Mit Freunden vergleichen" eingeschaltet hat und er zusehen darf - Wochenzahlen, Fortschritt, Genres, Erfolge und was
 * zuletzt fertig wurde. Sie wird auf dem eigenen Rechner gebaut, verschlossen
 * verschickt (freunde-post.js) und auf dem des Freundes gelesen.
 *
 * Gezaehlt wird nicht hier, sondern in statistik.js - dieselben Zahlen wie im
 * Rueckblick. YouTube zaehlt nicht mit, versteckte Titel stehen nicht drin.
 */

const statistik = require("./statistik");
const taste = require("./taste");

const MAX_SERIEN = 220;
const MAX_AKTIVITAETEN = 20;

const zahl = (wert, hoechstens = 1e9) => {
  const n = Math.floor(Number(wert));
  return Number.isFinite(n) && n > 0 ? Math.min(n, hoechstens) : 0;
};
const text = (wert, laenge) => [...String(wert ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim()]
  .slice(0, laenge).join("");

/** Montag 0 Uhr der Woche. */
function wochenbeginn(jetzt = new Date()) {
  const tag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  tag.setDate(tag.getDate() - ((tag.getDay() + 6) % 7));
  return tag;
}

// --- Erfolge -------------------------------------------------------------------

/** Meiste verschiedene Folgen einer Serie an einem Wochenende (Freitag bis Sonntag). */
function wochenendRekord(sitzungen) {
  const je = new Map();
  let beste = 0;
  for (const s of sitzungen || []) {
    if (!s?.abgeschlossen || s.wiederholung || !zahl(s.episode) || statistik.istVideoQuelle(s)) continue;
    const zeit = new Date(s.begonnenAm);
    const tag = zeit.getDay();
    if (!Number.isFinite(zeit.getTime()) || (tag > 0 && tag < 5)) continue;
    const freitag = new Date(zeit.getFullYear(), zeit.getMonth(), zeit.getDate() - (tag === 0 ? 2 : tag - 5));
    const schluessel = `${statistik.tagesschluessel(freitag)}|${taste.titelSchluessel(s.titel)}`;
    const folgen = je.get(schluessel) || new Set();
    folgen.add(`${s.season}|${s.episode}`);
    je.set(schluessel, folgen);
    beste = Math.max(beste, folgen.size);
  }
  return beste;
}

const stufen = (id, zeichen, ziele, name, wert) => ziele.map((ziel) => ({ id: `${id}-${ziel}`, zeichen, ziel, name: name(ziel), wert }));
const ERFOLGE = [
  ...stufen("folgen", "📺", [10, 100, 500, 1000, 2500], (n) => `${n} Folgen`, (d) => d.folgen),
  ...stufen("stunden", "⏱️", [24, 100, 500, 1000], (n) => (n === 24 ? "Ein ganzer Tag" : `${n} Stunden`), (d) => Math.floor(zahl(d.sekunden) / 3600)),
  ...stufen("fertig", "🏁", [1, 10, 50, 100], (n) => (n === 1 ? "Erster Titel beendet" : `${n} Titel beendet`), (d) => d.abschluesse?.gesamt),
  ...stufen("binge", "🍿", [6, 12, 24], (n) => `${n} Folgen an einem Tag`, (d) => d.bingeRekord?.folgen),
  ...stufen("wochenende", "🛋️", [12, 24], (n) => `${n} Folgen einer Serie an einem Wochenende`, (d) => d.wochenendRekord),
  ...stufen("strecke", "🔥", [7, 30, 100], (n) => `${n} Tage in Folge`, (d) => d.strecke?.tage),
  ...stufen("welten", "🌍", [25, 100, 250], (n) => `${n} verschiedene Titel`, (d) => d.welten),
  ...stufen("zusammen", "🤝", [10, 100], (n) => `${n} Stunden Watchparty`, (d) => Math.floor(zahl(d.gemeinsam?.sekunden) / 3600)),
  ...stufen("nochmal", "🔁", [10, 100], (n) => `${n} Folgen noch einmal gesehen`, (d) => d.wiederholungen)
];

/**
 * @param daten Auswertung ueber alles, samt wochenendRekord
 * @param bekannt { id: at } - was schon erreicht war
 * @returns {{ liste, neu, bekannt }} beim allerersten Mal ist nichts "neu"
 */
function erfolge(daten, bekannt, jetzt = Date.now()) {
  const merken = { ...(bekannt || {}) };
  const neu = [];
  const liste = ERFOLGE.map(({ id, zeichen, name, ziel, wert }) => {
    const stand = Math.min(zahl(wert(daten || {})), ziel);
    if (stand >= ziel && merken[id] === undefined) {
      merken[id] = bekannt ? jetzt : 0;
      if (bekannt) neu.push({ id, zeichen, name });
    }
    // Einmal erreicht bleibt erreicht, auch wenn der Verlauf geleert wird.
    const da = merken[id] !== undefined;
    return { id, zeichen, name, ziel, stand: da ? ziel : stand, erreicht: da, at: merken[id] || 0 };
  });
  return { liste, neu, bekannt: merken };
}

// --- Bauen und lesen --------------------------------------------------------------

function serieAus(favorit, key) {
  return { key, titel: text(favorit.title, 120), staffel: zahl(favorit.season, 999), folge: zahl(favorit.episode, 9999),
    fertig: Boolean(favorit.completed), at: Date.parse(favorit.lastWatchedAt || favorit.completedAt || "") || 0 };
}

/**
 * @param {{ woche, alles, favoriten, erfolge, versteckt: (titel) => boolean, titelVon: (favorit) => string }} quelle
 */
function bauen({ woche, alles, favoriten, erfolge: erreicht, versteckt = () => false, titelVon = (f) => f.title, jetzt = new Date() }) {
  const serien = new Map();
  for (const favorit of favoriten || []) {
    // Nur Vorgemerktes ist noch nichts, was jemand geschaut hat.
    if (!favorit?.lastWatchedAt && !favorit?.completed) continue;
    if (statistik.istVideoQuelle({ url: favorit.url, gattung: favorit.type, anbieter: favorit.providerName })) continue;
    const titel = titelVon(favorit);
    const key = taste.titelSchluessel(titel);
    if (!key || versteckt(titel)) continue;
    const satz = serieAus({ ...favorit, title: titel }, key);
    const da = serien.get(key);
    // Derselbe Titel steht privat und je Runde da: es gilt der weiteste Stand.
    if (!da || Number(satz.fertig) > Number(da.fertig) || (satz.fertig === da.fertig && (satz.staffel - da.staffel || satz.folge - da.folge) > 0)) serien.set(key, satz);
  }
  const sortiert = [...serien.values()].sort((a, b) => b.at - a.at).slice(0, MAX_SERIEN);
  return {
    v: 1,
    woche: { ab: statistik.tagesschluessel(wochenbeginn(jetzt)), folgen: zahl(woche?.folgen), sekunden: zahl(woche?.sekunden) },
    gesamt: { folgen: zahl(alles?.folgen), sekunden: zahl(alles?.sekunden), fertig: zahl(alles?.abschluesse?.gesamt), strecke: zahl(alles?.laufendeStrecke?.tage ?? alles?.laufendeStrecke) },
    genres: (alles?.genres || []).slice(0, 8).map((g) => ({ key: text(g.key, 40), label: text(g.label, 40), sekunden: zahl(g.sekunden), titel: zahl(g.titel) })),
    serien: sortiert,
    erfolge: (erreicht || []).filter((e) => e.erreicht).map(({ id, at }) => ({ id, at })),
    aktivitaeten: [
      ...sortiert.filter((s) => s.fertig && s.at).map((s) => ({ art: "fertig", titel: s.titel, at: s.at })),
      ...(erreicht || []).filter((e) => e.erreicht && e.at).map((e) => ({ art: "erfolg", titel: e.id, at: e.at }))
    ].sort((a, b) => b.at - a.at).slice(0, MAX_AKTIVITAETEN)
  };
}

/** Eine fremde Karte. Nur bekannte Felder, alles begrenzt. */
function saeubern(roh) {
  if (!roh || roh.v !== 1) return null;
  const liste = (wert, hoechstens) => (Array.isArray(wert) ? wert.slice(0, hoechstens) : []);
  const bekannt = new Map(ERFOLGE.map((e) => [e.id, e]));
  return {
    v: 1,
    woche: { ab: /^\d{4}-\d\d-\d\d$/.test(roh.woche?.ab) ? roh.woche.ab : "", folgen: zahl(roh.woche?.folgen, 2000), sekunden: zahl(roh.woche?.sekunden, 7 * 86400) },
    gesamt: { folgen: zahl(roh.gesamt?.folgen), sekunden: zahl(roh.gesamt?.sekunden), fertig: zahl(roh.gesamt?.fertig), strecke: zahl(roh.gesamt?.strecke, 99999) },
    genres: liste(roh.genres, 8).map((g) => ({ key: text(g?.key, 40), label: text(g?.label, 40), sekunden: zahl(g?.sekunden), titel: zahl(g?.titel) })).filter((g) => g.key && g.label),
    serien: liste(roh.serien, MAX_SERIEN).map((s) => ({ key: text(s?.key, 160), titel: text(s?.titel, 120), staffel: zahl(s?.staffel, 999), folge: zahl(s?.folge, 9999), fertig: s?.fertig === true, at: zahl(s?.at, Date.now()) }))
      .filter((s) => s.key && s.titel),
    erfolge: liste(roh.erfolge, ERFOLGE.length).filter((e) => bekannt.has(e?.id)).map((e) => ({ id: e.id, zeichen: bekannt.get(e.id).zeichen, name: bekannt.get(e.id).name, at: zahl(e.at, Date.now()) })),
    aktivitaeten: liste(roh.aktivitaeten, MAX_AKTIVITAETEN).flatMap((a) => {
      const erfolg = a?.art === "erfolg" ? bekannt.get(a.titel) : null;
      const titel = erfolg ? erfolg.name : a?.art === "fertig" ? text(a.titel, 120) : "";
      return titel ? [{ art: a.art, titel, at: zahl(a.at, Date.now()) }] : [];
    })
  };
}

// --- Vergleichen -------------------------------------------------------------------

function weiter(a, b) {
  if (a.fertig !== b.fertig) return a.fertig ? 1 : -1;
  if (a.fertig) return 0;
  return Math.sign(a.staffel - b.staffel || a.folge - b.folge);
}

/** Zwei Karten nebeneinander. */
function vergleichen(ich, freund) {
  const seine = new Map(freund.serien.map((s) => [s.key, s]));
  const gemeinsame = ich.serien.filter((s) => seine.has(s.key)).map((s) => {
    const er = seine.get(s.key);
    return { titel: s.titel, ich: { staffel: s.staffel, folge: s.folge, fertig: s.fertig }, er: { staffel: er.staffel, folge: er.folge, fertig: er.fertig },
      vorn: weiter(s, er), at: Math.max(s.at, er.at) };
  // Zuerst, was noch laeuft: "wer ist weiter" ist bei Beendetem keine Frage.
  }).sort((a, b) => Number(a.ich.fertig && a.er.fertig) - Number(b.ich.fertig && b.er.fertig) || b.at - a.at);
  const genres = new Map(freund.genres.map((g) => [g.key, g]));
  return { gemeinsame: gemeinsame.slice(0, 40), gemeinsamGesamt: gemeinsame.length, genres: ich.genres.filter((g) => genres.has(g.key)).map((g) => g.label) };
}

/** Die Wochen-Rangliste. Eine Karte von letzter Woche zaehlt diese Woche als null. */
function rangliste(teilnehmer, jetzt = new Date()) {
  const ab = statistik.tagesschluessel(wochenbeginn(jetzt));
  return teilnehmer.map(({ id, name, farbe, zeichen, ich, karte }) => {
    const diese = karte?.woche?.ab === ab;
    return { id, name, farbe, zeichen, ich: Boolean(ich), folgen: diese ? karte.woche.folgen : 0, sekunden: diese ? karte.woche.sekunden : 0 };
  }).sort((a, b) => b.folgen - a.folgen || b.sekunden - a.sekunden || a.name.localeCompare(b.name, "de"));
}

/**
 * "Das passt zu euch beiden": die eigenen Vorschlaege, neu geordnet danach, wie
 * gut ihre Genres auch zum Freund passen. Was einer von beiden schon kennt,
 * faellt heraus. Ohne Genres laesst sich nichts sagen - dann steht der Titel
 * nicht in der Liste.
 */
function fuerBeide(vorschlaege, genresVon, ich, freund, hoechstens = 12) {
  const kennt = new Set([...ich.serien, ...freund.serien].map((s) => s.key));
  const summe = freund.genres.reduce((s, g) => s + (g.sekunden || g.titel), 0) || 1;
  const gewicht = new Map(freund.genres.map((g) => [g.key, (g.sekunden || g.titel) / summe]));
  const gesehen = new Set();
  return (vorschlaege || []).flatMap((v, stelle) => {
    const key = taste.titelSchluessel(v.title);
    if (!key || kennt.has(key) || gesehen.has(key)) return [];
    gesehen.add(key);
    const genres = genresVon(v) || [];
    const treffer = genres.filter((g) => gewicht.has(g.key));
    if (!treffer.length) return [];
    const passt = treffer.reduce((s, g) => s + gewicht.get(g.key), 0) / Math.sqrt(genres.length);
    // Der eigene Rang zaehlt halb: es soll beiden gefallen, nicht nur dem Freund.
    const eigen = 1 - stelle / vorschlaege.length;
    return [{ titel: v.title, url: v.url, bild: v.image || "", anbieterId: v.providerId || "", anbieter: v.providerName || "", genres: treffer.slice(0, 3).map((g) => g.label), punkte: passt * (0.5 + eigen / 2) }];
  }).sort((a, b) => b.punkte - a.punkte).slice(0, hoechstens);
}

module.exports = { ERFOLGE, wochenbeginn, wochenendRekord, erfolge, bauen, saeubern, vergleichen, rangliste, fuerBeide };
