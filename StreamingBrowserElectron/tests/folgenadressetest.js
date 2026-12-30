"use strict";

// shared/folgenadresse.js: welche Plattform, Reihe, Staffel, Folge, welcher
// Film. Die Probendatei pruefen Rechner (hier) und Android (FolgenadresseTest)
// gleich. Dazu die Faelle, an denen es zuletzt hing: Filme der neuen Plattform
// landeten auf dem Serieneintrag, und alte Filmadressen enden im 404.
const fs = require("node:fs");
const path = require("node:path");
const folgenadresse = require("../shared/folgenadresse");
const fortschritt = require("../src/fortschritt");
const watchlist = require("../src/watchlist");

const checks = [];
const check = (name, value, detail = "") => {
  checks.push(Boolean(value));
  console.log(`${value ? "OK  " : "FAIL"}  ${name}${!value && detail ? "   -> " + detail : ""}`);
};

const { proben } = JSON.parse(fs.readFileSync(path.join(__dirname, "folgenadresse-proben.json"), "utf8"));
const falsch = proben.filter((probe) => folgenadresse.filmUmzug(probe.adresse) !== probe.filmUmzug
  || folgenadresse.werk(probe.adresse) !== probe.werk);
check(`Probendatei: ${proben.length} Adressen, Filmumzug und Werk`, !falsch.length,
  falsch.map((p) => `${p.adresse}: ${folgenadresse.filmUmzug(p.adresse)} / ${folgenadresse.werk(p.adresse)}`).join("; "));

// Jede umgezogene Adresse ist wieder dasselbe Werk - die Kennung des Eintrags
// aendert sich durch den Umzug nicht.
check("Nach dem Umzug bleibt jedes Werk dasselbe", proben.filter((p) => p.filmUmzug)
  .every((p) => fortschritt.mediaSlugFromUrl(p.filmUmzug) === fortschritt.mediaSlugFromUrl(p.adresse)));

const l = folgenadresse.lesen("https://aniworld.to/anime/stream/black-clover/staffel-5/episode-5");
check("lesen: alte AniWorld-Folge", l && l.plattform === "aniworld" && l.slug === "black-clover"
  && l.staffel === 5 && l.folge === 5 && l.alteForm && !l.filme, JSON.stringify(l));
const f = folgenadresse.lesen("https://aniworld.to/anime/black-clover/staffel-0/episode-1");
check("lesen: Staffel 0 ist Film 1, keine Staffel/Folge", f && f.filme && f.film === 1
  && f.staffel === null && f.folge === null, JSON.stringify(f));
check("lesen: s.to ueber IP und alte Form", folgenadresse.lesen("http://186.2.175.5/serie/stream/loki/staffel-2/episode-4")?.plattform === "s.to");
check("lesen: fremder Wirt mit s.to-Pfad ist keine Serienplattform",
  folgenadresse.lesen("https://serienstream.to.example/serie/loki/staffel-1/episode-1") === null);
check("kanonisch: alte Formen in die aktuelle",
  folgenadresse.kanonisch("https://s.to/serie/stream/loki/staffel-2/episode-4") === "https://s.to/serie/loki/staffel-2/episode-4"
  && folgenadresse.kanonisch("https://aniworld.to/anime/stream/bleach/filme") === "https://aniworld.to/anime/bleach/staffel-0"
  && folgenadresse.kanonisch("https://filmo.to/movies/x") === "https://filmo.to/movies/x");

// --- Der gemessene Fehler: ein Film auf der neuen Plattform ------------------
// Black Clover stand bei S5E5. Ein Film (staffel-0/episode-1) schob den
// Serieneintrag auf die Filmadresse - ueber den alten Filmeintrag, ueber die
// Suche und ohne Typ-Hinweis.
const provider = { id: "ani", name: "AniWorld", startUrl: "https://aniworld.to/" };
const bestand = () => [
  { id: "serie", providerId: "ani", type: "serie", title: "Black Clover",
    url: "https://aniworld.to/anime/stream/black-clover/staffel-5/episode-5", season: 5, episode: 5, activity: [] },
  { id: "film", providerId: "ani", type: "film", title: "Sword of the Wizard King", completed: true,
    url: "https://aniworld.to/anime/stream/black-clover/filme/film-1", season: 0, episode: 0, activity: [] }
];
for (const [name, aktiv, typ] of [["ueber den Filmeintrag", "film", "film"], ["ueber die Suche", "", "film"], ["ohne Typ-Hinweis", "", ""]]) {
  const liste = bestand();
  const r = fortschritt.medienStandVerbuchen({ favoriten: liste, aktiverFavoritId: aktiv },
    provider, "https://aniworld.to/anime/black-clover/staffel-0/episode-1",
    { type: typ, currentTime: 300, duration: 6781, watchedSeconds: 300 }, {});
  const serie = r.favoriten.find((e) => e.id === "serie");
  check(`Film ${name}: landet beim Film, die Serie bleibt bei S5E5`,
    r.eintrag?.id === "film" && serie.url.endsWith("/staffel-5/episode-5") && serie.season === 5 && serie.episode === 5,
    `Ziel ${r.eintrag?.id}, Serie ${serie.url}`);
}
const neuerFilm = fortschritt.medienStandVerbuchen({ favoriten: bestand().slice(0, 1), aktiverFavoritId: "" },
  provider, "https://aniworld.to/anime/black-clover/staffel-0/episode-2",
  { type: "film", currentTime: 300, duration: 6000, watchedSeconds: 300, title: "Ein anderer Film" }, {});
check("Ein noch unbekannter Film wird ein eigener Filmeintrag", neuerFilm.neu && neuerFilm.eintrag?.type === "film"
  && neuerFilm.favoriten.find((e) => e.id === "serie").episode === 5);

// Gleiche Werke werden beim Laden zusammengefuehrt - Film und Serie nicht.
const zusammen = watchlist.doppelteZusammenfuehren([
  ...bestand(),
  { id: "film-neu", providerId: "ani", type: "film", title: "Sword of the Wizard King",
    url: "https://aniworld.to/anime/black-clover/staffel-0/episode-1", activity: [] }
]);
check("Zusammenfuehren: alter und neuer Filmeintrag ja, Serie nein",
  zusammen.favoriten.length === 2 && zusammen.favoriten.some((e) => e.type === "serie"), JSON.stringify(zusammen.berichte));

// --- Die Stellen, die frueher eigene Ausdruecke hatten -----------------------
const quelle = (datei) => fs.readFileSync(path.join(__dirname, "..", datei), "utf8");
const main = quelle("src/main.js");
check("main.js: Navigation stellt alte Filmadressen um",
  /async function navigateProvider\([^)]*\) \{[\s\S]{0,1200}?folgenadresse\.filmUmzug\(url\)/.test(main));
check("main.js: Laden stellt gespeicherte Filmadressen um und speichert",
  /raw = gelesen\.map\(filmEintragUmziehen\)/.test(main) && /if \(youtubeGeradegezogen \|\| filmeUmgezogen(?: \|\| titelGeradegezogen)?\) saveFavorites\(\)/.test(main));
check("main.js: keine eigene s.to-Wirteliste mehr",
  !/host === "serienstream\.to" \|\| host\.endsWith/.test(main));
check("verlauf.js fragt das Modul", /verlaufFolgenadresse\(\)\?\.lesen\(wert\)/.test(quelle("shared/verlauf.js")));
check("Oberflaeche laedt das Modul vor verlauf.js",
  /shared\/folgenadresse\.js[\s\S]{0,200}shared\/verlauf\.js/.test(quelle("src/renderer/index.html")));
const android = path.join(__dirname, "..", "..", "android");
if (fs.existsSync(android)) {
  const gradle = fs.readFileSync(path.join(android, "app", "build.gradle"), "utf8");
  check("Android-Kern bekommt das Modul (fortschritt.js braucht es)", gradle.includes('"shared/folgenadresse.js"'));
  const bruecke = fs.readFileSync(path.join(android, "app", "src", "main", "assets", "kern", "eigen", "bestand-bruecke.js"), "utf8");
  check("Android stellt den Bestand im Kern mit demselben Modul um",
    /folgenadresse\.filmUmzug\(/.test(bruecke) && /filmeUmziehen/.test(bruecke));
}

console.log(`${checks.filter(Boolean).length}/${checks.length} bestanden`);
process.exit(checks.every(Boolean) ? 0 : 1);
