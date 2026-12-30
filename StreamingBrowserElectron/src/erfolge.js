"use strict";

/*
 * Erfolge.
 *
 * Eine Meisterung ist ein Erfolg, der sich stapelt: dieselbe Sache, Stufe um
 * Stufe schwerer, von Bronze bis Unendlich. Dazu kommen einzelne geheime
 * Erfolge, deren Bedingung erst nach dem Freischalten dasteht.
 *
 * Gezaehlt wird, was ohnehin da ist: die Sitzungen (statistik.js), der Bestand
 * und ein paar Zaehler fuer Dinge ohne Sitzung (Nachrichten, Sprachbefehle).
 * YouTube zaehlt nicht mit. Einmal erreicht bleibt erreicht, auch wenn der
 * Verlauf geleert wird.
 */

const statistik = require("./statistik");
const taste = require("./taste");
const katalog = require("./erfolge-katalog");

// Kommt ein Erfolg hinzu, steigt die Zahl: was dann laengst geschafft ist,
// wird still uebernommen und in EINER Meldung zusammengefasst.
const KATALOG = 2;

const RAENGE = [
  { name: "Bronze", punkte: 5 }, { name: "Silber", punkte: 10 }, { name: "Gold", punkte: 20 }, { name: "Platin", punkte: 35 },
  { name: "Diamant", punkte: 60 }, { name: "Meister", punkte: 100 }, { name: "Großmeister", punkte: 160 }, { name: "Legende", punkte: 250 },
  { name: "Mythos", punkte: 400 }, { name: "Unendlich", punkte: 700 }
];
// Ein geheimer Erfolg zaehlt wie Gold.
const GEHEIM_RANG = 2;
const { MEISTERUNGEN } = katalog;
const GEHEIME = katalog.GEHEIME.map((g) => ({ ...g, rang: GEHEIM_RANG }));

const zahl = (wert) => { const n = Math.floor(Number(wert)); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };
// Flach: jede Stufe ein Erfolg. So steht es auf der Vergleichskarte.
const ERFOLGE = [
  ...MEISTERUNGEN.flatMap((m) => m.stufen.map((s) => ({ id: s.id, zeichen: m.zeichen, name: s.titel, text: m.text(s.ziel), rang: s.rang, meisterung: m.id }))),
  ...GEHEIME.map(({ id, zeichen, name, text, rang }) => ({ id, zeichen, name, text, rang, meisterung: "" }))
];
const NACH_ID = new Map(ERFOLGE.map((e) => [e.id, e]));

// --- Messen ---------------------------------------------------------------------

const TAG_MS = 86400000;
// Tage und Wochen als laufende Nummer in Ortszeit - die Sommerzeit verschiebt sonst einen Tag.
const tagNummer = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG_MS);

function laengsteReihe(nummern) {
  let beste = 0; let reihe = 0; let vorige = NaN;
  for (const n of [...new Set(nummern)].sort((a, b) => a - b)) {
    reihe = n - vorige === 1 ? reihe + 1 : 1;
    vorige = n;
    beste = Math.max(beste, reihe);
  }
  return beste;
}

const sammeln = (karte, schluessel, wert) => { const m = karte.get(schluessel) || new Set(); m.add(wert); karte.set(schluessel, m); return m.size; };

/** Ostersonntag (Gauss, gregorianisch). */
function ostern(jahr) {
  const [a, b, c] = [jahr % 19, Math.floor(jahr / 100), jahr % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${(n % 31) + 1}.${Math.floor(n / 31)}`;
}

const WOCHENTAGE = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];
const tageszeit = (stunde) => (stunde < 5 ? "nacht" : stunde < 9 ? "frueh" : stunde < 12 ? "morgen" : stunde < 14 ? "mittag" : stunde < 18 ? "nachmittag" : stunde < 22 ? "primetime" : "spaet");

/**
 * @param {{ sitzungen, alles, favoriten, zaehler, freunde, info, titelVon }} quelle
 *   alles = statistik.auswerten ueber den ganzen Verlauf
 *   info(sitzung) = { genres, raum } - was ueber den Titel bekannt ist
 * @returns {{ werte: Record<string, number>, geheim: Set<string> }}
 */
function messen({ sitzungen = [], alles = {}, favoriten = [], zaehler = {}, freunde = 0, info = () => ({}), titelVon = (f) => f?.title } = {}) {
  const reihe = statistik.bereinigen(sitzungen).filter((s) => s && !statistik.istVideoQuelle(s) && Number.isFinite(Date.parse(s.begonnenAm)))
    .sort((a, b) => Date.parse(a.begonnenAm) - Date.parse(b.begonnenAm));
  const geheim = new Set();
  const hoechst = Object.fromEntries(["tagfolgen", "zapper", "monat", "treue", "wochenende", "comeback", "ueberlaenge", "abend", "wochenfolgen", "jahrfolgen"].map((n) => [n, 0]));
  const hoch = (name, wert) => { if (wert > hoechst[name]) hoechst[name] = wert; };
  // Unter einem Namen gesammelte Tage oder Folgen; gezaehlt wird ihre Zahl.
  const mengen = new Map();
  // Dasselbe je Tag, Woche, Monat ... - der Schluessel traegt den Zeitraum.
  const je = new Map();
  const wochen = []; const gezaehlt = new Set(); const laeufe = new Map(); const zuletzt = new Map(); const erster = new Map();
  const ansichten = new Map(); const sekundenAmTag = new Map(); const genreSekunden = new Map(); const serienTage = new Map();
  let vorigerTag = NaN; let marathons = 0;

  for (const s of reihe) {
    const beginn = new Date(s.begonnenAm);
    const ende = new Date(Number.isFinite(Date.parse(s.beendetAm)) ? s.beendetAm : s.begonnenAm);
    const titel = statistik.titelKennung(s);
    const folge = statistik.folgenKennung(s);
    const tag = tagNummer(beginn);
    const woche = Math.floor((tag + 3) / 7);
    const [jahr, m, d] = [beginn.getFullYear(), beginn.getMonth() + 1, beginn.getDate()];
    const echt = s.qualitaet !== statistik.REKONSTRUIERT;
    if (echt && zahl(s.sekunden) < statistik.SCHAUTAG_SEKUNDEN) continue;
    const { genres = [], raum = "" } = info(s) || {};
    const familien = new Set(genres.map((g) => katalog.GENRE_VON[g.key]).filter(Boolean));

    if (s.providerId || s.anbieter) sammeln(mengen, "anbieter", s.providerId || s.anbieter);
    wochen.push(woche);
    sammeln(mengen, WOCHENTAGE[beginn.getDay()], tag);
    sammeln(mengen, `monat${m}`, tag);
    sammeln(mengen, "monatstreue", `${jahr}-${m}`);
    if (raum) sammeln(mengen, "partytage", tag);
    for (const f of familien) { sammeln(mengen, "genres", f); genreSekunden.set(f, (genreSekunden.get(f) || 0) + (echt ? zahl(s.sekunden) : 0)); }
    if (tag - vorigerTag >= 30) geheim.add("frankenstein");
    vorigerTag = tag;
    // Nachgetragenes traegt oft den Tag des Nachtragens: fuer Rekorde zaehlt es nicht.
    if (echt && (s.abgeschlossen || zahl(s.sekunden) >= 600)) {
      hoch("zapper", sammeln(je, `titel|${tag}`, titel));
      if (sammeln(je, `titelwoche|${woche}`, titel) >= 10) geheim.add("buntewoche");
    }
    if (katalog.TAGE[`${d}.${m}`]) geheim.add(katalog.TAGE[`${d}.${m}`][0]);
    if (m <= 4 && m >= 3 && ostern(jahr) === `${d}.${m}`) geheim.add("ostern");
    if (d === 13 && beginn.getDay() === 5) geheim.add("dreizehn");
    const name = String(s.titel || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    for (const [id, , , , muster] of katalog.TITEL) if (muster.test(name)) geheim.add(`titel-${id}`);
    if (echt) {
      sekundenAmTag.set(tag, (sekundenAmTag.get(tag) || 0) + zahl(s.sekunden));
      sammeln(mengen, "uhr", beginn.getHours());
      if (m === 12 && d === 31 && ende.getFullYear() > jahr) geheim.add("silvester");
    }
    if (zahl(s.episode)) {
      if (zuletzt.has(titel)) hoch("comeback", tag - zuletzt.get(titel));
      const lauf = serienTage.get(titel);
      const tage = lauf && tag - lauf.tag <= 1 ? { tag, zahl: lauf.zahl + (tag - lauf.tag) } : { tag, zahl: 1 };
      serienTage.set(titel, tage);
      if (tage.zahl >= 7) geheim.add("siebentage");
    }
    zuletzt.set(titel, tag);
    if (!erster.has(titel)) erster.set(titel, beginn);
    else {
      const da = erster.get(titel);
      if (jahr === da.getFullYear() + 1 && m === da.getMonth() + 1 && d === da.getDate()) geheim.add("wiedersehen");
    }

    if (!s.abgeschlossen) continue;
    // Dieselbe Folge binnen zwoelf Stunden ist ein einziges Ansehen.
    const stand = ansichten.get(folge) || { mal: 0, at: -Infinity };
    if (beginn - stand.at >= TAG_MS / 2) { stand.mal += 1; stand.at = +beginn; }
    ansichten.set(folge, stand);
    if (stand.mal >= 3) geheim.add("dreimal");
    if (stand.mal >= 5) geheim.add("fuenfmal");
    for (const f of familien) sammeln(mengen, `genre-${f}`, folge);
    if (echt) {
      const uhr = `${ende.getHours()}:${String(ende.getMinutes()).padStart(2, "0")}`;
      if (katalog.UHRZEITEN[uhr]) geheim.add(katalog.UHRZEITEN[uhr][0]);
      const zeit = tageszeit(ende.getHours());
      sammeln(mengen, zeit, folge);
      if (zeit === "nacht" && sammeln(je, `nacht|${tagNummer(ende)}`, folge) >= 5) geheim.add("nureinenoch");
      if (["frueh", "morgen"].includes(zeit) && sammeln(je, `vormittag|${tagNummer(ende)}`, folge) >= 6) geheim.add("vormittag");
      if (["film", "serie", "anime"].includes(s.gattung) && sammeln(je, `arten|${tag}`, s.gattung) === 3) geheim.add("dreiklang");
      hoch("tagfolgen", sammeln(je, `tag|${tag}`, folge));
    }
    if (s.gattung === "film") {
      hoch("ueberlaenge", Math.floor(zahl(s.laufzeit) / 60));
      sammeln(mengen, "filmabende", tag);
      if (echt && sammeln(je, `filme|${tag}`, folge) >= 3) geheim.add("trilogie");
    }
    const nummer = zahl(s.episode);
    if (katalog.FOLGENNUMMERN[nummer]) geheim.add(katalog.FOLGENNUMMERN[nummer][0]);
    if (nummer >= 100) geheim.add("hundertste");
    if (nummer >= 1000) geheim.add("tausendste");
    if (zahl(s.season) >= 10) geheim.add("staffelzehn");

    if (gezaehlt.has(folge)) continue;
    gezaehlt.add(folge);
    if (echt) {
      hoch("monat", sammeln(je, `monat|${jahr}-${m}`, folge));
      hoch("wochenfolgen", sammeln(je, `woche|${woche}`, folge));
      hoch("jahrfolgen", sammeln(je, `jahr|${jahr}`, folge));
    }
    if (!nummer) continue;
    if (nummer === 1 && zahl(s.season) <= 1) sammeln(mengen, "premieren", titel);
    if (sammeln(je, `staffel|${titel}|${zahl(s.season)}`, folge) === 6) sammeln(mengen, "staffeln", `${titel}|${zahl(s.season)}`);
    const vonTitel = sammeln(je, `serie|${titel}`, folge);
    hoch("treue", vonTitel);
    if (vonTitel === 50) sammeln(mengen, "langserien", titel);
    const lauf = laeufe.get(titel) || { von: tag, bis: tag, folgen: 0, echt: true };
    lauf.bis = Math.max(lauf.bis, tag);
    lauf.folgen += 1;
    lauf.echt = lauf.echt && echt;
    laeufe.set(titel, lauf);
    // Freitag bis Sonntag, unter der Nummer des Freitags.
    const wt = beginn.getDay();
    if (echt && (wt === 5 || wt === 6 || wt === 0)) hoch("wochenende", sammeln(je, `wochenende|${tag - (wt + 2) % 7}|${titel}`, folge));
  }

  // Am Stueck: das Ende einer Sitzung ist hier Beginn plus gesehene Zeit (und
  // etwas Pause) - ein Player, der ueber Nacht offen stand, war kein Marathon.
  const bloecke = statistik.abende(reihe.filter((s) => s.qualitaet !== statistik.REKONSTRUIERT).map((s) => ({ ...s,
    beendetAm: new Date(Math.min(Date.parse(s.beendetAm) || Infinity, Date.parse(s.begonnenAm) + zahl(s.sekunden) * 1000 + 15 * 60000)).toISOString() })));
  for (const block of bloecke) {
    const stunden = Math.min(block.sekunden * 1000, block.ende - block.beginn) / 3600000;
    hoch("abend", Math.floor(stunden));
    if (stunden >= 3) marathons += 1;
    const [von, bis] = [new Date(block.beginn), new Date(block.ende)];
    const frueher = von.getHours() < 2 ? tagNummer(von) : von.getHours() >= 18 ? tagNummer(von) + 1 : NaN;
    if (tagNummer(bis) === frueher && bis.getHours() >= 6 && bis.getHours() < 12) geheim.add("sonnenaufgang");
  }

  // Komplett an einem Wochenende: beendet, mindestens sechs Folgen, und jede davon in diesen Tagen.
  let blitz = 0; let tagserie = 0; let bingetage = 0;
  const beendet = new Map((favoriten || []).filter((f) => f?.completed).map((f) => [taste.titelSchluessel(titelVon(f)), f]));
  for (const [titel, lauf] of laeufe) {
    const favorit = beendet.get(titel);
    if (!favorit || !lauf.echt || lauf.folgen < 6) continue;
    // Bei nur einer Staffel ist bekannt, wie viele Folgen es sind: fehlen welche, war es nicht komplett.
    const alle = zahl(favorit.finalSeason) === 1 ? zahl(favorit.finalEpisode) : 0;
    if (alle ? lauf.folgen < alle : favorit.completedManually) continue;
    const freitag = (lauf.von + 6) % 7; // 0 = Freitag (Tag 1 war ein Freitag)
    if (lauf.bis === lauf.von) tagserie += 1;
    if (freitag <= 2 && lauf.bis <= lauf.von + 2 - freitag) blitz += 1;
  }
  const heute = tagNummer(new Date());
  for (const [schluessel, folgen] of je) {
    if (!schluessel.startsWith("tag|")) continue;
    if (folgen.size >= 6) bingetage += 1;
    // "Genau zehn" steht erst fest, wenn der Tag vorbei ist.
    if (folgen.size === 10 && Number(schluessel.slice(4)) < heute) geheim.add("punktlandung");
  }
  if (katalog.MEISTERUNGEN.filter((m) => m.gruppe === "Monate").every((m) => mengen.has(m.id))) geheim.add("allesommer");

  const gezaehlte = Object.fromEntries([...WOCHENTAGE, "anbieter", "monatstreue", "partytage", "genres", "uhr", "nacht", "frueh", "morgen", "mittag", "nachmittag", "primetime", "spaet", "filmabende", "premieren", "staffeln", "langserien",
    ...katalog.GENRES.map((g) => `genre-${g}`), ...Array.from({ length: 12 }, (_, i) => `monat${i + 1}`)].map((n) => [n, mengen.get(n)?.size || 0]));
  return {
    geheim,
    werte: {
      folgen: zahl(alles.folgen), stunden: zahl(zahl(alles.sekunden) / 3600), fertig: zahl(alles.abschluesse?.gesamt),
      filme: zahl(alles.abschluesse?.film), serien: zahl(alles.abschluesse?.serie), anime: zahl(alles.abschluesse?.anime),
      welten: zahl(alles.welten), genretreue: zahl(Math.max(0, ...genreSekunden.values()) / 3600),
      binge: zahl(alles.bingeRekord?.folgen), strecke: zahl(alles.strecke?.tage), tage: zahl(alles.tage),
      nochmal: zahl(alles.wiederholungen), zusammen: zahl(zahl(alles.gemeinsam?.sekunden) / 3600),
      ...hoechst, ...gezaehlte, blitz, tagserie, bingetage, marathons, wochen: laengsteReihe(wochen), freunde: zahl(freunde),
      tagstunden: zahl(Math.max(0, ...sekundenAmTag.values()) / 3600),
      vorrat: new Set((favoriten || []).map((f) => taste.titelSchluessel(titelVon(f))).filter(Boolean)).size,
      ...Object.fromEntries(["mitgeschaut", "empfohlen", "nachrichten", "reaktionen", "hey"].map((name) => [name, zahl(zaehler?.[name])]))
    }
  };
}

// --- Auswerten -------------------------------------------------------------------

// Ein Rekord faengt jedes Mal bei null an: "noch 1" waere dort falsch versprochen.
const REKORDE = new Set(["zapper", "tagfolgen", "binge", "tagstunden", "wochenfolgen", "wochenende", "abend", "ueberlaenge", "strecke", "wochen", "monat", "jahrfolgen", "comeback"]);

/** Stufe n beginnt bei 25 * n * (n - 1) Punkten: jede kostet 50 mehr als die davor. */
function level(punkte) {
  const n = Math.floor((1 + Math.sqrt(1 + (4 * punkte) / 25)) / 2);
  const ab = 25 * n * (n - 1);
  return { level: n, punkte, seit: punkte - ab, bis: 50 * n };
}

/**
 * @param {{ werte, geheim }} messung
 * @param bekannt { id: at, _katalog } - was schon erreicht war; null beim allerersten Mal
 * @returns {{ meisterungen, geheime, stand, erreicht, neu, uebernommen, bekannt }}
 */
function auswerten(messung, bekannt, jetzt = Date.now()) {
  const merken = { ...(bekannt || {}) };
  // Ein neuer Katalog bringt Erfolge mit, die laengst verdient sind. Die gibt
  // es still - sonst stuerzen beim ersten Start hundert Meldungen herein.
  const still = zahl(merken._katalog) !== KATALOG;
  merken._katalog = KATALOG;
  const neu = []; let uebernommen = 0; let uebernommenPunkte = 0;
  const geben = (id) => {
    if (merken[id] !== undefined) return;
    merken[id] = still ? 0 : jetzt;
    if (still) { uebernommen += 1; uebernommenPunkte += RAENGE[NACH_ID.get(id).rang].punkte; } else neu.push(NACH_ID.get(id));
  };
  const werte = { ...messung.werte };
  const leiter = (m) => { for (const s of m.stufen) if (zahl(werte[m.id]) >= s.ziel) geben(s.id); };
  const spaet = new Set(["sammler", "vollendet"]);
  MEISTERUNGEN.filter((m) => !spaet.has(m.id)).forEach(leiter);
  for (const g of GEHEIME) if (messung.geheim.has(g.kurz)) geben(g.id);
  // Erst jetzt steht fest, wie viele es sind. Die beiden zaehlen sich selbst nicht mit.
  werte.sammler = ERFOLGE.filter((e) => !spaet.has(e.meisterung) && merken[e.id] !== undefined).length;
  werte.vollendet = MEISTERUNGEN.filter((m) => !spaet.has(m.id) && m.stufen.every((s) => merken[s.id] !== undefined)).length;
  MEISTERUNGEN.filter((m) => spaet.has(m.id)).forEach(leiter);

  const erreicht = ERFOLGE.filter((e) => merken[e.id] !== undefined).map((e) => ({ ...e, at: zahl(merken[e.id]) }));
  const punkte = erreicht.reduce((summe, e) => summe + RAENGE[e.rang].punkte, 0);
  return {
    neu, uebernommen, uebernommenPunkte, erstesMal: !bekannt, bekannt: merken, erreicht,
    stand: { ...level(punkte), erreicht: erreicht.length, gesamt: ERFOLGE.length },
    meisterungen: MEISTERUNGEN.map((m) => {
      const da = m.stufen.filter((s) => merken[s.id] !== undefined);
      const naechste = m.stufen.find((s) => merken[s.id] === undefined);
      const letzte = da.at(-1);
      return { id: m.id, zeichen: m.zeichen, name: m.name, gruppe: m.gruppe, stufe: da.length, stufen: m.stufen.length,
        rang: letzte ? letzte.rang : -1, titel: letzte?.titel || "", at: Math.max(0, ...da.map((s) => zahl(merken[s.id]))),
        // Heute erreichbar, einfach durch Weiterschauen?
        nah: !REKORDE.has(m.id) && !spaet.has(m.id) && (m.gruppe !== "Monate" || m.id === `monat${new Date(jetzt).getMonth() + 1}`),
        wert: zahl(werte[m.id]), von: letzte?.ziel || 0, ziel: naechste?.ziel || 0,
        naechste: naechste ? { titel: naechste.titel, text: m.text(naechste.ziel), rang: naechste.rang } : null,
        text: letzte ? m.text(letzte.ziel) : "",
        alle: m.stufen.map((s) => ({ titel: s.titel, text: m.text(s.ziel), rang: s.rang, da: merken[s.id] !== undefined, at: zahl(merken[s.id]) })) };
    }),
    // Was noch geheim ist, verlaesst den Hauptprozess nicht.
    geheime: GEHEIME.map((g) => (merken[g.id] !== undefined ? { id: g.id, zeichen: g.zeichen, name: g.name, text: g.text, rang: g.rang, da: true, at: zahl(merken[g.id]) }
      : { id: g.id, da: false }))
  };
}

const SCHUB_MAX = 4;

/**
 * Was eingeblendet wird. Nimmt jemand mehrere Stufen einer Meisterung auf
 * einmal, ist das eine Meldung - die hoechste, mit der Zahl der Stufen.
 */
function meldungen(neu) {
  const stapel = new Map();
  for (const e of neu) {
    const key = e.meisterung || e.id;
    const alt = stapel.get(key);
    stapel.set(key, { e: !alt || e.rang >= alt.e.rang ? e : alt.e, stufen: (alt?.stufen || 0) + 1 });
  }
  // Das Beste kommt zuletzt, wie bei einem Feuerwerk.
  const liste = [...stapel.values()].sort((a, b) => a.e.rang - b.e.rang).map(({ e, stufen }) => ({
    id: e.id, zeichen: e.zeichen, name: e.name, text: e.text, rang: e.rang, rangName: e.meisterung ? RAENGE[e.rang].name : "Geheim",
    punkte: neu.filter((x) => (x.meisterung || x.id) === (e.meisterung || e.id)).reduce((s, x) => s + RAENGE[x.rang].punkte, 0), stufen,
    meisterung: MEISTERUNGEN.find((m) => m.id === e.meisterung)?.name || "" }));
  if (liste.length <= SCHUB_MAX) return liste;
  // Kommen etwa die Genres eines ganzen Verlaufs auf einmal an, reicht eine
  // Karte fuer die kleinen - einzeln zeigen sich nur die besten.
  const kleine = liste.slice(0, 1 - SCHUB_MAX);
  const zahlKleine = kleine.reduce((n, m) => n + m.stufen, 0);
  return [{ id: "schub", zeichen: "🎁", name: `${zahlKleine} Erfolge auf einmal`, text: "Alle stehen unter Profile & Freunde → Erfolge.", rang: Math.max(...kleine.map((m) => m.rang)),
    rangName: "", kopf: "Großer Schub", punkte: kleine.reduce((n, m) => n + m.punkte, 0), stufen: 1, meisterung: "" }, ...liste.slice(1 - SCHUB_MAX)];
}

module.exports = { KATALOG, RAENGE, MEISTERUNGEN, GEHEIME, ERFOLGE, NACH_ID, messen, auswerten, meldungen, level };
