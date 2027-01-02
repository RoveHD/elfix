"use strict";

// Profile und Freunde gegen ein echtes, eigenes Relay: echte Verbindungen, die
// echte Fassade der App und die echte Ablage auf der Platte. Das Relay startet
// dieser Test selbst - er faehrt es mittendrin herunter und wieder hoch.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const WS = require("../../sync-server/node_modules/ws");
const schluessel = require("../src/geraete-schluessel");
const profile = require("../src/profile");
const { Freunde } = require("../src/freunde");
const { FreundeApp } = require("../src/freunde-app");
const post = require("../src/freunde-post");
const karten = require("../src/freunde-karte");
const schutz = require("../src/profil-schutz");
const { verstehen } = require("../src/profil-sprache");
const { Geraeteabgleich } = require("../src/geraete");
const { zustandDateiLesen, zustandDateiSchreiben } = require("../../sync-server/zustandsdatei");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-freunde-"));
const ABLAGE = path.join(TMP, "relay");
const DATEI = path.join(ABLAGE, "raeume.json");
fs.mkdirSync(ABLAGE);
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
async function bis(bedingung, was, ms = 8000) {
  const ende = Date.now() + ms;
  for (;;) {
    const wert = bedingung();
    if (wert) return wert;
    if (Date.now() > ende) throw new Error(`Zeit abgelaufen: ${was}`);
    await warte(20);
  }
}
const offen = [];
const fassaden = [];
let anzahl = 0;
async function pruefe(name, tun) { await tun(); anzahl += 1; console.log(`OK    ${name}`); }

let port = 0;
let relay = null;
async function relayStarten() {
  if (!port) {
    const s = net.createServer().listen(0, "127.0.0.1");
    await new Promise((f) => s.once("listening", f));
    port = s.address().port;
    await new Promise((f) => s.close(f));
  }
  relay = spawn(process.execPath, [path.join(__dirname, "../../sync-server/server.js")], {
    env: { ...process.env, PORT: String(port), STATE_DIRECTORY: ABLAGE }, stdio: ["ignore", "pipe", "pipe"] });
  let ausgabe = "";
  for (const strom of [relay.stdout, relay.stderr]) strom.on("data", (d) => { ausgabe += d; });
  for (let i = 0; i < 100; i += 1) {
    if (await fetch(`http://127.0.0.1:${port}/health`).then((a) => a.ok, () => false)) return;
    await warte(100);
  }
  throw new Error(`Relay startet nicht:\n${ausgabe}`);
}
async function relayStoppen() {
  const ende = new Promise((f) => relay.once("exit", f));
  relay.kill();
  await ende;
}

function geraet(key, name, profil = {}) {
  const hinweise = [];
  const f = new Freunde({ WebSocketKlasse: WS, onHinweis: (h) => hinweise.push(h), onGeloescht: () => { g.geloescht = true; }, antwortFristMs: 3000 });
  const g = { f, hinweise, geloescht: false,
    an: (p = {}) => f.konfigurieren({ an: true, serverUrl: `ws://127.0.0.1:${port}`, nachweis: schluessel.freundeNachweis(key),
      profil: { name, farbe: "#22c55e", zeichen: "", at: 1, ...profil, ...p } }),
    freund: (n) => f.status().freunde.find((x) => x.name === n) };
  offen.push(f);
  g.an();
  return g;
}

/** Status, Sicht, Mitschauen, Post und Vergleich zwischen zwei Freunden. */
async function freundschaft(anna, ben, keys, annaLaptop) {
  const fassade = (g, key, name) => {
    const x = { gemeldet: [], notizen: {}, gesehen: false, gespeichert: null, an: true };
    x.karte = karten.bauen({ woche: { folgen: 3, sekunden: 4000 }, alles: { folgen: 30 }, favoriten: [] });
    x.app = new FreundeApp({ client: g.f, lesen: () => x.gespeichert, schreiben: (d) => { x.gespeichert = JSON.parse(JSON.stringify(d)); },
      umgebung: { schluessel: () => key, notizen: () => x.notizen, gesehen: () => x.gesehen, vergleichen: () => x.an, karte: () => x.karte,
        melden: (text) => x.gemeldet.push(text), geaendert() {} } });
    g.f.aufPost = (e) => x.app.postEmpfangen(e);
    g.f.aufKarte = (e) => x.app.karteEmpfangen(e);
    g.f.seit = () => x.app.seit;
    fassaden.push(x.app);
    g.f.trennen();
    g.f.konfigurieren({ an: false });
    g.f.konfigurieren({ an: true, serverUrl: `ws://127.0.0.1:${port}`, nachweis: schluessel.freundeNachweis(key), pub: post.paar(key).pub, profil: { name, farbe: "#22c55e", zeichen: "", at: Date.now() } });
    return x;
  };
  const a = fassade(anna, keys.anna, "Anna");
  const b = fassade(ben, keys.ben, "Ben");
  await bis(() => anna.freund("Ben")?.online && anna.freund("Ben").pub && ben.freund("Anna")?.online && ben.freund("Anna").pub, "beide mit Schluessel");
  const benId = () => anna.freund("Ben").id;
  const annaId = () => ben.freund("Anna").id;

  await pruefe("Nachricht: kommt an, ist auf dem Relay unlesbar, der Absender sieht sie auch", async () => {
    assert.equal((await a.app.schicken(benId(), "text", { text: "Geheimtreffen um acht" })).ok, true);
    await bis(() => b.app.verlauf(annaId()).length === 1 && a.app.verlauf(benId()).length === 1, "Post");
    assert.deepEqual([b.app.verlauf(annaId())[0].text, a.app.verlauf(benId())[0].eigen, b.app.liste()[0].ungelesen, a.app.liste()[0].ungelesen], ["Geheimtreffen um acht", true, 1, 0]);
    assert.deepEqual(b.gemeldet, ["Anna: Geheimtreffen um acht"]);
    b.app.lesen(annaId());
    assert.equal(b.app.liste()[0].ungelesen, 0);
    await warte(1500);
    assert.equal(fs.readFileSync(DATEI, "utf8").includes("Geheimtreffen"), false);
  });
  await pruefe("Reaktion: Text und Zeichen erst, wenn die Folge gesehen ist", async () => {
    assert.equal((await a.app.schicken(benId(), "reaktion", { key: "bleach", titel: "Bleach", staffel: 1, folge: 9, zeichen: "😢", text: "Er stirbt" })).ok, true);
    const zuletzt = await bis(() => b.app.verlauf(annaId()).find((n) => n.art === "reaktion"), "Reaktion");
    assert.deepEqual([zuletzt.verdeckt, zuletzt.text, zuletzt.zeichen], [true, undefined, undefined]);
    assert.equal(b.gemeldet.at(-1).includes("stirbt"), false);
    b.gesehen = true;
    assert.equal(b.app.verlauf(annaId()).at(-1).text, "Er stirbt");
  });
  await pruefe("Was offline ankam, holt die naechste Verbindung nach - genau einmal", async () => {
    ben.f.trennen();
    await bis(() => !anna.freund("Ben").online, "Ben weg");
    assert.equal((await a.app.schicken(benId(), "empfehlung", { titel: "Death Note", url: "https://aniworld.to/anime/stream/death-note", text: "Pflicht" })).ok, true);
    ben.f.verbinden();
    await bis(() => b.app.verlauf(annaId()).some((n) => n.titel === "Death Note"), "Nachschub");
    ben.f.hello();
    await warte(300);
    assert.equal(b.app.verlauf(annaId()).filter((n) => n.titel === "Death Note").length, 1);
    assert.equal((await a.app.schicken(benId(), "empfehlung", { titel: "X", url: "javascript:alert(1)" })).ok, false);
  });
  await pruefe("Vergleichskarte: kommt verschluesselt, und geht mit dem Schalter wieder weg", async () => {
    await a.app.karteVerteilen();
    await bis(() => b.app.karteVon(annaId()), "Karte");
    a.an = false;
    await a.app.karteVerteilen();
    await bis(() => !b.app.karteVon(annaId()), "Karte weg");
    a.an = true;
  });
  await pruefe("Ein Freund ohne Sicht: kein laufender Titel, keine Zahlen", async () => {
    await a.app.karteVerteilen();
    await bis(() => b.app.karteVon(annaId()), "Karte");
    anna.f.spieltSetzen({ titel: "Naruto", staffel: 1, folge: 1 });
    await bis(() => ben.freund("Anna").spielt, "Naruto");
    assert.equal((await anna.f.sicht(benId(), false)).ok, true);
    await bis(() => !ben.freund("Anna").spielt && anna.freund("Ben").sicht === false, "keine Sicht");
    await a.app.karteVerteilen();
    await bis(() => !b.app.karteVon(annaId()), "Karte weg");
    assert.equal((await ben.f.mitschauen(annaId())).ok, false);
    await anna.f.sicht(benId(), true);
    await bis(() => ben.freund("Anna").spielt, "wieder da");
  });
  await pruefe("Mitschauen: fragen, ablehnen, fragen, annehmen - erst dann gibt es den Raum", async () => {
    const wartet = (g, art) => { const vorher = g.hinweise.length; return () => bis(() => g.hinweise.slice(vorher).find((h) => h.art === art), art); };
    let frage = wartet(anna, "mitschauen");
    let nein = wartet(ben, "mitschauen-nein");
    assert.equal((await ben.f.mitschauen(annaId())).ok, true);
    assert.equal((await frage()).von.name, "Ben");
    await anna.f.mitschauenAntwort(benId(), { ja: false });
    await nein();
    frage = wartet(anna, "mitschauen");
    const ja = wartet(ben, "mitschauen-ja");
    await ben.f.mitschauen(annaId());
    await frage();
    assert.equal((await anna.f.mitschauenAntwort(benId(), { ja: true, raum: "Anna-Ben", titel: "Naruto" })).ok, true);
    const antwort = await ja();
    assert.deepEqual([antwort.raum, antwort.titel], ["Anna-Ben", "Naruto"]);
    assert.equal((await anna.f.mitschauenAntwort(benId(), { ja: true, raum: "Anna-Ben" })).ok, false, "eine Anfrage gilt einmal");
  });
  await pruefe("Stille Leitung: nicht online, aber erreichbar - und die Nachricht kommt an", async () => {
    const empfangen = [];
    const still = new WS(`ws://127.0.0.1:${port}`);
    still.on("message", (d) => empfangen.push(JSON.parse(d)));
    await new Promise((f) => still.once("open", f));
    anna.f.trennen();
    annaLaptop.f.konfigurieren({ an: false });
    still.send(JSON.stringify({ type: "frhello", still: true, nachweis: schluessel.freundeNachweis(keys.anna), seit: 0 }));
    await bis(() => empfangen.some((n) => n.type === "frstate"), "stiller Stand");
    await bis(() => ben.freund("Anna")?.online === false && ben.freund("Anna").erreichbar === true, "erreichbar, nicht online");
    await b.app.schicken(annaId(), "text", { text: "Bist du da?" });
    const eintrag = await bis(() => empfangen.filter((n) => n.type === "frpost").flatMap((n) => n.eintraege).find((e) => post.oeffnen(post.paar(keys.anna), post.paar(keys.ben).pub, e.blob, false)?.text === "Bist du da?"), "Post auf der stillen Leitung");
    assert.ok(eintrag.nr > 0);
    still.close();
    await bis(() => ben.freund("Anna")?.erreichbar !== true, "nicht mehr erreichbar");
    anna.f.konfigurieren({ an: false });
    anna.f.konfigurieren({ an: true, serverUrl: `ws://127.0.0.1:${port}`, nachweis: schluessel.freundeNachweis(keys.anna), pub: post.paar(keys.anna).pub, profil: { name: "Anna", farbe: "#22c55e", zeichen: "", at: Date.now() } });
    annaLaptop.an();
    await bis(() => anna.freund("Ben")?.online && ben.freund("Anna")?.online, "Anna ist wieder da");
  });
  await pruefe("Nicht stoeren und Unsichtbar", async () => {
    await anna.f.statusSetzen("stoeren");
    await bis(() => ben.freund("Anna").stoeren, "stoeren");
    assert.equal((await ben.f.mitschauen(annaId())).ok, false);
    await anna.f.statusSetzen("unsichtbar");
    await bis(() => !ben.freund("Anna").online, "unsichtbar");
    assert.deepEqual([ben.freund("Anna").spielt || null, anna.f.status().ich.status], [null, "unsichtbar"]);
    await anna.f.statusSetzen("");
    await bis(() => ben.freund("Anna").online, "wieder online");
    anna.f.spieltSetzen(null);
  });
  await pruefe("Der Link zeigt den Code - und nur einen echten", async () => {
    const seite = (c) => fetch(`http://127.0.0.1:${port}/freund/${encodeURIComponent(c)}`).then(async (r) => [r.status, await r.text()]);
    const c = anna.f.status().ich.code;
    const [status, html] = await seite(c);
    assert.equal(status, 200);
    assert.equal(html.includes(`elfix://freund/${c}`), true);
    const [schlecht, text] = await seite("<script>alert(1)</script>");
    assert.equal(schlecht >= 400 && !text.includes("<script>alert"), true);
  });
  for (const x of fassaden) x.beenden();
  for (const g of [anna, ben]) { g.f.aufPost = () => {}; g.f.aufKarte = () => {}; }
}

/** PIN, Kinderprofil, Zeitlimit und Sprache: ohne Netz. */
async function regeln() {
  await pruefe("PIN: passt nur die richtige, die Bremse wird laenger", () => {
    const satz = schutz.pinErzeugen("1234");
    assert.deepEqual([schutz.pinPasst(satz, "1234"), schutz.pinPasst(satz, "1235"), schutz.pinPasst(satz, ""), JSON.stringify(satz).includes("1234")], [true, false, false, false]);
    assert.throws(() => schutz.pinErzeugen("12"), /Ziffern/);
    let stand = null;
    for (let i = 0; i < 5; i += 1) stand = schutz.nachFehler(stand, 1000);
    assert.equal(stand.bis, 31000);
    assert.equal(schutz.nachFehler(stand, 1000).bis, 61000);
  });
  await pruefe("Aus dem Kinderprofil kommt niemand ohne die PIN der Eltern", () => {
    const haupt = { id: "haupt", pin: {} };
    const mia = { id: "m" };
    const kind = { id: "k", kind: { fsk: 6 } };
    const alle = [haupt, mia, kind];
    assert.deepEqual([[mia, kind], [haupt, kind], [mia, null], [kind, mia], [kind, null], [mia, haupt]].map(([ziel, von]) => schutz.wechselPin(alle, ziel, von)?.id || ""),
      ["haupt", "haupt", "haupt", "", "", ""]);
    assert.deepEqual([schutz.aenderPin(alle, kind)?.id, schutz.aenderPin(alle, mia)], ["haupt", null]);
  });
  await pruefe("FSK: ohne Angabe bleibt zu", () => {
    assert.deepEqual([0, 6, 12, undefined, null].map((f) => schutz.fskErlaubt({ fsk: 6 }, f)), [true, true, false, false, false]);
    assert.equal(schutz.fskErlaubt(null, 18), true);
    const seite = (fsk, ...genres) => schutz.fskAusSeite({ meta: { fsk }, genres: genres.map((label) => ({ label })) });
    assert.deepEqual([seite(0, "Krimi", "Drama"), seite(0, "Action", "Fantasy"), seite(0, "Zeichentrick", "Horror"), seite(0, "Familie", "Horror"), seite(0, "Animation", "Familie"), seite(0, "Kinderserie"), seite(6, "Action"), seite(null)],
      [null, null, null, null, 0, 0, 6, null]);
  });
  await pruefe("Zeitlimit: Minuten, Uhrzeit, Zugabe und Mitternacht", () => {
    const um = (h, m = 0) => new Date(2026, 11, 30, h, m);
    const limit = { minuten: 120, bis: "20:00" };
    assert.deepEqual([schutz.zeitStand(limit, 3600, um(15)).rest, schutz.zeitStand(limit, 0, um(19, 30)).rest, schutz.zeitStand(limit, 7200, um(15)).frei,
      schutz.zeitStand(limit, 0, um(20)).frei, schutz.zeitStand(limit, 7200, um(15), 30).rest], [60, 30, false, false, 30]);
    const nachts = [{ begonnenAm: new Date(2026, 11, 29, 23, 30).toISOString(), beendetAm: um(0, 10).toISOString(), sekunden: 2400 }, { begonnenAm: um(9).toISOString(), beendetAm: um(10).toISOString(), sekunden: 1500 }];
    assert.equal(schutz.heuteGesehen(nachts, um(12)), 2100);
  });
  await pruefe("Sprache: Profile und Freunde - und Titel bleiben Titel", () => {
    const namen = { profile: ["Elias", "Mia"], freunde: ["Ben", "Lukas"] };
    for (const [satz, aktion, name] of [["Wechsle zu Mia", "wechseln", "mia"], ["Lad Ben ein", "einladen", "ben"], ["lade meinen Freund Lukas zur Watchparty ein", "einladen", "lukas"]]) {
      const wunsch = verstehen(satz, namen);
      assert.deepEqual([wunsch?.aktion, wunsch?.name], [aktion, name], satz);
    }
    for (const satz of ["Öffne Bleach", "nächste Folge", "wechsle zur nächsten Folge", "mach lauter", "spiel Naruto"]) assert.equal(verstehen(satz, namen), null, satz);
  });
}

async function hauptteil() {
  await relayStarten();
  const keys = Object.fromEntries(["anna", "ben", "cem"].map((n) => [n, schluessel.erzeugen()]));
  const anna = geraet(keys.anna, "Anna");
  const ben = geraet(keys.ben, "Ben");
  const code = (g) => g.f.status().ich.code;
  await bis(() => anna.f.status().ich && ben.f.status().ich, "Anmeldung");

  await pruefe("Jedes Profil bekommt einen eigenen Freundescode", () => {
    assert.match(code(anna), /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    assert.notEqual(code(anna), code(ben));
  });
  await pruefe("Falsche, fremde und eigene Codes werden erklaert", async () => {
    assert.match((await anna.f.hinzufuegen("hallo")).text, /kein Freundescode/);
    assert.match((await anna.f.hinzufuegen("ZZZZ-ZZZ0")).text, /gibt es nicht/);
    assert.match((await anna.f.hinzufuegen(code(anna))).text, /eigener Code/);
  });
  await pruefe("Anfrage, Hinweis, Annahme - beide Seiten sehen sich", async () => {
    assert.equal((await anna.f.hinzufuegen(code(ben).toLowerCase().replace("-", " "))).ok, true);
    await bis(() => ben.f.status().anfragen.length === 1 && anna.f.status().gesendet.length === 1, "Anfrage");
    assert.deepEqual([ben.hinweise[0].art, ben.hinweise[0].von.name], ["anfrage", "Anna"]);
    assert.equal((await ben.f.annehmen(ben.f.status().anfragen[0].id)).ok, true);
    await bis(() => anna.freund("Ben")?.online && ben.freund("Anna")?.online, "Freundschaft");
    assert.equal(anna.f.status().gesendet.length, 0);
    assert.equal(anna.hinweise.at(-1).art, "angenommen");
  });
  await pruefe("Was laeuft, sieht nur ein Freund - und nur solange es laeuft", async () => {
    ben.f.spieltSetzen({ titel: "Bleach", staffel: 1, folge: 3, url: "https://geheim.example" });
    await bis(() => anna.freund("Ben").spielt, "Bleach");
    assert.deepEqual(anna.freund("Ben").spielt, { titel: "Bleach", staffel: 1, folge: 3 });
    ben.f.spieltSetzen(null);
    await bis(() => !anna.freund("Ben").spielt, "Ende");
  });

  const annaLaptop = geraet(keys.anna, "Anna");
  await pruefe("Zweites Geraet mit demselben Profil: dieselbe Person, dieselbe Liste", async () => {
    await bis(() => annaLaptop.freund("Ben"), "Liste am Laptop");
    assert.equal(code(annaLaptop), code(anna));
    assert.equal(ben.f.status().freunde.length, 1);
    annaLaptop.f.konfigurieren({ an: false });
    await warte(200);
    assert.equal(ben.freund("Anna").online, true, "ein Geraet geht, das andere ist noch da");
  });
  await pruefe("Ein umbenanntes Profil heisst ueberall neu; ein alter Stand dreht das nicht zurueck", async () => {
    anna.an({ name: "Anni", at: 100 });
    await bis(() => ben.freund("Anni"), "neuer Name");
    annaLaptop.an({ name: "Anna", at: 1 });
    await bis(() => annaLaptop.f.status().ich, "Laptop wieder da");
    await warte(200);
    assert.ok(ben.freund("Anni"));
  });
  await pruefe("Einladung erreicht alle Geraete eines Freundes; Fremde duerfen nicht", async () => {
    assert.equal((await ben.f.einladen(ben.freund("Anni").id, "Filmabend", "Naruto")).ok, true);
    await bis(() => [anna, annaLaptop].every((g) => g.hinweise.some((h) => h.art === "einladung")), "Einladung");
    const e = anna.hinweise.find((h) => h.art === "einladung");
    assert.deepEqual([e.raum, e.titel, e.von.name], ["Filmabend", "Naruto", "Ben"]);
    assert.equal((await ben.f.einladen(ben.freund("Anni").id, "x y!")).ok, false);
  });

  const cem = geraet(keys.cem, "Cem");
  await bis(() => cem.f.status().ich, "Cem");
  await pruefe("Blockiert: keine Freundschaft, kein Hinweis - und er merkt es nicht", async () => {
    await cem.f.hinzufuegen(code(ben));
    await bis(() => ben.f.status().anfragen.length, "Cems Anfrage");
    const id = ben.f.status().anfragen[0].id;
    assert.equal((await ben.f.blockieren(id)).ok, true);
    const vorher = ben.hinweise.length;
    const antwort = await cem.f.hinzufuegen(code(ben));
    assert.deepEqual([antwort.ok, antwort.text], [true, "Anfrage an Ben gesendet"]);
    await bis(() => cem.f.status().gesendet.length === 1, "Cem sieht seine Anfrage");
    await warte(150);
    assert.deepEqual([ben.hinweise.length, ben.f.status().anfragen.length, ben.f.status().blockiert.length], [vorher, 0, 1]);
    assert.equal((await cem.f.einladen(ben.f.status().ich.id, "Filmabend")).ok, false);
  });
  await pruefe("Neuer Code: der alte ist tot, Freunde bleiben", async () => {
    const alt = code(ben);
    await ben.f.neuerCode();
    await bis(() => code(ben) !== alt, "neuer Code");
    assert.match((await cem.f.hinzufuegen(alt)).text, /gibt es nicht/);
    assert.equal(ben.f.status().freunde.length, 1);
  });
  await pruefe("Tippfehler, der eigene Code und Bekannte zaehlen nicht als Raten", async () => {
    const dora = geraet(schluessel.erzeugen(), "Dora");
    await bis(() => dora.f.status().ich, "Dora");
    for (let i = 0; i < 40; i += 1) assert.match((await dora.f.auftrag("fradd", { code: "abc" })).text, /kein Freundescode/);
    for (let i = 0; i < 40; i += 1) assert.match((await dora.f.hinzufuegen(code(dora))).text, /eigener/);
    // Klein, ohne Strich, mit Leerzeichen, als Link: immer derselbe Mensch.
    const c = code(ben);
    for (const wie of [c.toLowerCase(), c.replace("-", ""), c.replace("-", "").toLowerCase(), ` ${c.replace("-", " ")} `, c.replace("-", "–"), `https://relay.example/freund/${c.toLowerCase()}`, `elfix://freund/${c}/`]) {
      assert.equal((await dora.f.hinzufuegen(wie)).ok, true, wie);
    }
    assert.equal(ben.f.status().anfragen.length, 1);
    await dora.f.entfernen(dora.f.status().gesendet[0].id);
  });
  await pruefe("Codes durchprobieren wird gebremst", async () => {
    let letzte;
    for (let i = 0; i < 31; i += 1) letzte = await cem.f.hinzufuegen("ZZZZ-ZZZ0");
    assert.match(letzte.text, /^Zu viele Versuche\. Bitte warte noch (9|10) Minuten\.$/);
  });
  await pruefe("Kaputte Nachrichten werfen das Relay nicht um", async () => {
    const ws = new WS(`ws://127.0.0.1:${port}`);
    await new Promise((f) => ws.once("open", f));
    for (const m of [{ type: "fradd" }, { type: "frhello" }, { type: "frhello", nachweis: "x", profil: 3 }, { type: "fr__proto__" }, { type: "frspielt", spielt: [] },
      { type: "frhello", nachweis: crypto.randomBytes(32).toString("base64url"), profil: { name: { a: 1 }, farbe: "url(x)" } },
      { type: "frweg", id: { a: 1 } }, { type: "freinladen", id: null, raum: {} }, { type: "constructor" }]) ws.send(JSON.stringify(m));
    await warte(300);
    assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).ok, true);
    ws.close();
  });

  await pruefe("Auf der Platte: kein Nachweis, kein Schluessel, nichts Geschautes", async () => {
    ben.f.spieltSetzen({ titel: "Streng geheimer Film" });
    await warte(1500);
    const roh = fs.readFileSync(DATEI, "utf8");
    assert.equal(JSON.parse(roh).freunde.length >= 3, true);
    for (const geheim of [schluessel.freundeNachweis(keys.anna), schluessel.normalisieren(keys.anna), "Streng geheimer Film"]) assert.equal(roh.includes(geheim), false);
  });
  await pruefe("Relay-Neustart: alle sind von selbst wieder da, mit derselben Liste", async () => {
    await relayStoppen();
    await bis(() => !ben.f.status().verbunden, "Abriss");
    assert.deepEqual([ben.f.status().freunde.length, ben.freund("Anni").online], [1, false]);
    assert.equal((await ben.f.neuerCode()).ok, false);
    await relayStarten();
    await bis(() => ben.f.status().verbunden && ben.freund("Anni")?.online && anna.freund("Ben")?.spielt, "Wiederkehr", 20000);
  });
  await pruefe("Zerstoerte Ablage: der Tagesstand kommt zurueck, das Original bleibt liegen", async () => {
    await relayStoppen();
    fs.copyFileSync(DATEI, `${DATEI}.sicherung`);
    fs.writeFileSync(DATEI, fs.readFileSync(DATEI, "utf8").slice(0, 200));
    await relayStarten();
    await bis(() => anna.freund("Ben")?.online, "Freunde aus der Sicherung", 20000);
    assert.equal(fs.readdirSync(ABLAGE).some((n) => n.includes(".defekt-")), true);
  });
  await freundschaft(anna, ben, keys, annaLaptop);

  await pruefe("Loeschen: weg bei den Freunden und auf dem zweiten Geraet abgeschaltet", async () => {
    await bis(() => annaLaptop.f.status().verbunden, "Laptop", 20000);
    assert.equal((await anna.f.loeschen()).ok, true);
    await bis(() => anna.geloescht && annaLaptop.geloescht && ben.f.status().freunde.length === 0, "Loeschung");
    annaLaptop.f.hello = () => { throw new Error("darf sich nicht neu anmelden"); };
    await warte(200);
  });

  // --- Profile ueber zwei Rechner, mit dem echten Geraeteabgleich --------------
  const hauptKey = schluessel.erzeugen();
  const rechner = (name) => {
    const ordner = path.join(TMP, name);
    fs.mkdirSync(ordner);
    const p = new profile.Profilablage(ordner, { log() {} });
    const h = new Geraeteabgleich({ WebSocketKlasse: WS, onWatchparty: (liste) => {
      const { geaendert } = p.uebernehmen(liste);
      h.eigeneWatchparty = p.liste;
      setTimeout(() => h.watchpartySetzen(p.liste), 0);
      if (geaendert) r.uebernommen += 1;
      return false;
    } });
    const r = { p, h, ordner, uebernommen: 0,
      an() {
        h.konfigurieren({ enabled: true, serverUrl: `ws://127.0.0.1:${port}`, schluessel: profile.haushaltSchluessel(hauptKey),
          geraetId: crypto.randomUUID(), geraetName: name, geraetTyp: "pc", geraetGeheimnis: crypto.randomBytes(32).toString("base64url") });
        h.watchpartySetzen(p.liste);
      },
      schicken() { h.watchpartySetzen(p.liste); } };
    offen.push(h);
    return r;
  };
  const pc = rechner("pc");
  const laptop = rechner("laptop");
  pc.p.hauptBenennen("Elias-PC");
  const mia = pc.p.anlegen({ name: "Mia" });
  pc.an();
  laptop.an();
  await pruefe("Ein Profil vom PC steht auf dem Laptop - mit demselben Schluessel", async () => {
    await bis(() => laptop.p.eintrag(mia.id), "Mia am Laptop");
    assert.equal(laptop.p.eintrag(mia.id).key, mia.key);
    assert.equal(schluessel.freundeNachweis(laptop.p.eintrag(mia.id).key), schluessel.freundeNachweis(mia.key));
  });
  await pruefe("Gleichzeitig hier umbenannt und dort eines angelegt: beides bleibt", async () => {
    pc.p.aendern(mia.id, { name: "Mia M." });
    const tom = laptop.p.anlegen({ name: "Tom" });
    pc.schicken(); laptop.schicken();
    await bis(() => pc.p.eintrag(tom.id) && laptop.p.eintrag(mia.id).name === "Mia M.", "beides");
    await bis(() => JSON.stringify(pc.p.liste) === JSON.stringify(laptop.p.liste), "gleicher Stand");
    const [a, b] = [pc.uebernommen, laptop.uebernommen];
    await warte(800);
    assert.deepEqual([pc.uebernommen, laptop.uebernommen], [a, b], "kein Kreis");
  });
  await pruefe("Beide aendern in derselben Millisekunde: keiner verliert etwas", async () => {
    const fest = Date.now() + 2000;
    const eins = pc.p.anlegen({ name: "Eins" });
    const zwei = laptop.p.anlegen({ name: "Zwei" });
    for (const r of [pc, laptop]) { r.h.jetzt = () => fest; r.schicken(); delete r.h.jetzt; }
    await bis(() => pc.p.eintrag(zwei.id) && laptop.p.eintrag(eins.id), "beide Profile");
  });
  await pruefe("Freunde im Hauptprofil: die Identitaet zieht aufs andere Geraet mit", async () => {
    pc.p.aendern("haupt", { freunde: true });
    pc.schicken();
    await bis(() => laptop.p.freundeNachweis(), "Nachweis am Laptop");
    assert.equal(laptop.p.freundeNachweis(), pc.p.freundeNachweis());
  });
  await pruefe("Geloescht ist auf beiden geloescht und kommt nicht wieder", async () => {
    pc.p.loeschen(mia.id);
    pc.schicken();
    await bis(() => !laptop.p.eintrag(mia.id), "Loeschung");
    laptop.schicken();
    await warte(400);
    assert.equal(pc.p.eintrag(mia.id), null);
  });
  await pruefe("Das Relay kennt weder Profilnamen noch Profilschluessel", async () => {
    await warte(1500);
    const roh = fs.readFileSync(DATEI, "utf8");
    // Die Namen in Anfuehrungszeichen: drei Buchstaben stehen im Verschluesselten auch zufaellig.
    for (const geheim of ["\"Mia\"", "\"Tom\"", mia.key, schluessel.normalisieren(hauptKey)]) assert.equal(roh.includes(geheim), false, geheim);
  });
}

async function ablagen() {
  const ordner = path.join(TMP, "ablage");
  fs.mkdirSync(ordner);
  const neu = (jetzt) => new profile.Profilablage(ordner, { log() {}, ...(jetzt ? { jetzt: () => jetzt } : {}) });
  await pruefe("Hauptprofil liegt, wo immer alles lag; weitere je in einem eigenen Ordner", () => {
    const p = neu();
    assert.deepEqual([p.istHaupt(), p.ordner()], [true, ordner]);
    const kind = p.anlegen({ name: " Kind\u202e " });
    assert.equal(kind.name, "Kind");
    assert.throws(() => p.anlegen({ name: "kind" }), /gibt es schon/);
    assert.throws(() => p.anlegen({ name: "  " }), /Namen/);
    assert.throws(() => p.loeschen("haupt"), /Hauptprofil/);
    p.waehlen(kind.id);
    assert.equal(p.istHaupt(), true, "erst nach dem Neustart");
    const danach = neu();
    assert.deepEqual([danach.aktives().name, danach.ordner()], ["Kind", path.join(ordner, "profile", kind.id)]);
    assert.throws(() => danach.loeschen(kind.id), /Wechsle/);
  });
  await pruefe("Kaputte Profilliste: Profile samt Schluessel kommen aus ihren Ordnern", () => {
    const [vorher] = neu().liste.profile;
    fs.writeFileSync(path.join(ordner, "profile.json"), "{ kaputt");
    const p = neu();
    assert.deepEqual(p.liste.profile, [vorher]);
    assert.equal(p.istHaupt(), true);
    p.schreiben();
  });
  await pruefe("Geloeschte Ordner bleiben 30 Tage, fremde Ordner ruehrt niemand an", () => {
    const p = neu();
    const [kind] = p.liste.profile;
    const sammlung = path.join(ordner, "profile");
    fs.writeFileSync(path.join(sammlung, kind.id, "favorites.json"), "[1]");
    fs.mkdirSync(path.join(sammlung, "0123456789ab"));
    p.loeschen(kind.id);
    const papier = fs.readdirSync(sammlung).find((n) => n.startsWith("geloescht-"));
    assert.equal(fs.readFileSync(path.join(sammlung, papier, "favorites.json"), "utf8"), "[1]");
    neu(Date.now() + 29 * 86400000).aufraeumen();
    assert.equal(fs.existsSync(path.join(sammlung, papier)), true);
    neu(Date.now() + 31 * 86400000).aufraeumen();
    assert.deepEqual(fs.readdirSync(sammlung), ["0123456789ab"]);
  });
  await pruefe("Einstellungen: Rechner gemeinsam, Profil eigen, nichts laeuft ueber", () => {
    const haupt = { geraete: { key: "HAUPT0123456789ABCDEFGHJKMNPQRST", enabled: true }, playback: { ton: 1 }, appearance: { themeMode: "dark" },
      wrapped: { gesehenJahr: 2026 }, watchparty: { enabled: true, serverUrl: "ws://x", rooms: ["Haupt"], deviceId: "a", deviceSecret: "s", deviceName: "PC" } };
    haupt.geraete.key = schluessel.normalisieren(schluessel.erzeugen());
    const kind = { name: "Kind", key: schluessel.normalisieren(schluessel.erzeugen()) };
    const w = profile.einstellungenMischen(haupt, null, kind);
    assert.deepEqual([w.geraete.key, w.watchparty.rooms, w.watchparty.deviceId, w.watchparty.deviceName, w.watchparty.serverUrl, w.appearance.themeMode, w.wrapped.gesehenJahr],
      [kind.key, [], undefined, "Kind", "ws://x", "dark", 0]);
    w.playback = { ton: 2 };
    w.appearance = { themeMode: "light" };
    w.watchparty = { ...w.watchparty, rooms: ["Kinder"], deviceId: "b" };
    const { gemeinsam, eigen } = profile.einstellungenTrennen(w, haupt);
    assert.deepEqual([gemeinsam.geraete, gemeinsam.watchparty, gemeinsam.appearance, gemeinsam.playback], [haupt.geraete, haupt.watchparty, haupt.appearance, { ton: 2 }]);
    assert.equal(JSON.stringify(eigen).includes(kind.key), false);
    const nochmal = profile.einstellungenMischen(gemeinsam, eigen, kind);
    assert.deepEqual([nochmal.watchparty.rooms, nochmal.appearance.themeMode, nochmal.geraete.key], [["Kinder"], "light", kind.key]);
    assert.deepEqual(profile.einstellungenMischen({ ...haupt, geraete: { key: "", enabled: false } }, eigen, kind).geraete, { key: "", enabled: false });
  });
  await pruefe("Relay-Ablage: ganz oder gar nicht, einmal am Tag eine Sicherung", () => {
    const datei = path.join(TMP, "z.json");
    assert.equal(zustandDateiLesen(datei), null);
    zustandDateiSchreiben(datei, "{\"a\":1}");
    zustandDateiSchreiben(datei, "{\"a\":2}");
    zustandDateiSchreiben(datei, "{\"a\":3}");
    assert.deepEqual([zustandDateiLesen(datei).a, JSON.parse(fs.readFileSync(`${datei}.sicherung`, "utf8")).a], [3, 1]);
    assert.equal(fs.existsSync(`${datei}.neu`), false);
  });
}

const uhr = setTimeout(() => { console.error("FAIL  Zeit abgelaufen"); relay?.kill(); process.exit(2); }, 120000);
/** "Bei deinen Freunden": je Freund das Neueste, nicht sein ganzer Verlauf. */
async function neuestes() {
  await pruefe("Neuigkeiten: von jedem Freund nur eine, die juengste zuerst", async () => {
    const x = Object.create(FreundeApp.prototype);
    x.karten = new Map(Object.entries({ jakob: [["Loki", 1], ["Hell's Paradise", 9], ["Avatar", 5]], mia: [["Dark", 12], ["Loki", 2]], neu: [], fremd: [["X", 99]] })
      .map(([id, a]) => [id, { karte: { aktivitaeten: a.map(([titel, at]) => ({ art: "fertig", titel, at })) } }]));
    x.freund = (id) => (id === "fremd" ? undefined : { id, name: id, farbe: "", zeichen: "" });
    x.name = (f) => f.name;
    assert.deepEqual(x.aktivitaeten().map((a) => [a.name, a.titel]), [["mia", "Dark"], ["jakob", "Hell's Paradise"]]);
  });
}

ablagen().then(neuestes).then(regeln).then(hauptteil).then(() => { console.log(`\n${anzahl}/${anzahl} bestanden`); }, (fehler) => {
  console.error("FAIL ", fehler);
  process.exitCode = 1;
}).finally(async () => {
  clearTimeout(uhr);
  for (const f of offen) f.trennen();
  if (relay && relay.exitCode === null) await relayStoppen();
  fs.rmSync(TMP, { recursive: true, force: true });
  setTimeout(() => process.exit(process.exitCode || 0), 100);
});
