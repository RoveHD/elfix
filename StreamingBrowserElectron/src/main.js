const { app, BrowserWindow, Menu, Tray, WebContentsView, ipcMain: nativeIpcMain, net, session, shell, dialog, webFrameMain, Notification } = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("fs");
const path = require("path");
const ipcSchutz = require("./ipc-schutz");
const spielerNetz = require("./spieler-netz");
const spielerEingang = require("./spieler-eingang");
const dynexVideo = require("./dynex-video").erstellen({
  prozesse: () => [process.pid, ...app.getAppMetrics().filter(p => p.type === "Utility").map(p => p.pid)]
});
app.once("will-quit", () => dynexVideo.schliessen());
const videoUpscalingStatus = require("./video-upscaling-status");
const cfSession = require("./cf-session");
let sprachchatFenster = null;
let sprachchatDuckAktiv = false;
const ipcMain = ipcSchutz.absichern(nativeIpcMain, kanal => kanal.startsWith("spieler:")
  ? { inhalt: spielerView?.webContents, datei: path.join(__dirname, "renderer", "spieler.html") }
  : { inhalt: mainWindow?.webContents, datei: path.join(__dirname, "renderer", "index.html") });
const {
  extractDiscoverItems,
  extractPosterFallbacks,
  extractNewReleaseItems,
  extractHeroItem,
  extractUnplayableEpisodes,
  extractGenres,
  extractCatalogItems,
  extractRelatedItems,
  extractTitleMeta,
  extractPagination,
  seitenAdresse,
  seitenStichprobe,
  extractReleaseDate
} = require("./discover");
const taste = require("./taste");
// Wie s.to- und AniWorld-Adressen gebaut sind (alte und neue Formen, Filme).
const folgenadresse = require("../shared/folgenadresse");
// Der Anbieterkalender. Eigenes Modul, damit die Android-App dieselbe Runde
// faehrt statt einer zweiten - die Parser dazu stehen in discover.js.
const kalender = require("./kalender");
// Der Schritt von der Messung zur Sitzung. Eigenes Modul, damit das Telefon
// dieselbe Wiedergabezeit zaehlt und nicht gar keine.
const sitzungslauf = require("./sitzungslauf");
const { WatchpartyRaeume, raumcodesAufraeumen } = require("./watchparty-raeume");
const watchpartySync = require("./watchparty-sync");
const watchpartyAbfrage = require("./watchparty-abfrage").erstellen();
const watchpartyAutostart = require("./watchparty-autostart");
// Ob zu einer abgeschlossenen Serie Nachschub erschienen ist. Eigenes Modul,
// damit das Telefon dieselbe Entscheidung trifft und nicht auf einen laufenden
// Rechner warten muss - siehe den Kopf von nachschub.js.
const nachschub = require("./nachschub");
const startphasen = require("./startphasen");
const startfreigabe = require("./startfreigabe");
// Der Abgleich zwischen den eigenen Geraeten. Er faehrt zum selben Relay wie
// die Watchparty, haengt aber an keinem Raum und an keinem Beitritt: ein
// Schluessel, und Laptop und Rechner haben denselben Stand.
const { Geraeteabgleich, SITZUNG_PRAEFIX } = require("./geraete");
const geraeteSchluessel = require("./geraete-schluessel");
const geraeteStand = require("./geraete-stand");
const { Hochrechner, animejanaiVorhanden, realesrganVorhanden } = require("./hochrechner-dienst");
const hochrechnerRegeln = require("./hochrechner");
// Die beste Bildstufe beim Hoster. Eigenes Modul, damit die Auswahl gegen
// nachgebaute Stufenlisten pruefbar bleibt statt nur als Zeichenkette zu reisen.
const voeQualitaet = require("./voe-qualitaet");
// Die Adresse hinter dem Hoster. Drei Module, damit jeder Schritt fuer sich
// pruefbar bleibt: die Kacheln der Folgenseite (direktlinks), der Weg durch die
// Weiterleitungen (direktlauf) und das Lesen des Quelltexts (direktquelle).
const direktlinks = require("./direktlinks");
const direktfolgen = require("./direktfolgen");
const animeFiller = require("./anime-filler");
const spoilerschutz = require("./spoilerschutz");
const spoilerRaumStaende = new Map();
const spoilerGesendet = new Map();
const queueBestaetigt = new Set();
const queueStarts = new Map();
const queueManuell = new Map();
const queueLetzterStart = new Map();
const queueVorbereitungen = new Map();
let queueYoutubeMitgliedschaft = "";
const direktlauf = require("./direktlauf");
const direktbeobachtung = require("./direktbeobachtung");
const direktquelle = require("./direktquelle");
const streamspur = require("./streamspur");
// Die YouTube-Watchparty. Eigener Modus, eigene Sync-Logik - sie teilt sich mit
// der Watchparty fuer Serien nur die Leitung.
const { YoutubeWatchparty } = require("./youtube-watchparty");
const youtubeSync = require("./youtube-sync");
const youtubeTeilnehmer = require("./youtube-teilnehmer");
const youtubeQueue = require("./youtube-queue");
let youtubeQueueVorbereitung = null;
const youtubeTeilnehmerStand = new WeakMap();
const sponsorblock = require("./sponsorblock");
const youtubeDislikes = require("./youtube-dislikes");
const skipsegmente = require("./skipsegmente");
const untertitelwahl = require("./untertitelwahl");
const sicherung = require("./sicherung");
const titelModul = require("./titel");
const empfehlung = require("./empfehlung");
const empfehlungslauf = require("./empfehlungslauf");
const metadatenModul = require("./metadaten");
const statistik = require("./statistik");
const wrappedParty = require("./wrapped-party");
const { AdblockEngine } = require("./adblock-engine");
const kosmetik = require("./adblock-kosmetik");
const verifizierungstor = require("./verifizierungstor");
const anbieteransicht = require("./anbieteransicht");
const youtube = require("./youtube");
const openings = require("./openings");
const cacheSchreibaufschub = require("./cache-schreibaufschub");
const cacheSchreibkanal = require("./cache-schreibkoordinator").erstellen();
const { createSearchCoordinator } = require("./search-coordinator");
const searchCoordinator = createSearchCoordinator({ ttlMs: 12000, maxEntries: 24 });
const searchOwners = new WeakSet();

// Mit ELFIX_EMPFEHLUNG_DEBUG=1 gestartet, schreibt das Empfehlungssystem in
// die Konsole, woher die Punkte jedes Vorschlags kommen. Nicht in der
// Oberflaeche sichtbar - das ist ein Werkzeug zum Nachvollziehen, kein Feature.
const EMPFEHLUNG_DEBUG = process.env.ELFIX_EMPFEHLUNG_DEBUG === "1";
const providerModel = require("../shared/provider-model");
// Ein Anbieter zieht um: welche Adresse mitwandert und welche nicht. Eigenes
// Modul, damit sich das ohne laufende App pruefen laesst - es geht durch jeden
// Eintrag der Watchlist, und ein Fehler darin faellt erst auf, wenn nichts mehr
// zu oeffnen ist.
const umzug = require("./umzug");
const fassung = require("./fassung");
// Das Handy als Fernbedienung: Verbindung zum Relay und der Kopplungscode.
const { Fernbedienung, codeErzeugen, kopplungsAdresse, webAdresse, relayLage, relayHinweis } = require("./fernbedienung");
// Ein QR-Code, selbst gerechnet - fuer das Handy, damit die Adresse samt Code
// nicht abgetippt werden muss.
const qr = require("./qr");
const bildausschnitt = require("../shared/bildausschnitt");

// Die Fortschrittsregeln stehen nicht mehr hier, sondern in ./fortschritt -
// und damit auch der Android-App zur Verfuegung, die dieselbe Datei in ihren
// Kern laedt. Die Namen kommen unveraendert herein, damit jede Aufrufstelle
// bleiben kann, wie sie war.
const fortschritt = require("./fortschritt");
// Die eine Antwort auf "welcher Titel ist das?" - und die Watchlist, die darauf
// aufbaut. Siehe den Kopf von src/watchlist.js: vorher gab es vier Antworten,
// und wo zwei davon aufeinandertrafen, entstanden doppelte Eintraege.
const watchlist = require("./watchlist");
const messung = require("./messung");
const seitendaten = require("./seitendaten");
const bildnachreichung = require("./bildnachreichung");
const trefferbild = require("./trefferbild");
const protokoll = require("./protokoll");
const schnellsuche = require("./schnellsuche");
const ablage = require("./ablage");
const {
  absoluteHttpUrl,
  appendMediaActivity,
  favoriteMatchesCurrentProviderTitle,
  favoriteReplacementKey,
  hasNewEpisodeAfterCompletedFavorite,
  mediaDiagnosticDecisionText,
  nextEpisodeAfterFavoriteUrl,
  nextEpisodeContinueUrl,
  darfNaechsteFolgeSein,
  repairTrimmedSeriesTail,
  unplayableEpisodeSet,
  MIN_WATCH_TIME_SECONDS,
  WATCHPARTY_MIN_WATCH_SECONDS,
  BACKWARD_WATCH_TIME_SECONDS,
  COMPLETED_PROGRESS_PERCENT,
  AKTIVITAET_ZUSAMMEN_MS,
  appendCompletedEpisode,
  cleanBaseMediaTitle,
  cleanTitle,
  compareEpisodeIdentity,
  durchlaeufe,
  endeSchwelle,
  episodeIdentity,
  serienTitel,
  serienKennungAusUrl,
  gepruefteSeitendaten,
  favoriteProgressTargetLabel,
  firstEpisodeUrl,
  hasContinueProgressRecord,
  incrementEpisodeUrl,
  inferMediaType,
  isAllowedResultHost,
  isCompletedProgress,
  isExplicitFilmUrl,
  isFavoriteProgressUrl,
  isFirstEpisodeIdentity,
  isSequentialFavoriteProgress,
  isTrackableMediaUrl,
  istAbspielseite,
  isValidMediaProgress,
  isWholeMediaCompleted,
  mediaActivityLabel,
  mediaProgressPercent,
  mediaPromotionBlockReason,
  mediaSlugFromUrl,
  mediaTypeForProgressUrl,
  normalizeActivity,
  normalizeCompletedEpisodes,
  normalizeFavoriteUrl,
  normalizeMediaType,
  replaceEpisodeUrl,
  sanitizePositiveNumber,
  sanitizeProgress,
  stripWww,
  titelAusSlug,
  titleFromPath,
  uebernahmeSchwelle,
  vonHandAnlegen,
  wiederansehenBeginnen,
} = fortschritt;

// Einzige Ausnahme: ob die Runde gerade eine Folge vorgibt, weiss nur der
// Hauptprozess. Die Regel selbst steht im Modul, die Auskunft kommt von hier.
function shouldPromoteMediaProgress(existing, url, progressState) {
  return fortschritt.shouldPromoteMediaProgress(existing, url, {
    ...progressState,
    watchpartyFuehrt: watchpartyGibtFolgeVor(url)
  });
}

// Der Weg vom geteilten Modul zurueck in den Hauptprozess.
//
// Die Regel entscheidet und gibt zurueck, was zu tun ist; hier wird es getan:
// ablegen, anzeigen, in die Diagnose schreiben, der Watchparty melden. Das ist
// die ganze Trennung - dieselbe Rechnung laeuft auf dem Telefon, nur landet sie
// dort in anderen Haenden.
function recordMediaActivity(provider, url, meta = {}, options = {}) {
  if (options.label === "Geöffnet") merkeGeoeffneteFolge(url);
  const ergebnis = fortschritt.medienStandVerbuchen({
    favoriten: favorites,
    aktiverFavoritId: activeFavoriteId,
    watchpartyFuehrt: watchpartyGibtFolgeVor(url)
  }, provider, url, meta, options);

  favorites = ergebnis.favoriten;
  for (const diagnose of ergebnis.diagnosen) {
    logMediaDiagnostic(provider, url, diagnose.art, diagnose.text, diagnose.angaben);
  }
  for (const meldung of ergebnis.meldungen) sendToast(meldung);
  if (!ergebnis.eintrag) return null;

  saveFavorites();
  sendActiveState();
  reportWatchpartyProgress(ergebnis.eintrag);
  return ergebnis.eintrag;
}

// Bestaetigt nur den Nachschubhinweis: Oeffnen ist kein Gesehen-Markieren.
// Vor dem Buchen aufrufen, solange die bisherige Hinweis-Zielfolge feststeht.
function merkeGeoeffneteFolge(url) {
  if (!fortschritt.nachschubHinweisGeoeffnet(favorites, url)) return;
  saveFavorites();
  sendActiveState();
}

// Dieselbe Trennung fuer die Serien-Eckdaten: die Regel im Modul, die Anzeige
// hier.
function applyFavoriteSeriesBounds(favorite, meta = {}, currentUrl = favorite?.url || "") {
  const meldungen = [];
  const geaendert = fortschritt.applyFavoriteSeriesBounds(favorite, meta, currentUrl, meldungen);
  for (const meldung of meldungen) sendToast(meldung);
  return geaendert;
}

const LEGACY_DATA_DIR = path.join(app.getPath("appData"), "GlobalSearchHub");
const DATA_DIR = path.join(app.getPath("appData"), "ELFIX");
// Das rollende Protokoll (src/protokoll.js): alles, was der Hauptprozess auf
// die Konsole schreibt, landet geschwaerzt zusaetzlich in
// DATA_DIR/protokoll/protokoll*.log - drei Dateien zu je 2 MB. Daraus entsteht
// der Fehlerbericht in den Einstellungen.
const appProtokoll = protokoll.erstellen({ verzeichnis: path.join(DATA_DIR, "protokoll") });
protokoll.konsoleMitschreiben(appProtokoll);
appProtokoll.altlastenSchwaerzen();
appProtokoll.schreiben("info", `ELFIX ${app.getVersion()} startet (Electron ${process.versions.electron}, `
  + `${process.platform} ${require("os").release()})`);
// Nur mitschreiben, nicht abfangen: ein "uncaughtException"-Horcher wuerde den
// Absturz verschlucken, der Monitor sieht ihn nur.
process.on("uncaughtExceptionMonitor", (fehler, herkunft) => {
  appProtokoll.schreiben("error", `Unbehandelter Fehler (${herkunft}):`, fehler);
  appProtokoll.sofort();
});
const PROVIDER_FILE = path.join(DATA_DIR, "providers.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
// Die alte Datei aus der Zeit des Eigenbau-Parsers. Sie wird beim Start
// geloescht: ihr Inhalt - ein paar tausend Domainnamen - ist gegenueber den
// echten Listen wertlos, und stehen lassen hiesse, sie nie wieder loszuwerden.
const LEGACY_FILTER_CACHE_FILE = path.join(DATA_DIR, "filter-cache.json");
// Hier liegen die Rohtexte der AdGuard-Listen, eine Datei je Liste. tsurlfilter
// kennt kein eigenes Speicherformat, aus dem sich eine fertige Engine laden
// liesse - gebaut wird sie bei jedem Start neu, aber eben aus der Platte statt
// aus dem Netz. Ohne Internet startet ELFIX damit mit dem letzten guten Stand.
const FILTER_LIST_DIR = path.join(DATA_DIR, "filterlisten");
// Die AdGuard-Nummer der Tracking-Liste. Ueber sie entscheidet der Schalter
// "Tracking-Schutz", ohne dass die Engine dafuer neu gebaut werden muss.
const TRACKING_LISTEN_ID = 3;
const FAVORITES_FILE = path.join(DATA_DIR, "favorites.json");
const SESSION_FILE = path.join(DATA_DIR, "sitzungen.json");
const TASTE_FILE = path.join(DATA_DIR, "taste-cache.json");
// Externe Metadaten liegen in einer eigenen Datei, nicht im Geschmacks-Cache.
// Sie haben eine ganz andere Lebensdauer: Anbieterseiten veralten in Tagen,
// eine TMDB-Sammlung in Jahren. Und beim Verwerfen des einen soll das andere
// nicht mitgehen - die Zuordnung von 800 Titeln noch einmal zu holen, waere
// der teuerste Teil des Ganzen.
const METADATEN_FILE = path.join(DATA_DIR, "metadaten-cache.json");
const SKIPSEGMENTE_FILE = path.join(DATA_DIR, "skipsegmente-cache.json");
const ANIME_FILLER_FILE = path.join(DATA_DIR, "anime-filler-cache.json");
const WATCHPARTY_FILE = path.join(DATA_DIR, "watchparty.json");
// Der Spiegel des Geraeteabgleichs: was zuletzt hinausging oder hereinkam.
// Ohne ihn faengt jeder Start von vorn an und meldet den ganzen Bestand noch
// einmal - richtig waere das Ergebnis trotzdem, aber es waere viel Laerm.
const GERAETE_FILE = path.join(DATA_DIR, "geraete.json");
const HOCHRECHNER_DIR = path.join(DATA_DIR, "hochrechner");
// Welche Synchronfassung eine Serie hat - Deutsch, Untertitel, Englisch.
// Ebenfalls eigene Datei und aus demselben Grund: sie gilt der Serie und nicht
// dem Eintrag, unter dem sie gerade in der Watchlist steht.
const FASSUNGEN_FILE = path.join(DATA_DIR, "fassungen.json");
// Wie weit die Fernbedienung springt. Vorwaerts groesser als rueckwaerts: nach
// vorn spult man ueber etwas hinweg, zurueck holt man etwas nach, das man eben
// verpasst hat.
const FERN_VOR_S = 30;
const FERN_ZURUECK_S = 10;
// Die Sprachen von "Hey Elfix" - Erkennung (je ein Vosk-Modell) und Befehle.
const SPRACHSUCHE_SPRACHEN = ["de", "en", "fr", "es", "it"];
// Das Projekt-Repository. Eine Stelle, an der die Adresse steht: die
// Update-Anzeige verlinkt darauf, und "Hilfe & Support" oeffnet den
// Issue-Bereich darunter.
const REPOSITORY_URL = "https://github.com/RoveHD/elfix";
const SESSION_PARTITION = "persist:streaming-browser";
const MAX_BLOCK_LOG = 400;
const MAX_MEDIA_LOG = 300;
const SETTINGS_SCHEMA_VERSION = 4;
// 2 seit 1.32.0: nachgetragene Saetze tragen die Kennung des Titels statt der
// des Favoriten, damit zwei Geraete dieselbe Vorgeschichte nicht doppelt
// fuehren.
const SITZUNG_SCHEMA_VERSION = 2;
// Die Listennummern sind die von AdGuard - sie stecken spaeter in jedem
// Treffer und machen nachvollziehbar, aus welcher Liste eine Regel kam.
//
// "Social Media" (4) ist bewusst nicht dabei: die Liste raeumt Teilen-Knoepfe
// und Like-Zaehler weg. Auf Anbieter- und Hosterseiten gibt es die kaum, und
// fuer Fake-Gewinnspiele, Casino-Einblendungen und Popunder traegt sie nichts
// bei - sie kostete nur Speicher. "German" (6) ist neu und deckt genau das ab,
// was auf deutschsprachigen Streaming-Seiten laeuft.
const ADGUARD_FILTER_LISTS = [
  {
    id: 2,
    name: "AdGuard Base Filter",
    url: "https://filters.adtidy.org/extension/chromium/filters/2.txt"
  },
  {
    id: 3,
    name: "AdGuard Tracking Protection",
    url: "https://filters.adtidy.org/extension/chromium/filters/3.txt"
  },
  {
    id: 14,
    name: "AdGuard Annoyances",
    url: "https://filters.adtidy.org/extension/chromium/filters/14.txt"
  },
  {
    id: 6,
    name: "AdGuard German Filter",
    url: "https://filters.adtidy.org/extension/chromium/filters/6.txt"
  }
];

let mainWindow;
let browserSession;
const anbieterSeitenAnsicht = anbieteransicht.erstellen({ WebContentsView,
  eltern: () => mainWindow, sitzung: () => browserSession,
  grenzen: () => spielerView?.getBounds() || browserBounds,
  zustandScript: () => verifizierungstor.zustandScript(), persistieren: cfSitzungPersistieren,
  maskeScript: (kennung, phase) => verifizierungstor.dialogMaskeScript(kennung, phase),
  verbinden: (inhalt, provider) => {
    webContentsProvider.set(inhalt.id, provider.id);
    inhalt.once("destroyed", () => webContentsProvider.delete(inhalt.id));
  } });
let providers = [];
let favorites = [];
let settings = defaultSettings();
let activeProviderId = null;
let activeFavoriteId = null;
let activeView = null;
let browserBounds = { x: 0, y: 130, width: 1200, height: 700 };
let isContentFullscreen = false;
const providerViews = new Map();
const providerViewRecords = new WeakMap();
// Folgenlisten, die der eigene Player nachlaedt, duerfen die aktive
// Anbieteransicht nicht umstellen. Deren Navigation loest den gesamten
// Seiten-Lebenszyklus aus und konkurriert mit der laufenden Medienquelle.
const folgenWerkbaenke = new Map();
const webContentsProvider = new Map();
const attachedProviderViews = new Set();
const providerResumeState = new Map();
const mediaProgressTimers = new Map();
const providerAutoplayRequests = new Map();
const blockedRequests = [];
const mediaDiagnostics = [];
const mediaConsoleLogState = new Map();
const seasonInfoCache = new Map();
let watchpartyShared = [];
let watchpartyLokal = { shared: [], joined: [] };
const watchpartyWiederhergestellt = new Set();
// Ein Raum darf die lokale Wiederherstellungsvorlage erst ersetzen, wenn sein
// Relay-Zustand wirklich angekommen ist. "Wiederhergestellt" bedeutet nur,
// dass der erste Zustand bearbeitet und gegebenenfalls Share/Enter verschickt
// wurde; bestaetigt ist er erst ohne Nachtrag oder mit der Antwort darauf.
const watchpartyZustandBestaetigt = new Set();
const watchpartyWiederherstellungsBarrieren = new Map();
let watchpartyBarriereNummer = 0;
const watchpartySprung = new Map();
const watchpartyBildNachgereicht = new Set();
// Serien, fuer die dieses Geraet die Live-Steuerung abgeschaltet hat, und
// Folgen, an die es sich schon einmal angehaengt hat.
const watchpartyLiveAus = new Set();
const watchpartyAngeklinkt = new Set();
// Das zuletzt angewendete Ereignis je Runde und Titel: laufende Nummer,
// Zeitstempel und Folge. Daran werden Nachzuegler erkannt, die sich unterwegs
// ueberholt haben - ein verspaetetes Play nach einem neueren Pause etwa.
const watchpartyLetztesEreignis = new Map();
// Kennung des laufenden Players je Anbieter. Sie wechselt bei jeder Navigation
// und damit bei jeder Folge: daran erkennt das Relay, dass hier ein neuer
// Aufenthalt beginnt. Ohne das gaelte ein alter Player weiter als aktiv - und
// jemand, der laengst woanders ist, bliebe Host.
const watchpartySitzung = new Map();
// Ein Folgenwechsel aus dem eigenen Player wird vor der unsichtbaren
// Werkbank-Navigation gemeldet. Die Navigation selbst darf ihn danach nicht
// ein zweites Mal senden; ein empfangener Wechsel soll ebenfalls kein Echo
// erzeugen. Je Anbieter stehen hier alle gerade laufenden, ausdruecklich
// stummen Zielaufrufe. Mehrere Wechsel koennen sich ueberlappen, waehrend die
// Werkbank sie nacheinander laedt.
const watchpartyFolgenwechselStumm = new Map();
// Woran dieses Geraet zuletzt als anwesend gemeldet war. Verlaesst es die
// Folge - Startseite darueber, andere Serie, auf privat gestellt -, wird das
// ausdruecklich abgemeldet. Nur still zu werden reicht nicht: bis der
// Herzschlag ablaeuft, stuende man bei den anderen noch in der Leiste.
let watchpartyAnwesend = null;
// Ein Sprungwunsch verfaellt, wenn die Folge nicht bald startet.
const WATCHPARTY_SPRUNG_GUELTIG_MS = 3 * 60 * 1000;
// Im Normalfall meldet die Seite selbst, sobald sich etwas tut. Dieser Takt ist
// nur die Rueckfallebene, falls sich das Melde-Skript nicht einhaengen konnte.
const WATCHPARTY_STAND_INTERVALL_MS = 5000;
const nextEpisodePromptState = new Map();
const nextEpisodeAutostartState = new Map();
// "Nach dieser Folge aufhoeren", je Anbieter und je Folge. Einmalig von Bauart:
// der Wechsel zur naechsten Folge loest did-navigate aus, und dort wird der
// Merker geleert - er kann also gar nicht auf die uebernaechste durchschlagen.
const stopNachFolge = new Map();
let nextEpisodeLogState = "";
const SEASON_INFO_CACHE_MS = 6 * 60 * 60 * 1000;
// So lange wird auf die Bestaetigung des Raums gewartet, bevor das Teilen als
// gescheitert gilt.
const WATCHPARTY_BESTAETIGUNG_MS = 4000;
// Jeder Raum ist eine eigene Verbindung - irgendwo muss Schluss sein.
const WATCHPARTY_MAX_RAEUME = 8;
// Kennzeichen fuer "kein Raum, nur fuer mich". Eine leere Antwort aus dem
// Auswahlmenue heisst dagegen abgebrochen.
const PRIVAT = "__privat";
// Wie alt die Filterlisten hoechstens sein duerfen, bevor sie beim Start neu
// geholt werden.
const FILTER_MAX_ALTER_MS = 7 * 24 * 60 * 60 * 1000;
// So lange muss der Raum-Zustand ruhen, bevor daraus Schluesse gezogen werden:
// Beitritte nach dem Verbinden brauchen eine Rundreise zum Relay.
const WATCHPARTY_RUHE_MS = 6000;
// Ein eigenes Bild liegt als Data-URL in der Ablage. Die Oberflaeche
// verkleinert vorher; diese Grenze faengt ab, was trotzdem zu gross ankommt.
const CUSTOM_BILD_MAX_ZEICHEN = 3 * 1024 * 1024;
// Abgeschlossene Serien auf Nachschub pruefen: wie viele je Durchgang und wie
// oft. Jede kostet zwei Seitenaufrufe, deshalb in kleinen Portionen.
const NEUE_FOLGEN_PRO_LAUF = 6;
const NEUE_FOLGEN_INTERVALL_MS = 6 * 60 * 60 * 1000;
// Version des Geschmacks-Caches. Wird sie erhoeht, verwirft loadTasteCache die
// alten Listen - sonst haengen sechs Stunden lang die alten, abgeschnittenen
// Kandidaten in der Ablage.
// 3: die Bilderkennung hat sich geaendert. Gespeicherte Kacheln tragen
// deshalb teils das Poster der Nachbarkachel und einen Titel mit angehaengtem
// Genre ("Avatar - Der Herr der Elemente Zeichentrick") - das ist nicht alt,
// sondern falsch, und muss weg.
const TASTE_CACHE_VERSION = 3;
let tasteCache = null;
let tasteCacheAblage = null;
let metadatenCacheAblage = null;
const autoplayConsoleLogState = new Map();
const AUTOPLAY_POLL_MS = 700;
const NEXT_EPISODE_PROMPT_PERCENT = 90;
const NEXT_EPISODE_COUNTDOWN_SECONDS = 5;
const FRAME_SCRIPT_TIMEOUT_MS = 3000;
const AUTOSTART_REVEAL_TIMEOUT_MS = 22000;
const AUTOSTART_EXTRA_WAIT_MS = 8000;
// Die Startlast: wie lange sie hoechstens wartet, wenn sich die Oberflaeche
// nie meldet, und wie lange nach ihrer Meldung noch. Siehe startlastPlanen().
const STARTLAST_NOTUHR_MS = 2500;
/** So lange wartet ein Anbieteraufruf hoechstens auf das Leeren des Zwischenspeichers. */
const BROWSERDATEN_FRIST_MS = 10000;
const STARTLAST_RUHE_MS = 700;
const CURTAIN_DIR = path.join(DATA_DIR, "curtain");
const VIEW_BACKGROUND_COLOR = "#070a10";
let pendingAutostart = null;
let curtainView = null;
const overlayReasons = new Set();
// Steht auf dem Leeren des Anbieter-Zwischenspeichers, solange es laeuft. Wer
// eine Anbieterseite laedt, wartet darauf: eine Seite, die waehrend des
// Leerens laedt, verloere ihren Zwischenspeicher gleich wieder.
let browserdatenFrei = Promise.resolve();
let adblock;
let updateState = {
  status: "idle",
  message: "Noch nicht geprüft.",
  progress: 0,
  version: app.getVersion(),
  availableVersion: "",
  downloaded: false,
  installing: false,
  error: ""
};

app.setName("ELFIX");
// Ohne diese Kennung zeigt Windows Benachrichtigungen einer Electron-App gar
// nicht an oder schreibt "electron.app.Elfix" darueber. Sie muss zu der aus
// electron-builder passen, sonst findet Windows die App nicht wieder.
if (process.platform === "win32") app.setAppUserModelId("com.rovehd.elfix");
// Weiches Scrollen mit dem Mausrad statt Sprung je Raste (7.12.2026: "das
// scrollen auf der startseite ist echt nervig").
app.commandLine.appendSwitch("enable-smooth-scrolling");
// Mehr Vorrat im eigenen Player (9.12.2026: "am PC mehr preloaden"). Chromium
// haelt je Videoquelle sonst nur rund 150 MB - bei AnimeJaNai (15 Mbit/s) gut
// eine Minute. 500 MB tragen die drei Minuten, die der Player jetzt anfordert.
app.commandLine.appendSwitch("mse-video-buffer-size-limit-mb", "500");
app.commandLine.appendSwitch("mse-audio-buffer-size-limit-mb", "40");

/*
 * Der Hintergrund: ELFIX als Hochrechner fuer den Fernseher, ohne Fenster.
 *
 * "Anime4K from the PC soll auch funktionieren wenn elfix aus ist" (8.12.2026).
 * Ein eigener Dienst neben der App waere ein zweites Programm mit eigener
 * Installation und eigenem Ausweis. Stattdessen bleibt ELFIX selbst im
 * Infobereich, wenn man das Fenster schliesst - aber nur, solange es dort
 * etwas zu tun gibt: Hochrechner an, ein Geraeteschluessel da. Und mit
 * "--hintergrund" startet es nach der Windows-Anmeldung gleich unsichtbar.
 *
 * Nur eine ELFIX-Instanz: ein zweiter Start holt das versteckte Fenster nach
 * vorn, statt einen zweiten Hochrechner auf denselben Port zu setzen. In der
 * Entwicklungsfassung nicht - die soll neben nichts laufen und nichts sperren.
 */
let hintergrundStart = process.argv.includes("--hintergrund");
let elfixBeenden = false;
let hintergrundSymbol = null;
if (app.isPackaged && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => fensterAusDemHintergrund());
}

function hintergrundErwuenscht() {
  return settings?.hochrechner?.enabled === true && settings?.hochrechner?.hintergrund !== false
    && Boolean(hochrechnerZugang());
}

function hintergrundSymbolZeigen() {
  if (hintergrundSymbol && !hintergrundSymbol.isDestroyed()) return;
  try {
    hintergrundSymbol = new Tray(path.join(app.getAppPath(), "build", "icon.ico"));
  } catch (fehler) {
    console.warn("[ELFIX HINTERGRUND] Kein Symbol im Infobereich:", fehler?.message || fehler);
    hintergrundSymbol = null;
    return;
  }
  hintergrundSymbol.setToolTip("ELFIX – rechnet im Hintergrund für den Fernseher hoch");
  hintergrundSymbol.setContextMenu(Menu.buildFromTemplate([
    { label: "ELFIX öffnen", click: () => fensterAusDemHintergrund() },
    { type: "separator" },
    { label: "Beenden", click: () => { elfixBeenden = true; app.quit(); } }
  ]));
  hintergrundSymbol.on("double-click", () => fensterAusDemHintergrund());
}

function hintergrundSymbolEntfernen() {
  if (hintergrundSymbol && !hintergrundSymbol.isDestroyed()) hintergrundSymbol.destroy();
  hintergrundSymbol = null;
}

// Fenster zu, ELFIX bleibt: nichts darf weiterlaufen, was man hoert oder was
// das Mikrofon offen haelt. Nur der Hochrechner arbeitet weiter.
function inDenHintergrund() {
  pauseActivePlayback(true);
  sprachchatFenster?.schliessen();
  sprachsuche?.schliessen();
  sitzungenSchliessen();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
  hintergrundSymbolZeigen();
  appProtokoll.schreiben("info", "ELFIX laeuft im Hintergrund weiter (Hochrechner)");
}

function fensterAusDemHintergrund() {
  hintergrundStart = false;
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (app.isReady()) createMainWindow();
    return;
  }
  if (!hauptfensterBereit) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  // Ueber hauptfensterZeigen(): dort sitzt das Tor, und nur dort wird maximiert.
  if (!mainWindow.isVisible()) hauptfensterZeigen();
  mainWindow.focus();
  if (settings.sprachsuche?.weckwort === true) sprachsucheHolen().starten("weckwort").catch(() => {});
  if (!hintergrundErwuenscht()) hintergrundSymbolEntfernen();
}

// Mit Windows starten - unsichtbar, nur als Hochrechner. Nur die installierte
// Fassung traegt sich ein; die Entwicklungsfassung wuerde electron.exe in den
// Autostart schreiben.
function hintergrundAutostartAbgleichen() {
  if (!app.isPackaged || process.platform !== "win32") return;
  const soll = hintergrundErwuenscht();
  try {
    const ist = app.getLoginItemSettings({ args: ["--hintergrund"] }).openAtLogin;
    if (ist !== soll) app.setLoginItemSettings({ openAtLogin: soll, args: ["--hintergrund"] });
  } catch (fehler) {
    console.warn("[ELFIX HINTERGRUND] Autostart:", fehler?.message || fehler);
  }
}

app.whenReady().then(async () => {
  adblock = new AdblockEngine();
  ensureDataDir();
  ablage.zwischenAufraeumen(DATA_DIR);
  // Die gelernten Intromarken sind entfallen (Dezember 2026). Ihre Datei
  // raeumt der Start weg; die Knoepfe kommen nur noch aus AniSkip und Co.
  try { fs.rmSync(path.join(DATA_DIR, "marken.json"), { force: true }); } catch (_) {}
  providers = loadProviders();
  favorites = loadFavorites();
  // Einmalig: eigene Bilder aus der Zeit nachziehen, als sie nur an einer
  // einzelnen Kachel hingen.
  if (verteileEigeneBilder(favorites)) saveFavorites();
  // Wurde beim Laden ein YouTube-Eintrag geradegezogen oder ein Short
  // aussortiert, gilt das sofort - sonst stuende die Reparatur nur im
  // Speicher und die Ablage saehe bis zur naechsten Aenderung weiter falsch
  // aus.
  // Slug-Titel ("Marvels Cloak Dagger") durch den echten eines anderen
  // Eintrags zum selben Werk ersetzen - siehe fortschritt.titelVonGeschwistern.
  titelGeradegezogen += fortschritt.titelVonGeschwistern(favorites);
  if (youtubeGeradegezogen || filmeUmgezogen || titelGeradegezogen) saveFavorites();
  settings = loadSettings();
  saveSettings();
  // Erst jetzt moeglich: der Nachtrag braucht beide Seiten - die Anbieterliste
  // und den Merker aus den Einstellungen.
  youtubeAnbieterNachtragen();
  // Aus dem vorhandenen Verlauf uebernehmen, was sicher ableitbar ist -
  // ohne Wiedergabezeit, die es dort nie gab.
  // Erst die Kennungen angleichen, dann nachtragen: das Nachtragen vergleicht
  // gegen die vorhandenen Kennungen, und die muessen dafuer schon die neuen sein.
  sitzungenKennungenAngleichen();
  sitzungenNachtragen();
  watchpartyLokal = loadWatchpartyLocal();

  browserSession = session.fromPartition(SESSION_PARTITION, { cache: true });
  configureBrowserSession();
  if (settings.browser.cacheMode !== "normal") {
    // Ohne await. Das Leeren betrifft die Anbietersitzung - je nach Stand ein
    // paar hundert Megabyte, und es dauert Sekunden. Bisher stand es vor
    // createMainWindow(): der ganze Start wartete auf eine Aufraeumarbeit, von
    // der niemand etwas sieht, und erst danach fing die Oberflaeche ueberhaupt
    // an zu laden.
    //
    // Warten muss nur, wer die Anbietersitzung wirklich benutzt - siehe
    // browserdatenFrei. Die Startseite braucht sie nicht.
    //
    // Mit Frist, und das ist keine Vorsicht auf Verdacht: liegt der Ordner der
    // Sitzung gesperrt da - eine zweite Instanz, ein haengender Vorgaenger,
    // ein Virenscanner -, kommt aus clearStorageData nie eine Antwort. Ohne
    // Frist wartete dann *jeder* Anbieteraufruf fuer immer, und die App saehe
    // aus, als lade sie ewig. Der Riegel soll ein gleichzeitiges Leeren
    // verhindern, nicht die Wiedergabe.
    browserdatenFrei = Promise.race([
      clearBrowserDataPreservingLogin().catch(() => {}),
      new Promise((fertig) => { setTimeout(fertig, BROWSERDATEN_FRIST_MS).unref?.(); })
    ]);
  }
  installAdblock();
  trailerRahmenErlauben();
  // Die Reihenfolge zaehlt: das Fenster entsteht zuerst (unsichtbar, es soll
  // waehrend der Pruefung schon laden), dann faengt das Tor an zu messen, und
  // erst dann laeuft die Pruefung los. Andersherum koennte eine sehr schnelle
  // Antwort auf ein Tor treffen, das es noch nicht gibt.
  createMainWindow();
  startTorBeginnen();
  setupAutoUpdater();
  syncWatchparty();
  // Erst den Spiegel, dann einrichten: ohne ihn haelt der Abgleich den ganzen
  // Bestand fuer neu und meldet ihn beim Start noch einmal hinaus.
  geraete.ablageSetzen(loadGeraeteSpiegel());
  syncGeraete();
  syncFern();
  syncHochrechner({ laden: true });
  // Die Leiste lebt davon, dass jeder laufend sagt, wo er steht.
  setInterval(() => { meldeWatchpartyStand().catch(() => {}); }, WATCHPARTY_STAND_INTERVALL_MS).unref?.();
  // Die Notbremse der YouTube-Watchparty. Sie laeuft immer mit und steigt
  // sofort wieder aus, solange kein YouTube-Modus aktiv ist.
  setInterval(() => { youtubeAbgleichen().catch(() => {}); }, YOUTUBE_ABGLEICH_TAKT_MS).unref?.();
  // Werbefilter und Reparatur laufen nicht mehr von hier los, sondern erst,
  // wenn die Oberflaeche steht - siehe startlastPlanen().
  startlastPlanen(STARTLAST_NOTUHR_MS);
  // Abgeschlossene Serien auf neue Folgen pruefen - erst nach dem Start, damit
  // das Fenster nicht darauf wartet, danach in ruhigem Takt.
  setTimeout(() => pruefeNeueFolgen().catch(() => {}), 20000).unref?.();
  setInterval(() => pruefeNeueFolgen().catch(() => {}), NEUE_FOLGEN_INTERVALL_MS).unref?.();
});

/* ------------------------------------------------------- Die Startlast */

let startlastGelaufen = false;
let startlastUhr = null;
let startlastFaellig = 0;

/**
 * Was beim Start Rechenzeit kostet, aber im ersten Moment niemand braucht.
 *
 * <p>Zwei Dinge sind das: der Aufbau des Werbefilters - 22 MB Listentext von
 * der Platte, danach rund vier Sekunden Rechnung fuer eine halbe Million
 * Regeln - und die Reparatur haengengebliebener Serien, die je Kandidat eine
 * Anbieterseite laedt.
 *
 * <p>Beides lief bisher in {@code whenReady} los, also genau dann, wenn das
 * Fenster entsteht, die Oberflaeche ihr Skript liest und ihre ersten Anfragen
 * stellt. Der Hauptprozess hat aber nur einen Faden: solange er Regeln baut,
 * wartet jede Antwort an die Oberflaeche hinter ihm. Zu sehen war das als
 * Hakeln in den ersten Sekunden - nicht als langsamer Aufbau, sondern als
 * Oberflaeche, die auf Klicks erst mit Verzoegerung reagiert.
 *
 * <p>Jetzt wartet die Startlast auf die Oberflaeche: {@code shell:set-open}
 * meldet, dass sie steht, danach vergeht noch {@link STARTLAST_RUHE_MS}, bevor
 * gerechnet wird. Kommt diese Meldung nie - kaputte Oberflaeche, oder ELFIX
 * startet ueber den Autostart direkt in eine Folge -, greift die Notuhr aus
 * {@code whenReady}. Sie ist bewusst kurz: bis die Engine steht, filtert die
 * eingebaute Notfallliste, und die tat es waehrend der vier Sekunden Aufbau
 * ohnehin schon.
 *
 * @param verzug Millisekunden bis zum Beginn. Eine frueher faellige Planung
 *   sticht eine spaetere - die Meldung der Oberflaeche holt die Notuhr also
 *   nach vorn und nicht umgekehrt.
 */
function startlastPlanen(verzug) {
  if (startlastGelaufen) return;
  const faellig = Date.now() + verzug;
  if (startlastUhr && faellig >= startlastFaellig) return;
  clearTimeout(startlastUhr);
  startlastFaellig = faellig;
  startlastUhr = setTimeout(startlastBeginnen, verzug);
  startlastUhr.unref?.();
}

function startlastBeginnen() {
  if (startlastGelaufen) return;
  startlastGelaufen = true;
  clearTimeout(startlastUhr);
  startlastUhr = null;

  // Werbefilter. Erst die Engine aus dem bauen, was auf der Platte liegt -
  // das geht ohne Netz und ist der Grund, warum ELFIX auch offline filtert.
  // Danach nachsehen, ob die Listen zu alt sind.
  ladeFilterListenVonPlatte()
    .catch((fehler) => {
      console.log(`[ELFIX ADBLOCK] Aufbau fehlgeschlagen: ${fehler?.message || fehler}`);
    })
    .then(() => new Promise((fertig) => { setTimeout(fertig, 4000); }))
    .then(() => ensureFilterLists())
    .catch((fehler) => {
      console.log(`[ELFIX ADBLOCK] Listen konnten nicht geholt werden: ${fehler?.message || fehler}`);
    });
  // Erst danach: fuer die Reparatur wird je Staffel eine Seite geladen. Sie
  // hat es nicht eilig und soll dem Aufbau nicht ins Gehege kommen.
  setTimeout(() => { repairStalledSeriesFavorites().catch(() => {}); }, 6000).unref?.();
  // "Hey Elfix" hoert erst zu, wenn der Aufbau durch ist - und nur, wenn es
  // eingeschaltet ist. Das Modell ist dann schon da; geladen wurde es beim
  // Einschalten.
  if (settings.sprachsuche?.weckwort === true) sprachsucheHolen().starten("weckwort").catch(() => {});
  asrVorladenPlanen();
}

// Die genaue Erkennung 30 s nach dem Start vorladen (7-8 s auf der zweiten
// Karte), damit das erste "Hey ELFIX" nicht darauf wartet. Nur wenn das
// Weckwort zuhoert - sonst laedt sie wie bisher erst beim ersten Befehl.
function asrVorladenPlanen() {
  setTimeout(() => {
    if (settings.sprachsuche?.weckwort === true && asrBereit()) kiAsrHolen().vorwaermen();
  }, 30000).unref?.();
}

app.on("before-quit", () => {
  // Ab hier ist Schliessen wirklich Beenden - auch fuer das Update, das die
  // App zum Installieren zumacht.
  elfixBeenden = true;
  hintergrundSymbolEntfernen();
  appProtokoll.schreiben("info", "ELFIX wird beendet");
  appProtokoll.sofort();
  sprachchatFenster?.schliessen();
  sprachsuche?.schliessen();
  // Beim Beenden darf die optionale Ablage einmal blockieren: andernfalls
  // ginge alles verloren, was waehrend eines langen Mini-Player-Laufs neu in
  // die beiden Caches kam. Ein noch gestellter Timer wird dabei mit erledigt.
  tasteCacheAblage?.sofort();
  metadatenCacheAblage?.sofort();
  cacheSchreibkanal.beendenSynchron();
  // Was in der Watchparty offen ist, gehoert vor dem Schliessen in die Ablage:
  // sonst geht eine Aenderung der letzten Sekunden verloren und nach dem
  // naechsten Start fehlen die gemeinsamen Staende.
  if (watchparty?.aktiv) rememberWatchpartyState(watchpartyShared);
  // Dasselbe fuer die laufende Wiedergabe: ohne das fehlte die letzte Folge
  // eines Abends in der Bilanz, weil sie nie geschlossen wurde.
  sitzungenSchliessen();
  // Kein ffmpeg darf die App ueberleben und weiter die Grafikkarte belegen.
  hochrechner?.ausschalten().catch(() => {});
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1540,
    height: 940,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#070a10",
    // Unsichtbar erzeugt - siehe startfreigabe.js. Das Fenster laedt waehrend
    // der Updatepruefung schon, damit der Start dadurch nicht laenger dauert;
    // zu sehen ist es erst, wenn feststeht, dass dieser Start der bleibende
    // ist. Nebenbei faellt damit ein alter Schoenheitsfehler weg: bisher ging
    // es in 1540x940 auf und sprang gleich darauf ins Maximum.
    show: false,
    title: "ELFIX",
    icon: path.join(app.getAppPath(), "build", "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(app.getAppPath(), "build", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  ipcSchutz.lokaleNavigation(mainWindow.webContents, path.join(__dirname, "renderer", "index.html"), url => shell.openExternal(url));
  mainWindow.webContents.session.setPermissionRequestHandler((_inhalt, _recht, antwort) => antwort(false));
  // Nur die Pruefung, ob Geraetenamen gezeigt werden duerfen - fuer die
  // Liste der Ausgabegeraete unter Einstellungen > Ton. Anfragen (Mikrofon,
  // Kamera, alles andere) bleiben abgelehnt; ohne diese Pruefung hiessen alle
  // Geraete nur "(ohne Namen)".
  mainWindow.webContents.session.setPermissionCheckHandler((inhalt, recht, herkunft, details) => {
    if (!mainWindow || mainWindow.isDestroyed() || inhalt !== mainWindow.webContents) return false;
    if (!String(herkunft || details?.requestingUrl || "").startsWith("file://")) return false;
    return (recht === "media" && details?.mediaType === "audio") || recht === "speaker-selection";
  });
  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  // **Hier wird nicht maximiert.** Das sah nach einer Kleinigkeit aus und war
  // der Grund, warum das Hauptfenster neben dem Updatefenster stand:
  // `maximize()` zeigt ein verstecktes Fenster mit an - so steht es in der
  // Dokumentation von Electron ("This will also show (but not focus) the
  // window if it isn't being displayed already"), und damit war das ganze Tor
  // umgangen. Zu sehen waren zwei Fenster: der Ladevorhang des Updates und
  // dahinter die fertige Oberflaeche, auf die niemand klicken sollte.
  //
  // Maximiert wird deshalb erst in hauptfensterZeigen(), unmittelbar vor dem
  // show() - dieselbe Stelle, an der auch entschieden wird, ob es ueberhaupt
  // aufgehen darf. Der alte Schoenheitsfehler bleibt trotzdem weg: zwischen
  // maximize() und show() liegt kein Bild.
  mainWindow.once("ready-to-show", () => {
    hauptfensterBereit = true;
    hauptfensterZeigen();
    setTimeout(ablageHinweiseZeigen, 1500).unref?.();
  });
  mainWindow.on("resize", () => applyBrowserBounds());
  // Aus dem Vollbild: die Anzeige gehoert wieder der Oberflaeche.
  mainWindow.on("leave-full-screen", () => { if (assistentOverlay && !assistentOverlay.isDestroyed()) assistentOverlay.hide(); });
  mainWindow.on("minimize", () => {
    spielerBeimMinimieren().catch(() => {});
  });
  mainWindow.on("blur", () => {
    const fenster = mainWindow;
    // Windows kann blur vor minimize melden. Erst nach dem Fensterwechsel
    // entscheiden, damit Pause-bei-Fokusverlust Auto-PiP nicht verhindert.
    setTimeout(() => {
      if (mainWindow !== fenster || fenster.isDestroyed() || fenster.isFocused()) return;
      if (sprachchatFenster?.fenster?.isFocused()) return;
      if (anbieterSeitenAnsicht.fokussiert) return;
      if (settings.playback.pauseOnBlur && !spielerMiniAktiv && !spielerMiniVorbereitung
        && !spielerAutoMiniAusstehend && !fenster.isMinimized()) pauseActivePlayback(true);
    }, 100);
  });
  mainWindow.on("focus", () => {
    if (activeView) {
      activeView.webContents.setAudioMuted(Boolean(spielerLauf));
    }
  });
  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (tastenkuerzel(input)) event.preventDefault();
  });
  mainWindow.on("close", (ereignis) => {
    if (elfixBeenden || !hintergrundErwuenscht()) return;
    ereignis.preventDefault();
    inDenHintergrund();
  });
  mainWindow.on("closed", () => {
    sprachchatFenster?.schliessen();
    mainWindow = null;
  });
}

/* ------------------------------------- Der Start hinter dem Updatetor */

/**
 * Der Draht zwischen Updater und Fenster.
 *
 * <p>Entschieden wird in {@link startfreigabe} - hier steht nur, was
 * Electron dazu tun muss: ein Fenster zeigen, einen Vorhang aufstellen, eine
 * Uhr stellen. Die Reihenfolge des Starts steht in {@code app.whenReady}:
 * erst {@code createMainWindow()} (unsichtbar), dann {@code startTorBeginnen()},
 * dann {@code setupAutoUpdater()}. Damit gibt es genau ein Hauptfenster und
 * genau einen Satz Updater-Ereignisse.
 */
let startLauf = startfreigabe.neu();
let startBeginn = 0;
let startVerzugUhr = null;
let startStilleUhr = null;
let hauptfensterBereit = false;
let vorhangFenster = null;
let vorhangGeladen = false;

/** Ab hier entscheidet das Tor, wann das Hauptfenster aufgeht. */
function startTorBeginnen() {
  startBeginn = Date.now();
  startVerzugUhr = setTimeout(() => {
    startVerzugUhr = null;
    vorhangPruefen();
  }, startfreigabe.VERZUG_MS);
  startStilleUhrStellen();
}

/**
 * Die Geduld neu stellen.
 *
 * <p>Sie misst die Pause zwischen zwei Meldungen, nicht den ganzen Vorgang:
 * ein Download meldet laufend seinen Fortschritt und haelt sich damit selbst
 * am Leben. Steht das Fenster schon oder wird gerade installiert, gibt es
 * nichts mehr zu bewachen.
 */
function startStilleUhrStellen() {
  clearTimeout(startStilleUhr);
  startStilleUhr = null;
  if (startfreigabe.darfZeigen(startLauf) || startfreigabe.installiert(startLauf)) return;
  startStilleUhr = setTimeout(() => {
    console.log("[ELFIX START] Der Updater antwortet nicht - ELFIX startet mit der installierten Fassung.");
    startMelden("stille");
  }, startfreigabe.STILLE_MS);
  startStilleUhr.unref?.();
}

/** Ein Ereignis des Updaters an das Tor geben. */
function startMelden(ereignis, wert) {
  const vorher = startLauf;
  startLauf = startfreigabe.melden(startLauf, ereignis, wert);
  startStilleUhrStellen();
  if (startLauf === vorher) return;
  if (startfreigabe.darfZeigen(startLauf)) {
    clearTimeout(startVerzugUhr);
    startVerzugUhr = null;
    vorhangSchliessen();
    hauptfensterNotfalluhrStellen();
    hauptfensterZeigen();
    return;
  }
  vorhangPruefen();
}

/**
 * Die letzte Sicherung gegen eine App, die gar nicht aufgeht.
 *
 * <p>Gezeigt wird sonst erst, wenn {@code ready-to-show} gefeuert hat - und
 * das setzt voraus, dass die Oberflaeche wirklich geladen wird. Solange das
 * Fenster von Anfang an sichtbar war, fiel ein Fehler dabei als leeres
 * Fenster auf; jetzt faellt er als gar kein Fenster auf, und das ist der
 * schlechtere Ausfall. Kommt die Meldung nicht, wird trotzdem gezeigt: ein
 * leeres Fenster laesst sich schliessen, ein unsichtbares nicht.
 */
function hauptfensterNotfalluhrStellen() {
  if (hauptfensterBereit) return;
  const uhr = setTimeout(() => {
    if (hauptfensterBereit) return;
    console.log("[ELFIX START] Die Oberflaeche hat sich nicht gemeldet - das Fenster geht trotzdem auf.");
    hauptfensterBereit = true;
    hauptfensterZeigen();
  }, 5000);
  uhr.unref?.();
}

/** Das Hauptfenster zeigen - wenn es fertig ist und wenn es darf. */
function hauptfensterZeigen() {
  if (!hauptfensterBereit || !startfreigabe.darfZeigen(startLauf)) return;
  // Nach der Windows-Anmeldung bleibt das Fenster zu: ELFIX laeuft dann nur
  // als Hochrechner. Hat sich das erledigt (kein Fernseher, Hochrechner aus),
  // braucht es keinen Hintergrund - dann gibt es auch nichts zu tun.
  if (hintergrundStart) {
    if (hintergrundErwuenscht()) { hintergrundSymbolZeigen(); return; }
    elfixBeenden = true;
    app.quit();
    return;
  }
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isVisible()) return;
  if (!mainWindow.isMaximized()) mainWindow.maximize();
  mainWindow.show();
  mainWindow.focus();
}

/** Gehoert jetzt ein Vorhang hin? Dann aufstellen und beschriften. */
function vorhangPruefen() {
  if (hintergrundStart) return;
  if (!startfreigabe.vorhangNoetig(startLauf, Date.now() - startBeginn)) return;
  vorhangAufstellen();
  vorhangBeschriften();
}

function vorhangAufstellen() {
  if (vorhangFenster && !vorhangFenster.isDestroyed()) return;
  vorhangGeladen = false;
  vorhangFenster = new BrowserWindow({
    width: 420,
    height: 210,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    center: true,
    backgroundColor: "#070a10",
    title: "ELFIX",
    icon: path.join(app.getAppPath(), "build", "icon.ico"),
    // Ausdruecklich nicht immer obenauf: ein Download von neunzig Megabyte
    // kann Minuten dauern, und ein Fenster, das solange ueber allem klebt,
    // ist keine Auskunft mehr, sondern eine Belaestigung.
    alwaysOnTop: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  vorhangFenster.removeMenu?.();
  vorhangFenster.loadFile(path.join(__dirname, "renderer", "start.html"));
  vorhangFenster.once("ready-to-show", () => {
    // Nur zeigen, wenn er inzwischen nicht ueberholt worden ist: die Antwort
    // kann waehrend des Ladens gekommen sein, und dann darf er gar nicht
    // erst aufblitzen.
    if (!vorhangFenster || vorhangFenster.isDestroyed()) return;
    if (startfreigabe.darfZeigen(startLauf)) {
      vorhangSchliessen();
      return;
    }
    vorhangFenster.show();
  });
  vorhangFenster.webContents.once("did-finish-load", () => {
    vorhangGeladen = true;
    vorhangBeschriften();
  });
  vorhangFenster.on("closed", () => {
    vorhangFenster = null;
    vorhangGeladen = false;
  });
}

function vorhangBeschriften() {
  if (!vorhangFenster || vorhangFenster.isDestroyed() || !vorhangGeladen) return;
  const stand = JSON.stringify({ text: startLauf.text, prozent: startLauf.prozent });
  vorhangFenster.webContents
    .executeJavaScript(`window.__elfixStart(${stand})`)
    .catch(() => {
      // Ein Vorhang, der sich nicht beschriften laesst, ist kein Grund,
      // den Start anzuhalten.
    });
}

function vorhangSchliessen() {
  clearTimeout(startVerzugUhr);
  startVerzugUhr = null;
  if (!vorhangFenster || vorhangFenster.isDestroyed()) {
    vorhangFenster = null;
    return;
  }
  const fenster = vorhangFenster;
  vorhangFenster = null;
  vorhangGeladen = false;
  fenster.destroy();
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    // Ohne Paket gibt es keinen Updater. Ohne diese Meldung bliebe das Tor zu
    // und "npm start" zeigte nie ein Fenster.
    startMelden("unverpackt");
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  // ELFIX baut einen gewoehnlichen NSIS-Installer (package.json: target nsis),
  // keinen Web-Installer. Ohne das schrieb electron-updater bei jedem Start
  // eine Warnung ins Protokoll (14-mal zwischen 7. und 9.12.2026).
  autoUpdater.disableWebInstaller = true;

  autoUpdater.on("checking-for-update", () => {
    startMelden("pruefung");
    setUpdateState({ status: "checking", message: "Suche beim Start nach ELFIX-Updates...", progress: 0, downloaded: false, installing: false, error: "" });
  });
  autoUpdater.on("update-available", (info) => {
    // Das Hauptfenster bleibt zu, der Vorhang uebernimmt.
    startMelden("update", info?.version || "");
    setUpdateState({
      status: "available",
      message: `Update ${info.version || ""} gefunden. Download und Installation laufen automatisch.`,
      availableVersion: info.version || "",
      progress: 0,
      downloaded: false,
      installing: false,
      error: ""
    });
  });
  autoUpdater.on("update-not-available", () => {
    // Der haeufigste Fall, und der Grund fuer den kurzen Vorsprung in
    // startfreigabe.VERZUG_MS: hier ist das Hauptfenster meist schon fertig
    // geladen und geht ohne jeden Vorhang auf.
    startMelden("kein-update");
    setUpdateState({ status: "current", message: "ELFIX ist aktuell.", progress: 100, error: "" });
  });
  autoUpdater.on("download-progress", (progress) => {
    const percent = Math.round(progress.percent || 0);
    startMelden("fortschritt", percent);
    setUpdateState({ status: "downloading", message: `Update wird geladen: ${percent}%`, progress: percent, error: "" }, [25, 50, 75, 100].includes(percent));
  });
  autoUpdater.on("update-downloaded", () => {
    // Ab hier geht kein Hauptfenster mehr auf: gleich wird installiert und
    // neu gestartet, und zu sehen bekommt der Benutzer erst die neue Fassung.
    startMelden("geladen");
    setUpdateState({
      status: "installing",
      message: "Update geladen. ELFIX installiert es jetzt automatisch und startet neu.",
      progress: 100,
      downloaded: true,
      installing: true,
      error: ""
    });
    // Die Rueckfahrkarte, bevor eine neue Fassung darueber installiert wird.
    //
    // Ein Update laesst den Bestand in aller Regel stehen - es wird darueber
    // installiert, nicht neu. In aller Regel ist aber nicht immer, und der
    // eine Fall, in dem es schiefgeht, ist genau der, in dem niemand eine
    // Sicherung hat. Sie kostet einen Augenblick und ein paar hundert
    // Kilobyte; sie zu haben und nicht zu brauchen ist der bessere Handel.
    //
    // Ohne Nachfrage und ohne Abbruch: schlaegt das Schreiben fehl, wird
    // trotzdem installiert. Eine Sicherung soll ein Update begleiten, nicht
    // verhindern.
    selbstSichern("vor-update");
    setTimeout(() => {
      // Still installieren: ohne das erste Argument zeigt der Installer seine
      // Seiten ("Fuer wen soll installiert werden?") und wartet auf einen
      // Klick. Das Update soll im Hintergrund durchlaufen und ELFIX danach
      // von selbst wieder starten.
      autoUpdater.quitAndInstall(true, true);
    }, 1200);
  });
  autoUpdater.on("error", (error) => {
    console.error("[ELFIX UPDATE] Fehler:", error?.message || error);
    // Ein Fehler beim Update darf niemanden vom Starten abhalten. Steht das
    // Fenster schon, aendert die Meldung nichts mehr (siehe startfreigabe).
    startMelden("fehler");
    setUpdateState({ status: "error", message: "Update konnte nicht automatisch installiert werden.", progress: 0, installing: false, error: error?.message || "Unbekannt" });
  });

  // Sofort und nicht erst nach zweieinhalb Sekunden: das Hauptfenster wartet
  // jetzt auf diese Antwort, also ist jede Verzoegerung hier eine Verzoegerung
  // des Starts.
  autoUpdater.checkForUpdatesAndNotify().catch((fehler) => {
    console.error("[ELFIX UPDATE] Pruefung fehlgeschlagen:", fehler?.message || fehler);
    startMelden("fehler");
  });
}

function setUpdateState(next, toast = true) {
  updateState = {
    ...updateState,
    ...next,
    version: app.getVersion()
  };
  if (toast && updateState.message) sendToast(updateState.message);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updates:state", publicUpdateState());
  }
}

function publicUpdateState() {
  return {
    ...updateState,
    packaged: app.isPackaged,
    feed: "GitHub Releases: RoveHD/elfix"
  };
}

function configureBrowserSession() {
  dynexVideo.beobachten(browserSession, { antwortSchonBelegt: true });
  browserSession.webRequest.onResponseStarted((details) => {
    dynexVideo.antwort(browserSession, details);
    if (details.statusCode < 200 || details.statusCode >= 400) return;
    direktBeobachter.get(details.webContentsId)?.({
      adresse: details.url, rahmen: frameQuelle(details), anfrageId: details.id, medium: details.resourceType === "media",
      mime: cfSession.header(details.responseHeaders, "content-type"),
      rahmenId: details.frame?.frameTreeNodeId
    });
  });
  browserSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ["fullscreen"].includes(permission);
    callback(allowed);
  });

  browserSession.on("will-download", (event, item, inhalt) => {
    if (direktBeobachter.has(inhalt?.id)) { event.preventDefault(); return; }
    const downloads = app.getPath("downloads");
    item.setSavePath(path.join(downloads, item.getFilename()));
  });
}

// Cache und Website-Daten raeumen, ohne dich auszuloggen und ohne dir deine
// Player-Einstellungen zu nehmen.
//
// Cookies bleiben - daher der Name. Der localStorage bleibt inzwischen
// ebenfalls, und das ist kein Detail: dort merkt sich jeder Player die
// Lautstaerke, und dort liegen bei YouTube die Qualitaets- und
// Untertitelwahl. Wer sie mitloescht, stellt nichts zurueck, sondern
// verstellt es - jede Seite fing wieder bei ihrem Standard an, also bei
// voller Lautstaerke. Werbung und Zaehlpixel sitzen ohnehin in Cache,
// Service Workern und dem Cache Storage, und die gehen weiter.
async function clearBrowserDataPreservingLogin() {
  if (!browserSession) return;
  await browserSession.clearCache().catch(() => {});
  if (typeof browserSession.clearCodeCaches === "function") {
    await browserSession.clearCodeCaches({}).catch(() => {});
  }
  if (typeof browserSession.clearHostResolverCache === "function") {
    browserSession.clearHostResolverCache();
  }
  if (typeof browserSession.clearAuthCache === "function") {
    await browserSession.clearAuthCache().catch(() => {});
  }
  await browserSession.clearStorageData({
    storages: [
      "appcache",
      "filesystem",
      "indexdb",
      "shadercache",
      "websql",
      "serviceworkers",
      "cachestorage"
    ]
  }).catch(() => {});
}

// Der Rahmen, in dem ein Trailer laeuft.
//
// Die Oberflaeche der App kommt von der Platte (file://), und ein Dokument von
// dort hat keinen Ursprung, den YouTube gelten laesst: der eingebettete Player
// prueft die Herkunft, findet nichts und zeigt "Fehler bei der Konfiguration
// des Videoplayers - Fehler 153". Also wird ihm gesagt, auf welcher Seite er
// steht - und zwar auf einer fremden. "youtube.com" zu nennen hiesse, YouTube
// bette sich selbst ein, und darauf antwortet der Player mit dem naechsten
// Fehler statt mit dem Video. Welcher Name es ist, steht in youtube.js.
//
// Auf der Sitzung des Hauptfensters und nicht auf der der Anbieter: dort haengt
// der Werbefilter, und diese beiden haben nichts miteinander zu tun. Der Filter
// unten faengt genau die eine Anfrage ab, mit der der Rahmen aufgeht - welche
// das ist, entscheidet youtube.js und nicht diese Stelle.
function trailerRahmenErlauben() {
  const muster = { urls: ["https://*.youtube.com/embed/*", "https://*.youtube-nocookie.com/embed/*"] };
  session.defaultSession.webRequest.onBeforeSendHeaders(muster, (details, callback) => {
    const koepfe = youtube.einbettungsKoepfe(details.url, details.requestHeaders);
    callback({ requestHeaders: koepfe || details.requestHeaders });
  });
}

function installAdblock() {
  browserSession.webRequest.onBeforeRequest((details, callback) => {
    anbieterAnfrageErfassen(details);
    const providerId = webContentsProvider.get(details.webContentsId);
    const provider = providers.find((item) => item.id === providerId);

    if (!provider) {
      callback({});
      return;
    }

    if (isChallengeOrVerificationUrl(details.url, provider)) {
      callback({});
      return;
    }

    if (details.resourceType === "mainFrame" && !direktBeobachter.has(details.webContentsId)
      && shouldBlockProviderNavigation(details.url, provider)) {
      logBlockedUrl(details.url, provider, "site-lock", "navigation");
      callback({ cancel: true });
      return;
    }

    // Der Direktplayer lädt den eingebetteten Player in einer eigenen Ansicht.
    // Nur dessen ursprüngliches Dokument erhält den Filtertyp der Anbieteransicht.
    const beobachter = direktBeobachter.get(details.webContentsId);
    let einbettung;
    if (beobachter?.doodstream && details.resourceType === "mainFrame"
      && /^https:\/\/(?:www\.)?(?:myvidplay|playmogo)\.com\/e\/[a-z0-9_-]+(?:[?#]|$)/i.test(details.url)) {
      // AniWorld → myvidplay → playmogo. Der Videopfad bleibt beim Hostwechsel gleich.
      const pfad = new URL(details.url).pathname;
      beobachter.videoPfad ??= pfad;
      if (beobachter.videoPfad === pfad) {
        einbettung = details.url;
        beobachter.playerAdresse = details.url.split("#")[0];
      }
    }
    if (!settings.adblock.enabled || provider.adblockEnabled === false) {
      callback({});
      return;
    }
    const urteil = adblockUrteil(details, provider, einbettung);
    if (urteil.block) {
      logBlocked(details, provider, urteil.rule, urteil.kategorie);
      meldeHosterBlockade(details, provider, urteil);
      callback({ cancel: true });
      return;
    }

    // Ausnahmen werden gemeldet, aber nur einmal je Anbieter und Host. Sonst
    // stuende nach zehn Minuten Film ein Eintrag je Videostueck im Protokoll
    // und das Fenster waere nicht mehr zu gebrauchen.
    if (urteil.kategorie) logAusnahme(details.url, provider, urteil.rule, urteil.kategorie);
    callback({});
  });
}

// Was im Rahmen des Hosters faellt, kommt zusaetzlich ins Protokoll.
//
// Anlass: bei Filmo zeigte VOE "Werbeblocker sind auf VOE nicht erlaubt", und
// die Frage "was genau haben wir ihm weggenommen?" liess sich nicht
// beantworten. Die Liste im Fenster nennt Adresse und Regel, aber nicht, in
// welchem Dokument die Anfrage entstand - und genau darauf kommt es an: was
// auf der Anbieterseite faellt, ist Werbung; was im Player-Rahmen faellt,
// kann der Grund sein, warum der Player nicht laedt.
//
// Eine Zeile je Wirt und Anbieter, nicht je Anfrage - ein Film laedt tausende
// Segmente, und ein Protokoll, das mitscrollt, liest niemand.
const hosterBlockadeGemeldet = new Set();

function meldeHosterBlockade(details, provider, urteil) {
  const quelle = frameQuelle(details);
  if (!quelle || !istFremderPlayerRahmen(provider, quelle, false)) return;
  const zielHost = providerModel.hostFromUrl(details.url);
  const merker = `${provider.id}|${providerModel.hostFromUrl(quelle)}|${zielHost}|${details.resourceType}`;
  if (hosterBlockadeGemeldet.has(merker)) return;
  if (hosterBlockadeGemeldet.size > 400) hosterBlockadeGemeldet.clear();
  hosterBlockadeGemeldet.add(merker);
  console.log(`[ELFIX HOSTER-BLOCK] ${provider.name} | Rahmen ${providerModel.hostFromUrl(quelle)}`
    + ` | ${details.resourceType} ${zielHost} | ${urteil.kategorie || "?"} | ${urteil.rule || "?"}`
    + ` | ${kurzeUrl(details.url)}`);
}

// Fuer Navigationen und Popups: dieselbe Entscheidung, aber ohne echtes
// Request-Objekt.
function shouldBlockTarget(url, provider, resourceType = "mainFrame", quelle = "") {
  if (!provider || !settings.adblock.enabled || provider.adblockEnabled === false || !providerModel.isHttpUrl(url)) {
    return { block: false };
  }
  return adblockUrteil({ url, resourceType, referrer: quelle }, provider);
}

ipcMain.handle("app:init", () => ({
  providers,
  favorites,
  settings: publicSettings(settings),
  filterLists: ADGUARD_FILTER_LISTS,
  activeProviderId,
  appInfo: {
    name: app.getName(),
    version: app.getVersion(),
    packaged: app.isPackaged,
    repository: REPOSITORY_URL
  },
  updateState: publicUpdateState(),
  mediaDiagnostics: mediaDiagnostics.slice(-120).reverse()
}));

ipcMain.handle("updates:check", async () => {
  if (!app.isPackaged) {
    setUpdateState({ status: "dev", message: "Updates funktionieren im installierten Release.", progress: 0, error: "" });
    return publicUpdateState();
  }
  setUpdateState({ status: "checking", message: "Suche nach ELFIX-Updates...", progress: 0, downloaded: false, installing: false, error: "" });
  await autoUpdater.checkForUpdatesAndNotify().catch((error) => {
    setUpdateState({ status: "error", message: "Update konnte nicht automatisch installiert werden.", progress: 0, installing: false, error: error?.message || "Unbekannt" });
  });
  return publicUpdateState();
});

ipcMain.handle("app:show-home", async () => {
  await enterHomeMode();
  return activeState();
});

ipcMain.handle("layout:set-browser-bounds", (_event, bounds) => {
  browserBounds = sanitizeBounds(bounds);
  applyBrowserBounds();
});

ipcMain.handle("settings:set-open", (_event, isOpen) => {
  setOverlayOpen("settings", isOpen);
  return true;
});

ipcMain.handle("shell:set-open", (_event, isOpen) => {
  if (isOpen) {
    // Der Nutzer geht selbst zurueck in die Oberflaeche: kein Autostart-Warten mehr.
    finishAutostart("oberflaeche");
    // Und die Oberflaeche steht: beim ersten Mal ist das der Startschuss fuer
    // alles, was Rechenzeit kostet und warten kann (siehe startlastPlanen).
    startlastPlanen(STARTLAST_RUHE_MS);
  }
  setOverlayOpen("shell", isOpen);
  return true;
});

ipcMain.handle("provider:open", async (_event, providerId) => {
  const provider = enabledProviders().find((item) => item.id === providerId);
  if (!provider) return null;
  activeFavoriteId = null;
  await navigateProvider(provider, provider.lastUrl || provider.startUrl);
  return activeState();
});

/**
 * Die Anbieterseite als Seite oeffnen.
 *
 * <p>Gemeldet zu "Anbieter oeffnen" im Rechtsklickmenue: "bringt mir gar nix".
 * Stimmte. Der Eintrag ging denselben Weg wie der Klick auf die Kachel, und
 * der endet im Direktbetrieb - dort wird die Anbieterseite absichtlich nie
 * gezeigt ("sie ist dann Werkbank und nicht Fenster"), eine Startseite fuehrt
 * zurueck in die eigene Oberflaeche mit dem Hinweis, dass die Anbieterseite im
 * Hintergrund bleibt. Fuer jemanden, der genau diese Seite sehen will, ist das
 * ein Knopf, der nichts tut.
 *
 * <p>Hier bleibt die Uebernahme aus: die Seite wird angehaengt und geladen wie
 * bei abgeschaltetem Direktbetrieb. Zum Anmelden, zum Stoebern - und vor allem,
 * um eine Abfrage des Anbieters selbst zu durchlaufen.
 */
ipcMain.handle("provider:open-page", async (_event, providerId) => {
  const provider = enabledProviders().find((item) => item.id === providerId);
  if (!provider) return null;
  activeFavoriteId = null;
  await navigateProvider(provider, provider.lastUrl || provider.startUrl, { alsSeite: true });
  return activeState();
});

ipcMain.handle("provider:search", async (_event, providerId, query) => {
  const provider = enabledProviders().find((item) => item.id === providerId);
  if (!provider) return null;
  activeFavoriteId = null;
  await navigateProvider(provider, providerModel.buildSearchUrl(provider, query));
  return activeState();
});

ipcMain.handle("provider:navigate", async (_event, providerId, url) => {
  const provider = enabledProviders().find((item) => item.id === providerId);
  if (!provider) return null;
  activeFavoriteId = null;
  await navigateProvider(provider, url);
  return activeState();
});

ipcMain.handle("search:all", async (event, query, requestId) => {
  const owner = `webcontents:${event.sender.id}`;
  const value = String(query || "").trim();
  if (!value) { searchCoordinator.cancel(owner); return []; }
  if (!searchOwners.has(event.sender)) {
    searchOwners.add(event.sender);
    event.sender.once("destroyed", () => searchCoordinator.cancel(owner));
    event.sender.on("render-process-gone", () => searchCoordinator.cancel(owner));
  }
  const selected = enabledProviders().map(provider => ({ ...provider }));
  try {
    return await searchCoordinator.request({
      key: JSON.stringify([value, selected]), owner,
      // Das Zeitlimit gilt je Anbieter (searchAllProviders); ein langsamer
      // Anbieter verwirft so nicht mehr die Treffer der anderen.
      execute: (signal, publish) => searchAllProviders(value, signal, selected, SUCHE_JE_ANBIETER_MS, publish),
      onProgress: results => {
        if (!event.sender.isDestroyed()) event.sender.send("search:progress", { requestId, query: value, results });
      },
      isCacheable: results => Array.isArray(results) && results.every(result => !result?.error)
    });
  } catch (error) {
    if (error?.name === "AbortError") return [];
    if (error?.name === "TimeoutError") {
      return selected.map(provider => providerSearchFailure(provider,
        providerModel.buildSearchUrl(provider, value), "Zeitüberschreitung bei der Suche"));
    }
    throw error;
  }
});
ipcMain.handle("search:cancel", event => {
  searchCoordinator.cancel(`webcontents:${event.sender.id}`);
  return true;
});

// Vorschlaege beim Tippen. Eigener Koordinator und eigener Besitzer: eine neue
// Eingabe soll den vorigen Vorschlag verwerfen, aber niemals die grosse Suche
// abbrechen, die vielleicht gerade laeuft.
ipcMain.handle("search:vorschlaege", async (event, frage) => {
  const owner = `vorschlag:${event.sender.id}`;
  const value = String(frage || "").trim();
  if (value.length < VORSCHLAG_MIN_LAENGE) {
    vorschlagCoordinator.cancel(owner);
    return [];
  }
  try {
    return await vorschlagCoordinator.request({
      key: JSON.stringify(["vorschlag", value.toLowerCase(), enabledProviders().map((provider) => provider.id)]),
      owner,
      execute: (signal) => suchvorschlaege(value,
        AbortSignal.any([signal, AbortSignal.timeout(VORSCHLAG_TIMEOUT_MS)])),
      isCacheable: (liste) => Array.isArray(liste) && liste.length > 0
    });
  } catch (fehler) {
    // Ein abgebrochener oder zu langsamer Vorschlag ist kein Fehler, den
    // jemand sehen muesste - er ist nur nicht mehr gemeint.
    if (fehler?.name === "AbortError" || fehler?.name === "TimeoutError") return [];
    console.log(`[ELFIX] Vorschlaege fehlgeschlagen: ${String(fehler?.message || fehler).slice(0, 120)}`);
    return [];
  }
});

// Nur fuer Treffer, deren Anbieter kein Bild mitgeschickt hat - siehe
// sucheTrefferbild. Die Suche selbst wartet darauf nicht.
ipcMain.handle("search:artwork", async (_event, treffer = {}) => (
  sucheTrefferbild(treffer?.providerId, treffer?.url, treffer?.title).catch(() => "")
));

ipcMain.handle("calendar:load", async (_event, refresh = false) => ladeKalender(Boolean(refresh)));

ipcMain.handle("discover:personal", async (_event, options = {}) => {
  const limit = sanitizeNumber(options?.limit, 6, 40, 24);
  const type = sanitizeChoice(options?.type, ["anime", "serie", "film"], "");
  return lauf.persoenlich(limit, Boolean(options?.refresh), type, options?.excludeMain !== false);
});

// Eine Seite der Entdeckungsansicht. Der Versatz steht in der Anfrage, damit
// die Oberflaeche den Faden behaelt, auch wenn sie zwischendurch weggeschaltet
// war.
ipcMain.handle("discover:personal-page", async (_event, options = {}) => {
  const type = sanitizeChoice(options?.type, ["anime", "serie", "film"], "");
  if (!type) return { items: [], versatz: 0, gesamt: 0, fertig: true };
  const versatz = sanitizeNumber(options?.offset, 0, 20000, 0);
  const limit = sanitizeNumber(options?.limit, 6, 60, 30);
  return lauf.entdeckungsSeite(type, versatz, limit, Boolean(options?.refresh));
});

// Was AniList/TMDB ueber einen Titel der Mediathek sagen.
//
// Gefragt wird nur vom Verlaufs-Kasten, und der fragt nur, wenn ihn jemand
// oeffnet. Antwortet niemand, kommt `null` zurueck: der Kasten rechnet dann
// ohne externe Angaben weiter und behauptet keinen Abschluss.
ipcMain.handle("home:hero-metadata", (_event, favoriteId) => {
  const favorite = favorites.find((eintrag) => eintrag.id === favoriteId);
  return favorite ? lauf.titelAnzeige(favorite.title, favorite.url) : null;
});

ipcMain.handle("library:metadata", async (_event, favoriteId) => {
  const favorite = favorites.find((eintrag) => eintrag.id === favoriteId);
  if (!favorite) return null;
  try {
    return await lauf.titelMetadaten(favorite.title, favorite.url);
  } catch {
    return null;
  }
});

// Der Trailer zu einem Titel - fuer jede Kachel, auch fuer eine, die noch
// keinen Eintrag hat.
//
// "library:metadata" braucht eine Kennung aus der Mediathek; ein Vorschlag auf
// der Startseite hat keine. Gefragt wird hier deshalb mit dem, was jede Kachel
// traegt: Titel und Adresse. Zurueck kommt nur der Trailer und nicht der ganze
// Datensatz - mehr braucht die Oberflaeche dafuer nicht.
// Zurueck kommt der Trailer - und wenn es keinen gibt, warum.
//
// "Kein Trailer hinterlegt" war als Auskunft falsch, sobald es einen gab: zu
// "Spider-Man: Brand New Day" fuehrt TMDB einen deutschen Trailer, und die App
// sagte trotzdem, es gebe keinen. Die Ursachen sind vier verschiedene, und drei
// davon kann man beheben - aber nur, wenn dasteht, welche es ist.
// --- Was kann mein Relay? ----------------------------------------------------
//
// Dass es laeuft, zeigt es seit 1.90.1 selbst: Symbol in der Statusleiste,
// Seite unter seiner Adresse. Was die App darueber hinaus wissen will, ist
// eine Frage weiter - kann dieses Relay das, was ich hier gerade brauche? Beim
// Trailer war genau das die offene Stelle: die App wusste nur, dass nichts kam.
//
// Gefragt wird "/health", dieselbe Auskunft, die auch die Statusseite liest.
const RELAY_FRIST_MS = 4000;

ipcMain.handle("relay:status", async () => {
  const adresse = metadatenAdresse();
  if (!adresse) return { ok: false, grund: "keine-adresse" };
  try {
    const antwort = await net.fetch(`${adresse}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(RELAY_FRIST_MS)
    });
    if (!antwort.ok) return { ok: false, grund: "antwortet-nicht", status: antwort.status };
    const daten = await antwort.json();
    const merkmale = Array.isArray(daten?.features) ? daten.features : [];
    return {
      ok: true,
      adresse,
      fassung: String(daten?.fassung || ""),
      seitS: Number(daten?.laeuftSeitS) || 0,
      verbindungen: Number(daten?.verbindungen) || 0,
      // Dieselbe Merkmalsliste, an der schon Watchparty und Geraeteabgleich
      // haengen - sie ist die einzige verlaessliche Auskunft darueber, welche
      // Fassung dort wirklich laeuft.
      trailer: merkmale.includes("trailer"),
      tmdb: daten?.tmdb === "configured"
    };
  } catch {
    return { ok: false, grund: "nicht-erreichbar" };
  }
});

ipcMain.handle("titel:trailer", async (_event, titel, url) => {
  if (!metadatenAdresse()) return { trailer: null, grund: "kein-dienst" };
  try {
    const form = await lauf.titelMetadaten(String(titel || ""), String(url || ""));
    if (form?.trailer) return { trailer: form.trailer, grund: "" };
    // Der fehlende TMDB-Schluessel zuerst, und zwar vor allen anderen Gruenden.
    //
    // Ohne ihn kommt das Relay an Filme und Serien gar nicht heran: es findet
    // kein Werk (also "nicht zugeordnet") und liefert keinen Trailer (also
    // scheinbar "Dienst zu alt"). Beide Meldungen stimmen dann nicht - sie
    // nennen eine Folge und schicken den Leser hinter der falschen Ursache her,
    // zur Zuordnung oder zum Aktualisieren eines Relays, das schon die neueste
    // Fassung ist. Anime bleibt aussen vor: das kommt von AniList und braucht
    // keinen Schluessel.
    if (form?.art !== "anime" && metadatenClient().tmdbFehlt?.()) {
      return { trailer: null, grund: "kein-tmdb" };
    }
    if (!form || form.konfidenz === "UNMATCHED") {
      return { trailer: null, grund: "nicht-zugeordnet" };
    }
    // Der Datensatz ist da, kennt das Feld aber nicht: dann ist der
    // Metadaten-Dienst aelter als diese Funktion. Das ist der haeufigste Fall
    // gleich nach einem Update - die App liegt auf dem Rechner, das Relay
    // laeuft irgendwo anders weiter.
    if (metadatenModul.trailerFehlt(form)) return { trailer: null, grund: "dienst-zu-alt" };
    return { trailer: null, grund: "kein-trailer" };
  } catch {
    return { trailer: null, grund: "fehler" };
  }
});

// Der Ausweg, wenn der Rahmen nicht will.
//
// Ein eingebetteter Player kann aus Gruenden nein sagen, die weder die App noch
// der Titel zu verantworten hat - gesperrte Einbettung, Altersfreigabe, eine
// Regel des Rechteinhabers. Dann soll wenigstens ein Knopf dastehen, statt dass
// die Kachel mit einer Fehlermeldung von YouTube endet.
//
// Der Renderer gibt dabei keine Adresse mit, sondern nur die Kennung des
// Videos - dieselbe Regel wie bei "Hilfe & Support" und der Statusseite. Was
// daraus wird, entscheidet diese Datei.
ipcMain.handle("titel:trailer-extern", async (_event, schluessel) => {
  const kennung = String(schluessel || "");
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(kennung)) return { ok: false };
  try {
    await shell.openExternal(`https://www.youtube.com/watch?v=${kennung}`);
    return { ok: true };
  } catch (error) {
    console.warn("[trailer] YouTube liess sich nicht oeffnen:", error?.message || error);
    return { ok: false };
  }
});

ipcMain.handle("discover:recommendations", async (_event, options = {}) => {
  const proAnbieter = Math.max(2, Math.min(12, Number(options?.perProvider) || 6));
  return lauf.neuesVonAnbietern(proAnbieter, Boolean(options?.refresh));
});

ipcMain.handle("browser:navigate", async (_event, input) => {
  const provider = activeProvider();
  if (!provider) return null;
  activeFavoriteId = null;
  const target = buildNavigationUrl(input, provider);
  await navigateProvider(provider, target);
  return activeState();
});

ipcMain.handle("browser:command", async (_event, command) => {
  if (command === "reloadAll") {
    await reloadAllProviderViews();
    return activeState();
  }

  const view = activeView;
  if (!view) return activeState();

  if (command === "back" && view.webContents.navigationHistory.canGoBack()) {
    view.webContents.navigationHistory.goBack();
  }
  if (command === "forward" && view.webContents.navigationHistory.canGoForward()) {
    view.webContents.navigationHistory.goForward();
  }
  if (command === "reload") view.webContents.reload();
  if (command === "stop") view.webContents.stop();
  if (command === "home") {
    const provider = activeProvider();
    if (provider) {
      activeFavoriteId = null;
      await navigateProvider(provider, provider.startUrl);
    }
  }
  if (command === "external" && view.webContents.getURL()) {
    shell.openExternal(view.webContents.getURL());
  }
  if (command === "fullscreen") {
    if (isContentFullscreen) {
      leaveContentFullscreen();
    } else {
      enterContentFullscreen();
    }
  }
  if (command === "leaveFullscreen") {
    leaveContentFullscreen();
  }

  return activeState();
});

ipcMain.handle("favorites:toggle-current", async () => {
  const provider = activeProvider();
  if (!provider || !activeView) return { favorites, favorite: null, added: false };

  const url = activeView.webContents.getURL();
  if (!providerModel.isHttpUrl(url)) return { favorites, favorite: null, added: false };

  const normalized = normalizeFavoriteUrl(url);
  const meta = await readPageMetadata(activeView).catch(() => ({}));
  const nextFavorite = {
    id: crypto.randomUUID(),
    providerId: provider.id,
    providerName: provider.name,
    title: serienTitel(meta.title || activeView.webContents.getTitle(), url, provider.name),
    url,
    normalizedUrl: normalized,
    favicon: meta.favicon || "",
    thumbnail: meta.thumbnail || "",
    logo: provider.logo || "",
    favorite: true,
    watched: false,
    completed: false,
    episodeCompleted: false,
    hideFromContinueWatching: false,
    rewatching: false,
    rewatchCount: 0,
    progress: 0,
    duration: 0,
    position: 0,
    currentTime: 0,
    type: inferMediaType(url),
    season: episodeIdentity(url)?.season || 0,
    episode: episodeIdentity(url)?.episode || 0,
    finalSeason: sanitizePositiveNumber(meta.finalSeason),
    finalEpisode: sanitizePositiveNumber(meta.finalEpisode),
    lastWatchedAt: "",
    activity: [],
    createdAt: new Date().toISOString()
  };

  // Zuerst die Regel des Fortschritts (Anbieter + Slug), dann der kanonische
  // Schluessel. Der zweite Schritt ist neu und faengt genau die Faelle, in
  // denen der Titel schon da ist, der Anbieter aber ein anderer heisst - sonst
  // entstuende hier ein zweiter Eintrag desselben Werks.
  const werk = watchlist.werkSchluessel(meta.title || activeView.webContents.getTitle(), url, meta.type);
  const existingIndex = (() => {
    const direkt = favorites.findIndex((favorite) => favoriteMatchesCurrentProviderTitle(favorite, provider, url, normalized));
    if (direkt >= 0) return direkt;
    if (!werk) return -1;
    return favorites.findIndex((favorite) => watchlist.istPrivat(favorite)
      && watchlist.schluesselVon(favorite) === werk);
  })();
  if (existingIndex >= 0) {
    const existing = favorites[existingIndex];
    const favorite = {
      ...existing,
      ...nextFavorite,
      id: existing.id,
      createdAt: existing.createdAt || nextFavorite.createdAt,
      thumbnail: nextFavorite.thumbnail || (isFilmoProvider(provider) ? "" : existing.thumbnail || ""),
      favorite: true,
      watched: Boolean(existing.watched),
      // Wer einen abgehakten Titel wieder vormerkt, holt ihn bewusst aus der
      // Mediathek zurueck. Dann muss aber alles mitgehen: bliebe
      // `completedManually` stehen, waere der Eintrag weder in der Mediathek
      // (die filtert auf `completed`) noch je wieder zurueckzuholen - genau
      // daran sind vorgemerkte Titel stillschweigend verschwunden.
      completed: false,
      completedManually: false,
      completedAt: "",
      episodeCompleted: false,
      // Ohne Abschluss kein Wiederansehen. Die Zahl der Durchlaeufe bleibt -
      // sie sagt, was war, nicht was gerade ist.
      rewatching: false,
      rewatchCount: sanitizePositiveNumber(existing.rewatchCount),
      hideFromContinueWatching: Boolean(existing.hideFromContinueWatching),
      progress: sanitizeProgress(existing.progress),
      duration: sanitizePositiveNumber(existing.duration),
      position: sanitizePositiveNumber(existing.position),
      currentTime: sanitizePositiveNumber(existing.currentTime || existing.position),
      finalSeason: sanitizePositiveNumber(nextFavorite.finalSeason || existing.finalSeason),
      finalEpisode: sanitizePositiveNumber(nextFavorite.finalEpisode || existing.finalEpisode),
      lastWatchedAt: existing.lastWatchedAt || "",
      activity: Array.isArray(existing.activity) ? existing.activity : [],
      updatedAt: new Date().toISOString()
    };
    favorites.splice(existingIndex, 1);
    favorites.unshift(favorite);
    activeFavoriteId = favorite.id;
    saveFavorites();
    return { favorites, favorite, added: true, replaced: true };
  }

  const favorite = nextFavorite;
  favorites.unshift(favorite);
  favorites = favorites.slice(0, 500);
  activeFavoriteId = favorite.id;
  saveFavorites();
  return { favorites, favorite, added: true };
});

// Von der Watchlist nehmen.
//
// Ueber den kanonischen Schluessel und nicht ueber die gereichte Kennung. Der
// Unterschied war der gemeldete Fehler: die Oberflaeche zeigt auf einer Karte
// den *weitesten* Stand eines Titels, und das ist oft der Eintrag einer
// Watchparty-Runde. Genau dessen Kennung kam hier an - ein Eintrag, der gar
// nicht auf der Watchlist stand. Das Entfernen setzte dort ein `favorite`, das
// schon false war, und die Karte blieb stehen. Nachgestellt an der echten
// Ablage vom 31.08.2026: zwei Pokémon-Karten, beide mit der Kennung des
// Raum-Eintrags "Gummikäse".
//
// Jetzt entscheidet das Werk: jeder Eintrag dazu verlaesst die Merkliste.
ipcMain.handle("favorites:remove", (_event, favoriteId) => {
  const kennung = String(favoriteId || "");
  const urteil = watchlist.entfernen(favorites, kennung);
  if (!urteil.geaendert) return favorites;

  // Wer nichts hinterlassen hat, verschwindet ganz - er waere sonst eine
  // Karteileiche ohne Verlauf, ohne Stand und ohne Liste, in der er stuende.
  const leer = (favorite) => !favorite.watched && !favorite.lastWatchedAt
    && !(Number(favorite.progress) > 0)
    && !(Array.isArray(favorite.activity) && favorite.activity.length)
    && !favorite.completed;
  for (const favorite of urteil.entfernt.filter(leer)) {
    const stelle = favorites.indexOf(favorite);
    if (stelle >= 0) favorites.splice(stelle, 1);
    if (activeFavoriteId === favorite.id) activeFavoriteId = null;
  }
  if (activeFavoriteId === kennung) activeFavoriteId = null;
  saveFavorites();
  sendActiveState();
  return favorites;
});

// Aus der Mediathek loeschen heisst wirklich loeschen: "favorites:remove"
// nimmt einen geschauten Titel nur aus der Watchlist, er stuende danach
// weiterhin als abgeschlossen in der Mediathek.
ipcMain.handle("library:remove", (_event, favoriteId) => {
  const index = favorites.findIndex((favorite) => favorite.id === favoriteId);
  if (index < 0) return { favorites, removed: false };
  const [weg] = favorites.splice(index, 1);
  if (activeFavoriteId === favoriteId) activeFavoriteId = null;
  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX] ${weg?.title || favoriteId} aus der Mediathek geloescht`);
  return { favorites, removed: true };
});

// Die selbst gelegte Reihenfolge der Mediathek. Gespeichert wird sie am
// Eintrag: so verschwindet sie mit ihm und ueberlebt jeden Neustart.
// Der Rueckblick. Beides liegt hier: der Verlauf an den Favoriten und die
// Genres im Geschmack-Cache - deshalb wird hier gerechnet und drueben nur
// gezeigt. Der Cache wird gelesen, nicht gefuellt: fehlt er, fehlen Genres,
// und die Seite sagt das auch.
ipcMain.handle("review:data", (_event, zeitraum) => {
  const sitzungen = loadSitzungen();
  if (!sitzungen.length) return { zeitraeume: [], gewaehlt: "", daten: null };

  // Welche Zeitraeume ueberhaupt etwas hergeben. Ein Reiter, hinter dem nichts
  // steht, ist eine Enttaeuschung mit Vorankuendigung - angeboten wird deshalb
  // nur, worin auch Sitzungen liegen.
  //
  // Frueher wurde dafuer jeder Zeitraum einzeln durchgerechnet: vier feste plus
  // einer je Jahr, und danach noch einmal der gewaehlte. Bei drei Jahren sind
  // das acht vollstaendige Auswertungen ueber *alle* Sitzungen - fuer eine
  // Frage, die mit "ja" oder "nein" zu beantworten ist. Gemessen: 3,8 ms je
  // Auswertung bei 250 Sitzungen, 42 ms bei 5000. Acht davon sind eine
  // Dreihundertstelsekunde beim einen und eine Drittelsekunde beim anderen -
  // und zwar im Hauptprozess, der solange nichts anderes tut. Bei jedem
  // Oeffnen des Rueckblicks und bei jedem Klick auf einen Reiter.
  //
  // Gebraucht wird dafuer keine zweite Rechnung, sondern eine, die schon da
  // ist: `verlauf` steht in jeder Auswertung und nennt jeden Tag, an dem etwas
  // lief - bereinigt und ohne YouTube, also nach genau denselben Regeln, nach
  // denen auch `sitzungen` gezaehlt wird. Ein Zeitraum gibt etwas her, wenn
  // einer dieser Tage hineinfaellt.
  //
  // Damit bleibt es bei einer einzigen Auswertung, und die ist ohnehin noetig:
  // es ist dieselbe, die unten als "Gesamt" ausgeliefert wird.
  const gesamt = watchStatistik("alles");
  const tage = (gesamt.verlauf || []).map((eintrag) => eintrag.tag);
  const hatEtwas = (wert) => {
    if (!tage.length) return false;
    const grenzen = zeitraumGrenzen(wert);
    // Verglichen wird als Tagesschluessel und nicht als Zeitstempel: `verlauf`
    // ist nach Tagen geschluesselt, und die Grenzen liegen ohnehin auf
    // Tagesanfang und Jetzt. So gibt es keine Sommerzeitkante.
    const vonTag = Number.isFinite(grenzen.von)
      ? statistik.tagesschluessel(new Date(grenzen.von)) : "";
    const bisTag = statistik.tagesschluessel(new Date(grenzen.bis));
    return tage.some((tag) => tag >= vonTag && tag <= bisTag);
  };

  const jahre = [...new Set(sitzungen
    .map((sitzung) => new Date(Date.parse(sitzung.begonnenAm)).getFullYear())
    .filter((jahr) => Number.isFinite(jahr)))].sort((links, rechts) => rechts - links);
  const angebot = [
    { wert: "7tage", titel: "7 Tage" },
    { wert: "30tage", titel: "30 Tage" },
    { wert: "monat", titel: "Dieser Monat" },
    ...jahre.map((jahr) => ({ wert: String(jahr), titel: String(jahr) })),
    { wert: "alles", titel: "Gesamt" }
  ].filter((eintrag) => hatEtwas(eintrag.wert));

  // Ohne Wahl der Gesamtzeitraum: er hat immer etwas zu zeigen, ein leerer
  // "diese Woche" waere ein schlechter erster Eindruck.
  const gewaehlt = angebot.some((eintrag) => eintrag.wert === zeitraum)
    ? zeitraum
    : (angebot[angebot.length - 1]?.wert || "alles");
  // "Gesamt" ist schon gerechnet - noch einmal dasselbe waere die neunte
  // Auswertung fuer dieselbe Antwort.
  const daten = gewaehlt === "alles" ? gesamt : watchStatistik(gewaehlt);
  return { zeitraeume: angebot, gewaehlt, daten };
});

ipcMain.handle("library:reorder", (_event, ids) => {
  const liste = Array.isArray(ids) ? ids.map((wert) => String(wert || "")) : [];
  if (!liste.length) return favorites;
  liste.forEach((id, stelle) => {
    const favorite = favorites.find((item) => item.id === id);
    if (favorite) favorite.libraryOrder = stelle;
  });
  saveFavorites();
  return favorites;
});

// Einen Suchtreffer direkt auf die Watchlist nehmen, ohne ihn zu oeffnen.
// Kennt die App den Titel schon, wird der vorhandene Eintrag markiert statt
// ein zweiter angelegt.
ipcMain.handle("favorites:add-result", async (_event, treffer) => trefferAufWatchlist(treffer));

async function trefferAufWatchlist(treffer) {
  const provider = enabledProviders().find((item) => item.id === treffer?.providerId)
    || enabledProviders().find((item) => item.name === treffer?.providerName);
  if (!provider) return { favorites, added: false, reason: "Anbieter nicht gefunden" };

  // Ohne eigene Adresse bliebe von der Aufloesung die Startseite des Anbieters
  // uebrig - die gehoert nicht auf die Watchlist.
  const roh = String(treffer?.url || "").trim();
  const url = roh ? absoluteHttpUrl(roh, provider.startUrl || "") : "";
  if (!providerModel.isHttpUrl(url)) return { favorites, added: false, reason: "Adresse nicht erkannt" };

  // Wie der Eintrag aussieht, entscheidet die geteilte Regel - dieselbe, die
  // auf dem Telefon laeuft. Hier bleibt nur, was den Rechner ausmacht:
  // Anbieterbilder geradeziehen und ein fehlendes Poster nachholen.
  const urteil = vonHandAnlegen({ favoriten: favorites }, provider, url, {
    title: treffer?.title,
    thumbnail: treffer?.thumbnail,
    type: treffer?.type
  });
  if (!urteil.eintrag) return { favorites, added: false, reason: "Adresse nicht erkannt" };
  favorites = urteil.favoriten;
  const favorite = urteil.eintrag;
  if (!urteil.neu) {
    saveFavorites();
    sendActiveState();
    // Der Eintrag selbst gehoert mit zurueck: wer einen Suchtreffer nicht
    // vormerken, sondern gleich abhaken will, braucht danach seine Kennung -
    // und die gibt es nur hier, denn der Treffer hatte noch keine.
    return { favorites, added: true, already: urteil.schonDabei, title: favorite.title, favorite };
  }

  normalizeLoadedFavorite(favorite);
  // Die Trefferliste der Anbieter bringt oft kein Bild mit - AniWorlds
  // Schnellsuche liefert nur Titel und Adresse. Eine Kachel ohne Bild ist die
  // gemeldete "Luecke" in der Watchlist: sie fuellte sich erst, wenn man den
  // Titel einmal geoeffnet hatte. Deshalb wird das Poster gleich hier geholt,
  // bevor die Oberflaeche die Liste bekommt.
  if (!favorite.thumbnail) {
    await repairFavoriteThumbnailIfNeeded(favorite, provider, true).catch(() => false);
  }
  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX] ${favorite.title} aus der Suche auf die Watchlist genommen`);
  return { favorites, added: true, already: false, title: favorite.title, favorite };
}

// Eigenes Bild fuer einen Titel. Es liegt als Data-URL am Eintrag: die
// Oberflaeche hat es vorher auf eine vernuenftige Groesse gebracht, damit die
// Ablage nicht mit Megabytes vollaeuft.
ipcMain.handle("favorites:set-image", (_event, favoriteId, dataUrl, ausschnitt) => {
  const favorite = favorites.find((item) => item.id === String(favoriteId || ""));
  if (!favorite) return { favorites, saved: false };

  const bild = String(dataUrl || "");
  if (bild && !/^data:image\/(png|jpeg|webp|gif);base64,/i.test(bild)) {
    return { favorites, saved: false, reason: "Kein Bild erkannt" };
  }
  if (bild.length > CUSTOM_BILD_MAX_ZEICHEN) {
    return { favorites, saved: false, reason: "Bild ist zu groß" };
  }

  // Ein Bild gehoert zum Titel, nicht zu der Kachel, auf der es gesetzt wurde.
  // Denselben Titel gibt es mehrfach in der Ablage - den eigenen Eintrag und je
  // einen pro Watchparty-Runde. Vorher trug nur die angeklickte Kachel das
  // Bild, und in "Gemeinsam weiterschauen" stand weiter das des Anbieters.
  const betroffen = favorites.filter((item) => istGleicherTitel(item, favorite));
  // Der Ausschnitt gehoert zum Bild und wandert mit ihm. Ohne Bild gibt es
  // auch nichts zuzuschneiden - dann faellt er weg.
  const lage = bild ? bildausschnitt.normalisierenOderNull(ausschnitt) : null;
  for (const eintrag of betroffen) {
    eintrag.customThumbnail = bild;
    eintrag.customThumbnailCrop = lage;
  }
  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX] ${favorite.title}: eigenes Bild ${bild ? "gesetzt" : "entfernt"} (${betroffen.length} Eintraege)`);
  return { favorites, saved: true, hasImage: Boolean(bild), entries: betroffen.length };
});

// Nur den Ausschnitt aendern, ohne das Bild noch einmal zu schicken.
//
// Genau dafuer liegen Bild und Lage getrennt: ein neuer Ausschnitt bewegt ein
// paar Zahlen, nicht ein paar hundert Kilobyte. Wer die Formatierung ein
// zweites Mal anpasst, speichert deshalb nicht ein zweites Bild.
ipcMain.handle("favorites:set-image-crop", (_event, favoriteId, ausschnitt) => {
  const favorite = favorites.find((item) => item.id === String(favoriteId || ""));
  if (!favorite) return { favorites, saved: false };
  if (!favorite.customThumbnail) {
    return { favorites, saved: false, reason: "Für dieses Bild gibt es nichts zuzuschneiden" };
  }

  const lage = bildausschnitt.normalisierenOderNull(ausschnitt);
  // Der Ausschnitt haengt am Titel, nicht an der Kachel - aus demselben Grund
  // wie das Bild selbst.
  const betroffen = favorites.filter((item) => istGleicherTitel(item, favorite));
  for (const eintrag of betroffen) eintrag.customThumbnailCrop = lage;
  saveFavorites();
  sendActiveState();
  return { favorites, saved: true, crop: lage, entries: betroffen.length };
});

// Zeigen zwei Eintraege denselben Titel? Die Adresse entscheidet zuerst - sie
// zeigt verlaesslich auf dieselbe Serie. Der Titel-Schluessel kommt dazu, damit
// es auch ueber Anbieter hinweg derselbe Titel bleibt; der Rueckfalltitel
// "Favorit" zaehlt dabei nicht, sonst waeren alle namenlosen Eintraege gleich.
function istGleicherTitel(links, rechts) {
  if (!links || !rechts) return false;
  if (links.id === rechts.id) return true;
  if (istGleicheSerie(links.url, rechts.url)) return true;
  const hier = watchpartyKey(links);
  const dort = watchpartyKey(rechts);
  return Boolean(hier) && hier === dort && !/:favorit$/.test(hier);
}

// Ein eigenes Bild, das fuer diese Serie schon irgendwo hinterlegt ist.
function bekanntesEigenesBild(url) {
  const treffer = favorites.find((item) => item.customThumbnail && istGleicheSerie(item.url, url));
  return treffer?.customThumbnail || "";
}

// Und der Ausschnitt dazu. Beides kommt aus demselben Eintrag: ein Ausschnitt
// ohne das Bild, fuer das er gewaehlt wurde, waere ein falscher Ausschnitt.
function bekannterBildAusschnitt(url) {
  const treffer = favorites.find((item) => item.customThumbnail && istGleicheSerie(item.url, url));
  return treffer ? bildausschnitt.normalisierenOderNull(treffer.customThumbnailCrop) : null;
}

// Von Hand als gesehen abhaken: die Serie wandert in die Mediathek, ohne dass
// sie dafuer durchlaufen werden muss. Der gespeicherte Stand bleibt liegen -
// wer spaeter neu anfaengt, findet die Folge wieder, an der er war.
ipcMain.handle("favorites:mark-completed", (_event, favoriteId) => {
  const favorite = favorites.find((item) => item.id === String(favoriteId || ""));
  if (!favorite) return { favorites, completed: false };

  favorite.completed = true;
  favorite.completedAt = new Date().toISOString();
  // Von Hand abgehakt zaehlt anders als durchgeschaut: ein spaeteres
  // Wiederansehen soll den Eintrag nicht aus der Mediathek zurueckholen.
  favorite.completedManually = true;
  favorite.episodeCompleted = false;
  favorite.continuePending = false;
  favorite.hideFromContinueWatching = true;
  // Von Hand abhaken heisst "ich bin damit durch" - auch mit einem gerade
  // laufenden zweiten Durchlauf. Sonst stuende der Titel abgehakt in der
  // Mediathek und trotzdem weiter in Weiterschauen.
  favorite.rewatching = false;
  favorite.favorite = false;
  favorite.newEpisodeAt = "";
  favorite.newEpisodeLabel = "";
  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX] ${favorite.title} von Hand als abgeschlossen abgehakt`);
  return { favorites, completed: true };
});

// Ein Eintrag, den man schon kennt, auf die Watchlist setzen oder wieder
// herunternehmen. Bisher ging das nur ueber das Herz auf der geoeffneten Seite -
// wer einen Titel aus Weiterschauen vormerken wollte, musste ihn dafuer erst
// starten.
//
// Das Gegenstueck zum Abhaken: dort wird der Merker geloescht, hier gesetzt.
// Am Weiterschauen-Stand aendert sich nichts, die beiden Listen sind
// unabhaengig voneinander.
// Dasselbe Werk, dieselbe Entscheidung - und derselbe Schluessel wie beim
// Entfernen. Die Regel (auch das Aufloesen des Widerspruchs zur Mediathek)
// steht in src/watchlist.js, damit Vormerken, Entfernen und Nachfragen nicht
// wieder drei verschiedene Identitaeten benutzen.
ipcMain.handle("favorites:set-watchlist", (_event, favoriteId, wert) => {
  const kennung = String(favoriteId || "");
  const gemerkt = wert !== false;
  const urteil = gemerkt
    ? watchlist.aufnehmen(favorites, kennung)
    : watchlist.entfernen(favorites, kennung);
  const gefunden = gemerkt ? Boolean(urteil.eintrag) : Boolean(watchlist.schluesselAus(favorites, kennung));
  if (!gefunden) return { favorites, favorite: false, gefunden: false };
  if (!urteil.geaendert) return { favorites, favorite: gemerkt, gefunden: true };

  saveFavorites();
  sendActiveState();
  return { favorites, favorite: gemerkt, gefunden: true };
});

// Der Hinweis auf neue Folgen verschwindet, sobald der Titel geoeffnet oder
// weggeklickt wurde. Ohne Angabe gilt es fuer alle.
ipcMain.handle("favorites:clear-new", (_event, favoriteId) => {
  const id = String(favoriteId || "");
  let geaendert = false;
  for (const favorite of favorites) {
    if (!favorite.newEpisodeAt || (id && favorite.id !== id)) continue;
    favorite.newEpisodeAt = "";
    favorite.newEpisodeLabel = "";
    geaendert = true;
  }
  if (geaendert) saveFavorites();
  return favorites;
});

// Von vorn ansehen - und dabei in der Mediathek bleiben.
//
// Der Weg dorthin fehlte bisher ganz. Eine Karte in der Mediathek oeffnet die
// gespeicherte Adresse, und die ist bei einer durchgeschauten Serie die letzte
// Folge: das Ende, nicht der Anfang. Wer wirklich von vorn wollte, musste den
// Titel aus der Mediathek nehmen - also das aufgeben, was er behalten wollte.
//
// Hier bleibt `completed` unangetastet. Der Eintrag springt auf die erste
// Folge, bekommt einen leeren Stand und meldet sich als laufender Durchlauf
// zurueck; damit steht er ab sofort in beiden Listen. Ein Film hat keine erste
// Folge - bei ihm genuegt der leere Stand.
ipcMain.handle("library:rewatch", async (_event, favoriteId, options = {}) => {
  const favorite = favorites.find((item) => item.id === String(favoriteId || ""));
  if (!favorite) return { favorites, started: false };

  // Die Regel steht im geteilten Modul - dieselbe, die das Telefon anwendet.
  Object.assign(favorite, wiederansehenBeginnen(favorite));
  appendMediaActivity(favorite, favorite.url, `${durchlaeufe(favorite) + 1}. Durchlauf begonnen`);
  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX] ${favorite.title}: ${durchlaeufe(favorite) + 1}. Durchlauf begonnen`);

  if (options?.open !== false) await favoritOeffnen(favorite.id, options);
  return { favorites, started: true, favorite };
});

ipcMain.handle("continue:hide", (_event, favoriteId) => {
  const favorite = favorites.find((item) => item.id === favoriteId);
  if (!favorite) return favorites;
  resetContinueProgressToStart(favorite);
  saveFavorites();
  return favorites;
});

ipcMain.handle("history:clear", () => {
  for (const favorite of favorites) {
    favorite.activity = [];
  }
  saveFavorites();
  return { favorites, cleared: true };
});

ipcMain.handle("favorites:open", (_event, favoriteId, options = {}) => favoritOeffnen(favoriteId, options));

// Einen Eintrag oeffnen. Eigene Funktion, weil zwei Wege hierher fuehren: die
// Oberflaeche und die Fernbedienung im Handy.
async function favoritOeffnen(favoriteId, options = {}) {
  const favorite = favorites.find((item) => item.id === favoriteId);
  if (!favorite) return null;

  const provider = enabledProviders().find((item) => item.id === favorite.providerId)
    || enabledProviders().find((item) => item.name === favorite.providerName)
    || enabledProviders()[0];
  if (!provider) return null;

  if (favorite.watchpartyRoom) {
    const key = watchpartySchluesselFuerFavorit(favorite, favorite.watchpartyRoom);
    if (key) setWatchpartyLive(key, true, favorite.watchpartyRoom);
  }
  activeFavoriteId = favorite.id;
  moveFavoriteToFront(favorite);
  // Kommt der Stand aus der Watchparty, wird nach dem Start genau dorthin
  // gesprungen - die Anbieterseite kennt nur ihren eigenen Stand.
  if (favorite.watchpartyFrom) {
    merkeWatchpartySprung(provider.id, { position: favorite.position || favorite.currentTime });
  }
  recordMediaActivity(provider, favorite.url, {}, { existing: favorite, label: "Geöffnet" });
  await repairFavoriteThumbnailIfNeeded(favorite, provider).catch(() => false);
  // Der gespeicherte Stand reist mit: nur wenn es einen gibt, hat der
  // Ladebalken einen Schritt "Zur gespeicherten Stelle".
  if (options?.autoplay) {
    await beginAutostart(provider.id, cleanTitle(favorite.title), {
      stelle: Number(favorite.position || favorite.currentTime) || 0
    });
  }
  await navigateProvider(provider, oeffnenAdresse(provider, favorite), {
    // "Weiterschauen" reicht Autoplay und Vollbild gemeinsam herein. Im
    // Direktbetrieb gibt es keinen fremden Player, der den Vollbildwunsch
    // spaeter ausfuehrt - deshalb muss er mit bis zum eigenen Player reisen.
    fullscreen: Boolean(options?.autoplay && options?.fullscreen)
  });
  if (options?.autoplay) scheduleProviderAutoplay(provider, activeView, { fullscreen: Boolean(options?.fullscreen) });
  return { ...activeState(), autostartPending: Boolean(pendingAutostart) };
}

// Eine Adresse aus der Folgenliste gehoert nur dann zum Eintrag, wenn sie auf
// demselben Anbieter zur selben Serie fuehrt - sonst liesse sich ueber diesen
// Weg jede beliebige Seite oeffnen.
function folgeDesEintrags(favorite, adresse) {
  const roh = String(adresse || "").trim();
  if (!roh || !favorite?.url) return "";
  const absolut = absoluteHttpUrl(roh, favorite.url);
  if (!providerModel.isHttpUrl(absolut)) return "";
  try {
    if (new URL(absolut).host !== new URL(favorite.url).host) return "";
  } catch {
    return "";
  }
  const serie = serienKennungAusUrl(favorite.url);
  return serie && serie === serienKennungAusUrl(absolut) ? absolut : "";
}

/*
 * Die Folgen eines Eintrags - ohne den Player zu oeffnen (7.12.2026: "ich will
 * auch einfach nur die Folgen sehen"). Dieselbe Liste wie im Player
 * (folgenlisteLesen + direktfolgen.fuerPlayer, samt Spoiler-Schutz), dazu je
 * Folge, ob sie gesehen ist und welche gerade dran ist.
 */
// Eine bestimmte Folge aus der Folgenliste starten. Eigener Weg neben
// favoritOeffnen: dort geht es um "weiter, wo ich war"; hier um genau diese
// Folge - ohne Autostart-Vorhang und ohne gemerkte Stelle.
ipcMain.handle("favorites:open-folge", async (_event, favoriteId, adresse) => {
  const favorite = favorites.find((item) => item.id === favoriteId);
  const ziel = folgeDesEintrags(favorite, adresse);
  if (!favorite || !ziel) return null;
  const provider = enabledProviders().find((item) => item.id === favorite.providerId)
    || enabledProviders().find((item) => item.name === favorite.providerName);
  if (!provider) return null;
  if (favorite.watchpartyRoom) {
    const key = watchpartySchluesselFuerFavorit(favorite, favorite.watchpartyRoom);
    if (key) setWatchpartyLive(key, true, favorite.watchpartyRoom);
  }
  activeFavoriteId = favorite.id;
  moveFavoriteToFront(favorite);
  await navigateProvider(provider, ziel, {});
  return activeState();
});

ipcMain.handle("favorites:folgen", async (_event, favoriteId, staffelUrl = "") => {
  const favorite = favorites.find((item) => item.id === favoriteId);
  if (!favorite || youtube.istYoutubeUrl(favorite.url || "")) return null;
  const provider = enabledProviders().find((item) => item.id === favorite.providerId)
    || enabledProviders().find((item) => item.name === favorite.providerName);
  if (!provider) return null;
  const ziel = folgeDesEintrags(favorite, staffelUrl) || favorite.url;
  const stand = await folgenlisteLesen(provider, ziel).catch(() => null);
  const sicht = stand ? spielerFolgenSicht(stand, provider, favorite.url) : null;
  if (!sicht) return { titel: cleanTitle(favorite.title), staffeln: [], folgen: [], fehler: true };
  const gesehen = new Set((favorite.completedEpisodes || []).map((eintrag) => eintrag?.key).filter(Boolean));
  const jetzt = episodeIdentity(favorite.url);
  return {
    ...sicht,
    titel: cleanBaseMediaTitle(favorite.title, favorite.url) || sicht.titel,
    aktuelleStaffel: jetzt?.season ?? null,
    folgen: sicht.folgen.map((folge) => {
      const id = episodeIdentity(folge.url);
      const schluessel = id ? `${id.key}:s${id.season}:e${id.episode}` : "";
      return {
        ...folge,
        gesehen: Boolean(schluessel && gesehen.has(schluessel)),
        dran: Boolean(jetzt && id && jetzt.season === id.season && jetzt.episode === id.episode)
      };
    })
  };
});

ipcMain.handle("favorites:repair-thumbnail", async (_event, favoriteId, force = false) => {
  const favorite = favorites.find((item) => item.id === favoriteId);
  if (!favorite) return { favorites, favorite: null, repaired: false };

  const provider = enabledProviders().find((item) => item.id === favorite.providerId)
    || enabledProviders().find((item) => item.name === favorite.providerName);
  const repaired = await repairFavoriteThumbnailIfNeeded(favorite, provider, Boolean(force)).catch(() => false);
  return { favorites, favorite, repaired };
});

// Das Kontextmenue eines Anbieters in der Leiste.
//
// Ein Fenstermenue und kein Kaestchen aus HTML: die Leiste steht direkt ueber
// der Anbieterseite, und die ist eine eigene Ansicht, die jedes HTML darunter
// verdeckt. Ein aufgeklapptes Menue waere dort halb unsichtbar und nicht
// anklickbar - dasselbe Problem wie beim Umschalten der Watchparty.
ipcMain.handle("provider:context-menu", async (_event, name, punkt) => {
  if (!mainWindow || mainWindow.isDestroyed()) return "";
  const titel = String(name || "").slice(0, 60);
  return new Promise((fertig) => {
    let gewaehlt = "";
    const menue = Menu.buildFromTemplate([
      { label: titel || "Anbieter", enabled: false },
      { type: "separator" },
      // Oeffnen steht zuerst, weil es das ist, was man am oeftesten will.
      // Der einfache Klick auf die Kachel tut dasselbe - nur findet ihn
      // nicht jeder, wenn das Menue schon offen ist.
      { label: "Anbieter öffnen", click: () => { gewaehlt = "open"; } },
      { type: "separator" },
      // Der Eintrag heisst nicht mehr nach einem Dienst: vor denselben
      // Anbietern sitzt mal Cloudflare, mal DDoS-Guard, und der Handgriff ist
      // derselbe. Das Kennwort dahinter bleibt "cloudflare" - es ist eine
      // interne Kennung, kein Text auf dem Schirm.
      { label: "Anbieter bestätigen", click: () => { gewaehlt = "cloudflare"; } },
      { type: "separator" },
      { label: "Bearbeiten", click: () => { gewaehlt = "edit"; } },
      { label: "Neuer Anbieter", click: () => { gewaehlt = "new"; } }
    ]);
    const stelle = punkt && Number.isFinite(punkt.x) && Number.isFinite(punkt.y)
      ? { x: Math.round(punkt.x), y: Math.round(punkt.y) }
      : {};
    menue.popup({ window: mainWindow, ...stelle, callback: () => fertig(gewaehlt) });
  });
});

// Die Cloudflare-Abfrage eines Anbieters von Hand beantworten.
//
// Die vollstaendige aktuelle Folge beziehungsweise Anbieterstartseite liegt
// in einem eigenen modalen Fenster ueber dem Player, in derselben Sitzung.
// Schliessen ist keine Serverbestaetigung.
ipcMain.handle("provider:cloudflare", async (_event, providerId) => {
  const provider = enabledProviders().find((eintrag) => eintrag.id === String(providerId || ""));
  if (!provider) return "fehlgeschlagen";
  return anbieterSeiteManuellOeffnen(provider);
});

ipcMain.handle("spieler:anbieter-seite", async (ereignis, id) => {
  if (!vomSpieler(ereignis) || id !== spielerLauf.id || spielerLauf.quelle?.adresse) return "fehlgeschlagen";
  const provider = spielerAnbieter();
  return provider ? anbieterSeiteManuellOeffnen(provider) : "fehlgeschlagen";
});

async function anbieterSeiteManuellOeffnen(provider) {
  const url = anbieterSeitenAdresse(provider);
  const versuch = direktAnbieterFallback.aktuell;
  direktAnbieterFallback.manuell();
  const ergebnis = await anbieterSeiteOeffnen(provider, url,
    direktLaden.signal.aborted ? undefined : direktLaden.signal);
  if (ergebnis === "bestaetigt" && direktAnbieterFallback.aktuell === versuch
    && versuch?.provider.id === provider.id && seiteGleich(versuch.url, url)
    && !versuch.signal.aborted && versuch.gueltig()) {
    direktAnbieterFallback.erfolg(versuch);
    await versuch.fortsetzen().catch(error => {
      console.error(`[ELFIX ANBIETER] Fortsetzung fehlgeschlagen: ${error?.message || error}`);
      sendToast("Die Folge konnte nach der Bestätigung nicht geladen werden");
    });
  }
  return ergebnis;
}

ipcMain.handle("provider:save-all", (_event, nextProviders) => {
  providers = reuseProviderRecords(providerModel.normalizeProviders(nextProviders));
  if (!enabledProviders().some((item) => item.id === activeProviderId)) {
    activeProviderId = null;
    activeView = null;
  }
  saveProviders();
  return { providers, activeProviderId };
});

// Der Anbieter hat eine neue Adresse.
//
// AniWorld und S.to wechseln sie regelmaessig, und danach zeigt jeder Eintrag
// ins Leere - die Watchlist, die Mediathek, die abgehakten Folgen, der Verlauf
// und die Bilder gleich mit. Hier wird der Wirt in allem auf einmal ersetzt.
//
// Gerechnet wird zuerst und geschrieben erst nach der Rueckfrage: was der
// Bericht nennt, ist genau das, was danach anders ist.
ipcMain.handle("provider:relocate", async (_event, providerId, neueAdresse) => {
  const vorschau = umzug.umziehen({
    providers,
    favorites,
    providerId: String(providerId || ""),
    neueAdresse,
    normalisieren: normalizeFavoriteUrl
  });
  if (!vorschau.ok) return { moved: false, reason: vorschau.grund };

  const bericht = vorschau.bericht;
  const dieser = providers.find((eintrag) => eintrag.id === providerId);
  const zeilen = [
    `Von ${bericht.vonHost} auf ${bericht.nachWurzel}.`,
    "",
    bericht.eintraege === 0
      ? "Kein Eintrag der Watchlist zeigt auf die alte Adresse - es ziehen nur die Anbieterangaben um."
      : `${bericht.eintraege} Eintrag/Eintraege ziehen mit, davon ${bericht.mediathek} in der Mediathek.`
      + ` Insgesamt ${bericht.felder} Adressen, Vorschaubilder und abgehakte Folgen inbegriffen.`,
    "",
    "Geaendert wird nur der Wirt. Pfade bleiben, wie sie sind - liegt drueben"
      + " etwas anderes unter demselben Pfad, hilft das hier nicht."
  ];
  if (bericht.bilder) {
    zeilen.push("", `${bericht.bilder} Vorschaubilder liegen beim alten Wirt und ziehen mit.`);
  }
  if (bericht.mitbewohner.length) {
    zeilen.push("", `Achtung: ${bericht.mitbewohner.join(", ")} steht/stehen auf derselben alten Adresse und bleibt/bleiben dort.`);
  }

  const antwort = await dialog.showMessageBox(mainWindow, {
    type: "question",
    buttons: ["Abbrechen", "Umziehen"],
    defaultId: 0,
    cancelId: 0,
    message: `${dieser?.name || "Anbieter"} umziehen?`,
    detail: zeilen.join("\n")
  });
  if (antwort.response !== 1) return { moved: false };

  // Wohin die offene Seite gehoert, muss vor dem Umschreiben feststehen -
  // danach ist die alte Adresse nirgends mehr zu finden.
  const offeneAdresse = activeProvider()?.id === providerId
    ? umzug.adresse(activeView?.webContents?.getURL() || "", vorschau.vonHost, vorschau.nachWurzel)
    : "";

  providers = reuseProviderRecords(providerModel.normalizeProviders(vorschau.providers));
  favorites = vorschau.favorites;
  saveProviders();
  // Zieht die neuen Adressen an die anderen Geraete nach. Uebernehmen werden
  // sie den Wirt nicht - jedes Geraet hat seine eigene Anbieterliste, und wer
  // den Anbieter unter einer anderen Adresse erreicht, soll sie behalten.
  saveFavorites();
  sendActiveState();

  const ziel = providers.find((eintrag) => eintrag.id === providerId);
  if (ziel && offeneAdresse) {
    await navigateProvider(ziel, offeneAdresse).catch(() => {});
  }

  console.log(`[ELFIX UMZUG] ${ziel?.name || providerId}: ${bericht.vonHost} -> ${bericht.nachWurzel}, ${bericht.eintraege} Eintraege`);
  return { moved: true, providers, favorites, bericht };
});

// --- Fernbedienung: die Aufrufe aus der Oberflaeche --------------------------

ipcMain.handle("fern:status", async () => ({
  ...fernbedienung.status(),
  // Die Lage drueben gehoert dazu: ohne sie steht in den Einstellungen "bereit
  // fuers Handy", waehrend das Handy von einem alten Relay eine Seite bekommt,
  // die sich nicht installieren laesst.
  relay: await relayZustand()
}));

// Das Relay einmal fragen, was es kann. Die Antwort haelt eine Minute - die
// Einstellungen werden oft auf- und zugeklappt, und /health soll davon nicht
// im Sekundentakt getroffen werden.
let relaySpeicher = { at: 0, adresse: "", lage: null };
const RELAY_FRISCH_MS = 60000;

async function relayZustand() {
  const adresse = webAdresse(settings.watchparty?.serverUrl || "");
  if (!adresse) return null;
  if (relaySpeicher.adresse === adresse && Date.now() - relaySpeicher.at < RELAY_FRISCH_MS) {
    return relaySpeicher.lage;
  }
  let gesundheit = null;
  try {
    // Chromiums Netzwerkschicht statt des nackten fetch: sie geht denselben Weg
    // wie alles andere in dieser App, samt Proxy und Zertifikatsspeicher.
    const antwort = await net.fetch(`${adresse}/health`, { cache: "no-store" });
    if (antwort.ok) gesundheit = await antwort.json();
  } catch {
    // Nicht erreichbar ist selbst eine Auskunft - relayLage macht daraus die
    // erste Zeile des Hinweises.
  }
  const lage = relayLage(adresse, gesundheit);
  lage.hinweis = relayHinweis(lage);
  relaySpeicher = { at: Date.now(), adresse, lage };
  return lage;
}

// Der QR-Code fuer das Handy: Adresse und Kopplungscode in einem Bild.
//
// Er wird hier gerechnet und nicht in der Oberflaeche: dort gibt es kein
// require, und ein zweites Mal wollte ich das nicht schreiben. Heraus kommt
// fertiges SVG - die Seite setzt es nur noch ein.
ipcMain.handle("fern:qr", () => {
  const adresse = kopplungsAdresse(settings.watchparty?.serverUrl || "", fernSettings().code || "");
  if (!adresse) return { adresse: "", svg: "" };
  return { adresse, svg: qr.alsSvg(adresse, { hell: "#ffffff", dunkel: "#0b0f16" }) };
});

// Einschalten. Ohne Code gibt es nichts zu koppeln - also entsteht beim ersten
// Mal einer.
ipcMain.handle("fern:einschalten", () => {
  const code = fernSettings().code || codeErzeugen();
  settings.fern = { enabled: true, code };
  saveSettings();
  syncFern();
  meldeEinstellungen();
  return fernbedienung.status();
});

ipcMain.handle("fern:ausschalten", () => {
  // Der Code bleibt stehen. Wer nur kurz abschaltet, soll das Handy danach
  // nicht neu koppeln muessen.
  settings.fern = { ...(settings.fern || {}), enabled: false };
  saveSettings();
  syncFern();
  meldeEinstellungen();
  return fernbedienung.status();
});

// Ein neuer Code loest alle gekoppelten Handys. Der Weg, wenn jemand den alten
// kennt, der ihn nicht kennen soll.
ipcMain.handle("fern:neuer-code", () => {
  settings.fern = { enabled: true, code: codeErzeugen() };
  saveSettings();
  syncFern();
  meldeEinstellungen();
  return fernbedienung.status();
});

// Was ELFIX sich an Fassungen gemerkt hat, und der Weg zurueck: gelernt wird
// aus dem eigenen Verhalten, und was daraus wurde, muss man sehen und loeschen
// koennen.
ipcMain.handle("fassungen:stand", () => {
  const eintraege = loadFassungen();
  const schluessel = Object.keys(eintraege);
  const namen = new Map();
  for (const eintrag of schluessel) {
    const name = fassung.lesen(eintraege, eintrag)?.name || "";
    if (name) namen.set(name, (namen.get(name) || 0) + 1);
  }
  return {
    serien: schluessel.length,
    // Haeufigste zuerst - das ist die Fassung, in der jemand schaut.
    fassungen: [...namen.entries()]
      .sort((links, rechts) => rechts[1] - links[1])
      .slice(0, 4)
      .map(([name, anzahl]) => ({ name, anzahl }))
  };
});

ipcMain.handle("fassungen:vergessen", () => {
  const anzahl = Object.keys(loadFassungen()).length;
  fassungSpeicher = {};
  fassungSchmutzig = true;
  saveFassungen();
  console.log(`[ELFIX FASSUNG] ${anzahl} Serien vergessen`);
  return { vergessen: anzahl };
});

ipcMain.handle("watchparty:status", () => watchparty.status());

ipcMain.handle("spieler:queue-weiter", async (ereignis, id) => {
  if (!vomSpieler(ereignis) || spielerLauf?.id !== id || stopNachFolge.get(spielerLauf.providerId) === spielerLauf.url) return { ok: false };
  const runde = spielerRunde();
  if (!runde) return { ok: false };
  const state = raumQueueStatus(runde.raum, "normal");
  if (!state.connected || !state.supported || !state.selectedId) return { ok: Boolean(state.pending) };
  if (!watchparty.queueAdvance?.(state.selectedId, runde.key, runde.raum)) return { ok: false };
  await raumQueueQuittung(runde.raum);
  const danach = raumQueueStatus(runde.raum, "normal");
  return { ok: Boolean(danach.pending) || queueLetzterStart.get(runde.raum + "|normal")?.itemId === state.selectedId };
});

ipcMain.handle("watchparty:queue", (_event, room, mode) => raumQueueStatus(room, mode));
ipcMain.handle("watchparty:queue-command", (_event, room, mode, command, payload) => raumQueueBefehl(room, mode, command, payload));

function raumQueueStatus(room, mode) {
  const code = String(room || "");
  const art = mode === "youtube" ? "youtube" : "normal";
  if (!watchparty.codes.includes(code)) return { room: code, mode: art, connected: false, supported: false, items: [] };
  const connected = Boolean(watchparty.status().rooms.find(r => r.room === code)?.connected);
  const state = art === "normal" ? watchparty.queueStatus?.(code)
    : youtubeParty.raum === code ? youtubeParty.queueStatus?.() : null;
  const spin = state?.spin ? { ...state.spin, startLokal: raumQueueOertlich(code, state.spin.startAt) } : null;
  return { ...state, spin, room: code, mode: art, connected, supported: queueBestaetigt.has(code + "|" + art) && (art !== "youtube" || (youtubeParty.raum === code && youtubeParty.beigetreten)) };
}

/**
 * Einen Zeitpunkt der Serveruhr in die eigene umrechnen.
 *
 * Dieselbe Rechnung wie beim gemeinsamen Start einer Folge: der Versatz ist
 * aus Ping und Pong bekannt. Ohne ihn faengt jedes Geraet dann an, wenn seine
 * eigene Uhr zufaellig steht - und die Scheiben liefen auseinander.
 */
function raumQueueOertlich(room, serverZeit) {
  const zeit = Number(serverZeit) || 0;
  if (!zeit) return 0;
  const jetzt = watchparty.serverJetzt(room);
  return jetzt == null ? Date.now() : Date.now() + (zeit - jetzt);
}

function raumQueueFehler(reason) {
  return ({
    "selection-changed": "Die Abstimmung hat sich geändert. Bitte den gewählten Vorschlag erneut starten.",
    "not-owner": "Du kannst nur deine eigenen Vorschläge entfernen.",
    "not-joined-source": "Tritt zuerst der laufenden Runde bei.",
    "not-found": "Dieser Vorschlag wurde bereits entfernt.",
    "queue-full": "Die Warteschlange ist voll.",
    "invalid-item": "Dieser Titel kann nicht vorgeschlagen werden.",
    "identity-required": "Dein Gerät ist noch nicht mit dem Raum verbunden.",
    "already-starting": "Ein gemeinsamer Start wird bereits vorbereitet.",
    "already-pending": "Dieser Vorschlag wird bereits vorbereitet.",
    "start-failed": "Ein Gerät konnte den Titel nicht laden. Die Runde bleibt pausiert und der Vorschlag bleibt erhalten.",
    "all-failed": "Der Titel konnte nicht auf allen Geräten geladen werden. Er bleibt in der Warteschlange.",
    "lease-expired": "Die Vorbereitung hat zu lange gedauert. Der Vorschlag bleibt erhalten."
  })[reason] || "";
}
function raumQueueNachricht(nachricht, mode) {
  const room = String(nachricht.room || "");
  if (nachricht.type?.endsWith(":state")) {
    queueBestaetigt.add(room + "|" + mode);
    if (nachricht.reason === "started") {
      for (const [key, pending] of queueVorbereitungen) if (pending.room === room && pending.mode === mode) queueVorbereitungen.delete(key);
    }
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("watchparty:queue-state", raumQueueStatus(room, mode));
    spielerQueueAktualisieren();
    const error = raumQueueFehler(nachricht.reason);
    if (error && ["all-failed", "lease-expired"].includes(nachricht.reason)) sendToast(error);
  } else if (nachricht.type?.endsWith(":cancel")) {
    raumQueueAbbrechen(nachricht, mode).catch(() => {});
  } else if (nachricht.type?.endsWith(":start")) {
    raumQueueStarten(nachricht, mode).catch(() => sendToast("Der Vorschlag konnte nicht gestartet werden."));
  }
}
function spielerQueueAktiv() {
  const runde = spielerRunde();
  if (!runde) return false;
  const state = raumQueueStatus(runde.raum, "normal");
  return Boolean(state.connected && state.supported && (state.selectedId || state.pending));
}
function spielerQueueAktualisieren() {
  if (spielerView && !spielerView.webContents.isDestroyed()) spielerView.webContents.send("spieler:queue", spielerQueueAktiv());
}
function queueStartBestaetigen(room, mode, id, ok) {
  if (mode === "youtube") return youtubeParty.queueStarted?.(id, ok);
  return watchparty.queueStarted?.(id, ok, room);
}
async function raumQueueStarten(nachricht, mode) {
  const room = String(nachricht.room || "");
  const id = String(nachricht.startId || "");
  const token = room + "|" + mode + "|" + id;
  if (!id || !watchparty.codes.includes(room)) return;
  if (queueStarts.has(token)) {
    const ok = await queueStarts.get(token);
    queueStartBestaetigen(room, mode, id, ok); return;
  }
  const runde = spielerRunde();
  const wunsch = queueManuell.get(room + "|" + mode);
  const manuell = Boolean(wunsch && wunsch.bis > Date.now() && wunsch.itemId === nachricht.item?.id
    && wunsch.fromKey === String(nachricht.fromKey || ""));
  const passt = mode === "youtube" ? youtubeParty.raum === room && youtubeParty.beigetreten
    && (!nachricht.fromVideoId || youtubeParty.stand?.videoId === nachricht.fromVideoId)
    : runde?.raum === room && runde.key === nachricht.fromKey;
  if (!passt && !manuell) { queueStartBestaetigen(room, mode, id, false); return; }
  queueManuell.delete(room + "|" + mode);
  queueLetzterStart.set(room + "|" + mode, { startId: id, itemId: nachricht.item?.id });
  const vorbereitung = { token, room, mode, startId: id, itemId: nachricht.item?.id, cancelled: false,
    previousLauf: spielerLauf ? { ...spielerLauf } : null, previousFavoriteId: activeFavoriteId,
    previousPosition: spielerTakt.stelle, targetFavoriteId: activeFavoriteId };
  queueVorbereitungen.set(token, vorbereitung);
  const laden = (async () => {
    const item = nachricht.item;
    if (mode === "youtube") {
      if (!youtube.istYoutubeUrl(item?.url) || !youtubeVideoIdAus(item?.url)) return false;
      return youtubeQueueVorbereiten(nachricht, vorbereitung);
    }
    const provider = providerForWatchpartyUrl(item?.url, item?.providerName);
    if (!provider || youtube.istYoutubeUrl(item?.url)) return false;
    const key = nachricht.targetKey || item.key;
    const queueTarget = () => watchparty.eintraege().find(e => e.key === key && e.room === room);
    const target = queueTarget();
    if (!target?.joined) return false;
    if (spielerLauf) spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, wartenAufFolge: true });
    uebernehmeWatchpartyRaum(key, room, target);
    setWatchpartyLive(key, true, room);
    const favoritId = activeFavoriteId;
    vorbereitung.targetFavoriteId = favoritId;
    const istAktuell = () => !vorbereitung.cancelled && activeFavoriteId === favoritId && Boolean(queueTarget()?.joined)
      && watchparty.status().rooms.some(r => r.room === room && r.connected)
      && (!nachricht.expiresAt || (watchparty.serverJetzt(room) || Date.now()) < nachricht.expiresAt);
    const result = await ohneWatchpartyFolgenwechselEcho(provider, item.url,
      () => direktFolgeSpielen(provider, item.url, { startzeit: 0, rundeWarten: true, istAktuell }));
    return Boolean(result?.ok);
  })().catch(() => false);
  queueStarts.set(token, laden);
  while (queueStarts.size > 64) queueStarts.delete(queueStarts.keys().next().value);
  const ok = await laden;
  if (!vorbereitung.cancelled) queueStartBestaetigen(room, mode, id, ok);
  if (!ok && !vorbereitung.cancelled) sendToast("Dieser Vorschlag konnte hier nicht geladen werden. Die Runde erhält eine Rückmeldung.");
}

async function raumQueueAbbrechen(nachricht, mode) {
  const token = nachricht.room + "|" + mode + "|" + nachricht.startId;
  const lauf = queueVorbereitungen.get(token);
  if (!lauf || lauf.cancelled) return;
  lauf.cancelled = true;
  queueVorbereitungen.delete(token);
  queueLetzterStart.delete(nachricht.room + "|" + mode);
  if (mode === "youtube") {
    await youtubeQueueAbbrechen(lauf);
    sendToast(raumQueueFehler(nachricht.reason) || "Der gemeinsame Videostart wurde abgebrochen.");
    return;
  }
  if (activeFavoriteId !== lauf.targetFavoriteId) return;
  direktLaden.abort();
  activeFavoriteId = lauf.previousFavoriteId;
  const vorher = lauf.previousLauf;
  if (!vorher && spielerLauf) direktSpielerSchliessen("warteschlange-abgebrochen");
  if (vorher && spielerLauf?.url !== vorher.url) {
    const provider = enabledProviders().find(p => p.id === vorher.providerId);
    if (provider) await direktSpielerOeffnen(provider, vorher.url, vorher, { startzeit: lauf.previousPosition, rundeWarten: true });
  }
  spielerBefehl({ tun: "stelle", stelle: lauf.previousPosition, laufen: false, springen: false });
  sendActiveState();
  sendToast(raumQueueFehler(nachricht.reason) || "Der gemeinsame Start wurde abgebrochen. Die Runde bleibt pausiert.");
}

async function youtubeQueueVorbereiten(nachricht, lauf) {
  const vorgaenger = youtubeQueueVorbereitung;
  if (vorgaenger?.transition) await vorgaenger.transition.catch(() => {});
  if (lauf.cancelled) return false;
  const ziel = youtubeAnsicht();
  if (!ziel || !youtubeParty.beigetreten || youtubeParty.raum !== nachricht.room) return false;
  const videoId = youtubeVideoIdAus(nachricht.item.url);
  const vorher = { ...youtubeParty.stand, playing: false };
  const previousMuted = ziel.view.webContents.isAudioMuted();
  youtubeQueueVorbereitung = {
    startId: nachricht.startId, videoId, previous: vorher, previousMuted,
    view: ziel.view, lauf, transition: null
  };
  const vorbereiten = youtubeQueueVorbereitung;
  const aktuell = () => youtubeQueueVorbereitung === vorbereiten && !lauf.cancelled
    && youtubeParty.raum === nachricht.room && youtubeParty.beigetreten;
  stopAutoplayRequest(ziel.provider.id);
  ziel.view.webContents.setAudioMuted(true);
  youtubeErwartet = { videoId, bis: Date.now() + 60000 };
  await navigateProvider(ziel.provider, nachricht.item.url);
  const frist = Date.now() + 45000;
  while (aktuell() && Date.now() < frist && isLiveView(ziel.view)) {
    const bereit = await ziel.view.webContents.executeJavaScript(youtubeQueue.vorbereitenScript(videoId, nachricht.startId), true).catch(() => "loading");
    if (bereit === "ready") return true;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  return false;
}
async function youtubeQueueAbbrechen(lauf) {
  const vorbereiten = youtubeQueueVorbereitung;
  if (!vorbereiten || vorbereiten.startId !== lauf.startId) return;
  let transitionBeenden;
  vorbereiten.transition = new Promise(resolve => { transitionBeenden = resolve; });
  try {
    const ziel = youtubeAnsicht();
    const view = vorbereiten.view || ziel?.view;
    if (isLiveView(view)) {
      await view.webContents.executeJavaScript(youtubeQueue.freigebenScript(lauf.startId), true).catch(() => {});
    }
    if (youtubeQueueVorbereitung !== vorbereiten) return;
    const vorher = vorbereiten.previous;
    if (ziel && vorher?.videoId && youtubeParty.raum === lauf.room
      && youtubeParty.beigetreten && youtubeParty.verbunden) {
      youtubeErwartet = { videoId: vorher.videoId, bis: Date.now() + 20000 };
      await navigateProvider(ziel.provider, vorher.url || ('https://www.youtube.com/watch?v=' + vorher.videoId));
      if (youtubeQueueVorbereitung !== vorbereiten) return;
      await executeJavaScriptInMediaFrames(ziel.view,
        youtubeSync.anwendenScript(vorher, { aktion: "pause", versatz: vorher.versatz })).catch(() => []);
    } else youtubeErwartet = null;
  } finally {
    if (youtubeQueueVorbereitung === vorbereiten) {
      if (isLiveView(vorbereiten.view)) vorbereiten.view.webContents.setAudioMuted(vorbereiten.previousMuted);
      youtubeQueueVorbereitung = null;
    }
    transitionBeenden();
  }
}

function raumQueueQuittung(room) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(false), 5000);
    timer.unref?.();
    if (!watchparty.barriere(room, () => { clearTimeout(timer); resolve(true); })) {
      clearTimeout(timer); resolve(false);
    }
  });
}
async function raumQueueBefehl(room, mode, command, payload = {}) {
  const code = String(room || "");
  if (!["normal", "youtube"].includes(mode) || !watchparty.codes.includes(code)) return { ok: false, error: "Raum nicht eingerichtet." };
  if (!["propose", "vote", "remove", "advance", "spin"].includes(command)) return { ok: false, error: "Unbekannte Aktion." };
  const state = raumQueueStatus(code, mode);
  if (!state.connected || !state.supported) return { ok: false, error: "Keine bestätigte Warteschlange. Verbindung und Relay-Version prüfen." };
  let daten = { ...payload };
  if (command === "propose") {
    if (mode === "normal") {
      /*
       * Ein Vorschlag kommt aus der Watchlist - oder aus der Suche.
       *
       * Bisher ging nur das Erste: die Runde konnte ausschliesslich
       * vorschlagen, was ohnehin schon in den Favoriten stand. Gewuenscht war
       * "ne Suche von allen Serien und Filmen", und ein Treffer bringt alles
       * mit, was hier gebraucht wird - Adresse, Titel, Anbieter. Der Rest ist
       * fuer beide derselbe Weg: Anbieter bestimmen, erste spielbare Folge
       * ermitteln, Eintrag bauen.
       *
       * Der Schluessel entsteht aus Titel und Adresse und nicht aus einer
       * Favoriten-Kennung - ein Treffer hat keine, und braucht auch keine.
       */
      const ausListe = favorites.find(f => f.id === String(payload.favoriteId || ""));
      const gesucht = !ausListe && providerModel.isHttpUrl(String(payload.url || ""))
        ? {
          url: String(payload.url),
          title: String(payload.title || ""),
          providerName: String(payload.providerName || ""),
          thumbnail: String(payload.thumbnail || ""),
          type: String(payload.type || "")
        }
        : null;
      const item = ausListe || gesucht;
      const provider = item && providerForWatchpartyUrl(item.url, item.providerName);
      if (!item || youtube.istYoutubeUrl(item.url) || !provider) return { ok: false, error: "Titel ist nicht verfügbar." };
      let url = item.url;
      let episode = episodeIdentity(url);
      if (!episode && normalizeMediaType(item.type || inferMediaType(url)) !== "film") {
        const liste = await folgenlisteLesen(provider, url).catch(() => null);
        url = liste?.folgen?.length ? ersteFolgeAus(liste, url) : "";
        episode = episodeIdentity(url);
        if (!episode || !providerForWatchpartyUrl(url, item.providerName)) return { ok: false, error: "Die erste spielbare Folge konnte nicht ermittelt werden. Öffne eine Folge und schlage sie erneut vor." };
      }
      daten = { item: { key: watchpartyKey(item), url,
        title: cleanBaseMediaTitle(item.title, item.url) || item.title,
        thumbnail: item.thumbnail || "", providerName: item.providerName, type: item.type,
        season: episode?.season ?? item.season, episode: episode?.episode ?? item.episode } };
    } else {
      const url = String(payload.url || "");
      const videoId = youtube.istYoutubeUrl(url) && youtubeVideoIdAus(url);
      if (!videoId) return { ok: false, error: "Bitte einen Link zu einem YouTube-Video eingeben." };
      daten = { item: { videoId, key: videoId, url: "https://www.youtube.com/watch?v=" + videoId,
        title: String(payload.title || "YouTube · " + videoId).slice(0, 240) } };
    }
  }
  if (command === "advance") {
    const runde = spielerRunde();
    daten = { expectedId: String(payload.expectedId || ""), expectedRev: Number(payload.expectedRev),
      fromKey: runde?.raum === code ? runde.key : "",
      fromVideoId: mode === "youtube" && youtubeParty.raum === code ? youtubeParty.stand?.videoId || "" : "" };
  }
  const client = mode === "normal" ? watchparty : youtubeParty;
  if (mode === "youtube" && (youtubeParty.raum !== code || !youtubeParty.beigetreten)) return { ok: false, error: "Tritt zuerst der YouTube-Watchparty dieses Raums bei." };
  if (command === "advance") queueManuell.set(code + "|" + mode, { bis: Date.now() + 10000, itemId: daten.expectedId, fromKey: daten.fromKey || "" });
  const args = command === "propose" ? [daten.item]
    : command === "vote" ? [daten.id, daten.value === false ? false : (Number(daten.value) || true)]
      : command === "remove" ? [daten.id]
        : command === "spin" ? [daten.fast === true]
          : [daten.expectedId, mode === "normal" ? daten.fromKey : daten.fromVideoId];
  if (mode === "normal") args.push(code);
  const method = { propose: "queuePropose", vote: "queueVote", remove: "queueRemove",
    advance: "queueAdvance", spin: "queueSpin" }[command];
  const ok = client[method]?.(...args);
  if (!ok) { queueManuell.delete(code + "|" + mode); return { ok: false, error: "Der Raum ist nicht erreichbar." }; }
  if (!await raumQueueQuittung(code)) { queueManuell.delete(code + "|" + mode); return { ok: false, error: "Der Raum hat die Aktion nicht bestätigt." }; }
  const danach = raumQueueStatus(code, mode);
  const error = raumQueueFehler(danach.reason);
  if (error) queueManuell.delete(code + "|" + mode);
  return error ? { ok: false, error, state: danach } : { ok: true, state: danach };
}


ipcMain.handle("watchparty:items", () => watchpartyItems());

ipcMain.handle("watchparty:open", async (_event, key, room) => openWatchpartyItem(key, room));

ipcMain.handle("watchparty:rooms", () => watchpartyRaumUebersicht());
ipcMain.handle("watchparty:voice-settings", () => sprachchatOeffnen("", true));
ipcMain.handle("watchparty:voice-open", async (_event, room) => {
  const rooms = watchparty.codes;
  const chosen = typeof room === "string" && rooms.includes(room) ? room
    : rooms.length === 1 ? rooms[0] : rooms.length ? await frageWatchpartyRaum(null, rooms) : "";
  return chosen ? sprachchatOeffnen(chosen) : { ok: false, error: rooms.length ? "" : "Richte zuerst einen Watchparty-Raum ein." };
});

// Auswahl aus einer Liste von Raeumen - fuer das Live-Beitreten, wenn derselbe
// Titel in mehreren Runden steht.
ipcMain.handle("watchparty:choose-room", async (_event, rooms, punkt) => {
  const erlaubt = Array.isArray(rooms) ? rooms.map((wert) => String(wert || "")).filter(Boolean) : [];
  if (erlaubt.length < 2) return erlaubt[0] || "";
  return frageWatchpartyRaum(punkt, erlaubt);
});

// Umschalten, fuer wen das gerade Geschaute zaehlt: fuer dich allein oder fuer
// eine bestimmte Runde. Das entscheidet, wohin der Fortschritt laeuft und wer
// mitsteuern darf.
ipcMain.handle("watchparty:switch-context", (_event, punkt) => watchpartyKontextWechseln(punkt));

// Wofuer zaehlt das hier? Der Wechsel zwischen dem eigenen Stand und den
// Raeumen, in denen dieser Titel mitlaeuft.
//
// Eigene Funktion, weil zwei Wege hierher fuehren: die Kopfzeile - die einen
// Punkt mitbringt, an dem das Menue aufgehen soll - und das Tastenkuerzel, das
// keinen hat.
async function watchpartyKontextWechseln(punkt) {
  const adresse = activeView?.webContents?.getURL() || "";
  const moeglich = watchpartyRaeumeForUrl(adresse);
  if (!moeglich.length) return { switched: false };

  const aktuell = watchpartyRaumForUrl(adresse) || PRIVAT;
  const wahl = await frageWatchpartyRaum(punkt, moeglich.map((item) => item.room), {
    withPrivate: true,
    aktuell,
    titel: "Wofür zählt das hier?"
  });
  if (!wahl) return { switched: false };

  const key = moeglich[0].key;
  if (wahl === PRIVAT) {
    // Zurueck auf den eigenen Stand: die Live-Steuerung der Runde endet hier,
    // die Mitgliedschaft bleibt bestehen.
    const raum = watchpartyRaumForUrl(adresse);
    if (raum) setWatchpartyLive(key, false, raum);
    setzePrivatenKontext(key, adresse);
    pushWatchpartyLiveState();
    return { switched: true, room: "" };
  }

  // In eine Runde wechseln heisst live dabei sein - etwas dazwischen gibt es
  // nicht mehr. Also gleich den Stand des Hosts nachfragen.
  uebernehmeWatchpartyRaum(key, wahl);
  setWatchpartyLive(key, true, wahl);
  pushWatchpartyLiveState();
  watchpartyAngeklinkt.clear();
  watchparty.abgleichen(key, wahl);
  return { switched: true, room: wahl };
}

ipcMain.handle("watchparty:share-current",
  (_event, room, punkt) => watchpartyAktuellesTeilen(room, punkt));

/**
 * Was hier gerade offen ist, in eine Watchparty stellen.
 *
 * Eine eigene Funktion und kein Rumpf im IPC-Horcher: was "offen" heisst, ist
 * die ganze Entscheidung - und die laesst sich nur pruefen, wenn sie einen
 * Namen hat.
 */
async function watchpartyAktuellesTeilen(room, punkt) {
  /*
   * Was gerade offen ist - und das ist im Direktbetrieb der eigene Player.
   *
   * Gefragt wurde hier immer die Anbieteransicht. Waehrend eine Folge im
   * eigenen Player laeuft, steht die aber im Hintergrund auf der zuletzt
   * gelesenen Staffelseite, beim Hoster oder ueberhaupt nicht mehr da. Wer
   * mitten in der Folge auf ⇄ drueckte, teilte damit irgendetwas anderes oder
   * bekam "Kein Titel geöffnet". Dieselbe Ueberlegung wie in
   * sendWatchpartyWatchstate und meldeWatchpartyStandAusSpieler: laeuft der
   * eigene Player, gilt seine Folge.
   */
  const ausSpieler = Boolean(spielerLauf && providerModel.isHttpUrl(spielerLauf.url || ""));
  const provider = ausSpieler ? spielerAnbieter() : activeProvider();
  const url = ausSpieler ? spielerLauf.url : (activeView?.webContents?.getURL() || "");
  if (!provider || !providerModel.isHttpUrl(url)) {
    return { shared: false, reason: "Kein Titel geöffnet" };
  }

  // Steht der Titel schon in der eigenen Liste, hat er Bild und Fortschritt -
  // sonst wird beides aus der Seite gelesen.
  const normalized = normalizeFavoriteUrl(url);
  // Der zuletzt geoeffnete Eintrag zaehlt nur, wenn er auch zu dieser Adresse
  // gehoert: aus dem Player heraus ist die Folge massgeblich, die laeuft.
  const offener = favorites.find((item) => item.id === activeFavoriteId);
  let favorite = (offener && (!ausSpieler || normalizeFavoriteUrl(offener.url) === normalized)
    ? offener : null) || favorites.find((item) => item.normalizedUrl === normalized);

  if (!favorite) {
    // Die Ansicht liefert Titel und Bild nur, wenn sie ueberhaupt bei diesem
    // Werk steht. Tut sie es nicht, reicht die Adresse: `serienTitel` liest
    // den Serientitel notfalls aus ihr heraus.
    const passendeAnsicht = isLiveView(activeView)
      && taste.urlSchluessel(activeView.webContents.getURL()) === taste.urlSchluessel(url)
      ? activeView : null;
    const meta = passendeAnsicht
      ? await readPageMetadata(passendeAnsicht).catch(() => ({}))
      : {};
    const identity = episodeIdentity(url);
    favorite = {
      providerName: provider.name,
      title: serienTitel(meta.title || passendeAnsicht?.webContents.getTitle() || "",
        url, provider.name),
      url,
      thumbnail: meta.thumbnail || "",
      type: normalizeMediaType(meta.type || inferMediaType(url)),
      season: identity?.season || 0,
      episode: identity?.episode || 0
    };
  }
  return shareWatchpartyFavorite(favorite, room, punkt);
}

ipcMain.handle("watchparty:enter", (_event, key, room) => {
  const schluessel = String(key || "");
  const raum = String(room || "");
  if (watchpartyMitgliedschaftLokalSetzen(schluessel, raum, true)) {
    saveWatchpartyLocal();
    geraeteAbgleichSpaeter(0);
  }
  watchparty.beitreten(schluessel, raum);
  watchpartyRaumBarriereStarten(raum, true);
  return true;
});

ipcMain.handle("watchparty:leave", (_event, key, room) => {
  const schluessel = String(key || "");
  const raum = String(room || "");
  if (watchpartyMitgliedschaftLokalSetzen(schluessel, raum, false)) {
    saveWatchpartyLocal();
    geraeteAbgleichSpaeter(0);
  }
  watchparty.verlassen(schluessel, raum);
  watchpartyRaumBarriereStarten(raum, true);
  return true;
});

ipcMain.handle("watchparty:remove", (_event, key, room) => {
  const schluessel = String(key || "");
  const raum = String(room || "");
  watchparty.entfernen(schluessel, raum);
  // Und sofort aus der eigenen Merkliste. Sie ist die Vorlage fuer
  // restoreWatchparty; bliebe der Titel darin stehen, traegt ihn dieses Geraet
  // bei der naechsten Verbindung wieder nach. Auf die Antwort des Relays zu
  // warten reicht nicht - kommt sie nicht an, steht der Wunsch nirgends.
  const passt = (eintrag) => eintrag.key === schluessel && String(eintrag.room || "") === raum;
  watchpartyLokal.shared = watchpartyLokal.shared.filter((eintrag) => !passt(eintrag));
  watchpartyMitgliedschaftLokalSetzen(schluessel, raum, false);
  saveWatchpartyLocal();
  geraeteAbgleichSpaeter(0);
  watchpartyRaumBarriereStarten(raum, true);
  return true;
});

// Zwei Zustaende, mehr nicht: privat oder live in genau einer Runde. Den
// Zwischenschritt "in der Watchparty, aber Live aus" gibt es nicht mehr - er
// sah aus wie ein Fehler und niemand konnte sagen, was gerade wohin zaehlt.
ipcMain.handle("watchparty:live-toggle", (_event, key, an, room) => {
  const schluessel = String(key || "");
  const adresse = activeView?.webContents?.getURL() || "";
  const beitreten = Boolean(an);
  let raum = String(room || "") || watchpartyRaumForUrl(adresse);

  // Steht derselbe Anime in mehreren Runden und ist noch keine gewaehlt, muss
  // erst feststehen, welcher man live folgt.
  if (beitreten && !raum) {
    const moeglich = watchpartyRaeumeForUrl(adresse);
    if (moeglich.length > 1) return { needsRoom: true, rooms: moeglich.map((item) => item.room), key: schluessel };
    raum = moeglich[0]?.room || "";
  }
  if (!raum) return { live: false, room: "" };

  if (beitreten) {
    // Live beitreten heisst zugleich: ab jetzt zaehlt der Eintrag dieser Runde.
    uebernehmeWatchpartyRaum(schluessel, raum);
    setWatchpartyLive(schluessel, true, raum);
    // Sofort melden statt auf den naechsten Takt zu warten - sonst springt der
    // Knopf erst Sekunden spaeter um.
    pushWatchpartyLiveState();
    watchpartyAngeklinkt.clear();
    watchparty.abgleichen(schluessel, raum);
    return { live: watchpartyLiveAktiv(schluessel, raum), room: raum };
  }

  // Live verlassen heisst zurueck auf privat: der Stand zaehlt ab jetzt wieder
  // nur fuer dieses Geraet. Die Mitgliedschaft in der Watchparty bleibt.
  setWatchpartyLive(schluessel, false, raum);
  setzePrivatenKontext(schluessel, adresse);
  pushWatchpartyLiveState();
  return { live: false, room: "" };
});

ipcMain.handle("watchparty:resync", async (_event, key, room) => {
  const eintrag = watchpartyEintrag(key, room);
  if (!eintrag) return false;
  // Die eigene Stelle als Vorschlag mitgeben; der Server bevorzugt den Host.
  let position = 0;
  for (const [, view] of providerViews) {
    if (!isLiveView(view)) continue;
    if (!istGleicheFolge(eintrag.url, view.webContents.getURL())) continue;
    const werte = await executeJavaScriptInMediaFrames(view, "(() => { const v = Array.from(document.querySelectorAll('video')).filter((m) => Number(m.duration) > 0).sort((a, b) => b.duration - a.duration)[0]; return v ? Number(v.currentTime.toFixed(2)) : 0; })()").catch(() => []);
    position = Math.max(position, ...(werte || []).map((e) => Number(e?.value ?? e) || 0));
  }
  watchparty.gleichziehen(eintrag.key, position, eintrag.room);
  return true;
});

ipcMain.handle("watchparty:choose-member", async (_event, kandidaten, punkt) => (
  frageWatchpartyMitglied(kandidaten, punkt)
));

ipcMain.handle("watchparty:handover", (_event, key, memberId, room) => {
  watchparty.hostUebergeben(String(key || ""), String(memberId || ""), String(room || ""));
  return true;
});

ipcMain.handle("watchparty:kick", (_event, key, memberId, room) => {
  watchparty.rauswerfen(String(key || ""), String(memberId || ""), String(room || ""));
  return true;
});

// --- YouTube-Watchparty ------------------------------------------------------
// Ein eigener Modus, also auch eigene Kanaele. Nichts hiervon geht durch die
// Steuerung der Watchparty fuer Serien.

ipcMain.handle("youtubeparty:status", () => youtubePartyStatus());

// Die YouTube-Runde ein- oder ausschalten. Leerer Raumcode heisst aus.
//
// Die Einstellungen kommen mit zurueck: die Oberflaeche baut beim naechsten
// Speichern den ganzen Watchparty-Block neu auf und wuerde den Raum sonst
// wieder herausschreiben, weil sie ihn noch nicht kennt.
ipcMain.handle("youtubeparty:set-room", (_event, room) => {
  const code = String(room || "").trim().normalize("NFC").slice(0, 64);
  if (code && !watchparty.codes.includes(code)) {
    return { ok: false, reason: "Diesen Raum gibt es nicht", status: youtubePartyStatus(), settings: publicSettings(settings) };
  }
  settings.watchparty = { ...(settings.watchparty || {}), youtubeRoom: code };
  saveSettings();
  youtubePartySync();
  return { ok: true, status: youtubePartyStatus(), settings: publicSettings(settings) };
});

// Umschalten, fuer wen YouTube gerade zaehlt: privat oder eine bestimmte Runde.
// Auf der YouTube-Seite ist die Anzeige oben der einzige Schalter. Der ⇄ Knopf
// der Serien-Watchparty ist dort weg, denn er stellt einen Titel in einen Raum
// - und eine YouTube-Runde ist kein Titel, sondern die ganze Sitzung.
ipcMain.handle("youtubeparty:switch-context", async (_event, punkt) => {
  if (!watchparty.aktiv || !watchparty.codes.length) return { switched: false, status: youtubePartyStatus() };

  const bisher = String(settings.watchparty?.youtubeRoom || "");
  const wahl = await frageWatchpartyRaum(punkt, watchparty.codes, {
    withPrivate: true,
    aktuell: bisher || PRIVAT,
    titel: "YouTube gemeinsam schauen?"
  });
  // Leer heisst abgebrochen; dieselbe Wahl noch einmal ist keine Aenderung und
  // soll die Runde nicht neu aufbauen.
  if (!wahl) return { switched: false, status: youtubePartyStatus() };
  const code = wahl === PRIVAT ? "" : wahl;
  if (code === bisher) return { switched: false, status: youtubePartyStatus() };

  settings.watchparty = { ...(settings.watchparty || {}), youtubeRoom: code };
  saveSettings();
  youtubePartySync();
  return { switched: true, room: code, status: youtubePartyStatus(), settings: publicSettings(settings) };
});

// Von Hand nachfragen, was gilt, und sich daran anschliessen. Derselbe Weg wie
// nach einem Verbindungsabriss - alte eigene Ereignisse werden dabei nie
// nachgereicht.
ipcMain.handle("youtubeparty:resync", async () => {
  youtubeParty.anfordern();
  youtubeStoebernBeenden();
  await youtubeAnschluss("handbetrieb").catch(() => {});
  return youtubePartyStatus();
});

// Zum Video der Runde springen - ausdruecklich gewollt, deshalb hier auch dann,
// wenn gerade ein anderer Anbieter vorn ist.
ipcMain.handle("youtubeparty:open", async () => {
  youtubeStoebernBeenden();
  const zustand = youtubeParty.stand;
  const provider = enabledProviders().find((eintrag) => youtube.istYoutubeUrl(eintrag.startUrl));
  if (!zustand?.videoId || !provider) return activeState();
  const sekunde = Math.max(0, Math.floor(
    youtubeSync.zielPosition(zustand, Date.now() + (zustand.versatz || 0))
  ));
  youtubeErwartet = { videoId: zustand.videoId, bis: Date.now() + YOUTUBE_ERWARTET_MS };
  await navigateProvider(provider, youtube.fortsetzenUrl(
    zustand.url || `https://www.youtube.com/watch?v=${zustand.videoId}`,
    sekunde
  ));
  scheduleProviderAutoplay(provider, activeView, { fullscreen: false });
  youtubeNachziehenPlanen();
  return activeState();
});

ipcMain.handle("settings:save", (_event, nextSettings) => einstellungenAnwenden(nextSettings));

/**
 * Neue Einstellungen uebernehmen und alles nachziehen, was daran haengt.
 * Dieselbe Stelle fuer die Seitenleiste und den Sprachassistenten ("schalt
 * das Ueberspringen von Fillern ein") - zwei Wege wuerden auseinanderlaufen.
 */
function einstellungenAnwenden(nextSettings) {
  const alteKi = JSON.stringify(settings.assistent || {});
  const alteRaeume = Array.isArray(settings.watchparty?.rooms) ? settings.watchparty.rooms : [];
  const altesWeckwort = settings.sprachsuche?.weckwort === true;
  const alteSprachsucheSprache = sprachsucheSprache();
  const altesUpscaling = `${settings.playback?.videoUpscaling}:${settings.playback?.videoUpscalingMethod}:${settings.playback?.videoUpscalingResolution}:${settings.playback?.rtxVideoLicense}:${settings.playback?.rtxVideoQuality}`;
  const alterFillerWeg = settings.playback?.fillerUeberspringen === true;
  settings = normalizeSettings({ ...nextSettings, watchparty: {
    ...nextSettings?.watchparty,
    deviceId: settings.watchparty?.deviceId,
    deviceSecret: settings.watchparty?.deviceSecret
  } });
  const neueRaeume = Array.isArray(settings.watchparty?.rooms) ? settings.watchparty.rooms : [];
  if (watchpartyRaeumeLokalSetzen(alteRaeume, neueRaeume)) saveWatchpartyLocal();
  saveSettings();
  // AnimeJaNai im eigenen Player braucht den Hochrechner - an- oder abschalten.
  const upscalingGeaendert = altesUpscaling !== `${settings.playback?.videoUpscaling}:${settings.playback?.videoUpscalingMethod}:${settings.playback?.videoUpscalingResolution}:${settings.playback?.rtxVideoLicense}:${settings.playback?.rtxVideoQuality}`;
  if (upscalingGeaendert) {
    spielerUpscalingPlanSetzen();
    syncHochrechner({ laden: true });
  }
  // Wer den Schalter mitten im Video umlegt, soll nicht bis zum naechsten
  // warten muessen - weder auf das Ende noch auf den Anfang des Ueberspringens.
  if (activeView) {
    installSponsorblock(activeView, activeView.webContents.getURL()).catch(() => {});
    installYoutubeDislikes(activeView, activeView.webContents.getURL()).catch(() => {});
  }
  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:skip-einstellung", settings.playback?.skipSegments !== false);
    spielerView.webContents.send("spieler:ton", settings.ton || tonNormalisieren({}));
    if (upscalingGeaendert) spielerRtxStop();
    if (spielerHochrechner && !desktopAnimeJaNai()) spielerHochrechnerRuhen();
    if (upscalingGeaendert) {
      spielerView.webContents.send("spieler:upscaling", spielerUpscalingAktiv(), spielerUpscalingVerfahren(),
        settings.playback?.videoUpscalingResolution, settings.playback?.videoUpscalingMethod || "auto");
    }
    // Die naechste Folge steht schon fest - mit dem Filler-Schalter aendert
    // sie sich, und zwar fuer genau die Folge, die gerade laeuft.
    const provider = spielerAnbieter();
    if (alterFillerWeg !== (settings.playback?.fillerUeberspringen === true) && provider && spielerLauf
      && !spielerLauf.laden && !spielerLauf.auswahl) {
      spielerNaechsteNachtragen(provider, spielerLauf.url).catch(() => {});
    }
  }
  videoUpscalingStandSenden();
  sprachsucheWeckwortAnwenden(altesWeckwort, alteSprachsucheSprache);
  if (alteKi !== JSON.stringify(settings.assistent || {})) assistentEinstellungenGeaendert(JSON.parse(alteKi));
  syncWatchparty();
  spielerSpoilerAktualisieren();
  syncGeraete();
  syncHochrechner();
  syncFern();
  return publicSettings(settings);
}

// Die Vorschau in den Einstellungen aendert fortlaufend nur ihr Aussehen.
// Sie darf dabei keine Verbindungsdaten aus einem aelteren Renderer-Schnappschuss
// zurueckschreiben oder die drei Dienste bei jedem Reglerzug neu verbinden.
ipcMain.handle("settings:appearance-save", (_event, appearance) => {
  settings = normalizeSettings({ ...settings, appearance });
  saveSettings();
  return publicSettings(settings);
});

// --- Meine Geraete: die Aufrufe aus der Oberflaeche --------------------------

ipcMain.handle("geraete:status", () => geraete.status());

// Einen neuen Schluessel erzeugen. Er wird sofort gespeichert und der Abgleich
// eingeschaltet: ein Schluessel, den man erst noch bestaetigen muss, ist auf
// dem zweiten Geraet schon abgetippt und hier noch nicht in Kraft.
ipcMain.handle("geraete:schluessel-erzeugen", () => {
  const schluessel = geraeteSchluessel.erzeugen();
  settings.geraete = { enabled: true, key: schluessel };
  saveSettings();
  syncGeraete();
  syncHochrechner();
  meldeEinstellungen();
  return { key: geraeteSchluessel.anzeigen(schluessel), status: geraete.status() };
});

// Einen abgetippten Schluessel uebernehmen.
ipcMain.handle("geraete:schluessel-setzen", (_event, wert) => {
  const schluessel = geraeteSchluessel.normalisieren(wert);
  if (!schluessel) {
    return { ok: false, reason: "Das ist kein ELFIX-Schlüssel", status: geraete.status() };
  }
  settings.geraete = { enabled: true, key: schluessel };
  saveSettings();
  syncGeraete();
  syncHochrechner();
  meldeEinstellungen();
  return { ok: true, key: geraeteSchluessel.anzeigen(schluessel), status: geraete.status() };
});

// Dieses Geraet herausloesen. Der Schluessel geht hier weg, die Eintraege
// bleiben - was geschaut wurde, wurde geschaut. Beim Relay bleibt der Raum
// stehen, bis ihn ein halbes Jahr niemand mehr benutzt; die anderen Geraete
// laufen also unveraendert weiter.
ipcMain.handle("geraete:trennen", () => {
  settings.geraete = { enabled: false, key: "" };
  saveSettings();
  syncGeraete();
  syncHochrechner();
  meldeEinstellungen();
  return geraete.status();
});

// Von Hand anstossen - fuer den Knopf in den Einstellungen. Ohne ihn muesste
// man raten, ob gerade etwas passiert.
//
// Der Knopf holt dabei den ganzen Raum noch einmal, nicht nur das Neue. Er ist
// der Weg zurueck fuer den einen Fall, den der laufende Abgleich nicht von
// selbst heilt: ein Eintrag, der hier nicht angelegt werden konnte, weil der
// Anbieter dazu fehlte. Ist er inzwischen da, kommt der Titel damit nach.
ipcMain.handle("geraete:jetzt-abgleichen", () => {
  geraete.vollAbgleichen();
  geraete.abgleichen(geraeteStaende(), geraeteZurueckgehalten());
  geraete.anhaengen(geraeteSitzungen());
  geraete.watchpartySetzen(geraeteWatchparty());
  return geraete.status();
});

ipcMain.handle("adblock:update-filters", async () => {
  try {
    const result = await updateFilterLists();
    return { ok: true, ...result, settings: publicSettings(settings), filterLists: ADGUARD_FILTER_LISTS };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle("adblock:blocked", () => blockedRequests.slice(-120).reverse());
ipcMain.handle("media:diagnostics", () => mediaDiagnostics.slice(-120).reverse());

ipcMain.handle("data:clear-cache", async () => {
  await clearBrowserDataPreservingLogin();
  return true;
});

ipcMain.handle("data:open-folder", () => {
  shell.openPath(DATA_DIR);
  return true;
});

// --- Fehlerbericht und Raumverlauf -------------------------------------------
//
// Ein Bericht zum Herumschicken: was hier lief (Protokoll, Media-Diagnose), wie
// die Watchparty verbunden ist und - fuer jeden Titel, den dieses Konto
// eingestellt hat - was das Relay ueber die Runde weiss. Geschwaerzt wird am
// Ende noch einmal ueber alles (protokoll.schwaerzen): Schluessel, Tokens und
// Nachweise kommen nie hinein.

function verlaufZeile(eintrag) {
  const { at, art, ...rest } = eintrag || {};
  const zeit = Number.isFinite(at) ? new Date(at).toLocaleTimeString("de-DE") : "--:--:--";
  const angaben = Object.entries(rest)
    .filter(([, wert]) => wert !== undefined && wert !== null && wert !== "" && !(Array.isArray(wert) && !wert.length))
    .map(([name, wert]) => `${name}=${Array.isArray(wert) ? wert.join("/") : wert}`)
    .join(" ");
  return `${zeit}  ${String(art || "?").padEnd(18)} ${angaben}`;
}

async function raumVerlaeufeLesen() {
  const eigene = watchpartyShared.filter((eintrag) => eintrag.mine && eintrag.joined);
  const antworten = await Promise.all(eigene.map(async (eintrag) => ({
    eintrag,
    antwort: await watchparty.verlaufAnfordern(eintrag.key, eintrag.room).catch(() => ({ ok: false, fehler: "fehler" }))
  })));
  return antworten;
}

async function fehlerberichtErstellen() {
  const os = require("os");
  const zeilen = [];
  const abschnitt = (titel) => zeilen.push("", `=== ${titel} ${"=".repeat(Math.max(3, 70 - titel.length))}`);
  zeilen.push(`ELFIX-Fehlerbericht vom ${new Date().toLocaleString("de-DE")}`);
  zeilen.push(`ELFIX ${app.getVersion()} · Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`
    + ` · Node ${process.versions.node}`);
  zeilen.push(`${os.type()} ${os.release()} ${os.arch()} · RAM ${(os.totalmem() / 2 ** 30).toFixed(1)} GB,`
    + ` frei ${(os.freemem() / 2 ** 30).toFixed(1)} GB · App laeuft seit ${Math.round(process.uptime() / 60)} min`);

  abschnitt("Anbieter");
  for (const provider of providers) {
    zeilen.push(`${provider.enabled === false ? "aus" : "an "}  ${provider.name}  ${providerModel.hostFromUrl(provider.startUrl)}`
      + `  Suche: ${provider.searchUrl}`);
  }

  abschnitt("Watchparty");
  const status = watchparty.status();
  zeilen.push(`eingeschaltet: ${Boolean(status.enabled)} · Relay: ${providerModel.hostFromUrl(watchpartySettings().serverUrl || "") || "-"}`);
  for (const raum of status.rooms || []) {
    zeilen.push(`Raum ${raum.room}: ${raum.connected ? "verbunden" : "getrennt"}${raum.error ? ` · ${raum.error}` : ""}`);
  }
  for (const eintrag of watchpartyShared.filter((item) => item.joined)) {
    zeilen.push(`  ${eintrag.room} · ${eintrag.title} · s${eintrag.season || 0}e${eintrag.episode || 0}`
      + ` · ${eintrag.members?.length || 0} Mitglieder · Host ${eintrag.hostName || "-"}${eintrag.mine ? " · eingestellt von mir" : ""}`);
  }

  abschnitt("Raumverlauf (Relay)");
  const verlaeufe = await raumVerlaeufeLesen();
  if (!verlaeufe.length) zeilen.push("Kein eigener Titel in einer verbundenen Runde.");
  for (const { eintrag, antwort } of verlaeufe) {
    zeilen.push(`--- ${eintrag.room} · ${eintrag.title}`);
    if (!antwort.ok) {
      zeilen.push(antwort.fehler === "keine-antwort"
        ? "  Das Relay antwortet nicht auf die Frage - vermutlich eine aeltere Fassung ohne Verlauf."
        : `  nicht abrufbar: ${antwort.fehler}`);
      continue;
    }
    if (!antwort.eintraege.length) zeilen.push("  (noch nichts - der Verlauf beginnt mit dem letzten Neustart des Relays)");
    for (const zeile of antwort.eintraege) zeilen.push(`  ${verlaufZeile(zeile)}`);
  }

  abschnitt("Media-Diagnose (neueste zuletzt)");
  for (const row of mediaDiagnostics) {
    zeilen.push(`${row.time}  ${row.provider}  ${row.status}  ${row.message}  ${row.title}  ${row.url}`
      + `  ${row.currentTime}/${row.duration}s  gespielt ${row.watchedSeconds}s`);
  }

  abschnitt("Protokoll");
  zeilen.push(appProtokoll.lesen());
  return protokoll.schwaerzen(zeilen.join("\n"));
}

ipcMain.handle("diagnose:fehlerbericht", async () => {
  const stempel = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const ziel = await dialog.showSaveDialog(mainWindow, {
    title: "Fehlerbericht speichern",
    defaultPath: path.join(app.getPath("documents"), `ELFIX-Fehlerbericht-${stempel}.txt`),
    filters: [{ name: "Text", extensions: ["txt"] }]
  });
  if (ziel.canceled || !ziel.filePath) return { ok: false, abgebrochen: true };
  try {
    const text = await fehlerberichtErstellen();
    await fs.promises.writeFile(ziel.filePath, text, "utf8");
    shell.showItemInFolder(ziel.filePath);
    return { ok: true, pfad: ziel.filePath, bytes: Buffer.byteLength(text, "utf8") };
  } catch (fehler) {
    console.error("[ELFIX DIAGNOSE] Fehlerbericht ging nicht:", fehler);
    return { ok: false, fehler: String(fehler?.message || fehler) };
  }
});

ipcMain.handle("watchparty:verlauf", async (_event, key, room) => {
  const antwort = await watchparty.verlaufAnfordern(String(key || ""), String(room || ""))
    .catch(() => ({ ok: false, fehler: "fehler" }));
  if (!antwort.ok) return antwort;
  return { ok: true, title: antwort.title, zeilen: antwort.eintraege.map(verlaufZeile) };
});

// "Hilfe & Support" fuehrt zu den Issues des Projekts - und zwar im richtigen
// Browser, nicht in einer Ansicht von ELFIX. Wer ein Problem meldet, braucht
// sein GitHub-Konto, seine Anmeldung und seine Erweiterungen; nichts davon
// liegt hier.
//
// Der Renderer gibt bewusst keine Adresse mit. Waere das hier ein allgemeines
// "oeffne diese URL", muesste jede kuenftige Stelle im Renderer als moegliche
// Quelle einer fremden Adresse gelten. So gibt es genau ein Ziel, und es steht
// in dieser Datei.
ipcMain.handle("help:open-issues", async () => {
  try {
    await shell.openExternal(REPOSITORY_URL + "/issues");
    return { ok: true };
  } catch (error) {
    // Kein Standardbrowser, kein Recht, kein Fenster - der Renderer soll das
    // sagen koennen, ohne dass hier etwas abbricht.
    console.warn("[hilfe] Issues konnten nicht geoeffnet werden:", error?.message || error);
    return { ok: false };
  }
});

// Die Statusseite des eigenen Relays - dieselbe Regel wie oben: der Renderer
// gibt keine Adresse mit. Sie kommt aus den Einstellungen und wird hier
// gebildet, und mehr als der feste Pfad /status kommt nicht dazu.
//
// Warum ueberhaupt aus der App heraus: das Relay laeuft auf einer Maschine, an
// die niemand mehr denkt, und wer wissen will, ob es noch laeuft, hat bisher
// nur die Zeile "Nicht verbunden" hier drin gehabt - die sagt, dass es hakt,
// aber nicht, woran. Die Seite drueben sagt es.
ipcMain.handle("watchparty:statusseite", async () => {
  const adresse = webAdresse(settings.watchparty?.serverUrl || "");
  if (!adresse) return { ok: false, grund: "keine-adresse" };
  try {
    await shell.openExternal(`${adresse}/status`);
    return { ok: true, adresse: `${adresse}/status` };
  } catch (error) {
    console.warn("[watchparty] Statusseite konnte nicht geoeffnet werden:", error?.message || error);
    return { ok: false, grund: "kein-browser" };
  }
});

// --- Sicherung ---------------------------------------------------------------
//
// Was hineingehoert und was nicht, entscheidet sicherung.js - dort steht auch,
// warum die Geraetekennung draussen bleibt. Hier bleiben Dateien und Dialoge.
function sicherungBauen(anlass = "hand") {
  return sicherung.bauen({
    settings: publicSettings(settings),
    favorites,
    providers,
    watchparty: watchpartyLokal,
    // Die Sitzungen sind gemessene Zeit und kommen nie wieder. Sie haben bis
    // Fassung 2 gefehlt - siehe sicherung.js.
    sitzungen: loadSitzungen(),
    fassungen: leseJson(FASSUNGEN_FILE, null),
    programm: app.getVersion(),
    anlass
  });
}

// Eine Datei lesen, ohne dass ein Fehler etwas kostet.
//
// Fehlt sie oder ist sie unlesbar, gehoert dieser Teil eben nicht in die
// Sicherung - eine halbe Sicherung ist besser als keine.
function leseJson(pfad, vorgabe) {
  try {
    if (!fs.existsSync(pfad)) return vorgabe;
    return JSON.parse(fs.readFileSync(pfad, "utf8"));
  } catch {
    return vorgabe;
  }
}

// --- Sicherungen, die die App selbst anlegt ----------------------------------
//
// Vor einem Update und vor dem Einlesen einer fremden Sicherung. Beides sind
// Augenblicke, in denen ein Bestand verlorengehen kann, ohne dass jemand es
// wollte - und beide kommen ohne Nachfrage, weil eine Rueckfrage vor einer
// Sicherheitskopie nur im Weg steht.
const SICHERUNGEN_DIR = path.join(DATA_DIR, "sicherungen");

// --- Nutzerdaten sicher lesen und schreiben (src/ablage.js) ------------------
//
// Bis 2.0.83 wurden diese Dateien direkt ueberschrieben, und eine kaputte
// favorites.json wurde beim Start still zur leeren Liste - das naechste
// Speichern loeschte damit die ganze Mediathek. Jetzt: sicher schreiben,
// kaputte Dateien zur Seite legen, aus der neuesten Sicherung holen.

// Was beim Start geschehen ist und angezeigt werden muss, sobald das Fenster steht.
const ablageHinweise = [];
// Dateien, die beim Start da, aber gesperrt waren. Sie werden in dieser
// Sitzung nicht geschrieben: der Inhalt im Speicher ist dann nur der Ersatz,
// und ihn ueber eine vermutlich gesunde Datei zu legen, waere der Verlust.
const ablageGesperrt = new Set();

function nutzerdatenLesen(datei, teil, ersatz, form = (wert) => wert) {
  const ergebnis = ablage.ladenMitRueckfall(datei, {
    sicherungen: teil ? SICHERUNGEN_DIR : null,
    teil,
    pruefen: sicherung.pruefen,
    brauchbar: (wert) => (Array.isArray(wert) ? wert.length > 0 : Boolean(wert && typeof wert === "object"))
  });
  const name = path.basename(datei);
  if (ergebnis.zustand === "ok") return ergebnis.daten;
  if (ergebnis.zustand === "fehlt") return ersatz;
  if (ergebnis.zustand === "wiederhergestellt") {
    const datum = ergebnis.erstellt ? new Date(ergebnis.erstellt).toLocaleString("de-DE") : path.basename(ergebnis.sicherung);
    console.warn(`[ELFIX ABLAGE] ${name} war beschaedigt - aus ${path.basename(ergebnis.sicherung)} wiederhergestellt, `
      + `die beschaedigte Datei liegt als ${path.basename(ergebnis.beiseite)} daneben`);
    ablageHinweise.push(`${name} war beschädigt und wurde aus der Sicherung vom ${datum} wiederhergestellt. `
      + `Was seit dieser Sicherung dazukam, fehlt. Die beschädigte Datei liegt als ${path.basename(ergebnis.beiseite)} im Datenordner.`);
    const wiederhergestellt = form(ergebnis.daten);
    // Sofort zurueck auf die Platte. Sonst stuende der gerettete Stand nur im
    // Speicher, und ein zweiter Absturz vor dem naechsten Speichern liesse
    // die Datei fehlen - dann holte der Start nichts mehr aus der Sicherung.
    try { ablage.sicherSchreiben(datei, JSON.stringify(wiederhergestellt, null, 2)); }
    catch (fehler) { console.error(`[ELFIX ABLAGE] ${name} liess sich nicht zurueckschreiben:`, fehler); }
    return wiederhergestellt;
  }
  if (ergebnis.gesperrt) {
    console.warn(`[ELFIX ABLAGE] ${name} ist gerade nicht lesbar (${ergebnis.fehler}) - wird in dieser Sitzung nicht ueberschrieben`);
    ablageGesperrt.add(datei);
    ablageHinweise.push(`${name} ließ sich beim Start nicht lesen (gesperrt?). ELFIX schreibt sie in dieser Sitzung nicht, `
      + "damit nichts verloren geht. Bitte ELFIX neu starten.");
    return ersatz;
  }
  console.error(`[ELFIX ABLAGE] ${name} war beschaedigt, keine Sicherung gefunden - liegt als ${path.basename(ergebnis.beiseite || "")} daneben`);
  if (teil) {
    ablageHinweise.push(`${name} war beschädigt, und es gab keine Sicherung dafür. `
      + `Die Datei liegt als ${path.basename(ergebnis.beiseite || name)} im Datenordner.`);
  }
  return ersatz;
}

let ablageSchreibfehlerGezeigt = false;
function ablageSchreibfehlerMelden(fehler) {
  const voll = ["ENOSPC", "EDQUOT"].includes(fehler?.code);
  if (!voll && !["EBUSY", "EPERM", "EACCES", "EROFS", "EIO"].includes(fehler?.code)) return false;
  console.error(`[ELFIX ABLAGE] Speichern fehlgeschlagen: ${fehler.message}`);
  if (!ablageSchreibfehlerGezeigt) {
    ablageSchreibfehlerGezeigt = true;
    const hinweis = { type: "warning", title: "ELFIX", message: voll ? "Die Festplatte ist voll" : "Änderungen konnten nicht gespeichert werden",
      detail: voll ? "ELFIX konnte Änderungen nicht speichern. Die bisherigen Daten bleiben erhalten. Bitte Speicherplatz freigeben und die Änderung erneut speichern."
        : "Die Datei ist gerade nicht beschreibbar. Die bisherigen Daten bleiben erhalten. Bitte die Änderung später erneut speichern.",
      buttons: ["OK"] };
    try {
      const fenster = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
      const gezeigt = fenster ? dialog.showMessageBox(fenster, hinweis) : dialog.showMessageBox(hinweis);
      gezeigt.catch(() => {});
    } catch { /* Bei einem sehr frühen Startfehler reicht die Protokollmeldung. */ }
  }
  return true;
}

function nutzerdatenSchreiben(datei, text) {
  if (ablageGesperrt.has(datei)) {
    console.warn(`[ELFIX ABLAGE] ${path.basename(datei)} bleibt unangetastet (beim Start nicht lesbar)`);
    return false;
  }
  if (!ensureDataDir()) return false;
  try {
    ablage.sicherSchreiben(datei, text);
    ablageSchreibfehlerGezeigt = false;
    return true;
  } catch (fehler) {
    if (ablageSchreibfehlerMelden(fehler)) return false;
    throw fehler;
  }
}

function ablageHinweiseZeigen() {
  if (!ablageHinweise.length || !mainWindow || mainWindow.isDestroyed()) return;
  const text = ablageHinweise.splice(0).join("\n\n");
  dialog.showMessageBox(mainWindow, {
    type: "warning",
    title: "ELFIX",
    message: "Gespeicherte Daten wurden repariert",
    detail: text,
    buttons: ["OK", "Datenordner öffnen"]
  }).then(({ response }) => { if (response === 1) shell.openPath(DATA_DIR); }).catch(() => {});
}

function selbstSichern(anlass) {
  try {
    ensureDataDir();
    if (!fs.existsSync(SICHERUNGEN_DIR)) fs.mkdirSync(SICHERUNGEN_DIR, { recursive: true });
    const name = sicherung.selbstName(anlass);
    const ziel = path.join(SICHERUNGEN_DIR, name);
    ablage.sicherSchreiben(ziel, JSON.stringify(sicherungBauen(anlass), null, 2));
    // Aufraeumen erst danach: geht das Schreiben schief, soll wenigstens die
    // vorige stehenbleiben.
    for (const alt of sicherung.altePutzen(fs.readdirSync(SICHERUNGEN_DIR))) {
      try {
        fs.unlinkSync(path.join(SICHERUNGEN_DIR, alt));
      } catch {
        // Eine, die nicht wegging, ist kein Grund aufzuhoeren.
      }
    }
    console.log(`[ELFIX SICHERUNG] ${name} angelegt (${anlass})`);
    return ziel;
  } catch (fehler) {
    // Ausdruecklich kein Abbruch. Eine Sicherung, die nicht geschrieben werden
    // kann, darf ein Update nicht verhindern - sie soll es nur begleiten.
    console.error("[ELFIX SICHERUNG] nicht angelegt:", fehler?.message || fehler);
    return "";
  }
}

ipcMain.handle("data:backup-export", async () => {
  const ziel = await dialog.showSaveDialog(mainWindow, {
    title: "Sicherung speichern",
    defaultPath: sicherung.dateiname(),
    filters: [{ name: "ELFIX-Sicherung", extensions: ["json"] }]
  });
  if (ziel.canceled || !ziel.filePath) return { saved: false };

  try {
    const daten = sicherungBauen();
    fs.writeFileSync(ziel.filePath, JSON.stringify(daten, null, 2));
    const umfang = sicherung.umfang(daten);
    console.log(`[ELFIX] Sicherung geschrieben: ${ziel.filePath} (${umfang.favoriten} Eintraege, ${umfang.bilder} Bilder)`);
    return { saved: true, path: ziel.filePath, ...umfang };
  } catch (fehler) {
    return { saved: false, reason: String(fehler?.message || fehler) };
  }
});

ipcMain.handle("data:backup-import", async () => {
  const wahl = await dialog.showOpenDialog(mainWindow, {
    title: "Sicherung einlesen",
    properties: ["openFile"],
    filters: [{ name: "ELFIX-Sicherung", extensions: ["json"] }]
  });
  if (wahl.canceled || !wahl.filePaths?.length) return { restored: false };

  let daten;
  try {
    daten = JSON.parse(fs.readFileSync(wahl.filePaths[0], "utf8"));
  } catch {
    return { restored: false, reason: "Die Datei liess sich nicht lesen" };
  }
  const geprueft = sicherung.pruefen(daten);
  if (!geprueft.ok) return { restored: false, reason: geprueft.reason };

  const umfang = sicherung.umfang(daten);
  const erstellt = Date.parse(daten.erstellt) ? new Date(daten.erstellt).toLocaleString("de-DE") : "unbekannt";
  const antwort = await dialog.showMessageBox(mainWindow, {
    type: "warning",
    buttons: ["Abbrechen", "Einlesen"],
    defaultId: 0,
    cancelId: 0,
    message: "Sicherung einlesen?",
    detail: [
      `Vom ${erstellt}, erstellt mit ELFIX ${daten.programm || "?"}.`,
      "",
      `Enthalten: ${umfang.favoriten} Eintraege in der Watchlist, davon ${umfang.weiterschauen} mit Weiterschauen-Stand`
        + ` und ${umfang.bilder} mit eigenem Bild. Dazu ${umfang.anbieter} Anbieter`
        + `${umfang.einstellungen ? " und alle Einstellungen" : ""}.`,
      "",
      "Was jetzt hier steht, wird dabei ersetzt. Der bisherige Stand wird vorher"
        + " als Sicherheitskopie in den Datenordner gelegt."
    ].join("\n")
  });
  if (antwort.response !== 1) return { restored: false };

  try {
    ensureDataDir();
    // Erst die Rueckfahrkarte. Wer die falsche Datei erwischt hat, soll nicht
    // seinen ganzen Stand verloren haben.
    selbstSichern("vor-dem-einlesen");
    // Ein ausdrueckliches Einlesen ersetzt die Dateien bewusst - auch solche,
    // die beim Start gesperrt waren und sonst unangetastet blieben.
    ablageGesperrt.clear();

    // Die eigene Kennung bleibt, was sie ist - sie gehoert zu diesem Rechner,
    // nicht zur Sicherung.
    const uebernommen = sicherung.einstellungenUebernehmen(daten.settings, settings?.watchparty?.deviceId, settings?.watchparty?.deviceSecret);
    if (uebernommen) {
      nutzerdatenSchreiben(SETTINGS_FILE, JSON.stringify(normalizeSettings(uebernommen), null, 2));
    }
    if (Array.isArray(daten.favorites)) {
      nutzerdatenSchreiben(FAVORITES_FILE, JSON.stringify(daten.favorites, null, 2));
    }
    if (Array.isArray(daten.providers)) {
      nutzerdatenSchreiben(PROVIDER_FILE, JSON.stringify(daten.providers, null, 2));
    }
    if (daten.watchparty) {
      nutzerdatenSchreiben(WATCHPARTY_FILE, JSON.stringify(daten.watchparty));
    }
    // Die drei aus Fassung 2. Geschrieben wird nur, was wirklich dabei ist:
    // eine Sicherung der Fassung 1 kennt sie nicht, und dann soll stehen
    // bleiben, was hier steht, statt geleert zu werden.
    if (Array.isArray(daten.sitzungen)) {
      // In der Form, die loadSitzungen erwartet - {version, sitzungen}. Ein
      // nacktes Array laege zwar da, waere aber beim naechsten Start nicht zu
      // lesen: genau die stille Art, auf die eine Sicherung ihren Zweck
      // verfehlt.
      nutzerdatenSchreiben(SESSION_FILE, JSON.stringify({
        version: SITZUNG_SCHEMA_VERSION,
        sitzungen: daten.sitzungen
      }, null, 2));
    }
    if (daten.fassungen && typeof daten.fassungen === "object") {
      nutzerdatenSchreiben(FASSUNGEN_FILE, JSON.stringify(daten.fassungen, null, 2));
      fassungSpeicher = null;
      fassungSchmutzig = false;
      fassungWartet.clear();
      fassungGemeldet.clear();
      loadFassungen();
    }

    // Und jetzt einlesen wie beim Start. Damit laeuft alles durch dieselbe
    // Pruefung wie sonst auch - eine Sicherung von Hand bearbeitet oder aus
    // einer aelteren Fassung kommt so gar nicht erst ungeprueft herein.
    // Die Reihenfolge zaehlt: die Watchparty-Ablage braucht die Raeume aus den
    // Einstellungen.
    settings = loadSettings();
    providers = reuseProviderRecords(loadProviders());
    if (!enabledProviders().some((item) => item.id === activeProviderId)) {
      activeProviderId = null;
      activeView = null;
    }
    favorites = loadFavorites();
    watchpartyLokal = loadWatchpartyLocal();
    // Der Zwischenspeicher der Sitzungen muss weg, sonst schreibt der naechste
    // Takt den alten Stand ueber den eben eingelesenen.
    sitzungenSpeicher = null;
    sitzungenSchmutzig = false;
    loadSitzungen();
    watchpartyWiederhergestellt.clear();
    watchpartyZustandBestaetigt.clear();
    // Der Spiegel des Geraeteabgleichs gehoert nicht in die Sicherung: er
    // beschreibt, was zuletzt hinausging - und das passt nach dem Einlesen zu
    // nichts mehr. Ohne ihn gilt beim naechsten Verbinden der Stand des Raums,
    // und das ist hier das Richtige: die Sicherung bringt zurueck, was fehlt,
    // ueberschreibt aber nicht den neueren Stand des anderen Geraets.
    geraete.ablageSetzen(null);

    syncWatchparty();
    syncGeraete();
    syncFern();
    sendActiveState();
    console.log(`[ELFIX] Sicherung eingelesen: ${favorites.length} Eintraege, `
      + `${loadSitzungen().length} Sitzungen - Kopie vorher im Ordner sicherungen`);
    return {
      restored: true,
      providers,
      favorites,
      settings: publicSettings(settings),
      ...umfang
    };
  } catch (fehler) {
    return { restored: false, reason: String(fehler?.message || fehler) };
  }
});

ipcMain.handle("data:confirm-reset", async () => {
  const result = await dialog.showMessageBox(mainWindow, {
    type: "warning",
    buttons: ["Abbrechen", "Zurücksetzen"],
    defaultId: 0,
    cancelId: 0,
    message: "Provider und Settings zurücksetzen?"
  });
  if (result.response === 1) {
    providers = providerModel.defaultProviders();
    favorites = [];
    settings = defaultSettings();
    saveProviders();
    saveFavorites();
    saveSettings();
      return { providers, favorites, settings: publicSettings(settings) };
  }
  return null;
});

async function navigateProvider(provider, url, optionen = {}) {
  url = watchpartyAdresseFuerProvider(provider, url);
  // /filme/film-N leitet die neue Plattform ins Leere (404); derselbe Film
  // steht dort unter staffel-0/episode-N. Gilt fuer alles, was eine alte
  // Adresse mitbringt: Eintraege, Raeume, Verlauf, andere Geraete.
  url = folgenadresse.filmUmzug(url) || url;
  merkeGeoeffneteFolge(url);
  if (!spielerMiniBehalten()) direktSpielerSchliessen("navigation");
  const signal = direktAuftragBeginnen();
  if (pendingAutostart && pendingAutostart.providerId !== provider.id) {
    finishAutostart("anbieterwechsel");
  }
  setOverlayOpen("shell", false);
  const previousView = activeView;
  const previousProviderId = activeProviderId;
  if (previousView && previousProviderId !== provider.id && settings.playback.pauseOnProviderSwitch) {
    await pauseProviderForSwitch(previousProviderId, previousView, true);
  }
  if (signal.aborted) return;
  // Der erste Anbieteraufruf nach dem Start kann noch auf das Leeren des
  // Zwischenspeichers treffen. Danach ist das hier ein erfuellter Ausdruck.
  await browserdatenFrei;
  if (signal.aborted) return;

  activeProviderId = provider.id;
  const view = getProviderView(provider);
  activeView = view;
  view.webContents.setAudioMuted(Boolean(spielerLauf));

  // Wohin es geht, steht vor der Frage, ob es zu sehen ist: der Direktbetrieb
  // gilt nicht fuer YouTube, und das entscheidet die Adresse.
  let target = providerModel.normalizeUrl(url || provider.startUrl);
  if (shouldBlockProviderNavigation(target, provider)) {
    logBlockedUrl(target, provider, "site-lock:programmatic", "navigation");
    target = provider.startUrl;
  }

  // Bei offenem Overlay (Einstellungen, Oberflaeche) bleibt die View abgehaengt.
  // Im Direktbetrieb bleibt sie es immer: sie ist dann Werkbank und nicht
  // Fenster.
  // `alsSeite` ist der ausdrueckliche Wunsch, die Seite zu sehen (siehe
  // "provider:open-page"). Dann haengt sie an, auch im Direktbetrieb.
  const alsSeite = Boolean(optionen.alsSeite);
  if (!attachedProviderViews.has(provider.id) && overlayReasons.size === 0
    && (alsSeite || !direktModus(target))) {
    mainWindow.contentView.addChildView(view);
    attachedProviderViews.add(provider.id);
  }

  for (const [providerId, otherView] of providerViews.entries()) {
    if (providerId !== provider.id && attachedProviderViews.has(providerId)) {
      mainWindow.contentView.removeChildView(otherView);
      attachedProviderViews.delete(providerId);
    }
  }

  applyBrowserBounds();
  if (pendingAutostart) raiseAutostartCurtain();
  // Im Direktbetrieb ist die Navigation nur der halbe Weg: gesehen wird nicht
  // die Seite, sondern was hinter ihr steht.
  //
  // Geladen wird dort auch - und zwar genau einmal. Hier selbst zu laden und
  // die Uebernahme danach anzustossen sah harmlos aus, waere aber ein zweiter
  // Ladevorgang gewesen: unmittelbar nach `loadURL` nennt `getURL()` noch die
  // alte Adresse, und die Werkbank haette dieselbe Seite noch einmal geholt.
  // Das kostet nichts an Richtigkeit und alles an Zeit bis zum ersten Bild.
  if (direktModus(target) && !alsSeite) {
    direktUebernehmen(provider, target, signal, optionen).catch(error => {
      console.error(`[ELFIX DIREKT] ${kurzeUrl(target)}: ${error?.stack || error}`);
    });
    return;
  }

  if (target && view.webContents.getURL() !== target) {
    view.webContents.loadURL(target);
  } else {
    resumeProviderAfterSwitch(provider.id, view);
  }
}

async function enterHomeMode() {
  if (spielerMiniBehalten()) {
    // Stoebern ist kein Wiedergabeende. Die Werkbank und der eigene Player
    // behalten Quelle, Header, Fortschritt und Watchparty-Sitzung.
    for (const [providerId, view] of providerViews.entries()) {
      if (isLiveView(view)) view.webContents.setAudioMuted(true);
      if (attachedProviderViews.has(providerId)) {
        mainWindow?.contentView.removeChildView(view);
        attachedProviderViews.delete(providerId);
      }
    }
    activeView = null;
    activeProviderId = null;
    // Der aktive Raumeintrag ist zugleich die Rundenzuordnung des eigenen
    // Players. Ihn im PiP zu leeren beendet dessen Takt/Presence, obwohl der
    // Player und seine Watchparty-Sitzung unveraendert weiterlaufen.
    overlayReasons.add("shell");
    spielerLageSetzen();
    sendActiveState();
    return;
  }
  // Zurueck in die Oberflaeche heisst: weg von der Folge. Der eigene Player
  // zeigt eine, also geht er mit.
  direktSpielerSchliessen("startseite");
  if (mainWindow) {
    for (const [providerId, view] of providerViews.entries()) {
      const provider = providers.find((item) => item.id === providerId);
      if (provider && isLiveView(view)) {
        await syncViewMediaProgress(provider, view, "close").catch(() => {});
        await pauseProviderForSwitch(providerId, view, true).catch(() => {});
      }
      stopMediaProgressPolling(providerId);
      if (attachedProviderViews.has(providerId)) {
        mainWindow.contentView.removeChildView(view);
        attachedProviderViews.delete(providerId);
      }
      if (isLiveView(view)) {
        view.webContents.close();
      }
    }
  }
  folgenWerkbaenkeSchliessen();
  providerViews.clear();
  webContentsProvider.clear();
  attachedProviderViews.clear();
  providerResumeState.clear();
  activeProviderId = null;
  activeFavoriteId = null;
  activeView = null;
  overlayReasons.add("shell");
  sendActiveState();
  // Sind die Anbieterseiten zu, bleibt sonst alles liegen, was sie angelegt
  // haben - Cache, Service Worker, lokale Ablagen der Werbenetze. Beim
  // naechsten Oeffnen faengt der Browser jetzt sauber an. Anmeldungen und
  // Player-Einstellungen bleiben: Cookies und localStorage fasst diese
  // Reinigung nicht an.
  clearBrowserDataPreservingLogin().catch(() => {});
}

// Ansichten und Fortschritts-Timer halten die Anbieterobjekte fest. Beim
// Speichern, Umziehen und Importieren muessen dieselben Objekte die neue
// Konfiguration bekommen, damit auch ihre bestehenden Handler sie verwenden.
function reuseProviderRecords(nextProviders) {
  const previous = new Map(providers.map(provider => [provider.id, provider]));
  return nextProviders.map(provider => {
    const view = providerViews.get(provider.id);
    const record = (view && providerViewRecords.get(view)) || previous.get(provider.id);
    return Object.assign(record || {}, provider);
  });
}

function getProviderView(provider) {
  if (providerViews.has(provider.id)) {
    return providerViews.get(provider.id);
  }

  const view = new WebContentsView({
    webPreferences: {
      session: browserSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      autoplayPolicy: "no-user-gesture-required",
      backgroundThrottling: false
    }
  });
  // Sonst blitzt beim Seitenwechsel das weisse Standard-Backing durch.
  providerViewRecords.set(view, provider);
  view.setBackgroundColor(VIEW_BACKGROUND_COLOR);

  webContentsProvider.set(view.webContents.id, provider.id);
  view.webContents.setWindowOpenHandler(({ url }) => {
    if (!providerModel.isHttpUrl(url)) {
      logBlockedUrl(url, provider, "popup:invalid-url", "popup");
      return { action: "deny" };
    }

    // Auf einer freien Seite (Google) oeffnet ein Link mit neuem Fenster einfach
    // in derselben Ansicht - wie ein Klick auf ein Suchergebnis. Nur was die
    // Filterlisten als Werbung kennen, bleibt zu (wenn der Blocker an ist).
    if (istFreierAnbieter(provider)) {
      if (!shouldCancelNavigation(url, provider, false)) view.webContents.loadURL(url);
      return { action: "deny" };
    }
    if (isAllowedNewWindowTarget(url, provider)) {
      view.webContents.loadURL(url);
    } else {
      logBlockedUrl(url, provider, "popup:block", "popup");
    }
    return { action: "deny" };
  });

  // Aus der Seite heraus: streng pruefen, hier kommen die Werbe-Umleitungen.
  view.webContents.on("will-navigate", (event, url) => {
    syncViewMediaProgress(provider, view, "leave");
    if (shouldCancelNavigation(url, provider, true)) {
      event.preventDefault();
    }
  });
  view.webContents.on("will-redirect", (event, url) => {
    syncViewMediaProgress(provider, view, "leave");
    if (shouldCancelNavigation(url, provider, false)) {
      event.preventDefault();
    }
  });
  // Navigationen innerhalb eingebetteter Rahmen. Gibt es seit Electron 27;
  // faellt die Ereignisart einmal weg, laeuft ELFIX ohne diesen Schutz weiter,
  // statt beim Anlegen der Ansicht auszusteigen.
  try {
    view.webContents.on("will-frame-navigate", (ereignis) => {
      if (ereignis.isMainFrame) return;
      let quelle = "";
      try {
        quelle = ereignis.frame?.url || "";
      } catch {
        quelle = "";
      }
      if (shouldCancelFrameNavigation(ereignis.url, provider, quelle)) {
        ereignis.preventDefault();
      }
    });
  } catch {
    console.log("[ELFIX ADBLOCK] will-frame-navigate steht nicht zur Verfuegung");
  }
  // Kosmetik: nach jeder Navigation in jedem Rahmen neu einspielen. Ein Rahmen,
  // der neu laedt, hat weder Stil noch Beobachter - und genau nach dem Wechsel
  // auf die Hosterseite kommen die Overlays.
  view.webContents.on("did-frame-navigate", (_ereignis, url, _code, _text, istHauptrahmen, prozessId, rahmenId) => {
    kosmetikEinspielen(provider, view, url, istHauptrahmen, prozessId, rahmenId);
    // Vor dem ersten Klick, nicht danach: der Player fragt nach google.ima,
    // sobald jemand Play drueckt.
    attrappenEinspielen(provider, view, url, istHauptrahmen, prozessId, rahmenId);
  });
  view.webContents.on("dom-ready", () => {
    kosmetikEinspielen(provider, view, view.webContents.getURL(), true);
    // Den Beobachter fuer das Vorbereitungsfenster gleich mit einhaengen, nicht
    // erst wenn ein Autostart laeuft. Er soll schon dastehen, bevor das Fenster
    // aufgeht - sonst waere "sofort" nur das naechste Abfragen.
    torBeobachterEinhaengen(provider, view);
  });
  view.webContents.on("enter-html-full-screen", () => markContentFullscreen(true));
  view.webContents.on("leave-html-full-screen", () => markContentFullscreen(false));
  // Dieselben Kuerzel wie im Fenster. Sie muessen hier noch einmal haengen:
  // liegt die Anbieterseite vorn, bekommt das Fenster den Tastendruck nie zu
  // sehen.
  view.webContents.on("before-input-event", (event, input) => {
    if (tastenkuerzel(input)) event.preventDefault();
  });
  // Rueckkanal des "Naechste Folge"-Knopfes aus der Anbieterseite.
  view.webContents.on("console-message", (...args) => {
    const nachricht = typeof args[0] === "object" && args[0] !== null && "message" in args[0]
      ? args[0].message
      : args[1];
    // Rueckkanal des kosmetischen Filters. Steht vor allem anderen, weil hier
    // die meisten Meldungen ankommen - und weil sie ihren eigenen Rahmen
    // mitbringen muessen: eine Antwort ins Hauptdokument nuetzt einem Overlay
    // im Hosterrahmen nichts.
    if (String(nachricht || "").startsWith(kosmetik.MELDE_PRAEFIX)) {
      let rahmen = null;
      try {
        rahmen = typeof args[0] === "object" && args[0] !== null ? args[0].frame || null : null;
      } catch {
        rahmen = null;
      }
      kosmetikMeldung(provider, view, rahmen, nachricht);
      return;
    }
    // Das Vorbereitungsfenster meldet sich von selbst, sobald es aufgeht - der
    // Beobachter in der Seite wartet nicht auf die naechste Autoplay-Runde.
    if (String(nachricht || "").startsWith(verifizierungstor.TOR_MELDUNG)) {
      torMeldungVerarbeiten(provider, String(nachricht).slice(verifizierungstor.TOR_MELDUNG.length));
      return;
    }
    // Wo dieses Geraet steht. Kommt aus der Seite, sobald sich etwas aendert -
    // deshalb sehen die anderen eine Pause ohne Umweg ueber einen Zeitgeber.
    // Der Bericht der sanften Regelung aus dem Player.
    if (String(nachricht || "").startsWith(watchpartySync.MELDE_SYNC)) {
      console.log(`[watchparty-sync] ${String(nachricht).slice(watchpartySync.MELDE_SYNC.length)}`);
      return;
    }
    // Ob die Bedienelemente des Players zu sehen sind. Das interessiert nur
    // Android: dort haengt die Teilnehmerleiste im Vollbild daran. Am Rechner
    // steht die Kopfzeile ohnehin - hier wird die Zeile nur weggeraeumt, damit
    // sie nicht als Seitenmeldung im Protokoll landet.
    if (String(nachricht || "").startsWith(watchpartySync.MELDE_UI)) return;
    // Eine Chatzeile aus der Seite. Sie geht an den Raum, in dem gerade
    // geschaut wird - und nur dann, wenn es einen gibt.
    const chat = String(nachricht || "").match(/^__elfix:chat:([\s\S]+)$/);
    if (chat) {
      const key = watchpartyChatLiveKeyForUrl(view.webContents.getURL());
      if (key) watchparty.chatSenden(key, chat[1]);
      return;
    }
    // Ein uebersprungener Sponsorenblock. Die Einblendung steht in der Seite -
    // hier wird nur mitgeschrieben, damit ein Fehlgriff nachvollziehbar ist.
    if (String(nachricht || "").startsWith(sponsorblock.MELDE)) {
      console.log(`[sponsorblock] ${String(nachricht).slice(sponsorblock.MELDE.length)}`);
      return;
    }
    // Der Rueckkanal der YouTube-Watchparty. Eigenes Praefix, eigener Weg -
    // damit kann keine Meldung des einen Modus im anderen landen.
    if (String(nachricht || "").startsWith("__elfix:yt:sync:")) {
      console.log(`[youtube-party] ${String(nachricht).slice(16)}`);
      return;
    }
    const ytTat = String(nachricht || "").match(/^__elfix:yt:(play|pause|seek|ended):(\d+(?:\.\d+)?):([01])$/);
    if (ytTat) {
      meldeYoutubeAktion(view, ytTat[1], Number(ytTat[2]), ytTat[3] === "1");
      return;
    }
    // Zerlegt wird in watchparty-sync.js: dieselbe Stelle, an der das Skript
    // die Zeile zusammensetzt, und dieselbe, aus der Android sie liest.
    const stand = watchpartySync.standLesen(nachricht);
    if (stand) {
      meldeWatchpartyStandAusSeite(view, stand.position, stand.paused, stand.frameTime);
      return;
    }
    // Live zuschauen: Pause, Weiter und Springen sofort an die anderen melden.
    const live = watchpartySync.aktionLesen(nachricht);
    if (live) {
      const adresse = view.webContents.getURL();
      const key = watchpartyLiveKeyForUrl(adresse);
      // Nur an die Runde, in der gerade geschaut wird - und immer mit der
      // eigenen Adresse. Der Empfaenger prueft damit, ob es dieselbe Folge
      // ist. Frueher ging der Befehl ohne Adresse hinaus und der Empfaenger
      // musste den Raumzustand befragen; hinkte der einer Folge hinterher,
      // verwarf er jede Pause als "andere Folge".
      if (key) watchparty.steuernMitAdresse(key, live.aktion, live.position, adresse, watchpartyRaumForUrl(adresse));
      return;
    }
    // "Danach aufhoeren" an- und abgeschaltet. Gemerkt wird die Adresse der
    // laufenden Folge, nicht bloss ein Ja: sonst gaelte die Ansage auch fuer
    // eine ganz andere Folge, die derselbe Anbieter spaeter zeigt.
    // Der Autoplay-Schalter aus der Seite. Er stellt dieselbe Einstellung wie
    // die Seitenleiste - deshalb wird sie hier wirklich geschrieben und nicht
    // bloss gemerkt. Sonst haette der Schalter die Folge ueberdauert, die
    // Einstellung aber nicht.
    const autoplay = String(nachricht || "").match(/^__elfix:autoplay:([01])$/);
    if (autoplay) {
      const an = autoplay[1] === "1";
      settings.playback = { ...(settings.playback || {}), autoplayNextEpisode: an };
      saveSettings();
      // Ein Zaehler, der gerade laeuft, muss die Ansage sofort spueren. Beide
      // Merker zuruecksetzen heisst: der naechste Takt spielt die Einblendung
      // neu ein, und autoplayZaehler() entscheidet dann mit dem neuen Stand.
      nextEpisodePromptState.delete(provider.id);
      nextEpisodeAutostartState.delete(provider.id);
      meldeEinstellungen();
      logNextEpisode(provider, an ? "Autoplay: an" : "Autoplay: aus");
      sendToast(an
        ? "Nächste Folge startet von selbst"
        : "Nächste Folge startet nicht mehr von selbst");
      return;
    }
    const schluss = String(nachricht || "").match(/^__elfix:stop-after-episode:([01])$/);
    if (schluss) {
      const adresse = view.webContents.getURL();
      if (schluss[1] === "1") stopNachFolge.set(provider.id, adresse);
      else stopNachFolge.delete(provider.id);
      logNextEpisode(provider, schluss[1] === "1" ? "Danach aufhoeren: an" : "Danach aufhoeren: aus");
      sendToast(schluss[1] === "1"
        ? "Nach dieser Folge ist Schluss"
        : "Es geht wieder von selbst weiter");
      return;
    }
    // Welche Fassung dasteht - und welche jemand angeklickt hat.
    const fassungMeldung = fassung.meldung(nachricht);
    if (fassungMeldung) {
      fassungMelden(provider, view.webContents.getURL(), fassungMeldung.art, fassungMeldung.fassung);
      return;
    }
    const treffer = String(nachricht || "").match(/^__elfix:next-episode:(\S+)$/);
    if (!treffer) return;
    logNextEpisode(provider, "Knopf/Countdown ausgeloest");
    playNextEpisode(provider, view, treffer[1]).catch((fehler) => {
      logNextEpisode(provider, "FEHLER beim Wechsel: " + (fehler?.message || fehler));
    });
  });
  view.webContents.on("did-start-loading", () => sendActiveState());
  view.webContents.on("did-stop-loading", () => sendActiveState());
  view.webContents.on("did-navigate", (_event, url) => {
    watchpartyAbfrage.verwerfen(view.webContents);
    if (!direktModus(url)) merkeGeoeffneteFolge(url);
    rememberProviderUrl(provider.id, url);
    // Wer einen Titel wirklich oeffnet, hat ihn nicht ignoriert - die
    // Muedigkeitszaehlung dieses Werks faengt von vorn an.
    lauf.vergissMuedigkeit(url, cleanBaseMediaTitle("", url), "");
    // Neue Seite: der Merker fuers Anhaengen gilt nicht mehr - wer die Folge
    // erneut betritt, gleicht wieder mit dem Host ab.
    watchpartyAngeklinkt.clear();
    // Neue Seite, neuer Player, neue Sitzung.
    watchpartySitzung.set(provider.id, crypto.randomUUID());
    executeJavaScriptInMediaFrames(view, watchpartySyncZuruecksetzenScript()).catch(() => []);
    meldeWatchpartyFolgenwechselAusNavigation(provider, url);
    // Ein anderes YouTube-Video ist kein Ende der Runde, sondern ihr
    // haeufigster Vorgang - die anderen ziehen mit.
    youtubeStandortMerken(view, url);
    meldeYoutubeVideowechsel(view, url).catch(() => {});
    pushWatchpartyLiveState(url);
    nextEpisodePromptState.delete(provider.id);
    // Neue Folge, neue Ansage: die Vorwahl darf hier wieder einmal etwas sagen.
    fassungGemeldet.delete(provider.id);
    // Merker loeschen, sonst wechselt eine erneut angesehene Folge nicht mehr.
    nextEpisodeAutostartState.delete(provider.id);
    // Das macht "Danach aufhoeren" einmalig: die Ansage galt der Folge, die
    // gerade verlassen wurde.
    stopNachFolge.delete(provider.id);
    resumePendingProviderAutoplay(provider, view);
  });
  view.webContents.on("did-navigate-in-page", (_event, url) => {
    watchpartyAbfrage.verwerfen(view.webContents);
    rememberProviderUrl(provider.id, url);
    // YouTube wechselt das Video, ohne die Seite neu zu laden: ein Klick auf
    // eine Empfehlung, ein Treffer aus der Suche, das naechste Video. Fuer die
    // Runde ist genau das ein Videowechsel.
    youtubeStandortMerken(view, url);
    meldeYoutubeVideowechsel(view, url).catch(() => {});
    installYoutubeWiedergabe(view, url).catch(() => {});
    installSponsorblock(view, url).catch(() => {});
    installYoutubeDislikes(view, url).catch(() => {});
    // Ohne Neuladen gibt es kein dom-ready. Der Schalter muss trotzdem
    // mitkommen - beim Video dazu, auf der Startseite weg.
    installAutoplaySchalter(view).catch(() => {});
    pushWatchpartyLiveState(url);
    resumePendingProviderAutoplay(provider, view);
  });
  view.webContents.on("page-title-updated", () => {
    updateActiveFavoriteTitle(provider.id, view);
    sendActiveState();
  });
  view.webContents.on("did-finish-load", () => {
    installStoPlayerFix(provider, view);
    installAniWorldImageFix(provider, view);
    // Zweiter Lauf: beim dom-ready haengen die eigenen Klickhorcher des
    // Anbieters manchmal noch nicht, und ein Klick ins Leere waehlt nichts aus.
    installFassung(provider, view, view.webContents.getURL(), { nachlauf: true }).catch(() => {});
    syncViewMediaProgress(provider, view, "load");
    updateActiveFavoriteTitle(provider.id, view);
    scheduleFavoriteMetadataRefresh(provider.id, view);
    resumePendingProviderAutoplay(provider, view);
    sendActiveState();
  });
  view.webContents.on("dom-ready", () => {
    installStoPlayerFix(provider, view);
    installAniWorldImageFix(provider, view);
    // Die Horcher fuer Pause und Weiter gehoeren hierhin, nicht erst in den
    // Fortschritts-Takt: sonst blieb das erste Play einer frisch geladenen
    // Folge unbemerkt, weil bis zum ersten Takt noch Sekunden vergehen.
    installWatchpartyControls(provider, view, view.webContents.getURL()).catch(() => {});
    installYoutubePartyControls(provider, view, view.webContents.getURL()).catch(() => {});
    installYoutubeWiedergabe(view, view.webContents.getURL()).catch(() => {});
    installSponsorblock(view, view.webContents.getURL()).catch(() => {});
    installYoutubeDislikes(view, view.webContents.getURL()).catch(() => {});
    installWatchpartyChat(provider, view, view.webContents.getURL()).catch(() => {});
    installHosterQualitaet(view).catch(() => {});
    installAutoplaySchalter(view).catch(() => {});
    // Vor dem Autostart, nicht danach: der Aufruf setzt die Sperre, auf die
    // resumePendingProviderAutoplay() wartet, noch bevor er selbst etwas tut.
    installFassung(provider, view, view.webContents.getURL()).catch(() => {});
    resumePendingProviderAutoplay(provider, view);
  });

  providerViews.set(provider.id, view);
  startMediaProgressPolling(provider, view);
  return view;
}

/** Eine stille Browseransicht nur fuer Folgenlisten hinter dem eigenen Player. */
function folgenWerkbankHolen(provider) {
  const vorhanden = folgenWerkbaenke.get(provider.id);
  if (isLiveView(vorhanden)) return vorhanden;

  const view = new WebContentsView({
    webPreferences: {
      session: browserSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      autoplayPolicy: "no-user-gesture-required",
      backgroundThrottling: false
    }
  });
  view.setBackgroundColor(VIEW_BACKGROUND_COLOR);
  const inhalt = view.webContents;
  const id = inhalt.id;
  webContentsProvider.set(id, provider.id);
  inhalt.setAudioMuted(true);
  // Die Ansicht ist nicht bedienbar. Popups und aus der Seite angestossene
  // Werbe-Navigationen haben hier daher niemals einen sichtbaren Zweck.
  inhalt.setWindowOpenHandler(() => ({ action: "deny" }));
  inhalt.on("will-navigate", (event, url) => {
    if (shouldCancelNavigation(url, provider, true)) event.preventDefault();
  });
  inhalt.on("will-redirect", (event, url) => {
    if (shouldCancelNavigation(url, provider, false)) event.preventDefault();
  });
  try {
    inhalt.on("will-frame-navigate", (event) => {
      if (event.isMainFrame) return;
      let quelle = "";
      try { quelle = event.frame?.url || ""; } catch { quelle = ""; }
      if (shouldCancelFrameNavigation(event.url, provider, quelle)) event.preventDefault();
    });
  } catch {
    // Aelteres Electron: der Sitzungsfilter bleibt trotzdem aktiv.
  }
  inhalt.once("destroyed", () => {
    webContentsProvider.delete(id);
    if (folgenWerkbaenke.get(provider.id) === view) folgenWerkbaenke.delete(provider.id);
  });
  folgenWerkbaenke.set(provider.id, view);
  return view;
}

function folgenWerkbaenkeSchliessen() {
  for (const view of folgenWerkbaenke.values()) {
    if (isLiveView(view)) view.webContents.close();
  }
  folgenWerkbaenke.clear();
}

function startMediaProgressPolling(provider, view) {
  stopMediaProgressPolling(provider.id);
  const timer = setInterval(() => {
    syncViewMediaProgress(provider, view, "poll");
  }, 5000);
  if (typeof timer.unref === "function") timer.unref();
  mediaProgressTimers.set(provider.id, timer);
}

function stopMediaProgressPolling(providerId) {
  const timer = mediaProgressTimers.get(providerId);
  if (timer) clearInterval(timer);
  mediaProgressTimers.delete(providerId);
}

async function syncViewMediaProgress(provider, view, reason = "poll") {
  if (!provider || !isLiveView(view)) return;
  const url = view.webContents.getURL();
  if (!providerModel.isHttpUrl(url) || !isTrackableMediaUrl(url, provider)) return;

  const progressScript = messung.messSkript();
  const progress = await readBestMediaProgress(view, progressScript);

  if (!progress || !isValidMediaProgress(progress)) return;
  // Steht ein Sprung aus der Watchparty an, wird er eingeloest, sobald das
  // Video wirklich laeuft.
  await applyWatchpartySeek(provider, view, progress).catch(() => {});
  await installWatchpartyControls(provider, view, url).catch(() => {});
  // Der Chat gehoert an dieselbe Stelle wie die Steuerung, und aus demselben
  // Grund: beim Laden der Seite steht noch nicht fest, ob hier eine Runde
  // laeuft. Wer erst danach beitritt oder live schaltet, bekaeme sonst nie
  // einen Chat - das Einspielen beim dom-ready allein greift zu frueh.
  await installWatchpartyChat(provider, view, url).catch(() => {});
  // Und die beste Bildstufe. Aus demselben Grund wie oben: beim Laden der
  // Seite steht der Rahmen des Hosters noch nicht, und ohne Manifest kennt
  // sein Player noch keine Stufen.
  await installHosterQualitaet(view).catch(() => {});
  await installAutoplaySchalter(view).catch(() => {});
  // Und dem Handy sagen, was hier gerade laeuft. Die Zeile geht nur hinaus,
  // wenn sie sich geaendert hat.
  fernStandMelden().catch(() => {});
  // Zwischen der Adresse oben und diesem Punkt liegen ein Dutzend Awaits -
  // Steuerung, Chat, Bildstufe, Autoplay. Beim Folgenwechsel reicht
  // das: die Seite ist dann laengst eine andere, und das Seitenskript liest
  // sie auch. Wer das Ergebnis trotzdem unter der alten Adresse verbucht,
  // schreibt Titel und Serienlaenge einer fremden Serie auf diesen Eintrag.
  // Genau daran wurde aus Attack on Titan "Young Ladies Don't Play Fighting
  // Games". Steht die Ansicht nicht mehr bei derselben Serie, gehoert dieser
  // Takt der Vergangenheit - der naechste faehrt in fuenf Sekunden.
  const jetzt = isLiveView(view) ? view.webContents.getURL() : "";
  if (serienKennungAusUrl(jetzt) !== serienKennungAusUrl(url)) return;

  // Und dasselbe noch einmal am Ergebnis selbst: das Seitenskript stempelt
  // seine eigene Adresse mit, und was nicht zu dieser Serie gehoert, faellt
  // hier heraus statt in den Eintrag.
  const pageMeta = gepruefteSeitendaten(await readPageMetadata(view).catch(() => ({})), url);
  applySeasonPlaybackInfo(pageMeta, url);
  if (!spielerLauf && view === activeView && isLiveView(view) && view.webContents.getURL() === url) {
    geraeteWiedergabeMelden(url, pageMeta.title || view.webContents.getTitle(),
      reason === "pause" || reason === "close" ? null : progress);
  }
  const entry = recordMediaActivity(provider, url, {
    currentTime: progress.currentTime,
    position: progress.currentTime,
    duration: progress.duration,
    watchedSeconds: progress.playedSeconds,
    progress: mediaProgressPercent(progress.currentTime, progress.duration),
    completed: Boolean(progress.ended) || mediaProgressPercent(progress.currentTime, progress.duration) >= COMPLETED_PROGRESS_PERCENT,
    title: pageMeta.title,
    type: pageMeta.type,
    thumbnail: pageMeta.thumbnail,
    favicon: pageMeta.favicon,
    nextUrl: progress.nextUrl || "",
    finalSeason: pageMeta.finalSeason,
    finalEpisode: pageMeta.finalEpisode,
    finalEpisodeTrimmed: pageMeta.finalEpisodeTrimmed,
    unplayableSeason: pageMeta.unplayableSeason,
    unplayableEpisodes: pageMeta.unplayableEpisodes
  }, {
    label: progress.ended ? "Abgeschlossen" : undefined,
    updateFavoriteUrl: false
  });
  if (!entry) return;

  // Die gemessene Wiedergabezeit festhalten. Sie entsteht ohnehin schon - der
  // Takt in der Seite rechnet sie aus, damit die 2:30-Schwelle greifen kann -,
  // wurde bisher aber nur geprueft und dann weggeworfen. Ohne sie kann ein
  // Rueckblick nie sagen, wie lange wirklich geschaut wurde.
  sitzungMelden(provider, url, entry, progress);

  const prozent = mediaProgressPercent(progress.currentTime, progress.duration);
  // Bewusst nicht ueber entry.completed: das gilt schon ab 90 Prozent. Hier
  // zaehlt nur das tatsaechliche Ende der Folge.
  const amEnde = Boolean(progress.ended)
    || (progress.duration > 0 && progress.currentTime >= progress.duration - 1.5);
  // Ohne obere Grenze: sonst verschwindet der Knopf in den letzten Sekunden
  // wieder, bevor der automatische Wechsel greift.
  const fastFertig = !amEnde && prozent >= NEXT_EPISODE_PROMPT_PERCENT;

  let naechste = "";
  if (fastFertig || amEnde) {
    const ausDerSeite = progress.nextUrl ? "" : await readNextEpisodeLink(view);
    naechste = nextEpisodeContinueUrl(url, progress.nextUrl || ausDerSeite, entry, pageMeta);
  }

  // Folge durchgelaufen: Countdown einblenden, der von selbst weiterschaltet.
  // Der Merker verhindert, dass der 5-Sekunden-Takt ihn neu startet.
  //
  // Ist der automatische Wechsel abgeschaltet, bleibt der Knopf trotzdem
  // stehen - nur eben ohne Zaehler. Abgeschaltet ist der Automatismus, nicht
  // der Weg zur naechsten Folge: wer selbst entscheiden will, wann es
  // weitergeht, will darum nicht muehsam suchen muessen, wo es weitergeht.
  if (amEnde && naechste) {
    if (nextEpisodeAutostartState.get(provider.id) !== url) {
      nextEpisodeAutostartState.set(provider.id, url);
      nextEpisodePromptState.set(provider.id, "countdown");
      installNextEpisodePrompt(view, naechste, {
        countdown: autoplayZaehler(provider, url),
        schluss: settings.playback?.autoplayNextEpisode !== false,
        schlussScharf: stopNachFolge.get(provider.id) === url
      });
    }
    if (reason !== "poll" || entry.completed) sendActiveState();
    return;
  }

  // Davor nur der Knopf. Nur bei Aenderung einspielen, sonst liefe alle
  // 5 Sekunden ein Script durch saemtliche Frames der Seite.
  const gewuenscht = fastFertig && naechste ? naechste : "";
  if (nextEpisodePromptState.get(provider.id) !== gewuenscht) {
    nextEpisodePromptState.set(provider.id, gewuenscht);
    installNextEpisodePrompt(view, gewuenscht, {
      schluss: settings.playback?.autoplayNextEpisode !== false,
      schlussScharf: stopNachFolge.get(provider.id) === url
    });
  }

  if (reason !== "poll" || entry.completed) sendActiveState();
}

// Wie lange der Zaehler laeuft, bevor die naechste Folge von selbst startet.
//
// Null heisst: gar nicht - dann steht nur der Knopf da. Zwei Wege fuehren
// dorthin, und sie meinen Verschiedenes. Die Einstellung gilt dauerhaft und
// fuer alles; "Danach aufhoeren" gilt fuer diese eine Folge und ist danach
// wieder weg. Beide enden am selben Ergebnis, weil es nur eines gibt: der Weg
// zur naechsten Folge bleibt, allein das Von-selbst faellt aus.
function autoplayZaehler(provider, url) {
  if (settings.playback?.autoplayNextEpisode === false) return 0;
  if (stopNachFolge.get(provider?.id) === url) return 0;
  return NEXT_EPISODE_COUNTDOWN_SECONDS;
}

// Der Knopf lebt in der Anbieterseite, weil deren View im Vollbild alles
// ueberdeckt. Er meldet den Klick ueber eine Konsolenzeile zurueck - ohne
// Preload gibt es in einer fremden Seite keinen anderen Kanal.
function installNextEpisodePrompt(view, url, options = {}) {
  if (!isLiveView(view)) return;
  const script = `(() => {
    const ziel = ${JSON.stringify(String(url || ""))};
    const countdown = ${Number(options.countdown) || 0};
    // Ob "Danach aufhoeren" ueberhaupt angeboten wird - ohne Zaehler gaebe es
    // nichts aufzuhalten - und ob es schon scharf ist. Der scharfe Zustand
    // kommt von aussen mit, damit ein erneutes Einspielen ihn nicht vergisst.
    const schlussMoeglich = ${options.schluss === false ? "false" : "true"};
    const schlussScharf = ${options.schlussScharf ? "true" : "false"};
    const id = "__elfixNextEpisode";
    let karte = document.getElementById(id);
    const obenDrauf = window.top === window.self;
    const sichtbaresVideo = Array.from(document.querySelectorAll("video")).some((video) => {
      const rect = video.getBoundingClientRect();
      return rect.width > 120 && rect.height > 80;
    });
    const rahmen = Array.from(document.querySelectorAll("iframe, embed")).some((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 200 && rect.height > 120;
    });

    // Die Karte gehoert in den Frame mit dem Video: im Vollbild ist das
    // Vollbild-Element oft das <iframe> selbst, und ein Kind davon wird nie
    // gezeichnet. Das Hauptdokument uebernimmt nur, wenn dort auch der Player
    // sitzt - sonst gaebe es die Karte doppelt.
    const zustaendig = sichtbaresVideo || (obenDrauf && !rahmen);
    const vollbild = document.fullscreenElement;
    const buehne = zustaendig
      ? (vollbild && vollbild.tagName !== "IFRAME" && vollbild.tagName !== "EMBED" ? vollbild : document.documentElement)
      : null;

    const beenden = () => {
      if (!karte) return;
      if (karte.__timer) clearInterval(karte.__timer);
      if (karte.__ruhe) clearTimeout(karte.__ruhe);
      if (karte.__wach) document.removeEventListener("mousemove", karte.__wach, true);
      karte.remove();
      karte = null;
    };

    if (!ziel || !buehne) {
      beenden();
      return "entfernt@" + location.hostname;
    }

    if (!karte) {
      karte = document.createElement("div");
      karte.id = id;
      Object.assign(karte.style, {
        position: "fixed",
        right: "34px",
        bottom: "86px",
        zIndex: "2147483647",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        opacity: "0",
        transform: "translateY(8px)",
        transition: "opacity 180ms ease, transform 180ms ease"
      });

      const haupt = document.createElement("button");
      haupt.type = "button";
      Object.assign(haupt.style, {
        minHeight: "46px",
        padding: "0 22px",
        border: "0",
        borderRadius: "10px",
        background: "rgba(255, 255, 255, 0.94)",
        color: "#0b0f16",
        font: "800 15px/1 system-ui, sans-serif",
        boxShadow: "0 12px 34px rgba(0, 0, 0, 0.45)",
        cursor: "pointer",
        transition: "background 140ms ease"
      });
      haupt.addEventListener("mouseenter", () => { haupt.style.background = "#ffffff"; });
      haupt.addEventListener("mouseleave", () => { haupt.style.background = "rgba(255, 255, 255, 0.94)"; });
      haupt.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (karte.__timer) clearInterval(karte.__timer);
        karte.__timer = 0;
        haupt.disabled = true;
        haupt.textContent = "Wird geladen …";
        abbrechen.style.display = "none";
        console.log("__elfix:next-episode:" + karte.dataset.url);
      }, true);

      const abbrechen = document.createElement("button");
      abbrechen.type = "button";
      abbrechen.textContent = "Abbrechen";
      Object.assign(abbrechen.style, {
        display: "none",
        minHeight: "46px",
        padding: "0 16px",
        border: "0",
        borderRadius: "10px",
        background: "rgba(12, 16, 24, 0.78)",
        color: "#fff",
        font: "750 14px/1 system-ui, sans-serif",
        boxShadow: "0 12px 34px rgba(0, 0, 0, 0.45)",
        cursor: "pointer"
      });
      // Abbrechen stoppt nur den Countdown - der Knopf bleibt, damit man
      // trotzdem von Hand weiterspringen kann.
      abbrechen.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (karte.__timer) clearInterval(karte.__timer);
        karte.__timer = 0;
        karte.dataset.abgebrochen = "ja";
        haupt.textContent = "Nächste Folge  ›";
        abbrechen.style.display = "none";
      }, true);

      // "Danach aufhoeren": haelt den Zaehler auf, bevor er ueberhaupt
      // anfaengt. Der Knopf daneben bleibt - wer es sich anders ueberlegt,
      // kommt weiter mit einem Klick zur naechsten Folge.
      const schluss = document.createElement("button");
      schluss.type = "button";
      Object.assign(schluss.style, {
        display: "none",
        minHeight: "46px",
        padding: "0 16px",
        border: "0",
        borderRadius: "10px",
        background: "rgba(12, 16, 24, 0.78)",
        color: "#fff",
        font: "750 14px/1 system-ui, sans-serif",
        boxShadow: "0 12px 34px rgba(0, 0, 0, 0.45)",
        cursor: "pointer"
      });
      schluss.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const an = karte.dataset.schluss !== "ja";
        karte.dataset.schluss = an ? "ja" : "";
        if (an) {
          // Laeuft der Zaehler schon, wird er hier angehalten - sonst waere
          // der Klick eine Ansage, die zu spaet kommt.
          if (karte.__timer) clearInterval(karte.__timer);
          karte.__timer = 0;
          karte.__abbrechen.style.display = "none";
          karte.__haupt.textContent = "Nächste Folge  ›";
        } else if (karte.__zaehlerStarten) {
          // Zurueckgenommen: lief die Folge schon aus, faengt der Zaehler
          // wieder an. Sonst passiert hier nichts sichtbares - das Ende kommt
          // ja erst noch, und dann zaehlt er von selbst.
          karte.__zaehlerStarten(Number(karte.dataset.zaehler) || 0);
        }
        karte.__schlussBeschriften();
        console.log("__elfix:stop-after-episode:" + (an ? "1" : "0"));
      }, true);

      karte.__haupt = haupt;
      karte.__abbrechen = abbrechen;
      karte.__schluss = schluss;
      karte.__schlussBeschriften = () => {
        schluss.textContent = karte.dataset.schluss === "ja"
          ? "Danach aufhören ✓"
          : "Danach aufhören";
        schluss.style.background = karte.dataset.schluss === "ja"
          ? "rgba(255, 255, 255, 0.22)"
          : "rgba(12, 16, 24, 0.78)";
      };
      karte.append(haupt, abbrechen, schluss);
      buehne.appendChild(karte);

      // Der Knopf liegt ueber dem Bild und soll beim Schauen nicht stoeren:
      // liegt die Maus fuenf Sekunden still, wird er fast durchsichtig. Jede
      // Bewegung holt ihn sofort zurueck. Steht der Zeiger auf dem Knopf,
      // bleibt er sichtbar - sonst verblasste er unter der eigenen Hand.
      karte.__wach = () => {
        if (!karte) return;
        karte.style.transition = "opacity 140ms ease, transform 180ms ease";
        karte.style.opacity = "1";
        if (karte.__ruhe) clearTimeout(karte.__ruhe);
        karte.__ruhe = setTimeout(() => {
          if (!karte || karte.__ueber) return;
          karte.style.transition = "opacity 600ms ease, transform 180ms ease";
          karte.style.opacity = "0.12";
        }, 5000);
      };
      karte.addEventListener("mouseenter", () => {
        if (!karte) return;
        karte.__ueber = true;
        karte.__wach();
      });
      karte.addEventListener("mouseleave", () => {
        if (!karte) return;
        karte.__ueber = false;
        karte.__wach();
      });
      document.addEventListener("mousemove", karte.__wach, true);

      requestAnimationFrame(() => {
        karte.style.opacity = "1";
        karte.style.transform = "translateY(0)";
        karte.__wach();
      });
    } else if (karte.parentElement !== buehne) {
      buehne.appendChild(karte);
    }

    karte.dataset.url = ziel;

    // Der scharfe Zustand kommt von aussen: ELFIX merkt ihn sich je Folge, und
    // ein erneutes Einspielen soll ihn nicht stillschweigend zuruecknehmen.
    if (schlussScharf) karte.dataset.schluss = "ja";
    karte.__schluss.style.display = schlussMoeglich ? "" : "none";
    karte.__schlussBeschriften();

    // Der Zaehler steht als eigene Funktion an der Karte, weil er von zwei
    // Seiten gebraucht wird: beim Einspielen am Ende der Folge und dann, wenn
    // jemand "Danach aufhoeren" wieder zuruecknimmt. Ohne das waere das
    // Zuruecknehmen eine Ansage ohne Folgen - der Zaehler bliebe stehen.
    karte.__zaehlerStarten = (sekunden) => {
      if (!karte || karte.__timer || !(sekunden > 0)) return false;
      if (karte.dataset.abgebrochen === "ja" || karte.dataset.schluss === "ja") return false;
      // Feste Zielzeit statt Zaehlschritte: ein Intervall driftet, und der
      // Wechsel kaeme sonst spuerbar spaeter als angekuendigt.
      const ende = Date.now() + sekunden * 1000;
      karte.__abbrechen.style.display = "";
      // Der Countdown ist eine Ansage - der Knopf gehoert dafuer sichtbar,
      // auch wenn er gerade verblasst war.
      if (karte.__wach) karte.__wach();
      const tick = () => {
        const rest = Math.ceil((ende - Date.now()) / 1000);
        if (rest > 0) {
          karte.__haupt.textContent = "Nächste Folge in " + rest + " …";
          return;
        }
        clearInterval(karte.__timer);
        karte.__timer = 0;
        karte.__haupt.textContent = "Wird geladen …";
        karte.__abbrechen.style.display = "none";
        console.log("__elfix:next-episode:" + karte.dataset.url);
      };
      tick();
      karte.__timer = setInterval(tick, 200);
      return true;
    };
    // Wie lange gezaehlt wuerde. Gemerkt, damit ein zurueckgenommenes
    // "Danach aufhoeren" denselben Zaehler wieder aufnehmen kann.
    if (countdown > 0) karte.dataset.zaehler = String(countdown);

    if (karte.__zaehlerStarten(countdown)) return "countdown@" + location.hostname;

    if (!countdown && !karte.__timer) {
      karte.__haupt.textContent = "Nächste Folge  ›";
      karte.__abbrechen.style.display = "none";
    }
    return "knopf@" + location.hostname;
  })()`;
  executeJavaScriptInMediaFrames(view, script)
    .then((ergebnisse) => {
      const zusammen = (ergebnisse || []).filter(Boolean).join(", ");
      if (!zusammen || zusammen === nextEpisodeLogState) return;
      nextEpisodeLogState = zusammen;
      console.log(`[ELFIX FOLGE] ${new Date().toLocaleTimeString("de-DE")} | Einblendung: ${zusammen}`);
    })
    .catch(() => {});
}

// Bei AniWorld und S.to laeuft das Video im Frame des Hosters - dort gibt es
// keine Folgenliste. Der Link zur naechsten Folge steht nur im Hauptdokument.
async function readNextEpisodeLink(view) {
  if (!isLiveView(view)) return "";
  const link = await view.webContents.executeJavaScript(`(() => {
    const abs = (value) => {
      try { return value ? new URL(value, location.href).href : ""; } catch (_) { return ""; }
    };
    const anchors = Array.from(document.querySelectorAll("a[href]"));
    const currentMatch = location.pathname.match(/\\/(?:episode|folge)-(\\d+)(?:\\/?|$)/i);
    const current = currentMatch ? Number(currentMatch[1]) : 0;
    if (!current) return "";
    // Welche Serie hier laeuft - dieselbe Markerliste wie episodeIdentity().
    // Ohne diese Frage zaehlt die blosse Folgennummer, und die steht auf einer
    // Anbieterseite in jedem Vorschlagsblock.
    const serienName = (pfad) => {
      const teile = String(pfad || "").split("/").filter(Boolean);
      const marken = ["stream", "serie", "film", "filme", "movie", "movies", "title"];
      for (let index = 0; index < teile.length - 1; index += 1) {
        const teil = teile[index].toLowerCase();
        // AniWorld seit November 2026: /anime/<titel>/ ohne "stream".
        if (teil === "anime" && teile[index + 1].toLowerCase() !== "stream") return teile[index + 1].toLowerCase();
        if (marken.includes(teil)) return teile[index + 1].toLowerCase();
      }
      return "";
    };
    const eigene = serienName(location.pathname);
    const gleicheSerie = (href) => {
      try {
        const url = new URL(href, location.href);
        const wirt = (name) => String(name || "").toLowerCase().replace(/^www\\./, "");
        if (wirt(url.hostname) !== wirt(location.hostname)) return false;
        return !eigene || serienName(url.pathname) === eigene;
      } catch (_) {
        return false;
      }
    };
    const muster = new RegExp("\\\\/(?:episode|folge)-" + (current + 1) + "(?:[/?#]|$)", "i");
    const treffer = anchors.find((anchor) => {
      const href = abs(anchor.getAttribute("href"));
      return href && muster.test(href) && gleicheSerie(href);
    });
    return treffer ? abs(treffer.getAttribute("href")) : "";
  })()`).catch(() => "");
  return typeof link === "string" ? link : "";
}

// Gilt fuer beide Wege gleich: Knopf gedrueckt oder Folge durchgelaufen. Die
// naechste Folge wird geladen, gestartet und ins Vollbild gebracht - derselbe
// Ablauf wie beim Start aus "Weiterschauen".
// --- Tastenkuerzel -----------------------------------------------------------
//
// Die Anbieterseite liegt als eigene View **ueber** der Oberflaeche. Ein
// Tastendruck dort geht an die fremde Seite und erreicht den Renderer nie -
// window.addEventListener("keydown") im Renderer taugt fuer diese Kuerzel also
// nicht, und globalShortcut waere das andere Extrem: das naehme die Taste auch
// jedem anderen Programm weg.
//
// Bleibt before-input-event: es sitzt zwischen Fenster und Seite, gilt fuer
// jede View und laesst durch, was hier niemand haben will. Genau das machte
// bisher schon das Escape aus dem Vollbild - in Fenster und Ansichten, mit
// demselben Code. Jetzt gibt es dafuer eine.
//
// Drei Regeln, damit die Kuerzel niemandem im Weg stehen:
//
// Jedes traegt eine Zusatztaste oder ist eine Funktionstaste. Ein blosses "n"
// waere in jedem Suchfeld einer Anbieterseite ein Aerger.
//
// Was hier nicht behandelt wird, geht weiter an die Seite - abgefangen wird nur,
// was wirklich etwas tut. Deshalb gibt jeder Zweig zurueck, ob er zustaendig
// war, statt blind preventDefault zu rufen.
//
// Und was gerade nichts bedeutet, bedeutet nichts: "naechste Folge" greift nur,
// wo es eine naechste Folge gibt, "zurueck" nur, wo es ein Zurueck gibt. Sonst
// bekommt die Seite ihre Taste.
// Welche Tasten es sind, steht nicht hier als Tabelle, sondern nachlesbar in den
// Einstellungen unter *Wiedergabe*. Eine Liste im Hauptprozess, die niemand
// benutzt, waere eine zweite Wahrheit neben der, die man wirklich zu sehen
// bekommt - und die beiden liefen irgendwann auseinander.
function tastenkuerzel(input) {
  if (input?.type !== "keyDown") return false;
  const nurStrg = input.control && !input.alt && !input.shift && !input.meta;
  const nurAlt = input.alt && !input.control && !input.shift && !input.meta;
  const ohneAlles = !input.control && !input.alt && !input.shift && !input.meta;

  // Escape aus dem Vollbild. Steht zuerst, weil es die einzige Taste ohne
  // Zusatztaste ist - und die einzige, die auch dann greifen muss, wenn eine
  // Seite gerade alles ueberdeckt.
  if (input.key === "Escape" && ohneAlles && isContentFullscreen) {
    leaveContentFullscreen();
    return true;
  }

  // Vollbild. Ohne Anbieterseite bleibt es beim Fenster-Vollbild, das Electron
  // von Haus aus auf F11 legt - deshalb hier nichts tun und die Taste
  // durchlassen. Mit Anbieterseite dagegen muss es das Vollbild von ELFIX sein:
  // das bezieht Overlay und Bildflaeche mit ein, das andere nicht.
  if (input.key === "F11" && ohneAlles) {
    if (!isLiveView(activeView)) return false;
    // Derselbe Weg wie der Knopf auf der Fernbedienung: erst den Player, dann
    // das Fenster.
    vollbildUmschalten().catch(() => {});
    return true;
  }

  // Suche. Die Oberflaeche holt sie selbst nach vorn - sie weiss, was dabei zu
  // verbergen ist. Der Tastaturfokus muss aber von hier umgehaengt werden:
  // er liegt in der Anbieterseite, und ein Suchfeld ohne Fokus waere ein
  // Suchfeld, in das man erst klicken muss.
  if (nurStrg && input.key.toLowerCase() === "k") {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    if (isContentFullscreen) leaveContentFullscreen();
    mainWindow.webContents.send("tasten:befehl", "suche");
    mainWindow.webContents.focus();
    return true;
  }

  // Zurueck. Dieselbe Taste, die jeder Browser dafuer hat.
  if (nurAlt && input.key === "ArrowLeft") {
    if (!isLiveView(activeView) || !activeView.webContents.navigationHistory.canGoBack()) return false;
    activeView.webContents.navigationHistory.goBack();
    return true;
  }

  // Naechste Folge. Sie tut, was der Knopf im Bild tut - und rechnet dafuer
  // dieselbe Adresse aus, statt eine eigene Vorstellung davon zu haben, was als
  // Naechstes kommt.
  if (nurStrg && input.key === "ArrowRight") {
    if (input.isAutoRepeat) return true;
    const provider = activeProvider();
    if (!provider || !isLiveView(activeView)) return false;
    if (!episodeIdentity(activeView.webContents.getURL())) return false;
    naechsteFolgePerTaste(provider, activeView).catch(() => {});
    return true;
  }

  // Wofuer zaehlt das hier? Derselbe Wechsel wie ueber die Kopfzeile. Ohne
  // Mauszeiger gibt es keinen Punkt, an dem das Menue aufgehen koennte - dann
  // waehlt Electron selbst eine Stelle.
  if (input.control && input.shift && !input.alt && !input.meta
    && input.key.toLowerCase() === "w") {
    watchpartyKontextWechseln(null).catch(() => {});
    return true;
  }

  return false;
}

// Der Zweig fuer die Taste. Er darf nichts tun, wo es nichts zu tun gibt: eine
// Taste, die mitten in der Folge auf gut Glueck weiterschaltet, waere schlimmer
// als keine.
async function naechsteFolgePerTaste(provider, view) {
  const url = view.webContents.getURL();
  if (watchpartyNaechsteAusSeiteAnfordern(url)) return;
  const identity = episodeIdentity(url);
  if (!identity) return;
  const eintrag = favorites.find((favorite) => favorite.providerId === provider.id
    && episodeIdentity(favorite.url)?.key === identity.key);
  // Erst die Seite fragen - sie kennt ihre eigenen Folgenlinks -, dann die
  // eigenen Regeln darueber, was ueberhaupt als naechste Folge gelten darf.
  const ausDerSeite = await readNextEpisodeLink(view).catch(() => "");
  const ziel = nextEpisodeContinueUrl(url, ausDerSeite, eintrag, null);
  if (!ziel) {
    sendToast("Hier gibt es keine nächste Folge");
    return;
  }
  logNextEpisode(provider, "Tastenkuerzel ausgeloest");
  await playNextEpisode(provider, view, ziel);
}

async function playNextEpisode(provider, view, url) {
  if (!provider || !isLiveView(view)) {
    logNextEpisode(provider, "abgebrochen - keine lebende Ansicht");
    return;
  }
  // Gemeldet war: bei Attack on Titan landete der Knopf immer bei derselben
  // fremden Serie. Kein Wunder - das Ziel kommt aus der Anbieterseite zurueck,
  // ueber eine Konsolenzeile, und die stand jedem Skript dort offen. Was
  // hereinkommt, wird deshalb geprueft: dieselbe Serie, weiter vorn als die
  // laufende Folge. Alles andere wird nicht gefahren, sondern gemeldet.
  const laufende = view.webContents.getURL();
  const eintrag = favorites.find((favorite) => favorite.id === activeFavoriteId) || null;
  if (!darfNaechsteFolgeSein(url, laufende, eintrag)) {
    logNextEpisode(provider, `abgelehnt - ${kurzeUrl(url)} ist keine naechste Folge von `
      + `${kurzeUrl(laufende || eintrag?.url || "")}`);
    sendToast("Das war nicht die nächste Folge");
    return;
  }
  if (watchpartyNaechsteAusSeiteAnfordern(laufende)) return;
  logNextEpisode(provider, `Wechsel angefordert -> ${kurzeUrl(url)}`);
  nextEpisodePromptState.delete(provider.id);
  // Vorhang wie beim Weiterschauen, damit man das Laden der Folge nicht sieht.
  await beginAutostart(provider.id, naechsteFolgeLabel(provider, url), { snapshot: false });
  await navigateProvider(provider, url);
  logNextEpisode(provider, `Navigation angestossen, Seite zeigt gerade ${kurzeUrl(view.webContents.getURL())}`);
  scheduleProviderAutoplay(provider, activeView, {
    fullscreen: true,
    // Erst auf der Zielseite loslegen, und laenger dranbleiben: das Laden der
    // Folge frisst einen Teil des Zeitfensters.
    expectUrl: url,
    durationMs: 45000
  });
  logNextEpisode(provider, "Autoplay beauftragt (Vollbild an, 45s Fenster)");
}

/*
 * Die Beschriftung einer Folge - und seit dem eigenen Player auch die eines
 * Films.
 *
 * Der Eintrag wird ueber die Folgenidentitaet gesucht. Ein Film hat keine, und
 * genau daran hing ein Fehler, den man erst am laufenden Bild sieht: verglichen
 * wurde `episodeIdentity(favorit.url)?.key === identity?.key`, und bei einem
 * Film sind beide Seiten `undefined`. Damit passte der ERSTE Film dieses
 * Anbieters auf jeden anderen - ueber "Prey" stand "Inception", ueber jedem
 * Film derselbe fremde Titel.
 *
 * Deshalb zwei Wege: eine Folge ueber ihre Identitaet, ein Film ueber seine
 * Adresse. Und findet sich gar nichts, wird der Titel aus der Adresse gelesen
 * statt "Naechste Folge" zu behaupten - der Player zeigt ihn als Ueberschrift,
 * und dort waere das schlicht falsch.
 */
/*
 * Der Eintrag zu einer Adresse.
 *
 * Eine Folge wird ueber ihre Identitaet gefunden, ein Film ueber seine
 * Adresse. Das ist keine Feinheit: `episodeIdentity` gibt bei einem Film
 * `null` zurueck, und wer dann `identity?.key` mit `identity?.key` vergleicht,
 * vergleicht `undefined` mit `undefined` - womit der ERSTE Film dieses
 * Anbieters auf jeden anderen passt. Genau so stand ueber "Prey" der Titel
 * "Inception", und dieselbe Zeile stand an zwei Stellen.
 */
function favoritZuAdresse(provider, url) {
  const identity = episodeIdentity(url);
  return favorites.find((favorite) => {
    if (favorite.providerId !== provider?.id) return false;
    if (identity) return episodeIdentity(favorite.url)?.key === identity.key;
    return normalizeFavoriteUrl(favorite.url) === normalizeFavoriteUrl(url);
  }) || null;
}

function naechsteFolgeLabel(provider, url) {
  const identity = episodeIdentity(url);
  const eintrag = favoritZuAdresse(provider, url);
  const titel = cleanBaseMediaTitle(eintrag?.title || "", url)
    || cleanTitle(titelAusSlug(mediaSlugFromUrl(url)) || "");
  const folge = identity
    ? (identity.season > 0 ? `Staffel ${identity.season} Folge ${identity.episode}` : `Folge ${identity.episode}`)
    : "";
  return [titel, folge].filter(Boolean).join(" · ") || "Nächste Folge";
}

function kurzeUrl(url) {
  try {
    const ziel = new URL(String(url || ""));
    return ziel.host + ziel.pathname;
  } catch {
    return String(url || "(leer)");
  }
}

function logNextEpisode(provider, text) {
  const zeit = new Date().toLocaleTimeString("de-DE");
  console.log(`[ELFIX FOLGE] ${zeit} | ${provider?.name || "?"} | ${text}`);
}

async function readBestMediaProgress(view, script) {
  const samples = await executeJavaScriptInMediaFrames(view, script);
  const valid = samples
    .filter((item) => item && isValidMediaProgress(item))
    .sort((left, right) => {
      if (left.playedSeconds !== right.playedSeconds) return right.playedSeconds - left.playedSeconds;
      if (left.ended !== right.ended) return left.ended ? -1 : 1;
      if (left.paused !== right.paused) return left.paused ? 1 : -1;
      return right.area - left.area;
    });
  return valid[0] || null;
}

async function executeJavaScriptInMediaFrames(view, script, nurHauptframe = false) {
  if (!isLiveView(view)) return [];
  const frames = [];
  const collectFrames = (frame) => {
    if (!frame || frames.includes(frame)) return;
    frames.push(frame);
    if (!nurHauptframe) for (const child of frame.frames || []) collectFrames(child);
  };
  collectFrames(view.webContents.mainFrame);

  // Ein Frame, der waehrend der Ausfuehrung neu geladen oder verworfen wird,
  // loest sein Versprechen nie ein. Ohne Zeitlimit haengt der ganze Durchlauf
  // und damit auch der Autoplay nach einem Folgenwechsel.
  const mitZeitlimit = (versprechen) => Promise.race([
    versprechen,
    new Promise((resolve) => { setTimeout(() => resolve(null), FRAME_SCRIPT_TIMEOUT_MS); })
  ]);

  if (!frames.length) {
    const sample = await mitZeitlimit(view.webContents.executeJavaScript(script, true).catch(() => null));
    return sample ? [sample] : [];
  }

  // userGesture muss mit: play() ohne Stummschaltung und requestFullscreen() verlangen
  // eine "transient user activation", die ein Script ohne dieses Flag nicht mitbringt.
  const samples = await Promise.all(frames.map((frame) => (
    typeof frame.executeJavaScript === "function"
      ? mitZeitlimit(frame.executeJavaScript(script, true).catch(() => null))
      : Promise.resolve(null)
  )));
  return samples.filter(Boolean);
}

function installAniWorldImageFix(provider, view) {
  if (!provider || !isLiveView(view) || !isAniWorldProvider(provider)) return;
  // Der Quelltext steht in ./bildnachreichung - dort laesst er sich fahren.
  view.webContents.executeJavaScript(bildnachreichung.nachreichSkript(), true).catch(() => {});
}

function isLiveView(view) {
  return Boolean(view && view.webContents && !view.webContents.isDestroyed());
}

function scheduleFavoriteMetadataRefresh(providerId, view) {
  for (const delay of [900, 2200, 4200]) {
    setTimeout(() => {
      if (!isLiveView(view)) return;
      updateActiveFavoriteTitle(providerId, view);
    }, delay);
  }
}

function installStoPlayerFix(provider, view) {
  if (!provider || !isLiveView(view)) return;
  const name = String(provider.name || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider.startUrl).toLowerCase();
  if (!(name.includes("s.to") || host === "s.to" || host.endsWith(".s.to") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host))) return;

  view.webContents.executeJavaScript(`(() => {
    if (window.__elflixStoPlayerFixV2) return;
    window.__elflixStoPlayerFixV2 = true;

    function textOf(node) {
      return String(node && (node.innerText || node.textContent) || "").replace(/\\s+/g, " ").trim();
    }
    function visible(node) {
      if (!node) return false;
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return rect.width > 20 && rect.height > 20 && rect.bottom > 0 && rect.right > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
    }
    function removeBrokenPrepareModal() {
      for (const node of Array.from(document.querySelectorAll("dialog,section,aside,div"))) {
        const text = textOf(node).toLowerCase();
        if (!text.includes("video wird vorbereitet") && !text.includes("das hat leider nicht geklappt")) continue;
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (style.position === "fixed" || style.position === "absolute" || rect.width > 300) {
          node.remove();
        }
      }
    }
    function hasPlayerMedia(box) {
      return Boolean(box && Array.from(box.querySelectorAll("iframe,video")).some((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 120 && rect.height > 80;
      }));
    }
    function findPlayerBox() {
      const nodes = Array.from(document.querySelectorAll("main div,section,article,div"));
      let best = null;
      let bestScore = 0;
      for (const node of nodes) {
        if (!visible(node)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < innerWidth * 0.42 || rect.height < 220) continue;
        if (rect.top < 70 || rect.top > innerHeight * 0.72) continue;
        const text = textOf(node).toLowerCase();
        if (/das schauen andere|kommentare|staffeln:|episoden:|registrieren|anmelden/.test(text)) continue;
        let score = rect.width * rect.height;
        if (/deutsch|voe|spielen|player|stream/.test(text)) score += 400000;
        if (rect.left > innerWidth * 0.72) score -= 900000;
        if (score > bestScore) {
          bestScore = score;
          best = node;
        }
      }
      return best;
    }
    function clickHoster() {
      const candidates = Array.from(document.querySelectorAll("a,button,li,div,span")).filter((node) => {
        if (!visible(node)) return false;
        const text = textOf(node).toLowerCase();
        const cls = String((node.className || "") + " " + (node.id || "")).toLowerCase();
        return /\\bvoe\\b|hoster|language|deutsch|episode/.test(text + " " + cls);
      });
      const target = candidates.find((node) => /\\bvoe\\b/i.test(textOf(node))) || candidates[0];
      if (target) {
        try { target.scrollIntoView({ block: "center", inline: "center" }); } catch (_) {}
        for (const type of ["pointerdown", "mousedown", "mouseup", "click"]) {
          try { target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window })); } catch (_) {}
        }
      }
    }
    function clickPlayer(box) {
      const media = box && box.querySelector("video");
      if (media) {
        try {
          const result = media.play();
          if (result && result.catch) result.catch(() => {});
          return;
        } catch (_) {}
      }
      const target = box && (box.querySelector("iframe") || box);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      for (const type of ["pointerdown", "mousedown", "mouseup", "click"]) {
        try { target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y })); } catch (_) {}
      }
    }
    function keepStoPlayerClean() {
      const oldButton = document.querySelector(".__elflix-sto-play");
      if (oldButton) oldButton.remove();
    }
    keepStoPlayerClean();
    setInterval(keepStoPlayerClean, 900);
  })()`, true).catch(() => {});
}

function applyBrowserBounds() {
  // Der eigene Player liegt ueber der Anbieteransicht und teilt ihren Platz -
  // auch dann, wenn es gerade gar keine Anbieteransicht gibt.
  spielerLageSetzen();
  if (menschentorFenster && isLiveView(menschentorFenster.view)) {
    menschentorFensterPositionieren(menschentorFenster.view);
    return;
  }
  if (!isLiveView(activeView) || !mainWindow) return;
  if (pendingAutostart) {
    // Waehrend des Autostarts laeuft die View ganz normal sichtbar - nur der
    // Vorhang liegt davor. Versteckt (abgehaengt oder komplett verdeckt) wuerde
    // Chromium sie drosseln und der Player kaeme nicht voran.
    const [width, height] = mainWindow.getContentSize();
    activeView.setBounds({ x: 0, y: 0, width, height });
    return;
  }
  if (isContentFullscreen) {
    const [width, height] = mainWindow.getContentSize();
    activeView.setBounds({ x: 0, y: 0, width, height });
    return;
  }

  const size = mainWindow.getContentSize();
  const bounds = {
    x: clamp(browserBounds.x, 0, size[0]),
    y: clamp(browserBounds.y, 0, size[1]),
    width: clamp(browserBounds.width, 1, size[0]),
    height: clamp(browserBounds.height, 1, size[1])
  };
  activeView.setBounds(bounds);
}

function hideActiveViewForOverlay() {
  if (!mainWindow || !activeView || !activeProviderId) return;
  if (attachedProviderViews.has(activeProviderId)) {
    mainWindow.contentView.removeChildView(activeView);
    attachedProviderViews.delete(activeProviderId);
  }
}

function restoreActiveViewAfterOverlay() {
  if (!mainWindow || !activeView || !activeProviderId) return;
  // Im Direktbetrieb gibt es nichts wiederherzustellen: die Anbieteransicht war
  // nie zu sehen. Wer die Einstellungen zumacht, soll nicht ploetzlich auf
  // einer Anbieterseite stehen.
  if (direktModus(activeView.webContents.getURL())) {
    spielerLageSetzen();
    return;
  }
  if (!attachedProviderViews.has(activeProviderId)) {
    mainWindow.contentView.addChildView(activeView);
    attachedProviderViews.add(activeProviderId);
  }
  applyBrowserBounds();
}

// Der Player laeuft waehrend des Autostarts ganz normal sichtbar weiter - davor
// liegt nur ein Vorhang mit einem Standbild der Oberflaeche. Alles andere
// (abhaengen, verschieben, komplett verdecken) macht die Seite fuer Chromium
// unsichtbar und drosselt sie auf ~1 Timer-Tick pro Sekunde ohne jedes Frame.
async function beginAutostart(providerId, title, options = {}) {
  // Im Direktbetrieb gibt es nichts, worauf dieser Vorhang warten koennte: die
  // Wiedergabe faengt nicht in der Anbieteransicht an, sondern im eigenen
  // Player - und der bringt seine eigene Anzeige mit. Ein Vorhang, der auf ein
  // Ereignis wartet, das nie kommt, bliebe bis zum Zeitlimit stehen.
  //
  // Gefragt wird nach dem Anbieter und nicht nach der offenen Adresse: hier
  // steht die Ansicht noch auf der vorigen Seite. Auf YouTube laeuft alles
  // weiter wie bisher, also auch der Vorhang.
  if (direktModus(providers.find((item) => item.id === providerId)?.startUrl || "")) return;
  // Bewusst ohne finishAutostart(): ein zweiter Klick waehrend des Startens soll
  // weder umschalten noch den Vorhang kurz aufziehen.
  if (pendingAutostart) clearTimeout(pendingAutostart.timer);
  pendingAutostart = {
    providerId,
    startedAt: Date.now(),
    // Der Ladebalken. Er zaehlt keine Zeit hoch, sondern die Schritte, die die
    // Kette wirklich hinter sich hat - dieselbe Tabelle, die das Telefon
    // benutzt (src/startphasen.js).
    lauf: startphasen.starten({
      titel: title,
      stelle: Number(options.stelle) || 0,
      jetzt: Date.now()
    }),
    timer: setTimeout(() => handleAutostartTimeout(providerId), AUTOSTART_REVEAL_TIMEOUT_MS)
  };
  await showAutostartCurtain(title, options).catch(() => {});
  applyBrowserBounds();
}

/**
 * Einen Schritt an den Vorhang melden.
 *
 * <p>Still, wenn keiner liegt. Rueckwaerts geht es nicht - das entscheidet das
 * geteilte Modul, nicht diese Stelle.
 */
function autostartPhase(name) {
  if (!pendingAutostart || !pendingAutostart.lauf) return;
  const schritt = startphasen.melden(pendingAutostart.lauf, name, Date.now());
  if (!schritt.geaendert || !curtainView || curtainView.webContents.isDestroyed()) return;
  const nutzlast = JSON.stringify({ text: schritt.text, anteil: schritt.anteil });
  curtainView.webContents
    .executeJavaScript(`window.__elfixPhase && window.__elfixPhase(${nutzlast})`, true)
    .catch(() => {});
}

async function showAutostartCurtain(title, options = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  removeAutostartCurtain();

  let snapshot = "";
  // Beim Folgenwechsel kein Standbild: die Oberflaeche dahinter zeigt die
  // Startseite, waehrend man gerade im Player sitzt - das waere ein Bruch.
  if (options.snapshot !== false) {
    try {
      const image = await mainWindow.webContents.capturePage();
      if (!image.isEmpty()) {
        fs.mkdirSync(CURTAIN_DIR, { recursive: true });
        fs.writeFileSync(path.join(CURTAIN_DIR, "shell.png"), image.toPNG());
        snapshot = `<img src="shell.png" alt="">`;
      }
    } catch {
      // Ohne Standbild bleibt der Vorhang einfach dunkel.
    }
  }

  fs.mkdirSync(CURTAIN_DIR, { recursive: true });
  fs.writeFileSync(path.join(CURTAIN_DIR, "curtain.html"), `<!doctype html>
<meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #070a10; }
  img { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .badge {
    position: fixed; left: 50%; bottom: 54px; transform: translateX(-50%);
    width: min(520px, 76vw);
    padding: 16px 22px 18px; border-radius: 18px;
    background: rgba(8, 12, 20, 0.88); color: #fff; box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
    font: 800 15px/1.3 system-ui, sans-serif;
  }
  .titel { display: block; }
  /* Der Balken zeigt Schritte und keine Zeit: er springt, wenn wirklich etwas
     geschehen ist, und steht sonst still. Der Uebergang ist nur dafuer da,
     dass ein Sprung nicht als Ruck erscheint. */
  .balken {
    margin-top: 12px; height: 6px; border-radius: 999px;
    background: rgba(255, 255, 255, 0.16); overflow: hidden;
  }
  .balken > i {
    display: block; height: 100%; width: 0; border-radius: 999px;
    background: #3D92FF; transition: width 320ms ease;
  }
  .phase {
    display: block; margin-top: 10px;
    font: 600 13px/1.3 system-ui, sans-serif; color: rgba(255, 255, 255, 0.68);
  }
</style>
${snapshot}
<div class="badge">
  <span class="titel">${escapeHtmlText(title || "Wiedergabe")}</span>
  <div class="balken"><i id="balken"></i></div>
  <span class="phase" id="phase">Folge wird geöffnet</span>
</div>
<script>
  window.__elfixPhase = (schritt) => {
    try {
      document.getElementById("balken").style.width = Math.round((schritt.anteil || 0) * 100) + "%";
      document.getElementById("phase").textContent = String(schritt.text || "");
    } catch (_) {}
  };
  window.__elfixPhase({ text: "Folge wird geöffnet", anteil: ${startphasen.anteil(startphasen.ERSTE)} });
</script>`);

  const view = new WebContentsView({ webPreferences: { contextIsolation: true, sandbox: true } });
  // Ohne das ist eine frische View bis zum ersten Paint weiss - das war der
  // Blitzer beim Aufziehen des Vorhangs.
  view.setBackgroundColor(VIEW_BACKGROUND_COLOR);
  curtainView = view;
  try {
    view.webContents.on("input-event", (_event, input) => {
      if (input.type === "mouseDown" || (input.type === "keyDown" && input.key === "Escape")) {
        finishAutostart("abgebrochen");
      }
    });
  } catch {
    // Aelteres Electron ohne input-event: dann bleibt nur das Zeitlimit.
  }
  // Erst laden, dann einhaengen: so ist der Inhalt beim ersten Frame schon da.
  await view.webContents.loadFile(path.join(CURTAIN_DIR, "curtain.html")).catch(() => {});
  if (curtainView !== view) return;
  raiseAutostartCurtain();
}

// Der Vorhang muss nach der Provider-View eingehaengt werden, sonst liegt er
// darunter. Ein zweites addChildView schiebt ihn wieder nach oben.
function raiseAutostartCurtain() {
  if (!curtainView || !mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  mainWindow.contentView.addChildView(curtainView);
  // 1px oben frei lassen: bei vollstaendiger Ueberdeckung gilt die Player-View
  // als unsichtbar und wird gedrosselt (gemessen: 2 statt 20 Timer-Ticks, 0 Frames).
  curtainView.setBounds({ x: 0, y: 1, width, height: Math.max(1, height - 1) });
}

function escapeHtmlText(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function removeAutostartCurtain() {
  if (!curtainView) return;
  const view = curtainView;
  curtainView = null;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.contentView.removeChildView(view);
  }
  try {
    view.webContents.close();
  } catch {
    // Bereits geschlossen.
  }
}

function handleAutostartTimeout(providerId) {
  if (!pendingAutostart || pendingAutostart.providerId !== providerId) return;
  const request = providerAutoplayRequests.get(providerId);
  if (request?.sawPlayback && !pendingAutostart.extended) {
    // Der Player laeuft schon, nur das Vollbild fehlt noch: kurz nachfassen,
    // statt mitten im Start umzuschalten.
    pendingAutostart.extended = true;
    pendingAutostart.timer = setTimeout(() => finishAutostart("zeitlimit"), AUTOSTART_EXTRA_WAIT_MS);
    return;
  }
  finishAutostart("zeitlimit");
}

function finishAutostart(reason) {
  if (!pendingAutostart) return;
  if (reason === "bereit" || reason === "laeuft") autostartPhase("laeuft");
  clearTimeout(pendingAutostart.timer);
  const seconds = ((Date.now() - pendingAutostart.startedAt) / 1000).toFixed(1);
  console.log(`[ELFIX AUTOSTART] umgeschaltet nach ${seconds}s (${reason})`);
  pendingAutostart = null;
  removeAutostartCurtain();
  applyBrowserBounds();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("app:autostart-done", { reason });
  }
}

function setOverlayOpen(reason, isOpen) {
  if (isOpen) {
    overlayReasons.add(reason);
  } else {
    overlayReasons.delete(reason);
  }

  if (overlayReasons.size > 0) {
    hideActiveViewForOverlay();
  } else {
    restoreActiveViewAfterOverlay();
  }
  // Der eigene Player ist keine Anbieteransicht und haengt deshalb nicht an
  // activeView - er wird eigens zu- und wieder aufgedeckt.
  spielerLageSetzen();
}

// Was ueber dem eigenen Player liegen muss. Bis 2.0.85 verbarg eine
// Ueberlagerung nur die Anbieteransicht: wer bei laufender Folge den
// Rueckblick oeffnete, sah dessen Fortschrittsstriche und das Schliessen-Kreuz
// um einen Player herum, der mitten darauf lag (7.12.2026). "shell" steht
// nicht dabei - das ist der Bild-im-Bild-Betrieb, und dort ist der Player
// ohnehin klein.
function spielerVerdeckt() {
  return overlayReasons.has("settings") || overlayReasons.has("wrapped");
}

function pauseActivePlayback(mute) {
  if (spielerLauf && spielerBefehl({ tun: "fern", befehl: "pause" })) return;
  if (activeView) {
    pauseViewPlayback(activeView, mute);
  }
}

function pauseViewPlayback(view, mute) {
  if (!isLiveView(view)) return;
  view.webContents.executeJavaScript(
    "document.querySelectorAll('video, audio').forEach((media) => { try { media.pause(); } catch (_) {} });",
    true
  ).catch(() => {});
  view.webContents.setAudioMuted(Boolean(mute));
}

async function pauseProviderForSwitch(providerId, view, mute) {
  if (!providerId || !isLiveView(view)) return;
  const provider = providers.find((item) => item.id === providerId);
  if (provider) await syncViewMediaProgress(provider, view, "pause");
  // Erst melden, dann schliessen: der Takt oben traegt die letzten Sekunden
  // noch ein, bevor die Sitzung zugemacht wird.
  sitzungenSchliessen(providerId);
  const wasPlaying = await view.webContents.executeJavaScript(
    `(() => {
      let playing = false;
      for (const media of document.querySelectorAll("video, audio")) {
        try {
          if (!media.paused && !media.ended && media.readyState > 1) playing = true;
          media.pause();
        } catch (_) {}
      }
      return playing;
    })()`,
    true
  ).catch(() => false);
  providerResumeState.set(providerId, Boolean(wasPlaying));
  view.webContents.setAudioMuted(Boolean(mute));
}

function resumeProviderAfterSwitch(providerId, view) {
  if (!providerId || !isLiveView(view)) return;
  view.webContents.setAudioMuted(false);
  if (!providerResumeState.get(providerId)) return;
  providerResumeState.delete(providerId);
  view.webContents.executeJavaScript(
    `(() => {
      const media = Array.from(document.querySelectorAll("video, audio"))
        .find((item) => {
          try { return item.paused && !item.ended && item.readyState > 1; } catch (_) { return false; }
        });
      if (media) {
        try {
          media.muted = false;
          const result = media.play();
          if (result && typeof result.catch === "function") result.catch(() => {});
        } catch (_) {}
      }
    })()`,
    true
  ).catch(() => {});
}

async function reloadAllProviderViews() {
  const provider = activeProvider();
  const currentUrl = isLiveView(activeView) ? activeView.webContents.getURL() : "";
  const target = provider && !shouldBlockProviderNavigation(currentUrl, provider)
    ? currentUrl
    : provider?.lastUrl || provider?.startUrl || "";

  for (const [providerId, view] of providerViews.entries()) {
    stopMediaProgressPolling(providerId);
    if (mainWindow && attachedProviderViews.has(providerId)) {
      mainWindow.contentView.removeChildView(view);
    }
    if (isLiveView(view)) {
      view.webContents.close();
    }
  }
  folgenWerkbaenkeSchliessen();
  providerViews.clear();
  webContentsProvider.clear();
  attachedProviderViews.clear();
  providerResumeState.clear();
  activeView = null;

  if (settings.browser?.cacheMode === "aggressive") {
    await clearBrowserDataPreservingLogin();
  }

  if (provider) {
    await navigateProvider(provider, target || provider.startUrl);
  } else {
    sendActiveState();
  }

  sendToast("Browserdaten gelöscht und alles neu geladen");
}

function enterContentFullscreen() {
  if (!mainWindow) return;
  // Ohne Anbieteransicht bleibt trotzdem etwas gross zu machen, solange der
  // eigene Player laeuft: er ist selbst das Bild. Genau so steht es nach einem
  // Mini-Player-Lauf da - enterHomeMode() hat die Anbieteransicht fuers
  // Stoebern abgegeben. Ein Abbruch hier liess den Vollbildknopf des Players
  // danach ins Leere laufen.
  if (!isLiveView(activeView) && !spielerImVordergrund()) return;
  isContentFullscreen = true;
  installContentFullscreenExitOverlay(activeView);
  mainWindow.setFullScreen(true);
  sendFullscreenState();
  applyBrowserBounds();
}

function markContentFullscreen(enabled) {
  isContentFullscreen = Boolean(enabled);
  if (enabled && isLiveView(activeView)) installContentFullscreenExitOverlay(activeView);
  sendFullscreenState();
  applyBrowserBounds();
}

function installContentFullscreenExitOverlay(view) {
  if (!isLiveView(view)) return;
  view.webContents.executeJavaScript(`(() => {
    const existing = document.querySelector("#__elfixFullscreenExit");
    if (existing) return;
    const button = document.createElement("button");
    button.id = "__elfixFullscreenExit";
    button.type = "button";
    button.title = "Vollbild verlassen";
    button.setAttribute("aria-label", "Vollbild verlassen");
    button.textContent = "↙";
    Object.assign(button.style, {
      position: "fixed",
      top: "16px",
      right: "16px",
      zIndex: "2147483647",
      width: "46px",
      height: "46px",
      border: "0",
      borderRadius: "16px",
      background: "rgba(8, 12, 20, 0.82)",
      color: "#fff",
      fontSize: "22px",
      fontWeight: "900",
      boxShadow: "0 12px 38px rgba(0,0,0,.42)",
      cursor: "pointer",
      pointerEvents: "auto"
    });
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }, true);
    document.documentElement.appendChild(button);
  })()`, true).catch(() => {});
}

function scheduleProviderAutoplay(provider, view, options = {}) {
  if (!provider || !isLiveView(view)) return null;
  // Im Direktbetrieb faengt die Wiedergabe im eigenen Player an. Diese Runde
  // sucht dagegen in der Anbieterseite nach einem Video, klickt
  // Ueberlagerungen weg und wartet auf Bild - alles an einer Seite, die
  // niemand sieht und in der nichts laufen soll.
  if (direktModus(provider.startUrl || "")) return null;
  stopAutoplayRequest(provider.id);
  const request = {
    ...options,
    startedAt: Date.now(),
    until: Date.now() + sanitizePositiveNumber(options.durationMs || 26000)
  };
  providerAutoplayRequests.set(provider.id, request);
  autoplayConsoleLogState.delete(provider.id);
  // Gleichmaessig kurz statt wachsender Abstaende: mit dem alten Raster lagen am
  // Ende 5s zwischen zwei Pruefungen - so lange lief das Video schon, bevor der
  // Start erkannt wurde und das Vollbild ausgeloest hat.
  request.timer = setInterval(() => {
    // Ablauf zuerst pruefen: sonst laeuft der Timer weiter, wenn zwischendurch
    // ein anderer Anbieter aktiv wird und resume...() frueh aussteigt.
    const current = providerAutoplayRequests.get(provider.id);
    if (!current || Date.now() > current.until) {
      stopAutoplayRequest(provider.id);
      return;
    }
    if (!isLiveView(view) || activeView !== view) return;
    resumePendingProviderAutoplay(provider, view);
  }, AUTOPLAY_POLL_MS);
  setTimeout(() => {
    if (isLiveView(view) && activeView === view) resumePendingProviderAutoplay(provider, view);
  }, 250);
  return request;
}

// Wann zuletzt eine manuelle Bestaetigung erkannt wurde. Der Zeitpunkt zaehlt
// gleich zweimal: er verlaengert das Autostart-Fenster und er entscheidet, ob
// ein gleich danach aufspringendes Fenster zur Wiedergabe gehoert. ELFIX klickt
// oder sendet dabei nichts; die serverseitige Freigabe bleibt Sache der Seite.
const torKlickZeit = new Map();
const TOR_NACHLAUF_MS = 8000;

// Den Beobachter in das Hauptdokument des Anbieters einhaengen. Das Fenster
// gehoert der Anbieterseite, nicht dem Hoster-Rahmen.
//
// Der Aufruf ist absichtlich billig und wiederholbar: steht das Skript schon,
// prueft es nur nach; sonst haengt es sich ein. Deshalb darf es sowohl bei
// dom-ready als auch in jeder Autoplay-Runde kommen - ersetzt die Seite ihr
// documentElement, ist der Beobachter beim naechsten Mal wieder da.
function torBeobachterEinhaengen(provider, view) {
  if (!provider || !isLiveView(view)) return Promise.resolve("");
  if (direktModus(provider.startUrl || "") || istFreierAnbieter(provider)) return Promise.resolve("");
  return view.webContents.executeJavaScript(verifizierungstor.torScript(), true)
    .catch(() => "")
    .then((ergebnis) => {
      torMeldungVerarbeiten(provider, String(ergebnis || ""));
      return String(ergebnis || "");
    });
}

function pruefeVerifizierungsTor(provider, request, view) {
  if (!request || request.sawPlayback || request.torLaeuft) return;
  request.torLaeuft = true;
  torBeobachterEinhaengen(provider, view).then(() => {
    request.torLaeuft = false;
  });
}

// Eine Meldung des Beobachters - egal ob als Rueckgabe oder ueber die Konsole.
function torMeldungVerarbeiten(provider, meldung) {
  if (!provider || !meldung) return;
  const request = providerAutoplayRequests.get(provider.id);
  if (meldung === "tor-frei" && request?.torWartet) {
    request.torWartet = false;
    request.until = Date.now() + 25000;
    request.startedAt = Date.now();
  }
  if (meldung.startsWith("tor-gewartet:") || meldung.startsWith("tor-fehler:")) {
    if (request && !request.torWartet) {
      request.torWartet = true;
      request.until = Date.now() + MENSCHENTOR_FRIST_MS;
      finishAutostart("bestaetigung");
    }
    logNextEpisode(provider, `Vorbereitungsfenster: ${meldung.slice(meldung.indexOf(":") + 1)}`);
    return;
  }
  if (!meldung.startsWith("tor-bestaetigt:")) return;

  torKlickZeit.set(provider.id, Date.now());
  logNextEpisode(provider, `Vorbereitungsfenster manuell bestaetigt (${meldung.slice(16)})`);

  // Cloudflare verarbeitet die manuelle Bestaetigung jetzt selbst. Laeuft
  // gerade ein Autostart, darf dessen Zeitfenster dabei nicht auslaufen.
  if (request && !request.torVerlaengert) {
    request.torVerlaengert = true;
    request.until = Math.max(request.until, Date.now() + 25000);
    request.startedAt = Date.now();
  }
}

// Hat der Nutzer beziehungsweise der Autostart gerade das Vorbereitungsfenster
// bestaetigt? Dann ist ein Fenster, das sich unmittelbar danach oeffnet, der
// Stream und nicht die uebliche Werbung.
function istTorNachlauf(provider) {
  const zeit = torKlickZeit.get(provider?.id);
  return Boolean(zeit) && Date.now() - zeit < TOR_NACHLAUF_MS;
}

function stopAutoplayRequest(providerId, erwartet = null) {
  const request = providerAutoplayRequests.get(providerId);
  if (erwartet && request !== erwartet) return false;
  if (request?.timer) clearInterval(request.timer);
  providerAutoplayRequests.delete(providerId);
  return Boolean(request);
}

function resumePendingProviderAutoplay(provider, view) {
  const request = providerAutoplayRequests.get(provider?.id);
  if (!request || !provider || !isLiveView(view) || activeView !== view) return;
  if (Date.now() > request.until) {
    stopAutoplayRequest(provider.id);
    finishAutostart("abgelaufen");
    return;
  }
  // Nach einem Folgenwechsel steht kurz noch die alte Seite. Ohne diese Sperre
  // startet der erste Versuch das gerade beendete Video neu, wertet das als
  // Erfolg und verbraucht den Auftrag, bevor die neue Folge geladen ist.
  if (request.expectUrl) {
    const aktuell = view.webContents.getURL();
    const angekommen = isExpectedEpisodePage(aktuell, request.expectUrl);
    if (!angekommen && Date.now() - request.startedAt < 12000) {
      // Eine Weiterleitung kann die Adresse veraendern - dann nach kurzer Zeit
      // trotzdem starten, statt gar nichts mehr zu tun.
      if (!request.warteGemeldet) {
        request.warteGemeldet = true;
        logNextEpisode(provider, `warte auf Zielseite ${kurzeUrl(request.expectUrl)} - offen ist noch ${kurzeUrl(aktuell)}`);
      }
      return;
    }
    logNextEpisode(provider, angekommen
      ? `Zielseite erreicht (${kurzeUrl(aktuell)}) - Autoplay startet`
      : `Zielseite nach 12s nicht erkannt (offen: ${kurzeUrl(aktuell)}) - Autoplay startet trotzdem`);
    request.expectUrl = "";
    autostartPhase("hoster");
  }
  // Erst die Fassung, dann der Hoster. Die Anbieterseite zeigt nur die Hoster
  // der gewaehlten Fassung; ein Klick davor traefe die, die gerade noch
  // dasteht - und das ist beim Anbieter meistens Deutsch.
  const fassungBis = fassungWartet.get(provider.id) || 0;
  if (Date.now() < fassungBis) return;
  if (fassungBis) fassungWartet.delete(provider.id);

  // Steht das Vorbereitungsfenster im Weg? Dahinter entsteht das <video> erst -
  // ohne diesen Schritt sucht der Autostart die ganze Zeit einen Player, den es
  // noch gar nicht gibt, und laeuft in sein Zeitfenster.
  pruefeVerifizierungsTor(provider, request, view);
  if (request.torWartet) return;

  // Zeitgebunden statt nur boolesch: bleibt ein Durchlauf haengen, war der
  // Autoplay danach dauerhaft blockiert.
  if (request.busy && Date.now() < (request.busyUntil || 0)) return;
  request.busy = true;
  request.busyUntil = Date.now() + FRAME_SCRIPT_TIMEOUT_MS + 3000;
  // Ohne expectUrl gibt es die Meldung oben nicht - dann faengt der Player hier
  // an, und der Balken gehoert an dieselbe Stelle.
  autostartPhase("hoster");
  const nurVorbereiten = request.preparePaused === true;
  startPlaybackInView(view, { mode: nurVorbereiten ? "prepare" : "play" }).then((results) => {
    // Ein spaeter Ruecklauf gehoert nur zu genau diesem Auftrag. Sonst koennte
    // er einen inzwischen neu gestarteten Autostart desselben Providers
    // stoppen oder dessen Status ueberschreiben.
    if (providerAutoplayRequests.get(provider.id) !== request) return;
    request.busy = false;
    const values = Array.isArray(results) ? results : [];
    logAutoplayAttempt(provider, request, values);
    const isPrepared = values.some((value) => /video-prepared/i.test(String(value || "")));
    if (nurVorbereiten && isPrepared) {
      request.sawPlayback = true;
      stopAutoplayRequest(provider.id);
      return;
    }
    const isPlaying = values.some((value) => /(?:video-counting|video-playing|video-started)/i.test(String(value || "")));
    if (!isPlaying) {
      const warming = values.some((value) => /video-warming/i.test(String(value || "")));
      const clickedOverlay = values.some((value) => /overlay-geklickt/i.test(String(value || "")));
      // Der Player ist gefunden und wird angefasst - das ist mehr als "die
      // Seite laedt" und weniger als "es laeuft".
      if (warming || clickedOverlay) autostartPhase("spieler");
      if (clickedOverlay) request.lastClickAt = Date.now();
      // Die Notfall-Koordinate kann einen vorhandenen Player umschalten. Beim
      // Vorbereiten bleiben wir bei den gezielten Knopf-/Overlay-Klicks des
      // Skripts, damit daraus kein spaetes play() wird.
      if (!nurVorbereiten && !warming && !clickedOverlay) clickPlayerCenterIfStalled(provider, request, view);
      return;
    }

    request.sawPlayback = true;
    // Es laeuft. Was jetzt noch fehlt, ist das Vollbild - und wo ein
    // gespeicherter Stand mitgereist ist, war der Sprung dorthin der Schritt
    // davor.
    autostartPhase("stelle");
    autostartPhase("vollbild");
    if (request.fullscreen) {
      // Nur einmal pro Anfrage: sonst zieht ein spaeterer Retry den Nutzer
      // zurueck ins Vollbild, nachdem er es selbst verlassen hat.
      request.fullscreen = false;
      // Erst wenn Vollbild durch ist, wird zum Player umgeschaltet.
      enterPlayerFullscreen(provider, request, view)
        .catch(() => {})
        .then(() => finishAutostart("bereit"));
    } else {
      finishAutostart("laeuft");
    }
    if (values.some((value) => /video-counting/i.test(String(value || "")))) {
      stopAutoplayRequest(provider.id);
    }
  }).catch(() => {
    if (providerAutoplayRequests.get(provider.id) === request) request.busy = false;
  });
}

// Bewusst ohne mainWindow.setFullScreen(): das Vollbild soll genau das sein, was
// der Vollbild-Knopf im Player macht. Die Fenster-/Bounds-Anpassung uebernimmt
// danach das "enter-html-full-screen"-Event ueber markContentFullscreen().
async function enterPlayerFullscreen(provider, request, view) {
  // YouTube geht einen eigenen Weg und faellt bewusst nicht in den allgemeinen
  // zurueck. Dessen Notfallpfad zieht das groesste iframe der Seite ins
  // Vollbild - bei YouTube ist das ein unsichtbarer Anmelde-Rahmen von
  // accounts.google.com, und dann war "alles" im Vollbild statt des Players.
  if (youtube.istYoutubeUrl(view.webContents.getURL())) {
    await enterYoutubeFullscreen(provider, request, view);
    return;
  }

  const buttonPass = await startPlaybackInView(view, { mode: "fullscreen" }).catch(() => []);
  const marks = Array.isArray(buttonPass) ? buttonPass : [];
  logAutoplayAttempt(provider, request, marks);
  // Nur warten, wenn ueberhaupt etwas ausgeloest wurde - hat der Player keinen
  // eigenen Knopf, waere die Wartezeit reine Verzoegerung.
  const triggered = marks.some((value) => /vollbild-knopf-geklickt|vollbild-schon-aktiv|player-fullscreen/i.test(String(value || "")));
  if (triggered && await waitForPageFullscreen(view, 900)) return;
  if (!triggered && await isPageFullscreen(view)) return;

  // Zweiter Weg: echter Doppelklick auf den Player - dieselbe Geste wie von Hand,
  // also auch derselbe Vollbild-Zustand samt bedienbaren Controls.
  const doubleClick = await doubleClickPlayerCenterInView(view).catch(() => "");
  if (doubleClick) logAutoplayAttempt(provider, request, [doubleClick]);
  const reachedFullscreen = await waitForPageFullscreen(view, 1200);
  if (doubleClick) {
    // Die zwei Einzelklicks darin koennen beim Player als Pause ankommen.
    const resume = await startPlaybackInView(view, { mode: "play" }).catch(() => []);
    logAutoplayAttempt(provider, request, Array.isArray(resume) ? resume : []);
  }
  if (reachedFullscreen) return;

  const forcePass = await startPlaybackInView(view, { mode: "fullscreen-force" }).catch(() => []);
  logAutoplayAttempt(provider, request, Array.isArray(forcePass) ? forcePass : []);
}

// Zwei Anlaeufe, beide nur am Player.
//
// Zuerst direkt: "#movie_player" ins Vollbild, ausgefuehrt mit echter
// Nutzergeste. Das ist der verlaessliche Weg - YouTube stellt seine Bedienung
// ueber "fullscreenchange" selbst um, es sieht also aus wie ein Knopfdruck.
//
// Klappt das nicht, wird YouTubes eigener Knopf gedrueckt. Klappt auch das
// nicht, bleibt es beim Fenster - lieber kein Vollbild als das falsche.
async function enterYoutubeFullscreen(provider, request, view) {
  const direkt = await view.webContents.executeJavaScript(youtube.vollbildScript(), true).catch(() => "");
  logAutoplayAttempt(provider, request, [String(direkt || "yt-vollbild-fehlgeschlagen")]);
  if (String(direkt) === "yt-vollbild-schon-aktiv") return;
  if (await waitForPageFullscreen(view, 1200)) return;

  const ueberKnopf = await view.webContents.executeJavaScript(youtube.vollbildScript(true), true).catch(() => "");
  logAutoplayAttempt(provider, request, [String(ueberKnopf || "yt-knopf-fehlgeschlagen")]);
  await waitForPageFullscreen(view, 1200);
}

async function waitForPageFullscreen(view, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (!isLiveView(view) || activeView !== view) return true;
    if (await isPageFullscreen(view)) return true;
  }
  return false;
}

function isPageFullscreen(view) {
  if (!isLiveView(view)) return Promise.resolve(false);
  return view.webContents
    .executeJavaScript("Boolean(document.fullscreenElement)", true)
    .catch(() => false);
}

// Synthetische Events auf ein <iframe> erreichen das eingebettete Dokument nie -
// bei einem Player in einem fremden Origin hilft nur ein echter Mausklick.
function clickPlayerCenterIfStalled(provider, request, view) {
  if (request.sawPlayback || (request.clicks || 0) >= 3) return;
  const now = Date.now();
  if (now - request.startedAt < 1500) return;
  if (now - (request.lastClickAt || 0) < 4000) return;
  request.lastClickAt = now;
  request.clicks = (request.clicks || 0) + 1;
  clickPlayerCenterInView(view).then((marker) => {
    if (marker) logAutoplayAttempt(provider, request, [marker]);
  }).catch(() => {});
}

async function clickPlayerCenterInView(view) {
  const spot = await playerCenterPoint(view);
  if (!spot) return "";
  sendMouseClick(view, spot, 1);
  return `echter-klick:${spot.tag}`;
}

async function doubleClickPlayerCenterInView(view) {
  const spot = await playerCenterPoint(view);
  if (!spot) return "";
  sendMouseClick(view, spot, 1);
  sendMouseClick(view, spot, 2);
  return `echter-doppelklick:${spot.tag}`;
}

function sendMouseClick(view, point, clickCount) {
  if (!isLiveView(view)) return;
  const base = { x: point.x, y: point.y, button: "left", clickCount };
  if (clickCount === 1) view.webContents.sendInputEvent({ type: "mouseMove", x: point.x, y: point.y });
  view.webContents.sendInputEvent({ type: "mouseDown", ...base });
  view.webContents.sendInputEvent({ type: "mouseUp", ...base });
}

async function playerCenterPoint(view) {
  if (!isLiveView(view)) return null;
  const spot = await view.webContents.executeJavaScript(`(() => {
    const visible = (node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return style.display !== "none"
        && style.visibility !== "hidden"
        && Number(style.opacity || 1) > 0.05
        && rect.width >= 200
        && rect.height >= 120;
    };
    const pick = Array.from(document.querySelectorAll("video, iframe, embed"))
      .filter(visible)
      .sort((left, right) => {
        const l = left.getBoundingClientRect();
        const r = right.getBoundingClientRect();
        return (r.width * r.height) - (l.width * l.height);
      })[0];
    if (!pick) return null;
    pick.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const rect = pick.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 120) return null;
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      tag: pick.tagName.toLowerCase()
    };
  })()`, true).catch(() => null);
  if (!spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return null;
  return spot;
}

function isExpectedEpisodePage(aktuell, erwartet) {
  if (!aktuell || !erwartet) return false;
  if (normalizeFavoriteUrl(aktuell) === normalizeFavoriteUrl(erwartet)) return true;
  const a = episodeIdentity(aktuell);
  const b = episodeIdentity(erwartet);
  const serieA = serienKennungAusUrl(aktuell);
  const serieB = serienKennungAusUrl(erwartet);
  return Boolean(a && b && serieA && serieA === serieB && a.season === b.season && a.episode === b.episode);
}

function logAutoplayAttempt(provider, request, values) {
  const providerId = provider?.id || "";
  const summary = values.filter(Boolean).join(", ") || "keine Reaktion";
  if (autoplayConsoleLogState.get(providerId) === summary) return;
  autoplayConsoleLogState.set(providerId, summary);
  const time = new Date().toLocaleTimeString("de-DE");
  const remaining = Math.max(0, Math.round((request.until - Date.now()) / 1000));
  console.log(`[ELFIX AUTOPLAY] ${time} | ${provider?.name || providerId || "Provider"} | vollbild=${request.fullscreen ? "ja" : "nein"} | rest=${remaining}s | ${summary}`);
}

async function startPlaybackInView(view, options = {}) {
  const forcePass = options.mode === "fullscreen-force";
  const fullscreenPass = forcePass || options.mode === "fullscreen";
  const preparePass = options.mode === "prepare";
  const script = `(() => {
    const wantFullscreen = ${fullscreenPass ? "true" : "false"};
    const forceFullscreen = ${forcePass ? "true" : "false"};
    const preparePaused = ${preparePass ? "true" : "false"};
    const waitForPlayingMs = 900;
    const badText = /close|schliessen|schließen|abbrechen|login|registr|teilen|share|trailer|info|beschreibung|kommentar|melden|verbesserung/i;
    const visible = (node) => {
      if (!node) return false;
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return style.display !== "none"
        && style.visibility !== "hidden"
        && Number(style.opacity || 1) > 0.05
        && rect.width > 8
        && rect.height > 8;
    };
    const textOf = (node) => String(node && (node.innerText || node.textContent || node.getAttribute("aria-label") || node.title || node.className || "") || "").replace(/\\s+/g, " ").trim();
    const where = () => "@" + location.hostname;
    const clickNode = (node) => {
      try {
        node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        const rect = node.getBoundingClientRect();
        const options = { bubbles: true, cancelable: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
        node.dispatchEvent(new PointerEvent("pointerdown", options));
        node.dispatchEvent(new MouseEvent("mousedown", options));
        node.dispatchEvent(new PointerEvent("pointerup", options));
        node.dispatchEvent(new MouseEvent("mouseup", options));
        node.dispatchEvent(new MouseEvent("click", options));
        return true;
      } catch (_) {
        try { node.click(); return true; } catch (__) { return false; }
      }
    };
    // closest() liefert den INNERSTEN Treffer - der enthaelt oft nur das Video,
    // nicht die Bedienleiste. Stattdessen so weit hoch, wie der Container noch
    // die Groesse des Players hat: das ist die Wurzel inklusive Controls.
    const playerRootFor = (media) => {
      const base = media.getBoundingClientRect();
      const baseArea = Math.max(1, base.width * base.height);
      let best = media;
      let node = media.parentElement;
      while (node && node !== document.body && node !== document.documentElement) {
        const rect = node.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > baseArea * 1.6) break;
        if (area >= baseArea * 0.9) best = node;
        node = node.parentElement;
      }
      return best;
    };
    const requestPlayerFullscreen = (node) => {
      if (!wantFullscreen || document.fullscreenElement) return "";
      const isFrame = node.tagName === "IFRAME" || node.tagName === "EMBED";
      const box = isFrame ? node : playerRootFor(node);
      if (!box || !box.requestFullscreen) return "";
      try {
        const result = box.requestFullscreen();
        if (result && typeof result.then === "function") {
          return result
            .then(() => "player-fullscreen")
            .catch((error) => "vollbild-abgelehnt:" + String((error && error.message) || error).slice(0, 60));
        }
        return "player-fullscreen";
      } catch (error) {
        return "vollbild-abgelehnt:" + String((error && error.message) || error).slice(0, 60);
      }
    };
    const playerFullscreenButton = () => {
      const selectors = [
        ".jw-icon-fullscreen",
        ".vjs-fullscreen-control",
        "[data-plyr='fullscreen']",
        "[class*='icon-fullscreen']",
        "[class*='fullscreen-control']",
        "[class*='btn-fullscreen']",
        "[aria-label*='fullscreen' i]",
        "[aria-label*='vollbild' i]",
        "[title*='fullscreen' i]",
        "[title*='vollbild' i]"
      ];
      for (const selector of selectors) {
        const node = Array.from(document.querySelectorAll(selector))
          .filter(visible)
          .filter((item) => {
            // Nur knopfgrosse Elemente - ein Treffer auf den Player-Container
            // wuerde sonst als Klick auf die Videoflaeche pausieren.
            const rect = item.getBoundingClientRect();
            return rect.width >= 14 && rect.width <= 200 && rect.height >= 14 && rect.height <= 200;
          })[0];
        if (node) return node;
      }
      return null;
    };
    const biggest = (selector) => Array.from(document.querySelectorAll(selector))
      .filter(visible)
      .sort((left, right) => {
        const l = left.getBoundingClientRect();
        const r = right.getBoundingClientRect();
        return (r.width * r.height) - (l.width * l.height);
      })[0];
    if (wantFullscreen) {
      if (document.fullscreenElement) return "vollbild-schon-aktiv" + where();
      const isTopDocument = window.top === window.self;
      if (!forceFullscreen) {
        // Der Knopf des Players selbst ist das beste Ziel: nur so stimmt danach
        // auch dessen interner Zustand (Controls, Seitenverhaeltnis).
        const button = playerFullscreenButton();
        if (button && clickNode(button)) {
          const label = textOf(button).slice(0, 20) || String(button.className).slice(0, 20);
          return "vollbild-knopf-geklickt:" + label + where();
        }
        return "kein-vollbild-knopf" + where();
      }
      // Notfall: nur das Hauptdokument handelt, damit nicht zwei Frames
      // gleichzeitig unterschiedliche Elemente ins Vollbild ziehen.
      if (!isTopDocument) return "";
      const playerFrame = biggest("iframe, embed");
      if (playerFrame) return requestPlayerFullscreen(playerFrame);
      const video = biggest("video");
      return video ? requestPlayerFullscreen(video) : "";
    }
    const isMediaReallyPlaying = (media) => {
      if (!media) return false;
      const current = Number(media.currentTime || 0);
      const last = Number(media.dataset.elfixAutoplayLastTime || 0);
      media.dataset.elfixAutoplayLastTime = String(current);
      return !media.paused && !media.ended && media.readyState > 1 && (current > 0 || current > last);
    };
    const isMediaCounting = (media) => {
      if (!media) return false;
      const current = Number(media.currentTime || 0);
      const last = Number(media.dataset.elfixAutoplayCountTime || 0);
      media.dataset.elfixAutoplayCountTime = String(current);
      return !media.paused && !media.ended && media.readyState > 1 && current > last + 0.25;
    };
    const playMedia = (media) => {
      try {
        media.muted = false;
        media.autoplay = true;
        const before = Number(media.currentTime || 0);
        const playResult = media.play();
        const afterPlay = () => {
          setTimeout(() => {
            if (!isMediaReallyPlaying(media)) return;
            requestPlayerFullscreen(media);
          }, waitForPlayingMs);
        };
        if (playResult && typeof playResult.then === "function") {
          playResult.then(afterPlay).catch(() => {});
        } else {
          afterPlay();
        }
        return !media.paused && Number(media.currentTime || 0) > before ? "video-started" : "video-play-requested";
      } catch (_) {
        return "";
      }
    };
    const playerOverlayButton = () => {
      // Die Liste steht in watchparty-autostart.js, weil Android sie fuer den
      // Folgen-Autostart genauso braucht. Zwei Abschriften waeren zwei Listen,
      // und die eine haette den naechsten Hoster gekannt und die andere nicht.
      const selectors = ${JSON.stringify(watchpartyAutostart.UEBERLAGERUNG_WAEHLER)};
      for (const selector of selectors) {
        const node = Array.from(document.querySelectorAll(selector))
          .filter(visible)
          .filter((item) => !badText.test(textOf(item)))[0];
        if (node) return node;
      }
      return null;
    };
    const media = biggest("video");
    if (media) {
      // Watchparty-Vorbereitung muss dieselben Knopf- und Overlay-Wege kennen,
      // darf eine gefundene Quelle aber niemals selbst starten. Ein Overlay-
      // Klick kann kurz anlaufen; sobald Daten da sind, wird sofort angehalten.
      if (preparePaused && (Number(media.duration) > 0 || media.readyState >= 2)) {
        try { media.autoplay = false; media.pause(); } catch (_) {}
        return "video-prepared" + where();
      }
      if (isMediaCounting(media)) {
        requestPlayerFullscreen(media);
        return "video-counting" + where();
      }
      if (isMediaReallyPlaying(media)) {
        requestPlayerFullscreen(media);
        return "video-playing" + where();
      }
      // Laeuft und hat Daten, zaehlt aber noch nicht: puffert gerade, nicht erneut
      // anstossen - ein zweiter Klick wuerde den Player wieder pausieren.
      if (!media.paused && !media.ended && media.readyState >= 2) return "video-warming" + where();
      const result = preparePaused ? "" : playMedia(media);
      // paused=false ohne Daten heisst: play() lief ins Leere, die Quelle haengt noch
      // am Play-Overlay des Players. Im selben Dokument erreichen synthetische
      // Klicks den Player - anders als von aussen auf das <iframe>.
      const lastOverlayClick = Number(document.documentElement.dataset.elfixOverlayClickAt || 0);
      if (media.readyState < 2 && Date.now() - lastOverlayClick > 2500) {
        document.documentElement.dataset.elfixOverlayClickAt = String(Date.now());
        const overlay = playerOverlayButton() || media;
        if (clickNode(overlay)) {
          const label = overlay === media ? "video" : (textOf(overlay).slice(0, 24) || String(overlay.className).slice(0, 24));
          return "overlay-geklickt:" + label + ":ready" + media.readyState + where();
        }
      }
      if (result) return result + ":ready" + media.readyState + where();
    }
    // Manche Anbieter legen vor den Player eine Aufforderung - bei Filmo etwa
    // "Tippe auf Play, um die Wiedergabe zu starten". Erst dieser Klick holt
    // den Hoster herein. Das muss vor der Rahmen-Pruefung stehen: die Seite
    // bringt schon einen Rahmen mit, und mit dem Abbruch darunter kam der
    // Autostart nie an den Knopf - Wiedergabe und Vollbild blieben aus.
    // Fuehrt dieses Element von der Seite weg?
    //
    // Ein Play-Knopf tut das nie: er startet, was hier schon liegt. Ein Link
    // auf eine andere Seite ist deshalb kein Play-Knopf, egal wie er
    // beschriftet ist - und genau daran ist der Autostart gescheitert.
    const fuehrtWeg = (node) => {
      const anker = node.closest && node.closest("a[href]");
      if (!anker) return false;
      const roh = String(anker.getAttribute("href") || "").trim();
      if (!roh || roh.startsWith("#") || /^javascript:/i.test(roh)) return false;
      try {
        const ziel = new URL(roh, location.href);
        return ziel.origin + ziel.pathname !== location.origin + location.pathname;
      } catch (_) {
        return false;
      }
    };
    const startknopf = () => {
      const auswahl = "button,[role='button'],a,[class*='play'],[class*='Play'],[class*='start'],[class*='poster']";
      const treffer = Array.from(document.querySelectorAll(auswahl))
        .filter(visible)
        .map((node) => {
          const text = textOf(node).toLowerCase();
          const klasse = String(node.className || "").toLowerCase();
          const rect = node.getBoundingClientRect();
          // Weder Briefmarke noch halbe Seite: der Knopf liegt dazwischen.
          if (rect.width < 32 || rect.height < 32) return { node, score: 0 };
          if (rect.width > innerWidth * 0.7 && rect.height > innerHeight * 0.7) return { node, score: 0 };
          // Ein Ziel woanders ist kein Startknopf.
          if (fuehrtWeg(node)) return { node, score: 0 };
          let score = 0;
          if (/tippe auf play|auf play|wiedergabe zu starten|zum abspielen|jetzt abspielen|start playback/i.test(text)) score += 2000;
          // "play" zaehlt nur als Aufschrift eines Knopfes, nicht als Wort in
          // einem Fliesstext.
          //
          // Gemessen am 24.08.2026 auf AniWorld: der Autostart klickte auf der
          // Folgenseite von Attack on Titan die Empfehlungskachel "Young Ladies
          // Don't Play Fighting Games" - weil in diesem *Serientitel* das Wort
          // "Play" steht. Danach stand das Hauptfenster bei einer fremden Serie,
          // und der laufende Fortschritts-Takt schrieb deren Angaben auf den
          // Eintrag von Attack on Titan. Von dort kam der falsche Titel.
          //
          // Ein Knopf traegt eine Aufschrift, keinen Satz. 24 Zeichen lassen
          // "Play", "Abspielen", "Play now" und "▶ Play" durch und halten jeden
          // Titel draussen, der das Wort nur enthaelt.
          if (text.length <= 24 && /(^|[^a-z])play([^a-z]|$)/i.test(text)) score += 900;
          // Der runde Knopf traegt oft gar keinen Text, nur eine Klasse wie
          // "vjs-big-play-button" - der muss allein schon reichen. Nur "play"
          // als ganzes Wort: "start" waere zu weit, das steckt bei Bootstrap
          // in jedem "justify-content-start".
          if (/(^|[^a-z])play([^a-z]|$)/i.test(klasse)) score += 900;
          if (badText.test(text)) score -= 2600;
          return { node, score };
        })
        .filter((item) => item.score > 800)
        .sort((a, b) => b.score - a.score);
      return treffer[0]?.node || null;
    };
    const start = startknopf();
    if (start && clickNode(start)) {
      return "startknopf-geklickt:" + (textOf(start).slice(0, 30) || String(start.className).slice(0, 30)) + where();
    }

    const frame = biggest("iframe, embed");
    if (frame) {
      return "iframe-gefunden" + where();
    }
    const candidates = Array.from(document.querySelectorAll([
      "button",
      "a[href]",
      "[role='button']",
      "[onclick]",
      "li",
      ".play",
      "[class*='play']",
      "[class*='hoster']",
      "[class*='stream']",
      "[class*='language']",
      "[data-link]",
      "[data-hoster]",
      "[data-id]"
    ].join(",")))
      .filter(visible)
      .map((node) => {
        const text = textOf(node).toLowerCase();
        const href = String(node.getAttribute && (node.getAttribute("href") || node.getAttribute("data-link") || node.getAttribute("data-hoster") || "") || "").toLowerCase();
        const rect = node.getBoundingClientRect();
        let score = Math.min(500, rect.width * rect.height / 100);
        if (/\\b(play|spielen|stream|watch|ansehen|starten)\\b/i.test(text)) score += 1800;
        if (/\\b(voe|vidmoly|vidoza|filemoon|filelions|dood|speedload|streamtape|streamsb|streamwish|upstream|supervideo|hoster)\\b/i.test(text + " " + href)) score += 1600;
        if (/\\b(deutsch|german|ger|voe)\\b/i.test(text)) score += 420;
        if (/\\/(?:staffel|season)-\\d+\\/(?:episode|folge)-\\d+/i.test(href)) score -= 900;
        if (badText.test(text + " " + href)) score -= 2600;
        if (rect.top >= 0 && rect.top < innerHeight) score += 120;
        if (rect.width < 22 || rect.height < 16) score -= 500;
        return { node, score };
      })
      .filter((item) => item.score > 500)
      .sort((a, b) => b.score - a.score);
    const target = candidates[0]?.node;
    return target && clickNode(target) ? "clicked:" + textOf(target).slice(0, 40) : "";
  })()`;
  return executeJavaScriptInMediaFrames(view, script);
}

function leaveContentFullscreen() {
  if (!mainWindow) return;
  if (isLiveView(activeView)) {
    activeView.webContents.executeJavaScript(
      "if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();",
      true
    ).catch(() => {});
  }
  isContentFullscreen = false;
  mainWindow.setFullScreen(false);
  sendFullscreenState();
  applyBrowserBounds();
}

function sendFullscreenState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("browser:fullscreen", isContentFullscreen);
  }
}

// `streng` gilt fuer Navigationen, die aus der Seite kommen - ein Klick oder
// ein Skript. Serverseitige Weiterleitungen einer bereits erlaubten Navigation
// werden bewusst milder geprueft, sonst bricht der Domainwechsel eines
// Anbieters (aniworld.to -> aniworld.sx) die App.
function shouldCancelNavigation(url, provider, streng = false) {
  // Freie Seite: kein Seitenschloss, kein Popup-Riegel. Nur die Filterlisten
  // des Werbeblockers duerfen noch eine Umleitung stoppen - und nur, wenn er
  // fuer diesen Eintrag an ist.
  if (istFreierAnbieter(provider)) {
    if (!settings.adblock.enabled || provider.adblockEnabled === false || !settings.adblock.blockRedirects) return false;
    const entscheidung = shouldBlockTarget(url, provider, "mainFrame");
    if (!entscheidung.block) return false;
    logBlockedUrl(url, provider, `redirect:${entscheidung.rule}`, "redirect", "MAIN_FRAME_REDIRECT");
    return true;
  }
  if (shouldBlockProviderNavigation(url, provider)) {
    logBlockedUrl(url, provider, "site-lock", "navigation", "MAIN_FRAME_REDIRECT");
    return true;
  }
  if (streng && istPopupNavigation(url, provider)) {
    logBlockedUrl(url, provider, "popup:navigation", "popup", "POPUP");
    return true;
  }
  if (!settings.adblock.blockRedirects) return false;
  const decision = shouldBlockTarget(url, provider, "mainFrame");
  if (!decision.block) return false;
  logBlockedUrl(url, provider, `redirect:${decision.rule}`, "redirect", "MAIN_FRAME_REDIRECT");
  return true;
}

// Dasselbe fuer eingebettete Rahmen.
//
// will-navigate greift nur fuer das Hauptdokument. Ein Werberahmen, der sich
// selbst auf eine Fake-Gewinnspielseite schickt, lief bisher voellig
// ungeprueft - die Seite bleibt ja stehen, es wechselt nur der Rahmen, und
// genau darin sitzt dann das Gewinnspiel.
//
// Hier darf nicht dieselbe Strenge gelten wie oben: der Hosterrahmen leitet im
// Normalbetrieb mehrfach weiter, und ein fremder Rahmen ist nicht schon
// deshalb Werbung, weil er fremd ist. Geprueft wird deshalb gegen die
// Filterlisten - fremd und bekannt boese, das ist der Abbruchgrund.
function shouldCancelFrameNavigation(url, provider, quelle = "") {
  if (!provider || !settings.adblock.enabled || provider.adblockEnabled === false) return false;
  if (!settings.adblock.blockRedirects) return false;
  const adresse = String(url || "");
  if (!adresse || adresse === "about:blank") return false;
  // Fremde Schemata (intent:, market:, ...) sind in einem Rahmen immer eine
  // Weiterleitung in einen App-Store, nie Teil der Wiedergabe.
  if (!providerModel.isHttpUrl(adresse)) {
    logBlockedUrl(adresse, provider, "frame:fremdes-schema", "frame", "FRAME_REDIRECT");
    return true;
  }

  if (isChallengeOrVerificationUrl(adresse, provider) || istCaptchaHost(adresse)) return false;
  if (isKnownAuthHost(adresse)) return false;

  const decision = shouldBlockTarget(adresse, provider, "subFrame", quelle);
  if (!decision.block) return false;
  logBlockedUrl(adresse, provider, `frame:${decision.rule}`, "frame", "FRAME_REDIRECT");
  return true;
}

// Der haeufigste "Popup" auf diesen Seiten ist gar kein zweites Fenster: ein
// Skript im Werberahmen schiebt die ganze Ansicht auf eine Werbeseite, und
// mitten im Schauen ist die Folge weg. Das haengt an keiner Filterliste -
// ohne geladene Listen kam es frueher immer durch. Deshalb zaehlt hier nicht,
// ob die Adresse bekannt boese ist, sondern ob sie ueberhaupt hierher gehoert.
function istPopupNavigation(url, provider) {
  if (!provider || !settings.adblock.enabled || provider.adblockEnabled === false) return false;
  if (!settings.adblock.blockPopups) return false;
  return !istErlaubtesHauptziel(url, provider);
}

// Wohin darf die ganze Ansicht wechseln? Zum Anbieter, zu einem bekannten
// Hoster, zur Verifizierung, zu einer Anmeldung - und zu allem, was von Hand
// auf der Ausnahmeliste steht. Sonst nirgendwohin.
function istErlaubtesHauptziel(url, provider) {
  const adresse = String(url || "");
  if (!adresse || adresse === "about:blank") return true;
  // Fremde Schemata (intent:, market:, ...) sind hier immer eine Weiterleitung
  // in einen App-Store, nie Teil der Seite.
  if (!providerModel.isHttpUrl(adresse)) return false;

  let host;
  try {
    host = new URL(adresse).hostname.toLowerCase();
  } catch {
    return false;
  }

  if (isProviderFirstParty(host, provider)) return true;
  if (isAllowedProviderHost(host, provider)) return true;
  if (isKnownVideoHosterUrl(adresse)) return true;
  if (isChallengeOrVerificationUrl(adresse, provider)) return true;
  if (isKnownAuthHost(adresse)) return true;
  if (isWhitelisted(host, settings.adblock.whitelist)) return true;
  return false;
}

// Auf diesen Seiten ist ein neues Fenster praktisch immer Werbung. Aufgehen
// darf deshalb nur die Verifizierung - bei S.to die Cloudflare-Abfrage "Bist
// du ein Mensch?", dazu die ueblichen Captchas.
//
// Vorher stand hier eine lange Liste von Ausnahmen: alles auf der
// Anbieter-Domain, alle bekannten Hoster und alles, was irgendwo "video",
// "stream" oder "player" in der Adresse hatte. Genau darueber kamen die
// Popups - und weil ein erlaubtes Fenster in der laufenden Ansicht geoeffnet
// wird, landete man mitten im Schauen auf einer Werbeseite.
function isAllowedNewWindowTarget(url, provider) {
  if (shouldBlockProviderNavigation(url, provider)) return false;
  if (!settings.adblock.blockPopups) return true;
  if (istVerifizierungsFenster(url, provider)) return true;
  // Eng gefasste Ausnahme fuer das Vorbereitungsfenster bei S.to: wurde eben
  // "Weiter" bestaetigt und geht daraufhin ein Fenster zu einem bekannten
  // Hoster oder zurueck zum Anbieter auf, ist das der Stream. Ohne diese
  // Ausnahme haette der Popup-Schutz genau den Klick entwertet, den der
  // Autostart gerade gemacht hat.
  //
  // Streng bleibt sie durch dreierlei: es zaehlt nur eine Bestaetigung, die
  // hoechstens acht Sekunden her ist, nur diese Ziele, und geoeffnet wird
  // ohnehin kein zweites Fenster - die Adresse laedt in der laufenden Ansicht.
  if (istTorNachlauf(provider) && (isKnownVideoHosterUrl(url) || isProviderFirstParty(providerModel.hostFromUrl(url), provider))) {
    return true;
  }
  return false;
}

// Streng gefasst: nur echte Abfragen, keine Wiedergabe-Adressen. Der Player
// braucht kein eigenes Fenster - er laeuft im Rahmen der Seite. Anders als
// isChallengeOrVerificationUrl gilt hier auf der Anbieter-Domain also nicht
// "/video", "/stream" oder "hoster" als Grund, ein Fenster aufgehen zu lassen.
function istVerifizierungsFenster(url, provider) {
  if (!providerModel.isHttpUrl(url)) return false;
  if (istCaptchaHost(url)) return true;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  // Auf der Seite des Anbieters selbst nur die Abfrage - nicht die Wiedergabe.
  if (!isProviderFirstParty(parsed.hostname, provider)) return false;
  const pfad = parsed.pathname.toLowerCase();
  return /\/(?:cdn-cgi|captcha|check|verify|verification|challenge|turnstile)(?:\/|$)/i.test(pfad)
    || /(?:turnstile|cf_chl|captcha|verify|verification|challenge)/i.test(parsed.search);
}

function shouldBlockProviderNavigation(url, provider) {
  if (!provider || !providerModel.isHttpUrl(url)) return false;
  try {
    const target = new URL(url);
    return isOtherConfiguredProviderHost(target.hostname, provider);
  } catch {
    return false;
  }
}

function isOtherConfiguredProviderHost(hostname, activeProvider) {
  return enabledProviders().some((provider) => provider.id !== activeProvider?.id && isAllowedProviderHost(hostname, provider));
}

function isAllowedProviderHost(hostname, provider) {
  if (!provider) return false;
  return isAllowedResultHost(hostname, providerModel.hostFromUrl(provider.startUrl), provider);
}

// Ein bekannter Hoster - mehr sagt diese Pruefung nicht, und mehr darf sie
// auch nicht sagen. Sie entscheidet, wohin die ganze Ansicht wechseln und
// welcher Rahmen den Player tragen darf. Sie entscheidet nicht mehr, ob eine
// Anfrage am Filter vorbeigeht; das macht wiedergabeAusnahme().
function isKnownVideoHosterUrl(url) {
  const host = providerModel.hostFromUrl(url).toLowerCase();
  return /(voe|v[-.]?o[-.]?e|filemoon|filelions|dood|mixdrop|streamtape|vidmoly|vidoza|upstream|supervideo|streamsb|streamwish|lulustream|savefiles|mp4upload|vidsrc|vidguard|streamcloud|cloudflarestream)/i.test(host);
}

// Die Verifizierungs-Dienste selbst - Cloudflare Turnstile, hCaptcha,
// reCAPTCHA. Ohne die kommt man bei S.to nicht an "Bist du ein Mensch?"
// vorbei, deshalb steht diese Pruefung ueberall vor dem Blocken.
function istCaptchaHost(url) {
  if (!providerModel.isHttpUrl(url)) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  const host = stripWww(parsed.hostname);
  const href = parsed.href.toLowerCase();

  if (host === "challenges.cloudflare.com" || host.endsWith(".challenges.cloudflare.com")) return true;
  if ((host === "cloudflare.com" || host.endsWith(".cloudflare.com")) && /turnstile|challenge|cf_chl|cdn-cgi/.test(href)) return true;
  if (host === "static.cloudflareinsights.com" && /turnstile|challenge|cf_chl|cdn-cgi|beacon/.test(href)) return true;
  if (host === "hcaptcha.com" || host.endsWith(".hcaptcha.com")) return true;
  if ((host === "recaptcha.net" || host.endsWith(".recaptcha.net") || host === "gstatic.com" || host.endsWith(".gstatic.com") || host === "google.com" || host.endsWith(".google.com"))
    && /recaptcha|captcha/.test(href)) return true;

  return false;
}

function isChallengeOrVerificationUrl(url, provider) {
  if (!providerModel.isHttpUrl(url)) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  const pathName = parsed.pathname.toLowerCase();

  if (istCaptchaHost(url)) return true;

  if (!provider) return false;
  const isProviderAlias = isProviderFirstParty(parsed.hostname, provider);
  if (!isProviderAlias) return false;
  if (nutztSerienPlattform(provider)) {
    return /\/(?:cdn-cgi|ajax|api|captcha|check|verify|verification|challenge|turnstile|prepare|preparation|video|stream|hoster)(?:\/|$)/i.test(pathName)
      || /(?:turnstile|cf_chl|captcha|verify|verification|challenge|prepare|preparation|hoster)/i.test(parsed.search);
  }
  return /\/(?:cdn-cgi|captcha|check|verify|verification|challenge|turnstile)(?:\/|$)/i.test(pathName);
}

/**
 * Laeuft dieser Anbieter auf der Plattform des neuen S.to?
 *
 * AniWorld ist im November 2026 auf dieselbe Plattform umgezogen: Hoster als
 * data-play-url="/r?t=...", Bestaetigungsdialog vor dem Player-Rahmen,
 * /suche?term=. Alles, was fuer S.to an diesem Ablauf haengt (Bestaetigung
 * zeigen, Anbieterseite als Rueckfall), gilt deshalb fuer beide.
 */
function nutztSerienPlattform(provider) {
  return isStoProviderLike(provider) || isAniWorldProvider(provider);
}

function isStoProviderLike(provider) {
  const name = String(provider?.name || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || "").toLowerCase();
  return name.includes("s.to") || isStoHost(host);
}

function sanitizeBounds(bounds) {
  return {
    x: Math.max(0, Math.round(Number(bounds?.x) || 0)),
    y: Math.max(0, Math.round(Number(bounds?.y) || 130)),
    width: Math.max(1, Math.round(Number(bounds?.width) || 1200)),
    height: Math.max(1, Math.round(Number(bounds?.height) || 700))
  };
}

function rememberProviderUrl(providerId, url) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider || !providerModel.isHttpUrl(url)) return;
  provider.lastUrl = url;
  recordMediaActivity(provider, url);
  saveProviders();
  sendActiveState();
}

// Die Entscheidung steht im geteilten Modul; hier wird sie ausgefuehrt.
function updateActiveFavoriteProgress(providerId, url) {
  if (!activeFavoriteId) return;
  const favorite = favorites.find((item) => item.id === activeFavoriteId);
  const provider = providers.find((item) => item.id === providerId);
  if (!favorite || !provider || favorite.providerId !== providerId) return;

  const urteil = fortschritt.favoritNachziehen(favorite, url, provider, settings.playback.favoriteProgressMode);
  if (urteil.art === "nichts") return;
  if (urteil.art === "loesen") {
    activeFavoriteId = null;
    sendActiveState();
    return;
  }

  Object.assign(favorite, urteil.aenderung);
  moveFavoriteToFront(favorite);
  saveFavorites();
  if (urteil.meldung) sendToast(urteil.meldung);
}

// Die Staffeluebersicht zu einer Folgenadresse.
//
// Auf der Episodenseite steht die Folgenliste nicht - dort ist nicht zu sehen,
// dass die hinteren Nummern nur Hinweise auf eine zusammengefasste Folge sind.
// Die Uebersicht weiss es und wird einmal je Staffel nachgeladen; der Abruf
// laeuft nebenher, der Fortschritts-Takt soll nicht darauf warten.
//
// Wie die Adresse gebildet wird, steht in nachschub.js: das Telefon braucht
// dieselbe Rechnung, und zwei Auslegungen derselben Adresse waeren zwei
// Fehlerquellen.
const seasonPageUrl = nachschub.staffelSeiteUrl;

// --- Neue Folgen zu abgeschlossenen Serien -----------------------------------
// Eine Serie in der Mediathek ist nicht fuer immer zu Ende: es kommen neue
// Staffeln und einzelne Folgen nach. Geprueft wird von Zeit zu Zeit im
// Hintergrund, und zwar nur, was auch wirklich abgeschlossen ist.
//
// Die Auswahl der Titel, der Vergleich der Grenzen und die Frage, ob daraus
// eine Reaktivierung folgt, stehen in nachschub.js. Das ist keine Aufteilung um
// der Ordnung willen: hier stand alles zusammen, und weil main.js auf dem
// Telefon nicht laeuft, hing "Black Torch ist wieder da" daran, dass irgendwann
// ein Rechner angeht. Was hier bleibt, ist der Abruf - Electron holt die Seite,
// Java holt sie drueben - und das, was danach in *dieser* App zu tun ist.
const nachschubLauf = nachschub.erstellen({
  holen: (adresse) => fetchProviderHtml(adresse),
  protokoll: (zeile) => console.log(`[ELFIX NEU] ${zeile}`)
});

async function pruefeNeueFolgen() {
  const ergebnis = await nachschubLauf.lauf(favorites, NEUE_FOLGEN_PRO_LAUF);
  // Danach, nicht davor: der Nachschub fragt nur Titel mit bekannter Grenze,
  // und was hier dazukommt, ist beim naechsten Durchgang dabei.
  await serienlaengenNachtragen().catch(() => {});
  await serienUmzuegePruefen().catch(() => {});
  if (!ergebnis.geaendert) return;

  for (const favorite of ergebnis.gefunden) {
    // Gehoert der Titel zu einer Runde, gehoert der Fund dorthin: dieses Geraet
    // hat den Nachschub gefunden, und damit ist es an ihm, den archivierten
    // Raumtitel wieder aktiv zu machen. Das Relay laesst die Meldung durch,
    // weil sie eine *neuere* Folge nennt.
    reportWatchpartyProgress(favorite);
  }

  saveFavorites();
  sendActiveState();
  meldeNeueFolgen(ergebnis.gefunden);
  meldeWatchpartyNachschub(watchpartyShared);
}

/*
 * Die Laenge laufender Serien nachtragen.
 *
 * Gelernt wurde sie bisher nur von der Folgenseite - und die nennt die Zahl
 * der Folgen allein fuer ihre eigene Staffel. Wer mitten in einer Serie steht
 * (Bleach Staffel 7 von 17, One Piece 23), bekam deshalb nie eine Grenze, und
 * ein Raum-Eintrag entsteht ohnehin aus dem Stand der Runde, nie aus einer
 * Seite. Gemessen am 2.12.2026: 24 von 86 Serien ohne Laenge, darunter alle
 * meistgeschauten. Ohne sie gibt es keinen Abschluss, kein "Folge X von Y"
 * und keinen Nachschub, weil nachschub.kandidaten eine Grenze verlangt.
 *
 * Dieselben zwei Seiten wie beim Nachschub (Serienseite fuer die Staffelzahl,
 * letzte Staffel fuer deren Folgen), wenige je Lauf, und jeder Eintrag nur
 * einmal je Sitzung - eine Seite, die nicht antwortet, kommt beim naechsten
 * Start wieder dran, nicht in jedem Lauf.
 */
const SERIENLAENGE_PRO_LAUF = 6;
const serienlaengeVersucht = new Set();

function serienlaengeKandidaten() {
  return favorites
    .filter((favorite) => (favorite.type || inferMediaType(favorite.url)) === "serie")
    .filter((favorite) => !favorite.completed || favorite.rewatching)
    .filter((favorite) => !sanitizePositiveNumber(favorite.finalSeason) || !sanitizePositiveNumber(favorite.finalEpisode))
    .filter((favorite) => episodeIdentity(favorite.url || "") && !serienlaengeVersucht.has(favorite.id))
    .sort((links, rechts) => Date.parse(rechts.lastWatchedAt || rechts.openedAt || 0)
      - Date.parse(links.lastWatchedAt || links.openedAt || 0))
    .slice(0, SERIENLAENGE_PRO_LAUF);
}

async function serienlaengenNachtragen() {
  let geaendert = false;
  for (const favorite of serienlaengeKandidaten()) {
    serienlaengeVersucht.add(favorite.id);
    const umfang = await nachschubLauf.umfangLaden(favorite).catch(() => null);
    if (!umfang?.seasons || !umfang?.episodes) continue;
    // Ohne Toasts: hier wird nachgetragen, was laengst so war - das ist keine
    // Neuigkeit, die man angesagt bekommen muss.
    if (!fortschritt.applyFavoriteSeriesBounds(favorite,
      { finalSeason: umfang.seasons, finalEpisode: umfang.episodes }, favorite.url, [])) continue;
    geaendert = true;
    console.log(`[ELFIX] Serienlaenge nachgetragen: ${favorite.title || favorite.url} `
      + `(${umfang.seasons} Staffeln, letzte mit ${umfang.episodes} Folgen)`);
  }
  if (!geaendert) return;
  saveFavorites();
  sendActiveState();
}

/*
 * Umbenannte AniWorld-Serien nachziehen (src/serienumzug.js).
 *
 * Geprueft werden nur Eintraege ohne funktionierendes Bild - genau daran fiel
 * der Fall auf ("My Hero Academia" ohne Bild, Serienseite 404). Ein Abruf der
 * Serienseite je Eintrag und Sitzung; nur bei einem echten 404 wird die
 * A-Z-Liste geholt (einmal am Tag) und der Eintrag umgestellt. Raum-Eintraege
 * bleiben aussen vor: ihre Adresse gehoert der Runde.
 */
const serienumzug = require("./serienumzug");
const serienumzugVersucht = new Set();
let aniworldListe = { zeit: 0, liste: [] };

async function aniworldListeHolen(basis) {
  if (aniworldListe.liste.length && Date.now() - aniworldListe.zeit < 24 * 60 * 60 * 1000) return aniworldListe.liste;
  const seite = await fetchProviderHtml(new URL("/animes", basis).href).catch(() => null);
  const liste = seite ? serienumzug.listeLesen(seite.html) : [];
  if (liste.length > 100) aniworldListe = { zeit: Date.now(), liste };
  return liste;
}

async function serienUmzuegePruefen() {
  const kandidaten = favorites.filter((favorite) => !favorite.watchpartyRoom
    && !serienumzugVersucht.has(favorite.id)
    && serienumzug.slugAusAdresse(favorite.url)
    && (!favorite.thumbnail || fortschritt.titelbildTot(favorite.thumbnail))).slice(0, 5);
  let geaendert = false;
  for (const favorite of kandidaten) {
    serienumzugVersucht.add(favorite.id);
    const alt = serienumzug.slugAusAdresse(favorite.url);
    const serienseite = new URL(`/anime/stream/${alt}`, favorite.url).href;
    const antwort = await net.fetch(serienseite, {
      headers: { "user-agent": "Mozilla/5.0 ELFIX/0.2" }, redirect: "follow", signal: AbortSignal.timeout(9000)
    }).catch(() => null);
    if (!antwort || antwort.status !== 404) continue;
    const neu = serienumzug.neuerSlug(await aniworldListeHolen(favorite.url), cleanBaseMediaTitle(favorite.title, favorite.url) || favorite.title, alt);
    const adresse = neu && serienumzug.adresseUmziehen(favorite.url, alt, neu);
    if (!adresse) continue;
    console.log(`[ELFIX] Serie umgezogen: ${favorite.title} ${alt} -> ${neu}`);
    favorite.url = adresse;
    favorite.normalizedUrl = normalizeFavoriteUrl(adresse);
    favorite.thumbnail = "";
    geaendert = true;
  }
  if (!geaendert) return;
  saveFavorites();
  sendActiveState();
  refreshMissingThumbnails().catch(() => {});
}

// Eine Windows-Benachrichtigung je neu gefundener Folge.
//
// ELFIX erkennt neue Folgen laengst - es sagte es nur, solange das Fenster
// offen war. Genau dann braucht man es aber nicht.
//
// Gemeldet wird nur, was in diesem Durchlauf neu dazugekommen ist. Die Liste
// steht in newEpisodeAt am Eintrag und bleibt dort stehen, bis der Titel
// geoeffnet wird; wuerde von dort gemeldet, kaeme bei jedem Durchlauf dieselbe
// Meldung wieder.
function meldeNeueFolgen(neue) {
  if (!neue.length) return;
  if (!settings.notifications?.newEpisodes) return;
  if (!Notification.isSupported()) {
    console.log("[ELFIX NEU] Benachrichtigungen sind auf diesem System nicht moeglich");
    return;
  }

  // Bei einem Schwall lieber eine Meldung als zehn. Drei Titel passen noch in
  // eine Zeile, danach wird gezaehlt.
  if (neue.length > 1) {
    const namen = neue.slice(0, 3).map((favorite) => cleanTitle(favorite.title));
    const rest = neue.length - namen.length;
    zeigeHinweis({
      titel: `${neue.length} neue Folgen`,
      text: namen.join(", ") + (rest > 0 ? ` und ${rest} weitere` : ""),
      favorite: neue[0]
    });
    return;
  }

  const favorite = neue[0];
  zeigeHinweis({
    titel: cleanTitle(favorite.title),
    text: favorite.newEpisodeLabel,
    favorite
  });
}

function zeigeHinweis({ titel, text, favorite }) {
  try {
    const hinweis = new Notification({ title: titel, body: text, silent: false });
    // Windows nimmt die Meldung an und liefert sie trotzdem nicht aus, wenn
    // Benachrichtigungen dort abgeschaltet sind - "isSupported" sagt davon
    // nichts. Ohne diese Zeile scheitert das lautlos, und man sucht den Fehler
    // in ELFIX statt in den Windows-Einstellungen.
    hinweis.on("failed", (_ereignis, fehler) => {
      console.log(`[ELFIX NEU] Windows hat die Benachrichtigung nicht angezeigt: ${fehler}`);
      console.log("[ELFIX NEU] Meist sind Benachrichtigungen in den Windows-Einstellungen aus (System > Benachrichtigungen).");
    });
    // Ein Klick soll dorthin fuehren, wovon die Meldung handelt - sonst steht
    // man im Fenster und sucht selbst.
    hinweis.on("click", () => {
      const fenster = BrowserWindow.getAllWindows()[0];
      if (!fenster) return;
      if (fenster.isMinimized()) fenster.restore();
      fenster.focus();
      if (favorite?.id) fenster.webContents.send("elfix:zeige-favorit", favorite.id);
    });
    hinweis.show();
  } catch (fehler) {
    console.log(`[ELFIX NEU] Benachrichtigung fehlgeschlagen: ${fehler?.message || fehler}`);
  }
}

// Wartende Fassung fuer Aufrufer, die nicht im Fortschritts-Takt haengen.
async function seasonPlaybackInfoAsync(url) {
  const seasonUrl = seasonPageUrl(url);
  if (!seasonUrl) return null;
  const gespeichert = seasonInfoCache.get(seasonUrl);
  if (gespeichert?.info && Date.now() - gespeichert.at < SEASON_INFO_CACHE_MS) return gespeichert.info;

  const seite = await fetchProviderHtml(seasonUrl).catch(() => null);
  const info = seite ? extractUnplayableEpisodes(seite.html) : null;
  seasonInfoCache.set(seasonUrl, { at: Date.now(), info });
  return info;
}

// Eine Folge war zu Ende, eine naechste wurde aber nie gesetzt: der Eintrag
// verschwindet dann aus "Weiterschauen", ohne in der Mediathek zu landen.
// Solche Faelle stammen aus der Zeit, als am Ende einer Staffel nicht in die
// naechste gewechselt wurde - beim Start werden sie eingesammelt.
function isStalledSeriesFavorite(favorite) {
  // Ein laufendes Wiederansehen zaehlt hier wie ein offener Titel: es steht
  // mitten in der Serie und kann genauso am Staffelende haengenbleiben.
  if (!favorite || (favorite.completed && !favorite.rewatching) || !favorite.episodeCompleted) return false;
  const identity = episodeIdentity(favorite.url || "");
  const finalSeason = sanitizePositiveNumber(favorite.finalSeason);
  const finalEpisode = sanitizePositiveNumber(favorite.finalEpisode);
  if (!identity || !finalSeason) return false;
  // Vor der letzten Staffel kommt sicher noch etwas - dafuer muss die
  // Folgenzahl der letzten Staffel nicht bekannt sein.
  if (identity.season < finalSeason) return true;
  if (!finalEpisode) return false;
  return compareEpisodeIdentity(identity, { key: identity.key, season: finalSeason, episode: finalEpisode }) < 0;
}

// Die zuletzt geschauten Serien - mehr muss beim Start nicht geprueft werden,
// und jede Staffel kostet einen Seitenaufruf.
function seriesRepairCandidates() {
  // Wer eine abgehakte Folge traegt, steht vorn. Acht Plaetze sind schnell mit
  // gesunden Eintraegen belegt - und dann faellt ausgerechnet der heraus, der
  // die Reparatur braucht: am 29.08.2026 lagen zwei Pokémon-Eintraege auf
  // Platz acht und neun, und der zweite kam nie an die Reihe. Der Seitenaufruf
  // kostet dabei nichts doppelt: beide Eintraege derselben Staffel treffen
  // denselben Zwischenspeicher.
  const dringend = (favorite) => (favorite.episodeCompleted ? 0 : 1);
  return favorites
    .filter((favorite) => (favorite.type || inferMediaType(favorite.url)) === "serie")
    .filter((favorite) => (!favorite.completed || favorite.rewatching) && episodeIdentity(favorite.url || ""))
    .sort((links, rechts) => (
      dringend(links) - dringend(rechts)
      || Date.parse(rechts.lastWatchedAt || rechts.openedAt || 0) - Date.parse(links.lastWatchedAt || links.openedAt || 0)
    ))
    .slice(0, 8);
}

// Meldet die Watchparty eine zu Ende geschaute Folge, muss der eigene Eintrag
// nachruecken - sonst faellt der Titel aus "Weiterschauen", bis die App das
// naechste Mal startet. Gesammelt, weil dafuer Staffelseiten geladen werden.
let watchpartyReparaturTimer = 0;

function repariereFolgestaendeSpaeter() {
  if (watchpartyReparaturTimer) return;
  watchpartyReparaturTimer = setTimeout(() => {
    watchpartyReparaturTimer = 0;
    repairStalledSeriesFavorites().catch(() => {});
  }, 4000);
  watchpartyReparaturTimer.unref?.();
}

// Beim Start einsammeln, was schieflaufen konnte: Eintraege, die auf einer
// nicht abspielbaren Folge stehen, und solche, bei denen eine Folge zu Ende
// war, ohne dass eine naechste gesetzt wurde. Ohne die Staffeluebersicht wird
// nichts geraten - lieber bleibt der Eintrag, wie er ist.
async function repairStalledSeriesFavorites() {
  let geaendert = false;
  for (const favorite of seriesRepairCandidates()) {
    const identity = episodeIdentity(favorite.url || "");
    const info = await seasonPlaybackInfoAsync(favorite.url).catch(() => null);
    if (!info || !identity) continue;

    // Die Staffelgrenze nachziehen, wenn hinten zusammengefasste Folgen stehen.
    if (sanitizePositiveNumber(favorite.finalSeason) === identity.season
      && info.lastPlayable
      && sanitizePositiveNumber(favorite.finalEpisode) > info.lastPlayable) {
      favorite.finalEpisode = info.lastPlayable;
      geaendert = true;
    }

    const aufToterFolge = info.episodes.includes(identity.episode);
    // Steht die abgehakte Folge vor der letzten spielbaren *dieser* Staffel,
    // kommt sicher noch eine - dafuer muss niemand wissen, wie lang die Serie
    // insgesamt ist. Genau daran scheiterte es bisher: ohne finalSeason sagt
    // isStalledSeriesFavorite nein und nextEpisodeContinueUrl nichts, und ein
    // Eintrag, dessen Folge zu Ende war, blieb fuer immer stehen - unsichtbar
    // in "Weiterschauen", weil dort nach episodeCompleted gefiltert wird. Ein
    // Raum-Eintrag hat diese Grenzen nie: er entsteht aus dem Stand der Runde
    // und nicht aus einer gelesenen Staffeluebersicht ("Pokémon" in der Runde
    // "Gummikäse", 29.08.2026).
    const inDerStaffelGehtEsWeiter = !sanitizePositiveNumber(favorite.finalSeason)
      && (!favorite.completed || favorite.rewatching)
      && Boolean(favorite.episodeCompleted)
      && info.lastPlayable > identity.episode;
    if (!aufToterFolge && !inDerStaffelGehtEsWeiter && !isStalledSeriesFavorite(favorite)) continue;

    let ziel = nextEpisodeContinueUrl(favorite.url, "", favorite, {
      unplayableSeason: identity.season,
      unplayableEpisodes: info.episodes,
      seasonLastEpisode: info.lastPlayable
    });
    // Dieselbe Auswahl wie dort, nur ohne die Frage nach dem Serienende: die
    // naechste spielbare Folge dieser Staffel.
    if (!ziel && inDerStaffelGehtEsWeiter) {
      let naechste = identity.episode + 1;
      while (info.episodes.includes(naechste) && naechste <= info.lastPlayable) naechste += 1;
      if (naechste <= info.lastPlayable) {
        ziel = replaceEpisodeUrl(favorite.url, identity.season, naechste);
      }
    }
    // Auf einer toten Folge und nichts kommt mehr danach: dann gehoert der
    // Eintrag auf die letzte Folge, die sich wirklich abspielen laesst.
    if (!ziel && aufToterFolge && info.lastPlayable) {
      ziel = replaceEpisodeUrl(favorite.url, identity.season, info.lastPlayable);
    }

    // Nichts kommt mehr - und in einer Runde heisst das etwas anderes als
    // allein.
    //
    // Im eigenen Bestand ist "Folge abgehakt, keine naechste" seit jeher ein
    // stiller Wartezustand: der Eintrag faellt aus "Weiterschauen" und liegt
    // da, bis der Anbieter nachlegt. Ein Raum-Eintrag wartet aber nicht still,
    // er stuende weiter als aktiver Titel in der Runde - "Black Torch" bei
    // Folge 8, obwohl alle durch sind und Folge 9 erst am Samstag kommt.
    //
    // Also wird er archiviert und die Runde erfaehrt es, ueber genau dieselbe
    // Standmeldung wie jede andere. Geloescht wird nichts: der Eintrag im Raum
    // behaelt Mitglieder und Werk, und sobald hier oben eine naechste Folge
    // gefunden wird, geht er denselben Weg zurueck.
    if (!ziel && favorite.watchpartyRoom && favorite.episodeCompleted && !favorite.watchpartyArchived) {
      favorite.watchpartyArchived = true;
      geaendert = true;
      console.log(`[ELFIX WATCHPARTY] ${favorite.title}: nach dieser Folge kommt nichts - in „${favorite.watchpartyRoom}“ archiviert`);
      reportWatchpartyProgress(favorite);
    }
    if (!ziel || ziel === favorite.url) continue;

    const zielIdentity = episodeIdentity(ziel);
    favorite.url = ziel;
    favorite.normalizedUrl = normalizeFavoriteUrl(ziel);
    favorite.season = zielIdentity?.season || favorite.season || 0;
    favorite.episode = zielIdentity?.episode || favorite.episode || 0;
    favorite.title = cleanBaseMediaTitle(favorite.title, ziel) || favorite.title;
    favorite.episodeCompleted = false;
    favorite.continuePending = true;
    favorite.hideFromContinueWatching = false;
    // Und aus dem Archiv zurueck: genau dafuer ist der Eintrag im Raum
    // liegengeblieben. Die Meldung darunter traegt es weiter, das Relay laesst
    // sie durch, weil sie eine *neuere* Folge nennt - und derselbe Raumtitel
    // steht wieder in "Gemeinsam weiterschauen", mit denselben Mitgliedern.
    favorite.watchpartyArchived = false;
    favorite.progress = 0;
    favorite.currentTime = 0;
    favorite.position = 0;
    favorite.duration = 0;
    geaendert = true;
    // Gehoert der Eintrag zu einer Runde, gehoert das Nachruecken dorthin
    // gemeldet. Sonst weiss nur dieses Geraet, dass es weitergeht: die anderen
    // legen ihren Raum-Eintrag aus dem Stand der Runde an, und der stuende
    // weiter auf der abgehakten Folge - unsichtbar in "Gemeinsam
    // weiterschauen", genau der Fehler, der hier gerade behoben wird.
    reportWatchpartyProgress(favorite);
  }
  if (geaendert) {
    saveFavorites();
    sendActiveState();
  }
  await refreshMissingThumbnails();
}

// Ein verworfenes Vorschaubild soll nicht bis zum naechsten Seitenbesuch fehlen.
async function refreshMissingThumbnails() {
  const ohneBild = favorites
    // Ein totes Bild ist keines (fortschritt.titelbildTot).
    .filter((favorite) => !favorite.thumbnail || fortschritt.titelbildTot(favorite.thumbnail))
    .sort((links, rechts) => (
      Date.parse(rechts.lastWatchedAt || rechts.openedAt || 0) - Date.parse(links.lastWatchedAt || links.openedAt || 0)
    ))
    // 30 statt 12: nach dem AniWorld-Umzug waren 58 Bilder tot.
    .slice(0, 30);
  for (const favorite of ohneBild) {
    const provider = enabledProviders().find((item) => item.id === favorite.providerId)
      || enabledProviders().find((item) => item.name === favorite.providerName);
    if (!provider) continue;
    await repairFavoriteThumbnailIfNeeded(favorite, provider, true).catch(() => false);
  }
}

function seasonPlaybackInfo(url) {
  const seasonUrl = seasonPageUrl(url);
  if (!seasonUrl) return null;
  const gespeichert = seasonInfoCache.get(seasonUrl);
  const frisch = gespeichert && Date.now() - gespeichert.at < SEASON_INFO_CACHE_MS;
  if (frisch) return gespeichert.info || null;
  if (gespeichert?.pending) return null;

  seasonInfoCache.set(seasonUrl, { at: Date.now(), pending: true, info: gespeichert?.info || null });
  fetchProviderHtml(seasonUrl)
    .then((seite) => {
      seasonInfoCache.set(seasonUrl, {
        at: Date.now(),
        info: seite ? extractUnplayableEpisodes(seite.html) : null
      });
    })
    .catch(() => seasonInfoCache.set(seasonUrl, { at: Date.now(), info: null }));
  return gespeichert?.info || null;
}

function applySeasonPlaybackInfo(pageMeta, url) {
  if (!pageMeta) return;
  const identity = episodeIdentity(url);
  if (!identity?.season || !seasonPageUrl(url)) return;

  const info = seasonPlaybackInfo(url);
  if (!info) {
    // Noch unbekannt, ob die hinteren Folgen ueberhaupt abspielbar sind. Dann
    // lieber gar keine Staffelgrenze melden als eine zu hohe: der gespeicherte
    // Wert bleibt stehen, bis die Uebersicht geladen ist.
    if (sanitizePositiveNumber(pageMeta.finalSeason) === identity.season) pageMeta.finalEpisode = 0;
    return;
  }

  pageMeta.unplayableSeason = identity.season;
  pageMeta.unplayableEpisodes = info.episodes;
  pageMeta.seasonLastEpisode = info.lastPlayable;

  // Die letzte Folge nur dann kuerzen, wenn diese Staffel auch die letzte ist -
  // sonst wuerde die Folgenzahl einer fruehen Staffel zur Serien-Grenze.
  const finalSeason = sanitizePositiveNumber(pageMeta.finalSeason);
  const finalEpisode = sanitizePositiveNumber(pageMeta.finalEpisode);
  if (finalSeason === identity.season && info.lastPlayable && finalEpisode > info.lastPlayable) {
    pageMeta.finalEpisode = info.lastPlayable;
    pageMeta.finalEpisodeTrimmed = true;
  }
}

async function updateActiveFavoriteTitle(providerId, view) {
  if (!activeFavoriteId || !isLiveView(view)) return;
  const favorite = favorites.find((item) => item.id === activeFavoriteId);
  const provider = providers.find((item) => item.id === providerId);
  const url = view.webContents.getURL();
  if (!favorite || !provider || favorite.providerId !== providerId || !isFavoriteProgressUrl(url, provider)) return;
  if (favorite.normalizedUrl !== normalizeFavoriteUrl(url)) return;

  const roh = await readPageMetadata(view).catch(() => ({}));
  if (!isLiveView(view)) return;
  // Waehrend das Skript unterwegs war, kann die Folge gewechselt haben. Dann
  // gehoert das Ergebnis nicht mehr hierher: der Eintrag traegt noch die alte
  // Adresse, die Seite zeigt schon die naechste Serie. Beides zusammenlegen
  // heisst, einem Eintrag den Titel eines fremden Werks zu geben.
  if (normalizeFavoriteUrl(view.webContents.getURL()) !== normalizeFavoriteUrl(url)) return;
  if (favorite.normalizedUrl !== normalizeFavoriteUrl(url)) return;
  // Zweiter Riegel, unabhaengig von der Zeit: das Seitenskript sagt selbst,
  // welche Seite es gelesen hat. Passt sie nicht zu dieser Serie, bleibt der
  // bestaetigte Titel stehen - lieber der alte als ein fremder.
  const meta = gepruefteSeitendaten(roh, url);
  // Und der Titel selbst wird von der Folge befreit: "Staffel 3 Folge 21 von
  // Attack on Titan | AniWorld.to" ist eine Folgenueberschrift, kein
  // Serientitel. Gibt die Seite gar nichts her, entscheidet die Adresse.
  const title = serienTitel(meta.title, url, favorite.title);
  let changed = false;
  if (title && favorite.title !== title) {
    favorite.title = title;
    changed = true;
  }
  if (meta.thumbnail && favorite.thumbnail !== meta.thumbnail) {
    favorite.thumbnail = meta.thumbnail;
    changed = true;
  }
  if (applyFavoriteSeriesBounds(favorite, meta, url)) {
    changed = true;
    // Steht dieser Eintrag in einer Runde, gehoert die Erkenntnis dorthin.
    //
    // Die Seitengrenzen sind der zweite Weg, auf dem eine neue Folge auffaellt
    // (der erste ist die Folgenpflege beim Start): hier wird ein Titel, den
    // alle durchhatten, wieder aktiv - Legend of Korra, bei dem doch noch
    // etwas nachkommt. Ohne diese Meldung wuesste das nur dieses Geraet, und
    // im Raum bliebe er archiviert.
    reportWatchpartyProgress(favorite);
  }
  if (changed) {
    saveFavorites();
    sendActiveState();
  }
}

function resetContinueProgressToStart(favorite) {
  if (!favorite) return favorite;
  const identity = episodeIdentity(favorite.url || "");
  const now = new Date().toISOString();

  if (identity) {
    const resetUrl = firstEpisodeUrl(favorite.url);
    if (resetUrl) {
      favorite.url = resetUrl;
      favorite.normalizedUrl = normalizeFavoriteUrl(resetUrl);
    }
    favorite.season = 1;
    favorite.episode = 1;
    favorite.title = cleanBaseMediaTitle(favorite.title || "", favorite.url) || favorite.title;
    favorite.completedEpisodes = [];
    favorite.episodeCompleted = false;
    favorite.continuePending = false;
  }

  favorite.completed = false;
  favorite.rewatching = false;
  // Auf Anfang zuruecksetzen heisst: der Titel gilt nicht mehr als abgehakt.
  // Bliebe der Merker stehen, waere der Eintrag weder in der Mediathek noch
  // wieder dorthin zu bekommen - derselbe Widerspruch wie beim Vormerken.
  favorite.completedManually = false;
  favorite.hideFromContinueWatching = true;
  favorite.progress = 0;
  favorite.duration = 0;
  favorite.position = 0;
  favorite.currentTime = 0;
  favorite.lastWatchedAt = "";
  favorite.completedAt = "";
  favorite.updatedAt = now;
  return favorite;
}

function sendActiveState() {
  // Der Live-Zustand haengt an der offenen Seite - bei jedem Wechsel neu melden.
  pushWatchpartyLiveState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("browser:state", activeState());
  }
}

function sendToast(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("app:toast", message);
  }
}

function activeState() {
  const view = activeView;
  return {
    activeProviderId,
    url: view?.webContents.getURL() || "",
    title: view?.webContents.getTitle() || "",
    // Fuer die Rueckmeldung am Neu-laden-Knopf: laeuft gerade ein Ladevorgang?
    loading: Boolean(view?.webContents?.isLoading?.()),
    canGoBack: Boolean(view?.webContents.navigationHistory.canGoBack()),
    canGoForward: Boolean(view?.webContents.navigationHistory.canGoForward()),
    // Was im eigenen Player offen ist.
    //
    // Die Oberflaeche liest ihren Zustand sonst allein aus der Anbieteransicht,
    // und die steht im Direktbetrieb irgendwo im Hintergrund - auf der
    // Staffelseite, beim Hoster, oder gar nicht mehr. Wer in einer Folge sitzt,
    // galt hier deshalb als "nichts offen": der ⇄ Knopf zum Hinzufuegen in eine
    // Watchparty war ausgerechnet dann weg, wenn es etwas hinzuzufuegen gab.
    spieler: spielerLauf && providerModel.isHttpUrl(spielerLauf.url || "")
      ? {
        url: spielerLauf.url,
        providerId: spielerLauf.providerId || "",
        titel: spielerLauf.titel || "",
        // Der Player ohne Video: er zeigt die Folgenliste. Der Titel ist
        // trotzdem offen und laesst sich teilen.
        auswahl: Boolean(spielerLauf.auswahl)
      }
      : null,
    favorites
  };
}

function buildNavigationUrl(input, provider) {
  const value = String(input || "").trim();
  if (value.length === 0) return provider.startUrl;
  if (providerModel.looksLikeUrl(value)) return providerModel.normalizeUrl(value);
  return providerModel.buildSearchUrl(provider, value);
}

async function searchAllProviders(query, signal, selectedProviders = enabledProviders(), zeitlimit = SUCHE_JE_ANBIETER_MS, onProgress) {
  const value = String(query || "").trim();
  if (!value) return [];

  // Ein Uebersetzer fuer die ganze Suche: alle Anbieter teilen ihn sich, und er
  // fragt erst, wenn ihn der erste braucht.
  const fremdtitel = fremdtitelLauf(value);
  const fertig = new Map();
  const targets = selectedProviders.map(async (provider, index) => {
    const frist = AbortSignal.timeout(zeitlimit);
    const eigen = signal ? AbortSignal.any([signal, frist]) : frist;
    let result;
    try {
      result = await searchProvider(provider, value, eigen, fremdtitel);
    } catch (error) {
      // Abgebrochen von aussen (neue Suche, Fenster zu): die ganze Suche endet.
      if (signal?.aborted) throw error;
      // Nur dieser Anbieter war zu langsam oder kaputt - die anderen zaehlen.
      result = providerSearchFailure(provider, providerModel.buildSearchUrl(provider, value),
        frist.aborted ? "Zeitüberschreitung bei der Suche" : (error?.message || "Nicht erreichbar"));
    }
    if (!signal?.aborted) {
      fertig.set(index, result);
      // Fertige Anbieter werden sofort nutzbar. Die Reihenfolge bleibt dabei
      // dieselbe wie im Endergebnis, unabhaengig von den Antwortzeiten.
      onProgress?.([...fertig.entries()].sort((a, b) => a[0] - b[0]).map(([, value]) => value));
    }
    return result;
  });

  return Promise.all(targets);
}

// Jeder Anbieter hat sein eigenes Zeitlimit. Vorher galt eines fuer alle
// zusammen: Google, YouTube und Filmo probierten bei einem langen Titel ihre
// zwei Dutzend Schreibweisen durch, das Limit lief ab - und mit ihm ging der
// laengst gefundene S.to-Treffer verloren. "Avatar" fand etwas, "Avatar - Die
// sieben Häfen" nie.
const SUCHE_JE_ANBIETER_MS = 12000;

async function searchProvider(provider, query, signal, fremdtitel = null) {
  const variants = searchQueryVariants(query);
  const versucht = new Set();
  let fallback = null;
  const frage = async (variant, filter = variant) => {
    versucht.add(variant);
    signal?.throwIfAborted();
    const result = await searchProviderVariant(provider, variant, signal, filter);
    if (!fallback) fallback = result;
    return result.results.length ? result : null;
  };

  // Erst die naheliegenden Schreibweisen: der Begriff, ohne Akzente, ohne e.
  const zuerst = variants.slice(0, 3);
  for (const variant of zuerst) {
    const result = await frage(variant);
    if (result) return { ...result, queryVariant: variant, queryVariants: variants };
  }

  // Dann ein Kernwort. Die Suche des Anbieters scheitert an langen Titeln:
  // S.to findet "Avatar - Die sieben Häfen" nicht, wohl aber "Avatar". Die
  // Antwort wird hier nach dem vollen Titel gefiltert - nur die Frage an den
  // Anbieter ist kuerzer. Das kommt vor den uebrigen Schreibweisen, denn die
  // Suche hat ein Zeitlimit, und zwei Dutzend Abrufe davor fressen es auf.
  for (const kern of kernwoerter(query)) {
    if (versucht.has(kern)) continue;
    const result = await frage(kern, query);
    if (result) return { ...result, queryVariant: kern, queryVariants: variants };
  }

  for (const variant of variants.slice(3)) {
    if (versucht.has(variant)) continue;
    const result = await frage(variant);
    if (result) return { ...result, queryVariant: variant, queryVariants: variants };
  }

  // Der Begriff selbst hat hier nichts gefunden. Vielleicht ist er der Titel in
  // einer anderen Sprache - "Frozen" steht bei den Anbietern als "Die
  // Eiskoenigin - Voellig unverfroren". Siehe fremdtitelSuchen().
  for (const titel of await fremdtitelListe(fremdtitel, signal)) {
    signal?.throwIfAborted();
    for (const variant of searchQueryVariants(titel).slice(0, FREMDTITEL_VARIANTEN)) {
      if (versucht.has(variant)) continue;
      const result = await frage(variant);
      if (result) {
        return {
          ...result,
          queryVariant: variant,
          queryVariants: variants,
          // Damit die Oberflaeche sagen kann, unter welchem Namen der Titel
          // hier laeuft. Ohne das stuenden fremde Treffer ohne Erklaerung da.
          fremdtitel: titel
        };
      }
    }
  }

  return fallback ? { ...fallback, queryVariants: variants } : providerSearchFailure(provider, providerModel.buildSearchUrl(provider, query), "Keine Suche");
}

// Hoechstens zwei kurze Anfragen: das erste und das laengste tragende Wort.
// Artikel und Zahlen allein taugen nicht, sie liefern beliebige Listen.
function kernwoerter(query) {
  const fuell = new Set(["the", "a", "an", "der", "die", "das", "den", "dem", "ein", "eine", "and", "und", "of", "von"]);
  const woerter = String(query || "").split(/[^\p{L}\p{N}]+/u)
    .filter((wort) => wort.length >= 3 && !fuell.has(wort.toLowerCase()) && !/^\d+$/.test(wort));
  if (woerter.length < 2) return [];
  // Das zweite Wort ist das laengste der uebrigen - nie noch einmal das erste.
  const laengstes = woerter.slice(1).sort((a, b) => b.length - a.length)[0];
  return [woerter[0], laengstes];
}

// Hoechstens so viele Schreibweisen je fremdem Titel. Die erste ist der Titel
// selbst, und der ist der aus der Datenbank - genau so schreibt ihn der
// Anbieter meistens auch. Was danach kommt, sind Umschreibungen fuer den
// Zweifelsfall; eine lange Reihe davon waere eine zweite vollstaendige Suche,
// und die Suche hat ein Zeitlimit.
const FREMDTITEL_VARIANTEN = 3;
// So lange wartet eine Suche auf die Uebersetzung. Das Nachschlagen selbst darf
// laenger dauern (es ist fuers Anreichern im Hintergrund gebaut) - hier sitzt
// aber jemand davor.
const FREMDTITEL_ZEITLIMIT_MS = 5000;

/**
 * Der gemeinsame, faule Uebersetzer einer Suche.
 *
 * <p>Faul, weil die meisten Suchen ihn nicht brauchen: wer den deutschen Titel
 * eingibt, findet ihn beim Anbieter, und dann wird nie gefragt. Gemeinsam,
 * weil sonst jeder Anbieter dieselbe Frage einzeln stellte.
 */
function fremdtitelLauf(query) {
  let lauf = null;
  return {
    async hole(signal) {
      if (!lauf) lauf = fremdtitelSuchen(query).catch(() => []);
      const frist = fremdtitelFrist(signal);
      try {
        return await Promise.race([lauf, frist.warten]);
      } finally {
        frist.fertig();
      }
    }
  };
}

/**
 * Die Frist, nach der die Suche ohne Uebersetzung weitermacht.
 *
 * <p>Was danach noch eintrifft, ist nicht verloren: der Lauf schreibt sein
 * Ergebnis in den Metadaten-Cache, und dieselbe Suche findet es beim naechsten
 * Mal dort - ohne Netz und ohne Warten.
 */
function fremdtitelFrist(signal) {
  let loesen = () => {};
  const warten = new Promise((fertig) => { loesen = fertig; });
  const zeit = setTimeout(() => loesen([]), FREMDTITEL_ZEITLIMIT_MS);
  zeit.unref?.();
  const abbruch = () => loesen([]);
  signal?.addEventListener?.("abort", abbruch, { once: true });
  return {
    warten,
    fertig() {
      clearTimeout(zeit);
      signal?.removeEventListener?.("abort", abbruch);
    }
  };
}

async function fremdtitelListe(fremdtitel, signal) {
  if (!fremdtitel) return [];
  const namen = await fremdtitel.hole(signal).catch(() => []);
  return Array.isArray(namen) ? namen : [];
}

// `filter`: wonach die Treffer geprueft werden. Ohne Angabe ist es die Frage
// selbst; bei der Kernwortsuche der volle Titel.
async function searchProviderVariant(provider, query, signal, filter = query) {
  const searchUrl = providerModel.buildSearchUrl(provider, query);
  try {
    signal?.throwIfAborted();
    const ajaxResults = await searchProviderAjax(provider, query, searchUrl, signal, filter).catch(error => {
      if (signal?.aborted || error?.name === "AbortError") throw error;
      return [];
    });
    signal?.throwIfAborted();
    if (ajaxResults.length) {
      return {
        providerId: provider.id,
        providerName: provider.name,
        searchUrl,
        results: ajaxResults
      };
    }

    const response = await anbieterAbruf(searchUrl, {
      headers: { "accept": "text/html,application/xhtml+xml" },
      signal,
      redirect: "follow"
    });
    const html = await response.text();
    if (istAnbieterAbfrage(response, html)) {
      return providerSearchFailure(provider, searchUrl, "cloudflare");
    }
    if (!response.ok) {
      return providerSearchFailure(provider, searchUrl, `HTTP ${response.status}`);
    }
    return {
      providerId: provider.id,
      providerName: provider.name,
      searchUrl,
      results: extractSearchLinks(html, searchUrl, filter, provider)
    };
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") throw error;
    return providerSearchFailure(provider, searchUrl, error.message || "Nicht erreichbar");
  }
}

/*
 * Die Suche laeuft ueber die Sitzung der Anbieteransichten. Nur dort liegen
 * die Cookies einer bestaetigten Cloudflare-Abfrage (cf_clearance), und sie
 * gelten nur zusammen mit derselben Browserkennung. Nodes fetch hatte weder
 * das eine noch das andere: S.to beantwortete die Suche dann mit der Abfrage
 * statt mit Treffern, und die Oberflaeche zeigte "keine Treffer".
 */
function anbieterAbruf(url, aufbau = {}) {
  const sitzung = typeof browserSession !== "undefined" ? browserSession : null;
  const headers = new Headers(aufbau.headers || {});
  if (sitzung) headers.set("user-agent", sitzung.getUserAgent());
  else if (!headers.has("user-agent")) headers.set("user-agent", "Mozilla/5.0 ELFIX/0.2");
  const optionen = { ...aufbau, headers };
  return sitzung ? sitzung.fetch(url, { ...optionen, credentials: "include" }) : fetch(url, optionen);
}

/**
 * Der Torwaechter antwortet mit einer Abfrageseite statt mit dem Inhalt.
 *
 * <p>Hier stand eine zweite, eigene Cloudflare-Erkennung neben der des
 * Players. Zwei Regelsaetze fuer dieselbe Frage laufen auseinander, und genau
 * das ist passiert: als AniWorld DDoS-Guard davorsetzte, merkte es der Player,
 * die Suche aber nicht. Sie hielt die Warteseite fuer eine Trefferliste ohne
 * Treffer - also "gibt es dort nicht" statt "bestaetige dich".
 *
 * <p>Jetzt entscheidet zuerst dieselbe Beweisregel wie ueberall sonst
 * ({@link cfSession.klassifizieren}). Die alte, lose Merkmalsliste bleibt als
 * zweite Linie darunter, aber weiterhin nur bei einer abweisenden Antwort: auf
 * HTTP 200 war sie nie ein Urteil und soll es nicht werden.
 */
function istAnbieterAbfrage(response, text) {
  if (cfSession.klassifizieren({ status: Number(response?.status) || 0,
    headers: response?.headers || {}, body: String(text || "") }).challenge) return true;
  if (![403, 429, 503].includes(Number(response?.status))) return false;
  return /challenge-platform|cf-turnstile|cf_chl_|just a moment|einen moment|\.well-known\/ddos-guard|ddos-guard\.net/i
    .test(String(text || "").slice(0, 20000));
}

// Seit dem Umzug von AniWorld (November 2026) antwortet /ajax/search mit 404.
// Eine tote Schnellsuche wird fuer sechs Stunden uebersprungen, statt jede
// Suche und jede Variante ~230 ms auf sie warten zu lassen (src/schnellsuche.js).
const schnellsucheStand = schnellsuche.erstellen();

async function searchProviderAjax(provider, query, searchUrl, signal, filter = query) {
  if (!usesAniWorldAjaxSearch(provider)) return [];
  const endpoint = new URL("/ajax/search", provider.startUrl).href;
  if (!schnellsucheStand.fragen(endpoint)) return [];
  const response = await anbieterAbruf(endpoint, {
    method: "POST",
    headers: {
      "accept": "application/json,text/javascript,*/*",
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      "x-requested-with": "XMLHttpRequest",
      "referer": searchUrl
    },
    signal,
    body: new URLSearchParams({ keyword: query }),
    redirect: "follow"
  });
  if (!response.ok) {
    schnellsucheStand.antwort(endpoint, response.status, false);
    return [];
  }
  const payload = await response.json().catch(() => null);
  signal?.throwIfAborted();
  schnellsucheStand.antwort(endpoint, response.status, Array.isArray(payload));
  if (!Array.isArray(payload)) return [];

  const tokens = queryTokens(filter);
  const seen = new Set();
  const results = [];
  for (const item of payload) {
    const href = absoluteHttpUrl(item?.link, endpoint);
    if (!href || seen.has(href) || isNoiseUrl(href) || !isProviderResultUrl(href, endpoint, provider)) continue;
    const title = usableResultTitle(cleanAnchorText(item?.title || "")) || titleFromPath(href);
    if (!title || isNoiseTitle(title) || !matchesQuery(title, href, tokens)) continue;
    seen.add(href);
    results.push({ title, url: href, image: "" });
    if (results.length >= 16) break;
  }
  return results;
}

// --- Das Bild eines Treffers, wenn die Trefferliste keines hergab ------------
//
// Der Normalfall ist der andere: das Bild steht im Verweis, den die Suche
// ohnehin ausliest, und kostet keinen einzigen Abruf (src/trefferbild.js).
//
// AniWorld ist die Ausnahme. Dort beantwortet /search?q=... nur einen Rahmen
// ohne Treffer - die Liste kommt per Ajax nach und traegt Titel, Beschreibung
// und Adresse, sonst nichts. Ein Bild gibt es bei diesem Anbieter erst auf der
// Titelseite.
//
// Deshalb wird es dort einzeln nachgeholt, und zwar nach der Suche: die Treffer
// stehen sofort da, die Bilder kommen nach. Gefragt wird nur fuer die Karten,
// die die Oberflaeche wirklich zeigt, und nur einmal je Adresse - auch ein
// leeres Ergebnis wird gemerkt, denn "dort war keines" ist eine Auskunft.
const suchbilder = new Map();
const suchbilderLaufen = new Map();
const SUCHBILDER_HOECHSTENS = 400;

function suchbildMerken(adresse, bild) {
  if (suchbilder.size >= SUCHBILDER_HOECHSTENS) {
    suchbilder.delete(suchbilder.keys().next().value);
  }
  suchbilder.set(adresse, bild);
  return bild;
}

async function sucheTrefferbild(providerId, url, title) {
  const provider = enabledProviders().find((item) => item.id === providerId);
  if (!provider) return "";
  // Die Startseite des Anbieters als Grundlage - und ausdruecklich nicht der
  // leere String: `new URL` zerbricht an einer leeren Grundlage, auch wenn die
  // Adresse selbst vollstaendig ist. Genau daran kam bei AniWorld kein
  // einziges Bild an, waehrend die anderen Anbieter ihre Bilder ohnehin schon
  // in der Trefferliste mitschicken und den Weg hier nie brauchten.
  const adresse = absoluteHttpUrl(url, provider.startUrl || url || "");
  if (!adresse) return "";
  if (suchbilder.has(adresse)) return suchbilder.get(adresse);
  // Zwei Karten koennen dieselbe Adresse tragen; ein Abruf reicht fuer beide.
  if (suchbilderLaufen.has(adresse)) return suchbilderLaufen.get(adresse);

  const treffer = { url: adresse, title: String(title || ""), thumbnail: "" };
  if (!isProviderWithSpecificArtwork(treffer, provider)) return "";

  const lauf = (async () => {
    const seite = favoriteArtworkPageUrl(treffer, provider);
    const bild = await fetchProviderArtwork(seite, treffer, provider).catch(() => "");
    return suchbildMerken(adresse, String(bild || ""));
  })().finally(() => suchbilderLaufen.delete(adresse));
  suchbilderLaufen.set(adresse, lauf);
  return lauf;
}

// --- Vorschlaege beim Tippen -------------------------------------------------
//
// Was hier NICHT passiert: die Suche aller Anbieter. Deren Trefferliste kommt
// aus HTML-Seiten, eine je Schreibweise und Anbieter - bei jedem Tastendruck
// waeren das dutzende Abrufe fremder Seiten. Die Vorschlaege nehmen deshalb nur
// Quellen, die eine einzelne, kurze Antwort geben:
//
//   1. Die Watchlist. Sie liegt im Speicher, kostet nichts und ist der
//      wahrscheinlichste Treffer - wer etwas vorgemerkt hat, sucht es wieder.
//      Diese Vorschlaege tragen ihre Adresse und lassen sich sofort oeffnen.
//   2. Die Schnellsuche der Anbieter, soweit einer eine hat: bei AniWorld
//      beantwortet /ajax/search eine Anfrage mit Titel und Adresse. Auch diese
//      Vorschlaege sind sofort oeffenbar.
//   3. Der eigene Metadaten-Cache. Deutsche und Originaltitel von allem, was
//      die Anreicherung schon aufgeloest hat - ohne Netz, auch ohne Relay.
//   4. Das Metadaten-Tor des Relays (TMDB und AniList). Das ist die Quelle fuer
//      Titel, die ELFIX noch nie gesehen hat. Sie tragen keine Adresse: ein
//      Klick darauf sucht danach, und weil der Vorschlag den deutschen Titel
//      nennt, findet die Suche ihn dann auch beim Anbieter.
//
// Die Reihenfolge ist genau diese: was sich oeffnen laesst, steht vor dem, was
// erst noch gesucht werden muss.
const VORSCHLAG_MAX = 8;
const VORSCHLAG_MIN_LAENGE = 2;
const VORSCHLAG_TIMEOUT_MS = 4000;
const VORSCHLAG_JE_QUELLE = 6;
const vorschlagCoordinator = createSearchCoordinator({ ttlMs: 30000, maxEntries: 40 });

/** Derselbe Schluessel fuer dieselbe Sache - Titel ohne Zierrat. */
function vorschlagSchluessel(titel) {
  return normalizeSearchText(titel);
}

function vorschlagAufnehmen(ziel, gesehen, eintrag) {
  const titel = String(eintrag?.titel || "").trim();
  const schluessel = vorschlagSchluessel(titel);
  if (!titel || !schluessel || gesehen.has(schluessel)) return;
  gesehen.add(schluessel);
  ziel.push({
    titel,
    jahr: sanitizePositiveNumber(eintrag.jahr) || 0,
    art: String(eintrag.art || ""),
    quelle: String(eintrag.quelle || ""),
    // Nur mit Adresse: dann oeffnet der Vorschlag den Titel direkt.
    url: providerModel.isHttpUrl(eintrag.url || "") ? String(eintrag.url) : "",
    providerId: String(eintrag.providerId || ""),
    providerName: String(eintrag.providerName || ""),
    bild: String(eintrag.bild || "")
  });
}

/** Die Watchlist - im Speicher, ohne Netz, mit Adresse. */
function vorschlaegeAusWatchlist(frage) {
  const gesucht = normalizeSearchText(frage);
  if (!gesucht) return [];
  const treffer = [];
  for (const favorite of favorites) {
    if (favorite?.favorite === false) continue;
    const titel = String(favorite?.title || "");
    const name = normalizeSearchText(titel);
    if (!name || !name.includes(gesucht)) continue;
    treffer.push({
      titel,
      art: String(favorite.type || ""),
      quelle: "watchlist",
      url: favorite.url,
      providerId: favorite.providerId,
      providerName: favorite.providerName,
      bild: favorite.thumbnail || "",
      // Der Anfang wiegt schwerer als die Mitte.
      gewicht: name.startsWith(gesucht) ? 2 : 1
    });
  }
  return treffer
    .sort((links, rechts) => rechts.gewicht - links.gewicht || links.titel.localeCompare(rechts.titel))
    .slice(0, VORSCHLAG_JE_QUELLE);
}

/** Die Schnellsuche der Anbieter, die eine haben. Eine Anfrage je Anbieter. */
async function vorschlaegeVonAnbietern(frage, signal) {
  const anbieter = enabledProviders().filter((provider) => usesAniWorldAjaxSearch(provider));
  if (!anbieter.length) return [];
  const laeufe = await Promise.all(anbieter.map(async (provider) => {
    const searchUrl = providerModel.buildSearchUrl(provider, frage);
    const treffer = await searchProviderAjax(provider, frage, searchUrl, signal).catch(() => []);
    return treffer.slice(0, VORSCHLAG_JE_QUELLE).map((eintrag) => ({
      titel: eintrag.title,
      quelle: "anbieter",
      url: eintrag.url,
      providerId: provider.id,
      providerName: provider.name,
      bild: eintrag.image || ""
    }));
  }));
  return laeufe.flat();
}

/** Der eigene Cache und das Relay - beides ueber denselben Client. */
function vorschlaegeAusMetadaten(frage) {
  try {
    return metadatenClient().vorschlaegeAusCache(frage, VORSCHLAG_JE_QUELLE)
      .map((eintrag) => ({ ...eintrag, quelle: "cache" }));
  } catch {
    return [];
  }
}

async function vorschlaegeVomRelay(frage) {
  try {
    const liste = await metadatenClient().vorschlagen(frage);
    return liste.map((eintrag) => ({ ...eintrag, quelle: eintrag.quelle || "relay" }));
  } catch {
    return [];
  }
}

async function suchvorschlaege(frage, signal) {
  const wert = String(frage || "").trim();
  if (wert.length < VORSCHLAG_MIN_LAENGE) return [];
  // Nebeneinander: die langsamste Quelle bestimmt die Wartezeit, und eine, die
  // ausfaellt, nimmt die anderen nicht mit.
  const [anbieter, relay] = await Promise.all([
    vorschlaegeVonAnbietern(wert, signal).catch(() => []),
    vorschlaegeVomRelay(wert)
  ]);
  signal?.throwIfAborted();
  const fertig = [];
  const gesehen = new Set();
  for (const liste of [vorschlaegeAusWatchlist(wert), anbieter, vorschlaegeAusMetadaten(wert), relay]) {
    for (const eintrag of liste) {
      vorschlagAufnehmen(fertig, gesehen, eintrag);
      if (fertig.length >= VORSCHLAG_MAX) return fertig;
    }
  }
  return fertig;
}

// Empfehlungen: von jeder aktiven Anbieterseite ein paar Titel von der
// Startseite lesen und abwechselnd mischen, damit jede Seite vorkommt.
// Der Kalender der Anbieter.
//
// Die Rechnung steht in `kalender.js` - zusammen mit den beiden Parsern in
// `discover.js` ist das derselbe Kalender, den auch die Android-App zeigt.
// Hier bleibt nur die eine Bindung an Electron: der Abruf einer Anbieterseite
// samt ihrer Kekse.
const kalenderLauf = kalender.erstellen({
  holen: (adresse) => fetchProviderHtml(adresse),
  anbieter: () => enabledProviders(),
  protokoll: (zeile) => console.log(`[ELFIX KALENDER] ${zeile}`)
});

async function ladeKalender(refresh) {
  const daten = await kalenderLauf.laden(Boolean(refresh));
  return { ...daten, entries: (daten?.entries || []).map(entry => ({ ...entry,
    seen: spoilerschutz.folgeIstGesehen(entry, spoilerAbgeschlosseneFolgen(entry.url))
  })) };
}


// --- Watchparty --------------------------------------------------------------
// Gemeinsam an einer Serie dranbleiben. Nichts wird von selbst geteilt: jemand
// stellt eine Serie in den Raum, alle sehen sie als Vorschlag, und wer mitmacht,
// tritt bei. Erst ab dann fliesst der Fortschritt dieser Serie zwischen den
// Beigetretenen - und zwar in beide Richtungen, also auch in die eigene
// Weiterschauen-Liste.

// Was dieses Geraet eingestellt hat und wo es dabei ist, steht auch lokal.
// Damit ueberlebt die Watchparty ein Update der App genauso wie einen Neustart
// des Relays: fehlt beim Verbinden etwas, wird es wieder eingetragen.
function loadWatchpartyLocal() {
  try {
    const roh = nutzerdatenLesen(WATCHPARTY_FILE, "watchparty", null);
    // Aus der Zeit mit nur einem Raum stehen in "joined" blosse Schluessel.
    // Ohne Raum daran gehoert der Eintrag dem einzigen, den es damals gab.
    const alterRaum = String(settings?.watchparty?.rooms?.[0] || "");
    return {
      shared: (Array.isArray(roh?.shared) ? roh.shared : []).map((eintrag) => ({
        ...eintrag,
        room: String(eintrag?.room || alterRaum)
      })),
      joined: (Array.isArray(roh?.joined) ? roh.joined : []).map((eintrag) => (
        typeof eintrag === "string"
          ? { key: eintrag, room: alterRaum }
          : {
            key: String(eintrag?.key || ""), room: String(eintrag?.room || alterRaum),
            ...(watchpartyOperationsZeit(eintrag?.at) ? { at: Number(eintrag.at) } : {})
          }
      )).filter((eintrag) => eintrag.key),
      left: watchpartyOperationenLesen(roh?.left, "left"),
      roomOps: watchpartyOperationenLesen(roh?.roomOps, "room")
    };
  } catch {
    return { shared: [], joined: [], left: [], roomOps: [] };
  }
}

function watchpartyOperationsZeit(wert) {
  const at = Number(wert);
  return Number.isFinite(at) && at > 0 && at <= Date.now() + 10 * 60 * 1000 ? at : 0;
}

function watchpartyOperationenLesen(liste, art) {
  const aus = new Map();
  for (const roh of Array.isArray(liste) ? liste : []) {
    const room = String(roh?.room || "").trim();
    const at = watchpartyOperationsZeit(roh?.at);
    if (!room || !at) continue;
    if (art === "room" && typeof roh?.present !== "boolean") continue;
    const key = art === "left" ? String(roh?.key || "") : "";
    if (art === "left" && !key) continue;
    const id = art === "left" ? `${room}|${key}` : room;
    const op = art === "left" ? { room, key, at }
      : { room, present: Boolean(roh?.present), at };
    if (!aus.has(id) || aus.get(id).at < at) aus.set(id, op);
  }
  return [...aus.values()];
}

function saveWatchpartyLocal() {
  try {
    ensureDataDir();
    nutzerdatenSchreiben(WATCHPARTY_FILE, JSON.stringify(watchpartyLokal));
  } catch {
    // Ohne die Datei geht nur die Wiederherstellung verloren, sonst nichts.
  }
}

function watchpartyZustandAusEintraegen(eintraege) {
  return {
    shared: eintraege.filter((eintrag) => eintrag.mine).map((eintrag) => ({
      key: eintrag.key,
      room: eintrag.room || "",
      url: eintrag.url,
      title: eintrag.title,
      providerName: eintrag.providerName,
      thumbnail: eintrag.thumbnail,
      type: eintrag.type,
      season: eintrag.season,
      episode: eintrag.episode
    })),
    joined: eintraege
      .filter((eintrag) => eintrag.joined)
      .map((eintrag) => ({ key: eintrag.key, room: eintrag.room || "" }))
  };
}

// Jeder Raum ist eine eigene Verbindung. Ein Zustand aus Bangus sagt nichts
// ueber einen noch nicht verbundenen Raum aus und darf dessen lokale Vorlage
// deshalb nicht aus der Datei loeschen. Entfernte Raumcodes verschwinden
// dagegen sofort: sie wurden bewusst aus den Einstellungen genommen.
function watchpartyZustandFuerSpeicher(eintraege, bisher, eingerichtet, bestaetigt) {
  const aktuell = watchpartyZustandAusEintraegen(Array.isArray(eintraege) ? eintraege : []);
  const raeume = eingerichtet instanceof Set ? eingerichtet : new Set(eingerichtet || []);
  const fertig = bestaetigt instanceof Set ? bestaetigt : new Set(bestaetigt || []);
  const zusammen = (art) => [
    ...(Array.isArray(bisher?.[art]) ? bisher[art] : []).filter((eintrag) => {
      const room = String(eintrag?.room || "");
      return raeume.has(room) && !fertig.has(room);
    }),
    ...aktuell[art].filter((eintrag) => fertig.has(String(eintrag?.room || "")))
  ];
  const alteZeit = new Map((bisher?.joined || []).map((eintrag) => [
    `${eintrag.room || ""}|${eintrag.key || ""}`, watchpartyOperationsZeit(eintrag.at)
  ]));
  const joined = zusammen("joined").map((eintrag) => {
    const at = alteZeit.get(`${eintrag.room || ""}|${eintrag.key || ""}`) || 0;
    return at ? { ...eintrag, at } : eintrag;
  });
  return {
    shared: zusammen("shared"),
    joined,
    left: watchpartyOperationenLesen(bisher?.left, "left"),
    roomOps: watchpartyOperationenLesen(bisher?.roomOps, "room")
  };
}

function rememberWatchpartyState(eintraege) {
  const vorher = watchpartyLokal;
  watchpartyLokal = watchpartyZustandFuerSpeicher(
    eintraege,
    vorher,
    new Set(watchparty.codes),
    watchpartyZustandBestaetigt
  );
  // Erst ein bestaetigter Relay-Zustand darf aus einer Mitgliedschaft eine
  // Operation machen. Damit werden auch Rauswurf, geloeschter Titel und
  // bestaetigter Grabstein als dauerhaftes Verlassen an andere eigene Geraete
  // weitergegeben; ein Verbindungsloch erzeugt dagegen keinen Tombstone.
  const alt = new Set((vorher.joined || []).map((e) => `${e.room}|${e.key}`));
  const neu = new Set((watchpartyLokal.joined || []).map((e) => `${e.room}|${e.key}`));
  for (const id of new Set([...alt, ...neu])) {
    const trenner = id.indexOf("|");
    const room = id.slice(0, trenner);
    const key = id.slice(trenner + 1);
    if (!watchpartyZustandBestaetigt.has(room) || alt.has(id) === neu.has(id)) continue;
    const bekannteZeit = Math.max(0,
      ...(vorher.joined || []).filter((e) => `${e.room}|${e.key}` === id)
        .map((e) => watchpartyOperationsZeit(e.at)),
      ...(vorher.left || []).filter((e) => `${e.room}|${e.key}` === id)
        .map((e) => watchpartyOperationsZeit(e.at))
    );
    watchpartyMitgliedschaftLokalSetzen(
      key, room, neu.has(id), Math.max(watchpartyAenderungsZeit(), bekannteZeit + 1)
    );
  }
  saveWatchpartyLocal();
  geraeteAbgleichSpaeter();
}

function watchpartyAenderungsZeit() {
  try {
    const at = Number(geraete?.jetzt?.());
    if (watchpartyOperationsZeit(at)) return at;
  } catch {}
  return Date.now();
}

function watchpartyMitgliedschaftLokalSetzen(key, room, dabei, at = watchpartyAenderungsZeit()) {
  const schluessel = String(key || "");
  const raum = String(room || "").trim();
  const passt = (eintrag) => eintrag.key === schluessel && String(eintrag.room || "") === raum;
  const bekannt = Math.max(0,
    ...(watchpartyLokal.joined || []).filter((eintrag) => passt(eintrag))
      .map((eintrag) => watchpartyOperationsZeit(eintrag.at)),
    ...(watchpartyLokal.left || []).filter((eintrag) => passt(eintrag))
      .map((eintrag) => watchpartyOperationsZeit(eintrag.at))
  );
  const zeit = watchpartyOperationsZeit(Math.max(Number(at) || 0, bekannt + 1));
  if (!schluessel || !raum || !zeit) return false;
  watchpartyLokal.joined = (watchpartyLokal.joined || []).filter((eintrag) => !passt(eintrag));
  watchpartyLokal.left = (watchpartyLokal.left || []).filter((eintrag) => !passt(eintrag));
  if (dabei) watchpartyLokal.joined.push({ key: schluessel, room: raum, at: zeit });
  else watchpartyLokal.left.push({ key: schluessel, room: raum, at: zeit });
  return true;
}

function watchpartyRaeumeLokalSetzen(vorher, nachher, at = watchpartyAenderungsZeit()) {
  const alt = new Set((vorher || []).map((room) => String(room || "").trim()).filter(Boolean));
  const neu = new Set((nachher || []).map((room) => String(room || "").trim()).filter(Boolean));
  let geaendert = false;
  const ops = new Map((watchpartyLokal.roomOps || []).map((op) => [op.room, op]));
  for (const room of new Set([...alt, ...neu])) {
    if (alt.has(room) === neu.has(room)) continue;
    const zeit = watchpartyOperationsZeit(Math.max(
      Number(at) || 0, watchpartyOperationsZeit(ops.get(room)?.at) + 1
    ));
    if (!zeit) continue;
    ops.set(room, { room, present: neu.has(room), at: zeit });
    // Ein entfernter Raum soll beim spaeteren Wiederhinzufuegen nicht seine
    // alten Mitgliedschaften aus einem Legacy-Snapshot zurueckbekommen.
    if (!neu.has(room)) {
      for (const eintrag of [...(watchpartyLokal.joined || [])]) {
        if (String(eintrag.room || "") === room) {
          watchpartyMitgliedschaftLokalSetzen(eintrag.key, room, false, zeit);
        }
      }
      watchpartyLokal.shared = (watchpartyLokal.shared || [])
        .filter((eintrag) => String(eintrag.room || "") !== room);
    }
    geaendert = true;
  }
  if (geaendert) watchpartyLokal.roomOps = [...ops.values()];
  return geaendert;
}

function offeneWatchpartyWiederherstellung(eintraege, raum) {
  const imRaum = eintraege.filter((eintrag) => eintrag.room === raum);
  let offen = 0;
  for (const eigen of watchpartyLokal.shared) {
    if (eigen.room === raum && !imRaum.some((eintrag) => eintrag.key === eigen.key)) offen += 1;
  }
  for (const dabei of watchpartyLokal.joined) {
    if (dabei.room !== raum) continue;
    const eintrag = imRaum.find((item) => item.key === dabei.key);
    if (!eintrag?.joined) offen += 1;
  }
  for (const weg of watchpartyLokal.left || []) {
    if (weg.room !== raum) continue;
    const eintrag = imRaum.find((item) => item.key === weg.key);
    if (eintrag?.joined) offen += 1;
  }
  return offen;
}

// Einmal je Verbindung: fehlende eigene Titel neu einstellen und
// Mitgliedschaften wieder eintragen. Bewusst Verlassenes bleibt draussen, weil
// es beim Verlassen aus der lokalen Liste fliegt.
function restoreWatchparty(eintraege, raum) {
  if (!raum) return { empfangen: false, neu: false, nachgetragen: 0, offen: 0 };
  const verbunden = watchparty.status().rooms
    .some((eintrag) => eintrag.room === raum && eintrag.connected);
  if (!verbunden) return { empfangen: false, neu: false, nachgetragen: 0, offen: 0 };
  if (watchpartyWiederhergestellt.has(raum)) {
    return {
      empfangen: true, neu: false, nachgetragen: 0,
      offen: offeneWatchpartyWiederherstellung(eintraege, raum)
    };
  }
  watchpartyWiederhergestellt.add(raum);
  const imRaum = eintraege.filter((eintrag) => eintrag.room === raum);

  let nachgetragen = 0;
  for (const eigen of watchpartyLokal.shared) {
    if (eigen.room !== raum) continue;
    if (imRaum.some((eintrag) => eintrag.key === eigen.key)) continue;
    // Ausdruecklich als Nachtrag: das Relay laesst einen Titel liegen, den
    // jemand herausgenommen hat. Ohne diese Kennzeichnung holte genau diese
    // Schleife ihn bei jeder Verbindung zurueck - auf dem Geraet, das beim
    // Entfernen aus war, und damit fuer alle.
    watchparty.teilen(eigen, raum, true);
    nachgetragen += 1;
  }
  // Ein ausdrueckliches Leave wird ebenfalls nach einem Offline-Zeitraum
  // nachgetragen. Das ist besonders beim entfernten und spaeter erneut
  // hinzugefuegten Raum wichtig: das Relay kann die alte Mitgliedschaft noch
  // kennen, der lokale Tombstone ist aber der neuere Benutzerwunsch.
  for (const weg of watchpartyLokal.left || []) {
    if (weg.room !== raum) continue;
    const eintrag = imRaum.find((item) => item.key === weg.key);
    if (!eintrag?.joined) continue;
    watchparty.verlassen(weg.key, raum);
    nachgetragen += 1;
  }
  for (const dabei of watchpartyLokal.joined) {
    if (dabei.room !== raum) continue;
    const eintrag = imRaum.find((item) => item.key === dabei.key);
    if (!eintrag || eintrag.joined) continue;
    watchparty.beitreten(dabei.key, raum);
    nachgetragen += 1;
  }
  if (nachgetragen) {
    console.log(`[ELFIX WATCHPARTY] ${nachgetragen} Eintrag/Eintraege in „${raum}“ wiederhergestellt`);
  }
  return {
    empfangen: true, neu: true, nachgetragen,
    offen: offeneWatchpartyWiederherstellung(eintraege, raum)
  };
}

function bestaetigeWatchpartyZustand(raum, wiederherstellung) {
  if (!raum || !wiederherstellung?.empfangen) return;
  // Solange eine ausdrueckliche Verwaltungsaktion oder ein Restore-Buendel
  // seine geordnete Quittung noch nicht hat, darf auch ein dazwischen
  // eintreffender alter Snapshot den lokalen Wunsch nicht umdrehen.
  if (watchpartyWiederherstellungsBarrieren.has(raum)) return;
  // Erst wenn jeder erwartete Titel und jeder erwartete Beitritt im Snapshot
  // steht, ist der Raum speicherbar. Bei acht Enter-Nachrichten bestaetigt die
  // erste Antwort nur eine davon; ein Abbruch danach darf die anderen sieben
  // Vorlagen nicht loeschen. Ein vom Relay abgelehnter Nachtrag bleibt ebenso
  // offen und kann dadurch keinen lokalen Bestand als erfolgreich ueberschreiben.
  if (wiederherstellung.offen === 0) {
    watchpartyZustandBestaetigt.add(raum);
    return;
  }

  // Fehlende Eintraege koennen absichtlich nicht wiederherstellbar sein: ein
  // Share-Nachtrag trifft auf einen Grabstein, oder ein Join nennt einen Titel,
  // der nicht mehr im Raum steht. Das Relay antwortet darauf bewusst nicht mit
  // einem neuen Zustand. Eine geordnete timeack-Barriere sagt trotzdem exakt,
  // wann alle davor verschickten Nachtraege abgearbeitet sind. Erst dann gilt
  // der zuletzt empfangene Raumzustand samt solcher Tombstones als verbindlich.
  if (!wiederherstellung.neu || !wiederherstellung.nachgetragen
  ) return;
  watchpartyRaumBarriereStarten(raum);
}

function watchpartyRaumBarriereStarten(raum, ersetzen = false) {
  const code = String(raum || "").trim();
  if (!code || (!ersetzen && watchpartyWiederherstellungsBarrieren.has(code))) return false;
  const generation = ++watchpartyBarriereNummer;
  watchpartyZustandBestaetigt.delete(code);
  watchpartyWiederherstellungsBarrieren.set(code, generation);
  const begonnen = watchparty.barriere(code, () => {
    // Zwei schnelle Taten im selben Raum haben zwei geordnete Quittungen.
    // Die erste darf nur sich selbst abschliessen; inzwischen ist aber die
    // zweite Generation massgeblich und wartet auf ihre eigene Antwort.
    if (watchpartyWiederherstellungsBarrieren.get(code) !== generation) return;
    watchpartyWiederherstellungsBarrieren.delete(code);
    const verbunden = watchparty.status().rooms
      .some((eintrag) => eintrag.room === code && eintrag.connected);
    // Eine alte Quittung darf nach Raumwechsel oder Verbindungsabbruch keinen
    // neuen Lauf bestaetigen. Die einzelne Watchparty verwirft ihre offenen
    // Barrieren beim Trennen ebenfalls.
    if (!verbunden) return;
    watchpartyZustandBestaetigt.add(code);
    rememberWatchpartyState(watchpartyShared);
    raeumeWatchpartyEintraegeAuf();
  });
  if (!begonnen && watchpartyWiederherstellungsBarrieren.get(code) === generation) {
    watchpartyWiederherstellungsBarrieren.delete(code);
  }
  return begonnen;
}

// Nur im Arbeitsspeicher: der Player behaelt den Chat beim Folgenwechsel.
const watchpartyChatNachrichten = new Map();
let watchpartyChatNummer = 0;
const watchparty = new WatchpartyRaeume({
  onDeviceIdentity: ({ deviceId, deviceSecret }) => {
    const vorher = settings.watchparty || {};
    const kennung = deviceId || vorher.deviceId || "";
    const geheimnis = deviceSecret || vorher.deviceSecret || "";
    if (vorher.deviceId === kennung && vorher.deviceSecret === geheimnis) return;
    settings.watchparty = { ...vorher, deviceId: kennung, deviceSecret: geheimnis };
    saveSettings();
  },
  onState: (eintraege, raum) => {
    watchpartyShared = eintraege;
    spielerFillerRaumAktualisieren();
    pushWatchpartyLiveState();
    const wiederherstellung = restoreWatchparty(eintraege, raum);
    bestaetigeWatchpartyZustand(raum, wiederherstellung);
    raumEintraegeSichern(eintraege);
    // Aufraeumen und Merken erst, wenn der Zustand steht: die eben
    // verschickten Beitritte kommen erst mit dem naechsten Zustand zurueck.
    watchpartyZustandSichernSpaeter();
    sendWatchpartyItems();
    sendSpielerChatStatus();
  },
  onQueue: (nachricht) => raumQueueNachricht(nachricht, "normal"),
  onSpoiler: (nachricht, raum) => {
    spoilerRaumStaende.set(`${raum || nachricht.room}|${nachricht.key}`, nachricht);
    spielerSpoilerAktualisieren();
  },
  onProgress: (key, fortschritt, raum) => applyWatchpartyProgress(key, fortschritt, raum),
  onControl: (nachricht) => applyWatchpartyControl(nachricht).catch(() => {}),
  onWatchstate: (nachricht) => sendWatchpartyWatchstate(nachricht),
  // Alles mit "yt" davor gehoert der YouTube-Watchparty. Hier wird es nur
  // weitergereicht - die Watchparty fuer Serien sieht es nie.
  onYoutube: (nachricht) => { youtubeParty.nachricht(nachricht); },
  // Der Chat aendert nichts am Raumzustand - er wird nur weitergereicht.
  onChat: (nachricht) => watchpartyChatZeigen(nachricht),
  onVoice: (nachricht) => sprachchatFenster?.nachricht(nachricht),
  onWrapped: (nachricht) => wrappedPartyNachricht(nachricht),
  onConnection: (raum, offen) => {
    if (!offen && spielerLauf?.naechsteWartend?.raum === raum) {
      spielerLauf.naechsteWartend = null;
      spielerBefehl({ tun: "weiter-fehler", auftragId: spielerLauf.id,
        grund: "Keine Verbindung zur Watchparty. Bitte erneut versuchen." });
    }
    youtubeParty.verbindung(raum, offen);
    sprachchatFenster?.aktualisieren();
  },
  onStatus: (status, raum) => {
    sprachchatFenster?.aktualisieren();
    sendSpielerChatStatus();
    // Nach einem Verbindungsabbruch wird beim naechsten Zustand erneut
    // nachgetragen, was fehlt - je Raum getrennt.
    for (const eintrag of status.rooms || []) {
      if (!eintrag.connected) {
        for (const lauf of queueVorbereitungen.values()) {
          if (lauf.room === eintrag.room) raumQueueAbbrechen({ room: lauf.room, startId: lauf.startId, reason: "lease-expired" }, lauf.mode).catch(() => {});
        }
        queueBestaetigt.delete(eintrag.room + "|normal");
        queueBestaetigt.delete(eintrag.room + "|youtube");
        for (const key of spoilerRaumStaende.keys()) if (key.startsWith(`${eintrag.room}|`)) spoilerRaumStaende.delete(key);
        for (const key of spoilerGesendet.keys()) if (key.startsWith(`${eintrag.room}|`)) spoilerGesendet.delete(key);
        watchpartyWiederhergestellt.delete(eintrag.room);
        watchpartyZustandBestaetigt.delete(eintrag.room);
        watchpartyWiederherstellungsBarrieren.delete(eintrag.room);
      }
    }
    if (raum && !status.rooms?.some((eintrag) => eintrag.room === raum)) {
      watchpartyWiederhergestellt.delete(raum);
      watchpartyZustandBestaetigt.delete(raum);
      watchpartyWiederherstellungsBarrieren.delete(raum);
    }
    pushWatchpartyLiveState();
    // Der YouTube-Modus haengt am selben Raum: faellt der weg oder kommt er
    // zurueck, muss er das erfahren.
    youtubePartySync();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("watchparty:state", status);
  }
});

// Die Sprachsuche (siehe sprachsuche-fenster.js) und seit 10.12.2026 der
// Sprachassistent dahinter (sprachassistent.js): "er soll verschiedene
// Sprachen können und Befehle ausführen wie irgendeine Serie öffnen oder Folge
// switchen". Ein erkannter Satz geht nicht mehr direkt als Suche an die
// Oberflaeche, sondern erst durch den Assistenten - der sucht nur noch, wenn
// der Satz kein Befehl ist.
let sprachsuche = null;
const sprachmodelle = new Map();

// Die Sprache der Erkennung: eingestellt, sonst die des Systems, sonst Deutsch.
function sprachsucheSprache() {
  const wahl = settings.sprachsuche?.sprache;
  if (SPRACHSUCHE_SPRACHEN.includes(wahl)) return wahl;
  const system = [...(app.getPreferredSystemLanguages?.() || []), app.getLocale?.() || ""];
  for (const eintrag of system) {
    const kurz = String(eintrag || "").slice(0, 2).toLowerCase();
    if (SPRACHSUCHE_SPRACHEN.includes(kurz)) return kurz;
  }
  return "de";
}

function sprachmodellFuer(sprache) {
  if (!sprachmodelle.has(sprache)) {
    const { MODELLE, erstellen } = require("./sprachmodell");
    sprachmodelle.set(sprache, erstellen({
      verzeichnis: path.join(app.getPath("userData"), "sprachsuche"),
      abrufen: (url) => net.fetch(url),
      modell: MODELLE[sprache] || MODELLE.de
    }));
  }
  return sprachmodelle.get(sprache);
}

function sprachsucheHolen() {
  if (!sprachsuche) {
    sprachsuche = require("./sprachsuche-fenster").erstellen({
      BrowserWindow, session, ipcMain: nativeIpcMain,
      modell: () => sprachmodellFuer(sprachsucheSprache()),
      melden: sprachsucheMelden,
      konfig: () => ({ empfindlichkeit: settings.assistent?.empfindlichkeit, mikrofon: settings.assistent?.mikrofon, genau: asrBereit() })
    });
  }
  return sprachsuche;
}

function sprachsucheAnOberflaeche(ereignis) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("sprachsuche:ereignis", ereignis);
  if (ereignis?.typ === "phase") assistentOverlayZeigen(ereignis.phase, ereignis.phase === "antworten" ? ereignis.text : ASSISTENT_PHASEN[ereignis.phase]);
  else if (ereignis?.typ === "antwort") assistentOverlayZeigen("antworten", ereignis.text);
}

// "Hey ELFIX" im Vollbild: Player und Anbieterseite liegen dann ueber der
// Oberflaeche und verdecken deren Anzeige (gemeldet 15.12.2026). Ein kleines,
// durchsichtiges Fenster ganz oben zeigt sie - nur im Vollbild, ohne Fokus,
// Klicks gehen hindurch.
let assistentOverlay = null;
let assistentOverlayUhr = null;
const OVERLAY_SEITE = "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>html,body{margin:0;background:transparent;overflow:hidden;font:600 15px/1.2 "Segoe UI",system-ui,sans-serif}
#p{position:absolute;left:50%;top:6px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);
padding:10px 18px;border-radius:999px;background:rgba(10,14,22,.9);color:#fff;border:1px solid rgba(255,255,255,.14);
box-shadow:0 10px 30px rgba(0,0,0,.45);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#p i{width:10px;height:10px;border-radius:50%;background:#e5484d;flex:none;animation:a 1.1s ease-in-out infinite}
#p[data-phase=antworten] i{background:#3d92ff;animation:none}#p span{overflow:hidden;text-overflow:ellipsis}
@keyframes a{50%{opacity:.35}}</style></head><body><div id="p"><i></i><span></span></div>
<script>function setze(phase,text){const p=document.getElementById("p");p.dataset.phase=phase;p.querySelector("span").textContent=text;}</script></body></html>`);

function assistentImVollbild() {
  return Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFullScreen());
}

function assistentOverlayZeigen(phase, text) {
  clearTimeout(assistentOverlayUhr);
  const anzeige = String(text || "").slice(0, 160);
  if (phase === "bereit" || !anzeige || !assistentImVollbild()) {
    if (assistentOverlay && !assistentOverlay.isDestroyed()) assistentOverlay.hide();
    return;
  }
  if (!assistentOverlay || assistentOverlay.isDestroyed()) {
    assistentOverlay = new BrowserWindow({
      width: 560, height: 64, show: false, frame: false, transparent: true, resizable: false, movable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, title: "ELFIX · Hey ELFIX",
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true }
    });
    assistentOverlay.setAlwaysOnTop(true, "screen-saver");
    assistentOverlay.setIgnoreMouseEvents(true);
    assistentOverlay.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    assistentOverlay.webContents.on("will-navigate", (ereignis) => ereignis.preventDefault());
    assistentOverlay.loadURL(OVERLAY_SEITE).catch(() => {});
  }
  const { screen } = require("electron");
  const bereich = screen.getDisplayMatching(mainWindow.getBounds()).bounds;
  assistentOverlay.setBounds({ x: Math.round(bereich.x + (bereich.width - 560) / 2), y: bereich.y + 18, width: 560, height: 64 });
  const setzen = () => assistentOverlay?.webContents.executeJavaScript(`setze(${JSON.stringify(phase)}, ${JSON.stringify(anzeige)})`, true).catch(() => {});
  if (assistentOverlay.webContents.isLoading()) assistentOverlay.webContents.once("did-finish-load", setzen); else setzen();
  if (!assistentOverlay.isVisible()) assistentOverlay.showInactive();
  assistentOverlayUhr = setTimeout(() => { if (assistentOverlay && !assistentOverlay.isDestroyed()) assistentOverlay.hide(); },
    phase === "antworten" ? 6000 : phase === "zuhoeren" ? 12000 : 30000);
  assistentOverlayUhr.unref?.();
}

function hauptfensterNachVorn() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function sprachsucheMelden(ereignis) {
  // Das Weckwort: die KI schon hochfahren, waehrend der Satz noch gesprochen
  // wird, und den Film leiser machen, damit die Erkennung ihn nicht hoert.
  if (ereignis.typ === "weckwort") {
    if (kiBereit()) kiLaufzeitHolen().vorwaermen();
    if (asrBereit()) kiAsrHolen().vorwaermen();
    if (natuerlicheStimmeAktiv()) kiStimmeHolen().vorwaermen({ tempo: settings.assistent?.tempo || 1.1 });
    assistentDuckSetzen(true);
    // Ein Verdacht aus dem Teilergebnis zeigt nichts an - erst das bestaetigte
    // Weckwort sagt "Ich hoere".
    if (ereignis.vorlaeufig) return;
    sprachsucheAnOberflaeche({ typ: "phase", phase: "zuhoeren", text: "" });
  }
  if (ereignis.typ === "gesprochen") {
    assistentSprichtGerade = false;
    assistentDuckSetzen(false);
    return;
  }
  if (ereignis.typ === "nichts") {
    assistentDuckSetzen(false);
    sprachsucheAnOberflaeche({ typ: "phase", phase: "bereit", text: "" });
  }
  if (ereignis.typ === "weckpruefung") {
    weckwortZweitpruefen(ereignis).catch(() => {});
    return;
  }
  // Wer "Hey Elfix" sagt, schaut vielleicht gerade nicht hin: das Fenster
  // kommt nach vorn, damit man sieht, dass zugehoert wird.
  // (Ein Weckwort, das nur Vosk gehoert hat, wird erst noch geprueft.)
  if (ereignis.typ === "weckwort" || (ereignis.typ === "anfrage" && ereignis.quelle === "weckwort" && !ereignis.mitWeckwort)) hauptfensterNachVorn();
  if (ereignis.typ === "anfrage") {
    weckwortVonVoskGilt(ereignis).then((gilt) => (gilt ? befehlGenauErkennen(ereignis) : null)).then((genau) => {
      if (!genau || genau.leer) {
        console.log(`[ELFIX ERKENNUNG] ${genau ? "Nach dem Weckwort war nichts zu verstehen" : "Vosk hoerte das Weckwort, die genaue Erkennung nicht - verworfen"}`);
        assistentDuckSetzen(false);
        sprachsucheAnOberflaeche({ typ: "phase", phase: "bereit", text: "" });
        return undefined;
      }
      if (ereignis.mitWeckwort) hauptfensterNachVorn();
      // Nur "Hey Elfix", kein Befehl: weiter auf den Befehl hoeren.
      if (genau.nurWeckwort) {
        console.log(`[ELFIX ERKENNUNG] nur das Weckwort ("${ereignis.roh || ""}") - warte auf den Befehl`);
        sprachsuche?.geweckt({ weiter: ereignis.ausFenster === true });
        sprachsucheAnOberflaeche({ typ: "phase", phase: "zuhoeren", text: "" });
        return undefined;
      }
      const { audio: _aufnahme, ...ohneAufnahme } = genau;
      // Die Oberflaeche zeigt das Gesagte; was daraus wird, entscheidet der Assistent.
      sprachsucheAnOberflaeche({ typ: "gesagt", text: ohneAufnahme.roh || ohneAufnahme.text || "" });
      return sprachassistentHolen().verarbeiten(ohneAufnahme).catch((fehler) => {
        console.warn("[ELFIX SPRACHE] Befehl gescheitert:", fehler?.message || fehler);
        sprachsucheAnOberflaeche({ typ: "anfrage", text: ohneAufnahme.text || "" });
      });
    }).catch(() => {});
    return;
  }
  sprachsucheAnOberflaeche(ereignis);
}

ipcMain.handle("sprachsuche:knopf", () => sprachsucheHolen().starten("einmal"));
ipcMain.handle("sprachsuche:abbrechen", () => {
  if (!sprachsuche) return false;
  if (settings.sprachsuche?.weckwort === true) sprachsuche.starten("weckwort").catch(() => {});
  else sprachsuche.stoppen();
  return true;
});
// Ein Klick in die Auswahl, die der Assistent angeboten hat.
ipcMain.handle("sprachsuche:waehlen", async (_event, nummer) => {
  const zahl = Number(nummer);
  if (!Number.isInteger(zahl) || zahl < 1 || zahl > 10 || !sprachassistent) return false;
  const ergebnis = await sprachassistent.waehlen(zahl).catch(() => null);
  return ergebnis?.getan === "oeffnen";
});

function sprachsucheWeckwortAnwenden(vorher, alteSprache = sprachsucheSprache()) {
  const jetzt = settings.sprachsuche?.weckwort === true;
  // Andere Sprache: anderes Modell. Das Fenster wird neu gebaut und laedt es
  // (beim ersten Mal aus dem Netz, mit Fortschritt am Mikrofonknopf).
  if (sprachsuche && alteSprache !== sprachsucheSprache()) {
    sprachsuche.neuLaden();
    if (jetzt) sprachsuche.starten("weckwort").catch(() => {});
    return;
  }
  if (jetzt === vorher) return;
  if (jetzt) { sprachsucheHolen().starten("weckwort").catch(() => {}); asrVorladenPlanen(); }
  else { sprachsuche?.stoppen(); kiAsr?.beenden("Weckwort aus").catch(() => {}); }
}

// --- Sprachassistent: die Wege in die App ----------------------------------
// Seit 15.12.2026 mit lokaler KI (ki-assistent.js, ki-laufzeit.js). Die Regeln
// aus sprachassistent.js stecken darin: einfache Befehle laufen weiter direkt,
// und ohne KI ist "Hey Elfix" genau das, was es vorher war.
let sprachassistent = null;
let kiLaufzeit = null;
let assistentDuck = false;
let assistentDuckUhr = null;

function kiLaufzeitHolen() {
  if (!kiLaufzeit) {
    kiLaufzeit = require("./ki-laufzeit").erstellen({
      verzeichnis: path.join(app.getPath("userData"), "ki"),
      // Der lokale Server ueber Node, nicht ueber Chromiums Netz: er braucht
      // weder Proxy noch eine der sechs Verbindungen je Ziel, die der Player
      // fuer seine Abrufe braucht. Downloads gehen ueber net.fetch.
      abrufen: (url, optionen) => (/^http:\/\/127\.0\.0\.1:/.test(String(url)) ? fetch(url, optionen) : net.fetch(url, optionen)),
      einstellungen: () => ({ ...(settings.assistent || {}), meidenGpu: hochrechnerKarten() }),
      melden: (stand) => assistentStandSenden(stand),
      protokoll: (text) => console.log(`[ELFIX KI] ${text}`),
      aufwaermen: () => [{ role: "system", content: require("./ki-assistent").SYSTEM }, { role: "user", content: "Jetzt:" }]
    });
  }
  return kiLaufzeit;
}

// Die natuerliche Stimme (Piper, src/ki-stimme.js). Gewaehlt ist sie, wenn
// die Stimme in den Einstellungen "piper:<id>" heisst.
let kiStimme = null;
function kiStimmeHolen() {
  if (!kiStimme) {
    kiStimme = require("./ki-stimme").erstellen({
      verzeichnis: path.join(app.getPath("userData"), "ki", "stimme"),
      abrufen: (url, optionen) => net.fetch(url, optionen),
      melden: (stand) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("assistent:stimme-stand", stand); },
      protokoll: (text) => console.log(`[ELFIX STIMME] ${text}`)
    });
  }
  return kiStimme;
}
const piperGewaehlt = () => /^piper:/.test(String(settings.assistent?.stimme || ""));
function natuerlicheStimmeAktiv() {
  return piperGewaehlt() && settings.assistent?.sprachausgabe !== false && kiStimmeHolen().bereit();
}

let kiAsr = null;
function kiAsrHolen() {
  if (!kiAsr) {
    const ki = require("./ki-laufzeit");
    kiAsr = ki.erstellen({
      verzeichnis: path.join(app.getPath("userData"), "ki"),
      abrufen: (url, optionen) => (/^http:\/\/127\.0\.0\.1:/.test(String(url)) ? fetch(url, optionen) : net.fetch(url, optionen)),
      // Solange "Hey ELFIX" zuhoert, bleibt die genaue Erkennung geladen: ihr
      // Neustart dauert 7-8 s (Protokoll 15.12.2026), und so lange kam nach
      // einem beinahe gehoerten Weckwort keine Antwort.
      einstellungen: () => ({ geraet: settings.assistent?.geraet, meidenGpu: hochrechnerKarten(),
        haltenMinuten: settings.sprachsuche?.weckwort === true ? 0 : settings.assistent?.haltenMinuten }),
      festesModell: () => asrModellAktiv(),
      melden: (stand) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("assistent:asr-stand", stand); },
      protokoll: (text) => console.log(`[ELFIX ERKENNUNG] ${text}`)
    });
  }
  return kiAsr;
}

// Auf welcher Karte rechnet der Hochrechner? AnimeJaNai und Real-ESRGAN
// merken sie sich bei ihrer Tempo-Messung (aji nennt sie selbst). Die KI soll
// diese Karte meiden, wenn es eine andere gibt.
let hochrechnerKartenStand = { zeit: 0, karten: [] };
function hochrechnerKarten() {
  // Wird bei jeder Zustandsabfrage der Laufzeit gefragt - eine Minute merken.
  if (Date.now() - hochrechnerKartenStand.zeit < 60000) return hochrechnerKartenStand.karten;
  const ordner = path.join(app.getPath("userData"), "hochrechner", "animejanai");
  const karten = new Set();
  for (const datei of ["tempo.json", "tempo-realesrgan.json"]) {
    try {
      const karte = JSON.parse(fs.readFileSync(path.join(ordner, datei), "utf8"))?.karte;
      if (typeof karte === "string" && karte) karten.add(karte);
    } catch { /* noch nie gemessen */ }
  }
  hochrechnerKartenStand = { zeit: Date.now(), karten: [...karten] };
  return hochrechnerKartenStand.karten;
}

// Beim Beenden die KI-Server mitnehmen. Sie enden zwar auch von selbst, wenn
// ihre Ausgabeleitung wegbricht (gemessen), aber nicht erst beim naechsten Log.
app.once("will-quit", () => {
  kiLaufzeit?.beenden("ELFIX beendet").catch(() => {});
  kiAsr?.beenden("ELFIX beendet").catch(() => {});
  kiStimme?.beenden("ELFIX beendet");
  if (assistentOverlay && !assistentOverlay.isDestroyed()) assistentOverlay.destroy();
});

// Das gewuenschte Erkennungsmodell - oder, solange es noch nicht geladen ist,
// ein schon vorhandenes anderes. So wird niemand schlechter, nur weil die
// Vorgabe auf das groessere Modell gewechselt hat.
function asrModellWunsch() {
  const { ASR_MODELLE } = require("./ki-laufzeit");
  return ASR_MODELLE[settings.assistent?.asrModell] || ASR_MODELLE["qwen3-asr-1.7b"];
}
function asrModellAktiv() {
  const { ASR_MODELLE } = require("./ki-laufzeit");
  const wunsch = asrModellWunsch();
  if (!kiAsr || kiAsr.modellDa(wunsch)) return wunsch;
  return Object.values(ASR_MODELLE).find((modell) => kiAsr.modellDa(modell)) || wunsch;
}

function asrBereit() {
  if (settings.assistent?.genau === false) return false;
  const laufzeit = kiAsrHolen();
  return laufzeit.laufzeitDa() && laufzeit.modellDa();
}

/**
 * Den Befehl genau erkennen lassen. Gelingt das nicht in 2,5 s, gilt, was
 * Vosk gehoert hat - ein langsamer Erkenner darf "Pause" nie verzoegern.
 */
// Die Titel der eigenen Ablage, zuletzt geschaute zuerst - fuer die
// Laut-Zuordnung im Assistenten und als Kontext der genauen Erkennung.
function bibliothekTitel({ mitStand = false } = {}) {
  const jeTitel = new Map();
  const sortiert = [...favorites].sort((a, b) => Date.parse(b?.lastWatchedAt || b?.openedAt || 0) - Date.parse(a?.lastWatchedAt || a?.openedAt || 0));
  for (const eintrag of sortiert) {
    if (/youtube\.com|youtu\.be/i.test(String(eintrag?.url || ""))) continue;
    const titel = (cleanBaseMediaTitle(eintrag?.title || "", eintrag?.url) || eintrag?.title || "").replace(/\s*\[(?:movie|film)\]\s*/ig, " ").trim();
    const schluessel = titel.toLowerCase();
    if (!titel) continue;
    const angefangen = hasContinueProgressRecord(eintrag);
    const bisher = jeTitel.get(schluessel);
    if (!bisher) jeTitel.set(schluessel, { titel, angefangen });
    else if (angefangen) bisher.angefangen = true;
  }
  // Angefangene zuerst - auch im Kontext der genauen Erkennung, der nach 60
  // Titeln abgeschnitten wird.
  const liste = [...jeTitel.values()].sort((a, b) => Number(b.angefangen) - Number(a.angefangen));
  return mitStand ? liste : liste.map((eintrag) => eintrag.titel);
}

/**
 * "Hey ELFIX" pruefen (src/weckwort-pruefung.js). Mit Grafikkarte die
 * laufenden Fenster; auf dem Prozessor dauert jede Pruefung Sekunden, dort nur
 * die Saetze, die schon fuer Vosk nach dem Weckwort klingen.
 */
let weckPruefung = null;
let weckAbgelehnt = 0;
function weckPruefungHolen() {
  if (!weckPruefung) {
    weckPruefung = require("./weckwort-pruefung").erstellen({
      transkribieren: (wav, optionen) => kiAsrHolen().transkribieren(wav, optionen),
      gewecktMit: weckwortBestaetigt,
      // Nur zaehlen, nie mitschreiben, was gesagt wurde: es galt nicht ELFIX.
      abgelehnt: (_ereignis, fehler) => {
        if (fehler) console.log(`[ELFIX ERKENNUNG] Weckwort-Pruefung gescheitert (${fehler?.message || fehler})`);
        weckAbgelehnt += 1;
        if (weckAbgelehnt % 500 === 0) console.log(`[ELFIX ERKENNUNG] ${weckAbgelehnt} Pruefungen ohne Weckwort seit dem Start`);
      }
    });
  }
  return weckPruefung;
}

async function weckwortZweitpruefen(ereignis) {
  if (!ereignis.audio || !asrBereit() || settings.sprachsuche?.weckwort !== true) return;
  if ((kiAsrHolen().zustand().geraet === "cpu") === (ereignis.fenster === true)) return;
  await weckPruefungHolen().pruefen(ereignis);
}

/** Hat Vosk das Weckwort zu Recht gehoert? Nur mit Grafikkarte (~0,1 s). */
async function weckwortVonVoskGilt(ereignis) {
  if (!ereignis.mitWeckwort || ereignis.ausFenster || !ereignis.audio || !asrBereit()) return true;
  if (!/^Vulkan|^CUDA/i.test(kiAsrHolen().zustand().geraet)) return true;
  return weckPruefungHolen().bestaetigen(ereignis.audio);
}

async function weckwortBestaetigt(ereignis, text) {
  // Den Befehl schneidet die Seite ab der Fundstelle aus, sobald er zu Ende ist.
  if (ereignis.fenster) {
    console.log("[ELFIX ERKENNUNG] Geweckt (Fenster)");
    sprachsuche?.geweckt({ ab: ereignis.ab });
    return;
  }
  const textModul = require("../shared/sprachsuche-text");
  console.log(`[ELFIX ERKENNUNG] Geweckt: Vosk "${ereignis.roh || ""}" -> "${text}"`);
  sprachsucheMelden({ typ: "weckwort" });
  // Der ganze Satz mit den eigenen Titeln als Hilfe: was steht hinter dem Weckwort?
  let rest = textModul.weckwortAbtrennen(text);
  const genau = await befehlGenauErkennen({ typ: "anfrage", roh: rest, text: rest, audio: ereignis.audio, mitWeckwort: true }).catch(() => null);
  if (genau?.nurWeckwort) rest = "";
  else if (genau?.roh) rest = genau.roh;
  if (rest && rest.replace(/[\s.,!?]/g, "")) {
    sprachsucheMelden({ typ: "anfrage", text: textModul.bereinigen(rest) || rest, roh: rest, quelle: "weckwort" });
  } else {
    sprachsuche?.geweckt();
  }
}

async function befehlGenauErkennen(ereignis) {
  if (!ereignis.audio || !asrBereit()) return ereignis;
  const textModul = require("../shared/sprachsuche-text");
  try {
    // Die eigenen Titel als Hinweis (angefangene zuerst): gemessen 41 -> 67
    // von 116 Titeln woertlich richtig (15.12.2026), ohne Zeitverlust.
    const { befehlKontext, hinweisEcho } = require("./weckwort-pruefung");
    const bibliothek = bibliothekTitel();
    const hoeren = (titel, kontext = befehlKontext(titel, ereignis.mitWeckwort === true)) => kiAsrHolen().transkribieren(Buffer.from(ereignis.audio, "base64"),
      { frist: 3000, kontext });
    let { text, ms } = await hoeren(bibliothek);
    // Gibt sie den Hinweis statt des Gesagten zurueck: noch einmal ohne.
    if (hinweisEcho(text) || require("../shared/titelklang").kontextEcho(text, bibliothek)) ({ text, ms } = await hoeren([], ""));
    // Das Weckwort vorn immer abtrennen - auch wenn Vosk es nicht gehoert hat
    // ("Herr Elfex." als ganzer Befehl, 15.12.2026).
    const satz = ereignis.mitWeckwort || textModul.weckwortGenau(text) ? textModul.weckwortAbtrennen(text) : text;
    if (!satz.replace(/[\s.,!?]/g, "")) {
      if (ereignis.ausFenster && !ereignis.mitWeckwort) return { ...ereignis, leer: true };
      if (ereignis.ausFenster || (text && textModul.weckwortGenau(text))) return { ...ereignis, nurWeckwort: true };
      return ereignis;
    }
    // Aus dem Fenster: Voskens Text beginnt womoeglich mitten im Film.
    const vosk = ereignis.ausFenster ? "" : ereignis.roh || ereignis.text || "";
    const wahl = require("./ki-assistent").erkennungWaehlen({ vosk, genau: satz, sprache: sprachsucheSprache(), bibliothek });
    console.log(`[ELFIX ERKENNUNG] ${ms} ms: Vosk "${vosk}" | genau "${satz}" -> ${wahl.quelle} (${wahl.grund})`);
    if (wahl.quelle === "vosk") return ereignis;
    return { ...ereignis, roh: wahl.text, text: textModul.bereinigen(wahl.text) || wahl.text, vosk };
  } catch (fehler) {
    console.log(`[ELFIX ERKENNUNG] Rueckfall auf Vosk (${fehler?.message || fehler})`);
    return ereignis;
  }
}

function kiBereit() {
  if (settings.assistent?.ki !== true) return false;
  const laufzeit = kiLaufzeitHolen();
  return laufzeit.laufzeitDa() && laufzeit.modellDa();
}

function assistentStandSenden(stand = kiLaufzeitHolen().zustand()) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("assistent:stand", stand);
}

function sprachassistentHolen() {
  if (!sprachassistent) {
    sprachassistent = require("./ki-assistent").erstellen({
      sprache: sprachsucheSprache,
      bibliothek: () => bibliothekTitel({ mitStand: true }),
      // Auch die Eintraege der Watchparty-Raeume: dort stehen oft die Serien,
      // die man wirklich schaut (sprachassistent.js waehlt je Titel den
      // angefangenen, juengsten Eintrag).
      watchlist: () => favorites.filter((eintrag) => !eintrag?.watchpartyArchived).map((eintrag) => ({
        id: String(eintrag.id || ""),
        titel: cleanBaseMediaTitle(eintrag.title || "", eintrag.url) || eintrag.title || "",
        url: eintrag.url || "",
        providerId: eintrag.providerId,
        providerName: eintrag.providerName || "",
        fortschritt: hasContinueProgressRecord(eintrag),
        zuletzt: eintrag.lastWatchedAt || eintrag.openedAt || "",
        raum: String(eintrag.watchpartyRoom || "")
      })),
      suchen: sprachassistentSuchen,
      wiedergabe: sprachassistentWiedergabe,
      steuern: sprachassistentSteuern,
      upscaling: sprachassistentUpscaling,
      oeffnen: async (ziel) => sprachsucheAnOberflaeche({ typ: "oeffnen", ziel }),
      suchenZeigen: (text) => sprachsucheAnOberflaeche({ typ: "anfrage", text }),
      auswahlZeigen: (daten) => sprachsucheAnOberflaeche({ typ: "auswahl", frage: daten.frage, kandidaten: daten.kandidaten }),
      antworten: assistentAntworten,
      nachfragen: () => { sprachsucheHolen().starten("einmal", { nachfrage: true }).catch(() => {}); },
      kiAktiv: kiBereit,
      llm: (nachrichten, schema) => kiLaufzeitHolen().fragen(nachrichten, { schema, frist: 20000 }),
      // Der erste Satz nach dem Start kann laenger brauchen (Modell laden);
      // danach haelt der Cache den festen Teil. Wer laenger wartet, bekommt
      // die Regeln - die KI laedt im Hintergrund weiter.
      llmFrist: 15000,
      spielerLage: assistentSpielerLage,
      spielerTun: assistentSpielerTun,
      fassungSetzen: assistentFassungSetzen,
      verlauf: assistentVerlauf,
      empfehlungen: assistentEmpfehlungen,
      automat: (wunsch) => automatDrehen(wunsch),
      diagnose: assistentDiagnose,
      watchlistSetzen: assistentWatchlist,
      navigieren: (ziel) => sprachsucheAnOberflaeche({ typ: "navigieren", ziel }),
      anbieter: () => enabledProviders().map((item) => ({ id: item.id, name: item.name, url: item.startUrl })),
      anbieterAktuell: assistentAnbieterAktuell,
      aktion: assistentAktion,
      watchparty: assistentWatchparty,
      youtubeVideo: assistentYoutubeVideo,
      titelInfo: assistentTitelInfo,
      anbieterOeffnen: async ({ id, startseite, suche }) => {
        const provider = enabledProviders().find((item) => item.id === id);
        if (!provider) return { ok: false };
        // Eine Suche braucht die Suchadresse des Anbieters.
        if (suche && !String(provider.searchUrl || "").includes("{query}")) return { ok: false };
        sprachsucheAnOberflaeche({ typ: "anbieter", id, startseite: startseite === true, suche: String(suche || "").slice(0, 100) });
        return { ok: true };
      },
      einstellungSetzen: assistentSchalter,
      einstellungLesen: (id) => {
        const katalog = require("./ki-einstellungen");
        const eintrag = katalog.KATALOG.find((e) => e.id === id);
        return eintrag ? katalog.lesen(settings, eintrag.pfad) : undefined;
      },
      nachFolgeAufhoeren: assistentSchluss,
      spielerSchliessen: async () => {
        if (!spielerLauf) return { ok: false };
        direktSpielerSchliessen("sprachassistent");
        return { ok: true };
      },
      upscalingEinstellen: assistentUpscalingEinstellen,
      vorlieben: () => assistentGedaechtnisLesen().vorlieben,
      vorliebenSetzen: (liste) => assistentGedaechtnisSchreiben({ vorlieben: liste }),
      gedaechtnisAn: () => settings.assistent?.gedaechtnis !== false,
      zustand: assistentPhaseSetzen,
      protokoll: (text) => console.log(`[ELFIX KI] ${text}`)
    });
  }
  return sprachassistent;
}

// --- Was der Assistent zeigt und sagt -------------------------------------
function spielerHinweis(text) {
  if (!text || !spielerView || spielerView.webContents.isDestroyed()) return;
  spielerView.webContents.executeJavaScript(
    `typeof sprachHinweisZeigen === "function" && sprachHinweisZeigen(${JSON.stringify(String(text).slice(0, 160))})`, true
  ).catch(() => {});
}

const ASSISTENT_PHASEN = {
  zuhoeren: "Ich höre …", verstehen: "Verstehe …", verarbeiten: "Ich denke nach …", ausfuehren: "Wird erledigt …"
};
function assistentPhaseSetzen(phase, info = {}) {
  sprachsucheAnOberflaeche({ typ: "phase", phase, text: String(info.text || info.satz || "").slice(0, 200) });
  if (phase === "verarbeiten" || phase === "ausfuehren") spielerHinweis(ASSISTENT_PHASEN[phase]);
  if (phase === "bereit" && !assistentSprichtGerade) assistentDuckSetzen(false);
}

/**
 * Den Film leiser, solange gesprochen wird - der eigene Player wie beim
 * Sprachchat (dieselbe Leitung, spieler:voice-duck). Spaetestens nach 25 s
 * gibt es ihn wieder, falls ein Ende-Signal verloren geht.
 */
function assistentDuckSetzen(an) {
  const ziel = an && settings.assistent?.absenken !== false;
  clearTimeout(assistentDuckUhr);
  if (ziel) {
    // Geht das Ende-Signal der Sprachausgabe verloren, gibt dieselbe Frist
    // auch den Merker frei - sonst blieb der Film beim naechsten Mal bis zur
    // Frist leise.
    assistentDuckUhr = setTimeout(() => { assistentSprichtGerade = false; assistentDuckSetzen(false); }, 25000);
    assistentDuckUhr.unref?.();
  }
  if (assistentDuck === ziel) return;
  assistentDuck = ziel;
  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:voice-duck", sprachchatDuckAktiv || assistentDuck);
  }
}

let assistentSprichtGerade = false;
function assistentAntworten(text, info = {}) {
  console.log(`[ELFIX SPRACHE] ${info.schluessel || info.art || ""}: ${text}`);
  sprachsucheAnOberflaeche({ typ: "antwort", text, art: info.art || "info" });
  spielerHinweis(text);
  const assistent = settings.assistent || {};
  // Sprechen nur, wenn die Erkennung laeuft: dieselbe Seite spricht und
  // hoert, und nur so weiss sie, dass sie sich selbst nicht zuhoeren darf.
  // "Suche One Piece …" ist ein Zwischenstand - vorgelesen wuerde er gleich
  // von der eigentlichen Antwort abgeschnitten.
  if (info.art === "laeuft") return;
  if (assistent.sprachausgabe !== false && sprachsuche?.fenster && !sprachsuche.fenster.isDestroyed()) {
    assistentSprichtGerade = true;
    const sprache = info.sprache || sprachsucheSprache();
    const optionen = {
      stimme: piperGewaehlt() ? "" : assistent.stimme || "", tempo: assistent.tempo || 1.1, sprache,
      // Gespraechsmodus: danach ohne Weckwort weiter zuhoeren. Eine Rueckfrage
      // tut das ohnehin (nachfragen).
      danachZuhoeren: assistent.gespraechsmodus === true && info.art !== "frage"
    };
    // Thorsten spricht Deutsch; andere Sprachen und jeder Fehler gehen an die
    // Windows-Stimme. Spaetere Antworten warten nicht auf fruehere: piper
    // arbeitet die Saetze der Reihe nach ab.
    if (natuerlicheStimmeAktiv() && sprache === "de") {
      kiStimmeHolen().sprechen(String(text), { tempo: assistent.tempo || 1.1 })
        .then((wav) => { sprachsuche?.sprechen(String(text), { ...optionen, audio: new Uint8Array(wav) }); })
        .catch((fehler) => {
          console.log(`[ELFIX STIMME] Rueckfall auf die Windows-Stimme (${fehler?.message || fehler})`);
          sprachsuche?.sprechen(String(text), optionen);
        });
    } else {
      sprachsuche.sprechen(String(text), optionen);
    }
  } else {
    assistentDuckSetzen(false);
    if (assistent.gespraechsmodus === true && info.art !== "frage" && settings.sprachsuche?.weckwort === true) {
      sprachsucheHolen().starten("einmal", { nachfrage: true }).catch(() => {});
    }
  }
}

// --- Wege fuer die KI -----------------------------------------------------
async function assistentSpielerJs(ausdruck) {
  if (!spielerLauf || !spielerView || spielerView.webContents.isDestroyed()) return null;
  try {
    return await spielerView.webContents.executeJavaScript(ausdruck, true);
  } catch {
    return null;
  }
}

async function assistentSpielerLage() {
  if (!spielerLauf) return null;
  const lage = await assistentSpielerJs("window.elfixAssistent ? window.elfixAssistent.lage() : null");
  const kennung = episodeIdentity(spielerLauf.url);
  return {
    ...(lage || {}),
    titel: cleanBaseMediaTitle(spielerLauf.titel || "", spielerLauf.url) || spielerLauf.titel || lage?.titel || "",
    url: spielerLauf.url,
    staffel: kennung?.season ?? null,
    folge: kennung?.episode ?? null
  };
}

async function assistentSpielerTun(auftrag) {
  const ergebnis = await assistentSpielerJs(`window.elfixAssistent ? window.elfixAssistent.tun(${JSON.stringify(auftrag || {})}) : null`);
  return ergebnis || { ok: false, grund: "nur-spieler" };
}

function fassungsnameVon(eintrag) {
  return fassung.bezeichnung(eintrag?.spracheRoh || eintrag?.sprache) || String(eintrag?.spracheRoh || eintrag?.sprache || "");
}

// "Naechste Folge, aber auf Deutsch": gemerkt wird die Fassung genau so wie
// nach einem Klick in die Fassungswahl - die naechste Folge startet dann
// gleich in ihr, statt die laufende erst neu zu laden.
async function assistentFassungSetzen(name, { merken = false } = {}) {
  if (!spielerLauf) return { ok: false, grund: "nur-spieler" };
  if (!spielerQuellenwechselErlaubt()) return { ok: false, grund: "runde" };
  const eintrag = spielerLauf.hosterliste.find((kandidat) => fassungsnameVon(kandidat) === name);
  if (!eintrag) return { ok: false, grund: "fehlt" };
  if (merken) {
    const provider = spielerAnbieter();
    if (!provider || !eintrag.sprache) return { ok: false, grund: "fehlt" };
    fassungMelden(provider, spielerLauf.url, "wahl", { key: eintrag.sprache, roh: eintrag.spracheRoh || "" });
    return { ok: true };
  }
  return assistentSpielerTun({ tun: "fassung", name });
}

function assistentVerlauf() {
  return favorites
    .filter((eintrag) => eintrag?.lastWatchedAt)
    .sort((a, b) => Date.parse(b.lastWatchedAt || 0) - Date.parse(a.lastWatchedAt || 0))
    .slice(0, 8)
    .map((eintrag) => ({
      id: String(eintrag.id || ""),
      titel: cleanBaseMediaTitle(eintrag.title || "", eintrag.url) || eintrag.title || "",
      staffel: Number.isFinite(Number(eintrag.season)) && eintrag.season !== "" ? Number(eintrag.season) : null,
      folge: Number(eintrag.episode) || null,
      zeit: eintrag.lastWatchedAt,
      raum: String(eintrag.watchpartyRoom || "")
    }));
}

function assistentTitelFinden(titel, nurPrivat = false) {
  const befehle = require("../shared/sprachbefehle");
  return favorites
    .filter((eintrag) => !nurPrivat || !String(eintrag?.watchpartyRoom || ""))
    .map((eintrag) => ({ eintrag, punkte: befehle.titelPunkte(titel, cleanBaseMediaTitle(eintrag.title || "", eintrag.url) || eintrag.title || "") }))
    .sort((a, b) => b.punkte - a.punkte)[0];
}

// Der Vorschlags-Automat (src/vorschlagsautomat.js): Knopf auf der Startseite
// und "Hey ELFIX, schlag mir was vor" / "nochmal".
let vorschlagsautomat = null;
function automatHolen() {
  if (!vorschlagsautomat) {
    vorschlagsautomat = require("./vorschlagsautomat").erstellen({
      persoenlich: (art) => lauf.persoenlich(40, false, art || "", false),
      aehnlich: async (titel) => {
        const eigen = assistentTitelFinden(titel);
        let url = "";
        let provider = null;
        if (eigen && eigen.punkte >= 0.86) {
          url = eigen.eintrag.url;
          provider = enabledProviders().find((eintrag) => eintrag.id === eigen.eintrag.providerId);
        } else {
          const befehle = require("../shared/sprachbefehle");
          const gruppen = await sprachassistentSuchen(titel);
          const quelle = gruppen.find((eintrag) => assistentTitelPasst(titel, eintrag.titel))?.quellen?.[0];
          if (quelle) { url = quelle.url; provider = enabledProviders().find((eintrag) => eintrag.id === quelle.providerId); }
        }
        if (!url || !provider) return [];
        const verwandt = await lauf.aehnlicheTitel(url, provider).catch(() => []);
        return verwandt.map((eintrag) => ({ ...eintrag, providerId: eintrag.providerId || provider.id, providerName: eintrag.providerName || provider.name }));
      },
      zuletzt: () => assistentVerlauf().filter((eintrag) => eintrag.titel).map((eintrag) => eintrag.titel),
      bekannt: (titel) => {
        const treffer = assistentTitelFinden(titel);
        return Boolean(treffer && treffer.punkte >= 0.92);
      }
    });
  }
  return vorschlagsautomat;
}

async function automatDrehen(wunsch = {}) {
  const ergebnis = await automatHolen().drehen(wunsch);
  sprachsucheAnOberflaeche({ typ: "automat", ergebnis });
  return ergebnis;
}

ipcMain.handle("automat:drehen", async (_event, wunsch = {}) => {
  const art = ["anime", "serie", "film"].includes(wunsch?.art) ? wunsch.art : "";
  return automatHolen().drehen({ art, neu: wunsch?.neu === true });
});

async function assistentEmpfehlungen({ aehnlichWie = "", art = "" } = {}) {
  const befehle = require("../shared/sprachbefehle");
  if (aehnlichWie) {
    // Erst die eigene Ablage, dann die Suche - dann, was der Anbieter auf der
    // Seite dieses Titels selbst als aehnlich zeigt.
    let url = "";
    let provider = null;
    const eigen = assistentTitelFinden(aehnlichWie);
    if (eigen && eigen.punkte >= 0.86) {
      url = eigen.eintrag.url;
      provider = enabledProviders().find((eintrag) => eintrag.id === eigen.eintrag.providerId);
    } else {
      const gruppen = await sprachassistentSuchen(aehnlichWie);
      const gruppe = gruppen.find((eintrag) => assistentTitelPasst(aehnlichWie, eintrag.titel));
      const quelle = gruppe?.quellen?.[0];
      if (quelle) {
        url = quelle.url;
        provider = enabledProviders().find((eintrag) => eintrag.id === quelle.providerId);
      }
    }
    if (!url || !provider) return [];
    const verwandt = await lauf.aehnlicheTitel(url, provider).catch(() => []);
    return verwandt
      .filter((eintrag) => eintrag?.title && eintrag.url && befehle.titelPunkte(aehnlichWie, eintrag.title) < 0.86)
      .map((eintrag) => ({ titel: eintrag.title, url: eintrag.url, providerId: eintrag.providerId || provider.id,
        anbieter: eintrag.providerName || provider.name || "" }));
  }
  const persoenlich = await lauf.persoenlich(12, false, art || "", true).catch(() => []);
  return (Array.isArray(persoenlich) ? persoenlich : [])
    .filter((eintrag) => eintrag?.title && eintrag.url && eintrag.providerId)
    .map((eintrag) => ({ titel: eintrag.title, url: eintrag.url, providerId: eintrag.providerId, anbieter: eintrag.providerName || "" }));
}

function prozessorStand() {
  return require("os").cpus().map((kern) => ({ ruhe: kern.times.idle, gesamt: Object.values(kern.times).reduce((a, b) => a + b, 0) }));
}

async function assistentDiagnose() {
  const lage = sprachassistentWiedergabe();
  const vorher = prozessorStand();
  // Drei Sekunden messen: so lange zaehlt der Player gezeigte und verworfene
  // Bilder, und so lange wird die Prozessorlast gemittelt.
  const [messung, gpus] = await Promise.all([
    lage.art === "spieler" ? assistentSpielerTun({ tun: "messen", dauerMs: 3000 }).then((r) => r?.messung || null)
      : new Promise((fertig) => setTimeout(() => fertig(null), 3000)),
    kiLaufzeitHolen().laufzeitDa() ? kiLaufzeitHolen().geraete().catch(() => []) : Promise.resolve([])
  ]);
  const nachher = prozessorStand();
  let ruhe = 0;
  let gesamt = 0;
  nachher.forEach((kern, i) => { ruhe += kern.ruhe - (vorher[i]?.ruhe || 0); gesamt += kern.gesamt - (vorher[i]?.gesamt || 0); });
  const stand = kiLaufzeit ? kiLaufzeit.zustand() : null;
  const andere = spielerLauf ? [...new Set(spielerLauf.hosterliste.filter((e) => e.hoster && e.hoster !== spielerLauf.hoster).map((e) => e.hoster))] : [];
  return {
    art: lage.art,
    messung,
    cpu: gesamt > 0 ? (1 - ruhe / gesamt) * 100 : null,
    gpus: gpus.map((g) => ({ name: g.name, auslastung: g.auslastung, belegtMb: g.belegtMb, gesamtMb: g.gesamtMb })),
    ki: stand?.server === "bereit" ? { geraetName: stand.geraetName } : null,
    upscalingAn: spielerUpscalingAktiv(),
    hosterAndere: andere
  };
}

async function assistentWatchlist({ titel = "", an = true } = {}) {
  const befehle = require("../shared/sprachbefehle");
  const gefunden = titel ? assistentTitelFinden(titel, true) : null;
  const eintrag = gefunden && gefunden.punkte >= 0.86 ? gefunden.eintrag : null;
  if (eintrag) {
    const urteil = an ? watchlist.aufnehmen(favorites, eintrag.id) : watchlist.entfernen(favorites, eintrag.id);
    if (urteil.geaendert) {
      saveFavorites();
      sendActiveState();
    }
    return { ok: true, titel: cleanBaseMediaTitle(eintrag.title || "", eintrag.url) || eintrag.title };
  }
  if (!an) return { ok: false };
  const gruppen = await sprachassistentSuchen(titel);
  // Genau zuerst, sonst der Haupttitel ("frieren" -> "Frieren - Nach dem Ende
  // der Reise"). Ein YouTube-Video gleichen Namens ist nicht die Serie.
  const serien = gruppen.map((g) => ({ ...g, quellen: (g.quellen || []).filter((q) => !youtube.istYoutubeUrl(q.url)) })).filter((g) => g.quellen.length);
  const gruppe = serien.find((g) => befehle.titelPunkte(titel, g.titel) >= 0.86) || serien.find((g) => assistentTitelPasst(titel, g.titel));
  const quelle = gruppe?.quellen?.[0];
  if (!quelle) return { ok: false };
  const ergebnis = await trefferAufWatchlist({ providerId: quelle.providerId, providerName: quelle.providerName, url: quelle.url, title: gruppe.titel });
  return { ok: ergebnis?.added === true, titel: ergebnis?.title || gruppe.titel };
}

// Was der Assistent umlegen darf: nur diese Schalter, nichts sonst.
// Eine Einstellung aus dem Katalog (src/ki-einstellungen.js) - geprueft ist
// der Wert dort schon. Gesetzt wird ueber denselben Weg wie ein Klick in den
// Einstellungen; Design, Akzentfarbe und Sortierung der Mediathek haben in der
// Oberflaeche eigene Funktionen (Voreinstellung mit Farben, neu sortieren).
// Danach zaehlt nur, was wirklich gespeichert ist.
async function assistentSchalter(id, wert) {
  const katalog = require("./ki-einstellungen");
  const eintrag = katalog.KATALOG.find((e) => e.id === id);
  if (!eintrag) return { ok: false, grund: "unbekannt" };
  if (eintrag.pfad === "playback.videoUpscalingMethod" && wert === "rtx" && settings.playback?.rtxVideoLicense !== "2024-02-23") {
    return { ok: false, grund: "rtx-lizenz" };
  }
  const inOberflaeche = ["appearance.designPreset", "appearance.accentPreset", "home.librarySort"].includes(eintrag.pfad);
  if (inOberflaeche) {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false, grund: "kein-fenster" };
    await mainWindow.webContents.executeJavaScript(
      `window.elfixEinstellungSetzen ? window.elfixEinstellungSetzen(${JSON.stringify(eintrag.pfad)}, ${JSON.stringify(wert)}) : null`, true).catch(() => null);
  } else {
    const neu = katalog.setzen(JSON.parse(JSON.stringify(settings)), eintrag.pfad, wert);
    if (eintrag.pfad.startsWith("playback.videoUpscaling")) neu.playback.videoUpscalingGewaehlt = true;
    einstellungenAnwenden(neu);
    meldeEinstellungen();
  }
  const ist = katalog.lesen(settings, eintrag.pfad);
  const ok = ist === wert || String(ist) === String(wert);
  if (!ok) console.log(`[ELFIX SPRACHE] Einstellung ${id}: gewuenscht ${JSON.stringify(wert)}, gespeichert ${JSON.stringify(ist)}`);
  return { ok, name: eintrag.name, wert: ist };
}

async function assistentUpscalingEinstellen({ verfahren, aufloesung, an } = {}) {
  if (verfahren === "rtx" && settings.playback?.rtxVideoLicense !== "2024-02-23") return { ok: false, grund: "rtx-lizenz" };
  const neu = JSON.parse(JSON.stringify(settings));
  neu.playback = { ...(neu.playback || {}), videoUpscalingGewaehlt: true };
  if (verfahren) neu.playback.videoUpscalingMethod = verfahren;
  if (aufloesung) neu.playback.videoUpscalingResolution = aufloesung;
  neu.playback.videoUpscaling = typeof an === "boolean" ? an : true;
  einstellungenAnwenden(neu);
  meldeEinstellungen();
  return { ok: true, verfahren: neu.playback.videoUpscalingMethod };
}

async function assistentSchluss(an) {
  if (spielerLauf) return assistentSpielerTun({ tun: "schluss", an });
  const provider = activeProvider();
  if (!provider || !isLiveView(activeView)) return { ok: false };
  const url = activeView.webContents.getURL();
  if (!episodeIdentity(url)) return { ok: false };
  if (an) stopNachFolge.set(provider.id, url);
  else stopNachFolge.delete(provider.id);
  return { ok: true };
}

// Das dauerhafte Gedaechtnis: nur, was der Nutzer ausdruecklich sagt
// ("merk dir ..."), hoechstens 20 kurze Saetze, zuruecksetzbar.
function assistentGedaechtnisDatei() {
  return path.join(app.getPath("userData"), "assistent-gedaechtnis.json");
}
function assistentGedaechtnisLesen() {
  try {
    const daten = JSON.parse(fs.readFileSync(assistentGedaechtnisDatei(), "utf8"));
    return { vorlieben: Array.isArray(daten?.vorlieben) ? daten.vorlieben.filter((e) => typeof e === "string").slice(-20) : [] };
  } catch {
    return { vorlieben: [] };
  }
}
function assistentGedaechtnisSchreiben(daten) {
  const datei = assistentGedaechtnisDatei();
  const zwischen = `${datei}.${process.pid}.tmp`;
  fs.writeFileSync(zwischen, JSON.stringify({ vorlieben: (daten?.vorlieben || []).slice(-20) }, null, 1));
  fs.renameSync(zwischen, datei);
}

function assistentEinstellungenGeaendert(alt = {}) {
  const neu = settings.assistent || {};
  if (!kiLaufzeit && sprachsuche && (alt.mikrofon !== neu.mikrofon || alt.empfindlichkeit !== neu.empfindlichkeit || alt.genau !== neu.genau)) {
    const war = sprachsuche.neuLaden();
    if (war === "weckwort" || settings.sprachsuche?.weckwort === true) sprachsuche.starten("weckwort").catch(() => {});
  }
  if (!kiLaufzeit) {
    if (neu.ki && !alt.ki) kiLaufzeitHolen().vorwaermen();
    assistentStandSenden();
    return;
  }
  if (!neu.ki) kiLaufzeit.beenden("ausgeschaltet").catch(() => {});
  else if (alt.modell !== neu.modell || alt.geraet !== neu.geraet) {
    kiLaufzeit.beenden("neue Einstellung").then(() => kiLaufzeit.vorwaermen()).catch(() => {});
  } else if (!alt.ki) kiLaufzeit.vorwaermen();
  if (kiAsr && (neu.genau === false || alt.geraet !== neu.geraet || alt.asrModell !== neu.asrModell)) kiAsr.beenden("neue Einstellung").catch(() => {});
  if (sprachsuche && (alt.mikrofon !== neu.mikrofon || alt.empfindlichkeit !== neu.empfindlichkeit || alt.genau !== neu.genau)) {
    const war = sprachsuche.neuLaden();
    if (war === "weckwort" || settings.sprachsuche?.weckwort === true) sprachsuche.starten("weckwort").catch(() => {});
  }
  assistentStandSenden();
}

// --- Die Einstellungsseite ------------------------------------------------
ipcMain.handle("assistent:stand", () => kiLaufzeitHolen().zustand());
ipcMain.handle("assistent:herunterladen", () => {
  kiLaufzeitHolen().herunterladen().then(() => {
    if (settings.assistent?.ki === true) kiLaufzeitHolen().vorwaermen();
  }).catch(() => {});
  return kiLaufzeitHolen().zustand();
});
ipcMain.handle("assistent:abbrechen", () => kiLaufzeitHolen().downloadAbbrechen());
ipcMain.handle("assistent:loeschen", async () => {
  await kiLaufzeitHolen().modellLoeschen();
  return kiLaufzeitHolen().zustand();
});
ipcMain.handle("assistent:geraete", () => kiLaufzeitHolen().geraete().catch(() => []));
ipcMain.handle("assistent:ressourcen", () => kiLaufzeitHolen().ressourcen().catch(() => ({ ramMb: 0, geraete: [] })));
ipcMain.handle("assistent:starten", async () => {
  try { await kiLaufzeitHolen().starten(); } catch (fehler) { return { ok: false, fehler: String(fehler?.message || fehler) }; }
  return { ok: true, stand: kiLaufzeitHolen().zustand() };
});
ipcMain.handle("assistent:beenden", async () => { await kiLaufzeitHolen().beenden("von Hand"); return kiLaufzeitHolen().zustand(); });
// Ein Testsatz: nur planen, nichts ausfuehren - mit Zeit und Weg.
ipcMain.handle("assistent:testen", async (_event, satz) => {
  const text = String(satz || "").trim().slice(0, 200);
  if (!text) return { ok: false };
  return sprachassistentHolen().planen(text).catch((fehler) => ({ ok: false, fehler: String(fehler?.message || fehler) }));
});
// Ein getippter Satz wird ausgefuehrt wie ein gesprochener.
ipcMain.handle("assistent:sagen", async (_event, satz) => {
  const text = String(satz || "").trim().slice(0, 200);
  if (!text) return { ok: false };
  const ergebnis = await sprachassistentHolen().verarbeiten({ text, roh: text, quelle: "tastatur" }).catch(() => null);
  return { ok: Boolean(ergebnis), weg: ergebnis?.weg || "", ms: ergebnis?.ms || 0 };
});
ipcMain.handle("assistent:asr-stand", () => ({ ...kiAsrHolen().zustand(asrModellWunsch()), aktiv: asrModellAktiv().name }));
ipcMain.handle("assistent:asr-laden", () => {
  kiAsrHolen().herunterladen(asrModellWunsch()).then(() => {
    // Die Erkennungsseite liest "genau" beim Start - einmal neu aufbauen.
    if (sprachsuche && settings.assistent?.genau !== false) {
      const war = sprachsuche.neuLaden();
      if (war === "weckwort" || settings.sprachsuche?.weckwort === true) sprachsuche.starten("weckwort").catch(() => {});
    }
  }).catch(() => {});
  return { ...kiAsrHolen().zustand(asrModellWunsch()), aktiv: asrModellAktiv().name };
});
ipcMain.handle("assistent:asr-abbrechen", () => kiAsrHolen().downloadAbbrechen());
ipcMain.handle("assistent:asr-loeschen", async () => {
  await kiAsrHolen().modellLoeschen(asrModellWunsch().id);
  return { ...kiAsrHolen().zustand(asrModellWunsch()), aktiv: asrModellAktiv().name };
});
ipcMain.handle("assistent:stimme-stand", () => kiStimmeHolen().zustand());
ipcMain.handle("assistent:stimme-laden", () => {
  kiStimmeHolen().herunterladen().then(() => {
    // Wer noch keine Stimme gewaehlt hat, bekommt die natuerliche.
    if (!settings.assistent?.stimme) {
      settings.assistent = { ...settings.assistent, stimme: "piper:thorsten-high" };
      saveSettings();
      meldeEinstellungen();
    }
  }).catch(() => {});
  return kiStimmeHolen().zustand();
});
ipcMain.handle("assistent:stimme-probe", async (_event, tempo) => {
  const wav = await kiStimmeHolen().sprechen("Hallo, ich bin ELFIX. Was möchtest du schauen?", { tempo: Number(tempo) || 1.1 });
  return new Uint8Array(wav);
});
ipcMain.handle("assistent:stimme-abbrechen", () => { kiStimmeHolen().abbrechen(); return kiStimmeHolen().zustand(); });
ipcMain.handle("assistent:stimme-loeschen", async () => {
  await kiStimmeHolen().loeschen();
  // Ohne Dateien spricht wieder die Windows-Stimme.
  if (piperGewaehlt()) { settings.assistent = { ...settings.assistent, stimme: "" }; saveSettings(); meldeEinstellungen(); }
  return kiStimmeHolen().zustand();
});
ipcMain.handle("assistent:mikrofone", () => (sprachsuche ? sprachsuche.mikrofone() : []));
ipcMain.handle("assistent:vergessen", () => {
  sprachassistent?.vergessen();
  assistentGedaechtnisSchreiben({ vorlieben: [] });
  return true;
});
ipcMain.handle("assistent:gedaechtnis", () => ({
  vorlieben: assistentGedaechtnisLesen().vorlieben,
  gespraech: sprachassistent ? sprachassistent.gespraech.map((zug) => zug.satz) : []
}));

// Dieselbe Suche wie das Suchfeld, ueber denselben Koordinator: sagt man
// danach "Nummer zwei" oder zeigt die Oberflaeche die Treffer, kommen sie aus
// dem Zwischenspeicher statt ein zweites Mal von allen Anbietern.
async function sprachassistentSuchen(text) {
  const value = String(text || "").trim();
  if (!value) return [];
  const selected = enabledProviders().map((provider) => ({ ...provider }));
  try {
    const antwort = await searchCoordinator.request({
      key: JSON.stringify([value, selected]), owner: "sprachassistent",
      execute: (signal, publish) => searchAllProviders(value, signal, selected, SUCHE_JE_ANBIETER_MS, publish),
      isCacheable: (results) => Array.isArray(results) && results.every((result) => !result?.error)
    });
    return require("../shared/search-grouping").groupProviderResults(antwort).map((gruppe) => ({
      titel: gruppe.title,
      quellen: gruppe.entries.map((eintrag) => ({
        providerId: eintrag.provider.providerId, providerName: eintrag.provider.providerName,
        url: eintrag.result.url, titel: eintrag.result.title
      }))
    }));
  } catch {
    return [];
  }
}

function sprachassistentWiedergabe() {
  if (spielerLauf && isLiveView(spielerView)) return { art: "spieler", url: spielerLauf.url || "" };
  if (isLiveView(activeView) && overlayReasons.size === 0) {
    const url = activeView.webContents.getURL();
    // Auch ein YouTube-Video ist eine Wiedergabe: "Stopp" auf einer
    // Videoseite ergab vorher "Gerade laeuft nichts" (15.12.2026).
    if (istAbspielseite(url) || isKnownVideoHosterUrl(url) || (youtube.istYoutubeUrl(url) && youtube.videoKennung(url))) return { art: "seite", url };
  }
  return { art: "" };
}

// --- Hey ELFIX: App-Aktionen ueber die vorhandenen Handler ---------------------
// Dieselben Handler wie die Knoepfe der Oberflaeche (ipcMain.intern), danach
// der neue Stand an die Oberflaeche. Ein Titel wird in der eigenen Ablage
// gesucht. Was "geklappt" heisst, steht im Ergebnis des Handlers.
const ASSISTENT_AKTIONEN = {
  als_gesehen_markieren: { kanal: "favorites:mark-completed", titel: true, geklappt: (r) => r?.completed === true, text: (t) => `„${t}“ ist als fertig geschaut abgehakt` },
  nochmal_schauen: { kanal: "library:rewatch", titel: true, geklappt: (r) => r?.started === true, text: (t) => `„${t}“ startet von vorn` },
  aus_weiterschauen_entfernen: { kanal: "continue:hide", titel: true, geklappt: (r) => Array.isArray(r), text: (t) => `„${t}“ ist aus Weiterschauen entfernt` },
  aus_mediathek_loeschen: { kanal: "library:remove", titel: true, geklappt: (r) => r?.removed === true, text: (t) => `„${t}“ ist aus der Mediathek gelöscht` },
  verlauf_loeschen: { kanal: "history:clear", geklappt: (r) => r?.cleared === true, text: () => "Der Wiedergabeverlauf ist gelöscht" },
  cache_leeren: { kanal: "data:clear-cache", geklappt: (r) => r === true, text: () => "Der Cache ist geleert, deine Anmeldungen bleiben" },
  filterlisten_aktualisieren: { kanal: "adblock:update-filters", geklappt: (r) => r?.ok === true, text: () => "Die Filterlisten sind aktualisiert" },
  geraete_abgleichen: { kanal: "geraete:jetzt-abgleichen", geklappt: (r) => Boolean(r), text: () => "Geräteabgleich gestartet" },
  nach_updates_suchen: { kanal: "updates:check", geklappt: (r) => Boolean(r), text: (_t, r) => r?.message || "Suche nach Updates" },
  hilfe_oeffnen: { kanal: "help:open-issues", geklappt: (r) => r?.ok === true, text: () => "Hilfe & Support ist im Browser offen" },
  datenordner_oeffnen: { kanal: "data:open-folder", geklappt: (r) => r === true, text: () => "Der Datenordner ist offen" },
  sicherung_exportieren: { kanal: "data:backup-export", geklappt: (r) => Boolean(r) && r?.ok !== false && r?.canceled !== true, text: () => "Sicherung gespeichert" }
};

async function assistentAktion({ name, titel } = {}) {
  const def = ASSISTENT_AKTIONEN[name];
  if (!def) return { ok: false };
  // Der Handler antwortet auch, wenn der Dienst aus ist - dann nichts behaupten.
  if (name === "geraete_abgleichen" && settings.geraete?.enabled !== true) return { ok: false, text: "Der Geräteabgleich ist ausgeschaltet" };
  const argumente = [];
  let anzeige = "";
  if (def.titel) {
    const treffer = assistentTitelFinden(String(titel || ""));
    if (!treffer || treffer.punkte < 0.86) return { ok: false, grund: "titel" };
    argumente.push(treffer.eintrag.id);
    anzeige = cleanBaseMediaTitle(treffer.eintrag.title || "", treffer.eintrag.url) || treffer.eintrag.title || titel;
  }
  let ergebnis;
  try { ergebnis = await ipcMain.intern(def.kanal, ...argumente); } catch (fehler) { return { ok: false, text: String(fehler?.message || fehler) }; }
  // Der neue Stand (mit favorites) an die Oberflaeche - wie nach einem Klick.
  if (def.titel || name === "verlauf_loeschen") sendActiveState();
  const ok = def.geklappt(ergebnis);
  console.log(`[ELFIX SPRACHE] Aktion ${name}${anzeige ? ` (${anzeige})` : ""}: ${ok ? "ausgefuehrt" : "fehlgeschlagen"}`);
  return { ok, text: ok ? def.text(anzeige, ergebnis) : "" };
}

// Watchparty: Geschautes in einen Raum stellen, beitreten, verlassen, Status.
async function assistentWatchparty({ aktion, raum = "", titel = "" } = {}) {
  if (settings.watchparty?.enabled !== true) return { ok: false, grund: "aus" };
  const raeume = watchparty.codes || [];
  if (!raeume.length) return { ok: false, grund: "kein-raum" };
  const raumGewaehlt = raeume.find((r) => r.toLowerCase() === String(raum).trim().toLowerCase()) || (raeume.length === 1 ? raeume[0] : "");
  const befehle = require("../shared/sprachbefehle");
  if (aktion === "status") {
    const uebersicht = watchpartyRaumUebersicht();
    const items = watchpartyItems();
    const text = uebersicht.map((r) => {
      const titelImRaum = items.filter((i) => i.room === r.room).map((i) => `${i.title} (${(i.members || []).length} dabei${i.joined ? ", du auch" : ""})`);
      return `Raum ${r.room}: ${r.connected ? `${r.peers} online` : "nicht verbunden"}${titelImRaum.length ? `; ${titelImRaum.join(", ")}` : ""}`;
    }).join(". ");
    return { ok: true, text };
  }
  if (aktion === "teilen") {
    if (!raumGewaehlt) return { ok: false, grund: "raum-waehlen", raeume };
    const r = await watchpartyAktuellesTeilen(raumGewaehlt);
    if (r?.reason === "Kein Titel geöffnet") return { ok: false, grund: "nichts-offen" };
    return { ok: r?.shared === true, raum: raumGewaehlt, titel: r?.title || r?.item?.title || "", text: r?.reason || "" };
  }
  const items = watchpartyItems().filter((i) => !raumGewaehlt || i.room === raumGewaehlt);
  if (aktion === "beitreten") {
    const kandidaten = items.filter((i) => i.openable);
    const eintrag = titel ? kandidaten.find((i) => befehle.titelPunkte(titel, i.title) >= 0.7) : kandidaten.length === 1 ? kandidaten[0] : kandidaten.find((i) => i.joined);
    if (!eintrag) return { ok: false, grund: "kein-titel", raum: raumGewaehlt || raeume.join(", ") };
    await openWatchpartyItem(eintrag.key, eintrag.room);
    return { ok: true, raum: eintrag.room, titel: eintrag.title };
  }
  if (aktion === "verlassen") {
    const laufend = spielerRunde?.() || null;
    const eintrag = (titel ? items.find((i) => i.joined && befehle.titelPunkte(titel, i.title) >= 0.7) : null)
      || (laufend ? items.find((i) => i.joined && i.room === laufend.raum) : null) || items.find((i) => i.joined);
    if (!eintrag) return { ok: false, grund: "nicht-dabei" };
    await ipcMain.intern("watchparty:leave", eintrag.key, eintrag.room);
    return { ok: !watchpartyEintrag(eintrag.key, eintrag.room)?.joined, titel: eintrag.title };
  }
  return { ok: false };
}

// YouTube: ein Video der offenen Liste (Suche, Startseite, Kanal) oeffnen -
// die Adresse aus der Seite lesen und dorthin navigieren, wie ein Klick.
async function assistentYoutubeVideo({ nummer, titel = "" } = {}) {
  const provider = activeProvider();
  if (spielerLauf || !isLiveView(activeView) || !provider) return { ok: false, grund: "keine-seite" };
  const url = activeView.webContents.getURL();
  if (!youtube.istYoutubeUrl(url)) return { ok: false, grund: "keine-seite" };
  let lesefehler = "";
  const lesen = () => activeView.webContents.executeJavaScript(`(() => {
    const links = [...document.querySelectorAll("ytd-video-renderer a#video-title, ytd-rich-item-renderer a#video-title-link, ytd-rich-grid-media a#video-title-link, ytd-compact-video-renderer a#video-title, ytd-grid-video-renderer a#video-title, yt-lockup-view-model a[href*='watch?v=']")]
      .filter((a) => a.href && /[?&]v=/.test(a.href) && a.offsetParent !== null);
    // Vorschaubild und Titel verweisen auf dasselbe Video: es zaehlt einmal,
    // mit dem laengeren Text (am Bild steht nur die Dauer oder "Mix").
    // Endlos-Mixe sind keine Videos der Liste.
    const je = new Map();
    for (const a of links) {
      const p = new URL(a.href).searchParams;
      const mix = p.has("start_radio") || /^RD/.test(p.get("list") || "");
      // An einem gewoehnlichen Video steht die Mix-Kennung manchmal auch.
      if (mix && a.closest("yt-lockup-view-model")) continue;
      const titel = (a.getAttribute("title") || a.textContent || "").trim().replace(/\\s+/g, " ");
      const alt = je.get(p.get("v"));
      if (!alt) je.set(p.get("v"), { titel, href: "https://www.youtube.com/watch?v=" + encodeURIComponent(p.get("v")) });
      else if (titel.length > alt.titel.length) alt.titel = titel;
    }
    return [...je.values()].filter((v) => v.titel).slice(0, 30);
  })()`, true).catch((fehler) => { lesefehler = String(fehler?.message || fehler); return []; });
  // Direkt nach der Suche ist die Liste oft noch nicht da: bis 8 s warten,
  // solange die Seite selbst noch laedt, bis 16 s.
  let liste = [];
  for (let i = 0; i < 32; i += 1) {
    liste = isLiveView(activeView) ? await lesen() : [];
    if (i >= 16 && !(isLiveView(activeView) && activeView.webContents.isLoading())) break;
    if (Array.isArray(liste) && liste.length >= (titel ? 5 : Number(nummer) || 1)) break;
    await new Promise((fertig) => setTimeout(fertig, 500));
  }
  if (!Array.isArray(liste) || liste.length < (titel ? 1 : Number(nummer) || 1)) {
    const stand = isLiveView(activeView) ? await activeView.webContents.executeJavaScript(`({ pfad: location.pathname, bereit: document.readyState, videos: document.querySelectorAll("a[href*='watch?v=']").length, sichtbar: innerWidth + "x" + innerHeight })`, true).catch(() => null) : null;
    console.log(`[ELFIX SPRACHE] YouTube ohne Videoliste (${liste?.length || 0}): ${JSON.stringify(stand)} ${lesefehler}`);
    return { ok: false, grund: "kein-video" };
  }
  const befehle = require("../shared/sprachbefehle");
  const video = titel ? [...liste].sort((a, b) => befehle.titelPunkte(titel, b.titel) - befehle.titelPunkte(titel, a.titel))[0] : liste[(Number(nummer) || 1) - 1];
  if (!video || (titel && befehle.titelPunkte(titel, video.titel) < 0.4)) return { ok: false, grund: "kein-video" };
  if (!youtube.istYoutubeUrl(video.href)) return { ok: false, grund: "kein-video" };
  await navigateProvider(provider, video.href);
  return { ok: true, titel: video.titel };
}

// Welche Anbieterseite gerade offen ist (fuer "Video ..." ohne Anbieternamen).
function assistentAnbieterAktuell() {
  if (spielerLauf || !isLiveView(activeView) || overlayReasons.size > 0) return null;
  const provider = activeProvider();
  return provider ? { id: provider.id, name: provider.name, url: provider.startUrl } : null;
}

// Passt ein Suchtreffer zum gesagten Titel? "frieren" gegen "Frieren - Nach
// dem Ende der Reise" ergab 0,66 - der Haupttitel vor "-"/":" zaehlt deshalb mit.
function assistentTitelPasst(gesagt, titel) {
  const befehle = require("../shared/sprachbefehle");
  if (befehle.titelPunkte(gesagt, titel) >= 0.7) return true;
  const flach = (wert) => befehle.flach(wert).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const haupt = flach(String(titel || "").split(/\s[-–:]\s|:\s|\s\(/)[0]);
  const wort = flach(gesagt);
  return Boolean(wort) && (haupt === wort || befehle.titelPunkte(gesagt, haupt) >= 0.86);
}

// Was ueber einen Titel bekannt ist - aus der eigenen Ablage oder der Suche
// bei den Anbietern, dazu AniList/TMDB. Nichts davon kommt aus dem Modell.
async function assistentTitelInfo(titel) {
  const befehle = require("../shared/sprachbefehle");
  let url = "";
  let name = "";
  let anbieter = "";
  const eigen = assistentTitelFinden(titel);
  if (eigen && eigen.punkte >= 0.86) {
    url = eigen.eintrag.url;
    name = cleanBaseMediaTitle(eigen.eintrag.title || "", eigen.eintrag.url) || eigen.eintrag.title || titel;
    anbieter = enabledProviders().find((eintrag) => eintrag.id === eigen.eintrag.providerId)?.name || "";
  } else {
    const gruppen = await sprachassistentSuchen(titel).catch(() => []);
    const gruppe = gruppen.map((g) => ({ ...g, quellen: (g.quellen || []).filter((q) => !youtube.istYoutubeUrl(q.url)) }))
      .find((eintrag) => eintrag.quellen.length && assistentTitelPasst(titel, eintrag.titel));
    const quelle = gruppe?.quellen?.[0];
    if (!quelle) return { gefunden: false };
    url = quelle.url;
    name = gruppe.titel;
    anbieter = quelle.providerName || "";
  }
  let daten = null;
  try { daten = await lauf.titelMetadaten(name, url); } catch { daten = null; }
  const beschreibung = String(daten?.beschreibung || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  // Zwei Saetze reichen zum Vorlesen; Genres und Bewertung, wenn es sie gibt.
  const saetze = beschreibung.match(/[^.!?]+[.!?]+/g) || (beschreibung ? [beschreibung] : []);
  let kurz = saetze.slice(0, 2).join(" ").trim().slice(0, 320);
  const genres = (Array.isArray(daten?.genres) ? daten.genres : []).map((g) => String(typeof g === "string" ? g : g?.name || g?.label || "")).filter(Boolean).slice(0, 3);
  const zusatz = [genres.length ? genres.join(", ") : "", typeof daten?.bewertung === "number" && daten.bewertung > 0 ? `${daten.bewertung.toFixed(1).replace(".", ",")} von 10` : ""].filter(Boolean).join(" · ");
  if (zusatz) kurz = kurz ? `${kurz} (${zusatz})` : zusatz;
  return { gefunden: true, titel: name, anbieter, text: kurz };
}

// Ueber die Fernbedienungswege (fernBefehl), mit zwei Ergaenzungen: eine
// eigene Spulweite und ein Hinweis, den der Player kurz einblendet - dort
// schaut man hin, nicht auf die Toasts der Oberflaeche.
async function sprachassistentSteuern(befehl, optionen = {}) {
  const hinweis = typeof optionen.hinweis === "string" ? optionen.hinweis.slice(0, 160) : "";
  if (befehl === "folge") {
    if (spielerLauf) {
      spielerBefehl({ tun: "fern", befehl: "folge", url: optionen.url, hinweis });
      return { ok: true };
    }
    const provider = activeProvider();
    if (!provider || !optionen.url) return { ok: false };
    await beginAutostart(provider.id, naechsteFolgeLabel(provider, optionen.url), { snapshot: false });
    await navigateProvider(provider, optionen.url);
    scheduleProviderAutoplay(provider, activeView, { fullscreen: false, expectUrl: optionen.url, durationMs: 45000 });
    return { ok: true };
  }
  if (befehl === "naechste" || befehl === "vorherige") {
    await fernBefehl(befehl);
    return { ok: true };
  }
  const sekunden = Math.max(1, Math.min(3600, Math.round(Number(optionen.sekunden) || 0))) || undefined;
  if (spielerLauf) {
    spielerBefehl({ tun: "fern", befehl,
      vor: befehl === "vor" ? sekunden || FERN_VOR_S : FERN_VOR_S,
      zurueck: befehl === "zurueck" ? sekunden || FERN_ZURUECK_S : FERN_ZURUECK_S,
      hinweis, hinweisFehlt: typeof optionen.hinweisFehlt === "string" ? optionen.hinweisFehlt.slice(0, 160) : "" });
    return { ok: true };
  }
  if (befehl === "intro") return { ok: false, grund: "nur-spieler" };
  if (befehl === "vor" || befehl === "zurueck") {
    if (!isLiveView(activeView)) return { ok: false };
    await executeJavaScriptInMediaFrames(activeView, fernMediaScript(befehl, sekunden)).catch(() => []);
    await fernStandMelden().catch(() => {});
    return { ok: true };
  }
  await fernBefehl(befehl);
  return { ok: true };
}

// Upscaling an/aus. Im Player ueber dessen eigenen Schalter (dort haengen
// Methode, Aufloesung und der nahtlose Wechsel dran), sonst als Einstellung.
async function sprachassistentUpscaling(an, texte = {}) {
  const ziel = typeof an === "boolean" ? an : settings.playback?.videoUpscaling !== true;
  if (ziel && settings.playback?.videoUpscalingMethod === "rtx" && settings.playback?.rtxVideoLicense !== "2024-02-23") {
    return { ok: false, grund: "rtx-lizenz" };
  }
  if (spielerLauf && spielerView && !spielerView.webContents.isDestroyed()) {
    spielerBefehl({ tun: "fern", befehl: "upscaling", an: ziel,
      hinweisAn: String(texte.hinweisAn || "").slice(0, 160), hinweisAus: String(texte.hinweisAus || "").slice(0, 160) });
    return { ok: true, an: ziel };
  }
  const vorher = `${settings.playback?.videoUpscaling}`;
  settings.playback = { ...(settings.playback || {}), videoUpscaling: ziel, videoUpscalingGewaehlt: true };
  saveSettings();
  if (vorher !== `${ziel}`) syncHochrechner();
  meldeEinstellungen();
  videoUpscalingStandSenden();
  return { ok: true, an: ziel };
}

function sprachchatOeffnen(raum, settingsOnly = false) {
  if (!sprachchatFenster) sprachchatFenster = require("./sprachchat-fenster").erstellen({
    BrowserWindow, session, ipcMain: nativeIpcMain, watchparty, parent: () => mainWindow,
    preferences: () => ({ inputDeviceId: settings.watchparty?.microphoneId || "", noiseSuppression: settings.watchparty?.noiseSuppression !== false }),
    savePreferences: ({ inputDeviceId, noiseSuppression }) => {
      const previous = settings.watchparty;
      settings.watchparty = { ...settings.watchparty, microphoneId: inputDeviceId, noiseSuppression };
      try { saveSettings(); }
      catch (error) { settings.watchparty = previous; throw error; }
      return true;
    },
    duck: (active) => {
      sprachchatDuckAktiv = active;
      if (spielerView && !spielerView.webContents.isDestroyed()) spielerView.webContents.send("spieler:voice-duck", active || assistentDuck);
    }
  });
  return sprachchatFenster.oeffnen(raum, settingsOnly);
}

// Die Einstellungen haben sich geaendert, ohne dass die Oberflaeche es
// veranlasst hat. Ohne diese Meldung stuende in der Seitenleiste weiter der
// alte Stand - und das naechste Speichern von dort haette den Schalter aus
// der Seite still wieder zurueckgedreht.
function meldeEinstellungen() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("settings:changed", publicSettings(settings));
}

function watchpartySettings() {
  return settings.watchparty || {};
}

/**
 * Die Kennung, unter der alle Geraete einer Person in einer Runde zusammen
 * zaehlen.
 *
 * <p>Wer den Geraeteabgleich benutzt, hat kein "der Rechner" und "das Handy",
 * sondern ein Konto. In der Watchparty galt das bisher nicht: ein Titel liess
 * sich nur dort herausnehmen, wo er zufaellig eingestellt worden war.
 *
 * <p>Hinausgeht ausdruecklich <em>nicht</em> die Kennung des Abgleichs, sondern
 * ein HMAC darueber. Das Relay kann damit zwei Verbindungen als dieselbe Person
 * erkennen und trotzdem nicht auf deren Abgleichsraum schliessen - die beiden
 * Ableitungen haben nichts miteinander zu tun. Ohne Abgleich bleibt sie leer,
 * und dann entscheidet wie bisher allein das Geraet.
 */
function watchpartyKonto() {
  const schluessel = settings.geraete?.enabled === true ? String(settings.geraete?.key || "") : "";
  if (!schluessel) return "";
  return geraeteSchluessel.watchpartyKonto(schluessel);
}

function syncWatchparty() {
  const konfiguration = watchpartySettings();
  watchparty.konfigurieren({
    enabled: konfiguration.enabled === true,
    serverUrl: konfiguration.serverUrl || "",
    rooms: Array.isArray(konfiguration.rooms) ? konfiguration.rooms : [],
    name: konfiguration.deviceName || "ELFIX",
    deviceId: konfiguration.deviceId || "",
    deviceSecret: konfiguration.deviceSecret || "",
    konto: watchpartyKonto()
  });
  youtubePartySync();
}

// --- Meine Geraete ----------------------------------------------------------
//
// Ein Schluessel haelt die Geraete einer Person zusammen. Kein Raum, kein
// Beitreten, keine Mitglieder: was hier privat in "Weiterschauen" steht, steht
// auf dem anderen Geraet genauso.
//
// Was mitgeht, ist der Stand - Folge, Stelle, abgeschlossen, die Reihenfolge in
// der Mediathek. Nicht mit gehen das eigene Bild (es liegt als Data-URL vor und
// ist um ein Vielfaches groesser als alles andere zusammen) und der Verlauf je
// Eintrag (er ist die Chronik dieses Geraets). Was daran zaehlt, steht ohnehin
// im Stand.
//
// Watchparty-Eintraege bleiben ausdruecklich draussen. Sie gehoeren ihrem Raum
// und werden dort abgeglichen; sie hier ein zweites Mal zu verschicken, hiesse
// zwei Wege fuer denselben Stand - und der eine wuerde den anderen ueberholen.
const GERAETE_ABGLEICH_MS = 3000;
let geraeteSpiegelTimer = 0;
let geraeteAbgleichTimer = 0;
let geraeteSpiegel = null;
// Ob nach diesem Schub die Folgestaende nachgezogen werden muessen.
let geraeteFolgestaende = false;
let geraeteLiveAdresse = "";

function geraeteWiedergabeMelden(url, titel, messwert) {
  if (!messwert || messwert.ended || !(Number(messwert.duration) > 0)) {
    geraeteLiveAdresse = "";
    geraete.liveSetzen(null);
    return;
  }
  const folge = episodeIdentity(url);
  geraeteLiveAdresse = url;
  geraete.liveSetzen({
    url, title: cleanBaseMediaTitle(titel, url) || titelAusSlug(mediaSlugFromUrl(url)) || "Wiedergabe",
    season: folge?.season || 0, episode: folge?.episode || 0,
    position: sanitizePositiveNumber(messwert.currentTime),
    duration: sanitizePositiveNumber(messwert.duration), paused: Boolean(messwert.paused)
  });
}

const geraete = new Geraeteabgleich({
  onEintrag: (stand, at) => uebernimmGeraeteStand(stand, at),
  onWeg: (key) => entferneGeraeteEintrag(key),
  onSitzung: (sitzung) => uebernimmGeraeteSitzung(sitzung),
  onWatchparty: (satz, at) => uebernimmGeraeteWatchparty(satz, at),
  // Geschrieben wird einmal je Schub, nicht einmal je Eintrag.
  onFertig: (anzahl) => {
    saveFavorites();
    // Angekommene Sitzungen liegen bis hierher nur im Speicher.
    saveSitzungen();
    sendActiveState();
    console.log(`[ELFIX GERAETE] ${anzahl} Eintrag/Eintraege von einem anderen Geraet uebernommen`);
    if (!geraeteFolgestaende) return;
    geraeteFolgestaende = false;
    // Hat das andere Geraet eine Folge zu Ende geschaut, gehoert der eigene
    // Eintrag auf die naechste - sonst verschwindet er aus "Weiterschauen".
    repariereFolgestaendeSpaeter();
  },
  onSpeichern: (ablage) => geraeteSpiegelSichernSpaeter(ablage),
  onStatus: (status) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("geraete:state", status);
  }
});

function geraeteSettings() {
  return settings.geraete || {};
}

/*
 * Der Hochrechner: rechnet Anime fuer den Fernseher mit Anime4K hoch
 * (hochrechner.js, hochrechner-dienst.js). Laeuft nur mit Geraeteschluessel -
 * der ist zugleich der Ausweis des Fernsehers.
 */
let hochrechner = null;
let hochrechnerLauf = Promise.resolve();

function hochrechnerZugang() {
  const key = settings.geraete?.enabled ? settings.geraete.key : "";
  return key ? geraeteSchluessel.hochrechnerZugang(key) : "";
}

function hochrechnerMelden(text = "") {
  const status = { ...(hochrechner ? hochrechner.status() : { zustand: "aus", grund: "" }),
    an: settings.hochrechner?.enabled === true, fortschritt: text, schluessel: Boolean(hochrechnerZugang()),
    hintergrund: settings.hochrechner?.hintergrund !== false,
    wunsch: settings.hochrechner?.verfahren === "animejanai" ? "animejanai" : "anime4k",
    stufe: ["performance", "sdhd"].includes(settings.hochrechner?.stufe) ? settings.hochrechner.stufe : "balanced",
    linien: settings.hochrechner?.linien !== false };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("hochrechner:status", status);
  return status;
}

/** Der eigene Player will AnimeJaNai - dafuer laeuft der Hochrechner auch ohne Fernseher. */
// Methoden, die der Hochrechner fuer den Player rechnet (AnimeJaNai, seit
// 10.12.2026 auch Real-ESRGAN). Der Name bleibt der alte.
const SPIELER_HOCHRECHNER_METHODEN = ["animejanai", "realesrgan"];
function desktopAnimeJaNai() {
  return spielerUpscalingAktiv() && SPIELER_HOCHRECHNER_METHODEN.includes(spielerUpscalingVerfahren());
}

/*
 * Was der Player beim Hochrechner bestellt. Real-ESRGAN rechnet bei Anime mit
 * dem Anime-Modell, sonst mit dem allgemeinen - als Ersatz fuer RTX Video.
 */
function spielerHochrechnerWahl() {
  const plan = spielerLauf?.upscalingPlan;
  const automatisch = plan?.methodeWahl === "auto";
  if ((plan?.verfahren || spielerUpscalingVerfahren()) === "realesrgan") {
    const anime = plan?.anime ?? spielerUpscalingAnimation();
    return { verfahren: "realesrgan", stufe: anime ? "anime" : "allgemein", linien: false, ohneModellwechsel: true, automatisch };
  }
  return { verfahren: "animejanai", stufe: plan?.stufe ?? settings.hochrechner?.stufe, linien: false, automatisch };
}
/** Woran man eine Sitzung mit diesem Verfahren erkennt (Titel aus dem Hochrechner). */
function spielerHochrechnerName(wahl = spielerHochrechnerWahl()) {
  return wahl.verfahren === "realesrgan" ? "Real-ESRGAN" : "AnimeJaNai";
}
/** Schafft die Karte das bestellte Verfahren (gemessen)? Sonst der Grund. */
function spielerHochrechnerZuLangsam(wahl = spielerHochrechnerWahl()) {
  if (!hochrechner || wahl.automatisch) return "";
  if (wahl.verfahren === "realesrgan") {
    return hochrechner.esrgan && !hochrechner.esrganModellWaehlen(wahl.stufe, wahl.ohneModellwechsel)
      ? (hochrechner.esrganTempoGrund(wahl.stufe, wahl.ohneModellwechsel) || "Real-ESRGAN zu langsam") : "";
  }
  return hochrechner.aji && !hochrechner.ajiStufeWaehlen(wahl.stufe)
    ? (hochrechner.ajiTempoGrund(wahl.stufe) || "AnimeJaNai zu langsam") : "";
}
/*
 * Liegen ffmpeg und die Modelle des Verfahrens schon auf der Platte? Seit
 * "Automatisch" AnimeJaNai/Real-ESRGAN waehlt (10.12.2026), gilt das fuer
 * jeden mit Upscaling ab Werk - ohne diese Pruefung luede jeder neue Nutzer
 * (und jede Testinstanz) beim App-Start ~400 MB.
 */
function hochrechnerWerkzeugeDa(art = spielerUpscalingVerfahren()) {
  const ajiOrdner = path.join(HOCHRECHNER_DIR, "animejanai");
  return fs.existsSync(path.join(HOCHRECHNER_DIR, "ffmpeg", "bin", "ffmpeg.exe")) && animejanaiVorhanden(ajiOrdner)
    && (art !== "realesrgan" || realesrganVorhanden(ajiOrdner));
}
/*
 * Darf der Hochrechner fuer den Player am Rechner jetzt laden? Ausdruecklich
 * gewaehlt: ja. "Automatisch": beim App-Start und beim Einschalten, in
 * der Entwicklungsfassung nie - sonst laedt jede Testinstanz.
 */
function hochrechnerDarfLaden(laden) {
  if (settings.playback?.videoUpscalingMethod !== "auto") return true;
  return laden === true && app.isPackaged;
}

function syncHochrechner({ laden = false } = {}) {
  hochrechnerLauf = hochrechnerLauf.then(async () => {
    const fernseher = settings.hochrechner?.enabled === true && Boolean(hochrechnerZugang());
    // Auch bei ausgeschaltetem Upscaling kann der Player das lokale Original lesen.
    const soll = fernseher || (desktopAnimeJaNai() && (hochrechnerWerkzeugeDa() || hochrechnerDarfLaden(laden)))
      || Boolean(spielerHochrechner && spielerHochrechner.lauf === spielerLauf);
    hintergrundAutostartAbgleichen();
    if (!soll) {
      if (hochrechner) await hochrechner.ausschalten();
      hochrechnerMelden();
      return;
    }
    if (!hochrechner) {
      hochrechner = new Hochrechner({ ordner: HOCHRECHNER_DIR, zugang: hochrechnerZugang,
        log: (text) => console.log(text), programm: "" });
    }
    // Nach der Firewall fragt nur, wer den Fernseher bedient.
    hochrechner.automatisch = app.isPackaged && settings.playback?.videoUpscalingMethod === "auto" && desktopAnimeJaNai();
    hochrechner.programm = fernseher && app.isPackaged ? process.execPath : "";
    if (desktopAnimeJaNai()) {
      // Im Hintergrund vorbereiten, damit die erste Folge nicht auf den Download wartet.
      const esrgan = spielerUpscalingVerfahren() === "realesrgan";
      hochrechnerLauf.then(async () => {
        if (hochrechner?.status().zustand !== "bereit") return;
        const fortschritt = (text) => hochrechnerMelden(text);
        if (hochrechner.automatisch) {
          if (await hochrechner.ajiVorbereiten(fortschritt)) await hochrechner.esrganVorbereiten(fortschritt);
        } else if (esrgan) await hochrechner.esrganVorbereiten(fortschritt);
        else {
          const aji = await hochrechner.ajiVorbereiten(fortschritt);
          if (aji && settings.hochrechner?.stufe === "sdhd") await hochrechner.sdVorbereiten(fortschritt);
        }
        hochrechnerMelden();
      }).catch(() => hochrechnerMelden());
    }
    const verfahren = { verfahren: settings.hochrechner?.verfahren, stufe: settings.hochrechner?.stufe,
      linien: settings.hochrechner?.linien !== false };
    if (hochrechner.status().zustand === "bereit") {
      await hochrechner.freigabePruefen((text) => hochrechnerMelden(text));
      await hochrechner.verfahrenSetzen(verfahren, (text) => hochrechnerMelden(text));
      hochrechnerMelden();
      return;
    }
    await hochrechner.verfahrenSetzen(verfahren);
    await hochrechner.einschalten((text) => hochrechnerMelden(text));
    hochrechnerMelden();
  }).catch((fehler) => console.warn("[ELFIX HOCHRECHNER]", fehler?.message || fehler))
    .then(() => hochrechnerNeuVersuchen());
  return hochrechnerLauf;
}

/*
 * Port belegt beim Start: noch einmal versuchen.
 *
 * Am 8.12.2026 um 16:19 hielt die gerade endende vorige Instanz Port 47820
 * noch fest ("listen EADDRINUSE"). Der Hochrechner blieb aus, ELFIX ging in
 * den Hintergrund, und das naechste Oeffnen landete wieder bei genau dieser
 * Instanz: bis zum Neustart um 18:58 rechnete nichts fuer den Fernseher. Der
 * Player am Rechner fragt bei jedem Folgenstart neu an, der Fernseher-Weg nur
 * bei einer Einstellungsaenderung.
 *
 * Jetzt: nach 5, 15 und 30 s, danach jede Minute, hoechstens zehnmal. Nur bei
 * belegtem Port - jeder andere Fehler (keine Karte, Download gescheitert)
 * wird durch Warten nicht besser.
 */
const hochrechnerNeuVersuch = { uhr: null, anzahl: 0 };
function hochrechnerNeuVersuchen() {
  const stand = hochrechner?.status();
  if (stand?.zustand === "bereit") hochrechnerNeuVersuch.anzahl = 0;
  if (stand?.zustand !== "fehler" || !/EADDRINUSE/.test(String(stand.grund || ""))) return;
  if (hochrechnerNeuVersuch.uhr || hochrechnerNeuVersuch.anzahl >= 10) return;
  const sekunden = [5, 15, 30][hochrechnerNeuVersuch.anzahl] ?? 60;
  hochrechnerNeuVersuch.anzahl += 1;
  console.log(`[ELFIX HOCHRECHNER] Port belegt - neuer Versuch in ${sekunden} s (${hochrechnerNeuVersuch.anzahl}/10)`);
  hochrechnerNeuVersuch.uhr = setTimeout(() => {
    hochrechnerNeuVersuch.uhr = null;
    syncHochrechner();
  }, sekunden * 1000);
  hochrechnerNeuVersuch.uhr.unref?.();
}

/*
 * AnimeJaNai im eigenen Player (8.12.2026: "ich mein nicht nur bei Fernseher,
 * auch bei Desktop"). Der Player bekommt den fertigen Strom des Hochrechners
 * von 127.0.0.1 - dieselbe Kette wie fuer den Fernseher, dieselben Sekunden wie
 * die Quelle (Fortschritt und Watchparty rechnen unveraendert). Eine Sitzung je
 * Player; sie endet mit der Folge, sonst rechnet die Karte fuer niemanden weiter.
 */
let spielerHochrechner = null;
const SPIELER_HOCHRECHNER_FRIST_MS = 30 * 1000;
const SPIELER_HOCHRECHNER_AUFBAU_MS = 15 * 1000;

function spielerHochrechnerAdresse(url) {
  try {
    const adresse = new URL(String(url || ""));
    return adresse.protocol === "http:" && adresse.hostname === "127.0.0.1"
      && Number(adresse.port) === hochrechnerRegeln.PORT && adresse.pathname.startsWith("/s/");
  } catch {
    return false;
  }
}

function spielerHochrechnerBeenden() {
  spielerLauf?.hochrechnerAnfrage?.abbrechen?.();
  const vorher = spielerHochrechner;
  spielerHochrechner = null;
  clearTimeout(vorher?.ruheTimer);
  if (vorher?.id) hochrechner?.sitzungBeenden(vorher.id);
}

// Das Übergangsbild darf noch auslaufen. Danach nur die Berechnung stoppen,
// beide Fassungen bleiben bis zum Quellenwechsel lokal verfügbar.
function spielerHochrechnerRuhen() {
  const sitzung = spielerHochrechner;
  clearTimeout(sitzung.ruheTimer);
  sitzung.ruheTimer = setTimeout(() => {
    if (spielerHochrechner === sitzung && !desktopAnimeJaNai()) hochrechner?.sitzungRuhen(sitzung.id);
  }, 20000);
}

/*
 * Die naechste Folge vorrechnen (9.12.2026). Kurz vor Folgenende legt der
 * Player sie beim Hochrechner an; startet sie, spielt AnimeJaNai ab der ersten
 * Sekunde - ohne Anime4K-Zwischenstueck.
 */
let spielerVorrat = null;
function spielerVorratBeenden() {
  const vorher = spielerVorrat;
  spielerVorrat = null;
  vorher?.auftrag.then((a) => a?.id && hochrechner?.sitzungBeenden(a.id)).catch(() => {});
}
ipcMain.handle("spieler:hochrechner-vorrechnen", async (ereignis, id, bild = {}) => {
  if (!vomSpieler(ereignis) || !spielerLauf || id !== spielerLauf.id) return { ok: false };
  const url = spielerLauf.naechste?.url;
  if (!url || !desktopAnimeJaNai() || !SPIELER_HOCHRECHNER_METHODEN.includes(spielerUpscalingVerfahren())) return { ok: false };
  const wahl = spielerHochrechnerWahl();
  const sprache = spielerHochrechnerFassung(spielerLauf);
  const signatur = JSON.stringify({ wahl, sprache, bild: { breite: bild.breite, hoehe: bild.hoehe }, plan: spielerLauf.upscalingPlan });
  if (spielerVorrat?.url === url && spielerVorrat.signatur === signatur) return { ok: true };
  if (!hochrechner || hochrechner.status().zustand !== "bereit"
    || !(wahl.verfahren === "realesrgan" ? hochrechner.esrgan : hochrechner.aji) || spielerHochrechnerZuLangsam(wahl)) return { ok: false };
  spielerVorratBeenden();
  const auftrag = hochrechner.sitzungAnlegen({ url, start: 0, vorrat: true,
    bild: { breite: Number(bild.breite) || 3840, hoehe: Number(bild.hoehe) || 2160 },
    fassung: sprache, titel: `${spielerLauf.titel || url} (naechste Folge)`,
    wahl }).catch(fehler => {
      console.warn("[ELFIX HOCHRECHNER] Vorrechnen:", fehler?.message || fehler);
      return null;
    });
  const vorrat = spielerVorrat = { url, auftrag, signatur, sprache };
  auftrag.then(a => {
    if (spielerVorrat === vorrat) vorrat.id = a?.id;
  });
  return { ok: true };
});
/** Was der Player ueber den AnimeJaNai-Uebergang zu sagen hat - nur fuers Protokoll. */
ipcMain.on("spieler:hinweis", (ereignis, text) => {
  if (!vomSpieler(ereignis)) return;
  console.log(`[ELFIX HOCHRECHNER] Player: ${String(text || "").slice(0, 200)}`);
});
/** hls.js hat einen lokalen Abruf abgebrochen; ohne diese Meldung bliebe die Verbindung belegt. */
ipcMain.on("spieler:abruf-abbrechen", (ereignis, marke) => {
  if (!vomSpieler(ereignis)) return;
  spielerNetz.abrufAbbrechen(marke);
});
/** Gezeigte und verworfene Bilder, Vorrat (spieler.js, bildMessen) - nur fuers Protokoll. */
ipcMain.on("spieler:messung", (ereignis, text) => {
  if (!vomSpieler(ereignis)) return;
  console.log(`[ELFIX PLAYER] ${String(text || "").slice(0, 200)}`);
});
function spielerHochrechnerFassung(lauf) {
  const link = lauf.hosterliste?.find(h => h.adresse === lauf.link);
  return fassungsname(link);
}

/** Steht fuer genau diese Folge ein Vorrat ab dem Anfang? */
ipcMain.handle("spieler:hochrechner-vorrat", async (ereignis, id) => {
  if (!vomSpieler(ereignis) || !spielerLauf || id !== spielerLauf.id) return { bereit: false };
  const vorrat = spielerVorrat;
  if (!vorrat || vorrat.url !== spielerLauf.url || vorrat.sprache !== spielerHochrechnerFassung(spielerLauf)
    || (Number(spielerLauf.startzeit) || 0) > 20) return { bereit: false };
  const a = await vorrat.auftrag;
  return { bereit: Boolean(a?.id && hochrechner?.sitzungen?.has(a.id)
    && String(a.verfahren || "").startsWith(spielerHochrechnerName())) };
});

ipcMain.handle("spieler:hochrechner-fortschritt", (ereignis, id) => {
  if (!vomSpieler(ereignis) || !spielerLauf || spielerLauf.id !== id || spielerHochrechner?.lauf !== spielerLauf) return null;
  // Solange der Player den Fortschritt abfragt, gehört ihm auch die nächste Folge.
  const vorrat = hochrechner?.sitzungen.get(spielerVorrat?.id);
  if (vorrat?.vorrat && spielerVorrat.url === spielerLauf.naechste?.url) vorrat.zuletzt = Date.now();
  return hochrechner?.rechenFortschritt(spielerHochrechner.id) || null;
});

ipcMain.handle("spieler:hochrechner-quelle", async (ereignis, id, bild = {}) => {
  if (!vomSpieler(ereignis) || !spielerLauf || id !== spielerLauf.id) return { ok: false, grund: "alt" };
  if (!desktopAnimeJaNai() || !SPIELER_HOCHRECHNER_METHODEN.includes(spielerUpscalingVerfahren())) return { ok: false, grund: "aus" };
  const lauf = spielerLauf;
  lauf.hochrechnerAnfrage?.abbrechen?.();
  const anfrage = lauf.hochrechnerAnfrage = {};
  const gewaehlterPlan = lauf.upscalingPlan;
  const aktuell = () => spielerLauf === lauf && lauf.hochrechnerAnfrage === anfrage && lauf.upscalingPlan === gewaehlterPlan;
  const wahl = spielerHochrechnerWahl();
  const sprache = spielerHochrechnerFassung(lauf);
  const variante = spielerEingang.qualitaet(bild.variante);
  const signatur = JSON.stringify({ wahl, sprache, bild: { breite: bild.breite, hoehe: bild.hoehe }, plan: gewaehlterPlan, variante });
  const name = spielerHochrechnerName(wahl);
  // Die dunklen Linien gehoeren zu AnimeJaNai (Anime), nicht zu Real-ESRGAN.
  const linienErlaubt = wahl.verfahren === "animejanai" && (lauf.upscalingPlan?.linien ?? (settings.hochrechner?.linien !== false));
  // Dieselbe Folge, dasselbe Verfahren, Sitzung lebt noch: weiterverwenden.
  // Der Hochrechner liefert schon Gerechnetes sofort und springt fuer den Rest
  // selbst an die neue Stelle. Bisher warf jeder Abgleich der Runde (11.12.2026:
  // Hell's Paradise auf 5:39, gerechnet war bis 8:08) die Sitzung weg.
  const bestehend = spielerHochrechner;
  if (bestehend?.lauf === lauf && bestehend.antwort && bestehend.verfahren === wahl.verfahren
    && bestehend.linien === linienErlaubt && bestehend.signatur === signatur && hochrechner?.sitzungen?.has(bestehend.id)) {
    clearTimeout(bestehend.ruheTimer);
    return { ...bestehend.antwort, wiederverwendet: true };
  }
  spielerHochrechnerBeenden();
  // Vorgerechnet: dieselbe Sitzung weiterverwenden (der Hochrechner springt
  // selbst, falls der Player woanders einsteigt).
  if (spielerVorrat?.url === lauf.url && spielerVorrat.signatur === signatur) {
    const vorrat = spielerVorrat;
    spielerVorrat = null;
    const a = await vorrat.auftrag;
    if (a?.id && String(a.verfahren || "").startsWith(name) && aktuell()
      && hochrechner?.sitzungHalten(a.id)) {
      const linienVorrat = linienErlaubt;
      const ergebnis = { ok: true, adresse: `http://127.0.0.1:${hochrechnerRegeln.PORT}${a.playlist}`, quelle: a.quelle, ziel: a.ziel,
        originalAdresse: hochrechner.originalAdresse(a.id),
        linien: linienVorrat, stueck: hochrechnerRegeln.STUECK_S, vorgerechnet: true,
        verfahren: linienVorrat ? `${a.verfahren} + dunkle Linien` : a.verfahren };
      spielerHochrechner = { id: a.id, lauf, antwort: { ...ergebnis, vorgerechnet: false }, verfahren: wahl.verfahren, linien: linienVorrat, signatur };
      return ergebnis;
    }
    if (a?.id) hochrechner?.sitzungBeenden(a.id);
  } else if (spielerVorrat) {
    spielerVorratBeenden();
  }
  // Ein laufender Modell-Download oder GPU-Test gehört noch zur Startvorbereitung.
  const laden = hochrechnerDarfLaden(true);
  if (!hochrechnerWerkzeugeDa(wahl.verfahren) && !laden) {
    return { ok: false, grund: `${name} ist nicht installiert` };
  }
  const vorbereiten = async () => {
    await syncHochrechner({ laden });
    if (aktuell() && hochrechner?.status().zustand === "bereit") {
      await hochrechner.verfahrenVorbereiten(wahl.verfahren, text => hochrechnerMelden(text));
      hochrechnerMelden();
    }
    return true;
  };
  let aufbauFrist;
  const aufgebaut = await Promise.race([vorbereiten(),
    new Promise(fertig => { aufbauFrist = setTimeout(() => fertig(false),
      wahl.automatisch ? 45000 : SPIELER_HOCHRECHNER_AUFBAU_MS); })]).finally(() => clearTimeout(aufbauFrist));
  if (!aktuell()) return { ok: false, grund: "alt" };
  if (!aufgebaut) return { ok: false, grund: "Hochrechner wird noch vorbereitet" };
  if (!hochrechner || hochrechner.status().zustand !== "bereit") {
    return { ok: false, grund: hochrechner?.status().grund || "Hochrechner nicht bereit" };
  }
  if (!(wahl.verfahren === "realesrgan" ? hochrechner.esrgan : hochrechner.aji)) {
    const grund = wahl.verfahren === "realesrgan" ? hochrechner.esrganGrund : hochrechner.ajiGrund;
    return { ok: false, grund: grund || `${name} ist nicht bereit` };
  }
  // Zu langsame Karte: dem Player den Grund fuer die Warnung geben.
  const zuLangsam = spielerHochrechnerZuLangsam(wahl);
  if (zuLangsam) return { ok: false, grund: zuLangsam };
  // Ab der Stelle des Players (nach Aus/An mitten in der Folge), sonst ab dem Folgenstart.
  const ab = Number.isFinite(Number(bild.ab)) && Number(bild.ab) >= 0 ? Number(bild.ab) : Number(lauf.startzeit) || 0;
  const linien = linienErlaubt;
  const eingang = spielerEingang.vorbereiten(lauf, browserSession, spielerKopfzeilen, variante);
  anfrage.abbrechen = eingang.beenden;
  const auftrag = eingang.oeffnen().then(quelle => {
    if (!aktuell()) throw new Error("alt");
    return hochrechner.sitzungAnlegen({ url: lauf.url, start: ab, ...quelle,
      bild: { breite: Number(bild.breite) || 3840, hoehe: Number(bild.hoehe) || 2160 },
      fassung: sprache, titel: lauf.titel || lauf.url,
      wahl });
  });
  let frist;
  const antwort = await Promise.race([auftrag, new Promise((fertig) => {
    frist = setTimeout(() => fertig(null), SPIELER_HOCHRECHNER_FRIST_MS);
  })]).catch((fehler) => ({ fehler: String(fehler?.message || fehler) })).finally(() => clearTimeout(frist));
  delete anfrage.abbrechen;
  if (!antwort || antwort.fehler) eingang.beenden();
  if (!antwort) {
    // Zu spaet: die Sitzung, die vielleicht noch kommt, gleich wieder abraeumen.
    auftrag.then((spaet) => spaet?.id && hochrechner?.sitzungBeenden(spaet.id)).catch(() => {});
    return { ok: false, grund: `${name} wird noch vorbereitet` };
  }
  if (antwort.fehler) return { ok: false, grund: antwort.fehler };
  // Ohne das bestellte Verfahren keinen anderen Stream waehlen.
  if (!String(antwort.verfahren || "").startsWith(name) || !aktuell()) {
    hochrechner.sitzungBeenden(antwort.id);
    return { ok: false, grund: !aktuell() ? "alt"
      : (hochrechner.status().verfahrenGrund || (wahl.verfahren === "realesrgan" ? hochrechner.esrganGrund : hochrechner.ajiGrund) || `${name} nicht bereit`) };
  }
  if (!hochrechner.sitzungHalten(antwort.id)) return { ok: false, grund: "Hochrechner-Sitzung nicht mehr vorhanden" };
  const ergebnis = { ok: true, adresse: `http://127.0.0.1:${hochrechnerRegeln.PORT}${antwort.playlist}`,
    originalAdresse: hochrechner.originalAdresse(antwort.id),
    quelle: antwort.quelle, ziel: antwort.ziel, linien, stueck: hochrechnerRegeln.STUECK_S,
    verfahren: linien ? `${antwort.verfahren} + dunkle Linien` : antwort.verfahren };
  spielerHochrechner = { id: antwort.id, lauf, antwort: ergebnis, verfahren: wahl.verfahren, linien, signatur };
  return ergebnis;
});

ipcMain.handle("hochrechner:status", () => hochrechnerMelden());
ipcMain.handle("hochrechner:hintergrund", async (_event, an) => {
  settings.hochrechner = { ...(settings.hochrechner || {}), hintergrund: Boolean(an) };
  saveSettings();
  hintergrundAutostartAbgleichen();
  if (!hintergrundErwuenscht()) hintergrundSymbolEntfernen();
  return hochrechnerMelden();
});
ipcMain.handle("hochrechner:verfahren", async (_event, wahl = {}) => {
  settings.hochrechner = { ...(settings.hochrechner || {}),
    // Die Feinwahl im Player-Bereich schickt kein Verfahren - dann bleibt das des Fernsehers.
    verfahren: (wahl?.verfahren ?? settings.hochrechner?.verfahren) === "animejanai" ? "animejanai" : "anime4k",
    stufe: ["performance", "sdhd"].includes(wahl?.stufe) ? wahl.stufe : "balanced",
    linien: wahl?.linien !== false };
  saveSettings();
  await syncHochrechner();
  return hochrechnerMelden();
});
ipcMain.handle("hochrechner:schalten", async (_event, an) => {
  settings.hochrechner = { ...(settings.hochrechner || {}), enabled: Boolean(an), gewaehlt: true };
  saveSettings();
  await syncHochrechner();
  return hochrechnerMelden();
});

function syncGeraete() {
  const konfiguration = geraeteSettings();
  geraete.konfigurieren({
    enabled: konfiguration.enabled === true,
    // Dieselbe Adresse wie die Watchparty: es ist dasselbe Relay. Zwei Felder
    // dafuer waeren zwei Gelegenheiten, sich zu vertippen - und eine Frage
    // mehr, wenn dann eines von beidem nicht geht.
    serverUrl: settings.watchparty?.serverUrl || "",
    schluessel: konfiguration.key || "",
    // Dasselbe Geraet wie in der Watchparty. Es gibt keinen Grund, hier eine
    // zweite Kennung zu fuehren.
    geraetId: settings.watchparty?.deviceId || "",
    geraetName: settings.watchparty?.deviceName || "",
    geraetTyp: "pc",
    geraetGeheimnis: settings.watchparty?.deviceSecret || ""
  });
  // Nach dem Einrichten einmal nachsehen, ob etwas hinaus muss - beim Start
  // ist das der ganze Bestand, wenn dieses Geraet neu dazugekommen ist.
  geraeteAbgleichSpaeter(1000);
}

function loadGeraeteSpiegel() {
  try {
    // Der Spiegel des Geraeteabgleichs entsteht beim naechsten Abgleich neu -
    // eine kaputte Fassung wird nur zur Seite gelegt, nicht wiederhergestellt.
    return nutzerdatenLesen(GERAETE_FILE, "", null);
  } catch {
    return null;
  }
}

function geraeteSpiegelSichernSpaeter(ablage) {
  geraeteSpiegel = ablage;
  if (geraeteSpiegelTimer) return;
  geraeteSpiegelTimer = setTimeout(() => {
    geraeteSpiegelTimer = 0;
    try {
      ensureDataDir();
      nutzerdatenSchreiben(GERAETE_FILE, JSON.stringify(geraeteSpiegel));
    } catch {
      // Ohne die Datei meldet der naechste Start einmal zu viel. Mehr nicht.
    }
  }, 1000);
  geraeteSpiegelTimer.unref?.();
}

// Alles Private, je Titel einmal. Welche Eintraege das sind und was von
// ihnen hinausgeht, steht in geraete-stand.js - dasselbe Modul, das auch das
// Telefon benutzt.
function geraeteStaende() {
  return geraeteStand.staende(favorites);
}

// Die Titel, die es hier gibt und die trotzdem nicht abgeglichen werden - der
// Stand einer Watchparty gehoert der Runde. Sie gehen mit, damit der Abgleich
// ihr Fehlen nicht als Loeschung liest.
function geraeteZurueckgehalten() {
  return geraeteStand.zurueckgehalten(favorites);
}


// Die Wiedergabesitzungen, die dieses Geraet noch nicht gemeldet hat.
//
// Anders als die Staende sind sie ein Ereignis und kein Zustand: eine
// abgeschlossene Sitzung aendert sich nie wieder. Deshalb geht jede genau
// einmal hinaus, und "welche schon?" beantwortet der Spiegel.
//
// Die laufende Sitzung bleibt draussen. Sie waechst noch, und was hier
// hinausginge, waere ein Zwischenstand, der drueben als fertiger Satz
// dastuende.
function geraeteSitzungen() {
  const offen = laufendeSitzungIds();
  const liste = [];
  for (const sitzung of loadSitzungen()) {
    const id = String(sitzung?.id || "");
    if (!id || offen.has(id)) continue;
    const key = `${SITZUNG_PRAEFIX}${id}`;
    if (geraete.kennt(key)) continue;
    liste.push({ key, sitzung });
  }
  // Ungekuerzt. Wie viel davon in einem Zug hinausgeht, entscheidet der Abgleich
  // selbst - er verschickt in Schueben und schiebt den Rest nach. Hier zu kappen
  // hiesse, dass der Rest liegenbleibt, bis zufaellig wieder jemand etwas
  // schaut.
  return liste;
}

// Die Watchparty-Einstellungen dieses Kontos, wie sie hinausgehen.
//
// Raeume und Beitritte, sonst nichts. Ausdruecklich *nicht* die Serveradresse:
// sie kann je Geraet eine andere sein - der Rechner erreicht das Relay im
// Heimnetz, das Telefon von draussen ueber einen anderen Namen -, und sie zu
// ueberschreiben hiesse, ein funktionierendes Geraet abzuhaengen. Und
// ausdruecklich nicht die Geraetekennung: die gehoert dem Geraet und nicht dem
// Konto, sonst gelten zwei Geraete im Raum als eines.
function geraeteWatchparty() {
  const raeume = Array.isArray(settings.watchparty?.rooms) ? settings.watchparty.rooms : [];
  const nachRaumKey = (a, b) => String(a.room || "").localeCompare(String(b.room || ""))
    || String(a.key || "").localeCompare(String(b.key || ""));
  return {
    version: 2,
    rooms: raeume.map((code) => String(code || "").trim()).filter(Boolean).sort(),
    joined: (watchpartyLokal.joined || []).map((eintrag) => ({
      key: String(eintrag?.key || ""),
      room: String(eintrag?.room || ""),
      ...(watchpartyOperationsZeit(eintrag?.at) ? { at: Number(eintrag.at) } : {})
    })).filter((eintrag) => eintrag.key && eintrag.room).sort(nachRaumKey),
    left: watchpartyOperationenLesen(watchpartyLokal.left, "left").sort(nachRaumKey),
    roomOps: watchpartyOperationenLesen(watchpartyLokal.roomOps, "room")
      .sort((a, b) => a.room.localeCompare(b.room))
  };
}

// Alte Clients kennen nur Gesamtschnappschuesse. Deren vorhandene Eintraege
// sind sichere Additionen; ihr Fehlen ist aber kein ausdrueckliches Verlassen
// und darf deshalb nichts loeschen. Neue Clients tragen je Raum/Titel eine
// monotone Operation. Damit gewinnt ein Leave gegen spaetere alte Snapshots,
// und ein noch neuerer ausdruecklicher Rejoin kann es wieder aufheben.
function watchpartyKontostaendeVereinen(lokal, fremd) {
  const listen = [lokal || {}, fremd || {}];
  const mitglied = new Map();
  const legacy = new Map();
  const operationSetzen = (id, op) => {
    const alt = mitglied.get(id);
    if (!alt || op.at > alt.at || (op.at === alt.at && !op.dabei && alt.dabei)) {
      mitglied.set(id, op);
    }
  };
  for (const satz of listen) {
    for (const roh of Array.isArray(satz.joined) ? satz.joined : []) {
      const key = String(roh?.key || "");
      const room = String(roh?.room || "").trim();
      if (!key || !room) continue;
      const id = `${room}|${key}`;
      const at = watchpartyOperationsZeit(roh?.at);
      if (at) operationSetzen(id, { key, room, at, dabei: true });
      else if (!Object.prototype.hasOwnProperty.call(roh || {}, "at") && !legacy.has(id)) {
        legacy.set(id, { key, room });
      }
    }
    for (const roh of watchpartyOperationenLesen(satz.left, "left")) {
      operationSetzen(`${roh.room}|${roh.key}`, { ...roh, dabei: false });
    }
  }
  const raumLegacy = new Set();
  const raumOp = new Map();
  for (const satz of listen) {
    for (const roh of Array.isArray(satz.rooms) ? satz.rooms : []) {
      const room = String(roh || "").trim();
      if (room) raumLegacy.add(room);
    }
    for (const op of watchpartyOperationenLesen(satz.roomOps, "room")) {
      const alt = raumOp.get(op.room);
      if (!alt || op.at > alt.at || (op.at === alt.at && !op.present && alt.present)) {
        raumOp.set(op.room, op);
      }
    }
  }
  for (const [room, op] of raumOp) {
    if (op.present) raumLegacy.add(room);
    else {
      raumLegacy.delete(room);
      // Ein Raum-Remove umfasst auch seine bis dahin bekannten Beitritte.
      // Sonst koennte ein alter Client sie nach einem spaeteren Room-Readd aus
      // seinem Legacy-Snapshot wiederbeleben.
      for (const [id, eintrag] of [...legacy, ...mitglied]) {
        if (eintrag.room === room) {
          operationSetzen(id, { key: eintrag.key, room, at: op.at, dabei: false });
        }
      }
    }
  }
  // Ohne Raum gibt es keine wirksame Mitgliedschaft. Die Operation bleibt als
  // Tombstone erhalten und verhindert bei einem spaeteren Readd alte Joins.
  const rooms = [...raumLegacy].sort();
  const roomSet = new Set(rooms);
  const dabei = new Map(legacy);
  for (const [id, op] of mitglied) {
    if (op.dabei) dabei.set(id, { key: op.key, room: op.room, at: op.at });
    else dabei.delete(id);
  }
  const sortieren = (a, b) => a.room.localeCompare(b.room) || a.key.localeCompare(b.key);
  return {
    rooms,
    roomOps: [...raumOp.values()].sort((a, b) => a.room.localeCompare(b.room)),
    joined: [...dabei.values()].filter((eintrag) => roomSet.has(eintrag.room)).sort(sortieren),
    left: [...mitglied.values()].filter((op) => !op.dabei)
      .map(({ key, room, at }) => ({ key, room, at })).sort(sortieren)
  };
}

// Und wie sie hereinkommen.
//
// Der Kanal hat schon entschieden, dass dieser Satz neuer ist als der zuletzt
// bekannte - hier wird nur noch uebernommen. Ersetzt und nicht vereinigt: wer
// einen Raum entfernt oder eine Runde verlaesst, schickt eine kuerzere Liste,
// und die soll gelten. Eine Vereinigung holte beides ewig zurueck.
function uebernimmGeraeteWatchparty(satz, at) {
  if (!satz || typeof satz !== "object") return false;
  let geaendert = false;
  const bisherRaeume = Array.isArray(settings.watchparty?.rooms) ? settings.watchparty.rooms : [];
  const bisherBeitritte = watchpartyLokal.joined || [];
  const vereinigt = watchpartyKontostaendeVereinen({
    rooms: bisherRaeume,
    roomOps: watchpartyLokal.roomOps,
    joined: bisherBeitritte,
    left: watchpartyLokal.left
  }, satz);
  const zeile = (liste) => liste.map((e) => `${e.room}|${e.key}`).sort().join(";");
  const raumZeile = (liste) => [...liste].sort().join(";");
  const alteIds = new Set(bisherBeitritte.map((e) => `${e.room}|${e.key}`));
  const neueIds = new Set(vereinigt.joined.map((e) => `${e.room}|${e.key}`));

  if (raumZeile(bisherRaeume) !== raumZeile(vereinigt.rooms)) {
    settings.watchparty = { ...(settings.watchparty || {}), rooms: vereinigt.rooms };
    saveSettings();
    geaendert = true;
    console.log(`[ELFIX GERAETE] Raeume vom anderen Geraet uebernommen: ${vereinigt.rooms.join(", ") || "(keine)"}`);
  }

  // Den Inhalt vergleichen, nicht die Schreibweise. Bisher stand hier
  // JSON.stringify beider Seiten - aber watchpartyOperationenLesen baut
  // {room, key, at} und die Vereinigung {key, room, at}. Gleiche Operationen
  // galten damit nie als gleich: jeder Geraeteabgleich speicherte neu, trat
  // allen Raeumen neu bei und startete deren Barriere neu (9.12.2026: 629-mal,
  // nachgewiesen an der echten watchparty.json, mit sich selbst vereinigt).
  const operationenZeile = (left, roomOps) => [
    ...watchpartyOperationenLesen(left, "left").map((op) => `L|${op.room}|${op.key}|${op.at}`),
    ...watchpartyOperationenLesen(roomOps, "room").map((op) => `R|${op.room}|${op.present}|${op.at}`)
  ].sort().join(";");
  const operationenVorher = operationenZeile(watchpartyLokal.left, watchpartyLokal.roomOps);
  const operationenNeu = operationenZeile(vereinigt.left, vereinigt.roomOps);
  if (zeile(bisherBeitritte) !== zeile(vereinigt.joined) || operationenVorher !== operationenNeu) {
    watchpartyLokal = {
      ...watchpartyLokal,
      joined: vereinigt.joined,
      left: vereinigt.left,
      roomOps: vereinigt.roomOps
    };
    saveWatchpartyLocal();
    geaendert = true;
  }

  if (geaendert) {
    syncWatchparty();
    const betroffeneRaeume = new Set([
      ...bisherBeitritte.map((e) => e.room), ...vereinigt.joined.map((e) => e.room)
    ]);
    for (const room of betroffeneRaeume) {
      watchpartyWiederhergestellt.delete(room);
      watchpartyZustandBestaetigt.delete(room);
    }
    // Ausdrueckliche entfernte Mitgliedschaften gelten auch auf diesem Geraet
    // und werden vor der Barriere ans Relay geschickt.
    for (const eintrag of bisherBeitritte) {
      if (!neueIds.has(`${eintrag.room}|${eintrag.key}`)) {
        watchparty.verlassen(eintrag.key, eintrag.room);
      }
    }
    restoreWatchpartyJetzt();
    for (const room of betroffeneRaeume) watchpartyRaumBarriereStarten(room, true);
    console.log(`[ELFIX GERAETE] ${vereinigt.joined.length} Beitritt(e) vom anderen Geraet vereinigt`);
  }
  // Auch wenn ein alter Leersnapshot lokal nichts mehr loeschen durfte, hat
  // der Geraete-Spiegel gerade dessen Hash uebernommen. Im naechsten Takt muss
  // deshalb unser vereinigter Satz angeboten werden; sonst bliebe der alte
  // Absender bei seiner leeren Auffassung und schickte sie immer wieder.
  geraeteAbgleichSpaeter(0);
  return geaendert;
}

// Die Beitritte fuer alle Raeume nachtragen, die gerade verbunden sind.
function restoreWatchpartyJetzt() {
  const eintraege = watchpartyShared || [];
  for (const raum of new Set(eintraege.map((eintrag) => String(eintrag.room || "")))) {
    if (!raum) continue;
    const wiederherstellung = restoreWatchparty(eintraege, raum);
    bestaetigeWatchpartyZustand(raum, wiederherstellung);
  }
}

// Eine Sitzung von einem anderen Geraet. Sie kommt dazu oder sie ist schon da -
// ueberschrieben wird nie: zwei Geraete koennen denselben Satz nicht
// verschieden wissen.
function uebernimmGeraeteSitzung(sitzung) {
  if (!sitzung?.id || !sitzung?.begonnenAm) return false;
  const { sitzungen, dazu } = statistik.vereinen(loadSitzungen(), [sitzung]);
  if (!dazu) return false;
  sitzungenSpeicher = sitzungen;
  sitzungenSchmutzig = true;
  return true;
}

function geraeteAbgleichSpaeter(verzoegerung = GERAETE_ABGLEICH_MS) {
  if (!geraete.aktiv || geraeteAbgleichTimer) return;
  geraeteAbgleichTimer = setTimeout(() => {
    geraeteAbgleichTimer = 0;
    try {
      geraete.abgleichen(geraeteStaende(), geraeteZurueckgehalten());
      geraete.anhaengen(geraeteSitzungen());
      geraete.watchpartySetzen(geraeteWatchparty());
    } catch (fehler) {
      console.log(`[ELFIX GERAETE] Abgleich fehlgeschlagen: ${fehler?.message || fehler}`);
    }
  }, verzoegerung);
  geraeteAbgleichTimer.unref?.();
}

// Der private Eintrag zu diesem Titel. Ausdruecklich ohne die der Watchparty:
// derselbe Anime kann in zwei Raeumen und einmal privat dastehen, und nur der
// private gehoert diesem Abgleich.
function lokalerGeraeteEintrag(key) {
  return geraeteStand.eintragFinden(favorites, key);
}

// Was dieses Geraet dem gemeinsamen Modul an die Hand gibt: alles, was von der
// laufenden App abhaengt und deshalb nicht in ein teilbares Modul gehoert.
function geraeteUmgebung() {
  return {
    favoriten: favorites,
    anbieterFuer: (url, providerName) => providerForWatchpartyUrl(url, providerName),
    normalisieren: (favorit) => normalizeLoadedFavorite(favorit),
    eigenesBild: (url) => bekanntesEigenesBild(url),
    bildAusschnitt: (url) => bekannterBildAusschnitt(url),
    kennung: () => crypto.randomUUID()
  };
}

// Ein Stand vom anderen Geraet. Rueckgabe ist der Stand, wie er danach hier
// gilt - oder null, wenn nichts daraus wurde. Die Regel steht im gemeinsamen
// Modul; hier bleibt, was danach in dieser App geschehen muss.
function uebernimmGeraeteStand(stand, at) {
  const ergebnis = geraeteStand.uebernehmen(stand, geraeteUmgebung());
  if (!ergebnis) return null;
  if (ergebnis.folgestand) geraeteFolgestaende = true;
  console.log(ergebnis.neu
    ? `[ELFIX GERAETE] ${ergebnis.eintrag.title} von einem anderen Geraet uebernommen`
    : `[ELFIX GERAETE] ${ergebnis.eintrag.title}: Stand von einem anderen Geraet uebernommen`);
  return ergebnis.stand;
}

// Anderswo geloescht. Hier gilt dasselbe wie dort: der Eintrag verschwindet,
// und zwar wirklich - ein Grabstein liegt beim Relay, damit ihn niemand
// zurueckholt.
function entferneGeraeteEintrag(key) {
  const weg = geraeteStand.entfernen(favorites, key);
  if (!weg) return false;
  console.log(`[ELFIX GERAETE] ${weg.title} auf einem anderen Geraet geloescht`);
  return true;
}

// Der Schluessel muss auf jedem Geraet gleich ausfallen. Die Adresse taugt
// dafuer nicht: S.to laeuft hier ueber eine IP, beim naechsten ueber die
// Domain. Titel und Medientyp sind dagegen ueberall dieselben.
function watchpartyKey(favorite) {
  return geraeteStand.titelSchluessel(favorite);
}


// Eine Serie in den Raum stellen - ausgeloest vom Knopf in der Kopfzeile.
// Gemeldet wird erst, wenn der Raum die Serie zurueckspiegelt: sonst hiesse es
// "hinzugefuegt", obwohl die Nachricht ins Leere ging - etwa wenn das Relay
// noch eine aeltere Fassung faehrt, die "share" gar nicht kennt.
// Fragt ueber ein Fenstermenue, in welchen Raum der Titel soll. Kommt keine
// Auswahl, bleibt alles, wie es war.
function frageWatchpartyRaum(punkt, nurDiese = null, optionen = {}) {
  const alle = watchpartyRaumUebersicht();
  const uebersicht = Array.isArray(nurDiese) && nurDiese.length
    ? alle.filter((raum) => nurDiese.includes(raum.room))
    : alle;
  if (!mainWindow || mainWindow.isDestroyed() || !uebersicht.length) return Promise.resolve("");
  return new Promise((fertig) => {
    let gewaehlt = "";
    // "Privat" ist eine eigene Wahl und braucht ein Kennzeichen: eine leere
    // Antwort heisst abgebrochen.
    const privatEintrag = optionen.withPrivate
      ? [{
        label: optionen.aktuell === PRIVAT ? "✓ Privat (nur fuer dich)" : "Privat (nur fuer dich)",
        click: () => {
          gewaehlt = PRIVAT;
        }
      }, { type: "separator" }]
      : [];
    const menue = Menu.buildFromTemplate([
      { label: optionen.titel || "In welchen Raum?", enabled: false },
      { type: "separator" },
      ...privatEintrag,
      ...uebersicht.map((raum) => ({
        label: raum.connected && !raum.error
          ? `${raum.room}   (${raum.items === 1 ? "1 Titel" : `${raum.items} Titel`}, ${raum.peers} verbunden)`
          : `${raum.room}   (${raum.error || "nicht verbunden"})`,
        enabled: raum.connected && !raum.error,
        click: () => {
          gewaehlt = raum.room;
        }
      }))
    ]);
    const stelle = punkt && Number.isFinite(punkt.x) && Number.isFinite(punkt.y)
      ? { x: Math.round(punkt.x), y: Math.round(punkt.y) }
      : {};
    menue.popup({
      window: mainWindow,
      ...stelle,
      // Der Rueckruf kommt erst, nachdem der Klick verarbeitet wurde.
      callback: () => fertig(gewaehlt)
    });
  });
}

// Wen soll der Host bekommen? Gefragt wird ueber ein Fenstermenue - ueber der
// Anbieterseite waere ein Kaestchen aus HTML nicht anklickbar. Zur Wahl stehen
// nur die, die gerade wirklich bei derselben Folge mitschauen.
function frageWatchpartyMitglied(kandidaten, punkt) {
  const liste = Array.isArray(kandidaten) ? kandidaten.filter((person) => person?.id) : [];
  if (!mainWindow || mainWindow.isDestroyed() || !liste.length) return Promise.resolve("");
  return new Promise((fertig) => {
    let gewaehlt = "";
    const menue = Menu.buildFromTemplate([
      { label: "Host weitergeben an", enabled: false },
      { type: "separator" },
      ...liste.map((person) => ({
        label: `${person.name || "Gerät"}${person.paused ? "   (pausiert)" : ""}`,
        click: () => {
          gewaehlt = String(person.id);
        }
      }))
    ]);
    const stelle = punkt && Number.isFinite(punkt.x) && Number.isFinite(punkt.y)
      ? { x: Math.round(punkt.x), y: Math.round(punkt.y) }
      : {};
    menue.popup({ window: mainWindow, ...stelle, callback: () => fertig(gewaehlt) });
  });
}

async function shareWatchpartyFavorite(favorite, room, punkt) {
  if (!favorite?.url) return { shared: false, reason: "Kein Titel geöffnet" };
  if (!watchparty.aktiv) return { shared: false, reason: "Watchparty ist nicht eingerichtet" };
  if (!watchparty.verbunden) return { shared: false, reason: "Keine Verbindung zum Raum" };
  const key = watchpartyKey(favorite);
  if (!key) return { shared: false, reason: "Titel nicht erkannt" };

  // Bei mehreren Raeumen wird gefragt. Das muss ein echtes Menue sein: die
  // Seite des Anbieters liegt als eigene Ansicht ueber der Oberflaeche, ein
  // Kaestchen aus HTML waere dort abgeschnitten und nicht anklickbar.
  let ziel = String(room || "").trim();
  if (!ziel && watchparty.codes.length > 1) {
    ziel = await frageWatchpartyRaum(punkt);
    if (!ziel) return { shared: false, abgebrochen: true };
  }
  if (ziel && !watchparty.codes.includes(ziel)) {
    return { shared: false, reason: `Raum „${ziel}“ ist nicht eingerichtet` };
  }

  const angenommen = watchparty.teilen({
    key,
    url: favorite.url,
    title: cleanBaseMediaTitle(favorite.title, favorite.url) || favorite.title || "",
    providerName: favorite.providerName || "",
    thumbnail: favorite.thumbnail || "",
    type: favorite.type || inferMediaType(favorite.url) || "serie",
    season: sanitizePositiveNumber(favorite.season),
    episode: sanitizePositiveNumber(favorite.episode)
  }, ziel);
  if (!angenommen) return { shared: false, reason: "Kein Raum eingerichtet" };

  const bestaetigt = await waitForSharedTitle(key, WATCHPARTY_BESTAETIGUNG_MS, ziel);
  if (bestaetigt) return { shared: true, key, room: ziel || watchparty.codes[0] || "" };
  return {
    shared: false,
    reason: "Der Raum hat die Serie nicht bestätigt - läuft das Relay schon auf dem neuen Stand?"
  };
}

function waitForSharedTitle(key, timeoutMs, room) {
  const da = () => watchpartyShared.some((eintrag) => (
    eintrag.key === key && (!room || eintrag.room === room)
  ));
  return new Promise((fertig) => {
    if (da()) {
      fertig(true);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      if (da()) {
        clearInterval(timer);
        fertig(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        fertig(false);
      }
    }, 150);
    timer.unref?.();
  });
}

// Der Schluessel, unter dem dieser Titel in seiner Runde gefuehrt wird. Er
// kommt aus dem Titel - und genau das ging schief, wenn der Anbieter den
// Seitentitel je Folge anders schreibt: der Fortschritt meldete unter einem
// Schluessel, den der Raum nicht kennt, und in der Runde kam nichts an.
// Passt der Titel-Schluessel zu keiner beigetretenen Serie, entscheidet die
// Adresse - sie zeigt verlaesslich auf dieselbe Serie.
function watchpartySchluesselFuerFavorit(favorite, raum) {
  const key = watchpartyKey(favorite);
  if (key && watchparty.istBeigetreten(key)) return key;
  const treffer = watchpartyShared.find((eintrag) => (
    eintrag.joined
    && String(eintrag.room || "") === String(raum || "")
    && istGleicheSerie(eintrag.url, favorite?.url)
  ));
  return treffer?.key || "";
}

// Beim Schauen: nur melden, was auch geteilt und beigetreten ist.
function reportWatchpartyProgress(favorite) {
  if (!watchparty.aktiv) return;
  // Jeder Eintrag gehoert zu genau einer Runde und meldet nur dorthin. Der
  // eigene Eintrag ohne Raum bleibt privat - sonst liefe der Stand aus dem
  // stillen Schauen in jede Watchparty, in der der Titel zufaellig steht.
  const raum = String(favorite.watchpartyRoom || "");
  if (!raum) return;
  const key = watchpartySchluesselFuerFavorit(favorite, raum);
  if (!key) return;

  // Die Form des Stands steht im geteilten Modul: das Telefon meldet
  // dieselben Felder, sonst versteht die Gegenseite die Haelfte nicht.
  watchparty.fortschrittMelden(key, fortschritt.watchpartyStand(favorite, watchpartySettings().deviceName), raum);
}

function providerForWatchpartyUrl(url, providerName) {
  return geraeteStand.anbieterFinden(enabledProviders(), url, providerName);
}

// Fortschritt eines Mitglieds einarbeiten. Das betrifft nur Serien, denen
// dieses Geraet beigetreten ist - der Server schickt nichts anderes.
function applyWatchpartyProgress(key, stand, room) {
  const eintrag = watchpartyEintrag(key, room);
  const lokal = lokalerWatchpartyEintrag(key, eintrag?.room || room, stand?.url || eintrag?.progress?.url || eintrag?.url);

  if (!lokal) {
    // Dasselbe wie in raumEintraegeSichern: aus einem archivierten Stand
    // entsteht hier kein Eintrag. Es gaebe nichts weiterzuschauen.
    if (stand?.archived || eintrag?.archived) return;
    const provider = providerForWatchpartyUrl(stand.url || eintrag?.url || "", eintrag?.providerName);
    if (!provider) return;
    const neu = createWatchpartyFavorite(key, eintrag, stand, provider);
    if (!neu) return;
    favorites.unshift(neu);
    console.log(`[ELFIX WATCHPARTY] ${neu.title} aus der Watchparty uebernommen`);
    saveFavorites();
    sendActiveState();
    if (neu.episodeCompleted) repariereFolgestaendeSpaeter();
    return;
  }

  // Die Regel steht im geteilten Modul, damit das Telefon einen Stand genauso
  // uebernimmt wie der Rechner. Der Parameter heisst bewusst nicht mehr
  // "fortschritt": so hiess er frueher, und damit verdeckte er das Modul
  // gleichen Namens - der Aufruf hier waere ins Leere gegangen.
  const urteil = fortschritt.watchpartyStandUebernehmen(lokal, stand);
  if (urteil.art !== "aendern") return;

  Object.assign(lokal, urteil.aenderung);
  console.log(`[ELFIX WATCHPARTY] ${lokal.title}: Stand von ${stand.from || "einem Geraet"} uebernommen`);
  saveFavorites();
  sendActiveState();
  if (urteil.folgestaendePruefen) repariereFolgestaendeSpaeter();
}

// Der Parameter heisst "stand" und nicht "fortschritt": so hiess er frueher,
// und damit verdeckte er das Modul gleichen Namens - der Aufruf darunter waere
// ins Leere gegangen. Dieselbe Falle wie in applyWatchpartyProgress.
function createWatchpartyFavorite(key, eintrag, stand, provider) {
  // Die Regel steht im geteilten Modul, damit das Telefon einen Raum-Eintrag
  // genauso anlegt wie der Rechner.
  //
  // Sie stand einmal hier, und genau daran lag der gemeldete Fehler: auf
  // Android blieb "Gemeinsam weiterschauen" leer, weil dort niemand einen
  // Eintrag anlegte, wenn der Stand eines Mitglieds hereinkam. Was in main.js
  // steht, sieht das Telefon nie.
  //
  // Das eigene Bild kommt weiterhin von hier - es ist eine Sache dieser
  // Ablage und keine Regel: ein neu entstehender Raum-Eintrag uebernimmt es,
  // statt wieder mit dem Bild des Anbieters anzufangen.
  const ergebnis = fortschritt.watchpartyEintragAnlegen(
    { favoriten: [] }, provider, String(eintrag?.room || ""),
    { ...eintrag, providerName: provider.name || eintrag?.providerName || "" },
    stand || {});
  if (!ergebnis.eintrag) return null;
  const neu = ergebnis.eintrag;
  neu.customThumbnail = bekanntesEigenesBild(neu.url);
  neu.customThumbnailCrop = bekannterBildAusschnitt(neu.url);
  return normalizeLoadedFavorite(neu);
}

function meldeWatchpartyNachschub(eintraege) {
  if (!watchparty.aktiv) return;
  for (const fund of nachschub.watchpartyNachschub(favorites, eintraege)) {
    watchparty.fortschrittMelden(fund.key,
      fortschritt.watchpartyStand(fund.eintrag, watchpartySettings().deviceName), fund.room);
  }
}

// Zu jedem betretenen Titel einer Runde einen eigenen Eintrag sicherstellen.
//
// Der gemeldete Fehler: in "Gemeinsam weiterschauen" standen nicht alle
// Runden. Kein Wunder - ein Raum-Eintrag entstand bisher an genau zwei
// Stellen: wenn ein Mitglied Fortschritt meldete, und wenn man den Titel
// selbst aus der Watchparty oeffnete. Ein Titel, den in der Runde noch niemand
// angefangen hat, meldet nie etwas; eine Runde, in der gerade niemand schaut,
// ebenso wenig. Beigetreten war man trotzdem, und genau das ist die
// verlaessliche Auskunft - sie steht in jedem Raumzustand.
//
// Angelegt wird ueber dieselbe geteilte Regel wie sonst auch. Es gibt also
// keine zweite Art von Raum-Eintrag, nur einen dritten Anlass.
function raumEintraegeSichern(eintraege) {
  if (!Array.isArray(eintraege)) return;
  meldeWatchpartyNachschub(eintraege);
  let geaendert = raumDublettenHeilen();
  let folgestaende = false;
  for (const eintrag of eintraege) {
    if (!eintrag?.joined) continue;
    const key = String(eintrag.key || "");
    const room = String(eintrag.room || "");
    if (!key || !room) continue;
    const lokal = lokalerWatchpartyEintrag(key, room, eintrag.progress?.url || eintrag.url);
    if (lokal) {
      // Ob die Runde mit dem Titel durch ist, steht im Raumzustand und nicht
      // im Stand: ein Titel kann archiviert werden, ohne dass sich der
      // Fortschritt noch einmal aendert. Deshalb zuerst der Merker, dann der
      // Stand - und beides ueber die geteilte Regel, damit das Telefon
      // dasselbe tut.
      const archiv = fortschritt.watchpartyArchivAbgleichen(lokal, eintrag.archived);
      if (archiv.art === "aendern") {
        Object.assign(lokal, archiv.aenderung);
        geaendert = true;
        console.log(`[ELFIX WATCHPARTY] ${lokal.title} (Raum ${room}) ist ${lokal.watchpartyArchived ? "archiviert" : "wieder aktiv"}`);
      }
      // Da, aber vielleicht stehengeblieben. Ein Stand aus der Runde kam
      // bisher nur als Meldung an, also nur bei einem Geraet, das gerade
      // lief - wer aus war, behielt seinen alten Eintrag fuer immer. Der
      // Raumzustand traegt den letzten Stand ohnehin mit; er gilt, wenn er
      // juenger ist als das, was hier steht.
      const urteil = fortschritt.watchpartyEintragAbgleichen(lokal, eintrag.progress || {});
      if (urteil.art !== "aendern") continue;
      Object.assign(lokal, urteil.aenderung);
      geaendert = true;
      if (urteil.folgestaendePruefen) folgestaende = true;
      console.log(`[ELFIX WATCHPARTY] Eintrag zur Runde nachgezogen: ${lokal.title} (Raum ${room})`);
      continue;
    }
    // Fuer einen archivierten Titel wird hier nichts angelegt. Es gaebe nichts
    // weiterzuschauen, und ein frisch angelegter Eintrag waere genau das, was
    // die Aufgabe verbietet: ein Geraet, das gerade erst dazukommt, holt einen
    // abgeschlossenen Film wieder in die Runde. Erscheint eine neue Folge,
    // wird der Titel im Raum wieder aktiv - und dann entsteht der Eintrag beim
    // naechsten Zustand von selbst.
    if (eintrag.archived) continue;
    const provider = providerForWatchpartyUrl(eintrag.url, eintrag.providerName);
    if (!provider) continue;
    const neu = createWatchpartyFavorite(key, eintrag, eintrag.progress || {}, provider);
    if (!neu) continue;
    favorites.unshift(neu);
    geaendert = true;
    // Ein Eintrag, der auf einer abgehakten Folge entsteht, faellt sonst
    // sofort aus der Reihe, fuer die er angelegt wurde - er gehoert auf die
    // naechste Folge. Dieselbe Nachsorge wie bei einem eingehenden Stand.
    if (neu.episodeCompleted && !neu.completed) folgestaende = true;
    console.log(`[ELFIX WATCHPARTY] Eintrag zur Runde angelegt: ${neu.title} (Raum ${room})`);
  }
  if (!geaendert) return;
  saveFavorites();
  sendActiveState();
  if (folgestaende) repariereFolgestaendeSpaeter();
}

/**
 * Was schon doppelt in der Ablage steht, wieder geradeziehen.
 *
 * <p>Neue Dubletten entstehen nicht mehr - aber eine Ablage, die sie schon
 * hat, wird davon nicht von selbst wieder heil. Der Raumzustand kommt
 * regelmaessig, und das ist der richtige Zeitpunkt: dort steht, welche Runde
 * es wirklich gibt. Die Regel selbst liegt im geteilten Modul, damit das
 * Telefon dieselbe Reparatur macht.
 */
function raumDublettenHeilen() {
  const aktiv = favorites.find((favorite) => favorite.id === activeFavoriteId);
  const aktiverRaum = String(aktiv?.watchpartyRoom || "");
  const urteil = fortschritt.raumDublettenZusammenlegen(favorites);
  if (!urteil.geaendert) return false;
  favorites = urteil.favoriten;
  // Die Heilung kann den gerade geoeffneten doppelten Eintrag privat machen
  // oder entfernen. Der laufende Player gehoert weiter zum erhaltenen Raum.
  if (aktiverRaum) {
    const erhalten = lokalerWatchpartyEintrag(watchpartyKey(aktiv), aktiverRaum, aktiv.url);
    if (erhalten) activeFavoriteId = erhalten.id;
  }
  for (const eintrag of urteil.geloest) {
    console.log(`[ELFIX WATCHPARTY] Doppelter Raum-Eintrag geloest: ${eintrag.title} zaehlt wieder privat`);
  }
  for (const eintrag of urteil.entfernt) {
    console.log(`[ELFIX WATCHPARTY] Doppelter Raum-Eintrag entfernt: ${eintrag.title}`);
  }
  return true;
}

// Fuer die Anzeige: geteilte Serien mit Mitgliedern und eigenem Beitritt.
function watchpartyItems() {
  // Archivierte Titel sind kein aktiver Bestand der Runde. Sie bleiben im Raum
  // liegen - Raum, Mitglieder und Werk werden gebraucht, sobald eine Folge
  // erscheint -, aber sie stehen weder in der Watchparty-Liste noch in
  // "Gemeinsam weiterschauen", und sie loesen kein Bildnachreichen mehr aus.
  return watchpartyShared.filter((eintrag) => !eintrag?.archived).map((eintrag) => {
    // Hatte das einstellende Geraet kein Bild, ist im Raum keines hinterlegt.
    // Kennt dieses Geraet den Titel, wird das eigene Bild genommen - und dem
    // Raum gleich nachgereicht, damit auch die anderen es sehen.
    const lokal = favorites.find((favorite) => watchpartyKey(favorite) === eintrag.key)
      || favorites.find((favorite) => istGleicheSerie(favorite.url, eintrag.url));
    // Ein selbst gewaehltes Bild hat immer Vorrang - es ist eine ausdrueckliche
    // Entscheidung und gilt fuer diesen Titel ueberall, auch hier. Vorher
    // gewann das Bild aus dem Raum, und in der Watchparty stand weiter das des
    // Anbieters, obwohl in "Weiterschauen" laengst ein eigenes hing.
    const eigenes = lokal?.customThumbnail || bekanntesEigenesBild(eintrag.url);
    // Ein totes AniWorld-Cover im Raum (die alte /public/img/cover/-Form, seit
    // dem Umzug 404) zaehlt wie keines: sonst stand es bei Bleach, Black Clover,
    // One Piece & Co. auf jedem Geraet der Runde ohne Bild (7.12.2026).
    const raumBild = fortschritt.titelbildTot(eintrag.thumbnail) ? "" : String(eintrag.thumbnail || "");
    const lokalesBild = fortschritt.titelbildTot(lokal?.thumbnail) ? "" : String(lokal?.thumbnail || "");
    const geteilt = raumBild || lokalesBild;
    const bild = eigenes || geteilt;
    // Nur nachreichen, wo dieses Geraet ohnehin Mitglied ist: "share" traegt
    // den Absender sonst als Mitglied ein, und ein Bild ist kein Beitritt.
    // Nachgereicht wird nur ein echtes Anbieterbild - ein eigenes liegt als
    // Data-URL vor und gehoert niemandem sonst.
    if (!raumBild && geteilt && eintrag.joined && watchparty.verbunden) {
      nachreichenWatchpartyBild(eintrag, geteilt);
    }
    return {
      ...eintrag,
      thumbnail: bild,
      // Der Ausschnitt gehoert zu dem eigenen Bild und nur zu ihm. Steht auf
      // der Karte das Bild des Anbieters, waere eine dafuer gewaehlte Lage die
      // Lage eines fremden Bildes.
      thumbnailCrop: eigenes
        ? bildausschnitt.normalisierenOderNull(lokal?.customThumbnailCrop || bekannterBildAusschnitt(eintrag.url))
        : null,
      openable: Boolean(providerForWatchpartyUrl(eintrag.url, eintrag.providerName))
    };
  });
}

// Ein fehlendes Bild nur einmal je Titel nachreichen, sonst laeuft bei jedem
// Rendern eine Meldung durchs Netz.
function nachreichenWatchpartyBild(eintrag, bild) {
  const merker = `${eintrag.room || ""}|${eintrag.key}`;
  if (watchpartyBildNachgereicht.has(merker)) return;
  watchpartyBildNachgereicht.add(merker);
  // Ausdruecklich als Nachtrag: ein Bild ist kein Wiedereinstellen. Ohne diese
  // Kennzeichnung holte eine nachgereichte Kachel einen archivierten Titel
  // zurueck in die Runde - "share" ohne Nachtrag ist die ausdrueckliche
  // Ansage "den will ich hier wieder haben".
  watchparty.teilen({
    key: eintrag.key,
    url: eintrag.url,
    title: eintrag.title,
    providerName: eintrag.providerName,
    thumbnail: bild,
    type: eintrag.type,
    season: eintrag.season,
    episode: eintrag.episode
  }, eintrag.room, true);
}

// Nach dem Verbinden traegt restoreWatchparty die Mitgliedschaften nach - die
// Antwort darauf kommt erst mit dem naechsten Zustand. Wer sofort aufraeumt,
// loescht genau in diesem Moment alles, was noch nicht bestaetigt ist: nach
// jedem Start waren die gemeinsamen Staende weg. Also erst, wenn Ruhe ist.
let watchpartyRuheTimer = 0;

function watchpartyZustandSichernSpaeter() {
  if (watchpartyRuheTimer) clearTimeout(watchpartyRuheTimer);
  watchpartyRuheTimer = setTimeout(() => {
    watchpartyRuheTimer = 0;
    if (!watchparty.aktiv) return;
    raeumeWatchpartyEintraegeAuf();
    // Beim Ausschalten meldet jeder Raum leer - das darf die Ablage nicht
    // loeschen, sonst ist nach dem Wiedereinschalten alles fort.
    rememberWatchpartyState(watchpartyShared);
  }, WATCHPARTY_RUHE_MS);
  watchpartyRuheTimer.unref?.();
}

// Verlaesst man eine Runde, wird sie aufgeloest oder fliegt man heraus, gehoert
// auch ihr Weiterschauen-Eintrag nicht mehr in die Liste - er ist der Stand
// dieser Runde, nicht der eigene. Der private Eintrag bleibt unberuehrt.
//
// Aufgeraeumt wird nur fuer Raeume, deren Verbindung steht: bei einem Aussetzer
// meldet das Relay nichts, und ein Abbruch duerfte keine Staende loeschen.
function raeumeWatchpartyEintraegeAuf() {
  // Ausgeschaltete Watchparty heisst nicht aufgeloest: dann bleibt alles
  // stehen, bis sie wieder laeuft.
  if (!watchparty.aktiv) return;
  const raeume = watchparty.status().rooms || [];
  const verbunden = new Set(raeume.filter((raum) => raum.connected).map((raum) => raum.room));
  const eingerichtet = new Set(watchparty.codes);
  // Auch, was gerade erst aus der Warteschlange kommt. Zwischen queue:start
  // und den Lade-Quittungen aller Geraete kennt der bestaetigte Raumzustand
  // den Titel noch nicht - das Relay traegt die Mitglieder erst danach ein.
  // Der Eintrag, den raumQueueStarten fuer die Runde anlegt, verlor in diesem
  // Fenster seine Bindung und stand als privater Stand in "Weiterschauen";
  // jeder weitere Startversuch legte einen neuen daneben (Game of Thrones,
  // viermal am 14.9.2026). Die Warteschlangen-Ziele stehen nur in
  // watchparty.eintraege(), nicht im Raumzustand.
  const beigetreten = [...watchpartyShared, ...watchparty.eintraege()]
    .filter((eintrag) => eintrag.joined);
  const dabei = new Set(beigetreten.map((eintrag) => `${eintrag.room}|${eintrag.key}`));
  // Der Seitentitel kann nach dem Laden anders geschrieben sein als der
  // gespeicherte Relay-Key ("Hafen"/"Häfen"). Wie bei der Suche des lokalen
  // Raumeintrags gilt dann die Serienadresse innerhalb desselben Raums.
  const dabeiAdressen = new Set(beigetreten.filter((eintrag) => eintrag.url)
    .map((eintrag) => `${eintrag.room}|${watchpartySerienSchluessel(eintrag.url)}`));

  // Geloest wird die Bindung, nicht der Eintrag.
  //
  // Hier stand einmal ein Loeschen, und es hat einen ganzen Bestand gekostet:
  // am 25.08.2026 um 22:20:15 verschwanden 67 Eintraege in derselben Sekunde -
  // Mediathek, Weiterschauen, Verlauf. Jeder von ihnen trug einen Raum, dem
  // dieses Geraet gerade nicht beigetreten war, und das genuegte.
  //
  // Der Denkfehler ist der Umfang. "Ich bin in dieser Runde nicht mehr dabei"
  // heisst, dass der Stand *der Runde* hier nichts mehr verloren hat - nicht,
  // dass es den Titel nie gab. Was jemand gesehen hat, gehoert ihm und nicht
  // dem Raum. Also faellt nur weg, was zur Runde gehoert: die Bindung, der
  // fremde Fortschritt und der Name dessen, der ihn gemeldet hat. Titel,
  // Fortschritt und Verlauf bleiben stehen, und der Eintrag zaehlt ab jetzt
  // wieder privat.
  //
  // Es kam obendrein doppelt zurueck: `geraete-stand.staende` uebergeht jeden
  // Favoriten mit Raum, ein geloeschter Eintrag fehlt also auch im
  // Geraeteabgleich - und ging von dort als Grabstein an alle anderen Geraete.
  // Ein geloeschter Bestand war damit ueberall geloescht.
  const geloest = [];
  for (const favorite of favorites) {
    const raum = String(favorite.watchpartyRoom || "");
    // Ein eingerichteter Raum wird nur angefasst, wenn seine Verbindung steht
    // und seine Mitgliedschaften nachgetragen wurden. Fuer entfernte Raeume
    // gilt das nicht - deren Bindung soll weg.
    if (!raum
      || (eingerichtet.has(raum) && (!verbunden.has(raum) || !watchpartyZustandBestaetigt.has(raum)))
      || dabei.has(`${raum}|${watchpartyKey(favorite)}`)
      || (favorite.url && dabeiAdressen.has(`${raum}|${watchpartySerienSchluessel(favorite.url)}`))) {
      continue;
    }
    favorite.watchpartyRoom = "";
    favorite.watchpartyFrom = "";
    favorite.watchpartyAt = "";
    // Der Archivmerker gehoert der Runde und geht mit ihr. Bliebe er stehen,
    // waere der Eintrag ab jetzt privat und trotzdem aus "Weiterschauen"
    // ausgeblendet - ein Zustand, den niemand mehr aufloesen koennte.
    favorite.watchpartyArchived = false;
    geloest.push(`${favorite.title} (${raum})`);
  }
  if (!geloest.length) return;

  saveFavorites();
  sendActiveState();
  console.log(`[ELFIX WATCHPARTY] Bindung geloest, nicht mehr dabei: ${geloest.join(", ")}`);
}

// Jeder Raum fuehrt seinen eigenen Weiterschauen-Eintrag. Wer denselben Anime
// in zwei Raeumen mitschaut, hat ihn zweimal in der Liste - jeweils mit dem
// Stand dieser Runde. Der Eintrag ohne Raum ist der eigene, private.
/**
 * Der eigene Eintrag zu einem Titel des Raums.
 *
 * <p>Zwei Stufen, und die zweite ist die wichtige. Die erste sucht ueber den
 * Titelschluessel des Relays - das ist der Schluessel, unter dem der Raum den
 * Titel fuehrt, und solange beide Seiten denselben Titel schreiben, trifft sie.
 *
 * <p>Titel werden aber abgeschrieben. `titelSchluessel` faltet ä, ö, ü und ß
 * und streicht jeden anderen Akzent ersatzlos; "Pokémon" und "Pokemon" ergeben
 * damit zwei Schluessel fuer ein Werk. Genau daran sind am 31.08.2026 drei
 * private Eintraege desselben Titels entstanden (siehe geraete-stand.js), und
 * genau dieselbe Luecke stand hier: fand die Suche nichts, legten alle drei
 * Aufrufer einen <em>zweiten</em> Raum-Eintrag an. In "Gemeinsam
 * weiterschauen" stand der Titel dann doppelt - einmal auf der Folge der
 * Runde, einmal auf der, bei der der andere Eintrag stehengeblieben war.
 *
 * <p>Die zweite Stufe fragt deshalb ueber die Adresse, mit der geteilten Regel
 * aus fortschritt.js: Raum und Serienkennung. Die Adresse gibt es nur einmal.
 */
function lokalerWatchpartyEintrag(key, room, adresse = "") {
  const raum = String(room || "");
  const ueberTitel = favorites.find((favorite) => (
    watchpartyKey(favorite) === key && String(favorite.watchpartyRoom || "") === raum
  ));
  if (ueberTitel) return ueberTitel;
  if (!adresse) return null;
  return raum
    ? fortschritt.watchpartyEintragFinden(favorites, raum, adresse)
    : fortschritt.privaterEintragFinden(favorites, adresse);
}

// Denselben Titel kann es in mehreren Raeumen geben. Ist keiner genannt, zaehlt
// der, in dem dieses Geraet mitschaut - dort steht auch der Fortschritt.
function watchpartyEintrag(key, room) {
  const schluessel = String(key || "");
  const code = String(room || "").trim();
  const treffer = watchpartyShared.filter((eintrag) => eintrag.key === schluessel);
  if (code) return treffer.find((eintrag) => eintrag.room === code) || null;
  return treffer.find((eintrag) => eintrag.joined) || treffer[0] || null;
}

// Womit die Oberflaeche die Raeume benennen kann: Code, Verbindung, Anzahl.
function watchpartyRaumUebersicht() {
  return (watchparty.status().rooms || []).map((raum) => ({
    room: raum.room,
    connected: Boolean(raum.connected),
    error: raum.error || "",
    peers: (raum.peers || []).length,
    // Gezaehlt werden die aktiven Titel. Ein archivierter liegt im Raum und
    // wartet auf Nachschub - "Bangus (3 Titel)" darf davon nicht zwei meinen,
    // die niemand mehr sieht.
    items: watchpartyShared.filter((eintrag) => eintrag.room === raum.room && !eintrag.archived).length
  }));
}

// Die Uebersicht nur, wenn sie sich geaendert hat. Sie stand bis 2.1.4 bei
// jeder Sendung im Protokoll - ueber 4300-mal in zwei Tagen, fast immer
// gleich, mehr als die Haelfte der 3,3 MB. Das rollende Protokoll reichte
// damit kaum zwei Tage zurueck.
let watchpartyUebersichtZuletzt = "";
function sendWatchpartyItems() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const items = watchpartyItems();
  if (items.length) {
    const uebersicht = items
      .map((item) => `${item.title} [${(item.members || []).length} dabei${item.joined ? ", ich auch" : ""}]`)
      .join(" | ");
    const zeile = `[ELFIX WATCHPARTY] ${items.length} Titel im Raum: ${uebersicht}`;
    if (zeile !== watchpartyUebersichtZuletzt) console.log(zeile);
    watchpartyUebersichtZuletzt = zeile;
  }
  mainWindow.webContents.send("watchparty:items", items);
}

// Oeffnet wie eine Karte aus "Weiterschauen": Vorhang, Autostart, Vollbild -
// zusaetzlich wird an die Stelle gesprungen, an der das andere Geraet steht.
async function openWatchpartyItem(key, room) {
  const eintrag = watchpartyEintrag(key, room);
  if (!eintrag) return activeState();
  const provider = providerForWatchpartyUrl(eintrag.url, eintrag.providerName);
  if (!provider) return activeState();

  const url = eintrag.progress?.url || eintrag.url;
  merkeWatchpartySprung(provider.id, eintrag.progress);

  // Aus diesem Raum geoeffnet: ab jetzt laeuft der Fortschritt in den Eintrag
  // dieses Raums. Gibt es ihn noch nicht, entsteht er hier - der eigene und
  // die anderen Runden bleiben davon unberuehrt. Ohne Beitritt gibt es keinen
  // gemeinsamen Stand: dann bleibt es beim eigenen Eintrag.
  let favorite = eintrag.joined ? lokalerWatchpartyEintrag(key, eintrag.room, url) : null;
  if (!favorite && eintrag.joined) {
    favorite = createWatchpartyFavorite(key, eintrag, eintrag.progress || {}, provider);
    if (favorite) favorites.unshift(favorite);
  }
  if (!eintrag.joined) {
    favorite = lokalerWatchpartyEintrag(key, "", url);
  }
  if (eintrag.joined) setWatchpartyLive(key, true, eintrag.room);
  activeFavoriteId = favorite?.id || null;
  if (favorite) {
    moveFavoriteToFront(favorite);
    recordMediaActivity(provider, url, {}, { existing: favorite, label: "Geöffnet" });
    await repairFavoriteThumbnailIfNeeded(favorite, provider).catch(() => false);
  }

  await beginAutostart(provider.id, cleanTitle(eintrag.title || favorite?.title || ""));
  await navigateProvider(provider, url);
  scheduleProviderAutoplay(provider, activeView, { fullscreen: true });
  return activeState();
}

// --- Live zuschauen ----------------------------------------------------------
// Pause, Weiter und Springen gelten fuer alle Beigetretenen. Dafuer horcht ein
// kleines Skript im Player-Frame auf die Ereignisse des Videos und meldet sie
// ueber die Konsole zurueck - denselben Rueckkanal nutzt schon der
// "Naechste Folge"-Knopf.
// Die Leiste der Mitschauenden - aber im Player, nicht in der Kopfzeile.
//
// Sie muss in die Seite eingespritzt werden: die Anbieteransicht liegt ueber
// der Oberflaeche, ein Element der App waere dort nie zu sehen. Eingehaengt
// wird nur in dem Rahmen, der das Video fuehrt. Damit sitzt sie ueber dem Bild
// und geht im Vollbild mit - dort ist genau dieser Rahmen der Vollbild-Rahmen,
// waehrend ein Element des aeusseren Dokuments verschwinden wuerde.
//
// Sichtbar wird sie mit der Maus, wie die Bedienleiste des Players, und
// verschwindet nach kurzer Ruhe wieder.
function watchpartyLeisteScript() {
  return `(() => {
    if (window.__elfixWpLeisteBereit) return "schon-da";
    const medien = Array.from(document.querySelectorAll("video")).filter((m) => Number(m.duration) > 0);
    // Nur der Rahmen mit dem Video zeigt sie - sonst stuende sie doppelt da,
    // einmal in der Seite und einmal im Player.
    if (!medien.length) return "kein-video";
    window.__elfixWpLeisteBereit = true;

    const kasten = document.createElement("div");
    // Alles ueber die Eigenschaften setzen, nicht ueber ein Stylesheet: viele
    // Hoster verbieten eingebettete Stile per Content-Security-Policy.
    const s = kasten.style;
    s.position = "fixed";
    s.top = "10px";
    s.left = "50%";
    s.transform = "translateX(-50%)";
    s.zIndex = "2147483647";
    s.display = "flex";
    s.gap = "6px";
    s.padding = "5px 8px";
    s.borderRadius = "999px";
    s.background = "rgba(10, 14, 22, 0.82)";
    s.color = "#f7f8fb";
    s.font = "500 12px/1.35 system-ui, sans-serif";
    s.pointerEvents = "none";
    s.opacity = "0";
    s.transition = "opacity 180ms ease";
    s.maxWidth = "92vw";
    s.overflow = "hidden";
    kasten.setAttribute("aria-hidden", "true");
    document.documentElement.appendChild(kasten);

    let ruheTimer = 0;
    const zeigen = () => {
      if (!kasten.childElementCount) return;
      kasten.style.opacity = "1";
      clearTimeout(ruheTimer);
      ruheTimer = setTimeout(() => { kasten.style.opacity = "0"; }, 2600);
    };
    document.addEventListener("mousemove", zeigen, true);
    document.addEventListener("mousedown", zeigen, true);
    document.addEventListener("keydown", zeigen, true);

    // Im Vollbild werden alle Geschwister des Vollbild-Elements ausgeblendet.
    // Also zieht die Leiste dorthin um.
    const umhaengen = () => {
      const ziel = document.fullscreenElement || document.documentElement;
      if (kasten.parentNode !== ziel) ziel.appendChild(kasten);
      zeigen();
    };
    document.addEventListener("fullscreenchange", umhaengen, true);
    document.addEventListener("webkitfullscreenchange", umhaengen, true);

    // Von aussen befuellt: eine Marke je Geraet.
    window.__elfixWpLeiste = (leute) => {
      kasten.replaceChildren();
      for (const person of Array.isArray(leute) ? leute : []) {
        const marke = document.createElement("span");
        const ms = marke.style;
        ms.display = "inline-flex";
        ms.alignItems = "center";
        ms.gap = "5px";
        ms.padding = "2px 8px";
        ms.borderRadius = "999px";
        ms.whiteSpace = "nowrap";
        ms.background = person.me ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.08)";

        const zeichen = document.createElement("span");
        zeichen.textContent = person.paused ? "❚❚" : "▶";
        zeichen.style.fontSize = "9px";
        zeichen.style.color = person.paused ? "#f5b84b" : "#22c55e";

        const name = document.createElement("span");
        name.textContent = person.name || "Gerät";
        if (person.host) name.style.fontWeight = "700";

        marke.append(zeichen, name);
        if (person.host) {
          const host = document.createElement("span");
          host.textContent = "HOST";
          host.style.fontSize = "9px";
          host.style.opacity = "0.8";
          marke.append(host);
        }
        const uhr = document.createElement("span");
        uhr.textContent = person.zeit || "";
        uhr.style.opacity = "0.85";
        uhr.style.fontVariantNumeric = "tabular-nums";
        marke.append(uhr);
        kasten.append(marke);
      }
      if (!kasten.childElementCount) kasten.style.opacity = "0";
    };
    return "installiert";
  })()`;
}

// Der Horcher am Player steht in watchparty-sync.js - zusammen mit der uebrigen
// Sync-Strategie und dort gegen ein nachgebautes Video geprueft. Android setzt
// woertlich dasselbe Skript ein; eine zweite Fassung gibt es nicht mehr.
function watchpartyControlScript() {
  return watchpartySync.beobachterScript();
}

// Die Skripte, die im Player-Rahmen laufen, stehen in watchparty-sync.js -
// zusammen mit den Entscheidungen, die sie tragen, und dort gegen ein
// nachgebautes Video geprueft.
function watchpartyDriftScript(ereignis) {
  return watchpartySync.driftScript(ereignis);
}

function watchpartySyncZuruecksetzenScript() {
  return watchpartySync.zuruecksetzenScript();
}

function watchpartyApplyScript(action, ereignis, optionen) {
  return watchpartySync.applyScript(action, ereignis, optionen);
}

// Erster Teil des gemeinsamen Gleichziehens: anhalten und auf die Zielstelle
// springen. Erst wenn alle so weit sind, gibt der Server das Startsignal -
// sonst laufen die Geraete sofort wieder auseinander.
async function prepareWatchpartySync(eintrag, nachricht, istAktuell = () => true) {
  if (!istAktuell()) return;
  sendWatchpartyLive({
    active: true,
    live: true,
    key: eintrag.key,
    title: eintrag.title,
    syncing: true,
    from: nachricht.from,
    position: nachricht.position
  });

  // Steht die falsche Folge offen, erst dorthin wechseln.
  if (nachricht.url) {
    await followWatchpartyEpisode(eintrag, { ...nachricht, action: "navigate", vorbereiten: true });
    if (!istAktuell()) return;
  }

  let vorbereitet = false;
  const ladeFrist = Date.now() + (nachricht.reason === "episode-change" ? 60000 : 4500);
  const quellenAuftraege = [];
  const quellenVorbereitungStoppen = () => {
    for (const [providerId, auftrag] of quellenAuftraege) stopAutoplayRequest(providerId, auftrag);
  };
  // Ein Hoster-Frame oder seine Quelle entsteht bei manchen Anbietern erst
  // nach dem Play-/Overlay-Knopf. Derselbe Autostart-Sucher darf diese Wege
  // ausloesen, bleibt im Vorbereitungsmodus aber garantiert pausiert.
  for (const [providerId, view] of providerViews) {
    if (!isLiveView(view)
      || !istGleicheFolge(nachricht.url || eintrag.url, view.webContents.getURL())) continue;
    const provider = providers.find((item) => item.id === providerId);
    if (provider) {
      const auftrag = scheduleProviderAutoplay(provider, view, {
        fullscreen: false,
        expectUrl: nachricht.url || eintrag.url,
        durationMs: nachricht.reason === "episode-change" ? 60000 : 4500,
        preparePaused: true
      });
      if (auftrag) quellenAuftraege.push([providerId, auftrag]);
    }
  }
  do {
   for (const [, view] of providerViews) {
    if (!istAktuell()) { quellenVorbereitungStoppen(); return; }
    if (!isLiveView(view)) continue;
    if (!istGleicheFolge(nachricht.url || eintrag.url, view.webContents.getURL())) continue;
    // Anhalten, exakt auf die Stelle des Hosts, und erst zurueckmelden, wenn
    // der Sprung wirklich sitzt und genug gepuffert ist, auch beim Host.
    const ergebnisse = await executeJavaScriptInMediaFrames(
      view,
      watchpartyApplyScript("syncprepare", watchpartyEreignis(nachricht, false), {
        genau: true,
        warten: true,
        nichtSpringen: false
      })
    ).catch(() => []);
    if (!istAktuell()) { quellenVorbereitungStoppen(); return; }
    if (ergebnisse.some((ergebnis) => ergebnis === "bereit" || ergebnis?.value === "bereit" || ergebnis?.result === "bereit")) vorbereitet = true;
   }
   if (!vorbereitet && istAktuell() && Date.now() < ladeFrist) {
     await new Promise(resolve => setTimeout(resolve, 350));
   }
  } while (!vorbereitet && istAktuell() && Date.now() < ladeFrist);
  quellenVorbereitungStoppen();
  if (!istAktuell()) return;
  // Eine Bereitschaft bestaetigt einen vorbereiteten Player, keinen Empfang.
  if (vorbereitet) watchparty.bereitZumStart(eintrag.key, eintrag.room, nachricht.syncId);
  if (!vorbereitet) {
    sendWatchpartyLive({ active: true, live: true, key: eintrag.key, title: eintrag.title, syncing: false });
    // Und die Runde erfaehrt es.
    //
    // Ohne diese Absage warten alle anderen die volle Frist des Relays auf
    // eine Bereitmeldung, die nicht mehr kommt. An der echten Runde
    // gemessen waren das neunzig Sekunden, in denen niemand weiterkam -
    // das gemeldete "Warten auf alle". Der eigene Player sagt hier laengst
    // ab; dieser Weg tat es nicht.
    //
    // Absagen ist kein Aufgeben: die Runde startet ohne diesen einen, und
    // der Nachziehtakt holt ihn wenige Sekunden spaeter auf die neue Folge.
    watchparty.bereitZumStart(eintrag.key, eintrag.room, nachricht.syncId, false);
  }
}

// Wechselt der Host die Folge, ziehen die anderen nach - aber nur innerhalb
// derselben Serie. Wer bei einem anderen Titel steht, bleibt, wo er ist.
async function followWatchpartyEpisode(eintrag, nachricht) {
  const ziel = nachricht.url;
  if (!ziel || !watchpartyLiveAktiv(eintrag.key, eintrag.room)) return;
  if (watchpartySerienSchluessel(ziel) !== watchpartySerienSchluessel(eintrag.url)) return;

  for (const [providerId, view] of providerViews) {
    if (!isLiveView(view)) continue;
    const offen = view.webContents.getURL();
    // Nur Geraete mitnehmen, die bei derselben Serie stehen.
    if (watchpartySerienSchluessel(offen) !== watchpartySerienSchluessel(ziel)) continue;
    if (istGleicheFolge(offen, ziel)) continue;

    const provider = providers.find((item) => item.id === providerId);
    if (!provider) continue;
    // Vor dem Wechsel merken: die Navigation verlaesst das Vollbild und setzt
    // den Merker zurueck. Danach gelesen war er immer falsch - wer selbst
    // weiterschaltete, blieb im Vollbild, wer nur mitgezogen wurde, fiel
    // heraus.
    const warVollbild = isContentFullscreen;
    if (nachricht.vorbereiten) stopAutoplayRequest(provider.id);
    // Tempo, Merker und Sperren gehoeren zur alten Folge.
    executeJavaScriptInMediaFrames(view, watchpartySyncZuruecksetzenScript()).catch(() => []);
    merkeWatchpartySprung(provider.id, { position: nachricht.position });
    await ohneWatchpartyFolgenwechselEcho(provider, ziel, () => navigateProvider(provider, ziel));
    if (!nachricht.vorbereiten) scheduleProviderAutoplay(provider, view, { fullscreen: warVollbild });
    logMediaDiagnostic(provider, ziel, "watchparty", `${nachricht.from || "Host"}: Folge gewechselt`, {});
    sendWatchpartyLive({
      active: true,
      live: true,
      key: eintrag.key,
      title: eintrag.title,
      from: nachricht.from,
      action: "navigate"
    });
  }
}

// Wechselt dieses Geraet die Folge, erfahren es die anderen - sie ziehen nach,
// solange sie bei derselben Serie stehen und Live an ist.
function meldeWatchpartyFolgenwechsel(url) {
  if (!watchparty.aktiv) return;
  // Im Direktbetrieb ist die Anbieteransicht nur eine unsichtbare Werkbank.
  // Der eigene Player kann Folge 6 zeigen, waehrend die Werkbank fuer seine
  // Folgenliste auf die Staffelseite zurueckgeht. Diese Navigation ist kein
  // Folgenwechsel: meldeten wir sie trotzdem, stand im Relay anschliessend
  // `episodeId=s1e6`, aber als Adresse `/staffel-1`. Der naechste gemeinsame
  // Start wurde vom echten Player deshalb als falsche Folge abgewiesen.
  //
  // Eine wirkliche neue Folgenadresse bleibt erlaubt. Darueber meldet der
  // Direktspieler seinen Folgenwechsel, waehrend die Quelle aufgeloest wird.
  if (spielerLauf && episodeIdentity(spielerLauf.url) && !episodeIdentity(url)
    && watchpartySerienSchluessel(spielerLauf.url) === watchpartySerienSchluessel(url)) return;
  const key = watchpartySerieForUrl(url);
  const raum = watchpartyRaumForUrl(url);
  if (!key || !raum || !watchpartyLiveAktiv(key, raum)) return;
  // Neue Folge, neues Anhaengen: sonst wuerde der alte Merker den Abgleich
  // verhindern.
  watchpartyAngeklinkt.clear();
  watchparty.steuernMitAdresse(key, "navigate", 0, url, raum);
}

// Meldet die Navigation einer sichtbaren Anbieterseite, laesst aber die
// unsichtbare Werkbank in Ruhe, wenn der eigene Player den Wechsel bereits
// ausdruecklich gemeldet hat oder gerade einem empfangenen Wechsel folgt.
function meldeWatchpartyFolgenwechselAusNavigation(provider, url) {
  const stille = watchpartyFolgenwechselStumm.get(provider?.id);
  if (stille && [...stille.values()].some((ziel) => seiteGleich(ziel, url))) return;
  meldeWatchpartyFolgenwechsel(url);
}

async function ohneWatchpartyFolgenwechselEcho(provider, url, arbeit) {
  if (!provider?.id || typeof arbeit !== "function") return null;
  const token = Symbol("watchparty-folgenwechsel");
  let stille = watchpartyFolgenwechselStumm.get(provider.id);
  if (!stille) {
    stille = new Map();
    watchpartyFolgenwechselStumm.set(provider.id, stille);
  }
  // Die Werkbank laedt am lokalen Anbieter-Alias. Die empfangene Adresse
  // kann dagegen noch die Domain eines anderen PCs tragen.
  stille.set(token, watchpartyAdresseFuerProvider(provider, url));
  try {
    return await arbeit();
  } finally {
    if (watchpartyFolgenwechselStumm.get(provider.id) === stille) {
      stille.delete(token);
      if (!stille.size) watchpartyFolgenwechselStumm.delete(provider.id);
    }
  }
}

// Live laesst sich je Runde abschalten, ohne die Watchparty zu verlassen: die
// Mitgliedschaft (und damit der geteilte Fortschritt) bleibt bestehen. Der
// Merker haengt am Raum, damit man in einer Runde live sein kann und in der
// anderen nicht - auch beim selben Anime.
function liveMerker(key, room) {
  return `${String(room || "")}|${String(key || "")}`;
}

function watchpartyLiveAktiv(key, room) {
  return Boolean(key) && !watchpartyLiveAus.has(liveMerker(key, room));
}

function setWatchpartyLive(key, an, room) {
  if (!key) return;
  if (an) watchpartyLiveAus.delete(liveMerker(key, room));
  else watchpartyLiveAus.add(liveMerker(key, room));
}

// Tritt man hier live bei, gehoert das Geschaute ab jetzt zu dieser Runde:
// der Eintrag dieses Raums wird der aktive. Gibt es ihn noch nicht, entsteht
// er - der eigene, private Stand bleibt davon unberuehrt.
function uebernehmeWatchpartyRaum(key, raum, vorlaeufigerEintrag = null) {
  const eintrag = vorlaeufigerEintrag || watchpartyEintrag(key, raum);
  if (!eintrag) return;
  let favorite = lokalerWatchpartyEintrag(key, raum, eintrag.progress?.url || eintrag.url);
  if (!favorite) {
    const provider = providerForWatchpartyUrl(eintrag.url, eintrag.providerName);
    if (!provider) return;
    favorite = createWatchpartyFavorite(key, eintrag, eintrag.progress || {}, provider);
    if (!favorite) return;
    // Die offene Folge zaehlt, nicht der Stand aus dem Raum: man schaut ja
    // gerade hier.
    const offen = activeView?.webContents?.getURL() || "";
    if (offen && istGleicheSerie(offen, favorite.url)) {
      favorite.url = offen;
      favorite.normalizedUrl = normalizeFavoriteUrl(offen);
      const identity = episodeIdentity(offen);
      favorite.season = identity?.season || favorite.season || 0;
      favorite.episode = identity?.episode || favorite.episode || 0;
    }
    favorites.unshift(favorite);
    saveFavorites();
  }
  activeFavoriteId = favorite.id;
  sendActiveState();
}

// Die Raumkennung ist titelbasiert, die Live-Zuordnung muss aber auch die
// Anbieter-Aliasse erkennen: S.to wird je PC ueber Domain oder konfigurierte
// IP geoeffnet. Fremde Hosts bleiben getrennt, selbst bei gleichem Serienpfad.
function watchpartySerienSchluessel(adresse) {
  try {
    const url = new URL(adresse);
    const host = url.hostname.toLowerCase();
    const sto = folgenadresse.istStoWirt(host) // samt frueherer ELFIX-Standard-IP
      || enabledProviders().some((provider) => {
        if (!String(provider.name || "").toLowerCase().includes("s.to")) return false;
        try { return new URL(provider.startUrl).hostname.toLowerCase() === host; }
        catch { return false; }
      });
    if (sto && /^\/serie\//i.test(url.pathname)) {
      url.hostname = "s.to";
      url.port = "";
      url.pathname = url.pathname.replace(/^\/serie\/stream\//i, "/serie/");
      return taste.urlSchluessel(url.href);
    }
  } catch { /* Ohne gueltige Anbieteradresse gilt der bisherige Vergleich. */ }
  return taste.urlSchluessel(adresse);
}

// Ein gespeicherter Raum darf weiter die alte S.to-Domain nennen. Laden wird
// lokal beim eingestellten Anbieter versucht, ohne die gemeinsame Identitaet
// oder die Adresse im Raum umzuschreiben.
function watchpartyAdresseFuerProvider(provider, adresse) {
  try {
    if (!String(provider?.name || "").toLowerCase().includes("s.to")
      || !watchpartySerienSchluessel(adresse).startsWith("s.to/serie/")) return adresse;
    const url = new URL(adresse);
    url.pathname = url.pathname.replace(/^\/serie\/stream\//i, "/serie/");
    return new URL(url.pathname + url.search + url.hash, provider.startUrl).href;
  } catch { return adresse; }
}

function istGleicheSerie(links, rechts) {
  return Boolean(links) && Boolean(rechts) && watchpartySerienSchluessel(links) === watchpartySerienSchluessel(rechts);
}

// Zurueck auf den eigenen Stand: der Eintrag ohne Raum wird der aktive. Gibt
// es ihn noch nicht, wird keiner erfunden - beim Weiterschauen entsteht er
// von selbst, und zwar ohne Raum, also privat.
function setzePrivatenKontext(key, adresse) {
  const privat = lokalerWatchpartyEintrag(key, "", adresse);
  if (privat) {
    activeFavoriteId = privat.id;
  } else {
    const passend = favorites.find((favorite) => (
      !favorite.watchpartyRoom && istGleicheSerie(favorite.url, adresse)
    ));
    activeFavoriteId = passend ? passend.id : null;
  }
  sendActiveState();
}

// In welcher Runde laeuft das gerade Geoeffnete? Der aktive Eintrag sagt es -
// er wurde beim Oeffnen aus der Watchparty gesetzt. Ohne Raum ist es der
// eigene, private Stand.
function aktiverWatchpartyRaum() {
  const favorite = activeFavoriteId ? favorites.find((item) => item.id === activeFavoriteId) : null;
  return String(favorite?.watchpartyRoom || "");
}

// Alle Runden, in denen diese Seite mitlaeuft - fuer die Auswahl bei
// "Live beitreten", wenn derselbe Anime in mehreren Raeumen steht.
function watchpartyRaeumeForUrl(url) {
  return watchpartyShared
    .filter((eintrag) => eintrag.joined && watchpartySerienSchluessel(eintrag.url) === watchpartySerienSchluessel(url))
    .map((eintrag) => ({ room: eintrag.room || "", key: eintrag.key, title: eintrag.title || "" }));
}

// Die Runde, die fuer die offene Seite gilt - und zwar nur die, die auch
// wirklich geoeffnet wurde. Ueber Suche oder Adresszeile hereingekommen zaehlt
// nichts automatisch als Watchparty: dort setzt jeder Einstieg den Eintrag
// zurueck, also gilt privat, bis man oben umschaltet oder live beitritt.
function watchpartyRaumForUrl(url) {
  const moeglich = watchpartyRaeumeForUrl(url);
  if (!moeglich.length) return "";
  const aktiv = aktiverWatchpartyRaum();
  return aktiv && moeglich.some((eintrag) => eintrag.room === aktiv) ? aktiv : "";
}

// Fuehrt die Watchparty gerade genau diese Folge? Dann ist ein Ruecksprung
// gewollt und der eigene Eintrag zieht sofort mit.
function watchpartyGibtFolgeVor(url) {
  return watchpartyShared.some((eintrag) => (
    eintrag.joined && istGleicheFolge(eintrag.progress?.url || eintrag.url, url)
  ));
}

// Gesteuert wird nur, wenn wirklich dieselbe Folge laeuft. taste.urlSchluessel
// wirft Staffel und Folge weg - damit galten Folge 2 und Folge 3 als dasselbe,
// und wer in Folge 2 war, wurde von Folge 3 mitpausiert.
function istGleicheFolge(links, rechts) {
  if (!links || !rechts) return false;
  if (watchpartySerienSchluessel(links) !== watchpartySerienSchluessel(rechts)) return false;

  // YouTube kennt weder Staffel noch Folge, und der Serienschluessel ist fuer
  // jedes Video derselbe: "www.youtube.com/watch" - die Kennung steckt in der
  // Abfrage, die dort wegfaellt. Ohne diese Zeile sahen deshalb alle
  // YouTube-Videos wie dasselbe aus, und das hatte zwei Folgen. Ein
  // Videowechsel wurde als "steht ja schon dort" verworfen, statt die Runde
  // mitzunehmen. Und eine Pause an einem Video wurde bei jemandem angewendet,
  // der gerade ein voellig anderes schaute.
  //
  // Was ein YouTube-Video ausmacht, ist seine Kennung - danach wird hier
  // verglichen.
  const linksVideo = youtube.videoKennung(links);
  const rechtsVideo = youtube.videoKennung(rechts);
  if (linksVideo || rechtsVideo) {
    return Boolean(linksVideo && rechtsVideo && linksVideo.id === rechtsVideo.id);
  }

  const hier = episodeIdentity(links);
  const dort = episodeIdentity(rechts);
  // Filme und Seiten ohne Folgenangabe: die Serien-Adresse genuegt.
  if (!hier && !dort) return true;
  if (!hier || !dort) return false;
  return hier.season === dort.season && hier.episode === dort.episode;
}

// Die Serie, zu der die offene Seite gehoert - unabhaengig von der Folge.
// Danach richtet sich, ob ein Folgenwechsel uebernommen wird.
function watchpartySerieForUrl(url) {
  // Laeuft fuer diese Adresse der YouTube-Modus, gehoert sie ihm allein. Sonst
  // koennte dasselbe Video in beiden Systemen haengen: die eine Seite meldete
  // Pause als Folgen-Steuerung, die andere als Raumereignis, und beide zoegen
  // aneinander. Diese eine Zeile ist die Trennung - sie sitzt an der Stelle,
  // ueber die jede Live-Entscheidung der Serien-Watchparty geht.
  if (youtubeModusGiltFuer(url)) return "";
  const treffer = watchpartyShared.find((eintrag) => (
    eintrag.joined && watchpartySerienSchluessel(eintrag.url) === watchpartySerienSchluessel(url)
  ));
  return treffer?.key || "";
}

// Live gilt fuer die Serie, nicht fuer eine bestimmte Folge: wer Mitglied ist,
// Live anhat und irgendeine Folge dieser Serie offen hat, ist live - auch bei
// pausiertem Player. Frueher haing das an der Folge des Raum-Eintrags, weshalb
// "Live aus" stand, sobald man weiter war als der gespeicherte Stand.
function watchpartyLiveKeyForUrl(url) {
  const key = watchpartySerieForUrl(url);
  const raum = watchpartyRaumForUrl(url);
  // Ohne eindeutige Runde gibt es nichts zu steuern - erst muss klar sein,
  // welcher Watchparty man hier folgt.
  if (!raum) return "";
  return key && watchpartyLiveAktiv(key, raum) ? key : "";
}

// Der Chat sitzt am Player. Wenn die ganze Ansicht auf einen Hoster gewechselt
// ist, traegt die Browser-Adresse keine Serienkennung mehr - der aktive
// Watchparty-Eintrag weiss aber noch, in welchem Raum gerade geschaut wird.
function aktiverWatchpartyChatKeyFuerHoster(url) {
  if (!isKnownVideoHosterUrl(url)) return "";
  const favorite = activeFavoriteId ? favorites.find((item) => item.id === activeFavoriteId) : null;
  const raum = String(favorite?.watchpartyRoom || "");
  const key = favorite ? watchpartyKey(favorite) : "";
  const eintrag = key && raum ? watchpartyEintrag(key, raum) : null;
  return eintrag?.joined && watchpartyLiveAktiv(key, raum) ? key : "";
}

function watchpartyChatLiveKeyForUrl(url) {
  return watchpartyLiveKeyForUrl(url) || aktiverWatchpartyChatKeyFuerHoster(url);
}

// Eine einzige Stelle, die den Live-Zustand meldet. Sie wird bei jedem Anlass
// aufgerufen - Takt, Umschalten, Seitenwechsel, Raumaenderung, Verbindung -,
// damit die Anzeige nie hinterherhinkt.
function pushWatchpartyLiveState(url = "") {
  spoilerAbschluesseMelden();
  // PiP, Vollbild und der normale eigene Player sind nur Darstellungen
  // desselben Laufs. Im Miniplayer liegt die Startseite vorn und activeView ist
  // absichtlich leer; die Anwesenheit gehoert dann weiterhin zum Player.
  const spielerOffen = Boolean(spielerLauf && isLiveView(spielerView));
  const adresse = spielerOffen ? spielerLauf.url : (url || activeView?.webContents?.getURL() || "");
  const serieKey = watchparty.aktiv ? watchpartySerieForUrl(adresse) : "";
  const key = watchparty.aktiv ? watchpartyLiveKeyForUrl(adresse) : "";
  // Welche Runden kommen fuer diese Seite in Frage, und welche gilt gerade?
  const moeglich = watchparty.aktiv ? watchpartyRaeumeForUrl(adresse) : [];
  const raum = watchparty.aktiv ? watchpartyRaumForUrl(adresse) : "";
  const eintrag = watchpartyEintrag(serieKey || key, raum);
  // Die Knoepfe gehoeren zur offenen Anbieterseite. Liegt eine eigene Ansicht
  // darueber - Startseite, Mediathek, Watchparty, Einstellungen -, ist keine
  // Seite offen und es gibt nichts zu steuern. Der Rueckgabewert bleibt davon
  // unberuehrt: die Live-Steuerung wird trotzdem eingehaengt.
  const seiteOffen = Boolean(activeView) && overlayReasons.size === 0;
  if (!spielerOffen && geraeteLiveAdresse && (!seiteOffen || adresse !== geraeteLiveAdresse)) {
    geraeteWiedergabeMelden("", "", null);
  }

  // Anwesend heisst: diese Folge ist hier wirklich zu sehen und laeuft live in
  // dieser Runde mit. Faellt eine der beiden Bedingungen weg, sofort abmelden.
  const anwesend = (seiteOffen || spielerOffen) && key && raum ? { key, raum } : null;
  if (watchpartyAnwesend && (!anwesend
    || watchpartyAnwesend.key !== anwesend.key
    || watchpartyAnwesend.raum !== anwesend.raum)) {
    watchparty.verlasseStand(watchpartyAnwesend.key, watchpartyAnwesend.raum);
  }
  watchpartyAnwesend = anwesend;

  // Ein Kontextwechsel laedt die Quelle nicht neu. Der bestehende Player muss
  // seine Rundenzuordnung trotzdem erfahren, sonst steuert er weiter privat
  // oder behaelt eine inzwischen verlassene lokale Startschranke.
  if (spielerOffen) {
    const kontext = anwesend ? `${raum}|${key}` : "";
    if (spielerLauf.rundenKontext !== undefined && spielerLauf.rundenKontext !== kontext) {
      spielerRundenUebernahme = null;
    }
    spielerLauf.rundenKontext = kontext;
    spielerView.webContents.send("spieler:steuern", { tun: "runde", auftragId: spielerLauf.id, kontext,
      aktiv: Boolean(anwesend), host: Boolean(eintrag?.hostId) && eintrag.hostId === eintrag.myId,
      tempo: eintrag?.tempo || 1 });
  }

  sendWatchpartyLive({
    // Sichtbar, sobald dieser Titel ueberhaupt in einer Runde laeuft - dann
    // gibt es etwas zu unterscheiden und die Anzeige sagt, was gerade gilt.
    active: seiteOffen && moeglich.length > 0,
    // Zaehlt das Geschaute gerade fuer eine Runde oder nur fuer dich?
    inParty: seiteOffen && Boolean(raum),
    live: seiteOffen && Boolean(key),
    connected: watchparty.verbunden,
    enabled: watchparty.aktiv,
    key: serieKey || key || moeglich[0]?.key || "",
    room: raum,
    // Steht derselbe Anime in mehreren Runden, muss beim Live-Beitreten
    // gefragt werden, welche gemeint ist.
    rooms: moeglich.map((item) => item.room),
    title: eintrag?.title || "",
    // Wer den Takt vorgibt, gehoert in die Anzeige - sonst weiss niemand, an
    // wem sich das Abgleichen orientiert.
    hostName: eintrag?.hostName || "",
    host: Boolean(eintrag?.hostId) && eintrag.hostId === eintrag.myId
  });
  return key;
}

// Die hoechste Bildstufe beim Hoster waehlen. Das Skript geht in alle Frames
// und findet nur dort einen Player, wo der Hoster wirklich sitzt - im Dokument
// von AniWorld gibt es keinen.
// Der Autoplay-Schalter. Anders als der Chat haengt er an keiner Runde: er
// steht in jeder Folge, auch wenn niemand mitschaut.
//
// In jeder Folge - und nur dort. istAbspielseite() kennt die Anbieteradressen -
// Folge, Film, YouTube-Video. Dazu kommt der Hoster selbst: normalerweise
// laeuft er im Rahmen der Anbieterseite, nach dem Vorbereitungsfenster von S.to
// aber in der ganzen Ansicht. Dann steht in der Adresse keine Folge, und das
// Video laeuft trotzdem.
function autoplaySchalterSeite(url) {
  return istAbspielseite(url) || isKnownVideoHosterUrl(url);
}

async function installAutoplaySchalter(view) {
  if (!isLiveView(view)) return;
  // Nur dort, wo etwas laeuft. Auf der Startseite, in der Suche oder in einer
  // Uebersicht gibt es keine naechste Folge - der Schalter waere dort nur ein
  // Kasten, der ueber der Seite klebt.
  if (!autoplaySchalterSeite(view.webContents.getURL())) {
    // Und zwar auch dann, wenn er schon dasteht: YouTube wechselt die Seite,
    // ohne das Dokument neu zu laden. Wer vom Video zurueck auf die Startseite
    // geht, behielte ihn sonst.
    await executeJavaScriptInMediaFrames(view, autoplaySchalterEntfernenScript()).catch(() => []);
    return;
  }
  const an = settings.playback?.autoplayNextEpisode !== false;
  await executeJavaScriptInMediaFrames(view, autoplaySchalterScript(an)).catch(() => []);
}

// --- Handy als Fernbedienung -------------------------------------------------
//
// Der Rechner meldet sich beim Relay mit seinem Kopplungscode als steuerbar,
// das Handy oeffnet dort eine Seite und tippt denselben Code ein. Auf dem
// Telefon ist nichts zu installieren.
//
// Was hier steht, ist die Uebersetzung: aus einem Knopfdruck wird eine
// Handlung. Welche Knoepfe es gibt, entscheidet diese Liste - das Relay laesst
// nur feste Woerter durch, und was hier nicht steht, tut nichts.
const fernbedienung = new Fernbedienung({
  onBefehl: (befehl) => { fernBefehl(befehl).catch(() => {}); },
  onWach: () => { fernStandMelden().catch(() => {}); },
  // "Was kann ich schauen?" - die Weiterschauen-Liste dieses Rechners.
  onListe: () => { fernbedienung.listeMelden(fernListe()); },
  // Und einen davon oeffnen.
  onOeffnen: (key) => { fernOeffnen(key).catch(() => {}); },
  onStatus: (status) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send("fern:state", status);
  }
});

function fernSettings() {
  return settings.fern || {};
}

function syncFern() {
  const konfiguration = fernSettings();
  fernbedienung.konfigurieren({
    enabled: konfiguration.enabled === true,
    // Dasselbe Relay wie die Watchparty und der Geraeteabgleich.
    serverUrl: settings.watchparty?.serverUrl || "",
    code: konfiguration.code || "",
    geraetId: settings.watchparty?.deviceId || ""
  });
}

// Ein Knopfdruck. Er wirkt immer auf das, was gerade vorn liegt - eine
// Fernbedienung steuert, was zu sehen ist, und nicht eine Seite, die man
// vorhin einmal offen hatte.
async function fernBefehl(befehl) {
  if (spielerLauf) {
    if (befehl === "naechste") {
      await spielerNaechsteAnfordern(spielerLauf.id);
      return;
    }
    if (befehl === "naechste" || befehl === "vorherige") {
      const lauf = spielerLauf;
      const anbieter = spielerAnbieter();
      if (!anbieter) return;
      const stand = await folgenlisteLesen(anbieter, lauf.url);
      if (spielerLauf !== lauf) return;
      const kennung = episodeIdentity(lauf.url);
      const liste = direktfolgen.geordnet(stand?.folgen).filter(direktfolgen.spielbar);
      const index = liste.findIndex((folge) => direktfolgen.istLaufende(folge, kennung));
      if (befehl === "naechste" && !lauf.naechste) await spielerNaechsteNachtragen(anbieter, lauf.url);
      if (spielerLauf !== lauf) return;
      const ziel = befehl === "naechste" ? lauf.naechste?.url : (index > 0 ? liste[index - 1].url : "");
      if (ziel) spielerBefehl({ tun: "fern", befehl: "folge", url: ziel });
      return;
    }
    spielerBefehl({ tun: "fern", befehl, vor: FERN_VOR_S, zurueck: FERN_ZURUECK_S });
    return;
  }
  const provider = activeProvider();
  if (!isLiveView(activeView)) return;

  if (befehl === "vollbild") {
    await vollbildUmschalten();
    await fernStandMelden();
    return;
  }

  if (befehl === "stumm") {
    activeView.webContents.setAudioMuted(!activeView.webContents.isAudioMuted());
    await fernStandMelden();
    return;
  }

  if (befehl === "naechste") {
    if (!provider || !episodeIdentity(activeView.webContents.getURL())) return;
    // Derselbe Weg wie das Tastenkuerzel und der Knopf im Bild: die Adresse
    // wird aus denselben Regeln gerechnet, nicht geraten.
    await naechsteFolgePerTaste(provider, activeView);
    return;
  }

  if (befehl === "vorherige") {
    await vorherigeFolge(provider, activeView);
    return;
  }

  await executeJavaScriptInMediaFrames(activeView, fernMediaScript(befehl)).catch(() => []);
  // Sofort melden statt auf den naechsten Takt zu warten: fuenf Sekunden
  // Verzoegerung fuehlen sich an, als waere der Druck nicht angekommen.
  await fernStandMelden();
}

// Vollbild heisst: das Bild wird gross, nicht das Fenster.
//
// Das Fenster gross zu machen war das, was hier bisher passierte, und es ist
// nicht dasselbe: die Anbieterseite fuellt dann den Bildschirm, das Video sitzt
// aber weiter in seinem Kasten mittendrin, mit Kopfzeile und Empfehlungen
// ringsum. Gemeint ist der Knopf des Players.
//
// Deshalb wird zuerst der Player gefragt. Gelingt es, meldet die Seite
// "enter-html-full-screen", und der vorhandene Weg zieht Bildflaeche und
// Ausstieg nach - genau wie bei einem Klick auf den Knopf im Player.
//
// Nur wenn dort nichts zu holen ist - kein Video, oder der Rahmen laesst
// Vollbild nicht zu -, bleibt es beim Fenster. Das ist immer noch besser als
// eine Taste, die nichts tut.
async function vollbildUmschalten() {
  if (!isLiveView(activeView)) return false;
  const ergebnisse = await executeJavaScriptInMediaFrames(activeView, vollbildScript()).catch(() => []);
  const gelungen = (ergebnisse || []).some((eintrag) => {
    const wert = String(eintrag?.value ?? eintrag ?? "");
    return wert === "an" || wert === "aus";
  });
  if (gelungen) return true;
  if (isContentFullscreen) leaveContentFullscreen();
  else enterContentFullscreen();
  return true;
}

// requestFullscreen() verlangt eine Nutzergeste. Die bringt
// executeJavaScriptInMediaFrames mit - dafuer steht das Flag dort.
function vollbildScript() {
  return `(() => {
    if (document.fullscreenElement) {
      try {
        document.exitFullscreen();
        return "aus";
      } catch (_) {
        return "fehlgeschlagen";
      }
    }
    const medien = Array.from(document.querySelectorAll("video"))
      .filter((media) => Number(media.duration) > 0 || Number(media.readyState) > 0);
    // Das groesste sichtbare Video - auf Anbieterseiten liegen oft Vorschauen
    // in Briefmarkengroesse daneben.
    const media = medien.sort((links, rechts) => (
      (rechts.clientWidth * rechts.clientHeight) - (links.clientWidth * links.clientHeight)
    ))[0];
    if (!media) return "kein-video";
    // Lieber der Kasten des Players als das nackte Video: dort sitzt seine
    // Steuerung, und die soll im Vollbild mitkommen.
    const ziel = (media.closest && media.closest(".jwplayer, .video-js, .plyr, [data-player], .player")) || media;
    const anfordern = ziel.requestFullscreen || ziel.webkitRequestFullscreen || ziel.mozRequestFullScreen;
    if (typeof anfordern !== "function") return "nicht-moeglich";
    try {
      const versprechen = anfordern.call(ziel);
      if (versprechen && typeof versprechen.catch === "function") versprechen.catch(() => {});
      return "an";
    } catch (_) {
      return "fehlgeschlagen";
    }
  })()`;
}

// Was am Video zu tun ist. Ein Skript, weil das Video im Rahmen des Hosters
// liegt und nicht im Dokument des Anbieters.
// `sekunden` (optional): eine eigene Weite fuer vor/zurueck - die Sprachsteuerung
// kennt "zwei Minuten zurueck", die Fernbedienung nur ihre festen Schritte.
function fernMediaScript(befehl, sekunden) {
  const vorS = Number.isFinite(sekunden) && sekunden > 0 ? Math.round(sekunden) : FERN_VOR_S;
  const zurueckS = Number.isFinite(sekunden) && sekunden > 0 ? Math.round(sekunden) : FERN_ZURUECK_S;
  return `(() => {
    const befehl = ${JSON.stringify(String(befehl))};
    const medien = Array.from(document.querySelectorAll("video, audio"))
      .filter((media) => Number(media.duration) > 0 && media.readyState > 0);
    const media = medien.sort((links, rechts) => rechts.duration - links.duration)[0];
    if (!media) return "kein-video";
    try {
      if (befehl === "pause") media.pause();
      else if (befehl === "abspielen") { const p = media.play(); if (p && p.catch) p.catch(() => {}); }
      else if (befehl === "umschalten") {
        if (media.paused) { const p = media.play(); if (p && p.catch) p.catch(() => {}); }
        else media.pause();
      } else if (befehl === "lauter" || befehl === "leiser") {
        const schritt = befehl === "lauter" ? 0.1 : -0.1;
        media.volume = Math.max(0, Math.min(1, Number(media.volume) + schritt));
        // Wer lauter drueckt, will hoeren - eine stumme Wiedergabe lauter zu
        // stellen waere folgenlos.
        if (befehl === "lauter") media.muted = false;
      } else if (befehl === "vor" || befehl === "zurueck") {
        const weite = befehl === "vor" ? ${vorS} : -${zurueckS};
        // Nicht ueber das Ende hinaus: dort beendet der Player die Folge, und
        // aus einem Vorspulen wuerde ein Folgenwechsel.
        const ziel = Math.max(0, Math.min(media.duration - 5, media.currentTime + weite));
        media.currentTime = ziel;
      } else {
        return "unbekannt";
      }
      return "getan";
    } catch (_) {
      return "fehlgeschlagen";
    }
  })()`;
}

// Die Weiterschauen-Liste fuers Handy.
//
// Bis 1.34.0 ging aus ELFIX nur heraus, was gerade laeuft - die Fernbedienung
// sollte druecken koennen und nicht mitlesen. Das ist jetzt anders: wer nichts
// offen hat, soll vom Sofa aus auswaehlen koennen, und dafuer muss die Liste
// hinaus. Wer den Kopplungscode hat, sieht damit, was in "Weiterschauen" steht -
// Titel und Folge, nicht mehr. Verlauf, Mediathek und Adressen bleiben hier.
function fernListe() {
  const eintraege = [];
  for (const favorite of favorites) {
    if (String(favorite?.watchpartyRoom || "")) continue;
    if (!hasContinueProgressRecord(favorite)) continue;
    const identity = episodeIdentity(favorite.url);
    const dauer = sanitizePositiveNumber(favorite.duration);
    const stelle = sanitizePositiveNumber(favorite.currentTime || favorite.position);
    eintraege.push({
      // Die Kennung des Eintrags, nicht die Adresse: das Handy soll keine
      // Adressen bekommen und auch keine schicken koennen.
      key: String(favorite.id || ""),
      titel: cleanBaseMediaTitle(favorite.title || "", favorite.url) || favorite.title || "",
      folge: identity
        ? (identity.season > 0 ? `S${identity.season} · F${identity.episode}` : `Folge ${identity.episode}`)
        : "",
      anteil: dauer > 0 && stelle > 0 ? Math.round((stelle / dauer) * 100) : sanitizeProgress(favorite.progress)
    });
    if (eintraege.length >= 40) break;
  }
  return eintraege;
}

// Einen Eintrag aus der Liste oeffnen - und gleich losspielen. Wer vom Sofa aus
// waehlt, will nicht danach noch aufstehen und auf Play druecken.
async function fernOeffnen(key) {
  const favorite = favorites.find((eintrag) => eintrag.id === String(key || ""));
  if (!favorite) return;
  console.log(`[ELFIX FERN] ${favorite.title} vom Handy geoeffnet`);
  await favoritOeffnen(favorite.id, { autoplay: true, fullscreen: false });
  await fernStandMelden();
}

// Eine Folge zurueck. Die naechste rechnet ELFIX aus den Regeln der Serie; hier
// genuegt die Folge davor in derselben Staffel - was davor liegt, ist immer
// schon dagewesen.
async function vorherigeFolge(provider, view) {
  if (!provider || !isLiveView(view)) return;
  const url = view.webContents.getURL();
  const identity = episodeIdentity(url);
  if (!identity || identity.episode <= 1) {
    sendToast("Das ist schon die erste Folge");
    return;
  }
  const ziel = replaceEpisodeUrl(url, identity.season, identity.episode - 1);
  if (!ziel || ziel === url) return;
  await beginAutostart(provider.id, naechsteFolgeLabel(provider, ziel), { snapshot: false });
  await navigateProvider(provider, ziel);
  scheduleProviderAutoplay(provider, activeView, { fullscreen: false, expectUrl: ziel, durationMs: 45000 });
}

// Was gerade laeuft, in einer Zeile. Sie geht nur hinaus, wenn sie sich
// geaendert hat - darum kuemmert sich das Modul.
async function fernStandMelden() {
  if (!fernbedienung.aktiv || !fernbedienung.verbunden) return;

  /*
   * Laeuft der eigene Player, steht dort das Bild - und nicht in der
   * Anbieteransicht.
   *
   * Bis hierher las diese Funktion ausschliesslich `activeView` und schoss
   * dafuer ein Skript in die Anbieterseite. Seit der Direktwiedergabe liegt
   * dort nichts mehr: die Fernbedienung zeigte einen leeren Stand, waehrend
   * auf dem Schirm eine Folge lief. Der Player meldet seinen Takt ohnehin
   * (siehe `spieler:takt`) - der wird hier nur weitergereicht.
   */
  if (spielerLauf) {
    const anbieter = spielerAnbieter();
    const eintragImPlayer = favoritZuAdresse(anbieter, spielerLauf.url);
    const kennung = episodeIdentity(spielerLauf.url);
    // Der Takt ist genauer, kommt aber nur in einer Runde; sonst gilt der
    // regulaere Stand. Was juenger ist, gewinnt.
    const kandidaten = [spielerTakt, spielerLetzterStand]
      .filter((wert) => wert && wert.at > 0)
      .sort((links, rechts) => rechts.at - links.at);
    const stand = kandidaten[0] || null;
    fernbedienung.standMelden({
      titel: cleanBaseMediaTitle(eintragImPlayer?.title || "", spielerLauf.url)
        || eintragImPlayer?.title || anbieter?.name || "",
      folge: kennung
        ? (kennung.season > 0 ? `Staffel ${kennung.season} · Folge ${kennung.episode}` : `Folge ${kennung.episode}`)
        : "",
      laeuft: Boolean(stand && stand.laeuft),
      stumm: Boolean(spielerLetzterStand?.stumm),
      position: stand ? stand.stelle : 0,
      dauer: sanitizePositiveNumber(stand?.dauer)
        || sanitizePositiveNumber(spielerLetzterStand?.dauer)
        || sanitizePositiveNumber(eintragImPlayer?.duration)
    });
    return;
  }

  if (!isLiveView(activeView)) {
    fernbedienung.standMelden({ titel: "", folge: "", laeuft: false, position: 0, dauer: 0 });
    return;
  }
  const url = activeView.webContents.getURL();
  const provider = activeProvider();
  const identity = episodeIdentity(url);
  const eintrag = favoritZuAdresse(provider, url);
  const progress = await readBestMediaProgress(activeView, fernStandScript()).catch(() => null);
  fernbedienung.standMelden({
    titel: cleanBaseMediaTitle(eintrag?.title || "", url) || eintrag?.title || provider?.name || "",
    folge: identity
      ? (identity.season > 0 ? `Staffel ${identity.season} · Folge ${identity.episode}` : `Folge ${identity.episode}`)
      : "",
    laeuft: Boolean(progress && !progress.paused),
    position: progress?.currentTime || 0,
    dauer: progress?.duration || 0,
    stumm: activeView.webContents.isAudioMuted()
  });
}

function fernStandScript() {
  return `(() => {
    const medien = Array.from(document.querySelectorAll("video, audio"))
      .filter((media) => Number(media.duration) > 0);
    const media = medien.sort((links, rechts) => rechts.duration - links.duration)[0];
    if (!media) return null;
    return {
      currentTime: Number(media.currentTime) || 0,
      duration: Number(media.duration) || 0,
      paused: Boolean(media.paused)
    };
  })()`;
}

// --- Fassung merken ----------------------------------------------------------
//
// Die Regeln stehen in fassung.js, hier steht nur, wann gelesen, geschrieben
// und geklickt wird.
let fassungSpeicher = null;
let fassungSchmutzig = false;
// Solange hier ein Zeitpunkt steht, wartet der Autostart. Grund: die
// Anbieterseite zeigt nur die Hoster der gewaehlten Fassung - wer davor auf
// einen Hoster klickt, startet die falsche und merkt es erst am Ton.
const fassungWartet = new Map();
// Damit die Ansage einmal je Folge kommt und nicht bei jedem Lauf des Skripts.
const fassungGemeldet = new Map();
const FASSUNG_WARTE_MS = 4000;

function loadFassungen() {
  if (fassungSpeicher) return fassungSpeicher;
  try {
    const roh = nutzerdatenLesen(FASSUNGEN_FILE, "fassungen", null);
    fassungSpeicher = roh && typeof roh.eintraege === "object" && roh.eintraege ? roh.eintraege : {};
  } catch {
    fassungSpeicher = {};
  }
  return fassungSpeicher;
}

function saveFassungen() {
  if (!fassungSchmutzig) return;
  ensureDataDir();
  try {
    nutzerdatenSchreiben(FASSUNGEN_FILE, JSON.stringify({ version: 1, eintraege: loadFassungen() }, null, 2));
    fassungSchmutzig = false;
  } catch (fehler) {
    console.log("[ELFIX FASSUNG] nicht gespeichert: " + (fehler?.message || fehler));
  }
}

// Unter welchem Schluessel die Fassung dieser Seite liegt: der Titel, ohne
// Staffel. Anders als beim Intro - das kann sich ab Staffel 2 aendern, die
// Sprache, in der man eine Serie schaut, tut das nicht.
function fassungSchluesselFuer(provider, url) {
  const identity = episodeIdentity(url);
  if (!identity) return "";
  const eintrag = favorites.find((favorite) => favorite.providerId === provider?.id
    && episodeIdentity(favorite.url)?.key === identity.key);
  return taste.titelSchluessel(eintrag?.title || cleanBaseMediaTitle("", url));
}

// Eine Meldung aus der Seite. "stand" ist die Vorgabe des Anbieters und zaehlt
// nur, solange nichts bekannt ist; "wahl" ist ein Klick und gilt immer.
function fassungMelden(provider, url, art, neueFassung) {
  if (settings.playback?.rememberLanguage === false) return;
  const schluessel = fassungSchluesselFuer(provider, url);
  if (!schluessel) return;
  const vorher = fassung.lesen(loadFassungen(), schluessel);
  const nachher = fassung.merken(loadFassungen(), schluessel, neueFassung, { nurWennNeu: art === "stand" });
  if (nachher === fassungSpeicher) return;
  fassungSpeicher = nachher;
  fassungSchmutzig = true;
  saveFassungen();

  const jetzt = fassung.lesen(fassungSpeicher, schluessel);
  console.log(`[ELFIX FASSUNG] ${schluessel}: ${jetzt?.name || jetzt?.roh || "?"} gemerkt (${art})`);
  // Beim ersten Mal ist nichts geschehen, was eine Ansage rechtfertigt - die
  // Folge laeuft ja genau so, wie sie dasteht. Erst ein Wechsel ist eine
  // Entscheidung, von der man wissen will, dass sie gemerkt wurde.
  if (art === "wahl" && vorher && !fassung.gleich(vorher, jetzt) && jetzt?.name) {
    sendToast(`${jetzt.name} gemerkt — ab der nächsten Folge steht sie vorgewählt`);
  }
}

// Die gemerkte Fassung anklicken, bevor der Autostart nach einem Hoster sucht.
async function installFassung(provider, view, url, optionen = {}) {
  if (!isLiveView(view)) return "";
  if (settings.playback?.rememberLanguage === false) return "";
  const schluessel = fassungSchluesselFuer(provider, url);
  if (!schluessel) return "";
  const gewuenscht = fassung.lesen(loadFassungen(), schluessel);
  // Die Sperre muss stehen, bevor irgendetwas darauf wartet - und nur dann,
  // wenn ueberhaupt etwas umzustellen ist. Ohne gemerkte Fassung gibt es
  // nichts zu verzoegern.
  if (gewuenscht && !optionen.nachlauf) fassungWartet.set(provider.id, Date.now() + FASSUNG_WARTE_MS);

  const ergebnisse = await executeJavaScriptInMediaFrames(view, fassung.fassungScript(gewuenscht)).catch(() => []);
  const antwort = (Array.isArray(ergebnisse) ? ergebnisse : [])
    .map((eintrag) => String(eintrag?.value ?? eintrag ?? ""))
    .find((wert) => wert) || "";

  // "geklickt" heisst: gedrueckt, aber die Seite hat noch nicht umgeschaltet.
  // Dann bleibt die Sperre stehen, bis der zweite Lauf sie aufloest oder die
  // Zeit ablaeuft - ein Hoster, der jetzt geklickt wird, waere der falsche.
  if (!antwort.startsWith("geklickt")) fassungWartet.delete(provider.id);

  if (antwort.startsWith("gewechselt") && fassungGemeldet.get(provider.id) !== url) {
    fassungGemeldet.set(provider.id, url);
    console.log(`[ELFIX FASSUNG] ${schluessel}: ${gewuenscht?.name || gewuenscht?.roh} vorgewaehlt`);
    if (gewuenscht?.name) sendToast(`${gewuenscht.name} vorgewählt`);
  }
  return antwort;
}

async function installHosterQualitaet(view) {
  if (!isLiveView(view)) return;
  await executeJavaScriptInMediaFrames(view, voeQualitaet.qualitaetScript()).catch(() => []);
}

/* ------------------------------------------------------- Die Direktaufloesung
 *
 * Alles darueber ist Arbeit *gegen* den Player des Hosters: seine Werbeschicht
 * wegraeumen, seine Qualitaetswahl uebersteuern, seine Stelle setzen, ohne dass
 * er neu puffert. Hier faengt der andere Weg an - die Adresse holen, die hinter
 * dem Player liegt, und den Rahmen weglassen.
 *
 * Gerechnet wird in drei Modulen, damit jedes ohne Netz und ohne Fenster
 * prueffbar bleibt: direktlinks.js liest die Kacheln der Folgenseite,
 * direktlauf.js geht den Weg durch die Weiterleitungen, direktquelle.js liest
 * die Adresse aus dem Quelltext. Hier steht nur, was ohne Electron nicht geht.
 *
 * Und was hier steht, aendert von sich aus nichts: die Antwort ist eine
 * Auskunft. Findet sich keine Quelle, laeuft die Folge weiter so, wie sie
 * bisher lief.
 */

/** So viele Hoster einer Folge werden hoechstens durchprobiert. */
const DIREKT_HOECHSTVERSUCHE = 3;

let direktLaden = new AbortController();
const direktBeobachter = new Map();
const direktAnbieterFallback = anbieteransicht.fallbackErstellen({
  oeffnen: async (versuch) => {
    // Ein bereits sichtbares Verifizierungstor bleibt bedienbar. Die Frist
    // ist trotzdem verbraucht: nach dessen Schliessen kein zweites Fenster.
    if ((menschentorFenster && mainWindow?.contentView.children.includes(menschentorFenster.view))
      || anbieterSeitenAnsicht.offen) return "geschlossen";
    return anbieterSeiteOeffnen(versuch.provider, versuch.url,
      AbortSignal.any([versuch.signal, versuch.fensterAbbruch.signal]));
  }
});

function anbieterSeitenAdresse(provider) {
  const adresse = spielerLauf?.providerId === provider.id ? spielerLauf.url
    : activeProvider()?.id === provider.id && isLiveView(activeView) ? activeView.webContents.getURL() : "";
  return providerModel.isHttpUrl(adresse) && !shouldBlockProviderNavigation(adresse, provider)
    ? adresse : provider.startUrl;
}

async function anbieterSeiteOeffnen(provider, url, signal) {
  // Der manuelle Knopf hat Vorrang vor dem schmalen automatischen Tor.
  menschentorFenster?.abbrechen("anbieterseite");
  const versuch = direktAnbieterFallback.aktuell;
  const lauf = spielerLauf;
  const quellenModus = Boolean(episodeIdentity(url) && (
    (lauf?.providerId === provider.id && seiteGleich(lauf.url, url) && !lauf.quelle?.adresse)
    || (versuch?.provider.id === provider.id && seiteGleich(versuch.url, url) && !versuch.signal.aborted)));
  let auftragSignal = direktLaden.signal;
  let quellenView = null;
  const optionen = versuch?.optionen || {};
  const aktuell = () => !auftragSignal.aborted && direktLaden.signal === auftragSignal
    && spielerLauf === lauf && spielerLauf?.id === lauf?.id
    && (!optionen.istAktuell || optionen.istAktuell())
    && (!spielerLauf || (spielerLauf.providerId === provider.id && seiteGleich(spielerLauf.url, url) && !spielerLauf.quelle?.adresse));
  return anbieterSeitenAnsicht.oeffnen(provider, url, { signal,
    erlaubt: ziel => !shouldBlockProviderNavigation(ziel, provider)
      && (!quellenModus || !episodeIdentity(ziel) || isExpectedEpisodePage(ziel, url)),
    quelleVorbereiten: quellenModus ? view => {
      quellenView = view;
      return anbieterQuelleBeobachten(view, url, frisch => anbieterWunschWahl(provider, url, spielerLauf, optionen, frisch));
    } : undefined,
    quelleUebernehmen: async (ergebnis, uebergabe) => {
      if (!aktuell() || uebergabe.signal.aborted) return false;
      const bisher = spielerLauf;
      const wahl = await anbieterHosterWahl(quellenView, ergebnis, bisher, optionen);
      if (!wahl || !aktuell() || uebergabe.signal.aborted) return false;
      const startzeit = sanitizePositiveNumber(spielerTakt.stelle || bisher?.startzeit || optionen.startzeit);
      // Eine manuelle Freigabe kann laenger dauern als die Startschranke.
      // Der wartende Ladeauftrag traegt dann nur noch deren alten Zustand.
      // Nach dem Quellencommit entscheidet deshalb der frische Rundenstand.
      const rundeUebernehmen = Boolean(bisher?.rundeUebernehmen
        || (watchpartyLiveKeyForUrl(url) && watchpartyRaumForUrl(url)));
      // Das Fenster folgt dem neuen Resolver-Signal. Der ersetzte Resolver
      // wird abgebrochen, bevor er seine alte Quelle noch zurueckschreibt.
      auftragSignal = uebergabe.wechseln(() => direktAuftragBeginnen());
      if (!auftragSignal || auftragSignal.aborted || uebergabe.signal.aborted) return false;
      const einbau = direktSpielerOeffnen(provider, url, { ...ergebnis,
        ...wahl
      }, { ...optionen, signal: AbortSignal.any([auftragSignal, uebergabe.signal]),
        startzeit, auswahl: false, laden: false, vorladen: false,
        fullscreen: Boolean(isContentFullscreen), rundeUebernehmen,
        rundeWarten: Boolean(bisher?.rundeWarten || optionen.rundeWarten), istAktuell: aktuell });
      const eigenerLauf = spielerLauf;
      const offen = await einbau;
      if (!offen || auftragSignal.aborted || uebergabe.signal.aborted || direktLaden.signal !== auftragSignal
        || spielerLauf !== eigenerLauf || (optionen.istAktuell && !optionen.istAktuell())
        || spielerLauf?.providerId !== provider.id || !seiteGleich(spielerLauf.url, url)
        || spielerLauf.quelle?.adresse !== ergebnis.quelle.adresse) return false;
      watchpartyZustandUebernehmen(url);
      return true;
    },
    pruefen: async (adresse, abbruch) => {
      try {
        const antwort = await anbieterAbruf(adresse, { headers: { accept: "text/html,application/xhtml+xml" },
          redirect: "follow", signal: AbortSignal.any([abbruch, AbortSignal.timeout(12000)]) });
        const text = await antwort.text();
        return antwort.ok && ![204, 205].includes(antwort.status) && Boolean(text.trim())
          && !istAnbieterAbfrage(antwort, text);
      } catch { return false; }
    }
  });
}

async function anbieterHosterWahl(view, ergebnis, lauf, optionen = {}) {
  const liste = Array.isArray(lauf?.hosterliste) ? lauf.hosterliste : [];
  const hosterPasst = eintrag => !ergebnis.hoster || !eintrag.hoster
    || String(eintrag.hoster).toLowerCase() === String(ergebnis.hoster).toLowerCase();
  // Sichtbare Sprache plus eindeutig zugeordneter Hoster, kein willkuerliches
  // erstes Listenelement. Das bestehende Skript liest die Provider-Kacheln.
  let frisch = [];
  if (isLiveView(view)) {
    try { frisch = JSON.parse(String(await view.webContents.executeJavaScript(direktlinks.hosterlinkScript()) || "[]")); }
    catch { /* Ohne eindeutige Auswahl bleibt die freigegebene Ansicht offen. */ }
  }
  const belegt = new Set(ergebnis.anbieterLinks || []);
  const adressen = [...frisch, ...liste].filter(eintrag => eintrag.adresse && belegt.has(eintrag.adresse) && hosterPasst(eintrag));
  const eindeutig = adressen.length ? adressen : frisch.filter(eintrag => eintrag.sichtbar && ergebnis.hoster && hosterPasst(eintrag));
  const wahlen = [...new Map(eindeutig.map(eintrag => [eintrag.adresse, eintrag])).values()];
  if (wahlen.length === 1) {
    const wahl = wahlen[0];
    const hosterliste = [...new Map([...liste, ...frisch, wahl].map(eintrag => [eintrag.adresse, eintrag])).values()];
    return { link: wahl.adresse, hoster: wahl.hoster, hosterliste };
  }
  // Ohne vorhandene Fassungsauswahl wird keine Sprache erfunden.
  return !liste.length && !frisch.length ? { link: ergebnis.link || "", hoster: ergebnis.hoster || "", hosterliste: [] } : null;
}

function anbieterWunschWahl(provider, url, lauf, optionen = {}, frisch = []) {
  const liste = frisch.length ? frisch : Array.isArray(lauf?.hosterliste) ? lauf.hosterliste : [];
  const adresse = optionen.hosterLink || optionen.hosterWahl?.adresse;
  const explizit = liste.find(eintrag => eintrag.adresse === adresse) || optionen.hosterWahl
    || lauf?.hosterliste?.find(eintrag => eintrag.adresse === adresse);
  if (explizit) return { ...explizit, fassungName: fassungsname(explizit) };
  const runde = rundenFassungFuer(url);
  const rundenLink = runde && linkFuerFassung(liste, runde.fassung, runde.hoster);
  const schluessel = fassungSchluesselFuer(provider, url);
  const gemerkt = schluessel ? fassung.lesen(loadFassungen(), schluessel) : null;
  const bisher = lauf?.hosterliste?.find(eintrag => eintrag.adresse === lauf.link);
  const wahl = rundenLink || bisher || direktlinks.besterLink(liste, gemerkt || "");
  return wahl ? { ...wahl, fassungName: fassungsname(wahl) } : null;
}

function anbieterFormularToken(details) {
  // Nur der Anbieter-Linktoken ist fuer die Zuordnung noetig, niemals die
  // Cloudflare-Antwort, Cookies oder der komplette Formularinhalt.
  if (details.method !== "POST" || !direktBeobachter.has(details.webContentsId)) return "";
  const teile = (details.uploadData || []).map(eintrag => eintrag.bytes).filter(Boolean);
  if (!teile.length || teile.reduce((summe, teil) => summe + teil.length, 0) > 32768) return "";
  try { return new URLSearchParams(Buffer.concat(teile).toString("utf8")).get("t") || ""; }
  catch { return ""; }
}

function anbieterAnfrageErfassen(details) {
  const beobachten = direktBeobachter.get(details.webContentsId);
  if (!beobachten) return;
  const formularToken = anbieterFormularToken(details);
  if (formularToken || details.resourceType === "subFrame") beobachten({
    formularToken, anfrageId: details.id, angefragt: true,
    anbieterAdresse: details.url, methode: details.method,
    rahmenId: details.frame?.frameTreeNodeId
  });
}

// Beobachtet dieselbe freigegebene Ansicht. Weder Weiter noch Play werden
// hier ausgeloest; ein frisch eingesetzter Hoster-Iframe wird auch ohne
// laufendes Video aus seinem eigenen DOM bzw. dem bestehenden Resolver gelesen.
function anbieterQuelleBeobachten(view, episodeUrl, wunschLesen = null) {
  const inhalt = view.webContents;
  const id = inhalt.id;
  const netz = [];
  const formularAnfragen = new Map();
  const anbieterAnfragen = new Map();
  const rahmenNavigationen = new Map();
  let vorbereiteteAuswahl = null;
  let seit = 0;
  let netzNummer = 0;
  let belegteQuelle = null;
  let freigabeStand = "";
  const geprueft = new Map();
  const netzGelesen = new Set();
  const rahmenGelesen = new Map();
  const resolverGefragt = new Set();
  const navigationsRahmen = (details, prozess, routing) => details?.frame
    || (typeof webFrameMain !== "undefined" ? webFrameMain.fromId(prozess, routing) : null);
  const navigationStart = (details, url, inPlace, haupt, prozess, routing) => {
    if (details.isSameDocument ?? inPlace) return;
    if (details.isMainFrame ?? haupt) { rahmenNavigationen.clear(); vorbereiteteAuswahl = null; return; }
    const rahmen = navigationsRahmen(details, prozess, routing);
    if (!rahmen || rahmen.name !== "player-iframe" || !Number.isFinite(rahmen.frameTreeNodeId)) return;
    const ziel = details.url || url, id = rahmen.frameTreeNodeId, vorher = rahmenNavigationen.get(id);
    // Script-/HTML-Redirects haben neue Request-IDs. Nur der bereits belegte
    // Player-Frame selbst darf seine Navigationskette weiterfuehren.
    const selbst = details.initiator?.frameTreeNodeId === id;
    const fortsetzung = selbst && vorher?.bereit && vorher.ziel === rahmen.url;
    const formular = Boolean(vorbereiteteAuswahl?.bereit && ziel === vorbereiteteAuswahl.formular);
    rahmenNavigationen.set(id, { ausgang: fortsetzung ? vorher.ausgang : formular ? vorbereiteteAuswahl.adresse : ziel,
      formular: fortsetzung ? vorher.formular : formular, ziel, bereit: false });
  };
  const navigationFertig = (_event, url, code, _text, haupt, prozess, routing) => {
    if (haupt) return;
    const rahmen = navigationsRahmen(null, prozess, routing);
    const navigation = rahmen && rahmenNavigationen.get(rahmen.frameTreeNodeId);
    if (!navigation) return;
    navigation.ziel = url;
    navigation.bereit = code >= 200 && code < 400;
  };
  inhalt.on?.("did-start-navigation", navigationStart);
  inhalt.on?.("did-frame-navigate", navigationFertig);
  direktBeobachter.set(id, eintrag => {
    if (eintrag.angefragt) {
      if (eintrag.formularToken) formularAnfragen.set(eintrag.anfrageId, eintrag.formularToken);
      if (formularAnfragen.size > 40) formularAnfragen.delete(formularAnfragen.keys().next().value);
      if (eintrag.anbieterAdresse && !anbieterAnfragen.has(eintrag.anfrageId)) {
        anbieterAnfragen.set(eintrag.anfrageId, {
          adresse: eintrag.anbieterAdresse, rahmenId: eintrag.rahmenId,
          auswahl: eintrag.methode === "POST" && vorbereiteteAuswahl?.bereit
            && eintrag.anbieterAdresse === vorbereiteteAuswahl.formular ? vorbereiteteAuswahl.adresse : ""
        });
        if (anbieterAnfragen.size > 80) anbieterAnfragen.delete(anbieterAnfragen.keys().next().value);
      }
      return;
    }
    const abruf = anbieterAnfragen.get(eintrag.anfrageId);
    netz.push({ ...eintrag, formularToken: formularAnfragen.get(eintrag.anfrageId) || eintrag.formularToken,
      anbieterAdresse: abruf?.adresse, auswahlAdresse: abruf?.auswahl, rahmenId: eintrag.rahmenId ?? abruf?.rahmenId,
      zeit: Date.now(), nummer: ++netzNummer });
    if (netz.length > 400) netz.shift();
  });
  const auswahlLesen = async (signal, auswaehlen) => {
    if (signal.aborted || !isLiveView(view) || !isExpectedEpisodePage(inhalt.getURL(), episodeUrl) || !wunschLesen) return null;
    let frisch;
    try { frisch = JSON.parse(String(await inhalt.executeJavaScript(direktlinks.hosterlinkScript()) || "[]")); }
    catch { return null; }
    if (signal.aborted || !isExpectedEpisodePage(inhalt.getURL(), episodeUrl)) return null;
    const auswahl = await inhalt.executeJavaScript(direktlinks.anbieterAuswahlScript(wunschLesen(frisch), auswaehlen));
    return !signal.aborted && isExpectedEpisodePage(inhalt.getURL(), episodeUrl) ? auswahl : null;
  };
  const freigabeLesen = async (signal, formularErlaubt = false) => {
    const auswahl = await auswahlLesen(signal, false);
    if (!auswahl?.bereit || !auswahl.ohneDialog || !auswahl.adresse || auswahl.iframe !== auswahl.adresse) return null;
    const rahmen = inhalt.mainFrame?.frames.find(frame => frame.name === "player-iframe");
    if (!rahmen || !providerModel.isHttpUrl(rahmen.url)) return null;
    const navigation = rahmenNavigationen.get(rahmen.frameTreeNodeId);
    const navigationsBeleg = navigation?.bereit && navigation.ausgang === auswahl.adresse && navigation.ziel === rahmen.url
      && (!navigation.formular || formularErlaubt);
    const belegt = navigationsBeleg || netz.some(e => !e.vonWerbung && Number.isFinite(e.rahmenId) && e.rahmenId === rahmen.frameTreeNodeId && e.adresse === rahmen.url
      && (e.anbieterAdresse === auswahl.adresse || e.auswahlAdresse === auswahl.adresse));
    return belegt ? { link: auswahl.adresse, hoster: auswahl.hoster, rahmen: rahmen.url, rahmenId: rahmen.frameTreeNodeId } : null;
  };
  return {
    schliessen: () => {
      direktBeobachter.delete(id);
      inhalt.removeListener?.("did-start-navigation", navigationStart);
      inhalt.removeListener?.("did-frame-navigate", navigationFertig);
    },
    freigegeben: async ({ signal, quelle }) => {
      const freigabe = await freigabeLesen(signal);
      return Boolean(freigabe && (!quelle || (quelle.seite === freigabe.rahmen
        && quelle.anbieterLinks?.includes(freigabe.link))));
    },
    vorbereiten: async ({ signal }) => {
      if (signal.aborted || !isLiveView(view) || !isExpectedEpisodePage(inhalt.getURL(), episodeUrl)) return false;
      if (!wunschLesen || netz.some(eintrag => eintrag.formularToken)) return true;
      const auswahl = await auswahlLesen(signal, true);
      if (auswahl?.bereit) vorbereiteteAuswahl = auswahl;
      return !signal.aborted && isExpectedEpisodePage(inhalt.getURL(), episodeUrl) && Boolean(auswahl?.bereit);
    },
    pruefen: async ({ signal, seit: klickZeit, ohneBestaetigung = false }) => {
      const seitePasst = () => !episodeIdentity(inhalt.getURL()) || isExpectedEpisodePage(inhalt.getURL(), episodeUrl);
      if (signal.aborted || !isLiveView(view) || !seitePasst()) return null;
      const freigabe = wunschLesen ? await freigabeLesen(signal, !ohneBestaetigung) : null;
      if (ohneBestaetigung && !freigabe) return null;
      const aktuellerStand = freigabe ? freigabe.link + "|" + freigabe.rahmenId + "|" + freigabe.rahmen : "";
      if (seit !== klickZeit || aktuellerStand !== freigabeStand) {
        freigabeStand = aktuellerStand;
        seit = klickZeit; geprueft.clear(); netzGelesen.clear(); rahmenGelesen.clear(); resolverGefragt.clear(); belegteQuelle = null;
      }
      if (belegteQuelle) return belegteQuelle;
      let kacheln = [];
      try { kacheln = JSON.parse(String(await inhalt.executeJavaScript(direktlinks.hosterlinkScript()) || "[]")); }
      catch { /* Ohne Kacheln bleibt eine mehrdeutige Fassung unbestaetigt. */ }
      const belegteLinks = () => {
        if (freigabe) return [freigabe.link];
        const neu = netz.filter(eintrag => eintrag.zeit >= seit && !eintrag.vonWerbung);
        const tokens = new Set(neu.map(eintrag => eintrag.formularToken).filter(Boolean));
        return [...new Set([...neu.map(eintrag => eintrag.adresse), ...kacheln.filter(eintrag => {
          try { return tokens.has(new URL(eintrag.adresse).searchParams.get("t")); } catch { return false; }
        }).map(eintrag => eintrag.adresse)])];
      };
      let lagen = await executeJavaScriptInMediaFrames(view, `(() => {
        const video = Array.from(document.querySelectorAll('video')).sort((a,b) => (b.duration||0)-(a.duration||0))[0];
        return { seite: location.href, currentSrc: video?.currentSrc || '', dauer: Number(video?.duration)||0,
          html: document.documentElement.outerHTML.slice(0, 4*1024*1024) };
      })()`);
      if (ohneBestaetigung) lagen = lagen.filter(lage => lage.seite === freigabe.rahmen);
      if (signal.aborted || !isLiveView(view) || !seitePasst()) return null;
      const belegen = async (fund, dauer = 0, beleg = "") => {
        const adresse = fund?.quelle?.adresse;
        if (!providerModel.isHttpUrl(adresse)) return null;
        const art = streamspur.art(adresse, fund.quelle.mime);
        if (!["playlist", "datei"].includes(art)) return null;
        let typ = "datei";
        const kopfzeilen = fund.kopfzeilen || direktlauf.kopfzeilenFuer(fund.seite || episodeUrl, browserSession.getUserAgent());
        const schluessel = adresse + "|" + kopfzeilen.referer;
        const vorprobe = geprueft.get(schluessel);
        if (vorprobe && (vorprobe.ergebnis || vorprobe.beleg === beleg)) return vorprobe.ergebnis;
        let laenge = dauer;
        if (art === "playlist") {
          try { laenge = await direktbeobachtung.playlistPruefen((...args) => browserSession.fetch(...args), adresse, kopfzeilen, signal,
            protokoll => { typ = protokoll; }); }
          catch { laenge = 0; }
        } else if (dauer >= streamspur.MINDESTLAUFZEIT_S) {
          const probe = await cfGeschuetzteAnfragePruefen({ url: adresse, expected: "mp4",
            referer: kopfzeilen.referer, origin: kopfzeilen.origin }, signal);
          if (!probe.ok) laenge = 0;
        }
        const wahl = streamspur.waehlen([{ adresse, art, laufzeit: laenge, vonWerbung: Boolean(fund.vonWerbung) }], { laufzeiten: { [adresse]: laenge } });
        const nochFreigegeben = !freigabe || (() => {
          const rahmen = inhalt.mainFrame?.frames.find(frame => frame.frameTreeNodeId === freigabe.rahmenId);
          return rahmen?.url === freigabe.rahmen;
        })();
        const ergebnis = !signal.aborted && seitePasst() && nochFreigegeben && wahl.quelle && laenge >= streamspur.MINDESTLAUFZEIT_S
          ? { ...fund, ok: true, quelle: { ...fund.quelle, typ, dauer: laenge }, kopfzeilen,
            anbieterLinks: belegteLinks() } : null;
        geprueft.set(schluessel, { ergebnis, beleg });
        return ergebnis;
      };
      const netzKandidaten = [...new Map(netz.filter(e => e.zeit >= seit && streamspur.art(e.adresse, e.mime) === "playlist")
        .filter(e => !ohneBestaetigung || e.rahmen === freigabe.rahmen)
        .map(e => [e.adresse + "|" + e.rahmen + "|" + Boolean(e.vonWerbung), e])).values()]
        .sort((a, b) => b.nummer - a.nummer).filter(e => !netzGelesen.has(e.nummer)).slice(0, 12);
      for (const eintrag of netzKandidaten) {
        if (signal.aborted) return null;
        netzGelesen.add(eintrag.nummer);
        const fund = await belegen({ quelle: { adresse: eintrag.adresse, mime: eintrag.mime, hoehe: 0 },
          seite: eintrag.rahmen || inhalt.getURL(), link: eintrag.rahmen || "", vonWerbung: eintrag.vonWerbung }, 0, eintrag.nummer);
        if (fund) { belegteQuelle = fund; return fund; }
      }
      for (const lage of lagen) {
        if (signal.aborted) return null;
        if (lage.currentSrc && lage.dauer >= streamspur.MINDESTLAUFZEIT_S) {
          const fund = await belegen({ quelle: { adresse: lage.currentSrc, hoehe: 0 }, seite: lage.seite, link: lage.seite }, lage.dauer);
          if (fund) { belegteQuelle = fund; return fund; }
        }
        if (!providerModel.isHttpUrl(lage.seite) || (!isKnownVideoHosterUrl(lage.seite) && lage.seite !== freigabe?.rahmen)
          || rahmenGelesen.get(lage.seite) === lage.html) continue;
        rahmenGelesen.set(lage.seite, lage.html);
        const gelesen = direktquelle.aufloesen(lage.html || "", lage.seite);
        let ergebnis = gelesen.quelle ? { ...gelesen, seite: lage.seite } : null;
        if (!ergebnis && !resolverGefragt.has(lage.seite)) {
          resolverGefragt.add(lage.seite);
          ergebnis = await direktAufloeserHolen()?.aufloesen(lage.seite, episodeUrl, { signal });
        }
        if (signal.aborted) return null;
        const fund = await belegen({ ...ergebnis, link: lage.seite,
          hoster: lage.seite === freigabe?.rahmen ? freigabe.hoster : /voe/i.test(providerModel.hostFromUrl(lage.seite)) ? "VOE" : "" }, lage.dauer, lage.html);
        if (fund) { belegteQuelle = fund; return fund; }
      }
      return null;
    }
  };
}

function direktFallbackStarten(provider, url, signal, optionen = {}) {
  if (!nutztSerienPlattform(provider) || !episodeIdentity(url) || optionen.vorladen) return null;
  return direktAnbieterFallback.starten({ provider, url, signal,
    optionen,
    unterdrueckt: Boolean(optionen.anbieterFortsetzung),
    gueltig: () => !signal.aborted && (!optionen.istAktuell || optionen.istAktuell()),
    fortsetzen: async () => {
      // Neuer Leseauftrag nur nach belegter Bestaetigung derselben Folge.
      // Alte Resolver verlieren vorher ihr Signal; kein spaeter Rueckschrieb.
      const startzeit = spielerLauf?.providerId === provider.id && seiteGleich(spielerLauf.url, url)
        ? sanitizePositiveNumber(spielerTakt.stelle) : optionen.startzeit;
      const ergebnis = await direktFolgeSpielen(provider, url, { ...optionen,
        links: undefined, signal: direktAuftragBeginnen(), startzeit, anbieterFortsetzung: true });
      if (!ergebnis.ok && !ergebnis.abgebrochen) sendToast("Die Folge hat weiterhin keine spielbare Quelle");
    }
  });
}

function direktFallbackErfolg(versuch) {
  direktAnbieterFallback.erfolg(versuch);
}

function direktAuftragBeginnen() {
  direktLaden.abort();
  direktLaden = new AbortController();
  return direktLaden.signal;
}

/**
 * Der Aufloeser - erst dann gebaut, wenn er gebraucht wird.
 *
 * Vorher gibt es die Browser-Sitzung noch nicht, und genau die ist der Punkt:
 * geholt wird ueber ihr Netz, mit ihren Cookies und unter ihrer Kennung. Eine
 * Anfrage, die sich anders ausgibt als die Ansicht daneben, bekommt vom Hoster
 * auch eine andere Antwort.
 */
let direktAufloeser = null;
function direktAufloeserHolen() {
  if (direktAufloeser) return direktAufloeser;
  if (!browserSession) return null;
  direktAufloeser = direktlauf.erstellen({
    holen: (adresse, aufbau) => browserSession.fetch(adresse, aufbau),
    kennung: browserSession.getUserAgent()
  });
  return direktAufloeser;
}

/** Die Hosterkacheln der Folgenseite, geordnet nach dem, was uns nuetzt. */
async function direktLinksLesen(provider, view, erwartet = "") {
  const seite = view?.webContents?.getURL() || "";
  if (!providerModel.isHttpUrl(seite)) return [];
  // Die Hosterkacheln gehoeren zu genau einer Folge. Eine Ansicht kann
  // waehrend der asynchronen Freigabe oder durch Seitenskripte schon wieder
  // weiter navigieren; dann duerfen ihre alten Kacheln nie als Quelle fuer das
  // neu angeforderte Ziel gelten.
  const seitePasst = () => !erwartet
    || isExpectedEpisodePage(view?.webContents?.getURL() || "", erwartet);
  if (!seitePasst()) return [];
  const signal = direktLaden.signal;
  // Die Abfrage kann nach dom-ready erscheinen oder auf derselben URL liegen.
  const freigeben = async () => !(await menschentorErkennen(view))
    || await menschentorLoesenLassen(provider, view, { signal });
  if (!(await freigeben()) || signal.aborted || !seitePasst()) return [];
  let roh = "[]";
  try {
    roh = await view.webContents.executeJavaScript(direktlinks.hosterlinkScript(), true);
    if (String(roh || "[]") === "[]") {
      await new Promise((fertig) => setTimeout(fertig, 500));
      if (!(await freigeben()) || signal.aborted || !seitePasst()) return [];
      roh = await view.webContents.executeJavaScript(direktlinks.hosterlinkScript(), true);
    }
  } catch (fehler) {
    // Nicht stillschweigend leer zurueckgeben: von aussen sieht das aus wie
    // "diese Seite hat keine Hoster", und das ist etwas voellig anderes als
    // "das Skript kam nicht durch".
    console.log(`[ELFIX DIREKT] Kacheln nicht lesbar: ${fehler?.message || fehler}`);
    return [];
  }
  if (!seitePasst()) return [];
  let liste = [];
  try {
    liste = JSON.parse(String(roh || "[]"));
  } catch {
    return [];
  }
  // Die gemerkte Fassung ist die Auskunft darueber, was der Zuschauer sehen
  // will - dieselbe, nach der auch der Autostart vorwaehlt.
  const schluessel = fassungSchluesselFuer(provider, seite);
  const gewuenscht = schluessel ? fassung.lesen(loadFassungen(), schluessel) : null;
  // Der ganze Eintrag und nicht nur sein Schluessel: S.to und Filmo vergeben
  // keine Zahlen, dort steht die Fassung als Wort auf der Kachel.
  return direktlinks.linksOrdnen(liste, gewuenscht || "");
}

/**
 * Die Quelle zur Folge, die gerade offen ist.
 *
 * Probiert wird der Reihe nach, hoechstens dreimal. Das ist Absicht: der erste
 * Hoster einer Folge ist oft der, der gerade nicht will - abgelaufener Link,
 * geloeschte Datei, Wartung. Ein zweiter Versuch kostet einen Abruf, ein
 * Zuschauer vor einem schwarzen Bild kostet den Abend.
 *
 * `nurDieser` haelt sich an genau einen Hoster - das ist der Fall, in dem der
 * Zuschauer im Player selbst einen gewaehlt hat. Dann waere ein stiller
 * Ausweichversuch auf den naechsten keine Hilfe, sondern die Missachtung einer
 * Entscheidung.
 */
async function direktQuelleFuerAnsicht(provider, view, optionen = {}) {
  const aufloeser = direktAufloeserHolen();
  if (!aufloeser) return { ok: false, grund: "Sitzung nicht bereit" };
  if (!isLiveView(view)) return { ok: false, grund: "Keine Folge geöffnet" };

  const seite = optionen.seite || view.webContents.getURL();
  const alle = Array.isArray(optionen.links)
    ? optionen.links
    : await direktLinksLesen(provider, view, optionen.seite || "");
  // Filmo stellt bei jedem Lesen neue Marken aus. Die Auswahl bleibt deshalb
  // ueber Hoster und Fassung erhalten, auch wenn die Adresse sich aendert.
  const wahl = optionen.hosterWahl;
  const genau = optionen.nurDieser && alle.find((eintrag) => eintrag.adresse === optionen.nurDieser);
  const links = genau ? [genau] : wahl
    ? alle.filter((eintrag) => eintrag.hoster === wahl.hoster
      && eintrag.sprache === wahl.sprache && eintrag.spracheRoh === wahl.spracheRoh)
    : optionen.nurDieser ? [] : alle;
  if (!links.length) return { ok: false, grund: "Kein Hoster auf der Seite" };

  const gescheitert = [];
  for (const eintrag of links.slice(0, optionen.nurDieser || wahl ? 1 : DIREKT_HOECHSTVERSUCHE)) {
    if (optionen.signal?.aborted) return { ok: false, abgebrochen: true };
    // Diese Player starten erst im Browser. Den signierten Anbieterlink
    // direkt dort öffnen, da Filmo ihn nur einmal akzeptiert.
    const direktImPlayer = ((/^(doodstream|dood|filemoon)$/i.test(eintrag.hoster)
      && /^https:\/\/[^/]+\/r\?t=/.test(eintrag.adresse))
      || (/^byse$/i.test(eintrag.hoster) && /^https:\/\/(?:www\.)?filmo\.to\/n\//i.test(eintrag.adresse)))
      && new URL(eintrag.adresse).origin === new URL(seite).origin;
    if (direktImPlayer && optionen.anbieterVersuch) optionen.anbieterVersuch.hosterAktiv = true;
    let ergebnis = direktImPlayer ? { ok: false, seite: eintrag.adresse, grund: "Hoster nicht erreichbar" }
      : await aufloeser.aufloesen(eintrag.adresse, seite, { signal: optionen.signal });
    if (ergebnis.challenge && !optionen.signal?.aborted) {
      let retryErgebnis = null;
      let retryGestartet = false;
      const challengeUrl = ergebnis.seite || eintrag.adresse;
      const bestaetigt = await cfAdresseVerifizieren(provider, {
        url: challengeUrl,
        finalUrl: challengeUrl,
        status: ergebnis.status,
        expected: "html",
        referer: seite,
        serverPruefung: async () => {
          const istBrauchbar = (wert) => !wert?.challenge && !optionen.signal?.aborted
            && Boolean(wert?.ok || wert?.seite);
          if (retryErgebnis) return istBrauchbar(retryErgebnis);
          if (!retryGestartet) {
            retryGestartet = true;
            cfLog("retrying original request", { url: eintrag.adresse, finalUrl: challengeUrl,
              status: ergebnis.status, expected: "html", referer: seite,
              cookieNames: await cfCookieNamen(browserSession, challengeUrl) });
          }
          retryErgebnis = await aufloeser.aufloesen(eintrag.adresse, seite, { signal: optionen.signal });
          return istBrauchbar(retryErgebnis);
        }
      }, optionen.signal);
      if (!bestaetigt || optionen.signal?.aborted) {
        return { ...ergebnis, grund: optionen.signal?.aborted
          ? "Bestätigung abgebrochen" : "Bestätigung nicht abgeschlossen" };
      }
      ergebnis = retryErgebnis || await aufloeser.aufloesen(eintrag.adresse, seite, { signal: optionen.signal });
      if (ergebnis.challenge) {
        cfLog("stream request still challenged", { url: eintrag.adresse,
          finalUrl: ergebnis.seite || challengeUrl, status: ergebnis.status, expected: "html", referer: seite,
          cookieNames: await cfCookieNamen(browserSession, ergebnis.seite || challengeUrl) });
        return { ...ergebnis, grund: "Bestätigung weiterhin erforderlich" };
      }
    }
    if (!ergebnis.ok && ergebnis.seite && !optionen.signal?.aborted) {
      ergebnis = await direktQuelleBeobachten(provider, ergebnis.seite || eintrag.adresse, seite, optionen.signal, eintrag.hoster)
        .catch(() => ergebnis);
    }
    if (ergebnis.ok) {
      console.log(`[ELFIX DIREKT] ${eintrag.hoster || "?"}: ${ergebnis.quelle.typ} `
        + `${ergebnis.quelle.hoehe || "?"}p ueber ${ergebnis.stationen.length} Station(en)`);
      return { ...ergebnis, hoster: eintrag.hoster, link: eintrag.adresse, hosterliste: alle };
    }
    if (/^Bestätigung/.test(ergebnis.grund || "")) return { ...ergebnis, hosterliste: alle };
    gescheitert.push(`${eintrag.hoster || "?"}: ${ergebnis.grund}`);
  }
  console.log(`[ELFIX DIREKT] nichts gefunden - ${gescheitert.join(" | ")}`);
  return { ok: false, grund: gescheitert[0] || "Keine Quelle", versuche: gescheitert, hosterliste: alle };
}

async function direktQuelleBeobachten(provider, adresse, referer, signal, hoster = "") {
  return direktbeobachtung.beobachten({
    kennung: browserSession.getUserAgent(),
    holen: (url, optionen) => browserSession.fetch(url, optionen),
    oeffnen: async (url, von, aufnehmen, playerGeladen) => {
      const view = new WebContentsView({ webPreferences: {
        session: browserSession, contextIsolation: true, sandbox: true,
        nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required"
      } });
      const inhalt = view.webContents;
      const id = inhalt.id;
      const medien = new Set();
      const eingebettet = /^(filemoon|byse)$/i.test(hoster);
      let zielGeoeffnet = false;
      let playerRahmen = "";
      if (eingebettet) view.setBounds({ x: 0, y: 0, width: 560, height: 360 });
      const beobachter = eintrag => {
        if (eintrag.medium && medien.size < 100) medien.add(eintrag.adresse);
        aufnehmen(eintrag);
      };
      beobachter.doodstream = /^(doodstream|dood)$/i.test(hoster);
      direktBeobachter.set(id, beobachter);
      webContentsProvider.set(id, provider.id);
      inhalt.setAudioMuted(true);
      inhalt.setWindowOpenHandler(({ url }) => {
        direktVerifiziertesPopup(provider, view, url);
        return { action: "deny" };
      });
      inhalt.on("will-navigate", (event, ziel) => {
        if (!providerModel.isHttpUrl(ziel)) event.preventDefault();
      });
      // Nur die blockierte Hauptnavigation beendet die Suche, keine Werbung im Unterrahmen.
      let blockiert = false;
      let ladefehler = "";
      inhalt.on("did-navigate", (_event, _ziel, status) => {
        if (status === 200 && beobachter.playerAdresse === _ziel.split("#")[0]) playerGeladen();
        if (status === 404 || status === 410) ladefehler = `Video nicht mehr verfügbar (HTTP ${status})`;
      });
      inhalt.loadURL(url, { httpReferrer: von }).catch(fehler => {
        blockiert = fehler?.code === "ERR_BLOCKED_BY_CLIENT" || fehler?.errno === -20;
        if (fehler?.errno !== -3 && fehler?.code !== "ERR_ABORTED") ladefehler = "Hosterseite konnte nicht geladen werden";
      });
      return {
        lesen: async () => {
          if (blockiert) return { blockiert: true };
          if (ladefehler) return { ladefehler };
          if (!isLiveView(view)) return {};
          // Filmo verbraucht seine Marke schon beim ersten Aufruf. Der
          // eigentliche Byse-Link steht auf dieser Seite im Öffnen-Knopf.
          if (!zielGeoeffnet && /^byse$/i.test(hoster)
            && /^https:\/\/(?:www\.)?filmo\.to\/n\//i.test(inhalt.getURL())) {
            const ziel = await inhalt.executeJavaScript("document.querySelector('a.open[href]')?.href").catch(() => "");
            if (/^https:\/\/(?:www\.)?byse[a-z0-9-]*\.com\//i.test(ziel)) {
              zielGeoeffnet = true;
              inhalt.loadURL(ziel, { httpReferrer: inhalt.getURL() }).catch(() => { ladefehler = "Byse konnte nicht geladen werden"; });
              return {};
            }
          }
          const ergebnisse = await executeJavaScriptInMediaFrames(view, `(() => {
            const menschentor = ${menschentorSkript()};
            const video = Array.from(document.querySelectorAll("video"))
              .sort((a, b) => (Number(b.duration) || 0) - (Number(a.duration) || 0))[0];
            // Ein noch nicht eingehängter Player kann 0 × 0 messen. Erst
            // die sichtbare Ansicht gibt dem Bestätigungsknopf seine Größe.
            const startknopf = ${eingebettet} && window !== window.top && !video?.videoWidth
              && Boolean(document.querySelector("button.captcha-gate__play:not([hidden])"));
            if (!menschentor && !startknopf && video) { video.muted = true; video.play().catch(() => {}); }
            else if (!menschentor && !startknopf) {
              document.querySelector(".jw-icon-playback, .vjs-big-play-button, .plyr__control--overlaid")?.click();
            }
            return { startknopf, currentSrc: video?.currentSrc || "", dauer: Number(video?.duration) || 0,
              einbettung: ${eingebettet} && window === window.top && document.querySelector(".jw8-player-shell > iframe")?.src,
              seite: location.href, menschentor, haupt: window === window.top, breite: video?.videoWidth || 0, hoehe: video?.videoHeight || 0,
              bild: Boolean(video?.videoWidth && video.readyState >= 2 && !video.error) };
          })()`, Boolean(beobachter.playerAdresse && beobachter.playerAdresse === inhalt.getURL().split("#")[0]));
          const lagen = ergebnisse.map((ergebnis) => ergebnis?.value || ergebnis || {});
          if (eingebettet) {
            const rahmen = lagen.find(lage => lage.haupt)?.einbettung;
            const film = rahmen && lagen.find(lage => !lage.haupt && lage.seite === rahmen);
            if (film?.startknopf) {
              playerRahmen = rahmen;
              return { ...film, menschentor: true };
            }
            if (film) return { ...film, medienDatei: film.bild && medien.has(film.currentSrc) };
          }
          // Bei Doodstream sitzt das Video direkt im Hauptdokument. Dieses prüft
          // bereits die Sichtbarkeit eingebetteter Bestätigungsfelder.
          const player = beobachter.playerAdresse && lagen.find(lage => lage.haupt
            && lage.seite === inhalt.getURL() && lage.seite.split("#")[0] === beobachter.playerAdresse);
          if (player) return { ...player, medienDatei: player.bild && medien.has(player.currentSrc),
            medienStart: Boolean(player.currentSrc && /^https:\/\//i.test(player.currentSrc)) };
          const beste = lagen.sort((a, b) => (b.dauer || 0) - (a.dauer || 0))[0]
            || { seite: inhalt.getURL() };
          // Die Abfrage kann im Hauptrahmen stehen, waehrend ein Werberahmen
          // schon ein kurzes Video meldet. Die Videowahl darf das Menschentor
          // aus einem anderen Rahmen nicht verdecken.
          return { ...beste, menschentor: lagen.some((lage) => lage.menschentor) };
        },
        // Eine interaktive Cloudflare-Abfrage kann in einer unsichtbaren
        // Beobachteransicht niemand loesen. Kurz nach vorn holen, danach mit
        // derselben Ansicht und denselben Sitzungscookies weiterbeobachten.
        bestaetigen: (abbruch, challengeUrl = "") => challengeUrl
          ? cfAdresseVerifizieren(provider, { url: challengeUrl, referer: inhalt.getURL() }, abbruch)
          : menschentorLoesenLassen(provider, view, {
            voruebergehend: true, signal: abbruch, wer: playerRahmen ? hoster : "Der Hoster",
            playerRahmen,
            playerBereit: playerRahmen ? async () => {
              const daten = await executeJavaScriptInMediaFrames(view, `(() => {
                const v = document.querySelector("video");
                return location.href === ${JSON.stringify(playerRahmen)} && !!v && v.readyState >= 2 && v.videoWidth > 0
                  && Number.isFinite(v.duration) && v.duration >= ${streamspur.MINDESTLAUFZEIT_S};
              })()`);
              return daten.includes(true);
            } : undefined
          }),
        schliessen: () => {
          direktBeobachter.delete(id);
          webContentsProvider.delete(id);
          if (!inhalt.isDestroyed()) inhalt.close();
        }
      };
    }
  }, adresse, referer, signal);
}

/* --------------------------------------------------------------- Die Werkbank
 *
 * Die Anbieteransicht zeigt nichts mehr - sie arbeitet. Sie laedt die Seiten,
 * aus denen ELFIX seine Angaben liest: die Hosterkacheln einer Folge, die
 * Staffel- und Folgenliste einer Serie, die Angaben zum Titel. Gesehen wird
 * davon nichts; was der Zuschauer sieht, ist der eigene Player.
 *
 * Warum ueberhaupt noch eine Ansicht und nicht einfach ein Abruf? Weil diese
 * Seiten ihre Listen zum Teil erst im Browser zusammensetzen, und weil die
 * Skripte, die sie lesen (seitendaten.js, direktlinks.js), ein DOM brauchen.
 * Ein zweites Verfahren daneben waere ein zweites Verfahren, das auseinander
 * laeuft - auf dem Telefon liest genau derselbe Quelltext in genau demselben
 * WebView.
 */

/** Wie lange eine gelesene Folgenliste gilt, bevor sie neu geholt wird. */
const FOLGEN_FRISCHE_MS = 10 * 60 * 1000;

// Manche Vorbereitungsfenster liefern den Hoster per window.open. Nach der
// bestaetigten Abfrage wird nur ein erlaubtes Ziel in derselben Ansicht geladen.
function direktVerifiziertesPopup(provider, view, url) {
  if (menschentorFenster?.view !== view || !menschentorFenster.bestaetigt || !isLiveView(view)) return false;
  if (!providerModel.isHttpUrl(url) || !isAllowedNewWindowTarget(url, provider)) return false;
  view.webContents.loadURL(url, { httpReferrer: view.webContents.getURL() }).catch(() => {});
  return true;
}

/** Gelesene Folgenlisten je Staffelseite. */
const folgenSpeicher = new Map();
const werkbankAuftraege = new Map();

// Navigation und DOM-Lesen gehoeren zusammen. Die Folgenliste darf die Seite
// nicht unter einem gleichzeitig laufenden Hoster-Lesevorgang austauschen.
async function werkbankLesen(provider, adresse, lesen, gueltig = () => true, eigeneView = null, optionen = {}) {
  const vorher = werkbankAuftraege.get(provider.id) || Promise.resolve();
  const auftrag = vorher.catch(() => {}).then(async () => {
    try {
      if (!gueltig()) return null;
      // Wie in navigateProvider: nichts laden, solange der Zwischenspeicher der
      // Anbieter geleert wird. Nach dem Start ist das ein erfuellter Ausdruck.
      await browserdatenFrei;
      if (!gueltig()) return null;
      const view = await werkbankAn(provider, adresse, gueltig, eigeneView, optionen);
      if (!view || !gueltig()) return null;
      return await lesen(view);
    } finally {
      // Innerhalb des serialisierten Auftrags: wenn er hier stoppt, kann der
      // naechste Auftrag dieselbe View noch nicht uebernommen haben.
      if (eigeneView && isLiveView(eigeneView)) eigeneView.webContents.stop();
    }
  });
  werkbankAuftraege.set(provider.id, auftrag);
  try {
    return await auftrag;
  } finally {
    if (werkbankAuftraege.get(provider.id) === auftrag) werkbankAuftraege.delete(provider.id);
  }
}

/** Zwei Adressen meinen dieselbe Seite, wenn nur die Sprungmarke sich unterscheidet. */
function seiteGleich(links, rechts) {
  try {
    const a = new URL(String(links || ""));
    const b = new URL(String(rechts || ""));
    a.hash = "";
    b.hash = "";
    return a.href === b.href;
  } catch (_) {
    return false;
  }
}

/**
 * Eine Seite laden und warten, bis sie steht.
 *
 * Gewartet wird auf `dom-ready` und nicht auf `did-finish-load`: die Anbieter
 * laden nach dem fertigen Dokument noch minutenlang Werbung nach (gemessen
 * wurde in startphasen.js ueber 150 Sekunden bis zum letzten Bild), und die
 * Listen, um die es hier geht, stehen laengst vorher da.
 *
 * Ohne Ausnahme nach aussen: ein Fehlschlag ist ein `false`, kein Wurf.
 */
function warteAufSeite(view, frist = 25000, laden = null) {
  return new Promise((fertig) => {
    if (!isLiveView(view)) {
      fertig(false);
      return;
    }
    let erledigt = false;
    const inhalt = view.webContents;
    const schluss = (ok) => {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(uhr);
      inhalt.off("dom-ready", aufFertig);
      inhalt.off("did-fail-load", aufFehler);
      fertig(ok);
    };
    const aufFertig = () => schluss(true);
    // Unterrahmen scheitern staendig - Werbenetze, die der Filter abweist.
    // Nur das Scheitern des Hauptrahmens ist das Scheitern der Seite.
    const aufFehler = (_ereignis, _code, _text, _url, hauptrahmen) => {
      if (hauptrahmen) schluss(false);
    };
    const uhr = setTimeout(() => schluss(false), frist);
    inhalt.on("dom-ready", aufFertig);
    inhalt.on("did-fail-load", aufFehler);
    if (laden) laden(schluss);
  });
}

function seiteLaden(view, adresse, frist = 25000) {
  return warteAufSeite(view, frist, (schluss) => {
    view.webContents.loadURL(adresse).catch(() => schluss(false));
  });
}

/**
 * Fragt die Seite gerade, ob ein Mensch davorsitzt?
 *
 * Cloudflare und die Captcha-Dienste stellen diese Frage, und sie ist die eine
 * Stelle, an der eine unsichtbare Seite nicht weiterkommt: niemand kann ein
 * Haekchen setzen, das er nicht sieht. Ohne diese Pruefung endete jeder solche
 * Fall als "kein Hoster auf der Seite" - eine Auskunft, die stimmt und nichts
 * erklaert.
 *
 * Erkannt wird an dem, was dasteht, nicht an der Adresse: die Abfrage kommt
 * unter derselben Adresse zurueck, die man angefragt hat.
 */
function menschentorSkript() {
  return `(${verifizierungstor.zustandScript()}).offen`;
}

function menschentorErkennen(view) {
  if (!isLiveView(view)) return Promise.resolve(false);
  return view.webContents.executeJavaScript(menschentorSkript(), true).catch(() => false);
}

async function cfCookieNamen(sitzung, url) {
  if (!sitzung?.cookies || !providerModel.isHttpUrl(url)) return [];
  try {
    return cfSession.cookieNames(await sitzung.cookies.get({ url }));
  } catch {
    return [];
  }
}

function cfLog(ereignis, details = {}) {
  console.log(cfSession.diagnose(ereignis, details));
}

async function cfSitzungPersistieren(sitzung, details = {}) {
  try {
    if (typeof sitzung?.cookies?.flushStore === "function") await sitzung.cookies.flushStore();
    if (typeof sitzung?.flushStorageData === "function") await sitzung.flushStorageData();
    cfLog("session persisted", { ...details,
      cookieNames: await cfCookieNamen(sitzung, details.finalUrl || details.url) });
    return true;
  } catch {
    cfLog("session persistence failed", details);
    return false;
  }
}

async function cfGeschuetzteAnfragePruefen(details = {}, signal = null) {
  const url = String(details.url || "");
  if (!browserSession || !providerModel.isHttpUrl(url) || signal?.aborted) return { ok: false };
  const headers = new Headers();
  headers.set("accept", details.expected === "hls" || details.expected === "dash"
    ? "application/vnd.apple.mpegurl,application/dash+xml,*/*" : "*/*");
  headers.set("user-agent", browserSession.getUserAgent());
  if (providerModel.isHttpUrl(details.referer)) headers.set("referer", details.referer);
  try {
    const origin = new URL(String(details.origin || "")).origin;
    if (/^https?:/.test(origin)) headers.set("origin", origin);
  } catch { /* Origin ist optional. */ }
  try {
    const response = await browserSession.fetch(url, { headers, redirect: "follow", credentials: "include",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000) });
    const body = await spielerNetz.antwortProbe(response);
    const expected = details.expected || spielerNetz.erwarteterTyp(url);
    const zustand = cfSession.klassifizieren({ status: response.status, headers: response.headers, body, expected });
    const contentType = cfSession.header(response.headers, "content-type").toLowerCase();
    const contentLength = Number(cfSession.header(response.headers, "content-length") || 0);
    const octetMitInhalt = /octet-stream/.test(contentType) && contentLength > 0;
    const typPasst = expected === "hls" ? zustand.type === "HLS" && body.trim().length > 0
      : expected === "dash" ? zustand.type === "DASH" && body.trim().length > 0
        : expected === "mp4" ? zustand.type === "MP4" || (zustand.type === "Other" && octetMitInhalt)
          : !["Challenge", "HTML", "JSON"].includes(zustand.type)
            && response.status !== 204 && (body.length > 0 || contentLength > 0
              || /^(?:video|audio)\//.test(contentType) || /(?:octet-stream|mp2t|webvtt)/.test(contentType));
    response.body?.cancel().catch(() => {});
    const pruefung = { ...details, url, finalUrl: response.url || url, status: response.status,
      headers: response.headers, requestHeaders: headers, body, expected };
    return { ok: response.ok && ![204, 205].includes(response.status)
      && !zustand.challenge && !zustand.unexpectedHtml && typPasst,
      zustand, details: pruefung };
  } catch {
    return { ok: false };
  }
}

/** So lange darf eine Bestaetigung dauern, bevor ELFIX aufgibt. */
const MENSCHENTOR_FRIST_MS = 120000;
let menschentorFenster = null;

function menschentorFensterPositionieren(view, masse = menschentorFenster?.masse) {
  if (!mainWindow || mainWindow.isDestroyed() || !isLiveView(view)) return;
  const [breite, hoehe] = mainWindow.getContentSize();
  const width = Math.min(560, breite);
  const height = Math.min(Math.max(100, Number(masse?.height) || 430), 430, hoehe);
  view.setBounds({ x: Math.round((breite - width) / 2), y: Math.round((hoehe - height) / 2), width, height });
}

/**
 * Die Abfrage zeigen, bis sie beantwortet ist.
 *
 * Das ist die eine Ausnahme von "die Anbieterseite bleibt unsichtbar", und sie
 * ist keine: was hier zu sehen ist, ist nicht die Seite des Anbieters, sondern
 * die Frage seines Wachdienstes. Ohne sie kommt niemand weiter - auch nicht
 * mit dem Player des Hosters.
 *
 * Danach verschwindet sie wieder, und der Player kommt zurueck nach oben.
 */
async function menschentorLoesenLassen(provider, view, optionen = {}) {
  if (anbieterSeitenAnsicht.offen) return false;
  if (!mainWindow || mainWindow.isDestroyed() || !isLiveView(view)) return false;
  if (optionen.signal?.aborted || (optionen.gueltig && !optionen.gueltig())) return false;
  const ladeSchranke = spielerLauf?.providerId === provider.id ? spielerLadeSchranke : null;
  if (ladeSchranke) spielerVorbereitungMelden("confirmation-required");
  const wer = String(optionen.wer || "Der Anbieter");
  const inhalt = view.webContents;
  const startUrl = inhalt.getURL();
  const bounds = view.getBounds();
  const fensterWarMinimiert = mainWindow.isMinimized();
  let abgebrochen = false;
  let abbruchGrund = "";
  let angehaengt = false;
  let erfolg = false;
  let bestaetigt = false;
  // Jeder Aufrufer hat die Challenge unmittelbar davor bereits erkannt.
  // Verschwindet sie zwischen dieser Erkennung und der ersten 300-ms-Probe,
  // muss der geschuetzte Originalabruf trotzdem als Erfolgsbeleg laufen.
  let torWurdeGesehen = optionen.bereitsErkannt !== false;
  let dokumentGewechselt = false;
  let dokumentBereit = true;
  let dokumentGeneration = 0;
  let freieProben = 0;
  let letzteServerProbe = 0;
  let serverFreigabeBelegt = false;
  const gueltig = () => !abgebrochen && !optionen.signal?.aborted
    && (!optionen.gueltig || optionen.gueltig()) && isLiveView(view)
    && mainWindow && !mainWindow.isDestroyed();
  const abhaengen = () => {
    if (angehaengt && mainWindow && !mainWindow.isDestroyed()) mainWindow.contentView.removeChildView(view);
    angehaengt = false;
  };
  const abbrechen = (grund = "abgebrochen") => { abbruchGrund = String(grund); abgebrochen = true; abhaengen(); };
  const signalAbbrechen = () => abbrechen("signal");
  const taste = (event, input) => {
    if (input.type === "keyDown" && input.key === "Escape") { event.preventDefault(); abbrechen("nutzer"); }
  };
  // Vor einer Navigation ausblenden: die Zielseite darf nicht kurz im
  // Verifizierungsfenster aufblitzen. Ein neues Tor wird erst maskiert gezeigt.
  const navigation = (_event, _url, inPlace, hauptrahmen) => {
    if (hauptrahmen && !inPlace) {
      dokumentGeneration++;
      dokumentBereit = false;
      serverFreigabeBelegt = false;
      freieProben = 0;
      abhaengen();
    }
  };
  const domBereit = () => { dokumentBereit = true; };
  const angekommen = () => { dokumentGewechselt = true; freieProben = 0; };
  menschentorFenster?.abbrechen("ersetzt");
  const fenster = { view, abbrechen };
  menschentorFenster = fenster;
  optionen.signal?.addEventListener("abort", signalAbbrechen, { once: true });
  inhalt.on("before-input-event", taste);
  inhalt.on("did-start-navigation", navigation);
  inhalt.on("did-navigate", angekommen);
  inhalt.on("dom-ready", domBereit);
  const diagnose = () => ({ url: startUrl, finalUrl: inhalt.getURL(),
    userAgent: inhalt.session?.getUserAgent?.() || "", referer: optionen.referer || "",
    origin: optionen.origin || "" });
  if (!optionen.bereitsGemeldet) {
    cfLog("challenge detected", diagnose());
    cfLog("opening verification view", diagnose());
  }
  try {
    const bis = Date.now() + MENSCHENTOR_FRIST_MS;
    while (gueltig() && Date.now() < bis) {
      if (dokumentBereit) {
        const generation = dokumentGeneration;
        const lage = optionen.playerRahmen
          ? { offen: true, geloest: false }
          : await inhalt.executeJavaScript(verifizierungstor.zustandScript()).catch(() => null);
        if (!gueltig()) break;
        if (generation !== dokumentGeneration || !dokumentBereit) continue;
        if (optionen.playerRahmen && angehaengt && await optionen.playerBereit()) {
          erfolg = generation === dokumentGeneration && dokumentBereit;
          break;
        }
        if (lage?.offen) {
          torWurdeGesehen = true;
          serverFreigabeBelegt = false;
          freieProben = 0;
        }
        if (lage?.offen && !lage.geloest) { bestaetigt = false; fenster.bestaetigt = false; }
        if (lage?.geloest) { bestaetigt = true; fenster.bestaetigt = true; }
        // DOM-Umbau oder ein geschlossenes Fenster allein beweisen keine
        // Freigabe. Tokenlose Challenge-Seiten geben das Hauptdokument durch
        // eine neue Navigation frei; auch dort zwei stabile Proben abwarten.
        let clearance = false;
        if (lage && !lage.offen && (torWurdeGesehen || bestaetigt || dokumentGewechselt)) {
          const namen = await cfCookieNamen(inhalt.session, inhalt.getURL());
          clearance = namen.some((name) => name.toLowerCase() === "cf_clearance");
        }
        // Ein Token im DOM allein ist kein Erfolg. Erst eine Navigation der
        // Seite oder das von Cloudflare gesetzte Sitzungscookie belegt, dass
        // der Server die manuelle Bestaetigung angenommen hat.
        let serverFreigegeben = Boolean(lage && !lage.offen && serverFreigabeBelegt);
        if (lage && !lage.offen) {
          if (typeof optionen.serverPruefung === "function" && torWurdeGesehen) {
            // Bei Medien- und Resolver-Anfragen ist der erneute geschuetzte
            // Originalabruf selbst der Beleg. Cloudflare kann die Sitzung
            // auch mit einem anderen Cookie oder ohne Hauptnavigation
            // freigeben; beides darf diese belastbare Probe nicht sperren.
            if (Date.now() - letzteServerProbe >= 800) {
              letzteServerProbe = Date.now();
              serverFreigabeBelegt = await optionen.serverPruefung().catch(() => false);
              serverFreigegeben = serverFreigabeBelegt;
            }
          } else if (typeof optionen.serverPruefung !== "function") {
            // Ohne konkrete Probe muessen Navigation und Clearance gemeinsam
            // vorliegen. Eine beliebige Login- oder Fehlerseite reicht nicht.
            serverFreigegeben = dokumentGewechselt && clearance;
          }
        }
        if (serverFreigegeben) {
          if (++freieProben >= 2) { erfolg = true; break; }
        } else freieProben = 0;
        if (lage?.offen) {
          // Erst maskieren, dann einhaengen: nur das Cloudflare-Fenster liegt
          // ueber dem Player, niemals die gesamte Anbieterseite.
          const maskiert = optionen.playerRahmen && angehaengt ? fenster.masse
            : await inhalt.executeJavaScript(verifizierungstor.fensterScript(true, optionen.playerRahmen)).catch(() => false);
          if (!gueltig()) break;
          if (generation !== dokumentGeneration || !dokumentBereit) continue;
          if (optionen.playerRahmen && !maskiert) break;
          if (maskiert) {
            fenster.masse = maskiert;
            view.setBackgroundColor("#00000000");
            menschentorFensterPositionieren(view, maskiert);
            if (!angehaengt) {
              // Eine manuelle Abfrage darf nicht unsichtbar im minimierten
              // Hauptfenster auslaufen. Auch im Miniplayer wird nur fuer diese
              // eine notwendige Interaktion ELFIX nach vorn geholt.
              if (mainWindow.isMinimized()) mainWindow.restore();
              if (!mainWindow.isVisible()) mainWindow.show();
              mainWindow.contentView.addChildView(view);
              angehaengt = true;
              mainWindow.focus();
              inhalt.focus();
              sendToast(optionen.playerRahmen ? `${wer} · Bitte „Video abspielen“ drücken. Esc bricht ab.`
                : wer + " fragt nach einer Bestätigung — bitte einmal bestätigen");
            }
          }
        }
      }
      await new Promise((fertig) => setTimeout(fertig, 300));
    }
    if (optionen.playerRahmen) return erfolg && gueltig();
    if (erfolg && gueltig()) {
      torKlickZeit.set(provider.id, Date.now());
      cfLog("verification passed", diagnose());
      await cfSitzungPersistieren(inhalt.session, diagnose());
    } else if (abbruchGrund === "nutzer") {
      cfLog("verification cancelled", diagnose());
      sendToast("Bestätigung abgebrochen");
    } else if (gueltig()) {
      cfLog("verification timeout", diagnose());
      sendToast("Die Bestätigung hat zu lange gedauert");
    }
    return erfolg && gueltig();
  } finally {
    optionen.signal?.removeEventListener("abort", signalAbbrechen);
    if (!inhalt.isDestroyed()) {
      inhalt.off("before-input-event", taste);
      inhalt.off("did-start-navigation", navigation);
      inhalt.off("did-navigate", angekommen);
      inhalt.off("dom-ready", domBereit);
    }
    abhaengen();
    if (menschentorFenster === fenster || menschentorFenster?.view !== view) {
      if (isLiveView(view)) {
        await inhalt.executeJavaScript(verifizierungstor.fensterScript(false)).catch(() => {});
        if (isLiveView(view)) {
          view.setBackgroundColor(optionen.voruebergehend ? "#ffffff" : VIEW_BACKGROUND_COLOR);
          view.setBounds(bounds);
        }
      }
    }
    if (menschentorFenster === fenster) {
      menschentorFenster = null;
      if (ladeSchranke && spielerLadeSchranke === ladeSchranke && gueltig()) {
        spielerVorbereitungMelden(erfolg ? "source-search" : "error",
          erfolg ? "" : "Die Anbieterbestätigung wurde nicht abgeschlossen.");
      }
      if (gueltig() && isLiveView(spielerView) && !spielerMiniAktiv) {
        mainWindow.contentView.addChildView(spielerView);
        spielerLageSetzen();
        spielerView.webContents.focus();
      }
      if (fensterWarMinimiert && spielerMiniAktiv && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.minimize();
      }
    }
  }
}

/** Eine bereits erkannte Netz-Challenge in der Provider-Sitzung anzeigen. */
async function cfAdresseVerifizieren(provider, details = {}, signal = null) {
  const url = String(details.url || "");
  if (!browserSession || !provider || !providerModel.isHttpUrl(url) || signal?.aborted) return false;
  const diagnose = { ...details, url, finalUrl: details.finalUrl || url,
    userAgent: browserSession.getUserAgent(), referer: details.referer || "", origin: details.origin || "" };
  cfLog("challenge detected", diagnose);
  cfLog("opening verification view", diagnose);

  const view = new WebContentsView({ webPreferences: {
    session: browserSession, contextIsolation: true, sandbox: true,
    nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required"
  } });
  const inhalt = view.webContents;
  const id = inhalt.id;
  webContentsProvider.set(id, provider.id);
  inhalt.setAudioMuted(true);
  inhalt.setWindowOpenHandler(() => ({ action: "deny" }));
  inhalt.on("will-navigate", (event, ziel) => {
    if (!providerModel.isHttpUrl(ziel)) event.preventDefault();
  });
  const abbrechen = () => { if (!inhalt.isDestroyed()) inhalt.close(); };
  signal?.addEventListener("abort", abbrechen, { once: true });
  try {
    const referer = providerModel.isHttpUrl(details.referer) ? details.referer : "";
    let extraHeaders = "";
    try {
      const origin = new URL(String(details.origin || "")).origin;
      if (/^https?:/.test(origin)) extraHeaders = `Origin: ${origin}`;
    } catch { /* Origin ist optional. */ }
    const geladen = await warteAufSeite(view, 25000, (schluss) => {
      inhalt.loadURL(url, { ...(referer ? { httpReferrer: referer } : {}),
        ...(extraHeaders ? { extraHeaders } : {}) }).catch(() => schluss(false));
    });
    if (!geladen || signal?.aborted || !isLiveView(view)) return false;

    const serverPruefung = async () => {
      if (typeof details.serverPruefung === "function") return Boolean(await details.serverPruefung());
      const pruefung = await cfGeschuetzteAnfragePruefen({ ...details, url, referer,
        origin: details.origin || "" }, signal);
      return pruefung.ok;
    };
    if (await menschentorErkennen(view)) {
      return await menschentorLoesenLassen(provider, view, { voruebergehend: true, signal,
        wer: "Der Stream-Anbieter", referer, origin: details.origin || "", bereitsGemeldet: true,
        serverPruefung });
    }

    // Ein fehlendes Widget ist noch kein Erfolg: Login-, Fehler- und
    // Blockseiten koennen ebenfalls ohne Challenge-DOM laden. Erst der erneute
    // Originalabruf muss den erwarteten geschuetzten Inhalt liefern.
    const pruefung = typeof details.serverPruefung === "function"
      ? { ok: Boolean(await details.serverPruefung()), details: diagnose }
      : await cfGeschuetzteAnfragePruefen({ ...details, url, referer,
        origin: details.origin || "" }, signal);
    if (!pruefung.ok) return false;
    cfLog("verification passed", pruefung.details || diagnose);
    await cfSitzungPersistieren(browserSession, pruefung.details || diagnose);
    return true;
  } finally {
    signal?.removeEventListener("abort", abbrechen);
    webContentsProvider.delete(id);
    if (!inhalt.isDestroyed()) inhalt.close();
  }
}

/** Die Werkbank auf eine Seite stellen - und sie dort auch wirklich vorfinden. */
async function werkbankAn(provider, adresse, gueltig = () => true, eigeneView = null, optionen = {}) {
  if (!gueltig() || !providerModel.isHttpUrl(adresse)) return null;
  const view = eigeneView || getProviderView(provider);
  if (!isLiveView(view)) return null;
  // Schon dort - aber vielleicht noch mitten im Laden. Die Adresse steht ab
  // dem Augenblick, in dem die Navigation angenommen wird; der Inhalt steht
  // erst danach. Wer hier nicht wartet, liest eine leere Seite und meldet
  // "kein Hoster gefunden".
  if (seiteGleich(view.webContents.getURL(), adresse)) {
    if (view.webContents.isLoading() && !(await warteAufSeite(view))) return null;
  } else {
    if (!(await seiteLaden(view, adresse))) return null;
  }
  // Steht davor eine Abfrage des Wachdienstes, muss sie beantwortet werden -
  // und dafuer muss man sie sehen.
  if (!gueltig()) return null;
  if (direktModus(adresse) && await menschentorErkennen(view)) {
    if (optionen.still) return null;
    const geloest = await menschentorLoesenLassen(provider, view, { gueltig });
    if (!geloest) return null;
  }
  return view;
}

/**
 * Die Staffeln und Folgen einer Serie.
 *
 * Gelesen wird die Staffelseite, nicht die Folgenseite: auf der Folgenseite
 * steht die Liste nicht vollstaendig, und vor allem steht dort nicht, welche
 * Nummern nur Hinweise auf eine Doppelfolge sind (siehe uebersichtSkript in
 * seitendaten.js). Gemerkt wird sie zehn Minuten - eine Staffel bekommt nicht
 * waehrend des Schauens neue Folgen, und jeder Folgenwechsel wuerde die Seite
 * sonst neu laden.
 */
async function folgenlisteLesen(provider, adresse, optionen = {}) {
  // Bei einer Folgenadresse die Staffelseite darueber, sonst die Adresse
  // selbst: wer eine Serie oeffnet, steht schon auf der Seite mit der Liste.
  const staffelUrl = nachschub.staffelSeiteUrl(adresse)
    || (episodeIdentity(adresse) ? "" : String(adresse || ""));
  if (!providerModel.isHttpUrl(staffelUrl)) return null;
  const schluessel = `${provider.id}|${staffelUrl}`;
  const gemerkt = folgenSpeicher.get(schluessel);
  if (!optionen.frisch && gemerkt && Date.now() - gemerkt.zeit < FOLGEN_FRISCHE_MS) {
    return gemerkt.stand;
  }

  let stand = null;
  try {
    // Solange der eigene Player laeuft, liest eine eigene leichte Ansicht die
    // Staffel. So bleibt die aktive Provider-View bei der laufenden Folge und
    // ihre Navigations-, Watchparty- und Metadaten-Horcher springen nicht an.
    const eigeneView = spielerLauf && isLiveView(spielerView)
      ? folgenWerkbankHolen(provider)
      : null;
    stand = await werkbankLesen(provider, staffelUrl,
      (view) => view.webContents.executeJavaScript(seitendaten.uebersichtSkript(), true),
      optionen.gueltig, eigeneView, optionen);
  } catch {
    return gemerkt?.stand || null;
  }
  if (!stand || !Array.isArray(stand.folgen) || !stand.folgen.length) {
    return gemerkt?.stand || null;
  }
  folgenSpeicher.set(schluessel, { stand, zeit: Date.now() });
  return stand;
}



// Die reine Auskunft: was liegt hinter dieser Folge? Sie spielt nichts ab und
// ist deshalb das, was sich gefahrlos aus der Oberflaeche heraus fragen laesst.
ipcMain.handle("direkt:quelle", async () => {
  const provider = activeProvider();
  if (!provider || !activeView) return { ok: false, grund: "Kein Titel geöffnet" };
  return direktQuelleFuerAnsicht(provider, activeView);
});

/* ------------------------------------------------------------- Der Player
 *
 * Eine eigene Ansicht mit einer eigenen Seite (renderer/spieler.html), die
 * genau ein Video zeigt. Sie liegt ueber der Anbieteransicht, nicht an ihrer
 * Stelle: die Folgenseite bleibt geladen, und damit bleibt alles, was an ihr
 * haengt - die Adresse, unter der der Fortschritt verbucht wird, die Angaben
 * der Seite, der Link zur naechsten Folge.
 *
 * Eigene Sitzung, und zwar aus einem Grund: die Auslieferung der Hoster prueft
 * den Referer. Die Adresse, die im Player laeuft, liefert nackt abgerufen ein
 * 403. Also traegt jede Anfrage dieser Ansicht die Kopfzeilen, die
 * direktlauf.js zurueckgegeben hat. Ein zweiter Horcher auf der Sitzung der
 * Anbieter waere dafuer der falsche Ort - dort haengt der Werbefilter, und
 * beide haetten nichts miteinander zu tun.
 */

const SPIELER_PARTITION = "persist:elfix-spieler";

let spielerSession = null;
let spielerView = null;
/** Was gerade laeuft: Anbieter, Folgenadresse, Quelle, Titel. */
let spielerLauf = null;
let spielerUpscalingStatus = null;
let spielerRtx = null;
// Anime4K auch fuer Animation auf Serien-/Film-Anbietern. Dieselben lokal
// zugeordneten Genres wie auf der Titelkarte; kein Netzabruf beim Start.
function spielerUpscalingAnimation() {
  if (!spielerLauf) return false;
  if (typeof spielerLauf.upscalingAnimation === "boolean") return spielerLauf.upscalingAnimation;
  let animation = false;
  try { animation = /^\/anime\//i.test(new URL(spielerLauf.url || "").pathname); } catch { /* keine Folge */ }
  if (!animation) {
    try {
      const titel = cleanBaseMediaTitle(spielerLauf.titel || "", spielerLauf.url);
      const genres = lauf.titelAnzeige(titel, spielerLauf.url).genres;
      animation = genres.some(genre => /^(?:anime|animation|animationsfilm|animationsserie|zeichentrick|zeichentrickfilm|zeichentrickserie)$/i.test(String(genre).trim()));
      if (!animation && !genres.length) animation = lauf.animeSerieImCache(titel, spielerLauf.url);
    } catch { /* optionale Metadaten duerfen den Playerstart nicht verhindern */ }
  }
  // Der RTX-Framepfad fragt die Methode ebenfalls ab. Dort nicht fuer jedes
  // Bild erneut Titel und Metadaten aufloesen.
  spielerLauf.upscalingAnimation = animation;
  return animation;
}
function spielerUpscalingMethodeBestimmen(methode) {
  if (methode !== "auto") return ["animejanai", "realesrgan", "rtx", "anime4k"].includes(methode) ? methode : "fsr1";
  return spielerUpscalingAnimation() ? "animejanai" : "realesrgan";
}

function spielerUpscalingVerfahren() {
  return spielerLauf?.upscalingPlan?.verfahren ?? spielerUpscalingMethodeBestimmen(settings.playback?.videoUpscalingMethod);
}

function spielerUpscalingAktiv() {
  return spielerLauf?.upscalingPlan?.an ?? (settings.playback?.videoUpscaling === true && (spielerUpscalingVerfahren() !== "rtx"
    || settings.playback?.rtxVideoLicense === "2024-02-23"));
}

/** Auf dem ersten vollständigen Wiedergabeauftrag und bei bewusster Bedienung. */
function spielerUpscalingPlanSetzen() {
  if (!spielerLauf) return;
  const playback = settings.playback || {};
  const methodeWahl = playback.videoUpscalingMethod || "auto";
  const verfahren = spielerUpscalingMethodeBestimmen(methodeWahl);
  spielerLauf.upscalingPlan = Object.freeze({
    methodeWahl, verfahren, anime: spielerUpscalingAnimation(),
    an: playback.videoUpscaling === true && (verfahren !== "rtx" || playback.rtxVideoLicense === "2024-02-23"),
    ziel: playback.videoUpscalingResolution,
    stufe: methodeWahl === "auto" ? playback.autoSd || "auto" : settings.hochrechner?.stufe || "balanced",
    linien: settings.hochrechner?.linien !== false,
    rtxQualitaet: playback.rtxVideoQuality || 2
  });
}

function spielerUpscalingMetadatenAktualisieren() {
  if (spielerLauf && !spielerLauf.upscalingPlan) delete spielerLauf.upscalingAnimation;
}
function spielerRtxStop() {
  const vorher = spielerRtx;
  spielerRtx = null;
  vorher?.stop();
}
app.once("will-quit", spielerRtxStop);

ipcMain.on("spieler:rtx-stop", (ereignis, id) => {
  if (vomSpieler(ereignis) && spielerLauf && id === spielerLauf.id) spielerRtxStop();
});
ipcMain.handle("spieler:rtx-bild", async (ereignis, id, bild) => {
  const methode = spielerUpscalingVerfahren();
  if (!vomSpieler(ereignis) || !spielerLauf || id !== spielerLauf.id || !spielerUpscalingAktiv()
    || methode !== "rtx" || !spielerView) return { ok: false, grund: "rtx-inaktiv" };
  if (!bild || !(bild.pixel instanceof ArrayBuffer) || bild.pixel.byteLength > 33554432) return { ok: false, grund: "rtx-ungueltiges-bild" };
  if (!spielerRtx) {
    const { sharedTexture } = require("electron");
    spielerRtx = require("./rtx-video").erstellen({
      verzeichnis: app.isPackaged ? path.join(process.resourcesPath, "rtx-video") : path.join(__dirname, "../build/rtx-video"),
      datenVerzeichnis: path.join(app.getPath("userData"), "rtx-video"), sharedTexture
    });
  }
  return spielerRtx.bild({ pixel: Buffer.from(bild.pixel), width: bild.width, height: bild.height,
    outputWidth: bild.outputWidth, outputHeight: bild.outputHeight,
    generation: bild.generation, frameId: bild.frameId, quality: spielerLauf.upscalingPlan?.rtxQualitaet ?? settings.playback?.rtxVideoQuality,
    webContents: spielerView.webContents });
});

function videoUpscalingStand() {
  if (settings.playback?.videoUpscaling !== true) return { text: "Ausgeschaltet", zustand: "aus" };
  if (!spielerUpscalingAktiv()) return { text: "Für RTX Video bitte zunächst die NVIDIA-Lizenzbedingungen akzeptieren.", zustand: "bereit" };
  if (!spielerLauf || !spielerUpscalingStatus) {
    return { text: "Eingeschaltet – bereit für ein Video im ELFIX-Player.", zustand: "bereit" };
  }
  const stand = spielerUpscalingStatus;
  return { text: videoUpscalingStatus.text(stand), zustand: stand.zustand };
}

function videoUpscalingStandSenden() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("settings:video-upscaling-status", videoUpscalingStand());
  }
}

ipcMain.handle("settings:video-upscaling-status", () => videoUpscalingStand());
// Die Methode laesst sich seit 10.12.2026 auch oben im Player waehlen ("man
// soll oben auch die Upscaling-Methode auswaehlen koennen"). Ohne `methode`
// bleibt die gespeicherte - so rufen die bisherigen Wege weiter auf.
const SPIELER_UPSCALING_METHODEN = ["auto", "animejanai", "realesrgan", "anime4k", "fsr1", "rtx"];
ipcMain.handle("spieler:upscaling-setzen", (ereignis, id, an, aufloesung, methode) => {
  if (!vomSpieler(ereignis) || !spielerLauf || id !== spielerLauf.id || typeof an !== "boolean") return { ok: false };
  if (aufloesung !== 1440 && aufloesung !== 2160 && aufloesung !== "auto") return { ok: false };
  if (methode !== undefined && !SPIELER_UPSCALING_METHODEN.includes(methode)) return { ok: false };
  const methodeVorher = settings.playback?.videoUpscalingMethod;
  const methodeWahl = methode ?? methodeVorher ?? "auto";
  if (an && methodeWahl === "rtx"
    && settings.playback?.rtxVideoLicense !== "2024-02-23") return { ok: false, grund: "rtx-lizenz" };
  const zielGeaendert = settings.playback?.videoUpscalingResolution !== aufloesung;
  if (!an) {
    spielerLauf.hochrechnerAnfrage?.abbrechen?.();
    spielerLauf.hochrechnerAnfrage = null;
  }
  settings.playback = { ...(settings.playback || {}), videoUpscaling: an, videoUpscalingGewaehlt: true,
    videoUpscalingResolution: aufloesung, videoUpscalingMethod: methodeWahl };
  spielerUpscalingPlanSetzen();
  saveSettings();
  if (!an || zielGeaendert) spielerRtxStop();
  if (spielerHochrechner && !desktopAnimeJaNai()) spielerHochrechnerRuhen();
  spielerUpscalingStatus = null;
  meldeEinstellungen();
  // AnimeJaNai neu gewaehlt oder abgewaehlt: den Hochrechner starten bzw. ruhen lassen.
  if (methode !== undefined && methode !== methodeVorher) syncHochrechner({ laden: true });
  spielerView.webContents.send("spieler:upscaling", spielerUpscalingAktiv(), spielerUpscalingVerfahren(), aufloesung,
    settings.playback?.videoUpscalingMethod || "auto");
  videoUpscalingStandSenden();
  return { ok: true, an: spielerUpscalingAktiv(), verfahren: spielerUpscalingVerfahren(), aufloesung,
    methodeWahl: settings.playback?.videoUpscalingMethod || "auto" };
});
ipcMain.handle("settings:rtx-license-open", async () => {
  const verzeichnis = app.isPackaged ? path.join(process.resourcesPath, "rtx-video") : path.join(__dirname, "../build/rtx-video");
  const datei = path.join(verzeichnis, "NVIDIA_RTX_Video_SDK_License.pdf");
  if (!fs.existsSync(datei)) return { ok: false };
  return { ok: !(await shell.openPath(datei)) };
});
ipcMain.on("spieler:upscaling-status", (_event, id, stand) => {
  if (!spielerLauf || id !== spielerLauf.id || !stand || typeof stand !== "object") return;
  if (!["aus", "aktiv", "bereit", "nicht-noetig", "nicht-verfuegbar"].includes(stand.zustand)) return;
  spielerUpscalingStatus = { zustand: stand.zustand, grund: String(stand.grund || "").slice(0, 220),
    verfahren: ["rtx", "anime4k", "animejanai", "realesrgan"].includes(stand.verfahren) ? stand.verfahren : "fsr1" };
  videoUpscalingStandSenden();
});
let spielerAuftragId = 0;
/** Die Kopfzeilen, unter denen die laufende Quelle geholt werden darf. */
let spielerKopfzeilen = null;
let spielerMiniAktiv = false;
let spielerMiniVorbereitung = false;
let spielerAutoMiniAusstehend = null;
const SPIELER_CF_MAX_RETRIES = 1;
const spielerCfVersuche = new Map();
const spielerCfErfolgGemeldet = new Set();
const spielerCfWeiterhinGemeldet = new Set();
let spielerCfPruefung = null;

function spielerCfAbbrechen() {
  spielerCfPruefung?.controller.abort();
  spielerCfPruefung = null;
}

function spielerStreamAntwort(details) {
  const lauf = spielerLauf;
  if (!lauf || !spielerCfVersuche.has(lauf.id) || spielerCfErfolgGemeldet.has(lauf.id)) return;
  const status = Number(details.status);
  const typ = details.zustand?.type || details.responseType || "Other";
  const expected = details.expected || "stream";
  const body = String(details.body || "");
  const contentType = cfSession.header(details.headers, "content-type").toLowerCase();
  const contentLength = Number(cfSession.header(details.headers, "content-length") || 0);
  const typPasst = expected === "hls" ? typ === "HLS" && body.trim().length > 0
    : expected === "dash" ? typ === "DASH" && body.trim().length > 0
      : expected === "mp4" ? typ === "MP4"
        || (typ === "Other" && /octet-stream/.test(contentType) && contentLength > 0)
        : !["Challenge", "HTML", "JSON"].includes(typ)
          && status !== 204 && status !== 205
          && (body.length > 0 || contentLength > 0 || /^(?:video|audio)\//.test(contentType));
  if (!(status >= 200 && status < 300) || details.zustand?.unexpectedHtml || !typPasst) return;
  spielerCfErfolgGemeldet.add(lauf.id);
  cfCookieNamen(browserSession, details.finalUrl || details.url).then((cookieNames) => {
    if (spielerLauf?.id !== lauf.id) return;
    cfLog("stream request succeeded", { ...details, cookieNames });
  });
}

function spielerStreamChallenge(details) {
  const lauf = spielerLauf;
  const provider = spielerAnbieter();
  if (!lauf || !provider || !browserSession || !providerModel.isHttpUrl(details?.url)) return;
  if (spielerCfPruefung?.id === lauf.id) return;
  const versuche = spielerCfVersuche.get(lauf.id) || 0;
  if (versuche >= SPIELER_CF_MAX_RETRIES) {
    if (!spielerCfWeiterhinGemeldet.has(lauf.id)) {
      spielerCfWeiterhinGemeldet.add(lauf.id);
      cfCookieNamen(browserSession, details.finalUrl || details.url).then((cookieNames) => {
        cfLog("stream request still challenged", { ...details, cookieNames });
      });
      sendToast("Die Stream-Bestätigung ist weiterhin ungültig");
    }
    return;
  }

  spielerCfVersuche.set(lauf.id, versuche + 1);
  const controller = new AbortController();
  const taktGueltig = Number(spielerTakt?.at) > 0;
  const stelleBeimFehler = Number(spielerTakt?.stelle);
  const rundeWartetNoch = typeof spielerTakt?.rundeWarten === "boolean"
    ? spielerTakt.rundeWarten : Boolean(lauf.rundeWarten);
  const pruefung = { id: lauf.id, controller,
    stelle: Number.isFinite(stelleBeimFehler) && stelleBeimFehler >= 0 ? stelleBeimFehler : lauf.startzeit,
    weiterlaufen: taktGueltig ? Boolean(spielerTakt?.laeuft) : !lauf.vorladen && !rundeWartetNoch,
    // Der Renderer kennt als einzige Stelle exakt, ob syncstart die Schranke
    // bereits aufgehoben hat. Ein Takt allein ist in der Runde kein Beleg.
    rundeWarten: rundeWartetNoch };
  spielerCfPruefung = pruefung;
  const referer = cfSession.header(details.requestHeaders, "referer") || spielerKopfzeilen?.referer || "";
  const origin = cfSession.header(details.requestHeaders, "origin") || spielerKopfzeilen?.origin || "";
  Promise.resolve().then(async () => {
    const ok = await cfAdresseVerifizieren(provider, { ...details, referer, origin }, controller.signal);
    if (!ok || controller.signal.aborted || spielerLauf?.id !== lauf.id || !isLiveView(spielerView)) return;
    cfLog("retrying original request", { ...details,
      cookieNames: await cfCookieNamen(browserSession, details.finalUrl || details.url), referer, origin });
    // Derselbe Auftrag startet HLS/MP4 neu. Raum, Position, Player-View und
    // Miniplayer-Zustand bleiben dabei unveraendert.
    const wiederholung = spielerAuftrag();
    wiederholung.startzeit = pruefung.stelle;
    wiederholung.sitzungsRetry = { weiterlaufen: pruefung.weiterlaufen };
    wiederholung.rundeWarten = pruefung.rundeWarten;
    spielerView.webContents.send("spieler:auftrag", wiederholung);
  }).catch(() => {}).finally(() => {
    if (spielerCfPruefung === pruefung) spielerCfPruefung = null;
  });
}

function spielerSessionHolen() {
  if (spielerSession) return spielerSession;
  spielerSession = session.fromPartition(SPIELER_PARTITION, { cache: true });
  // Die lokale Playerseite bleibt in ihrer isolierten Partition. Ihre
  // HTTP-Anfragen werden jedoch ueber dieselbe persistente Netzsitzung wie
  // Provideransicht und Aufloeser geschickt, damit deren Cookies gelten.
  spielerNetz.einrichten(spielerSession, browserSession || spielerSession, {
    onChallenge: spielerStreamChallenge,
    onResponse: spielerStreamAntwort,
    quellenpuffer: () => spielerHochrechner && spielerHochrechner.lauf === spielerLauf
      ? hochrechner?.sitzungen.get(spielerHochrechner.id)?.puffer : null,
    // Der Strom des eigenen Hochrechners: nur mit dem Ausweis dieses Prozesses.
    requestHeaders: (request) => (hochrechner && spielerHochrechnerAdresse(request?.url)
      ? { "x-elfix-zugang": hochrechner.lokalZugang } : spielerKopfzeilen || {})
  });
  dynexVideo.beobachten(spielerSession);
  spielerSession.webRequest.onBeforeSendHeaders((details, callback) => {
    // Die eigene Seite kommt von der Platte und braucht nichts davon.
    if (!spielerKopfzeilen || !/^https?:/i.test(details.url || "")) {
      callback({ requestHeaders: details.requestHeaders });
      return;
    }
    callback({
      requestHeaders: {
        ...details.requestHeaders,
        Referer: spielerKopfzeilen.referer,
        Origin: spielerKopfzeilen.origin,
        "User-Agent": spielerKopfzeilen["user-agent"]
      }
    });
  });
  return spielerSession;
}

function spielerMiniBehalten() {
  return Boolean(spielerMiniAktiv && spielerLauf && isLiveView(spielerView));
}

/** Der eigene Player ist das, was gerade zu sehen ist - nicht der Mini-Player. */
function spielerImVordergrund() {
  return Boolean(spielerLauf && isLiveView(spielerView) && !spielerMiniAktiv);
}

/**
 * Zurueck aus dem Mini-Player: die Werkbank wieder als aktive Ansicht fuehren.
 *
 * Fuers Stoebern waehrend des Mini-Players gibt enterHomeMode() activeView und
 * activeProviderId bewusst ab - vorne liegt die Oberflaeche, der Player laeuft
 * im kleinen Fenster weiter. Wer zurueckkommt, sieht wieder den Player, und
 * daran haengt mehr als die Anzeige: Vollbild, F11, Zurueck und das Pausieren
 * fragen alle nach der aktiven Ansicht. Ohne diese Rueckgabe blieb nach dem
 * ersten Mini-Player-Lauf der Vollbildknopf des Players still.
 *
 * Nur, solange niemand sonst eine Ansicht gewaehlt hat: wer waehrend des
 * Mini-Players etwas anderes aufgemacht hat, behaelt das.
 */
function werkbankNachMiniZurueck() {
  if (activeView || !spielerLauf) return;
  const view = providerViews.get(spielerLauf.providerId);
  if (!isLiveView(view)) return;
  activeProviderId = spielerLauf.providerId;
  activeView = view;
}

async function spielerBeimMinimieren() {
  if (spielerMiniAktiv || spielerMiniVorbereitung || spielerAutoMiniAusstehend) return;
  const fenster = mainWindow;
  const view = spielerView;
  const auftrag = spielerLauf;
  if (auftrag && isLiveView(view)) {
    // Erst im Renderer entscheiden: dessen Videozustand ist aktueller als der
    // zuletzt gemeldete Takt. Die User-Geste erlaubt Chromium den PiP-Aufruf.
    const anfrage = {};
    spielerAutoMiniAusstehend = anfrage;
    let erfolgreich = false;
    try {
      erfolgreich = await view.webContents.executeJavaScript("miniAutomatisch()", true) === true;
    } catch { /* Nicht jeder Grafiktreiber erlaubt PiP. */ }
    finally { if (spielerAutoMiniAusstehend === anfrage) spielerAutoMiniAusstehend = null; }
    if (view !== spielerView || auftrag !== spielerLauf || erfolgreich || spielerMiniAktiv) return;
  }
  if (mainWindow === fenster && fenster && !fenster.isDestroyed() && fenster.isMinimized()
    && settings.playback.pauseOnMinimize && !spielerMiniAktiv && !spielerMiniVorbereitung) {
    pauseActivePlayback(true);
  }
}

/** Der Platz des Players - derselbe wie der der Anbieteransicht. */
function spielerLageSetzen() {
  if (!spielerView || !mainWindow || mainWindow.isDestroyed()) return;
  spielerView.setVisible(!spielerMiniAktiv && !spielerVerdeckt());
  if (spielerMiniAktiv || spielerVerdeckt()) return;
  const size = mainWindow.getContentSize();
  if (isContentFullscreen) {
    spielerView.setBounds({ x: 0, y: 0, width: size[0], height: size[1] });
    anbieterSeitenAnsicht.anordnen();
    return;
  }
  spielerView.setBounds({
    x: clamp(browserBounds.x, 0, size[0]),
    y: clamp(browserBounds.y, 0, size[1]),
    width: clamp(browserBounds.width, 1, size[0]),
    height: clamp(browserBounds.height, 1, size[1])
  });
  anbieterSeitenAnsicht.anordnen();
}

/** Den Vollbildwunsch erst einloesen, wenn der eigene Player wirklich spielt. */
function direktVollbildAnwenden(optionen = {}) {
  if (!optionen.fullscreen || optionen.laden || optionen.auswahl || optionen.vorladen) return;
  if (!spielerLauf?.quelle?.adresse) return;
  if (!isContentFullscreen) enterContentFullscreen();
  spielerLageSetzen();
}

/**
 * Was gerade laeuft, in einem Stueck.
 *
 * Der Auftrag entsteht an drei Stellen - beim Aufmachen, beim Folgenwechsel und
 * beim Hosterwechsel - und muss jedes Mal derselbe sein. Also entsteht er hier
 * und nur hier.
 */
function spielerLaufSetzen(provider, url, ergebnis, optionen = {}) {
  const vorherigeId = spielerLauf?.id;
  const gleicherTitel = spielerLauf?.providerId === provider.id && normalizeFavoriteUrl(spielerLauf.url) === normalizeFavoriteUrl(url);
  const upscalingPlan = gleicherTitel ? spielerLauf.upscalingPlan : null;
  spielerCfAbbrechen();
  if (vorherigeId) {
    spielerCfVersuche.delete(vorherigeId);
    spielerCfErfolgGemeldet.delete(vorherigeId);
    spielerCfWeiterhinGemeldet.delete(vorherigeId);
  }
  geraeteWiedergabeMelden("", "", null);
  const passend = favorites.filter((favorite) => favorite.providerId === provider?.id
    && normalizeFavoriteUrl(favorite.url) === normalizeFavoriteUrl(url));
  const eintrag = passend.find((favorite) => favorite.id === activeFavoriteId)
    || passend.find((favorite) => !favorite.watchpartyRoom);

  spielerKopfzeilen = ergebnis.kopfzeilen;
  spielerLetzterStand = null;
  spielerTakt = { stelle: 0, laeuft: false, puffert: false, rundeWarten: null, at: 0 };
  spielerUpscalingStatus = null;
  spielerRtxStop();
  if (spielerHochrechner || spielerLauf?.hochrechnerAnfrage) spielerHochrechnerBeenden();
  spielerLauf = {
    id: ++spielerAuftragId,
    providerId: provider.id,
    url,
    upscalingPlan,
    quelle: ergebnis.quelle,
    hoster: ergebnis.hoster || "",
    link: ergebnis.link || "",
    hosterliste: Array.isArray(ergebnis.hosterliste) ? ergebnis.hosterliste : [],
    titel: naechsteFolgeLabel(provider, url),
    // Die gespeicherte Stelle gilt fuer die Folge. Wer den Hoster wechselt,
    // will nicht an den Anfang, sondern dorthin, wo er gerade war - deshalb
    // darf der Aufrufer sie vorgeben.
    startzeit: Number.isFinite(optionen.startzeit)
      ? Math.max(0, optionen.startzeit)
      : sanitizePositiveNumber(eintrag?.currentTime || eintrag?.position),
    // Der Player ohne Video: er zeigt die Folgenliste und wartet auf eine Wahl.
    auswahl: Boolean(optionen.auswahl),
    // Der Player vor dem Video: er steht schon da, waehrend noch aufgeloest
    // wird.
    laden: Boolean(optionen.laden),
    // Die Folge liegt bereit, laeuft aber nicht: die Liste bleibt offen, und
    // gestartet wird erst auf Knopfdruck. Siehe ersteFolgeVorladen().
    vorladen: Boolean(optionen.vorladen),
    /*
     * Der Player geht in eine Folge auf, die in einer Runde live laeuft - und
     * nicht, weil die Runde ihn geschickt hat. Dann kuendigt er nichts an,
     * sondern fragt, was gilt (watchpartyZustandUebernehmen). Bis die Antwort
     * da ist, wartet er wie bei einer Schranke: sein Losspielen waere sonst
     * ein Play an die Runde, und die haelt daraufhin alle an.
     */
    rundeUebernehmen: Boolean(optionen.rundeUebernehmen),
    rundeWarten: Boolean(optionen.rundeWarten || optionen.rundeUebernehmen)
  };
  return spielerLauf;
}

/**
 * Der Auftrag, wie die Seite ihn bekommt.
 *
 * Die Folgenliste kommt bewusst *nicht* mit: sie braucht einen Seitenaufruf,
 * und der Player soll nicht auf sie warten, bevor das erste Bild steht. Er
 * fragt sie nach, wenn jemand die Folgenliste aufklappt.
 */

// Geteilte Wiedereinstiege sind kein persoenlicher Gesehen-Nachweis.
function spoilerAbgeschlosseneFolgen(url) {
  const folgen = new Map();
  const zurueckgenommen = new Set();
  for (const item of favorites) {
    if (!istGleicheSerie(item.url, url)) continue;
    for (const episode of item.completedEpisodes || []) {
      const key = spoilerschutz.episodenSchluessel(episode);
      if (key) folgen.set(key, episode);
    }
    // Ein ausdruecklich entfernter Haken ueberstimmt die Belege anderer
    // lokaler Eintraege derselben Serie.
    for (const episode of item.unwatchedEpisodes || []) {
      const key = spoilerschutz.episodenSchluessel(episode);
      if (key) zurueckgenommen.add(key);
    }
  }
  for (const key of zurueckgenommen) folgen.delete(key);
  return [...folgen.values()];
}

/**
 * Eine Folge von Hand als gesehen setzen oder die Markierung zuruecknehmen.
 *
 * Der Verlauf kann nur belegen, was ELFIX selbst mitbekommen hat. Wer eine
 * Serie vorher woanders geschaut hat, hat davon keine einzige Zeile - und ohne
 * diesen Weg bliebe seine halbe Staffel dauerhaft "Noch nicht gesehen".
 * Gespeichert wird in denselben `completedEpisodes`, aus denen auch der Player
 * liest; `manual` haelt nur fest, woher der Eintrag kommt.
 */
function spoilerFolgenMarkieren(url, folgen, an) {
  const passende = favorites.filter((item) => istGleicheSerie(item.url, url));
  if (!passende.length) return false;
  const ziel = passende[0];
  let geaendert = false;
  for (const folge of Array.isArray(folgen) ? folgen : []) {
    const staffel = sanitizePositiveNumber(folge?.season ?? folge?.staffel);
    const nummer = sanitizePositiveNumber(folge?.episode ?? folge?.folge);
    const key = spoilerschutz.episodenSchluessel({ season: staffel, episode: nummer });
    if (!key) continue;
    const passt = (wert) => spoilerschutz.episodenSchluessel(wert) === key;
    for (const item of passende) {
      const vorher = (item.unwatchedEpisodes || []).length;
      item.unwatchedEpisodes = (item.unwatchedEpisodes || []).filter((wert) => !passt(wert));
      if (item.unwatchedEpisodes.length !== vorher) geaendert = true;
      if (!item.unwatchedEpisodes.length) delete item.unwatchedEpisodes;
    }
    if (an) {
      if (passende.some((item) => (item.completedEpisodes || []).some(passt))) continue;
      ziel.completedEpisodes = [...(ziel.completedEpisodes || []), {
        key: `${taste.urlSchluessel(ziel.url)}:s${staffel}:e${nummer}`,
        season: staffel,
        episode: nummer,
        url: "",
        manual: true,
        completedAt: new Date().toISOString()
      }].slice(-500);
      geaendert = true;
      continue;
    }
    for (const item of passende) {
      const vorher = (item.completedEpisodes || []).length;
      item.completedEpisodes = (item.completedEpisodes || []).filter((wert) => !passt(wert));
      if (item.completedEpisodes.length !== vorher) geaendert = true;
    }
    // Der Verlauf bleibt, wie er ist - er ist ein Protokoll und wird nicht
    // umgeschrieben. Die Ruecknahme steht deshalb als eigener Vermerk daneben.
    ziel.unwatchedEpisodes = [...(ziel.unwatchedEpisodes || []),
      { season: staffel, episode: nummer }].slice(-500);
    geaendert = true;
  }
  return geaendert;
}
function spoilerOptionen(provider, url) {
  const key = watchpartyLiveKeyForUrl(url);
  const room = watchpartyRaumForUrl(url);
  const raum = spoilerRaumStaende.get(room + "|" + key);
  return { ...settings.playback?.spoilerProtection,
    completedEpisodes: spoilerAbgeschlosseneFolgen(url), roomActive: Boolean(key && room),
    roomMemberCompletions: raum?.known
      ? [{ completedEpisodes: (raum.completed || []).map(pair => ({ season: pair[0], episode: pair[1] })) }] : [null]
  };
}
function spoilerAbschluesseMelden() {
  const url = spielerLauf?.url || activeView?.webContents?.getURL() || "";
  const activeKey = watchpartyLiveKeyForUrl(url);
  const activeRoom = watchpartyRaumForUrl(url);
  for (const item of watchpartyShared || []) {
    if (!item.joined || !watchparty.spoilerMelden) continue;
    const key = item.room + "|" + item.key;
    const teilen = settings.playback?.spoilerProtection?.shareWatchedWithRoom === true
      && activeKey === item.key && activeRoom === item.room;
    if (!teilen && !spoilerGesendet.has(key)) continue;
    const completed = teilen ? spoilerAbgeschlosseneFolgen(item.url).map(e => [e.season, e.episode]) : null;
    const json = JSON.stringify(completed);
    if (spoilerGesendet.get(key) === json) continue;
    if (watchparty.spoilerMelden(item.key, completed, item.room)) {
      if (teilen) spoilerGesendet.set(key, json); else spoilerGesendet.delete(key);
    }
  }
}
function spielerSpoilerTitel() {
  if (!spielerLauf) return "";
  return spoilerschutz.folgeVerbergen({ ...spoilerOptionen(spielerAnbieter(), spielerLauf.url), episode: episodeIdentity(spielerLauf.url) })
    ? "" : spielerLauf.folgentitel || "";
}
function spielerSpoilerNaechste() {
  const next = spielerLauf?.naechste;
  if (!next) return null;
  const episode = episodeIdentity(next.url);
  const sichtbar = spoilerschutz.folgeVerbergen({ ...spoilerOptionen(spielerAnbieter(), spielerLauf.url), episode })
    ? { ...next, beschriftung: episode ? ('Staffel ' + episode.season + ' · Folge ' + episode.episode) : "Nächste Folge" } : next;
  // Dass Filler ausgelassen werden, verraet nichts ueber die Handlung - und
  // ohne den Hinweis saehe "S7 F19" nach einem Fehler aus, wenn F16 laeuft.
  const anzahl = Number(next.uebersprungen) || 0;
  return anzahl > 0
    ? { ...sichtbar, beschriftung: `${sichtbar.beschriftung} (${anzahl} Filler übersprungen)` }
    : sichtbar;
}
function spielerSpoilerAktualisieren() {
  if (!spielerLauf || !spielerView || spielerView.webContents.isDestroyed()) return;
  const daten = { naechste: spielerSpoilerNaechste(), folgentitel: spielerSpoilerTitel(),
    regel: spoilerOptionen(spielerAnbieter(), spielerLauf.url) };
  const key = JSON.stringify(daten);
  if (spielerLauf.spoilerStand === key) return;
  spielerLauf.spoilerStand = key;
  spielerView.webContents.send("spieler:spoiler", daten);
}

function spielerAuftrag() {
  if (!spielerLauf) return null;
  if (spielerLauf.quelle?.adresse && !spielerLauf.laden && !spielerLauf.auswahl && !spielerLauf.upscalingPlan) spielerUpscalingPlanSetzen();
  const plan = spielerLauf.upscalingPlan;
  const runde = spielerRunde();
  return {
    id: spielerLauf.id,
    url: spielerLauf.url,
    adresse: spielerLauf.quelle.adresse,
    typ: spielerLauf.quelle.typ,
    titel: spielerLauf.titel,
    folgentitel: spielerSpoilerTitel(),
    hoster: spielerLauf.hoster,
    link: spielerLauf.link,
    stufe: spielerLauf.quelle.hoehe ? `${spielerLauf.quelle.hoehe}p` : "",
    startzeit: spielerLauf.startzeit,
    hosterliste: spielerLauf.hosterliste.map((eintrag) => ({
      adresse: eintrag.adresse,
      hoster: eintrag.hoster,
      sprache: eintrag.sprache,
      // Das Wort zur Fassung, und zwar dasselbe wie ueberall sonst in ELFIX.
      // `fassung.bezeichnung` ist die eine Stelle, die entscheidet, wie eine
      // Fassung heisst - ein zweites Vokabular im Player waeren zwei
      // Wahrheiten in einer App. Ohne das stand dort "Fassung 1".
      fassung: fassung.bezeichnung(eintrag.spracheRoh || eintrag.sprache)
        || String(eintrag.spracheRoh || eintrag.sprache || ""),
      sichtbar: eintrag.sichtbar
    })),
    naechste: spielerSpoilerNaechste(),
    /*
     * Wie lange bis zur naechsten Folge - und ob ueberhaupt.
     *
     * Entschieden wird das nicht im Player, sondern von `autoplayZaehler`:
     * derselben Funktion, die es schon fuer den Knopf in der Anbieterseite
     * entschieden hat. Sie kennt beide Wege zu "gar nicht": die Einstellung
     * "Nächste Folge von selbst starten" (gilt dauerhaft) und "Danach
     * aufhören" (gilt fuer diese eine Folge). Null heisst: kein Zaehler, nur
     * der Knopf.
     *
     * Der Player zaehlte vorher immer und ohne zu fragen - wer Autoplay
     * abgeschaltet hatte, bekam es trotzdem, und "Danach aufhören" war ganz
     * ohne Wirkung.
     */
    weiterZaehler: spielerZaehler(),
    schlafmodus: settings.playback?.schlafmodus !== false,
    // Ab wann der Knopf zur naechsten Folge ueberhaupt dasteht. Dieselbe
    // Schwelle wie am alten Knopf in der Anbieterseite - die Zahl steht an
    // einer Stelle, damit beide Wege nicht auseinanderlaufen.
    weiterAbProzent: NEXT_EPISODE_PROMPT_PERCENT,
    skipSegments: settings.playback?.skipSegments !== false,
    elfixIntro: settings.playback?.elfixIntro !== false,
    videoUpscaling: spielerUpscalingAktiv(),
    ton: settings.ton || tonNormalisieren({}),
    videoUpscalingMethod: spielerUpscalingVerfahren(),
    // Was gewaehlt ist (auch "auto"), fuer die Methodenwahl oben im Player.
    videoUpscalingMethodWahl: plan?.methodeWahl ?? (settings.playback?.videoUpscalingMethod || "auto"),
    videoUpscalingResolution: plan?.ziel ?? settings.playback?.videoUpscalingResolution,
    queueAktiv: spielerQueueAktiv(),
    untertitel: untertitelwahl.normalisieren(settings.playback?.untertitel),
    // Laeuft zu dieser Folge eine Runde, schickt der Player seinen Takt und
    // meldet seine Taten. Ohne Runde waere beides Arbeit ohne Empfaenger.
    runde: Boolean(runde),
    rundeKontext: runde ? `${runde.raum}|${runde.key}` : "",
    // Und was in dieser Runde eingestellt ist: das Tempo gilt fuer alle, und
    // stellen darf es nur der Host.
    rundeTempo: spielerRundenEinstellung().tempo,
    rundeHost: spielerRundenEinstellung().binHost,
    fillerUeberspringen: spielerFillerEinstellung().fillerUeberspringen,
    rundeFillerVerfuegbar: spielerFillerEinstellung().rundeFillerVerfuegbar,
    auswahl: Boolean(spielerLauf.auswahl),
    laden: Boolean(spielerLauf.laden),
    vorladen: Boolean(spielerLauf.vorladen),
    rundeWarten: Boolean(spielerLauf.rundeWarten)
  };
}

/**
 * Die naechste Folge nachtragen - im Hintergrund.
 *
 * Sie steht in der Staffelliste, und die will geholt werden. Das darf dauern;
 * gebraucht wird sie erst am Ende der Folge. Deshalb laeuft es nebenher und
 * schickt nach, statt den Start aufzuhalten.
 */
async function spielerNaechsteNachtragen(provider, url) {
  const lauf = spielerLauf;
  if (!lauf || lauf.url !== url) return;
  const anfrage = lauf.naechsteAnfrage = (lauf.naechsteAnfrage || 0) + 1;
  const fillerStand = spielerFillerEinstellung();
  const gueltig = () => spielerLauf === lauf && lauf.naechsteAnfrage === anfrage
    && spielerFillerSignatur() === fillerStand.signatur;
  const ergebnis = await naechsteFolgeErmitteln(provider, url, fillerStand.fillerUeberspringen, gueltig);
  if (!ergebnis || !gueltig()) return;
  const { naechste, uebersprungen, stand } = ergebnis;
  const kennung = episodeIdentity(url);
  spielerLauf.naechste = naechste
    ? { url: naechste.url, beschriftung: direktfolgen.beschriftung(naechste), uebersprungen }
    : null;

  /*
   * Der Name der laufenden Folge - er steht in derselben Liste.
   *
   * Oben im Player stand bisher nur "Serie · Staffel 4 Folge 13". Wie die
   * Folge heisst, wusste die Liste im Folgen-Kasten, der Kopf aber nicht. Es
   * kostet nichts, ihn hier mitzunehmen: die Liste wird ohnehin geholt.
   */
  const laufend = (stand?.folgen || [])
    .find((eintrag) => direktfolgen.istLaufende(eintrag, kennung));
  spielerLauf.folgentitel = String(laufend?.titel || "");

  if (fillerStand.runde && fillerStand.rundeFillerVerfuegbar) {
    const runde = spielerRunde();
    const eintrag = watchpartyEintrag(runde.key, runde.raum);
    if (eintrag?.hostId && eintrag.hostId === eintrag.myId) {
      watchparty.naechsteMelden(runde.key, {
        fromEpisodeId: kennung ? `s${kennung.season}e${kennung.episode}` : "",
        url: naechste?.url || "", beschriftung: naechste ? direktfolgen.beschriftung(naechste) : "",
        uebersprungen, fillerVersion: fillerStand.fillerVersion, fehler: ergebnis.fehler || ""
      }, runde.raum);
    } else {
      // Gast-Cache und private Einstellungen entscheiden niemals das Raumziel.
      spielerLauf.naechste = spielerNaechsteAusRaum(eintrag);
    }
  }

  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:naechste", spielerSpoilerNaechste(), spielerSpoilerTitel());
  }
}

/** Dieselbe Folgen- und Fillerregel fuer eigenen Player und Anbieter-Fallback. */
async function naechsteFolgeErmitteln(provider, url, fillerWeg, gueltig) {
  const roh = await folgenlisteLesen(provider, url, { gueltig }).catch(() => null);
  if (!gueltig()) return;
  if (!roh) return { fehler: "source-unavailable" };
  const kennung = episodeIdentity(url);
  /*
   * Filler ueberspringen. Gemessen am 2.12.2026: in Bleach und Black Clover
   * hat die Runde jede reine Filler-Folge von Hand ausgelassen - 50 bei
   * Bleach, 14 bei Black Clover, keine einzige Kanon-Folge dabei. Die
   * Einordnung kommt von AnimeFillerList; ist die nicht da, bleibt alles wie
   * immer (anreichern gibt den Stand dann unveraendert zurueck).
   */
  const auslassen = fillerWeg ? direktfolgen.istFiller : null;
  const mitFiller = async (liste, adresse) => (fillerWeg && liste
    ? animeFillerClientHolen().anreichern(liste, { url: adresse }).catch(() => liste)
    : liste);
  const stand = await mitFiller(roh, url);
  if (!gueltig()) return;
  let naechste = direktfolgen.naechste(stand, kennung, { auslassen });
  let uebersprungen = fillerWeg ? direktfolgen.fillerDazwischen(stand, kennung, naechste) : 0;
  if (!naechste && kennung) {
    const staffeln = (stand?.staffeln || []).filter((staffel) => staffel.staffel > kennung.season)
      .sort((links, rechts) => links.staffel - rechts.staffel);
    for (const staffel of staffeln) {
      const weitere = await mitFiller(await folgenlisteLesen(provider, staffel.url, { gueltig }).catch(() => null), staffel.url);
      if (!gueltig()) return;
      if (!weitere) return { fehler: "source-unavailable" };
      const spielbare = direktfolgen.geordnet(weitere?.folgen).filter(direktfolgen.spielbar);
      naechste = spielbare.find((eintrag) => !auslassen || !auslassen(eintrag)) || null;
      if (auslassen) {
        const bis = naechste ? spielbare.indexOf(naechste) : spielbare.length;
        uebersprungen += spielbare.slice(0, bis).filter(auslassen).length;
      }
      if (naechste) break;
    }
  }
  if (naechste && uebersprungen > 0) {
    console.log(`[ELFIX DIREKT] ${uebersprungen} Filler-Folge(n) uebersprungen, weiter mit ${direktfolgen.beschriftung(naechste)}`);
  }
  return { naechste, uebersprungen, stand };
}

/**
 * Den Player aufmachen.
 *
 * Erst laden, dann einhaengen - sonst blitzt die leere Ansicht durch. Den
 * Auftrag bekommt die Seite nicht beim Laden, sondern wenn sie sich meldet:
 * eine Seite, die noch nicht steht, kann ihn nicht annehmen.
 *
 * Laeuft schon einer, wird er nicht neu gebaut. Eine neue Ansicht je Folge
 * hiesse: schwarzes Bild, neuer Prozess, neues Laden der Seite - bei jedem
 * Folgenwechsel. Der Player kann eine neue Quelle annehmen, also bekommt er
 * eine.
 */
async function direktSpielerOeffnen(provider, url, ergebnis, optionen = {}) {
  if (optionen.signal?.aborted || (optionen.istAktuell && !optionen.istAktuell())) return false;
  if (!mainWindow || mainWindow.isDestroyed()) return false;

  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerLaufSetzen(provider, url, ergebnis, optionen);
    spielerView.webContents.send("spieler:auftrag", spielerAuftrag());
    spielerVorbereitungSenden();
    spielerVorbereitungQuelleBereit();
    // Derselbe Player bleibt ueber Folgen-, Titel- und Hosterwechsel hinweg
    // offen. Seine erste Chatabfrage lief aber nur beim Laden der Seite. Nach
    // einem neuen Auftrag muss deshalb auch der aktuelle Raumzustand folgen;
    // sonst bleibt dort der Chat der vorherigen Runde stehen oder ein neuer
    // Raum erscheint bis zur naechsten zufaelligen Relaymeldung als inaktiv.
    sendSpielerChatStatus();
    direktVollbildAnwenden(optionen);
    // Die Kopfzeile der Oberflaeche richtet sich nach dem, was offen ist. Der
    // Folgenwechsel im laufenden Player ist fuer sie sonst unsichtbar.
    sendActiveState();
    if (!optionen.laden && !optionen.auswahl) spielerNaechsteNachtragen(provider, url).catch(() => {});
    return true;
  }

  spielerLaufSetzen(provider, url, ergebnis, optionen);

  const view = new WebContentsView({
    webPreferences: {
      session: spielerSessionHolen(),
      preload: path.join(__dirname, "spieler-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Medien-CORS behandelt spieler-netz gezielt in dieser eigenen Sitzung.
      webSecurity: true,
      autoplayPolicy: "no-user-gesture-required",
      backgroundThrottling: false
    }
  });
  // Diese Ansicht bleibt bei ihrer eigenen lokalen Playerdatei.
  ipcSchutz.lokaleNavigation(view.webContents, path.join(__dirname, "renderer", "spieler.html"));
  view.setBackgroundColor(VIEW_BACKGROUND_COLOR);
  spielerView = view;

  // Der eigene Player ist ebenfalls eine eigene View. Ohne diesen Horcher
  // erreicht Escape nur renderer/spieler.js und wird dort als "Player zu"
  // verstanden. Im Vollbild blieb dadurch isContentFullscreen gesetzt, die
  // Oberflaeche blieb ausgeblendet und nach dem Schliessen war alles schwarz.
  // Hier nimmt zuerst dieselbe Weiche wie bei Fenster und Anbieteransicht die
  // Taste an sich: Vollbild aus, Player bleibt offen. Ausserhalb des Vollbilds
  // geht Escape weiter an den Player und schliesst ihn wie bisher.
  view.webContents.on("before-input-event", (event, input) => {
    if (tastenkuerzel(input)) event.preventDefault();
  });

  // Was der Player ueber Play, Pause und ihre Herkunft sagt, gehoert ins
  // Protokoll des Hauptprozesses: dort steht die andere Haelfte derselben
  // Kette, und erst zusammen beantworten sie die Frage, wer angehalten hat.
  // Nur diese Zeilen - der Rest bleibt in der Konsole des Players.
  view.webContents.on("console-message", (...args) => {
    const nachricht = typeof args[0] === "object" && args[0] !== null && "message" in args[0]
      ? args[0].message
      : args[1];
    const text = String(nachricht || "");
    if (text.startsWith("[WATCHPARTY]")) console.log(`${text} (player)`);
  });

  // Waehrend der eigene Player laeuft, hat die Seite dahinter zu schweigen.
  // Sie ist nicht zu sehen, aber ein Werbevideo im Hintergrund waere zu hoeren.
  if (isLiveView(activeView)) activeView.webContents.setAudioMuted(true);
  // Und wer die Folge verlaesst, verlaesst auch den Player: was er zeigt,
  // gehoert zu der Seite, die gerade weggeht.
  if (isLiveView(activeView)) {
    activeView.webContents.once("will-navigate", () => {
      if (!spielerMiniBehalten()) direktSpielerSchliessen("navigation");
    });
  }

  await view.webContents.loadFile(path.join(__dirname, "renderer", "spieler.html")).catch(error => {
    console.error(`[ELFIX DIREKT] Playerseite laden: ${error?.stack || error}`);
  });
  if (spielerView !== view || optionen.signal?.aborted) return false;
  mainWindow.contentView.addChildView(view);
  spielerLageSetzen();
  direktVollbildAnwenden(optionen);
  // Jetzt steht der Player wirklich - erst ab hier darf die Oberflaeche ihre
  // Kopfzeile danach ausrichten (und nicht schon beim Setzen des Auftrags,
  // wo es diese Ansicht noch gar nicht gibt).
  sendActiveState();
  view.webContents.focus();
  if (!optionen.laden && !optionen.auswahl) spielerNaechsteNachtragen(provider, url).catch(() => {});
  return true;
}

/** Zu. Ohne laufenden Player kostet das nichts. */
function direktSpielerSchliessen(grund = "") {
  spielerWiederherstellungAbbrechen();
  spielerLadeSchranke = null;
  spielerVorbereitungsAnzeige = null;
  direktLaden.abort();
  spielerCfAbbrechen();
  if (!spielerView) {
    folgenWerkbaenkeSchliessen();
    return;
  }
  geraeteWiedergabeMelden("", "", null);
  const view = spielerView;
  spielerView = null;
  spielerMiniAktiv = false;
  spielerMiniVorbereitung = false;
  optionaleCachesNachMiniPlanen();
  spielerLauf?.hochrechnerAnfrage?.abbrechen?.();
  spielerLauf = null;
  spielerLetzterStand = null;
  folgenWerkbaenkeSchliessen();
  spielerUpscalingStatus = null;
  videoUpscalingStandSenden();
  spielerRtxStop();
  spielerHochrechnerBeenden();
  spielerVorratBeenden();
  // Auch der Takt: sonst traegt die naechste Runde noch die Stelle der letzten
  // Folge, bis der erste neue Takt kommt.
  spielerTakt = { stelle: 0, laeuft: false, puffert: false, at: 0 };
  spielerKopfzeilen = null;
  spielerCfVersuche.clear();
  spielerCfErfolgGemeldet.clear();
  spielerCfWeiterhinGemeldet.clear();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.contentView.removeChildView(view);
  try {
    view.webContents.close();
  } catch {
    // Schon zu.
  }
  if (isLiveView(activeView)) activeView.webContents.setAudioMuted(false);
  // Und die Kopfzeile wieder ohne ihn.
  sendActiveState();
  if (grund && grund !== "neustart") console.log(`[ELFIX DIREKT] Player zu (${grund})`);
}

ipcMain.on("spieler:bereit", (ereignis) => {
  if (!spielerLauf || !spielerView || ereignis.sender !== spielerView.webContents) return;
  ereignis.sender.send("spieler:auftrag", spielerAuftrag());
  spielerVorbereitungSenden();
  spielerVorbereitungQuelleBereit();
  sendSpielerChatStatus();
  ereignis.sender.send("spieler:voice-duck", sprachchatDuckAktiv);
});

ipcMain.handle("spieler:voice-open", (ereignis) => {
  const runde = vomSpieler(ereignis) && spielerRunde();
  return runde ? sprachchatOeffnen(runde.raum) : { ok: false, error: "Du bist gerade in keiner Watchparty." };
});

ipcMain.handle("spieler:chat-status", (ereignis) => vomSpieler(ereignis)
  ? spielerChatStatus() : { active: false, connected: false, room: "", messages: [] });

// Der Player schickt nur seine Auftragsnummer und die gemessene Laufzeit.
// URLs/IDs werden ausschliesslich aus dem eigenen aktuellen Auftrag ermittelt.
let skipsegmenteClient = null;
function skipClient() {
  if (!skipsegmenteClient) skipsegmenteClient = skipsegmente.erstellen({
    holen: (url, optionen) => net.fetch(url, optionen),
    laden: () => JSON.parse(fs.readFileSync(SKIPSEGMENTE_FILE, "utf8")),
    speichern: (daten) => {
      ensureDataDir();
      ablage.sicherSchreiben(SKIPSEGMENTE_FILE, JSON.stringify(daten));
    }
  });
  return skipsegmenteClient;
}

/* AnimeFillerList ist Zusatzwissen, niemals eine Voraussetzung zum Abspielen. */
let animeFillerClient = null;
function animeFillerClientHolen() {
  if (!animeFillerClient) animeFillerClient = animeFiller.erstellen({
    holen: (url, optionen) => net.fetch(url, optionen),
    laden: () => JSON.parse(fs.readFileSync(ANIME_FILLER_FILE, "utf8")),
    speichern: (daten) => {
      ensureDataDir();
      ablage.sicherSchreiben(ANIME_FILLER_FILE, JSON.stringify(daten));
    }
  });
  return animeFillerClient;
}

function spielerFolgenSicht(stand, provider, url) {
  const liste = direktfolgen.fuerPlayer(stand, episodeIdentity(url));
  return liste ? {
    ...liste,
    spoilerRegel: { ...settings.playback?.spoilerProtection },
    folgen: spoilerschutz.protectEpisodes(liste.folgen, spoilerOptionen(provider, url))
  } : null;
}

async function spielerGesamtFolgen(stand, provider, url, ziel, lauf, ereignis) {
  const staffel = Number(stand?.offeneStaffel);
  if (!Number.isSafeInteger(staffel) || staffel <= 0 || spielerLauf !== lauf
    || !providerModel.isHttpUrl(url) || !providerModel.isHttpUrl(ziel)) return stand;
  const serie = serienKennungAusUrl(url);
  const zielUrl = new URL(ziel);
  const zielSerie = serienKennungAusUrl(zielUrl.href);
  if (!serie || !zielSerie || serie !== zielSerie || new URL(url).host !== zielUrl.host) return stand;
  const zielIdentitaet = episodeIdentity(zielUrl.href);
  if (zielIdentitaet && zielIdentitaet.season !== staffel) return stand;
  const gueltig = () => spielerLauf === lauf && vomSpieler(ereignis);
  return direktfolgen.gesamtFolgenErmitteln(stand, { season: staffel }, async (vorherigeStaffel) => {
    if (!gueltig() || !providerModel.isHttpUrl(vorherigeStaffel?.url)) return null;
    const adresse = new URL(vorherigeStaffel.url);
    if (adresse.host !== zielUrl.host || serienKennungAusUrl(adresse.href) !== serie) return null;
    return folgenlisteLesen(provider, adresse.href, { gueltig, still: true });
  }, gueltig);
}

// Ein MAL-Eintrag kann beim Anbieter in mehrere Staffeln geteilt sein. Nur
// vollstaendige Listen bis zu seiner belegten Gesamtzahl erlauben den Offset.
// Das laeuft nach dem Videostart auf der vorhandenen separaten Folgen-Werkbank.
async function spielerSkipStaffeln(aktuell, kontext, gueltig) {
  const gesamt = kontext.malFolgenGesamt;
  if (kontext.art !== "anime" || !kontext.ids?.mal || kontext.malEpisode
    || kontext.season <= 1 || !Number.isSafeInteger(gesamt) || gesamt <= 0 || gesamt > 10000
    || !gueltig()) return [];
  const provider = spielerAnbieter();
  const serie = serienKennungAusUrl(aktuell.url);
  if (!provider || !serie) return [];
  const stand = await folgenlisteLesen(provider, aktuell.url, { gueltig, still: true }).catch(() => null);
  if (!gueltig() || !Array.isArray(stand?.staffeln)) return [];
  const staffeln = stand.staffeln.filter(s => Number.isSafeInteger(s?.staffel) && s.staffel > 0)
    .sort((a, b) => a.staffel - b.staffel);
  const listen = [];
  let anzahl = 0;
  for (const staffel of staffeln) {
    if (!gueltig() || listen.length >= 60 || staffel.staffel !== listen.length + 1
      || !providerModel.isHttpUrl(staffel.url) || serienKennungAusUrl(staffel.url) !== serie) return [];
    const gelesen = stand.offeneStaffel === staffel.staffel ? stand
      : await folgenlisteLesen(provider, staffel.url, { gueltig, still: true }).catch(() => null);
    if (!gueltig() || gelesen?.offeneStaffel !== staffel.staffel
      || !Array.isArray(gelesen.folgen) || !gelesen.folgen.length) return [];
    listen.push(gelesen);
    anzahl += gelesen.folgen.length;
    if (anzahl >= gesamt) return anzahl === gesamt ? listen : [];
  }
  return [];
}

async function spielerSkipLesen(ereignis, id, dauer) {
  if (!vomSpieler(ereignis) || id !== spielerLauf.id || settings.playback?.skipSegments === false
    || typeof dauer !== "number" || !Number.isFinite(dauer) || dauer <= 0 || dauer > 86400) return [];
  const aktuell = spielerLauf;
  const gueltig = () => spielerLauf === aktuell && vomSpieler(ereignis)
    && settings.playback?.skipSegments !== false;
  try {
    const name = cleanBaseMediaTitle(aktuell.titel, aktuell.url);
    let kontext = await lauf.skipKontext(name, aktuell.url);
    if (!gueltig() || !kontext) return [];
    if (kontext.art === "anime" && !kontext.malEpisode && kontext.season > 1) {
      const staffelListen = await spielerSkipStaffeln(aktuell, kontext, gueltig);
      if (!gueltig()) return [];
      if (staffelListen.length) kontext = await lauf.skipKontext(name, aktuell.url, { staffelListen });
      if (!gueltig() || !kontext) return [];
    }
    const segmente = await skipClient().lesen({ ...kontext, duration: dauer });
    return gueltig() ? segmente : [];
  } catch { return []; }
}
ipcMain.handle("spieler:skip-segmente", spielerSkipLesen);
ipcMain.on("spieler:untertitel", (ereignis, id, vorgabe) => {
  if (!vomSpieler(ereignis) || id !== spielerLauf.id) return;
  settings.playback.untertitel = untertitelwahl.normalisieren(vorgabe);
  saveSettings();
});
ipcMain.handle("spieler:chat-senden", (ereignis, text) => {
  if (!vomSpieler(ereignis)) return { ok: false, error: "Kein aktiver Player." };
  const runde = spielerRunde();
  if (!runde) return { ok: false, error: "Du bist gerade in keiner Watchparty." };
  const zeile = typeof text === "string" ? text.trim() : "";
  if (!zeile || zeile.length > 500) return { ok: false, error: "Eine Nachricht darf 1 bis 500 Zeichen haben." };
  const ok = watchparty.chatSenden(runde.key, zeile, runde.raum);
  return { ok, error: ok ? "" : "Keine Verbindung. Deine Nachricht wurde nicht gesendet." };
});

function spielerChatStatus() {
  const runde = spielerRunde();
  const room = runde?.raum || "";
  return {
    active: Boolean(runde), room,
    connected: Boolean(room && watchparty.status().rooms.some(eintrag => eintrag.room === room && eintrag.connected)),
    messages: room ? (watchpartyChatNachrichten.get(room) || []) : []
  };
}

function sendSpielerChatStatus() {
  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:chat", { type: "status", ...spielerChatStatus() });
  }
}

/**
 * Der Stand aus dem eigenen Player - verbucht wie jeder andere auch.
 *
 * Dieselbe Rechnung, dieselbe Ablage, derselbe Rueckblick: fuer den Fortschritt
 * einer Folge ist es ohne Belang, ob sie im Rahmen des Hosters lief oder hier.
 * Verbucht wird unter der Adresse der Folgenseite, denn die ist die Folge - die
 * Adresse der Quelle gilt nur fuer eine Stunde und gehoert in keinen Eintrag.
 */
ipcMain.on("spieler:stand", (ereignis, stand) => {
  if (!spielerLauf || !spielerView || ereignis.sender !== spielerView.webContents) return;
  if (stand?.auftragId !== spielerLauf.id) return;
  // Fuer die Fernbedienung: sie braucht Stelle und Dauer auch ausserhalb einer
  // Watchparty, und `spieler:takt` laeuft nur in einer Runde.
  spielerLetzterStand = {
    stelle: sanitizePositiveNumber(stand?.stelle),
    dauer: sanitizePositiveNumber(stand?.dauer),
    laeuft: Boolean(stand?.laeuft) && !stand?.beendet,
    stumm: Boolean(stand?.stumm),
    at: Date.now()
  };
  geraeteWiedergabeMelden(spielerLauf.url, spielerLauf.titel, {
    currentTime: stand?.stelle, duration: stand?.dauer,
    paused: !stand?.laeuft, ended: Boolean(stand?.beendet)
  });
  fernStandMelden().catch(() => {});
  const provider = enabledProviders().find((item) => item.id === spielerLauf.providerId);
  if (!provider) return;

  const stelle = sanitizePositiveNumber(stand?.stelle);
  const dauer = sanitizePositiveNumber(stand?.dauer);
  if (!dauer) return;

  const prozent = mediaProgressPercent(stelle, dauer);
  const eintrag = recordMediaActivity(provider, spielerLauf.url, {
    currentTime: stelle,
    position: stelle,
    duration: dauer,
    watchedSeconds: sanitizePositiveNumber(stand?.gelaufen),
    progress: prozent,
    completed: Boolean(stand?.beendet) || prozent >= COMPLETED_PROGRESS_PERCENT,
    // Die naechste Folge, wie der Player sie kennt - samt ausgelassener
    // Filler. Ohne sie rueckte der Eintrag stur auf Folge + 1 vor, und
    // "Weiterschauen" stuende auf genau dem Filler, den der Player
    // uebersprungen haette.
    nextUrl: spielerLauf.naechste?.url || ""
  }, {
    label: stand?.beendet ? "Abgeschlossen" : undefined,
    updateFavoriteUrl: false
  });
  if (!eintrag) return;
  sitzungMelden(provider, spielerLauf.url, eintrag, {
    currentTime: stelle,
    duration: dauer,
    playedSeconds: sanitizePositiveNumber(stand?.gelaufen),
    ended: Boolean(stand?.beendet)
  });
});

ipcMain.on("spieler:fehler", (ereignis, text, auftragId) => {
  if (!spielerView || ereignis.sender !== spielerView.webContents) return;
  if (auftragId !== undefined && auftragId !== spielerLauf?.id) return;
  console.log(`[ELFIX DIREKT] Player meldet: ${String(text || "").slice(0, 200)}`);
  if (spielerLauf) spielerLauf.gestoert = true;
  spielerVorbereitungMelden("error", "Das Video konnte nicht geladen werden.");
});

ipcMain.on("spieler:schliessen", (ereignis, grund) => {
  if (!spielerView || ereignis.sender !== spielerView.webContents) return;
  direktSpielerSchliessen(String(grund || "knopf"));
  // Hinter dem Player liegt im Direktbetrieb nichts, was man ansehen koennte -
  // nur eine Werkbank. Also zurueck in die eigene Oberflaeche.
  if (direktModus()) direktZurueckZurOberflaeche("").catch(() => {});
});

ipcMain.on("spieler:vollbild", (ereignis) => {
  if (!spielerView || ereignis.sender !== spielerView.webContents) return;
  if (isContentFullscreen) leaveContentFullscreen();
  else enterContentFullscreen();
  spielerLageSetzen();
});
ipcMain.on("spieler:mini-status", (ereignis, aktiv, vorbereitung = false) => {
  if (!vomSpieler(ereignis)) return;
  if (aktiv === true && vorbereitung === true) {
    spielerMiniVorbereitung = true;
    return;
  }
  const warMini = spielerMiniAktiv;
  spielerMiniVorbereitung = false;
  spielerMiniAktiv = aktiv === true;
  if (spielerMiniAktiv && !warMini) {
    if (isContentFullscreen) {
      if (mainWindow?.isMinimized()) {
        // setFullScreen(false) stellt ein minimiertes Windows-Fenster wieder
        // her. Erst bei der bewussten Rueckkehr die Navigation freigeben.
        const fenster = mainWindow;
        fenster.once("restore", () => {
          if (mainWindow === fenster && !fenster.isDestroyed() && spielerMiniAktiv
            && isContentFullscreen) leaveContentFullscreen();
        });
      } else leaveContentFullscreen();
    }
    enterHomeMode().catch(() => {});
    mainWindow?.webContents.send("app:zeige-start");
  } else if (!spielerMiniAktiv) {
    optionaleCachesNachMiniPlanen();
    if (warMini) {
      // Erst die Ansicht zurueckholen, dann den Vorhang wegnehmen: der Vorhang
      // richtet die Ansicht wieder ein, die er verdeckt hat.
      werkbankNachMiniZurueck();
      setOverlayOpen("shell", false);
      if (mainWindow?.isMinimized() && settings.playback.pauseOnMinimize) pauseActivePlayback(true);
      // Und die Oberflaeche erfaehrt, dass wieder eine Seite offen ist - sonst
      // bliebe ihr Stand der des Stoeberns.
      sendActiveState();
    }
  }
  spielerLageSetzen();
});

/**
 * Der Knopf: aufloesen und, wenn etwas da ist, abspielen.
 *
 * Zwei Antworten reichen der Oberflaeche - es laeuft, oder es laeuft nicht und
 * warum. Der Weg dazwischen steht im Protokoll.
 */
/**
 * Eine Folge spielen - der eine Weg, den alles nimmt.
 *
 * Knopf, Folgenwechsel, Hosterwechsel und der Weg aus der Oberflaeche enden
 * hier. Die Schritte sind immer dieselben: die Werkbank auf die Folgenseite
 * stellen, die Quelle aufloesen, den Player damit versorgen.
 */
async function direktFolgeSpielen(provider, url, optionen = {}) {
  if (!provider || !providerModel.isHttpUrl(url)) {
    return { ok: false, grund: "Kein Titel geöffnet" };
  }
  url = watchpartyAdresseFuerProvider(provider, url);
  merkeGeoeffneteFolge(url);

  const signal = optionen.signal || direktAuftragBeginnen();
  const abgebrochen = () => signal.aborted || (optionen.istAktuell && !optionen.istAktuell());
  if (abgebrochen()) return { ok: false, abgebrochen: true };
  // Die Wahl gilt sofort, auch wenn der neue Hoster erst eine Bestaetigung
  // braucht. Sonst spielt die alte Folge weiter und ihr Auftrag verhindert
  // danach die Uebernahme der freigegebenen Quelle der neuen Folge.
  if (spielerLauf && !optionen.vorladen && (optionen.neuLaden
    || spielerLauf.providerId !== provider.id || !seiteGleich(spielerLauf.url, url))) {
    const offen = await direktSpielerOeffnen(provider, url, {
      ok: true, quelle: { adresse: "", typ: "", hoehe: 0 }, kopfzeilen: null,
      hoster: "", link: "", hosterliste: []
    }, { ...optionen, signal, laden: true, auswahl: false });
    if (abgebrochen()) return { ok: false, abgebrochen: true };
    if (!offen) return { ok: false, grund: "Player ließ sich nicht öffnen" };
  }
  const anbieterVersuch = direktFallbackStarten(provider, url, signal, optionen);
  const gelesen = optionen.links?.length
    ? { view: getProviderView(provider), links: optionen.links }
    : await werkbankLesen(provider, url, async (view) => ({
      view, links: await direktLinksLesen(provider, view, url)
    }), () => !abgebrochen());
  if (abgebrochen()) return { ok: false, abgebrochen: true };
  const view = gelesen?.view;
  if (!view) return { ok: false, grund: "Die Folgenseite lädt nicht" };
  if (spielerLauf?.laden && !spielerLauf.quelle?.adresse
    && spielerLauf.providerId === provider.id && seiteGleich(spielerLauf.url, url)) {
    // Derselbe Ladeauftrag bleibt fuer einen schon offenen Bestaetigungs-
    // handschlag gueltig; nur die Kacheln dieser neuen Folge kommen hinzu.
    spielerLauf.hosterliste = gelesen.links || [];
  }

  // In einer Runde gilt die Fassung der Runde - und zwar von der ersten
  // Sekunde an, nicht erst nach einem Wechsel.
  //
  // Ohne das startete jeder mit seiner gelernten Fassung, und der Abgleich
  // richtete danach zwei verschiedene Dateien aufeinander aus. Gemessen an
  // einer Folge bei Vidmoly: zwei Fassungen derselben Folge sind 1371 und 1376
  // Sekunden lang - dieselbe Stelle ist dort nicht dasselbe Bild, und keine
  // Sync-Rechnung der Welt bringt das zusammen.
  //
  // Eine ausdrueckliche Wahl sticht: wer im Player selbst eine Fassung
  // anklickt, meint sie auch (und meldet sie als Host gleich weiter).
  const rundenFassung = optionen.hosterLink || optionen.hosterWahl
    ? null
    : rundenFassungFuer(url);
  const rundenLink = rundenFassung
    ? linkFuerFassung(gelesen.links, rundenFassung.fassung, rundenFassung.hoster)
    : null;
  if (rundenLink) {
    console.log(`[ELFIX WATCHPARTY] Start in der Fassung der Runde: `
      + `${fassungsname(rundenLink)} (${rundenLink.hoster || "?"})`);
  }

  const quellenOptionen = {
    anbieterVersuch,
    nurDieser: optionen.hosterLink || "",
    hosterWahl: optionen.hosterWahl,
    signal,
    seite: url,
    // Schon gelesene Kacheln werden weitergereicht statt neu geholt.
    //
    // Das war der Grund, warum "Weiterschauen" in der Auswahl endete:
    // `direktUebernehmen` liest die Kacheln (gemessen: 12), oeffnet damit den
    // Player - und danach las `direktQuelleFuerAnsicht` dieselbe Seite noch
    // einmal. Zu diesem Zeitpunkt liegt der Player davor, das Skript kommt
    // nicht mehr durch, und heraus kam "Kein Hoster auf der Seite". Ein
    // zweiter Lesevorgang war ohnehin nur verlorene Zeit.
    links: gelesen.links
  };
  let ergebnis = rundenLink
    ? await direktQuelleFuerAnsicht(provider, view, { ...quellenOptionen, nurDieser: rundenLink.adresse })
    : await direktQuelleFuerAnsicht(provider, view, quellenOptionen);
  if (abgebrochen()) return { ok: false, abgebrochen: true };
  if (!ergebnis.ok && rundenLink && !ergebnis.abgebrochen && !/^Bestätigung/.test(ergebnis.grund || "")) {
    const sprache = fassungsname(rundenLink).trim().toLowerCase();
    const passt = link => fassungsname(link).trim().toLowerCase() === sprache;
    const andere = gelesen.links.filter(link => link.adresse !== rundenLink.adresse && passt(link));
    if (andere.length) {
      console.log(`[ELFIX WATCHPARTY] ${rundenLink.hoster} ohne Quelle – prüfe zuerst weitere Hoster für ${fassungsname(rundenLink)}`);
      ergebnis = await direktQuelleFuerAnsicht(provider, view, {
        ...quellenOptionen, links: andere
      });
      if (abgebrochen()) return { ok: false, abgebrochen: true };
      ergebnis = { ...ergebnis, hosterliste: gelesen.links };
    }
  }
  if (!ergebnis.ok) return { ...ergebnis, hosterliste: ergebnis.hosterliste || gelesen.links };
  direktFallbackErfolg(anbieterVersuch);

  // Ein Aufgehen auf Ansage der Runde (Schranke, Warteschlange) bringt seinen
  // Zustand schon mit; nur der eigene Einstieg muss fragen.
  const uebernehmen = !optionen.rundeWarten && !optionen.auswahl && !optionen.laden
    && Boolean(watchpartyLiveKeyForUrl(url) && watchpartyRaumForUrl(url));
  const offen = await direktSpielerOeffnen(provider, url, ergebnis,
    { ...optionen, signal, rundeUebernehmen: uebernehmen });
  if (!offen) return { ok: false, grund: "Player ließ sich nicht öffnen" };
  watchpartyZustandUebernehmen(url);
  return {
    ok: true,
    hoster: ergebnis.hoster,
    typ: ergebnis.quelle.typ,
    hoehe: ergebnis.quelle.hoehe
  };
}

/**
 * Wie lange ein frisch geoeffneter Player auf die Antwort der Runde wartet.
 *
 * Danach gehoert er wieder sich selbst. Das ist kein Startversuch auf Verdacht
 * - er bleibt stehen -, sondern das Ende des Wartens: ohne diese Frist saesse
 * jemand, dessen Runde gerade keinen Stand kennt, vor einem gesperrten
 * Play-Knopf.
 */
const RUNDE_UEBERNAHME_FRIST_MS = 6000;

/**
 * Was die Runde gerade tut, gilt auch fuer diesen frisch geoeffneten Player.
 *
 * Der gemeldete Fall: ein Geraet tritt einer laufenden Runde bei, sein Player
 * geht auf, spielt von selbst los - und meldet das als Play an die Runde. Fuer
 * das Relay ist ein Play eine Absicht: es haelt daraufhin alle an, verabredet
 * einen gemeinsamen Start und wartet auf die Bereitmeldungen. Ausgerechnet der
 * Beitretende kann die aber noch nicht geben, denn seine Quelle laedt gerade
 * erst. Nach fuenf Sekunden lief die Frist ab, und die ganze Runde stand.
 *
 * Ein Player, der in eine laufende Runde hineingeht, hat dort nichts
 * anzukuendigen. Er fragt: `abgleichen` holt den autoritativen Stand des Hosts
 * - Stelle *und* Laufzustand -, und der wird angewendet. Laeuft die Runde,
 * laeuft er mit; steht sie, bleibt er stehen.
 */
let spielerRundenUebernahme = null;
function watchpartyZustandUebernehmen(url) {
  const key = watchpartyLiveKeyForUrl(url);
  const raum = watchpartyRaumForUrl(url);
  if (!key || !raum || !spielerLauf?.rundeUebernehmen) return false;
  const lauf = spielerLauf;
  wpLog(`beitritt: frage den Zustand der Runde ab (raum=${raum})`);
  spielerRundenUebernahme = { lauf, key, raum };
  watchparty.abgleichen(key, raum);
  const frist = setTimeout(() => {
    if (spielerRundenUebernahme?.lauf !== lauf || spielerLauf !== lauf) return;
    spielerRundenUebernahme = null;
    // Keine Antwort: das Warten endet, der Player bleibt stehen und gehoert
    // wieder seinem Zuschauer. Ein Start auf Verdacht waere hier falsch - er
    // liefe womoeglich allein.
    wpLog("beitritt: keine Antwort der Runde - der Player wird freigegeben");
    spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false,
      springen: false, genau: false });
  }, RUNDE_UEBERNAHME_FRIST_MS);
  frist.unref?.();
  return true;
}

/* ------------------------------------------------------- Der Direktbetrieb
 *
 * Von hier an ist die Anbieterseite unsichtbar. Sie wird geladen, gelesen und
 * wieder verlassen - gesehen wird sie nicht mehr.
 *
 * Der Grund ist nicht Geschmack. Auf diesen Seiten liegt das Video unter
 * Werbeschichten, falschen Abspielknoepfen, Popups und Zaehlpixeln; ELFIX
 * verbringt seit Fassungen die halbe Arbeit damit, dagegen anzuraeumen. Was
 * gebraucht wird, sind zwei Dinge: die Liste der Folgen und die Adresse hinter
 * dem Hoster. Beides laesst sich lesen, ohne es herzuzeigen.
 *
 * Was der Zuschauer stattdessen sieht: den eigenen Player - mit Folgenliste,
 * Fassungs- und Hosterwahl, Intro-Knopf, Untertiteln und Watchparty. Und wo
 * gar keine Folge dahintersteht (Startseite, Katalog, Suche des Anbieters),
 * die eigene Oberflaeche von ELFIX, die dafuer laengst da ist.
 */

/**
 * Laeuft ELFIX im Direktbetrieb?
 *
 * Nicht auf YouTube. Dort gibt es keinen Hoster, hinter dem eine Adresse
 * liegt, sondern einen Player, der dazugehoert: Vorschlaege, Kommentare, die
 * eigene Runde, das Ueberspringen bezahlter Einschuebe - all das haengt an der
 * Seite selbst. Sie zu verstecken hiesse, YouTube abzuschaffen und nicht, es
 * zu verbessern.
 */
function tonNormalisieren(quelle = {}) {
  const ton = quelle && typeof quelle === "object" ? quelle : {};
  const start = Number(ton.start);
  return {
    angleichen: ton.angleichen !== false,
    nachtmodus: ton.nachtmodus === true,
    start: ton.start !== "zuletzt" && Number.isFinite(start) && start >= 0 && start <= 100 ? Math.round(start) : "zuletzt",
    boost: [125, 150, 200].includes(Number(ton.boost)) ? Number(ton.boost) : 100,
    ausgabe: typeof ton.ausgabe === "string" ? ton.ausgabe.slice(0, 200) : ""
  };
}

function direktModus(adresse = "") {
  if (settings.playback?.direktModus === false) return false;
  // Google und andere freie Seiten sind keine Anbieter: dort gibt es keine
  // Hosterkacheln, die Seite soll einfach sichtbar sein.
  if (adresse && folgenadresse.istFreieSeite(adresse)) return false;
  return !(adresse && youtube.istYoutubeUrl(adresse));
}

// Ein Eintrag wie "Google": keine Streaming-Seite. Dort greift nichts von ELFIX
// ausser dem Werbeblocker - kein Seitenschloss, kein Popup-Riegel, kein
// Verifizierungs-Beobachter, kein Direktbetrieb.
function istFreierAnbieter(provider) {
  return Boolean(provider) && folgenadresse.istFreieSeite(provider.startUrl || "")
    && !isStoProviderLike(provider) && !isAniWorldProvider(provider) && !isFilmoProvider(provider);
}

/**
 * Der Player ohne Video: die Auswahl.
 *
 * Wer eine Serie oeffnet, steht nicht in einer Folge - er sucht sich eine. Das
 * war bisher die Aufgabe der Anbieterseite. Jetzt macht es der Player: er geht
 * auf, zeigt die Folgenliste und wartet. Ein eigener Serienschirm daneben waere
 * dieselbe Liste ein zweites Mal.
 */
async function direktAuswahlOeffnen(provider, url, optionen = {}) {
  const leer = {
    ok: true,
    quelle: { adresse: "", typ: "", hoehe: 0 },
    kopfzeilen: null,
    hoster: "",
    link: "",
    hosterliste: optionen.hosterliste || []
  };
  const offen = await direktSpielerOeffnen(provider, url, leer, { ...optionen, startzeit: 0, auswahl: true });
  return offen ? { ok: true, auswahl: true } : { ok: false, grund: "Player ließ sich nicht öffnen" };
}

/**
 * Steht die Auswahl zu dieser Serie noch da?
 *
 * Das Vorladen dauert ein paar Sekunden, und in dieser Zeit kann laengst eine
 * Folge gewaehlt worden sein. Dann ist die vorgeladene erste Folge nicht mehr
 * gefragt - sie wuerde die laufende verdraengen.
 */
function auswahlNochOffen(url) {
  return Boolean(spielerLauf && spielerLauf.auswahl && spielerLauf.url === url);
}

/** Die erste spielbare Folge der Liste - niedrigste Staffel, niedrigste Nummer. */
function ersteFolgeAus(stand, url) {
  const liste = direktfolgen.geordnet(stand?.folgen).filter(direktfolgen.spielbar);
  return String(liste[0]?.url || "") || firstEpisodeUrl(String(url || ""));
}

/**
 * Die erste Folge bereitlegen, waehrend die Auswahl dasteht.
 *
 * Wer eine Serie zum ersten Mal aufmacht, waehlt seine Folge aus der Liste -
 * und wartet danach noch einmal: Seite laden, Hoster lesen, Quelle aufloesen.
 * Das sind dieselben Sekunden, die hier ungenutzt verstreichen, waehrend die
 * Liste offen dasteht. Also laeuft die Aufloesung schon los, und zwar fuer die
 * Folge, die fast immer gemeint ist - Staffel 1, Folge 1.
 *
 * Gespielt wird dabei nichts. Die Liste bleibt offen, das Video steht am
 * Anfang und wartet; wer eine andere Folge nimmt, wirft nur eine fertige
 * Aufloesung weg und keine begonnene Wiedergabe. Und wer wirklich mit Folge 1
 * anfaengt, drueckt auf Start und sieht sofort ein Bild.
 *
 * Laeuft nebenher: der Rueckweg des Aufrufers wartet nicht darauf.
 */
async function ersteFolgeVorladen(provider, url, stand, signal = direktLaden.signal) {
  const ziel = ersteFolgeAus(stand, url);
  if (!ziel || !providerModel.isHttpUrl(ziel) || !auswahlNochOffen(url)) return;
  // Dieselbe Seite: dann gibt es nichts vorzuladen - die Auswahl steht ja
  // gerade deshalb da, weil hier keine Quelle zu finden war.
  if (seiteGleich(ziel, url)) return;

  const gueltig = () => !signal.aborted && auswahlNochOffen(url);
  const gelesen = await werkbankLesen(provider, ziel, async (view) => ({
    view, links: await direktLinksLesen(provider, view, ziel)
  }), gueltig);
  if (!gelesen || !gueltig()) return;
  const ergebnis = await direktQuelleFuerAnsicht(provider, gelesen.view, { links: gelesen.links, seite: ziel, signal });
  if (!ergebnis.ok) {
    console.log(`[ELFIX DIREKT] Vorladen von ${kurzeUrl(ziel)} ohne Quelle (${ergebnis.grund})`);
    return;
  }
  if (!gueltig()) return;
  console.log(`[ELFIX DIREKT] erste Folge liegt bereit: ${kurzeUrl(ziel)} (${ergebnis.hoster})`);
  await direktSpielerOeffnen(provider, ziel, ergebnis, { startzeit: 0, vorladen: true, signal });
}

/**
 * Was nach einer Navigation geschieht - im Direktbetrieb.
 *
 * Drei Faelle, und alle drei enden sichtbar: eine Folge laeuft, eine Auswahl
 * steht da, oder die eigene Oberflaeche kommt zurueck. Was nicht passiert: ein
 * leerer schwarzer Bereich, hinter dem unsichtbar eine Anbieterseite steht.
 */
async function direktUebernehmen(provider, url, signal = direktAuftragBeginnen(), optionen = {}) {
  if (!direktModus(url) || !providerModel.isHttpUrl(url)) return;
  const anbieterVersuch = direktFallbackStarten(provider, url, signal, optionen);
  const links = await werkbankLesen(provider, url, (view) => direktLinksLesen(provider, view, url),
    () => !signal.aborted);
  if (signal.aborted) return;
  if (!links) {
    if (anbieterVersuch) {
      await direktAuswahlOeffnen(provider, url, { signal });
      return;
    }
    await direktZurueckZurOberflaeche("Die Seite des Anbieters lädt nicht");
    return;
  }

  // Entschieden wird an den Hosterkacheln und nicht an der Adresse.
  //
  // Eine Folge erkennt man an "/staffel-1/episode-3" - ein Film nicht. Der hat
  // keine Nummer, nur eine Seite mit Hostern darauf, und ginge er ueber die
  // Adresse, landete er bei "keine Folge gefunden" statt im Player. Wo Hoster
  // stehen, gibt es etwas zu spielen; das gilt fuer beides.
  // Welchen der drei Wege es nimmt, steht bisher nur im Ergebnis. Ohne diese
  // Zeile sieht "der Player zeigt die Auswahl" von aussen genauso aus wie
  // "die Quelle liess sich nicht lesen" - und beides hat verschiedene Gruende.
  console.log(`[ELFIX DIREKT] ${kurzeUrl(url)}: `
    + `${links.length} Hosterkachel(n)`);

  if (links.length) {
    // Erst den Player aufmachen, dann aufloesen. Die Aufloesung dauert ein paar
    // Sekunden - Weiterleitungen gehen, Quelle lesen -, und in dieser Zeit
    // stuende sonst eine leere dunkle Flaeche da, hinter der scheinbar nichts
    // passiert.
    await direktSpielerOeffnen(provider, url, {
      ok: true, quelle: { adresse: "", typ: "", hoehe: 0 }, kopfzeilen: null,
      hoster: "", link: "", hosterliste: links
    }, { laden: true, signal });
    if (signal.aborted) return;
    const ergebnis = await direktFolgeSpielen(provider, url, {
      links, signal, fullscreen: Boolean(optionen.fullscreen)
    });
    if (signal.aborted) return;
    if (ergebnis.ok) return;
    // Keine Quelle: dann wenigstens die Auswahl, dort steht auch die
    // Hosterwahl. Und wenn selbst die nicht zu lesen ist, die Oberflaeche.
    console.log(`[ELFIX DIREKT] keine Quelle (${ergebnis.grund}) - es bleibt bei der Auswahl`);
    if (anbieterVersuch && (!anbieterVersuch.hosterAktiv || anbieterVersuch.gezeigt) && spielerLauf?.laden && spielerLauf.providerId === provider.id && seiteGleich(spielerLauf.url, url)) {
      // Der aktuelle S.to-Auftrag kann schon auf die manuelle Freigabe
      // warten. Ein Ersatzauftrag derselben Folge wuerde deren Callback
      // veralten lassen, bevor der Nutzer auf Weiter druecken kann.
      sendToast(`Keine direkte Quelle: ${ergebnis.grund}`);
      return;
    }
    const auswahl = await direktAuswahlOeffnen(provider, url, { hosterliste: ergebnis.hosterliste || links, signal });
    if (signal.aborted) return;
    sendToast(`Keine direkte Quelle: ${ergebnis.grund}`);
    if (auswahl.ok) return;
    await direktZurueckZurOberflaeche("");
    return;
  }

  // Keine Hoster, aber vielleicht eine Folgenliste: die Serien- oder
  // Staffelseite.
  const stand = await folgenlisteLesen(provider, url, { gueltig: () => !signal.aborted }).catch(() => null);
  if (signal.aborted) return;
  if (stand) {
    /*
     * Beim Weiterschauen wird nicht gefragt.
     *
     * Wer auf "Weiterschauen" tippt, hat schon entschieden - er will die Folge
     * sehen, bei der er stehengeblieben ist, und nicht eine Liste, aus der er
     * sie heraussucht. Bisher landete genau dieser Weg in der Auswahl, sobald
     * die gespeicherte Adresse eine Serien- oder Staffelseite war (was sie bei
     * Filmen und bei manchen Eintraegen aus der Suche ist).
     *
     * Gesucht wird der Eintrag zu *diesem Werk* - ueber denselben Schluessel,
     * nach dem auch die Watchparty entscheidet, ob zwei Adressen dieselbe
     * Serie meinen. Steht dort eine Folgenadresse, wird sie gespielt.
     *
     * Die Auswahl bleibt der Rueckfall: ohne Eintrag, ohne Folgenadresse, oder
     * wenn sich dahinter keine Quelle findet.
     */
    const schluessel = taste.urlSchluessel(url);
    // Eine ausdruecklich angeforderte Folge bleibt das Ziel. Liefert ihr DOM
    // voruebergehend keine Hosterkacheln, ist ein alter gespeicherter Stand
    // keine Ersatzquelle - sonst steht im Auftrag Folge 2, waehrend das Video
    // von Folge 1 am Anfang laeuft.
    const fortsetzbar = (favorite) => favorite.providerId === provider.id
      && taste.urlSchluessel(favorite.url) === schluessel
      && episodeIdentity(favorite.url)
      && (!favorite.completed || favorite.rewatching)
      && !favorite.episodeCompleted
      && !favorite.watchpartyArchived;
    const weiter = episodeIdentity(url) ? null
      : favorites.find((favorite) => favorite.id === activeFavoriteId && fortsetzbar(favorite))
        || favorites.find(fortsetzbar);
    if (weiter && normalizeFavoriteUrl(weiter.url) !== normalizeFavoriteUrl(url)) {
      const ergebnis = await direktFolgeSpielen(provider, weiter.url, {
        startzeit: sanitizePositiveNumber(weiter.currentTime || weiter.position),
        signal,
        fullscreen: Boolean(optionen.fullscreen)
      });
      if (signal.aborted) return;
      if (ergebnis.ok) return;
    }
    console.log("[ELFIX DIREKT] kein Hoster auf der Seite - es bleibt bei der Auswahl");
    await direktAuswahlOeffnen(provider, url, { signal });
    if (signal.aborted) return;
    // Neu angefangen: dann liegt die erste Folge gleich bereit. Nur ohne
    // eigenen Stand - wer schon irgendwo steht, ist oben weitergelaufen, und
    // ihm Folge 1 unterzuschieben waere ein Rueckschritt.
    if (!weiter && !episodeIdentity(url)) {
      ersteFolgeVorladen(provider, url, stand, signal).catch(() => {});
    }
    return;
  }

  // Startseite, Katalog, Suche des Anbieters - dafuer gibt es die eigene
  // Oberflaeche, und die ist besser.
  if (anbieterVersuch) {
    await direktAuswahlOeffnen(provider, url, { signal });
    return;
  }
  await direktZurueckZurOberflaeche("Die Anbieterseite bleibt im Hintergrund — hier geht es weiter");
}

/**
 * Zurueck in die eigene Oberflaeche, mit einem Wort dazu.
 *
 * Bewusst ohne `enterHomeMode`: das schliesst alle Anbieteransichten und raeumt
 * die Browserdaten auf. Beides ist richtig, wenn jemand die Anbieter wirklich
 * verlaesst - und falsch nach jeder Folge. Die Werkbank soll stehen bleiben,
 * sonst faengt die naechste Folge wieder bei "Seite laden" an.
 */
async function direktZurueckZurOberflaeche(hinweis) {
  if (!spielerMiniBehalten()) direktSpielerSchliessen("keine folge");
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("app:zeige-start");
  if (hinweis) sendToast(hinweis);
}

ipcMain.handle("direkt:starten", async () => {
  const provider = activeProvider();
  if (!provider || !isLiveView(activeView)) return { ok: false, grund: "Kein Titel geöffnet" };
  const url = activeView.webContents.getURL();
  if (youtube.istYoutubeUrl(url)) return { ok: false, grund: "YouTube spielt im eingebetteten Player" };
  return direktFolgeSpielen(provider, url);
});

/* -------------------------------------------------- Was der Player nachfragt */

/** Der laufende Anbieter - jede Nachfrage des Players bezieht sich auf ihn. */
function spielerAnbieter() {
  if (!spielerLauf) return null;
  return enabledProviders().find((item) => item.id === spielerLauf.providerId) || null;
}

/** Kommt diese Nachfrage wirklich aus dem Player? */
function vomSpieler(ereignis) {
  return Boolean(spielerLauf && spielerView && !spielerView.webContents.isDestroyed()
    && ereignis.sender === spielerView.webContents);
}

/**
 * Die Folgenliste, wie der Player sie zeigt.
 *
 * Mitgeliefert wird, welche Folge gerade laeuft - der Player soll sie
 * hervorheben koennen, ohne selbst aus einer Adresse eine Nummer zu rechnen.
 * Diese Rechnung gibt es einmal (episodeIdentity), und sie steht hier.
 */
/*
 * Die Folgenliste - wahlweise die der laufenden Staffel oder einer anderen.
 *
 * `staffelUrl` ist der Unterschied zwischen "zeig mir, wo ich bin" und "zeig
 * mir Staffel 3". Die Folgen einer anderen Staffel stehen auf ihrer eigenen
 * Seite und muessen dort gelesen werden; die Staffelliste selbst kommt von
 * jeder dieser Seiten mit, also bleibt die Reiterzeile vollstaendig.
 *
 * Geprueft wird die Adresse gegen die Serie: ein Player darf nicht jede
 * beliebige Seite lesen lassen, nur weil er danach fragt.
 */
ipcMain.handle("spieler:folgen", async (ereignis, frisch = false, staffelUrl = "") => {
  if (!vomSpieler(ereignis)) return null;
  const lauf = spielerLauf;
  const provider = spielerAnbieter();
  if (!provider) return null;
  const url = lauf.url;

  let ziel = url;
  const gewuenscht = String(staffelUrl || "").trim();
  if (gewuenscht) {
    const absolut = absoluteHttpUrl(gewuenscht, url);
    if (providerModel.isHttpUrl(absolut) && new URL(absolut).host === new URL(url).host) {
      ziel = absolut;
    }
  }

  const gueltig = () => spielerLauf === lauf && vomSpieler(ereignis);
  const stand = await folgenlisteLesen(provider, ziel, { frisch: Boolean(frisch), gueltig });
  if (spielerLauf !== lauf || !vomSpieler(ereignis)) return null;
  // Die Regel reist mit: die Schalter unter der Liste sollen beim Aufklappen
  // schon stimmen und nicht erst, wenn sich zufaellig etwas am Stand aendert.
  const sicht = spielerFolgenSicht(stand, provider, url);
  // Der Renderer fragt die Zusatzdaten erst nach seinem ersten Zeichnen an.
  return sicht ? { ...sicht, fillerQuelle: ziel } : null;
});

ipcMain.handle("spieler:folgen-filler", async (ereignis, staffelUrl = "") => {
  if (!vomSpieler(ereignis)) return null;
  const lauf = spielerLauf;
  const provider = spielerAnbieter();
  if (!lauf || !provider) return null;
  const url = lauf.url;
  const gewuenscht = String(staffelUrl || "").trim();
  const ziel = absoluteHttpUrl(gewuenscht, url);
  if (!providerModel.isHttpUrl(ziel) || new URL(ziel).host !== new URL(url).host) return null;

  const gueltig = () => spielerLauf === lauf && vomSpieler(ereignis);
  const stand = await folgenlisteLesen(provider, ziel, { gueltig, still: true });
  if (spielerLauf !== lauf || !vomSpieler(ereignis) || !stand) return null;
  // Kein erzwungenes `art: anime`: die gemeinsame Regel erkennt nur eine
  // Anime-Adresse oder eine ausdruecklich bestaetigte Metadaten-Gattung.
  const [angereichert, nummeriert] = await Promise.all([
    animeFillerClientHolen().anreichern(stand, { url: ziel }).catch(() => stand),
    spielerGesamtFolgen(stand, provider, url, ziel, lauf, ereignis).catch(() => stand)
  ]);
  if (spielerLauf !== lauf || !vomSpieler(ereignis)) return null;
  const nummern = new Map((nummeriert?.folgen || []).map((folge) => [String(folge.url || ""), folge.gesamtFolge]));
  const kombiniert = { ...angereichert, folgen: (angereichert?.folgen || []).map((folge) => ({
    ...folge,
    gesamtFolge: nummern.has(String(folge.url || ""))
      ? nummern.get(String(folge.url || "")) : folge.gesamtFolge
  })) };
  const sicht = spielerFolgenSicht(kombiniert, provider, url);
  return sicht ? { folgen: sicht.folgen } : null;
});

/*
 * Der Haken "Gesehen" aus der Folgenliste.
 *
 * Eine Folge oder gleich eine ganze Staffel - der Player schickt die Folgen
 * mit, die er gerade zeigt, damit hier keine zweite Liste gelesen werden muss.
 * Zurueck geht nichts: der Player holt die Liste danach neu, und erst dabei
 * kommen die freigegebenen Titel wieder mit.
 */
ipcMain.handle("spieler:gesehen", (ereignis, folgen, an) => {
  if (!vomSpieler(ereignis) || !spielerLauf) return false;
  if (!spoilerFolgenMarkieren(spielerLauf.url, folgen, an === true)) return false;
  // saveFavorites meldet den neuen Stand von sich aus an Player, Runde und
  // Geraeteabgleich; die Mediathek bekommt ihn mit dem Bestand.
  saveFavorites();
  sendActiveState();
  return true;
});

/*
 * Die drei Schalter des Spoiler-Schutzes, bedienbar aus der Folgenliste.
 *
 * Dieselbe Einstellung wie in den Einstellungen - wer die Liste offen hat und
 * merkt, dass zu viel verdeckt ist, soll sie nicht erst suchen muessen.
 */
ipcMain.handle("spieler:spoiler-einstellung", (ereignis, feld, an) => {
  if (!vomSpieler(ereignis)) return null;
  const erlaubt = ["enabled", "roomMinimum", "shareWatchedWithRoom"];
  if (!erlaubt.includes(String(feld))) return null;
  settings.playback = { ...(settings.playback || {}),
    spoilerProtection: { ...(settings.playback?.spoilerProtection || {}), [String(feld)]: an === true } };
  saveSettings();
  meldeEinstellungen();
  spielerSpoilerAktualisieren();
  spoilerAbschluesseMelden();
  return { ...settings.playback.spoilerProtection };
});

/*
 * Der Autoplay-Schalter aus dem Player.
 *
 * Er schreibt dieselbe Einstellung, die auch der Schalter in den Einstellungen
 * setzt und die der alte Knopf in der Anbieterseite gesetzt hat - eine
 * Einstellung, drei Wege dorthin. Zurueck kommt der neue Zaehler: der Player
 * soll die Regel nicht ein zweites Mal kennen.
 */
// Der Knopf oben rechts im Intro: ab jetzt ohne Intro (wieder an in den
// Einstellungen unter Wiedergabe).
ipcMain.handle("spieler:intro-aus", (ereignis) => {
  if (!vomSpieler(ereignis)) return false;
  settings.playback = { ...(settings.playback || {}), elfixIntro: false };
  saveSettings();
  meldeEinstellungen();
  return true;
});

ipcMain.handle("spieler:autoplay", (ereignis, an) => {
  if (!vomSpieler(ereignis)) return 0;
  settings.playback = { ...(settings.playback || {}), autoplayNextEpisode: Boolean(an) };
  saveSettings();
  // Ein Zaehler, der in der Anbieterseite gerade laeuft, muss die Ansage
  // ebenfalls spueren - dieselben Merker wie beim alten Knopf.
  const provider = spielerAnbieter();
  if (provider) {
    nextEpisodePromptState.delete(provider.id);
    nextEpisodeAutostartState.delete(provider.id);
  }
  meldeEinstellungen();
  sendToast(an
    ? "Nächste Folge startet von selbst"
    : "Nächste Folge startet nicht mehr von selbst");
  return spielerZaehler();
});

/*
 * "Danach aufhören" - fuer diese eine Folge.
 *
 * Nicht dasselbe wie der Schalter: die Einstellung gilt dauerhaft, das hier
 * ist danach wieder weg. Beide enden bei `autoplayZaehler` und damit bei
 * derselben Zahl.
 */
ipcMain.handle("spieler:schluss", (ereignis, an) => {
  if (!vomSpieler(ereignis)) return 0;
  const provider = spielerAnbieter();
  if (!provider) return 0;
  if (an) stopNachFolge.set(provider.id, spielerLauf.url);
  else stopNachFolge.delete(provider.id);
  sendToast(an ? "Nach dieser Folge ist Schluss" : "Es geht wieder von selbst weiter");
  return spielerZaehler();
});

/** Wie lange bis zur naechsten Folge - die eine Antwort fuer alle Wege dorthin. */
function spielerZaehler() {
  if (!spielerLauf) return 0;
  return autoplayZaehler(
    enabledProviders().find((eintrag) => eintrag.id === spielerLauf.providerId) || activeProvider(),
    spielerLauf.url
  );
}

/** Eine andere Folge - dieselbe Kette wie beim ersten Start. */
ipcMain.handle("spieler:filler-ueberspringen", async (ereignis, id, an) => {
  if (!vomSpieler(ereignis) || spielerLauf?.id !== id) return { ok: false, grund: "Player nicht mehr aktuell" };
  const runde = spielerRunde();
  if (!runde || !spielerFillerEinstellung().rundeFillerVerfuegbar) {
    return { ok: false, grund: "Das Relay unterstützt den gemeinsamen Filler-Schalter noch nicht." };
  }
  const gesendet = watchparty.fillerSetzen(runde.raum, an === true);
  return gesendet ? { ok: true } : { ok: false, grund: "Keine Verbindung zur Watchparty." };
});

ipcMain.handle("spieler:naechste", async (ereignis, id) => {
  if (!vomSpieler(ereignis)) return { ok: false, grund: "Kein Player" };
  return spielerNaechsteAnfordern(id);
});

async function spielerNaechsteAnfordern(id) {
  const lauf = spielerLauf;
  if (!lauf || lauf.id !== id) return { ok: false, grund: "Player nicht mehr aktuell" };
  const runde = spielerRunde();
  if (runde && spielerFillerEinstellung().rundeFillerVerfuegbar) {
    const folge = episodeIdentity(lauf.url);
    const gesendet = watchparty.naechsteAnfordern(runde.key,
      folge ? `s${folge.season}e${folge.episode}` : "", runde.raum);
    if (gesendet) lauf.naechsteWartend = { raum: runde.raum, key: runde.key,
      fromEpisodeId: folge ? `s${folge.season}e${folge.episode}` : "" };
    return gesendet ? { ok: true, wartetAufRunde: true } : { ok: false, grund: "Keine Verbindung zur Watchparty." };
  }
  const provider = spielerAnbieter();
  if (!provider) return { ok: false, grund: "Anbieter fort" };
  const signatur = spielerFillerSignatur();
  await spielerNaechsteNachtragen(provider, lauf.url);
  if (spielerLauf !== lauf || spielerFillerSignatur() !== signatur) {
    return { ok: false, grund: "Die Runde oder Filler-Einstellung hat sich geändert. Bitte erneut versuchen." };
  }
  if (!lauf.naechste?.url) return { ok: false, grund: "Keine nächste Folge vorhanden" };
  return spielerFolgeWechseln(lauf.naechste.url);
}

ipcMain.handle("spieler:wechseln", async (ereignis, zielUrl) => {
  if (!vomSpieler(ereignis)) return { ok: false, grund: "Kein Player" };
  return spielerFolgeWechseln(zielUrl);
});

async function spielerFolgeWechseln(zielUrl) {
  const provider = spielerAnbieter();
  if (!provider) return { ok: false, grund: "Anbieter fort" };
  const ziel = absoluteHttpUrl(String(zielUrl || ""), spielerLauf.url);
  if (!providerModel.isHttpUrl(ziel)) return { ok: false, grund: "Adresse nicht erkannt" };
  const runde = spielerRunde();
  if (runde) {
    if (watchpartySerienSchluessel(ziel) !== watchpartySerienSchluessel(spielerLauf.url)) {
      return { ok: false, grund: "Der gemeinsame Wechsel muss in derselben Serie bleiben." };
    }
    if (!watchparty.status().rooms.some(raum => raum.room === runde.raum && raum.connected)) {
      return { ok: false, grund: "Keine Verbindung zur Watchparty." };
    }
    // Auch der Ausloeser folgt erst der Vorbereitung des Relays. Ein eigener
    // paralleler Ladevorgang wuerde die gemeinsame Startschranke umgehen.
    const herkunft = episodeIdentity(spielerLauf.url);
    const fromEpisodeId = herkunft ? `s${herkunft.season}e${herkunft.episode}` : "";
    const gesendet = watchparty.steuernMitAdresse(runde.key, "navigate", 0, ziel, runde.raum, fromEpisodeId);
    if (!gesendet) return { ok: false, grund: "Keine Verbindung zur Watchparty." };
    return { ok: true, wartetAufRunde: true };
  }
  // Der Stand der alten Folge ist gemeldet, bevor gewechselt wird - der Player
  // schickt ihn mit dem letzten `stand`. Ab hier gilt die neue.
  //
  // Die Runde gleich hier mitnehmen. Auf das `did-navigate` der unsichtbaren
  // Werkbank zu warten war zufaellig: stand sie schon auf der Zielseite, gab es
  // kein Ereignis und die anderen blieben in der alten Folge. Das gilt fuer
  // jeden Teilnehmer; der Folgenwechsel ist bewusst keine Host-Entscheidung.
  meldeWatchpartyFolgenwechsel(ziel);
  return ohneWatchpartyFolgenwechselEcho(provider, ziel,
    () => direktFolgeSpielen(provider, ziel, { startzeit: 0 }));
}

/**
 * Ein anderer Hoster fuer dieselbe Folge.
 *
 * An derselben Stelle weiter: wer wechselt, tut das, weil das Bild stockt oder
 * die Fassung nicht stimmt - nicht, weil er die Folge noch einmal von vorn
 * sehen will.
 */
ipcMain.handle("spieler:hoster", async (ereignis, link, stelle) => {
  if (!vomSpieler(ereignis)) return { ok: false, grund: "Kein Player" };
  // Die sichtbare Sperre im Player ist nur Bedienung. Diese Grenze steht im
  // Hauptprozess, damit ein Gast dieselbe Aktion nicht direkt per IPC ausloesen
  // und seine lokale Quelle damit von der Runde abkoppeln kann.
  if (!spielerQuellenwechselErlaubt()) {
    return {
      ok: false,
      grund: "Nur der Host kann Hoster und Fassung ändern",
      nichtHost: true
    };
  }
  const provider = spielerAnbieter();
  if (!provider) return { ok: false, grund: "Anbieter fort" };
  const gewaehlt = spielerLauf.hosterliste.find((eintrag) => eintrag.adresse === String(link || ""));
  if (!gewaehlt) return { ok: false, grund: "Hoster nicht in der Liste" };

  // Ein Hosterwechsel ist eine Entscheidung ueber die Fassung, wenn der
  // gewaehlte Eintrag zu einer anderen Sprache gehoert. Gelernt wird sie nach
  // derselben Regel wie ein Klick auf die Flagge der Anbieterseite.
  if (gewaehlt.sprache) {
    // Die Rohangabe geht mit: aus ihr macht `fassung.bezeichnung` das Wort.
    // Ohne sie stuende die gemerkte Fassung ohne Namen da - und bei S.to und
    // Filmo, die keine Zahlen vergeben, waere sie beim naechsten Mal nicht
    // wiederzuerkennen.
    fassungMelden(provider, spielerLauf.url, "wahl", {
      key: gewaehlt.sprache,
      roh: gewaehlt.spracheRoh || ""
    });
  }
  // Und in einer Runde gilt die Wahl des Hosts fuer alle: sonst schaut einer
  // die deutsche Fassung und der andere die japanische, und die Stellen zweier
  // verschiedener Dateien stimmen ohnehin nicht ueberein.
  meldeFassungInDieRunde(gewaehlt);
  return direktFolgeSpielen(provider, spielerLauf.url, {
    hosterLink: gewaehlt.adresse,
    hosterWahl: gewaehlt,
    startzeit: sanitizePositiveNumber(stelle)
  });
});

// Die Fassung wurde im Player ueber die Tonspur gewechselt - dieselbe Datei
// traegt beide Sprachen (Filmo, 7.12.2026: Deutsch und Englisch in einem
// VOE-Master). Neu geladen wird nichts; gemerkt und an die Runde gemeldet wird
// wie bei einem Hosterwechsel.
ipcMain.handle("spieler:fassung-gemerkt", (ereignis, link) => {
  if (!vomSpieler(ereignis) || !spielerLauf || !spielerQuellenwechselErlaubt()) return false;
  const provider = spielerAnbieter();
  const gewaehlt = spielerLauf.hosterliste.find((eintrag) => eintrag.adresse === String(link || ""));
  if (!provider || !gewaehlt) return false;
  if (gewaehlt.sprache) fassungMelden(provider, spielerLauf.url, "wahl", { key: gewaehlt.sprache, roh: gewaehlt.spracheRoh || "" });
  spielerLauf.link = gewaehlt.adresse;
  meldeFassungInDieRunde(gewaehlt);
  return true;
});

ipcMain.handle("direkt:beenden", () => {
  direktSpielerSchliessen("oberflaeche");
  return { ok: true };
});

async function installWatchpartyControls(provider, view, url) {
  // Die unsichtbare Werkbank ist kein zweiter Player. Ihr dom-ready wuerde
  // sonst waehrend der Folgenvorbereitung einen Resync anfordern: dessen
  // neuere Pause entwertet den noch ladenden gemeinsamen Startauftrag.
  if (spielerLauf && isLiveView(spielerView)) return;
  const key = pushWatchpartyLiveState(url);
  if (!key) return;
  const raum = watchpartyRaumForUrl(url);
  if (!raum) return;

  await executeJavaScriptInMediaFrames(view, watchpartyControlScript()).catch(() => []);
  await executeJavaScriptInMediaFrames(view, watchpartyLeisteScript()).catch(() => []);
  // Bei jedem Betreten dieser Folge den Stand des Hosts holen - auch wenn man
  // schon einmal drin war. Der Merker gilt nur fuer den laufenden Aufenthalt
  // und wird beim Verlassen der Seite geloescht.
  if (!watchpartyAngeklinkt.has(raum + key + url)) {
    watchpartyAngeklinkt.add(raum + key + url);
    watchparty.abgleichen(key, raum);
  }
}

// Aus einer Steuernachricht wird ein Ereignis, mit dem der Player rechnen kann:
// Stelle, Zeitpunkt, Laufzustand - und der gemessene Uhrversatz zu dem Relay,
// aus dem die Nachricht kam.
//
// `hatUhr` ist die Notbremse. Ohne belastbare Messung wird nicht hochgerechnet,
// sondern die Stelle genommen, wie sie kommt. Genau das war frueher der Fehler:
// gerechnet wurde mit Date.now() minus dem Zeitstempel des Relays, also aus
// zwei verschiedenen Uhren, und ging die eigene vor, landete jeder Sprung um
// diese Differenz zu weit vorn.
function watchpartyEreignis(nachricht, laeuft) {
  const raum = nachricht.room || aktiverWatchpartyRaum();
  const serverJetzt = watchparty.serverJetzt(raum);
  const stand = watchparty.uhrStand(raum);
  const rohFrameTime = nachricht.frameTime;
  const frameTime = typeof rohFrameTime === "number" && Number.isFinite(rohFrameTime)
    && rohFrameTime >= 0 ? rohFrameTime : undefined;
  return {
    videoTime: Number(nachricht.videoTime ?? nachricht.position) || 0,
    timestamp: Number(nachricht.timestamp ?? nachricht.at) || 0,
    playing: Boolean(laeuft),
    hatUhr: serverJetzt != null,
    versatz: stand ? stand.versatz : 0,
    // Der verabredete Startzeitpunkt und das Tempo der Runde. Beide standen
    // hier nicht - und damit rechnete der eigene Player bei doppeltem Tempo
    // mit einfachem und kannte keinen gemeinsamen Start.
    startAt: Number(nachricht.startAt) || 0,
    tempo: watchpartySync.tempoLesen(nachricht.tempo),
    // Die Stelle des wirklich gezeichneten Bildes. currentTime kann zwischen
    // zwei Bildern liegen; der eigene Player braucht fuer Pause und
    // Startvorbereitung denselben kanonischen Frame wie Android.
    frameTime
  };
}

// Meint diese Nachricht die Folge, die hier offen ist? Ein aelteres Relay
// schickt die Angabe nicht mit - dann bleibt es bei der Pruefung ueber die
// Adresse, die es schon immer gab.
function watchpartyPasstZurFolge(episodeId, url) {
  const hier = episodeIdentity(url);
  if (!hier) return true;
  return watchpartySync.folgePasst(episodeId, hier.season, hier.episode);
}

/**
 * Darf dieser Rundenbefehl den eigenen Player meinen?
 *
 * Normalerweise muessen Adresse und Folge beide passen. Einzige Ausnahme ist
 * eine alte, durch die unsichtbare Werkbank verunreinigte Rundenadresse: sie
 * hat keine Folge mehr, nennt aber dieselbe Serie und traegt die eindeutige
 * episodeId des laufenden Players. Diese Ausnahme gilt fuer den ganzen
 * Steuerablauf. Nur die Vorbereitung durchzulassen und den anschliessenden
 * syncstart abzuweisen liesse den Player fuer immer vorbereitet stehen.
 */
function spielerRundenNachrichtPasst(eintrag, nachricht, urteil) {
  if (!spielerLauf) return false;
  // Eine Freigabe kommt immer durch.
  //
  // Sie beendet das Warten auf eine Schranke - beim Fristablauf fuer alle,
  // nach einer Absage fuer den, der abgesagt hat. Sie traegt die Folge der
  // Runde, und wer noch bei der alten steht, faellt durch die uebliche
  // Folgenpruefung. Genau der aber wartet: seine Bedienung bleibt gesperrt,
  // der Play-Knopf tut nichts, entpausieren geht nicht.
  //
  // Bisher half die Ausnahme nur, solange noch eine Vorbereitung lief. Ist
  // die schon abgeraeumt - und nach einer Absage ist sie das -, kam die
  // Freigabe nirgends an. Sie kann auch nichts kaputtmachen: sie haelt an
  // und gibt frei, mehr nicht.
  if (nachricht.reason === "sync-timeout") return true;
  const adresse = spielerLauf.url;
  if (urteil.tun === "navigate" || (urteil.tun === "syncprepare" && nachricht.reason === "episode-change")) {
    return Boolean(nachricht.url)
      && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(adresse);
  }

  // Wer eine Folgenvorbereitung verpasst hat, bekommt mit dem gemeinsamen
  // Start die autoritative Folge nachgereicht. Diese Ausnahme muss schon in
  // der Zielpruefung stehen: weiter unten liegt der eigentliche Nachholpfad,
  // aber ohne dieses Ja erreicht ihn die Nachricht nie.
  if (urteil.tun === "syncstart" && nachricht.url
    && episodeIdentity(nachricht.url) && episodeIdentity(adresse)
    && !istGleicheFolge(nachricht.url, adresse)
    && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(adresse)) {
    return true;
  }

  const gemeint = nachricht.url || eintrag.live?.url || eintrag.url;
  const folgePasst = watchpartyPasstZurFolge(nachricht.episodeId, adresse);
  const staleRundenAdresse = Boolean(nachricht.episodeId)
    && !episodeIdentity(gemeint)
    && watchpartySerienSchluessel(gemeint) === watchpartySerienSchluessel(adresse)
    && folgePasst;
  return folgePasst && (istGleicheFolge(gemeint, adresse) || staleRundenAdresse);
}

// Laeuft das Video an der Quelle nach diesem Ereignis weiter? Nur dann wird die
// Laufzeit der Nachricht auf die Stelle aufgeschlagen. Ein aelteres Relay
// schickt das Feld nicht mit - dann entscheidet die Aktion.
function watchpartyLaeuftDanach(nachricht) {
  if (typeof nachricht.playing === "boolean") return nachricht.playing;
  if (nachricht.action === "hostzeit") return nachricht.hostPlaying !== false;
  return nachricht.action === "play" || nachricht.action === "syncstart";
}

/* ------------------------------------------- Die Runde am eigenen Player
 *
 * Bisher lief die Watchparty durch den Rahmen des Hosters: ein Skript las dort
 * den Stand, ein zweites setzte ihn, und beide mussten sich gegen einen fremden
 * Player behaupten - der beim Setzen der Stelle neu pufferte, seine eigene
 * Ueberlagerung dazwischenschob und beim Folgenwechsel verschwand.
 *
 * Mit dem eigenen Player faellt das alles weg. Das Video gehoert uns; ein
 * Befehl ist eine Zahl und kein eingespielter Quelltext. Was bleibt, sind die
 * Entscheidungen - und die stehen weiter in watchparty-sync.js, damit Rechner
 * und Telefon sie gleich treffen: `zielZeitBerechnen` rechnet die Laufzeit der
 * Nachricht auf, `driftEntscheiden` sagt, ob ein Versatz ueberhaupt einen
 * Sprung wert ist.
 */

/** Der Zustand der Driftmessung. Er gehoert zum Player, nicht zur Nachricht. */
let spielerDrift = { bestaetigt: 0, letzteMessung: 0, seitSprung: 0 };

/** Der zuletzt gemeldete Stand des eigenen Players. */
let spielerTakt = { stelle: 0, laeuft: false, puffert: false, rundeWarten: null, at: 0 };
let spielerSyncBereit = null;
let spielerFolgenVorbereitung = null;
let spielerLadeSchranke = null;
let spielerVorbereitungsAnzeige = null;
let spielerWiederherstellung = null;
let spielerWiederherstellungsGeneration = 0;

function spielerVorbereitungSenden() {
  if (!spielerView || spielerView.webContents.isDestroyed()) return;
  const runde = spielerRunde();
  const stand = spielerVorbereitungsAnzeige;
  spielerView.webContents.send("spieler:vorbereitung", stand && runde
    && stand.key === runde.key && stand.room === runde.raum ? stand : null);
}

function spielerVorbereitungMelden(state, detail = "", url = spielerLauf?.url) {
  const schranke = spielerLadeSchranke;
  if (!schranke || !url || !istGleicheFolge(url, schranke.url)
    || aktiverWatchpartyRaum() !== schranke.room) return;
  // Derselbe Takt wird nicht sekundenweise erneut verteilt. Die Meldung
  // beschreibt einen belegten Zustandswechsel, keine neue Wartefrist.
  if (schranke.state === state && schranke.detail === detail) return;
  schranke.state = state;
  schranke.detail = detail;
  watchparty.vorbereitungsStatus(schranke.key, schranke.room, schranke.syncId, state, detail);
}

/*
 * Traegt die Quelle, die schon im Player liegt, fuer diese Folge?
 *
 * Eine Wiederverbindung der Runde (recovery) entsteht, wenn EIN Geraet beim
 * Folgenwechsel nicht bereit wurde - und schickte bisher jedes Geraet auf
 * eine neue Quellensuche, auch das, bei dem die Folge laengst geladen war
 * ("Elias - sucht eine Quelle", waehrend VOE 480p dastand). Wer dieselbe
 * Folge mit lebendem Video hat - Laenge bekannt, Takt juenger als fuenf
 * Sekunden, kein Fehler gemeldet -, behaelt sie und zieht nur gleich.
 */
function spielerQuelleTraegt(url) {
  return Boolean(spielerLauf?.quelle?.adresse && !spielerLauf.gestoert
    && istGleicheFolge(url, spielerLauf.url)
    && spielerTakt.dauer > 0 && Date.now() - spielerTakt.at < 5000);
}

function spielerVorbereitungQuelleBereit() {
  const schranke = spielerLadeSchranke;
  const runde = spielerRunde();
  if (!schranke || !runde || runde.key !== schranke.key || runde.raum !== schranke.room
    || !spielerLauf?.quelle?.adresse || !istGleicheFolge(spielerLauf.url, schranke.url)) return;
  spielerVorbereitungMelden("video-loading");
  const id = `${schranke.room}:${schranke.key}:${schranke.syncId}`;
  spielerSyncBereit = { id, key: schranke.key, raum: schranke.room,
    syncId: schranke.syncId, auftragId: spielerLauf.id };
  // Auch eine manuell bestaetigte Quelle kann einen neuen Auftrag erzeugen.
  // Sie muss dieselbe Schranke mit der NEUEN Auftrags-ID fertigstellen.
  spielerBefehl({ tun: "stelle", stelle: schranke.position, frameTime: schranke.frameTime,
    laufen: false, springen: true, genau: true, bereitId: id });
}

function spielerWiederherstellungAbbrechen(melden = true) {
  const lauf = spielerWiederherstellung;
  if (!lauf) return;
  spielerWiederherstellung = null;
  spielerWiederherstellungsGeneration += 1;
  spielerLadeSchranke = null;
  spielerSyncBereit = null;
  spielerFolgenVorbereitung = null;
  direktLaden.abort();
  spielerCfAbbrechen();
  menschentorFenster?.abbrechen("watchparty-abbruch");
  if (melden) watchparty.wiederherstellungAbbrechen(lauf.key, lauf.room, lauf.syncId);
  spielerVorbereitungsAnzeige = null;
  spielerVorbereitungSenden();
  spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, genau: false });
}

function spielerWiederherstellungBeginnen(eintrag, nachricht) {
  const runde = spielerRunde();
  if (!runde || runde.key !== eintrag.key || runde.raum !== eintrag.room
    || !nachricht.syncId || nachricht.phase !== "leave" || !providerModel.isHttpUrl(nachricht.url)
    || watchpartySerienSchluessel(nachricht.url) !== watchpartySerienSchluessel(spielerLauf.url)) return;
  if (spielerWiederherstellung?.syncId === nachricht.syncId) {
    // Nach einem Verbindungsabbruch kann das Relay dieselbe Aufforderung
    // wiederholen. Einen bereits abgeraeumten Player erneut bestaetigen,
    // aber eine inzwischen neu geladene Quelle nicht noch einmal zerlegen.
    if (spielerWiederherstellung.phase === "waiting") {
      watchparty.wiederherstellungVerlassen(eintrag.key, eintrag.room, nachricht.syncId);
    }
    return;
  }
  const merker = `${eintrag.room}|${eintrag.key}`;
  if (watchpartySync.istVeraltet(watchpartyLetztesEreignis.get(merker), nachricht)) return;
  watchpartyLetztesEreignis.set(merker, { sequenceId: Number(nachricht.sequenceId) || 0,
    timestamp: Number(nachricht.timestamp ?? nachricht.at) || 0, episodeId: String(nachricht.episodeId || "") });
  spielerWiederherstellung = { key: eintrag.key, room: eintrag.room,
    syncId: nachricht.syncId, phase: "leaving" };
  spielerWiederherstellungsGeneration += 1;
  spielerLadeSchranke = null;
  spielerSyncBereit = null;
  spielerFolgenVorbereitung = null;
  direktAuftragBeginnen();
  spielerCfAbbrechen();
  menschentorFenster?.abbrechen("watchparty-neustart");
  spielerRtxStop();
  spielerKopfzeilen = null;
  spielerLetzterStand = null;
  const position = sanitizePositiveNumber(nachricht.position);
  // Der Player bleibt als Bedienflaeche offen, seine alte Quelle ist ab jetzt
  // ungueltig. Alte Takte/Fehler duerfen keinen neuen Fortschritt schreiben.
  spielerLauf = { ...spielerLauf, id: ++spielerAuftragId,
    quelle: { adresse: "", typ: "", hoehe: 0 }, laden: true, auswahl: false,
    rundeWarten: true, rundeUebernehmen: false, startzeit: position };
  spielerTakt = { stelle: position, laeuft: false, puffert: false, rundeWarten: true, at: 0 };
  spielerBefehl({ tun: "runde-neustart", syncId: nachricht.syncId });
}

ipcMain.on("spieler:neustart-bereit", (ereignis, syncId) => {
  const lauf = spielerWiederherstellung;
  if (!vomSpieler(ereignis) || !lauf || lauf.syncId !== syncId || lauf.phase !== "leaving") return;
  lauf.phase = "waiting";
  watchparty.wiederherstellungVerlassen(lauf.key, lauf.room, lauf.syncId);
});

ipcMain.on("spieler:vorbereitung-abbrechen", (ereignis, syncId) => {
  if (!vomSpieler(ereignis) || spielerWiederherstellung?.syncId !== syncId) return;
  spielerWiederherstellungAbbrechen();
});

ipcMain.on("spieler:sync-bereit", (ereignis, id) => {
  const bereit = spielerSyncBereit;
  if (!vomSpieler(ereignis) || !bereit || bereit.id !== id || bereit.auftragId !== spielerLauf?.id) return;
  spielerSyncBereit = null;
  spielerVorbereitungMelden("ready");
  watchparty.bereitZumStart(bereit.key, bereit.raum, bereit.syncId);
});

/** Die Runde, in der der eigene Player gerade laeuft - falls es eine gibt. */
function spielerRunde() {
  if (!spielerLauf) return null;
  const adresse = spielerLauf.url;
  const key = watchpartyLiveKeyForUrl(adresse);
  const raum = watchpartyRaumForUrl(adresse);
  return key && raum ? { key, raum, adresse } : null;
}

function spielerFillerEinstellung() {
  const runde = spielerRunde();
  const raum = runde ? watchparty.status().rooms?.find((item) => item.room === runde.raum) : null;
  const eintrag = runde ? watchpartyEintrag(runde.key, runde.raum) : null;
  const fillerUeberspringen = runde ? raum?.fillerUeberspringen === true
    : settings.playback?.fillerUeberspringen === true;
  return {
    runde: Boolean(runde), fillerUeberspringen,
    rundeFillerVerfuegbar: Boolean(runde && raum?.fillerVerfuegbar),
    fillerVersion: raum?.fillerVersion || 0,
    signatur: JSON.stringify([runde?.raum || "", runde?.key || "", raum?.fillerVersion || 0,
      Boolean(raum?.fillerVerfuegbar), fillerUeberspringen, eintrag?.hostId || ""])
  };
}

function spielerFillerSignatur() { return spielerFillerEinstellung().signatur; }

function watchpartyNaechsteAusSeiteAnfordern(url) {
  const key = watchpartyLiveKeyForUrl(url), room = watchpartyRaumForUrl(url);
  const raum = room ? watchparty.status().rooms?.find((item) => item.room === room) : null;
  const kennung = episodeIdentity(url);
  if (!key || !raum?.fillerVerfuegbar || !kennung) return false;
  if (!watchparty.naechsteAnfordern(key, `s${kennung.season}e${kennung.episode}`, room)) {
    sendToast("Keine Verbindung zur Watchparty.");
  }
  return true;
}

async function watchpartyNaechsteAusSeiteMelden(eintrag, nachricht) {
  const provider = activeProvider(), view = activeView;
  if (!provider || !isLiveView(view)) return;
  const url = view.webContents.getURL();
  const kennung = episodeIdentity(url);
  if (!kennung || nachricht.fromEpisodeId !== `s${kennung.season}e${kennung.episode}`
    || watchpartyLiveKeyForUrl(url) !== eintrag.key || watchpartyRaumForUrl(url) !== eintrag.room) return;
  const signatur = `${eintrag.room}|${eintrag.key}|${eintrag.hostId}|${eintrag.fillerVersion}`;
  const gueltig = () => {
    const jetzt = watchpartyEintrag(eintrag.key, eintrag.room);
    return activeView === view && isLiveView(view) && view.webContents.getURL() === url
      && !spielerLauf && Boolean(jetzt?.joined && jetzt.hostId && jetzt.hostId === jetzt.myId)
      && watchpartyLiveKeyForUrl(url) === eintrag.key && watchpartyRaumForUrl(url) === eintrag.room
      && `${jetzt.room}|${jetzt.key}|${jetzt.hostId}|${jetzt.fillerVersion}` === signatur;
  };
  const ergebnis = await naechsteFolgeErmitteln(provider, url, eintrag.fillerUeberspringen === true, gueltig);
  if (!ergebnis || !gueltig()) return;
  const { naechste, uebersprungen } = ergebnis;
  watchparty.naechsteMelden(eintrag.key, {
    fromEpisodeId: nachricht.fromEpisodeId, fillerVersion: eintrag.fillerVersion,
    url: naechste?.url || "", beschriftung: naechste ? direktfolgen.beschriftung(naechste) : "", uebersprungen,
    fehler: ergebnis.fehler || ""
  }, eintrag.room);
}

function spielerNaechsteAusRaum(eintrag) {
  const kennung = episodeIdentity(spielerLauf?.url || "");
  if (!eintrag?.nextUrl || !kennung
    || eintrag.nextFromEpisodeId !== `s${kennung.season}e${kennung.episode}`) return null;
  return { url: eintrag.nextUrl, beschriftung: eintrag.nextBeschriftung || "Nächste Folge",
    uebersprungen: Number(eintrag.nextUebersprungen) || 0 };
}

function spielerFillerRaumAktualisieren() {
  const lauf = spielerLauf;
  if (!lauf) return;
  const stand = spielerFillerEinstellung();
  const geaendert = lauf.fillerSignatur !== stand.signatur;
  lauf.fillerSignatur = stand.signatur;
  if (spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:filler-einstellung", stand);
  }
  const runde = spielerRunde();
  const eintrag = runde ? watchpartyEintrag(runde.key, runde.raum) : null;
  const host = eintrag?.hostId && eintrag.hostId === eintrag.myId;
  if (stand.runde && stand.rundeFillerVerfuegbar && !host) {
    lauf.naechste = spielerNaechsteAusRaum(eintrag);
    if (spielerView && !spielerView.webContents.isDestroyed()) {
      spielerView.webContents.send("spieler:naechste", spielerSpoilerNaechste(), spielerSpoilerTitel());
    }
  }
  if (geaendert && (!stand.runde || !stand.rundeFillerVerfuegbar || host)
    && !lauf.laden && !lauf.auswahl) {
    const provider = spielerAnbieter();
    if (provider) spielerNaechsteNachtragen(provider, lauf.url).catch(() => {});
  }
}

/**
 * Was der Host fuer diese Runde eingestellt hat.
 *
 * Tempo und Fassung gehoeren der Runde, nicht dem Geraet: das Relay fuehrt sie
 * im Eintrag und schickt sie mit jeder Karte mit. Wer beitritt, uebernimmt sie
 * damit, ohne jemanden fragen zu muessen.
 */
function spielerRundenEinstellung() {
  const runde = spielerRunde();
  if (!runde) return { tempo: 1, fassung: "", hoster: "", binHost: false, inRunde: false };
  const eintrag = watchpartyEintrag(runde.key, runde.raum);
  return {
    tempo: watchpartySync.tempoLesen(eintrag?.tempo),
    fassung: String(eintrag?.fassung || ""),
    hoster: String(eintrag?.hoster || ""),
    binHost: Boolean(eintrag?.hostId) && eintrag.hostId === eintrag.myId,
    quelleStartbar: Boolean(eintrag?.joined && eintrag.myId && !eintrag.hostId
      && watchparty.status().rooms?.some((raum) => raum.room === runde.raum && raum.connected)),
    inRunde: true
  };
}

/** Darf dieser Player seine Quelle selbst waehlen? Privat jeder, in der Runde nur der Host. */
function spielerQuellenwechselErlaubt() {
  const stand = spielerRundenEinstellung();
  return !stand.inRunde || stand.binHost || Boolean(stand.quelleStartbar);
}

/**
 * Die Fassung, die fuer diese Folge in einer Runde gilt.
 *
 * Sie haengt an der Adresse und nicht am laufenden Player: gefragt wird beim
 * Start, und da laeuft noch nichts.
 */
function rundenFassungFuer(url) {
  const key = watchpartyLiveKeyForUrl(url);
  const raum = watchpartyRaumForUrl(url);
  if (!key || !raum) return null;
  const eintrag = watchpartyEintrag(key, raum);
  const name = String(eintrag?.fassung || "");
  return name ? { fassung: name, hoster: String(eintrag?.hoster || "") } : null;
}

/** Der Name einer Fassung, so wie ihn die ganze App schreibt. */
function fassungsname(link) {
  if (!link) return "";
  return fassung.bezeichnung(link.spracheRoh || link.sprache)
    || String(link.spracheRoh || link.sprache || "");
}

/**
 * Die Fassung dieser Runde melden - nur als Host.
 *
 * Das Relay lehnt sie von jedem anderen ohnehin ab; hier bleibt der Aufruf
 * deshalb gleich ganz aus, statt eine Nachricht zu schicken, die verfaellt.
 */
function meldeFassungInDieRunde(link) {
  const runde = spielerRunde();
  const stand = spielerRundenEinstellung();
  if (!runde || !stand.binHost || !link) return;
  watchparty.steuernMitEinstellung(runde.key, "fassung", spielerTakt.stelle, runde.adresse, runde.raum, {
    fassung: fassungsname(link),
    hoster: String(link.hoster || "")
  });
}

/**
 * Den Link zur Fassung der Runde finden.
 *
 * Verglichen wird der *Name* der Fassung und nicht die Kennung des Anbieters:
 * die Nummer hinter einer Flagge gehoert der Seite, auf der sie steht, und
 * zwei Geraete koennen denselben Titel bei zwei Spiegeln offen haben. Der
 * Hoster entscheidet nur noch innerhalb der passenden Fassung - gibt es ihn
 * dort nicht, zaehlt die Fassung mehr als der Hoster.
 */
function linkFuerFassung(liste, fassungName, hosterName) {
  const gesucht = String(fassungName || "").trim().toLowerCase();
  if (!gesucht || !Array.isArray(liste)) return null;
  const passend = liste.filter((eintrag) => fassungsname(eintrag).toLowerCase() === gesucht);
  if (!passend.length) return null;
  const hoster = String(hosterName || "").trim().toLowerCase();
  return passend.find((eintrag) => String(eintrag.hoster || "").toLowerCase() === hoster) || passend[0];
}

/** Ein Befehl an den Player. Ohne Player kostet er nichts. */
function spielerBefehl(befehl) {
  if (!spielerView || spielerView.webContents.isDestroyed()) return false;
  // Ein Befehl ist eine Antwort: ab hier weiss der Player, woran er ist, und
  // die Frist der Uebernahme hat ihre Aufgabe erledigt.
  spielerRundenUebernahme = null;
  spielerView.webContents.send("spieler:steuern", befehl);
  return true;
}

/**
 * Den Stand des eigenen Players in die Runde melden.
 *
 * Dieselben Angaben wie aus der Seite (meldeWatchpartyStandAusSeite), nur dass
 * die Adresse nicht aus einer Ansicht kommt, sondern aus dem laufenden Auftrag.
 * Das ist der Punkt: die Anbieteransicht steht laengst woanders - auf einer
 * Staffelseite, die gerade gelesen wurde -, waehrend hier eine Folge laeuft.
 */
function meldeWatchpartyStandAusSpieler(position, pausiert, frameTime) {
  const runde = spielerRunde();
  if (!watchparty.aktiv || !runde) return;
  const identity = episodeIdentity(runde.adresse);
  watchparty.meldeStand(runde.key, {
    position: Number(position) || 0,
    paused: Boolean(pausiert),
    frameTime,
    url: runde.adresse,
    season: identity?.season || 0,
    episode: identity?.episode || 0,
    playerSessionId: watchpartySitzungFuer(spielerLauf.providerId)
  }, runde.raum);
}

/**
 * Ein Befehl der Runde am eigenen Player.
 *
 * Gibt `true` zurueck, wenn der Befehl hier erledigt ist - dann geht er nicht
 * zusaetzlich in die Anbieteransichten. Passt er nicht zu dem, was gerade
 * laeuft, bleibt es bei `false` und der alte Weg entscheidet.
 */
async function spielerSteuernAusRunde(eintrag, nachricht, urteil, binHost, istAktuell = () => true, quelleIstAktuell = istAktuell) {
  if (!spielerLauf) return false;
  const adresse = spielerLauf.url;

  if ((nachricht.reason === "sync-timeout" || nachricht.reason === "sync-pausiert")
    && spielerFolgenVorbereitung && nachricht.syncId === spielerFolgenVorbereitung.syncId) {
    const abgelaufen = nachricht.reason === "sync-timeout";
    wpLog(`restoring playback state state=paused grund=${nachricht.reason}`);
    spielerFolgenVorbereitung = null;
    spielerSyncBereit = null;
    spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, genau: false });
    // Die angehaltene Runde ist kein Fehlschlag: sie stand vorher und steht
    // jetzt auf der neuen Folge. Nur der abgelaufene Fristfall ist eine Meldung
    // wert.
    if (abgelaufen) sendToast("Nicht alle Geräte wurden bereit. Die Runde bleibt pausiert.");
    return true;
  }

  if (urteil.tun === "syncprepare" && (nachricht.reason === "episode-change" || nachricht.recovery === true)
    && nachricht.url && ((nachricht.recovery === true && !spielerQuelleTraegt(nachricht.url))
      || !istGleicheFolge(nachricht.url, adresse))) {
    if (watchpartySerienSchluessel(nachricht.url) !== watchpartySerienSchluessel(adresse)) return false;
    /*
     * Dieselbe Vorbereitung zweimal ist keine zweite.
     *
     * Beim Autoplay laeuft der Zaehler auf jedem Geraet ab, nicht nur beim
     * Ausloeser: jeder schickt sein "naechste Folge", und das Relay antwortet
     * jedem, der noch bei der alten steht, mit der Wiederholung derselben
     * Schranke. Wuerde die hier ein zweites Mal laden, saetze der neue Lauf
     * den gerade vorbereiteten Player mitten in seiner Vorbereitung zurueck -
     * und die Bereitmeldung, auf die die ganze Runde wartet, ginge verloren.
     */
    if (spielerFolgenVorbereitung && nachricht.syncId
      && spielerFolgenVorbereitung.syncId === nachricht.syncId) {
      wpLog(`ignoriere doppelte Vorbereitung syncId=${nachricht.syncId}`);
      return true;
    }
    wpLog(`episode transition start folge=${nachricht.episodeId || nachricht.url} `
      + `syncId=${nachricht.syncId} auftrag=${spielerLauf.id}`);
    const provider = spielerAnbieter();
    if (!provider) return false;
    // Die alte Folge sofort anhalten; die neue darf vor syncready/syncstart
    // weder automatisch spielen noch einen eigenen Play-Befehl ausloesen.
    spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, genau: false, wartenAufFolge: true });
    const vorbereitung = { syncId: nachricht.syncId, room: eintrag.room, key: eintrag.key };
    spielerFolgenVorbereitung = vorbereitung;
    let geladen;
    try {
      geladen = await ohneWatchpartyFolgenwechselEcho(provider, nachricht.url,
        () => direktFolgeSpielen(provider, nachricht.url, {
          startzeit: nachricht.recovery ? sanitizePositiveNumber(nachricht.position) : 0,
          neuLaden: nachricht.recovery === true, rundeWarten: true, istAktuell: quelleIstAktuell
        }));
    } catch {
      geladen = { ok: false, grund: "Die Folge konnte nicht geladen werden." };
    } finally {
      if (spielerFolgenVorbereitung === vorbereitung) spielerFolgenVorbereitung = null;
    }
    if (!istAktuell()) {
      // Aufgegeben, aber nicht stillschweigend.
      //
      // Wird diese Vorbereitung von einer neueren Nachricht ueberholt, war
      // das Laden umsonst - die Runde erfuhr davon aber nichts und wartete
      // die volle Frist auf eine Bereitmeldung, die niemand mehr schickt.
      // An der echten Runde gemessen waren das neunzig Sekunden, in denen
      // der Player angehalten stand und nichts mehr ging: das gemeldete
      // "Warten auf alle".
      //
      // Eine Absage kostet nichts. Uebernimmt wirklich eine neuere
      // Vorbereitung, meldet die sich selbst; und wo keine kommt, startet
      // die Runde ohne dieses Geraet und der Nachziehtakt holt es.
      watchparty.bereitZumStart(eintrag.key, eintrag.room, nachricht.syncId, false);
      return true;
    }
    if (!geladen?.ok) {
      spielerVorbereitungMelden("error", "Die Quelle konnte nicht geladen werden.", nachricht.url);
      spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, genau: false });
      sendToast(geladen?.grund || "Die nächste Folge konnte nicht vorbereitet werden.");
      // Und die Runde erfaehrt es. Ohne diese Absage warteten alle anderen die
      // volle Frist auf eine Bereitmeldung, die nicht mehr kommen kann - das
      // gemeldete "Warten auf alle", bei dem einer haengenblieb und der Rest
      // laengst in der neuen Folge stand.
      watchparty.bereitZumStart(eintrag.key, eintrag.room, nachricht.syncId, false);
      return true;
    }
  }

  /*
   * Das Nachfassen.
   *
   * Erwartet werden bei einem Folgenwechsel die Geraete, die den Titel
   * wirklich im Player haben. Wer in genau dem Augenblick keinen frischen
   * Stand hatte - eine Sekunde nach einem Wiederanschluss etwa -, bekommt die
   * Vorbereitung nicht und bliebe sonst auf der alten Folge sitzen: der
   * gemeinsame Start allein wechselt sie nicht, er springt und spielt nur.
   *
   * Deshalb gilt: ein Start fuer eine andere Folge derselben Serie holt diesen
   * Player nach. Er kommt dabei zu spaet und nicht auf die Millisekunde
   * genau - aber auf der richtigen Folge, und der naechste Abgleich richtet
   * ihn aus. Das ist der Unterschied zwischen "spaet" und "haengengeblieben".
   */
  // Nur eine Adresse, die wirklich eine Folge nennt. Der Rundenstand traegt
  // manchmal die blosse Staffelseite - die ist keine andere Folge, sondern
  // gar keine, und dafuer gibt es die Heilung in spielerRundenNachrichtPasst.
  if (urteil.tun === "syncstart" && nachricht.url
    && episodeIdentity(nachricht.url) && episodeIdentity(adresse)
    && !istGleicheFolge(nachricht.url, adresse)
    && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(adresse)) {
    const provider = spielerAnbieter();
    if (!provider) return false;
    const geladen = await ohneWatchpartyFolgenwechselEcho(provider, nachricht.url,
      () => direktFolgeSpielen(provider, nachricht.url,
        { startzeit: Math.max(0, Number(nachricht.position) || 0), rundeWarten: true, istAktuell: quelleIstAktuell }));
    if (!istAktuell()) return true;
    if (!geladen?.ok) {
      sendToast(geladen?.grund || "Die neue Folge konnte nicht geöffnet werden.");
      return true;
    }
    // Der Auftrag wartet absichtlich. Der syncstart ist waehrend des Ladens
    // bereits nur noch eine Momentaufnahme: inzwischen kann die Runde pausiert,
    // weitergelaufen oder gesprungen sein. Deshalb bleibt der neue Player hier
    // angehalten und fordert erst jetzt den frischen Hoststand an.
    watchparty.abgleichen(eintrag.key, eintrag.room);
    return true;
  }

  // Der Folgenwechsel richtet sich gerade an die, bei denen die alte Folge
  // steht - er wird deshalb vor der Folgenpruefung beantwortet.
  if (urteil.tun === "navigate") {
    if (!nachricht.url || istGleicheFolge(nachricht.url, adresse)) return true;
    // Nur innerhalb derselben Serie: niemand soll ungefragt woanders landen.
    if (watchpartySerienSchluessel(nachricht.url) !== watchpartySerienSchluessel(adresse)) return false;
    const provider = spielerAnbieter();
    if (!provider) return false;
    await ohneWatchpartyFolgenwechselEcho(provider, nachricht.url,
      () => direktFolgeSpielen(provider, nachricht.url, { startzeit: 0 }));
    return true;
  }

  // Die Adresse bleibt die erste Schranke. Nur die beobachtete Altlast aus
  // dem Direktbetrieb darf ueber die explizite Folgenkennung geheilt werden:
  // gleiche Serie, Rundenadresse ohne Folge, episodeId passt zum Player.
  // Sie gilt fuer Vorbereitung, Start und jede folgende Steuerung; sonst
  // wuerde ausgerechnet die zweite Phase wieder an der alten Adresse scheitern.
  if (!spielerRundenNachrichtPasst(eintrag, nachricht, urteil)) return false;

  const ereignis = watchpartyEreignis(nachricht, watchpartyLaeuftDanach(nachricht));

  // Gleichziehen: anhalten, genau auf die Stelle des Hosts. Der Host haelt nur
  // an, wo er ohnehin steht - seine Stelle ist ja das Ziel.
  if (urteil.tun === "syncprepare") {
    // Gleichziehen ohne syncId ist eine abschliessende Pause. Nur eine echte
    // Startschranke fordert Ready an und hebt die Sperre spaeter per syncstart
    // auf; auf eine sequenceId kann das Relay keine Bereitmeldung zuordnen.
    const bereitId = nachricht.syncId ? `${eintrag.room}:${nachricht.key}:${nachricht.syncId}` : "";
    spielerSyncBereit = bereitId ? { id: bereitId, key: eintrag.key, raum: eintrag.room,
      syncId: nachricht.syncId, auftragId: spielerLauf.id } : null;
    spielerBefehl({
      tun: "stelle",
      stelle: watchpartySync.zielZeitBerechnen(ereignis, watchparty.serverJetzt(eintrag.room)),
      frameTime: ereignis.frameTime,
      laufen: false,
      springen: true,
      genau: true,
      bereitId
    });
    return true;
  }

  // Die laufende Messung des Hosts. Sie ist keine Korrektur - meistens folgt
  // nichts daraus, und genau das ist der Sinn: jeder Sprung ruckelt.
  if (urteil.tun === "drift") {
    const ziel = watchpartySync.zielZeitBerechnen(ereignis, watchparty.serverJetzt(eintrag.room));
    const jetzt = Date.now();
    // Der eigene Stand altert zwischen zwei Takten. Ohne das Weiterrechnen
    // waere die Messung um bis zu eine Sekunde daneben - und die Grenze liegt
    // bei fuenf.
    const eigene = spielerTakt.laeuft
      ? spielerTakt.stelle + Math.max(0, (jetzt - spielerTakt.at) / 1000)
      : spielerTakt.stelle;
    const urteilDrift = watchpartySync.driftEntscheiden(spielerDrift, {
      jetzt,
      drift: eigene - ziel,
      laeuft: spielerTakt.laeuft && ereignis.playing,
      puffert: spielerTakt.puffert
    });
    // "hard-seek" heisst der einzige Fall, in dem gesprungen wird - so nennt
    // ihn driftEntscheiden, so fragt das Skript im Hoster-Rahmen danach
    // (watchparty-sync.js) und so die Bruecke auf Android. Hier stand
    // "springen": ein Wort, das nie zurueckkommt. Damit hatte der eigene
    // Player keine Notbremse - wer einmal fuenf Sekunden hinterherhing, blieb
    // es fuer den Rest der Folge.
    if (urteilDrift === "hard-seek") {
      console.log(`[watchparty-sync] {"player":"direkt","drift":${(eigene - ziel).toFixed(1)},"tun":"springen"}`);
      spielerBefehl({ tun: "stelle", stelle: ziel, laufen: true, springen: true });
    }
    return true;
  }

  // Play, Pause und Sprung tragen alle dasselbe Urteil: "anwenden".
  //
  // Hier stand vorher eine Abfrage auf "pause", "play" und "seek" - drei
  // Werte, die {@link watchpartySync.steuerungEntscheiden} nie zurueckgibt.
  // Es benennt die Aktion nicht noch einmal, denn sie steht in der Nachricht;
  // was es entscheidet, ist *ob* etwas zu tun ist. Damit fiel jede Pause und
  // jedes Weiter aus der Runde durch bis zum `return false`, und von dort in
  // den Weg fuer die Anbieteransichten - wo im Direktbetrieb kein Video
  // laeuft, sondern die Werkbank auf einer Staffelseite steht. Am eigenen
  // Player kam aus der Runde also nichts an ausser dem gemeinsamen Start.
  if (urteil.tun === "anwenden" || urteil.tun === "syncstart") {
    spielerSyncBereit = null;
    const laufen = watchpartyLaeuftDanach(nachricht);
    const springen = !urteil.nichtSpringen;
    /*
     * Nicht "so schnell du kannst", sondern "um 12:00:00,600".
     *
     * Der Host bekommt keinen Vorlauf: er laeuft schon, und sein Bild ist die
     * Vorlage. Alle anderen springen auf die Stelle, an der er in einem halben
     * Augenblick stehen wird, machen sich fertig - und lassen dann zusammen
     * los. Vorher war es die Stelle von *jetzt* und ein sofortiges play(); die
     * Zeit fuers Springen und Puffern lag danach also als Rueckstand fest, und
     * die Notbremse greift erst bei fuenf Sekunden.
     */
    const plan = watchpartySync.startPlan(
      ereignis,
      watchparty.serverJetzt(eintrag.room),
      laufen ? watchpartySync.START_VORLAUF_MS : 0
    );
    wpLog(`${laufen ? "PLAY" : "PAUSE"} event source=remote `
      + `grund=${urteil.grund || nachricht.action} stelle=${plan.stelle.toFixed(2)}`
      + `${nachricht.resync ? " (abgleich)" : ""}`);
    spielerBefehl({
      tun: "stelle",
      // Steht der Absender, ist seine Stelle die Antwort: zielZeitBerechnen
      // schlaegt die Laufzeit der Nachricht nur auf, wenn danach etwas laeuft.
      stelle: plan.stelle,
      frameTime: ereignis.frameTime,
      laufen,
      // Der Host springt nicht auf seine eigene Stelle - das laesst nur neu
      // puffern. So steht es auch im Player (steuernAusRunde). Auf den
      // verabredeten Zeitpunkt wartet er trotzdem.
      springen,
      wartenMs: plan.wartenMs,
      startLokal: laufen ? Date.now() + plan.wartenMs : 0,
      // Pause und gezielter Sprung muessen sitzen: der Empfaenger misst nach.
      genau: urteil.genau
    });
    return true;
  }
  return false;
}

/** Der Live-Takt des eigenen Players, auch ausserhalb einer Watchparty. */
ipcMain.on("spieler:takt", (ereignis, takt) => {
  if (!vomSpieler(ereignis)) return;
  if (takt?.auftragId !== spielerLauf.id) return;
  spielerTakt = {
    stelle: sanitizePositiveNumber(takt?.stelle),
    // Die Dauer geht mit: die Fernbedienung zeigt einen Balken, und ein Balken
    // ohne Laenge ist keiner.
    dauer: sanitizePositiveNumber(takt?.dauer),
    laeuft: Boolean(takt?.laeuft),
    puffert: Boolean(takt?.puffert),
    rundeWarten: Boolean(takt?.rundeWarten),
    at: Date.now()
  };
  geraeteWiedergabeMelden(spielerLauf.url, spielerLauf.titel, {
    currentTime: takt?.stelle, duration: takt?.dauer,
    paused: !takt?.laeuft, ended: Boolean(takt?.beendet)
  });
  meldeWatchpartyStandAusSpieler(spielerTakt.stelle, !spielerTakt.laeuft, takt?.frameTime);
});

/**
 * Pause, Weiter und Sprung des Zuschauers - sofort an die anderen.
 *
 * Nur, was der Mensch hier getan hat. Was aus der Runde kam, kommt nicht
 * zurueck: sonst haette jede Pause eine Antwort, und die Antwort eine Antwort.
 */
ipcMain.on("spieler:aktion", (ereignis, aktion, stelle) => {
  if (!vomSpieler(ereignis)) return;
  const runde = spielerRunde();
  if (!runde) return;
  const name = String(aktion || "");
  const wo = sanitizePositiveNumber(stelle);

  /*
   * Play ist kein Losfahren mehr, sondern eine Verabredung.
   *
   * Wer drueckt, bleibt stehen. Der Zeitpunkt wird vorgeschlagen (die eigene
   * Uhr kennt ihren Versatz zum Relay aus Ping/Pong), das Relay nimmt ihn an
   * oder setzt einen eigenen, und alle - der Ausloeser eingeschlossen - fahren
   * zu diesem Augenblick los. Vorher lief der Ausloeser sofort und die anderen
   * holten auf; der Rueckstand war die Laufzeit der Nachricht plus Puffern.
   */
  wpLog(`${name.toUpperCase()} event source=user stelle=${wo.toFixed(2)}`);
  if (name === "play") {
    const jetzt = watchparty.serverJetzt(runde.raum);
    const startAt = jetzt == null ? 0 : jetzt + watchpartySync.START_VORLAUF_MS;
    watchparty.steuernMitEinstellung(runde.key, "play", wo, runde.adresse, runde.raum, { startAt });
    // Der Absender wartet auf dieselbe bestaetigte Verabredung wie alle anderen.
    return;
  }
  watchparty.steuernMitAdresse(runde.key, name, wo, runde.adresse, runde.raum);
});

/**
 * Das Tempo, das der Host fuer die Runde stellt.
 *
 * Ohne Runde bleibt es eine Sache dieses Players - er hat es schon gesetzt,
 * bevor er es hier meldet, und niemand sonst geht es etwas an.
 */
ipcMain.on("spieler:tempo", (ereignis, tempo) => {
  if (!vomSpieler(ereignis)) return;
  const runde = spielerRunde();
  if (!runde) return;
  watchparty.steuernMitEinstellung(runde.key, "tempo", spielerTakt.stelle, runde.adresse, runde.raum,
    { tempo: watchpartySync.tempoLesen(tempo) });
});

/**
 * Das Tempo der Runde hier anwenden.
 *
 * Zwei Wege, weil es zwei Player gibt: der eigene bekommt eine Zahl, die
 * Anbieteransicht ein kleines Skript auf `playbackRate` - die eine Stelle, die
 * jeder HTML-Player hat, ob seine Bedienung sie anbietet oder nicht.
 */
function tempoAusRundeSetzen(tempo) {
  const wert = watchpartySync.tempoLesen(tempo);
  if (spielerLauf && spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:rundentempo", wert, spielerRundenEinstellung().binHost);
    return;
  }
  for (const [, view] of providerViews) {
    if (!isLiveView(view)) continue;
    executeJavaScriptInMediaFrames(view, watchpartySync.tempoScript(wert)).catch(() => []);
  }
}

/**
 * Die Fassung der Runde hier anwenden.
 *
 * Nur im eigenen Player: dort steht die Hosterliste, und ein Wechsel ist ein
 * neuer Aufruf derselben Folge mit einem anderen Link. In der Anbieteransicht
 * hiesse dasselbe, die Seite neu zu laden und blind eine Flagge zu treffen -
 * das waere geraten, und ein falsch geratener Wechsel ist schlimmer als eine
 * fremde Fassung.
 *
 * Wer die Fassung schon hat, ruehrt sich nicht: sonst laedt jede Meldung den
 * Player neu.
 */
async function fassungAusRundeSetzen(fassungName, hosterName) {
  if (!spielerLauf) return;
  const ziel = linkFuerFassung(spielerLauf.hosterliste, fassungName, hosterName);
  if (!ziel || ziel.adresse === spielerLauf.link) return;
  // Schon in der richtigen Fassung, und der Hoster passt auch? Dann bleibt es
  // dabei - ein Wechsel waere ein Neuladen ohne Anlass.
  const laeuft = (spielerLauf.hosterliste || []).find((eintrag) => eintrag.adresse === spielerLauf.link);
  if (laeuft && fassungsname(laeuft).toLowerCase() === fassungsname(ziel).toLowerCase()
    && (!hosterName || String(spielerLauf.hoster || "").toLowerCase() === String(hosterName).toLowerCase())) {
    return;
  }
  const provider = spielerAnbieter();
  if (!provider) return;
  console.log(`[ELFIX WATCHPARTY] Fassung der Runde: ${fassungsname(ziel)} (${ziel.hoster || "?"})`);
  await direktFolgeSpielen(provider, spielerLauf.url, {
    hosterLink: ziel.adresse,
    hosterWahl: ziel,
    startzeit: sanitizePositiveNumber(spielerTakt.stelle)
  });
}

/**
 * Gibt es hier mindestens einen Player, fuer den das Ereignis bestimmt ist?
 *
 * Der Reihenfolgenmerker wird nur fuer angenommene Ereignisse fortgeschrieben.
 * Geschieht das schon vor der Folgenpruefung, kann eine Nachricht fuer eine
 * andere Folge eine noch laufende, gueltige Vorbereitung nach ihrem await
 * unbemerkt abbrechen.
 */
function watchpartySteuerungHatZiel(eintrag, nachricht, urteil) {
  if (urteil.tun === "tempo" || urteil.tun === "fassung") return true;
  if (spielerRundenNachrichtPasst(eintrag, nachricht, urteil)) return true;

  const gemeint = nachricht.url || eintrag.live?.url || eintrag.url;
  for (const [, view] of providerViews) {
    if (!isLiveView(view)) continue;
    const offen = view.webContents.getURL();
    if (urteil.tun === "navigate") {
      if (nachricht.url
        && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(offen)) return true;
      continue;
    }
    // Eine Vorbereitung darf innerhalb derselben Serie erst zur Ziel-Folge
    // navigieren. Alle uebrigen Befehle brauchen die bereits offene Folge.
    if (urteil.tun === "syncprepare" && nachricht.url
      && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(offen)) return true;
    // Derselbe Nachholfall wie beim eigenen Player: ein gemeinsamer Start ist
    // zugleich die sichere zweite Chance fuer ein Geraet, das die
    // Vorbereitung der neuen Folge verpasst hat.
    if (urteil.tun === "syncstart" && nachricht.url
      && episodeIdentity(nachricht.url) && episodeIdentity(offen)
      && !istGleicheFolge(nachricht.url, offen)
      && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(offen)) return true;
    if (istGleicheFolge(gemeint, offen)
      && watchpartyPasstZurFolge(nachricht.episodeId, offen)) return true;
  }
  return false;
}

async function applyWatchpartyControl(nachricht) {
  // Nur die Runde steuert, in der dieses Geraet gerade schaut. Sonst wuerde
  // eine Pause aus der einen Watchparty die andere mit anhalten, obwohl dort
  // derselbe Anime nur zufaellig auch laeuft.
  const aktiv = aktiverWatchpartyRaum();
  if (!aktiv || (nachricht.room && nachricht.room !== aktiv)) return;
  const eintrag = watchpartyEintrag(nachricht.key, nachricht.room || aktiv);
  if (!eintrag) return;

  if (nachricht.action === "nextfailed") {
    const wartend = spielerLauf?.naechsteWartend;
    if (wartend && wartend.raum === (nachricht.room || aktiv) && wartend.key === nachricht.key
      && wartend.fromEpisodeId === nachricht.fromEpisodeId) {
      spielerLauf.naechsteWartend = null;
      spielerBefehl({ tun: "weiter-fehler", auftragId: spielerLauf.id,
        grund: String(nachricht.grund || "Die nächste Folge konnte nicht ermittelt werden.") });
    } else if (!spielerLauf) sendToast(String(nachricht.grund || "Die nächste Folge konnte nicht ermittelt werden."));
    return;
  }

  if (nachricht.action === "nextrequest") {
    if (eintrag.hostId && eintrag.hostId === eintrag.myId) {
      if (spielerLauf) {
        const kennung = episodeIdentity(spielerLauf.url);
        const stand = spielerFillerEinstellung();
        if (kennung && nachricht.fromEpisodeId === `s${kennung.season}e${kennung.episode}`
          && nachricht.fillerVersion === stand.fillerVersion) {
          const provider = spielerAnbieter();
          if (provider) await spielerNaechsteNachtragen(provider, spielerLauf.url);
        }
      } else {
        await watchpartyNaechsteAusSeiteMelden(eintrag, nachricht);
      }
    }
    return;
  }
  if (nachricht.action === "syncprepare" && spielerLauf) spielerLauf.naechsteWartend = null;

  if (nachricht.action === "syncrecover") {
    spielerWiederherstellungBeginnen(eintrag, nachricht);
    return;
  }
  if (nachricht.action === "syncfailed") {
    if (spielerWiederherstellung?.key === eintrag.key && spielerWiederherstellung.room === eintrag.room
      && spielerWiederherstellung.syncId === nachricht.syncId) spielerWiederherstellungAbbrechen(false);
    if (spielerLadeSchranke?.key === eintrag.key && spielerLadeSchranke.room === eintrag.room
      && spielerLadeSchranke.syncId === nachricht.syncId) {
      spielerLadeSchranke = null;
      spielerSyncBereit = null;
      spielerBefehl({ tun: "stelle", stelle: spielerTakt.stelle, laufen: false, springen: false, genau: false });
    }
    return;
  }

  // Nachrichten koennen sich unterwegs ueberholen. Ein verspaetetes Play darf
  // nicht nach einem neueren Pause angewendet werden - sonst laeuft ein Geraet
  // weiter, das alle anderen laengst angehalten haben.
  const merker = `${nachricht.room || aktiv}|${nachricht.key}`;
  // Was mit diesem Befehl zu geschehen hat, entscheidet watchparty-sync.js -
  // dieselbe Funktion, die Android ueber die Bruecke fragt. Was hier steht, ist
  // nur noch die Ausfuehrung: mehrere Ansichten, Overlays, Electron.
  const urteil = watchpartySync.steuerungEntscheiden(nachricht, {
    letzter: watchpartyLetztesEreignis.get(merker),
    // Bin ich der Host, gilt meine Stelle - ich ruecke nicht, die anderen
    // kommen zu mir. Pause und Weiter mache ich mit, damit ich nicht davonlaufe.
    binHost: Boolean(eintrag.hostId) && eintrag.hostId === eintrag.myId,
    hostId: eintrag.hostId,
    meineId: eintrag.myId,
    // Die Folgenpruefung je Ansicht steht weiter unten - hier ist nur die
    // Frage, ob es ueberhaupt eine gibt.
    gleicheAdresse: true,
    offen: null
  });
  if (urteil.tun === "nichts") {
    if (urteil.grund === "veraltet") {
      console.log(`[watchparty-sync] {"action":"stale","ignored":"${nachricht.action}"}`);
      wpLog(`ignored stale event aktion=${nachricht.action} folge=${nachricht.episodeId || "?"}`);
    }
    return;
  }

  // Erst eine Nachricht, die mindestens einen wirklichen Player treffen kann,
  // darf aeltere asynchrone Arbeit fuer diese Runde ungueltig machen.
  if (!watchpartySteuerungHatZiel(eintrag, nachricht, urteil)) return;
  if (urteil.merken) watchpartyLetztesEreignis.set(merker, urteil.merken);
  const angenommen = watchpartyLetztesEreignis.get(merker);
  const istAktuell = () => watchpartyLetztesEreignis.get(merker) === angenommen;
  // Eine manuelle Anbieterfreigabe kann die Startschranke ueberleben. Pause
  // oder ein neuer Start derselben Folge ersetzt deren Steuerung, aber nicht
  // ihren offenen Quellenauftrag. Dessen Signal und Spieler-ID pruefen die
  // Lade-/Uebergabefunktionen weiterhin; eine andere Folge gilt hier nie.
  if (urteil.tun === "syncprepare" && nachricht.syncId && spielerLauf) {
    spielerLadeSchranke = { key: eintrag.key, room: eintrag.room, syncId: nachricht.syncId,
      url: nachricht.url || spielerLauf.url, position: sanitizePositiveNumber(nachricht.position),
      frameTime: nachricht.frameTime };
    if (nachricht.recovery && spielerWiederherstellung?.syncId === nachricht.syncId) {
      spielerWiederherstellung.phase = "rejoining";
    }
    spielerVorbereitungMelden((nachricht.recovery && !spielerQuelleTraegt(spielerLadeSchranke.url))
      || !spielerLauf.quelle?.adresse
      || !istGleicheFolge(spielerLauf.url, spielerLadeSchranke.url) ? "source-search" : "video-loading",
    "", spielerLadeSchranke.url);
  } else if (urteil.tun === "syncstart") {
    spielerLadeSchranke = null;
    spielerWiederherstellung = null;
    spielerVorbereitungsAnzeige = null;
    spielerVorbereitungSenden();
  } else if (["pause", "seek", "navigate"].includes(nachricht.action)) {
    spielerLadeSchranke = null;
    if (spielerWiederherstellung) spielerWiederherstellungAbbrechen(false);
  }
  const wiederherstellungsGeneration = spielerWiederherstellungsGeneration;
  const quelleIstAktuell = () => wiederherstellungsGeneration === spielerWiederherstellungsGeneration
    && (istAktuell() || Boolean(angenommen?.episodeId
    && watchpartyLetztesEreignis.get(merker)?.episodeId === angenommen.episodeId
    && spielerLauf && istGleicheFolge(spielerLauf.url, nachricht.url)));

  const binHost = Boolean(eintrag.hostId) && eintrag.hostId === eintrag.myId;

  // Tempo und Fassung halten nichts an und springen nirgendwohin - sie stellen
  // ein. Deshalb laufen sie vor der ganzen Stellenrechnung heraus.
  if (urteil.tun === "tempo") {
    tempoAusRundeSetzen(urteil.tempo);
    return;
  }
  if (urteil.tun === "fassung") {
    await fassungAusRundeSetzen(urteil.fassung, urteil.hoster).catch(() => {});
    return;
  }

  // Laeuft der eigene Player, gehoert der Befehl ihm. Er bekommt ihn als Zahl
  // und nicht als eingespieltes Skript - das Video gehoert uns.
  if (spielerLauf && await spielerSteuernAusRunde(eintrag, nachricht, urteil, binHost, istAktuell, quelleIstAktuell)) return;
  if (!istAktuell()) return;

  const ansichtFolgeNachholen = urteil.tun === "syncstart" && nachricht.url
    && [...providerViews.values()].some((view) => {
      if (!isLiveView(view)) return false;
      const offen = view.webContents.getURL();
      return Boolean(episodeIdentity(nachricht.url) && episodeIdentity(offen)
        && !istGleicheFolge(nachricht.url, offen)
        && watchpartySerienSchluessel(nachricht.url) === watchpartySerienSchluessel(offen));
    });
  const nachholAutostarts = new Map();

  // Wechselt der Host die Folge, ziehen die anderen nach - aber nur innerhalb
  // derselben Serie, damit niemand ungefragt woanders landet.
  if (urteil.tun === "navigate") {
    await followWatchpartyEpisode(eintrag, nachricht);
    return;
  }

  // Gemeinsam gleichziehen: anhalten, auf dieselbe Stelle, Bereitmeldung.
  if (urteil.tun === "syncprepare") {
    await prepareWatchpartySync(eintrag, nachricht, istAktuell);
    return;
  }
  if (urteil.tun === "syncstart") {
    sendWatchpartyLive({ active: true, live: true, key: eintrag.key, title: eintrag.title, syncing: false });
    // Und dasselbe Nachfassen wie beim eigenen Player: wer die Vorbereitung
    // nicht bekommen hat, steht sonst weiter bei der alten Folge.
    // followWatchpartyEpisode laesst Ansichten in Ruhe, die schon dort sind.
    await followWatchpartyEpisode(eintrag, {
      ...nachricht,
      action: "navigate",
      // Beim Nachholen kennt diese Nachricht bereits den autoritativen
      // Laufzustand. Der gewoehnliche Seiten-Autostart darf ihm nicht
      // zuvorkommen, besonders wenn die Runde am Ziel pausiert ist.
      vorbereiten: ansichtFolgeNachholen
    });
    // Ein neuerer Befehl fuer dieselbe Zielfolge darf das notwendige Laden
    // nicht abbrechen. Der alte Nachholauftrag bringt die Quelle nur bis zu
    // einem angehaltenen Video; danach fragt er ohnehin den frischen Stand ab.
    if (!istAktuell() && !ansichtFolgeNachholen) return;
    if (ansichtFolgeNachholen) {
      for (const [providerId, view] of providerViews) {
        if (!isLiveView(view) || !istGleicheFolge(nachricht.url, view.webContents.getURL())) continue;
        const provider = providers.find((item) => item.id === providerId);
        if (provider) {
          const auftrag = scheduleProviderAutoplay(provider, view,
            { fullscreen: false, expectUrl: nachricht.url, durationMs: 60000, preparePaused: true });
          if (auftrag) nachholAutostarts.set(provider.id, auftrag);
        }
      }
    }
  }

  const ereignis = watchpartyEreignis(nachricht, watchpartyLaeuftDanach(nachricht));
  const genau = urteil.genau;

  // Die laufende Messung. Sie ist keine Korrektur - der Player entscheidet
  // selbst, ob daraus etwas folgt, und meistens folgt nichts.
  if (urteil.tun === "drift") {
    for (const [, view] of providerViews) {
      if (!isLiveView(view)) continue;
      const offen = view.webContents.getURL();
      if (!istGleicheFolge(nachricht.url || eintrag.live?.url || eintrag.url, offen)) continue;
      if (!watchpartyPasstZurFolge(nachricht.episodeId, offen)) continue;
      await executeJavaScriptInMediaFrames(
        view,
        watchpartyDriftScript(ereignis)
      ).catch(() => []);
    }
    return;
  }

  // Nur anwenden, wo genau dieselbe Folge offen ist - nicht bloss dieselbe
  // Serie. Wer eine Folge zurueckliegt, soll nicht mitpausiert werden.
  // Beim Nachholen kann das Video erst nach der Navigation entstehen. Dann
  // wird begrenzt weiterprobiert, ohne einen eigenen Autostart daneben zu
  // stellen.
  const anwendenBis = ansichtFolgeNachholen ? Date.now() + 60000 : 0;
  let angewendet = false;
  do {
    for (const [providerId, view] of providerViews) {
      if (!isLiveView(view)) continue;
      const offen = view.webContents.getURL();
      // Die Adresse des Absenders zaehlt. Danach kommt der laufende Stand der
      // Runde - beides folgt der aktuellen Folge. Der gebuchte Fortschritt stand
      // frueher an zweiter Stelle und war die aelteste Angabe von allen: nach
      // einem Folgenwechsel zeigte er noch minutenlang auf die Folge davor, und
      // damit fiel jede Pause durch diese Pruefung.
      if (!istGleicheFolge(nachricht.url || eintrag.live?.url || eintrag.url, offen)) continue;
      // Und derselbe Riegel noch einmal ueber die Folgenangabe der Nachricht.
      // Die Adresse allein reicht nicht: ein Ereignis der vorigen Folge kann
      // dieselbe Serien-Adresse tragen, wenn der Absender inzwischen gewechselt
      // hat und das Relay die alte Runden-Adresse mitschickt.
      if (!watchpartyPasstZurFolge(nachricht.episodeId, offen)) continue;
      const provider = providers.find((item) => item.id === providerId);
      // Der syncstart ist nach der Navigation bereits nur noch eine
      // Momentaufnahme. Den neuen Player deshalb zuerst sicher angehalten
      // finden; sobald er existiert, wird der frische Hoststand angefordert.
      const playerAktion = ansichtFolgeNachholen ? "pause"
        : (urteil.tun === "syncstart" && !watchpartyLaeuftDanach(nachricht) ? "pause" : nachricht.action);
      // Das Ereignis geht als Ganzes in den Player: dort wird die Zielzeit
      // ausgerechnet, und zwar noch einmal unmittelbar vor dem Start. Nur so
      // zaehlt auch die Zeit mit, die das Puffern gekostet hat.
      const antworten = await executeJavaScriptInMediaFrames(
        view,
        watchpartyApplyScript(playerAktion, ereignis, { genau, nichtSpringen: urteil.nichtSpringen })
      ).catch(() => []);
      const werte = (antworten || []).map((antwort) => antwort?.value ?? antwort?.result ?? antwort);
      // Nur eine bestaetigte Pause beweist, dass die Quelle wirklich da ist.
      // `fehlgeschlagen`, `abgebrochen` oder `ungenau` sind keine Bereitschaft.
      if (werte.some((wert) => wert === "pausiert")) angewendet = true;
      if (provider && (!ansichtFolgeNachholen || angewendet)) {
        logMediaDiagnostic(provider, offen, "watchparty", `${nachricht.from || "Jemand"}: ${nachricht.action}`, {});
      }
      if (ansichtFolgeNachholen && angewendet && provider) {
        stopAutoplayRequest(provider.id, nachholAutostarts.get(provider.id));
      }
    }
    if (ansichtFolgeNachholen && !angewendet && Date.now() < anwendenBis) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  } while (ansichtFolgeNachholen && !angewendet && Date.now() < anwendenBis
    && aktiverWatchpartyRaum() === (nachricht.room || aktiv)
    && [...providerViews.values()].some((view) => isLiveView(view)
      && istGleicheFolge(nachricht.url, view.webContents.getURL())));
  for (const [providerId, auftrag] of nachholAutostarts) stopAutoplayRequest(providerId, auftrag);
  if (ansichtFolgeNachholen && angewendet) {
    watchparty.abgleichen(eintrag.key, eintrag.room);
    return;
  }
  if (!istAktuell()) return;
  sendWatchpartyLive({
      active: true,
      live: true,
      connected: watchparty.verbunden,
      key: nachricht.key,
      title: eintrag.title,
      hostName: eintrag.hostName || "",
      host: Boolean(eintrag.hostId) && eintrag.hostId === eintrag.myId,
      from: nachricht.from,
      action: nachricht.action
    });
}

// Die Oberflaeche zeigt an, wer gerade steuert.
/*
 * Die Spur der Runde.
 *
 * Play und Pause kommen aus drei Richtungen, und die Unterscheidung ist der
 * ganze Unterschied zwischen "der Zuschauer will das" und "der Player ist
 * gerade beschaeftigt":
 *
 *   user      - jemand hat hier gedrueckt
 *   runde     - ein Befehl der Runde wird hier angewendet
 *   technisch - Quellenwechsel, Laden, Startvorbereitung, Beitritt
 *
 * Genau diese Zuordnung stand bisher nirgends im Protokoll, und genau daran
 * ist der gemeldete Fehler zu erkennen: wer den letzten Halt ausgeloest hat.
 */
function wpLog(text) {
  console.log(`[WATCHPARTY] ${text}`);
}

function sendWatchpartyLive(info) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("watchparty:live", info);
}

// Der Stand je Geraet fuer die Leiste in der Kopfzeile: nur weiterreichen, was
// zu der Runde gehoert, in der hier gerade geschaut wird. Sonst zeigte die
// Leiste die Sekunden einer Watchparty, die man gar nicht offen hat.
function sendWatchpartyWatchstate(nachricht) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // Was hier "offen" ist, haengt daran, wo gerade gespielt wird.
  //
  // Laeuft der eigene Player, steht die Anbieteransicht laengst woanders - auf
  // der Staffelseite, die zuletzt gelesen wurde. Ihre Adresse zu fragen hiesse,
  // die Leiste ausgerechnet dort wegzulassen, wo das Bild ist. Dieselbe
  // Ueberlegung wie in meldeWatchpartyStandAusSpieler.
  const adresse = spielerLauf ? spielerLauf.url : (activeView?.webContents?.getURL() || "");
  const raum = watchpartyRaumForUrl(adresse);
  // Gilt diese Meldung der Seite, die gerade offen ist? Nur dann gehoert sie
  // in die Kopfzeile und in den Player. In die Karten gehoert sie immer -
  // dort will man sehen, wer bei welchem Titel gerade mitschaut. Vorher wurde
  // alles verworfen, was nicht zur offenen Seite passte, und die Karten
  // blieben stumm.
  const istOffen = Boolean(raum)
    && (!nachricht.room || nachricht.room === raum)
    && watchpartySerieForUrl(adresse) === nachricht.key;

  const hier = istOffen ? episodeIdentity(adresse) : null;
  const mitglieder = (nachricht.members || []).map((mitglied) => ({
    id: String(mitglied.id || ""),
    name: String(mitglied.name || "Gerät"),
    position: sanitizePositiveNumber(mitglied.position),
    paused: Boolean(mitglied.paused),
    buffering: Boolean(mitglied.buffering),
    playbackRate: Number(mitglied.playbackRate) > 0 ? Number(mitglied.playbackRate) : 1,
    frameTime: Number.isFinite(mitglied.frameTime) ? mitglied.frameTime : null,
    host: Boolean(mitglied.host),
    season: sanitizePositiveNumber(mitglied.season),
    episode: sanitizePositiveNumber(mitglied.episode),
    // Wie alt die Meldung ist, in Sekunden. Die Zahl kommt fertig vom Relay
    // und wird hier nicht nachgerechnet: sonst mischten sich zwei Uhren, und
    // jede Abweichung zwischen Rechner und Relay stuende in der Anzeige.
    age: Math.max(0, Number(mitglied.age) || 0),
    me: String(mitglied.id || "") === watchparty.geraetId
  }));

  // Dieselben Angaben dreifach: Kopfzeile, Player und Karten.
  if (istOffen) {
    zeigeLeisteImPlayer(mitglieder);
    spielerVorbereitungsAnzeige = nachricht.preparation
      ? { ...nachricht.preparation, key: nachricht.key, room: nachricht.room || raum,
        myId: watchparty.geraetId } : null;
    spielerVorbereitungSenden();
  }
  mainWindow.webContents.send("watchparty:watchstate", {
    key: nachricht.key,
    room: nachricht.room || raum || "",
    offen: istOffen,
    // Wer zuletzt gedrueckt hat - getrennt davon, wer gerade angehalten ist.
    pausedBy: String(nachricht.pausedBy || ""),
    lastAction: nachricht.lastAction || null,
    season: hier?.season || 0,
    episode: hier?.episode || 0,
    members: mitglieder
  });
}

// Auch allein muss die eigene Rolle den Player erreichen. Ob die Leiste
// sichtbar ist, entscheidet der Renderer erst nach dem Rechte-Update.
function zeigeLeisteImPlayer(mitglieder) {
  const leute = mitglieder.map((mitglied) => ({
      name: mitglied.me ? "Du" : mitglied.name,
      paused: mitglied.paused,
      host: mitglied.host,
      me: mitglied.me,
      zeit: formatUhr(mitglied.position + (mitglied.paused ? 0 : mitglied.age))
    }));
  // Der eigene Player bekommt sie als Nachricht und zeichnet sie selbst: seine
  // Seite gehoert uns, dort braucht es kein eingespritztes Skript und keine
  // Stile in Einzelteilen. Dasselbe Aussehen hat sie trotzdem - siehe
  // spieler.html.
  if (spielerLauf && spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:leiste", leute);
    return;
  }
  if (!isLiveView(activeView)) return;
  const script = `window.__elfixWpLeiste && window.__elfixWpLeiste(${JSON.stringify(leute)})`;
  executeJavaScriptInMediaFrames(activeView, script).catch(() => []);
}

// Sekunden als Uhrzeit - dieselbe Schreibweise wie in der Oberflaeche.
function formatUhr(sekunden) {
  const gesamt = Math.max(0, Math.round(Number(sekunden) || 0));
  const stunden = Math.floor(gesamt / 3600);
  const minuten = Math.floor((gesamt % 3600) / 60);
  const rest = gesamt % 60;
  const zwei = (wert) => String(wert).padStart(2, "0");
  return stunden > 0 ? `${stunden}:${zwei(minuten)}:${zwei(rest)}` : `${minuten}:${zwei(rest)}`;
}

// Die Sitzung des gerade laufenden Players. Fehlt sie noch, entsteht sie hier.
function watchpartySitzungFuer(providerId) {
  if (!watchpartySitzung.has(providerId)) watchpartySitzung.set(providerId, crypto.randomUUID());
  return watchpartySitzung.get(providerId);
}

// Der Weg, den es im Normalfall geht: die Seite meldet von selbst, sobald sich
// etwas tut. Kein Zeitgeber, kein Abfragen aller Frames - und damit ohne die
// Verzoegerung, die eine Umfrage zwangslaeufig hat.
function meldeWatchpartyStandAusSeite(view, position, pausiert, frameTime) {
  if (spielerLauf && isLiveView(spielerView)) return;
  if (!watchparty.aktiv || !isLiveView(view) || view !== activeView) return;
  // Liegt die Startseite oder eine andere Ansicht darueber, schaut hier
  // niemand mehr zu - dann gehoert dieses Geraet auch nicht in die Leiste.
  if (overlayReasons.size > 0) return;
  const adresse = view.webContents.getURL();
  const key = watchpartyLiveKeyForUrl(adresse);
  const raum = watchpartyRaumForUrl(adresse);
  if (!key || !raum) return;

  const sitzung = watchpartySitzungFuer(webContentsProvider.get(view.webContents.id) || "");
  watchpartyAbfrage.melden(view.webContents, JSON.stringify([adresse, key, raum, sitzung]));
  const identity = episodeIdentity(adresse);
  watchparty.meldeStand(key, {
    position: Number(position) || 0,
    paused: Boolean(pausiert),
    frameTime,
    url: adresse,
    season: identity?.season || 0,
    episode: identity?.episode || 0,
    playerSessionId: watchpartySitzungFuer(webContentsProvider.get(view.webContents.id) || "")
  }, raum);
}

// Rueckfallebene fuer Seiten, auf denen sich das Melde-Skript nicht einhaengen
// konnte - etwa weil der Player erst spaeter erscheint. Laeuft in grossem
// Abstand; im Normalfall hat die Seite laengst selbst gemeldet.
async function meldeWatchpartyStand() {
  if (!watchparty.aktiv || !watchparty.verbunden) return;
  // Der eigene Player meldet bereits direkt, auch im Miniplayer.
  if (spielerLauf && isLiveView(spielerView)) return;
  if (overlayReasons.size > 0) return;
  const view = activeView;
  if (!isLiveView(view)) return;
  const adresse = view.webContents.getURL();
  const key = watchpartyLiveKeyForUrl(adresse);
  const raum = watchpartyRaumForUrl(adresse);
  if (!key || !raum) return;

  const sitzung = watchpartySitzungFuer(webContentsProvider.get(view.webContents.id) || "");
  const kontext = JSON.stringify([adresse, key, raum, sitzung]);
  const probe = watchpartyAbfrage.beginnen(view.webContents, kontext);
  if (!probe) return;
  let proben;
  let aktuell = false;
  try {
    proben = await executeJavaScriptInMediaFrames(view, `(() => {
    const medien = Array.from(document.querySelectorAll("video")).filter((m) => Number(m.duration) > 0);
    const media = medien.sort((links, rechts) => rechts.duration - links.duration)[0];
    if (!media) return null;
    return { position: Number(media.currentTime) || 0, paused: Boolean(media.paused) };
  })()`).catch(() => []);
  } finally {
    aktuell = watchpartyAbfrage.beenden(view.webContents, kontext, probe);
  }
  if (!aktuell || !watchparty.aktiv || !watchparty.verbunden || !isLiveView(view)
    || view !== activeView || overlayReasons.size > 0 || (spielerLauf && isLiveView(spielerView))
    || view.webContents.getURL() !== adresse || watchpartyLiveKeyForUrl(adresse) !== key
    || watchpartyRaumForUrl(adresse) !== raum
    || watchpartySitzungFuer(webContentsProvider.get(view.webContents.id) || "") !== sitzung) return;

  const stand = (proben || [])
    .map((probe) => (probe && typeof probe === "object" && "value" in probe ? probe.value : probe))
    .find((probe) => probe && typeof probe === "object" && Number.isFinite(Number(probe.position)));
  if (!stand) return;

  const identity = episodeIdentity(adresse);
  watchparty.meldeStand(key, {
    position: Number(stand.position) || 0,
    paused: Boolean(stand.paused),
    url: adresse,
    season: identity?.season || 0,
    episode: identity?.episode || 0,
    playerSessionId: watchpartySitzungFuer(webContentsProvider.get(view.webContents.id) || "")
  }, raum);
}

// Ein offener Sprungwunsch je Anbieter. Er wird eingeloest, sobald tatsaechlich
// ein Video laeuft - vorher laesst sich die Stelle nicht setzen.
// Mit welcher Adresse ein Eintrag aus "Weiterschauen" geoeffnet wird.
//
// Fuer alle bisherigen Anbieter ist das unveraendert die gespeicherte Adresse:
// dort ist eine Folge eine Seite, und der Hoster erinnert sich selbst, wo man
// war. Nur YouTube kennt kein "diese Folge", sondern ein stundenlanges Video -
// dort bekommt die Adresse die Sekunde mit, an der es weitergehen soll.
//
// Zusaetzlich wird fuer YouTube der Nachsprung im Player vorgemerkt. YouTube
// ignoriert "t" gelegentlich, etwa wenn es selbst einen Stand gespeichert hat;
// dann zieht dieselbe Mechanik nach, die auch eine Watchparty an die geteilte
// Stelle bringt.
function oeffnenAdresse(provider, favorite) {
  const adresse = String(favorite?.url || "");
  if (!youtube.istYoutubeUrl(adresse)) return adresse;

  const stand = sanitizePositiveNumber(favorite?.currentTime || favorite?.position);
  const dauer = sanitizePositiveNumber(favorite?.duration);
  const ziel = youtube.fortsetzenUrl(adresse, stand, dauer);

  if (youtube.brauchtNachsprung(stand, dauer)) {
    merkeWatchpartySprung(provider.id, { position: stand });
    console.log(`[ELFIX YOUTUBE] weiter bei ${Math.floor(stand)}s: ${ziel}`);
  }
  return ziel;
}

// Merkt vor, dass nach dem Start einmal an eine Stelle gesprungen wird.
// Urspruenglich nur fuer die Watchparty gebaut, inzwischen auch der Weg, auf
// dem YouTube seinen Stand zurueckbekommt - die Mechanik ist dieselbe.
function merkeWatchpartySprung(providerId, fortschritt) {
  const ziel = sanitizePositiveNumber(fortschritt?.position);
  if (!providerId || ziel < 5) return;
  watchpartySprung.set(providerId, { position: ziel, at: Date.now() });
}

// Wurde eine Watchparty-Folge geoeffnet, wird einmal an die geteilte Stelle
// gesprungen. Groessere Abweichungen kommen vor, weil der Hoster selbst einen
// Stand speichert; kleine ignorieren wir, sonst ruckelt es nur.
async function applyWatchpartySeek(provider, view, progress) {
  const wunsch = watchpartySprung.get(provider.id);
  if (!wunsch) return;
  if (Date.now() - wunsch.at > WATCHPARTY_SPRUNG_GUELTIG_MS) {
    watchpartySprung.delete(provider.id);
    return;
  }
  if (!progress?.duration || progress.duration <= 0) return;
  if (Math.abs(Number(progress.currentTime || 0) - wunsch.position) <= 8) {
    watchpartySprung.delete(provider.id);
    return;
  }

  const script = `(() => {
    const ziel = ${wunsch.position};
    const videos = Array.from(document.querySelectorAll("video"))
      .filter((media) => Number(media.duration) > 0 && media.readyState > 1);
    const media = videos.sort((links, rechts) => rechts.duration - links.duration)[0];
    if (!media) return "kein-video";
    if (ziel >= media.duration - 5) return "ausserhalb";
    try {
      media.currentTime = ziel;
      return "gesprungen";
    } catch (_) {
      return "fehlgeschlagen";
    }
  })()`;
  const ergebnisse = await executeJavaScriptInMediaFrames(view, script).catch(() => []);
  const gesprungen = (ergebnisse || []).some((eintrag) => String(eintrag?.value || eintrag) === "gesprungen");
  if (!gesprungen) return;
  watchpartySprung.delete(provider.id);
  logMediaDiagnostic(provider, view.webContents.getURL(), "watchparty", `an ${Math.round(wunsch.position)}s gesprungen`, {});
}

// --- YouTube-Watchparty ------------------------------------------------------
//
// Ein eigener Modus, und zwar von Grund auf. Die Watchparty fuer Serien dreht
// sich um einen Titel: jemand stellt eine Serie ein, andere treten ihr bei, und
// wer etwas anderes oeffnet, ist draussen. Bei YouTube waere das falsch herum
// gedacht - dort ist nicht ein Video die Runde, sondern die Sitzung. Man klickt
// sich durch Empfehlungen, Suche und "Naechstes Video", und genau dieses
// Weiterklicken sollen alle mitmachen.
//
// Deshalb liegt die Wahrheit hier nicht bei einem Host, sondern beim Relay:
// welches Video, wo, ob es laeuft. Jeder darf das bewegen, jede Bewegung
// bekommt dort eine Nummer, und alle richten sich nach der zuletzt vergebenen.
//
// Geteilt wird ausschliesslich die gemeinsame Mediennavigation und Wiedergabe.
// Lautstaerke, Stumm, Vollbild, Fenstergroesse, Scrollstand, Untertitel und
// alles, was sonst am Geraet haengt, bleibt hier - es geht nirgends hinaus und
// kommt nirgendwo an.

// So oft wird nachgesehen, ob dieses Geraet noch bei der Runde steht. Bewusst
// traege: korrigiert wird erst ab 2,5 Sekunden und zweimal bestaetigt.
const YOUTUBE_ABGLEICH_TAKT_MS = 2000;
// So lange gilt ein Videowechsel, den die Runde ausgeloest hat, als erwartet.
// Meldet die Seite genau dieses Video als geoeffnet, ist das das Echo des
// Mitziehens und kein neuer Wunsch.
const YOUTUBE_ERWARTET_MS = 20000;
// Nach dem Laden einer Seite braucht YouTube einen Moment, bis ein Video mit
// Laufzeit dasteht. Deshalb wird der Raumzustand mehrfach nachgereicht statt
// einmal auf gut Glueck.
const YOUTUBE_NACHZIEHEN_MS = [1200, 3000, 6500];

// Das Video, auf das dieses Geraet gerade gezogen wird.
let youtubeErwartet = null;

const youtubeParty = new YoutubeWatchparty({
  senden: (raum, nachricht) => watchparty.youtubeSenden(raum, nachricht),
  // Der gemessene Uhrversatz kommt aus der Verbindung, die beide Modi teilen.
  // Ohne ihn waere jede Hochrechnung "wo steht die Runde jetzt?" um die
  // Differenz zweier Systemuhren daneben.
  serverJetzt: (raum) => watchparty.serverJetzt(raum),
  onState: (zustand, hinweis) => { applyYoutubeParty(zustand, hinweis).catch(() => {}); },
  onQueue: (nachricht) => raumQueueNachricht(nachricht, "youtube"),
  onStatus: (status) => {
    sendYoutubePartyState(status);
    youtubeSponsorblockRolleAktualisieren(status);
  }
});

let youtubeSponsorblockRolle = "";
function youtubeSponsorblockRolleAktualisieren(status = youtubeParty.status()) {
  const rolle = [
    Boolean(status.enabled), Boolean(status.connected), Boolean(status.joined),
    Boolean(status.sponsorblockAutomatic)
  ].join(":");
  if (rolle === youtubeSponsorblockRolle) return;
  youtubeSponsorblockRolle = rolle;
  const ziel = youtubeAnsicht();
  if (!ziel) return;
  const url = ziel.view.webContents.getURL();
  if (youtube.istYoutubeUrl(url)) installSponsorblock(ziel.view, url).catch(() => {});
}

// Welcher Raum fuehrt die YouTube-Runde? Genau einer, und nur solange die
// Watchparty ueberhaupt laeuft und diesen Raum kennt.
function youtubePartySync() {
  const konfiguration = watchpartySettings();
  youtubeParty.kennung(watchparty.geraetId || konfiguration.deviceId || "");
  const gewuenscht = String(konfiguration.youtubeRoom || "").trim();
  const raum = (watchparty.status().rooms || []).find((eintrag) => eintrag.room === gewuenscht);
  if (!watchparty.aktiv || !gewuenscht || !raum) {
    youtubeParty.ausschalten();
    youtubeStoebern = false;
    youtubeLetzteId = "";
    return;
  }
  youtubeParty.einschalten(gewuenscht);
  youtubeParty.verbindung(gewuenscht, Boolean(raum.connected));
}

// Die Anbieteransicht, in der YouTube laeuft. Gibt es sie noch nicht - weil
// YouTube in dieser Sitzung nie offen war -, gibt es auch nichts zu steuern:
// beim ersten Oeffnen haengt sich die Runde von selbst an.
function youtubeAnsicht() {
  const provider = enabledProviders().find((eintrag) => youtube.istYoutubeUrl(eintrag.startUrl));
  if (!provider) return null;
  const view = providerViews.get(provider.id);
  return isLiveView(view) ? { provider, view } : null;
}

function youtubeVideoIdAus(url) {
  return youtube.videoKennung(url)?.id || "";
}

// --- Stoebern: auf YouTube herumgehen, ohne die Runde mitzunehmen ------------
//
// Der gemeldete Fall: waehrend die Runde laeuft, will jemand auf die
// Startseite - das naechste Video suchen, in den Abos nachsehen, einen Kanal
// aufmachen. Bisher ging das nicht. Er wurde beim naechsten Takt in das Video
// der Runde zurueckgeholt, und weil dieses Zurueckholen die Seite neu laedt und
// den Player anlaufen laesst, meldete sein Geraet gleich darauf Stelle und
// Laufzustand - womit es die anderen mitzog. Ein Blick auf die Startseite riss
// also die ganze Runde herum.
//
// Deshalb dieser Zustand. Er ist bewusst schmal:
//
//   Er entsteht, wenn jemand von einem Video weg auf eine YouTube-Seite ohne
//   Video geht. "Von einem Video weg" ist die halbe Regel - wer YouTube frisch
//   oeffnet, landet ebenfalls auf der Startseite, und der gehoert in die Runde
//   geholt und nicht in Ruhe gelassen.
//
//   Er endet, sobald wieder ein Video offen ist. Das ist zugleich der Weg, ein
//   anderes Video fuer alle auszuwaehlen: aufmachen genuegt, den Rest tut
//   meldeYoutubeVideowechsel wie bisher.
//
//   Solange er gilt, wird nichts angewendet und nichts gemeldet. Beides, denn
//   beide Richtungen waren gemeint: niemand zieht mich, ich ziehe niemanden.
let youtubeStoebern = false;
// Die zuletzt gesehene Videokennung in der YouTube-Ansicht. Sie unterscheidet
// "kommt von einem Video" von "war noch nie bei einem".
let youtubeLetzteId = "";

// Nach jeder Navigation in der YouTube-Ansicht: wo steht dieses Geraet?
function youtubeStandortMerken(view, url) {
  const ziel = youtubeAnsicht();
  if (!ziel || ziel.view !== view) return;
  if (!youtubeParty.aktiv) {
    youtubeStoebern = false;
    youtubeLetzteId = "";
    return;
  }
  // Ganz weg von YouTube ist kein Stoebern, sondern etwas anderes tun. Daran
  // aendert sich hier nichts - die Ansicht steht dann ohnehin still.
  if (!youtube.istYoutubeUrl(url)) return;

  const videoId = youtubeVideoIdAus(url);
  if (videoId) {
    youtubeStoebern = false;
    youtubeLetzteId = videoId;
    return;
  }
  // Eine YouTube-Seite ohne Video: Startseite, Suche, Kanal, Abos.
  if (youtubeLetzteId && !youtubeStoebern) {
    youtubeStoebern = true;
    sendYoutubePartyState();
  }
}

// Ob dieses Geraet gerade stoebert - und die Runde es deshalb in Ruhe laesst.
function youtubeStoebertGerade() {
  if (!youtubeParty.aktiv || !youtubeStoebern) return false;
  const ziel = youtubeAnsicht();
  if (!ziel) {
    youtubeStoebern = false;
    return false;
  }
  // Steht doch wieder ein Video da, ist das Stoebern vorbei - auch ohne
  // Navigationsereignis.
  if (youtubeVideoIdAus(ziel.view.webContents.getURL())) {
    youtubeStoebern = false;
    return false;
  }
  return true;
}

// Zurueck in die Runde. Ausdruecklich gewollt heisst: das Stoebern endet hier
// und nicht erst bei der naechsten Navigation.
function youtubeStoebernBeenden() {
  youtubeStoebern = false;
}

// Gehoert diese Adresse dem YouTube-Modus? Diese Frage entscheidet zugleich,
// dass die Watchparty fuer Serien hier nichts zu suchen hat - siehe
// watchpartySerieForUrl.
function youtubeModusGiltFuer(url) {
  return youtubeParty.aktiv && Boolean(youtubeVideoIdAus(url));
}

// "Titel - YouTube" ist der Seitentitel, nicht der des Videos.
function youtubeVideotitel(view) {
  const roh = String(view?.webContents?.getTitle?.() || "").trim();
  return roh.replace(/\s*[-–—]\s*YouTube\s*$/i, "").slice(0, 200);
}

// --- Was hier passiert, erfahren die anderen ---------------------------------

// Play, Pause und Sprung aus dem eigenen Player. Der Echoschutz sitzt in der
// Seite (siehe youtube-sync.js): was gerade auf Anweisung von aussen geschehen
// ist, kommt hier gar nicht erst an.
function meldeYoutubeAktion(view, aktion, position, pausiert) {
  if (youtubeQueueVorbereitung) return;
  if (aktion === "ended") {
    const ziel = youtubeAnsicht();
    if (!ziel || ziel.view !== view || !youtubeParty.beigetreten || youtubeStoebertGerade()) return;
    const videoId = youtubeVideoIdAus(view.webContents.getURL());
    if (!videoId || videoId !== youtubeParty.stand?.videoId) return;
    const queue = raumQueueStatus(youtubeParty.raum, "youtube");
    if (queue.connected && queue.supported && queue.selectedId) youtubeParty.queueAdvance?.(queue.selectedId, videoId);
    return;
  }
  if (!youtubeParty.aktiv) return;
  // Wer stoebert, bewegt die Runde nicht. Das Pausieren beim Verlassen des
  // Videos ist genau so eine Meldung - sie haette alle anderen angehalten.
  if (youtubeStoebertGerade()) return;
  const ziel = youtubeAnsicht();
  if (!ziel || ziel.view !== view) return;
  const adresse = view.webContents.getURL();
  const videoId = youtubeVideoIdAus(adresse);
  if (!videoId) return;

  const daten = {
    videoId,
    url: youtube.normalisiereYoutubeUrl(adresse) || adresse,
    position,
    title: youtubeVideotitel(view)
  };
  // Beim Spulen gehoert der Laufzustand dazu: YouTube haelt dabei gelegentlich
  // an, und ohne diese Angabe stuende die Runde danach falsch.
  if (aktion === "seek") daten.playing = !pausiert;
  youtubeParty.melden(aktion, daten);
}

// Ein anderes Video. Das ist der wichtigste Unterschied zur Watchparty fuer
// Serien: die Runde endet dadurch nicht, das neue Video wird ihr Video.
//
// Der Weg dorthin ist egal - Empfehlung, Suchtreffer, Kanal, Playlist oder das
// automatisch folgende naechste Video. YouTube wechselt dabei meist ohne
// Neuladen, deshalb haengt das hier an beiden Navigationsereignissen.
async function meldeYoutubeVideowechsel(view, url) {
  if (youtubeQueueVorbereitung) return;
  if (!youtubeParty.aktiv) return;
  const ziel = youtubeAnsicht();
  if (!ziel || ziel.view !== view) return;
  const videoId = youtubeVideoIdAus(url);
  if (!videoId) return;

  // Das Echo des eigenen Mitziehens. Ohne diese Sperre meldete jedes Geraet das
  // Video, auf das es gerade gezogen wurde, als eigenen Wunsch zurueck.
  if (youtubeErwartet && youtubeErwartet.videoId === videoId && Date.now() < youtubeErwartet.bis) {
    youtubeErwartet = null;
    await executeJavaScriptInMediaFrames(view, youtubeSync.zuruecksetzenScript()).catch(() => []);
    youtubeNachziehenPlanen();
    return;
  }
  // Schon das Video der Runde - dann gibt es nichts zu wechseln. Das Relay
  // wiese es ohnehin ab; hier bleibt dafuer die Nachricht gleich ganz aus.
  if (youtubeParty.stand?.videoId === videoId) return;

  // Neues Video, neue Rechnung: bestaetigte Messungen und Merker gehoeren zum
  // Video davor.
  await executeJavaScriptInMediaFrames(view, youtubeSync.zuruecksetzenScript()).catch(() => []);
  const gemeldet = youtubeParty.melden("video", {
    videoId,
    url: youtube.normalisiereYoutubeUrl(url) || url,
    // Wer mit Startzeit einsteigt, laesst die Runde dort einsteigen.
    position: youtube.startSekunde(url),
    title: youtubeVideotitel(view)
  });
  if (gemeldet) {
    logMediaDiagnostic(ziel.provider, url, "youtube-party", "Video an die Runde gemeldet", {});
  }
}

// --- Was die anderen tun, passiert hier ebenfalls ----------------------------

// Ein neuer Raumzustand. Ob daraus ueberhaupt etwas folgt, hat die
// YoutubeWatchparty schon entschieden: der eigene Zug kommt nur zurueck, damit
// dieses Geraet seine Nummer erfaehrt, und derselbe Stand ein zweites Mal ist
// kein Anlass, im Bild herumzuspringen.
async function applyYoutubeParty(zustand, hinweis) {
  const vorbereitung = youtubeQueueVorbereitung;
  let transitionBeenden = null;
  if (vorbereitung) {
    if (zustand?.videoId !== vorbereitung.videoId || hinweis?.reason !== "queue-change") return;
    vorbereitung.transition = new Promise(resolve => { transitionBeenden = resolve; });
  }
  try {
    if (vorbereitung) {
      hinweis = { ...hinweis, anwenden: true };
      const view = vorbereitung.view || youtubeAnsicht()?.view;
      if (isLiveView(view)) {
        await view.webContents.executeJavaScript(
          youtubeQueue.freigebenScript(vorbereitung.startId), true).catch(() => {});
      }
      if (youtubeQueueVorbereitung !== vorbereitung) return;
      if (isLiveView(vorbereitung.view)) {
        vorbereitung.view.webContents.setAudioMuted(vorbereitung.previousMuted);
      }
    }
    if (!youtubeParty.aktiv || !zustand?.videoId || !hinweis?.anwenden) return;

    const ziel = youtubeAnsicht();
    // YouTube war in dieser Sitzung nie offen. Dann wird nichts erzwungen - beim
    // Oeffnen haengt sich die Runde von selbst an (installYoutubePartyControls).
    if (!ziel) return;
    // Und wer gerade stoebert, wird nicht zurueckgeholt. Die Runde laeuft ohne
    // ihn weiter; zurueck kommt er ueber "Zum Video der Runde".
    if (youtubeStoebertGerade()) return;

    const offen = ziel.view.webContents.getURL();
    if (youtubeVideoIdAus(offen) !== zustand.videoId) {
      await oeffneYoutubeVideo(ziel, zustand, hinweis.action || "video");
      return;
    }

    await executeJavaScriptInMediaFrames(
      ziel.view,
      youtubeSync.anwendenScript(zustand, { aktion: hinweis.action || "state", versatz: zustand.versatz })
    ).catch(() => []);
    logMediaDiagnostic(ziel.provider, offen, "youtube-party",
      `${zustand.byName || "Jemand"}: ${hinweis.action || "Stand"}`, {});
  } finally {
    if (vorbereitung && youtubeQueueVorbereitung === vorbereitung) {
      if (isLiveView(vorbereitung.view)) {
        vorbereitung.view.webContents.setAudioMuted(vorbereitung.previousMuted);
      }
      youtubeQueueVorbereitung = null;
    }
    transitionBeenden?.();
  }
}

// Das Video der Runde oeffnen.
//
// Die Startsekunde wandert in die Adresse. Das ist deutlich verlaesslicher, als
// nach dem Laden im Player herumzuspringen: YouTube startet dann von sich aus
// an der richtigen Stelle, ohne dass etwas sichtbar zurueckspult.
//
// Wer YouTube gerade vorn hat, wechselt ueber den normalen Weg der App - mit
// Autoplay und Vollbild, wie bei einem Klick. Wer gerade woanders ist, bekommt
// die Seite still im Hintergrund geladen: die Runde soll niemanden aus dem
// herausreissen, was er sich gerade ansieht.
async function oeffneYoutubeVideo({ provider, view }, zustand, grund) {
  const sekunde = Math.max(0, Math.floor(
    youtubeSync.zielPosition(zustand, Date.now() + (zustand.versatz || 0))
  ));
  const basis = zustand.url || `https://www.youtube.com/watch?v=${zustand.videoId}`;
  const adresse = youtube.fortsetzenUrl(basis, sekunde);

  youtubeErwartet = { videoId: zustand.videoId, bis: Date.now() + YOUTUBE_ERWARTET_MS };
  await executeJavaScriptInMediaFrames(view, youtubeSync.zuruecksetzenScript()).catch(() => []);

  if (activeProviderId === provider.id) {
    const warVollbild = isContentFullscreen;
    await navigateProvider(provider, adresse);
    scheduleProviderAutoplay(provider, view, { fullscreen: warVollbild });
  } else {
    view.webContents.loadURL(adresse).catch(() => {});
  }
  logMediaDiagnostic(provider, adresse, "youtube-party",
    `${zustand.byName || "Jemand"}: Video gewechselt (${grund})`, {});
  youtubeNachziehenPlanen();
}

// Nach einem Seitenwechsel steht das Video nicht sofort bereit. Statt einmal
// auf gut Glueck wird der Raumzustand mehrfach nachgereicht - jeder Versuch
// steigt von selbst aus, sobald er nicht mehr passt.
function youtubeNachziehenPlanen() {
  for (const verzoegerung of YOUTUBE_NACHZIEHEN_MS) {
    const timer = setTimeout(() => { youtubeAnschluss("nachziehen").catch(() => {}); }, verzoegerung);
    timer.unref?.();
  }
}

// Dieses Geraet an die Runde anschliessen: richtiges Video, richtige Stelle,
// richtiger Laufzustand. Genau das braucht ein spaeter Beitretender, und genau
// das braucht auch, wer gerade wieder Verbindung bekommen hat.
async function youtubeAnschluss(grund) {
  if (youtubeQueueVorbereitung) return;
  const zustand = youtubeParty.stand;
  if (!youtubeParty.aktiv || !zustand?.videoId) return;
  const ziel = youtubeAnsicht();
  if (!ziel) return;
  // Von Hand angefordert ("Zum Video der Runde") gilt immer; von selbst nicht,
  // solange gestoebert wird. Ohne diese Ausnahme holte der Takt nach jedem
  // Seitenaufbau auf der Startseite zurueck - das war der gemeldete Fall.
  if (grund !== "handbetrieb" && youtubeStoebertGerade()) return;

  const offen = ziel.view.webContents.getURL();
  if (!youtube.istYoutubeUrl(offen)) return;
  if (youtubeVideoIdAus(offen) !== zustand.videoId) {
    await oeffneYoutubeVideo(ziel, zustand, grund);
    return;
  }
  await executeJavaScriptInMediaFrames(
    ziel.view,
    youtubeSync.anwendenScript(zustand, { aktion: "state", versatz: zustand.versatz })
  ).catch(() => []);
}

// Die Notbremse, im Takt.
//
// Sie tut fast immer nichts - das ist Absicht und steht ausfuehrlich in
// youtube-sync.js. Ein bis zwei Sekunden Versatz sieht beim gemeinsamen Schauen
// niemand; jede Korrektur dagegen laesst YouTube neu puffern, und das Puffern
// erzeugt genau den Versatz, den man beheben wollte.
async function youtubeAbgleichen() {
  if (youtubeQueueVorbereitung) return;
  const zustand = youtubeParty.stand;
  if (!youtubeParty.aktiv || !youtubeParty.verbunden || !zustand?.videoId) return;
  const ziel = youtubeAnsicht();
  // Nur was hier wirklich zu sehen ist. Liegt eine eigene Ansicht darueber oder
  // ist ein anderer Anbieter vorn, schaut hier gerade niemand YouTube.
  if (!ziel || ziel.view !== activeView || overlayReasons.size > 0) return;
  if (youtubeVideoIdAus(ziel.view.webContents.getURL()) !== zustand.videoId) return;

  await executeJavaScriptInMediaFrames(
    ziel.view,
    youtubeSync.abgleichScript(zustand, { versatz: zustand.versatz })
  ).catch(() => []);
}

// Den Horcher in die Seite haengen und dieses Geraet an die Runde anschliessen.
// Laeuft bei jedem "dom-ready" - der Horcher setzt sich nur einmal, das
// Anschliessen prueft selbst, ob es noch etwas zu tun gibt.
async function installYoutubePartyControls(provider, view, url) {
  await youtubeTeilnehmerAktualisieren(youtubeParty.status(), view, true);
  if (!youtubeParty.aktiv || !youtube.istYoutubeUrl(url)) return;
  const ziel = youtubeAnsicht();
  if (!ziel || ziel.view !== view) return;

  await executeJavaScriptInMediaFrames(view, youtubeSync.beobachterScript()).catch(() => []);
  youtubeNachziehenPlanen();
}

// Beste Qualitaet, keine Untertitel - einmal je Video.
//
// Das Skript haengt sich selbst in die Seite und bleibt dort, weil YouTube das
// Video ohne Neuladen wechselt. Hier wird es nur angestossen; alles Weitere
// steht in youtube.js, samt der Begruendung, warum genau einmal je Video und
// nicht dauernd nachgestellt wird.
async function installYoutubeWiedergabe(view, url) {
  if (!isLiveView(view) || !youtube.istYoutubeUrl(url)) return;
  await view.webContents.executeJavaScript(youtube.wiedergabeScript(), true).catch(() => {});
}

// --- Was die Oberflaeche davon sieht -----------------------------------------

function sendYoutubePartyState(status) {
  const member = status || youtubeParty.status();
  const membership = [member.room, member.joined, member.connected].join("|");
  if (membership !== queueYoutubeMitgliedschaft) {
    queueYoutubeMitgliedschaft = membership;
    for (const room of watchparty.codes) {
      if (room !== member.room || !member.joined || !member.connected) queueBestaetigt.delete(room + "|youtube");
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("watchparty:queue-state", raumQueueStatus(room, "youtube"));
    }
  }
  youtubeTeilnehmerAktualisieren(status || youtubeParty.status()).catch(() => {});
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("youtubeparty:state", youtubePartyStatus(status));
}

// Nur Anwesenheitsaenderungen in die Seite senden, keine Positions-Takte.
async function youtubeTeilnehmerAktualisieren(status, view = youtubeAnsicht()?.view, frisch = false) {
  if (!isLiveView(view) || !youtube.istYoutubeUrl(view.webContents.getURL())) return;
  const daten = {
    enabled: Boolean(status?.enabled), connected: Boolean(status?.connected), joined: Boolean(status?.joined),
    room: String(status?.room || ""), me: String(status?.me || ""),
    members: Array.isArray(status?.members) ? status.members.filter(Boolean)
      .map((person) => ({ id: String(person.id || ""), name: String(person.name || "") })) : []
  };
  const schluessel = JSON.stringify(daten);
  if (!frisch && youtubeTeilnehmerStand.get(view) === schluessel) return;
  youtubeTeilnehmerStand.set(view, schluessel);
  try {
    await view.webContents.executeJavaScript(youtubeTeilnehmer.anzeigeScript(daten), true);
  } catch {
    if (youtubeTeilnehmerStand.get(view) === schluessel) youtubeTeilnehmerStand.delete(view);
  }
}

function youtubePartyStatus(status) {
  return {
    ...(status || youtubeParty.status()),
    // Ob dieses Geraet gerade stoebert. Es steht im Status und nicht bloss in
    // main.js, weil die Oberflaeche es sagen muss: eine Runde, die weiterlaeuft,
    // waehrend man selbst die Startseite ansieht, sieht sonst kaputt aus.
    browsing: youtubeStoebertGerade(),
    // Welche Raeume ueberhaupt in Frage kommen. Ohne Watchparty gibt es keine.
    rooms: watchparty.aktiv ? watchparty.codes : [],
    watchpartyEnabled: watchparty.aktiv
  };
}

// --- Wiedergabesitzungen -----------------------------------------------------
//
// Die Ablage der gemessenen Wiedergabezeit. Die Regeln stehen in statistik.js -
// hier steht nur, wann geschrieben wird und wohin.
//
// Eigene Datei, nicht an den Favoriten: deren Verlauf ist auf 120 Eintraege je
// Titel gekappt, damit die Ablage nicht auflaeuft. Sitzungen duerfen aber nicht
// wegfallen, sonst schrumpft die Bilanz eines Jahres mit jeder neuen Folge.
//
// Je Anbieter genau eine offene Sitzung: mehr kann es nicht geben, weil je
// Anbieter nur eine Seite vorn steht.
const offeneSitzungen = new Map();

// Welche Saetze gerade noch wachsen. Sie stehen bereits in der Ablage - damit
// ein Absturz sie nicht kostet -, sind aber noch keine fertigen Sitzungen und
// haben deshalb bei den anderen Geraeten nichts verloren.
function laufendeSitzungIds() {
  const offen = new Set();
  for (const sitzung of offeneSitzungen.values()) {
    if (sitzung?.id) offen.add(String(sitzung.id));
  }
  return offen;
}
let sitzungenSpeicher = null;
let sitzungenSchmutzig = false;
let sitzungenZuletztGespeichert = 0;

// So oft wird die laufende Sitzung weggeschrieben. Nicht bei jedem Takt - das
// waeren alle fuenf Sekunden ein Dateizugriff -, aber oft genug, dass ein
// Absturz hoechstens eine halbe Minute kostet.
const SITZUNG_SICHERN_MS = 30 * 1000;

function loadSitzungen() {
  if (sitzungenSpeicher) return sitzungenSpeicher;
  try {
    // Die Sicherung haelt die Sitzungen als Liste, die Datei als { sitzungen }.
    const roh = nutzerdatenLesen(SESSION_FILE, "sitzungen", null, (liste) => ({ sitzungen: liste }));
    sitzungenSpeicher = Array.isArray(roh?.sitzungen) ? roh.sitzungen : [];
  } catch {
    sitzungenSpeicher = [];
  }
  return sitzungenSpeicher;
}

function saveSitzungen() {
  if (!sitzungenSchmutzig) return;
  ensureDataDir();
  try {
    if (!nutzerdatenSchreiben(SESSION_FILE, JSON.stringify({
      version: SITZUNG_SCHEMA_VERSION,
      sitzungen: loadSitzungen()
    }, null, 2))) return;
    sitzungenSchmutzig = false;
    sitzungenZuletztGespeichert = Date.now();
    // Dieselbe Ueberlegung wie bei den Favoriten: der eine Punkt, an dem sich am
    // Bestand wirklich etwas geaendert hat. Die laufende Sitzung faellt beim
    // Sammeln durch den Filter - sie waechst noch.
    geraeteAbgleichSpaeter();
  } catch (fehler) {
    console.log("[ELFIX STATISTIK] Sitzungen nicht gespeichert: " + (fehler?.message || fehler));
  }
}

// Die laufende Sitzung steht bereits in der Liste und wird an Ort und Stelle
// fortgeschrieben. Dadurch ueberlebt sie einen Absturz mit dem Stand des
// letzten Sicherns - eine leere Liste waere das schlechtere Ergebnis.
function sitzungAblegen(sitzung) {
  const liste = loadSitzungen();
  const stelle = liste.findIndex((eintrag) => eintrag.id === sitzung.id);
  if (stelle >= 0) liste[stelle] = sitzung;
  else liste.push(sitzung);
  sitzungenSchmutzig = true;
}

function sitzungVerwerfen(id) {
  const liste = loadSitzungen();
  const stelle = liste.findIndex((eintrag) => eintrag.id === id);
  if (stelle >= 0) {
    liste.splice(stelle, 1);
    sitzungenSchmutzig = true;
  }
}

// Der Schritt von der Messung zur Sitzung steht in sitzungslauf.js - dieselbe
// Entscheidung, die die Android-App trifft. Hier bleibt nur, was Electron
// angeht: welche Sitzung offen ist und wann geschrieben wird.
function sitzungMelden(provider, url, entry, progress) {
  if (!provider || !entry) return;
  const jetzt = Date.now();
  const vorher = offeneSitzungen.get(provider.id) || null;

  const ergebnis = sitzungslauf.schritt(vorher, { provider, url, entry, fortschritt: progress || {} }, jetzt);

  if (ergebnis.geschlossen) sitzungBeenden(ergebnis.geschlossen);
  offeneSitzungen.set(provider.id, ergebnis.offen);

  if (ergebnis.offen) {
    if (ergebnis.ablegen) sitzungAblegen(ergebnis.ablegen);
    if (jetzt - sitzungenZuletztGespeichert >= SITZUNG_SICHERN_MS) saveSitzungen();
  }
}

function sitzungBeenden(stand) {
  if (!stand) return;
  const urteil = sitzungslauf.beenden(stand);
  if (urteil.ablegen) sitzungAblegen(urteil.ablegen);
  else if (urteil.verwerfen) sitzungVerwerfen(urteil.verwerfen);
  saveSitzungen();
}

// Alles offene schliessen: beim Anbieterwechsel, beim Schliessen einer Ansicht
// und beim Beenden der App. Ohne das bliebe die letzte Folge eines Abends
// ungezaehlt.
function sitzungenSchliessen(providerId) {
  const betroffen = providerId ? [providerId] : [...offeneSitzungen.keys()];
  for (const id of betroffen) {
    const offen = offeneSitzungen.get(id);
    offeneSitzungen.delete(id);
    if (offen) sitzungBeenden(offen);
  }
}

// Was die Auswertung ueber einen Titel wissen muss - aus den Caches, die
// ohnehin gefuellt sind. Kein einziger zusaetzlicher Abruf.
// `nachId` ist die Favoritenliste als Karte. Ohne sie suchte diese Funktion
// fuer *jede* Sitzung linear durch *alle* Favoriten - bei 5000 Sitzungen und
// 600 Favoriten sind das drei Millionen Vergleiche je Auswertung, und gemessen
// waren es 1,5-fache Laufzeit gegenueber dem Nachschlag ueber eine Karte.
// Gebaut wird sie einmal je Auswertung, nicht einmal je Sitzung.
function sitzungTitelSchluessel(quelle) {
  const titel = taste.titelSchluessel(quelle?.titel || quelle?.title);
  if (!titel) return "";
  const typ = statistik.istVideoQuelle(quelle) ? "youtube"
    : (quelle?.gattung === "film" || quelle?.type === "film" ? "film" : "serie");
  return `${typ}|${titel}`;
}

function sitzungTitelInfo(sitzung, seiten = {}, nachId = null, nachTitel = null) {
  const genau = nachId
    ? nachId.get(sitzung?.favoriteId)
    : favorites.find((eintrag) => eintrag.id === sitzung?.favoriteId);
  // Abgeglichene Sitzungen tragen die Kennung vom anderen Geraet; auch nach
  // dem Neuanlegen eines Favoriten ist seine alte Kennung nicht mehr da.
  // Das vorhandene Poster gehoert trotzdem zum selben Werk.
  const favorite = genau || nachTitel?.get(sitzungTitelSchluessel(sitzung));
  // Nachgesehen wird unter der Adresse des Titels, nicht der der Folge: der
  // Geschmack-Cache kennt Serienseiten, und eine Folgenadresse steht dort nie.
  // Genau daran fielen anfangs alle Genres aus.
  const seite = seiten[String(favorite?.url || "")] || seiten[String(sitzung?.url || "")];
  // Genres kommen vom Anbieter, aus dem Geschmack-Cache. Der Metadaten-Cache
  // haette ebenfalls welche, ist aber nur ueber den asynchronen Client
  // erreichbar - und eine Auswertung soll keine Abrufe ausloesen.
  const eigene = (Array.isArray(seite?.genres) ? seite.genres : [])
    .map((genre) => ({ key: String(genre.key || ""), label: String(genre.label || genre.key || "") }))
    .filter((genre) => genre.key);
  return {
    genres: eigene,
    bild: favorite?.customThumbnail || favorite?.thumbnail || "",
    jahr: Number(seite?.meta?.jahr) || 0,
    // Gehoert die Sitzung zu einem Raum-Eintrag, zaehlt sie im Rueckblick als
    // gemeinsam geschaut.
    raum: String(genau?.watchpartyRoom || "")
  };
}

// Altdaten uebernehmen - einmalig, und nur was sicher ableitbar ist.
//
// Vor dieser Fassung hat ELFIX die Wiedergabezeit zwar gemessen, aber nur als
// Schwelle benutzt und danach verworfen. Was in der Ablage steht, sind
// Ereignisse: diese Folge lief, dieser Titel war durch, an diesem Tag.
//
// Genau das wird uebernommen - und nichts darueber hinaus. Aus "Folge 8
// abgeschlossen" folgt nicht "24 Minuten geschaut", auch wenn die Folge 24
// Minuten dauert: gesehen haben kann man sie in zwei Minuten Vorspulen. Solche
// Saetze tragen deshalb `qualitaet: "rekonstruiert"` und keine Sekunden, und
// die Auswertung zaehlt ihre Zeit nirgends mit.
//
// Der Unterschied ist nicht kosmetisch. Eine erfundene Stundenzahl laesst sich
// ein Jahr spaeter nicht mehr widerlegen - sie steht dann einfach da.
// Die Kennung eines nachgetragenen Satzes. Sie muss auf jedem Geraet dieselbe
// sein: seit die Geraete ihre Saetze austauschen, tragen beide dieselbe
// Vorgeschichte nach - jedes aus seinen eigenen Favoriten, die inzwischen
// ohnehin dieselben sind. Haenge die Kennung wie frueher an der Kennung des
// Favoriten, kaeme jede alte Folge doppelt heraus.
//
// Der Titel taugt dafuer, die Kennung des Favoriten nicht: sie entsteht beim
// Anlegen und ist auf jedem Geraet eine andere.
function altSchluessel(favorite) {
  // Dieselbe Normalisierung, mit der statistik.js zwei Saetze derselben Folge
  // zusammenbringt - nicht irgendeine. Zwei Rechnungen fuer dieselbe Frage
  // waeren genau die Sorte Unterschied, die man erst ein Jahr spaeter an einer
  // falschen Zahl bemerkt.
  return taste.titelSchluessel(favorite?.title) || String(favorite?.id || "");
}

function sitzungenAusAltdaten(liste) {
  const gebaut = [];
  const gesehen = new Set();

  for (const favorite of liste || []) {
    const basis = {
      favoriteId: String(favorite?.id || ""),
      titel: String(favorite?.title || ""),
      providerId: String(favorite?.providerId || ""),
      anbieter: String(favorite?.providerName || ""),
      gattung: statistik.gattungBestimmen({
        type: favorite?.type,
        providerName: favorite?.providerName,
        url: favorite?.url
      }),
      sekunden: 0,
      qualitaet: statistik.REKONSTRUIERT,
      wiederholung: false
    };

    // Die genaueste Quelle zuerst: abgeschlossene Folgen tragen Nummer und
    // Zeitpunkt.
    for (const folge of favorite?.completedEpisodes || []) {
      const zeit = Date.parse(folge?.completedAt || "");
      if (!Number.isFinite(zeit)) continue;
      const kennung = `alt:${altSchluessel(favorite)}:s${folge.season}:e${folge.episode}`;
      if (gesehen.has(kennung)) continue;
      gesehen.add(kennung);
      gebaut.push({
        ...basis,
        id: kennung,
        url: String(folge?.url || favorite?.url || ""),
        season: Number(folge?.season) || 0,
        episode: Number(folge?.episode) || 0,
        begonnenAm: new Date(zeit).toISOString(),
        beendetAm: new Date(zeit).toISOString(),
        startPosition: 0,
        endPosition: 0,
        laufzeit: 0,
        abgeschlossen: true
      });
    }

    // Ein abgeschlossener Titel ohne jede Folgenangabe - typisch fuer Filme:
    // ihr Verlauf enthaelt oft nur "Film geoeffnet", und das ist keine
    // Wiedergabe. Der Abschluss selbst ist aber belegt und traegt einen
    // Zeitpunkt. Ohne diesen Zweig fehlten in der Bilanz saemtliche Filme.
    const abschlussZeit = Date.parse(favorite?.completedAt || "");
    if (favorite?.completed && Number.isFinite(abschlussZeit) && !(favorite?.completedEpisodes || []).length) {
      const kennung = `altab:${altSchluessel(favorite)}`;
      if (!gesehen.has(kennung)) {
        gesehen.add(kennung);
        gebaut.push({
          ...basis,
          id: kennung,
          url: String(favorite?.url || ""),
          season: Number(favorite?.season) || 0,
          episode: Number(favorite?.episode) || 0,
          begonnenAm: new Date(abschlussZeit).toISOString(),
          beendetAm: new Date(abschlussZeit).toISOString(),
          startPosition: 0,
          endPosition: 0,
          laufzeit: 0,
          abgeschlossen: true
        });
      }
    }

    // Danach der Verlauf: er nennt Folgen mit Zeitpunkt, sagt aber nicht, ob
    // sie zu Ende liefen. "Geoeffnet" bleibt draussen - das ist keine
    // Wiedergabe, sondern eine offene Seite.
    for (const eintrag of favorite?.activity || []) {
      const label = String(eintrag?.label || "");
      if (/ge(ö|oe)ffnet/i.test(label)) continue;
      const zeit = Date.parse(eintrag?.at || "");
      if (!Number.isFinite(zeit)) continue;
      const abschluss = /^abgeschlossen$/i.test(label.trim());
      const folge = Number(eintrag?.episode) || 0;
      // Die Abschlusszeile traegt die Nummer der letzten Folge mit und waere
      // sonst eine Folge zu viel.
      if (abschluss && folge) continue;
      const kennung = `alt:${altSchluessel(favorite)}:s${eintrag?.season || 0}:e${folge}`;
      if (folge && gesehen.has(kennung)) continue;
      if (folge) gesehen.add(kennung);
      gebaut.push({
        ...basis,
        id: `altv:${basis.favoriteId}:${zeit}`,
        url: String(eintrag?.url || favorite?.url || ""),
        season: Number(eintrag?.season) || 0,
        episode: folge,
        begonnenAm: new Date(zeit).toISOString(),
        beendetAm: new Date(zeit).toISOString(),
        startPosition: 0,
        endPosition: 0,
        laufzeit: 0,
        abgeschlossen: abschluss
      });
    }
  }

  return gebaut.sort((links, rechts) => Date.parse(links.begonnenAm) - Date.parse(rechts.begonnenAm));
}

// Einmalig, mit demselben Merker-Verfahren wie beim Nachtragen von YouTube: der
// Merker wird gesetzt, bevor geprueft wird. Wer die uebernommenen Saetze
// spaeter loescht, bekommt sie nicht beim naechsten Start zurueck.
function sitzungenNachtragen() {
  if (settings.migrations?.sitzungen === true) return 0;
  settings.migrations = { ...(settings.migrations || {}), sitzungen: true };
  saveSettings();

  const vorhanden = loadSitzungen();
  const bekannte = new Set(vorhanden.map((eintrag) => eintrag.id));
  const neue = sitzungenAusAltdaten(favorites).filter((eintrag) => !bekannte.has(eintrag.id));
  if (!neue.length) return 0;

  vorhanden.push(...neue);
  sitzungenSchmutzig = true;
  saveSitzungen();
  console.log(`[ELFIX STATISTIK] ${neue.length} Saetze aus dem Verlauf uebernommen (ohne Wiedergabezeit)`);
  return neue.length;
}

// Die Kennungen der nachgetragenen Saetze umstellen - einmalig.
//
// Bis 1.31.0 hingen sie an der Kennung des Favoriten, die auf jedem Geraet eine
// andere ist. Solange die Saetze das Geraet nie verliessen, war das gleichgueltig.
// Seit sie es tun, wuerde dieselbe alte Folge zweimal dastehen: einmal unter der
// Kennung von hier, einmal unter der von drueben.
//
// Umgerechnet wird aus dem Titel, der in jedem Satz steht - dieselbe Rechnung
// wie beim Nachtragen. Faellt dabei ein Satz auf einen schon vergebenen
// Schluessel, war er ein Doppelgaenger und faellt weg.
function sitzungenKennungenAngleichen() {
  if (settings.migrations?.sitzungKennung === true) return 0;
  settings.migrations = { ...(settings.migrations || {}), sitzungKennung: true };
  saveSettings();

  const liste = loadSitzungen();
  const bekannt = new Set();
  const behalten = [];
  let umgestellt = 0;
  let doppelt = 0;

  for (const sitzung of liste) {
    const alt = String(sitzung?.id || "");
    const treffer = /^(alt|altab):/.exec(alt);
    if (!treffer) {
      // Gemessene Saetze tragen schon eine eigene, weltweit eindeutige Kennung.
      if (alt) bekannt.add(alt);
      behalten.push(sitzung);
      continue;
    }
    const schluessel = taste.titelSchluessel(sitzung.titel) || String(sitzung.favoriteId || "");
    const neu = treffer[1] === "altab"
      ? `altab:${schluessel}`
      : `alt:${schluessel}:s${Number(sitzung.season) || 0}:e${Number(sitzung.episode) || 0}`;
    if (bekannt.has(neu)) {
      doppelt += 1;
      continue;
    }
    bekannt.add(neu);
    if (neu !== alt) umgestellt += 1;
    behalten.push({ ...sitzung, id: neu });
  }

  if (!umgestellt && !doppelt) return 0;
  sitzungenSpeicher = behalten;
  sitzungenSchmutzig = true;
  saveSitzungen();
  console.log(`[ELFIX STATISTIK] ${umgestellt} Kennungen umgestellt, ${doppelt} Doppelgaenger entfernt`);
  return umgestellt;
}

// --- Die Auswertung ----------------------------------------------------------

// Ein Zeitraum als Name statt als zwei Zeitstempel. Die Seite fragt nach
// "letzte 30 Tage", nicht nach zwei Millisekundenwerten.
function zeitraumGrenzen(name, jetzt = Date.now()) {
  const heute = new Date(jetzt);
  const tagesBeginn = (datum) => new Date(datum.getFullYear(), datum.getMonth(), datum.getDate()).getTime();
  const vorTagen = (anzahl) => tagesBeginn(new Date(jetzt - anzahl * 86400000));
  switch (String(name || "")) {
    case "7tage": return { von: vorTagen(6), bis: jetzt };
    case "30tage": return { von: vorTagen(29), bis: jetzt };
    case "monat": return { von: new Date(heute.getFullYear(), heute.getMonth(), 1).getTime(), bis: jetzt };
    case "jahr": return { von: new Date(heute.getFullYear(), 0, 1).getTime(), bis: jetzt };
    case "alles": return { von: Number.NEGATIVE_INFINITY, bis: jetzt };
    default: {
      // Eine Jahreszahl - "2025" heisst das ganze Kalenderjahr.
      const jahr = Number(name);
      if (Number.isFinite(jahr) && jahr > 2000) {
        return { von: new Date(jahr, 0, 1).getTime(), bis: new Date(jahr + 1, 0, 1).getTime() - 1 };
      }
      return { von: Number.NEGATIVE_INFINITY, bis: jetzt };
    }
  }
}

// Die eine Stelle, an der Statistiken entstehen. Alles, was die Oberflaeche
// zeigt, kommt hier heraus - damit es keine zweite Rechenart gibt, die
// irgendwann andere Zahlen liefert.
function watchStatistik(zeitraum = "alles") {
  const sitzungen = loadSitzungen();
  const grenzen = zeitraumGrenzen(zeitraum);
  let seiten = {};
  try { seiten = loadTasteCache()?.pages || {}; } catch { seiten = {}; }
  // Einmal je Auswertung statt einer linearen Suche je Sitzung - siehe
  // sitzungTitelInfo.
  const nachId = new Map(favorites.map((eintrag) => [eintrag.id, eintrag]));
  const nachTitel = new Map();
  for (const favorite of favorites) {
    const schluessel = sitzungTitelSchluessel(favorite);
    if (!schluessel) continue;
    if (!nachTitel.has(schluessel)) {
      nachTitel.set(schluessel, favorite);
      continue;
    }
    const bisher = nachTitel.get(schluessel);
    // Gleichnamige Neuverfilmungen duerfen kein fremdes Cover bekommen.
    // Mehrere Eintraege derselben Adresse (privat/Raum) sind dagegen eindeutig.
    if (!bisher || taste.urlSchluessel(bisher.url) !== taste.urlSchluessel(favorite.url)) {
      nachTitel.set(schluessel, null);
    } else if (!(bisher.customThumbnail || bisher.thumbnail) && (favorite.customThumbnail || favorite.thumbnail)) {
      nachTitel.set(schluessel, favorite);
    }
  }
  return statistik.auswerten(sitzungen, {
    von: grenzen.von,
    bis: grenzen.bis,
    titel: (sitzung) => sitzungTitelInfo(sitzung, seiten, nachId, nachTitel)
  });
}

// --- Watchparty-Chat ---------------------------------------------------------
//
// Ein paar Zeilen ueber dem Video, mehr nicht. Das Relay kannte die Mitglieder
// eines Raums ohnehin und weiss, wer schreibt - der Chat ist deshalb ein
// kleiner Aufsatz darauf und kein eigenes System.
//
// Er lebt in der Anbieterseite, nicht in der Oberflaeche von ELFIX: waehrend
// einer Watchparty liegt die Anbieteransicht vorn und wuerde jedes HTML der App
// verdecken. Dieselbe Ueberlegung wie beim Knopf fuer die naechste Folge, und
// derselbe Rueckkanal ueber eine Konsolenzeile.
//
// Zwei Dinge machen ihn im Betrieb ertraeglich:
//
// Er ist eingeklappt, bis man ihn aufmacht. Eine offene Chatspalte neben einem
// Film ist eine Ablenkung, die man nicht bestellt hat.
//
// Und er verschwindet, wenn die Maus stillsteht - genau wie der Knopf fuer die
// naechste Folge. Wer schaut, bewegt die Maus nicht; wer die Maus bewegt, will
// etwas. Eingeklappt bleibt nur ein kleiner Knopf, und auch der verblasst.
const LEISTE_RUHE_MS = 3500;

// Die Leiste links oben.
//
// Dort liegen die Bedienelemente, die zur Folge gehoeren und nicht zum Player:
// der Chat der Watchparty und der Schalter fuer die naechste Folge. Sie teilen
// sich einen Kasten, damit sie nebeneinander stehen statt uebereinander - und
// damit der eine nicht springt, wenn der andere kommt oder geht.
//
// Die Reihenfolge steht ueber "order", nicht ueber die Reihenfolge im DOM:
// welches Skript zuerst laeuft, haengt davon ab, ob gerade eine Runde laeuft.
// Der Schalter ist immer da und steht deshalb links; der Chat kommt und geht
// und haengt sich rechts daneben.
function leisteQuelltext() {
  return `
  function elfixLeisteLinks() {
    const obenDrauf = window.top === window.self;
    const sichtbaresVideo = Array.from(document.querySelectorAll("video")).some((video) => {
      const rect = video.getBoundingClientRect();
      return rect.width > 120 && rect.height > 80;
    });
    const rahmen = Array.from(document.querySelectorAll("iframe, embed")).some((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 200 && rect.height > 120;
    });
    // Dieselbe Regel wie beim Folgenknopf: die Einblendung gehoert in den Frame
    // mit dem Video, sonst ist sie im Vollbild nicht zu sehen.
    if (!(sichtbaresVideo || (obenDrauf && !rahmen))) return null;

    const vollbild = document.fullscreenElement;
    const buehne = vollbild && vollbild.tagName !== "IFRAME" && vollbild.tagName !== "EMBED"
      ? vollbild : document.documentElement;

    let leiste = document.getElementById("__elfixLeisteLinks");
    // Beim Wechsel ins Vollbild wandert die Buehne. Eine Leiste, die noch am
    // alten Dokument haengt, wuerde dort nie wieder gezeichnet.
    if (leiste && leiste.parentElement !== buehne) {
      leiste.remove();
      leiste = null;
    }
    if (!leiste) {
      leiste = document.createElement("div");
      leiste.id = "__elfixLeisteLinks";
      Object.assign(leiste.style, {
        position: "fixed", left: "22px", top: "22px", zIndex: "2147483646",
        display: "flex", alignItems: "flex-start", gap: "8px"
      });
      buehne.appendChild(leiste);
    }
    return leiste;
  }

  // Bleibt nichts mehr darin, gehoert auch die Leiste weg - ein leerer Kasten
  // ueber dem Bild faengt sonst Klicks ab, die dem Player gehoeren.
  function elfixLeisteAufraeumen() {
    const leiste = document.getElementById("__elfixLeisteLinks");
    if (leiste && leiste.children.length === 0) leiste.remove();
  }
`;
}

// Der Schalter fuer die naechste Folge - wie bei YouTube, an derselben Stelle
// wie der Chat.
//
// Es ist derselbe Schalter wie in den Einstellungen, nicht ein zweiter daneben:
// er schreibt dieselbe Einstellung und gilt damit ueber die Folge hinaus. Was
// nur fuer die laufende Folge gilt, steht schon in der Einblendung am Ende
// ("Danach aufhoeren") - zwei Dinge, die verschieden lange gelten, duerfen
// nicht gleich aussehen.
function autoplaySchalterScript(an) {
  return `(() => {
  ${leisteQuelltext()}
  const id = "__elfixAutoplaySchalter";
  const anfangs = ${an ? "true" : "false"};

  const leiste = elfixLeisteLinks();
  if (!leiste) {
    const alt = document.getElementById(id);
    if (alt) { alt.remove(); elfixLeisteAufraeumen(); }
    return "autoplay-nicht-zustaendig";
  }

  let schalter = document.getElementById(id);
  // Beim Wechsel ins Vollbild baut sich die Leiste neu - dann gehoert der
  // Schalter mit hinueber statt am alten Dokument haengenzubleiben.
  if (schalter && schalter.parentElement !== leiste) {
    schalter.remove();
    schalter = null;
  }
  // Schon da: dann nur den Stand nachziehen. Er kann sich in den
  // Einstellungen geaendert haben, waehrend die Folge lief.
  //
  // Und zwar still. Dieses Skript laeuft im Fortschritts-Takt erneut - alle
  // paar Sekunden. Wer hier jedes Mal aufweckt, laesst die Leiste von selbst
  // aufblenden, ohne dass jemand die Maus bewegt hat, und genau davor sollte
  // das Verblassen ja schuetzen: wer schaut, bewegt die Maus nicht.
  if (schalter) {
    const vorher = schalter.dataset.an === "ja";
    schalter.__setzen(anfangs);
    // Hat sich der Stand wirklich geaendert, gehoert er gezeigt - dann ist es
    // eine Nachricht und kein Takt.
    if (vorher !== anfangs) schalter.__wach();
    return "autoplay-schon-da";
  }

  schalter = document.createElement("button");
  schalter.id = id;
  schalter.type = "button";
  Object.assign(schalter.style, {
    // Links vom Chat: der Schalter ist immer da, der Chat kommt und geht.
    order: "1",
    display: "flex", alignItems: "center", gap: "9px",
    minHeight: "38px", padding: "0 14px", border: "0", borderRadius: "999px",
    background: "rgba(12, 16, 24, 0.86)", color: "#fff",
    font: "700 13px/1 system-ui, sans-serif", cursor: "pointer",
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
    opacity: "0", transition: "opacity 220ms ease"
  });

  const beschriftung = document.createElement("span");
  beschriftung.textContent = "Autoplay";
  const bahn = document.createElement("span");
  Object.assign(bahn.style, {
    position: "relative", width: "32px", height: "18px", borderRadius: "999px",
    flex: "0 0 auto", transition: "background 160ms ease"
  });
  const griff = document.createElement("span");
  Object.assign(griff.style, {
    position: "absolute", top: "2px", left: "2px", width: "14px", height: "14px",
    borderRadius: "50%", background: "#fff", transition: "transform 160ms ease"
  });
  bahn.appendChild(griff);
  schalter.append(beschriftung, bahn);
  leiste.appendChild(schalter);

  schalter.__setzen = (zustand) => {
    schalter.dataset.an = zustand ? "ja" : "";
    schalter.setAttribute("aria-pressed", zustand ? "true" : "false");
    schalter.title = zustand
      ? "N\u00e4chste Folge startet von selbst"
      : "N\u00e4chste Folge startet nicht von selbst";
    bahn.style.background = zustand ? "#3ea6ff" : "rgba(255, 255, 255, 0.28)";
    griff.style.transform = zustand ? "translateX(14px)" : "translateX(0)";
  };
  schalter.__setzen(anfangs);

  // Dieselbe Ruhe wie beim Chat: wer schaut, bewegt die Maus nicht.
  let ruhe = 0;
  const wach = () => {
    schalter.style.opacity = "1";
    if (ruhe) clearTimeout(ruhe);
    ruhe = setTimeout(() => {
      if (schalter.__ueber) return;
      schalter.style.opacity = "0";
    }, ${LEISTE_RUHE_MS});
  };
  schalter.__wach = wach;
  schalter.addEventListener("mouseenter", () => { schalter.__ueber = true; wach(); });
  schalter.addEventListener("mouseleave", () => { schalter.__ueber = false; wach(); });
  document.addEventListener("mousemove", wach, true);

  schalter.addEventListener("click", (ereignis) => {
    ereignis.preventDefault();
    ereignis.stopPropagation();
    const neu = schalter.dataset.an !== "ja";
    // Sofort umlegen, nicht erst auf die Antwort warten: die Einstellung liegt
    // eine Prozessgrenze weiter, und ein Schalter, der erst danach reagiert,
    // fuehlt sich kaputt an.
    schalter.__setzen(neu);
    wach();
    console.log("__elfix:autoplay:" + (neu ? "1" : "0"));
  }, true);

  // Sonst nimmt der Player die Leertaste und pausiert, waehrend man schaltet.
  for (const name of ["keydown", "keyup", "keypress"]) {
    schalter.addEventListener(name, (ereignis) => { ereignis.stopPropagation(); }, true);
  }

  requestAnimationFrame(wach);
  return "autoplay-da@" + location.hostname;
})()`;
}

// Und der Weg zurueck. Er steht hier fuer sich, weil das Aufbau-Skript nur
// aufraeumt, wenn die Seite selbst unzustaendig ist - eine YouTube-Startseite
// ohne Neuladen ist das nicht: dort steht der Player von vorhin noch im
// Dokument, und die Leiste bliebe stehen.
function autoplaySchalterEntfernenScript() {
  return `(() => {
  const alt = document.getElementById("__elfixAutoplaySchalter");
  if (!alt) return "autoplay-nicht-da";
  alt.remove();
  // Ein leerer Kasten ueber dem Bild finge Klicks ab, die dem Player gehoeren.
  const leiste = document.getElementById("__elfixLeisteLinks");
  if (leiste && leiste.children.length === 0) leiste.remove();
  return "autoplay-entfernt";
})()`;
}

function watchpartyChatScript(optionen = {}) {
  return `(() => {
  ${leisteQuelltext()}
  const id = "__elfixChat";
  const eigenerName = ${JSON.stringify(String(optionen.name || "Du"))};
  // Schon da: dann bleibt alles, wie es ist. Aufgeweckt wird der Chat von einer
  // Mausbewegung und von einer eingehenden Zeile - nicht davon, dass dieses
  // Skript im Fortschritts-Takt noch einmal vorbeikommt.
  if (window.__elfixChat) return "chat-schon-da";

  const leiste = elfixLeisteLinks();
  if (!leiste) return "chat-nicht-zustaendig";

  const kasten = document.createElement("div");
  kasten.id = id;
  Object.assign(kasten.style, {
    display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px",
    // Rechts vom Schalter: der ist immer da, der Chat kommt und geht.
    order: "2",
    font: "500 14px/1.4 system-ui, sans-serif", color: "#fff",
    opacity: "0", transition: "opacity 220ms ease"
  });

  // --- Der zusammengeklappte Zustand ---
  const knopf = document.createElement("button");
  knopf.type = "button";
  Object.assign(knopf.style, {
    minHeight: "38px", padding: "0 16px", border: "0", borderRadius: "999px",
    background: "rgba(12, 16, 24, 0.86)", color: "#fff",
    font: "700 13px/1 system-ui, sans-serif", cursor: "pointer",
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)"
  });
  knopf.textContent = "Chat";

  // --- Der aufgeklappte Zustand ---
  const feld = document.createElement("div");
  Object.assign(feld.style, {
    display: "none", flexDirection: "column", width: "min(320px, 34vw)",
    maxHeight: "min(340px, 42vh)", borderRadius: "14px", overflow: "hidden",
    background: "rgba(10, 13, 20, 0.9)", backdropFilter: "blur(10px)",
    boxShadow: "0 18px 50px rgba(0, 0, 0, 0.55)"
  });

  const kopf = document.createElement("div");
  Object.assign(kopf.style, {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "10px 14px", font: "700 13px/1 system-ui, sans-serif",
    borderBottom: "1px solid rgba(255, 255, 255, 0.1)"
  });
  const titel = document.createElement("span");
  titel.textContent = "Watchparty-Chat";
  const zu = document.createElement("button");
  zu.type = "button";
  zu.textContent = "\\u2013";
  Object.assign(zu.style, {
    border: "0", background: "transparent", color: "#fff",
    fontSize: "18px", lineHeight: "1", cursor: "pointer", padding: "0 4px"
  });
  kopf.append(titel, zu);

  const liste = document.createElement("div");
  Object.assign(liste.style, {
    flex: "1", minHeight: "0", overflowY: "auto", padding: "10px 14px",
    display: "flex", flexDirection: "column", gap: "8px"
  });

  const zeile = document.createElement("form");
  Object.assign(zeile.style, {
    display: "flex", gap: "8px", padding: "10px 12px",
    borderTop: "1px solid rgba(255, 255, 255, 0.1)"
  });
  const eingabe = document.createElement("input");
  eingabe.type = "text";
  eingabe.placeholder = "Nachricht …";
  eingabe.maxLength = 500;
  Object.assign(eingabe.style, {
    flex: "1", minWidth: "0", border: "0", borderRadius: "8px",
    padding: "9px 12px", background: "rgba(255, 255, 255, 0.1)",
    color: "#fff", font: "500 13px/1 system-ui, sans-serif"
  });
  const ab = document.createElement("button");
  ab.type = "submit";
  ab.textContent = "\\u2191";
  Object.assign(ab.style, {
    border: "0", borderRadius: "8px", padding: "0 14px",
    background: "rgba(255, 255, 255, 0.9)", color: "#0b0f16",
    font: "700 14px/1 system-ui, sans-serif", cursor: "pointer"
  });
  zeile.append(eingabe, ab);
  feld.append(kopf, liste, zeile);
  // Links oben angeschlagen waechst der Chat nach unten. Der Knopf steht an
  // derselben Ecke wie die Kopfzeile des Feldes, das er ersetzt - deshalb hier
  // vor dem Feld und nicht dahinter.
  kasten.append(knopf, feld);
  leiste.appendChild(kasten);

  // --- Sichtbarkeit ---
  // Der Chat gehoert zur Bedienung, nicht zum Film. Steht die Maus still, geht
  // er weg; jede Bewegung holt ihn zurueck. Waehrend man tippt, bleibt er - es
  // waere absurd, mitten im Satz zu verblassen.
  let ruhe = 0;
  const wach = () => {
    kasten.style.opacity = "1";
    if (ruhe) clearTimeout(ruhe);
    ruhe = setTimeout(() => {
      if (kasten.__offen && (document.activeElement === eingabe || kasten.__ueber)) return;
      if (kasten.__ueber) return;
      kasten.style.opacity = "0";
    }, ${LEISTE_RUHE_MS});
  };
  kasten.addEventListener("mouseenter", () => { kasten.__ueber = true; wach(); });
  kasten.addEventListener("mouseleave", () => { kasten.__ueber = false; wach(); });
  document.addEventListener("mousemove", wach, true);

  const umschalten = (offen) => {
    kasten.__offen = offen;
    feld.style.display = offen ? "flex" : "none";
    knopf.style.display = offen ? "none" : "";
    if (offen) {
      eingabe.focus();
      liste.scrollTop = liste.scrollHeight;
    }
    wach();
  };
  knopf.addEventListener("click", (event) => { event.preventDefault(); umschalten(true); });
  zu.addEventListener("click", (event) => { event.preventDefault(); umschalten(false); });

  // Tasten gehoeren dem Chat, solange man in ihm tippt: sonst nimmt der Player
  // die Leertaste und pausiert mitten im Satz.
  for (const name of ["keydown", "keyup", "keypress"]) {
    eingabe.addEventListener(name, (event) => { event.stopPropagation(); }, true);
  }

  zeile.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = eingabe.value.trim();
    if (!text) return;
    eingabe.value = "";
    console.log("__elfix:chat:" + text);
    wach();
  });

  // --- Eintragen ---
  const anhaengen = (nachricht) => {
    const zeileKnoten = document.createElement("div");
    Object.assign(zeileKnoten.style, { display: "flex", flexDirection: "column", gap: "2px" });
    const wer = document.createElement("small");
    wer.textContent = nachricht.eigen ? eigenerName : (nachricht.from || "Jemand");
    Object.assign(wer.style, {
      fontSize: "11px", opacity: "0.6",
      color: nachricht.eigen ? "#9ec1ff" : "#fff"
    });
    const was = document.createElement("span");
    was.textContent = nachricht.text;
    Object.assign(was.style, { fontSize: "13px", wordBreak: "break-word" });
    zeileKnoten.append(wer, was);
    liste.append(zeileKnoten);
    // Nur die letzten fuenfzig behalten: gespeichert wird nichts, und eine
    // endlos wachsende Liste in einer fremden Seite waere unhoeflich.
    while (liste.children.length > 50) liste.firstChild.remove();
    liste.scrollTop = liste.scrollHeight;
  };

  window.__elfixChat = {
    wach,
    anhaengen,
    // Kommt etwas an, waehrend der Chat zu ist, meldet sich der Knopf - aber
    // leise: ein Punkt, kein Fenster.
    melden: (nachricht) => {
      anhaengen(nachricht);
      if (!kasten.__offen && !nachricht.eigen) {
        knopf.textContent = "Chat \\u2022";
        wach();
      }
    },
    entfernen: () => {
      if (ruhe) clearTimeout(ruhe);
      document.removeEventListener("mousemove", wach, true);
      kasten.remove();
      elfixLeisteAufraeumen();
      window.__elfixChat = null;
    }
  };
  knopf.addEventListener("click", () => { knopf.textContent = "Chat"; });

  umschalten(false);
  requestAnimationFrame(wach);
  return "chat-da@" + location.hostname;
})()`;
}

// In die Seite bringen - aber nur, wo eine Watchparty wirklich laeuft. Auf einer
// Seite ohne Runde haette der Knopf niemanden, mit dem er spraeche.
async function installWatchpartyChat(provider, view, url) {
  if (!isLiveView(view)) return;
  const key = watchpartyChatLiveKeyForUrl(url);
  if (!key || !watchparty.aktiv) {
    // Keine Runde mehr: der Chat gehoert weg. Ein Eingabefeld, dessen
    // Nachrichten niemand bekommt, ist schlimmer als keines.
    await executeJavaScriptInMediaFrames(view,
      "window.__elfixChat && window.__elfixChat.entfernen()").catch(() => []);
    return;
  }
  await executeJavaScriptInMediaFrames(view, watchpartyChatScript({
    name: settings.watchparty?.deviceName || "Du"
  })).catch(() => []);
}

// Eine eingegangene Nachricht in die offene Seite tragen. Sie geht nur dorthin,
// wo auch geschaut wird - eine Chatzeile auf einer Seite ohne Runde waere ein
// Fremdkoerper.
function watchpartyChatZeigen(nachricht) {
  if (!nachricht || typeof nachricht.room !== "string" || typeof nachricht.text !== "string") return;
  const room = nachricht.room;
  const message = {
    id: String(++watchpartyChatNummer),
    name: typeof nachricht.from === "string" ? nachricht.from.slice(0, 40) : "Gerät",
    text: nachricht.text.slice(0, 500),
    at: Number.isFinite(nachricht.at) ? nachricht.at : Date.now(),
    deviceId: typeof nachricht.deviceId === "string" ? nachricht.deviceId : ""
  };
  const history = watchpartyChatNachrichten.get(room) || [];
  history.push(message);
  watchpartyChatNachrichten.set(room, history.slice(-100));
  // Verlassene Raeume halten weder einen Chat noch beliebig viel Speicher fest.
  const raeume = new Set(watchparty.status().rooms.map(eintrag => eintrag.room));
  for (const code of watchpartyChatNachrichten.keys()) if (!raeume.has(code)) watchpartyChatNachrichten.delete(code);
  if (spielerRunde()?.raum === room && spielerView && !spielerView.webContents.isDestroyed()) {
    spielerView.webContents.send("spieler:chat", { type: "message", room, message });
    return;
  }
  const eintrag = [...providerViews.entries()].find(([, ansicht]) => isLiveView(ansicht));
  if (!eintrag) return;
  const [, view] = eintrag;
  const adresse = view.webContents.getURL();
  if (!watchpartyChatLiveKeyForUrl(adresse) || watchpartyRaumForUrl(adresse) !== room) return;
  executeJavaScriptInMediaFrames(view,
    `window.__elfixChat && window.__elfixChat.melden(${JSON.stringify(nachricht)})`).catch(() => []);
}

// --- Jahresrueckblick --------------------------------------------------------
//
// Die Statistikseite ist zum Nachschlagen da; das hier ist zum Ansehen, einmal
// im Jahr. Deshalb meldet es sich von selbst - aber nur unter Bedingungen, die
// eine Enttaeuschung ausschliessen.
//
// Das Fenster reicht vom 1. Dezember bis zum 6. Januar. Der Januar gehoert
// dazu, weil sonst jeder leer ausgeht, der ELFIX im Dezember nicht oeffnet; in
// diesen Tagen zeigt es dann das vergangene Jahr.
// Die Regel selbst steht in src/statistik.js - dieselbe, die der Fernseher
// fragt. Sie stand bis hierher nur hier, und damit haette Android eine zweite
// bekommen muessen: zwei Vorstellungen davon, wann Dezember genug Dezember ist.
function wrappedStatus(jahrWunsch) {
  const imFenster = statistik.wrappedJahrFuer();
  const jahr = Number(jahrWunsch) || imFenster;
  if (!jahr) return { faellig: false, jahr: 0, daten: null };

  const daten = watchStatistik(String(jahr));
  const lage = statistik.wrappedLage(daten, {
    jahrWunsch: jahr,
    gesehenJahr: settings.wrapped?.gesehenJahr
  });
  return {
    // "Faellig" heisst: von selbst zeigen. "Saison" heisst nur, dass Dezember
    // ist und es genug zu erzaehlen gibt - das bleibt stehen, nachdem man den
    // Rueckblick angesehen hat, und daran haengt der Eintrag in der
    // Seitenleiste. Er soll nicht mitten in der Saison verschwinden.
    faellig: lage.faellig,
    saison: lage.saison,
    jahr,
    genug: lage.genug,
    daten: daten.sitzungen ? daten : null
  };
}

ipcMain.handle("wrapped:status", (_event, jahr) => wrappedStatus(jahr));

// --- Rueckblick-Party ----------------------------------------------------------
//
// Den Jahresrueckblick mit der Runde vergleichen. Das Relay haelt nur die
// Zusammenfassungen (im Speicher, siehe sync-server/wrapped-party.js); die
// Karten rechnet src/wrapped-party.js - dieselbe Datei wie auf Android.
// Geteilt wird nur auf ausdruecklichen Klick.
let wrappedPartyLage = { room: "", jahr: 0, teilnehmer: [], stelle: 0, geteilt: false, fehler: "" };

function wrappedPartyBild() {
  const ich = watchparty.geraetId;
  return {
    room: wrappedPartyLage.room,
    jahr: wrappedPartyLage.jahr,
    stelle: wrappedPartyLage.stelle,
    geteilt: wrappedPartyLage.teilnehmer.some((person) => person.deviceId === ich),
    namen: wrappedPartyLage.teilnehmer.map((person) => person.name),
    karten: wrappedParty.partyKarten(wrappedPartyLage.teilnehmer, wrappedPartyLage.jahr),
    fehler: wrappedPartyLage.fehler
  };
}

function wrappedPartyMelden() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("wrapped-party:stand", wrappedPartyBild());
}

function wrappedPartyNachricht(nachricht) {
  if (!nachricht || nachricht.room !== wrappedPartyLage.room) return;
  if (nachricht.type === "wrapped:stand") {
    wrappedPartyLage.teilnehmer = Array.isArray(nachricht.teilnehmer) ? nachricht.teilnehmer : [];
    wrappedPartyLage.stelle = Number(nachricht.stelle) || 0;
    if (Number(nachricht.jahr)) wrappedPartyLage.jahr = Number(nachricht.jahr);
    wrappedPartyLage.fehler = "";
  } else if (nachricht.type === "wrapped:stelle") {
    wrappedPartyLage.stelle = Number(nachricht.stelle) || 0;
  } else if (nachricht.type === "wrapped:fehler") {
    wrappedPartyLage.fehler = nachricht.grund === "voll" ? "Die Party ist voll." : "Der Rückblick ließ sich nicht teilen.";
  }
  wrappedPartyMelden();
}

ipcMain.handle("wrapped-party:oeffnen", (_event, room, jahr) => {
  const code = String(room || "").trim() || watchparty.codes[0] || "";
  if (!code) return { ok: false, grund: "kein-raum" };
  if (code !== wrappedPartyLage.room) {
    wrappedPartyLage = { room: code, jahr: Number(jahr) || 0, teilnehmer: [], stelle: 0, geteilt: false, fehler: "" };
  }
  if (Number(jahr)) wrappedPartyLage.jahr = Number(jahr);
  const ok = watchparty.wrappedSenden(code, { type: "wrapped:holen" });
  return { ok, raeume: watchparty.codes, ...wrappedPartyBild() };
});

ipcMain.handle("wrapped-party:teilen", (_event, jahr) => {
  const code = wrappedPartyLage.room;
  const wert = Number(jahr) || wrappedPartyLage.jahr || new Date().getFullYear();
  if (!code) return false;
  const karte = wrappedParty.zusammenfassung(watchStatistik(String(wert)), wert);
  wrappedPartyLage.jahr = wert;
  return watchparty.wrappedSenden(code, { type: "wrapped:teilen", jahr: wert, karte });
});

ipcMain.handle("wrapped-party:zurueckziehen", () =>
  Boolean(wrappedPartyLage.room) && watchparty.wrappedSenden(wrappedPartyLage.room, { type: "wrapped:zurueckziehen" }));

ipcMain.handle("wrapped-party:stelle", (_event, stelle) => {
  if (!wrappedPartyLage.room) return false;
  wrappedPartyLage.stelle = Math.max(0, Math.floor(Number(stelle) || 0));
  return watchparty.wrappedSenden(wrappedPartyLage.room, { type: "wrapped:stelle", stelle: wrappedPartyLage.stelle });
});

ipcMain.handle("wrapped:bild-speichern", async (_event, rechteck, jahr) => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  const zoom = mainWindow.webContents.getZoomFactor() || 1;
  const [breite, hoehe] = mainWindow.getContentSize();
  const r = rechteck || {};
  const x = Math.max(0, Math.floor((Number(r.x) || 0) * zoom));
  const y = Math.max(0, Math.floor((Number(r.y) || 0) * zoom));
  const ausschnitt = {
    x, y,
    width: Math.max(1, Math.min(breite - x, Math.ceil((Number(r.width) || 0) * zoom))),
    height: Math.max(1, Math.min(hoehe - y, Math.ceil((Number(r.height) || 0) * zoom)))
  };
  try {
    const bild = await mainWindow.webContents.capturePage(ausschnitt);
    const ordner = path.join(app.getPath("pictures"), "ELFIX");
    fs.mkdirSync(ordner, { recursive: true });
    const name = String(jahr || new Date().getFullYear()).replace(/[^0-9A-Za-z-]/g, "").slice(0, 20) || String(new Date().getFullYear());
    const datei = path.join(ordner, `ELFIX Rückblick ${name}.png`);
    fs.writeFileSync(datei, bild.toPNG());
    shell.showItemInFolder(datei);
    return { ok: true, datei };
  } catch (fehler) {
    console.warn("[ELFIX WRAPPED] Bild nicht gespeichert:", fehler?.message || fehler);
    return { ok: false };
  }
});

// Das Archiv: Jahre, fuer die es genug zu erzaehlen gibt. Ein Jahr mit vier
// Folgen wird nicht als grosser Rueckblick angeboten - es stuende sonst als
// Versprechen da, das die Daten nicht halten.
ipcMain.handle("wrapped:jahre", () => {
  const jahre = [...new Set(loadSitzungen()
    .map((sitzung) => new Date(Date.parse(sitzung.begonnenAm)).getFullYear())
    .filter((jahr) => Number.isFinite(jahr)))].sort((links, rechts) => rechts - links);
  return jahre.filter((jahr) => statistik.wrappedLage(watchStatistik(String(jahr)),
    { jahrWunsch: jahr }).genug);
});

// Gesehen heisst gesehen: der Rueckblick draengt sich in diesem Jahr nicht noch
// einmal auf. Aufrufen laesst er sich danach weiterhin.
ipcMain.handle("wrapped:gesehen", (_event, jahr) => {
  const wert = Number(jahr) || 0;
  if (!wert) return false;
  settings.wrapped = { ...(settings.wrapped || {}), gesehenJahr: wert };
  saveSettings();
  return true;
});

// In welcher Reihenfolge der Rueckblick seine Karten zeigt.
//
// Entschieden wird das in src/statistik.js - derselben Regel, die auch der
// Fernseher fragt. Hier steht nur die Leitung dorthin: die Oberflaeche weiss,
// welche Karten sie zu diesem Jahr bauen konnte, und bekommt zurueck, welche
// davon in welcher Folge gezeigt werden.
ipcMain.handle("wrapped:reihenfolge", (_event, schluessel, jahr) =>
  statistik.wrappedReihenfolge(schluessel, jahr));

// Das Opening zu einem Titel des Rueckblicks.
//
// Geholt wird es bei animethemes.moe, einem offenen Katalog der Vor- und
// Abspaenne von Anime. Nur dafuer gibt es so etwas; zu einem Film wird deshalb
// gar nicht erst gefragt.
//
// Gefragt wird dagegen zu jeder Serie, gleich welche Gattung die Anbieter ihr
// geben. Zuerst galt das nur fuer Anime, dann fuer Serien mit genauem
// Titeltreffer - und beides blieb in der Praxis stumm: die Anbieter fuehren
// einen guten Teil ihrer Anime als gewoehnliche Serie, und ein genauer
// Titelvergleich trifft aus denselben Gruenden selten wie eh und je ("Attack
// on Titan" gegen "Shingeki no Kyojin").
//
// Geraten wird dabei nicht. Ein Zwischenstand hat es getan - ohne Titeltreffer
// nahm er, was die Suche eben auswarf -, und unter "Prison Break" lief dann
// irgendein Anime-Opening. Zugeordnet wird ueber den Namen und die Zweitnamen
// des Katalogs ("Attack on Titan" steht bei "Shingeki no Kyojin"); trifft
// keiner, bleibt es still. Eine Serie ohne Gegenstueck im Katalog hat kein
// Opening, und Stille ist dann die richtige Antwort.
//
// Gelesen wird die Antwort in src/openings.js, und zwar bewusst dort: dieses
// Modul kennt kein Netz und laesst sich deshalb pruefen. Was hier steht, ist
// nur die Leitung dorthin - plus zwei Vorsichtsmassnahmen, die es braucht,
// weil auf der anderen Seite ein fremder Dienst haengt:
//
//   Ein Zeitlimit. Ein Rueckblick darf nicht darauf warten, dass jemand
//   anderes antwortet; nach vier Sekunden bleibt er eben stumm.
//
//   Ein Gedaechtnis. Dieselbe Serie wird sonst bei jedem Oeffnen erneut
//   gesucht, und ein oeffentlicher Dienst, den man im Sekundentakt fragt,
//   sperrt einen zu Recht aus. Gemerkt wird auch das Nichtergebnis: eine
//   Serie, die dort nicht steht, steht beim naechsten Mal auch nicht dort.
const openingCache = new Map();
const openingLaeufe = new Map();
const OPENING_FRIST_MS = 4000;

async function openingFuer(titel, gattung) {
  const name = String(titel || "").trim();
  if (!name || String(gattung || "") === "film") return null;
  // Gesucht wird ohne Staffelangabe, und der Schluessel folgt der Suche: "One
  // Piece Staffel 21" und "One Piece" sind dieselbe Anfrage.
  const schluessel = openings.suchTitel(name);
  if (openingCache.has(schluessel)) return openingCache.get(schluessel);
  if (openingLaeufe.has(schluessel)) return openingLaeufe.get(schluessel);

  const lauf = (async () => {
    try {
      const adresse = openings.anfrageUrl(name);
      if (!adresse) return null;
      const antwort = await net.fetch(adresse, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": `ELFIX/${app.getVersion()}` },
        body: JSON.stringify(openings.anfrageInhalt(name)),
        cache: "no-store",
        signal: AbortSignal.timeout(OPENING_FRIST_MS)
      });
      if (!antwort.ok) throw new Error(`der Katalog antwortet mit ${antwort.status}`);
      const inhalt = openings.katalogAntwort(await antwort.json());
      // Deutsche Anbietertitel fehlen teilweise im Musikkatalog. Verwenden
      // darf die Zuordnung dann nur die bereits gespeicherten Alternativtitel
      // genau dieser Anbieterseite, keine geratenen Uebersetzungen.
      const passende = favorites.filter((eintrag) => eintrag.gattung !== "film" && eintrag.type !== "film"
        && openings.passt(openings.suchTitel(eintrag.title || eintrag.titel), schluessel));
      const adressen = [...new Set(passende.map((eintrag) => String(eintrag.url || "")).filter(Boolean))];
      const seite = adressen.length === 1 ? loadTasteCache().pages?.[adressen[0]] : null;
      const alternativen = Array.isArray(seite?.meta?.titelAlt) ? seite.meta.titelAlt : [];
      const gefunden = openings.openingAus(inhalt, name, alternativen);
      // Nur eine gueltige Katalogantwort ist ein dauerhaftes Nichtergebnis.
      // Netzfehler, 403/429/503 und unlesbare Antworten duerfen einen spaeteren
      // Rueckblick nicht fuer die gesamte App-Sitzung stummschalten.
      openingCache.set(schluessel, gefunden);
      if (!gefunden) console.log(`[ELFIX MUSIK] ${schluessel}: kein Opening im Katalog`);
      else console.log(`[ELFIX MUSIK] ${schluessel}: ${gefunden.lied || "?"} (${gefunden.anime || "?"})`);
      return gefunden;
    } catch (fehler) {
      console.log(`[ELFIX MUSIK] ${schluessel}: ${fehler?.message || fehler}`);
      return null;
    }
  })();
  openingLaeufe.set(schluessel, lauf);
  try {
    return await lauf;
  } finally {
    openingLaeufe.delete(schluessel);
  }
}

ipcMain.handle("wrapped:opening", (_event, titel, gattung) =>
  openingFuer(titel, gattung).catch(() => null));

ipcMain.handle("wrapped:set-open", (_event, offen) => {
  setOverlayOpen("wrapped", Boolean(offen));
  return true;
});

// --- SponsorBlock ------------------------------------------------------------
//
// Geholt werden die Segmente bei sponsor.ajay.app, und zwar ueber das Praefix
// des SHA-256 der Videokennung: die Antwort umfasst dann tausende Videos, und
// der Dienst erfaehrt nicht, welches hier laeuft. Gelesen wird sie in
// src/sponsorblock.js - einem Modul ohne Netz, das dieselbe Datei ist, die
// Android benutzt.
//
// Drei Vorsichtsmassnahmen, weil auf der anderen Seite ein fremder Dienst
// haengt, und eine Regel, die ueber allem steht: **ein Fehler darf die
// Wiedergabe nie beruehren.** Keine Antwort, eine unerwartete Antwort, kein
// Netz - alles endet als "keine Segmente", und das Video laeuft weiter, als
// gaebe es SponsorBlock nicht.
//
//   Ein Zeitlimit. Vier Sekunden; danach laeuft das Video eben ohne.
//   Ein Gedaechtnis, auch fuer das Nichtergebnis. Ein Video ohne Eintraege hat
//   beim naechsten Aufruf immer noch keine, und ein oeffentlicher Dienst, den
//   man bei jedem Takt fragt, sperrt einen zu Recht aus.
//   Eine Frist darauf. Nach einer halben Stunde wird neu gefragt - in der Zeit
//   kann jemand ein Segment eingetragen haben.
const sponsorblockCache = new Map();
const SPONSORBLOCK_FRIST_MS = 4000;
const SPONSORBLOCK_ALTER_MS = 30 * 60 * 1000;

// Return YouTube Dislike gestattet die Lese-API fuer Drittanbieter, begrenzt
// aber die Aufrufe pro Client. Darum gelten hier dieselben Schutzregeln wie bei
// SponsorBlock: ein kurzes Zeitlimit und ein Gedaechtnis, auch fuer 404, 429
// und Netzfehler. Ein YouTube-Video wartet niemals auf diese Zusatzanzeige.
const youtubeDislikeCache = new Map();
const YOUTUBE_DISLIKE_FRIST_MS = 4000;
const YOUTUBE_DISLIKE_ALTER_MS = 30 * 60 * 1000;

async function youtubeDislikeDaten(videoId) {
  const kennung = String(videoId || "");
  if (!youtubeDislikes.videoIdGueltig(kennung)) return null;
  const gemerkt = youtubeDislikeCache.get(kennung);
  if (gemerkt && Date.now() - gemerkt.zeit < YOUTUBE_DISLIKE_ALTER_MS) return gemerkt.daten;

  let daten = null;
  try {
    const adresse = youtubeDislikes.anfrageUrl(kennung);
    if (adresse) {
      const antwort = await net.fetch(adresse, {
        cache: "no-store",
        signal: AbortSignal.timeout(YOUTUBE_DISLIKE_FRIST_MS)
      });
      if (antwort.ok) daten = youtubeDislikes.datenAus(await antwort.json(), kennung);
    }
  } catch {
    // Fehler, Zeitlimit oder Rate-Limit bleiben unsichtbar. Auch dies wird
    // gemerkt, damit ein kaputter Dienst nicht bei jeder Navigation neu laeuft.
  }
  if (!youtubeDislikeCache.has(kennung) && youtubeDislikeCache.size >= 256) {
    youtubeDislikeCache.delete(youtubeDislikeCache.keys().next().value);
  }
  youtubeDislikeCache.set(kennung, { daten, zeit: Date.now() });
  return daten;
}

// Der Wert steht direkt neben YouTubes eigenem Dislike-Knopf. Es ist bewusst
// nur eine Lesefunktion: ELFIX schickt weder Klicks noch Stimmen an den Dienst.
async function installYoutubeDislikes(view, url) {
  if (!isLiveView(view) || !youtube.istYoutubeUrl(url)) return;
  const einstellungen = youtubeDislikes.einstellungenLesen(settings.youtubeDislikes);
  const kennung = youtube.videoKennung(url);
  if (!einstellungen.enabled || !kennung?.id) {
    await view.webContents.executeJavaScript(youtubeDislikes.abstellenScript(), true).catch(() => {});
    return;
  }

  const daten = await youtubeDislikeDaten(kennung.id);
  // Keine Antwort ist kein Zaehlwert. Die Seite bleibt dann exakt bei ihrem
  // eigenen Knopf, und eine inzwischen andere SPA-Adresse bekommt nichts.
  if (!isLiveView(view) || youtube.videoKennung(view.webContents.getURL())?.id !== kennung.id) return;
  // Der Netzabruf kann laenger dauern als ein Klick auf "Ausschalten". Die
  // Einstellung danach ist massgeblich, nicht die Momentaufnahme davor.
  if (!youtubeDislikes.einstellungenLesen(settings.youtubeDislikes).enabled) {
    await view.webContents.executeJavaScript(youtubeDislikes.abstellenScript(), true).catch(() => {});
    return;
  }
  if (!daten) {
    await view.webContents.executeJavaScript(youtubeDislikes.abstellenScript(), true).catch(() => {});
    return;
  }
  await view.webContents.executeJavaScript(youtubeDislikes.anzeigeScript(daten), true).catch(() => {});
}

async function sponsorblockSegmente(videoId) {
  const kennung = String(videoId || "");
  if (!kennung) return [];
  const gemerkt = sponsorblockCache.get(kennung);
  if (gemerkt && Date.now() - gemerkt.zeit < SPONSORBLOCK_ALTER_MS) return gemerkt.segmente;

  let segmente = [];
  try {
    const adresse = sponsorblock.anfrageUrl(sponsorblock.hashPraefix(kennung));
    if (adresse) {
      const antwort = await net.fetch(adresse, {
        cache: "no-store",
        signal: AbortSignal.timeout(SPONSORBLOCK_FRIST_MS)
      });
      // 404 heisst hier nicht Fehler, sondern "zu diesem Praefix nichts" - der
      // Normalfall bei einem Video, das noch niemand bearbeitet hat.
      if (antwort.ok) segmente = sponsorblock.segmenteAus(await antwort.json(), kennung);
    }
  } catch {
    // Kein Netz, ein Zeitlimit, eine Antwort in unerwarteter Form: alles
    // dasselbe Ergebnis. Gespeichert wird es trotzdem - sonst faellt bei
    // jedem Takt eine neue Anfrage an, die genauso ausgeht.
  }
  if (!sponsorblockCache.has(kennung) && sponsorblockCache.size >= 256) {
    sponsorblockCache.delete(sponsorblockCache.keys().next().value);
  }
  sponsorblockCache.set(kennung, { segmente, zeit: Date.now() });
  return segmente;
}

// Das Skript in die Seite bringen - und nur, wenn dort wirklich YouTube laeuft.
async function installSponsorblock(view, url) {
  if (!isLiveView(view) || !youtube.istYoutubeUrl(url)) return;
  const einstellungen = sponsorblock.einstellungenLesen(settings.sponsorblock);
  const kennung = youtube.videoKennung(url);
  const kategorien = sponsorblock.kategorienAus(einstellungen);
  // Ausgeschaltet, keine Kategorie gewaehlt oder kein einzelnes Video: dann
  // wird nicht einmal gefragt - und ein Skript, das noch haengt, hoert auf.
  if (!kennung?.id || !kategorien.length) {
    await view.webContents.executeJavaScript(sponsorblock.abschaltenScript(), true).catch(() => {});
    return;
  }

  const alle = await sponsorblockSegmente(kennung.id);
  // Zwischenzeitlich weitergeklickt? Dann gehoeren diese Segmente zu einem
  // Video, das hier nicht mehr laeuft.
  if (!isLiveView(view)) return;
  if (youtube.videoKennung(view.webContents.getURL())?.id !== kennung.id) return;
  const aktuell = sponsorblock.einstellungenLesen(settings.sponsorblock);
  if (!sponsorblock.kategorienAus(aktuell).length) {
    await view.webContents.executeJavaScript(sponsorblock.abschaltenScript(), true).catch(() => {});
    return;
  }

  await view.webContents.executeJavaScript(
    sponsorblock.skipScript(sponsorblock.gefiltert(alle, aktuell), {
      hinweis: aktuell.hinweis,
      videoId: kennung.id,
      // Privat springt dieses Geraet selbst. In der separaten YouTube-Runde
      // tut das nur ihr erstes Relay-Mitglied; dessen normaler YouTube-Seek
      // laeuft ueber ytevent zu allen anderen. Die Serien-Watchparty ist an
      // diesem Weg nicht beteiligt.
      automatisch: !youtubeParty.aktiv || youtubeParty.darfSponsorblockAutomatisch()
    }), true).catch(() => {});
}

// --- Empfohlen fuer dich -----------------------------------------------------
// Baut aus dem Verlauf ein Geschmacksprofil (siehe taste.js) und sucht dazu
// passende Titel: was die Anbieter selbst als aehnlich ausweisen, was in den
// Lieblingsgenres liegt und was neu auf den Startseiten steht.

function loadTasteCache() {
  if (tasteCache) return tasteCache;
  try {
    const roh = JSON.parse(fs.readFileSync(TASTE_FILE, "utf8"));
    // Aeltere Staende haben die Genre-Listen nur von Seite 1 der Anbieter
    // gelesen. Die ist alphabetisch sortiert, also standen dort lauter "A".
    // Solche Listen sind nicht bloss alt, sie sind falsch - sie werden sofort
    // verworfen, statt sechs Stunden lang abzulaufen. Die Detailseiten (pages)
    // sind davon nicht betroffen und bleiben: sie kosten die meiste Zeit.
    const veraltet = (Number(roh?.version) || 0) < TASTE_CACHE_VERSION;
    // Die Detailseiten bleiben - sie kosten die meiste Zeit und tragen die
    // Angaben, aus denen die externe Zuordnung entsteht. Ihr "Das schauen
    // andere"-Block wird aber verworfen und der Zeitstempel auf null gesetzt:
    // er stammt aus derselben Extraktion wie die Kacheln und traegt dieselben
    // falschen Titel und Bilder. Beim naechsten Lesen wird die Seite ohnehin
    // neu geholt, bis dahin bleiben Genres und Angaben nutzbar.
    const seitenRoh = roh?.pages && typeof roh.pages === "object" ? roh.pages : {};
    if (veraltet) {
      for (const eintrag of Object.values(seitenRoh)) {
        if (!eintrag || typeof eintrag !== "object") continue;
        delete eintrag.related;
        eintrag.at = 0;
      }
    }
    tasteCache = {
      version: TASTE_CACHE_VERSION,
      pages: seitenRoh,
      lists: !veraltet && roh?.lists && typeof roh.lists === "object" ? roh.lists : {},
      // Wie oft ein Werk schon vorgeschlagen wurde, ohne geoeffnet zu werden.
      anzeigen: roh?.anzeigen && typeof roh.anzeigen === "object" ? roh.anzeigen : {},
      // Die zuletzt berechneten Vorschlaege. Sie ueberdauern den Neustart,
      // damit die Startseite nicht jedes Mal auf zwei Dutzend Netzabrufe
      // wartet - neu gerechnet wird danach im Hintergrund.
      personal: !veraltet && roh?.personal && Array.isArray(roh.personal.items) ? roh.personal : null
    };
    // Die zuletzt gezeigten Vorschlaege stammen aus denselben kaputten Listen.
    // Sie muessen mit weg, sonst zeigt die Startseite sie weiter an.
    if (veraltet) lauf.poolVerwerfen();
  } catch {
    tasteCache = { version: TASTE_CACHE_VERSION, pages: {}, lists: {}, anzeigen: {}, personal: null };
  }
  return tasteCache;
}

// Der Cache wird nur verzoegert geschrieben, damit ein Durchlauf mit vielen
// Seiten nicht dutzende Male dieselbe Datei anfasst. Solange der Player offen
// ist, hat die Wiedergabe Vorrang: das strukturierte Klonen grosser Caches zum
// Worker blockiert den Hauptprozess trotz asynchroner Dateiarbeit. Erst nach
// dem Schliessen wird der juengste Stand nachgeholt; App-Ende leert ihn sofort.
tasteCacheAblage = cacheSchreibaufschub.erstellen({
  wartenMs: 1500,
  gesperrt: () => spielerMiniAktiv || Boolean(spielerView),
  schreiben: () => {
    try {
      cacheSchreibkanal.schreiben(TASTE_FILE, loadTasteCache());
    } catch {
      // Ein fehlender Cache kostet nur Zeit, keine Funktion.
    }
  }
});

function saveTasteCacheSoon() {
  tasteCacheAblage.planen();
  spielerUpscalingMetadatenAktualisieren();
}

// --- Externe Metadaten --------------------------------------------------------
//
// Die App holt sie nicht selbst bei TMDB, sondern beim eigenen Relay - der
// TMDB-Schluessel darf nicht auf die Geraete. Welches Relay das ist, steht
// schon in den Einstellungen: es ist derselbe Server wie fuer die Watchparty.
// Eine zweite Adresse waere eine zweite Fehlerquelle und eine Einstellung, die
// niemand versteht.
//
// Wichtig ist, was hier NICHT passiert: kein Start wartet darauf. Die
// Empfehlungen entstehen aus dem, was lokal liegt; was fehlt, wird danach im
// Hintergrund geholt und wirkt sich beim naechsten Durchlauf aus.

let metadatenSpeicher = null;

function metadatenAdresse() {
  const eigen = String(process.env.ELFIX_METADATEN_SERVER || "").trim();
  const roh = eigen || String(settings.watchparty?.serverUrl || "").trim();
  if (!roh) return "";
  // In den Einstellungen darf auch eine ws-Adresse stehen - es ist dieselbe
  // Maschine, nur das andere Protokoll.
  const mitSchema = /^[a-z]+:\/\//i.test(roh) ? roh : "https://" + roh;
  return mitSchema.replace(/^ws:/i, "http:").replace(/^wss:/i, "https:").replace(/\/+$/, "");
}

function metadatenClient() {
  const adresse = metadatenAdresse();
  if (metadatenSpeicher && metadatenSpeicher.adresse === adresse) return metadatenSpeicher.client;
  const client = metadatenModul.erstellen({
    basis: adresse,
    // Chromiums Netzwerkschicht statt Nodes fetch - aus demselben Grund wie
    // bei den Anbieterseiten.
    holen: (url, aufbau) => net.fetch(url, aufbau),
    laden: () => JSON.parse(fs.readFileSync(METADATEN_FILE, "utf8")),
    speichern: (daten) => {
      metadatenStand = daten;
      metadatenSpeichernSoon();
    }
  });
  metadatenSpeicher = { adresse, client };
  return client;
}

// --- Der Titel in einer anderen Sprache --------------------------------------
//
// Die Anbieter fuehren deutsche Titel. Wer "Frozen" sucht, findet bei Filmo
// nichts: dort heisst der Film "Die Eiskoenigin - Voellig unverfroren". Dasselbe
// in der Gegenrichtung - "Die Eiskoenigin" gegen einen Anbieter, der den
// englischen Titel fuehrt.
//
// Die Uebersetzung liegt schon bereit und braucht keine neue Quelle: das
// Metadaten-Tor des Relays fragt TMDB auf Deutsch (language=de-DE), und TMDB
// durchsucht dabei alle Sprachen. Aus "Frozen" kommt deshalb genau der Titel
// zurueck, unter dem der Anbieter das Werk fuehrt. Anime laeuft ueber AniList
// und braucht dafuer nicht einmal einen TMDB-Schluessel.
//
// Drei Regeln halten das eng:
//
//   1. Gefragt wird erst, wenn ein Anbieter mit dem Begriff selbst nichts
//      findet - und hoechstens einmal je Suche (fremdtitelLauf).
//   2. Ein falscher Titel ist schlimmer als keiner. Unter MEDIUM wird nichts
//      uebernommen; die Nachpruefung in metadaten.js misst dafuer den
//      Suchbegriff an allen Namen des Fundes.
//   3. Nur, was ein Anbieter ueberhaupt fuehren kann. Der japanische
//      Originaltitel eines Anime ist bei AniWorld kein Suchbegriff, sondern
//      ein Fehlschlag mit Zeitverlust - lateinische Schrift oder gar nicht.
const FREMDTITEL_ARTEN = ["film", "serie", "anime"];
const FREMDTITEL_HOECHSTENS = 2;

/** Taugt der Name als Suchbegriff bei einem deutschen Anbieter? */
function fremdtitelTauglich(wert) {
  const name = String(wert || "").trim();
  if (name.length < 2 || name.length > 90) return false;
  // Buchstaben ja, aber nur lateinische. Ziffern, Satzzeichen, Zwischenraum
  // und diakritische Zeichen duerfen mit.
  return !/\p{L}/u.test(name.replace(/\p{Script=Latin}/gu, ""));
}

async function fremdtitelSuchen(query) {
  const value = String(query || "").trim();
  if (!value) return [];
  let client = null;
  try {
    client = metadatenClient();
  } catch {
    return [];
  }
  if (!client?.bereit?.() || client.gesperrt()) return [];

  const wuensche = FREMDTITEL_ARTEN
    .map((art) => metadatenModul.wunschBauen({ titel: value, art }))
    .filter(Boolean);
  if (!wuensche.length) return [];

  // Anime und Werke getrennt und nebeneinander: in einem Lauf liegt zwischen
  // beiden Stapeln die Pause, die fuers Anreichern im Hintergrund gedacht ist.
  // Eine Suche, vor der jemand sitzt, kann sie nicht gebrauchen.
  const anime = wuensche.filter((wunsch) => wunsch.art === "anime");
  const werke = wuensche.filter((wunsch) => wunsch.art !== "anime");
  const [werkTreffer, animeTreffer] = await Promise.all([
    werke.length ? client.nachschlagen(werke) : new Map(),
    anime.length ? client.nachschlagen(anime) : new Map()
  ]);

  const gesucht = normalizeSearchText(value);
  const mindestens = metadatenModul.rang("MEDIUM");
  // Der eigene Titel des Werks zuerst - das ist der, den der Anbieter fuehrt.
  // Danach Original- und Nebentitel: bei Anime stehen dort Romaji und die
  // Synonyme, und genau unter denen laufen sie bei AniWorld.
  const namen = [];
  const nimm = (wert) => {
    const name = String(wert || "").trim();
    if (!fremdtitelTauglich(name)) return;
    // Wonach schon gesucht wurde, muss nicht noch einmal gesucht werden.
    const schluessel = normalizeSearchText(name);
    if (!schluessel || schluessel === gesucht) return;
    if (namen.some((vorhanden) => normalizeSearchText(vorhanden) === schluessel)) return;
    namen.push(name);
  };

  for (const feld of ["titel", "originalTitel", "altTitel"]) {
    for (const wunsch of wuensche) {
      const form = (wunsch.art === "anime" ? animeTreffer : werkTreffer).get(wunsch.schluessel);
      if (!form || metadatenModul.rang(form.konfidenz) < mindestens) continue;
      const werte = feld === "altTitel" ? (form.altTitel || []) : [form[feld]];
      for (const wert of werte) {
        nimm(wert);
        if (namen.length >= FREMDTITEL_HOECHSTENS) return mitKurzformen(namen, gesucht);
      }
    }
  }
  return mitKurzformen(namen, gesucht);
}

/**
 * Hinter jeden Titel seine Kurzform - "Die Eiskoenigin - Voellig unverfroren"
 * fuehren die Anbieter oft nur als "Die Eiskoenigin".
 *
 * <p>Gleich hinter den vollen Titel und nicht ans Ende: erst wird das Genaue
 * versucht, dann das Kuerzere desselben Werks, und erst danach das naechste
 * Werk. Ein Fund unter der Kurzform kann die Fortsetzung sein - er steht mit
 * seinem Namen auf der Karte, und gesucht wird sie ohnehin nur dort, wo der
 * volle Titel nichts ergab.
 */
function mitKurzformen(namen, gesucht) {
  const liste = [];
  for (const name of namen) {
    liste.push(name);
    const kurz = String(metadatenModul.kurzform(name) || "").trim();
    if (!kurz || !fremdtitelTauglich(kurz)) continue;
    const schluessel = normalizeSearchText(kurz);
    if (!schluessel || schluessel === gesucht) continue;
    if (liste.some((vorhanden) => normalizeSearchText(vorhanden) === schluessel)) continue;
    liste.push(kurz);
  }
  return liste;
}

let metadatenStand = null;

metadatenCacheAblage = cacheSchreibaufschub.erstellen({
  wartenMs: 2000,
  gesperrt: () => spielerMiniAktiv || Boolean(spielerView),
  schreiben: () => {
    try {
      if (metadatenStand) cacheSchreibkanal.schreiben(METADATEN_FILE, metadatenStand);
    } catch {
      // Ohne Ablage kostet der naechste Start ein paar Abrufe mehr.
    }
  }
});

function metadatenSpeichernSoon() {
  metadatenCacheAblage.planen();
  spielerUpscalingMetadatenAktualisieren();
}

function optionaleCachesNachMiniPlanen() {
  tasteCacheAblage?.freigeben();
  metadatenCacheAblage?.freigeben();
}

// Nodes eingebautes fetch erreicht im Hauptprozess nicht jede Anbieterseite -
// aniworld.to und filmo.to laufen dort in einen Timeout, waehrend dieselbe
// Adresse in der Browser-Ansicht laedt. Chromiums Netzwerkschicht (net.fetch)
// nimmt denselben Weg wie die Ansichten und kommt durch.
async function fetchProviderHtml(url) {
  const response = await net.fetch(url, {
    headers: {
      "accept": "text/html,application/xhtml+xml",
      "user-agent": "Mozilla/5.0 ELFIX/0.2"
    },
    redirect: "follow",
    signal: AbortSignal.timeout(9000)
  });
  if (!response.ok) return null;
  return { html: await response.text(), url: response.url || url };
}

// --- Der Empfehlungslauf ------------------------------------------------------
//
// Die Rechnung selbst steht in src/empfehlungslauf.js und laeuft dort
// unveraendert auch auf Android (siehe kern-host.js). Hier steht nur, woher sie
// ihre vier Dinge bekommt: eine Seite, den Geschmacks-Cache, die Ablage und ein
// Fenster, dem man Bescheid sagt.
const lauf = empfehlungslauf.erstellen({
  holen: (url) => fetchProviderHtml(url),
  cacheLesen: () => loadTasteCache(),
  cacheSchreiben: () => saveTasteCacheSoon(),
  anbieter: () => enabledProviders(),
  eintraege: () => favorites,
  metadaten: () => metadatenClient(),
  melden: () => {
    for (const fenster of BrowserWindow.getAllWindows()) {
      fenster.webContents.send("discover:personal-updated");
    }
  },
  debug: EMPFEHLUNG_DEBUG
});

function usesAniWorldAjaxSearch(provider) {
  const name = String(provider?.name || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || "").toLowerCase();
  return name.includes("aniworld") || host.includes("aniworld");
}

function providerSearchFailure(provider, searchUrl, error) {
  return {
    providerId: provider.id,
    providerName: provider.name,
    searchUrl,
    error,
    results: []
  };
}

function extractSearchLinks(html, baseUrl, query, provider) {
  const results = [];
  const seen = new Set();
  const tokens = queryTokens(query);
  // Die Bilder der ganzen Seite, einmal vorab. Manche Anbieter setzen zwei
  // Verweise je Treffer - einen um das Bild, einen um den Titel; die Suche
  // nimmt den mit dem Titel. Ohne diese Karte bliebe das Bild dort liegen.
  const bilder = trefferbild.bilderZuAdressen(html, baseUrl);
  const anchorPattern = /<a\b([^>]*)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;
  // Treffer, deren Titel nur aus der Adresse stammt. S.to setzt je Treffer
  // zwei Verweise: erst das Bild, dann den Namen. Der erste hat keinen Text,
  // und aus "avatar-die-sieben-hafen" wurde "Avatar Die Sieben Hafen" - der
  // zweite Verweis mit "Avatar - Die sieben Häfen" galt dann als schon
  // gesehen. Er ersetzt jetzt den Notbehelf.
  const ausAdresse = new Map();
  let match;
  while ((match = anchorPattern.exec(html)) && results.length < 16) {
    const href = absoluteHttpUrl(match[2], baseUrl);
    if (!href || isNoiseUrl(href) || !isProviderResultUrl(href, baseUrl, provider)) continue;
    if (seen.has(href) && !ausAdresse.has(href)) continue;

    const rawTitle = cleanAnchorText(match[4]) || cleanAnchorText(`${readHtmlAttribute(match[1], "title")} ${readHtmlAttribute(match[3], "title")} ${readHtmlAttribute(match[1], "aria-label")} ${readHtmlAttribute(match[3], "aria-label")}`)
      || bildTitel(match[4]);
    const cleaned = normalizeSearchResultTitle(rawTitle, provider, query) || { title: rawTitle, genre: "" };
    const echterTitel = usableResultTitle(cleaned.title);
    if (ausAdresse.has(href)) {
      // Nur ein echter Name darf den Notbehelf ersetzen, und nur ein passender.
      if (echterTitel && !isNoiseTitle(echterTitel) && matchesQuery(echterTitel, href, tokens)) {
        const treffer = ausAdresse.get(href);
        treffer.title = echterTitel;
        if (cleaned.genre) treffer.genre = cleaned.genre;
        ausAdresse.delete(href);
      }
      continue;
    }
    const title = echterTitel || titleFromPath(href);
    if (!title || title.length < 2 || isNoiseTitle(title)) continue;
    if (!matchesQuery(title, href, tokens)) continue;

    seen.add(href);
    // Das Bild steht im Verweis selbst; nur wenn dort keines ist, zaehlt das
    // der Seite. Nachgeschlagen wird nichts - siehe src/trefferbild.js.
    const image = trefferbild.ausMarkup(match[0], baseUrl) || bilder.get(href) || "";
    const treffer = { title, genre: cleaned.genre || "", url: href, image };
    results.push(treffer);
    if (!echterTitel) ausAdresse.set(href, treffer);
  }
  appendRawContentLinks(results, seen, html, baseUrl, tokens, provider, bilder);
  return results;
}

/** Der Name aus dem Bild eines Verweises - alt oder title des ersten img. */
function bildTitel(inhalt) {
  const bild = String(inhalt || "").match(/<img\b[^>]*>/i);
  if (!bild) return "";
  return cleanAnchorText(readHtmlAttribute(bild[0], "alt") || readHtmlAttribute(bild[0], "title"));
}

function normalizeSearchResultTitle(title, provider, query) {
  const raw = cleanAnchorText(title);
  if (!raw) return { title: "", genre: "" };
  if (!isFilmoProvider(provider)) return { title: raw, genre: "" };

  const genres = [
    "action",
    "abenteuer",
    "animation",
    "anime",
    "biografie",
    "comedy",
    "crime",
    "dokumentation",
    "drama",
    "familie",
    "fantasy",
    "geschichte",
    "horror",
    "komödie",
    "komoedie",
    "krimi",
    "musik",
    "mystery",
    "romantik",
    "science fiction",
    "sci-fi",
    "thriller",
    "western"
  ];
  const pattern = new RegExp(`^(${genres.map(escapeRegExp).join("|")})\\s+(.{2,})$`, "i");
  const match = raw.match(pattern);
  if (!match) return { title: raw, genre: "" };

  const candidateTitle = match[2].replace(/^[\\s:|–-]+/, "").trim();
  if (!candidateTitle || isNoiseTitle(candidateTitle)) return { title: raw, genre: "" };
  const queryText = normalizeSearchText(query);
  const candidateText = normalizeSearchText(candidateTitle);
  const rawText = normalizeSearchText(raw);
  const shouldSplit = !queryText
    || candidateText.includes(queryText)
    || queryText.split(" ").some((token) => token.length > 2 && candidateText.includes(token))
    || rawText !== candidateText;
  return shouldSplit ? { title: candidateTitle, genre: titleCaseGenre(match[1]) } : { title: raw, genre: "" };
}

function titleCaseGenre(value) {
  return String(value || "")
    .replace(/komoedie/i, "Komödie")
    .split(/\s+/)
    .map((part) => part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : "")
    .join(" ");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function appendRawContentLinks(results, seen, html, baseUrl, tokens, provider, bilder = new Map()) {
  const urlPattern = /(?:href|data-href|data-url)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = urlPattern.exec(html)) && results.length < 16) {
    const href = absoluteHttpUrl(match[1], baseUrl);
    if (!href || seen.has(href) || isNoiseUrl(href) || !isProviderResultUrl(href, baseUrl, provider)) continue;
    const title = titleFromPath(href);
    if (!title || isNoiseTitle(title) || !matchesQuery(title, href, tokens)) continue;
    seen.add(href);
    results.push({ title, url: href, image: bilder.get(href) || "" });
  }
}

function searchQueryVariants(query) {
  const original = String(query || "").trim().replace(/\s+/g, " ");
  if (!original) return [];

  const variants = new Set();
  const add = (value) => {
    const normalized = String(value || "").trim().replace(/\s+/g, " ");
    if (normalized) variants.add(normalized);
  };

  // "Titel (2026)" - so stehen Vorschlaege da. Der Anbieter kennt das Jahr
  // im Suchfeld nicht; zuerst ohne fragen.
  const ohneJahr = original.replace(/\s*[([]\s*(?:19|20)\d\d\s*[)\]]\s*$/, "").trim();
  if (ohneJahr && ohneJahr !== original) add(ohneJahr);
  add(original);
  const ascii = stripSearchAccents(ohneJahr || original).toLowerCase();
  add(ascii);
  // Die Adressen der Anbieter schreiben Umlaute ohne e: S.to fuehrt "Avatar -
  // Die sieben Häfen" als /serie/avatar-die-sieben-hafen. Ohne diese
  // Schreibweise fand die Suche den Titel nur, wenn die Seite selbst "ä" kannte.
  const ohneUmlautE = String(ohneJahr || original).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase();
  add(ohneUmlautE);
  add(ohneUmlautE.replace(/[-_:]+/g, " "));
  add(ascii.replace(/[._:]+/g, " "));
  add(ascii.replace(/[-_]+/g, " "));
  add(ascii.replace(/\s+/g, "-"));
  add(ascii.replace(/\s+/g, ""));
  add(ascii.replace(/-/g, ""));
  add(ascii.replace(/-/g, " "));
  add(ascii.replace(/\band\b/g, "und"));
  add(ascii.replace(/\bund\b/g, "and"));
  addSimilarTitleVariants(ascii, add);
  addKnownTitleVariants(ascii, add);

  return Array.from(variants).slice(0, 24);
}

function stripSearchAccents(value) {
  return String(value || "")
    .replace(/Ä/g, "Ae")
    .replace(/Ö/g, "Oe")
    .replace(/Ü/g, "Ue")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function addKnownTitleVariants(query, add) {
  const compact = query.replace(/[^a-z0-9]+/g, "");
  const phrases = [
    ["spider", "man"],
    ["bat", "man"],
    ["super", "man"],
    ["iron", "man"],
    ["ant", "man"],
    ["aqua", "man"],
    ["wonder", "woman"],
    ["dragon", "ball"],
    ["one", "piece"],
    ["one", "punch", "man"],
    ["black", "clover"],
    ["black", "torch"],
    ["chainsaw", "man"],
    ["demon", "slayer"],
    ["jujutsu", "kaisen"],
    ["attack", "on", "titan"],
    ["my", "hero", "academia"],
    ["sword", "art", "online"],
    ["solo", "leveling"],
    ["fairy", "tail"],
    ["death", "note"],
    ["blue", "lock"],
    ["game", "of", "thrones"],
    ["prison", "break"],
    ["star", "wars"],
    ["star", "trek"]
  ];

  for (const parts of phrases) {
    const joined = parts.join("");
    if (compact === joined || compact.includes(joined)) {
      add(parts.join(" "));
      add(parts.join("-"));
      add(joined);
    }
  }
}

function addSimilarTitleVariants(query, add) {
  const tokens = normalizeSearchText(query).split(" ").filter(Boolean);
  if (tokens.length < 2) return;

  const articleWords = new Set(["the", "a", "an", "der", "die", "das", "den", "dem", "ein", "eine"]);
  const variants = new Set();
  const pushTokens = (items) => {
    const cleaned = items.filter(Boolean);
    if (cleaned.length >= 2) variants.add(cleaned.join(" "));
  };

  const singular = tokens.map((token) => singularSearchToken(token));
  pushTokens(singular);
  pushTokens(tokens.filter((token) => !articleWords.has(token)));
  pushTokens(singular.filter((token) => !articleWords.has(token)));

  for (const items of [tokens, singular]) {
    const ofIndex = items.indexOf("of");
    if (ofIndex >= 0 && items[ofIndex + 1] !== "the") {
      pushTokens([...items.slice(0, ofIndex + 1), "the", ...items.slice(ofIndex + 1)]);
    }
  }

  for (const value of variants) {
    add(value);
    add(value.replace(/\s+/g, "-"));
    add(value.replace(/\s+/g, ""));
  }
}

function singularSearchToken(token) {
  if (/ies$/i.test(token) && token.length > 4) return token.replace(/ies$/i, "y");
  if (/ves$/i.test(token) && token.length > 4) return token.replace(/ves$/i, "f");
  if (/s$/i.test(token) && token.length > 3 && !/(ss|us|is)$/i.test(token)) return token.slice(0, -1);
  return token;
}

function queryTokens(query) {
  return stripSearchAccents(query)
    .toLowerCase()
    .match(/[a-z0-9]+/gi)?.filter((token) => token.length > 1) || [];
}

function matchesQuery(title, href, tokens) {
  if (!tokens.length) return true;
  // "ae" und "a" gelten gleich: die Anfrage wird zu "haefen", die Adresse
  // des Anbieters heisst "hafen". Beide Seiten werden gleich gefaltet.
  tokens = tokens.map(umlautFalten);
  // Ein Jahr ("Avatar - Die sieben Häfen (2026)") steht selten in Adresse
  // oder Titel des Anbieters. Es zaehlt nur, wenn sonst nichts uebrig bleibt.
  const ohneJahr = tokens.filter((token) => !/^(?:19|20)\d\d$/.test(token));
  if (ohneJahr.length) tokens = ohneJahr;
  const pathText = umlautFalten(searchablePathText(href));
  if (tokens.every((token) => pathText.includes(token))) return true;
  const compactPath = pathText.replace(/\s+/g, "");
  const compactQuery = tokens.join("");
  if (compactQuery && compactPath.includes(compactQuery)) return true;

  const titleText = umlautFalten(normalizeSearchText(title));
  const queryPhrase = tokens.join(" ");
  return (titleText === queryPhrase || titleText.replace(/\s+/g, "").includes(compactQuery)) && contentPathLooksPlayable(href);
}

function umlautFalten(text) {
  return String(text || "").replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u").replace(/ss/g, "s");
}

function decodeURIComponentSafe(value) {
  try {
    return decodeURIComponent(String(value || ""));
  } catch {
    return String(value || "");
  }
}

function searchablePathText(href) {
  try {
    const url = new URL(href);
    return normalizeSearchText(decodeURIComponentSafe(url.pathname));
  } catch {
    return "";
  }
}

function normalizeSearchText(value) {
  return stripSearchAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function contentPathLooksPlayable(href) {
  try {
    const pathName = String(href || "").startsWith("/") ? String(href || "") : new URL(href).pathname;
    return /(\/stream\/|\/serie\/|\/series\/|\/anime\/|\/film\/|\/filme\/|\/movie\/|\/movies\/|\/watch\/|\/title\/)/i.test(pathName);
  } catch {
    return false;
  }
}

function isProviderResultUrl(href, baseUrl, provider) {
  try {
    const target = new URL(href);
    const base = new URL(baseUrl);
    if (!isAllowedResultHost(target.hostname, base.hostname, provider)) return false;
    const targetPath = target.pathname.replace(/\/+$/, "") || "/";
    const basePath = base.pathname.replace(/\/+$/, "") || "/";
    if (target.href === base.href || targetPath === basePath) return false;
    if (/(^|\/)(search|suche|login|register|logout|settings|profile|account|language|languages?)(\/|$)/i.test(targetPath)) return false;
    return isKnownContentPath(targetPath, target.hostname, provider);
  } catch {
    return false;
  }
}

function isKnownContentPath(pathName, hostname, provider) {
  const host = String(hostname || "").toLowerCase();
  const name = String(provider?.name || "").toLowerCase();
  if (host.includes("aniworld") || name.includes("aniworld")) {
    // Neue Form /anime/<titel> (seit November 2026) und alte /anime/stream/<titel>.
    return /^\/anime\/(?:stream\/)?[^/]+\/?$/i.test(pathName) && !/^\/anime\/stream\/?$/i.test(pathName);
  }
  if (host === "s.to" || host.endsWith(".s.to") || name === "s.to" || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    return /^\/serie\/(?:stream\/)?[^/]+\/?$/i.test(pathName);
  }
  if (host.includes("filmo") || name.includes("filmo")) {
    return /^\/(film|filme|movie|movies|stream)\/[^/]+\/?$/i.test(pathName)
      || /^\/[^/]*[a-z][^/]*-[^/]+\/?$/i.test(pathName);
  }
  return contentPathLooksPlayable(pathName);
}

function readHtmlAttribute(attrs, name) {
  const match = String(attrs || "").match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match ? match[1] : "";
}

function usableResultTitle(title) {
  const value = String(title || "").trim();
  if (!value || value.length > 90 || isNoiseTitle(value)) return "";
  return value;
}

function isNoiseUrl(url) {
  return /\/(login|register|logout|impressum|privacy|datenschutz|agb|terms)(\/|$)/i.test(url)
    || /\/(forum|forums|thread|threads|community|support|blog|news|empfehlungen|recommendations?|kommentar|comments?)(\/|$)/i.test(url)
    || /[?&](replytocom|share|utm_)/i.test(url);
}

// Dieselbe Regel wie in discover.js: eine Auszeichnung mitten im Wort darf
// kein Leerzeichen hinterlassen. Die Suche der Anbieter markiert die
// Fundstelle im Titel, und daran ist der Name zerbrochen.
const INLINE_TAGS = /<\/?(?:em|strong|b|i|u|mark|span|small|wbr|font|abbr|cite|q|sub|sup)(?:\s[^>]*)?>/gi;

function cleanAnchorText(value) {
  return decodeHtmlEntities(
    String(value || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(INLINE_TAGS, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function decodeHtmlEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function isNoiseTitle(title) {
  return /^(home|start|login|registrieren|register|impressum|datenschutz|mehr|weiter|zurueck|zurück)$/i.test(title)
    || /\b(jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|dez)\b/i.test(title)
    || /\b(20\d{2}|19\d{2})\b.*\b(\d{1,2}:\d{2}|folge|staffel|update|uncut|deutsch|german|verfuegbar|verfügbar|freundliche|gruesse|grüße|wann kommt)\b/i.test(title)
    || /\b(folge|staffel)\b.*\b(vertauscht|falsch|nicht verfuegbar|nicht verfügbar|update|uncut|deutsch|wann kommt)\b/i.test(title);
}

function loadProviders() {
  try {
    const raw = nutzerdatenLesen(PROVIDER_FILE, "providers", null);
    if (raw === null) return providerModel.defaultProviders();
    const loaded = providerModel.normalizeProviders(raw);
    if (loaded.length || (Array.isArray(raw) && raw.length === 0)) return loaded;
  } catch {
    // Fall through to defaults.
  }
  return providerModel.defaultProviders();
}

function saveProviders() {
  ensureDataDir();
  nutzerdatenSchreiben(PROVIDER_FILE, JSON.stringify(providers, null, 2));
}

// YouTube einmalig nachtragen.
//
// Eine frisch angelegte Anbieterliste bringt YouTube mit. Wer ELFIX schon
// laenger benutzt, hat seine Liste aber von einer Fassung geerbt, die es noch
// nicht kannte - und damit auch nichts von dem, was inzwischen daran haengt:
// die eigene Reihe auf der Startseite, der Reiter in der Mediathek, die
// YouTube-Watchparty. All das setzt den Anbieter voraus.
//
// Einmalig heisst hier wirklich einmalig, und darauf kommt es an. Der Merker
// wird gesetzt, bevor ueberhaupt geprueft wird, ob etwas zu tun ist. Wer
// YouTube danach aus seiner Liste wirft, hat es damit geworfen - ein Nachtrag,
// der bei jedem Start wieder anruecke, waere keine Ergaenzung, sondern eine
// Weigerung, die Entscheidung des Benutzers anzunehmen.
//
// Erkannt wird ein vorhandener Eintrag an seiner Adresse, nicht am Namen: wer
// ihn "YT" oder "Youtube (DE)" genannt hat, soll keinen zweiten bekommen.
function youtubeAnbieterNachtragen() {
  if (settings.migrations?.youtubeProvider === true) return false;
  settings.migrations = { ...(settings.migrations || {}), youtubeProvider: true };
  saveSettings();

  // Eine bewusst geleerte Anbieterliste bleibt auch bei einem noch offenen
  // Migrationsschritt leer.
  if (!providers.length) return false;
  if (providers.some((eintrag) => youtube.istYoutubeUrl(eintrag.startUrl))) return false;
  const vorlage = providerModel.defaultProviders()
    .find((eintrag) => youtube.istYoutubeUrl(eintrag.startUrl));
  if (!vorlage) return false;

  // Ans Ende und sichtbar. Eine eigene Kennung, damit er sich nicht mit einem
  // Eintrag aus einer anderen Ablage beisst.
  providers.push({
    ...vorlage,
    id: crypto.randomUUID(),
    enabled: true,
    sortOrder: providers.length
  });
  saveProviders();
  console.log("[ELFIX] YouTube als Anbieter nachgetragen");
  return true;
}

function loadFavorites() {
  youtubeGeradegezogen = 0;
  try {
    const gelesen = nutzerdatenLesen(FAVORITES_FILE, "favorites", []);
    if (!Array.isArray(gelesen)) return [];
    // Alte Filmadressen enden im 404 - siehe filmEintragUmziehen.
    filmeUmgezogen = 0;
    const raw = gelesen.map(filmEintragUmziehen);
    const geladen = raw.map((favorite) => normalizeLoadedFavorite({
      id: String(favorite.id || crypto.randomUUID()),
      providerId: String(favorite.providerId || ""),
      providerName: String(favorite.providerName || ""),
      title: cleanTitle(favorite.title || favorite.url || "Favorit"),
      url: String(favorite.url || ""),
      normalizedUrl: normalizeFavoriteUrl(favorite.normalizedUrl || favorite.url || ""),
      favicon: String(favorite.favicon || ""),
      thumbnail: String(favorite.thumbnail || ""),
      logo: String(favorite.logo || ""),
      favorite: favorite.favorite !== false,
      watched: Boolean(favorite.watched),
      completed: normalizeStoredCompletion(favorite),
      episodeCompleted: normalizeStoredEpisodeCompletion(favorite),
      continuePending: Boolean(favorite.continuePending),
      completedEpisodes: normalizeCompletedEpisodes(favorite.completedEpisodes),
      hideFromContinueWatching: Boolean(favorite.hideFromContinueWatching),
      // Wiederansehen. Der Merker gilt nur zusammen mit `completed` - ohne
      // Abschluss ist der Titel schlicht offen, und ein stehengebliebenes
      // `rewatching` waere dann die Behauptung eines zweiten Durchlaufs, den es
      // nie gab. Die Zahl der Durchlaeufe ueberlebt das: sie ist Geschichte.
      rewatching: Boolean(favorite.rewatching) && normalizeStoredCompletion(favorite),
      rewatchCount: sanitizePositiveNumber(favorite.rewatchCount),
      rewatchedAt: String(favorite.rewatchedAt || ""),
      progress: sanitizeProgress(favorite.progress),
      duration: sanitizePositiveNumber(favorite.duration),
      position: sanitizePositiveNumber(favorite.position),
      currentTime: sanitizePositiveNumber(favorite.currentTime || favorite.position),
      type: String(favorite.type || inferMediaType(favorite.url || "")),
      season: sanitizePositiveNumber(favorite.season),
      episode: sanitizePositiveNumber(favorite.episode),
      finalSeason: sanitizePositiveNumber(favorite.finalSeason),
      finalEpisode: sanitizePositiveNumber(favorite.finalEpisode),
      lastWatchedAt: String(favorite.lastWatchedAt || ""),
      completedAt: String(favorite.completedAt || ""),
      // Selbst gelegte Stelle in der Mediathek. Ohne diese Zeile faellt sie
      // beim Laden weg, weil hier nur bekannte Felder uebernommen werden.
      libraryOrder: Number.isFinite(Number(favorite.libraryOrder)) && Number(favorite.libraryOrder) >= 0
        ? Number(favorite.libraryOrder)
        : null,
      // Zu welcher Watchparty dieser Eintrag gehoert. Leer heisst: der eigene.
      watchpartyRoom: String(favorite.watchpartyRoom || ""),
      // Und ob die Runde mit ihm durch ist: der Film zu Ende, oder von der
      // Serie kommt gerade nichts nach. Der Merker muss den Neustart
      // ueberleben - sonst stuende ein archivierter Titel nach jedem Start
      // wieder in "Gemeinsam weiterschauen", bis der naechste Raumzustand ihn
      // wieder hinausnimmt. Ohne Raum gibt es ihn nicht.
      watchpartyArchived: Boolean(favorite.watchpartyRoom) && Boolean(favorite.watchpartyArchived),
      // Selbst gewaehltes Bild - hat Vorrang vor dem der Anbieterseite.
      customThumbnail: String(favorite.customThumbnail || ""),
      // Wie dieses Bild im Banner sitzt. null heisst "wie immer": vollflaechig
      // und mittig. Ohne diese Zeile faellt die Formatierung beim Neustart weg,
      // weil hier nur bekannte Felder uebernommen werden.
      customThumbnailCrop: bildausschnitt.normalisierenOderNull(favorite.customThumbnailCrop),
      // Von Hand abgehakt: bleibt auch beim Wiederansehen in der Mediathek.
      completedManually: Boolean(favorite.completedManually),
      // Hinweis auf Nachschub zu einer Serie, die schon abgeschlossen war.
      newEpisodeAt: String(favorite.newEpisodeAt || ""),
      newEpisodeLabel: String(favorite.newEpisodeLabel || ""),
      // Wann zuletzt nachgesehen wurde, ob es Nachschub gibt. Ohne diese Zeile
      // fiel der Stempel beim Laden weg - hier werden nur bekannte Felder
      // uebernommen -, und damit war die faire Reihum-Sortierung in
      // nachschub.kandidaten nach jedem Neustart wieder auf null: geprueft
      // wurden dieselben sechs Titel, der Rest nie.
      newEpisodeCheckedAt: String(favorite.newEpisodeCheckedAt || ""),
      activity: normalizeActivity(favorite.activity),
      createdAt: String(favorite.createdAt || new Date().toISOString()),
      openedAt: String(favorite.openedAt || ""),
      updatedAt: String(favorite.updatedAt || "")
    })).filter((favorite) => providerModel.isHttpUrl(favorite.url))
      // Shorts werden seit dem YouTube-Umbau gar nicht mehr gemerkt. Was aus
      // der Zeit davor noch herumliegt, kommt hier weg - sonst blieben die
      // Eintraege ewig in der Ablage stehen, ohne dass man sie je zu sehen
      // bekaeme.
      .filter((favorite) => !youtube.istShortsUrl(favorite.url));
    // Aeltere Staende koennen den Widerspruch schon enthalten: die Titel waren
    // von Hand abgehakt, standen aber nicht mehr in der Mediathek. Sie kommen
    // beim Laden zurueck.
    const gerichtet = widersprucheGeraderichten(geladen);
    if (gerichtet) console.log(`[ELFIX] ${gerichtet} Titel in die Mediathek zurueckgeholt`);
    // Doppelte Eintraege desselben Werks zusammenfuehren. Laeuft bei jedem
    // Laden und tut nur dann etwas, wenn wirklich zwei Eintraege denselben
    // Titel meinen - dann aber fuehrt es zusammen und loescht nicht: Verlauf,
    // abgeschlossene Folgen, eigenes Bild, gelegte Stelle und Serienlaenge
    // gehen mit. Warum es sie ueberhaupt gibt, steht im Kopf von watchlist.js.
    const verschmolzen = watchlist.doppelteZusammenfuehren(geladen);
    nachschub.veralteteStaffelhinweiseEntfernen(geladen);
    if (verschmolzen.zusammengefuehrt) {
      console.log(`[ELFIX] ${verschmolzen.zusammengefuehrt} doppelte Eintraege zusammengefuehrt: `
        + verschmolzen.berichte.map((bericht) => bericht.titel || bericht.schluessel).join(", "));
    }
    // Steht bewusst hinter dem Ausgleich: mediathektest prueft, dass
    // widersprucheGeraderichten() beim Laden laeuft, und misst dafuer den
    // Abstand zum Anfang der Funktion. Alles, was nicht davor stehen muss,
    // gehoert dahinter.
    const shortsWeg = raw.length - geladen.length - raw.filter((f) => !providerModel.isHttpUrl(String(f.url || ""))).length;
    if (youtubeGeradegezogen || shortsWeg > 0) {
      console.log(`[ELFIX YOUTUBE] ${youtubeGeradegezogen} wieder offen, ${Math.max(0, shortsWeg)} Short(s) entfernt`);
    }
    if (filmeUmgezogen) console.log(`[ELFIX] ${filmeUmgezogen} Film(e) auf die neue Adresse (staffel-0) umgestellt`);
    return geladen;
  } catch {
    return [];
  }
}

// Wie viele Eintraege beim letzten Laden eine neue Filmadresse bekamen. Wie
// youtubeGeradegezogen: ist es mehr als null, wird einmal gespeichert.
let filmeUmgezogen = 0;

// Filme in alter Form (/filme/film-N) bekommen beim Laden ihre neue Adresse
// staffel-0/episode-N - die alte endet seit dem Plattformumzug im 404. Die
// Kennung des Eintrags bleibt dieselbe: fortschritt.mediaSlugFromUrl liest
// beide Formen als <reihe>:filme:film-N, getrennt vom Serieneintrag.
function filmEintragUmziehen(favorite) {
  const neu = folgenadresse.filmUmzug(String(favorite?.url || ""));
  if (!neu) return favorite;
  filmeUmgezogen += 1;
  return { ...favorite, url: neu, normalizedUrl: normalizeFavoriteUrl(neu) };
}

// Bis 1.15.0 klebte ein eigenes Bild an genau der Kachel, auf der es gesetzt
// wurde. Wer es damals gewaehlt hat, soll es nicht noch einmal tun muessen:
// beim Laden wandert es einmal an alle Eintraege desselben Titels. Wer irgendwo
// schon ein eigenes Bild hat, behaelt es - ueberschrieben wird nichts.
function verteileEigeneBilder(liste) {
  let nachgezogen = 0;
  for (const eintrag of liste) {
    if (eintrag.customThumbnail) continue;
    const vorbild = liste.find((item) => item.customThumbnail && istGleicherTitel(item, eintrag));
    if (!vorbild) continue;
    eintrag.customThumbnail = vorbild.customThumbnail;
    // Der Ausschnitt gehoert zu dem Bild, das gerade uebernommen wird - er
    // darf nicht bei dem alten stehenbleiben.
    eintrag.customThumbnailCrop = bildausschnitt.normalisierenOderNull(vorbild.customThumbnailCrop);
    nachgezogen += 1;
  }
  if (nachgezogen) console.log(`[ELFIX] eigenes Bild auf ${nachgezogen} weitere Eintraege uebernommen`);
  return nachgezogen > 0;
}

function normalizeStoredCompletion(favorite) {
  if (!favorite?.completed && !isCompletedProgress(favorite?.progress)) return false;
  // Von Hand abgehakt ist abgehakt - auch wenn die Adresse auf die Uebersicht
  // zeigt statt auf die letzte Folge. Ohne diese Zeile fiel der Haken hier bei
  // jedem Laden weg und widersprucheGeraderichten holte dieselben acht Titel
  // jedes Mal "in die Mediathek zurueck".
  if (favorite?.completedManually) return true;
  const type = String(favorite?.type || inferMediaType(favorite?.url || ""));
  if (type === "film") return true;
  if (type !== "serie") return !episodeIdentity(favorite?.url || "");
  // Bei einer Serie wird der Abschluss aus der Adresse hergeleitet: nur wer auf
  // der letzten Folge steht, ist durch. Waehrend eines Wiederansehens steht der
  // Eintrag aber mitten in der Serie und hat sie trotzdem ganz gesehen - die
  // Adresse taugt dann nicht als Beleg. Ohne diese Zeile verlor ein laufender
  // Durchlauf beim naechsten Start die Mediathek, und zwar lautlos.
  if (favorite?.rewatching) return true;
  return isWholeMediaCompleted({
    type,
    finalSeason: favorite?.finalSeason,
    finalEpisode: favorite?.finalEpisode
  }, favorite?.url || "", true);
}

function normalizeStoredEpisodeCompletion(favorite) {
  if (normalizeStoredCompletion(favorite)) return false;
  const type = String(favorite?.type || inferMediaType(favorite?.url || ""));
  return type === "serie" && Boolean(favorite?.episodeCompleted || isCompletedProgress(favorite?.progress));
}

// Wie viele Eintraege beim letzten Laden geradegezogen wurden. Ohne diese Zahl
// bliebe die Reparatur nur im Speicher: geschrieben wird die Ablage erst, wenn
// sich sonst etwas aendert, und bis dahin saehe die Datei weiter falsch aus.
let youtubeGeradegezogen = 0;

// Wie viele Titel beim Laden vom Seitennamen befreit wurden. Mehr als null
// heisst: einmal speichern, wie bei youtubeGeradegezogen.
let titelGeradegezogen = 0;

// Eintraege aus der Zeit vor serienTitel tragen noch den ganzen Seitentitel:
// "Reacher Staffel 1 | SerienStream (S.to)", "Episode 13 Staffel 2 von Solo
// Leveling | AniWorld.to - Animes gratis legal online ansehen" (2.12.2026).
// Neu gelesen wird der Titel nur, wenn die Anbieterseite offen ist - im
// Direktbetrieb also nie. Deshalb hier, mit derselben Bereinigung, und nur
// fuer Adressen von AniWorld und S.to, deren Titel sicher eine Serie meinen.
function seitentitelAufraeumen(favorite) {
  const titel = String(favorite?.title || "");
  if (!/\|/.test(titel) && !/(?:staffel|episode|folge)\s*\d/i.test(titel)) return;
  if (!folgenadresse.lesen(String(favorite.url || ""))) return;
  const sauber = fortschritt.cleanBaseMediaTitle(titel, favorite.url);
  if (!sauber || sauber === titel) return;
  favorite.title = sauber;
  titelGeradegezogen += 1;
}

function normalizeLoadedFavorite(favorite) {
  // YouTube-Karten bekommen ihr Bild aus der Videokennung. Das ist reine
  // Rechnerei, kostet also nichts, und es raeumt gleich die Karten auf, die
  // noch ein zusammengesuchtes Bild aus der Empfehlungsspalte tragen - sonst
  // haetten die es behalten, denn beim Fortschritt wird das Bild eines
  // bestehenden Eintrags nicht mehr angefasst.
  if (youtube.istYoutubeUrl(favorite?.url || "")) {
    if (!youtube.istVorschaubildUrl(favorite?.thumbnail)) {
      const kandidaten = youtube.vorschaubildKandidaten(favorite.url);
      if (kandidaten.length) favorite.thumbnail = kandidaten[kandidaten.length - 1];
    }
    // Der Merker "abgeschlossen" war bei YouTube klebrig: einmal gesetzt, galt
    // das Video fuer immer als durch. Eintraege aus dieser Zeit tragen ihn bei
    // achtundzwanzig Prozent und waren damit aus "Weiterschauen" verschwunden,
    // obwohl sie offen sind. Beim Laden wird das am gespeicherten Stand
    // geradegezogen - von Hand Abgehaktes bleibt abgehakt.
    if (favorite.completed && !favorite.completedManually
      && sanitizeProgress(favorite.progress) < COMPLETED_PROGRESS_PERCENT) {
      favorite.completed = false;
      // Der Bedingung nach ist es hier ohnehin schon false. Es steht trotzdem
      // da: "abgehakt, aber nicht abgeschlossen" ist der Widerspruch, ueber
      // den Titel frueher unrettbar aus der Mediathek verschwanden, und
      // mediathektest besteht zu Recht darauf, dass jede Stelle, die
      // `completed` loescht, den Merker mitloescht.
      favorite.completedManually = false;
      favorite.completedAt = "";
      favorite.hideFromContinueWatching = false;
      youtubeGeradegezogen += 1;
    }
    return favorite;
  }
  seitentitelAufraeumen(favorite);
  if (isStoFavoriteRecord(favorite)) {
    const thumbnail = absoluteHttpUrl(favorite.thumbnail, favorite.url);
    const passend = isStoChannelArtworkUrl(thumbnail) && stoArtworkMatchesFavorite(thumbnail, favorite.url);
    favorite.thumbnail = passend ? thumbnail : "";
    return favorite;
  }
  if (isAniWorldFavoriteRecord(favorite)) {
    const thumbnail = absoluteHttpUrl(favorite.thumbnail, favorite.url);
    favorite.thumbnail = isAniWorldArtworkUrl(thumbnail) ? thumbnail : "";
    return favorite;
  }
  return favorite;
}

// "Von Hand abgehakt" und "nicht abgeschlossen" schliessen einander aus. Trat
// das trotzdem auf, war der Titel aus der Mediathek verschwunden und liess sich
// von dort nicht mehr zurueckholen. Beim Laden und vor jedem Schreiben wird das
// gerade gezogen - einmal an einer Stelle, statt an jeder der acht, die diese
// Felder anfassen.
function widersprucheGeraderichten(liste = favorites) {
  let geaendert = 0;
  for (const favorite of liste) {
    if (!favorite?.completedManually || favorite.completed) continue;
    favorite.completed = true;
    if (!favorite.completedAt) favorite.completedAt = new Date().toISOString();
    favorite.hideFromContinueWatching = true;
    geaendert += 1;
  }
  return geaendert;
}

function saveFavorites() {
  spoilerAbschluesseMelden();
  spielerSpoilerAktualisieren();
  ensureDataDir();
  widersprucheGeraderichten();
  if (!nutzerdatenSchreiben(FAVORITES_FILE, JSON.stringify(favorites, null, 2))) return;
  // Der eine Punkt, an dem sich am Bestand wirklich etwas geaendert hat. Ihn
  // zu nehmen statt der zwei Dutzend Stellen, die Staende anfassen, ist der
  // Grund, warum der Abgleich nichts verpassen kann - auch nicht das Abhaken
  // von Hand oder das Umsortieren der Mediathek.
  geraeteAbgleichSpaeter();
}

function moveFavoriteToFront(favorite) {
  if (!favorite?.id) return false;
  const index = favorites.findIndex((item) => item.id === favorite.id);
  if (index <= 0) {
    favorite.openedAt = new Date().toISOString();
    if (index === 0) saveFavorites();
    return index === 0;
  }
  favorite.openedAt = new Date().toISOString();
  favorites.splice(index, 1);
  favorites.unshift(favorite);
  saveFavorites();
  sendActiveState();
  return true;
}

async function repairFavoriteThumbnailIfNeeded(favorite, provider, force = false) {
  if (!favorite || !isProviderWithSpecificArtwork(favorite, provider)) return false;
  if (!force && !favoriteNeedsThumbnailRepair(favorite, provider)) return false;

  const pageUrl = favoriteArtworkPageUrl(favorite, provider);
  const artwork = await fetchProviderArtwork(pageUrl, favorite, provider).catch(() => "");
  if (!artwork || artwork === favorite.thumbnail) return false;

  favorite.thumbnail = artwork;
  saveFavorites();
  sendActiveState();
  return true;
}

function favoriteNeedsThumbnailRepair(favorite, provider) {
  if (isFilmoFavoriteRecord(favorite)) return !favorite.thumbnail;
  if (isStoFavoriteRecord(favorite, provider)) {
    const thumbnail = absoluteHttpUrl(favorite.thumbnail, favorite.url || provider?.startUrl || "");
    return !thumbnail || thumbnail !== favorite.thumbnail || !isStoChannelArtworkUrl(thumbnail);
  }
  if (isAniWorldFavoriteRecord(favorite, provider)) {
    const thumbnail = absoluteHttpUrl(favorite.thumbnail, favorite.url || provider?.startUrl || "");
    return !thumbnail || thumbnail !== favorite.thumbnail || !isAniWorldArtworkUrl(thumbnail);
  }
  return false;
}

function isProviderWithSpecificArtwork(favorite, provider) {
  return isStoFavoriteRecord(favorite, provider) || isAniWorldFavoriteRecord(favorite, provider)
    || isFilmoFavoriteRecord(favorite);
}

// Filmo: Filme unter /movies/<slug>. Im Direktbetrieb wird die Seite nie
// geoeffnet - ohne diesen Weg bekam ein Filmo-Film weder Bild noch richtigen
// Titel ("Der Gestiefelte Kater Der Letzte Wunsch" ohne Poster, 7.12.2026).
function isFilmoFavoriteRecord(favorite) {
  try {
    const url = new URL(String(favorite?.url || ""));
    return /(?:^|\.)filmo\.[a-z]+$/i.test(url.hostname) && /^\/movies\/[^/]+/.test(url.pathname);
  } catch {
    return false;
  }
}

async function fetchFilmoArtwork(pageUrl, favorite) {
  const seite = await fetchProviderHtml(pageUrl).catch(() => null);
  if (!seite?.html) return "";
  // Der richtige Titel aus der Ueberschrift - aber nur anstelle eines Titels,
  // der aus der Adresse gebaut wurde (gleiche Buchstaben, andere Schreibung).
  const ueberschrift = /<h1[^>]*>\s*([^<]{2,160})/i.exec(seite.html)?.[1]?.replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").trim();
  const nurBuchstaben = (wert) => String(wert || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (ueberschrift && ueberschrift !== favorite.title && nurBuchstaben(ueberschrift) === nurBuchstaben(favorite.title)) {
    favorite.title = ueberschrift;
  }
  const poster = /https?:\/\/[^"' ]*\/img\/poster\/(?:desktop|poster-tile|poster-grid)\/([A-Za-z0-9_-]+)/i.exec(seite.html);
  return poster ? new URL(`/img/poster/desktop/${poster[1]}?format=jpg`, pageUrl).href : "";
}

function favoriteArtworkPageUrl(favorite, provider) {
  if (isStoFavoriteRecord(favorite, provider)) return stoSeriesPageUrlFromFavoriteUrl(favorite.url) || favorite.url;
  if (isAniWorldFavoriteRecord(favorite, provider)) return aniWorldSeriesPageUrlFromFavoriteUrl(favorite.url) || favorite.url;
  return favorite.url;
}

async function fetchProviderArtwork(pageUrl, favorite, provider) {
  if (isStoFavoriteRecord(favorite, provider)) return fetchStoArtwork(pageUrl, favorite);
  if (isAniWorldFavoriteRecord(favorite, provider)) return fetchAniWorldArtwork(pageUrl, favorite);
  if (isFilmoFavoriteRecord(favorite)) return fetchFilmoArtwork(pageUrl, favorite);
  const thumbnail = absoluteHttpUrl(favorite.thumbnail, favorite.url || provider?.startUrl || "");
  return thumbnail;
}

async function fetchStoArtwork(pageUrl, favorite) {
  if (!providerModel.isHttpUrl(pageUrl)) return "";
  const response = await fetch(pageUrl, {
    headers: {
      "accept": "text/html,application/xhtml+xml",
      "user-agent": "Mozilla/5.0 ELFIX/0.2"
    },
    redirect: "follow"
  });
  if (!response.ok) return "";
  const html = await response.text();
  return extractStoArtworkFromHtml(html, pageUrl, favorite);
}

async function fetchAniWorldArtwork(pageUrl, favorite) {
  if (!providerModel.isHttpUrl(pageUrl)) return "";
  const response = await fetch(pageUrl, {
    headers: {
      "accept": "text/html,application/xhtml+xml",
      "user-agent": "Mozilla/5.0 ELFIX/0.2",
      "referer": "https://aniworld.to/"
    },
    redirect: "follow"
  });
  if (!response.ok) return "";
  const html = await response.text();
  return extractAniWorldArtworkFromHtml(html, pageUrl, favorite);
}

function extractAniWorldArtworkFromHtml(html, baseUrl, favorite) {
  const expectedTokens = expectedAniWorldArtworkTokens(favorite?.url, favorite?.title);
  const candidates = [];
  const seen = new Set();
  const addCandidate = (href, attrs, context, baseScore) => {
    const url = absoluteHttpUrl(href, baseUrl);
    if (!url || seen.has(url) || !isAniWorldArtworkUrl(url)) return;
    seen.add(url);
    const text = normalizeSearchText(`${decodeHtmlEntities(readHtmlAttribute(attrs, "alt"))} ${decodeHtmlEntities(readHtmlAttribute(attrs, "title"))} ${context} ${url}`);
    const overlap = expectedTokens.filter((token) => text.includes(token)).length;
    if (expectedTokens.length && overlap === 0 && !aniWorldUrlLooksLikeSlug(url, favorite?.url)) return;
    let score = baseScore + overlap * 520;
    if (/cover|poster|series?|serie|anime|stream|detail|description|info/i.test(attrs + " " + context)) score += 260;
    if (aniWorldUrlLooksLikeSlug(url, favorite?.url)) score += 900;
    candidates.push({ href: url, score });
  };

  const metaPattern = /<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*>/gi;
  let match;
  while ((match = metaPattern.exec(html))) {
    addCandidate(readHtmlAttribute(match[0], "content"), match[0], "meta image", 1200);
  }

  const imagePattern = /<img\b[^>]*(?:src|srcset|data-src|data-srcset|data-lazy-src|data-original)\s*=\s*["'][^"']+["'][^>]*>/gi;
  while ((match = imagePattern.exec(html))) {
    const attrs = match[0];
    const href = bestAniWorldImageFromAttributes(attrs, baseUrl);
    addCandidate(href, attrs, nearbyHtmlText(html, match.index, 900), 1600);
  }

  const bgPattern = /<[^>]+(?:data-bg|data-background|data-image|style)\s*=\s*["'][^"']+(?:url\(|\/)[^"']+["'][^>]*>/gi;
  while ((match = bgPattern.exec(html))) {
    const attrs = match[0];
    const href = readHtmlAttribute(attrs, "data-bg")
      || readHtmlAttribute(attrs, "data-background")
      || readHtmlAttribute(attrs, "data-image")
      || cssBackgroundUrl(readHtmlAttribute(attrs, "style"));
    addCandidate(href, attrs, nearbyHtmlText(html, match.index, 900), 1100);
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.href || "";
}

function bestAniWorldImageFromAttributes(attrs, baseUrl) {
  const srcset = readHtmlAttribute(attrs, "data-srcset") || readHtmlAttribute(attrs, "srcset");
  const fromSrcset = bestGenericSrcsetImage(srcset, baseUrl, isAniWorldArtworkUrl);
  if (fromSrcset) return fromSrcset;

  return absoluteHttpUrl(
    readHtmlAttribute(attrs, "data-src")
      || readHtmlAttribute(attrs, "data-lazy-src")
      || readHtmlAttribute(attrs, "data-original")
      || readHtmlAttribute(attrs, "data-image")
      || readHtmlAttribute(attrs, "src"),
    baseUrl
  );
}

function bestGenericSrcsetImage(srcset, baseUrl, predicate) {
  const candidates = String(srcset || "")
    .split(",")
    .map((entry) => {
      const parts = entry.trim().split(/\s+/);
      const href = absoluteHttpUrl(parts[0], baseUrl);
      const descriptor = parts[1] || "";
      const scale = descriptor.endsWith("x") ? Number.parseFloat(descriptor) || 1 : 1;
      const width = descriptor.endsWith("w") ? Number.parseFloat(descriptor) || 0 : 0;
      return { href, scale, width };
    })
    .filter((candidate) => candidate.href && (!predicate || predicate(candidate.href)))
    .sort((a, b) => (b.scale - a.scale) || (b.width - a.width));
  return candidates[0]?.href || "";
}

function cssBackgroundUrl(value) {
  const match = String(value || "").match(/url\(["']?([^"')]+)["']?\)/i);
  return match ? match[1] : "";
}

function nearbyHtmlText(html, index, radius) {
  const start = Math.max(0, index - radius);
  const end = Math.min(html.length, index + radius);
  return decodeHtmlEntities(html.slice(start, end).replace(/<[^>]+>/g, " "));
}

function expectedAniWorldArtworkTokens(url, title) {
  const slug = aniWorldMediaSlugFromUrl(url);
  const roh = [
    ...normalizeSearchText(slug).split(" "),
    ...normalizeSearchText(title).split(" ")
  ].filter((token) => token.length > 2 && !/^(anime|stream|staffel|folge|episode|kostenlos|gratis|online|ansehen|aniworld|animes)$/i.test(token));
  const ohneFuellwoerter = roh.filter((token) => !FUELLWOERTER.test(token));
  return Array.from(new Set(ohneFuellwoerter.length ? ohneFuellwoerter : roh));
}

function aniWorldUrlLooksLikeSlug(imageUrl, favoriteUrl) {
  const slug = aniWorldMediaSlugFromUrl(favoriteUrl);
  if (!slug) return false;
  return normalizeSearchText(imageUrl).replace(/\s+/g, "-").includes(slug);
}

function extractStoArtworkFromHtml(html, baseUrl, favorite) {
  const expectedTokens = expectedArtworkTokens(favorite?.url, favorite?.title);
  const imagePattern = /<img\b[^>]*(?:src|srcset|data-src|data-srcset)\s*=\s*["'][^"']*\/media\/images\/channel\/[^>]*>/gi;
  let match;
  let best = "";
  let bestScore = 0;
  while ((match = imagePattern.exec(html))) {
    const attrs = match[0];
    const href = bestStoImageFromAttributes(attrs, baseUrl);
    if (!href || !isStoChannelArtworkUrl(href)) continue;

    const text = normalizeSearchText(`${decodeHtmlEntities(readHtmlAttribute(attrs, "alt"))} ${decodeHtmlEntities(readHtmlAttribute(attrs, "title"))} ${href}`);
    const overlap = expectedTokens.filter((token) => text.includes(token)).length;
    if (expectedTokens.length && overlap === 0) continue;

    let score = 1000 + overlap * 500;
    if (/\/2x-desktop\//i.test(href)) score += 220;
    if (/class\s*=\s*["'][^"']*(?:img-fluid|w-100|cover|poster)/i.test(attrs)) score += 80;
    if (score > bestScore) {
      bestScore = score;
      best = href;
    }
  }
  return best;
}

function bestStoImageFromAttributes(attrs, baseUrl) {
  const srcset = readHtmlAttribute(attrs, "data-srcset") || readHtmlAttribute(attrs, "srcset");
  const fromSrcset = bestStoSrcsetImage(srcset, baseUrl);
  if (fromSrcset) return fromSrcset;

  const src = readHtmlAttribute(attrs, "data-src") || readHtmlAttribute(attrs, "src");
  const href = absoluteHttpUrl(src, baseUrl);
  return isStoChannelArtworkUrl(href) ? href : "";
}

function bestStoSrcsetImage(srcset, baseUrl) {
  const candidates = String(srcset || "")
    .split(",")
    .map((entry) => {
      const parts = entry.trim().split(/\s+/);
      const href = absoluteHttpUrl(parts[0], baseUrl);
      const descriptor = parts[1] || "";
      const scale = descriptor.endsWith("x") ? Number.parseFloat(descriptor) || 1 : 1;
      return { href, scale };
    })
    .filter((candidate) => isStoChannelArtworkUrl(candidate.href))
    .sort((a, b) => b.scale - a.scale);
  return candidates[0]?.href || "";
}

// Fuellwoerter taugen nicht zum Abgleich: "Avatar - Der Herr der Elemente" und
// "Die Avengers - Die maechtigsten Helden der Welt" teilen sich das Wort "der",
// und schon galt das Vorschlagsbild einer fremden Serie als passend.
const FUELLWOERTER = /^(?:der|die|das|dem|den|des|ein|eine|einen|einem|eines|und|oder|aber|mit|von|vom|zum|zur|fur|fuer|auf|aus|bei|ist|sind|wie|als|auch|nur|nicht|sich|ihre|sein|seine|dass|dann|the|and|for|with|from|that|this|you|are|was|were|his|her|its|has|had|have|not|but)$/i;
const ARTWORK_MUELLWORT = /^(?:serie|staffel|folge|episode|stream|kostenlos|ansehen|season)$/i;

// Ohne Fuellwoerter bleibt bei manchen Titeln nichts uebrig ("Die Welle") -
// dann ist die ungefilterte Liste immer noch besser als gar kein Abgleich.
function meaningfulTokens(values) {
  const roh = values.filter((token) => token.length > 2 && !ARTWORK_MUELLWORT.test(token));
  const ohneFuellwoerter = roh.filter((token) => !FUELLWOERTER.test(token));
  return Array.from(new Set(ohneFuellwoerter.length ? ohneFuellwoerter : roh));
}

function expectedArtworkTokens(url, title) {
  const slug = stoMediaSlugFromUrl(url);
  return meaningfulTokens([
    ...normalizeSearchText(slug).split(" "),
    ...normalizeSearchText(title).split(" ")
  ]);
}

// Das Bild einer anderen Serie verraet sich im Pfad: S.to legt es unter
// .../channel/desktop/<slug-der-serie>-<kennung> ab. Passt davon kein Wort zum
// Serien-Slug, stammt es aus einem Vorschlagsblock der Seite.
function stoArtworkMatchesFavorite(thumbnail, url) {
  const tokens = meaningfulTokens(normalizeSearchText(stoMediaSlugFromUrl(url)).split(" "));
  if (!tokens.length || !thumbnail) return true;
  try {
    const bildname = new URL(thumbnail).pathname.split("/").filter(Boolean).pop() || "";
    const text = bildname.toLowerCase();
    return tokens.some((token) => text.includes(token));
  } catch {
    return true;
  }
}

function stoSeriesPageUrlFromFavoriteUrl(value) {
  try {
    const url = new URL(value);
    const slug = stoMediaSlugFromUrl(url.href);
    if (!slug) return url.href;
    url.pathname = `/serie/${slug}`;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return "";
  }
}

function stoMediaSlugFromUrl(value) {
  try {
    // /serie/<reihe>/ und /serie/stream/<reihe>/ - das Modul kennt beide.
    const gelesen = folgenadresse.pfadLesen(new URL(value).pathname);
    if (gelesen?.art === "serie") return gelesen.slug;
  } catch {
    return "";
  }
  try {
    const parts = new URL(value).pathname.split("/").filter(Boolean);
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index].toLowerCase();
      if (part === "serie" && parts[index + 1]?.toLowerCase() === "stream" && parts[index + 2]) return parts[index + 2];
      if ((part === "serie" || part === "stream") && parts[index + 1]) return parts[index + 1];
    }
    return "";
  } catch {
    return "";
  }
}

function aniWorldSeriesPageUrlFromFavoriteUrl(value) {
  try {
    const url = new URL(value);
    const slug = aniWorldMediaSlugFromUrl(url.href);
    if (!slug) return url.href;
    url.pathname = `/anime/${slug}`;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return "";
  }
}

function aniWorldMediaSlugFromUrl(value) {
  try {
    const gelesen = folgenadresse.pfadLesen(new URL(value).pathname);
    if (gelesen?.art === "anime") return gelesen.slug;
  } catch {
    return "";
  }
  try {
    const parts = new URL(value).pathname.split("/").filter(Boolean);
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index].toLowerCase();
      if (part === "anime" && parts[index + 1]?.toLowerCase() === "stream" && parts[index + 2]) return parts[index + 2].toLowerCase();
      if (part === "anime" && parts[index + 1]) return parts[index + 1].toLowerCase();
      if (part === "stream" && parts[index + 1]) return parts[index + 1].toLowerCase();
    }
    return "";
  } catch {
    return "";
  }
}

function isStoFavoriteRecord(favorite, provider) {
  if (!favorite) return false;
  const name = String(provider?.name || favorite.providerName || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || favorite.url || "").toLowerCase();
  return name.includes("s.to") || isStoHost(host);
}

function isAniWorldFavoriteRecord(favorite, provider) {
  if (!favorite) return false;
  const name = String(provider?.name || favorite.providerName || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || favorite.url || "").toLowerCase();
  return name.includes("aniworld") || isAniWorldHost(host);
}

function isAniWorldProvider(provider) {
  const name = String(provider?.name || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || "").toLowerCase();
  return name.includes("aniworld") || isAniWorldHost(host);
}

function isFilmoProvider(provider) {
  const name = String(provider?.name || "").toLowerCase();
  const host = providerModel.hostFromUrl(provider?.startUrl || "").toLowerCase();
  return name.includes("filmo") || host.includes("filmo");
}

function isAniWorldHost(host) {
  return String(host || "").toLowerCase().includes("aniworld");
}

function isStoHost(host) {
  // Jede IPv4: s.to laesst sich auch ueber eine selbst eingestellte IP oeffnen.
  return folgenadresse.istStoWirt(host) || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

function isAniWorldArtworkUrl(value) {
  try {
    const url = new URL(value);
    const href = url.href.toLowerCase();
    if (!isAniWorldHost(url.hostname)) return false;
    if (isRejectedAniWorldArtworkUrl(href)) return false;
    // Seit November 2026 liegt AniWorld auf der Plattform von S.to. Die alten
    // Cover (/public/img/cover/) liefern nur noch 404 - wer sie fuer gueltig
    // hielt, reparierte nie: 58 von 165 Eintraegen standen am 6.12.2026 so da.
    // AVIF faellt heraus, weil der Fernseher (Android 9) es nicht lesen kann;
    // die Seite bietet jedes Bild auch als JPEG an.
    if (fortschritt.titelbildTot(url.href)) return false;
    if (/[?&]format=avif/i.test(url.search)) return false;
    return /\/media\/images\/channel\/(?:2x-)?desktop\/[^/?#]+$/i.test(url.pathname);
  } catch {
    return false;
  }
}

function isRejectedAniWorldArtworkUrl(value) {
  return isJunkImageUrl(value) || /(?:\/default\/|-default\.)/i.test(String(value || ""));
}

// Platzhalter und Beiwerk von echten Titelbildern trennen. Der Dateiname
// traegt den Namen der Serie - "avatar-OPQmI5KE", "black-torch-..." -, deshalb
// duerfen titelfaehige Woerter wie avatar, black oder flag nur im Ordnerpfad
// als Ausschluss zaehlen. Sonst bekommt ausgerechnet die Serie "Avatar" nie
// ein Bild und die App greift auf das Poster eines Vorschlags daneben.
const BILD_MUELL_IMMER = /(?:favicon|sprite|placeholder|blank|transparent|loading|spinner|no-?image|og-image)/i;
const BILD_MUELL_ORDNER = /(?:logo|icon|avatar|flag|banner|button|rating|language|login|register|facebook|twitter|social|share|ads?)/i;

function isJunkImageUrl(value) {
  const href = String(value || "");
  if (!href) return true;
  if (BILD_MUELL_IMMER.test(href)) return true;
  try {
    const url = new URL(href);
    const ordner = url.pathname.slice(0, url.pathname.lastIndexOf("/") + 1);
    return BILD_MUELL_ORDNER.test(ordner);
  } catch {
    return BILD_MUELL_ORDNER.test(href.slice(0, Math.max(0, href.lastIndexOf("/"))));
  }
}

function isStoChannelArtworkUrl(value) {
  try {
    const url = new URL(value);
    return isStoHost(url.hostname.toLowerCase())
      && /\/media\/images\/channel\/(?:2x-)?desktop\/[^/?#]+/i.test(url.pathname)
      && !isJunkImageUrl(url.href);
  } catch {
    return false;
  }
}

function loadSettings() {
  try {
    const roh = nutzerdatenLesen(SETTINGS_FILE, "settings", null);
    return roh ? normalizeSettings(roh) : defaultSettings();
  } catch {
    return defaultSettings();
  }
}

function saveSettings() {
  return nutzerdatenSchreiben(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

async function readPageMetadata(view) {
  const meta = await readPageMetadataRoh(view);
  return youtubeBildNachreichen(view, meta);
}

// Auf YouTube bleibt alles aus der Seite - Titel, Typ, Favicon -, nur das Bild
// wird ersetzt. Die allgemeine Bildsuche nimmt dort das groesste Bild oben auf
// der Seite, und das ist nicht das laufende Video (ein <video> ist gar kein
// Bild), sondern die erste Empfehlung in der rechten Spalte. Auf der Karte
// stand deshalb ein fremdes Vorschaubild.
//
// Wichtig: hier wird nicht auf das Netz gewartet. readPageMetadata() haengt am
// Fortschritts-Takt, und ein zaeher Abruf wuerde das Merken des Standes
// aufhalten. Genommen wird sofort die Groesse, die es garantiert gibt; ob es
// die grosse auch gibt, wird nebenher geklaert und gilt ab dem naechsten Mal.
function youtubeBildNachreichen(view, meta) {
  let adresse = "";
  try {
    adresse = view.webContents.getURL();
  } catch {
    return meta;
  }
  if (!youtube.istYoutubeUrl(adresse)) return meta;

  const kandidaten = youtube.vorschaubildKandidaten(adresse);
  if (!kandidaten.length) return meta;

  const sicher = kandidaten[kandidaten.length - 1];
  const bekannt = youtubeBildCache.get(kandidaten[0]);
  if (bekannt) return { ...meta, thumbnail: bekannt };

  pruefeGrossesVorschaubild(kandidaten[0]);
  return { ...meta, thumbnail: sicher };
}

// "maxresdefault" gibt es nur, wenn das Video in HD hochgeladen wurde - sonst
// antwortet YouTube mit 404 und auf der Karte bliebe ein Loch. Einmal je Video
// nachsehen, das Ergebnis merken; beim naechsten Fortschritts-Takt steht dann
// das grosse Bild an der Karte.
const youtubeBildCache = new Map();
const youtubeBildLaeuft = new Set();

function pruefeGrossesVorschaubild(adresse) {
  if (!adresse || youtubeBildCache.has(adresse) || youtubeBildLaeuft.has(adresse)) return;
  youtubeBildLaeuft.add(adresse);
  net.fetch(adresse, { method: "HEAD", signal: AbortSignal.timeout(8000) })
    .then((antwort) => {
      if (!antwort.ok) return;
      if (youtubeBildCache.size > 200) youtubeBildCache.clear();
      youtubeBildCache.set(adresse, adresse);
    })
    .catch(() => {
      // Kein Netz, Zeitueberschreitung oder das Video hat kein HD-Bild. Dann
      // bleibt es bei der kleinen Groesse - die ist richtig, nur kleiner.
    })
    .then(() => {
      youtubeBildLaeuft.delete(adresse);
    });
}

async function readPageMetadataRoh(view) {
  // Der Quelltext steht in ./seitendaten - dieselbe Datei laedt der Kern der
  // Android-App in seinen WebView. Damit sucht das Telefon sein Titelbild mit
  // demselben Skript wie der Rechner und nicht mit einem zweiten, das
  // irgendwann anders entscheidet.
  return view.webContents.executeJavaScript(seitendaten.seitenSkript(), true);
}

function filterListenDatei(liste) {
  return path.join(FILTER_LIST_DIR, `${liste.id}.txt`);
}

// Die Rohtexte von der Platte. Fehlt eine Liste, fehlt sie eben - die anderen
// ergeben trotzdem eine brauchbare Engine.
//
// Gelesen wird ausdruecklich nicht synchron: die vier Listen sind zusammen
// rund 22 MB, und readFileSync haelt dafuer den ganzen Hauptprozess an -
// samt Fenster, Menue und jeder Antwort an die Oberflaeche. Nacheinander
// bleibt es trotzdem: gleichzeitig gelesen liegen kurz 22 MB Text doppelt im
// Speicher (Puffer und Zeichenkette), und schneller ist es auf einer Platte,
// die ohnehin am Stueck liest, nicht.
async function gespeicherteFilterListen() {
  const listen = [];
  for (const liste of ADGUARD_FILTER_LISTS) {
    try {
      const text = await fs.promises.readFile(filterListenDatei(liste), "utf8");
      if (text.trim()) listen.push({ id: liste.id, name: liste.name, text });
    } catch {
      // Noch nie geholt oder von Hand geloescht.
    }
  }
  return listen;
}

function speichereFilterListe(liste, text) {
  ensureDataDir();
  fs.mkdirSync(FILTER_LIST_DIR, { recursive: true });
  fs.writeFileSync(filterListenDatei(liste), text);
}

// Beim Start: Engine aus dem bauen, was schon da ist - ohne Netz, ohne Warten.
//
// Der Aufbau dauert rund vier Sekunden. Er laeuft deshalb nebenher, und bis er
// fertig ist, filtert die eingebaute Notfallliste weiter. ELFIX startet also
// nie ungeschuetzt und haengt nie am Adblocker.
async function ladeFilterListenVonPlatte() {
  try {
    fs.rmSync(LEGACY_FILTER_CACHE_FILE, { force: true });
  } catch {
    // Wenn die alte Datei nicht weggeht, ist das kein Grund aufzuhoeren.
  }
  const listen = await gespeicherteFilterListen();
  if (!listen.length) {
    console.log("[ELFIX ADBLOCK] keine Listen auf der Platte - vorerst nur die eingebauten Regeln");
    return false;
  }
  const start = Date.now();
  const ok = await adblock.bauen(listen);
  if (!ok) {
    console.log("[ELFIX ADBLOCK] tsurlfilter liess sich nicht laden - es gelten nur die eingebauten Regeln");
    return false;
  }
  console.log(`[ELFIX ADBLOCK] ${adblock.ruleCount()} Regeln aus ${listen.length} Listen in ${Date.now() - start} ms`);
  return true;
}

// Ohne geladene Listen blockt nur die eingebaute Notfallliste - und genau dann
// kommen Popups und Werbung durch. Beim Start wird deshalb nachgeholt, was
// fehlt oder zu alt ist; laeuft nebenher, damit das Fenster nicht wartet.
async function ensureFilterLists() {
  if (!settings.adblock?.enabled) return;
  const zuletzt = Date.parse(settings.adblock.lastUpdated || "") || 0;
  const veraltet = !zuletzt || Date.now() - zuletzt > FILTER_MAX_ALTER_MS;
  const vorhanden = adblock.hatGeladeneListen();
  if (vorhanden && !veraltet) return;

  console.log(`[ELFIX ADBLOCK] ${vorhanden ? "Listen sind veraltet" : "keine Listen vorhanden"} - werden geholt`);
  const ergebnis = await updateFilterLists();
  if (ergebnis.fehlend?.length) {
    console.log(`[ELFIX ADBLOCK] nicht erreichbar: ${ergebnis.fehlend.join(", ")}`);
  }
  console.log(`[ELFIX ADBLOCK] ${ergebnis.ruleCount} Regeln aktiv`);
}

async function updateFilterLists() {
  const listen = [];
  const fehlend = [];
  for (const list of ADGUARD_FILTER_LISTS) {
    try {
      // net.fetch nutzt den Netzwerk-Stack von Chromium samt Proxy-Einstellungen
      // des Systems - das globale fetch scheitert hier je nach Umgebung.
      const response = await net.fetch(list.url, { signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (!text.trim()) throw new Error("leere Antwort");
      speichereFilterListe(list, text);
      listen.push({ id: list.id, name: list.name, text });
    } catch (fehler) {
      // Eine hakende Liste darf die anderen nicht mitreissen - lieber etwas
      // weniger Regeln als gar keine. Was schon auf der Platte liegt, wird
      // unten wieder mit eingesammelt.
      fehlend.push(`${list.name} (${fehler?.message || fehler})`);
    }
  }

  // Auch die Listen, die diesmal nicht durchkamen, aber noch vom letzten Mal
  // da sind. Sonst wuerde ein einzelner Netzfehler den Schutz verkleinern.
  const vollstaendig = await gespeicherteFilterListen();
  const quelle = vollstaendig.length >= listen.length ? vollstaendig : listen;
  if (!quelle.length) {
    throw new Error(`Keine Filterliste erreichbar: ${fehlend.join(", ")}`);
  }

  await adblock.bauen(quelle);
  settings.adblock.lastUpdated = new Date().toISOString();
  saveSettings();
  kosmetikZuruecksetzen();
  return { ruleCount: adblock.ruleCount(), lastUpdated: settings.adblock.lastUpdated, fehlend };
}

function normalizeSettings(raw) {
  const defaults = defaultSettings();
  const schemaVersion = Number(raw?.version || 0);
  const migrateBackgroundAudio = schemaVersion < 2;
  const migrateFavoriteMeta = schemaVersion < 3;
  return {
    version: SETTINGS_SCHEMA_VERSION,
    adblock: {
      enabled: raw?.adblock?.enabled ?? defaults.adblock.enabled,
      trackingProtection: raw?.adblock?.trackingProtection ?? defaults.adblock.trackingProtection,
      blockPopups: raw?.adblock?.blockPopups ?? defaults.adblock.blockPopups,
      blockRedirects: raw?.adblock?.blockRedirects ?? defaults.adblock.blockRedirects,
      whitelist: Array.isArray(raw?.adblock?.whitelist) ? raw.adblock.whitelist.map(String) : [],
      lastUpdated: raw?.adblock?.lastUpdated || ""
    },
    // Standardmaessig aus: eine Meldung, die man nicht bestellt hat, ist eine
    // Stoerung. Wer sie will, schaltet sie in den Einstellungen ein.
    notifications: {
      newEpisodes: raw?.notifications?.newEpisodes === true
    },
    // "Hey Elfix" hoert dauernd zu - deshalb nur, wer es einschaltet.
    sprachsuche: {
      weckwort: raw?.sprachsuche?.weckwort === true,
      // "auto" folgt der Systemsprache (siehe sprachsucheSprache).
      sprache: SPRACHSUCHE_SPRACHEN.includes(raw?.sprachsuche?.sprache) ? raw.sprachsuche.sprache : "auto"
    },
    // "Hey ELFIX" mit KI (15.12.2026, ki-assistent.js). Die KI selbst ist
    // aus, bis jemand sie einschaltet und das Modell laedt (~3 GB).
    assistent: assistentEinstellungen(raw?.assistent),
    // Ton im eigenen Player (8.12.2026). Angleichen von Haus aus an; alles
    // andere aus, bis man es waehlt. "ausgabe" ist der Name des Geraets - die
    // Kennung waere je Fenster eine andere.
    ton: tonNormalisieren(raw?.ton ?? settings?.ton),
    // SponsorBlock. Die Regel, was fehlende Werte bedeuten, steht in
    // sponsorblock.js - hier waere sie ein zweites Mal, und die beiden liefen
    // beim naechsten Schalter auseinander.
    sponsorblock: sponsorblock.einstellungenLesen(raw?.sponsorblock),
    // Der Dislike-Wert ist eine reine YouTube-Zusatzanzeige. Fehlende Werte
    // bleiben aus Kompatibilitaet mit bestehenden Einstellungen eingeschaltet;
    // der Schalter selbst liefert nur `enabled` und kann nichts anderes in die
    // gespeicherte Konfiguration ziehen.
    youtubeDislikes: youtubeDislikes.einstellungenLesen(raw?.youtubeDislikes),
    // Was einmalig schon geschehen ist. Diese Merker muessen hier stehen und
    // nicht bloss in der Datei: die Oberflaeche schickt beim Speichern den
    // ganzen Einstellungsblock, und was normalizeSettings nicht kennt, faellt
    // dabei heraus. Ein verlorener Merker hiesse, die einmalige Aenderung
    // laeuft beim naechsten Start noch einmal - und traegt etwas nach, das
    // man inzwischen bewusst geloescht hat.
    migrations: {
      youtubeProvider: raw?.migrations?.youtubeProvider === true,
      sitzungen: raw?.migrations?.sitzungen === true,
      // Einmalig: die Kennungen der nachgetragenen Saetze auf den Titel
      // umstellen, damit zwei Geraete dieselbe Vorgeschichte nicht doppelt
      // fuehren.
      sitzungKennung: raw?.migrations?.sitzungKennung === true
    },
    // Welches Jahr schon gezeigt wurde. Muss hier stehen, sonst faellt es beim
    // naechsten Speichern der Einstellungen heraus und der Jahresrueckblick
    // draengt sich erneut auf.
    wrapped: {
      musik: raw?.wrapped?.musik !== false,
      gesehenJahr: Number(raw?.wrapped?.gesehenJahr) || 0
    },
    playback: {
      pauseOnProviderSwitch: raw?.playback?.pauseOnProviderSwitch ?? defaults.playback.pauseOnProviderSwitch,
      favoriteProgressMode: sanitizeChoice(raw?.playback?.favoriteProgressMode, ["sequential", "static"], defaults.playback.favoriteProgressMode),
      pauseOnMinimize: migrateBackgroundAudio ? defaults.playback.pauseOnMinimize : raw?.playback?.pauseOnMinimize ?? defaults.playback.pauseOnMinimize,
      pauseOnBlur: migrateBackgroundAudio ? defaults.playback.pauseOnBlur : raw?.playback?.pauseOnBlur ?? defaults.playback.pauseOnBlur,
      // Standardmaessig aus: die Mediathek ist die Ablage fuer Serien und
      // Filme, die man zu Ende gesehen hat. Ein YouTube-Video landet dort
      // ungefragt nicht - wer es doch will, schaltet es hier ein.
      youtubeInMediathek: raw?.playback?.youtubeInMediathek === true,
      // Standardmaessig an, weil es bisher immer so war. Nur ein
      // ausdrueckliches Nein schaltet den Zaehler ab; der Knopf bleibt in
      // jedem Fall.
      autoplayNextEpisode: raw?.playback?.autoplayNextEpisode !== false,
      // Das ELFIX-Intro vor jeder neuen Folge im eigenen Player (abschaltbar).
      elfixIntro: raw?.playback?.elfixIntro !== false,
      // Von Haus aus aus: wer Filler schauen will, soll sie nicht suchen
      // muessen. Wirkt nur bei Anime, zu denen AnimeFillerList etwas weiss.
      fillerUeberspringen: raw?.playback?.fillerUeberspringen === true,
      // "Bist du noch wach?" nach zwei Folgen ohne Eingabe - von Haus aus an.
      schlafmodus: (raw?.playback?.schlafmodus ?? settings?.playback?.schlafmodus) !== false,
      // Von Haus aus an. Der Knopf kann nichts tun, bevor man ihm das Intro
      // zweimal selbst gezeigt hat - und er springt nie von allein.
      skipSegments: raw?.playback?.skipSegments !== false,
      // Von Haus aus an. Wer den Schalter einmal selbst bedient hat, behaelt
      // seine Wahl; alte Einstellungen ohne diese Spur ziehen das neue Standard-An.
      videoUpscalingGewaehlt: (raw?.playback?.videoUpscalingGewaehlt ?? settings?.playback?.videoUpscalingGewaehlt) === true,
      videoUpscaling: (raw?.playback?.videoUpscalingGewaehlt ?? settings?.playback?.videoUpscalingGewaehlt) === true
        ? raw?.playback?.videoUpscaling === true
        : true,
      videoUpscalingMethod: ["auto", "rtx", "anime4k", "animejanai", "realesrgan", "fsr1"].includes(raw?.playback?.videoUpscalingMethod) ? raw.playback.videoUpscalingMethod : "auto",
      autoSd: (raw?.playback?.autoSd ?? raw?.hochrechner?.stufe) === "sdhd" ? "sdhd" : "auto",
      // "auto" richtet sich im Player nach dem Monitor (1440p oder 4K).
      videoUpscalingResolution: [1440, 2160].includes(raw?.playback?.videoUpscalingResolution) ? raw.playback.videoUpscalingResolution : "auto",
      // NGX-VSR-Stufen 1 (niedrig) bis 4 (ultra); 2 war bisher fest eingestellt.
      rtxVideoQuality: [1, 2, 3, 4].includes(raw?.playback?.rtxVideoQuality) ? raw.playback.rtxVideoQuality : 2,
      rtxVideoLicense: raw?.playback?.rtxVideoLicense === "2024-02-23" ? "2024-02-23" : "",
      // Der Schutz selbst bleibt eine bewusste Entscheidung. Seine beiden
      // Rundenregeln dagegen gelten, sobald er an ist: ein Schutz, der die
      // Folge aufdeckt, sobald einer in der Runde weiter ist, waere keiner,
      // und ohne geteilten Stand koennte die Runde ihn gar nicht anwenden.
      spoilerProtection: { enabled: raw?.playback?.spoilerProtection?.enabled === true, roomMinimum: raw?.playback?.spoilerProtection?.roomMinimum !== false, shareWatchedWithRoom: raw?.playback?.spoilerProtection?.shareWatchedWithRoom !== false },
      untertitel: untertitelwahl.normalisieren(raw?.playback?.untertitel),
      // Ebenfalls von Haus aus an. Vorgewaehlt wird nur, was jemand fuer
      // dieselbe Serie schon einmal selbst angeklickt hat - eine eigene
      // Meinung zur richtigen Fassung hat ELFIX nicht.
      rememberLanguage: raw?.playback?.rememberLanguage !== false,
      // Der eigene Player statt der Anbieterseite. Von Haus aus an: die Seite
      // des Anbieters ist Werbeflaeche mit einem Video darin, und alles, was
      // man dort tut, geht hier auch - Folgen waehlen, Fassung, Hoster,
      // Intro, Watchparty. Wer sie doch sehen will, schaltet hier ab.
      direktModus: raw?.playback?.direktModus !== false
    },
    browser: {
      cacheMode: sanitizeChoice(raw?.browser?.cacheMode, ["normal", "clearOnStart", "aggressive"], defaults.browser.cacheMode)
    },
    watchparty: {
      enabled: raw?.watchparty?.enabled === true,
      serverUrl: String(raw?.watchparty?.serverUrl || defaults.watchparty.serverUrl).slice(0, 300).trim(),
      // Frueher gab es genau einen Raumcode. Der wandert in die Liste, damit
      // eine bestehende Watchparty nach dem Update einfach weiterlaeuft.
      rooms: raumcodesAufraeumen([
        ...(Array.isArray(raw?.watchparty?.rooms) ? raw.watchparty.rooms : []),
        raw?.watchparty?.room,
        ...defaults.watchparty.rooms
      ]).slice(0, WATCHPARTY_MAX_RAEUME),
      deviceName: String(raw?.watchparty?.deviceName || defaults.watchparty.deviceName).slice(0, 40).trim(),
      microphoneId: String(raw?.watchparty?.microphoneId ?? settings?.watchparty?.microphoneId ?? "").slice(0, 512),
      noiseSuppression: (raw?.watchparty?.noiseSuppression ?? settings?.watchparty?.noiseSuppression) !== false,
      // In welchem Raum die YouTube-Watchparty laeuft. Leer heisst: aus. Es ist
      // bewusst genau einer - es gibt einen YouTube-Player, und zwei Runden
      // gleichzeitig hiessen zwei Videos gleichzeitig.
      // Wie die Kennung: sie kommt aus dem Formular nicht immer mit, und ohne
      // diesen Rueckfall schaltete jedes Speichern der Einstellungen die
      // laufende YouTube-Runde ab. Ausgeschaltet wird sie ueber ihren eigenen
      // Kanal, nicht ueber das Einstellungsformular.
      youtubeRoom: String(raw?.watchparty?.youtubeRoom
        || settings?.watchparty?.youtubeRoom
        || defaults.watchparty.youtubeRoom || "").trim().normalize("NFC").slice(0, 64),
      // Erst die mitgeschickte Kennung, dann die bereits bekannte - eine neue
      // nur, wenn dieses Geraet wirklich noch keine hat. Kaeme hier bei jedem
      // Speichern eine frische heraus, waere das Geraet fuer die Raeume jedes
      // Mal ein anderes und muesste ueberall neu beitreten.
      deviceId: String(raw?.watchparty?.deviceId || settings?.watchparty?.deviceId || "").slice(0, 64)
        || crypto.randomUUID(),
      deviceSecret: /^[A-Za-z0-9_-]{43}$/.test(String(raw?.watchparty?.deviceSecret || settings?.watchparty?.deviceSecret || ""))
        ? String(raw?.watchparty?.deviceSecret || settings?.watchparty?.deviceSecret) : ""
    },
    geraete: (() => {
      // Wie die Geraetekennung: der Schluessel gehoert nicht ins
      // Einstellungsformular, muss aber jedes Speichern ueberstehen. Deshalb
      // der Rueckfall auf den bekannten - ein Formular, das ihn nicht kennt,
      // schickt ein leeres Feld, und das darf ihn nicht loeschen. Weg kommt er
      // ueber "Dieses Gerät trennen", nicht nebenbei.
      //
      // Ein unbrauchbarer Schluessel wird hier verworfen statt spaeter still
      // ignoriert: sonst stuende der Abgleich auf "an", ohne dass je etwas
      // geschieht.
      const key = geraeteSchluessel.normalisieren(raw?.geraete?.key || settings?.geraete?.key);
      // Der Schluessel *ist* der Schalter. Ein zweiter daneben koennte nur
      // einen Zustand herstellen, den niemand haben will: Schluessel
      // eingetragen, Abgleich trotzdem aus.
      return { key, enabled: Boolean(key) };
    })(),
    // Der Hochrechner fuer den Fernseher. Seit 2.0.93 von Haus aus an (auf
    // Wunsch, 7.12.2026) - er startet ohnehin nur mit Geraeteabgleich, also
    // nur, wo es einen eigenen Fernseher oder ein Handy gibt. Wer ihn selbst
    // ausschaltet, behaelt das: "gewaehlt" unterscheidet die eigene Wahl vom
    // false, das fruehere Fassungen jedem ungefragt gespeichert haben.
    hochrechner: (() => {
      const quelle = raw?.hochrechner ?? settings?.hochrechner ?? {};
      const gewaehlt = quelle.gewaehlt === true;
      // "hintergrund": weiterarbeiten, wenn das Fenster zu ist, und mit
      // Windows starten. Von Haus aus an (8.12.2026).
      // "verfahren": Anime4K oder AnimeJaNai V3.1 (8.12.2026), "stufe" fuer
      // AnimeJaNai: balanced oder performance.
      return { enabled: gewaehlt ? quelle.enabled === true : true, gewaehlt, hintergrund: quelle.hintergrund !== false,
        verfahren: quelle.verfahren === "animejanai" ? "animejanai" : "anime4k",
        stufe: ["performance", "sdhd"].includes(quelle.stufe) ? quelle.stufe : "balanced",
        // AnimeJaNai plus dunkle Linien wie Anime4K - von Haus aus an.
        linien: quelle.linien !== false };
    })(),
    fern: {
      // Wie der Geraeteschluessel: der Code gehoert nicht ins
      // Einstellungsformular, muss aber jedes Speichern ueberstehen.
      code: String(raw?.fern?.code || settings?.fern?.code || "").toUpperCase().slice(0, 16),
      // Hier ist der Schalter ein echter Schalter und nicht der Code: eine
      // Fernbedienung schaltet man ab, ohne den Code wegzuwerfen - sonst
      // muesste man das Handy danach neu koppeln.
      enabled: (raw?.fern?.enabled ?? settings?.fern?.enabled) === true
    },
    home: {
      showHero: raw?.home?.showHero ?? raw?.appearance?.showHero ?? defaults.home.showHero,
      showYoutube: raw?.home?.showYoutube ?? defaults.home.showYoutube,
      showFavorites: raw?.home?.showFavorites ?? defaults.home.showFavorites,
      showPersonal: raw?.home?.showPersonal ?? defaults.home.showPersonal,
      showCategories: raw?.home?.showCategories ?? defaults.home.showCategories,
      // Die Statistikseite ist etwas fuer den, der sie sucht - sie draengt sich
      // nicht in die Seitenleiste. Nur ein ausdrueckliches Ja blendet sie ein.
      // Im Dezember erscheint sie ohnehin, dann aber wegen der Saison und nicht
      // wegen dieser Einstellung.
      showReview: raw?.home?.showReview === true,
      providerCardMeta: sanitizeChoice(raw?.home?.providerCardMeta, ["logoName", "logo", "name"], defaults.home.providerCardMeta),
      // Wie die Mediathek sortiert ist. Ohne diese Zeile faellt die Wahl beim
      // Speichern weg - hier werden nur bekannte Felder uebernommen.
      librarySort: sanitizeChoice(raw?.home?.librarySort, ["manuell", "zuletzt", "titel", "anbieter"], defaults.home.librarySort)
    },
    appearance: {
      settingsMode: sanitizeChoice(raw?.appearance?.settingsMode, ["simple", "advanced"], defaults.appearance.settingsMode),
      designPreset: sanitizeChoice(raw?.appearance?.designPreset, ["elfix", "cinema", "oled", "minimal", "glass", "compact", "colorful", "custom"], defaults.appearance.designPreset),
      autoDeriveColors: raw?.appearance?.autoDeriveColors ?? defaults.appearance.autoDeriveColors,
      layoutStyle: sanitizeChoice(raw?.appearance?.layoutStyle, ["standard", "compact", "roomy", "netflix", "minimal", "custom"], defaults.appearance.layoutStyle),
      navStyle: sanitizeChoice(raw?.appearance?.navStyle, ["sidebar", "sidebarRight", "compactSidebar", "top"], defaults.appearance.navStyle),
      autoCollapseSidebar: raw?.appearance?.autoCollapseSidebar ?? defaults.appearance.autoCollapseSidebar,
      compactHeader: raw?.appearance?.compactHeader ?? defaults.appearance.compactHeader,
      themeMode: sanitizeChoice(raw?.appearance?.themeMode, ["system", "dark", "light", "oled"], defaults.appearance.themeMode),
      accentPreset: sanitizeChoice(raw?.appearance?.accentPreset, ["default", "red", "blue", "violet", "green", "orange", "pink", "turquoise", "yellow", "gold", "custom"], defaults.appearance.accentPreset),
      accentColor: sanitizeColor(raw?.appearance?.accentColor, defaults.appearance.accentColor),
      accentStrength: sanitizeNumber(raw?.appearance?.accentStrength, 30, 100, defaults.appearance.accentStrength),
      uiDensity: sanitizeChoice(raw?.appearance?.uiDensity, ["compact", "comfortable", "roomy"], defaults.appearance.uiDensity),
      // Ob die Dichte einer Voreinstellung entspricht oder von Hand gesetzt
      // wurde. Ohne diese Zeile faellt die Angabe beim Speichern weg - hier
      // werden nur bekannte Felder uebernommen -, und in "Dichte & Groesse"
      // liesse sich "Benutzerdef." nicht mehr auswaehlen.
      densityMode: sanitizeChoice(raw?.appearance?.densityMode, ["preset", "custom"], defaults.appearance.densityMode),
      cardSize: sanitizeChoice(raw?.appearance?.cardSize, ["small", "medium", "large"], defaults.appearance.cardSize),
      favoriteSize: sanitizeChoice(raw?.appearance?.favoriteSize, ["small", "medium", "large", "poster"], defaults.appearance.favoriteSize),
      favoriteLayout: sanitizeChoice(raw?.appearance?.favoriteLayout, ["grid", "wide", "list"], defaults.appearance.favoriteLayout),
      favoriteTextSize: sanitizeChoice(raw?.appearance?.favoriteTextSize, ["small", "medium", "large"], defaults.appearance.favoriteTextSize),
      favoriteArtwork: sanitizeChoice(raw?.appearance?.favoriteArtwork, ["clear", "balanced", "artwork"], defaults.appearance.favoriteArtwork),
      cornerStyle: sanitizeChoice(raw?.appearance?.cornerStyle, ["sharp", "soft", "round"], defaults.appearance.cornerStyle),
      backgroundStyle: sanitizeChoice(raw?.appearance?.backgroundStyle, ["plain", "cinema", "color", "poster", "black", "gray", "glass"], defaults.appearance.backgroundStyle),
      backgroundColor: sanitizeColor(raw?.appearance?.backgroundColor, defaults.appearance.backgroundColor),
      surfaceColor: sanitizeColor(raw?.appearance?.surfaceColor, defaults.appearance.surfaceColor),
      surfaceSecondaryColor: sanitizeColor(raw?.appearance?.surfaceSecondaryColor, defaults.appearance.surfaceSecondaryColor),
      cardColor: sanitizeColor(raw?.appearance?.cardColor, defaults.appearance.cardColor),
      navColor: sanitizeColor(raw?.appearance?.navColor, defaults.appearance.navColor),
      inputColor: sanitizeColor(raw?.appearance?.inputColor, defaults.appearance.inputColor),
      primaryTextColor: sanitizeColor(raw?.appearance?.primaryTextColor, defaults.appearance.primaryTextColor),
      secondaryTextColor: sanitizeColor(raw?.appearance?.secondaryTextColor, defaults.appearance.secondaryTextColor),
      mutedTextColor: sanitizeColor(raw?.appearance?.mutedTextColor, defaults.appearance.mutedTextColor),
      borderColor: sanitizeColor(raw?.appearance?.borderColor, defaults.appearance.borderColor),
      hoverColor: sanitizeColor(raw?.appearance?.hoverColor, defaults.appearance.hoverColor),
      focusColor: sanitizeColor(raw?.appearance?.focusColor, defaults.appearance.focusColor),
      selectionColor: sanitizeColor(raw?.appearance?.selectionColor, defaults.appearance.selectionColor),
      successColor: sanitizeColor(raw?.appearance?.successColor, defaults.appearance.successColor),
      warningColor: sanitizeColor(raw?.appearance?.warningColor, defaults.appearance.warningColor),
      errorColor: sanitizeColor(raw?.appearance?.errorColor, defaults.appearance.errorColor),
      progressColor: sanitizeColor(raw?.appearance?.progressColor, defaults.appearance.progressColor),
      scrollbarColor: sanitizeColor(raw?.appearance?.scrollbarColor, defaults.appearance.scrollbarColor),
      fontScale: sanitizeNumber(raw?.appearance?.fontScale, 80, 140, defaults.appearance.fontScale),
      uiScale: sanitizeNumber(raw?.appearance?.uiScale, 90, 118, defaults.appearance.uiScale),
      spacingScale: sanitizeNumber(raw?.appearance?.spacingScale, 80, 130, defaults.appearance.spacingScale),
      cardGap: sanitizeNumber(raw?.appearance?.cardGap, 8, 34, defaults.appearance.cardGap),
      cardRadius: sanitizeNumber(raw?.appearance?.cardRadius, 4, 32, defaults.appearance.cardRadius),
      buttonRadius: sanitizeNumber(raw?.appearance?.buttonRadius, 4, 28, defaults.appearance.buttonRadius),
      buttonHeight: sanitizeNumber(raw?.appearance?.buttonHeight, 34, 58, defaults.appearance.buttonHeight),
      inputRadius: sanitizeNumber(raw?.appearance?.inputRadius, 4, 26, defaults.appearance.inputRadius),
      shadowStrength: sanitizeNumber(raw?.appearance?.shadowStrength, 0, 100, defaults.appearance.shadowStrength),
      hoverZoom: sanitizeNumber(raw?.appearance?.hoverZoom, 100, 106, defaults.appearance.hoverZoom),
      hoverBrightness: sanitizeNumber(raw?.appearance?.hoverBrightness, 95, 120, defaults.appearance.hoverBrightness),
      animationSpeed: sanitizeNumber(raw?.appearance?.animationSpeed, 60, 160, defaults.appearance.animationSpeed),
      animationMode: sanitizeChoice(raw?.appearance?.animationMode, ["full", "reduced", "off"], defaults.appearance.animationMode),
      uiSounds: typeof raw?.appearance?.uiSounds === "boolean" ? raw.appearance.uiSounds : defaults.appearance.uiSounds,
      uiSoundVolume: sanitizeNumber(raw?.appearance?.uiSoundVolume, 0, 100, defaults.appearance.uiSoundVolume),
      cardStyle: sanitizeChoice(raw?.appearance?.cardStyle, ["standard", "flat", "glass", "outline", "minimal"], defaults.appearance.cardStyle),
      shadowStyle: sanitizeChoice(raw?.appearance?.shadowStyle, ["none", "light", "standard", "strong"], defaults.appearance.shadowStyle),
      showProviderStrip: raw?.appearance?.showProviderStrip ?? defaults.appearance.showProviderStrip,
      showFavoriteMeta: migrateFavoriteMeta ? false : raw?.appearance?.showFavoriteMeta ?? defaults.appearance.showFavoriteMeta,
      animations: raw?.appearance?.animations ?? defaults.appearance.animations
    }
  };
}

function assistentEinstellungen(roh = {}) {
  const wert = roh && typeof roh === "object" ? roh : {};
  const zahl = (eingabe, erlaubt, vorgabe) => (erlaubt.includes(Number(eingabe)) ? Number(eingabe) : vorgabe);
  const tempo = Number(wert.tempo);
  return {
    ki: wert.ki === true,
    modell: ["qwen3.5-4b", "qwen3.5-2b"].includes(wert.modell) ? wert.modell : "qwen3.5-4b",
    // "auto" (die Karte mit dem meisten freien Speicher), "cpu" oder eine
    // Karte, wie llama.cpp sie nennt ("Vulkan1").
    geraet: /^(?:auto|cpu|Vulkan\d{1,2})$/.test(String(wert.geraet || "")) ? wert.geraet : "auto",
    // Wie lange das Modell nach der letzten Frage im Speicher bleibt (0 = immer).
    haltenMinuten: zahl(wert.haltenMinuten, [0, 5, 15, 30, 60], 15),
    sprachausgabe: wert.sprachausgabe !== false,
    stimme: typeof wert.stimme === "string" ? wert.stimme.slice(0, 200) : "",
    tempo: Number.isFinite(tempo) ? Math.max(0.7, Math.min(1.6, tempo)) : 1.1,
    absenken: wert.absenken !== false,
    gespraechsmodus: wert.gespraechsmodus === true,
    gedaechtnis: wert.gedaechtnis !== false,
    empfindlichkeit: ["niedrig", "normal", "hoch"].includes(wert.empfindlichkeit) ? wert.empfindlichkeit : "normal",
    mikrofon: typeof wert.mikrofon === "string" ? wert.mikrofon.slice(0, 512) : "",
    // Befehle genauer erkennen (Qwen3-ASR) - wirkt erst, wenn das Modell da ist.
    genau: wert.genau !== false,
    asrModell: ["qwen3-asr-1.7b", "qwen3-asr-0.6b"].includes(wert.asrModell) ? wert.asrModell : "qwen3-asr-1.7b"
  };
}

function publicSettings(value) {
  const publicValue = JSON.parse(JSON.stringify(value));
  if (publicValue.watchparty) delete publicValue.watchparty.deviceSecret;
  return publicValue;
}

function defaultSettings() {
  return {
    version: SETTINGS_SCHEMA_VERSION,
    adblock: {
      enabled: true,
      trackingProtection: true,
      blockPopups: true,
      blockRedirects: true,
      whitelist: [],
      lastUpdated: ""
    },
    notifications: {
      newEpisodes: false
    },
    sprachsuche: { weckwort: false, sprache: "auto" },
    assistent: assistentEinstellungen({}),
    // Dieselben Werte wie tonNormalisieren({}) - hier als Wert, weil die
    // Standards auch ohne die Funktion lesbar sein muessen.
    ton: { angleichen: true, nachtmodus: false, start: "zuletzt", boost: 100, ausgabe: "" },
    // Eine frische Ablage bringt YouTube schon mit - fuer sie ist das
    // Nachtragen von vornherein erledigt.
    wrapped: { musik: true, gesehenJahr: 0 },
    sponsorblock: { ...sponsorblock.STANDARD },
    youtubeDislikes: { ...youtubeDislikes.STANDARD },
    migrations: {
      youtubeProvider: true,
      // Eine frische Ablage hat keinen Verlauf, aus dem etwas zu uebernehmen
      // waere - sie sammelt von Anfang an gemessene Zeiten.
      sitzungen: true,
      // Und keine Saetze mit alten Kennungen.
      sitzungKennung: true
    },
    playback: {
      skipSegments: true,
      videoUpscaling: true,
      videoUpscalingMethod: "auto",
      autoSd: "auto",
      videoUpscalingResolution: "auto",
      rtxVideoQuality: 2,
      rtxVideoLicense: "",
      spoilerProtection: { enabled: false, roomMinimum: true, shareWatchedWithRoom: true },
      untertitel: untertitelwahl.normalisieren(null),
      rememberLanguage: true,
      direktModus: true,
      pauseOnProviderSwitch: true,
      favoriteProgressMode: "sequential",
      pauseOnMinimize: false,
      pauseOnBlur: false,
      youtubeInMediathek: false,
      autoplayNextEpisode: true
    },
    browser: {
      cacheMode: "aggressive"
    },
    watchparty: {
      enabled: false,
      serverUrl: "",
      rooms: [],
      deviceName: "",
      deviceId: "",
      youtubeRoom: ""
    },
    // Meine Geraete. Ohne Schluessel gibt es nichts abzugleichen, und einen
    // erzeugt nur, wer ihn will.
    geraete: {
      enabled: false,
      key: ""
    },
    // Das Handy als Fernbedienung. Aus, bis jemand sie einschaltet - erst dann
    // entsteht ein Kopplungscode.
    fern: {
      enabled: false,
      code: ""
    },
    home: {
      showHero: true,
      showYoutube: true,
      showFavorites: true,
      showPersonal: true,
      showCategories: true,
      showReview: false,
      providerCardMeta: "logoName",
      librarySort: "manuell"
    },
    appearance: {
      settingsMode: "advanced",
      designPreset: "elfix",
      autoDeriveColors: true,
      layoutStyle: "standard",
      navStyle: "sidebar",
      autoCollapseSidebar: true,
      compactHeader: true,
      themeMode: "dark",
      accentPreset: "violet",
      accentColor: "#7c3aed",
      accentStrength: 72,
      uiDensity: "comfortable",
      densityMode: "preset",
      cardSize: "medium",
      // Poster von Haus aus - dieselbe Werkseinstellung wie in der
      // Oberflaeche. Stuende hier etwas anderes, gaebe der Hauptprozess einer
      // frischen Einrichtung eine andere Kartenform als die Oberflaeche
      // vorsieht, und wer nie an den Einstellungen dreht, saehe nie Poster.
      favoriteSize: "poster",
      favoriteLayout: "grid",
      favoriteTextSize: "medium",
      favoriteArtwork: "clear",
      cornerStyle: "soft",
      backgroundStyle: "cinema",
      backgroundColor: "#070a10",
      surfaceColor: "#111722",
      surfaceSecondaryColor: "#1a2230",
      cardColor: "#1a2230",
      navColor: "#131922",
      inputColor: "#05090f",
      primaryTextColor: "#f7f8fb",
      secondaryTextColor: "#d9e2ef",
      mutedTextColor: "#a8b2c3",
      borderColor: "#243043",
      hoverColor: "#263349",
      focusColor: "#147eff",
      selectionColor: "#235bbd",
      successColor: "#22c55e",
      warningColor: "#f5b84b",
      errorColor: "#ff4d5e",
      progressColor: "#147eff",
      scrollbarColor: "#3b82f6",
      fontScale: 100,
      uiScale: 100,
      spacingScale: 100,
      cardGap: 18,
      cardRadius: 18,
      buttonRadius: 16,
      buttonHeight: 44,
      inputRadius: 14,
      shadowStrength: 45,
      hoverZoom: 102,
      hoverBrightness: 106,
      animationSpeed: 100,
      animationMode: "full",
      uiSounds: true,
      uiSoundVolume: 20,
      cardStyle: "standard",
      shadowStyle: "standard",
      showProviderStrip: true,
      showFavoriteMeta: false,
      animations: true
    }
  };
}

function sanitizeChoice(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function sanitizeColor(value, fallback) {
  const color = String(value || "").trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

function sanitizeNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function enabledProviders() {
  return providers.filter((item) => item.enabled !== false);
}

function activeProvider() {
  return enabledProviders().find((item) => item.id === activeProviderId) || null;
}

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR) && fs.existsSync(LEGACY_DATA_DIR)) {
      fs.cpSync(LEGACY_DATA_DIR, DATA_DIR, { recursive: true });
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    return true;
  } catch (fehler) {
    if (ablageSchreibfehlerMelden(fehler)) return false;
    throw fehler;
  }
}

function logBlocked(details, provider, rule, kategorie = "NETWORK_RULE") {
  blockedRequests.push({
    time: new Date().toLocaleTimeString(),
    provider: provider.name,
    kategorie,
    type: details.resourceType,
    url: details.url,
    rule
  });
  if (blockedRequests.length > MAX_BLOCK_LOG) {
    blockedRequests.shift();
  }
  sendBlockedRequests();
}

// Wer durfte durch, obwohl eine Regel ihn erwischt haette? Das ist die Spur,
// an der man einen kaputten Player erkennt - aber nur einmal je Anbieter und
// Host. Ein Film laedt tausende Videostuecke; jedes einzelne zu melden waere
// kein Protokoll mehr, sondern Rauschen.
const ausnahmeGemeldet = new Set();

function logAusnahme(url, provider, rule, kategorie) {
  const host = providerModel.hostFromUrl(url);
  const schluessel = `${provider?.id || ""}|${host}|${kategorie}`;
  if (ausnahmeGemeldet.has(schluessel)) return;
  ausnahmeGemeldet.add(schluessel);
  // Nicht unbegrenzt wachsen lassen - nach einem langen Abend mit vielen
  // Folgen steht hier sonst jeder je gesehene Auslieferungsknoten drin.
  if (ausnahmeGemeldet.size > 500) ausnahmeGemeldet.clear();
  blockedRequests.push({
    time: new Date().toLocaleTimeString(),
    provider: provider?.name || "Unbekannt",
    kategorie,
    type: "ausnahme",
    url: `${host} (erste Anfrage dieser Art)`,
    rule: rule || kategorie
  });
  if (blockedRequests.length > MAX_BLOCK_LOG) {
    blockedRequests.shift();
  }
  sendBlockedRequests();
}

function kosmetikZuruecksetzen() {
  ausnahmeGemeldet.clear();
  kosmetikStand.clear();
}

function logBlockedUrl(url, provider, rule, type, kategorie = "") {
  blockedRequests.push({
    time: new Date().toLocaleTimeString(),
    provider: provider?.name || "Unbekannt",
    kategorie: kategorie || String(type || "").toUpperCase(),
    type,
    url,
    rule
  });
  if (blockedRequests.length > MAX_BLOCK_LOG) {
    blockedRequests.shift();
  }
  sendBlockedRequests();
}

function sendBlockedRequests() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("adblock:blocked", blockedRequests.slice(-120).reverse());
  }
}

function logMediaDiagnostic(provider, url, status, message, meta = {}) {
  const identity = episodeIdentity(url);
  const type = mediaTypeForProgressUrl(url, meta.type);
  const title = cleanTitle(meta.currentTitle || meta.title || titleFromPath(url) || "");
  const row = {
    time: new Date().toLocaleTimeString(),
    provider: provider?.name || "Unbekannt",
    status,
    message,
    title,
    url,
    mediaKey: identity?.key || mediaSlugFromUrl(url) || "",
    target: type === "film" ? `Film: ${title}` : (identity ? favoriteProgressTargetLabel(url) : type),
    watchedSeconds: Math.round(sanitizePositiveNumber(meta.watchedSeconds)),
    currentTime: Math.round(sanitizePositiveNumber(meta.currentTime || meta.position)),
    duration: Math.round(sanitizePositiveNumber(meta.duration)),
    progress: sanitizeProgress(meta.progress),
    favorite: Boolean(meta.favorite),
    continueVisible: Boolean(meta.continueVisible)
  };
  mediaDiagnostics.push(row);
  if (mediaDiagnostics.length > MAX_MEDIA_LOG) {
    mediaDiagnostics.shift();
  }
  if (shouldPrintMediaDiagnostic(row)) {
    console.log(formatMediaDiagnosticLog(row));
  }
  sendMediaDiagnostics();
}

function shouldPrintMediaDiagnostic(row) {
  const key = [
    row.provider,
    row.mediaKey || row.title || row.url,
    row.target
  ].join("|");
  const watchedBucket = Math.floor(row.watchedSeconds / 30);
  const progressBucket = Math.floor(row.progress / 10);
  const completedBucket = row.progress >= COMPLETED_PROGRESS_PERCENT ? "completed" : "open";
  const state = {
    status: row.status,
    favorite: row.favorite,
    continueVisible: row.continueVisible,
    watchedBucket,
    progressBucket,
    completedBucket
  };
  const previous = mediaConsoleLogState.get(key);
  mediaConsoleLogState.set(key, state);

  if (!previous) return true;
  return previous.status !== state.status
    || previous.favorite !== state.favorite
    || previous.continueVisible !== state.continueVisible
    || previous.watchedBucket !== state.watchedBucket
    || previous.progressBucket !== state.progressBucket
    || previous.completedBucket !== state.completedBucket;
}

function formatMediaDiagnosticLog(row) {
  const parts = [
    `[ELFIX MEDIA] ${row.time}`,
    row.provider,
    row.status.toUpperCase(),
    row.mediaKey ? `media=${row.mediaKey}` : "",
    row.target === "unknown" ? "" : row.target,
    row.message,
    `played=${row.watchedSeconds}s`,
    row.duration > 0 ? `time=${row.currentTime}s/${row.duration}s` : "time=unbekannt",
    `progress=${row.progress}%`,
    row.favorite ? "watchlist=ja" : "watchlist=nein",
    row.continueVisible ? "weiterschauen=ja" : "weiterschauen=nein"
  ];
  return parts.filter(Boolean).join(" | ");
}

function sendMediaDiagnostics() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("media:diagnostics", mediaDiagnostics.slice(-120).reverse());
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Was die Wiedergabe wirklich braucht - und sonst nichts.
//
// Frueher stand hier istWiedergabeAnfrage(): "kommt es von VOE, Filemoon,
// StreamWish und so weiter, ist es Wiedergabe" - und die Anfrage lief komplett
// am Filter vorbei. Genau darueber kamen die Popunder-Skripte und die
// Werbenetze herein, denn die liegen auf denselben Hostern.
//
// Jetzt wird unterschieden. Freigegeben wird nur, was ein Player wirklich
// laedt: das Manifest, die Segmente, die Mediendatei, dazu der eine Rahmen,
// mit dem der Anbieter den Hoster einbettet. Ein Skript, ein XHR an ein
// Werbenetz oder ein zweites Iframe im Hosterrahmen bekommt keine Freigabe -
// das prueft tsurlfilter, auch wenn es von voe.sx kommt.
const MEDIEN_ENDUNGEN = /\.(m3u8|mpd|m4s|ts|mp4|m4v|webm|mkv|mov|m4a|aac|mp3|opus|vtt|srt|ass|key)(\?|$|#)/i;
const MEDIEN_PFADE = /\/(hls\d?|dash|manifest|playlist|segment|chunk|videoplayback|get_video|getvid|engine\/hls)/i;
// Nur diese Typen koennen ueberhaupt Medien sein. Ein "script" ist nie ein
// Segment, auch wenn die Adresse auf .ts endet - Typescript-Dateien heissen
// genauso.
const MEDIEN_TYPEN = ["media", "xhr", "other", "object"];

// Was im Player-Rahmen nicht fehlen darf, sondern ersetzt gehoert.
//
// AdGuard fuehrt fuer voe.sx die Regel
//
//   ||imasdk.googleapis.com/js/sdkloader/ima3.js$script,redirect=google-ima3
//
// also: nicht abweisen, sondern eine Attrappe ausliefern. Der Grund steht im
// Verhalten des Players - er fragt nach google.ima, und findet er nichts,
// haelt er das fuer einen Werbeblocker und spielt nicht.
//
// Diese Regel nennt ihre Wirte namentlich, und genau daran ist sie
// vorbeigelaufen: VOE liefert seinen Player laengst nicht mehr von voe.sx,
// sondern von taeglich wechselnden Adressen. Gemessen am 24.08.2026 lief der
// deutsche Stream bei Filmo ueber tracylocalschool.com - dort greift die
// Regel nicht, das SDK wurde hart geblockt, und im Rahmen stand "Werbeblocker
// sind auf VOE nicht erlaubt".
//
// Deshalb wird dieselbe Neutralisierung hier auch dann angewandt, wenn die
// Liste den Wirt nicht kennt - aber nur im eingebetteten Player-Rahmen und
// nur fuer diese eine Datei. Das ist keine Freigabe: geladen wird nicht das
// SDK, sondern AdGuards Attrappe, und die kann keine Werbung zeigen. Alles
// andere - Popunder, Umleitungen, Werbeskripte, Tracker - faellt wie zuvor.
// Die Attrappen, die ein Player-Rahmen braucht, damit er ueberhaupt spielt.
//
// Nur eine bisher, und sie ist der ganze gemeldete Fehler: das IMA-SDK von
// Google. VOEs Player fragt nach google.ima; findet er es nicht, haelt er
// das fuer einen Werbeblocker und zeigt "Werbeblocker sind auf VOE nicht
// erlaubt" statt des Films. Belegt am 24.08.2026 bei Filmo: mit
// eingespielter Attrappe laeuft derselbe Stream sofort (1:21:27, die
// Laufzeit des Films), ohne sie steht die Warnung.
//
// Das SDK selbst bleibt geblockt - hier wird nichts freigegeben. Die
// Attrappe stammt von AdGuard und kann keine Werbung zeigen; sie beantwortet
// nur die Frage, ob es sie gibt.
const PLAYER_ATTRAPPEN = ["google-ima3"];

function wiedergabeAusnahme(url, provider, resourceType, quelle) {
  // Chromium kennzeichnet selbst, was ein <video> oder <audio> laedt. Das ist
  // die verlaesslichste Angabe, die es hier gibt - vor jeder Adressenraterei.
  if (resourceType === "media") return "MEDIA_ALLOWED";

  const zielHost = providerModel.hostFromUrl(url);
  const hosterZiel = isKnownVideoHosterUrl(url);
  const hosterQuelle = Boolean(quelle) && isKnownVideoHosterUrl(quelle);
  const eigenerAnbieter = isProviderFirstParty(zielHost, provider);

  if (MEDIEN_TYPEN.includes(resourceType)
    && (hosterZiel || hosterQuelle || eigenerAnbieter)
    && (MEDIEN_ENDUNGEN.test(url) || MEDIEN_PFADE.test(url))) {
    return "MEDIA_ALLOWED";
  }

  // Der Player-Rahmen selbst: der Anbieter bettet den Hoster ein. Was
  // innerhalb dieses Rahmens nachgeladen wird, laeuft wieder ganz normal durch
  // den Filter - die Freigabe gilt nur fuer den Rahmen.
  if (resourceType === "subFrame" && hosterZiel && isProviderFirstParty(providerModel.hostFromUrl(quelle || ""), provider)) {
    return "PLAYER_ALLOWED";
  }

  return "";
}

// Aus welchem Dokument kommt diese Anfrage? Ohne diese Angabe kann keine
// Regel mit $third-party oder $domain= richtig greifen - und genau die
// trennen auf einer Hosterseite die Wiedergabe von der Werbung.
function frameQuelle(details) {
  try {
    const rahmen = details.frame;
    if (rahmen && typeof rahmen.url === "string" && rahmen.url.startsWith("http")) return rahmen.url;
  } catch {
    // Ein Frame, der waehrend der Anfrage verworfen wird, wirft beim Zugriff.
    // Dann bleibt der Verweis.
  }
  const verweis = String(details.referrer || "");
  return verweis.startsWith("http") ? verweis : "";
}

// Das Urteil ueber eine einzelne Anfrage, mit allem, was ELFIX ueber den
// Anbieter weiss. Die Reihenfolge ist die eigentliche Aussage dieser Funktion:
//
//   1. Verifizierung  - Cloudflare und Captchas gehen immer vor
//   2. Ausnahmeliste  - was von Hand freigegeben wurde
//   3. Anbieterdomain - die Seite, auf der man gerade ist
//   4. tsurlfilter    - die eigentliche Entscheidung
//   5. Wiedergabe     - rettet nur noch das, was der Filter fallen liesse
//
// Punkt 5 kam frueher vor Punkt 4. Das war der Fehler: der Hoster-Bypass lief
// vor dem Filter und hat ihn damit fuer alles von diesem Host ausgehebelt.
function adblockUrteil(details, provider, einbettung) {
  const url = String(details.url || "");
  const resourceType = String(details.resourceType || "other");
  if (!providerModel.isHttpUrl(url)) return { block: false };

  if (isChallengeOrVerificationUrl(url, provider) || istCaptchaHost(url)) {
    return { block: false, kategorie: "CAPTCHA_ALLOWED" };
  }

  let hostname;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return { block: false };
  }

  if (isWhitelisted(hostname, settings.adblock.whitelist)) {
    return { block: false, kategorie: "FILTER_EXCEPTION", rule: "Ausnahmeliste" };
  }
  if (isProviderFirstParty(hostname, provider)) return { block: false };

  const quelle = frameQuelle(details);
  const filterTyp = resourceType === "mainFrame" && einbettung === url ? "subFrame" : resourceType;
  const urteil = adblock.matchRequest({ url, resourceType: filterTyp, sourceUrl: quelle });

  if (!urteil.block) {
    if (urteil.allowlist) {
      return { block: false, kategorie: "FILTER_EXCEPTION", rule: urteil.rule };
    }
    return { block: false };
  }

  // Der Schalter "Tracking-Schutz" soll etwas tun, ohne dass dafuer die Engine
  // neu gebaut werden muss: steht er aus, faellt genau das weg, was allein aus
  // der Tracking-Liste kommt. Werbung aus den anderen Listen bleibt geblockt.
  if (!settings.adblock.trackingProtection && Number(urteil.listId) === TRACKING_LISTEN_ID) {
    return { block: false, kategorie: "FILTER_EXCEPTION", rule: urteil.rule };
  }

  const ausnahme = wiedergabeAusnahme(url, provider, resourceType, quelle);
  if (ausnahme) return { block: false, kategorie: ausnahme, rule: urteil.rule };

  return { block: true, rule: urteil.rule, kategorie: blockKategorie(resourceType, urteil) };
}

function blockKategorie(resourceType, urteil) {
  if (Number(urteil.listId) === TRACKING_LISTEN_ID) return "TRACKER_BLOCKED";
  if (resourceType === "script") return "SCRIPT_BLOCKED";
  if (["ping", "cspReport"].includes(resourceType)) return "TRACKER_BLOCKED";
  return "NETWORK_RULE";
}

// ---------------------------------------------------------------------------
// Kosmetisches Filtern
//
// tsurlfilter sagt, welche Selektoren auf dieser Seite verborgen gehoeren.
// Eine Browsererweiterung haette dafuer Content Scripts; Electron hat
// frame.executeJavaScript(). Diese Haelfte bringt das eine ins andere.
//
// Eingespielt wird in jeden Rahmen einzeln: das Hauptdokument des Anbieters
// hat andere Regeln als der eingebettete Hosterrahmen, und das Gewinnspiel
// sitzt meistens im zweiten.
// ---------------------------------------------------------------------------

// Was fuer eine Adresse schon berechnet wurde. Der Aufruf kostet rund vier
// Millisekunden - fuer jeden Rahmen und jedes dom-ready neu waere das spuerbar.
const kosmetikStand = new Map();
const KOSMETIK_STAND_MAX = 40;

function kosmetikFuerAdresse(url, generisch = true) {
  // Die Wahl gehoert in den Schluessel: dieselbe Adresse kann als
  // Hauptdokument die vollen Regeln bekommen und als eingebetteter
  // Player-Rahmen nur die spezifischen.
  const schluessel = (generisch ? "voll:" : "eng:") + url;
  const vorhanden = kosmetikStand.get(schluessel);
  if (vorhanden) return vorhanden;
  const daten = adblock.kosmetik(url, { generisch });
  const eintrag = {
    css: kosmetik.stilAusSelektoren(daten.stile),
    skripte: daten.skripte,
    selektoren: daten.stile.length
  };
  if (kosmetikStand.size > KOSMETIK_STAND_MAX) kosmetikStand.clear();
  kosmetikStand.set(schluessel, eintrag);
  return eintrag;
}

// Ist das der Rahmen, in dem der Hoster seinen Player zeigt?
//
// Nicht am Namen festgemacht - VOE wechselt seine Adressen taeglich, und
// gemessen am 24.08.2026 lief der deutsche Stream von Filmo ueber
// tracylocalschool.com. Kein Wort darin verraet einen Videohoster, und eine
// Liste solcher Wegwerf-Wirte waere schon beim Aufschreiben veraltet.
//
// Woran es sich stattdessen erkennen laesst: ein Rahmen, der nicht das
// Hauptdokument ist und nicht zum Anbieter gehoert. Das ist genau die
// Stelle, an der ein Anbieter einen fremden Player einbettet - dieselbe
// Unterscheidung, die wiedergabeAusnahme() fuer PLAYER_ALLOWED trifft.
function istFremderPlayerRahmen(provider, url, istHauptrahmen) {
  if (istHauptrahmen !== false) return false;
  return !isProviderFirstParty(providerModel.hostFromUrl(url), provider);
}

function rahmenFinden(view, istHauptrahmen, prozessId, rahmenId) {
  try {
    if (Number.isInteger(prozessId) && Number.isInteger(rahmenId)) {
      const treffer = webFrameMain.fromId(prozessId, rahmenId);
      if (treffer) return treffer;
    }
  } catch {
    // Ein Rahmen, der beim Nachschlagen schon wieder weg ist.
  }
  try {
    return istHauptrahmen === false ? null : view.webContents.mainFrame;
  } catch {
    return null;
  }
}

// Ein Rahmen kann zwischen Nachschlagen und Aufruf verschwinden - beim
// Folgenwechsel passiert genau das staendig. Electron meldet den Zugriff dann
// als Fehler auf der Konsole, noch bevor das Versprechen entsteht; ohne diese
// Pruefung steht nach jedem Wechsel "Render frame was disposed" im Protokoll.
function rahmenLebt(rahmen) {
  try {
    if (!rahmen || typeof rahmen.executeJavaScript !== "function") return false;
    if (typeof rahmen.isDestroyed === "function" && rahmen.isDestroyed()) return false;
    if (rahmen.detached === true) return false;
    return true;
  } catch {
    return false;
  }
}

function frameAusfuehren(rahmen, script) {
  if (!rahmenLebt(rahmen)) return Promise.resolve(null);
  try {
    return rahmen.executeJavaScript(script, true).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

function kosmetikEinspielen(provider, view, url, istHauptrahmen, prozessId, rahmenId) {
  if (!provider || !settings.adblock?.enabled || provider.adblockEnabled === false) return;
  if (!isLiveView(view) || !providerModel.isHttpUrl(url)) return;

  const host = providerModel.hostFromUrl(url);
  // Wer eine Seite von Hand freigegeben hat, will dort auch nichts verborgen
  // haben - sonst waere die Ausnahmeliste nur eine halbe Ausnahme.
  if (isWhitelisted(host, settings.adblock.whitelist)) return;

  const rahmen = rahmenFinden(view, istHauptrahmen, prozessId, rahmenId);
  if (!rahmen) return;

  // Im Rahmen des Hosters nur die Regeln, die ihn ausdruecklich nennen.
  //
  // Gemeldet war: bei Filmo zeigte der deutsche VOE-Stream "Werbeblocker sind
  // auf VOE nicht erlaubt" statt des Films. Der Netzfilter war unschuldig -
  // im Mitschnitt fiel keine einzige Anfrage an VOE. Es war diese Stelle:
  // in den Player-Rahmen gingen 278 kB generisches Verbergen-CSS, und ein
  // Anti-Adblock-Skript braucht davon nur eine Zeile. Nachgemessen im
  // laufenden Rahmen: ein angelegtes <div class="ad-space"> stand sofort auf
  // display:none - fuer ein solches Skript der Beweis, den es sucht.
  //
  // Weggenommen wird nur die Masse. Der Netzfilter, die Scriptlets gegen
  // Popunder, die Umleitungssperre und die eigene Overlay-Erkennung wirken
  // im Player-Rahmen unveraendert weiter - und die Regeln, die einen
  // Listenautor diesen Wirt namentlich nennen liessen, auch.
  const generisch = !istFremderPlayerRahmen(provider, url, istHauptrahmen);
  const eintrag = kosmetikFuerAdresse(url, generisch);
  // Das Seitenskript zuerst: der Stil und das Ausblenden laufen ueber die
  // Schnittstelle, die es anlegt.
  frameAusfuehren(rahmen, kosmetik.seitenScript()).then(() => {
    if (eintrag.css) frameAusfuehren(rahmen, kosmetik.stilAufrufScript(eintrag.css));
    // Scriptlets sind das schaerfste Werkzeug in den Listen: sie klemmen
    // Popunder-Aufrufe direkt im Javascript der Seite ab. Sie greifen damit
    // aber auch am tiefsten ein, deshalb haengen sie am Popup-Schalter - wer
    // einen kaputten Player vermutet, hat genau eine Stelle zum Abschalten.
    if (!settings.adblock.blockPopups) return;
    for (const code of eintrag.skripte) frameAusfuehren(rahmen, code);
  });
}

// Die Attrappen in den Rahmen des Hosters.
//
// Sie gehoeren hierher und nicht zum Netzfilter: der kann eine Anfrage nur
// durchlassen oder abweisen, und beides ist hier falsch. Durchlassen hiesse
// Werbung; abweisen heisst, dass der Player nicht spielt. Was fehlt, ist ein
// Drittes - eine Antwort, die keine Werbung enthaelt -, und die kommt nicht
// aus dem Netz, sondern aus der Seite.
//
// Eingespielt wird nur in einen eingebetteten fremden Rahmen, also dort, wo
// ein Anbieter einen Player einbettet. Auf der Anbieterseite selbst hat die
// Attrappe nichts zu suchen.
function attrappenEinspielen(provider, view, url, istHauptrahmen, prozessId, rahmenId) {
  if (!provider || !settings.adblock?.enabled || provider.adblockEnabled === false) return;
  if (!isLiveView(view) || !providerModel.isHttpUrl(url)) return;
  if (!istFremderPlayerRahmen(provider, url, istHauptrahmen)) return;
  if (isWhitelisted(providerModel.hostFromUrl(url), settings.adblock.whitelist)) return;

  const rahmen = rahmenFinden(view, istHauptrahmen, prozessId, rahmenId);
  if (!rahmen) return;

  for (const name of PLAYER_ATTRAPPEN) {
    const quelltext = adblock.ersatzInhalt(name);
    if (!quelltext) continue;
    // In einen eigenen Ausdruck gepackt: die Attrappe darf die Seite nicht
    // mit ihren eigenen Namen belegen, und ein Fehler in ihr darf nicht das
    // Einspielen der naechsten verhindern.
    frameAusfuehren(rahmen, `(() => { try { ${quelltext} } catch (fehler) { return String(fehler); } return true; })()`);
  }
}

// Antwort auf eine Meldung aus der Seite.
function kosmetikMeldung(provider, view, rahmen, nachricht) {
  const meldung = kosmetik.meldungLesen(nachricht);
  if (!meldung || meldung.art !== "kandidaten" || !Array.isArray(meldung.daten)) return;
  if (!settings.adblock?.enabled || provider?.adblockEnabled === false) return;

  const ziel = rahmen || rahmenFinden(view, true);
  if (!ziel) return;

  const marken = [];
  for (const kandidat of meldung.daten.slice(0, 6)) {
    const urteil = kosmetik.istWerbeOverlay(kandidat, {
      istWerbeHost: (hostname) => adblock.istWerbeHost(hostname)
    });
    if (!urteil.entfernen) continue;
    marken.push(kandidat.marke);
    logBlockedUrl(
      `${kandidat.tag}${kandidat.id ? "#" + kandidat.id : ""}${kandidat.klassen ? "." + String(kandidat.klassen).trim().split(/\s+/)[0] : ""}`,
      provider,
      `overlay:${urteil.grund}`,
      "overlay",
      "COSMETIC_RULE"
    );
  }
  if (marken.length) frameAusfuehren(ziel, kosmetik.entfernenAufrufScript(marken));
}


function isWhitelisted(hostname, whitelist) {
  return whitelist.some((entry) => {
    const clean = String(entry).trim().replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
    return clean && (hostname === clean || hostname.endsWith(`.${clean}`));
  });
}

function isProviderFirstParty(hostname, provider) {
  if (!provider || !hostname) return false;
  const target = stripWww(hostname);
  const providerHost = stripWww(providerModel.hostFromUrl(provider.startUrl));
  const name = String(provider?.name || "").toLowerCase();
  if (providerHost && (target === providerHost || target.endsWith(`.${providerHost}`))) return true;
  if (name.includes("aniworld")) return target.includes("aniworld");
  if (isStoProviderLike(provider)) return target === "s.to" || target.endsWith(".s.to") || target === providerHost;
  if (name.includes("filmo")) return target.includes("filmo");
  return false;
}

function isKnownAuthHost(url) {
  const authHosts = [
    "accounts.google.com",
    "appleid.apple.com",
    "login.microsoftonline.com",
    "login.live.com",
    "facebook.com",
    "www.facebook.com",
    "challenges.cloudflare.com",
    "hcaptcha.com",
    "recaptcha.net"
  ];
  const host = providerModel.hostFromUrl(url);
  return authHosts.some((item) => host === item || host.endsWith(`.${item}`));
}
