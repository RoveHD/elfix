"use strict";

/*
 * Was zwischen dem Relay (freunde.js) und der Oberflaeche liegt: das Postfach,
 * die Vergleichskarten und wer gerade online kam. Kennt weder Electron noch die
 * uebrige App; was es von ihr braucht, bekommt es als `umgebung`:
 *
 *   schluessel()                der Profilschluessel, aus dem das Schluesselpaar folgt
 *   notizen()                   { id: { spitz, favorit, melden, raum } }
 *   gesehen(key, staffel, folge)
 *   vergleichen()               zeigt dieses Profil seine Zahlen?
 *   karte()                     die eigene Vergleichskarte
 *   karteRuht()                 ein anderes Geraet fuehrt sie, oder die Zahlen fehlen noch (darf fehlen)
 *   melden(text, freund)        ein Hinweis fuer den Menschen
 *   geaendert()                 die Oberflaeche braucht einen neuen Stand
 */

const post = require("./freunde-post");
const karten = require("./freunde-karte");

// Nach dem Verbinden erscheint jeder als "gerade gekommen" - das ist keine Meldung.
const RUHE_MS = 15000;
const KARTE_FRUEHESTENS_MS = 60 * 1000;
const SPEICHERN_MS = 500;

const lautstaerke = (wert) => { const n = Math.round(Number(wert ?? 50)); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50; };

class FreundeApp {
  constructor({ client, lesen, schreiben, umgebung, jetzt = Date.now }) {
    this.client = client;
    this.schreiben = schreiben;
    this.umgebung = umgebung;
    this.jetzt = jetzt;
    const roh = lesen() || {};
    this.postfach = new post.Postfach(roh.postfach);
    this.karten = new Map(Object.entries(roh.karten || {}).flatMap(([id, e]) => {
      const karte = karten.saeubern(e?.karte);
      return karte ? [[id, { karte, at: Number(e.at) || 0 }]] : [];
    }));
    // Welcher Freund welchen Stand der eigenen Karte schon hat.
    this.geschickt = new Map(Object.entries(roh.geschickt || {}));
    this.erfolge = roh.erfolge && typeof roh.erfolge === "object" ? roh.erfolge : null;
    // Was sich aus keiner Sitzung ablesen laesst - fuer die Erfolge.
    this.zaehler = Object.fromEntries(["mitgeschaut", "empfohlen", "nachrichten", "reaktionen", "hey"].map((name) => [name, Math.max(0, Math.floor(Number(roh.zaehler?.[name])) || 0)]));
    this.erfolgWahl = { zeigen: roh.erfolgWahl?.zeigen !== false, ton: roh.erfolgWahl?.ton !== false, laut: lautstaerke(roh.erfolgWahl?.laut) };
    this.online = null;
    this.verbundenSeit = 0;
    this.speicherUhr = 0;
    this.kartenUhr = 0;
    this.kartenZuletzt = 0;
    this.paarKey = "";
    this.paarWert = null;
  }

  get seit() { return this.postfach.seit; }

  paar() {
    const key = this.umgebung.schluessel();
    if (key !== this.paarKey) { this.paarKey = key; this.paarWert = key ? post.paar(key) : null; }
    return this.paarWert;
  }

  sichern(sofort = false) {
    clearTimeout(this.speicherUhr);
    const tun = () => {
      this.speicherUhr = 0;
      this.schreiben({ version: 1, postfach: this.postfach.alsObjekt(), karten: Object.fromEntries(this.karten),
        geschickt: Object.fromEntries(this.geschickt), erfolge: this.erfolge, zaehler: this.zaehler, erfolgWahl: this.erfolgWahl });
    };
    if (sofort) { tun(); return; }
    this.speicherUhr = setTimeout(tun, SPEICHERN_MS);
    this.speicherUhr.unref?.();
  }

  /** Beim Beenden: was noch wartet, gleich schreiben. */
  beenden() {
    clearTimeout(this.kartenUhr);
    if (this.speicherUhr) this.sichern(true);
  }

  freund(id) { return (this.client.stand?.freunde || []).find((f) => f.id === id) || null; }

  name(freund) { return this.umgebung.notizen()[freund?.id]?.spitz || freund?.name || "Jemand"; }

  // --- Der Stand vom Relay ------------------------------------------------------

  standNeu() {
    const status = this.client.status();
    if (!status.verbunden) { this.online = null; return; }
    if (!this.online) this.verbundenSeit = this.jetzt();
    const da = new Set(status.freunde.filter((f) => f.online).map((f) => f.id));
    const notizen = this.umgebung.notizen();
    if (this.online && this.jetzt() - this.verbundenSeit > RUHE_MS && status.ich?.status !== "stoeren") {
      for (const f of status.freunde) {
        if (f.online && !this.online.has(f.id) && notizen[f.id]?.melden) this.umgebung.melden(`${this.name(f)} ist jetzt online.`, f);
      }
    }
    this.online = da;
    // Wer kein Freund mehr ist, von dem bleibt auch hier nichts liegen.
    const freunde = new Set(status.freunde.map((f) => f.id));
    let weg = false;
    for (const id of new Set([...this.postfach.verlauf.keys(), ...this.karten.keys(), ...this.geschickt.keys()])) {
      if (freunde.has(id)) continue;
      this.postfach.vergessen(id);
      this.karten.delete(id);
      this.geschickt.delete(id);
      weg = true;
    }
    if (weg) this.sichern();
    this.karteSpaeter();
  }

  // --- Post -----------------------------------------------------------------------

  postEmpfangen(eintraege) {
    const eigenes = this.paar();
    const neu = [];
    for (const eintrag of eintraege) {
      if (eintrag.nr <= this.postfach.seit) continue;
      const freund = this.freund(eintrag.id);
      const inhalt = eigenes && freund?.pub ? post.oeffnen(eigenes, freund.pub, eintrag.blob, eintrag.eigen === true) : null;
      const angekommen = this.postfach.annehmen(eintrag.id, eintrag, inhalt);
      if (angekommen && !angekommen.eigen) neu.push([freund, angekommen]);
    }
    this.sichern();
    this.umgebung.geaendert();
    if (this.client.stand?.ich?.status === "stoeren") return;
    if (neu.length > 2) this.umgebung.melden(`${neu.length} neue Nachrichten von Freunden.`, neu.at(-1)[0]);
    else for (const [freund, n] of neu) this.umgebung.melden(this.postText(freund, n), freund);
  }

  postText(freund, n) {
    const name = this.name(freund);
    if (n.art === "empfehlung") return `${name} empfiehlt dir ${n.titel}${n.text ? `: ${n.text}` : ""}`;
    if (n.art === "reaktion") {
      const wo = `${n.titel}${n.folge ? ` S${n.staffel || 1} F${n.folge}` : ""}`;
      return this.umgebung.gesehen(n.key, n.staffel, n.folge) ? `${name} zu ${wo}: ${[n.zeichen, n.text].filter(Boolean).join(" ")}`
        : `${name} hat auf ${wo} reagiert. Zu sehen, sobald du die Folge kennst.`;
    }
    return `${name}: ${n.text}`;
  }

  /** @returns {Promise<{ok, text}>} */
  async schicken(id, art, felder) {
    const freund = this.freund(id);
    if (!freund) return { ok: false, text: "Das geht nur bei Freunden." };
    const eigenes = this.paar();
    if (!eigenes || !freund.pub) return { ok: false, text: `${freund.name} braucht zuerst eine neuere ELFIX-Version.` };
    const inhalt = post.nachricht(art, felder);
    if (!inhalt) return { ok: false, text: "Da steht noch nichts drin." };
    // Eingetragen wird sie, wenn das Relay sie zurueckspiegelt - auf allen
    // eigenen Geraeten gleich.
    const antwort = await this.client.post(id, post.verschliessen(eigenes, freund.pub, inhalt));
    if (antwort?.ok) this.zaehlen({ text: "nachrichten", empfehlung: "empfohlen", reaktion: "reaktionen" }[art]);
    return antwort;
  }

  zaehlen(name) {
    if (!Object.hasOwn(this.zaehler, name)) return;
    this.zaehler[name] += 1;
    this.sichern();
    this.umgebung.gezaehlt?.();
  }

  erfolgWaehlen(wahl) {
    for (const name of ["zeigen", "ton"]) if (typeof wahl?.[name] === "boolean") this.erfolgWahl[name] = wahl[name];
    if (wahl?.laut !== undefined) this.erfolgWahl.laut = lautstaerke(wahl.laut);
    this.sichern();
    return this.erfolgWahl;
  }

  verlauf(id) { return post.fuerAnzeige(this.postfach.verlauf.get(id) || [], this.umgebung.gesehen); }

  lesen(id) {
    if (!this.postfach.lesen(id)) return;
    this.sichern();
    this.umgebung.geaendert();
  }

  /** Reaktionen von Freunden auf genau diese Folge. */
  reaktionen(key, staffel, folge) {
    return [...this.postfach.verlauf].flatMap(([id, liste]) => liste
      .filter((e) => e.art === "reaktion" && !e.eigen && e.key === key && e.staffel === staffel && e.folge === folge)
      .map((e) => ({ name: this.name(this.freund(id)), zeichen: e.zeichen, text: e.text })));
  }

  // --- Vergleichskarte ----------------------------------------------------------------

  karteEmpfangen({ id, blob, at }) {
    if (!blob) {
      if (this.karten.delete(id)) { this.sichern(); this.umgebung.geaendert(); }
      return;
    }
    const freund = this.freund(id);
    const eigenes = this.paar();
    const karte = eigenes && freund?.pub ? karten.saeubern(post.oeffnen(eigenes, freund.pub, blob)) : null;
    if (!karte) return;
    this.karten.set(id, { karte, at: Number(at) || this.jetzt() });
    this.sichern();
    this.umgebung.geaendert();
  }

  /** Die eigenen Zahlen haben sich vielleicht geaendert. */
  karteSpaeter(verzug = 3000) {
    if (this.kartenUhr) return;
    const warten = Math.max(verzug, this.kartenZuletzt + KARTE_FRUEHESTENS_MS - this.jetzt());
    this.kartenUhr = setTimeout(() => { this.kartenUhr = 0; this.karteVerteilen().catch(() => {}); }, warten);
    this.kartenUhr.unref?.();
  }

  async karteVerteilen() {
    if (!this.client.status().verbunden || this.umgebung.karteRuht?.()) return;
    this.kartenZuletzt = this.jetzt();
    const an = this.umgebung.vergleichen();
    const eigenes = this.paar();
    const inhalt = an && eigenes ? this.umgebung.karte() : null;
    const abdruck = inhalt ? JSON.stringify(inhalt) : "";
    const marke = abdruck ? require("crypto").createHash("sha256").update(abdruck).digest("base64url").slice(0, 16) : "";
    for (const f of this.client.stand.freunde) {
      // Wer nicht sehen soll, was hier laeuft, bekommt auch die Zahlen nicht.
      const soll = f.sicht && f.pub ? marke : "";
      if ((this.geschickt.get(f.id) || "") === soll) continue;
      const antwort = await this.client.karte(f.id, soll ? post.verschliessen(eigenes, f.pub, inhalt) : "");
      if (!antwort.ok) return;
      if (soll) this.geschickt.set(f.id, soll);
      else this.geschickt.delete(f.id);
      this.sichern();
    }
  }

  // --- Fuer die Oberflaeche ---------------------------------------------------------------

  /** Die Freunde, ergaenzt um das, was nur hier bekannt ist. */
  liste() {
    const notizen = this.umgebung.notizen();
    return (this.client.status().freunde || []).map(({ pub, ...f }) => ({ ...f, spitz: notizen[f.id]?.spitz || "", favorit: Boolean(notizen[f.id]?.favorit),
      melden: Boolean(notizen[f.id]?.melden), ungelesen: this.postfach.ungelesen(f.id), post: Boolean(pub), karte: this.karten.has(f.id),
      letzte: this.postfach.verlauf.get(f.id)?.at(-1)?.at || 0 }));
  }

  karteVon(id) { return this.karten.get(id)?.karte || null; }

  /** Von jedem Freund nur das Neueste - der ganze Verlauf eines einzigen fuellte sonst die Seite. */
  aktivitaeten() {
    return [...this.karten].flatMap(([id, { karte }]) => {
      const freund = this.freund(id);
      const neuestes = [...karte.aktivitaeten].sort((a, b) => b.at - a.at)[0];
      return freund && neuestes ? [{ ...neuestes, id, name: this.name(freund), farbe: freund.farbe, zeichen: freund.zeichen }] : [];
    }).sort((a, b) => b.at - a.at).slice(0, 30);
  }
}

const gleichgemacht = (text) => String(text || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Sitzt dieser Freund schon mit in der Runde? Das Relay verraet absichtlich nicht,
 * welches Geraet eines Raums zu welchem Freund gehoert. Es genuegt, was ohnehin da
 * ist: entweder heisst einer der anderen so wie der Freund, oder er schaut genau
 * die Folge, die hier mit anderen zusammen laeuft.
 * @param hier { titel, staffel, folge } was hier laeuft
 * @param andere die Namen der anderen, die in der Runde gerade schauen
 */
function schautMit(freund, hier, andere) {
  if (!freund?.online || !hier?.titel || !andere?.length) return false;
  const name = gleichgemacht(freund.name);
  if (name && andere.some((wer) => gleichgemacht(wer) === name)) return true;
  const dort = freund.spielt;
  return Boolean(dort) && gleichgemacht(dort.titel) === gleichgemacht(hier.titel) && gleichgemacht(hier.titel) !== ""
    && (Number(dort.staffel) || 0) === (Number(hier.staffel) || 0) && (Number(dort.folge) || 0) === (Number(hier.folge) || 0);
}

module.exports = { FreundeApp, schautMit };
