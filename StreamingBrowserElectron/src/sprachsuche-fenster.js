"use strict";

// Die Sprachsuche am Desktop: ein unsichtbares Fenster mit eigener Sitzung.
//
// Das Hauptfenster bleibt, wie es ist - ohne Mikrofon, ohne WebAssembly, ohne
// Netz. Zuhoeren darf nur diese eine lokale Seite, und nur solange eine Suche
// per Knopf oder "Hey Elfix" laeuft. Ihr einziger Weg nach draussen ist das
// Sprachmodell, das hier unter einer festen Adresse aus den App-Daten kommt;
// jede andere Anfrage der Sitzung endet mit 404.
const fs = require("fs");
const path = require("path");
const { istLokaleSeite, lokaleNavigation, absichern } = require("./ipc-schutz");

const MODELL_BASIS = "https://sprachmodell.elfix.invalid/";
const MODELL_URL = `${MODELL_BASIS}de.tar.gz`;

/**
 * `modell` ist das Sprachmodell (siehe sprachmodell.js) - oder eine Funktion,
 * die das der gerade eingestellten Sprache liefert. Jede Sprache hat ihre
 * eigene Adresse, damit vosk-browser nie ein deutsches Modell fuer ein
 * englisches haelt.
 */
function erstellen({ BrowserWindow, session, ipcMain, modell: modellQuelle, melden = () => {}, konfig = () => ({}) }) {
  const datei = path.join(__dirname, "..", "shared", "sprachsuche.html");
  const aktuell = () => (typeof modellQuelle === "function" ? modellQuelle() : modellQuelle);
  const modellUrl = () => `${MODELL_BASIS}${/^[a-z]{2}$/.test(aktuell()?.sprache || "") ? aktuell().sprache : "de"}.tar.gz`;
  let fenster = null;
  let bereit = null;
  let gewuenscht = "aus";
  const ipc = absichern(ipcMain, () => ({ inhalt: fenster?.webContents, datei }));

  function erlaubt(inhalt, permission, details, anfrage) {
    if (gewuenscht === "aus" || !fenster || fenster.isDestroyed() || inhalt !== fenster.webContents
      || !istLokaleSeite(inhalt.getURL(), datei) || permission !== "media" || details?.isMainFrame === false) return false;
    if (anfrage) {
      return istLokaleSeite(details?.requestingUrl, datei) && Array.isArray(details.mediaTypes)
        && details.mediaTypes.length === 1 && details.mediaTypes[0] === "audio";
    }
    const adresse = details?.requestingUrl || details?.securityOrigin;
    return (!adresse || adresse === "file://" || istLokaleSeite(adresse, datei)) && details?.mediaType === "audio";
  }

  ipc.handle("sprachsuche:modell-url", () => modellUrl());
  ipc.handle("sprachsuche:mikrofon", () => gewuenscht !== "aus");
  ipc.handle("sprachsuche:konfig", () => {
    const wert = konfig() || {};
    return { empfindlichkeit: ["niedrig", "normal", "hoch"].includes(wert.empfindlichkeit) ? wert.empfindlichkeit : "normal",
      mikrofon: typeof wert.mikrofon === "string" ? wert.mikrofon.slice(0, 512) : "", genau: wert.genau === true };
  });
  ipc.on("sprachsuche:melden", (_event, ereignis) => {
    if (!ereignis || typeof ereignis.typ !== "string") return;
    if (ereignis.typ === "bereit") { bereit?.fertig(); return; }
    const sauber = { typ: ereignis.typ };
    if (typeof ereignis.text === "string") sauber.text = ereignis.text.slice(0, 200);
    if (typeof ereignis.roh === "string") sauber.roh = ereignis.roh.slice(0, 200);
    if (typeof ereignis.zustand === "string") sauber.zustand = ereignis.zustand;
    if (typeof ereignis.quelle === "string") sauber.quelle = ereignis.quelle;
    if (typeof ereignis.unterbrochen === "boolean") sauber.unterbrochen = ereignis.unterbrochen;
    if (ereignis.still === true) sauber.still = true;
    if (ereignis.vorlaeufig === true) sauber.vorlaeufig = true;
    // Die Aufnahme eines Befehls (genaue Erkennung): nur Base64, hoechstens
    // ~17 s bei 16 kHz.
    if (typeof ereignis.audio === "string" && ereignis.audio.length <= 750000 && /^[A-Za-z0-9+/=]+$/.test(ereignis.audio)) {
      sauber.audio = ereignis.audio;
      sauber.mitWeckwort = ereignis.mitWeckwort === true;
    }
    if (ereignis.fenster === true && Number.isFinite(ereignis.ab)) { sauber.fenster = true; sauber.ab = ereignis.ab; }
    if (ereignis.ausFenster === true) sauber.ausFenster = true;
    // Ein Modell, das sich nicht laden laesst, wird verworfen - samt der
    // entpackten Kopie in der Sitzung. Der naechste Versuch laedt es neu,
    // statt fuer immer an derselben kaputten Datei zu scheitern.
    if (ereignis.typ === "fehler" && ereignis.modell === true) {
      modellVerwerfen();
      melden(sauber);
      melden({ typ: "zustand", zustand: "aus" });
      return;
    }
    melden(sauber);
  });

  function modellVerwerfen() {
    try { fs.unlinkSync(aktuell().ziel); } catch { /* schon fort */ }
    const alt = fenster;
    fenster = null;
    gewuenscht = "aus";
    if (alt && !alt.isDestroyed()) {
      const sitzung = alt.webContents.session;
      alt.destroy();
      sitzung.clearStorageData({ storages: ["indexdb"] }).catch(() => {});
    }
  }

  function fensterBauen() {
    if (fenster && !fenster.isDestroyed()) return bereit.versprechen;
    const sitzung = session.fromPartition("persist:elfix-sprachsuche");
    sitzung.setPermissionCheckHandler((inhalt, permission, _origin, details) => erlaubt(inhalt, permission, details, false));
    sitzung.setPermissionRequestHandler((inhalt, permission, callback, details) => callback(erlaubt(inhalt, permission, details, true)));
    if (!sitzung.protocol.isProtocolHandled("https")) {
      sitzung.protocol.handle("https", (anfrage) => {
        const jetzt = aktuell();
        if (anfrage.url !== modellUrl() || !jetzt.vorhanden()) return new Response("", { status: 404 });
        return new Response(fs.readFileSync(jetzt.ziel), { headers: {
          "content-type": "application/gzip", "access-control-allow-origin": "*", "cache-control": "no-store"
        } });
      });
      sitzung.protocol.handle("http", () => new Response("", { status: 404 }));
    }
    let fertig;
    bereit = { versprechen: new Promise((ok) => { fertig = ok; }), fertig: () => fertig() };
    fenster = new BrowserWindow({
      show: false, width: 320, height: 200, skipTaskbar: true, focusable: false,
      title: "ELFIX · Sprachsuche",
      webPreferences: { preload: path.join(__dirname, "sprachsuche-preload.js"), session: sitzung,
        nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false }
    });
    lokaleNavigation(fenster.webContents, datei);
    fenster.webContents.on("will-attach-webview", (event) => event.preventDefault());
    fenster.webContents.on("render-process-gone", () => {
      const war = gewuenscht;
      fenster?.destroy();
      fenster = null;
      gewuenscht = "aus";
      melden({ typ: "zustand", zustand: "aus" });
      if (war === "weckwort") melden({ typ: "fehler", text: "Die Spracherkennung wurde beendet" });
    });
    fenster.on("closed", () => { fenster = null; gewuenscht = "aus"; });
    fenster.loadFile(datei).catch(() => fenster?.destroy());
    return bereit.versprechen;
  }

  function senden(befehl) {
    if (fenster && !fenster.isDestroyed() && !fenster.webContents.isDestroyed()) {
      fenster.webContents.send("sprachsuche:befehl", befehl);
    }
  }

  return {
    get MODELL_URL() { return modellUrl(); },
    /**
     * modus: "einmal" (Knopf) oder "weckwort" (Hey Elfix).
     * optionen.nachfrage: der Sprachassistent hat etwas gefragt - der naechste
     * Satz ist die Antwort, auch ohne Weckwort.
     */
    async starten(modus, optionen = {}) {
      if (modus !== "einmal" && modus !== "weckwort") return false;
      const modell = aktuell();
      if (!modell.vorhanden()) {
        melden({ typ: "zustand", zustand: "download" });
        let zuletzt = -1;
        try {
          await modell.bereitstellen((anteil) => {
            const prozent = Math.floor(anteil * 100);
            if (prozent !== zuletzt) { zuletzt = prozent; melden({ typ: "download", anteil: prozent }); }
          });
        } catch (fehler) {
          melden({ typ: "fehler", text: String(fehler?.message || fehler) });
          melden({ typ: "zustand", zustand: "aus" });
          return false;
        }
      }
      // Der Knopf unterbricht ein laufendes Weckwort nur fuer einen Satz.
      gewuenscht = modus === "einmal" && gewuenscht === "weckwort" ? "weckwort" : modus;
      await fensterBauen();
      senden({ typ: "start", modus, nachfrage: modus === "einmal" && optionen?.nachfrage === true });
      return true;
    },
    /**
     * Die Sprache wurde gewechselt: Fenster und entpacktes Modell weg, damit
     * der naechste Start das neue laedt. Liefert, was vorher lief.
     */
    neuLaden() {
      const war = gewuenscht;
      const alt = fenster;
      fenster = null;
      gewuenscht = "aus";
      if (alt && !alt.isDestroyed()) {
        const sitzung = alt.webContents.session;
        alt.destroy();
        sitzung.clearStorageData({ storages: ["indexdb"] }).catch(() => {});
      }
      return war;
    },
    stoppen() {
      gewuenscht = "aus";
      senden({ typ: "stopp" });
    },
    /** Eine Antwort vorlesen (lokale Stimme). Die Seite meldet "gesprochen". */
    sprechen(text, optionen = {}) {
      if (!fenster || fenster.isDestroyed()) return false;
      senden({ typ: "sprechen", text: String(text || "").slice(0, 400), stimme: String(optionen.stimme || "").slice(0, 200),
        tempo: Number(optionen.tempo) || 1.1, sprache: /^[a-z]{2}$/.test(optionen.sprache || "") ? optionen.sprache : "de",
        danachZuhoeren: optionen.danachZuhoeren === true,
        // Fertige WAV der natuerlichen Stimme (hoechstens 8 MB, sonst die
        // Windows-Stimme).
        audio: optionen.audio instanceof Uint8Array && optionen.audio.byteLength <= 8 * 1048576 ? optionen.audio : null });
      return true;
    },
    schweigen() { senden({ typ: "schweigen" }); },
    /**
     * Die Zweitpruefung hat "Hey Elfix" bestaetigt: jetzt auf den Befehl hoeren.
     * `ab` (aus der Pruefung eines Fensters): dort beginnt er schon.
     * `weiter`: das Fenster enthielt nur das Weckwort, der Befehl folgt.
     */
    geweckt({ ab, weiter = false } = {}) { senden({ typ: "geweckt", weiter: weiter === true, ...(Number.isFinite(ab) ? { ab } : {}) }); },
    /** Die Namen der Mikrofone - nur diese Sitzung darf sie lesen (Freigabe). */
    async mikrofone() {
      if (!fenster || fenster.isDestroyed()) return [];
      try {
        const namen = await fenster.webContents.executeJavaScript(`navigator.mediaDevices.enumerateDevices().then((liste) => liste
          .filter((g) => g.kind === "audioinput" && g.deviceId !== "default" && g.deviceId !== "communications")
          .map((g) => g.label).filter(Boolean))`, true);
        return Array.isArray(namen) ? namen.filter((name) => typeof name === "string").slice(0, 30) : [];
      } catch {
        return [];
      }
    },
    schliessen() {
      gewuenscht = "aus";
      fenster?.destroy();
      fenster = null;
    },
    get fenster() { return fenster; }
  };
}

module.exports = { erstellen, MODELL_URL, MODELL_BASIS };
