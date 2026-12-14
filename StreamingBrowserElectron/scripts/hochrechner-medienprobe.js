"use strict";

// Explizite Integrationsprüfung mit einem echten, lokal bereitgestellten Clip.
// ELFIX_MEDIEN_QUELLE und ELFIX_FFMPEG müssen auf vorhandene Dateien zeigen.
// Erzeugte Varianten liegen ausschließlich in einem neuen temporären Ordner.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const crypto = require("node:crypto");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const ausfuehren = promisify(execFile);
const regeln = require("../src/hochrechner");
const { Hochrechner } = require("../src/hochrechner-dienst");

(async () => {
  const quelle = process.env.ELFIX_MEDIEN_QUELLE;
  const ffmpeg = process.env.ELFIX_FFMPEG;
  assert(quelle && fs.existsSync(quelle), "ELFIX_MEDIEN_QUELLE fehlt");
  assert(ffmpeg && fs.existsSync(ffmpeg), "ELFIX_FFMPEG fehlt");
  const ffprobe = path.join(path.dirname(ffmpeg), process.platform === "win32" ? "ffprobe.exe" : "ffprobe");
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-formatprobe-"));
  const start = ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i", quelle, "-t", "7", "-map", "0:v:0", "-map", "0:a:0"];
  const optionen = { cwd: ordner, windowsHide: true, timeout: 90000, maxBuffer: 8 * 1024 ** 2 };
  const varianten = [
    ["MP4", "h264", "h264.mp4", ["-c", "copy", "-movflags", "+faststart"]],
    ["MOV", "h264", "h264.mov", ["-c", "copy", "-movflags", "+faststart"]],
    ["MKV", "h264", "h264.mkv", ["-c", "copy"]],
    ["MPEG-TS", "h264", "h264.ts", ["-c", "copy"]],
    ["MP4", "hevc", "hevc.mp4", ["-c:v", "libx265", "-preset", "ultrafast", "-x265-params", "log-level=error", "-c:a", "copy", "-movflags", "+faststart"]],
    ["WebM", "vp9", "vp9.webm", ["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus"]],
    ["MKV", "av1", "av1.mkv", ["-c:v", "libsvtav1", "-preset", "12", "-c:a", "libopus"]],
    ["HLS", "h264", "quelle.m3u8", ["-c:v", "libx264", "-preset", "veryfast", "-g", "48", "-keyint_min", "48", "-sc_threshold", "0", "-c:a", "aac", "-f", "hls", "-hls_time", "2", "-hls_list_size", "0"]],
    ["DASH", "h264", "quelle.mpd", ["-c:v", "libx264", "-preset", "veryfast", "-g", "48", "-keyint_min", "48", "-sc_threshold", "0", "-c:a", "aac", "-f", "dash", "-seg_duration", "2"]]
  ];
  for (const [container, codec, name, args] of varianten) {
    await ausfuehren(ffmpeg, [...start, ...args, path.join(ordner, name)], optionen);
    console.log("erstellt", container, codec);
  }
  let ranges = 0;
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, "http://localhost").pathname).slice(1);
    if (!name || path.basename(name) !== name || !fs.existsSync(path.join(ordner, name))) { res.writeHead(404).end(); return; }
    const datei = path.join(ordner, name), size = fs.statSync(datei).size;
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
    const von = range ? Number(range[1]) : 0;
    const bis = range && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (von >= size || bis < von) { res.writeHead(416, { "content-range": `bytes */${size}` }).end(); return; }
    if (range) ranges++;
    res.writeHead(range ? 206 : 200, { "accept-ranges": "bytes", "content-length": bis - von + 1,
      ...(range ? { "content-range": `bytes ${von}-${bis}/${size}` } : {}),
      "connection": "close",
      "content-type": name.endsWith(".mpd") ? "application/dash+xml" : name.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" : "application/octet-stream" });
    if (req.method === "HEAD") { res.end(); return; }
    const strom = fs.createReadStream(datei, { start: von, end: bis });
    res.on("close", () => strom.destroy());
    strom.on("error", () => res.destroy());
    strom.pipe(res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const h = new Hochrechner({ ordner, zugang: () => "" });
  h.exe = ffmpeg;
  const ergebnisse = [];
  try {
    for (const [container, codec, name] of varianten) {
      const medium = { adresse: `http://127.0.0.1:${server.address().port}/${name}`, proxied: true };
      const fps = await h.bildrateHolen(medium, 0);
      assert.equal(medium.codec, codec);
      assert(medium.dauer > 6 && medium.breite === 854 && medium.hoehe === 480 && fps > 23,
        JSON.stringify({ container, codec, dauer: medium.dauer, breite: medium.breite, hoehe: medium.hoehe, fps }));
      const abruf = regeln.ajiArgumente({ quelle: medium.adresse, datei: container !== "HLS", proxied: true,
        ab: 1, rohr: "unbenutzt", ordner, ajiOrdner: ordner }).holen;
      const ausgang = path.join(ordner, name + ".nut");
      const decodiert = await ausfuehren(ffmpeg, [...abruf.slice(0, -1), "-t", "0.8", ausgang], optionen);
      assert(fs.statSync(ausgang).size > 1000, `${container}: keine dekodierten Bilder. ${decodiert.stderr}`);
      const daten = JSON.parse((await ausfuehren(ffprobe, ["-v", "error", "-show_entries", "stream=codec_name,width,height", "-of", "json", ausgang], optionen)).stdout);
      assert(daten.streams.some(s => s.codec_name === "rawvideo" && s.width === 854 && s.height === 480));
      assert(daten.streams.some(s => s.codec_name === "pcm_s16le"));
      ergebnisse.push({ container, codec, dauer: medium.dauer, fps, breite: medium.breite, hoehe: medium.hoehe,
        probe: true, decoder: true, audio: true, seek: 4, models: "nicht geprüft" });
      console.log("OK", container, codec, "Probe, Audio-/Videodekodierung und Seek auf 4 s");
    }
    assert(ranges > 0);
    fs.writeFileSync(path.join(ordner, "ergebnisse.json"), JSON.stringify({
      quelleSha256: crypto.createHash("sha256").update(fs.readFileSync(quelle)).digest("hex"),
      ffmpeg: (await ausfuehren(ffmpeg, ["-version"], optionen)).stdout.split(/\r?\n/)[0],
      am: new Date().toISOString(), ranges, ergebnisse
    }, null, 2));
    console.log("Ergebnisse", path.join(ordner, "ergebnisse.json"));
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(fehler => { console.error(fehler.message); process.exitCode = 1; });
