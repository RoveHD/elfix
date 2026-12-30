"use strict";

const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "elfix-wrapped-raumauswahl-")));
app.disableHardwareAcceleration();
let fenster;
const frist = setTimeout(() => beenden(1, Error("Raumauswahl timeout")), 15000);
function beenden(code, fehler) {
  clearTimeout(frist);
  if (fehler) console.error(fehler);
  fenster?.destroy();
  app.exit(code);
}
app.whenReady().then(async () => {
  fenster = new BrowserWindow({ show: false, width: 900, height: 600,
    webPreferences: { sandbox: true, backgroundThrottling: false } });
  fenster.setOpacity(0);
  fenster.showInactive();
  const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8").replace(/\r/g, "");
  const funktionen = ["wrappedPartyKnopf", "wrappedPartyKnoepfe"].map(name => {
    const anfang = renderer.indexOf(`function ${name}(`);
    assert(anfang >= 0);
    return renderer.slice(anfang, renderer.indexOf("\n}\n", anfang) + 2);
  }).join("\n");
  await fenster.loadURL("data:text/html;charset=utf-8," + encodeURIComponent("<!doctype html><div id='stage'></div>"));
  const lesen = code => fenster.webContents.executeJavaScript(code);
  await lesen(`const style=document.createElement('style');style.textContent=${JSON.stringify(fs.readFileSync(path.join(__dirname, "../src/renderer/styles.css"), "utf8"))};document.head.append(style);
    let raeume=[],wechsel=[],geteilt=[],zurueck=0,blaettern=0; const wrappedJahr=2025;
    const watchpartyRaumcodes=()=>raeume;
    const wrappedPartyOeffnen=async(jahr,raum)=>wechsel.push({jahr,raum});
    const api={wrappedPartyShare:async(jahr)=>{geteilt.push(jahr);return true},wrappedPartyWithdraw:async()=>zurueck++};
    const showToast=()=>{}; const raumName=(code)=>code;
    ${funktionen}
    const zeichnen=(liste,raum,geteilt=false)=>{raeume=liste;stage.replaceChildren(wrappedPartyKnoepfe({room:raum,geteilt}))};
    stage.addEventListener('click',()=>blaettern++);
    stage.addEventListener('keydown',()=>blaettern++);
  `);
  await lesen("zeichnen(['Bangus'],'Bangus')");
  assert.equal(await lesen("stage.querySelectorAll('select').length"), 0);
  assert.equal(await lesen("stage.querySelectorAll('button').length"), 1, "Ein Raum: nur Teilen");
  await lesen("zeichnen(['Bangus','Gummikäse'],'Bangus',true)");
  assert.equal(await lesen("stage.querySelectorAll('select').length"), 0);
  assert.equal(await lesen("stage.lastChild.lastChild.textContent"), "Raum Gummikäse");
  await lesen("stage.lastChild.lastChild.click()");
  assert.deepEqual(await lesen("wechsel.pop()"), {jahr:2025,raum:"Gummikäse"});
  await lesen("zeichnen(['Bangus','Gummikäse','Kino'],'Gummikäse')");
  assert.deepEqual(await lesen("[...stage.querySelector('select').options].map(o=>o.value)"), ["Bangus","Gummikäse","Kino"]);
  assert.equal(await lesen("stage.querySelector('select').value"), "Gummikäse");
  assert(await lesen("!!stage.querySelector('select').getAttribute('aria-label')"), "Zugängliche Beschriftung");
  await lesen(`const auswahl=stage.querySelector('select');
    auswahl.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    for(const key of ['ArrowLeft','ArrowRight',' ']) auswahl.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    auswahl.value='Kino';auswahl.dispatchEvent(new Event('change',{bubbles:true}));`);
  assert.equal(await lesen("blaettern"), 0, "Raumauswahl blättert keine Rückblickkarte weiter");
  assert.deepEqual(await lesen("wechsel.pop()"), {jahr:2025,raum:"Kino"}, "Raumwechsel erhält Rückblickjahr");
  await lesen("stage.querySelector('button').click()");
  assert.deepEqual(await lesen("geteilt"), [2025]);
  await lesen("zeichnen(['Bangus','Gummikäse','Kino'],'Kino',true);stage.querySelector('button').click()");
  assert.equal(await lesen("zurueck"), 1);
  await lesen("zeichnen(['Bangus','Bangus','Kino'],'Bangus')");
  assert.equal(await lesen("stage.querySelectorAll('select').length"), 0, "Duplikate zählen nicht als eigener Raum");
  await lesen("zeichnen(['Bangus','Kino'],'Aktiv')");
  assert.equal(await lesen("stage.querySelector('select').value"), "Aktiv", "Aktiver Raum bleibt bei abweichender Raumliste sichtbar");
  for (const breite of [360,900]) {
    fenster.setSize(breite,600);
    await lesen("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    assert(await lesen(`innerWidth <= ${breite} && innerWidth >= ${breite - 50}`), "Fensterbreite wurde tatsächlich übernommen");
    assert(await lesen("stage.querySelector('select').getBoundingClientRect().right <= innerWidth"), "Auswahl passt in schmales und breites Fenster");
  }
  if (process.env.ELFIX_RAUMAUSWAHL_SCREENSHOT) {
    await lesen("zeichnen(['Bangus','Gummikäse','Kino'],'Bangus',true)");
    await lesen("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    fs.writeFileSync(process.env.ELFIX_RAUMAUSWAHL_SCREENSHOT, (await fenster.webContents.capturePage()).toPNG());
  }
  console.log("OK Rückblick-Raumauswahl: 1/2/3 Räume, aktive Auswahl, Jahr, Klick/Tastatur, Teilen/Zurückziehen, schmale Fenster");
  beenden(0);
}).catch(error => beenden(1,error));
