"use strict";

/*
 * AnimeJaNai in der Runde: kein Warten vor dem gemeinsamen Start.
 *
 * Gemeldet am 9.12.2026: "Watchparty konnte nicht vorbereitet werden - Elias
 * gescheitert, Video nicht rechtzeitig bereit". Das Relay gibt fuer einen
 * gemeinsamen Start 5 s; der Player wartete in der Runde aber ohne Quelle auf
 * den Hochrechner, bei 4K laenger. Jetzt: ohne vorgerechnete Folge sofort das
 * Original mit Anime4K, und die naechste Folge wird vorgerechnet.
 *
 * (Aufbau wie in ladepulstest.js.)
 *
 * Urspruenglicher Kopf von ladepulstest.js:
 *
 * Gemeldet am 9.12.2026: in einer Runde mit AnimeJaNai "laggt es, Bilder
 * werden geskippt und manchmal auf 0 Sekunden zurueckgesetzt". Im Protokoll
 * stand dazu ein Abgleich der ganzen Runde auf 0,00 direkt nach einer Pause
 * bei 8,32 s.
 *
 * Die Ursache: in einer Runde wartet der Player vor dem Start einige Sekunden
 * auf den Hochrechner - ohne Quelle, also `currentTime` 0 und angehalten. Der
 * Live-Puls ging trotzdem jede Sekunde hinaus, als "pausiert bei 0". War dieses
 * Geraet Host, nahm das Relay den Puls als Stand der Runde: laufende Geraete
 * wurden auf 0 nachgehalten, eine frische Pause auf 0 ausgerichtet. Dasselbe
 * bei jedem Neuladen der Quelle mitten in der Folge.
 *
 * Der Puls selbst muss trotzdem hinaus: er ist beim Relay der Herzschlag
 * ("here"). Blieb er beim Laden ganz aus, galt der Host als weg und die Rolle
 * wanderte weiter (watchparty-recovery-electrontest im Release-Build 2.1.2).
 * Er nennt beim Laden deshalb die Stelle, an der der Player gleich steht.
 *
 * Geprueft wird am echten Skript des Players (renderer/spieler.js) gegen ein
 * nachgebautes <video>. Die Gegenproben gehoeren dazu: ein Player, der steht,
 * meldet wie immer - und eine echte 0 am Anfang der Folge bleibt eine Auskunft.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { performance } = require("node:perf_hooks");

const WURZEL = path.join(__dirname, "..");
const SPIELER = fs.readFileSync(path.join(WURZEL, "src/renderer/spieler.js"), "utf8");

const pruefungen = [];
function pruefe(name, bedingung, detail) {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
}

function videoBauen() {
  const horcher = {};
  const textTracks = [];
  textTracks.addEventListener = () => {};
  let quelle = "";
  const video = {
    quellenwechsel: 0,
    paused: true, ended: false, seeking: false, readyState: 4,
    duration: 1464, currentTime: 0, volume: 1, muted: false,
    playbackRate: 1, defaultPlaybackRate: 1,
    buffered: { length: 0 }, textTracks,
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(name, fn) { (horcher[name] ||= []).push(fn); },
    removeEventListener(name, fn) { horcher[name] = (horcher[name] || []).filter((f) => f !== fn); },
    dispatchEvent(ereignis) { for (const fn of [...(horcher[ereignis.type] || [])]) fn(ereignis); },
    play() { this.paused = false; this.dispatchEvent({ type: "play" }); return Promise.resolve(); },
    pause() {
      const lief = !this.paused;
      this.paused = true;
      if (lief) this.dispatchEvent({ type: "pause" });
    },
    load() {}, canPlayType() { return ""; },
    setAttribute() {}, getAttribute() { return ""; }, removeAttribute() {},
    append() {}, appendChild() {}, replaceChildren() {}
  };
  Object.defineProperty(video, "src", {get: () => quelle, set: value => {quelle = value;video.quellenwechsel++;}});
  Object.defineProperty(video, "currentSrc", {get: () => quelle});
  return video;
}

function spielerKontext(bild) {
  const elemente = new Map();
  const takte = [];
  const staende = [];
  const aktionen = [];
  const intervalle = [];
  const quellenAnfragen = [];
  const offeneAntworten = [];
  const vorrechnen = [];
  function element(id) {
    if (id === "bild") return bild;
    if (elemente.has(id)) return elemente.get(id);
    const attribute = new Map();
    const el = {
      hidden: true, value: "", children: [], disabled: false, title: "",
      style: { setProperty() {}, removeProperty() {} },
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
      appendChild(kind) { this.children.push(kind); return kind; },
      append(...kinder) { this.children.push(...kinder); },
      replaceChildren(...kinder) { this.children = kinder; },
      querySelector() { return null; }, querySelectorAll() { return []; },
      getBoundingClientRect() { return { left: 0, width: 0 }; },
      setAttribute(name, wert) { attribute.set(name, String(wert)); },
      getAttribute(name) { return attribute.get(name) ?? null; },
      removeAttribute(name) { attribute.delete(name); },
      focus() {}, requestLayout() {}
    };
    Object.defineProperty(el, "textContent", {
      get() { return this.text || ""; },
      set(wert) { this.text = wert; this.children = []; }
    });
    elemente.set(id, el);
    return el;
  }
  const bruecke = new Proxy(
    {
      takt: (wert) => takte.push(wert),
      stand: (wert) => staende.push(wert),
      aktion: (...werte) => aktionen.push(werte),
      hochrechnerVorrat: async () => ({ bereit: false }),
      hochrechnerQuelle: (...werte) => { quellenAnfragen.push(werte); return new Promise((fertig) => offeneAntworten.push(fertig)); },
      hochrechnerVorrechnen: async (...werte) => { vorrechnen.push(werte); return { ok: true }; },
      syncBereit: () => {}, folgen: async () => null, wechseln: async () => ({ ok: true })
    },
    { get: (objekt, key) => objekt[key] || (() => {}) }
  );
  const still = { log() {}, warn() {}, error() {}, info() {} };
  const vorschau = { erstellen: () => ({ quelle() {}, zeigen: async () => ({}), verbergen() {}, zerstoeren() {} }) };
  const c = vm.createContext({
    window: {
      elfixSpieler: bruecke,
      ElfixSpielerVorschau: vorschau,
      ElfixUntertitelwahl: require("../src/untertitelwahl"),
      ElfixSkipsegmente: require("../src/skipsegmente"),
      addEventListener() {}
    },
    navigator: {}, console: still, Date, Event, Promise, performance,
    document: { getElementById: element, createElement: () => element(Symbol()), addEventListener() {} },
    setTimeout, clearTimeout,
    setInterval: (fn) => { intervalle.push(fn); return intervalle.length; },
    clearInterval() {}
  });
  vm.runInContext(SPIELER, c);
  // Alle Intervalle einmal laufen lassen; eines davon ist der Live-Puls.
  const takt = () => {
    for (const fn of intervalle) {
      try { fn(); } catch (_) { /* fremde Intervalle brauchen hier nichts */ }
    }
  };
  return { c, takte, staende, aktionen, takt, quellenAnfragen, vorrechnen, offeneAntworten };
}


const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const ajnAuftrag = `{ id: 3, adresse: "https://example.invalid/v.mp4", typ: "datei", startzeit: 0,
  videoUpscaling: true, videoUpscalingMethod: "animejanai", videoUpscalingMethodWahl: "auto", videoUpscalingResolution: "auto" }`;

(async () => {
  // Seit 10.12.2026: der Start wartet auf AnimeJaNai, allein wie in der Runde -
  // kein Anime4K vorweg ("Anfang der Folge braucht kein Anime4K").
  for (const [runde, name] of [[true, "Runde"], [false, "allein"]]) {
    const bild = videoBauen();
    const { c, quellenAnfragen, offeneAntworten } = spielerKontext(bild);
    vm.runInContext(`inRunde = ${runde}; auftrag = ${ajnAuftrag};`, c);
    const start = vm.runInContext("quelleStarten()", c);
    await schlaf(20);
    pruefe(`${name}: der Hochrechner wird direkt ab der Startstelle gefragt`,
      quellenAnfragen.length === 1 && quellenAnfragen[0][1].ab === 0, JSON.stringify(quellenAnfragen));
    pruefe(`${name}: Originaldecoder läuft während der KI-Vorbereitung einmal an`,
      bild.src === "https://example.invalid/v.mp4" && bild.quellenwechsel === 1, String(bild.src));
    offeneAntworten[0]({ ok: false, grund: "test" });
    await start;
    pruefe(`${name}: KI-Fehler behält denselben Originaldecoder ohne Neuladen`,
      bild.src === "https://example.invalid/v.mp4" && bild.quellenwechsel === 1, String(bild.src));
  }
  {
    const bild = videoBauen();
    const { c, offeneAntworten } = spielerKontext(bild);
    vm.runInContext(`inRunde = false; auftrag = ${ajnAuftrag};`, c);
    const start = vm.runInContext("quelleStarten()", c);
    await schlaf(0);
    pruefe("Der Start zeigt den Namen des ladenden Verfahrens",
      vm.runInContext('upscalingHinweis.textContent === "AnimeJaNai wird vorbereitet · seit 0:00" && !upscalingHinweis.hidden', c));
    vm.runInContext('upscalingAnwenden(false, "animejanai", "auto")', c);
    pruefe("Ausschalten beendet die Warteuhr", vm.runInContext("hochrechnerUhr.hidden && warteTimer === null", c));
    pruefe("Aus waehrend AnimeJaNai laedt: das Original startet sofort",
      bild.src === "https://example.invalid/v.mp4");
    offeneAntworten[0]({ ok: true, adresse: "https://example.invalid/alt.m3u8" });
    await start;
    pruefe("Eine spaete Upscaling-Antwort macht Aus nicht rueckgaengig",
      vm.runInContext("!hochrechnerStrom && !auftrag.videoUpscaling", c));
    pruefe("Die Zeitleiste zeigt nur den tatsaechlich fertig gerechneten Abschnitt",
      vm.runInContext(`hochrechnerFortschrittZeigen({von: 400, bis: 420});
        hochrechnerFortschrittFeld.textContent === "Hochgerechnet 6:40–7:00" && !hochrechnerFortschrittFeld.hidden`, c));
    pruefe("Ohne Hochrechner-Sitzung verschwindet der Fortschritt",
      vm.runInContext("hochrechnerFortschrittZeigen(null); hochrechnerFortschrittFeld.hidden", c));
  }
  {
    const bild = videoBauen();
    const { c } = spielerKontext(bild);
    bild.currentTime = 33;
    bild.src = "https://example.invalid/v.mp4";
    vm.runInContext(`inRunde = true; standBereit = true; auftrag = ${ajnAuftrag};
      hochrechnerStrom = hochrechnerSoll = true; hochrechnerStromMethode = "animejanai";
      hochrechnerAntwort = { ok: true, originalAdresse: "http://127.0.0.1:47820/quelle/test.m3u8" };
      hlsStarten = url => { bild.src = url; };
      upscalingAnwenden(false, "animejanai", "auto");`, c);
    pruefe("Runde: Aus behält Originaladresse und Stelle ohne Zugriff auf einen Sitzungspuffer",
      bild.src === "https://example.invalid/v.mp4" && bild.currentTime === 33 && bild.quellenwechsel === 1);
    vm.runInContext(`starten({ ...auftrag, id: 4, adresse: "https://example.invalid/neu.mp4" })`, c);
    pruefe("Keine Übernahme des lokalen Originals in die nächste Folge", bild.src === "https://example.invalid/neu.mp4");
  }
  {
    // 11.12.2026: "ich will jederzeit wechseln, die anderen muessen dann halt
    // warten". Mitten in der Runde AnimeJaNai aus: die Runde haelt an der
    // Stelle an, dieselbe Stelle laedt neu, und der Auftrag merkt sich, dass
    // danach um den gemeinsamen Start gebeten wird.
    const bild = videoBauen();
    bild.currentTime = 333.1;
    bild.src = "https://example.invalid/v.mp4";
    const { c, aktionen } = spielerKontext(bild);
    vm.runInContext(`inRunde = true; standBereit = true; auftrag = ${ajnAuftrag};
      hochrechnerStrom = true; hochrechnerSoll = true; hochrechnerStromMethode = "animejanai";`, c);
    bild.paused = false;
    vm.runInContext('upscalingAnwenden(false, "animejanai", "auto")', c);
    pruefe("Runde: Upscaling aus hält weder Original noch Raum an",
      !bild.paused && aktionen.length === 0, JSON.stringify(aktionen));
    pruefe("Runde: Originalquelle und aktuelle Stelle bleiben ohne Neuladen erhalten",
      bild.src === "https://example.invalid/v.mp4" && bild.currentTime === 333.1 && bild.quellenwechsel === 1
      && vm.runInContext("!auftrag.rundenWechsel && !auftrag.videoUpscaling", c), String(bild.src));
    pruefe("Runde: kein Hinweis \"ab nächster Folge\" mehr",
      vm.runInContext('!upscalingHinweis.textContent.includes("nächster Folge")', c), vm.runInContext("upscalingHinweis.textContent", c));
  }
  {
    const bild = videoBauen();
    bild.duration = 1400;
    bild.currentTime = 1300;
    const { c, vorrechnen } = spielerKontext(bild);
    vm.runInContext(`inRunde = true; auftrag = ${ajnAuftrag}; hochrechnerStrom = false;
      naechste = { url: "https://example.invalid/folge-2", beschriftung: "Folge 2" };`, c);
    vm.runInContext("vorratPruefen()", c);
    pruefe("4. In der Runde wird die naechste gewählte KI-Ausgabe schon während der Vorbereitung vorgerechnet", vorrechnen.length === 1,
      JSON.stringify(vorrechnen));
  }
  {
    const bild = videoBauen();
    bild.duration = 1400;
    bild.currentTime = 300;
    const { c, vorrechnen } = spielerKontext(bild);
    vm.runInContext(`auftrag = ${ajnAuftrag}; auftrag.videoUpscalingMethodWahl = "auto";
      hochrechnerStrom = true; naechste = { url: "https://example.invalid/folge-2" };
      bruecke.hochrechnerFortschritt = async () => ({ fertig: false });`, c);
    await vm.runInContext("hochrechnerFortschrittLesen()", c);
    bild.currentTime = 1350;
    vm.runInContext("vorratPruefen()", c);
    bild.currentTime = 300;
    pruefe("Auto wartet auf den freien Encoder", vorrechnen.length === 0);
    vm.runInContext("bruecke.hochrechnerFortschritt = async () => ({ fertig: true })", c);
    await vm.runInContext("hochrechnerFortschrittLesen()", c);
    await vm.runInContext("hochrechnerFortschrittLesen()", c);
    pruefe("Auto rechnet die nächste Folge früh und genau einmal vor", vorrechnen.length === 1);
  }
  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
