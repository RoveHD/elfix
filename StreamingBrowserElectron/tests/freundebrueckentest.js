"use strict";
// Freunde auf dem Handy: die echte Bruecke aus dem Paket der App, geladen wie
// auf dem Geraet, gegen den echten Freund am Rechner und ein echtes Relay.
// Java ist nachgebaut - es oeffnet hier nichts, sondern merkt sich, was es sollte.

const crypto = require("crypto");
const WS = require("../../sync-server/node_modules/ws");
const schluessel = require("../src/geraete-schluessel");
const { Freunde } = require("../src/freunde");
const { FreundeApp } = require("../src/freunde-app");
const { WatchpartyRaeume } = require("../src/watchparty-raeume");
const karten = require("../src/freunde-karte");
const post = require("../src/freunde-post");
const { istFreundeRaum } = require("../shared/raumname");
const { kernStarten } = require("./androidkern");

const RELAY = `ws://127.0.0.1:${process.env.TESTPORT || 8799}`;
let fehler = 0;
function pruefe(name, bedingung, detail) {
  if (!bedingung) fehler += 1;
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail !== undefined && !bedingung ? "   -> " + JSON.stringify(detail) : ""}`);
}
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
async function bis(bedingung, ms = 8000) {
  for (const ende = Date.now() + ms; Date.now() < ende; await warte(40)) { const wert = await bedingung(); if (wert) return wert; }
  return null;
}
const geheim = (id) => crypto.createHash("sha256").update(id).digest("base64url");

/** Das Handy: der Kern und ein Java, das nur Buch fuehrt. */
async function handy() {
  const h = { datei: "", dateien: {}, gemeldet: [], termine: [], wache: null, getan: [], fluechtig: [], fest: [], lage: {}, stand: {}, weg: [], steuerung: [] };
  const raeume = () => h.rufe("watchparty-bruecke.konfigurieren", { enabled: h.fest.length + h.fluechtig.length > 0, serverUrl: RELAY, rooms: [...h.fest, ...h.fluechtig],
    fluechtig: h.fluechtig, deviceName: "Handy", deviceId: "handy-1", deviceSecret: geheim("handy-1") });
  h.rufe = kernStarten({ hoechstens: 2500, ereignis(art, wert) {
    if (art === "profil:datei") h.dateien[wert.pfad] = wert.text;
    if (art === "freunde:datei") h.datei = wert.text;
    if (art === "freunde:stand") h.stand = wert;
    if (art === "freunde:melden") h.gemeldet.push(wert);
    if (art === "freunde:termin") h.termine.push(wert);
    if (art === "freunde:wache") h.wache = wert;
    if (art === "freunde:frageweg") h.weg.push(wert.id);
    if (art === "watchparty:steuerung") h.steuerung.push(wert);
    if (art === "freunde:raeume") { h.fluechtig = wert.codes; raeume(); }
    if (art === "freunde:tun") {
      h.getan.push(wert);
      if (wert.was === "raumDazu") { h.fest.push(wert.raum); raeume(); }
      if (wert.was === "mitspielen") h.lage = { raum: wert.raum, key: wert.key };
      setTimeout(() => h.rufe("freunde-bruecke.getan", wert.nr, wert.was === "lage" ? h.lage : wert.was === "anbieter" ? { da: !wert.url.includes("fremd") } : {}, ""), 5);
    }
  } });
  await h.rufe("profil-bruecke.starten", { dateien: {}, ordner: [], fernseher: false, name: "Elias" });
  await h.rufe("freunde-bruecke.starten", "");
  await h.rufe("freunde-bruecke.konfigurieren", { serverUrl: RELAY, abgleich: false });
  h.raeume = raeume;
  h.auftrag = (was, ...werte) => h.rufe("freunde-bruecke.auftrag", was, werte);
  h.jetzt = () => h.rufe("freunde-bruecke.stand");
  return h;
}

/** David am Rechner: dieselben Module wie in main.js. */
function rechner() {
  const key = schluessel.erzeugen();
  const r = { hinweise: [], gemeldet: [], gespeichert: null, vergleichen: true };
  r.karte = karten.bauen({ woche: { folgen: 5, sekunden: 7000 }, alles: { folgen: 40 }, favoriten: [{ title: "Bleach", url: "https://aniworld.to/anime/stream/bleach", type: "serie", watched: true }] });
  r.f = new Freunde({ WebSocketKlasse: WS, onHinweis: (h) => r.hinweise.push(h), onStand: () => r.app.standNeu(), onPost: (e) => r.app.postEmpfangen(e), onKarte: (k) => r.app.karteEmpfangen(k), seit: () => r.app.seit });
  r.app = new FreundeApp({ client: r.f, lesen: () => r.gespeichert, schreiben: (d) => { r.gespeichert = d; }, umgebung: { schluessel: () => key, notizen: () => ({}),
    gesehen: () => true, vergleichen: () => r.vergleichen, karte: () => r.karte, melden: (t) => r.gemeldet.push(t), geaendert() {} } });
  r.f.konfigurieren({ an: true, serverUrl: RELAY, nachweis: schluessel.freundeNachweis(key), pub: r.app.paar().pub, profil: { name: "David", farbe: "#22c55e", zeichen: "", at: 1 } });
  r.wp = new WatchpartyRaeume({ WebSocketImpl: WS });
  r.raeume = (...rooms) => r.wp.konfigurieren({ enabled: rooms.length > 0, serverUrl: RELAY, rooms, name: "David", deviceId: "pc-1", deviceSecret: geheim("pc-1"), konto: "" });
  return r;
}

(async () => {
  const h = await handy();
  const r = rechner();
  const aus = await h.jetzt();
  pruefe("Ohne Einschalten erfaehrt das Relay nichts", aus.gewollt === false && aus.verbunden === false, aus);
  pruefe("Einschalten geht", (await h.auftrag("schalten", true)).ok);
  const code = await bis(async () => (await h.jetzt()).code);
  pruefe("Das Handy bekommt einen Freundescode", /^[0-9A-Z]{4}-?[0-9A-Z]{4}$/.test(code || ""), code);
  pruefe("Und einen Link dazu", (await h.jetzt()).link === `${RELAY.replace("ws", "http")}/freund/${code}`, (await h.jetzt()).link);
  await bis(() => r.f.status().verbunden);

  // --- Anfreunden ---
  const anfrage = await r.f.hinzufuegen(code.toLowerCase().replace("-", ""));
  pruefe("David findet das Handy am Code", anfrage.ok, anfrage);
  const wer = await bis(async () => (await h.jetzt()).anfragen[0]);
  pruefe("Die Anfrage steht am Handy", Boolean(wer) && wer.name === "David", wer);
  pruefe("Und wird gemeldet", h.gemeldet.some((m) => m.text.includes("David möchte mit dir befreundet sein")), h.gemeldet);
  pruefe("Annehmen geht", (await h.auftrag("auftrag", "annehmen", wer.id)).ok);
  const david = await bis(async () => (await h.jetzt()).freunde[0]);
  pruefe("David ist in der Liste, online und erreichbar", david.name === "David" && david.online && david.post && david.lage === "Online", david);
  const elias = await bis(() => r.f.status().freunde[0]);

  // --- Schreiben: verschluesselt, in beide Richtungen ---
  const kopf = [];
  const echt = r.f.aufPost;
  r.f.aufPost = (e) => { kopf.push(...e); echt(e); };
  pruefe("Das Handy schreibt", (await h.auftrag("schreiben", david.id, "Hallo vom Handy 👋")).ok);
  pruefe("David kann es lesen", await bis(() => r.gemeldet.includes("Elias: Hallo vom Handy 👋")), r.gemeldet);
  pruefe("Das Relay konnte es nicht", kopf.length > 0 && !JSON.stringify(kopf).includes("Hallo"));
  await r.app.schicken(elias.id, "text", { text: "Hallo zurück" });
  pruefe("Und das Handy liest die Antwort", await bis(() => h.gemeldet.some((m) => m.text === "David: Hallo zurück" && m.freund === david.id)), h.gemeldet);
  pruefe("Ungelesen steht dran", (await h.jetzt()).freunde[0].ungelesen === 1);
  const seite = await h.rufe("freunde-bruecke.seite", david.id);
  pruefe("Der Verlauf zeigt beide Seiten", seite.verlauf.length === 2 && seite.verlauf[0].eigen === true && seite.verlauf[1].eigen !== true, seite.verlauf);
  pruefe("Aufgeschlagen ist gelesen", (await h.jetzt()).freunde[0].ungelesen === 0);
  const empf = await h.auftrag("empfehlen", david.id, { titel: "Bleach", url: "https://aniworld.to/anime/stream/bleach", anbieter: "AniWorld", bild: "", typ: "serie" }, "schau das");
  pruefe("Empfehlen geht", empf.ok && await bis(() => r.gemeldet.includes("Elias empfiehlt dir Bleach: schau das")), [empf, r.gemeldet]);
  pruefe("Leeres geht nicht hinaus", (await h.auftrag("schreiben", david.id, "  ")).ok === false);
  pruefe("Unbekanntes auch nicht", (await h.auftrag("constructor", 1)).ok === false && (await h.auftrag("auftrag", "trennen", "")).ok === false);
  pruefe("Das Gespraech liegt in der Datei des Profils", await bis(() => h.datei.includes("Hallo zurück")));

  // --- Vergleich ---
  pruefe("Davids Karte ist da", await bis(async () => (await h.jetzt()).freunde[0].karte));
  await h.auftrag("vergleichen", true);
  await warte(300);
  pruefe("Ohne eigene Daten geht keine leere Karte hinaus", !r.app.karteVon(elias.id));
  const heute = new Date().toISOString();
  await h.rufe("freunde-bruecke.daten",
    [{ id: "f1", title: "Bleach", url: "https://aniworld.to/anime/stream/bleach", type: "serie", watched: true, completedEpisodes: [{ season: 1, episode: 1 }], lastWatchedAt: heute }],
    [{ id: "s1", favoriteId: "f1", titel: "Bleach", url: "https://aniworld.to/anime/stream/bleach", type: "serie", season: 1, episode: 1, begonnenAm: heute, beendetAm: heute, sekunden: 1400, abgeschlossen: true }]);
  const karte = await bis(() => r.app.karteVon(elias.id), 12000);
  pruefe("Mit Daten kommt sie bei David an", Boolean(karte) && karte.woche.folgen === 1, karte);
  const mit = (await h.rufe("freunde-bruecke.seite", david.id)).vergleich;
  pruefe("Das Handy zeigt den Vergleich", mit && mit.er.woche.folgen === 5 && mit.ich.woche.folgen === 1, mit);
  const rang = await h.rufe("freunde-bruecke.rangliste");
  pruefe("Und die Rangliste der Woche", rang.length === 2 && rang[0].name === "David", rang);
  await h.auftrag("vergleichen", false);
  pruefe("Abschalten nimmt sie David sofort wieder weg", await bis(() => !r.app.karteVon(elias.id)));

  // --- Wer schaut was ---
  await h.rufe("freunde-bruecke.spielt", { titel: "Bleach", url: "https://aniworld.to/anime/stream/bleach/staffel-1/episode-2", staffel: 1, folge: 2, typ: "serie", anbieter: "AniWorld" });
  await warte(200);
  pruefe("Ohne Freigabe sieht David nichts", !r.f.status().freunde[0].spielt);
  await h.auftrag("teilen", true);
  pruefe("Mit Freigabe sieht er Titel und Folge", await bis(() => r.f.status().freunde[0].spielt?.folge === 2), r.f.status().freunde[0]);
  pruefe("Nie die Adresse", !JSON.stringify(r.f.status()).includes("aniworld"));

  // --- David fragt, das Handy sagt ja ---
  pruefe("David fragt", (await r.f.mitschauen(elias.id)).ok);
  const frage = await bis(() => h.gemeldet.find((m) => m.frage === david.id));
  pruefe("Die Frage kommt am Handy an", Boolean(frage) && /mitschauen/.test(frage.text), h.gemeldet);
  const ja = await h.auftrag("mitantwort", david.id, true);
  pruefe("Annehmen klappt", ja.ok, ja);
  const zusage = await bis(() => r.hinweise.find((x) => x.art === "mitschauen-ja"));
  pruefe("David bekommt Raum und Titel", Boolean(zusage) && istFreundeRaum(zusage.raum) && zusage.key.includes("bleach"), zusage);
  pruefe("Der Raum steht nur im Speicher", h.fluechtig.length === 1 && h.fest.length === 0, [h.fluechtig, h.fest]);
  pruefe("Der offene Player gehoert jetzt zur Runde", h.getan.some((t) => t.was === "mitspielen" && t.raum === zusage.raum), h.getan);
  r.raeume(zusage.raum);
  const eintrag = await bis(() => r.wp.eintraege().find((e) => e.key === zusage.key));
  pruefe("Und David findet den Titel im Raum", Boolean(eintrag) && eintrag.title === "Bleach" && eintrag.episode === 2, eintrag);
  r.wp.beitreten(zusage.key, zusage.raum);
  r.f.spieltSetzen({ titel: "Bleach", staffel: 1, folge: 2 });
  pruefe("Am Handy steht: ihr schaut zusammen", await bis(async () => (await h.jetzt()).freunde[0].zusammen), (await h.jetzt()).freunde[0]);

  // --- Der Abend ist vorbei ---
  await warte(2700); // Erst wer eine Weile zusammen geschaut hat, hat den Raum "benutzt".
  await h.rufe("freunde-bruecke.spielt", null);
  h.lage = {};
  h.rufe.vor(95000);
  pruefe("Danach verschwindet der Raum von selbst", await bis(() => h.fluechtig.length === 0, 13000), h.fluechtig);

  // --- Andersherum: das Handy fragt, David sagt ja ---
  const raum = `David-Elias-${crypto.randomBytes(6).toString("hex")}`;
  r.raeume(raum);
  await bis(() => r.wp.status().rooms[0]?.connected);
  r.wp.teilen({ key: "serie:one piece", title: "One Piece", url: "https://aniworld.to/anime/stream/one-piece/staffel-1/episode-5", type: "serie", providerName: "AniWorld", season: 1, episode: 5 }, raum);
  r.wp.beitreten("serie:one piece", raum);
  r.f.spieltSetzen({ titel: "One Piece", staffel: 1, folge: 5 });
  pruefe("Das Handy sieht, was David schaut", await bis(async () => (await h.jetzt()).freunde[0].lage === "Schaut One Piece · S1 F5"), (await h.jetzt()).freunde[0]);
  const gefragt = await h.auftrag("mitschauen", david.id);
  pruefe("Und fragt", gefragt.ok && (await h.jetzt()).freunde[0].gefragt === true, gefragt);
  await bis(() => r.hinweise.find((x) => x.art === "mitschauen"));
  pruefe("David sagt ja", (await r.f.mitschauenAntwort(elias.id, { ja: true, raum, key: "serie:one piece", titel: "One Piece" })).ok);
  const auf = await bis(() => h.getan.find((t) => t.was === "oeffnen" && t.raum === raum), 20000);
  pruefe("Das Handy oeffnet den Titel der Runde", Boolean(auf) && auf.key === "serie:one piece", [h.getan, h.gemeldet]);
  pruefe("Eine zweite Zusage zaehlt nicht", (await r.f.mitschauenAntwort(elias.id, { ja: true, raum, key: "x" })).ok === false);

  // Die Runde steht: das Handy faehrt sie los.
  const seite1 = "https://aniworld.to/anime/stream/one-piece/staffel-1/episode-5";
  await h.rufe("freunde-bruecke.spielt", { titel: "One Piece", url: seite1, staffel: 1, folge: 5, typ: "serie" });
  h.lage = { raum, key: "serie:one piece", bereit: true, steht: true, stelle: 0, url: seite1 };
  const steht = { url: seite1, season: 1, episode: 5, position: 0, paused: true, duration: 1400 };
  await h.rufe("watchparty-bruecke.meldeStand", "serie:one piece", steht, raum);
  // Das Relay macht aus dem Druck auf Abspielen einen gemeinsamen Start.
  pruefe("Steht die Runde auf Pause, faehrt das Handy sie los", await bis(() => h.steuerung.some((c) => c.type === "syncprepare" && c.room === raum), 9000), h.steuerung);
  h.lage = { ...h.lage, steht: false };

  // --- Einladen und Status ---
  await h.auftrag("auftrag", "statusSetzen", "stoeren");
  pruefe("Nicht stoeren steht im eigenen Stand", await bis(async () => (await h.jetzt()).status === "stoeren"));
  await h.auftrag("auftrag", "statusSetzen", "");
  await h.auftrag("notiz", david.id, { spitz: "Dave", favorit: true });
  pruefe("Ein Spitzname gilt nur hier", (await h.jetzt()).freunde[0].name === "Dave" && r.f.status().ich.name === "David");
  const einl = await h.auftrag("einladen", david.id);
  pruefe("Einladen nimmt die laufende Runde", einl.ok && await bis(() => r.hinweise.find((x) => x.art === "einladung" && x.raum === raum && x.titel === "One Piece")), [einl, r.hinweise]);
  await r.f.einladen(elias.id, raum, "One Piece");
  pruefe("Eine Einladung von David steht am Handy", await bis(async () => (await h.jetzt()).einladungen.length === 1));
  h.getan.length = 0;
  const an = await h.auftrag("einladung", david.id, true);
  pruefe("Annehmen oeffnet den Titel", an.ok && await bis(() => h.getan.find((t) => t.was === "oeffnen")), [an, h.getan]);

  // --- Zusammen in einem Dauerraum, ganz ohne "Mitschauen" (Meldung vom 2.1.2027) ---
  const folge = "https://aniworld.to/anime/stream/naruto/staffel-1/episode-3";
  h.fest.push("Bangus"); h.raeume();
  r.raeume(raum, "Bangus");
  await bis(() => r.wp.status().rooms.find((x) => x.room === "Bangus")?.connected);
  r.wp.teilen({ key: "serie:naruto", title: "Naruto", url: folge, type: "serie", providerName: "AniWorld", season: 1, episode: 3 }, "Bangus");
  await bis(async () => (await h.rufe("watchparty-bruecke.eintraege")).some((e) => e.key === "serie:naruto"));
  await h.rufe("watchparty-bruecke.beitreten", "serie:naruto", "Bangus");
  r.wp.beitreten("serie:naruto", "Bangus");
  await h.rufe("freunde-bruecke.spielt", { titel: "Naruto", url: folge, staffel: 1, folge: 3, typ: "serie" });
  r.f.spieltSetzen({ titel: "Naruto", staffel: 1, folge: 3 });
  await bis(async () => (await h.jetzt()).freunde[0].schaut && (await h.rufe("watchparty-bruecke.lageFuer", folge)).room === "Bangus");
  await bis(() => r.wp.eintraege().find((e) => e.key === "serie:naruto")?.joined);
  pruefe("Dieselbe Folge allein ist noch nicht zusammen", (await h.jetzt()).freunde[0].zusammen === false, (await h.jetzt()).freunde[0]);
  const hier = { url: folge, season: 1, episode: 3, position: 5, paused: false, duration: 1400 };
  await h.rufe("watchparty-bruecke.meldeStand", "serie:naruto", hier, "Bangus");
  r.wp.meldeStand("serie:naruto", hier, "Bangus");
  pruefe("Auch im Dauerraum: ihr schaut zusammen", await bis(() => h.stand.freunde?.[0]?.zusammen === true && h.stand.freunde[0].lage === "Ihr schaut zusammen"), h.stand.freunde);
  r.wp.verlasseStand("serie:naruto", "Bangus");
  pruefe("Geht David aus der Runde, kann man ihn wieder fragen", await bis(() => h.stand.freunde?.[0]?.zusammen === false), h.stand.freunde);

  // --- Was schauen wir? ---
  await h.rufe("freunde-bruecke.spielt", null);
  h.lage = {};
  const vorschlag = (title, n) => ({ title, url: `https://aniworld.to/anime/stream/wahl-${n}`, type: "anime", providerName: "AniWorld", image: "" });
  const wenige = await h.auftrag("aussuchen", david.id, false, [vorschlag("Eins", 1), vorschlag("Zwei", 2)]);
  pruefe("Mit zu wenigen Vorschlaegen beginnt kein Stapel", wenige.ok === false && /zu wenige/.test(wenige.text), wenige);
  const fuenf = ["Eins", "Zwei", "Drei", "Vier", "Fuenf"].map((t, n) => vorschlag(t, n + 1));
  const los = await h.auftrag("aussuchen", david.id, false, [vorschlag("Bleach", 0), ...fuenf]);
  pruefe("Das Handy legt einen Stapel hin und bekommt ihn gleich zurueck", los.ok && los.stapel?.offen.length === 5, los);
  const runde = await bis(() => r.app.runden(elias.id)[0]);
  pruefe("David hat dieselben Vorschlaege - ohne den, den beide kennen", runde && runde.titel.length === 5 && !runde.titel.some((t) => t.titel === "Bleach"), runde);
  r.app.wischen(elias.id, runde.id, 0, true);
  r.app.wischen(elias.id, runde.id, 1, false);
  const meine = async () => (await h.rufe("freunde-bruecke.seite", david.id)).verlauf.find((n) => n.art === "wischen");
  const weit = await bis(async () => { const n = await meine(); return n && n.er === 2 && n; }, 12000);
  pruefe("Man sieht, wie weit David ist, aber nicht, was er mag", Boolean(weit) && weit.treffer.length === 0 && weit.offen.every((t) => !("er" in t) && !("ich" in t)), weit);
  pruefe("Beide Ja: Match. Nur einer: keins", (await h.auftrag("wischen", david.id, runde.id, 1, true)).treffer === false
    && (await h.auftrag("wischen", david.id, runde.id, 0, true)).treffer === true);
  await h.auftrag("wischen", david.id, runde.id, 2, false);
  await h.auftrag("wischen", david.id, runde.id, 2, null);
  pruefe("Zurueckgenommen liegt die Karte wieder oben", (await meine()).offen[0].titel === "Drei", await meine());
  const eingeladen = () => r.gemeldet.filter((t) => t.includes("Was schauen wir?")).length;
  const mehr = [...fuenf, ...Array.from({ length: 12 }, (_, n) => vorschlag(`Mehr ${n}`, 20 + n))];
  const nachschub = await h.auftrag("aussuchen", david.id, true, mehr);
  const offenBei = (stapel) => stapel.offen.map((t) => t.titel).join();
  pruefe("Wird der Stapel duenn, kommen neue Karten dazu, keine doppelt", nachschub.stapel?.offen.length === 15 && offenBei(nachschub.stapel).startsWith("Drei,Vier,Fuenf,Mehr 0"), nachschub);
  pruefe("David bekommt sie in derselben Reihenfolge", await bis(() => offenBei(r.app.stapel(elias.id)) === offenBei(nachschub.stapel)), r.app.stapel(elias.id));
  pruefe("Gemeldet wird ihm nur die erste Einladung", eingeladen() === 1 && r.app.verlauf(elias.id).filter((n) => n.art === "wischen").length === 1, r.gemeldet);
  const runden = r.app.runden(elias.id).length;
  await h.auftrag("aussuchen", david.id, true, mehr);
  pruefe("Liegt genug da, geht nichts hinaus", r.app.runden(elias.id).length === runden);
  // Der ganze Katalog ist durchgewischt: dann geht es mit Altem weiter.
  for (let mal = 0; mal < 6; mal += 1) {
    for (const t of (await meine()).offen) await h.auftrag("wischen", david.id, t.runde, t.nr, false);
    const wieder = await h.auftrag("aussuchen", david.id, true, [vorschlag("Bleach", 0), ...Array.from({ length: 40 }, (_, n) => vorschlag(`Lauf ${n}`, 50 + n))]);
    if (!wieder.ok || !wieder.stapel.offen.length) { pruefe("Der Stapel hoert nie auf", mal >= 2, [mal, wieder]); break; }
    if (mal === 5) pruefe("Der Stapel hoert nie auf", true);
  }
  pruefe("David erfaehrt vom Match", await bis(() => r.gemeldet.some((t) => t.startsWith("Match mit") && t.endsWith("Eins")), 12000), r.gemeldet);
  const zwei = await h.auftrag("zusammen", david.id, runde.id, 0);
  const geladen = await bis(() => r.hinweise.find((x) => x.art === "einladung" && x.titel === "Eins"), 12000);
  pruefe("Zusammen schauen laedt David in den Raum ein", zwei.ok && geladen && istFreundeRaum(geladen.raum), [zwei, r.hinweise]);
  pruefe("Und oeffnet den Titel hier", await bis(() => h.getan.some((t) => t.was === "oeffnen" && t.raum === geladen.raum)), h.getan);

  // --- Verabreden ---
  await h.rufe("freunde-bruecke.wache", true);
  await h.rufe("freunde-bruecke.sichtbar", true);
  const wann = Date.now() + 40 * 60000;
  const plan = await r.app.verabreden(elias.id, { titel: "Bleach", url: "https://aniworld.to/anime/stream/bleach", anbieter: "AniWorld", bild: "", typ: "serie", staffel: 1, folge: 12, wann });
  pruefe("David schlaegt etwas vor", plan.ok, plan);
  const termin = await bis(async () => (await h.jetzt()).termine[0]);
  pruefe("Am Handy steht der Vorschlag, noch ohne Antwort", termin && termin.was === "Bleach S1 F12" && termin.stand === "offen" && termin.ich === null, termin);
  pruefe("Die Wache kennt ihn fuer die Benachrichtigung", await bis(() => h.wache?.termine?.some((t) => t.id === termin.termin && t.ich === null)), h.wache);
  const offen = post.oeffnen(r.app.paar(), h.wache.pub, post.verschliessen(r.app.paar(), h.wache.pub, { art: "text", text: "x", id: "0".repeat(16) }), true);
  pruefe("Und hat den Schluessel, mit dem David schreibt", Boolean(offen) && h.wache.freunde[david.id].k === post.gemeinsam(r.app.paar(), h.wache.pub).toString("base64"), h.wache);
  pruefe("Zusagen geht", (await h.auftrag("termin", david.id, termin.termin, true)).ok);
  pruefe("David sieht: abgemacht", await bis(() => r.app.termine(elias.id)[0]?.stand === "steht"), r.app.termine(elias.id));
  await warte(2700);
  pruefe("40 Minuten vorher erinnert noch nichts", h.termine.length === 0, h.termine);
  h.rufe.vor(26 * 60000);
  pruefe("Eine Viertelstunde vorher schon", await bis(() => h.termine.some((t) => t.art === "bald" && t.id === termin.termin), 9000), h.termine);
  h.rufe.vor(15 * 60000);
  pruefe("Und wenn es losgeht", await bis(() => h.termine.some((t) => t.art === "jetzt" && t.laeuft === false), 9000), h.termine);
  await warte(2700);
  pruefe("Jedes genau einmal", h.termine.length === 2, h.termine);
  h.getan.length = 0;
  const beginnt = await h.auftrag("terminStarten", david.id, termin.termin);
  const gemeinsam = h.getan.find((t) => t.was === "oeffnen");
  pruefe("Der Raum geht auf, mit genau dieser Folge", beginnt.ok && gemeinsam?.raum === r.app.termine(elias.id)[0].raum
    && (await h.rufe("watchparty-bruecke.eintraege")).some((e) => e.room === gemeinsam.raum && e.url.endsWith("/staffel-1/episode-12")), [beginnt, h.getan]);
  const fremd = await r.app.verabreden(elias.id, { titel: "X", url: "https://fremd.example/x", anbieter: "", bild: "", typ: "film", wann: Date.now() + 42 * 60000 });
  const zweiter = fremd.ok && await bis(async () => (await h.jetzt()).termine.find((t) => t.was === "X"));
  await h.auftrag("termin", david.id, zweiter.termin, true);
  h.rufe.vor(3 * 60000);
  const ohne = await h.auftrag("terminStarten", david.id, zweiter.termin);
  pruefe("Ohne den Anbieter dazu sagt das Handy warum", ohne.ok === false && /Anbieter/.test(ohne.text), ohne);
  await h.rufe("freunde-bruecke.sichtbar", false);

  // --- Neustart: wie in Java kommt die Relay-Adresse, bevor die Freunde starten ---
  const neu = { stand: {} };
  neu.rufe = kernStarten({ hoechstens: 2500, ereignis(art, wert) { if (art === "freunde:stand") neu.stand = wert; } });
  await neu.rufe("profil-bruecke.starten", { dateien: h.dateien, ordner: [], fernseher: false, name: "Elias" });
  await neu.rufe("freunde-bruecke.konfigurieren", { serverUrl: RELAY, abgleich: false });
  await neu.rufe("freunde-bruecke.starten", h.datei);
  pruefe("Nach einem Neustart sind die Freunde gleich wieder da", await bis(() => neu.stand.gewollt && neu.stand.verbunden && neu.stand.freunde?.[0]?.echt === "David"), neu.stand);
  await neu.rufe("freunde-bruecke.wach", false);

  // --- Weg und wieder da ---
  await h.rufe("freunde-bruecke.wach", false);
  pruefe("Liegt die App weg, ist man offline", await bis(() => r.f.status().freunde[0].online === false));
  await h.rufe("freunde-bruecke.wach", true);
  pruefe("Und danach wieder da", await bis(() => r.f.status().freunde[0].online === true));
  await h.auftrag("schalten", false);
  pruefe("Ausschalten trennt", await bis(() => r.f.status().freunde[0].online === false) && (await h.jetzt()).gewollt === false);
  await h.auftrag("schalten", true);
  await bis(async () => (await h.jetzt()).verbunden);
  pruefe("Loeschen raeumt das Konto beim Relay weg", (await h.auftrag("loeschen")).ok && await bis(() => r.f.status().freunde.length === 0));
  await warte(200);
  pruefe("Und meldet sich nicht gleich wieder an", (await h.jetzt()).gewollt === false);

  console.log(`\n${fehler ? `${fehler} FEHLER` : "Alles in Ordnung"}`);
  process.exit(fehler ? 1 : 0);
})().catch((f) => { console.error("FAIL ", f); process.exit(1); });
