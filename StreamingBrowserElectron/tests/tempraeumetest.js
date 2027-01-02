"use strict";
// Raeume mit Freunden: nur fuer den Abend, und trotzdem in der Statistik (30.12.2026).
const fs = require("fs");
const path = require("path");
const { TempRaeume, NACH_DEM_SCHAUEN_MS, OHNE_SCHAUEN_MS } = require("../src/temp-raeume");
const { istFreundeRaum, raumName } = require("../shared/raumname");
const sitzungslauf = require("../src/sitzungslauf");
const statistik = require("../src/statistik");
const watchlist = require("../src/watchlist");
const funktion = (quelle, kopf) => { const a = quelle.indexOf(`\n${kopf}`) + 1; return quelle.slice(a, quelle.indexOf("\n}", a) + 2); };
const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

const CODE = "Elias-David-0720cd43f6e3";
pruefe("Der Code wird zum Namen", raumName(CODE) === "Elias & David" && istFreundeRaum(CODE));
pruefe("Selbst gewaehlte Raeume bleiben, wie sie heissen", ["Bangus", "Film-Abend", "wg-2026", ""].every((c) => raumName(c) === c && !istFreundeRaum(c)));

{
  let uhr = 0;
  const t = new TempRaeume(() => uhr);
  t.betreten(CODE, "david");
  pruefe("Mit demselben Freund bleibt es ein Raum", t.mit("david") === CODE && t.mit("mia") === "" && t.mit("") === "");
  uhr = NACH_DEM_SCHAUEN_MS + 1000;
  pruefe("Eingeladen, aber noch nichts an: der Raum wartet", t.faellig(() => false).length === 0);
  t.faellig(() => true);
  uhr += NACH_DEM_SCHAUEN_MS - 1000;
  pruefe("Kurz zu, naechste Folge: der Raum steht noch", t.faellig(() => false).length === 0);
  uhr += 2000;
  pruefe("Danach geht er", t.faellig(() => false).join() === CODE);
  t.verlassen(CODE);
  t.betreten(CODE);
  uhr += OHNE_SCHAUEN_MS + 1;
  pruefe("Nie benutzt: nach einer halben Stunde weg", t.faellig(() => false).join() === CODE);
  for (let i = 0; i < 4; i += 1) { uhr += 1; t.betreten(`r${i}`); }
  pruefe("Hoechstens drei zugleich, der aelteste weicht zuerst, der neue nie", t.ueberzaehlig("r3").join() === `${CODE},r0`, t.ueberzaehlig("r3").join());
}

// Eine Folge im Raum, dann ist der Raum weg: sie zaehlt voll und als gemeinsam.
{
  const start = Date.parse("2026-12-29T18:00:00Z");
  const url = "https://aniworld.to/anime/stream/bleach/staffel-1/episode-3";
  const eintrag = { id: "f1", title: "Bleach", url, type: "serie", watchpartyRoom: CODE };
  const takt = (vorher, entry, sekunden, jetzt) => sitzungslauf.schritt(vorher, { provider: { id: "aw", name: "AniWorld" }, url, entry,
    fortschritt: { playedSeconds: sekunden, currentTime: sekunden, duration: 1400 } }, jetzt);
  let r = takt(null, eintrag, 0, start);
  for (let s = 60; s <= 1380; s += 60) r = takt(r.offen, eintrag, s, start + s * 1000);
  const satz = r.ablegen;
  pruefe("Die Sitzung merkt sich den Raum beim Namen, ohne Zufallsteil", satz.raum === "Elias & David", satz.raum);
  const e = statistik.auswerten([satz], { titel: (s) => ({ genres: [], raum: s.raum || "" }) });
  pruefe("Zeit und Folge zaehlen wie immer", e.sekunden === 1380 && e.folgen === 1, JSON.stringify([e.sekunden, e.folgen]));
  pruefe("Und sie steht unter gemeinsam geschaut", e.gemeinsam.sekunden === 1380 && e.gemeinsam.raeume.join() === "Elias & David", JSON.stringify(e.gemeinsam));
  let p = takt(null, { ...eintrag, watchpartyRoom: "" }, 0, start);
  p = takt(p.offen, { ...eintrag, watchpartyRoom: "" }, 60, start + 60000);
  pruefe("Allein geschaut traegt keinen Raum", !("raum" in p.ablegen));
  p = takt(p.offen, eintrag, 120, start + 120000);
  pruefe("Mitten in der Folge zusammen: ab da gemeinsam", p.ablegen.raum === "Elias & David");
}

// Echter Code aus main.js: Bindungen loesen.
{
  const MAIN = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r/g, "");
  const sitzungen = [{ id: "s1", favoriteId: "runde" }, { id: "s2", favoriteId: "privat" }];
  const u = { watchlist, raumName, sitzungen };
  const bau = new Function("watchlist", "raumName", "loadSitzungen", "offeneSitzungen", `let activeFavoriteId = "runde"; let sitzungenSchmutzig = false;
    ${funktion(MAIN, "function sitzungenRaumMerken(")}\n${funktion(MAIN, "function freundeBindungenLoesen(")}
    return { loesen: freundeBindungenLoesen, stand: () => ({ activeFavoriteId, sitzungenSchmutzig }) };`)(u.watchlist, u.raumName, () => sitzungen, new Map());
  const liste = [
    { id: "runde", title: "Bleach", url: "https://aniworld.to/anime/stream/bleach/staffel-1/episode-9", type: "anime", season: 1, episode: 9, watchpartyRoom: CODE, lastWatchedAt: "2026-12-29T20:00:00Z" },
    { id: "privat", title: "Bleach", url: "https://aniworld.to/anime/stream/bleach/staffel-1/episode-3", type: "anime", season: 1, episode: 3, lastWatchedAt: "2026-12-01T20:00:00Z" },
    { id: "bangus", title: "Naruto", url: "https://aniworld.to/anime/stream/naruto/staffel-1/episode-3", type: "anime", watchpartyRoom: "Bangus" }
  ];
  const n = bau.loesen(liste, istFreundeRaum);
  const bleach = liste.filter((f) => f.title === "Bleach");
  pruefe("Aus Raum- und eigenem Eintrag wird einer, privat, mit dem weiteren Stand", n === 1 && bleach.length === 1 && !bleach[0].watchpartyRoom && bleach[0].episode === 9, JSON.stringify(bleach));
  pruefe("Der aktive Eintrag bleibt gueltig", liste.some((f) => f.id === bau.stand().activeFavoriteId), bau.stand().activeFavoriteId);
  pruefe("Selbst angelegte Raeume bleiben unberuehrt", liste.some((f) => f.watchpartyRoom === "Bangus"));
  pruefe("Die alten Sitzungen bleiben als gemeinsam vermerkt, die eigenen nicht", sitzungen[0].raum === "Elias & David" && !sitzungen[1].raum && bau.stand().sitzungenSchmutzig);
  pruefe("Freunde-Raeume kommen nie in die Einstellungen", /\.filter\(\(code\) => !istFreundeRaum\(code\)\)/.test(MAIN) && /filter\(\(room\) => !istFreundeRaum\(room\)\)/.test(MAIN));
}

// Echter Code: wann ein Raum noch gebraucht wird.
{
  const MAIN = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r/g, "");
  const seite = { url: "folge", ton: false, getURL() { return this.url; }, isDestroyed: () => false, isCurrentlyAudible() { return this.ton; } };
  const p = new Function("activeView", "watchpartyRaumForUrl", `let spielerLauf = { url: "folge" }; let seiteSpielteImRaum = "";
    ${funktion(MAIN, "function tempRaumBenutzt(")} return { benutzt: tempRaumBenutzt, zu: () => { spielerLauf = null; } };`)({ webContents: seite }, (url) => (url === "folge" ? CODE : ""));
  const lage = [p.benutzt(CODE)];
  p.zu(); lage.push(p.benutzt(CODE));
  seite.ton = true; lage.push(p.benutzt(CODE));
  seite.ton = false; lage.push(p.benutzt(CODE));
  seite.url = "start"; lage.push(p.benutzt(CODE));
  seite.url = "folge"; lage.push(p.benutzt(CODE));
  pruefe("Player offen: gebraucht. Nur die Seite dahinter: nicht, ausser es lief dort etwas", lage.join() === "true,false,true,true,false,false", lage.join());
}

// Echter Code: nur eine stehende Runde wird angeschoben.
async function anschieben({ eigen = false, andere = false, da = true }) {
  const MAIN = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r/g, "");
  const befehle = []; let uhr = 0;
  await new Function("spielerRunde", "wartenBis", "spielerTakt", "rundeZuletzt", "spielerBefehl", "Date", "setTimeout",
    `return ${funktion(MAIN, "async function rundeAnschieben(")}`)(() => (da ? { raum: CODE } : null), async () => true, { at: 1, laeuft: eigen },
    { raum: CODE, laeuft: andere }, (b) => befehle.push(b.befehl), { now: () => uhr }, (f, ms) => { uhr += ms; f(); })(CODE);
  return befehle.join();
}

// Echter Code: wer schon mitschaut, wird nicht gefragt - in jedem Raum (Meldung vom 2.1.2027).
{
  const MAIN = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r/g, "");
  const { schautMit } = require("../src/freunde-app");
  const bleach = { titel: "Bleach", staffel: 11, folge: 3 };
  const wer = (freund, { andere = ["Jakob"], raum = "Bangus", rundenRaum = raum, hier = bleach, temp = "" } = {}) => new Function("spielerRunde", "rundeZuletzt", "tempRaeume", "laeuftHier", "schautMit", "profilStand",
    `return ${funktion(MAIN, "function spielerFreundeStand(")}`)(() => (raum ? { raum } : null), { raum: rundenRaum, andere }, { mit: () => temp }, hier, schautMit)({ profile: [], freunde: { freunde: [{ id: "j", online: true, ...freund }] } }).freunde.freunde[0].zusammen;
  const jakob = { name: "Jakob", spielt: bleach };
  const lage = [wer(jakob), wer(jakob, { andere: ["Jakobs PC"] }), wer({ name: "Jakob", spielt: null }), wer({ name: "jakob ", spielt: null }),
    wer(jakob, { andere: [] }), wer(jakob, { raum: "" }), wer(jakob, { rundenRaum: "Alt" }), wer({ ...jakob, online: false }),
    wer({ name: "Mia", spielt: { ...bleach, folge: 4 } }), wer({ name: "Mia", spielt: null }), wer({ name: "Mia", spielt: bleach }, { andere: [], temp: "Bangus" })];
  pruefe("Name oder dieselbe Folge genuegt; allein, woanders oder offline nicht", lage.join() === "true,true,true,true,false,false,false,false,false,false,true", lage.join());
}

// Echter Code aus dem Relay: nur verlassene Freundes-Raeume verschwinden.
{
  const RELAY = fs.readFileSync(path.join(__dirname, "../../sync-server/server.js"), "utf8").replace(/\r/g, "");
  const alt = Date.now() - 25 * 3600000;
  const raum = (at) => ({ at, graeber: new Map() });
  const raeume = new Map([[CODE, raum(alt)], ["Mia-Ben-aabbccddeeff", raum(alt)], ["Lea-Tom-001122334455", raum(Date.now())], ["Bangus", raum(alt)], ["Film-Abend", raum(alt)]]);
  let gespeichert = 0;
  const ruhig = { aufraeumen: () => false };
  new Function("raeume", "wss", "zustandSpeichernSpaeter", "youtubeParty", "geraete", "freunde", "fern", "GRAB_LEBENSDAUER_MS",
    `${funktion(RELAY, "function aufraeumen(")}\naufraeumen();`)(raeume, { clients: new Set([{ raum: "Mia-Ben-aabbccddeeff" }]) }, () => { gespeichert += 1; }, ruhig, ruhig, ruhig, ruhig, 1e12);
  pruefe("Das Relay raeumt nur Freundes-Raeume weg, in denen seit einem Tag niemand ist", [...raeume.keys()].join() === "Mia-Ben-aabbccddeeff,Lea-Tom-001122334455,Bangus,Film-Abend" && gespeichert === 1, [...raeume.keys()].join());
}

(async () => {
  const faelle = [await anschieben({}), await anschieben({ eigen: true }), await anschieben({ andere: true }), await anschieben({ da: false })];
  pruefe("Steht die Runde, faehrt sie los; laeuft sie schon, bleibt sie in Ruhe", faelle.join("|") === "abspielen|||", faelle.join("|"));
  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})();
