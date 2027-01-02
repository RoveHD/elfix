"use strict";
// "Hey ELFIX" mit KI (src/ki-assistent.js) - ohne Modell: die KI ist hier ein
// Stellvertreter, der festgelegte Plaene zurueckgibt. Geprueft wird alles, was
// NICHT am Modell liegt: welcher Satz ueberhaupt zur KI geht, dass nur
// gepruefte Werkzeugaufrufe ausgefuehrt werden, die Reihenfolge, das
// Gespraechsgedaechtnis, Bestaetigungen und der Rueckfall ohne KI.
// Wie gut das echte Modell plant, misst scripts/ki-benchmark.js.
const ki = require("../src/ki-assistent");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

const ANIWORLD = "https://aniworld.to/anime/stream";
const BC_URL = `${ANIWORLD}/black-clover/staffel-1/episode-20`;
const ANBIETER = [{ id: "a1", name: "Aniworld", url: "https://aniworld.to/" }, { id: "a2", name: "S.to", url: "http://186.2.175.5/" },
  { id: "a4", name: "Youtube", url: "https://Youtube.com" }, { id: "a5", name: "Google", url: "https://Google.com" }];

function buehne({ laeuft = null, lage = null, watchlist = [], treffer = {}, plaene = [], kiAn = true, verlauf = [], llmFehler = null,
  empfehlungen = [], diagnose = { befunde: [], details: [] }, bibliothek = [], automatWeg = undefined, mehr = {} } = {}) {
  const log = { gesteuert: [], geoeffnet: [], gesucht: [], gezeigt: [], antworten: [], llm: [], spieler: [], fassung: [],
    watchlist: [], zustand: [], navigiert: [], einstellung: [], upscaling: [], vorlieben: [] };
  let uhr = Date.parse("2026-12-15T20:00:00Z");
  let vorliebenListe = [];
  const a = ki.erstellen({
    sprache: () => "de",
    bibliothek: () => bibliothek,
    watchlist: () => watchlist,
    suchen: async (titel) => { log.gesucht.push(titel); return treffer[titel] || []; },
    wiedergabe: () => laeuft || { art: "" },
    steuern: async (befehl, optionen) => { log.gesteuert.push({ befehl, ...optionen }); return { ok: true }; },
    upscaling: async (an) => { log.upscaling.push(an); return { ok: true, an: an === null ? true : an }; },
    oeffnen: async (ziel) => { log.geoeffnet.push(ziel); },
    suchenZeigen: (text) => log.gezeigt.push(text),
    auswahlZeigen: () => {},
    antworten: (text, info) => log.antworten.push({ text, ...info }),
    nachfragen: () => {},
    kiAktiv: () => kiAn,
    llm: async (nachrichten, schema) => {
      log.llm.push({ nachrichten, schema });
      if (llmFehler) throw new Error(llmFehler);
      const plan = plaene.shift();
      return { daten: typeof plan === "function" ? plan(nachrichten) : plan, ms: 5 };
    },
    spielerLage: async () => lage,
    spielerTun: async (auftrag) => { log.spieler.push(auftrag); return auftrag.tun === "intro" ? { ok: true, ergebnis: "vorgemerkt" } : { ok: true, name: "Deutsch" }; },
    fassungSetzen: async (name, optionen) => { log.fassung.push({ name, ...optionen }); return { ok: true }; },
    verlauf: () => verlauf,
    empfehlungen: async (wunsch) => { log.empfehlungen = wunsch; return empfehlungen; },
    diagnose: async () => diagnose,
    watchlistSetzen: async (w) => { log.watchlist.push(w); return { ok: true, titel: w.titel }; },
    navigieren: (ziel) => log.navigiert.push(ziel),
    anbieter: () => ANBIETER,
    automat: automatWeg,
    anbieterOeffnen: async (z) => { (log.anbieter = log.anbieter || []).push(z); return { ok: true }; },
    einstellungSetzen: async (name, an) => { log.einstellung.push({ name, an }); return { ok: true, name }; },
    upscalingEinstellen: async (w) => { log.upscaling.push(w); return { ok: true, verfahren: w.verfahren }; },
    vorlieben: () => vorliebenListe,
    vorliebenSetzen: (liste) => { vorliebenListe = liste; log.vorlieben.push(liste); },
    zustand: (phase) => log.zustand.push(phase),
    jetzt: () => uhr,
    ...mehr
  });
  return { a, log, warten: (ms) => { uhr += ms; } };
}
const sag = (b, satz) => b.a.verarbeiten({ text: satz, roh: satz, quelle: "weckwort" });
const letzte = (liste) => liste[liste.length - 1];
const plan = (schritte, antwort = "", mehr = {}) => ({ sprache: "de", schritte, antwort, frage: "", ...mehr });

(async () => {
  const SPIELER = { art: "spieler", url: BC_URL };
  const LAGE = { titel: "Black Clover", staffel: 1, folge: 20, fassung: "Deutsch",
    fassungen: ["Deutsch", "Japanisch mit deutschen Untertiteln", "Englisch"], hoster: "VOE",
    hosterliste: [{ hoster: "VOE", fassung: "Deutsch", adresse: "a" }, { hoster: "Vidmoly", fassung: "Deutsch", adresse: "b" }],
    upscaling: { an: true, verfahren: "animejanai", aufloesung: 1440 }, laeuft: true };

  // --- Die Weiche: mit KI geht jeder Satz zuerst durch die KI ---
  for (const satz of ["pause", "nächste folge", "staffel zwei folge fünf", "öffne one piece",
    "spiel die nächste folge aber diesmal auf deutsch", "nein ich meinte den anderen anime", "warum ruckelt es gerade"]) {
    const b = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([])] });
    await sag(b, satz);
    pruefe(`Zuerst zur KI: "${satz}"`, b.log.llm.length === 1);
  }
  // Rueckfall: die KI plant nichts oder faellt aus - Grundbefehle gehen trotzdem.
  const leer = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([], "Das kann ELFIX nicht.")] });
  await sag(leer, "mute den fucking stream");
  pruefe("KI ohne Plan: 'mute den fucking stream' schaltet stumm", leer.log.gesteuert[0]?.befehl === "stumm", JSON.stringify(leer.log.gesteuert));
  const kiWeg = buehne({ laeuft: SPIELER, lage: LAGE, llmFehler: "llama-server antwortet nicht" });
  await sag(kiWeg, "mach den ton aus");
  pruefe("KI aus der Welt: 'mach den Ton aus' schaltet stumm", kiWeg.log.gesteuert[0]?.befehl === "stumm", JSON.stringify(kiWeg.log.gesteuert));
  const zuLaut = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "lautstaerke", aktion: "lauter" }])] });
  await sag(zuLaut, "geh oida des is z laut");
  pruefe("KI sagt lauter, Satz sagt zu laut: leiser", zuLaut.log.gesteuert[0]?.befehl === "leiser", JSON.stringify(zuLaut.log.gesteuert));
  pruefe("'Ton wieder an' ist kein Abspielen", JSON.stringify(ki.planBelegen([{ tool: "wiedergabe", aktion: "stumm" }, { tool: "wiedergabe", aktion: "abspielen" }],
    "mach den Ton wieder an")) === JSON.stringify([{ tool: "wiedergabe", aktion: "stumm" }]));
  pruefe("'Pause und Vollbild' behaelt beides", ki.planBelegen([{ tool: "wiedergabe", aktion: "pause" }, { tool: "wiedergabe", aktion: "vollbild" }],
    "pause und mach vollbild").length === 2);
  const ohneKi = buehne({ laeuft: SPIELER, lage: LAGE, kiAn: false });
  await sag(ohneKi, "viel zu laut oida");
  pruefe("Ohne KI: 'viel zu laut' ist zwei Stufen leiser", ohneKi.log.gesteuert.map((g) => g.befehl).join(",") === "leiser,leiser",
    JSON.stringify(ohneKi.log.gesteuert));
  for (const [satz, absicht] of [["mute den fucking stream", "stumm"], ["Mach Mutins fucking Stream", "stumm"], ["mach den ton aus", "stumm"],
    ["dreh lauter", "lauter"], ["ich hör nix", "lauter"], ["des is z laut", "leiser"], ["mach die lautstärke runter", "leiser"],
    ["halt stopp", "pause"], ["mach weiter verdammt", "abspielen"], ["vollbild", "vollbild"]]) {
    pruefe(`Grundbefehl "${satz}" -> ${absicht}`, ki.grundbefehl(satz)?.absicht === absicht, JSON.stringify(ki.grundbefehl(satz)));
  }
  for (const satz of ["nächste folge", "lauter und dann vollbild", "30 sekunden zurück", "öffne naruto"]) {
    pruefe(`Kein Grundbefehl: "${satz}"`, ki.grundbefehl(satz) === null, JSON.stringify(ki.grundbefehl(satz)));
  }
  pruefe("Mit Titel im Satz kein Grundbefehl", ki.grundbefehl("öffne stumme zeugen", { titelImSatz: true }) === null);
  const aus = buehne({ laeuft: SPIELER, lage: LAGE, kiAn: false });
  await sag(aus, "spiel die nächste folge aber diesmal auf deutsch");
  pruefe("KI aus: der Satz geht an die Regeln, nie an ein Modell", aus.log.llm.length === 0);
  for (const satz of ["avatar", "one piece", "black clover"]) {
    pruefe(`Kurzer Titel bleibt sofortige Suche: "${satz}"`, ki.kurzeSuche(satz, { absicht: "suche" }));
  }
  for (const satz of ["wechsel auf streamtape", "stell leiser", "mach lauter"]) {
    pruefe(`Kurzer Befehl geht zur KI: "${satz}"`, !ki.kurzeSuche(satz, { absicht: "suche" }));
  }

  // --- Schema und Pruefung ----------------------------------------------------------
  const schema = ki.ANTWORT_SCHEMA;
  pruefe("Schema: jedes Werkzeug ist eine Variante", schema.properties.schritte.items.anyOf.length === Object.keys(ki.WERKZEUGE).length + 1);
  pruefe("Unbekanntes Werkzeug wird verworfen", ki.schrittPruefen({ tool: "shell", befehl: "del *" }) === null);
  pruefe("Unbekannter Parameter wird verworfen", ki.schrittPruefen({ tool: "folge", relativ: 1, pfad: "x" }) === null);
  pruefe("Zahl ausserhalb des Bereichs wird verworfen", ki.schrittPruefen({ tool: "folge", relativ: 99 }) === null);
  pruefe("Falsche Auswahl wird verworfen", ki.schrittPruefen({ tool: "upscaling", verfahren: "dlss" }) === null);
  pruefe("Pflichtfeld fehlt", ki.schrittPruefen({ tool: "oeffnen" }) === null);
  pruefe("Gueltiger Schritt bleibt", JSON.stringify(ki.schrittPruefen({ tool: "fassung", ton: "deutsch" })) === '{"tool":"fassung","ton":"deutsch"}');
  const gemischt = ki.planPruefen({ sprache: "de", schritte: [{ tool: "wiedergabe", aktion: "pause" }, { tool: "exec", cmd: "x" }], antwort: "", frage: "" });
  pruefe("Plan: gute Schritte bleiben, schlechte werden gezaehlt", gemischt.schritte.length === 1 && gemischt.verworfen === 1);

  const schlecht = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "dateien_loeschen", pfad: "C:\\" }])] });
  await sag(schlecht, "loesch und dann alle dateien");
  pruefe("Erfundenes Werkzeug fuehrt zu nichts", schlecht.log.gesteuert.length === 0 && schlecht.log.spieler.length === 0
    && /nicht verstanden/i.test(letzte(schlecht.log.antworten)?.text || ""), JSON.stringify(schlecht.log.antworten));

  // --- Plaene ausfuehren --------------------------------------------------------------
  const naechsteDeutsch = buehne({ laeuft: SPIELER, lage: LAGE,
    plaene: [plan([{ tool: "folge", relativ: 1 }, { tool: "fassung", ton: "deutsch" }], "Nächste Folge auf Deutsch.")] });
  await sag(naechsteDeutsch, "spiel die nächste folge aber diesmal auf deutsch");
  pruefe("Fassung nach Folgenwechsel wird VORHER gemerkt", naechsteDeutsch.log.fassung[0]?.merken === true
    && naechsteDeutsch.log.fassung[0]?.name === "Deutsch", JSON.stringify(naechsteDeutsch.log.fassung));
  pruefe("... und danach die naechste Folge", naechsteDeutsch.log.gesteuert[0]?.befehl === "naechste");
  pruefe("Eine einzige Antwort, aus dem, was passiert ist", naechsteDeutsch.log.antworten.length === 1 && naechsteDeutsch.log.antworten[0].text === "Nächste Folge in Deutsch",
    JSON.stringify(naechsteDeutsch.log.antworten));

  const zwei = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "folge", relativ: 2 }, { tool: "intro" }])] });
  await sag(zwei, "spring zwei folgen weiter und überspring das intro");
  pruefe("Zwei Folgen weiter = Folge 22 derselben Staffel", /episode-22$/.test(zwei.log.gesteuert[0]?.url || ""), JSON.stringify(zwei.log.gesteuert));
  pruefe("Intro nach Folgenwechsel wird vorgemerkt", zwei.log.spieler.some((s) => s.tun === "intro" && s.vormerken && s.folgeWechsel));

  const englisch = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "fassung", ton: "englisch" }])] });
  await sag(englisch, "doch lieber auf englisch");
  pruefe("Fassung ohne Folgenwechsel: sofort, Name aus der Liste", englisch.log.fassung[0]?.name === "Englisch" && !englisch.log.fassung[0]?.merken,
    JSON.stringify(englisch.log.fassung));

  const fehlt = buehne({ laeuft: SPIELER, lage: { ...LAGE, fassungen: ["Deutsch"] }, plaene: [plan([{ tool: "fassung", ton: "englisch" }], "Auf Englisch.")] });
  await sag(fehlt, "auf englisch bitte");
  pruefe("Nicht vorhandene Fassung: ehrliche Absage statt Bestaetigung", /nur als Deutsch/.test(letzte(fehlt.log.antworten)?.text || "")
    && fehlt.log.fassung.length === 0, letzte(fehlt.log.antworten)?.text);

  pruefe("Fassung: Japanisch mit Untertiteln", ki.fassungFinden(["Deutsch", "Japanisch mit deutschen Untertiteln"], { ton: "japanisch" }) === "Japanisch mit deutschen Untertiteln");
  pruefe("Fassung: 'Deutsche Untertitel' ist japanischer Ton", ki.fassungFinden(["Deutsch", "Deutsche Untertitel"], { ton: "japanisch", untertitel: "deutsch" }) === "Deutsche Untertitel");
  pruefe("Fassung: Deutsch ist nicht 'Deutsche Untertitel'", ki.fassungFinden(["Deutsche Untertitel", "Deutsch"], { ton: "deutsch" }) === "Deutsch");
  pruefe("Fassung: Englisch mit dt. UT bei Wunsch UT", ki.fassungFinden(["Englisch", "Englisch mit deutschen Untertiteln"], { ton: "englisch", untertitel: "deutsch" }) === "Englisch mit deutschen Untertiteln");

  const hoster = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "hoster", name: "vid moly" }])] });
  await sag(hoster, "nimm einen anderen hoster vidmoly");
  pruefe("Hoster ueber den Namen", hoster.log.spieler[0]?.tun === "hoster" && hoster.log.spieler[0].adresse === "b", JSON.stringify(hoster.log.spieler));
  const hosterFalsch = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "hoster", name: "Streamtape" }])] });
  await sag(hosterFalsch, "wechsel auf streamtape");
  pruefe("Unbekannter Hoster: Liste statt Wechsel", hosterFalsch.log.spieler.length === 0 && /VOE und Vidmoly/.test(letzte(hosterFalsch.log.antworten)?.text || ""),
    letzte(hosterFalsch.log.antworten)?.text);

  // --- Auskuenfte kommen aus Daten, nicht vom Modell ------------------------------
  const verlauf = [{ titel: "Hell's Paradise", staffel: 1, folge: 6, zeit: "2026-12-15T19:00:00Z" },
    { titel: "Black Clover", staffel: 1, folge: 19, zeit: "2026-12-14T21:10:00Z" }];
  const frage = buehne({ verlauf, plaene: [plan([{ tool: "verlauf", anzahl: 2 }], "Du hast zuletzt Naruto Folge 500 gesehen.")] });
  await sag(frage, "was habe ich zuletzt angeschaut");
  const t = letzte(frage.log.antworten)?.text || "";
  pruefe("Verlauf: echte Titel", /Hell's Paradise S1F6/.test(t) && /Black Clover S1F19/.test(t), t);
  pruefe("Verlauf: die Behauptung des Modells wird NICHT gezeigt", !/Naruto/.test(t));

  const gestern = buehne({ verlauf, watchlist: [{ id: "bc", titel: "Black Clover", url: BC_URL, providerId: "p", fortschritt: true }],
    plaene: [plan([{ tool: "weiterschauen", wann: "gestern" }])] });
  await sag(gestern, "mach da weiter wo ich gestern aufgehört habe");
  pruefe("Gestern: der Titel von gestern wird weitergeschaut", gestern.log.geoeffnet[0]?.id === "bc" && gestern.log.geoeffnet[0]?.autoplay === true,
    JSON.stringify(gestern.log.geoeffnet));

  const ruckeln = buehne({ laeuft: SPIELER, lage: LAGE, diagnose: { befunde: ["Der Hochrechner schafft nur 19 von 24 Bildern pro Sekunde."], details: [] },
    plaene: [plan([{ tool: "diagnose" }], "Dein Internet ist langsam.")] });
  await sag(ruckeln, "warum ruckelt es gerade");
  pruefe("Diagnose: Befund aus Messung, nicht geraten", /19 von 24/.test(letzte(ruckeln.log.antworten)?.text || "")
    && !/Internet/.test(letzte(ruckeln.log.antworten)?.text || ""), letzte(ruckeln.log.antworten)?.text);

  const aehnlich = buehne({ empfehlungen: [{ titel: "Fairy Tail", url: "https://aniworld.to/anime/stream/fairy-tail", providerId: "p", anbieter: "AniWorld" },
    { titel: "Magi", url: "https://aniworld.to/anime/stream/magi", providerId: "p" }],
  plaene: [plan([{ tool: "empfehlungen", aehnlich_wie: "Black Clover" }]), plan([{ tool: "auswahl", nummer: 2 }])] });
  await sag(aehnlich, "such mir etwas ähnliches wie black clover");
  pruefe("Empfehlungen: Wunsch geht weiter", aehnlich.log.empfehlungen?.aehnlichWie === "Black Clover");
  pruefe("Empfehlungen: echte Titel nummeriert", /1 Fairy Tail, 2 Magi/.test(letzte(aehnlich.log.antworten)?.text || ""), letzte(aehnlich.log.antworten)?.text);
  await sag(aehnlich, "nimm die zweite davon");
  pruefe("... und 'die zweite' oeffnet Magi", aehnlich.log.geoeffnet[0]?.url?.endsWith("/magi"), JSON.stringify(aehnlich.log.geoeffnet));

  const puffer = ki.diagnoseBewerten({ art: "spieler", upscalingAn: true, hosterAndere: ["Vidmoly"],
    messung: { laeuft: true, bilderJeSekunde: 23.9, verworfenJeSekunde: 0, puffert: true, vorrat: 0.4, verfahren: "AnimeJaNai" }, cpu: 30, gpus: [] });
  pruefe("Diagnose: leerer Puffer -> Hoster", /Puffer ist leer/.test(puffer.befunde[0] || "") && /Vidmoly/.test(puffer.befunde[0]), JSON.stringify(puffer));
  const bilder = ki.diagnoseBewerten({ art: "spieler", upscalingAn: true,
    messung: { laeuft: true, bilderJeSekunde: 19, verworfenJeSekunde: 5, vorrat: 30, verfahren: "AnimeJaNai" }, cpu: 40,
    gpus: [{ name: "RTX 4070", auslastung: 99, belegtMb: 6000, gesamtMb: 12000 }], ki: { geraetName: "RTX 4070" } });
  pruefe("Diagnose: verworfene Bilder mit Upscaling", /21 % der Bilder/.test(bilder.befunde.join(" ")) && /Upscaling/.test(bilder.befunde.join(" ")), JSON.stringify(bilder));
  pruefe("Diagnose: volle Karte und KI auf derselben Karte", /RTX 4070 ist zu 99 %/.test(bilder.befunde.join(" ")) && /andere Karte/.test(bilder.befunde.join(" ")));
  const gut = ki.diagnoseBewerten({ art: "spieler", messung: { laeuft: true, bilderJeSekunde: 23.976, verworfenJeSekunde: 0, vorrat: 31, verfahren: "Originalbild", aufloesung: "1920x1080" }, cpu: 12, gpus: [] });
  pruefe("Diagnose: alles gut -> keine Befunde, Messwerte als Details", gut.befunde.length === 0 && /24,0 Bilder\/s/.test(gut.details.join(" ")), JSON.stringify(gut));

  // --- Gespraechsgedaechtnis ----------------------------------------------------------
  const bcTreffer = { "black clover": [{ titel: "Black Clover", quellen: [{ providerId: "p", providerName: "AniWorld", url: `${ANIWORLD}/black-clover` }] }] };
  const gespraech = buehne({ treffer: { ...bcTreffer, "Black Clover": bcTreffer["black clover"] },
    plaene: [plan([{ tool: "oeffnen", titel: "Black Clover" }]), (nachrichten) => {
      const inhalt = nachrichten[1].content;
      return inhalt.includes("Fokus: Black Clover") ? plan([{ tool: "folge", folge: 20 }]) : plan([]);
    }] });
  await sag(gespraech, "öffne black clover");
  pruefe("Gedaechtnis: Oeffnen setzt den Fokus", gespraech.a.fokus?.titel === "Black Clover", JSON.stringify(gespraech.a.fokus));
  await sag(gespraech, "und dann starte folge zwanzig");
  pruefe("Gedaechtnis: der Kontext nennt die Serie", gespraech.log.llm[1]?.nachrichten[1].content.includes("Fokus: Black Clover"));
  pruefe("Gedaechtnis: Folge 20 von Black Clover", /black-clover\/staffel-1\/episode-20$/.test(letzte(gespraech.log.geoeffnet)?.url || ""),
    JSON.stringify(gespraech.log.geoeffnet));
  pruefe("Gedaechtnis: das Gespraech steht im Kontext", gespraech.log.llm[1]?.nachrichten[1].content.includes("Nutzer: öffne black clover"));
  gespraech.warten(ki.GESPRAECH_MS + 1000);
  await sag(gespraech, "staffel 3 folge 1 und upscaling an");
  pruefe("Nach zehn Minuten ist das Gespraech vergessen", !gespraech.log.llm[2]?.nachrichten[1].content.includes("Fokus: Black Clover"));

  // --- Bestaetigung bei destruktiven Aktionen ------------------------------------------
  const weg = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "watchlist", aktion: "entfernen" }], "Entfernt.")] });
  await sag(weg, "nimm das von der watchlist runter");
  pruefe("Entfernen fragt erst", weg.log.watchlist.length === 0 && /wirklich/.test(letzte(weg.log.antworten)?.text || ""), letzte(weg.log.antworten)?.text);
  await sag(weg, "ja");
  pruefe("... und 'ja' entfernt", weg.log.watchlist[0]?.an === false && weg.log.watchlist[0]?.titel === "Black Clover", JSON.stringify(weg.log.watchlist));
  const nein = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "watchlist", aktion: "entfernen" }])] });
  await sag(nein, "nimm das von der watchlist runter");
  await sag(nein, "na lieber ned");
  pruefe("'na' bricht ab", nein.log.watchlist.length === 0 && /nichts geändert/.test(letzte(nein.log.antworten)?.text || ""));

  // --- Rueckfall -----------------------------------------------------------------------------
  const kaputt = buehne({ laeuft: SPIELER, lage: LAGE, llmFehler: "llama-server antwortet nicht" });
  const r = await sag(kaputt, "warum ruckelt es");
  pruefe("KI kaputt: die Regeln uebernehmen, ohne Absturz", r.weg === "rueckfall" && Boolean(r.getan), JSON.stringify(r));
  pruefe("KI kaputt: der Nutzer bekommt trotzdem eine Antwort", kaputt.log.antworten.length + kaputt.log.gezeigt.length > 0);

  // --- Bild schaerfer: aus dem Zustand, nicht geraten ----------------------------------
  const scharf = buehne({ laeuft: SPIELER, lage: LAGE, plaene: [plan([{ tool: "bild", richtung: "schaerfer" }])] });
  await sag(scharf, "mach das bild ein bisschen schärfer");
  pruefe("Schaerfer bei 1440p: auf 2160p", scharf.log.upscaling[0]?.aufloesung === 2160, JSON.stringify(scharf.log.upscaling));
  const scharfAus = buehne({ laeuft: SPIELER, lage: { ...LAGE, upscaling: { an: false } }, plaene: [plan([{ tool: "bild", richtung: "schaerfer" }])] });
  await sag(scharfAus, "mach das bild schärfer");
  pruefe("Schaerfer ohne Upscaling: einschalten", scharfAus.log.upscaling[0] === true, JSON.stringify(scharfAus.log.upscaling));

  // --- Anbieterseite: Titel aus Watchlist bzw. Adresse ---
  const seite = buehne({ laeuft: { art: "seite", url: "https://s.to/serie/the-last-of-us/staffel-1/episode-3" },
    watchlist: [{ id: "d", titel: "Dark", url: "https://s.to/serie/dark/staffel-2/episode-3", providerId: "p" }],
    plaene: [(n) => (n[1].content.includes("Läuft: The Last Of Us S1F3") ? plan([{ tool: "watchlist", aktion: "hinzufuegen" }]) : plan([]))] });
  await sag(seite, "setz das auf die watchlist und dann fertig");
  pruefe("Anbieterseite: der Titel kommt aus der Adresse", seite.log.watchlist[0]?.titel === "The Last Of Us", JSON.stringify(seite.log.watchlist));
  const seiteDark = buehne({ laeuft: { art: "seite", url: "https://s.to/serie/dark/staffel-2/episode-4" },
    watchlist: [{ id: "d", titel: "Dark", url: "https://s.to/serie/dark/staffel-2/episode-3", providerId: "p" }],
    plaene: [(n) => (n[1].content.includes("Läuft: Dark S2F4") ? plan([{ tool: "was_laeuft" }]) : plan([]))] });
  await sag(seiteDark, "was läuft da gerade");
  pruefe("Anbieterseite: der Titel kommt aus der Watchlist", /Dark, Staffel 2 Folge 4/.test(letzte(seiteDark.log.antworten)?.text || ""),
    letzte(seiteDark.log.antworten)?.text);

  // --- Vosk oder genaue Erkennung (gemessen in der echten App) ---
  pruefe("Vosk 'naechste folge' schlaegt genau 'Der Folge'",
    ki.erkennungWaehlen({ vosk: "nächste folge", genau: "Der Folge." }).quelle === "vosk");
  pruefe("Gleicher Befehl: die genaue Fassung gilt",
    ki.erkennungWaehlen({ vosk: "nächste folge", genau: "Nächste Folge." }).quelle === "genau");
  pruefe("Titel: die genaue Erkennung gilt", ki.erkennungWaehlen({ vosk: "kannst so blieb starten", genau: "Kannst du Bleach starten?" }).text === "Kannst du Bleach starten?");
  pruefe("Nachgeplapperte Titelliste: Vosk gilt", ki.erkennungWaehlen({ vosk: "öffne blick",
    genau: "Hell's Paradise, Bleach, Naruto, Black Clover", bibliothek: ["Hell's Paradise", "Bleach", "Naruto", "Black Clover"] }).quelle === "vosk");

  // --- Titel aus der eigenen Ablage ("Bleach oeffnen geht schlecht") ---
  const BLEACH = { "Bleach": [{ titel: "Bleach", quellen: [{ providerId: "p", providerName: "AniWorld", url: `${ANIWORLD}/bleach` }] }] };
  const blitz = buehne({ bibliothek: ["Hell's Paradise", "Bleach", "Black Clover"], treffer: BLEACH });
  await sag(blitz, "öffne blitz");
  pruefe("Direkt: 'oeffne blitz' sucht Bleach", blitz.log.gesucht[0] === "Bleach" && blitz.log.geoeffnet[0]?.url?.endsWith("/bleach"),
    JSON.stringify({ gesucht: blitz.log.gesucht, geoeffnet: blitz.log.geoeffnet }));
  const blitzKi = buehne({ bibliothek: ["Hell's Paradise", "Bleach", "Black Clover"], treffer: BLEACH,
    plaene: [plan([{ tool: "oeffnen", titel: "Blitz" }])] });
  await sag(blitzKi, "kannst du blitz starten");
  pruefe("KI: abgeschriebenes 'Blitz' wird Bleach", blitzKi.log.gesucht[0] === "Bleach", JSON.stringify(blitzKi.log.gesucht));
  pruefe("Die KI kennt die Bibliothek", blitzKi.log.llm[0]?.nachrichten[1].content.includes("Bleach"));
  const ohneTitel = (satz) => { const b = buehne({ laeuft: SPIELER, lage: LAGE, bibliothek: ["Bleach", "Black Clover"], treffer: BLEACH,
    plaene: [plan([{ tool: "folge", staffel: 2, folge: 4 }])] }); return sag(b, satz).then(() => b.log); };
  const andere = await ohneTitel("bleach staffel 2 folge 4 abspielen");
  pruefe("Folge ohne Titel im Plan: der genannte Titel zaehlt, nicht der laufende", andere.gesucht[0] === "Bleach", JSON.stringify(andere));
  const selbe = await ohneTitel("black clover staffel 2 folge 4 abspielen");
  const ohne = await ohneTitel("spiel mal staffel 2 folge 4");
  pruefe("Laeuft der genannte Titel schon oder fehlt er, wechselt der Player die Folge", !selbe.gesucht.length && !ohne.gesucht.length, JSON.stringify([selbe.gesucht, ohne.gesucht]));
  const fremd = buehne({ bibliothek: ["Bleach", "Black Clover"], treffer: { "Frieren": [{ titel: "Frieren", quellen: [{ providerId: "p", url: `${ANIWORLD}/frieren` }] }] },
    plaene: [plan([{ tool: "oeffnen", titel: "Frieren" }])] });
  await sag(fremd, "öffne frieren");
  pruefe("Ein Titel ausserhalb der Ablage bleibt, wie er gesagt wurde", fremd.log.gesucht[0] === "frieren" || fremd.log.gesucht[0] === "Frieren",
    JSON.stringify(fremd.log.gesucht));

  const frieren = buehne({ bibliothek: [{ titel: "Frieren", angefangen: true }, "Bleach"],
    treffer: { "Frieren": [{ titel: "Frieren", quellen: [{ providerId: "p", url: `${ANIWORLD}/frieren` }] }] },
    plaene: [plan([], "Das kann ELFIX nicht.")] });
  await sag(frieren, "kannst du frieren starten");
  pruefe("Kein Plan, aber Start-Wort und Titel der Ablage: oeffnen", frieren.log.gesucht[0] === "Frieren", JSON.stringify(frieren.log));
  const frierenFassung = buehne({ bibliothek: [{ titel: "Frieren", angefangen: true }, "Bleach"],
    treffer: { "Frieren": [{ titel: "Frieren", quellen: [{ providerId: "p", url: `${ANIWORLD}/frieren` }] }] },
    plaene: [plan([{ tool: "fassung", ton: "deutsch" }])] });
  await sag(frierenFassung, "kannst du frieren starten");
  pruefe("Erfundener Schritt faellt weg, dann wird der Titel geoeffnet", frierenFassung.log.gesucht[0] === "Frieren" && frierenFassung.log.fassung.length === 0,
    JSON.stringify(frierenFassung.log));
  const flug = buehne({ bibliothek: ["Bleach"], plaene: [plan([], "Das kann ELFIX nicht.")] });
  await sag(flug, "kannst du mir einen flug buchen");
  pruefe("Ohne Titel bleibt es bei 'kann ich nicht'", flug.log.gesucht.length === 0 && /nicht/.test(letzte(flug.log.antworten)?.text || ""));

  // --- Vorlieben ---------------------------------------------------------------------------
  const merk = buehne({ plaene: [plan([{ tool: "vorliebe", aktion: "merken", text: "Anime auf Japanisch mit Untertiteln" }])] });
  await sag(merk, "merk dir dass ich anime immer auf japanisch schaue");
  pruefe("Vorliebe gemerkt", merk.log.vorlieben[0]?.[0] === "Anime auf Japanisch mit Untertiteln");

  // --- Zustandsanzeige -----------------------------------------------------------------------
  pruefe("Zustaende: verstehen -> verarbeiten -> ausfuehren -> antworten", JSON.stringify(naechsteDeutsch.log.zustand.slice(0, 4))
    === JSON.stringify(["verstehen", "verarbeiten", "ausfuehren", "antworten"]), JSON.stringify(naechsteDeutsch.log.zustand));

  // --- Anbieter, Ansichten, Reden (gemessen am 15.12.2026) -------------------------------
  const anb = (satz) => ki.anbieterFinden(satz, ANBIETER);
  pruefe("Anbieter: YouTube-Startseite", anb("youtube startseite öffnen")?.anbieter.id === "a4" && anb("youtube startseite öffnen").startseite);
  pruefe("Anbieter: verhoert (Jutjub, es to, ani world)", anb("Jutjub öffnen")?.anbieter.id === "a4" && anb("mach es to auf")?.anbieter.id === "a2"
    && anb("geh auf ani world")?.anbieter.id === "a1");
  pruefe("Anbieter: Suche mit Begriff", anb("such auf youtube nach lofi musik")?.suche === "lofi musik");
  pruefe("Anbieter: ein Titel ist kein Anbieter", anb("öffne bleach") === null);
  const yt = buehne({ plaene: [plan([{ tool: "navigieren", ziel: "suche" }])] });
  await sag(yt, "öffne youtube");
  pruefe("KI plant die Suche, der Satz nennt YouTube -> YouTube", yt.log.anbieter?.[0]?.id === "a4" && !yt.log.navigiert.length, JSON.stringify(yt.log));
  const ytTitel = buehne({ plaene: [plan([{ tool: "oeffnen", titel: "Jutjub" }])] });
  await sag(ytTitel, "Jutjub öffnen");
  pruefe("Verhoerter Anbieter wird kein Titel", ytTitel.log.anbieter?.[0]?.id === "a4" && !ytTitel.log.gesucht.length);
  const ohneKiYt = buehne({ kiAn: false });
  await sag(ohneKiYt, "öffne youtube startseite");
  pruefe("Ohne KI: Anbieter direkt", ohneKiYt.log.anbieter?.[0]?.startseite === true);
  const keinAnbieter = buehne({ plaene: [plan([{ tool: "anbieter", name: "YouTube" }])] });
  await sag(keinAnbieter, "mach lauter");
  pruefe("Anbieter-Schritt ohne Anbieter im Satz faellt weg", !keinAnbieter.log.anbieter);
  const verlaufAnsicht = buehne({ plaene: [plan([{ tool: "verlauf", anzahl: 3 }])] });
  await sag(verlaufAnsicht, "öffne den verlauf");
  pruefe("'Oeffne den Verlauf' oeffnet die Ansicht", verlaufAnsicht.log.navigiert[0] === "verlauf");
  pruefe("Frage nach dem Verlauf bleibt Auskunft", ki.ansichtImSatz("was ist im verlauf?") === "");
  const reden = buehne({ plaene: [{ sprache: "de", schritte: [], antwort: "Mir geht's gut! Soll ich dir was anmachen?", frage: "" }] });
  const redeErgebnis = await sag(reden, "hey wie gehts dir");
  pruefe("Die KI redet: Antwort als Gespraech mit Rueckfrage", redeErgebnis.getan === "ki-gespraech" && letzte(reden.log.antworten)?.art === "frage");
  const wasIst = buehne({ plaene: [{ sprache: "de", schritte: [], antwort: "YouTube ist eine Videoplattform.", frage: "" }] });
  await sag(wasIst, "was ist eigentlich youtube");
  pruefe("Plaudern ueber YouTube oeffnet nichts", !wasIst.log.anbieter && letzte(wasIst.log.antworten)?.art === "gespraech");
  pruefe("Englische Titel machen keinen englischen Satz", ki.spracheErkennen("worum geht es in one piece", "de") === "de"
    && ki.spracheErkennen("lohnt sich attack on titan", "de") === "de" && ki.spracheErkennen("tell me a joke", "de") === "en");

  // --- Navigation: Bestaetigung und Beleg (gemeldet 15.12.2026) ------------------------------
  const nav = buehne({ plaene: [plan([{ tool: "navigieren", ziel: "watchlist" }])] });
  await sag(nav, "geh mal auf watchlist");
  pruefe("Navigation bestaetigt statt 'nicht verstanden'", nav.log.navigiert[0] === "watchlist"
    && /Watchlist/.test(letzte(nav.log.antworten)?.text || "") && !/nicht verstanden/.test(letzte(nav.log.antworten)?.text || ""),
  JSON.stringify(letzte(nav.log.antworten)));
  const unsinn = buehne({ plaene: [plan([{ tool: "navigieren", ziel: "start" }])] });
  await unsinn.a.verarbeiten({ text: "öf", roh: "öf", quelle: "chat" });
  pruefe("Ohne Beleg im Satz keine Ansicht (\"öf\" ist nicht die Startseite)", !unsinn.log.navigiert.length);
  pruefe("Zwei-Wort-Fetzen bleiben in der eingestellten Sprache", /verstanden/.test(letzte(unsinn.log.antworten)?.text || ""), JSON.stringify(letzte(unsinn.log.antworten)));

  // --- Zuverlaessigkeit (E2E-Funde 16.12.2026) ----------------------------------------------
  const BC = "https://aniworld.to/anime/stream/black-clover/staffel-5/episode-5";
  const tonAn = buehne({ laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true, stumm: false },
    plaene: [plan([{ tool: "wiedergabe", aktion: "stumm" }])] });
  await sag(tonAn, "ton an");
  pruefe("'Ton an' bei hoerbarem Ton schaltet nicht stumm", !tonAn.log.gesteuert.length && /schon an/.test(letzte(tonAn.log.antworten)?.text || ""),
    JSON.stringify(tonAn.log.gesteuert));
  const tonWieder = buehne({ laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true, stumm: true },
    plaene: [plan([{ tool: "wiedergabe", aktion: "abspielen" }])] });
  await sag(tonWieder, "ton wieder an");
  pruefe("'Ton wieder an' als 'abspielen' geplant: Grundbefehl schaltet den Ton", tonWieder.log.gesteuert.some((g) => g.befehl === "stumm")
    && !/verstanden|didn/.test(letzte(tonWieder.log.antworten)?.text || ""), JSON.stringify(tonWieder.log));
  const weiterPause = buehne({ laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: false }, plaene: [plan([{ tool: "folge", relativ: 1 }])] });
  await sag(weiterPause, "weiter");
  pruefe("Blosses 'weiter' setzt fort statt naechster Folge", weiterPause.log.gesteuert.some((g) => g.befehl === "abspielen")
    && !weiterPause.log.gesteuert.some((g) => g.befehl === "folge" || g.befehl === "naechste"), JSON.stringify(weiterPause.log.gesteuert));
  const korr = buehne({ laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true },
    plaene: [plan([{ tool: "folge", relativ: 2 }]), plan([{ tool: "folge", relativ: 1 }])] });
  await sag(korr, "spring zwei folgen weiter");
  await sag(korr, "nein ich meinte nur eine folge weiter");
  pruefe("Korrektur verrechnet den vorigen Sprung (2, dann 'nur eine' = eine zurueck)", korr.log.gesteuert.at(-1)?.befehl === "vorherige", JSON.stringify(korr.log.gesteuert));
  const starten = buehne({ plaene: [plan([{ tool: "folge", relativ: 1 }])] });
  starten.a.verarbeiten && await sag(starten, "starten");
  pruefe("'Starten' ohne 'naechste' wechselt keine Folge", !starten.log.gesteuert.some((g) => g.befehl === "folge" || g.befehl === "naechste"));
  const erfunden = buehne({ plaene: [{ sprache: "de", schritte: [], antwort: "Bengus der Fisch ist ein lustiges Anime mit einem Fisch-Helden.", frage: "" }] });
  await sag(erfunden, "was ist bengus der fisch");
  pruefe("Erfundene Titelbeschreibung wird nicht gesagt", !/lustig|Fisch-Held/.test(letzte(erfunden.log.antworten)?.text || "")
    && /finde ich nichts/.test(letzte(erfunden.log.antworten)?.text || ""), JSON.stringify(letzte(erfunden.log.antworten)));
  const empfohlen = buehne({ automatWeg: async () => ({ walzen: [{ titel: "Frieren", url: "https://aniworld.to/anime/stream/frieren", providerId: "a1" }] }),
    plaene: [{ sprache: "de", schritte: [], antwort: "Ich empfehle dir Sword Art Online, das ist super.", frage: "" }] });
  await sag(empfohlen, "was soll ich heute anschauen");
  pruefe("Freie Empfehlung des Modells wird durch den Automaten ersetzt", /Frieren/.test(letzte(empfohlen.log.antworten)?.text || "")
    && !/Sword Art/.test(letzte(empfohlen.log.antworten)?.text || ""), JSON.stringify(letzte(empfohlen.log.antworten)));

  // Anweisung + groesster Kontext + Antwort muessen ins Fenster passen. Gemessen:
  // rund 3,1 Zeichen je Token; mit 2,8 bleibt Luft.
  const { KONTEXT } = require("../src/ki-laufzeit");
  pruefe("Die Anweisung passt mit Reserve in das Kontextfenster", ki.SYSTEM.length / 2.8 + 1500 < KONTEXT, `${ki.SYSTEM.length} Zeichen, Fenster ${KONTEXT}`);
  pruefe("Kein Beispiel beschreibt einen Titel aus dem Kopf", !/worum geht es in death note/.test(ki.SYSTEM));
  const laut = buehne({ plaene: [plan([], "Hm? Soll ich dir was anmachen?")] });
  await sag(laut, "hm");
  pruefe("Auf 'hm' sagt ELFIX nichts und fragt die KI nicht", !laut.log.antworten.length && !laut.log.llm.length);

  // "Mach mal Bleach an, Watch Party" teilte, bevor die Folge offen war.
  {
    let offen = 0; let geteiltBei = -1; const start = { art: "spieler", url: "https://aniworld.to/anime/stream/bleach/staffel-8/episode-14" };
    const wp = buehne({ plaene: [plan([{ tool: "oeffnen", titel: "Bleach" }, { tool: "watchparty", aktion: "teilen" }])], bibliothek: ["Bleach"],
      watchlist: [{ id: "b", titel: "Bleach", url: start.url, providerId: "a1", fortschritt: true }],
      mehr: { wiedergabe: () => { offen += 1; return offen > 6 ? start : { art: "" }; }, spielerLage: async () => ({ titel: "Bleach", dauer: 1400, laeuft: true }),
        watchparty: async () => { geteiltBei = offen; return { ok: true, raum: "R", titel: "Bleach" }; } } });
    await sag(wp, "mach mal Bleach an, Watch Party");
    pruefe("Geteilt wird erst, wenn die Folge offen ist", geteiltBei > 6, `${geteiltBei}`);
  }

  // --- YouTube: Kanaele, Videos, Steuerung (22.12.2026) ---------------------------------------
  const YT = "https://www.youtube.com/watch?v=CZx3KYC3g7s";
  const ytBuehne = (plaene, { video = false, kanaele = [], kanal = { ok: true, name: "Domtendo" } } = {}) => {
    const b = buehne({ plaene, laeuft: video ? { art: "seite", url: YT, youtube: true } : null,
      lage: video ? { youtube: true, titel: "Zelda", kanal: "Domtendo", dauer: 600, laeuft: true, stumm: false } : null,
      mehr: { anbieterAktuell: () => ANBIETER.find((x) => /youtube/i.test(x.name)), youtubeStand: () => ({ offen: true, video, kanaele }),
        youtubeKanal: async (w) => { b.yt.push({ kanal: w }); return kanal; }, youtubeVideo: async (w) => { b.yt.push({ video: w }); return { ok: true, titel: w.titel || "Nummer" }; },
        youtubeAktion: async (w) => { b.yt.push({ aktion: w }); return { ok: true }; } } });
    b.yt = [];
    return b;
  };
  const ytSuche = (suche) => plan([{ tool: "anbieter", name: "YouTube", suche }]);
  const kanalSatz = ytBuehne([ytSuche("Don Tendo")]);
  await sag(kanalSatz, "Öffne den Kanal.");
  pruefe("'Oeffne den Kanal' oeffnet den Kanal statt neu zu suchen", kanalSatz.yt[0]?.kanal && !kanalSatz.log.anbieter
    && /Kanal Domtendo/.test(letzte(kanalSatz.log.antworten)?.text || ""), JSON.stringify(kanalSatz.yt));
  const altesWort = ytBuehne([ytSuche("Nintendo")]);
  await sag(altesWort, "Nein, er öffnet Domtendo.");
  pruefe("Gesagtes schlaegt das Suchwort aus dem Gespraech", altesWort.yt[0]?.video?.titel === "Domtendo" && !altesWort.log.anbieter, JSON.stringify(altesWort.yt));
  const klang = ytBuehne([ytSuche("Tom Tendo")], { kanaele: [{ name: "Domtendo", url: "https://www.youtube.com/@Domtendo" }] });
  await sag(klang, "such nach Tom Tendo");
  pruefe("Bekannter Kanal wird in der Suche richtig geschrieben", klang.log.anbieter?.[0]?.suche === "Domtendo", JSON.stringify(klang.log.anbieter));
  const unsicher = ytBuehne([plan([{ tool: "youtube_kanal", name: "Xqz" }])], { kanal: { ok: false, grund: "suche" } });
  await sag(unsicher, "öffne den Kanal Xqz");
  pruefe("Unsicherer Kanal wird nicht als geoeffnet gemeldet", /nicht sicher/.test(letzte(unsicher.log.antworten)?.text || ""));
  const steuern = ytBuehne([plan([{ tool: "lautstaerke", aktion: "setzen", wert: 40 }]), plan([{ tool: "springen", sekunden: 120 }]), plan([{ tool: "tempo", faktor: "1.5" }]), plan([{ tool: "folge", relativ: 1 }]), plan([{ tool: "youtube", aktion: "verlauf" }])], { video: true });
  await sag(steuern, "stell die Lautstärke auf 40 Prozent");
  await sag(steuern, "spring zu Minute zwei");
  await sag(steuern, "spiel in anderthalbfacher Geschwindigkeit");
  pruefe("Lautstaerke, Stelle und Tempo gehen im YouTube-Player", steuern.log.spieler.map((x) => x.tun).join() === "lautstaerke,stelle,tempo", JSON.stringify(steuern.log.spieler));
  await sag(steuern, "nächste Folge");
  pruefe("'Naechste Folge' ist auf YouTube das naechste Video", steuern.yt.at(-1)?.aktion === "naechstes_video");
  await sag(steuern, "welcher Kanal ist das");
  pruefe("'Welcher Kanal ist das' antwortet nur", steuern.yt.length === 1 && /von Domtendo/.test(letzte(steuern.log.antworten)?.text || ""), JSON.stringify(letzte(steuern.log.antworten)));
  const konto = ytBuehne([plan([{ tool: "youtube", aktion: "abos" }])], { video: true });
  await sag(konto, "abonnier den Kanal");
  pruefe("Das YouTube-Konto wird nicht per Sprache geaendert", !konto.yt.length && /nicht per Sprache/.test(letzte(konto.log.antworten)?.text || ""));

  // --- Vollsteuerung: Sicherheit und Zahlen (E2E, 22.12.2026) ---------------------------------
  const loeschfrage = buehne({ plaene: [plan([{ tool: "watchlist", aktion: "entfernen", titel: "Bleach" }]), plan([{ tool: "lautstaerke", aktion: "lauter" }])],
    laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true } });
  await sag(loeschfrage, "nimm bleach von der watchlist");
  await sag(loeschfrage, "mach lauter");
  pruefe("'mach lauter' bejaht keine offene Loeschfrage", !loeschfrage.log.watchlist.length, JSON.stringify(loeschfrage.log.watchlist));
  const jaLeer = buehne({ plaene: [plan([{ tool: "aktion", name: "aus_mediathek_loeschen", titel: "Bleach" }])] });
  await sag(jaLeer, "ja mach");
  pruefe("'ja mach' ohne Frage tut nichts und fragt die KI nicht", !jaLeer.log.llm.length && !jaLeer.log.antworten.length);
  const nachspiel = buehne({ plaene: [plan([{ tool: "einstellung", name: "werbeblocker", an: false }]), plan([{ tool: "einstellung", name: "werbeblocker", an: false }, { tool: "wiedergabe", aktion: "pause" }])],
    laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true } });
  await sag(nachspiel, "werbeblocker aus");
  await sag(nachspiel, "stopp");
  pruefe("Frueheres wird nicht nachgespielt", nachspiel.log.einstellung.length === 1 && nachspiel.log.gesteuert.some((g) => g.befehl === "pause"), JSON.stringify(nachspiel.log.einstellung));
  const minute = buehne({ laeuft: { art: "spieler", url: BC }, lage: { titel: "Black Clover", laeuft: true }, plaene: [plan([{ tool: "spulen", richtung: "zurueck", sekunden: 180 }])] });
  await sag(minute, "spring zurück auf minute drei");
  pruefe("'zurueck auf Minute drei' ist die Stelle 3:00", minute.log.spieler.some((x) => x.tun === "stelle" && x.sekunden === 180), JSON.stringify(minute.log.spieler));
  const formen = ki.ANTWORT_SCHEMA.properties.schritte.items.anyOf.filter((f) => f.properties.tool.const === "einstellung");
  pruefe("Grammatik: Schalter nur mit an, Auswahlen nur mit wert", formen.length === 2 && formen[0].required.includes("an") && formen[1].required.includes("wert")
    && !formen[1].properties.name.enum.includes("werbeblocker"));

  // Nach einem falschen Weckruf ist das Mikrofon offen: Gerede bleibt unbeantwortet.
  const gerede = buehne({ plaene: [plan([], "Das ist effizient! Soll ich dir etwas anmachen?"), plan([], "Hallo! Was darf es sein?"), plan([], "Rund 384.000 Kilometer."), plan([], "Schoen!")] });
  await sag(gerede, "Ah, 15 Minuten Aufwand für sechs Stunden ist ganz okay.");
  pruefe("Gerede nach dem Weckwort: keine Antwort", gerede.log.antworten.length === 0, JSON.stringify(gerede.log.antworten));
  await sag(gerede, "Hallo");
  pruefe("Ein Gruss wird beantwortet", /Hallo/.test(letzte(gerede.log.antworten)?.text || ""));
  await gerede.a.verarbeiten({ text: "wie weit ist der Mond weg", roh: "wie weit ist der Mond weg", quelle: "nachfrage" });
  pruefe("Eine Frage auch", /384/.test(letzte(gerede.log.antworten)?.text || ""));
  await gerede.a.verarbeiten({ text: "das Essen war gut gestern", roh: "das Essen war gut gestern", quelle: "chat" });
  pruefe("Im Chat getippt gilt alles ELFIX", /Schoen/.test(letzte(gerede.log.antworten)?.text || ""));

  // Woertlich aus dem Protokoll vom 29. bis 31.12.2026, samt dem, was das Modell
  // daraus machte: nebenbei Gesagtes darf weder beantwortet noch ausgefuehrt werden.
  const merken = (an) => [{ tool: "einstellung", name: "sprache_merken", an }];
  const mitschnitt = (satz, schritte, quelle, antwort = "Hallo! Wie kann ich dir helfen?") => {
    const b = buehne({ laeuft: SPIELER, lage: LAGE, bibliothek: [{ titel: "Bleach", url: `${ANIWORLD}/bleach` }], plaene: [plan(schritte, schritte.length ? "" : antwort)] });
    return b.a.verarbeiten({ text: satz, roh: satz, quelle }).then(() => b.log);
  };
  const getan = (log) => log.einstellung.length + log.watchlist.length + log.gesteuert.length + log.spieler.length + log.fassung.length + log.geoeffnet.length + log.navigiert.length;
  for (const [satz, schritte] of [["Das ist geil.", []], ["geschaut.", []], ["Elmos.", []], ["Ich.", []], ["Hahaha, leer.", []], ["Buhu so, du hast gelogen.", []], ["zum Glück auch", []],
    ["Neun, achtzehn.", [{ tool: "folge", relativ: 9 }, { tool: "folge", relativ: 18 }]], ["Achivement.", merken(true)], ["ich weiß.", merken(true)], ["Du sagst immer das selbe.", merken(false)],
    ["Das sollst fucking einstellen nochmal.", merken(true)], ["Das ist ein Hund.", merken(true)], ["Ach mal, zähle ich es auf.", [{ tool: "watchlist", aktion: "hinzufuegen", titel: "Bleach" }]],
    ["Ja, ich weiß, was es gibt. Ich schaue es mit Jakob. Soll's mal.", [{ tool: "wiedergabe", aktion: "abspielen" }, { tool: "fassung", ton: "deutsch" }, { tool: "untertitel", an: false }]]]) {
    for (const quelle of ["weckwort", "nachfrage"]) {
      const log = await mitschnitt(satz, schritte, quelle);
      pruefe(`Nebenbei gesagt (${quelle}): "${satz}"`, !log.antworten.length && !getan(log), JSON.stringify([log.antworten, log.einstellung, log.watchlist]));
    }
  }
  // Und was gemeint ist, kommt weiter durch.
  for (const [satz, schritte] of [["Nein, lass es an.", merken(true)], ["Sprache je Serie merken an.", merken(true)], ["schalt das Intro aus", [{ tool: "einstellung", name: "elfix_intro", an: false }]],
    ["Bleach auf die Watchlist", [{ tool: "watchlist", aktion: "hinzufuegen", titel: "Bleach" }]], ["stopp", [{ tool: "wiedergabe", aktion: "pause" }]]]) {
    pruefe(`Befehl bleibt Befehl: "${satz}"`, getan(await mitschnitt(satz, schritte, "weckwort")) > 0);
  }
  for (const satz of ["Erzähl mir einen Witz", "Hilf mir", "Rechne zwölf mal acht", "Ich will was Lustiges", "Was kannst du so noch?", "Lohnt sich Bleach"]) {
    pruefe(`Wird beantwortet: "${satz}"`, (await mitschnitt(satz, [], "weckwort", "Gern.")).antworten.length === 1);
  }
  pruefe("Ein Befehl ohne brauchbaren Plan bekommt eine Rueckmeldung", (await mitschnitt("Naja, suche nach Don Tendo.", merken(true), "weckwort")).antworten.length === 1);

  const frageTon = buehne({ plaene: [plan([{ tool: "einstellung", name: "lautstaerke_angleichen", an: true }])] });
  await sag(frageTon, "lohnt sich attack on titan");
  pruefe("Eine Frage aendert keine Einstellung und wird beantwortet", !frageTon.log.einstellung.length && /Attack on Titan/i.test(letzte(frageTon.log.antworten)?.text || ""), JSON.stringify(frageTon.log.antworten));

  // --- Vorschlags-Automat ---------------------------------------------------------------------
  const gedreht = [];
  const automatWeg = async (wunsch) => {
    gedreht.push(wunsch);
    const runde = gedreht.length;
    return { walzen: [1, 2, 3].map((n) => ({ titel: `Titel ${runde}.${n}`, url: `https://aniworld.to/anime/stream/t${runde}${n}`, providerId: "a1" })) };
  };
  const auto = buehne({ automatWeg, plaene: [plan([{ tool: "empfehlungen", art: "anime" }]), plan([{ tool: "nochmal_drehen" }]), plan([{ tool: "auswahl", nummer: 2 }])] });
  await sag(auto, "schlag mir einen anime vor");
  pruefe("Vorschlaege drehen den Automaten mit der Art", gedreht[0]?.art === "anime" && /Titel 1\.1/.test(letzte(auto.log.antworten)?.text || ""), JSON.stringify(letzte(auto.log.antworten)));
  await sag(auto, "nochmal");
  pruefe("'nochmal' dreht mit denselben Wuenschen neu", gedreht.length === 2 && gedreht[1].art === "anime");
  await sag(auto, "nummer zwei");
  pruefe("'Nummer zwei' oeffnet den zweiten der neuen Runde", auto.log.geoeffnet.at(-1)?.titel === "Titel 2.2", JSON.stringify(auto.log.geoeffnet));
  const autoOhneKi = buehne({ automatWeg, kiAn: false });
  gedreht.length = 0;
  await sag(autoOhneKi, "schlag mir was vor");
  await sag(autoOhneKi, "nochmal");
  pruefe("Ohne KI: vorschlagen und nochmal", gedreht.length === 2);

  // --- Was woertlich im Satz steht, schlaegt das Modell (E2E, 22.12.2026) --------------
  const { wuenscheImSatz } = require("../src/ki-assistent");
  const wunsch = (satz, schritte, titel = "Bleach") => JSON.stringify(wuenscheImSatz(schritte, satz, () => titel));
  pruefe("'aus Weiterschauen raus' ist nicht die Watchlist",
    wunsch("nimm bleach aus weiterschauen raus", [{ tool: "weiterschauen", titel: "Bleach" }, { tool: "watchlist", aktion: "entfernen", titel: "Bleach" }])
      === JSON.stringify([{ tool: "aktion", name: "aus_weiterschauen_entfernen", titel: "Bleach" }]));
  const nurWatchlist = [{ tool: "watchlist", aktion: "entfernen", titel: "Bleach" }];
  pruefe("'von der Watchlist' bleibt die Watchlist", wunsch("nimm bleach von der watchlist", nurWatchlist) === JSON.stringify(nurWatchlist));
  pruefe("'nochmal von vorne' mit Titel startet neu, der Rest des Satzes bleibt",
    wunsch("spiel bleach nochmal von vorne und mach vollbild", [{ tool: "folge", relativ: -1 }, { tool: "wiedergabe", aktion: "vollbild" }])
      === JSON.stringify([{ tool: "aktion", name: "nochmal_schauen", titel: "Bleach" }, { tool: "wiedergabe", aktion: "vollbild" }]));
  const vonVorn = [{ tool: "springen", sekunden: 0 }];
  pruefe("'die Folge nochmal von vorne' bleibt in der Folge", wunsch("die folge nochmal von vorne", vonVorn) === JSON.stringify(vonVorn));
  pruefe("... auch wenn das Modell die vorherige Folge will", wunsch("die folge nochmal von vorne", [{ tool: "folge", relativ: -1 }]) === JSON.stringify(vonVorn));
  pruefe("'nach der Folge ist Schluss' ist nicht der Schlafmodus",
    wunsch("nach der folge ist schluss", [{ tool: "einstellung", name: "schlafmodus", an: true }]) === JSON.stringify([{ tool: "nach_folge_aufhoeren", an: true }]));
  const schlaf = [{ tool: "einstellung", name: "schlafmodus", an: true }];
  pruefe("'Schlafmodus an' bleibt der Schlafmodus", wunsch("mach den schlafmodus an", schlaf) === JSON.stringify(schlaf));
  pruefe("'Merk dir, dass ...' wird gemerkt, keine Einstellung",
    wunsch("Merk dir, dass ich Animes auf Japanisch schaue.", [{ tool: "einstellung", name: "sprache_merken", an: true }])
      === JSON.stringify([{ tool: "vorliebe", aktion: "merken", text: "ich Animes auf Japanisch schaue" }]));
  const nichtMerken = [{ tool: "einstellung", name: "sprache_merken", an: false }];
  pruefe("'Merk dir nicht mehr ...' wird nicht als Vorliebe gemerkt", wunsch("merk dir nicht mehr welche sprache ich pro serie nehm", nichtMerken) === JSON.stringify(nichtMerken));
  const sucht = buehne({ plaene: [plan([{ tool: "suchen", text: "Naruto" }])] });
  await sag(sucht, "such nach naruto");
  pruefe("Eine Suche sagt, dass sie sucht - nicht 'nicht verstanden'", /Suche nach .Naruto/.test(letzte(sucht.log.antworten)?.text || ""), JSON.stringify(letzte(sucht.log.antworten)));

  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
