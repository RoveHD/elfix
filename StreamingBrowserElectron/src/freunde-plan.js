"use strict";

/*
 * Verabreden und gemeinsam aussuchen (2.1.2027).
 *
 * Beides laeuft ueber die verschluesselte Post zwischen Freunden und braucht
 * deshalb keinen eigenen Speicher: wie ein Termin steht und wer was gewischt hat,
 * folgt allein aus dem Verlauf. Darum stimmt es auf allen Geraeten eines Profils
 * ueberein, und wer gerade offline ist, bekommt es spaeter.
 *
 *   termin         "Freitag 20 Uhr, Bleach Folge 12?" - mit dem Raum dafuer
 *   terminantwort  Ja oder Nein dazu; auch die Absage eines zugesagten Termins
 *   wischen        Karten fuer "Was schauen wir?"; alle Runden zusammen sind ein Stapel
 *   wischwahl      was jemand in der Runde bisher gewaehlt hat, als Nummern
 *
 * Hier wird nur gerechnet. Geschickt wird in freunde-app.js, geoeffnet in main.js
 * und auf dem Handy in freunde-bruecke.js.
 */

const crypto = require("crypto");
const folgenadresse = require("../shared/folgenadresse");

const BALD_MS = 15 * 60 * 1000;
// So lange nach dem verabredeten Zeitpunkt geht es noch von selbst los.
const START_MS = 10 * 60 * 1000;
const VORBEI_MS = 3 * 60 * 60 * 1000;
const WEIT_MS = 90 * 24 * 60 * 60 * 1000;
const WISCHEN_MIN = 4;
const WISCHEN_MAX = 30;
// So viele Runden bleiben je Freund liegen - sonst waere bald der ganze Verlauf Wischkarten.
const WISCHEN_RUNDEN = 20;
// Liegen nur noch so viele Karten da, kommen die naechsten.
const NACHSCHUB_AB = 8;
// Ein Titel kommt fruehestens nach so vielen Runden wieder.
const WIEDER = 3;
// Der Stapel fuer die Oberflaeche: mehr braucht niemand auf einmal.
const BLICK_OFFEN = 40;
const BLICK_TREFFER = 30;

// Was im Chat keine eigene Zeile bekommt: es aendert nur eine Karte, die schon dasteht.
const STILL = new Set(["terminantwort", "wischwahl"]);
/** Nichts, was als neue Nachricht zaehlt: auch der Nachschub beim Wischen nicht. */
const stumm = (n) => STILL.has(n.art) || (n.art === "wischen" && n.weiter === true);

/** Der Raum fuer zwei: "Elias-David-0720cd43f6e3". */
function neuerRaum(ich, freund) {
  const teil = (name) => (String(name || "").normalize("NFC").match(/[\p{L}\p{N}]+/u)?.[0] || "").slice(0, 12);
  return [teil(ich) || "ELFIX", teil(freund), crypto.randomBytes(6).toString("hex")].filter(Boolean).join("-");
}

/**
 * Die Adresse genau dieser Folge. Aus Staffel und Folge laesst sie sich nur auf
 * den Serienplattformen bilden; alles andere bleibt, wie es ist.
 */
function folgeAdresse(adresse, staffel, folge) {
  const gelesen = folgenadresse.lesen(adresse);
  if (!gelesen || gelesen.filme || !(Number(folge) > 0)) return String(adresse || "");
  return `${new URL(adresse).origin}/${gelesen.art}/${gelesen.slug}/staffel-${Number(staffel) || 1}/episode-${Number(folge)}`;
}

/** Zusammen anfangen: eine Serie ohne genannte Folge beginnt vorn. */
function startAdresse(adresse) {
  const gelesen = folgenadresse.lesen(adresse);
  return gelesen && !gelesen.filme && !gelesen.folge ? folgeAdresse(adresse, gelesen.staffel || 1, 1) : String(adresse || "");
}

/** Staffel und Folge, wie sie in der Adresse stehen. */
function folgeAus(adresse) {
  const gelesen = folgenadresse.lesen(adresse);
  return { staffel: gelesen?.staffel || 0, folge: gelesen?.folge || 0 };
}

// --- Termine --------------------------------------------------------------------

/** offen | steht | jetzt | vorbei | abgesagt */
function lage(t, jetzt) {
  if (t.ich === false || t.er === false) return "abgesagt";
  if (jetzt > t.wann + VORBEI_MS) return "vorbei";
  if (t.ich !== true || t.er !== true) return "offen";
  return jetzt >= t.wann ? "jetzt" : "steht";
}

/** Alle Termine eines Verlaufs. `ich` und `er`: true zugesagt, false abgesagt, null noch nichts. */
function termine(verlauf, jetzt = Date.now()) {
  const alle = new Map();
  for (const n of verlauf || []) {
    // Wer vorschlaegt, hat damit schon zugesagt.
    if (n.art === "termin" && !alle.has(n.id)) alle.set(n.id, { ...n, ich: n.eigen ? true : null, er: n.eigen ? null : true });
    else if (n.art === "terminantwort" && alle.has(n.zu)) alle.get(n.zu)[n.eigen ? "ich" : "er"] = n.ja;
  }
  return [...alle.values()].map((t) => ({ ...t, stand: lage(t, jetzt) }));
}

/** Was jetzt zu sagen ist: "bald", "jetzt" oder nichts. @param schon was dazu zuletzt gesagt wurde */
function anstehend(t, schon, jetzt = Date.now()) {
  if (t.stand === "jetzt") return schon !== "jetzt" && jetzt - t.wann < START_MS ? "jetzt" : "";
  return t.stand === "steht" && !schon && t.wann - jetzt <= BALD_MS ? "bald" : "";
}

// --- Was schauen wir? --------------------------------------------------------------

/** Alle Runden eines Verlaufs, mit den Nummern, die jeder gewaehlt hat. */
function wischrunden(verlauf) {
  const alle = new Map();
  for (const n of verlauf || []) {
    if (n.art === "wischen" && !alle.has(n.id)) alle.set(n.id, { ...n, ich: { ja: [], nein: [] }, er: { ja: [], nein: [] } });
    else if (n.art === "wischwahl" && alle.has(n.zu)) {
      const runde = alle.get(n.zu);
      const da = (nr) => nr < runde.titel.length;
      runde[n.eigen ? "ich" : "er"] = { ja: n.ja.filter(da), nein: n.nein.filter((nr) => da(nr) && !n.ja.includes(nr)) };
    }
  }
  return [...alle.values()];
}

/**
 * Alle Runden hintereinander: ein Stapel ohne Ende, bei beiden in derselben Reihenfolge.
 * Fuellen beide zugleich nach, kaeme ein Titel doppelt - der zweite bleibt weg.
 * @returns {{ runde, nr, ich, er }[]} `ich` und `er`: true, false oder null fuer noch nicht gewischt
 */
function stapel(runden, schluessel) {
  const namen = runden.map((r) => new Set(r.titel.map((t) => schluessel(t.titel))));
  const wahl = (wer, nr) => (wer.ja.includes(nr) ? true : wer.nein.includes(nr) ? false : null);
  return runden.flatMap((r, i) => r.titel.flatMap((t, nr) => {
    const key = schluessel(t.titel);
    return namen.slice(Math.max(0, i - WIEDER), i).some((da) => da.has(key)) ? [] : [{ ...t, runde: r.id, nr, ich: wahl(r.ich, nr), er: wahl(r.er, nr) }];
  }));
}

/** Was davon zu sehen ist. Wie weit der andere ist, ja; was er mag, erst beim Match. */
function blick(karten) {
  const zeigen = ({ ich: _ich, er: _er, ...t }) => t;
  return { offen: karten.filter((k) => k.ich === null).slice(0, BLICK_OFFEN).map(zeigen),
    treffer: karten.filter((k) => k.ich === true && k.er === true).reverse().slice(0, BLICK_TREFFER).map(zeigen),
    ich: karten.filter((k) => k.ich !== null).length, er: karten.filter((k) => k.er !== null).length };
}

const treffer = (runde) => runde.ich.ja.filter((nr) => runde.er.ja.includes(nr)).sort((a, b) => a - b);

/**
 * Die Vorschlaege einer neuen Runde: zuerst, was zu beiden passt, dann Vorgemerktes
 * und weitere Vorschlaege. Was einer von beiden kennt, hat der Aufrufer schon entfernt.
 * @param quellen Listen in der Reihenfolge ihres Rangs
 */
function mischen(quellen, schluessel, hoechstens = WISCHEN_MAX) {
  const aus = [];
  const da = new Set();
  const offen = quellen.map((liste) => [...(liste || [])]);
  // Reihum: sonst bestuende die Runde nur aus der ersten Quelle.
  while (aus.length < hoechstens && offen.some((liste) => liste.length)) {
    for (const liste of offen) {
      const t = liste.shift();
      const key = t && t.titel && t.url ? schluessel(t.titel) : "";
      if (!key || da.has(key) || aus.length >= hoechstens) continue;
      da.add(key);
      aus.push(t);
    }
  }
  return aus;
}

// --- In Worten ------------------------------------------------------------------------

const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** "heute um 20:00", "Freitag um 20:00", "Fr., 15. Januar um 20:00" */
function wannText(wann, jetzt = Date.now()) {
  const tag = new Date(wann);
  const abstand = Math.round((new Date(wann).setHours(0, 0, 0, 0) - new Date(jetzt).setHours(0, 0, 0, 0)) / 86400000);
  const name = abstand === 0 ? "heute" : abstand === 1 ? "morgen" : abstand > 1 && abstand < 7 ? TAGE[tag.getDay()]
    : `${TAGE[tag.getDay()].slice(0, 2)}., ${tag.getDate()}. ${MONATE[tag.getMonth()]}`;
  return `${name} um ${String(tag.getHours()).padStart(2, "0")}:${String(tag.getMinutes()).padStart(2, "0")}`;
}

const werText = (t) => `${t.titel}${t.folge ? ` S${t.staffel || 1} F${t.folge}` : ""}`;

module.exports = { BALD_MS, START_MS, VORBEI_MS, WEIT_MS, WISCHEN_MIN, WISCHEN_MAX, WISCHEN_RUNDEN, NACHSCHUB_AB, WIEDER, STILL, stumm, neuerRaum, folgeAdresse, startAdresse, folgeAus,
  termine, anstehend, wischrunden, stapel, blick, treffer, mischen, wannText, werText };
