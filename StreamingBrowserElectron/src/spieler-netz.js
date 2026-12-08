"use strict";

const { Readable } = require("node:stream");
const cfSession = require("./cf-session");

const ANTWORT_PROBE_MAX = 64 * 1024;

function erwarteterTyp(url) {
  const adresse = String(url || "");
  if (/\.m3u8(?:[?#]|$)/i.test(adresse)) return "hls";
  if (/\.mpd(?:[?#]|$)/i.test(adresse)) return "dash";
  if (/\.mp4(?:[?#]|$)/i.test(adresse)) return "mp4";
  return "stream";
}

async function antwortProbe(response) {
  if (!response?.body) return "";
  const contentType = cfSession.header(response.headers, "content-type").toLowerCase();
  const status = Number(response.status) || 0;
  const expected = erwarteterTyp(response.url);
  const textartig = !contentType || /(?:html|text|json|xml|mpegurl|dash)/.test(contentType)
    || (contentType.includes("octet-stream") && ["hls", "dash"].includes(expected));
  if (!textartig && status !== 403 && status !== 503
    && cfSession.header(response.headers, "cf-mitigated").toLowerCase() !== "challenge") return "";
  const laenge = Number(cfSession.header(response.headers, "content-length") || 0);
  if (Number.isFinite(laenge) && laenge > 1024 * 1024) return "";

  const reader = response.clone().body?.getReader?.();
  if (!reader) return "";
  const teile = [];
  let gelesen = 0;
  const bis = Date.now() + 1500;
  try {
    while (gelesen < ANTWORT_PROBE_MAX && Date.now() < bis) {
      let uhr;
      const restzeit = Math.max(1, bis - Date.now());
      const ergebnis = await Promise.race([
        reader.read(),
        new Promise((resolve) => { uhr = setTimeout(() => resolve({ timeout: true }), restzeit); })
      ]);
      clearTimeout(uhr);
      if (ergebnis?.timeout || ergebnis?.done) break;
      const teil = ergebnis.value instanceof Uint8Array ? ergebnis.value : new Uint8Array(ergebnis.value || []);
      if (!teil.length) continue;
      const rest = ANTWORT_PROBE_MAX - gelesen;
      teile.push(teil.subarray(0, rest));
      gelesen += Math.min(rest, teil.length);
    }
  } catch {
    return "";
  } finally {
    reader.cancel().catch(() => {});
  }
  const zusammen = new Uint8Array(gelesen);
  let stelle = 0;
  for (const teil of teile) { zusammen.set(teil, stelle); stelle += teil.length; }
  return new TextDecoder("utf-8", { fatal: false }).decode(zusammen);
}

function httpAdresse(wert) {
  try {
    const url = new URL(wert);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

/** CORS nur fuer die lokale Playerseite, ohne die Browser-Sicherheitsgrenzen abzuschalten. */
function medienHandler(laden, optionen = {}) {
  return async request => {
    const origin = request.headers.get("origin");
    if (!httpAdresse(request.url) || (origin && origin !== "null")
      || !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return new Response(null, { status: 403 });
    }
    const cors = {
      "Access-Control-Allow-Origin": "null",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type",
      "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      const response = await laden(request);
      const probeBody = await antwortProbe(response);
      const expected = erwarteterTyp(request.url);
      const zustand = cfSession.klassifizieren({ status: response.status, headers: response.headers, body: probeBody, expected });
      const details = { url: request.url, finalUrl: response.url || request.url, status: response.status,
        headers: response.headers, requestHeaders: request.headers, body: probeBody, expected, responseType: zustand.type };
      if (zustand.challenge) {
        Promise.resolve(optionen.onChallenge?.(details)).catch(() => {});
      } else {
        Promise.resolve(optionen.onResponse?.({ ...details, zustand })).catch(() => {});
      }
      const headers = new Headers(response.headers);
      const location = headers.get("location");
      if (location && !httpAdresse(new URL(location, request.url).href)) return new Response(null, { status: 403 });
      for (const [name, value] of Object.entries(cors)) headers.set(name, value);
      // Electron liefert bereits dekomprimierte Daten. Chromium darf sie nicht erneut entpacken.
      if (headers.has("content-encoding")) {
        if (response.status === 206 && headers.get("content-encoding") !== "identity") {
          response.body?.cancel().catch(() => {});
          return new Response(null, { status: 502, headers: cors });
        }
        headers.delete("content-encoding");
        headers.delete("content-length");
      }
      const body = request.method === "HEAD" || [204, 205, 304].includes(response.status) ? null : response.body;
      return new Response(body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      Promise.resolve(optionen.onError?.(error)).catch(() => {});
      return new Response(null, { status: 502, headers: cors });
    }
  };
}

function medienAbruf(request, sitzung, zusaetzlicheKopfzeilen = {}) {
  const { net } = require("electron");
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(request.headers);
    // Die lokale Player-Partition darf ihre eigenen Cookies nicht in die
    // Provider-Sitzung einschleusen. Electron setzt die gueltigen, zur
    // Zieldomain passenden Cookies ausschliesslich aus transportSitzung.
    delete headers.cookie;
    delete headers.cookie2;
    // x-elfix-zugang: nur fuer den Strom des eigenen Hochrechners (127.0.0.1).
    for (const name of ["user-agent", "referer", "origin", "x-elfix-zugang"]) {
      const wert = cfSession.header(zusaetzlicheKopfzeilen, name);
      if (wert) headers[name] = wert;
    }
    if (request.headers.has("range")) headers["accept-encoding"] = "identity";
    const abruf = net.request({ url: request.url, method: request.method, headers,
      session: sitzung, useSessionCookies: true, bypassCustomProtocolHandlers: true, redirect: "manual" });
    const abbrechen = () => {
      reject(new Error("Medienabruf abgebrochen"));
      abruf.abort();
    };
    const aufraeumen = () => request.signal.removeEventListener("abort", abbrechen);
    request.signal.addEventListener("abort", abbrechen, { once: true });
    abruf.on("abort", () => {
      aufraeumen();
      reject(new Error("Medienabruf abgebrochen"));
    });
    abruf.on("error", error => { aufraeumen(); reject(error); });
    // Electron 44 kann den schreibenden Request vor der Antwort schliessen.
    // Erst das Ende der Antwort beendet daher die Signalbindung.
    // net.fetch wirft bei redirect:'manual'. Das Request-Ereignis laesst uns
    // den Hop hingegen als echte 3xx-Antwort an Chromium weitergeben.
    abruf.on("redirect", (status, _methode, ziel) => {
      try { resolve(new Response(null, { status, headers: { Location: ziel } })); }
      catch (error) { reject(error); }
      abruf.abort();
    });
    abruf.on("response", response => {
      response.once("end", aufraeumen);
      response.once("error", aufraeumen);
      response.once("aborted", aufraeumen);
      try {
        const responseHeaders = new Headers();
        for (const [key, values] of Object.entries(response.headers)) {
          for (const value of Array.isArray(values) ? values : [values]) responseHeaders.append(key, String(value));
        }
        const body = request.method === "HEAD" || [204, 205, 304].includes(response.statusCode)
          ? null : Readable.toWeb(response);
        resolve(new Response(body, { status: response.statusCode, headers: responseHeaders }));
      } catch (error) {
        reject(error);
        abruf.abort();
      }
    });
    if (request.signal.aborted) abbrechen();
    else abruf.end();
  });
}

function einrichten(sitzung, transportSitzung = sitzung, optionen = {}) {
  const handler = medienHandler(request => medienAbruf(request, transportSitzung,
    typeof optionen.requestHeaders === "function" ? optionen.requestHeaders(request) : optionen.requestHeaders), optionen);
  sitzung.protocol.handle("https", handler);
  sitzung.protocol.handle("http", handler);
  sitzung.setPermissionRequestHandler((_inhalt, _recht, antwort) => antwort(false));
  // Nur die Pruefung fuer Geraetenamen (Einstellungen > Ton > Ausgabegeraet):
  // der Player findet das gewaehlte Geraet ueber seinen Namen. Anfragen -
  // Mikrofon, Kamera, alles andere - bleiben abgelehnt.
  sitzung.setPermissionCheckHandler((_inhalt, recht, herkunft, details) =>
    String(herkunft || "").startsWith("file://")
    && ((recht === "media" && details?.mediaType === "audio") || recht === "speaker-selection"));
}

module.exports = { medienHandler, medienAbruf, einrichten, antwortProbe, erwarteterTyp };
