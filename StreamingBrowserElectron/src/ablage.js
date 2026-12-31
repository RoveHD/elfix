"use strict";

/*
 * Die Nutzerdaten auf der Platte - so, dass ein Absturz sie nicht kostet.
 *
 * --- Warum ---------------------------------------------------------------------
 *
 * Bis 2.0.83 schrieb ELFIX favorites.json, die Einstellungen, die Anbieter, die
 * Watchparty und die Sitzungen direkt ueber die alte Datei. Stuerzte die App
 * oder der Rechner mitten im Schreiben ab, war die Datei abgeschnitten. Beim
 * naechsten Start fing loadFavorites den Lesefehler ab und gab eine leere Liste
 * zurueck - und das naechste Speichern schrieb `[]`. Die ganze Mediathek war
 * weg, ohne dass irgendwo etwas davon stand. Fuer die Caches gab es das sichere
 * Schreiben laengst (cache-schreibarbeiter.atomarSchreiben), fuer das, was nicht
 * nachzuholen ist, nicht.
 *
 * --- Wie ------------------------------------------------------------------------
 *
 * sicherSchreiben: erst in eine Zwischendatei im selben Ordner, die auf die
 * Platte gezwungen wird, dann umbenennen. Das Umbenennen ersetzt die alte Datei
 * in einem Schritt - auf der Platte steht danach entweder die alte oder die
 * neue Fassung, nie eine halbe.
 *
 * jsonLesen: eine Datei, die da ist, sich aber nicht lesen laesst, wird nicht
 * still verworfen. Sie wird zur Seite gelegt (`<name>.defekt-<zeit>`), damit
 * das naechste Speichern sie nicht ueberschreibt und man sie noch retten kann.
 *
 * ausSicherung: der neueste brauchbare Stand aus den Sicherungen, die ELFIX vor
 * jedem Update selbst anlegt (DATA_DIR/sicherungen/*.elfix.json).
 */

const path = require("path");

// Unverwechselbar mit den Zwischendateien des Cache-Schreibers
// (".<name>.<pid>-<thread>-...tmp"), die gleichzeitig im selben Ordner liegen
// koennen. Weggeraeumt werden nur die eigenen.
const ZWISCHEN_MARKE = ".ablage-";

function schlafenSynchron(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  } catch (_) {
    const bis = Date.now() + ms;
    while (Date.now() < bis) { /* warten */ }
  }
}

function zeitstempel(datum = new Date()) {
  const z = (wert) => String(wert).padStart(2, "0");
  return `${datum.getFullYear()}${z(datum.getMonth() + 1)}${z(datum.getDate())}-`
    + `${z(datum.getHours())}${z(datum.getMinutes())}${z(datum.getSeconds())}`;
}

/**
 * Schreibt `text` so nach `datei`, dass dort danach entweder die alte oder die
 * neue Fassung steht. Bei Platzmangel bleibt die alte Fassung unberuehrt.
 */
function sicherSchreiben(datei, text, optionen = {}) {
  const fs = optionen.fs || require("fs");
  const verzeichnis = path.dirname(datei);
  fs.mkdirSync(verzeichnis, { recursive: true });
  const zwischen = path.join(verzeichnis,
    `.${path.basename(datei)}${ZWISCHEN_MARKE}${globalThis.process?.pid || 0}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.tmp`);
  const handle = fs.openSync(zwischen, "w");
  try {
    const inhalt = String(text);
    if (fs.writeSync(handle, inhalt) !== Buffer.byteLength(inhalt)) {
      const fehler = new Error("Nicht genug Speicherplatz fuer die vollstaendige Datei");
      fehler.code = "ENOSPC";
      throw fehler;
    }
    // Ohne fsync kann nach einem Stromausfall eine umbenannte, aber leere
    // Datei stehen - genau der Fall, gegen den das hier gebaut ist.
    try { fs.fsyncSync(handle); }
    catch (fehler) { if (["ENOSPC", "EDQUOT"].includes(fehler?.code)) throw fehler; }
    fs.closeSync(handle);
  } catch (fehler) {
    try { fs.closeSync(handle); } catch (_) {}
    try { fs.rmSync(zwischen, { force: true }); } catch (_) {}
    throw fehler;
  }
  // Unter Windows haelt ein Virenscanner oder der Indexdienst die Zieldatei
  // manchmal einen Augenblick fest. Dann kurz warten und noch einmal.
  for (let versuch = 0; ; versuch += 1) {
    try {
      fs.renameSync(zwischen, datei);
      return;
    } catch (fehler) {
      if (versuch < 6 && ["EPERM", "EBUSY", "EACCES"].includes(fehler?.code)) {
        schlafenSynchron(25 * (versuch + 1));
        continue;
      }
      // Ein direkter Schreibversuch koennte die alte Datei abschneiden,
      // falls gerade auch der Speicherplatz ausgeht. Sie bleibt erhalten.
      try { fs.rmSync(zwischen, { force: true }); } catch (_) {}
      throw fehler;
    }
  }
}

/** Liegengebliebene eigene Zwischendateien eines frueheren Absturzes wegraeumen. */
function zwischenAufraeumen(verzeichnis, optionen = {}) {
  const fs = optionen.fs || require("fs");
  const aelterAlsMs = optionen.aelterAlsMs ?? 60 * 60 * 1000;
  const jetzt = Date.now();
  let weg = 0;
  let namen = [];
  try { namen = fs.readdirSync(verzeichnis); } catch (_) { return 0; }
  for (const name of namen) {
    if (!name.startsWith(".") || !name.includes(ZWISCHEN_MARKE) || !name.endsWith(".tmp")) continue;
    const pfad = path.join(verzeichnis, name);
    try {
      if (jetzt - fs.statSync(pfad).mtimeMs < aelterAlsMs) continue;
      fs.rmSync(pfad, { force: true });
      weg += 1;
    } catch (_) {}
  }
  return weg;
}

/**
 * Liest eine JSON-Datei.
 *
 * @returns {{ zustand: "fehlt" | "ok" | "defekt", daten?: any, beiseite?: string }}
 *   "defekt": die Datei war da, liess sich aber nicht lesen; sie liegt jetzt
 *   unter `beiseite` und die Originalstelle ist frei.
 */
function jsonLesen(datei, optionen = {}) {
  const fs = optionen.fs || require("fs");
  let text;
  try {
    text = fs.readFileSync(datei, "utf8");
  } catch (fehler) {
    if (fehler?.code === "ENOENT") return { zustand: "fehlt" };
    // Gesperrt oder kein Zugriff: die Datei ist vermutlich gesund. Nicht zur
    // Seite legen - nur melden, dass sie gerade nicht lesbar war.
    return { zustand: "defekt", fehler: String(fehler?.message || fehler) };
  }
  try {
    if (!String(text).trim()) throw new Error("leer");
    return { zustand: "ok", daten: JSON.parse(text) };
  } catch (fehler) {
    const beiseite = `${datei}.defekt-${zeitstempel(optionen.jetzt ? optionen.jetzt() : new Date())}`;
    try {
      fs.renameSync(datei, beiseite);
      return { zustand: "defekt", beiseite, fehler: String(fehler?.message || fehler) };
    } catch (_) {
      return { zustand: "defekt", fehler: String(fehler?.message || fehler) };
    }
  }
}

/**
 * Der neueste brauchbare Teil `teil` aus den Sicherungen in `verzeichnis`.
 *
 * @param pruefen      sicherung.pruefen - ob eine Datei eine lesbare Sicherung ist
 * @param brauchbar    (wert) => boolean - ob der Teil etwas taugt (z. B. nicht leer)
 * @returns {{ daten: any, datei: string, erstellt: string } | null}
 */
function ausSicherung(verzeichnis, teil, optionen = {}) {
  const fs = optionen.fs || require("fs");
  const pruefen = optionen.pruefen || (() => ({ ok: true }));
  const brauchbar = optionen.brauchbar || ((wert) => wert !== undefined && wert !== null);
  let namen = [];
  try { namen = fs.readdirSync(verzeichnis); } catch (_) { return null; }
  const kandidaten = namen
    .filter((name) => name.endsWith(".elfix.json"))
    .map((name) => {
      const pfad = path.join(verzeichnis, name);
      try { return { pfad, zeit: fs.statSync(pfad).mtimeMs }; } catch (_) { return null; }
    })
    .filter(Boolean)
    .sort((links, rechts) => rechts.zeit - links.zeit);
  for (const { pfad } of kandidaten) {
    try {
      const daten = JSON.parse(fs.readFileSync(pfad, "utf8"));
      if (!pruefen(daten).ok || !brauchbar(daten?.[teil])) continue;
      return { daten: daten[teil], datei: pfad, erstellt: String(daten.erstellt || "") };
    } catch (_) {
      // Eine unlesbare Sicherung ist kein Grund, die naechste nicht zu fragen.
    }
  }
  return null;
}

/**
 * Lesen mit Rueckfall: die Datei selbst, sonst - nur wenn sie kaputt war - der
 * neueste brauchbare Stand aus den Sicherungen.
 *
 * Eine fehlende Datei ist kein Schaden (erster Start, frisch geleert) und holt
 * nichts aus einer Sicherung: sonst kaeme ein bewusst geleerter Bestand beim
 * naechsten Start zurueck.
 *
 * @returns {{ zustand: "ok" | "fehlt" | "wiederhergestellt" | "verloren",
 *             daten?: any, beiseite?: string, sicherung?: string, erstellt?: string }}
 */
function ladenMitRueckfall(datei, optionen = {}) {
  const gelesen = jsonLesen(datei, optionen);
  if (gelesen.zustand === "ok") return { zustand: "ok", daten: gelesen.daten };
  if (gelesen.zustand === "fehlt") return { zustand: "fehlt" };
  // Gesperrt, aber nicht zur Seite gelegt: dann ist die Datei vermutlich gesund
  // und wird beim naechsten Start wieder gelesen. Nichts ueberschreiben lassen
  // und nichts aus einer Sicherung holen, das spaeter darueberlaege.
  if (!gelesen.beiseite) return { zustand: "verloren", gesperrt: true, fehler: gelesen.fehler };
  const fund = optionen.sicherungen
    ? ausSicherung(optionen.sicherungen, optionen.teil, optionen)
    : null;
  if (fund) {
    return { zustand: "wiederhergestellt", daten: fund.daten, beiseite: gelesen.beiseite,
      sicherung: fund.datei, erstellt: fund.erstellt };
  }
  return { zustand: "verloren", beiseite: gelesen.beiseite, fehler: gelesen.fehler };
}

module.exports = { sicherSchreiben, jsonLesen, ausSicherung, ladenMitRueckfall, zwischenAufraeumen, ZWISCHEN_MARKE };
