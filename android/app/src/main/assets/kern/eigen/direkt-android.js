"use strict";

// Android wiring; parsing, ranking and redirect rules stay in the desktop modules.
const lauf = require("./direktlauf");
const links = require("./direktlinks");
const folgen = require("./direktfolgen");
const fortschritt = require("./fortschritt");
const beobachtung = require("./direktbeobachtung");
let offen = null;

// Older Android TV WebViews have AbortController but not these static helpers.
if (!AbortSignal.timeout) AbortSignal.timeout = function (ms) {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
};
if (!AbortSignal.any) AbortSignal.any = function (signals) {
  const controller = new AbortController();
  const abort = () => {
    controller.abort();
    signals.forEach(signal => signal.removeEventListener("abort", abort));
  };
  signals.forEach(signal => signal.addEventListener("abort", abort, { once: true }));
  if (signals.some(signal => signal.aborted)) abort();
  return controller.signal;
};

function abbrechen() {
  if (offen) offen.abort();
  offen = null;
}
async function aufloesen(adresse, referer, kennung) {
  abbrechen();
  const controller = new AbortController();
  offen = controller;
  try {
    return await lauf.erstellen({
      kennung,
      holen: (url, options) => fetch(url, { ...options, maxBytes: lauf.HOECHSTGROESSE })
    }).aufloesen(adresse, referer, { signal: controller.signal });
  } finally {
    if (offen === controller) offen = null;
  }
}

function ordnen(liste, sprache) { return links.linksOrdnen(liste, sprache || "de"); }
function naechste(stand, adresse) {
  return folgen.naechste(stand, fortschritt.episodeIdentity(adresse));
}
function naechsteStaffel(stand, adresse) {
  const jetzt = fortschritt.episodeIdentity(adresse);
  if (!jetzt || !stand || !(stand.folgen || []).some(f => folgen.istLaufende(f, jetzt))) return null;
  if (naechste(stand, adresse)) return null;
  return (stand.staffeln || []).filter(s => Number(s.staffel) > jetzt.season && s.url)
    .sort((a, b) => a.staffel - b.staffel)[0] || null;
}
// A missing season must be read before a known later candidate is used.
// This also walks across seasons containing only confirmed pure filler.
function naechstePlan(stand, adresse, auslassen, gelesen) {
  const jetzt = fortschritt.episodeIdentity(adresse);
  if (!jetzt || !stand || !(stand.folgen || []).some(f => folgen.istLaufende(f, jetzt))) {
    return { ziel: null, fehler: "source-unavailable" };
  }
  const ziel = folgen.naechste(stand, jetzt, auslassen ? { auslassen: folgen.istFiller } : {});
  const gelesenSet = new Set((gelesen || []).map(Number));
  gelesenSet.add(Number(jetzt.season));
  const fehlt = (stand.staffeln || []).filter(s => Number(s.staffel) > Number(jetzt.season)
    && (!ziel || Number(s.staffel) <= Number(ziel.staffel)) && s.url
    && !gelesenSet.has(Number(s.staffel))).sort((a, b) => Number(a.staffel) - Number(b.staffel))[0];
  if (fehlt) return { lesen: fehlt };
  if (ziel && !fortschritt.darfNaechsteFolgeSein(ziel.url, adresse)) {
    return { ziel: null, fehler: "source-unavailable" };
  }
  return { ziel, beschriftung: folgen.beschriftung(ziel),
    uebersprungen: auslassen ? folgen.fillerDazwischen(stand, jetzt, ziel) : 0 };
}
async function pruefen(adresse, seite, kennung) {
  abbrechen();
  const controller = new AbortController();
  offen = controller;
  const kopfzeilen = lauf.kopfzeilenFuer(seite, kennung);
  try {
    const ok = await beobachtung.playlistPruefen(
      (url, options) => fetch(url, { ...options, maxBytes: lauf.HOECHSTGROESSE }),
      adresse, kopfzeilen, AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]));
    return ok >= 120 ? { ok: true, quelle: { adresse, typ: "hls" }, kopfzeilen } : { ok: false };
  } finally { if (offen === controller) offen = null; }
}
// Wohin springen - und wie lange danach warten, bevor losgelassen wird.
//
// Der Vorlauf ist der ganze Punkt: zwischen dem Sprung und dem ersten
// bewegten Bild liegen Puffern und Anlaufen, und wer sofort losfaehrt, ist um
// diese Spanne zu spaet. Der Host bekommt keinen (er laeuft schon und ist die
// Vorlage), das Gleichziehen auch nicht (dort wird angehalten, nicht gestartet).
function befehlJetzt(urteil) {
  const e = urteil.ereignis;
  if (!e) return { ...urteil, wartenMs: 0 };
  const sync = require("./watchparty-sync");
  const vorlauf = !urteil.nichtSpringen && !urteil.warten && e.playing ? sync.START_VORLAUF_MS : 0;
  const plan = sync.startPlan(e, Date.now() + (e.versatz || 0), vorlauf);
  return { ...urteil, position: plan.stelle, wartenMs: plan.wartenMs };
}
module.exports = { aufloesen, abbrechen, ordnen, naechste, naechsteStaffel, naechstePlan, pruefen, befehlJetzt };
