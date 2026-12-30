"use strict";

// Kopieren in die Zwischenablage. Bis 2.1.33 ging es ueber navigator.clipboard,
// und das lehnt das Hauptfenster ab - gemerkt hat es niemand, weil jeder Test
// das Kopieren nachstellte. Hier laeuft der echte Handler aus main.js.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const lies = (...teile) => fs.readFileSync(path.join(__dirname, "../src", ...teile), "utf8").replace(/\r\n/g, "\n");

const main = lies("main.js");
const ab = main.indexOf('ipcMain.handle("ablage:kopieren"');
assert.ok(ab > 0, "Handler fehlt");
let handler; let ablage = ""; let kaputt = false;
vm.runInNewContext(main.slice(ab, main.indexOf("\n});\n", ab) + 5), {
  ipcMain: { handle: (_kanal, tun) => { handler = tun; } },
  clipboard: { writeText: (text) => { if (kaputt) throw new Error("gesperrt"); ablage = text; } }
});
assert.equal(handler({}, "ABCD-1234"), true);
assert.equal(ablage, "ABCD-1234");
for (const falsch of ["", null, undefined, 5, { a: 1 }, "x".repeat(2001)]) assert.equal(handler({}, falsch), false);
assert.equal(ablage, "ABCD-1234", "Ungueltiges ueberschreibt nichts");
kaputt = true;
assert.equal(handler({}, "neu"), false, "eine gesperrte Zwischenablage ist kein Erfolg");

assert.match(lies("preload.js"), /textKopieren: \(text\) => ipcRenderer\.invoke\("ablage:kopieren", text\)/);
for (const datei of fs.readdirSync(path.join(__dirname, "../src/renderer")).filter((d) => d.endsWith(".js"))) {
  assert.doesNotMatch(lies("renderer", datei), /navigator\.clipboard/, `${datei}: im Hauptfenster gesperrt, textKopieren nehmen`);
}
console.log("OK Kopieren: ueber den Hauptprozess, Ungueltiges und Gesperrtes ehrlich gemeldet");
