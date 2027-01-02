"use strict";

// "Hey ELFIX" mit Verstand: einfache Befehle direkt, alles andere ueber die
// lokale KI - und die KI handelt nur ueber Werkzeuge, die es in ELFIX gibt.
//
// Drei Wege fuer einen Satz:
//   1. Direkt   - "Pause", "Naechste Folge", "Staffel 2 Folge 5": die Regeln
//                 aus shared/sprachbefehle.js verstehen das sicher und sofort,
//                 ohne KI (src/sprachassistent.js fuehrt aus).
//   2. KI       - mehrere Anweisungen, Bezuege ("den anderen", "diesmal"),
//                 Korrekturen, Fragen, Umgangssprache. Das Modell bekommt den
//                 Zustand der App und das Gespraech und gibt einen Plan aus
//                 Werkzeugaufrufen zurueck. llama-server erzwingt dabei ein
//                 JSON-Schema: das Modell kann keinen Aufruf erfinden, der nicht
//                 in WERKZEUGE steht. Jeder Schritt wird hier trotzdem noch
//                 einmal geprueft (schrittPruefen) - die Grammatik ist der
//                 erste Zaun, nicht der einzige.
//   3. Rueckfall - KI aus, nicht geladen oder zu langsam: wieder Weg 1, so
//                 wie "Hey Elfix" vorher war.
//
// Auskuenfte (Verlauf, was laeuft, Empfehlungen, Ruckeln) formuliert nicht
// das Modell, sondern dieses Modul aus echten Daten. Ein 4B-Modell erfindet
// sonst Folgentitel und Termine; hier kann es das nicht, weil sein Text an
// diesen Stellen gar nicht gezeigt wird.
const befehle = require("../shared/sprachbefehle");
const klassisch = require("./sprachassistent");
const folgenadresse = require("../shared/folgenadresse");
const titelklang = require("../shared/titelklang");
const { raumName } = require("../shared/raumname");
const youtubeSteuern = require("./youtube-steuern");
const katalog = require("./ki-einstellungen");

// Ein Gespraech endet nach zehn Minuten Ruhe - danach ist "die Serie" nicht
// mehr die von vorhin.
const GESPRAECH_MS = 10 * 60000;
const ZUEGE = 6;
const BESTAETIGUNG_MS = 25000;
// Acht: "Starte Bleach auf Deutsch, AnimeJaNai an, Lautstaerke 30, Vollbild
// und auf die Watchlist" sind schon sechs.
const MAX_SCHRITTE = 8;

// --- Werkzeuge -------------------------------------------------------------------
const T = {
  text: (max = 80) => ({ type: "string", maxLength: max }),
  zahl: (min, max) => ({ type: "integer", minimum: min, maximum: max }),
  ja: { type: "boolean" },
  wahl: (...werte) => ({ type: "string", enum: werte })
};

const NAVIGATION = ["start", "watchlist", "mediathek", "weiterschauen", "kalender", "verlauf", "rueckblick",
  "watchparty", "suche", "einstellungen", "einstellungen_assistent", "einstellungen_upscaling", "einstellungen_ton"];
const VERFAHREN = ["auto", "animejanai", "realesrgan", "anime4k", "fsr1", "rtx"];

// Aktionen der App, die Hey ELFIX ueber deren vorhandene Handler ausloest
// (main.js: assistentAktion -> ipcMain.intern). bestaetigen: loeschend oder
// nicht rueckgaengig zu machen - erst nach einem "ja".
const AKTIONEN = [
  { id: "als_gesehen_markieren", text: "Titel als fertig geschaut abhaken", titel: true },
  { id: "nochmal_schauen", text: "Titel von vorn noch einmal schauen", titel: true },
  { id: "aus_weiterschauen_entfernen", text: "Titel aus Weiterschauen nehmen (Fortschritt zurück auf Anfang)", titel: true, bestaetigen: true },
  { id: "aus_mediathek_loeschen", text: "Titel aus der Mediathek löschen", titel: true, bestaetigen: true },
  { id: "verlauf_loeschen", text: "den ganzen Wiedergabeverlauf löschen", bestaetigen: true },
  { id: "cache_leeren", text: "Browser-Cache leeren (Anmeldungen bleiben)", bestaetigen: true },
  { id: "filterlisten_aktualisieren", text: "Werbeblocker-Filterlisten aktualisieren" },
  { id: "geraete_abgleichen", text: "Geräteabgleich jetzt ausführen" },
  { id: "nach_updates_suchen", text: "nach ELFIX-Updates suchen" },
  { id: "hilfe_oeffnen", text: "Hilfe & Support öffnen" },
  { id: "datenordner_oeffnen", text: "den ELFIX-Datenordner öffnen" },
  { id: "sicherung_exportieren", text: "eine Sicherung der Daten speichern" }
];

const WERKZEUGE = {
  wiedergabe: { text: "Wiedergabe: pause, abspielen, stumm (umschalten), vollbild",
    param: { aktion: T.wahl("pause", "abspielen", "stumm", "vollbild") }, pflicht: ["aktion"] },
  lautstaerke: { text: "Lautstaerke lauter/leiser oder setzen (wert 0-100)",
    param: { aktion: T.wahl("lauter", "leiser", "setzen"), wert: T.zahl(0, 100) }, pflicht: ["aktion"] },
  spulen: { text: "vor- oder zurueckspulen um sekunden",
    param: { richtung: T.wahl("vor", "zurueck"), sekunden: T.zahl(1, 3600) }, pflicht: ["richtung"] },
  springen: { text: "an eine Stelle der laufenden Folge (sekunden ab Beginn)",
    param: { sekunden: T.zahl(0, 36000) }, pflicht: ["sekunden"] },
  intro: { text: "Intro/Opening/Rueckblick ueberspringen (auch wenn es erst noch kommt)", param: {}, pflicht: [] },
  folge: { text: "Folge wechseln: relativ (1 = naechste, -1 = vorherige, 2 = zwei weiter) ODER staffel/folge; titel nur fuer eine andere Serie als die laufende",
    param: { relativ: T.zahl(-20, 20), staffel: T.zahl(0, 60), folge: T.zahl(1, 3000), titel: T.text() }, pflicht: [] },
  oeffnen: { text: "Serie, Film oder Anime oeffnen (Watchlist zuerst, dort wird weitergeschaut)",
    param: { titel: T.text() }, pflicht: ["titel"] },
  weiterschauen: { text: "weiterschauen wo man aufgehoert hat; optional titel oder wann (heute/gestern)",
    param: { titel: T.text(), wann: T.wahl("egal", "heute", "gestern") }, pflicht: [] },
  auswahl: { text: "einen der zuletzt genannten Treffer/Vorschlaege nehmen (nummer)",
    param: { nummer: T.zahl(1, 10) }, pflicht: ["nummer"] },
  suchen: { text: "Suche ueber alle Anbieter zeigen", param: { text: T.text() }, pflicht: ["text"] },
  fassung: { text: "Sprachfassung der Folge: ton deutsch/englisch/japanisch, untertitel keine/deutsch/englisch",
    param: { ton: T.wahl("deutsch", "englisch", "japanisch"), untertitel: T.wahl("keine", "deutsch", "englisch") }, pflicht: ["ton"] },
  untertitel: { text: "Untertitelspur im Player an oder aus",
    param: { an: T.ja, sprache: T.wahl("egal", "deutsch", "englisch") }, pflicht: ["an"] },
  hoster: { text: "anderen Hoster/Stream fuer dieselbe Folge (name, z.B. VOE, Vidmoly)",
    param: { name: T.text(30) }, pflicht: ["name"] },
  tempo: { text: "Abspielgeschwindigkeit", param: { faktor: T.wahl("0.5", "0.75", "1", "1.25", "1.5", "2") }, pflicht: ["faktor"] },
  upscaling: { text: "Upscaling an/aus, verfahren, aufloesung",
    param: { an: T.ja, verfahren: T.wahl(...VERFAHREN), aufloesung: T.wahl("auto", "1440", "2160") }, pflicht: [] },
  bild: { text: "Bild schaerfer oder weicher (ueber das Upscaling)", param: { richtung: T.wahl("schaerfer", "weicher") }, pflicht: ["richtung"] },
  watchlist: { text: "auf die Watchlist setzen oder entfernen (ohne titel: was laeuft)",
    param: { aktion: T.wahl("hinzufuegen", "entfernen"), titel: T.text() }, pflicht: ["aktion"] },
  verlauf: { text: "AUSKUNFT: was zuletzt geschaut wurde", param: { anzahl: T.zahl(1, 8) }, pflicht: [], auskunft: true },
  was_laeuft: { text: "AUSKUNFT: was gerade laeuft (Folge, Fassung, Hoster, Upscaling)", param: {}, pflicht: [], auskunft: true },
  empfehlungen: { text: "AUSKUNFT: Vorschläge/Empfehlungen (dreht den Vorschlags-Automaten), optional aehnlich_wie einem Titel, art anime/serie/film",
    param: { aehnlich_wie: T.text(), art: T.wahl("egal", "anime", "serie", "film") }, pflicht: [], auskunft: true },
  titel_info: { text: "AUSKUNFT: worum geht es in einem Titel, ist er gut, Genres, Bewertung - aus echten Daten (nie aus dem Kopf)",
    param: { titel: T.text() }, pflicht: ["titel"], auskunft: true },
  aktion: { text: "eine ELFIX-Aktion ausführen (titel nur bei Mediathek-Aktionen; ohne titel: was läuft/offen ist)",
    param: { name: T.wahl(...AKTIONEN.map((a) => a.id)), titel: T.text() }, pflicht: ["name"] },
  watchparty: { text: "Watchparty: teilen (was läuft/offen ist in einen Raum stellen = Watchparty starten), beitreten (Titel im Raum öffnen), verlassen, status (Räume, wer ist online, was läuft dort)",
    param: { aktion: T.wahl("teilen", "beitreten", "verlassen", "status"), raum: T.text(40), titel: T.text() }, pflicht: ["aktion"] },
  qualitaet: { text: "Bildqualität im Player: stufe wie 1080p, 720p, beste, niedrigste oder automatisch", param: { stufe: T.text(20) }, pflicht: ["stufe"] },
  youtube_video: { text: "auf der offenen YouTube-Seite ein Video öffnen: nummer (1 = erstes der Liste) oder titel",
    param: { nummer: T.zahl(1, 30), titel: T.text(100) }, pflicht: [] },
  youtube_kanal: { text: "einen YouTube-Kanal öffnen: name (ohne name: der Kanal des laufenden Videos); neuestes = dessen neuestes Video abspielen; bereich = Reiter des Kanals",
    param: { name: T.text(60), neuestes: T.ja, bereich: T.wahl(...youtubeSteuern.BEREICHE) }, pflicht: [] },
  youtube: { text: "YouTube bedienen: nächstes Video, zurück, Abos, Verlauf, später ansehen, gelikte Videos, Playlists, Shorts, scrollen",
    param: { aktion: T.wahl(...youtubeSteuern.AKTIONEN) }, pflicht: ["aktion"] },
  nochmal_drehen: { text: "die Vorschläge neu würfeln (nochmal, reroll, andere Vorschläge), solange der Vorschlags-Automat offen ist", param: {}, pflicht: [] },
  diagnose: { text: "AUSKUNFT: warum es ruckelt, haengt oder laedt; Leistung und Fehler", param: {}, pflicht: [], auskunft: true },
  navigieren: { text: "Ansicht der App oeffnen (start = ELFIX-Startseite)", param: { ziel: T.wahl(...NAVIGATION) }, pflicht: ["ziel"] },
  anbieter: { text: "Anbieter/Webseite in ELFIX oeffnen (YouTube, Aniworld, S.to, Filmo, Google ...); startseite = dessen Startseite; suche = dort nach etwas suchen",
    param: { name: T.text(40), startseite: T.ja, suche: T.text(100) }, pflicht: ["name"] },
  einstellung: { text: "eine ELFIX-Einstellung ändern: name aus der Liste 'Einstellungen'; Schalter mit an, sonst wert (siehe Werte in Klammern)",
    param: { name: T.wahl(...katalog.IDS), an: T.ja, wert: T.text(40) }, pflicht: ["name"] },
  nach_folge_aufhoeren: { text: "nach dieser Folge aufhoeren (keine naechste Folge starten)", param: { an: T.ja }, pflicht: ["an"] },
  player_schliessen: { text: "den Player schliessen / Wiedergabe beenden", param: {}, pflicht: [] },
  vorliebe: { text: "eine dauerhafte Vorliebe des Nutzers merken oder vergessen",
    param: { aktion: T.wahl("merken", "vergessen"), text: T.text(120) }, pflicht: ["aktion", "text"] }
};

function schrittSchema() {
  return {
    // Einstellungen in zwei Formen: Schalter brauchen "an", alles andere einen
    // "wert" - sonst schrieb das Modell farbschema(an=true).
    anyOf: Object.entries(WERKZEUGE).flatMap(([name, werkzeug]) => (name === "einstellung" ? [
      { param: { name: T.wahl(...katalog.KATALOG.filter((e) => e.typ === "schalter").map((e) => e.id)), an: T.ja }, pflicht: ["name", "an"] },
      { param: { name: T.wahl(...katalog.KATALOG.filter((e) => e.typ !== "schalter").map((e) => e.id)), wert: T.text(40) }, pflicht: ["name", "wert"] }
    ] : [werkzeug]).map((form) => ({
      type: "object",
      properties: { tool: { const: name }, ...form.param },
      required: ["tool", ...form.pflicht],
      additionalProperties: false
    })))
  };
}

const ANTWORT_SCHEMA = {
  type: "object",
  properties: {
    sprache: T.wahl("de", "en", "fr", "es", "it"),
    schritte: { type: "array", items: schrittSchema(), maxItems: MAX_SCHRITTE },
    antwort: T.text(320),
    frage: T.text(160)
  },
  required: ["sprache", "schritte", "antwort", "frage"],
  additionalProperties: false
};

/** Ein Schritt gegen die Werkzeugliste. Liefert den sauberen Schritt oder null. */
function schrittPruefen(schritt) {
  if (!schritt || typeof schritt !== "object" || Array.isArray(schritt)) return null;
  const werkzeug = WERKZEUGE[schritt.tool];
  if (!werkzeug) return null;
  const sauber = { tool: schritt.tool };
  for (const [name, wert] of Object.entries(schritt)) {
    if (name === "tool") continue;
    const regel = werkzeug.param[name];
    if (!regel) return null;
    if (regel.type === "boolean") {
      if (typeof wert !== "boolean") return null;
    } else if (regel.type === "integer") {
      if (!Number.isInteger(wert) || wert < regel.minimum || wert > regel.maximum) return null;
    } else if (regel.enum) {
      if (!regel.enum.includes(wert)) return null;
    } else if (regel.type === "string") {
      if (typeof wert !== "string" || wert.length > regel.maxLength) return null;
      const getrimmt = wert.trim();
      if (!getrimmt) continue;
      sauber[name] = getrimmt;
      continue;
    }
    sauber[name] = wert;
  }
  for (const name of werkzeug.pflicht) if (sauber[name] === undefined) return null;
  return sauber;
}

/** Den Plan des Modells pruefen. Liefert { sprache, schritte, antwort, frage, verworfen }. */
function planPruefen(daten) {
  const plan = { sprache: "de", schritte: [], antwort: "", frage: "", verworfen: 0 };
  if (!daten || typeof daten !== "object") return { ...plan, verworfen: 1 };
  if (befehle.SPRACHEN.includes(daten.sprache)) plan.sprache = daten.sprache;
  for (const schritt of Array.isArray(daten.schritte) ? daten.schritte.slice(0, MAX_SCHRITTE) : []) {
    const sauber = schrittPruefen(schritt);
    if (sauber) plan.schritte.push(sauber);
    else plan.verworfen += 1;
  }
  if (typeof daten.antwort === "string") plan.antwort = daten.antwort.trim().slice(0, 320);
  if (typeof daten.frage === "string") plan.frage = daten.frage.trim().slice(0, 160);
  if (plan.frage) plan.schritte = [];
  return plan;
}

// --- Anbieter (Webseiten) im Satz ------------------------------------------------
/**
 * Gesprochene Formen der mitgelieferten Anbieter. Gemessen am 15.12.2026: das
 * Modell machte aus "oeffne youtube" die Ansicht Suche, aus "Jutjub oeffnen"
 * eine Titelsuche nach "Jutjub" und aus "google oeffnen" "Das kann ELFIX
 * nicht" (0 von 13 YouTube-Saetzen richtig). Schluessel ist der flache Name
 * oder der Host des Anbieters.
 */
const ANBIETER_KLANG = {
  youtube: ["youtube", "you tube", "u tube", "utube", "ju tube", "jutube", "jutjub", "jutjup", "jutub", "jutup", "juhtub", "youtub", "yt"],
  aniworld: ["aniworld", "ani world", "anime world", "aniwelt", "ani welt", "anni world", "any world", "aniworlds"],
  sto: ["s to", "es to", "s punkt to", "es punkt to", "serienstream", "serien stream", "ess to", "sto"],
  filmo: ["filmo", "film o", "filmmo", "filmo to"],
  google: ["google", "gugel", "gugl", "googel", "gogel"]
};
const anbieterFlach = (wert) => befehle.flach(wert).replace(/[^a-z0-9]/g, "");
function anbieterHost(url) {
  try { return new URL(String(url || "")).hostname.replace(/^www\./, "").split(".").slice(-2, -1)[0] || ""; } catch { return ""; }
}
function anbieterFormen(anbieter) {
  const formen = new Set();
  const name = befehle.flach(anbieter?.name || "").trim();
  if (name) { formen.add(name); formen.add(anbieterFlach(name)); }
  const host = anbieterHost(anbieter?.url);
  if (host && !/^\d+$/.test(host)) formen.add(host);
  for (const schluessel of [anbieterFlach(name), host]) for (const form of ANBIETER_KLANG[schluessel] || []) formen.add(form);
  return [...formen].filter((form) => form && form.length >= 2);
}

/**
 * Welcher Anbieter im Satz genannt ist, mit Startseite und Suchbegriff.
 * -> { anbieter, startseite, suche } oder null.
 */
function anbieterFinden(satz, liste) {
  const flach = ` ${befehle.flach(satz)} `;
  let bester = null;
  for (const anbieter of Array.isArray(liste) ? liste : []) {
    for (const form of anbieterFormen(anbieter)) {
      const muster = new RegExp(`(?:^|\\s)${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}(?=\\s|$)`);
      const treffer = muster.exec(flach);
      if (treffer && (!bester || form.length > bester.form.length)) bester = { anbieter, form, stelle: treffer.index, laenge: treffer[0].length };
    }
  }
  if (!bester) return null;
  const rest = (flach.slice(0, bester.stelle) + " " + flach.slice(bester.stelle + bester.laenge)).replace(/\s+/g, " ").trim();
  const startseite = /\b(?:startseite|start seite|hauptseite|home ?page|homepage|home|startbildschirm|anfang)\b/.test(rest);
  let suche = "";
  if (/\b(?:such\w*|search|find\w*)\b/.test(rest)) {
    suche = rest
      .replace(/\b(?:hey|elfix|bitte|mal|mir|doch|kannst|du|ich|will|mochte|moechte|auf|bei|in|nach|im|den|die|das|dem|der|ein|eine|einen|such\w*|search|find\w*|for|on|at|und|zeig\w*|was|etwas|videos?|offne\w*|oeffne\w*|open|geh\w*|mach\w*)\b/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  return { anbieter: bester.anbieter, startseite, suche };
}

// Will der Satz den Ton an oder aus, und ist er das schon? -> "an"/"aus"/"".
function stummSchon(satz, lage) {
  if (!lage || typeof lage.stumm !== "boolean") return "";
  const flach = befehle.flach(satz);
  const an = /\b(?:ton (?:wieder )?(?:an|ein|zuruck|zurueck)|unmute\w*|entstumm\w*|sound (?:on|an)|laut machen)\b/.test(flach);
  const aus = /\b(?:ton (?:aus|weg|ab)|kein ton|mute|muten|stumm|sound (?:off|aus)|ruhe)\b/.test(flach) && !an;
  if (an && !lage.stumm) return "an";
  if (aus && lage.stumm) return "aus";
  return "";
}

// Schritte, die einen laufenden Player brauchen.
const BRAUCHT_PLAYER = new Set(["wiedergabe", "untertitel", "tempo", "spulen", "springen", "hoster", "bild", "lautstaerke", "qualitaet"]);

// Wie eine Ansicht in der Bestaetigung heisst.
const ANSICHT_NAME = {
  de: { start: "die Startseite", watchlist: "die Watchlist", mediathek: "die Mediathek", weiterschauen: "Weiterschauen",
    kalender: "den Kalender", verlauf: "den Verlauf", rueckblick: "den Rückblick", watchparty: "die Watchparty", suche: "die Suche",
    einstellungen: "die Einstellungen", einstellungen_assistent: "die Einstellungen von Hey ELFIX",
    einstellungen_upscaling: "die Bild-Einstellungen", einstellungen_ton: "die Ton-Einstellungen" },
  en: { start: "the home page", watchlist: "the watchlist", mediathek: "the library", weiterschauen: "Continue watching",
    kalender: "the calendar", verlauf: "the history", rueckblick: "your recap", watchparty: "the watch party", suche: "search",
    einstellungen: "the settings", einstellungen_assistent: "the Hey ELFIX settings",
    einstellungen_upscaling: "the picture settings", einstellungen_ton: "the sound settings" }
};
// Eine Ansicht nur, wenn der Satz sie nennt: aus "oef." machte das Modell
// die Startseite (15.12.2026).
const BELEG_ANSICHT = {
  start: /start|home|haupt|anfang|zuruck|zurueck|ubersicht|uebersicht|elfix/,
  watchlist: /watch ?l|merkliste|favorit|vorgemerkt|liste|list/,
  mediathek: /mediathek|bibliothek|library|sammlung/,
  weiterschauen: /weiter|fortsetz|continue/,
  kalender: /kalender|calendar|neu|woche|termin|erschein/,
  verlauf: /verlauf|history|zuletzt|geschaut|gesehen/,
  rueckblick: /ruckblick|rueckblick|wrapped|jahr|recap/,
  watchparty: /watch ?part|party|raum|gemeinsam/,
  suche: /such|search|find/,
  einstellungen: /einstell|setting|option|konfig/,
  einstellungen_assistent: /einstell|setting/,
  einstellungen_upscaling: /einstell|setting|upscal|bild|hochrechn/,
  einstellungen_ton: /einstell|setting|ton|audio|sound/
};

const FUELLLAUT = /^(?:(?:h+m+|m+h+m*|a+h+m*|o+h+|e+h+m*|aeh+m*|aha|ach|na|tja|puh|ja|jo|nein|ne|okay|ok|so)\s*)+$/;
const WEITER_ALLEIN = /^(?:hey |elfix |bitte )*(?:(?:spiel|mach|geh|schau)\w* )?weiter(?: bitte| jetzt| gehts| geht s)?$/;
const KORREKTUR = /\b(?:nein|na|naa|doch|ich meinte|meinte|eigentlich|stattdessen|nicht so|falsch)\b/;

// Freie Antworten, die etwas behaupten, was aus Daten kommen muss.
const TITEL_FRAGE = /\b(?:worum geht|um was geht|was ist|wer ist|lohnt sich|ist \S+(?: \S+){0,4} gut|kennst du|erzahl\w* .*(?:uber|ueber|von)|handlung|what is|what s|tell me about|is \S+(?: \S+){0,4} (?:good|worth))\b/;
const BESCHREIBUNG = /\b(?:ist ein|ist eine|handelt von|geht es um|es geht um|folgt dem|folgt der|is a|is an|is about|follows)\b/;
const EMPFEHLUNG_ANTWORT = /\b(?:ich empfehle|empfehle dir|meine empfehlung|wie war\w* es mit|probier\w* (?:mal|doch)|schau dir .* an|konnte dir gefallen|koennte dir gefallen|i recommend|how about|you might like)\b/;
// "Starten", "abspielen", "los" ohne weiteres Wort.
const STARTEN_ALLEIN = /^(?:hey |elfix |bitte )*(?:start\w*|abspielen|play|los|leg los|spiel\w*(?: ab)?)(?: bitte| mal| jetzt)?$/;

// Vorschlags-Automat ohne KI.
const VORSCHLAG = /\b(?:schlag\w* .*vor|vorschl\w*|empfiehl\w*|empfehl\w*|was soll ich (?:heute |jetzt )?schauen|slot ?maschine|slotmachine|automat\w*|suggest\w*|recommend\w*)\b/;
const MAG_NICHT = /\b(?:gefall\w* .*nicht|mag ich .*nicht|nix dabei|nichts dabei|langweilig|kenn\w* ich (?:alle|schon)|hab\w* ich schon)\b/;
const NOCHMAL = /^(?:hey |elfix )*(?:nochmal|noch mal|noch einmal|reroll|re roll|dreh\w*(?: nochmal)?|neu|was anderes|andere|wurfel\w*|again|spin)\b/;

// Ansichten, die man "oeffnet" oder "zeigt" - kein Auskunftswunsch. Gemessen:
// "oeffne den verlauf" und "zeig mir meinen rueckblick" wurden zur Auskunft
// "Du hast noch nichts angeschaut".
const ANSICHT_WORTE = [
  ["rueckblick", /\b(?:ruckblick|rueckblick|jahresruckblick|wrapped)\b/],
  ["kalender", /\b(?:kalender|calendar)\b/],
  ["verlauf", /\b(?:verlauf|history)\b/],
  ["watchlist", /\b(?:watchlist|watch list|merkliste|favoriten)\b/],
  ["mediathek", /\b(?:mediathek|bibliothek|library)\b/],
  ["watchparty", /\b(?:watchparty|watch party)\b/]
];
const ANSICHT_VERB = /\b(?:offne\w*|oeffne\w*|zeig\w*|geh\w*|gemma|wechsel\w*|open|show|go)\b|\bmach\w* .*\bauf\b/;
function ansichtImSatz(satz) {
  const flach = befehle.flach(satz);
  if (!ANSICHT_VERB.test(flach) || /\?|\bwas\b|\bwelche\w*\b|\bwann\b|\bwhat\b/.test(String(satz).toLowerCase())) return "";
  const treffer = ANSICHT_WORTE.filter(([, muster]) => muster.test(flach));
  return treffer.length === 1 ? treffer[0][0] : "";
}

/**
 * Schritte, die der Satz nicht hergibt, fallen weg. Gemessen am 15.12.2026
 * (Ende-zu-Ende, echtes Modell): bei "kannst du Death Note starten" haengte
 * das Modell "Fassung Deutsch" an, bei "kannst du Attack on Titan starten" ein
 * zweites Oeffnen. Fassung, Untertitel, Tempo und Hoster gibt es deshalb nur,
 * wenn im Satz davon die Rede ist, und hoechstens einen Titel je Befehl.
 */
const BELEG = {
  // "Ton" allein nicht: "mach den Ton aus" ist Stummschalten (gemessen: das
  // Modell plante dafuer "Fassung Deutsch").
  fassung: /deutsch|englisch|japanisch|german|english|japanese|untertitel|subtitle|\bsubs?\b|\bdub|omu|original|synchro|tonspur|sprache|language|fassung|version/,
  untertitel: /untertitel|subtitle|\but\b|\bsubs?\b|caption/,
  tempo: /tempo|geschwindigkeit|schneller|langsamer|speed|faster|slower|fach\b|eineinhalb|doppelt|halbe|normal/,
  hoster: /hoster|quelle|stream|server|anbieter|source|host|voe|vidmoly|dood|filemoon|streamtape|vidoza|byse|wechsel|switch|andere/,
  nochmal_drehen: /gefall|dabei|langweil|kenn|nochmal|noch mal|reroll|re roll|neu|andere|anderes|dreh|wurfel|wuerfel|again|other|spin|weiter/,
  watchparty: /watch ?party|party|raum|zusammen|gemeinsam|anderen|freunde|online|room|together|friends|teil|beitret|verlass/,
  qualitaet: /qualitat|qualitaet|aufloesung|auflosung|\d{3,4}\s*p|hd|bild|schaerfe|scharfe|quality|resolution|beste|niedrig|automatisch/,
  // "Ach mal, zaehle ich es auf" setzte Bleach auf die Watchlist (30.12.2026).
  watchlist: /list|merk|speicher|spater|spaeter|hinzu|vormerk|favorit|mediathek|drauf|dazu|setz|pack|leg|schreib|nimm|runter|raus|weg|losch|loesch|entfern|streich|save|later|add|remov|delet|put|take/,
  youtube_video: /video|clip|nummer|erste|zweite|dritte|vierte|funfte|fuenfte|letzte|youtube|number|first|second|third/
};
// Dasselbe je Wiedergabe-Aktion: "mach den Ton wieder an" ist kein
// Abspielen (gemessen mit echter Stimme: das Modell haengte es an).
const BELEG_WIEDERGABE = {
  abspielen: /weiter|spiel|play|abspiel|fortsetz|fortfahr|los|resume|start|unpause/,
  pause: /pause|hause|pausier|anhalt|stopp?|halt|warte|wart/,
  vollbild: /vollbild|full|gross|bildschirm|screen/,
  stumm: /mute|mut|stumm|ton|ruhe|sound|laut|leise|audio/
};
const TITELSCHRITT = (schritt) => schritt.tool === "oeffnen" || (schritt.titel && (schritt.tool === "weiterschauen" || schritt.tool === "folge"));

function planBelegen(schritte, satz) {
  const flach = befehle.flach(satz);
  let titelSchon = false;
  // Schleifen des Modells: denselben Schritt gibt es nur einmal.
  const schon = new Set();
  return schritte.filter((schritt) => {
    const kennung = JSON.stringify(schritt);
    if (schon.has(kennung)) return false;
    schon.add(kennung);
    if (BELEG[schritt.tool] && !BELEG[schritt.tool].test(flach)) return false;
    if (schritt.tool === "einstellung" && !katalog.belegt(schritt, satz)) return false;
    if (schritt.tool === "wiedergabe" && BELEG_WIEDERGABE[schritt.aktion] && !BELEG_WIEDERGABE[schritt.aktion].test(flach)) return false;
    if (schritt.tool === "navigieren" && BELEG_ANSICHT[schritt.ziel] && !BELEG_ANSICHT[schritt.ziel].test(flach)) return false;
    // "Starten." wurde "naechste Folge" (15.12.2026): ein relativer Wechsel
    // nur, wenn der Satz von Folgen, weiter oder zurueck spricht.
    if (schritt.tool === "folge" && schritt.relativ !== undefined && !schritt.titel && schritt.staffel === undefined && schritt.folge === undefined
      && !/nachst|naechst|next|weiter|vorherig|vorig|zuruck|zurueck|folge|episode|skip|ubersp|uebersp|nochmal|davor|danach|previous|back|forward|volge/.test(flach)) return false;
    if (TITELSCHRITT(schritt)) {
      if (titelSchon) return false;
      titelSchon = true;
    }
    return true;
  });
}

/**
 * Zahlen aus dem Satz schlagen die des Modells. Gemessen (E2E, 22.12.2026):
 * "Lautstaerke auf 60" wurde "leiser, 30", "zurueck auf Minute drei" wurde
 * "180 Sekunden zurueck".
 */
function werteAusSatz(schritte, satz) {
  const flach = befehle.flach(satz);
  const zahl = (text) => { const z = befehle.ersteZahl(text, "de"); return typeof z === "number" ? z : z?.wert ?? null; };
  const laut = /\b(?:lautst\w*|ton|volume)\b[^0-9]*?\b(?:auf|to|at)\s+(.+)/.exec(flach);
  const prozent = laut ? zahl(laut[1]) : null;
  const minute = /\b(?:auf|zu|zur|bei|ab|to)\s+(?:die\s+)?minute\s+(.+)/.exec(flach);
  const min = minute ? zahl(minute[1]) : null;
  const vor = /\b(?:vor|vorwarts|weiter|forward|ahead)\b/.test(flach);
  const zurueck = /\b(?:zuruck|ruckwarts|back|rewind)\b/.test(flach);
  // "leise, so 15 Prozent" - die Zahl zaehlt, nicht "leiser".
  const mitProzent = /(\S+)\s*(?:prozent|percent|%)/.exec(flach);
  const nurProzent = mitProzent && !schritte.some((x) => x.tool === "einstellung") ? zahl(mitProzent[1]) : null;
  // "... und dreh auf 25 Prozent": eine Prozentzahl, die kein Schritt aufnimmt,
  // ist die Lautstaerke.
  const nackt = /\bauf\s+(\S+)\s*(?:prozent|%)/.exec(flach);
  const nurZahl = nackt ? zahl(nackt[1]) : null;
  // Ein Schalter nimmt keine Prozentzahl: "mach auf 40 Prozent" wurde zu
  // "Lautstaerke angleichen: aus" und "Film leiser beim Reden: an".
  if (nurZahl !== null) schritte = schritte.filter((x) => !(x.tool === "einstellung" && /^lautstaerke_/.test(x.name) && x.wert === undefined));
  if (nurZahl !== null && nurZahl <= 100 && !schritte.some((x) => x.tool === "lautstaerke" || x.tool === "einstellung")) {
    schritte = [...schritte, { tool: "lautstaerke", aktion: "setzen", wert: nurZahl }];
  }
  return schritte.map((schritt) => {
    if (schritt.tool === "einstellung") return katalog.ausSatz(schritt, satz);
    // "zwei Minuten vor" ist vor - auch wenn das Modell "zurueck" schreibt.
    if (schritt.tool === "spulen" && vor !== zurueck) schritt = { ...schritt, richtung: vor ? "vor" : "zurueck" };
    if (schritt.tool === "lautstaerke" && nurProzent !== null && nurProzent <= 100) return { tool: "lautstaerke", aktion: "setzen", wert: nurProzent };
    if (schritt.tool === "lautstaerke" && prozent !== null && prozent >= 0 && prozent <= 100) return { tool: "lautstaerke", aktion: "setzen", wert: prozent };
    if ((schritt.tool === "spulen" || schritt.tool === "springen") && min !== null && min >= 0 && min < 600) return { tool: "springen", sekunden: min * 60 };
    return schritt;
  });
}

// Schritte, die etwas dauerhaft aendern: nur mit einem Wort dafuer im Satz,
// wenn derselbe Schritt schon im Gespraech vorkam. Auf "ja mach" ohne offene
// Frage spielte das Modell sonst den ganzen Verlauf noch einmal ab.
const LOESCH = /losch|schmeiss|wirf|werf|hau .*raus|aus der|entfern|raus|weg|leer|delete|remove|clear|nimm/;
const BELEG_AKTION = {
  als_gesehen_markieren: /gesehen|fertig|geschaut|abhak|abgehak|durch|watched|finished/,
  nochmal_schauen: /nochmal|noch mal|von vorn|erneut|wieder|again|rewatch|neu/,
  aus_weiterschauen_entfernen: LOESCH, aus_mediathek_loeschen: LOESCH, verlauf_loeschen: LOESCH,
  cache_leeren: /cache|zwischenspeicher/, filterlisten_aktualisieren: /filter/, geraete_abgleichen: /gerat|abgleich|gleich|sync|device/,
  nach_updates_suchen: /update|aktuell|aktualis|version/, hilfe_oeffnen: /hilfe|support|help|problem/,
  datenordner_oeffnen: /ordner|folder|datei/, sicherung_exportieren: /sicher|backup/
};
const FRAGE_VORN = /^(?:was|wer|wie|wann|wo|warum|wieso|worum|welche\w*|lohnt|kennst|what|who|why|how|when|which|is)\b/;
// Faellt der Plan der KI ganz weg, aber der Satz nennt eindeutig eine Aktion.
const AKTION_KLAR = [["nach_updates_suchen", /\b(?:updates?|neue\w* version)\b/], ["cache_leeren", /\bcache\b.*\b(?:leer|losch)|(?:leer|losch)\w* .*\bcache\b/],
  ["filterlisten_aktualisieren", /\bfilterlisten?\b/], ["datenordner_oeffnen", /\bdatenordner\b/], ["sicherung_exportieren", /\b(?:sicherung|backup)\b/]];
function aktionImSatz(satz) {
  const flach = befehle.flach(satz);
  if (FRAGE_VORN.test(flach)) return null;
  const treffer = AKTION_KLAR.filter(([, muster]) => muster.test(flach));
  return treffer.length === 1 ? { tool: "aktion", name: treffer[0][0] } : null;
}
/**
 * Wuensche, die woertlich im Satz stehen, das Modell aber mit einem aehnlichen
 * Werkzeug verwechselt. Nur der verwechselte Schritt wird ersetzt, der Rest
 * eines kombinierten Satzes bleibt. Gemessen (E2E, 22.12.2026):
 *   "nimm X aus weiterschauen raus"   -> von der WATCHLIST entfernt
 *   "merk dir, dass ich ... mag"      -> Einstellung "Sprache je Serie merken"
 *   "nach der folge ist schluss"      -> Schlafmodus
 *   "X nochmal von vorne schauen"     -> vorherige Folge
 */
const WUNSCH_IM_SATZ = [
  { muster: /\b(?:aus|von|from)\b(?: \S+)? (?:weiterschauen|weiter schauen|weitersehen|continue watching)\b/, titel: true, braucht: LOESCH,
    schritt: (titel) => ({ tool: "aktion", name: "aus_weiterschauen_entfernen", titel }),
    statt: (x) => x.tool === "weiterschauen" || (x.tool === "watchlist" && x.aktion === "entfernen") || (x.tool === "aktion" && /entfernen|loeschen/.test(x.name)) },
  { muster: /\b(?:nochmal|noch mal|noch einmal|wieder|again)\b.*\b(?:von vorn\w*|von anfang|from the (?:start|beginning))\b|\b(?:von vorn\w*|von anfang)\b.*\b(?:nochmal|noch mal|noch einmal)\b/, titel: true, ausser: /\b(?:folge|episode|staffel|season)\b/,
    schritt: (titel) => ({ tool: "aktion", name: "nochmal_schauen", titel }),
    statt: (x, flach) => ["folge", "oeffnen", "weiterschauen", "springen", "spulen", "nochmal_drehen"].includes(x.tool) || (x.tool === "aktion" && x.name === "nochmal_schauen")
      || (x.tool === "fassung" && !/deutsch|englisch|japanisch|german|english|japanese|untertitel|sub|dub/.test(flach)) },
  // "die Folge nochmal von vorne" meint die laufende, nicht die vorherige.
  { muster: /\b(?:folge|episode)\b.*\b(?:von vorn\w*|von anfang|from the (?:start|beginning))\b/, ausser: /\b(?:folge|episode|staffel) \d|\b(?:erste|naechste|nachste|vorherige|letzte)\w*\b/,
    schritt: () => ({ tool: "springen", sekunden: 0 }),
    statt: (x) => (x.tool === "folge" && !x.titel && x.folge === undefined) || ["springen", "spulen", "weiterschauen"].includes(x.tool) },
  { muster: /\bnach (?:der|dieser|der jetzigen) (?:folge|episode)\b.*\b(?:schluss|aufhor\w*|stopp?\w*|ende|reicht|aus|pause)\b|\b(?:stop|quit) after this (?:one|episode)\b/,
    schritt: () => ({ tool: "nach_folge_aufhoeren", an: true }),
    statt: (x) => x.tool === "nach_folge_aufhoeren" || (x.tool === "einstellung" && /schlafmodus|naechste_folge|autoplay/.test(x.name)) || x.tool === "player_schliessen" || (x.tool === "wiedergabe" && x.aktion === "pause") },
  { muster: /^(?:bitte )?(?:merk\w*(?: es)? dir|remember)\b/, ausser: /^(?:bitte )?merk\w* (?:es )?dir (?:das |die |den |bitte )?(?:nicht|nix|kein)/, allein: true, text: /^\s*(?:bitte\s+)?(?:merk\w*(?:\s+es)?\s+dir|remember)(?:\s+(?:mal|bitte))?[\s,:]*(?:dass|das|that)?\s*/i,
    schritt: (_titel, text) => ({ tool: "vorliebe", aktion: "merken", text }) },
  { muster: /^(?:bitte )?(?:vergiss|forget)\b.*\b(?:dass|vorliebe|gemerkt|that i)\b/, allein: true, text: /^\s*(?:bitte\s+)?(?:vergiss|forget)(?:\s+(?:mal|bitte|wieder))?[\s,:]*(?:dass|that)?\s*/i,
    schritt: (_titel, text) => ({ tool: "vorliebe", aktion: "vergessen", text }) }
];
function wuenscheImSatz(schritte, satz, titelFinden = () => "") {
  const flach = befehle.flach(satz);
  for (const w of WUNSCH_IM_SATZ) {
    if (!w.muster.test(flach) || (w.braucht && !w.braucht.test(flach)) || (w.ausser && w.ausser.test(flach))) continue;
    const titel = w.titel ? titelFinden(satz) || schritte.find((x) => x.titel)?.titel || "" : "";
    if (w.titel && !titel) continue;
    const text = w.text ? String(satz).replace(w.text, "").replace(/[.!?\s]+$/, "").slice(0, 120) : "";
    if (w.text && text.length < 4) continue;
    const neu = w.schritt(titel, text);
    // Hat das Modell dasselbe geplant, ist seine Kurzfassung die bessere.
    if (w.allein) return [schritte.find((x) => x.tool === neu.tool && x.aktion === neu.aktion && x.text) || neu];
    const stelle = schritte.findIndex((x) => w.statt(x, flach));
    const rest = schritte.filter((x) => !w.statt(x, flach));
    rest.splice(stelle < 0 ? rest.length : Math.min(stelle, rest.length), 0, neu);
    schritte = rest;
  }
  return schritte;
}

function wiederholungenWeg(schritte, satz, gespraech) {
  const flach = befehle.flach(satz);
  const frueher = new Set(gespraech.flatMap((zug) => zug.schritte.map((x) => JSON.stringify(x))));
  // Eine Frage aendert nichts: "lohnt sich Attack on Titan" stellte sonst den
  // Ton um (E2E, 22.12.2026).
  const frage = FRAGE_VORN.test(flach);
  return schritte.filter((schritt) => {
    if (frage && ["einstellung", "aktion", "watchlist"].includes(schritt.tool)) return false;
    if (schritt.tool === "aktion" && BELEG_AKTION[schritt.name] && !BELEG_AKTION[schritt.name].test(flach)) return false;
    if (!["einstellung", "watchlist", "aktion", "anbieter", "youtube_video", "youtube_kanal", "watchparty", "navigieren"].includes(schritt.tool) || !frueher.has(JSON.stringify(schritt))) return true;
    const worte = befehle.flach([schritt.name, schritt.wert, schritt.titel, schritt.suche, schritt.ziel, katalog.KATALOG.find((e) => e.id === schritt.name)?.name, schritt.tool].filter(Boolean).join(" ").replace(/_/g, " "))
      .split(" ").filter((wort) => wort.length > 3);
    return worte.some((wort) => flach.includes(wort.slice(0, 6)));
  });
}

/**
 * Den Plan in eine ausfuehrbare Reihenfolge bringen.
 *  - "oeffne X" + "Folge 20" wird ein Schritt (Folge 20 von X).
 *  - Eine Fassung, die nach einem Folgenwechsel steht ("naechste Folge, aber
 *    auf Deutsch"), gilt fuer die neue Folge: sie wird vorher gemerkt statt
 *    die laufende Folge erst neu zu laden.
 *  - Ein Intro nach einem Folgenwechsel wird vorgemerkt (der Player
 *    ueberspringt es, sobald es kommt).
 */
function planOrdnen(schritte) {
  const liste = schritte.map((schritt) => ({ ...schritt }));
  for (let i = 0; i < liste.length - 1; i += 1) {
    const jetzt = liste[i];
    const danach = liste[i + 1];
    if (jetzt.tool === "oeffnen" && danach.tool === "folge" && !danach.titel && danach.relativ === undefined) {
      liste.splice(i, 2, { ...danach, titel: jetzt.titel });
    }
  }
  const wechsel = liste.findIndex((schritt) => schritt.tool === "folge" || schritt.tool === "oeffnen" || schritt.tool === "weiterschauen");
  if (wechsel < 0) return liste;
  const vorher = [];
  const rest = [];
  liste.forEach((schritt, stelle) => {
    if (stelle > wechsel && schritt.tool === "fassung") vorher.push({ ...schritt, merken: true });
    else if (stelle > wechsel && schritt.tool === "intro") rest.push({ ...schritt, vormerken: true });
    else rest.push(schritt);
  });
  return [...vorher, ...rest];
}

// --- Direkt oder KI? ----------------------------------------------------------------
const DIREKT = new Set(["pause", "abspielen", "stumm", "lauter", "leiser", "vollbild", "naechste", "vorherige",
  "intro", "spulen", "upscaling", "folge", "oeffnen", "weiterschauen", "abbrechen", "hilfe"]);
// Woerter, die einen Satz zu mehr als einem Befehl machen: Verbindungen,
// Korrekturen, Bezuege, Fragen. Bewusst grosszuegig - im Zweifel denkt die KI
// mit, das kostet eine Sekunde und kein falsches Ergebnis.
const KOMPLEX = new RegExp("\\b(?:und|aber|dann|danach|anschliessend|ausserdem|sowie|oder|"
  + "and|then|but|also|after|"
  + "nein|naa|na|doch|lieber|stattdessen|eigentlich|meinte|meine|anderen?|andere|diesmal|wieder|nochmal|"
  + "no|nope|actually|instead|rather|other|meant|"
  + "warum|wieso|weshalb|was|wie|welche[rsnm]?|wer|wann|wo|woran|kannst|koenntest|gibt|hast|bist|"
  + "why|what|how|which|who|when|where|can|could|is|are|do|does|"
  + "aehnlich|aehnliches|empfiehl|empfehl\\w*|gestern|zuletzt|letzte[nrs]?|ruckel\\w*|haengt|stockt|laggt?|"
  + "similar|recommend\\w*|yesterday|last|stutter\\w*|lag\\w*|"
  + "schaerfer|unscharf|bild|deutsch|englisch|japanisch|untertitel\\w*|hoster|geschwindigkeit|tempo|"
  + "sharper|blurry|picture|german|english|japanese|subtitles?|speed)\\b");

function direktTauglich(satz, absicht) {
  const flach = befehle.flach(satz).replace(/ae/g, "a");
  if (!DIREKT.has(absicht?.absicht)) return false;
  // "Oeffne Black Clover und spring zu Folge 20" ist kein einfaches Oeffnen.
  const ohneUmlaut = befehle.flach(satz)
    .replace(/a(?=e)/g, "a").replace(/ae/g, "ae");
  if (KOMPLEX.test(ohneUmlaut) || KOMPLEX.test(flach)) {
    // Ein Titel darf solche Woerter enthalten ("Was vom Tage uebrig blieb"),
    // aber dann muss die KI ran - sicher ist sicher.
    return false;
  }
  return true;
}

// Ein kurzer Satz ohne erkannten Befehl ist meist ein Titel ("Hey Elfix
// Avatar") und bleibt sofort eine Suche. Faengt er aber mit einem Verb an,
// das die Regeln nicht kennen ("wechsel auf Streamtape", "stell leiser"),
// ist er ein Befehl - dann denkt die KI mit.
const BEFEHLSVERB = /^(?:wechs\w*|mach\w*|stell\w*|dreh\w*|schalt\w*|nimm|gib|setz\w*|tu|geh|gemma|spring\w*|hor\w*|hoer\w*|merk\w*|vergiss|losch\w*|loesch\w*|entfern\w*|ander\w*|aender\w*|zeig\w*|bring\w*|switch|change|set|turn|put|make|go|remove|delete|remember|forget|show|bring)$/;

function kurzeSuche(satz, absicht) {
  if (absicht?.absicht !== "suche") return false;
  const worte = befehle.flach(satz).split(" ");
  return worte.length <= 3 && !BEFEHLSVERB.test(worte[0]) && !KOMPLEX.test(befehle.flach(satz));
}

// Ja/Nein fuer Bestaetigungen - ohne KI.
// Nur ein Satz, der ganz aus Zustimmung besteht. Vorher zaehlte jeder, der mit
// "mach" begann: "mach lauter" haette eine offene Loeschfrage bejaht.
const JA = /^(?:(?:ja|jo|jawohl|jep|genau|passt|mach|machs|das|es|bitte|mal|ruhig|doch|ok|okay|sicher|klar|freilich|eh|gerne|yes|yeah|yep|sure|do|it|please|oui|si)(?:\s+|$))+$/;
// Ein Satz, den niemand an ELFIX gerichtet hat: keine Frage, kein Gruss, nichts
// zu tun. Kam er nur mit, weil das Mikrofon nach einem Weckwort offen war, bleibt
// ELFIX still ("Ah, 15 Minuten Aufwand fuer sechs Stunden ist ganz okay" wurde am
// 30.12.2026 beantwortet, samt Rueckfrage und wieder offenem Mikrofon).
// Ein blosses "du" genuegt nicht: so reden auch Freunde miteinander ("du hast
// gelogen" wurde beantwortet).
const GERICHTET = /^(?:hallo|hi|hey|servus|moin|guten \w+|gute nacht|danke|vielen dank|tschuss|bye|hello|thanks|thank you)\b|\b(?:elfix|bitte|kannst|konntest|ich (?:will|mochte|brauch\w*|hatte gern)|please|can you|could you|i want)\b/;
// Eine Aufforderung steht vorn: "erzaehl mir einen Witz", "naja, suche nach ...".
const VORREDE = /^(?:(?:ja|jo|na|naja|nein|ne|ok|okay|gut|also|und|aber|dann|jetzt|komm|bro|bruder|alter|oida|sag mal) )+/;
const FORDERT = /^(?:erzahl|erzaehl|erklar|erklaer|sag|sage|nenn|nenne|beschreib|beschreibe|such|suche|find|finde|klick|klicke|hilf|rechne|ubersetz|uebersetz|empfiehl|lies|sing|frag|lass|tell|explain|say|search|click|help|translate|calculate)\b/;
// "Ich schaue es mit Jakob" erzaehlt, "schau Bleach" ist ein Befehl.
const ERZAEHLT = /\b(?:ich|wir|er|sie|man|ihr|i|we|he|she|they) (?:schau\w*|spiel\w*|start\w*|zeig\w*|offn\w*|oeffn\w*|mach\w*|watch\w*|play\w*|start\w*|open\w*)\b/g;
const FRAGT = /^(?:(?:und|aber|also|sag|sag mal|ok|okay) )*(?:was|wer|wie|wo|wann|warum|wieso|weshalb|welche\w*|wieviel|wie viele|gibt|ist|sind|hat|habe|kann|soll|lauft|what|who|how|where|when|why|which|is|are|does|do)\b/;
const NEIN = /^(?:nein|na|naa|nö|noe|nicht|lieber nicht|abbrechen|stopp|halt|no|nope|cancel|non|nessuno)(?:\s|$)/;

// --- Sprache des Satzes ---------------------------------------------------------------
// Das Modell meldet die Sprache unzuverlaessig (gemessen: 2 von 5 englischen
// Saetzen als "de"). Die Antwortsprache kommt deshalb aus dem Satz selbst -
// ueber kleine Woerter, die in Titeln selten sind. Bei Gleichstand gilt die
// eingestellte Sprache.
const MARKER = {
  de: /\b(?:der|die|das|den|dem|und|aber|ist|ich|mir|mich|was|warum|wie|nicht|bitte|mach|spiel|folge|nachste|naechste|auf|mit|zu|von|ein|eine|noch|doch|lieber|des|i|is|ned|a bissl|oida|es|geht|gehts|worum|wer|wo|wann|sich|lohnt|gibt|kann|kannst|du|dir|dich|mein|meine|hab|habe|bin|sind|gut|danke|erzahl|einen|einem|im|am|um|fur|uber|eigentlich|offne|oeffne|zeig|schau|geh|gemma|heast|wos|hob|gschaut|an|aus|wieder|ton|lauter|leiser)\b/g,
  en: /\b(?:the|and|but|is|it|i|me|my|what|why|how|not|please|play|episode|next|on|with|to|of|a|some|something|like|find|turn|skip|show|did|last|you|your|about|worth|tell|joke|thanks|thank)\b/g,
  fr: /\b(?:le|la|les|et|mais|est|je|moi|quoi|pourquoi|comment|pas|joue|episode|suivant|avec|sur)\b/g,
  es: /\b(?:el|los|las|y|pero|es|yo|que|por que|como|no|por favor|reproduce|episodio|siguiente|con)\b/g,
  it: /\b(?:il|lo|gli|e|ma|io|cosa|perche|come|non|per favore|riproduci|episodio|prossimo|con)\b/g
};
function spracheErkennen(satz, vorgabe = "de") {
  const flach = befehle.flach(satz);
  // Ein, zwei Woerter ("oef." -> "of") sagen nichts ueber die Sprache.
  if (flach.split(" ").filter(Boolean).length <= 2 && !/\b(?:please|next|skip|play|pause|stop|mute|louder|quieter|thanks|hello|hi)\b/.test(flach)) return vorgabe;
  let beste = vorgabe;
  let punkte = (flach.match(MARKER[vorgabe] || /$^/g) || []).length;
  for (const [sprache, muster] of Object.entries(MARKER)) {
    if (sprache === vorgabe) continue;
    const anzahl = (flach.match(muster) || []).length;
    if (anzahl > punkte) { beste = sprache; punkte = anzahl; }
  }
  return beste;
}

const START_VERB = /\b(?:offne\w*|oeffne\w*|start\w*|spiel\w*|schau\w*|zeig\w*|mach\w* .*an|open|play|start|watch|put on)\b/;

// --- Grundbefehle: robust, sofort, ohne KI ----------------------------------------
// Ton, Lautstaerke, Pause, Weiter, Vollbild muessen immer gehen - auch mit
// Fluechen, Fuellwoertern und Verhoerern. Die festen Muster der Regeln sind
// dafuer zu eng: gemessen am 15.12.2026 in der echten App wurde "mute den
// fucking stream" (genaue Erkennung: "Mach Mutins fucking Stream") als
// Titelsuche ausgefuehrt, "mach den Ton aus" als "oeffne 'den ton aus'".
const FUELLWORT = /\b(?:fucking|fuck|verdammt\w*|scheiss\w*|scheis|kack\w*|bitte|mal|jetzt|doch|oida|alter|endlich|einfach|sofort|schnell|gscheit|ganz|echt|halt mal|eh|ja|nun|please|now|damn|the|den|die|das|der|dem)\b/g;
const GRUNDBEFEHLE = [
  // Ton zuerst: "ton leiser" ist leiser, "ton aus" ist stumm.
  ["leiser", /\b(?:leiser|leise machen|dreh\w* (?:ab|runter|leiser)|runterdreh\w*|lautstaerke (?:runter|niedriger|weniger)|lautstarke (?:runter|niedriger|weniger)|zu laut|z laut|so laut|nicht so laut|quieter|volume down|turn (?:it )?down|lower)\b/],
  ["lauter", /\b(?:lauter|laut machen|aufdreh\w*|dreh\w* (?:auf|lauter|hoch)|lautstaerke (?:hoch|rauf|mehr)|lautstarke (?:hoch|rauf|mehr)|zu leise|hoer\w* (?:nix|nichts)|hor\w* (?:nix|nichts)|louder|volume up|turn (?:it )?up)\b/],
  ["stumm", /\b(?:mute\w*|mutin\w*|mutant\w*|muten|muted|unmute|stumm\w*|entstumm\w*|ton (?:aus|weg|ab|an|ein|wieder an)|kein ton|sound (?:off|on|aus|an)|ruhe)\b/],
  ["pause", /\b(?:pause|pausier\w*|anhalten|halt an|stopp?|stoppen|warte|wart|stop)\b/],
  ["abspielen", /\b(?:weiterspielen|weiter spielen|spiel\w* weiter|mach\w* weiter|fortsetzen|fortfahren|abspielen|resume|unpause|play|los gehts?|weiter gehts?|geht weiter)\b/],
  ["vollbild", /\b(?:vollbild\w*|full ?screen|grosses bild|ganzer bildschirm)\b/]
];
// Wer stark verstaerkt ("viel lauter", "noch leiser"), bekommt zwei Stufen.
const VERSTAERKT = /\b(?:viel|noch|deutlich|richtig|ordentlich|stark|sehr|way|much|a lot)\b/;

/**
 * Ein Grundbefehl im Satz? { absicht, stufen } oder null. Nur fuer kurze
 * Saetze ohne Titel - "oeffne Stumme Zeugen" ist kein Stummschalten.
 */
function grundbefehl(satz, { titelImSatz = false } = {}) {
  const flach = befehle.flach(satz).replace(/ae/g, "ae");
  const ohne = flach.replace(FUELLWORT, " ").replace(/\s+/g, " ").trim();
  if (!ohne || titelImSatz) return null;
  if (ohne.split(" ").length > 8) return null;
  // Folge-, Spul- und Staffelbefehle haben eigene Wege.
  if (/\b(?:folge|episode|staffel|season|sekunde\w*|minute\w*|second\w*)\b/.test(ohne)) return null;
  // Nicht kombiniert ("pause und dann leiser") - das plant die KI.
  if (/\b(?:und|dann|danach|aber|and|then)\b/.test(ohne)) return null;
  const treffer = GRUNDBEFEHLE.filter(([, muster]) => muster.test(ohne));
  if (treffer.length !== 1) return null;
  const absicht = treffer[0][0];
  const stufen = (absicht === "lauter" || absicht === "leiser") && VERSTAERKT.test(flach) ? 2 : 1;
  return { absicht, stufen };
}

// --- Vosk oder genaue Erkennung? ------------------------------------------------------
// Klare Befehle, die Vosk sicher versteht. Sagt die genaue Erkennung dazu
// etwas anderes, hat Vosk recht: gemessen am 15.12.2026 in der echten App
// hoerte Vosk "naechste folge", die genaue Erkennung (mit abgeschnittenem
// Anfang) "Der Folge" - und "Naechste Folge" ging nicht mehr.
const KLARE_BEFEHLE = new Set(["pause", "abspielen", "stumm", "lauter", "leiser", "vollbild", "naechste", "vorherige",
  "intro", "spulen", "upscaling", "abbrechen", "hilfe"]);

/**
 * Welcher Text gilt? { text, quelle: "genau" | "vosk", grund }.
 *   vosk      - was Vosk gehoert hat (Rohsatz ohne Weckwort)
 *   genau     - was die genaue Erkennung daraus gemacht hat
 *   bibliothek - Titel der eigenen Ablage (fuer das Nachplappern)
 */
function erkennungWaehlen({ vosk = "", genau = "", sprache = "de", bibliothek = [] } = {}) {
  const v = String(vosk || "").trim();
  const g = String(genau || "").trim();
  if (!g) return { text: v, quelle: "vosk", grund: "keine-genaue" };
  if (!v) return { text: g, quelle: "genau", grund: "kein-vosk" };
  if (titelklang.kontextEcho(g, bibliothek)) return { text: v, quelle: "vosk", grund: "kontext-echo" };
  const absichtVosk = befehle.verstehen(v, { sprache });
  const absichtGenau = befehle.verstehen(g, { sprache });
  const klarVosk = KLARE_BEFEHLE.has(absichtVosk.absicht)
    || (absichtVosk.absicht === "folge" && !absichtVosk.titel);
  if (klarVosk && absichtGenau.absicht !== absichtVosk.absicht) return { text: v, quelle: "vosk", grund: "klarer-befehl" };
  return { text: g, quelle: "genau", grund: "genauer" };
}

// --- Texte -----------------------------------------------------------------------------
const TEXTE = {
  de: {
    nichtVerstanden: "Das habe ich nicht verstanden",
    kannNicht: "Das kann ELFIX nicht",
    nurSpieler: "Das geht nur im ELFIX-Player",
    ytNichtGeklappt: "Das hat YouTube bei diesem Video nicht angenommen",
    nichtsLaeuft: "Gerade läuft nichts",
    fassungFehlt: "Diese Fassung gibt es hier nicht. Verfügbar: {liste}",
    fassungEinzig: "Diese Folge gibt es nur als {liste}",
    fassung: "Fassung: {name}",
    fassungGemerkt: "Nächste Folge in {name}",
    hosterFehlt: "Den Hoster gibt es hier nicht. Verfügbar: {liste}",
    hoster: "Wechsle zu {name}",
    untertitelKeine: "Diese Quelle hat keine Untertitelspuren",
    untertitelAn: "Untertitel an: {name}",
    untertitelAus: "Untertitel aus",
    tempo: "Geschwindigkeit {faktor}×",
    tempoGesperrt: "Das Tempo bestimmt in der Watchparty der Host",
    lautstaerke: "Lautstärke {wert} %",
    springen: "Springe zu {zeit}",
    introJetzt: "Intro übersprungen",
    introVorgemerkt: "Ich überspringe das Intro, sobald es kommt",
    introKeins: "Für diese Folge ist kein Intro bekannt",
    folgeRelativ: "Springe {n} Folgen weiter",
    folgeZurueck: "Springe {n} Folgen zurück",
    folgeGrenze: "So weit geht diese Staffel nicht",
    verlaufLeer: "Du hast noch nichts angeschaut",
    verlauf: "Zuletzt: {liste}",
    laeuft: "Gerade läuft {titel}{folge}{fassung}",
    keineEmpfehlungen: "Dazu habe ich keine Vorschläge",
    empfehlungen: "{kopf}: {liste}. Sag „Nummer 1“ bis „Nummer {n}“",
    aehnlichKopf: "Ähnlich wie {titel}",
    empfehlungKopf: "Vorschläge für dich",
    automat: "Der Automat sagt: {liste}. Sag „Nummer 1“ bis „Nummer {n}“ – oder „nochmal“",
    automatLeer: "Der Automat hat gerade nichts für dich – schau erst ein paar Folgen",
    diagnoseOk: "Ich sehe kein Problem: {details}",
    diagnose: "{befunde}",
    watchlistAn: "{titel} steht auf der Watchlist",
    watchlistAus: "{titel} ist von der Watchlist entfernt",
    watchlistFehlt: "{titel} habe ich auf der Watchlist nicht gefunden",
    bestaetigeEntfernen: "Soll ich {titel} wirklich von der Watchlist nehmen?",
    abgebrochen: "Ok, nichts geändert",
    navigiert: "Öffne {ziel}",
    anbieterOffen: "Öffne {name}",
    tonSchonAn: "Der Ton ist schon an",
    einstellungWert: "{name}: das geht so nicht. Möglich ist: {erlaubt}",
    aktionOk: "{text}",
    aktionFehlt: "Das hat nicht geklappt: {text}",
    aktionTitelFehlt: "„{titel}“ finde ich nicht in deiner Mediathek",
    aktionBestaetigen: "Soll ich wirklich: {text}?",
    wpGeteilt: "Watchparty im Raum {raum} gestartet: {titel}",
    wpRaumWaehlen: "In welchem Raum? {raeume}",
    wpKeinRaum: "Es ist kein Watchparty-Raum eingerichtet",
    wpNichtsOffen: "Öffne zuerst einen Titel, dann starte ich die Watchparty",
    wpBeigetreten: "Du bist bei „{titel}“ im Raum {raum} dabei",
    wpKeinTitel: "Im Raum {raum} läuft gerade nichts, dem du beitreten kannst",
    wpVerlassen: "Watchparty bei „{titel}“ verlassen",
    wpNichtDabei: "Du bist gerade in keiner Watchparty",
    wpStatus: "{liste}",
    wpAus: "Die Watchparty ist ausgeschaltet",
    qualitaetGesetzt: "Bildqualität: {stufe}",
    qualitaetFehlt: "Diese Stufe gibt es nicht. Verfügbar: {liste}",
    qualitaetKeine: "Diese Quelle hat nur eine Qualitätsstufe",
    youtubeVideo: "Öffne „{titel}“",
    youtubeKeineSeite: "Dafür muss eine YouTube-Liste offen sein – sag zum Beispiel „such auf YouTube nach …“",
    youtubeKeinVideo: "Auf der Seite finde ich kein passendes Video",
    youtubeSuche: "„{titel}“ finde ich nicht genau – hier sind die Suchergebnisse",
    youtubeKanal: "Öffne den Kanal {name}",
    youtubeNeuestes: "Das neueste Video von {name}: „{titel}“",
    youtubeKeinKanal: "Welchen Kanal? Sag zum Beispiel „öffne den Kanal …“",
    youtubeKanalFehlt: "Einen Kanal „{name}“ finde ich nicht sicher – hier sind die Suchergebnisse",
    youtubeLaedtNicht: "YouTube hat die Seite nicht geöffnet",
    youtubeKonto: "Abonnieren, Liken und Kommentieren ändert dein YouTube-Konto – das mache ich nicht per Sprache",
    youtubeNichtOffen: "Dafür muss YouTube offen sein",
    yt_naechstes_video: "Nächstes Video", yt_zurueck: "Zurück", yt_abos: "Deine Abos", yt_verlauf: "Dein YouTube-Verlauf", yt_spaeter_ansehen: "Später ansehen",
    yt_mag_ich: "Deine gelikten Videos", yt_playlists: "Deine Playlists", yt_shorts: "Shorts", yt_startseite: "YouTube-Startseite", yt_runter: "Weiter unten", yt_hoch: "Ganz oben",
    einstellungFehlt: "{name} ließ sich nicht ändern",
    einstellungRtx: "Für NVIDIA RTX Video musst du zuerst die Lizenz in den Einstellungen bestätigen",
    tonSchonAus: "Der Ton ist schon aus",
    titelInfo: "{titel}: {text}",
    titelUnbekannt: "Zu „{titel}“ finde ich nichts – bei deinen Anbietern gibt es den Titel nicht",
    titelOhneDaten: "„{titel}“ gibt es bei {anbieter}, aber ich habe keine Beschreibung dazu",
    anbieterSuche: "Suche auf {name} nach {suche}",
    anbieterFehlt: "{name} ist in ELFIX nicht als Anbieter eingerichtet",
    einstellung: "{name}: {zustand}",
    an: "an", aus: "aus",
    schluss: "Nach dieser Folge ist Schluss",
    schlussAus: "Es geht nach dieser Folge weiter",
    geschlossen: "Player geschlossen",
    gemerkt: "Gemerkt: {text}",
    vergessen: "Vergessen: {text}",
    vergessenNichts: "Dazu habe ich mir nichts gemerkt",
    sucheZeigt: "Suche nach „{text}“",
    erledigt: "Erledigt",
    bildMax: "Schärfer geht gerade nicht – Upscaling läuft schon mit {verfahren} auf {aufloesung}p",
    bildAn: "Upscaling an – das Bild wird schärfer",
    bildHoeher: "Upscaling jetzt auf {aufloesung}p",
    bildWeicher: "Upscaling aus",
    upscalingEinstellung: "Upscaling: {verfahren}{aufloesung}",
    nichtsZumWeiterschauen: "Gestern hast du nichts angeschaut",
    kiLangsam: "Die KI braucht gerade zu lange – ich nehme die einfachen Befehle"
  },
  en: {
    nichtVerstanden: "Sorry, I didn't get that",
    kannNicht: "ELFIX can't do that",
    nurSpieler: "That only works in the ELFIX player",
    ytNichtGeklappt: "YouTube did not accept that for this video",
    nichtsLaeuft: "Nothing is playing",
    fassungFehlt: "That version isn't available. Available: {liste}",
    fassungEinzig: "This episode is only available as {liste}",
    fassung: "Version: {name}",
    fassungGemerkt: "Next episode in {name}",
    hosterFehlt: "That host isn't available. Available: {liste}",
    hoster: "Switching to {name}",
    untertitelKeine: "This source has no subtitle tracks",
    untertitelAn: "Subtitles on: {name}",
    untertitelAus: "Subtitles off",
    tempo: "Speed {faktor}×",
    tempoGesperrt: "In a watch party the host sets the speed",
    lautstaerke: "Volume {wert} %",
    springen: "Jumping to {zeit}",
    introJetzt: "Intro skipped",
    introVorgemerkt: "I'll skip the intro as soon as it starts",
    introKeins: "No intro known for this episode",
    folgeRelativ: "Skipping ahead {n} episodes",
    folgeZurueck: "Going back {n} episodes",
    folgeGrenze: "This season isn't that long",
    verlaufLeer: "You haven't watched anything yet",
    verlauf: "Recently: {liste}",
    laeuft: "Now playing {titel}{folge}{fassung}",
    keineEmpfehlungen: "I have no suggestions for that",
    empfehlungen: "{kopf}: {liste}. Say “number 1” to “number {n}”",
    aehnlichKopf: "Similar to {titel}",
    empfehlungKopf: "Suggestions for you",
    automat: "The machine says: {liste}. Say “number 1” to “number {n}” – or “again”",
    automatLeer: "No suggestions right now – watch a few episodes first",
    diagnoseOk: "I don't see a problem: {details}",
    diagnose: "{befunde}",
    watchlistAn: "{titel} is on your watchlist",
    watchlistAus: "{titel} was removed from your watchlist",
    watchlistFehlt: "I couldn't find {titel} on your watchlist",
    bestaetigeEntfernen: "Really remove {titel} from your watchlist?",
    abgebrochen: "Ok, nothing changed",
    navigiert: "Opening {ziel}",
    anbieterOffen: "Opening {name}",
    tonSchonAn: "The sound is already on",
    einstellungWert: "{name}: that doesn't work. Possible: {erlaubt}",
    aktionOk: "{text}",
    aktionFehlt: "That didn't work: {text}",
    aktionTitelFehlt: "I can't find “{titel}” in your library",
    aktionBestaetigen: "Do you really want me to: {text}?",
    wpGeteilt: "Watch party started in room {raum}: {titel}",
    wpRaumWaehlen: "Which room? {raeume}",
    wpKeinRaum: "No watch party room is set up",
    wpNichtsOffen: "Open a title first, then I'll start the watch party",
    wpBeigetreten: "You joined “{titel}” in room {raum}",
    wpKeinTitel: "Nothing to join in room {raum}",
    wpVerlassen: "Left the watch party for “{titel}”",
    wpNichtDabei: "You're not in a watch party",
    wpStatus: "{liste}",
    wpAus: "Watch party is turned off",
    qualitaetGesetzt: "Quality: {stufe}",
    qualitaetFehlt: "That quality isn't available. Available: {liste}",
    qualitaetKeine: "This source has only one quality",
    youtubeVideo: "Opening “{titel}”",
    youtubeKeineSeite: "A YouTube list needs to be open – say for example “search YouTube for …”",
    youtubeKeinVideo: "I can't find a matching video on this page",
    youtubeSuche: "I can't find exactly “{titel}” – here are the search results",
    youtubeKanal: "Opening the channel {name}",
    youtubeNeuestes: "The latest video from {name}: “{titel}”",
    youtubeKeinKanal: "Which channel? Say for example “open the channel …”",
    youtubeKanalFehlt: "I'm not sure which channel “{name}” is – here are the search results",
    youtubeLaedtNicht: "YouTube did not open the page",
    youtubeKonto: "Subscribing, liking and commenting changes your YouTube account – I don't do that by voice",
    youtubeNichtOffen: "YouTube needs to be open for that",
    yt_naechstes_video: "Next video", yt_zurueck: "Back", yt_abos: "Your subscriptions", yt_verlauf: "Your YouTube history", yt_spaeter_ansehen: "Watch later",
    yt_mag_ich: "Your liked videos", yt_playlists: "Your playlists", yt_shorts: "Shorts", yt_startseite: "YouTube home", yt_runter: "Further down", yt_hoch: "To the top",
    einstellungFehlt: "{name} couldn't be changed",
    einstellungRtx: "For NVIDIA RTX Video, confirm the license in the settings first",
    tonSchonAus: "The sound is already off",
    titelInfo: "{titel}: {text}",
    titelUnbekannt: "I can't find “{titel}” – your providers don't have it",
    titelOhneDaten: "{anbieter} has “{titel}”, but I have no description",
    anbieterSuche: "Searching {name} for {suche}",
    anbieterFehlt: "{name} isn't set up as a provider in ELFIX",
    einstellung: "{name}: {zustand}",
    an: "on", aus: "off",
    schluss: "Stopping after this episode",
    schlussAus: "Playback continues after this episode",
    geschlossen: "Player closed",
    gemerkt: "Noted: {text}",
    vergessen: "Forgotten: {text}",
    vergessenNichts: "I had nothing noted about that",
    sucheZeigt: "Searching for “{text}”",
    erledigt: "Done",
    bildMax: "Can't get sharper right now – upscaling already runs {verfahren} at {aufloesung}p",
    bildAn: "Upscaling on – the picture gets sharper",
    bildHoeher: "Upscaling now at {aufloesung}p",
    bildWeicher: "Upscaling off",
    upscalingEinstellung: "Upscaling: {verfahren}{aufloesung}",
    nichtsZumWeiterschauen: "You didn't watch anything yesterday",
    kiLangsam: "The AI is taking too long – using simple commands"
  }
};

function text(schluessel, sprache, werte = {}) {
  const tabelle = TEXTE[sprache] || TEXTE.en;
  const vorlage = tabelle[schluessel] || TEXTE.de[schluessel] || "";
  return vorlage.replace(/\{(\w+)\}/g, (_g, name) => (werte[name] === undefined ? "" : String(werte[name])));
}

function zeitText(sekunden) {
  const s = Math.max(0, Math.round(Number(sekunden) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

function liste(werte, sprache) {
  const teile = werte.filter(Boolean);
  if (teile.length <= 1) return teile.join("");
  const und = sprache === "de" ? " und " : " and ";
  return `${teile.slice(0, -1).join(", ")}${und}${teile[teile.length - 1]}`;
}

// --- Diagnose ------------------------------------------------------------------------
/**
 * "Warum ruckelt es?" - aus Messungen, nicht aus Vermutungen.
 *
 * daten: {
 *   art: "spieler" | "seite" | "",
 *   messung: { laeuft, bilderJeSekunde, verworfenJeSekunde, leinwandAktiv, leinwandJeSekunde,
 *              leinwandAusgelassenJeSekunde, puffert, vorrat, aufloesung, verfahren, sekunden },
 *   cpu: Prozent, gpus: [{ name, auslastung, belegtMb, gesamtMb }],
 *   ki: { geraetName } | null, upscalingAn, hosterAndere: [Namen]
 * }
 */
function diagnoseBewerten(daten = {}, s = "de") {
  const de = s === "de";
  const befunde = [];
  const details = [];
  const prozent = (wert) => `${Math.round(wert * 100)} %`;
  const m = daten.messung;
  if (!daten.art) return { befunde: [], details: [text("nichtsLaeuft", s)] };
  if (m) {
    const gesamt = (m.bilderJeSekunde || 0) + (m.verworfenJeSekunde || 0);
    const verworfen = gesamt > 0 ? (m.verworfenJeSekunde || 0) / gesamt : 0;
    if (!m.laeuft) details.push(de ? "das Video ist pausiert" : "the video is paused");
    if (m.puffert || (m.laeuft && m.vorrat < 2)) {
      const andere = (daten.hosterAndere || []).slice(0, 3);
      befunde.push(de
        ? `Der Puffer ist leer (${Math.round(m.vorrat || 0)} s Vorrat) – der Hoster liefert zu langsam.${andere.length ? ` Probier einen anderen Hoster: ${liste(andere, s)}.` : ""}`
        : `The buffer is empty (${Math.round(m.vorrat || 0)} s ahead) – the host is too slow.${andere.length ? ` Try another host: ${liste(andere, s)}.` : ""}`);
    }
    if (m.laeuft && verworfen > 0.05) {
      befunde.push(de
        ? `${prozent(verworfen)} der Bilder werden verworfen.${daten.upscalingAn ? ` Das Upscaling (${m.verfahren}) kommt nicht hinterher – eine niedrigere Zielauflösung oder ein leichteres Verfahren hilft.` : ""}`
        : `${prozent(verworfen)} of frames are dropped.${daten.upscalingAn ? ` Upscaling (${m.verfahren}) can't keep up – a lower target resolution or a lighter method helps.` : ""}`);
    }
    if (m.laeuft && m.leinwandAktiv && m.leinwandJeSekunde > 0) {
      const aus = (m.leinwandAusgelassenJeSekunde || 0) / ((m.leinwandJeSekunde || 0) + (m.leinwandAusgelassenJeSekunde || 0));
      if (aus > 0.05) {
        befunde.push(de ? `Die Upscaling-Ausgabe lässt ${prozent(aus)} der Bilder aus.`
          : `The upscaling output skips ${prozent(aus)} of frames.`);
      }
    }
    if (m.laeuft) {
      details.push(de
        ? `${(m.bilderJeSekunde || 0).toFixed(1).replace(".", ",")} Bilder/s, ${prozent(verworfen)} verworfen, ${Math.round(m.vorrat || 0)} s gepuffert, ${m.verfahren}${m.aufloesung ? `, ${m.aufloesung}` : ""}`
        : `${(m.bilderJeSekunde || 0).toFixed(1)} fps, ${prozent(verworfen)} dropped, ${Math.round(m.vorrat || 0)} s buffered, ${m.verfahren}${m.aufloesung ? `, ${m.aufloesung}` : ""}`);
    }
  } else if (daten.art === "seite") {
    details.push(de ? "auf der Anbieterseite kann ich die Bilder nicht zählen" : "I can't measure frames on the provider page");
  }
  if (Number(daten.cpu) >= 90) {
    befunde.push(de ? `Der Prozessor ist zu ${Math.round(daten.cpu)} % ausgelastet.` : `The CPU is at ${Math.round(daten.cpu)} %.`);
  } else if (Number.isFinite(Number(daten.cpu))) {
    details.push(de ? `Prozessor ${Math.round(daten.cpu)} %` : `CPU ${Math.round(daten.cpu)} %`);
  }
  for (const gpu of daten.gpus || []) {
    if (Number(gpu.auslastung) >= 95) {
      const kiDort = daten.ki?.geraetName && daten.ki.geraetName === gpu.name;
      befunde.push(de
        ? `${gpu.name} ist zu ${gpu.auslastung} % ausgelastet.${kiDort ? " Die KI läuft auf derselben Karte – in den Hey-ELFIX-Einstellungen eine andere Karte wählen." : ""}`
        : `${gpu.name} is at ${gpu.auslastung} %.${kiDort ? " The AI runs on the same card – pick another card in the Hey ELFIX settings." : ""}`);
    }
    if (gpu.gesamtMb && gpu.belegtMb / gpu.gesamtMb > 0.95) {
      befunde.push(de ? `Der Grafikspeicher von ${gpu.name} ist fast voll.` : `${gpu.name} video memory is almost full.`);
    }
  }
  return { befunde, details };
}

// --- Fassung zuordnen -------------------------------------------------------------------
// Die Namen kommen aus fassung.bezeichnung: "Deutsch", "Englisch", "Japanisch
// mit deutschen Untertiteln", "Deutsche Untertitel" ... Gesucht wird ueber
// Schluesselwoerter, nicht ueber Gleichheit - so bleibt die Zuordnung richtig,
// auch wenn ein Anbieter seine Fassungen anders nennt.
const TON_WORTE = {
  deutsch: /deutsch|german|\bde\b/i,
  englisch: /engl|\ben\b/i,
  japanisch: /japan|\bja\b|\bjp\b|omu|original/i
};
const UT_WORTE = { deutsch: /(?:deutsch\w*|german)\s*(?:untertitel|sub)|untertitel\s*(?:deutsch|german)|ger(?:man)?[- ]?sub/i,
  englisch: /(?:englisch\w*|english)\s*(?:untertitel|sub)|untertitel\s*(?:englisch|english)|eng(?:lish)?[- ]?sub/i };

function fassungFinden(namen, { ton, untertitel } = {}) {
  const bewertet = (namen || []).map((name) => {
    const n = String(name || "");
    const hatUt = /untertitel|sub|omu/i.test(n);
    let punkte = 0;
    const utDeutsch = UT_WORTE.deutsch.test(n) || (/deutsche untertitel/i.test(n));
    const utEnglisch = UT_WORTE.englisch.test(n) || (/englische untertitel/i.test(n));
    // "Deutsche Untertitel" allein heisst: Ton japanisch (AniWorld).
    const tonDeutsch = TON_WORTE.deutsch.test(n.replace(/deutsch\w*\s+untertitel|untertitel\s+deutsch|ger(?:man)?[- ]?sub/ig, ""));
    const tonEnglisch = TON_WORTE.englisch.test(n.replace(/englisch\w*\s+untertitel|untertitel\s+englisch|eng(?:lish)?[- ]?sub/ig, ""));
    const tonJapanisch = TON_WORTE.japanisch.test(n) || (hatUt && !tonDeutsch && !tonEnglisch);
    if (ton === "deutsch" && tonDeutsch && !hatUt) punkte += 3;
    else if (ton === "deutsch" && tonDeutsch) punkte += 1;
    if (ton === "englisch" && tonEnglisch) punkte += hatUt ? 2 : 3;
    if (ton === "japanisch" && tonJapanisch) punkte += 3;
    if (untertitel === "deutsch") punkte += utDeutsch ? 1.5 : (hatUt ? -0.5 : -1);
    else if (untertitel === "englisch") punkte += utEnglisch ? 1.5 : (hatUt ? -0.5 : -1);
    else if (untertitel === "keine") punkte += hatUt ? -1 : 0.5;
    return { name: n, punkte };
  }).sort((a, b) => b.punkte - a.punkte);
  return bewertet[0] && bewertet[0].punkte >= 2.5 ? bewertet[0].name : "";
}

function hosterFinden(liste, name) {
  const gesucht = befehle.flach(name);
  const bewertet = (liste || []).map((eintrag) => ({ eintrag,
    punkte: befehle.flach(eintrag.hoster).includes(gesucht) || gesucht.includes(befehle.flach(eintrag.hoster)) ? 1
      : befehle.titelPunkte(name, eintrag.hoster || "") }))
    .sort((a, b) => b.punkte - a.punkte);
  return bewertet[0] && bewertet[0].punkte >= 0.7 ? bewertet[0].eintrag : null;
}

// --- Prompt ---------------------------------------------------------------------------
function werkzeugZeile(name, werkzeug) {
  const parameter = Object.entries(werkzeug.param).map(([p, regel]) => {
    // Lange Namenslisten stehen schon einmal weiter unten, mit Werten.
    const art = regel.enum && regel.enum.length > 20 ? "siehe Einstellungen" : name === "aktion" && p === "name" ? "siehe Aktionen"
      : regel.enum ? regel.enum.join("|") : regel.type === "integer" ? "zahl" : regel.type === "boolean" ? "true|false" : "text";
    return `${p}${werkzeug.pflicht.includes(p) ? "" : "?"}: ${art}`;
  }).join(", ");
  return `- ${name}(${parameter}): ${werkzeug.text}`;
}

// Fest und vorn: llama-server haelt diesen Teil im Cache, nur der Kontext am
// Ende wird je Satz neu gerechnet.
const SYSTEM = [
  "Du bist ELFIX, der Sprachassistent einer Windows-App für Serien, Filme und Anime. Du steuerst die App ausschließlich mit diesen Werkzeugen:",
  ...Object.entries(WERKZEUGE).map(([name, werkzeug]) => werkzeugZeile(name, werkzeug)),
  "",
  "Regeln:",
  "- Antworte nur mit JSON: {\"sprache\",\"schritte\",\"antwort\",\"frage\"}. Höchstens 8 Schritte, in der gesagten Reihenfolge; jede Teilaufgabe ein eigener Schritt.",
  "- Nur diese Werkzeuge. Eine Aufgabe, die damit nicht geht (Flug buchen, Mail schreiben): schritte [] und antwort sagt kurz, dass ELFIX das nicht kann.",
  "- Du kannst auch reden: Begrüßung, Smalltalk, Dank, allgemeine Fragen (wie geht's, erzähl einen Witz, was ist ein Isekai) -> schritte [] und antwort = freundliche, natürliche Antwort in 1-3 kurzen Sätzen, gesprochen klingend, in der Sprache des Satzes. Weißt du etwas nicht sicher, sag das ehrlich.",
  "- Die Spracherkennung verhört sich. Korrigiere Titel sinngemäß zu bekannten Titeln aus dem Kontext.",
  "- Verstehe Umgangssprache und Österreichisch: spü/spiel, a bissl = ein bisschen, gemma = gehen wir, ned = nicht, des = das, z = zu, hob = hab, leiwand = gut, oida = (Füllwort).",
  "- Bezüge (das, da, die Serie, dort, diesmal, den anderen) beziehen sich auf Fokus, Letzte Treffer und Gespräch.",
  "- Korrekturen (nein, doch lieber, ich meinte) ersetzen die vorige Anweisung: führe die korrigierte Version aus.",
  "- nächste Folge = folge relativ 1, vorherige = relativ -1, zwei Folgen weiter = relativ 2. Staffel ohne Folge = folge 1.",
  "- Sprache der Folge (auf Deutsch, auf Englisch, mit Untertiteln, OmU) = fassung. Untertitelspur ein/aus = untertitel.",
  "- Ein bloßer Titel heißt oeffnen. Weiterschauen ohne Titel = weiterschauen.",
  "- springen: sekunden ab Beginn, Minuten mal 60 (Minute 12 = 720).",
  "- \"mit Untertiteln\" bei einer Sprache gehört in fassung (untertitel=...), nicht ins Werkzeug untertitel.",
  "- Eine Frage (was, welche, wann, warum) will eine Auskunft und startet nichts.",
  "- \"das\", \"die Serie\" bei watchlist meint die laufende Serie (watchlist ohne titel).",
  "- Erkennungsfehler: \"apps killing\", \"app skalieren\" = Upscaling; \"hause\" = Pause; \"volge\" = Folge; \"mutins\", \"muten\", \"mutant stream\" = mute (stumm).",
  "- Flüche und Füllwörter (fucking, verdammt, oida) ignorieren.",
  "- Ton aus, Ton an, mute, stumm, ruhe = wiedergabe stumm. \"Ton\" heißt nie Sprachfassung; fassung nur bei einer genannten Sprache.",
  "- Player zu, schließen, beenden, aus = player_schliessen (nicht vollbild).",
  "- YouTube, Aniworld, S.to, Filmo, Google und alles unter \"Anbieter\" im Kontext sind Webseiten: anbieter (nie oeffnen, suchen oder navigieren). \"YouTube Startseite\" = anbieter startseite true. \"such auf YouTube nach X\" = anbieter suche X.",
  "- Was kommt neu, neue Folgen diese Woche = navigieren kalender.",
  "- Fragen zu einem bestimmten Titel (worum geht es, was ist X, lohnt sich X, ist X gut) = titel_info. Beschreibe NIE Titel aus dem Kopf und nenne nie Titel, die nicht im Kontext stehen oder von einem Werkzeug kommen.",
  "- Ist eine Anbieterseite offen (z. B. YouTube) und wird ein Video oder Begriff genannt, ist das eine Suche dort: anbieter mit diesem Namen und suche.",
  "- Starten/abspielen ohne 'nächste' = wiedergabe abspielen (oder weiterschauen mit dem Fokus-Titel), nie folge relativ.",
  "- Sag nur 'kann ich nicht', wenn es wirklich kein passendes Werkzeug gibt.",
  `- Einstellungen: ${katalog.beschreibung()}`,
  "- Jede Einstellung, Design, Farbe, Schrift, Startseite, Werbeblocker, SponsorBlock, Ton-Verstärkung, Upscaling-Verfahren/Auflösung = einstellung. Nachtmodus = leise Stellen lauter; lautstaerke_angleichen = gleiche Lautstärke je Quelle.",
  `- Aktionen: ${AKTIONEN.map((a) => `${a.id} (${a.text})`).join("; ")}.`,
  "- Watchparty starten/teilen, beitreten, verlassen, wer ist online = watchparty. Freunde einladen: watchparty status.",
  "- Bildqualität/Auflösung des Streams (1080p, 720p, beste) = qualitaet. Upscaling-Auflösung (4K, 1440p) = einstellung upscaling_aufloesung.",
  "- Auf YouTube: Video Nummer N, das zweite Video, das Video mit X = youtube_video. Kanal öffnen, Kanal von X, neuestes Video von X = youtube_kanal. Nächstes Video, zurück, Abos, später ansehen, Shorts, runterscrollen = youtube.",
  "- Name oder Suchwort steht im Satz selbst - nie eins aus dem Gespräch nehmen.",
  "- Schlag was vor, was soll ich schauen, Empfehlung, Vorschläge, Slotmaschine, Automat = empfehlungen (art nur wenn genannt). Danach: nochmal, reroll, was anderes, dreh nochmal = nochmal_drehen; Nummer/der zweite = auswahl.",
  "- \"Startseite\" ohne Anbieter = navigieren start (ELFIX). öffne/zeig Verlauf, Rückblick, Kalender, Watchlist, Mediathek = navigieren (keine Auskunft).",
  "- Verhörte Anbieter: jutjub, you tube, u tube = YouTube; es to, s punkt to = S.to; ani world, ani welt = Aniworld; gugel = Google.",
  "- frage nur bei echter Mehrdeutigkeit setzen (dann schritte []), sonst frage \"\".",
  "- Fragen nach Verlauf, aktueller Folge, Empfehlungen, Ruckeln/Fehlern: AUSKUNFT-Werkzeug, antwort \"\". Erfinde nie Fakten über Serien, Folgen oder Termine.",
  "- antwort bleibt leer, wenn schritte etwas tun (ELFIX bestätigt selbst). sprache = de|en|fr|es|it.",
  "",
  "Beispiele:",
  "Satz: spiel die nächste folge aber diesmal auf deutsch -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"folge\",\"relativ\":1},{\"tool\":\"fassung\",\"ton\":\"deutsch\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: spring zwei folgen weiter und überspring das intro -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"folge\",\"relativ\":2},{\"tool\":\"intro\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: was hab ich zuletzt geschaut -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"verlauf\",\"anzahl\":3}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: warum ruckelt das -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"diagnose\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: mach weiter wo ich gestern aufgehört hab -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"weiterschauen\",\"wann\":\"gestern\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: such mir was ähnliches wie naruto -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"empfehlungen\",\"aehnlich_wie\":\"Naruto\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: put on attack on titan in english -> {\"sprache\":\"en\",\"schritte\":[{\"tool\":\"oeffnen\",\"titel\":\"Attack on Titan\"},{\"tool\":\"fassung\",\"ton\":\"englisch\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: starte folge zwanzig (Fokus: Naruto, Läuft: nichts) -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"folge\",\"folge\":20,\"titel\":\"Naruto\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: geh zu minute zwölf -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"springen\",\"sekunden\":720}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: nimm das von der watchlist -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"watchlist\",\"aktion\":\"entfernen\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: heast wos hob i gestern gschaut -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"verlauf\",\"anzahl\":3}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: mach den fucking ton aus -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"wiedergabe\",\"aktion\":\"stumm\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: youtube startseite öffnen -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"anbieter\",\"name\":\"YouTube\",\"startseite\":true}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: such auf youtube nach lofi musik -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"anbieter\",\"name\":\"YouTube\",\"suche\":\"lofi musik\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: öffne den kanal domtendo -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"youtube_kanal\",\"name\":\"Domtendo\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: spiel das neueste video von gronkh -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"youtube_kanal\",\"name\":\"Gronkh\",\"neuestes\":true}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: mach es to auf -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"anbieter\",\"name\":\"S.to\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: öffne den verlauf -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"navigieren\",\"ziel\":\"verlauf\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: hey wie gehts dir -> {\"sprache\":\"de\",\"schritte\":[],\"antwort\":\"Mir geht's gut, danke! Soll ich dir was anmachen?\",\"frage\":\"\"}",
  "Satz: worum geht es in frieren -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"titel_info\",\"titel\":\"Frieren\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: lösch die wiedergabehistorie -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"aktion\",\"name\":\"verlauf_loeschen\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: gibts eine neue version von elfix -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"aktion\",\"name\":\"nach_updates_suchen\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: autoplay der folgen abschalten -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"einstellung\",\"name\":\"autoplay\",\"an\":false}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: synchronisier meine geräte -> {\"sprache\":\"de\",\"schritte\":[{\"tool\":\"aktion\",\"name\":\"geraete_abgleichen\"}],\"antwort\":\"\",\"frage\":\"\"}",
  "Satz: geh bitte buch mir einen flug -> {\"sprache\":\"de\",\"schritte\":[],\"antwort\":\"Das kann ELFIX nicht.\",\"frage\":\"\"}"
].join("\n");

function wannText(iso, jetzt) {
  const zeit = Date.parse(iso || "");
  if (!Number.isFinite(zeit)) return "";
  const heute = new Date(jetzt);
  heute.setHours(0, 0, 0, 0);
  const tage = Math.floor((heute.getTime() - new Date(zeit).setHours(0, 0, 0, 0)) / 86400000);
  const uhr = new Date(zeit).toTimeString().slice(0, 5);
  if (tage <= 0) return `heute ${uhr}`;
  if (tage === 1) return `gestern ${uhr}`;
  return `vor ${tage} Tagen`;
}

function tagVon(iso, jetzt) {
  const zeit = Date.parse(iso || "");
  if (!Number.isFinite(zeit)) return null;
  const heute = new Date(jetzt);
  heute.setHours(0, 0, 0, 0);
  return Math.floor((heute.getTime() - new Date(zeit).setHours(0, 0, 0, 0)) / 86400000);
}

function folgeText(eintrag) {
  if (!eintrag) return "";
  if (eintrag.staffel === 0 && eintrag.folge) return ` Film ${eintrag.folge}`;
  if (eintrag.staffel && eintrag.folge) return ` S${eintrag.staffel}F${eintrag.folge}`;
  return "";
}

/**
 * Der Kontext fuer einen Satz - knapp, weil jedes Token auf der GPU Zeit
 * kostet und der Hochrechner dieselbe Karte braucht.
 */
function kontextBauen({ satz, lage, fokus, kandidaten, verlauf, titel, vorlieben, gespraech, jetzt, anbieter }) {
  const zeilen = [];
  const datum = new Date(jetzt);
  zeilen.push(`Jetzt: ${datum.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "numeric" })} ${datum.toTimeString().slice(0, 5)}`);
  if (lage?.art) {
    const teile = [`${lage.titel || "?"}${folgeText(lage)}`];
    if (lage.art === "spieler") {
      if (lage.fassung) teile.push(`Fassung ${lage.fassung}${lage.fassungen?.length > 1 ? ` [${lage.fassungen.join(", ")}]` : ""}`);
      if (lage.hoster) teile.push(`Hoster ${lage.hoster}${lage.hosterliste?.length > 1 ? ` [${lage.hosterliste.map((h) => h.hoster).join(", ")}]` : ""}`);
      if (lage.untertitel) teile.push(`Untertitel ${lage.untertitel.aktiv || "aus"}${lage.untertitel.spuren?.length ? ` [${lage.untertitel.spuren.join(", ")}]` : ""}`);
      if (lage.upscaling) teile.push(`Upscaling ${lage.upscaling.an ? `an (${lage.upscaling.verfahren}, ${lage.upscaling.aufloesung}p)` : "aus"}`);
      teile.push(lage.laeuft ? "spielt" : "pausiert");
    } else {
      teile.push(lage.youtube ? `YouTube-Video${lage.kanal ? ` von ${lage.kanal}` : ""}, ${lage.laeuft ? "spielt" : "pausiert"}` : "Anbieterseite");
    }
    zeilen.push(`Läuft: ${teile.join(", ")}`);
  } else {
    zeilen.push("Läuft: nichts");
  }
  if (fokus?.titel) zeilen.push(`Fokus: ${fokus.titel}${folgeText(fokus)}`);
  if (kandidaten?.length) zeilen.push(`Letzte Treffer: ${kandidaten.map((k) => `${k.nummer} ${k.titel}`).join("; ")}`);
  if (verlauf?.length) {
    zeilen.push(`Zuletzt geschaut: ${verlauf.slice(0, 4).map((e) => `${e.titel}${folgeText(e)} (${wannText(e.zeit, jetzt)})`).join("; ")}`);
  }
  if (anbieter?.length) zeilen.push(`Anbieter: ${anbieter.slice(0, 12).join(", ")}`);
  if (titel?.length) zeilen.push(`Bekannte Titel: ${titel.slice(0, 30).join("; ")}`);
  if (vorlieben?.length) zeilen.push(`Vorlieben: ${vorlieben.join("; ")}`);
  if (gespraech?.length) {
    zeilen.push("Gespräch (alles schon erledigt, nicht wiederholen):");
    for (const zug of gespraech.slice(-ZUEGE)) {
      zeilen.push(`Nutzer: ${zug.satz} -> ${zug.schritte.map(schrittKurz).join(", ") || zug.antwort || "-"}`);
    }
  }
  zeilen.push(`Satz: ${satz}`);
  return zeilen.join("\n");
}

function schrittKurz(schritt) {
  const werte = Object.entries(schritt).filter(([n]) => n !== "tool" && n !== "merken" && n !== "vormerken")
    .map(([n, w]) => `${n}=${w}`).join(",");
  return `${schritt.tool}(${werte})`;
}

// --- Der Assistent ------------------------------------------------------------------------
/**
 * wege: alles aus sprachassistent.js, dazu
 *   kiAktiv()                 -> bool (eingeschaltet und Modell geladen)
 *   llm(nachrichten, schema)  -> Promise<{ daten, ms }>
 *   spielerLage()             -> Promise<lage|null>
 *   spielerTun(auftrag)       -> Promise<{ ok, grund, ... }>
 *   fassungSetzen(name, { merken }) -> Promise<{ ok, grund }>
 *   verlauf()                 -> [{ titel, staffel, folge, zeit, raum, id }]
 *   empfehlungen({ aehnlichWie, art }) -> Promise<[{ titel, grund, url, providerId, anbieter }]>
 *   diagnose()                -> Promise<{ befunde: [text], details: [text] }>
 *   watchlistSetzen({ titel, an }) -> Promise<{ ok, titel, gefunden }>
 *   navigieren(ziel), einstellungSetzen(name, an), nachFolgeAufhoeren(an),
 *   anbieter() -> [{ id, name, url }] (eingeschaltete Anbieter),
 *   anbieterOeffnen({ id, startseite, suche }) -> Promise<{ ok }>,
 *   spielerSchliessen(), upscalingEinstellen({ verfahren, aufloesung })
 *   vorlieben() / vorliebenSetzen(liste), gedaechtnisAn() -> bool
 *   zustand(phase, info)      -> Anzeige: zuhoeren|verstehen|verarbeiten|ausfuehren|antworten|bereit
 *   protokoll(text)
 */
function erstellen(wege) {
  const {
    sprache = () => "de",
    kiAktiv = () => false,
    llm = async () => { throw new Error("keine KI"); },
    spielerLage = async () => null,
    spielerTun = async () => ({ ok: false, grund: "nur-spieler" }),
    fassungSetzen = async () => ({ ok: false, grund: "nur-spieler" }),
    verlauf = () => [],
    empfehlungen = async () => [],
    automat = null,
    diagnose = async () => ({ befunde: [], details: [] }),
    watchlistSetzen = async () => ({ ok: false }),
    navigieren = () => {},
    anbieter: anbieterListe = () => [],
    anbieterOeffnen = async () => ({ ok: false }),
    anbieterAktuell = () => null,
    aktion: aktionWeg = async () => ({ ok: false }),
    watchparty: watchpartyWeg = async () => ({ ok: false, grund: "nicht-verfuegbar" }),
    youtubeVideo = async () => ({ ok: false, grund: "keine-seite" }),
    youtubeKanal = async () => ({ ok: false, grund: "kein-kanal" }),
    youtubeAktion = async () => ({ ok: false, grund: "keine-seite" }),
    // { offen, video, kanaele }: ist YouTube zu sehen, laeuft dort ein Video?
    youtubeStand = () => null,
    titelInfo = async () => null,

    einstellungSetzen = async () => ({ ok: false }),
    einstellungLesen = () => undefined,
    nachFolgeAufhoeren = async () => ({ ok: false }),
    spielerSchliessen = async () => ({ ok: false }),
    upscalingEinstellen = async () => ({ ok: false }),
    vorlieben = () => [],
    vorliebenSetzen = () => {},
    gedaechtnisAn = () => true,
    zustand = () => {},
    antworten = () => {},
    nachfragen = () => {},
    oeffnen = async () => {},
    auswahlZeigen = () => {},
    protokoll = () => {},
    llmFrist = 12000,
    jetzt = () => Date.now()
  } = wege;

  // Antworten sammeln, solange ein Plan laeuft - sonst redet jeder Schritt
  // fuer sich ("Naechste Folge" ... "Fassung Deutsch" ...).
  let sammler = null;
  function sagenRoh(satz, info = {}) {
    if (!satz) return;
    if (sammler) { sammler.push({ text: satz, ...info }); return; }
    antworten(satz, info);
  }
  const regeln = klassisch.erstellen({ ...wege, antworten: (satz, info) => sagenRoh(satz, info) });

  let gespraech = [];
  let fokus = null;
  let zuletztZug = 0;
  let bestaetigung = null; // { schritt, sprache, bis }
  let kiKandidaten = null; // { liste: [{ titel, url, providerId, anbieter }], zeit }
  let kiFrageVorher = null; // worauf der laufende Satz antwortet
  let kiFrage = null;      // die KI hat zurueckgefragt: der naechste Satz ist die Antwort

  // Die Titel der eigenen Ablage (Watchlist, Verlauf, Runden) - fuer die
  // Laut-Zuordnung. Einmal je Satz vorbereitet, nicht je Vergleich.
  let bibliothekStand = { zeit: -1, liste: [], eintraege: [] };
  let alternativen = [];
  function bibliothek() {
    if (bibliothekStand.zeit === zuletztZug && bibliothekStand.eintraege.length) return bibliothekStand;
    // Eintraege: "Titel" oder { titel, angefangen }. Angefangene bekommen in
    // der Laut-Zuordnung einen Vorsprung.
    const roh = [...(wege.bibliothek ? wege.bibliothek() : []),
      ...(wege.watchlist ? wege.watchlist() : []).map((e) => ({ titel: e.titel, angefangen: e.fortschritt === true }))];
    const jeTitel = new Map();
    for (const eintrag of roh) {
      const titel = typeof eintrag === "string" ? eintrag : eintrag?.titel;
      if (typeof titel !== "string" || !titel.trim()) continue;
      const angefangen = typeof eintrag === "object" && eintrag.angefangen === true;
      const bisher = jeTitel.get(titel);
      if (!bisher) jeTitel.set(titel, { titel, angefangen });
      else if (angefangen) bisher.angefangen = true;
    }
    const werte = [...jeTitel.values()].sort((a, b) => Number(b.angefangen) - Number(a.angefangen)).slice(0, 400);
    bibliothekStand = { zeit: zuletztZug, liste: werte.map((e) => e.titel),
      eintraege: werte.map((e) => ({ ...titelklang.vorbereiten(e.titel), angefangen: e.angefangen })) };
    return bibliothekStand;
  }

  /**
   * Ein gesagter (oder von der KI abgeschriebener) Titel auf einen Titel der
   * eigenen Ablage - "Blitz" ist Bleach, "Ragnar Crimson" ist Ragna Crimson.
   * Passt nichts sicher, bleibt der Titel, wie er war (dann sucht ELFIX).
   */
  function titelAufloesen(titel, satz = "") {
    const gesagt = String(titel || "").trim();
    if (!gesagt) return gesagt;
    // Zuerst der gesprochene Satz: das Modell waehlt aus den mitgeschickten
    // Titeln sonst gern einen aehnlich klingenden falschen (gemessen: "Yu Yu
    // zu Kaisen" -> Yu Yu Hakusho statt Jujutsu Kaisen).
    let ausSatz = satz ? titelklang.finden(satz, bibliothek().eintraege) : null;
    // Was Vosk gehoert hat, als zweite Meinung.
    for (const andere of satz ? alternativen : []) {
      if (ausSatz) break;
      ausSatz = titelklang.finden(andere, bibliothek().eintraege);
    }
    if (ausSatz) {
      if (ausSatz.titel !== gesagt) protokoll(`Titel "${gesagt}" -> "${ausSatz.titel}" (aus dem Satz, ${ausSatz.punkte.toFixed(2)})`);
      return ausSatz.titel;
    }
    const treffer = titelklang.finden(gesagt, bibliothek().eintraege);
    if (treffer && treffer.titel !== gesagt) protokoll(`Titel "${gesagt}" -> "${treffer.titel}" (${treffer.punkte.toFixed(2)})`);
    return treffer ? treffer.titel : gesagt;
  }

  function gespraechAufraeumen() {
    if (jetzt() - zuletztZug > GESPRAECH_MS) {
      gespraech = [];
      fokus = null;
      kiKandidaten = null;
      kiFrage = null;
    }
  }

  function zugMerken(satz, schritte, antwort) {
    zuletztZug = jetzt();
    gespraech.push({ satz: String(satz).slice(0, 160), schritte: schritte.map((s) => ({ ...s })), antwort: String(antwort || "").slice(0, 240) });
    if (gespraech.length > ZUEGE) gespraech.splice(0, gespraech.length - ZUEGE);
  }

  // Auf der Anbieterseite gibt es keinen Auftrag mit Titel. Dann der Titel
  // aus der Watchlist mit derselben Serienadresse, sonst der Teil der Adresse
  // ("black-clover" -> "Black Clover") - ohne ihn haette "setz das auf die
  // Watchlist" keinen Bezug.
  function titelZurAdresse(adresse) {
    const gelesen = folgenadresse.lesen(adresse);
    if (!gelesen?.slug) return "";
    const eintrag = (wege.watchlist ? wege.watchlist() : []).find((e) => folgenadresse.lesen(e.url || "")?.slug === gelesen.slug);
    if (eintrag?.titel) return eintrag.titel;
    return gelesen.slug.split("-").filter(Boolean).map((wort) => wort[0].toUpperCase() + wort.slice(1)).join(" ");
  }

  // Der ELFIX-Player und ein YouTube-Video lassen sich ganz steuern; andere
  // Anbieterseiten nur ueber Pause, Ton und Spulen.
  const steuerbar = (lage) => lage.art === "spieler" || lage.youtube === true;
  const gehtNicht = (lage) => (lage.youtube ? "ytNichtGeklappt" : "nurSpieler");

  async function lageLesen() {
    const grob = regeln && wege.wiedergabe ? wege.wiedergabe() : { art: "" };
    let lage = null;
    try { lage = grob?.art === "spieler" || grob?.youtube ? await spielerLage() : null; } catch { lage = null; }
    if (!grob?.art) return { art: "" };
    const gelesen = folgenadresse.lesen(grob.url || lage?.url || "");
    return {
      art: grob.art,
      url: grob.url || "",
      titel: lage?.titel || titelZurAdresse(grob.url || ""),
      staffel: lage?.staffel ?? gelesen?.staffel ?? null,
      folge: lage?.folge ?? gelesen?.folge ?? null,
      ...(lage || {}),
      art2: undefined
    };
  }

  // --- Ausfuehren -----------------------------------------------------------------
  function ergebnis(ok, schluessel, s, werte = {}, mehr = {}) {
    return { ok, text: schluessel ? text(schluessel, s, werte) : "", ...mehr };
  }

  async function werkzeugAusfuehren(schrittRoh, s, kontext) {
    let schritt = schrittRoh;
    // Titel aus der KI gehen ueber die Laut-Zuordnung (ausser bei oeffnen,
    // das es selbst tut).
    if (schritt.titel && ["weiterschauen", "folge", "watchlist"].includes(schritt.tool)) schritt = { ...schritt, titel: titelAufloesen(schritt.titel, kontext.satz) };
    if (schritt.aehnlich_wie) schritt = { ...schritt, aehnlich_wie: titelAufloesen(schritt.aehnlich_wie, kontext.satz) };
    const lage = kontext.lage;
    switch (schritt.tool) {
      case "wiedergabe": {
        // "stumm" schaltet um - "Ton an" bei hoerbarem Ton darf nicht stumm machen.
        const schon = schritt.aktion === "stumm" ? stummSchon(kontext.satz, lage) : "";
        if (schon) return ergebnis(true, schon === "an" ? "tonSchonAn" : "tonSchonAus", s);
        return { ok: true, klassisch: await regeln.ausfuehren({ absicht: schritt.aktion, sprache: s }) };
      }
      case "lautstaerke":
        if (schritt.aktion !== "setzen") return { ok: true, klassisch: await regeln.ausfuehren({ absicht: schritt.aktion, sprache: s }) };
        if (!steuerbar(lage)) return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        {
          const wert = Math.max(0, Math.min(100, Number(schritt.wert ?? 50)));
          const antwort = await spielerTun({ tun: "lautstaerke", wert });
          return antwort?.ok ? ergebnis(true, "lautstaerke", s, { wert }) : ergebnis(false, gehtNicht(lage), s);
        }
      case "spulen":
        return { ok: true, klassisch: await regeln.ausfuehren({ absicht: "spulen", richtung: schritt.richtung, sekunden: schritt.sekunden || null, sprache: s }) };
      case "springen": {
        if (!steuerbar(lage)) return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const antwort = await spielerTun({ tun: "stelle", sekunden: schritt.sekunden });
        return antwort?.ok ? ergebnis(true, "springen", s, { zeit: zeitText(schritt.sekunden) }) : ergebnis(false, gehtNicht(lage), s);
      }
      case "intro": {
        if (schritt.vormerken) {
          const antwort = await spielerTun({ tun: "intro", vormerken: true, folgeWechsel: true, alteUrl: kontext.urlVorher || "" });
          return ergebnis(true, antwort?.ok ? "introVorgemerkt" : "", s);
        }
        if (lage.art !== "spieler") return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const antwort = await spielerTun({ tun: "intro", vormerken: true });
        const schluessel = antwort?.ergebnis === "jetzt" ? "introJetzt" : antwort?.ergebnis === "vorgemerkt" ? "introVorgemerkt" : "introKeins";
        return ergebnis(antwort?.ergebnis !== "keins", schluessel, s);
      }
      case "folge":
        return folgeAusfuehren(schritt, s, kontext);
      case "oeffnen": {
        kiKandidaten = null;
        schritt = { ...schritt, titel: titelAufloesen(schritt.titel, kontext.satz) };
        const r = await regeln.ausfuehren({ absicht: "oeffnen", titel: schritt.titel, sprache: s });
        fokus = { titel: regeln.zuletztGeoeffnet?.titel || schritt.titel };
        return { ok: true, klassisch: r };
      }
      case "weiterschauen":
        return weiterschauenAusfuehren(schritt, s);
      case "auswahl": {
        if (kiKandidaten) {
          const k = kiKandidaten.liste[schritt.nummer - 1];
          if (!k) return ergebnis(false, "nichtVerstanden", s);
          await oeffnen({ art: "treffer", providerId: k.providerId, url: k.url, titel: k.titel });
          fokus = { titel: k.titel };
          return ergebnis(true, "", s, {}, { klassischText: befehle.antwort("oeffne", s, { titel: k.titel }) });
        }
        const r = await regeln.kandidatNehmen(schritt.nummer, {}, s);
        if (r?.getan === "keine-auswahl") return ergebnis(false, "nichtVerstanden", s);
        fokus = { titel: regeln.zuletztGeoeffnet?.titel || fokus?.titel || "" };
        return { ok: true, klassisch: r };
      }
      case "suchen":
        await regeln.ausfuehren({ absicht: "suche", text: schritt.text, sprache: s });
        return ergebnis(true, "sucheZeigt", s, { text: schritt.text });
      case "fassung":
        return fassungAusfuehren(schritt, s, lage);
      case "untertitel": {
        if (!steuerbar(lage)) return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const antwort = await spielerTun({ tun: "untertitel", an: schritt.an, sprache: schritt.sprache || "egal" });
        if (antwort?.grund === "keine-spuren") return ergebnis(false, "untertitelKeine", s);
        if (!antwort?.ok) return ergebnis(false, gehtNicht(lage), s);
        return schritt.an ? ergebnis(true, "untertitelAn", s, { name: antwort.name || "" }) : ergebnis(true, "untertitelAus", s);
      }
      case "hoster": {
        if (lage.art !== "spieler") return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const passend = (lage.hosterliste || []).filter((h) => !lage.fassung || h.fassung === lage.fassung);
        const ziel = hosterFinden(passend.length ? passend : lage.hosterliste, schritt.name);
        if (!ziel) return ergebnis(false, "hosterFehlt", s, { liste: liste([...new Set((passend.length ? passend : lage.hosterliste || []).map((h) => h.hoster))], s) });
        const antwort = await spielerTun({ tun: "hoster", adresse: ziel.adresse });
        return antwort?.ok ? ergebnis(true, "hoster", s, { name: ziel.hoster }) : ergebnis(false, antwort?.grund === "runde" ? "tempoGesperrt" : "nurSpieler", s);
      }
      case "tempo": {
        if (!steuerbar(lage)) return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const antwort = await spielerTun({ tun: "tempo", faktor: Number(schritt.faktor) });
        if (antwort?.grund === "runde") return ergebnis(false, "tempoGesperrt", s);
        return antwort?.ok ? ergebnis(true, "tempo", s, { faktor: String(schritt.faktor).replace(".", s === "de" ? "," : ".") }) : ergebnis(false, gehtNicht(lage), s);
      }
      case "upscaling":
        return upscalingAusfuehren(schritt, s);
      case "bild":
        return bildAusfuehren(schritt, s, lage);
      case "watchlist": {
        const titel = schritt.titel || lage.titel || fokus?.titel || "";
        if (!titel) return ergebnis(false, "nichtVerstanden", s);
        if (schritt.aktion === "entfernen") {
          bestaetigung = { schritt: { ...schritt, titel }, sprache: s, bis: jetzt() + BESTAETIGUNG_MS };
          return ergebnis(true, "bestaetigeEntfernen", s, { titel }, { frage: true });
        }
        const antwort = await watchlistSetzen({ titel, an: true });
        return antwort?.ok ? ergebnis(true, "watchlistAn", s, { titel: antwort.titel || titel }) : ergebnis(false, "watchlistFehlt", s, { titel });
      }
      case "verlauf": {
        const eintraege = (verlauf() || []).slice(0, schritt.anzahl || 3);
        if (!eintraege.length) return ergebnis(true, "verlaufLeer", s, {}, { auskunft: true });
        const teile = eintraege.map((e) => `${e.titel}${folgeText(e)}${e.raum ? ` (Watchparty ${raumName(e.raum)})` : ""}, ${wannText(e.zeit, jetzt())}`);
        if (eintraege[0]) fokus = { titel: eintraege[0].titel, staffel: eintraege[0].staffel, folge: eintraege[0].folge };
        return ergebnis(true, "verlauf", s, { liste: teile.join("; ") }, { auskunft: true });
      }
      case "was_laeuft": {
        if (!lage.art) return ergebnis(true, "nichtsLaeuft", s, {}, { auskunft: true });
        return ergebnis(true, "laeuft", s, { titel: lage.titel || "?", folge: lage.youtube && lage.kanal ? ` ${s === "de" ? "von" : "by"} ${lage.kanal}` : lage.staffel && lage.folge ? `, ${s === "de" ? "Staffel" : "season"} ${lage.staffel} ${s === "de" ? "Folge" : "episode"} ${lage.folge}` : "",
          fassung: lage.fassung ? `, ${lage.fassung}` : "" }, { auskunft: true });
      }
      case "empfehlungen":
        return empfehlungenAusfuehren(schritt, s);
      case "nochmal_drehen": {
        if (typeof automat !== "function") return ergebnis(false, "kannNicht", s);
        // Ohne vorherigen Automaten: dann eben die erste Runde.
        const wunsch = automatWunsch && jetzt() - automatWunsch.zeit < GESPRAECH_MS ? automatWunsch : { aehnlichWie: "", art: "" };
        return automatAusfuehren({ aehnlichWie: wunsch.aehnlichWie || "", art: wunsch.art || "" }, s);
      }
      case "diagnose": {
        const roh = await diagnose().catch(() => null);
        const stand = roh && Array.isArray(roh.befunde) ? roh : diagnoseBewerten(roh || { art: lage.art }, s);
        if (!stand.befunde?.length) return ergebnis(true, "diagnoseOk", s, { details: (stand.details || []).join(", ") || "–" }, { auskunft: true });
        return ergebnis(true, "diagnose", s, { befunde: stand.befunde.join(" ") }, { auskunft: true });
      }
      case "aktion": {
        const def = AKTIONEN.find((a) => a.id === schritt.name);
        if (!def) return ergebnis(false, "kannNicht", s);
        const titel = def.titel ? titelAufloesen(schritt.titel || lage.titel || fokus?.titel || "", kontext.satz) : "";
        if (def.titel && !titel) return ergebnis(false, "nichtVerstanden", s);
        if (def.bestaetigen && !schritt.bestaetigt) {
          bestaetigung = { schritt: { ...schritt, titel }, sprache: s, bis: jetzt() + BESTAETIGUNG_MS };
          return ergebnis(true, "aktionBestaetigen", s, { text: def.text + (titel ? ` – ${titel}` : "") }, { frage: true });
        }
        return aktionAusfuehren(def, titel, s);
      }
      case "watchparty":
        return watchpartyAusfuehren(schritt, s);
      case "qualitaet": {
        if (!steuerbar(lage)) return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
        const antwort = await spielerTun({ tun: "qualitaet", stufe: schritt.stufe });
        if (antwort?.grund === "eine-stufe") return ergebnis(false, "qualitaetKeine", s);
        if (!antwort?.ok) return ergebnis(false, "qualitaetFehlt", s, { liste: (antwort?.stufen || []).join(", ") || "–" });
        return ergebnis(true, "qualitaetGesetzt", s, { stufe: antwort.name || schritt.stufe });
      }
      case "youtube_video": {
        // Nur wer "Video" sagt, meint sicher keins der Kanaele.
        const nurVideo = /\b(?:video|clip)\w*\b/.test(befehle.flach(kontext.satz || ""));
        const antwort = await youtubeVideo({ nummer: schritt.nummer, titel: schritt.titel || "", kanalErlaubt: !nurVideo }).catch(() => null);
        if (antwort?.grund === "keine-seite") return ergebnis(false, "youtubeKeineSeite", s);
        if (antwort?.grund === "suche") return ergebnis(false, "youtubeSuche", s, { titel: schritt.titel || "" });
        if (antwort?.grund === "laedt-nicht") return ergebnis(false, "youtubeLaedtNicht", s);
        if (!antwort?.ok) return ergebnis(false, "youtubeKeinVideo", s);
        if (antwort.kanal) return ergebnis(true, "youtubeKanal", s, { name: antwort.kanal });
        return ergebnis(true, "youtubeVideo", s, { titel: antwort.titel || "" });
      }
      case "youtube_kanal": {
        const antwort = await youtubeKanal({ name: schritt.name || "", neuestes: schritt.neuestes === true, bereich: schritt.bereich || "" }).catch(() => null);
        if (antwort?.grund === "kein-kanal") return ergebnis(false, "youtubeKeinKanal", s);
        if (antwort?.grund === "suche") return ergebnis(false, "youtubeKanalFehlt", s, { name: schritt.name || "" });
        if (antwort?.grund === "kein-video") return ergebnis(false, "youtubeKeinVideo", s);
        if (!antwort?.ok) return ergebnis(false, "youtubeLaedtNicht", s);
        return antwort.titel ? ergebnis(true, "youtubeNeuestes", s, { name: antwort.name, titel: antwort.titel })
          : ergebnis(true, "youtubeKanal", s, { name: antwort.name });
      }
      case "youtube": {
        if (schritt.aktion === "konto") return ergebnis(false, "youtubeKonto", s);
        const antwort = await youtubeAktion(schritt.aktion).catch(() => null);
        if (antwort?.grund === "keine-seite") return ergebnis(false, "youtubeNichtOffen", s);
        if (antwort?.grund === "kein-video") return ergebnis(false, "nichtsLaeuft", s);
        return antwort?.ok ? ergebnis(true, `yt_${schritt.aktion}`, s) : ergebnis(false, "youtubeLaedtNicht", s);
      }
      case "titel_info": {
        // Aus echten Daten (Anbieter + AniList/TMDB), nie aus dem Modell:
        // gemessen 15.12.2026 erfand es "Bengus der Fisch ... ein lustiges
        // Anime mit einem Fisch-Helden" und blieb auf Nachfrage dabei.
        // Der gesagte Titel gilt: aus einem unbekannten machte das Modell
        // "Drachenzaehmen leicht gemacht 2".
        const gesagt = titelAusFrage(kontext.satz);
        const gesucht = gesagt || titelAufloesen(schritt.titel, kontext.satz) || schritt.titel;
        let info = null;
        try { info = await titelInfo(gesucht); } catch { info = null; }
        if (!info?.gefunden) return ergebnis(true, "titelUnbekannt", s, { titel: gesucht }, { auskunft: true });
        fokus = { titel: info.titel };
        if (!info.text) return ergebnis(true, "titelOhneDaten", s, { titel: info.titel, anbieter: info.anbieter || "" }, { auskunft: true });
        return ergebnis(true, "titelInfo", s, { titel: info.titel, text: info.text }, { auskunft: true });
      }
      case "navigieren":
        navigieren(schritt.ziel);
        // Eine Bestaetigung, sonst wurde aus dem leeren Text "Das habe ich
        // nicht verstanden" (gemeldet 15.12.2026: "oeffnet Watchlist, sagt
        // aber danach das habe ich nicht verstanden").
        return ergebnis(true, "navigiert", s, { ziel: (ANSICHT_NAME[s] || ANSICHT_NAME.de)[schritt.ziel] || schritt.ziel });
      case "anbieter": {
        const liste = anbieterListe() || [];
        const ziel = anbieterFinden(schritt.name, liste)?.anbieter
          || liste.find((a) => anbieterFlach(a.name) === anbieterFlach(schritt.name));
        if (!ziel) return ergebnis(false, "anbieterFehlt", s, { name: schritt.name });
        const suche = String(schritt.suche || "").trim();
        const antwort = await anbieterOeffnen({ id: ziel.id, startseite: schritt.startseite === true && !suche, suche });
        if (antwort && antwort.ok === false) return ergebnis(false, "anbieterFehlt", s, { name: ziel.name });
        return ergebnis(true, suche ? "anbieterSuche" : "anbieterOffen", s, { name: ziel.name, suche });
      }
      case "einstellung": {
        // Gegen den Katalog pruefen, dann ueber den Weg der Einstellungsseite
        // setzen; die App meldet den gespeicherten Wert zurueck.
        const geprueft = katalog.pruefen(schritt.name, { an: schritt.an, wert: schritt.wert, satz: kontext.satz, aktuell: einstellungLesen(schritt.name) });
        if (!geprueft.ok) {
          return geprueft.eintrag ? ergebnis(false, "einstellungWert", s, { name: geprueft.eintrag.name, erlaubt: geprueft.erlaubt })
            : ergebnis(false, "kannNicht", s);
        }
        let antwort = null;
        try { antwort = await einstellungSetzen(schritt.name, geprueft.wert); } catch { antwort = null; }
        if (!antwort?.ok) return ergebnis(false, antwort?.grund === "rtx-lizenz" ? "einstellungRtx" : "einstellungFehlt", s, { name: geprueft.eintrag.name });
        return ergebnis(true, "einstellung", s, { name: geprueft.eintrag.name,
          zustand: geprueft.eintrag.typ === "schalter" ? text(geprueft.wert ? "an" : "aus", s) : geprueft.anzeige });
      }
      case "nach_folge_aufhoeren": {
        const antwort = await nachFolgeAufhoeren(schritt.an);
        return antwort?.ok ? ergebnis(true, schritt.an ? "schluss" : "schlussAus", s) : ergebnis(false, "nichtsLaeuft", s);
      }
      case "player_schliessen": {
        const antwort = await spielerSchliessen();
        return antwort?.ok ? ergebnis(true, "geschlossen", s) : ergebnis(false, "nichtsLaeuft", s);
      }
      case "vorliebe": {
        if (!gedaechtnisAn()) return ergebnis(false, "kannNicht", s);
        const bisher = (vorlieben() || []).slice();
        if (schritt.aktion === "merken") {
          if (!bisher.includes(schritt.text)) bisher.push(schritt.text);
          vorliebenSetzen(bisher.slice(-20));
          return ergebnis(true, "gemerkt", s, { text: schritt.text });
        }
        // Kaum jemand sagt es woertlich noch einmal: es zaehlt, wie viele der
        // jetzt genannten Woerter im gemerkten Satz stehen.
        const worte = (x) => befehle.flach(x).split(" ").filter((wort) => wort.length > 3 && !/^(?:dass|schau\w*|gern\w*|lieb\w*|immer|meine?\w*|vorliebe\w*|gemerkt)$/.test(wort));
        const gesagt = worte(schritt.text);
        const trifft = (eintrag) => { const e = worte(eintrag); return gesagt.length > 0 && gesagt.filter((wort) => e.some((x) => x.startsWith(wort.slice(0, 6)))).length / gesagt.length >= 0.6; };
        const rest = bisher.filter((eintrag) => befehle.titelPunkte(schritt.text, eintrag) < 0.6 && !trifft(eintrag));
        if (rest.length === bisher.length) return ergebnis(false, "vergessenNichts", s);
        vorliebenSetzen(rest);
        return ergebnis(true, "vergessen", s, { text: schritt.text });
      }
      default:
        return ergebnis(false, "kannNicht", s);
    }
  }

  async function folgeAusfuehren(schritt, s, kontext) {
    const lage = kontext.lage;
    if (schritt.relativ !== undefined && !schritt.titel) {
      const n = schritt.relativ;
      if (n === 0) return ergebnis(true, "", s);
      if (n === 1 || n === -1) {
        return { ok: true, klassisch: await regeln.ausfuehren({ absicht: n === 1 ? "naechste" : "vorherige", sprache: s }) };
      }
      if (!lage.art) return ergebnis(false, "nichtsLaeuft", s);
      const jetzige = Number(lage.folge) || 0;
      const ziel = jetzige + n;
      if (!jetzige || ziel < 1 || (lage.folgenAnzahl && ziel > lage.folgenAnzahl)) return ergebnis(false, "folgeGrenze", s);
      const r = await regeln.ausfuehren({ absicht: "folge", staffel: lage.staffel || null, folge: ziel, titel: "", sprache: s });
      return { ok: r?.getan === "folge", klassisch: r, text: text(n > 0 ? "folgeRelativ" : "folgeZurueck", s, { n: Math.abs(n) }) };
    }
    const folge = schritt.folge || 1;
    const staffel = schritt.staffel ?? null;
    let titel = schritt.titel || "";
    // "Starte Folge 20" nach "Such Black Clover": die Serie aus dem Gespraech,
    // wenn gerade nichts laeuft (laeuft etwas, ist es die laufende).
    if (!titel && !lage.art && fokus?.titel) titel = fokus.titel;
    const r = await regeln.ausfuehren({ absicht: "folge", staffel, folge, titel, sprache: s });
    if (titel) fokus = { titel: regeln.zuletztGeoeffnet?.titel || titel, staffel, folge };
    return { ok: true, klassisch: r };
  }

  async function weiterschauenAusfuehren(schritt, s) {
    if (schritt.titel) {
      const r = await regeln.ausfuehren({ absicht: "weiterschauen", titel: schritt.titel, sprache: s });
      fokus = { titel: regeln.zuletztGeoeffnet?.titel || schritt.titel };
      return { ok: true, klassisch: r };
    }
    if (schritt.wann === "gestern" || schritt.wann === "heute") {
      const tag = schritt.wann === "gestern" ? 1 : 0;
      // Auch in der Watchparty Geschautes zaehlt - die Regeln oeffnen dann den
      // Eintrag mit dem juengsten Stand.
      const eintrag = (verlauf() || []).find((e) => tagVon(e.zeit, jetzt()) === tag);
      if (!eintrag) return ergebnis(false, "nichtsZumWeiterschauen", s);
      const r = await regeln.ausfuehren({ absicht: "weiterschauen", titel: eintrag.titel, sprache: s });
      fokus = { titel: eintrag.titel };
      return { ok: true, klassisch: r };
    }
    const r = await regeln.ausfuehren({ absicht: "weiterschauen", titel: "", sprache: s });
    fokus = { titel: regeln.zuletztGeoeffnet?.titel || "" };
    return { ok: true, klassisch: r };
  }

  async function fassungAusfuehren(schritt, s, lage) {
    if (lage.art !== "spieler") return ergebnis(false, lage.art ? "nurSpieler" : "nichtsLaeuft", s);
    const namen = lage.fassungen || [];
    const name = fassungFinden(namen, schritt);
    if (!name) {
      return ergebnis(false, namen.length === 1 ? "fassungEinzig" : "fassungFehlt", s, { liste: liste(namen, s) || "–" });
    }
    if (!schritt.merken && name === lage.fassung) return ergebnis(true, "fassung", s, { name });
    const antwort = await fassungSetzen(name, { merken: schritt.merken === true });
    if (antwort?.grund === "runde") return ergebnis(false, "tempoGesperrt", s);
    if (!antwort?.ok) return ergebnis(false, "nurSpieler", s);
    return ergebnis(true, schritt.merken ? "fassungGemerkt" : "fassung", s, { name });
  }

  async function upscalingAusfuehren(schritt, s) {
    const texte = { hinweisAn: befehle.antwort("upscalingAn", s), hinweisAus: befehle.antwort("upscalingAus", s) };
    if (schritt.verfahren || schritt.aufloesung) {
      const antwort = await upscalingEinstellen({ verfahren: schritt.verfahren,
        aufloesung: schritt.aufloesung ? (schritt.aufloesung === "auto" ? "auto" : Number(schritt.aufloesung)) : undefined, an: schritt.an });
      if (!antwort?.ok) return ergebnis(false, antwort?.grund === "rtx-lizenz" ? "" : "kannNicht", s,
        {}, antwort?.grund === "rtx-lizenz" ? { klassischText: befehle.antwort("upscalingLizenz", s) } : {});
      return ergebnis(true, "upscalingEinstellung", s, { verfahren: antwort.verfahren || schritt.verfahren || "",
        aufloesung: schritt.aufloesung && schritt.aufloesung !== "auto" ? `, ${schritt.aufloesung}p` : "" });
    }
    return { ok: true, klassisch: await regeln.ausfuehren({ absicht: "upscaling", an: schritt.an ?? null, sprache: s }), texte };
  }

  async function bildAusfuehren(schritt, s, lage) {
    const up = lage.upscaling || {};
    if (schritt.richtung === "weicher") {
      if (!up.an) return ergebnis(true, "bildWeicher", s);
      await regeln.ausfuehren({ absicht: "upscaling", an: false, sprache: s });
      return ergebnis(true, "bildWeicher", s);
    }
    if (!up.an) {
      await regeln.ausfuehren({ absicht: "upscaling", an: true, sprache: s });
      return ergebnis(true, "bildAn", s);
    }
    const aufloesung = Number(up.aufloesung) || 0;
    // "auto" (0) oder 1440p: eine Stufe hoeher geht noch.
    if (aufloesung < 2160) {
      const antwort = await upscalingEinstellen({ aufloesung: 2160 });
      if (antwort?.ok) return ergebnis(true, "bildHoeher", s, { aufloesung: 2160 });
    }
    return ergebnis(true, "bildMax", s, { verfahren: up.verfahren || "?", aufloesung: aufloesung || "?" });
  }

  // Der Vorschlags-Automat: drei Vorschlaege auf Walzen; "nochmal" dreht mit
  // denselben Wuenschen neu.
  let automatWunsch = null;
  async function automatAusfuehren(wunsch, s) {
    let ergebnisAutomat = null;
    try { ergebnisAutomat = await automat(wunsch); } catch { ergebnisAutomat = null; }
    const liste2 = (ergebnisAutomat?.walzen || []).filter((e) => e && e.titel && e.url && e.providerId);
    automatWunsch = { ...wunsch, zeit: jetzt() };
    if (!liste2.length) return ergebnis(true, "automatLeer", s, {}, { auskunft: true });
    kiKandidaten = { liste: liste2, zeit: jetzt() };
    return ergebnis(true, "automat", s, { liste: liste2.map((e, i) => `${i + 1} ${e.titel}`).join(", "), n: liste2.length }, { auskunft: true });
  }

  async function empfehlungenAusfuehren(schritt, s) {
    if (typeof automat === "function") {
      return automatAusfuehren({ aehnlichWie: schritt.aehnlich_wie || "", art: schritt.art && schritt.art !== "egal" ? schritt.art : "" }, s);
    }
    let liste2 = [];
    try {
      liste2 = await empfehlungen({ aehnlichWie: schritt.aehnlich_wie || "", art: schritt.art && schritt.art !== "egal" ? schritt.art : "" });
    } catch { liste2 = []; }
    liste2 = (Array.isArray(liste2) ? liste2 : []).filter((e) => e && e.titel && e.url && e.providerId).slice(0, 5);
    if (!liste2.length) return ergebnis(true, "keineEmpfehlungen", s, {}, { auskunft: true });
    kiKandidaten = { liste: liste2, zeit: jetzt() };
    auswahlZeigen({ frage: "", kandidaten: liste2.map((e, i) => ({ nummer: i + 1, titel: e.titel, anbieter: e.anbieter || e.grund || "", art: "empfehlung" })) });
    const kopf = schritt.aehnlich_wie ? text("aehnlichKopf", s, { titel: schritt.aehnlich_wie }) : text("empfehlungKopf", s);
    return ergebnis(true, "empfehlungen", s, { kopf, liste: liste2.map((e, i) => `${i + 1} ${e.titel}`).join(", "), n: liste2.length }, { auskunft: true });
  }

  /**
   * Was der Satz ueber Anbieter und Ansichten sagt, gilt vor der Wahl des
   * Modells:
   *  - Ein genannter Anbieter ("oeffne youtube") ist kein Titel, keine Suche
   *    ueber alle Anbieter und nicht die ELFIX-Startseite.
   *  - Ein Anbieter-Schritt ohne genannten Anbieter faellt weg.
   *  - "oeffne den Verlauf" oeffnet die Ansicht statt eine Auskunft zu geben.
   */
  function planAnbieterUndAnsicht(schritte, satz) {
    // "nimm das erste" auf einer YouTube-Liste, ohne dass Treffer genannt
    // wurden: das Video, nicht ein Eintrag einer Auswahl, die es nicht gibt.
    if (!kiKandidaten && !regeln.letzteKandidaten?.length && /youtube/i.test(`${anbieterAktuell()?.name || ""} ${anbieterAktuell()?.url || ""}`)) {
      schritte = schritte.map((x) => (x.tool === "auswahl" ? { tool: "youtube_video", nummer: x.nummer } : x));
    }
    let genannt = anbieterFinden(satz, anbieterListe());
    // Ist eine Anbieterseite offen, gilt sie als genannt, wenn der Schritt
    // sie meint (gemessen: "Oeffne <Videotitel> Video" auf YouTube verlor den
    // Anbieter und wurde eine Titelsuche).
    const aktuell = genannt ? null : anbieterAktuell();
    if (aktuell) {
      const flachSatz = befehle.flach(satz);
      const imSatz = (text) => {
        const worte = befehle.flach(text).split(" ").filter((w) => w.length > 2);
        return worte.length > 0 && worte.filter((w) => flachSatz.includes(w)).length / worte.length >= 0.6;
      };
      const schritt = schritte.find((x) => x.tool === "anbieter" && (anbieterFlach(x.name) === anbieterFlach(aktuell.name) || anbieterFinden(x.name, [aktuell])));
      const titelSchritt = schritte.find((x) => x.tool === "oeffnen" || x.tool === "suchen");
      if (schritt && (!schritt.suche || imSatz(schritt.suche))) {
        genannt = { anbieter: aktuell, startseite: schritt.startseite === true && /start|home|haupt/.test(flachSatz), suche: schritt.suche || "" };
      } else if (titelSchritt && /\bvideo|\bclip/.test(flachSatz) && imSatz(titelSchritt.titel || titelSchritt.text || "")) {
        genannt = { anbieter: aktuell, startseite: false, suche: titelSchritt.titel || titelSchritt.text };
      }
    }
    const titel = titelklang.finden(satz, bibliothek().eintraege);
    // Ein Titel der eigenen Ablage, der nicht selbst der Anbieter ist
    // ("oeffne Bleach auf Aniworld"), bleibt ein Oeffnen.
    // Steckt der Titel nur in einem laengeren Suchtext ("They Put Iron Man into
    // Smash" bei "Iron Man" in der Mediathek), ist die Suche gemeint.
    const woerter = (text) => befehle.flach(text).split(" ").filter(Boolean).length;
    const nurTeil = Boolean(titel && genannt?.suche) && woerter(genannt.suche) >= woerter(titel.titel) + 2;
    const titelStatt = titel && !nurTeil && (!genannt || anbieterFlach(titel.titel) !== anbieterFlach(genannt.anbieter.name));
    let liste = schritte.filter((schritt) => schritt.tool !== "anbieter" || genannt);
    if (genannt && !titelStatt) {
      const schritt = { tool: "anbieter", name: genannt.anbieter.name, ...(genannt.startseite ? { startseite: true } : {}),
        ...(genannt.suche ? { suche: genannt.suche } : {}) };
      const falsch = (x) => x.tool === "oeffnen" || x.tool === "suchen"
        || (x.tool === "navigieren" && (x.ziel === "start" || x.ziel === "suche"));
      const vorhanden = liste.find((x) => x.tool === "anbieter");
      if (vorhanden) {
        // Die KI hat den Anbieter erkannt; Suche und Startseite nimmt sie,
        // wenn sie im Satz stehen.
        const suche = vorhanden.suche && genannt.suche ? vorhanden.suche : genannt.suche;
        liste = liste.filter((x) => !falsch(x)).map((x) => (x === vorhanden
          ? { ...schritt, ...(suche ? { suche } : {}), name: genannt.anbieter.name } : x));
      } else if (liste.some(falsch)) {
        liste = [schritt, ...liste.filter((x) => !falsch(x))];
      } else if (!liste.length) {
        // Ohne Plan nur bei einem Befehl ("oeffne youtube", "youtube") - "was
        // ist eigentlich youtube" ist Plaudern und oeffnet nichts.
        const flach = befehle.flach(satz);
        const kurz = flach.split(" ").filter(Boolean).length <= 3;
        if (START_VERB.test(flach) || ANSICHT_VERB.test(flach) || genannt.suche || kurz) liste = [schritt];
      }
    }
    const ansicht = ansichtImSatz(satz);
    if (ansicht && !genannt) {
      const auskunft = (x) => x.tool === "verlauf" || x.tool === "empfehlungen" || x.tool === "was_laeuft";
      if (!liste.length || liste.every(auskunft)) liste = [{ tool: "navigieren", ziel: ansicht }];
    }
    return liste;
  }

  /** Der Plan der KI, an Satz, Anbieter und offenem YouTube geprueft. */
  function planAmSatz(schritte, satz) {
    const plan = planAnbieterUndAnsicht(planBelegen(wiederholungenWeg(schritte, satz, gespraech), satz), satz);
    const stand = youtubeStand() || {};
    return youtubeSteuern.wunsch(plan, satz, {
      offen: stand.offen === true, video: stand.video === true, kanaele: stand.kanaele || [],
      genannt: /tube/i.test(anbieterFinden(satz, anbieterListe())?.anbieter?.name || ""),
      titel: titelklang.finden(satz, bibliothek().eintraege)?.titel || ""
    });
  }

  /**
   * Zwei Faelle, in denen das Modell beim Folgenwechsel daneben lag (E2E,
   * 16.12.2026):
   *  - "weiter" (pausiert) wurde "naechste Folge" - ein blosses "weiter" ist
   *    Fortsetzen.
   *  - "nein, ich meinte nur eine Folge weiter" nach "zwei Folgen weiter"
   *    sprang noch einmal: eine Korrektur verrechnet den vorigen Sprung.
   */
  function folgeKorrigieren(schritte, satz) {
    const flach = befehle.flach(satz);
    // "Black Clover Staffel 2 Folge 4", und das Modell laesst den Titel weg:
    // dann suchte ELFIX die Folge beim gerade offenen Film (E2E, 22.12.2026).
    // Steht vor der Staffel ein anderer Titel der Mediathek, gilt der.
    const davor = flach.split(/\b(?:staffel|season|folge|episode)\b/)[0];
    if (davor !== flach && schritte.some((x) => x.tool === "folge" && !x.titel && x.relativ === undefined)
      && !schritte.some((x) => TITELSCHRITT(x) && x.titel)) {
      const genannt = titelklang.finden(davor, bibliothek().eintraege, { schwelle: 0.85 })?.titel || "";
      const laeuft = titelZurAdresse((wege.wiedergabe ? wege.wiedergabe() : {})?.url || "");
      if (genannt && !(laeuft && titelklang.punkte(genannt, laeuft) >= 0.85)) {
        schritte = schritte.map((x) => (x.tool === "folge" && !x.titel && x.relativ === undefined ? { ...x, titel: genannt } : x));
      }
    }
    if (WEITER_ALLEIN.test(flach)) {
      return schritte.map((x) => (x.tool === "folge" && x.relativ !== undefined && !x.titel ? { tool: "wiedergabe", aktion: "abspielen" } : x));
    }
    if (!KORREKTUR.test(flach)) return schritte;
    const vorher = gespraech.length && jetzt() - zuletztZug < GESPRAECH_MS ? gespraech[gespraech.length - 1] : null;
    const alt = vorher?.schritte?.find((x) => x.tool === "folge" && typeof x.relativ === "number" && !x.titel);
    if (!alt) return schritte;
    return schritte.map((x) => (x.tool === "folge" && typeof x.relativ === "number" && !x.titel
      ? { ...x, relativ: x.relativ - alt.relativ } : x)).filter((x) => !(x.tool === "folge" && x.relativ === 0));
  }

  /**
   * Eine freie Antwort des Modells (schritte []) pruefen: beschreibt sie
   * einen Titel oder schlaegt sie welche vor, kommt das stattdessen aus den
   * echten Werkzeugen. -> Ersatzschritt oder null.
   */
  function antwortPruefen(antwort, satz) {
    const a = befehle.flach(antwort);
    const flach = befehle.flach(satz);
    if (anbieterFinden(satz, anbieterListe())) return null;
    if (EMPFEHLUNG_ANTWORT.test(a) || (VORSCHLAG.test(flach) && !TITEL_FRAGE.test(flach))) return { tool: "empfehlungen", art: "egal" };
    const titel = titelAusFrage(satz);
    if (titel && (TITEL_FRAGE.test(flach) || BESCHREIBUNG.test(a))) return { tool: "titel_info", titel };
    return null;
  }

  function titelAusFrage(satz) {
    const eigen = titelklang.finden(satz, bibliothek().eintraege);
    if (eigen) return eigen.titel;
    let rest = String(satz || "").replace(/[?!.]+$/g, "")
      .replace(/^(?:hey\s+)?(?:elfix[,\s]+)?(?:sag\s+mal[,\s]+|weißt\s+du[,\s]+|weisst\s+du[,\s]+)?(?:worum\s+geht(?:'?s|\s+es)\s+(?:in|bei)|um\s+was\s+geht(?:'?s|\s+es)\s+(?:in|bei)|was\s+ist(?:\s+eigentlich)?|wer\s+ist|lohnt\s+sich|ist|kennst\s+du|erzähl\s+(?:mir\s+)?(?:was\s+)?(?:über|von)|erzaehl\s+(?:mir\s+)?(?:was\s+)?(?:ueber|von)|what\s+is|what's|tell\s+me\s+about|is)\s+/i, "")
      .replace(/\s+(?:gut|eigentlich|so|denn|überhaupt|ueberhaupt|good|worth\s+it|any\s+good)$/i, "").trim();
    rest = rest.replace(/^(?:den|die|das|der|the)\s+(?:anime|film|serie|series|movie|show)\s+/i, "").trim();
    if (!rest || rest === satz.trim() || rest.split(/\s+/).length > 7) return "";
    if (/^(?:ein|eine|einen|der|die|das|es|du|ich|mein|dein|the|a|an|it|you)\b/i.test(rest)) return "";
    return rest;
  }

  async function aktionAusfuehren(def, titel, s) {
    let antwort = null;
    try { antwort = await aktionWeg({ name: def.id, titel }); } catch (fehler) { antwort = { ok: false, text: String(fehler?.message || fehler) }; }
    if (antwort?.grund === "titel") return ergebnis(false, "aktionTitelFehlt", s, { titel });
    if (!antwort?.ok) return ergebnis(false, "aktionFehlt", s, { text: antwort?.text || def.text });
    return ergebnis(true, "aktionOk", s, { text: antwort.text || def.text });
  }

  async function watchpartyAusfuehren(schritt, s) {
    let antwort = null;
    try { antwort = await watchpartyWeg({ aktion: schritt.aktion, raum: schritt.raum || "", titel: schritt.titel || "" }); } catch { antwort = null; }
    const g = antwort?.grund || "";
    if (g === "aus") return ergebnis(false, "wpAus", s);
    if (g === "kein-raum") return ergebnis(false, "wpKeinRaum", s);
    if (g === "raum-waehlen") return ergebnis(false, "wpRaumWaehlen", s, { raeume: (antwort.raeume || []).join(", ") }, { frage: true });
    if (g === "nichts-offen") return ergebnis(false, "wpNichtsOffen", s);
    if (g === "kein-titel") return ergebnis(false, "wpKeinTitel", s, { raum: antwort.raum || "" });
    if (g === "nicht-dabei") return ergebnis(false, "wpNichtDabei", s);
    if (!antwort?.ok) return ergebnis(false, "aktionFehlt", s, { text: antwort?.text || "Watchparty" });
    if (schritt.aktion === "status") return ergebnis(true, "wpStatus", s, { liste: antwort.text || "" }, { auskunft: true });
    if (schritt.aktion === "teilen") return ergebnis(true, "wpGeteilt", s, { raum: antwort.raum, titel: antwort.titel || "" });
    if (schritt.aktion === "beitreten") { fokus = { titel: antwort.titel }; return ergebnis(true, "wpBeigetreten", s, { raum: antwort.raum, titel: antwort.titel || "" }); }
    return ergebnis(true, "wpVerlassen", s, { titel: antwort.titel || "" });
  }

  /** Einen geprueften Plan ausfuehren und eine einzige Antwort geben. */
  async function planAusfuehren(planRoh, satz, quelle) {
    // Erst aussortieren, was der Satz nicht hergibt - dann sieht die Rettung
    // unten, ob ueberhaupt etwas Brauchbares uebrig ist.
    let plan = { ...planRoh, schritte: planAmSatz(planRoh.schritte, satz) };
    plan = { ...plan, schritte: folgeKorrigieren(werteAusSatz(plan.schritte, satz), satz) };
    const gewuenscht = wuenscheImSatz(plan.schritte, satz, (x) => titelklang.finden(x, bibliothek().eintraege)?.titel || "");
    if (JSON.stringify(gewuenscht) !== JSON.stringify(plan.schritte)) {
      protokoll(`Aus dem Satz: ${gewuenscht.map(schrittKurz).join(", ")}`);
      plan = { ...plan, schritte: gewuenscht, antwort: "", frage: "" };
    }
    const s = spracheErkennen(satz, sprache());
    // Eine Bestaetigung des Modells in der falschen Sprache wird nicht
    // gesagt - dann sprechen die Ergebnisse der Schritte fuer sich.
    if (plan.antwort && plan.sprache !== s) plan = { ...plan, antwort: "" };
    const flachSatz = befehle.flach(satz);
    // Das Modell hat etwas geplant, wovon im Satz nichts steht: auch das ist Gerede.
    const erfunden = planRoh.schritte.length > 0 && !plan.schritte.length;
    const wort = plan.antwort || plan.frage;
    const aufforderung = flachSatz.replace(VORREDE, "");
    const nebenbei = ["weckwort", "nachfrage"].includes(quelle) && !plan.schritte.length && (wort || erfunden || quelle === "nachfrage") && !(kiFrageVorher && !kiFrageVorher.plauderei)
      && !/\?\s*$/.test(satz) && !GERICHTET.test(flachSatz) && !FRAGT.test(flachSatz) && !FRAGE_VORN.test(flachSatz) && !TITEL_FRAGE.test(flachSatz) && !VORSCHLAG.test(flachSatz)
      && !START_VERB.test(flachSatz.replace(ERZAEHLT, " "))
      && !FORDERT.test(aufforderung) && !BEFEHLSVERB.test(aufforderung.split(" ")[0])
      && !aktionImSatz(satz) && !MAG_NICHT.test(flachSatz) && !titelklang.finden(satz, bibliothek().eintraege);
    if (nebenbei) {
      protokoll("Nicht an ELFIX gerichtet - keine Antwort");
      zustand("bereit");
      return { getan: "nichts" };
    }
    if (plan.frage) {
      kiFrage = { bis: jetzt() + 20000 };
      zugMerken(satz, [], plan.frage);
      zustand("antworten", { text: plan.frage });
      antworten(plan.frage, { art: "frage", sprache: s, quelle });
      nachfragen();
      return { getan: "ki-frage", frage: plan.frage };
    }
    // Hat das Modell nichts geplant, steht aber "oeffne/starte/spiel ..." mit
    // einem Titel der eigenen Ablage im Satz, ist das ein Oeffnen. Gemessen:
    // "kannst du Frieren starten" las das Modell als Verb "frieren".
    if (!plan.schritte.length && !plan.frage && START_VERB.test(befehle.flach(satz))) {
      const titelImSatz = titelklang.finden(satz, bibliothek().eintraege);
      if (titelImSatz) plan = { ...plan, schritte: [{ tool: "oeffnen", titel: titelImSatz.titel }], antwort: "" };
    }
    // Freie Antworten ueber Titel oder mit Vorschlaegen kommen aus dem Modell
    // und koennen erfunden sein - dann statt der Antwort das echte Werkzeug.
    if (!plan.schritte.length && plan.antwort) {
      const ersatz = antwortPruefen(plan.antwort, satz);
      if (ersatz) { protokoll(`Freie Antwort ersetzt durch ${ersatz.tool}: "${plan.antwort.slice(0, 80)}"`); plan = { ...plan, schritte: [ersatz], antwort: "" }; }
    }
    if (!plan.schritte.length && !plan.antwort) {
      const titelFrage = TITEL_FRAGE.test(befehle.flach(satz)) && !anbieterFinden(satz, anbieterListe()) ? titelAusFrage(satz) : "";
      const ersatz = titelFrage ? { tool: "titel_info", titel: titelFrage } : aktionImSatz(satz);
      if (ersatz) plan = { ...plan, schritte: [ersatz] };
    }
    // Zum offenen Automaten: "gefaellt mir alles nicht" heisst neu drehen.
    if (typeof automat === "function" && automatWunsch && jetzt() - automatWunsch.zeit < 180000 && MAG_NICHT.test(befehle.flach(satz))) {
      plan = { ...plan, schritte: [{ tool: "nochmal_drehen" }], antwort: "" };
    }
    // "Starten" ohne laufende Wiedergabe: der zuletzt geoeffnete Titel.
    if (!plan.schritte.length && STARTEN_ALLEIN.test(befehle.flach(satz)) && fokus?.titel) {
      const lageJetzt = await lageLesen();
      if (!lageJetzt.art) plan = { ...plan, schritte: [{ tool: "weiterschauen", titel: fokus.titel }], antwort: "" };
    }
    if (!plan.schritte.length) {
      const satzAntwort = plan.antwort || text("nichtVerstanden", s);
      zugMerken(satz, [], satzAntwort);
      zustand("antworten", { text: satzAntwort });
      // Die KI redet (Smalltalk, Wissensfrage): keine Fehlermeldung. Endet
      // sie mit einer Rueckfrage, hoert ELFIX einmal ohne Weckwort zu.
      const gespraech = Boolean(plan.antwort) && !/kann elfix nicht|elfix can.?t|kann ich nicht/i.test(plan.antwort);
      const rueckfrage = gespraech && /\?\s*$/.test(plan.antwort);
      antworten(satzAntwort, { art: rueckfrage ? "frage" : gespraech ? "gespraech" : "hinweis", sprache: s, quelle });
      if (rueckfrage) { kiFrage = { bis: jetzt() + 20000, plauderei: true }; nachfragen(); }
      return { getan: gespraech ? "ki-gespraech" : "ki-nichts", antwort: satzAntwort };
    }
    const geordnet = planOrdnen(plan.schritte);
    if (!geordnet.length) {
      const nichts = text("nichtVerstanden", s);
      zugMerken(satz, [], nichts);
      zustand("antworten", { text: nichts });
      antworten(nichts, { art: "hinweis", sprache: s, quelle });
      return { getan: "ki-nichts", antwort: nichts };
    }
    zustand("ausfuehren", { schritte: geordnet.map(schrittKurz) });
    const kontext = { lage: await lageLesen(), satz };
    kontext.urlVorher = kontext.lage.url || "";
    const ergebnisse = [];
    sammler = [];
    let frage = false;
    try {
      let geoeffnet = false;
      for (const schritt of geordnet) {
        let r;
        const vorher = sammler.length;
        // "oeffne Bleach und mach Vollbild": der zweite Schritt braucht den
        // Player, der gerade erst startet (gemessen: "Gerade laeuft nichts").
        // Lief vorher schon etwas, meldet sich zuerst noch der alte Player -
        // deshalb zaehlt erst die neue Folge mit bekannter Laenge.
        // Laedt der Player noch (langsamer Hoster), gibt es keine Stelle zum
        // Springen - das hiess faelschlich "geht nur im ELFIX-Player".
        const laedt = kontext.lage.art === "spieler" && kontext.lage.dauer !== undefined && !(kontext.lage.dauer > 0)
          && ["springen", "spulen", "untertitel", "qualitaet"].includes(schritt.tool);
        if (laedt && !geoeffnet) kontext.urlVorher = "";
        if ((geoeffnet || laedt) && (BRAUCHT_PLAYER.has(schritt.tool) || (schritt.tool === "watchparty" && schritt.aktion === "teilen"))) {
          const steht = (lage, i) => steuerbar(lage) && (lage.dauer === undefined || lage.dauer > 0)
            && (!kontext.urlVorher || lage.url !== kontext.urlVorher || i >= 6);
          for (let i = 0; i < 30 && !steht(kontext.lage, i); i += 1) {
            await new Promise((fertig) => setTimeout(fertig, 500));
            kontext.lage = await lageLesen();
          }
          geoeffnet = false;
        }
        try {
          r = await werkzeugAusfuehren(schritt, s, kontext);
        } catch (fehler) {
          protokoll(`KI-Schritt ${schritt.tool} gescheitert: ${fehler?.message || fehler}`);
          r = ergebnis(false, "kannNicht", s);
        }
        ergebnisse.push({ schritt, ...r, regelTexte: sammler.slice(vorher).filter((e) => e.art !== "laeuft").map((e) => e.text) });
        if (r.frage) { frage = true; break; }
        // Was ein Schritt veraendert, sieht der naechste.
        if (["folge", "oeffnen", "weiterschauen", "auswahl", "fassung", "hoster"].includes(schritt.tool)) {
          kontext.lage = await lageLesen();
        }
        if (["oeffnen", "weiterschauen", "auswahl"].includes(schritt.tool) || (schritt.tool === "folge" && schritt.titel)
          || (r.ok !== false && (schritt.tool === "youtube_video" || (schritt.tool === "youtube_kanal" && schritt.neuestes)))) geoeffnet = true;
      }
    } finally {
      const gesammelt = sammler;
      sammler = null;
      kontext.gesammelt = gesammelt;
    }
    // Die eine Antwort: Auskuenfte und Fehler aus echten Daten; sonst die
    // Bestaetigung des Modells, sonst die der Regeln.
    const auskuenfte = ergebnisse.filter((e) => e.auskunft && e.text).map((e) => e.text);
    const fehler = ergebnisse.filter((e) => e.ok === false && e.text).map((e) => e.text);
    const fragen = ergebnisse.filter((e) => e.frage && e.text).map((e) => e.text);
    const regelHinweise = (kontext.gesammelt || []).filter((e) => e.art === "hinweis" || e.art === "frage" || e.art === "auswahl").map((e) => e.text);
    const regelFragen = (kontext.gesammelt || []).filter((e) => e.art === "frage");
    let art = "ok";
    let endtext;
    if (fragen.length) { endtext = fragen.join(" "); art = "frage"; }
    else if (regelFragen.length) { endtext = [...fehler, ...regelFragen.map((e) => e.text)].join(" "); art = "frage"; }
    else if (fehler.length || regelHinweise.length) {
      const gelungen = ergebnisse.filter((e) => e.ok !== false && e.text && !e.auskunft).map((e) => e.text);
      endtext = [...gelungen, ...fehler, ...regelHinweise, ...auskuenfte].join(". ").replace(/\.\./g, ".");
      art = "hinweis";
    } else if (auskuenfte.length) { endtext = auskuenfte.join(" "); art = "auskunft"; }
    else {
      // Die Bestaetigung kommt aus dem, was wirklich passiert ist - Schritt
      // fuer Schritt, ohne Doppelungen ("Naechste Folge in Deutsch" schliesst
      // "Naechste Folge" schon ein).
      const teile = [];
      for (const e of ergebnisse) {
        for (const satz of [e.text || e.klassischText, ...(e.regelTexte || [])]) {
          if (!satz) continue;
          const klein = satz.toLowerCase();
          if (teile.some((t) => t.toLowerCase().includes(klein))) continue;
          for (let i = teile.length - 1; i >= 0; i -= 1) if (klein.includes(teile[i].toLowerCase())) teile.splice(i, 1);
          teile.push(satz);
        }
      }
      // Alles ausgefuehrt, nur ohne eigenen Text: dann nicht behaupten, es sei
      // nichts verstanden worden.
      endtext = teile.join(". ") || plan.antwort || text(ergebnisse.length ? "erledigt" : "nichtVerstanden", s);
    }
    zugMerken(satz, geordnet, endtext);
    zustand("antworten", { text: endtext });
    antworten(endtext, { art, sprache: s, quelle });
    if (art === "frage") nachfragen();
    return { getan: "ki-plan", schritte: geordnet, ergebnisse: ergebnisse.map((e) => ({ tool: e.schritt.tool, ok: e.ok !== false })), antwort: endtext };
  }

  async function kiFragen(satz) {
    const lage = await lageLesen();
    const eintraege = (verlauf() || []).slice(0, 8);
    const titel = [...new Set([...eintraege.map((e) => e.titel), ...bibliothek().liste])].slice(0, 50);
    const kandidaten = kiKandidaten
      ? kiKandidaten.liste.map((e, i) => ({ nummer: i + 1, titel: e.titel }))
      : regeln.letzteKandidaten;
    const inhalt = kontextBauen({ satz, lage, fokus: fokus || (lage.titel ? { titel: lage.titel, staffel: lage.staffel, folge: lage.folge } : null),
      kandidaten, verlauf: eintraege, titel, vorlieben: gedaechtnisAn() ? vorlieben() : [], gespraech, jetzt: jetzt(),
      anbieter: (anbieterListe() || []).map((a) => a.name).filter(Boolean) });
    const nachrichten = [{ role: "system", content: SYSTEM }, { role: "user", content: inhalt }];
    const antwort = await Promise.race([
      llm(nachrichten, ANTWORT_SCHEMA),
      new Promise((_ok, fehler) => setTimeout(() => fehler(Object.assign(new Error("KI-Zeitlimit"), { frist: true })), llmFrist))
    ]);
    const plan = planPruefen(antwort?.daten);
    protokoll(`KI ${antwort?.ms ?? "?"} ms: "${satz}" -> ${plan.schritte.map(schrittKurz).join(", ") || plan.frage || plan.antwort}${plan.verworfen ? ` (${plan.verworfen} verworfen)` : ""}`);
    return { plan, ms: antwort?.ms };
  }

  async function bestaetigungBeantworten(satz) {
    const offen = bestaetigung;
    bestaetigung = null;
    const flach = befehle.flach(satz);
    const s = offen.sprache;
    if (JA.test(flach) && offen.schritt.tool === "aktion") {
      const def = AKTIONEN.find((a) => a.id === offen.schritt.name);
      const r = def ? await aktionAusfuehren(def, offen.schritt.titel || "", s) : ergebnis(false, "kannNicht", s);
      zustand("antworten", { text: r.text });
      antworten(r.text, { art: r.ok ? "ok" : "hinweis", sprache: s });
      return { getan: r.ok ? "aktion" : "aktion-fehlgeschlagen" };
    }
    if (JA.test(flach)) {
      const antwort = await watchlistSetzen({ titel: offen.schritt.titel, an: false });
      const t = antwort?.ok ? text("watchlistAus", s, { titel: antwort.titel || offen.schritt.titel })
        : text("watchlistFehlt", s, { titel: offen.schritt.titel });
      zustand("antworten", { text: t });
      antworten(t, { art: antwort?.ok ? "ok" : "hinweis", sprache: s });
      return { getan: antwort?.ok ? "entfernt" : "nicht-gefunden" };
    }
    if (NEIN.test(flach)) {
      const t = text("abgebrochen", s);
      antworten(t, { art: "ok", sprache: s });
      return { getan: "abgebrochen" };
    }
    return null;
  }

  return {
    /** Ein Satz aus der Erkennung: { text, roh, quelle }. */
    async verarbeiten(ereignis) {
      const satz = String(ereignis?.roh || ereignis?.text || "").trim();
      const quelle = ereignis?.quelle || "";
      if (!satz) return { getan: "nichts" };
      // "hm", "aeh" ohne offene Frage ist nichts, worauf man antwortet (nachts
      // begann ELFIX nach einem "hm" zu plaudern, 17.12.2026).
      // Dasselbe gilt fuer ein "ja mach", wenn gar nichts gefragt war.
      const nichtsOffen = !(bestaetigung && jetzt() <= bestaetigung.bis) && !(kiFrage && jetzt() <= kiFrage.bis)
        && !(regeln.offen && jetzt() <= regeln.offen.bis);
      if (nichtsOffen && (FUELLLAUT.test(befehle.flach(satz)) || JA.test(befehle.flach(satz)))) {
        zustand("bereit");
        return { getan: "nichts" };
      }
      alternativen = typeof ereignis?.vosk === "string" && ereignis.vosk.trim() && ereignis.vosk.trim() !== satz ? [ereignis.vosk.trim()] : [];
      gespraechAufraeumen();
      zustand("verstehen", { satz });

      if (bestaetigung && jetzt() <= bestaetigung.bis) {
        const antwort = await bestaetigungBeantworten(satz);
        if (antwort) { zustand("bereit"); return antwort; }
      }
      bestaetigung = null;

      const s = sprache();
      const absicht = befehle.verstehen(satz, { sprache: s });
      const regelnOffen = regeln.offen && jetzt() <= regeln.offen.bis;
      const ki = kiAktiv();

      // Robuste Grundbefehle (Ton, Lautstaerke, Pause ...) - ohne KI sofort,
      // mit KI nur als Rueckfall, wenn sie ausfaellt oder nichts plant.
      const titelImSatz = Boolean(titelklang.finden(satz, bibliothek().eintraege));
      const grund = !regelnOffen && !kiFrage ? grundbefehl(satz, { titelImSatz }) : null;
      const grundAusfuehren = async (weg) => {
        let r;
        for (let stufe = 0; stufe < grund.stufen; stufe += 1) r = await regeln.ausfuehren({ absicht: grund.absicht, sprache: spracheErkennen(satz, s) });
        zugMerken(satz, [{ tool: `grund:${grund.absicht}` }], "");
        zustand("bereit");
        return { ...r, weg };
      };

      // Die festen Regeln - ohne KI der Weg fuer alles, mit KI der Rueckfall.
      const regelnAusfuehren = async (weg) => {
        // "Starte Folge 20" nach "Oeffne Black Clover": laeuft nichts, ist
        // die Serie aus dem Gespraech gemeint - statt "Welche Serie?".
        const laeuftNichts = !(wege.wiedergabe ? wege.wiedergabe() : {})?.art;
        // "oeffne blitz" ist Bleach aus der eigenen Ablage; eine kurze Suche
        // sucht den richtig geschriebenen Titel.
        const aufgeloest = !regelnOffen && ["oeffnen", "weiterschauen", "folge"].includes(absicht.absicht) && absicht.titel
          ? titelAufloesen(absicht.titel, satz) : "";
        const sucheAufgeloest = !regelnOffen && absicht.absicht === "suche" && absicht.text ? titelAufloesen(absicht.text, satz) : "";
        let r;
        if (absicht.absicht === "folge" && !absicht.titel && laeuftNichts && fokus?.titel && !regelnOffen) {
          r = await regeln.ausfuehren({ ...absicht, titel: fokus.titel });
        } else if (aufgeloest && aufgeloest !== absicht.titel) {
          r = await regeln.ausfuehren({ ...absicht, titel: aufgeloest });
        } else if (sucheAufgeloest && sucheAufgeloest !== absicht.text) {
          r = await regeln.ausfuehren({ ...absicht, text: sucheAufgeloest });
        } else {
          r = await regeln.verarbeiten(ereignis);
        }
        // Auch so Ausgefuehrtes gehoert zum Gespraech: "Oeffne Naruto" und
        // danach "auf Englisch" muss sich auf Naruto beziehen.
        const geoeffnet = regeln.zuletztGeoeffnet;
        if (["oeffnen", "auswahl", "keine-treffer"].includes(r?.getan)) kiKandidaten = null;
        if (geoeffnet && ["oeffnen", "weiterschauen", "folge"].includes(r?.getan)) fokus = { titel: geoeffnet.titel };
        zugMerken(satz, [{ tool: `regel:${absicht.absicht}` }], "");
        zustand("bereit");
        return { ...r, weg };
      };

      // Anbieter und Ansichten kennen die festen Regeln nicht ("oeffne
      // youtube" waere dort eine Titelsuche) - ohne KI gehen sie so.
      let ohneKi = !regelnOffen && !kiFrage && (START_VERB.test(befehle.flach(satz)) || ANSICHT_VERB.test(befehle.flach(satz))
        || anbieterFinden(satz, anbieterListe()) || youtubeStand()?.offen) ? planAmSatz([], satz) : [];
      // Vorschlags-Automat ohne KI: "schlag mir was vor", danach "nochmal".
      if (!ohneKi.length && !regelnOffen && typeof automat === "function") {
        const flach = befehle.flach(satz);
        if (automatWunsch && jetzt() - automatWunsch.zeit < GESPRAECH_MS && NOCHMAL.test(flach)) ohneKi = [{ tool: "nochmal_drehen" }];
        else if (VORSCHLAG.test(flach)) {
          const art = /\banime/.test(flach) ? "anime" : /\bserie/.test(flach) ? "serie" : /\bfilm/.test(flach) ? "film" : "egal";
          ohneKi = [{ tool: "empfehlungen", art }];
        }
      }
      const ohneKiAusfuehren = async (weg) => {
        const r = await planAusfuehren({ schritte: ohneKi, antwort: "", frage: "", sprache: spracheErkennen(satz, s) }, satz, quelle);
        zustand("bereit");
        return { ...r, weg };
      };

      if (!ki) {
        if (ohneKi.length) return ohneKiAusfuehren("anbieter");
        if (grund) return grundAusfuehren("grundbefehl");
        return regelnAusfuehren("direkt");
      }

      // Mit KI geht jeder Satz zuerst durch die KI (Wunsch des Nutzers,
      // 15.12.2026: "immer zuerst durch KI laufen lassen").
      kiFrageVorher = kiFrage && jetzt() <= kiFrage.bis ? kiFrage : null;
      kiFrage = null;
      zustand("verarbeiten", { satz });
      let ergebnisKi;
      try {
        ergebnisKi = await kiFragen(satz);
      } catch (fehler) {
        protokoll(`KI nicht verfuegbar (${fehler?.message || fehler}) - Regeln`);
        if (ohneKi.length) return { ...(await ohneKiAusfuehren("rueckfall")), fehler: String(fehler?.message || fehler) };
        if (grund) return { ...(await grundAusfuehren("rueckfall")), fehler: String(fehler?.message || fehler) };
        return { ...(await regelnAusfuehren("rueckfall")), fehler: String(fehler?.message || fehler) };
      }
      // Plant die KI nichts, ist aber ein Grundbefehl klar erkennbar ("mute
      // den fucking stream"), wird er trotzdem ausgefuehrt.
      // Mit KI zaehlt eine offene Rueckfrage der Regeln nicht: ob ein Satz
      // eine Auswahl ist, entscheidet die KI selbst. Gemessen (E2E, 16.12.2026):
      // "Ton wieder an" blieb ohne Ersatz, weil eine alte Rueckfrage offen war.
      const grundKi = grund || (!kiFrage ? grundbefehl(satz, { titelImSatz }) : null);
      if (!planAmSatz(ergebnisKi.plan.schritte, satz).length && !ergebnisKi.plan.frage && grundKi) {
        protokoll(`KI ohne Plan fuer "${satz}" - Grundbefehl ${grundKi.absicht}`);
        if (grundKi.absicht === "stumm") {
          const schon = stummSchon(satz, await lageLesen());
          if (schon) {
            const t = text(schon === "an" ? "tonSchonAn" : "tonSchonAus", spracheErkennen(satz, s));
            antworten(t, { art: "ok", sprache: spracheErkennen(satz, s), quelle });
            zustand("bereit");
            return { getan: "stumm-schon", weg: "ki-rueckfall" };
          }
        }
        let r;
        for (let stufe = 0; stufe < grundKi.stufen; stufe += 1) r = await regeln.ausfuehren({ absicht: grundKi.absicht, sprache: spracheErkennen(satz, s) });
        zugMerken(satz, [{ tool: `grund:${grundKi.absicht}` }], "");
        zustand("bereit");
        return { ...r, weg: "ki-rueckfall" };
      }
      // Lauter/leiser: sagt der Satz eindeutig "zu laut", aber die KI plant
      // "lauter", gilt der Satz (gemessen: "des is z laut" -> lauter).
      let plan = ergebnisKi.plan;
      if (grund && (grund.absicht === "lauter" || grund.absicht === "leiser")) {
        const gegenteil = grund.absicht === "lauter" ? "leiser" : "lauter";
        if (plan.schritte.some((schritt) => schritt.tool === "lautstaerke" && schritt.aktion === gegenteil)) {
          protokoll(`KI wollte ${gegenteil}, der Satz sagt ${grund.absicht}`);
          plan = { ...plan, schritte: plan.schritte.map((schritt) => (schritt.tool === "lautstaerke" && schritt.aktion === gegenteil
            ? { ...schritt, aktion: grund.absicht } : schritt)) };
        } else if (plan.schritte.some((schritt) => schritt.tool === "wiedergabe" && schritt.aktion === "stumm")) {
          // "zu laut" heisst leiser, nicht stumm.
          protokoll(`KI wollte stumm, der Satz sagt ${grund.absicht}`);
          plan = { ...plan, schritte: plan.schritte.map((schritt) => (schritt.tool === "wiedergabe" && schritt.aktion === "stumm"
            ? { tool: "lautstaerke", aktion: grund.absicht } : schritt)) };
        }
      }
      const r = await planAusfuehren(plan, satz, quelle);
      zustand("bereit");
      return { ...r, weg: "ki", ms: ergebnisKi.ms };
    },
    /**
     * Fuer die Testfunktion der Einstellungen: welchen Weg ein Satz nimmt und
     * was die KI daraus planen wuerde - ohne irgendetwas auszufuehren.
     */
    async planen(satz) {
      const s = sprache();
      const absicht = befehle.verstehen(satz, { sprache: s });
      const direkt = direktTauglich(satz, absicht) || kurzeSuche(satz, absicht);
      if (!kiAktiv()) return { ok: true, weg: "regeln", absicht, ki: false };
      const beginn = jetzt();
      const { plan, ms } = await kiFragen(satz);
      return { ok: true, weg: direkt ? "direkt" : "ki", absicht, ki: true, plan: { ...plan, schritte: planOrdnen(planBelegen(plan.schritte, satz)) },
        ms: ms ?? jetzt() - beginn, gesamtMs: jetzt() - beginn };
    },
    /** Ein Klick in die angebotene Auswahl (1..n). */
    async waehlen(nummer) {
      if (kiKandidaten && (!regeln.offen || regeln.offen.art !== "auswahl")) {
        const k = kiKandidaten.liste[Number(nummer) - 1];
        if (!k) return { getan: "keine-auswahl" };
        await oeffnen({ art: "treffer", providerId: k.providerId, url: k.url, titel: k.titel });
        fokus = { titel: k.titel };
        return { getan: "oeffnen" };
      }
      return regeln.waehlen(nummer);
    },
    /** Das Gespraech vergessen ("Neues Gespraech", Einstellungen). */
    vergessen() {
      gespraech = [];
      fokus = null;
      kiKandidaten = null;
      kiFrage = null;
      bestaetigung = null;
    },
    get gespraech() { return gespraech.map((zug) => ({ ...zug })); },
    get fokus() { return fokus ? { ...fokus } : null; },
    get regeln() { return regeln; }
  };
}

module.exports = {
  erstellen, WERKZEUGE, ANTWORT_SCHEMA, SYSTEM, schrittPruefen, planPruefen, planOrdnen, planBelegen, direktTauglich,
  kontextBauen, kurzeSuche, spracheErkennen, diagnoseBewerten, erkennungWaehlen, grundbefehl, fassungFinden, hosterFinden, text, GESPRAECH_MS, AKTIONEN,
  anbieterFinden, ansichtImSatz, wuenscheImSatz
};
