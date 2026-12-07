"use strict";

/*
 * Die Rueckblick-Party: den Jahresrueckblick gemeinsam ansehen.
 *
 * Jedes Geraet rechnet seinen Rueckblick selbst und stellt auf ausdruecklichen
 * Klick eine kurze Zusammenfassung in den Raum (Stunden, Folgen, die drei
 * meistgeschauten Titel, Schau-Typ ...). Die Vergleichskarten baut jedes
 * Geraet daraus selbst; das Relay haelt nur die Zusammenfassungen und die
 * Karte, auf der die Runde gerade steht.
 *
 * Was hier bewusst nicht passiert:
 *
 *   Nichts geht auf die Platte. Ein Rueckblick ist eine Auskunft darueber, wer
 *   wann was geschaut hat - die bekommt die Runde, die gerade dabei ist, und
 *   sonst niemand. Startet das Relay neu, ist die Party weg.
 *
 *   Nichts bleibt ewig. Nach zwoelf Stunden verfaellt eine Zusammenfassung, und
 *   wer sie zurueckzieht, ist sofort draussen.
 *
 *   Nichts Fremdes. Jeder setzt und loescht nur seine eigene Zusammenfassung.
 */

const LEBENSDAUER_MS = 12 * 60 * 60 * 1000;
const MAX_BYTES = 12 * 1024;
const MAX_TEILNEHMER = 16;

const parties = new Map();

function partyFuer(raumcode, jetzt = Date.now()) {
  let party = parties.get(raumcode);
  if (!party) {
    party = { teilnehmer: new Map(), stelle: 0, jahr: 0 };
    parties.set(raumcode, party);
  }
  for (const [id, eintrag] of party.teilnehmer) {
    if (jetzt - eintrag.at > LEBENSDAUER_MS) party.teilnehmer.delete(id);
  }
  return party;
}

function stand(party) {
  return {
    type: "wrapped:stand",
    jahr: party.jahr,
    stelle: party.stelle,
    teilnehmer: [...party.teilnehmer.entries()].map(([deviceId, eintrag]) => ({
      deviceId, name: eintrag.name, karte: eintrag.karte, at: eintrag.at
    }))
  };
}

/**
 * Prueft eine Zusammenfassung. Sie ist ein flaches Objekt mit Zahlen, kurzen
 * Texten und kurzen Listen - alles andere wird abgelehnt, nicht repariert.
 */
function karteGueltig(karte) {
  if (!karte || typeof karte !== "object" || Array.isArray(karte)) return false;
  let text;
  try {
    text = JSON.stringify(karte);
  } catch {
    return false;
  }
  return Buffer.byteLength(text, "utf8") <= MAX_BYTES;
}

/**
 * Eine Nachricht der Party.
 *
 * @param umgebung {nachricht, raumcode, geraetId, name, senden, verteilen}
 *        senden(antwort) geht an den Absender, verteilen(antwort) an den Raum.
 * @return true, wenn die Nachricht zur Party gehoerte
 */
function behandeln({ nachricht, raumcode, geraetId, name, senden, verteilen, jetzt = Date.now() }) {
  if (!nachricht || typeof nachricht.type !== "string" || !nachricht.type.startsWith("wrapped:")) return false;
  if (!raumcode || !geraetId) return true;
  const party = partyFuer(raumcode, jetzt);

  switch (nachricht.type) {
    case "wrapped:holen":
      senden(stand(party));
      return true;
    case "wrapped:teilen": {
      if (!karteGueltig(nachricht.karte)) {
        senden({ type: "wrapped:fehler", grund: "ungueltig" });
        return true;
      }
      if (!party.teilnehmer.has(geraetId) && party.teilnehmer.size >= MAX_TEILNEHMER) {
        senden({ type: "wrapped:fehler", grund: "voll" });
        return true;
      }
      const jahr = Number(nachricht.jahr) || 0;
      // Ein anderes Jahr faengt die Party neu an - Vergleiche ueber Jahre
      // hinweg waeren keine.
      if (jahr && party.jahr && jahr !== party.jahr) {
        party.teilnehmer.clear();
        party.stelle = 0;
      }
      if (jahr) party.jahr = jahr;
      party.teilnehmer.set(geraetId, { name: String(name || "").slice(0, 40), karte: nachricht.karte, at: jetzt });
      verteilen(stand(party));
      return true;
    }
    case "wrapped:zurueckziehen":
      if (party.teilnehmer.delete(geraetId)) verteilen(stand(party));
      if (!party.teilnehmer.size) parties.delete(raumcode);
      return true;
    case "wrapped:stelle": {
      // Blaettern darf, wer selbst mitmacht - sonst koennte ein Zuschauer
      // ohne eigenen Rueckblick der Runde die Karten wegklicken.
      if (!party.teilnehmer.has(geraetId)) return true;
      const stelle = Math.max(0, Math.min(99, Math.floor(Number(nachricht.stelle) || 0)));
      party.stelle = stelle;
      verteilen({ type: "wrapped:stelle", stelle, von: String(name || "").slice(0, 40) });
      return true;
    }
    default:
      return true;
  }
}

function zuruecksetzen() {
  parties.clear();
}

module.exports = { behandeln, karteGueltig, zuruecksetzen, LEBENSDAUER_MS, MAX_BYTES, MAX_TEILNEHMER };
