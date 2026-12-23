"use strict";

/*
 * "Noch 98 Folgen, durch am ~4. Maerz" (23.12.2026).
 *
 * Zwei Zahlen: wie viele Folgen noch kommen und wie schnell geschaut wird.
 * Die Folgen stehen auf den Staffelseiten des Anbieters, das Tempo in den
 * eigenen Wiedergabesitzungen. Reine Filler-Folgen zaehlen nicht mit, wenn sie
 * beim Schauen uebersprungen werden - in Bleach waeren das sonst Dutzende.
 *
 * Lieber keine Zeile als eine geratene: ohne vollstaendige Staffeln, ohne
 * laufendes Tempo oder nach zwei Wochen Pause gibt es keine Prognose.
 *
 * Dieses Modul rechnet und liest HTML. Abruf und Ablage bekommt es herein.
 */

const { extractUnplayableEpisodes } = require("./discover");

const TAG_MS = 24 * 60 * 60 * 1000;
const FENSTER_TAGE = 35;
const MIN_TAGE = 7;
const MIN_FOLGEN = 5;
const PAUSE_TAGE = 14;
const MAX_TAGE = 730;
const FRISCH_MS = 7 * TAG_MS;
// Ohne Filler-Angaben war die Liste vielleicht nur nicht erreichbar.
const FRISCH_OHNE_LISTE_MS = TAG_MS;
// Nach einem Fehlschlag Ruhe geben: gerechnet wird beim Schauen alle 15 Sekunden.
const FEHLER_PAUSE_MS = 60 * 60 * 1000;

function text(roh) {
  return String(roh || "").replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))))
    .replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").replace(/\s*\[(?:episode|folge)\s*\d+\]\s*$/i, "").trim();
}

/** Die Folgen einer Staffelseite; leer, wenn die Seite keine hergibt. */
function staffelLesen(html, staffel) {
  const gesperrt = new Set(extractUnplayableEpisodes(html).episodes);
  const folgen = new Map();
  for (const zeile of String(html || "").split(/<tr\b/i).slice(1)) {
    const nummer = Number((zeile.match(/episode-number[^>]*>\s*(\d+)/i) || [])[1])
      || Number((zeile.match(/(?:episode|folge)-(\d+)/i) || [])[1]);
    if (!Number.isSafeInteger(nummer) || nummer <= 0 || folgen.has(nummer)) continue;
    const titel = [...zeile.matchAll(/<(strong|span)\b[^>]*episode-?title[^>]*>([\s\S]*?)<\/\1>/gi)]
      .map((treffer) => text(treffer[2])).filter(Boolean);
    folgen.set(nummer, { staffel, folge: nummer, titel: titel[0] || "", titelAlternativen: titel.slice(1),
      gesperrt: gesperrt.has(nummer) });
  }
  return [...folgen.values()].sort((a, b) => a.folge - b.folge);
}

/**
 * Fertige Folgen je Tag. Dieselbe Folge zaehlt einmal, auch wenn sie in zwei
 * Haelften oder doppelt lief. Null, wenn sich daraus kein Tempo ablesen laesst.
 */
function tempo(sitzungen, favoritId, jetzt = Date.now()) {
  const eigene = (Array.isArray(sitzungen) ? sitzungen : [])
    .filter((s) => s && s.favoriteId === favoritId && s.abgeschlossen)
    .map((s) => ({ zeit: Date.parse(s.beendetAm || s.begonnenAm || ""), folge: `${s.season}:${s.episode}` }))
    .filter((s) => Number.isFinite(s.zeit) && s.zeit <= jetzt)
    .sort((a, b) => a.zeit - b.zeit);
  if (!eigene.length || jetzt - eigene[eigene.length - 1].zeit > PAUSE_TAGE * TAG_MS) return null;
  const ab = jetzt - FENSTER_TAGE * TAG_MS;
  const folgen = new Set(eigene.filter((s) => s.zeit >= ab).map((s) => s.folge));
  if (folgen.size < MIN_FOLGEN) return null;
  // Eine erst vor zehn Tagen begonnene Serie wird auf zehn Tage gerechnet.
  const tage = Math.min(FENSTER_TAGE, Math.max(MIN_TAGE, (jetzt - eigene[0].zeit) / TAG_MS));
  return { folgen: folgen.size, tage, jeTag: folgen.size / tage };
}

/** Folgen ab der Stelle, an der der Eintrag steht (sie selbst zaehlt mit, solange sie offen ist). */
function verbleibend(folgen, favorit, ohneFiller) {
  const s = Number(favorit?.season);
  const e = Number(favorit?.episode);
  return (Array.isArray(folgen) ? folgen : []).filter((f) => !f.gesperrt && !(ohneFiller && f.filler)
    && (f.staffel > s || (f.staffel === s && (f.folge > e || (f.folge === e && !favorit.episodeCompleted))))).length;
}

/** Die fertige Auskunft fuer die Karte oder null. */
function berechnen({ favorit, folgen, sitzungen, ohneFiller = false, jetzt = Date.now() }) {
  const lauf = tempo(sitzungen, favorit?.id, jetzt);
  if (!lauf) return null;
  const rest = verbleibend(folgen, favorit, ohneFiller);
  if (!rest) return null;
  const tage = Math.ceil(rest / lauf.jeTag);
  if (tage > MAX_TAGE) return null;
  return { rest, jeWoche: Math.round(lauf.jeTag * 70) / 10, durchAm: new Date(jetzt + tage * TAG_MS).toISOString(),
    ohneFiller: Boolean(ohneFiller && folgen.some((f) => f.filler)) };
}

/**
 * Staffellisten holen und behalten.
 *
 * @param holen       (url) => Promise<{html}|null>
 * @param staffelUrl  (favorit, staffel) => Adresse der Staffelseite
 * @param anreichern  (stand, {url}) => Promise<stand> mit `filler` an den Folgen
 */
function erstellen({ holen, staffelUrl, anreichern = async (stand) => stand, laden = () => null, speichern = () => {},
  jetzt = Date.now, pause = () => new Promise((fertig) => setTimeout(fertig, 400)) }) {
  let cache = null;
  const gescheitert = new Map();
  const lager = () => {
    if (cache) return cache;
    try {
      const roh = laden();
      cache = roh?.version === 1 && roh.serien && typeof roh.serien === "object" ? roh.serien : {};
    } catch { cache = {}; }
    return cache;
  };
  const passt = (stand, favorit) => Boolean(stand && stand.ab <= Number(favorit.season)
    && stand.staffeln === Number(favorit.finalSeason) && stand.letzte === Number(favorit.finalEpisode || 0));

  /** Was im Lager liegt - auch leicht veraltet, aber nie fuer einen anderen Umfang. */
  function folgen(schluessel, favorit) {
    const stand = lager()[schluessel];
    return passt(stand, favorit) ? stand.folgen : null;
  }

  /** Holt die Staffeln ab der laufenden. Fehlt eine, bleibt alles, wie es war. */
  async function nachladen(schluessel, favorit) {
    const alt = lager()[schluessel];
    if (passt(alt, favorit) && jetzt() - alt.am < (alt.liste ? FRISCH_MS : FRISCH_OHNE_LISTE_MS)) return false;
    if (jetzt() - (gescheitert.get(schluessel) ?? -Infinity) < FEHLER_PAUSE_MS) return false;
    const ab = Number(favorit.season);
    const staffeln = Number(favorit.finalSeason);
    if (!Number.isSafeInteger(ab) || !Number.isSafeInteger(staffeln) || ab < 1 || staffeln < ab || staffeln > 60) return false;
    const alle = [];
    let mitListe = false;
    for (let n = ab; n <= staffeln; n++) {
      if (n > ab) await pause();
      const url = staffelUrl(favorit, n);
      const antwort = url ? await Promise.resolve(holen(url)).catch(() => null) : null;
      const liste = staffelLesen(antwort?.html, n);
      if (!liste.length) {
        gescheitert.set(schluessel, jetzt());
        return false;
      }
      // Je Staffel zuordnen: die Folgennummern beginnen ueberall neu.
      const stand = await Promise.resolve(anreichern({ titel: favorit.title, folgen: liste }, { url })).catch(() => null);
      for (const f of stand?.folgen || liste) {
        if (f.filler) mitListe = true;
        alle.push({ staffel: n, folge: f.folge, ...(f.gesperrt ? { gesperrt: true } : {}),
          ...(f.filler?.type === "filler" ? { filler: true } : {}) });
      }
    }
    lager()[schluessel] = { am: jetzt(), ab, staffeln, letzte: Number(favorit.finalEpisode || 0), liste: mitListe, folgen: alle };
    speichern({ version: 1, serien: lager() });
    return true;
  }

  return { folgen, nachladen };
}

module.exports = { staffelLesen, tempo, verbleibend, berechnen, erstellen, FENSTER_TAGE, MIN_FOLGEN, PAUSE_TAGE };
