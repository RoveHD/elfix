"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "../..");
const assets = path.join(root, "android/app/src/main/assets/kern");
const files = fs.readFileSync(path.join(root, "android/app/build.gradle"), "utf8")
  .split("def kernModule = [")[1].split("]")[0].match(/"[^"]+\.js"/g).map(s => JSON.parse(s));
const requests = [];
const aborted = [];
let answer = () => null;
let context;
context = vm.createContext({
  console, URL, AbortController, AbortSignal, setTimeout, clearTimeout, atob, btoa,
  TextEncoder, TextDecoder, Uint8Array, Map, Set,
  AndroidKern: {
    netzStart(id, url, options) {
      requests.push({ id, url, ...JSON.parse(options) });
      const result = answer(url);
      if (result) queueMicrotask(() => context.ElfixKern.netzFertig(id, {
        status: 200, url, kopf: {}, koerper: result
      }));
    },
    netzAbbrechen(id) { aborted.push(id); },
    bereit() {}, protokoll() {}
  }
});
context.window = context;
vm.runInContext(fs.readFileSync(path.join(assets, "kern-knoten.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(assets, "kern-host.js"), "utf8"), context);
for (const file of files) context.ElfixKern.quelle(path.basename(file),
  fs.readFileSync(path.join(root, "StreamingBrowserElectron", file), "utf8"));
for (const file of ["direkt-android.js", "watchparty-bruecke.js"]) {
  context.ElfixKern.quelle(file, fs.readFileSync(path.join(assets, "eigen", file), "utf8"));
}
const direct = context.ElfixKern.require("direkt-android");
let count = 0;
async function test(name, fn) {
  await fn();
  count++;
  console.log("OK " + name);
}
const episode = n => `https://aniworld.to/anime/stream/test/staffel-1/episode-${n}`;
async function main() {
  await test("Android resolves the desktop parser through the real Java fetch bridge", async () => {
    answer = () => '<video><source src="https://cdn.example/movie.m3u8"></video>';
    const result = await direct.aufloesen("https://hoster.example/e/film", episode(1), "Android-Test");
    assert.equal(result.ok, true);
    assert.equal(result.quelle.adresse, "https://cdn.example/movie.m3u8");
    assert.equal(result.kopfzeilen.referer, "https://hoster.example/");
    assert.equal(result.kopfzeilen["user-agent"], "Android-Test");
    assert.equal(requests.at(-1).maxBytes, 4 * 1024 * 1024);
  });
  await test("Closing aborts the active Java request and ignores its late reply", async () => {
    answer = () => null;
    const pending = direct.aufloesen("https://hoster.example/slow", episode(1), "Android-Test");
    const request = requests.at(-1);
    direct.abbrechen();
    const result = await pending;
    assert.equal(result.ok, false);
    assert.ok(aborted.includes(request.id));
    context.ElfixKern.netzFertig(request.id, { status: 200, koerper: '<source src="https://cdn.example/late.mp4">' });
  });
  await test("A new load cancels the previous load", async () => {
    const first = direct.aufloesen("https://hoster.example/old", episode(1), "Android-Test");
    answer = () => '<source src="https://cdn.example/new.mp4">';
    const second = direct.aufloesen("https://hoster.example/new", episode(2), "Android-Test");
    assert.equal((await first).ok, false);
    assert.equal((await second).quelle.adresse, "https://cdn.example/new.mp4");
  });
  await test("Observed ads and live playlists are rejected", async () => {
    answer = () => "#EXTM3U\n#EXT-X-TARGETDURATION:30\n#EXTINF:30,\nad.ts\n#EXT-X-ENDLIST";
    assert.equal((await direct.pruefen("https://cdn.example/ad.m3u8", "https://hoster.example/e", "UA")).ok, false);
    answer = () => "#EXTM3U\n#EXT-X-TARGETDURATION:130\n#EXTINF:130,\nlive.ts";
    assert.equal((await direct.pruefen("https://cdn.example/live.m3u8", "https://hoster.example/e", "UA")).ok, false);
  });
  await test("Observed full HLS streams retain playback headers", async () => {
    answer = () => "#EXTM3U\n#EXT-X-TARGETDURATION:130\n#EXTINF:130,\nvideo.ts\n#EXT-X-ENDLIST";
    const result = await direct.pruefen("https://cdn.example/movie.m3u8", "https://hoster.example/e", "UA");
    assert.equal(result.ok, true);
    assert.equal(result.kopfzeilen.origin, "https://hoster.example");
  });
  await test("Next episode skips combined episodes and does not guess missing episodes", () => {
    const stand = { folgen: [1, 2, 3].map(n => ({ staffel: 1, folge: n, url: episode(n), gesperrt: n === 2 })) };
    assert.equal(direct.naechste(stand, episode(1)).folge, 3);
    assert.equal(direct.naechste(stand, episode(5)), null);
  });
  await test("Next season requires the current episode and the end of its list", () => {
    const stand = { folgen: [1, 2].map(n => ({ staffel: 1, folge: n, url: episode(n) })),
      staffeln: [{ staffel: 3, url: "season3" }, { staffel: 2, url: "season2" }] };
    assert.equal(direct.naechsteStaffel(stand, episode(1)), null);
    assert.equal(direct.naechsteStaffel(stand, episode(5)), null);
    assert.equal(direct.naechsteStaffel(stand, episode(2)).url, "season2");
  });
  await test("Room Next skips only confirmed pure filler; default keeps every episode", () => {
    const stand = { folgen: [1, 2, 3, 4].map(n => ({ staffel: 1, folge: n, url: episode(n),
      filler: n === 2 ? { type: "filler" } : n === 3 ? { type: "mixed_canon/filler" } : undefined })) };
    assert.equal(direct.naechstePlan(stand, episode(1), false, [1]).ziel.folge, 2);
    const plan = direct.naechstePlan(stand, episode(1), true, [1]);
    assert.equal(plan.ziel.folge, 3);
    assert.equal(plan.uebersprungen, 1);
    delete stand.folgen[1].filler;
    assert.equal(direct.naechstePlan(stand, episode(1), true, [1]).ziel.folge, 2);
  });
  await test("Room Next reads every missing season before using a later known candidate", () => {
    const e = (s, n, type) => ({ staffel: s, folge: n,
      url: `https://aniworld.to/anime/stream/test/staffel-${s}/episode-${n}`, filler: { type } });
    const stand = { folgen: [e(1, 1, "manga_canon"), e(1, 2, "filler"), e(3, 1, "manga_canon")],
      staffeln: [1, 2, 3].map(staffel => ({ staffel, url: `staffel-${staffel}` })) };
    assert.equal(direct.naechstePlan(stand, episode(1), true, [1, 3]).lesen.staffel, 2);
    stand.folgen.push(e(2, 1, "filler"), e(2, 2, "filler"));
    const plan = direct.naechstePlan(stand, episode(1), true, [1, 2, 3]);
    assert.equal(plan.ziel.staffel, 3);
    assert.equal(plan.uebersprungen, 3);
    assert.equal(direct.naechstePlan(stand, episode(99), true, [1, 2, 3]).ziel, null);
    assert.equal(direct.naechstePlan(stand, episode(99), true, [1, 2, 3]).fehler, "source-unavailable");
    stand.folgen[2].url = "https://aniworld.to/anime/stream/fremd/staffel-3/episode-1";
    assert.equal(direct.naechstePlan(stand, episode(1), true, [1, 2, 3]).fehler, "source-unavailable");
  });
  await test("Room Next exhausts a filler-only final season without guessing an episode", () => {
    const stand = { folgen: [1, 2].map(n => ({ staffel: 1, folge: n,
      url: episode(n), filler: { type: "filler" } })), staffeln: [{ staffel: 1, url: "s1" }] };
    const plan = direct.naechstePlan(stand, episode(1), true, [1]);
    assert.equal(plan.ziel, null);
    assert.equal(plan.uebersprungen, 1);
    assert.equal(plan.lesen, undefined);
  });
  await test("Android room bridge separates a guest Next intent from manual navigation", () => {
    const calls = [];
    class Rooms {
      konfigurieren() {}
      status() { return { rooms: [] }; }
      fillerSetzen(...args) { calls.push(["filler", ...args]); return true; }
      naechsteMelden(...args) { calls.push(["target", ...args]); return true; }
      naechsteAnfordern(...args) { calls.push(["next", ...args]); return true; }
      steuernMitAdresse(...args) { calls.push(["manual", ...args]); return true; }
    }
    const module = { exports: {} };
    vm.runInNewContext(fs.readFileSync(path.join(assets, "eigen/watchparty-bruecke.js"), "utf8"), {
      module, window: {}, console, URL, setTimeout, clearTimeout,
      require: name => name === "watchparty-raeume" ? { WatchpartyRaeume: Rooms }
        : context.ElfixKern.require(name)
    });
    const bridge = module.exports;
    bridge.konfigurieren({ enabled: true, rooms: ["salon"] });
    assert.equal(bridge.fillerSetzen("salon", true), true);
    assert.equal(bridge.naechsteAnfordern("serie:test", "s1e1", "salon"), true);
    bridge.naechsteMelden("serie:test", { fromEpisodeId: "s1e1", url: episode(3), fillerVersion: 2 }, "salon");
    bridge.folgenwechselMelden("serie:test", episode(2), "salon", "s1e1");
    assert.deepEqual(calls[0], ["filler", "salon", true]);
    assert.deepEqual(calls[1], ["next", "serie:test", "s1e1", "salon"]);
    assert.equal(calls[2][2].fillerVersion, 2);
    assert.deepEqual(calls[3], ["manual", "serie:test", "navigate", 0, episode(2), "salon", "s1e1"]);
  });
  await test("Native Watchparty uses the shared validation and keeps the host's position", () => {
    const wp = context.ElfixKern.require("watchparty-bruecke");
    const result = wp.steuerungPruefen({ key: "serie:test", room: "r", action: "pause", position: 40,
      sequenceId: 1, episodeId: "s1e1" }, { nativ: true, binHost: true, gleicheAdresse: true, season: 1, episode: 1 });
    assert.equal(result.nichtSpringen, false);
    assert.equal(result.position, 40);
    assert.equal(result.ereignis.playing, false);
    assert.equal(wp.steuerungPruefen({ key: "serie:test", room: "r", action: "play", position: 12,
      sequenceId: 0, episodeId: "s1e2" }, { nativ: true, gleicheAdresse: false, season: 1, episode: 1 }).tun, "nichts");
  });
  await test("Native syncstart keeps the agreed position until startAt and only catches up lateness", () => {
    const wp = context.ElfixKern.require("watchparty-bruecke");
    const ereignis = {
      videoTime: 42, timestamp: 9000, playing: true, hatUhr: true,
      versatz: 0, startAt: 10_000, tempo: 2
    };
    assert.equal(wp.nativeZielBerechnen(ereignis, 9500), 42);
    assert.equal(wp.nativeZielBerechnen(ereignis, 10_000), 42);
    assert.equal(wp.nativeZielBerechnen(ereignis, 10_500), 43);
  });
  await test("Web syncstart preserves an authoritative paused state", () => {
    const wp = context.ElfixKern.require("watchparty-bruecke");
    const result = wp.steuerungPruefen({
      key: "serie:web-pause", room: "pause-room", action: "syncstart",
      syncId: "pause-start-1", position: 35, videoTime: 35, playing: false,
      sequenceId: 1, timestamp: 1000, episodeId: "s1e1"
    }, { nativ: false, binHost: false, gleicheAdresse: true, season: 1, episode: 1 });
    assert.equal(result.tun, "syncstart");
    assert.ok(result.skript.includes('const aktion = "pause"'));
  });
  await test("Learned intro markers are gone from the shared core", () => {
    assert.equal(typeof direct.intro, "undefined");
    assert.equal(fs.existsSync(path.join(assets, "eigen", "marken-bruecke.js")), false);
  });
  await test("Buffered Watchparty commands recalculate target time after loading", () => {
    const result = direct.befehlJetzt({ position: 1, ereignis: {
      videoTime: 30, playing: true, hatUhr: true, timestamp: Date.now() - 3000, versatz: 0
    } });
    assert.ok(result.position >= 33 && result.position < 34);
    assert.equal(direct.befehlJetzt({ position: 1, ereignis: { videoTime: 30, playing: false } }).position, 30);
  });
  console.log(`${count}/${count} Android-Direktprüfungen bestanden.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
