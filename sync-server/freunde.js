"use strict";

/*
 * Freunde (30.12.2026).
 *
 * Eine Person ist hier, wer denselben geheimen Nachweis vorlegt. Er wird aus
 * dem Profilschluessel abgeleitet und ist deshalb auf allen Geraeten eines
 * Profils derselbe - die Freundesliste gilt damit ueberall, ohne Anmeldung.
 *
 * Was das Relay speichert: den Fingerabdruck des Nachweises (nie ihn selbst),
 * Anzeigename, Farbe und Zeichen des Profils, den Freundescode, wer mit wem
 * befreundet ist, offene Anfragen und Blockierungen.
 *
 * Post und Vergleichskarten zwischen Freunden liegen hier verschlossen: der
 * Inhalt ist zwischen den beiden Profilen verschluesselt (src/freunde-post.js),
 * das Relay sieht nur von wem, an wen, wann und wie gross.
 *
 * Eine stille Leitung (2.1.2027) haelt das Handy, waehrend ELFIX zu ist: sie
 * bekommt Post und Hinweise fuer eine Benachrichtigung, zaehlt aber nicht als "da".
 * Freunde sehen dann "erreichbar" - ausser man ist unsichtbar.
 *
 * Was es nur im Speicher haelt: wer gerade da ist und - nur wenn jemand das
 * ausdruecklich teilt - welchen Titel er schaut. Beides steht nie auf der
 * Platte.
 *
 * Nach aussen traegt jeder eine zufaellige Kennung. Der Fingerabdruck verlaesst
 * dieses Modul nur in Richtung Ablage.
 */

const crypto = require("crypto");

// Ohne I, L, O, U - wie beim Geraeteschluessel: abgetippt wird nichts verwechselt.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_ZEICHEN = 8;
const NACHWEIS = /^[A-Za-z0-9_-]{43}$/;
const FINGERABDRUCK = /^[0-9a-f]{64}$/;
const KENNUNG = /^[0-9a-f]{16}$/;
const FARBE = /^#[0-9a-f]{6}$/;
const RAUMCODE = /^[\p{L}\p{N}_-]{4,64}$/u;

const MAX_KONTEN = 20000;
const MAX_FREUNDE = 200;
const MAX_ANFRAGEN = 50;
const MAX_BLOCKIERT = 500;
const MAX_VERBINDUNGEN = 12;
// Wer ein Jahr nicht da war und keine Freunde hat, wird vergessen. Mit Freunden
// bleibt ein Konto stehen - sonst fehlte es ohne Erklaerung in deren Liste.
const STATUS = new Set(["", "stoeren", "unsichtbar"]);
const BLOB = /^[A-Za-z0-9_-]+$/;
const MAX_POST_BLOB = 12 * 1024;
const MAX_KARTE_BLOB = 48 * 1024;
const MAX_POST = 300;
const MAX_POST_JE_FREUND = 120;
const POST_LEBENSDAUER_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ABLAGE = 64 * 1024 * 1024;
const MAX_SCHUB = 150 * 1024;
const MARKE = /^[0-9a-f]{16}$/;
// Was auch eine stille Leitung erfaehrt.
const STILLES = new Set(["frpost", "frhinweis", "frgeloescht"]);
const MITSCHAUEN_MS = 3 * 60 * 1000;
const LEER_LEBENSDAUER_MS = 365 * 24 * 60 * 60 * 1000;
// Codes durchprobieren soll sich nicht lohnen: 40 Bit und hoechstens so viele.
const GRENZEN = {
  fradd: { anzahl: 30, fenster: 10 * 60 * 1000 },
  freinladen: { anzahl: 20, fenster: 5 * 60 * 1000 },
  frcode: { anzahl: 20, fenster: 60 * 60 * 1000 },
  frmit: { anzahl: 10, fenster: 5 * 60 * 1000 },
  frpost: { anzahl: 60, fenster: 5 * 60 * 1000 },
  frkarte: { anzahl: 60, fenster: 10 * 60 * 1000 }
};

const konten = new Map();
const nachCode = new Map();
const nachId = new Map();
// Fingerabdruck -> Map(Verbindung -> { senden, spielt, at })
const verbunden = new Map();
const zaehler = new Map();
// "Darf ich mitschauen?" - wartet hoechstens drei Minuten: "gefragt|fragend"
// -> { socket, at }. Beantwortet wird genau dem Geraet, das gefragt hat.
const mitAnfragen = new Map();
let ablageGroesse = 0;

function text(wert, laenge) {
  return typeof wert === "string"
    // Steuerzeichen und die Zeichen, die Text rueckwaerts laufen lassen: ein
    // Name steht in fremden Oberflaechen.
    ? [...wert.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim()]
      .slice(0, laenge).join("") : "";
}

function zahl(wert, hoechstens) {
  const n = Math.floor(Number(wert));
  return Number.isFinite(n) && n > 0 ? Math.min(n, hoechstens) : 0;
}

function profilSaeubern(roh) {
  const farbe = String(roh?.farbe || "").toLowerCase();
  return { name: text(roh?.name, 30) || "ELFIX", farbe: FARBE.test(farbe) ? farbe : "#3b82f6",
    zeichen: text(roh?.zeichen, 2), profilAt: Math.min(zahl(roh?.at, Number.MAX_SAFE_INTEGER), Date.now() + 5 * 60 * 1000) };
}

function spieltSaeubern(roh) {
  const titel = text(roh?.titel, 120);
  return titel ? { titel, staffel: zahl(roh.staffel, 999), folge: zahl(roh.folge, 9999) } : null;
}

function codeNormalisieren(wert) {
  const roh = String(wert || "").toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  return roh.length === CODE_ZEICHEN && [...roh].every((z) => ALPHABET.includes(z)) ? roh : "";
}

function fingerabdruck(nachweis) {
  return typeof nachweis === "string" && NACHWEIS.test(nachweis)
    ? crypto.createHash("sha256").update(nachweis, "utf8").digest("hex") : "";
}

function neuerCode() {
  for (;;) {
    const code = [...crypto.randomBytes(CODE_ZEICHEN)].map((b) => ALPHABET[b & 31]).join("");
    if (!nachCode.has(code)) return code;
  }
}

function neueId() {
  for (;;) {
    const id = crypto.randomBytes(8).toString("hex");
    if (!nachId.has(id)) return id;
  }
}

function vergessen(kennung) {
  const konto = konten.get(kennung);
  konten.delete(kennung);
  nachCode.delete(konto.code);
  nachId.delete(konto.id);
  for (const anderes of konten.values()) {
    anderes.anfragen.delete(kennung);
    anderes.blockiert.delete(kennung);
  }
}

function kontoAnlegen(kennung, profil) {
  if (konten.size >= MAX_KONTEN) {
    // Voll: dann weicht das aelteste Konto ohne Freunde. Sonst koennte jemand
    // mit erfundenen Profilen das Relay fuer alle anderen dichtmachen.
    let aeltestes = "";
    for (const [andere, konto] of konten) {
      if (konto.freunde.size || istOnline(andere)) continue;
      if (!aeltestes || konto.at < konten.get(aeltestes).at) aeltestes = andere;
    }
    if (!aeltestes) return null;
    vergessen(aeltestes);
  }
  const konto = { ...profil, id: neueId(), code: neuerCode(), freunde: new Map(), anfragen: new Map(),
    blockiert: new Map(), verborgen: new Set(), post: [], karten: new Map(), status: "", gesehen: Date.now(), at: Date.now() };
  konten.set(kennung, konto);
  nachCode.set(konto.code, kennung);
  nachId.set(konto.id, kennung);
  return konto;
}

function erlaubt(kennung, art, jetzt = Date.now()) {
  const grenze = GRENZEN[art];
  if (!grenze) return true;
  const schluessel = `${art}:${kennung}`;
  const zeiten = (zaehler.get(schluessel) || []).filter((at) => at > jetzt - grenze.fenster);
  const frei = zeiten.length < grenze.anzahl;
  if (frei) zeiten.push(jetzt);
  zaehler.set(schluessel, zeiten);
  return frei;
}

/** Der letzte Versuch war kein Raten - er zaehlt nicht. */
function erlassen(kennung, art) { zaehler.get(`${art}:${kennung}`)?.pop(); }

/** Wie lange die Sperre noch gilt, in vollen Minuten. */
function sperreMinuten(kennung, art, jetzt = Date.now()) {
  const erster = zaehler.get(`${art}:${kennung}`)?.[0] || jetzt;
  return Math.max(1, Math.ceil((erster + GRENZEN[art].fenster - jetzt) / 60000));
}

function istOnline(kennung) {
  for (const leitung of verbunden.get(kennung)?.values() || []) if (!leitung.still) return true;
  return false;
}

/** ELFIX ist zu, aber das Handy sagt Bescheid. Auch das verraet unsichtbar nicht. */
function istErreichbar(kennung) {
  return zeigtSich(kennung) || ((verbunden.get(kennung)?.size || 0) > 0 && konten.get(kennung)?.status !== "unsichtbar");
}

/** Online, soweit es andere etwas angeht. */
function zeigtSich(kennung) {
  return istOnline(kennung) && konten.get(kennung)?.status !== "unsichtbar";
}

/** Was ein bestimmter Freund vom laufenden Titel sehen darf. */
function spieltFuer(kennung, freund) {
  return zeigtSich(kennung) && !konten.get(kennung).verborgen.has(freund) ? spieltGerade(kennung) : null;
}

/** Warum jemand gerade nicht gefragt werden kann - oder "". */
function nichtAnsprechbar(kennung, da = zeigtSich) {
  const { name, status } = konten.get(kennung);
  // Unsichtbar liest sich wie weg. Alles andere verriete es.
  if (!da(kennung)) return `${name} ist gerade nicht online.`;
  return status === "stoeren" ? `${name} möchte gerade nicht gestört werden.` : "";
}

function postNr(konto) {
  // An die Uhr gebunden: verliert das Relay seine Ablage, bleiben neue Nummern
  // trotzdem ueber denen, die ein Geraet schon kennt.
  return konto.postLetzte = Math.max((konto.postLetzte || 0) + 1, Date.now());
}

function postAblegen(kennung, eintrag) {
  const konto = konten.get(kennung);
  const satz = { nr: postNr(konto), at: Date.now(), ...eintrag };
  const ueberholt = satz.marke ? konto.post.findIndex((e) => e.marke === satz.marke && e.mit === satz.mit && Boolean(e.eigen) === Boolean(satz.eigen)) : -1;
  if (ueberholt >= 0) ablageGroesse -= konto.post.splice(ueberholt, 1)[0].blob.length;
  const mitDiesem = konto.post.filter((e) => e.mit === satz.mit).length;
  const zuViel = mitDiesem >= MAX_POST_JE_FREUND ? konto.post.findIndex((e) => e.mit === satz.mit) : konto.post.length >= MAX_POST ? 0 : -1;
  if (zuViel >= 0) ablageGroesse -= konto.post.splice(zuViel, 1)[0].blob.length;
  konto.post.push(satz);
  ablageGroesse += satz.blob.length;
  anKonto(kennung, postNachricht([satz]));
}

function postNachricht(eintraege) {
  return { type: "frpost", eintraege: eintraege.flatMap(({ nr, mit, eigen, blob, at }) => {
    const id = konten.get(mit)?.id;
    return id ? [{ nr, id, eigen: Boolean(eigen), blob, at }] : [];
  }) };
}

function nachholen(kennung, seit, senden, still = false) {
  const konto = konten.get(kennung);
  let teil = [];
  let umfang = 0;
  const schicken = () => { if (teil.length) senden(postNachricht(teil)); teil = []; umfang = 0; };
  for (const eintrag of konto.post) {
    if (eintrag.nr <= seit) continue;
    if (umfang + eintrag.blob.length > MAX_SCHUB) schicken();
    teil.push(eintrag);
    umfang += eintrag.blob.length;
  }
  schicken();
  if (still) return;
  for (const [von, karte] of konto.karten) senden({ type: "frkarte", id: konten.get(von)?.id, blob: karte.blob, at: karte.at });
}

function blobPruefen(wert, hoechstens) {
  return typeof wert === "string" && wert.length <= hoechstens && BLOB.test(wert) ? wert : "";
}

function kurz(konto) {
  return { id: konto.id, name: konto.name, farbe: konto.farbe, zeichen: konto.zeichen };
}

function spieltGerade(kennung) {
  let neuestes = null;
  for (const leitung of verbunden.get(kennung)?.values() || []) {
    if (leitung.spielt && (!neuestes || leitung.at > neuestes.at)) neuestes = leitung;
  }
  return neuestes?.spielt || null;
}

/** Alles, was ein Konto sehen darf: sich selbst, seine Freunde, seine Anfragen. */
function stand(kennung) {
  const konto = konten.get(kennung);
  if (!konto) return null;
  const liste = (karte, form) => [...karte].flatMap(([andere, at]) => {
    const anderes = konten.get(andere);
    return anderes ? [form(andere, anderes, at)] : [];
  });
  // Ausgehende Anfragen liegen beim Empfaenger - einmal aufbewahrt, nicht zweimal.
  const gesendet = [];
  for (const anderes of konten.values()) {
    if (anderes.anfragen.has(kennung)) gesendet.push(kurz(anderes));
  }
  return {
    type: "frstate",
    ich: { ...kurz(konto), status: konto.status, code: `${konto.code.slice(0, 4)}-${konto.code.slice(4)}` },
    freunde: liste(konto.freunde, (andere, anderes, at) => {
      const online = zeigtSich(andere);
      return { ...kurz(anderes), pub: anderes.pub || "", seit: at, online, erreichbar: istErreichbar(andere), stoeren: istErreichbar(andere) && anderes.status === "stoeren",
        zuletzt: online ? 0 : anderes.gesehen, spielt: spieltFuer(andere, kennung), sicht: !konto.verborgen.has(andere) };
    }),
    anfragen: liste(konto.anfragen, (_andere, anderes, at) => ({ ...kurz(anderes), at }))
      .filter((anfrage) => !konto.blockiert.has(nachId.get(anfrage.id))),
    gesendet,
    blockiert: liste(konto.blockiert, (_andere, anderes) => kurz(anderes))
  };
}

function anKonto(kennung, nachricht) {
  let anzahl = 0;
  for (const leitung of verbunden.get(kennung)?.values() || []) {
    if (leitung.still && !STILLES.has(nachricht.type)) continue;
    leitung.senden(nachricht);
    anzahl += 1;
  }
  return anzahl;
}

function standAn(...kennungen) {
  for (const kennung of new Set(kennungen)) {
    if (istOnline(kennung)) anKonto(kennung, stand(kennung));
  }
}

function freundeWissenLassen(kennung) {
  standAn(...(konten.get(kennung)?.freunde.keys() || []));
}

function befreunden(eins, zwei) {
  const at = Date.now();
  konten.get(eins).anfragen.delete(zwei);
  konten.get(zwei).anfragen.delete(eins);
  konten.get(eins).freunde.set(zwei, at);
  konten.get(zwei).freunde.set(eins, at);
}

function entfreunden(eins, zwei) {
  for (const [a, b] of [[eins, zwei], [zwei, eins]]) {
    const konto = konten.get(a);
    if (!konto) continue;
    for (const teil of [konto.freunde, konto.anfragen, konto.verborgen]) teil.delete(b);
    postVergessen(konto, b);
    mitAnfragen.delete(`${a}|${b}`);
  }
}

/** Was mit diesem Freund hin und her ging. */
function postVergessen(konto, andere) {
  ablageGroesse -= konto.karten.get(andere)?.blob.length || 0;
  konto.karten.delete(andere);
  konto.post = konto.post.filter((eintrag) => {
    if (eintrag.mit !== andere) return true;
    ablageGroesse -= eintrag.blob.length;
    return false;
  });
}

function anmelden(socket, nachricht, senden) {
  const kennung = fingerabdruck(nachricht.nachweis);
  if (!kennung) {
    senden({ type: "frfehler", text: "Der Freunde-Nachweis fehlt" });
    return false;
  }
  if (socket.freundeKonto && socket.freundeKonto !== kennung) abmelden(socket);
  if (nachricht.still === true) return stillAnmelden(socket, kennung, nachricht, senden);
  let geaendert = false;
  const profil = profilSaeubern(nachricht.profil);
  let konto = konten.get(kennung);
  if (!konto) {
    konto = kontoAnlegen(kennung, profil);
    if (!konto) {
      senden({ type: "frfehler", text: "Dieses Relay nimmt keine weiteren Profile an" });
      return false;
    }
    geaendert = true;
  // Der juengere Stand gilt: ein Geraet, das lange aus war, bringt sonst den
  // alten Namen zurueck.
  } else if (profil.profilAt >= (konto.profilAt || 0)
      && ["name", "farbe", "zeichen"].some((feld) => konto[feld] !== profil[feld])) {
    Object.assign(konto, profil);
    geaendert = true;
  }
  // Der oeffentliche Schluessel folgt aus demselben Geheimnis wie der Nachweis:
  // auf allen Geraeten eines Profils derselbe.
  const pub = typeof nachricht.pub === "string" && NACHWEIS.test(nachricht.pub) ? nachricht.pub : "";
  if (pub && konto.pub !== pub) {
    konto.pub = pub;
    geaendert = true;
  }
  let leitungen = verbunden.get(kennung);
  if (!leitungen) verbunden.set(kennung, leitungen = new Map());
  const warDa = istOnline(kennung);
  const neueLeitung = !leitungen.has(socket);
  if (!leitungen.has(socket) && leitungen.size >= MAX_VERBINDUNGEN) {
    senden({ type: "frfehler", text: "Zu viele Verbindungen für dieses Profil" });
    return geaendert;
  }
  leitungen.set(socket, { senden, spielt: leitungen.get(socket)?.spielt || null, at: Date.now() });
  socket.freundeKonto = kennung;
  konto.at = Date.now();
  if (konto.status !== "unsichtbar") konto.gesehen = Date.now();
  senden(stand(kennung));
  if (neueLeitung && nachricht.seit !== undefined) nachholen(kennung, zahl(nachricht.seit, Number.MAX_SAFE_INTEGER), senden);
  if (!warDa || geaendert) freundeWissenLassen(kennung);
  return geaendert;
}

/** Das Handy haelt Wache. Legt nichts an, aendert nichts am Profil und macht niemanden "online". */
function stillAnmelden(socket, kennung, nachricht, senden) {
  if (!konten.has(kennung)) {
    senden({ type: "frfehler", text: "Dieses Profil gibt es hier nicht" });
    return false;
  }
  let leitungen = verbunden.get(kennung);
  if (!leitungen) verbunden.set(kennung, leitungen = new Map());
  const neu = !leitungen.has(socket);
  if (neu && leitungen.size >= MAX_VERBINDUNGEN) {
    senden({ type: "frfehler", text: "Zu viele Verbindungen für dieses Profil" });
    return false;
  }
  const warDa = istErreichbar(kennung);
  leitungen.set(socket, { senden, spielt: null, still: true, at: Date.now() });
  socket.freundeKonto = kennung;
  socket.freundeStill = true;
  konten.get(kennung).at = Date.now();
  // Einmal der Stand: darin stehen Anfragen, die in der Zwischenzeit kamen.
  senden({ ...stand(kennung), still: true });
  if (neu) nachholen(kennung, zahl(nachricht.seit, Number.MAX_SAFE_INTEGER), senden, true);
  if (!warDa) freundeWissenLassen(kennung);
  return false;
}

/** Die Verbindung ist weg. Rueckgabe: ob sich etwas Gespeichertes aenderte. */
function abmelden(socket) {
  const kennung = socket.freundeKonto;
  if (!kennung) return false;
  socket.freundeKonto = "";
  const leitungen = verbunden.get(kennung);
  const still = leitungen?.get(socket)?.still === true;
  if (!leitungen?.delete(socket)) return false;
  if (!leitungen.size) verbunden.delete(kennung);
  const konto = konten.get(kennung);
  if (konto) {
    konto.at = Date.now();
    if (!still && konto.status !== "unsichtbar") konto.gesehen = Date.now();
  }
  for (const [schluessel, anfrage] of mitAnfragen) if (anfrage.socket === socket) mitAnfragen.delete(schluessel);
  freundeWissenLassen(kennung);
  return !still && !istOnline(kennung);
}

const AUFTRAEGE = {
  fradd(ich, nachricht) {
    const konto = konten.get(ich);
    const code = codeNormalisieren(nachricht.code);
    if (!code) return { fehler: "Das ist kein Freundescode. Er hat acht Zeichen, zum Beispiel 7K3M-9QXP.", umsonst: true };
    const andere = nachCode.get(code);
    if (!andere) return { fehler: "Diesen Freundescode gibt es nicht." };
    if (andere === ich) return { fehler: "Das ist dein eigener Code.", umsonst: true };
    const anderes = konten.get(andere);
    if (konto.freunde.has(andere)) return { fehler: `Du und ${anderes.name} seid schon befreundet.`, umsonst: true };
    if (konto.blockiert.has(andere)) return { fehler: `Du hast ${anderes.name} blockiert.` };
    if (konto.freunde.size >= MAX_FREUNDE) return { fehler: "Deine Freundesliste ist voll." };
    // Die andere Seite hat schon gefragt: dann ist das die Zusage.
    if (konto.anfragen.has(andere)) return annehmen(ich, andere);
    if (anderes.anfragen.has(ich)) return { ok: true, text: `Deine Anfrage an ${anderes.name} läuft schon`, umsonst: true };
    if (anderes.anfragen.size >= MAX_ANFRAGEN) return { fehler: `${anderes.name} hat gerade zu viele offene Anfragen.` };
    anderes.anfragen.set(ich, Date.now());
    // Wer blockiert ist, erfaehrt es nicht: seine Anfrage sieht fuer ihn aus wie
    // jede andere, nur bekommt sie niemand zu sehen.
    if (!anderes.blockiert.has(ich)) anKonto(andere, { type: "frhinweis", art: "anfrage", von: kurz(konto) });
    standAn(ich, andere);
    return { ok: true, geaendert: true, text: `Anfrage an ${anderes.name} gesendet` };
  },
  frannehmen(ich, _nachricht, andere) {
    if (!konten.get(ich).anfragen.has(andere)) return { fehler: "Diese Anfrage gibt es nicht mehr." };
    return annehmen(ich, andere);
  },
  // Ablehnen, eine eigene Anfrage zuruecknehmen, eine Freundschaft beenden.
  frweg(ich, _nachricht, andere) {
    entfreunden(ich, andere);
    standAn(ich, andere);
    return { ok: true, geaendert: true };
  },
  frblock(ich, _nachricht, andere) {
    const konto = konten.get(ich);
    if (konto.blockiert.size >= MAX_BLOCKIERT) return { fehler: "Die Liste der Blockierten ist voll." };
    entfreunden(ich, andere);
    konto.blockiert.set(andere, Date.now());
    standAn(ich, andere);
    return { ok: true, geaendert: true };
  },
  frfrei(ich, _nachricht, andere) {
    const weg = konten.get(ich).blockiert.delete(andere);
    standAn(ich);
    return { ok: true, geaendert: weg };
  },
  frcode(ich) {
    const konto = konten.get(ich);
    nachCode.delete(konto.code);
    konto.code = neuerCode();
    nachCode.set(konto.code, ich);
    standAn(ich);
    return { ok: true, geaendert: true, text: "Neuer Freundescode. Der alte gilt nicht mehr." };
  },
  freinladen(ich, nachricht, andere) {
    const konto = konten.get(ich);
    const anderes = konten.get(andere);
    if (!konto.freunde.has(andere)) return { fehler: "Einladen kannst du nur Freunde." };
    const raum = typeof nachricht.raum === "string" ? nachricht.raum.normalize("NFC") : "";
    if (!RAUMCODE.test(raum)) return { fehler: "Der Raumcode ist ungültig." };
    const hindernis = nichtAnsprechbar(andere, istErreichbar);
    if (hindernis) return { fehler: hindernis };
    anKonto(andere, { type: "frhinweis", art: "einladung", von: kurz(konto), raum, titel: text(nachricht.titel, 120) });
    return { ok: true, text: `Einladung an ${anderes.name} gesendet` };
  },
  frstatus(ich, nachricht) {
    const konto = konten.get(ich);
    const status = STATUS.has(nachricht.status) ? nachricht.status : "";
    if (status === "unsichtbar" && konto.status !== status) konto.gesehen = Date.now();
    konto.status = status;
    standAn(ich, ...konto.freunde.keys());
    return { ok: true, geaendert: true };
  },
  // Darf dieser Freund sehen, was ich schaue?
  frsicht(ich, nachricht, andere) {
    const konto = konten.get(ich);
    if (!konto.freunde.has(andere)) return { fehler: "Das geht nur bei Freunden." };
    if (nachricht.an === true) konto.verborgen.delete(andere);
    else konto.verborgen.add(andere);
    standAn(ich, andere);
    return { ok: true, geaendert: true };
  },
  // "Darf ich mitschauen?" Gefragt wird nur, wo gerade etwas laeuft.
  frmit(ich, _nachricht, andere, socket) {
    const konto = konten.get(ich);
    const anderes = konten.get(andere);
    if (!konto.freunde.has(andere)) return { fehler: "Fragen kannst du nur Freunde." };
    const hindernis = nichtAnsprechbar(andere);
    if (hindernis) return { fehler: hindernis };
    const spielt = spieltFuer(andere, ich);
    if (!spielt) return { fehler: `Bei ${anderes.name} läuft gerade nichts.` };
    const schluessel = `${andere}|${ich}`;
    if (Date.now() - (mitAnfragen.get(schluessel)?.at || 0) < MITSCHAUEN_MS) return { ok: true, text: `${anderes.name} ist schon gefragt` };
    mitAnfragen.set(schluessel, { socket, at: Date.now() });
    for (const leitung of verbunden.get(andere).values()) {
      if (leitung.spielt) leitung.senden({ type: "frhinweis", art: "mitschauen", von: kurz(konto), titel: leitung.spielt.titel });
    }
    return { ok: true, text: `${anderes.name} ist gefragt` };
  },
  frmitantwort(ich, nachricht, andere) {
    const schluessel = `${ich}|${andere}`;
    const anfrage = mitAnfragen.get(schluessel);
    mitAnfragen.delete(schluessel);
    if (!anfrage || Date.now() - anfrage.at > MITSCHAUEN_MS) return { fehler: "Die Anfrage gilt nicht mehr." };
    const leitung = verbunden.get(andere)?.get(anfrage.socket);
    if (!leitung) return { fehler: `${konten.get(andere).name} ist nicht mehr da.` };
    const raum = typeof nachricht.raum === "string" ? nachricht.raum.normalize("NFC") : "";
    const ja = nachricht.ja === true && RAUMCODE.test(raum);
    // Die Frage steht vielleicht noch auf einem zweiten Geraet.
    anKonto(ich, { type: "frhinweis", art: "mitschauen-weg", von: kurz(konten.get(andere)) });
    leitung.senden({ type: "frhinweis", art: ja ? "mitschauen-ja" : "mitschauen-nein", von: kurz(konten.get(ich)),
      ...(ja ? { raum, key: text(nachricht.key, 300), titel: text(nachricht.titel, 120) } : {}) });
    return { ok: true };
  },
  // Post: verschlossen, in beide Postfaecher - das eigene, damit die anderen
  // Geraete des Absenders das Gespraech ebenfalls zeigen.
  frpost(ich, nachricht, andere) {
    const konto = konten.get(ich);
    if (!konto.freunde.has(andere)) return { fehler: "Schreiben kannst du nur Freunden." };
    const blob = blobPruefen(nachricht.blob, MAX_POST_BLOB);
    if (!blob) return { fehler: "Die Nachricht ist zu lang." };
    if (ablageGroesse + 2 * blob.length > MAX_ABLAGE) return { fehler: "Das Relay hat gerade keinen Platz mehr." };
    // Was sich laufend aendert (wer was gewischt hat), liegt nur einmal da.
    const marke = MARKE.test(String(nachricht.marke || "")) ? { marke: nachricht.marke } : {};
    postAblegen(andere, { mit: ich, blob, ...marke });
    postAblegen(ich, { mit: andere, eigen: true, blob, ...marke });
    return { ok: true, geaendert: true };
  },
  // Die Vergleichskarte: je Freund liegt nur die neueste.
  frkarte(ich, nachricht, andere) {
    if (!konten.get(ich).freunde.has(andere)) return { fehler: "Das geht nur bei Freunden." };
    const anderes = konten.get(andere);
    const alt = anderes.karten.get(ich)?.blob.length || 0;
    const blob = blobPruefen(nachricht.blob, MAX_KARTE_BLOB);
    if (!blob && nachricht.blob !== "") return { fehler: "Die Karte ist zu groß." };
    if (ablageGroesse - alt + blob.length > MAX_ABLAGE) return { fehler: "Das Relay hat gerade keinen Platz mehr." };
    ablageGroesse += blob.length - alt;
    if (blob) anderes.karten.set(ich, { blob, at: Date.now() });
    else anderes.karten.delete(ich);
    anKonto(andere, { type: "frkarte", id: konten.get(ich).id, blob, at: Date.now() });
    return { ok: true, geaendert: true };
  },
  // Das ganze Konto loeschen: Name, Code und alle Freundschaften.
  frloeschen(ich) {
    const konto = konten.get(ich);
    const betroffen = [...konto.freunde.keys()];
    for (const [andere, anderes] of konten) {
      if (anderes.anfragen.has(ich)) betroffen.push(andere);
      for (const karte of [anderes.freunde, anderes.anfragen, anderes.blockiert, anderes.verborgen]) karte.delete(ich);
      postVergessen(anderes, ich);
    }
    for (const eintrag of [...konto.post, ...konto.karten.values()]) ablageGroesse -= eintrag.blob.length;
    konten.delete(ich);
    nachCode.delete(konto.code);
    nachId.delete(konto.id);
    anKonto(ich, { type: "frgeloescht" });
    for (const socket of verbunden.get(ich)?.keys() || []) socket.freundeKonto = "";
    verbunden.delete(ich);
    standAn(...betroffen);
    return { ok: true, geaendert: true };
  }
};
const MIT_ZIEL = new Set(["frannehmen", "frweg", "frblock", "frfrei", "freinladen",
  "frsicht", "frmit", "frmitantwort", "frpost", "frkarte"]);

function annehmen(ich, andere) {
  const konto = konten.get(ich);
  const anderes = konten.get(andere);
  if (konto.freunde.size >= MAX_FREUNDE) return { fehler: "Deine Freundesliste ist voll." };
  if (anderes.freunde.size >= MAX_FREUNDE) return { fehler: `Die Freundesliste von ${anderes.name} ist voll.` };
  befreunden(ich, andere);
  anKonto(andere, { type: "frhinweis", art: "angenommen", von: kurz(konto) });
  standAn(ich, andere);
  return { ok: true, geaendert: true, text: `Du und ${anderes.name} seid jetzt befreundet` };
}

/**
 * Die Seite hinter dem Freundes-Link. Sie zeigt nur den Code, der ohnehin im
 * Link steht - ob es ihn gibt und wem er gehoert, verraet sie nicht.
 */
function linkSeite(wert) {
  const code = codeNormalisieren(wert);
  if (!code) return "";
  const schoen = `${code.slice(0, 4)}-${code.slice(4)}`;
  return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Freund in ELFIX hinzufügen</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f16;color:#f7f8fb;font:16px/1.5 system-ui,sans-serif;text-align:center}
main{padding:32px;max-width:420px}b{display:block;margin:18px 0;font-size:40px;letter-spacing:.08em;user-select:all}a{display:inline-block;padding:13px 26px;border-radius:14px;background:#3b82f6;color:#fff;font-weight:700;text-decoration:none}p{color:#a8b2c3}</style>
<main><h1>Freund in ELFIX hinzufügen</h1><b>${schoen}</b><a href="elfix://freund/${schoen}">In ELFIX öffnen</a>
<p>Geht nichts auf? Öffne ELFIX am PC, klick links auf „Freunde“ und gib den Code ein.</p></main></html>`;
}

/** Eine Nachricht mit "fr" davor. Rueckgabe: ob der Server sichern soll. */
function behandeln({ nachricht, socket, senden }) {
  if (nachricht.type === "frhello") return anmelden(socket, nachricht, senden);
  const ich = socket.freundeKonto;
  if (!ich || !konten.has(ich)) return false;

  if (nachricht.type === "frspielt") {
    const leitung = verbunden.get(ich)?.get(socket);
    if (!leitung) return false;
    const spielt = spieltSaeubern(nachricht.spielt);
    if (JSON.stringify(spielt) === JSON.stringify(leitung.spielt)) return false;
    leitung.spielt = spielt;
    leitung.at = Date.now();
    freundeWissenLassen(ich);
    return false;
  }

  const auftrag = Object.hasOwn(AUFTRAEGE, nachricht.type) ? AUFTRAEGE[nachricht.type] : null;
  if (!auftrag) return false;
  const nr = zahl(nachricht.nr, Number.MAX_SAFE_INTEGER);
  const antworten = (antwort) => senden({ type: "frantwort", nr, ok: Boolean(antwort.ok), text: antwort.text || antwort.fehler || "" });
  if (!erlaubt(ich, nachricht.type)) {
    const minuten = sperreMinuten(ich, nachricht.type);
    antworten({ fehler: `Zu viele Versuche. Bitte warte noch ${minuten} ${minuten === 1 ? "Minute" : "Minuten"}.` });
    return false;
  }
  let andere = "";
  if (MIT_ZIEL.has(nachricht.type)) {
    andere = KENNUNG.test(String(nachricht.id || "")) ? nachId.get(nachricht.id) || "" : "";
    if (!andere || andere === ich) {
      antworten({ fehler: "Dieses Profil gibt es nicht mehr." });
      return false;
    }
  }
  const ergebnis = auftrag(ich, nachricht, andere, socket);
  if (ergebnis.umsonst) erlassen(ich, nachricht.type);
  antworten(ergebnis);
  return Boolean(ergebnis.geaendert);
}

function aufraeumen(jetzt = Date.now()) {
  for (const [schluessel, zeiten] of zaehler) {
    const fenster = GRENZEN[schluessel.slice(0, schluessel.indexOf(":"))]?.fenster || 0;
    if (!zeiten.some((at) => at > jetzt - fenster)) zaehler.delete(schluessel);
  }
  for (const [schluessel, anfrage] of mitAnfragen) if (jetzt - anfrage.at > MITSCHAUEN_MS) mitAnfragen.delete(schluessel);
  let geaendert = false;
  for (const [kennung, konto] of konten) {
    const alt = konto.post.length;
    konto.post = konto.post.filter((eintrag) => {
      if (eintrag.at > jetzt - POST_LEBENSDAUER_MS) return true;
      ablageGroesse -= eintrag.blob.length;
      return false;
    });
    if (alt !== konto.post.length) geaendert = true;
    if (konto.freunde.size || istOnline(kennung) || konto.at >= jetzt - LEER_LEBENSDAUER_MS) continue;
    vergessen(kennung);
    geaendert = true;
  }
  return geaendert;
}

function zustandLesen() {
  return [...konten].map(([kennung, konto]) => ({ kennung, id: konto.id, code: konto.code, name: konto.name,
    farbe: konto.farbe, zeichen: konto.zeichen, profilAt: konto.profilAt || 0, at: konto.at, freunde: [...konto.freunde],
    anfragen: [...konto.anfragen], blockiert: [...konto.blockiert], pub: konto.pub || "", status: konto.status, gesehen: konto.gesehen,
    verborgen: [...konto.verborgen], post: konto.post, karten: [...konto.karten] }));
}

function zustandSetzen(roh) {
  zuruecksetzen();
  for (const satz of Array.isArray(roh) ? roh : []) {
    if (!FINGERABDRUCK.test(satz?.kennung) || !KENNUNG.test(satz?.id) || konten.has(satz.kennung) || nachId.has(satz.id)) continue;
    const code = codeNormalisieren(satz.code);
    const karte = (liste, hoechstens) => new Map((Array.isArray(liste) ? liste : [])
      .filter((e) => Array.isArray(e) && FINGERABDRUCK.test(e[0]) && e[0] !== satz.kennung)
      .slice(0, hoechstens).map(([andere, at]) => [andere, Number(at) || 0]));
    const konto = { ...profilSaeubern({ ...satz, at: satz.profilAt }), id: satz.id, code: code && !nachCode.has(code) ? code : neuerCode(),
      freunde: karte(satz.freunde, MAX_FREUNDE), anfragen: karte(satz.anfragen, MAX_ANFRAGEN),
      blockiert: karte(satz.blockiert, MAX_BLOCKIERT), at: Number(satz.at) || Date.now(),
      pub: NACHWEIS.test(satz.pub) ? satz.pub : "", status: STATUS.has(satz.status) ? satz.status : "", gesehen: Number(satz.gesehen) || Number(satz.at) || 0,
      verborgen: new Set((Array.isArray(satz.verborgen) ? satz.verborgen : []).filter((e) => FINGERABDRUCK.test(e))),
      post: (Array.isArray(satz.post) ? satz.post : []).filter((e) => FINGERABDRUCK.test(e?.mit) && Number.isSafeInteger(e.nr) && blobPruefen(e.blob, MAX_POST_BLOB))
        .slice(-MAX_POST).map((e) => ({ nr: e.nr, at: Number(e.at) || 0, mit: e.mit, ...(e.eigen ? { eigen: true } : {}), ...(MARKE.test(String(e.marke || "")) ? { marke: e.marke } : {}), blob: e.blob })),
      karten: new Map((Array.isArray(satz.karten) ? satz.karten : [])
        .filter((e) => Array.isArray(e) && FINGERABDRUCK.test(e[0]) && blobPruefen(e[1]?.blob, MAX_KARTE_BLOB)).map(([von, e]) => [von, { blob: e.blob, at: Number(e.at) || 0 }])) };
    konto.postLetzte = konto.post.at(-1)?.nr || 0;
    konten.set(satz.kennung, konto);
    nachCode.set(konto.code, satz.kennung);
    nachId.set(konto.id, satz.kennung);
  }
  // Eine Freundschaft gilt auf beiden Seiten oder gar nicht.
  for (const [kennung, konto] of konten) {
    for (const andere of [...konto.freunde.keys()]) {
      if (!konten.get(andere)?.freunde.has(kennung)) konto.freunde.delete(andere);
    }
    konto.post = konto.post.filter((eintrag) => konto.freunde.has(eintrag.mit));
    for (const von of [...konto.karten.keys()]) if (!konto.freunde.has(von)) konto.karten.delete(von);
    for (const eintrag of [...konto.post, ...konto.karten.values()]) ablageGroesse += eintrag.blob.length;
  }
}

function zuruecksetzen() {
  for (const karte of [konten, nachCode, nachId, verbunden, zaehler, mitAnfragen]) karte.clear();
  ablageGroesse = 0;
}

function anzahl() { return konten.size; }

module.exports = { behandeln, abmelden, aufraeumen, zustandLesen, zustandSetzen, zuruecksetzen, anzahl, codeNormalisieren, linkSeite };
