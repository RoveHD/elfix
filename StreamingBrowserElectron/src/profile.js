"use strict";

/*
 * Mehrere Profile auf einem Rechner - und dieselben auf allen Geraeten
 * (30.12.2026).
 *
 * Das Hauptprofil ist das, was es immer gab: seine Dateien bleiben genau da, wo
 * sie sind, und nichts wird umgezogen. Jedes weitere Profil hat einen eigenen
 * Ordner (DATA_DIR/profile/<id>) mit eigener Watchlist, eigenem Verlauf, eigenen
 * Vorschlaegen und einem eigenen Geraeteschluessel. Gemeinsam bleibt, was dem
 * Rechner gehoert: Mikrofon, Ton, Upscaling, Anbieter und deren Anmeldungen.
 *
 * Ueber Geraete hinweg: die Liste der Profile laeuft durch einen eigenen,
 * verschluesselten Raum, dessen Schluessel aus dem des Hauptprofils folgt
 * (haushaltSchluessel). Jeder Eintrag bringt den Schluessel seines Profils mit -
 * damit holt sich ein zweites Geraet den Bestand ueber den vorhandenen
 * Geraeteabgleich.
 *
 * Gewechselt wird durch einen Neustart. ELFIX haelt an sehr vielen Stellen den
 * Stand eines Menschen im Speicher; ihn im Betrieb auszutauschen hiesse, keine
 * davon zu vergessen. Ein Neustart vergisst keine.
 *
 * Das Modul kennt weder Electron noch ein Netz.
 */

const crypto = require("crypto");
const path = require("path");
const ablage = require("./ablage");
const schluesselModul = require("./geraete-schluessel");
const schutz = require("./profil-schutz");

const HAUPT = "haupt";
const KENNUNG = /^[0-9a-f]{12}$/;
const FARBE = /^#[0-9a-f]{6}$/;
const MAX_PROFILE = 8;
// Das Bild eines Profils: 128 Pixel, klein gerechnet von der Oberflaeche.
const BILD = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/;
const MAX_BILD = 14 * 1024;
// So viel nimmt das Relay fuer die Liste an (128 KB, verschluesselt).
const MAX_LISTE = 90 * 1024;
const FARBEN = ["#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#14b8a6", "#f97316"];
// Geloeschte Profile liegen noch so lange im Datenordner - falls es ein Versehen war.
const PAPIERKORB_MS = 30 * 24 * 60 * 60 * 1000;
const PAPIERKORB = "geloescht-";
const GEWECHSELT_MS = 90 * 1000;

function text(wert, laenge) {
  return [...String(wert ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim()]
    .slice(0, laenge).join("");
}

function zeit(wert) {
  const n = Number(wert);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Was von einem Profil zu sehen ist. */
function anzeigeSaeubern(roh, ersatz = {}) {
  const farbe = String(roh?.farbe || "").toLowerCase();
  return {
    name: text(roh?.name, 30) || ersatz.name || "Profil",
    farbe: FARBE.test(farbe) ? farbe : ersatz.farbe || FARBEN[0],
    zeichen: text(roh?.zeichen, 2),
    bild: typeof roh?.bild === "string" && roh.bild.length <= MAX_BILD && BILD.test(roh.bild) ? roh.bild : ""
  };
}

// Freunde sind je Profil eine eigene Entscheidung: `freunde` legt das Profil
// beim Relay an, `teilen` zeigt Freunden den laufenden Titel, `vergleichen`
// die eigenen Zahlen. Alles ist aus, bis es jemand einschaltet.
function satzSaeubern(roh, ersatz) {
  return { ...anzeigeSaeubern(roh, ersatz), freunde: roh?.freunde === true, teilen: roh?.teilen === true, vergleichen: roh?.vergleichen === true,
    pin: schutz.pinSaeubern(roh?.pin), kind: schutz.kindSaeubern(roh?.kind), limit: schutz.limitSaeubern(roh?.limit),
    notizen: schutz.notizenSaeubern(roh?.notizen, text), versteckt: schutz.verstecktSaeubern(roh?.versteckt, text), at: zeit(roh?.at) };
}

// Das Hauptprofil traegt fuer seine Freunde einen eigenen Schluessel (fkey). Der
// Geraeteschluessel darf neu erzeugt werden, ohne dass die Freunde weg sind.
function hauptSaeubern(roh, name) {
  // Das Hauptprofil gehoert den Erwachsenen: kein Kinderprofil, kein Limit.
  return { ...satzSaeubern(roh, { name: text(name, 30) || "Ich" }), kind: null, limit: null, fkey: schluesselModul.normalisieren(roh?.fkey) };
}

/** Bringt eine Liste - von der Platte oder von einem anderen Geraet - in Form. */
function listeSaeubern(roh, hauptName = "") {
  const profile = [];
  const gesehen = new Set();
  for (const eintrag of Array.isArray(roh?.profile) ? roh.profile : []) {
    const id = String(eintrag?.id || "");
    const key = schluesselModul.normalisieren(eintrag?.key);
    if (!KENNUNG.test(id) || !key || gesehen.has(id)) continue;
    gesehen.add(id);
    profile.push({ id, ...satzSaeubern(eintrag), key });
  }
  const weg = new Map();
  for (const eintrag of Array.isArray(roh?.weg) ? roh.weg : []) {
    const id = String(eintrag?.id || "");
    if (KENNUNG.test(id)) weg.set(id, Math.max(weg.get(id) || 0, zeit(eintrag.at)));
  }
  return {
    version: 1,
    haupt: hauptSaeubern(roh?.haupt, hauptName),
    profile: profile.sort((a, b) => (a.id < b.id ? -1 : 1)),
    weg: [...weg].map(([id, at]) => ({ id, at })).sort((a, b) => (a.id < b.id ? -1 : 1))
  };
}

// Gleichzeitig geaendert: dann entscheidet der Inhalt - Hauptsache, beide
// Geraete kommen zum selben Ergebnis.
function juenger(a, b) {
  if (!a || !b) return a || b;
  if (a.at !== b.at) return a.at > b.at ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

/** Zwei Listen zu einer. Je Profil gilt der juengere Stand, Geloeschtes bleibt geloescht. */
function vereinen(eins, zwei) {
  const a = listeSaeubern(eins);
  const b = listeSaeubern(zwei);
  const weg = new Map();
  for (const { id, at } of [...a.weg, ...b.weg]) weg.set(id, Math.max(weg.get(id) || 0, at));
  const profile = new Map();
  for (const eintrag of [...a.profile, ...b.profile]) {
    if (weg.has(eintrag.id)) continue;
    profile.set(eintrag.id, juenger(profile.get(eintrag.id), eintrag));
  }
  const haupt = juenger(a.haupt, b.haupt);
  // Eine Freundes-Identitaet geht nie verloren, nur weil anderswo der Name
  // geaendert wurde.
  const fkey = haupt.fkey || a.haupt.fkey || b.haupt.fkey;
  return listeSaeubern({ haupt: { ...haupt, fkey }, profile: [...profile.values()],
    weg: [...weg].map(([id, at]) => ({ id, at })) });
}

/**
 * Der Schluessel des Raums, ueber den die Profilliste laeuft. Ein eigener, damit
 * er unabhaengig davon offen sein kann, welches Profil gerade laeuft - und damit
 * aeltere Fassungen, die nur den Bestand kennen, ihn gar nicht sehen.
 */
function haushaltSchluessel(hauptKey) {
  return schluesselModul.abgeleiteterSchluessel(hauptKey, "haushalt");
}

// --- Einstellungen: was dem Profil gehoert und was dem Rechner ----------------

const EIGENE_WATCHPARTY = ["rooms", "youtubeRoom", "deviceId", "deviceSecret", "deviceName"];

// Wie jemand schaut: Untertitel, Fassung, Filler, Spoiler. Ton und Bild gehoeren
// dem Rechner.
const EIGENE_WIEDERGABE = ["untertitel", "rememberLanguage", "fillerUeberspringen", "spoilerProtection", "autoplayNextEpisode"];

function wiedergabeTeil(playback) {
  return Object.fromEntries(EIGENE_WIEDERGABE.filter((feld) => playback?.[feld] !== undefined).map((feld) => [feld, playback[feld]]));
}

/** Der Teil der Einstellungen, der einem Profil gehoert. */
function eigenerTeil(settings) {
  const party = {};
  for (const feld of EIGENE_WATCHPARTY) {
    if (settings?.watchparty?.[feld] !== undefined) party[feld] = settings.watchparty[feld];
  }
  return { geraete: settings?.geraete || {}, watchparty: party, appearance: settings?.appearance, wrapped: settings?.wrapped, wiedergabe: wiedergabeTeil(settings?.playback) };
}

/** Die wirksamen Einstellungen eines weiteren Profils. */
function einstellungenMischen(gemeinsam, eigen, profil) {
  const basis = gemeinsam || {};
  const party = { ...(basis.watchparty || {}) };
  for (const feld of EIGENE_WATCHPARTY) delete party[feld];
  // Der Geraeteabgleich ist eine Entscheidung fuer den ganzen Rechner; der
  // Schluessel ist der des Profils.
  const abgleich = !profil.gast && Boolean(schluesselModul.normalisieren(basis.geraete?.key));
  return {
    ...basis,
    geraete: { key: abgleich ? profil.key : "", enabled: abgleich },
    // Ein neues Profil faengt mit dem Aussehen an, das es hier schon gibt.
    appearance: eigen?.appearance || basis.appearance,
    playback: { ...(basis.playback || {}), ...wiedergabeTeil(eigen?.wiedergabe) },
    wrapped: eigen?.wrapped || { ...(basis.wrapped || {}), gesehenJahr: 0 },
    watchparty: { ...party, rooms: [], youtubeRoom: "", ...(eigen?.watchparty || {}), deviceName: profil.name }
  };
}

/** Und zurueck: was in settings.json gehoert und was in den Ordner des Profils. */
function einstellungenTrennen(wirksam, gemeinsamAlt) {
  const haupt = eigenerTeil(gemeinsamAlt || {});
  const gemeinsam = { ...wirksam, geraete: haupt.geraete, watchparty: { ...(wirksam.watchparty || {}) } };
  for (const feld of EIGENE_WATCHPARTY) delete gemeinsam.watchparty[feld];
  Object.assign(gemeinsam.watchparty, haupt.watchparty);
  gemeinsam.playback = { ...(wirksam.playback || {}) };
  for (const feld of EIGENE_WIEDERGABE) delete gemeinsam.playback[feld];
  Object.assign(gemeinsam.playback, haupt.wiedergabe);
  for (const teil of ["appearance", "wrapped"]) {
    if (haupt[teil] === undefined) delete gemeinsam[teil];
    else gemeinsam[teil] = haupt[teil];
  }
  const { geraete: _weg, ...eigen } = eigenerTeil(wirksam);
  return { gemeinsam, eigen };
}

// --- Die Ablage ----------------------------------------------------------------

class Profilablage {
  constructor(datenordner, { fs = require("fs"), log = console.log, jetzt = Date.now } = {}) {
    this.wurzel = datenordner;
    this.sammlung = path.join(datenordner, "profile");
    this.datei = path.join(datenordner, "profile.json");
    this.fs = fs;
    this.log = log;
    this.jetzt = jetzt;
    const gelesen = ablage.jsonLesen(this.datei, { fs });
    // Gesperrt heisst vermutlich gesund: dann in dieser Sitzung nichts schreiben.
    this.gesperrt = gelesen.zustand === "defekt" && !gelesen.beiseite;
    const roh = gelesen.zustand === "ok" ? gelesen.daten : null;
    this.liste = listeSaeubern(roh || {});
    if (gelesen.zustand === "defekt") this.ausOrdnern();
    // Nur auf diesem Rechner: der Gast, die Frage beim Start und Fehlversuche.
    this.gast = KENNUNG.test(String(roh?.gast || "")) ? { id: roh.gast, ...satzSaeubern({ name: "Gast", zeichen: "👋", farbe: "#64748b" }), gast: true, key: "" } : null;
    this.fragen = roh?.fragen !== false;
    this.pinFehler = { n: zeit(roh?.pinFehler?.n), bis: zeit(roh?.pinFehler?.bis) };
    this.zugaben = roh?.zugaben && typeof roh.zugaben === "object" ? roh.zugaben : {};
    const aktiv = String(roh?.aktiv || HAUPT);
    this.aktiv = aktiv === this.gast?.id || this.liste.profile.some((p) => p.id === aktiv) ? aktiv : HAUPT;
    // Gerade eben gewechselt und die PIN schon eingegeben: nicht noch einmal fragen.
    this.gewechselt = Math.abs(this.jetzt() - zeit(roh?.gewechselt)) < GEWECHSELT_MS;
    this.naechstes = this.istGast() ? HAUPT : this.aktiv;
    if (this.gast && !this.istGast()) this.gastWeg();
  }

  istGast() { return Boolean(this.gast) && this.aktiv === this.gast.id; }

  /** Ein frischer Gast. Er steht in keiner Liste und geht zu keinem anderen Geraet. */
  gastAnlegen() {
    this.gast = { id: crypto.randomBytes(6).toString("hex"), ...satzSaeubern({ name: "Gast", zeichen: "👋", farbe: "#64748b" }), gast: true, key: "" };
    return this.gast;
  }

  /** Alles, was der Gast hinterlassen hat. */
  gastWeg() {
    const gast = this.gast;
    if (!gast) return;
    try { this.fs.rmSync(path.join(this.sammlung, gast.id), { recursive: true, force: true }); } catch (fehler) {
      // Bleibt vorgemerkt: der naechste Start versucht es wieder.
      this.log(`[ELFIX PROFILE] Gast nicht geloescht: ${fehler?.message || fehler}`);
      return;
    }
    this.gast = null;
    this.schreiben();
  }

  // Ohne lesbare Liste weiss niemand mehr, welcher Ordner zu wem gehoert - und
  // mit ihr waere der Schluessel weg. Deshalb liegt der Satz auch im Ordner.
  ausOrdnern() {
    let namen = [];
    try { namen = this.fs.readdirSync(this.sammlung); } catch { return; }
    const profile = [];
    for (const id of namen) {
      if (!KENNUNG.test(id)) continue;
      const satz = ablage.jsonLesen(path.join(this.sammlung, id, "profil.json"), { fs: this.fs });
      if (satz.zustand === "ok" && satz.daten?.id === id) profile.push(satz.daten);
    }
    this.liste = listeSaeubern({ profile });
    this.log(`[ELFIX PROFILE] Liste nicht lesbar - ${this.liste.profile.length} Profil(e) aus den Ordnern geholt`);
  }

  istHaupt() { return this.aktiv === HAUPT; }

  /** Der Ordner fuer alles, was dem laufenden Profil gehoert. */
  ordner(id = this.aktiv) { return id === HAUPT ? this.wurzel : path.join(this.sammlung, id); }

  aktives() { return this.eintrag(this.aktiv); }

  eintrag(id) {
    if (this.gast && id === this.gast.id) return this.gast;
    return id === HAUPT ? { id: HAUPT, ...this.liste.haupt } : this.liste.profile.find((p) => p.id === id) || null;
  }

  alle() { return [this.eintrag(HAUPT), ...this.liste.profile]; }

  /** Der Name des Hauptprofils, solange niemand einen vergeben hat. */
  hauptBenennen(name) {
    if (this.liste.haupt.at || !text(name, 30)) return;
    this.liste.haupt.name = text(name, 30);
  }

  schreiben() {
    if (this.gesperrt) return false;
    ablage.sicherSchreiben(this.datei, JSON.stringify({ ...this.liste, aktiv: this.naechstes, fragen: this.fragen,
      gast: this.gast?.id || "", pinFehler: this.pinFehler, zugaben: this.zugaben, gewechselt: this.wechsel || 0 }, null, 2), { fs: this.fs });
    for (const profil of this.liste.profile) {
      const datei = path.join(this.sammlung, profil.id, "profil.json");
      const inhalt = JSON.stringify(profil, null, 2);
      let alt = "";
      try { alt = this.fs.readFileSync(datei, "utf8"); } catch { /* neu */ }
      if (alt !== inhalt) ablage.sicherSchreiben(datei, inhalt, { fs: this.fs });
    }
    return true;
  }

  anlegen(roh) {
    if (this.liste.profile.length + 1 >= MAX_PROFILE) throw new Error(`Mehr als ${MAX_PROFILE} Profile gehen nicht.`);
    const name = text(roh?.name, 30);
    if (!name) throw new Error("Das Profil braucht einen Namen.");
    if (this.alle().some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new Error(`Ein Profil „${name}“ gibt es schon.`);
    const vergeben = new Set(this.alle().map((p) => p.farbe));
    const profil = { id: crypto.randomBytes(6).toString("hex"),
      ...satzSaeubern({ name, farbe: roh?.farbe, zeichen: roh?.zeichen, bild: roh?.bild, at: this.jetzt() }, { farbe: FARBEN.find((f) => !vergeben.has(f)) }),
      key: schluesselModul.normalisieren(schluesselModul.erzeugen()) };
    this.liste = listeSaeubern({ ...this.liste, profile: [...this.liste.profile, profil] });
    this.schreiben();
    return profil;
  }

  aendern(id, neu) {
    const alt = this.eintrag(id);
    if (!alt) throw new Error("Dieses Profil gibt es nicht mehr.");
    const erlaubt = {};
    if (alt.gast) throw new Error("Das Gastprofil lässt sich nicht ändern.");
    for (const feld of ["name", "farbe", "zeichen", "bild", "freunde", "teilen", "vergleichen", "pin", "kind", "limit", "notizen", "versteckt"]) if (neu?.[feld] !== undefined) erlaubt[feld] = neu[feld];
    if (erlaubt.name !== undefined) {
      erlaubt.name = text(erlaubt.name, 30);
      if (!erlaubt.name) throw new Error("Das Profil braucht einen Namen.");
      if (this.alle().some((p) => p.id !== id && p.name.toLowerCase() === erlaubt.name.toLowerCase())) {
        throw new Error(`Ein Profil „${erlaubt.name}“ gibt es schon.`);
      }
    }
    if (id === HAUPT && erlaubt.freunde === true && !alt.fkey) alt.fkey = schluesselModul.normalisieren(schluesselModul.erzeugen());
    const satz = satzSaeubern({ ...alt, ...erlaubt, at: Math.max(this.jetzt(), alt.at + 1) }, alt);
    const neueListe = listeSaeubern(id === HAUPT ? { ...this.liste, haupt: { ...satz, fkey: alt.fkey } }
      : { ...this.liste, profile: this.liste.profile.map((p) => (p.id === id ? { ...p, ...satz } : p)) });
    if (JSON.stringify(neueListe).length > MAX_LISTE) throw new Error("Deine Profile sind zu voll. Nimm ein Bild heraus oder kürze die versteckten Titel.");
    this.liste = neueListe;
    this.schreiben();
    return this.eintrag(id);
  }

  /** Womit sich das laufende Profil bei seinen Freunden ausweist. */
  freundeNachweis() {
    return schluesselModul.freundeNachweis(this.freundeSchluessel()) || "";
  }

  /** Der Schluessel hinter den Freundschaften dieses Profils - leer, solange sie aus sind. */
  freundeSchluessel() {
    const profil = this.aktives();
    return profil?.freunde ? (profil.id === HAUPT ? profil.fkey : profil.key) : "";
  }

  /**
   * Dieses Geraet schliesst sich einem anderen Schluessel an: dann gilt fuer das
   * Hauptprofil, was dort steht - nicht der zufaellig juengere Name von hier.
   */
  hauptNachgeben() {
    this.liste = listeSaeubern({ ...this.liste, haupt: { ...this.liste.haupt, fkey: "", freunde: false, teilen: false, at: 0 } });
    this.schreiben();
  }

  loeschen(id) {
    if (id === HAUPT) throw new Error("Das Hauptprofil lässt sich nicht löschen.");
    if (id === this.aktiv) throw new Error("Wechsle zuerst in ein anderes Profil.");
    if (!this.eintrag(id)) throw new Error("Dieses Profil gibt es nicht mehr.");
    this.liste = listeSaeubern({ ...this.liste, profile: this.liste.profile.filter((p) => p.id !== id),
      weg: [...this.liste.weg, { id, at: this.jetzt() }] });
    this.schreiben();
    this.aufraeumen();
  }

  /** Welches Profil der naechste Start oeffnet. */
  waehlen(id) {
    if (!this.eintrag(id)) throw new Error("Dieses Profil gibt es nicht mehr.");
    this.naechstes = id;
    this.wechsel = this.jetzt();
    if (!this.schreiben()) throw new Error("Die Profilliste ist gerade nicht beschreibbar.");
  }

  /**
   * Die Liste von einem anderen Geraet.
   * @returns {{ geaendert: boolean, aktivesWeg: boolean }}
   */
  uebernehmen(fremd) {
    const vorher = JSON.stringify(this.liste);
    this.liste = vereinen(this.liste, fremd);
    const geaendert = JSON.stringify(this.liste) !== vorher;
    const aktivesWeg = this.aktiv !== HAUPT && !this.eintrag(this.aktiv);
    if (aktivesWeg || !this.eintrag(this.naechstes)) this.naechstes = HAUPT;
    if (geaendert) this.schreiben();
    return { geaendert, aktivesWeg };
  }

  /**
   * Ordner geloeschter Profile beiseitelegen, nach 30 Tagen ganz entfernen. Nur
   * Ordner mit einem Grabstein: ein unbekannter bleibt liegen.
   */
  aufraeumen() {
    let namen = [];
    try { namen = this.fs.readdirSync(this.sammlung); } catch { return; }
    const weg = new Set(this.liste.weg.map((e) => e.id));
    for (const name of namen) {
      const pfad = path.join(this.sammlung, name);
      try {
        if (KENNUNG.test(name) && weg.has(name) && name !== this.aktiv) {
          this.fs.renameSync(pfad, path.join(this.sammlung, `${PAPIERKORB}${this.jetzt()}-${name}`));
        } else if (name.startsWith(PAPIERKORB)) {
          const seit = Number(name.slice(PAPIERKORB.length).split("-")[0]);
          if (seit > 0 && this.jetzt() - seit > PAPIERKORB_MS) this.fs.rmSync(pfad, { recursive: true, force: true });
        }
      } catch (fehler) {
        this.log(`[ELFIX PROFILE] ${name} nicht aufgeraeumt: ${fehler?.message || fehler}`);
      }
    }
  }
}

module.exports = { HAUPT, FARBEN, MAX_PROFILE, Profilablage, listeSaeubern, vereinen, haushaltSchluessel,
  einstellungenMischen, einstellungenTrennen };
