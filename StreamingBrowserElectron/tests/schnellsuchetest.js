"use strict";

// Die tote AniWorld-Schnellsuche (/ajax/search, 404 seit dem Plattformumzug
// im November 2026) darf nicht vor jeder Suche und jeder Variante gefragt
// werden. Erst das Modul, dann der echte Suchweg aus main.js gegen einen
// lokalen Server: nach dem ersten 404 geht keine Variante mehr an /ajax/search.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
const schnellsuche = require("../src/schnellsuche");

const checks = [];
const check = (name, value) => { checks.push(Boolean(value)); console.log(`${value ? "OK  " : "FAIL"}  ${name}`); };

let uhr = 1_000_000;
const stand = schnellsuche.erstellen({ jetzt: () => uhr, ruheMs: 60_000 });
const ANI = "https://aniworld.to/ajax/search";
check("ohne Vorgeschichte wird gefragt", stand.fragen(ANI));
stand.antwort(ANI, 404, false);
check("nach 404 schweigt die Adresse", !stand.fragen(ANI) && !stand.fragen("https://ANIWORLD.to/ajax/search"));
uhr += 59_999;
check("bis kurz vor Ende der Ruhe", !stand.fragen(ANI));
uhr += 1;
check("nach der Ruhe wird einmal neu gefragt", stand.fragen(ANI));
stand.antwort("https://a.example/x", 405, false); stand.antwort("https://b.example/x", 410, false);
check("405 und 410 zaehlen als weg", !stand.fragen("https://a.example/x") && !stand.fragen("https://b.example/x"));
for (const status of [0, 429, 500, 502, 503, 403]) stand.antwort(ANI, status, false);
check("Stoerungen und Netzfehler sagen nichts ueber die Adresse", stand.fragen(ANI));
stand.antwort(ANI, 404, false); stand.antwort(ANI, 200, true);
check("eine brauchbare Antwort hebt die Ruhe auf", stand.fragen(ANI));
stand.antwort(ANI, 404, false);
check("andere Anbieter bleiben unberuehrt", stand.fragen("https://aniworld.cx/ajax/search"));
check("Standardruhe sind sechs Stunden", schnellsuche.RUHE_MS === 6 * 60 * 60 * 1000);

const source = fs.readFileSync(path.join(__dirname, "..", "src", "main.js"), "utf8");
const from = source.indexOf("async function searchAllProviders(");
const to = source.indexOf("// --- Das Bild eines Treffers", from);
assert.ok(from >= 0 && to > from, "Suchfunktionen in main.js nicht gefunden");

(async () => {
  let ajax = 0, html = 0, ajaxStatus = 404;
  const app = http.createServer((req, res) => {
    if (req.url === "/ajax/search") {
      ajax += 1;
      res.statusCode = ajaxStatus;
      res.setHeader("content-type", ajaxStatus === 200 ? "application/json" : "text/html");
      res.end(ajaxStatus === 200 ? "[]" : "not found");
      return;
    }
    html += 1;
    res.setHeader("content-type", "text/html");
    res.end('<a href="/anime/demo">Demo</a>');
  });
  await new Promise(resolve => app.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    const context = {
      fetch, Headers, AbortSignal, URL, URLSearchParams, Set, Array, String, Object, Promise, Number,
      setTimeout, clearTimeout, fremdtitelSuchen: async () => [],
      cfSession: require("../src/cf-session"), schnellsuche,
      providerModel: { buildSearchUrl: (provider, query) => `${provider.startUrl}/suche?term=${encodeURIComponent(query)}` },
      enabledProviders: () => [],
      searchQueryVariants: query => [query, `${query}-alias`, `${query}-kern`],
      usesAniWorldAjaxSearch: () => true,
      absoluteHttpUrl: (href, b) => new URL(href, b).href,
      isNoiseUrl: () => false, isProviderResultUrl: () => true,
      usableResultTitle: value => String(value || "").trim(), cleanAnchorText: value => String(value || "").trim(),
      titleFromPath: () => "", isNoiseTitle: () => false, matchesQuery: () => true, queryTokens: () => [],
      extractSearchLinks: (text, b) => text.includes("Demo") ? [{ title: "Demo", url: new URL("/anime/demo", b).href }] : [],
      providerSearchFailure: (provider, searchUrl, error) => ({ providerId: provider.id, searchUrl, error, results: [] })
    };
    vm.createContext(context); vm.runInContext(source.slice(from, to), context);
    const provider = { id: "ani", name: "AniWorld", startUrl: base };

    const erste = await context.searchProvider(provider, "demo", new AbortController().signal);
    check("die Suchseite liefert trotz totem Ajax Treffer", erste.results.length === 1);
    check("nur die allererste Anfrage ging an /ajax/search", ajax === 1);
    const vorher = ajax;
    await context.searchProvider(provider, "naechste", new AbortController().signal);
    check("eine weitere Suche fragt die tote Adresse nicht mehr", ajax === vorher && html >= 2);
  } finally {
    app.closeAllConnections();
    await new Promise(resolve => app.close(resolve));
  }
  console.log(`${checks.filter(Boolean).length}/${checks.length} bestanden`);
  process.exit(checks.every(Boolean) ? 0 : 1);
})().catch(error => { console.error(error); process.exit(1); });
