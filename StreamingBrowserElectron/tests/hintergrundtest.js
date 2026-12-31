"use strict";

// Fenster zu, Hochrechner laeuft weiter (23.12.2026): "wenn ein anderer die
// Watchparty weiterschaut, hoert man den Sound". Geprueft an den echten
// Funktionen aus main.js, mit nachgestelltem Fenster und Player.
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
const funktion = (name) => {
  const kopf = new RegExp(`^(?:async )?function ${name}\\(`, "m").exec(main);
  assert.ok(kopf, name);
  return main.slice(kopf.index, main.indexOf("\n}\n", kopf.index) + 2);
};
const tick = () => new Promise((fertig) => setImmediate(fertig));

function umgebung({ mini = false, seiteHaengt = false, vollbild = false } = {}) {
  const log = [];
  const ton = { fenster: false, seite: false };
  let sichtbar = true;
  const seite = { webContents: { setAudioMuted: (an) => { ton.seite = an; }, close: () => log.push("seite zu"),
    getURL: () => "https://www.youtube.com/watch?v=abc", send() {} } };
  const c = vm.createContext({
    console: { log() {}, warn: (...a) => log.push(a.join(" ")) }, Promise, Boolean, Date,
    setTimeout: (tun, ms) => { setTimeout(tun, Math.min(ms, 30)); return {}; },
    HINTERGRUND_FRIST_MS: 3000, imHintergrund: false, hintergrundRaeumt: null, hintergrundStart: false,
    elfixBeenden: false, hintergrundAbgabe: null, clearTimeout, updateState: {}, hochrechner: null, HOCHRECHNER_DIR: "x", process: { env: {} },
    hintergrundAuftragSchreiben: () => true, hintergrundDienst: { starten: () => { log.push("dienst"); return true; } },
    hauptfensterBereit: true, isContentFullscreen: vollbild, settings: {}, app: { isReady: () => true, quit: () => log.push("ende") },
    providerViews: new Map([["yt", seite]]), attachedProviderViews: new Set(), webContentsProvider: new Map(),
    providerResumeState: new Map(), providers: [{ id: "yt" }], overlayReasons: new Set(),
    activeProviderId: "yt", activeFavoriteId: "f1", activeView: seite,
    spielerMini: mini, spielerOffen: true,
    mainWindow: {
      isDestroyed: () => false, isMinimized: () => false, isVisible: () => sichtbar, focus() {},
      isFullScreen: () => c.isContentFullscreen, contentView: { removeChildView() {} },
      hide: () => { sichtbar = false; log.push("versteckt"); },
      webContents: { setAudioMuted: (an) => { ton.fenster = an; }, send: (kanal) => log.push(kanal) }
    },
    hauptfensterZeigen: () => { sichtbar = true; c.imHintergrund = false; log.push("gezeigt"); },
    isLiveView: Boolean, finishAutostart() {},
    spielerMiniBehalten: () => c.spielerMini && c.spielerOffen,
    // Wie im Original: der Anbieterseite dahinter gehoert danach wieder der Ton.
    direktSpielerSchliessen: () => { if (c.spielerOffen) { c.spielerOffen = false; ton.seite = false; log.push("player zu"); } },
    leaveContentFullscreen: () => { c.isContentFullscreen = false; c.imHintergrund = false; log.push("vollbild aus"); },
    sprachchatFenster: { schliessen: () => log.push("sprachchat zu") }, sprachsuche: { schliessen: () => log.push("mikrofon zu") },
    hintergrundSymbolZeigen: () => log.push("symbol"), hintergrundSymbolEntfernen() {}, hintergrundErwuenscht: () => true,
    appProtokoll: { schreiben() {} }, sitzungenSchliessen: () => log.push("sitzung zu"),
    syncViewMediaProgress: () => (seiteHaengt ? new Promise(() => {}) : Promise.resolve(log.push("stand gesichert"))),
    pauseProviderForSwitch: async () => {}, stopMediaProgressPolling() {}, folgenWerkbaenkeSchliessen() {},
    sendActiveState() {}, clearBrowserDataPreservingLogin: async () => {}, spielerLageSetzen() {}
  });
  vm.runInContext(["inDenHintergrund", "hintergrundAbgeben", "fensterAusDemHintergrund", "enterHomeMode"].map(funktion).join("\n"), c);
  return { c, log, ton, sichtbar: () => sichtbar };
}

const pruefungen = [];
const pruefe = (name, tun) => pruefungen.push([name, tun]);

pruefe("X schliesst Player und Seite, sichert den Stand und zeigt die Startseite", async () => {
  const { c, log, ton } = umgebung();
  c.inDenHintergrund();
  assert.equal(ton.fenster, true); assert.equal(ton.seite, true); // sofort still
  await c.hintergrundRaeumt;
  for (const schritt of ["player zu", "stand gesichert", "seite zu", "sprachchat zu", "mikrofon zu", "app:zeige-start", "versteckt", "sitzung zu", "dienst", "ende"]) {
    assert.ok(log.includes(schritt), schritt);
  }
  assert.equal(c.activeView, null); assert.equal(c.activeFavoriteId, null); assert.equal(c.providerViews.size, 0);
  assert.equal(c.imHintergrund, true); assert.equal(c.hintergrundRaeumt, null);
});
pruefe("Erst wenn der Fernseher fertig ist, uebernimmt der Dienst und ELFIX endet", async () => {
  const { c, log } = umgebung();
  c.hochrechner = { sitzungen: { size: 1 } };
  c.inDenHintergrund(); await c.hintergrundRaeumt;
  assert.ok(log.includes("symbol")); assert.ok(!log.includes("ende")); assert.ok(!log.includes("dienst"));
  c.hochrechner.sitzungen.size = 0;
  await new Promise((f) => setTimeout(f, 60));
  assert.ok(log.indexOf("dienst") >= 0 && log.indexOf("ende") > log.indexOf("dienst"));
});
pruefe("Ein wartendes Update bekommt keinen Dienst in den Weg", async () => {
  const { c, log } = umgebung(); c.updateState = { downloaded: true };
  c.inDenHintergrund(); await c.hintergrundRaeumt;
  assert.ok(log.includes("ende")); assert.ok(!log.includes("dienst"));
});
pruefe("Tragbar bleibt ELFIX im Infobereich", async () => {
  const { c, log } = umgebung(); c.process.env.PORTABLE_EXECUTABLE_FILE = "E:/ELFIX.exe";
  c.inDenHintergrund(); await c.hintergrundRaeumt;
  assert.ok(log.includes("symbol")); assert.ok(!log.includes("ende"));
});
pruefe("Auch der Mini-Player geht zu", async () => {
  const { c, log } = umgebung({ mini: true });
  c.inDenHintergrund(); await c.hintergrundRaeumt;
  assert.ok(log.includes("player zu")); assert.equal(c.providerViews.size, 0);
});
pruefe("Aus dem Vollbild: bleibt trotzdem im Hintergrund", async () => {
  const { c, log } = umgebung({ vollbild: true });
  c.inDenHintergrund();
  assert.ok(log.includes("vollbild aus")); assert.equal(c.imHintergrund, true);
});
pruefe("Zweites X raeumt nicht noch einmal auf", async () => {
  const { c, log } = umgebung();
  c.inDenHintergrund(); c.inDenHintergrund(); await c.hintergrundRaeumt;
  assert.equal(log.filter((e) => e === "versteckt").length, 1);
});
pruefe("Wiederoeffnen wartet auf das Aufraeumen, auch bei haengender Seite", async () => {
  for (const seiteHaengt of [false, true]) {
    const { c, log, sichtbar } = umgebung({ seiteHaengt });
    c.hochrechner = { sitzungen: { size: 1 } }; // der Fernseher schaut: ELFIX ist noch da
    c.inDenHintergrund();
    const raeumt = c.hintergrundRaeumt;
    c.fensterAusDemHintergrund();
    assert.equal(sichtbar(), false);
    await raeumt; await tick();
    assert.equal(sichtbar(), true); assert.ok(log.includes("gezeigt")); assert.equal(c.imHintergrund, false);
  }
});
pruefe("Im Hintergrund oeffnet weder Player noch Anbieterseite", async () => {
  const zugriff = () => { throw new Error("darf nicht laufen"); };
  const c = vm.createContext({ imHintergrund: true, mainWindow: { isDestroyed: () => false },
    watchpartyAdresseFuerProvider: zugriff, spielerLaufSetzen: zugriff });
  vm.runInContext(["navigateProvider", "direktSpielerOeffnen"].map(funktion).join("\n"), c);
  assert.equal(await c.navigateProvider({ id: "x" }, "https://aniworld.to/"), undefined);
  assert.equal(await c.direktSpielerOeffnen({ id: "x" }, "https://aniworld.to/", {}), false);
});
pruefe("Schliessen haelt die Runde der anderen nicht an", async () => {
  const gemeldet = [];
  const view = { webContents: { getURL: () => "https://www.youtube.com/watch?v=abc" } };
  const c = vm.createContext({ imHintergrund: false, youtubeQueueVorbereitung: null, youtubeStoebertGerade: () => false,
    youtubeAnsicht: () => ({ view }), youtubeVideoIdAus: () => "abc", youtubeVideotitel: () => "t",
    youtube: { normalisiereYoutubeUrl: (u) => u }, youtubeParty: { aktiv: true, melden: (a) => gemeldet.push(a) } });
  vm.runInContext(funktion("meldeYoutubeAktion"), c);
  c.meldeYoutubeAktion(view, "pause", 5, true); assert.deepEqual(gemeldet, ["pause"]); // Gegenprobe
  c.imHintergrund = true;
  c.meldeYoutubeAktion(view, "pause", 5, true); assert.equal(gemeldet.length, 1);
  assert.ok(!/pauseActivePlayback/.test(funktion("inDenHintergrund")));
  assert.match(main, /if \(key && !imHintergrund\) watchparty\.steuernMitAdresse\(key, live\.aktion/);
});

(async () => {
  let rot = 0;
  for (const [name, tun] of pruefungen) {
    try { await tun(); console.log(`OK    ${name}`); }
    catch (fehler) { rot += 1; console.log(`FAIL  ${name}\n      ${fehler.stack}`); }
  }
  console.log(`\n${pruefungen.length - rot}/${pruefungen.length} bestanden`);
  process.exit(rot ? 1 : 0);
})();
