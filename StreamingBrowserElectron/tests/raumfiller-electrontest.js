"use strict";

// Echter Player und sandboxed Preload. Raumzustand kommt ausschliesslich per IPC;
// fuer Weiter wird nur die aktuelle Auftrags-ID, keine lokale Ziel-URL gesendet.
const { app, BrowserWindow, ipcMain } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const profil = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-raumfiller-ui-"));
app.setPath("userData", profil);
app.disableHardwareAcceleration();
let fenster;
const frist = setTimeout(() => ende(1, Error("Raum-Filler-Player blieb stehen")), 30000);
async function warten(test) {
  const bis = Date.now() + 6000;
  while (Date.now() < bis) {
    if (await test()) return;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw Error("Erwarteter Playerzustand fehlt");
}
function ende(code, error) {
  if (error) console.error(error.stack || error);
  clearTimeout(frist); fenster?.destroy(); app.exit(code);
}
app.whenReady().then(async () => {
  const wav = Buffer.alloc(44 + 8000 * 20, 128);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(wav.length - 44, 40);
  const medium = path.join(profil, "folge.wav"); fs.writeFileSync(medium, wav);
  const auftrag = { id: 41, adresse: pathToFileURL(medium).href, typ: "datei", titel: "Raum-Test",
    url: "https://aniworld.to/anime/stream/test/staffel-1/episode-1", runde: true, rundeHost: false,
    rundeFillerVerfuegbar: true, fillerUeberspringen: false, weiterZaehler: 0,
    naechste: { url: "https://aniworld.to/anime/stream/test/staffel-1/episode-2", beschriftung: "Folge 2" } };
  const schalter = [], weiter = [], manuell = [];
  let antwort;
  ipcMain.on("spieler:bereit", event => event.sender.send("spieler:auftrag", auftrag));
  ipcMain.on("spieler:fehler", () => {});
  ipcMain.handle("spieler:folgen", () => null);
  ipcMain.handle("spieler:chat-status", () => ({ active: false, messages: [] }));
  ipcMain.handle("spieler:filler-ueberspringen", (_event, ...werte) => {
    schalter.push(werte); return new Promise(resolve => { antwort = resolve; });
  });
  ipcMain.handle("spieler:naechste", (_event, ...werte) => { weiter.push(werte); return { ok: true, wartetAufRunde: true }; });
  ipcMain.handle("spieler:wechseln", (_event, url) => { manuell.push(url); return { ok: true }; });
  fenster = new BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: {
    preload: path.join(__dirname, "../src/spieler-preload.js"), sandbox: true, contextIsolation: true,
    nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required"
  } });
  fenster.webContents.setAudioMuted(true);
  await fenster.loadFile(path.join(__dirname, "../src/renderer/spieler.html"));
  const lesen = code => fenster.webContents.executeJavaScript(code);
  await warten(() => lesen("auftrag?.id === 41 && bild.readyState >= 2"));
  await lesen("bild.pause()");
  assert.deepEqual(await lesen("[fillerKnopf.hidden,fillerKnopf.getAttribute('aria-pressed'),binHost]"), [false, "false", false]);
  await lesen("fillerKnopf.click(); fillerKnopf.click()");
  await warten(() => Boolean(antwort));
  assert.deepEqual(schalter, [[41, true]], "Auch ein Gast kann fuer den Raum umschalten; Doppelklick sendet nur einmal");
  assert.equal(await lesen("fillerKnopf.disabled"), true);
  fenster.webContents.send("spieler:filler-einstellung", { runde: true, rundeFillerVerfuegbar: true, fillerUeberspringen: true });
  await warten(() => lesen("fillerKnopf.getAttribute('aria-pressed') === 'true'"));
  antwort({ ok: true });
  await warten(() => lesen("!fillerKnopf.disabled"));
  assert.equal(await lesen("auftrag.fillerUeberspringen"), true, "Live-Raumzustand ueberlebt einen Quellenneustart");
  fenster.webContents.send("spieler:filler-einstellung", { runde: true, rundeFillerVerfuegbar: true, fillerUeberspringen: false });
  await warten(() => lesen("fillerKnopf.getAttribute('aria-pressed') === 'false'"));
  await lesen("knopfWeiter.click()");
  await warten(() => weiter.length === 1);
  assert.deepEqual(weiter[0], [41], "Weiter sendet eine Absicht statt des moeglicherweise veralteten lokalen Filler-Ziels");
  await lesen("wechselLaeuft=false; document.activeElement?.blur()");
  fenster.webContents.sendInputEvent({ type: "keyDown", keyCode: "N" });
  fenster.webContents.sendInputEvent({ type: "keyUp", keyCode: "N" });
  await warten(() => weiter.length === 2);
  fenster.webContents.send("spieler:steuern", { tun: "weiter-fehler", auftragId: 40, grund: "Alter Raumwechsel" });
  await lesen("new Promise(resolve=>requestAnimationFrame(resolve))");
  assert.equal(await lesen("fehlerKasten.hidden"), true, "Alter Raumwechsel darf den aktuellen Auftrag nicht stoeren");
  fenster.webContents.send("spieler:steuern", { tun: "weiter-fehler", auftragId: 41, grund: "Keine nächste Folge vorhanden" });
  await warten(() => lesen("!fehlerKasten.hidden && !wechselLaeuft"));
  assert.equal(await lesen("fehlerKasten.textContent.includes('Keine nächste Folge vorhanden')"), true,
    "Asynchron abgelehnter Raumwechsel beendet den Pufferzustand mit sichtbarem Fehler");
  await lesen("knopfWeiter.click()");
  await warten(() => weiter.length === 3);
  fenster.webContents.send("spieler:steuern", { tun: "runde", auftragId: 41, aktiv: false });
  await warten(() => lesen("!inRunde && !raumWeiterAnfrage"));
  assert.equal(await lesen("puffer.hidden"), true, "Raum verlassen bricht ausstehenden Next-Puffer ab");
  fenster.webContents.send("spieler:steuern", { tun: "weiter-fehler", auftragId: 41, grund: "Spaeter alter Raumfehler" });
  await lesen("new Promise(resolve=>requestAnimationFrame(resolve))");
  assert.equal(await lesen("fehlerKasten.hidden"), true, "Spaeter Nextfehler stoert nach Raumverlassen nicht die private Wiedergabe");
  await lesen("wechselLaeuft=false; void folgeWechseln('https://aniworld.to/anime/stream/test/staffel-1/episode-2')");
  await warten(() => manuell.length === 1);
  assert.equal(manuell[0], auftrag.naechste.url, "Manuelle Folgenauswahl darf Filler weiterhin ausdruecklich oeffnen");
  await lesen("wechselLaeuft=false; fillerKnopf.click()");
  await warten(() => schalter.length === 2);
  antwort({ ok: false, grund: "Verbindung unterbrochen" });
  await warten(() => lesen("!fillerHinweis.hidden"));
  assert.equal(await lesen("fillerKnopf.getAttribute('aria-pressed')"), "false", "Fehler behauptet keine erfolgte Raum-Aenderung");
  assert.equal(await lesen("fillerHinweis.textContent"), "Verbindung unterbrochen");
  for (const breite of [1280, 420]) {
    fenster.setContentSize(breite, 720);
    await warten(() => lesen(`innerWidth === ${breite}`));
    assert(await lesen(`(() => {
      const a=upscalingKnopf.getBoundingClientRect(), b=fillerKnopf.getBoundingClientRect();
      // Seit 10.12.2026: Filler links, dann Upscaling, dann die Upscaling-Wahl.
      const c=document.getElementById("upscalingZiel").getBoundingClientRect(), m=document.getElementById("upscalingMethodeWahl").getBoundingClientRect();
      return b.width>0 && b.left>=0 && a.right<=innerWidth && c.right<=innerWidth
        && (b.right<=a.left || b.bottom<=a.top) && (a.right<=m.left || a.bottom<=m.top) && (m.right<=c.left || m.bottom<=c.top);
    })()`), "Filler, Upscaling, Methode und Aufloesung nebeneinander ohne Ueberlappung");
  }
  if (process.env.ELFIX_RAUMFILLER_SCREENSHOT) {
    await lesen("schichtenZeigen(); fillerHinweis.hidden=true");
    await lesen("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    fs.writeFileSync(process.env.ELFIX_RAUMFILLER_SCREENSHOT, (await fenster.webContents.capturePage()).toPNG());
  }
  for (const zustand of [{ runde: false, rundeFillerVerfuegbar: true }, { runde: true, rundeFillerVerfuegbar: false }]) {
    fenster.webContents.send("spieler:filler-einstellung", { ...zustand, fillerUeberspringen: false });
    await warten(() => lesen("fillerKnopf.hidden"));
    assert.equal(await lesen("getComputedStyle(fillerKnopf).display"), "none", "Privat/alter Relay zeigt keinen wirkungslosen Schalter");
    await lesen("fillerKnopf.click()");
  }
  assert.equal(schalter.length, 2, "Versteckter Schalter sendet keine Anfrage");
  console.log("OK Raum-Filler: Gastschalter, Live-Zustand, Fehler, Next-Intent, manuelle Wahl, Desktop/schmales Layout und alter Relay");
}).then(() => ende(0), error => ende(1, error));
