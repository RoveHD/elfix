"use strict";

/*
 * Das rollende Protokoll auf der Platte.
 *
 * --- Warum ---------------------------------------------------------------------
 *
 * Bis 2.0.83 lagen die Diagnosezeilen des Hauptprozesses nur im Speicher: die
 * Media-Diagnose hielt die letzten 300 Zeilen, alles andere ging an eine
 * Konsole, die bei der installierten App niemand sieht. War ELFIX zu, war alles
 * weg. Die "zufaellige Pause" in der Watchparty liess sich deshalb nur mit
 * einem eigenen Mitschnitt-Geraet und adb am Fernseher aufklaeren.
 *
 * --- Wie ------------------------------------------------------------------------
 *
 * Jede Zeile bekommt Zeit und Stufe und geht in protokoll.log. Wird die Datei
 * groesser als `maxBytes`, rueckt sie zu protokoll.1.log auf (und die zu .2 ...);
 * die aelteste faellt weg. Geschrieben wird gesammelt im Hintergrund - ein
 * Protokoll darf die App nie bremsen - und beim Beenden einmal synchron.
 *
 * --- Was nie hineinkommt --------------------------------------------------------
 *
 * Schluessel. Signierte Hosteradressen, Tokens, Geraetegeheimnisse und
 * Nachweise werden vor dem Schreiben gekuerzt (`schwaerzen`). Ein Bericht, den
 * man nicht herumschicken kann, ist nutzlos - und einer, der Schluessel
 * verraet, ist schlimmer als keiner. Titel und Anbieteradressen bleiben stehen:
 * genau die braucht man, um einen Fehler nachzustellen.
 */

const path = require("path");

const STANDARD_MAX_BYTES = 2 * 1024 * 1024;
const STANDARD_DATEIEN = 3;
const MAX_ZEILE = 4000;

// Namen von Parametern und Feldern, deren Wert nie ins Protokoll gehoert.
const GEHEIME_NAMEN = "t|token|access_token|refresh_token|key|apikey|api_key|secret|devicesecret|"
  + "deviceproof|accountproof|konto|password|passwort|auth|authorization|sig|signature|hash|"
  + "session|sid|cookie|s|e|st|expires|md5|rq|node";

const PARAMETER = new RegExp(`([?&](?:${GEHEIME_NAMEN})=)[^&#\\s"'<>]+`, "gi");
const JSON_FELD = new RegExp(`("(?:${GEHEIME_NAMEN})"\\s*:\\s*")[^"]*(")`, "gi");
const ZUWEISUNG = new RegExp(`\\b((?:deviceSecret|deviceProof|accountProof|TMDB_API_TOKEN|token|secret)\\s*[=:]\\s*)[^\\s,;"'}]+`, "gi");
const BEARER = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
// Lange Stuecke ohne Punkt in einem Pfad sind fast immer Schluessel - dieselbe
// Regel wie in streamspur.adresseKuerzen.
const PFADSTUECK = /(\/)([A-Za-z0-9_-]{40,})(?=[/?#\s"']|$)/g;

// Was das Mikrofon hoert, ohne dass ELFIX gemeint war, gehoert niemandem.
// 2.1.26 bis 2.1.28 schrieben den Wortlaut abgelehnter Weckwort-Pruefungen mit -
// eine Woche lang Bruchstuecke privater Gespraeche (gefunden 22.12.2026).
const ABGELEHNT = /(Zweitpruefung (?:abgelehnt|gescheitert[^\n]*?)): Vosk "[^\n]*/g;

/** Schluessel, Tokens, Nachweise und fremde Gespraeche aus einer Zeile entfernen. */
function schwaerzen(text) {
  return String(text ?? "")
    .replace(ABGELEHNT, "$1: <Gespraech, nicht gespeichert>")
    .replace(PARAMETER, "$1<gekürzt>")
    .replace(JSON_FELD, "$1<gekürzt>$2")
    .replace(ZUWEISUNG, "$1<gekürzt>")
    .replace(BEARER, "$1<gekürzt>")
    .replace(PFADSTUECK, "$1<gekürzt>");
}

/** Beliebige Werte so, wie console.log sie zeigen wuerde - nur kuerzer. */
function alsText(teile) {
  return teile.map((teil) => {
    if (typeof teil === "string") return teil;
    if (teil instanceof Error) return teil.stack || `${teil.name}: ${teil.message}`;
    try { return JSON.stringify(teil); } catch (_) { return String(teil); }
  }).join(" ");
}

function zweistellig(zahl) {
  return String(zahl).padStart(2, "0");
}

function zeitstempel(datum) {
  return `${datum.getFullYear()}-${zweistellig(datum.getMonth() + 1)}-${zweistellig(datum.getDate())} `
    + `${zweistellig(datum.getHours())}:${zweistellig(datum.getMinutes())}:${zweistellig(datum.getSeconds())}`
    + `.${String(datum.getMilliseconds()).padStart(3, "0")}`;
}

/**
 * @param optionen {{ verzeichnis: string, fs?: object, maxBytes?: number,
 *                    dateien?: number, jetzt?: () => Date }}
 */
function erstellen(optionen = {}) {
  const fs = optionen.fs || require("fs");
  const verzeichnis = optionen.verzeichnis;
  const maxBytes = Number(optionen.maxBytes) > 0 ? Number(optionen.maxBytes) : STANDARD_MAX_BYTES;
  const dateien = Number(optionen.dateien) >= 1 ? Math.floor(Number(optionen.dateien)) : STANDARD_DATEIEN;
  const jetzt = optionen.jetzt || (() => new Date());
  const datei = (nummer) => path.join(verzeichnis, nummer ? `protokoll.${nummer}.log` : "protokoll.log");

  let wartend = [];
  let groesse = null;
  let schreibtGerade = false;
  let bereit = false;

  function vorbereiten() {
    if (bereit) return true;
    try {
      fs.mkdirSync(verzeichnis, { recursive: true });
      try { groesse = fs.statSync(datei(0)).size; } catch (_) { groesse = 0; }
      bereit = true;
    } catch (_) {
      bereit = false;
    }
    return bereit;
  }

  function rotieren() {
    // Von hinten nach vorn: die aelteste faellt weg, jede andere rueckt auf.
    for (let nummer = dateien - 1; nummer >= 1; nummer -= 1) {
      const quelle = datei(nummer - 1);
      const ziel = datei(nummer);
      try { fs.rmSync(ziel, { force: true }); } catch (_) {}
      try { if (fs.existsSync(quelle)) fs.renameSync(quelle, ziel); } catch (_) {}
    }
    if (dateien === 1) {
      try { fs.rmSync(datei(0), { force: true }); } catch (_) {}
    }
    groesse = 0;
  }

  function abschnittSchreiben(text) {
    if (!text || !vorbereiten()) return;
    const bytes = Buffer.byteLength(text, "utf8");
    if (groesse + bytes > maxBytes && groesse > 0) rotieren();
    try {
      fs.appendFileSync(datei(0), text, "utf8");
      groesse += bytes;
    } catch (_) {
      // Ein volles oder gesperrtes Laufwerk darf die App nicht anhalten.
    }
  }

  function leeren() {
    if (schreibtGerade || !wartend.length) return;
    schreibtGerade = true;
    const stapel = wartend;
    wartend = [];
    // Zeilenweise, damit die Rotation auch mitten in einem grossen Stapel greift.
    let abschnitt = "";
    for (const zeile of stapel) {
      if (abschnitt && Buffer.byteLength(abschnitt + zeile, "utf8") > maxBytes / 4) {
        abschnittSchreiben(abschnitt);
        abschnitt = "";
      }
      abschnitt += zeile;
    }
    abschnittSchreiben(abschnitt);
    schreibtGerade = false;
  }

  let zeitgeber = null;
  function spaeterLeeren() {
    if (zeitgeber) return;
    zeitgeber = setTimeout(() => {
      zeitgeber = null;
      leeren();
    }, 250);
    zeitgeber.unref?.();
  }

  function schreiben(stufe, ...teile) {
    let text = schwaerzen(alsText(teile));
    if (text.length > MAX_ZEILE) text = `${text.slice(0, MAX_ZEILE)} …[${text.length - MAX_ZEILE} Zeichen gekürzt]`;
    wartend.push(`${zeitstempel(jetzt())} ${String(stufe || "info").toUpperCase().padEnd(5)} ${text}\n`);
    if (wartend.length > 2000) leeren();
    else spaeterLeeren();
  }

  /** Schon geschriebene Dateien nach den heutigen Regeln schwaerzen. */
  function altlastenSchwaerzen() {
    let geaendert = 0;
    for (let nummer = 0; nummer < dateien; nummer += 1) {
      const ziel = datei(nummer);
      try {
        const alt = fs.readFileSync(ziel, "utf8");
        const neu = alt.replace(ABGELEHNT, "$1: <Gespraech, nicht gespeichert>");
        if (neu === alt) continue;
        fs.writeFileSync(`${ziel}.neu`, neu, "utf8");
        fs.renameSync(`${ziel}.neu`, ziel);
        geaendert += 1;
      } catch (_) { /* fehlt oder gesperrt: beim naechsten Start */ }
    }
    if (geaendert) { groesse = null; bereit = false; }
    return geaendert;
  }

  /** Alles, was noch im Speicher wartet, jetzt auf die Platte. */
  function sofort() {
    if (zeitgeber) { clearTimeout(zeitgeber); zeitgeber = null; }
    leeren();
  }

  /** Der ganze Inhalt, aelteste Zeile zuerst. */
  function lesen() {
    sofort();
    const teile = [];
    for (let nummer = dateien - 1; nummer >= 0; nummer -= 1) {
      try { teile.push(fs.readFileSync(datei(nummer), "utf8")); } catch (_) {}
    }
    return teile.join("");
  }

  return { schreiben, altlastenSchwaerzen, sofort, lesen, datei: datei(0), verzeichnis };
}

/**
 * Leitet console.log/info/warn/error zusaetzlich ins Protokoll. Die Konsole
 * selbst bleibt, wie sie war - wer ELFIX aus dem Terminal startet, sieht alles
 * wie bisher.
 */
function konsoleMitschreiben(protokoll, konsole = console) {
  for (const [methode, stufe] of [["log", "info"], ["info", "info"], ["warn", "warn"], ["error", "error"]]) {
    const original = konsole[methode].bind(konsole);
    konsole[methode] = (...teile) => {
      try { protokoll.schreiben(stufe, ...teile); } catch (_) {}
      original(...teile);
    };
  }
}

module.exports = { erstellen, konsoleMitschreiben, schwaerzen };
