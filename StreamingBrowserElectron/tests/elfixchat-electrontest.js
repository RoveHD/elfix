"use strict";

// Der Hey-ELFIX-Chat in echtem Chromium: verstecktes Fenster, echte elfix-chat.js,
// nachgestellter Assistent. Aufruf: electron tests/elfixchat-electrontest.js
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { app, BrowserWindow } = require("electron");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "elfix-chat-")));
app.disableHardwareAcceleration();
const uhr = setTimeout(() => { console.error("FAIL Zeit abgelaufen"); app.exit(2); }, 30000);

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1200, height: 800, webPreferences: { sandbox: true, backgroundThrottling: false } });
  await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent('<!doctype html><body><div id="c" hidden></div></body>'));
  const js = (code) => w.webContents.executeJavaScript(code, true);
  const quelle = fs.readFileSync(path.join(__dirname, "../src/renderer/elfix-chat.js"), "utf8");
  await js(`${quelle}\n;0`);
  await js(`
    window.gesagt = []; window.gewaehlt = []; window.fertig = null; window.nach = 0;
    window.chat = ElfixChat.erstellen(document.querySelector("#c"), {
      sagen: (satz) => { gesagt.push(satz); return new Promise((f) => { fertig = f; }); },
      waehlen: async (n) => { gewaehlt.push(n); return n === 1; }, sprechen() {}, kiAn: () => true });
    window.q = (s) => document.querySelector("#c " + s);
    window.blasen = () => [...document.querySelectorAll("#c .elfix-chat-blase:not(.elfix-chat-tippt)")].map((b) => (b.classList.contains("von-mir") ? "ich: " : "elfix: ") + b.textContent);
    window.tippe = (t) => { q("input").value = t; q("form").requestSubmit(); };
    document.body.addEventListener("keydown", () => { nach += 1; }); 0`);
  const punkte = [];
  const pruefe = async (name, tun) => { await tun(); punkte.push(name); console.log(`OK    ${name}`); };

  await pruefe("Eingeklappt, bis man ihn oeffnet; abschaltbar", async () => {
    assert.equal(await js("q('.elfix-chat-fenster').hidden && document.querySelector('#c').hidden"), true);
    assert.deepEqual(await js("chat.zeigen(true); q('.elfix-chat-knopf').click(); [chat.offen(), document.activeElement === q('input'), q('.elfix-chat-knopf').getAttribute('aria-expanded')]"), [true, true, "true"]);
  });
  await pruefe("Tippen, Warten, Antwort - und nur ein Satz zugleich", async () => {
    await js("tippe('  spiel Bleach '); tippe('noch einer'); 0");
    assert.deepEqual(await js("[gesagt, blasen(), Boolean(q('.elfix-chat-tippt')), q('input').value]"), [["spiel Bleach"], ["ich: spiel Bleach"], true, "noch einer"]);
    // "bereit" aus der Leitung darf die Punkte nicht vor der Antwort wegnehmen.
    await js("chat.ereignis({typ:'antwort',art:'laeuft',text:'Suche Bleach …'}); chat.ereignis({typ:'antwort',art:'ok',text:'Bleach läuft.'}); fertig({ok:true}); new Promise(f=>setTimeout(f,20))");
    assert.deepEqual(await js("[blasen(), Boolean(q('.elfix-chat-tippt'))]"), [["ich: spiel Bleach", "elfix: Suche Bleach …", "elfix: Bleach läuft."], false]);
  });
  await pruefe("Ohne Antwort oder bei Fehler wird kein Erfolg behauptet", async () => {
    await js("tippe('hm'); fertig({ok:true}); new Promise(f=>setTimeout(f,20))");
    assert.equal(await js("blasen().at(-1)"), "elfix: Dazu habe ich keine Antwort.");
    await js("tippe('kaputt'); fertig(Promise.reject(new Error('x'))); new Promise(f=>setTimeout(f,20))");
    assert.match(await js("blasen().at(-1)"), /nicht geklappt/);
  });
  await pruefe("Gesprochenes steht auch da, fremder Text bleibt Text", async () => {
    await js("chat.ereignis({typ:'gesagt',text:'nächste Folge'}); chat.ereignis({typ:'antwort',art:'ok',text:'<img src=x onerror=nach=99>'}); 0");
    assert.deepEqual(await js("[blasen().slice(-2), document.querySelectorAll('#c .elfix-chat-verlauf img').length]"), [["ich: nächste Folge", "elfix: <img src=x onerror=nach=99>"], 0]);
  });
  await pruefe("Auswahl anklicken; abgelaufene Auswahl wird gesagt", async () => {
    await js("chat.ereignis({typ:'auswahl',kandidaten:[{nummer:1,titel:'Naruto',art:'favorit'},{nummer:2,titel:'Naruto Shippuden',anbieter:'AniWorld'}]}); const k=document.querySelectorAll('#c .elfix-chat-wahl button'); k[0].click(); k[1].click(); new Promise(f=>setTimeout(f,20))");
    assert.deepEqual(await js("[gewaehlt, blasen().at(-1)]"), [[1, 2], "elfix: Die Auswahl ist abgelaufen. Frag mich einfach noch einmal."]);
  });
  await pruefe("Escape klappt ein, Tasten bleiben im Chat, neue Antwort setzt den Punkt", async () => {
    await js("q('input').dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true})); q('input').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); 0");
    assert.deepEqual(await js("[nach, chat.offen(), q('.elfix-chat-punkt').hidden]"), [0, false, true]);
    assert.equal(await js("chat.ereignis({typ:'antwort',art:'ok',text:'Fertig.'}); q('.elfix-chat-punkt').hidden"), false);
    assert.equal(await js("q('.elfix-chat-knopf').click(); q('.elfix-chat-punkt').hidden"), true);
  });
  await pruefe("Verlauf ist begrenzt und laesst sich leeren", async () => {
    assert.equal(await js("for (let i=0;i<100;i++) chat.ereignis({typ:'antwort',art:'ok',text:'Zeile '+i}); blasen().length"), 60);
    assert.deepEqual(await js("q('[data-tun=leeren]').click(); [blasen().length, document.querySelectorAll('#c .elfix-chat-beispiele button').length]"), [0, 3]);
  });
  console.log(`\n${punkte.length}/${punkte.length} bestanden`);
  clearTimeout(uhr);
  app.exit(0);
}).catch((fehler) => { console.error("FAIL", fehler.stack || fehler); app.exit(1); });
