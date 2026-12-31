"use strict";

// Echte Playerseite, echte Preload-Bruecke, eigenes Testprofil. Der Chat
// bekommt nur IPC-Fakes und eine lokale WAV-Datei; keine Netzwerkverbindung.
const { app, BrowserWindow, ipcMain } = require("electron");
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const profil = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-spieler-chat-"));
app.commandLine.appendSwitch("lang", "en-US");
app.setPath("userData", profil);
app.disableHardwareAcceleration();
let fenster;
let anzahl = 0;
const gesendet = [];
let sendenAbschliessen = null;
let sendenVerzoegern = false;
const frist = setTimeout(() => beenden(1, Error("Player-Chat-Test blieb stehen")), 30000);
const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
const pruefe = (name, ist, soll) => { assert.deepEqual(ist, soll, name); anzahl += 1; console.log(`OK    ${name}`); };
const warten = async (test) => {
  const ende = Date.now() + 7000;
  while (Date.now() < ende) { if (await test()) return; await pause(40); }
  throw Error("Erwarteter Chat-Zustand blieb aus");
};

app.whenReady().then(async () => {
  const daten = Buffer.alloc(30 * 8000, 128);
  const wav = Buffer.alloc(44 + daten.length);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36);
  wav.writeUInt32LE(daten.length, 40); daten.copy(wav, 44);
  const datei = path.join(profil, "still.wav");
  fs.writeFileSync(datei, wav);
  ipcMain.on("spieler:bereit", (ereignis) => ereignis.sender.send("spieler:auftrag", {
    id: 1, adresse: pathToFileURL(datei).href, typ: "datei", titel: "Chatprüfung", weiterZaehler: 0, hosterliste: []
  }));
  ipcMain.on("spieler:fehler", (_ereignis, text) => { throw Error(text); });
  ipcMain.handle("spieler:folgen", async () => null);
  ipcMain.handle("spieler:chat-status", async () => ({
    active: true, connected: true, room: "raum-a",
    messages: [{ id: "a1", name: "Anna", text: "<b>Nur Text</b>", at: 1735732800000, deviceId: "anna" }]
  }));
  // Das Freunde-Menue: Stand wie aus dem Hauptprozess, der Verlauf waechst mit.
  const freundeTaten = [];
  const freundVerlauf = [{ id: "1", art: "text", eigen: false, text: "<i>na</i>", at: Date.now() - 60000 }];
  let freundeMehr = () => {};
  const freundeStand = () => {
    const stand = { profile: [{ id: "haupt", name: "Elias", farbe: "#3b82f6", zeichen: "", aktiv: true }], teilen: true, vergleichen: false, versteckt: [], einladungen: [], fragenMit: [], gefragt: [], raeume: [],
      freunde: { gewollt: true, gast: false, verbunden: true, fehler: "", ich: { id: "i", name: "Elias", code: "7K3M9QXP", status: "" }, anfragen: [], gesendet: [], blockiert: [], freunde: [
        { id: "d", name: "<b>David</b>", spitz: "", farbe: "#ef4444", zeichen: "", online: true, spielt: { titel: "Bleach", staffel: 1, folge: 3 }, post: true, ungelesen: 2, letzte: freundVerlauf.length, zusammen: false },
        { id: "m", name: "Mia", spitz: "", farbe: "", zeichen: "", online: false, zuletzt: 0, post: true, ungelesen: 0, letzte: 0, zusammen: false }] } };
    freundeMehr(stand);
    return stand;
  };
  ipcMain.handle("spieler:freunde", async () => freundeStand());
  ipcMain.handle("spieler:freunde-tun", async (_ereignis, kanal, ...werte) => {
    freundeTaten.push([kanal, ...werte]);
    if (kanal === "freunde:seite") return { ok: true, verlauf: [...freundVerlauf], vergleich: null, folgen: [], zeichen: ["😂"], stand: freundeStand() };
    if (kanal === "freunde:schreiben") freundVerlauf.push({ id: "2", art: "text", eigen: true, text: werte[1], at: Date.now() });
    if (kanal === "freunde:einladen") return { ok: false, text: "Der Raum ist gerade nicht erreichbar.", stand: freundeStand() };
    return { ok: true, text: kanal === "freunde:mitschauen" ? "Gefragt." : "", stand: freundeStand() };
  });
  ipcMain.handle("spieler:chat-senden", async (_ereignis, text) => {
    gesendet.push(text);
    if (sendenVerzoegern) return new Promise(fertig => { sendenAbschliessen = fertig; });
    return { ok: true };
  });

  fenster = new BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: {
    preload: path.join(__dirname, "../src/spieler-preload.js"), contextIsolation: true,
    sandbox: true, nodeIntegration: false, backgroundThrottling: false,
    autoplayPolicy: "no-user-gesture-required"
  } });
  fenster.webContents.setAudioMuted(true);
  await fenster.loadFile(path.join(__dirname, "../src/renderer/spieler.html"));
  const lesen = (code) => fenster.webContents.executeJavaScript(code);
  await warten(() => lesen("!chatKnopf.hidden && chatListe.children.length === 1"));
  pruefe("Englische Runner-Sprache ist aktiv",
    await lesen("[navigator.language, Intl.DateTimeFormat().resolvedOptions().locale.startsWith('en')]"),
    ["en-US", true]);
  pruefe("Aktiver Livechat zeigt den Schalter", await lesen("[chatKnopf.hidden, chatKnopf.getAttribute('aria-expanded')]"), [false, "false"]);
  pruefe("Kleiner Chatpfeil sitzt am linken Player-Rand", await lesen("[chatKnopf.textContent.trim(), chatKnopf.getBoundingClientRect().left, chatKnopf.getBoundingClientRect().width <= 32, chatKnopf.closest('#leiste') === null]"), ["›", 0, true, true]);
  fenster.showInactive();
  await pause(160);
  fs.writeFileSync(path.join(profil, "chat-pfeil.png"), await fenster.webContents.capturePage().then((bild) => bild.toPNG()));
  fenster.hide();
  console.log("SNAP  " + path.join(profil, "chat-pfeil.png"));
  pruefe("Chatnachrichten werden als Text statt HTML gerendert", await lesen("[chatListe.querySelector('.chatText').textContent, chatListe.querySelectorAll('b,script').length]"), ["<b>Nur Text</b>", 0]);
  const nachrichtenZeit = new Date(1735732800000);
  const erwarteteZeit = [nachrichtenZeit.getHours(), nachrichtenZeit.getMinutes()]
    .map((wert) => String(wert).padStart(2, "0")).join(":");
  pruefe("Alte localeabhaengige Chatzeit reproduziert AM oder PM",
    await lesen("/\\b(?:AM|PM)\\b/.test(new Date(1735732800000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))"), true);
  pruefe("Chatzeit bleibt unter englischer Runner-Sprache deutsch und 24-stuendig",
    await lesen("chatListe.querySelector('.chatZeit').textContent"), erwarteteZeit);

  await lesen("chatKnopf.click()");
  await warten(() => lesen("!chatPanel.hidden && document.activeElement === chatEingabe"));
  pruefe("Der Chat klappt links auf und fokussiert die Eingabe", await lesen("chatKnopf.getAttribute('aria-expanded')"), "true");
  fenster.showInactive();
  await pause(160);
  fs.writeFileSync(path.join(profil, "chat-geoeffnet.png"), await fenster.webContents.capturePage().then((bild) => bild.toPNG()));
  fenster.hide();
  console.log("SNAP  " + path.join(profil, "chat-geoeffnet.png"));

  await lesen("chatEingabe.value = 'Hallo Runde'; chatForm.requestSubmit()");
  await warten(() => gesendet.length === 1);
  pruefe("Eine Nachricht geht über die begrenzte Chat-Brücke", gesendet, ["Hallo Runde"]);

  await lesen("bild.play(); chatEingabe.focus()");
  await warten(() => lesen("!bild.paused"));
  fenster.webContents.focus();
  fenster.webContents.sendInputEvent({ type: "keyDown", keyCode: "SPACE" });
  fenster.webContents.sendInputEvent({ type: "keyUp", keyCode: "SPACE" });
  await pause(120);
  pruefe("Leertaste beim Schreiben pausiert den Film nicht", await lesen("bild.paused"), false);

  await lesen("chatEingabe.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await warten(() => lesen("chatPanel.hidden && document.activeElement === chatKnopf"));
  pruefe("Escape schließt zuerst den Chat", await lesen("chatKnopf.getAttribute('aria-expanded')"), "false");

  fenster.webContents.send("spieler:chat", { type: "message", room: "raum-a", message: { id: "a2", name: "Ben", text: "Neu", at: 2, deviceId: "ben" } });
  await warten(() => lesen("chatKnopf.dataset.ungelesen === '1'"));
  pruefe("Eingeklappter Chat zählt ungelesene Nachrichten", await lesen("chatKnopf.dataset.ungelesen"), "1");

  sendenVerzoegern = true;
  await lesen("chatEingabe.value = 'Alter Entwurf'; chatForm.requestSubmit()");
  await warten(() => sendenAbschliessen !== null);
  fenster.webContents.send("spieler:chat", { type: "status", active: true, connected: true, room: "raum-b", messages: [{ id: "b1", name: "Clara", text: "Neuer Raum", at: 3, deviceId: "clara" }] });
  await warten(() => lesen("chatListe.querySelector('.chatText')?.textContent === 'Neuer Raum'"));
  pruefe("Ein anderer Raum setzt Chatverlauf und Zähler zurück", await lesen("[chatListe.querySelector('.chatText').textContent, chatKnopf.dataset.ungelesen || '0']"), ["Neuer Raum", "0"]);
  pruefe("Ein Entwurf wird nicht in den neuen Raum übernommen", await lesen("chatEingabe.value"), "");
  await lesen("chatEingabe.value = 'Neuer Entwurf'");
  sendenAbschliessen({ ok: true });
  await warten(() => lesen("!chatSenden.disabled"));
  pruefe("Eine alte Sendebestätigung löscht keinen neuen Entwurf", await lesen("chatEingabe.value"), "Neuer Entwurf");

  const verlauf = Array.from({ length: 60 }, (_, i) => ({ id: 'b' + (i + 2), name: 'Anna', text: 'Nachricht ' + i, at: 1735732800000 + i }));
  fenster.webContents.send("spieler:chat", { type: "status", active: true, connected: true, room: "raum-b", messages: verlauf });
  await warten(() => lesen("chatListe.children.length === 61"));
  await lesen("chatKnopf.click(); chatListe.scrollTop = 25; window.__ersteChatzeile = chatListe.firstElementChild");
  const scroll = await lesen("chatListe.scrollTop");
  fenster.webContents.send("spieler:chat", { type: "status", active: true, connected: true, room: "raum-b", messages: verlauf });
  await pause(80);
  pruefe("Statusmeldungen erhalten DOM und Leseposition", await lesen("[chatListe.firstElementChild === window.__ersteChatzeile, chatListe.scrollTop]"), [true, scroll]);

  await lesen("schichtenZeigen()");
  await pause(3000);
  pruefe("Offener Chat behaelt Mauszeiger und Bedienung", await lesen("[leiste.classList.contains('weg'), getComputedStyle(chatEingabe).cursor === 'none']"), [false, false]);
  fenster.webContents.send("spieler:chat", { type: "status", active: false, connected: false, room: "", messages: [] });
  await warten(() => lesen("chatEingabe.disabled"));
  pruefe("Ohne aktive Runde bleibt der Pfeil erreichbar und erklaert den Chatstatus", await lesen("[chatKnopf.hidden, chatSenden.disabled, chatStatus.textContent.includes('keine Watchparty')]"), [false, true, true]);

  // Rechts das ganze Freunde-Menue.
  await lesen("if (!chatPanel.hidden) chatZu.click()");
  pruefe("Der Pfeil rechts zeigt, dass etwas wartet, das Menue ist zu", await lesen("[freundeKnopf.dataset.ungelesen, freundePanel.open, freundeKnopf.getBoundingClientRect().right === innerWidth]"), ["2", false, true]);
  await lesen("freundeKnopf.click()");
  await warten(() => lesen("freundePanel.querySelectorAll('.teil-liste .profil-mensch').length === 2"));
  const zeilen = "[...freundePanel.querySelectorAll('.teil-liste .profil-mensch')].map((k) => [k.querySelector('strong').textContent, k.querySelector('small').textContent, [...k.querySelectorAll('.profil-mensch-knoepfe button')].map((b) => b.textContent).join('/')])";
  pruefe("Wer da ist, was er schaut und was geht; Namen bleiben Text", await lesen(`[freundePanel.querySelectorAll('strong b').length, ${zeilen}]`),
    [0, [["<b>David</b>", "Schaut gerade Bleach · S1 F3", "Mitschauen fragen/Einladen"], ["Mia", "Offline", ""]]]);
  pruefe("Das ganze Menue ohne Profile, und der Film bleibt bedienbar", await lesen("[[...freundePanel.querySelectorAll('.profil-reiter button')].map((b) => b.textContent), Boolean(freundePanel.querySelector('.teil-code strong')), freundePanel.querySelectorAll('.teil-freunde input').length, freundePanel.matches(':modal'), document.querySelectorAll('.profil-tor').length, Math.round(freundePanel.getBoundingClientRect().right) === innerWidth, freundePanel.getBoundingClientRect().height === innerHeight]"),
    [["Freunde", "Erfolge"], true, 3, false, 0, true, true]);
  const druecken = (text) => lesen(`[...freundePanel.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.startsWith(${JSON.stringify(text)})).click()`);
  const meldung = (text) => warten(() => lesen(`freundePanel.querySelector('.profil-meldung').textContent.includes(${JSON.stringify(text)})`));
  await druecken("Einladen");
  await meldung("nicht erreichbar");
  await druecken("Mitschauen fragen");
  await meldung("Gefragt.");
  await druecken("<b>David</b>");
  await warten(() => lesen("Boolean(freundePanel.querySelector('.profil-nachricht p'))"));
  pruefe("Ein Chat ist nur dieser Chat und reicht bis unten", await lesen(`(() => {
    const sichtbar = (s) => [...freundePanel.querySelectorAll(s)].filter((k) => k.offsetParent).length;
    const form = freundePanel.querySelector('.profil-schreiben').getBoundingClientRect();
    return [sichtbar('.profil-mensch'), sichtbar('.profil-reiter'), sichtbar('.teil-code'), freundePanel.querySelector('.profil-nachricht p').textContent, form.bottom <= innerHeight && form.bottom > innerHeight - 90, document.activeElement.matches('.profil-schreiben textarea')];
  })()`), [1, 0, 0, "<i>na</i>", true, true]);
  await lesen("(() => { const f = document.activeElement; f.value = 'halb getippt'; f.setSelectionRange(4, 4); })()");
  freundVerlauf.push({ id: "3", art: "text", eigen: false, text: "noch da?", at: Date.now() });
  freundeMehr = (stand) => { stand.fragenMit = [{ id: "m", von: { id: "m", name: "Mia", farbe: "" }, titel: "" }]; };
  fenster.webContents.send("spieler:freunde", freundeStand());
  await warten(() => lesen("freundePanel.querySelectorAll('.profil-nachricht').length === 2"));
  pruefe("Eine Anfrage steht oben, das halb Getippte bleibt samt Schreibmarke", await lesen("(() => { const f = freundePanel.querySelector('.profil-schreiben textarea'); return [freundePanel.querySelector('.teil-einladungen small').textContent, f.value, f === document.activeElement, f.selectionStart, freundeKnopf.dataset.ungelesen]; })()"), ["Möchte mitschauen", "halb getippt", true, 4, "3"]);
  await lesen("freundePanel.querySelector('.profil-schreiben').requestSubmit()");
  await warten(() => lesen("freundePanel.querySelectorAll('.profil-nachricht').length === 3 && freundePanel.querySelector('.profil-schreiben textarea').value === ''"));
  await druecken("Annehmen");
  await warten(() => freundeTaten.some(([kanal]) => kanal === "freunde:mitantwort"));
  pruefe("Jeder Knopf schickt genau seinen Auftrag", freundeTaten.filter(([kanal]) => kanal !== "freunde:seite"), [["freunde:einladen", "d", ""], ["freunde:mitschauen", "d"], ["freunde:schreiben", "d", "halb getippt"], ["freunde:mitantwort", "m", true]]);
  await lesen("schichtenZeigen()");
  await pause(3000);
  pruefe("Bei offenem Menue bleibt die Bedienung stehen", await lesen("leiste.classList.contains('weg')"), false);
  freundeMehr = (stand) => { stand.freunde.freunde[0].zusammen = true; };
  fenster.webContents.send("spieler:freunde", freundeStand());
  await warten(() => lesen("freundePanel.querySelector('.teil-person small').textContent.includes('Ihr schaut zusammen')"));
  pruefe("Wer schon mitschaut, wird nicht noch einmal gefragt", await lesen("[...freundePanel.querySelectorAll('.teil-person button, .teil-liste button')].some((b) => /Mitschauen|inladen/.test(b.textContent))"), false);
  const escape = "freundePanel.querySelector('.profil-zu').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))";
  pruefe("Escape geht erst zur Liste zurueck, dann zu", await lesen(`(async () => {
    ${escape}; const liste = [freundePanel.open, Boolean(freundePanel.querySelector('.teil-liste').offsetParent), Boolean(freundePanel.querySelector('.profil-reiter').offsetParent)];
    ${escape}; await new Promise((f) => setTimeout(f, 100));
    return [liste, freundePanel.open, document.activeElement === freundeKnopf];
  })()`), [[true, true, true], false, true]);

  console.log(`${anzahl}/${anzahl} bestanden`);
}).then(() => beenden(0), (fehler) => beenden(1, fehler));

function beenden(code, fehler) {
  if (fehler) console.error("FAIL  " + (fehler.stack || fehler.message));
  clearTimeout(frist);
  fenster?.destroy();
  app.exit(code);
}
