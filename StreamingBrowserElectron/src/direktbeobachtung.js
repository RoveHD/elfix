"use strict";

const manifest = require("./manifest");
const spur = require("./streamspur");
const cfSession = require("./cf-session");

// Der Hoster kann die Quelle erst per JavaScript erzeugen. Beobachtet wird
// begrenzt und stumm; eine kurze Werbung gilt auch dann nicht als Folge,
// wenn sie vor dem eigentlichen Stream geladen wird.
async function beobachten(umgebung, adresse, referer, signal) {
  const externesSignal = signal;
  const frist = umgebung.frist || 20000;
  let fristSignal = AbortSignal.timeout(frist);
  let arbeitsSignal = externesSignal ? AbortSignal.any([externesSignal, fristSignal]) : fristSignal;
  let ansicht = null;
  let beobachtungen = [];
  const geprueft = new Map();
  const protokolle = new Map();
  let bestaetigungen = 0;
  let medienStart = false;
  let playerGeladen = false;
  let ende = Date.now() + frist;
  const fehlschlag = { ok: false, grund: "Keine spielbare Quelle beobachtet" };
  try {
    if (arbeitsSignal.aborted) return fehlschlag;
    ansicht = await umgebung.oeffnen(adresse, referer, (eintrag) => {
      if (beobachtungen.length < 400) beobachtungen = spur.aufnehmen(beobachtungen, eintrag);
    }, () => {
      // Die bestätigte Doodstream-Hauptseite ist erst nach der Weiterleitung da.
      // Einmal eigenes Zeitfenster für den Player, keine Verlängerung durch Werbung.
      if (playerGeladen || arbeitsSignal.aborted || medienStart) return;
      playerGeladen = true;
      fristSignal = AbortSignal.timeout(frist);
      arbeitsSignal = externesSignal ? AbortSignal.any([externesSignal, fristSignal]) : fristSignal;
      ende = Date.now() + frist;
    });
    const schliessen = () => ansicht?.schliessen();
    // Nur ein echter Abbruch schliesst die Ansicht. Die kurze Beobachtungsfrist
    // darf waehrend einer sichtbaren Menschpruefung ablaufen: dafuer bekommt
    // der Zuschauer bewusst mehr Zeit, danach beginnt die Beobachtung neu.
    externesSignal?.addEventListener("abort", schliessen, { once: true });
    try {
      beobachten: while (!arbeitsSignal.aborted && Date.now() < ende) {
        const lage = await ansicht.lesen().catch(() => ({}));
        if (externesSignal?.aborted) break;
        if (lage.blockiert) return { ok: false, grund: "Hosterseite wurde vom Client blockiert" };
        if (lage.ladefehler) return { ok: false, grund: lage.ladefehler };
        if (lage.menschentor) {
          if (bestaetigungen >= 1) return { ...fehlschlag, grund: "Bestätigung weiterhin erforderlich" };
          if (typeof ansicht.bestaetigen !== "function") {
            return { ...fehlschlag, grund: "Bestätigung erforderlich" };
          }
          bestaetigungen += 1;
          const bestaetigt = await ansicht.bestaetigen(externesSignal).catch(() => false);
          if (!bestaetigt) {
            return { ...fehlschlag, grund: "Bestätigung nicht abgeschlossen" };
          }
          // Nach der Bestätigung beginnt die eigentliche Beobachtungsfrist.
          // Das alte Fristsignal kann inzwischen abgelaufen sein und darf den
          // frisch freigegebenen Player nicht sofort wieder beenden.
          fristSignal = AbortSignal.timeout(frist);
          arbeitsSignal = externesSignal ? AbortSignal.any([externesSignal, fristSignal]) : fristSignal;
          ende = Date.now() + frist;
          geprueft.clear();
          continue;
        }
        // Der Hoster liefert den Player teils erst kurz vor Fristende.
        // Nur beim ersten konkreten Medienstart noch die gleiche Prüfzeit
        // wie für eine Playlist gewähren. Kein neuer Abruf, kein Dauerreset.
        if (lage.medienStart && !medienStart && !arbeitsSignal.aborted) {
          medienStart = true;
          const rest = Math.min(frist, 5000);
          if (ende - Date.now() < rest) {
            fristSignal = AbortSignal.timeout(rest);
            arbeitsSignal = externesSignal ? AbortSignal.any([externesSignal, fristSignal]) : fristSignal;
            ende = Date.now() + rest;
          }
        }
        const seite = lage.seite || adresse;
        const origin = new URL(seite).origin;
        const kopfzeilen = { referer: `${origin}/`, origin, "user-agent": umgebung.kennung };
        const kandidaten = beobachtungen.filter((eintrag) =>
          !eintrag.vonWerbung && eintrag.art === "playlist");
        for (const kandidat of kandidaten.slice(0, 12)) {
          if (arbeitsSignal.aborted) break;
          if (!geprueft.has(kandidat.adresse)) {
            try {
              geprueft.set(kandidat.adresse,
                await playlistPruefen(umgebung.holen, kandidat.adresse, kopfzeilen, arbeitsSignal,
                  typ => protokolle.set(kandidat.adresse, typ)));
            } catch (fehler) {
              if (!fehler?.challenge) { geprueft.set(kandidat.adresse, 0); continue; }
              if (bestaetigungen >= 1) return { ...fehlschlag, grund: "Bestätigung weiterhin erforderlich" };
              if (typeof ansicht.bestaetigen !== "function") return { ...fehlschlag, grund: "Bestätigung erforderlich" };
              bestaetigungen += 1;
              const bestaetigt = await ansicht.bestaetigen(externesSignal, fehler.seite).catch(() => false);
              if (!bestaetigt || externesSignal?.aborted) return { ...fehlschlag, grund: "Bestätigung nicht abgeschlossen" };
              geprueft.clear();
              fristSignal = AbortSignal.timeout(frist);
              arbeitsSignal = externesSignal ? AbortSignal.any([externesSignal, fristSignal]) : fristSignal;
              ende = Date.now() + frist;
              continue beobachten;
            }
          }
        }
        const laufzeiten = Object.fromEntries(geprueft);
        const laenge = Number(lage.dauer) || 0;
        // Signierte CDN-Adressen ohne Dateiendung nur nach bestätigtem Medienabruf
        // und einem decodierten Bild des langen Hauptvideos übernehmen.
        if (lage.medienDatei && Number.isFinite(laenge) && laenge >= spur.MINDESTLAUFZEIT_S
          && /^https:\/\//i.test(lage.currentSrc) && spur.art(lage.currentSrc) === "nichts" && !arbeitsSignal.aborted) {
          return { ok: true, quelle: { adresse: lage.currentSrc, typ: "datei", dauer: laenge,
            breite: Number(lage.breite) || 0, hoehe: Number(lage.hoehe) || 0 },
            kopfzeilen, stationen: [adresse], seite };
        }
        const datei = /^https?:/i.test(lage.currentSrc || "") && spur.art(lage.currentSrc) === "datei"
          && laenge >= spur.MINDESTLAUFZEIT_S;
        const brauchbar = beobachtungen.filter((eintrag) => laufzeiten[eintrag.adresse] >= spur.MINDESTLAUFZEIT_S);
        const wahl = spur.waehlen(brauchbar, {
          currentSrc: datei ? lage.currentSrc : "", rahmen: seite, laufzeiten
        });
        if (wahl.quelle && !arbeitsSignal.aborted) return {
          ok: true,
          quelle: { adresse: wahl.quelle, typ: protokolle.get(wahl.quelle) || "datei",
            ...(datei && wahl.quelle === lage.currentSrc ? { dauer: laenge, breite: Number(lage.breite) || 0,
              hoehe: Number(lage.hoehe) || 0 } : { hoehe: 0 }) },
          kopfzeilen,
          stationen: [adresse],
          seite
        };
        await new Promise((fertig) => {
          const aufAbbruch = () => { clearTimeout(uhr); fertig(); };
          const uhr = setTimeout(() => { arbeitsSignal.removeEventListener("abort", aufAbbruch); fertig(); }, 400);
          if (arbeitsSignal.aborted) aufAbbruch();
          else arbeitsSignal.addEventListener("abort", aufAbbruch, { once: true });
        });
      }
    } finally {
      externesSignal?.removeEventListener("abort", schliessen);
    }
    if (fristSignal.aborted && !externesSignal?.aborted) {
      return { ok: false, grund: medienStart ? "Das Video hat nicht rechtzeitig geladen" : "Der Hoster antwortet nicht rechtzeitig" };
    }
    return fehlschlag;
  } finally {
    ansicht?.schliessen();
  }
}

async function playlistPruefen(holen, adresse, kopfzeilen, signal, protokoll) {
  const koepfe = { Referer: kopfzeilen.referer, Origin: kopfzeilen.origin, "User-Agent": kopfzeilen["user-agent"] };
  const lesen = async (url) => {
    const antwort = await holen(url, { headers: koepfe,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000) });
    const details = { url, finalUrl: antwort.url || url, status: antwort.status,
      headers: antwort.headers, requestHeaders: koepfe, expected: "hls" };
    const challengeMelden = () => {
      console.log(cfSession.diagnose("challenge detected", details));
      const fehler = new Error("Bestätigung erforderlich");
      fehler.challenge = true;
      fehler.seite = details.finalUrl;
      throw fehler;
    };
    if (cfSession.klassifizieren(details).challenge) {
      try { await antwort.body?.cancel?.(); } catch { /* Already closed. */ }
      challengeMelden();
    }
    if (Number(antwort.headers?.get("content-length")) > manifest.HOECHSTZEICHEN) return null;
    const text = await antwort.text();
    if (text.length > manifest.HOECHSTZEICHEN) return null;
    details.body = text;
    if (cfSession.klassifizieren(details).challenge) challengeMelden();
    if (!antwort.ok) return null;
    return manifest.lesen(text, antwort.url || url);
  };
  let gelesen = await lesen(adresse);
  if (gelesen?.art === "master") {
    const stufe = manifest.besteStufe(gelesen.stufen);
    gelesen = stufe ? await lesen(stufe.adresse) : null;
  }
  if (!gelesen || gelesen.live || !["media", "dash"].includes(gelesen.art)) return 0;
  protokoll?.(gelesen.art === "dash" ? "dash" : "hls");
  return gelesen.laufzeit;
}

module.exports = { beobachten, playlistPruefen };
