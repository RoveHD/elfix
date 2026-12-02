"use strict";

// Der Fehlerbericht aus main.js, ohne Electron: die echten Funktionen
// (verlaufZeile, raumVerlaeufeLesen, fehlerberichtErstellen) werden aus dem
// Quelltext geschnitten und gegen Platzhalter ausgefuehrt. So faellt ein
// fehlender Name nicht erst auf, wenn jemand in den Einstellungen klickt.

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const protokoll = require("../src/protokoll");
const providerModel = require("../shared/provider-model");

const quelle = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
const von = quelle.indexOf("function verlaufZeile(");
const bis = quelle.indexOf("ipcMain.handle(\"diagnose:fehlerbericht\"", von);
if (von < 0 || bis < 0) throw new Error("Fehlerbericht-Funktionen in main.js nicht gefunden");

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

(async () => {
  const gefragt = [];
  const kontext = vm.createContext({
    require, process, Promise, Object, Array, String, Number, Math, Date, JSON,
    app: { getVersion: () => "9.9.9" },
    protokoll,
    providerModel,
    appProtokoll: { lesen: () => "2026-12-02 10:00:00.000 INFO  Zeile mit https://x.example/a?token=geheim\n" },
    providers: [{ name: "Aniworld", startUrl: "https://aniworld.to/", searchUrl: "https://aniworld.to/suche?term={query}", enabled: true }],
    mediaDiagnostics: [{ time: "10:00", provider: "Aniworld", status: "ok", message: "gespielt", title: "Naruto",
      url: "https://aniworld.to/r?t=eyJpdiI6InM5OUlm", currentTime: 10, duration: 1400, watchedSeconds: 9 }],
    watchpartySettings: () => ({ serverUrl: "https://watchparty.elfixapp.net" }),
    watchpartyShared: [
      { key: "serie:a", room: "Bangus", title: "Black Clover", joined: true, mine: true, season: 1, episode: 9,
        members: ["Elias", "Jakob"], hostName: "Elias TV" },
      { key: "serie:b", room: "Bangus", title: "Fremd", joined: true, mine: false, season: 1, episode: 1, members: ["Jakob"] },
      { key: "serie:c", room: "losti", title: "Alt", joined: true, mine: true, members: [] }
    ],
    watchparty: {
      status: () => ({ enabled: true, rooms: [{ room: "Bangus", connected: true }, { room: "losti", connected: false, error: "weg" }] }),
      verlaufAnfordern: async (key, room) => {
        gefragt.push(`${room}|${key}`);
        if (key === "serie:c") return { ok: false, fehler: "keine-antwort" };
        return { ok: true, title: "Black Clover", jetzt: Date.now(), eintraege: [
          { at: Date.UTC(2026, 11, 2, 9, 0, 0), art: "pause", wer: "Elias TV", host: true, folge: "s1e9", stelle: 1000 },
          { at: Date.UTC(2026, 11, 2, 9, 0, 1), art: "vorbereitung", wer: "Jakob", erwartet: ["Elias", "Jakob"], grund: undefined }
        ] };
      }
    }
  });
  vm.runInContext(quelle.slice(von, bis), kontext);

  const zeile = kontext.verlaufZeile({ at: Date.UTC(2026, 11, 2, 9, 0, 0), art: "vorbereitung", wer: "Jakob",
    erwartet: ["Elias", "Jakob"], grund: undefined, leer: [] });
  pruefe("Eine Verlaufszeile nennt Art und Angaben, Leeres faellt weg",
    /vorbereitung\s+wer=Jakob erwartet=Elias\/Jakob$/.test(zeile) && !zeile.includes("grund") && !zeile.includes("leer"), zeile);

  const bericht = await kontext.fehlerberichtErstellen();
  pruefe("Der Bericht entsteht ohne Fehler und nennt die Fassung", bericht.startsWith("ELFIX-Fehlerbericht vom")
    && bericht.includes("ELFIX 9.9.9"));
  pruefe("Gefragt wird nur nach eigenen, beigetretenen Titeln",
    gefragt.length === 2 && gefragt.includes("Bangus|serie:a") && gefragt.includes("losti|serie:c"), gefragt.join(","));
  pruefe("Der Raumverlauf steht darin", bericht.includes("=== Raumverlauf (Relay)")
    && bericht.includes("pause") && bericht.includes("wer=Elias TV") && bericht.includes("stelle=1000"));
  pruefe("Ein Relay ohne Verlauf wird erklaert statt verschwiegen",
    bericht.includes("vermutlich eine aeltere Fassung ohne Verlauf"));
  pruefe("Watchparty, Anbieter, Media-Diagnose und Protokoll stehen darin",
    bericht.includes("Raum Bangus: verbunden") && bericht.includes("Raum losti: getrennt · weg")
    && bericht.includes("Aniworld  aniworld.to") && bericht.includes("=== Media-Diagnose")
    && bericht.includes("=== Protokoll") && bericht.includes("Zeile mit"));
  pruefe("Der ganze Bericht ist geschwaerzt",
    !bericht.includes("geheim") && !bericht.includes("eyJpdiI6") && bericht.includes("token=<gekürzt>")
    && bericht.includes("r?t=<gekürzt>"));

  const fehler = pruefungen.filter((p) => !p).length;
  console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
  process.exit(fehler ? 1 : 0);
})().catch((fehler) => { console.error("FAIL", fehler.stack || fehler); process.exit(1); });
