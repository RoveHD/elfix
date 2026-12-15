"use strict";

// Das ELFIX-Intro im echten Player (spieler.html): einmal je neuer Folge,
// nicht bei Hosterwechsel, die Folge wartet darauf, der Knopf oben rechts
// schaltet es ab. Aufruf:
//   electron tests/elfixintro-electrontest.js
const { app, BrowserWindow, ipcMain } = require("electron");
const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const profil = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-intro-"));
app.setPath("userData", profil);
app.disableHardwareAcceleration();
let anzahl = 0;
const frist = setTimeout(() => beenden(1, Error("Intro-Pruefung blieb stehen")), 60000);
const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
const pruefe = (name, ist, soll) => {
  assert.deepEqual(ist, soll, name);
  anzahl += 1;
  console.log(`OK    ${name}`);
};
const warten = async (test, ms = 8000) => {
  const ende = Date.now() + ms;
  while (Date.now() < ende) {
    if (await test()) return;
    await pause(40);
  }
  throw Error("Playerzustand blieb aus");
};

function beenden(code, fehler) {
  clearTimeout(frist);
  if (fehler) console.error(fehler);
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch { /* Electron haelt das Profil noch */ }
  app.exit(code);
}

app.whenReady().then(async () => {
  const daten = Buffer.alloc(45 * 8000, 128);
  const wav = Buffer.alloc(44 + daten.length);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36);
  wav.writeUInt32LE(daten.length, 40); daten.copy(wav, 44);
  const datei = path.join(profil, "folge.wav");
  fs.writeFileSync(datei, wav);
  const folge = (n, mehr = {}) => ({ id: n, adresse: pathToFileURL(datei).href, typ: "datei", titel: "Bleach",
    url: `https://aniworld.to/anime/stream/bleach/staffel-1/episode-${n}`, weiterZaehler: 0, hosterliste: [], elfixIntro: true, ...mehr });
  let aus = 0;
  ipcMain.on("spieler:bereit", (ereignis) => ereignis.sender.send("spieler:auftrag", folge(1)));
  ipcMain.on("spieler:fehler", (_ereignis, text) => { throw Error(text); });
  ipcMain.handle("spieler:folgen", async () => null);
  ipcMain.handle("spieler:chat-status", async () => ({ active: false, messages: [] }));
  ipcMain.handle("spieler:intro-aus", () => { aus += 1; return true; });

  const fenster = new BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: {
    preload: path.join(__dirname, "../src/spieler-preload.js"), contextIsolation: true,
    sandbox: true, nodeIntegration: false, backgroundThrottling: false,
    autoplayPolicy: "no-user-gesture-required"
  } });
  fenster.webContents.setAudioMuted(true);
  await fenster.loadFile(path.join(__dirname, "../src/renderer/spieler.html"));
  const lesen = (code) => fenster.webContents.executeJavaScript(code);
  const auftrag = (a) => fenster.webContents.send("spieler:auftrag", a);

  await warten(() => lesen("!elfixIntro.hidden"));
  pruefe("Neue Folge: das Intro liegt ueber dem Player", await lesen("[elfixIntro.hidden, introAktiv]"), [false, true]);
  await warten(() => lesen("!elfixIntroBild.paused && elfixIntroBild.currentTime > 0.2"));
  pruefe("Das Intro-Video spielt (Datei aus den App-Daten, CSP erlaubt sie)", await lesen("elfixIntroBild.readyState >= 2"), true);
  await warten(() => lesen("bild.readyState >= 2"));
  await lesen("bild.play().catch(() => {})");
  await pause(300);
  pruefe("Die fertige Folge wartet, solange das Intro laeuft", await lesen("[bild.paused, introHaelt]"), [true, true]);
  await warten(() => lesen("elfixIntro.hidden"), 9000);
  await warten(() => lesen("!bild.paused"));
  pruefe("Nach dem Intro laeuft die Folge von selbst", await lesen("[introAktiv, bild.paused]"), [false, false]);

  // Hosterwechsel / Neuladen derselben Folge: kein zweites Intro.
  auftrag(folge(1, { id: 2 }));
  await pause(400);
  pruefe("Dieselbe Folge noch einmal: kein Intro", await lesen("[elfixIntro.hidden, introAktiv]"), [true, false]);

  // Naechste Folge: Intro, Klick aufs Bild ueberspringt nur.
  auftrag(folge(2, { id: 3 }));
  await warten(() => lesen("introAktiv"));
  await lesen("elfixIntro.click()");
  await warten(() => lesen("elfixIntro.hidden"));
  pruefe("Klick aufs Intro ueberspringt es, ohne es abzuschalten", [await lesen("introAktiv"), aus], [false, 0]);

  // Der Knopf oben rechts schaltet ab.
  auftrag(folge(3, { id: 4 }));
  await warten(() => lesen("introAktiv"));
  const lage = await lesen(`(() => { const r = elfixIntroAus.getBoundingClientRect(); return [r.right > innerWidth - 60, r.top < 60]; })()`);
  pruefe("Der Knopf sitzt oben rechts", lage, [true, true]);
  await lesen("elfixIntroAus.click()");
  await warten(() => lesen("elfixIntro.hidden"));
  pruefe("Knopf: Intro weg und dauerhaft abgeschaltet", [await lesen("introAktiv"), aus], [false, 1]);

  // Abgeschaltet (so kommt der naechste Auftrag von main): kein Intro mehr.
  auftrag(folge(4, { id: 5, elfixIntro: false }));
  await pause(500);
  pruefe("Abgeschaltet: keine weitere Folge mit Intro", await lesen("[elfixIntro.hidden, introAktiv]"), [true, false]);

  // In der Watchparty haelt das Intro nichts auf.
  auftrag(folge(5, { id: 6 }));
  await warten(() => lesen("introAktiv"));
  await lesen("inRunde = true; bild.play().catch(() => {})");
  await warten(() => lesen("elfixIntro.hidden"));
  pruefe("In der Runde beendet der Start das Intro statt zu warten", await lesen("[introAktiv, introHaelt]"), [false, false]);

  console.log(`${anzahl}/${anzahl} bestanden`);
  beenden(0);
}).catch((fehler) => beenden(1, fehler));
