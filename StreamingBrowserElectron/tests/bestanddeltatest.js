"use strict";

// Der Pruefstand fuer bestand-bruecke.js (Android).
//
// Bis 2.0.83 schickte Android bei jeder Fortschrittsmeldung die ganze Liste an
// fortschritt.medienStandVerbuchen und bekam die ganze Liste zurueck. Jetzt
// haelt der Kern die Liste selbst, und zurueck kommt nur der geaenderte Eintrag.
// Das darf am Ergebnis nichts aendern - und genau das beweist dieser Lauf:
//
//   "alt"  jede Meldung mit der ganzen Liste, wie bisher
//   "neu"  derselbe Ablauf wie Bestand.java: Kern-Bestand unter einer Kennung,
//          Liste nur, wenn der Kern sie nicht kennt, Text ueber die Bruecke
//          (JSON hin und zurueck), die Aenderung mit `anwenden`
//
// Nach jeder Meldung muessen beide Listen Zeichen fuer Zeichen gleich sein. Dazu
// kommen Aenderungen, die nur Java macht (Geraeteabgleich), und ein Kern, der
// zwischendurch neu laedt. Zeit und Kennungen sind fuer beide Welten dieselben.
//
// Liegt der echte Bestand dieses Rechners vor (%APPDATA%\ELFIX), laeuft der
// Vergleich zusaetzlich darauf; in der CI nur auf dem erzeugten Bestand.
//
// Ausserdem entstehen hier die Proben fuer BestandDeltaTest (Java):
// tests/bestand-delta-proben.json. Mit ELFIX_PROBEN_SCHREIBEN=1 neu schreiben.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ECHTES_DATUM = Date;
const ECHTES_CRYPTO = globalThis.crypto;

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

// --- Feste Zeit und feste Kennungen ------------------------------------------
let jetzt = ECHTES_DATUM.UTC(2026, 11, 2, 12, 0, 0);
let kennungZaehler = 0;
class FestesDatum extends ECHTES_DATUM {
  constructor(...werte) { super(...(werte.length ? werte : [jetzt])); }
  static now() { return jetzt; }
}
function festlegen(zeit, kennungen) {
  jetzt = zeit;
  kennungZaehler = kennungen;
}
globalThis.Date = FestesDatum;
Object.defineProperty(globalThis, "crypto", {
  configurable: true,
  value: { randomUUID: () => `00000000-0000-4000-8000-${String(++kennungZaehler).padStart(12, "0")}`,
    getRandomValues: (a) => ECHTES_CRYPTO.getRandomValues(a), subtle: ECHTES_CRYPTO.subtle }
});

const fortschritt = require("../src/fortschritt");

function bruecheLaden() {
  const quelle = fs.readFileSync(path.join(__dirname,
    "../../android/app/src/main/assets/kern/eigen/bestand-bruecke.js"), "utf8");
  const modul = { exports: {} };
  const kontext = vm.createContext({
    module: modul, exports: modul.exports,
    require: (name) => {
      if (name === "fortschritt") return fortschritt;
      if (name === "folgenadresse") return require("../shared/folgenadresse");
      throw new Error(`unerwartetes require: ${name}`);
    },
    Map, Number, String, Boolean, Array, Object, JSON
  });
  vm.runInContext(quelle, kontext);
  return modul.exports;
}

// Gesaetes Zufallsrad, damit jeder Lauf dieselben Meldungen erzeugt.
function zufall(saat) {
  let wert = saat >>> 0;
  return () => {
    wert = (wert + 0x6D2B79F5) >>> 0;
    let t = wert;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ANBIETER = [
  { id: "aniworld", name: "Aniworld", startUrl: "https://aniworld.to/" },
  { id: "sto", name: "S.to", startUrl: "https://s.to/" },
  { id: "filmo", name: "Filmo", startUrl: "https://filmo.to/" }
];

function folgenAdresse(anbieter, slug, staffel, folge, neueForm) {
  if (anbieter.id === "aniworld") {
    return `https://aniworld.to/anime/${neueForm ? "" : "stream/"}${slug}/staffel-${staffel}/episode-${folge}`;
  }
  if (anbieter.id === "sto") return `https://s.to/serie/${slug}/staffel-${staffel}/episode-${folge}`;
  return `https://filmo.to/movies/${slug}`;
}

/** Ein Bestand, wie er nach einiger Zeit aussieht: Serien, Filme, Raeume, Doppelte. */
function bestandErzeugen(anzahl, rad) {
  const eintraege = [];
  for (let i = 0; i < anzahl; i += 1) {
    const anbieter = ANBIETER[Math.floor(rad() * ANBIETER.length)];
    const slug = `titel-${i}`;
    const film = anbieter.id === "filmo";
    const staffel = 1 + Math.floor(rad() * 3);
    const folge = 1 + Math.floor(rad() * 20);
    const url = folgenAdresse(anbieter, slug, staffel, folge, rad() < 0.3);
    const eintrag = {
      id: `e-${i}`, providerId: anbieter.id, providerName: anbieter.name, title: `Titel ${i}`, url,
      normalizedUrl: fortschritt.normalizeFavoriteUrl(url), favicon: "", thumbnail: "", logo: "",
      favorite: rad() < 0.3, watched: true, completed: rad() < 0.1, episodeCompleted: rad() < 0.08,
      continuePending: rad() < 0.2, completedEpisodes: [], hideFromContinueWatching: rad() < 0.05,
      rewatching: false, rewatchCount: 0, progress: Math.floor(rad() * 90), duration: film ? 6000 : 1400,
      position: Math.floor(rad() * 1300), currentTime: 0, type: film ? "film" : "serie",
      season: film ? 0 : staffel, episode: film ? 0 : folge,
      createdAt: "2026-10-01T10:00:00.000Z", openedAt: "", lastWatchedAt: "2026-11-01T10:00:00.000Z", activity: []
    };
    eintraege.push(eintrag);
    // Derselbe Titel noch einmal in einer Watchparty.
    if (!film && rad() < 0.15) {
      eintraege.push({ ...eintrag, id: `e-${i}-raum`, watchpartyRoom: "Bangus", activity: [] });
    }
  }
  return eintraege;
}

/** Eine Fortschrittsmeldung, wie der Player sie schickt. */
function meldungErzeugen(liste, rad, schritt) {
  const art = rad();
  const vorhanden = liste[Math.floor(rad() * Math.min(liste.length, 40))] || liste[0];
  const anbieter = ANBIETER.find((a) => a.id === vorhanden.providerId) || ANBIETER[0];
  const identitaet = fortschritt.episodeIdentity(vorhanden.url);
  let url = vorhanden.url;
  let aktiv = rad() < 0.7 ? vorhanden.id : "";
  if (art < 0.15 && identitaet) {
    // Die naechste Folge derselben Serie.
    url = folgenAdresse(anbieter, fortschritt.mediaSlugFromUrl(vorhanden.url).split(":")[0],
      identitaet.season, identitaet.episode + 1, rad() < 0.5);
  } else if (art < 0.22) {
    // Ein ganz neuer Titel.
    const neu = ANBIETER[Math.floor(rad() * ANBIETER.length)];
    url = folgenAdresse(neu, `neu-${schritt}`, 1, rad() < 0.5 ? 1 : 3, rad() < 0.5);
    aktiv = "";
    return { anbieter: neu, url, aktiv, watchpartyFuehrt: false, meta: messung(rad, rad() < 0.5) };
  } else if (art < 0.25) {
    // Eine Seite, die gar kein Video ist.
    url = "https://aniworld.to/";
  }
  if (rad() < 0.1) {
    const raum = liste.find((item) => item.id === `${vorhanden.id}-raum`);
    if (raum) aktiv = raum.id;
  }
  return { anbieter, url, aktiv, watchpartyFuehrt: rad() < 0.1, meta: messung(rad, rad() < 0.12) };
}

function messung(rad, ende) {
  const dauer = 1400;
  const stelle = ende ? 1320 + Math.floor(rad() * 60) : Math.floor(rad() * 1200);
  return { currentTime: stelle, position: stelle, duration: dauer,
    watchedSeconds: ende ? 1300 : Math.floor(rad() * 400), progress: Math.round(stelle / dauer * 100),
    completed: ende && rad() < 0.5, title: "Titel" };
}

const kopie = (wert) => JSON.parse(JSON.stringify(wert));

/**
 * Beide Welten gegeneinander. Gibt zurueck, wie viele Meldungen verglichen
 * wurden, ob alle gleich waren, und wie viel Text ueber die Bruecke ging.
 */
function vergleichen(name, ausgang, schritte, saat) {
  const bruecke = bruecheLaden();
  const rad = zufall(saat);
  let alt = kopie(ausgang);
  let java = kopie(ausgang);
  let revision = 0;
  let kernStand = null;
  let kernStandRevision = -1;
  let standZaehler = 0;
  let bytesAlt = 0;
  let bytesNeu = 0;
  let listeMitgeschickt = 0;
  let erster = -1;

  for (let schritt = 0; schritt < schritte; schritt += 1) {
    // Nur Java aendert etwas (Geraeteabgleich) - ab und zu.
    if (schritt % 37 === 17 && java.length) {
      const stelle = Math.floor(rad() * java.length);
      alt[stelle].title = `${alt[stelle].title} (abgeglichen ${schritt})`;
      java[stelle].title = alt[stelle].title;
      revision += 1;
    }
    // Der Kern wird neu geladen (WebView neu erstellt) - selten.
    const kernNeu = schritt % 97 === 60;
    if (kernNeu) {
      const frisch = bruecheLaden();
      Object.assign(bruecke, frisch);
    }

    const m = meldungErzeugen(alt, rad, schritt);
    const zeit = ECHTES_DATUM.UTC(2026, 11, 2, 12, 0, 0) + schritt * 5000;
    const provider = { ...m.anbieter, searchUrl: "", logo: "" };

    // --- alt -------------------------------------------------------------
    festlegen(zeit, schritt * 10);
    const argumenteAlt = [{ favoriten: alt, aktiverFavoritId: m.aktiv, watchpartyFuehrt: m.watchpartyFuehrt },
      provider, m.url, m.meta, {}];
    bytesAlt += JSON.stringify(argumenteAlt).length;
    const ergebnisAlt = kopie(fortschritt.medienStandVerbuchen(...kopie(argumenteAlt)));
    bytesAlt += JSON.stringify(ergebnisAlt).length;
    if (ergebnisAlt.eintrag) alt = ergebnisAlt.favoriten;

    // --- neu (Bestand.java) ---------------------------------------------
    festlegen(zeit, schritt * 10);
    let versuch = 0;
    let ganzeListe = false;
    while (versuch < 2) {
      versuch += 1;
      const mitListe = ganzeListe || kernStand === null || kernStandRevision !== revision;
      const stand = mitListe ? `j${revision}-${++standZaehler}` : kernStand;
      const argumente = JSON.stringify([stand, mitListe ? java : null, m.aktiv, m.watchpartyFuehrt,
        provider, m.url, m.meta, {}]);
      bytesNeu += argumente.length;
      if (mitListe) { kernStand = stand; kernStandRevision = revision; listeMitgeschickt += 1; }
      // Wie kern-host.js: Text hin, im Kern geparst und positionsgenau
      // gespreizt (ziel.apply(null, argumente)) - genau das Feld, das Java baut.
      festlegen(zeit, schritt * 10);
      const antwortText = JSON.stringify(bruecke.verbuchen.apply(null, JSON.parse(argumente)));
      bytesNeu += antwortText.length;
      const antwort = JSON.parse(antwortText);
      if (antwort.neuLaden) { kernStand = null; ganzeListe = true; continue; }
      if (antwort.eintrag) {
        java = bruecke.anwenden(java, antwort);
        revision += 1;
        kernStand = antwort.stand || null;
        kernStandRevision = revision;
      }
      break;
    }

    if (JSON.stringify(alt) !== JSON.stringify(java)) { erster = schritt; break; }
  }
  return { gleich: erster < 0, erster, schritte, bytesAlt, bytesNeu, listeMitgeschickt, anzahl: ausgang.length };
}

// --- Erzeugter Bestand ---------------------------------------------------------
const erzeugt = bestandErzeugen(170, zufall(42));
const lauf = vergleichen("erzeugt", erzeugt, 800, 7);
pruefe(`800 Meldungen auf ${lauf.anzahl} Eintraegen: alte und neue Rechnung ergeben dieselbe Liste`,
  lauf.gleich, `erste Abweichung bei Meldung ${lauf.erster}`);
pruefe("Die ganze Liste geht nur nach Java-Aenderungen und Kern-Neustarts mit",
  lauf.listeMitgeschickt <= 40, `${lauf.listeMitgeschickt} Mal`);
const faktor = lauf.bytesAlt / Math.max(1, lauf.bytesNeu);
console.log(`      Text ueber die Bruecke: alt ${(lauf.bytesAlt / 1e6).toFixed(1)} MB, neu ${(lauf.bytesNeu / 1e6).toFixed(1)} MB`
  + ` (${faktor.toFixed(0)}x weniger), je Meldung alt ${Math.round(lauf.bytesAlt / lauf.schritte / 1024)} KB,`
  + ` neu ${Math.round(lauf.bytesNeu / lauf.schritte / 1024)} KB`);
pruefe("Ueber die Bruecke geht mindestens zehnmal weniger Text", faktor >= 10, faktor.toFixed(1));

// --- Mehrere Saaten: Wiederansehen, Raeume, Abschluesse in anderer Mischung ---
let alleGleich = true;
for (const saat of [1, 2, 3, 4, 5]) {
  const r = vergleichen(`saat-${saat}`, bestandErzeugen(60 + saat * 20, zufall(saat * 101)), 300, saat);
  if (!r.gleich) { alleGleich = false; console.log(`      Saat ${saat}: Abweichung bei Meldung ${r.erster}`); }
}
pruefe("Fuenf weitere Bestaende und Meldungsfolgen: ueberall dieselbe Liste", alleGleich);

// --- Der echte Bestand dieses Rechners, falls vorhanden ------------------------
const echt = path.join(process.env.APPDATA || "", "ELFIX", "favorites.json");
if (process.env.APPDATA && fs.existsSync(echt)) {
  try {
    const bestand = JSON.parse(fs.readFileSync(echt, "utf8"));
    if (Array.isArray(bestand) && bestand.length) {
      const r = vergleichen("echt", bestand, 400, 99);
      pruefe(`Echter Bestand (${bestand.length} Eintraege, 400 Meldungen): dieselbe Liste`, r.gleich,
        `erste Abweichung bei Meldung ${r.erster}`);
      console.log(`      echter Bestand: je Meldung alt ${Math.round(r.bytesAlt / r.schritte / 1024)} KB,`
        + ` neu ${Math.round(r.bytesNeu / r.schritte / 1024)} KB`);
    }
  } catch (fehler) {
    console.log(`      echter Bestand nicht lesbar: ${fehler.message}`);
  }
}

// --- Aufrufseite in Java und Parameter der Bruecke passen zusammen -------------
// kern-host.js spreizt das Feld positionsgenau. Eine fruehere Fassung nahm die
// Liste nur ueber setzen() an, Java schickte sie aber als zweites Argument von
// verbuchen - sie landete im Feld der aktiven ID, und kein Fortschritt kam an.
// Dieser Lauf rief setzen() selbst und sah es nicht; deshalb hier der Abgleich
// mit dem Quelltext beider Seiten.
{
  const androidWurzel = path.join(__dirname, "..", "..", "android", "app", "src", "main");
  const javaDatei = path.join(androidWurzel, "java", "local", "elflix", "android", "Bestand.java");
  const brueckeDatei = path.join(androidWurzel, "assets", "kern", "eigen", "bestand-bruecke.js");
  if (fs.existsSync(javaDatei) && fs.existsSync(brueckeDatei)) {
    const java = fs.readFileSync(javaDatei, "utf8");
    const start = java.indexOf("private void fortschrittAusfuehren(");
    const ende = java.indexOf("bestand-bruecke.verbuchen", start);
    const gesetzt = [...java.slice(start, ende).matchAll(/argumente\.put\(([^;]*)\);/g)].map((m) => m[1].trim());
    const js = fs.readFileSync(brueckeDatei, "utf8");
    const parameter = (js.match(/function verbuchen\(([^)]*)\)/) || [, ""])[1].split(",").map((p) => p.trim());
    const erwartet = [
      ["basis", /^stand$/], ["favoriten", /eintraege/], ["aktiverFavoritId", /aktiverEintragId/],
      ["watchpartyFuehrt", /watchpartyFuehrt/], ["provider", /provider/], ["url", /\.url$/],
      ["meta", /\.meta$/], ["options", /JSONObject\(\)/]
    ];
    const passt = gesetzt.length === erwartet.length && parameter.length === erwartet.length
      && erwartet.every(([name, muster], i) => parameter[i] === name && muster.test(gesetzt[i]));
    pruefe("Bestand.java ruft verbuchen mit derselben Reihenfolge, die die Bruecke erwartet", passt,
      `Java: ${gesetzt.join(" | ")}  /  Bruecke: ${parameter.join(", ")}`);
  }
}

// --- Filmumzug im Kern: dieselbe Umstellung wie loadFavorites am Rechner -------
{
  const bruecke = bruecheLaden();
  const vorher = [
    { id: "s", url: "https://aniworld.to/anime/stream/black-clover/staffel-5/episode-5" },
    { id: "f", url: "https://aniworld.to/anime/stream/black-clover/filme/film-1", normalizedUrl: "alt" }
  ];
  const r = JSON.parse(JSON.stringify(bruecke.filmeUmziehen(vorher)));
  pruefe("Kern stellt alte Filmadressen um und laesst den Rest",
    r.umgezogen === 1 && r.favoriten[0].url === vorher[0].url
    && r.favoriten[1].url === "https://aniworld.to/anime/black-clover/staffel-0/episode-1"
    && r.favoriten[1].normalizedUrl === r.favoriten[1].url, JSON.stringify(r));
  const nichts = bruecke.filmeUmziehen([vorher[0]]);
  pruefe("Ohne alte Filmadresse geht keine Liste zurueck", nichts.umgezogen === 0 && nichts.favoriten.length === 0);
}

// --- Proben fuer Java ------------------------------------------------------------
// Klein und von Hand nachvollziehbar: an Ort und Stelle, nach vorn, neu, neu an
// der Obergrenze, ohne Eintrag.
const bruecke = bruecheLaden();
const klein = [{ id: "a", t: 1 }, { id: "b", t: 2 }, { id: "c", t: 3 }, { id: "d", t: 4 }];
const voll = Array.from({ length: bruecke.HOECHSTENS }, (_, i) => ({ id: `v${i}` }));
const proben = [
  { name: "an Ort und Stelle", vorher: klein, aenderung: { eintrag: { id: "c", t: 30 }, neu: false, vorn: false } },
  { name: "nach vorn", vorher: klein, aenderung: { eintrag: { id: "c", t: 31 }, neu: false, vorn: true } },
  { name: "schon vorn", vorher: klein, aenderung: { eintrag: { id: "a", t: 10 }, neu: false, vorn: false } },
  { name: "neu", vorher: klein, aenderung: { eintrag: { id: "n", t: 9 }, neu: true, vorn: true } },
  { name: "neu an der Obergrenze", vorher: voll, aenderung: { eintrag: { id: "n" }, neu: true, vorn: true } },
  { name: "unbekannte Kennung ohne neu", vorher: klein, aenderung: { eintrag: { id: "x" }, neu: false, vorn: false } },
  { name: "ohne Eintrag", vorher: klein, aenderung: { eintrag: null, neu: false, vorn: false } }
].map((probe) => ({ ...probe, nachher: bruecke.anwenden(probe.vorher, probe.aenderung) }));
pruefe("Proben: neu an der Obergrenze bleibt bei 600 und verliert den letzten",
  proben[4].nachher.length === 600 && proben[4].nachher[0].id === "n" && proben[4].nachher[599].id === "v598");
pruefe("Proben: an Ort und Stelle bleibt die Reihenfolge",
  proben[0].nachher.map((e) => e.id).join("") === "abcd" && proben[0].nachher[2].t === 30);
// Die volle Liste nicht in die Datei: Java baut sie aus der Angabe nach.
const fuerDatei = proben.map((probe) => (probe.vorher === voll
  ? { ...probe, vorher: { fuellen: bruecke.HOECHSTENS }, nachher: { anzahl: probe.nachher.length,
    erste: probe.nachher[0].id, letzte: probe.nachher[probe.nachher.length - 1].id } }
  : probe));
const probenDatei = path.join(__dirname, "bestand-delta-proben.json");
const text = `${JSON.stringify({ hoechstens: bruecke.HOECHSTENS, proben: fuerDatei }, null, 2)}\n`;
if (process.env.ELFIX_PROBEN_SCHREIBEN === "1" || !fs.existsSync(probenDatei)) fs.writeFileSync(probenDatei, text);
pruefe("tests/bestand-delta-proben.json passt zur Bruecke",
  fs.readFileSync(probenDatei, "utf8").replace(/\r\n/g, "\n") === text, "mit ELFIX_PROBEN_SCHREIBEN=1 neu schreiben");

globalThis.Date = ECHTES_DATUM;
const fehler = pruefungen.filter((p) => !p).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
