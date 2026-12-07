"use strict";

const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "elfix-reihenziehen-")));
app.disableHardwareAcceleration();
let fenster;
const frist = setTimeout(() => beenden(1, Error("Reihenziehen timeout")), 20000);
function beenden(code, fehler) {
  clearTimeout(frist);
  if (fehler) console.error(fehler);
  fenster?.destroy();
  app.exit(code);
}

app.whenReady().then(async () => {
  fenster = new BrowserWindow({ show: false, width: 1100, height: 720,
    webPreferences: { backgroundThrottling: false, sandbox: true } });
  fenster.setOpacity(0);
  fenster.showInactive();
  fenster.webContents.on("console-message", event => {
    if (event.level === "error") console.error(event.message);
  });
  const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8").replace(/\r/g, "");
  const anfang = renderer.indexOf("function reihenZiehenEinrichten() {");
  assert(anfang >= 0, "Drag-Initialisierung vorhanden");
  const ende = renderer.indexOf("\n}\n", anfang) + 2;
  const funktion = renderer.slice(anfang, ende);
  await fenster.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html>
    <style>body{margin:20px}.favorite-rail{display:flex;width:680px;overflow-x:auto;gap:12px}
    .favorite-card{flex:0 0 220px;height:180px}.favorite-card img{width:80px;height:80px}
    .unten{margin-top:20px}</style>
    <div class="favorite-rail" id="rail"></div><button class="unten" id="aussen">Außen</button>`));
  const lesen = code => fenster.webContents.executeJavaScript(code).catch(error => {
    console.error("Renderer-Aufruf:", code.slice(0, 180)); throw error;
  });
  await lesen(`(() => {
    const style = document.createElement('style');
    style.textContent = ${JSON.stringify(fs.readFileSync(path.join(__dirname, "../src/renderer/styles.css"), "utf8"))};
    document.head.prepend(style);
    window.klicks = 0; window.menue = 0;
    for (let i=0;i<8;i++) {
      const card = document.createElement('button'); card.className='favorite-card';
      card.innerHTML='<img draggable="true" alt="Poster"><strong>Film '+i+'</strong>';
      card.addEventListener('click',()=>window.klicks++); rail.append(card);
    }
    const menu = document.createElement('button'); menu.textContent='…';
    menu.id='menue'; menu.addEventListener('click',event=>{event.stopPropagation();window.menue++}); rail.firstChild.append(menu);
    const select = document.createElement('select'); select.id='auswahl';
    select.innerHTML='<option>Raum A</option><option>Raum B</option>'; rail.append(select);
  })()`);
  await lesen(`const REIHEN = '.favorite-rail, .home-provider-grid'; ${funktion}; reihenZiehenEinrichten();`);
  const frame = () => lesen("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  const punkt = selector => lesen(`(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
  const maus = (type, x, y, zusatz = {}) => fenster.webContents.sendInputEvent({ type, x, y, ...zusatz });
  const ziehen = async (start, dx, dy = 0, button = "left") => {
    maus("mouseMove", start.x, start.y);
    maus("mouseDown", start.x, start.y, {button,clickCount:1});
    for (let i=1;i<=8;i++) {
      maus("mouseMove", Math.round(start.x+dx*i/8), Math.round(start.y+dy*i/8),
        {button,modifiers:[button === "left" ? "leftButtonDown" : "rightButtonDown"]});
      await frame();
    }
    maus("mouseUp", start.x+dx, start.y+dy, {button,clickCount:1});
    await frame();
  };
  await frame();
  let start = await punkt(".favorite-card:nth-child(2) strong");
  await ziehen(start, -220);
  assert(await lesen("rail.scrollLeft > 100"), "Gedrückte linke Maustaste zieht die Reihe");
  assert.equal(await lesen("klicks"), 0, "Ziehen öffnet keinen Film");
  assert.equal(await lesen("rail.classList.contains('is-gezogen')"), false, "Loslassen beendet Ziehen");
  await lesen("rail.scrollLeft=0"); await frame();
  start = await punkt(".favorite-card strong");
  await ziehen(start, 2);
  assert.equal(await lesen("klicks"), 1, "Kleines Mauszittern bleibt ein Klick");
  await ziehen(start, -90, 0, "right");
  assert(await lesen("rail.scrollLeft <= 2"), "Rechte Maustaste zieht nicht");
  await ziehen(start, 0, 70);
  assert(await lesen("rail.scrollLeft <= 2"), "Vertikale Bewegung zieht nicht seitwärts");
  await ziehen(await punkt(".favorite-card:nth-child(2) img"), -220);
  assert(await lesen("rail.scrollLeft > 80"), "Auch vom Bild aus ziehen statt HTML-Bilddrag");
  assert.equal(await lesen("klicks"), 1, "Bilddrag öffnet keinen Film");
  await lesen("rail.scrollLeft=0"); await frame();
  await ziehen(await punkt("#menue"), 0);
  assert.equal(await lesen("menue"), 1, "Kartenmenü bleibt anklickbar");
  const before = await lesen("rail.scrollLeft");
  start = await punkt(".favorite-card strong");
  maus("mouseDown",start.x,start.y,{button:"left",clickCount:1});
  maus("mouseMove",start.x-90,start.y,{button:"left",modifiers:["leftButtonDown"]}); await frame();
  await lesen("window.dispatchEvent(new Event('blur'))");
  assert.equal(await lesen("rail.classList.contains('is-gezogen')"), false, "Fokusverlust räumt Dragzustand auf");
  maus("mouseUp",start.x-90,start.y,{button:"left",clickCount:1});
  await lesen("rail.scrollLeft=0; rail.firstChild.click()");
  assert.equal(await lesen("klicks"), 2, "Tastatur-/programmgesteuerter Klick bleibt nach Drag möglich");
  // Dynamisch nachgeladene Kartenreihen brauchen keine erneute Initialisierung.
  await lesen("const neu=rail.cloneNode(true);neu.id='neu';document.body.append(neu);neu.scrollLeft=0");
  await frame();
  await ziehen(await punkt("#neu .favorite-card:nth-child(2) strong"), -220);
  assert(await lesen("neu.scrollLeft > 70"), "Später aufgebaute Reihen lassen sich ziehen");
  assert(before <= 2);
  console.log("OK Reihenziehen: echte Mauseingaben, Klickschutz, Menüs, Bilder, Fokusverlust, dynamische Reihen");
  beenden(0);
}).catch(error => beenden(1, error));
