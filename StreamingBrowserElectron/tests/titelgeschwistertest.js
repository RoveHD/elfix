"use strict";
// Slug-Titel bekommen den echten Titel eines anderen Eintrags zum selben Werk.
// Gesehen am Fernseher (7.12.2026): "Marvels Cloak Dagger" neben dem Raum-Eintrag
// "Marvel’s Cloak & Dagger".

const fs = require("node:fs");
const path = require("node:path");
const f = require("../src/fortschritt");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

const liste = [
  { id: "1", title: "Marvels Cloak Dagger", url: "https://s.to/serie/marvels-cloak-dagger/staffel-1/episode-1" },
  { id: "2", title: "Marvel’s Cloak & Dagger", url: "https://s.to/serie/marvels-cloak-dagger/staffel-2/episode-10", watchpartyRoom: "Bangus" },
  { id: "3", title: "Reacher", url: "https://s.to/serie/reacher/staffel-1/episode-1" },
  { id: "4", title: "Jack Reacher Die Serie", url: "https://s.to/serie/reacher/staffel-2/episode-1" },
  { id: "5", title: "Bleach", url: "https://aniworld.to/anime/bleach/staffel-1/episode-1" }
];
const n = f.titelVonGeschwistern(liste);
pruefe("Slug-Titel bekommt den echten Titel", liste[0].title === "Marvel’s Cloak & Dagger");
pruefe("Der echte Titel bleibt", liste[1].title === "Marvel’s Cloak & Dagger");
pruefe("Ein ganz anderer Titel zum selben Werk wird nicht uebernommen", liste[2].title === "Reacher");
pruefe("Ohne Geschwister bleibt alles", liste[4].title === "Bleach");
pruefe("Gezaehlt wird genau eine Aenderung", n === 1, String(n));
pruefe("Zweiter Lauf aendert nichts", f.titelVonGeschwistern(liste) === 0);

const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
const bruecke = fs.readFileSync(path.join(__dirname, "../../android/app/src/main/assets/kern/eigen/bestand-bruecke.js"), "utf8");
const java = fs.readFileSync(path.join(__dirname, "../../android/app/src/main/java/local/elflix/android/MainActivity.java"), "utf8");
pruefe("Rechner raeumt beim Start auf", /titelGeradegezogen \+= fortschritt\.titelVonGeschwistern\(favorites\)/.test(main));
pruefe("Android raeumt beim Start auf", /fortschritt\.titelVonGeschwistern\(neu\)/.test(bruecke));
pruefe("Android schreibt richtige Titel nicht in Grossbuchstaben um", /if \(gemischt\) return trimmed;/.test(java));

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
