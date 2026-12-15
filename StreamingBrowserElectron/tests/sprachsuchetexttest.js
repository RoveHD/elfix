"use strict";
// Weckwort und Bereinigung der Sprachsuche. Die Faelle spiegeln, was eine
// deutsche Offline-Erkennung aus "Hey Elfix" macht - sie kennt das Wort nicht.
const { weckwort, bereinigen, weckwortAbtrennen } = require("../shared/sprachsuche-text");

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

// Gemessen am 15.12.2026 mit Vosk (de schnell gesprochen, en-Modell).
for (const [gehoert, roh] of [["herr wie ein fix nächste folge", "nächste folge"], ["herr wie ein fix pause", "pause"],
  ["herr will fix öffnen naruto", "öffnen naruto"], ["herr will fix öffne pokémon", "öffne pokémon"],
  ["hey i ll fix next episode", "next episode"], ["hey i'll fix skip the intro", "skip the intro"], ["hey i'll fix what did i watch last", "what did i watch last"]]) {
  const w = weckwort(gehoert);
  pruefe(`gemessen "${gehoert}" weckt, Rest "${roh}"`, w.erkannt && w.roh === roh, JSON.stringify(w));
}
for (const satz of ["der will fix fertig werden", "er will fix los", "hey i'll fix it tomorrow", "okay i'll fix that", "i'll fix the car", "das ist ein fix und fertiger plan", "ein fix pause"]) {
  pruefe(`"${satz}" weckt nicht`, !weckwort(satz).erkannt, JSON.stringify(weckwort(satz)));
}

// Zweitpruefung mit einer echten Stimme (15.12.2026): so schrieb Vosk beinahe
// "Hey Elfix", so die genaue Erkennung.
for (const satz of ["hell sechs startet tag enthalten", "hell füchse überspringt das intro", "elf höchst öffnet bull super", "w x schließt im player"]) {
  pruefe(`"${satz}" ist ein Beinahe-Weckwort`, require("../shared/sprachsuche-text").weckwortBeinahe(satz));
}
for (const satz of ["Hellfix startet Attack on Titan.", "Hey Elfex, überspring das Intro.", "Elfex öffnet Dragonball Super.", "Hey Netflix, mach Vollbild.", "Elfix schließt den Player."]) {
  pruefe(`genau: Weckwort in "${satz}"`, require("../shared/sprachsuche-text").weckwortGenau(satz));
}
for (const satz of ["Herr Felix, komm sofort her.", "Hallo Felix, schön dich zu sehen.", "Elf Fische schwimmen im Teich.", "Das ist fix, wir fahren morgen."]) {
  pruefe(`genau: kein Weckwort in "${satz}"`, !require("../shared/sprachsuche-text").weckwortGenau(satz));
}

// Gemessen am 15.12.2026: so schreibt Qwen3-ASR "Hey Elfix" (genaue Erkennung).
for (const [gehoert, rest] of [["Harry Elfiks springt zwei Folgen weiter und überspringt das Intro.", "springt zwei Folgen weiter und überspringt das Intro."],
  ["Hierflix Spiel die nächste Folge, aber diesmal auf Deutsch.", "Spiel die nächste Folge, aber diesmal auf Deutsch."],
  ["Herr Elphick's Nein, ich meinte den anderen Anime.", "Nein, ich meinte den anderen Anime."],
  ["Hey, Elphix, play the next episode in Japanese.", "play the next episode in Japanese."],
  ["Harry Elfiks, stell die Lautstärke auf dreißig Prozent.", "stell die Lautstärke auf dreißig Prozent."]]) {
  pruefe(`genau "${gehoert}" -> "${rest}"`, weckwortAbtrennen(gehoert) === rest, weckwortAbtrennen(gehoert));
}
for (const satz of ["öffne fairy tail", "spiel den film inception", "schalt filler überspringen ein", "mach das bild schärfer fix"]) {
  pruefe(`ohne Weckwort bleibt "${satz}"`, weckwortAbtrennen(satz) === satz, weckwortAbtrennen(satz));
}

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
