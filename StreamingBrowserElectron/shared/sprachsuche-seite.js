"use strict";

// Die unsichtbare Erkennungsseite der Sprachsuche.
//
// Zwei Arten zuzuhoeren:
//   einmal   - nach dem Mikrofonknopf: der naechste Satz ist die Suche,
//              danach ist das Mikrofon wieder zu.
//   weckwort - "Hey Elfix" ist eingeschaltet: das Mikrofon bleibt offen, und
//              nur ein Satz mit dem Weckwort zaehlt. Steht der Titel gleich
//              dahinter ("hey elfix avatar"), wird sofort gesucht; sonst ist
//              der naechste Satz die Suche.
// Erkannt wird mit Vosk in einem Worker dieser Seite - offline.
(function sprachsucheSeite() {
  const host = window.ElfixSprachsucheHost;
  const text = window.ELFIX_SPRACHSUCHE_TEXT;
  if (!host || !text || !window.Vosk) return;

  const STILLE_MS = 8000;
  let modell = null;
  let audio = null;
  let modus = "aus";
  let wartetAufAnfrage = false;
  let weckGemeldet = false;
  let frist = null;
  // Wer bei laufendem "Hey Elfix" den Knopf drueckt, hoert danach wieder
  // auf das Weckwort - statt das Mikrofon ganz zu schliessen.
  let danach = "aus";
  // Der Sprachassistent hat nachgefragt ("Welche meinst du?"): der naechste
  // Satz ist die Antwort, auch ohne Weckwort.
  let nachfrage = false;

  const melden = (ereignis) => host.melden(ereignis);

  // --- Sprachausgabe ("Hey ELFIX" antwortet) ---------------------------------
  //
  // Gesprochen wird hier, auf derselben Seite, die zuhoert - nur so weiss die
  // Erkennung genau, wann sie sich selbst hoert. Solange ELFIX spricht und
  // eine knappe Sekunde danach zaehlt nur das Weckwort oder "Stopp": das
  // bricht die Antwort ab (unterbrechen). Was sonst gehoert wird, ist das
  // eigene Echo und wird verworfen - auch spaeter noch, wenn es dem
  // Gesprochenen zu sehr aehnelt.
  // Nur Stimmen, die lokal laufen (localService): "Online (Natural)"-Stimmen
  // schickten den Text an einen Dienst.
  let konfig = { empfindlichkeit: "normal", mikrofon: "", genau: false };
  let spricht = false;
  let nachhallBis = 0;
  let zuletztGesprochen = "";
  const NACHHALL_MS = 900;
  // So lange nach dem Ende einer Antwort gilt ein sehr aehnlicher Satz noch
  // als Echo (Raumhall, spaete Endergebnisse von Vosk). Danach ist derselbe
  // Wortlaut wieder ein Befehl - sonst verwarf ELFIX "spring zwei Folgen
  // weiter", wenn es das irgendwann selbst gesagt hatte.
  const ECHO_MS = 5000;
  let gesprochenEnde = 0;
  const STOPP = /^(?:stopp|stop|halt|sei still|ruhe|schweig|danke|passt|ok danke|genug|aus|shut up|be quiet|that s enough|arrete|basta|para)$/u;

  function aehnlich(a, b) {
    const worte = (t) => new Set(String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2));
    const x = worte(a);
    const y = worte(b);
    if (!x.size || !y.size) return 0;
    let gemeinsam = 0;
    for (const w of x) if (y.has(w)) gemeinsam += 1;
    return gemeinsam / x.size;
  }

  function stimmeFinden(wunsch, sprache) {
    const stimmen = (window.speechSynthesis?.getVoices?.() || []).filter((stimme) => stimme.localService !== false);
    return stimmen.find((stimme) => stimme.voiceURI === wunsch)
      || stimmen.find((stimme) => String(stimme.lang || "").toLowerCase().startsWith(String(sprache || "de").toLowerCase()))
      || null;
  }

  function sprechenBeenden(unterbrochen = false) {
    if (!spricht) return;
    spricht = false;
    nachhallBis = Date.now() + NACHHALL_MS;
    gesprochenEnde = Date.now();
    melden({ typ: "gesprochen", unterbrochen });
  }

  // Die natuerliche Stimme (Piper) kommt als fertige WAV aus dem Hauptprozess
  // und laeuft ueber WebAudio - die Seite erlaubt keine Medienquellen (CSP),
  // WebAudio braucht keine. Dieselbe Echo-Sperre wie bei der Windows-Stimme.
  let tonKontext = null;
  let wiedergabe = null;
  function wiedergabeStoppen() {
    const laufend = wiedergabe;
    wiedergabe = null;
    if (laufend) { try { laufend.quelle.stop(); } catch { /* schon zu Ende */ } }
  }

  function sprechenTon(auftrag, satz) {
    const bytes = auftrag.audio instanceof Uint8Array ? auftrag.audio : new Uint8Array(auftrag.audio);
    const puffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    tonKontext = tonKontext || new AudioContext();
    tonKontext.resume?.().catch(() => {});
    zuletztGesprochen = satz;
    spricht = true;
    const ende = () => {
      const war = spricht;
      sprechenBeenden(false);
      if (war && auftrag.danachZuhoeren) setTimeout(() => { if (!spricht) starten("einmal", true); }, NACHHALL_MS);
    };
    tonKontext.decodeAudioData(puffer).then((ton) => {
      if (!spricht || zuletztGesprochen !== satz) return;
      const quelle = tonKontext.createBufferSource();
      quelle.buffer = ton;
      quelle.connect(tonKontext.destination);
      const eintrag = { quelle };
      quelle.onended = () => { if (wiedergabe === eintrag) { wiedergabe = null; ende(); } };
      wiedergabe = eintrag;
      quelle.start();
      // Bleibt onended aus (Ausgabegeraet weg), gibt die Uhr frei.
      setTimeout(() => { if (wiedergabe === eintrag) { wiedergabeStoppen(); ende(); } }, ton.duration * 1000 + 2000);
    }).catch(() => {
      // Nicht abspielbar: die Windows-Stimme sagt es.
      spricht = false;
      sprechen({ ...auftrag, audio: null });
    });
  }

  function sprechen(auftrag) {
    const synth = window.speechSynthesis;
    const satz = String(auftrag?.text || "").trim().slice(0, 400);
    wiedergabeStoppen();
    if (satz && auftrag?.audio && auftrag.audio.byteLength > 44) { synth?.cancel(); sprechenTon(auftrag, satz); return; }
    if (!synth || !satz) { melden({ typ: "gesprochen" }); return; }
    synth.cancel();
    const rede = new SpeechSynthesisUtterance(satz);
    const stimme = stimmeFinden(auftrag.stimme, auftrag.sprache);
    if (stimme) { rede.voice = stimme; rede.lang = stimme.lang; } else rede.lang = auftrag.sprache || "de";
    rede.rate = Math.max(0.7, Math.min(1.6, Number(auftrag.tempo) || 1.1));
    zuletztGesprochen = satz;
    spricht = true;
    const ende = () => {
      const war = spricht;
      sprechenBeenden(false);
      if (war && auftrag.danachZuhoeren) setTimeout(() => { if (!spricht) starten("einmal", true); }, NACHHALL_MS);
    };
    rede.onend = ende;
    rede.onerror = ende;
    // Ein haengendes onend (kommt vor, wenn die Ausgabe wechselt) gibt die
    // Erkennung trotzdem wieder frei.
    setTimeout(() => { if (spricht && zuletztGesprochen === satz) { synth.cancel(); ende(); } }, 2000 + satz.length * 120);
    synth.speak(rede);
  }

  function unterbrechen() {
    if (!spricht) return;
    wiedergabeStoppen();
    window.speechSynthesis?.cancel();
    sprechenBeenden(true);
  }

  // Waehrend ELFIX spricht oder gerade gesprochen hat: was zaehlt?
  // true = Satz verwerfen.
  function eigenesEcho(satz) {
    if (spricht || Date.now() < nachhallBis) {
      const weck = text.weckwort(satz, konfig);
      if (weck.erkannt) { unterbrechen(); return false; }
      if (STOPP.test(satz)) { unterbrechen(); return true; }
      return true;
    }
    return Boolean(zuletztGesprochen) && Date.now() - gesprochenEnde < ECHO_MS
      && aehnlich(satz, zuletztGesprochen) >= 0.6 && satz.split(" ").length >= 3;
  }

  function einmalFertig() {
    nachfrage = false;
    if (danach !== "weckwort") { stoppen(); return; }
    modus = "weckwort";
    danach = "aus";
    wartetAufAnfrage = false;
    weckGemeldet = false;
    melden({ typ: "zustand", zustand: "wartet" });
  }

  // createModel wartet nur auf "load" - ein Fehler im Worker liesse es ewig
  // haengen. Deshalb hier selbst: Laden, Fehler oder Frist, was zuerst kommt.
  function modellLaden() {
    if (!modell) {
      modell = host.modellUrl().then((url) => new Promise((fertig, fehler) => {
        const geladen = new window.Vosk.Model(url);
        // terminate() des Modells loescht ein Modell, das es dann nicht gibt.
        const beenden = () => { try { geladen.worker.terminate(); } catch { /* schon fort */ } };
        const uhr = setTimeout(() => { beenden(); fehler(new Error("Das Sprachmodell lädt nicht")); }, 90000);
        geladen.on("load", (nachricht) => {
          clearTimeout(uhr);
          if (nachricht.result) fertig(geladen);
          else { beenden(); fehler(Object.assign(new Error("Das Sprachmodell ist beschädigt"), { modell: true })); }
        });
        geladen.on("error", (nachricht) => {
          clearTimeout(uhr);
          beenden();
          console.warn("Vosk:", nachricht.error);
          fehler(Object.assign(new Error("Das Sprachmodell konnte nicht geladen werden"), { modell: true }));
        });
        geladen.worker.addEventListener("error", () => {
          clearTimeout(uhr);
          fehler(Object.assign(new Error("Die Spracherkennung ist abgestürzt"), { modell: true }));
        });
      }));
      modell.catch(() => { modell = null; });
    }
    return modell;
  }

  function fristSetzen() {
    clearTimeout(frist);
    frist = setTimeout(() => {
      // Solange ELFIX noch die Frage vorliest, laeuft die Frist fuer die
      // Antwort noch gar nicht.
      if (spricht) { fristSetzen(); return; }
      melden({ typ: "nichts" });
      if (modus === "einmal") einmalFertig();
      else { wartetAufAnfrage = false; weckGemeldet = false; melden({ typ: "zustand", zustand: "wartet" }); }
    }, STILLE_MS);
  }

  // --- Genaue Befehlserkennung -------------------------------------------------
  //
  // Vosk hoert dauernd zu und erkennt das Weckwort; den Befehl danach schickt
  // diese Seite zusaetzlich als Aufnahme mit (nur, wenn "Befehle genauer
  // erkennen" an ist). Der Hauptprozess laesst ihn einmal durch Qwen3-ASR
  // laufen - lokal, an 127.0.0.1. Gesammelt wird je Satz: was seit dem
  // letzten Endergebnis von Vosk ankam, hoechstens zwoelf Sekunden.
  // Ein Ringpuffer mit fortlaufender Probennummer: Vosk nennt zu jedem Wort
  // Anfang und Ende in Sekunden seit dem Start des Erkenners (setWords). Damit
  // wird genau der Satz ausgeschnitten, samt etwas Vorlauf.
  //
  // Vorher wurde bei jedem Endergebnis von Vosk geleert. Vosk meldet ein Satz-
  // ende aber erst nach einer Pause - wer nach "Hey Elfix" gleich weiter-
  // sprach, verlor den Anfang. Gemessen am 15.12.2026 in der echten App:
  // Vosk hoerte "naechste folge", die genaue Erkennung bekam nur "... folge"
  // und schrieb "Der Folge".
  const AUFNAHME_S = 20;
  const VORLAUF_S = 0.35;
  const NACHLAUF_S = 0.3;
  let aufnahme = { teile: [], beginn: 0, gesamt: 0, rate: 48000 };
  let letzteAufnahme = null;
  let letzteWorte = null; // Voskens Wortzeiten des letzten Endergebnisses
  let letztesSatzende = 0; // Probennummer, bis zu der der vorige Satz reichte

  /**
   * Den letzten Satz erst ab Wort `index` (das Weckwort mitten im Satz): der
   * Filmdialog davor gehoert nicht zum Befehl.
   */
  function aufnahmeAbWort(index) {
    if (!index || !Array.isArray(letzteWorte) || !Number.isFinite(letzteWorte[index]?.start)) return;
    const rate = aufnahme.rate;
    const proben = ausschneiden((letzteWorte[index].start - VORLAUF_S) * rate, (letzteWorte[letzteWorte.length - 1].end + NACHLAUF_S) * rate);
    if (proben) letzteAufnahme = { proben, rate };
  }

  function aufnehmen(block) {
    if (!konfig.genau) { aufnahme.gesamt += block.length; return; }
    aufnahme.teile.push(new Float32Array(block));
    aufnahme.gesamt += block.length;
    let laenge = aufnahme.gesamt - aufnahme.beginn;
    while (laenge > aufnahme.rate * AUFNAHME_S && aufnahme.teile.length > 1) {
      const weg = aufnahme.teile.shift().length;
      aufnahme.beginn += weg;
      laenge -= weg;
    }
    pegelMerken(block);
    fensterMelden();
  }

  function ausschneiden(von, bis) {
    const start = Math.max(aufnahme.beginn, Math.floor(von));
    const ende = Math.min(aufnahme.gesamt, Math.ceil(bis));
    if (ende <= start) return null;
    const proben = new Float32Array(ende - start);
    let stelle = aufnahme.beginn;
    for (const teil of aufnahme.teile) {
      const teilEnde = stelle + teil.length;
      if (teilEnde > start && stelle < ende) {
        const a = Math.max(start, stelle) - stelle;
        const b = Math.min(ende, teilEnde) - stelle;
        proben.set(teil.subarray(a, b), Math.max(start, stelle) - start);
      }
      stelle = teilEnde;
    }
    return proben;
  }

  /**
   * Den Satz eines Endergebnisses ausschneiden. `worte` sind Voskens
   * Wortzeiten ([{ start, end, word }]); ohne sie alles seit dem vorigen
   * Satzende plus Vorlauf.
   */
  function aufnahmeAbschliessen(worte) {
    letzteWorte = Array.isArray(worte) && worte.length ? worte : null;
    if (!konfig.genau) { letzteAufnahme = null; return; }
    const rate = aufnahme.rate;
    let von;
    let bis;
    if (Array.isArray(worte) && worte.length && Number.isFinite(worte[0]?.start)) {
      von = (worte[0].start - VORLAUF_S) * rate;
      bis = (worte[worte.length - 1].end + NACHLAUF_S) * rate;
    } else {
      von = letztesSatzende - VORLAUF_S * rate;
      bis = aufnahme.gesamt;
    }
    letztesSatzende = Math.min(aufnahme.gesamt, bis);
    const proben = ausschneiden(von, bis);
    letzteAufnahme = proben ? { proben, rate } : null;
  }

  // 16 kHz, 16 bit, mono - als Base64 fuer die Prozessgrenze.
  function aufnahmeAlsWav(eintrag) {
    if (!eintrag) return "";
    const faktor = eintrag.rate / 16000;
    const anzahl = Math.floor(eintrag.proben.length / faktor);
    if (anzahl < 16000 * 0.3) return "";
    const puffer = new DataView(new ArrayBuffer(44 + anzahl * 2));
    const schreibe = (stelle, text) => { for (let i = 0; i < text.length; i += 1) puffer.setUint8(stelle + i, text.charCodeAt(i)); };
    schreibe(0, "RIFF"); puffer.setUint32(4, 36 + anzahl * 2, true); schreibe(8, "WAVEfmt ");
    puffer.setUint32(16, 16, true); puffer.setUint16(20, 1, true); puffer.setUint16(22, 1, true);
    puffer.setUint32(24, 16000, true); puffer.setUint32(28, 32000, true); puffer.setUint16(32, 2, true); puffer.setUint16(34, 16, true);
    schreibe(36, "data"); puffer.setUint32(40, anzahl * 2, true);
    for (let i = 0; i < anzahl; i += 1) {
      // Mitteln statt nur jede n-te Probe: sonst faltet sich Hohes ins Hoerbare.
      const von = Math.floor(i * faktor);
      const bis = Math.max(von + 1, Math.floor((i + 1) * faktor));
      let summe = 0;
      for (let j = von; j < bis; j += 1) summe += eintrag.proben[j] || 0;
      puffer.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(summe / (bis - von) * 32767))), true);
    }
    const bytes = new Uint8Array(puffer.buffer);
    let binaer = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binaer += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binaer);
  }

  // --- "Hey ELFIX" im laufenden Fenster ------------------------------------------
  //
  // Vosk kennt das Wort nicht und verschluckt es oft ganz; laeuft ein Film,
  // beendet es keinen Satz, und es gab nichts zu pruefen. Gemessen am
  // 22.12.2026 mit 24 echten Aufnahmen: 17 erkannt, mit Filmdialog dahinter 5.
  // Deshalb geht, solange jemand spricht, jede Sekunde ein kurzes Fenster an
  // die genaue Erkennung - unabhaengig davon, was Vosk verstanden hat.
  const FENSTER_S = 3.2;
  const SCHRITT_S = 1;
  const BEFEHL_STILLE_S = 0.9;
  // Ein Satz mit fuenf Wuenschen dauert 11 bis 14 s. Laenger als 16,5 s passt nicht
  // durch die Laengengrenze des Hauptprozesses.
  const BEFEHL_MAX_S = 16.5;
  const BEFEHL_WARTEN_S = 9; // so lange nach blossem "Hey Elfix"
  let naechstesFenster = 0;
  let befehlBis = 0; // bis hierher ist alles schon ein Befehl gewesen
  let fensterBis = 0; // ... und zwar einer aus dem Fenster
  let weckAb = -1; // Probennummer, ab der das bestaetigte Weckwort liegt
  let ohneWeckwort = false; // "Hey Elfix" war schon, ab weckAb folgt nur der Befehl
  let stimmeLaut = 0; // so laut hat zuletzt "Hey Elfix" gerufen
  let pegel = []; // { bis, wert } je Block, 15 s

  function pegelMerken(block) {
    let summe = 0;
    for (let i = 0; i < block.length; i += 1) summe += block[i] * block[i];
    pegel.push({ bis: aufnahme.gesamt, wert: Math.sqrt(summe / block.length) });
    while (pegel.length && pegel[0].bis < aufnahme.gesamt - AUFNAHME_S * aufnahme.rate) pegel.shift();
  }

  /** Hat in den letzten `sekunden` jemand gesprochen? Gleichmaessiges Rauschen zaehlt nicht. */
  function stimmeSeit(sekunden, mindestens = 1) {
    if (!pegel.length) return false;
    const werte = pegel.map((p) => p.wert).sort((a, b) => a - b);
    const schwelle = Math.max(0.0015, werte[Math.floor(werte.length * 0.1)] * 2);
    const ab = aufnahme.gesamt - sekunden * aufnahme.rate;
    return pegel.filter((p) => p.bis > ab && p.wert > schwelle).length >= mindestens;
  }

  /**
   * Ist der Befehl zu Ende? Gemessen an der Stimme, die gerade "Hey Elfix"
   * gesagt hat: ein Film im Hintergrund ist deutlich leiser als sie und haelt
   * den Befehl nicht offen. Eine feste Schwelle klebte mehrere Saetze aneinander.
   */
  const befehlGesagt = () => pegel.filter((p) => p.bis > weckAb && p.wert > stimmeLaut * 0.4).length >= 3;

  function befehlZuEnde() {
    const { rate, gesamt } = aufnahme;
    const seitdem = pegel.filter((p) => p.bis > weckAb);
    if (!ohneWeckwort) stimmeLaut = seitdem.map((p) => p.wert).sort((a, b) => a - b)[Math.floor(seitdem.length * 0.9)] || 0;
    const stimme = seitdem.filter((p) => p.wert > stimmeLaut * 0.4);
    // Nach dem blossen Weckwort erst enden, wenn etwas gesagt wurde.
    if (ohneWeckwort && stimme.length < 3) return false;
    // Dauert es lang, redet vielleicht nur noch ein lauter Film: dann reicht
    // eine kuerzere Pause.
    const stille = (gesamt - weckAb) / rate > BEFEHL_WARTEN_S ? 0.7 : BEFEHL_STILLE_S;
    return !stimme.some((p) => p.bis > gesamt - stille * rate);
  }

  function fensterMelden() {
    const { rate, gesamt } = aufnahme;
    if (weckAb >= 0) {
      const dauer = (gesamt - weckAb) / rate;
      if (dauer > BEFEHL_MAX_S || befehlZuEnde() || (ohneWeckwort && dauer > BEFEHL_WARTEN_S && !befehlGesagt())) befehlAbFenster("");
      return;
    }
    if (gesamt < naechstesFenster || modus !== "weckwort" || wartetAufAnfrage || spricht || Date.now() < nachhallBis) return;
    naechstesFenster = gesamt + SCHRITT_S * rate;
    const ab = Math.max(aufnahme.beginn, befehlBis, gesamt - FENSTER_S * rate);
    if (gesamt - ab < 1.6 * rate || !stimmeSeit(FENSTER_S, 3)) return;
    const wav = aufnahmeAlsWav({ proben: ausschneiden(ab, gesamt), rate });
    if (wav) melden({ typ: "weckpruefung", fenster: true, ab, audio: wav });
  }

  /** Das Fenster hat "Hey Elfix" bestaetigt: ab dort bis zur Pause ist es der Befehl. */
  function fensterGeweckt(ab, nurBefehl = false) {
    if (ab < befehlBis || modus !== "weckwort" || wartetAufAnfrage || spricht) return;
    weckAb = ab;
    ohneWeckwort = nurBefehl;
    wartetAufAnfrage = true;
    weckGemeldet = true;
    melden({ typ: "weckwort" });
    melden({ typ: "zustand", zustand: "hoert" });
    clearTimeout(frist); // hier zaehlt der Ton, nicht die Uhr
  }

  function befehlAbFenster(satz) {
    clearTimeout(erzwingenUhr);
    clearTimeout(frist);
    const proben = ausschneiden(weckAb, aufnahme.gesamt);
    const mitWeckwort = !ohneWeckwort;
    // Nach "Hey Elfix" kam nichts mehr.
    const nichts = ohneWeckwort && !befehlGesagt();
    weckAb = -1;
    ohneWeckwort = false;
    befehlSeit = 0;
    wartetAufAnfrage = false;
    weckGemeldet = false;
    befehlBis = aufnahme.gesamt;
    fensterBis = aufnahme.gesamt;
    if (nichts) melden({ typ: "nichts" });
    else melden({ typ: "anfrage", text: satz, roh: satz, quelle: "weckwort", mitWeckwort, ausFenster: true,
      audio: proben ? aufnahmeAlsWav({ proben, rate: aufnahme.rate }) : "" });
    melden({ typ: "zustand", zustand: "wartet" });
  }

  function anfrage(gesagt, quelle, mitWeckwort = false) {
    clearTimeout(frist);
    befehlBis = aufnahme.gesamt;
    wartetAufAnfrage = false;
    weckGemeldet = false;
    const suche = text.bereinigen(gesagt);
    const roh = text.normal(gesagt);
    // text bleibt die bereinigte Suche (wie bisher), roh ist der ganze Satz:
    // daraus liest der Hauptprozess Befehle wie "spiel weiter".
    if (suche || (nachfrage && roh)) {
      const meldung = { typ: "anfrage", text: suche || roh, roh, quelle: nachfrage ? "nachfrage" : quelle };
      const wav = konfig.genau ? aufnahmeAlsWav(letzteAufnahme) : "";
      if (wav) { meldung.audio = wav; meldung.mitWeckwort = mitWeckwort; }
      melden(meldung);
    }
    else melden({ typ: "nichts" });
    nachfrage = false;
    if (modus === "einmal") einmalFertig();
    else melden({ typ: "zustand", zustand: "wartet" });
  }

  let erzwingenUhr = null;
  let weckTeilSeit = 0;
  let befehlSeit = 0;

  function ergebnis(gesagt) {
    clearTimeout(erzwingenUhr);
    befehlSeit = 0;
    let satz = text.normal(gesagt);
    const satzEnde = letzteWorte?.length ? letzteWorte[letzteWorte.length - 1].end * aufnahme.rate : aufnahme.gesamt;
    // Das Fenster hat "Hey Elfix" gefunden: wo der Befehl endet, entscheidet
    // die Lautstaerke (fensterMelden). Vosk trennte schon an jedem Komma.
    if (weckAb >= 0) return;
    if (!satz) return;
    // Denselben Satz hat das Fenster schon abgeliefert.
    if (fensterBis && satzEnde <= fensterBis + 0.3 * aufnahme.rate) return;
    // Er ging schon als Befehl hinaus, Vosk hat danach noch weitergehoert:
    // nur das Neue zaehlt, sonst wuerde alles ein zweites Mal ausgefuehrt.
    if (fensterBis && letzteWorte?.[0]?.start * aufnahme.rate < fensterBis) {
      const neu = letzteWorte.findIndex((wort) => wort.start * aufnahme.rate >= fensterBis - 0.1 * aufnahme.rate);
      if (neu < 0) return;
      aufnahmeAbWort(neu);
      letzteWorte = letzteWorte.slice(neu);
      satz = text.normal(letzteWorte.map((wort) => wort.word).join(" "));
      if (!satz) return;
    }
    if (eigenesEcho(satz)) return;
    if (modus === "einmal" || wartetAufAnfrage) {
      // Noch einmal "Hey Elfix" statt des Befehls: von vorn zuhoeren, nicht
      // das Weckwort als Befehl schicken (gemessen: "Herr Elfex." ging an
      // die KI, die daraufhin plauderte).
      const nochmal = wartetAufAnfrage ? text.weckwort(satz, konfig) : null;
      if (nochmal?.erkannt) {
        aufnahmeAbWort(nochmal.wort || 0);
        if (nochmal.rest) { anfrage(nochmal.roh || nochmal.rest, "weckwort", true); return; }
        melden({ typ: "weckwort" });
        fristSetzen();
        return;
      }
      anfrage(satz, modus === "einmal" ? "knopf" : "weckwort");
      return;
    }
    const weck = text.weckwort(satz, konfig);
    if (!weck.erkannt) {
      // Das Teilergebnis hatte "Hey Elfix" schon gemeldet ("Ich hoere"),
      // das Endergebnis nicht mehr: zuruecknehmen, sonst haengt die Anzeige
      // (gemeldet 15.12.2026) und der Film bleibt leise.
      if (weckGemeldet) melden({ typ: "nichts", still: true });
      weckGemeldet = false;
      // Beinahe "Hey Elfix" ("hell sechs ...", "elf hoechst ..."): die genaue
      // Erkennung entscheidet, ab der Stelle, an der es beginnen koennte. Das
      // nutzt der Hauptprozess nur ohne Grafikkarte - mit ihr laufen die
      // Fenster (siehe fensterMelden).
      const stelle = konfig.genau && !spricht ? text.weckwortBeinaheStelle(satz) : -1;
      if (stelle >= 0) {
        aufnahmeAbWort(stelle);
        const wav = aufnahmeAlsWav(letzteAufnahme);
        if (wav) melden({ typ: "weckpruefung", roh: satz.split(" ").slice(stelle).join(" "), audio: wav });
      }
      return;
    }
    aufnahmeAbWort(weck.wort || 0);
    if (weck.rest) { anfrage(weck.roh || weck.rest, "weckwort", true); return; }
    befehlBis = aufnahme.gesamt;
    wartetAufAnfrage = true;
    melden({ typ: "weckwort" });
    weckGemeldet = true;
    melden({ typ: "zustand", zustand: "hoert" });
    fristSetzen();
  }

  function teil(gesagt) {
    const satz = text.normal(gesagt);
    if (!satz) return;
    // Unterbrechen schon am Teilergebnis: "Hey Elfix" mitten in die Antwort.
    if (spricht) {
      if (text.weckwort(satz, konfig).erkannt || STOPP.test(satz)) unterbrechen();
      return;
    }
    if (modus === "einmal" || wartetAufAnfrage) {
      melden({ typ: "teil", text: satz });
      if (weckAb >= 0) return;
      fristSetzen();
      // Auch der Befehl nach dem Weckwort: 1,2 s ohne Aenderung, hoechstens
      // 8 s (laufender Film, keine Pause) - dann abschliessen.
      if (!befehlSeit) befehlSeit = Date.now();
      clearTimeout(erzwingenUhr);
      erzwingenUhr = setTimeout(() => {
        if ((modus === "einmal" || wartetAufAnfrage) && audio?.erkenner?.retrieveFinalResult) {
          try { audio.erkenner.retrieveFinalResult(); } catch { /* Frist greift */ }
        }
      }, Date.now() - befehlSeit > 8000 ? 0 : 1200);
      return;
    }
    // Das Weckwort schon im Teilergebnis melden: die Oberflaeche zeigt
    // "Ich hoere", waehrend der Titel noch gesprochen wird.
    if (!weckGemeldet && text.weckwort(satz, konfig).erkannt) {
      weckGemeldet = true;
      weckTeilSeit = Date.now();
      // Nur ein Verdacht: der Hauptprozess laedt vor und senkt den Film ab,
      // zeigt aber noch kein "Ich hoere" (Wunsch 15.12.2026: "nur wenn er
      // wirklich zuhoert"). Bestaetigt wird es mit dem Endergebnis.
      melden({ typ: "weckwort", vorlaeufig: true });
    }
    // Ein Endergebnis kommt erst nach einer Sprechpause - bei laufendem Film
    // gibt es keine. Steht das Weckwort im Teilergebnis und aendert sich der
    // Text 1,2 s nicht mehr (der Befehl ist gesagt; der Film ist ab dem
    // Weckwort leiser), wird das Ergebnis abgeschlossen. Spaetestens nach 8 s.
    if (weckGemeldet && modus === "weckwort") {
      clearTimeout(erzwingenUhr);
      const warten = Date.now() - weckTeilSeit > 8000 ? 0 : 1200;
      erzwingenUhr = setTimeout(() => {
        if (weckGemeldet && !wartetAufAnfrage && audio?.erkenner?.retrieveFinalResult) {
          try { audio.erkenner.retrieveFinalResult(); } catch { /* der naechste Satz bringt es */ }
        }
      }, warten);
    }
  }

  async function audioStarten() {
    if (audio) return;
    const geladen = await modellLaden();
    if (!(await host.mikrofon())) throw new Error("Mikrofon nicht freigegeben");
    try { konfig = { ...konfig, ...(await host.konfig?.()) }; } catch { /* Vorgaben */ }
    const ton = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    // Gemerkt ist der Name des Mikrofons, nicht seine Kennung: die ist je
    // Sitzung eine andere, der Name bleibt.
    if (konfig.mikrofon) {
      try {
        const geraete = await navigator.mediaDevices.enumerateDevices();
        const passend = geraete.find((geraet) => geraet.kind === "audioinput" && geraet.label === konfig.mikrofon);
        if (passend) ton.deviceId = { exact: passend.deviceId };
      } catch { /* dann das des Systems */ }
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: ton, video: false });
    } catch (fehler) {
      // Das gewaehlte Mikrofon ist fort (abgesteckt): dann das des Systems.
      if (!ton.deviceId) throw fehler;
      delete ton.deviceId;
      stream = await navigator.mediaDevices.getUserMedia({ audio: ton, video: false });
    }
    const kontext = new AudioContext();
    const erkenner = new geladen.KaldiRecognizer(kontext.sampleRate);
    aufnahme = { teile: [], beginn: 0, gesamt: 0, rate: kontext.sampleRate };
    letztesSatzende = 0;
    letzteWorte = null;
    pegel = [];
    weckAb = -1;
    naechstesFenster = 0;
    befehlBis = 0;
    fensterBis = 0;
    // Wortzeiten nur, wenn die genaue Erkennung sie braucht.
    if (konfig.genau) { try { erkenner.setWords(true); } catch { /* aeltere Fassung: ohne Zeiten */ } }
    erkenner.on("result", (nachricht) => { aufnahmeAbschliessen(nachricht.result?.result); ergebnis(nachricht.result?.text); });
    erkenner.on("partialresult", (nachricht) => teil(nachricht.result?.partial));
    const quelle = kontext.createMediaStreamSource(stream);
    const knoten = kontext.createScriptProcessor(4096, 1, 1);
    knoten.onaudioprocess = (ereignis) => {
      try { erkenner.acceptWaveform(ereignis.inputBuffer); } catch { /* ein verlorener Block ist kein Abbruch */ }
      aufnehmen(ereignis.inputBuffer.getChannelData(0));
    };
    quelle.connect(knoten);
    knoten.connect(kontext.destination);
    audio = { stream, kontext, erkenner, quelle, knoten };
  }

  function stoppen() {
    clearTimeout(frist);
    modus = "aus";
    danach = "aus";
    weckAb = -1;
    nachfrage = false;
    wartetAufAnfrage = false;
    weckGemeldet = false;
    if (audio) {
      const { stream, kontext, erkenner, quelle, knoten } = audio;
      audio = null;
      try { quelle.disconnect(); knoten.disconnect(); } catch { /* schon getrennt */ }
      for (const spur of stream.getTracks()) spur.stop();
      kontext.close().catch(() => {});
      try { erkenner.remove(); } catch { /* Worker schon fort */ }
    }
    melden({ typ: "zustand", zustand: "aus" });
  }

  async function starten(neu, istNachfrage = false) {
    const vorher = modus;
    nachfrage = istNachfrage === true && neu === "einmal";
    danach = neu === "einmal" && (vorher === "weckwort" || danach === "weckwort") ? "weckwort" : "aus";
    modus = neu;
    weckAb = -1;
    wartetAufAnfrage = false;
    weckGemeldet = false;
    if (!audio) melden({ typ: "zustand", zustand: "laedt" });
    try {
      await audioStarten();
    } catch (fehler) {
      modus = vorher === neu ? "aus" : vorher;
      melden({ typ: "fehler", text: String(fehler?.message || fehler || "Spracherkennung nicht verfügbar"),
        modell: fehler?.modell === true });
      if (!audio) melden({ typ: "zustand", zustand: "aus" });
      return;
    }
    if (modus !== neu) return;
    melden({ typ: "zustand", zustand: neu === "einmal" ? "hoert" : "wartet" });
    if (neu === "einmal") fristSetzen();
    else clearTimeout(frist);
  }

  host.onBefehl((befehl) => {
    if (befehl?.typ === "start" && (befehl.modus === "einmal" || befehl.modus === "weckwort")) starten(befehl.modus, befehl.nachfrage === true);
    else if (befehl?.typ === "stopp") { unterbrechen(); stoppen(); }
    else if (befehl?.typ === "sprechen") sprechen(befehl);
    else if (befehl?.typ === "schweigen") unterbrechen();
    else if (befehl?.typ === "geweckt" && Number.isFinite(befehl.ab)) fensterGeweckt(befehl.ab);
    // Es war nur "Hey Elfix": der Befehl folgt, lueckenlos ab dort.
    else if (befehl?.typ === "geweckt" && befehl.weiter === true && fensterBis) fensterGeweckt(fensterBis, true);
    // Die Zweitpruefung hat das Weckwort bestaetigt, der Befehl kommt erst.
    else if (befehl?.typ === "geweckt" && modus === "weckwort" && !wartetAufAnfrage) {
      wartetAufAnfrage = true;
      weckGemeldet = true;
      melden({ typ: "weckwort" });
      melden({ typ: "zustand", zustand: "hoert" });
      fristSetzen();
    }
  });
  melden({ typ: "bereit" });
}());
