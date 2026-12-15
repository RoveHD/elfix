"use strict";

// Die natuerliche Stimme fuer "Hey ELFIX": Piper (neuronale Sprachausgabe,
// MIT) mit der deutschen Stimme "Thorsten" - offline, auf dem Prozessor, die
// Grafikkarte bleibt Hochrechner und KI.
//
// Gemessen am 15.12.2026 (dieser Rechner): einmal laden 0,75 s, danach je Satz
// 0,2 s ("Leiser.") bis 0,9 s (3,6 s Ton). Deshalb laeuft piper.exe als
// Dauerprozess: eine JSON-Zeile je Satz, eine WAV-Datei je Zeile, und auf
// stdout die Zeile mit dem Pfad, sobald die Datei fertig ist.
//
// Nur auf ausdruecklichen Wunsch geladen (Knopf in den Einstellungen), mit
// Groesse und SHA-256 aus den Quellen (GitHub-Release, Hugging Face LFS).
// "Kerstin" (de_DE-kerstin-medium) passt nicht zu diesem Piper: ihre
// Lautschrift enthaelt "aɪ" als ein Zeichen, piper bricht ab.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { dateiLadenWiederholt } = require("./ki-laufzeit");

const STIMME_LAUFZEIT = {
  version: "2023.11.14-2",
  datei: "piper_windows_amd64.zip",
  url: "https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip",
  groesse: 22477236,
  sha256: "f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea"
};

const HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main";
const STIMMEN = {
  "thorsten-high": {
    id: "thorsten-high",
    name: "Thorsten (natürlich)",
    sprache: "de",
    rate: 22050,
    dateien: [
      { datei: "de_DE-thorsten-high.onnx", url: `${HF}/de/de_DE/thorsten/high/de_DE-thorsten-high.onnx`,
        groesse: 113895201, sha256: "9df1c43c61149ef9b39e618e2b861fbe41e1fcea9390b2dac62e8761573ea4f1" },
      { datei: "de_DE-thorsten-high.onnx.json", url: `${HF}/de/de_DE/thorsten/high/de_DE-thorsten-high.onnx.json`,
        groesse: 4875, sha256: "6de734444e4c3f9e33b7ebe2746dbc19b71e85f613e79c65acf623200b99a76a" }
    ]
  }
};
const VORGABE_STIMME = "thorsten-high";
const DOWNLOAD_MB = Math.round((STIMME_LAUFZEIT.groesse + STIMMEN[VORGABE_STIMME].dateien.reduce((s, d) => s + d.groesse, 0)) / 1048576);

// Ein Satz je Zeile: Zeilenumbrueche wuerden ihn teilen, Steuerzeichen
// haben in einer Antwort nichts verloren.
function textFuerPiper(text) {
  return String(text || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
}

/** Pfad im Archiv ohne Ausbruch: nur piper/..., kein "..", kein Laufwerk. */
function archivPfad(name) {
  const teile = String(name || "").replace(/\\/g, "/").split("/").filter(Boolean);
  if (teile[0] !== "piper" || teile.length < 2) return null;
  if (teile.some((teil) => teil === ".." || teil === "." || /[:<>|?*]/.test(teil))) return null;
  return teile.slice(1).join("/");
}

/**
 * optionen:
 *   verzeichnis  Ablage (userData/ki/stimme)
 *   abrufen      fetch
 *   protokoll(text), melden(zustand)
 *   ruheMs       so lange ohne Satz bleibt der Prozess geladen (Vorgabe 10 min)
 */
function erstellen({ verzeichnis, abrufen, protokoll = () => {}, melden = () => {}, ruheMs = 10 * 60000, starten: prozessStarten = spawn }) {
  const laufzeitOrdner = path.join(verzeichnis, `piper-${STIMME_LAUFZEIT.version}`);
  const ausgabe = path.join(verzeichnis, "ausgabe");
  const exe = path.join(laufzeitOrdner, "piper.exe");
  let download = null;
  let fehler = "";
  let prozess = null;
  let ruheUhr = null;
  let reihe = Promise.resolve();

  const laufzeitDa = () => fs.existsSync(exe) && fs.existsSync(path.join(laufzeitOrdner, "espeak-ng-data"));
  const stimmeDa = (id = VORGABE_STIMME) => {
    const stimme = STIMMEN[id];
    if (!stimme) return false;
    return stimme.dateien.every((d) => { try { return fs.statSync(path.join(verzeichnis, d.datei)).size === d.groesse; } catch { return false; } });
  };
  const bereit = (id = VORGABE_STIMME) => laufzeitDa() && stimmeDa(id);

  function zustand() {
    return {
      bereit: bereit(), laufzeit: laufzeitDa(), stimme: stimmeDa(), stimmeName: STIMMEN[VORGABE_STIMME].name,
      downloadMb: DOWNLOAD_MB, fehler,
      download: download ? { teil: download.teil, geladen: download.geladen, gesamt: download.gesamt } : null,
      laeuft: Boolean(prozess)
    };
  }
  const meldeZustand = () => { try { melden(zustand()); } catch { /* Anzeige */ } };

  function auspacken(zip) {
    const { zipEintraege } = require("./sprachmodell");
    const eintraege = zipEintraege(fs.readFileSync(zip));
    const zwischen = `${laufzeitOrdner}.${process.pid}.tmp`;
    fs.rmSync(zwischen, { recursive: true, force: true });
    fs.mkdirSync(zwischen, { recursive: true });
    for (const eintrag of eintraege) {
      const relativ = archivPfad(eintrag.name);
      if (!relativ || eintrag.ordner) continue;
      const ziel = path.join(zwischen, relativ);
      if (!ziel.startsWith(zwischen + path.sep)) continue;
      fs.mkdirSync(path.dirname(ziel), { recursive: true });
      fs.writeFileSync(ziel, eintrag.daten);
    }
    if (!fs.existsSync(path.join(zwischen, "piper.exe"))) throw new Error("Im Archiv fehlt piper.exe");
    fs.rmSync(laufzeitOrdner, { recursive: true, force: true });
    fs.renameSync(zwischen, laufzeitOrdner);
    fs.rmSync(zip, { force: true });
  }

  async function herunterladen(id = VORGABE_STIMME) {
    if (download) return download.versprechen;
    const stimme = STIMMEN[id];
    if (!stimme) throw new Error("Unbekannte Stimme");
    const abbruch = new AbortController();
    download = { teil: "laufzeit", geladen: 0, gesamt: 0, abbruch };
    fehler = "";
    const fortschritt = (geladen, gesamt) => { download.geladen = geladen; download.gesamt = gesamt; meldeZustand(); };
    const lauf = (async () => {
      try {
        if (!laufzeitDa()) {
          const zip = path.join(verzeichnis, STIMME_LAUFZEIT.datei);
          await dateiLadenWiederholt({ url: STIMME_LAUFZEIT.url, ziel: zip, groesse: STIMME_LAUFZEIT.groesse,
            sha256: STIMME_LAUFZEIT.sha256, abrufen, signal: abbruch.signal, fortschritt });
          auspacken(zip);
        }
        download.teil = "stimme";
        for (const datei of stimme.dateien) {
          await dateiLadenWiederholt({ url: datei.url, ziel: path.join(verzeichnis, datei.datei), groesse: datei.groesse,
            sha256: datei.sha256, abrufen, signal: abbruch.signal, fortschritt });
        }
        protokoll(`Stimme geladen: ${stimme.name}`);
        return zustand();
      } catch (e) {
        if (!abbruch.signal.aborted) { fehler = e?.message || String(e); protokoll(`Stimme: Download gescheitert (${fehler})`); }
        throw e;
      } finally {
        download = null;
        meldeZustand();
      }
    })();
    download.versprechen = lauf;
    meldeZustand();
    return lauf;
  }

  function abbrechen() { download?.abbruch.abort(); }

  function beenden(grund = "") {
    clearTimeout(ruheUhr);
    const p = prozess;
    prozess = null;
    if (p) {
      for (const warten of p.warten.splice(0)) warten.fehler(new Error("Stimme beendet"));
      try { p.kind.stdin.end(); } catch { /* weg */ }
      try { p.kind.kill(); } catch { /* weg */ }
      if (grund) protokoll(`Stimme beendet (${grund})`);
      meldeZustand();
    }
  }

  async function loeschen() {
    abbrechen();
    beenden("geloescht");
    for (const datei of STIMMEN[VORGABE_STIMME].dateien) fs.rmSync(path.join(verzeichnis, datei.datei), { force: true });
    fs.rmSync(laufzeitOrdner, { recursive: true, force: true });
    fs.rmSync(ausgabe, { recursive: true, force: true });
    meldeZustand();
  }

  function prozessHolen(stimme, tempo) {
    // Das Tempo steht in der Startzeile (length_scale): ein anderes Tempo
    // startet neu (0,75 s, kommt nur nach einer Einstellungsaenderung vor).
    if (prozess && prozess.stimme === stimme.id && prozess.tempo === tempo) return prozess;
    beenden();
    fs.mkdirSync(ausgabe, { recursive: true });
    const modell = path.join(verzeichnis, stimme.dateien[0].datei);
    const kind = prozessStarten(exe, ["-m", modell, "--json-input", "-d", ausgabe, "-q",
      "--length_scale", (1 / tempo).toFixed(3), "--sentence_silence", "0.12"],
    { cwd: laufzeitOrdner, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const eintrag = { kind, stimme: stimme.id, tempo, warten: [], puffer: "", fehlertext: "" };
    kind.stdout.setEncoding("utf8");
    kind.stdout.on("data", (teil) => {
      eintrag.puffer += teil;
      let ende;
      while ((ende = eintrag.puffer.indexOf("\n")) >= 0) {
        const zeile = eintrag.puffer.slice(0, ende).trim();
        eintrag.puffer = eintrag.puffer.slice(ende + 1);
        if (zeile) eintrag.warten.shift()?.fertig(zeile);
      }
    });
    kind.stderr.setEncoding("utf8");
    kind.stderr.on("data", (teil) => { eintrag.fehlertext = (eintrag.fehlertext + teil).slice(-400); });
    const weg = () => {
      if (prozess === eintrag) prozess = null;
      for (const warten of eintrag.warten.splice(0)) warten.fehler(new Error(eintrag.fehlertext.trim() || "piper wurde beendet"));
    };
    kind.on("exit", weg);
    kind.on("error", (e) => { eintrag.fehlertext = e?.message || String(e); weg(); });
    prozess = eintrag;
    meldeZustand();
    return eintrag;
  }

  function ruheplanen() {
    clearTimeout(ruheUhr);
    ruheUhr = setTimeout(() => beenden("ruhe"), ruheMs);
    ruheUhr.unref?.();
  }

  /** Einen Satz sprechen lassen -> Promise<Buffer> (WAV). */
  function sprechen(text, { tempo = 1.1, stimme: id = VORGABE_STIMME, frist = 15000 } = {}) {
    const satz = textFuerPiper(text);
    const stimme = STIMMEN[id];
    if (!satz) return Promise.reject(new Error("kein Text"));
    if (!stimme || !bereit(id)) return Promise.reject(new Error("Stimme nicht geladen"));
    const t = Math.max(0.7, Math.min(1.6, Number(tempo) || 1.1));
    // Ein Satz nach dem anderen: piper antwortet in der Reihenfolge der Zeilen.
    const lauf = reihe.then(() => new Promise((fertig, fehlschlag) => {
      const p = prozessHolen(stimme, t);
      const ziel = path.join(ausgabe, `${crypto.randomBytes(6).toString("hex")}.wav`);
      const uhr = setTimeout(() => { beenden("zeitlimit"); fehlschlag(new Error("Stimme: Zeitlimit")); }, frist);
      p.warten.push({
        fertig: () => {
          clearTimeout(uhr);
          try {
            const wav = fs.readFileSync(ziel);
            fs.rmSync(ziel, { force: true });
            ruheplanen();
            fertig(wav);
          } catch (e) { fehlschlag(e); }
        },
        fehler: (e) => { clearTimeout(uhr); fs.rmSync(ziel, { force: true }); fehlschlag(e); }
      });
      try {
        p.kind.stdin.write(`${JSON.stringify({ text: satz, output_file: ziel })}\n`);
      } catch (e) { clearTimeout(uhr); p.warten.pop(); fehlschlag(e); }
    }));
    reihe = lauf.catch(() => {});
    return lauf;
  }

  /** Vorab laden (z. B. beim Weckwort), damit der erste Satz nicht wartet. */
  function vorwaermen({ tempo = 1.1 } = {}) {
    if (!bereit()) return;
    try { prozessHolen(STIMMEN[VORGABE_STIMME], Math.max(0.7, Math.min(1.6, Number(tempo) || 1.1))); ruheplanen(); } catch { /* egal */ }
  }

  return { zustand, herunterladen, abbrechen, loeschen, sprechen, vorwaermen, beenden, bereit };
}

module.exports = { erstellen, STIMMEN, STIMME_LAUFZEIT, VORGABE_STIMME, textFuerPiper, archivPfad };
