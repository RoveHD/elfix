"use strict";

/*
 * Der Hochrechner startet - oder sagt klar, dass nicht, und versucht es wieder.
 *
 *   1. Ist der Suchport (UDP) belegt, blieb das Versprechen in lauschen()
 *      offen: der Fehler wurde nur geloggt. einschalten() und damit jedes
 *      spaetere syncHochrechner() hingen fuer immer, der Player wartete endlos
 *      auf "AnimeJaNai startet".
 *   2. Am 8.12.2026 um 16:19 war Port 47820 noch von der vorigen Instanz
 *      belegt ("listen EADDRINUSE"). Es gab keinen zweiten Versuch - fuer den
 *      Fernseher rechnete bis zum Neustart 2,5 Stunden spaeter nichts.
 */

const assert = require("node:assert/strict");
const dgram = require("node:dgram");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const pruefungen = [];
function pruefe(name, bedingung, detail) {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
}

(async () => {
  /* --- 1. Belegter Suchport wird ein Startfehler statt eines Haengers -------- */
  {
    const regeln = require("../src/hochrechner");
    const altPort = regeln.PORT;
    regeln.PORT = 0; // ein freier Port - ein laufendes ELFIX haelt 47820
    const echtesCreate = dgram.createSocket;
    dgram.createSocket = () => {
      const horcher = {};
      return {
        on(name, fn) { (horcher[name] ||= []).push(fn); return this; },
        bind() {
          const fehler = Object.assign(new Error("bind EADDRINUSE 0.0.0.0:47821"), { code: "EADDRINUSE" });
          setImmediate(() => { for (const fn of horcher.error || []) fn(fehler); });
        },
        close() {}
      };
    };
    const { Hochrechner } = require("../src/hochrechner-dienst");
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-hochrechnerstart-"));
    const h = new Hochrechner({ ordner, zugang: () => null, log: () => {} });
    const ergebnis = await Promise.race([
      h.lauschen().then(() => "erfuellt", (fehler) => `abgelehnt: ${fehler.message}`),
      new Promise((r) => setTimeout(() => r("haengt"), 3000))
    ]);
    pruefe("1a. Belegter Suchport: lauschen() endet mit einem Fehler statt zu haengen",
      ergebnis.startsWith("abgelehnt") && /EADDRINUSE/.test(ergebnis), ergebnis);
    await h.ausschalten({ behalteGrund: true });
    pruefe("1b. Der TCP-Server ist danach wieder zu", h.server === null || !h.server.listening);
    dgram.createSocket = echtesCreate;
    regeln.PORT = altPort;
    fs.rmSync(ordner, { recursive: true, force: true });
  }

  /* --- 2. Belegter Port beim Start: neuer Versuch mit Abstand ---------------- */
  {
    const quelle = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
    const a = quelle.indexOf("const hochrechnerNeuVersuch = ");
    const b = quelle.indexOf("\n}\n", quelle.indexOf("function hochrechnerNeuVersuchen()", a)) + 3;
    assert.ok(a > 0 && b > a, "hochrechnerNeuVersuchen in main.js nicht gefunden");
    const uhren = [];
    let syncs = 0;
    const c = vm.createContext({
      console: { log() {} },
      setTimeout: (fn, ms) => { const uhr = { fn, ms, unref() {} }; uhren.push(uhr); return uhr; },
      syncHochrechner: () => { syncs += 1; },
      hochrechner: { stand: { zustand: "fehler", grund: "listen EADDRINUSE: address already in use 0.0.0.0:47820" },
        status() { return this.stand; } }
    });
    vm.runInContext(quelle.slice(a, b) + "\nthis.neu = hochrechnerNeuVersuchen; this.versuch = hochrechnerNeuVersuch;", c);

    c.neu();
    c.neu(); // ein zweiter Aufruf, solange die Uhr laeuft, plant nichts doppelt
    pruefe("2a. Port belegt: genau ein neuer Versuch, nach 5 s", uhren.length === 1 && uhren[0].ms === 5000,
      JSON.stringify(uhren.map((u) => u.ms)));
    uhren[0].fn();
    pruefe("2b. Der Versuch startet den Hochrechner neu", syncs === 1, String(syncs));
    for (let i = 0; i < 12; i++) { c.neu(); if (uhren.at(-1) && c.versuch.uhr) uhren.at(-1).fn(); }
    const abstaende = uhren.map((u) => u.ms / 1000);
    pruefe("2c. Danach 15 s, 30 s, dann jede Minute - hoechstens zehnmal",
      JSON.stringify(abstaende) === JSON.stringify([5, 15, 30, 60, 60, 60, 60, 60, 60, 60]), JSON.stringify(abstaende));

    const andere = vm.createContext({
      console: { log() {} },
      setTimeout: (fn, ms) => { uhren.push({ fn, ms }); return {}; },
      syncHochrechner() {},
      hochrechner: { status: () => ({ zustand: "fehler", grund: "Keine Grafikkarte gefunden, die hochrechnen und kodieren kann" }) }
    });
    const vorher = uhren.length;
    vm.runInContext(quelle.slice(a, b) + "\nhochrechnerNeuVersuchen();", andere);
    pruefe("2d. Andere Fehler werden durch Warten nicht besser - kein neuer Versuch", uhren.length === vorher);

    c.hochrechner.stand = { zustand: "bereit", grund: "" };
    c.neu();
    pruefe("2e. Laeuft er wieder, faengt die Zaehlung von vorn an", c.versuch.anzahl === 0, String(c.versuch.anzahl));
  }

  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
