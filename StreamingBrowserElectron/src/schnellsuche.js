"use strict";

/*
 * Ob sich eine Schnellsuche (AniWorld /ajax/search) noch lohnt.
 *
 * AniWorld ist im November 2026 auf die Plattform des neuen S.to umgezogen; die
 * alte Ajax-Suche antwortet seither mit 404. ELFIX fragte sie trotzdem vor
 * jeder Suche, jeder Suchvariante und jeder Kernwortsuche - gemessen kostete
 * das ~230 ms, bevor die echte Suchseite (~300 ms) ueberhaupt an der Reihe war.
 *
 * Die Regel: Antwortet die Adresse mit 404, 405 oder 410, ist sie fuer
 * RUHE_MS still. Eine erfolgreiche Antwort hebt das sofort auf. Netzfehler und
 * Serverstoerungen (5xx, 429) zaehlen nicht - sie sagen nichts darueber, ob es
 * die Adresse noch gibt. Nach der Ruhe wird einmal neu gefragt: fuehrt ein
 * Anbieter die Schnellsuche wieder ein, merkt ELFIX es von selbst.
 */

const RUHE_MS = 6 * 60 * 60 * 1000;
const WEG = new Set([404, 405, 410]);

function erstellen(optionen = {}) {
  const jetzt = optionen.jetzt || (() => Date.now());
  const ruheMs = Number(optionen.ruheMs) > 0 ? Number(optionen.ruheMs) : RUHE_MS;
  const stillBis = new Map();

  function schluessel(adresse) {
    try { return new URL(adresse).origin; } catch (_) { return String(adresse || ""); }
  }

  return {
    /** Lohnt sich die Frage an diese Adresse gerade? */
    fragen(adresse) {
      const bis = stillBis.get(schluessel(adresse));
      if (!bis) return true;
      if (jetzt() >= bis) {
        stillBis.delete(schluessel(adresse));
        return true;
      }
      return false;
    },
    /** Was die Adresse geantwortet hat. `status` 0 heisst: gar keine Antwort. */
    antwort(adresse, status, brauchbar) {
      const ziel = schluessel(adresse);
      if (brauchbar) stillBis.delete(ziel);
      else if (WEG.has(Number(status))) stillBis.set(ziel, jetzt() + ruheMs);
    }
  };
}

module.exports = { erstellen, RUHE_MS };
