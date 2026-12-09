"use strict";

// Mehrere Watchpartys nebeneinander.
//
// Ein Raum ist eine Verbindung. Wer mit der Familie und getrennt davon mit
// Freunden schaut, braucht zwei - also fuehrt diese Fassade je Raumcode eine
// eigene Watchparty und laesst den Rest der App weiterarbeiten, als gaebe es
// nur eine: die Eintraege aller Raeume kommen zusammengelegt heraus, jeder mit
// seinem Raum daran.
//
// Verwaltendes (einstellen, beitreten, herausnehmen, rauswerfen) geht an genau
// einen Raum. Alles rund ums Schauen (Fortschritt, Pause, Springen, Abgleich)
// geht an jeden Raum, in dem dieser Titel beigetreten ist - schaut man
// dieselbe Serie in zwei Raeumen mit, laeuft beides mit.

const crypto = require("crypto");
const { Watchparty } = require("./watchparty");

class WatchpartyRaeume {
  constructor(optionen = {}) {
    this.aufZustand = optionen.onState || (() => {});
    this.aufFortschritt = optionen.onProgress || (() => {});
    this.aufStatus = optionen.onStatus || (() => {});
    this.aufKennung = optionen.onDeviceId || (() => {});
    this.aufIdentitaet = optionen.onDeviceIdentity || (() => {});
    this.aufSteuerung = optionen.onControl || (() => {});
    this.aufStand = optionen.onWatchstate || (() => {});
    // Der Chat geht wie der Stand je Raum heraus und herein. Er fehlte hier:
    // main.js reichte ein onChat herein, die Fassade las es nie - damit kam
    // keine einzige empfangene Zeile jemals in der Seite an.
    this.aufChat = optionen.onChat || (() => {});
    this.aufVoice = optionen.onVoice || (() => {});
    this.aufWrapped = optionen.onWrapped || (() => {});
    // Durchreiche fuer die YouTube-Watchparty: sie faehrt auf denselben
    // Verbindungen, fuehrt aber ihren Zustand selbst.
    this.aufYoutube = optionen.onYoutube || (() => {});
    this.aufQueue = optionen.onQueue || (() => {});
    this.aufSpoiler = optionen.onSpoiler || (() => {});
    this.aufVerbindung = optionen.onConnection || (() => {});
    this.WebSocketKlasse = optionen.WebSocketKlasse;

    this.raeume = new Map();
    this.serverUrl = "";
    this.name = "";
    this.geraetId = "";
    this.deviceSecret = "";
    this.eingeschaltet = false;
  }

  // "aktiv" und "verbunden" gab es an der einzelnen Watchparty als Felder. Als
  // Getter bleiben die Abfragen im Rest der App unveraendert.
  get aktiv() {
    return this.eingeschaltet && this.raeume.size > 0;
  }

  get verbunden() {
    return [...this.raeume.values()].some((raum) => raum.verbunden);
  }

  get codes() {
    return [...this.raeume.keys()];
  }

  konfigurieren({ enabled, serverUrl, rooms, room, name, deviceId, deviceSecret, konto }) {
    this.serverUrl = String(serverUrl || "").trim();
    this.name = String(name || "").slice(0, 40);
    // Ein Konto fuer alle Raeume: es sagt, wem ein Geraet gehoert, und das
    // haengt nicht am Raum.
    this.konto = String(konto || "").slice(0, 64);
    this.eingeschaltet = Boolean(enabled) && Boolean(this.serverUrl);

    // Alle Raeume brauchen denselben geheimen Nachweis. Die oeffentliche
    // Kennung vergibt das Relay; sie allein beweist keinen Besitz.
    const gewuenschteKennung = String(deviceId || "").slice(0, 64);
    if (gewuenschteKennung) this.geraetId = gewuenschteKennung;
    const gewuenschterNachweis = String(deviceSecret || "");
    if (/^[A-Za-z0-9_-]{43}$/.test(gewuenschterNachweis)) {
      this.deviceSecret = gewuenschterNachweis;
    } else if (!/^[A-Za-z0-9_-]{43}$/.test(this.deviceSecret)) {
      this.deviceSecret = neuerGeraeteNachweis();
      this.aufIdentitaet({ deviceId: this.geraetId, deviceSecret: this.deviceSecret });
    }

    const gewuenscht = raumcodesAufraeumen(rooms?.length ? rooms : [room]);

    for (const code of this.raeume.keys()) {
      if (gewuenscht.includes(code)) continue;
      this.raeume.get(code).konfigurieren({ enabled: false, serverUrl: "", room: "", name: "" });
      this.raeume.delete(code);
    }

    for (const code of gewuenscht) {
      let raum = this.raeume.get(code);
      if (!raum) {
        raum = this.raumAnlegen(code);
        this.raeume.set(code, raum);
      }
      raum.konfigurieren({
        enabled: this.eingeschaltet,
        serverUrl: this.serverUrl,
        room: code,
        name: this.name,
        deviceId: this.geraetId,
        deviceSecret: this.deviceSecret,
        konto: this.konto
      });
    }

    this.melde();
    this.aufZustand(this.serverEintraege(), "");
  }

  raumAnlegen(code) {
    const optionen = {
      onState: () => {
        this.aufZustand(this.serverEintraege(), code);
      },
      onProgress: (key, fortschritt) => this.aufFortschritt(key, fortschritt, code),
      onControl: (nachricht) => this.aufSteuerung({ ...nachricht, room: code }),
      onWatchstate: (nachricht) => this.aufStand({ ...nachricht, room: code }),
      onChat: (nachricht) => this.aufChat({ ...nachricht, room: code }),
      onVoice: (nachricht) => this.aufVoice({ ...nachricht, room: code }),
      onWrapped: (nachricht) => this.aufWrapped({ ...nachricht, room: code }),
      // Der Raumcode gehoert an die Nachricht: die YouTube-Watchparty laeuft in
      // genau einem Raum und muss fremde Raeume erkennen und liegenlassen.
      onYoutube: (nachricht) => this.aufYoutube({ ...nachricht, room: nachricht.room || code }),
      onQueue: (nachricht) => this.aufQueue({ ...nachricht, room: nachricht.room || code }),
      onSpoiler: (nachricht) => this.aufSpoiler({ ...nachricht, room: nachricht.room || code }),
      onConnection: (offen) => this.aufVerbindung(code, offen),
      onStatus: () => this.melde(code),
      onDeviceIdentity: (identitaet) => this.identitaetUebernehmen(identitaet, code)
    };
    if (this.WebSocketKlasse) optionen.WebSocketKlasse = this.WebSocketKlasse;
    return new Watchparty(optionen);
  }

  // Vergibt ein Raum die oeffentliche Kennung, gilt sie zusammen mit dem
  // geheimen Nachweis fuer dieses Geraet insgesamt.
  identitaetUebernehmen(identitaet, herkunft) {
    const kennung = String(identitaet?.deviceId || "").slice(0, 64);
    const nachweis = String(identitaet?.deviceSecret || "");
    if (!kennung || !/^[A-Za-z0-9_-]{43}$/.test(nachweis)) return;
    const geaendert = kennung !== this.geraetId || nachweis !== this.deviceSecret;
    this.geraetId = kennung;
    this.deviceSecret = nachweis;
    if (geaendert) {
      this.aufKennung(kennung);
      this.aufIdentitaet({ deviceId: kennung, deviceSecret: nachweis });
    }
    for (const [code, raum] of this.raeume) {
      if (code === herkunft
        || (raum.geraetId === kennung && raum.deviceSecret === nachweis)) continue;
      raum.konfigurieren({
        enabled: this.eingeschaltet,
        serverUrl: this.serverUrl,
        room: code,
        name: this.name,
        deviceId: kennung,
        deviceSecret: nachweis,
        konto: this.konto
      });
    }
  }

  status() {
    const raeume = [...this.raeume.values()].map((raum) => raum.status());
    const namen = [];
    for (const raum of raeume) {
      for (const peer of raum.peers || []) {
        if (!namen.includes(peer)) namen.push(peer);
      }
    }
    return {
      enabled: this.eingeschaltet,
      connected: raeume.some((raum) => raum.connected),
      // Zusammengefasst fuer alles, was nur wissen will, ob es laeuft; die
      // Aufschluesselung steht in "rooms".
      room: raeume.map((raum) => raum.room).join(", "),
      rooms: raeume,
      peers: namen,
      error: raeume.find((raum) => !raum.connected && raum.error)?.error || ""
    };
  }

  eintraege() {
    const alle = [];
    for (const [code, raum] of this.raeume) {
      for (const eintrag of raum.eintraege()) alle.push({ ...eintrag, room: code });
    }
    return alle;
  }

  // Nur bestaetigte Relayeintraege duerfen in die globale Ablage- und
  // Mitgliedschaftssynchronisierung gelangen. eintraege() bleibt die
  // Leseflaeche fuer einen gerade ladenden Queue-Titel.
  serverEintraege() {
    const alle = [];
    for (const [code, raum] of this.raeume) {
      for (const eintrag of raum.serverEintraege()) alle.push({ ...eintrag, room: code });
    }
    return alle;
  }

  istBeigetreten(key) {
    return [...this.raeume.values()].some((raum) => raum.istBeigetreten(key));
  }

  // Der Raum, an den eine Verwaltungsaktion geht: der genannte, sonst der, der
  // den Titel ueberhaupt kennt, sonst der einzige vorhandene.
  raumFuer(key, room) {
    const code = String(room || "").trim();
    if (code && this.raeume.has(code)) return this.raeume.get(code);
    if (key) {
      for (const raum of this.raeume.values()) {
        if (raum.geteilt.some((eintrag) => eintrag.key === key)) return raum;
      }
    }
    if (this.raeume.size === 1) return [...this.raeume.values()][0];
    return null;
  }

  // Zum Einstellen zaehlt nur der ausdruecklich genannte Raum - bei mehreren
  // waere jede Vorauswahl geraten. Gibt es nur einen, ist sie eindeutig.
  raumZumTeilen(room) {
    const code = String(room || "").trim();
    if (code) return this.raeume.get(code) || null;
    if (this.raeume.size === 1) return [...this.raeume.values()][0];
    return null;
  }

  // Alle Raeume, in denen dieser Titel mitlaeuft - oder nur der genannte, wenn
  // die Antwort dorthin gehoert, woher die Nachricht kam.
  raeumeMitTitel(key, room) {
    const code = String(room || "").trim();
    const passend = [...this.raeume.values()].filter((raum) => raum.istBeigetreten(key));
    if (!code) return passend;
    return passend.filter((raum) => raum.raum === code);
  }

  teilen(item, room, nachtrag = false) {
    const raum = this.raumZumTeilen(room);
    if (!raum) return false;
    raum.teilen(item, nachtrag);
    return true;
  }

  beitreten(key, room) {
    this.raumFuer(key, room)?.beitreten(key);
  }

  // Geordnete Quittung fuer genau eine Raumverbindung. Sie liegt in der
  // einzelnen Watchparty, weil nur dort die Reihenfolge des Sockets bekannt
  // ist; die Fassade reicht bloss Raum und Rueckruf weiter.
  barriere(room, fertig) {
    const raum = this.raumFuer("", room);
    return Boolean(raum && raum.barriere(fertig));
  }

  verlassen(key, room) {
    this.raumFuer(key, room)?.verlassen(key);
  }

  entfernen(key, room) {
    this.raumFuer(key, room)?.entfernen(key);
  }

  hostUebergeben(key, memberId, room) {
    this.raumFuer(key, room)?.hostUebergeben(key, memberId);
  }

  rauswerfen(key, memberId, room) {
    this.raumFuer(key, room)?.rauswerfen(key, memberId);
  }

  verlaufAnfordern(key, room) {
    const raum = this.raumFuer(key, room);
    return raum ? raum.verlaufAnfordern(key) : Promise.resolve({ ok: false, fehler: "kein-raum" });
  }

  steuern(key, action, position, room) {
    let gesendet = false;
    for (const raum of this.raeumeMitTitel(key, room)) {
      if (raum.steuern(key, action, position)) gesendet = true;
    }
    return gesendet;
  }

  steuernMitAdresse(key, action, position, url, room, fromEpisodeId = "") {
    let gesendet = false;
    for (const raum of this.raeumeMitTitel(key, room)) {
      if (raum.steuernMitAdresse(key, action, position, url, fromEpisodeId)) gesendet = true;
    }
    return gesendet;
  }

  fillerSetzen(room, an) {
    const raum = this.raumZumTeilen(room);
    return Boolean(raum && raum.fillerSetzen(an));
  }

  naechsteMelden(key, ziel, room) {
    const raum = this.raumFuer(key, room);
    return Boolean(raum && raum.naechsteMelden(key, ziel));
  }

  naechsteAnfordern(key, fromEpisodeId, room) {
    const raum = this.raumFuer(key, room);
    return Boolean(raum && raum.naechsteAnfordern(key, fromEpisodeId));
  }

  steuernMitEinstellung(key, action, position, url, room, einstellung) {
    for (const raum of this.raeumeMitTitel(key, room)) {
      raum.steuernMitEinstellung(key, action, position, url, einstellung);
    }
  }

  meldeStand(key, stand, room) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.meldeStand(key, stand);
  }

  verlasseStand(key, room) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.verlasseStand(key);
  }

  abgleichen(key, room) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.abgleichen(key);
  }

  gleichziehen(key, position, room) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.gleichziehen(key, position);
  }

  bereitZumStart(key, room, syncId, ok = true) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.bereitZumStart(key, syncId, ok);
  }

  vorbereitungsStatus(key, room, syncId, state, detail = "") {
    for (const raum of this.raeumeMitTitel(key, room)) raum.vorbereitungsStatus(key, syncId, state, detail);
  }

  ladezustandMelden(room, key, syncId, state, detail = "") {
    this.vorbereitungsStatus(key, room, syncId, state, detail);
  }

  wiederherstellungVerlassen(key, room, syncId) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.wiederherstellungVerlassen(key, syncId);
  }

  wiederherstellungAbbrechen(key, room, syncId) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.wiederherstellungAbbrechen(key, syncId);
  }

  fortschrittMelden(key, fortschritt, room) {
    for (const raum of this.raeumeMitTitel(key, room)) raum.fortschrittMelden(key, fortschritt);
  }

  // Eine Chatzeile gehoert zum Schauen, nicht zum Verwalten: sie geht in jeden
  // Raum, in dem dieser Titel mitlaeuft - wie Pause und Sprung. Wer dieselbe
  // Folge in zwei Raeumen schaut, schreibt in beide.
  chatSenden(key, zeile, room) {
    let gesendet = false;
    for (const raum of this.raeumeMitTitel(key, room)) {
      if (raum.chatSenden(zeile)) gesendet = true;
    }
    return gesendet;
  }

  // Eine Nachricht der YouTube-Watchparty in genau einen Raum. Gibt es ihn hier
  // nicht, geht nichts hinaus - lieber keine Nachricht als eine in den falschen
  // Raum.
  youtubeSenden(room, nachricht) {
    return Boolean(this.raeume.get(String(room || "").trim())?.youtubeSenden(nachricht));
  }

  // Die Rueckblick-Party laeuft je Raum: Zusammenfassung und Kartenstand
  // gehoeren genau einer Runde.
  wrappedSenden(room, nachricht) {
    return Boolean(this.raeume.get(String(room || "").trim())?.wrappedSenden(nachricht));
  }

  voiceSenden(room, nachricht) {
    return Boolean(this.raeume.get(String(room || "").trim())?.voiceSenden(nachricht));
  }

  queueSpin(schnell, room) {
    return this.raumFuer("", room)?.queueSpin(schnell) === true;
  }

  queueStatus(room) {
    return this.raumFuer("", room)?.queueStatus()
      || { room: String(room || ""), rev: 0, items: [], selectedId: "", pending: null, reason: "" };
  }

  queuePropose(item, room) {
    return Boolean(this.raumFuer("", room)?.queuePropose(item));
  }

  queueVote(id, value, room) {
    return Boolean(this.raumFuer("", room)?.queueVote(id, value));
  }

  queueRemove(id, room) {
    return Boolean(this.raumFuer("", room)?.queueRemove(id));
  }

  queueAdvance(expectedId, fromKey, room) {
    return Boolean(this.raumFuer("", room)?.queueAdvance(expectedId, fromKey));
  }

  queueStarted(startId, ok, room) {
    return Boolean(this.raumFuer("", room)?.queueStarted(startId, ok));
  }

  spoilerMelden(key, completed, room) {
    return Boolean(this.raumFuer(key, room)?.spoilerMelden(key, completed));
  }

  // Die Serverzeit des Raums, aus dem eine Nachricht kam. Jeder Raum ist eine
  // eigene Verbindung und misst seinen Uhrversatz selbst - auch wenn dahinter
  // dasselbe Relay steht, ist das die ehrlichere Angabe.
  serverJetzt(room) {
    const raum = this.raeume.get(String(room || "").trim());
    if (raum) return raum.serverJetzt();
    // Ohne Raumangabe zaehlt die beste vorhandene Messung.
    let beste = null;
    for (const kandidat of this.raeume.values()) {
      const stand = kandidat.uhrStand();
      if (stand && (!beste || stand.umlauf < beste.umlauf)) beste = { ...stand, raum: kandidat };
    }
    return beste ? beste.raum.serverJetzt() : null;
  }

  uhrStand(room) {
    return this.raeume.get(String(room || "").trim())?.uhrStand() || null;
  }

  trennen() {
    for (const raum of this.raeume.values()) raum.trennen();
  }

  melde(code = "") {
    this.aufStatus(this.status(), code);
  }
}

// Codes koennen aus einem Textfeld kommen: Leerzeichen weg, Doppelte weg,
// Reihenfolge bleibt. Umlaute werden zusammengezogen (NFC) - je nach Tastatur
// kommt "ä" als ein Zeichen oder als a mit Trema, und das Relay fuehrt sonst
// zwei verschiedene Raeume.
function raumcodesAufraeumen(codes) {
  const sauber = [];
  for (const roh of Array.isArray(codes) ? codes : [codes]) {
    const code = String(roh || "").trim().normalize("NFC").slice(0, 64);
    if (!code || sauber.includes(code)) continue;
    sauber.push(code);
  }
  return sauber;
}

function neuerGeraeteNachweis() {
  return crypto.randomBytes(32).toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Dieselbe Regel wie im Relay. Wird sie hier schon geprueft, steht die
// Begruendung beim Eintragen statt spaeter als "Ungueltiger Raumcode".
function codeBeanstandung(code) {
  const sauber = String(code || "").trim().normalize("NFC");
  if (sauber.length < 4) return "Ein Raumcode braucht mindestens vier Zeichen";
  if (sauber.length > 64) return "Ein Raumcode darf höchstens 64 Zeichen haben";
  if (!/^[\p{L}\p{N}_-]+$/u.test(sauber)) {
    return "Erlaubt sind Buchstaben, Ziffern, Bindestrich und Unterstrich — keine Leerzeichen";
  }
  return "";
}

module.exports = { WatchpartyRaeume, raumcodesAufraeumen, codeBeanstandung, neuerGeraeteNachweis };
