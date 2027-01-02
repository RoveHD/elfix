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
    await js("knopf('Freunde', '.profil-reiter').click(); q('.profil-klappe').open = true; q('.profil-hinzufuegen input').value='7K3'; q('.profil-hinzufuegen input').focus(); neu((s) => { s.freunde.freunde[1].spielt = null; })");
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
      knopf('Ben', '.teil-liste').click(); ruhe()`);
    assert.deepEqual(await js("[document.querySelectorAll('#d .profil-verlauf b').length, q('.profil-verlauf p').textContent, q('.profil-verdeckt').textContent.includes('sobald'), q('.teil-vergleich').textContent.includes('noch nicht')]"), [0, "<b>hi</b>", true, true]);
    await js("knopf('Auf die Watchlist').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeEmpfehlungNehmen", "f", "3", false]);
    await js("knopf('🔥').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeReagieren", "f", { titel: "Bleach", staffel: 1, folge: 3 }, "🔥", ""]);
    await js("q('.profil-schreiben textarea').value = 'na?'; q('.profil-schreiben').requestSubmit(); ruhe()");
    assert.deepEqual(await js("[rufe.at(-1), q('.profil-schreiben textarea').value]"), [["freundeSchreiben", "f", "na?"], ""]);
  });
  await pruefe("Freunde stehen oben, der Code laesst sich ausblenden, die ganze Karte fuehrt zum Freund", async () => {
    await js("fenster.oeffnen().then(() => { knopf('Freunde', '.profil-reiter').click(); }).then(() => ruhe())");
    await js("neu((s) => { s.freunde.ich.code = '1111-2222'; })");
    const lage = await js("['.teil-liste', '.teil-code', '.teil-freunde'].map((s) => q(s).getBoundingClientRect().top)");
    assert.deepEqual([...lage].sort((a, b) => a - b), lage);
    const sichtbar = "q('.profil-code').checkVisibility()";
    assert.equal(await js(`q('.profil-klappe').open`), false, "mit Freunden zu");
    await js("q('.profil-klappe > summary').click(); ruhe()");
    assert.deepEqual(await js(`[q('.profil-klappe').open, ${sichtbar}]`), [true, true], await js("[q('.profil-klappe').outerHTML.slice(0, 300), document.querySelector('#d').open, q('.teil-code').parentNode.hidden].join(' | ')"));
    await js("fenster.oeffnen({ code: '7K3M-9QXP' }); ruhe()");
    assert.deepEqual(await js("[q('.profil-klappe').open, q('.profil-hinzufuegen input').value]"), [true, "7K3M-9QXP"]);
    assert.equal(await js("knopf('Öffnen', '.teil-liste') === undefined"), true);
    // Der eigene Status ganz oben, die Meldung ganz unten - und beim Drauffahren bleibt die Karte die Karte.
    assert.deepEqual(await js("[q('.teil-status').getBoundingClientRect().top < q('.teil-liste').getBoundingClientRect().top, document.querySelectorAll('#d .profil-status button').length >= 3, q('.profil-meldung').parentNode.id, q('.profil-meldung').nextSibling === null]"), [true, true, "d", true]);
    await js("q('.teil-liste .profil-mensch .profil-bild').click(); ruhe()");
    assert.equal(await js("!q('.teil-gespraech').parentNode.hidden"), true, "ein Klick neben den Namen oeffnet den Freund");
    await js("knopf('Freunde', '.profil-reiter').click(); ruhe()");
  });
  await pruefe("Eine Empfehlung ohne ladbares Bild zeigt den Anfangsbuchstaben", async () => {
    await js(`(() => { window.vorEmpfehlung = antwort; antwort = (name) => name !== 'freundeSeite' ? { ok: true } : { ok: true, folgen: [], zeichen: [], vergleich: null, verlauf: [
      { id: 'e', art: 'empfehlung', titel: 'One Piece (2023)', anbieter: 'S.to', bild: 'data:image/png;base64,kaputt', url: 'http://186.2.175.5/serie/one-piece-2023', text: 'hi', at: Date.now() }] }; })()`);
    await js("neu((s) => { for (const f of s.freunde.freunde) f.letzte = Date.now() + 5000; }); q('.teil-liste .profil-mensch').click(); ruhe()");
    await js("q('.profil-empfehlung img')?.dispatchEvent(new Event('error')); 0");
    assert.deepEqual(await js("[q('.profil-empfehlung strong').textContent, q('.profil-empfehlung-leer')?.textContent, document.querySelectorAll('.profil-empfehlung img').length]"), ["One Piece (2023)", "O", 0]);
    await js("antwort = vorEmpfehlung; knopf('Freunde', '.profil-reiter').click(); ruhe()");
  });
  await pruefe("Ein abgebrochenes Titelbild bekommt einen zweiten Versuch und dann einen Ersatz", async () => {
    // Der Vergleich ist zu: dort laedt ein lazy-Bild nicht von selbst, jeder Fehler hier ist gestellt.
    await js(`(() => { window.vorBild = antwort; const wer = { woche: { folgen: 1, sekunden: 1 }, gesamt: { folgen: 1, sekunden: 1, fertig: 1 }, genres: [], erfolge: 1, level: 1 };
      antwort = (name) => name !== 'freundeSeite' ? { ok: true } : { ok: true, folgen: [], zeichen: [], verlauf: [], vergleich: { ich: wer, er: wer, genres: [], gemeinsamGesamt: 0, gemeinsame: [],
        beide: [{ titel: 'InuYasha', genres: [], bild: 'http://127.0.0.1:9/a.jpg', url: 'x' }, { titel: 'Loki', genres: [], bild: '', url: 'y' }] } }; })()`);
    await js("neu((s) => { for (const f of s.freunde.freunde) f.letzte = Date.now() + 9000; }); q('.teil-liste .profil-mensch').click(); ruhe()");
    const wand = "[...document.querySelectorAll('#d .teil-vergleich .profil-wand button')].map((b) => b.firstChild.tagName + ':' + b.textContent)";
    const fehler = "q('.teil-vergleich .profil-wand img')?.dispatchEvent(new Event('error')); 0";
    assert.deepEqual(await js(wand), ["IMG:InuYasha", "SPAN:LLoki"]);
    await js(fehler);
    assert.deepEqual(await js(wand), ["IMG:InuYasha", "SPAN:LLoki"]);
    await js(fehler);
    assert.deepEqual(await js(wand), ["SPAN:IInuYasha", "SPAN:LLoki"]);
    await js("antwort = vorBild; knopf('← Alle Freunde').click(); ruhe()");
  });
  await pruefe("Chat, Vergleich und Einstellungen einzeln; Verlauf nach Tagen; der Vergleich nach Vorsprung", async () => {
    await js(`(() => { const jetzt = Date.now(); const wer = (n) => ({ woche: { folgen: n, sekunden: n * 1400 }, gesamt: { folgen: n * 10, sekunden: n * 9000, fertig: n }, genres: [], erfolge: n, level: n });
      const serie = (titel, vorn, ich, er) => ({ titel, vorn, bild: '', ich, er }); const f = (folge) => ({ staffel: 1, folge });
      window.altAntwort = antwort;
      antwort = (name) => name !== 'freundeSeite' ? { ok: true } : { ok: true, folgen: [], zeichen: [], verlauf: [
        { id: '1', art: 'text', text: 'Gestern', at: jetzt - 86400000 }, { id: '2', art: 'text', text: 'Eins', eigen: true, at: jetzt - 2000 }, { id: '3', art: 'text', text: '<b>Zwei</b>', eigen: true, at: jetzt - 1000 }],
        vergleich: { ich: wer(3), er: wer(9), genres: [], beide: [], gemeinsamGesamt: 7, gemeinsame: [serie('Bleach', -1, f(3), f(7)), ...[1, 2, 3, 4, 5].map((i) => serie('Naruto ' + i, 1, f(9), f(i))), serie('Loki', 0, { fertig: true }, { fertig: true })] } }; })()`);
    await js("neu((s) => { s.freunde.freunde[0].letzte = Date.now(); s.freunde.freunde[1].letzte = Date.now(); }); [...document.querySelectorAll('#d .teil-liste .profil-mensch-auf')].find((k) => k.textContent.startsWith('Ben')).click(); ruhe()");
    const da = "['.teil-gespraech', '.teil-vergleich', '.teil-notizen'].map((s) => !q(s).hidden)";
    assert.deepEqual(await js(da), [true, false, false]);
    assert.deepEqual(await js("[document.querySelectorAll('#d .profil-tag').length, document.querySelectorAll('#d .profil-uhr').length, document.querySelectorAll('#d .profil-nachricht.ist-weiter').length, document.querySelectorAll('#d .profil-verlauf b').length]"), [2, 2, 1, 0]);
    await js("q('[data-ansicht=vergleich]').click(); ruhe()");
    assert.deepEqual(await js(da), [false, true, false]);
    assert.deepEqual(await js("[...document.querySelectorAll('#d .profil-gruppe h5')].map((e) => e.textContent)"), ["Ben ist weiter · 1", "Du bist weiter · 5", "Habt ihr beide fertig · 1"]);
    assert.equal(await js("document.querySelectorAll('#d .profil-serie').length"), 6);
    await js("knopf('1 weitere zeigen').click(); ruhe()");
    assert.equal(await js("document.querySelectorAll('#d .profil-serie').length"), 7);
    assert.deepEqual(await js("[...q('.profil-duell-werte').querySelectorAll('strong')].map((e) => e.textContent + e.classList.contains('ist-vorn'))"), ["3false", "9true"]);
    await js("antwort = altAntwort; q('[data-ansicht=notizen]').click(); ruhe()");
  });
  await pruefe("Was schauen wir? Ziehen, Tasten, Zurueck, Match - und der Stapel fuellt sich selbst", async () => {
    await js(`(() => { window.vorWisch = antwort; const karte = (nr) => ({ titel: 'T' + nr, runde: 'r', nr, url: 'https://s.to/x' + nr, anbieter: 'S.to', bild: '', typ: 'serie', info: '2019 · Drama' });
      antwort = (name, _f, zwei, nr, ja) => name === 'freundeAussuchen' ? { ok: true, stapel: { offen: Array.from({ length: 12 }, (_, i) => karte(zwei ? i + 10 : i)) } }
        : name === 'freundeWischen' ? { ok: true, treffer: nr === 2 && ja === true } : { ok: true }; window.ab = rufe.length; })()`);
    const vorn = "document.querySelector('.profil-wischkarte:not(.fliegt, .ist-dahinter) strong').textContent";
    const gewischt = "rufe.slice(ab).filter((r) => r[0] === 'freundeWischen').map((r) => r.slice(3))";
    await js("neu((s) => { s.freunde.freunde.find((f) => f.id === 'f').post = true; }); knopf('Was schauen wir?').click(); ruhe()");
    assert.deepEqual(await js(`[rufe.at(-1), ${vorn}]`), [["freundeAussuchen", "f", false], "T0"]);
    const ziehen = (weg) => js(`(() => { const k = document.querySelector('.profil-wischkarte:not(.fliegt, .ist-dahinter)'); k.setPointerCapture = () => {};
      for (const [art, x] of [['pointerdown', 300], ['pointermove', ${300 + weg}], ['pointerup', ${300 + weg}]]) k.dispatchEvent(new PointerEvent(art, { clientX: x, button: 0, bubbles: true })); return ruhe(); })()`);
    await ziehen(40);
    assert.deepEqual(await js(gewischt), [], "ein kleiner Ruck zaehlt nicht");
    await ziehen(-200);
    // Auch ohne Fokus: der Knopf war beim Oeffnen noch aus, weil noch keine Karte da lag.
    await js("document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); ruhe()");
    await js("document.querySelector('.profil-wischzurueck').click(); ruhe()");
    assert.deepEqual(await js(`[${gewischt}, ${vorn}]`), [[[0, false], [1, true], [1, null]], "T1"]);
    await js("document.querySelector('.profil-wischja').click(); ruhe()");
    await ziehen(200);
    assert.match(await js("document.querySelector('.profil-match').textContent"), /Es ist ein Match!.*„T2“/);
    await js("knopf2 = (t) => [...document.querySelectorAll('.profil-kasten button')].find((b) => b.textContent === t); knopf2('Weiterwischen').click(); 0");
    for (let i = 0; i < 2; i += 1) await js("document.querySelector('.profil-wischnein').click(); ruhe()");
    assert.deepEqual(await js("rufe.slice(ab).filter((r) => r[0] === 'freundeAussuchen').slice(0, 2).map((r) => r[2])"), [false, true], "ab acht Karten kommen neue");
    for (let i = 0; i < 9; i += 1) await js("document.querySelector('.profil-wischnein').click(); ruhe()");
    assert.equal(await js(vorn), "T14");
    await js("antwort = vorWisch; knopf2('Schließen').click(); ruhe()");
  });
  await pruefe("Entfernen und Blockieren brauchen zwei Klicks", async () => {
    await js("window.vorher = rufe.length; knopf('Freund entfernen').click(); ruhe()");
    assert.equal(await js("rufe.length - vorher"), 0);
    await js("knopf('Wirklich entfernen?').click(); ruhe()");
    assert.deepEqual(await js("rufe.find((r, i) => i >= vorher)"), ["freundeAuftrag", "entfernen", "f"]);
  });
  await pruefe("Verabredung: zusagen in der Liste, und zum Zeitpunkt geht es mit einem Klick los", async () => {
    await js("neu((s) => { s.termine = [{ freundId: 'f', id: 't1', name: 'Ben', was: 'Bleach S1 F12', wannText: 'morgen um 20:00', wann: Date.now() + 86400000, stand: 'offen', ich: null, er: true }]; }); ruhe()");
    await js("knopf('Zusagen').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeTermin", "f", "t1", true]);
    await js("fenster.terminZeigen({ freund: 'f', termin: 't1', name: 'Ben', text: 'Bleach S1 F12 mit Ben', was: 'Bleach S1 F12', sekunden: 20, laeuft: false }); ruhe()");
    await js("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Jetzt starten').click(); ruhe()");
    assert.deepEqual(await js("rufe.at(-1)"), ["freundeTerminStarten", "f", "t1"]);
    await js("neu((s) => { s.termine = []; }); 0");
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
