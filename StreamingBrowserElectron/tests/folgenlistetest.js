"use strict";
// Folgenliste ohne Player (2.0.89) und Sprachchat wie Discord.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const pruefungen = [];
const pruefe = (name, bedingung) => { pruefungen.push(Boolean(bedingung)); console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}`); };
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8");
const f = require("../src/fortschritt");

// folgeDesEintrags wirklich ausfuehren: nur dieselbe Serie auf demselben Anbieter.
const start = main.indexOf("function folgeDesEintrags(");
// Zeilenenden wie im Checkout: lokal LF, auf dem Build-Server CRLF.
const schluss = /\r?\n\}\r?\n/.exec(main.slice(start));
const ende = start + schluss.index + schluss[0].length;
const kontext = { URL, absoluteHttpUrl: (wert, basis) => new URL(wert, basis).href,
  providerModel: { isHttpUrl: (w) => /^https?:\/\//.test(w) }, serienKennungAusUrl: f.serienKennungAusUrl };
vm.createContext(kontext);
vm.runInContext(main.slice(start, ende), kontext);
const eintrag = { url: "https://aniworld.to/anime/stream/bleach/staffel-1/episode-3" };
pruefe("Folge derselben Serie wird angenommen",
  kontext.folgeDesEintrags(eintrag, "/anime/stream/bleach/staffel-2/episode-1") === "https://aniworld.to/anime/stream/bleach/staffel-2/episode-1");
pruefe("Andere Serie wird abgelehnt", kontext.folgeDesEintrags(eintrag, "/anime/stream/naruto/staffel-1/episode-1") === "");
pruefe("Anderer Host wird abgelehnt", kontext.folgeDesEintrags(eintrag, "https://boese.example/anime/stream/bleach/staffel-1/episode-1") === "");
pruefe("Folgenliste und Oeffnen haben eigene IPC-Wege",
  /ipcMain\.handle\("favorites:folgen"/.test(main) && /ipcMain\.handle\("favorites:open-folge"/.test(main));
pruefe("Spoiler-Schutz gilt auch hier", /spielerFolgenSicht\(stand, provider, favorite\.url\)/.test(main));
pruefe("Kartenmenue bietet die Folgen an", /text: "Folgen anzeigen"/.test(renderer));

const ui = fs.readFileSync(path.join(__dirname, "../shared/sprachchat-ui.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../shared/sprachchat.html"), "utf8");
pruefe("Sprachchat: Zahnrad, Beitreten, Avatare, Anwesenheit vor dem Beitritt",
  /id="zahnrad"/.test(html) && /class="join"/.test(html) && /avatar/.test(ui) && /voicepresence/.test(ui) && /type: "voicewho"/.test(ui));

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
