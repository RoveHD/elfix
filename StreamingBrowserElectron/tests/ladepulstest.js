"use strict";

/*
 * Eine ladende Quelle meldet keine Stelle.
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

function spielerKontext(bild) {
  const elemente = new Map();
  const takte = [];
  const staende = [];
  const aktionen = [];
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
  return { c, takte, staende, aktionen, takt };
}

/* --- 1. Der Fehlerfall: AnimeJaNai startet in der Runde, noch keine Quelle --- */
{
  const bild = videoBauen();
  bild.readyState = 0;
  bild.currentTime = 0;
  bild.duration = NaN;
  const { c, takte, staende, aktionen, takt } = spielerKontext(bild);
  vm.runInContext(`inRunde = true; standBereit = false;
    auftrag = { id: 7, startzeit: 94.95, adresse: "https://example.invalid/hls.m3u8" };`, c);
  takt();
  pruefe("1a. Ohne Quelle geht der Puls weiter, aber mit der kommenden Stelle statt 0",
    takte.length === 1 && takte[0].stelle === 94.95 && takte[0].laeuft === false && takte[0].frameTime === undefined,
    JSON.stringify(takte));
  vm.runInContext("standMelden(true)", c);
  pruefe("1b. Und kein Fortschritt", staende.length === 0, JSON.stringify(staende));
  vm.runInContext("pauseAnfordern()", c);
  pruefe("1c. Eine Pause waehrend des Ladens nennt die kommende Stelle, nicht 0",
    aktionen.length === 1 && aktionen[0][0] === "pause" && aktionen[0][1] === 94.95,
    JSON.stringify(aktionen));
}

/* --- 2. Quelle da, Startstelle aber noch nicht angesprungen ------------------ */
{
  const bild = videoBauen();
  bild.readyState = 1;
  bild.currentTime = 0;
  const { c, takte, takt } = spielerKontext(bild);
  vm.runInContext(`inRunde = true; standBereit = false;
    auftrag = { id: 7, startzeit: 480, adresse: "https://example.invalid/hls.m3u8" };`, c);
  takt();
  pruefe("2. Metadaten da, Stelle noch bei 0 statt 480: der Puls nennt 480",
    takte.length === 1 && takte[0].stelle === 480, JSON.stringify(takte));
}

/* --- 3. Gegenprobe: der Player steht an seiner Stelle ------------------------ */
{
  const bild = videoBauen();
  bild.currentTime = 95.2;
  const { c, takte, staende, aktionen, takt } = spielerKontext(bild);
  vm.runInContext(`inRunde = true; standBereit = true;
    auftrag = { id: 7, startzeit: 94.95, adresse: "https://example.invalid/hls.m3u8" };`, c);
  takt();
  pruefe("3a. Ein stehender Player meldet seinen Puls wie immer",
    takte.length === 1 && takte[0].stelle === 95.2 && takte[0].laeuft === false,
    JSON.stringify(takte));
  vm.runInContext("standMelden(true)", c);
  pruefe("3b. Und seinen Fortschritt", staende.length === 1 && staende[0].stelle === 95.2,
    JSON.stringify(staende));
  vm.runInContext("pauseAnfordern()", c);
  pruefe("3c. Eine Pause nennt die echte Stelle",
    aktionen.length === 1 && aktionen[0][1] === 95.2, JSON.stringify(aktionen));
}

/* --- 4. Gegenprobe: eine echte 0 am Anfang der Folge ------------------------- */
{
  const bild = videoBauen();
  bild.currentTime = 0;
  const { c, takte, takt } = spielerKontext(bild);
  vm.runInContext(`inRunde = true; standBereit = false;
    auftrag = { id: 7, startzeit: 0, adresse: "https://example.invalid/hls.m3u8" };`, c);
  takt();
  pruefe("4. Am Anfang der Folge ist 0 eine Auskunft und geht hinaus",
    takte.length === 1 && takte[0].stelle === 0, JSON.stringify(takte));
}

console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
process.exit(pruefungen.every(Boolean) ? 0 : 1);
