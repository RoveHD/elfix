"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const WS = require("../../sync-server/node_modules/ws");
const relay = path.join(__dirname, "../../sync-server/server.js");
const base = "https://aniworld.to/anime/stream/bleach/staffel-7/episode-";
const KEY = "filler-title";

function client(port, name) {
  const messages = [], waiters = [];
  const socket = new WS(`ws://127.0.0.1:${port}`);
  socket.on("message", (raw) => {
    const m = JSON.parse(String(raw));
    messages.push(m);
    for (const w of [...waiters]) {
      if (messages.length <= w.from || !w.predicate(m)) continue;
      clearTimeout(w.timer);
      waiters.splice(waiters.indexOf(w), 1);
      w.resolve(m);
    }
  });
  return {
    socket, messages,
    send: (m) => socket.send(JSON.stringify(m)),
    async join(room) {
      await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
      this.send({ type: "join", room, name, capabilities: ["playback-recovery-v1", "roomfiller-v1"],
        deviceProof: crypto.createHash("sha256").update(name).digest("base64url") });
      const state = await this.wait(0, (m) => m.type === "state" && m.you);
      this.id = state.you;
      return state;
    },
    wait(from, predicate) {
      const found = messages.slice(from).find(predicate);
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const w = { from, predicate, resolve, timer: setTimeout(() => {
          waiters.splice(waiters.indexOf(w), 1);
          reject(Error(`Timeout ${name}: ${JSON.stringify(messages.slice(from))}`));
        }, 5000) };
        waiters.push(w);
      });
    },
    async barrier() {
      const from = messages.length, t0 = Math.random();
      this.send({ type: "time", t0 });
      await this.wait(from, (m) => m.type === "timeack" && m.t0 === t0);
    },
    state() { return messages.filter((m) => m.type === "state").at(-1); }
  };
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const port = probe.address().port;
      probe.close((err) => err ? reject(err) : resolve(port));
    });
  });
}

async function start(port, dir) {
  const server = spawn(process.execPath, [relay], {
    env: { ...process.env, PORT: String(port), STATE_DIRECTORY: dir },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let errors = "";
  server.stderr.on("data", (data) => { errors += String(data); });
  await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(Error(`Relay start timeout: ${errors}`)), 6000);
    server.once("exit", (code) => { clearTimeout(timer); reject(Error(`Relay exited ${code}: ${errors}`)); });
    server.stdout.on("data", (data) => {
      output += String(data);
      if (output.includes(`auf Port ${port} (Ablage:`)) { clearTimeout(timer); resolve(); }
    });
  });
  return server;
}

async function stop(server) {
  if (server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill();
  await exited;
}

(async () => {
  const port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-roomfiller-"));
  const clients = [];
  let server;
  try {
    server = await start(port, dir);
    const host = client(port, "Roomfiller Host"), guest = client(port, "Roomfiller Guest"), other = client(port, "Roomfiller Other");
    clients.push(host, guest, other);
    const [initial, , outside] = await Promise.all([host.join("filler-a"), guest.join("filler-a"), other.join("filler-b")]);
    assert.ok(initial.features.includes("roomfiller"));
    assert.equal(initial.fillerUeberspringen, false);
    assert.equal(outside.fillerUeberspringen, false);
    host.send({ type: "share", item: { key: KEY, url: base + "15", title: "Bleach", type: "serie", season: 7, episode: 15 } });
    await host.wait(0, (m) => m.type === "state" && m.shared?.some((e) => e.key === KEY));
    guest.send({ type: "enter", key: KEY });
    await host.wait(0, (m) => m.type === "state" && m.shared?.[0]?.memberIds.length === 2);
    host.send({ type: "here", key: KEY, position: 100, paused: false, url: base + "15", season: 7, episode: 15, playerSessionId: "h" });
    await host.wait(0, (m) => m.type === "state" && m.shared?.[0]?.hostId === host.id);
    guest.send({ type: "here", key: KEY, position: 100, paused: false, url: base + "15", season: 7, episode: 15, playerSessionId: "g" });
    await guest.barrier();

    // Gebuchter Fortschritt kann schon voraus sein, obwohl der Player noch
    // Folge 15 zeigt. Der Next-Ursprung ist dann die wirkliche Live-Folge.
    let aheadMark = host.messages.length;
    host.send({ type: "control", action: "play", key: KEY, position: 100, url: base + "15" });
    const initialPlay = await host.wait(aheadMark, (m) => m.type === "syncprepare");
    host.send({ type: "syncready", key: KEY, syncId: initialPlay.syncId });
    guest.send({ type: "syncready", key: KEY, syncId: initialPlay.syncId });
    await host.wait(aheadMark, (m) => m.type === "syncstart" && m.syncId === initialPlay.syncId);
    host.send({ type: "share", item: { key: KEY, url: base + "15", title: "Bleach", type: "serie", season: 7, episode: 16 } });
    await host.wait(aheadMark, (m) => m.type === "state" && m.shared?.[0]?.episode === 16);
    assert.equal(host.state().shared[0].live.url, base + "15");

    // Ein Gast stellt die Raumregel; der andere Raum bleibt unabhaengig.
    let mark = host.messages.length;
    guest.send({ type: "roomfiller", enabled: true });
    let state = await host.wait(mark, (m) => m.type === "state" && m.fillerUeberspringen);
    assert.equal(state.fillerVersion, 1);
    assert.equal(state.shared[0].fillerUeberspringen, true);
    await other.barrier();
    assert.equal(other.state().fillerUeberspringen, false);

    // Kalter Gast meldet widersprechendes lokales Ziel; nur Host darf melden.
    guest.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e15", url: base + "16", fillerVersion: 1 });
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e15", url: base + "16" });
    const request = await host.wait(mark, (m) => m.type === "control" && m.action === "nextrequest");
    assert.equal(request.fillerVersion, 1);
    await guest.barrier();
    assert.equal(host.messages.slice(mark).some((m) => m.type === "syncprepare"), false);

    // Die Regel aendert sich, waehrend AnimeFillerList noch antwortet.
    guest.send({ type: "roomfiller", enabled: false });
    state = await host.wait(mark, (m) => m.type === "state" && m.fillerVersion === 2);
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e15", url: base + "19", fillerVersion: 1 });
    await host.barrier();
    assert.equal(host.messages.slice(mark).some((m) => m.type === "syncprepare"), false, "alte asynchrone Antwort startete die Runde");
    guest.send({ type: "roomfiller", enabled: true });
    state = await host.wait(mark, (m) => m.type === "state" && m.fillerVersion === 3);
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e15", url: base + "19", beschriftung: "Staffel 7 · Folge 19", uebersprungen: 3, fillerVersion: 3 });
    const prepare = await host.wait(mark, (m) => m.type === "syncprepare");
    const guestPrepare = await guest.wait(0, (m) => m.type === "syncprepare" && m.syncId === prepare.syncId);
    assert.equal(prepare.url, base + "19");
    assert.equal(guestPrepare.url, prepare.url);
    assert.equal(host.messages.slice(mark).filter((m) => m.type === "syncprepare").length, 1);

    // Gleichzeitiges zweites Autoplay aus der alten Folge benutzt dieselbe Schranke.
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e15" });
    await guest.barrier();
    assert.equal(host.messages.slice(mark).filter((m) => m.type === "syncprepare").length, 1);
    assert.ok(guest.messages.filter((m) => m.type === "syncprepare" && m.reason === "episode-change")
      .every((m) => m.syncId === prepare.syncId));
    host.send({ type: "syncready", key: KEY, syncId: prepare.syncId });
    guest.send({ type: "syncready", key: KEY, syncId: prepare.syncId });
    await host.wait(mark, (m) => m.type === "syncstart" && m.syncId === prepare.syncId);
    host.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "19", season: 7, episode: 19, playerSessionId: "h2" });
    guest.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "19", season: 7, episode: 19, playerSessionId: "g2" });
    await host.barrier(); await guest.barrier();

    // Manuelle Wahl bleibt frei: ein Gast darf bewusst den Filler oeffnen.
    mark = host.messages.length;
    guest.send({ type: "control", action: "navigate", key: KEY, url: base + "16", position: 0, fromEpisodeId: "s7e19" });
    const manual = await host.wait(mark, (m) => m.type === "syncprepare");
    assert.equal(manual.url, base + "16");
    assert.equal(host.state().fillerUeberspringen, true);
    host.send({ type: "syncready", key: KEY, syncId: manual.syncId });
    guest.send({ type: "syncready", key: KEY, syncId: manual.syncId });
    await host.wait(mark, (m) => m.type === "syncstart" && m.syncId === manual.syncId);
    host.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "16", season: 7, episode: 16, playerSessionId: "h3" });
    guest.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "16", season: 7, episode: 16, playerSessionId: "g3" });
    await host.barrier(); await guest.barrier();

    // Endziel und Anbieterfehler werden abgeschlossen, statt den Druecker
    // mit einem bestaetigten Intent ohne anschliessende Navigation zu lassen.
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e16", url: "", fillerVersion: 3 });
    await host.barrier();
    mark = guest.messages.length;
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e16" });
    await guest.wait(mark, (m) => m.type === "control" && m.action === "nextfailed" && m.reason === "no-next");
    guest.send({ type: "roomfiller", enabled: false });
    await guest.wait(mark, (m) => m.type === "state" && m.fillerVersion === 4);
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e16" });
    await host.wait(0, (m) => m.type === "control" && m.action === "nextrequest" && m.fillerVersion === 4);
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e16", url: "", fillerVersion: 4, fehler: "source-unavailable" });
    await guest.wait(mark, (m) => m.type === "control" && m.action === "nextfailed" && m.reason === "source-unavailable");

    // Live aus laesst die gespeicherte Mitgliedschaft bestehen. Trotzdem darf
    // ein vorheriger Weiterwunsch nach dem Abbruch nichts mehr ausloesen.
    mark = host.messages.length;
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e16" });
    await host.wait(mark, (m) => m.type === "control" && m.action === "nextrequest");
    guest.send({ type: "bye", key: KEY });
    await guest.barrier();
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e16", url: base + "17", fillerVersion: 4 });
    await host.barrier();
    assert.equal(host.messages.slice(mark).some((m) => m.type === "syncprepare"), false,
      "spaete Zielantwort nach Live aus darf die verbliebene Runde nicht weiterschalten");
    guest.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "16", season: 7, episode: 16, playerSessionId: "g4" });
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e16", url: "", fillerVersion: 4, fehler: "source-unavailable" });
    await guest.barrier(); await host.barrier();

    const third = client(port, "Roomfiller Third"); clients.push(third);
    await third.join("filler-a");
    third.send({ type: "enter", key: KEY });
    await third.wait(0, (m) => m.type === "state" && m.shared?.[0]?.memberIds.includes(third.id));
    third.send({ type: "here", key: KEY, position: 2, paused: false, url: base + "16", season: 7, episode: 16, playerSessionId: "t1" });
    await third.barrier();
    mark = host.messages.length;
    guest.send({ type: "next", key: KEY, fromEpisodeId: "s7e16" });
    third.send({ type: "next", key: KEY, fromEpisodeId: "s7e16" });
    await third.barrier(); await guest.barrier();
    third.send({ type: "leave", key: KEY });
    await third.barrier();
    host.send({ type: "nexttarget", key: KEY, fromEpisodeId: "s7e16", url: base + "17", fillerVersion: 4 });
    const multiple = await host.wait(mark, (m) => m.type === "syncprepare");
    assert.equal(multiple.url, base + "17", "erster noch anwesender Anforderer darf durch spaeteren Leave nicht stranden");
    guest.send({ type: "roomfiller", enabled: true });
    await guest.wait(mark, (m) => m.type === "state" && m.fillerVersion === 5);

    // Rejoin bezieht seine Regel vom Relay, nicht aus einem privaten Schalter.
    const rejoin = client(port, "Roomfiller Rejoin"); clients.push(rejoin);
    const rejoined = await rejoin.join("filler-a");
    assert.equal(rejoined.fillerUeberspringen, true);
    assert.equal(rejoined.fillerVersion, 5);
    // Geordnete Zustandsantwort garantiert Verarbeitung; die Datei wird vom
    // vorhandenen Speicherzeitgeber geschrieben. Auf das Dateiereignis warten.
    const file = path.join(dir, "raeume.json");
    const saved = () => {
      try { return JSON.parse(fs.readFileSync(file, "utf8")).raeume["filler-a"]?.fillerVersion === 5; }
      catch { return false; }
    };
    if (!saved()) await new Promise((resolve, reject) => {
      const watcher = fs.watch(dir, () => { if (saved()) { clearTimeout(timer); watcher.close(); resolve(); } });
      const timer = setTimeout(() => { watcher.close(); reject(Error("Raumregel nicht gespeichert")); }, 5000);
      if (saved()) { clearTimeout(timer); watcher.close(); resolve(); }
    });
    for (const c of clients) c.socket.terminate();
    await stop(server);
    server = await start(port, dir);
    const restored = client(port, "Roomfiller Restart"); clients.push(restored);
    const restart = await restored.join("filler-a");
    assert.equal(restart.fillerUeberspringen, true);
    assert.equal(restart.fillerVersion, 5);
    assert.equal(restart.shared[0].nextUrl, "", "fluechtiges Hostziel ueberlebte den Neustart");
    console.log("OK Raumfiller: Gastschalter, getrennte Raeume, kalter Gast, Versionsrennen, autoritatives Canonziel, doppelte Weiterwuensche, manuelle Fillerwahl, Rejoin und Relayneustart");
  } finally {
    for (const c of clients) c.socket.terminate();
    if (server) await stop(server);
    const root = path.resolve(os.tmpdir()) + path.sep;
    if (!path.resolve(dir).startsWith(root) || !path.basename(dir).startsWith("elfix-roomfiller-")) throw Error("Unsafe test cleanup");
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      if (fs.statSync(file).isFile()) fs.unlinkSync(file);
    }
    fs.rmdirSync(dir);
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
