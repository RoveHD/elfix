"use strict";

/*
 * Der eigene Player.
 *
 * Er bekommt eine Adresse und spielt sie. Was er *nicht* tut, ist der Punkt an
 * der Sache: keine Werbeschicht wegraeumen, keine fremde Qualitaetswahl
 * uebersteuern, kein Ueberlagerungsknopf, den erst ein Klick wegnimmt. Das
 * alles gibt es nur, weil bisher ein fremder Player im Rahmen lief.
 *
 * <h2>Warum hier alles drin sein muss</h2>
 *
 * Die Anbieterseite ist nicht mehr zu sehen. Alles, was man frueher dort tat -
 * die naechste Folge anklicken, die Staffel wechseln, eine andere Fassung
 * waehlen, einen anderen Hoster nehmen -, muss deshalb hier gehen. Ein Player,
 * der nur abspielt, waere eine Sackgasse: eine Folge, und danach kaeme man
 * nirgendwo mehr hin.
 *
 * <h2>Was gemessen und was gemeldet wird</h2>
 *
 * Gemeldet wird die Stelle - und dazu, wie viele Sekunden davon *wirklich*
 * gelaufen sind. Die Unterscheidung ist dieselbe wie in messung.js: ein Zug am
 * Regler bringt einen ans Ende der Folge, aber er hat sie nicht geschaut.
 * Gezaehlt wird deshalb nur, was zwischen zwei Meldungen des Videos in
 * normaler Geschwindigkeit vergangen ist.
 */

const bruecke = window.elfixSpieler || {
  abrufAbbrechen() {}, aufAuftrag() {}, aufNaechste() {}, aufSteuern() {}, bereit() {}, autoplay() {}, schlussNachFolge() {}, stand() {},
  skipSegmente() {}, aufSkipEinstellung() {}, untertitelMerken() {}, upscalingSetzen() {}, aufFillerEinstellung() {},
  fillerUeberspringenSetzen() { return Promise.resolve({ ok: false }); }, naechste() { return Promise.resolve({ ok: false }); },
  hochrechnerQuelle() { return Promise.resolve({ ok: false, grund: "ohne Bruecke" }); },
  hochrechnerVorrechnen() { return Promise.resolve({ ok: false }); }, hinweis() {}, hochrechnerVorrat() { return Promise.resolve({ bereit: false }); },
  hochrechnerFortschritt() { return Promise.resolve(null); },
  fehler() {}, schliessen() {}, vollbild() {}, miniStatus() {}, folgen() {}, wechseln() {}, hoster() {}, filler() { return Promise.resolve(null); },
  anbieterSeite() { return Promise.resolve("fehlgeschlagen"); },
  takt() {}, aktion() {}, aufLeiste() {}, tempo() {}, aufTempo() {},
  chatStatus() { return Promise.resolve({ active: false, messages: [] }); }, chatSenden() { return Promise.resolve({ ok: false }); }, aufChat() {},
  aufAnfrage() {}, anfrageAntwort() {}, aufErfolge() {}
};

/*
 * Lokale Abrufe abbrechbar machen (13.12.2026). Electron gibt einen Abbruch der
 * Seite nicht an den Abruf im Hauptprozess weiter (spieler-netz.js). Hochrechner
 * und Quellenpuffer halten eine Antwort aber lange zurueck: ein ungerechnetes
 * Stueck bis 45 s, ein fernes Originalstueck bis zu drei Anbieterversuche.
 * Verlassene Abrufe belegten so alle sechs Verbindungen zu 127.0.0.1; danach
 * kam beim Spulen oder beim Upscaling-Umschalten kein Stueck mehr an ("Die
 * Zeitachse der Playlist konnte nicht gelesen werden").
 *
 * 2.1.16 markierte nur die beiden hls.js des Videos. Die Spulvorschau laedt
 * dieselbe Originalfassung mit eigenem hls.js und fetch - ihre Abbrueche
 * kamen weiter nie an. Darum hier fuer die ganze Seite, vor allem anderen:
 * jeder XHR und jeder fetch an 127.0.0.1 traegt eine Marke und meldet seinen
 * Abbruch selbst.
 */
const LOKALER_ABRUF = /^http:\/\/127\.0\.0\.1:\d+\//;
let abrufZaehler = 0;
function lokalMarkieren(url) {
  const adresse = typeof url === "string" ? url : url instanceof URL ? url.href : "";
  if (!LOKALER_ABRUF.test(adresse) || typeof bruecke.abrufAbbrechen !== "function") return null;
  const marke = `${Date.now().toString(36)}-${++abrufZaehler}`;
  return { marke, adresse: `${adresse}${adresse.includes("?") ? "&" : "?"}elfix-abruf=${marke}` };
}
(function lokaleAbbruecheMelden() {
  if (typeof XMLHttpRequest === "function") {
    const oeffnen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (methode, url, ...rest) {
      const markiert = lokalMarkieren(url);
      if (!markiert) return oeffnen.call(this, methode, url, ...rest);
      this.addEventListener("abort", () => bruecke.abrufAbbrechen(markiert.marke), { once: true });
      return oeffnen.call(this, methode, markiert.adresse, ...rest);
    };
  }
  if (typeof globalThis.fetch === "function") {
    const holen = globalThis.fetch;
    globalThis.fetch = function (eingabe, optionen) {
      const markiert = lokalMarkieren(eingabe);
      if (!markiert) return holen.call(globalThis, eingabe, optionen);
      const signal = optionen?.signal;
      if (signal?.aborted) bruecke.abrufAbbrechen(markiert.marke);
      else signal?.addEventListener("abort", () => bruecke.abrufAbbrechen(markiert.marke), { once: true });
      return holen.call(globalThis, markiert.adresse, optionen);
    };
  }
})();

/* --------------------------------------------------------- Das Auswahlfeld
 *
 * Fuenf Felder in der Leiste - Fassung, Hoster, Untertitel, Qualitaet, Tempo -
 * waren bis hierher ganz gewoehnliche <select>. Drei Dinge sprachen dagegen,
 * und alle drei waren zu sehen:
 *
 *   1. Das aufgeklappte Menue eines <select> ist ein Fenster des Systems und
 *      nicht Teil der Seite. Der Player laeuft in einer WebContentsView, die
 *      im Fenster verschoben sitzt - das Menue landete daneben, und "Tempo
 *      auswaehlen" ging schlicht nicht.
 *   2. Kopf und Leiste blenden sich nach 2,8 Sekunden aus. Solange ein
 *      Systemmenue offensteht, kommt keine Mausbewegung mehr in der Seite an;
 *      die Leiste ging also weg, waehrend man noch waehlte, und nahm das Feld
 *      mit.
 *   3. Am Fernseher gibt es keine Maus. In ein Systemmenue kommt ein
 *      Steuerkreuz nicht hinein.
 *
 * Also ein eigenes Feld. Nach aussen sieht es aus wie ein <select> - `value`,
 * `disabled`, `hidden`, `appendChild(option)`, `addEventListener("change")` -,
 * damit die Stellen, die es fuellen, unveraendert bleiben konnten. Nach innen
 * ist es ein Knopf mit einer Liste, die der Seite gehoert: sie haelt die
 * Leiste wach, sie laesst sich mit Pfeiltasten und OK bedienen, und sie sieht
 * aus wie die Blende auf Android.
 */

/** Alle offenen Menues - fuer die Frage, ob die Leiste stehenbleiben muss. */
const wahlOffene = new Set();

/** Steht gerade ein Menue offen? Dann ruehrt sich weder Leiste noch Tastatur. */
function wahlOffen() {
  return wahlOffene.size > 0;
}

function wahlAlleZu() {
  for (const wahl of [...wahlOffene]) wahl.zu(false);
}

class Wahl {
  /**
   * @param id     die Kennung des Platzhalters in spieler.html
   * @param titel  die Ueberschrift im Menue und der Text, wenn nichts gewaehlt ist
   */
  constructor(id, titel) {
    this.wurzel = document.getElementById(id);
    this.titelText = titel;
    this.eintraege = [];
    this._wert = "";
    this._aus = false;
    this.beiWechsel = [];

    this.knopf = document.createElement("button");
    this.knopf.type = "button";
    this.knopf.className = "wahlKnopf";
    this.text = document.createElement("span");
    this.text.className = "wahlText";
    const pfeil = document.createElement("span");
    pfeil.className = "wahlPfeil";
    pfeil.textContent = "\u25BE";
    pfeil.setAttribute("aria-hidden", "true");
    this.knopf.append(this.text, pfeil);

    this.menue = document.createElement("div");
    this.menue.className = "wahlMenue";
    this.menue.hidden = true;
    this.wurzel.append(this.knopf, this.menue);
    // Der Rueckweg vom Platzhalter zum Feld. Er kostet nichts und macht das
    // Feld von aussen sichtbar - die Pruefungen fassen es darueber an, so wie
    // sie vorher das <select> selbst angefasst haben.
    this.wurzel.wahl = this;

    this.knopf.addEventListener("click", (ereignis) => {
      ereignis.stopPropagation();
      if (this._aus) return;
      if (this.offen()) this.zu(true);
      else this.auf();
    });
    // Pfeile und OK machen auf. Beides ausdruecklich und nicht ueber den
    // Klick, den ein Knopf von selbst aus Enter macht: die Leertaste gehoert
    // sonst dem Player (Abspielen), und am Fernseher kommt OK als Enter an.
    this.knopf.addEventListener("keydown", (ereignis) => {
      const auf = ereignis.key === "ArrowUp" || ereignis.key === "ArrowDown"
        || ereignis.key === "Enter" || ereignis.key === " ";
      if (!auf) return;
      ereignis.preventDefault();
      ereignis.stopPropagation();
      if (!this._aus) this.auf();
    });
    this.beschriften();
  }

  /* --- Was die fuellenden Stellen von einem <select> erwarten --- */

  set textContent(wert) {
    if (String(wert) !== "") return;
    this.eintraege = [];
    this.beschriften();
  }

  appendChild(option) {
    this.eintraege.push({
      wert: String(option.value),
      text: String(option.textContent || ""),
      // Optionale zweite Zeile im Menue (wofuer gut, wie viel Leistung).
      hinweis: String(option.title || ""),
      aus: Boolean(option.disabled)
    });
    this.beschriften();
    return option;
  }

  get value() { return this._wert; }

  set value(wert) {
    const text = String(wert);
    // Wie beim <select>: ein Wert, den es nicht gibt, waehlt nichts aus.
    this._wert = this.eintraege.some((eintrag) => eintrag.wert === text) ? text : "";
    this.beschriften();
    if (this.offen()) this.zeichnen();
  }

  get disabled() { return this._aus; }

  set disabled(wert) {
    this._aus = Boolean(wert);
    this.knopf.disabled = this._aus;
    this.wurzel.classList.toggle("aus", this._aus);
    if (this._aus) this.zu(false);
  }

  set hidden(wert) {
    this.wurzel.hidden = Boolean(wert);
    if (wert) this.zu(false);
  }

  get hidden() { return this.wurzel.hidden; }

  set title(wert) { this.knopf.title = String(wert || ""); }

  addEventListener(art, rueckruf) {
    if (art === "change") this.beiWechsel.push(rueckruf);
  }

  /* --- Das Menue --- */

  beschriften() {
    const gewaehlt = this.eintraege.find((eintrag) => eintrag.wert === this._wert);
    this.text.textContent = gewaehlt ? gewaehlt.text : this.titelText;
    this.knopf.setAttribute("aria-label", this.titelText + ": " + this.text.textContent);
  }

  offen() { return !this.menue.hidden; }

  auf() {
    if (this._aus || this.wurzel.hidden) return;
    wahlAlleZu();
    this.zeichnen();
    this.menue.style.left = "";
    this.menue.style.right = "";
    this.menue.hidden = false;
    // Das Menue haengt rechtsbuendig am Knopf und waechst nach links. Bricht
    // die Leiste in einem schmalen Fenster um, steht ein Knopf aber ganz
    // links - dann ragte das Menue aus dem Bild. In dem Fall waechst es nach
    // rechts.
    const lage = this.menue.getBoundingClientRect();
    if (lage.left < 8) {
      this.menue.style.right = "auto";
      this.menue.style.left = "0";
    }
    this.wurzel.classList.add("auf");
    wahlOffene.add(this);
    schichtenZeigen();
    const laufend = this.menue.querySelector("button.laeuft:not([disabled])");
    const erster = this.menue.querySelector("button:not([disabled])");
    (laufend || erster)?.focus();
  }

  /** @param zurueck ob der Knopf den Fokus zurueckbekommt - nach einer Tat ja, beim Aufraeumen nein. */
  zu(zurueck) {
    if (!this.offen()) {
      wahlOffene.delete(this);
      return;
    }
    this.menue.hidden = true;
    this.menue.replaceChildren();
    this.wurzel.classList.remove("auf");
    wahlOffene.delete(this);
    if (zurueck) this.knopf.focus();
    schichtenZeigen();
  }

  zeichnen() {
    const kopf = document.createElement("div");
    kopf.className = "wahlKopf";
    kopf.textContent = this.titelText;
    const stuecke = [kopf];
    for (const eintrag of this.eintraege) {
      const zeile = document.createElement("button");
      zeile.type = "button";
      const haken = document.createElement("span");
      haken.className = "wahlHaken";
      haken.textContent = eintrag.wert === this._wert ? "\u2713" : "";
      const name = document.createElement("span");
      name.textContent = eintrag.text;
      if (eintrag.hinweis) {
        const spalte = document.createElement("span");
        spalte.className = "wahlSpalte";
        const hinweis = document.createElement("span");
        hinweis.className = "wahlHinweis";
        hinweis.textContent = eintrag.hinweis;
        spalte.append(name, hinweis);
        zeile.append(haken, spalte);
        zeile.title = eintrag.hinweis;
      } else {
        zeile.append(haken, name);
      }
      if (eintrag.wert === this._wert) zeile.classList.add("laeuft");
      if (eintrag.aus) zeile.disabled = true;
      zeile.addEventListener("click", (ereignis) => {
        ereignis.stopPropagation();
        this.waehlen(eintrag.wert);
      });
      zeile.addEventListener("keydown", (ereignis) => this.taste(ereignis, eintrag.wert));
      stuecke.push(zeile);
    }
    this.menue.replaceChildren(...stuecke);
  }

  waehlen(wert) {
    const vorher = this._wert;
    this.value = wert;
    this.zu(true);
    if (this._wert !== vorher) for (const rueckruf of this.beiWechsel) rueckruf();
  }

  /**
   * Pfeile, OK, Escape.
   *
   * Das ist der ganze Grund, warum dieses Feld existiert: eine Fernbedienung
   * kennt genau diese Tasten, und ein Systemmenue kennt sie nicht.
   */
  taste(ereignis, wert) {
    // OK nimmt die Zeile. Ein <button> tut das von selbst, wenn Enter kommt -
    // aber nur, wenn der Druck als Klick durchgeht; die Leertaste gehoert
    // ausserdem dem Abspielen. Hier steht es deshalb ausgeschrieben.
    if (ereignis.key === "Enter" || ereignis.key === " ") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      this.waehlen(wert);
      return;
    }
    const zeilen = [...this.menue.querySelectorAll("button:not([disabled])")];
    const jetzt = zeilen.indexOf(document.activeElement);
    if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
      const ziel = (jetzt + schritt + zeilen.length) % zeilen.length;
      zeilen[ziel]?.focus();
      return;
    }
    if (ereignis.key === "Home" || ereignis.key === "End") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      (ereignis.key === "Home" ? zeilen[0] : zeilen[zeilen.length - 1])?.focus();
      return;
    }
    if (ereignis.key === "Escape" || ereignis.key === "ArrowRight" || ereignis.key === "ArrowLeft") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      this.zu(true);
    }
  }
}

const bild = document.getElementById("bild");
// currentTime can sit between two frames. Keep the actual presented PTS so
// Media3 and Chromium can select the same still image after pausing.
let dargestelltesBild = null;
const bildZeitMessbar = typeof bild.requestVideoFrameCallback === "function";
if (bildZeitMessbar) {
  const merken = (_, metadata) => {
    dargestelltesBild = Number.isFinite(metadata.mediaTime) ? metadata.mediaTime : null;
    bild.requestVideoFrameCallback(merken);
  };
  bild.requestVideoFrameCallback(merken);
  bild.addEventListener("emptied", () => { dargestelltesBild = null; });
}
function pausiertesBild() {
  return bild.paused && !bild.seeking && dargestelltesBild != null
    && Math.abs(dargestelltesBild - bild.currentTime) < .25 ? dargestelltesBild : undefined;
}
const regler = document.getElementById("regler");
const vorschauKasten = document.getElementById("spulVorschau");
const vorschauBild = document.getElementById("spulVorschauBild");
const vorschauText = document.getElementById("spulVorschauText");
let reglerGefasst = false;
let vorschauQuelle = "";
let vorschauTimer = 0;
let vorschauZiel = 0;
let vorschauBildZeit = null;
let vorschauGeneration = 0;
let vorschauAktiveAnfrage = 0;
let vorschauAnfrageFolge = 0;
let vorschauMausRahmen = 0;
const spulVorschau = window.ElfixSpielerVorschau.erstellen({ canvas: vorschauBild,
  beiZustand: (zustand) => {
    if (zustand.art === "verborgen" || vorschauKasten.hidden) return;
    if (zustand.art === "bild") {
      // Das Decoderbild kann beim Ziehen noch zum vorherigen Cursorziel
      // gehören. Es bleibt trotzdem sichtbar; der Hinweis nennt dann beide
      // Zeiten, damit das Bild nicht fälschlich als das aktuelle Ziel gilt.
      vorschauBildZeit = zustand.stelle;
      vorschauBild.hidden = false;
      vorschauHinweisZeigen();
    }
    vorschauLageSetzen();
  }
});

function vorschauLageSetzen() {
  if (vorschauKasten.hidden) return;
  const spur = regler.getBoundingClientRect();
  const kasten = vorschauKasten.getBoundingClientRect();
  const x = reglerMausX ?? (spur.left + spur.width * Number(regler.value) / 1000);
  vorschauKasten.style.left = `${Math.max(12, Math.min(innerWidth - kasten.width - 12, x - kasten.width / 2))}px`;
  vorschauKasten.style.top = `${Math.max(12, spur.top - kasten.height - 12)}px`;
}

function vorschauAnfragePlanen() {
  if (vorschauTimer || vorschauAktiveAnfrage || vorschauKasten.hidden) return;
  const meineGeneration = vorschauGeneration;
  vorschauTimer = setTimeout(async () => {
    vorschauTimer = 0;
    if (meineGeneration !== vorschauGeneration || vorschauAktiveAnfrage || vorschauKasten.hidden) return;
    const anfrage = ++vorschauAnfrageFolge;
    vorschauAktiveAnfrage = anfrage;
    const anfrageGeneration = vorschauGeneration;
    const ziel = vorschauZiel;
    try {
      await spulVorschau.zeigen(ziel);
    } catch (_) {
      // Das Vorschau-Modul meldet Abbruch und Quellenwechsel als Ergebnis.
    } finally {
      // Ein alter finally-Block darf eine inzwischen begonnene Anfrage nicht
      // freigeben. Quellenwechsel warten dagegen sauber auf ihren Abbruch.
      if (vorschauAktiveAnfrage !== anfrage) return;
      vorschauAktiveAnfrage = 0;
      if (!vorschauKasten.hidden && (anfrageGeneration !== vorschauGeneration
        || Math.abs(vorschauZiel - ziel) > .01)) vorschauAnfragePlanen();
    }
  }, 90);
}

function spulVorschauZeigen(stelle) {
  const dauer = Number(bild.duration);
  if (!Number.isFinite(dauer) || dauer <= 0 || !auftrag?.adresse || auftrag.laden || auftrag.auswahl) return;
  const adresse = auftrag.adresse;
  const key = `${auftrag.id}:${adresse}:${dauer}`;
  if (key !== vorschauQuelle) {
    vorschauGeneration += 1;
    clearTimeout(vorschauTimer);
    vorschauTimer = 0;
    vorschauBildZeit = null;
    vorschauBild.hidden = true;
    spulVorschau.quelle({ adresse, typ: auftrag.typ, dauer, id: auftrag.id });
    vorschauQuelle = key;
  }
  vorschauZiel = Math.max(0, Math.min(dauer, stelle));
  vorschauKasten.hidden = false;
  vorschauHinweisZeigen();
  vorschauLageSetzen();
  vorschauAnfragePlanen();
}

function vorschauHinweisZeigen() {
  const segment = aktuellesSkipsegment(vorschauZiel);
  const name = segment ? skipRegeln.beschriftung(segment.type).replace(/ überspringen$/, "") : "";
  vorschauText.textContent = (name ? `${name} · ${zeit(vorschauZiel)}` : zeit(vorschauZiel))
    + (Number.isFinite(vorschauBildZeit) && Math.abs(vorschauBildZeit - vorschauZiel) > .01
      ? ` · Bild: ${zeit(vorschauBildZeit)}` : "")
    + (lokalesSpulenErlaubt() ? "" : " · Spulen steuert der Host");
  regler.removeAttribute("title");
  regler.setAttribute("aria-describedby", "spulVorschauText");
}

function spulVorschauVerbergen() {
  vorschauGeneration += 1;
  clearTimeout(vorschauTimer);
  vorschauTimer = 0;
  if (vorschauMausRahmen) cancelAnimationFrame(vorschauMausRahmen);
  vorschauMausRahmen = 0;
  spulVorschau.verbergen();
  vorschauKasten.hidden = true;
  vorschauBild.hidden = true;
  vorschauBildZeit = null;
  regler.removeAttribute("aria-describedby");
}
const lautstaerke = document.getElementById("lautstaerke");
const stufenWahl = new Wahl("stufen", "Bildqualit\u00e4t");
const hosterWahl = new Wahl("hosterWahl", "Hoster");
const fassungWahl = new Wahl("fassungWahl", "Fassung");
const untertitelWahl = new Wahl("untertitel", "Untertitel");
const knopfSpielen = document.getElementById("spielen");
const knopfMitte = document.getElementById("mitteSpielen");
const knopfZurueck = document.getElementById("zurueck");
const knopfVor = document.getElementById("vor");
const tempoWahl = new Wahl("tempo", "Tempo");
const knopfTon = document.getElementById("ton");
const knopfWeiter = document.getElementById("weiterKnopf");
const knopfAuto = document.getElementById("autoKnopf");
const knopfMini = document.getElementById("miniKnopf");
const hosterSeiteBedienung = document.getElementById("hosterSeiteBedienung");
const knopfHosterSeite = document.getElementById("hosterSeiteKnopf");
const hosterSeiteHinweis = document.getElementById("hosterSeiteHinweis");
const knopfMarke = document.getElementById("marke");
const anzeigeStelle = document.getElementById("stelle");
const anzeigeDauer = document.getElementById("dauer");
const puffer = document.getElementById("puffer");
const fehlerKasten = document.getElementById("fehler");
const fehlerText = document.getElementById("fehlerText");
const vorbereitungKasten = document.getElementById("vorbereitung");
const vorbereitungTitel = document.getElementById("vorbereitungTitel");
const vorbereitungText = document.getElementById("vorbereitungText");
const vorbereitungListe = document.getElementById("vorbereitungListe");
const vorbereitungAbbrechen = document.getElementById("vorbereitungAbbrechen");
const vorbereitungSchliessen = document.getElementById("vorbereitungSchliessen");
const folgenPanel = document.getElementById("folgenPanel");
const folgenListe = document.getElementById("folgenListe");
const folgenLeer = document.getElementById("folgenLeer");
const staffelReiter = document.getElementById("staffelReiter");
const staffelGesehen = document.getElementById("staffelGesehen");
const staffelUngesehen = document.getElementById("staffelUngesehen");
const spoilerEnabled = document.getElementById("spoilerEnabled");
const spoilerRoomMinimum = document.getElementById("spoilerRoomMinimum");
const spoilerShare = document.getElementById("spoilerShare");
const weiterKasten = document.getElementById("weiter");
const weiterZahl = document.getElementById("weiterZahl");
const weiterTitel = document.getElementById("weiterTitel");
const rundeLeiste = document.getElementById("runde");
const schichten = [
  document.getElementById("kopf"),
  document.getElementById("leiste"),
  // Die Teilnehmerleiste geht mit: sie steht ueber dem Bild, gehoert zur
  // Bedienung und nicht zum Film.
  rundeLeiste,
  // Die Karte zur naechsten Folge geht mit: sie steht ueber dem Bild, und ein
  // Knopf, der ueber einem laufenden Film dauerhaft stehenbleibt, stoert genau
  // so wie eine Leiste. Sichtbar wird sie beim Erreichen der Schwelle - danach
  // immer dann, wenn sich die Maus regt.
  document.getElementById("weiterKnopf"),
  // Und der Knopf in der Mitte: er gehoert zur Bedienung, nicht zum Film.
  knopfMitte
];

/**
 * So lange laeuft der Countdown zur naechsten Folge - und ob ueberhaupt.
 *
 * Der Wert kommt aus dem Auftrag und wird nicht hier entschieden: der
 * Hauptprozess kennt die Einstellung "Nächste Folge von selbst starten" und
 * das einmalige "Danach aufhören", und beide enden bei derselben Zahl. Null
 * heisst: kein Zaehler, nur der Knopf.
 *
 * Vorher stand hier eine feste 8, ohne zu fragen. Wer Autoplay abgeschaltet
 * hatte, bekam es trotzdem.
 */
let weiterZaehler = 0;

/** Der Rueckfall, falls ein Auftrag ohne Angabe kommt. */
const WEITER_SEKUNDEN = 8;

/** Der laufende Auftrag - Adresse, Titel, Startzeit, Hosterliste. */
let auftrag = null;
const upscalingHinweis = document.getElementById("upscalingHinweis");
const upscalingKnopf = document.getElementById("upscalingKnopf");
const fillerKnopf = document.getElementById("fillerKnopf");
const fillerHinweis = document.getElementById("fillerHinweis");
let fillerAnfrage = null;
function fillerEinstellungZeigen(wert) {
  if (!auftrag || !wert) return;
  auftrag.fillerUeberspringen = wert.fillerUeberspringen === true;
  auftrag.rundeFillerVerfuegbar = wert.rundeFillerVerfuegbar === true;
  if (typeof wert.runde === "boolean") auftrag.runde = wert.runde;
  if (!fillerKnopf) return;
  fillerKnopf.hidden = !(auftrag.runde && auftrag.rundeFillerVerfuegbar);
  fillerKnopf.textContent = `Filler überspringen ${auftrag.fillerUeberspringen ? "an" : "aus"}`;
  fillerKnopf.setAttribute("aria-pressed", String(auftrag.fillerUeberspringen));
  fillerKnopf.title = "Gilt für alle in diesem Raum. Jedes Mitglied kann umschalten.";
}
fillerKnopf?.addEventListener("click", async () => {
  if (!auftrag?.runde || !auftrag.rundeFillerVerfuegbar || fillerAnfrage) return;
  const anfrage = { id: auftrag.id };
  fillerAnfrage = anfrage;
  fillerKnopf.disabled = true;
  if (fillerHinweis) fillerHinweis.hidden = true;
  let ergebnis;
  try { ergebnis = await bruecke.fillerUeberspringenSetzen(auftrag.id, !auftrag.fillerUeberspringen); }
  catch { ergebnis = { ok: false }; }
  if (fillerAnfrage !== anfrage) return;
  fillerAnfrage = null;
  fillerKnopf.disabled = false;
  if (auftrag?.id !== anfrage.id) return;
  if (!ergebnis?.ok && fillerHinweis) {
    fillerHinweis.textContent = ergebnis?.grund || "Die Raum-Einstellung ließ sich nicht ändern.";
    fillerHinweis.hidden = false;
  }
});
const upscalingZiel = new Wahl("upscalingZiel", "Upscaling-Ziel");
// Die Methode oben im Player (10.12.2026). "auto" ist die gespeicherte
// Automatik: Real-ESRGAN fuer alles (22.12.2026), AnimeJaNai nur als Ersatz.
const upscalingMethodeWahl = new Wahl("upscalingMethodeWahl", "Upscaling-Methode");
const UPSCALING_HINWEISE = {
  animejanai: "Anime-Konturen und Kompression · GPU-Last hoch",
  realesrgan: "Texturen in Film, Serien und Anime · GPU-Last sehr hoch",
  anime4k: "Glättet Anime-Konturen · GPU-Last mittel bis hoch",
  fsr1: "Schärft Anime und Realfilm · GPU-Last niedrig",
  rtx: "Schärfe und weniger Kompression · GPU-Last mittel bis hoch",
  auto: "Real-ESRGAN für Anime, Serien und Filme · AnimeJaNai springt bei Anime ein, wenn die GPU zu langsam ist"
};
for (const [wert, text] of [["animejanai", "AnimeJaNai"], ["realesrgan", "Real-ESRGAN"], ["anime4k", "Anime4K"], ["fsr1", "FSR 1"],
  ["rtx", "RTX Video"], ["auto", "Automatisch"]]) {
  const option = document.createElement("option");
  option.value = wert; option.textContent = text; option.title = UPSCALING_HINWEISE[wert] || "";
  upscalingMethodeWahl.appendChild(option);
}
const UPSCALING_NAMEN = { fsr1: "FSR 1", anime4k: "Anime4K", rtx: "RTX Video", animejanai: "AnimeJaNai", realesrgan: "Real-ESRGAN" };
const upscalingVerfahren = methode => (["rtx", "anime4k", "animejanai", "realesrgan"].includes(methode) ? methode : "fsr1");
// Was der Hochrechner rechnet (der Player spielt dann dessen Strom statt
// eines Shaders): AnimeJaNai, seit 10.12.2026 auch Real-ESRGAN.
const istHochrechnerVerfahren = methode => methode === "animejanai" || methode === "realesrgan";
const hochrechnerName = (methode = auftrag?.videoUpscalingMethod) => (methode === "realesrgan" ? "Real-ESRGAN" : "AnimeJaNai");
// Sagt der Hochrechner ab, rechnet der Player selbst: bei AnimeJaNai (Anime)
// "auto" oder eine feste Zielhoehe. Alles Unbekannte ist "auto".
const upscalingWahl = wert => (Number(wert) === 2160 ? 2160 : Number(wert) === 1440 ? 1440 : "auto");
/*
 * "auto" richtet das Ziel nach dem Bildschirm, auf dem der Player liegt:
 * physische Pixel (Windows-Skalierung eingerechnet) und davon die Hoehe, die
 * ein 16:9-Bild dort tatsaechlich einnehmen kann. Ein Ultrawide 5120 x 1440
 * bleibt so bei 1440p, erst ab rund 2160 sichtbaren Zeilen lohnt 4K.
 */
function monitorZiel() {
  const faktor = window.devicePixelRatio || 1;
  const bildschirm = window.screen;
  if (!bildschirm) return 1440;
  const hoehe = Math.min(bildschirm.width * faktor * 9 / 16, bildschirm.height * faktor);
  return hoehe >= 2000 ? 2160 : 1440;
}
let upscalingMethode = "fsr1";
let upscalingAufloesung = "auto";
let upscalingZielHoehe = monitorZiel();
function upscalingZielFuellen() {
  upscalingZiel.textContent = "";
  for (const [wert, text] of [["auto", `Auto · Monitor (${upscalingZielHoehe === 2160 ? "4K" : "1440p"})`],
    [1440, "1440p"], [2160, monitorZiel() < 2160 ? "4K SSAA" : "4K (2160p)"]]) {
    const option = document.createElement("option");
    option.value = String(wert); option.textContent = text;
    upscalingZiel.appendChild(option);
  }
}
upscalingZielFuellen();
let upscalingEingeschaltet = false;
let upscalingStand = { zustand: "aus", grund: "deaktiviert" };
let upscalingSchaltet = false;
let upscalingWartetAuf = "";
const hochrechnerUhr = document.getElementById("hochrechnerUhr");
let warteBeginn = 0;
let warteTimer = null;
let wartetAufPuffer = false;
function wartezeitZeigen() {
  const laufzeit = zeit((performance.now() - warteBeginn) / 1000);
  hochrechnerUhr.textContent = `${upscalingWartetAuf} · seit ${laufzeit}`;
  if (upscalingHinweis) upscalingHinweis.textContent = hochrechnerUhr.textContent;
}
function hochrechnerWartezeit(text, weiter = false) {
  if (warteTimer !== null) clearInterval(warteTimer);
  warteTimer = null;
  if (!weiter || !upscalingWartetAuf) warteBeginn = performance.now();
  upscalingWartetAuf = text;
  wartetAufPuffer = weiter;
  hochrechnerUhr.hidden = !text;
  if (!text) return;
  warteTimer = setInterval(wartezeitZeigen, 1000);
  upscalingZeigen();
}
let upscalingRueckfallText = "";
let upscalingRueckfallGrund = "";
let upscalingWarnung = "";
function upscalingZeigen() {
  upscalingZiel.value = String(upscalingAufloesung);
  upscalingMethodeWahl.value = auftrag?.videoUpscalingMethodWahl || "auto";
  const name = UPSCALING_NAMEN[upscalingMethode];
  if (upscalingKnopf) {
    const an = auftrag?.videoUpscaling ?? upscalingEingeschaltet;
    upscalingKnopf.textContent = an ? "Upscaling an" : "Upscaling aus";
    upscalingKnopf.setAttribute("aria-pressed", String(an));
    upscalingKnopf.title = `${name} ${an ? "ausschalten" : "einschalten"}`;
  }
  if (!upscalingHinweis) return;
  if (document.pictureInPictureElement === bild && auftrag?.videoUpscaling && istHochrechnerVerfahren(auftrag.videoUpscalingMethod)) {
    upscalingHinweis.hidden = false;
    upscalingHinweis.textContent = "Mini-Player zeigt das Originalbild";
    upscalingHinweis.title = "Beim Zurückkehren zeigt der Player wieder die KI-Ausgabe. Ton und Wiedergabe laufen weiter.";
    return;
  }
  const aufloesung = wert => Number.isInteger(wert?.breite) && wert.breite > 0
    && Number.isInteger(wert?.hoehe) && wert.hoehe > 0 ? `${wert.breite} × ${wert.hoehe}` : "";
  const eingang = aufloesung(upscalingStand.eingang);
  const ausgang = aufloesung(upscalingStand.ausgang);
  const original = aufloesung({ breite: bild.videoWidth, hoehe: bild.videoHeight });
  const aktiv = upscalingStand.zustand === "aktiv";
  const bildText = aktiv && eingang && ausgang
    ? `${name} · ${eingang} → ${ausgang}`
    : `${original ? `${original} · ` : ""}${upscalingStand.zustand === "nicht-noetig" ? "Originalgröße" : "Originalbild"}`;
  if (upscalingWartetAuf) {
    upscalingHinweis.hidden = false;
    wartezeitZeigen();
    upscalingHinweis.title = "";
    return;
  }
  if (upscalingRueckfallText || upscalingStand.zustand === "nicht-verfuegbar") {
    const ausfall = upscalingRueckfallText || `${name} nicht verfügbar`;
    upscalingHinweis.hidden = false;
    upscalingHinweis.textContent = `${ausfall} · ${bildText}`;
    upscalingHinweis.title = upscalingRueckfallGrund || window.ElfixVideoUpscalingStatus?.text(upscalingStand) || "";
    return;
  }
  if (upscalingWarnung) {
    upscalingHinweis.hidden = false;
    upscalingHinweis.textContent = `${upscalingWarnung} · ${bildText}`;
    upscalingHinweis.title = upscalingWarnung;
    return;
  }
  upscalingHinweis.hidden = !upscalingEingeschaltet && !original;
  upscalingHinweis.textContent = bildText;
  upscalingHinweis.title = window.ElfixVideoUpscalingStatus?.text(upscalingStand) || "";
}
function upscalingMelden(stand, methode) {
  if (methode !== upscalingMethode) return;
  upscalingStand = stand;
  upscalingZeigen();
  bruecke.upscalingStatus?.(auftrag?.id, stand);
}
const fsrUpscaler = window.ElfixSpielerFsr?.erstellen({ video: bild,
  canvas: document.getElementById("fsrBild"), beiStatus: stand => upscalingMelden(stand, "fsr1") });
const anime4kUpscaler = window.ElfixSpielerAnime4k && window.ElfixSpielerFsr?.erstellen({ video: bild,
  canvas: document.getElementById("anime4kBild"), verfahren: "anime4k",
  beiStatus: stand => upscalingMelden(stand, "anime4k") });
const rtxUpscaler = window.ElfixSpielerRtx?.erstellen({ video: bild,
  canvas: document.getElementById("rtxBild"), bruecke, auftragId: () => auftrag?.id,
  beiStatus: stand => upscalingMelden(stand, "rtx") });
// Dunkle Linien auf den AnimeJaNai-Strom - hier auf der Karte, die das Video zeigt.
const linienFilter = window.ElfixSpielerFsr?.erstellen({ video: bild,
  canvas: document.getElementById("linienBild"), verfahren: "linien",
  beiStatus: stand => { if (stand.zustand === "nicht-verfuegbar") console.warn("Linien:", stand.grund); } });
let upscalingZielGesetzt = 0;
const videoUpscaler = {
  setzeAktiv(an, methode = upscalingMethode, aufloesung = upscalingAufloesung) {
    const next = upscalingVerfahren(methode);
    const wahl = upscalingWahl(aufloesung);
    // Automatisch folgt dem Monitor. Ausdruecklich 4K bleibt 4K, auch auf
    // 1440p: hochgerechnet und dann heruntergerechnet (Supersampling) wirkt
    // feiner (9.12.2026, Wunsch des Nutzers - am Vortag noch begrenzt).
    const ziel = wahl === "auto" ? (auftrag?.videoUpscalingZiel ?? monitorZiel()) : wahl;
    if (ziel !== upscalingZielHoehe) { upscalingZielHoehe = ziel; upscalingZielFuellen(); }
    if (upscalingEingeschaltet === an && upscalingMethode === next && upscalingAufloesung === wahl
      && upscalingZielGesetzt === ziel) { upscalingZeigen(); return; }
    upscalingMethode = next; upscalingEingeschaltet = an; upscalingAufloesung = wahl; upscalingZielGesetzt = ziel;
    upscalingStand = { zustand: an ? "bereit" : "aus", grund: an ? "warte-auf-videobild" : "deaktiviert" };
    upscalingZeigen();
    const upscaler = { fsr1: fsrUpscaler, anime4k: anime4kUpscaler, rtx: rtxUpscaler };
    for (const eintrag of Object.values(upscaler)) eintrag?.setzeAktiv(false);
    // AnimeJaNai rechnet kein Shader hier, sondern der Hochrechner (quelleStarten).
    if (an) upscaler[next]?.setzeAktiv(true, ziel);
    else upscalingMelden({ zustand: "aus", grund: "deaktiviert", verfahren: next }, next);
  },
  zerstoeren() { fsrUpscaler?.zerstoeren(); anime4kUpscaler?.zerstoeren(); rtxUpscaler?.zerstoeren(); linienFilter?.zerstoeren(); }
};
async function upscalingSpeichern(an, aufloesung, methode) {
  if (upscalingSchaltet || !auftrag || !bruecke.upscalingSetzen) { upscalingZeigen(); return; }
  const id = auftrag.id;
  upscalingSchaltet = true;
  upscalingKnopf.setAttribute("aria-disabled", "true");
  upscalingZiel.knopf.setAttribute("aria-disabled", "true");
  upscalingMethodeWahl.knopf.setAttribute("aria-disabled", "true");
  schichtenZeigen();
  try {
    const antwort = await bruecke.upscalingSetzen(id, an, aufloesung, methode);
    if (auftrag?.id !== id) return;
    if (antwort?.ok) upscalingAnwenden(antwort.an === true, antwort.verfahren, antwort.aufloesung, antwort.methodeWahl);
    else if (upscalingHinweis) {
      upscalingHinweis.hidden = false;
      upscalingHinweis.textContent = antwort?.grund === "rtx-lizenz"
        ? "Zuerst RTX-Lizenz in Einstellungen akzeptieren."
        : "Upscaling-Einstellung konnte nicht gespeichert werden.";
    }
  } catch {
    if (auftrag?.id === id && upscalingHinweis) {
      upscalingHinweis.hidden = false;
      upscalingHinweis.textContent = "Upscaling-Einstellung konnte nicht gespeichert werden.";
    }
  } finally {
    upscalingSchaltet = false;
    upscalingKnopf.setAttribute("aria-disabled", "false");
    upscalingZiel.knopf.setAttribute("aria-disabled", "false");
    upscalingMethodeWahl.knopf.setAttribute("aria-disabled", "false");
    upscalingZiel.value = String(upscalingAufloesung);
    upscalingMethodeWahl.value = auftrag?.videoUpscalingMethodWahl || "auto";
  }
}
upscalingKnopf?.addEventListener("click", () => upscalingSpeichern(!(auftrag?.videoUpscaling ?? upscalingEingeschaltet), upscalingAufloesung));
upscalingZiel.addEventListener("change", () => upscalingSpeichern(auftrag?.videoUpscaling ?? upscalingEingeschaltet, upscalingWahl(upscalingZiel.value)));
// Wer eine Methode waehlt, will sie sehen: die Wahl schaltet Upscaling ein.
upscalingMethodeWahl.addEventListener("change", () =>
  upscalingSpeichern(true, upscalingAufloesung, upscalingMethodeWahl.value));
upscalingZeigen();
// Vor dem nächsten Video darf Auto dem Monitor folgen. Laufende Videos behalten ihr Ziel.
function monitorGeaendert() {
  if (auftrag?.videoUpscalingZiel) { upscalingZielFuellen(); upscalingZeigen(); return; }
  videoUpscaler.setzeAktiv(upscalingEingeschaltet);
}
window.addEventListener("resize", monitorGeaendert);
window.screen?.addEventListener?.("change", monitorGeaendert);
for (const ereignis of ["loadedmetadata", "resize", "emptied"]) bild.addEventListener(ereignis, upscalingZeigen);
window.addEventListener("pagehide", () => videoUpscaler?.zerstoeren(), { once: true });
/** Die Bibliothek fuer HLS, falls eine gebraucht wird. */
let hls = null;
let dash = null;
let dashAbbruch = null;
let originalGestartet = false;

/*
 * AnimeJaNai im eigenen Player (8.12.2026). Der Hochrechner am selben Rechner
 * rechnet die Folge (AnimeJaNai V3.1, auf Wunsch mit dunklen Linien) und der
 * Player spielt dessen Strom statt der Quelle. Dessen Zeitstempel sind die der
 * Quelle - Fortschritt, Watchparty und Spulen rechnen wie immer. Geht es nicht
 * (keine passende Karte, Download laeuft noch, Hoster ohne VOE/Vidmoly), spielt
 * die Quelle mit Anime4K.
 */
let hochrechnerStrom = false;
// Mit welchem Verfahren der laufende Strom gerechnet wird ("animejanai" oder "realesrgan").
let hochrechnerStromMethode = "";
// Schon unterwegs zum Strom: Ereignis und Antwort von upscalingSetzen kommen
// beide an - ohne das fragte der Player den Hochrechner doppelt (gemessen
// 8.12.2026: zwei Sitzungen, 25 s bis zum Bild).
let hochrechnerSoll = false;
let hochrechnerStartet = null;
const hochrechnerFortschrittFeld = document.getElementById("hochrechnerFortschritt");
let fortschrittAnfrage = false;

function hochrechnerFortschrittZeigen(stand) {
  const dauer = Number(bild.duration);
  const von = Number(stand?.von);
  const bis = Number(stand?.bis);
  const hatBereich = Number.isFinite(von) && von >= 0 && Number.isFinite(bis) && bis > von;
  hochrechnerFortschrittFeld.hidden = !hatBereich;
  if (hatBereich) hochrechnerFortschrittFeld.textContent = von > 0
    ? `Hochgerechnet ${zeit(von)}–${zeit(bis)}` : `Hochgerechnet bis ${zeit(bis)}`;
  const anteil = (s) => `${hatBereich && Number.isFinite(dauer) && dauer > 0 ? Math.min(100, 100 * s / dauer) : 0}%`;
  regler.style.setProperty("--gerechnet-von", anteil(von));
  regler.style.setProperty("--gerechnet-bis", anteil(bis));
  const plan = stand?.plan;
  const groesse = wert => wert?.breite > 0 && wert?.hoehe > 0 ? `${wert.breite}×${wert.hoehe}` : "";
  let puffer = null;
  try {
    const ende = bild.buffered?.length ? bild.buffered.end(bild.buffered.length - 1) : null;
    if (Number.isFinite(ende)) puffer = Math.max(0, Math.round(ende - bild.currentTime));
  } catch { /* Ein noch ladender Stream hat keinen lesbaren Puffer. */ }
  const qualitaet = bild.getVideoPlaybackQuality?.();
  const fps = Number(stand?.verarbeitungFps);
  const quellFps = Number(plan?.quellFps);
  if (hatBereich && stand.fertig) {
    hochrechnerFortschrittFeld.textContent += " · fertig";
  } else if (hatBereich && !stand.warnung && stand.dauer > bis && fps > 0 && quellFps > 0) {
    const rest = Math.ceil((stand.dauer - bis) * quellFps / fps);
    hochrechnerFortschrittFeld.textContent += ` · noch ca. ${zeit(rest)}`;
  }
  const teile = [plan?.kette?.length ? `Modell: ${plan.kette.join(" → ")}` : "",
    plan?.gpu ? `GPU: ${plan.gpu}` : "",
    plan?.decoder ? `Dekodierung: ${plan.decoder}` : "",
    groesse(plan?.eingang) && groesse(plan?.ausgang) ? `${groesse(plan.eingang)} → ${groesse(plan.ausgang)}` : "",
    plan?.zwischen?.length > 1 ? `Zwischen: ${plan.zwischen.map(groesse).filter(Boolean).join(" → ")}` : "",
    quellFps > 0 ? `Quelle: ${quellFps} FPS` : "",
    fps > 0 ? `Verarbeitung: ${fps} FPS` : "",
    Number.isFinite(qualitaet?.droppedVideoFrames) ? `Verworfen: ${qualitaet.droppedVideoFrames}` : "",
    puffer !== null ? `Puffer: ${puffer} s` : ""].filter(Boolean);
  hochrechnerFortschrittFeld.title = plan && hatBereich ? teile.join("\n") : "";
  const warnung = String(stand?.warnung || (fps > 0 && quellFps > 0 && fps < quellFps * 1.25
    && puffer !== null && puffer < 8 && !bild.paused
    ? "Der Hochrechner ist zu langsam. Wähle selbst ein schnelleres Profil." : ""));
  if (warnung !== upscalingWarnung) { upscalingWarnung = warnung; upscalingZeigen(); }
}

async function hochrechnerFortschrittLesen() {
  if (!auftrag || (!hochrechnerSoll && !hochrechnerStrom) || !bruecke.hochrechnerFortschritt || fortschrittAnfrage) return;
  const generation = quellenGeneration;
  const nachzug = hochrechnerNachzug;
  fortschrittAnfrage = true;
  try {
    const stand = await bruecke.hochrechnerFortschritt(auftrag.id);
    if (generation === quellenGeneration && nachzug === hochrechnerNachzug && (hochrechnerSoll || hochrechnerStrom)) {
      hochrechnerFortschrittZeigen(stand);
      if (stand?.fertig && hochrechnerStrom && auftrag.videoUpscalingMethodWahl === "auto") vorratPruefen(true);
    }
  } catch { /* Der sichtbare Stand bleibt bis zur naechsten Antwort. */ }
  finally { fortschrittAnfrage = false; }
}
setInterval(hochrechnerFortschrittLesen, 2000);

function quelleOriginalStarten() {
  if (originalGestartet) return;
  originalGestartet = true;
  linienFilter?.setzeAktiv(false);
  if (auftrag.typ === "hls") hlsStarten(auftrag.adresse);
  else if (auftrag.typ === "dash") {
    if (!window.ElfixDash) { aufgeben("Für diese DASH-Quelle fehlt der Abspieler.", "dash-fehlt"); return; }
    const generation = quellenGeneration;
    const abbruch = dashAbbruch = new AbortController();
    const aktuell = () => generation === quellenGeneration && dashAbbruch === abbruch && !abbruch.signal.aborted;
    stufenStatus("Bildqualität wird automatisch gewählt");
    window.ElfixDash.attach(bild, auftrag.adresse, {
      autoplay: false,
      signal: abbruch.signal,
      onError: fehler => { if (aktuell()) aufgeben(fehler?.message || "Die DASH-Quelle konnte nicht geladen werden.", "dash-quelle"); }
    }).then(controller => {
      if (aktuell()) dash = controller;
      else controller.destroy();
    }).catch(fehler => {
      if (aktuell()) aufgeben(fehler?.message || "Die DASH-Quelle konnte nicht geladen werden.", "dash-quelle");
    });
  }
  else bild.src = auftrag.adresse;
}

function hochrechnerGewuenscht() {
  return auftrag?.videoUpscaling === true && !auftrag.hochrechnerAbgelehnt && istHochrechnerVerfahren(auftrag.videoUpscalingMethod)
    && Boolean(auftrag.adresse) && !auftrag.laden && !auftrag.auswahl && Boolean(bruecke.hochrechnerQuelle);
}

async function quelleStarten() {
  hochrechnerStartet = null;
  quelleOriginalStarten();
  // Zweiter Teil eines Uebergangs: die Sitzung steht schon, direkt auf den Strom.
  if (startUebergang.fertig?.ok) { hochrechnerStromStarten(startUebergang.fertig); return; }
  if (!hochrechnerGewuenscht()) { quelleOriginalStarten(); return; }
  hochrechnerStrom = false;
  hochrechnerSoll = true;
  hochrechnerWartezeit(`${hochrechnerName()} wird vorbereitet`);
  // Das Original ist bereits geöffnet. Vorbereitung und KI-Puffer verändern
  // dessen Decoder und die Bereitschaft der Watchparty nicht.
  const generation = quellenGeneration;
  const id = auftrag.id;
  const anfrage = hochrechnerStartet = {};
  const aktuell = () => hochrechnerStartet === anfrage && generation === quellenGeneration && auftrag?.id === id;
  // Vorgerechnet (die vorige Folge hat sie angestossen): gleich der Strom,
  // ohne Warten - beim Folgenwechsel in der Runde die Regel.
  const vorrat = bruecke.hochrechnerVorrat ? await bruecke.hochrechnerVorrat(id).catch(() => null) : null;
  if (!aktuell()) return;
  if (vorrat?.bereit) hochrechnerHinweis("Start: vorgerechnete Folge");
  const methodeAnfrage = auftrag.videoUpscalingMethod;
  upscalingMelden({ zustand: "bereit", grund: "hochrechner-startet", verfahren: methodeAnfrage }, methodeAnfrage);
  const antwort = await hochrechnerFragen(Number(auftrag.startzeit) || 0);
  if (!aktuell()) return;
  hochrechnerStartet = null;
  // Waehrend des Wartens auf das andere Hochrechner-Verfahren umgestellt:
  // dessen Strom bestellen (die neue Anfrage beendet die alte Sitzung).
  if (antwort?.ok && istHochrechnerVerfahren(auftrag.videoUpscalingMethod) && auftrag.videoUpscalingMethod !== methodeAnfrage) {
    quelleStarten();
    return;
  }
  if (antwort?.ok) { hochrechnerStromStarten(antwort); return; }
  // "alt": eine neuere Anfrage fuer diese Folge laeuft schon (oder die Folge
  // ist eine andere). Dann nicht auf das Original zurueckfallen - am
  // 10.12.2026 lief es so neben dem Hochrechner an derselben VOE-Quelle, und
  // nach 12 s kam "Die Zeitachse der Playlist konnte nicht gelesen werden".
  if (antwort?.grund === "alt" && hochrechnerGewuenscht()) {
    hochrechnerHinweis("Start: neuere Anfrage laeuft, kein Rueckfall");
    return;
  }
  hochrechnerProblem(antwort?.grund);
}

/** Eine Sitzung beim Hochrechner, ab {@code ab} Sekunden. */
async function hochrechnerFragen(ab) {
  const hoehe = upscalingZielHoehe;
  // Nur eine ausdrückliche Qualitätswahl ändert die KI-Quelle. ABR bleibt lokal.
  const stufe = hls && Number(stufenWahl.value) >= 0 ? hls.levels?.[Number(stufenWahl.value)] : null;
  const variante = stufe?.width > 0 && stufe?.height > 0 ? { breite: stufe.width, hoehe: stufe.height } : undefined;
  try {
    return await bruecke.hochrechnerQuelle(auftrag.id, { breite: Math.round(hoehe * 16 / 9), hoehe, ab, ...(variante ? { variante } : {}) });
  } catch (_) {
    return null;
  }
}

function hochrechnerStromStarten(antwort) {
  hochrechnerAntwort = antwort;
  // Originalton und Quelluhr laufen über die ganze Folge im selben Decoder.
  quelleOriginalStarten();
  hochrechnerSoll = true;
  hochrechnerStromMethode = auftrag.videoUpscalingMethod;
  hochrechnerWartezeit(`${hochrechnerName()} · Video wird gepuffert`, true);
  const generation = quellenGeneration;
  const start = Math.max(0, Number(auftrag.startzeit) || 0);
  ueberVorbereiten(antwort.adresse, start, antwort.linien === true, antwort.typ || "hls").then(bereit => {
    if (generation !== quellenGeneration || !hochrechnerSoll || hochrechnerAntwort !== antwort) return;
    if (bereit) ueberAbgleichen();
    else { ueberAbbauen(); hochrechnerProblem("KI-Video wurde nicht rechtzeitig bereit"); }
  });
  void hochrechnerFortschrittLesen();
}

bild.addEventListener("canplay", () => {
  if (!hochrechnerStrom || !wartetAufPuffer) return;
  hochrechnerWartezeit("");
  upscalingZeigen();
});

/*
 * Der Originaldecoder bleibt während der ganzen Folge für Audio, Uhr,
 * Puffer und Watchparty zuständig. Die KI-Ausgabe liegt stumm darüber.
 * Umschalten ändert nur die Darstellung und lädt das Original niemals neu.
 */
let hochrechnerAntwort = null;
let ueber = null;
let startUebergang = { fertig: null, aktiv: false };
let vorratAngestossen = false;
let hochrechnerNachzug = null;

function vorratPruefen(fertig = false) {
  const gewollt = hochrechnerSoll || hochrechnerStrom || (inRunde && hochrechnerGewuenscht());
  if (vorratAngestossen || !gewollt || !naechste || !bruecke.hochrechnerVorrechnen) return;
  if (!fertig && hochrechnerStrom && auftrag.videoUpscalingMethodWahl === "auto") return;
  const dauer = Number(bild.duration);
  if (!Number.isFinite(dauer) || dauer <= 0) return;
  if (!fertig && dauer - (Number(bild.currentTime) || 0) > 120) return;
  vorratAngestossen = true;
  const hoehe = upscalingZielHoehe;
  bruecke.hochrechnerVorrechnen(auftrag.id, { breite: Math.round(hoehe * 16 / 9), hoehe }).catch(() => {});
}

function hochrechnerHinweis(text) {
  try { bruecke.hinweis?.(text); } catch (_) { /* nur Protokoll */ }
}

/** An/Aus behält Decoder, MediaSource und bereits gepufferte KI-Segmente. */
function ueberVerbergen() {
  const u = ueber;
  if (!u) return;
  u.sichtbar = false;
  u.huelle.style.visibility = "hidden";
  u.filter?.setzeAktiv(false);
  u.video.pause();
  u.hls?.stopLoad();
  hochrechnerStrom = false;
}

/** Nur eine neue Folge oder ein ausdrücklich geändertes Modell räumt auf. */
function ueberAbbauen() {
  const u = ueber;
  if (!u) return;
  ueber = null;
  clearInterval(u.uhr);
  u.vorbereitungAbbrechen?.();
  try { u.filter?.zerstoeren(); } catch (_) { /* schon weg */ }
  try { u.hls?.destroy(); } catch (_) { /* schon weg */ }
  u.video.pause();
  u.video.removeAttribute("src");
  u.video.load();
  u.huelle.remove();
  hochrechnerStrom = false;
}

/** Die KI folgt nur der Quelluhr. Sie sendet keine Watchparty-Steuerung. */
function ueberAbgleichen() {
  const u = ueber;
  if (!u || u.generation !== quellenGeneration || !hochrechnerSoll) return;
  const t = Number(bild.currentTime) || 0;
  const v = u.video;
  // Eine geänderte Position darf niemals eine alte KI-Szene über dem neuen Ton zeigen.
  const abstand = t - (Number(v.currentTime) || 0);
  const stueck = Array.from({ length: v.buffered.length }, (_, i) => i)
    .find(i => v.buffered.start(i) <= t && v.buffered.end(i) >= t);
  const zielGepuffert = stueck !== undefined;
  // Während ein Segment noch gerechnet wird nicht bei jedem Tick den Seek
  // verschieben. Ein bereits gepuffertes Bild darf sich sofort synchronisieren.
  const neuesLadeziel = u.ladeZiel == null || Math.abs(t - u.ladeZiel) >= (Number(hochrechnerAntwort?.stueck) || 4);
  /*
   * Ein Sprung im 4K-Strom dauert, und der Film laeuft dabei weiter. Wer auf
   * "jetzt" springt, kommt zu spaet an und springt gleich wieder: ab 0,1 s
   * Sprungdauer erschien das KI-Bild gar nicht mehr (17. und 22.12.2026, je
   * 8-10 Minuten Original). Deshalb um die zuletzt gemessene Dauer voraus
   * springen und dort stehen, bis der Film ankommt.
   */
  const uhr = performance.now();
  if (u.sprungSeit != null && !v.seeking) {
    // Musste erst gerechnet werden, sagt die Dauer nichts ueber den Sprung.
    if (u.sprungGepuffert) u.vorlauf = Math.min(4, (uhr - u.sprungSeit) / 1000 + 0.1);
    u.sprungSeit = null;
  }
  const vorlauf = bild.paused || bild.seeking ? 0 : (u.vorlauf || 0) * (bild.playbackRate || 1);
  const wartetAufFilm = vorlauf > 0 && u.voraus === true && abstand < 0 && -abstand <= vorlauf + 0.12;
  if (Number.isFinite(v.duration) && Math.abs(abstand) > 0.12 && !v.seeking && !wartetAufFilm
    && (zielGepuffert || neuesLadeziel)) {
    u.ladeZiel = t;
    u.voraus = zielGepuffert && vorlauf > 0;
    u.sprungGepuffert = zielGepuffert;
    u.sprungSeit = uhr;
    try { v.currentTime = u.voraus ? Math.max(t, Math.min(t + vorlauf, v.buffered.end(stueck) - 0.1)) : t; } catch (_) { /* Metadaten noch unterwegs */ }
  }
  const bereit = standBereit && !bild.seeking && !v.seeking && v.readyState >= 2
    && Math.abs(t - (Number(v.currentTime) || 0)) <= 0.12 && !u.fehler;
  if (!bereit) {
    u.sichtbar = false;
    u.huelle.style.visibility = "hidden";
    v.pause();
    if (standBereit && !u.fehler) hochrechnerWartezeit(`${hochrechnerName()} puffert · Original läuft weiter`, true);
    return;
  }
  const rate = bild.playbackRate || 1;
  // Kleine Decoderabweichungen langsam ausgleichen, ohne den Originalton zu berühren.
  const korrigiert = bild.paused || Math.abs(abstand) < 0.025 ? rate
    : Math.max(0.1, Math.min(16, rate * (abstand > 0 ? 1.04 : 0.96)));
  if (v.playbackRate !== korrigiert) v.playbackRate = korrigiert;
  v.muted = true;
  if (bild.paused || bild.ended) v.pause();
  else if (v.paused) v.play().catch(() => {});
  if (!u.sichtbar) {
    u.sichtbar = true;
    u.huelle.style.visibility = "visible";
    u.filter?.setzeAktiv(true);
    hochrechnerStrom = true;
    hochrechnerWartezeit("");
    upscalingMelden({ zustand: "aktiv", verfahren: hochrechnerStromMethode,
      eingang: hochrechnerAntwort?.quelle, ausgang: hochrechnerAntwort?.ziel }, hochrechnerStromMethode);
  }
}

/** Dieselbe Quelle kann als HLS oder als native Datei vorgeladen werden. */
function ueberVorbereiten(adresse, ab, linien, typ = "hls") {
  ueberAbbauen();
  if (typ === "hls" && (typeof Hls === "undefined" || !Hls.isSupported())) return Promise.resolve(false);
  const huelle = document.createElement("div");
  huelle.id = "ueberbild";
  huelle.setAttribute("aria-hidden", "true");
  huelle.style.visibility = "hidden";
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  video.muted = true;
  video.preload = "auto";
  const leinwand = document.createElement("canvas");
  leinwand.hidden = true;
  huelle.append(video, leinwand);
  // Das Original bleibt fuer Ton und Uhr sichtbar im DOM. Sein <video> steht
  // nach den Canvas-Ebenen; die KI-Huelle muss deshalb *danach* stehen, sonst
  // zeichnet Chromium das Original ueber jedes fertig gerechnete KI-Bild.
  bild.after(huelle);
  const filter = linien && window.ElfixSpielerFsr
    ? window.ElfixSpielerFsr.erstellen({ video, canvas: leinwand, verfahren: "linien" }) : null;
  const instanz = typ === "hls" ? new Hls({ autoStartLoad: false, startPosition: ab, testBandwidth: false,
    maxBufferLength: 180, maxBufferSize: 400 * 1000 * 1000, backBufferLength: 180,
    fragLoadPolicy: { default: { maxTimeToFirstByteMs: 30000, maxLoadTimeMs: 120000,
      timeoutRetry: { maxNumRetry: 4, retryDelayMs: 0, maxRetryDelayMs: 0 },
      errorRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 } } } }) : null;
  const u = { huelle, video, filter, hls: instanz, generation: quellenGeneration, sichtbar: false,
    methode: auftrag.videoUpscalingMethod, ziel: upscalingWahl(auftrag.videoUpscalingResolution), uhr: 0, adresse, typ };
  ueber = u;
  u.uhr = setInterval(ueberAbgleichen, 80);
  return new Promise(fertig => {
    let erledigt = false;
    const ende = ok => {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(frist);
      u.vorbereitungAbbrechen = null;
      fertig(ok && ueber === u);
    };
    const frist = setTimeout(() => ende(false), 45000);
    u.vorbereitungAbbrechen = () => ende(false);
    video.addEventListener("loadedmetadata", () => {
      try { video.currentTime = Math.max(0, Number(bild.currentTime) || ab); } catch (_) { /* später */ }
    });
    video.addEventListener("canplay", () => { ende(true); ueberAbgleichen(); });
    video.addEventListener("seeked", ueberAbgleichen);
    const fehler = grund => {
      if (ueber !== u) return;
      u.fehler = true;
      ueberVerbergen();
      hochrechnerProblem(grund);
      ende(false);
    };
    video.addEventListener("error", () => fehler(video.error?.message || "KI-Video kann nicht dekodiert werden"));
    if (instanz) {
      instanz.on(Hls.Events.MANIFEST_PARSED, () => { if (ueber === u) instanz.startLoad(ab); });
      instanz.on(Hls.Events.ERROR, (_e, daten) => { if (daten?.fatal) fehler(daten.details || daten.type); });
      instanz.attachMedia(video);
      instanz.loadSource(adresse);
    } else video.src = adresse;
  });
}

for (const ereignis of ["play", "pause", "seeked", "ratechange", "timeupdate"]) {
  bild.addEventListener(ereignis, ueberAbgleichen);
}
bild.addEventListener("seeking", () => {
  if (!ueber || !hochrechnerSoll) return;
  ueber.huelle.style.visibility = "hidden";
  ueber.sichtbar = false;
  ueber.video.pause();
});

/** Ein neuer KI-Auftrag verändert den laufenden Originaldecoder nicht. */
async function hochrechnerNachziehen() {
  const generation = quellenGeneration;
  const id = auftrag.id;
  const anfrage = hochrechnerNachzug = {};
  const alt = () => hochrechnerNachzug !== anfrage || generation !== quellenGeneration || auftrag?.id !== id || !hochrechnerSoll;
  const jetzt = standBereit ? Number(bild.currentTime) || 0 : Number(auftrag.startzeit) || 0;
  const antwort = await hochrechnerFragen(jetzt);
  if (alt()) return;
  hochrechnerNachzug = null;
  if (!antwort?.ok) {
    if (antwort?.grund !== "alt") hochrechnerProblem(antwort?.grund);
    return;
  }
  hochrechnerAntwort = antwort;
  hochrechnerStromMethode = auftrag.videoUpscalingMethod;
  const bereit = await ueberVorbereiten(antwort.adresse, jetzt, antwort.linien === true, antwort.typ || "hls");
  if (generation !== quellenGeneration || !hochrechnerSoll || hochrechnerAntwort !== antwort) return;
  if (!bereit) {
    ueberAbbauen();
    hochrechnerProblem("KI-Video wurde nicht rechtzeitig bereit");
  } else ueberAbgleichen();
}

function hochrechnerProblem(grund) {
  hochrechnerSoll = false;
  hochrechnerWartezeit("");
  const name = hochrechnerName();
  upscalingRueckfallText = grund || `${name} nicht verfügbar`;
  upscalingRueckfallGrund = [grund, "Das Original läuft weiter. Wähle eine schnellere Methode oder schalte Upscaling aus."].filter(Boolean).join(" ");
  hochrechnerFortschrittZeigen(null);
  auftrag.hochrechnerAbgelehnt = true;
  upscalingZeigen();
}

function upscalingAnwenden(an, methode, aufloesung, methodeWahl) {
  if (!auftrag) return;
  const vorher = auftrag.videoUpscalingMethod;
  const zielWahl = upscalingWahl(aufloesung);
  const zielGeaendert = zielWahl !== auftrag.videoUpscalingResolution;
  const neuAktiviert = an === true && auftrag.videoUpscaling !== true;
  const wahlGeaendert = methodeWahl && methodeWahl !== auftrag.videoUpscalingMethodWahl;
  if (methodeWahl) auftrag.videoUpscalingMethodWahl = methodeWahl;
  if (neuAktiviert || !an || wahlGeaendert || zielGeaendert || upscalingSchaltet) {
    delete auftrag.hochrechnerAbgelehnt;
    upscalingRueckfallText = "";
    upscalingRueckfallGrund = "";
  }
  auftrag.videoUpscaling = an === true;
  auftrag.videoUpscalingMethod = upscalingVerfahren(methode);
  auftrag.videoUpscalingResolution = zielWahl;
  if (zielGeaendert) auftrag.videoUpscalingZiel = zielWahl === "auto" ? monitorZiel() : zielWahl;
  const willStrom = an === true && istHochrechnerVerfahren(auftrag.videoUpscalingMethod) && !auftrag.hochrechnerAbgelehnt;
  videoUpscaler?.setzeAktiv(an === true, methode, aufloesung);
  if (!willStrom) {
    hochrechnerSoll = false;
    hochrechnerStartet = null;
    hochrechnerNachzug = null;
    hochrechnerWartezeit("");
    ueberVerbergen();
    hochrechnerFortschrittZeigen(null);
    // Vor der ersten Quelle existiert noch kein Decoder, der erhalten werden kann.
    if (auftrag.adresse && !auftrag.laden && !auftrag.auswahl && !bild.currentSrc && !bild.getAttribute("src") && !hls && !dash) quelleOriginalStarten();
    return;
  }
  if (auftrag.laden || auftrag.auswahl || !auftrag.adresse) return;
  const gleicheAusgabe = ueber && !ueber.fehler && ueber.methode === auftrag.videoUpscalingMethod
    && ueber.ziel === zielWahl && !zielGeaendert;
  hochrechnerSoll = true;
  if (gleicheAusgabe) {
    ueber.hls?.startLoad(Number(bild.currentTime) || 0);
    ueberAbgleichen();
    return;
  }
  if (hochrechnerStartet && vorher === auftrag.videoUpscalingMethod && !zielGeaendert) return;
  if (hochrechnerNachzug && vorher === auftrag.videoUpscalingMethod && !zielGeaendert) return;
  hochrechnerStartet = null;
  ueberAbbauen();
  hochrechnerWartezeit(`${hochrechnerName()} wird vorbereitet`);
  hochrechnerNachziehen();
}

/**
 * Die erste HLS-Probe legt den Ursprung der Medienzeit fest.
 *
 * Beginnt hls.js direkt an einer gespeicherten Stelle, behandelt es den dort
 * zuerst gelesenen TS-Zeitstempel als Ursprung. Derselbe Film bekommt dann je
 * nach Einstieg eine andere Zeitachse. Darum wird Fragment null zuerst
 * gelesen; bis dessen INIT_PTS_FOUND darf kein Sprung hls.js zu einem spaeteren
 * Fragment schicken.
 */
let hlsAnker = null;
const HLS_ANKER_FRIST_MS = 12000;
/** Wirklich gelaufene Sekunden. Siehe oben: nicht dasselbe wie die Stelle. */
let gelaufen = 0;
/*
 * Erst melden, wenn die Startstelle steht (9.12.2026). Vorher steht das Video
 * bei 0, kennt aber schon seine Laenge - und eine Meldung "0 s von 1430 s"
 * nahm der Hauptprozess fuer dieselbe Folge an (Protokoll: 28 Mal "time=0s").
 * Wer den Player in diesem Augenblick schloss, fand Weiterschauen bei 0.
 */
let standBereit = false;
/** Die Stelle der vorigen Meldung - Grundlage der Zaehlung. */
let vorigeStelle = 0;
/** Ein einziger Rettungsversuch je Sorte Fehler, danach ist es einer. */
let gerettet = { netz: false, medium: false };
/** Die naechste Folge, sobald der Hauptprozess sie kennt. */
let naechste = null;
let skipSegmente = [];
let skipAnfrage = "";
let skipAn = false;
let skipGeneration = 0;
const skipRegeln = window.ElfixSkipsegmente;
let reglerMausX = null;

function reglerHinweisZeigen() {
  if (!vorschauKasten.hidden) { vorschauHinweisZeigen(); return; }
  const rechte = lokalesSpulenErlaubt() ? "" : " · Spulen steuert der Host";
  const rahmen = regler.getBoundingClientRect();
  const dauer = Number(bild.duration);
  if (reglerMausX === null || rahmen.width <= 0 || !Number.isFinite(dauer) || dauer <= 0) {
    regler.title = `Zeitleiste${rechte}`;
    return;
  }
  // Die Farbschichten fuellen die ganze Spur, daher dieselbe Breite verwenden.
  const stelle = Math.max(0, Math.min(1, (reglerMausX - rahmen.left) / rahmen.width)) * dauer;
  const segment = aktuellesSkipsegment(stelle);
  const name = segment ? skipRegeln.beschriftung(segment.type).replace(/ überspringen$/, "") : "";
  regler.title = name
    ? `${name} · ${zeit(segment.start)}–${zeit(segment.end)}${rechte}`
    : `${zeit(stelle)}${rechte}`;
}

// Eigene Hintergrundschichten lassen den nativen Regler samt Fokus und Knauf bestehen.
// Nur bei neuen Daten neu zeichnen, nicht bei jedem Wiedergabe-Tick.
function skipLeisteZeichnen() {
  const farben = { intro: "#2dd4bf", recap: "#fb923c", outro: "#a78bfa", preview: "#f472b6" };
  const dauer = Number(bild.duration);
  const schichten = [];
  if (skipAn && Number.isFinite(dauer) && dauer > 0) {
    for (const segment of skipSegmente) {
      if (!segment || segment.absent || !Object.hasOwn(farben, segment.type)
        || !Number.isFinite(segment.start) || !Number.isFinite(segment.end)
        || segment.start < 0 || segment.end <= segment.start || segment.end > dauer) continue;
      const start = `${segment.start / dauer * 100}%`;
      const end = `${segment.end / dauer * 100}%`;
      schichten.push(`linear-gradient(to right, transparent 0 ${start}, ${farben[segment.type]} ${start} ${end}, transparent ${end} 100%)`);
    }
  }
  if (schichten.length) regler.style.setProperty("--skip-abschnitte", schichten.join(", "));
  else regler.style.removeProperty("--skip-abschnitte");
  reglerHinweisZeigen();
}

function skipNachladen() {
  const dauer = Number(bild.duration);
  if (!skipAn || !skipRegeln || !bruecke.skipSegmente || !auftrag?.id
    || !Number.isFinite(dauer) || dauer <= 0 || auftrag.laden || auftrag.auswahl) return;
  const key = `${auftrag.id}:${Math.round(dauer)}`;
  if (key === skipAnfrage) return;
  skipAnfrage = key;
  const generation = ++skipGeneration;
  const id = auftrag.id;
  skipSegmente = [];
  skipLeisteZeichnen();
  weiterKnopfZeigen();
  Promise.resolve(bruecke.skipSegmente(id, dauer)).then((segmente) => {
    if (generation !== skipGeneration || !skipAn || auftrag?.id !== id) return;
    skipSegmente = Array.isArray(segmente) ? segmente : [];
    skipLeisteZeichnen();
    markeZeigen(bild.currentTime);
    weiterKnopfZeigen();
  }).catch(() => {});
}

function aktuellesSkipsegment(stelle = bild.currentTime) {
  return skipAn ? skipRegeln?.aktiv(skipSegmente, stelle, bild.duration) || null : null;
}
/** Laeuft zu dieser Folge eine Watchparty? Dann geht der Takt hinaus. */
let inRunde = false;
let rundenKontext = "";
/** Bin ich in dieser Runde der Host? Nur er stellt das Tempo fuer alle. */
let binHost = false;
/** Das laufende Tempo - in einer Runde das der Runde. */
let tempo = 1;
/** Puffert das Video gerade? Eine Messung waehrend des Puffern taugt nichts. */
let puffert = false;
/**
 * Bis wann eine Aenderung als "kam von der Runde" gilt.
 *
 * Ohne diese Frist antwortete jede Pause der Runde mit einer eigenen Pause an
 * die Runde - und die naechste Antwort auf die Antwort. Die Frist ist knapp
 * gehalten: sie soll das Echo abfangen und nicht eine echte Tat verschlucken,
 * die eine Sekunde spaeter kommt.
 */
let ausRundeBis = 0;
/** Die gelesene Staffel- und Folgenliste. */
let folgenStand = null;
let folgenFassung = 0;
let folgenLeseFassung = 0;
let queueAktiv = false;
/**
 * Uebernimmt die Warteschlange des Raums das Ende dieser Folge?
 *
 * Nur, wenn es keine naechste Folge mehr gibt. Die Warteschlange ist das,
 * was *nach* einem Titel kommt - nicht nach jeder Folge. Solange die Serie
 * weitergeht, geht sie weiter; erst nach der letzten Folge der letzten
 * Staffel ist der naechste Vorschlag dran. Gemessen am 15.9.2026: Black
 * Clover sollte von Folge 7 auf 8, stattdessen startete Game of Thrones aus
 * der Warteschlange.
 */
function queueUebernimmt() {
  return queueAktiv && !naechste;
}
/** Welche Staffel im Panel gerade aufgeschlagen ist. */
let offeneStaffel = 0;
/** Solange ein Wechsel laeuft, darf kein zweiter angestossen werden. */
let wechselLaeuft = false;
let wechselAnfrage = null;
let raumWeiterAnfrage = null;
/** Ob die gespeicherte Stelle fuer diesen Auftrag schon angesprungen wurde. */
let startGesetzt = false;
/**
 * Jede neue Quelle macht die asynchronen Schritte der vorherigen ungültig.
 *
 * `loadedmetadata` kann noch auf das Ende eines HLS-Ankers oder eines
 * gespeicherten Sprungs warten, wenn schon der naechste Hoster gewaehlt wird.
 * Der alte Horcher darf danach keinesfalls die neue Quelle starten.
 */
let quellenGeneration = 0;
/**
 * Die Folge liegt bereit, gewaehlt ist sie nicht.
 *
 * Beim Aufmachen einer neuen Serie laedt ELFIX die erste Folge schon einmal
 * vor, waehrend die Liste offen dasteht. Sie darf dabei nicht von selbst
 * losgehen: gewaehlt wurde noch nichts, und ein Film, der ungefragt anfaengt,
 * waere genau das, was der eigene Player abschaffen sollte.
 */
let vorgeladen = false;

let zuletztGemeldet = 0;
let ruheUhr = 0;
let weiterUhr = 0;
let weiterRest = 0;
let weiterVerworfen = false;
/** Die neue Folge ist geladen, startet aber erst gemeinsam mit der Runde. */
let rundeWarten = false;
/** Der Auftrag kam aus einem gemeinsamen Folgenwechsel und darf nie autostarten. */
let rundeQuellenWarten = false;
/** Eine syncprepare-Nachricht kann vor loadedmetadata eintreffen. */
let rundenVorbereitung = null;
let watchpartyVorbereitung = null;
let resetPauseEreignisAusstehend = false;
let resetWartetAufAuftrag = false;

/* ------------------------------------------------------------- Kleinigkeiten */

function zeit(sekunden) {
  const wert = Number(sekunden);
  if (!Number.isFinite(wert) || wert < 0) return "0:00";
  const ganz = Math.floor(wert);
  const s = ganz % 60;
  const m = Math.floor(ganz / 60) % 60;
  const h = Math.floor(ganz / 3600);
  const zwei = (zahl) => String(zahl).padStart(2, "0");
  return h > 0 ? `${h}:${zwei(m)}:${zwei(s)}` : `${m}:${zwei(s)}`;
}

function pufferZeigen(an) {
  puffer.hidden = !an || !fehlerKasten.hidden || watchpartyVorbereitung?.phase === "failed" || Boolean(ueber?.sichtbar);
  spielenZeichnen();
}

function rundeWartenZeigen() {
  const hinweis = document.getElementById("warteAufAlle");
  const quelleFehlt = Boolean(auftrag?.laden && !auftrag.adresse);
  hinweis.hidden = !fehlerKasten.hidden || !vorbereitungKasten.hidden
    || (!rundeWarten && !quelleFehlt);
  hinweis.textContent = quelleFehlt ? "Quelle wird gesucht …"
    : watchpartyVorbereitung?.phase === "ready" ? "Der gemeinsame Start wird abgestimmt …"
      : "Warten auf alle …";
}

/**
 * Die beiden Abspielknoepfe zeigen dasselbe: der in der Leiste und der in der
 * Mitte.
 *
 * Der in der Mitte tritt zurueck, sobald etwas Wichtigeres dort steht - der
 * Puffer oder ein Fehlerkasten. Beide liegen an derselben Stelle, und zwei
 * Dinge uebereinander beantworten die Frage "warum sehe ich nichts?" schlechter
 * als eines.
 */
function spielenZeichnen() {
  rundeWartenZeigen();
  if (navigator.mediaSession) navigator.mediaSession.playbackState = bild.paused ? "paused" : "playing";
  const pausiert = bild.paused && !startAusstehend;
  const zustand = pausiert ? "play" : "pause";
  const beschreibung = auftrag?.laden && !auftrag.adresse ? "Quelle wird gesucht …"
    : rundeWarten ? "Warten auf alle …"
    : startAusstehend ? "Gemeinsamen Start abbrechen (Leertaste)"
    : pausiert ? "Abspielen (Leertaste)" : "Pause (Leertaste)";
  for (const knopf of [knopfSpielen, knopfMitte]) {
    if (knopf.getAttribute("data-play-state") !== zustand) {
      knopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        + (pausiert ? '<path d="M8 5v14l11-7z"/>'
          : '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>')
        + '</svg>';
      knopf.setAttribute("data-play-state", zustand);
    }
    // Der grosse Knopf in der Mitte bekommt keinen nativen Tooltip: der blieb
    // als Kaestchen mitten im Bild stehen, wenn die Maus still auf dem Knopf
    // lag und der Knopf ausgeblendet wurde (8.12.2026). Vorgelesen wird er
    // weiterhin ueber aria-label.
    if (knopf === knopfMitte) knopf.removeAttribute("title");
    else knopf.title = beschreibung;
    knopf.setAttribute("aria-label", beschreibung);
    knopf.setAttribute("aria-busy", String(startAusstehend));
  }
  knopfMitte.hidden = !puffer.hidden || !fehlerKasten.hidden || !vorbereitungKasten.hidden || rundeWarten;
}

/**
 * Der Ausweg.
 *
 * Er meldet dem Hauptprozess, was schiefging, und zeigt, was man tun kann. Der
 * Knopf darunter fuehrt nicht zurueck auf die Anbieterseite - die soll niemand
 * mehr sehen -, sondern zur Folgenliste und zur Hosterwahl: fast immer ist ein
 * anderer Hoster die Antwort.
 */
function aufgeben(text, grund) {
  if (upscalingWartetAuf) { hochrechnerWartezeit(""); upscalingZeigen(); }
  fehlerText.textContent = String(text || "Die Quelle antwortet nicht.");
  fehlerKasten.hidden = false;
  vorbereitungZeigen(watchpartyVorbereitung);
  pufferZeigen(false);
  schichtenZeigen();
  bruecke.fehler(`${grund}: ${text}`, auftrag?.id);
}

const vorbereitungStatus = {
  "source-search": "sucht eine Quelle",
  "confirmation-required": "benötigt eine Bestätigung",
  "video-loading": "lädt das Video",
  ready: "bereit",
  error: "gescheitert",
  left: "hat die Runde verlassen"
};

const vorbereitungFehler = {
  "recovery-failed": "Die Wiederverbindung ist fehlgeschlagen. Du kannst später erneut beitreten.",
  "episode-change": "Der gemeinsame Folgenwechsel konnte nicht vorbereitet werden. Bitte starte ihn erneut.",
  "sync-timeout": "Die Teilnehmer wurden nicht rechtzeitig bereit. Prüfe Verbindung und Quelle und versuche es erneut."
};
let vorbereitungVerstecktFuer = "";

function vorbereitungZeigen(wert) {
  watchpartyVorbereitung = wert && typeof wert === "object" ? wert : null;
  const status = watchpartyVorbereitung;
  const key = status ? `${String(status.syncId ?? "")}:${String(status.phase ?? "")}` : "";
  if (!status) vorbereitungVerstecktFuer = "";
  const localMember = status?.myId == null ? null
    : (Array.isArray(status.members) ? status.members.find(person => String(person?.id ?? "") === String(status.myId)) : null);
  const eigenerFehler = status?.phase === "ready" && localMember?.state === "error";
  const darstellbar = status && (status.phase !== "ready" || eigenerFehler);
  const phaseAktiv = ["preparing", "leaving", "rejoining"].includes(status?.phase);
  const terminalPhase = status && !phaseAktiv && status.phase !== "failed" && status.phase !== "ready";
  const schliessbar = status && (status.phase === "failed" || status.phase === "cancelled"
    || terminalPhase || eigenerFehler);
  vorbereitungKasten.hidden = !darstellbar || !fehlerKasten.hidden || key === vorbereitungVerstecktFuer;
  vorbereitungListe.replaceChildren();
  vorbereitungAbbrechen.hidden = !(status?.recovery === true && phaseAktiv);
  vorbereitungSchliessen.hidden = !schliessbar;
  vorbereitungAbbrechen.dataset.syncId = status?.syncId == null ? "" : String(status.syncId);
  if (!status) {
    rundeWartenZeigen();
    pufferZeigen(Boolean(rundeWarten || (auftrag?.laden && !auftrag.adresse)));
    return;
  }

  const recovery = status.recovery === true;
  if (status.phase === "failed") {
    vorbereitungTitel.textContent = "Watchparty konnte nicht vorbereitet werden";
    vorbereitungText.textContent = vorbereitungFehler[String(status.reason || "")]
      || "Die Watchparty-Vorbereitung ist fehlgeschlagen. Bitte versuche es erneut.";
  } else if (status.phase === "completed") {
    vorbereitungTitel.textContent = "Watchparty ist bereit";
    vorbereitungText.textContent = "Die Vorbereitung ist abgeschlossen.";
  } else if (status.phase === "ready") {
    vorbereitungTitel.textContent = eigenerFehler ? "Deine Wiedergabe braucht Aufmerksamkeit" : "Watchparty ist bereit";
    vorbereitungText.textContent = eigenerFehler
      ? String(localMember.detail || "Deine Quelle konnte nicht geladen werden.")
      : "Deine Quelle ist bereit.";
  } else if (status.phase === "cancelled") {
    vorbereitungTitel.textContent = "Wiederverbindung beendet";
    vorbereitungText.textContent = "Die Wiederverbindung wurde abgebrochen.";
  } else if (terminalPhase) {
    vorbereitungTitel.textContent = "Watchparty-Status beendet";
    vorbereitungText.textContent = "Die Vorbereitung ist abgeschlossen.";
  } else {
    vorbereitungTitel.textContent = recovery ? "Watchparty wird neu verbunden" : "Watchparty wird vorbereitet";
    vorbereitungText.textContent = recovery ? "Teilnehmer werden nacheinander wieder verbunden."
      : status.phase === "leaving" ? "Die bisherige Verbindung wird beendet."
        : "Die Teilnehmer laden ihre Quelle und stimmen sich ab.";
  }
  for (const person of Array.isArray(status.members) ? status.members : []) {
    if (status.phase === "cancelled") break;
    const zeile = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = String(person?.name || "Teilnehmer");
    const zustand = person?.state === "left" && recovery
      ? "wartet auf den erneuten Beitritt"
      : vorbereitungStatus[person?.state] || "wartet";
    zeile.append(name, document.createTextNode(` — ${zustand}`));
    if (person?.detail) {
      const detail = document.createElement("small");
      detail.textContent = String(person.detail);
      zeile.append(detail);
    }
    if (String(person?.id ?? "") === String(status.currentMemberId ?? "")) zeile.setAttribute("aria-current", "true");
    vorbereitungListe.append(zeile);
  }
  rundeWartenZeigen();
  pufferZeigen(phaseAktiv || (status.phase === "ready" && !eigenerFehler && rundeWarten));
}

vorbereitungAbbrechen.addEventListener("click", () => {
  const syncId = vorbereitungAbbrechen.dataset.syncId;
  if (syncId) bruecke.VorbereitungAbbrechen?.(syncId);
});

vorbereitungSchliessen.addEventListener("click", () => {
  if (!watchpartyVorbereitung) return;
  vorbereitungVerstecktFuer = `${String(watchpartyVorbereitung.syncId ?? "")}:${String(watchpartyVorbereitung.phase ?? "")}`;
  vorbereitungKasten.hidden = true;
  rundeWartenZeigen();
  spielenZeichnen();
});

function rundeNeustarten(syncId) {
  // Ungültig machen, was für die alte Quelle noch asynchron wartet.
  ++startAuftrag;
  ++quellenGeneration;
  startAusstehend = false;
  clearTimeout(startNotbremse);
  wechselAnfrage = null;
  skipGeneration++;
  skipSegmente = [];
  skipAnfrage = "";
  skipAn = false;
  skipLeisteZeichnen();
  queueAktiv = false;
  vorgeladen = false;
  startGesetzt = false;
  weiterVerworfen = false;
  puffert = true;
  gelaufen = 0;
  standBereit = false;
  vorigeStelle = 0;
  naechsteSetzen(null);
  weiterAbbrechen();
  spulVorschauVerbergen();
  hlsAnkerZuruecksetzen();
  if (hls) {
    try { hls.destroy(); } catch (_) {}
    hls = null;
  }
  resetPauseEreignisAusstehend = !bild.paused;
  bild.pause();
  bild.removeAttribute("src");
  bild.load();
  inRunde = false;
  rundenKontext = "";
  binHost = false;
  videoUpscaler?.setzeAktiv(false);
  auftrag = null;
  resetWartetAufAuftrag = true;
  rundeWarten = true;
  rundeQuellenWarten = false;
  rundenVorbereitung = null;
  pufferZeigen(true);
  fehlerKasten.hidden = true;
  vorbereitungZeigen(watchpartyVorbereitung);
  document.getElementById("fsrBild").hidden = true;
  document.getElementById("anime4kBild").hidden = true;
  document.getElementById("rtxBild").hidden = true;
  document.getElementById("linienBild").hidden = true;
  hosterSetzen([], "");
  untertitelSetzen([]);
  anzeigeStelle.textContent = "0:00";
  anzeigeDauer.textContent = "0:00";
  regler.value = "0";
  regler.style.setProperty("--gespielt", "0%");
  regler.style.setProperty("--geladen", "0%");
  document.getElementById("hoster").textContent = "";
  kopfTitelSetzen("Wiedergabe", "");
  bruecke.neustartBereit?.(syncId);
}

/* ---------------------------------------------------------- Die Bedienung */

function schichtenZeigen() {
  for (const schicht of schichten) schicht.classList.remove("weg");
  clearTimeout(ruheUhr);
  // Waehrend Pause, offener Liste, offenem Menue, offenem Chat oder Fehler
  // bleibt die Leiste stehen: wer gerade etwas tut, will die Bedienung sehen.
  ruheUhr = setTimeout(() => {
    if (!bild.paused && fehlerKasten.hidden && folgenPanel.hidden && !wahlOffen()
      && !window.ElfixSpielerChat?.istOffen() && !window.ElfixSpielerFreunde?.istOffen()) {
      for (const schicht of schichten) schicht.classList.add("weg");
    }
  }, 2800);
}

/*
 * Zwei abgelehnte play()-Aufrufe, die keine Fehler sind.
 *
 * `play()` gibt ein Versprechen zurueck, und das wird abgelehnt, sobald vor
 * seiner Einloesung etwas anderes am Video passiert:
 *
 *   AbortError       "The play() request was interrupted by a call to
 *                    pause()." Wer auf Abspielen und gleich darauf auf Pause
 *                    tippt, loest genau das aus - und beides ist geschehen wie
 *                    gewollt. Dasselbe beim Hosterwechsel, wo mitten im
 *                    Anlaufen eine neue Quelle gesetzt wird.
 *   NotAllowedError  Der Browser laesst ohne Zutun keinen Ton zu. Die richtige
 *                    Antwort ist die Leiste mit dem Abspielknopf, nicht ein
 *                    Kasten, der behauptet, die Quelle sei kaputt.
 *
 * Gemeldet wurde bisher beides als "Die Quelle spielt nicht" - mitten in einer
 * Folge, die sichtbar lief. Ein Fehlerkasten ueber einem laufenden Bild ist
 * schlimmer als keiner: er sagt, man solle einen anderen Hoster nehmen,
 * obwohl dieser gerade tut, was er soll.
 */
const HARMLOSE_ABLEHNUNG = ["AbortError", "NotAllowedError"];

/**
 * Abspielen und Pause.
 *
 * In einer Runde faengt niemand allein an. Wer drueckt, bleibt stehen und
 * fragt die Runde nach einem Zeitpunkt; losgefahren wird dann gemeinsam. Vorher
 * lief der Ausloeser sofort los und die anderen holten auf - der Rueckstand war
 * die Laufzeit der Nachricht plus Springen und Puffern, und er blieb stehen.
 */
function miniZeigen() {
  const aktiv = document.pictureInPictureElement === bild;
  knopfMini.hidden = !document.pictureInPictureEnabled || typeof bild.requestPictureInPicture !== "function";
  knopfMini.disabled = !aktiv && (bild.readyState === 0 || !bild.videoWidth);
  knopfMini.textContent = aktiv ? "Zurück zum Player" : "Mini-Player";
  const ki = auftrag?.videoUpscaling && istHochrechnerVerfahren(auftrag.videoUpscalingMethod);
  knopfMini.title = (aktiv ? "Mini-Player schließen" : "Mini-Player öffnen") + (ki ? " · Originalbild" : "");
  knopfMini.setAttribute("aria-pressed", String(aktiv));
}

async function miniUmschalten() {
  if (document.pictureInPictureElement === bild) {
    await document.exitPictureInPicture().catch(() => {});
    return;
  }
  if (knopfMini.disabled || knopfMini.hidden) return;
  // Vor dem nativen Fenster: ein Blur darf den ausdruecklichen Mini-Wunsch
  // nicht durch die optionale Hintergrund-Pause vereiteln.
  bruecke.miniStatus?.(true, true);
  try {
    await bild.requestPictureInPicture();
  } catch {
    bruecke.miniStatus?.(false);
    knopfMini.title = "Mini-Player für diese Wiedergabe nicht verfügbar";
  }
}

/**
 * Der Hauptprozess darf den Mini-Player beim Minimieren anfordern. Anders als
 * der sichtbare Knopf ist das kein Wunsch, eine Pause oder eine gerade
 * ausgetauschte Quelle wieder zu starten: es wird ausschliesslich das aktuell
 * wirklich spielende Bild uebernommen. Der Aufruf selbst kommt im Electron-
 * Hauptprozess mit `userGesture`, weil Chromium PiP sonst je nach Plattform
 * ablehnt.
 *
 * `pictureInPictureElement` kann auch ein fremdes Video sein. Dieses Fenster
 * darf dessen ausdruecklichen Mini-Player nicht ersetzen.
 */
function spieltFuerAutoMini() {
  return !bild.paused && !bild.ended && bild.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
}

async function miniAutomatisch() {
  if (document.pictureInPictureElement === bild) return true;
  if (document.pictureInPictureElement || !spieltFuerAutoMini()
    || !document.pictureInPictureEnabled || typeof bild.requestPictureInPicture !== "function") return false;
  // Wie beim manuellen Knopf markiert der Status das laufende Uebergabefenster:
  // `minimize` darf die Wiedergabe nicht zwischen Anfrage und PiP-Event pausieren.
  bruecke.miniStatus?.(true, true);
  try {
    await bild.requestPictureInPicture();
    return true;
  } catch {
    bruecke.miniStatus?.(false);
    return false;
  }
}

function spielenUmschalten() {
  // Nach dem gemeinsamen Folgenwechsel ist die Quelle nur vorbereitet. Ein
  // eigener Tastendruck darf nicht einen Teilnehmer vor allen anderen starten.
  if (rundeWarten) {
    schichtenZeigen();
    return;
  }
  if (inRunde && (startAusstehend || !bild.paused)) {
    pauseAnfordern();
    return;
  }
  if (!bild.paused) {
    bild.pause();
    return;
  }
  // Dieser Aufruf kommt vom Zuschauer. Die Echo-Sperre gilt nur fuer
  // Medienereignisse, nicht fuer einen Play-Klick direkt nach einer Pause.
  if (inRunde) {
    startAnfordern();
    return;
  }
  spielenJetzt();
}

/** Ohne bestaetigten Zeitpunkt bleibt die Runde angehalten. */
let startNotbremse = 0;
let startAusstehend = false;

function pauseAnfordern() {
  ++startAuftrag;
  startAusstehend = false;
  clearTimeout(startNotbremse);
  ausRundeBis = Date.now() + 900;
  bild.pause();
  aktionMelden("pause", Number(bild.currentTime) || 0, "Pausewunsch");
  spielenZeichnen();
}

function startAnfordern() {
  clearTimeout(startNotbremse);
  startAusstehend = true;
  spielenZeichnen();
  aktionMelden("play", Number(bild.currentTime) || 0, "Startwunsch");
  // Ein Verbindungsproblem darf keinen einzelnen Zuschauer starten lassen.
  startNotbremse = setTimeout(() => {
    startAusstehend = false;
    spielenZeichnen();
  }, 10000);
  schichtenZeigen();
}

function spielenJetzt() {
  bild.play().catch((fehler) => {
    if (HARMLOSE_ABLEHNUNG.includes(String(fehler?.name || ""))) {
      // Nichts melden - nur zeigen, was jetzt zu tun ist.
      pufferZeigen(false);
      schichtenZeigen();
      return;
    }
    aufgeben(String(fehler?.message || fehler), "play");
  });
}

async function springen(sekunden) {
  if (!lokalesSpulenErlaubt()) return;
  if (!Number.isFinite(bild.duration) || bild.duration <= 0) return;
  const ziel = Math.min(Math.max(0, bild.currentTime + sekunden), bild.duration - 0.5);
  if (!await stelleSetzen(ziel)) return;
  tatMelden("seek");
  schichtenZeigen();
}

/**
 * Das Intro ueberspringen.
 *
 * Ein Knopf, kein Automatismus: ein Skript, das ungefragt springt, ist eine
 * Bevormundung, und ein falscher Sprung kostet neunzig Sekunden Handlung, die
 * man erst wiederfinden muss.
 */
async function markeNutzen() {
  // Das Intro ueberspringen darf jeder, auch als Gast - wie den Folgenwechsel.
  // Es ist der eine Sprung, bei dem alle dasselbe wollen. Gemeldet wird er
  // deshalb nicht als "seek" (das bleibt beim Host), sondern als eigene
  // Aktion: das Relay macht daraus die gemeinsame Startverabredung, und die
  // Runde faehrt hinter dem Intro zusammen wieder an.
  const segment = aktuellesSkipsegment();
  if (!segment) return;
  if (!await stelleSetzen(segment.end)) return;
  // Und zwar fuer jeden dasselbe - auch fuer den Host.
  //
  // Als "seek" trug der Sprung des Hosts die Runde zwar mit, aber ohne
  // Verabredung: die anderen sprangen hinter den Rueckblick und richteten
  // sich danach, was der Rundenstand ueber seinen Laufzustand wusste. Stand
  // dort "angehalten" - ein Herzschlag zu alt, ein Player, der beim Sprung
  // gerade pufferte -, blieben sie hinter dem Intro stehen und warteten auf
  // einen Start, den niemand mehr gab. Als "skip" macht das Relay daraus
  // dieselbe Startverabredung wie beim Gast: alle halten am Ende des
  // Rueckblicks, bestaetigen und fahren zusammen wieder an.
  tatMelden("skip");
  const hatteFokus = document.activeElement === knopfMarke;
  knopfMarke.hidden = true;
  if (hatteFokus) knopfSpielen.focus();
}

/** Der Knopf steht nur in seinem Fenster - davor und danach waere er im Weg. */
function markeZeigen(stelle) {
  const segment = aktuellesSkipsegment(stelle);
  // "Hey ELFIX, ueberspring das Intro", gesagt bevor es kommt: sobald es
  // da ist, springt der Player selbst - genau wie der Knopf.
  if (segment && introVorgemerkt && introVorgemerkt.bis > Date.now() && segment.type !== "outro"
    && (!introVorgemerkt.nichtUrl || introVorgemerkt.nichtUrl !== auftrag?.url)) {
    introVorgemerkt = null;
    markeNutzen();
  }
  const sichtbar = Boolean(segment);
  const text = segment ? skipRegeln.beschriftung(segment.type) : "Intro überspringen";
  if (knopfMarke.textContent !== text) knopfMarke.textContent = text;
  knopfMarke.title = text;
  const hatteFokus = document.activeElement === knopfMarke;
  knopfMarke.hidden = !sichtbar;
  if (!sichtbar && hatteFokus) knopfSpielen.focus();
}

/** Kam die letzte Aenderung aus der Runde? */
function ausRunde() {
  return Date.now() < ausRundeBis;
}

/**
 * Ein Befehl der Runde.
 *
 * `springen` ist falsch fuer den Host beim Gleichziehen: er steht schon dort,
 * wo alle hinsollen, und ein Sprung auf die eigene Stelle laesst nur neu
 * puffern.
 */
function steuernAusRunde(befehl) {
  if (!befehl) return;
  if (befehl.tun === "weiter-fehler") {
    if (befehl.auftragId !== auftrag?.id || !raumWeiterAnfrage) return;
    raumWeiterAnfrage = null;
    wechselAnfrage = null;
    wechselLaeuft = false;
    weiterAbbrechen();
    pufferZeigen(false);
    aufgeben(befehl.grund || "Die nächste Folge ließ sich nicht öffnen.", "wechsel");
    return;
  }
  if (befehl.tun === "runde-neustart") {
    rundeNeustarten(befehl.syncId);
    return;
  }
  if (befehl.tun === "runde") {
    if (befehl.auftragId !== auftrag?.id) return;
    const kontext = befehl.aktiv ? String(befehl.kontext || "") : "";
    const geaendert = inRunde !== Boolean(befehl.aktiv) || rundenKontext !== kontext;
    inRunde = Boolean(befehl.aktiv);
    rundenKontext = kontext;
    binHost = inRunde && Boolean(befehl.host);
    if (geaendert) {
      if (raumWeiterAnfrage) {
        raumWeiterAnfrage = null;
        wechselAnfrage = null;
        wechselLaeuft = false;
        pufferZeigen(false);
      }
      ++startAuftrag;
      startAusstehend = false;
      clearTimeout(startNotbremse);
      rundeWarten = false;
      rundeQuellenWarten = false;
      rundenVorbereitung = null;
      rundeWartenZeigen();
      spielenZeichnen();
    }
    if (inRunde) tempoSetzen(befehl.tempo, false);
    tempoRechteSetzen();
    return;
  }
  if (befehl.tun === "fern") {
    fernSteuern(befehl);
    return;
  }
  // syncstart ist der einzige Befehl, der die Schranke einer neuen Folge
  // aufhebt. Er invalidiert zugleich eine noch laufende Vorbereitung.
  if (befehl.laufen) {
    rundeWarten = false;
    rundeQuellenWarten = false;
    rundenVorbereitung = null;
    rundeWartenZeigen();
  }
  // Die Runde antwortet - die Notbremse wird nicht mehr gebraucht.
  clearTimeout(startNotbremse);
  ausRundeBis = Date.now() + 900;
  let stelle = Number(befehl.stelle);
  const frist = Number(befehl.startLokal) || (Date.now() + (Number(befehl.wartenMs) || 0));
  // Der Frame-Zeitstempel ist das sichtbare Standbild, currentTime kann
  // zwischen Bildern liegen. Nach der Startfrist gilt dagegen bereits die
  // um die Verspaetung erhoehte Wiedergabestelle.
  let frameZiel = null;
  if (typeof befehl.frameTime === "number" && Number.isFinite(befehl.frameTime)
    && befehl.frameTime >= 0 && Math.abs(befehl.frameTime - stelle) < .25
    && (!befehl.laufen || frist > Date.now())) {
    frameZiel = befehl.frameTime;
    stelle = frameZiel;
  }
  const warten = Math.max(0, frist - Date.now());
  const springbar = befehl.springen !== false && Number.isFinite(stelle) && stelle >= 0;
  // Ein verabredeter Start: springen, fertigmachen, und erst zum vereinbarten
  // Zeitpunkt loslassen - Host wie Gast, zur selben Serverzeit. Der Ausloeser
  // springt dabei nicht (er steht schon dort), wartet aber genauso.
  if (befehl.laufen && (befehl.startLokal || warten > 0)) {
    // Solange ein Nachzuegler laedt, steht er - und das Relay reicht ihm das
    // Play alle paar Sekunden nach. Er rechnet seine Verspaetung selbst aus;
    // ein neuer Sprung finge das Laden nur jedes Mal von vorn an.
    if (befehl.nachzuegler === true && startAusstehend && nachzueglerAuftrag === startAuftrag) return;
    startVerabredet(stelle, warten, springbar, frist, frameZiel, befehl.nachzuegler === true);
    return;
  }
  const meiner = ++startAuftrag;
  startAusstehend = Boolean(befehl.bereitId);
  spielenZeichnen();

  // Anhalten. Erst stehen, dann genau auf die Stelle - in dieser Reihenfolge,
  // sonst laeuft das Bild waehrend des Sprungs noch ein Stueck weiter.
  if (!befehl.laufen) {
    bild.pause();
    // Das Relay beendet eine abgelaufene Schranke mit einem normalen
    // controlpause ohne bereitId. Damit wird die Bedienung wieder frei und
    // eine wartende Vorbereitung generationssicher ungültig. Der
    // Quellenauftrag bleibt trotzdem als Folgenwechsel markiert: ein erst
    // danach eintreffendes loadedmetadata darf nicht selbst losspielen.
    if (!befehl.bereitId && !befehl.wartenAufFolge && rundeWarten) {
      rundeWarten = false;
      rundenVorbereitung = null;
      rundeWartenZeigen();
      spielenZeichnen();
    }
    // Schon die alte Folge bleibt stehen, waehrend der Hauptprozess die
    // Quelle der neuen aufloest. Dies ist noch keine Player-Bereitschaft.
    if (befehl.wartenAufFolge) {
      rundeWarten = true;
      rundeWartenZeigen();
      spielenZeichnen();
      return;
    }
    // Eine neue Quelle hat oft noch keine Metadaten, wenn syncprepare
    // ankommt. Den Auftrag merken wir deshalb statt auf einen kurzen
    // Buffer-Timeout zu fallen; loadedmetadata setzt ihn fort.
    if (befehl.bereitId) {
      rundeWarten = true;
      rundeWartenZeigen();
      rundenVorbereitung = { befehl, meiner, generation: quellenGeneration, stelle, frameZiel };
      rundenVorbereitungAusfuehren();
      return;
    }
    if (springbar) {
      genauSetzen(stelle, befehl.genau !== false, meiner, true, frameZiel);
    } else if (befehl.genau !== false) {
      /*
       * Der Host springt nicht auf die Stelle der Runde - er *ist* sie. Aber er
       * setzt sich auf seine eigene.
       *
       * Das klingt nach nichts und ist der Unterschied zwischen "dieselbe
       * Sekunde" und "dasselbe Bild". Ein Video, das im Laufen angehalten wird,
       * bleibt irgendwo zwischen zwei Bildern stehen - bei 302.435 etwa. Diese
       * Zahl geht an alle, die springen darauf und landen auf dem Bild
       * darunter, bei 302.400: ein Video kann nur Bilder zeigen, die es gibt.
       * Der Host bliebe als Einziger dazwischen.
       *
       * Gemessen mit drei Playern an einem echten Relay (standbildtest.js):
       * die Gaeste waren untereinander bitgleich, der Ausloeser lag jedes Mal
       * ein Bild daneben. Setzt er sich auf seine eigene Stelle, landet er auf
       * demselben Raster wie alle anderen - und meldet von da an auch diese
       * Zahl weiter.
       */
      genauSetzen(Number(bild.currentTime) || 0, true, meiner);
    }
    return;
  }

  const gesetzt = springbar
    ? genauSetzen(stelle, false, meiner, true, frameZiel)
    : hlsAnkerAbwarten(meiner);
  gesetzt.then((bereit) => {
    if (!bereit || meiner !== startAuftrag) {
      if (meiner !== startAuftrag) {
        console.log(`[WATCHPARTY] ignored stale player event generation=${meiner} aktuell=${startAuftrag}`);
      }
      return;
    }
    rundenStart("sofortiger Start aus der Runde");
  });
}

/**
 * Der automatische Start der Runde - und was daraus wurde.
 *
 * `play()` ist ein Versprechen, kein Befehl: der Browser darf es ablehnen, und
 * bisher verschwand diese Ablehnung in einem leeren `catch`. Dann stand das
 * Bild, und niemand konnte sagen, ob der Start nie kam oder abgelehnt wurde.
 */
function rundenStart(was) {
  return bild.play().then(
    () => console.log(`[WATCHPARTY] video.play resolved (${was})`),
    (fehler) => console.log(`[WATCHPARTY] video.play rejected (${was}) `
      + `error=${fehler?.name || "?"}: ${fehler?.message || fehler}`)
  );
}

/** Wartet bei einer neuen Folge auf Metadaten, HLS-Anker und echten Puffer. */
async function rundenVorbereitungAusfuehren() {
  const vorbereitet = rundenVorbereitung;
  if (!vorbereitet || vorbereitet.generation !== quellenGeneration
    || vorbereitet.meiner !== startAuftrag) return;
  // Der Horcher ruft uns bei loadedmetadata erneut. Vorher gibt es keine
  // belastbare Dauer, keinen HLS-Anker und auch keinen sinnvollen Seek.
  if (bild.readyState < 1) return;
  const { befehl, meiner, stelle, frameZiel } = vorbereitet;
  if (!await hlsAnkerAbwarten(meiner)) return;
  if (rundenVorbereitung !== vorbereitet || vorbereitet.generation !== quellenGeneration) return;
  const gesetzt = await genauSetzen(stelle, befehl.genau !== false, meiner, true, frameZiel);
  if (!gesetzt || rundenVorbereitung !== vorbereitet || vorbereitet.generation !== quellenGeneration) return;
  if (!await barrierePufferAbwarten(stelle, meiner, vorbereitet.generation)) return;
  if (rundenVorbereitung !== vorbereitet || vorbereitet.generation !== quellenGeneration
    || meiner !== startAuftrag) return;
  rundenVorbereitung = null;
  startAusstehend = false;
  spielenZeichnen();
  bruecke.syncBereit?.(befehl.bereitId);
}

/**
 * Anders als ein normaler manueller Start darf die gemeinsame Schranke nicht
 * nach 2,5 Sekunden aufgeben: das Relay wartet auf diese bestaetigung und
 * startet erst danach alle zusammen. Ein Quellenwechsel oder neuer Befehl
 * beendet das Warten generationssicher.
 */
function barrierePufferAbwarten(stelle, meiner, generation) {
  return new Promise((fertig) => {
    const pruefen = () => {
      if (meiner !== startAuftrag || generation !== quellenGeneration || !rundeWarten) return fertig(false);
      const nah = Math.abs(Number(bild.currentTime) - stelle) <= SEEK_TOLERANZ_S;
      if (nah && !bild.seeking && bild.readyState >= 3) return fertig(true);
      setTimeout(pruefen, 40);
    };
    pruefen();
  });
}

/**
 * So nah muss die Stelle sitzen, damit es dasselbe Bild ist.
 *
 * Eine Millisekunde entspricht der Zeitaufloesung des nativen Players.
 * Fuer das gemeinsame Standbild wird zusaetzlich der echte Frame-PTS benutzt.
 */
const SEEK_TOLERANZ_S = 0.001;

/**
 * Genau auf eine Stelle - und nachsehen, ob es gesessen hat.
 *
 * `video.currentTime = x` ist keine Zuweisung, sondern der Anfang eines
 * Suchvorgangs. Wo er endet, steht erst hinterher fest: manche Quellen setzen
 * auf das naechste Schluesselbild auf, andere landen ein paar Hundertstel
 * daneben. Bisher hat das niemand nachgemessen - deshalb standen zwei Geraete
 * in derselben Sekunde und trotzdem auf verschiedenen Bildern.
 *
 * Also: setzen, das `seeked` abwarten, den wirklichen Wert lesen, und bei zu
 * grosser Abweichung **einmal** nachsetzen. Kein zweites Mal: ein Player, der
 * die Stelle zweimal verfehlt, trifft sie auch beim dritten Mal nicht, und
 * eine Schleife am Video ist schlimmer als ein Hundertstel Abweichung.
 */
async function genauSetzen(ziel, genau, meiner, vonRunde = true, frameZiel = null) {
  // Das Nachmessen dauert; solange gilt alles am Video als "kam von der Runde".
  // Nicht beim eigenen Anhalten: dort waere die Sperre eine Sperre gegen den
  // naechsten Knopfdruck des Zuschauers, und der soll wieder die Runde fragen.
  if (vonRunde) ausRundeBis = Math.max(ausRundeBis, Date.now() + 2500);
  const hatFrame = typeof frameZiel === "number" && Number.isFinite(frameZiel) && frameZiel >= 0;
  const sprungZiel = hatFrame ? frameSuchStelle(frameZiel) : ziel;
  if (!await stelleSetzen(sprungZiel, meiner)) return genauAbbrechen(meiner);
  if (!genau && !hatFrame) return true;

  await seekAbwarten();
  if (meiner !== startAuftrag) return false;
  if (Math.abs(Number(bild.currentTime) - sprungZiel) > SEEK_TOLERANZ_S) {
    bild.currentTime = sprungZiel;
    await seekAbwarten();
    if (meiner !== startAuftrag) return false;
  }
  // Zeigt Chromium den Frame nicht binnen der Frist, ist das kein Grund, den
  // Befehl fallenzulassen. Vorher hiess ein Fehlschlag hier: Abbruch, und der
  // Player blieb angehalten stehen - bei einer Vorbereitung ohne Bereitmeldung,
  // beim verabredeten Start ohne Start. Stabilitaet geht vor Millisekunden:
  // ein Bild neben der Stelle sieht niemand, eine haengende Runde jeder.
  if (hatFrame && !await dargestelltesBildAbwarten(frameZiel)) {
    console.log("[spieler] genauer Frame nicht bestaetigt - weiter mit der erreichten Stelle");
  }
  if (meiner !== startAuftrag) return false;
  vorigeStelle = Number(bild.currentTime) || 0;
  if (genau) standMelden(true);
  return true;
}

/** Eine misslungene Genauigkeitspruefung laesst keinen Wartezustand zurueck. */
function genauAbbrechen(meiner) {
  // Ein neuerer Auftrag besitzt seinen Zustand selbst und darf von einem
  // spaeten Ergebnis des alten nicht veraendert werden.
  if (meiner === startAuftrag && startAusstehend) {
    startAusstehend = false;
    spielenZeichnen();
  }
  return false;
}

/** Chromium sucht intern auf Millisekunden; die naechste volle liegt im Frame. */
function frameSuchStelle(frameZeit) {
  // Das kleine Epsilon verhindert, dass 299.591 als 299.59100000000007
  // versehentlich auf die darauffolgende Millisekunde aufgerundet wird.
  return Math.ceil(frameZeit * 1000 - 0.000001) / 1000;
}

/** Ein genauer Befehl gilt erst, wenn Chromium wirklich diesen Frame zeigt. */
function dargestelltesBildAbwarten(frameZeit, hoechstens = 800) {
  if (!bildZeitMessbar) return Promise.resolve(true);
  return new Promise((fertig) => {
    const bis = Date.now() + hoechstens;
    const pruefen = () => {
      const rechenEpsilon = Number.EPSILON
        * Math.max(1, Math.abs(dargestelltesBild || 0), Math.abs(frameZeit));
      if (dargestelltesBild !== null
        && Math.abs(dargestelltesBild - frameZeit) <= 0.000001 + rechenEpsilon) {
        return fertig(true);
      }
      if (Date.now() >= bis) return fertig(false);
      setTimeout(pruefen, 10);
    };
    pruefen();
  });
}

/** Wartet nur bei hls.js; MP4-Spruenge bleiben synchrone Zuweisungen. */
async function hlsAnkerAbwarten(meiner = null) {
  const anker = hlsAnker;
  if (!anker) return meiner === null || meiner === startAuftrag;
  const bereit = await anker.bereit;
  return bereit && anker.verankert && hlsAnker === anker
    && (meiner === null || meiner === startAuftrag);
}

/** Setzt eine Stelle erst, wenn HLS seine Zeitachse an Fragment null kennt. */
function stelleSetzen(ziel, meiner = null) {
  if (!hlsAnker) {
    if (meiner !== null && meiner !== startAuftrag) return Promise.resolve(false);
    bild.currentTime = ziel;
    vorigeStelle = ziel;
    return Promise.resolve(true);
  }
  return hlsAnkerAbwarten(meiner).then((bereit) => {
    if (!bereit) return false;
    bild.currentTime = ziel;
    vorigeStelle = ziel;
    return true;
  });
}

/** Auf das Ende eines Suchvorgangs warten - aber nicht ewig. */
function seekAbwarten(hoechstens = 1200) {
  if (!bild.seeking) return Promise.resolve(true);
  return new Promise((fertig) => {
    let erledigt = false;
    const abschliessen = (gesessen) => {
      if (erledigt) return;
      erledigt = true;
      bild.removeEventListener("seeked", beiSeeked);
      clearTimeout(uhr);
      fertig(gesessen);
    };
    const beiSeeked = () => abschliessen(true);
    // Sass die Stelle schon, kommt gar kein `seeked` - dann entscheidet die Uhr.
    bild.addEventListener("seeked", beiSeeked);
    const uhr = setTimeout(() => abschliessen(false), hoechstens);
  });
}

/**
 * Der gemeinsame Start.
 *
 * Zwischen "die Nachricht ist da" und "das erste Bild bewegt sich" liegen der
 * Sprung, das Puffern an der neuen Stelle und die Annahme von play(). Wer
 * sofort losfaehrt, ist um genau diese Spanne zu spaet - und bleibt es, denn
 * die Notbremse greift erst bei fuenf Sekunden Versatz.
 *
 * Deshalb: auf die Stelle springen, an der der Host in `wartenMs` stehen wird,
 * das Fertigmachen in diese Spanne legen und dann zum verabredeten Zeitpunkt
 * loslassen. Wer frueher fertig ist, wartet den Rest ab. Wer laenger braucht,
 * bekommt die Verspaetung an der Stelle gutgeschrieben - das ist billiger als
 * ein Rueckstand, der bleibt.
 */
let startAuftrag = 0;
let nachzueglerAuftrag = -1;

async function startVerabredet(stelle, wartenMs, springen = true,
  startLokal = Date.now() + wartenMs, frameZiel = null, nachzuegler = false) {
  const meiner = ++startAuftrag;
  nachzueglerAuftrag = nachzuegler ? meiner : -1;
  startAusstehend = true;
  spielenZeichnen();
  // So lange gilt alles, was hier am Video geschieht, als "kam von der Runde" -
  // sonst meldete die Pause von gleich eine eigene Pause zurueck.
  ausRundeBis = Date.now() + wartenMs + 3200;
  const frist = startLokal;
  bild.pause();
  if (!await hlsAnkerAbwarten(meiner)) {
    if (meiner === startAuftrag) {
      startAusstehend = false;
      spielenZeichnen();
    }
    return;
  }
  if (springen && (frameZiel !== null
    || Math.abs(Number(bild.currentTime) - stelle) > SEEK_TOLERANZ_S)) {
    if (frameZiel !== null) {
      if (!await genauSetzen(stelle, true, meiner, true, frameZiel)) return;
    } else if (!await stelleSetzen(stelle, meiner)) return;
  }

  // Wer in eine laufende Runde nachkommt, laedt laenger und holt danach auf.
  // Er darf sie nicht anhalten: am 15., 17. und 22.12.2026 stand deshalb jedes
  // Mal die ganze Runde, 5-7 s nach dem Beitritt und ohne einen Tastendruck.
  const bereit = await bereitFuerStart(springen ? stelle : Number(bild.currentTime) || 0, nachzuegler ? 12000 : 2500);
  if (meiner !== startAuftrag) return;
  if (!bereit && !nachzuegler) {
    // A source can lose its buffer after acknowledging preparation. Pause the
    // round instead of letting this player start alone when buffering ends.
    if (inRunde) pauseAnfordern();
    else startAusstehend = false;
    return;
  }

  const rest = frist - Date.now();
  if (rest > 0) {
    await new Promise((fertig) => setTimeout(fertig, rest));
    if (meiner !== startAuftrag) return;
  }

  // Zu spaet fertig geworden? Dann fehlt genau die Verspaetung an der Stelle -
  // beim doppelten Tempo doppelt so viel Film. Nur nach vorn: etwas noch
  // einmal zu zeigen faellt auf, ein bisschen Vorsprung nicht.
  const zuspaet = (Date.now() - frist) / 1000;
  if (springen && zuspaet > 0.15) {
    // Auch dieser Sprung kommt von der Runde und nicht vom Zuschauer.
    ausRundeBis = Math.max(ausRundeBis, Date.now() + 900);
    if (!await stelleSetzen(stelle + zuspaet * tempo, meiner)) return;
  }
  startAusstehend = false;
  ausRundeBis = Date.now() + 900;
  rundenStart("verabredeter Start");
}

/** Sitzt der Sprung, und ist genug geladen? Hoechstens so lange wird gewartet. */
function bereitFuerStart(stelle, hoechstens) {
  return new Promise((fertig) => {
    const bis = Date.now() + hoechstens;
    const pruefen = () => {
      const nah = Math.abs(Number(bild.currentTime) - stelle) <= SEEK_TOLERANZ_S;
      if (nah && !bild.seeking && bild.readyState >= 3) return fertig(true);
      if (Date.now() > bis) return fertig(false);
      setTimeout(pruefen, 40);
    };
    pruefen();
  });
}

// Was "Hey Elfix" gerade getan hat, kurz oben im Bild - man schaut auf das
// Video, nicht auf die Toasts der Oberflaeche dahinter. Eigenes Element, im
// Skript gebaut: es gehoert zu keinem Bedienelement.
let sprachHinweisUhr = 0;
let sprachHinweisFeld = null;
function sprachHinweisZeigen(text, symbol = "🎙") {
  const inhalt = String(text || "").slice(0, 160);
  if (!inhalt) return;
  let feld = sprachHinweisFeld;
  if (!feld) {
    feld = document.createElement("div");
    sprachHinweisFeld = feld;
    feld.className = "sprach-hinweis";
    feld.setAttribute("role", "status");
    feld.style.cssText = "position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:2147483000;"
      + "padding:10px 18px;border-radius:999px;background:rgba(10,10,14,.82);color:#fff;font:600 15px/1.3 system-ui,sans-serif;"
      + "box-shadow:0 6px 24px rgba(0,0,0,.35);pointer-events:none;opacity:0;transition:opacity .18s ease;max-width:80vw;"
      + "text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
    document.body.appendChild(feld);
  }
  feld.textContent = `${symbol} ${inhalt}`;
  feld.style.opacity = "1";
  clearTimeout(sprachHinweisUhr);
  sprachHinweisUhr = setTimeout(() => { feld.style.opacity = "0"; }, 2400);
}

// "Mia möchte mitschauen" - die Frage steht oben im Bild, bis sie beantwortet
// ist oder verfällt. Der Name kommt von jemand anderem: nur textContent.
const mitschauFelder = new Map();
bruecke.aufAnfrage?.(({ id, text, weg, ja: zusage = "Annehmen", nein: absage = "Ablehnen" } = {}) => {
  const alt = mitschauFelder.get(id);
  if (alt) { clearTimeout(alt.uhr); alt.feld.remove(); mitschauFelder.delete(id); }
  if (weg || !id || !text) return;
  const feld = document.createElement("div");
  feld.setAttribute("role", "alertdialog");
  feld.setAttribute("aria-label", "Anfrage zum Mitschauen");
  feld.style.cssText = `position:fixed;top:${76 + mitschauFelder.size * 64}px;left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:10px;`
    + "padding:10px 12px 10px 18px;border-radius:16px;background:rgba(10,10,14,.92);color:#fff;font:600 15px/1.3 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.45);max-width:86vw";
  const satz = document.createElement("span");
  satz.textContent = String(text).slice(0, 200);
  feld.append(satz);
  for (const [name, ja, farbe] of [[zusage, true, "#3b82f6"], [absage, false, "rgba(255,255,255,.16)"]]) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = name;
    knopf.style.cssText = `border:0;border-radius:11px;padding:9px 14px;background:${farbe};color:#fff;font:inherit;cursor:pointer;white-space:nowrap`;
    knopf.addEventListener("click", (ereignis) => {
      ereignis.stopPropagation();
      clearTimeout(mitschauFelder.get(id)?.uhr);
      feld.remove();
      mitschauFelder.delete(id);
      bruecke.anfrageAntwort(id, ja);
    });
    feld.append(knopf);
  }
  document.body.append(feld);
  mitschauFelder.set(id, { feld, uhr: setTimeout(() => { feld.remove(); mitschauFelder.delete(id); }, 3 * 60 * 1000) });
});

const erfolgAnzeige = globalThis.ELFIX_ERFOLGE?.erstellen();
bruecke.aufErfolge?.((meldungen) => erfolgAnzeige?.zeigen(meldungen));

function fernSteuern(auftragFern) {
  const befehl = auftragFern.befehl;
  letzteEingabe.zeit = Date.now();
  letzteEingabe.art = `Fernbedienung ${befehl}`;
  // Sprachbefehle (Hey Elfix): Intro und Upscaling gibt es nur hier, die
  // Fernbedienung am Handy kennt sie nicht.
  if (befehl === "intro") {
    const segment = aktuellesSkipsegment();
    sprachHinweisZeigen(segment ? auftragFern.hinweis : auftragFern.hinweisFehlt);
    if (segment) markeNutzen();
    return;
  }
  if (befehl === "upscaling") {
    if (typeof auftragFern.an === "boolean" && auftragFern.an !== (auftrag?.videoUpscaling ?? upscalingEingeschaltet)) {
      upscalingSpeichern(auftragFern.an, upscalingAufloesung);
    }
    sprachHinweisZeigen(auftragFern.an ? (auftragFern.hinweisAn || "Upscaling an") : (auftragFern.hinweisAus || "Upscaling aus"));
    return;
  }
  if (auftragFern.hinweis) sprachHinweisZeigen(auftragFern.hinweis);
  if (befehl === "pause") { if (inRunde) pauseAnfordern(); else bild.pause(); }
  // Ein schon verabredeter Start laeuft gleich los - Umschalten braeche ihn ab
  // und hielte die ganze Runde an (gemessen am 30.12.2026).
  else if (befehl === "abspielen") { if (bild.paused && !startAusstehend) spielenUmschalten(); }
  else if (befehl === "umschalten") spielenUmschalten();
  else if (befehl === "stumm") tonUmschalten();
  else if (befehl === "vollbild") bruecke.vollbild(true);
  else if (befehl === "folge") { folgeWechseln(auftragFern.url); return; }
  else if (befehl === "vor" || befehl === "zurueck") {
    springen(befehl === "vor" ? Number(auftragFern.vor) || 30
      : -(Number(auftragFern.zurueck) || 10));
  } else if (befehl === "lauter" || befehl === "leiser") {
    lautstaerke.value = String(Math.max(0, Math.min(100, Number(lautstaerke.value) + (befehl === "lauter" ? 10 : -10))));
    sprachchatLautstaerkeAnwenden();
    if (befehl === "lauter") bild.muted = false;
    knopfTon.textContent = bild.muted || bild.volume === 0 ? "🔇" : "🔊";
    lautstaerkeMerken();
  }
  standMelden(true);
  schichtenZeigen();
}

/**
 * Die eigene Tat an die Runde - aber nur, wenn es die eigene war.
 *
 * <h3>Warum der Ausloeser beim Anhalten selbst springt</h3>
 *
 * Weil er sonst als Einziger woanders steht. Gemessen mit drei Playern an einem
 * echten Relay (tests/standbildtest.js): der Host haelt bei 302.438 an und
 * schickt diese Zahl; alle anderen setzen sie und landen auf 302.400 - dem
 * Bild darunter, denn ein Video kann nur Bilder zeigen, die es gibt. Die Gaeste
 * waren dabei untereinander *bitgleich*; der Ausloeser war der Ausreisser, und
 * zwar jedes Mal.
 *
 * Die Zahl allein macht also noch kein gemeinsames Bild - erst der Sprung
 * darauf macht es. Wer die Zahl verschickt, geht deshalb denselben Weg wie
 * alle, die sie empfangen: er springt auf sie. Beim stehenden Bild kostet das
 * nichts, und es ist der einzige Weg, auf dem am Ende ueberall dasselbe steht.
 */
function tatMelden(aktion) {
  if (!inRunde || ausRunde()) return;
  /*
   * Wer auf die Runde wartet, meldet nichts.
   *
   * Zwischen Vorbereitung und gemeinsamem Start gehoert dieser Player nicht
   * sich selbst: er haelt an, springt, laedt die naechste Folge und puffert -
   * alles auf Ansage. Sein `pause` beim Quellenwechsel und sein `play`, wenn
   * eine frisch geladene Quelle kurz losspielt, sind deshalb keine Taten,
   * sondern Nachhall. Die Echo-Sperre `ausRunde()` reicht dagegen nicht: sie
   * laeuft nach knapp einer Sekunde ab, ein Folgenwechsel dauert laenger, und
   * `starten()` setzt sie fuer den neuen Auftrag ohnehin zurueck.
   *
   * Beim Relay kostete genau das den gemeinsamen Start: ein solches Echo
   * loeschte dort die offene Startverabredung, und die Runde blieb
   * vorbereitet stehen, statt loszufahren.
   *
   * Eine Absicht geht hier nicht verloren: solange "Warten auf alle" steht,
   * faengt `spielenUmschalten` jeden Tastendruck ab - es gibt in diesem
   * Zustand gar keine eigene Tat zu melden. Und sobald die Runde den Player
   * wieder freigibt (gemeinsamer Start, abgelaufene Frist, gewoehnliche
   * Pause), faellt `rundeWarten` - ab da meldet er wie immer.
   */
  if (rundeWarten) {
    console.log(`[WATCHPARTY] ${String(aktion).toUpperCase()} event source=technisch `
      + "- nicht gemeldet, die Runde fuehrt den Player");
    return;
  }
  const stelle = Number(bild.currentTime) || 0;
  aktionMelden(aktion, stelle, "Videoereignis");
  if (aktion === "pause") genauSetzen(stelle, true, ++startAuftrag, false);
}

/*
 * Eine Tat an die Runde - und woher sie kam.
 *
 * Am 2.12.2026 brauchte eine Runde acht Minuten bis zum Laufen: nach jedem
 * gemeinsamen Start stand 0,5-1,2 s spaeter eine Pause "von dir". Ob geklickt
 * oder vom Player selbst ausgeloest, gab das Protokoll nicht her. Jetzt steht
 * daneben, welcher Weg meldet und wie lange die letzte echte Eingabe her ist;
 * eine Tat ohne Eingabe in den letzten zwei Sekunden ist verdaechtig.
 */
function aktionMelden(aktion, stelle, weg) {
  const seitEingabe = letzteEingabe.zeit ? Date.now() - letzteEingabe.zeit : -1;
  console.log(`[WATCHPARTY] ${String(aktion).toUpperCase()} gemeldet (${weg}): letzte Eingabe `
    + (seitEingabe < 0 ? "keine" : `vor ${seitEingabe} ms (${letzteEingabe.art})`)
    + (seitEingabe < 0 || seitEingabe > 2000 ? " - OHNE EINGABE" : ""));
  // Play oder Pause, waehrend die Quelle noch laedt: die Runde soll dort
  // weitermachen, wo dieser Player gleich steht, und nicht bei 0.
  if (stelleUnbekannt() && Number(auftrag?.startzeit) > 0) stelle = Number(auftrag.startzeit);
  bruecke.aktion(aktion, stelle);
}

// Die letzte echte Eingabe im Player: Klick, Taste, Fernbedienung, Mediataste.
const letzteEingabe = { zeit: 0, art: "" };
for (const art of ["pointerdown", "keydown"]) {
  document.addEventListener(art, (ereignis) => {
    letzteEingabe.zeit = Date.now();
    letzteEingabe.art = art === "keydown" ? `Taste ${ereignis.key}`
      : `Klick auf ${ereignis.target?.id || ereignis.target?.tagName?.toLowerCase() || "?"}`;
  }, true);
}

function tonUmschalten() {
  bild.muted = !bild.muted;
  knopfTon.textContent = bild.muted || bild.volume === 0 ? "🔇" : "🔊";
  lautstaerkeMerken();
}

/*
 * Die Lautstaerke bleibt, wie man sie zuletzt hatte.
 *
 * Bisher stand der Regler in jedem neu geoeffneten Player wieder auf 100 -
 * wer leiser schaut, drehte bei jedem Titel neu herunter. Gemerkt wird in der
 * Partition des Players (persist:elfix-spieler); die Daten der App fasst das
 * nicht an, und ein kaputter Wert faellt auf 100 zurueck.
 */
const LAUTSTAERKE_SCHLUESSEL = "elfix.spieler.lautstaerke";
function lautstaerkeMerken() {
  try {
    localStorage.setItem(LAUTSTAERKE_SCHLUESSEL, JSON.stringify({
      wert: Number(lautstaerke.value), stumm: Boolean(bild.muted)
    }));
  } catch { /* Ohne Speicher bleibt es beim Regler dieser Sitzung. */ }
}
function lautstaerkeLaden() {
  try {
    const gemerkt = JSON.parse(localStorage.getItem(LAUTSTAERKE_SCHLUESSEL) || "null");
    const wert = Number(gemerkt?.wert);
    if (!Number.isFinite(wert) || wert < 0 || wert > 100) return;
    lautstaerke.value = String(Math.round(wert));
    sprachchatLautstaerkeAnwenden();
    bild.muted = Boolean(gemerkt.stumm) || bild.volume === 0;
    knopfTon.textContent = bild.muted ? "🔇" : "🔊";
  } catch { /* Kein gueltiger Stand - der Regler bleibt auf 100. */ }
}

/** Auf einen Anteil der Folge springen - die Zifferntasten 0 bis 9. */
async function springenAuf(anteil) {
  if (!lokalesSpulenErlaubt()) return;
  if (!Number.isFinite(bild.duration) || bild.duration <= 0) return;
  const ziel = Math.min(Math.max(0, bild.duration * anteil), bild.duration - 0.5);
  if (!await stelleSetzen(ziel)) return;
  tatMelden("seek");
  schichtenZeigen();
}

/* ------------------------------------------------------------------ Das Tempo
 *
 * Eine feste Leiter von 0,5× bis 2×. In einer Runde gehoert sie dem Host: er
 * stellt sie fuer alle, bei den anderen steht sie nur noch da. Der Grund ist
 * derselbe wie beim Spulen - zwei Geraete mit verschiedenem Tempo laufen
 * unweigerlich auseinander, und kein Abgleich kann das einholen.
 */
const TEMPO_STUFEN = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** "0,5x" bis "2x" - mit Komma, weil die Oberflaeche deutsch ist. */
function tempoName(stufe) {
  return String(stufe).replace(".", ",") + "×";
}

// Die Leiter steht einmal im Feld und aendert sich nie. Frueher stand sie in
// spieler.html; seit das Feld der Seite gehoert, steht sie dort, wo auch die
// Stufen stehen - zwei Listen, die auseinanderlaufen koennen, waren es vorher.
for (const stufe of TEMPO_STUFEN) {
  const eintrag = document.createElement("option");
  eintrag.value = String(stufe);
  eintrag.textContent = tempoName(stufe);
  tempoWahl.appendChild(eintrag);
}
tempoWahl.value = "1";

/** Auf eine der Stufen zwingen. Was hereinkommt, kommt aus einer Nachricht. */
function tempoStufe(wert) {
  const zahl = Number(wert);
  if (!Number.isFinite(zahl) || zahl <= 0) return 1;
  return TEMPO_STUFEN.reduce((beste, stufe) => (
    Math.abs(stufe - zahl) < Math.abs(beste - zahl) ? stufe : beste
  ), 1);
}

/**
 * Das Tempo setzen.
 *
 * `melden` unterscheidet die eigene Tat von der Anweisung der Runde: was von
 * dort kam, geht nicht zurueck - sonst haette jede Einstellung ein Echo.
 */
function tempoSetzen(wert, melden) {
  tempo = tempoStufe(wert);
  bild.playbackRate = tempo;
  bild.defaultPlaybackRate = tempo;
  tempoWahl.value = String(tempo);
  if (melden) bruecke.tempo(tempo);
}

/** Eine Stufe hoch oder runter - fuer die Tastatur. */
function tempoSchieben(richtung) {
  if (tempoWahl.disabled) return;
  const jetzt = TEMPO_STUFEN.indexOf(tempoStufe(tempo));
  const naechster = Math.max(0, Math.min(TEMPO_STUFEN.length - 1, jetzt + richtung));
  if (naechster === jetzt) return;
  tempoSetzen(TEMPO_STUFEN[naechster], true);
  schichtenZeigen();
}

/**
 * Wer das Tempo stellen darf.
 *
 * Allein: immer. In einer Runde: nur der Host. Abgeschaltet steht es trotzdem
 * da - man soll sehen, womit die Runde laeuft, und warum man es nicht aendern
 * kann.
 */
function tempoRechteSetzen() {
  const gesperrt = inRunde && !binHost;
  tempoWahl.disabled = gesperrt;
  tempoWahl.title = gesperrt
    ? "In einer Runde stellt der Host das Tempo"
    : "Tempo (Shift + , und Shift + .)";
  spulenRechteSetzen();
  quellenRechteSetzen();
}

/** Nur der Host veraendert in einer Runde die gemeinsame Wiedergabestelle. */
function lokalesSpulenErlaubt() {
  return !inRunde || binHost;
}

/** Zeigt Gaesten schon an den Bedienelementen, wem die Stelle gehoert. */
function spulenRechteSetzen() {
  const gesperrt = !lokalesSpulenErlaubt();
  regler.disabled = gesperrt;
  reglerHinweisZeigen();
  knopfZurueck.disabled = gesperrt;
  knopfZurueck.title = gesperrt ? "Spulen steuert der Host" : "10 Sekunden zurück";
  knopfVor.disabled = gesperrt;
  knopfVor.title = gesperrt ? "Spulen steuert der Host" : "10 Sekunden vor";
  // Der Intro-Knopf gehoert nicht dazu: ihn darf jeder druecken.
  knopfMarke.disabled = false;
  knopfMarke.title = "Intro überspringen";
}

/* ------------------------------------------------------- Die Folgenliste */

/**
 * Die Liste holen und zeigen.
 *
 * Sie kostet einen Seitenaufruf im Hintergrund, deshalb wird sie erst geholt,
 * wenn jemand sie aufklappt, und danach behalten. Wer sie nicht braucht, wartet
 * auch nicht auf sie.
 */
async function folgenZeigen() {
  folgenPanel.hidden = false;
  schichtenZeigen();
  if (folgenStand) return;
  const leseFassung = ++folgenLeseFassung;
  const fassung = folgenFassung;
  folgenListe.textContent = "";
  folgenLeer.hidden = false;
  folgenLeer.textContent = "Folgen werden gelesen …";
  const stand = await bruecke.folgen(false);
  if (leseFassung !== folgenLeseFassung || fassung !== folgenFassung) return;
  if (!stand || !Array.isArray(stand.folgen) || !stand.folgen.length) {
    folgenLeer.textContent = "Die Folgenliste ließ sich nicht lesen.";
    return;
  }
  folgenStand = stand;
  spoilerSchalterZeichnen(stand.spoilerRegel);
  const laufend = stand.folgen.find((eintrag) => eintrag.laeuft);
  offeneStaffel = laufend ? laufend.staffel : (stand.folgen[0]?.staffel || 0);
  folgenZeichnen();
  fillerNachtragen(stand.fillerQuelle, fassung);
}

/*
 * Eine Staffel oeffnen.
 *
 * Sind ihre Folgen schon da, wird nur umgeschaltet. Sonst wird die Seite dieser
 * Staffel gelesen - das dauert einen Augenblick, deshalb sagt die Liste
 * solange, was sie tut. Die Staffelliste selbst kommt von jeder Staffelseite
 * mit, die Reiterzeile bleibt also vollstaendig.
 */
async function staffelOeffnen(staffel) {
  const leseFassung = ++folgenLeseFassung;
  const fassung = folgenFassung;
  offeneStaffel = staffel;
  if (folgenStand?.folgen?.some((eintrag) => eintrag.staffel === staffel)) {
    folgenZeichnen();
    return;
  }
  const ziel = (folgenStand?.staffeln || []).find((eintrag) => eintrag.staffel === staffel);
  if (!ziel) {
    folgenZeichnen();
    return;
  }
  folgenListe.textContent = "";
  folgenLeer.hidden = false;
  folgenLeer.textContent = staffel === 0 ? "Filme werden gelesen …" : `Staffel ${staffel} wird gelesen …`;
  folgenZeichnen();
  const stand = await bruecke.folgen(false, ziel.url);
  if (leseFassung !== folgenLeseFassung || fassung !== folgenFassung) return;
  if (!stand || !Array.isArray(stand.folgen) || !stand.folgen.length) {
    folgenLeer.hidden = false;
    folgenLeer.textContent = staffel === 0 ? "Die Filme ließen sich nicht lesen." : `Staffel ${staffel} ließ sich nicht lesen.`;
    return;
  }
  // Die gelesenen Folgen kommen dazu, die alten bleiben - wer hin und her
  // schaltet, soll nicht jedes Mal warten.
  const vorhanden = new Set((folgenStand.folgen || []).map((eintrag) => eintrag.url));
  folgenStand = {
    ...stand,
    staffeln: stand.staffeln?.length ? stand.staffeln : folgenStand.staffeln,
    folgen: [
      ...(folgenStand.folgen || []),
      ...stand.folgen.filter((eintrag) => !vorhanden.has(eintrag.url))
    ].sort((links, rechts) => (links.staffel - rechts.staffel) || (links.folge - rechts.folge))
  };
  // Eine weitere Staffel gehoert noch zum selben Titel. Laufende Nachtraege
  // der anderen Staffeln duerfen deshalb nicht als veraltet gelten.
  folgenZeichnen();
  fillerNachtragen(stand.fillerQuelle, fassung);
}

// Ein Haken aendert Titel und Zeilenhoehen. Die oberste sichtbare Zeile bleibt
// deshalb am selben Ort, auch wenn weiter oben ein Titel mehr Platz bekommt.
function folgenPositionLesen() {
  const oben = folgenListe.getBoundingClientRect().top;
  const zeile = [...folgenListe.children].find(k => k.getBoundingClientRect().bottom > oben);
  const fokus = document.activeElement;
  return {
    scrollTop: folgenListe.scrollTop,
    anker: zeile?.dataset.folgeUrl,
    abstand: zeile ? zeile.getBoundingClientRect().top - oben : 0,
    fokusUrl: fokus?.closest?.(".zeile")?.dataset.folgeUrl,
    fokusHaken: fokus?.classList.contains("hakenKnopf")
  };
}

function folgenPositionSetzen(position) {
  const zeilen = [...folgenListe.children];
  folgenListe.scrollTop = position.scrollTop;
  const anker = position.anker && zeilen.find(z => z.dataset.folgeUrl === position.anker);
  if (anker) folgenListe.scrollTop += anker.getBoundingClientRect().top
    - folgenListe.getBoundingClientRect().top - position.abstand;
  const fokus = position.fokusUrl && zeilen.find(z => z.dataset.folgeUrl === position.fokusUrl);
  fokus?.querySelector(position.fokusHaken ? ".hakenKnopf" : ".folge")?.focus({ preventScroll: true });
}

/** Spoiler-/Gesehen-Aenderungen aktualisieren nur die gerade offene Staffel. */
async function folgenAktualisieren() {
  if (folgenPanel.hidden) {
    folgenStand = null;
    ++folgenLeseFassung;
    return;
  }
  if (!folgenStand) return folgenZeigen();
  const leseFassung = ++folgenLeseFassung;
  const fassung = folgenFassung;
  const ziel = folgenStand.staffeln?.find(s => s.staffel === offeneStaffel)?.url;
  const stand = await bruecke.folgen(false, ziel).catch(() => null);
  if (leseFassung !== folgenLeseFassung || fassung !== folgenFassung || !stand?.folgen?.length) return;
  // Nummern und Filler sind unveraenderliche Zusatzdaten. Beim Abhaken bleiben
  // sie erhalten, waehrend Titel und Gesehen-Zustand frisch vom Hauptprozess kommen.
  const vorher = new Map(folgenStand.folgen.map(e => [e.url, e]));
  folgenStand = { ...stand, folgen: stand.folgen.map(e => ({ ...e,
    gesamtFolge: e.gesamtFolge ?? vorher.get(e.url)?.gesamtFolge,
    filler: e.filler ?? vorher.get(e.url)?.filler
  })) };
  spoilerSchalterZeichnen(stand.spoilerRegel);
  folgenZeichnen(true);
  fillerNachtragen(stand.fillerQuelle, fassung);
}

function folgenNummer(eintrag) {
  if (eintrag.staffel === 0) return `Film ${eintrag.folge}`;
  if (Number.isSafeInteger(eintrag.gesamtFolge) && eintrag.gesamtFolge > 0) {
    return eintrag.staffel > 1
      ? `Folge ${eintrag.gesamtFolge} · S${eintrag.staffel} F${eintrag.folge}`
      : `Folge ${eintrag.gesamtFolge}`;
  }
  return eintrag.staffel > 1 ? `S${eintrag.staffel} · Folge ${eintrag.folge}` : `Folge ${eintrag.folge}`;
}

function folgenZeichnen(positionBehalten = false) {
  if (!folgenStand) return;
  const position = positionBehalten ? folgenPositionLesen() : null;
  // Der Hinweis wird hier NICHT pauschal ausgeblendet: waehrend eine Staffel
  // nachgelesen wird, steht dort "Staffel 3 wird gelesen ...", und diese
  // Funktion laeuft dazwischen, um die Reiterzeile schon umzustellen.
  // Ausgeblendet wird er unten, sobald wirklich Folgen dastehen.
  document.getElementById("folgenTitel").textContent = folgenStand.titel || "Folgen";

  /*
   * Die Reiterzeile kommt aus der Staffelliste, nicht aus den Folgen.
   *
   * Vorher wurden die Reiter aus den geladenen *Folgen* gebildet - und die
   * stammen alle von einer Seite. Also gab es nie mehr als eine Staffel, die
   * Zeile blendete sich weg, und man kam aus der laufenden Staffel nicht
   * heraus. Die Serie kennt ihre Staffeln aber (`folgenStand.staffeln`), auch
   * wenn deren Folgen noch nicht gelesen sind; die holt der Klick nach.
   */
  const bekannte = Array.isArray(folgenStand.staffeln) ? folgenStand.staffeln : [];
  const ausFolgen = [...new Set(folgenStand.folgen.map((eintrag) => eintrag.staffel))];
  const staffeln = [...new Set([...bekannte.map((eintrag) => eintrag.staffel), ...ausFolgen])]
    .filter((staffel) => Number.isFinite(staffel))
    .sort((links, rechts) => links - rechts);

  staffelReiter.textContent = "";
  // Bei einer einzigen Staffel waere eine Reiterzeile mit genau einem Reiter
  // eine Zeile, die nichts entscheidet.
  staffelReiter.hidden = staffeln.length < 2;
  for (const staffel of staffeln) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = staffel > 0 ? `Staffel ${staffel}` : "Filme";
    knopf.className = staffel === offeneStaffel ? "aktiv" : "";
    knopf.addEventListener("click", () => staffelOeffnen(staffel));
    staffelReiter.appendChild(knopf);
  }

  folgenListe.textContent = "";
  const sichtbare = folgenStand.folgen.filter((wert) => wert.staffel === offeneStaffel);
  // Steht die Staffel im Reiter, sind ihre Folgen aber noch nicht gelesen,
  // bleibt der Hinweis von staffelOeffnen stehen.
  if (sichtbare.length) folgenLeer.hidden = true;
  for (const eintrag of sichtbare) {
    const zeile = document.createElement("div");
    zeile.className = "zeile";
    zeile.dataset.folgeUrl = eintrag.url || "";
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = eintrag.laeuft ? "folge laeuft" : "folge";
    // Gesperrt heisst: die Nummer steht in der Liste, aber dahinter liegt keine
    // eigene Folge (sie ist in einer anderen enthalten). Anklickbar waere sie
    // ein Versprechen, das die Anbieterseite nicht haelt.
    knopf.disabled = Boolean(eintrag.gesperrt) || !eintrag.url;
    const nummer = document.createElement("span");
    nummer.className = "nummer";
    nummer.textContent = folgenNummer(eintrag);
    const titel = document.createElement("span");
    titel.className = "folgenText";
    titel.textContent = eintrag.titel || (eintrag.gesperrt ? "in einer anderen Folge enthalten" : "");
    knopf.append(nummer, titel);
    knopf.addEventListener("click", () => folgeWechseln(eintrag.url));
    zeile.appendChild(knopf);
    fillerBadgeSetzen(zeile, eintrag.filler);

    // Der Haken von Hand. Was ELFIX nicht selbst mitbekommen hat - alles vor
    // der ersten eigenen Wiedergabe, alles von woanders -, steht sonst
    // dauerhaft als ungesehen da, und keine Ableitung kann es zurueckholen.
    const haken = document.createElement("button");
    haken.type = "button";
    haken.className = eintrag.seen ? "hakenKnopf an" : "hakenKnopf";
    // Er ist zugleich die Anzeige: eine zweite Marke "✓ Gesehen" in der Zeile
    // sagte dasselbe noch einmal und nahm langen Folgentiteln den Platz.
    haken.textContent = eintrag.seen ? "✓ Gesehen" : "○";
    haken.title = eintrag.seen ? "Als nicht gesehen markieren" : "Als gesehen markieren";
    haken.setAttribute("aria-label", haken.title);
    haken.setAttribute("aria-pressed", eintrag.seen ? "true" : "false");
    haken.addEventListener("click", () => gesehenSetzen([eintrag], !eintrag.seen));
    zeile.appendChild(haken);
    folgenListe.appendChild(zeile);
  }
  if (position) folgenPositionSetzen(position);
}

function fillerBadgeSetzen(zeile, filler) {
  if (!zeile) return;
  zeile.querySelector(".fillerBadge")?.remove();
  if (!filler?.label || !filler?.sourceUrl) return;
  const badge = document.createElement("span");
  badge.className = `fillerBadge filler-${String(filler.type || "").replace(/[^a-z]+/gi, "-")}`;
  badge.textContent = filler.label;
  badge.title = `Quelle: ${filler.source || "AnimeFillerList"}\n${filler.sourceUrl}`;
  (zeile.querySelector("button.folge") || zeile).appendChild(badge);
}

async function fillerNachtragen(staffelUrl, fassung) {
  if (!staffelUrl || !folgenStand) return;
  const nachtrag = await bruecke.filler?.(staffelUrl).catch(() => null);
  if (fassung !== folgenFassung || !folgenStand || !Array.isArray(nachtrag?.folgen)) return;
  const nachFiller = new Map(nachtrag.folgen.filter((eintrag) => eintrag?.url)
    .map((eintrag) => [eintrag.url, eintrag]));
  folgenStand = { ...folgenStand, folgen: folgenStand.folgen.map((eintrag) => {
    if (!nachFiller.has(eintrag.url)) return eintrag;
    const { filler, gesamtFolge } = nachFiller.get(eintrag.url);
    return { ...eintrag, filler, gesamtFolge: gesamtFolge ?? eintrag.gesamtFolge };
  }) };
  if (!folgenPanel.hidden) {
    const position = folgenPositionLesen();
    const zeilen = new Map([...folgenListe.querySelectorAll(".zeile")]
      .map((zeile) => [zeile.dataset.folgeUrl, zeile]));
    for (const eintrag of folgenStand.folgen) {
      const zeile = zeilen.get(eintrag.url);
      if (!zeile) continue;
      fillerBadgeSetzen(zeile, eintrag.filler);
      zeile.querySelector(".nummer").textContent = folgenNummer(eintrag);
    }
    folgenPositionSetzen(position);
  }
}

/**
 * Den Haken setzen. Die Liste danach neu zu holen ist nicht Sache dieser
 * Funktion: der Hauptprozess meldet den geaenderten Spoilerstand ohnehin, und
 * dieser eine Weg baut die Liste neu auf. Zwei Abrufe nebeneinander koennten
 * sich gegenseitig ueberholen und auf der falschen Staffel landen.
 */
async function gesehenSetzen(folgen, an) {
  const liste = folgen.map((eintrag) => ({ season: eintrag.staffel, episode: eintrag.folge }))
    .filter((eintrag) => eintrag.episode > 0);
  if (liste.length) await bruecke.gesehen?.(liste, an);
}

/** Die drei Schalter unter der Liste auf den gemeldeten Stand bringen. */
function spoilerSchalterZeichnen(regel) {
  if (!regel) return;
  const felder = [[spoilerEnabled, "enabled"], [spoilerRoomMinimum, "roomMinimum"],
    [spoilerShare, "shareWatchedWithRoom"]];
  for (const [feld, name] of felder) {
    if (feld) feld.checked = regel[name] === true;
  }
}

/**
 * Zu einer anderen Folge.
 *
 * Der Stand der laufenden geht vorher noch einmal hinaus - danach gilt die
 * neue, und was bis hierher geschaut wurde, waere sonst verloren.
 */
async function folgeWechseln(url, naechsteFolge = false) {
  if (!url || wechselLaeuft) return;
  const anfrage = { url, naechsteFolge, ladeId: null };
  raumWeiterAnfrage = naechsteFolge && inRunde ? anfrage : null;
  wechselAnfrage = anfrage;
  wechselLaeuft = true;
  weiterAbbrechen();
  standMelden(true);
  // Erst den Fehlerkasten weg, dann den Puffer zeigen: pufferZeigen richtet
  // sich nach ihm (und der Knopf in der Mitte nach beiden).
  fehlerKasten.hidden = true;
  pufferZeigen(true);
  let ergebnis;
  try { ergebnis = await (naechsteFolge ? bruecke.naechste(auftrag.id) : bruecke.wechseln(url)); }
  catch { ergebnis = { ok: false }; }
  if (wechselAnfrage !== anfrage) return;
  wechselAnfrage = null;
  wechselLaeuft = false;
  if (!ergebnis?.ok || !ergebnis.wartetAufRunde) raumWeiterAnfrage = null;
  if (!ergebnis || !ergebnis.ok) {
    aufgeben(ergebnis?.grund || "Die Folge ließ sich nicht öffnen.", "wechsel");
    return;
  }
  // Der neue Auftrag kommt ueber denselben Weg wie der erste; die Liste bleibt
  // stehen, nur ihre Markierung wandert.
  folgenPanel.hidden = true;
}

/* ------------------------------------------------- Hoster, Fassung, Untertitel */

/*
 * Zwei Fragen, zwei Felder.
 *
 * Vorher stand beides in einem: "Vidmoly · Fassung 1". Das beantwortete keine
 * der beiden Fragen gut - wer die Sprache wechseln wollte, musste sich durch
 * eine Liste arbeiten, in der jede Sprache so oft vorkam, wie es Hoster gibt.
 * Jetzt waehlt das eine Feld die Fassung und das andere den Hoster; das
 * Hosterfeld zeigt nur, was es zu dieser Fassung ueberhaupt gibt.
 */

/** Alles, was gerade zur Wahl steht - der Player behaelt es zwischen den Klicks. */
let hosterBestand = [];

/** Wie eine Fassung an dieser Kachel heisst. Das Wort schlaegt die Zahl. */
function fassungVon(eintrag) {
  return String(eintrag?.fassung || eintrag?.sprache || "").trim();
}

/**
 * VOE zuerst.
 *
 * Nicht Geschmack, sondern Erfahrung: VOEs Block laesst sich auspacken, er
 * liefert mehrere Stufen und die laengste Laufzeit. Steht er zur Wahl, ist er
 * die Vorgabe - bei der ersten Folge wie nach jedem Fassungswechsel.
 */
function bestenNehmen(eintraege) {
  const voe = eintraege.find((eintrag) => /voe/i.test(eintrag.hoster || ""));
  return voe || eintraege[0] || null;
}

function fassungSetzen(liste, laufender) {
  const eintraege = Array.isArray(liste) ? liste : [];
  const namen = [];
  for (const eintrag of eintraege) {
    const name = fassungVon(eintrag);
    if (name && !namen.includes(name)) namen.push(name);
  }
  fassungWahl.textContent = "";
  for (const name of namen) {
    const zeile = document.createElement("option");
    zeile.value = name;
    zeile.textContent = name;
    fassungWahl.appendChild(zeile);
  }
  // Eine einzige Fassung ist keine Wahl - dann steht sie nur da.
  fassungWahl.disabled = namen.length < 2;
  fassungWahl.hidden = namen.length === 0;
  const laufendeFassung = fassungVon(eintraege.find((eintrag) => eintrag.adresse === laufender));
  if (laufendeFassung) fassungWahl.value = laufendeFassung;
  else if (namen.length) fassungWahl.value = namen[0];
  return fassungWahl.value;
}

/**
 * Die Hosterliste in das Auswahlfeld - nur die zur gewaehlten Fassung.
 *
 * Beschriftet wird mit dem, was der Zuschauer wiedererkennt: dem Namen des
 * Hosters. Die Fassung steht nicht mehr dahinter; sie hat ihr eigenes Feld.
 */
function hosterSetzen(liste, laufender) {
  hosterBestand = Array.isArray(liste) ? liste : [];
  const fassung = fassungSetzen(hosterBestand, laufender);
  const passend = fassung
    ? hosterBestand.filter((eintrag) => fassungVon(eintrag) === fassung)
    : hosterBestand;

  hosterWahl.textContent = "";
  if (!laufender) {
    const auswahl = document.createElement("option");
    auswahl.value = "";
    auswahl.textContent = "Hoster wählen";
    auswahl.disabled = true;
    hosterWahl.appendChild(auswahl);
  }
  for (const eintrag of passend) {
    const zeile = document.createElement("option");
    zeile.value = eintrag.adresse;
    zeile.textContent = eintrag.hoster || "Hoster";
    hosterWahl.appendChild(zeile);
  }
  hosterWahl.disabled = passend.length === 0 || (Boolean(laufender) && passend.length < 2);
  if (laufender && passend.some((eintrag) => eintrag.adresse === laufender)) {
    hosterWahl.value = laufender;
  } else {
    hosterWahl.value = "";
  }
  quellenRechteSetzen();
}

/** Die Quelle der Runde bestimmt der Host; allein bleibt jede Fassung frei. */
function quellenWechselErlaubt() {
  return !inRunde || binHost;
}

function quellenRechteSetzen() {
  const gesperrt = !quellenWechselErlaubt();
  const fassungen = new Set(hosterBestand.map(fassungVon).filter(Boolean));
  const passend = fassungWahl.value
    ? hosterBestand.filter((eintrag) => fassungVon(eintrag) === fassungWahl.value)
    : hosterBestand;
  fassungWahl.disabled = gesperrt || fassungen.size < 2;
  hosterWahl.disabled = gesperrt || passend.length === 0 || (Boolean(hosterWahl.value) && passend.length < 2);
  fassungWahl.title = gesperrt ? "Die Fassung legt der Host der Watchparty fest" : "Fassung wählen";
  hosterWahl.title = gesperrt ? "Den Hoster legt der Host der Watchparty fest" : "Hoster wählen";
}

/**
 * Die Fassung wechseln.
 *
 * Genommen wird derselbe Hoster in der neuen Fassung, wenn es ihn dort gibt -
 * wer bei VOE war, bleibt bei VOE. Sonst der beste, den diese Fassung hergibt.
 */
/*
 * Tonspuren. Manche Dateien tragen mehrere Sprachen (Filmo: Deutsch und
 * Englisch in einem VOE-Master, gemessen 7.12.2026). Dann ist die Fassung keine
 * andere Datei, sondern eine andere Spur - und vorher blieb es "deutsch, egal
 * was man drueckt", weil hls.js immer die erste Spur nahm.
 */
const SPRACH_KUERZEL = [
  [/deutsch|german|^de/i, ["de", "deu", "ger", "deutsch", "german"]],
  [/engl/i, ["en", "eng", "english", "englisch"]],
  [/japan/i, ["ja", "jpn", "jap", "japanese", "japanisch"]]
];

function tonspurIndex(instanz, fassungName) {
  const spuren = instanz?.audioTracks || [];
  if (spuren.length < 2 || !fassungName) return -1;
  const eintrag = SPRACH_KUERZEL.find(([muster]) => muster.test(String(fassungName)));
  if (!eintrag) return -1;
  const kuerzel = eintrag[1];
  return spuren.findIndex((spur) => {
    const sprache = String(spur.lang || "").toLowerCase();
    const name = String(spur.name || "").toLowerCase();
    return kuerzel.includes(sprache) || kuerzel.includes(sprache.split("-")[0]) || kuerzel.some((k) => k.length > 3 && name.includes(k));
  });
}

function tonspurWaehlen(instanz, fassungName) {
  const index = tonspurIndex(instanz, fassungName);
  if (index < 0) return false;
  if (instanz.audioTrack !== index) instanz.audioTrack = index;
  return true;
}

function fassungWechseln(name) {
  if (!quellenWechselErlaubt()) return;
  const passend = hosterBestand.filter((eintrag) => fassungVon(eintrag) === name);
  if (!passend.length) return;
  // Traegt die laufende Datei diese Sprache als Spur, genuegt ein Spurwechsel:
  // sofort, ohne Neuladen, an derselben Stelle.
  if (hls && tonspurIndex(hls, name) >= 0) {
    tonspurWaehlen(hls, name);
    const jetzige = hosterBestand.find((eintrag) => eintrag.adresse === hosterWahl.value);
    const gleicher = passend.find((eintrag) => (eintrag.hoster || "").toLowerCase() === (jetzige?.hoster || "").toLowerCase())
      || bestenNehmen(passend);
    if (gleicher) bruecke.fassungGemerkt?.(gleicher.adresse);
    return;
  }
  const jetzige = hosterBestand.find((eintrag) => eintrag.adresse === hosterWahl.value);
  const gleicher = jetzige
    ? passend.find((eintrag) => (eintrag.hoster || "").toLowerCase() === (jetzige.hoster || "").toLowerCase())
    : null;
  const ziel = gleicher || bestenNehmen(passend);
  if (ziel) hosterWechseln(ziel.adresse);
}

async function hosterWechseln(link) {
  if (!quellenWechselErlaubt() || !link || wechselLaeuft) return;
  const anfrage = { url: auftrag?.url, ladeId: null };
  wechselAnfrage = anfrage;
  wechselLaeuft = true;
  const stelle = Number(bild.currentTime) || 0;
  standMelden(true);
  // Erst den Fehlerkasten weg, dann den Puffer zeigen: pufferZeigen richtet
  // sich nach ihm (und der Knopf in der Mitte nach beiden).
  fehlerKasten.hidden = true;
  pufferZeigen(true);
  let ergebnis;
  try { ergebnis = await bruecke.hoster(link, stelle); }
  catch { ergebnis = { ok: false }; }
  if (wechselAnfrage !== anfrage) return;
  wechselAnfrage = null;
  wechselLaeuft = false;
  if (!ergebnis || !ergebnis.ok) {
    aufgeben(ergebnis?.grund || "Dieser Hoster gibt nichts her.", "hosterwechsel");
  }
}

/**
 * Die Untertitelspuren.
 *
 * Sie stehen bei HLS in der Playlist und werden von hls.js gemeldet; bei einer
 * einzelnen Datei gibt es sie nicht. "Aus" steht immer oben - eine Spur, die
 * sich nicht abschalten laesst, waere schlimmer als keine.
 */
let untertitelSpuren = [];
let untertitelVorgabe = window.ElfixUntertitelwahl.normalisieren(null);

function untertitelAnwenden(nummer) {
  if (hls) {
    hls.subtitleTrack = nummer;
    hls.subtitleDisplay = nummer >= 0;
  } else {
    for (let i = 0; i < bild.textTracks.length; i += 1) {
      bild.textTracks[i].mode = i === nummer ? "showing" : "disabled";
    }
  }
}

function untertitelSetzen(spuren) {
  untertitelSpuren = Array.from(spuren || []);
  untertitelWahl.textContent = "";
  const aus = document.createElement("option");
  aus.value = "-1";
  aus.textContent = "Untertitel aus";
  untertitelWahl.appendChild(aus);
  (spuren || []).forEach((spur, nummer) => {
    const zeile = document.createElement("option");
    zeile.value = String(nummer);
    zeile.textContent = spur.name || spur.label || spur.lang || spur.language || `Spur ${nummer + 1}`;
    untertitelWahl.appendChild(zeile);
  });
  /*
   * Kein Feld, wo es nichts zu waehlen gibt.
   *
   * Vorher stand "Untertitel aus" auch dann da, wenn die Quelle gar keine
   * Spuren mitbringt - nur blass. Ein abgeblendetes Feld sieht aus wie eines,
   * das gerade nicht geht; tatsaechlich gibt es dort nie etwas. Es ganz
   * wegzulassen ist ehrlicher und macht die Leiste kuerzer.
   */
  const hatSpuren = Boolean((spuren || []).length);
  untertitelWahl.hidden = !hatSpuren;
  untertitelWahl.disabled = !hatSpuren;
  const nummer = window.ElfixUntertitelwahl.waehlen(untertitelSpuren, untertitelVorgabe);
  untertitelWahl.value = String(nummer);
  untertitelAnwenden(nummer);
}

/* -------------------------------------------------------------- Der Stand */

/**
 * Was der Hauptprozess ueber die Wiedergabe erfaehrt.
 *
 * Im Takt und nicht bei jedem Bild: `timeupdate` kommt viermal je Sekunde, und
 * viermal je Sekunde durch die Prozessgrenze zu gehen, um dieselbe Zahl um 0,25
 * zu erhoehen, waere Arbeit ohne Ertrag. Bei Pause, Sprung und Ende geht die
 * Meldung sofort - das sind die Augenblicke, in denen der Stand zaehlt.
 */
/**
 * Ist die Stelle des Videos noch keine Auskunft?
 *
 * Solange eine Quelle laedt, steht `currentTime` auf 0 und das Video gilt als
 * angehalten - auch wenn der Player gleich bei Minute 20 weitermacht. Wer das
 * meldet, behauptet "pausiert bei 0". Am 9.12.2026 genau so in einer Runde
 * mit AnimeJaNai: dort wartet der Player vor dem Start einige Sekunden auf den
 * Hochrechner, ohne Quelle. War er Host, nahm das Relay den Puls als Stand der
 * Runde - laufende Geraete wurden auf 0 "nachgehalten", eine frische Pause auf
 * 0 ausgerichtet ("manchmal auf 0 Sekunden zurueckgesetzt"). Dasselbe bei jedem
 * Neuladen der Quelle mitten in der Folge (Rueckfall vom Hochrechner-Strom).
 *
 * Keine Auskunft ist die Stelle, solange das Video gar kein Medium hat
 * (readyState 0) oder noch bei 0 steht, obwohl eine Startstelle aussteht.
 * Hat der Player seine Startstelle angesprungen oder spielt er
 * (`standBereit`), gilt sie immer - ebenso eine Stelle, auf die Runde oder
 * Fernbedienung ihn schon vorher gestellt haben.
 */
function stelleUnbekannt() {
  if (standBereit || bild.ended) return false;
  if (bild.readyState === 0) return true;
  return (Number(bild.currentTime) || 0) < 1 && Number(auftrag?.startzeit) > 1;
}

function standMelden(sofort = false) {
  if (resetWartetAufAuftrag) return;
  // Gesperrt ist genau der falsche Fall: die Stelle steht noch nicht, der
  // Player laedt oder hat seine Startstelle noch nicht angesprungen.
  if (stelleUnbekannt()) return;
  vorratPruefen();
  const jetzt = Date.now();
  if (!sofort && jetzt - zuletztGemeldet < 5000) return;
  zuletztGemeldet = jetzt;
  bruecke.stand({
    auftragId: auftrag?.id,
    stelle: Number(bild.currentTime) || 0,
    dauer: Number.isFinite(bild.duration) ? bild.duration : 0,
    gelaufen,
    laeuft: !bild.paused && !bild.ended,
    stumm: bild.muted || bild.volume === 0,
    beendet: Boolean(bild.ended)
  });
}

/* ------------------------------------------------------- Die naechste Folge */

/*
 * Ab wann der Knopf zur naechsten Folge dasteht.
 *
 * Ab Beginn eines belegten Abspanns, sonst ab der bisherigen Prozentschwelle.
 * Das Angebot startet keinen Countdown; Autoplay bleibt am Medienende.
 *
 * Die Zahl kommt aus dem Auftrag, damit sie nicht an zwei Stellen steht.
 */
let weiterAbProzent = 90;

function weiterKnopfZeigen() {
  // Der Countdown bringt bereits Titel, "Jetzt" und "Abbrechen" mit. Die
  // gleich positionierte Hinweis-Karte waere in diesem Zustand nur doppelt
  // und liegt ueber seinen Aktionen.
  if (!naechste || weiterUhr) {
    knopfWeiter.hidden = true;
    return;
  }
  const dauer = Number(bild.duration);
  const prozent = Number.isFinite(dauer) && dauer > 0
    ? (bild.currentTime / dauer) * 100
    : 0;
  // Ohne obere Grenze: sonst verschwindet er in den letzten Sekunden wieder,
  // bevor der Uebergang greift. Dieselbe Ueberlegung wie drueben.
  const abspann = skipAn ? skipSegmente.filter(segment => segment && segment.type === "outro"
    && !segment.absent && Number.isFinite(segment.start) && Number.isFinite(segment.end)
    && segment.start >= 0 && segment.end > segment.start && segment.end <= dauer) : [];
  const dran = abspann.length
    ? bild.currentTime >= Math.min(...abspann.map(segment => segment.start))
    : prozent >= weiterAbProzent;
  if (dran && knopfWeiter.hidden) {
    // Einmal, beim Erreichen der Schwelle: die Karte soll auffallen, auch wenn
    // die Leiste gerade weg ist. Danach richtet sie sich nach den Schichten.
    knopfWeiter.hidden = false;
    schichtenZeigen();
  } else if (!dran) {
    knopfWeiter.hidden = true;
  }
}

/*
 * Was oben steht.
 *
 * "Attack on Titan · Staffel 4 Folge 13" sagt, wo man ist - aber nicht, was
 * man sieht. Der Name der Folge steht in der Folgenliste und kommt mit ihr
 * nach; bis dahin bleibt die Zeile eben kuerzer. Nachgeschoben wird nur, was
 * wirklich ankommt: ein leerer Name aendert nichts.
 */
let kopfBasis = "";

function kopfTitelSetzen(basis, folgentitel) {
  if (basis) kopfBasis = basis;
  const name = String(folgentitel || "").trim();
  document.getElementById("titel").textContent = name
    ? `${kopfBasis} · ${name}`
    : kopfBasis;
}

function naechsteSetzen(wert) {
  naechste = wert && wert.url ? wert : null;
  weiterKnopfZeigen();
  if (naechste) {
    knopfWeiter.title = `Nächste Folge: ${naechste.beschriftung || ""}`;
    document.getElementById("weiterKnopfTitel").textContent = naechste.beschriftung || "";
  }
}

/**
 * Der Uebergang.
 *
 * Sichtbar heruntergezaehlt, damit ein Abbruch moeglich bleibt - wer den
 * Abspann sehen will, soll ihn sehen. Und ohne naechste Folge passiert gar
 * nichts: das Ende einer Serie ist kein Fehler.
 */
function weiterAnbieten() {
  if (queueUebernimmt()) return;
  if (weiterVerworfen) return;
  // Kurz vor dem Ende ist das Video noch nicht als beendet markiert. Ab dann
  // gilt ein Pause- oder Pufferereignis dem Zuschauer, nicht dem Autoplay.
  // Am echten Ende darf der Uebergang dagegen trotz `paused` beginnen.
  if ((bild.paused && !bild.ended) || puffert) return;
  // Ohne Zaehler passiert nichts von selbst - der Knopf "Nächste ›" steht
  // trotzdem da, genau wie es die Einstellung verspricht.
  if (!naechste || weiterUhr || weiterZaehler <= 0) return;
  weiterRest = weiterZaehler;
  weiterTitel.textContent = naechste.beschriftung || "";
  weiterZahl.textContent = String(weiterRest);
  weiterKasten.hidden = false;
  weiterUhr = setInterval(() => {
    // `clearInterval` verhindert weitere Takte, ein bereits eingeplanter
    // Takt darf aber ebenfalls nie waehrend Pause oder Puffer wechseln.
    if ((bild.paused && !bild.ended) || puffert) {
      weiterAbbrechen();
      return;
    }
    weiterRest -= 1;
    weiterZahl.textContent = String(Math.max(0, weiterRest));
    if (weiterRest <= 0) {
      const ziel = naechste?.url || "";
      weiterAbbrechen();
      // Schlafmodus: nach zwei Folgen ohne Eingabe erst fragen.
      if (schlafFragen(ziel)) return;
      schlafFolgenOhneEingabe += 1;
      folgeWechseln(ziel, true);
    }
  }, 1000);
  weiterKnopfZeigen();
}

/*
 * Schlafmodus (8.12.2026: "fragt ob du noch wach bist").
 *
 * Gezaehlt werden Folgen, die von selbst angefangen haben, ohne dass dazwischen
 * eine Taste, ein Klick oder das Mausrad kam. Ab zwei fragt der Player vor der
 * naechsten, statt die Nacht durchzuspielen. Kommt keine Antwort, bleibt es
 * beim Ende der Folge - die Stelle ist gespeichert, "Weiterschauen" geht morgen
 * da weiter. In einer Watchparty nie: dort entscheidet die Runde.
 */
const SCHLAF_NACH_FOLGEN = 2;
const SCHLAF_FRIST_S = 60;
let schlafFolgenOhneEingabe = 0;
let schlafUhr = 0;

function schlafEingabe() {
  schlafFolgenOhneEingabe = 0;
}
for (const art of ["keydown", "pointerdown", "wheel"]) {
  window.addEventListener(art, schlafEingabe, { capture: true, passive: true });
}

function schlafFragen(ziel) {
  if (!auftrag?.schlafmodus || inRunde || !ziel) return false;
  if (schlafFolgenOhneEingabe < SCHLAF_NACH_FOLGEN) return false;
  const kasten = document.getElementById("wach");
  if (!kasten) return false;
  kasten.hidden = false;
  document.getElementById("wachWeiter")?.focus();
  let rest = SCHLAF_FRIST_S;
  const uhr = document.getElementById("wachUhr");
  const zeigen = () => { if (uhr) uhr.textContent = `Ohne Antwort ist in ${rest} s Schluss für heute.`; };
  zeigen();
  clearInterval(schlafUhr);
  schlafUhr = setInterval(() => {
    rest -= 1;
    zeigen();
    if (rest <= 0) {
      clearInterval(schlafUhr);
      if (uhr) uhr.textContent = "Gute Nacht 😴 – die Stelle ist gespeichert.";
      document.getElementById("wachText").textContent = "Wenn du wieder da bist, drück einfach „Ja, weiterschauen“.";
    }
  }, 1000);
  document.getElementById("wachWeiter").onclick = () => {
    clearInterval(schlafUhr);
    kasten.hidden = true;
    schlafFolgenOhneEingabe = 0;
    folgeWechseln(ziel, true);
  };
  document.getElementById("wachStopp").onclick = () => {
    clearInterval(schlafUhr);
    kasten.hidden = true;
    beenden("schlafmodus");
  };
  return true;
}

/*
 * Der Autoplay-Schalter.
 *
 * Er zeigt, was gilt, und schaltet um. Entschieden wird drueben - zurueck
 * kommt der neue Zaehler, also dieselbe Zahl, nach der sich auch der Uebergang
 * richtet. Null heisst aus.
 */
function autoZeigen() {
  const an = weiterZaehler > 0;
  knopfAuto.classList.toggle("aus", !an);
  // Der Zustand steht im Wort und nicht nur in der Farbe: "Autoplay an" ist
  // ohne Nachdenken zu lesen, ein blasses "Auto" nicht - erst recht nicht
  // neben der Qualitaetswahl, die ebenfalls "Automatisch" anbietet.
  knopfAuto.textContent = an ? "Autoplay an" : "Autoplay aus";
  knopfAuto.setAttribute("aria-pressed", an ? "true" : "false");
  knopfAuto.title = an
    ? "Nächste Folge startet von selbst - zum Abschalten klicken"
    : "Nächste Folge startet nicht von selbst - zum Einschalten klicken";
}

async function autoUmschalten() {
  const neuerZaehler = await bruecke.autoplay(weiterZaehler <= 0);
  weiterZaehler = Number(neuerZaehler) || 0;
  if (weiterZaehler > 0) weiterVerworfen = false;
  if (weiterZaehler <= 0) weiterAbbrechen();
  autoZeigen();
}

async function schlussUmschalten() {
  const neuerZaehler = await bruecke.schlussNachFolge(true);
  weiterZaehler = Number(neuerZaehler) || 0;
  weiterAbbrechen();
  autoZeigen();
}

function weiterAbbrechen() {
  if (weiterUhr) clearInterval(weiterUhr);
  weiterUhr = 0;
  weiterKasten.hidden = true;
  // Nach einem bewussten Abbruch bleibt die naechste Folge erreichbar. Der
  // normale Schwellencheck entscheidet dabei weiterhin, ob die Karte gehoert.
  weiterKnopfZeigen();
}

/* ------------------------------------------------------------- Die Horcher */

document.getElementById("spielen").addEventListener("click", spielenUmschalten);
knopfMitte.addEventListener("click", spielenUmschalten);
knopfZurueck.addEventListener("click", () => springen(-10));
knopfVor.addEventListener("click", () => springen(10));
document.getElementById("ton").addEventListener("click", tonUmschalten);
document.getElementById("gross").addEventListener("click", () => bruecke.vollbild(true));
document.getElementById("zu").addEventListener("click", () => beenden("knopf"));
knopfHosterSeite.addEventListener("click", async () => {
  const aktuell = auftrag;
  if (!aktuell || aktuell.adresse || knopfHosterSeite.disabled) return;
  knopfHosterSeite.disabled = true;
  hosterSeiteHinweis.hidden = true;
  const ergebnis = await Promise.resolve().then(() => bruecke.anbieterSeite(aktuell.id))
    .catch(() => "fehlgeschlagen");
  if (auftrag !== aktuell) return;
  knopfHosterSeite.disabled = false;
  hosterSeiteHinweis.textContent = "Die Hoster-Seite konnte nicht geöffnet werden.";
  hosterSeiteHinweis.hidden = ergebnis !== "fehlgeschlagen";
});
document.getElementById("zurueckZumHoster").addEventListener("click", () => {
  fehlerKasten.hidden = true;
  vorbereitungZeigen(watchpartyVorbereitung);
  spielenZeichnen();
  folgenZeigen();
});
document.getElementById("folgenKnopf").addEventListener("click", () => {
  if (folgenPanel.hidden) folgenZeigen();
  else folgenPanel.hidden = true;
});
document.getElementById("folgenZu").addEventListener("click", () => { folgenPanel.hidden = true; });
knopfWeiter.addEventListener("click", () => folgeWechseln(naechste?.url || "", true));
knopfMarke.addEventListener("click", markeNutzen);
document.getElementById("weiterJetzt").addEventListener("click", () => {
  const ziel = naechste?.url || "";
  weiterAbbrechen();
  folgeWechseln(ziel, true);
});
document.getElementById("weiterAbbruch").addEventListener("click", () => {
  weiterVerworfen = true;
  weiterAbbrechen();
});
document.getElementById("weiterSchluss").addEventListener("click", schlussUmschalten);
knopfAuto.addEventListener("click", autoUmschalten);
// Doppelklick aufs Bild ist Vollbild - wie in jedem anderen Player. Ohne ihn
// schaltete ein Doppelklick nur zweimal Pause/Weiter, und in einer Watchparty
// hiess das: die ganze Runde haelt an und startet neu, bei jedem Versuch
// (gemessen 2.0.84: vier Paare Pause/Play im Abstand von 0,3-0,4 s).
// Allein schaltet der erste Klick sofort und der zweite nimmt ihn zurueck. In
// der Runde wartet der Klick, bis klar ist, dass kein zweiter kommt - sonst
// gingen trotzdem zwei Befehle an alle.
const DOPPELKLICK_MS = 280;
let klickWartet = 0;
let letzterKlick = 0;
bild.addEventListener("click", () => {
  // Ein Klick, der nur ein offenes Menue wegnehmen soll, haelt nicht auch noch
  // den Film an. Das Menue geht weg, mehr nicht - der naechste Klick spielt.
  if (wahlOffen()) { wahlAlleZu(); return; }
  const jetzt = Date.now();
  const zweiter = jetzt - letzterKlick < DOPPELKLICK_MS;
  letzterKlick = zweiter ? 0 : jetzt;
  if (zweiter) {
    if (klickWartet) { clearTimeout(klickWartet); klickWartet = 0; }
    else if (!inRunde) spielenUmschalten();
    bruecke.vollbild(true);
    return;
  }
  if (!inRunde) { spielenUmschalten(); return; }
  klickWartet = setTimeout(() => { klickWartet = 0; spielenUmschalten(); }, DOPPELKLICK_MS);
});
knopfMini.addEventListener("click", miniUmschalten);
bild.addEventListener("enterpictureinpicture", () => { spulVorschauVerbergen(); bruecke.miniStatus?.(true); miniZeigen(); upscalingZeigen(); });
window.addEventListener("pagehide", () => { spulVorschauVerbergen(); spulVorschau.zerstoeren(); });
bild.addEventListener("leavepictureinpicture", () => { bruecke.miniStatus?.(false); miniZeigen(); upscalingZeigen(); });
bild.addEventListener("loadeddata", miniZeigen);
bild.addEventListener("emptied", miniZeigen);
miniZeigen();

// Die Systemknöpfe des Mini-Players benutzen dieselben Watchparty-Wege.
if (navigator.mediaSession) {
  const aktionen = {
    play: () => {
      letzteEingabe.zeit = Date.now(); letzteEingabe.art = "Systemknopf play";
      if (bild.paused && !startAusstehend) spielenUmschalten();
    },
    pause: () => {
      letzteEingabe.zeit = Date.now(); letzteEingabe.art = "Systemknopf pause";
      if (inRunde) pauseAnfordern(); else bild.pause();
    }
  };
  for (const [aktion, tun] of Object.entries(aktionen)) {
    try { navigator.mediaSession.setActionHandler(aktion, tun); } catch { /* Plattform ohne diesen Systemknopf. */ }
  }
}

regler.addEventListener("pointermove", (ereignis) => {
  reglerMausX = ereignis.clientX;
  if (vorschauMausRahmen) return;
  vorschauMausRahmen = requestAnimationFrame(() => {
    vorschauMausRahmen = 0;
    if (reglerMausX === null) return;
    reglerHinweisZeigen();
    const rahmen = regler.getBoundingClientRect();
    if (rahmen.width > 0) spulVorschauZeigen((reglerMausX - rahmen.left) / rahmen.width * bild.duration);
  });
});
regler.addEventListener("pointerleave", () => {
  reglerMausX = null;
  if (!reglerGefasst) spulVorschauVerbergen();
  reglerHinweisZeigen();
});
regler.addEventListener("pointerdown", () => { reglerGefasst = !regler.disabled; });
regler.addEventListener("pointercancel", () => { reglerGefasst = false; spulVorschauVerbergen(); });
regler.addEventListener("blur", () => { reglerGefasst = false; spulVorschauVerbergen(); });
regler.addEventListener("pointerup", () => { reglerGefasst = false; });

regler.addEventListener("input", () => {
  if (!lokalesSpulenErlaubt()) return;
  const ziel = Number(regler.value) / 1000 * bild.duration;
  if (!Number.isFinite(ziel)) return;
  anzeigeStelle.textContent = zeit(ziel);
  spulVorschauZeigen(ziel);
});
regler.addEventListener("change", async () => {
  reglerGefasst = false;
  spulVorschauVerbergen();
  if (!lokalesSpulenErlaubt()) return;
  if (!Number.isFinite(bild.duration) || bild.duration <= 0) return;
  const ziel = (Number(regler.value) / 1000) * bild.duration;
  const quelle = quellenGeneration;
  if (!await stelleSetzen(ziel, startAuftrag) || quelle !== quellenGeneration) return;
  tatMelden("seek");
});
let sprachchatLeiser = false;
function sprachchatLautstaerkeAnwenden() {
  bild.volume = (Number(lautstaerke.value) / 100) * (sprachchatLeiser ? 0.3 : 1);
}
bruecke.aufSprachchatDucking?.((active) => {
  sprachchatLeiser = active;
  sprachchatLautstaerkeAnwenden();
});
lautstaerke.addEventListener("input", () => {
  sprachchatLautstaerkeAnwenden();
  bild.muted = bild.volume === 0;
  knopfTon.textContent = bild.muted ? "🔇" : "🔊";
  lautstaerkeMerken();
});
// Das Mausrad ueber dem Regler stellt ihn in Fuenferschritten - zielen mit
// der Maus auf einen 72 px breiten Regler ist im kleinen Fenster muehsam.
lautstaerke.addEventListener("wheel", (ereignis) => {
  ereignis.preventDefault();
  const schritt = ereignis.deltaY < 0 ? 5 : -5;
  lautstaerke.value = String(Math.max(0, Math.min(100, Number(lautstaerke.value) + schritt)));
  lautstaerke.dispatchEvent(new Event("input"));
}, { passive: false });
lautstaerkeLaden();

/* ------------------------------------------------------------------ Ton */

/*
 * Die Ton-Kette (8.12.2026: "ich will das man bei elfix sound einstellungen hat").
 *
 *   <video> -> Nachtmodus (Kompressor + Aufholen) -> Angleichen (langsam
 *   nachgefuehrte Verstaerkung) -> Boost -> Begrenzer -> Ausgang
 *
 * Sie entsteht erst, wenn eine Einstellung sie braucht: createMediaElementSource
 * laesst sich nicht zuruecknehmen, ab da laeuft der Ton immer durch die Kette.
 * Ausgeschaltet stehen ihre Glieder dann neutral. Lautstaerkeregler, Stumm und
 * das Leiserstellen beim Sprachchat wirken weiter - sie greifen vor der Kette
 * (gemessen in Electron 45: Pegel 0,345 bei 100 %, 0,069 bei 20 %).
 *
 * Das Ausgabegeraet: ohne Kette ueber bild.setSinkId, mit Kette ueber ein
 * unsichtbares <audio> - AudioContext.setSinkId gibt es in Electron 45 nicht.
 * Gefunden wird es ueber den Namen; die Kennung ist je Fenster eine andere.
 */
const TON_ZIEL_DB = -20;
const TON_SCHWELLE_DB = -50;
const TON_MEHR_DB = 12;
const TON_WENIGER_DB = -10;
let tonEinstellung = { angleichen: true, nachtmodus: false, start: "zuletzt", boost: 100, ausgabe: "" };
let tonKette = null;
let tonStartGesetzt = false;

/**
 * Ein Schritt des Angleichens - ohne Web-Audio, damit er pruefbar ist.
 * Der Pegel ist der gemessene Effektivwert in dB, schon um den
 * Lautstaerkeregler bereinigt; leise Pausen unter der Schwelle zaehlen nicht.
 * Die ersten sechs Sekunden pendelt es schnell ein, danach traege, damit ein
 * leiser Dialog nach einer lauten Szene nicht hochgezogen wird.
 */
function tonAngleichSchritt(stand, pegelDb, sekunden) {
  const bisher = stand || {};
  if (!Number.isFinite(pegelDb) || pegelDb < TON_SCHWELLE_DB) {
    return { schaetzung: bisher.schaetzung ?? null, gemessen: bisher.gemessen || 0, verstaerkungDb: bisher.verstaerkungDb || 0 };
  }
  const gemessen = (bisher.gemessen || 0) + sekunden;
  const traegheit = gemessen < 6 ? 1.5 : 8;
  const anteil = 1 - Math.exp(-sekunden / traegheit);
  const schaetzung = bisher.schaetzung == null ? pegelDb : bisher.schaetzung + anteil * (pegelDb - bisher.schaetzung);
  const verstaerkungDb = Math.max(TON_WENIGER_DB, Math.min(TON_MEHR_DB, TON_ZIEL_DB - schaetzung));
  return { schaetzung, gemessen, verstaerkungDb };
}

function tonBrauchtKette(einstellung) {
  return einstellung.angleichen === true || einstellung.nachtmodus === true || Number(einstellung.boost) > 100;
}

function tonKetteBauen() {
  if (tonKette) return tonKette;
  // Ohne Web-Audio (Pruefsandkasten, sehr alte Umgebung) spielt der Ton wie
  // bisher direkt - nur ohne Angleichen, Nachtmodus und Boost.
  if (typeof AudioContext !== "function") return null;
  const kontext = new AudioContext({ latencyHint: "playback" });
  const quelle = kontext.createMediaElementSource(bild);
  const nacht = kontext.createDynamicsCompressor();
  const nachtAufholen = kontext.createGain();
  const analyse = kontext.createAnalyser();
  analyse.fftSize = 2048;
  const angleich = kontext.createGain();
  const boost = kontext.createGain();
  // Der Begrenzer faengt ab, was Angleichen und Boost ueber 0 dB heben wuerden.
  const begrenzer = kontext.createDynamicsCompressor();
  begrenzer.threshold.value = -1.5;
  begrenzer.knee.value = 0;
  begrenzer.ratio.value = 20;
  begrenzer.attack.value = 0.002;
  begrenzer.release.value = 0.1;
  quelle.connect(nacht);
  nacht.connect(nachtAufholen);
  nachtAufholen.connect(analyse);
  nachtAufholen.connect(angleich);
  angleich.connect(boost);
  boost.connect(begrenzer);
  begrenzer.connect(kontext.destination);
  tonKette = { kontext, nacht, nachtAufholen, analyse, angleich, boost, begrenzer,
    puffer: new Float32Array(analyse.fftSize), stand: null, uhr: 0, strom: null, element: null, geraet: "" };
  bild.addEventListener("play", () => { kontext.resume().catch(() => {}); });
  return tonKette;
}

function tonMessen() {
  const kette = tonKette;
  if (!kette || !tonEinstellung.angleichen || bild.paused || bild.muted || bild.volume <= 0) return;
  kette.analyse.getFloatTimeDomainData(kette.puffer);
  let summe = 0;
  for (const wert of kette.puffer) summe += wert * wert;
  const effektiv = Math.sqrt(summe / kette.puffer.length);
  // Der Regler wirkt vor der Kette: ohne diese Bereinigung wuerde Angleichen
  // jedes Leiserdrehen sofort wieder ausgleichen.
  const pegelDb = effektiv > 0 ? 20 * Math.log10(effektiv / bild.volume) : -Infinity;
  kette.stand = tonAngleichSchritt(kette.stand, pegelDb, 0.25);
  kette.angleich.gain.setTargetAtTime(Math.pow(10, kette.stand.verstaerkungDb / 20), kette.kontext.currentTime, 1);
}

async function tonAusgabeSetzen() {
  const name = tonEinstellung.ausgabe || "";
  let kennung = "";
  if (name && navigator.mediaDevices?.enumerateDevices) {
    try {
      const geraet = (await navigator.mediaDevices.enumerateDevices())
        .find((eintrag) => eintrag.kind === "audiooutput" && eintrag.label === name);
      kennung = geraet?.deviceId || "";
    } catch { kennung = ""; }
  }
  const kette = tonKette;
  if (!kette) {
    if (typeof bild.setSinkId === "function") await bild.setSinkId(kennung).catch(() => {});
    return;
  }
  if (kette.geraet === kennung) return;
  kette.geraet = kennung;
  kette.begrenzer.disconnect();
  if (!kennung) {
    kette.element?.pause();
    kette.begrenzer.connect(kette.kontext.destination);
    return;
  }
  if (!kette.element) {
    kette.strom = kette.kontext.createMediaStreamDestination();
    kette.element = new Audio();
    kette.element.srcObject = kette.strom.stream;
  }
  kette.begrenzer.connect(kette.strom);
  await kette.element.setSinkId(kennung).catch(() => {});
  kette.element.play().catch(() => {});
}

function tonAnwenden(neu) {
  tonEinstellung = { ...tonEinstellung, ...(neu && typeof neu === "object" ? neu : {}) };
  if (!tonKette && !tonBrauchtKette(tonEinstellung)) {
    tonAusgabeSetzen().catch(() => {});
    return;
  }
  const kette = tonKetteBauen();
  if (!kette) {
    tonAusgabeSetzen().catch(() => {});
    return;
  }
  const jetzt = kette.kontext.currentTime;
  if (tonEinstellung.nachtmodus) {
    kette.nacht.threshold.setValueAtTime(-28, jetzt);
    kette.nacht.knee.setValueAtTime(12, jetzt);
    kette.nacht.ratio.setValueAtTime(4, jetzt);
    kette.nacht.attack.setValueAtTime(0.01, jetzt);
    kette.nacht.release.setValueAtTime(0.25, jetzt);
    kette.nachtAufholen.gain.setValueAtTime(Math.pow(10, 5 / 20), jetzt);
  } else {
    kette.nacht.threshold.setValueAtTime(0, jetzt);
    kette.nacht.ratio.setValueAtTime(1, jetzt);
    kette.nachtAufholen.gain.setValueAtTime(1, jetzt);
  }
  kette.boost.gain.setTargetAtTime(Math.max(1, Math.min(2, Number(tonEinstellung.boost) / 100 || 1)), jetzt, 0.1);
  clearInterval(kette.uhr);
  if (tonEinstellung.angleichen) {
    kette.uhr = setInterval(tonMessen, 250);
  } else {
    kette.stand = null;
    kette.angleich.gain.setTargetAtTime(1, jetzt, 0.3);
  }
  tonAusgabeSetzen().catch(() => {});
}

/** Neuer Auftrag: Einstellungen uebernehmen, Angleichen neu einpendeln, einmal die Start-Lautstaerke. */
function tonAuftrag(ton) {
  if (tonKette) tonKette.stand = null;
  tonAnwenden(ton);
  if (!tonStartGesetzt && typeof tonEinstellung.start === "number") {
    lautstaerke.value = String(Math.max(0, Math.min(100, tonEinstellung.start)));
    sprachchatLautstaerkeAnwenden();
    bild.muted = bild.volume === 0;
    knopfTon.textContent = bild.muted ? "🔇" : "🔊";
  }
  tonStartGesetzt = true;
}
bruecke.aufTon?.((ton) => tonAnwenden(ton));
stufenWahl.addEventListener("change", () => {
  if (!hls) return;
  hls.currentLevel = Number(stufenWahl.value);
  // Auch eine Änderung bei ausgeschalteter KI macht die alte Ausgabe ungültig.
  hochrechnerNachzug = null;
  ueberAbbauen();
  hochrechnerAntwort = null;
  if (hochrechnerGewuenscht()) {
    hochrechnerWartezeit(`${hochrechnerName()} übernimmt Bildqualität`);
    hochrechnerNachziehen();
  }
});
tempoWahl.addEventListener("change", () => tempoSetzen(tempoWahl.value, true));
hosterWahl.addEventListener("change", () => hosterWechseln(hosterWahl.value));
fassungWahl.addEventListener("change", () => fassungWechseln(fassungWahl.value));
untertitelWahl.addEventListener("change", () => {
  const nummer = Number(untertitelWahl.value);
  untertitelVorgabe = window.ElfixUntertitelwahl.merken(untertitelSpuren[nummer]);
  bruecke.untertitelMerken?.(auftrag?.id, untertitelVorgabe);
  untertitelAnwenden(nummer);
});
function nativeUntertitelNachladen() {
  if (!hls) untertitelSetzen(Array.from(bild.textTracks));
}
bild.textTracks.addEventListener("addtrack", nativeUntertitelNachladen);
bild.textTracks.addEventListener("removetrack", nativeUntertitelNachladen);
bild.addEventListener("loadedmetadata", nativeUntertitelNachladen);

document.addEventListener("mousemove", schichtenZeigen);
// Ein Klick daneben macht das offene Menue zu - das erwartet jeder, und ohne
// es bliebe es stehen, bis man den Knopf noch einmal traefe.
document.addEventListener("click", () => wahlAlleZu());
document.addEventListener("keydown", (ereignis) => {
  // Die nativen Tasten eines fokussierten Reglers gehoeren nur dem Regler.
  // Sonst veraendert ein Pfeil zugleich die feine Range-Stufe und die grobe
  // Player-Position bzw. Lautstaerke; Leertaste pausierte sogar den Film.
  if (ereignis.target instanceof HTMLInputElement && ereignis.target.type === "range") return;
  // Wer im Chat schreibt, bedient ein Textfeld und nicht den Film. Die
  // Chat-Komponente behandelt Enter und Escape selbst; alle anderen
  // Player-Shortcuts bleiben hier vollstaendig draussen.
  if (ereignis.target instanceof HTMLInputElement || ereignis.target instanceof HTMLTextAreaElement
    || ereignis.target.isContentEditable) return;
  // Auf einem Knopf ist die Leertaste seine native Aktivierung. Insbesondere
  // ein Staffelreiter darf dabei nicht zugleich den Film anhalten.
  if (ereignis.key === " " && ereignis.target instanceof HTMLButtonElement) return;
  schichtenZeigen();
  // Steht ein Menue offen, gehoeren die Tasten ihm. Pfeile, OK und Escape hat
  // es schon abgefangen (Wahl.taste); alles Uebrige - Leertaste, f, e - taete
  // hinter dem Menue etwas, das gerade niemand sehen kann.
  if (wahlOffen()) {
    if (ereignis.key === "Escape") wahlAlleZu();
    return;
  }
  const taste = ereignis.key;
  if (taste === " " || taste === "k") { ereignis.preventDefault(); spielenUmschalten(); }
  else if (taste === "ArrowLeft" || taste === "j") springen(ereignis.shiftKey ? -30 : -10);
  else if (taste === "ArrowRight" || taste === "l") springen(ereignis.shiftKey ? 30 : 10);
  else if (/^[0-9]$/.test(taste) && !ereignis.ctrlKey && !ereignis.altKey) springenAuf(Number(taste) / 10);
  else if (taste === "ArrowUp") { lautstaerke.value = String(Math.min(100, Number(lautstaerke.value) + 5)); lautstaerke.dispatchEvent(new Event("input")); }
  else if (taste === "ArrowDown") { lautstaerke.value = String(Math.max(0, Number(lautstaerke.value) - 5)); lautstaerke.dispatchEvent(new Event("input")); }
  else if (taste === "<" || taste === ",") tempoSchieben(-1);
  else if (taste === ">" || taste === ".") tempoSchieben(1);
  else if (taste === "m") tonUmschalten();
  else if (taste === "f") bruecke.vollbild(true);
  else if (taste === "e") { if (folgenPanel.hidden) folgenZeigen(); else folgenPanel.hidden = true; }
  else if (taste === "n" && naechste) folgeWechseln(naechste.url, true);
  else if (taste === "s") markeNutzen();
  else if (taste === "Escape") {
    // Erst die Liste, dann der Player: Escape schliesst, was offen ist.
    if (!folgenPanel.hidden) folgenPanel.hidden = true;
    else beenden("escape");
  }
});

bild.addEventListener("timeupdate", () => {
  if (resetWartetAufAuftrag) return;
  const stelle = Number(bild.currentTime) || 0;
  const abstand = stelle - vorigeStelle;
  // Nur ein Schritt, der in normaler Geschwindigkeit vergangen sein kann,
  // zaehlt als geschaut. Alles darueber ist ein Sprung, alles darunter ein
  // Ruecksprung - beides ist keine gesehene Sekunde.
  if (abstand > 0 && abstand < 2 && !bild.paused) gelaufen += abstand;
  vorigeStelle = stelle;

  if (!reglerGefasst) anzeigeStelle.textContent = zeit(stelle);
  markeZeigen(stelle);
  if (Number.isFinite(bild.duration) && bild.duration > 0) {
    if (!reglerGefasst) regler.value = String(Math.round((stelle / bild.duration) * 1000));
    reglerFaerben(stelle);
    weiterKnopfZeigen();
    // Der Uebergang faengt vor dem letzten Bild an - der Abspann laeuft weiter,
    // waehrend der Kasten schon dasteht. Wer ihn wegklickt, sieht ihn zu Ende.
    if (naechste && weiterZaehler > 0 && bild.duration - stelle <= weiterZaehler + 1) weiterAnbieten();
  }
  standMelden();
});

bild.addEventListener("durationchange", () => {
  anzeigeDauer.textContent = zeit(bild.duration);
  skipNachladen();
});
bild.addEventListener("play", () => {
  pufferZeigen(false);
  standMelden(true);
  tatMelden("play");
  schichtenZeigen();
});
bild.addEventListener("pause", () => {
  if (resetPauseEreignisAusstehend) {
    resetPauseEreignisAusstehend = false;
    return;
  }
  spielenZeichnen();
  standMelden(true);
  // Das Ende ist keine Pause, die man an die anderen meldet - sie kommen von
  // selbst dorthin, und der Uebergang zur naechsten Folge macht den Rest.
  if (!bild.ended) {
    weiterAbbrechen();
    tatMelden("pause");
  }
  schichtenZeigen();
});
bild.addEventListener("waiting", () => {
  puffert = true;
  weiterAbbrechen();
  pufferZeigen(true);
});
// Laeuft das Bild, ist die Stelle echt - auch wenn der Anker scheiterte.
bild.addEventListener("playing", () => { puffert = false; standBereit = true; pufferZeigen(false); });
// Der Puffer waechst auch, wenn die Stelle stillsteht - etwa in der Pause.
bild.addEventListener("progress", () => reglerFaerben(bild.currentTime));
bild.addEventListener("seeked", () => { vorigeStelle = bild.currentTime; standMelden(true); });
bild.addEventListener("ended", async () => {
  // Ein Pufferereignis kurz vor dem letzten Sample darf das reguläre Ende
  // nicht vom Autoplay ausschliessen. Mit dem Ende ist diese Quelle fertig.
  puffert = false;
  pufferZeigen(false);
  standMelden(true);
  schichtenZeigen();
  if (queueUebernimmt() && !weiterVerworfen) {
    weiterAbbrechen();
    const generation = startAuftrag;
    const result = await bruecke.queueWeiter?.(auftrag?.id).catch(() => ({ ok: false }));
    if (generation !== startAuftrag || result?.ok) return;
    queueAktiv = false;
  }
  // Der Uebergang kann schon laufen (siehe timeupdate). Steht er noch nicht,
  // ist jetzt der Augenblick dafuer.
  weiterAnbieten();
});
bild.addEventListener("error", () => {
  const code = bild.error?.code || 0;
  // Ein Fehler ohne Quelle ist keiner: das Zuruecksetzen zwischen zwei Folgen
  // loest ihn selbst aus.
  if (!bild.getAttribute("src") && !hls) return;
  aufgeben(code === 4 ? "Das Format der Quelle spielt hier nicht." : "Die Quelle brach ab.", `video-${code}`);
});

/**
 * Die gespeicherte Stelle anspringen.
 *
 * Ein Horcher fuer alle Auftraege: er liest, was im laufenden Auftrag steht.
 * Je Auftrag einmal - sonst zoege ein zweites `loadedmetadata` (das kommt bei
 * einem Wechsel der Quelle) den Film wieder zurueck.
 */
bild.addEventListener("loadedmetadata", async () => {
  if (!auftrag?.adresse || auftrag.laden || auftrag.auswahl) return;
  skipNachladen();
  const meineQuellenGeneration = quellenGeneration;
  anzeigeDauer.textContent = zeit(bild.duration);
  // Eine neue Quelle faengt bei einfachem Tempo an - auch mitten in einer
  // Runde, die auf 2x laeuft. Also hier wieder daraufsetzen, und zwar bei
  // *jedem* loadedmetadata: der Hosterwechsel ist genau der Fall.
  if (bild.playbackRate !== tempo) tempoSetzen(tempo, false);
  // Ein prepare kann eintreffen, nachdem ein erstes Metadatenereignis schon
  // den Startanker behandelt hat, aber bevor die Quelle wirklich puffert.
  // Auch das nächste Ereignis muss deshalb die gemerkte Schranke fortsetzen.
  if (startGesetzt) {
    if (rundeWarten) rundenVorbereitungAusfuehren();
    return;
  }
  startGesetzt = true;
  // Nicht am Ende: wer eine Folge zu neunundneunzig Prozent gesehen hat, will
  // sie von vorn und nicht die letzten zehn Sekunden.
  const start = Number(auftrag?.startzeit) || 0;
  const exakt = startUebergang.aktiv || auftrag?.startzeitExakt || hochrechnerSoll;
  const anspringen = exakt ? start > 0 && start < bild.duration : start > 5 && start < bild.duration - 20;
  if (Number.isFinite(bild.duration) && anspringen) {
    if (!await stelleSetzen(start)) return;
  } else if (!await hlsAnkerAbwarten()) {
    return;
  }
  // Inzwischen kann ein Hoster- oder Folgenwechsel eine neue Quelle gesetzt
  // haben. Der alte asynchrone Horcher darf sie nicht abspielen.
  if (meineQuellenGeneration !== quellenGeneration) return;
  standBereit = true;
  vorigeStelle = Number(bild.currentTime) || 0;
  // Die Vorbereitung kann vor den Metadaten angekommen sein. Sie hat ihren
  // eigenen Seek und ihre eigene Bereitschaft; lokales Autoplay bleibt aus.
  if (rundeWarten || rundeQuellenWarten) {
    pufferZeigen(false);
    schichtenZeigen();
    rundenVorbereitungAusfuehren();
    return;
  }
  // Eine vorgeladene Folge steht und wartet. Das Bild ist da, die Leiste zeigt
  // die Laenge - es fehlt nur der Druck auf Start.
  if (vorgeladen) {
    pufferZeigen(false);
    schichtenZeigen();
    return;
  }
  // Eine erneuerte Cloudflare-Sitzung laedt dieselbe Quelle neu. War das Video
  // davor pausiert, darf dieser technische Retry es nicht von selbst starten.
  if (auftrag?.sitzungsRetry && auftrag.sitzungsRetry.weiterlaufen === false) {
    pufferZeigen(false);
    schichtenZeigen();
    return;
  }
  bild.play().catch(() => {
    // Ohne Zutun kein Ton: dann steht der Film eben und wartet auf einen
    // Klick. Ein Fehler ist das nicht.
    pufferZeigen(false);
    schichtenZeigen();
  });
});

/*
 * Die drei Zonen des Balkens.
 *
 * Gespielt bis zur Stelle, geladen bis zum Ende des Puffers, dahinter die
 * Spur. Genommen wird der Pufferbereich, in dem die Stelle gerade liegt - und
 * nicht der letzte oder groesste: nach einem Sprung stehen mehrere in der
 * Liste, und die anderen sagen ueber das, was jetzt laeuft, nichts.
 */
function reglerFaerben(stelle) {
  const dauer = Number(bild.duration);
  if (!Number.isFinite(dauer) || dauer <= 0) return;

  let geladenBis = stelle;
  for (let i = 0; i < bild.buffered.length; i += 1) {
    if (bild.buffered.start(i) <= stelle && bild.buffered.end(i) >= stelle) {
      geladenBis = bild.buffered.end(i);
      break;
    }
  }
  const anteil = (wert) => `${Math.max(0, Math.min(100, (wert / dauer) * 100))}%`;
  regler.style.setProperty("--gespielt", anteil(stelle));
  regler.style.setProperty("--geladen", anteil(geladenBis));
}

function beenden(grund) {
  standMelden(true);
  bruecke.schliessen(grund);
}

/* ------------------------------------------------------------- Das Starten */

/** Text fuer eine echte, von hls.js gemeldete Stufe - nie eine erfundene Zahl. */
function stufenBeschriftung(stufe) {
  const hoehe = Number(stufe?.height);
  if (Number.isFinite(hoehe) && hoehe > 0) return `${Math.round(hoehe)}p`;
  const bitrate = Number(stufe?.bitrate);
  if (Number.isFinite(bitrate) && bitrate > 0) return `${Math.round(bitrate / 1000)} kbit/s`;
  return "";
}

/**
 * Es gibt gerade keine Auswahl.
 *
 * Ein eigener Menueknopf ist anfangs sonst aktiv, obwohl noch keine Liste
 * vorliegt. Das ergibt beim Oeffnen genau einen Kopf ohne Zeilen. Stattdessen
 * zeigt der Knopf ehrlich, ob das Manifest noch kommt, nur eine Stufe liefert
 * oder die Quelle gar keine umschaltbaren Stufen hat.
 */
function stufenStatus(text) {
  stufenWahl.textContent = "";
  const eintrag = document.createElement("option");
  eintrag.value = "";
  eintrag.textContent = text;
  eintrag.disabled = true;
  stufenWahl.appendChild(eintrag);
  stufenWahl.value = "";
  stufenWahl.disabled = true;
}

function stufenLaden() {
  stufenStatus("Bildqualität wird geladen …");
}

function stufenOhneAuswahl(stufe) {
  const bekannt = String(stufe || "").trim();
  stufenStatus(bekannt || "Keine Qualitätsauswahl");
}

// Einzelne Medienlisten haben oft keine RESOLUTION im Manifest. Beim
// Hochrechner ist videoHeight die Ausgabe, der Knopf beschreibt die Quelle.
function einzelneBildhoehe() {
  const hoehe = hochrechnerStrom ? hochrechnerAntwort?.quelle?.hoehe : bild.videoHeight;
  return Number(hoehe) > 0 ? `${Math.round(hoehe)}p` : "";
}

for (const ereignis of ["loadedmetadata", "resize"]) {
  bild.addEventListener(ereignis, () => {
    if (!stufenWahl.disabled || !auftrag?.adresse || bild.readyState < 1) return;
    const text = einzelneBildhoehe();
    if (text && stufenWahl.text.textContent !== text) stufenOhneAuswahl(text);
  });
}

/** Die Stufenliste von hls.js in das Auswahlfeld. */
function stufenSetzen(stufen) {
  // Die Nummer ist zugleich der Index fuer hls.currentLevel. Darum darf eine
  // lueckige Liste nicht durch filter() neu nummeriert werden.
  const liste = (Array.isArray(stufen) ? stufen : [])
    .map((stufe, nummer) => ({ stufe, nummer }))
    .filter((eintrag) => Boolean(eintrag.stufe));
  if (liste.length < 2) {
    const stufe = liste[0]?.stufe;
    stufenOhneAuswahl(einzelneBildhoehe() || stufenBeschriftung(stufe));
    return;
  }
  stufenWahl.textContent = "";
  const auto = document.createElement("option");
  auto.value = "-1";
  // "Automatisch" und nicht "Auto": daneben sitzt der Autoplay-Schalter, und
  // zweimal "Auto" nebeneinander erklaert keines von beiden.
  auto.textContent = "Automatisch";
  stufenWahl.appendChild(auto);
  liste.forEach(({ stufe, nummer }) => {
    const eintrag = document.createElement("option");
    eintrag.value = String(nummer);
    eintrag.textContent = stufenBeschriftung(stufe) || `Stufe ${nummer + 1}`;
    stufenWahl.appendChild(eintrag);
  });
  stufenWahl.disabled = false;
  // Die hoechste Stufe von Anfang an - derselbe Grund wie bei voe-qualitaet.js:
  // "Auto" regelt einmal nach unten und kommt von selbst oft nicht wieder hoch.
  if (liste.length > 1) {
    const beste = liste.reduce((bester, eintrag) => (
      (eintrag.stufe.height || 0) > (bester.stufe.height || 0) ? eintrag : bester
    ));
    if (hls) hls.currentLevel = beste.nummer;
    stufenWahl.value = String(beste.nummer);
  }
}

/**
 * Eine HLS-Playlist.
 *
 * hls.js liest die Playlist, laedt die Stuecke und legt sie ueber die Media
 * Source Extensions in das ganz gewoehnliche <video>. Es hat auch dann Vorrang,
 * wenn ein Browser HLS nativ annimmt: nur hls.js gibt die Varianten an die
 * Auswahl weiter. Der native Weg ist der Rückfall ohne Media Source Extensions.
 */
function hlsStarten(adresse, optionen) {
  const absolut = optionen?.absolut === true;
  // hls.js hat Vorrang. Selbst wenn eine Electron-Version HLS nativ annimmt,
  // legt sie ihre Varianten nicht offen; hls.js meldet sie dagegen im Manifest
  // und macht die Qualitätswahl erst möglich. Der native Pfad bleibt allein
  // als Rückfall für Umgebungen ohne Media Source Extensions.
  if (typeof Hls === "undefined" || !Hls.isSupported()) {
    if (!bild.canPlayType("application/vnd.apple.mpegurl")) {
      stufenStatus("Bildqualität nicht verfügbar");
      aufgeben("Für diese Playlist fehlt der Abspieler.", "hls-fehlt");
      return;
    }
    // Der Browser kann die Stufen in diesem Pfad selbst lesen, gibt sie aber
    // nicht an JavaScript heraus. Daher keine leere oder erfundene Auswahl.
    stufenStatus("Bildqualität wird automatisch gewählt");
    bild.src = adresse;
    return;
  }
  const instanz = new Hls({
    // Der erste gelesene Medienzeitstempel muss immer aus Fragment null
    // stammen. Sonst verschiebt ein Direkteinstieg die gesamte HLS-Zeitachse.
    autoStartLoad: false,
    // Der Hochrechner haelt ein Stueck zurueck, bis es gerechnet ist - nach
    // einem Sprung ~7 s. hls.js gibt sonst nach 10 s ohne erstes Byte auf.
    ...(absolut ? { fragLoadPolicy: { default: { maxTimeToFirstByteMs: 30000, maxLoadTimeMs: 120000,
      timeoutRetry: { maxNumRetry: 4, retryDelayMs: 0, maxRetryDelayMs: 0 },
      errorRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 } } } } : {}),
    startPosition: 0,
    testBandwidth: false,
    // Grosszuegig puffern: die Auslieferung der Hoster ist unstet, und ein
    // Nachladen mitten im Satz faellt mehr auf als ein paar Megabyte mehr.
    // Drei Minuten statt einer (9.12.2026: "am PC mehr preloaden"). Die
    // Groessenbremse von hls.js (Vorgabe 60 MB) war die eigentliche Grenze:
    // der AnimeJaNai-Strom hat 15 Mbit/s, da war nach gut 30 s Schluss. 400 MB
    // tragen drei Minuten davon; Chromium darf dafuer mehr halten (main.js,
    // mse-video-buffer-size-limit-mb).
    maxBufferLength: 180,
    maxBufferSize: 400 * 1000 * 1000,
    backBufferLength: 30,
    startLevel: -1
  });
  hls = instanz;
  const anker = hlsAnkerErzeugen(instanz);
  instanz.on(Hls.Events.INIT_PTS_FOUND, (_ereignis, daten) => {
    if (hls !== instanz || (daten?.id && daten.id !== "main")) return;
    anker.beenden(true);
  });
  instanz.on(Hls.Events.MANIFEST_PARSED, (_ereignis, daten) => {
    if (hls !== instanz) return;
    stufenSetzen(daten.levels || []);
    untertitelSetzen(daten.subtitleTracks || instanz.subtitleTracks || []);
    // Gleich die Spur der gewaehlten Fassung - bevor das erste Stueck laedt.
    // Der Strom des Hochrechners traegt schon die Zeit der Quelle: kein Anker
    // ueber Stueck null (das liesse ihn erst bei 0 und dann an der Stelle
    // rechnen), sondern gleich ab der Stelle.
    if (absolut) {
      tonspurWaehlen(instanz, fassungWahl.value);
      anker.beenden(true);
      instanz.startLoad(Math.max(0, Number(auftrag?.startzeit) || 0));
      return;
    }
    tonspurWaehlen(instanz, fassungWahl.value);
    instanz.startLoad(0);
  });
  instanz.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
    if (hls !== instanz) return;
    tonspurWaehlen(instanz, fassungWahl.value);
  });
  instanz.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_ereignis, daten) => {
    if (hls !== instanz) return;
    untertitelSetzen(daten.subtitleTracks || []);
  });
  instanz.on(Hls.Events.LEVEL_SWITCHED, (_ereignis, daten) => {
    if (hls !== instanz) return;
    if (stufenWahl.value !== "-1") stufenWahl.value = String(daten.level);
  });
  instanz.on(Hls.Events.ERROR, (_ereignis, daten) => {
    if (hls !== instanz) return;
    if (!daten.fatal) return;
    if (absolut) {
      // Bei einem Fehler im laufenden KI-Strom bleibt die Quelle stehen.
      // Ein Wechsel auf das Original oder eine andere Methode braucht eine Eingabe.
      instanz.stopLoad();
      ueberAbbauen();
      bild.pause();
      hochrechnerProblem(daten.details || daten.type);
      aufgeben(upscalingRueckfallGrund, "upscaling-strom");
      return;
    }
    // Ein Netzfehler und ein Medienfehler haben je einen Versuch.
    if (daten.type === Hls.ErrorTypes.NETWORK_ERROR && !gerettet.netz) {
      gerettet.netz = true;
      instanz.startLoad(anker.verankert ? -1 : 0);
      return;
    }
    if (daten.type === Hls.ErrorTypes.MEDIA_ERROR && !gerettet.medium) {
      gerettet.medium = true;
      instanz.recoverMediaError();
      return;
    }
    anker.beenden(false);
    // Auch ein bereits gesetzter Anker kann spaeter endgueltig scheitern.
    // Laufende Vorbereitungen und Startuhren duerfen danach nicht aus einem
    // Fehlerbild heraus doch noch play() aufrufen.
    ++startAuftrag;
    startAusstehend = false;
    clearTimeout(startNotbremse);
    spielenZeichnen();
    stufenStatus("Bildqualität nicht verfügbar");
    aufgeben("Die Playlist des Hosters bricht ab.", `hls-${daten.details || daten.type}`);
  });
  instanz.loadSource(adresse);
  instanz.attachMedia(bild);
}

/** Eine neue Quelle beendet alle Wartenden der alten, ohne spaeter zu springen. */
function hlsAnkerZuruecksetzen() {
  if (hlsAnker) hlsAnker.beenden(false);
  hlsAnker = null;
}

/** Oeffnet die Schranke bis hls.js den ersten Hauptstream-Zeitstempel meldet. */
function hlsAnkerErzeugen(instanz) {
  hlsAnkerZuruecksetzen();
  let fertig;
  let erledigt = false;
  let uhr = 0;
  const anker = {
    instanz,
    verankert: false,
    bereit: new Promise((resolve) => { fertig = resolve; }),
    beenden(erfolg) {
      // false widerruft auch einen bereits gemeldeten Erfolg. Das Versprechen
      // ist dann zwar schon erfuellt, doch hlsAnkerAbwarten prueft zusaetzlich
      // diesen Zustand und laufende Startauftraege werden invalidiert.
      if (erledigt) {
        if (!erfolg) anker.verankert = false;
        return;
      }
      erledigt = true;
      anker.verankert = Boolean(erfolg);
      clearTimeout(uhr);
      fertig(anker.verankert);
    }
  };
  hlsAnker = anker;
  uhr = setTimeout(() => {
    if (hlsAnker !== anker || anker.verankert) return;
    anker.beenden(false);
    try { instanz.stopLoad(); } catch (_) {}
    aufgeben("Die Zeitachse der Playlist konnte nicht gelesen werden.", "hls-zeitanker");
  }, HLS_ANKER_FRIST_MS);
  return anker;
}

/**
 * Ein Auftrag - der erste oder ein weiterer.
 *
 * Weitere kommen bei jedem Folgen- und Hosterwechsel. Deshalb faengt das hier
 * mit Aufraeumen an: eine hls.js-Instanz, die man stehen laesst, laedt ihre
 * alte Playlist munter weiter und schreibt in dasselbe <video>.
 */
function starten(neuerAuftrag) {
  ++quellenGeneration;
  hochrechnerNachzug = null;
  hochrechnerStartet = null;
  hochrechnerSoll = false;
  hochrechnerStrom = false;
  originalGestartet = false;
  hochrechnerWartezeit("");
  upscalingRueckfallText = "";
  upscalingRueckfallGrund = "";
  hochrechnerFortschrittZeigen(null);
  if (!neuerAuftrag?.uebergang) ueberAbbauen();
  // Nur fuer genau diesen Start - ein spaeteres starten({ ...auftrag }) (etwa
  // der Rueckfall nach einem Stromabbruch) darf sie nicht mitschleppen.
  startUebergang = { fertig: neuerAuftrag?.hochrechnerFertig || null, aktiv: Boolean(neuerAuftrag?.uebergang) };
  if (!neuerAuftrag?.uebergang) vorratAngestossen = false;
  wechselLaeuft = false;
  videoUpscaler?.setzeAktiv(false);
  reglerGefasst = false;
  spulVorschauVerbergen();
  spulVorschau.quelle({});
  vorschauQuelle = "";
  const alterAuftrag = auftrag;
  auftrag = { ...(neuerAuftrag || {}) };
  introPruefen(auftrag);
  if (auftrag.id !== alterAuftrag?.id || auftrag.adresse !== alterAuftrag?.adresse) hochrechnerAntwort = null;
  // Bei einem neuen Medium einmal auswerten, bei einem Hosterwechsel dieselbe Ausgabe beibehalten.
  const gleicherAuftrag = alterAuftrag && (auftrag.id === alterAuftrag.id || (auftrag.url && auftrag.url === alterAuftrag.url))
    && auftrag.videoUpscalingResolution === alterAuftrag.videoUpscalingResolution;
  const zielWahl = upscalingWahl(auftrag.videoUpscalingResolution);
  if (zielWahl === "auto" && Boolean(auftrag.adresse)) {
    auftrag.videoUpscalingZiel ??= (gleicherAuftrag ? alterAuftrag.videoUpscalingZiel : null) ?? monitorZiel();
  }
  raumWeiterAnfrage = null;
  fillerAnfrage = null;
  if (fillerKnopf) fillerKnopf.disabled = false;
  if (fillerHinweis) fillerHinweis.hidden = true;
  fillerEinstellungZeigen(auftrag);
  delete auftrag.hochrechnerFertig;
  delete auftrag.uebergang;
  delete auftrag.gelaufenBisher;
  tonAuftrag(auftrag.ton);
  resetWartetAufAuftrag = false;
  // Genau der erste passende Ladeauftrag gehoert noch zur offenen Anfrage.
  // Eine weitere Auswahl oder eine fertige Quelle macht deren Antwort alt.
  if (wechselAnfrage) {
    if (auftrag.laden && (wechselAnfrage.naechsteFolge || auftrag.url === wechselAnfrage.url)
      && (wechselAnfrage.ladeId === null || wechselAnfrage.ladeId === auftrag.id)) wechselAnfrage.ladeId = auftrag.id;
    else wechselAnfrage = null;
  }
  hosterSeiteBedienung.hidden = Boolean(auftrag.adresse);
  knopfHosterSeite.disabled = false;
  hosterSeiteHinweis.hidden = true;
  untertitelVorgabe = window.ElfixUntertitelwahl.normalisieren(auftrag.untertitel);
  skipGeneration++;
  skipSegmente = [];
  skipAnfrage = "";
  skipAn = auftrag.skipSegments === true;
  queueAktiv = Boolean(auftrag.queueAktiv);
  skipLeisteZeichnen();
  knopfMarke.hidden = true;
  startGesetzt = false;
  vorgeladen = Boolean(auftrag.vorladen);
  rundeWarten = Boolean(auftrag.rundeWarten);
  rundeQuellenWarten = Boolean(auftrag.rundeWarten);
  rundenVorbereitung = null;
  rundeWartenZeigen();
  // Ein Quellwechsel in derselben Folge (AnimeJaNai an/aus, Rueckfall) behaelt
  // die schon geschaute Zeit - sonst fiele sie bei jedem Umschalten auf null.
  gelaufen = Number(neuerAuftrag?.gelaufenBisher) || 0;
  standBereit = false;
  vorigeStelle = 0;
  gerettet = { netz: false, medium: false };
  weiterAbbrechen();
  weiterVerworfen = false;
  hlsAnkerZuruecksetzen();
  dashAbbruch?.abort();
  dashAbbruch = null;
  dash?.destroy();
  dash = null;

  if (hls) {
    try {
      hls.destroy();
    } catch (_) {
      // Eine Instanz, die sich nicht abraeumen laesst, ist trotzdem fort.
    }
    hls = null;
  }
  bild.pause();
  bild.removeAttribute("src");
  bild.load();
  anzeigeStelle.textContent = "0:00";
  anzeigeDauer.textContent = "0:00";
  regler.value = "0";
  regler.style.setProperty("--gespielt", "0%");
  regler.style.setProperty("--geladen", "0%");
  videoUpscaler?.setzeAktiv(auftrag.videoUpscaling === true, auftrag.videoUpscalingMethod, auftrag.videoUpscalingResolution);

  kopfTitelSetzen(auftrag.titel || "Wiedergabe", auftrag.folgentitel || "");
  document.getElementById("hoster").textContent = [auftrag.hoster, auftrag.stufe].filter(Boolean).join(" · ");
  fehlerKasten.hidden = true;
  pufferZeigen(true);
  hosterSetzen(auftrag.hosterliste, auftrag.link);
  untertitelSetzen([]);
  if (auftrag.laden || auftrag.typ === "hls") stufenLaden();
  else stufenOhneAuswahl(auftrag.stufe);
  naechsteSetzen(auftrag.naechste);
  weiterAbProzent = Number.isFinite(Number(auftrag.weiterAbProzent))
    ? Number(auftrag.weiterAbProzent)
    : 90;
  weiterZaehler = Number.isFinite(Number(auftrag.weiterZaehler))
    ? Math.max(0, Number(auftrag.weiterZaehler))
    : WEITER_SEKUNDEN;
  autoZeigen();
  knopfMarke.hidden = true;
  inRunde = Boolean(auftrag.runde);
  rundenKontext = inRunde ? String(auftrag.rundeKontext || "") : "";
  ++startAuftrag;
  startAusstehend = false;
  clearTimeout(startNotbremse);
  binHost = Boolean(auftrag.rundeHost);
  // Das Tempo der Runde gilt ab der ersten Sekunde - auch fuer den, der gerade
  // erst dazukommt. Gemeldet wird es dabei nicht: es kam ja von dort.
  tempoSetzen(inRunde ? auftrag.rundeTempo : tempo, false);
  tempoRechteSetzen();
  ausRundeBis = 0;
  puffert = false;
  // Die Liste bleibt, ihre Markierung nicht: welche Folge laeuft, steht im
  // Stand und nicht im Auftrag - also wird sie beim naechsten Aufklappen neu
  // geholt.
  folgenStand = null;
  ++folgenFassung;

  // Der Player vor dem Video: die Quelle wird noch gesucht. Er steht schon da,
  // damit die Flaeche nicht leer bleibt, waehrend im Hintergrund die Seite
  // geladen und die Adresse aufgeloest wird.
  if (auftrag.laden) {
    folgenPanel.hidden = true;
    pufferZeigen(true);
    document.getElementById("hoster").textContent = "Quelle wird gesucht …";
    return;
  }

  // Der Player ohne Video: eine Serie ist geoeffnet, aber keine Folge gewaehlt.
  // Das ist kein Fehler, sondern der Anfang - also steht die Liste offen da
  // statt einer Fehlermeldung.
  if (auftrag.auswahl) {
    pufferZeigen(false);
    document.getElementById("hoster").textContent = "Folge wählen";
    folgenZeigen();
    return;
  }

  if (!auftrag.adresse) {
    aufgeben("Es kam keine Adresse an.", "ohne-adresse");
    return;
  }

  quelleStarten();

  // Vorgeladen: die Quelle haengt am Video, die Liste bleibt offen. Gestartet
  // wird von Hand - oder gar nicht, wenn eine andere Folge gewaehlt wird.
  if (vorgeladen && !startUebergang.aktiv && !auftrag.startzeitExakt) folgenZeigen();

  schichtenZeigen();
}

/* ------------------------------------------------------------ Das ELFIX-Intro
 *
 * Fuenf Sekunden Logo vor jeder neuen Folge (nicht bei Hosterwechsel oder
 * Neuladen derselben Folge). Laedt die Folge schneller, wartet sie, bis das
 * Intro vorbei ist - so verdeckt es zugleich die Ladezeit. In einer Watchparty
 * haelt es nichts auf: der gemeinsame Start beendet es, sonst liefe dieser
 * Player den anderen hinterher. Der Knopf oben rechts schaltet es dauerhaft
 * ab; Klick aufs Bild oder Esc ueberspringt es nur dieses Mal.
 */
const introEbene = document.getElementById("elfixIntro");
const introBild = document.getElementById("elfixIntroBild");
const introAusKnopf = document.getElementById("elfixIntroAus");
/*
 * Das Intro ist mit -6,5 LUFS abgemischt, Filme und Serien liegen um -20: bei
 * gleichem Regler war es gut 14 dB lauter als die Folge danach. Und auf 0 ist
 * es still - frueher sprang es dort auf volle Lautstaerke.
 */
const INTRO_PEGEL = 0.2;
function introLautstaerke(regler) {
  const wert = regler === "" ? 100 : Number(regler);
  return Math.max(0, Math.min(1, (Number.isFinite(wert) ? wert : 100) / 100)) * INTRO_PEGEL;
}
let introFuerUrl = "";
let introAktiv = false;
let introHaelt = false;
let introUhr = null;

function introPruefen(neuerAuftrag) {
  const url = String(neuerAuftrag?.url || "");
  if (!url || url === introFuerUrl) return;
  introFuerUrl = url;
  if (neuerAuftrag.elfixIntro !== true || !introEbene || !introBild) return;
  introStarten();
}

function introStarten() {
  introAktiv = true;
  introHaelt = false;
  introEbene.classList.remove("geht");
  introEbene.hidden = false;
  introBild.muted = bild.muted;
  introBild.volume = introLautstaerke(lautstaerke.value);
  // Die Datei kommt erst jetzt; danach wird der Decoder wieder freigegeben.
  introBild.preload = "auto";
  introBild.src = "assets/elfix-intro.mp4";
  introBild.play().catch(() => introEnde());
  clearTimeout(introUhr);
  // Haengt das Video (Datei fehlt, Decoder streikt), nie laenger als 9 s.
  introUhr = setTimeout(() => introEnde(), 9000);
}

function introEnde() {
  if (!introAktiv) return;
  introAktiv = false;
  clearTimeout(introUhr);
  try { introBild.pause(); } catch { /* egal */ }
  introEbene.classList.add("geht");
  setTimeout(() => {
    if (introAktiv) return;
    introEbene.hidden = true;
    introBild.removeAttribute("src");
    introBild.load();
  }, 280);
  if (introHaelt) {
    introHaelt = false;
    bild.play().catch(() => {});
  }
}

introBild?.addEventListener("ended", introEnde);
introBild?.addEventListener("error", introEnde);
introEbene?.addEventListener("click", (ereignis) => { if (ereignis.target !== introAusKnopf) introEnde(); });
introAusKnopf?.addEventListener("click", (ereignis) => {
  ereignis.stopPropagation();
  if (auftrag) auftrag.elfixIntro = false;
  bruecke.introAus?.();
  introEnde();
});
document.addEventListener("keydown", (ereignis) => {
  if (introAktiv && ereignis.key === "Escape") { ereignis.preventDefault(); introEnde(); }
}, true);
// Die Folge ist fertig, das Intro noch nicht: allein wartet sie darauf.
bild.addEventListener("play", () => {
  if (!introAktiv) return;
  if (inRunde) return;
  introHaelt = true;
  bild.pause();
});
// In der Runde beendet der gemeinsame Start das Intro.
bild.addEventListener("playing", () => { if (introAktiv && inRunde) introEnde(); });

bruecke.aufAuftrag(starten);
bruecke.aufFillerEinstellung?.(fillerEinstellungZeigen);
bruecke.aufUpscaling?.(upscalingAnwenden);
// Nachgereichtes auch im Auftrag festhalten: ein Neustart derselben Folge
// (Quellwechsel unter dem Ueberbild, Rueckfall) baut aus { ...auftrag } neu
// und verlor sonst "Naechste Folge" und Folgentitel (9.12.2026).
bruecke.aufNaechste((wert, folgentitel) => {
  if (auftrag) { auftrag.naechste = wert || null; auftrag.folgentitel = folgentitel || ""; }
  naechsteSetzen(wert);
  // Der Name der Folge kommt mit derselben Nachricht - die Liste kennt beides.
  kopfTitelSetzen("", folgentitel);
});
bruecke.aufQueue?.((an) => { queueAktiv = Boolean(an); if (queueUebernimmt()) weiterAbbrechen(); });
bruecke.aufSpoiler?.((wert) => {
  if (auftrag) { auftrag.naechste = wert?.naechste || null; auftrag.folgentitel = wert?.folgentitel || ""; }
  kopfTitelSetzen("", wert?.folgentitel);
  naechsteSetzen(wert?.naechste);
  spoilerSchalterZeichnen(wert?.regel);
  folgenAktualisieren();
});
for (const [feld, name] of [[spoilerEnabled, "enabled"], [spoilerRoomMinimum, "roomMinimum"],
  [spoilerShare, "shareWatchedWithRoom"]]) {
  feld?.addEventListener("change", async () => {
    spoilerSchalterZeichnen(await bruecke.spoilerSchalter?.(name, feld.checked));
  });
}
// Die ganze Staffel auf einmal - der Grund, aus dem es diesen Weg gibt: wer
// zwanzig Folgen woanders gesehen hat, hakt sie nicht einzeln ab.
staffelGesehen?.addEventListener("click", () => staffelSetzen(true));
staffelUngesehen?.addEventListener("click", () => staffelSetzen(false));
function staffelSetzen(an) {
  const sichtbare = (folgenStand?.folgen || []).filter((wert) => wert.staffel === offeneStaffel);
  if (sichtbare.length) gesehenSetzen(sichtbare, an);
}
bruecke.aufSkipEinstellung?.((an) => {
  skipAn = Boolean(an);
  skipGeneration++;
  skipSegmente = [];
  skipAnfrage = "";
  markeZeigen(bild.currentTime);
  skipLeisteZeichnen();
  weiterKnopfZeigen();
  if (skipAn) skipNachladen();
});
bruecke.aufSteuern(steuernAusRunde);
bruecke.aufVorbereitung?.(vorbereitungZeigen);
// Das Tempo der Runde: gesetzt wird es hier, gemeldet wird nichts zurueck.
bruecke.aufTempo((wert, host) => {
  binHost = Boolean(host);
  tempoSetzen(wert, false);
  tempoRechteSetzen();
});

/**
 * Der Takt der Runde.
 *
 * Einmal je Sekunde, und nur wenn ueberhaupt eine Runde laeuft. Er ist die
 * Grundlage der Driftmessung drueben: ohne ihn wuesste niemand, wo dieses
 * Geraet steht, und die Leiste zeigte "woanders".
 */
/**
 * Wer sonst noch bei dieser Folge sitzt.
 *
 * Dieselben Marken wie im Hoster-Rahmen (watchpartyLeisteScript in main.js):
 * Zeichen, Name, "HOST", Uhr. Der Hauptprozess schickt sie fertig - gerechnet
 * wird hier nichts, damit nicht zwei Uhren gegeneinander laufen.
 *
 * Allein in der Runde bleibt sie weg: eine Leiste, auf der nur "Du" steht,
 * beantwortet keine Frage.
 */
let rundeBild = "";

function zeichneRunde(leute) {
  const dabei = Array.isArray(leute) ? leute : [];
  // Die Rollenmeldung kommt mit jedem Leistentakt, auch wenn nur eine Person
  // im Raum ist und die Leiste deshalb unsichtbar bleibt. Ohne dieses Update
  // behielte ein neuer Host bis zur naechsten Tempoaenderung die Gastrechte.
  const ich = dabei.find((person) => person?.me);
  if (inRunde && ich && binHost !== Boolean(ich.host)) {
    binHost = Boolean(ich.host);
    tempoRechteSetzen();
  }
  if (!rundeLeiste) return;
  rundeLeiste.hidden = dabei.length < 2;
  if (rundeLeiste.hidden) {
    rundeLeiste.replaceChildren();
    return;
  }
  rundeLeiste.replaceChildren(...dabei.map((person) => {
    const marke = document.createElement("span");
    marke.className = "rundeMarke";
    marke.classList.toggle("ich", Boolean(person.me));
    marke.classList.toggle("haelt", Boolean(person.paused));
    marke.classList.toggle("fuehrt", Boolean(person.host));

    const zeichen = document.createElement("span");
    zeichen.className = "rundeZeichen";
    zeichen.textContent = person.paused ? "❚❚" : "▶";

    const name = document.createElement("span");
    name.className = "rundeName";
    name.textContent = person.name || "Gerät";
    marke.append(zeichen, name);

    if (person.host) {
      const host = document.createElement("span");
      host.className = "rundeHost";
      host.textContent = "HOST";
      marke.append(host);
    }
    const uhr = document.createElement("span");
    uhr.className = "rundeUhr";
    uhr.textContent = person.zeit || "";
    marke.append(uhr);
    return marke;
  }));
  // Wer dazukommt oder aussteigt, ist eine Neuigkeit - dann darf die Leiste
  // sich von selbst zeigen. Der Sekundentakt der Uhren ist keine: wuerde er
  // hier landen, ginge die Bedienleiste nie wieder weg.
  const bild = dabei.map((person) => `${person.name}|${person.host ? 1 : 0}`).join(",");
  if (bild !== rundeBild) {
    rundeBild = bild;
    schichtenZeigen();
  }
}

bruecke.aufLeiste(zeichneRunde);

/*
 * Was am Bild ankommt (9.12.2026: "laesst AnimeJaNai jetzt keine Frames mehr
 * aus?" - bis dahin mass ELFIX das gar nicht). Alle 10 s: gezeigte und
 * verworfene Bilder des Videos seit der letzten Zeile (getVideoPlaybackQuality),
 * der Vorrat voraus und das Verfahren. Ins Protokoll, sobald Bilder fehlen,
 * sonst einmal je Minute. Was danach auf einer Leinwand (Anime4K, Linien)
 * gezeichnet wird, zaehlt das Video nicht mit.
 */
/*
 * Rueckspruenge ohne Eingabe (9.12.2026: "die seamless transition von Anime4K
 * zu AnimeJaNai ... es wird fett zurueckgespult"). Im Code fand sich kein
 * Schritt, der weit zurueckspringt; geraten wird nicht. Springt das Bild
 * mehr als 1,5 s zurueck, ohne Eingabe in der letzten Sekunde und nicht aus
 * der Runde, steht im Protokoll: von wo nach wo, die Phase des Uebergangs und
 * die Quelle.
 */
let letzteLaufstelle = 0;
function uebergangsPhase() {
  if (!ueber) return hochrechnerStrom ? `${hochrechnerName(hochrechnerStromMethode)}-Strom` : (hochrechnerSoll ? `${hochrechnerName()} wird vorbereitet` : "ohne Uebergang");
  return ueber.sichtbar ? "Ueberbild eingeblendet" : "Ueberbild vorbereitet";
}
bild.addEventListener("timeupdate", () => {
  if (!bild.seeking && !bild.paused) letzteLaufstelle = Number(bild.currentTime) || 0;
});
// Eine neue Quelle beginnt woanders - das ist kein Ruecksprung.
bild.addEventListener("emptied", () => { letzteLaufstelle = 0; });
bild.addEventListener("seeking", () => {
  const nach = Number(bild.currentTime) || 0;
  const von = letzteLaufstelle;
  // Nur waehrend der Wiedergabe: gemeldet war ein Ruecksprung beim Schauen.
  // Ein Sprung im Stillstand (Neustart, Regler, Tests) loeste sonst Meldungen
  // aus - und die zusaetzliche Nachricht verschob im Bedienungstest das
  // Timing des Reglers (spielerbedienung-electrontest, 2 von 3 rot).
  if (bild.paused) { letzteLaufstelle = nach; return; }
  const eingabe = letzteEingabe.zeit && Date.now() - letzteEingabe.zeit < 1000;
  if (von - nach > 1.5 && !eingabe && !ausRunde()) {
    hochrechnerHinweis(`Ruecksprung ohne Eingabe: ${von.toFixed(1)} -> ${nach.toFixed(1)} s`
      + ` | ${uebergangsPhase()} | ${auftrag?.typ || "?"}${vorgeladen ? " | vorgeladen" : ""}`);
  }
  letzteLaufstelle = nach;
});

const BILDMESSUNG_TAKT_MS = 10000;
const bildMessung = { gezeigt: 0, verworfen: 0, seit: 0, quelle: "", leinwandGezeichnet: 0, leinwandAusgelassen: 0 };

/*
 * Was die Leinwaende (Linien, Anime4K, FSR) gezeichnet und ausgelassen haben.
 * Bei AnimeJaNai mit Linien ist das, was man sieht: am 9.12. meldete das
 * Video 0 verworfene Bilder, waehrend sichtbar Bilder fehlten.
 */
function leinwandZaehler() {
  let gezeichnet = 0, ausgelassen = 0, aktiv = false;
  for (const filter of [linienFilter, fsrUpscaler, anime4kUpscaler]) {
    const z = filter?.bildzaehler?.();
    if (!z) continue;
    gezeichnet += z.gezeichnet;
    ausgelassen += z.ausgelassen;
    aktiv = aktiv || z.aktiv;
  }
  return { gezeichnet, ausgelassen, aktiv };
}

function vorratVoraus() {
  const stelle = Number(bild.currentTime) || 0;
  for (let i = 0; i < (bild.buffered?.length || 0); i++) {
    if (bild.buffered.start(i) <= stelle + 0.5 && bild.buffered.end(i) > stelle) return bild.buffered.end(i) - stelle;
  }
  return 0;
}

function bildMessen(jetzt = Date.now()) {
  if (!auftrag || bild.paused || bild.ended || typeof bild.getVideoPlaybackQuality !== "function") return null;
  const q = bild.getVideoPlaybackQuality();
  const gezeigt = Number(q.totalVideoFrames) || 0;
  const verworfen = Number(q.droppedVideoFrames) || 0;
  const quelle = String(bild.currentSrc || "");
  const leinwand = leinwandZaehler();
  // Neue Quelle (oder Zaehler zurueckgesetzt): ab hier neu zaehlen.
  if (quelle !== bildMessung.quelle || gezeigt < bildMessung.gezeigt
    || leinwand.gezeichnet < bildMessung.leinwandGezeichnet) {
    Object.assign(bildMessung, { gezeigt, verworfen, seit: jetzt, quelle,
      leinwandGezeichnet: leinwand.gezeichnet, leinwandAusgelassen: leinwand.ausgelassen });
    return null;
  }
  const neuGezeigt = gezeigt - bildMessung.gezeigt;
  const neuVerworfen = verworfen - bildMessung.verworfen;
  const leinwandNeu = leinwand.gezeichnet - bildMessung.leinwandGezeichnet;
  const leinwandFehlt = leinwand.ausgelassen - bildMessung.leinwandAusgelassen;
  if (neuVerworfen <= 0 && leinwandFehlt <= 0 && jetzt - bildMessung.seit < 60000) return null;
  const sekunden = Math.max(1, Math.round((jetzt - bildMessung.seit) / 1000));
  Object.assign(bildMessung, { gezeigt, verworfen, seit: jetzt,
    leinwandGezeichnet: leinwand.gezeichnet, leinwandAusgelassen: leinwand.ausgelassen });
  const verfahren = (upscalingHinweis && !upscalingHinweis.hidden && upscalingHinweis.textContent)
    || (hochrechnerStrom ? hochrechnerName(hochrechnerStromMethode) : "Originalbild");
  const leinwandText = leinwand.aktiv || leinwandNeu > 0
    ? ` | Leinwand ${leinwandNeu} gezeichnet, ${leinwandFehlt} ausgelassen` : "";
  return `Bilder ${neuGezeigt} gezeigt, ${neuVerworfen} verworfen in ${sekunden} s${leinwandText}`
    + ` | Vorrat ${Math.round(vorratVoraus())} s | ${verfahren}${inRunde ? " | Runde" : ""}`;
}

setInterval(() => {
  const zeile = bildMessen();
  if (zeile) bruecke.messung?.(zeile);
}, BILDMESSUNG_TAKT_MS);

setInterval(() => {
  // Der Live-Puls schreibt keinen Verlauf; auch private Pausen bleiben sichtbar.
  if (!inRunde && (!auftrag || !(Number.isFinite(bild.duration) && bild.duration > 0))) return;
  // Aus einer ladenden Quelle geht der Puls trotzdem - er ist beim Relay der
  // Herzschlag ("here"); bleibt er aus, gilt das Geraet als weg und der Host
  // wandert weiter (watchparty-recovery-electrontest, Release 2.1.2). Er
  // nennt dann aber die Stelle, an der der Player gleich steht, und nicht 0:
  // "pausiert bei 0" zog als Stand des Hosts die ganze Runde auf 0 (siehe
  // stelleUnbekannt).
  const laedt = stelleUnbekannt();
  bruecke.takt({
    auftragId: auftrag?.id,
    stelle: laedt ? Number(auftrag?.startzeit) || 0 : Number(bild.currentTime) || 0,
    dauer: Number.isFinite(bild.duration) ? bild.duration : 0,
    beendet: Boolean(bild.ended),
    frameTime: laedt ? undefined : pausiertesBild(),
    laeuft: !bild.paused && !bild.ended,
    puffert,
    rundeWarten
  });
}, 1000);
/* ------------------------------------------------------ "Hey ELFIX" (KI) */

/*
 * Was der Sprachassistent ueber diesen Player wissen und an ihm tun darf.
 *
 * Der Hauptprozess ruft das per executeJavaScript - Anfrage und Antwort in
 * einem, statt einen Befehl zu schicken und auf ein Echo zu hoffen. Jede
 * Handlung geht ueber dieselbe Funktion wie der Knopf daneben (fassungWechseln,
 * hosterWechseln, tempoSetzen ...), mit denselben Rechten in einer Runde.
 */
let introVorgemerkt = null;

function assistentLage() {
  const untertitelNummer = Number(untertitelWahl.value);
  const spur = untertitelNummer >= 0 ? untertitelSpuren[untertitelNummer] : null;
  return {
    titel: String(auftrag?.titel || ""),
    url: String(auftrag?.url || ""),
    stelle: Number(bild.currentTime) || 0,
    dauer: Number.isFinite(bild.duration) ? bild.duration : 0,
    laeuft: !bild.paused && !bild.ended,
    stumm: bild.muted || bild.volume === 0,
    lautstaerke: Number(lautstaerke.value) || 0,
    tempo,
    qualitaet: String(stufenWahl.eintraege.find((eintrag) => eintrag.wert === stufenWahl.value)?.text || ""),
    qualitaeten: stufenWahl.eintraege.filter((eintrag) => eintrag.wert !== "-1").map((eintrag) => eintrag.text),
    fassung: String(fassungWahl.value || ""),
    fassungen: [...new Set(hosterBestand.map(fassungVon).filter(Boolean))],
    hoster: String(hosterBestand.find((eintrag) => eintrag.adresse === hosterWahl.value)?.hoster || auftrag?.hoster || ""),
    hosterliste: hosterBestand.map((eintrag) => ({ hoster: String(eintrag.hoster || ""), fassung: fassungVon(eintrag), adresse: eintrag.adresse })),
    untertitel: { aktiv: spur ? String(spur.name || spur.label || spur.lang || "") : "",
      spuren: untertitelSpuren.map((eintrag, i) => String(eintrag.name || eintrag.label || eintrag.lang || `Spur ${i + 1}`)) },
    upscaling: { an: Boolean(auftrag?.videoUpscaling ?? upscalingEingeschaltet),
      verfahren: String(hochrechnerStrom ? hochrechnerStromMethode : auftrag?.videoUpscalingMethod || ""),
      aufloesung: Number(auftrag?.videoUpscalingResolution) || (Number(upscalingAufloesung) || 0) },
    runde: inRunde, host: binHost,
    quellenWechsel: quellenWechselErlaubt()
  };
}

function untertitelNach(sprache) {
  const muster = sprache === "deutsch" ? /deu|ger|^de/i : sprache === "englisch" ? /eng|^en/i : null;
  if (!untertitelSpuren.length) return -1;
  if (!muster) return 0;
  return untertitelSpuren.findIndex((spur) => muster.test(`${spur.lang || spur.language || ""} ${spur.name || spur.label || ""}`));
}

async function assistentMessen(dauerMs = 3000) {
  const lesen = () => {
    const q = typeof bild.getVideoPlaybackQuality === "function" ? bild.getVideoPlaybackQuality() : null;
    const leinwand = leinwandZaehler();
    return { zeit: Date.now(), gezeigt: Number(q?.totalVideoFrames) || 0, verworfen: Number(q?.droppedVideoFrames) || 0,
      leinwandGezeichnet: leinwand.gezeichnet, leinwandAusgelassen: leinwand.ausgelassen, leinwandAktiv: Boolean(leinwand.aktiv),
      stelle: Number(bild.currentTime) || 0, puffert };
  };
  const a = lesen();
  let pufferte = a.puffert;
  const uhr = setInterval(() => { if (puffert) pufferte = true; }, 200);
  await new Promise((fertig) => setTimeout(fertig, dauerMs));
  clearInterval(uhr);
  const b = lesen();
  const sekunden = Math.max(0.5, (b.zeit - a.zeit) / 1000);
  return {
    sekunden,
    laeuft: !bild.paused && !bild.ended,
    bilderJeSekunde: (b.gezeigt - a.gezeigt) / sekunden,
    verworfenJeSekunde: Math.max(0, b.verworfen - a.verworfen) / sekunden,
    leinwandJeSekunde: (b.leinwandGezeichnet - a.leinwandGezeichnet) / sekunden,
    leinwandAusgelassenJeSekunde: Math.max(0, b.leinwandAusgelassen - a.leinwandAusgelassen) / sekunden,
    leinwandAktiv: b.leinwandAktiv,
    vorgerueckt: b.stelle - a.stelle,
    puffert: pufferte || puffert,
    vorrat: vorratVoraus(),
    aufloesung: bild.videoWidth && bild.videoHeight ? `${bild.videoWidth}x${bild.videoHeight}` : "",
    stufe: String(auftrag?.stufe || ""),
    tempo,
    verfahren: (upscalingHinweis && !upscalingHinweis.hidden && upscalingHinweis.textContent)
      || (hochrechnerStrom ? hochrechnerName(hochrechnerStromMethode) : "Originalbild")
  };
}

async function assistentTun(auftragKi = {}) {
  const tun = String(auftragKi.tun || "");
  letzteEingabe.zeit = Date.now();
  letzteEingabe.art = `Sprachassistent ${tun}`;
  if (tun === "fassung") {
    if (!quellenWechselErlaubt()) return { ok: false, grund: "runde" };
    const name = String(auftragKi.name || "");
    if (!hosterBestand.some((eintrag) => fassungVon(eintrag) === name)) return { ok: false, grund: "fehlt" };
    if (name === fassungWahl.value) return { ok: true };
    fassungWahl.value = name;
    fassungWechseln(name);
    return { ok: true };
  }
  if (tun === "hoster") {
    if (!quellenWechselErlaubt()) return { ok: false, grund: "runde" };
    const adresse = String(auftragKi.adresse || "");
    if (!hosterBestand.some((eintrag) => eintrag.adresse === adresse)) return { ok: false, grund: "fehlt" };
    hosterWechseln(adresse);
    return { ok: true };
  }
  if (tun === "untertitel") {
    if (!untertitelSpuren.length) return { ok: false, grund: "keine-spuren" };
    const nummer = auftragKi.an === false ? -1 : untertitelNach(String(auftragKi.sprache || "egal"));
    if (auftragKi.an !== false && nummer < 0) return { ok: false, grund: "keine-spuren" };
    untertitelWahl.value = String(nummer);
    untertitelVorgabe = window.ElfixUntertitelwahl.merken(nummer >= 0 ? untertitelSpuren[nummer] : null);
    bruecke.untertitelMerken?.(auftrag?.id, untertitelVorgabe);
    untertitelAnwenden(nummer);
    const spur = nummer >= 0 ? untertitelSpuren[nummer] : null;
    return { ok: true, name: spur ? String(spur.name || spur.label || spur.lang || "") : "" };
  }
  // Bildqualitaet ueber dieselbe Auswahl wie im Menue (waehlen() loest deren
  // Wechsel aus: hls.currentLevel, Hochrechner nachziehen).
  if (tun === "qualitaet") {
    const stufen = stufenWahl.eintraege.filter((eintrag) => eintrag.wert !== "-1");
    if (stufenWahl.disabled || stufen.length < 2) return { ok: false, grund: "eine-stufe" };
    const wunsch = String(auftragKi.stufe || "").toLowerCase();
    const hoehe = (text) => Number((/(\d{3,4})/.exec(String(text)) || [])[1]) || 0;
    let ziel = null;
    if (/auto/.test(wunsch)) ziel = stufenWahl.eintraege.find((eintrag) => eintrag.wert === "-1");
    else if (/best|hoch|max|höchst|hoechst|top/.test(wunsch)) ziel = stufen.reduce((a, b) => (hoehe(b.text) > hoehe(a.text) ? b : a));
    else if (/niedrig|schlecht|min|wenig|klein/.test(wunsch)) ziel = stufen.reduce((a, b) => (hoehe(b.text) < hoehe(a.text) ? b : a));
    else {
      const h = hoehe(wunsch) || ({ "4k": 2160, "uhd": 2160, "full hd": 1080, "fullhd": 1080, "hd": 720, "sd": 480 }[wunsch.trim()] || 0);
      ziel = stufen.find((eintrag) => hoehe(eintrag.text) === h) || null;
    }
    if (!ziel) return { ok: false, stufen: stufen.map((eintrag) => eintrag.text) };
    stufenWahl.waehlen(ziel.wert);
    schichtenZeigen();
    return { ok: stufenWahl.value === ziel.wert, name: ziel.text };
  }
  if (tun === "tempo") {
    if (inRunde && !binHost) return { ok: false, grund: "runde" };
    tempoSetzen(Number(auftragKi.faktor) || 1, true);
    schichtenZeigen();
    return { ok: true, tempo };
  }
  if (tun === "lautstaerke") {
    lautstaerke.value = String(Math.max(0, Math.min(100, Math.round(Number(auftragKi.wert) || 0))));
    sprachchatLautstaerkeAnwenden();
    if (Number(lautstaerke.value) > 0) bild.muted = false;
    knopfTon.textContent = bild.muted || bild.volume === 0 ? "🔇" : "🔊";
    lautstaerkeMerken();
    return { ok: true };
  }
  if (tun === "stelle") {
    if (!lokalesSpulenErlaubt()) return { ok: false, grund: "runde" };
    const dauer = Number.isFinite(bild.duration) ? bild.duration : 0;
    if (!dauer) return { ok: false, grund: "laedt" };
    const ziel = Math.max(0, Math.min(dauer - 1, Number(auftragKi.sekunden) || 0));
    await springenAuf(ziel / dauer);
    return { ok: true };
  }
  if (tun === "intro") {
    if (auftragKi.folgeWechsel) {
      // Gilt fuer die Folge, die gerade erst kommt - nicht fuer die alte.
      introVorgemerkt = { bis: Date.now() + 15 * 60000, nichtUrl: String(auftragKi.alteUrl || "") };
      return { ok: true, ergebnis: "vorgemerkt" };
    }
    const segment = aktuellesSkipsegment();
    if (segment && segment.type !== "outro") { markeNutzen(); return { ok: true, ergebnis: "jetzt" }; }
    const stelle = Number(bild.currentTime) || 0;
    const kommt = (skipSegmente || []).some((eintrag) => eintrag && eintrag.type !== "outro" && Number(eintrag.start) > stelle);
    if (kommt && auftragKi.vormerken) {
      introVorgemerkt = { bis: Date.now() + 15 * 60000, nichtUrl: "" };
      return { ok: true, ergebnis: "vorgemerkt" };
    }
    return { ok: false, ergebnis: "keins" };
  }
  if (tun === "schluss") {
    const neuerZaehler = await bruecke.schlussNachFolge(auftragKi.an !== false);
    weiterZaehler = Number(neuerZaehler) || 0;
    if (auftragKi.an !== false) weiterAbbrechen();
    autoZeigen();
    return { ok: true };
  }
  if (tun === "messen") return { ok: true, messung: await assistentMessen(Math.min(5000, Number(auftragKi.dauerMs) || 3000)) };
  return { ok: false, grund: "unbekannt" };
}

Object.defineProperty(window, "elfixAssistent", {
  value: Object.freeze({ lage: assistentLage, tun: assistentTun }),
  writable: false, configurable: false
});

bruecke.bereit();
