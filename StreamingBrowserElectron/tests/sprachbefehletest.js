"use strict";
// Die Befehlsauswertung von "Hey Elfix" (shared/sprachbefehle.js) in fuenf
// Sprachen. Die Saetze sind so geschrieben, wie Vosk sie liefert: klein, ohne
// Satzzeichen, Zahlen als Woerter - plus ein paar getippte Schreibweisen.
const befehle = require("../shared/sprachbefehle");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined ? "   -> " + d : ""}`); };

/** Erwartet ist ein Teilobjekt: nur die genannten Felder muessen stimmen. */
function erwarte(satz, sprache, erwartet) {
  const ergebnis = befehle.verstehen(satz, { sprache });
  const passt = Object.entries(erwartet).every(([feld, wert]) => ergebnis[feld] === wert);
  pruefe(`[${sprache}] "${satz}" -> ${JSON.stringify(erwartet)}`, passt, passt ? undefined : JSON.stringify(ergebnis));
}

// --- Zahlen ------------------------------------------------------------------
const zahl = (text, sprache) => befehle.zahlLesen(befehle.flach(text).split(" "), 0, sprache)?.wert ?? null;
for (const [text, sprache, wert] of [
  ["fünf", "de", 5], ["dreiundzwanzig", "de", 23], ["drei und zwanzig", "de", 23], ["hundertzwölf", "de", 112],
  ["einhundertdreiundzwanzig", "de", 123], ["zweihundert", "de", 200], ["elf", "de", 11], ["zwo", "de", 2],
  ["twenty three", "en", 23], ["one hundred and twelve", "en", 112], ["a hundred", "en", 100], ["seventeen", "en", 17],
  ["vingt-trois", "fr", 23], ["soixante-dix-sept", "fr", 77], ["quatre-vingt-dix-sept", "fr", 97], ["vingt et un", "fr", 21],
  ["cent douze", "fr", 112], ["deux cents", "fr", 200],
  ["veintitrés", "es", 23], ["treinta y dos", "es", 32], ["ciento doce", "es", 112], ["doscientos", "es", 200],
  ["ventitré", "it", 23], ["trentuno", "it", 31], ["ventotto", "it", 28], ["centododici", "it", 112], ["duecento", "it", 200],
  ["42", "en", 42]
]) {
  pruefe(`Zahl [${sprache}] "${text}" = ${wert}`, zahl(text, sprache) === wert, zahl(text, sprache));
}
pruefe("\"two three\" ist keine 23", zahl("two three", "en") === 2);

// --- Wiedergabe -----------------------------------------------------------------
for (const [satz, sprache, absicht] of [
  ["pause", "de", "pause"], ["mach pause", "de", "pause"], ["anhalten", "de", "pause"], ["stopp", "de", "pause"],
  ["spiel weiter", "de", "abspielen"], ["weiter", "de", "abspielen"], ["mach weiter bitte", "de", "abspielen"], ["fortsetzen", "de", "abspielen"],
  ["pause", "en", "pause"], ["stop", "en", "pause"], ["resume", "en", "abspielen"], ["play", "en", "abspielen"], ["keep playing", "en", "abspielen"],
  ["mets en pause", "fr", "pause"], ["reprends", "fr", "abspielen"], ["lecture", "fr", "abspielen"],
  ["pausa", "es", "pause"], ["reanuda", "es", "abspielen"], ["sigue", "es", "abspielen"],
  ["metti in pausa", "it", "pause"], ["riprendi", "it", "abspielen"],
  ["stumm", "de", "stumm"], ["ton aus", "de", "stumm"], ["mute", "en", "stumm"], ["coupe le son", "fr", "stumm"],
  ["lauter", "de", "lauter"], ["leiser", "de", "leiser"], ["volume up", "en", "lauter"], ["turn it down", "en", "leiser"],
  ["monte le son", "fr", "lauter"], ["baja el volumen", "es", "leiser"], ["alza il volume", "it", "lauter"],
  ["vollbild", "de", "vollbild"], ["full screen", "en", "vollbild"], ["plein écran", "fr", "vollbild"],
  ["pantalla completa", "es", "vollbild"], ["schermo intero", "it", "vollbild"]
]) erwarte(satz, sprache, { absicht });

// Die eingestellte Sprache ist nur die erste, nicht die einzige.
erwarte("next episode", "de", { absicht: "naechste", sprache: "en" });
erwarte("nächste folge", "en", { absicht: "naechste", sprache: "de" });
erwarte("pausa", "de", { absicht: "pause" });

// --- Folgen ---------------------------------------------------------------------
for (const [satz, sprache, absicht] of [
  ["nächste folge", "de", "naechste"], ["Nächste Folge, bitte!", "de", "naechste"], ["naechste folge", "de", "naechste"],
  ["spiel die nächste folge", "de", "naechste"], ["nächste", "de", "naechste"], ["vorherige folge", "de", "vorherige"],
  ["eine folge zurück", "de", "vorherige"], ["letzte folge", "de", "vorherige"],
  ["next episode", "en", "naechste"], ["play the next episode", "en", "naechste"], ["previous episode", "en", "vorherige"],
  ["épisode suivant", "fr", "naechste"], ["épisode précédent", "fr", "vorherige"],
  ["siguiente episodio", "es", "naechste"], ["capítulo anterior", "es", "vorherige"],
  ["prossimo episodio", "it", "naechste"], ["episodio precedente", "it", "vorherige"]
]) erwarte(satz, sprache, { absicht });

erwarte("staffel zwei folge fünf", "de", { absicht: "folge", staffel: 2, folge: 5, titel: "" });
erwarte("Staffel 2, Folge 5", "de", { absicht: "folge", staffel: 2, folge: 5 });
erwarte("folge dreiundzwanzig", "de", { absicht: "folge", staffel: null, folge: 23 });
erwarte("spring zu folge zwölf", "de", { absicht: "folge", folge: 12, titel: "" });
erwarte("die dritte folge", "de", { absicht: "folge", folge: 3, titel: "" });
erwarte("zweite staffel", "de", { absicht: "folge", staffel: 2, folge: null });
erwarte("season two episode twenty three", "en", { absicht: "folge", staffel: 2, folge: 23 });
erwarte("season two episode twenty three", "de", { absicht: "folge", staffel: 2, folge: 23, sprache: "en" });
erwarte("play episode 7", "en", { absicht: "folge", folge: 7, titel: "" });
erwarte("saison deux épisode quatre-vingt-dix-sept", "fr", { absicht: "folge", staffel: 2, folge: 97 });
erwarte("temporada tres capítulo veintitrés", "es", { absicht: "folge", staffel: 3, folge: 23 });
erwarte("stagione due episodio ventitré", "it", { absicht: "folge", staffel: 2, folge: 23 });
// Mit Titel: oeffnen und gleich die Folge.
erwarte("öffne one piece staffel 2 folge 5", "de", { absicht: "folge", staffel: 2, folge: 5, titel: "one piece" });
erwarte("naruto folge zehn", "de", { absicht: "folge", folge: 10, titel: "naruto" });
erwarte("staffel eins folge drei von breaking bad", "de", { absicht: "folge", staffel: 1, folge: 3, titel: "breaking bad" });
erwarte("play breaking bad season one episode three", "en", { absicht: "folge", staffel: 1, folge: 3, titel: "breaking bad" });
erwarte("mets dark saison un épisode deux", "fr", { absicht: "folge", staffel: 1, folge: 2, titel: "dark" });
erwarte("pon la casa de papel temporada dos episodio uno", "es", { absicht: "folge", staffel: 2, folge: 1, titel: "la casa de papel" });
erwarte("metti gomorra stagione tre episodio quattro", "it", { absicht: "folge", staffel: 3, folge: 4, titel: "gomorra" });
// Unvollstaendig: nachfragen statt raten.
erwarte("folge", "de", { absicht: "unklar", fehlt: "folge" });
erwarte("öffne", "de", { absicht: "unklar", fehlt: "titel" });
erwarte("open", "en", { absicht: "unklar", fehlt: "titel" });

// --- Spulen ---------------------------------------------------------------------
erwarte("spul dreißig sekunden vor", "de", { absicht: "spulen", richtung: "vor", sekunden: 30 });
erwarte("zwei minuten zurück", "de", { absicht: "spulen", richtung: "zurueck", sekunden: 120 });
erwarte("eine minute vor", "de", { absicht: "spulen", richtung: "vor", sekunden: 60 });
erwarte("vorspulen", "de", { absicht: "spulen", richtung: "vor", sekunden: null });
erwarte("zurückspulen", "de", { absicht: "spulen", richtung: "zurueck" });
erwarte("zwei minuten weiter", "de", { absicht: "spulen", richtung: "vor", sekunden: 120 });
erwarte("skip thirty seconds", "en", { absicht: "spulen", richtung: "vor", sekunden: 30 });
erwarte("rewind ten seconds", "en", { absicht: "spulen", richtung: "zurueck", sekunden: 10 });
erwarte("fast forward", "en", { absicht: "spulen", richtung: "vor" });
erwarte("avance de trente secondes", "fr", { absicht: "spulen", richtung: "vor", sekunden: 30 });
erwarte("recule de dix secondes", "fr", { absicht: "spulen", richtung: "zurueck", sekunden: 10 });
erwarte("adelanta un minuto", "es", { absicht: "spulen", richtung: "vor", sekunden: 60 });
erwarte("retrocede quince segundos", "es", { absicht: "spulen", richtung: "zurueck", sekunden: 15 });
erwarte("vai avanti di venti secondi", "it", { absicht: "spulen", richtung: "vor", sekunden: 20 });
erwarte("torna indietro di dieci secondi", "it", { absicht: "spulen", richtung: "zurueck", sekunden: 10 });

// --- Intro und Upscaling -------------------------------------------------------------
for (const [satz, sprache] of [["intro überspringen", "de"], ["überspring das intro", "de"], ["vorspann überspringen", "de"],
  ["skip intro", "de"], ["überspringen", "de"], ["skip the intro", "en"], ["skip", "en"], ["passe l'intro", "fr"],
  ["saute le générique", "fr"], ["salta la intro", "es"], ["salta la sigla", "it"]]) {
  erwarte(satz, sprache, { absicht: "intro" });
}
erwarte("upscaling an", "de", { absicht: "upscaling", an: true });
erwarte("upscaling aus", "de", { absicht: "upscaling", an: false });
erwarte("schalte das upscaling ein", "de", { absicht: "upscaling", an: true });
erwarte("app scaling aus", "de", { absicht: "upscaling", an: false });
erwarte("upscaling", "de", { absicht: "upscaling", an: null });
erwarte("turn on upscaling", "en", { absicht: "upscaling", an: true });
erwarte("upscaling off", "en", { absicht: "upscaling", an: false });
erwarte("désactive l'upscaling", "fr", { absicht: "upscaling", an: false });
erwarte("activa el escalado", "es", { absicht: "upscaling", an: true });
erwarte("disattiva upscaling", "it", { absicht: "upscaling", an: false });

// Gemessene Abschriften des deutschen Modells (Windows-Stimmen, 10.12.2026).
for (const [satz, erwartet] of [
  ["spult dreißig sekunden vor", { absicht: "spulen", richtung: "vor", sekunden: 30 }],
  ["apps killing aus", { absicht: "upscaling", an: false }], ["apps gar gelingen an", { absicht: "upscaling", an: true }],
  ["app skalieren aus", { absicht: "upscaling", an: false }], ["apps galileo an", { absicht: "upscaling", an: true }],
  ["hause", { absicht: "pause" }], ["öffnen naruto staffel eins folge drei", { absicht: "folge", staffel: 1, folge: 3, titel: "naruto" }]
]) erwarte(satz, "de", erwartet);

// --- Oeffnen, weiterschauen, suchen ------------------------------------------------------
erwarte("öffne naruto", "de", { absicht: "oeffnen", titel: "naruto" });
erwarte("oeffne mal bitte den film inception", "de", { absicht: "oeffnen", titel: "inception" });
erwarte("spiele game of thrones ab", "de", { absicht: "oeffnen", titel: "game of thrones" });
erwarte("ich will attack on titan sehen", "de", { absicht: "oeffnen", titel: "attack on titan" });
erwarte("starte die serie dark", "de", { absicht: "oeffnen", titel: "dark" });
erwarte("leg one piece ein", "de", { absicht: "oeffnen", titel: "one piece" });
erwarte("open demon slayer", "en", { absicht: "oeffnen", titel: "demon slayer" });
erwarte("open star trek the next generation", "en", { absicht: "oeffnen", titel: "star trek the next generation" });
erwarte("play the office", "en", { absicht: "oeffnen", titel: "the office" });
erwarte("i want to watch the show breaking bad", "en", { absicht: "oeffnen", titel: "breaking bad" });
erwarte("ouvre la série lupin", "fr", { absicht: "oeffnen", titel: "lupin" });
erwarte("pon la serie élite", "es", { absicht: "oeffnen", titel: "elite" });
erwarte("apri la serie gomorra", "it", { absicht: "oeffnen", titel: "gomorra" });
erwarte("weiterschauen", "de", { absicht: "weiterschauen", titel: "" });
erwarte("weiterschauen mit one piece", "de", { absicht: "weiterschauen", titel: "one piece" });
erwarte("schau naruto weiter", "de", { absicht: "weiterschauen", titel: "naruto" });
erwarte("continue watching", "en", { absicht: "weiterschauen", titel: "" });
erwarte("continue watching dark", "en", { absicht: "weiterschauen", titel: "dark" });
erwarte("sigue viendo élite", "es", { absicht: "weiterschauen", titel: "elite" });
erwarte("such nach breaking bad", "de", { absicht: "suche", text: "breaking bad" });
erwarte("zeig mir one piece", "de", { absicht: "suche", text: "one piece" });
erwarte("search for the witcher", "en", { absicht: "suche", text: "the witcher" });
erwarte("cherche arcane", "fr", { absicht: "suche", text: "arcane" });
erwarte("busca narcos", "es", { absicht: "suche", text: "narcos" });
erwarte("cerca suburra", "it", { absicht: "suche", text: "suburra" });
// Ohne Befehl: wie bisher eine Suche.
erwarte("avatar die sieben häfen", "de", { absicht: "suche", text: "avatar die sieben hafen" });
erwarte("hunter x hunter", "de", { absicht: "suche", text: "hunter x hunter" });
erwarte("die simpsons", "de", { absicht: "suche", text: "die simpsons" });
erwarte("such", "de", { absicht: "unklar", fehlt: "titel" });

// --- Hilfe, Abbruch ---------------------------------------------------------------------
for (const [satz, sprache] of [["hilfe", "de"], ["was kannst du", "de"], ["help", "en"], ["what can you do", "en"],
  ["aide", "fr"], ["ayuda", "es"], ["aiuto", "it"]]) erwarte(satz, sprache, { absicht: "hilfe" });
for (const [satz, sprache] of [["abbrechen", "de"], ["nein", "de"], ["vergiss es", "de"], ["cancel", "en"],
  ["never mind", "en"], ["annule", "fr"], ["cancela", "es"], ["annulla", "it"]]) erwarte(satz, sprache, { absicht: "abbrechen" });

// --- Auswahl aus Treffern ------------------------------------------------------------------
for (const [satz, sprache, nummer] of [["nummer zwei", "de", 2], ["die zweite", "de", 2], ["den ersten", "de", 1],
  ["drei", "de", 3], ["nimm die dritte", "de", 3], ["2", "de", 2], ["number one", "en", 1], ["the second one", "en", 2],
  ["third", "en", 3], ["numéro deux", "fr", 2], ["le premier", "fr", 1], ["el segundo", "es", 2], ["número tres", "es", 3],
  ["il primo", "it", 1], ["numero quattro", "it", 4], ["the second one", "de", 2]]) {
  const gewaehlt = befehle.auswahl(satz, { sprache });
  pruefe(`Auswahl [${sprache}] "${satz}" = ${nummer}`, gewaehlt === nummer, gewaehlt);
}
for (const satz of ["naruto", "nummer", "pause", "zwei folgen weiter"]) {
  pruefe(`"${satz}" ist keine Auswahl`, befehle.auswahl(satz, { sprache: "de" }) === null, befehle.auswahl(satz, { sprache: "de" }));
}
pruefe("Erste Zahl im Satz: \"folge sieben\" = 7", befehle.ersteZahl("folge sieben", { sprache: "de" }) === 7);
pruefe("Erste Zahl im Satz: \"the fifth\" = 5", befehle.ersteZahl("the fifth", { sprache: "en" }) === 5);

// --- Titelvergleich ------------------------------------------------------------------------
const punkte = befehle.titelPunkte;
pruefe("Gleicher Titel = 1", punkte("one piece", "One Piece") === 1);
pruefe("Satzzeichen und Akzente zaehlen nicht", punkte("pokemon", "Pokémon") === 1);
pruefe("Anfang des Titels ist ein guter Treffer", punkte("naruto", "Naruto Shippuden") >= 0.8, punkte("naruto", "Naruto Shippuden"));
pruefe("Genauer Treffer schlaegt Anfangstreffer", punkte("naruto", "Naruto") > punkte("naruto", "Naruto Shippuden"));
pruefe("Verhoert klingt gleich: \"naruto schippuden\"", punkte("naruto schippuden", "Naruto Shippuden") >= 0.8,
  punkte("naruto schippuden", "Naruto Shippuden"));
pruefe("Verhoert: \"attack on titen\"", punkte("attack on titen", "Attack on Titan") >= 0.8, punkte("attack on titen", "Attack on Titan"));
pruefe("Fremder Titel bleibt niedrig", punkte("one piece", "Breaking Bad") < 0.35, punkte("one piece", "Breaking Bad"));
pruefe("Artikel stoeren nicht", punkte("office", "The Office") === 1);

// --- Antworten ------------------------------------------------------------------------------
pruefe("Antwort Deutsch mit Werten", befehle.antwort("folge", "de", { staffel: 2, folge: 5 }) === "Staffel 2, Folge 5");
pruefe("Antwort Englisch", befehle.antwort("naechste", "en") === "Next episode");
pruefe("Antwort Franzoesisch", befehle.antwort("oeffne", "fr", { titel: "Lupin" }) === "J'ouvre « Lupin »");
pruefe("Unbekannte Sprache faellt auf Deutsch zurueck", befehle.antwort("pause", "xx") === "Pausiert");
const schluessel = Object.keys(befehle.TEXTE.de);
for (const sprache of befehle.SPRACHEN) {
  const fehlend = schluessel.filter((name) => !befehle.TEXTE[sprache][name]);
  pruefe(`Alle Antworten gibt es auf ${sprache}`, fehlend.length === 0, fehlend.join(", "));
}

console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
process.exit(pruefungen.every(Boolean) ? 0 : 1);
