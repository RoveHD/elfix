"use strict";
// Filler-Folgen ueberspringen.
//
// Anlass: am 2.12.2026 zeigten die Sitzungen, dass die Runde in Bleach und
// Black Clover jede reine Filler-Folge von Hand ausgelassen hat - und keine
// einzige gemischte. Die Proben hier tragen genau diese Form: Bleach Staffel 4
// ist ganz Filler, Staffel 5 bis auf die letzte Folge, Staffel 7 beginnt mit
// sechs Fillern und hat drei in der Mitte (live gemessen gegen AniWorld und
// AnimeFillerList).

const fs = require("fs");
const path = require("path");
const direktfolgen = require("../src/direktfolgen");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

const typ = { c: "manga_canon", m: "mixed_canon/filler", F: "filler", a: "anime_canon" };
// Eine Staffel aus einem Musterstring: jedes Zeichen ist eine Folge.
const staffel = (nummer, muster) => [...muster].map((zeichen, i) => ({
  staffel: nummer,
  folge: i + 1,
  url: `https://aniworld.to/anime/stream/bleach/staffel-${nummer}/episode-${i + 1}`,
  titel: `Folge ${i + 1}`,
  gesperrt: false,
  ...(zeichen === "?" ? {} : { filler: { type: typ[zeichen], label: zeichen } })
}));
const bei = (season, episode) => ({ season, episode });
const aus = { auslassen: direktfolgen.istFiller };

const s7 = { folgen: staffel(7, "FFFFFFcccmcmccmFFFcc") };
const s6 = { folgen: staffel(6, "cmccccmccmmcccmcccFFFF") };

pruefe("Nur 'filler' zaehlt als Filler",
  direktfolgen.istFiller({ filler: { type: "filler" } })
  && !direktfolgen.istFiller({ filler: { type: "mixed_canon/filler" } })
  && !direktfolgen.istFiller({ filler: { type: "anime_canon" } })
  && !direktfolgen.istFiller({}) && !direktfolgen.istFiller(null));

pruefe("Ohne Schalter bleibt alles beim Alten: nach S7E15 kommt S7E16",
  direktfolgen.naechste(s7, bei(7, 15))?.folge === 16);
const n = direktfolgen.naechste(s7, bei(7, 15), aus);
pruefe("Mit Schalter: nach S7E15 kommt S7E19", n?.folge === 19, String(n?.folge));
pruefe("Dazwischen liegen drei Filler", direktfolgen.fillerDazwischen(s7, bei(7, 15), n) === 3);
pruefe("Gemischte Folgen bleiben drin: nach S7E8 kommt S7E9",
  direktfolgen.naechste(s7, bei(7, 8), aus)?.folge === 9);
pruefe("Mitten in einem Filler-Block geht es zur naechsten Kanon-Folge",
  direktfolgen.naechste(s7, bei(7, 2), aus)?.folge === 7);
pruefe("Endet die Staffel mit Fillern, gibt es hier keine naechste (die naechste Staffel wird gelesen)",
  direktfolgen.naechste(s6, bei(6, 18), aus) === null);
pruefe("... und die Filler am Staffelende werden mitgezaehlt",
  direktfolgen.fillerDazwischen(s6, bei(6, 18), null) === 4);
const unbekannt = { folgen: staffel(8, "????") };
pruefe("Ohne Einordnung wird nichts ausgelassen",
  direktfolgen.naechste(unbekannt, bei(8, 1), aus)?.folge === 2
  && direktfolgen.fillerDazwischen(unbekannt, bei(8, 1), direktfolgen.naechste(unbekannt, bei(8, 1), aus)) === 0);
const gesperrt = { folgen: staffel(7, "cFcc").map((f) => (f.folge === 3 ? { ...f, gesperrt: true } : f)) };
pruefe("Gesperrte Nummern werden weiter uebersprungen",
  direktfolgen.naechste(gesperrt, bei(7, 1), aus)?.folge === 4);

// Verdrahtung im Hauptprozess.
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
const nachtragen = main.slice(main.indexOf("async function spielerNaechsteNachtragen"), main.indexOf("async function direktSpielerOeffnen"));
pruefe("Der Player fragt die wirksame private oder Raumregel ab", /const fillerStand = spielerFillerEinstellung\(\)/.test(nachtragen));
pruefe("Die Folgenliste wird mit AnimeFillerList angereichert", /animeFillerClientHolen\(\)\.anreichern/.test(nachtragen));
pruefe("Auch die Folgen der naechsten Staffeln werden angereichert und gefiltert",
  /mitFiller\(await folgenlisteLesen\(provider, staffel\.url/.test(nachtragen) && /!auslassen \|\| !auslassen\(eintrag\)/.test(nachtragen));
pruefe("Die Karte sagt, wie viele Filler ausgelassen werden", /Filler übersprungen/.test(main));
const stand = main.slice(main.indexOf('ipcMain.on("spieler:stand"'), main.indexOf('ipcMain.on("spieler:fehler"'));
pruefe("Der Eintrag rueckt auf die Folge des Players vor, nicht auf Folge + 1",
  /nextUrl: spielerLauf\.naechste\?\.url/.test(stand));
pruefe("Der Schalter ist von Haus aus aus", /fillerUeberspringen: raw\?\.playback\?\.fillerUeberspringen === true/.test(main));
pruefe("Umlegen waehrend einer Folge rechnet die naechste neu",
  /alterFillerWeg !== \(settings\.playback\?\.fillerUeberspringen === true\)/.test(main));
const html = fs.readFileSync(path.join(__dirname, "../src/renderer/index.html"), "utf8");
const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8");
pruefe("Einstellung steht in der Oberflaeche und wird gespeichert",
  /id="fillerUeberspringen"/.test(html) && /fillerUeberspringen: fillerUeberspringen \? fillerUeberspringen\.checked/.test(renderer));

// Die echte Funktion aus main.js, mit Staffelsprung: Bleach S6E18 -> S7E7.
async function staffelsprung(fillerAn) {
  const vm = require("vm");
  const quelle = nachtragen.replace("async function spielerNaechsteNachtragen", "spielerNaechsteNachtragen = async function");
  const url6 = "https://aniworld.to/anime/stream/bleach/staffel-6/episode-18";
  const staende = {
    "https://aniworld.to/anime/stream/bleach/staffel-6": {
      ...s6, staffeln: [{ staffel: 6, url: "https://aniworld.to/anime/stream/bleach/staffel-6" },
        { staffel: 7, url: "https://aniworld.to/anime/stream/bleach/staffel-7" }]
    },
    "https://aniworld.to/anime/stream/bleach/staffel-7": s7
  };
  const kontext = {
    spielerLauf: { url: url6 },
    settings: { playback: { fillerUeberspringen: fillerAn } },
    spielerFillerEinstellung: () => ({ fillerUeberspringen: fillerAn, signatur: "privat" }),
    spielerFillerSignatur: () => "privat",
    direktfolgen,
    episodeIdentity: (u) => {
      const m = /staffel-(\d+)\/episode-(\d+)/.exec(u);
      return m ? { season: Number(m[1]), episode: Number(m[2]) } : null;
    },
    folgenlisteLesen: async (_p, adresse) => staende[adresse.replace(/\/episode-\d+$/, "")] || null,
    animeFillerClientHolen: () => ({ anreichern: async (liste) => liste }),
    spielerView: { webContents: { isDestroyed: () => false, send: () => {} } },
    spielerSpoilerNaechste: () => kontext.spielerLauf.naechste,
    spielerSpoilerTitel: () => "",
    console: { log: () => {} }
  };
  vm.createContext(kontext);
  vm.runInContext(quelle, kontext);
  await kontext.spielerNaechsteNachtragen({ id: "aniworld" }, url6);
  return kontext.spielerLauf.naechste;
}

(async () => {
  const mit = await staffelsprung(true);
  pruefe("Hauptprozess: nach S6E18 geht es ueber die Staffel hinweg zu S7E7",
    /staffel-7\/episode-7$/.test(mit?.url || ""), mit?.url);
  pruefe("Hauptprozess: zehn Filler gezaehlt (vier in S6, sechs in S7)", mit?.uebersprungen === 10, String(mit?.uebersprungen));
  const ohne = await staffelsprung(false);
  pruefe("Hauptprozess ohne Schalter: S6E19 wie bisher",
    /staffel-6\/episode-19$/.test(ohne?.url || "") && ohne?.uebersprungen === 0, ohne?.url);

  const fehler = pruefungen.filter((ok) => !ok).length;
  console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
  process.exit(fehler ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
