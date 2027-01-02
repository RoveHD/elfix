"use strict";

// Alle Einstellungen, die Hey ELFIX aendern darf - ein Katalog fuer beide
// Seiten: der Assistent baut daraus sein Werkzeug und prueft jeden Wert, die
// Oberflaeche setzt ihn ueber denselben Weg wie ein Klick in den
// Einstellungen (Formular fuellen, speichern, einstellungenAnwenden).
//
// Die erlaubten Werte stammen aus den Feldern der Einstellungsseite
// (index.html) und aus normalizeSettings (main.js); ein Wert ausserhalb kommt
// gar nicht erst bei der App an.
//
// Bewusst nicht im Katalog (Begruendung in docs/hey-elfix-faehigkeiten.md):
// assistent.ki (ohne KI liesse sie sich per Sprache nicht wieder anschalten),
// Watchparty-Server/Raeume/Geraetename, Relay-Schluessel, Mikrofon- und
// Ausgabegeraete (Namen kommen vom System), einzelne Farbwerte.
const AN = ["an", "ein", "einschalten", "aktivieren", "on", "true", "ja"];
const AUS = ["aus", "ab", "ausschalten", "deaktivieren", "off", "false", "nein"];

const schalter = (id, pfad, name) => ({ id, pfad, name, typ: "schalter" });
const wahl = (id, pfad, name, werte) => ({ id, pfad, name, typ: "wahl", werte });
const zahl = (id, pfad, name, min, max, schritt = 1, worte = {}) => ({ id, pfad, name, typ: "zahl", min, max, schritt, worte });
const w = (wert, name, ...worte) => ({ wert, name, worte: [String(wert).toLowerCase(), name.toLowerCase(), ...worte] });
const SB = (wert) => [w("skip", "überspringen", "uberspringen", "skippen", "auto"), w("manual", "Knopf zeigen", "knopf", "manuell", "fragen"),
  w("show", "nur markieren", "markieren", "anzeigen"), w("off", "aus", "nichts", "ignorieren")].map((x) => (x.wert === wert ? x : x));

const KATALOG = [
  // --- Wiedergabe ---
  schalter("autoplay", "playback.autoplayNextEpisode", "Nächste Folge automatisch"),
  schalter("elfix_intro", "playback.elfixIntro", "ELFIX-Intro vor jeder Folge"),
  schalter("intro_automatisch", "playback.skipSegments", "Intro und Abspann überspringen"),
  schalter("filler_ueberspringen", "playback.fillerUeberspringen", "Filler-Folgen überspringen"),
  schalter("schlafmodus", "playback.schlafmodus", "Schlafmodus"),
  schalter("direktmodus", "playback.direktModus", "Direktmodus (eigener Player)"),
  schalter("sprache_merken", "playback.rememberLanguage", "Sprache je Serie merken"),
  schalter("pause_anbieterwechsel", "playback.pauseOnProviderSwitch", "Pause beim Anbieterwechsel"),
  schalter("pause_minimieren", "playback.pauseOnMinimize", "Pause beim Minimieren"),
  schalter("pause_fokus", "playback.pauseOnBlur", "Pause, wenn ELFIX den Fokus verliert"),
  schalter("youtube_mediathek", "playback.youtubeInMediathek", "YouTube in der Mediathek"),
  wahl("fortschritt_modus", "playback.favoriteProgressMode", "Fortschritt nach dem Ansehen",
    [w("sequential", "auf die nächste Folge", "nachste folge", "naechste folge", "weiter"), w("static", "auf derselben Folge", "gleiche folge", "dieselbe folge")]),
  schalter("spoilerschutz", "playback.spoilerProtection.enabled", "Spoilerschutz"),
  schalter("spoiler_raum", "playback.spoilerProtection.roomMinimum", "Spoilerschutz nach dem Stand der Runde"),
  schalter("spoiler_teilen", "playback.spoilerProtection.shareWatchedWithRoom", "Gesehenes mit der Runde teilen"),
  // --- Upscaling ---
  schalter("upscaling", "playback.videoUpscaling", "Upscaling"),
  wahl("upscaling_verfahren", "playback.videoUpscalingMethod", "Upscaling-Verfahren",
    [w("auto", "Automatisch", "automatik"), w("anime4k", "Anime4K", "anime 4k", "anime vier k"),
      w("animejanai", "AnimeJaNai", "anime janai", "janai", "animejanai v3", "v3", "animejanai v3 1"),
      w("realesrgan", "Real-ESRGAN", "real esrgan", "esrgan", "realesrgan"), w("fsr1", "AMD FSR", "fsr", "amd", "fsr 1"),
      w("rtx", "NVIDIA RTX Video", "nvidia", "rtx video", "rtx super resolution")]),
  wahl("upscaling_aufloesung", "playback.videoUpscalingResolution", "Upscaling-Auflösung",
    [w("auto", "Automatisch"), w(1440, "1440p", "1440", "wqhd", "2k", "qhd"), w(2160, "4K", "2160", "2160p", "uhd", "4 k", "vier k")]),
  wahl("upscaling_sd", "playback.autoSd", "Upscaling für SD-Quellen",
    [w("auto", "nach Kompression", "automatisch", "kompression"), w("sdhd", "SD→HD bevorzugen", "sd hd", "sd zu hd", "sd auf hd")]),
  zahl("rtx_qualitaet", "playback.rtxVideoQuality", "RTX-Video-Qualität", 1, 4, 1, { niedrig: 1, mittel: 2, hoch: 3, ultra: 4, maximal: 4 }),
  // --- Ton ---
  schalter("nachtmodus", "ton.nachtmodus", "Nachtmodus"),
  schalter("lautstaerke_angleichen", "ton.angleichen", "Lautstärke angleichen"),
  wahl("ton_boost", "ton.boost", "Lautstärke-Verstärkung",
    [w(100, "aus", "keine", "normal"), w(125, "125 %", "125"), w(150, "150 %", "150"), w(200, "200 %", "200", "doppelt", "maximal")]),
  wahl("start_lautstaerke", "ton.start", "Lautstärke beim Start",
    [w("zuletzt", "wie zuletzt", "letzte"), w(25, "25 %", "25"), w(50, "50 %", "50", "halb"), w(75, "75 %", "75"), w(100, "100 %", "100", "voll")]),
  // --- YouTube ---
  schalter("sponsorblock", "sponsorblock.enabled", "SponsorBlock"),
  schalter("sponsorblock_hinweis", "sponsorblock.hinweis", "SponsorBlock-Hinweis"),
  wahl("sponsorblock_sponsor", "sponsorblock.sponsor", "SponsorBlock: Sponsoren", SB()),
  wahl("sponsorblock_eigenwerbung", "sponsorblock.selfpromo", "SponsorBlock: Eigenwerbung", SB()),
  wahl("sponsorblock_interaktion", "sponsorblock.interaction", "SponsorBlock: Abo-Aufrufe", SB()),
  wahl("sponsorblock_intro", "sponsorblock.intro", "SponsorBlock: Intro", SB()),
  wahl("sponsorblock_outro", "sponsorblock.outro", "SponsorBlock: Abspann", SB()),
  wahl("sponsorblock_vorschau", "sponsorblock.preview", "SponsorBlock: Vorschau", SB()),
  wahl("sponsorblock_musik", "sponsorblock.music_offtopic", "SponsorBlock: Musik ohne Musik", SB()),
  wahl("sponsorblock_filler", "sponsorblock.filler", "SponsorBlock: Füller", SB()),
  schalter("youtube_dislikes", "youtubeDislikes.enabled", "YouTube-Dislikes anzeigen"),
  // --- Werbeblocker ---
  schalter("werbeblocker", "adblock.enabled", "Werbeblocker"),
  schalter("tracking_schutz", "adblock.trackingProtection", "Tracking-Schutz"),
  schalter("popups_blockieren", "adblock.blockPopups", "Pop-ups blockieren"),
  schalter("weiterleitungen_blockieren", "adblock.blockRedirects", "Weiterleitungen blockieren"),
  // --- Dienste ---
  schalter("benachrichtigungen", "notifications.newEpisodes", "Benachrichtigung bei neuen Folgen"),
  schalter("watchparty", "watchparty.enabled", "Watchparty"),
  schalter("watchparty_rauschfilter", "watchparty.noiseSuppression", "Rauschfilter im Sprachchat"),
  schalter("geraeteabgleich", "geraete.enabled", "Geräteabgleich"),
  schalter("fernbedienung", "fern.enabled", "Handy-Fernbedienung"),
  schalter("hochrechner", "hochrechner.enabled", "Hochrechner für den Fernseher"),
  schalter("hochrechner_hintergrund", "hochrechner.hintergrund", "Hochrechner im Hintergrund"),
  schalter("hochrechner_linien", "hochrechner.linien", "Linien nachschärfen (Hochrechner)"),
  wahl("cache_modus", "browser.cacheMode", "Cache leeren",
    [w("normal", "nie automatisch", "nie"), w("clearOnStart", "bei jedem Start", "beim start", "start"), w("aggressive", "bei Start und regelmäßig", "aggressiv", "immer", "regelmassig")]),
  // --- Startseite und Mediathek ---
  schalter("start_hero", "home.showHero", "Großes Titelbild auf der Startseite"),
  schalter("start_youtube", "home.showYoutube", "YouTube auf der Startseite"),
  schalter("start_watchlist", "home.showFavorites", "Watchlist auf der Startseite"),
  schalter("start_empfehlungen", "home.showPersonal", "Empfehlungen auf der Startseite"),
  schalter("start_kategorien", "home.showCategories", "Kategorien auf der Startseite"),
  schalter("start_rueckblick", "home.showReview", "Rückblick auf der Startseite"),
  wahl("anbieter_karten", "home.providerCardMeta", "Anbieter-Kacheln",
    [w("logoName", "Kürzel und Name", "beides", "logo und name"), w("logo", "nur Kürzel", "nur logo", "kurzel"), w("name", "nur Name")]),
  wahl("mediathek_sortierung", "home.librarySort", "Sortierung der Mediathek",
    [w("zuletzt", "zuletzt gesehen", "zuletzt geschaut", "neueste", "letzte"), w("titel", "A–Z", "nach titel", "alphabetisch", "a bis z", "name"),
      w("anbieter", "nach Anbieter", "anbieter"), w("manuell", "von Hand", "eigene reihenfolge", "manuell", "eigene", "hand")]),
  schalter("rueckblick_musik", "wrapped.musik", "Musik im Rückblick"),
  // --- Darstellung ---
  wahl("design", "appearance.designPreset", "Design",
    [w("elfix", "ELFIX", "standard", "violett"), w("cinema", "Kino", "kino", "cinema", "rot"), w("oled", "OLED", "oled", "schwarz blau"),
      w("glass", "Glas", "glas", "turkis", "tuerkis"), w("minimal", "Minimal", "schlicht"), w("compact", "Kompakt", "klein"),
      w("colorful", "Bunt", "bunt", "farbig"), w("custom", "Eigene Anpassungen", "eigene", "eigenes")]),
  wahl("farbschema", "appearance.themeMode", "Farbschema",
    [w("system", "wie Windows", "system", "systemstandard"), w("dark", "Dunkel", "dunkel", "dark", "nacht"), w("light", "Hell", "hell", "light", "weiss"),
      w("oled", "OLED-Schwarz", "oled", "schwarz", "tiefschwarz")]),
  wahl("akzentfarbe", "appearance.accentPreset", "Akzentfarbe",
    [w("default", "ELFIX-Standard", "standard"), w("blue", "Blau", "blau"), w("violet", "Violett", "violett", "lila"), w("red", "Rot", "rot"),
      w("green", "Grün", "grun", "gruen"), w("orange", "Orange", "orange"), w("pink", "Pink", "pink", "rosa"), w("turquoise", "Türkis", "turkis", "tuerkis"),
      w("yellow", "Gelb", "gelb"), w("gold", "Gold", "gold")]),
  zahl("akzentstaerke", "appearance.accentStrength", "Akzentstärke", 30, 100, 5),
  wahl("animationen", "appearance.animationMode", "Animationen",
    [w("full", "voll", "voll", "an", "alle"), w("reduced", "reduziert", "weniger", "wenig"), w("off", "aus", "aus", "keine")]),
  zahl("animationstempo", "appearance.animationSpeed", "Animationstempo", 60, 160, 5, { langsam: 70, normal: 100, schnell: 140 }),
  schalter("ui_toene", "appearance.uiSounds", "Klänge der Oberfläche"),
  zahl("ui_toene_lautstaerke", "appearance.uiSoundVolume", "Lautstärke der Klänge", 0, 100, 5),
  zahl("schriftgroesse", "appearance.fontScale", "Schriftgröße", 80, 140, 5, { klein: 90, normal: 100, gross: 115, "sehr gross": 130 }),
  zahl("skalierung", "appearance.uiScale", "Skalierung der Oberfläche", 90, 118, 1, { klein: 92, normal: 100, gross: 110 }),
  zahl("abstaende", "appearance.spacingScale", "Abstände", 80, 130, 5),
  { ...wahl("kartengroesse", "appearance.cardSize", "Kartengröße",
    [w("small", "klein", "klein"), w("medium", "mittel", "mittel", "normal"), w("large", "groß", "gross")]), stufen: true },
  { ...wahl("dichte", "appearance.uiDensity", "Dichte",
    [w("compact", "kompakt", "kompakt", "eng"), w("comfortable", "normal", "normal", "bequem"), w("roomy", "luftig", "luftig", "weit")]), stufen: true },
  wahl("kartenstil", "appearance.cardStyle", "Kartenstil",
    [w("standard", "Standard"), w("flat", "Flach", "flach"), w("glass", "Glas", "glas"), w("outline", "Umrandet", "umrandet", "rahmen"), w("minimal", "Minimal")]),
  wahl("schatten", "appearance.shadowStyle", "Schatten",
    [w("none", "aus", "keine", "aus"), w("light", "leicht", "leicht"), w("standard", "Standard"), w("strong", "stark", "stark")]),
  wahl("ecken", "appearance.cornerStyle", "Ecken", [w("soft", "weich", "weich"), w("sharp", "kantig", "kantig", "eckig"), w("round", "sehr rund", "rund")]),
  wahl("hintergrund", "appearance.backgroundStyle", "Hintergrund",
    [w("cinema", "Kino-Verlauf", "kino", "verlauf"), w("color", "einfarbig", "einfarbig"), w("plain", "schlicht", "schlicht"), w("poster", "Poster-Schein", "poster"),
      w("black", "rein schwarz", "schwarz"), w("gray", "dunkelgrau", "grau"), w("glass", "Glas-Look", "glas")]),
  wahl("watchlist_ansicht", "appearance.favoriteLayout", "Ansicht der Watchlist",
    [w("grid", "Raster", "raster", "kacheln"), w("wide", "breit", "breit", "gross"), w("list", "Liste", "liste", "zeilen")]),
  schalter("seitenleiste_einklappen", "appearance.autoCollapseSidebar", "Seitenleiste automatisch einklappen"),
  schalter("kompakter_kopf", "appearance.compactHeader", "Kompakte Kopfzeile"),
  schalter("anbieterleiste", "appearance.showProviderStrip", "Anbieterleiste"),
  schalter("prognose", "appearance.showPrognose", "„Noch N Folgen“ auf den Karten"),
  // --- Hey ELFIX ---
  schalter("weckwort", "sprachsuche.weckwort", "„Hey ELFIX“ hört zu"),
  schalter("sprachausgabe", "assistent.sprachausgabe", "Antworten vorlesen"),
  schalter("gespraechsmodus", "assistent.gespraechsmodus", "Gesprächsmodus"),
  schalter("chatfenster", "assistent.chat", "Chatfenster"),
  schalter("lautstaerke_absenken", "assistent.absenken", "Film leiser beim Reden"),
  schalter("gedaechtnis", "assistent.gedaechtnis", "Gedächtnis"),
  schalter("genaue_erkennung", "assistent.genau", "Genaue Erkennung"),
  wahl("weckwort_empfindlichkeit", "assistent.empfindlichkeit", "Weckwort-Empfindlichkeit",
    [w("niedrig", "niedrig", "weniger empfindlich"), w("normal", "normal"), w("hoch", "hoch", "empfindlicher", "sensibel")]),
  wahl("erkennungssprache", "sprachsuche.sprache", "Sprache der Erkennung",
    [w("auto", "automatisch"), w("de", "Deutsch", "deutsch", "german"), w("en", "Englisch", "englisch", "english"), w("fr", "Französisch", "franzosisch", "french"),
      w("es", "Spanisch", "spanisch", "spanish"), w("it", "Italienisch", "italienisch", "italian")]),
  zahl("sprechtempo", "assistent.tempo", "Sprechtempo", 0.7, 1.6, 0.1, { langsam: 0.9, normal: 1.1, schnell: 1.4 }),
  wahl("ki_halten", "assistent.haltenMinuten", "KI im Speicher halten",
    [w(5, "5 Minuten", "5"), w(15, "15 Minuten", "15"), w(30, "30 Minuten", "30"), w(60, "1 Stunde", "60", "eine stunde"), w(0, "immer", "immer", "dauerhaft")]),
  wahl("stimme", "assistent.stimme", "Stimme",
    [w("piper:thorsten-high", "Thorsten (natürlich)", "thorsten", "naturlich", "natuerlich", "neue stimme", "piper"), w("", "Windows-Stimme", "windows", "hedda", "standard")])
];

const NACH_ID = new Map(KATALOG.map((eintrag) => [eintrag.id, eintrag]));
const flach = (wert) => String(wert ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/ß/g, "ss").replace(/[^a-z0-9.,%]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Einen Wunsch pruefen. -> { ok, eintrag, wert, anzeige } oder { ok: false, grund, erlaubt }.
 * an: boolean (Schalter); wert: Text oder Zahl.
 */
function pruefen(id, { an, wert, satz = "", aktuell } = {}) {
  const eintrag = NACH_ID.get(String(id || ""));
  if (!eintrag) return { ok: false, grund: "unbekannt" };
  if (eintrag.typ === "schalter") {
    let ziel = typeof an === "boolean" ? an : null;
    const text = flach(wert);
    if (ziel === null && text) ziel = AN.includes(text) ? true : AUS.includes(text) ? false : null;
    if (ziel === null) return { ok: false, grund: "wert", eintrag, erlaubt: "an oder aus" };
    return { ok: true, eintrag, wert: ziel, anzeige: ziel ? "an" : "aus" };
  }
  const f = flach(satz);
  const richtung = /\b(?:grosser\w*|hoher\w*|mehr|schneller\w*|starker\w*|lauter\w*|faster|bigger|larger|higher)\b/.test(f) ? 1
    : /\b(?:kleiner\w*|niedriger\w*|weniger|langsamer\w*|schwacher\w*|leiser\w*|slower|smaller|lower)\b/.test(f) ? -1 : 0;
  if (eintrag.typ === "wahl") {
    if (eintrag.stufen && richtung) {
      const stelle = eintrag.werte.findIndex((x) => x.wert === aktuell);
      const neu = eintrag.werte[Math.max(0, Math.min(eintrag.werte.length - 1, stelle + richtung))];
      if (stelle >= 0) return { ok: true, eintrag, wert: neu.wert, anzeige: neu.name };
    }
    const text = flach(wert ?? (typeof an === "boolean" ? (an ? "an" : "aus") : ""));
    const treffer = eintrag.werte.find((x) => x.worte.some((wort) => flach(wort) === text))
      || eintrag.werte.find((x) => x.worte.some((wort) => flach(wort).length > 2 && (text.includes(flach(wort)) || flach(wort).includes(text) && text.length > 2)));
    if (!treffer) return { ok: false, grund: "wert", eintrag, erlaubt: eintrag.werte.map((x) => x.name).join(", ") };
    return { ok: true, eintrag, wert: treffer.wert, anzeige: treffer.name };
  }
  // zahl
  const text = flach(wert);
  // "groesser", "ein bisschen schneller": vom jetzigen Wert aus, etwa ein
  // Achtel des Bereichs - ausser der Satz nennt selbst eine Zahl.
  if (richtung && !/\d/.test(f) && Number.isFinite(aktuell)) {
    const stufe = Math.max(eintrag.schritt, Math.round((eintrag.max - eintrag.min) / 8 / eintrag.schritt) * eintrag.schritt);
    const ziel = Number(Math.max(eintrag.min, Math.min(eintrag.max, aktuell + richtung * stufe)).toFixed(2));
    return { ok: true, eintrag, wert: ziel, anzeige: String(ziel).replace(".", ",") };
  }
  let zahlWert = eintrag.worte[text] ?? Number(String(wert ?? "").replace(",", ".").replace(/[^0-9.\-]/g, ""));
  if (!Number.isFinite(zahlWert) || String(wert ?? "").trim() === "") return { ok: false, grund: "wert", eintrag, erlaubt: `${eintrag.min} bis ${eintrag.max}` };
  zahlWert = Math.max(eintrag.min, Math.min(eintrag.max, Math.round(zahlWert / eintrag.schritt) * eintrag.schritt));
  zahlWert = Number(zahlWert.toFixed(2));
  return { ok: true, eintrag, wert: zahlWert, anzeige: String(zahlWert).replace(".", ",") };
}

const NEBENWORT = new Set(["elfix", "jeder", "nicht", "folge", "folgen", "beim", "einer", "serie", "automatisch", "automatik", "standard", "eigene", "immer"]);

/**
 * Was woertlich im Satz steht, schlaegt die Wahl des Modells: der Wert
 * ("markieren") und innerhalb einer Familie ("SponsorBlock: ...") die
 * Kategorie ("Sponsoren"). Nur, wenn die eigene Wahl nicht im Satz vorkommt.
 */
function ausSatz(schritt, satz) {
  const f = ` ${flach(satz)} `;
  let eintrag = NACH_ID.get(schritt.name);
  if (!eintrag) return schritt;
  const [familie, teil] = eintrag.name.split(": ");
  const genannt = (e) => flach(e.name.split(": ")[1] || "").split(" ").some((wort) => wort.length > 3 && f.includes(` ${wort.slice(0, 6)}`));
  if (teil && !genannt(eintrag)) {
    const andere = KATALOG.filter((e) => e.name.startsWith(`${familie}: `) && genannt(e));
    if (andere.length === 1) eintrag = andere[0];
  }
  // Trifft kein Wort der gewaehlten Einstellung den Satz, aber genau eine andere
  // derselben Art: die ("... minimiere" ist nicht "Pause bei Fokusverlust").
  const punkte = (e) => [...new Set(flach(`${e.id.replace(/_/g, " ")} ${e.name} ${(e.werte || []).flatMap((x) => x.worte).join(" ")} ${Object.keys(e.worte || {}).join(" ")}`).split(" "))]
    .filter((wort) => wort.length > 4 && !NEBENWORT.has(wort) && f.includes(` ${wort.slice(0, 6)}`)).length;
  if (!punkte(eintrag)) {
    const reihe = KATALOG.filter((e) => e.typ === eintrag.typ).map((e) => [e, punkte(e)]).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
    if (reihe.length && (reihe.length === 1 || reihe[0][1] > reihe[1][1])) eintrag = reihe[0][0];
  }
  if (eintrag.typ !== "wahl") return { ...schritt, name: eintrag.id };
  // "mit Knopf ueberspringen" nennt zwei Werte - der nach "mit/auf/als" gilt.
  const betont = eintrag.werte.filter((x) => x.worte.some((wort) => flach(wort).length > 3 && new RegExp(` (?:mit|auf|als|with|to) (?:dem |den |der |die |das |einem |einen |the |a )?${flach(wort).replace(/[^a-z0-9 ]/g, ".")} `).test(f)));
  if (betont.length === 1) return { ...schritt, name: eintrag.id, wert: betont[0].name };
  const imSatz = (x) => x.worte.some((wort) => flach(wort).length > 3 && f.includes(` ${flach(wort)} `));
  const gewaehlt = pruefen(eintrag.id, { wert: schritt.wert });
  if (gewaehlt.ok && imSatz(eintrag.werte.find((x) => x.wert === gewaehlt.wert))) return { ...schritt, name: eintrag.id };
  const treffer = eintrag.werte.filter(imSatz);
  return { ...schritt, name: eintrag.id, ...(treffer.length === 1 ? { wert: treffer[0].name } : {}) };
}

// Kommen in jedem zweiten Satz vor und sagen nichts ueber eine Einstellung.
const ALLERWELT = new Set(["serie", "serien", "folge", "folgen", "film", "filme", "elfix", "jede", "jeder", "beim", "nach", "wenn", "ansehen", "nicht", "alle", "dem", "runde", "stand"]);
// Ein Schaltwort: das Verb, oder "an", "aus" ... am Ende. Mitten im Satz ist "ein"
// nur ein Artikel und "auf" irgendetwas.
const SCHALTET = /\b(?:(?:um|ein|aus|ab)?schalt\w*|(?:de)?aktivier\w*|stell\w*|mach|macht|dreh\w*|setz|setze|wechsel\w*|nicht mehr|enable|disable|turn|switch|change)\b|\b(?:an|aus|ein|auf|ab|weg|rein|raus|on|off)(?: (?:bitte|wieder|jetzt|mal|lassen|haben|machen|please|again))*[^a-z0-9]*$/;

/**
 * Spricht der Satz ueberhaupt von einer Einstellung? Das Modell machte aus
 * "Achivement.", "ich weiss." und "Du sagst immer das selbe." dreimal "Sprache
 * je Serie merken" (30.12.2026) - ohne ein Wort davon und ohne "an" oder "aus".
 */
function belegt(schritt, satz) {
  const f = ` ${flach(satz)} `;
  if (SCHALTET.test(f)) return true;
  const eintrag = NACH_ID.get(schritt.name);
  if (!eintrag) return true;
  const worte = flach([eintrag.id.replace(/_/g, " "), eintrag.name, schritt.wert || "", ...(eintrag.werte || []).flatMap((x) => [x.name, ...x.worte]), ...Object.keys(eintrag.worte || {})].join(" ")).split(" ");
  if (worte.some((wort) => wort.length > 2 && !ALLERWELT.has(wort) && f.includes(` ${wort.slice(0, 5)}`))) return true;
  return ausSatz(schritt, satz).name !== schritt.name;
}

function lesen(objekt, pfad) {
  return String(pfad).split(".").reduce((teil, schluessel) => (teil && typeof teil === "object" ? teil[schluessel] : undefined), objekt);
}

function setzen(objekt, pfad, wert) {
  const teile = String(pfad).split(".");
  let ziel = objekt;
  for (const schluessel of teile.slice(0, -1)) {
    if (!ziel[schluessel] || typeof ziel[schluessel] !== "object") ziel[schluessel] = {};
    ziel = ziel[schluessel];
  }
  ziel[teile[teile.length - 1]] = wert;
  return objekt;
}

// Wo die Kennung allein nicht sagt, was gemeint ist.
const HINWEIS = {
  autoplay: "nächste Folge von selbst starten", fortschritt_modus: "nur Merken des Stands, nicht Autoplay",
  sponsorblock_sponsor: "bezahlte Werbung/Sponsoren", sponsorblock_interaktion: "Bitte abonnieren", geraeteabgleich: "Dienst an/aus, nicht jetzt abgleichen",
  start_youtube: "auf der Startseite", start_watchlist: "auf der Startseite", ton_boost: "Ton verstärken", start_lautstaerke: "Lautstärke jeder neuen Folge",
  watchlist_ansicht: "Raster oder Liste", design: "ganzes Design", farbschema: "hell/dunkel"
};

/** Fuer den System-Prompt: kompakt, Werte nur bei Auswahlen. */
function beschreibung() {
  return KATALOG.map((e) => (HINWEIS[e.id] ? `${zeile(e)}=${HINWEIS[e.id]}` : zeile(e))).join(", ");
}
function zeile(e) {
  return (e.typ === "schalter" ? e.id
    : e.typ === "wahl" ? `${e.id}(${e.werte.map((x) => x.worte[1] || x.name).slice(0, 8).join("/")})`
      : `${e.id}(${e.min}-${e.max})`);
}

module.exports = { KATALOG, pruefen, ausSatz, belegt, lesen, setzen, beschreibung, IDS: KATALOG.map((e) => e.id) };
