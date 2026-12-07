"use strict";

const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const profil = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-wrappedmusik-"));
app.setPath("userData", profil);
app.disableHardwareAcceleration();
let fenster;
const frist = setTimeout(() => beenden(1, Error("Wrapped-Musik timeout")), 20000);
function beenden(code, fehler) {
  clearTimeout(frist);
  if (fehler) console.error(fehler);
  fenster?.destroy();
  app.exit(code);
}
async function warten(pruefen) {
  const ende = Date.now() + 4000;
  while (Date.now() < ende) {
    if (await pruefen()) return;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw Error("Erwarteter Audiozustand fehlt");
}

app.whenReady().then(async () => {
  // Echte decodierbare Audiodatei; der isolierte Client bleibt stumm.
  const wav = Buffer.alloc(44 + 8000 * 4, 128);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  const audio = path.join(profil, "opening.wav"); fs.writeFileSync(audio, wav);
  const html = path.join(profil, "index.html");
  fs.writeFileSync(html, '<!doctype html><audio id="wrappedTon"></audio><button id="wrappedTonKnopf" class="is-hidden"></button>');
  fenster = new BrowserWindow({ show: false, webPreferences: {
    sandbox: true, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required"
  } });
  fenster.webContents.setAudioMuted(true);
  fenster.setOpacity(0); fenster.showInactive();
  await fenster.loadFile(html);
  const lesen = code => fenster.webContents.executeJavaScript(code);
  const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8").replace(/\r/g, "");
  const musik = renderer.slice(renderer.indexOf("const WRAPPED_TON_LAUT ="), renderer.indexOf("\nfunction wrappedZeigen("));
  assert(musik.includes("function wrappedTonVorladen()"));
  const funktion = name => {
    const start = renderer.indexOf(`function ${name}(`);
    assert(start >= 0);
    return renderer.slice(start, renderer.indexOf("\n}\n", start) + 2);
  };
  await lesen(`const settings={wrapped:{musik:true}}, wrappedModal={open:true};
    let wrappedSeiten=[],wrappedStelle=0,anfragen=[],offen=new Map();
    const basis=${JSON.stringify(pathToFileURL(audio).href)};
    const quelle=titel=>({musik:{titel,gattung:'anime'}});
    const api={getWrappedOpening:async(titel,gattung)=>{
      anfragen.push(titel);
      if(titel.startsWith('Warten')) return new Promise(resolve=>offen.set(titel,resolve));
      if(titel==='Unbekannt') return null;
      return {url:basis+'?'+encodeURIComponent(titel),lied:'Opening '+titel,anime:titel};
    }};
    ${musik}
    ${funktion("wrappedMusikQuelle")}
    ${funktion("wrappedPartySeite")}
    const wrappedText=()=>document.createElement('span'),wrappedPoster=wrappedText,wrappedPartyListe=wrappedText;
    const wrappedSeite=(schluessel,art,teile,musik)=>({schluessel,musik});`);
  assert.deepEqual(await lesen("wrappedPartySeite({schluessel:'geteilt',titel:'Naruto',musik:{titel:'Naruto',gattung:'anime'}},{}).musik"),
    {titel:"Naruto",gattung:"anime"}, "Party-Karten geben die Anime-Musik bis an die Wiedergabe weiter");
  assert.equal(await lesen("wrappedPartySeite({schluessel:'geteilt',titel:'Film',musik:{titel:'Film',gattung:'film'}},{}).musik"), null,
    "Party-Filme bekommen keine Anime-Musik");
  await lesen("wrappedSeiten=[{},quelle('Naruto'),quelle('Bleach')];wrappedTonVorladen()");
  assert.deepEqual(await lesen("anfragen"), ["Naruto"], "Nur der nächste Titel wird vorgeladen");
  assert(await lesen("wrappedTon.paused && !wrappedTon.getAttribute('src')"), "Vorladen spielt nichts vorzeitig ab");
  await lesen("wrappedTonVorladen();wrappedTonVorladen()");
  assert.equal(await lesen("anfragen.length"), 1, "Zahlenkarten laden denselben nächsten Titel nur einmal vor");
  await lesen("settings.wrapped.musik=false;wrappedTonVorladen();settings.wrapped.musik=true");
  assert.equal(await lesen("anfragen.length"), 1, "Deaktivierte Musik verhindert Vorladen");
  await lesen("wrappedTonStarten(quelle('Naruto'))");
  await warten(() => lesen("!wrappedTon.paused && wrappedTon.currentTime > 0.05"));
  assert(await lesen("wrappedTon.readyState >= 2 && wrappedTon.loop"), "Echte Tonspur wird decodiert und abgespielt");
  const vorher = await lesen("wrappedTon.currentTime");
  await lesen("wrappedTonStarten(quelle('Naruto'));wrappedTonStarten({})");
  assert(await lesen(`wrappedTon.currentTime >= ${vorher}`), "Gleicher Titel und Zahlenkarten setzen Musik fort");
  assert.equal(await lesen("anfragen.length"), 2);
  await lesen("void wrappedTonStarten(quelle('Warten-alt'))");
  await lesen("wrappedTonStarten(quelle('Bleach'))");
  await lesen("offen.get('Warten-alt')({url:basis+'?alt',lied:'Alt',anime:'Alt'})");
  assert(await lesen("wrappedTon.src.endsWith('?Bleach')"), "Verspätete Suche überschreibt den aktuellen Titel nicht");
  await lesen("void wrappedTonStarten(quelle('Warten-aus'))");
  await lesen("wrappedTonUmschalten()");
  await lesen("offen.get('Warten-aus')({url:basis+'?aus',lied:'Aus',anime:'Aus'})");
  assert(await lesen("wrappedTon.paused && wrappedTonAus && wrappedTon.src.endsWith('?Bleach')"), "Ausschalten verhindert verspäteten Musikstart");
  const ausAnfragen = await lesen("anfragen.length");
  await lesen("wrappedTonStarten(quelle('One Piece'));wrappedTonVorladen()");
  assert.equal(await lesen("anfragen.length"), ausAnfragen, "Aus bleibt auf folgenden Karten aus");
  await lesen("wrappedTonUmschalten()");
  await warten(() => lesen("!wrappedTon.paused && wrappedTonLaeuft"));
  await lesen("wrappedTonStarten(quelle('Unbekannt'))");
  assert(await lesen("!wrappedTon.paused && wrappedTon.src.endsWith('?Bleach')"), "Ohne Treffer bleibt vorhandene Musik erhalten");
  // play() kann erst nach einem Kartenwechsel antworten.
  await lesen(`let playFertig;const originalPlay=wrappedTon.play.bind(wrappedTon);
    wrappedTon.play=()=>new Promise(resolve=>playFertig=resolve);
    void wrappedTonStarten(quelle('Naruto'))`);
  await lesen("wrappedTon.play=originalPlay;wrappedTonStarten(quelle('One Piece'))");
  await lesen("playFertig()");
  assert(await lesen("wrappedTonKnopf.title.includes('One Piece') && wrappedTonLaeuft"), "Altes play-Ergebnis überschreibt den Musikknopf nicht");
  await lesen("void wrappedTonStarten(quelle('Warten-geschlossen'))");
  await lesen("wrappedModal.open=false;wrappedTonBeenden()");
  await lesen("offen.get('Warten-geschlossen')({url:basis+'?spaet',lied:'Spät',anime:'Spät'})");
  assert(await lesen("wrappedTon.paused && !wrappedTon.getAttribute('src') && wrappedTonKnopf.classList.contains('is-hidden')"), "Schließen beendet Musik und verwirft ausstehende Anfragen");
  console.log("OK Wrapped-Musik: echte Audiowiedergabe, Vorladen, Titelwechsel, Aus/An, fehlende Treffer, überholte Suchen/play(), Schließen");
  beenden(0);
}).catch(error => beenden(1,error));
