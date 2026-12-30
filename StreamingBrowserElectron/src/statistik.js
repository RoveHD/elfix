"use strict";

// Die Datenbasis fuer den Rueckblick.
//
// Hier stehen die Regeln, nicht die Ablage: was als geschaute Zeit zaehlt, wann
// eine Sitzung endet, wie aus einzelnen Folgen ein Abend wird. Das Modul kennt
// weder Electron noch das Dateisystem - deshalb laesst es sich vollstaendig
// pruefen, und genau darauf kommt es an. Eine falsch gemessene Stunde faellt
// niemandem auf; sie steht ein Jahr spaeter als Zahl da und ist nicht mehr zu
// widerlegen.
//
// Der Grundsatz, dem alles Weitere folgt: **es wird nichts hochgerechnet.**
// Eine Folge mit 24 Minuten Laufzeit ergibt keine 24 Minuten Wiedergabe. Was
// nicht gemessen wurde, bleibt unbekannt und wird als unbekannt ausgewiesen -
// nicht als Null, denn Null ist eine Behauptung.

// --- Wiedergabezeit ----------------------------------------------------------
//
// Gemessen wird die Zeit nicht hier, sondern in der Anbieterseite: dort
// vergleicht ein Takt die Position des Players mit der real vergangenen Zeit
// und addiert nur, was zu beidem passt (siehe naturalPlaybackDelta in main.js).
// Pause bewegt die Position nicht, ein Sprung nach vorn bewegt sie zu weit, und
// ein schlafender Rechner bewegt sie gar nicht. Was hier ankommt, ist also
// bereits bereinigt.
//
// Was hier passiert, ist das Zweite, ohne das die Messung wertlos waere: aus
// einer laufenden Zahl werden abgeschlossene Datensaetze, die einen Neustart,
// einen Seitenwechsel und einen Absturz ueberleben.

// Der Titelschluessel kommt aus taste.js - dieselbe Normalisierung, die ELFIX
// ueberall benutzt, wenn zwei Schreibweisen denselben Titel meinen. Eine zweite
// hier waere eine zweite Wahrheit.
const taste = require("./taste");

// Laenger keine Meldung: die Wiedergabe gilt als beendet. Der Fortschritt
// meldet sich im Sekundentakt, solange etwas laeuft - fuenf Minuten Stille
// heissen, dass nichts mehr laeuft.
const SITZUNG_STILLE_MS = 5 * 60 * 1000;

// Beim Auswerten: so lange darf zwischen zwei Folgen Pause sein, damit sie noch
// als ein Abend zaehlen. Wer nach dem Abendessen weiterschaut, hat nicht zweimal
// geschaut; wer am naechsten Tag weitermacht, schon.
const SITZUNG_LUECKE_MS = 30 * 60 * 1000;

// Ein Tag zaehlt als Schautag ab dieser gemessenen Zeit. Dieselbe Schwelle, ab
// der ELFIX eine Folge ueberhaupt als angefangen ansieht - eine zweite Zahl
// dafuer zu erfinden, waere eine zweite Wahrheit.
const SCHAUTAG_SEKUNDEN = 150;

// Wie verlaesslich eine Zahl ist. Der Unterschied gehoert in die Daten, nicht in
// eine Fussnote: aus "abgeschlossen, Zeit unbekannt" darf nie eine Stundenzahl
// werden.
const GEMESSEN = "gemessen";
const REKONSTRUIERT = "rekonstruiert";

function zahl(wert) {
  const n = Number(wert);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function text(wert) {
  return String(wert == null ? "" : wert);
}

// Der Kalendertag in der Zeit des Geraets. Ausdruecklich nicht UTC: wer um
// halb eins nachts eine Folge schaut, hat das an diesem Abend getan und nicht
// am Tag davor. Eine feste Zeitzone waere genauso falsch - ELFIX laeuft dort,
// wo sein Benutzer sitzt.
function tagesschluessel(zeit) {
  const datum = zeit instanceof Date ? zeit : new Date(zeit);
  if (!Number.isFinite(datum.getTime())) return "";
  return `${datum.getFullYear()}-${String(datum.getMonth() + 1).padStart(2, "0")}-${String(datum.getDate()).padStart(2, "0")}`;
}

// Welche Gattung. Der vorhandene Typ an den Favoriten kennt nur Serie und Film -
// "anime" wird dort seit jeher zu "serie" zusammengefasst, und daran haengen
// Mediathek, Empfehlungen und die Fortschrittslogik. Statt das anzufassen, wird
// die Gattung hier eigens bestimmt und nur fuer die Statistik gefuehrt.
//
// Die Reihenfolge ist Absicht: eine AniList-Kennung ist ein Beleg, ein
// Anbietername ein starkes Indiz, ein Pfadbestandteil ein schwaches.
function gattungBestimmen(quelle = {}) {
  if (istVideoQuelle(quelle)) return "youtube";
  if (String(quelle.type || "").toLowerCase() === "film") return "film";
  if (quelle.anilist) return "anime";
  if (/aniworld/i.test(text(quelle.providerName))) return "anime";
  if (/\/anime(?:\/|$)/i.test(text(quelle.url))) return "anime";
  return String(quelle.type || "").toLowerCase() === "serie" ? "serie" : "serie";
}

/**
 * Ob das ein YouTube-Video ist.
 *
 * <p>An der Adresse und am Anbieternamen, nicht an einer gespeicherten
 * Gattung. Das ist Absicht: Sitzungen, die vor dieser Aenderung entstanden
 * sind, tragen `gattung: "serie"` - sie sind nie durch eine Regel gelaufen,
 * die YouTube kannte. An der echten Ablage waren das 2 von 224 Sitzungen mit
 * zusammen einer Stunde. Wer nur die abgelegte Gattung fragte, wuerde die
 * weiter als Serien zaehlen, und der Rueckblick auf das Jahr bliebe falsch.
 *
 * <p>Nichts wird dafuer umgeschrieben. Wie ueberall hier gilt: die Rohdaten
 * bleiben, sie werden nur richtig gelesen.
 */
function istVideoQuelle(quelle = {}) {
  if (String(quelle.gattung || "").toLowerCase() === "youtube") return true;
  if (/^youtube$/i.test(text(quelle.anbieter))) return true;
  if (/^youtube$/i.test(text(quelle.providerName))) return true;
  return /(?:^|\/\/|\.)(?:youtube\.com|youtu\.be|youtube-nocookie\.com)(?:\/|$)/i
    .test(text(quelle.url));
}

// --- Die laufende Sitzung ----------------------------------------------------

// Eine Meldung des Fortschritts-Takts wird in die offene Sitzung eingearbeitet.
// Zurueck kommt, was zu tun ist: weiterschreiben, abschliessen und neu
// beginnen, oder nichts.
//
// Drei Faelle beenden eine Sitzung und beginnen eine neue:
//
// Eine andere Adresse - also eine andere Folge, ein anderer Titel, ein anderer
// Anbieter.
//
// Ein Rueckschritt der gemessenen Zeit. Der Zaehler in der Seite beginnt bei
// jedem Laden neu; faellt er, wurde die Seite neu geladen, und das ist ein
// zweites Anschauen derselben Folge.
//
// Und eine lange Stille davor. Wer eine Folge offen liegen laesst und Stunden
// spaeter weiterschaut, hat zweimal geschaut.
function meldungEinarbeiten(offen, meldung, jetzt = Date.now()) {
  const gemeldet = zahl(meldung?.sekunden);
  const adresse = text(meldung?.url);
  if (!adresse) return { tat: "nichts", offen };

  if (!offen) {
    return { tat: "beginnen", offen: sitzungBeginnen(meldung, jetzt) };
  }

  const andereAdresse = offen.url !== adresse;
  const zaehlerNeu = gemeldet + 0.5 < zahl(offen.gemeldet);
  const langeStill = jetzt - zahl(offen.zuletzt) > SITZUNG_STILLE_MS;

  if (andereAdresse || zaehlerNeu || langeStill) {
    return {
      tat: "wechseln",
      geschlossen: sitzungSchliessen(offen),
      offen: sitzungBeginnen(meldung, jetzt)
    };
  }

  return { tat: "weiter", offen: sitzungFortschreiben(offen, meldung, jetzt) };
}

function sitzungBeginnen(meldung, jetzt) {
  const beginn = new Date(jetzt).toISOString();
  return {
    id: text(meldung?.id) || `s${jetzt}-${Math.random().toString(36).slice(2, 8)}`,
    favoriteId: text(meldung?.favoriteId),
    url: text(meldung?.url),
    titel: text(meldung?.titel),
    providerId: text(meldung?.providerId),
    anbieter: text(meldung?.providerName),
    gattung: gattungBestimmen(meldung),
    season: zahl(meldung?.season),
    episode: zahl(meldung?.episode),
    begonnenAm: beginn,
    beendetAm: beginn,
    // Die gemessene Zeit der Seite ist kumulativ, seit ihr Zaehler laeuft.
    // Beginnt eine Sitzung mitten darin - etwa nach einem Neustart von ELFIX -,
    // gehoert das schon Gezaehlte nicht dazu: gemessen wurde es, aber nicht in
    // dieser Sitzung. Deshalb der Versatz.
    versatz: zahl(meldung?.sekunden),
    gemeldet: zahl(meldung?.sekunden),
    sekunden: 0,
    startPosition: zahl(meldung?.position),
    endPosition: zahl(meldung?.position),
    laufzeit: zahl(meldung?.laufzeit),
    ...(text(meldung?.raum) ? { raum: text(meldung.raum) } : {}),
    abgeschlossen: Boolean(meldung?.abgeschlossen),
    wiederholung: Boolean(meldung?.wiederholung),
    qualitaet: GEMESSEN,
    zuletzt: jetzt
  };
}

function sitzungFortschreiben(offen, meldung, jetzt) {
  const gemeldet = zahl(meldung?.sekunden);
  return {
    ...offen,
    gemeldet,
    // Mitten in der Folge dazugekommen: ab da ist es eine gemeinsame.
    ...(!offen.raum && text(meldung?.raum) ? { raum: text(meldung.raum) } : {}),
    // Nie kleiner werden: ein zwischenzeitlich verlorener Takt darf die
    // gemessene Zeit nicht wieder abschmelzen.
    sekunden: Math.max(zahl(offen.sekunden), Math.max(0, gemeldet - zahl(offen.versatz))),
    endPosition: zahl(meldung?.position) || zahl(offen.endPosition),
    laufzeit: zahl(meldung?.laufzeit) || zahl(offen.laufzeit),
    // Einmal abgeschlossen bleibt abgeschlossen: der Stand faellt nicht
    // zurueck, nur weil der Abspann laeuft und die Prozentzahl kippt.
    abgeschlossen: Boolean(offen.abgeschlossen) || Boolean(meldung?.abgeschlossen),
    beendetAm: new Date(jetzt).toISOString(),
    zuletzt: jetzt
  };
}

// Was in die Ablage geht. Die Felder, die nur waehrend des Laufens gebraucht
// werden, bleiben draussen - sie waeren beim naechsten Start bedeutungslos.
function sitzungSchliessen(offen) {
  if (!offen) return null;
  const { versatz, gemeldet, zuletzt, ...rest } = offen;
  void versatz; void gemeldet; void zuletzt;
  return { ...rest, sekunden: Math.round(zahl(offen.sekunden)) };
}

// Eine Sitzung, die nichts hergibt, gehoert nicht in die Ablage. Zwei Sekunden
// beim Durchklicken sind kein Schauen, und tausend solcher Zeilen machen jede
// spaetere Auswertung langsamer und ungenauer.
function sitzungLohnt(sitzung) {
  return Boolean(sitzung) && (zahl(sitzung.sekunden) >= 5 || sitzung.abgeschlossen);
}

// --- Wer ist dieselbe Folge? -------------------------------------------------
//
// Bis 1.31.0 stand hier die Kennung des Favoriten. Auf einem Geraet ist das
// eindeutig, und mehr wurde nicht gebraucht: die Saetze kamen alle von hier.
//
// Seit die Geraete ihre Saetze austauschen, taugt sie nicht mehr. Derselbe
// Titel traegt auf jedem Geraet eine eigene Kennung - sie entsteht beim Anlegen
// des Favoriten und wird ausdruecklich nicht mitgeschickt. Zusammengelegt
// stuende dieselbe Folge deshalb zweimal da, und zwar ohne dass es auffiele:
// die Stundenzahl bliebe richtig, nur die Zahl der Folgen waere zu hoch.
//
// Also ueber den Titel. Er steht in jedem Satz, ist auf allen Geraeten derselbe
// und wird mit derselben Normalisierung geschluesselt wie ueberall sonst in
// ELFIX. Nebenbei raeumt das einen alten Fehler mit auf: wer eine Serie bei
// zwei Anbietern schaut, hatte zwei Favoriten - und damit doppelt so viele
// Folgen in der Bilanz.
//
// Der Rueckfall bleibt fuer Saetze ohne Titel: erst die Kennung des Favoriten,
// dann die Adresse.
// Ob eine Wiederholungs-Sitzung als "noch einmal gesehen" zaehlt.
//
// Gezaehlt wurde frueher jede Sitzung mit dem Merkmal - auch ein Hineinklicken
// von null Sekunden, ein Anspielen von zwei Minuten und dieselbe Folge, die
// nach einer Pause als zweite Sitzung weiterlief. An der echten Ablage stand
// so "Code Geass: 21x noch einmal gesehen" (7.12.2026): gemeint waren 21
// Sitzungen mit einzelnen Folgen, darunter eine leere und eine angespielte.
//
// Jetzt zaehlt ein Wiedersehen, wenn mindestens die Haelfte der Folge lief
// (ohne bekannte Laufzeit: zehn Minuten), und dieselbe Folge innerhalb von
// zwoelf Stunden nur einmal. Rekonstruierte Saetze kennen keine Zeit - sie
// beschreiben ein ganzes Ansehen und zaehlen.
const WIEDERHOLUNG_ABSTAND_MS = 12 * 60 * 60 * 1000;
function wiederholungZaehlt(sitzung, zeit, vorige) {
  if (Number.isFinite(vorige) && Math.abs(zeit - vorige) < WIEDERHOLUNG_ABSTAND_MS) return false;
  if (sitzung?.qualitaet === REKONSTRUIERT) return true;
  const laufzeit = zahl(sitzung?.laufzeit);
  const gesehen = zahl(sitzung?.sekunden);
  return laufzeit > 0 ? gesehen >= laufzeit * 0.5 : gesehen >= 600;
}

// "19 Folgen" bei einer Serie, "2x" bei einem Film. Bei einer Serie zaehlt
// jede Folge einzeln - "19x noch einmal gesehen" las sich wie neunzehnmal die
// ganze Serie.
function wiederholtText(eintrag) {
  const anzahl = zahl(eintrag?.wiederholungen);
  if (eintrag?.gattung === "film") return `${anzahl}×`;
  return `${anzahl} ${anzahl === 1 ? "Folge" : "Folgen"}`;
}

function folgenKennung(sitzung) {
  const schluessel = taste.titelSchluessel(sitzung?.titel);
  if (schluessel) return `${schluessel}|${zahl(sitzung?.season)}|${zahl(sitzung?.episode)}`;
  if (sitzung?.favoriteId) return `${sitzung.favoriteId}|${sitzung.season}|${sitzung.episode}`;
  return text(sitzung?.url);
}

// Und dasselbe fuer den ganzen Titel - fuer "abgeschlossene Titel", wo eine
// Serie einmal zaehlt und nicht je Geraet einmal.
function titelKennung(sitzung) {
  return taste.titelSchluessel(sitzung?.titel)
    || text(sitzung?.favoriteId)
    || text(sitzung?.titel)
    || text(sitzung?.url);
}

// Gemessen schlaegt rekonstruiert.
//
// Ein rekonstruierter Satz sagt "diese Folge lief an diesem Tag" und kennt
// keine Zeit; ein gemessener sagt dasselbe und weiss dazu, wie lange. Liegen
// beide zu derselben Folge vor, beschreiben sie dasselbe Ansehen - der
// rekonstruierte faellt weg.
//
// Vorkommen kann das erst, seit die Geraete ihre Saetze austauschen: das eine
// hat eine Folge gemessen, das andere sie beim Einrichten aus dem Verlauf
// nachgetragen, den es inzwischen ebenfalls hat.
function bereinigen(sitzungen) {
  const liste = Array.isArray(sitzungen) ? sitzungen : [];
  const gemessen = new Set();
  for (const sitzung of liste) {
    if (sitzung?.qualitaet === REKONSTRUIERT) continue;
    gemessen.add(folgenKennung(sitzung));
  }
  if (!gemessen.size) return liste;
  return liste.filter((sitzung) => sitzung?.qualitaet !== REKONSTRUIERT
    || !gemessen.has(folgenKennung(sitzung)));
}

// Saetze zusammenlegen. Eine abgeschlossene Sitzung aendert sich nie wieder -
// deshalb gewinnt hier nicht der neuere, sondern es bleibt schlicht der, der
// schon dasteht. Zwei Geraete koennen denselben Satz nicht verschieden wissen.
function vereinen(bestand, neue) {
  const liste = Array.isArray(bestand) ? [...bestand] : [];
  const bekannt = new Set(liste.map((sitzung) => text(sitzung?.id)));
  let dazu = 0;
  for (const sitzung of Array.isArray(neue) ? neue : []) {
    const id = text(sitzung?.id);
    if (!id || bekannt.has(id)) continue;
    bekannt.add(id);
    liste.push(sitzung);
    dazu += 1;
  }
  return { sitzungen: liste, dazu };
}

// --- Auswerten ---------------------------------------------------------------

function imZeitraum(sitzung, von, bis) {
  const zeit = Date.parse(sitzung?.begonnenAm || "");
  if (!Number.isFinite(zeit)) return false;
  if (Number.isFinite(von) && zeit < von) return false;
  if (Number.isFinite(bis) && zeit > bis) return false;
  return true;
}

// Aufeinanderfolgende Sitzungen zu einem Abend verketten. Gruppiert wird nach
// Zeit, nicht nach Titel: wer drei Folgen und danach einen Film schaut, hat
// einen Abend verbracht und nicht zwei.
function abende(sitzungen, luecke = SITZUNG_LUECKE_MS) {
  const sortiert = [...sitzungen].sort((links, rechts) =>
    Date.parse(links.begonnenAm) - Date.parse(rechts.begonnenAm));
  const gruppen = [];
  for (const sitzung of sortiert) {
    const beginn = Date.parse(sitzung.begonnenAm);
    // Nie vor dem Anfang: ein Satz mit verdrehten Zeitstempeln - aus einem
    // Absturz oder einer verstellten Systemuhr - wuerde sonst jede folgende
    // Sitzung aus der Gruppe werfen und den Abend in Einzelteile zerlegen.
    const ende = Math.max(beginn, Date.parse(sitzung.beendetAm) || beginn);
    const letzte = gruppen[gruppen.length - 1];
    if (letzte && beginn - letzte.ende <= luecke) {
      letzte.ende = Math.max(letzte.ende, ende);
      letzte.sekunden += zahl(sitzung.sekunden);
      letzte.teile += 1;
      continue;
    }
    gruppen.push({ beginn, ende, sekunden: zahl(sitzung.sekunden), teile: 1 });
  }
  return gruppen;
}

// Die laengste Folge aufeinanderliegender Tage. Ein Tag Pause beendet sie.
function strecke(tage) {
  const sortiert = [...new Set(tage)].sort();
  if (!sortiert.length) return { tage: 0, von: "", bis: "" };
  const alsZahl = (tag) => Math.floor(Date.parse(`${tag}T12:00:00`) / 86400000);
  let beste = { tage: 1, von: sortiert[0], bis: sortiert[0] };
  let laenge = 1;
  let start = sortiert[0];
  for (let i = 1; i < sortiert.length; i += 1) {
    if (alsZahl(sortiert[i]) - alsZahl(sortiert[i - 1]) === 1) laenge += 1;
    else { laenge = 1; start = sortiert[i]; }
    if (laenge > beste.tage) beste = { tage: laenge, von: start, bis: sortiert[i] };
  }
  return beste;
}

// Die Strecke, die bis heute reicht - null, wenn gestern und heute nichts lief.
function laufendeStrecke(tage, heute) {
  const gesetzt = new Set(tage);
  const alsZahl = (tag) => Math.floor(Date.parse(`${tag}T12:00:00`) / 86400000);
  const vomTag = (zahlwert) => {
    const datum = new Date(zahlwert * 86400000 + 43200000);
    return tagesschluessel(datum);
  };
  const heuteZahl = alsZahl(heute);
  let start = heuteZahl;
  if (!gesetzt.has(vomTag(heuteZahl))) {
    // Heute noch nichts: die Strecke darf trotzdem stehen, solange gestern
    // gelaufen ist. Sonst waere sie jeden Morgen weg.
    if (!gesetzt.has(vomTag(heuteZahl - 1))) return 0;
    start = heuteZahl - 1;
  }
  let laenge = 0;
  while (gesetzt.has(vomTag(start - laenge))) laenge += 1;
  return laenge;
}

// Zeit anteilig auf die Genres eines Titels verteilen.
//
// Ein Titel mit drei Genres und einer Stunde Wiedergabe ergibt dreimal zwanzig
// Minuten, nicht dreimal eine Stunde. Sonst summierte sich die Zeit ueber die
// Genres auf ein Vielfaches der tatsaechlich geschauten - eine Zahl, die
// niemand nachvollziehen kann und die mit jedem zusaetzlichen Genre waechst.
function genreAnteile(genres, sekunden) {
  const liste = (genres || []).filter((eintrag) => eintrag && eintrag.key);
  if (!liste.length) return [];
  const anteil = zahl(sekunden) / liste.length;
  return liste.map((genre) => ({ key: genre.key, label: genre.label || genre.key, sekunden: anteil }));
}

// Sortiert nach dem gefragten Wert - und wo der ueberall null ist, nach der
// Anzahl. Ohne diesen zweiten Schluessel faellt eine Liste aus uebernommenen
// Daten auf die alphabetische Reihenfolge zurueck, und ganz oben steht der
// Titel, der zufaellig mit einer Ziffer beginnt.
function bestenliste(karte, schluessel = "sekunden", grenze = 10) {
  return [...karte.values()]
    .sort((links, rechts) => (rechts[schluessel] - links[schluessel])
      || (zahl(rechts.folgen) - zahl(links.folgen))
      || (zahl(rechts.titel) - zahl(links.titel))
      || String(links.label || links.titel || "").localeCompare(String(rechts.label || rechts.titel || ""), "de"))
    .slice(0, grenze);
}

// Die eine Auswertung, aus der die Seite alles bezieht.
//
// `sitzungen` sind die gespeicherten Datensaetze, `titel` liefert zu einer
// Adresse, was die vorhandenen Caches ueber den Titel wissen - Genres, Poster,
// Kennungen. Nichts davon wird hier geholt: dieses Modul rechnet nur.
/**
 * Was von YouTube zu sagen ist - fuer sich, neben allem anderen.
 *
 * <p>Bewusst knapp und bewusst anders gezaehlt als der Rest. Bei einer Serie
 * fragt man nach Folgen und Staffeln; bei Videos fragt man, wie viele es waren
 * und wie lange sie zusammen liefen. Tage, Strecken, Genres und ein "Video des
 * Jahres" gibt es hier nicht - dazu gaeben die Daten nichts her, und eine Zahl
 * ohne Beleg gehoert nicht auf den Schirm.
 *
 * @return immer ein Objekt; ohne Videos steht dort null Zeit und eine leere
 *         Liste, damit die Anzeige nicht auf Sonderfaelle pruefen muss
 */
function videoAuswerten(sitzungen, titelInfo = () => ({})) {
  const liste = Array.isArray(sitzungen) ? sitzungen : [];
  const gemessene = liste.filter((sitzung) => sitzung?.qualitaet !== REKONSTRUIERT);
  const sekunden = gemessene.reduce((summe, sitzung) => summe + zahl(sitzung.sekunden), 0);
  const titel = new Map();
  const tage = new Set();
  for (const sitzung of liste) {
    const zeit = Date.parse(sitzung?.begonnenAm || "");
    if (Number.isFinite(zeit)) tage.add(tagesschluessel(new Date(zeit)));
    const info = titelInfo(sitzung) || {};
    const name = sitzung.titel || info.titel || sitzung.url;
    if (!name) continue;
    const stand = titel.get(name) || {
      titel: name,
      gattung: "youtube",
      anbieter: sitzung.anbieter,
      bild: info.bild || "",
      sekunden: 0,
      folgen: 0,
      wiederholungen: 0
    };
    stand.sekunden += zahl(sitzung.sekunden);
    // Bei einem Video ist "Folge" schlicht: einmal angesehen ist einmal.
    // Gezaehlt wird jede Sitzung, die keine Wiederholung ist - dieselbe Regel
    // wie oben, nur ohne Staffel und Folge, die es hier nicht gibt.
    if (sitzung.wiederholung) stand.wiederholungen += 1;
    else stand.folgen += 1;
    if (!stand.bild && info.bild) stand.bild = info.bild;
    titel.set(name, stand);
  }
  return {
    sekunden: Math.round(sekunden),
    videos: titel.size,
    sitzungen: liste.length,
    tage: tage.size,
    liste: bestenliste(titel, "sekunden", 5)
  };
}

// Der Titel-Nachschlag als Tabelle statt als Funktion.
//
// Am Rechner reicht `optionen.titel`: dort laeuft die Auswertung im selben
// Prozess wie die Favoriten, und eine Funktion ist die kuerzeste Verbindung.
// Android ruft dasselbe Modul ueber den Kern - und durch diese Bruecke geht
// JSON und keine Funktion. Ohne einen zweiten Weg hinein blieb `bild` dort
// bei jedem Titel leer, und der Jahresrueckblick stand auf dem Telefon und am
// Fernseher ohne ein einziges Bild da.
//
// Erwartet wird eine Liste von Eintraegen `{id, titel, bild, genres, jahr}` -
// also genau das, was ein Favorit ohnehin weiss. Geschluesselt wird hier und
// nicht beim Aufrufer: `taste.titelSchluessel` ist die eine Normalisierung,
// die ELFIX benutzt, und sie in Java ein zweites Mal aufzuschreiben waere die
// Sorte Unterschied, die erst an einem fehlenden Poster auffaellt.
function titelNachschlag(eintraege) {
  const nachTitel = new Map();
  const nachId = new Map();
  for (const eintrag of Array.isArray(eintraege) ? eintraege : []) {
    const stand = {
      genres: (Array.isArray(eintrag?.genres) ? eintrag.genres : [])
        .map((genre) => ({ key: text(genre?.key), label: text(genre?.label || genre?.key) }))
        .filter((genre) => genre.key),
      bild: text(eintrag?.bild),
      jahr: zahl(eintrag?.jahr),
      raum: text(eintrag?.raum)
    };
    const id = text(eintrag?.id);
    if (id && !nachId.has(id)) nachId.set(id, stand);
    const schluessel = taste.titelSchluessel(eintrag?.titel);
    // Der erste gewinnt nicht - der mit Bild gewinnt. Dieselbe Serie liegt bei
    // zwei Anbietern zweimal vor, und nur einer der beiden Favoriten hat ein
    // Poster geholt.
    if (schluessel && (!nachTitel.has(schluessel) || (stand.bild && !nachTitel.get(schluessel).bild))) {
      nachTitel.set(schluessel, stand);
    }
  }
  if (!nachTitel.size && !nachId.size) return null;
  // Der Titel zuerst, die Kennung des Favoriten danach: seit die Geraete ihre
  // Saetze austauschen, traegt eine Sitzung vom Rechner eine Kennung, die es
  // auf dem Telefon nicht gibt. Der Titel gilt auf beiden.
  return (sitzung) => {
    const ausTitel = nachTitel.get(taste.titelSchluessel(sitzung?.titel));
    const ausId = nachId.get(text(sitzung?.favoriteId));
    // Der Raum gehoert zum Eintrag, nicht zum Titel: denselben Titel gibt es
    // privat und je Runde einmal. Er kommt deshalb nur ueber die Kennung.
    const raum = text(sitzung?.raum) || ausId?.raum || "";
    if (ausTitel?.bild) return { ...ausTitel, raum };
    if (ausId?.bild) return { ...ausId, raum };
    return { ...(ausTitel || ausId || {}), raum };
  };
}

function auswerten(sitzungen, optionen = {}) {
  const von = Number.isFinite(optionen.von) ? optionen.von : Date.parse(optionen.von || "");
  const bis = Number.isFinite(optionen.bis) ? optionen.bis : Date.parse(optionen.bis || "");
  const heute = optionen.heute || tagesschluessel(new Date());
  const titelInfo = typeof optionen.titel === "function"
    ? optionen.titel
    : (titelNachschlag(optionen.titelKarte) || (() => ({})));

  // Bereinigt und nach Zeit sortiert, bevor irgendetwas gezaehlt wird.
  //
  // Die Sortierung ist keine Kosmetik: unten zaehlt die erste Sitzung einer
  // Folge, und seit die Saetze von mehreren Geraeten kommen, ist die
  // Reihenfolge in der Ablage die des Eintreffens - nicht die des Schauens. Ohne
  // diese Zeile haenge an ihr, welchem Tag eine Folge zugerechnet wird.
  const imZeitraumSortiert = bereinigen(sitzungen)
    .filter((sitzung) => imZeitraum(sitzung, von, bis))
    .sort((links, rechts) => Date.parse(links.begonnenAm) - Date.parse(rechts.begonnenAm));

  // YouTube zaehlt eigens und geht in nichts anderes ein.
  //
  // Ein Reaktionsvideo von einer Stunde ist keine Serienfolge. Solange beides
  // in einen Topf lief, verschob es alles: die Gesamtzeit, die Genres, die
  // Folgenzahl, den staerksten Tag, die Serie des Jahres. An der echten Ablage
  // waren es 2 von 224 Sitzungen - aber eine von siebzehn Stunden, also fast
  // sechs Prozent der gemessenen Zeit, und das Video stand in "Deine
  // meistgesehenen Serien".
  //
  // Herausgenommen wird deshalb vor jeder Zaehlung, nicht erst bei der
  // Anzeige. Was YouTube betrifft, steht danach unter `videos` fuer sich.
  const videositzungen = imZeitraumSortiert.filter(istVideoQuelle);
  const gewaehlt = imZeitraumSortiert.filter((sitzung) => !istVideoQuelle(sitzung));
  const gemessene = gewaehlt.filter((sitzung) => sitzung.qualitaet !== REKONSTRUIERT);

  const sekunden = gemessene.reduce((summe, sitzung) => summe + zahl(sitzung.sekunden), 0);
  const jeTag = new Map();
  const genres = new Map();
  const titel = new Map();
  const wochentage = new Map();
  const monate = new Map();
  const tageszeiten = new Map();
  const folgenSchluessel = new Set();
  const abgeschlosseneFolgen = new Set();
  // Abgeschlossene Titel je Gattung. Gezaehlt wird der Titel, nicht die Folge:
  // eine Serie mit zwoelf abgeschlossenen Folgen ist eine abgeschlossene Serie,
  // nicht zwoelf.
  const fertigeTitel = new Map();
  let wiederholungen = 0;
  // Wie viele *Titel* wiedergesehen wurden - nicht wie viele Folgen. Die
  // beiden Zahlen erzaehlen Verschiedenes: dreissig Wiederholungen koennen eine
  // durchgeschaute Lieblingsserie sein oder dreissig einzelne Folgen aus
  // dreissig Serien. Ohne die zweite Zahl ist die erste nicht zu lesen.
  const wiederholteTitel = new Set();
  // Wann eine Folge zuletzt als Wiederholung gezaehlt wurde. Eine Folge, die
  // ueber zwei Sitzungen lief (Pause, Neustart, Geraetewechsel), ist ein
  // einziges Wiedersehen und nicht zwei.
  const zuletztWiederholt = new Map();
  let gemeinsamSekunden = 0;
  const gemeinsamTitel = new Map();
  const raeume = new Set();
  const bingeJeTag = new Map();
  // Ansichten je Folge: ein Ansehen zaehlt ab der halben Laufzeit, dieselbe
  // Folge binnen zwoelf Stunden einmal (dieselbe Regel wie bei den
  // Wiederholungen). Daraus kommen die Lieblingsfolge, die Durchlaeufe einer
  // Staffel und der Film des Jahres.
  const zuletztGesehen = new Map();
  const ansichtenJeFolge = new Map();
  // Gemessene Zeit je Stunde des Tages, 0 bis 23.
  // Je Monat und Titel - fuer "Dein Jahr in Kapiteln".
  const monatTitel = new Map();
  const jeStunde = Array.from({ length: 24 }, (_, stunde) => ({ stunde, sekunden: 0, sitzungen: 0 }));

  // Welche Folgen schon gezaehlt wurden. Eine Folge zaehlt einmal - egal, ob sie
  // ueber zwei Sitzungen lief, ueber zwei Abende oder ueber zwei Geraete. Fuer
  // die Gesamtzahl galt das immer; die Zahlen je Tag, Wochentag, Monat und
  // Titel zaehlten dagegen Sitzungen. Auf einem Geraet fiel der Unterschied
  // kaum auf. Wer eine Folge auf dem Rechner anfaengt und auf dem Laptop zu
  // Ende sieht, haette sie dort sonst zweimal stehen.
  const gezaehlt = new Set();

  for (const sitzung of gewaehlt) {
    const zeit = Date.parse(sitzung.begonnenAm);
    const tag = tagesschluessel(new Date(zeit));
    const eigene = zahl(sitzung.sekunden);
    const kennung = folgenKennung(sitzung);
    // Neu ist eine Folge beim ersten Mal. Eine Wiederholung ist nie neu - sie
    // wird eigens gezaehlt.
    const neueFolge = !sitzung.wiederholung && !gezaehlt.has(kennung);
    if (neueFolge) gezaehlt.add(kennung);
    const stand = jeTag.get(tag) || { tag, sekunden: 0, sitzungen: 0, folgen: 0 };
    stand.sekunden += eigene;
    stand.sitzungen += 1;
    jeTag.set(tag, stand);

    // Wochentag und Monat tragen beides: gemessene Zeit und Anzahl. Ohne die
    // Anzahl waeren beide Angaben aus uebernommenen Daten immer null - und ein
    // "aktivster Wochentag: Sonntag, 0 Minuten" ist keine Aussage, sondern ein
    // Artefakt.
    const wochentag = new Date(zeit).getDay();
    const wStand = wochentage.get(wochentag) || { tag: wochentag, sekunden: 0, folgen: 0 };
    wStand.sekunden += eigene;
    wStand.folgen += neueFolge ? 1 : 0;
    wochentage.set(wochentag, wStand);
    // Tageszeit: nach dem Beginn der Sitzung. Die Grenzen stehen fest und
    // ausdruecklich im Code, damit "Nachteule" eine Definition hat und keine
    // Stimmung ist: 22 bis 4 Uhr.
    const stunde = new Date(zeit).getHours();
    jeStunde[stunde].sekunden += eigene;
    jeStunde[stunde].sitzungen += 1;
    const fach = stunde >= 22 || stunde < 4 ? "nacht"
      : stunde < 12 ? "morgen"
        : stunde < 18 ? "nachmittag" : "abend";
    const tStand = tageszeiten.get(fach) || { fach, sekunden: 0, folgen: 0 };
    tStand.sekunden += eigene;
    tStand.folgen += neueFolge ? 1 : 0;
    tageszeiten.set(fach, tStand);

    const monat = tag.slice(0, 7);
    const mStand = monate.get(monat) || { monat, sekunden: 0, folgen: 0 };
    mStand.sekunden += eigene;
    mStand.folgen += neueFolge ? 1 : 0;
    monate.set(monat, mStand);

    // Ein zweites Anschauen ist keine zweite Folge, sondern eine Wiederholung -
    // sonst stuenden am Ende mehr Folgen da, als es gibt.
    const wiederholtGezaehlt = sitzung.wiederholung
      && wiederholungZaehlt(sitzung, zeit, zuletztWiederholt.get(kennung));
    if (sitzung.wiederholung) {
      if (wiederholtGezaehlt) {
        zuletztWiederholt.set(kennung, zeit);
        wiederholungen += 1;
        const wiederholt = titelKennung(sitzung);
        if (wiederholt) wiederholteTitel.add(wiederholt);
      }
    } else {
      folgenSchluessel.add(kennung);
    }
    if (sitzung.abgeschlossen && !sitzung.wiederholung) {
      abgeschlosseneFolgen.add(kennung);
      // Nicht "titel" nennen: so heisst zwei Zeilen weiter die Sammlung der
      // Titelstaende, und ein Schatten darauf laedt zu einem Fehler ein, den
      // niemand sieht.
      const titelId = titelKennung(sitzung);
      if (titelId) fertigeTitel.set(titelId, sitzung.gattung || "serie");
    }
    stand.folgen = stand.folgen + (neueFolge ? 1 : 0);

    const info = titelInfo(sitzung) || {};
    const name = sitzung.titel || info.titel || sitzung.url;
    const titelStand = titel.get(name) || {
      titel: name,
      gattung: sitzung.gattung,
      anbieter: sitzung.anbieter,
      bild: info.bild || "",
      sekunden: 0,
      folgen: 0,
      wiederholungen: 0
    };
    titelStand.sekunden += eigene;
    titelStand.folgen += neueFolge ? 1 : 0;
    titelStand.wiederholungen += wiederholtGezaehlt ? 1 : 0;
    if (!titelStand.bild && info.bild) titelStand.bild = info.bild;
    const imMonat = monatTitel.get(monat) || new Map();
    const mt = imMonat.get(name) || { titel: name, gattung: sitzung.gattung, bild: info.bild || "", sekunden: 0, folgen: 0 };
    mt.sekunden += eigene;
    mt.folgen += neueFolge ? 1 : 0;
    if (!mt.bild && info.bild) mt.bild = info.bild;
    imMonat.set(name, mt);
    monatTitel.set(monat, imMonat);
    const angesehen = wiederholungZaehlt(sitzung, zeit, zuletztGesehen.get(kennung));
    if (angesehen) {
      zuletztGesehen.set(kennung, zeit);
      titelStand.ansichten = zahl(titelStand.ansichten) + 1;
      const folge = ansichtenJeFolge.get(kennung) || {
        titel: name, gattung: sitzung.gattung, bild: info.bild || "",
        season: zahl(sitzung.season), episode: zahl(sitzung.episode), ansichten: 0
      };
      folge.ansichten += 1;
      if (!folge.bild && info.bild) folge.bild = info.bild;
      ansichtenJeFolge.set(kennung, folge);
    }
    titel.set(name, titelStand);

    // Gemeinsam: Sitzungen an einem Eintrag, der zu einem Watchparty-Raum
    // gehoert. An der echten Ablage waren das 100 von 270 Stunden des Jahres
    // (7.12.2026) - und der Rueckblick sagte dazu kein Wort.
    if (info.raum) {
      gemeinsamSekunden += eigene;
      raeume.add(info.raum);
      const g = gemeinsamTitel.get(name) || { titel: name, gattung: sitzung.gattung, bild: info.bild || "", sekunden: 0, raum: info.raum };
      g.sekunden += eigene;
      if (!g.bild && info.bild) g.bild = info.bild;
      gemeinsamTitel.set(name, g);
    }
    // Rekordtag je Titel: verschiedene neue Folgen desselben Titels an einem
    // Tag. Nicht der Marathon (der zaehlt Folgen ohne Unterbrechung, ueber
    // Titel hinweg) - hier geht es um "16 Folgen Death Note an einem Tag".
    if (!sitzung.wiederholung) {
      const tagTitel = `${tag}|${name}`;
      const folgenAmTag = bingeJeTag.get(tagTitel) || { titel: name, tag, gattung: sitzung.gattung, bild: info.bild || "", folgen: new Set() };
      folgenAmTag.folgen.add(kennung);
      if (!folgenAmTag.bild && info.bild) folgenAmTag.bild = info.bild;
      bingeJeTag.set(tagTitel, folgenAmTag);
    }

    for (const anteil of genreAnteile(info.genres, eigene)) {
      const genreStand = genres.get(anteil.key)
        || { key: anteil.key, label: anteil.label, sekunden: 0, titel: new Set() };
      genreStand.sekunden += anteil.sekunden;
      genreStand.titel.add(name);
      genres.set(anteil.key, genreStand);
    }
  }

  // Schautage: Tage, an denen wirklich geschaut wurde. Ein Tag, an dem ELFIX
  // nur offen stand, ist keiner - solche Ereignisse kommen hier gar nicht an.
  //
  // Die Zeitschwelle greift nur, wo Zeit gemessen wurde. Aus uebernommenen
  // Altdaten ist bekannt, DASS an einem Tag eine Folge lief, nicht wie lange;
  // diese Tage an einer Sekundenschwelle scheitern zu lassen hiesse, eine
  // ganze Vorgeschichte zu verlieren, die tatsaechlich stattgefunden hat.
  const schautage = [...jeTag.values()]
    .filter((stand) => stand.sekunden >= SCHAUTAG_SEKUNDEN
      || (stand.sekunden === 0 && stand.folgen > 0))
    .map((stand) => stand.tag)
    .sort();

  // Fuer die Sitzungsdauer zaehlt nur Gemessenes - ohne Zeit gibt es keine
  // Sitzungslaenge. Fuer den Marathon dagegen zaehlt jede Sitzung: wie viele
  // Folgen an einem Stueck liefen, weiss man auch ohne Uhr.
  const bloecke = abende(gemessene);
  const alleBloecke = abende(gewaehlt);
  const marathon = alleBloecke.reduce((beste, block) =>
    (!beste || block.teile > beste.teile ? block : beste), null);
  const laengster = bloecke.reduce((beste, block) =>
    (!beste || block.sekunden > beste.sekunden ? block : beste), null);
  const bestesTag = [...jeTag.values()]
    .sort((links, rechts) => (rechts.sekunden - links.sekunden)
      || (rechts.folgen - links.folgen) || links.tag.localeCompare(rechts.tag))[0] || null;

  // Schon oben sortiert.
  const nachZeit = gewaehlt;

  const ergebnis = {
    // Der Zeitraum, den die Zahlen wirklich abdecken - nicht der angefragte.
    von: nachZeit[0]?.begonnenAm || "",
    bis: nachZeit[nachZeit.length - 1]?.beendetAm || "",
    sitzungen: gewaehlt.length,

    // Wiedergabezeit steht nur, wenn sie gemessen wurde. `sekundenBekannt`
    // sagt, fuer wie viele Sitzungen das gilt - ohne diese Zahl waere die
    // Stundenangabe eine Behauptung ueber alles.
    sekunden: Math.round(sekunden),
    sekundenBekannt: gemessene.length,
    sekundenGesamt: gewaehlt.length,

    folgen: folgenSchluessel.size,
    folgenAbgeschlossen: abgeschlosseneFolgen.size,
    abschluesse: {
      gesamt: fertigeTitel.size,
      serie: [...fertigeTitel.values()].filter((art) => art === "serie").length,
      film: [...fertigeTitel.values()].filter((art) => art === "film").length,
      anime: [...fertigeTitel.values()].filter((art) => art === "anime").length
    },
    wiederholungen,
    wiederholteTitel: wiederholteTitel.size,

    tage: schautage.length,
    strecke: strecke(schautage),
    laufendeStrecke: laufendeStrecke(schautage, heute),
    aktivsterTag: bestesTag,
    // Sortiert nach dem, was bekannt ist: gibt es gemessene Zeit, entscheidet
    // sie; sonst die Anzahl der Folgen.
    aktivsterWochentag: [...wochentage.values()]
      .sort((links, rechts) => (rechts.sekunden - links.sekunden)
        || (rechts.folgen - links.folgen) || (links.tag - rechts.tag))[0] || null,
    aktivsterMonat: [...monate.values()]
      .sort((links, rechts) => (rechts.sekunden - links.sekunden)
        || (rechts.folgen - links.folgen) || links.monat.localeCompare(rechts.monat))[0] || null,

    // Der erste und der letzte Titel des Zeitraums - fuer den Anfang und das
    // Ende der Geschichte.
    erster: nachZeit[0]
      ? { titel: nachZeit[0].titel, wann: nachZeit[0].begonnenAm, gattung: nachZeit[0].gattung,
        bild: (titelInfo(nachZeit[0]) || {}).bild || "" }
      : null,
    letzter: nachZeit.length
      ? { titel: nachZeit[nachZeit.length - 1].titel, wann: nachZeit[nachZeit.length - 1].begonnenAm,
        gattung: nachZeit[nachZeit.length - 1].gattung,
        bild: (titelInfo(nachZeit[nachZeit.length - 1]) || {}).bild || "" }
      : null,
    tageszeiten: [...tageszeiten.values()],
    monate: [...monate.values()].sort((links, rechts) => links.monat.localeCompare(rechts.monat)),
    marathon: marathon && marathon.teile > 1 ? marathon.teile : 0,
    // Zeit in Watchparty-Raeumen. Nur gemessene Sekunden - ohne Uhr gibt es
    // keinen Anteil, und ohne Anteil keine Karte.
    gemeinsam: {
      sekunden: Math.round(gemeinsamSekunden),
      raeume: [...raeume].sort(),
      titel: [...gemeinsamTitel.values()]
        .sort((links, rechts) => rechts.sekunden - links.sekunden)
        .slice(0, 3)
        .map((eintrag) => ({ ...eintrag, sekunden: Math.round(eintrag.sekunden) }))
    },
    bingeRekord: bingeRekordAus(bingeJeTag),
    lieblingsfolge: lieblingsfolgeAus(ansichtenJeFolge),
    durchlauf: durchlaufAus(ansichtenJeFolge),
    stunden: jeStunde.map((eintrag) => ({ ...eintrag, sekunden: Math.round(eintrag.sekunden) })),
    // Alle Titel mit Bild, nach Zeit - fuer die Posterwand.
    posterwand: [...titel.values()].filter((eintrag) => eintrag.bild)
      .sort((links, rechts) => rechts.sekunden - links.sekunden || zahl(rechts.folgen) - zahl(links.folgen))
      .slice(0, 40).map((eintrag) => ({ titel: eintrag.titel, bild: eintrag.bild })),
    filmDesJahres: filmDesJahresAus(titel),
    kapitel: kapitelAus(monatTitel),
    // Wie viele verschiedene Titel ueberhaupt liefen.
    welten: titel.size,

    laengsteSitzung: laengster ? Math.round(laengster.sekunden) : 0,
    sitzungsschnitt: bloecke.length ? Math.round(sekunden / bloecke.length) : 0,
    folgenJeTag: schautage.length
      ? Math.round((folgenSchluessel.size / schautage.length) * 10) / 10
      : 0,

    genres: bestenliste(new Map([...genres].map(([key, wert]) =>
      [key, { ...wert, titel: wert.titel.size, sekunden: Math.round(wert.sekunden) }])), "sekunden", 8),
    titel: bestenliste(titel, "sekunden", 10),
    serien: bestenliste(new Map([...titel].filter(([, wert]) => wert.gattung !== "film")), "sekunden", 5),
    filme: bestenliste(new Map([...titel].filter(([, wert]) => wert.gattung === "film")), "sekunden", 5),
    videos: videoAuswerten(videositzungen, titelInfo),
    wiederholteste: bestenliste(titel, "wiederholungen", 3).filter((eintrag) => eintrag.wiederholungen > 0)
      .map((eintrag) => ({ ...eintrag, wiederholtText: wiederholtText(eintrag) })),
    verlauf: [...jeTag.values()].sort((links, rechts) => links.tag.localeCompare(rechts.tag))
  };
  ergebnis.typ = zuschauerTyp(ergebnis);
  return ergebnis;
}

// Dein Jahr in Kapiteln: je Monat der Titel mit der meisten Zeit (ohne Zeit:
// die meisten Folgen), aufeinanderfolgende Monate mit demselben Titel zu einem
// Kapitel zusammengezogen. Erst ab zwei Kapiteln - ein Kapitel ist kein Buch.
function kapitelAus(monatTitel) {
  const kapitel = [];
  for (const monat of [...monatTitel.keys()].sort()) {
    const sieger = [...monatTitel.get(monat).values()]
      .sort((a, b) => b.sekunden - a.sekunden || b.folgen - a.folgen)[0];
    if (!sieger || (!sieger.sekunden && !sieger.folgen)) continue;
    const letztes = kapitel[kapitel.length - 1];
    if (letztes && letztes.titel === sieger.titel) {
      letztes.bis = monat;
      letztes.sekunden += Math.round(sieger.sekunden);
      continue;
    }
    kapitel.push({ titel: sieger.titel, bild: sieger.bild, gattung: sieger.gattung, von: monat, bis: monat, sekunden: Math.round(sieger.sekunden) });
  }
  return kapitel.length >= 2 ? kapitel : [];
}

// Die Folge, die am oeftesten lief - erst ab drei Ansichten: zweimal ist
// noch keine Lieblingsfolge. Filme zaehlen hier nicht, sie haben keine Folge.
function lieblingsfolgeAus(jeFolge) {
  let beste = null;
  for (const folge of jeFolge.values()) {
    if (!folge.episode || folge.gattung === "film") continue;
    if (!beste || folge.ansichten > beste.ansichten) beste = folge;
  }
  return beste && beste.ansichten >= 3 ? { ...beste } : null;
}

// Eine Staffel komplett mehrfach gesehen: jede Folge von 1 bis zur hoechsten
// gesehenen wenigstens so oft. Erst ab sechs Folgen und zwei Durchlaeufen -
// "Staffel 1 einmal gesehen" ist kein Rekord, und wer eine Folge ausliess, hat
// die Staffel nicht zweimal gesehen.
function durchlaufAus(jeFolge) {
  const staffeln = new Map();
  for (const folge of jeFolge.values()) {
    if (!folge.episode || folge.gattung === "film") continue;
    const schluessel = `${folge.titel}|${folge.season}`;
    const stand = staffeln.get(schluessel) || { titel: folge.titel, season: folge.season, bild: folge.bild, folgen: new Map() };
    stand.folgen.set(folge.episode, folge.ansichten);
    if (!stand.bild && folge.bild) stand.bild = folge.bild;
    staffeln.set(schluessel, stand);
  }
  let beste = null;
  for (const stand of staffeln.values()) {
    const hoechste = Math.max(...stand.folgen.keys());
    if (hoechste < 6) continue;
    let mal = Infinity;
    for (let folge = 1; folge <= hoechste; folge += 1) mal = Math.min(mal, stand.folgen.get(folge) || 0);
    if (mal >= 2 && (!beste || mal > beste.mal || (mal === beste.mal && hoechste > beste.folgen))) {
      beste = { titel: stand.titel, season: stand.season, bild: stand.bild, folgen: hoechste, mal };
    }
  }
  return beste;
}

// Der Film des Jahres ist der, der am oeftesten lief. Bis 2.0.87 war es der mit
// den meisten Minuten - und weil 2026 jeder Film genau einmal lief, gewann
// schlicht der laengste ("random", gemeldet am 7.12.2026). Liegen mehrere
// gleichauf, gibt es keinen Sieger: dann null, und der Rueckblick zeigt die
// Filme als Liste statt einen auszuwuerfeln.
function filmDesJahresAus(titel) {
  const filme = [...titel.values()].filter((eintrag) => eintrag.gattung === "film" && zahl(eintrag.ansichten) > 0)
    .sort((links, rechts) => zahl(rechts.ansichten) - zahl(links.ansichten));
  if (!filme.length) return null;
  if (filme.length > 1 && zahl(filme[0].ansichten) === zahl(filme[1].ansichten)) return null;
  return { ...filme[0] };
}

// Der Rekordtag je Titel, aus den gesammelten Folgen je Tag und Titel. Erst ab
// drei Folgen - zwei Folgen an einem Abend sind kein Rekord, sondern ein Abend.
function bingeRekordAus(jeTag) {
  let beste = null;
  for (const stand of jeTag.values()) {
    const folgen = stand.folgen.size;
    if (!beste || folgen > beste.folgen || (folgen === beste.folgen && stand.tag < beste.tag)) {
      beste = { titel: stand.titel, tag: stand.tag, gattung: stand.gattung, bild: stand.bild, folgen };
    }
  }
  return beste && beste.folgen >= 3 ? beste : null;
}

/*
 * Der Schau-Typ - eine Zeile, die das Jahr zusammenfasst.
 *
 * Jeder Typ hat eine feste Schwelle aus den Zahlen, die der Rueckblick ohnehin
 * zeigt. Gewaehlt wird der, dessen Wert seine Schwelle am weitesten
 * uebertrifft; reicht keiner, gibt es keinen Typ und keine Karte. Keine
 * Zufallsauswahl und keine Schmeichelei: der Satz darunter nennt die Zahl,
 * aus der der Typ folgt.
 */
const ZUSCHAUER_TYPEN = [
  { typ: "nachteule", name: "Nachteule", schwelle: 0.4,
    wert: (d) => anteilNacht(d),
    satz: (d) => `${Math.round(anteilNacht(d) * 100)} % deiner Zeit lagen zwischen 22 und 4 Uhr.` },
  { typ: "marathon", name: "Marathon-Modus", schwelle: 10,
    wert: (d) => d.bingeRekord?.folgen || 0,
    satz: (d) => `Dein Rekord: ${d.bingeRekord.folgen} Folgen ${d.bingeRekord.titel} an einem Tag.` },
  { typ: "gesellig", name: "Watchparty-Herz", schwelle: 0.3,
    wert: (d) => (d.sekunden > 0 ? (d.gemeinsam?.sekunden || 0) / d.sekunden : 0),
    satz: (d) => `${Math.round(((d.gemeinsam?.sekunden || 0) / d.sekunden) * 100)} % deiner Zeit hast du gemeinsam geschaut.` },
  { typ: "treue", name: "Eine große Liebe", schwelle: 0.4,
    wert: (d) => (d.sekunden > 0 && d.serien?.[0] ? d.serien[0].sekunden / d.sekunden : 0),
    satz: (d) => `${Math.round((d.serien[0].sekunden / d.sekunden) * 100)} % deiner Zeit gehörten ${d.serien[0].titel}.` },
  { typ: "entdecker", name: "Auf Entdeckungsreise", schwelle: 40,
    wert: (d) => d.welten || 0,
    satz: (d) => `${d.welten} verschiedene Titel in einem Jahr.` },
  { typ: "nostalgie", name: "Nostalgie-Modus", schwelle: 5,
    wert: (d) => d.wiederholteTitel || 0,
    satz: (d) => `Zu ${d.wiederholteTitel} Titeln bist du zurückgekehrt.` },
  { typ: "gewohnheit", name: "Jeden Abend dabei", schwelle: 14,
    wert: (d) => d.strecke?.tage || 0,
    satz: (d) => `${d.strecke.tage} Tage am Stück geschaut.` }
];

function anteilNacht(d) {
  const faecher = Array.isArray(d.tageszeiten) ? d.tageszeiten : [];
  const summe = faecher.reduce((a, f) => a + zahl(f.sekunden), 0);
  const nacht = faecher.find((f) => f.fach === "nacht");
  // Unter zehn Stunden gemessener Zeit sagt eine Verteilung nichts.
  return summe >= 36000 && nacht ? zahl(nacht.sekunden) / summe : 0;
}

function zuschauerTyp(daten) {
  let beste = null;
  for (const art of ZUSCHAUER_TYPEN) {
    const wert = art.wert(daten);
    const staerke = wert / art.schwelle;
    if (staerke >= 1 && (!beste || staerke > beste.staerke)) beste = { art, staerke };
  }
  if (!beste) return null;
  return { typ: beste.art.typ, name: beste.art.name, satz: beste.art.satz(daten) };
}

/* ======================================================================
 * ELFIX Wrapped: wann er sich von selbst zeigt
 * ====================================================================== */

/**
 * Das Fenster, in dem der Jahresrueckblick faellig ist.
 *
 * <p>Vom 1. Dezember bis zum 6. Januar. Der Januar gehoert dazu, weil sonst
 * jeder leer ausgeht, der ELFIX im Dezember nicht oeffnet; in diesen Tagen
 * zeigt es dann das vergangene Jahr.
 */
const WRAPPED_VON = { monat: 11, tag: 1 };
const WRAPPED_BIS = { monat: 0, tag: 6 };

/**
 * Unter diesen Grenzen gibt es nichts zu feiern.
 *
 * <p>Wer ELFIX am 20. Dezember installiert, soll keinen Jahresrueckblick ueber
 * vier Folgen bekommen - aufrufen kann er ihn trotzdem, er draengt sich nur
 * nicht auf.
 */
const WRAPPED_MIN_FOLGEN = 10;
const WRAPPED_MIN_TAGE = 3;

/**
 * Welches Jahr gerade an der Reihe ist - oder 0 ausserhalb des Fensters.
 *
 * <p>Null und nicht {@code null}: die Antwort reist ueber den Kern nach Java,
 * und dort ist eine Zahl leichter zu lesen als ein fehlender Wert.
 *
 * @param jetzt ein Zeitstempel oder ein Datum; ohne Angabe die Uhr des Geraets
 */
function wrappedJahrFuer(jetzt = Date.now()) {
  const zeit = jetzt instanceof Date ? jetzt : new Date(Number(jetzt) || Date.now());
  if (!Number.isFinite(zeit.getTime())) return 0;
  const monat = zeit.getMonth();
  const tag = zeit.getDate();
  if (monat === WRAPPED_VON.monat && tag >= WRAPPED_VON.tag) return zeit.getFullYear();
  if (monat === WRAPPED_BIS.monat && tag <= WRAPPED_BIS.tag) return zeit.getFullYear() - 1;
  return 0;
}

/**
 * Ob und wie der Jahresrueckblick ansteht.
 *
 * <p>Drei Antworten, die nicht dasselbe sind:
 *
 * <ul>
 *   <li>{@code genug} - es gibt ueberhaupt etwas zu erzaehlen.
 *   <li>{@code saison} - es ist Dezember <em>und</em> es gibt genug. Daran
 *       haengt, ob der Weg dorthin von selbst dasteht; das bleibt auch stehen,
 *       nachdem man den Rueckblick angesehen hat - ein Eintrag, der mitten in
 *       der Saison verschwindet, ist einer, den man sucht.
 *   <li>{@code faellig} - dasselbe, aber noch nicht gesehen. Nur das ist ein
 *       Grund, ihn jemandem vor die Nase zu setzen.
 * </ul>
 *
 * <p>Rein gerechnet, ohne Ablage: die Zahlen kommen von {@link auswerten}, das
 * gesehene Jahr aus den Einstellungen des Aufrufers. So gilt die Regel am
 * Rechner und am Fernseher gleichermassen - und zwar genau einmal
 * aufgeschrieben.
 *
 * @param daten    die Auswertung des Jahres ({@code folgen}, {@code tage})
 * @param optionen {jahrWunsch, gesehenJahr, jetzt}
 */
function wrappedLage(daten, optionen = {}) {
  const imFenster = wrappedJahrFuer(optionen.jetzt);
  // Auf Wunsch jedes Jahr - der Knopf im Rueckblick soll auch im Juli gehen.
  const jahr = Number(optionen.jahrWunsch) || imFenster;
  if (!jahr) return { jahr: 0, imFenster: 0, genug: false, saison: false, faellig: false };
  const genug = Number(daten?.folgen) >= WRAPPED_MIN_FOLGEN
    && Number(daten?.tage) >= WRAPPED_MIN_TAGE;
  const saison = Boolean(imFenster) && imFenster === jahr && genug;
  return {
    jahr,
    imFenster,
    genug,
    saison,
    faellig: saison && Number(optionen.gesehenJahr) !== jahr
  };
}

/**
 * Die Karten des Jahresrueckblicks, in ihrer natuerlichen Reihenfolge.
 *
 * <p>Eine feste Liste und keine, die aus den Daten entsteht - daran haengt,
 * dass die Reihenfolge eines Jahres stabil bleibt. Wuerde nur das gemischt,
 * was gerade vorhanden ist, saehe der Rueckblick nach jeder neuen Folge anders
 * aus: eine Karte mehr im Topf, und Fisher-Yates wirft alles neu. So wird
 * einmal die ganze Liste gemischt und erst danach auf das gekuerzt, was es
 * wirklich gibt - eine Karte, die im Laufe des Jahres dazukommt, setzt sich an
 * ihren Platz, statt alles zu verschieben.
 */
const WRAPPED_KARTEN = [
  "auftakt", "zeit", "folgen",
  "serien", "filme", "anime", "top-serie", "top-film",
  "genre", "mix", "streak", "wochentag", "rekordtag", "session",
  "tageszeit", "rewatch", "monat", "erster", "letzter", "fakten",
  "gemeinsam", "binge", "typ", "lieblingsfolge", "durchlauf", "stunde",
  "posterwand", "kapitel", "countdown", "kassenbon", "sammelkarte",
  "finale"
];

/**
 * Was immer an derselben Stelle steht.
 *
 * <p>Der Auftakt eroeffnet, das Finale schliesst - das ist keine Karte unter
 * anderen, sondern der Rahmen. Und Zeit und Folgen stehen gleich danach, weil
 * sie den Massstab setzen: ein Rueckblick, der mit "Montag war dein Tag"
 * anfaengt, bevor er gesagt hat, wie viel ueberhaupt lief, erzaehlt die
 * Pointe vor dem Witz.
 */
const WRAPPED_KOPF = ["auftakt", "zeit", "folgen"];
// Der Schau-Typ steht direkt vor dem Finale: er ist die Pointe, die aus allen
// Zahlen davor folgt, und gehoert deshalb nicht in die Mischung.
const WRAPPED_SCHLUSS = ["typ", "sammelkarte", "kassenbon", "finale"];

/**
 * Die zwei Karten, die nie wegfallen duerfen.
 *
 * <p>Sie sind der Grund, warum jemand den Rueckblick ueberhaupt aufmacht. Alles
 * andere ist schoen; "deine Serie des Jahres" ist die Frage.
 */
const WRAPPED_GESETZT = ["top-serie", "top-film"];

/**
 * So viele Kuer-Karten hoechstens.
 *
 * <p>Der eigentliche Punkt der ganzen Uebung: ohne eine Grenze zeigte jedes
 * Jahr alles, was da ist, und zwei Jahre nebeneinander waeren dieselbe Folge
 * in derselben Reihenfolge. Mit ihr sieht 2027 anders aus als 2026, ohne dass
 * eine einzige Zahl anders waere.
 *
 * <p>Wer wenig hat, verliert dadurch nichts - gekuerzt wird nur, wo mehr
 * Kandidaten da sind als Plaetze. Und nichts geht verloren: die vollstaendigen
 * Zahlen stehen weiterhin auf der Statistikseite, die genau dafuer da ist.
 */
const WRAPPED_KUER_MAX = 13;

/**
 * Ein Zufall, der jedes Jahr ein anderer und innerhalb eines Jahres immer
 * derselbe ist.
 *
 * <p>Beides gehoert zusammen. Waere er wirklich zufaellig, saehe der Rueckblick
 * bei jedem Oeffnen anders aus - man koennte niemandem etwas zeigen, das man
 * gerade gesehen hat. Waere er es gar nicht, saehe jedes Jahr gleich aus.
 * Gesaet wird deshalb aus der Jahreszahl und sonst nichts.
 *
 * <p>Mulberry32, weil es kurz ist und ueberall dasselbe herausbekommt. Auf die
 * Guete kommt es hier nicht an - es soll mischen, nicht verschluesseln.
 */
function wrappedMischer(saat) {
  let zustand = (Number(saat) || 0) >>> 0;
  return () => {
    zustand = (zustand + 0x6d2b79f5) >>> 0;
    let t = zustand;
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
    t = (t ^ (t + Math.imul(t ^ (t >>> 7), t | 61))) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * In welcher Reihenfolge der Jahresrueckblick seine Karten zeigt.
 *
 * <p>Bis hierher gab es keine: beide Geraete bauten ihre Karten in der
 * Reihenfolge, in der sie im Quelltext stehen. Damit sah 2027 aus wie 2026 und
 * 2026 wie 2025 - dieselben Karten, dieselbe Folge, nur andere Zahlen darauf.
 * Ein Jahresrueckblick, den man schon kennt, bevor man ihn aufmacht.
 *
 * <p>Der Rahmen bleibt: Auftakt vorn, dann Zeit und Folgen, Finale hinten.
 * Dazwischen wird gemischt - mit der Jahreszahl als Saat, also jedes Jahr
 * anders und innerhalb eines Jahres immer gleich. Und es wird gekuerzt, denn
 * darin liegt der Unterschied: acht von dreizehn moeglichen Karten sind eine
 * Auswahl, dreizehn von dreizehn sind eine Liste.
 *
 * <p>Gerechnet wird hier nichts und behauptet erst recht nichts. Diese Funktion
 * bekommt die Schluessel der Karten, die es zu diesem Jahr wirklich gibt, und
 * gibt eine Teilmenge davon zurueck - sie kann nichts erfinden, was die Daten
 * nicht hergeben.
 *
 * @param vorhanden die Schluessel der baubaren Karten, in beliebiger Folge
 * @param jahr      die Jahreszahl - sie ist die Saat
 * @param optionen  {hoechstens} nur fuer die Pruefungen
 * @return dieselben Schluessel, geordnet und gekuerzt
 */
function wrappedReihenfolge(vorhanden, jahr, optionen = {}) {
  const da = new Set((Array.isArray(vorhanden) ? vorhanden : []).map(text).filter(Boolean));
  if (!da.size) return [];
  const grenze = Number.isFinite(optionen.hoechstens) ? optionen.hoechstens : WRAPPED_KUER_MAX;

  const kopf = WRAPPED_KOPF.filter((karte) => da.has(karte));
  const schluss = WRAPPED_SCHLUSS.filter((karte) => da.has(karte));
  const fest = new Set([...WRAPPED_KOPF, ...WRAPPED_SCHLUSS]);

  // Gemischt wird die ganze Liste, nicht das Vorhandene - siehe WRAPPED_KARTEN.
  const topf = WRAPPED_KARTEN.filter((karte) => !fest.has(karte));
  const wuerfel = wrappedMischer(Number(jahr) || 0);
  for (let i = topf.length - 1; i > 0; i -= 1) {
    const j = Math.floor(wuerfel() * (i + 1));
    [topf[i], topf[j]] = [topf[j], topf[i]];
  }

  const kuer = topf.filter((karte) => da.has(karte));
  const gewaehlt = kuer.slice(0, Math.max(0, grenze));
  // Was gesetzt ist, faellt auch dann nicht weg, wenn das Mischen es nach
  // hinten geworfen hat: es verdraengt die letzte Karte, die nicht gesetzt ist.
  for (const karte of WRAPPED_GESETZT) {
    if (!da.has(karte) || gewaehlt.includes(karte)) continue;
    const raus = gewaehlt.map((k) => WRAPPED_GESETZT.includes(k)).lastIndexOf(false);
    if (raus < 0) gewaehlt.push(karte);
    else gewaehlt[raus] = karte;
  }
  // Nach dem Tausch steht die gesetzte Karte an einer beliebigen Stelle - die
  // Reihenfolge des Mischens gilt weiter, damit sie nicht immer hinten landet.
  gewaehlt.sort((links, rechts) => topf.indexOf(links) - topf.indexOf(rechts));

  return [...kopf, ...gewaehlt, ...schluss];
}

module.exports = {
  SITZUNG_STILLE_MS,
  SITZUNG_LUECKE_MS,
  SCHAUTAG_SEKUNDEN,
  GEMESSEN,
  REKONSTRUIERT,
  tagesschluessel,
  gattungBestimmen,
  istVideoQuelle,
  videoAuswerten,
  meldungEinarbeiten,
  sitzungSchliessen,
  sitzungLohnt,
  abende,
  strecke,
  laufendeStrecke,
  genreAnteile,
  folgenKennung,
  titelKennung,
  bereinigen,
  vereinen,
  titelNachschlag,
  auswerten,
  WRAPPED_MIN_FOLGEN,
  WRAPPED_MIN_TAGE,
  wrappedJahrFuer,
  wrappedLage,
  WRAPPED_KARTEN,
  WRAPPED_KUER_MAX,
  wrappedReihenfolge
};
