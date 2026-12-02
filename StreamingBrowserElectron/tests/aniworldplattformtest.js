"use strict";

// AniWorld auf der Plattform des neuen S.to (November 2026).
//
// Die Seite zog um: /anime/stream/<titel>/... wurde zu /anime/<titel>/...,
// alte Adressen leiten weiter, Filme stehen unter staffel-0, gesucht wird ueber
// /suche?term=. ELFIX erkannte die neuen Adressen nirgends als Folge - die
// Hosterkacheln einer weitergeleiteten Folgenseite galten als "falsche Seite"
// und wurden verworfen. Gemeldet als "AniWorld-Hoster laden nicht".

const fortschritt = require("../src/fortschritt");
const taste = require("../src/taste");
const providerModel = require("../shared/provider-model");

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

const ALT = "https://aniworld.to/anime/stream/naruto/staffel-1/episode-3";
const NEU = "https://aniworld.to/anime/naruto/staffel-1/episode-3";
const NEU_ANDERE = "https://aniworld.to/anime/naruto/staffel-1/episode-4";
const SERIE_NEU = "https://aniworld.to/anime/naruto";
const FILM_NEU = "https://aniworld.to/anime/naruto/staffel-0/episode-6";

const alt = fortschritt.episodeIdentity(ALT);
const neu = fortschritt.episodeIdentity(NEU);
pruefe("Die neue Folgenadresse wird als Folge erkannt",
  neu && neu.key === "aniworld.to:naruto" && neu.season === 1 && neu.episode === 3, JSON.stringify(neu));
pruefe("Alte und neue Adresse nennen dieselbe Folge", JSON.stringify(alt) === JSON.stringify(neu));
pruefe("Eine andere Folge bleibt eine andere",
  JSON.stringify(fortschritt.episodeIdentity(NEU_ANDERE)) !== JSON.stringify(neu));
// Hier stand bis 2.0.83 das Gegenteil: "Staffel 0 ist eine Folge derselben
// Serie". Genau das schob jeden Film, den man auf der neuen Plattform schaute,
// auf den Serieneintrag (Black Clover sprang von S5E5 auf den Film). Staffel 0
// ist der fruehere /filme-Bereich: eigene Eintraege, eigener Stand.
pruefe("Staffel 0 (Filme und Specials) ist keine Folge der Serie",
  fortschritt.episodeIdentity(FILM_NEU) === null);
pruefe("Film in neuer und alter Form ist dasselbe Werk, getrennt von der Serie",
  fortschritt.mediaSlugFromUrl(FILM_NEU) === "naruto:filme:film-6"
  && fortschritt.mediaSlugFromUrl("https://aniworld.to/anime/stream/naruto/filme/film-6") === "naruto:filme:film-6"
  && fortschritt.mediaSlugFromUrl(NEU) === "naruto");
pruefe("Staffel 0 gilt als Film", fortschritt.inferMediaType(FILM_NEU) === "film"
  && fortschritt.inferMediaType(NEU) === "serie");

pruefe("Die Serienkennung ist fuer beide Formen gleich",
  fortschritt.serienKennungAusUrl(ALT) === "aniworld.to:naruto"
  && fortschritt.serienKennungAusUrl(NEU) === "aniworld.to:naruto"
  && fortschritt.serienKennungAusUrl(SERIE_NEU) === "aniworld.to:naruto");
pruefe("Der Titel steckt auch in der neuen Seriensadresse",
  fortschritt.mediaSlugFromUrl(SERIE_NEU) === "naruto");

// Der Serienschluessel (Watchparty, Geschmack) bleibt in der alten Form,
// damit Gespeichertes weiter passt.
pruefe("Der Serienschluessel ist fuer beide Formen derselbe",
  taste.urlSchluessel(ALT) === taste.urlSchluessel(NEU)
  && taste.urlSchluessel(NEU) === "aniworld.to/anime/stream/naruto", taste.urlSchluessel(NEU));
pruefe("Andere Anbieter behalten ihren Schluessel",
  taste.urlSchluessel("https://s.to/serie/lost/staffel-1/episode-2") === "s.to/serie/lost"
  && taste.urlSchluessel("https://example.org/anime/naruto/staffel-1") === "example.org/anime/naruto");

// S.to bleibt, wie es war.
pruefe("S.to-Adressen werden unveraendert erkannt",
  fortschritt.episodeIdentity("https://s.to/serie/lost/staffel-1/episode-2")?.key === "s.to:lost"
  && fortschritt.episodeIdentity("https://s.to/serie/stream/lost/staffel-1/episode-2")?.key === "s.to:lost");

// Die Suche: die gespeicherte Vorlage wird umgestellt, eigene bleiben.
const anbieter = providerModel.normalizeProviders([
  { name: "Aniworld", startUrl: "https://aniworld.to/", searchUrl: "https://aniworld.to/search?q={query}" },
  { name: "Eigener", startUrl: "https://example.org/", searchUrl: "https://example.org/search?q={query}" },
  { name: "Aniworld anders", startUrl: "https://aniworld.to/", searchUrl: "https://aniworld.to/search?genre=x&q={query}" }
]);
pruefe("Die alte AniWorld-Suche wird auf /suche?term= umgestellt",
  anbieter[0].searchUrl === "https://aniworld.to/suche?term={query}", anbieter[0].searchUrl);
pruefe("Andere Suchvorlagen bleiben unberuehrt",
  anbieter[1].searchUrl === "https://example.org/search?q={query}"
  && anbieter[2].searchUrl === "https://aniworld.to/search?genre=x&q={query}");
pruefe("Die Grundeinstellung sucht schon richtig",
  providerModel.defaultProviders().find((p) => p.name === "Aniworld").searchUrl === "https://aniworld.to/suche?term={query}");
pruefe("Ohne Vorlage entsteht fuer AniWorld die neue Suche",
  providerModel.buildProviderSearchTemplate("https://aniworld.to/") === "https://aniworld.to/suche?term={query}");

const fehler = pruefungen.filter((p) => !p).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
