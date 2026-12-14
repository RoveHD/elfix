"use strict";

// Clear MPEG-DASH wird mit dash.js und einem echten HTMLVideoElement getestet.
// Die MPD samt fMP4-Segmenten ist ein kleiner lokaler H.264/AAC-Fixture.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const fixture = path.join(__dirname, "fixtures", "dash-clear");
const root = path.resolve(__dirname, "..");
const dashAdapter = pathToFileURL(path.join(root, "src", "renderer", "spieler-dash.js")).href;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-dash-player-"));
const requests = [];
let server;
let window;
let closed = false;
const watchdog = setTimeout(() => finish(1, new Error("DASH-Player-Test hat sein Zeitlimit ueberschritten")), 30000);

function finish(code, error) {
  if (closed) return;
  closed = true;
  clearTimeout(watchdog);
  if (error) console.error(error.stack || error);
  try { window?.destroy(); } catch { /* already closed */ }
  server?.close(() => app.quit());
  if (!server?.listening) app.quit();
  app.exitCode = code;
}

function dateiAntwort(anfrage, antwort) {
  const datei = path.join(fixture, path.basename(new URL(anfrage.url, "http://127.0.0.1").pathname));
  if (!datei.startsWith(fixture + path.sep) || !fs.existsSync(datei)) {
    antwort.writeHead(404).end();
    return;
  }
  const stat = fs.statSync(datei);
  const ext = path.extname(datei);
  const mime = ext === ".mpd" ? "application/dash+xml" : "video/mp4";
  const range = /^bytes=(\d+)-(\d*)$/i.exec(anfrage.headers.range || "");
  antwort.setHeader("Access-Control-Allow-Origin", "*");
  antwort.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  antwort.setHeader("Access-Control-Allow-Headers", "Range");
  antwort.setHeader("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
  antwort.setHeader("Accept-Ranges", "bytes");
  antwort.setHeader("Content-Type", mime);
  if (anfrage.method === "OPTIONS") return antwort.writeHead(204).end();
  if (range) {
    const start = Number(range[1]);
    const ende = Math.min(range[2] ? Number(range[2]) : stat.size - 1, stat.size - 1);
    if (start >= stat.size || ende < start) return antwort.writeHead(416, { "Content-Range": `bytes */${stat.size}` }).end();
    antwort.writeHead(206, { "Content-Length": ende - start + 1, "Content-Range": `bytes ${start}-${ende}/${stat.size}` });
    if (anfrage.method === "HEAD") return antwort.end();
    return fs.createReadStream(datei, { start, end: ende }).pipe(antwort);
  }
  antwort.writeHead(200, { "Content-Length": stat.size });
  if (anfrage.method === "HEAD") return antwort.end();
  fs.createReadStream(datei).pipe(antwort);
}

async function main() {
  app.setPath("userData", profile);
  app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
  server = http.createServer((anfrage, antwort) => {
    requests.push({ method: anfrage.method, url: anfrage.url, range: Boolean(anfrage.headers.range) });
    dateiAntwort(anfrage, antwort);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  const html = path.join(profile, "dash.html");
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><video id="video" playsinline></video>
<script src="${dashAdapter}"></script><script>
window.__dash = { started: false, initialized: false, error: null, controller: null };
document.addEventListener('DOMContentLoaded', async () => {
  try {
    window.__dash.started = !window.dashjs;
    window.__dash.controller = await window.ElfixDash.attach(document.querySelector('#video'),
      'http://127.0.0.1:${port}/stream.mpd', {
        autoplay: true,
        onInitialized: () => { window.__dash.initialized = true; },
        onError: error => { window.__dash.error = error.message; }
      });
  } catch (error) { window.__dash.error = String(error && error.message || error); }
});
</script>`);

  window = new BrowserWindow({ show: false, webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false
  } });
  window.webContents.on("console-message", (_event, _level, message) => {
    if (/dash\.js|DASH/i.test(message)) console.log(`DASH console: ${message.slice(0, 180)}`);
  });
  await window.loadFile(html);
  const read = expression => window.webContents.executeJavaScript(expression);
  const waitFor = async (expression, label, timeout = 9000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const state = await read(expression);
      if (state) return state;
      const error = await read("window.__dash.error");
      if (error) throw new Error(`${label}: ${error}`);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error(`${label}: timed out`);
  };

  const lazy = await waitFor("window.__dash.started", "Adapter did not load");
  assert.equal(lazy, true, "dash.js should load only after DASH attach");
  const playing = await waitFor(`(() => { const v=document.querySelector('#video'); return window.__dash.initialized && v.currentTime > .6 && v.videoWidth === 128; })()`, "DASH video did not start");
  assert.equal(playing, true);
  const audio = await waitFor("document.querySelector('#video').webkitAudioDecodedByteCount > 0", "AAC audio did not decode", 3000);
  assert.equal(audio, true);

  const paused = await read(`(async()=>{const v=document.querySelector('#video');v.pause();const t=v.currentTime;await new Promise(r=>setTimeout(r,350));return [v.paused,Math.abs(v.currentTime-t)<.08]})()`);
  assert.equal(paused[0], true, "pause should control DASH's native video element");
  const before = await read("document.querySelector('#video').currentTime");
  await read("document.querySelector('#video').currentTime = 2.2");
  await read("document.querySelector('#video').play()");
  await waitFor("document.querySelector('#video').currentTime > 2.45", "DASH seek did not resume");
  assert(requests.some(r => r.url === "/stream.mpd"), "MPD should be requested locally");
  assert(requests.some(r => /chunk-[01]-/.test(r.url)), "both video and audio segments should load");
  console.log(`OK    DASH Clear-VOD ${JSON.stringify({ width: 128, audioBytes: await read("document.querySelector('#video').webkitAudioDecodedByteCount"), seekFrom: before, rangedRequests: requests.filter(r => r.range).length })}`);
  await read("window.__dash.controller.destroy()");
  finish(0);
}

app.whenReady().then(main).catch(error => finish(1, error));
