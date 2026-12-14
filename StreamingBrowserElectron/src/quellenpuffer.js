"use strict";

/*
 * Quellenpuffer des Hochrechners (10.12.2026).
 *
 * Gemessen an einer echten VOE-Folge: die Kette (ffmpeg -> aji -> Stuecke)
 * blieb bei jeder Stueckgrenze der Quelle stehen - Bild bei 12 s, der Ton lief
 * bis 24 s weiter, ffmpeg hing mit frisch aufgebauter Verbindung am naechsten
 * Videostueck. Danach startete der Waechter die Kette neu ("rechnet seit 8 s
 * kein Bild"), jedes Mal ein Ruckler oder Sprung im Player. Allein und schnell
 * gelesen lieferte dieselbe Quelle 6- bis 13-fache Echtzeit ohne einen Haenger.
 * Der Unterschied: in der Kette liest ffmpeg ein VOE-Stueck nur so schnell,
 * wie die Grafikkarte rechnet - die Verbindung bleibt sekundenlang halb
 * gelesen offen, und VOE laesst die naechste dann warten. Fiel der Player
 * zugleich auf die Originalquelle zurueck, kam auch deren erstes Stueck nicht
 * an ("Die Zeitachse der Playlist konnte nicht gelesen werden").
 *
 * Darum laedt jetzt Node jedes Stueck ganz, schnell und mit sauber
 * geschlossener Verbindung in den Speicher, ein paar Stuecke voraus, und
 * ffmpeg liest nur noch von 127.0.0.1. Wie langsam die Karte rechnet, sieht
 * VOE nicht mehr.
 */

const VORLAUF = 3;
const BEHALTEN = 2;
const ZEIT_MS = 20000;
const VERSUCHE = 3;

const net = require("node:net");
const fs = require("node:fs/promises");
const path = require("node:path");

const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

/** Schreibt und wartet, wenn die Pipe voll ist (ffmpeg liest so schnell, wie die Karte rechnet). */
function schreibenMitDruck(verbindung, roh) {
  return new Promise((fertig) => {
    if (verbindung.destroyed) { fertig(false); return; }
    if (verbindung.write(roh)) { fertig(true); return; }
    const weiter = () => { verbindung.off("drain", weiter); verbindung.off("close", weiter); fertig(!verbindung.destroyed); };
    verbindung.on("drain", weiter);
    verbindung.on("close", weiter);
  });
}

/*
 * Zeitachse aus dem fMP4 selbst (11.12.2026). Die Laengen in VOEs Liste
 * stimmen fuer das Bild nicht: alle "12 s", doch Stueck 1 beginnt bei 16 s,
 * Stueck 27 bei 328 statt 324 s (geschnitten wird an Schluesselbildern). Ein
 * Einstieg nach der Liste lag so bis zu 4 s daneben. mdhd (im Init-Stueck)
 * nennt die Zeitskala, tfdt (in jedem Stueck) den Beginn.
 */
function kiste(roh, typ, ab = 0) {
  const stelle = roh.indexOf(Buffer.from(typ, "latin1"), ab);
  return stelle >= 4 ? stelle - 4 : -1;
}

function zeitskala(init) {
  const k = kiste(init, "mdhd");
  if (k < 0 || init.length < k + 32) return 0;
  const version = init[k + 8];
  return init.readUInt32BE(k + 12 + (version === 1 ? 16 : 8));
}

function stueckBeginn(stueck) {
  const k = kiste(stueck, "tfdt");
  if (k < 0 || stueck.length < k + 20) return null;
  return stueck[k + 8] === 1 ? Number(stueck.readBigUInt64BE(k + 12)) : stueck.readUInt32BE(k + 12);
}

/** Zerlegt eine Medienliste: Stuecke, Init-Stueck (fMP4) und alle Zeilen. */
function medienlisteLesen(text, basis) {
  const zeilen = String(text || "").split(/\r?\n/);
  const stuecke = [];
  const dauern = [];
  let init = "";
  let bereich = false;
  let dauer = 0;
  for (const zeile of zeilen) {
    const inf = /^#EXTINF:([\d.]+)/.exec(zeile);
    if (inf) dauer = Number(inf[1]) || 0;
    if (zeile.startsWith("#EXT-X-BYTERANGE")) bereich = true;
    const map = /^#EXT-X-MAP:.*URI="([^"]+)"/.exec(zeile);
    if (map) {
      init = new URL(map[1], basis).href;
      if (/BYTERANGE=/.test(zeile)) bereich = true;
    }
    if (zeile && !zeile.startsWith("#")) {
      stuecke.push(new URL(zeile.trim(), basis).href);
      dauern.push(dauer);
      dauer = 0;
    }
  }
  return { zeilen, stuecke, dauern, init, bereich };
}

/*
 * Die Endung des Originals: ffmpeg nimmt in HLS nur Stuecke mit bekannter
 * Endung an ("not in allowed_segment_extensions").
 */
function endung(adresse) {
  const treffer = /\.(ts|m4s|mp4|m4a|m4v|aac|mp3|vtt)$/i.exec(new URL(adresse).pathname);
  return treffer ? treffer[1].toLowerCase() : "ts";
}

/** Die Medienliste mit lokalen Adressen fuer Stuecke, Init und Schluessel. */
function listeUmschreiben(liste, basis, praefix) {
  let n = 0;
  return liste.zeilen.map((zeile) => {
    if (zeile.startsWith("#EXT-X-MAP:")) return zeile.replace(/URI="[^"]+"/, `URI="${praefix}/init.${liste.init ? endung(liste.init) : "mp4"}"`);
    if (zeile.startsWith("#EXT-X-KEY:")) return zeile.replace(/URI="([^"]+)"/, (_t, uri) => `URI="${new URL(uri, basis).href}"`);
    if (zeile && !zeile.startsWith("#")) {
      const k = n++;
      return `${praefix}/${k}.${endung(liste.stuecke[k])}`;
    }
    return zeile;
  }).join("\n");
}

class Quellenpuffer {
  /**
   * @param {object} o
   * @param {Function} o.abruf fetch
   * @param {{bild: string, ton?: string}} o.spuren Medienlisten der Hoster-Quelle
   */
  constructor({ abruf = fetch, referer = "", agent = "", spuren, vorlauf = VORLAUF, zeitMs = ZEIT_MS, versuche = VERSUCHE }) {
    this.abruf = abruf;
    this.kopf = { ...(agent ? { "user-agent": agent } : {}), ...(referer ? { referer } : {}) };
    this.adressen = { ...spuren };
    this.vorlauf = vorlauf;
    this.zeitMs = zeitMs;
    this.versuche = versuche;
    this.listen = {};
    this.speicher = new Map();
    this.aufPlatte = new Set();
    this.inArbeit = new Map();
    this.laufend = new Set();
    this.beendet = false;
    this.geladen = 0;
  }

  /** Beide Medienlisten holen. Wirft, wenn der Puffer sie nicht tragen kann (Byte-Bereiche). */
  async vorbereiten() {
    for (const [spur, adresse] of Object.entries(this.adressen)) {
      const antwort = await this.abruf(adresse, { headers: this.kopf, redirect: "follow", signal: AbortSignal.timeout(this.zeitMs) });
      if (!antwort.ok) throw new Error(`Medienliste ${spur}: ${antwort.status}`);
      const basis = antwort.url || adresse;
      const liste = medienlisteLesen(await antwort.text(), basis);
      if (liste.bereich) throw new Error(`Medienliste ${spur} nutzt Byte-Bereiche`);
      if (liste.zeilen.some(zeile => /^#EXT-X-KEY:/i.test(zeile)
        && !/(?:^|[:,])\s*METHOD=NONE(?:,|$)/i.test(zeile))) {
        throw new Error(`Medienliste ${spur} braucht Entschlüsselung durch den Demuxer`);
      }
      const initDateien = new Set(liste.zeilen.filter(zeile => zeile.startsWith("#EXT-X-MAP:"))
        .map(zeile => /URI="([^"]+)"/.exec(zeile)?.[1]).filter(Boolean).map(uri => new URL(uri, basis).href));
      if (initDateien.size > 1) throw new Error(`Medienliste ${spur} wechselt das Init-Segment`);
      if (!liste.stuecke.length) throw new Error(`Medienliste ${spur} ohne Stuecke`);
      this.listen[spur] = { ...liste, basis };
    }
    return this;
  }

  spuren() { return Object.keys(this.listen); }

  /** Bereits registrierte Originalsegmente mit dem Encoder teilen, ohne weiteren Vorlauf. */
  segmentAntwort(adresse) {
    if (this.beendet || typeof adresse !== "string") return null;
    for (const [spur, liste] of Object.entries(this.listen)) {
      const teil = adresse === liste.init ? "init" : liste.stuecke.indexOf(adresse);
      if (teil === -1) continue;
      if (teil !== "init") this.aufraeumen(spur, teil);
      return this.laden(spur, teil, adresse).then(roh => new Response(roh, {
        headers: { "content-type": this.art(spur, teil), "content-length": String(roh.length) }
      }));
    }
    return null;
  }

  /** Das Stueck einer Spur, in dem Sekunde `sekunden` liegt, und wann es beginnt. */
  stelle(spur, sekunden) {
    const liste = this.listen[spur];
    let beginn = 0;
    for (let n = 0; n < liste.dauern.length; n++) {
      if (beginn + liste.dauern[n] > sekunden) return { n, beginn };
      beginn += liste.dauern[n];
    }
    const letztes = Math.max(0, liste.dauern.length - 1);
    return { n: letztes, beginn: beginn - (liste.dauern[letztes] || 0) };
  }

  /** Echter Beginn eines Stuecks in Sekunden (fMP4); null, wenn nicht lesbar. */
  async echtBeginn(spur, n) {
    this.beginne = this.beginne || new Map();
    const schluessel = `${spur}:${n}`;
    if (this.beginne.has(schluessel)) return this.beginne.get(schluessel);
    const liste = this.listen[spur];
    const skala = zeitskala(await this.laden(spur, "init", liste.init));
    const tfdt = stueckBeginn(await this.laden(spur, n, liste.stuecke[n]));
    const wert = skala > 0 && tfdt !== null ? tfdt / skala : null;
    this.beginne.set(schluessel, wert);
    return wert;
  }

  /*
   * Wie stelle(), aber nach den echten Zeitstempeln (relativ zu Stueck 0, wie
   * hls.js die Zeitachse ankert). Ohne fMP4 oder ohne lesbare Zeitstempel
   * gilt die Liste.
   */
  async stelleGenau(spur, sekunden) {
    const grob = this.stelle(spur, sekunden);
    const liste = this.listen[spur];
    if (!liste.init) return grob;
    try {
      const null0 = await this.echtBeginn(spur, 0);
      if (null0 === null) return grob;
      let n = grob.n;
      let beginn = await this.echtBeginn(spur, n);
      if (beginn === null) return grob;
      while (beginn - null0 > sekunden + 0.001 && n > 0) {
        n -= 1;
        beginn = await this.echtBeginn(spur, n);
        if (beginn === null) return grob;
      }
      return { n, beginn: beginn - null0 };
    } catch {
      return grob;
    }
  }

  /*
   * Eine Spur ab Stueck `ab` in eine Named Pipe speisen: Init-Stueck (fMP4),
   * dann ein Stueck nach dem anderen, mit Gegendruck. ffmpeg liest die Pipe wie
   * eine Datei - ohne eigene Verbindung, an der sich etwas dazwischenschalten
   * koennte (gemessen 10.12.2026: 6 von 20 ffmpeg-Abrufen auf 127.0.0.1 brachen
   * ab, ehe der Server sie sah; Node war nicht betroffen).
   */
  rohrOeffnen(spur, ab, rohr) {
    const liste = this.listen[spur];
    const server = net.createServer((verbindung) => {
      verbindung.on("error", () => {});
      (async () => {
        if (liste.init && !await schreibenMitDruck(verbindung, await this.stueck(spur, "init"))) return;
        for (let n = ab; n < liste.stuecke.length && !this.beendet; n++) {
          if (!await schreibenMitDruck(verbindung, await this.stueck(spur, n))) return;
        }
        verbindung.end();
      })().catch((fehler) => {
        this.fehler = String(fehler?.message || fehler);
        verbindung.destroy();
      });
    });
    return new Promise((fertig, fehler) => {
      server.once("error", fehler);
      server.listen(rohr, () => fertig(server));
    });
  }

  /** Die umgeschriebene Medienliste einer Spur; Stuecke liegen unter praefix/<spur>/<n>. */
  liste(spur, praefix) {
    const liste = this.listen[spur];
    return liste ? listeUmschreiben(liste, liste.basis, `${praefix}/${spur}`) : null;
  }

  /** Inhaltstyp eines Stuecks nach der Endung der Hoster-Adresse. */
  art(spur, teil) {
    const liste = this.listen[spur];
    const adresse = teil === "init" ? liste?.init : liste?.stuecke[Number(teil)];
    return /\.(m4s|mp4|m4a|m4v)(?:$|\?)/i.test(String(adresse || "")) ? "video/mp4" : "video/mp2t";
  }

  /**
   * Ein Stueck (oder "init"). Laedt es, falls noch nicht da, und dahinter
   * die naechsten `vorlauf` Stuecke nacheinander - nie mehr als eins zugleich
   * je Spur im Voraus. Alte Stuecke fallen aus dem Speicher.
   */
  stueck(spur, teil) {
    const liste = this.listen[spur];
    if (!liste) return Promise.reject(new Error("Spur unbekannt"));
    if (teil === "init") {
      if (!liste.init) return Promise.reject(new Error("kein Init-Stueck"));
      return this.laden(spur, "init", liste.init);
    }
    const n = Number(teil);
    if (!Number.isInteger(n) || n < 0 || n >= liste.stuecke.length) return Promise.reject(new Error("Stueck unbekannt"));
    this.aufraeumen(spur, n);
    const gesucht = this.laden(spur, n, liste.stuecke[n]);
    // Vorlauf in Reihe hinter dem gesuchten Stueck.
    let kette = gesucht.catch(() => {});
    for (let k = n + 1; k <= Math.min(liste.stuecke.length - 1, n + this.vorlauf); k++) {
      kette = kette.then(() => (this.beendet ? null : this.laden(spur, k, liste.stuecke[k]).catch(() => {})));
    }
    return gesucht;
  }

  laden(spur, n, adresse) {
    const schluessel = `${spur}:${n}`;
    const da = this.speicher.get(schluessel);
    if (da) return da;
    const versprechen = this.inArbeit.get(schluessel) || this.lokalOderHolen(spur, n, adresse);
    this.inArbeit.set(schluessel, versprechen);
    const fertig = () => this.inArbeit.delete(schluessel);
    versprechen.then(fertig, fertig);
    this.speicher.set(schluessel, versprechen);
    // Gescheitert: beim naechsten Abruf neu versuchen statt den Fehler zu behalten.
    versprechen.catch(() => { if (this.speicher.get(schluessel) === versprechen) this.speicher.delete(schluessel); });
    return versprechen;
  }

  // Das Original überlebt den kurzen RAM-Vorlauf bis zum Schließen der Sitzung.
  async lokalOderHolen(spur, n, adresse) {
    if (!this.ordner || !/^(bild|ton)$/.test(spur) || !(n === "init" || Number.isInteger(n))) return this.holen(adresse);
    const datei = path.join(this.ordner, `original-${spur}-${n}.bin`);
    if (this.aufPlatte.has(datei)) {
      try { return await fs.readFile(datei); }
      catch { this.aufPlatte.delete(datei); }
    }
    const roh = await this.holen(adresse);
    if (this.beendet || this.platteVoll) return roh;
    try {
      const platz = await fs.statfs(this.ordner);
      if (platz.bavail * platz.bsize < roh.length + 512 * 1024 ** 2) {
        this.platteVoll = true;
        return roh;
      }
      await fs.writeFile(datei, roh);
      this.aufPlatte.add(datei);
    } catch {
      // Bei Platzmangel bleibt der bisherige RAM-Puffer benutzbar.
      this.platteVoll = true;
      await fs.unlink(datei).catch(() => {});
    }
    return roh;
  }

  aufraeumen(spur, n) {
    for (const schluessel of [...this.speicher.keys()]) {
      const [s, teil] = schluessel.split(":");
      if (s !== spur || teil === "init") continue;
      const k = Number(teil);
      // Hinter der Stelle (zurueckgespult bleibt etwas da) und weit voraus (nach einem Sprung) frei geben.
      if ((k < n - BEHALTEN || k > n + this.vorlauf + 2) && !this.inArbeit.has(schluessel)) this.speicher.delete(schluessel);
    }
  }

  async holen(adresse) {
    let fehler = null;
    for (let versuch = 0; versuch < this.versuche && !this.beendet; versuch++) {
      const abbruch = new AbortController();
      this.laufend.add(abbruch);
      const uhr = setTimeout(() => abbruch.abort(), this.zeitMs);
      try {
        const antwort = await this.abruf(adresse, { headers: this.kopf, redirect: "follow", signal: abbruch.signal });
        if (!antwort.ok) throw new Error(`Hoster antwortet ${antwort.status}`);
        const roh = Buffer.from(await antwort.arrayBuffer());
        this.geladen += roh.length;
        return roh;
      } catch (f) {
        fehler = f;
        if (!this.beendet) await pause(400 * (versuch + 1));
      } finally {
        clearTimeout(uhr);
        this.laufend.delete(abbruch);
      }
    }
    throw fehler || new Error("Puffer beendet");
  }

  beenden() {
    this.beendet = true;
    for (const abbruch of this.laufend) { try { abbruch.abort(); } catch { /* schon weg */ } }
    this.speicher.clear();
  }
}

module.exports = { Quellenpuffer, medienlisteLesen, listeUmschreiben, endung, zeitskala, stueckBeginn };
