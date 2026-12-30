"use strict";

// Einblendung und Klang der Erfolge in echtem Chromium, unsichtbar und ohne
// hoerbaren Ton: die Klaenge werden offline gerechnet.
// Aufruf: electron tests/erfolganzeige-electrontest.js
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { app, BrowserWindow } = require("electron");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "elfix-erfolge-")));
app.disableHardwareAcceleration();
app.commandLine.appendSwitch("mute-audio");
const uhr = setTimeout(() => { console.error("FAIL Zeit abgelaufen"); app.exit(2); }, 60000);

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1000, height: 800, webPreferences: { sandbox: true, backgroundThrottling: false } });
  w.webContents.setAudioMuted(true);
  await w.loadURL("data:text/html;charset=utf-8,<!doctype html><body></body>");
  const js = (code) => w.webContents.executeJavaScript(code, true);
  await js(`${fs.readFileSync(path.join(__dirname, "../src/renderer/erfolg-anzeige.js"), "utf8")}\n;0`);
  let anzahl = 0;
  const pruefe = async (name, tun) => { await tun(); anzahl += 1; console.log(`OK    ${name}`); };

  await pruefe("Klaenge: jeder Rang hoerbar, ohne Uebersteuern, sauber aus, hoehere laenger", async () => {
    const messung = await js(`(async () => {
      const messen = async (o) => {
        const k = new OfflineAudioContext(1, 44100 * 5, 44100);
        const laenge = ELFIX_ERFOLGE.klang(k, { ab: 0, ...o });
        const d = (await k.startRendering()).getChannelData(0);
        let spitze = 0, summe = 0, ende = 0;
        for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > spitze) spitze = a; summe += a * a; if (a > 0.004) ende = i; }
        return { spitze, rms: Math.sqrt(summe / d.length), ende: ende / 44100, laenge };
      };
      const raenge = []; for (let r = 0; r < 10; r++) raenge.push(await messen({ rang: r, laut: 1 }));
      return { raenge, kette: await messen({ rang: 9, laut: 1, stufe: 20 }), geheim: await messen({ rang: 2, geheim: true, laut: 1 }), leise: await messen({ rang: 4, laut: 0.2 }), aus: await messen({ rang: 4, laut: 0 }) };
    })()`);
    console.log(messung.raenge.map((r, i) => `${i}: ${r.spitze.toFixed(2)}/${r.ende.toFixed(1)}s`).join("  "), "geheim", messung.geheim.spitze.toFixed(2), "leise", messung.leise.spitze.toFixed(3));
    for (const r of [...messung.raenge, messung.kette, messung.geheim]) assert.ok(r.spitze > 0.08 && r.spitze <= 1, `Spitze ${r.spitze}`);
    messung.raenge.forEach((r, i) => { if (i) assert.ok(r.ende > messung.raenge[i - 1].ende - 0.1); });
    assert.ok(messung.raenge[9].ende > messung.raenge[0].ende + 1);
    assert.ok(messung.leise.spitze < messung.raenge[4].spitze / 8);
    assert.equal(messung.aus.spitze, 0);
  });

  await js(`
    window.toene = []; const echt = ELFIX_ERFOLGE.klang;
    window.frei = true; window.auf = 0; window.anzeige = ELFIX_ERFOLGE.erstellen({ bereit: () => frei, oeffnen: () => { auf += 1; } });
    window.m = (name, rang = 0, mehr = {}) => ({ zeichen: "🏆", name, text: "Text", rang, rangName: "Bronze", punkte: 5, stufen: 1, meisterung: "Folgenjäger", ton: true, laut: 50, ...mehr });
    window.namen = () => [...document.querySelectorAll(".erfolg-karte:not([data-weg]) strong")].map((e) => e.textContent);
    window.ruhe = (ms) => new Promise((f) => setTimeout(f, ms)); 0`);
  // Ein verstecktes Fenster meldet document.hidden - hier geht es um den Stapel.
  await js("Object.defineProperty(document, 'hidden', { get: () => window.weg === true }); 0");

  await pruefe("Sie stapeln sich, hoechstens vier, die aelteste geht zuerst; fremder Text bleibt Text", async () => {
    await js("anzeige.zeigen([m('<img src=x>'), m('B'), m('C'), m('D'), m('E', 1, { stufen: 3 })]); 0");
    assert.deepEqual(await js("namen()"), ["<img src=x>"]);
    await js("ruhe(1700)");
    assert.deepEqual(await js("namen()"), ["<img src=x>", "B", "C"]);
    await js("ruhe(1700)");
    assert.deepEqual(await js("namen()"), ["B", "C", "D", "E"]);
    assert.equal(await js("document.querySelectorAll('.erfolg-stapel img').length"), 0);
    assert.match(await js("document.querySelector('.erfolg-stapel').textContent"), /\+3 Stufen/);
  });
  await pruefe("Ein Klick oeffnet die Erfolge, und alle verschwinden von selbst", async () => {
    await js("document.querySelector('.erfolg-karte:not([data-weg])').click(); 0");
    assert.equal(await js("auf"), 1);
    await js("ruhe(7600)");
    assert.equal(await js("document.querySelectorAll('.erfolg-karte').length"), 0);
  });
  await pruefe("Verdeckt oder im Hintergrund: sie warten, statt ungesehen zu verpuffen", async () => {
    await js("frei = false; anzeige.zeigen([m('Spaeter')]); ruhe(1200)");
    assert.deepEqual(await js("[namen().length, anzeige.wartend()]"), [0, 1]);
    await js("frei = true; weg = true; ruhe(1100)");
    assert.equal(await js("namen().length"), 0);
    await js("weg = false; ruhe(1200)");
    assert.deepEqual(await js("namen()"), ["Spaeter"]);
  });
  await pruefe("Unsinn vom Hauptprozess schadet nicht", async () => {
    await js("anzeige.zeigen(null); anzeige.zeigen([null, {}]); 0");
    assert.equal(await js("anzeige.wartend()"), 0);
  });
  clearTimeout(uhr);
  console.log(`${anzahl}/${anzahl} bestanden`);
  app.exit(0);
}).catch((fehler) => { console.error("FAIL", fehler); app.exit(1); });
