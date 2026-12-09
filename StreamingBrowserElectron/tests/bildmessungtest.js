"use strict";

/*
 * Bildmessung im Player: gezeigte und verworfene Bilder, Vorrat.
 *
 * Gefragt am 9.12.2026: "laesst AnimeJaNai jetzt keine Frames mehr aus?" -
 * ELFIX mass das bis dahin nicht. Der Player schreibt jetzt alle 10 s eine
 * Zeile, sobald Bilder fehlen, sonst einmal je Minute.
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
  return {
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
}

function spielerKontext(bild, leinwand = null) {
  const elemente = new Map();
  const takte = [];
  const staende = [];
  const aktionen = [];
  const hinweise = [];
  const intervalle = [];
  function element(id) {
    if (id === "bild") return bild;
    if (elemente.has(id)) return elemente.get(id);
    const attribute = new Map();
    const el = {
      hidden: true, value: "", children: [], disabled: false, title: "",
      style: { setProperty() {} },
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
      hinweis: (text) => hinweise.push(text),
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
      ElfixSpielerFsr: leinwand ? { erstellen: (optionen) => ({
        setzeAktiv() {}, zerstoeren() {},
        bildzaehler: () => optionen.verfahren === "linien" ? leinwand : { gezeichnet: 0, ausgelassen: 0, aktiv: false }
      }) } : undefined,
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
  return { c, takte, staende, aktionen, hinweise, takt };
}


function mitQualitaet(bild, werte) {
  bild.getVideoPlaybackQuality = () => ({ totalVideoFrames: werte.gezeigt, droppedVideoFrames: werte.verworfen });
  bild.buffered = { length: 1, start: () => 0, end: () => werte.bis };
  bild.currentSrc = werte.quelle || "blob:eins";
}

{
  const bild = videoBauen();
  bild.paused = false;
  bild.currentTime = 100;
  const werte = { gezeigt: 2400, verworfen: 3, bis: 280 };
  mitQualitaet(bild, werte);
  const { c } = spielerKontext(bild);
  vm.runInContext(`auftrag = { id: 1, startzeit: 0, adresse: "x" };`, c);
  const t0 = 1_000_000;
  pruefe("1. Die erste Messung einer Quelle setzt nur den Anfang", vm.runInContext(`bildMessen(${t0})`, c) === null);
  werte.gezeigt = 2640; werte.verworfen = 3;
  pruefe("2. Ohne verworfene Bilder keine Zeile vor Ablauf der Minute", vm.runInContext(`bildMessen(${t0 + 10000})`, c) === null);
  werte.gezeigt = 2880; werte.verworfen = 15;
  const zeile = vm.runInContext(`bildMessen(${t0 + 20000})`, c);
  pruefe("3. Fehlen Bilder, kommt sofort eine Zeile mit Zahlen und Vorrat",
    /^Bilder 480 gezeigt, 12 verworfen in 20 s \| Vorrat 180 s \| /.test(String(zeile)), String(zeile));
  werte.gezeigt = 4320;
  const minute = vm.runInContext(`bildMessen(${t0 + 80000})`, c);
  pruefe("4. Sonst einmal je Minute, ab der letzten Zeile gezaehlt",
    /^Bilder 1440 gezeigt, 0 verworfen in 60 s/.test(String(minute)), String(minute));
  werte.quelle = "blob:zwei"; werte.gezeigt = 10; werte.verworfen = 0;
  pruefe("5. Eine neue Quelle faengt neu an zu zaehlen", vm.runInContext(`bildMessen(${t0 + 90000})`, c) === null);
  bild.paused = true;
  pruefe("6. Im Stillstand wird nicht gemessen", vm.runInContext(`bildMessen(${t0 + 200000})`, c) === null);
}

/* --- Rueckspruenge ohne Eingabe kommen ins Protokoll ------------------------ */
{
  const bild = videoBauen();
  bild.paused = false;
  const { c, hinweise } = spielerKontext(bild);
  vm.runInContext(`auftrag = { id: 1, startzeit: 0, adresse: "x", typ: "hls" };`, c);
  bild.currentTime = 1652.4;
  bild.dispatchEvent({ type: "timeupdate" });
  bild.currentTime = 1610;
  bild.dispatchEvent({ type: "seeking" });
  pruefe("7. Ein Ruecksprung ohne Eingabe steht im Protokoll, mit Phase",
    hinweise.length === 1 && /Ruecksprung ohne Eingabe: 1652\.4 -> 1610\.0 s \| ohne Uebergang \| hls/.test(hinweise[0]),
    JSON.stringify(hinweise));
  vm.runInContext("letzteEingabe.zeit = Date.now()", c);
  bild.currentTime = 1600;
  bild.dispatchEvent({ type: "timeupdate" });
  bild.currentTime = 1500;
  bild.dispatchEvent({ type: "seeking" });
  pruefe("8. Ein Ruecksprung kurz nach einer Eingabe (Regler, Taste) nicht", hinweise.length === 1, JSON.stringify(hinweise));
  vm.runInContext("letzteEingabe.zeit = 0", c);
  bild.paused = true;
  bild.currentTime = 1400;
  bild.dispatchEvent({ type: "seeking" });
  pruefe("9. Pausiertes Spulen erzeugt keinen Ruecksprung-Alarm", hinweise.length === 1, JSON.stringify(hinweise));
}

// Die sichtbare Linien-Leinwand kann Bilder auslassen, obwohl der Decoder
// keines verworfen hat. Genau dieser Fall muss sofort im Protokoll stehen.
{
  const bild = videoBauen();
  bild.paused = false;
  const werte = { gezeigt: 100, verworfen: 0, bis: 180 };
  mitQualitaet(bild, werte);
  const leinwand = { gezeichnet: 100, ausgelassen: 0, aktiv: true };
  const { c } = spielerKontext(bild, leinwand);
  vm.runInContext(`auftrag = { id: 2, startzeit: 0, adresse: "x" };`, c);
  const t0 = 2_000_000;
  vm.runInContext(`bildMessen(${t0})`, c);
  werte.gezeigt += 240;
  leinwand.gezeichnet += 239;
  leinwand.ausgelassen += 1;
  const zeile = vm.runInContext(`bildMessen(${t0 + 10000})`, c);
  pruefe("10. Leinwand-Aussetzer werden auch ohne Decoderverlust sofort gemeldet",
    /Bilder 240 gezeigt, 0 verworfen in 10 s \| Leinwand 239 gezeichnet, 1 ausgelassen/.test(String(zeile)), String(zeile));
  pruefe("11. Eine unveraenderte Leinwand wird nicht erneut als Aussetzer gemeldet",
    vm.runInContext(`bildMessen(${t0 + 20000})`, c) === null);
  leinwand.gezeichnet = 1;
  leinwand.ausgelassen = 0;
  pruefe("12. Ein neuer Leinwand-Zaehler erzeugt keine negativen Bildverluste",
    vm.runInContext(`bildMessen(${t0 + 30000})`, c) === null);
}

console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
process.exit(pruefungen.every(Boolean) ? 0 : 1);
