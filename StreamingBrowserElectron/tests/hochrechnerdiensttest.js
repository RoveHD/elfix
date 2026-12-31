"use strict";

// Der kleine Dienst neben ELFIX (30.12.2026): Auftrag, Leitung, Abloesung. Mit
// nachgestelltem Hochrechner - ohne Karte, ohne Netz, ohne echte Ports.
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const dienst = require("../src/hochrechner-hintergrund");

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-dienst-"));
const warte = (ms) => new Promise((f) => setTimeout(f, ms));

class Nachbau {
  constructor(o) { Object.assign(this, o); this.sitzungen = new Map(); this.zustand = "aus"; this.starts = 0; Nachbau.letzter = this; }
  status() { return { zustand: this.zustand }; }
  async verfahrenSetzen(v) { this.verfahren = v; }
  async einschalten() { this.starts += 1; this.zustand = this.starts > Nachbau.belegt ? "bereit" : "fehler"; return this.status(); }
  async ausschalten() { this.zustand = "aus"; }
}

(async () => {
  let n = 0;
  const ok = (name) => { n += 1; console.log("  ok  ", name); };
  const starten = () => { const ende = []; return { ende, lauf: dienst.laufen(ordner, { Klasse: Nachbau, beenden: (c) => { ende.push(c); }, versuche: [0.01] }) }; };

  Nachbau.belegt = 0;
  assert.deepEqual(await starten().lauf, undefined);
  assert.equal(dienst.starten(ordner, { programm: "gibt-es-nicht" }), false);
  ok("Ohne Auftrag startet kein Dienst");

  dienst.auftragSchreiben(ordner, { zugaenge: ["a".repeat(64), "", 5], verfahren: { verfahren: "realesrgan" } });
  assert.deepEqual(dienst.auftragLesen(ordner), { zugaenge: ["a".repeat(64)], verfahren: { verfahren: "realesrgan" } });
  Nachbau.belegt = 2;
  const eins = starten(); await eins.lauf;
  const erster = Nachbau.letzter;
  assert.equal(erster.starts, 3); assert.equal(erster.verfahren.verfahren, "realesrgan");
  assert.equal(erster.programm, "", "der Dienst fragt nie nach der Firewall");
  ok("Haelt das endende ELFIX den Port noch, versucht es der Dienst weiter");

  const zwei = starten(); await zwei.lauf;
  assert.deepEqual(zwei.ende, [0]); assert.deepEqual(eins.ende, []);
  ok("Ein zweiter Dienst geht von selbst wieder");

  erster.sitzungen.set("x", {});
  assert.equal(await dienst.abloesen(ordner), false); assert.deepEqual(eins.ende, []); assert.equal(erster.zustand, "bereit");
  ok("Schaut der Fernseher, bleibt der Dienst");

  erster.sitzungen.clear();
  assert.equal(await dienst.abloesen(ordner), true); assert.deepEqual(eins.ende, [0]); assert.equal(erster.zustand, "aus");
  assert.equal(await dienst.fragen(ordner, "stand"), null);
  ok("Sonst macht er Platz");

  Nachbau.belegt = 1e9;
  const drei = starten(); await warte(60);
  assert.equal(await dienst.abloesen(ordner), true); await drei.lauf; assert.ok(drei.ende.includes(0));
  ok("Auch mitten in den Startversuchen");

  dienst.auftragSchreiben(ordner, null);
  assert.equal(dienst.auftragLesen(ordner), null); assert.equal(await dienst.abloesen(ordner), true);
  ok("Schalter aus: der Auftrag ist weg");
  assert.notEqual(dienst.leitung(ordner), dienst.leitung(ordner + "2"));
  console.log(`\nhochrechnerdiensttest: ${n} von ${n} bestanden`);
  fs.rmSync(ordner, { recursive: true, force: true });
  process.exit(0);
})().catch((e) => { console.log("  FAIL", e.message, e.stack); process.exit(1); });
