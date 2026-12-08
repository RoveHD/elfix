"use strict";

/*
 * Welche Plattform, welche Reihe, welche Staffel, welche Folge, welcher Film -
 * aus einer Anbieteradresse. An genau einer Stelle.
 *
 * Bis 2.0.83 beantwortete jede Ecke der App diese Frage selbst: fortschritt.js,
 * shared/verlauf.js, taste.js, nachschub.js und main.js je mit eigenen
 * Ausdruecken. Jeder Plattform-Umbau (s.to im Sommer 2026, AniWorld im
 * November 2026) musste darum an jeder dieser Stellen nachgezogen werden, und
 * jedes Mal blieb eine zurueck: verlauf.js kannte /anime/<reihe>/ nie, und
 * die Filme der neuen Plattform landeten auf dem Serieneintrag.
 *
 * Die beiden Serienplattformen (s.to und AniWorld laufen seit November 2026
 * auf derselben Software):
 *
 *   /serie/<reihe>/staffel-S/episode-F     s.to, aktuelle Form
 *   /serie/stream/<reihe>/...              s.to, alte Form (301 auf die neue)
 *   /anime/<reihe>/staffel-S/episode-F     AniWorld, aktuelle Form
 *   /anime/stream/<reihe>/...              AniWorld, alte Form (301)
 *   .../staffel-0/episode-N                Film N - die Tabelle heisst dort
 *                                          "Filme" und fuehrt auch OVAs und
 *                                          Specials, genau wie frueher /filme
 *   .../filme/film-N                       Film N, alte Form. Die Weiterleitung
 *                                          der Seiten endet hier in einem 404;
 *                                          die neue Adresse ist staffel-0/episode-N
 *                                          (fuer alle Filme gemessen am 2026-12-02)
 *
 * Laeuft in Node (require), im Android-Kern (require ueber kern-host.js) und
 * als gewoehnliches Skript in der Oberflaeche. Dort teilen sich alle
 * shared/*.js einen Namensraum - deshalb tragen alle Namen auf oberster Ebene
 * den Modulnamen.
 */

const FOLGENADRESSE_STO_WIRTE = ["s.to", "serienstream.to", "serienstream.cx"];
// Die fruehere ELFIX-Standardadresse fuer s.to; steht noch in gespeicherten
// Raeumen und Eintraegen.
const FOLGENADRESSE_STO_IP = "186.2.175.5";

function folgenadresseWirt(hostname) {
  return String(hostname || "").toLowerCase().replace(/^www\./, "");
}

function folgenadresseIstStoWirt(hostname) {
  const wirt = folgenadresseWirt(hostname);
  return wirt === FOLGENADRESSE_STO_IP
    || FOLGENADRESSE_STO_WIRTE.some((alias) => wirt === alias || wirt.endsWith(`.${alias}`));
}

function folgenadresseIstAniworldWirt(hostname) {
  return /(?:^|\.)aniworld\.[a-z]+$/.test(folgenadresseWirt(hostname));
}

function folgenadresseZahl(text) {
  const zahl = Number(text);
  return Number.isInteger(zahl) && zahl >= 0 ? zahl : null;
}

/*
 * Nur der Pfad, ohne Blick auf den Wirt. Fuer Stellen, die schon wissen, dass
 * es um s.to oder AniWorld geht - etwa bei einer frei eingestellten IP.
 *
 * Gibt null zurueck, wenn der Pfad nicht die Form einer Serienplattform hat.
 */
function folgenadressePfadLesen(pfad) {
  const teile = String(pfad || "").split("/").filter(Boolean);
  if (teile.length < 2) return null;
  const art = teile[0].toLowerCase();
  if (art !== "serie" && art !== "anime") return null;
  const alteForm = teile[1].toLowerCase() === "stream";
  const slugStelle = alteForm ? 2 : 1;
  if (!teile[slugStelle]) return null;
  const ergebnis = {
    art,
    slug: teile[slugStelle].toLowerCase(),
    alteForm,
    staffel: null,
    folge: null,
    // filme: im Filmbereich (Uebersicht oder ein Film); film: welcher.
    filme: false,
    film: null
  };
  const rest = teile.slice(slugStelle + 1).map((teil) => teil.toLowerCase());
  for (let i = 0; i < rest.length; i += 1) {
    const staffel = rest[i].match(/^(?:staffel|season)-(\d+)$/);
    if (staffel) ergebnis.staffel = folgenadresseZahl(staffel[1]);
    const folge = rest[i].match(/^(?:episode|folge)-(\d+)$/);
    if (folge) ergebnis.folge = folgenadresseZahl(folge[1]);
    if (rest[i] === "filme" || rest[i] === "film") {
      ergebnis.filme = true;
      ergebnis.alteForm = true;
    }
    const film = rest[i].match(/^film-(\d+)$/);
    if (film) {
      ergebnis.filme = true;
      ergebnis.alteForm = true;
      ergebnis.film = folgenadresseZahl(film[1]);
    }
  }
  if (ergebnis.staffel === 0) {
    ergebnis.filme = true;
    if (ergebnis.folge) ergebnis.film = ergebnis.folge;
  }
  if (ergebnis.filme) {
    ergebnis.staffel = null;
    ergebnis.folge = null;
    if (ergebnis.film === 0) ergebnis.film = null;
  }
  return ergebnis;
}

/*
 * Eine Adresse lesen. null, wenn sie keine Seite einer Serienplattform ist.
 *
 *   plattform  "s.to" | "aniworld"
 *   wirt       der Wirt ohne www.
 *   art        "serie" | "anime"
 *   slug       die Reihe, klein geschrieben
 *   staffel    Zahl oder null (Filme haben keine)
 *   folge      Zahl oder null
 *   filme      im Filmbereich (Uebersicht oder ein Film)
 *   film       Nummer des Films oder null
 *   alteForm   /stream/ oder /filme/ im Pfad
 */
function folgenadresseLesen(adresse) {
  let url;
  try {
    url = new URL(String(adresse || ""));
  } catch (_) {
    return null;
  }
  const gelesen = folgenadressePfadLesen(url.pathname);
  if (!gelesen) return null;
  let plattform = "";
  if (gelesen.art === "serie" && folgenadresseIstStoWirt(url.hostname)) plattform = "s.to";
  if (gelesen.art === "anime" && folgenadresseIstAniworldWirt(url.hostname)) plattform = "aniworld";
  if (!plattform) return null;
  return Object.assign({ plattform, wirt: folgenadresseWirt(url.hostname) }, gelesen);
}

/*
 * Die aktuelle Form einer Adresse: ohne /stream/, Filme als staffel-0/episode-N.
 * Wirt, Suche und Anker bleiben. Fremde Adressen kommen unveraendert zurueck.
 */
function folgenadresseKanonisch(adresse) {
  const gelesen = folgenadresseLesen(adresse);
  if (!gelesen) return String(adresse || "");
  const url = new URL(String(adresse));
  let pfad = `/${gelesen.art}/${gelesen.slug}`;
  if (gelesen.film) pfad += `/staffel-0/episode-${gelesen.film}`;
  else if (gelesen.filme) pfad += "/staffel-0";
  else if (gelesen.staffel !== null) {
    pfad += `/staffel-${gelesen.staffel}`;
    if (gelesen.folge) pfad += `/episode-${gelesen.folge}`;
  } else if (gelesen.folge) {
    // Eine Folge ohne Staffel gibt es auf diesen Plattformen nicht; lieber
    // die Adresse lassen, wie sie ist, als eine zu erfinden.
    return url.href;
  }
  url.pathname = pfad;
  return url.href;
}

/*
 * Die neue Adresse eines Films in alter Form (/filme/film-N), sonst "".
 * Das ist die eine Umschreibung, die noetig ist: alle anderen alten Formen
 * leiten die Seiten selbst richtig weiter, /filme/film-N endet im 404.
 */
function folgenadresseFilmUmzug(adresse) {
  const gelesen = folgenadresseLesen(adresse);
  if (!gelesen || !gelesen.film || !/\/filme?\/film-\d+/i.test(String(adresse))) return "";
  return folgenadresseKanonisch(adresse);
}

/*
 * Die Kennung eines Werks auf seiner Plattform: die Reihe, und fuer einen
 * Film die Reihe mit dem Film. Film und Serie sind zwei Eintraege mit zwei
 * Staenden - frueher trennte das /filme/film-N im Pfad, heute staffel-0.
 */
function folgenadresseWerk(adresse) {
  const gelesen = folgenadresseLesen(adresse);
  if (!gelesen) return "";
  if (gelesen.film) return `${gelesen.slug}:filme:film-${gelesen.film}`;
  if (gelesen.filme) return `${gelesen.slug}:filme:index`;
  return gelesen.slug;
}

/*
 * Eine "freie Seite" ist alles, was kein Streaming-Anbieter ist: Google, eine
 * Suchmaschine, irgendeine selbst eingetragene Webseite. Dort greift nichts von
 * ELFIX - kein Direktbetrieb, kein Seitenschloss, kein Popup-Riegel -, nur der
 * Werbeblocker, wenn er fuer den Eintrag an ist.
 *
 * Bis 2.0.93 lief auch Google durch den Direktbetrieb: die Seite wurde
 * unsichtbar geladen, nach Hosterkacheln abgesucht ("0 Hosterkachel(n)") und
 * danach weggeworfen - zu sehen war Google nie.
 *
 * Kein Anbieter mit Hostern dahinter sind auch YouTube (eigener Weg) und
 * Videohoster selbst; die zaehlen hier nicht als frei, damit ihr bisheriger
 * Weg unveraendert bleibt.
 */
function folgenadresseIstFreieSeite(adresse) {
  let wirt;
  try {
    const url = new URL(String(adresse || ""));
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    wirt = folgenadresseWirt(url.hostname);
  } catch {
    return false;
  }
  if (!wirt) return false;
  if (folgenadresseIstStoWirt(wirt) || folgenadresseIstAniworldWirt(wirt)) return false;
  // Eine frei eingestellte IP ist bei ELFIX immer ein Anbieter (s.to ueber IP).
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(wirt) || wirt === "localhost") return false;
  if (/filmo|serienstream|aniworld|anicloud|bs\.to|burningseries/.test(wirt)) return false;
  if (/(?:^|\.)(?:youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(wirt)) return false;
  if (/(voe|filemoon|filelions|dood|mixdrop|streamtape|vidmoly|vidoza|upstream|supervideo|streamsb|streamwish|lulustream|savefiles|mp4upload|vidsrc|vidguard)/.test(wirt)) return false;
  return true;
}

const folgenadresseSchnittstelle = {
  STO_WIRTE: FOLGENADRESSE_STO_WIRTE,
  STO_IP: FOLGENADRESSE_STO_IP,
  wirt: folgenadresseWirt,
  istStoWirt: folgenadresseIstStoWirt,
  istAniworldWirt: folgenadresseIstAniworldWirt,
  pfadLesen: folgenadressePfadLesen,
  lesen: folgenadresseLesen,
  kanonisch: folgenadresseKanonisch,
  filmUmzug: folgenadresseFilmUmzug,
  werk: folgenadresseWerk,
  istFreieSeite: folgenadresseIstFreieSeite
};

if (typeof module !== "undefined" && module.exports) module.exports = folgenadresseSchnittstelle;
if (typeof globalThis !== "undefined") globalThis.ELFIX_FOLGENADRESSE = folgenadresseSchnittstelle;
