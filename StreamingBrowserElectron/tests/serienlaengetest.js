"use strict";
// Die Laenge laufender Serien wird nachgetragen.
//
// Gemessen am 2.12.2026: 24 von 86 Serien ohne Laenge, darunter Bleach
// (Staffel 7 von 17), One Piece, Pokémon und alle Raum-Eintraege. Die
// Folgenseite nennt nur die Folgen ihrer eigenen Staffel; ohne Grenze gibt es
// keinen Abschluss und keinen Nachschub. Hier geprueft: welche Eintraege
// drankommen, dass die Grenze ankommt und dass nichts doppelt gefragt wird.

const fs = require("fs");
const vm = require("vm");
const path = require("path");
const fortschritt = require("../src/fortschritt.js");

const QUELLE = fs.readFileSync(path.join(__dirname, "..", "src", "main.js"), "utf8").split("\r\n").join("\n");
const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(b); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d ? "   -> " + d : ""}`); };

function abschnitt(anfang, ende = "}") {
  const zeilen = QUELLE.split("\n");
  const von = zeilen.findIndex((z) => z.startsWith(anfang));
  if (von < 0) throw new Error("nicht gefunden: " + anfang);
  let bis = von;
  while (bis < zeilen.length && zeilen[bis] !== ende) bis += 1;
  return zeilen.slice(von, bis + 1).join("\n");
}

function bauen(favorites, umfaenge) {
  const gefragt = [];
  let gespeichert = 0;
  const umgebung = {
    favorites, fortschritt, console: { log() {} }, Date, Set, Number, String, Boolean,
    inferMediaType: fortschritt.inferMediaType,
    episodeIdentity: fortschritt.episodeIdentity,
    sanitizePositiveNumber: fortschritt.sanitizePositiveNumber,
    nachschubLauf: { umfangLaden: async (favorit) => { gefragt.push(favorit.id); return umfaenge[favorit.id] || null; } },
    saveFavorites: () => { gespeichert += 1; },
    sendActiveState: () => {}
  };
  vm.createContext(umgebung);
  vm.runInContext(abschnitt("const SERIENLAENGE_PRO_LAUF", "const SERIENLAENGE_PRO_LAUF = 6;"), umgebung);
  vm.runInContext("const serienlaengeVersucht = new Set();", umgebung);
  vm.runInContext(abschnitt("function serienlaengeKandidaten("), umgebung);
  vm.runInContext(abschnitt("async function serienlaengenNachtragen("), umgebung);
  return { lauf: () => vm.runInContext("serienlaengenNachtragen()", umgebung), gefragt, gespeichert: () => gespeichert };
}

const eintrag = (id, url, extra = {}) => ({ id, type: "serie", url, title: id, lastWatchedAt: "2026-12-01T20:00:00Z", ...extra });

(async () => {
  const favorites = [
    eintrag("bleach", "https://aniworld.to/anime/bleach/staffel-7/episode-13", { watchpartyRoom: "Bangus" }),
    eintrag("bekannt", "https://aniworld.to/anime/x/staffel-1/episode-2", { finalSeason: 2, finalEpisode: 12 }),
    eintrag("fertig", "https://aniworld.to/anime/y/staffel-1/episode-2", { completed: true }),
    eintrag("film", "https://filmo.to/movies/z", { type: "film" }),
    eintrag("uebersicht", "https://aniworld.to/anime/stream/hunter-x-hunter"),
    eintrag("stumm", "http://186.2.175.5/serie/game-of-thrones/staffel-1/episode-1")
  ];
  const probe = bauen(favorites, { bleach: { seasons: 17, episodes: 50 } });
  await probe.lauf();
  pruefe("Gefragt werden nur laufende Serien ohne Grenze und mit Folgenadresse",
    JSON.stringify(probe.gefragt.sort()) === JSON.stringify(["bleach", "stumm"]), probe.gefragt.join(","));
  pruefe("Die Grenze kommt am Eintrag an - auch an einem Raum-Eintrag",
    favorites[0].finalSeason === 17 && favorites[0].finalEpisode === 50,
    `${favorites[0].finalSeason}/${favorites[0].finalEpisode}`);
  pruefe("Eine Seite ohne Antwort aendert nichts", !favorites[5].finalSeason, "");
  pruefe("Mit einer Aenderung wird einmal gespeichert", probe.gespeichert() === 1, String(probe.gespeichert()));
  pruefe("Der Eintrag laeuft dabei nicht in einen Abschluss", !favorites[0].completed, "");

  await probe.lauf();
  pruefe("Je Sitzung wird jeder Eintrag nur einmal gefragt",
    probe.gefragt.filter((id) => id === "stumm").length === 1, probe.gefragt.join(","));

  const viele = Array.from({ length: 10 }, (_, i) => eintrag(`s${i}`, `https://aniworld.to/anime/s${i}/staffel-1/episode-1`));
  const zweite = bauen(viele, {});
  await zweite.lauf();
  pruefe("Je Lauf hoechstens sechs Seitenpaare", zweite.gefragt.length === 6, String(zweite.gefragt.length));

  pruefe("Laeuft im Nachschub-Takt mit",
    /async function pruefeNeueFolgen\(\) \{[\s\S]{0,400}?await serienlaengenNachtragen\(\)/.test(QUELLE), "");

  // Alte Eintraege mit ganzem Seitentitel werden beim Laden bereinigt.
  {
    const umgebung = { fortschritt, folgenadresse: require("../shared/folgenadresse.js"), String };
    vm.createContext(umgebung);
    vm.runInContext("let titelGeradegezogen = 0;", umgebung);
    vm.runInContext(abschnitt("function seitentitelAufraeumen("), umgebung);
    const titel = (title, url) => { const e = { title, url }; vm.runInContext("seitentitelAufraeumen", umgebung)(e); return e.title; };
    pruefe("S.to-Seitentitel wird zum Serientitel",
      titel("Reacher Staffel 1 | SerienStream (S.to)", "http://186.2.175.5/serie/reacher") === "Reacher");
    pruefe("AniWorld-Folgentitel wird zum Serientitel",
      titel("Episode 13 Staffel 2 von Solo Leveling | AniWorld.to - Animes gratis legal online ansehen",
        "https://aniworld.to/anime/stream/solo-leveling/staffel-2/episode-13") === "Solo Leveling");
    pruefe("YouTube-Titel bleiben, wie sie sind",
      titel("AION 2 | DLSS 4.5 RTX Gameplay Reveal - YouTube", "https://www.youtube.com/watch?v=ZE_oQ2Zq-iY")
        === "AION 2 | DLSS 4.5 RTX Gameplay Reveal - YouTube");
    pruefe("Ein sauberer Titel wird nicht angefasst",
      titel("Die Legende von Korra", "http://186.2.175.5/serie/die-legende-von-korra/staffel-4/episode-13") === "Die Legende von Korra");
    pruefe("Gezaehlt wird nur, was sich geaendert hat", vm.runInContext("titelGeradegezogen", umgebung) === 2,
      String(vm.runInContext("titelGeradegezogen", umgebung)));
    pruefe("Beim Laden wird danach gespeichert",
      /youtubeGeradegezogen \|\| filmeUmgezogen \|\| titelGeradegezogen\) saveFavorites\(\)/.test(QUELLE));
  }

  const f = pruefungen.filter((x) => !x).length;
  console.log(`\n${pruefungen.length - f}/${pruefungen.length} bestanden`);
  process.exit(f ? 1 : 0);
})();
