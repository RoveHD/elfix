"use strict";

/*
 * Die Folgenliste, wie der Player sie braucht.
 *
 * Gelesen wird sie aus der Anbieterseite (seitendaten.uebersichtSkript), und
 * was dabei herauskommt, ist die Sicht des Anbieters: eine Reihe Eintraege mit
 * Staffel, Nummer, Adresse und dem Vermerk, ob dahinter ueberhaupt eine eigene
 * Folge liegt. Was der Player daraus macht - welche gerade laeuft, welche als
 * naechste kommt, wie sie beschriftet wird -, steht hier.
 *
 * <h2>Warum das ein eigenes Modul ist</h2>
 *
 * Weil es die Stelle ist, an der man sich vertut. "Nummer plus eins" sieht
 * richtig aus und ist es nicht: es gibt Staffeln mit Luecken, es gibt Nummern,
 * hinter denen nur der Hinweis auf eine Doppelfolge steht, und es gibt das Ende
 * einer Staffel, nach dem die naechste anfaengt. Jeder dieser Faelle ist eine
 * eigene Zeile in tests/direktfolgentest.js - und keiner davon laesst sich am
 * laufenden Player nachstellen, ohne eine Serie zu Ende zu schauen.
 */

/** Eine Folge, auf die man wirklich springen kann. */
function spielbar(eintrag) {
  return Boolean(eintrag && eintrag.url && !eintrag.gesperrt);
}

/** Die Reihenfolge, in der geschaut wird: nach Staffel, dann nach Nummer. */
function geordnet(folgen) {
  return (Array.isArray(folgen) ? folgen : [])
    .filter((eintrag) => eintrag && Number.isFinite(Number(eintrag.folge)))
    .slice()
    .sort((links, rechts) => (Number(links.staffel) - Number(rechts.staffel))
      || (Number(links.folge) - Number(rechts.folge)));
}

/** Ist dieser Eintrag die Folge, die gerade laeuft? */
function istLaufende(eintrag, jetzt) {
  if (!eintrag || !jetzt) return false;
  return Number(eintrag.staffel) === Number(jetzt.season)
    && Number(eintrag.folge) === Number(jetzt.episode);
}

/**
 * Absolute Folgennummern fuer die Playerliste.
 *
 * Explizite Nummern des Anbieters haben Vorrang. Ein Offset wird nur aus
 * echten, lueckenlosen Providerlisten jeder vorherigen Staffel gebildet.
 * `lesenStaffel` ist absichtlich injizierbar: der Aufrufer verwendet seine
 * stille Folgen-Werkbank und die Tests koennen Netz und Cache ersetzen.
 */
async function gesamtFolgenErmitteln(stand, jetzt, lesenStaffel, gueltig = () => true) {
  if (!stand || !jetzt || typeof lesenStaffel !== "function" || !gueltig()) return stand;
  const staffel = Number(jetzt.season);
  if (!Number.isSafeInteger(staffel) || staffel <= 1) return stand;

  const folgen = geordnet(stand.folgen);
  const explizit = (eintrag) => Number.isSafeInteger(Number(eintrag.gesamtFolge))
    && Number(eintrag.gesamtFolge) > 0 ? Number(eintrag.gesamtFolge) : null;
  // Schon absolute Provider-URLs/Titelnummern nicht ein zweites Mal offsetten.
  const aktuelleStaffel = folgen.filter((eintrag) => Number(eintrag.staffel) === staffel);
  if (aktuelleStaffel.length && aktuelleStaffel.every((eintrag) => explizit(eintrag) !== null)) {
    return { ...stand, folgen: folgen.map((eintrag) => ({ ...eintrag, gesamtFolge: explizit(eintrag) })) };
  }
  const nummern = aktuelleStaffel.map((eintrag) => Number(eintrag.folge))
    .filter((nummer) => Number.isSafeInteger(nummer) && nummer > 0);
  if (nummern.length && Math.min(...nummern) !== 1) {
    return { ...stand, folgen: folgen.map((eintrag) => ({ ...eintrag, gesamtFolge: explizit(eintrag) })) };
  }

  const staffeln = (Array.isArray(stand.staffeln) ? stand.staffeln : [])
    .filter((eintrag) => Number.isSafeInteger(Number(eintrag?.staffel))
      && Number(eintrag.staffel) > 0 && Number(eintrag.staffel) < staffel)
    .sort((a, b) => Number(a.staffel) - Number(b.staffel));
  if (staffeln.length !== staffel - 1
    || staffeln.some((eintrag, index) => Number(eintrag.staffel) !== index + 1)) {
    return { ...stand, folgen: folgen.map((eintrag) => ({ ...eintrag, gesamtFolge: explizit(eintrag) })) };
  }

  let offset = 0;
  for (const eintrag of staffeln) {
    if (!gueltig()) return stand;
    const vorher = await lesenStaffel(eintrag);
    if (!gueltig()) return stand;
    const liste = geordnet(vorher?.folgen);
    if (!Array.isArray(vorher?.folgen) || liste.length !== vorher.folgen.length
      || Number(vorher?.offeneStaffel) !== Number(eintrag.staffel) || !liste.length
      || liste.some((folge, index) => Number(folge.staffel) !== Number(eintrag.staffel)
        || Number(folge.folge) !== index + 1 || !folge.url)
      || new Set(liste.map((folge) => Number(folge.folge))).size !== liste.length) {
      return { ...stand, folgen: folgen.map((folge) => ({ ...folge, gesamtFolge: explizit(folge) })) };
    }
    // Auch gesperrte Zeilen belegen einen Episodenslot, etwa eine
    // Doppelfolge, deren Link der Anbieter nicht freigibt.
    offset += liste.length;
  }

  return {
    ...stand,
    folgen: folgen.map((eintrag) => {
      const eigene = explizit(eintrag);
      if (eigene !== null) return { ...eintrag, gesamtFolge: eigene };
      if (Number(eintrag.staffel) !== staffel || !Number.isSafeInteger(Number(eintrag.folge))) {
        return { ...eintrag, gesamtFolge: null };
      }
      return { ...eintrag, gesamtFolge: offset + Number(eintrag.folge) };
    })
  };
}

/**
 * Die Folge nach dieser.
 *
 * Genommen wird der naechste *spielbare* Eintrag der geordneten Liste - damit
 * stimmt es auch dann, wenn eine Nummer fehlt oder gesperrt ist, und es geht
 * ueber das Staffelende hinweg weiter, weil die Liste beide Staffeln kennt.
 *
 * Steht die laufende Folge gar nicht in der Liste (das kommt vor: eine Folge,
 * die der Anbieter aus der Uebersicht genommen hat), gibt es keine naechste.
 * Raten waere hier besonders teuer - der Uebergang laeuft von selbst, und wer
 * dabei in einer fremden Serie landet, merkt es erst nach dem Vorspann.
 */
function naechste(stand, jetzt, optionen = {}) {
  if (!stand || !jetzt) return null;
  const liste = geordnet(stand.folgen).filter(spielbar);
  const stelle = liste.findIndex((eintrag) => istLaufende(eintrag, jetzt));
  if (stelle < 0 || stelle + 1 >= liste.length) return null;
  const auslassen = typeof optionen.auslassen === "function" ? optionen.auslassen : null;
  if (!auslassen) return liste[stelle + 1];
  return liste.slice(stelle + 1).find((eintrag) => !auslassen(eintrag)) || null;
}

/**
 * Eine reine Filler-Folge laut AnimeFillerList.
 *
 * Nur "filler" zaehlt. "Mixed Canon/Filler" traegt Handlung aus der Vorlage,
 * und wer die auslaesst, verpasst etwas - genau so hat die Runde am 2.12.2026
 * Bleach geschaut: die Bount-Folgen weg, die gemischten behalten. Ohne
 * Einordnung (Liste nicht erreichbar, Staffel nicht zugeordnet) ist eine Folge
 * nie Filler; ueberspringen heisst hier: nur, was sicher ist.
 */
function istFiller(eintrag) {
  return eintrag?.filler?.type === "filler";
}

/**
 * Wie viele Filler zwischen der laufenden und der naechsten Folge derselben
 * Liste liegen. Fuer den Hinweis auf der Karte "Nächste Folge".
 */
function fillerDazwischen(stand, jetzt, ziel) {
  if (!stand || !jetzt) return 0;
  const liste = geordnet(stand.folgen).filter(spielbar);
  const von = liste.findIndex((eintrag) => istLaufende(eintrag, jetzt));
  if (von < 0) return 0;
  const bis = ziel ? liste.indexOf(ziel) : liste.length;
  return liste.slice(von + 1, bis < 0 ? liste.length : bis).filter(istFiller).length;
}

/**
 * Wie eine Folge beschriftet wird.
 *
 * Nummer zuerst, Titel dahinter: die Nummer steht immer, der Titel nur, wenn
 * der Anbieter einen fuehrt. Geraten wird keiner - "Folge 12" ist eine
 * Auskunft, ein erfundener Titel waere eine Behauptung.
 */
function beschriftung(eintrag) {
  if (!eintrag) return "";
  const nummer = Number(eintrag.staffel) > 0
    ? `S${Number(eintrag.staffel)} F${Number(eintrag.folge)}`
    : `Folge ${Number(eintrag.folge)}`;
  const titel = String(eintrag.titel || "").trim();
  return titel ? `${nummer} · ${titel}` : nummer;
}

/**
 * Die Liste, wie sie zum Player geht.
 *
 * Beschnitten auf das, was dort gebraucht wird, und um eine Angabe erweitert:
 * welcher Eintrag gerade laeuft. Die Rechnung dafuer gibt es genau einmal, und
 * sie steht hier - der Player soll aus einer Adresse keine Nummer rechnen
 * muessen.
 */
function fuerPlayer(stand, jetzt) {
  if (!stand) return null;
  return {
    titel: String(stand.titel || ""),
    /*
     * Die Staffeln der Serie - nicht nur die eine, deren Seite gelesen wurde.
     *
     * Die Uebersicht nennt sie ohnehin (`seitendaten.uebersichtSkript` sammelt
     * sie aus den "/staffel-N"-Links dieser Serie). Sie hier wegzulassen war
     * der Grund, warum die Reiterzeile im Player leer blieb: sie wurde aus den
     * *Folgen* gebildet, und die stammen alle von einer Seite - also gab es nie
     * mehr als eine Staffel und die Zeile blendete sich aus.
     *
     * Die Adresse geht mit, weil die Folgen einer anderen Staffel erst gelesen
     * werden muessen; sie stehen auf ihrer eigenen Seite.
     */
    staffeln: (Array.isArray(stand.staffeln) ? stand.staffeln : [])
      .reduce((liste, eintrag) => {
        const roh = eintrag?.staffel;
        const staffel = Number(roh);
        const url = String(eintrag?.url || "");
        // Null, leer oder keine Zahl ist keine verkappte Filmsammlung. Nur
        // eine ausdrücklich gelieferte, endliche Null steht fuer "Filme".
        if (roh === null || roh === undefined || roh === ""
          || !Number.isFinite(staffel) || staffel < 0 || !url) return liste;
        liste.push({ staffel, url });
        return liste;
      }, [])
      // Staffel 0 ist bei AniWorld die Filmsammlung einer Serie. Sie wird im
      // Player als "Filme" bezeichnet und braucht dieselbe Adresse wie jede
      // andere Staffel.
      .sort((links, rechts) => links.staffel - rechts.staffel),
    folgen: geordnet(stand.folgen).map((eintrag) => ({
      staffel: Number(eintrag.staffel) || 0,
      folge: Number(eintrag.folge) || 0,
      gesamtFolge: Number.isSafeInteger(Number(eintrag.gesamtFolge))
        && Number(eintrag.gesamtFolge) > 0 ? Number(eintrag.gesamtFolge) : null,
      url: String(eintrag.url || ""),
      titel: String(eintrag.titel || ""),
      // Die Einordnung kommt spaeter von AnimeFillerList. Sie ist reine
      // Zusatzinformation und darf weder die Adresse noch den Spoiler-Schutz
      // der Folge veraendern.
      filler: eintrag.filler && typeof eintrag.filler === "object" ? { ...eintrag.filler } : undefined,
      gesperrt: !spielbar(eintrag),
      laeuft: istLaufende(eintrag, jetzt)
    }))
  };
}

module.exports = { naechste, istFiller, fillerDazwischen, beschriftung, fuerPlayer, geordnet, spielbar, istLaufende, gesamtFolgenErmitteln };
