"use strict";
// Leerlauf-Last (7.12.2026): die Startseite zeichnete sich in einer Schleife neu
// (Bildreparatur -> renderHome -> Karte -> Bildreparatur ...), weil die neuen
// AniWorld-Bildadressen als ungueltig galten. Gemessen: Renderer 104 % -> 10 %.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const pruefungen = [];
const pruefe = (name, bedingung) => { pruefungen.push(Boolean(bedingung)); console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}`); };
const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/renderer/styles.css"), "utf8");

function funktion(name) {
  const start = renderer.indexOf(`function ${name}(`);
  const schluss = /\r?\n\}\r?\n/.exec(renderer.slice(start));
  return renderer.slice(start, start + schluss.index + schluss[0].length);
}
const k = { URL };
vm.createContext(k);
vm.runInContext(funktion("isValidAniWorldThumbnail"), k);
pruefe("Neue AniWorld-Bildadresse gilt als gueltig",
  k.isValidAniWorldThumbnail("https://aniworld.to/media/images/channel/2x-desktop/attack-on-titan-lw0pjwa9?format=jpg"));
pruefe("Tote alte Cover-Adresse gilt als reparaturbeduerftig",
  !k.isValidAniWorldThumbnail("https://aniworld.to/public/img/cover/bleach-stream-cover-3zPD5VwzRq15HdsjOSyiaza99umvoY6I_150x225.jpg"));

// Eine Reparatur ohne Ergebnis darf nicht neu zeichnen (sonst Schleife).
const reparatur = funktion("repairFavoriteThumbnailOnce");
const ohneErgebnis = reparatur.slice(0, reparatur.indexOf("renderHome();"));
pruefe("Ohne Reparatur: zurueck vor dem Neuzeichnen, mit Pause statt sofortigem Neuversuch",
  /if \(!result\?\.repaired\) \{[\s\S]*?setTimeout\([\s\S]*?THUMBNAIL_REPAIR_PAUSE_MS\);\s*return;/.test(ohneErgebnis));

// Endlose Animationen nur ueber Deckkraft/Transform - nichts, was neu zeichnet.
const pochen = /@keyframes wrapped-pochen \{([\s\S]*?)\n\}/.exec(css)[1];
pruefe("Dezember-Pochen animiert Deckkraft statt box-shadow", /opacity/.test(pochen) && !/box-shadow/.test(pochen));

// Scrollen (7.12.2026): die grossen Reihen nehmen das Mausrad nicht mehr.
pruefe("Mausrad bleibt auf der Startseite senkrecht",
  /for \(const rail of document\.querySelectorAll\("\.provider-rail, \.omnibox-wrap"\)\)/.test(renderer)
  && !/querySelectorAll\("\.favorite-rail, \.home-provider-grid, \.provider-rail/.test(renderer));
pruefe("Reihen haben Pfeile und rasten ein", /function reihenPfeileFuer\(/.test(renderer) && /scroll-snap-type: x proximity/.test(css));

// Umbenannte AniWorld-Serien (My Hero Academia -> my-hero-academia-anime).
const umzug = require("../src/serienumzug");
const liste = umzug.listeLesen('<a href="/anime/my-hero-academia-anime">My Hero Academia</a><a href="/anime/attack-on-titan">Attack on Titan</a><a href="/anime/my-hero-academia-vigilantes">My Hero Academia: Vigilantes</a>');
pruefe("Umbenannte Serie wird ueber den gleichen Titel gefunden",
  umzug.neuerSlug(liste, "My Hero Academia", "my-hero-academia") === "my-hero-academia-anime");
pruefe("Staffel und Folge ziehen mit", umzug.adresseUmziehen("https://aniworld.to/anime/stream/my-hero-academia/staffel-2/episode-4",
  "my-hero-academia", "my-hero-academia-anime") === "https://aniworld.to/anime/my-hero-academia-anime/staffel-2/episode-4");
pruefe("Ohne eindeutigen Treffer kein Umzug", umzug.neuerSlug(liste, "Naruto", "naruto") === "");

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
