"use strict";

// Derselbe Sitzungsabruf versorgt Browser und Hochrechner. Nur zuvor registrierte
// Medienadressen sind erreichbar. Der lokale Eingang puffert keine Videodatei.
const http = require("node:http");
const crypto = require("node:crypto");
const { once } = require("node:events");
const { finished } = require("node:stream/promises");

const MANIFEST_MAX = 4 * 1024 * 1024;
const ROUTEN_MAX = 20000;
const SENSIBEL = new Set(["cookie", "authorization", "proxy-authorization"]);
const KOPF_VERBOTEN = new Set(["host", "connection", "content-length", "transfer-encoding", "accept-encoding", "range"]);
const ANTWORT_KOEPFE = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified", "cache-control"];

function webAdresse(wert, basis) {
  const url = new URL(wert, basis);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("Medienadresse nicht unterstützt");
  url.hash = "";
  return url.href;
}

function xmlLesen(wert) {
  return wert.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_g, n) => {
    if (n[0] === "#") {
      const code = n[1].toLowerCase() === "x" ? parseInt(n.slice(2), 16) : Number(n.slice(1));
      if (!(code > 0 && code <= 0x10ffff)) throw new Error("Ungültiger XML-Zeichenwert");
      return String.fromCodePoint(code);
    }
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n.toLowerCase()];
  });
}

function xmlSchreiben(wert) {
  return wert.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function attribut(tag, name) {
  const treffer = new RegExp("\\s" + name + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1").exec(tag);
  return treffer ? xmlLesen(treffer[2]) : "";
}

function dashUmschreiben(text, basis, registrieren) {
  if (/<!DOCTYPE|<!ENTITY|\bxlink:href\s*=/i.test(text)) throw new Error("Externes DASH-XML wird nicht unterstützt");
  if (/<(?:[\w.-]+:)?ContentProtection\b/i.test(text)) throw new Error("Geschütztes DASH wird nicht unterstützt");
  // Ein kleiner struktureller Leser erhält alle Zeitachsen und Attribute. Nur
  // Medien-URIs werden ersetzt. Externe XML-Entitäten werden niemals aufgelöst.
  const wurzel = { kinder: [] }, stapel = [wurzel];
  const muster = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  let ab = 0;
  for (const treffer of text.matchAll(muster)) {
    stapel.at(-1).kinder.push(text.slice(ab, treffer.index));
    const tag = treffer[0];
    ab = treffer.index + tag.length;
    if (/^<\//.test(tag)) {
      const ende = /^<\/\s*([\w:.-]+)\s*>$/.exec(tag);
      if (!ende || stapel.length === 1 || stapel.at(-1).name !== ende[1]) throw new Error("Ungültiges DASH-XML");
      stapel.pop().ende = tag;
    } else if (/^<[!?]/.test(tag)) stapel.at(-1).kinder.push(tag);
    else {
      const name = /^<([\w:.-]+)/.exec(tag)?.[1];
      if (!name) throw new Error("Ungültiges DASH-Element");
      const knoten = { name, tag, kinder: [], ende: "" };
      stapel.at(-1).kinder.push(knoten);
      if (!/\/\s*>$/.test(tag)) stapel.push(knoten);
    }
  }
  stapel.at(-1).kinder.push(text.slice(ab));
  if (stapel.length !== 1 || !wurzel.kinder.some(k => typeof k !== "string" && k.name.split(":").at(-1) === "MPD")) {
    throw new Error("Ungültiges DASH-Manifest");
  }
  const lokalName = k => k.name.split(":").at(-1);
  const basisText = k => xmlLesen(k.kinder.map(t => {
    if (typeof t !== "string") throw new Error("Ungültige DASH-BaseURL");
    return t.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1");
  }).join("").trim());
  const vorlageErben = (eigene, geerbte) => {
    if (!eigene) return geerbte;
    if (!geerbte) return eigene;
    let tag = eigene.tag;
    for (const treffer of geerbte.tag.matchAll(/\s([\w:.-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
      if (!new RegExp("\\s" + treffer[1] + "\\s*=").test(tag)) {
        tag = tag.replace(/\/?\s*>$/, ende => " " + treffer[1] + '="' + xmlSchreiben(xmlLesen(treffer[3])) + '"' + ende);
      }
    }
    const kinder = eigene.kinder.some(k => typeof k !== "string") ? eigene.kinder : geerbte.kinder;
    let ende = eigene.ende;
    if (kinder.length && /\/\s*>$/.test(tag)) {
      tag = tag.replace(/\/\s*>$/, ">");
      ende = `</${eigene.name}>`;
    }
    return { ...eigene, tag, kinder, ende };
  };
  const rendern = (knoten, elternBasis, geerbteVorlage = null) => {
    if (typeof knoten === "string") return knoten;
    let tag = knoten.tag;
    let eigeneBasis = attribut(tag, "xml:base") ? webAdresse(attribut(tag, "xml:base"), elternBasis) : elternBasis;
    tag = tag.replace(/\sxml:base\s*=\s*(["'])[\s\S]*?\1/g, "");
    const basen = knoten.kinder.filter(k => typeof k !== "string" && lokalName(k) === "BaseURL");
    const effektiveBasis = basen.length ? webAdresse(basisText(basen[0]), eigeneBasis) : eigeneBasis;
    const name = lokalName(knoten);
    if (name === "BaseURL" || name === "Location") {
      return tag + xmlSchreiben(registrieren(webAdresse(basisText(knoten), elternBasis), name === "Location" ? "dash" : "datei")) + knoten.ende;
    }
    const felder = name === "SegmentTemplate" ? ["media", "initialization", "index", "bitstreamSwitching"]
      : name === "SegmentURL" ? ["media", "index"]
        : ["Initialization", "RepresentationIndex", "BitstreamSwitching"].includes(name) ? ["sourceURL"] : [];
    for (const feld of felder) tag = tag.replace(new RegExp("(\\s" + feld + "\\s*=\\s*)([\"'])([\\s\\S]*?)\\2", "g"),
      (_g, vor, zitat, wert) => vor + '"' + xmlSchreiben(registrieren(webAdresse(xmlLesen(wert), effektiveBasis), "datei", name === "SegmentTemplate")) + '"');
    if (name === "UTCTiming" && /urn:mpeg:dash:utc:http-(?:xsdate|iso|head):/i.test(attribut(tag, "schemeIdUri"))) {
      tag = tag.replace(/(\svalue\s*=\s*)(["'])([\s\S]*?)\2/, (_g, vor, _q, wert) => vor + '"' + xmlSchreiben(registrieren(webAdresse(xmlLesen(wert), effektiveBasis), "datei")) + '"');
    }
    const eigeneVorlage = knoten.kinder.find(k => typeof k !== "string" && lokalName(k) === "SegmentTemplate");
    const vorlage = vorlageErben(eigeneVorlage, geerbteVorlage);
    let kinder = knoten.kinder;
    // Eine absolute lokale Vorlagenadresse darf eine BaseURL in einer darunter
    // liegenden Representation nicht übergehen. Dort die geerbte Vorlage erneut
    // gegen die wirkliche Medienbasis auflösen.
    if (name === "Representation" && vorlage) {
      kinder = eigeneVorlage ? kinder.map(k => k === eigeneVorlage ? vorlage : k) : [...kinder, vorlage];
    }
    return tag + kinder.map(k => rendern(k, typeof k !== "string" && lokalName(k) === "BaseURL" ? eigeneBasis : effektiveBasis, vorlage)).join("") + knoten.ende;
  };
  return wurzel.kinder.map(k => rendern(k, basis)).join("");
}

function hlsUmschreiben(text, basis, registrieren) {
  if (!/^\s*#EXTM3U/.test(text)) throw new Error("Ungültiges HLS-Manifest");
  return text.split(/\r?\n/).map(zeile => {
    if (/^#EXT-X-(?:SESSION-)?KEY:/i.test(zeile) && !/METHOD=NONE(?:,|$)/i.test(zeile)
      && (!/METHOD=AES-128(?:,|$)/i.test(zeile) || /KEYFORMAT="(?!identity")/i.test(zeile))) {
      throw new Error("Geschütztes HLS wird nicht unterstützt");
    }
    if (zeile && !zeile.startsWith("#")) return registrieren(webAdresse(zeile.trim(), basis), "auto");
    return zeile.replace(/URI="([^"]+)"/g, (_g, uri) => 'URI="' + registrieren(webAdresse(uri, basis), "auto") + '"');
  }).join("\n");
}

async function manifestText(antwort) {
  if (Number(antwort.headers.get("content-length")) > MANIFEST_MAX) throw new Error("Medienmanifest zu groß");
  const leser = antwort.body?.getReader();
  if (!leser) throw new Error("Medienmanifest fehlt");
  const teile = [];
  let laenge = 0;
  try {
    for (;;) {
      const { value, done } = await leser.read();
      if (done) return Buffer.concat(teile).toString("utf8");
      laenge += value.byteLength;
      if (laenge > MANIFEST_MAX) throw new Error("Medienmanifest zu groß");
      teile.push(Buffer.from(value));
    }
  } finally { await leser.cancel().catch(() => {}); }
}

async function oeffnen({ adresse, kopfzeilen = {}, abruf = fetch, typ = "datei" }) {
  const original = webAdresse(adresse), originalOrigin = new URL(original).origin;
  const token = crypto.randomBytes(24).toString("hex");
  const routen = new Map(), bekannt = new Map(), anfragen = new Set(), verbindungen = new Set();
  let basis = "", beendet = false;
  const kopf = new Headers();
  for (const [name, wert] of Object.entries(kopfzeilen)) if (!KOPF_VERBOTEN.has(name.toLowerCase()) && wert != null) kopf.set(name, String(wert));
  kopf.set("accept-encoding", "identity");

  function registrieren(ziel, art = "auto", vorlage = false) {
    ziel = webAdresse(ziel);
    const schluessel = `${art}|${vorlage}|${ziel}`;
    if (bekannt.has(schluessel)) return bekannt.get(schluessel);
    if (routen.size >= ROUTEN_MAX) throw new Error("Zu viele Medienadressen");
    const id = crypto.randomBytes(12).toString("hex");
    const platzhalter = vorlage ? [...ziel.matchAll(/\$(RepresentationID|Number|Bandwidth|Time)(?:%0\d+d)?\$/g)] : [];
    const suffix = art === "dash" ? ".mpd" : art === "hls" ? ".m3u8"
      : /\.[a-z0-9]{1,6}$/i.exec(new URL(ziel).pathname)?.[0] || ".bin";
    const ende = platzhalter.length ? platzhalter.map(p => p[0]).join("-") + suffix : "medium" + suffix;
    const lokal = `${basis}/${token}/${id}/${ende}`;
    routen.set(id, { ziel, art, platzhalter,
      muster: new RegExp("^" + (platzhalter.length ? platzhalter.map(p => p[1] === "RepresentationID" ? "([a-zA-Z0-9_.-]+)" : "(\\d+)").join("-") + suffix.replace(".", "\\.") : ende.replace(".", "\\.")) + "$") });
    bekannt.set(schluessel, lokal);
    return lokal;
  }

  const server = http.createServer(async (anfrage, antwort) => {
    const signal = new AbortController();
    const abbrechen = () => { if (!antwort.writableFinished) signal.abort(); };
    anfragen.add(signal);
    antwort.once("close", abbrechen);
    try {
      if (beendet || anfrage.headers.host !== new URL(basis).host || (anfrage.headers.origin && anfrage.headers.origin !== basis)) {
        antwort.writeHead(403).end(); return;
      }
      if (anfrage.method !== "GET" && anfrage.method !== "HEAD") { antwort.writeHead(405, { Allow: "GET, HEAD" }).end(); return; }
      const pfad = new URL(anfrage.url, basis);
      const teil = pfad.pathname.split("/");
      const route = teil.length === 4 && teil[1] === token && !pfad.search ? routen.get(teil[2]) : null;
      const werte = route?.muster.exec(teil[3] || "");
      if (!werte) { antwort.writeHead(404).end(); return; }
      let ziel = route.ziel;
      for (let i = 0; i < route.platzhalter.length; i++) ziel = ziel.replace(route.platzhalter[i][0], werte[i + 1]);
      ziel = ziel.replace(/\$\$/g, "$");
      let empfang;
      for (let schritt = 0; schritt <= 8; schritt++) {
        const headers = new Headers(kopf);
        if (new URL(ziel).origin !== originalOrigin) for (const name of SENSIBEL) headers.delete(name);
        if (anfrage.headers.range) headers.set("range", anfrage.headers.range);
        if (anfrage.headers["if-range"]) headers.set("if-range", anfrage.headers["if-range"]);
        empfang = await abruf(ziel, { method: anfrage.method, headers, signal: signal.signal, credentials: "include", redirect: "manual" });
        if (![301, 302, 303, 307, 308].includes(empfang.status)) break;
        const ort = empfang.headers.get("location");
        await empfang.body?.cancel().catch(() => {});
        if (!ort || schritt === 8) throw new Error("Medienweiterleitung fehlgeschlagen");
        ziel = webAdresse(ort, empfang.url || ziel);
      }
      if (!empfang) throw new Error("Medienantwort fehlt");
      const letzteAdresse = empfang.url || ziel;
      const mime = empfang.headers.get("content-type") || "";
      const format = route.art === "dash" || /dash\+xml/i.test(mime) || /\.mpd(?:[?#]|$)/i.test(letzteAdresse) ? "dash"
        : route.art === "hls" || /(?:mpegurl)/i.test(mime) || /\.m3u8(?:[?#]|$)/i.test(letzteAdresse) ? "hls" : "datei";
      const koepfe = { "cache-control": "no-store" };
      for (const name of ANTWORT_KOEPFE) {
        const wert = empfang.headers.get(name);
        if (wert != null && !(name === "content-length" && empfang.headers.get("content-encoding"))) koepfe[name] = wert;
      }
      if (empfang.ok && format !== "datei" && anfrage.method !== "HEAD") {
        const text = await manifestText(empfang);
        const lokal = format === "dash" ? dashUmschreiben(text, letzteAdresse, registrieren) : hlsUmschreiben(text, letzteAdresse, registrieren);
        koepfe["content-type"] = format === "dash" ? "application/dash+xml" : "application/vnd.apple.mpegurl";
        koepfe["content-length"] = Buffer.byteLength(lokal);
        delete koepfe["content-range"];
        antwort.writeHead(200, koepfe).end(lokal);
      } else {
        antwort.writeHead(empfang.status, koepfe);
        if (anfrage.method === "HEAD" || !empfang.body) { await empfang.body?.cancel().catch(() => {}); antwort.end(); }
        else {
          const leser = empfang.body.getReader();
          try {
            for (;;) {
              const { value, done } = await leser.read();
              if (done) break;
              if (!antwort.write(value)) await once(antwort, "drain", { signal: signal.signal });
            }
            antwort.end();
            await finished(antwort, { cleanup: true });
          } finally { await leser.cancel().catch(() => {}); }
        }
      }
    } catch (fehler) {
      if (!antwort.headersSent && !signal.signal.aborted) antwort.writeHead(502, { "content-type": "text/plain; charset=utf-8" }).end("Die Medienquelle konnte nicht gelesen werden.");
      else antwort.destroy();
    } finally { anfragen.delete(signal); antwort.off("close", abbrechen); }
  });
  server.on("connection", socket => { verbindungen.add(socket); socket.once("close", () => verbindungen.delete(socket)); });
  await new Promise((fertig, fehler) => { server.once("error", fehler); server.listen(0, "127.0.0.1", () => { server.off("error", fehler); fertig(); }); });
  basis = `http://127.0.0.1:${server.address().port}`;
  return {
    adresse: registrieren(original, typ),
    beenden() {
      if (beendet) return;
      beendet = true;
      for (const signal of anfragen) signal.abort();
      for (const socket of verbindungen) socket.destroy();
      server.close();
      routen.clear(); bekannt.clear();
    }
  };
}

module.exports = { oeffnen };
