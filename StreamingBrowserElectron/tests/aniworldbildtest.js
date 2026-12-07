"use strict";
// Titelbilder nach dem AniWorld-Umzug (November 2026).
//
// Gemessen am 6.12.2026: 58 von 165 Eintraegen am Rechner trugen alte Cover
// (/public/img/cover/...), die alle 404 liefern; neue AniWorld-Seiten ergaben
// gar kein Bild, weil nur das alte Muster galt; und weil jede Regel nur in ein
// leeres Feld eintraegt, reparierte sich nichts - am Rechner, am Fernseher und
// im Geraeteabgleich.

const fs = require("node:fs");
const path = require("node:path");
const fortschritt = require("../src/fortschritt");
const geraeteStand = require("../src/geraete-stand");
const schluessel = require("../src/geraete-schluessel");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

const ALT = "https://aniworld.to/public/img/cover/black-clover-stream-cover-WWoAujz6fnp93s8iZ3F9iqqjO7W_150x225.jpg";
const NEU = "https://aniworld.to/media/images/channel/2x-desktop/black-clover-062s4ivc?format=jpg";

pruefe("Altes AniWorld-Cover gilt als tot", fortschritt.titelbildTot(ALT));
pruefe("Neues AniWorld-Cover lebt", !fortschritt.titelbildTot(NEU));
pruefe("Fremde Bilder und Leeres sind nicht tot",
  !fortschritt.titelbildTot("https://i.ytimg.com/vi/x/hq.jpg") && !fortschritt.titelbildTot("")
    && !fortschritt.titelbildTot("http://186.2.175.5/public/img/cover/x.jpg"));

// Geraeteabgleich: ein am anderen Geraet repariertes Bild ersetzt ein totes.
{
  const url = "https://aniworld.to/anime/black-clover/staffel-3/episode-21";
  const lokal = { id: "bc", title: "Black Clover", type: "serie", providerName: "AniWorld", url,
    season: 3, episode: 21, position: 0, progress: 0, thumbnail: ALT, completedEpisodes: [] };
  const stand = schluessel.stand({ ...lokal, thumbnail: NEU, key: geraeteStand.titelSchluessel(lokal) });
  geraeteStand.uebernehmen(stand, { favoriten: [lokal] });
  pruefe("Abgleich ersetzt ein totes Bild durch das reparierte", lokal.thumbnail === NEU, lokal.thumbnail);

  const gesund = { ...lokal, thumbnail: NEU };
  const totesVonDrueben = schluessel.stand({ ...gesund, thumbnail: ALT, key: geraeteStand.titelSchluessel(gesund) });
  geraeteStand.uebernehmen(totesVonDrueben, { favoriten: [gesund] });
  pruefe("Ein totes Bild von drueben verdraengt kein gesundes", gesund.thumbnail === NEU, gesund.thumbnail);
}

// Verdrahtung.
const quelle = (datei) => fs.readFileSync(path.join(__dirname, "..", datei), "utf8");
const seitendaten = quelle("src/seitendaten.js");
const main = quelle("src/main.js");
pruefe("Seitenskript erkennt neue AniWorld-Cover und meidet AVIF",
  seitendaten.includes("media\\\\/images\\\\/channel\\\\/(?:2x-)?desktop") && seitendaten.includes("format=avif"));
pruefe("AniWorld nimmt das Poster aus dem Infofeld der Plattform",
  /thumbnail: stoInfoPanelImage\(\) \|\| aniWorldMainImage\(\)/.test(seitendaten)
    && seitendaten.includes(".series-hero__poster img, .series-info-card__cover img"));
pruefe("Rechner haelt tote Cover fuer reparaturbeduerftig",
  /fortschritt\.titelbildTot\(url\.href\)\) return false/.test(main));
pruefe("Hintergrundreparatur nimmt auch tote Bilder",
  /!favorite\.thumbnail \|\| fortschritt\.titelbildTot\(favorite\.thumbnail\)/.test(main));
pruefe("Skip-Daten suchen mit dem Serientitel statt dem Seitentitel",
  /const name = cleanBaseMediaTitle\(String\(rohName/.test(quelle("src/empfehlungslauf.js")));

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
