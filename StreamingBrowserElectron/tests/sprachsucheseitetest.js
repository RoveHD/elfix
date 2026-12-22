"use strict";
// Die Erkennungsseite der Sprachsuche ohne Mikrofon und ohne Vosk: ein
// nachgebauter Erkenner liefert Saetze, geprueft wird, was die Seite meldet.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined ? "   -> " + d : ""}`); };
const ruhen = async () => { for (let i = 0; i < 10; i += 1) await new Promise((ok) => setImmediate(ok)); };

function buehne({ mikrofon = true, modellFehler = false, genau = false } = {}) {
  const gemeldet = [];
  const zustand = { befehl: null, erkenner: null, spurenGestoppt: 0, zeitgeber: [], uhr: 1_000_000, gesprochen: [], abgebrochen: 0 };
  class Erkenner {
    constructor() { this.horcher = {}; zustand.erkenner = this; }
    on(name, fn) { this.horcher[name] = fn; }
    acceptWaveform() {}
    remove() { this.entfernt = true; }
    setWords(an) { this.mitWorten = an; }
    retrieveFinalResult() { zustand.erzwungen = (zustand.erzwungen || 0) + 1; }
    sagen(text, worte) { this.horcher.result?.({ result: { text, ...(worte ? { result: worte } : {}) } }); }
    teil(text) { this.horcher.partialresult?.({ result: { partial: text } }); }
  }
  class Modell {
    constructor() {
      this.horcher = {};
      this.worker = { addEventListener() {}, terminate() {} };
      this.KaldiRecognizer = Erkenner;
      setImmediate(() => (modellFehler ? this.horcher.error?.({ error: "kaputt" }) : this.horcher.load?.({ result: true })));
    }
    on(name, fn) { this.horcher[name] = fn; }
  }
  const knoten = () => { const k = { connect() {}, disconnect() {} }; zustand.knoten = k; return k; };
  const fenster = {
    ElfixSprachsucheHost: {
      modellUrl: async () => "https://sprachmodell.elfix.invalid/de.tar.gz",
      mikrofon: async () => mikrofon,
      melden: (e) => gemeldet.push(e),
      onBefehl: (fn) => { zustand.befehl = fn; },
      konfig: async () => ({ genau })
    },
    btoa: (binaer) => Buffer.from(binaer, "binary").toString("base64"),
    Vosk: { Model: Modell },
    AudioContext: class { constructor() { this.sampleRate = 48000; this.destination = {}; }
      createMediaStreamSource() { return knoten(); } createScriptProcessor() { return knoten(); } close() { return Promise.resolve(); }
      resume() { return Promise.resolve(); }
      // Die natuerliche Stimme: "dekodiert" jede WAV zu 1,5 s Ton.
      decodeAudioData(puffer) { zustand.dekodiert = puffer.byteLength; return Promise.resolve({ duration: 1.5 }); }
      createBufferSource() {
        const quelle = { connect() {}, start() { zustand.tonGestartet += 1; }, stop() { zustand.tonGestoppt += 1; } };
        zustand.tonQuelle = quelle;
        return quelle;
      } },
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => { zustand.spurenGestoppt += 1; } }] }) } },
    console,
    // Sprachausgabe: merkt sich die Aeusserungen; onend ruft der Test selbst.
    speechSynthesis: { getVoices: () => [], cancel: () => { zustand.abgebrochen += 1; }, speak: (rede) => { zustand.gesprochen.push(rede); } },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    Date: { now: () => zustand.uhr },
    setTimeout: (fn, ms) => { const t = { fn, ms }; zustand.zeitgeber.push(t); return t; },
    clearTimeout: (t) => { if (t) t.fn = null; }
  };
  fenster.window = fenster;
  fenster.globalThis = fenster;
  vm.createContext(fenster);
  for (const datei of ["shared/sprachsuche-text.js", "shared/sprachsuche-seite.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", datei), "utf8"), fenster);
  }
  const ablaufen = () => { const offen = zustand.zeitgeber.filter((t) => t.fn); zustand.zeitgeber = []; for (const t of offen) t.fn(); };
  return { gemeldet, zustand, ablaufen, typen: () => gemeldet.map((e) => e.typ + (e.zustand ? ":" + e.zustand : "")) };
}

(async () => {
  // --- Knopf: der naechste Satz ist die Suche ---
  const k = buehne();
  pruefe("Die Seite meldet sich bereit", k.gemeldet[0]?.typ === "bereit");
  k.zustand.befehl({ typ: "start", modus: "einmal" });
  await ruhen();
  pruefe("Nach dem Knopf hoert sie zu", k.typen().includes("zustand:hoert"), k.typen().join(","));
  k.zustand.erkenner.teil("such nach brea");
  pruefe("Teilergebnisse gehen an die Oberflaeche", k.gemeldet.some((e) => e.typ === "teil" && e.text === "such nach brea"));
  k.zustand.erkenner.sagen("such nach breaking bad");
  const anfrage = k.gemeldet.find((e) => e.typ === "anfrage");
  pruefe("Der Satz wird bereinigt zur Suche", anfrage?.text === "breaking bad" && anfrage.quelle === "knopf", JSON.stringify(anfrage));
  pruefe("Danach ist das Mikrofon zu", k.zustand.spurenGestoppt === 1 && k.typen().at(-1) === "zustand:aus", k.typen().join(","));

  // --- Knopf ohne Sprechen ---
  const s = buehne();
  s.zustand.befehl({ typ: "start", modus: "einmal" });
  await ruhen();
  s.ablaufen();
  pruefe("Wer nichts sagt, bekommt 'nichts' und das Mikrofon geht zu",
    s.typen().includes("nichts") && s.zustand.spurenGestoppt === 1, s.typen().join(","));

  // --- Hey Elfix ---
  const w = buehne();
  w.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  pruefe("Im Weckwortbetrieb wartet sie", w.typen().at(-1) === "zustand:wartet", w.typen().join(","));
  w.zustand.erkenner.sagen("und dann hat er gesagt dass breaking bad toll ist");
  pruefe("Ein Satz ohne Weckwort sucht nichts", !w.gemeldet.some((e) => e.typ === "anfrage"));
  w.zustand.erkenner.teil("hey elf fix");
  pruefe("Das Weckwort wird schon im Teilergebnis gemeldet", w.gemeldet.some((e) => e.typ === "weckwort"));
  w.zustand.erkenner.sagen("hey elf fix avatar die sieben häfen");
  const direkt = w.gemeldet.find((e) => e.typ === "anfrage");
  pruefe("'Hey Elfix <Titel>' sucht sofort", direkt?.text === "avatar die sieben häfen" && direkt.quelle === "weckwort", JSON.stringify(direkt));
  pruefe("und hoert danach weiter auf das Weckwort", w.zustand.spurenGestoppt === 0 && w.typen().at(-1) === "zustand:wartet");
  w.zustand.erkenner.sagen("hey elfix");
  pruefe("Nur das Weckwort: sie hoert auf den naechsten Satz", w.typen().at(-1) === "zustand:hoert", w.typen().join(","));
  w.zustand.erkenner.sagen("zeig mir one piece");
  const danach = w.gemeldet.filter((e) => e.typ === "anfrage").at(-1);
  pruefe("Der naechste Satz ist die Suche", danach?.text === "one piece", JSON.stringify(danach));
  w.zustand.erkenner.sagen("one piece ist super");
  pruefe("Und danach zaehlt wieder nur das Weckwort", w.gemeldet.filter((e) => e.typ === "anfrage").length === 2);
  w.zustand.erkenner.sagen("hey elfix");
  w.ablaufen();
  pruefe("Kommt nach dem Weckwort nichts, wartet sie wieder", w.typen().at(-1) === "zustand:wartet" && w.zustand.spurenGestoppt === 0,
    w.typen().slice(-3).join(","));

  // --- Knopf waehrend Hey Elfix ---
  w.zustand.befehl({ typ: "start", modus: "einmal" });
  await ruhen();
  w.zustand.erkenner.sagen("dark");
  pruefe("Der Knopf bei laufendem Hey Elfix sucht den Satz", w.gemeldet.filter((e) => e.typ === "anfrage").at(-1)?.text === "dark");
  pruefe("und kehrt zum Weckwort zurueck, statt das Mikrofon zu schliessen",
    w.zustand.spurenGestoppt === 0 && w.typen().at(-1) === "zustand:wartet", w.typen().slice(-3).join(","));
  w.zustand.befehl({ typ: "stopp" });
  pruefe("Stopp schliesst das Mikrofon", w.zustand.spurenGestoppt === 1 && w.typen().at(-1) === "zustand:aus");

  // --- Befehle: der ganze Satz reist als roh mit ---
  const b = buehne();
  b.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  b.zustand.erkenner.sagen("hey elfix spiel weiter");
  const befehl = b.gemeldet.find((e) => e.typ === "anfrage");
  pruefe("Ein Befehl kommt mit dem ganzen Satz (roh) an", befehl?.roh === "spiel weiter" && befehl.text === "weiter",
    JSON.stringify(befehl));

  // --- Nachfrage: der naechste Satz ist die Antwort, ohne Weckwort ---
  b.zustand.befehl({ typ: "start", modus: "einmal", nachfrage: true });
  await ruhen();
  pruefe("Bei einer Nachfrage hoert sie zu", b.typen().at(-1) === "zustand:hoert", b.typen().slice(-2).join(","));
  b.zustand.erkenner.sagen("nummer zwei");
  const antwort = b.gemeldet.filter((e) => e.typ === "anfrage").at(-1);
  pruefe("Die Antwort kommt als Nachfrage an", antwort?.quelle === "nachfrage" && antwort.roh === "nummer zwei", JSON.stringify(antwort));
  pruefe("und danach wartet sie wieder auf das Weckwort", b.typen().at(-1) === "zustand:wartet" && b.zustand.spurenGestoppt === 0,
    b.typen().slice(-2).join(","));
  b.zustand.erkenner.sagen("hey elfix pause");
  pruefe("Der naechste Weckwortsatz ist keine Nachfrage mehr",
    b.gemeldet.filter((e) => e.typ === "anfrage").at(-1)?.quelle === "weckwort");
  // Auch ein "nein" ist eine Antwort - selbst wenn die Bereinigung nichts uebrig laesst.
  b.zustand.befehl({ typ: "start", modus: "einmal", nachfrage: true });
  await ruhen();
  b.zustand.erkenner.sagen("bitte");
  const leer = b.gemeldet.filter((e) => e.typ === "anfrage").at(-1);
  pruefe("Eine Nachfrage meldet auch kurze Antworten", leer?.quelle === "nachfrage" && leer.roh === "bitte", JSON.stringify(leer));

  // --- Sprachausgabe: Echo, Unterbrechen, spaeteres Wiederholen ---
  const e = buehne();
  e.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  e.zustand.befehl({ typ: "sprechen", text: "Springe zwei Folgen weiter", sprache: "de" });
  pruefe("ELFIX spricht die Antwort", e.zustand.gesprochen.at(-1)?.text === "Springe zwei Folgen weiter");
  e.zustand.erkenner.sagen("springe zwei folgen weiter");
  pruefe("Die eigene Stimme loest nichts aus", !e.gemeldet.some((x) => x.typ === "anfrage"));
  e.zustand.erkenner.teil("hey elfix");
  pruefe("Weckwort waehrend der Antwort unterbricht", e.zustand.abgebrochen >= 1
    && e.gemeldet.some((x) => x.typ === "gesprochen" && x.unterbrochen === true), JSON.stringify(e.gemeldet.filter((x) => x.typ === "gesprochen")));
  e.zustand.uhr += 2000;
  e.zustand.erkenner.sagen("springe zwei folgen weiter");
  pruefe("Kurz danach gilt ein gleichlautender Satz noch als Echo", !e.gemeldet.some((x) => x.typ === "anfrage"));
  // Eine halbe Stunde spaeter, per Knopf: derselbe Befehl ist ein Befehl.
  e.zustand.uhr += 30 * 60000;
  e.zustand.befehl({ typ: "start", modus: "einmal" });
  await ruhen();
  e.zustand.erkenner.sagen("spring zwei folgen weiter");
  pruefe("Spaeter ist derselbe Satz wieder ein Befehl, kein Echo",
    e.gemeldet.some((x) => x.typ === "anfrage" && x.roh === "spring zwei folgen weiter"), JSON.stringify(e.gemeldet.slice(-3)));
  // --- Natuerliche Stimme (WAV ueber WebAudio): dieselbe Echo-Sperre ---
  const tonStimme = buehne();
  tonStimme.zustand.tonGestartet = 0;
  tonStimme.zustand.tonGestoppt = 0;
  tonStimme.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  const abgebrochenVorher = tonStimme.zustand.abgebrochen;
  tonStimme.zustand.befehl({ typ: "sprechen", text: "Öffne Bleach", sprache: "de", audio: new Uint8Array(4000) });
  await ruhen();
  pruefe("Eine fertige WAV wird abgespielt, nicht von Windows gesprochen",
    tonStimme.zustand.tonGestartet === 1 && tonStimme.zustand.dekodiert === 4000 && !tonStimme.zustand.gesprochen.length);
  tonStimme.zustand.erkenner.sagen("öffne bleach");
  pruefe("Auch die natuerliche Stimme loest nichts aus", !tonStimme.gemeldet.some((x) => x.typ === "anfrage"));
  tonStimme.zustand.erkenner.teil("hey elfix");
  pruefe("Weckwort stoppt die natuerliche Stimme", tonStimme.zustand.tonGestoppt >= 1
    && tonStimme.gemeldet.some((x) => x.typ === "gesprochen" && x.unterbrochen === true) && tonStimme.zustand.abgebrochen >= abgebrochenVorher);
  const tonEnde = buehne();
  tonEnde.zustand.tonGestartet = 0;
  tonEnde.zustand.tonGestoppt = 0;
  tonEnde.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  tonEnde.zustand.befehl({ typ: "sprechen", text: "Leiser", sprache: "de", audio: new Uint8Array(3000) });
  await ruhen();
  tonEnde.zustand.tonQuelle.onended();
  pruefe("Ende der WAV meldet 'gesprochen'", tonEnde.gemeldet.some((x) => x.typ === "gesprochen" && !x.unterbrochen));

  // --- Weckwort bei laufendem Film (gemeldet 15.12.2026: reagiert selten,
  // haengt bei "Ich hoere") ---
  const vf = buehne();
  vf.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  vf.zustand.erkenner.teil("und dann ging er nach hause hell fix");
  const vorl = vf.gemeldet.filter((x) => x.typ === "weckwort");
  pruefe("Verdacht im Teilergebnis meldet nur vorlaeufig", vorl.length === 1 && vorl[0].vorlaeufig === true, JSON.stringify(vorl));
  vf.zustand.erkenner.teil("und dann ging er nach hause hell fix mach leiser");
  vf.ablaufen();
  pruefe("Bleibt das Teilergebnis stehen, wird das Ende erzwungen", vf.zustand.erzwungen === 1, String(vf.zustand.erzwungen));
  vf.zustand.erkenner.sagen("und dann ging er nach hause hell fix mach leiser");
  const anfrageFilm = vf.gemeldet.find((x) => x.typ === "anfrage");
  pruefe("Weckwort mitten im Filmdialog weckt, Befehl ist der Rest", anfrageFilm?.roh === "mach leiser", JSON.stringify(anfrageFilm));
  const zurueck = buehne();
  zurueck.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  zurueck.zustand.erkenner.teil("hey elf fix");
  zurueck.zustand.erkenner.sagen("hey elfen");
  pruefe("Faellt das Weckwort im Endergebnis weg: still zuruecknehmen",
    zurueck.gemeldet.some((x) => x.typ === "nichts" && x.still === true), JSON.stringify(zurueck.gemeldet.slice(-2)));
  const bestaetigt = buehne();
  bestaetigt.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  bestaetigt.zustand.erkenner.teil("hell fix");
  bestaetigt.zustand.erkenner.sagen("hell fix");
  const weckBest = bestaetigt.gemeldet.filter((x) => x.typ === "weckwort");
  pruefe("Erst das Endergebnis bestaetigt das Weckwort", weckBest.length === 2 && !weckBest[1].vorlaeufig, JSON.stringify(weckBest));
  bestaetigt.zustand.erkenner.teil("öffne");
  bestaetigt.zustand.erkenner.teil("öffne bleach");
  for (const t of bestaetigt.zustand.zeitgeber) if (t.fn && t.ms === 1200) { const fn = t.fn; t.fn = null; fn(); }
  pruefe("Auch der Befehl danach wird ohne Pause abgeschlossen", bestaetigt.zustand.erzwungen >= 1);

  const st = buehne();
  st.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  st.zustand.befehl({ typ: "sprechen", text: "Hier sind fünf Vorschläge für dich", sprache: "de" });
  st.zustand.erkenner.sagen("stopp");
  pruefe("\"Stopp\" unterbricht und ist selbst kein Befehl", st.zustand.abgebrochen >= 1 && !st.gemeldet.some((x) => x.typ === "anfrage"));

  // --- Genaue Erkennung: der Befehl wird ueber Wortzeiten ausgeschnitten ---
  const g = buehne({ genau: true });
  g.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  pruefe("Mit genauer Erkennung liefert Vosk Wortzeiten", g.zustand.erkenner.mitWorten === true);
  // 48 kHz; jede Probe traegt ihre Zeit, damit man sieht, was ausgeschnitten wurde.
  let probe = 0;
  const fuettern = (sekunden) => {
    for (let i = 0; i < sekunden * 48000 / 4800; i += 1) {
      const block = Float32Array.from({ length: 4800 }, () => ((probe++) / 48000) / 10);
      g.zustand.knoten.onaudioprocess({ inputBuffer: { getChannelData: () => block } });
    }
  };
  fuettern(1.3);
  // "Hey Elfix" endet bei 1,0 s - Vosk meldet das aber erst bei 1,3 s, waehrend
  // "naechste" (ab 1,1 s) schon gesprochen wird.
  g.zustand.erkenner.sagen("hey elfix", [{ word: "hey", start: 0.2, end: 0.5 }, { word: "elfix", start: 0.5, end: 1.0 }]);
  fuettern(1.2);
  g.zustand.erkenner.sagen("nächste folge", [{ word: "nächste", start: 1.1, end: 1.6 }, { word: "folge", start: 1.6, end: 2.1 }]);
  const genauAnfrage = g.gemeldet.find((x) => x.typ === "anfrage");
  const wav = genauAnfrage?.audio ? Buffer.from(genauAnfrage.audio, "base64") : null;
  const proben = wav ? (wav.length - 44) / 2 : 0;
  const erste = wav ? wav.readInt16LE(44) / 32767 * 10 : -1;
  pruefe("Die Aufnahme beginnt vor \"naechste\" (1,1 s), nicht beim spaeten Satzende", wav && erste > 0.7 && erste < 1.1,
    `erste Probe bei ${erste.toFixed(2)} s`);
  pruefe("und reicht bis nach \"folge\" (2,1 s + Nachlauf)", Math.abs(proben / 16000 - (2.4 - 0.75)) < 0.05, `${(proben / 16000).toFixed(2)} s`);
  pruefe("Wortzeiten kommen nicht als Weckwort-Rest mit", genauAnfrage?.mitWeckwort === false);

  // --- Zweitpruefung: beinahe "Hey Elfix" (echte Stimme: "hell sechs startet ...") ---
  const z = buehne({ genau: true });
  z.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  const block = Float32Array.from({ length: 4800 }, () => 0.1);
  for (let i = 0; i < 20; i += 1) z.zustand.knoten.onaudioprocess({ inputBuffer: { getChannelData: () => block } });
  z.zustand.erkenner.sagen("hell sechs startet tag enthalten", [{ word: "hell", start: 0.1, end: 0.4 }, { word: "enthalten", start: 1.2, end: 1.8 }]);
  const pruefung = z.gemeldet.find((x) => x.typ === "weckpruefung");
  pruefe("Beinahe-Weckwort geht mit Aufnahme zur Zweitpruefung", pruefung && pruefung.roh === "hell sechs startet tag enthalten" && pruefung.audio.length > 100,
    JSON.stringify(z.typen()));
  pruefe("... aber nicht als Anfrage", !z.gemeldet.some((x) => x.typ === "anfrage"));
  z.zustand.befehl({ typ: "geweckt" });
  pruefe("Bestaetigt: die Seite hoert auf den Befehl", z.typen().includes("weckwort") && z.typen().at(-1) === "zustand:hoert", z.typen().join(","));
  z.zustand.erkenner.sagen("nächste folge", [{ word: "nächste", start: 2.0, end: 2.4 }, { word: "folge", start: 2.4, end: 2.8 }]);
  pruefe("... und der naechste Satz ist der Befehl", z.gemeldet.some((x) => x.typ === "anfrage" && x.roh === "nächste folge"));
  const kein = buehne({ genau: true });
  kein.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  kein.zustand.erkenner.sagen("das ist ein ganz normaler satz im film");
  pruefe("Gewoehnliche Filmsaetze loesen keine Zweitpruefung aus", !kein.gemeldet.some((x) => x.typ === "weckpruefung"));

  // --- Laufendes Fenster: "Hey Elfix", das Vosk gar nicht hoert ---
  const lf = buehne({ genau: true });
  lf.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  // 0,1 s je Block: Raumrauschen oder Stimme.
  const ton = (sekunden, pegel) => {
    for (let i = 0; i < Math.round(sekunden * 10); i += 1) {
      const teil = Float32Array.from({ length: 4800 }, (_, n) => pegel * Math.sin(n / 7));
      lf.zustand.knoten.onaudioprocess({ inputBuffer: { getChannelData: () => teil } });
    }
  };
  const fensterZahl = () => lf.gemeldet.filter((x) => x.typ === "weckpruefung" && x.fenster).length;
  ton(6, 0.0005);
  pruefe("Stille wird nicht geprueft", fensterZahl() === 0, String(fensterZahl()));
  ton(3, 0.2);
  pruefe("Solange jemand spricht, geht jede Sekunde ein Fenster zur Pruefung", fensterZahl() >= 2 && fensterZahl() <= 4, String(fensterZahl()));
  const fund = lf.gemeldet.filter((x) => x.fenster).at(-1);
  const fundS = (Buffer.from(fund.audio, "base64").length - 44) / 32000;
  pruefe("Ein Fenster ist hoechstens 3,2 s lang und nennt seine Stelle", fundS <= 3.21 && fundS > 1.5 && Number.isFinite(fund.ab), `${fundS} s`);
  lf.zustand.befehl({ typ: "geweckt", ab: fund.ab });
  pruefe("Bestaetigt: sie hoert zu", lf.typen().slice(-2).join() === "weckwort,zustand:hoert", lf.typen().slice(-2).join());
  const vorher = fensterZahl();
  ton(1.5, 0.2);
  pruefe("Solange gesprochen wird, ist der Befehl nicht zu Ende", !lf.gemeldet.some((x) => x.typ === "anfrage") && fensterZahl() === vorher);
  // Danach redet nur noch der Film, deutlich leiser als die Stimme.
  ton(1.2, 0.04);
  const ausFenster = lf.gemeldet.filter((x) => x.typ === "anfrage");
  pruefe("Leiser Filmton haelt den Befehl nicht offen", ausFenster.length === 1 && ausFenster[0].ausFenster === true && ausFenster[0].audio.length > 1000);
  lf.zustand.erkenner.sagen("hey elfix öffne bleach", [{ word: "hey", start: 7, end: 7.3 }, { word: "bleach", start: 10, end: 10.6 }]);
  pruefe("Meldet Vosk denselben Satz spaeter, wird er kein zweiter Befehl", lf.gemeldet.filter((x) => x.typ === "anfrage").length === 1);
  lf.zustand.erkenner.sagen("hey elfix öffne bleach nächste folge", [{ word: "hey", start: 7, end: 7.3 }, { word: "bleach", start: 10, end: 10.6 },
    { word: "nächste", start: 12.5, end: 13 }, { word: "folge", start: 13, end: 13.4 }]);
  pruefe("Hoert Vosk danach noch weiter, wird der alte Teil nicht wiederholt", lf.gemeldet.filter((x) => x.typ === "anfrage").length === 1);
  lf.zustand.befehl({ typ: "geweckt", ab: fund.ab });
  pruefe("Eine verspaetete Bestaetigung weckt nicht noch einmal", lf.typen().at(-1) === "zustand:wartet", lf.typen().at(-1));
  lf.zustand.befehl({ typ: "geweckt", weiter: true });
  ton(2, 0.0005);
  pruefe("Nur \"Hey Elfix\": sie wartet auf den Befehl, ohne ihn leer abzuschicken", lf.typen().at(-1) === "zustand:hoert", lf.typen().at(-1));
  ton(1, 0.2);
  ton(1.2, 0.0005);
  const danachBefehl = lf.gemeldet.filter((x) => x.typ === "anfrage").at(-1);
  pruefe("... und schickt ihn, sobald er gesagt ist", danachBefehl.mitWeckwort === false && danachBefehl.ausFenster === true && lf.typen().at(-1) === "zustand:wartet");
  lf.zustand.befehl({ typ: "geweckt", weiter: true });
  ton(9.5, 0.0005);
  pruefe("Kommt nichts mehr, meldet sie das und wartet wieder", lf.typen().slice(-2).join() === "nichts,zustand:wartet", lf.typen().slice(-2).join());

  // --- Fehler ---
  const m = buehne({ mikrofon: false });
  m.zustand.befehl({ typ: "start", modus: "einmal" });
  await ruhen();
  const ohne = m.gemeldet.find((e) => e.typ === "fehler");
  pruefe("Ohne Mikrofonfreigabe: Fehler, kein Modellfehler", ohne && ohne.modell === false, JSON.stringify(ohne));
  const f = buehne({ modellFehler: true });
  f.zustand.befehl({ typ: "start", modus: "weckwort" });
  await ruhen();
  const kaputt = f.gemeldet.find((e) => e.typ === "fehler");
  pruefe("Ein kaputtes Modell wird als Modellfehler gemeldet", kaputt?.modell === true, JSON.stringify(kaputt));
  pruefe("und der Zustand geht auf aus", f.typen().at(-1) === "zustand:aus");

  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
