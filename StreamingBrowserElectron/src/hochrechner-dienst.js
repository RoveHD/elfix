"use strict";

/*
 * Der Hochrechner als Dienst im Heimnetz - der Teil mit Netz, Dateien und
 * Prozessen. Die Regeln stehen in hochrechner.js.
 *
 * Wege:
 *   UDP  47821  "ELFIX-HOCHRECHNER? <nonce>"  -> {port, beweis}
 *   GET  /status                              -> {ok, gpu, sitzungen}
 *   POST /sitzung {url, start, bild, fassung} -> {id, playlist, dauer, ziel}
 *   GET  /s/<id>/index.m3u8                   -> VOD-Liste
 *   GET  /s/<id>/stueckNNNNN.ts               -> Stueck (wartet, startet neu)
 *   DELETE /s/<id>
 * Der Heimnetz-Zugriff braucht X-Elfix-Zugang. Das interne FFmpeg-Manifest
 * ist nur ueber Loopback und ein eigenes zufaelliges Token erreichbar.
 */

const crypto = require("node:crypto");
const dgram = require("node:dgram");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { spawn, execFile } = require("node:child_process");
const regeln = require("./hochrechner");
const { Quellenpuffer } = require("./quellenpuffer");
const direktquelle = require("./direktquelle");

const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36";
const FFMPEG_DATEI = /^ffmpeg-n9\.1-latest-win64-gpl-shared-9\.1\.zip$/;
const LEERLAUF_MS = 90 * 1000;
const WARTEN_MS = 45 * 1000;
// Lief ffmpeg schon und kommt so lange kein neues Stueck, haengt er: neu ab dem
// gewuenschten Stueck. 8 s plus ~6 s Anlauf bleiben unter den 20 s, nach denen
// der Fernseher aufgibt (gemessen: mit 12 s kam das Stueck nach 18,7 s).
const STILLSTAND_MS = 8 * 1000;
// Ab hier traegt AnimeJaNai 24-Bilder-Material mit Luft (Messung je Karte, ajiProbe).
const AJI_MIN_FPS = 30;
const GRAFIKSPEICHER_FEHLER = /VK_ERROR_OUT_OF_DEVICE_MEMORY|No slab to serve request|Failed mapping frame/;

function ausfuehren(datei, argumente, zeitMs = 20000) {
  return new Promise((fertig) => {
    execFile(datei, argumente, { timeout: zeitMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (fehler, aus, err) => fertig({ fehler, text: `${aus || ""}\n${err || ""}` }));
  });
}

/* ----------------------------------------------------------- ffmpeg holen */

/**
 * ffmpeg bereitstellen: liegt es schon da und kann, was es soll, wird es
 * genommen; sonst von BtbN geladen und gegen die SHA-256 geprueft, die GitHub
 * zur Datei nennt. Entpackt wird mit Windows-Bordmitteln.
 */
async function ffmpegBereitstellen(ordner, { abruf = fetch, fortschritt = () => {} } = {}) {
  const bin = path.join(ordner, "bin");
  const exe = path.join(bin, "ffmpeg.exe");
  if (fs.existsSync(exe) && (await ffmpegKann(exe)).ok) return exe;

  fortschritt("Suche ffmpeg …");
  const antwort = await abruf("https://api.github.com/repos/BtbN/FFmpeg-Builds/releases/tags/latest",
    { headers: { accept: "application/vnd.github+json", "user-agent": "ELFIX" } });
  if (!antwort.ok) throw new Error(`GitHub antwortet ${antwort.status}`);
  const asset = ((await antwort.json()).assets || []).find((a) => FFMPEG_DATEI.test(a.name));
  const erwartet = String(asset?.digest || "").replace(/^sha256:/, "").toLowerCase();
  if (!asset || !/^[0-9a-f]{64}$/.test(erwartet)) throw new Error("ffmpeg-Paket oder Pruefsumme fehlt");

  fortschritt(`Lade ffmpeg (${Math.round(asset.size / 1048576)} MB) …`);
  const datei = await abruf(asset.browser_download_url, { headers: { "user-agent": "ELFIX" } });
  if (!datei.ok) throw new Error(`Download antwortet ${datei.status}`);
  const roh = Buffer.from(await datei.arrayBuffer());
  const ist = crypto.createHash("sha256").update(roh).digest("hex");
  if (ist !== erwartet) throw new Error("Pruefsumme von ffmpeg stimmt nicht - nichts entpackt");

  fortschritt("Entpacke ffmpeg …");
  fs.mkdirSync(ordner, { recursive: true });
  const zip = path.join(ordner, "ffmpeg.zip");
  const tmp = path.join(ordner, "entpackt");
  fs.writeFileSync(zip, roh);
  fs.rmSync(tmp, { recursive: true, force: true });
  const ps = await ausfuehren("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${tmp.replace(/'/g, "''")}' -Force`], 180000);
  if (ps.fehler) throw new Error("Entpacken fehlgeschlagen");
  const innen = fs.readdirSync(tmp).map((n) => path.join(tmp, n, "bin")).find((p) => fs.existsSync(path.join(p, "ffmpeg.exe")));
  if (!innen) throw new Error("ffmpeg.exe fehlt im Paket");
  fs.rmSync(bin, { recursive: true, force: true });
  fs.renameSync(innen, bin);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(zip, { force: true });
  const kann = await ffmpegKann(exe);
  if (!kann.ok) throw new Error(kann.grund);
  return exe;
}

async function ffmpegKann(exe) {
  const filter = await ausfuehren(exe, ["-hide_banner", "-filters"]);
  if (!/\blibplacebo\b/.test(filter.text)) return { ok: false, grund: "ffmpeg ohne libplacebo" };
  const enc = await ausfuehren(exe, ["-hide_banner", "-encoders"]);
  if (!/\bhevc_(?:nvenc|amf|qsv|vulkan)\b/.test(enc.text)) return { ok: false, grund: "ffmpeg ohne GPU-Encoder" };
  return { ok: true };
}

/* ------------------------------------------------------- AnimeJaNai holen */

/** Ein festgenageltes Paket laden und gegen seine SHA-256 pruefen. */
async function paketLaden(abruf, paket, datei, fortschritt, name) {
  fortschritt(`Lade ${name} (${paket.mb} MB) …`);
  const antwort = await abruf(paket.adresse, { headers: { "user-agent": "ELFIX" } });
  if (!antwort.ok) throw new Error(`${name}: Download antwortet ${antwort.status}`);
  const roh = Buffer.from(await antwort.arrayBuffer());
  if (crypto.createHash("sha256").update(roh).digest("hex") !== paket.sha256) {
    throw new Error(`Pruefsumme von ${name} stimmt nicht - nichts entpackt`);
  }
  fs.writeFileSync(datei, roh);
}

/**
 * AnimeJaNai bereitstellen: Rechenprogramm (aji_encode mit CUDA-Teil) und die
 * beiden HD-V3.1-Modelle, dann ein kurzer Probelauf auf der Karte. Geht der
 * nicht (keine NVIDIA ab RTX 30, Treiber zu alt), bleibt es bei Anime4K.
 */
/** Liegen Rechenprogramm und Modelle schon auf der Platte (ohne zu laden)? */
function animejanaiVorhanden(ordner) {
  const { laufzeit, stufen } = regeln.ANIMEJANAI;
  return laufzeit.dateien.every((n) => fs.existsSync(path.join(ordner, "bin", n)))
    && Object.values(stufen).every((s) => fs.existsSync(path.join(ordner, "onnx", `${s.modell}.onnx`)));
}

async function animejanaiBereitstellen(ordner, { abruf = fetch, fortschritt = () => {}, ffmpegExe } = {}) {
  const bin = path.join(ordner, "bin");
  const onnx = path.join(ordner, "onnx");
  const tmp = path.join(ordner, "entpackt");
  fs.mkdirSync(ordner, { recursive: true });
  const { laufzeit, modelle, stufen } = regeln.ANIMEJANAI;
  if (!laufzeit.dateien.every((n) => fs.existsSync(path.join(bin, n)))) {
    const zip = path.join(ordner, "aji.zip");
    await paketLaden(abruf, laufzeit, zip, fortschritt, "AnimeJaNai");
    fortschritt("Entpacke AnimeJaNai …");
    fs.rmSync(tmp, { recursive: true, force: true });
    const ps = await ausfuehren("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
      `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${tmp.replace(/'/g, "''")}' -Force`], 180000);
    if (ps.fehler) throw new Error("AnimeJaNai: Entpacken fehlgeschlagen");
    fs.rmSync(bin, { recursive: true, force: true });
    fs.mkdirSync(bin, { recursive: true });
    for (const name of laufzeit.dateien) fs.renameSync(path.join(tmp, name), path.join(bin, name));
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(zip, { force: true });
  }
  const modellDateien = Object.values(stufen).map((s) => `${s.modell}.onnx`);
  if (!modellDateien.every((n) => fs.existsSync(path.join(onnx, n)))) {
    const archiv = path.join(ordner, "modelle.7z");
    await paketLaden(abruf, modelle, archiv, fortschritt, "die AnimeJaNai-Modelle");
    fortschritt("Entpacke die Modelle …");
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    // Das tar von Windows (libarchive) liest 7z; nur die beiden Modelle.
    const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
    const aus = await ausfuehren(tar, ["-xf", archiv, "-C", tmp, ...modellDateien.map((n) => `${modelle.innen}${n}`)], 180000);
    if (aus.fehler) throw new Error("AnimeJaNai-Modelle: Entpacken fehlgeschlagen");
    fs.mkdirSync(onnx, { recursive: true });
    for (const name of modellDateien) fs.renameSync(path.join(tmp, modelle.innen, name), path.join(onnx, name));
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(archiv, { force: true });
  }
  fs.writeFileSync(path.join(ordner, "animejanai.conf"), regeln.ajiKonfiguration());
  const exe = path.join(bin, "aji_encode.exe");
  const umgebung = { ...process.env, PATH: `${path.dirname(ffmpegExe)}${path.delimiter}${process.env.PATH || ""}` };
  fortschritt("Probelauf AnimeJaNai …");
  const probe = await ajiProbe(exe, ffmpegExe, ordner, umgebung, fortschritt);
  if (!probe.ok) throw new Error(probe.grund);
  return { exe, ordner, umgebung, karte: probe.karte, tempo: probe.tempo };
}

/*
 * Real-ESRGAN bereitstellen (10.12.2026): die beiden ONNX-Modelle neben die
 * von AnimeJaNai legen und messen. Laufzeit und conf kommen von AnimeJaNai
 * ({@code aji} aus animejanaiBereitstellen) - die conf kennt die Steckplaetze
 * schon. Geladen wird nur, was fehlt (zusammen 3,7 MB), mit Pruefsumme.
 */
function realesrganVorhanden(ordner) {
  return Object.values(regeln.REALESRGAN.modelle).every((m) => fs.existsSync(path.join(ordner, "onnx", `${m.modell}.onnx`)));
}

async function realesrganBereitstellen(aji, { abruf = fetch, fortschritt = () => {}, ffmpegExe } = {}) {
  const onnx = path.join(aji.ordner, "onnx");
  fs.mkdirSync(onnx, { recursive: true });
  const { adresse, modelle } = regeln.REALESRGAN;
  for (const m of Object.values(modelle)) {
    const ziel = path.join(onnx, `${m.modell}.onnx`);
    if (fs.existsSync(ziel)) continue;
    const teil = `${ziel}.teil`;
    await paketLaden(abruf, { adresse: `${adresse}${m.modell}.onnx`, sha256: m.sha256, mb: m.mb }, teil, fortschritt,
      `Real-ESRGAN ${m.titel}`);
    fs.renameSync(teil, ziel);
  }
  fs.writeFileSync(path.join(aji.ordner, "animejanai.conf"), regeln.ajiKonfiguration());
  const tempo = await esrganMessen(aji, ffmpegExe, fortschritt);
  return { karte: aji.karte, tempo };
}

/*
 * Wie bei AnimeJaNai (ajiProbe): je Modell zwei Laengen auf 1080p-Testbild,
 * die Differenz zieht den Start ab. Gemerkt in tempo-realesrgan.json, solange
 * Laufzeit, Modelle und Karte gleich sind; zu langsam gemessen wird
 * hoechstens alle 6 Stunden nachgemessen, das Bessere bleibt.
 */
async function esrganMessen(aji, ffmpegExe, fortschritt = () => {}) {
  const { ordner, umgebung, exe } = aji;
  const modelle = regeln.REALESRGAN.modelle;
  const schluessel = [regeln.ANIMEJANAI.laufzeit.sha256, ...Object.values(modelle).map((m) => m.sha256), aji.karte || ""].join("|");
  const ablage = path.join(ordner, "tempo-realesrgan.json");
  let gemerkt = null;
  try {
    gemerkt = JSON.parse(fs.readFileSync(ablage, "utf8"));
    if (gemerkt.schluessel !== schluessel || !gemerkt.tempo) gemerkt = null;
  } catch { /* noch nicht gemessen */ }
  const frisch = gemerkt && Date.now() - Date.parse(gemerkt.am || 0) < 6 * 60 * 60 * 1000;
  if (gemerkt && (frisch || Object.keys(modelle).every((name) => (gemerkt.tempo[name] || 0) >= AJI_MIN_FPS))) return gemerkt.tempo;
  const eingaenge = AJI_PROBE_BILDER.map((n) => path.join(ordner, `esrgan-probe-${n}.mkv`));
  const ausgang = path.join(ordner, "esrgan-probe-aus.mkv");
  try {
    for (const [i, n] of AJI_PROBE_BILDER.entries()) {
      const bild = await ausfuehren(ffmpegExe, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
        "-i", "testsrc2=s=1920x1080:r=24", "-frames:v", String(n), "-c:v", "ffv1", eingaenge[i]], 60000);
      if (bild.fehler) throw new Error("Real-ESRGAN-Probe: kein Testbild");
    }
    fortschritt(`Messe Real-ESRGAN auf ${aji.karte || "der Karte"} …`);
    const tempo = {};
    for (const [name, m] of Object.entries(modelle)) {
      const kurz = await ajiAufrufen(exe, ordner, umgebung, eingaenge[0], ausgang, m.slot);
      const lang = await ajiAufrufen(exe, ordner, umgebung, eingaenge[1], ausgang, m.slot);
      // aji gibt ohne Modell still das Original weiter - das waere kein Tempo.
      if (!kurz.ok || !lang.ok || /no chain active/.test(lang.text)) { tempo[name] = 0; continue; }
      const extra = AJI_PROBE_BILDER[1] - AJI_PROBE_BILDER[0];
      const ms = lang.ms - kurz.ms;
      tempo[name] = Math.round(10 * (ms > 0 ? extra * 1000 / ms : AJI_PROBE_BILDER[1] * 1000 / lang.ms)) / 10;
      tempo[name] = Math.max(tempo[name], gemerkt?.tempo?.[name] || 0);
    }
    fs.writeFileSync(ablage, JSON.stringify({ schluessel, karte: aji.karte, tempo, am: new Date().toISOString() }, null, 2));
    return tempo;
  } finally {
    for (const datei of [...eingaenge, ausgang]) fs.rmSync(datei, { force: true });
  }
}

/*
 * Wie schnell AnimeJaNai auf dieser Karte ist (8.12.2026). "Laeuft" reicht
 * nicht: laut den Messungen der AnimeJaNai-Gemeinde (benchmarks.animejan.ai,
 * 1080p, verdoppelt) schafft eine RTX 4070 Balanced mit 56 und Performance mit
 * 96 Bildern je Sekunde, eine RTX 3050 aber nur 15 und 25 - Balanced ruckelt
 * dort, Performance nur knapp. Gemessen wird darum hier, auf 1080p-Testbild,
 * je Stufe zwei Laengen; die Differenz zieht den Start (~0,6 s) ab. Das
 * Ergebnis gilt fuer Karte und Programmstand und liegt in tempo.json.
 */
const AJI_PROBE_BILDER = [24, 96];

function ajiAufrufen(exe, ordner, umgebung, eingang, ausgang, slot) {
  return new Promise((fertig) => {
    const beginn = Date.now();
    execFile(exe, ["--input", eingang, "--output", ausgang, "--overwrite", "--conf", path.join(ordner, "animejanai.conf"),
      "--slot", String(slot), "--model-dir", path.join(ordner, "onnx"), "--backend", "cuda", "--vcodec", "hevc_nvenc",
      "--pix-fmt", "yuv420p", "--progress", "none"], { timeout: 180000, windowsHide: true, env: umgebung, maxBuffer: 4 * 1024 * 1024 },
    (fehler, aus, err) => fertig({ fehler, text: `${aus || ""}
${err || ""}`, ms: Date.now() - beginn,
      ok: !fehler && fs.existsSync(ausgang) && fs.statSync(ausgang).size >= 1000 }));
  });
}

async function ajiProbe(exe, ffmpegExe, ordner, umgebung, fortschritt = () => {}) {
  const eingaenge = AJI_PROBE_BILDER.map((n) => path.join(ordner, `probe-${n}.mkv`));
  const ausgang = path.join(ordner, "probe-aus.mkv");
  try {
    for (const [i, n] of AJI_PROBE_BILDER.entries()) {
      const bild = await ausfuehren(ffmpegExe, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
        "-i", "testsrc2=s=1920x1080:r=24", "-frames:v", String(n), "-c:v", "ffv1", eingaenge[i]], 60000);
      if (bild.fehler) return { ok: false, grund: "AnimeJaNai-Probe: kein Testbild" };
    }
    const { stufen } = regeln.ANIMEJANAI;
    // Erst: laeuft es ueberhaupt, und auf welcher Karte (aji nennt sie selbst)?
    const erster = await ajiAufrufen(exe, ordner, umgebung, eingaenge[0], ausgang, stufen.performance.slot);
    if (!erster.ok) {
      const zeile = erster.text.split(/\r?\n/).map((z) => z.trim()).filter((z) => z && !/^\[aji:\d\] backend cuda \(aji_trt\)/.test(z)).pop();
      return { ok: false, grund: `AnimeJaNai laeuft auf dieser Karte nicht (braucht NVIDIA ab RTX 30)${zeile ? `: ${zeile.slice(0, 160)}` : ""}` };
    }
    const karte = (/^GPU: (.+)$/m.exec(erster.text)?.[1] || "").trim();
    const schluessel = [regeln.ANIMEJANAI.laufzeit.sha256, regeln.ANIMEJANAI.modelle.sha256, karte].join("|");
    const ablage = path.join(ordner, "tempo.json");
    let gemerkt = null;
    try {
      gemerkt = JSON.parse(fs.readFileSync(ablage, "utf8"));
      if (gemerkt.schluessel !== schluessel || !gemerkt.tempo) gemerkt = null;
    } catch { /* noch nicht gemessen */ }
    // Schafft schon die gemerkte Messung jede Stufe, bleibt es dabei. Sonst neu
    // messen und das Bessere behalten: am 8.12.2026 lief beim Messen VALORANT
    // auf derselben Karte (47 %) - Balanced kam auf 24 statt 76 Bilder/s.
    // Einmal unter Last gemessen darf nicht fuer immer Performance heissen.
    // Eine wirklich langsame Karte misst so hoechstens alle 6 Stunden nach, nicht bei jedem Start.
    const frisch = gemerkt && Date.now() - Date.parse(gemerkt.am || 0) < 6 * 60 * 60 * 1000;
    if (gemerkt && (frisch || Object.keys(stufen).every((name) => (gemerkt.tempo[name] || 0) >= AJI_MIN_FPS))) {
      return { ok: true, karte, tempo: gemerkt.tempo };
    }
    fortschritt(`Messe AnimeJaNai auf ${karte || "der Karte"} …`);
    const tempo = {};
    for (const [name, stufe] of Object.entries(stufen)) {
      const kurz = await ajiAufrufen(exe, ordner, umgebung, eingaenge[0], ausgang, stufe.slot);
      const lang = await ajiAufrufen(exe, ordner, umgebung, eingaenge[1], ausgang, stufe.slot);
      if (!kurz.ok || !lang.ok) { tempo[name] = 0; continue; }
      const extra = AJI_PROBE_BILDER[1] - AJI_PROBE_BILDER[0];
      const ms = lang.ms - kurz.ms;
      tempo[name] = Math.round(10 * (ms > 0 ? extra * 1000 / ms : AJI_PROBE_BILDER[1] * 1000 / lang.ms)) / 10;
      tempo[name] = Math.max(tempo[name], gemerkt?.tempo?.[name] || 0);
    }
    fs.writeFileSync(ablage, JSON.stringify({ schluessel, karte, tempo, am: new Date().toISOString() }, null, 2));
    return { ok: true, karte, tempo };
  } finally {
    for (const datei of [...eingaenge, ausgang]) fs.rmSync(datei, { force: true });
  }
}

/**
 * Die Karte, die rechnet, und der Encoder dazu - fuer NVIDIA, AMD und Intel.
 *
 * Gelistet wird ueber Vulkan, denn dort laufen die Shader auf jeder Karte.
 * Eine dedizierte Karte geht vor der eingebauten. Der Encoder richtet sich
 * nach dem Hersteller (NVENC, AMF, Quick Sync) und wird mit einem kurzen
 * Probelauf geprueft; geht keiner, bleibt der Vulkan-Encoder als Rueckfall.
 * Bei NVIDIA wird die NVENC-Nummer ueber den Namen zugeordnet - beide
 * Zaehlungen sind unabhaengig.
 */
async function gpuWaehlen(exe, { ausser = [] } = {}) {
  const vk = await ausfuehren(exe, ["-hide_banner", "-v", "verbose", "-init_hw_device", "vulkan=vk:0",
    "-f", "lavfi", "-i", "nullsrc", "-frames", "1", "-f", "null", "-"]);
  const karten = [...vk.text.matchAll(/^\[Vulkan[^\]]*\]\s+(\d+): (.+?) \((discrete|integrated|virtual|cpu|other)\)/gm)]
    .map((t) => ({ vulkan: t[1], name: t[2], art: t[3], hersteller: regeln.hersteller(t[2]) }))
    .filter((k) => k.art === "discrete" || k.art === "integrated")
    .filter((k) => !ausser.includes(k.vulkan));
  if (!karten.length) return null;
  // Dediziert vor eingebaut; bei mehreren dedizierten zaehlt die Reihenfolge
  // von Vulkan (die staerkste steht bei NVIDIA vorn, siehe Messung 7.12.2026).
  karten.sort((a, b) => (a.art === "discrete" ? 0 : 1) - (b.art === "discrete" ? 0 : 1));
  let ohnePlacebo = null;
  for (const karte of karten) {
    let nvenc = 0;
    if (karte.hersteller === "nvidia") {
      const nv = await ausfuehren(exe, ["-hide_banner", "-f", "lavfi", "-i", "nullsrc=s=256x256", "-frames", "1",
        "-c:v", "hevc_nvenc", "-gpu", "list", "-f", "null", "-"]);
      const treffer = [...nv.text.matchAll(/GPU #(\d+) - < (.+?) >/g)].find((t) => t[2] === karte.name);
      if (treffer) nvenc = Number(treffer[1]);
    }
    for (const encoder of [regeln.ENCODER_JE_HERSTELLER[karte.hersteller], "hevc_vulkan"].filter(Boolean)) {
      // Mit libplacebo, wie im echten Lauf: am 8.12.2026 kodierte die RTX 4070
      // einwandfrei, aber libplacebo bekam dort keinen Speicher mehr
      // (VK_ERROR_OUT_OF_DEVICE_MEMORY im kleinen gemeinsamen Bereich) - die
      // RTX 3050 daneben ging.
      const probe = await ausfuehren(exe, ["-hide_banner", "-loglevel", "error", "-init_hw_device", `vulkan=vk:${karte.vulkan}`,
        "-filter_hw_device", "vk",
        "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=24", "-frames:v", "24",
        "-vf", encoder === "hevc_vulkan" ? "libplacebo=w=1920:h=1080:format=nv12,hwupload" : "libplacebo=w=1920:h=1080:format=yuv420p",
        ...regeln.encoderArgumente(encoder, { gpu: nvenc, bitrate: "4M", gop: 24 }), "-f", "null", "-"], 30000);
      if (!probe.fehler) return { name: karte.name, hersteller: karte.hersteller, vulkan: karte.vulkan, nvenc, encoder, placebo: true };
    }
    // Kodieren ohne libplacebo: reicht fuer AnimeJaNai (und dessen Linien).
    const encoder = regeln.ENCODER_JE_HERSTELLER[karte.hersteller];
    if (!ohnePlacebo && encoder) {
      const probe = await ausfuehren(exe, ["-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=24", "-frames:v", "24",
        ...regeln.encoderArgumente(encoder, { gpu: nvenc, bitrate: "4M", gop: 24 }), "-f", "null", "-"], 30000);
      if (!probe.fehler) ohnePlacebo = { name: karte.name, hersteller: karte.hersteller, vulkan: karte.vulkan, nvenc, encoder, placebo: false };
    }
  }
  /*
   * Mit nur einer Karte am Bildschirm und ohne Resizable BAR ist das kleine
   * Speicherfenster oft voll (gemessen 8.12.2026: 227 von 256 MB, ELFIX zu).
   * Dann gibt es kein Anime4K vom PC, aber AnimeJaNai braucht kein Vulkan.
   */
  return ohnePlacebo;
}

/* ------------------------------------------------------------ Firewall */

const FIREWALL_NAME = "ELFIX Hochrechner";

/**
 * Die Freigabe in der Windows-Firewall.
 *
 * Gemessen am 7.12.2026: im privaten Profil blockiert Windows eingehend, und
 * die Rueckfrage war abgeschaltet - der Fernseher lief still in eine
 * Zeitueberschreitung. Freigegeben wird eng: nur dieses Programm, nur die
 * beiden Ports, nur privates Netz, nur aus dem eigenen Subnetz. Anlegen
 * braucht Adminrechte; Windows fragt dafuer selbst (UAC).
 */
async function firewallVorhanden(programm) {
  if (process.platform !== "win32") return true;
  // Die Pfade werden hier verglichen, nicht in PowerShell: dort lieferte der
  // Vergleich ueber execFile 0, obwohl die Regel dastand.
  const liste = await ausfuehren("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    `Get-NetFirewallRule -DisplayName '${FIREWALL_NAME}*' -ErrorAction SilentlyContinue | Get-NetFirewallApplicationFilter | ForEach-Object { $_.Program }`]);
  const ziel = path.resolve(programm).toLowerCase();
  return String(liste.text).split(String.fromCharCode(10)).map((z) => z.trim()).filter(Boolean)
    .filter((z) => path.resolve(z).toLowerCase() === ziel).length >= 2;
}

async function firewallFreigeben(programm, ordner) {
  if (process.platform !== "win32" || await firewallVorhanden(programm)) return true;
  fs.mkdirSync(ordner, { recursive: true });
  const skript = path.join(ordner, "firewall-freigabe.ps1");
  const p = programm.replace(/'/g, "''");
  fs.writeFileSync(skript, [
    `Get-NetFirewallRule -DisplayName '${FIREWALL_NAME}*' -ErrorAction SilentlyContinue | Remove-NetFirewallRule`,
    `New-NetFirewallRule -DisplayName '${FIREWALL_NAME} (TCP)' -Direction Inbound -Action Allow -Program '${p}' -Protocol TCP -LocalPort ${regeln.PORT} -Profile Private -RemoteAddress LocalSubnet | Out-Null`,
    `New-NetFirewallRule -DisplayName '${FIREWALL_NAME} (UDP)' -Direction Inbound -Action Allow -Program '${p}' -Protocol UDP -LocalPort ${regeln.SUCH_PORT} -Profile Private -RemoteAddress LocalSubnet | Out-Null`
  ].join("\r\n"), "utf8");
  await ausfuehren("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File','"${skript.replace(/'/g, "''")}"')`], 180000);
  fs.rmSync(skript, { force: true });
  return firewallVorhanden(programm);
}

/* ------------------------------------------------------- Quelle aufloesen */

async function textHolen(abruf, adresse, referer) {
  const antwort = await abruf(adresse, { headers: { "user-agent": AGENT, ...(referer ? { referer } : {}) }, redirect: "follow" });
  return { url: antwort.url || adresse, status: antwort.status, text: await antwort.text() };
}

/**
 * Von der Folgenseite zur besten HLS-Variante - derselbe Weg wie der eigene
 * Player ohne Browser (direktquelle.js): Hoster waehlen, Weiterleitungen
 * folgen, VOE entschluesseln.
 */
async function quelleAufloesen(abruf, folge, fassung) {
  const seite = await textHolen(abruf, folge);
  const hoster = regeln.hosterWaehlen(regeln.hosterAusSeite(seite.text, seite.url), fassung);
  if (!hoster) throw new Error("Kein VOE- oder Vidmoly-Hoster auf der Seite");
  let station = await textHolen(abruf, hoster.adresse, `${new URL(seite.url).origin}/`);
  for (let i = 0; i < 3; i++) {
    const weiter = direktquelle.weiterleitung(station.text, station.url);
    if (!weiter) break;
    station = await textHolen(abruf, weiter, `${new URL(station.url).origin}/`);
  }
  const ergebnis = direktquelle.aufloesen(station.text, station.url);
  const quellen = Array.isArray(ergebnis) ? ergebnis : ergebnis?.quellen || [];
  const beste = direktquelle.besteQuelle(quellen);
  const master = beste?.adresse || beste?.url || "";
  if (!master) throw new Error(`${hoster.hoster}: keine Quelle gefunden`);
  const referer = `${new URL(station.url).origin}/`;
  const masterText = await textHolen(abruf, master, referer);
  const variante = regeln.besteVariante(masterText.text, masterText.url, fassung || hoster.sprache)
    || { adresse: masterText.url, breite: 0, hoehe: 0 };
  const medien = variante.adresse === masterText.url ? masterText : await textHolen(abruf, variante.adresse, referer);
  const dauer = regeln.laufzeit(medien.text);
  if (!(dauer > 0)) throw new Error("Laufzeit der Quelle unbekannt");
  return { ...variante, referer, dauer, hoster: hoster.hoster, sprache: hoster.sprache };
}

/* ------------------------------------------------------------ Der Dienst */

class Hochrechner {
  /**
   * @param {object} o
   * @param {string} o.ordner          Arbeitsordner (ffmpeg, Sitzungen)
   * @param {() => string} o.zugang    Ausweis aus dem Geraeteabgleich
   * @param {Function} [o.abruf]       fetch fuer Folgenseite und Hoster
   * @param {Function} [o.log]
   */
  constructor({ ordner, zugang, abruf = fetch, log = () => {}, programm = "" }) {
    this.ordner = ordner;
    this.programm = programm;
    this.zugang = zugang;
    this.abruf = abruf;
    this.log = log;
    this.exe = "";
    this.gpu = null;
    this.sitzungen = new Map();
    this.server = null;
    this.suche = null;
    this.zustand = "aus";
    this.grund = "";
    // Gewuenschtes Verfahren; AnimeJaNai gilt erst, wenn es bereitsteht.
    this.wunsch = { verfahren: "anime4k", stufe: "balanced", linien: true };
    this.aji = null;
    this.ajiGrund = "";
    this.ajiLaeuft = null;
    this.esrgan = null;
    this.esrganGrund = "";
    this.esrganLaeuft = null;
    // Fuer den eigenen Player am selben Rechner (8.12.2026: AnimeJaNai auch am
    // Desktop): ein Ausweis, der nur in diesem Prozess lebt und nur ueber die
    // Schleife gilt. Damit geht es auch ohne Geraeteabgleich.
    this.lokalZugang = crypto.randomBytes(24).toString("hex");
    this.freigabeGeprueft = false;
  }

  /*
   * Die Firewall-Freigabe braucht nur der Fernseher. Laeuft der Dienst allein
   * fuer den Player am Rechner, wird Windows nicht gefragt.
   */
  async freigabePruefen(fortschritt = () => {}) {
    if (!this.programm || this.freigabeGeprueft || this.zustand !== "bereit") return;
    this.freigabeGeprueft = true;
    fortschritt("Frage Windows nach der Freigabe im Heimnetz …");
    const frei = await firewallFreigeben(this.programm, this.ordner).catch(() => false);
    // Ohne Freigabe laeuft der Dienst trotzdem - vielleicht ist die
    // Firewall ohnehin aus. Der Hinweis sagt, woran es sonst liegt.
    if (!frei) this.grund = "Windows-Firewall: keine Freigabe – der Fernseher erreicht den PC vermutlich nicht.";
  }

  verfahrenAktiv() {
    if (this.wunsch.verfahren === "realesrgan" && this.esrgan && this.esrganModellWaehlen(this.wunsch.stufe)) return "realesrgan";
    return this.wunsch.verfahren === "animejanai" && this.aji && this.ajiStufeWaehlen(this.wunsch.stufe) ? "animejanai" : "anime4k";
  }

  /*
   * Das gewuenschte Real-ESRGAN-Modell, wenn diese Karte es sicher in
   * Echtzeit schafft; sonst das schnellere Anime-Modell; sonst keins.
   */
  esrganModellWaehlen(wunsch, ohneModellwechsel = false) {
    const modell = regeln.esrganModell(wunsch);
    const tempo = this.esrgan?.tempo;
    if (!tempo) return modell;
    if ((tempo[modell] || 0) >= AJI_MIN_FPS) return modell;
    return !ohneModellwechsel && (tempo.anime || 0) >= AJI_MIN_FPS ? "anime" : null;
  }

  esrganTempoGrund(wunsch, ohneModellwechsel = false) {
    const tempo = this.esrgan?.tempo;
    if (!tempo) return "";
    const modell = regeln.esrganModell(wunsch);
    const gewaehlt = this.esrganModellWaehlen(modell, ohneModellwechsel);
    const karte = this.esrgan.karte || "dieser Karte";
    const titel = regeln.REALESRGAN.modelle[modell].titel;
    if (!gewaehlt) return `Real-ESRGAN ist auf ${karte} zu langsam (${titel} ${tempo[modell] || 0} Bilder/s, braucht ${AJI_MIN_FPS})`;
    if (gewaehlt !== modell) return `Real-ESRGAN ${titel} ist auf ${karte} zu langsam (${tempo[modell] || 0} Bilder/s) – es rechnet Anime`;
    return "";
  }

  /*
   * Die gewuenschte Stufe, wenn diese Karte sie sicher in Echtzeit schafft;
   * sonst Performance; sonst keine (dann rechnet Anime4K). Ohne Messung gilt
   * der Wunsch.
   */
  ajiStufeWaehlen(wunsch) {
    const tempo = this.aji?.tempo;
    const stufe = regeln.ajiStufe(wunsch);
    if (!tempo) return stufe;
    if ((tempo[stufe] || 0) >= AJI_MIN_FPS) return stufe;
    return (tempo.performance || 0) >= AJI_MIN_FPS ? "performance" : null;
  }

  /** Warum nicht (ganz) wie gewuenscht - fuer die Einstellungen. */
  ajiTempoGrund(wunsch) {
    const tempo = this.aji?.tempo;
    if (!tempo) return "";
    const stufe = regeln.ajiStufe(wunsch);
    const gewaehlt = this.ajiStufeWaehlen(stufe);
    const karte = this.aji.karte || "dieser Karte";
    const titel = regeln.ANIMEJANAI.stufen[stufe].titel;
    if (!gewaehlt) {
      return `AnimeJaNai ist auf ${karte} zu langsam (Performance ${tempo.performance || 0} Bilder/s, braucht ${AJI_MIN_FPS})`;
    }
    if (gewaehlt !== stufe) return `${titel} ist auf ${karte} zu langsam (${tempo[stufe] || 0} Bilder/s) – es rechnet Performance`;
    return "";
  }

  status() {
    return { zustand: this.zustand, grund: this.grund, gpu: this.gpu?.name || "", port: regeln.PORT,
      verfahren: this.verfahrenAktiv(), wunsch: this.wunsch.verfahren, stufe: this.wunsch.stufe, linien: this.wunsch.linien,
      stufeAktiv: this.wunsch.verfahren === "animejanai" ? this.ajiStufeWaehlen(this.wunsch.stufe)
        : this.wunsch.verfahren === "realesrgan" ? this.esrganModellWaehlen(this.wunsch.stufe) : null,
      verfahrenGrund: this.wunsch.verfahren === "animejanai" ? (this.ajiGrund || this.ajiTempoGrund(this.wunsch.stufe))
        : this.wunsch.verfahren === "realesrgan" ? (this.esrganGrund || this.esrganTempoGrund(this.wunsch.stufe)) : "",
      sitzungen: [...this.sitzungen.values()].map((s) => ({ titel: s.titel, ab: s.lauf?.ab ?? null })) };
  }

  /**
   * Verfahren waehlen. AnimeJaNai wird bei Bedarf geladen und probiert; bis
   * dahin (oder wenn es nicht geht) rechnet Anime4K weiter. Laufende
   * Sitzungen behalten ihr Verfahren - die naechste Folge nimmt das neue.
   */
  async verfahrenSetzen({ verfahren, stufe, linien = true } = {}, fortschritt = () => {}) {
    const art = regeln.verfahrenNormalisieren(verfahren);
    this.wunsch = { verfahren: art, stufe: art === "realesrgan" ? regeln.esrganModell(stufe) : regeln.ajiStufe(stufe), linien: linien !== false };
    if (this.wunsch.verfahren === "animejanai" && this.zustand === "bereit") await this.ajiVorbereiten(fortschritt);
    if (this.wunsch.verfahren === "realesrgan" && this.zustand === "bereit") await this.esrganVorbereiten(fortschritt);
    return this.status();
  }

  /*
   * Liegt das Verfahren schon bereit (geladen oder auf der Platte)? Sonst
   * stuende der Player beim ersten Mal minutenlang leer (AnimeJaNai ~185 MB).
   */
  verfahrenGeladen(art) {
    const ajiOrdner = path.join(this.ordner, "animejanai");
    const aji = Boolean(this.aji) || animejanaiVorhanden(ajiOrdner);
    if (art === "realesrgan") return aji && (Boolean(this.esrgan) || realesrganVorhanden(ajiOrdner));
    return aji;
  }

  verfahrenVorbereiten(art, fortschritt = () => {}) {
    return art === "realesrgan" ? this.esrganVorbereiten(fortschritt) : this.ajiVorbereiten(fortschritt);
  }

  /*
   * Real-ESRGAN: erst die AnimeJaNai-Laufzeit, dann die beiden Modelle samt
   * Messung. Gemerkt wird nur, solange die Modelle wirklich daliegen (ohne
   * rechnet aji still nichts).
   */
  esrganVorbereiten(fortschritt = () => {}) {
    if (this.esrgan && this.aji && realesrganVorhanden(this.aji.ordner)) return Promise.resolve(this.esrgan);
    if (this.esrganLaeuft) return this.esrganLaeuft;
    this.esrgan = null;
    this.esrganGrund = "";
    this.esrganLaeuft = (async () => {
      const aji = await this.ajiVorbereiten(fortschritt);
      if (!aji) throw new Error(`braucht die AnimeJaNai-Laufzeit: ${this.ajiGrund || "nicht bereit"}`);
      this.esrgan = await realesrganBereitstellen(aji, { abruf: this.abruf, fortschritt, ffmpegExe: this.exe });
      const tempo = this.esrgan.tempo || {};
      this.log(`[ELFIX HOCHRECHNER] Real-ESRGAN bereit auf ${this.esrgan.karte || "?"}: Anime ${tempo.anime ?? "?"}, Allgemein ${tempo.allgemein ?? "?"} Bilder/s (1080p -> 4K)`);
      return this.esrgan;
    })().catch((fehler) => {
      this.esrganGrund = `Real-ESRGAN nicht bereit: ${String(fehler.message || fehler)}`;
      this.log(`[ELFIX HOCHRECHNER] ${this.esrganGrund}`);
      return null;
    }).finally(() => { this.esrganLaeuft = null; });
    return this.esrganLaeuft;
  }

  ajiVorbereiten(fortschritt = () => {}) {
    if (this.aji) return Promise.resolve(this.aji);
    if (this.ajiLaeuft) return this.ajiLaeuft;
    this.ajiGrund = "";
    this.ajiLaeuft = (async () => {
      // aji rechnet auf CUDA-Geraet 0 - unabhaengig von der Karte fuer Anime4K.
      this.aji = await animejanaiBereitstellen(path.join(this.ordner, "animejanai"),
        { abruf: this.abruf, fortschritt, ffmpegExe: this.exe });
      const tempo = this.aji.tempo || {};
      this.log(`[ELFIX HOCHRECHNER] AnimeJaNai bereit auf ${this.aji.karte || "?"}: Performance ${tempo.performance ?? "?"}, Balanced ${tempo.balanced ?? "?"} Bilder/s (1080p)`);
      if (!this.ajiStufeWaehlen("performance")) this.log(`[ELFIX HOCHRECHNER] ${this.ajiTempoGrund("performance")} - weiter mit Anime4K`);
      return this.aji;
    })().catch((fehler) => {
      this.ajiGrund = String(fehler.message || fehler);
      this.log(`[ELFIX HOCHRECHNER] AnimeJaNai nicht bereit: ${this.ajiGrund} - weiter mit Anime4K`);
      return null;
    }).finally(() => { this.ajiLaeuft = null; });
    return this.ajiLaeuft;
  }

  async einschalten(fortschritt = () => {}) {
    if (this.server) return this.status();
    this.zustand = "startet";
    try {
      this.exe = await ffmpegBereitstellen(path.join(this.ordner, "ffmpeg"), { abruf: this.abruf, fortschritt });
      this.gpu = await gpuWaehlen(this.exe);
      if (!this.gpu) throw new Error("Keine Grafikkarte gefunden, die hochrechnen und kodieren kann");
      this.shaderOrdner = path.join(this.ordner, "shader");
      fs.mkdirSync(this.shaderOrdner, { recursive: true });
      await this.lauschen();
      this.zustand = "bereit";
      this.grund = "";
      await this.freigabePruefen(fortschritt);
      this.log(`[ELFIX HOCHRECHNER] bereit auf Port ${regeln.PORT} mit ${this.gpu.name} (${this.gpu.encoder})${this.gpu.placebo === false ? " - ohne Anime4K, libplacebo bekommt keinen Vulkan-Speicher" : ""}`);
      // Anime4K laeuft schon; AnimeJaNai kommt dazu, sobald es geladen ist.
      if (this.wunsch.verfahren === "animejanai") await this.ajiVorbereiten(fortschritt);
    } catch (fehler) {
      this.zustand = "fehler";
      this.grund = String(fehler.message || fehler);
      this.log(`[ELFIX HOCHRECHNER] nicht gestartet: ${this.grund}`);
      await this.ausschalten({ behalteGrund: true });
    }
    return this.status();
  }

  async ausschalten({ behalteGrund = false } = {}) {
    for (const id of [...this.sitzungen.keys()]) this.sitzungBeenden(id);
    if (this.server) await new Promise((fertig) => this.server.close(() => fertig()));
    this.server = null;
    try { this.suche?.close(); } catch { /* schon zu */ }
    this.suche = null;
    if (!behalteGrund) { this.zustand = "aus"; this.grund = ""; }
  }

  lauschen() {
    return new Promise((fertig, fehler) => {
      const server = http.createServer((anfrage, antwort) => {
        this.bedienen(anfrage, antwort).catch((f) => {
          if (!antwort.headersSent) this.senden(antwort, 500, { fehler: String(f.message || f) });
          else antwort.destroy();
        });
      });
      server.on("error", fehler);
      server.listen(regeln.PORT, "0.0.0.0", () => {
        this.server = server;
        const suche = dgram.createSocket({ type: "udp4", reuseAddr: true });
        suche.on("message", (nachricht, absender) => {
          if (!regeln.istHeimnetz(absender.address)) return;
          const antwortText = regeln.suchAntwort(this.zugang(), nachricht.toString("utf8"));
          if (antwortText) suche.send(antwortText, absender.port, absender.address);
        });
        let gebunden = false;
        suche.on("error", (f) => {
          this.log(`[ELFIX HOCHRECHNER] Suche: ${f.message}`);
          // Vor dem Binden heisst ein Fehler: der Suchport ist belegt. Bisher
          // wurde das nur geloggt - das Versprechen blieb offen, einschalten()
          // und damit jedes spaetere syncHochrechner() hingen fuer immer, und
          // der Player wartete endlos auf "AnimeJaNai startet". Jetzt ist es ein
          // gewoehnlicher Startfehler (ausschalten() schliesst den TCP-Server).
          if (gebunden) return;
          try { suche.close(); } catch { /* schon zu */ }
          fehler(f);
        });
        suche.bind(regeln.SUCH_PORT, () => { gebunden = true; this.suche = suche; fertig(); });
      });
    });
  }

  senden(antwort, status, wert, kopf = {}) {
    const text = typeof wert === "string" ? wert : JSON.stringify(wert);
    antwort.writeHead(status, { "content-type": typeof wert === "string" ? "application/vnd.apple.mpegurl" : "application/json",
      "cache-control": "no-store", ...kopf });
    antwort.end(text);
  }

  async bedienen(anfrage, antwort) {
    if (!regeln.istHeimnetz(anfrage.socket.remoteAddress)) return this.senden(antwort, 403, { fehler: "nur Heimnetz" });
    const schleife = /^(?:::1|(?:::ffff:)?127\.0\.0\.1)$/.test(String(anfrage.socket.remoteAddress || ""));
    const url = new URL(anfrage.url, "http://hochrechner");
    // Interne Quelle fuer ffmpeg: nur ueber Loopback und das zufaellige Token
    // der Sitzung. Master-Liste, Medienlisten des Quellenpuffers und dessen Stuecke.
    const intern = /^\/quelle\/([0-9a-f]{32})(?:\.m3u8|\/(bild|ton)\.m3u8|\/(bild|ton)\/(init|\d{1,6})\.[a-z0-9]{2,4})$/.exec(url.pathname);
    if (intern && anfrage.method === "GET" && schleife) {
      const sitzung = [...this.sitzungen.values()].find((s) => s.manifestToken === intern[1]);
      if (!sitzung) return this.senden(antwort, 404, { fehler: "Quelle unbekannt" });
      const praefix = `/quelle/${intern[1]}`;
      if (intern[2]) {
        const liste = sitzung.puffer?.liste(intern[2], praefix);
        return liste ? this.senden(antwort, 200, liste) : this.senden(antwort, 404, { fehler: "Spur unbekannt" });
      }
      if (intern[3]) {
        if (!sitzung.puffer) return this.senden(antwort, 404, { fehler: "kein Puffer" });
        try {
          const roh = await sitzung.puffer.stueck(intern[3], intern[4]);
          antwort.writeHead(200, { "content-type": sitzung.puffer.art(intern[3], intern[4]), "content-length": roh.length,
            "cache-control": "no-store" });
          return antwort.end(roh);
        } catch (fehler) {
          return this.senden(antwort, 502, { fehler: String(fehler?.message || fehler) });
        }
      }
      return sitzung.manifest ? this.senden(antwort, 200, sitzung.manifest)
        : this.senden(antwort, 404, { fehler: "Quelle unbekannt" });
    }
    const lokal = schleife && regeln.zugangPruefen(this.lokalZugang, anfrage.headers["x-elfix-zugang"]);
    if (!lokal && !regeln.zugangPruefen(this.zugang(), anfrage.headers["x-elfix-zugang"])) {
      return this.senden(antwort, 401, { fehler: "kein Zugang" });
    }
    if (anfrage.method === "GET" && url.pathname === "/status") return this.senden(antwort, 200, { ok: true, ...this.status() });
    if (anfrage.method === "POST" && url.pathname === "/sitzung") {
      const auftrag = JSON.parse(await this.lesen(anfrage) || "{}");
      return this.senden(antwort, 200, await this.sitzungAnlegen(auftrag));
    }
    const pfad = /^\/s\/([0-9a-f]{16})\/(index\.m3u8|stueck(\d{5})\.ts)$/.exec(url.pathname);
    const loeschen = /^\/s\/([0-9a-f]{16})$/.exec(url.pathname);
    if (anfrage.method === "DELETE" && loeschen) {
      this.sitzungBeenden(loeschen[1]);
      return this.senden(antwort, 200, { ok: true });
    }
    if (anfrage.method === "GET" && pfad) {
      const sitzung = this.sitzungen.get(pfad[1]);
      if (!sitzung) return this.senden(antwort, 404, { fehler: "Sitzung unbekannt" });
      sitzung.zuletzt = Date.now();
      if (pfad[2] === "index.m3u8") return this.senden(antwort, 200, regeln.playlist(sitzung.quelle.dauer));
      return this.stueckSenden(sitzung, Number(pfad[3]), antwort);
    }
    return this.senden(antwort, 404, { fehler: "unbekannt" });
  }

  lesen(anfrage) {
    return new Promise((fertig, fehler) => {
      let text = "";
      anfrage.on("data", (teil) => { text += teil; if (text.length > 65536) anfrage.destroy(); });
      anfrage.on("end", () => fertig(text));
      anfrage.on("error", fehler);
    });
  }

  /*
   * Der Desktop-Player gibt seine eigene Wahl vor. Der Fernseher meldet den
   * Inhaltstyp, damit Realserien das dafür vorgesehene Modell bekommen.
   */
  async sitzungAnlegen({ url, start = 0, bild = {}, fassung = "", titel = "", wahl = null, vorrat = false, inhalt = "" }) {
    if (this.zustand !== "bereit") throw new Error("Hochrechner nicht bereit");
    if (!/^https?:\/\//.test(String(url || ""))) throw new Error("Folgenadresse fehlt");
    if (!wahl && inhalt === "realfilm") {
      // Der Fernseher soll beim ersten Download die Folge schon direkt öffnen können.
      if (!this.verfahrenGeladen("realesrgan")) {
        const grund = this.esrganGrund || "Real-ESRGAN wird auf dem PC vorbereitet";
        void this.esrganVorbereiten();
        throw new Error(grund);
      }
      wahl = { verfahren: "realesrgan", stufe: "allgemein", ohneModellwechsel: true, linien: false };
    }
    const art = wahl ? regeln.verfahrenNormalisieren(wahl.verfahren) : this.wunsch.verfahren;
    const w = wahl ? { verfahren: art, stufe: art === "realesrgan" ? regeln.esrganModell(wahl.stufe) : regeln.ajiStufe(wahl.stufe),
      linien: wahl.linien !== false, ohneModellwechsel: wahl.ohneModellwechsel === true } : this.wunsch;
    if (w.verfahren === "animejanai" && !this.aji) await this.ajiVorbereiten();
    // Real-ESRGAN: ohne Modell, Laufzeit oder Tempo gibt es kein Ersatzverfahren
    // hier - der Player rechnet dann selbst (FSR/RTX/Anime4K).
    let esrganWahl = null;
    if (w.verfahren === "realesrgan") {
      await this.esrganVorbereiten();
      esrganWahl = this.esrgan ? this.esrganModellWaehlen(w.stufe, w.ohneModellwechsel) : null;
      if (!esrganWahl) throw new Error(this.esrganGrund || this.esrganTempoGrund(w.stufe, w.ohneModellwechsel) || "Real-ESRGAN nicht bereit");
    }
    const quelle = await quelleAufloesen(this.abruf, url, fassung);
    const bildBreite = Number(bild.breite) || 3840;
    const bildHoehe = Number(bild.hoehe) || 2160;
    let ziel, namen, shaderDatei = "", verfahren;
    /*
     * Ohne libplacebo (eine Karte am Bildschirm, ohne Resizable BAR) gibt es
     * kein Anime4K vom PC. Ist AnimeJaNai schon da und schnell genug, bekommt
     * der Fernseher es als Ersatz - Performance mit dunklen Linien, die dem
     * Anime4K-Bild am naechsten kommen. Geladen wird dafuer nichts (9.12.2026).
     */
    let ersatz = false;
    if (w.verfahren === "anime4k" && this.gpu.placebo === false) {
      if (!this.aji && animejanaiVorhanden(path.join(this.ordner, "animejanai"))) await this.ajiVorbereiten();
      ersatz = Boolean(this.aji && this.ajiStufeWaehlen("performance"));
    }
    // Nur eine Stufe, die diese Karte sicher in Echtzeit schafft (ajiTempo).
    const ajiStufe = w.verfahren === "animejanai" && this.aji ? this.ajiStufeWaehlen(w.stufe)
      : ersatz ? this.ajiStufeWaehlen("performance") : null;
    if (esrganWahl) {
      const modell = regeln.REALESRGAN.modelle[esrganWahl];
      const fps = await this.bildrateHolen(quelle);
      const esrganZiel = regeln.esrganZiel(quelle.breite || 1920, quelle.hoehe || 1080, bildBreite, bildHoehe);
      namen = [`Real-ESRGAN ${modell.titel}`];
      verfahren = { art: "animejanai", stufe: `esrgan-${esrganWahl}`, fps, zurueck: esrganZiel.zurueck || 0, titel: namen[0], linien: false };
      ziel = { breite: esrganZiel.breite, hoehe: esrganZiel.hoehe };
    } else if (ajiStufe) {
      const stufe = regeln.ANIMEJANAI.stufen[ajiStufe];
      const linien = w.linien;
      // Mit dunklen Linien setzt das letzte Glied die Schluesselbilder selbst -
      // die Bildrate braucht es nur fuer die feste GOP ohne sie.
      const fps = linien ? 24 : await this.bildrateHolen(quelle);
      ziel = regeln.ajiZiel(quelle.breite || 1920, quelle.hoehe || 1080, bildBreite, bildHoehe);
      namen = [`AnimeJaNai V3.1 ${stufe.titel}${linien ? " + dunkle Linien" : ""}`];
      verfahren = { art: "animejanai", stufe: ajiStufe, fps, zurueck: ziel.zurueck || 0, titel: namen[0], linien };
      ziel = { breite: ziel.breite, hoehe: ziel.hoehe };
    } else {
      if (this.gpu.placebo === false) {
        throw new Error(`Anime4K braucht Vulkan-Speicher, den ${this.gpu.name} gerade nicht hergibt - AnimeJaNai als Verfahren waehlen hilft`);
      }
      ziel = regeln.zielGroesse(quelle.breite || 1920, quelle.hoehe || 1080, bildBreite, bildHoehe);
      namen = regeln.stufen(ziel.breite, ziel.hoehe, quelle.breite || ziel.breite, quelle.hoehe || ziel.hoehe);
      shaderDatei = path.join(this.shaderOrdner, `${namen.join("-")}.glsl`);
      if (!fs.existsSync(shaderDatei)) fs.writeFileSync(shaderDatei, regeln.glsl(namen));
      verfahren = { art: "anime4k", titel: "Anime4K Qualität" };
    }
    // Hoechstens zwei Sitzungen: eine neue Folge beendet die aelteste.
    while (this.sitzungen.size >= 2) this.sitzungBeenden([...this.sitzungen.keys()][0]);
    const id = crypto.randomBytes(8).toString("hex");
    // ffmpeg liest die Quelle ueber den Quellenpuffer von 127.0.0.1 (siehe
    // quellenpuffer.js). Kann der Puffer sie nicht tragen, direkt wie bisher.
    const manifestToken = crypto.randomBytes(16).toString("hex");
    const lokal = `http://127.0.0.1:${this.server.address().port}/quelle/${manifestToken}`;
    let puffer = new Quellenpuffer({ abruf: this.abruf, referer: quelle.referer, agent: AGENT,
      spuren: { bild: quelle.adresse, ...(quelle.tonAdresse ? { ton: quelle.tonAdresse } : {}) } });
    try {
      await puffer.vorbereiten();
    } catch (fehler) {
      this.log(`[ELFIX HOCHRECHNER] Quellenpuffer aus (${String(fehler?.message || fehler)}) - direkt vom Hoster`);
      puffer.beenden();
      puffer = null;
    }
    const manifest = !quelle.tonAdresse ? ""
      : puffer ? regeln.masterMitTon({ adresse: `${lokal}/bild.m3u8`, tonAdresse: `${lokal}/ton.m3u8`, bandbreite: quelle.bandbreite })
        : regeln.masterMitTon(quelle);
    const ffmpegQuelle = manifest ? `${lokal}.m3u8` : puffer ? `${lokal}/bild.m3u8` : quelle.adresse;
    const ordner = path.join(this.ordner, "sitzungen", id);
    fs.mkdirSync(ordner, { recursive: true });
    const sitzung = { id, ordner, quelle, ffmpegQuelle, manifest, manifestToken, puffer, ziel, shaderDatei, verfahren, titel: String(titel || url).slice(0, 120),
      lauf: null, zuletzt: Date.now(), vorrat: vorrat === true };
    this.sitzungen.set(id, sitzung);
    this.laufStarten(sitzung, Math.max(0, Math.floor((Number(start) || 0) / regeln.STUECK_S)));
    sitzung.leerlauf = setInterval(() => {
      // Vorgerechnete naechste Folge: bis zu fuenf Minuten ohne Abruf (Abspann, Countdown).
      if (Date.now() - sitzung.zuletzt > (sitzung.vorrat ? 5 * 60 * 1000 : LEERLAUF_MS)) this.sitzungBeenden(id);
    }, 15000);
    this.log(`[ELFIX HOCHRECHNER] ${sitzung.titel}: ${quelle.hoster} ${quelle.breite}x${quelle.hoehe} -> ${ziel.breite}x${ziel.hoehe} (${namen.join(" + ")})`);
    return { id, playlist: `/s/${id}/index.m3u8`, dauer: quelle.dauer, ziel, quelle: { breite: quelle.breite, hoehe: quelle.hoehe },
      hoster: quelle.hoster, sprache: quelle.sprache, stufen: namen, verfahren: verfahren.titel };
  }

  /** Bildrate der Quelle fuer die feste GOP der AnimeJaNai-Kette; 24, wenn unbekannt. */
  async bildrateHolen(quelle) {
    const ffprobe = path.join(path.dirname(this.exe), "ffprobe.exe");
    const kopf = `Referer: ${quelle.referer}\r\nUser-Agent: ${AGENT}\r\n`;
    const aus = await ausfuehren(ffprobe, ["-v", "error", "-headers", kopf, "-rw_timeout", "6000000",
      "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate,r_frame_rate", "-of", "json", quelle.adresse], 20000);
    try {
      const strom = JSON.parse(aus.text.slice(aus.text.indexOf("{"))).streams?.[0] || {};
      return regeln.bildrate(strom.avg_frame_rate) || regeln.bildrate(strom.r_frame_rate) || 24;
    } catch {
      return 24;
    }
  }

  laufStarten(sitzung, ab) {
    if (sitzung.lauf?.prozess) sitzung.lauf.prozess.kill("SIGKILL");
    if (sitzung.verfahren?.art === "animejanai") return this.ajiLaufStarten(sitzung, ab);
    // Anime4K (Fernseher) wie in 2.1.6 direkt vom Hoster: eine Liste ueber
    // 127.0.0.1 braeche hier ab und zu ab (siehe quellenpuffer.js).
    const argumente = regeln.ffmpegArgumente({ quelle: sitzung.quelle.adresse, referer: sitzung.quelle.referer,
      agent: AGENT, ab, ziel: sitzung.ziel, shaderDatei: sitzung.shaderDatei, ordner: sitzung.ordner,
      gpu: this.gpu.nvenc, vulkan: this.gpu.vulkan, encoder: this.gpu.encoder, vergleich: this.vergleich === true });
    const prozess = spawn(this.exe, argumente, { windowsHide: true });
    const lauf = { ab, prozess, fehler: "", ende: false, bilder: 0, bilderAm: Date.now() };
    prozess.stderr.on("data", (teil) => { lauf.fehler = `${lauf.fehler}${teil}`.slice(-2000); });
    // -progress meldet alle 2 s den Bildzaehler - auch wenn er steht. Er ist
    // das Lebenszeichen: ein langsamer ffmpeg zaehlt weiter, ein haengender nicht.
    prozess.stdout.on("data", (teil) => {
      const zaehler = /frame=(\d+)/g;
      let treffer, bilder = lauf.bilder;
      while ((treffer = zaehler.exec(String(teil)))) bilder = Number(treffer[1]);
      if (bilder > lauf.bilder) { lauf.bilder = bilder; lauf.bilderAm = Date.now(); }
    });
    prozess.on("exit", (code) => {
      lauf.ende = true;
      lauf.code = code;
      // Kein Grafikspeicher fuer libplacebo: eine andere Karte versuchen.
      if (code && sitzung.lauf === lauf && GRAFIKSPEICHER_FEHLER.test(lauf.fehler)) {
        lauf.grafikspeicher = true;
        this.gpuAusweichen();
      }
      if (code && sitzung.lauf === lauf) this.log(`[ELFIX HOCHRECHNER] ffmpeg endete mit ${code}: ${lauf.fehler.split("\n").slice(-3).join(" | ")}`);
    });
    sitzung.lauf = lauf;
  }

  /*
   * Die AnimeJaNai-Kette (regeln.ajiArgumente): holen | aji_encode -> Pipe ->
   * stuecke. Nach aussen sieht sie aus wie ein ffmpeg-Lauf: ein Lauf-Objekt
   * mit prozess.kill(), Bildzaehler aus -progress des letzten Gliedes und
   * ende/code, sobald das letzte Glied endet. Bricht ein Glied mit Fehler ab,
   * werden die anderen mitbeendet.
   */
  ajiLaufStarten(sitzung, ab) {
    const v = sitzung.verfahren;
    const rohr = path.join("\\\\.\\pipe\\", `elfix-aji-${sitzung.id}-${ab}-${Date.now()}.mkv`);
    const argumenteFuer = (eingang) => regeln.ajiArgumente({ quelle: sitzung.ffmpegQuelle, referer: sitzung.quelle.referer, agent: AGENT,
      ab, rohr, ordner: sitzung.ordner, ajiOrdner: this.aji.ordner, stufe: v.stufe, fps: v.fps, zurueck: v.zurueck,
      linien: v.linien ? { ziel: sitzung.ziel } : null, eingang });
    const glieder = [];
    let server = null;
    const lauf = { ab, fehler: "", ende: false, bilder: 0, bilderAm: Date.now(), abgebrochen: false, rohre: [] };
    const alleBeenden = () => {
      lauf.abgebrochen = true;
      for (const p of glieder) { try { p.kill("SIGKILL"); } catch { /* schon weg */ } }
      try { server?.close(); } catch { /* schon zu */ }
      for (const r of lauf.rohre) { try { r.close(); } catch { /* schon zu */ } }
    };
    lauf.prozess = { kill: alleBeenden };
    const merken = (name, teil) => { lauf.fehler = `${lauf.fehler}${String(teil).replace(/^/gm, `${name}: `)}`.slice(-2000); };
    sitzung.lauf = lauf;

    server = net.createServer((verbindung) => {
      const stuecke = glieder[2];
      verbindung.on("error", () => {});
      stuecke?.stdin.on("error", () => {});
      if (stuecke) verbindung.pipe(stuecke.stdin);
      else verbindung.destroy();
    });
    server.on("error", (f) => { merken("pipe", f.message); alleBeenden(); lauf.ende = true; lauf.code = 1; });
    server.listen(rohr, async () => {
      if (lauf.abgebrochen) return;
      let eingang = null;
      if (sitzung.puffer) {
        try {
          eingang = await this.quellRohre(sitzung, ab, lauf);
        } catch (fehler) {
          merken("puffer", String(fehler?.message || fehler));
        }
        if (lauf.abgebrochen) { alleBeenden(); return; }
      }
      const argumente = argumenteFuer(eingang);
      const holen = spawn(this.exe, argumente.holen, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      const rechnen = spawn(this.aji.exe, argumente.rechnen, { windowsHide: true, env: this.aji.umgebung,
        stdio: [holen.stdout, "ignore", "pipe"] });
      const stuecke = spawn(this.exe, argumente.stuecke, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
      glieder.push(holen, rechnen, stuecke);
      holen.stderr.on("data", (t) => merken("quelle", t));
      rechnen.stderr.on("data", (t) => merken("animejanai", t));
      stuecke.stderr.on("data", (t) => merken("stuecke", t));
      stuecke.stdout.on("data", (teil) => {
        const zaehler = /frame=(\d+)/g;
        let treffer, bilder = lauf.bilder;
        while ((treffer = zaehler.exec(String(teil)))) bilder = Number(treffer[1]);
        if (bilder > lauf.bilder) { lauf.bilder = bilder; lauf.bilderAm = Date.now(); }
      });
      for (const p of [holen, rechnen]) {
        p.on("error", (f) => { merken("start", f.message); alleBeenden(); });
        p.on("exit", (code) => { if (code && !lauf.abgebrochen) alleBeenden(); });
      }
      stuecke.on("error", (f) => { merken("start", f.message); alleBeenden(); });
      stuecke.on("exit", (code) => {
        lauf.ende = true;
        lauf.code = code;
        const fehlerhaft = code || glieder.some((p) => p.exitCode);
        alleBeenden();
        if (fehlerhaft && sitzung.lauf === lauf) {
          this.log(`[ELFIX HOCHRECHNER] AnimeJaNai-Kette endete: ${lauf.fehler.split("\n").slice(-3).join(" | ")}`);
        }
      });
    });
  }

  /*
   * Je Spur des Quellenpuffers eine Named Pipe ab dem Stueck, in dem die
   * Startstelle liegt. `versatz`: vom Beginn des Bildstuecks bis zur
   * Startstelle (ffmpeg verwirft bis dahin); `tonVerschiebung`: um wie viel
   * das Tonstueck spaeter beginnt als das Bildstueck.
   */
  async quellRohre(sitzung, ab, lauf) {
    const puffer = sitzung.puffer;
    const start = ab * regeln.STUECK_S;
    const eingang = {};
    const beginne = {};
    for (const spur of puffer.spuren()) {
      const { n, beginn } = await puffer.stelleGenau(spur, start);
      const rohr = path.join("\\\\.\\pipe\\", `elfix-quelle-${sitzung.id}-${spur}-${ab}-${Date.now()}`);
      lauf.rohre.push(await puffer.rohrOeffnen(spur, n, rohr));
      eingang[spur] = rohr;
      beginne[spur] = beginn;
    }
    if (!eingang.bild) return null;
    const runden = (wert) => Math.round(wert * 1000) / 1000;
    eingang.versatz = Math.max(0, runden(start - beginne.bild));
    if (eingang.ton) eingang.tonVerschiebung = runden(beginne.ton - beginne.bild);
    return eingang;
  }

  stueckDatei(sitzung, nummer) {
    return path.join(sitzung.ordner, `stueck${String(nummer).padStart(5, "0")}.ts`);
  }

  /** Das hoechste fertige Stueck ab dem Start des laufenden ffmpeg. */
  fertigBis(sitzung) {
    const lauf = sitzung.lauf;
    if (!lauf) return -1;
    let n = (lauf.fertigBis ?? lauf.ab - 1) + 1;
    while (fs.existsSync(this.stueckDatei(sitzung, n))) n++;
    return lauf.fertigBis = n - 1;
  }

  rechenFortschritt(id) {
    const sitzung = this.sitzungen.get(id);
    if (!sitzung?.lauf) return null;
    const bis = this.fertigBis(sitzung);
    if (bis < sitzung.lauf.ab) return null;
    return { von: sitzung.lauf.ab * regeln.STUECK_S,
      bis: Math.min(sitzung.quelle.dauer, (bis + 1) * regeln.STUECK_S) };
  }

  async stueckSenden(sitzung, nummer, antwort) {
    const datei = this.stueckDatei(sitzung, nummer);
    if (!fs.existsSync(datei)) {
      const lauf = sitzung.lauf;
      const bis = this.fertigBis(sitzung);
      const abgedeckt = lauf && !lauf.ende && nummer >= lauf.ab && nummer <= bis + regeln.NEUSTART_AB;
      if (!abgedeckt) this.laufStarten(sitzung, nummer);
      const beginn = Date.now();
      let nochmal = false;
      while (!fs.existsSync(datei)) {
        if (Date.now() - beginn > WARTEN_MS) return this.senden(antwort, 503, { fehler: "Stueck nicht rechtzeitig fertig" });
        this.stillstandPruefen(sitzung, nummer);
        if (sitzung.lauf?.ende && !fs.existsSync(datei) && sitzung.lauf.grafikspeicher && !nochmal) {
          // Einmal neu auf der anderen Karte, statt dem Fernseher einen Fehler zu schicken.
          nochmal = true;
          await this.gpuWechsel;
          this.laufStarten(sitzung, nummer);
          continue;
        }
        if (sitzung.lauf?.ende && !fs.existsSync(datei)) {
          return this.senden(antwort, 502, { fehler: `ffmpeg: ${sitzung.lauf.fehler.split("\n").slice(-2).join(" ")}` });
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    const groesse = fs.statSync(datei).size;
    antwort.writeHead(200, { "content-type": "video/mp2t", "content-length": groesse, "cache-control": "no-store" });
    fs.createReadStream(datei).pipe(antwort);
  }

  /*
   * Eine andere Grafikkarte waehlen, wenn libplacebo auf der jetzigen keinen
   * Speicher bekommt. Laeuft nur einmal gleichzeitig; findet sich keine,
   * bleibt es bei der bisherigen (vielleicht ist der Engpass bald vorbei).
   */
  gpuAusweichen() {
    if (this.gpuWechsel || !this.gpu) return this.gpuWechsel;
    const bisher = this.gpu;
    this.gpuWechsel = gpuWaehlen(this.exe, { ausser: [bisher.vulkan] }).then((neu) => {
      if (neu) {
        this.log(`[ELFIX HOCHRECHNER] ${bisher.name}: kein Grafikspeicher fuer libplacebo - weiter mit ${neu.name}`);
        this.gpu = neu;
      } else {
        this.log(`[ELFIX HOCHRECHNER] ${bisher.name}: kein Grafikspeicher fuer libplacebo, keine andere Karte`);
      }
      return neu;
    }).catch(() => null).finally(() => { this.gpuWechsel = null; });
    return this.gpuWechsel;
  }

  /*
   * Die zweite Sicherung neben -rw_timeout (8.12.2026): ffmpeg blieb nach
   * einigen Stuecken stumm stehen - 0 % CPU, keine Meldung -, und der
   * Fernseher wartete vergeblich. Hat der laufende ffmpeg schon Bilder
   * gerechnet und zaehlt seit STILLSTAND_MS kein weiteres, wird er ab dem
   * gewuenschten Stueck neu gestartet. Gemessen wird am Bildzaehler, nicht an
   * fertigen Stuecken: eine langsamere Karte (RTX 3050) braucht laenger je
   * Stueck und wurde sonst faelschlich neu gestartet. Ein Anlauf ohne ein
   * einziges Bild zaehlt nicht.
   */
  stillstandPruefen(sitzung, nummer) {
    const lauf = sitzung.lauf;
    if (!lauf || lauf.ende || lauf.bilder === 0) return;
    if (Date.now() - lauf.bilderAm < STILLSTAND_MS) return;
    this.log(`[ELFIX HOCHRECHNER] ffmpeg rechnet seit ${Math.round((Date.now() - lauf.bilderAm) / 1000)} s kein Bild (bei ${lauf.bilder}) - neu ab ${nummer}`);
    this.laufStarten(sitzung, nummer);
  }


  sitzungBeenden(id) {
    const sitzung = this.sitzungen.get(id);
    if (!sitzung) return;
    this.sitzungen.delete(id);
    clearInterval(sitzung.leerlauf);
    try { sitzung.lauf?.prozess?.kill("SIGKILL"); } catch { /* schon weg */ }
    sitzung.puffer?.beenden();
    setTimeout(() => fs.rm(sitzung.ordner, { recursive: true, force: true }, () => {}), 2000);
  }
}

module.exports = { Hochrechner, ffmpegBereitstellen, ffmpegKann, gpuWaehlen, quelleAufloesen, animejanaiBereitstellen,
  realesrganBereitstellen, realesrganVorhanden, animejanaiVorhanden,
  firewallVorhanden, firewallFreigeben, FIREWALL_NAME };
