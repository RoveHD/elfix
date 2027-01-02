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
 *   name()                      wie dieses Profil heisst - fuer den Namen des Raums
 *   geaendert()                 die Oberflaeche braucht einen neuen Stand
 */

const post = require("./freunde-post");
const karten = require("./freunde-karte");
const plan = require("./freunde-plan");
const { titelSchluessel } = require("./taste");

// Nach dem Verbinden erscheint jeder als "gerade gekommen" - das ist keine Meldung.
const RUHE_MS = 15000;
const KARTE_FRUEHESTENS_MS = 60 * 1000;
const SPEICHERN_MS = 500;
// Wer wischt, schickt nicht jeden Wisch einzeln.
const WAHL_MS = 2500;
const WAHL_NOCHMAL_MS = 20000;
// Die Post nimmt 12 KB je Nachricht, verschluesselt und verpackt.
const WISCHEN_ZEICHEN = 8800;
// So lange nach der letzten Einladung zum Wischen hoert der Freund nicht noch einmal davon.
const WISCHEN_RUHE_MS = 12 * 60 * 60 * 1000;
const ANKOMMEN_MS = 5000;
const KATALOG_SEITE = 40;
const KATALOG_JE_ART = 12;
const KATALOG_FRIST_MS = 20000;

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
    // Woran schon erinnert wurde: Termin -> "bald" oder "jetzt".
    this.erinnert = new Map(Object.entries(roh.erinnert || {}));
    // Gewischt, aber noch nicht beim Freund: "freund|runde" -> { ja, nein }.
    this.wahlen = new Map(Object.entries(roh.wahlen || {}).filter(([, w]) => Array.isArray(w?.ja) && Array.isArray(w?.nein)));
    this.wahlUhr = 0;
    // Wer gerade neue Karten sucht, und wie weit der Katalog je Freund und Art schon durch ist.
    this.suchen = new Map();
    this.stellen = new Map();
    // Bis hierhin hat auf dem Handy schon die Benachrichtigung Bescheid gesagt.
    this.gemeldetBis = 0;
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
        geschickt: Object.fromEntries(this.geschickt), erfolge: this.erfolge, zaehler: this.zaehler, erfolgWahl: this.erfolgWahl,
        erinnert: Object.fromEntries(this.erinnert), wahlen: Object.fromEntries(this.wahlen) });
    };
    if (sofort) { tun(); return; }
    this.speicherUhr = setTimeout(tun, SPEICHERN_MS);
    this.speicherUhr.unref?.();
  }

  /** Beim Beenden: was noch wartet, gleich schreiben. */
  beenden() {
    clearTimeout(this.kartenUhr);
    clearTimeout(this.wahlUhr);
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
    for (const schluessel of this.wahlen.keys()) if (!freunde.has(schluessel.split("|")[0])) this.wahlen.delete(schluessel);
    if (weg) this.sichern();
    if (this.wahlen.size) this.wahlSpaeter();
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
      const vorher = inhalt?.art === "wischwahl" ? this.treffer(eintrag.id, inhalt.zu) : [];
      const angekommen = this.postfach.annehmen(eintrag.id, eintrag, inhalt);
      if (!angekommen || angekommen.eigen || angekommen.nr <= this.gemeldetBis) continue;
      if (angekommen.art === "wischwahl") angekommen.treffer = this.treffer(eintrag.id, angekommen.zu).filter((titel) => !vorher.includes(titel));
      const text = this.postText(freund, angekommen);
      if (text) neu.push([freund, text, angekommen]);
    }
    this.sichern();
    this.umgebung.geaendert();
    if (this.client.stand?.ich?.status === "stoeren") return;
    if (neu.length > 2) this.umgebung.melden(`${neu.length} neue Nachrichten von Freunden.`, neu.at(-1)[0]);
    else for (const [freund, text, n] of neu) this.umgebung.melden(text, freund, n);
  }

  /** Was dazu zu sagen ist - leer, wenn es niemanden unterbrechen soll. */
  postText(freund, n) {
    const name = this.name(freund);
    if (n.art === "empfehlung") return `${name} empfiehlt dir ${n.titel}${n.text ? `: ${n.text}` : ""}`;
    if (n.art === "reaktion") {
      const wo = `${n.titel}${n.folge ? ` S${n.staffel || 1} F${n.folge}` : ""}`;
      return this.umgebung.gesehen(n.key, n.staffel, n.folge) ? `${name} zu ${wo}: ${[n.zeichen, n.text].filter(Boolean).join(" ")}`
        : `${name} hat auf ${wo} reagiert. Zu sehen, sobald du die Folge kennst.`;
    }
    if (n.art === "termin") return `${name} will mit dir schauen: ${plan.werText(n)}, ${plan.wannText(n.wann, this.jetzt())}.`;
    if (n.art === "terminantwort") {
      const t = this.termin(freund?.id, n.zu);
      return t ? `${name} ${n.ja ? "ist dabei" : "sagt ab"}: ${plan.werText(t)}, ${plan.wannText(t.wann, this.jetzt())}.` : "";
    }
    if (n.art === "wischen") return n.weiter ? "" : `${name} fragt: Was schauen wir? Wisch mit.`;
    if (n.art === "wischwahl") return n.treffer?.length ? `Match mit ${name}: ${n.treffer.slice(0, 3).join(", ")}` : "";
    return `${name}: ${n.text}`;
  }

  /** @returns {Promise<{ok, text}>} */
  async schicken(id, art, felder, marke = "") {
    const freund = this.freund(id);
    if (!freund) return { ok: false, text: "Das geht nur bei Freunden." };
    const eigenes = this.paar();
    if (!eigenes || !freund.pub) return { ok: false, text: `${freund.name} braucht zuerst eine neuere ELFIX-Version.` };
    const inhalt = post.nachricht(art, felder);
    if (!inhalt) return { ok: false, text: "Da steht noch nichts drin." };
    // Eingetragen wird sie, wenn das Relay sie zurueckspiegelt - auf allen
    // eigenen Geraeten gleich.
    const antwort = await this.client.post(id, post.verschliessen(eigenes, freund.pub, inhalt), marke);
    if (!antwort?.ok) return antwort;
    this.zaehlen({ text: "nachrichten", empfehlung: "empfohlen", reaktion: "reaktionen" }[art]);
    return { ...antwort, id: inhalt.id };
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

  /** Der Verlauf, wie er zu sehen ist: Termine mit ihrem Stand, der Wischstapel als eine Karte, ohne die Antworten dahinter. */
  verlauf(id) {
    const roh = this.postfach.verlauf.get(id) || [];
    const karte = this.wischkarte(id);
    const nachId = new Map([...this.termine(id), ...(karte ? [karte] : [])].map((e) => [e.id, e]));
    return post.fuerAnzeige(roh.filter((e) => (e.art === "wischen" ? e.id === karte.id : !plan.STILL.has(e.art))), this.umgebung.gesehen).map((e) => nachId.get(e.id) || e);
  }

  // --- Verabreden -------------------------------------------------------------------

  /** Die Termine mit einem Freund. */
  termine(id) {
    const jetzt = this.jetzt();
    return plan.termine(this.postfach.verlauf.get(id), jetzt).map((t) => ({ ...t, was: plan.werText(t), wannText: plan.wannText(t.wann, jetzt) }));
  }

  termin(id, terminId) { return this.termine(id).find((t) => t.id === terminId) || null; }

  /** Was mit allen Freunden noch ansteht, das Naechste zuerst. */
  anstehendes() {
    return [...this.postfach.verlauf.keys()].flatMap((id) => {
      const freund = this.freund(id);
      return freund ? this.termine(id).filter((t) => ["offen", "steht", "jetzt"].includes(t.stand)).map((t) => ({ ...t, freundId: id, name: this.name(freund) })) : [];
    }).sort((a, b) => a.wann - b.wann);
  }

  async verabreden(id, was) {
    const freund = this.freund(id);
    if (!freund) return { ok: false, text: "Das geht nur bei Freunden." };
    const wann = Math.round(Number(was?.wann));
    if (!(wann > this.jetzt())) return { ok: false, text: "Der Zeitpunkt ist schon vorbei." };
    if (wann > this.jetzt() + plan.WEIT_MS) return { ok: false, text: "So weit im Voraus geht es nicht. Höchstens drei Monate." };
    const felder = { ...was, wann, url: plan.folgeAdresse(was.url, was.staffel, was.folge), raum: plan.neuerRaum(this.umgebung.name?.(), freund.name) };
    const antwort = await this.schicken(id, "termin", felder);
    return antwort.ok ? { ok: true, text: `Vorgeschlagen: ${plan.werText(felder)}, ${plan.wannText(wann, this.jetzt())}.` } : antwort;
  }

  async terminAntworten(id, terminId, ja) {
    const t = this.termin(id, terminId);
    if (!t || t.stand === "abgesagt" || t.stand === "vorbei") return { ok: false, text: "Dieser Termin gilt nicht mehr." };
    const antwort = await this.schicken(id, "terminantwort", { zu: terminId, ja: ja === true });
    return antwort.ok ? { ok: true, text: ja === true ? `Abgemacht: ${t.was}, ${t.wannText}. ELFIX erinnert dich.` : "Abgesagt." } : antwort;
  }

  /** Der Termin ist schon aufgegangen: dazu kommt keine Erinnerung mehr. */
  terminBegonnen(terminId) { this.erinnert.set(terminId, "jetzt"); this.sichern(); }

  /** Woran jetzt zu erinnern ist. Jedes kommt hier genau einmal heraus. */
  erinnerungen() {
    const jetzt = this.jetzt();
    const alle = this.anstehendes();
    let anders = false;
    const aus = alle.flatMap((t) => {
      const art = plan.anstehend(t, this.erinnert.get(t.id), jetzt);
      if (!art) return [];
      this.erinnert.set(t.id, art);
      anders = true;
      return [{ ...t, erinnerung: art }];
    });
    const da = new Set(alle.map((t) => t.id));
    // Der Verlauf ist vor dem ersten Verbinden leer - dann gilt noch nichts als vorbei.
    if (this.client.stand) for (const id of this.erinnert.keys()) if (!da.has(id)) { this.erinnert.delete(id); anders = true; }
    if (anders) this.sichern();
    return aus;
  }

  // --- Was schauen wir? -----------------------------------------------------------------

  /** Die Runden mit einem Freund, samt dem, was hier gewischt und noch nicht verschickt ist. */
  runden(id) {
    return plan.wischrunden(this.postfach.verlauf.get(id)).map((r) => {
      const wahl = this.wahlen.get(`${id}|${r.id}`);
      return wahl ? { ...r, ich: wahl } : r;
    });
  }

  treffer(id, rundeId) {
    const runde = this.runden(id).find((r) => r.id === rundeId);
    return runde ? plan.treffer(runde).map((nr) => runde.titel[nr].titel) : [];
  }

  stapel(id) { return plan.blick(plan.stapel(this.runden(id), titelSchluessel)); }

  /** Der Stapel als eine Karte im Chat - dort, wo zuletzt jemand gefragt hat. */
  wischkarte(id) {
    const runden = this.runden(id);
    const da = runden.filter((r) => !r.weiter).at(-1) || runden.at(-1);
    return da ? { id: da.id, art: "wischen", eigen: da.eigen, at: da.at, nr: da.nr, ...this.stapel(id) } : null;
  }

  /**
   * Karten fuer den Stapel. Liegen noch genug da, wird nichts verschickt.
   * @param weiter nur Nachschub: der Freund bekommt dieselben Karten, aber keine Meldung
   * @param holen (erlaubt) => Promise<Listen von Titeln>, die beste zuerst; `erlaubt` lehnt ab, was schon dran war
   */
  aussuchen(id, weiter, holen) {
    const schon = this.suchen.get(id);
    if (schon) return schon;
    const lauf = this.auffuellen(id, weiter === true, holen).finally(() => { this.suchen.delete(id); });
    this.suchen.set(id, lauf);
    return lauf;
  }

  async auffuellen(id, weiter, holen) {
    if (!this.freund(id)) return { ok: false, text: "Das geht nur bei Freunden." };
    const da = this.stapel(id).offen.length;
    const gefragt = this.runden(id).filter((r) => !r.weiter).at(-1);
    const reicht = weiter ? da > plan.NACHSCHUB_AB : da > 0 && gefragt && this.jetzt() - gefragt.at < WISCHEN_RUHE_MS;
    let text = "";
    if (!reicht) {
      const runden = this.runden(id);
      let liste = [];
      // Ist der Katalog einmal durch, kommt Altes wieder - nur nicht gleich das von eben.
      for (const alte of runden.length > plan.WIEDER ? [runden, runden.slice(-plan.WIEDER)] : [runden]) {
        const dran = new Set(alte.flatMap((r) => r.titel.map((t) => titelSchluessel(t.titel))));
        liste = plan.mischen(await holen((titel) => !dran.has(titelSchluessel(titel))), titelSchluessel);
        if (liste.length >= plan.WISCHEN_MIN) break;
      }
      const antwort = await this.wischenStarten(id, liste, weiter);
      if (!antwort.ok && !this.stapel(id).offen.length) return antwort;
      text = antwort.ok && !weiter ? antwort.text : "";
    }
    return { ok: true, text, stapel: this.stapel(id) };
  }

  /**
   * Nachschub aus dem ganzen Katalog, je Art der Reihe nach.
   * @param seite (art, versatz, anzahl) => Promise<{ items, gesamt, fertig }>
   */
  async ausKatalog(id, seite, erlaubt) {
    const arten = ["anime", "serie", "film"].map((art) => ({ art, gut: [] }));
    let vorbei = false;
    const alle = Promise.all(arten.map(async ({ art, gut }) => {
      const stelle = `${id}|${art}`;
      for (let mal = 0; mal < 8 && !vorbei; mal += 1) {
        const ab = this.stellen.get(stelle) || 0;
        const da = await seite(art, ab, KATALOG_SEITE).catch(() => null);
        if (!da || vorbei) return;
        gut.push(...(da.items || []).filter((v) => v?.title && v.url && erlaubt(v)));
        if (gut.length >= KATALOG_JE_ART) return;
        // Durch: beim naechsten Mal wieder von vorn.
        if (da.fertig) { this.stellen.set(stelle, 0); return; }
        if (ab + KATALOG_SEITE > (da.gesamt || 0)) return;
        this.stellen.set(stelle, ab + KATALOG_SEITE);
      }
    }));
    let uhr = 0;
    await Promise.race([alle, new Promise((fertig) => { uhr = setTimeout(fertig, KATALOG_FRIST_MS); })]);
    clearTimeout(uhr);
    vorbei = true;
    return arten.map(({ gut }) => gut);
  }

  /** @param titel { titel, url, anbieter, bild, typ, info } - das Beste zuerst */
  async wischenStarten(id, titel, weiter = false) {
    const freund = this.freund(id);
    if (!freund) return { ok: false, text: "Das geht nur bei Freunden." };
    const liste = (titel || []).slice(0, plan.WISCHEN_MAX).map(({ titel: t, url, anbieter, bild, typ, info }) => ({ titel: t, url, anbieter, bild, typ, ...(info ? { info } : {}) }));
    while (liste.length > plan.WISCHEN_MIN && Buffer.byteLength(JSON.stringify(liste)) > WISCHEN_ZEICHEN) liste.pop();
    if (liste.length < plan.WISCHEN_MIN) return { ok: false, text: "Gerade gibt es zu wenige Vorschläge, die ihr beide noch nicht kennt." };
    const antwort = await this.schicken(id, "wischen", { titel: liste, weiter });
    if (!antwort.ok) return antwort;
    // Eingetragen ist sie erst, wenn das Relay sie zurueckspiegelt.
    for (const ende = Date.now() + ANKOMMEN_MS; Date.now() < ende && !this.runden(id).some((r) => r.id === antwort.id);) await new Promise((fertig) => { setTimeout(fertig, 40); });
    return { ok: true, text: `${this.name(freund)} bekommt dieselben Vorschläge.` };
  }

  /** Ein Wisch. @param ja true, false oder null fuer zurueckgenommen @returns {{ treffer: boolean }|null} */
  wischen(id, rundeId, nr, ja) {
    const runde = this.runden(id).find((r) => r.id === rundeId);
    if (!runde || !Number.isInteger(nr) || !runde.titel[nr]) return null;
    const ohne = (liste) => liste.filter((n) => n !== nr);
    const wahl = { ja: ohne(runde.ich.ja), nein: ohne(runde.ich.nein) };
    if (ja !== null) wahl[ja === true ? "ja" : "nein"].push(nr);
    this.wahlen.set(`${id}|${rundeId}`, wahl);
    this.sichern();
    this.wahlSpaeter();
    return { treffer: ja === true && runde.er.ja.includes(nr) };
  }

  wahlSpaeter(verzug = WAHL_MS) {
    if (this.wahlUhr) return;
    this.wahlUhr = setTimeout(() => { this.wahlUhr = 0; this.wahlenSchicken().catch(() => {}); }, verzug);
    this.wahlUhr.unref?.();
  }

  async wahlenSchicken() {
    if (!this.client.status().verbunden) return; // standNeu() versucht es wieder
    for (const [schluessel, wahl] of [...this.wahlen]) {
      const [id, zu] = schluessel.split("|");
      // Die Marke laesst das Relay den vorigen Stand ersetzen, statt ihn aufzuheben.
      const antwort = await this.schicken(id, "wischwahl", { zu, ...wahl }, zu);
      // Inzwischen weitergewischt: dann geht gleich der neue Stand hinaus.
      if (!antwort.ok || this.wahlen.get(schluessel) !== wahl) this.wahlSpaeter(antwort.ok ? WAHL_MS : WAHL_NOCHMAL_MS);
      else this.wahlen.delete(schluessel);
      this.sichern();
    }
  }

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
