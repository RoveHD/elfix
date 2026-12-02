"use strict";

// Der Verlauf eines Titels im Relay.
//
// Bis 2.0.83 schrieb das Relay nicht mit, was in einer Runde geschah; die
// "zufaellige Pause" liess sich nur mit einem eigenen Mitschnitt-Geraet und adb
// am Fernseher aufklaeren. Seither haelt es je Titel die letzten Ereignisse -
// abrufen darf sie nur, wer den Titel eingestellt hat (ueber das Konto auch
// seine anderen Geraete), und auf die Platte kommt davon nichts.

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const WS = require("../../sync-server/node_modules/ws");

const PORT = Number(process.env.TESTPORT) || 8799;
const ABLAGE = process.env.STATE_DIRECTORY || "";
const ROOM = "raumverlauf";
const KEY = "serie:raumverlauf";
const URL = (n) => `https://aniworld.to/anime/verlauf/staffel-1/episode-${n}`;
const nachweis = (wert) => crypto.createHash("sha256").update(wert).digest("base64url");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let bestanden = 0;
let gesamt = 0;
function pruefe(name, wert, detail = "") {
  gesamt += 1;
  if (wert) { bestanden += 1; console.log(`ok   ${name}`); }
  else console.log(`FAIL ${name}${detail ? "   -> " + detail : ""}`);
}

function client(name, geheimnis, konto = "") {
  const messages = [];
  const socket = new WS(`ws://127.0.0.1:${PORT}`);
  socket.on("message", (raw) => messages.push(JSON.parse(String(raw))));
  // Gleich beim Anlegen horchen: wer erst spaeter oeffnet, verpasst sonst das
  // "open" eines Sockets, der laengst verbunden ist.
  const offen = new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
  const c = {
    name, messages, id: "",
    mark: () => messages.length,
    send: (m) => socket.send(JSON.stringify(m)),
    close: () => socket.close(),
    async open() {
      await offen;
      const join = { type: "join", room: ROOM, name, deviceProof: nachweis(geheimnis) };
      if (konto) join.accountProof = nachweis(`konto:${konto}`);
      c.send(join);
      c.id = (await c.waitFor(0, (m) => m.type === "state" && m.you, "Beitritt")).you;
    },
    here: (folge, stelle, pausiert = false) => c.send({ type: "here", key: KEY, url: URL(folge),
      season: 1, episode: folge, position: stelle, paused: pausiert, duration: 1400,
      playerSessionId: `${name}-e${folge}` }),
    async verlauf() {
      const ab = c.mark();
      c.send({ type: "verlauf", key: KEY });
      return c.waitFor(ab, (m) => m.type === "verlauf", "Verlauf");
    },
    waitFor: async (from, predicate, label, frist = 3000) => {
      const bis = Date.now() + frist;
      while (Date.now() < bis) {
        const found = messages.slice(from).find(predicate);
        if (found) return found;
        await wait(15);
      }
      throw new Error(`${name}: Zeitueberschreitung: ${label}`);
    }
  };
  return c;
}

async function run() {
  const konto = crypto.randomBytes(16).toString("hex");
  const host = client("Elias", "elias-pc", konto);
  const tv = client("Elias TV", "elias-tv", konto);
  const gast = client("Jakob", "jakob");
  try {
    for (const c of [host, tv, gast]) await c.open();
    let mark = host.mark();
    host.send({ type: "share", item: { key: KEY, url: URL(1), title: "Verlauf", type: "serie", season: 1, episode: 1 } });
    await host.waitFor(mark, (m) => m.type === "state" && m.shared?.some((i) => i.key === KEY), "Titel");
    mark = host.mark();
    gast.send({ type: "enter", key: KEY });
    await host.waitFor(mark, (m) => m.type === "state"
      && m.shared?.find((i) => i.key === KEY)?.memberIds?.includes(gast.id), "Gast drin");

    host.here(1, 100);
    await wait(150);
    gast.here(1, 100);
    await wait(150);

    // Ein Play laeuft ueber die Startabstimmung: Vorbereitung, Bereitmeldungen, Start.
    const vor = gast.mark();
    gast.send({ type: "control", key: KEY, action: "play", position: 100 });
    const prep = await gast.waitFor(vor, (m) => m.type === "syncprepare", "Vorbereitung");
    for (const c of [host, gast]) c.send({ type: "syncready", key: KEY, syncId: prep.syncId });
    await gast.waitFor(vor, (m) => m.type === "syncstart", "Start");
    await wait(900);
    host.send({ type: "control", key: KEY, action: "pause", position: 104 });
    await wait(150);

    // Abrufen darf nur der Ersteller.
    const verweigert = await gast.verlauf();
    pruefe("Ein Gast bekommt den Verlauf nicht", verweigert.fehler === "nur-ersteller" && !verweigert.eintraege,
      JSON.stringify(verweigert));
    const v = await host.verlauf();
    const arten = (v.eintraege || []).map((e) => e.art);
    pruefe("Der Ersteller bekommt ihn", Array.isArray(v.eintraege) && v.eintraege.length > 0, JSON.stringify(v));
    pruefe("Eintreten steht darin", v.eintraege.some((e) => e.art === "eingetreten" && e.wer === "Jakob"));
    const play = v.eintraege.find((e) => e.art === "play");
    pruefe("Das Play des Gastes steht mit Name, Folge und Stelle darin",
      play && play.wer === "Jakob" && play.folge === "s1e1" && play.stelle === 100 && play.host === false,
      JSON.stringify(play));
    const vorbereitung = v.eintraege.find((e) => e.art === "vorbereitung");
    pruefe("Die Startabstimmung nennt, auf wen sie wartet",
      vorbereitung && vorbereitung.erwartet?.includes("Elias") && vorbereitung.erwartet?.includes("Jakob"),
      JSON.stringify(vorbereitung));
    pruefe("Der gemeinsame Start steht darin", arten.includes("start"));
    pruefe("Die Pause des Hosts steht darin", v.eintraege.some((e) => e.art === "pause" && e.wer === "Elias" && e.host));
    pruefe("Die Reihenfolge stimmt",
      arten.indexOf("play") < arten.indexOf("vorbereitung") && arten.indexOf("vorbereitung") < arten.indexOf("start")
      && arten.indexOf("start") < arten.lastIndexOf("pause"), arten.join(","));
    pruefe("Jeder Eintrag traegt eine Zeit", v.eintraege.every((e) => Number.isFinite(e.at) && e.at <= v.jetzt));

    // Ein anderes Geraet derselben Person ist ueber das Konto ebenfalls Ersteller.
    const tvVerlauf = await tv.verlauf();
    pruefe("Ein zweites Geraet desselben Kontos bekommt ihn auch", Array.isArray(tvVerlauf.eintraege)
      && tvVerlauf.eintraege.length >= v.eintraege.length, JSON.stringify(tvVerlauf).slice(0, 200));

    // Ein Abbruch der Verbindung und das Wiederkommen stehen darin.
    gast.close();
    await wait(300);
    const nachTrennen = await host.verlauf();
    pruefe("Ein Verbindungsabbruch steht darin",
      nachTrennen.eintraege.some((e) => e.art === "getrennt" && e.wer === "Jakob"));

    // Ein Folgenwechsel nennt die Zielfolge.
    host.send({ type: "control", key: KEY, action: "navigate", position: 0, url: URL(2), fromEpisodeId: "s1e1" });
    await wait(300);
    const nachWechsel = await host.verlauf();
    const wechsel = nachWechsel.eintraege.find((e) => e.art === "navigate");
    pruefe("Ein Folgenwechsel nennt Ausgangs- und Zielfolge",
      wechsel && wechsel.folge === "s1e1" && wechsel.ziel === "s1e2", JSON.stringify(wechsel));

    // Nichts davon landet auf der Platte.
    if (ABLAGE) {
      await wait(2500);
      const datei = path.join(ABLAGE, "raeume.json");
      const roh = fs.existsSync(datei) ? fs.readFileSync(datei, "utf8") : "";
      pruefe("Der Verlauf wird nicht gespeichert", roh.includes(KEY) && !roh.includes("\"verlauf\""),
        roh ? "verlauf in raeume.json" : "keine raeume.json");
    }
  } finally {
    for (const c of [host, tv, gast]) c.close();
  }
  console.log(`${bestanden}/${gesamt} bestanden`);
  if (bestanden !== gesamt) process.exitCode = 1;
}

run().catch((error) => { console.error("FAIL", error.stack || error.message); process.exitCode = 1; });
