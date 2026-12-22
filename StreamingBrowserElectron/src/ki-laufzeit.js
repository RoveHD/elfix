"use strict";

// Die lokale KI hinter "Hey ELFIX": llama.cpp (llama-server) mit einem kleinen
// Sprachmodell, beides erst auf Wunsch geladen.
//
// Warum llama.cpp direkt und nicht Ollama: Ollama ist ein eigener Dienst mit
// Installer, eigenem Autostart und eigener Modellablage - fuer eine App, die
// ein einziges Modell fuer ein paar Sekunden je Satz braucht, ist das zu viel.
// llama-server ist eine einzelne Datei, die ELFIX selbst startet, an 127.0.0.1
// mit einem zufaelligen Schluessel bindet und wieder beendet. Es spricht die
// OpenAI-Schnittstelle, kann die Ausgabe per JSON-Schema auf gueltige
// Tool-Calls festnageln (Grammatik) und haelt den gemeinsamen Anfang des
// Prompts im Cache.
//
// Die Vulkan-Ausgabe statt CUDA: 39 MB statt 235 MB + 426 MB Laufzeit, laeuft
// auf NVIDIA, AMD und Intel, und kann jedes Geraet einzeln waehlen. Der
// CPU-Teil steckt in derselben Ausgabe (ggml-cpu-*.dll, je Prozessorfamilie).
//
// Alles, was hier geladen wird, hat eine feste Groesse und eine feste
// SHA-256-Pruefsumme. Was nicht passt, wird verworfen - nie ausgefuehrt.
const fs = require("fs");
const path = require("path");
const os = require("os");
const net = require("net");
const crypto = require("crypto");
const { spawn, execFile } = require("child_process");

// llama.cpp v1.1.1 = Build b12977 (4.12.2026). Gemessen: listet beide GPUs
// des Entwicklungsrechners (RTX 4070, RTX 3050) und kennt --reasoning off.
const LAUFZEIT = {
  version: "b12977",
  datei: "llama-b12977-bin-win-vulkan-x64.zip",
  url: "https://github.com/ggml-org/llama.cpp/releases/download/b12977/llama-b12977-bin-win-vulkan-x64.zip",
  groesse: 38599391,
  sha256: "7eb25d19b6279242eadcd6bca45a1ffb2660b7de7fe074014ae6e2dc739c511f",
  // Nur diese Dateien werden ausgepackt: der Server und was er laedt.
  behalten: /^(?:llama-server(?:-impl)?\.(?:exe|dll)|llama-common\.dll|llama\.dll|ggml[\w-]*\.dll|libomp\.dll|mtmd\.dll|LICENSE[\w-]*)$/i
};

// Die Modelle. Qwen3.5-4B ist die Vorgabe (Apache 2.0); Qwen3.5-2B ist die
// leichte Alternative fuer schwache Rechner. Beide aus Repositories mit
// gemessener Groesse und LFS-Pruefsumme (Hugging Face API, 14.12.2026).
const MODELLE = {
  "qwen3.5-4b": {
    id: "qwen3.5-4b",
    name: "Qwen 3.5 4B",
    quant: "Q4_K_M",
    datei: "Qwen3.5-4B-Q4_K_M.gguf",
    url: "https://huggingface.co/ggml-org/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf",
    groesse: 3032091584,
    sha256: "217002fa8008ef4fc6d548353a3aebef055a96e6ff8e0e2c0953ef8254a89c14",
    lizenz: "Apache-2.0",
    // Was der Server im Grafikspeicher braucht (Gewichte + Kontext 4096 +
    // Rechenpuffer), gemessen; plus Abstand, damit Upscaling nicht leidet.
    vramMb: 3900
  },
  "qwen3.5-2b": {
    id: "qwen3.5-2b",
    name: "Qwen 3.5 2B",
    quant: "Q4_K_M",
    datei: "Qwen3.5-2B-Q4_K_M.gguf",
    url: "https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf",
    groesse: 1280835840,
    sha256: "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223",
    lizenz: "Apache-2.0",
    vramMb: 2000
  }
};
const VORGABE_MODELL = "qwen3.5-4b";

// Die genaue Befehlserkennung: Qwen3-ASR 0.6B (Apache 2.0) im selben
// llama.cpp. Gemessen am 15.12.2026 an 66 gesprochenen Befehlen (Windows-
// Stimmen, sauber): Wortfehler im Befehl 16 % gegenueber 55 % mit Vosk small,
// 0,16 s je Satz auf einer RTX 3050 (Whisper small: 9,7 %, aber 3,0 s auf
// dem Prozessor). Vosk bleibt der Dauerlauscher fuers Weckwort - das kostet
// fast nichts; nur der Befehl danach geht einmal durch dieses Modell.
const ASR_MODELLE = {
  // Gemessen am 15.12.2026 (Windows-Stimme, Kontext als Satz mit 25 Titeln):
  // 1.7B 2,7 % Wortfehler, 111/116 Titel, 0,24 s (RTX 4070); 0.6B 6,3 %,
  // 106/116, 0,18 s. Vosk zum Vergleich: 55 % Wortfehler.
  "qwen3-asr-1.7b": {
    id: "qwen3-asr-1.7b",
    name: "Qwen3-ASR 1.7B",
    quant: "Q8_0",
    datei: "Qwen3-ASR-1.7B-Q8_0.gguf",
    url: "https://huggingface.co/ggml-org/Qwen3-ASR-1.7B-GGUF/resolve/main/Qwen3-ASR-1.7B-Q8_0.gguf",
    groesse: 2165035232,
    sha256: "cd5f5ce9d7c9c03ff47d54d7f2726e63a39e61e3001640c5d08b6e4d3aed1e6d",
    mmproj: {
      datei: "mmproj-Qwen3-ASR-1.7B-Q8_0.gguf",
      url: "https://huggingface.co/ggml-org/Qwen3-ASR-1.7B-GGUF/resolve/main/mmproj-Qwen3-ASR-1.7B-Q8_0.gguf",
      groesse: 355709376,
      sha256: "24eaf9a96fa94fe36ed0c1de68d44cccdb3f2229ee614e5b1b5bab951bc37883"
    },
    lizenz: "Apache-2.0",
    vramMb: 3000,
    asr: true
  },
  "qwen3-asr-0.6b": {
    id: "qwen3-asr-0.6b",
    name: "Qwen3-ASR 0.6B",
    quant: "Q8_0",
    datei: "Qwen3-ASR-0.6B-Q8_0.gguf",
    url: "https://huggingface.co/ggml-org/Qwen3-ASR-0.6B-GGUF/resolve/main/Qwen3-ASR-0.6B-Q8_0.gguf",
    groesse: 804749536,
    sha256: "05c9e10cecb37f6fc0cac0e786195dba82f12c15021f0b8a09473dbf3b6f090d",
    mmproj: {
      datei: "mmproj-Qwen3-ASR-0.6B-Q8_0.gguf",
      url: "https://huggingface.co/ggml-org/Qwen3-ASR-0.6B-GGUF/resolve/main/mmproj-Qwen3-ASR-0.6B-Q8_0.gguf",
      groesse: 214392544,
      sha256: "3b5e371a03e7d14bc1b5a66f38ff3c5eec3a99b3f96deb72b3814da9adafb16d"
    },
    lizenz: "Apache-2.0",
    vramMb: 1400,
    asr: true
  }
};
const ASR_MODELL = ASR_MODELLE["qwen3-asr-1.7b"];
// So viel Grafikspeicher muss neben dem Modell frei bleiben. Darunter laeuft
// die KI auf dem Prozessor - lieber langsamer antworten als dem Hochrechner
// den Speicher nehmen.
const VRAM_RESERVE_MB = 1200;
// Die Anweisung der KI braucht allein rund 4500 Token (Werkzeuge, Katalog der
// Einstellungen), dazu Lage und Gespraech. Mit 4096 lehnte llama-server jede
// Anfrage ab (E2E, 22.12.2026). Die Erkennung kommt mit 4096 aus.
const KONTEXT = 8192;
const KONTEXT_ASR = 4096;

function mib(bytes) { return Math.round(Number(bytes || 0) / 1048576); }

/** Wie gross ist eine Datei? 0, wenn es sie nicht gibt. */
function groesseVon(datei) {
  try { return fs.statSync(datei).size; } catch { return 0; }
}

/** SHA-256 einer Datei, gestreamt (3 GB passen nicht in den Speicher). */
function pruefsumme(datei, hash = crypto.createHash("sha256")) {
  return new Promise((fertig, fehler) => {
    fs.createReadStream(datei, { highWaterMark: 4 * 1024 * 1024 })
      .on("data", (stueck) => hash.update(stueck))
      .on("error", fehler)
      .on("end", () => fertig(hash));
  });
}

/**
 * Eine Datei laden - fortsetzbar, mit Pruefsumme und Abbruch.
 *
 * Ein abgebrochener Download bleibt als ".part" liegen und wird beim naechsten
 * Mal per Range weitergeladen; der Hash wird dafuer ueber den vorhandenen Teil
 * neu gerechnet. Erst wenn Groesse und SHA-256 stimmen, wird umbenannt.
 */
async function dateiLaden({ url, ziel, groesse, sha256, abrufen, fortschritt = () => {}, signal }) {
  if (groesseVon(ziel) === groesse) return ziel;
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  const teil = `${ziel}.part`;
  let vorhanden = groesseVon(teil);
  if (vorhanden > groesse) { fs.rmSync(teil, { force: true }); vorhanden = 0; }
  const hash = crypto.createHash("sha256");
  if (vorhanden > 0) await pruefsumme(teil, hash);
  if (signal?.aborted) throw abbruchFehler();
  const kopf = vorhanden > 0 ? { range: `bytes=${vorhanden}-` } : {};
  const antwort = await abrufen(url, { headers: kopf, signal });
  if (vorhanden > 0 && antwort.status === 200) {
    // Der Server kann nicht fortsetzen: von vorn.
    fs.rmSync(teil, { force: true });
    return dateiLaden({ url, ziel, groesse, sha256, abrufen, fortschritt, signal });
  }
  if (!(antwort.status === 200 || antwort.status === 206)) {
    throw new Error(`Download fehlgeschlagen (HTTP ${antwort.status})`);
  }
  const datei = fs.openSync(teil, vorhanden > 0 ? "a" : "w");
  let geladen = vorhanden;
  let zuletzt = 0;
  try {
    const leser = antwort.body.getReader();
    for (;;) {
      if (signal?.aborted) { try { await leser.cancel(); } catch { /* egal */ } throw abbruchFehler(); }
      const { done, value } = await leser.read();
      if (done) break;
      const stueck = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      geladen += stueck.length;
      if (geladen > groesse) throw new Error("Download groesser als erwartet");
      hash.update(stueck);
      fs.writeSync(datei, stueck);
      const jetzt = Date.now();
      if (jetzt - zuletzt > 250) { zuletzt = jetzt; fortschritt(geladen, groesse); }
    }
  } finally {
    fs.closeSync(datei);
  }
  fortschritt(geladen, groesse);
  if (geladen !== groesse) throw new Error(`Download unvollstaendig (${mib(geladen)} von ${mib(groesse)} MB)`);
  const summe = hash.digest("hex");
  if (summe !== sha256) {
    fs.rmSync(teil, { force: true });
    throw new Error("Pruefsumme stimmt nicht - Datei verworfen");
  }
  fs.renameSync(teil, ziel);
  return ziel;
}

/**
 * Dasselbe mit Wiederholung: ein abgerissener Download (gemessen: Hugging Face
 * beendet eine 3-GB-Verbindung nach ~1,5 GB mit "terminated") wird bis zu
 * fuenfmal fortgesetzt, nicht neu begonnen. Abbruch und falsche Pruefsumme
 * werden nicht wiederholt.
 */
async function dateiLadenWiederholt(optionen, versuche = 5) {
  for (let versuch = 1; ; versuch += 1) {
    try {
      return await dateiLaden(optionen);
    } catch (fehler) {
      if (fehler?.abgebrochen || /Pruefsumme|groesser/.test(String(fehler?.message)) || versuch >= versuche
        || optionen.signal?.aborted) throw fehler;
      await new Promise((fertig) => setTimeout(fertig, Math.min(8000, 1000 * versuch)));
    }
  }
}

/** Eine WAV-Datei (16 kHz, mono, 16 bit) aus Float-Proben -1..1. */
function wavAus(proben, rate = 16000) {
  const daten = Buffer.alloc(44 + proben.length * 2);
  daten.write("RIFF", 0, "ascii");
  daten.writeUInt32LE(36 + proben.length * 2, 4);
  daten.write("WAVEfmt ", 8, "ascii");
  daten.writeUInt32LE(16, 16);
  daten.writeUInt16LE(1, 20);
  daten.writeUInt16LE(1, 22);
  daten.writeUInt32LE(rate, 24);
  daten.writeUInt32LE(rate * 2, 28);
  daten.writeUInt16LE(2, 32);
  daten.writeUInt16LE(16, 34);
  daten.write("data", 36, "ascii");
  daten.writeUInt32LE(proben.length * 2, 40);
  for (let i = 0; i < proben.length; i += 1) {
    daten.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((proben[i] || 0) * 32767))), 44 + i * 2);
  }
  return daten;
}

function abbruchFehler() {
  return Object.assign(new Error("Download abgebrochen"), { abgebrochen: true });
}

/** Eine freie Portnummer an 127.0.0.1. */
function freierPort() {
  return new Promise((fertig, fehler) => {
    const server = net.createServer();
    server.unref();
    server.on("error", fehler);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => fertig(port));
    });
  });
}

/**
 * "  Vulkan0: NVIDIA GeForce RTX 4070 (12010 MiB, 11242 MiB free)"
 * -> [{ id: "Vulkan0", name, gesamtMb, freiMb }]
 */
function geraeteLesen(text) {
  const liste = [];
  for (const zeile of String(text || "").split(/\r?\n/)) {
    const treffer = /^\s*([A-Za-z]+\d+):\s*(.+?)\s*\((\d+)\s*MiB,\s*(\d+)\s*MiB free\)\s*$/.exec(zeile);
    if (treffer) liste.push({ id: treffer[1], name: treffer[2], gesamtMb: Number(treffer[3]), freiMb: Number(treffer[4]) });
  }
  return liste;
}

/**
 * nvidia-smi: belegter und freier Speicher je Karte, nach Namen.
 *
 * Vulkan meldet unter Windows den Speicher, den *dieser* Prozess noch bekaeme -
 * gemessen 11242 MiB "frei" auf einer RTX 4070, auf der der Hochrechner zur
 * selben Zeit 5,2 GB belegte (nvidia-smi: 6802 MiB frei). Fuer die Frage "nimmt
 * die KI dem Upscaling den Speicher weg?" zaehlt nur die zweite Zahl. Die
 * Reihenfolge ist dabei eine andere (nvidia-smi 0 = RTX 3050, Vulkan0 = RTX
 * 4070) - zugeordnet wird deshalb ueber den Namen.
 */
function nvidiaLesen(text) {
  const liste = [];
  for (const zeile of String(text || "").split(/\r?\n/)) {
    const teile = zeile.split(",").map((wert) => wert.trim());
    if (teile.length < 5 || !/^\d+$/.test(teile[0])) continue;
    liste.push({ index: Number(teile[0]), name: teile[1], belegtMb: Number(teile[2]) || 0,
      freiMb: Number(teile[3]) || 0, auslastung: Number(teile[4]) || 0 });
  }
  return liste;
}

function befehlAusgabe(datei, argumente, frist = 8000) {
  return new Promise((fertig) => {
    execFile(datei, argumente, { timeout: frist, windowsHide: true, maxBuffer: 1024 * 1024 },
      (fehler, stdout, stderr) => fertig({ ok: !fehler, text: `${stdout || ""}\n${stderr || ""}` }));
  });
}

/**
 * Welches Geraet, mit welchen Schichten?
 *
 * wahl: "auto" | "cpu" | "Vulkan0" ...
 * Auto nimmt die Karte mit dem meisten wirklich freien Speicher - auf einem
 * Rechner mit zwei Karten ist das die, auf der gerade nicht hochgerechnet
 * wird. Reicht nirgends der Speicher, laeuft die KI auf dem Prozessor.
 */
function geraetWaehlen(wahl, geraete, bedarfMb, meiden = []) {
  if (wahl === "cpu" || !geraete.length) {
    return { geraet: "cpu", gpu: null, grund: wahl === "cpu" ? "gewaehlt" : "keine-gpu" };
  }
  const passt = (eintrag) => eintrag.freiMb >= bedarfMb + VRAM_RESERVE_MB;
  if (wahl && wahl !== "auto") {
    const gewaehlt = geraete.find((eintrag) => eintrag.id === wahl);
    if (!gewaehlt) return geraetWaehlen("auto", geraete, bedarfMb);
    if (passt(gewaehlt)) return { geraet: gewaehlt.id, gpu: gewaehlt, grund: "gewaehlt" };
    return { geraet: "cpu", gpu: null, grund: "vram-knapp", knapp: gewaehlt };
  }
  // Die Karte des Hochrechners meiden, wenn eine andere reicht. Gemessen am
  // 15.12.2026 (AnimeJaNai Balanced 1080p->4K auf der RTX 4070): allein 80,4
  // Bilder/s, KI geladen ohne Anfragen 79,5, KI auf derselben Karte unter
  // Dauerfeuer 37,4, auf der anderen Karte 78,2. Der freie Speicher allein
  // entscheidet falsch, sobald beim Start der KI gerade nicht hochgerechnet wird.
  // Eine Karte unter Last (ein Spiel) nur, wenn keine ruhige reicht.
  // Gemessen am 15.12.2026: mit VALORANT auf der RTX 4070 (81 %) brauchte der
  // Start dort 47 s, die ersten Befehle liefen ins Zeitlimit.
  const belastet = (eintrag) => (Number(eintrag.auslastung) >= 50 ? 1 : 0);
  const reihe = (a, b) => belastet(a) - belastet(b) || b.freiMb - a.freiMb;
  const andere = geraete.filter((eintrag) => !meiden.includes(eintrag.name) && passt(eintrag)).sort(reihe);
  if (andere.length && meiden.length) return { geraet: andere[0].id, gpu: andere[0], grund: "auto-andere-karte" };
  const passende = geraete.filter(passt).sort(reihe);
  if (passende.length) return { geraet: passende[0].id, gpu: passende[0], grund: belastet(passende[0]) ? "auto" : passende[0] === [...geraete].sort((a, b) => b.freiMb - a.freiMb)[0] ? "auto" : "auto-ruhige-karte" };
  const beste = [...geraete].sort((a, b) => b.freiMb - a.freiMb)[0];
  return { geraet: "cpu", gpu: null, grund: "vram-knapp", knapp: beste };
}

/** Die Startzeile des Servers. */
function serverArgumente({ modellDatei, port, schluessel, geraet, threads, mmprojDatei = "", asr = false }) {
  const argumente = [
    "-m", modellDatei,
    ...(mmprojDatei ? ["--mmproj", mmprojDatei] : []),
    "--host", "127.0.0.1",
    "--port", String(port),
    "--api-key", schluessel,
    "-c", String(asr ? KONTEXT_ASR : KONTEXT),
    "-np", "1",
    // Kurze Befehle: Denken wuerde nur Sekunden kosten (Thinking-Modus aus).
    // Die Erkennung legt die erkannte Sprache in diesen Teil - dort bleibt er
    // an, damit im Inhalt nur der Satz steht.
    ...(asr ? [] : ["--reasoning", "off"]),
    "--no-webui",
    "--jinja",
    "-t", String(threads),
    // Niedrige Prioritaet: Wiedergabe und Hochrechner gehen immer vor.
    "--prio", "-1",
    "--cache-ram", "256"
  ];
  if (geraet === "cpu") argumente.push("--device", "none", "-ngl", "0");
  else argumente.push("--device", geraet, "-ngl", "999", "-fa", "on");
  return argumente;
}

/**
 * Die Laufzeit. Haelt hoechstens einen Server, startet ihn bei Bedarf und
 * beendet ihn nach der eingestellten Ruhezeit.
 *
 * optionen:
 *   verzeichnis  Ablage (userData/ki)
 *   abrufen      fetch (in der App net.fetch)
 *   einstellungen () => { modell, geraet, haltenMinuten }
 *   melden       (zustand) => void - fuer Einstellungsseite und Diagnose
 *   protokoll    (text) => void
 */
function erstellen({ verzeichnis, abrufen, einstellungen = () => ({}), melden = () => {}, protokoll = () => {},
  spawnen = spawn, ausgabe = befehlAusgabe, jetzt = Date.now, aufwaermen = null, festesModell = null }) {
  const laufzeitOrdner = path.join(verzeichnis, `llama-${LAUFZEIT.version}`);
  const serverDatei = path.join(laufzeitOrdner, "llama-server.exe");
  let server = null; // { kind, port, schluessel, geraet, modell, bereit, startZeit, grund }
  let startend = null;
  let download = null; // { teil, geladen, gesamt, abbruch }
  let ruheUhr = null;
  let letzterFehler = "";
  let letzteAntwortMs = [];
  let warteschlange = Promise.resolve();

  const modellVon = (id) => (typeof festesModell === "function" ? festesModell() : festesModell) || MODELLE[id] || MODELLE[VORGABE_MODELL];
  const aktuellesModell = () => modellVon(einstellungen().modell);
  const modellPfad = (modell) => path.join(verzeichnis, "modelle", modell.datei);
  const mmprojPfad = (modell) => (modell.mmproj ? path.join(verzeichnis, "modelle", modell.mmproj.datei) : "");
  const modellGroesse = (modell) => modell.groesse + (modell.mmproj ? modell.mmproj.groesse : 0);

  function laufzeitDa() { return groesseVon(serverDatei) > 0; }
  function modellDa(modell = aktuellesModell()) {
    return groesseVon(modellPfad(modell)) === modell.groesse
      && (!modell.mmproj || groesseVon(mmprojPfad(modell)) === modell.mmproj.groesse);
  }

  function zustand(wunsch = null) {
    const modell = wunsch || aktuellesModell();
    return {
      laufzeit: laufzeitDa(),
      laufzeitVersion: LAUFZEIT.version,
      modell: modell.id,
      modellName: `${modell.name} (${modell.quant})`,
      modellDa: modellDa(modell),
      downloadMb: mib((laufzeitDa() ? 0 : LAUFZEIT.groesse) + (modellDa(modell) ? 0 : modellGroesse(modell))),
      download: download ? { teil: download.teil, geladenMb: mib(download.geladen), gesamtMb: mib(download.gesamt),
        anteil: download.gesamt ? download.geladen / download.gesamt : 0 } : null,
      server: server ? (server.bereit ? "bereit" : "startet") : (startend ? "startet" : "aus"),
      geraet: server?.geraet || "",
      geraetName: server?.geraetName || "",
      geraetGrund: server?.grund || "",
      fehler: letzterFehler,
      antwortMs: letzteAntwortMs.slice(-10)
    };
  }
  const meldeZustand = () => { try { melden(zustand()); } catch { /* Anzeige ist Nebensache */ } };

  async function laufzeitAuspacken(zip) {
    const { zipEintraege } = require("./sprachmodell");
    const eintraege = zipEintraege(fs.readFileSync(zip));
    const zwischen = `${laufzeitOrdner}.${process.pid}.tmp`;
    fs.rmSync(zwischen, { recursive: true, force: true });
    fs.mkdirSync(zwischen, { recursive: true });
    let server = false;
    for (const eintrag of eintraege) {
      if (eintrag.ordner) continue;
      const name = path.basename(eintrag.name);
      if (name !== eintrag.name.replace(/^.*\//, "") || !LAUFZEIT.behalten.test(name)) continue;
      fs.writeFileSync(path.join(zwischen, name), eintrag.daten);
      if (name.toLowerCase() === "llama-server.exe") server = true;
    }
    if (!server) throw new Error("Im Archiv fehlt llama-server.exe");
    fs.rmSync(laufzeitOrdner, { recursive: true, force: true });
    fs.renameSync(zwischen, laufzeitOrdner);
    fs.rmSync(zip, { force: true });
  }

  /**
   * Laufzeit und Modell laden. Nur auf ausdruecklichen Wunsch (Knopf in den
   * Einstellungen) - nie im Hintergrund.
   */
  async function herunterladen(wunsch = null) {
    if (download) return download.versprechen;
    const modell = wunsch || aktuellesModell();
    const abbruch = new AbortController();
    download = { teil: "laufzeit", geladen: 0, gesamt: 0, abbruch };
    const lauf = (async () => {
      try {
        if (!laufzeitDa()) {
          download.teil = "laufzeit";
          const zip = path.join(verzeichnis, LAUFZEIT.datei);
          await dateiLadenWiederholt({ url: LAUFZEIT.url, ziel: zip, groesse: LAUFZEIT.groesse, sha256: LAUFZEIT.sha256,
            abrufen, signal: abbruch.signal,
            fortschritt: (geladen, gesamt) => { download.geladen = geladen; download.gesamt = gesamt; meldeZustand(); } });
          await laufzeitAuspacken(zip);
        }
        if (!modellDa(modell)) {
          download.teil = "modell";
          const teile = [{ url: modell.url, ziel: modellPfad(modell), groesse: modell.groesse, sha256: modell.sha256 }];
          if (modell.mmproj) teile.push({ url: modell.mmproj.url, ziel: mmprojPfad(modell), groesse: modell.mmproj.groesse, sha256: modell.mmproj.sha256 });
          let vorher = 0;
          const gesamt = teile.reduce((summe, teil) => summe + teil.groesse, 0);
          for (const teil of teile) {
            await dateiLadenWiederholt({ ...teil, abrufen, signal: abbruch.signal,
              fortschritt: (geladen) => { download.geladen = vorher + geladen; download.gesamt = gesamt; meldeZustand(); } });
            vorher += teil.groesse;
          }
        }
        letzterFehler = "";
        protokoll(`KI: ${modell.name} und llama.cpp ${LAUFZEIT.version} bereit`);
        return true;
      } catch (fehler) {
        // Ein Abbruch per Knopf kommt oft als AbortError aus fetch selbst -
        // auch das ist kein Fehler, den man anzeigen muss.
        const abgebrochen = fehler?.abgebrochen === true || abbruch.signal.aborted;
        letzterFehler = abgebrochen ? "" : String(fehler?.message || fehler);
        if (!abgebrochen) protokoll(`KI-Download gescheitert: ${letzterFehler}`);
        throw fehler;
      } finally {
        download = null;
        meldeZustand();
      }
    })();
    download.versprechen = lauf;
    meldeZustand();
    return lauf;
  }

  function downloadAbbrechen() {
    if (!download) return false;
    download.abbruch.abort();
    return true;
  }

  /** Das geladene Modell loeschen (Speicher freigeben). */
  async function modellLoeschen(id) {
    // Ausdruecklich genannt geht vor: bei der Erkennung ist das aktive Modell
    // nicht immer das gewaehlte.
    const modell = (id && (MODELLE[id] || ASR_MODELLE[id])) || aktuellesModell();
    if (server && server.modell === modell.id) await beenden("geloescht");
    for (const datei of [modellPfad(modell), mmprojPfad(modell)].filter(Boolean)) {
      fs.rmSync(datei, { force: true });
      fs.rmSync(`${datei}.part`, { force: true });
    }
    meldeZustand();
  }

  /** Die Grafikkarten - aus llama.cpp, mit den echten freien Zahlen von nvidia-smi. */
  async function geraete() {
    if (!laufzeitDa()) return [];
    const [vulkan, nvidia] = await Promise.all([
      ausgabe(serverDatei, ["--list-devices"]),
      ausgabe("nvidia-smi", ["--query-gpu=index,name,memory.used,memory.free,utilization.gpu", "--format=csv,noheader,nounits"])
    ]);
    const liste = geraeteLesen(vulkan.text);
    const karten = nvidia.ok ? nvidiaLesen(nvidia.text) : [];
    const vergeben = new Set();
    for (const eintrag of liste) {
      const karte = karten.find((k) => !vergeben.has(k.index) && k.name === eintrag.name);
      if (karte) {
        vergeben.add(karte.index);
        eintrag.freiMb = Math.min(eintrag.freiMb, karte.freiMb);
        eintrag.belegtMb = karte.belegtMb;
        eintrag.auslastung = karte.auslastung;
        eintrag.quelle = "nvidia-smi";
      } else {
        eintrag.quelle = "vulkan";
      }
    }
    return liste;
  }

  function ruheplanen() {
    clearTimeout(ruheUhr);
    const minuten = Number(einstellungen().haltenMinuten);
    // 0 = immer im Speicher halten (solange die KI eingeschaltet ist).
    if (!server || !Number.isFinite(minuten) || minuten <= 0) return;
    ruheUhr = setTimeout(() => { beenden("ruhe").catch(() => {}); }, minuten * 60000);
    ruheUhr.unref?.();
  }

  async function gesundAbwarten(eintrag, frist) {
    const ende = jetzt() + frist;
    while (jetzt() < ende) {
      if (eintrag.beendet) throw new Error(eintrag.fehlertext || "llama-server wurde beendet");
      try {
        const antwort = await abrufen(`http://127.0.0.1:${eintrag.port}/health`, {
          headers: { authorization: `Bearer ${eintrag.schluessel}` } });
        if (antwort.status === 200) return true;
      } catch { /* startet noch */ }
      await new Promise((fertig) => setTimeout(fertig, 150));
    }
    throw new Error("llama-server antwortet nicht");
  }

  async function einmalStarten(wahl) {
    const modell = aktuellesModell();
    if (!laufzeitDa() || !modellDa(modell)) throw Object.assign(new Error("KI-Modell nicht geladen"), { fehlt: true });
    const liste = wahl === "cpu" ? [] : await geraete();
    const meiden = Array.isArray(einstellungen().meidenGpu) ? einstellungen().meidenGpu : [];
    const entscheidung = geraetWaehlen(wahl, liste, modell.vramMb, meiden);
    const port = await freierPort();
    const schluessel = crypto.randomBytes(24).toString("hex");
    const kerne = Math.max(1, os.cpus().length);
    // Auf dem Prozessor: die Haelfte der Kerne, hoechstens acht - der Rest
    // bleibt fuer Wiedergabe und Oberflaeche. Auf der GPU reichen wenige.
    const threads = entscheidung.geraet === "cpu" ? Math.max(2, Math.min(8, Math.floor(kerne / 2))) : Math.min(4, kerne);
    const argumente = serverArgumente({ modellDatei: modellPfad(modell), port, schluessel, geraet: entscheidung.geraet, threads,
      mmprojDatei: mmprojPfad(modell), asr: modell.asr === true });
    const kind = spawnen(serverDatei, argumente, { cwd: laufzeitOrdner, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const eintrag = { kind, port, schluessel, geraet: entscheidung.geraet,
      geraetName: entscheidung.gpu?.name || "Prozessor", grund: entscheidung.grund,
      modell: modell.id, bereit: false, startZeit: jetzt(), beendet: false, fehlertext: "", log: [] };
    const mitschreiben = (stueck) => {
      const text = String(stueck);
      eintrag.log.push(text);
      if (eintrag.log.length > 60) eintrag.log.splice(0, eintrag.log.length - 60);
      if (/out of memory|ErrorOutOfDeviceMemory|failed to allocate/i.test(text)) eintrag.fehlertext = "Grafikspeicher reicht nicht";
    };
    kind.stdout?.on("data", mitschreiben);
    kind.stderr?.on("data", mitschreiben);
    kind.on("exit", (code) => {
      eintrag.beendet = true;
      if (!eintrag.fehlertext && code) eintrag.fehlertext = `llama-server beendet (Code ${code})`;
      if (server === eintrag) {
        server = null;
        clearTimeout(ruheUhr);
        meldeZustand();
      }
    });
    kind.on("error", (fehler) => { eintrag.beendet = true; eintrag.fehlertext = String(fehler?.message || fehler); });
    try {
      // Ein 3-GB-Modell von einer langsamen Platte braucht etwas.
      await gesundAbwarten(eintrag, entscheidung.geraet === "cpu" ? 90000 : 60000);
    } catch (fehler) {
      try { kind.kill(); } catch { /* schon fort */ }
      throw Object.assign(new Error(eintrag.fehlertext || fehler.message), { gpu: entscheidung.geraet !== "cpu" });
    }
    // Den festen Teil des Prompts (Werkzeuge, Regeln, Beispiele) gleich
    // einmal rechnen: llama-server haelt ihn danach im Cache, und schon die
    // erste echte Frage braucht nur noch den Kontext (gemessen 4B auf einer
    // RTX 3050: 13,2 s ohne, 1,0 s mit Cache - beim allerersten Lauf kommt
    // noch einmalig das Uebersetzen der Vulkan-Shader dazu).
    // Die Erkennung: eine halbe Sekunde Stille, damit das Uebersetzen der
    // Shader fuer den Audio-Teil nicht in den ersten echten Befehl faellt.
    // Zwei Laengen (1 s und 4 s leises Rauschen): die Rechenwege haengen von
    // der Laenge ab, gemessen 2,4 s fuer den ersten echten Satz ohne das.
    if (modell.asr) {
      for (const sekunden of [1, 4]) {
        const rauschen = Float32Array.from({ length: 16000 * sekunden }, () => (Math.random() - 0.5) * 0.02);
        try {
          await abrufen(`http://127.0.0.1:${eintrag.port}/v1/chat/completions`, {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${eintrag.schluessel}` },
            body: JSON.stringify({ max_tokens: 8, temperature: 0, messages: [{ role: "user", content: [{ type: "input_audio",
              input_audio: { data: wavAus(rauschen).toString("base64"), format: "wav" } }] }] })
          });
        } catch { /* nur eine Beschleunigung */ }
      }
    }
    if (typeof aufwaermen === "function") {
      const nachrichten = aufwaermen();
      if (Array.isArray(nachrichten) && nachrichten.length) {
        try {
          await abrufen(`http://127.0.0.1:${eintrag.port}/v1/chat/completions`, {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${eintrag.schluessel}` },
            body: JSON.stringify({ messages: nachrichten, max_tokens: 1, temperature: 0, cache_prompt: true,
              chat_template_kwargs: { enable_thinking: false } })
          });
        } catch { /* nur eine Beschleunigung */ }
      }
    }
    eintrag.bereit = true;
    protokoll(`KI gestartet: ${modell.name} auf ${eintrag.geraetName} (${entscheidung.grund}) in ${jetzt() - eintrag.startZeit} ms`);
    return eintrag;
  }

  /** Den Server sicherstellen. Mehrere Aufrufer warten auf denselben Start. */
  function starten() {
    // Ein anderes Modell gewuenscht (z. B. 1.7B fertig geladen): neu starten.
    if (server?.bereit && server.modell !== aktuellesModell().id) {
      return beenden("anderes Modell").then(() => starten());
    }
    if (server?.bereit) { ruheplanen(); return Promise.resolve(server); }
    if (startend) return startend;
    startend = (async () => {
      meldeZustand();
      const wahl = einstellungen().geraet || "auto";
      try {
        server = await einmalStarten(wahl);
      } catch (fehler) {
        // Auf der Karte gescheitert (Treiber, Speicher): einmal auf dem Prozessor.
        if (fehler?.gpu) {
          protokoll(`KI auf der GPU gescheitert (${fehler.message}) - Rueckfall auf den Prozessor`);
          server = await einmalStarten("cpu");
          server.grund = "gpu-fehler";
        } else {
          throw fehler;
        }
      }
      letzterFehler = "";
      ruheplanen();
      return server;
    })().catch((fehler) => {
      letzterFehler = String(fehler?.message || fehler);
      throw fehler;
    }).finally(() => {
      startend = null;
      meldeZustand();
    });
    return startend;
  }

  async function beenden(grund = "") {
    clearTimeout(ruheUhr);
    const alt = server;
    server = null;
    if (alt) {
      try { alt.kind.kill(); } catch { /* schon fort */ }
      protokoll(`KI beendet${grund ? ` (${grund})` : ""}`);
    }
    meldeZustand();
  }

  /**
   * Eine Anfrage an das Modell. `schema` ist ein JSON-Schema: llama-server
   * macht daraus eine Grammatik, das Modell kann gar nichts anderes erzeugen.
   * Liefert { daten, text, ms, tokens }.
   */
  function fragen(nachrichten, { schema = null, maxTokens = 320, frist = 20000, temperatur = 0 } = {}) {
    const auftrag = warteschlange.then(async () => {
      const laufend = await starten();
      const beginn = jetzt();
      const abbruch = new AbortController();
      const uhr = setTimeout(() => abbruch.abort(), frist);
      try {
        const koerper = {
          messages: nachrichten,
          temperature: temperatur,
          top_k: 1,
          max_tokens: maxTokens,
          cache_prompt: true,
          chat_template_kwargs: { enable_thinking: false }
        };
        if (schema) koerper.response_format = { type: "json_schema", json_schema: { name: "antwort", strict: true, schema } };
        const antwort = await abrufen(`http://127.0.0.1:${laufend.port}/v1/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${laufend.schluessel}` },
          body: JSON.stringify(koerper),
          signal: abbruch.signal
        });
        const daten = await antwort.json();
        if (!antwort.ok) throw new Error(daten?.error?.message || `HTTP ${antwort.status}`);
        const text = String(daten?.choices?.[0]?.message?.content || "");
        const ms = jetzt() - beginn;
        letzteAntwortMs.push(ms);
        if (letzteAntwortMs.length > 30) letzteAntwortMs.splice(0, letzteAntwortMs.length - 30);
        let geparst = null;
        if (schema) {
          try { geparst = JSON.parse(text); } catch { throw new Error("Die KI-Antwort war kein gueltiges JSON"); }
        }
        ruheplanen();
        meldeZustand();
        return { daten: geparst, text, ms, tokens: daten?.usage || null, timings: daten?.timings || null };
      } finally {
        clearTimeout(uhr);
      }
    });
    // Ein Fehler haelt die Schlange nicht an.
    warteschlange = auftrag.catch(() => {});
    return auftrag;
  }

  /**
   * Gesprochenes in Text (nur mit festesModell = ASR_MODELL). `wav` ist eine
   * 16-kHz-WAV-Datei als Buffer. Liefert den Satz oder "".
   */
  function transkribieren(wav, { frist = 2500, kontext = "" } = {}) {
    const auftrag = warteschlange.then(async () => {
      const laufend = await starten();
      const beginn = jetzt();
      const abbruch = new AbortController();
      const uhr = setTimeout(() => abbruch.abort(), frist);
      try {
        const antwort = await abrufen(`http://127.0.0.1:${laufend.port}/v1/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${laufend.schluessel}` },
          body: JSON.stringify({ temperature: 0, max_tokens: 120,
            // Qwen3-ASR nimmt Kontext als Systemnachricht: Woerter, die darin
            // stehen (die Titel der eigenen Bibliothek), erkennt es eher.
            messages: [...(kontext ? [{ role: "system", content: String(kontext).slice(0, 2000) }] : []),
              { role: "user", content: [{ type: "input_audio", input_audio: { data: Buffer.from(wav).toString("base64"), format: "wav" } }] }] }),
          signal: abbruch.signal
        });
        const daten = await antwort.json();
        if (!antwort.ok) throw new Error(daten?.error?.message || `HTTP ${antwort.status}`);
        const ms = jetzt() - beginn;
        letzteAntwortMs.push(ms);
        if (letzteAntwortMs.length > 30) letzteAntwortMs.splice(0, letzteAntwortMs.length - 30);
        ruheplanen();
        return { text: String(daten?.choices?.[0]?.message?.content || "").trim(), ms };
      } finally {
        clearTimeout(uhr);
      }
    });
    warteschlange = auftrag.catch(() => {});
    return auftrag;
  }

  /** Den Server schon einmal hochfahren (beim Weckwort), ohne zu warten. */
  function vorwaermen() {
    if (!laufzeitDa() || !modellDa()) return;
    starten().catch(() => {});
  }

  /** RAM des Servers und Grafikspeicher - fuer die Einstellungsseite, auf Abruf. */
  async function ressourcen() {
    const ergebnis = { ramMb: 0, geraete: [] };
    if (server?.kind?.pid) {
      const tasks = await ausgabe("tasklist", ["/FI", `PID eq ${server.kind.pid}`, "/FO", "CSV", "/NH"], 4000);
      // Letztes Feld, z.B. "557 972 K" - das Tausendertrennzeichen kommt je nach
      // Codepage als beliebiges Zeichen an (gemessen: U+FFFD), also nur Ziffern.
      const treffer = /,"([^"]*)"\s*$/m.exec(tasks.text);
      if (treffer) ergebnis.ramMb = Math.round(Number(treffer[1].replace(/[^\d]/g, "")) / 1024);
    }
    ergebnis.geraete = await geraete().catch(() => []);
    return ergebnis;
  }

  return {
    zustand, herunterladen, downloadAbbrechen, modellLoeschen, geraete, starten, beenden, fragen, transkribieren, vorwaermen,
    ressourcen, laufzeitDa, modellDa,
    get serverLog() { return server ? server.log.join("") : ""; }
  };
}

module.exports = {
  erstellen, LAUFZEIT, MODELLE, ASR_MODELL, ASR_MODELLE, VORGABE_MODELL, VRAM_RESERVE_MB, KONTEXT,
  dateiLaden, dateiLadenWiederholt, wavAus, geraeteLesen, nvidiaLesen, geraetWaehlen, serverArgumente
};
