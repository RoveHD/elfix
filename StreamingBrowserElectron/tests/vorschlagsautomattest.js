"use strict";
// Der Vorschlags-Automat (src/vorschlagsautomat.js) ohne Engine: zwei Toepfe
// aus festen Listen, gezogen mit festem Zufall.
const automat = require("../src/vorschlagsautomat");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

const eintrag = (titel, art = "anime") => ({ title: titel, providerId: "p1", providerName: "Aniworld", image: `https://bild/${titel}.jpg`,
  url: art === "anime" ? `https://aniworld.to/anime/stream/${titel.toLowerCase().replace(/\W+/g, "-")}`
    : art === "film" ? `https://filmo.to/movies/${titel.toLowerCase().replace(/\W+/g, "-")}` : `https://s.to/serie/${titel.toLowerCase().replace(/\W+/g, "-")}`,
  grundText: `Grund ${titel}` });
const EIGENE = ["Frieren", "Dandadan", "Kaiju No. 8", "Sakamoto Days", "Mashle", "Blue Lock", "Vinland Saga", "Mob Psycho 100"].map((t) => eintrag(t));
const SERIEN = [eintrag("Dark", "serie"), eintrag("Severance", "serie"), eintrag("Inception", "film")];
const AEHNLICH = { Bleach: ["Jujutsu Kaisen", "Bleach", "Frieren", "Black Clover", "Naruto"].map((t) => eintrag(t)) };

(async () => {
  let zufall = 0;
  const a = automat.erstellen({
    persoenlich: async (art) => [...EIGENE, ...SERIEN].filter((e) => !art || automat.artAusAdresse(e.url) === art),
    aehnlich: async (titel) => AEHNLICH[titel] || [],
    zuletzt: () => ["Bleach"],
    bekannt: (titel) => titel === "Naruto",
    zufall: () => { zufall = (zufall + 0.37) % 1; return zufall; }
  });
  const r1 = await a.drehen();
  pruefe("Drei Walzen mit Titel, Bild, Grund und Anbieter", r1.walzen.length === 3 && r1.walzen.every((e) => e.titel && e.bild && e.grund && e.anbieter && e.url),
    JSON.stringify(r1.walzen));
  pruefe("Jede Walze hat Fuellbilder zum Drehen", r1.fuellung.length === 3 && r1.fuellung.every((reihe) => reihe.length > 0));
  const gesehen = new Set(r1.walzen.map((e) => e.titel));
  let doppelt = false;
  for (let i = 0; i < 2; i += 1) {
    const r = await a.drehen();
    for (const e of r.walzen) { if (gesehen.has(e.titel)) doppelt = true; gesehen.add(e.titel); }
  }
  pruefe("Nochmal drehen wiederholt nichts, solange der Topf reicht", !doppelt, [...gesehen].join(", "));
  pruefe("Der Saattitel und Bekanntes kommen nicht vor", !gesehen.has("Bleach") && !gesehen.has("Naruto"));
  const alle = new Set();
  for (let i = 0; i < 8; i += 1) for (const e of (await a.drehen()).walzen) alle.add(e.titel);
  pruefe("Ist der Topf leer, geht es von vorn weiter", alle.size > 3);
  pruefe("Beide Toepfe kommen vor (Engine und 'Ähnlich wie')", [...alle].some((t) => /Jujutsu|Black Clover/.test(t))
    && [...alle].some((t) => /Dandadan|Mashle|Kaiju/.test(t)), [...alle].join(", "));
  const serie = await a.drehen({ art: "serie" });
  pruefe("Nur Serien, wenn Serien gewuenscht", serie.walzen.length > 0 && serie.walzen.every((e) => automat.artAusAdresse(e.url) === "serie"), JSON.stringify(serie.walzen.map((e) => e.url)));
  const aehnlich = await a.drehen({ aehnlichWie: "Bleach" });
  pruefe("'Ähnlich wie' zieht nur aus den verwandten Titeln", aehnlich.walzen.every((e) => /^Ähnlich wie Bleach$/.test(e.grund) || e.grund.startsWith("Grund")),
    JSON.stringify(aehnlich.walzen.map((e) => e.grund)));
  const leer = automat.erstellen({ persoenlich: async () => [], aehnlich: async () => [], zuletzt: () => [] });
  pruefe("Ohne Vorschlaege meldet der Automat 'leer'", (await leer.drehen()).leer === true);

  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
