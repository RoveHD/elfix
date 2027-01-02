"use strict";

/*
 * Post zwischen Freunden: Nachrichten, Empfehlungen, Reaktionen auf Folgen -
 * und die Vergleichskarte (freunde-karte.js).
 *
 * Verschlossen wird sie hier und geoeffnet erst beim Freund. Das Schluesselpaar
 * folgt aus dem Profilschluessel und ist deshalb auf allen Geraeten eines Profils
 * dasselbe; den oeffentlichen Teil reicht das Relay weiter. Das Relay sieht nur,
 * wer wem wann etwas schickt. Wer das Relay betreibt, koennte falsche Schluessel
 * unterschieben - gegen den eigenen Betreiber schuetzt das hier also nicht.
 *
 * Was ankommt, wird behandelt wie jeder fremde Text: gekuerzt, gesaeubert, nur
 * bekannte Felder.
 */

const crypto = require("crypto");
const schluesselModul = require("./geraete-schluessel");
const { istFreundeRaum } = require("../shared/raumname");
const plan = require("./freunde-plan");

const PRIVAT_KOPF = Buffer.from("302e020100300506032b656e04220420", "hex");
const OEFFENTLICH_KOPF = Buffer.from("302a300506032b656e032100", "hex");
const IV = 12;
const SIEGEL = 16;
const TEXT_MAX = 1000;
const KOMMENTAR_MAX = 300;
const JE_FREUND = 300;
const ZEICHEN = ["❤️", "😂", "😮", "😢", "🔥", "👏", "🤯", "👎"];

/** Das Schluesselpaar eines Profils. */
function paar(profilKey) {
  const roh = schluesselModul.teilschluessel(profilKey, "freunde-post", 32);
  if (!roh) return null;
  const privat = crypto.createPrivateKey({ key: Buffer.concat([PRIVAT_KOPF, roh]), format: "der", type: "pkcs8" });
  const pub = crypto.createPublicKey(privat).export({ format: "der", type: "spki" }).subarray(-32).toString("base64url");
  return { privat, pub };
}

function gemeinsam(eigenes, pubFreund) {
  const roh = Buffer.from(String(pubFreund || ""), "base64url");
  if (roh.length !== 32) throw new Error("Der Schlüssel dieses Freundes fehlt noch.");
  const geheim = crypto.diffieHellman({ privateKey: eigenes.privat,
    publicKey: crypto.createPublicKey({ key: Buffer.concat([OEFFENTLICH_KOPF, roh]), format: "der", type: "spki" }) });
  return Buffer.from(crypto.hkdfSync("sha256", geheim, [eigenes.pub, pubFreund].sort().join("|"), "elfix-freunde-post-1", 32));
}

function verschliessen(eigenes, pubFreund, inhalt) {
  const iv = crypto.randomBytes(IV);
  const chiffre = crypto.createCipheriv("aes-256-gcm", gemeinsam(eigenes, pubFreund), iv);
  // Der Absender gehoert dazu: sonst liesse sich eine Nachricht an ihn
  // zurueckschicken, als haette der andere sie geschrieben.
  chiffre.setAAD(Buffer.from(eigenes.pub));
  const geheim = Buffer.concat([chiffre.update(JSON.stringify(inhalt), "utf8"), chiffre.final()]);
  return Buffer.concat([iv, chiffre.getAuthTag(), geheim]).toString("base64url");
}

/** @param {boolean} eigen selbst geschickt (von einem anderen eigenen Geraet) */
function oeffnen(eigenes, pubFreund, blob, eigen = false) {
  try {
    const roh = Buffer.from(String(blob || ""), "base64url");
    const chiffre = crypto.createDecipheriv("aes-256-gcm", gemeinsam(eigenes, pubFreund), roh.subarray(0, IV));
    chiffre.setAAD(Buffer.from(eigen ? eigenes.pub : pubFreund));
    chiffre.setAuthTag(roh.subarray(IV, IV + SIEGEL));
    return JSON.parse(Buffer.concat([chiffre.update(roh.subarray(IV + SIEGEL)), chiffre.final()]).toString("utf8"));
  } catch {
    return null;
  }
}

// --- Inhalt ------------------------------------------------------------------

function text(wert, laenge) {
  return [...String(wert ?? "").normalize("NFC").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim()]
    .slice(0, laenge).join("");
}

function zahl(wert, hoechstens) {
  const n = Math.floor(Number(wert));
  return Number.isFinite(n) && n > 0 ? Math.min(n, hoechstens) : 0;
}

function adresse(wert) {
  try {
    const url = new URL(String(wert || ""));
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password && url.href.length <= 600 ? url.href : "";
  } catch {
    return "";
  }
}

const nummern = (liste) => [...new Set((Array.isArray(liste) ? liste : []).filter((n) => Number.isInteger(n) && n >= 0 && n < plan.WISCHEN_MAX))];
const kennung = (wert) => (/^[0-9a-f]{16}$/.test(String(wert || "")) ? wert : "");

/** Ein Titel samt Adresse - oder null, wenn eines davon fehlt. */
function werk(roh) {
  const titel = text(roh?.titel, 160);
  const url = adresse(roh?.url);
  return titel && url ? { titel, url, anbieter: text(roh.anbieter, 60), bild: adresse(roh.bild), typ: text(roh.typ, 20) } : null;
}

/** Eine Nachricht in Form bringen - vor dem Schicken und nach dem Oeffnen. Null, wenn nichts Brauchbares drinsteht. */
function inhaltSaeubern(roh) {
  const id = kennung(roh?.id);
  if (!id) return null;
  if (roh.art === "text") {
    const inhalt = text(roh.text, TEXT_MAX);
    return inhalt ? { id, art: "text", text: inhalt } : null;
  }
  if (roh.art === "empfehlung") {
    const was = werk(roh);
    return was ? { id, art: "empfehlung", ...was, text: text(roh.text, KOMMENTAR_MAX) } : null;
  }
  if (roh.art === "termin") {
    const was = werk(roh);
    const wann = zahl(roh.wann, Number.MAX_SAFE_INTEGER);
    // Der Raum kommt vom anderen: nur die Form, die ELFIX selbst fuer zwei Freunde anlegt.
    return was && wann && istFreundeRaum(roh.raum) ? { id, art: "termin", ...was, staffel: zahl(roh.staffel, 999), folge: zahl(roh.folge, 9999), wann, raum: roh.raum,
      text: text(roh.text, KOMMENTAR_MAX) } : null;
  }
  if (roh.art === "terminantwort") return kennung(roh.zu) ? { id, art: "terminantwort", zu: roh.zu, ja: roh.ja === true } : null;
  if (roh.art === "wischen") {
    const titel = (Array.isArray(roh.titel) ? roh.titel : []).slice(0, plan.WISCHEN_MAX).map((t) => {
      const was = werk(t);
      const info = text(t?.info, 60);
      return was && info ? { ...was, info } : was;
    });
    // Die Wahl nennt Nummern: faellt einer heraus, zaehlten beide verschieden.
    return titel.length && titel.every(Boolean) ? { id, art: "wischen", titel, ...(roh.weiter === true ? { weiter: true } : {}) } : null;
  }
  if (roh.art === "wischwahl") return kennung(roh.zu) ? { id, art: "wischwahl", zu: roh.zu, ja: nummern(roh.ja), nein: nummern(roh.nein) } : null;
  if (roh.art === "reaktion") {
    const key = text(roh.key, 200);
    const titel = text(roh.titel, 160);
    const zeichen = ZEICHEN.includes(roh.zeichen) ? roh.zeichen : "";
    const inhalt = text(roh.text, KOMMENTAR_MAX);
    return key && titel && (zeichen || inhalt) ? { id, art: "reaktion", key, titel, staffel: zahl(roh.staffel, 999), folge: zahl(roh.folge, 9999), zeichen, text: inhalt } : null;
  }
  return null;
}

function nachricht(art, felder) {
  return inhaltSaeubern({ ...felder, art, id: crypto.randomBytes(8).toString("hex") });
}

// --- Das Postfach auf diesem Geraet -------------------------------------------

/** Der Verlauf waechst nicht ewig. Wischkarten zaehlen fuer sich, damit sie kein Gespraech verdraengen. */
function kuerzen(liste) {
  const runden = new Set(liste.filter((e) => e.art === "wischen").slice(-plan.WISCHEN_RUNDEN).map((e) => e.id));
  return liste.filter((e) => (e.art === "wischen" ? runden.has(e.id) : e.art !== "wischwahl" || runden.has(e.zu))).slice(-JE_FREUND);
}

/**
 * Was angekommen ist, je Freund. `nr` ist die Nummer des Relays; an ihr haengt,
 * was beim naechsten Verbinden nachgeholt wird.
 */
class Postfach {
  constructor(roh) {
    this.seit = zahl(roh?.seit, Number.MAX_SAFE_INTEGER);
    this.verlauf = new Map();
    this.gelesen = new Map();
    for (const [freund, liste] of Object.entries(roh?.verlauf || {})) {
      const gut = (Array.isArray(liste) ? liste : []).flatMap((e) => {
        const inhalt = inhaltSaeubern(e);
        return inhalt ? [{ ...inhalt, nr: zahl(e.nr, Number.MAX_SAFE_INTEGER), at: zahl(e.at, Number.MAX_SAFE_INTEGER), eigen: e.eigen === true }] : [];
      });
      if (gut.length) this.verlauf.set(freund, kuerzen(gut));
    }
    for (const [freund, nr] of Object.entries(roh?.gelesen || {})) this.gelesen.set(freund, zahl(nr, Number.MAX_SAFE_INTEGER));
  }

  alsObjekt() {
    return { version: 1, seit: this.seit, verlauf: Object.fromEntries(this.verlauf), gelesen: Object.fromEntries(this.gelesen) };
  }

  /** @returns {object|null} die neue Nachricht - oder null, wenn sie schon da oder unlesbar war */
  annehmen(freund, eintrag, inhalt) {
    this.seit = Math.max(this.seit, eintrag.nr);
    const sauber = inhaltSaeubern(inhalt);
    if (!sauber) return null;
    const liste = this.verlauf.get(freund) || [];
    if (liste.some((e) => e.id === sauber.id && e.eigen === eintrag.eigen)) return null;
    const neu = { ...sauber, nr: eintrag.nr, at: eintrag.at, eigen: eintrag.eigen === true };
    // Jede Wahl nennt alles bisher Gewischte: die vorige ist damit ueberholt.
    const alt = neu.art === "wischwahl" ? liste.findIndex((e) => e.art === "wischwahl" && e.zu === neu.zu && e.eigen === neu.eigen) : -1;
    if (alt >= 0) liste.splice(alt, 1);
    liste.push(neu);
    liste.sort((a, b) => a.nr - b.nr);
    this.verlauf.set(freund, kuerzen(liste));
    // Wer antwortet, hat gelesen.
    if (neu.eigen) this.lesen(freund, neu.nr);
    return neu;
  }

  lesen(freund, bis = this.verlauf.get(freund)?.at(-1)?.nr || 0) {
    if (bis <= (this.gelesen.get(freund) || 0)) return false;
    this.gelesen.set(freund, bis);
    return true;
  }

  ungelesen(freund) {
    const bis = this.gelesen.get(freund) || 0;
    return (this.verlauf.get(freund) || []).filter((e) => !e.eigen && e.nr > bis && !plan.stumm(e)).length;
  }

  vergessen(freund) {
    const war = this.verlauf.delete(freund);
    this.gelesen.delete(freund);
    return war;
  }
}

/**
 * Was die Oberflaeche zeigen darf. Eine Reaktion auf eine Folge, die man noch
 * nicht gesehen hat, verliert Zeichen und Text - schon hier, nicht erst in der
 * Anzeige.
 */
function fuerAnzeige(liste, gesehen) {
  return liste.map((e) => {
    if (e.art !== "reaktion" || e.eigen || gesehen(e.key, e.staffel, e.folge)) return e;
    const { zeichen: _zeichen, text: _text, ...rest } = e;
    return { ...rest, verdeckt: true };
  });
}

module.exports = { ZEICHEN, TEXT_MAX, KOMMENTAR_MAX, paar, gemeinsam, verschliessen, oeffnen, inhaltSaeubern, nachricht, Postfach, fuerAnzeige };
