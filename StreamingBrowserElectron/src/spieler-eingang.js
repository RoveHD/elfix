"use strict";

const spielerNetz = require("./spieler-netz");
const medienzugang = require("./medienzugang");

// Ein Eingang gehört genau einem Desktop-Auftrag. Der Renderer liefert
// ausschließlich die Maße der bewusst ausgewählten Qualitätsstufe.
function qualitaet(variante) {
  const { breite, hoehe } = variante || {};
  return Number.isInteger(breite) && breite > 0 && breite <= 16384
    && Number.isInteger(hoehe) && hoehe > 0 && hoehe <= 16384 ? { breite, hoehe } : undefined;
}

function vorbereiten(lauf, sitzung, kopfzeilen, variante) {
  const { adresse, typ, dauer, breite, hoehe } = lauf.quelle;
  const abruf = spielerNetz.quellenAbruf(sitzung, kopfzeilen || {});
  const offen = new Set();
  const stopp = new AbortController();
  const beenden = () => {
    stopp.abort();
    for (const zugang of offen) zugang.beenden();
    offen.clear();
  };
  const holen = (url, optionen = {}) => abruf(url, { ...optionen,
    signal: optionen.signal ? AbortSignal.any([optionen.signal, stopp.signal]) : stopp.signal });
  async function zugang(url, art = "hls") {
    stopp.signal.throwIfAborted();
    const lokal = await medienzugang.oeffnen({ adresse: url, kopfzeilen, abruf: holen, typ: art });
    if (stopp.signal.aborted) {
      lokal.beenden();
      stopp.signal.throwIfAborted();
    }
    offen.add(lokal);
    return lokal;
  }
  async function oeffnen() {
    const daten = { hoster: lauf.hoster, referer: kopfzeilen?.referer || "", beenden };
    if (typ === "hls") {
      return { playerHls: { ...daten, adresse, abruf: holen, zugang, variante } };
    }
    const lokal = await zugang(adresse, typ);
    return { playerDatei: { ...daten, adresse: lokal.adresse, proxied: true, typ, dauer, breite, hoehe } };
  }
  return { oeffnen, beenden };
}

module.exports = { vorbereiten, qualitaet };
