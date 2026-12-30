"use strict";

// Der Hey-ELFIX-Chat im Hauptprozess (23.12.2026). Das Fenster selbst prueft
// elfixchat-electrontest.js in echtem Chromium.
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const lesen = (datei) => fs.readFileSync(path.join(__dirname, "..", datei), "utf8").replace(/\r\n/g, "\n");
const main = lesen("src/main.js");
const pruefungen = [];
const pruefe = (name, tun) => pruefungen.push([name, tun]);

function umgebung() {
  const gesprochen = []; const gezeigt = []; const saetze = [];
  const beginn = main.indexOf('ipcMain.handle("assistent:sagen"');
  const antworten = main.indexOf("let assistentChatLaeuft = 0;");
  assert.ok(beginn > 0 && antworten > 0);
  const nachfragen = /nachfragen: (\(\) => \{ if \(assistentChatLaeuft === 0\)[^\n]+\}),\n/.exec(main);
  assert.ok(nachfragen, "Rueckfrage im Chat oeffnet das Mikrofon");
  let tun = null; let mikrofon = 0;
  const c = vm.createContext({
    console: { log() {} }, String, Boolean, Promise, settings: { assistent: { sprachausgabe: true } },
    ipcMain: { handle: (_name, f) => { tun = f; } },
    profilFrei: true, profilSprache: { verstehen: () => null }, profilAblage: { alle: () => [], aktives: () => null }, freundeApp: { liste: () => [], zaehlen() {} },
    sprachassistentHolen: () => ({ verarbeiten: async (e) => { saetze.push(e.text); c.assistentAntworten("Erledigt.", { art: "ok" }); c.nachfragen(); if (e.text === "kaputt") throw new Error("x"); return { getan: "ok" }; } }),
    sprachsucheAnOberflaeche: (e) => gezeigt.push(e.text), spielerHinweis() {}, assistentDuckSetzen() {}, piperGewaehlt: () => false,
    natuerlicheStimmeAktiv: () => false, sprachsucheSprache: () => "de", assistentSprichtGerade: false,
    sprachsuche: { fenster: { isDestroyed: () => false }, sprechen: (t) => gesprochen.push(t) },
    sprachsucheHolen: () => ({ starten: async () => { mikrofon += 1; } })
  });
  const verteiler = main.indexOf("async function satzVerarbeiten");
  assert.ok(verteiler > 0);
  vm.runInContext(`${main.slice(verteiler, main.indexOf("\n}\n", verteiler) + 2)}\n${main.slice(antworten, main.indexOf("\n}\n", antworten) + 2)}\nvar nachfragen = ${nachfragen[1]};\n${main.slice(beginn, main.indexOf("\n});", beginn) + 4)}`, c);
  return { sagen: (satz, chat) => tun({}, satz, chat), gesprochen, gezeigt, saetze, mikrofon: () => mikrofon };
}

pruefe("Getippt: Antwort zeigen, nicht vorlesen, kein Mikrofon", async () => {
  const u = umgebung();
  assert.equal((await u.sagen("Pause", true)).ok, true);
  assert.deepEqual([u.gezeigt, u.gesprochen, u.mikrofon()], [["Erledigt."], [], 0]);
});
pruefe("Danach - auch nach einem Fehler - wird wieder gesprochen", async () => {
  const u = umgebung();
  assert.equal((await u.sagen("kaputt", true)).ok, false);
  await u.sagen("Pause");
  assert.deepEqual([u.gesprochen, u.mikrofon()], [["Erledigt."], 1]);
});
pruefe("\"Hey ELFIX\" davor faellt weg, Titel bleiben ganz", async () => {
  const u = umgebung();
  for (const satz of ["Hey ELFIX, öffne Bleach", "elfix: Pause", "öffne Elfen Lied", "Elfixen", "Elfen Lied", "hey elfix"]) await u.sagen(satz, true);
  assert.deepEqual(u.saetze, ["öffne Bleach", "Pause", "öffne Elfen Lied", "Elfixen", "Elfen Lied", "hey elfix"]);
  assert.equal((await u.sagen("  ", true)).ok, false);
});
pruefe("Die Beispiele im Chat bekommen auch ohne KI eine Antwort", async () => {
  const beispiele = JSON.parse(/const BEISPIELE = (\[[^\]]+\]);/.exec(lesen("src/renderer/elfix-chat.js"))[1]);
  for (const satz of beispiele) {
    const antworten = []; const getan = [];
    const assistent = require("../src/ki-assistent").erstellen({
      sprache: () => "de", bibliothek: () => [], watchlist: () => [], kiAktiv: () => false,
      antworten: (text) => antworten.push(text), navigieren: (ziel) => getan.push(ziel),
      automat: async () => ({ walzen: ["Bleach", "Naruto", "One Piece"].map((titel) => ({ titel, url: "https://x.test/", providerId: "a" })) })
    });
    await assistent.verarbeiten({ text: satz, roh: satz, quelle: "tastatur" });
    assert.ok(antworten.length, satz);
    assert.ok(!antworten.some((text) => /nicht verstanden/i.test(text)), `${satz}: ${antworten}`);
    console.log(`      ${satz} -> ${antworten.join(" | ").slice(0, 150)} ${getan}`);
  }
});
pruefe("Schalter: von Haus aus an, abschaltbar, bleibt gespeichert", () => {
  const start = main.indexOf("function assistentEinstellungen(");
  const c = vm.createContext({});
  vm.runInContext(main.slice(start, main.indexOf("\n}\n", start) + 2), c);
  assert.equal(c.assistentEinstellungen({}).chat, true);
  assert.equal(c.assistentEinstellungen({ chat: false }).chat, false);
  assert.ok(require("../src/ki-einstellungen").KATALOG.some((e) => e.id === "chatfenster" && e.pfad === "assistent.chat"));
  const renderer = lesen("src/renderer/renderer.js");
  assert.match(renderer, /applyAppearance\(\);\n {4}elfixChatZeigen\(\);\n {4}applySidebarState/);
});

(async () => {
  let rot = 0;
  for (const [name, tun] of pruefungen) {
    try { await tun(); console.log(`OK    ${name}`); }
    catch (fehler) { rot += 1; console.log(`FAIL  ${name}\n      ${fehler.stack}`); }
  }
  console.log(`\n${pruefungen.length - rot}/${pruefungen.length} bestanden`);
  process.exit(rot ? 1 : 0);
})();
