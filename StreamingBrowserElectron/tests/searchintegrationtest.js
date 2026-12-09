"use strict";

// Diese Pruefung laedt die echten Suchfunktionen aus main.js, aber ohne
// Electron. Der lokale Server zeigt dadurch, dass das Signal wirklich durch
// Ajax, HTML-Fallback und Varianten wandert.
const assert = require("assert");
const fs = require("fs");
const http = require("http");
const path = require("path");
const vm = require("vm");
const { createSearchCoordinator } = require("../src/search-coordinator");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "main.js"), "utf8");
const from = source.indexOf("async function searchAllProviders(");
const to = source.indexOf("// --- Das Bild eines Treffers", from);
if (from < 0 || to < 0) throw new Error("Suchfunktionen in main.js nicht gefunden");
const actualSearch = source.slice(from, to);
const checks = [];
const check = (name, value) => { checks.push(Boolean(value)); console.log(`${value ? "OK  " : "FAIL"}  ${name}`); };
// Die Frist misst nicht Geschwindigkeit, sondern ob etwas ueberhaupt passiert.
// Sie ist ein Sicherheitsnetz gegen Haengen, nicht das Mittel gegen das
// fruehere Flackern - das steht am Ende von startServer().
async function innerhalb(promise, beschreibung, frist = 10000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(beschreibung)), frist);
    })]);
  } finally { clearTimeout(timer); }
}

async function startServer() {
  let ajax = 0; let html = 0; let ajaxClosed = 0;
  let ajaxErreicht, ajaxGeschlossen;
  const erreicht = new Promise(resolve => { ajaxErreicht = resolve; });
  const geschlossen = new Promise(resolve => { ajaxGeschlossen = resolve; });
  const app = http.createServer((req, res) => {
    if (req.url === "/ajax/search") {
      ajax += 1;
      // Die Antwort bleibt offen, bis der echte Fetch-Abbruch sie schliesst.
      // Feste 25-ms-Pausen konnten vor der Zustellung des Socket-Ereignisses enden.
      res.on("close", () => { if (!res.writableEnded) ajaxClosed += 1; ajaxGeschlossen(); });
      // Erst eine Zwischenantwort, dann darf der Test abbrechen. Warum: siehe
      // den Kommentar am Ende von startServer().
      res.writeProcessing();
      req.socket.write("", () => ajaxErreicht());
      return;
    }
    html += 1;
    res.setHeader("content-type", "text/html");
    res.end('<a href="/show/demo">Demo</a>');
  });
  await new Promise(resolve => app.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  // Warum die offene Ajax-Antwort mit "102 Processing" beginnt (gemessen
  // 9.12.2026, Windows, Node 22.23, undici 6.27): undici zerstoert den Socket
  // beim Abbruch zuverlaessig und sofort. Hatte der Server auf der Verbindung
  // aber noch kein einziges Byte gesendet, schloss Windows den Client-Socket
  // gelegentlich abrupt (die Client-Seite verschwand sofort aus netstat statt
  // in TIME_WAIT zu gehen). Dieses RST kam beim Server nie an: dessen Seite
  // blieb "hergestellt", Node las weiter und erfuhr nie davon. Keine Frist
  // half; auch eine Nachfrage nach dem Abbruch ging ins Leere.
  // Bei frischem Prozess scheiterte so etwa jeder zehnte Lauf, mit
  // Zwischenantwort vorab keiner (0/40 frisch, 0/300 in einem Prozess).
  // 1xx statt echter Kopfzeilen, damit beim Client kein Response-Objekt
  // entsteht: fetch ignoriert Status unter 200. Ein uebrig gebliebenes
  // Response-Objekt koennte beim Aufraeumen durch den Garbage Collector die
  // Verbindung schliessen und so eine Suche bestehen lassen, die das Signal
  // gar nicht an fetch weitergibt. So gilt weiter: haelt der Client die
  // Verbindung offen, kommt kein "close", und die Pruefung scheitert.
  return { base, erreicht, geschlossen, counts: () => ({ ajax, html, ajaxClosed }), close: () => {
    app.closeAllConnections();
    return new Promise(resolve => app.close(resolve));
  } };
}

(async () => {
  const server = await startServer();
  try {
    const context = {
      fetch, Headers, AbortSignal, URL, URLSearchParams, Set, Array, String, Object, Promise, Number,
      setTimeout, clearTimeout,
      // Die Uebersetzung fremdsprachiger Titel haengt am Metadaten-Tor des
      // Relays; hier geht es um den Weg durch Ajax, HTML und Varianten.
      fremdtitelSuchen: async () => [],
      // Das echte Modul und kein Platzhalter: die Suche entscheidet mit
      // derselben Beweisregel wie der Player, ob eine Antwort eine Sperre ist
      // (Cloudflare, DDoS-Guard). Eine Attrappe hier wuerde genau die Frage
      // wegstubben, an der die Suche zuletzt vorbeigelaufen ist.
      cfSession: require("../src/cf-session"),
      schnellsuche: require("../src/schnellsuche"),
      providerModel: { buildSearchUrl: (provider, query) => `${provider.startUrl}/search?q=${encodeURIComponent(query)}` },
      enabledProviders: () => [],
      searchQueryVariants: query => [query, `${query}-alias`],
      usesAniWorldAjaxSearch: provider => provider.ajax === true,
      absoluteHttpUrl: (href, base) => new URL(href, base).href,
      isNoiseUrl: () => false, isProviderResultUrl: () => true,
      usableResultTitle: value => String(value || "").replace(/<[^>]*>/g, "").trim(),
      cleanAnchorText: value => String(value || "").replace(/<[^>]*>/g, "").trim(),
      titleFromPath: () => "", isNoiseTitle: () => false, matchesQuery: () => true,
      queryTokens: () => [],
      extractSearchLinks: (html, base) => html.includes("Demo") ? [{ title: "Demo", url: new URL("/show/demo", base).href }] : [],
      providerSearchFailure: (provider, searchUrl, error) => ({ providerId: provider.id, searchUrl, error, results: [] })
    };
    vm.createContext(context); vm.runInContext(actualSearch, context);
    const ajaxProvider = { id: "ani", name: "AniWorld", startUrl: server.base, ajax: true };
    const controller = new AbortController();
    const cancelled = context.searchProvider(ajaxProvider, "alt", controller.signal);
    await innerhalb(server.erreicht, "Ajax-Anfrage erreicht den lokalen Server nicht");
    controller.abort();
    // Mit Frist: fehlt das Signal ganz, haengt die Suche sonst endlos, statt
    // dass die Pruefung scheitert.
    await innerhalb(assert.rejects(cancelled, error => error.name === "AbortError"), "Abbruch erreicht die Ajax-Suche nicht");
    await innerhalb(server.geschlossen, "Fetch-Abbruch schliesst die offene Ajax-Antwort nicht");
    check("abgebrochenes Ajax startet weder HTML-Fallback noch Alias-Variante", server.counts().ajax === 1 && server.counts().html === 0);
    check("Ajax-Fetch erhielt und befolgte das Signal", server.counts().ajaxClosed >= 1);

    const htmlProvider = { id: "html", name: "HTML", startUrl: server.base, ajax: false };
    const fallback = await context.searchProvider(htmlProvider, "demo", new AbortController().signal);
    check("normaler HTML-Fallback bleibt funktionsfaehig", fallback.results.length === 1 && fallback.results[0].title === "Demo");

    const coordinator = createSearchCoordinator({ ttlMs: 1000, maxEntries: 4 });
    const before = server.counts().html;
    const run = () => coordinator.request({ key: "same-provider-snapshot", owner: "renderer", execute: signal => context.searchAllProviders("demo", signal, [htmlProvider]) });
    await run(); await run();
    check("identische erfolgreiche Hauptprozess-Suche wird einmal ausgefuehrt", server.counts().html === before + 1);

    // Keine geratenen Wartezeiten: der langsame Anbieter wird explizit erst
    // nach der ersten nutzbaren Antwort freigegeben. Promise.all allein haette
    // bis dahin exakt null Treffer an den Renderer geliefert.
    const originalProvider = context.searchProvider;
    let releaseSlow, firstProgress;
    const slowGate = new Promise(resolve => { releaseSlow = resolve; });
    const first = new Promise(resolve => { firstProgress = resolve; });
    let completed = false;
    const snapshots = [];
    context.searchProvider = async provider => {
      if (provider.id === "slow") await slowGate;
      return { providerId: provider.id, results: [{ title: provider.id, url: `${server.base}/${provider.id}` }] };
    };
    const selected = [{ ...htmlProvider, id: "slow" }, { ...htmlProvider, id: "fast" }];
    const incremental = context.searchAllProviders("demo", new AbortController().signal, selected, 2000, snapshot => {
      snapshots.push(snapshot);
      firstProgress(snapshot);
    }).then(results => { completed = true; return results; });
    const early = await innerhalb(first, "fertiger Anbieter wartet weiterhin auf langsamen Anbieter");
    check("erster Treffer erscheint bei weiterhin blockiertem zweitem Anbieter", !completed && early.length === 1 && early[0].providerId === "fast");
    releaseSlow();
    const final = await incremental;
    check("alle Provider bleiben im Endergebnis und behalten ihre Auswahlreihenfolge",
      final.map(provider => provider.providerId).join(",") === "slow,fast"
      && snapshots.at(-1).map(provider => provider.providerId).join(",") === "slow,fast");
    context.searchProvider = originalProvider;
  } finally { await server.close(); }
  console.log(`${checks.filter(Boolean).length}/${checks.length} bestanden`);
  process.exit(checks.every(Boolean) ? 0 : 1);
})().catch(error => { console.error(error); process.exit(1); });
