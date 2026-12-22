"use strict";
// Der Einstellungs-Katalog von Hey ELFIX (src/ki-einstellungen.js): jedes
// gesprochene Wort trifft genau seinen Wert, relative Wuensche gehen vom
// jetzigen Stand aus, und was woertlich im Satz steht, schlaegt das Modell.
// Dass die App jeden Wert annimmt, prueft der Ende-zu-Ende-Lauf (233 Werte).
const k = require("../src/ki-einstellungen");
const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

const doppelt = k.IDS.filter((id, i) => k.IDS.indexOf(id) !== i);
pruefe("Jede Kennung und jeder Pfad nur einmal", !doppelt.length && new Set(k.KATALOG.map((e) => e.pfad)).size === k.KATALOG.length, doppelt.join());
const falsch = [];
for (const e of k.KATALOG) for (const x of e.werte || []) for (const wort of x.worte) {
  if (!wort) continue;
  const p = k.pruefen(e.id, { wert: wort });
  if (!p.ok || p.wert !== x.wert) falsch.push(`${e.id}: "${wort}" -> ${JSON.stringify(p.wert)} statt ${JSON.stringify(x.wert)}`);
}
pruefe("Jedes gesprochene Wort trifft seinen Wert", !falsch.length, falsch.join(" | "));
pruefe("Unbekannter Wert wird abgelehnt und nennt die Auswahl", !k.pruefen("farbschema", { wert: "lila" }).ok && /Hell/.test(k.pruefen("farbschema", { wert: "lila" }).erlaubt));
pruefe("Zahlen bleiben im erlaubten Bereich", k.pruefen("schriftgroesse", { wert: "500" }).wert === 140 && k.pruefen("rtx_qualitaet", { wert: "0" }).wert === 1);
pruefe("'groessere Schrift' geht vom jetzigen Wert aus", k.pruefen("schriftgroesse", { wert: "140", satz: "ich brauch größere schrift", aktuell: 100 }).wert === 110);
pruefe("'kleinere Karten' ist eine Stufe weniger", k.pruefen("kartengroesse", { wert: "klein", satz: "karten kleiner", aktuell: "large" }).wert === "medium");
const aus = (name, wert, satz) => k.ausSatz({ name, wert }, satz);
pruefe("Kategorie und Wert aus dem Satz", aus("sponsorblock_interaktion", "knopf zeigen", "sponsoren in youtube videos nur markieren").name === "sponsorblock_sponsor");
pruefe("'mit Knopf ueberspringen' ist der Knopf", k.pruefen("sponsorblock_intro", aus("sponsorblock_intro", "überspringen", "youtube intros mit knopf überspringen")).wert === "manual");
pruefe("'wenn ich minimiere' ist nicht der Fokusverlust", k.ausSatz({ name: "pause_fokus", an: true }, "pausier wenn ich das fenster minimiere").name === "pause_minimieren");
pruefe("Richtiges bleibt richtig", aus("design", "oled", "mach das design auf oled").name === "design" && aus("design", "oled", "mach das design auf oled").wert);
const ziel = {}; k.setzen(ziel, "a.b.c", 5);
pruefe("Setzen und Lesen ueber den Pfad", k.lesen(ziel, "a.b.c") === 5 && k.lesen(ziel, "a.x.c") === undefined);
const ok = pruefungen.filter(Boolean).length;
console.log(`\n${ok}/${pruefungen.length} bestanden`);
process.exit(ok === pruefungen.length ? 0 : 1);
