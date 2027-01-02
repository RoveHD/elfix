const { contextBridge, ipcRenderer } = require("electron");
// Der kanonische Schluessel eines Werks. Die Oberflaeche braucht ihn beim
// Zeichnen und kann kein Modul laden; ihn dort abzuschreiben waere die fuenfte
// Antwort auf "welcher Titel ist das?" gewesen - und genau davon kamen die
// doppelten Watchlist-Eintraege. Also geht die eine Antwort hier hinaus.
const watchlist = require("./watchlist");

contextBridge.exposeInMainWorld("streamingBrowser", {
  init: () => ipcRenderer.invoke("app:init"),
  showHome: () => ipcRenderer.invoke("app:show-home"),
  setBrowserBounds: (bounds) => ipcRenderer.invoke("layout:set-browser-bounds", bounds),
  setSettingsOpen: (isOpen) => ipcRenderer.invoke("settings:set-open", isOpen),
  setShellOpen: (isOpen) => ipcRenderer.invoke("shell:set-open", isOpen),
  openProvider: (id) => ipcRenderer.invoke("provider:open", id),
  /**
   * Die Anbieterseite als Seite - nicht als Werkbank.
   *
   * Im Direktbetrieb bleibt sie sonst im Hintergrund: ELFIX zeigt dann seine
   * eigene Oberflaeche, weil die fuer Startseite, Katalog und Suche besser
   * ist. Wer die Seite selbst will - zum Anmelden, zum Stoebern, zum
   * Durchlaufen einer Abfrage -, kommt damit nirgends hin. Dieser Weg zeigt
   * sie.
   */
  openProviderPage: (id) => ipcRenderer.invoke("provider:open-page", id),
  openProviderSearch: (id, query) => ipcRenderer.invoke("provider:search", id, query),
  openProviderUrl: (id, url) => ipcRenderer.invoke("provider:navigate", id, url),
  searchAll: (query, requestId) => ipcRenderer.invoke("search:all", query, requestId),
  onSearchProgress: (callback) => {
    const handler = (_event, progress) => callback(progress);
    ipcRenderer.on("search:progress", handler);
    return () => ipcRenderer.removeListener("search:progress", handler);
  },
  cancelSearch: () => ipcRenderer.invoke("search:cancel"),
  /** Vorschlaege beim Tippen - Titel, Art, Jahr und wo es zu sehen ist. */
  searchSuggestions: (frage) => ipcRenderer.invoke("search:vorschlaege", String(frage || "")),
  searchArtwork: (treffer) => ipcRenderer.invoke("search:artwork", treffer),
  loadCalendar: (refresh = false) => ipcRenderer.invoke("calendar:load", refresh),
  getRecommendations: (options = {}) => ipcRenderer.invoke("discover:recommendations", options),
  getPersonalRecommendations: (options = {}) => ipcRenderer.invoke("discover:personal", options),
  automatDrehen: (wunsch = {}) => ipcRenderer.invoke("automat:drehen", wunsch),
  onPersonalUpdated: (callback) => ipcRenderer.on("discover:personal-updated", () => callback()),
  getPersonalPage: (options = {}) => ipcRenderer.invoke("discover:personal-page", options),
  getRoomQueue: (room, mode) => ipcRenderer.invoke("watchparty:queue", room, mode),
  roomQueueCommand: (room, mode, command, payload) => ipcRenderer.invoke("watchparty:queue-command", room, mode, command, payload),
  onRoomQueue: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on("watchparty:queue-state", handler);
    return () => ipcRenderer.removeListener("watchparty:queue-state", handler);
  },
  getWatchpartyStatus: () => ipcRenderer.invoke("watchparty:status"),
  getWatchpartyItems: () => ipcRenderer.invoke("watchparty:items"),
  openWatchpartyItem: (key, room) => ipcRenderer.invoke("watchparty:open", key, room),
  getWatchpartyRooms: () => ipcRenderer.invoke("watchparty:rooms"),
  openVoiceChat: (room = "") => ipcRenderer.invoke("watchparty:voice-open", String(room)),
  openVoiceSettings: () => ipcRenderer.invoke("watchparty:voice-settings"),
  // Die Statusseite des Relays im richtigen Browser. Ohne Adresse von hier -
  // sie steht in den Einstellungen und wird drueben gebildet.
  openRelayStatus: () => ipcRenderer.invoke("watchparty:statusseite"),
  shareCurrentToWatchparty: (room, punkt) => ipcRenderer.invoke("watchparty:share-current", room, punkt),
  enterWatchparty: (key, room) => ipcRenderer.invoke("watchparty:enter", key, room),
  leaveWatchparty: (key, room) => ipcRenderer.invoke("watchparty:leave", key, room),
  removeFromWatchparty: (key, room) => ipcRenderer.invoke("watchparty:remove", key, room),
  toggleWatchpartyLive: (key, an, room) => ipcRenderer.invoke("watchparty:live-toggle", key, an, room),
  chooseWatchpartyRoom: (rooms, punkt) => ipcRenderer.invoke("watchparty:choose-room", rooms, punkt),
  switchWatchpartyContext: (punkt) => ipcRenderer.invoke("watchparty:switch-context", punkt),
  resyncWatchparty: (key, room) => ipcRenderer.invoke("watchparty:resync", key, room),
  kickFromWatchparty: (key, memberId, room) => ipcRenderer.invoke("watchparty:kick", key, memberId, room),
  getWatchpartyVerlauf: (key, room) => ipcRenderer.invoke("watchparty:verlauf", key, room),
  onWatchpartyState: (callback) => ipcRenderer.on("watchparty:state", (_event, state) => callback(state)),
  // Meine Geraete: der Abgleich zwischen den Geraeten einer Person.
  getGeraeteStatus: () => ipcRenderer.invoke("geraete:status"),
  // Der Hochrechner: dieser PC rechnet Anime fuer den Fernseher hoch.
  getHochrechnerStatus: () => ipcRenderer.invoke("hochrechner:status"),
  setHochrechner: (an) => ipcRenderer.invoke("hochrechner:schalten", Boolean(an)),
  setHochrechnerHintergrund: (an) => ipcRenderer.invoke("hochrechner:hintergrund", Boolean(an)),
  setHochrechnerVerfahren: (wahl) => ipcRenderer.invoke("hochrechner:verfahren", wahl),
  onHochrechnerStatus: (callback) => ipcRenderer.on("hochrechner:status", (_event, status) => callback(status)),
  createGeraeteSchluessel: () => ipcRenderer.invoke("geraete:schluessel-erzeugen"),
  setGeraeteSchluessel: (wert) => ipcRenderer.invoke("geraete:schluessel-setzen", wert),
  disconnectGeraete: () => ipcRenderer.invoke("geraete:trennen"),
  syncGeraeteNow: () => ipcRenderer.invoke("geraete:jetzt-abgleichen"),
  // Profile und Freunde. Jede Aktion antwortet mit { ok, text, stand }.
  profilStand: () => ipcRenderer.invoke("profil:stand"),
  profilAnlegen: (wunsch, pin) => ipcRenderer.invoke("profil:anlegen", wunsch, pin),
  profilAendern: (id, neu, pin) => ipcRenderer.invoke("profil:aendern", id, neu, pin),
  profilSchutz: (id, wunsch, pin) => ipcRenderer.invoke("profil:schutz", id, wunsch, pin),
  profilZeitMehr: (minuten, pin) => ipcRenderer.invoke("profil:zeitmehr", minuten, pin),
  profilGast: (pin) => ipcRenderer.invoke("profil:gast", pin),
  profilFragen: (an, pin) => ipcRenderer.invoke("profil:fragen", an, pin),
  profilSperren: () => ipcRenderer.invoke("profil:sperren"),
  profilDabei: (id, an) => ipcRenderer.invoke("profil:dabei", id, an),
  profilTitelGeben: (favoriteId, id) => ipcRenderer.invoke("profil:titel-geben", favoriteId, id),
  profilBildHolen: (favoriteId) => ipcRenderer.invoke("profil:bild-holen", favoriteId),
  profilLinkAbholen: () => ipcRenderer.invoke("profil:link-abholen"),
  freundeVergleichen: (an) => ipcRenderer.invoke("freunde:vergleichen", an),
  freundeNotiz: (id, felder) => ipcRenderer.invoke("freunde:notiz", id, felder),
  freundeVerstecken: (titel, an) => ipcRenderer.invoke("freunde:verstecken", titel, an),
  freundeMitschauen: (id) => ipcRenderer.invoke("freunde:mitschauen", id),
  freundeMitantwort: (id, ja) => ipcRenderer.invoke("freunde:mitantwort", id, ja),
  freundeSchreiben: (id, text) => ipcRenderer.invoke("freunde:schreiben", id, text),
  freundeEmpfehlen: (id, was, text) => ipcRenderer.invoke("freunde:empfehlen", id, was, text),
  freundeReagieren: (id, folge, zeichen, text) => ipcRenderer.invoke("freunde:reagieren", id, folge, zeichen, text),
  freundeEmpfehlungNehmen: (id, nachricht, ansehen) => ipcRenderer.invoke("freunde:empfehlung-nehmen", id, nachricht, ansehen),
  freundeTitelwahl: () => ipcRenderer.invoke("freunde:titelwahl"),
  freundeVerabreden: (id, was) => ipcRenderer.invoke("freunde:verabreden", id, was),
  freundeTermin: (id, termin, ja) => ipcRenderer.invoke("freunde:termin", id, termin, ja),
  freundeTerminStarten: (id, termin) => ipcRenderer.invoke("freunde:termin-starten", id, termin),
  freundeTerminWarten: () => ipcRenderer.invoke("freunde:termin-warten"),
  onFreundeTermin: (callback) => ipcRenderer.on("freunde:termin", (_event, termin) => callback(termin)),
  freundeAussuchen: (id, weiter) => ipcRenderer.invoke("freunde:aussuchen", id, weiter),
  freundeWischen: (id, runde, nr, ja) => ipcRenderer.invoke("freunde:wischen", id, runde, nr, ja),
  freundeTrefferNehmen: (id, runde, nr, was) => ipcRenderer.invoke("freunde:treffer-nehmen", id, runde, nr, was),
  freundeSeite: (id) => ipcRenderer.invoke("freunde:seite", id),
  erfolgeWaehlen: (wahl) => ipcRenderer.invoke("erfolge:waehlen", wahl),
  onErfolge: (callback) => ipcRenderer.on("erfolge:neu", (_event, meldungen) => callback(meldungen)),
  freundeUebersicht: () => ipcRenderer.invoke("freunde:uebersicht"),
  freundeLink: () => ipcRenderer.invoke("freunde:link"),
  textKopieren: (text) => ipcRenderer.invoke("ablage:kopieren", text),
  profilLoeschen: (id, pin) => ipcRenderer.invoke("profil:loeschen", id, pin),
  profilWechseln: (id, pin) => ipcRenderer.invoke("profil:wechseln", id, pin),
  freundeSchalten: (an) => ipcRenderer.invoke("freunde:schalten", an),
  freundeTeilen: (an) => ipcRenderer.invoke("freunde:teilen", an),
  freundeAuftrag: (art, wert) => ipcRenderer.invoke("freunde:auftrag", art, wert),
  freundeLoeschen: () => ipcRenderer.invoke("freunde:loeschen"),
  freundeEinladen: (id, raum) => ipcRenderer.invoke("freunde:einladen", id, raum),
  freundeEinladung: (id, annehmen) => ipcRenderer.invoke("freunde:einladung", id, annehmen),
  onProfilZu: (callback) => ipcRenderer.on("profil:zu", () => callback()),
  onProfilStand: (callback) => ipcRenderer.on("profil:stand", (_event, stand) => callback(stand)),
  onProfilOeffnen: (callback) => ipcRenderer.on("profil:oeffnen", (_event, wunsch) => callback(wunsch || {})),
  onGeraeteState: (callback) => ipcRenderer.on("geraete:state", (_event, state) => callback(state)),
  onWatchpartyItems: (callback) => ipcRenderer.on("watchparty:items", (_event, items) => callback(items)),
  chooseWatchpartyMember: (kandidaten, punkt) => ipcRenderer.invoke("watchparty:choose-member", kandidaten, punkt),
  handoverWatchpartyHost: (key, memberId, room) => ipcRenderer.invoke("watchparty:handover", key, memberId, room),
  onWatchpartyLive: (callback) => ipcRenderer.on("watchparty:live", (_event, info) => callback(info)),
  onWatchpartyWatchstate: (callback) => ipcRenderer.on("watchparty:watchstate", (_event, info) => callback(info)),
  // Die YouTube-Watchparty. Eigener Modus, eigene Kanaele - nichts davon geht
  // durch die Steuerung der Watchparty fuer Serien.
  getYoutubePartyStatus: () => ipcRenderer.invoke("youtubeparty:status"),
  setYoutubePartyRoom: (room) => ipcRenderer.invoke("youtubeparty:set-room", room),
  resyncYoutubeParty: () => ipcRenderer.invoke("youtubeparty:resync"),
  switchYoutubePartyContext: (punkt) => ipcRenderer.invoke("youtubeparty:switch-context", punkt),
  openYoutubeParty: () => ipcRenderer.invoke("youtubeparty:open"),
  onYoutubePartyState: (callback) => ipcRenderer.on("youtubeparty:state", (_event, state) => callback(state)),
  navigate: (input) => ipcRenderer.invoke("browser:navigate", input),
  browserCommand: (command) => ipcRenderer.invoke("browser:command", command),
  toggleCurrentFavorite: () => ipcRenderer.invoke("favorites:toggle-current"),
  removeFavorite: (id) => ipcRenderer.invoke("favorites:remove", id),
  // Rein rechnend, ohne Hauptprozess: Titel, Adresse und Art hinein, der
  // Schluessel heraus.
  werkSchluessel: (titel, url, art) => watchlist.werkSchluessel(titel, url, art),
  removeFromLibrary: (id) => ipcRenderer.invoke("library:remove", id),
  // Von vorn ansehen, ohne die Mediathek zu verlassen.
  rewatchFromStart: (id, optionen) => ipcRenderer.invoke("library:rewatch", id, optionen || {}),
  // Fuer den Verlaufs-Kasten: laeuft die Serie noch, und wann kommt die
  // naechste Folge. Steht nirgends in der eigenen Ablage.
  getLibraryMetadata: (id) => ipcRenderer.invoke("library:metadata", id),
  getHeroMetadata: (id) => ipcRenderer.invoke("home:hero-metadata", id),
  getTrailer: (titel, url) => ipcRenderer.invoke("titel:trailer", titel, url),
  getRelayStatus: () => ipcRenderer.invoke("relay:status"),
  clearNewEpisodeHint: (id) => ipcRenderer.invoke("favorites:clear-new", id),
  markFavoriteCompleted: (id) => ipcRenderer.invoke("favorites:mark-completed", id),
  setFavoriteWatchlist: (id, wert) => ipcRenderer.invoke("favorites:set-watchlist", id, wert),
  setFavoriteImage: (id, dataUrl, crop) => ipcRenderer.invoke("favorites:set-image", id, dataUrl, crop),
  setFavoriteImageCrop: (id, crop) => ipcRenderer.invoke("favorites:set-image-crop", id, crop),
  addSearchResultToWatchlist: (treffer) => ipcRenderer.invoke("favorites:add-result", treffer),
  reorderLibrary: (ids) => ipcRenderer.invoke("library:reorder", ids),
  hideFromContinue: (id) => ipcRenderer.invoke("continue:hide", id),
  clearHistory: () => ipcRenderer.invoke("history:clear"),
  openFavorite: (id, options = {}) => ipcRenderer.invoke("favorites:open", id, options),
  getFavoriteEpisodes: (id, staffelUrl = "") => ipcRenderer.invoke("favorites:folgen", id, String(staffelUrl || "")),
  openFavoriteEpisode: (id, adresse) => ipcRenderer.invoke("favorites:open-folge", id, String(adresse || "")),
  repairFavoriteThumbnail: (id, force = false) => ipcRenderer.invoke("favorites:repair-thumbnail", id, force),
  getReview: (jahr) => ipcRenderer.invoke("review:data", jahr),
  getWrapped: (jahr) => ipcRenderer.invoke("wrapped:status", jahr),
  getWrappedJahre: () => ipcRenderer.invoke("wrapped:jahre"),
  getWrappedReihenfolge: (schluessel, jahr) =>
    ipcRenderer.invoke("wrapped:reihenfolge", schluessel, jahr),
  getWrappedOpening: (titel, gattung) =>
    ipcRenderer.invoke("wrapped:opening", titel, gattung),
  markWrappedSeen: (jahr) => ipcRenderer.invoke("wrapped:gesehen", jahr),
  setWrappedOpen: (offen) => ipcRenderer.invoke("wrapped:set-open", offen),
  saveWrappedImage: (rechteck, jahr) => ipcRenderer.invoke("wrapped:bild-speichern", rechteck, jahr),
  wrappedPartyOpen: (room, jahr) => ipcRenderer.invoke("wrapped-party:oeffnen", String(room || ""), Number(jahr) || 0),
  wrappedPartyShare: (jahr) => ipcRenderer.invoke("wrapped-party:teilen", Number(jahr) || 0),
  wrappedPartyWithdraw: () => ipcRenderer.invoke("wrapped-party:zurueckziehen"),
  wrappedPartyGoto: (stelle) => ipcRenderer.invoke("wrapped-party:stelle", Number(stelle) || 0),
  onWrappedParty: (callback) => {
    const listener = (_event, stand) => callback(stand);
    ipcRenderer.on("wrapped-party:stand", listener);
    return () => ipcRenderer.removeListener("wrapped-party:stand", listener);
  },
  saveProviders: (providers) => ipcRenderer.invoke("provider:save-all", providers),
  // Der Anbieter hat eine neue Adresse - der Wirt wird in allen Eintraegen
  // ersetzt.
  relocateProvider: (id, adresse) => ipcRenderer.invoke("provider:relocate", id, adresse),
  getFassungenStand: () => ipcRenderer.invoke("fassungen:stand"),
  forgetFassungen: () => ipcRenderer.invoke("fassungen:vergessen"),
  // Das Handy als Fernbedienung.
  getFernStatus: () => ipcRenderer.invoke("fern:status"),
  getFernQr: () => ipcRenderer.invoke("fern:qr"),
  enableFern: () => ipcRenderer.invoke("fern:einschalten"),
  disableFern: () => ipcRenderer.invoke("fern:ausschalten"),
  newFernCode: () => ipcRenderer.invoke("fern:neuer-code"),
  onFernState: (callback) => ipcRenderer.on("fern:state", (_event, state) => callback(state)),
  providerContextMenu: (name, punkt) => ipcRenderer.invoke("provider:context-menu", name, punkt),
  providerCloudflare: (providerId) => ipcRenderer.invoke("provider:cloudflare", providerId),
  sprachsucheKnopf: () => ipcRenderer.invoke("sprachsuche:knopf"),
  sprachsucheAbbrechen: () => ipcRenderer.invoke("sprachsuche:abbrechen"),
  // Ein Klick in die Treffer, die "Hey Elfix" zur Auswahl angeboten hat (1..n).
  sprachsucheWaehlen: (nummer) => ipcRenderer.invoke("sprachsuche:waehlen", Number(nummer)),
  onSprachsuche: (callback) => ipcRenderer.on("sprachsuche:ereignis", (_event, ereignis) => callback(ereignis)),
  // "Hey ELFIX" mit lokaler KI (Einstellungsseite).
  assistentStand: () => ipcRenderer.invoke("assistent:stand"),
  assistentHerunterladen: () => ipcRenderer.invoke("assistent:herunterladen"),
  assistentAbbrechen: () => ipcRenderer.invoke("assistent:abbrechen"),
  assistentLoeschen: () => ipcRenderer.invoke("assistent:loeschen"),
  assistentGeraete: () => ipcRenderer.invoke("assistent:geraete"),
  assistentRessourcen: () => ipcRenderer.invoke("assistent:ressourcen"),
  assistentStarten: () => ipcRenderer.invoke("assistent:starten"),
  assistentBeenden: () => ipcRenderer.invoke("assistent:beenden"),
  assistentTesten: (satz) => ipcRenderer.invoke("assistent:testen", String(satz || "")),
  assistentSagen: (satz, chat) => ipcRenderer.invoke("assistent:sagen", String(satz || ""), chat === true),
  assistentVergessen: () => ipcRenderer.invoke("assistent:vergessen"),
  assistentGedaechtnis: () => ipcRenderer.invoke("assistent:gedaechtnis"),
  assistentMikrofone: () => ipcRenderer.invoke("assistent:mikrofone"),
  onAssistentStand: (callback) => ipcRenderer.on("assistent:stand", (_event, stand) => callback(stand)),
  assistentAsrStand: () => ipcRenderer.invoke("assistent:asr-stand"),
  assistentAsrLaden: () => ipcRenderer.invoke("assistent:asr-laden"),
  assistentAsrAbbrechen: () => ipcRenderer.invoke("assistent:asr-abbrechen"),
  assistentAsrLoeschen: () => ipcRenderer.invoke("assistent:asr-loeschen"),
  onAssistentAsrStand: (callback) => ipcRenderer.on("assistent:asr-stand", (_event, stand) => callback(stand)),
  assistentStimmeStand: () => ipcRenderer.invoke("assistent:stimme-stand"),
  assistentStimmeLaden: () => ipcRenderer.invoke("assistent:stimme-laden"),
  assistentStimmeAbbrechen: () => ipcRenderer.invoke("assistent:stimme-abbrechen"),
  assistentStimmeLoeschen: () => ipcRenderer.invoke("assistent:stimme-loeschen"),
  assistentStimmeProbe: (tempo) => ipcRenderer.invoke("assistent:stimme-probe", Number(tempo) || 1.1),
  onAssistentStimmeStand: (callback) => ipcRenderer.on("assistent:stimme-stand", (_event, stand) => callback(stand)),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  getVideoUpscalingStatus: () => ipcRenderer.invoke("settings:video-upscaling-status"),
  openRtxVideoLicense: () => ipcRenderer.invoke("settings:rtx-license-open"),
  onVideoUpscalingStatus: (callback) => ipcRenderer.on("settings:video-upscaling-status", (_event, status) => callback(status)),
  saveAppearance: (appearance) => ipcRenderer.invoke("settings:appearance-save", appearance),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  updateFilters: () => ipcRenderer.invoke("adblock:update-filters"),
  getBlocked: () => ipcRenderer.invoke("adblock:blocked"),
  getMediaDiagnostics: () => ipcRenderer.invoke("media:diagnostics"),
  clearCache: () => ipcRenderer.invoke("data:clear-cache"),
  openDataFolder: () => ipcRenderer.invoke("data:open-folder"),
  // Protokoll, Media-Diagnose und Raumverlauf als eine Textdatei.
  exportFehlerbericht: () => ipcRenderer.invoke("diagnose:fehlerbericht"),
  openHelpIssues: () => ipcRenderer.invoke("help:open-issues"),
  // Der Ausweg aus dem Trailer-Rahmen: nur die Kennung des Videos, die
  // Adresse baut der Hauptprozess.
  openTrailerExtern: (schluessel) => ipcRenderer.invoke("titel:trailer-extern", schluessel),
  // Die Adresse hinter dem Hoster zur gerade offenen Folge. Eine Auskunft:
  // sie spielt nichts ab, sie sagt, ob es etwas abzuspielen gibt.
  getDirektQuelle: () => ipcRenderer.invoke("direkt:quelle"),
  // Und dasselbe, aber mit Folgen: aufloesen und im eigenen Player abspielen.
  startDirekt: () => ipcRenderer.invoke("direkt:starten"),
  stopDirekt: () => ipcRenderer.invoke("direkt:beenden"),
  exportBackup: () => ipcRenderer.invoke("data:backup-export"),
  importBackup: () => ipcRenderer.invoke("data:backup-import"),
  resetData: () => ipcRenderer.invoke("data:confirm-reset"),
  // Der Direktbetrieb schickt die Oberflaeche zurueck auf die Startseite: hinter
  // dem geschlossenen Player liegt keine Anbieterseite mehr, die man ansehen
  // koennte.
  onShowHome: (callback) => ipcRenderer.on("app:zeige-start", () => callback()),
  prognosen: () => ipcRenderer.invoke("prognose:lesen"),
  onPrognosen: (callback) => ipcRenderer.on("prognose:stand", (_event, stand) => callback(stand)),
  onBrowserState: (callback) => ipcRenderer.on("browser:state", (_event, state) => callback(state)),
  onBlocked: (callback) => ipcRenderer.on("adblock:blocked", (_event, items) => callback(items)),
  onMediaDiagnostics: (callback) => ipcRenderer.on("media:diagnostics", (_event, items) => callback(items)),
  onFullscreen: (callback) => ipcRenderer.on("browser:fullscreen", (_event, enabled) => callback(enabled)),
  onUpdateState: (callback) => ipcRenderer.on("updates:state", (_event, state) => callback(state)),
  // Ein Klick auf die Benachrichtigung ueber eine neue Folge. Der Hauptprozess
  // holt das Fenster nach vorn und schickt hierher, um welchen Titel es ging.
  onZeigeFavorit: (callback) => ipcRenderer.on("elfix:zeige-favorit", (_event, id) => callback(id)),
  // Die Einstellungen haben sich ohne Zutun der Oberflaeche geaendert - etwa
  // durch den Autoplay-Schalter in der Anbieterseite.
  onSettingsChanged: (callback) => ipcRenderer.on("settings:changed", (_event, neu) => callback(neu)),
  onToast: (callback) => ipcRenderer.on("app:toast", (_event, message) => callback(message)),
  // Tastenkuerzel. Der Hauptprozess faengt sie ab, weil die Anbieterseite ueber
  // der Oberflaeche liegt und Tastendruecke dort nie hier ankaemen.
  onTastenBefehl: (callback) => ipcRenderer.on("tasten:befehl", (_event, befehl) => callback(befehl)),
  onAutostartDone: (callback) => ipcRenderer.on("app:autostart-done", (_event, info) => callback(info))
});
