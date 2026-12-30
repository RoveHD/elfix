"use strict";

// Das Fenster "Profile & Freunde" in echtem Chromium: verstecktes Fenster, echte
// profil-ui.js, nachgestellter Hauptprozess. Aufruf: electron tests/profilui-electrontest.js
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { app, BrowserWindow } = require("electron");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "elfix-profilui-")));
app.disableHardwareAcceleration();
const uhr = setTimeout(() => { console.error("FAIL Zeit abgelaufen"); app.exit(2); }, 30000);

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1200, height: 800, webPreferences: { sandbox: true, backgroundThrottling: false } });
  await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent('<!doctype html><body><dialog id="d"></dialog></body>'));
  const js = (code) => w.webContents.executeJavaScript(code, true);
  await js(`${fs.readFileSync(path.join(__dirname, "../src/renderer/profil-ui.js"), "utf8")}\n;0`);
  await js(`
    window.rufe = []; window.antwort = { ok: true };
    window.stand = { profile: [{ id: "haupt", name: "Elias Muster", farbe: "#3b82f6", zeichen: "", aktiv: true }, { id: "a", name: "Mia", farbe: "#ec4899", zeichen: "" }],
      farben: ["#3b82f6", "#ec4899", "#22c55e"], hoechstens: 3, abgleich: false, teilen: false, raeume: [], einladungen: [], fragenMit: [], gefragt: [], versteckt: [], fsk: [0, 6, 12, 16], fragen: true, gesperrt: false, zeit: { frei: true, rest: null },
      freunde: { gewollt: false, verbunden: false, fehler: "", ich: null, freunde: [], anfragen: [], gesendet: [], blockiert: [] } };
    window.api = new Proxy({}, { get: (_z, name) => async (...w) => { if (name === "profilStand") return stand; rufe.push([name, ...w]); const a = typeof antwort === 'function' ? antwort(name, ...w) : antwort; return { ...a, stand }; } });
    window.fenster = ProfilUi.erstellen(document.querySelector("#d"), { api, hinweis() {}, kopieren: async () => true });
    window.q = (s) => document.querySelector("#d " + s);
    window.knopf = (t, in_ = "") => [...document.querySelectorAll("#d " + in_ + " button")].find((b) => b.textContent === t);
    window.neu = (f) => { stand = structuredClone(stand); f(stand); fenster.setzen(stand); };
    window.ruhe = () => new Promise((f) => setTimeout(f, 80)); 0`);
  let anzahl = 0;
  const pruefe = async (name, tun) => { await tun(); anzahl += 1; console.log(`OK    ${name}`); };

  await pruefe("Aus heisst aus: nur der Schalter, kein Code, keine Listen", async () => {
    await js("fenster.oeffnen()");
    assert.deepEqual(await js("[q('.profil-karte.ist-aktiv strong').textContent, q('.profil-bild').textContent, Boolean(q('.profil-code')), q('.teil-freunde input[type=checkbox]').checked]"),
      ["Elias Muster", "EM", false, false]);
    assert.match(await js("q('.teil-freunde').textContent"), /Vorher wird nichts übertragen/);
  });
  await pruefe("Profil anlegen; wechseln nur beim anderen, das offene laesst sich bearbeiten", async () => {
    await js("q('.profil-neu').click(); q('.profil-formular input').value='Tom'; q('.profil-formular').requestSubmit(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1).slice(0, 2)"), ["profilAnlegen", { name: "Tom", zeichen: "", farbe: "#22c55e", bild: "" }]);
    await js("document.querySelectorAll('#d .profil-karte .profil-wahl')[0].click(); 0");
    assert.equal(await js("q('.profil-formular input').value + Boolean(knopf('Löschen'))"), "Elias Musterfalse");
    await js("knopf('Abbrechen').click(); document.querySelectorAll('#d .profil-karte .profil-wahl')[1].click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1).slice(0, 2)"), ["profilWechseln", "a"]);
  });
  await pruefe("Volle Liste: kein weiteres Profil", async () => {
    await js("neu((s) => s.profile.push({ id: 'b', name: 'Tom', farbe: '#22c55e' }))");
    assert.equal(await js("Boolean(q('.profil-neu'))"), false);
  });
  await pruefe("Eingeschaltet: Code, Anfrage, Freund - fremde Namen bleiben Text", async () => {
    await js(`q('.teil-freunde input[type=checkbox]').click(); ruhe()`);
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeSchalten", true]);
    await js(`neu((s) => { Object.assign(s.freunde, { gewollt: true, verbunden: true, ich: { id: 'i', name: 'Elias', code: '7K3M-9QXP' },
      anfragen: [{ id: 'x', name: '<img src=x>', farbe: '#ef4444' }], freunde: [{ id: 'z', name: 'Zoe', online: false, zuletzt: Date.now() - 7200000 },
      { id: 'f', name: 'Ben', online: true, spielt: { titel: 'Bleach', staffel: 1, folge: 3 } }] }); })`);
    assert.deepEqual(await js("[q('.profil-code strong').textContent, document.querySelectorAll('#d img').length, [...document.querySelectorAll('#d .teil-liste .profil-mensch-text')].map((e) => e.textContent)]"),
      ["7K3M-9QXP", 0, ["BenSchaut gerade Bleach · S1 F3", "ZoeVor 2 Stunden da"]]);
    await js("knopf('Annehmen').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeAuftrag", "annehmen", "x"]);
  });
  await pruefe("Ein neuer Stand nimmt niemandem den halb getippten Code weg", async () => {
    await js("knopf('Freunde', '.profil-reiter').click(); q('.profil-hinzufuegen input').value='7K3'; q('.profil-hinzufuegen input').focus(); neu((s) => { s.freunde.freunde[1].spielt = null; })");
    assert.deepEqual(await js("[q('.profil-hinzufuegen input').value, document.activeElement === q('.profil-hinzufuegen input')]"), ["7K3", true]);
    await js("antwort = { ok: false, text: 'Diesen Freundescode gibt es nicht.' }; q('.profil-hinzufuegen').requestSubmit(); ruhe()");
    assert.deepEqual(await js("[q('.profil-meldung').textContent, q('.profil-meldung').classList.contains('ist-fehler'), q('.profil-hinzufuegen input').value]"), ["Diesen Freundescode gibt es nicht.", true, "7K3"]);
    await js("antwort = { ok: true }; 0");
  });
  await pruefe("Mitschauen wird gefragt, nicht einfach getan", async () => {
    await js("neu((s) => { s.freunde.freunde[1].spielt = { titel: 'Bleach', staffel: 1, folge: 3 }; }); knopf('Mitschauen fragen').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeMitschauen", "f"]);
    await js("neu((s) => { s.gefragt = ['f']; s.fragenMit = [{ id: 'f', von: { id: 'f', name: 'Ben' }, titel: 'Naruto' }]; })");
    assert.equal(await js("knopf('Gefragt …').disabled"), true);
    await js("knopf('Annehmen', '.teil-einladungen').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeMitantwort", "f", true]);
    await js("neu((s) => { s.fragenMit = []; s.einladungen = [{ id: 'f', von: { id: 'f', name: 'Ben' }, raum: 'Filmabend', titel: 'Naruto' }]; }); knopf('Mitschauen').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeEinladung", "f", true]);
  });
  await pruefe("Seite eines Freundes: Nachrichten sind Text, eine Reaktion bleibt verdeckt", async () => {
    await js(`antwort = { ok: true, verlauf: [{ id: '1', art: 'text', text: '<b>hi</b>', at: 1, eigen: false }, { id: '2', art: 'reaktion', titel: 'Bleach', staffel: 1, folge: 9, at: 2, verdeckt: true },
      { id: '3', art: 'empfehlung', titel: 'Naruto', url: 'https://aniworld.to/x', text: 'gut', at: 3 }], folgen: [{ titel: 'Bleach', staffel: 1, folge: 3 }], zeichen: ['🔥'], vergleich: null };
      knopf('Öffnen', '.teil-liste').click(); ruhe()`);
    assert.deepEqual(await js("[document.querySelectorAll('#d .profil-verlauf b').length, q('.profil-verlauf p').textContent, q('.profil-verdeckt').textContent.includes('sobald'), q('.teil-vergleich').textContent.includes('noch nicht')]"), [0, "<b>hi</b>", true, true]);
    await js("knopf('Auf die Watchlist').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeEmpfehlungNehmen", "f", "3", false]);
    await js("knopf('🔥').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeReagieren", "f", { titel: "Bleach", staffel: 1, folge: 3 }, "🔥", ""]);
    await js("q('.profil-schreiben textarea').value = 'na?'; q('.profil-schreiben').requestSubmit(); ruhe()");
    assert.deepEqual(await js("[rufe.at(-1), q('.profil-schreiben textarea').value]"), [["freundeSchreiben", "f", "na?"], ""]);
  });
  await pruefe("Entfernen und Blockieren brauchen zwei Klicks", async () => {
    await js("window.vorher = rufe.length; knopf('Freund entfernen').click(); ruhe()");
    assert.equal(await js("rufe.length - vorher"), 0);
    await js("knopf('Wirklich entfernen?').click(); ruhe()");
    assert.deepEqual(await js("rufe.find((r, i) => i >= vorher)"), ["freundeAuftrag", "entfernen", "f"]);
  });
  await pruefe("Verlangt die App eine PIN, wird sie erfragt und mitgeschickt; falsch fragt noch einmal", async () => {
    await js("antwort = (name, _id, pin) => (pin === '1234' ? { ok: true } : { ok: false, text: pin ? 'Die PIN stimmt nicht.' : '', pinVon: { id: 'haupt', name: 'Elias' } }); document.querySelectorAll('#d .profil-karte .profil-wahl')[1].click(); ruhe()");
    const pin = (wert) => js(`(() => { const k = document.querySelector('.profil-kasten'); k.querySelector('input').value = '${wert}'; k.querySelector('form').requestSubmit(); return ruhe(); })()`);
    await pin("9999");
    assert.match(await js("document.querySelector('.profil-kasten').textContent"), /stimmt nicht/);
    await pin("1234");
    assert.deepEqual(await js("[rufe.at(-1), document.querySelector('.profil-kasten').open]"), [["profilWechseln", "a", "1234"], false]);
  });
  await pruefe("Wer schaut? liegt ueber allem und geht nur mit einer Wahl zu", async () => {
    await js("antwort = { ok: true, offen: true }; fenster && document.querySelector('#d').close(); neu((s) => { s.gesperrt = true; }); 0");
    assert.deepEqual(await js("[document.querySelector('.profil-tor').open, document.querySelectorAll('.profil-tor button').length]"), [true, 4]);
    await js("document.querySelector('.profil-tor').close(); document.querySelector('.profil-tor').dispatchEvent(new Event('close')); ruhe()");
    assert.equal(await js("document.querySelector('.profil-tor').open"), true);
    await js("stand = { ...stand, gesperrt: false }; document.querySelector('.profil-tor button').click(); ruhe()");
    assert.deepEqual(await js("[rufe.at(-1)[1], document.querySelector('.profil-tor').open]"), ["haupt", false]);
  });
  console.log(`\n${anzahl}/${anzahl} bestanden`);
  clearTimeout(uhr);
  app.exit(0);
}).catch((fehler) => { console.error("FAIL ", fehler); app.exit(1); });
