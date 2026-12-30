"use strict";

// "Hey Elfix" als Assistent: aus einem verstandenen Satz wird eine Handlung.
//
// Was ein Satz bedeutet, sagt shared/sprachbefehle.js. Hier wird entschieden,
// was daraus folgt - und zwar nur ueber die Wege, die die App ohnehin hat: die
// Fernbedienungsbefehle an Player und Anbieterseite, die Suche ueber alle
// Anbieter, das Oeffnen aus Watchlist und Suchtreffern. Dieses Modul kennt
// davon nichts selbst; main.js reicht die Wege als Funktionen herein. Das
// macht es ohne Electron pruefbar (tests/sprachassistenttest.js).
//
// Zwei Regeln:
//   - Nie still nichts tun. Was nicht geht, wird gesagt ("Gerade laeuft
//     nichts"); was unklar ist, wird gefragt ("Welche Folge?", "Welche meinst
//     du?") - und die Antwort kommt ohne erneutes "Hey Elfix".
//   - Die eigene Watchlist zuerst. Wer "oeffne One Piece" sagt und One Piece
//     schaut, will weiterschauen - nicht die Suche durch alle Anbieter.
const befehle = require("../shared/sprachbefehle");
const folgenadresse = require("../shared/folgenadresse");
const { raumName } = require("../shared/raumname");

// Wie lange eine Nachfrage als Kontext gilt. Die Erkennung hoert acht
// Sekunden auf die Antwort; die Frist ist etwas laenger, damit auch eine
// spaete Antwort und ein Klick in die Auswahl noch zaehlen.
const NACHFRAGE_MS = 20000;
// Ab hier gilt ein Titel als gemeint, darunter wird gefragt.
const SICHER = 0.86;
const ABSTAND = 0.1;
const MOEGLICH = 0.5;
const HOECHSTENS = 5;

/** Die Adresse einer bestimmten Folge zu einer Serien- oder Folgenadresse. */
function folgenAdresse(adresse, staffel, folge) {
  const gelesen = folgenadresse.lesen(adresse);
  // Ein Film (Staffel 0) hat keine Staffeln und Folgen.
  if (gelesen && gelesen.filme) return "";
  if (gelesen) {
    try {
      const url = new URL(adresse);
      url.pathname = `/${gelesen.art}/${gelesen.slug}/staffel-${staffel}/episode-${folge}`;
      url.search = "";
      url.hash = "";
      return url.href;
    } catch { /* unten weiter */ }
  }
  // Andere Anbieter: nur wenn die Adresse schon eine Folge ist, laesst sich
  // die Nummer tauschen.
  try {
    const url = new URL(adresse);
    let staffelDa = false;
    let folgeDa = false;
    url.pathname = url.pathname
      .replace(/\/(staffel|season)-\d+(?=\/|$)/i, (_m, wort) => { staffelDa = true; return `/${wort}-${staffel}`; })
      .replace(/\/(episode|folge)-\d+(?=\/|$)/i, (_m, wort) => { folgeDa = true; return `/${wort}-${folge}`; });
    return staffelDa && folgeDa ? url.href : "";
  } catch {
    return "";
  }
}

/** Welche Staffel steckt in der Adresse? null, wenn keine. */
function staffelAus(adresse) {
  const gelesen = folgenadresse.lesen(adresse);
  if (gelesen && gelesen.staffel) return gelesen.staffel;
  const treffer = /\/(?:staffel|season)-(\d+)(?=\/|$)/i.exec(String(adresse || ""));
  return treffer ? Number(treffer[1]) : null;
}

function erstellen(wege) {
  const {
    sprache = () => "de",
    // [{ id, titel, url, providerId, fortschritt }] - Reihenfolge = zuletzt benutzt zuerst
    watchlist = () => [],
    // titel -> Promise<[{ titel, quellen: [{ providerId, providerName, url }] }]>
    suchen = async () => [],
    // -> { art: "spieler" | "seite" | "", url }
    wiedergabe = () => ({ art: "" }),
    // (befehl, optionen) -> Promise<{ ok, grund }>
    steuern = async () => ({ ok: true }),
    // (an | null) -> Promise<{ ok, an, grund }>
    upscaling = async () => ({ ok: false }),
    // ({ art: "favorit", id, url?, autoplay } | { art: "treffer", providerId, url, titel })
    oeffnen = async () => {},
    suchenZeigen = () => {},
    auswahlZeigen = () => {},
    antworten = () => {},
    nachfragen = () => {},
    jetzt = () => Date.now()
  } = wege;

  // Die offene Rueckfrage: { art: "auswahl" | "titel" | "folge", bis, ... }
  let offen = null;
  // Was die letzte Titelsuche gefunden hat - auch wenn eindeutig geoeffnet
  // wurde. Die KI braucht das fuer "nein, den anderen".
  let letzteKandidaten = [];
  let zuletztGeoeffnet = null;

  function sagen(schluessel, spracheAntwort, werte, art = "info") {
    const text = befehle.antwort(schluessel, spracheAntwort, werte);
    antworten(text, { art, schluessel, sprache: spracheAntwort });
    return text;
  }

  function fragen(kontext, schluessel, spracheAntwort, werte) {
    offen = { ...kontext, sprache: spracheAntwort, bis: jetzt() + NACHFRAGE_MS };
    sagen(schluessel, spracheAntwort, werte, "frage");
    nachfragen();
  }

  // --- Titel finden ---------------------------------------------------------------
  // Angefangen und zuletzt geschaut zuerst. Dieselbe Serie steht oft mehrfach
  // da - privat und je Watchparty-Raum. Gemessen am 15.12.2026 in einer echten
  // Ablage: Bleach privat bei S1F1 (September), im Raum bei S8F14 (gestern).
  // "Oeffne Bleach" meint die Folge, an der man steht - also den Eintrag mit
  // Fortschritt und juengstem Datum, gleich ob privat oder im Raum.
  function rang(eintrag) {
    const zeit = Date.parse(eintrag.zuletzt || "") || 0;
    return (eintrag.fortschritt ? 1e15 : 0) + zeit;
  }

  function ausWatchlist(titel) {
    const besteJeTitel = new Map();
    for (const eintrag of watchlist()) {
      const form = befehle.flach(eintrag.titel);
      const bisher = besteJeTitel.get(form);
      if (!bisher || rang(eintrag) > rang(bisher)) besteJeTitel.set(form, eintrag);
    }
    return [...besteJeTitel.values()].sort((a, b) => rang(b) - rang(a)).map((eintrag, stelle) => ({
      art: "favorit",
      id: eintrag.id,
      titel: eintrag.titel,
      url: eintrag.url,
      providerId: eintrag.providerId,
      anbieter: eintrag.raum ? `Watchparty ${raumName(eintrag.raum)}` : (eintrag.providerName || ""),
      fortschritt: eintrag.fortschritt === true,
      raum: eintrag.raum || "",
      // Angefangene Serien gewinnen gegen aehnlich klingende ("Naruto" /
      // "Naruto Shippuden"), juengere gegen aeltere.
      punkte: befehle.titelPunkte(titel, eintrag.titel) + (eintrag.fortschritt ? 0.06 : 0) - stelle * 0.0001
    })).filter((kandidat) => kandidat.punkte >= MOEGLICH);
  }

  async function kandidatenFinden(titel) {
    const eigene = ausWatchlist(titel).sort((a, b) => b.punkte - a.punkte);
    // Eindeutig in der eigenen Watchlist: keine Suche, kein Warten.
    if (eigene[0] && eigene[0].punkte >= 0.95 && !(eigene[1] && eigene[1].punkte >= eigene[0].punkte - ABSTAND)) {
      return eigene;
    }
    let gruppen = [];
    try { gruppen = await suchen(titel); } catch { gruppen = []; }
    const fremde = [];
    for (const gruppe of Array.isArray(gruppen) ? gruppen : []) {
      const quelle = gruppe?.quellen?.[0];
      if (!quelle?.url || !quelle.providerId) continue;
      const name = gruppe.titel || quelle.titel || "";
      const form = befehle.flach(name);
      // Steht derselbe Titel in der Watchlist, ist das der bessere Eintrag:
      // dort ist der Stand gespeichert.
      if (eigene.some((eintrag) => befehle.flach(eintrag.titel) === form)) continue;
      fremde.push({
        art: "treffer",
        titel: name,
        url: quelle.url,
        providerId: quelle.providerId,
        anbieter: (gruppe.quellen || []).map((eintrag) => eintrag.providerName).filter(Boolean).join(", "),
        punkte: befehle.titelPunkte(titel, name)
      });
    }
    return [...eigene, ...fremde.filter((kandidat) => kandidat.punkte >= MOEGLICH)]
      .sort((a, b) => b.punkte - a.punkte);
  }

  function eindeutig(kandidaten) {
    const [erster, zweiter] = kandidaten;
    if (!erster || erster.punkte < SICHER) return false;
    return !zweiter || erster.punkte - zweiter.punkte >= ABSTAND;
  }

  async function kandidatOeffnen(kandidat, wunsch = {}, spracheAntwort = sprache()) {
    offen = null;
    zuletztGeoeffnet = kandidat;
    const titel = kandidat.titel;
    if (wunsch.folge || wunsch.staffel) {
      const staffel = wunsch.staffel || staffelAus(kandidat.url) || 1;
      const folge = wunsch.folge || 1;
      const ziel = folgenAdresse(kandidat.url, staffel, folge);
      if (ziel) {
        await oeffnen(kandidat.art === "favorit"
          ? { art: "favorit", id: kandidat.id, url: ziel, titel }
          : { art: "treffer", providerId: kandidat.providerId, url: ziel, titel });
        sagen("oeffneFolge", spracheAntwort, { titel, staffel, folge }, "ok");
        return { getan: "oeffnen", kandidat, ziel };
      }
      sagen("folgeGehtNicht", spracheAntwort, {}, "hinweis");
    }
    if (kandidat.art === "favorit") {
      await oeffnen({ art: "favorit", id: kandidat.id, autoplay: kandidat.fortschritt, titel });
      if (!(wunsch.folge || wunsch.staffel)) {
        sagen(kandidat.fortschritt ? "weiterschauen" : "oeffne", spracheAntwort, { titel }, "ok");
      }
    } else {
      await oeffnen({ art: "treffer", providerId: kandidat.providerId, url: kandidat.url, titel });
      if (!(wunsch.folge || wunsch.staffel)) sagen("oeffne", spracheAntwort, { titel }, "ok");
    }
    return { getan: "oeffnen", kandidat };
  }

  async function titelOeffnen(titel, wunsch, spracheAntwort) {
    sagen("sucht", spracheAntwort, { titel }, "laeuft");
    const kandidaten = await kandidatenFinden(titel);
    letzteKandidaten = kandidaten.slice(0, HOECHSTENS);
    if (!kandidaten.length) {
      sagen("keineTreffer", spracheAntwort, { titel }, "hinweis");
      suchenZeigen(titel);
      return { getan: "keine-treffer", titel };
    }
    if (eindeutig(kandidaten)) return kandidatOeffnen(kandidaten[0], wunsch, spracheAntwort);
    const angebot = kandidaten.slice(0, HOECHSTENS);
    auswahlZeigen({
      frage: titel,
      kandidaten: angebot.map((kandidat, stelle) => ({
        nummer: stelle + 1, titel: kandidat.titel, anbieter: kandidat.anbieter, art: kandidat.art
      }))
    });
    fragen({ art: "auswahl", kandidaten: angebot, wunsch }, "auswahl", spracheAntwort, { n: angebot.length });
    return { getan: "auswahl", kandidaten: angebot };
  }

  // --- Was laeuft ----------------------------------------------------------------
  const BRAUCHT_WIEDERGABE = new Set(["pause", "abspielen", "stumm", "lauter", "leiser", "vollbild",
    "naechste", "vorherige", "spulen", "intro"]);

  async function wiedergabeBefehl(absicht) {
    const lage = wiedergabe() || {};
    if (!lage.art) {
      sagen("nichtsLaeuft", absicht.sprache, {}, "hinweis");
      return { getan: "nichts-laeuft" };
    }
    if (absicht.absicht === "intro") {
      if (lage.art !== "spieler") {
        sagen("nurSpieler", absicht.sprache, {}, "hinweis");
        return { getan: "nur-spieler" };
      }
      await steuern("intro", {
        hinweis: befehle.antwort("intro", absicht.sprache),
        hinweisFehlt: befehle.antwort("introFehlt", absicht.sprache)
      });
      return { getan: "intro" };
    }
    if (absicht.absicht === "spulen") {
      const sekunden = absicht.sekunden || (absicht.richtung === "vor" ? 30 : 10);
      const schluessel = absicht.richtung === "vor" ? "vor" : "zurueck";
      const text = befehle.antwort(schluessel, absicht.sprache, { n: sekunden });
      await steuern(absicht.richtung, { sekunden, hinweis: text });
      sagen(schluessel, absicht.sprache, { n: sekunden }, "ok");
      return { getan: absicht.richtung, sekunden };
    }
    const text = befehle.antwort(absicht.absicht, absicht.sprache);
    const ergebnis = await steuern(absicht.absicht, { hinweis: text });
    if (ergebnis && ergebnis.ok === false && ergebnis.grund === "erste-folge") {
      sagen("folgeGehtNicht", absicht.sprache, {}, "hinweis");
      return { getan: "nicht-moeglich" };
    }
    sagen(absicht.absicht, absicht.sprache, {}, "ok");
    return { getan: absicht.absicht };
  }

  async function folgeBefehl(absicht) {
    if (absicht.titel) {
      return titelOeffnen(absicht.titel, { staffel: absicht.staffel, folge: absicht.folge }, absicht.sprache);
    }
    const lage = wiedergabe() || {};
    if (!lage.art || !lage.url) {
      fragen({ art: "titel", wunsch: { staffel: absicht.staffel, folge: absicht.folge } }, "frageSerie", absicht.sprache);
      return { getan: "frage-serie" };
    }
    const staffel = absicht.staffel || staffelAus(lage.url) || 1;
    const folge = absicht.folge || 1;
    const ziel = folgenAdresse(lage.url, staffel, folge);
    if (!ziel) {
      sagen("folgeGehtNicht", absicht.sprache, {}, "hinweis");
      return { getan: "nicht-moeglich" };
    }
    await steuern("folge", { url: ziel, hinweis: befehle.antwort("folge", absicht.sprache, { staffel, folge }) });
    sagen("folge", absicht.sprache, { staffel, folge }, "ok");
    return { getan: "folge", ziel, staffel, folge };
  }

  async function ausfuehren(absicht) {
    const s = absicht.sprache;
    switch (absicht.absicht) {
      case "abbrechen":
        offen = null;
        sagen("abgebrochen", s, {}, "ok");
        return { getan: "abgebrochen" };
      case "hilfe":
        sagen("hilfe", s, {}, "hilfe");
        return { getan: "hilfe" };
      case "upscaling": {
        const ergebnis = await upscaling(absicht.an, {
          hinweisAn: befehle.antwort("upscalingAn", s), hinweisAus: befehle.antwort("upscalingAus", s)
        });
        if (!ergebnis?.ok) {
          sagen(ergebnis?.grund === "rtx-lizenz" ? "upscalingLizenz" : "nurSpieler", s, {}, "hinweis");
          return { getan: "upscaling-fehlgeschlagen", grund: ergebnis?.grund };
        }
        sagen(ergebnis.an ? "upscalingAn" : "upscalingAus", s, {}, "ok");
        return { getan: "upscaling", an: ergebnis.an };
      }
      case "folge":
        return folgeBefehl(absicht);
      case "oeffnen":
        return titelOeffnen(absicht.titel, {}, s);
      case "weiterschauen": {
        if (absicht.titel) return titelOeffnen(absicht.titel, {}, s);
        // Das zuletzt Geschaute mit Fortschritt - nicht das erste in der Liste.
        const zuletzt = watchlist().filter((eintrag) => eintrag.fortschritt).sort((a, b) => rang(b) - rang(a))[0];
        if (!zuletzt) {
          sagen("nichtsZumWeiterschauen", s, {}, "hinweis");
          return { getan: "nichts-zum-weiterschauen" };
        }
        return kandidatOeffnen({ art: "favorit", id: zuletzt.id, titel: zuletzt.titel, url: zuletzt.url, fortschritt: true }, {}, s);
      }
      case "suche":
        suchenZeigen(absicht.text);
        return { getan: "suche", text: absicht.text };
      case "unklar":
        if (absicht.fehlt === "folge") {
          fragen({ art: "folge", titel: absicht.titel || "" }, "frageFolge", s);
          return { getan: "frage-folge" };
        }
        fragen({ art: "titel", wunsch: {}, suche: absicht.suche === true }, "frageTitel", s);
        return { getan: "frage-titel" };
      default:
        if (BRAUCHT_WIEDERGABE.has(absicht.absicht)) return wiedergabeBefehl(absicht);
        suchenZeigen(absicht.text || "");
        return { getan: "suche" };
    }
  }

  // Eine Antwort auf die offene Frage? null, wenn der Satz etwas anderes ist.
  async function alsAntwort(satz) {
    const kontext = offen;
    const s = kontext.sprache || sprache();
    const absicht = befehle.verstehen(satz, { sprache: s });
    if (absicht.absicht === "abbrechen") {
      offen = null;
      sagen("abgebrochen", absicht.sprache, {}, "ok");
      return { getan: "abgebrochen" };
    }
    if (kontext.art === "auswahl") {
      const nummer = befehle.auswahl(satz, { sprache: s });
      if (nummer && nummer <= kontext.kandidaten.length) {
        return kandidatOeffnen(kontext.kandidaten[nummer - 1], kontext.wunsch, s);
      }
      // Den Titel eines Angebots gesagt ("den zweiten" nicht, aber "naruto shippuden").
      const nachTitel = kontext.kandidaten
        .map((kandidat) => ({ kandidat, punkte: befehle.titelPunkte(satz, kandidat.titel) }))
        .sort((a, b) => b.punkte - a.punkte);
      if (nachTitel[0] && nachTitel[0].punkte >= 0.8 && (!nachTitel[1] || nachTitel[0].punkte - nachTitel[1].punkte >= 0.05)) {
        return kandidatOeffnen(nachTitel[0].kandidat, kontext.wunsch, s);
      }
      return null;
    }
    if (kontext.art === "folge") {
      if (absicht.absicht === "folge") {
        return folgeBefehl({ ...absicht, titel: absicht.titel || kontext.titel });
      }
      const zahl = befehle.ersteZahl(satz, { sprache: s });
      if (zahl) return folgeBefehl({ absicht: "folge", sprache: s, staffel: null, folge: zahl, titel: kontext.titel });
      return null;
    }
    if (kontext.art === "titel") {
      // Ein Befehl ist keine Titelangabe ("pause" auf "Was soll ich oeffnen?").
      if (!["suche", "oeffnen", "weiterschauen", "folge"].includes(absicht.absicht)) return null;
      const titel = absicht.titel || absicht.text || "";
      if (!titel) return null;
      offen = null;
      if (kontext.suche) {
        suchenZeigen(titel);
        return { getan: "suche", text: titel };
      }
      const wunsch = absicht.absicht === "folge"
        ? { staffel: absicht.staffel || kontext.wunsch?.staffel, folge: absicht.folge || kontext.wunsch?.folge }
        : kontext.wunsch || {};
      return titelOeffnen(titel, wunsch, s);
    }
    return null;
  }

  return {
    /**
     * Ein Satz aus der Erkennung: { text, roh, quelle }. roh ist der ganze
     * Satz, text die bereinigte Suche (aeltere Seiten schicken nur text).
     */
    async verarbeiten(ereignis) {
      const satz = String(ereignis?.roh || ereignis?.text || "").trim();
      if (!satz) return { getan: "nichts" };
      if (offen && jetzt() <= offen.bis) {
        const antwort = await alsAntwort(satz);
        if (antwort) return antwort;
      }
      offen = null;
      return ausfuehren(befehle.verstehen(satz, { sprache: sprache() }));
    },
    /** Ein Klick in die angebotene Auswahl (1..n). */
    async waehlen(nummer) {
      if (!offen || offen.art !== "auswahl") return { getan: "keine-auswahl" };
      const kandidat = offen.kandidaten[Number(nummer) - 1];
      if (!kandidat) return { getan: "keine-auswahl" };
      return kandidatOeffnen(kandidat, offen.wunsch, offen.sprache || sprache());
    },
    get offen() { return offen; },
    /** Eine fertige Absicht ausfuehren (fuer die KI: dieselben Wege, dieselben Antworten). */
    ausfuehren(absicht) {
      offen = null;
      return ausfuehren({ sprache: sprache(), ...absicht });
    },
    /** Einen der zuletzt gefundenen Kandidaten oeffnen (1..n). */
    async kandidatNehmen(nummer, wunsch = {}, spracheAntwort = sprache()) {
      const kandidat = letzteKandidaten[Number(nummer) - 1];
      if (!kandidat) return { getan: "keine-auswahl" };
      return kandidatOeffnen(kandidat, wunsch, spracheAntwort);
    },
    get letzteKandidaten() { return letzteKandidaten.map((k, i) => ({ nummer: i + 1, titel: k.titel, art: k.art, anbieter: k.anbieter })); },
    get zuletztGeoeffnet() { return zuletztGeoeffnet ? { titel: zuletztGeoeffnet.titel, art: zuletztGeoeffnet.art, url: zuletztGeoeffnet.url } : null; },
    offenVerwerfen() { offen = null; }
  };
}

module.exports = { erstellen, folgenAdresse, staffelAus, NACHFRAGE_MS };
