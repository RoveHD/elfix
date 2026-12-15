"use strict";
// Die KI-Laufzeit (src/ki-laufzeit.js) ohne echtes Modell: Download mit
// Fortsetzen, Pruefsumme und Abbruch gegen einen lokalen Server; die Wahl der
// Grafikkarte aus echten Ausgaben von llama.cpp und nvidia-smi (gemessen am
// 15.12.2026 auf dem Entwicklungsrechner); die Startzeile des Servers.
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const ki = require("../src/ki-laufzeit");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

(async () => {
  // --- Geraete ----------------------------------------------------------------------
  const vulkan = "ggml_vulkan: Found 2 Vulkan devices:\nAvailable devices:\n  Vulkan0: NVIDIA GeForce RTX 4070 (12010 MiB, 11242 MiB free)\n  Vulkan1: NVIDIA GeForce RTX 3050 (8041 MiB, 7273 MiB free)\n";
  const geraete = ki.geraeteLesen(vulkan);
  pruefe("llama.cpp-Geraete gelesen", geraete.length === 2 && geraete[0].id === "Vulkan0" && geraete[1].freiMb === 7273, JSON.stringify(geraete));
  const nvidia = ki.nvidiaLesen("0, NVIDIA GeForce RTX 3050, 50, 7992, 0\n1, NVIDIA GeForce RTX 4070, 5209, 6802, 70\n");
  pruefe("nvidia-smi gelesen (andere Reihenfolge)", nvidia[0].name.endsWith("3050") && nvidia[1].freiMb === 6802);

  const zwei = [{ id: "Vulkan0", name: "4070", freiMb: 6802 }, { id: "Vulkan1", name: "3050", freiMb: 7992 }];
  pruefe("Auto: die Karte mit dem meisten wirklich freien Speicher", ki.geraetWaehlen("auto", zwei, 3900).geraet === "Vulkan1");
  pruefe("Auto: eine ruhige Karte statt der mit dem Spiel", ki.geraetWaehlen("auto", [{ id: "Vulkan0", name: "4070", freiMb: 7000, auslastung: 81 },
    { id: "Vulkan1", name: "3050", freiMb: 6000, auslastung: 3 }], 3900).geraet === "Vulkan1");
  pruefe("Gewaehlte Karte wird genommen, wenn sie passt", ki.geraetWaehlen("Vulkan0", zwei, 3900).geraet === "Vulkan0");
  const knapp = ki.geraetWaehlen("Vulkan0", [{ id: "Vulkan0", name: "4070", freiMb: 4000 }], 3900);
  pruefe("Zu wenig Grafikspeicher: Prozessor statt dem Hochrechner Speicher zu nehmen", knapp.geraet === "cpu" && knapp.grund === "vram-knapp");
  pruefe("Keine GPU: Prozessor", ki.geraetWaehlen("auto", [], 3900).geraet === "cpu");
  const frei = [{ id: "Vulkan0", name: "RTX 4070", freiMb: 9300 }, { id: "Vulkan1", name: "RTX 3050", freiMb: 7300 }];
  pruefe("Ohne Hochrechner-Wissen: meister freier Speicher", ki.geraetWaehlen("auto", frei, 3900).geraet === "Vulkan0");
  pruefe("Die Karte des Hochrechners wird gemieden, wenn die andere reicht",
    ki.geraetWaehlen("auto", frei, 3900, ["RTX 4070"]).geraet === "Vulkan1");
  pruefe("Reicht nur die Hochrechner-Karte, wird sie genommen",
    ki.geraetWaehlen("auto", [{ id: "Vulkan0", name: "RTX 4070", freiMb: 9300 }, { id: "Vulkan1", name: "GT 1030", freiMb: 1800 }], 3900, ["RTX 4070"]).geraet === "Vulkan0");
  pruefe("Von Hand gewaehlt bleibt gewaehlt", ki.geraetWaehlen("Vulkan0", frei, 3900, ["RTX 4070"]).geraet === "Vulkan0");
  pruefe("Unbekannte Karte: wie Auto", ki.geraetWaehlen("Vulkan7", zwei, 3900).geraet === "Vulkan1");

  // --- Startzeile -------------------------------------------------------------------
  const gpu = ki.serverArgumente({ modellDatei: "m.gguf", port: 1234, schluessel: "k", geraet: "Vulkan1", threads: 4 });
  const cpu = ki.serverArgumente({ modellDatei: "m.gguf", port: 1234, schluessel: "k", geraet: "cpu", threads: 8 });
  const wert = (liste, flag) => liste[liste.indexOf(flag) + 1];
  pruefe("Nur an 127.0.0.1", wert(gpu, "--host") === "127.0.0.1");
  pruefe("Mit Schluessel", wert(gpu, "--api-key") === "k");
  pruefe("Thinking aus", wert(gpu, "--reasoning") === "off");
  pruefe("Keine Web-Oberflaeche", gpu.includes("--no-webui"));
  pruefe("Niedrige Prioritaet", wert(gpu, "--prio") === "-1");
  pruefe("GPU: Karte und alle Schichten", wert(gpu, "--device") === "Vulkan1" && wert(gpu, "-ngl") === "999");
  pruefe("CPU: keine Karte, keine Schichten", wert(cpu, "--device") === "none" && wert(cpu, "-ngl") === "0");

  // --- Download ---------------------------------------------------------------------
  const inhalt = crypto.randomBytes(3 * 1024 * 1024 + 123);
  const summe = crypto.createHash("sha256").update(inhalt).digest("hex");
  let abreissenNach = 0; // Bytes, nach denen die Verbindung abreisst (0 = nie)
  let anfragen = [];
  const server = http.createServer((anfrage, antwort) => {
    const bereich = /bytes=(\d+)-/.exec(anfrage.headers.range || "");
    const ab = bereich ? Number(bereich[1]) : 0;
    anfragen.push(ab);
    antwort.writeHead(bereich ? 206 : 200, { "content-length": inhalt.length - ab });
    const teil = inhalt.subarray(ab);
    if (abreissenNach && !bereich) {
      antwort.write(teil.subarray(0, abreissenNach), () => anfrage.socket.destroy());
      return;
    }
    antwort.end(teil);
  });
  await new Promise((fertig) => server.listen(0, "127.0.0.1", fertig));
  const url = `http://127.0.0.1:${server.address().port}/modell.gguf`;
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-ki-"));
  const abrufen = (u, o) => fetch(u, o);

  const ziel = path.join(ordner, "a.gguf");
  let gemeldet = 0;
  await ki.dateiLaden({ url, ziel, groesse: inhalt.length, sha256: summe, abrufen, fortschritt: () => { gemeldet += 1; } });
  pruefe("Download: Datei da, Pruefsumme stimmt", fs.readFileSync(ziel).equals(inhalt) && !fs.existsSync(`${ziel}.part`));
  pruefe("Download: Fortschritt gemeldet", gemeldet >= 1);

  const falsch = path.join(ordner, "b.gguf");
  let fehler = "";
  try { await ki.dateiLaden({ url, ziel: falsch, groesse: inhalt.length, sha256: "0".repeat(64), abrufen }); } catch (e) { fehler = e.message; }
  pruefe("Falsche Pruefsumme: verworfen, nichts bleibt liegen", /Pruefsumme/.test(fehler) && !fs.existsSync(falsch) && !fs.existsSync(`${falsch}.part`), fehler);

  // Abriss nach 1 MB (wie Hugging Face nach ~1,5 GB): die Wiederholung setzt
  // per Range fort, statt von vorn zu laden.
  abreissenNach = 1024 * 1024;
  anfragen = [];
  const fortgesetzt = path.join(ordner, "c.gguf");
  await ki.dateiLadenWiederholt({ url, ziel: fortgesetzt, groesse: inhalt.length, sha256: summe, abrufen });
  pruefe("Abgerissener Download wird fortgesetzt", fs.readFileSync(fortgesetzt).equals(inhalt)
    && anfragen.length === 2 && anfragen[1] > 0 && anfragen[1] <= abreissenNach, JSON.stringify(anfragen));
  abreissenNach = 0;

  const abgebrochen = path.join(ordner, "d.gguf");
  const abbruch = new AbortController();
  abbruch.abort();
  let abbruchFehler = null;
  try { await ki.dateiLadenWiederholt({ url, ziel: abgebrochen, groesse: inhalt.length, sha256: summe, abrufen, signal: abbruch.signal }); }
  catch (e) { abbruchFehler = e; }
  pruefe("Abbruch: kein erneuter Versuch, keine fertige Datei", Boolean(abbruchFehler) && !fs.existsSync(abgebrochen));

  // --- Zustand ohne Dateien --------------------------------------------------------
  const lz = ki.erstellen({ verzeichnis: ordner, abrufen, einstellungen: () => ({ modell: "qwen3.5-4b" }) });
  const stand = lz.zustand();
  pruefe("Ohne Dateien: nichts da, Download-Groesse ehrlich", !stand.laufzeit && !stand.modellDa && stand.downloadMb === Math.round((ki.LAUFZEIT.groesse + ki.MODELLE["qwen3.5-4b"].groesse) / 1048576));
  let startFehler = null;
  try { await lz.starten(); } catch (e) { startFehler = e; }
  pruefe("Ohne Modell startet nichts", startFehler?.fehlt === true);
  pruefe("Modelle haben Lizenz, Groesse und Pruefsumme", Object.values(ki.MODELLE).every((m) => m.lizenz === "Apache-2.0" && m.groesse > 1e9 && /^[0-9a-f]{64}$/.test(m.sha256)));

  // Abbruch mitten im Laden ueber die Laufzeit: kein Fehlertext danach.
  const abbruchOrdner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-ki-abbruch-"));
  const langsam = (u, o) => fetch(u.includes("huggingface") || u.includes("github") ? url : u, o);
  const lzAbbruch = ki.erstellen({ verzeichnis: abbruchOrdner, abrufen: langsam, einstellungen: () => ({ modell: "qwen3.5-2b" }) });
  const laden = lzAbbruch.herunterladen().catch((e) => e);
  lzAbbruch.downloadAbbrechen();
  await laden;
  pruefe("Abbruch per Knopf zeigt keinen Fehler", lzAbbruch.zustand().fehler === "" && lzAbbruch.zustand().download === null,
    JSON.stringify(lzAbbruch.zustand()));
  fs.rmSync(abbruchOrdner, { recursive: true, force: true });

  // Erkennung: aktives und gewaehltes Modell koennen verschieden sein.
  const asrOrdner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-asr-"));
  fs.mkdirSync(path.join(asrOrdner, "modelle"));
  for (const m of Object.values(ki.ASR_MODELLE)) {
    fs.writeFileSync(path.join(asrOrdner, "modelle", m.datei), "x");
    fs.writeFileSync(path.join(asrOrdner, "modelle", m.mmproj.datei), "x");
  }
  let aktiv = ki.ASR_MODELLE["qwen3-asr-0.6b"];
  const asr = ki.erstellen({ verzeichnis: asrOrdner, abrufen, festesModell: () => aktiv });
  pruefe("Erkennung: Zustand des gewuenschten Modells", asr.zustand(ki.ASR_MODELLE["qwen3-asr-1.7b"]).modell === "qwen3-asr-1.7b");
  await asr.modellLoeschen("qwen3-asr-1.7b");
  pruefe("Loeschen trifft das genannte Modell, nicht das aktive",
    !fs.existsSync(path.join(asrOrdner, "modelle", ki.ASR_MODELLE["qwen3-asr-1.7b"].datei))
    && fs.existsSync(path.join(asrOrdner, "modelle", ki.ASR_MODELLE["qwen3-asr-0.6b"].datei)));
  pruefe("Beide Erkennungsmodelle mit Lizenz und Pruefsumme",
    Object.values(ki.ASR_MODELLE).every((m) => m.lizenz === "Apache-2.0" && /^[0-9a-f]{64}$/.test(m.sha256) && /^[0-9a-f]{64}$/.test(m.mmproj.sha256)));
  fs.rmSync(asrOrdner, { recursive: true, force: true });

  server.close();
  fs.rmSync(ordner, { recursive: true, force: true });
  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
