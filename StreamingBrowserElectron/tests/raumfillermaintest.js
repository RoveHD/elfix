"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const direktfolgen = require("../src/direktfolgen");
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r/g, "");
function source(name) {
  const start = main.search(new RegExp(`(?:async )?function ${name}\\(`));
  assert.ok(start >= 0, name);
  return main.slice(start, main.indexOf("\n}", start) + 2);
}
const base = "https://aniworld.to/anime/stream/bleach/staffel-7/episode-";
const identity = (url) => {
  const m = /staffel-(\d+)\/episode-(\d+)/.exec(url || "");
  return m ? { season: Number(m[1]), episode: Number(m[2]) } : null;
};
const list = { folgen: [15, 16, 17, 18, 19].map((n) => ({
  staffel: 7, folge: n, url: base + n, titel: "Folge " + n,
  filler: { type: n > 15 && n < 19 ? "filler" : "manga_canon" }
})) };

function harness() {
  const published = [], requested = [], navigated = [], sent = [];
  const room = { room: "a", connected: true, fillerUeberspringen: true, fillerVersion: 1, fillerVerfuegbar: true };
  const entry = { key: "title", room: "a", hostId: "me", myId: "me" };
  const context = vm.createContext({
    settings: { playback: { fillerUeberspringen: false } },
    spielerLauf: { id: 1, url: base + 15 },
    spielerView: { webContents: { isDestroyed: () => false, send: (...args) => sent.push(args) } },
    spielerRunde: () => ({ key: "title", raum: "a" }),
    watchpartyEintrag: () => entry,
    watchparty: {
      status: () => ({ rooms: [room] }),
      naechsteMelden: (...args) => { published.push(args); return true; },
      naechsteAnfordern: (...args) => { requested.push(args); return true; }
    },
    episodeIdentity: identity, direktfolgen,
    folgenlisteLesen: async () => list,
    animeFillerClientHolen: () => ({ anreichern: async (value) => value }),
    spielerSpoilerNaechste: () => context.spielerLauf.naechste,
    spielerSpoilerTitel: () => "",
    spielerAnbieter: () => ({ id: "aniworld" }),
    spielerFolgeWechseln: (url) => { navigated.push(url); return { ok: true }; },
    console: { log() {} }, JSON
  });
  vm.runInContext([
    source("spielerFillerEinstellung"),
    "function spielerFillerSignatur() { return spielerFillerEinstellung().signatur; }",
    source("spielerNaechsteAusRaum"), source("spielerNaechsteNachtragen"),
    source("naechsteFolgeErmitteln"), source("spielerNaechsteAnfordern")
  ].join("\n"), context);
  return { context, room, entry, published, requested, navigated, sent };
}

(async () => {
  {
    const h = harness();
    await h.context.spielerNaechsteNachtragen({ id: "aniworld" }, base + 15);
    assert.equal(h.context.spielerLauf.naechste.url, base + 19, "Raum an gewinnt ueber privates aus");
    assert.equal(h.published[0][1].fillerVersion, 1);
    assert.equal(h.published[0][1].uebersprungen, 3);
    h.room.fillerUeberspringen = false; h.room.fillerVersion++;
    h.context.settings.playback.fillerUeberspringen = true;
    await h.context.spielerNaechsteNachtragen({}, base + 15);
    assert.equal(h.context.spielerLauf.naechste.url, base + 16, "Raum aus gewinnt ueber privates an");
  }
  {
    const h = harness();
    let resolveOld, started;
    const begun = new Promise((resolve) => { started = resolve; });
    h.context.animeFillerClientHolen = () => ({ anreichern: (value) => {
      started(); return new Promise((resolve) => { resolveOld = () => resolve(value); });
    } });
    const old = h.context.spielerNaechsteNachtragen({}, base + 15);
    await begun;
    h.room.fillerVersion++; h.room.fillerUeberspringen = false;
    await h.context.spielerNaechsteNachtragen({}, base + 15);
    resolveOld(); await old;
    assert.equal(h.context.spielerLauf.naechste.url, base + 16);
    assert.equal(h.published.length, 1, "spaete AFL-Antwort darf neues Ziel nicht ersetzen");
    assert.equal(h.published[0][1].fillerVersion, 2);
  }
  {
    const h = harness();
    h.entry.hostId = "host";
    h.entry.nextUrl = base + 19; h.entry.nextFromEpisodeId = "s7e15";
    h.entry.nextBeschriftung = "Canon"; h.entry.nextUebersprungen = 3;
    h.context.animeFillerClientHolen = () => ({ anreichern: async (value) => ({
      ...value, folgen: value.folgen.map(({ filler, ...rest }) => rest)
    }) });
    await h.context.spielerNaechsteNachtragen({}, base + 15);
    assert.equal(h.context.spielerLauf.naechste.url, base + 19, "Gast ohne AFL-Einordnung zeigt nur das Hostziel");
    assert.equal(h.published.length, 0);
    assert.equal((await h.context.spielerNaechsteAnfordern(1)).wartetAufRunde, true);
    assert.deepEqual(h.requested, [["title", "s7e15", "a"]], "Next sendet keine lokale Zieladresse");
    assert.deepEqual(h.navigated, []);
  }
  {
    const h = harness();
    h.context.spielerRunde = () => null;
    h.context.spielerLauf.naechste = { url: base + 19 };
    let resolveList, started;
    const begun = new Promise((resolve) => { started = resolve; });
    h.context.folgenlisteLesen = () => { started(); return new Promise((resolve) => { resolveList = resolve; }); };
    const next = h.context.spielerNaechsteAnfordern(1);
    await begun;
    h.context.settings.playback.fillerUeberspringen = true;
    resolveList(list);
    assert.equal((await next).ok, false);
    assert.deepEqual(h.navigated, [], "ungueltige Berechnung darf kein altes Cacheziel navigieren");
  }
  {
    const h = harness();
    h.context.folgenlisteLesen = async () => null;
    await h.context.spielerNaechsteNachtragen({}, base + 15);
    assert.equal(h.published[0][1].fehler, "source-unavailable", "Anbieterfehler ist kein geratenes Serienende");
  }
  console.log("OK Raumfiller Main: Raum statt Privatregel, AFL-Versionsrennen, kalter Gast, Next-Intent, Abbruch statt Cache-Navigation und Anbieterfehler");
})().catch((error) => { console.error(error); process.exitCode = 1; });
