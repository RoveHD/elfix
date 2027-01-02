"use strict";

/*
 * Freunde - die Verbindung zum Relay (sync-server/freunde.js).
 *
 * Eigene Leitung, weil sie an keinem anderen Schalter haengt: befreundet ist
 * man auch ohne Watchparty und ohne Geraeteabgleich. Verbunden wird erst, wenn
 * das Profil Freunde eingeschaltet hat; vorher erfaehrt das Relay nichts.
 *
 * Kennt weder Electron noch die Ablage und ist ohne laufende App pruefbar.
 */

const { websocketAdresse } = require("./watchparty");

/**
 * Der Freundescode, wie er auch geschrieben ist: gross, klein, mit Strich,
 * Leerzeichen oder ohne, oder als ganzer Link. Leer heisst: das ist keiner -
 * dann wird das Relay gar nicht erst gefragt.
 */
function freundescode(wert) {
  const roh = String(wert || "");
  const code = (/freund\/([^/?#\s]+)/i.exec(roh)?.[1] ?? roh).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(code) ? code : "";
}

const RECONNECT_MIN_MS = 2000;
const RECONNECT_MAX_MS = 60000;
// Ein Relay ohne Freunde schweigt zu "frhello".
const ANTWORT_FRIST_MS = 8000;
const PULS_MS = 60000;

class Freunde {
  constructor({ onStand = () => {}, onHinweis = () => {}, onGeloescht = () => {}, onPost = () => {}, onKarte = () => {}, seit = () => 0, WebSocketKlasse = globalThis.WebSocket, antwortFristMs = ANTWORT_FRIST_MS } = {}) {
    this.aufStand = onStand;
    this.aufHinweis = onHinweis;
    this.aufGeloescht = onGeloescht;
    this.aufPost = onPost;
    this.aufKarte = onKarte;
    // Bis zu welcher Nummer das Postfach schon da ist - den Rest holt das Hello.
    this.seit = seit;
    this.WebSocketKlasse = WebSocketKlasse;
    this.antwortFristMs = antwortFristMs;
    this.socket = null;
    this.an = false;
    this.adresse = "";
    this.nachweis = "";
    this.pub = "";
    this.profil = null;
    this.stand = null;
    this.fehler = "";
    this.spielt = null;
    this.nr = 0;
    this.offen = new Map();
    this.versuche = 0;
    this.neuUhr = 0;
    this.fristUhr = 0;
    this.pulsUhr = 0;
  }

  status() {
    return { an: this.an, verbunden: Boolean(this.stand && this.socket?.readyState === 1), fehler: this.fehler,
      ...(this.stand || { ich: null, freunde: [], anfragen: [], gesendet: [], blockiert: [] }) };
  }

  konfigurieren({ an, serverUrl, nachweis, profil, pub = "" }) {
    const adresse = String(serverUrl || "").trim();
    const soll = Boolean(an && adresse && nachweis);
    const gleich = soll === this.an && adresse === this.adresse && nachweis === this.nachweis;
    const anders = JSON.stringify(profil) !== JSON.stringify(this.profil);
    this.profil = profil;
    if (gleich) {
      if (anders) this.hello();
      return;
    }
    this.trennen();
    this.an = soll;
    this.adresse = adresse;
    this.nachweis = nachweis;
    this.pub = pub;
    this.stand = null;
    this.fehler = an && !adresse ? "Es ist keine Server-Adresse eingetragen (Einstellungen → Watchparty)." : "";
    if (soll) this.verbinden();
    this.aufStand(this.status());
  }

  verbinden() {
    if (!this.an || this.socket || !this.WebSocketKlasse) return;
    let socket;
    try {
      socket = new this.WebSocketKlasse(websocketAdresse(this.adresse));
    } catch (fehler) {
      this.fehler = String(fehler?.message || fehler);
      this.spaeterNeu();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      this.hello();
      if (this.spielt) this.senden({ type: "frspielt", spielt: this.spielt });
      this.fristUhr = setTimeout(() => {
        if (this.stand) return;
        this.fehler = "Das Relay kennt noch keine Freunde. Es braucht das Update auf dieselbe Version wie ELFIX.";
        this.aufStand(this.status());
      }, this.antwortFristMs);
      this.fristUhr.unref?.();
      // Haelt die Leitung offen und meldet sich nach einem Relay-Update von
      // selbst neu an.
      this.pulsUhr = setInterval(() => this.hello(), PULS_MS);
      this.pulsUhr.unref?.();
    };
    socket.onmessage = (ereignis) => this.empfangen(ereignis?.data);
    socket.onerror = () => { this.fehler = "Das Relay ist nicht erreichbar."; };
    socket.onclose = () => {
      this.leitungWeg();
      this.aufStand(this.status());
      this.spaeterNeu();
    };
  }

  leitungWeg() {
    clearTimeout(this.fristUhr);
    clearInterval(this.pulsUhr);
    this.socket = null;
    // Wer gerade da ist, weiss man nur mit Leitung. Die Namen bleiben stehen.
    if (this.stand) this.stand = { ...this.stand, freunde: this.stand.freunde.map((f) => ({ ...f, online: false, spielt: null })) };
    for (const { fertig, uhr } of this.offen.values()) {
      clearTimeout(uhr);
      fertig({ ok: false, text: "Die Verbindung zum Relay ist abgerissen." });
    }
    this.offen.clear();
  }

  trennen() {
    clearTimeout(this.neuUhr);
    this.neuUhr = 0;
    this.versuche = 0;
    const socket = this.socket;
    this.leitungWeg();
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    try { socket.close(); } catch { /* schon zu */ }
  }

  spaeterNeu() {
    if (!this.an || this.neuUhr) return;
    this.versuche += 1;
    this.neuUhr = setTimeout(() => { this.neuUhr = 0; this.verbinden(); },
      Math.min(RECONNECT_MIN_MS * 2 ** (this.versuche - 1), RECONNECT_MAX_MS));
    this.neuUhr.unref?.();
  }

  senden(nachricht) {
    if (this.socket?.readyState !== 1) return false;
    try { this.socket.send(JSON.stringify(nachricht)); return true; } catch { return false; }
  }

  hello() {
    return this.senden({ type: "frhello", nachweis: this.nachweis, profil: this.profil, pub: this.pub, seit: this.seit() });
  }

  empfangen(daten) {
    let nachricht;
    try { nachricht = JSON.parse(String(daten)); } catch { return; }
    if (nachricht?.type === "frstate" && nachricht.ich) {
      const { type: _type, ...stand } = nachricht;
      for (const teil of ["freunde", "anfragen", "gesendet", "blockiert"]) if (!Array.isArray(stand[teil])) stand[teil] = [];
      this.stand = stand;
      this.fehler = "";
      this.versuche = 0;
      this.aufStand(this.status());
    } else if (nachricht?.type === "frantwort") {
      const offen = this.offen.get(nachricht.nr);
      if (!offen) return;
      this.offen.delete(nachricht.nr);
      clearTimeout(offen.uhr);
      offen.fertig({ ok: nachricht.ok === true, text: String(nachricht.text || "") });
    } else if (nachricht?.type === "frgeloescht") {
      // Auf einem der Geraete geloescht. Wer jetzt weiter "hello" sagt, legt das
      // Konto gleich wieder an - also hier aufhoeren. Die Leitung selbst bleibt,
      // bis die Antwort auf den Auftrag durch ist.
      clearInterval(this.pulsUhr);
      this.an = false;
      this.stand = null;
      setTimeout(() => this.aufGeloescht(), 0);
    } else if (nachricht?.type === "frpost" && Array.isArray(nachricht.eintraege)) {
      this.aufPost(nachricht.eintraege.filter((e) => e && typeof e.id === "string" && Number.isSafeInteger(e.nr) && typeof e.blob === "string"));
    } else if (nachricht?.type === "frkarte" && typeof nachricht.id === "string") {
      this.aufKarte(nachricht);
    } else if (nachricht?.type === "frhinweis" && nachricht.von?.id) {
      this.aufHinweis(nachricht);
    } else if (nachricht?.type === "frfehler") {
      this.fehler = String(nachricht.text || "");
      this.aufStand(this.status());
    }
  }

  /** Ein Auftrag ans Relay. Antwortet immer - auch ohne Leitung. */
  auftrag(type, felder = {}) {
    return new Promise((fertig) => {
      const nr = this.nr += 1;
      if (!this.stand || !this.senden({ type, nr, ...felder })) {
        fertig({ ok: false, text: this.fehler || "Gerade keine Verbindung zum Relay." });
        return;
      }
      const uhr = setTimeout(() => {
        this.offen.delete(nr);
        fertig({ ok: false, text: "Das Relay hat nicht geantwortet." });
      }, this.antwortFristMs);
      uhr.unref?.();
      this.offen.set(nr, { fertig, uhr });
    });
  }

  async hinzufuegen(wert) {
    const code = freundescode(wert);
    return code ? this.auftrag("fradd", { code }) : { ok: false, text: "Das ist kein Freundescode. Er hat acht Zeichen, zum Beispiel 7K3M-9QXP." };
  }
  annehmen(id) { return this.auftrag("frannehmen", { id }); }
  entfernen(id) { return this.auftrag("frweg", { id }); }
  blockieren(id) { return this.auftrag("frblock", { id }); }
  freigeben(id) { return this.auftrag("frfrei", { id }); }
  neuerCode() { return this.auftrag("frcode"); }
  loeschen() { return this.auftrag("frloeschen"); }
  einladen(id, raum, titel = "") { return this.auftrag("freinladen", { id, raum, titel }); }

  statusSetzen(status) { return this.auftrag("frstatus", { status }); }
  sicht(id, an) { return this.auftrag("frsicht", { id, an: an === true }); }
  mitschauen(id) { return this.auftrag("frmit", { id }); }
  mitschauenAntwort(id, antwort) { return this.auftrag("frmitantwort", { id, ...antwort }); }
  /** @param marke ersetzt beim Relay die vorige Nachricht mit derselben Marke */
  post(id, blob, marke = "") { return this.auftrag("frpost", { id, blob, ...(marke ? { marke } : {}) }); }
  karte(id, blob) { return this.auftrag("frkarte", { id, blob }); }

  /** Was gerade laeuft - oder null. Ob das geteilt werden darf, entscheidet der Aufrufer. */
  spieltSetzen(spielt) {
    const neu = spielt?.titel ? { titel: String(spielt.titel).slice(0, 120), staffel: Number(spielt.staffel) || 0, folge: Number(spielt.folge) || 0 } : null;
    if (JSON.stringify(neu) === JSON.stringify(this.spielt)) return;
    this.spielt = neu;
    this.senden({ type: "frspielt", spielt: neu });
  }
}

module.exports = { Freunde };
