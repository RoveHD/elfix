"use strict";

// Spur der neuen Plattform ("ja+de") auf den alten Flaggennamen - eine Tabelle
// fuer Vorwahl und Direktspieler.
const { SPUR_FLAGGE } = require("./fassung");

/*
 * Welcher Hoster ueberhaupt gefragt wird.
 *
 * Eine Folgenseite bietet mehrere an - bei AniWorld stehen sie als Kaecheln
 * unter dem Player, je Synchronfassung eine eigene Reihe. Bevor irgendetwas
 * aufgeloest werden kann, muss also feststehen, welcher Link gemeint ist. Genau
 * das steht hier: das Skript, das die Liste aus der Seite holt, und die Regel,
 * nach der daraus einer wird.
 *
 * <h2>Warum die Regel nicht "der erste" ist</h2>
 *
 * Die Reihenfolge auf der Seite gehoert dem Anbieter, nicht dem Zuschauer. Sie
 * wechselt, sie kennt keine Fassungen, und sie stellt gern nach vorn, was gerade
 * beworben wird. Entschieden wird deshalb nach drei Dingen, in dieser
 * Reihenfolge:
 *
 *   1. Sichtbar. Die Kaecheln der *nicht* gewaehlten Fassung stehen im
 *      Quelltext genauso da wie die der gewaehlten - nur eben verborgen. Wer
 *      das uebergeht, holt die japanische Fassung, waehrend auf dem Schirm
 *      Deutsch ausgewaehlt ist. Dieselbe Unterscheidung trifft fassung.js.
 *   2. Die gewuenschte Fassung, falls eine gemerkt ist.
 *   3. Der Hoster, den die Aufloesung wirklich lesen kann.
 *
 * <h2>Punkt 3 ist eine Auskunft ueber uns, nicht ueber die Hoster</h2>
 *
 * VOE steht vorn, weil direktquelle.js seinen Block auspacken kann; Vidoza und
 * Streamtape folgen, weil ihre Angaben offen im Quelltext stehen. Doodstream
 * steht hinten, denn dort fuehrt der Weg ueber einen zweiten Abruf mit einem
 * Einmalschluessel - den geht dieses ELFIX (noch) nicht. Ein Hoster, der hier
 * nicht steht, ist damit nicht ausgeschlossen: er kommt nach den bekannten
 * dran, und wenn seine Seite die Adresse hergibt, laeuft er.
 *
 * Wird nichts gefunden, ist das kein Fehler, sondern die Ansage, es beim
 * Rahmen des Hosters zu belassen.
 */

/**
 * Die Hoster in der Reihenfolge, in der die Aufloesung mit ihnen zurechtkommt.
 * Kleingeschrieben, verglichen wird als Teilzeichenkette - "VOE.SX" und
 * "Voe" sind derselbe Hoster.
 */
const HOSTER_REIHE = ["voe", "vidmoly", "vidoza", "streamtape", "filemoon", "luluvdo", "doodstream", "dood"];

/** Der Rang eines Hosters; unbekannte kommen nach den bekannten. */
function hosterRang(name) {
  const wert = String(name || "").toLowerCase();
  for (let i = 0; i < HOSTER_REIHE.length; i += 1) {
    if (wert.includes(HOSTER_REIHE[i])) return i;
  }
  return HOSTER_REIHE.length;
}

/**
 * Ein Eintrag, wie das Skript ihn liefert - auf das Noetige beschnitten.
 *
 * Beschnitten wird, weil der Text aus einer fremden Seite kommt: ein Hostername
 * ist ein Wort und keine Seite Text.
 */
function eintragNormalisieren(roh) {
  const adresse = String(roh?.adresse || "").trim();
  if (!adresse) return null;
  return {
    adresse,
    hoster: String(roh?.hoster || "").trim().slice(0, 40),
    sprache: String(roh?.sprache || "").trim().slice(0, 20),
    // Das Wort zur Fassung, wenn die Seite eines nennt. AniWorld schreibt an
    // die Kachel nur eine Zahl; was sie bedeutet, steht in der Sprachleiste
    // darueber. Ohne das stand im Player "Fassung 1" - eine Angabe, die
    // niemandem sagt, ob er Deutsch oder Japanisch bekommt.
    spracheRoh: String(roh?.spracheRoh || "").trim().slice(0, 60),
    sichtbar: Boolean(roh?.sichtbar)
  };
}

/**
 * Die Liste, geordnet - und zwar vollstaendig, nicht nur ihr Kopf.
 *
 * Zurueck kommt die ganze Reihenfolge und nicht nur der Sieger, weil der
 * Aufrufer sie braucht: gibt der erste Hoster nichts her, ist der zweite dran.
 * Ein Aufloesungsversuch ist billig, ein Zuschauer vor einem schwarzen Bild
 * ist teuer.
 */
function linksOrdnen(liste, wunschSprache = "") {
  const eintraege = (Array.isArray(liste) ? liste : [])
    .map(eintragNormalisieren)
    .filter(Boolean);

  const gesehen = new Set();
  const einmalig = eintraege.filter((eintrag) => {
    if (gesehen.has(eintrag.adresse)) return false;
    gesehen.add(eintrag.adresse);
    return true;
  });

  /*
   * Die gewuenschte Fassung - in allen Worten, unter denen sie auftreten kann.
   *
   * AniWorld nennt sie als Zahl (`data-lang-key="1"`), S.to als Wort
   * ("Deutsch"), Filmo als Ueberschrift der Kachelreihe ("English"). Was
   * `fassung.js` gemerkt hat, traegt beides: den Schluessel und die Rohangabe.
   * Verglichen wird deshalb gegen alle, und ohne Ruecksicht auf Gross- und
   * Kleinschreibung - sonst greift die gemerkte Fassung genau bei den zwei
   * Anbietern nicht, die keine Zahlen vergeben.
   */
  const woerter = (typeof wunschSprache === "object" && wunschSprache
    ? [wunschSprache.key, wunschSprache.roh, wunschSprache.name]
    : [wunschSprache])
    .map((wert) => String(wert || "").trim().toLowerCase())
    .filter(Boolean);
  const passt = (eintrag) => {
    if (woerter.length === 0) return true;
    const eigene = [eintrag.sprache, eintrag.spracheRoh]
      .map((wert) => String(wert || "").trim().toLowerCase())
      .filter(Boolean);
    return eigene.length ? eigene.some((wert) => woerter.includes(wert)) : false;
  };
  const punkte = (eintrag) => (eintrag.sichtbar ? 0 : 2) + (passt(eintrag) ? 0 : 1);

  return einmalig
    .map((eintrag, stelle) => ({ eintrag, stelle }))
    .sort((links, rechts) => {
      const abstand = punkte(links.eintrag) - punkte(rechts.eintrag);
      if (abstand) return abstand;
      const rang = hosterRang(links.eintrag.hoster) - hosterRang(rechts.eintrag.hoster);
      if (rang) return rang;
      return links.stelle - rechts.stelle;
    })
    .map((eintrag) => eintrag.eintrag);
}

/** Der eine Link, mit dem angefangen wird. */
function besterLink(liste, wunschSprache = "") {
  return linksOrdnen(liste, wunschSprache)[0] || null;
}

/**
 * So viele Kacheln laesst sich Filmo hoechstens eine Marke ausstellen.
 *
 * Filmo gibt seine Adressen nicht im Markup preis - jede muss einzeln
 * angefordert werden (siehe unten). Das ist je Kachel eine Anfrage, also wird
 * es begrenzt: eine Filmseite hat drei bis fuenf, und mehr als die besten
 * werden ohnehin nie probiert.
 */
const FILMO_HOECHSTENS = 6;

/**
 * Das Skript, das die Liste aus der Folgenseite holt.
 *
 * Es laeuft im Hauptdokument des Anbieters, nicht im Rahmen des Hosters - dort
 * stehen die Kaecheln. Gesucht wird an vier Stellen, weil die drei Anbieter es
 * verschieden halten - alle drei am 2026-09-05 nachgesehen:
 *
 *   AniWorld  der Link selbst (`/redirect/<id>`) und `data-link-target`.
 *   S.to      hat im Sommer 2026 umgebaut: `data-play-url="/r?t=<token>"`,
 *             daneben `data-provider-name` und `data-language-label`. Wer nur
 *             nach `/redirect/` sucht, findet dort seit dem Umbau nichts und
 *             meldet "kein Hoster auf der Seite".
 *   Filmo     gibt gar keine Adresse preis. Jede Kachel traegt ein
 *             verschluesseltes `data-p`; wer die Adresse will, laesst sich
 *             damit erst eine Marke ausstellen (POST auf `openMint`) und ruft
 *             sie dann ab. Das ist der "zweite Klick", den Filmo verlangt.
 *
 * Die Marke wird hier in der Seite geholt und nicht im Hauptprozess, und das
 * ist der Punkt: Sitzungskeks und CSRF-Marke muessen aus derselben Abholung
 * stammen. Von aussen angefragt antwortet Filmo mit 419.
 *
 * Das Skript gibt deshalb ein Versprechen zurueck - `executeJavaScript` wartet
 * darauf. Geht das Ausstellen schief, fehlt genau diese Kachel und der Rest
 * steht trotzdem da.
 *
 * "Sichtbar" wird an `offsetParent` gemessen und nicht an einer Klasse: wie
 * eine Seite ihre nicht gewaehlte Fassung wegblendet, ist ihre Sache, aber
 * weggeblendet ist weggeblendet.
 */
function hosterlinkScript() {
  return `(async () => {
    const raus = [];
    const gesehen = new Set();

    /*
     * Wofuer die Zahlen an den Kacheln stehen.
     *
     * AniWorld schreibt an den Hoster nur \`data-lang-key="1"\`. Was das
     * bedeutet, steht in der Sprachleiste darueber, wo jede Flagge ihre Zahl
     * und ihr Wort traegt:
     *
     *   <img src="/public/img/german.svg" data-lang-key="1" title="Deutsch">
     *
     * Genommen wird der Dateiname der Flagge - genau das Wort, das fassung.js
     * ohnehin kennt. Ohne diese Zuordnung stand im Player "Fassung 1", und das
     * sagt niemandem, ob er Deutsch oder Japanisch bekommt.
     */
    const sprachWort = new Map();
    const spurFlagge = ${JSON.stringify(SPUR_FLAGGE)};
    document.querySelectorAll(".changeLanguageBox img[data-lang-key]").forEach((flagge) => {
      const schluessel = flagge.getAttribute("data-lang-key") || "";
      if (!schluessel) return;
      // Ohne regulaeren Ausdruck: er muesste hier doppelt entkommen werden,
      // und genau daran ist er einmal zerbrochen - aus dem Muster wurde
      // "//img/..." und damit ein Zeilenkommentar, der die Zuweisung
      // verschluckte. Der Dateiname genuegt.
      const datei = String(flagge.getAttribute("src") || "").split("/").pop() || "";
      const wort = datei.toLowerCase().endsWith(".svg") ? datei.slice(0, -4) : "";
      sprachWort.set(schluessel, wort || flagge.getAttribute("title") || "");
    });
    const nimm = (knoten, adresse, zusatz) => {
      if (!adresse || gesehen.has(adresse)) return;
      gesehen.add(adresse);
      const kachel = knoten.closest("li, .generateInlinePlayer, .hosterSiteVideo li, .link-box, .provider-chip") || knoten;
      // Die Fassung steht nicht immer an derselben Kachel. closest() nimmt den
      // naechsten Vorfahren, der irgendeine Bedingung erfuellt - und bei
      // AniWorld liegt um manche Hoster noch ein .generateInlinePlayer, um
      // andere nicht. Gemessen am 2026-09-05 an Naruto S01E01: Filemoon und
      // Vidmoly brachten ihre Fassung mit, VOE und Doodstream nicht. Das war
      // nicht nur eine fehlende Anzeige - ein Eintrag ohne Fassung passt auf
      // keine gemerkte Fassung und faellt in der Reihenfolge zurueck. Deshalb
      // lief Vidmoly, obwohl VOE oben stehen sollte.
      const sprachKnoten = knoten.closest("[data-lang-key], [data-language-id], [data-language-label]") || kachel;
      const name = kachel.querySelector("h4, .hoster, .provider-chip__name, [class*='oster']");
      // Die neue Plattform (S.to, AniWorld seit November 2026) traegt den
      // Hoster am Knopf selbst: data-provider-name="VOE". Die Kachel drumherum
      // ist ein schlichtes <li> ohne Angabe - ohne diese Zeile blieb der Name
      // leer, und die Hoster-Reihenfolge (VOE zuerst) griff nicht.
      const beschriftung = String(
        (zusatz && zusatz.hoster)
        || knoten.getAttribute("data-provider-name")
        || (name && name.textContent)
        || kachel.getAttribute("data-provider-name")
        || kachel.getAttribute("title")
        || ""
      ).trim();
      // Der Hostername steht als Ueberschrift in der Kachel. Fehlt er, taugt
      // die Adresse selbst als Auskunft - aber nur die des Anbieters, denn
      // "/redirect/123" nennt keinen Hoster. Dann bleibt es leer, und die
      // Reihenfolge entscheidet.
      raus.push({
        adresse,
        hoster: beschriftung.slice(0, 40),
        // Die neue Plattform: data-language-id ist dieselbe Zahl wie frueher
        // data-lang-key - damit greift eine gemerkte Fassung ("3") wieder.
        // Die Spur (AniWorld, "ja+de") wird zum alten Flaggennamen, damit
        // Anzeige und Name gleich bleiben (fassung.SPUR_FLAGGE).
        sprache: String(
          (zusatz && zusatz.sprache)
          || sprachKnoten.getAttribute("data-lang-key")
          || sprachKnoten.getAttribute("data-language-id")
          || sprachKnoten.getAttribute("data-language-label")
          || ""
        ),
        spracheRoh: String(
          (zusatz && zusatz.spracheRoh)
          || sprachWort.get(String(sprachKnoten.getAttribute("data-lang-key") || ""))
          || spurFlagge[String(sprachKnoten.getAttribute("data-track-key") || "")]
          || sprachKnoten.getAttribute("data-language-label")
          || ""
        ),
        sichtbar: Boolean(kachel.offsetParent) || kachel.getClientRects().length > 0
      });
    };

    // AniWorld und das alte S.to.
    document.querySelectorAll("a[href*='/redirect/'], a.watchEpisode").forEach((knoten) => {
      nimm(knoten, knoten.href || "");
    });
    document.querySelectorAll("[data-link-target]").forEach((knoten) => {
      const ziel = knoten.getAttribute("data-link-target") || "";
      if (!ziel) return;
      try { nimm(knoten, new URL(ziel, location.href).href); } catch (_) {}
    });

    // Das neue S.to - und AniWorld seit November 2026, dieselbe Plattform.
    document.querySelectorAll("[data-play-url]").forEach((knoten) => {
      const ziel = knoten.getAttribute("data-play-url") || "";
      if (!ziel) return;
      // "Anbieter" mit data-auto-embed="0" bettet die Seite selbst nicht ein:
      // ein Verweis nach draussen, keine Quelle fuer den Player.
      if (knoten.getAttribute("data-auto-embed") === "0") return;
      try { nimm(knoten, new URL(ziel, location.href).href); } catch (_) {}
    });

    // Filmo: erst eine Marke, dann die Adresse.
    const mint = (() => {
      try { return (window.filmoLibrary && window.filmoLibrary.urls && window.filmoLibrary.urls.openMint) || ""; }
      catch (_) { return ""; }
    })();
    const marke = (document.querySelector('meta[name="csrf-token"]') || {}).content || "";
    if (mint && marke) {
      const chips = Array.from(document.querySelectorAll("[data-provider-chip][data-p]")).slice(0, ${FILMO_HOECHSTENS});
      for (const chip of chips) {
        const nutzlast = chip.getAttribute("data-p") || "";
        if (!nutzlast) continue;
        // Die Fassung steht eine Ebene hoeher, in der Ueberschrift der Reihe -
        // Filmo ordnet nach Fassung und nicht nach Hoster.
        const reihe = chip.closest(".provider-row");
        const spracheKnoten = reihe && reihe.querySelector(".provider-row__lang");
        const nameKnoten = chip.querySelector(".provider-chip__name");
        try {
          const antwort = await fetch(mint, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "accept": "application/json",
              "x-csrf-token": marke,
              "x-requested-with": "XMLHttpRequest"
            },
            body: JSON.stringify({ p: nutzlast }),
            credentials: "same-origin"
          });
          if (!antwort.ok) continue;
          const daten = await antwort.json();
          if (!daten || !daten.x) continue;
          nimm(chip, mint.replace(/\\/+$/, "") + "/" + encodeURIComponent(daten.x), {
            hoster: nameKnoten ? nameKnoten.textContent : "",
            sprache: spracheKnoten ? spracheKnoten.textContent.trim() : "",
            spracheRoh: spracheKnoten ? spracheKnoten.textContent.trim() : ""
          });
        } catch (_) { /* diese Kachel eben nicht - die anderen stehen trotzdem */ }
      }
    }

    return JSON.stringify(raus.slice(0, 40));
  })()`;
}

// Nur die Hosterkachel vorwaehlen. Der Originaldialog und seine Bestaetigung
// bleiben beim Nutzer. Frische Tokens werden ueber Hoster und Fassung gefunden.
function anbieterAuswahlScript(wunsch, auswaehlen = true) {
  return `(() => {
    const wunsch = ${JSON.stringify(wunsch || null)};
    const kacheln = Array.from(document.querySelectorAll('[data-play-url]'));
    if (!kacheln.length) return { bereit: !wunsch || document.readyState !== 'loading', unterstuetzt: false };
    if (!wunsch || document.readyState === 'loading') return { bereit: false, unterstuetzt: true };
    const klein = wert => String(wert || '').trim().toLowerCase();
    const adresse = node => { try { return new URL(node.getAttribute('data-play-url'), location.href).href; } catch { return ''; } };
    const sprache = klein(wunsch.fassungName || wunsch.spracheRoh || wunsch.sprache);
    const passend = kacheln.filter(node => klein(node.getAttribute('data-provider-name')) === klein(wunsch.hoster)
      && ((sprache && klein(node.getAttribute('data-language-label')) === sprache)
        || (wunsch.sprache && klein(node.getAttribute('data-language-id')) === klein(wunsch.sprache))));
    const ziel = kacheln.find(node => adresse(node) === wunsch.adresse) || (passend.length === 1 ? passend[0] : null);
    if (!ziel) return { bereit: false, unterstuetzt: true };
    if (!ziel.classList.contains('active')) { ${auswaehlen ? "ziel.click();" : ""} return { bereit: false, unterstuetzt: true }; }
    const form = document.getElementById('player-prepare-form');
    const modal = document.getElementById('playerPrepareModal');
    // Eine beginnende Fade-Animation ist schon eine offene Bestaetigung.
    const angezeigt = el => {
      if (!el || !el.getClientRects().length) return false;
      for (let p=el;p;p=p.parentElement) { const s=getComputedStyle(p); if(s.display==='none'||s.visibility==='hidden') return false; }
      return true;
    };
    const ohneDialog = !angezeigt(modal) && !angezeigt(form);
    const iframe = document.getElementById('player-iframe') || document.querySelector('iframe[name="player-iframe"]');
    const stand = { adresse: adresse(ziel), formular: form?.action || '', iframe: iframe?.src || '', ohneDialog,
      hoster: String(ziel.getAttribute('data-provider-name') || '') };
    // Eine gueltige Session kann den Hoster direkt laden. Die alte, leere
    // Modalform ist dann kein Freigabetor; der Quellenbeobachter verlangt
    // zusaetzlich den Redirectbeleg dieses Links im richtigen Player-Iframe.
    if (ohneDialog) return { ...stand, bereit: stand.iframe === stand.adresse, unterstuetzt: true };
    // Die Modalform muss dieselbe Kachel enthalten. Eine fruehere englische
    // Form darf auch bei bereits deutscher active-Klasse nicht freigegeben sein.
    const token = document.getElementById('player-prepare-token');
    const erwarteterToken = new URL(adresse(ziel)).searchParams.get('t');
    if (token?.value && erwarteterToken && token.value !== erwarteterToken) {
      ${auswaehlen ? "ziel.click();" : ""} return { bereit: false, unterstuetzt: true };
    }
    const bereit = !token || !erwarteterToken || token.value === erwarteterToken;
    return { ...stand, bereit, unterstuetzt: true };
  })()`;
}

module.exports = {
  anbieterAuswahlScript,
  hosterlinkScript,
  linksOrdnen,
  besterLink,
  hosterRang,
  HOSTER_REIHE
};
