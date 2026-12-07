"use strict";

/*
 * Der Bestand im Kern - damit eine Fortschrittsmeldung nicht jedes Mal die
 * ganze Ablage ueber die Bruecke traegt.
 *
 * --- Warum ---------------------------------------------------------------------
 *
 * Bis 2.0.83 schickte Bestand.java bei jeder Fortschrittsmeldung - waehrend der
 * Wiedergabe alle paar Sekunden - alle Eintraege an fortschritt.medienStandVerbuchen
 * und bekam die ganze Liste zurueck. Mit 165 Eintraegen sind das rund 0,9 MB JSON,
 * als Java-Zeichenkette doppelt so viel, mehrfach kopiert: hin als Text, im Kern
 * geparst, zurueck als Text, in Java wieder geparst. Gemessen am Fire TV
 * (15.9.2026): waehrend der Wiedergabe alle 10 s eine Speicherbereinigung, die
 * ~20 MB grosse Objekte freigab, bis "Speicher wird knapp".
 *
 * --- Wie ------------------------------------------------------------------------
 *
 * medienStandVerbuchen aendert immer hoechstens einen Eintrag (den passenden
 * oder einen neuen) und holt ihn gegebenenfalls nach vorn; die ganze Liste
 * braucht es nur, um diesen einen zu finden. Deshalb haelt der Kern die Liste
 * selbst, unter einer Stand-Kennung:
 *
 *   setzen(stand, favoriten)         die ganze Liste - nur, wenn sich in Java
 *                                    etwas geaendert hat, das der Kern nicht kennt
 *   verbuchen(stand, liste|null, ...) Adresse und Messung; die Liste nur, wenn
 *                                    sich in Java etwas geaendert hat, das der
 *                                    Kern nicht kennt. Zurueck kommt der
 *                                    geaenderte Eintrag, wohin er gehoert und die
 *                                    neue Stand-Kennung
 *
 * Die Reihenfolge ist genau die von Bestand.fortschrittAusfuehren: der
 * kern-host spreizt das Argumentfeld positionsgenau. Eine fruehere Fassung
 * erwartete die Liste ueber ein eigenes setzen() - Java schickte sie aber als
 * zweites Argument mit, und sie landete im Feld fuer die aktive ID.
 *
 * Passt die Kennung nicht, antwortet verbuchen mit { neuLaden: true } und
 * rechnet nichts - Java schickt dann die Liste und fragt noch einmal.
 *
 * Kennungen statt eines Zaehlers, und mit Absicht: Java zaehlt seine Revision
 * bei jeder Aenderung hoch, auch bei solchen, die der Kern nicht kennt. Ein
 * Zaehler auf beiden Seiten koennte zufaellig dieselbe Zahl erreichen - und der
 * Kern rechnete dann auf einer Liste, der eine Aenderung fehlt. Eine Kennung,
 * die nur der Kern vergibt und nur eine Liste meint, kann das nicht. Die
 * Regel selbst bleibt dieselbe, an derselben Stelle (fortschritt.js); hier
 * steht nur, welche Liste sie bekommt und was davon zurueckgeht.
 *
 * Wie Java eine Aenderung anwendet, steht in `anwenden` - und in
 * Bestand.aenderungAnwenden genauso. Der Pruefstand (tests/bestanddeltatest.js
 * am Rechner, BestandDeltaTest in Java) beweist an echten Bestaenden, dass das
 * Ergebnis dasselbe ist wie mit der ganzen Liste.
 */
(function () {
  const fortschritt = require("fortschritt");
  const folgenadresse = require("folgenadresse");

  // Die Obergrenze, die medienStandVerbuchen beim Anlegen eines neuen Eintrags
  // setzt (favorites.slice(0, 600)). Java muss sie beim Anwenden ebenso kennen.
  const HOECHSTENS = 600;

  let liste = null;
  let stand = "";
  let zaehler = 0;

  function setzen(neuerStand, favoriten) {
    liste = Array.isArray(favoriten) ? favoriten : [];
    stand = String(neuerStand || "");
    return { stand, anzahl: liste.length };
  }

  /**
   * Eine Aenderung auf eine Liste anwenden - genau so, wie Bestand.java es tut.
   * Gibt eine neue Liste zurueck; die alte bleibt unberuehrt.
   */
  function anwenden(vorher, aenderung) {
    if (!aenderung || !aenderung.eintrag || !aenderung.eintrag.id) return vorher.slice();
    const eintrag = aenderung.eintrag;
    const nachher = vorher.slice();
    const stelle = nachher.findIndex((item) => item && item.id === eintrag.id);
    if (stelle >= 0) nachher.splice(stelle, 1);
    if (aenderung.vorn || stelle < 0) nachher.unshift(eintrag);
    else nachher.splice(stelle, 0, eintrag);
    if (aenderung.neu && nachher.length > HOECHSTENS) nachher.length = HOECHSTENS;
    return nachher;
  }

  function verbuchen(basis, favoriten, aktiverFavoritId, watchpartyFuehrt, provider, url, meta, options) {
    if (Array.isArray(favoriten)) setzen(basis, favoriten);
    if (liste === null || !stand || String(basis || "") !== stand) return { neuLaden: true };
    const vorher = liste;
    const vorherStelle = new Map(vorher.map((item, index) => [item && item.id, index]));
    const ergebnis = fortschritt.medienStandVerbuchen({
      favoriten: vorher,
      aktiverFavoritId: aktiverFavoritId || "",
      watchpartyFuehrt: Boolean(watchpartyFuehrt)
    }, provider, url, meta || {}, options || {});
    const eintrag = ergebnis.eintrag || null;
    const nachher = Array.isArray(ergebnis.favoriten) ? ergebnis.favoriten : vorher;
    const vorn = Boolean(eintrag && nachher[0] && nachher[0].id === eintrag.id
      && (ergebnis.neu || vorherStelle.get(eintrag.id) !== 0));
    // Die Liste des Kerns ist ab jetzt die neue - unter einer neuen Kennung,
    // die Java erst nach dem Anwenden derselben Aenderung uebernimmt.
    liste = nachher;
    if (eintrag) {
      zaehler += 1;
      stand = `${basis}>${zaehler}`;
    }
    return {
      eintrag,
      neu: Boolean(ergebnis.neu),
      vorn,
      stand,
      meldungen: ergebnis.meldungen || [],
      diagnosen: ergebnis.diagnosen || []
    };
  }

  /**
   * Filme in alter Form (/filme/film-N) auf ihre neue Adresse staffel-0/episode-N -
   * dieselbe Umstellung wie loadFavorites am Rechner (filmEintragUmziehen), mit
   * demselben Modul. Die alte Adresse endet seit dem Plattformumzug im 404.
   * Die Kennung bleibt: mediaSlugFromUrl liest beide als <reihe>:filme:film-N.
   */
  function filmeUmziehen(favoriten) {
    let umgezogen = 0;
    const neu = (Array.isArray(favoriten) ? favoriten : []).map((eintrag) => {
      const adresse = folgenadresse.filmUmzug(String((eintrag && eintrag.url) || ""));
      if (!adresse) return eintrag;
      umgezogen += 1;
      return Object.assign({}, eintrag, { url: adresse, normalizedUrl: fortschritt.normalizeFavoriteUrl(adresse) });
    });
    // Im selben Durchgang nach dem Start: Slug-Titel durch den echten eines
    // anderen Eintrags zum selben Werk ersetzen (fortschritt.titelVonGeschwistern,
    // dieselbe Regel wie am Rechner).
    umgezogen += fortschritt.titelVonGeschwistern(neu);
    return { umgezogen, favoriten: umgezogen ? neu : [] };
  }

  module.exports = { setzen, verbuchen, anwenden, filmeUmziehen, HOECHSTENS };
}());
