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
    h.aji = { ordner, tempo: { balanced: 70, performance: 130 } };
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
      const real = await bestellen({ inhalt: "realfilm", playerHls: { adresse: "https://fremd.example/test.m3u8" },
        playerDatei: { adresse: "https://fremd.example/video", dauer: 1430, hoster: "Fremd" } });
      const serie = await real.json();
      pruefe("3b. S.to-Serie bestellt Real-ESRGAN Allgemein auf dem PC",
        real.ok && serie.verfahren === "Real-ESRGAN Allgemein" && serie.hoster === "VOE" && serie.ziel?.hoehe === 2160
        && h.sitzungen.get(serie.id)?.verfahren.linien === false, JSON.stringify(serie));
      const serienSitzung = h.sitzungen.get(serie.id);
      pruefe("Fernseher erhält keinen lokalen Originalpuffer", !h.originalAdresse(serie.id));
      h.aji.karte = "eine später gewählte Karte";
      h.wunsch.stufe = "performance";
      pruefe("3b.1 Der konkrete Sitzungsplan bleibt nach späteren Einstellungen erhalten",
        serie.plan?.modell === "4x_realesr-general-x4v3_fp16" && serienSitzung.laufzeit.aji.karte !== h.aji.karte
        && Object.isFrozen(serienSitzung.plan) && Object.isFrozen(serienSitzung.verfahren));
      const jetzt = Date.now();
      serienSitzung.zuletzt = jetzt - 10 * 60 * 1000;
      pruefe("3b.2 Gepufferte oder pausierte Desktop-Sitzung bleibt auch ohne neue GETs erhalten",
        h.sitzungHalten(serie.id) && !h.sitzungAbgelaufen(serienSitzung, jetzt)
        && h.sitzungAbgelaufen({ zuletzt: jetzt - 6 * 60 * 1000, vorrat: true }, jetzt));
      h.wunsch.stufe = "balanced";
      const alt = await bestellen({});
      const anime = await alt.json();
      pruefe("3c. Ältere TV-App behält ihre AnimeJaNai-Wahl", alt.ok && /AnimeJaNai V3.1 Balanced/.test(anime.verfahren));
      const voll = await bestellen({});
      pruefe("3c.1 Ein dritter Auftrag wirft weder aktive Sitzung noch gepufferte Folge weg",
        !voll.ok && /zwei aktive Sitzungen/.test((await voll.json()).fehler)
        && h.sitzungen.has(serie.id) && h.sitzungen.has(anime.id));
      h.esrgan.tempo.allgemein = 20;
      const langsam = await bestellen({ inhalt: "realfilm" });
      pruefe("3d. Zu langsames Realfilm-Modell liefert einen Rückfallgrund", !langsam.ok && /zu langsam/.test((await langsam.json()).fehler));
      h.esrgan = null;
      h.esrgan = { tempo: { allgemein: 38, anime: 80 } };
      h.wunsch = { verfahren: "realesrgan", stufe: "allgemein", linien: true };
      h.verfahrenGeladen = () => true;
      h.sitzungBeenden(anime.id);
      const animeEsrgan = await (await bestellen({ inhalt: "anime" })).json();
      pruefe("3d.1 Auch Anime rechnet Real-ESRGAN, mit seinem eigenen Modell",
        animeEsrgan.verfahren === "Real-ESRGAN Anime" && animeEsrgan.plan.modell === "4x_realesr-animevideov3_fp16", JSON.stringify(animeEsrgan));
      h.sitzungBeenden(animeEsrgan.id);
      h.esrgan.tempo.anime = 12;
      const ausweich = await (await bestellen({ inhalt: "anime" })).json();
      pruefe("3d.2 Ist die Karte dafür zu langsam, läuft Anime mit AnimeJaNai weiter", /AnimeJaNai/.test(ausweich.verfahren), JSON.stringify(ausweich));
      h.sitzungBeenden(ausweich.id);
      delete h.verfahrenGeladen;
      const heimnetz = [];
      for (const adresse of ["http://quelle.example/hls.m3u8", "https://192.168.1.1/x.m3u8", "https://[::1]/x.m3u8", "https://fritz.box/x.m3u8", "https://localhost/x", "file:///c:/x"])
        heimnetz.push((await bestellen({ inhalt: "realfilm", medien: { adresse } })).ok);
      pruefe("3d.3 Der PC lädt für den Fernseher keine Adressen aus dem Heimnetz", heimnetz.every(ok => !ok), heimnetz.join());
      const { medienadressePruefen } = require("../src/hochrechner-dienst");
      const ort = (address) => async () => [{ address }];
      pruefe("3d.4 ... auch nicht über einen Namen, der dorthin zeigt",
        !await medienadressePruefen("https://quelle.example/x", ort("192.168.1.20")) && !await medienadressePruefen("https://quelle.example/x", ort("fd00::1"))
        && await medienadressePruefen("https://quelle.example/x", ort("93.184.216.34")));
      h.wunsch = { verfahren: "animejanai", stufe: "balanced", linien: true };
      h.esrgan = null;
      const download = await bestellen({ inhalt: "realfilm" });
      pruefe("3e. Fehlendes Modell startet im Hintergrund und hält den TV nicht auf",
        !download.ok && /vorbereitet/.test((await download.json()).fehler) && vorbereitet >= 3);
      h.sitzungBeenden(serie.id);
      fs.writeFileSync(path.join(ordner, "animejanai.conf"), "alter Profilstand");
      let sdVorbereitet = 0;
      h.sdVorbereiten = async () => { sdVorbereitet++; };
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1300000,RESOLUTION=854x480\n480p.m3u8\n");
      quellen.set("https://quelle.example/480p.m3u8", quellen.get(medien));
      const sdAntwort = await bestellen({ bild: { breite: 1920, hoehe: 1080 },
        wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const sd = await sdAntwort.json();
      const sdSitzung = h.sitzungen.get(sd.id);
      const sdConf = fs.readFileSync(path.join(sdSitzung.ordner, "animejanai.conf"), "utf8");
      pruefe("3f. 480p→1080p aktiviert SD V1 → HD V3.1 in einer Sitzung und Encoder-Konfiguration",
        sdAntwort.ok && sdVorbereitet === 1 && sd.plan.kette.length === 2
        && sd.plan.zwischen[0].hoehe === 960 && sd.plan.ausgang.hoehe >= 1078
        && sdConf.includes("chain_1_model_1_name=2x_AnimeJaNai_SD_V1")
        && sdConf.includes("chain_1_model_2_name=2x_AnimeJaNai_HD_V3.1_Balanced"));
      h.sitzungBeenden(sd.id);
      const vierK = await bestellen({ wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const vierKPlan = await vierK.json();
      pruefe("3f.1 480p→4K nimmt vor dem Start HD allein statt der gemessen zu langsamen Kette",
        vierK.ok && vierKPlan.plan.kette.length === 1 && sdVorbereitet === 1);
      h.sitzungBeenden(vierKPlan.id);
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2200000,RESOLUTION=1280x720\n720p.m3u8\n");
      const hdAntwort = await bestellen({ wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const hd = await hdAntwort.json();
      pruefe("3g. 720p nutzt bei SD→HD-Wahl nur HD ohne zweiten Modellaufruf",
        hdAntwort.ok && hd.plan.kette.length === 1 && sdVorbereitet === 1
        && /V3.1 Balanced/.test(hd.verfahren));
      h.sitzungBeenden(hd.id);
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=640x360\n360p.m3u8\n");
      quellen.set("https://quelle.example/360p.m3u8", quellen.get(medien));
      h.aji.tempo.balanced = 25;
      const schwacheKarte = await bestellen({ wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const schnell = await schwacheKarte.json();
      pruefe("3h. 360p→4K wählt vor dem Start die schnellere HD-Stufe auf der langsameren Karte",
        schwacheKarte.ok && schnell.plan.kette.length === 2
        && /HD_V3.1_Performance/.test(schnell.plan.kette[1]) && sdVorbereitet === 2);
      h.sitzungBeenden(schnell.id);
      h.bildrateHolen = async () => 30;
      const hoheBildrate = await bestellen({ wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const einzel = await hoheBildrate.json();
      pruefe("3i. 30-FPS-Quelle nimmt vor dem Start eine HD-Stufe statt einer zu langsamen Kette",
        hoheBildrate.ok && einzel.plan.kette.length === 1 && sdVorbereitet === 2
        && /HD_V3.1_Performance/.test(einzel.plan.kette[0]));
      h.sitzungBeenden(einzel.id);
      h.bildrateHolen = async () => 0;
      const unbekannteBildrate = await bestellen({ wahl: { verfahren: "animejanai", stufe: "sdhd", linien: false } });
      const ohneFps = await unbekannteBildrate.json();
      pruefe("3j. Unbekannte Bildrate aktiviert die nicht gemessene SD-HD-Kette nicht",
        unbekannteBildrate.ok && ohneFps.plan.kette.length === 1 && sdVorbereitet === 2);
      h.sitzungBeenden(ohneFps.id);
      h.aji.tempo = { sharp: 32, balanced: 40, performance: 65 };
      const datei = { adresse: "https://cdn.example/signiert", hoster: "Doodstream", dauer: 1430,
        breite: 1280, hoehe: 720, referer: "https://playmogo.com/" };
      const direkt = await h.sitzungAnlegen({ url: "https://anbieter.example/abgelaufen", fassung: "Deutsch",
        playerDatei: datei, wahl: { verfahren: "animejanai", automatisch: true, linien: false } });
      const direktSitzung = h.sitzungen.get(direkt.id);
      pruefe("Desktop übernimmt die deutsche Videodatei ohne neue Anbietersuche oder HLS-Puffer",
        direkt.hoster === "Doodstream" && direkt.dauer === 1430 && direkt.ziel.hoehe === 1440
        && direktSitzung.ffmpegQuelle === datei.adresse && !direktSitzung.puffer);
      h.sitzungBeenden(direkt.id);
      const alteBildrate = h.bildrateHolen;
      let probes = 0, proxyGeschlossen = 0;
      h.bildrateHolen = async quelle => {
        probes++;
        assert.equal(quelle.adresse, "http://127.0.0.1:12345/video.mpd");
        Object.assign(quelle, { dauer: 91.25, breite: 854, hoehe: 480 });
        return 24;
      };
      const dash = await h.sitzungAnlegen({ url: "https://anbieter.example/abgelaufen", fassung: "Deutsch",
        playerDatei: { adresse: "http://127.0.0.1:12345/video.mpd", proxied: true,
          beenden() { proxyGeschlossen++; } },
        wahl: { verfahren: "animejanai", automatisch: true, linien: false } });
      pruefe("Generischer VOD-Eingang ermittelt fehlende Daten vor der einmaligen Profilwahl",
        dash.dauer === 91.25 && dash.quelle.hoehe === 480 && probes === 1
        && !h.sitzungen.get(dash.id).puffer);
      h.sitzungBeenden(dash.id);
      h.sitzungBeenden(dash.id);
      pruefe("Das Ende der Wiedergabe schließt den Medienproxy genau einmal", proxyGeschlossen === 1);
      h.bildrateHolen = async () => 0;
      await assert.rejects(h.sitzungAnlegen({ url: folge,
        playerDatei: { adresse: "https://cdn.example/live.mpd" },
        wahl: { verfahren: "animejanai", stufe: "performance", linien: false } }), /Videolaufzeit ist unbekannt/);
      pruefe("Live ohne feste Laufzeit erzeugt keine erfundene VOD-Zeitachse", h.sitzungen.size === 0);
      h.bildrateHolen = alteBildrate;
      let sessionAbrufe = 0;
      const originalAbruf = h.abruf;
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2200000,RESOLUTION=1280x720\n720p.m3u8\n");
      const lokalenZugaenge = [];
      const lokal = await h.sitzungAnlegen({ url: "https://anbieter.example/abgelaufen", fassung: "Deutsch",
        playerHls: { adresse: master, referer: "https://quelle.example/", hoster: "Vidmoly",
          abruf: async (...args) => { sessionAbrufe++; return originalAbruf(...args); },
          zugang: async adresse => {
            lokalenZugaenge.push(adresse);
            return { adresse: "http://127.0.0.1:12345/quelle.m3u8", beenden() { proxyGeschlossen++; } };
          } },
        wahl: { verfahren: "animejanai", stufe: "balanced" } });
      pruefe("Desktop übernimmt die gewählte HLS-Quelle ohne erneuten Aufruf des Anbieters",
        lokal.hoster === "Vidmoly" && lokal.sprache === "Deutsch");
      pruefe("HLS-Varianten und Segmente verwenden dieselbe autorisierte Browsersitzung",
        sessionAbrufe >= 3 && lokalenZugaenge.length === 1 && lokalenZugaenge[0] === medien);
      const aktiv = h.sitzungen.get(lokal.id);
      let gestoppt = false;
      aktiv.lauf.prozess = { kill() { gestoppt = true; } };
      h.sitzungHalten(lokal.id);
      h.sitzungRuhen(lokal.id);
      const original = h.originalAdresse(lokal.id);
      pruefe("Upscaling aus stoppt nur den Encoder und lässt die lokale Playlist erreichbar",
        gestoppt && aktiv.lauf === null && original.startsWith(basis + "/quelle/") && (await (await fetch(original)).text()).includes("#EXTINF"));
      h.sitzungBeenden(lokal.id);
      pruefe("HLS-Freigabe beendet auch den Zugang für FFmpeg", proxyGeschlossen === 2);
      pruefe("Nach dem Quellenwechsel ist die Original-Playlist nicht mehr erreichbar", (await fetch(original)).status === 404);
      const auto = { wahl: { verfahren: "animejanai", automatisch: true, stufe: "performance", linien: false } };
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1100000,RESOLUTION=720x546\n480p.m3u8\n");
      h.aji.decoder = Object.freeze({ index: 1, name: "RTX 3050" });
      for (const [fps, rate, bevorzugt, tempo, anzahl] of [[24, 270000, false, 36, 2], [24, 890000, false, 36, 1],
        [24, 890000, true, 36, 2], [25, 270000, true, 31, 1], [30, 270000, true, 60, 1], [0, 270000, true, 60, 1]]) {
        h.bildrateHolen = async q => { Object.assign(q, { codec: "h264", pixelFormat: "yuv420p", videoBitrate: rate }); return fps; };
        h.sdTempo = async () => tempo;
        const ergebnis = await (await bestellen({ wahl: { ...auto.wahl, stufe: bevorzugt ? "sdhd" : "auto" } })).json();
        pruefe(`Auto 546p: ${fps} FPS, ${rate} bit/s, bevorzugt=${bevorzugt}, Reserve bei ${tempo} FPS`,
          ergebnis.plan?.kette?.length === anzahl && ergebnis.plan.decoder === "RTX 3050"
          && (anzahl === 1 || ergebnis.plan.zwischen[1].hoehe === 1456));
        h.sitzungBeenden(ergebnis.id);
      }
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2200000,RESOLUTION=1280x720\n720p.m3u8\n");
      for (const [fps, erwartet] of [[25, "sharp"], [30, "balanced"], [50, "performance"], [0, "performance"]]) {
        h.bildrateHolen = async () => fps;
        const a = await (await bestellen(auto)).json();
        pruefe("Auto bei " + fps + " FPS wählt " + erwartet + " einmal vor dem Start",
          h.sitzungen.get(a.id)?.verfahren.stufe === erwartet && a.plan.quellFps === (fps || null) && !a.plan.decoder);
        h.sitzungBeenden(a.id);
      }
      h.bildrateHolen = async () => 60;
      const knapp = await bestellen(auto);
      pruefe("Auto startet bei fehlender Reserve keinen Encoder", !knapp.ok && /Leistungsreserve/.test((await knapp.json()).fehler) && h.sitzungen.size === 0);
      quellen.set(master, "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=3840x2160\n720p.m3u8\n");
      const uhd = await bestellen(auto);
      pruefe("Auto lässt 4K im Original", !uhd.ok && /Originalbild/.test((await uhd.json()).fehler) && h.sitzungen.size === 0);
    } finally {
      await h.ausschalten();
    }
  }

  /* Laufende Sitzungen verwenden ihre Hardware, auch nach einem Seek. */
  {
    const { EventEmitter } = require("node:events");
    const datei = path.join(__dirname, "../src/hochrechner-dienst.js");
    const moduleRequire = require("node:module").createRequire(datei);
    const prozesse = [];
    const probeArgumente = [];
    const modul = { exports: {} };
    const c = vm.createContext({ module: modul, exports: modul.exports, process, console, Buffer, URL, fetch,
      setTimeout, clearTimeout, setInterval, clearInterval,
      require(name) {
        if (name !== "node:child_process") return moduleRequire(name);
        return { ...moduleRequire(name), execFile(_exe, _args, _optionen, fertig) {
          probeArgumente.push(_args);
          fertig(null, '{"streams":[{"avg_frame_rate":"24000/1001","codec_name":"h264","width":720,"height":546}],"format":{"duration":"91.25","format_name":"mov,mp4"}}', "TLS: Failed to send close message");
        }, spawn(exe, args) {
          const prozess = new EventEmitter();
          prozess.stdout = new EventEmitter();
          prozess.stderr = new EventEmitter();
          prozess.kill = () => {};
          prozesse.push({ exe, args, prozess });
          return prozess;
        } };
      } });
    vm.runInContext(fs.readFileSync(datei, "utf8"), c, { filename: datei });
    const h = new modul.exports.Hochrechner({ ordner: os.tmpdir(), zugang: () => "" });
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-session-lock-"));
    const gpu = Object.freeze({ nvenc: 1, vulkan: "7", encoder: "hevc_nvenc", name: "feste GPU" });
    const sitzung = { id: "test", ordner, quelle: { adresse: "https://quelle.example/video.m3u8", referer: "" },
      ziel: { breite: 2560, hoehe: 1440 }, shaderDatei: "shader.glsl", verfahren: { art: "anime4k" },
      laufzeit: { exe: "festes-ffmpeg.exe", gpu, vergleich: false } };
    h.gpu = { nvenc: 0, vulkan: "0", encoder: "hevc_amf", name: "neu gewählte GPU" };
    h.exe = "anderes-ffmpeg.exe";
    pruefe("ffprobe liest die Bildrate trotz TLS-Warnung auf stderr",
      Math.abs(await h.bildrateHolen(sitzung.quelle, 0) - 24000 / 1001) < 0.001);
    pruefe("Eine Medienliste ohne Größenangabe bekommt die tatsächliche Videoauflösung",
      sitzung.quelle.breite === 720 && sitzung.quelle.hoehe === 546);
    pruefe("Die Probe ermittelt auch die Containerlaufzeit für unbekannte Direktquellen",
      sitzung.quelle.dauer === 91.25 && sitzung.quelle.format === "mov,mp4");
    await h.bildrateHolen(sitzung.quelle, 0);
    pruefe("Derselbe Eingang wird vor dem Start nur einmal untersucht", probeArgumente.length === 1);
    const proxyQuelle = { adresse: "http://127.0.0.1:12345/video", proxied: true, referer: "https://hoster.example/" };
    await h.bildrateHolen(proxyQuelle, 0);
    pruefe("ffprobe liest den autorisierten lokalen Medienproxy ohne Hosterheader",
      !probeArgumente[1].includes("-headers") && probeArgumente[1].at(-1) === proxyQuelle.adresse);
    h.laufStarten(sitzung, 12);
    const erster = prozesse[0];
    pruefe("4a. Ein Seek verwendet dieselbe GPU und das gespeicherte Programm",
      erster.exe === "festes-ffmpeg.exe" && erster.args[erster.args.indexOf("-gpu") + 1] === "1"
      && erster.args.includes("vulkan=vk:7"));
    erster.prozess.stderr.emit("data", "VK_ERROR_OUT_OF_DEVICE_MEMORY");
    erster.prozess.emit("exit", 1);
    pruefe("4b. Speicherfehler wechselt weder GPU noch Stream-Prozess",
      prozesse.length === 1 && h.gpu.name === "neu gewählte GPU" && /Grafikspeicher/.test(sitzung.warnung));
    const antwort = () => ({ status: null, destroyed: false, writableEnded: false,
      writeHead(status) { this.status = status; }, end(text) { this.text = text; this.writableEnded = true; } });
    const fehlerAntwort = antwort();
    await h.stueckSenden(sitzung, 12, fehlerAntwort);
    pruefe("4c. Wiederholte Fragmentanfrage startet einen gescheiterten Stream nicht neu",
      fehlerAntwort.status === 502 && prozesse.length === 1);
    const weg = antwort();
    weg.destroyed = true;
    await h.stueckSenden(sitzung, 40, weg);
    pruefe("4d. Eine abgebrochene Anfrage löst keinen Seek oder Prozessstart aus", prozesse.length === 1);

    h.laufStarten(sitzung, 12);
    const alt = antwort();
    const wartend = h.stueckSenden(sitzung, 13, alt);
    setTimeout(() => h.laufStarten(sitzung, 40), 20);
    await wartend;
    pruefe("4e. Eine alte Anfrage kann den neueren Seek nicht zurücksetzen",
      alt.status === 409 && prozesse.length === 3 && sitzung.lauf.ab === 40);
    const offen = antwort();
    const abbrechend = h.stueckSenden(sitzung, 41, offen);
    setTimeout(() => { offen.destroyed = true; }, 20);
    await abbrechend;
    pruefe("4f. Ein Verbindungsabbruch beendet das Warten ohne weitere Antwort", offen.status === null && prozesse.length === 3);
    const beendet = { ...sitzung };
    const rest = antwort();
    const letzterAbruf = h.stueckSenden(beendet, 41, rest);
    beendet.beendet = true;
    await letzterAbruf;
    pruefe("Folgenwechsel gibt die Verbindung eines wartenden Segments frei",
      rest.status === 410 && rest.writableEnded && prozesse.length === 3);
    h.laufStarten(sitzung, 42);
    const vollePlatte = prozesse.at(-1).prozess;
    vollePlatte.stderr.emit("data", "No space left on device");
    vollePlatte.emit("exit", 1);
    const speicherAntwort = antwort();
    await h.stueckSenden(sitzung, 42, speicherAntwort);
    pruefe("4g. Volle Festplatte meldet den Grund und startet keinen neuen Encoder",
      /Kein freier Speicherplatz/.test(sitzung.warnung) && speicherAntwort.status === 502 && prozesse.length === 4);
    h.laufStarten(sitzung, 43);
    const startFehler = Object.assign(new Error("spawn ENOSPC"), { code: "ENOSPC" });
    prozesse.at(-1).prozess.emit("error", startFehler);
    prozesse.at(-1).prozess.emit("exit", null);
    const startAntwort = antwort();
    await h.stueckSenden(sitzung, 43, startAntwort);
    pruefe("4h. Auch ein Fehler beim Encoder-Start beendet die Anfrage sofort",
      startAntwort.status === 502 && prozesse.length === 5 && /Kein freier Speicherplatz/.test(sitzung.warnung));
    fs.rmSync(ordner, { recursive: true, force: true });
  }

  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
