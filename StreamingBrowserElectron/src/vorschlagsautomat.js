"use strict";

// Der Vorschlags-Automat: drei Walzen, drei Vorschlaege - "Nochmal drehen"
// zieht drei neue, ohne die schon gezeigten zu wiederholen (Wunsch des
// Nutzers, 15.12.2026: "wie eine Slotmaschine ... und dann kann man rerollen").
//
// Gezogen wird aus zwei Toepfen:
//   - den persoenlichen Empfehlungen der Engine (empfehlungslauf.persoenlich,
//     mit Bild und fertig formuliertem Grund - siehe
//     empfehlungsgruende-aus-score-beitraegen: der Grund kommt aus dem Scoring)
//   - "Das schauen andere" auf den Seiten der zuletzt geschauten Titel; deren
//     Grund ("Ähnlich wie X") ist belegt, weil der Anbieter ihn dort zeigt.
// Gemischt im Reissverschluss, damit beide Arten auf die Walzen kommen. Die
// Reihenfolge des Topfes bleibt das Gewicht: vorne Liegendes kommt oefter,
// aber nicht immer - sonst waere Nochmal-Drehen nur Blaettern.
const WALZEN = 3;
const FUELLUNG = 8;
const POOL_MS = 30 * 60000;

// Wie empfehlungslauf.candidateMediaType: Anime, Serie oder Film an der Adresse.
function artAusAdresse(url) {
  try {
    const pfad = new URL(String(url || "")).pathname.toLowerCase();
    if (/\/anime(?:\/|$)/.test(pfad)) return "anime";
    if (/\/(?:movies?|filme?)(?:\/|-)/.test(pfad)) return "film";
    if (/\/(?:serie|series|show|tv)(?:\/|$)/.test(pfad)) return "serie";
    return "";
  } catch {
    return "";
  }
}

const schluesselVon = (titel) => String(titel || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");

/**
 * wege:
 *   persoenlich(art)  -> Promise<[{ title, url, providerId, providerName, image, grundText }]>
 *   aehnlich(titel)   -> Promise<[{ title, url, providerId, providerName, image }]>
 *   zuletzt()         -> [titel] zuletzt geschaut, neueste zuerst
 *   bekannt(titel)    -> bool (schon in der eigenen Ablage)
 *   art(url)          -> "anime" | "serie" | "film" | ""
 *   zufall()          -> [0, 1)
 */
function erstellen({ persoenlich = async () => [], aehnlich = async () => [], zuletzt = () => [], bekannt = () => false,
  art: artVon = artAusAdresse, zufall = Math.random, jetzt = () => Date.now() } = {}) {
  let sitzung = null;

  function eintragVon(roh, grund) {
    const titel = String(roh?.title || roh?.titel || "").trim();
    if (!titel || !roh?.url || !roh?.providerId) return null;
    return { titel, url: String(roh.url), providerId: String(roh.providerId), anbieter: String(roh.providerName || roh.anbieter || ""),
      bild: String(roh.image || roh.bild || ""), grund: String(roh.grundText || grund || ""), schluessel: schluesselVon(titel) };
  }

  async function poolBauen({ art, aehnlichWie }) {
    const passt = (eintrag) => eintrag && (!art || artVon(eintrag.url) === art);
    if (aehnlichWie) {
      const liste = await aehnlich(aehnlichWie).catch(() => []);
      return (liste || []).map((roh) => eintragVon(roh, `Ähnlich wie ${aehnlichWie}`))
        .filter((e) => passt(e) && e.schluessel !== schluesselVon(aehnlichWie) && !bekannt(e.titel));
    }
    const eigene = ((await persoenlich(art).catch(() => [])) || []).map((roh) => eintragVon(roh, "Passend zu deinem Geschmack")).filter(passt);
    const saat = [...new Set((zuletzt() || []).map((t) => String(t || "").trim()).filter(Boolean))].slice(0, 2);
    const verwandt = [];
    for (const titel of saat) {
      const liste = await aehnlich(titel).catch(() => []);
      verwandt.push(...(liste || []).slice(0, 8).map((roh) => eintragVon(roh, `Ähnlich wie ${titel}`))
        .filter((e) => passt(e) && !bekannt(e.titel) && !saat.some((s) => schluesselVon(s) === e.schluessel)));
    }
    // Reissverschluss: zwei eigene, ein verwandter.
    const pool = [];
    let a = 0;
    let b = 0;
    while (a < eigene.length || b < verwandt.length) {
      if (a < eigene.length) pool.push(eigene[a++]);
      if (a < eigene.length) pool.push(eigene[a++]);
      if (b < verwandt.length) pool.push(verwandt[b++]);
    }
    const gesehen = new Set();
    return pool.filter((e) => !gesehen.has(e.schluessel) && gesehen.add(e.schluessel));
  }

  // Gewichtet ziehen: Platz i im Topf zaehlt 1/(i+3).
  function ziehen(kandidaten, anzahl) {
    const offen = [...kandidaten];
    const gezogen = [];
    while (gezogen.length < anzahl && offen.length) {
      const fenster = offen.slice(0, 15);
      const gewichte = fenster.map((_e, i) => 1 / (i + 3));
      let rest = zufall() * gewichte.reduce((s, g) => s + g, 0);
      let wahl = 0;
      for (; wahl < fenster.length - 1; wahl += 1) { rest -= gewichte[wahl]; if (rest <= 0) break; }
      gezogen.push(offen.splice(wahl, 1)[0]);
    }
    return gezogen;
  }

  /**
   * Drehen. -> { walzen: [3 Vorschlaege], fuellung: [[...], [...], [...]], art, aehnlichWie, runde, leer }
   * neu: Topf neu bauen (andere Art, "Neu berechnen").
   */
  async function drehen({ art = "", aehnlichWie = "", neu = false } = {}) {
    const wunschArt = ["anime", "serie", "film"].includes(art) ? art : "";
    const wunschTitel = String(aehnlichWie || "").trim().slice(0, 80);
    const schluessel = `${wunschArt}|${schluesselVon(wunschTitel)}`;
    if (neu || !sitzung || sitzung.schluessel !== schluessel || jetzt() - sitzung.zeit > POOL_MS) {
      sitzung = { schluessel, zeit: jetzt(), pool: await poolBauen({ art: wunschArt, aehnlichWie: wunschTitel }), gezeigt: new Set(), runde: 0 };
    }
    let offen = sitzung.pool.filter((e) => !sitzung.gezeigt.has(e.schluessel));
    // Alles schon einmal gezeigt: von vorn, nur nicht die letzten drei.
    if (offen.length < WALZEN && sitzung.pool.length >= WALZEN) {
      sitzung.gezeigt = new Set(sitzung.letzte || []);
      offen = sitzung.pool.filter((e) => !sitzung.gezeigt.has(e.schluessel));
    }
    const walzen = ziehen(offen, WALZEN);
    for (const e of walzen) sitzung.gezeigt.add(e.schluessel);
    sitzung.letzte = walzen.map((e) => e.schluessel);
    sitzung.runde += 1;
    const mitBild = sitzung.pool.filter((e) => e.bild && !walzen.includes(e));
    const fuellung = walzen.map(() => Array.from({ length: Math.min(FUELLUNG, mitBild.length) }, () => mitBild[Math.floor(zufall() * mitBild.length)]));
    const sauber = ({ schluessel: _s, ...rest }) => rest;
    return { walzen: walzen.map(sauber), fuellung: fuellung.map((reihe) => reihe.map(sauber)), art: wunschArt, aehnlichWie: wunschTitel,
      runde: sitzung.runde, leer: walzen.length === 0, poolGroesse: sitzung.pool.length };
  }

  return { drehen, vergessen() { sitzung = null; }, get letzte() { return sitzung ? { ...sitzung, gezeigt: undefined } : null; } };
}

module.exports = { erstellen, schluesselVon, artAusAdresse, WALZEN };
