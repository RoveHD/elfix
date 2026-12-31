"use strict";

/*
 * PIN, Kinderprofil und Zeitlimit - nur die Regeln (30.12.2026).
 *
 * Das ist ein Schutz fuer die Familie, keine Verschluesselung: wer die Dateien
 * im Datenordner aendern kann, kommt daran vorbei. So steht es auch in der App.
 */

const crypto = require("crypto");
const taste = require("./taste");

const FSK = [0, 6, 12, 16];
const PIN = /^\d{4,8}$/;
const SCRYPT = { N: 16384, r: 8, p: 1 };
// "Nur bis 20 Uhr" gilt bis zum Morgen.
const MORGEN = 5 * 60;
const FEHLVERSUCHE = 5;

function pinHash(pin, salt) { return crypto.scryptSync(String(pin), salt, 32, SCRYPT).toString("base64url"); }

function pinErzeugen(pin) {
  if (!PIN.test(String(pin || ""))) throw new Error("Die PIN braucht 4 bis 8 Ziffern.");
  const salt = crypto.randomBytes(12).toString("base64url");
  return { salt, hash: pinHash(pin, salt) };
}

function pinPasst(satz, pin) {
  if (!satz || !PIN.test(String(pin || ""))) return false;
  const soll = Buffer.from(satz.hash);
  const ist = Buffer.from(pinHash(pin, satz.salt));
  return soll.length === ist.length && crypto.timingSafeEqual(soll, ist);
}

function pinSaeubern(roh) {
  return /^[\w-]{16}$/.test(String(roh?.salt || "")) && /^[\w-]{43}$/.test(String(roh?.hash || "")) ? { salt: roh.salt, hash: roh.hash } : null;
}

/** Nach fuenf falschen: 30 Sekunden warten, danach jedes Mal doppelt so lang (hoechstens eine Stunde). */
function nachFehler(stand, jetzt) {
  const n = (Number(stand?.n) || 0) + 1;
  return { n, bis: n >= FEHLVERSUCHE ? jetzt + Math.min(30000 * 2 ** (n - FEHLVERSUCHE), 3600000) : 0 };
}

function kindSaeubern(roh) { return FSK.includes(roh?.fsk) ? { fsk: roh.fsk } : null; }

function limitSaeubern(roh) {
  const minuten = Math.floor(Number(roh?.minuten));
  const bis = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(roh?.bis || "")) ? roh.bis : "";
  const gut = minuten >= 15 && minuten <= 1440 ? minuten : 0;
  return gut || bis ? { minuten: gut, bis } : null;
}

const geschuetzt = (profil) => Boolean(profil?.kind || profil?.limit);

/**
 * Wessen PIN fuer den Wechsel in dieses Profil noetig ist.
 *
 * Ein eigenes Schloss geht immer vor. Ohne eines braucht ein freies Profil die
 * PIN des Hauptprofils, sobald es ein Kinder- oder Zeitlimitprofil gibt - sonst
 * waere der Schutz mit einem Klick auf den Nachbarn vorbei. Wer schon in einem
 * freien Profil sitzt, wechselt ohne.
 *
 * @param von das offene Profil - oder null, wenn noch keins freigegeben ist
 */
function wechselPin(alle, ziel, von) {
  if (von && ziel.id === von.id) return null;
  if (ziel.pin) return ziel;
  const haupt = alle.find((p) => p.id === "haupt");
  if (!haupt?.pin || geschuetzt(ziel) || (von && !geschuetzt(von))) return null;
  return alle.some(geschuetzt) ? haupt : null;
}

/** Wessen PIN noetig ist, um Profile zu aendern: aus einem geschuetzten heraus die des Hauptprofils. */
function aenderPin(alle, von) {
  const haupt = alle.find((p) => p.id === "haupt");
  return geschuetzt(von) && haupt?.pin ? haupt : null;
}

// --- Kinderprofil -----------------------------------------------------------------

const FUER_KINDER = /^(?:familie|kinder)/i;
const NICHT_FUER_KINDER = /horror|thriller|krimi|crime|erot|ecchi|harem|gewalt/i;

/**
 * Die Altersfreigabe einer Anbieterseite - oder null, wenn ihr nicht zu trauen ist.
 *
 * AniWorld und s.to schreiben "FSK 0" auch dann, wenn sie keine Angabe haben:
 * "23 Morde" und reihenweise Ecchi-Serien stehen dort mit 0. Eine Null zaehlt
 * deshalb nur, wenn auch die Genres nach Kindern oder Familie klingen.
 */
function fskAusSeite(seite) {
  const fsk = seite?.meta?.fsk;
  if (!Number.isInteger(fsk)) return null;
  if (fsk > 0) return fsk;
  const genres = (seite.genres || []).map((g) => String(g?.label || g?.key || g || ""));
  return genres.some((g) => FUER_KINDER.test(g)) && !genres.some((g) => NICHT_FUER_KINDER.test(g)) ? 0 : null;
}

/** Darf dieser Titel laufen? Ohne Angabe: nein. */
function fskErlaubt(kind, fsk) {
  if (!kind) return true;
  return Number.isInteger(fsk) && fsk <= kind.fsk;
}

// --- Zeitlimit ----------------------------------------------------------------------

function minuteDesTages(zeit) { return zeit.getHours() * 60 + zeit.getMinutes(); }

/** Sekunden, die heute gelaufen sind - auf allen eigenen Geraeten, YouTube eingeschlossen. */
function heuteGesehen(sitzungen, jetzt = new Date()) {
  const beginn = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()).getTime();
  let summe = 0;
  for (const s of sitzungen || []) {
    const von = Date.parse(s?.begonnenAm || "");
    const bis = Date.parse(s?.beendetAm || "") || von;
    const sekunden = Number(s?.sekunden) || 0;
    if (!(bis >= beginn) || von > jetzt.getTime()) continue;
    // Ueber Mitternacht: nur, was nach Mitternacht lag.
    summe += von >= beginn ? sekunden : Math.min(sekunden, (bis - beginn) / 1000);
  }
  return Math.round(summe);
}

/**
 * @param zugabe zusaetzliche Minuten, die heute jemand freigegeben hat
 * @returns {{ frei: boolean, rest: number|null, grund: string }} rest in Minuten
 */
function zeitStand(limit, gesehenSekunden, jetzt = new Date(), zugabe = 0) {
  if (!limit) return { frei: true, rest: null, grund: "" };
  const reste = [];
  if (limit.minuten) reste.push([limit.minuten + zugabe - Math.floor(gesehenSekunden / 60), "Für heute ist deine Zeit um."]);
  if (limit.bis) {
    const [h, m] = limit.bis.split(":").map(Number);
    const ende = h * 60 + m;
    const nun = minuteDesTages(jetzt);
    const morgen = Math.min(MORGEN, ende);
    reste.push([(nun < morgen ? 0 : ende + zugabe - nun), `Ab ${limit.bis} Uhr ist Schluss.`]);
  }
  const [rest, grund] = reste.reduce((a, b) => (b[0] < a[0] ? b : a));
  return rest > 0 ? { frei: true, rest, grund: "" } : { frei: false, rest: 0, grund };
}

/** Wie viele Minuten das Limit schon ueberschritten ist, samt bisheriger Zugabe. */
function zeitUeberzogen(limit, gesehenSekunden, jetzt = new Date(), zugabe = 0) {
  const gesehen = limit.minuten ? Math.floor(gesehenSekunden / 60) - limit.minuten - zugabe : 0;
  const [h, m] = (limit.bis || "24:00").split(":").map(Number);
  return Math.max(0, gesehen, minuteDesTages(jetzt) - h * 60 - m - zugabe);
}

// --- Verstecktes und Notizen -----------------------------------------------------------

/** @returns {{key, titel}[]} */
function verstecktSaeubern(roh, text) {
  const da = new Set();
  return (Array.isArray(roh) ? roh : []).flatMap((e) => {
    const titel = text(e?.titel, 80);
    const key = taste.titelSchluessel(titel).slice(0, 80);
    if (!key || da.has(key)) return [];
    da.add(key);
    return [{ key, titel }];
  }).slice(-150);
}

function notizenSaeubern(roh, text) {
  const gut = {};
  for (const [id, e] of Object.entries(roh && typeof roh === "object" ? roh : {}).slice(0, 200)) {
    if (!/^[\w-]{4,64}$/.test(id)) continue;
    const satz = { ...(text(e?.spitz, 30) ? { spitz: text(e.spitz, 30) } : {}), ...(e?.favorit === true ? { favorit: true } : {}), ...(e?.melden === true ? { melden: true } : {}),
      ...(/^[\p{L}\p{N}_-]{4,64}$/u.test(String(e?.raum || "")) ? { raum: e.raum } : {}) };
    if (Object.keys(satz).length) gut[id] = satz;
  }
  return gut;
}

module.exports = { FSK, pinErzeugen, pinPasst, pinSaeubern, nachFehler, kindSaeubern, limitSaeubern, geschuetzt, wechselPin, aenderPin,
  fskErlaubt, fskAusSeite, heuteGesehen, zeitStand, zeitUeberzogen, verstecktSaeubern, notizenSaeubern };
