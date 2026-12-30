"use strict";

// Verhaltenspruefungen der echten Funktionen: verspätete Antworten, neue
// Hoster-Marken und Videoereignisse lassen sich mit Textsuchen nicht testen.
const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const fortschritt = require("../src/fortschritt");
const direktfolgen = require("../src/direktfolgen");
const beobachtung = require("../src/direktbeobachtung");
const haupt = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
const spieler = fs.readFileSync(path.join(__dirname, "../src/renderer/spieler.js"), "utf8");
const oberflaeche = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8").replace(/\r\n/g, "\n");
const pruefungen = [];
const pruefe = (name, tun) => pruefungen.push({ name, tun });
const still = { log() {} };
function funktion(text, name) {
  const start = text.search(new RegExp(`(?:async )?function ${name}\\(`));
  assert.ok(start >= 0, name);
  return text.slice(start, text.indexOf("\n}", start) + 2);
}
function kontext(werte, namen, text = haupt) {
  // Ausgezogene Main-Funktionen werden isoliert ausgefuehrt. Seit der
  // Geraete-Abgleich auch den lokalen Playerstand erhaelt, ist dies eine
  // weitere Seitengrenze des Harnesses, keine Aufgabe der getesteten Logik.
  const stand = vm.createContext({ console: still, AbortController, AbortSignal, URL,
    folgenadresse: require("../shared/folgenadresse"),
    folgenWerkbaenkeSchliessen() {},
    spielerWiederherstellungAbbrechen() {}, spielerVorbereitungSenden() {}, spielerVorbereitungQuelleBereit() {},
    spielerLadeSchranke: null, spielerVorbereitungsAnzeige: null,
    merkeGeoeffneteFolge() {},
    direktFallbackStarten() { return null; }, direktFallbackErfolg() {},
    spielerMiniAktiv: false, spielerLauf: null, geraeteWiedergabeMelden() {}, spielerCfAbbrechen() {},
    spielerCfVersuche: new Map(), spielerCfErfolgGemeldet: new Set(), spielerCfWeiterhinGemeldet: new Set(), ...werte });
  const dependencies = text === haupt ? ["watchpartyAdresseFuerProvider"] : [];
  vm.runInContext([...dependencies, ...namen].map((name) => funktion(text, name)).join("\n"), stand);
  return stand;
}
function offen() {
  let fertig;
  const antwort = new Promise((resolve) => { fertig = resolve; });
  return { antwort, fertig };
}
const provider = { id: "p" };
const filmA = "https://filmo.example/film/a";
const filmB = "https://filmo.example/film/b";
const folge = (nummer, staffel = 1) => `https://aniworld.to/anime/stream/test/staffel-${staffel}/episode-${nummer}`;
const quelle = { ok: true, quelle: { adresse: "https://cdn.example/v.mp4", typ: "datei" }, stationen: [] };

pruefe("Nach einem Abbruch bleibt keine laufende Quellensuche in der Teilnehmerliste", () => {
  const c = kontext({ vorbereitungKasten: {}, vorbereitungTitel: {}, vorbereitungText: {},
    vorbereitungListe: { replaceChildren() { this.leer = true; } },
    vorbereitungAbbrechen: { dataset: {} }, vorbereitungSchliessen: {}, fehlerKasten: { hidden: true },
    vorbereitungVerstecktFuer: "", rundeWartenZeigen() {}, pufferZeigen() {} }, ["vorbereitungZeigen"], spieler);
  c.vorbereitungZeigen({ phase: "cancelled", recovery: true, members: [{ state: "source-search" }] });
  assert.equal(c.vorbereitungListe.leer, true);
  assert.equal(c.vorbereitungSchliessen.hidden, false);
});

for (const hoster of ["Doodstream", "Filemoon", "Byse"]) {
pruefe(`${hoster} öffnet den signierten Anbieterlink einmal direkt im Player`, async () => {
  const seite = hoster === "Byse" ? "https://filmo.to/movies/test" : folge(5);
  const link = { adresse: hoster === "Byse" ? "https://filmo.to/n/probe" : "https://aniworld.to/r?t=probe", hoster, sprache: "Deutsch" };
  const anbieterVersuch = {};
  const abrufe = [];
  const c = kontext({ isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    direktAufloeserHolen: () => ({ aufloesen: () => assert.fail("zusätzlicher Seitenabruf") }),
    direktQuelleBeobachten: async (_provider, adresse, referer) => {
      abrufe.push([adresse, referer]);
      return quelle;
    }
  }, ["direktQuelleFuerAnsicht"]);
  const ergebnis = await c.direktQuelleFuerAnsicht(provider, {}, { links: [link], seite, anbieterVersuch });
  assert.equal(ergebnis.ok, true);
  assert.deepEqual(abrufe, [[link.adresse, seite]]);
  assert.equal(anbieterVersuch.hosterAktiv, true);
});
}

pruefe("Watchlist-Zähler zählt nur sichtbare Watchlist-Karten mit Hinweis", () => {
  const watchlistBadge = { classList: { toggle(_name, wert) { watchlistBadge.hidden = wert; } } };
  const eintrag = { id: "n", favorite: false, newEpisodeAt: "2026-12-13", title: "Naruto" };
  const c = kontext({ favorites: [eintrag], watchlistBadge, newEpisodeRow: null, homeNewEpisodes: null,
    werkSchluessel: item => item.title }, ["renderNewEpisodes", "neueFolgenEintraege", "favoriteEntries", "weitesterStand"], oberflaeche);
  c.renderNewEpisodes();
  assert.equal(watchlistBadge.hidden, true);
  eintrag.favorite = true;
  c.renderNewEpisodes();
  assert.equal(watchlistBadge.textContent, "1");
  assert.equal(watchlistBadge.hidden, false);
});

pruefe("Gemeinsam-Karte zeigt den Direktplayer ohne Vorhang und bewahrt echten Anbieter-Autostart", async () => {
  for (const wartet of [false, true]) {
    const favorite = { id: "party", providerId: provider.id, title: "Avatar", url: folge(1) };
    const mainContext = kontext({
      favorites: [favorite], enabledProviders: () => [provider], activeFavoriteId: null, activeView: {},
      pendingAutostart: null, moveFavoriteToFront() {}, recordMediaActivity() {},
      repairFavoriteThumbnailIfNeeded: async () => false, cleanTitle: value => value,
      beginAutostart: async () => { mainContext.pendingAutostart = wartet ? {} : null; },
      navigateProvider: async () => {}, oeffnenAdresse: () => favorite.url,
      scheduleProviderAutoplay() {}, activeState: () => ({ activeProviderId: provider.id, favorites: [favorite] })
    }, ["favoritOeffnen"]);
    const routes = [];
    const ui = kontext({
      api: { openFavorite: (id, options) => mainContext.favoritOeffnen(id, options) },
      activeProviderId: null, favorites: [], autostartPending: false,
      displayFavoriteTitle: item => item.title, showToast() {},
      hideContentViews() {}, setCurrentRoute: route => routes.push(route),
      renderProviders() {}, renderFavorites() {}, renderLibraryViews() {}
    }, ["openFavoriteEntry"], oberflaeche);
    await ui.openFavoriteEntry(favorite, { autoplay: true });
    assert.equal(ui.autostartPending, wartet, "Nur Main darf einen noch ausstehenden Vorhang bestaetigen");
    assert.deepEqual(routes, wartet ? [] : ["provider:p"],
      "Direktmodus muss sofort zum Player routen; Embedded/YouTube wartet weiterhin auf autostart-done");
  }
});

pruefe("Weiterschauen schaltet den spielbaren eigenen Player automatisch ins Vollbild", () => {
  const getan = [];
  const c = kontext({
    spielerLauf: { quelle: { adresse: "https://cdn.example/folge.m3u8" } },
    isContentFullscreen: false,
    enterContentFullscreen: () => { getan.push("vollbild"); c.isContentFullscreen = true; },
    spielerLageSetzen: () => getan.push("lage")
  }, ["direktVollbildAnwenden"]);
  c.direktVollbildAnwenden({ fullscreen: true });
  assert.deepEqual(getan, ["vollbild", "lage"]);

  getan.length = 0;
  c.direktVollbildAnwenden({ fullscreen: true, laden: true });
  assert.deepEqual(getan, []);
});

pruefe("Filme und Folgen erhalten nur ihren eigenen gespeicherten Stand", () => {
  let gestoppt = 0;
  const c = kontext({ favorites: [
    { id: "a", providerId: "p", url: filmA, currentTime: 1200 },
    { id: "b", providerId: "p", url: filmB, currentTime: 300 },
    { id: "serie", providerId: "p", url: folge(5), currentTime: 900 }
  ], activeFavoriteId: "b", normalizeFavoriteUrl: (url) => url,
  naechsteFolgeLabel: () => "Titel", sanitizePositiveNumber: (wert) => Number(wert) || 0,
  spielerRtx: { stop() { gestoppt++; } },
  spielerKopfzeilen: null, spielerLauf: null, spielerHochrechner: null, spielerAuftragId: 0, spielerLetzterStand: null, spielerTakt: null }, ["spielerRtxStop", "spielerLaufSetzen"]);
  assert.equal(c.spielerLaufSetzen(provider, filmB, quelle).startzeit, 300);
  assert.equal(c.spielerLaufSetzen(provider, folge(1), quelle).startzeit, 0);
  assert.equal(c.spielerLaufSetzen(provider, folge(5), quelle).startzeit, 900);
  assert.equal(c.spielerLaufSetzen(provider, folge(5), quelle, { startzeit: 45 }).startzeit, 45);
  assert.equal(gestoppt, 1, "Der alte RTX-Prozess endet genau einmal beim Quellenwechsel");
  assert.equal(c.spielerRtx, null);
});

function ladekontext(aufloesen) {
  const geoeffnet = [];
  const c = kontext({ direktLaden: new AbortController(), spielerView: null,
    providerModel: { isHttpUrl: () => true }, getProviderView: () => ({}),
    werkbankLesen: async () => ({ view: {}, links: [{ adresse: "hoster" }] }),
    direktQuelleFuerAnsicht: aufloesen,
    // Ohne Runde gibt es keine Fassung, die von dort vorgegeben waere - hier
    // geht es um den Ladeweg selbst.
    rundenFassungFuer: () => null,
    linkFuerFassung: () => null,
    fassungsname: () => "",
    // Ohne laufende Runde gibt es auch nichts zu uebernehmen: hier geht es um
    // den Ladeweg selbst.
    watchpartyLiveKeyForUrl: () => "",
    watchpartyRaumForUrl: () => "",
    watchpartyZustandUebernehmen: () => false,
    direktSpielerOeffnen: async (_provider, url) => { geoeffnet.push(url); return true; }
  }, ["direktAuftragBeginnen", "direktFolgeSpielen", "direktSpielerSchliessen"]);
  return { c, geoeffnet };
}

pruefe("Runde überspringt gescheiterten Hoster und behält die deutsche Fassung und alle Kacheln", async () => {
  const links = [
    { adresse: "dood", hoster: "Doodstream", sprache: "Deutsch" },
    { adresse: "en", hoster: "VOE", sprache: "Englisch" },
    { adresse: "de", hoster: "VOE", sprache: "Deutsch" }
  ];
  const versuche = [];
  const { c } = ladekontext(null);
  Object.assign(c, { isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    rundenFassungFuer: () => ({ fassung: "Deutsch", hoster: "Doodstream" }),
    fassungsname: link => link.sprache,
    direktAufloeserHolen: () => ({ aufloesen: async url => {
      versuche.push(url);
      return url === "dood" ? { ok: false, grund: "blockiert" } : quelle;
    } }),
    direktSpielerOeffnen: async (_p, _url, ergebnis) => {
      assert.equal(ergebnis.hosterliste, links);
      return true;
    } });
  vm.runInContext(["direktQuelleFuerAnsicht", "linkFuerFassung"].map(name => funktion(haupt, name)).join("\n"), c);
  assert.equal((await c.direktFolgeSpielen(provider, folge(5), { links, rundeWarten: true })).ok, true);
  assert.deepEqual(versuche, ["dood", "de"]);
  versuche.length = 0;
  const einziger = await c.direktFolgeSpielen(provider, folge(5), { links: links.slice(0, 2), rundeWarten: true });
  assert.equal(einziger.ok, false);
  assert.deepEqual(versuche, ["dood"], "Keine andere Sprache bei nur einem deutschen Hoster");
  versuche.length = 0;
  assert.equal((await c.direktFolgeSpielen(provider, folge(5), { links, hosterLink: "dood" })).ok, false);
  assert.deepEqual(versuche, ["dood"]);
});

pruefe("Schliessen waehrend der Aufloesung verhindert ein Wiederaufgehen", async () => {
  const antwort = offen(); const gestartet = offen();
  const { c, geoeffnet } = ladekontext(() => { gestartet.fertig(); return antwort.antwort; });
  const lauf = c.direktFolgeSpielen(provider, folge(1));
  await gestartet.antwort;
  c.direktSpielerSchliessen("knopf");
  antwort.fertig(quelle);
  assert.equal((await lauf).abgebrochen, true);
  assert.deepEqual(geoeffnet, []);
});

pruefe("Eine neuere Auswahl gewinnt gegen eine spaete alte Antwort", async () => {
  const alt = offen(); const gestartet = offen(); let nummer = 0;
  const { c, geoeffnet } = ladekontext(() => {
    if (++nummer === 1) { gestartet.fertig(); return alt.antwort; }
    return Promise.resolve(quelle);
  });
  const a = c.direktFolgeSpielen(provider, folge(1));
  await gestartet.antwort;
  await c.direktFolgeSpielen(provider, folge(2));
  alt.fertig(quelle);
  assert.equal((await a).abgebrochen, true);
  assert.deepEqual(geoeffnet, [folge(2)]);
});

pruefe("Ein abgebrochener Erstaufruf zeigt auch keine Fehler-Auswahl", async () => {
  const lesen = offen(); let angezeigt = 0;
  const c = kontext({ direktLaden: new AbortController(), direktModus: () => true,
    providerModel: { isHttpUrl: () => true }, werkbankLesen: () => lesen.antwort,
    direktZurueckZurOberflaeche: async () => { angezeigt++; }
  }, ["direktAuftragBeginnen", "direktUebernehmen"]);
  const lauf = c.direktUebernehmen(provider, filmB);
  c.direktLaden.abort(); lesen.fertig(null); await lauf;
  assert.equal(angezeigt, 0);
});

pruefe("Auch ein langsames Pausieren beim Anbieterwechsel kann eine neue Auswahl nicht verdraengen", async () => {
  const wartet = offen(); const navigationen = []; let pausen = 0;
  const c = kontext({ direktLaden: new AbortController(), spielerView: null, browserdatenFrei: null,
    imHintergrund: false, profilFrei: true, kindProfil: () => null, profilAblage: { aktives: () => null }, pendingAutostart: null, setOverlayOpen() {}, activeView: {}, activeProviderId: "alt",
    settings: { playback: { pauseOnProviderSwitch: true } },
    pauseProviderForSwitch: () => ++pausen === 1 ? wartet.antwort : Promise.resolve(),
    getProviderView: () => ({ webContents: { setAudioMuted() {} } }),
    providerModel: { normalizeUrl: (url) => url }, shouldBlockProviderNavigation: () => false,
    attachedProviderViews: new Set(), overlayReasons: new Set(), direktModus: () => true,
    providerViews: new Map(), applyBrowserBounds() {},
    direktUebernehmen: async (p) => { navigationen.push(p.id); }
  }, ["direktAuftragBeginnen", "direktSpielerSchliessen", "spielerMiniBehalten", "navigateProvider"]);
  const a = c.navigateProvider({ id: "eins" }, filmA);
  await c.navigateProvider({ id: "zwei" }, filmB);
  wartet.fertig(); await a;
  assert.equal(c.activeProviderId, "zwei");
  assert.deepEqual(navigationen, ["zwei"]);
});

pruefe("Navigation und DOM-Lesen bleiben trotz paralleler Folgenliste zusammen", async () => {
  const wartet = offen(); const protokoll = [];
  const c = kontext({ werkbankAuftraege: new Map(), browserdatenFrei: null, werkbankAn: async (_p, url) => {
    protokoll.push(`laden:${url}`); return { url };
  } }, ["werkbankLesen"]);
  const a = c.werkbankLesen(provider, "folge", async (view) => { await wartet.antwort; protokoll.push(`lesen:${view.url}`); });
  const b = c.werkbankLesen(provider, "staffel", async (view) => { protokoll.push(`lesen:${view.url}`); });
  await Promise.resolve(); wartet.fertig(); await Promise.all([a, b]);
  assert.deepEqual(protokoll, ["laden:folge", "lesen:folge", "laden:staffel", "lesen:staffel"]);
});

pruefe("Eine ausdrueckliche Folge faellt nie auf einen alten abgeschlossenen Stand zurueck", async () => {
  const gespielt = [];
  const auswahl = [];
  let vorgeladen = 0;
  let linksFuer = "";
  const c = kontext({
    direktModus: () => true,
    providerModel: { isHttpUrl: () => true },
    werkbankLesen: async (_provider, _url, lesen) => lesen({}),
    direktLinksLesen: async (_provider, _view, erwartet) => { linksFuer = erwartet; return []; },
    folgenlisteLesen: async () => ({ folgen: [{ staffel: 1, folge: 2, url: folge(2) }] }),
    favorites: [{ id: "alt", providerId: provider.id, url: folge(1), completed: true,
      episodeCompleted: true, currentTime: 0 }],
    activeFavoriteId: "alt",
    taste: { urlSchluessel: () => "serie:test" },
    episodeIdentity: fortschritt.episodeIdentity,
    normalizeFavoriteUrl: (url) => url,
    sanitizePositiveNumber: (wert) => Number(wert) || 0,
    direktFolgeSpielen: async (_provider, url) => { gespielt.push(url); return { ok: true }; },
    direktAuswahlOeffnen: async (_provider, url) => { auswahl.push(url); return { ok: true }; },
    ersteFolgeVorladen: async () => { vorgeladen += 1; },
    direktZurueckZurOberflaeche: async () => {},
    sendToast() {},
    kurzeUrl: (url) => url
  }, ["direktUebernehmen"]);
  await c.direktUebernehmen(provider, folge(2), new AbortController().signal);
  assert.deepEqual(gespielt, [], "Die alte Folge wurde als Ersatzquelle gestartet");
  assert.deepEqual(auswahl, [folge(2)], "Der Fehlerweg blieb nicht beim angeforderten Ziel");
  assert.equal(vorgeladen, 0, "Die erste Folge wurde hinter der Zielauswahl vorgeladen");
  assert.equal(linksFuer, folge(2), "Die Hosterkacheln waren nicht an das Ziel gebunden");
});

pruefe("Weiterschauen nimmt auf einer Staffelseite den aktiven offenen Stand", async () => {
  const gespielt = [];
  const staffel = "https://aniworld.to/anime/stream/test/staffel-1";
  const c = kontext({
    direktModus: () => true,
    providerModel: { isHttpUrl: () => true },
    werkbankLesen: async () => [],
    folgenlisteLesen: async () => ({ folgen: [{ staffel: 1, folge: 3, url: folge(3) }] }),
    favorites: [
      { id: "fertig", providerId: provider.id, url: folge(1), completed: true, episodeCompleted: true },
      { id: "offen", providerId: provider.id, url: folge(3), currentTime: 42 }
    ],
    activeFavoriteId: "offen",
    taste: { urlSchluessel: () => "serie:test" },
    episodeIdentity: fortschritt.episodeIdentity,
    normalizeFavoriteUrl: (url) => url,
    sanitizePositiveNumber: (wert) => Number(wert) || 0,
    direktFolgeSpielen: async (_provider, url, optionen) => {
      gespielt.push({ url, startzeit: optionen.startzeit }); return { ok: true };
    },
    direktAuswahlOeffnen: async () => ({ ok: true }),
    ersteFolgeVorladen() {},
    direktZurueckZurOberflaeche: async () => {},
    sendToast() {},
    kurzeUrl: (url) => url
  }, ["direktUebernehmen"]);
  await c.direktUebernehmen(provider, staffel, new AbortController().signal);
  assert.deepEqual(gespielt, [{ url: folge(3), startzeit: 42 }]);
});

pruefe("Hosterkacheln werden verworfen, wenn die Werkbank vom Ziel weg navigiert", async () => {
  let offen = folge(2);
  const view = { webContents: {
    getURL: () => offen,
    executeJavaScript: async () => {
      offen = folge(1);
      return JSON.stringify([{ adresse: "https://hoster.example/alte-folge" }]);
    }
  } };
  const c = kontext({
    providerModel: { isHttpUrl: () => true },
    direktLaden: new AbortController(),
    menschentorErkennen: async () => false,
    direktlinks: { hosterlinkScript: () => "links" },
    isExpectedEpisodePage: (aktuell, erwartet) => aktuell === erwartet,
    fassungSchluesselFuer: () => "",
    fassung: { lesen: () => null },
    loadFassungen: () => ({}),
    console: still
  }, ["direktLinksLesen"]);
  assert.equal((await c.direktLinksLesen(provider, view, folge(2))).length, 0);
});

pruefe("Die Seitenbindung trennt echte S.to-Serien und normalisiert die www-Domain", () => {
  const c = kontext({
    normalizeFavoriteUrl: fortschritt.normalizeFavoriteUrl,
    episodeIdentity: fortschritt.episodeIdentity,
    serienKennungAusUrl: fortschritt.serienKennungAusUrl
  }, ["isExpectedEpisodePage"]);
  const foo = "https://s.to/serie/stream/foo/staffel-1/episode-2";
  const bar = "https://s.to/serie/stream/bar/staffel-1/episode-2";
  const fooAlias = "https://www.s.to/serie/stream/foo/staffel-1/episode-2";
  assert.equal(c.isExpectedEpisodePage(foo, bar), false,
    "gleiche Episodennummern verschiedener Serien wurden verwechselt");
  assert.equal(c.isExpectedEpisodePage(fooAlias, foo), true,
    "die bekannte www-Domainvariante wurde nicht normalisiert");
});

pruefe("Filmo waehlt die neue Marke desselben Hosters und derselben Fassung", async () => {
  const anfragen = [];
  const alt = { adresse: "https://filmo.example/openMint/alt", hoster: "VOE", sprache: "Deutsch", spracheRoh: "Deutsch" };
  const neu = { ...alt, adresse: "https://filmo.example/openMint/neu" };
  const c = kontext({ isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    direktAufloeserHolen: () => ({ aufloesen: async (url) => { anfragen.push(url); return quelle; } }),
    direktLinksLesen: async () => [ { ...neu, sprache: "English", adresse: "falsch" }, neu ]
  }, ["direktQuelleFuerAnsicht"]);
  const ergebnis = await c.direktQuelleFuerAnsicht(provider, { webContents: { getURL: () => filmB } }, { nurDieser: alt.adresse, hosterWahl: alt });
  assert.equal(ergebnis.ok, true);
  assert.deepEqual(anfragen, [neu.adresse]);
});

pruefe("Der Rueckfall behaelt alle Hoster zur manuellen Auswahl", async () => {
  let auftrag;
  const c = kontext({ direktSpielerOeffnen: async (_p, _url, ergebnis) => { auftrag = ergebnis; return true; } }, ["direktAuswahlOeffnen"]);
  const hosterliste = [{ adresse: "eins" }, { adresse: "zwei" }, { adresse: "drei" }, { adresse: "vier" }];
  await c.direktAuswahlOeffnen(provider, filmB, { hosterliste });
  assert.deepEqual(auftrag.hosterliste, hosterliste);
});

pruefe("Ein noch gueltiger Hoster-Link hat Vorrang vor gleichnamigen Eintraegen", async () => {
  const hoster = { adresse: "zwei", hoster: "VOE", sprache: "1", spracheRoh: "Deutsch" };
  const c = kontext({ isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    direktAufloeserHolen: () => ({ aufloesen: async (url) => { assert.equal(url, "zwei"); return quelle; } }),
    direktLinksLesen: async () => [{ ...hoster, adresse: "eins" }, hoster]
  }, ["direktQuelleFuerAnsicht"]);
  assert.equal((await c.direktQuelleFuerAnsicht(provider, { webContents: { getURL: () => filmB } },
    { nurDieser: "zwei", hosterWahl: hoster })).ok, true);
});

pruefe("Eine Resolver-Challenge wiederholt exakt den Originalabruf und startet danach automatisch", async () => {
  const abrufe = []; let ansichten = 0;
  const link = { adresse: "https://hoster.example/open", hoster: "VOE" };
  const antworten = [
    { ok: false, challenge: true, seite: "https://hoster.example/cdn-cgi/challenge", status: 403 },
    quelle
  ];
  const c = kontext({ isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    browserSession: {},
    direktAufloeserHolen: () => ({ aufloesen: async (url, referer) => {
      abrufe.push([url, referer]); return antworten.shift();
    } }),
    direktLinksLesen: async () => [link],
    cfAdresseVerifizieren: async (_provider, details) => { ansichten++; return details.serverPruefung(); },
    cfLog() {}, cfCookieNamen: async () => []
  }, ["direktQuelleFuerAnsicht"]);
  const ergebnis = await c.direktQuelleFuerAnsicht(provider, { webContents: { getURL: () => filmB } });
  assert.equal(ergebnis.ok, true);
  assert.equal(ansichten, 1);
  assert.deepEqual(abrufe, [[link.adresse, filmB], [link.adresse, filmB]]);
});

pruefe("Ein normaler HTTP-Fehler nach der Challenge gilt nicht als Freigabe", async () => {
  let abrufe = 0;
  const link = { adresse: "https://hoster.example/open", hoster: "VOE" };
  const c = kontext({ isLiveView: () => true, DIREKT_HOECHSTVERSUCHE: 3,
    browserSession: {},
    direktAufloeserHolen: () => ({ aufloesen: async () => ++abrufe === 1
      ? { ok: false, challenge: true, seite: link.adresse, status: 403 }
      : { ok: false, challenge: false, seite: "", status: 500, grund: "HTTP 500" } }),
    direktLinksLesen: async () => [link],
    cfAdresseVerifizieren: async (_provider, details) => details.serverPruefung(),
    cfLog() {}, cfCookieNamen: async () => []
  }, ["direktQuelleFuerAnsicht"]);
  const ergebnis = await c.direktQuelleFuerAnsicht(provider, { webContents: { getURL: () => filmB } });
  assert.equal(ergebnis.ok, false);
  assert.equal(ergebnis.grund, "Bestätigung nicht abgeschlossen");
  assert.equal(abrufe, 2);
});

pruefe("Medien-Retry behaelt Position, Pause und die echte Watchparty-Schranke", async () => {
  const gesendet = [];
  const lauf = { id: 7, providerId: "p", startzeit: 12, vorladen: false, rundeWarten: true };
  const c = kontext({ SPIELER_CF_MAX_RETRIES: 1, spielerLauf: lauf,
    browserSession: {}, spielerKopfzeilen: {},
    spielerTakt: { at: Date.now(), stelle: 321, laeuft: false, rundeWarten: true },
    spielerCfPruefung: null,
    spielerAnbieter: () => provider,
    providerModel: { isHttpUrl: () => true },
    cfSession: { header: () => "" },
    cfAdresseVerifizieren: async () => true,
    isLiveView: () => true,
    spielerView: { webContents: { send: (_kanal, auftrag) => gesendet.push(auftrag) } },
    spielerAuftrag: () => ({ id: lauf.id, rundeWarten: true }),
    cfLog() {}, cfCookieNamen: async () => [], sendToast() {}
  }, ["spielerStreamChallenge"]);
  c.spielerStreamChallenge({ url: "https://cdn.example/folge.m3u8", requestHeaders: new Headers() });
  await new Promise((fertig) => setTimeout(fertig, 0));
  assert.equal(gesendet.length, 1);
  assert.equal(gesendet[0].startzeit, 321);
  assert.equal(gesendet[0].sitzungsRetry.weiterlaufen, false);
  assert.equal(gesendet[0].rundeWarten, true);

  c.spielerLauf = { ...lauf, id: 8 };
  c.spielerTakt = { at: Date.now(), stelle: 654, laeuft: true, rundeWarten: false };
  c.spielerStreamChallenge({ url: "https://cdn.example/folge.m3u8", requestHeaders: new Headers() });
  await new Promise((fertig) => setTimeout(fertig, 0));
  assert.equal(gesendet[1].startzeit, 654);
  assert.equal(gesendet[1].sitzungsRetry.weiterlaufen, true);
  assert.equal(gesendet[1].rundeWarten, false);
});

pruefe("Spaete Fortschrittsmeldungen einer alten Quelle werden nicht der neuen Folge zugeschrieben", () => {
  let empfangen; let verbucht = 0;
  const sender = {};
  const c = vm.createContext({ ipcMain: { on: (_kanal, fn) => { empfangen = fn; } },
    spielerLauf: { id: 2, providerId: "p", url: folge(2) }, spielerView: { webContents: sender },
    spielerLetzterStand: null, sanitizePositiveNumber: (wert) => Number(wert) || 0,
    geraeteWiedergabeMelden() {},
    fernStandMelden: async () => {}, enabledProviders: () => [provider],
    mediaProgressPercent: (stelle, dauer) => stelle / dauer * 100, COMPLETED_PROGRESS_PERCENT: 90,
    recordMediaActivity: () => { verbucht++; return null; }
  });
  const start = haupt.indexOf('ipcMain.on("spieler:stand"');
  vm.runInContext(haupt.slice(start, haupt.indexOf("\n});", start) + 4), c);
  empfangen({ sender }, { auftragId: 1, stelle: 900, dauer: 1200, laeuft: true });
  assert.equal(verbucht, 0);
  empfangen({ sender }, { auftragId: 2, stelle: 10, dauer: 1200, laeuft: false });
  assert.equal(verbucht, 1);
  assert.equal(c.spielerLetzterStand.laeuft, false);
});

pruefe("Am Staffelende wird die erste spielbare Folge der naechsten Staffel geladen", async () => {
  const lauf = { url: folge(12) }; const gelesen = [];
  const c = kontext({ spielerLauf: lauf, spielerView: null, direktfolgen, settings: { playback: {} },
    spielerFillerEinstellung: () => ({ fillerUeberspringen: false, signatur: "privat" }),
    spielerFillerSignatur: () => "privat",
    episodeIdentity: fortschritt.episodeIdentity,
    folgenlisteLesen: async (_p, url) => {
      gelesen.push(url);
      return url === lauf.url
        ? { folgen: [{ staffel: 1, folge: 12, url: folge(12) }], staffeln: [{ staffel: 2, url: "staffel2" }] }
        : { folgen: [{ staffel: 2, folge: 1, url: folge(1, 2), gesperrt: true }, { staffel: 2, folge: 2, url: folge(2, 2) }] };
    }
  }, ["spielerNaechsteNachtragen", "naechsteFolgeErmitteln"]);
  await c.spielerNaechsteNachtragen(provider, lauf.url);
  assert.equal(lauf.naechste.url, folge(2, 2));
  assert.deepEqual(gelesen, [lauf.url, "staffel2"]);
});

pruefe("Fernbefehle und Pause-Einstellungen erreichen ausschliesslich den eigenen Player", async () => {
  const befehle = [];
  const c = kontext({ spielerLauf: {}, FERN_VOR_S: 30, FERN_ZURUECK_S: 10,
    spielerBefehl: (befehl) => { befehle.push(befehl); return true; },
    activeProvider: () => { throw Error("Anbieter statt Player"); },
    pauseViewPlayback: () => { throw Error("Anbieter statt Player"); }
  }, ["fernBefehl", "pauseActivePlayback"]);
  for (const befehl of ["pause", "abspielen", "umschalten", "stumm", "vor", "zurueck", "lauter", "leiser", "vollbild"]) {
    await c.fernBefehl(befehl);
  }
  c.pauseActivePlayback(true);
  assert.equal(befehle.length, 10);
  assert.ok(befehle.every((befehl) => befehl.tun === "fern"));
});

function playerKontext() {
  const elemente = new Map(); const intervalle = new Map(); let timerId = 0;
  const meldungen = [];
  function element(id) {
    if (elemente.has(id)) return elemente.get(id);
    const horcher = {};
    const textTracks = [];
    textTracks.addEventListener = () => {};
    const el = { hidden: true, value: "", children: [], paused: true, ended: false, currentTime: 0, duration: NaN, volume: 1, muted: false,
      buffered: { length: 0 }, textTracks, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(name, fn) { (horcher[name] ||= []).push(fn); },
      dispatchEvent(event) { for (const fn of horcher[event.type] || []) fn(event); },
      getBoundingClientRect() { return { left: 0, width: 0 }; },
      appendChild(child) { this.children.push(child); }, append(...children) { this.children.push(...children); },
      setAttribute() {}, getAttribute() { return this.src || ""; }, removeAttribute() { this.src = ""; },
      play() { this.paused = false; this.dispatchEvent({ type: "play" }); return Promise.resolve(); },
      pause() { const lief = !this.paused; this.paused = true; if (lief) this.dispatchEvent({ type: "pause" }); },
      load() { this.currentTime = 0; this.duration = NaN; }, canPlayType() { return ""; }
    };
    Object.defineProperty(el, "textContent", { get() { return this.text || ""; }, set(wert) { this.text = wert; this.children = []; } });
    elemente.set(id, el); return el;
  }
  const bruecke = new Proxy({ stand: (wert) => meldungen.push(wert), folgen: async () => null,
    wechseln: async () => ({ ok: true }) }, { get: (objekt, key) => objekt[key] || (() => {}) });
  const vorschau = { erstellen: () => ({ quelle() {}, zeigen: async () => ({}), verbergen() {}, zerstoeren() {} }) };
  const c = vm.createContext({ window: { elfixSpieler: bruecke, ElfixSpielerVorschau: vorschau, ElfixUntertitelwahl: require("../src/untertitelwahl"), addEventListener() {} }, navigator: {}, console: still, Date, Event,
    performance, document: { getElementById: element, createElement: () => element(Symbol()), addEventListener() {} },
    setTimeout: () => ++timerId, clearTimeout() {},
    setInterval: (fn) => { const id = ++timerId; intervalle.set(id, fn); return id; }, clearInterval: (id) => intervalle.delete(id)
  });
  vm.runInContext(spieler, c);
  return { c, element, meldungen, intervalle };
}

pruefe("Abgebrochener Countdown bleibt bei weiteren Videotakten und am Ende aus", () => {
  const { c, element } = playerKontext();
  c.starten({ adresse: "video.mp4", weiterZaehler: 8, naechste: { url: folge(2) } });
  const bild = element("bild"); bild.duration = 100; bild.currentTime = 93; bild.paused = false;
  bild.dispatchEvent({ type: "timeupdate" }); assert.equal(element("weiter").hidden, false);
  element("weiterAbbruch").dispatchEvent({ type: "click" });
  for (let i = 0; i < 5; i++) bild.dispatchEvent({ type: "timeupdate" });
  bild.ended = true; bild.dispatchEvent({ type: "ended" });
  assert.equal(element("weiter").hidden, true);
  c.starten({ adresse: "neu.mp4", weiterZaehler: 8, naechste: { url: folge(3) } });
  bild.duration = 100; bild.currentTime = 93; bild.dispatchEvent({ type: "timeupdate" });
  assert.equal(element("weiter").hidden, false);
});

pruefe("Fernbedienung pausiert, spult und aendert den Ton im echten Player-Skript", () => {
  const { c, element, meldungen } = playerKontext();
  const bild = element("bild"); bild.duration = 1000; bild.currentTime = 100; bild.paused = false;
  c.steuernAusRunde({ tun: "fern", befehl: "pause" }); assert.equal(bild.paused, true);
  c.steuernAusRunde({ tun: "fern", befehl: "vor", vor: 30 }); assert.equal(bild.currentTime, 130);
  c.steuernAusRunde({ tun: "fern", befehl: "stumm" }); assert.equal(bild.muted, true);
  c.steuernAusRunde({ tun: "fern", befehl: "lauter" }); assert.equal(bild.muted, false);
  assert.equal(meldungen.at(-1).laeuft, false);
});

pruefe("\"Abspielen\" bricht einen verabredeten Start der Runde nicht ab", () => {
  const { c, element } = playerKontext();
  const bild = element("bild"); bild.duration = 1000; bild.currentTime = 12; bild.paused = true;
  const gemeldet = [];
  c.aktionMelden = (art) => gemeldet.push(art);
  vm.runInContext("inRunde = true; startAusstehend = true; rundeWarten = null", c);
  c.steuernAusRunde({ tun: "fern", befehl: "abspielen" });
  assert.deepEqual(gemeldet, []);
  vm.runInContext("startAusstehend = false", c);
  c.steuernAusRunde({ tun: "fern", befehl: "abspielen" });
  assert.deepEqual(gemeldet, ["play"]);
});

pruefe("Auch ein einzelner Hoster ist im Fehlerfall waehlbar", () => {
  const { c, element } = playerKontext();
  c.hosterSetzen([{ adresse: "eins", hoster: "VOE", fassung: "Deutsch" }], "");
  // Das Feld ist kein <select> mehr, sondern die Klasse Wahl - sie haengt am
  // Platzhalter (siehe spieler.js). Gefragt wird dasselbe wie vorher: waehlbar,
  // nichts gewaehlt, und der eine Hoster steht hinter dem Platzhaltereintrag.
  const feld = element("hosterWahl").wahl;
  assert.equal(feld.disabled, false);
  assert.equal(feld.value, "");
  assert.equal(feld.eintraege[1].wert, "eins");
});

pruefe("Der neue Hinweis erscheint auch bei bereits weitestem eigenen Eintrag", () => {
  const eigen = { id: "eigen", episode: 10 };
  const c = kontext({ favorites: [eigen, { id: "runde", episode: 9, newEpisodeAt: "2026-09-05", newEpisodeLabel: "Folge 11" }],
    werkSchluessel: () => "werk", folgeVergleich: (a, b) => a.episode - b.episode
  }, ["weitesterStand"], oberflaeche);
  assert.equal(c.weitesterStand(eigen).newEpisodeLabel, "Folge 11");
  assert.equal(eigen.newEpisodeLabel, undefined);
});

pruefe("Doodstream behält nur beim Hostwechsel desselben Videos den Einbettungsfilter", () => {
  let anfrage;
  const beobachter = { doodstream: true };
  const filter = [];
  const c = kontext({
    browserSession: { webRequest: { onBeforeRequest(fn) { anfrage = fn; } } },
    direktBeobachter: new Map([[1, beobachter]]), webContentsProvider: new Map([[1, "p"]]),
    providers: [{ id: "p" }], anbieterAnfrageErfassen() {}, isChallengeOrVerificationUrl: () => false,
    settings: { adblock: { enabled: true } },
    adblockUrteil(_d, _p, adresse) { filter.push(adresse); return {}; }
  }, ["installAdblock"]);
  c.installAdblock();
  const start = "https://myvidplay.com/e/abc";
  const ziel = "https://playmogo.com/e/abc";
  const lade = (url, resourceType = "mainFrame") => anfrage({ webContentsId: 1, url, resourceType }, () => {});
  lade(start); lade(ziel); lade(ziel + "2"); lade("https://fremd.example/e/abc"); lade(ziel, "script");
  assert.deepEqual(filter, [start, ziel, undefined, undefined, undefined]);
  assert.equal(beobachter.playerAdresse, ziel);
});

pruefe("CDN-Adresse ohne Endung erfordert langes, bestätigtes Video", async () => {
  const seite = "https://playmogo.com/e/test";
  const currentSrc = "https://cdn.example/abcdef";
  for (const [dauer, medienDatei, erwartet] of [[1430, true, true], [30, true, false], [1430, false, false]]) {
    const ergebnis = await beobachtung.beobachten({ kennung: "Test", frist: 50,
      oeffnen: async () => ({ lesen: async () => ({ seite, currentSrc, dauer, medienDatei, breite: 1280, hoehe: 720 }), schliessen() {} })
    }, seite, "https://anbieter.example");
    assert.equal(ergebnis.ok, erwartet);
    if (erwartet) assert.equal(ergebnis.quelle.adresse, currentSrc);
    if (erwartet) {
      assert.equal(ergebnis.quelle.hoehe, 720);
      assert.equal(ergebnis.quelle.breite, 1280);
      assert.equal(ergebnis.quelle.dauer, dauer);
    }
  }
});

pruefe("Späte Doodstream-Navigation lässt Zeit für das erste Bild derselben Ansicht", async () => {
  let offen = 0, geschlossen = 0;
  const seite = "https://playmogo.com/e/test";
  const ergebnis = await beobachtung.beobachten({ kennung: "Test", frist: 500,
    oeffnen: async (_url, _von, _aufnehmen, geladen) => {
      offen++;
      await new Promise(fertig => setTimeout(fertig, 300));
      geladen();
      return { lesen: async () => {
        await new Promise(fertig => setTimeout(fertig, 300));
        return { seite, currentSrc: "https://cdn.example/video", medienDatei: true, dauer: 1430 };
      }, schliessen() { geschlossen++; } };
    }
  }, seite, "https://anbieter.example");
  assert.equal(ergebnis.ok, true);
  assert.equal(offen, 1);
  assert.equal(geschlossen, 1);
});

pruefe("DASH ohne Endung wird am MIME-Typ erkannt und als MPD weitergereicht", async () => {
  const adresse = "https://cdn.example/manifest?sig=abc";
  const ergebnis = await beobachtung.beobachten({ kennung: "Test",
    oeffnen: async (_url, _referer, aufnehmen) => {
      aufnehmen({ adresse, mime: "application/dash+xml; charset=utf-8" });
      return { lesen: async () => ({ seite: "https://hoster.example/embed" }), schliessen() {} };
    },
    holen: async () => new Response("<MPD type='static' mediaPresentationDuration='PT23M'></MPD>")
  }, "https://hoster.example/embed", "https://anbieter.example");
  assert.equal(ergebnis.quelle.adresse, adresse);
  assert.equal(ergebnis.quelle.typ, "dash");
  const live = await beobachtung.playlistPruefen(async () =>
    new Response("<MPD type='dynamic' mediaPresentationDuration='PT23M'></MPD>"), adresse, {});
  assert.equal(live, 0);
});

pruefe("Stream-Beobachtung verwirft Werbung und nimmt die lange Folge", async () => {
  let geschlossen = 0;
  const ergebnis = await beobachtung.beobachten({ kennung: "Test",
    oeffnen: async (_url, _referer, aufnehmen) => {
      aufnehmen({ adresse: "https://cdn.example/ad.m3u8" });
      aufnehmen({ adresse: "https://cdn.example/folge.m3u8" });
      return { lesen: async () => ({ seite: "https://hoster.example/embed" }), schliessen: () => { geschlossen++; } };
    },
    holen: async (url) => new Response(`#EXTM3U\n#EXTINF:${url.includes("/ad.") ? 30 : 1400},\na.ts\n#EXT-X-ENDLIST\n`)
  }, "https://hoster.example/embed", "https://anbieter.example");
  assert.equal(ergebnis.ok, true);
  assert.equal(ergebnis.quelle.adresse, "https://cdn.example/folge.m3u8");
  assert.equal(geschlossen, 1);
});

pruefe("Eine Cloudflare-Pruefung des Hosters wird sichtbar bestaetigt und danach weiter aufgeloest", async () => {
  let bestaetigungen = 0; let lesen = 0;
  const ergebnis = await beobachtung.beobachten({ kennung: "Test", frist: 10,
    oeffnen: async () => ({
      lesen: async () => (++lesen === 1
        ? { seite: "https://hoster.example/challenge", menschentor: true }
        : { seite: "https://hoster.example/player", currentSrc: "https://cdn.example/folge.mp4", dauer: 1400 }),
      // Laenger als die normale Beobachtungsfrist: die sichtbare Bestaetigung
      // bekommt ihre eigene Zeit und startet die Quellenfrist danach neu.
      bestaetigen: async () => {
        bestaetigungen++;
        await new Promise((fertig) => setTimeout(fertig, 25));
        return true;
      },
      schliessen() {}
    })
  }, "https://hoster.example/embed", "https://anbieter.example");
  assert.equal(bestaetigungen, 1);
  assert.equal(ergebnis.ok, true);
  assert.equal(ergebnis.quelle.adresse, "https://cdn.example/folge.mp4");
});

pruefe("Wiederkehrende Challenge erzeugt keine Ansichtsschleife", async () => {
  let bestaetigungen = 0; let geschlossen = 0;
  const ergebnis = await beobachtung.beobachten({ kennung: "Test",
    oeffnen: async () => ({ lesen: async () => ({ menschentor: true }),
      bestaetigen: async () => { bestaetigungen++; return true; },
      schliessen: () => { geschlossen++; } })
  }, "https://hoster.example/embed", "https://anbieter.example");
  assert.equal(ergebnis.ok, false);
  assert.equal(ergebnis.grund, "Bestätigung weiterhin erforderlich");
  assert.equal(bestaetigungen, 1);
  assert.equal(geschlossen, 1);
});

pruefe("Playlist-Challenge vor der Quellenwahl wird einmal bestaetigt und erneut geprueft", async () => {
  for (const akzeptiert of [true, false]) {
    let bestaetigungen = 0; let abrufe = 0; let geschlossen = 0;
    const playlist = "https://cdn.example/folge.m3u8";
    const ergebnis = await beobachtung.beobachten({ kennung: "Test",
      oeffnen: async (_url, _referer, aufnehmen) => {
        aufnehmen({ adresse: playlist });
        return { lesen: async () => ({ seite: "https://hoster.example/embed" }),
          bestaetigen: async (_signal, ziel) => { assert.equal(ziel, playlist); bestaetigungen++; return true; },
          schliessen: () => { geschlossen++; } };
      },
      holen: async () => {
        abrufe++;
        return bestaetigungen && akzeptiert
          ? new Response("#EXTM3U\n#EXTINF:1400,\nfolge.ts\n#EXT-X-ENDLIST\n")
          : new Response("<html>Challenge</html>", { status: 403, headers: { "cf-mitigated": "challenge", "content-type": "text/html" } });
      }
    }, "https://hoster.example/embed", "https://anbieter.example");
    assert.equal(ergebnis.ok, akzeptiert);
    assert.equal(bestaetigungen, 1);
    assert.equal(abrufe, 2);
    assert.equal(geschlossen, 1);
  }
});

pruefe("Abgebrochene Beobachtung schliesst ihre Ansicht ohne Quelle", async () => {
  const abbruch = new AbortController(); let geschlossen = 0;
  const ergebnis = await beobachtung.beobachten({ kennung: "Test",
    oeffnen: async () => { abbruch.abort(); return { lesen: async () => ({}), schliessen: () => { geschlossen++; } }; }
  }, "https://hoster.example/embed", "https://anbieter.example", abbruch.signal);
  assert.equal(ergebnis.ok, false);
  assert.equal(geschlossen, 1);
});

pruefe("Ein Master mit kaputter Unterplaylist gilt nicht als spielbar", async () => {
  const laenge = await beobachtung.playlistPruefen(async (url) => url.endsWith("master.m3u8")
    ? new Response("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000\nmedia.m3u8\n")
    : new Response("weg", { status: 404 }), "https://cdn.example/master.m3u8", { referer: "", origin: "", "user-agent": "Test" });
  assert.equal(laenge, 0);
});

(async () => {
  const frist = setTimeout(() => { console.log("FAIL  Eine Regressionstest-Antwort blieb aus"); process.exit(1); }, 15000);
  let bestanden = 0;
  for (const { name, tun } of pruefungen) {
    try { await tun(); bestanden++; console.log(`OK    ${name}`); }
    catch (fehler) { console.log(`FAIL  ${name} -> ${fehler.stack}`); }
  }
  console.log(`${bestanden}/${pruefungen.length} bestanden`);
  clearTimeout(frist);
  process.exitCode = bestanden === pruefungen.length ? 0 : 1;
})();
