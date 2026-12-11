"use strict";

/*
 * Der Hochrechner startet - oder sagt klar, dass nicht, und versucht es wieder.
 *
 *   1. Ist der Suchport (UDP) belegt, blieb das Versprechen in lauschen()
 *      offen: der Fehler wurde nur geloggt. einschalten() und damit jedes
 *      spaetere syncHochrechner() hingen fuer immer, der Player wartete endlos
 *      auf "AnimeJaNai startet".
 *   2. Am 8.12.2026 um 16:19 war Port 47820 noch von der vorigen Instanz
 *      belegt ("listen EADDRINUSE"). Es gab keinen zweiten Versuch - fuer den
 *      Fernseher rechnete bis zum Neustart 2,5 Stunden spaeter nichts.
 */

const assert = require("node:assert/strict");
const dgram = require("node:dgram");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const pruefungen = [];
function pruefe(name, bedingung, detail) {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
}

(async () => {
  /* --- 1. Belegter Suchport wird ein Startfehler statt eines Haengers -------- */
  {
    const regeln = require("../src/hochrechner");
    const altPort = regeln.PORT;
    regeln.PORT = 0; // ein freier Port - ein laufendes ELFIX haelt 47820
    const echtesCreate = dgram.createSocket;
    dgram.createSocket = () => {
      const horcher = {};
      return {
        on(name, fn) { (horcher[name] ||= []).push(fn); return this; },
        bind() {
          const fehler = Object.assign(new Error("bind EADDRINUSE 0.0.0.0:47821"), { code: "EADDRINUSE" });
          setImmediate(() => { for (const fn of horcher.error || []) fn(fehler); });
        },
        close() {}
      };
    };
    const { Hochrechner } = require("../src/hochrechner-dienst");
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-hochrechnerstart-"));
    const h = new Hochrechner({ ordner, zugang: () => null, log: () => {} });
    const ergebnis = await Promise.race([
      h.lauschen().then(() => "erfuellt", (fehler) => `abgelehnt: ${fehler.message}`),
      new Promise((r) => setTimeout(() => r("haengt"), 3000))
    ]);
    pruefe("1a. Belegter Suchport: lauschen() endet mit einem Fehler statt zu haengen",
      ergebnis.startsWith("abgelehnt") && /EADDRINUSE/.test(ergebnis), ergebnis);
    await h.ausschalten({ behalteGrund: true });
    pruefe("1b. Der TCP-Server ist danach wieder zu", h.server === null || !h.server.listening);
    dgram.createSocket = echtesCreate;
    regeln.PORT = altPort;
    fs.rmSync(ordner, { recursive: true, force: true });
  }

  /* --- 2. Belegter Port beim Start: neuer Versuch mit Abstand ---------------- */
  {
    const quelle = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
    const a = quelle.indexOf("const hochrechnerNeuVersuch = ");
    const b = quelle.indexOf("\n}\n", quelle.indexOf("function hochrechnerNeuVersuchen()", a)) + 3;
    assert.ok(a > 0 && b > a, "hochrechnerNeuVersuchen in main.js nicht gefunden");
    const uhren = [];
    let syncs = 0;
    const c = vm.createContext({
      console: { log() {} },
      setTimeout: (fn, ms) => { const uhr = { fn, ms, unref() {} }; uhren.push(uhr); return uhr; },
      syncHochrechner: () => { syncs += 1; },
      hochrechner: { stand: { zustand: "fehler", grund: "listen EADDRINUSE: address already in use 0.0.0.0:47820" },
        status() { return this.stand; } }
    });
    vm.runInContext(quelle.slice(a, b) + "\nthis.neu = hochrechnerNeuVersuchen; this.versuch = hochrechnerNeuVersuch;", c);

    c.neu();
    c.neu(); // ein zweiter Aufruf, solange die Uhr laeuft, plant nichts doppelt
    pruefe("2a. Port belegt: genau ein neuer Versuch, nach 5 s", uhren.length === 1 && uhren[0].ms === 5000,
      JSON.stringify(uhren.map((u) => u.ms)));
    uhren[0].fn();
    pruefe("2b. Der Versuch startet den Hochrechner neu", syncs === 1, String(syncs));
    for (let i = 0; i < 12; i++) { c.neu(); if (uhren.at(-1) && c.versuch.uhr) uhren.at(-1).fn(); }
    const abstaende = uhren.map((u) => u.ms / 1000);
    pruefe("2c. Danach 15 s, 30 s, dann jede Minute - hoechstens zehnmal",
      JSON.stringify(abstaende) === JSON.stringify([5, 15, 30, 60, 60, 60, 60, 60, 60, 60]), JSON.stringify(abstaende));

    const andere = vm.createContext({
      console: { log() {} },
      setTimeout: (fn, ms) => { uhren.push({ fn, ms }); return {}; },
      syncHochrechner() {},
      hochrechner: { status: () => ({ zustand: "fehler", grund: "Keine Grafikkarte gefunden, die hochrechnen und kodieren kann" }) }
    });
    const vorher = uhren.length;
    vm.runInContext(quelle.slice(a, b) + "\nhochrechnerNeuVersuchen();", andere);
    pruefe("2d. Andere Fehler werden durch Warten nicht besser - kein neuer Versuch", uhren.length === vorher);

    c.hochrechner.stand = { zustand: "bereit", grund: "" };
    c.neu();
    pruefe("2e. Laeuft er wieder, faengt die Zaehlung von vorn an", c.versuch.anzahl === 0, String(c.versuch.anzahl));
  }

  /* Reale HTTP-Sitzungsanfrage eines gekoppelten Fernsehers, mit Testquellen. */
  {
    const { Hochrechner } = require("../src/hochrechner-dienst");
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-hochrechner-tv-"));
    const folge = "https://s.to/serie/stream/beispiel/staffel-1/episode-1";
    const hoster = "https://s.to/r?t=beispiel";
    const master = "https://quelle.example/hls.m3u8";
    const medien = "https://quelle.example/720p.m3u8";
    const quellen = new Map([
      [folge, '<button data-play-url="/r?t=beispiel" data-provider-name="VOE" data-language-label="Deutsch">'],
      [hoster, `<script>var sources = { 'hls': '${Buffer.from(master).toString("base64")}' };</script>`],
      [master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2200000,RESOLUTION=1280x720\n720p.m3u8\n"],
      [medien, "#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.000,\nbild.ts\n#EXT-X-ENDLIST\n"]
    ]);
    const zugang = "a".repeat(64);
    const h = new Hochrechner({ ordner, zugang: () => zugang,
      abruf: async (url) => new Response(quellen.get(url) || null, { status: quellen.has(url) ? 200 : 404 }) });
    h.zustand = "bereit";
    h.wunsch = { verfahren: "animejanai", stufe: "balanced", linien: true };
    h.aji = { tempo: { balanced: 70, performance: 130 } };
    h.esrgan = { tempo: { allgemein: 38, anime: 80 } };
    let vorbereitet = 0;
    h.esrganVorbereiten = async () => { vorbereitet++; return h.esrgan; };
    h.bildrateHolen = async () => 25;
    h.laufStarten = (sitzung, ab) => { sitzung.lauf = { ab }; };
    h.server = http.createServer((anfrage, antwort) => {
      h.bedienen(anfrage, antwort).catch(fehler => h.senden(antwort, 500, { fehler: fehler.message }));
    });
    try {
      await new Promise(resolve => h.server.listen(0, "127.0.0.1", resolve));
      const basis = `http://127.0.0.1:${h.server.address().port}`;
      const bestellen = (zusatz, ausweis = zugang) => fetch(basis + "/sitzung", {
        method: "POST", headers: { "content-type": "application/json", "x-elfix-zugang": ausweis },
        body: JSON.stringify({ url: folge, fassung: "Deutsch", bild: { breite: 3840, hoehe: 2160 }, ...zusatz }),
        signal: AbortSignal.timeout(2000)
      });
      const gesperrt = await bestellen({ inhalt: "realfilm" }, "");
      await gesperrt.text();
      pruefe("3a. Serien-Hochrechner braucht weiterhin den Geräteausweis", gesperrt.status === 401 && h.sitzungen.size === 0);
      const real = await bestellen({ inhalt: "realfilm" });
      const serie = await real.json();
      pruefe("3b. S.to-Serie bestellt Real-ESRGAN Allgemein auf dem PC",
        real.ok && serie.verfahren === "Real-ESRGAN Allgemein" && serie.hoster === "VOE" && serie.ziel?.hoehe === 2160
        && h.sitzungen.get(serie.id)?.verfahren.linien === false, JSON.stringify(serie));
      const alt = await bestellen({});
      const anime = await alt.json();
      pruefe("3c. Ältere TV-App behält ihre AnimeJaNai-Wahl", alt.ok && /AnimeJaNai V3.1 Balanced/.test(anime.verfahren));
      h.esrgan.tempo.allgemein = 20;
      const langsam = await bestellen({ inhalt: "realfilm" });
      pruefe("3d. Zu langsames Realfilm-Modell liefert einen Rückfallgrund", !langsam.ok && /zu langsam/.test((await langsam.json()).fehler));
      h.esrgan = null;
      const download = await bestellen({ inhalt: "realfilm" });
      pruefe("3e. Fehlendes Modell startet im Hintergrund und hält den TV nicht auf",
        !download.ok && /vorbereitet/.test((await download.json()).fehler) && vorbereitet === 3);
    } finally {
      await h.ausschalten();
    }
  }

  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
