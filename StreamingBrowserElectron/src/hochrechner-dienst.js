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
// Ausbleibender Fortschritt wird gemeldet. Die laufende Sitzung behält ihr
// Modell und ihre Karte, bis der Zuschauer selbst ein anderes Profil wählt.
const STILLSTAND_MS = 8 * 1000;
// Ab hier traegt AnimeJaNai 24-Bilder-Material mit Luft (Messung je Karte, ajiProbe).
const AJI_MIN_FPS = 30;
const GRAFIKSPEICHER_FEHLER = /VK_ERROR_OUT_OF_DEVICE_MEMORY|No slab to serve request|Failed mapping frame/;
const SPEICHERPLATZ_FEHLER = /ENOSPC|EDQUOT|No space left on device|not enough space|insufficient disk space/i;
const SPEICHERPLATZ_HINWEIS = "Kein freier Speicherplatz für das Hochrechnen. Bitte Platz auf dem PC freigeben und die Folge erneut starten.";
function speicherplatzFehler(fehler) {
  return ["ENOSPC", "EDQUOT"].includes(fehler?.code) || SPEICHERPLATZ_FEHLER.test(String(fehler?.message || fehler));
}

function ausfuehren(datei, argumente, zeitMs = 20000) {
  return new Promise((fertig) => {
    execFile(datei, argumente, { timeout: zeitMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (fehler, aus, err) => fertig({ fehler, stdout: aus || "", text: `${aus || ""}\n${err || ""}` }));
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
    && [stufen.performance, stufen.balanced].every((s) => fs.existsSync(path.join(ordner, "onnx", `${s.modell}.onnx`)));
}

async function animejanaiBereitstellen(ordner, { abruf = fetch, fortschritt = () => {}, ffmpegExe, automatisch = false } = {}) {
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
  const fehlt = (s) => !fs.existsSync(path.join(onnx, s.modell + ".onnx"));
  const basisFehlt = fehlt(stufen.performance) || fehlt(stufen.balanced);
  if (basisFehlt || (automatisch && fehlt(stufen.sharp))) {
    const modelleFehlend = [...Object.values(stufen), regeln.ANIMEJANAI.optional.sd].filter(fehlt);
    const modellDateien = modelleFehlend.map(s => s.modell + ".onnx");
    const archiv = path.join(ordner, "modelle.7z");
    try {
      await paketLaden(abruf, modelle, archiv, fortschritt, "die AnimeJaNai-Modelle");
      fortschritt("Entpacke die Modelle …");
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(tmp, { recursive: true });
      // Alle fehlenden Modelle aus demselben geprüften Archiv entnehmen.
      const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
      const aus = await ausfuehren(tar, ["-xf", archiv, "-C", tmp, ...modellDateien.map((n) => `${modelle.innen}${n}`)], 180000);
      if (aus.fehler) throw new Error("AnimeJaNai-Modelle: Entpacken fehlgeschlagen");
      fs.mkdirSync(onnx, { recursive: true });
      for (const m of modelleFehlend) {
        const name = m.modell + ".onnx";
        const datei = path.join(tmp, modelle.innen, name);
        if (crypto.createHash("sha256").update(fs.readFileSync(datei)).digest("hex") !== m.sha256) {
          throw new Error("AnimeJaNai: Modell-Prüfsumme stimmt nicht für " + m.titel);
        }
        fs.renameSync(datei, path.join(onnx, name));
      }
    } catch (fehler) {
      if (basisFehlt || speicherplatzFehler(fehler)) throw fehler;
      fortschritt("Sharp konnte nicht geladen werden. ELFIX prüft die vorhandenen HD-Modelle.");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.rmSync(archiv, { force: true });
    }
  }
  fs.writeFileSync(path.join(ordner, "animejanai.conf"), regeln.ajiKonfiguration());
  const exe = path.join(bin, "aji_encode.exe");
  const umgebung = { ...process.env, PATH: `${path.dirname(ffmpegExe)}${path.delimiter}${process.env.PATH || ""}` };
  fortschritt("Probelauf AnimeJaNai …");
  const probe = await ajiProbe(exe, ffmpegExe, ordner, umgebung, fortschritt);
  if (!probe.ok) throw new Error(probe.grund);
  const geraete = await new Promise((fertig) => {
    execFile(exe, ["--probe-encoders"], { timeout: 20000, windowsHide: true, env: umgebung, maxBuffer: 1024 * 1024 },
      (fehler, aus) => fertig(fehler ? "" : String(aus || "")));
  });
  const geraet = [...geraete.matchAll(/^GPU index=(\d+) vendor=(\S+) default=\d+ integrated=\d+ id=(\d+) name=(.+)$/gm)]
    .map((t) => ({ id: t[3], name: t[4].trim() })).find((g) => g.name === probe.karte);
  if (!geraet) throw new Error("Die beim Probelauf verwendete GPU konnte nicht eindeutig zugeordnet werden.");
  const decoder = geraete.match(/vendor=nvidia/g)?.length > 1 ? await zweiteKartePruefen(ffmpegExe, probe.karte, ordner) : null;
  return { exe, ordner, umgebung, karte: probe.karte, geraet: Object.freeze(geraet), decoder, tempo: probe.tempo };
}

// FFmpeg nummeriert CUDA-Geräte anders als nvidia-smi.
async function zweiteKartePruefen(exe, karte, ordner) {
  const liste = await ausfuehren(exe, ["-hide_banner", "-f", "lavfi", "-i", "nullsrc=s=256x256",
    "-frames:v", "1", "-c:v", "hevc_nvenc", "-gpu", "list", "-f", "null", "-"]);
  const karten = [...liste.text.matchAll(/GPU #(\d+) - < (.+?) >/g)];
  const zweite = karten.find(t => t[2] !== karte);
  if (!zweite || !karten.some(t => t[2] === karte)) return null;
  const clip = path.join(ordner, "nvdec-probe.mp4");
  try {
    const test = await ausfuehren(exe, ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=720x546",
      "-frames:v", "4", "-c:v", "libx264", clip]);
    if (test.fehler) return null;
    const dec = await ausfuehren(exe, ["-v", "debug", "-hwaccel", "cuda", "-hwaccel_device", zweite[1],
      "-i", clip, "-pix_fmt", "yuv420p", "-f", "null", "-"]);
    return !dec.fehler && dec.text.includes("Format cuda chosen")
      ? Object.freeze({ index: Number(zweite[1]), name: zweite[2] }) : null;
  } finally { await fs.promises.unlink(clip).catch(() => {}); }
}

/** Das SD-Modell vor einem SD→HD-Lauf prüfen. */
async function animejanaiSdBereitstellen(aji, { abruf = fetch, fortschritt = () => {} } = {}) {
  const modell = regeln.ANIMEJANAI.optional.sd;
  const paket = regeln.ANIMEJANAI.modelle;
  const ziel = path.join(aji.ordner, "onnx", `${modell.modell}.onnx`);
  const gueltig = () => fs.existsSync(ziel)
    && crypto.createHash("sha256").update(fs.readFileSync(ziel)).digest("hex") === modell.sha256;
  if (gueltig()) return ziel;
  const archiv = path.join(aji.ordner, "sd-modelle.7z");
  const tmp = path.join(aji.ordner, "sd-entpackt");
  try {
    await paketLaden(abruf, paket, archiv, fortschritt, "AnimeJaNai SD V1");
    fs.mkdirSync(tmp, { recursive: true });
    const tar = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
    const datei = `${paket.innen}${modell.modell}.onnx`;
    const aus = await ausfuehren(tar, ["-xf", archiv, "-C", tmp, datei], 180000);
    if (aus.fehler) throw new Error("AnimeJaNai SD V1: Entpacken fehlgeschlagen");
    const entpackt = path.join(tmp, datei);
    if (crypto.createHash("sha256").update(fs.readFileSync(entpackt)).digest("hex") !== modell.sha256) {
      throw new Error("AnimeJaNai SD V1: Modell-Prüfsumme stimmt nicht");
    }
    fs.rmSync(ziel, { force: true });
    fs.renameSync(entpackt, ziel);
    return ziel;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(archiv, { force: true });
  }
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
    const stufen = { ...regeln.ANIMEJANAI.stufen };
    if (!fs.existsSync(path.join(ordner, "onnx", stufen.sharp.modell + ".onnx"))) delete stufen.sharp;
    // Erst: laeuft es ueberhaupt, und auf welcher Karte (aji nennt sie selbst)?
    const erster = await ajiAufrufen(exe, ordner, umgebung, eingaenge[0], ausgang, stufen.performance.slot);
    if (!erster.ok) {
      const zeile = erster.text.split(/\r?\n/).map((z) => z.trim()).filter((z) => z && !/^\[aji:\d\] backend cuda \(aji_trt\)/.test(z)).pop();
      return { ok: false, grund: `AnimeJaNai laeuft auf dieser Karte nicht (braucht NVIDIA ab RTX 30)${zeile ? `: ${zeile.slice(0, 160)}` : ""}` };
    }
    const karte = (/^GPU: (.+)$/m.exec(erster.text)?.[1] || "").trim();
    const schluessel = [regeln.ANIMEJANAI.laufzeit.sha256, regeln.ANIMEJANAI.modelle.sha256, karte, ...Object.values(stufen).map(s => s.sha256)].join("|");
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
  const antwort = await abruf(adresse, { headers: { "user-agent": AGENT, ...(referer ? { referer } : {}) },
    redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!antwort.ok) {
    await antwort.body?.cancel();
    throw new Error(`Quelle antwortet mit HTTP ${antwort.status}`);
  }
  return { url: antwort.url || adresse, status: antwort.status, text: await antwort.text() };
}

/**
 * Darf der PC diese vom Fernseher genannte Adresse laden? Nur https im offenen
 * Netz: keine IP-Adressen, keine Namen aus dem Heimnetz. Gefragt werden kann
 * ohnehin nur mit dem Geraeteausweis.
 */
async function medienadressePruefen(adresse, nachschlagen = require("node:dns").promises.lookup) {
  let ziel;
  try { ziel = new URL(String(adresse || "")); } catch { return false; }
  if (ziel.protocol !== "https:" || ziel.username || net.isIP(ziel.hostname.replace(/^\[|\]$/g, ""))) return false;
  if (!ziel.hostname.includes(".") || /\.(local|lan|home|internal|localhost|arpa|box)$/i.test(ziel.hostname)) return false;
  try {
    const orte = await nachschlagen(ziel.hostname, { all: true });
    return orte.length > 0 && orte.every(({ address }) => !regeln.istHeimnetz(address) && !/^(0\.|::$|f[cd]|fe[89ab])/i.test(address));
  } catch { return false; }
}

/**
 * Von der Folgenseite zur besten HLS-Variante - derselbe Weg wie der eigene
 * Player ohne Browser (direktquelle.js): Hoster waehlen, Weiterleitungen
 * folgen, VOE entschluesseln.
 */
async function quelleAufloesen(abruf, folge, fassung, exakt = false) {
  const seite = await textHolen(abruf, folge);
  const hoster = regeln.hosterWaehlen(regeln.hosterAusSeite(seite.text, seite.url), fassung, exakt);
  if (!hoster) throw new Error("Keine HLS-Quelle für diese Fassung verfügbar");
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
  return hlsQuelleLesen(abruf, master, referer, hoster.hoster, fassung || hoster.sprache);
}

async function hlsQuelleLesen(abruf, master, referer, hoster, sprache, bevorzugt) {
  const masterText = await textHolen(abruf, master, referer);
  const variante = regeln.besteVariante(masterText.text, masterText.url, sprache, bevorzugt)
    || { adresse: masterText.url, breite: 0, hoehe: 0 };
  const medien = variante.adresse === masterText.url ? masterText : await textHolen(abruf, variante.adresse, referer);
  const dauer = regeln.laufzeit(medien.text);
  if (!(dauer > 0)) throw new Error("Laufzeit der Quelle unbekannt");
  return { ...variante, referer, dauer, hoster, sprache };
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
    this.sdLaeuft = null;
    this.sdGrund = "";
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

  /** Ein Ausweis je Profil des Haushalts. */
  zugaenge() {
    return [this.zugang()].flat().filter(Boolean);
  }

  verfahrenAktiv() {
    return this.wunsch.verfahren;
  }

  /** Das gewuenschte Real-ESRGAN-Modell oder ein sichtbarer Geschwindigkeitsfehler. */
  esrganModellWaehlen(wunsch) {
    const modell = regeln.esrganModell(wunsch);
    const tempo = this.esrgan?.tempo;
    if (!tempo) return modell;
    if ((tempo[modell] || 0) >= AJI_MIN_FPS) return modell;
    return null;
  }

  tvAnimeWahl() {
    if (this.verfahrenGeladen("realesrgan")) {
      if (this.esrganModellWaehlen("anime")) return { verfahren: "realesrgan", stufe: "anime", ohneModellwechsel: true, linien: false };
    } else void this.esrganVorbereiten();
    if (this.aji && this.ajiStufeWaehlen("balanced")) return { verfahren: "animejanai", stufe: "balanced", linien: true };
    return { verfahren: "anime4k" };
  }

  esrganTempoGrund(wunsch) {
    const tempo = this.esrgan?.tempo;
    if (!tempo) return "";
    const modell = regeln.esrganModell(wunsch);
    const gewaehlt = this.esrganModellWaehlen(modell);
    const karte = this.esrgan.karte || "dieser Karte";
    const titel = regeln.REALESRGAN.modelle[modell].titel;
    if (!gewaehlt) return `Real-ESRGAN ist auf ${karte} zu langsam (${titel} ${tempo[modell] || 0} Bilder/s, braucht ${AJI_MIN_FPS})`;
    return "";
  }

  /*
   * Die gewuenschte Stufe bleibt die gewuenschte Stufe. Ein zu langsames
   * Modell wird vor dem Start gemeldet und nicht heimlich ausgetauscht.
   */
  ajiStufeWaehlen(wunsch) {
    if (wunsch === "sdhd") return this.aji ? "sdhd" : null;
    const tempo = this.aji?.tempo;
    const stufe = regeln.ajiStufe(wunsch);
    if (!tempo) return stufe;
    if ((tempo[stufe] || 0) >= AJI_MIN_FPS) return stufe;
    return null;
  }

  /** Warum nicht (ganz) wie gewuenscht - fuer die Einstellungen. */
  ajiTempoGrund(wunsch) {
    if (wunsch === "sdhd") return "";
    const tempo = this.aji?.tempo;
    if (!tempo) return "";
    const stufe = regeln.ajiStufe(wunsch);
    const gewaehlt = this.ajiStufeWaehlen(stufe);
    const karte = this.aji.karte || "dieser Karte";
    const titel = regeln.ANIMEJANAI.stufen[stufe].titel;
    if (!gewaehlt) return `AnimeJaNai ${titel} ist auf ${karte} zu langsam (${tempo[stufe] || 0} Bilder/s, braucht ${AJI_MIN_FPS})`;
    return "";
  }

  status() {
    return { zustand: this.zustand, grund: this.grund, gpu: this.gpu?.name || "", port: regeln.PORT,
      verfahren: this.verfahrenAktiv(), wunsch: this.wunsch.verfahren, stufe: this.wunsch.stufe, linien: this.wunsch.linien,
      stufeAktiv: this.wunsch.verfahren === "animejanai"
        ? (this.wunsch.stufe === "sdhd" && this.sdGrund ? null : this.ajiStufeWaehlen(this.wunsch.stufe))
        : this.wunsch.verfahren === "realesrgan" ? this.esrganModellWaehlen(this.wunsch.stufe) : null,
      verfahrenGrund: this.wunsch.verfahren === "animejanai" ? (this.ajiGrund
        || (this.wunsch.stufe === "sdhd" ? this.sdGrund : "") || this.ajiTempoGrund(this.wunsch.stufe))
        : this.wunsch.verfahren === "realesrgan" ? (this.esrganGrund || this.esrganTempoGrund(this.wunsch.stufe)) : "",
      sitzungen: [...this.sitzungen.values()].map((s) => ({ titel: s.titel, ab: s.lauf?.ab ?? null,
        plan: s.plan, warnung: s.warnung || "" })) };
  }

  /**
   * Verfahren waehlen. AnimeJaNai wird bei Bedarf geladen und probiert; bis
   * dahin (oder wenn es nicht geht) rechnet Anime4K weiter. Laufende
   * Sitzungen behalten ihr Verfahren - die naechste Folge nimmt das neue.
   */
  async verfahrenSetzen({ verfahren, stufe, linien = true } = {}, fortschritt = () => {}) {
    const art = regeln.verfahrenNormalisieren(verfahren);
    this.wunsch = { verfahren: art, stufe: art === "realesrgan" ? regeln.esrganModell(stufe) : regeln.ajiStufe(stufe), linien: linien !== false };
    if (this.wunsch.verfahren === "animejanai" && this.zustand === "bereit") {
      await this.ajiVorbereiten(fortschritt);
      if (this.wunsch.stufe === "sdhd" && this.aji) {
        try { await this.sdVorbereiten(fortschritt); }
        catch (fehler) { this.log(`[ELFIX HOCHRECHNER] ${this.sdGrund}: ${String(fehler?.message || fehler)}`); }
      }
    }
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
      this.esrganGrund = speicherplatzFehler(fehler) ? SPEICHERPLATZ_HINWEIS
        : `Real-ESRGAN nicht bereit: ${String(fehler.message || fehler)}`;
      this.log(`[ELFIX HOCHRECHNER] ${this.esrganGrund}`);
      return null;
    }).finally(() => { this.esrganLaeuft = null; });
    return this.esrganLaeuft;
  }

  ajiVorbereiten(fortschritt = () => {}) {
    if (this.ajiLaeuft) return this.ajiLaeuft;
    if (this.aji && (!this.automatisch || this.autoGeprueft || this.aji.tempo?.sharp != null)) return Promise.resolve(this.aji);
    const automatisch = this.automatisch;
    this.ajiGrund = "";
    this.ajiLaeuft = (async () => {
      // Das beim Probelauf ermittelte CUDA-Geraet wird fuer die Sitzung fixiert.
      this.aji = await animejanaiBereitstellen(path.join(this.ordner, "animejanai"),
        { abruf: this.abruf, fortschritt, ffmpegExe: this.exe, automatisch });
      this.autoGeprueft = automatisch;
      const tempo = this.aji.tempo || {};
      this.log(`[ELFIX HOCHRECHNER] AnimeJaNai bereit auf ${this.aji.karte || "?"}: Performance ${tempo.performance ?? "?"}, Balanced ${tempo.balanced ?? "?"} Bilder/s (1080p)`);
      if (!this.ajiStufeWaehlen("performance")) this.log(`[ELFIX HOCHRECHNER] ${this.ajiTempoGrund("performance")}`);
      return this.aji;
    })().catch((fehler) => {
      this.ajiGrund = speicherplatzFehler(fehler) ? SPEICHERPLATZ_HINWEIS : String(fehler.message || fehler);
      this.log(`[ELFIX HOCHRECHNER] AnimeJaNai nicht bereit: ${this.ajiGrund}`);
      return null;
    }).finally(() => { this.ajiLaeuft = null; });
    return this.ajiLaeuft;
  }

  sdVorbereiten(fortschritt = () => {}) {
    if (!this.aji) return Promise.reject(new Error("AnimeJaNai ist nicht bereit"));
    if (this.sdLaeuft) return this.sdLaeuft;
    this.sdLaeuft = animejanaiSdBereitstellen(this.aji, { abruf: this.abruf, fortschritt })
      .then((datei) => { this.sdGrund = ""; return datei; })
      .catch((fehler) => {
        this.sdGrund = speicherplatzFehler(fehler) ? SPEICHERPLATZ_HINWEIS
          : `AnimeJaNai SD V1 nicht bereit: ${String(fehler?.message || fehler)}`;
        throw fehler;
      })
      .finally(() => { this.sdLaeuft = null; });
    return this.sdLaeuft;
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
      if (this.wunsch.verfahren === "animejanai") {
        await this.ajiVorbereiten(fortschritt);
        if (this.wunsch.stufe === "sdhd" && this.aji) {
          try { await this.sdVorbereiten(fortschritt); }
          catch (fehler) { this.log(`[ELFIX HOCHRECHNER] ${this.sdGrund}: ${String(fehler?.message || fehler)}`); }
        }
      }
      if (this.wunsch.verfahren === "realesrgan") await this.esrganVorbereiten(fortschritt);
    } catch (fehler) {
      this.zustand = "fehler";
      this.grund = speicherplatzFehler(fehler) ? SPEICHERPLATZ_HINWEIS : String(fehler.message || fehler);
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
          const voll = speicherplatzFehler(f);
          if (!antwort.headersSent) this.senden(antwort, voll ? 507 : 500,
            { fehler: voll ? SPEICHERPLATZ_HINWEIS : String(f.message || f) });
          else antwort.destroy();
        });
      });
      server.on("error", fehler);
      server.listen(regeln.PORT, "0.0.0.0", () => {
        this.server = server;
        const suche = dgram.createSocket({ type: "udp4", reuseAddr: true });
        suche.on("message", (nachricht, absender) => {
          if (!regeln.istHeimnetz(absender.address)) return;
          const frage = nachricht.toString("utf8");
          // Je Profil eine Antwort: der Fernseher erkennt die, deren Beweis zu
          // seinem Schluessel passt.
          for (const zugang of this.zugaenge()) {
            const antwortText = regeln.suchAntwort(zugang, frage);
            if (antwortText) suche.send(antwortText, absender.port, absender.address);
          }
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
    if (!lokal && !this.zugaenge().some((zugang) => regeln.zugangPruefen(zugang, anfrage.headers["x-elfix-zugang"]))) {
      return this.senden(antwort, 401, { fehler: "kein Zugang" });
    }
    if (anfrage.method === "GET" && url.pathname === "/status") return this.senden(antwort, 200, { ok: true, ...this.status() });
    if (anfrage.method === "POST" && url.pathname === "/sitzung") {
      const auftrag = JSON.parse(await this.lesen(anfrage) || "{}");
      return this.senden(antwort, 200, await this.sitzungAnlegen(auftrag, false));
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
  async sitzungAnlegen({ url, start = 0, bild = {}, fassung = "", titel = "", wahl = null, vorrat = false, inhalt = "", medien = null, playerHls, playerDatei }, desktop = true) {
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
    // Anime am Fernseher: Real-ESRGAN mit seinem Anime-Modell. Fehlt es noch
    // oder ist die Karte dafuer zu langsam, rechnet solange das bisherige
    // Verfahren - ein Anime ganz ohne Hochrechnen waere der schlechtere Tausch.
    if (!wahl && !desktop && this.wunsch.verfahren === "realesrgan") wahl = this.tvAnimeWahl();
    const art = wahl ? regeln.verfahrenNormalisieren(wahl.verfahren) : this.wunsch.verfahren;
    const w = wahl ? { verfahren: art, stufe: art === "realesrgan" ? regeln.esrganModell(wahl.stufe) : regeln.ajiStufe(wahl.stufe),
      linien: wahl.linien !== false, ohneModellwechsel: wahl.ohneModellwechsel === true } : this.wunsch;
    if (w.verfahren === "animejanai" && !this.aji) await this.ajiVorbereiten();
    // Ein fehlendes Realfilm-Modell wird vor dem Streamstart als Fehler gemeldet.
    let esrganWahl = null;
    if (w.verfahren === "realesrgan") {
      await this.esrganVorbereiten();
      esrganWahl = this.esrgan ? this.esrganModellWaehlen(w.stufe, w.ohneModellwechsel) : null;
      if (!esrganWahl) throw new Error(this.esrganGrund || this.esrganTempoGrund(w.stufe, w.ohneModellwechsel) || "Real-ESRGAN nicht bereit");
    }
    // Nur der lokale Player kennt die bereits aufgelöste, gewählte Medienquelle.
    // Die TV-Schnittstelle übernimmt keine vom Client gelieferte Medienadresse.
    let quelle;
    const direktEingang = desktop && !vorrat && playerDatei?.adresse;
    const hlsEingang = desktop && !vorrat && playerHls?.adresse;
    const abruf = hlsEingang && typeof playerHls.abruf === "function" ? playerHls.abruf : this.abruf;
    const zugaenge = [];
    if (direktEingang) {
      const adresse = new URL(playerDatei.adresse);
      if (!/^https?:$/.test(adresse.protocol)) throw new Error("Die Medienadresse verwendet kein unterstütztes HTTP-Protokoll.");
      // Ein Loopback-Proxy bewahrt die Browsersitzung mit Cookies und Range.
      // Diese Objekte kommen ausschließlich aus dem Hauptprozess.
      if (playerDatei.proxied && !(adresse.protocol === "http:" && adresse.hostname === "127.0.0.1")) {
        throw new Error("Der Medienproxy muss lokal erreichbar sein.");
      }
      quelle = { ...playerDatei, dauer: Number(playerDatei.dauer) || 0, datei: true, sprache: fassung };
    } else if (hlsEingang) {
      quelle = await hlsQuelleLesen(abruf, playerHls.adresse, playerHls.referer, playerHls.hoster, fassung, playerHls.variante);
      if (typeof playerHls.zugang === "function") {
        const bildZugang = await playerHls.zugang(quelle.adresse, "hls");
        zugaenge.push(bildZugang);
        quelle.ffmpegAdresse = bildZugang.adresse;
        quelle.proxied = true;
        if (quelle.tonAdresse) {
          const tonZugang = await playerHls.zugang(quelle.tonAdresse, "hls");
          zugaenge.push(tonZugang);
          quelle.ffmpegTonAdresse = tonZugang.adresse;
        }
      }
    } else if (!desktop && medien?.adresse) {
      // Filmseiten geben ihre Hosterlinks nur im Browser heraus. Der Fernseher
      // hat die Quelle dort schon gefunden und nennt sie dem PC.
      if (!await medienadressePruefen(medien.adresse)) throw new Error("Diese Medienadresse lädt der PC nicht.");
      const referer = /^https:\/\/[^\s]+$/.test(String(medien.referer || "")) ? String(medien.referer) : "";
      quelle = await hlsQuelleLesen(this.abruf, medien.adresse, referer, String(medien.hoster || "Hoster").slice(0, 40), fassung);
    } else {
      quelle = await quelleAufloesen(this.abruf, url, fassung, desktop);
    }
    let quellFps = null;
    if (quelle.datei && (!(quelle.dauer > 0) || !(quelle.breite > 0) || !(quelle.hoehe > 0))) {
      quellFps = await this.bildrateHolen(quelle, 0);
    }
    if (!(Number.isFinite(quelle.dauer) && quelle.dauer > 0)) {
      throw new Error("Die Videolaufzeit ist unbekannt. Live-Streams ohne feste Zeitachse können derzeit nicht vorgerechnet werden.");
    }
    if (vorrat && quelle.dauer > 0) {
      // 15 Mbit/s Video, AAC und Platz für Transportstrom und laufende Schreibvorgänge.
      const platz = await fs.promises.statfs(this.ordner);
      if (platz.bavail * platz.bsize < quelle.dauer * 2100000 + 512 * 1024 ** 2) {
        throw new Error("Zu wenig Speicherplatz zum Vorrechnen der nächsten Folge.");
      }
    }
    const auto = wahl?.automatisch === true;
    const autoFps = auto ? quellFps ?? await this.bildrateHolen(quelle, 0) : 0;
    if (auto && (quelle.hoehe > 1080 || quelle.breite > 2048)) {
      throw new Error("Für diese hohe Quellauflösung verwendet Automatisch das Originalbild.");
    }
    if (auto) {
      const minimum = Math.max(AJI_MIN_FPS, (autoFps || 24) * 1.25);
      if (w.verfahren === "animejanai") {
        const kandidaten = autoFps ? ["sharp", "balanced", "performance"] : ["performance"];
        w.stufe = kandidaten.find(name => (this.aji?.tempo?.[name] || 0) >= minimum);
        if (!w.stufe) throw new Error("AnimeJaNai hat für diese Bildrate zu wenig Leistungsreserve.");
      } else if (esrganWahl && !(this.esrgan.tempo?.[esrganWahl] >= minimum)) {
        throw new Error("Real-ESRGAN hat für diese Bildrate zu wenig Leistungsreserve.");
      }
    }
    const bildBreite = Number(bild.breite) || 3840;
    const bildHoehe = Number(bild.hoehe) || 2160;
    let ziel, namen, shaderDatei = "", verfahren;
    // Die einmalige Wahl vor dem Start bleibt bis zum Sitzungsende unveraendert.
    let ajiStufe = w.verfahren === "animejanai" && this.aji ? this.ajiStufeWaehlen(w.stufe)
      : null;
    if (w.verfahren === "animejanai" && !ajiStufe) throw new Error(this.ajiTempoGrund(w.stufe) || "AnimeJaNai nicht bereit");
    const sdhdFps = auto ? autoFps : ajiStufe === "sdhd" ? await this.bildrateHolen(quelle, 0) : null;
    const sdhdHdStufe = !auto && (this.aji?.tempo?.balanced || 0) >= 70 ? "balanced" : "performance";
    let sdhdPlan = ajiStufe === "sdhd" && sdhdFps > 0 && sdhdFps <= 25
      ? regeln.ajiSdHdPlan(quelle.breite || 1920, quelle.hoehe || 1080,
        bildBreite, bildHoehe, sdhdHdStufe) : null;
    if (auto && ajiStufe && this.ajiStufeWaehlen("performance")) {
      const kandidat = regeln.ajiAutoSdPlan(quelle, autoFps, bildBreite, bildHoehe, wahl.stufe === "sdhd");
      if (kandidat) {
        try {
          await this.sdVorbereiten();
          const tempo = await this.sdTempo(kandidat);
          if (tempo >= Math.max(AJI_MIN_FPS, autoFps * 1.25)) sdhdPlan = kandidat;
          this.log(`[ELFIX HOCHRECHNER] SD→HD: ${tempo || "keine Messung"} FPS, ${sdhdPlan ? "zwei Stufen" : "HD allein"}`);
        } catch (fehler) {
          this.log(`[ELFIX HOCHRECHNER] SD→HD vor dem Start nicht bereit: ${fehler.message}`);
        }
      }
    }
    if (sdhdPlan && !this.ajiStufeWaehlen(sdhdHdStufe)) {
      throw new Error(this.ajiTempoGrund(sdhdHdStufe) || "AnimeJaNai SD→HD ist auf dieser Karte zu langsam");
    }
    if (sdhdPlan && !auto) await this.sdVorbereiten();
    else if (ajiStufe === "sdhd") {
      ajiStufe = this.ajiStufeWaehlen(sdhdHdStufe);
      if (!ajiStufe) throw new Error(this.ajiTempoGrund(sdhdHdStufe) || "AnimeJaNai HD nicht bereit");
    }
    if (esrganWahl) {
      const modell = regeln.REALESRGAN.modelle[esrganWahl];
      const fps = auto ? autoFps || 24 : await this.bildrateHolen(quelle);
      const esrganZiel = regeln.esrganZiel(quelle.breite || 1920, quelle.hoehe || 1080, bildBreite, bildHoehe);
      namen = [`Real-ESRGAN ${modell.titel}`];
      verfahren = { art: "animejanai", stufe: `esrgan-${esrganWahl}`, fps, zurueck: esrganZiel.zurueck || 0, titel: namen[0], linien: false };
      ziel = { breite: esrganZiel.breite, hoehe: esrganZiel.hoehe };
    } else if (sdhdPlan) {
      const linien = w.linien;
      const fps = linien ? 24 : sdhdFps;
      ziel = { ...sdhdPlan.ausgang };
      namen = [`AnimeJaNai SD V1 + HD V3.1 ${regeln.ANIMEJANAI.stufen[sdhdHdStufe].titel}${linien ? " + dunkle Linien" : ""}`];
      verfahren = { art: "animejanai", stufe: "performance", fps, zurueck: sdhdPlan.finalHoehe,
        titel: namen[0], linien };
    } else if (ajiStufe) {
      const stufe = regeln.ANIMEJANAI.stufen[ajiStufe];
      const linien = w.linien;
      // Mit dunklen Linien setzt das letzte Glied die Schluesselbilder selbst -
      // die Bildrate braucht es nur fuer die feste GOP ohne sie.
      const fps = auto ? autoFps || 24 : linien ? 24 : (sdhdFps ?? await this.bildrateHolen(quelle)) || 24;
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
    // Eine vorgerechnete Folge darf Platz machen. Eine laufende Wiedergabe
    // wird durch eine weitere Sitzung niemals heimlich beendet.
    while (this.sitzungen.size >= 2) {
      const entbehrlich = [...this.sitzungen.values()].find((s) => !s.gehalten && s.vorrat)
        || [...this.sitzungen.values()].find((s) => !s.gehalten && Date.now() - s.zuletzt > LEERLAUF_MS);
      if (!entbehrlich) throw new Error("Der Hochrechner hat bereits zwei aktive Sitzungen. Bitte eine Wiedergabe beenden.");
      this.sitzungBeenden(entbehrlich.id);
    }
    const id = crypto.randomBytes(8).toString("hex");
    // ffmpeg liest die Quelle ueber den Quellenpuffer von 127.0.0.1 (siehe
    // quellenpuffer.js). Kann der Puffer sie nicht tragen, direkt wie bisher.
    const manifestToken = crypto.randomBytes(16).toString("hex");
    const lokal = `http://127.0.0.1:${this.server.address().port}/quelle/${manifestToken}`;
    let puffer = quelle.datei ? null : new Quellenpuffer({ abruf, referer: quelle.referer, agent: AGENT,
      spuren: { bild: quelle.adresse, ...(quelle.tonAdresse ? { ton: quelle.tonAdresse } : {}) } });
    try {
      await puffer?.vorbereiten();
    } catch (fehler) {
      this.log(`[ELFIX HOCHRECHNER] Quellenpuffer aus (${String(fehler?.message || fehler)}) - direkt vom Hoster`);
      puffer.beenden();
      puffer = null;
    }
    const manifest = !quelle.tonAdresse ? ""
      : puffer ? regeln.masterMitTon({ adresse: `${lokal}/bild.m3u8`, tonAdresse: `${lokal}/ton.m3u8`, bandbreite: quelle.bandbreite })
        : regeln.masterMitTon({ ...quelle, adresse: quelle.ffmpegAdresse || quelle.adresse,
          tonAdresse: quelle.ffmpegTonAdresse || quelle.tonAdresse });
    const ffmpegQuelle = manifest ? `${lokal}.m3u8` : puffer ? `${lokal}/bild.m3u8` : quelle.ffmpegAdresse || quelle.adresse;
    const ordner = path.join(this.ordner, "sitzungen", id);
    try { fs.mkdirSync(ordner, { recursive: true }); }
    catch (fehler) { puffer?.beenden(); throw fehler; }
    if (puffer && desktop && verfahren.art === "animejanai") puffer.ordner = ordner;
    const gpu = Object.freeze({ ...this.gpu });
    const aji = this.aji ? Object.freeze({ ...this.aji, umgebung: Object.freeze({ ...this.aji.umgebung }),
      geraet: this.aji.geraet ? Object.freeze({ ...this.aji.geraet }) : null }) : null;
    const decoder = verfahren.art === "animejanai" && quelle.codec === "h264" && quelle.pixelFormat === "yuv420p"
      ? aji?.decoder || null : null;
    const laufzeit = Object.freeze({ exe: this.exe, gpu, aji, decoder, vergleich: this.vergleich === true });
    const modell = verfahren.art === "animejanai"
      ? /^esrgan-/.test(verfahren.stufe) ? regeln.REALESRGAN.modelle[verfahren.stufe.slice(7)].modell
        : regeln.ANIMEJANAI.stufen[verfahren.stufe].modell : "Anime4K";
    const plan = Object.freeze({ verfahren: verfahren.titel, modell: sdhdPlan ? sdhdPlan.kette.map((s) => s.modell).join(" + ") : modell,
      kette: Object.freeze(sdhdPlan ? sdhdPlan.kette.map((s) => s.modell) : [modell]),
      eingang: Object.freeze({ breite: quelle.breite, hoehe: quelle.hoehe }), ausgang: Object.freeze({ ...ziel }),
      zwischen: sdhdPlan?.zwischen || Object.freeze([]),
      gpu: verfahren.art === "animejanai" ? aji?.karte || gpu.name || "" : gpu.name || "", decoder: decoder?.name || "",
      geraet: verfahren.art === "animejanai" ? aji?.geraet?.id || null : gpu.vulkan,
      backend: verfahren.art === "animejanai" ? "cuda" : "vulkan", quellFps: auto ? autoFps || null : verfahren.fps || null });
    if (aji && fs.existsSync(path.join(aji.ordner, "animejanai.conf"))) {
      try {
        if (sdhdPlan) fs.writeFileSync(path.join(ordner, "animejanai.conf"), regeln.ajiPlanKonfiguration(sdhdPlan));
        else fs.copyFileSync(path.join(aji.ordner, "animejanai.conf"), path.join(ordner, "animejanai.conf"));
      }
      catch (fehler) { puffer?.beenden(); fs.rm(ordner, { recursive: true, force: true }, () => {}); throw fehler; }
    }
    const sitzung = { id, ordner, quelle, ffmpegQuelle, manifest, manifestToken, puffer, ziel: Object.freeze(ziel), shaderDatei,
      eingangBeenden: () => {
        for (const zugang of zugaenge) zugang.beenden?.();
        if (direktEingang) playerDatei.beenden?.();
        else if (hlsEingang) playerHls.beenden?.();
      },
      verfahren: Object.freeze(verfahren), plan, laufzeit, titel: String(titel || url).slice(0, 120),
      lauf: null, zuletzt: Date.now(), vorrat: vorrat === true };
    this.sitzungen.set(id, sitzung);
    this.laufStarten(sitzung, Math.max(0, Math.floor((Number(start) || 0) / regeln.STUECK_S)));
    sitzung.leerlauf = setInterval(() => {
      if (this.sitzungAbgelaufen(sitzung)) {
        this.log(`[ELFIX HOCHRECHNER] Sitzung nach ${Math.round((Date.now() - sitzung.zuletzt) / 1000)} s ohne Abruf beendet`);
        this.sitzungBeenden(id);
      }
    }, 15000);
    this.log(`[ELFIX HOCHRECHNER] ${sitzung.titel}: ${quelle.hoster} ${quelle.breite}x${quelle.hoehe} -> ${ziel.breite}x${ziel.hoehe} (${namen.join(" + ")})`);
    return { id, playlist: `/s/${id}/index.m3u8`, dauer: quelle.dauer, ziel, quelle: { breite: quelle.breite, hoehe: quelle.hoehe },
      hoster: quelle.hoster, sprache: quelle.sprache, stufen: namen, verfahren: verfahren.titel, plan };
  }

  // Einmalige Kurzprobe je GPU, Modellkette, Eingangs- und Zielgröße.
  // Auch langsame Ergebnisse behalten. Keine Messung am laufenden Stream.
  async sdTempo(plan) {
    const aji = this.aji;
    if (!aji?.geraet || !aji.exe) return 0;
    const key = crypto.createHash("sha256").update(JSON.stringify([regeln.ANIMEJANAI.laufzeit.sha256,
      aji.karte, aji.geraet.id, "cuda-hevc-p4", plan])).digest("hex");
    const datei = path.join(aji.ordner, `sd-tempo-${key}.json`);
    try {
      const cache = JSON.parse(await fs.promises.readFile(datei, "utf8"));
      if (Number.isFinite(cache.fps)) return cache.fps;
    } catch { /* erste Messung */ }
    const tmp = await fs.promises.mkdtemp(path.join(aji.ordner, "sd-test-"));
    try {
      const eingang = path.join(tmp, "probe.mkv");
      const conf = path.join(tmp, "probe.conf");
      const ausgang = path.join(tmp, "aus.mkv");
      const bild = await ausfuehren(this.exe, ["-v", "error", "-f", "lavfi", "-i",
        `testsrc2=s=${plan.eingang.breite}x${plan.eingang.hoehe}:r=24`, "-frames:v", "120", "-c:v", "ffv1", eingang], 4000);
      if (bild.fehler) return 0;
      await fs.promises.writeFile(conf, regeln.ajiPlanKonfiguration(plan));
      const probe = await new Promise(fertig => execFile(aji.exe, ["--input", eingang, "--output", ausgang, "--conf", conf,
        "--slot", "1", "--model-dir", path.join(aji.ordner, "onnx"), "--backend", "cuda", "--device", aji.geraet.id,
        "--vcodec", "hevc_nvenc", "--pix-fmt", "yuv420p", "--vquality", "-preset p4 -tune hq -g 96 -b:v 15M -maxrate 15M -bufsize 15M",
        ...(plan.finalHoehe ? ["--final-resize-height", String(plan.finalHoehe)] : []),
        "--no-reuse-held-frames", "--progress", "json"], { env: aji.umgebung, windowsHide: true, timeout: 9000 },
      (fehler, aus) => fertig(fehler ? "" : aus)));
      const letzte = probe.trim().split(/\r?\n/).reverse().find(zeile => zeile.includes('"phase":"encode"'));
      if (!letzte) return 0;
      const stand = JSON.parse(letzte);
      if (stand.frame !== 120 || !(stand.fps > 0)) return 0;
      await fs.promises.writeFile(datei, JSON.stringify({ fps: stand.fps, karte: aji.karte, plan }));
      return stand.fps;
    } finally { await fs.promises.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
  }

  /** Bildrate der Quelle; fuer die GOP gilt bei unbekanntem Wert weiterhin 24. */
  async bildrateHolen(quelle, unbekannt = 24) {
    if (quelle.metadatenGeprueft) return quelle.fps || unbekannt;
    const ffprobe = path.join(path.dirname(this.exe), "ffprobe.exe");
    const kopf = [quelle.referer ? `Referer: ${quelle.referer}` : "", `User-Agent: ${quelle.agent || AGENT}`]
      .filter(Boolean).map(zeile => `${zeile}\r\n`).join("");
    const aus = await ausfuehren(ffprobe, ["-v", "error", ...(quelle.proxied ? [] : ["-headers", kopf]), "-rw_timeout", "6000000",
      "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate,r_frame_rate,codec_name,pix_fmt,bit_rate,width,height,duration:format=duration,format_name", "-of", "json", quelle.ffmpegAdresse || quelle.adresse], 20000);
    try {
      // TLS-Diagnosen auf stderr dürfen die gültige JSON-Ausgabe nicht entwerten.
      const daten = JSON.parse(aus.stdout);
      const strom = daten.streams?.[0] || {};
      if ((!quelle.breite || !quelle.hoehe) && strom.width > 0 && strom.height > 0) {
        quelle.breite = strom.width;
        quelle.hoehe = strom.height;
      }
      quelle.codec = strom.codec_name;
      quelle.pixelFormat = strom.pix_fmt;
      quelle.videoBitrate = Number(strom.bit_rate) || 0;
      const dauer = Number(daten.format?.duration) || Number(strom.duration);
      if (!(quelle.dauer > 0) && Number.isFinite(dauer) && dauer > 0) quelle.dauer = dauer;
      quelle.format = daten.format?.format_name || quelle.format;
      quelle.fps = regeln.bildrate(strom.avg_frame_rate) || regeln.bildrate(strom.r_frame_rate) || 0;
      quelle.metadatenGeprueft = Boolean(strom.codec_name && quelle.breite > 0 && quelle.hoehe > 0 && quelle.dauer > 0);
      return quelle.fps || unbekannt;
    } catch {
      return unbekannt;
    }
  }

  laufStarten(sitzung, ab) {
    if (sitzung.lauf?.prozess) sitzung.lauf.prozess.kill("SIGKILL");
    if (sitzung.verfahren?.art === "animejanai") return this.ajiLaufStarten(sitzung, ab);
    // Anime4K (Fernseher) wie in 2.1.6 direkt vom Hoster: eine Liste ueber
    // 127.0.0.1 braeche hier ab und zu ab (siehe quellenpuffer.js).
    const laufzeit = sitzung.laufzeit || { exe: this.exe, gpu: this.gpu, vergleich: this.vergleich === true };
    const argumente = regeln.ffmpegArgumente({ quelle: sitzung.manifest ? sitzung.ffmpegQuelle
      : sitzung.quelle.ffmpegAdresse || sitzung.quelle.adresse,
      referer: sitzung.quelle.referer, datei: sitzung.quelle.datei, proxied: sitzung.quelle.proxied,
      agent: sitzung.quelle.agent || AGENT, ab, ziel: sitzung.ziel, shaderDatei: sitzung.shaderDatei, ordner: sitzung.ordner,
      gpu: laufzeit.gpu.nvenc, vulkan: laufzeit.gpu.vulkan, encoder: laufzeit.gpu.encoder, vergleich: laufzeit.vergleich });
    const prozess = spawn(laufzeit.exe, argumente, { windowsHide: true });
    const lauf = { ab, prozess, fehler: "", ende: false, bilder: 0, bilderAm: Date.now() };
    prozess.stderr.on("data", (teil) => { lauf.fehler = `${lauf.fehler}${teil}`.slice(-2000); });
    prozess.on("error", (fehler) => {
      lauf.fehlerhaft = true;
      lauf.fehler = `${lauf.fehler}\n${fehler.message}`.slice(-2000);
      lauf.ende = true;
      lauf.code = 1;
      if (sitzung.lauf === lauf && SPEICHERPLATZ_FEHLER.test(lauf.fehler)) sitzung.warnung = SPEICHERPLATZ_HINWEIS;
    });
    // -progress meldet alle 2 s den Bildzaehler - auch wenn er steht. Er ist
    // das Lebenszeichen: ein langsamer ffmpeg zaehlt weiter, ein haengender nicht.
    prozess.stdout.on("data", (teil) => {
      const zaehler = /frame=(\d+)/g;
      let treffer, bilder = lauf.bilder;
      while ((treffer = zaehler.exec(String(teil)))) bilder = Number(treffer[1]);
      if (bilder > lauf.bilder) {
        if (!lauf.bilderErstAm) { lauf.bilderErstAm = Date.now(); lauf.ersteBilder = bilder; }
        lauf.bilder = bilder; lauf.bilderAm = Date.now();
      }
      if (Date.now() - lauf.bilderAm < STILLSTAND_MS && lauf.stillstandGemeldet) {
        lauf.stillstandGemeldet = false;
        if (sitzung.warnung === lauf.warnung) delete sitzung.warnung;
      }
    });
    prozess.on("exit", (code) => {
      lauf.ende = true;
      lauf.code = code ?? lauf.code ?? 1;
      // Ein Fehler ändert die vor dem Start gewählte GPU nicht.
      if (lauf.code && sitzung.lauf === lauf && GRAFIKSPEICHER_FEHLER.test(lauf.fehler)) {
        sitzung.warnung = "Grafikspeicher reicht nicht. Ein schnelleres Profil wählen oder die Zielauflösung verringern.";
        this.log(`[ELFIX HOCHRECHNER] ${sitzung.warnung}`);
      }
      if (lauf.code && sitzung.lauf === lauf && SPEICHERPLATZ_FEHLER.test(lauf.fehler)) sitzung.warnung = SPEICHERPLATZ_HINWEIS;
      if (lauf.code && sitzung.lauf === lauf) this.log(`[ELFIX HOCHRECHNER] ffmpeg endete mit ${lauf.code}: ${lauf.fehler.split("\n").slice(-3).join(" | ")}`);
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
    const laufzeit = sitzung.laufzeit || { exe: this.exe, aji: this.aji };
    const rohr = path.join("\\\\.\\pipe\\", `elfix-aji-${sitzung.id}-${ab}-${Date.now()}.mkv`);
    const argumenteFuer = (eingang) => regeln.ajiArgumente({ quelle: sitzung.ffmpegQuelle, referer: sitzung.quelle.referer,
      datei: sitzung.quelle.datei, proxied: sitzung.quelle.proxied, agent: sitzung.quelle.agent || AGENT,
      ab, rohr, ordner: sitzung.ordner, ajiOrdner: laufzeit.aji.ordner, stufe: v.stufe, fps: v.fps, zurueck: v.zurueck,
      linien: v.linien ? { ziel: sitzung.ziel } : null, eingang, decoder: laufzeit.decoder });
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
      const conf = path.join(sitzung.ordner, "animejanai.conf");
      if (fs.existsSync(conf)) argumente.rechnen[argumente.rechnen.indexOf("--conf") + 1] = conf;
      if (laufzeit.aji.geraet) argumente.rechnen.push("--device", laufzeit.aji.geraet.id);
      const holen = spawn(laufzeit.exe, argumente.holen, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      const rechnen = spawn(laufzeit.aji.exe, argumente.rechnen, { windowsHide: true, env: laufzeit.aji.umgebung,
        stdio: [holen.stdout, "ignore", "pipe"] });
      const stuecke = spawn(laufzeit.exe, argumente.stuecke, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
      glieder.push(holen, rechnen, stuecke);
      holen.stderr.on("data", (t) => merken("quelle", t));
      rechnen.stderr.on("data", (t) => merken("animejanai", t));
      stuecke.stderr.on("data", (t) => merken("stuecke", t));
      stuecke.stdout.on("data", (teil) => {
        const zaehler = /frame=(\d+)/g;
        let treffer, bilder = lauf.bilder;
        while ((treffer = zaehler.exec(String(teil)))) bilder = Number(treffer[1]);
        if (bilder > lauf.bilder) {
          if (!lauf.bilderErstAm) { lauf.bilderErstAm = Date.now(); lauf.ersteBilder = bilder; }
          lauf.bilder = bilder; lauf.bilderAm = Date.now();
        }
        if (Date.now() - lauf.bilderAm < STILLSTAND_MS && lauf.stillstandGemeldet) {
          lauf.stillstandGemeldet = false;
          if (sitzung.warnung === lauf.warnung) delete sitzung.warnung;
        }
      });
      for (const p of [holen, rechnen]) {
        p.on("error", (f) => { lauf.fehlerhaft = true; merken("start", f.message); alleBeenden(); });
        p.on("exit", (code) => { if (code && !lauf.abgebrochen) alleBeenden(); });
      }
      stuecke.on("error", (f) => { lauf.fehlerhaft = true; merken("start", f.message); alleBeenden(); });
      stuecke.on("exit", (code) => {
        lauf.ende = true;
        const fehlerhaft = lauf.fehlerhaft || code || glieder.some((p) => p.exitCode);
        lauf.code = fehlerhaft ? code || 1 : 0;
        alleBeenden();
        if (fehlerhaft && sitzung.lauf === lauf && SPEICHERPLATZ_FEHLER.test(lauf.fehler)) sitzung.warnung = SPEICHERPLATZ_HINWEIS;
        if (fehlerhaft && sitzung.lauf === lauf) {
          // Bleibt die Quelle stumm, klagt aji nur ueber fehlende Eingabe - den
          // Grund nennt das Glied davor.
          const zeilen = lauf.fehler.split("\n").map((zeile) => zeile.trim()).filter((zeile) => !/^\w+:$/.test(zeile) && zeile);
          const davor = zeilen.filter((zeile) => /^(quelle|puffer|pipe):/.test(zeile)).slice(-2);
          this.log(`[ELFIX HOCHRECHNER] KI-Kette endete: ${[...new Set([...davor,
            ...(sitzung.puffer?.fehler ? [`Quellenpuffer: ${sitzung.puffer.fehler}`] : []), ...zeilen.slice(-2)])].join(" | ").slice(0, 700)}`);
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
    const lauf = sitzung.lauf;
    const sekunden = lauf.bilderErstAm ? (Date.now() - lauf.bilderErstAm) / 1000 : 0;
    const verarbeitungFps = sekunden >= 5 ? Math.round((lauf.bilder - lauf.ersteBilder) / sekunden * 10) / 10 : null;
    return { plan: sitzung.plan, dauer: sitzung.quelle.dauer, fertig: lauf.ende === true && lauf.code === 0, verarbeitungFps, ...(sitzung.warnung ? { warnung: sitzung.warnung } : {}),
      ...(bis >= lauf.ab ? { von: lauf.ab * regeln.STUECK_S,
        bis: Math.min(sitzung.quelle.dauer, (bis + 1) * regeln.STUECK_S) } : {}) };
  }

  /*
   * Ein gescheiterter Lauf ist nicht das Ende der Folge (23.12.2026). Hakte die
   * Quelle einmal, bekam jede weitere Anfrage 502, der Player gab nach sechs
   * Versuchen auf und das KI-Bild blieb bis zum Folgenende aus. Neu angesetzt
   * wird mit demselben Modell und derselben Karte, hoechstens dreimal ohne ein
   * fertiges Stueck. Was sich nicht von selbst behebt, bleibt ein Fehler.
   */
  darfNochmal(sitzung, lauf) {
    if (lauf.fehlerhaft || SPEICHERPLATZ_FEHLER.test(lauf.fehler) || GRAFIKSPEICHER_FEHLER.test(lauf.fehler)) return false;
    if (this.fertigBis(sitzung) >= lauf.ab) sitzung.fehlversuche = 0;
    if ((sitzung.fehlversuche || 0) >= 3) return false;
    sitzung.fehlversuche = (sitzung.fehlversuche || 0) + 1;
    this.log(`[ELFIX HOCHRECHNER] setzt neu an (${sitzung.fehlversuche}/3)`);
    return true;
  }

  async stueckSenden(sitzung, nummer, antwort) {
    const geschlossen = () => {
      if (antwort.destroyed || antwort.writableEnded) return true;
      if (!sitzung.beendet) return false;
      // Beim Folgenwechsel wartet Chromium oft noch auf das nächste Stück.
      // Ohne Antwort belegt jeder alte Abruf weiter eine lokale Verbindung.
      this.senden(antwort, 410, { fehler: "Sitzung beendet" });
      return true;
    };
    if (geschlossen()) return;
    const datei = this.stueckDatei(sitzung, nummer);
    if (!fs.existsSync(datei)) {
      let lauf = sitzung.lauf;
      if (lauf?.ende && lauf.code && !this.darfNochmal(sitzung, lauf)) {
        return this.senden(antwort, 502, { fehler: sitzung.warnung || `ffmpeg: ${lauf.fehler.split("\n").slice(-2).join(" ")}` });
      }
      const bis = this.fertigBis(sitzung);
      const abgedeckt = lauf && !lauf.ende && nummer >= lauf.ab && nummer <= bis + regeln.NEUSTART_AB;
      if (!abgedeckt) this.laufStarten(sitzung, nummer);
      lauf = sitzung.lauf;
      const beginn = Date.now();
      while (!fs.existsSync(datei)) {
        if (geschlossen()) return;
        // Ein neuer Seek besitzt den neuen Lauf. Die alte HTTP-Anfrage darf
        // ihn weder zurücksetzen noch einen Fehler der neuen Stelle melden.
        if (sitzung.lauf !== lauf) return this.senden(antwort, 409, { fehler: "Eine neuere Wiedergabeposition wird vorbereitet" });
        if (Date.now() - beginn > WARTEN_MS) return this.senden(antwort, 503, { fehler: "Stueck nicht rechtzeitig fertig" });
        this.stillstandPruefen(sitzung);
        if (lauf?.ende && !fs.existsSync(datei)) {
          return this.senden(antwort, 502, { fehler: sitzung.warnung || `ffmpeg: ${lauf.fehler.split("\n").slice(-2).join(" ")}` });
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    if (geschlossen()) return;
    const groesse = fs.statSync(datei).size;
    antwort.writeHead(200, { "content-type": "video/mp2t", "content-length": groesse, "cache-control": "no-store" });
    await require("node:stream/promises").pipeline(fs.createReadStream(datei), antwort);
  }

  /** Ein ausbleibender Bildzähler wird einmal je Lauf gemeldet. */
  stillstandPruefen(sitzung) {
    const lauf = sitzung.lauf;
    if (!lauf || lauf.ende || lauf.bilder === 0 || lauf.stillstandGemeldet) return;
    if (Date.now() - lauf.bilderAm < STILLSTAND_MS) return;
    lauf.stillstandGemeldet = true;
    lauf.warnung = "Der Hochrechner liefert gerade keine neuen Bilder. Ein schnelleres Profil wählen, wenn der Puffer nicht reicht.";
    sitzung.warnung = lauf.warnung;
    this.log(`[ELFIX HOCHRECHNER] ${sitzung.warnung} (${Math.round((Date.now() - lauf.bilderAm) / 1000)} s, Bild ${lauf.bilder})`);
  }


  /** Volle HLS-Puffer und Pausen sind keine verwaisten Desktop-Sitzungen. */
  sitzungAbgelaufen(sitzung, jetzt = Date.now()) {
    // Ein voller HLS-Puffer erzeugt keine GETs. Auch eine Pause darf die aktive
    // Sitzung samt fertig gerechneter Segmente nicht nach 90 s verschwinden lassen.
    return !sitzung.gehalten && jetzt - sitzung.zuletzt > (sitzung.vorrat ? 5 * 60 * 1000 : LEERLAUF_MS);
  }

  // Nur im Desktop-IPC zurückgeben. Die Adresse enthält das lokale Sitzungstoken.
  originalAdresse(id) {
    const sitzung = this.sitzungen.get(id);
    return sitzung?.puffer?.ordner ? sitzung.ffmpegQuelle : "";
  }

  /** Der eigene Player gibt diese Sitzung beim Quellenwechsel explizit frei. */
  sitzungHalten(id) {
    const sitzung = this.sitzungen.get(id);
    if (!sitzung || sitzung.beendet) return false;
    sitzung.gehalten = true;
    sitzung.vorrat = false;
    return true;
  }

  sitzungRuhen(id) {
    const sitzung = this.sitzungen.get(id);
    const lauf = sitzung?.lauf;
    if (!lauf || lauf.ende) return;
    // Ein späteres fehlendes Segment startet bei Bedarf wieder denselben Plan.
    sitzung.lauf = null;
    lauf.prozess?.kill("SIGKILL");
  }

  sitzungBeenden(id) {
    const sitzung = this.sitzungen.get(id);
    if (!sitzung) return;
    this.sitzungen.delete(id);
    sitzung.beendet = true;
    clearInterval(sitzung.leerlauf);
    try { sitzung.lauf?.prozess?.kill("SIGKILL"); } catch { /* schon weg */ }
    sitzung.puffer?.beenden();
    try { sitzung.eingangBeenden?.(); } catch { /* Zugang bereits freigegeben */ }
    setTimeout(() => fs.rm(sitzung.ordner, { recursive: true, force: true }, () => {}), 2000);
  }
}

/**
 * Sitzungsordner frueherer Laeufe loeschen. Beim Beenden bleibt der laufende
 * liegen: sein Loeschen wartet zwei Sekunden auf ffmpeg, und so lange lebt die
 * App dann nicht mehr. Bis 2.1.30 raeumte sie niemand weg - gemessen am
 * 30.12.2026: 42 Ordner, 37 GB.
 */
async function sitzungsresteAufraeumen(ordner, inBenutzung = () => false) {
  let namen = [];
  try { namen = await fs.promises.readdir(ordner); } catch { return { anzahl: 0, bytes: 0 }; }
  let anzahl = 0;
  let bytes = 0;
  for (const id of namen) {
    if (!/^[0-9a-f]{16}$/.test(id) || inBenutzung(id)) continue;
    const pfad = path.join(ordner, id);
    let umfang = 0;
    try {
      for (const datei of await fs.promises.readdir(pfad)) umfang += (await fs.promises.stat(path.join(pfad, datei))).size;
      if (inBenutzung(id)) continue;
      await fs.promises.rm(pfad, { recursive: true, force: true });
      anzahl += 1;
      bytes += umfang;
    } catch { /* noch belegt - beim naechsten Start */ }
  }
  return { anzahl, bytes };
}

module.exports = { Hochrechner, medienadressePruefen, sitzungsresteAufraeumen, ffmpegBereitstellen, ffmpegKann, gpuWaehlen, quelleAufloesen, animejanaiBereitstellen,
  realesrganBereitstellen, realesrganVorhanden, animejanaiVorhanden,
  firewallVorhanden, firewallFreigeben, FIREWALL_NAME };
