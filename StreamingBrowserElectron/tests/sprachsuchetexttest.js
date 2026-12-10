"use strict";
// Weckwort und Bereinigung der Sprachsuche. Die Faelle spiegeln, was eine
// deutsche Offline-Erkennung aus "Hey Elfix" macht - sie kennt das Wort nicht.
const { weckwort, bereinigen } = require("../shared/sprachsuche-text");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined ? "   -> " + d : ""}`); };

for (const satz of ["hey elfix", "hey elf fix", "he elf ix", "hallo elfix", "okay elf fix", "hey helfix",
  "hey elfi", "hey elf fixe", "elfix", "elf fix such avatar", "Hey, Elfix!", "ja hey elf fix"]) {
  pruefe(`"${satz}" weckt`, weckwort(satz).erkannt);
}
for (const satz of ["", "elf", "es ist elf uhr", "der fix ist da", "hey du", "um elf fix fertig", "hey elfen",
  "elfmeter", "der elf fix"]) {
  pruefe(`"${satz}" weckt nicht`, !weckwort(satz).erkannt, JSON.stringify(weckwort(satz)));
}
// Die anderen Sprachen der Erkennung: ihre Anreden und Verhoerer.
for (const satz of ["hi elf fix", "hey health fix", "salut elle fixe", "hé elfix", "oye el fix", "hola elfix",
  "ehi elfix", "ciao elf fix", "hey elf ex"]) {
  pruefe(`"${satz}" weckt`, weckwort(satz).erkannt);
}
for (const satz of ["elle fixe le mur", "health fix is expensive", "el fis", "dis donc"]) {
  pruefe(`"${satz}" weckt nicht`, !weckwort(satz).erkannt, JSON.stringify(weckwort(satz)));
}
// Gemessen am 10.12.2026: sechs Windows-Stimmen sagen "Hey Elfix ...", das
// echte deutsche Modell (vosk-model-small-de-0.15) schreibt es so mit.
for (const [gehoert, roh] of [["herr wie l fix nächste folge", "nächste folge"], ["herr ihr l fix pause", "pause"],
  ["herr d l fix öffne one piece", "öffne one piece"], ["die l fix pause", "pause"], ["o k l fix nächste folge", "nächste folge"],
  ["hallo l fix pause", "pause"], ["l fix pause", "pause"], ["p l fix pause", "pause"], ["hier l fix hause", "hause"],
  ["hey fix nächste folge", "nächste folge"], ["okay fix nächste folge", "nächste folge"], ["herr wie elf fix nächste folge", "nächste folge"],
  ["herr l fix apps gelingen an", "apps gelingen an"]]) {
  const w = weckwort(gehoert);
  pruefe(`gemessen "${gehoert}" weckt, Rest "${roh}"`, w.erkannt && w.roh === roh, JSON.stringify(w));
}
for (const satz of ["mach mal fix", "das ist fix und fertig", "fix pause", "der hat das fix gemacht", "er will fix los",
  "ein elf fix", "alle l", "hallo welt"]) {
  pruefe(`"${satz}" weckt nicht`, !weckwort(satz).erkannt, JSON.stringify(weckwort(satz)));
}
pruefe("roh ist das Gesagte nach dem Weckwort, unbereinigt",
  weckwort("hey elfix spiel weiter").roh === "spiel weiter" && weckwort("hey elfix spiel weiter").rest === "weiter",
  JSON.stringify(weckwort("hey elfix spiel weiter")));
pruefe("Was nach dem Weckwort kommt, ist die Suche",
  weckwort("hey elf fix such mal nach avatar die sieben häfen").rest === "avatar die sieben häfen",
  weckwort("hey elf fix such mal nach avatar die sieben häfen").rest);
pruefe("Nur das Weckwort laesst die Suche offen", weckwort("hey elfix").rest === "");

const FAELLE = [
  ["Avatar die sieben Häfen", "avatar die sieben häfen"],
  ["such nach breaking bad", "breaking bad"],
  ["suche mal nach der serie dark", "dark"],
  ["zeig mir one piece", "one piece"],
  ["spiele game of thrones ab", "game of thrones"],
  ["ich will naruto sehen", "naruto"],
  ["öffne mal bitte den film inception", "inception"],
  ["hey elfix such avatar", "avatar"],
  ["finde attack on titan bitte", "attack on titan"],
  ["  Hunter X Hunter.  ", "hunter x hunter"]
];
for (const [gesagt, erwartet] of FAELLE) {
  pruefe(`"${gesagt.trim()}" -> "${erwartet}"`, bereinigen(gesagt) === erwartet, bereinigen(gesagt));
}

console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
process.exit(pruefungen.every(Boolean) ? 0 : 1);
