"use strict";

// Das Opening zu einem Titel des Jahresrueckblicks.
//
// Der Jahresrueckblick war stumm. Musik dazu ist naheliegend - nur hat ELFIX
// keine: kein Ton im Paket, keine Tonspur ausser der des Anbieters. Mitliefern
// scheidet aus (fremdes Urheberrecht, und die APK ist vier Megabyte gross), und
// versteckt bei YouTube abspielen hiesse Werbung vor dem Opening und mal das
// richtige Lied, mal ein Cover.
//
// Bleibt animethemes.moe: ein offener Katalog der Vor- und Abspaenne von
// Anime, mit einer oeffentlichen Schnittstelle und direkten Adressen auf die
// Tonspur. Nur Anime - fuer Serien und Filme gibt es nichts Vergleichbares, und
// deshalb kann diese Datei auch nur fuer Anime etwas liefern.
//
// Dieses Modul baut die GraphQL-Anfrage und ordnet die Antwort einem Werk zu.
// Den Netzabruf uebernimmt main.js. Historische JSON:API-Proben und aktuelle
// GraphQL-Liveproben pruefen denselben Titelvergleich und die Opening-Auswahl.

const taste = require("./taste");

// Die aktuelle Schnittstelle ist GraphQL; die alte JSON:API antwortet
// inzwischen hier mit 403/503. Schema und Anfrage wurden am 07.12.2026 gegen
// den oeffentlichen Dienst geprueft.
const WIRT = "https://rs.animethemes.moe";
const OPENING_SUCHE = `query ElfixOpening($search: String!) {
  search(search: $search, first: 20, page: 1) {
    anime {
      data {
        title { romaji english }
        format
        year
        synonyms { text }
        themes {
          type
          sequence
          slug
          song { title { romaji } }
          entries {
            spoiler
            videos { nodes { link audio { link } } }
          }
        }
      }
    }
  }
}`;

/**
 * Die Anfrage zu einem Titel.
 *
 * <p>Gesucht wird ueber die Suche und nicht ueber einen Namensfilter: die
 * Titel in ELFIX kommen von den Anbietern und sind mal "Attack on Titan", mal
 * "Shingeki no Kyojin", mal mit angehaengter Staffel. Ein exakter Filter
 * traefe davon genau eine Schreibweise.
 */
/**
 * Der Titel, mit dem gesucht wird.
 *
 * <p>Die Anbieter haengen an, um welchen Teil es geht: "One Piece Staffel 21",
 * "Vinland Saga Season 2", "Demon Slayer - Teil 3". Der Katalog fuehrt die
 * Serie unter ihrem Namen, und die Suche findet mit dem Anhang nichts oder das
 * Falsche. Abgeschnitten wird deshalb, was erkennbar eine Fortsetzung
 * bezeichnet - und nur das: aus "Attack on Titan" wird nichts, denn dort steht
 * keine Nummer.
 */
function suchTitel(titel) {
  return String(titel || "")
    .replace(/[\s:,\-–—]*\(?\b(?:staffel|season|teil|part|cour|vol\.?|volume)\b[\s.]*\d+\)?\s*$/i, "")
    .replace(/[\s:,\-–—]+$/, "")
    .trim();
}

function anfrageUrl(titel) {
  return suchTitel(titel) ? `${WIRT}/graphql` : "";
}

function anfrageInhalt(titel) {
  return { query: OPENING_SUCHE, variables: { search: suchTitel(titel) } };
}

// Nur die Antwortgrenze uebersetzt das aktuelle GraphQL-Schema in die schon
// getesteten Katalogfelder. Titel, Zweitnamen und direkte Audios bleiben dabei
// erhalten; bei GraphQL-Fehlern darf kein dauerhaftes Nichtergebnis entstehen.
function katalogAntwort(antwort) {
  if (antwort?.errors?.length || !Array.isArray(antwort?.data?.search?.anime?.data)) {
    throw new Error("unerwartete Katalogantwort");
  }
  return { search: { anime: antwort.data.search.anime.data.map((anime) => ({
    name: anime.title?.romaji,
    hauptTitel: [anime.title?.romaji, anime.title?.english].filter(Boolean),
    media_format: anime.format,
    year: anime.year,
    animesynonyms: [...(anime.synonyms || []), { text: anime.title?.english }],
    animethemes: (anime.themes || []).map((thema) => ({
      type: thema.type,
      sequence: thema.sequence,
      slug: thema.slug,
      song: { title: thema.song?.title?.romaji },
      animethemeentries: (thema.entries || []).map((eintrag) => ({
        spoiler: eintrag.spoiler,
        videos: eintrag.videos?.nodes || []
      }))
    }))
  })) } };
}

// Alles, was in einem Baum unter einem der genannten Namen steht - egal wie
// tief. Der Leser weiter unten lebt davon: er muss die Verschachtelung der
// Antwort nicht kennen, sondern nur, wie die Dinge heissen, die er sucht.
function sammle(wert, namen, tiefe = 0) {
  if (!wert || typeof wert !== "object" || tiefe > 8) return [];
  if (Array.isArray(wert)) return wert.flatMap((teil) => sammle(teil, namen, tiefe + 1));
  const treffer = [];
  for (const [name, inhalt] of Object.entries(wert)) {
    if (namen.includes(name)) treffer.push(inhalt);
    treffer.push(...sammle(inhalt, namen, tiefe + 1));
  }
  return treffer;
}

function text(wert) {
  return typeof wert === "string" ? wert.trim() : "";
}

/**
 * Ob zwei Titel denselben Anime meinen - mit derselben Normalisierung wie
 * ueberall sonst in ELFIX.
 */
function passt(gesucht, gefunden) {
  const links = taste.titelSchluessel(gesucht);
  const rechts = taste.titelSchluessel(gefunden);
  return Boolean(links) && links === rechts;
}

/**
 * Die Nummer eines Vor- oder Abspanns.
 *
 * <p>Steht meistens in {@code sequence} - aber eben nur meistens. In der
 * aufgezeichneten Antwort ist sie bei acht von dreizehn Themen {@code null},
 * und die Nummer steht dann nur im {@code slug}: "OP1", "OP2", "OP1-TV".
 * Ohne diesen Rueckfall waeren alle gleichauf, und welches Opening gewinnt,
 * haenge an der Reihenfolge der Antwort.
 */
function nummerAus(thema) {
  const roh = Number(thema?.sequence);
  if (Number.isFinite(roh) && roh > 0) return roh;
  const ausSlug = String(thema?.slug || "").match(/(\d+)/);
  return ausSlug ? Number(ausSlug[1]) : 1;
}

/**
 * Die Namen, unter denen ein Eintrag des Katalogs laeuft.
 *
 * <p>Der eigene und die Zweitnamen. Mehr nicht - insbesondere nicht die Titel
 * der Lieder, die tiefer in demselben Baum stehen: eine Serie, die so heisst
 * wie irgendein Opening, waere sonst ein Treffer.
 */
function namenVon(eintrag) {
  const zweitnamen = sammle(eintrag, ["animesynonyms"]).flat().filter(Boolean)
    .flatMap((eintrag) => [eintrag?.text, eintrag?.title]);
  return [eintrag?.name, ...zweitnamen].map(text).filter(Boolean);
}

/**
 * Ob der gefundene Name eine Fortsetzung des gesuchten Titels ist.
 *
 * <p>"Shingeki no Kyojin Season 2" zu "Shingeki no Kyojin". Gemeint ist damit
 * dieselbe Serie, und wo es die Grundserie im Katalog nicht gibt, ist ihr
 * zweiter Teil richtiger als nichts. Angehaengt sein muss aber erkennbar eine
 * Fortsetzung - "Naruto Shippuuden" ist keine zu "Naruto".
 */
function istFortsetzung(gesucht, gefunden) {
  const links = taste.titelSchluessel(gesucht);
  const rechts = taste.titelSchluessel(gefunden);
  if (!links || !rechts || links === rechts || !rechts.startsWith(links)) return false;
  return /^(?:season|staffel|teil|part|cour|s?\d)/.test(rechts.slice(links.length));
}

/**
 * Welcher Anime von den gefundenen gemeint ist - oder keiner.
 *
 * <p><b>Hier ist die Anbindung zweimal gescheitert, in beide Richtungen.</b>
 *
 * <p>Zuerst war sie zu streng: verglichen wurde nur mit dem Namen, unter dem
 * der Katalog die Serie fuehrt. Die Anbieter nennen sie "Attack on Titan", der
 * Katalog "Shingeki no Kyojin" - kein Treffer, keine Musik, und zwar bei so
 * ziemlich jedem Anime mit englischem Titel.
 *
 * <p>Dann war sie zu nachsichtig: ohne Treffer wurde genommen, was die Suche
 * eben ausgeworfen hatte - die aelteste Fernsehfassung darunter. Zu "Prison
 * Break" liefert eine Anime-Suche trotzdem Anime, und darunter lief dann
 * irgendein fremdes Opening. Gemeldet als "spielt absolut falsche Musik", und
 * das war es auch: eine Serie, zu der es nichts gibt, hat kein Opening.
 *
 * <p>Beides loesen die Zweitnamen, und deshalb werden sie mitgeholt. "Attack
 * on Titan" steht bei "Shingeki no Kyojin" als Zweitname - der Vergleich
 * trifft also, ohne dass irgendetwas geraten werden muesste. Wo er nicht
 * trifft, bleibt es still.
 *
 * <p>Unter den Treffern entscheidet dann wie gehabt: Fernsehfassung vor Film,
 * OVA und Zusammenschnitt, und unter denen die aelteste - zwischen der
 * Grundserie und ihren Fortsetzungen ist die Grundserie gemeint.
 */
function besterAnime(kandidaten, titel, alternativen = []) {
  const brauchbar = kandidaten.filter((eintrag) => eintrag && typeof eintrag === "object");
  const gesucht = [titel, ...alternativen].map(suchTitel).filter(Boolean);
  const rangVon = (eintrag) => {
    const haupt = [eintrag.name, ...(eintrag.hauptTitel || [])].map(text).filter(Boolean);
    if (gesucht.some((name) => haupt.some((ziel) => passt(name, ziel)))) return 0;
    // Ein offizieller Haupttitel wie "Demon Slayer: Kimetsu no Yaiba" ist
    // staerker als ein kollidierender Zweitname eines anderen Anime (Onigiri
    // fuehrt ebenfalls "Demon Slayer"). Nur der ganze Titel vor ": " zaehlt.
    if (gesucht.some((name) => haupt.some((ziel) => {
      const stamm = ziel.match(/^(.+?):\s+/)?.[1];
      return stamm && passt(name, stamm);
    }))) return 1;
    if (gesucht.some((name) => namenVon(eintrag).some((ziel) => passt(name, ziel)))) return 2;
    if (gesucht.some((name) => namenVon(eintrag).some((ziel) => istFortsetzung(name, ziel)))) return 3;
    return Infinity;
  };
  const bewertet = brauchbar.map((eintrag) => ({ eintrag, rang: rangVon(eintrag) }));
  const besterRang = Math.min(...bewertet.map((treffer) => treffer.rang));
  const gemeint = bewertet.filter((treffer) => Number.isFinite(treffer.rang) && treffer.rang === besterRang)
    .map((treffer) => treffer.eintrag);
  if (!gemeint.length) return [];
  const fernsehen = gemeint.filter(
    (eintrag) => text(eintrag.media_format).toUpperCase() === "TV");
  const feld = fernsehen.length ? fernsehen : gemeint;
  return [...feld]
    .sort((links, rechts) => (Number(links.year) || 9999) - (Number(rechts.year) || 9999))
    .slice(0, 1);
}

/**
 * Die Tonspur des Openings aus einer Antwort - oder null.
 *
 * <p>Bevorzugt wird der Vorspann ({@code OP}) mit der kleinsten Nummer, also
 * das erste Opening. Gibt es keinen, ist ein Abspann besser als Stille.
 *
 * <p>Eintraege, die der Katalog selbst als {@code spoiler} kennzeichnet, kommen
 * zuletzt - das sind die Abspaenne, die das Ende verraten. Ein Rueckblick, der
 * seine eigene Pointe schuetzt, sollte nicht die der Serie ausplaudern.
 *
 * @param antwort das geparste JSON - beliebig geformt, auch Unsinn
 * @param titel   der Titel, um den es geht
 * @return {{url, lied, anime}} oder null
 */
function openingAus(antwort, titel, alternativen = []) {
  if (!antwort || typeof antwort !== "object") return null;
  const name = suchTitel(titel);
  const kandidaten = sammle(antwort, ["anime"]).flat().filter(Boolean);
  const treffer = besterAnime(kandidaten, name, alternativen);
  if (!treffer.length) return null;

  let bestes = null;
  for (const anime of treffer) {
    for (const thema of sammle(anime, ["animethemes"]).flat().filter(Boolean)) {
      if (!thema || typeof thema !== "object") continue;
      const art = text(thema.type).toUpperCase();
      const eintraege = sammle(thema, ["animethemeentries"]).flat().filter(Boolean);
      const verraet = eintraege.length > 0 && eintraege.every((eintrag) => eintrag?.spoiler === true);
      const adressen = [
        ...sammle(thema, ["audio"]).flatMap((wert) => sammle(wert, ["link"])),
        ...sammle(thema, ["videos"]).flat().flatMap((wert) => sammle(wert, ["link"]))
      ].map(text).filter((adresse) => /^https?:\/\//.test(adresse));
      if (!adressen.length) continue;
      // Rang, in dieser Ordnung: kein Spoiler, Vorspann, kleine Nummer.
      const rang = (verraet ? 1 : 0) * 10000 + (art === "OP" ? 0 : 1) * 100 + nummerAus(thema);
      if (!bestes || rang < bestes.rang) {
        bestes = { rang, url: adressen[0], lied: text(thema.song?.title), anime: text(anime.name) };
      }
    }
  }
  if (!bestes) return null;
  return { url: bestes.url, lied: bestes.lied, anime: bestes.anime };
}

module.exports = { WIRT, suchTitel, anfrageUrl, anfrageInhalt, katalogAntwort, sammle, passt, namenVon, istFortsetzung, nummerAus, besterAnime, openingAus };
