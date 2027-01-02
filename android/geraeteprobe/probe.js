"use strict";
/*
 * Profile und Freunde an einem echten Android: node probe.js handy|tv
 *
 * Bedient wird die Oberflaeche selbst (uiautomator und Tippen). Der Freund ist
 * der echte Client vom Rechner, dazwischen ein echtes Relay. Statt eines
 * Anbieters im Netz liefert ein eigener kleiner Server die Folge.
 */
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");
const { spawn, execFileSync } = require("child_process");

const APP = path.join(__dirname, "../../StreamingBrowserElectron");
const WS = require("../../sync-server/node_modules/ws");
const schluessel = require(path.join(APP, "src/geraete-schluessel"));
const { Freunde } = require(path.join(APP, "src/freunde"));
const { FreundeApp } = require(path.join(APP, "src/freunde-app"));
const { WatchpartyRaeume } = require(path.join(APP, "src/watchparty-raeume"));
const karten = require(path.join(APP, "src/freunde-karte"));

const PAKET = "local.elflix.android.debug";
const ART = process.argv[2] === "tv" ? "tv" : "handy";
const BILDER = process.env.BILDER || path.join(os.tmpdir(), "elfix-bilder");
const VIDEO = process.env.VIDEO || "";
const RELAY_PORT = 8787;
const SEITE_PORT = 8790;
const RELAY = `ws://127.0.0.1:${RELAY_PORT}`;
const FOLGE = `http://127.0.0.1:${SEITE_PORT}/anime/stream/probe/staffel-1/episode-5/probe`; // so geschrieben bleibt es bei der Anbieterseite: der eigene Player braeuchte einen echten Hoster

const adb = (...a) => execFileSync("adb", a, { encoding: "utf8", maxBuffer: 1 << 26, timeout: 60000 });
const schale = (befehl) => adb("shell", befehl);
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
let fehler = 0;
let nr = 0;

function bild(name) {
  nr += 1;
  try { fs.writeFileSync(path.join(BILDER, `${ART}-${String(nr).padStart(2, "0")}-${name}.png`), execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 1 << 26, timeout: 60000 })); } catch (f) { console.log(`(kein Bild: ${f.message})`); }
}
function pruefe(name, gut, detail) {
  console.log(`${gut ? "OK  " : "FAIL"}  ${name}${gut || detail === undefined ? "" : `   -> ${JSON.stringify(detail).slice(0, 1500)}`}`);
  if (!gut) { fehler += 1; bild(`fehler-${name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40)}`); }
  return gut;
}
async function bis(bedingung, ms = 20000) {
  for (const ende = Date.now() + ms; ;) {
    const wert = await bedingung();
    if (wert) return wert;
    if (Date.now() > ende) return null;
    await warte(250);
  }
}

/** Was gerade zu sehen ist: Text, Beschreibung und Mitte jedes Elements. */
function sicht() {
  let xml = "";
  try { schale("uiautomator dump /sdcard/elfix.xml"); xml = schale("cat /sdcard/elfix.xml"); } catch { return []; }
  const klar = (t) => t.replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
  return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => {
    const feld = (name) => klar((new RegExp(` ${name}="([^"]*)"`).exec(n) || [])[1] || "");
    const [, l, o, r, u] = (/\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(feld("bounds")) || [0, 0, 0, 0, 0]).map(Number);
    return { l, o, r, u, text: feld("text"), was: feld("content-desc"), art: feld("class"), x: (l + r) / 2, y: (o + u) / 2, fokus: feld("focused") === "true" };
  });
}
const passt = (suche) => (e) => [e.text, e.was].some((t) => (suche instanceof RegExp ? suche.test(t) : t === suche));
// Das Letzte liegt oben: unter einer Flaeche steht die Seite dahinter weiter im Baum.
const finde = (suche, ms) => bis(() => sicht().findLast(passt(suche)), ms);
async function tippe(suche, ms) {
  const e = await finde(suche, ms);
  if (!pruefe(`„${suche}“ ist da`, Boolean(e), e ? undefined : sicht().map((x) => x.text || x.was).filter(Boolean))) return false;
  return hin(suche, e);
}
/** Am Fernseher kommt ein Tippen nicht an: dort geht es mit dem Steuerkreuz hin wie mit der Fernbedienung. */
async function hin(suche, e) {
  if (ART !== "tv") { schale(`input tap ${Math.round(e.x)} ${Math.round(e.y)}`); await warte(500); return true; }
  for (let i = 0; i < 30; i += 1) {
    const alle = sicht();
    const ziel = alle.findLast(passt(suche)) || e;
    const da = alle.filter((x) => x.fokus).at(-1);
    const drin = da && ziel.x >= da.l && ziel.x <= da.r && ziel.y >= da.o && ziel.y <= da.u && (da.r - da.l) * (da.u - da.o) < 1000000;
    if (drin) { schale("input keyevent 23"); await warte(700); return true; }
    const dx = da ? ziel.x - da.x : 0; const dy = da ? ziel.y - da.y : 1;
    // Abwechselnd, falls eine Richtung am Rand feststeckt.
    const quer = Math.abs(dx) > Math.abs(dy) !== (i % 4 === 3);
    schale(`input keyevent ${quer && dx ? (dx > 0 ? 22 : 21) : (dy > 0 ? 20 : 19)}`);
    await warte(250);
  }
  return pruefe(`Die Fernbedienung kommt zu „${suche}“`, false, sicht().filter((x) => x.fokus));
}
/** Nach unten blaettern, bis es zu sehen ist. */
async function rollen(suche, mal = 8) {
  for (let i = 0; i < mal; i += 1) {
    const e = sicht().find(passt(suche));
    if (e) return e;
    schale("input swipe 500 1500 500 700 300");
    await warte(600);
  }
  return null;
}
const schreiben = (text) => schale(`input text '${text.replace(/ /g, "%s")}'`);

function ablegen(ziel, inhalt) {
  const hier = path.join(os.tmpdir(), "elfix-ablage");
  fs.writeFileSync(hier, inhalt);
  adb("push", hier, "/data/local/tmp/elfix-ablage");
  schale("chmod 644 /data/local/tmp/elfix-ablage");
  schale(`run-as ${PAKET} sh -c 'mkdir -p ${path.posix.dirname(ziel)} && cp /data/local/tmp/elfix-ablage ${ziel}'`);
}

/** Ein einfarbiges Poster als PNG. */
function poster(r, g, b) {
  const teil = (art, daten) => {
    const roh = Buffer.concat([Buffer.from(art), daten]);
    const aus = Buffer.alloc(8 + roh.length);
    aus.writeUInt32BE(daten.length, 0); roh.copy(aus, 4); aus.writeUInt32BE(zlib.crc32(roh), 4 + roh.length);
    return aus;
  };
  const kopf = Buffer.alloc(13);
  kopf.writeUInt32BE(200, 0); kopf.writeUInt32BE(300, 4); kopf[8] = 8; kopf[9] = 2;
  const zeile = Buffer.concat([Buffer.from([0]), ...Array(200).fill(Buffer.from([r, g, b]))]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), teil("IHDR", kopf), teil("IDAT", zlib.deflateSync(Buffer.concat(Array(300).fill(zeile)))), teil("IEND", Buffer.alloc(0))]);
}

// Was der Anbieter an Bildern und Seiten falsch macht - und was davon ankam.
const netz = { anfragen: [], geholt: new Set(), stoerung: true };
const mal = (weg) => netz.anfragen.filter((x) => x === weg).length;
function stoerfall(req, res) {
  const weg = req.url.split("?")[0];
  netz.anfragen.push(weg);
  const malen = (name, farbe) => { netz.geholt.add(name); res.writeHead(200, { "content-type": "image/png" }); res.end(poster(...farbe)); return true; };
  const weg404 = () => { res.writeHead(404); res.end("weg"); return true; };
  // Geloescht, die Seite des Titels nennt das heutige Poster.
  if (weg.startsWith("/public/img/cover/")) return weg404();
  if (weg === "/serie/qaprobe") {
    res.writeHead(200, { "content-type": "text/html" });
    res.end("<div class=\"d-md-none show-cover-mobile\"><picture><img data-src=\"/media/images/channel/desktop/qaprobe-abcd1234?format=jpg\"></picture></div>");
    return true;
  }
  if (weg === "/serie/vqprobe") return weg404();
  if (weg === "/media/images/channel/desktop/qaprobe-abcd1234") return malen("ersetzt", [30, 160, 90]);
  // Die ersten beiden Abrufe reissen ab.
  if (weg === "/bilder/wackel.png") { if (mal(weg) < 3) { req.socket.destroy(); return true; } return malen("wackel", [200, 120, 30]); }
  // Umgezogen.
  if (weg === "/bilder/umzug.png") { res.writeHead(301, { location: "/bilder/neu.png" }); res.end(); return true; }
  if (weg === "/bilder/neu.png") return malen("umzug", [60, 90, 220]);
  // Eine Seite, die einmal 502 meldet, und eine, die es dauernd tut.
  if (weg === "/einmal" && mal(weg) === 1) { res.writeHead(502, { "content-type": "text/html" }); res.end("<h1>502 Bad Gateway</h1>"); return true; }
  if (weg === "/dauernd" && netz.stoerung) { res.writeHead(502, { "content-type": "text/html" }); res.end("<h1>502 Bad Gateway</h1>"); return true; }
  return false;
}

function seiteAnbieten() {
  http.createServer((req, res) => {
    if (stoerfall(req, res)) return;
    if (req.url.startsWith("/video")) {
      const alles = fs.readFileSync(VIDEO);
      const [, ab, bisHier] = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "") || [0, "0", ""];
      const von = Number(ab); const ende = bisHier ? Number(bisHier) : alles.length - 1;
      res.writeHead(req.headers.range ? 206 : 200, { "content-type": "video/mp4", "accept-ranges": "bytes", "content-length": ende - von + 1, "content-range": `bytes ${von}-${ende}/${alles.length}` });
      res.end(alles.subarray(von, ende + 1));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    // Die Stoerungsproben brauchen kein Video - an dem stuerzt der Emulator gern ab ("Failed to find ColorBuffer").
    const film = ["/einmal", "/dauernd"].includes(req.url.split("?")[0]) ? "" : "<video src='/video.mp4' controls autoplay muted playsinline style='width:100%'></video>";
    res.end(`<!doctype html><title>Probe</title><body style='margin:0;background:#223'><h1 style='color:#fff'>Probe</h1>${film}`);
  }).listen(SEITE_PORT, "127.0.0.1");
}

/** David am Rechner - dieselben Module wie in main.js. */
function rechner() {
  const key = schluessel.erzeugen();
  const r = { hinweise: [], gemeldet: [], gespeichert: null };
  const karte = karten.bauen({ woche: { folgen: 5, sekunden: 7000 }, alles: { folgen: 40, sekunden: 57000 }, favoriten: [{ title: "Bleach", url: "https://aniworld.to/anime/stream/bleach", type: "serie", season: 1, episode: 9, lastWatchedAt: new Date().toISOString() }] });
  r.f = new Freunde({ WebSocketKlasse: WS, onHinweis: (h) => r.hinweise.push(h), onStand: () => r.app.standNeu(), onPost: (e) => r.app.postEmpfangen(e), onKarte: (k) => r.app.karteEmpfangen(k), seit: () => r.app.seit });
  r.app = new FreundeApp({ client: r.f, lesen: () => r.gespeichert, schreiben: (d) => { r.gespeichert = d; }, umgebung: { schluessel: () => key, notizen: () => ({}),
    gesehen: () => true, vergleichen: () => true, karte: () => karte, melden: (t) => r.gemeldet.push(t), geaendert() {} } });
  r.f.konfigurieren({ an: true, serverUrl: RELAY, nachweis: schluessel.freundeNachweis(key), pub: r.app.paar().pub, profil: { name: "David", farbe: "#22c55e", zeichen: "", at: 1 } });
  r.wp = new WatchpartyRaeume({ WebSocketImpl: WS });
  r.raeume = (...rooms) => r.wp.konfigurieren({ enabled: rooms.length > 0, serverUrl: RELAY, rooms, name: "David", deviceId: "pc-1", deviceSecret: crypto.createHash("sha256").update("pc-1").digest("base64url"), konto: "" });
  return r;
}

async function starten() {
  schale(`am start -n ${PAKET}/local.elflix.android.MainActivity${ART === "tv" ? " -c android.intent.category.LEANBACK_LAUNCHER" : ""}`);
}

/** Ein zweites Profil anlegen, darin landen und wieder zurueck. */
async function profile() {
  pruefe("Die Startseite steht", await finde(/^Profil: /, 90000));
  await warte(4000);
  bild("start");
  pruefe("Ohne Verlauf fuehrt die Startkarte in die Suche, nicht zum Anbieter", sicht().some(passt("Suchen")) && !sicht().some((e) => / öffnen$/.test(e.text)), sicht().map((e) => e.text).filter(Boolean));
  if (!await tippe(/^Profil: /)) return;
  pruefe("Die Auswahl fragt, wer schaut", await finde("Wer schaut?"));
  bild("auswahl");
  await tippe("Neues Profil");
  await finde("Anlegen");
  schreiben("Lena");
  await warte(800);
  bild("neuesprofil");
  if (ART === "tv") schale("input keyevent 111"); // Bildschirmtastatur weg
  await tippe("Anlegen");
  pruefe("Lena steht zur Wahl", await finde("Lena"));
  bild("angelegt");
  await tippe("Lena");
  pruefe("ELFIX startet im neuen Profil", await finde("Profil: Lena", 60000));
  await warte(3000);
  bild("lena");
  pruefe("Lena hat ihren eigenen Ordner", /[0-9a-f]{12}/.test(schale(`run-as ${PAKET} ls files/profile`)), schale(`run-as ${PAKET} ls -R files`).slice(0, 1200));
  if (ART === "tv") {
    // Der Weg mit der Fernbedienung: die Auswahl muss einen Fokus haben.
    await tippe("Profil: Lena");
    await finde("Wer schaut?");
    pruefe("Die Fernbedienung hat etwas zum Druecken", await bis(() => sicht().find((e) => e.fokus), 8000));
    bild("fokus");
    schale("input keyevent 4");
    await warte(800);
  }
  await tippe("Profil: Lena");
  const haupt = await finde("Ich");
  if (!pruefe("Das Hauptprofil steht zur Wahl", Boolean(haupt), sicht().map((e) => e.text))) return;
  await hin(haupt.text, haupt);
  pruefe("Und zurueck", await bis(() => sicht().some((e) => e.was === "Profil: Ich"), 60000));
  await warte(3000);
}

async function freunde() {
  const r = rechner();
  await bis(() => r.f.status().verbunden);
  if (!await tippe("Freunde")) return;
  await finde("Freunde einschalten");
  bild("freunde-aus");
  await tippe("Freunde einschalten");
  const code = await bis(() => (sicht().map((e) => e.text).find((t) => /^[0-9A-Z]{4}-?[0-9A-Z]{4}$/.test(t))), 30000);
  if (!pruefe("Der eigene Code steht da", Boolean(code), sicht().map((e) => e.text))) return;
  bild("code");

  pruefe("David findet das Handy", (await r.f.hinzufuegen(code.replace("-", ""))).ok);
  pruefe("Die Anfrage erscheint", await finde("Möchte mit dir befreundet sein"));
  bild("anfrage");
  await tippe("Annehmen");
  pruefe("David ist online", await finde(/^\d von 1 online$/));
  const elias = await bis(() => r.f.status().freunde[0]);

  await bis(async () => (await r.app.schicken(elias.id, "text", { text: "Na, was schaust du?" })).ok !== false, 15000);
  await warte(1500);
  bild("ungelesen");
  await tippe("David");
  pruefe("Seine Nachricht steht im Chat", await finde("Na, was schaust du?"));
  const feld = await bis(() => sicht().find((e) => /EditText/.test(e.art)));
  schale(`input tap ${Math.round(feld.x)} ${Math.round(feld.y)}`);
  await warte(1500);
  schreiben("Gleich");
  await r.app.schicken(elias.id, "text", { text: "Sag Bescheid" });
  await finde("Sag Bescheid");
  bild("tastatur");
  pruefe("Beim Schreiben kommt eine Nachricht, und das Getippte bleibt", sicht().some((e) => /EditText/.test(e.art) && e.text === "Gleich"), sicht().filter((e) => /EditText/.test(e.art)));
  await tippe("Senden");
  pruefe("David liest die Antwort", await bis(() => r.gemeldet.some((t) => t.endsWith("Gleich"))), r.gemeldet);
  pruefe("Das Feld ist wieder leer", await bis(() => sicht().some((e) => /EditText/.test(e.art) && e.text !== "Gleich")));
  schale("input keyevent 111");
  await warte(700);
  bild("chat");
  await tippe("Vergleich");
  pruefe("Der Vergleich zeigt beide", await finde("Folgen diese Woche", 30000), sicht().map((e) => e.text));
  bild("vergleich");
  schale("input keyevent 4");
  await finde("Diese Woche", 8000);
  bild("liste");
  await rollen("Freunde-Profil vom Relay löschen");
  bild("liste-unten");
  const teilen = sicht().find(passt("Zeigen, was ich schaue")) || await (async () => { for (let i = 0; i < 5; i += 1) { schale("input swipe 500 700 500 1300 300"); await warte(500); const e = sicht().find(passt("Zeigen, was ich schaue")); if (e) return e; } return null; })();
  if (teilen) schale(`input tap ${Math.round(teilen.x)} ${Math.round(teilen.y)}`);
  schale("input keyevent 4");
  await warte(800);
  await zuZweit(r, elias);

  // --- Eine Empfehlung: ganz lesbar, und "Ansehen" fuehrt in den Player ---
  await r.app.schicken(elias.id, "empfehlung", { titel: "One Piece (2023)", url: `http://127.0.0.1:${SEITE_PORT}/serie/one-piece-2023`, anbieter: "Probe", bild: "", typ: "serie", text: "hi" });
  await tippe(/^Freunde(,.*)?$/);
  await tippe("David");
  await tippe("Chat");
  const titel = await finde("One Piece (2023)");
  const zeile = sicht().find(passt("hi")) || sicht().find(passt("„hi“"));
  pruefe("Die Empfehlung steht da, breit genug fuer ihren Titel", Boolean(titel && zeile && titel.r - titel.l > 250), [titel, zeile]);
  bild("empfehlung");
  const seiten = () => (adb("logcat", "-d", "-s", "ELFLIX:*", "ELFIX:*").match(/Provider opened/g) || []).length;
  const vorher = seiten();
  await tippe("Ansehen");
  await warte(6000);
  bild("empfehlung-offen");
  pruefe("Ansehen oeffnet den Player und keine Anbieterseite", seiten() === vorher && !sicht().some(passt("Ansehen")), sicht().map((e) => e.text).filter(Boolean));
  for (let i = 0; i < 5 && !sicht().some(passt(/^Freunde(,.*)?$/)); i += 1) { schale("input keyevent 4"); await warte(1500); }
  if (!VIDEO) return;

  // --- Das Handy schaut, David fragt ---
  schale(`am start -a android.intent.action.VIEW -d 'elfix://open?url=${encodeURIComponent(FOLGE)}' ${PAKET}`);
  const spielt = await bis(() => r.f.status().freunde[0].spielt, 60000);
  bild("folge");
  if (!pruefe("David sieht, was laeuft", Boolean(spielt), r.f.status().freunde[0])) return;
  await r.f.mitschauen(elias.id);
  pruefe("Ueber dem Film steht die Frage", await finde("Zusammen schauen?"));
  bild("frage");
  await tippe(/^annehmen$/i);
  const ja = await bis(() => r.hinweise.find((h) => h.art === "mitschauen-ja"), 40000);
  if (!pruefe("David bekommt Raum und Titel", Boolean(ja && ja.raum), r.hinweise)) return;
  r.raeume(ja.raum);
  const eintrag = await bis(() => r.wp.eintraege().find((e) => e.key === ja.key), 30000);
  pruefe("Der Titel steht im Raum", Boolean(eintrag), r.wp.eintraege());
  pruefe("Und das Handy schaut darin", await bis(() => (r.wp.eintraege().find((e) => e.key === ja.key)?.memberIds || r.wp.eintraege().find((e) => e.key === ja.key)?.members || []).length > 0, 20000), r.wp.eintraege());
  const einstellungen = schale(`run-as ${PAKET} cat shared_prefs/elflix_watchparty.xml`);
  pruefe("Der Raum ist nirgends gespeichert", !einstellungen.includes(ja.raum), einstellungen);
  await warte(2000);
  bild("runde");

  // --- Schluss, dann andersherum: David schaut, das Handy fragt ---
  schale("input keyevent 3");
  await warte(1500);
  await starten();
  await warte(1500);
  for (let i = 0; i < 5 && !sicht().some(passt("Freunde")); i += 1) { schale("input keyevent 4"); await warte(1500); }
  r.wp.teilen({ key: "serie:probe", title: "Probe", url: FOLGE, type: "serie", providerName: "Probe", season: 1, episode: 5 }, ja.raum);
  r.wp.beitreten("serie:probe", ja.raum);
  r.f.spieltSetzen({ titel: "Probe", staffel: 1, folge: 5 });
  await tippe(/^Freunde(,.*)?$/);
  pruefe("In der Liste steht, was David schaut", await finde(/Schaut Probe/));
  bild("david-schaut");
  if (sicht().some(passt("Mitschauen"))) {
    await tippe("Mitschauen");
    await bis(() => r.hinweise.find((h) => h.art === "mitschauen"));
    await r.f.mitschauenAntwort(elias.id, { ja: true, raum: ja.raum, key: "serie:probe", titel: "Probe" });
    pruefe("Die Folge geht am Handy auf", await bis(() => /Watchparty öffnet 127\.0\.0\.1/.test(adb("logcat", "-d", "-s", "ELFLIX:*", "ELFIX:*")), 40000));
    await warte(5000);
    bild("dazu");
  } else console.log("(schaut noch zusammen - kein zweiter Anlauf noetig)");
}

/** Wischen, verabreden - und Benachrichtigungen, wenn ELFIX zu ist. */
async function zuZweit(r, elias) {
  const auf = async () => { await tippe(/^Freunde(,.*)?$/); await tippe("David"); await tippe("Chat"); };
  const titel = ["Eins", "Zwei", "Drei", "Vier"].map((t) => ({ titel: `Wahl ${t}`, url: `http://127.0.0.1:${SEITE_PORT}/serie/wahl-${t.toLowerCase()}`, anbieter: "Probe", bild: "", typ: "serie" }));
  pruefe("David startet eine Wischrunde", (await r.app.wischenStarten(elias.id, titel)).ok);
  const runde = await bis(() => r.app.runden(elias.id)[0]);
  r.app.wischen(elias.id, runde.id, 1, true);
  await auf();
  await finde(/David: 1$/, 15000);
  bild("wischkarte");
  await tippe("Loswischen");
  pruefe("Der erste Vorschlag liegt da", await finde("Wahl Eins"));
  await warte(800);
  bild("wischen");
  // Langsam nach rechts ziehen und loslassen, bevor es zaehlt: die Karte kommt zurueck.
  schale("input swipe 500 1100 640 1100 300");
  await tippe("Nein");
  await warte(600);
  // Nach rechts ziehen heisst Ja.
  schale("input swipe 350 1100 950 1100 250");
  pruefe("Beide Ja: Match", await finde("Es ist ein Match!"), sicht().map((e) => e.text).filter(Boolean));
  await warte(600);
  bild("match");
  await tippe("Verabreden");
  pruefe("Der Dialog schlaegt den Titel vom Match vor", await finde("Mit David verabreden") && sicht().some(passt("Wahl Zwei")), sicht().map((e) => e.text).filter(Boolean));
  bild("verabreden");
  await tippe(/^vorschlagen$/i);
  const seins = await bis(() => r.app.termine(elias.id).find((t) => !t.eigen));
  pruefe("David bekommt den Vorschlag", Boolean(seins) && seins.titel === "Wahl Zwei" && seins.stand === "offen", seins);
  if (await finde("Soll ELFIX dich erinnern?", 8000)) { bild("erinnern"); schale("input keyevent 4"); await warte(600); }
  bild("terminkarte");
  schale("input keyevent 4");
  await warte(700);

  // --- Benachrichtigungen ---
  schale(`pm grant ${PAKET} android.permission.POST_NOTIFICATIONS || true`);
  await tippe("Einschalten");
  await finde(/^Sofort/);
  bild("benachrichtigen");
  await tippe(/^Sofort/);
  const dienst = () => schale(`dumpsys activity services ${PAKET}`).includes("FreundeWacheDienst");
  pruefe("Der Dienst laeuft", await bis(dienst), schale(`dumpsys activity services ${PAKET}`).slice(0, 800));
  schale("input keyevent 3");
  await warte(1500);
  const alt = schale(`pidof ${PAKET}`).trim();
  schale(`run-as ${PAKET} kill -9 ${alt}`);
  pruefe("Abgeschossen kommt der Dienst von selbst wieder", await bis(() => { const p = schale(`pidof ${PAKET} || true`).trim(); return p && p !== alt && dienst(); }, 60000), alt);
  pruefe("David sieht: erreichbar, aber nicht online", await bis(() => { const f = r.f.status().freunde[0]; return f.erreichbar && !f.online; }, 40000), r.f.status().freunde[0]);
  const leiste = () => schale("dumpsys notification --noredact");
  await r.app.schicken(elias.id, "text", { text: "Klopf klopf" });
  pruefe("Eine Nachricht kommt bei geschlossener App an", await bis(() => leiste().includes("Klopf klopf"), 20000));
  const wann = Date.now() + 3 * 3600e3;
  await r.app.verabreden(elias.id, { titel: "Nachtprobe", url: titel[0].url, anbieter: "Probe", bild: "", typ: "film", wann });
  pruefe("Ein Vorschlag auch", await bis(() => leiste().includes("Will mit dir schauen: Nachtprobe"), 20000));
  schale("cmd statusbar expand-notifications");
  await warte(1500);
  bild("leiste");
  let ja = sicht().find(passt(/^annehmen$/i));
  if (!ja) {
    // Zusammengeklappt: am Text nach unten ziehen klappt sie auf.
    const zeile = await finde(/Nachtprobe/);
    if (zeile) schale(`input swipe ${Math.round(zeile.x)} ${Math.round(zeile.y)} ${Math.round(zeile.x)} ${Math.round(zeile.y + 500)} 400`);
    await warte(1200);
    ja = await finde(/^annehmen$/i);
  }
  bild("leiste-offen");
  if (pruefe("„Annehmen“ steht in der Benachrichtigung", Boolean(ja), sicht().map((e) => e.text).filter(Boolean))) {
    schale(`input tap ${Math.round(ja.x)} ${Math.round(ja.y)}`);
    pruefe("Annehmen sagt David zu, ohne dass ELFIX aufgeht", await bis(() => r.app.termine(elias.id).find((t) => t.titel === "Nachtprobe")?.stand === "steht", 20000), r.app.termine(elias.id));
    pruefe("Der Wecker fuer die Erinnerung ist gestellt", await bis(() => schale("dumpsys alarm").includes("FREUNDE_WECKER"), 10000));
  }
  schale("cmd statusbar collapse");
  await warte(800);
  await starten();
  await finde(/^Profil: /, 90000);
  pruefe("Beim Oeffnen verschwindet die gelesene Nachricht aus der Leiste", await bis(() => !/Klopf klopf/.test(leiste().split("Notification List")[1]?.split("mArchive")[0] || ""), 15000));
  await auf();
  pruefe("Und der Chat kennt die Zusage", await finde("✓ Abgemacht", 20000), sicht().map((e) => e.text).filter(Boolean));
  bild("abgemacht");
  for (let i = 0; i < 4 && !sicht().some((e) => /^Freunde(,.*)?$/.test(e.was)); i += 1) { schale("input keyevent 4"); await warte(900); }
}

/** Geloeschte, abgerissene und umgezogene Titelbilder; gestoerte Anbieterseiten. */
async function bilderUndSeiten() {
  const basis = `http://127.0.0.1:${SEITE_PORT}`;
  const eintrag = (titel, bildweg, stunden) => ({ id: titel.toLowerCase(), providerId: "probe", providerName: "Probe", title: titel, type: "serie", season: 1, episode: 2,
    url: `${basis}/serie/${titel.toLowerCase()}/staffel-1/episode-2`, thumbnail: basis + bildweg, progress: 40, currentTime: 500, duration: 1300, favorite: true,
    createdAt: "2026-12-01T10:00:00.000Z", lastWatchedAt: new Date(Date.now() - stunden * 3600e3).toISOString() });
  schale(`am force-stop ${PAKET}`);
  ablegen("files/favorites.json", JSON.stringify([
    eintrag("Qaprobe", "/public/img/cover/qaprobe-stream-cover-Ab12Cd34_220x330.jpg", 1), eintrag("Wzprobe", "/bilder/wackel.png", 2),
    eintrag("Yxprobe", "/bilder/umzug.png", 3), eintrag("Vqprobe", "/public/img/cover/vqprobe-stream-cover-Ab12Cd34_220x330.jpg", 4)]));
  await starten();
  pruefe("Die Startseite steht mit Titeln", await finde(/probe/i, 90000));
  pruefe("Geloeschtes Bild: das heutige Poster kommt", await bis(() => netz.geholt.has("ersetzt"), 30000), netz.anfragen);
  pruefe("Abgerissenes Bild: ein weiterer Versuch holt es", await bis(() => netz.geholt.has("wackel"), 40000), netz.anfragen);
  pruefe("Umgezogenes Bild kommt an", await bis(() => netz.geholt.has("umzug"), 20000), netz.anfragen);
  await warte(3000);
  bild("titelbilder");
  // Die zwei Anfangsbuchstaben stehen nur da, wo kein Bild liegt. Vqprobe ist die
  // Gegenprobe: dafuer gibt es keins, und dort muessen sie stehen bleiben.
  const gesehen = new Map();
  for (let i = 0; i < 6; i += 1) {
    for (const e of sicht()) if (/^(QA|WZ|YX|VQ)$/.test(e.text) || /^(Qa|Wz|Yx|Vq)probe/.test(e.text)) gesehen.set(e.text.slice(0, 7), true);
    if (ART === "tv") schale("input keyevent 20"); else schale("input swipe 500 1500 500 900 300");
    await warte(700);
  }
  if (ART === "handy") {
    // Der vierte Titel liegt rechts ausserhalb seiner Reihe.
    const reihe = sicht().findLast(passt("Qaprobe"));
    for (let i = 0; reihe && i < 3 && !gesehen.has("VQ"); i += 1) {
      schale(`input swipe 950 ${Math.round(reihe.y)} 250 ${Math.round(reihe.y)} 300`);
      await warte(900);
      if (sicht().some(passt("VQ"))) gesehen.set("VQ", true);
    }
  }
  bild("titelbilder-unten");
  pruefe("Kein Platzhalter, wo es ein Bild gibt", !["QA", "WZ", "YX"].some((x) => gesehen.has(x)), [...gesehen.keys()]);
  if (ART === "handy") pruefe("Ohne jedes Bild bleiben die Anfangsbuchstaben", gesehen.has("VQ"), [...gesehen.keys()]);
  pruefe("Ein Bild ohne Ersatz wird nicht staendig neu gesucht", mal("/serie/vqprobe") === 1, mal("/serie/vqprobe"));

  const oeffnen = (weg) => schale(`am start -a android.intent.action.VIEW -d 'elfix://open?url=${encodeURIComponent(basis + weg)}' ${PAKET}`);
  oeffnen("/einmal");
  pruefe("Kurze Stoerung: die Seite laedt von selbst noch einmal", await bis(() => mal("/einmal") >= 2, 20000), mal("/einmal"));
  await warte(2500);
  bild("einmal");
  pruefe("Und es steht keine Fehlerseite da", !sicht().some(passt("Erneut versuchen")), sicht().map((e) => e.text).filter(Boolean));
  oeffnen("/dauernd");
  pruefe("Dauernde Stoerung wird gemeldet", await finde("Erneut versuchen", 25000), sicht().map((e) => e.text).filter(Boolean));
  bild("stoerung");
  const vorher = mal("/dauernd");
  netz.stoerung = false;
  await tippe("Erneut versuchen");
  pruefe("„Erneut versuchen“ laedt genau diese Seite", await bis(() => mal("/dauernd") > vorher, 15000), netz.anfragen.slice(-5));
  await warte(2500);
  bild("stoerung-vorbei");
  pruefe("Danach ist die Seite da", !sicht().some(passt("Erneut versuchen")), sicht().map((e) => e.text).filter(Boolean));
}

(async () => {
  fs.mkdirSync(BILDER, { recursive: true });
  const ablage = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-relay-"));
  const relay = spawn(process.execPath, [path.join(__dirname, "../../sync-server/server.js")], { env: { ...process.env, PORT: String(RELAY_PORT), STATE_DIRECTORY: ablage }, stdio: "ignore" });
  process.on("exit", () => relay.kill());
  if (VIDEO) seiteAnbieten();
  for (const p of [RELAY_PORT, SEITE_PORT]) adb("reverse", `tcp:${p}`, `tcp:${p}`);
  adb("logcat", "-c");
  // Laufend mitschreiben: bricht der Emulator weg, ist sonst auch das Protokoll weg.
  const mitschrift = path.join(BILDER, "logcat.txt");
  const mitschreiber = spawn("adb", ["logcat"], { stdio: ["ignore", fs.openSync(mitschrift, "w"), "ignore"] });
  process.on("exit", () => mitschreiber.kill());
  schale("settings put secure immersive_mode_confirmations confirmed");
  ablegen("shared_prefs/elflix_watchparty.xml", `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map><boolean name="enabled" value="false" /><string name="serverUrl">${RELAY}</string></map>\n`);
  ablegen("files/providers.json", JSON.stringify([{ id: "probe", name: "Probe", startUrl: `http://127.0.0.1:${SEITE_PORT}/`, searchUrl: "", logo: "PR", enabled: true, adblockEnabled: true, sortOrder: 0 }]));
  await starten();
  await profile();
  if (ART === "handy") await freunde();
  if (VIDEO) await bilderUndSeiten();
  await warte(1000);
  pruefe("Das Geraet laeuft noch", adb("get-state").trim() === "device");
  const abstuerze = fs.readFileSync(mitschrift, "utf8").split("\n").filter((z) => /FATAL EXCEPTION|ANR in local\.elflix/.test(z));
  pruefe("Nichts ist abgestuerzt", !abstuerze.length, abstuerze);
  console.log(`\n${fehler ? `${fehler} FEHLER` : "Alles in Ordnung"}`);
  process.exit(fehler ? 1 : 0);
})().catch((f) => { console.error("FAIL ", f); bild("abbruch"); process.exit(1); });
