"use strict";

/*
 * Erfolge.
 *
 * Eine Meisterung ist ein Erfolg, der sich stapelt: dieselbe Sache, Stufe um
 * Stufe schwerer, von Bronze bis Unendlich. Dazu kommen einzelne geheime
 * Erfolge, deren Bedingung erst nach dem Freischalten dasteht.
 *
 * Gezaehlt wird, was ohnehin da ist: die Sitzungen (statistik.js), der Bestand
 * und ein paar Zaehler fuer Dinge ohne Sitzung (Nachrichten, Sprachbefehle).
 * YouTube zaehlt nicht mit. Einmal erreicht bleibt erreicht, auch wenn der
 * Verlauf geleert wird.
 */

const statistik = require("./statistik");
const taste = require("./taste");

// Kommt ein Erfolg hinzu, steigt die Zahl: was dann laengst geschafft ist,
// wird still uebernommen und in EINER Meldung zusammengefasst.
const KATALOG = 1;

const RAENGE = [
  { name: "Bronze", punkte: 5 }, { name: "Silber", punkte: 10 }, { name: "Gold", punkte: 20 }, { name: "Platin", punkte: 35 },
  { name: "Diamant", punkte: 60 }, { name: "Meister", punkte: 100 }, { name: "Großmeister", punkte: 160 }, { name: "Legende", punkte: 250 },
  { name: "Mythos", punkte: 400 }, { name: "Unendlich", punkte: 700 }
];
// Ein geheimer Erfolg zaehlt wie Gold.
const GEHEIM_RANG = 2;

const zahl = (wert) => { const n = Math.floor(Number(wert)); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };
const viele = (n) => n.toLocaleString("de-DE");
const mal = (eins, mehr) => (n) => (n === 1 ? eins : `${viele(n)} ${mehr}`);

// id, Zeichen, Name, Gruppe, Bedingung, [Ziel, Name der Stufe] ...
// Der Wert steht unter derselben id in messen().
const MEISTERUNGEN = [
  ["folgen", "📺", "Folgenjäger", "Schauen", mal("1 Folge gesehen", "Folgen gesehen"), [[10, "Reingeschnuppert"], [100, "Dreistellig"], [250, "Nur noch eine"], [500, "Halbes Tausend"], [1000, "Tausendsassa"], [2500, "Fernbedienung verwachsen"], [5000, "Folgenfresser"], [10000, "Fünfstellig"], [20000, "Lebende Mediathek"], [40000, "Hat alles gesehen"]]],
  ["stunden", "⏱️", "Zeitreisender", "Schauen", mal("1 Stunde geschaut", "Stunden geschaut"), [[24, "Ein ganzer Tag"], [100, "Warmgelaufen"], [250, "Zehn Tage am Stück"], [500, "Zeit ist relativ"], [1000, "Tausend Stunden"], [2000, "Ein volles Arbeitsjahr"], [3500, "Zeitlos"], [5000, "Zeitmillionär"], [8760, "Ein ganzes Jahr"], [15000, "Jenseits der Zeit"]]],
  ["fertig", "🏁", "Durchzieher", "Schauen", mal("1 Titel beendet", "Titel beendet"), [[1, "Der Erste"], [10, "Zieht durch"], [25, "Kein Abbrecher"], [50, "Abspannkenner"], [100, "Hundertmal Ende"], [200, "Finalist"], [350, "Nichts bleibt offen"], [500, "Abschlussklasse"], [1000, "Tausend Enden"], [2000, "Das Ende aller Enden"]]],
  ["filme", "🎬", "Cineast", "Schauen", mal("1 Film beendet", "Filme beendet"), [[1, "Film ab"], [10, "Popcorn, bitte"], [25, "Stammplatz"], [50, "Reihe 7, Mitte"], [100, "Kinogänger"], [200, "Filmvorführer"], [350, "Filmarchiv"], [500, "Jurymitglied"], [1000, "Goldene Leinwand"]]],
  ["serien", "📚", "Serienjunkie", "Schauen", mal("1 Serie beendet", "Serien beendet"), [[1, "Pilotfolge überlebt"], [5, "Staffelläufer"], [15, "Cliffhanger-fest"], [30, "Ich kenne den Mörder"], [60, "Serientäter"], [100, "Showrunner"], [200, "Senderchef"], [350, "Serien-Orakel"]]],
  ["anime", "🌸", "Otaku", "Schauen", mal("1 Anime beendet", "Anime beendet"), [[1, "Erster Schritt"], [5, "Senpai hat dich bemerkt"], [15, "Untertitel-Leser"], [30, "Weeb mit Zertifikat"], [60, "Protagonisten-Energie"], [100, "Endgegner"], [200, "Hokage"], [350, "Letzte Verwandlung"], [500, "Über 9000"]]],
  ["welten", "🌍", "Weltenbummler", "Entdecken", mal("1 Titel angefangen", "verschiedene Titel geschaut"), [[10, "Neugierig"], [25, "Reisepass gestempelt"], [50, "Vielflieger"], [100, "Hundert Welten"], [250, "Kartograf"], [500, "Weltensammler"], [1000, "Multiversum"], [2000, "Alles, überall"]]],
  ["genres", "🎭", "Allesgucker", "Entdecken", (n) => `${n} Genres geschaut`, [[3, "Geschmack gefunden"], [5, "Offen für alles"], [8, "Kennt keine Schubladen"]]],
  ["genretreue", "💘", "Genre-Meister", "Entdecken", (n) => `${viele(n)} Stunden in einem Genre`, [[10, "Lieblingsecke"], [25, "Fanclub"], [50, "Fachkundig"], [100, "Genre-Guru"], [250, "Sensei"], [500, "Ein Genre, ein Leben"], [1000, "Hat das Genre erfunden"]]],
  ["zapper", "🎲", "Zapper", "Entdecken", (n) => `${n} verschiedene Titel an einem Tag`, [[3, "Kann sich nicht entscheiden"], [5, "Durchgezappt"], [8, "Daumenkrampf"], [12, "Programmheft auswendig"]]],
  ["anbieter", "🧭", "Quellenkenner", "Entdecken", (n) => `Bei ${n} Anbietern geschaut`, [[2, "Zwei Quellen"], [3, "Dreigleisig"], [5, "Kennt die Ecken"], [8, "Überall zu Hause"]]],
  ["tagfolgen", "🍿", "Binge-Maschine", "Marathon", (n) => `${n} Folgen an einem Tag`, [[6, "Noch eine geht"], [12, "Dutzend voll"], [18, "Sofa hat einen Abdruck"], [24, "Eine je Stunde"], [36, "Schlaf wird überbewertet"], [48, "Nicht nachmachen"]]],
  ["binge", "⚡", "Tunnelblick", "Marathon", (n) => `${n} Folgen einer Serie an einem Tag`, [[6, "Angefixt"], [12, "Staffel verschlungen"], [18, "Kein Zurück"], [24, "Ganz oder gar nicht"], [36, "Die Serie schaut dich"]]],
  ["wochenende", "🛋️", "Wochenendkrieger", "Marathon", (n) => `${n} Folgen einer Serie an einem Wochenende`, [[12, "Couch statt Club"], [24, "Montag kam zu früh"], [36, "Was ist Tageslicht?"], [50, "Das Wochenende gehört mir"], [75, "Couch-Legende"]]],
  ["blitz", "🚀", "Blitzdurchlauf", "Marathon", mal("Eine Serie komplett an einem Wochenende", "Serien komplett an je einem Wochenende"), [[1, "Freitag angefangen, Sonntag fertig"], [3, "Wiederholungstäter"], [5, "Wochenend-Profi"], [10, "Schallmauer"], [25, "Lichtgeschwindigkeit"], [50, "Warp 9"]]],
  ["tagserie", "🌞", "Tageswerk", "Marathon", mal("Eine Serie komplett an einem Tag", "Serien komplett an je einem Tag"), [[1, "Morgens Pilot, abends Finale"], [3, "Tagesausflug"], [10, "Frühstück, Mittag, Finale"], [25, "Vierundzwanzig reicht"]]],
  ["abend", "🦾", "Sitzfleisch", "Marathon", (n) => `${n} Stunden am Stück`, [[2, "Bequem"], [4, "Decke geholt"], [6, "Bist du noch da?"], [8, "Volle Schicht"], [12, "Eins mit dem Sofa"]]],
  ["ueberlaenge", "🎞️", "Überlänge", "Marathon", (n) => `Ein Film von ${n} Minuten bis zum Ende`, [[120, "Zwei Stunden"], [150, "Ohne Pause"], [180, "Der Herr der Blase"], [210, "Director's Cut"]]],
  ["strecke", "🔥", "Dauerbrenner", "Ausdauer", (n) => `${n} Tage in Folge geschaut`, [[3, "Funke"], [7, "Eine Woche"], [14, "Läuft bei dir"], [30, "Ein Monat"], [60, "Nicht zu löschen"], [100, "Hundert Tage"], [200, "Waldbrand"], [365, "Ein ganzes Jahr"], [730, "Ewige Flamme"]]],
  ["wochen", "📆", "Stammgast", "Ausdauer", (n) => `${n} Wochen in Folge geschaut`, [[4, "Kommt öfter vorbei"], [8, "Fester Termin"], [16, "Gehört zum Inventar"], [26, "Halbes Jahr"], [52, "Jahreskarte"], [104, "Lebenslanges Abo"]]],
  ["tage", "🗓️", "Schautage", "Ausdauer", (n) => `An ${viele(n)} Tagen geschaut`, [[7, "Eingelebt"], [30, "Monatskarte"], [100, "Hundert Abende"], [250, "Ritual"], [500, "Fünfhundert Tage"], [1000, "Tausendundeine Nacht"], [2000, "Urgestein"]]],
  ["monat", "📈", "Monatsrekord", "Ausdauer", (n) => `${n} Folgen in einem Monat`, [[30, "Eine am Tag"], [60, "Zwei am Tag"], [100, "Hunderter-Monat"], [200, "Vollgas"], [300, "Kein Auge zu"], [500, "Monatsmonster"]]],
  ["treue", "💍", "Treue Seele", "Ausdauer", (n) => `${viele(n)} Folgen derselben Serie`, [[25, "Es ist etwas Ernstes"], [50, "Verlobt"], [100, "Verheiratet"], [250, "Silberhochzeit"], [500, "Goldene Hochzeit"], [1000, "Bis dass der Abspann uns scheidet"]]],
  ["comeback", "🪃", "Comeback", "Ausdauer", (n) => `Eine Serie nach ${n} Tagen Pause weitergeschaut`, [[30, "Wo war ich?"], [90, "Was bisher geschah"], [180, "Totgesagte leben länger"], [365, "Nach einem Jahr zurück"]]],
  ["nochmal", "🔁", "Nostalgiker", "Ausdauer", mal("1 Folge noch einmal gesehen", "Folgen noch einmal gesehen"), [[10, "Zu schön für einmal"], [50, "Kann mitsprechen"], [100, "Déjà-vu"], [250, "Früher war alles besser"], [500, "Kennt jede Zeile"], [1000, "Zeitschleife"]]],
  ["nacht", "🦉", "Nachteule", "Tageszeit", (n) => `${viele(n)} Folgen zwischen 0 und 5 Uhr`, [[5, "Nur noch kurz"], [25, "Augenringe"], [75, "Mondschein"], [150, "Eule"], [300, "Vampir"], [600, "Sonne? Nie gehört"], [1000, "Herrscher der Nacht"]]],
  ["frueh", "🐓", "Frühaufsteher", "Tageszeit", (n) => `${viele(n)} Folgen zwischen 5 und 9 Uhr`, [[3, "Vor dem Kaffee"], [15, "Frühstücksfernsehen"], [50, "Früher Vogel"], [100, "Hahn im Korb"], [250, "Weckt den Wecker"]]],
  ["uhr", "🕰️", "Rund um die Uhr", "Tageszeit", (n) => `Zu ${n} verschiedenen Stunden des Tages geschaut`, [[8, "Flexibel"], [12, "Halbe Uhr"], [18, "Schichtdienst"], [24, "Jede Stunde zählt"]]],
  ["montag", "☕", "Montagsheld", "Tageszeit", (n) => `An ${n} Montagen geschaut`, [[5, "Montag geht klar"], [15, "Garfield wäre stolz"], [40, "Montagsliebhaber"], [100, "Der Montag fürchtet dich"]]],
  ["zusammen", "🤝", "Partylöwe", "Zusammen", mal("1 Stunde Watchparty", "Stunden Watchparty"), [[1, "Nicht mehr allein"], [10, "Mitbewohner"], [50, "Sofa voll"], [100, "Hundert Stunden zusammen"], [250, "Eingespieltes Team"], [500, "Unzertrennlich"], [1000, "Beste Freunde"]]],
  ["freunde", "👥", "Freundeskreis", "Zusammen", mal("1 Freund in ELFIX", "Freunde in ELFIX"), [[1, "Du bist nicht allein"], [3, "Kleine Runde"], [5, "Clique"], [10, "Beliebt"], [20, "Kinosaal"]]],
  ["mitgeschaut", "🎟️", "Einlasskontrolle", "Zusammen", mal("1 Mal auf Anfrage zusammen geschaut", "Mal auf Anfrage zusammen geschaut"), [[1, "Komm rein"], [5, "Tür steht offen"], [20, "Gastgeber"], [50, "Volles Haus"], [150, "Legendärer Gastgeber"]]],
  ["empfohlen", "💌", "Influencer", "Zusammen", mal("1 Titel empfohlen", "Titel empfohlen"), [[1, "Musst du sehen"], [5, "Geheimtipp"], [20, "Trendsetter"], [50, "Kritikerliebling"], [150, "Algorithmus aus Fleisch"]]],
  ["nachrichten", "💬", "Quasselstrippe", "Zusammen", mal("1 Nachricht geschrieben", "Nachrichten geschrieben"), [[1, "Hallo?"], [25, "Gesprächig"], [100, "Tippt schneller als der Abspann"], [500, "Roman in Raten"], [2000, "Hört nie auf"]]],
  ["reaktionen", "🎉", "Emotional", "Zusammen", mal("1 Reaktion verschickt", "Reaktionen verschickt"), [[1, "Das war stark"], [10, "Mit Gefühl"], [50, "Taschentuch, bitte"], [200, "Herz auf der Zunge"]]],
  ["hey", "🎙️", "Hey ELFIX", "ELFIX", mal("1 Befehl an Hey ELFIX", "Befehle an Hey ELFIX"), [[1, "Hallo, ELFIX"], [25, "Per Du"], [100, "Fernbedienung verloren"], [500, "Chefsessel"], [2000, "Eine Seele"]]],
  ["vorrat", "🗂️", "Hamster", "ELFIX", (n) => `${viele(n)} Titel in der Sammlung`, [[10, "Erste Vorräte"], [50, "Volles Regal"], [100, "Anbau nötig"], [250, "Lagerhalle"], [500, "Schaut das je jemand?"], [1000, "Bibliothek von Alexandria"]]],
  ["sammler", "🏆", "Erfolgsjäger", "ELFIX", (n) => `${n} Erfolge freigeschaltet`, [[10, "Auf den Geschmack gekommen"], [25, "Vitrine gekauft"], [50, "Pokalregal"], [75, "Zweite Vitrine"], [100, "Hundert Erfolge"], [125, "Platz geht aus"], [150, "Eigenes Museum"], [200, "Fast alles"]]],
  ["vollendet", "👑", "Vollender", "ELFIX", mal("1 Meisterung ganz abgeschlossen", "Meisterungen ganz abgeschlossen"), [[1, "Bis zum Schluss"], [3, "Krönung"], [6, "Königlich"], [12, "Kaiser"], [20, "Es gibt nichts mehr zu tun"]]]
].map(([id, zeichen, name, gruppe, text, stufen]) => ({ id, zeichen, name, gruppe, text,
  stufen: stufen.map(([ziel, titel], i) => ({ id: `${id}-${ziel}`, ziel, titel, rang: i })) }));

const GEHEIME = [
  ["silvester", "🎆", "Guten Rutsch", "Über Mitternacht ins neue Jahr geschaut"],
  ["neujahr", "🥂", "Guter Vorsatz", "An Neujahr geschaut"],
  ["valentin", "🌹", "Date mit dem Bildschirm", "Am Valentinstag geschaut"],
  ["april", "🃏", "Kein Scherz", "Am 1. April geschaut"],
  ["halloween", "🎃", "Süßes oder Serie", "An Halloween geschaut"],
  ["nikolaus", "🎅", "Stiefel geputzt", "Am Nikolaustag geschaut"],
  ["heiligabend", "🎄", "Stille Nacht", "An Heiligabend geschaut"],
  ["dreizehn", "🐈‍⬛", "Nicht abergläubisch", "An einem Freitag, dem 13., geschaut"],
  ["schalttag", "🐸", "Gibt es nur alle vier Jahre", "Am 29. Februar geschaut"],
  ["404", "🚫", "Schlaf nicht gefunden", "Um 4:04 Uhr eine Folge beendet"],
  ["1337", "👾", "1337", "Um 13:37 Uhr eine Folge beendet"],
  ["geisterstunde", "👻", "Punkt Mitternacht", "Um genau 0:00 Uhr eine Folge beendet"],
  ["schnapszahl", "🍀", "Schnapszahl", "Um 11:11 oder 22:22 Uhr eine Folge beendet"],
  ["sonnenaufgang", "🌅", "Sonnenaufgang", "Vor 2 Uhr angefangen und nach 6 Uhr noch wach"],
  ["nureinenoch", "🥱", "Nur eine noch", "Fünf Folgen in einer Nacht nach Mitternacht"],
  ["dreiklang", "🎼", "Dreiklang", "Film, Serie und Anime an einem Tag"],
  ["zweiundvierzig", "🐬", "Die Antwort", "Folge 42 gesehen"],
  ["hundertste", "💯", "Dreistellige Folgennummer", "Eine Folge mit der Nummer 100 oder höher gesehen"],
  ["tausendste", "🏴‍☠️", "Auf großer Fahrt", "Eine Folge mit der Nummer 1000 oder höher gesehen"],
  ["staffelzehn", "🦖", "Dauerläufer", "Eine zehnte Staffel erreicht"],
  ["allesommer", "🌻", "Vier Jahreszeiten", "In allen zwölf Monaten geschaut"],
  ["wiedersehen", "🎂", "Jahrestag", "Eine Serie genau ein Jahr nach dem ersten Mal wieder geschaut"],
  ["frankenstein", "🧟", "Auferstanden", "Nach 30 Tagen ohne ELFIX zurückgekommen"],
  ["dreimal", "🫠", "Kann nicht loslassen", "Dieselbe Folge dreimal gesehen"]
].map(([id, zeichen, name, text]) => ({ id: `geheim-${id}`, kurz: id, zeichen, name, text, rang: GEHEIM_RANG }));

// Flach: jede Stufe ein Erfolg. So steht es auf der Vergleichskarte.
const ERFOLGE = [
  ...MEISTERUNGEN.flatMap((m) => m.stufen.map((s) => ({ id: s.id, zeichen: m.zeichen, name: s.titel, text: m.text(s.ziel), rang: s.rang, meisterung: m.id }))),
  ...GEHEIME.map(({ id, zeichen, name, text, rang }) => ({ id, zeichen, name, text, rang, meisterung: "" }))
];
const NACH_ID = new Map(ERFOLGE.map((e) => [e.id, e]));

// --- Messen ---------------------------------------------------------------------

const TAG_MS = 86400000;
// Tage und Wochen als laufende Nummer in Ortszeit - die Sommerzeit verschiebt sonst einen Tag.
const tagNummer = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG_MS);

function laengsteReihe(nummern) {
  let beste = 0; let reihe = 0; let vorige = NaN;
  for (const n of [...new Set(nummern)].sort((a, b) => a - b)) {
    reihe = n - vorige === 1 ? reihe + 1 : 1;
    vorige = n;
    beste = Math.max(beste, reihe);
  }
  return beste;
}

const sammeln = (karte, schluessel, wert) => { const m = karte.get(schluessel) || new Set(); m.add(wert); karte.set(schluessel, m); return m.size; };

/**
 * @param {{ sitzungen, alles, favoriten, zaehler, freunde }} quelle alles = statistik.auswerten ueber den ganzen Verlauf
 * @returns {{ werte: Record<string, number>, geheim: Set<string> }}
 */
function messen({ sitzungen = [], alles = {}, favoriten = [], zaehler = {}, freunde = 0, titelVon = (f) => f?.title } = {}) {
  const reihe = statistik.bereinigen(sitzungen).filter((s) => s && !statistik.istVideoQuelle(s) && Number.isFinite(Date.parse(s.begonnenAm)))
    .sort((a, b) => Date.parse(a.begonnenAm) - Date.parse(b.begonnenAm));
  const geheim = new Set();
  const hoechst = { tagfolgen: 0, zapper: 0, monat: 0, treue: 0, wochenende: 0, comeback: 0, ueberlaenge: 0, abend: 0 };
  const hoch = (name, wert) => { if (wert > hoechst[name]) hoechst[name] = wert; };
  const jeTag = new Map(); const jeMonat = new Map(); const jeTitel = new Map(); const jeWochenende = new Map(); const titelAmTag = new Map();
  const nachts = new Map(); const arten = new Map(); const ansichten = new Map(); const stunden = new Set(); const monate = new Set(); const montage = new Set();
  const anbieter = new Set(); const wochen = []; const gezaehlt = new Set(); const laeufe = new Map(); const zuletzt = new Map(); const erster = new Map();
  const nacht = new Set(); const frueh = new Set();
  let vorigerTag = NaN;

  for (const s of reihe) {
    const beginn = new Date(s.begonnenAm);
    const ende = new Date(Number.isFinite(Date.parse(s.beendetAm)) ? s.beendetAm : s.begonnenAm);
    const titel = statistik.titelKennung(s);
    const folge = statistik.folgenKennung(s);
    const tag = tagNummer(beginn);
    const echt = s.qualitaet !== statistik.REKONSTRUIERT;
    const lang = !echt || zahl(s.sekunden) >= statistik.SCHAUTAG_SEKUNDEN;
    if (!lang) continue;

    if (s.providerId || s.anbieter) anbieter.add(s.providerId || s.anbieter);
    wochen.push(Math.floor((tag + 3) / 7));
    monate.add(beginn.getMonth());
    if (beginn.getDay() === 1) montage.add(tag);
    if (tag - vorigerTag >= 30) geheim.add("frankenstein");
    vorigerTag = tag;
    // Nachgetragenes traegt oft den Tag des Nachtragens: fuer Rekorde zaehlt es nicht.
    if (echt && (s.abgeschlossen || zahl(s.sekunden) >= 600)) hoch("zapper", sammeln(titelAmTag, tag, titel));
    const [m, d] = [beginn.getMonth() + 1, beginn.getDate()];
    const fest = { "1.1": "neujahr", "14.2": "valentin", "29.2": "schalttag", "1.4": "april", "31.10": "halloween", "6.12": "nikolaus", "24.12": "heiligabend" }[`${d}.${m}`];
    if (fest) geheim.add(fest);
    if (d === 13 && beginn.getDay() === 5) geheim.add("dreizehn");
    if (echt) {
      stunden.add(beginn.getHours());
      if (m === 12 && d === 31 && ende.getFullYear() > beginn.getFullYear()) geheim.add("silvester");
    }
    if (zuletzt.has(titel) && zahl(s.episode)) hoch("comeback", tag - zuletzt.get(titel));
    zuletzt.set(titel, tag);
    if (!erster.has(titel)) erster.set(titel, beginn);
    else {
      const da = erster.get(titel);
      if (beginn.getFullYear() === da.getFullYear() + 1 && beginn.getMonth() === da.getMonth() && d === da.getDate()) geheim.add("wiedersehen");
    }

    if (!s.abgeschlossen) continue;
    // Dieselbe Folge binnen zwoelf Stunden ist ein einziges Ansehen.
    const stand = ansichten.get(folge) || { mal: 0, at: -Infinity };
    if (beginn - stand.at >= TAG_MS / 2) { stand.mal += 1; stand.at = +beginn; }
    ansichten.set(folge, stand);
    if (stand.mal >= 3) geheim.add("dreimal");
    if (echt) {
      const uhr = `${ende.getHours()}:${String(ende.getMinutes()).padStart(2, "0")}`;
      const zeichen = { "4:04": "404", "13:37": "1337", "0:00": "geisterstunde", "11:11": "schnapszahl", "22:22": "schnapszahl" }[uhr];
      if (zeichen) geheim.add(zeichen);
      const stunde = ende.getHours();
      if (stunde < 5) { nacht.add(folge); if (sammeln(nachts, tagNummer(ende), folge) >= 5) geheim.add("nureinenoch"); }
      else if (stunde < 9) frueh.add(folge);
    }
    if (echt && ["film", "serie", "anime"].includes(s.gattung) && sammeln(arten, tag, s.gattung) === 3) geheim.add("dreiklang");
    if (s.gattung === "film") hoch("ueberlaenge", Math.floor(zahl(s.laufzeit) / 60));
    if (zahl(s.episode) === 42) geheim.add("zweiundvierzig");
    if (zahl(s.episode) >= 100) geheim.add("hundertste");
    if (zahl(s.episode) >= 1000) geheim.add("tausendste");
    if (zahl(s.season) >= 10) geheim.add("staffelzehn");
    if (echt) hoch("tagfolgen", sammeln(jeTag, tag, folge));

    if (gezaehlt.has(folge)) continue;
    gezaehlt.add(folge);
    if (echt) hoch("monat", sammeln(jeMonat, `${beginn.getFullYear()}-${beginn.getMonth()}`, folge));
    if (!zahl(s.episode)) continue;
    hoch("treue", sammeln(jeTitel, titel, folge));
    const lauf = laeufe.get(titel) || { von: tag, bis: tag, folgen: 0, echt: true };
    lauf.bis = Math.max(lauf.bis, tag);
    lauf.folgen += 1;
    lauf.echt = lauf.echt && echt;
    laeufe.set(titel, lauf);
    // Freitag bis Sonntag, unter der Nummer des Freitags.
    const wt = beginn.getDay();
    if (!echt) continue;
    if (wt === 5 || wt === 6 || wt === 0) hoch("wochenende", sammeln(jeWochenende, `${tag - (wt + 2) % 7}|${titel}`, folge));
  }

  // Am Stueck: das Ende einer Sitzung ist hier Beginn plus gesehene Zeit (und
  // etwas Pause) - ein Player, der ueber Nacht offen stand, war kein Marathon.
  const bloecke = statistik.abende(reihe.filter((s) => s.qualitaet !== statistik.REKONSTRUIERT).map((s) => ({ ...s,
    beendetAm: new Date(Math.min(Date.parse(s.beendetAm) || Infinity, Date.parse(s.begonnenAm) + zahl(s.sekunden) * 1000 + 15 * 60000)).toISOString() })));
  for (const block of bloecke) {
    hoch("abend", Math.floor(Math.min(block.sekunden * 1000, block.ende - block.beginn) / 3600000));
    const [von, bis] = [new Date(block.beginn), new Date(block.ende)];
    const frueher = von.getHours() < 2 ? tagNummer(von) : von.getHours() >= 18 ? tagNummer(von) + 1 : NaN;
    if (tagNummer(bis) === frueher && bis.getHours() >= 6 && bis.getHours() < 12) geheim.add("sonnenaufgang");
  }

  // Komplett an einem Wochenende: beendet, mindestens sechs Folgen, und jede davon in diesen Tagen.
  let blitz = 0; let tagserie = 0;
  const beendet = new Map((favoriten || []).filter((f) => f?.completed).map((f) => [taste.titelSchluessel(titelVon(f)), f]));
  for (const [titel, lauf] of laeufe) {
    const favorit = beendet.get(titel);
    if (!favorit || !lauf.echt || lauf.folgen < 6) continue;
    // Bei nur einer Staffel ist bekannt, wie viele Folgen es sind: fehlen welche, war es nicht komplett.
    const alle = zahl(favorit.finalSeason) === 1 ? zahl(favorit.finalEpisode) : 0;
    if (alle ? lauf.folgen < alle : favorit.completedManually) continue;
    const freitag = (lauf.von + 6) % 7; // 0 = Freitag (Tag 1 war ein Freitag)
    if (lauf.bis === lauf.von) tagserie += 1;
    if (freitag <= 2 && lauf.bis <= lauf.von + 2 - freitag) blitz += 1;
  }
  if (monate.size === 12) geheim.add("allesommer");

  const genres = alles.genres || [];
  return {
    geheim,
    werte: {
      folgen: zahl(alles.folgen), stunden: zahl(zahl(alles.sekunden) / 3600), fertig: zahl(alles.abschluesse?.gesamt),
      filme: zahl(alles.abschluesse?.film), serien: zahl(alles.abschluesse?.serie), anime: zahl(alles.abschluesse?.anime),
      welten: zahl(alles.welten), genres: genres.length, genretreue: zahl(Math.max(0, ...genres.map((g) => zahl(g.sekunden))) / 3600),
      binge: zahl(alles.bingeRekord?.folgen), strecke: zahl(alles.strecke?.tage), tage: zahl(alles.tage),
      nochmal: zahl(alles.wiederholungen), zusammen: zahl(zahl(alles.gemeinsam?.sekunden) / 3600),
      ...hoechst, blitz, tagserie, wochen: laengsteReihe(wochen), anbieter: anbieter.size, uhr: stunden.size, montag: montage.size,
      nacht: nacht.size, frueh: frueh.size, freunde: zahl(freunde),
      vorrat: new Set((favoriten || []).map((f) => taste.titelSchluessel(titelVon(f))).filter(Boolean)).size,
      ...Object.fromEntries(["mitgeschaut", "empfohlen", "nachrichten", "reaktionen", "hey"].map((name) => [name, zahl(zaehler?.[name])]))
    }
  };
}

// --- Auswerten -------------------------------------------------------------------

/** Stufe n beginnt bei 25 * n * (n - 1) Punkten: jede kostet 50 mehr als die davor. */
function level(punkte) {
  const n = Math.floor((1 + Math.sqrt(1 + (4 * punkte) / 25)) / 2);
  const ab = 25 * n * (n - 1);
  return { level: n, punkte, seit: punkte - ab, bis: 50 * n };
}

/**
 * @param {{ werte, geheim }} messung
 * @param bekannt { id: at, _katalog } - was schon erreicht war; null beim allerersten Mal
 * @returns {{ meisterungen, geheime, stand, erreicht, neu, uebernommen, bekannt }}
 */
function auswerten(messung, bekannt, jetzt = Date.now()) {
  const merken = { ...(bekannt || {}) };
  // Ein neuer Katalog bringt Erfolge mit, die laengst verdient sind. Die gibt
  // es still - sonst stuerzen beim ersten Start hundert Meldungen herein.
  const still = zahl(merken._katalog) !== KATALOG;
  merken._katalog = KATALOG;
  const neu = []; let uebernommen = 0;
  const geben = (id) => {
    if (merken[id] !== undefined) return;
    merken[id] = still ? 0 : jetzt;
    if (still) uebernommen += 1; else neu.push(NACH_ID.get(id));
  };
  const werte = { ...messung.werte };
  const leiter = (m) => { for (const s of m.stufen) if (zahl(werte[m.id]) >= s.ziel) geben(s.id); };
  const spaet = new Set(["sammler", "vollendet"]);
  MEISTERUNGEN.filter((m) => !spaet.has(m.id)).forEach(leiter);
  for (const g of GEHEIME) if (messung.geheim.has(g.kurz)) geben(g.id);
  // Erst jetzt steht fest, wie viele es sind. Die beiden zaehlen sich selbst nicht mit.
  werte.sammler = ERFOLGE.filter((e) => !spaet.has(e.meisterung) && merken[e.id] !== undefined).length;
  werte.vollendet = MEISTERUNGEN.filter((m) => !spaet.has(m.id) && m.stufen.every((s) => merken[s.id] !== undefined)).length;
  MEISTERUNGEN.filter((m) => spaet.has(m.id)).forEach(leiter);

  const erreicht = ERFOLGE.filter((e) => merken[e.id] !== undefined).map((e) => ({ ...e, at: zahl(merken[e.id]) }));
  const punkte = erreicht.reduce((summe, e) => summe + RAENGE[e.rang].punkte, 0);
  return {
    neu, uebernommen, bekannt: merken, erreicht,
    stand: { ...level(punkte), erreicht: erreicht.length, gesamt: ERFOLGE.length },
    meisterungen: MEISTERUNGEN.map((m) => {
      const da = m.stufen.filter((s) => merken[s.id] !== undefined);
      const naechste = m.stufen.find((s) => merken[s.id] === undefined);
      const letzte = da.at(-1);
      return { id: m.id, zeichen: m.zeichen, name: m.name, gruppe: m.gruppe, stufe: da.length, stufen: m.stufen.length,
        rang: letzte ? letzte.rang : -1, titel: letzte?.titel || "", at: Math.max(0, ...da.map((s) => zahl(merken[s.id]))),
        wert: zahl(werte[m.id]), von: letzte?.ziel || 0, ziel: naechste?.ziel || 0,
        naechste: naechste ? { titel: naechste.titel, text: m.text(naechste.ziel), rang: naechste.rang } : null,
        text: letzte ? m.text(letzte.ziel) : "",
        alle: m.stufen.map((s) => ({ titel: s.titel, text: m.text(s.ziel), rang: s.rang, da: merken[s.id] !== undefined, at: zahl(merken[s.id]) })) };
    }),
    // Was noch geheim ist, verlaesst den Hauptprozess nicht.
    geheime: GEHEIME.map((g) => (merken[g.id] !== undefined ? { id: g.id, zeichen: g.zeichen, name: g.name, text: g.text, rang: g.rang, da: true, at: zahl(merken[g.id]) }
      : { id: g.id, da: false }))
  };
}

/**
 * Was eingeblendet wird. Nimmt jemand mehrere Stufen einer Meisterung auf
 * einmal, ist das eine Meldung - die hoechste, mit der Zahl der Stufen.
 */
function meldungen(neu) {
  const stapel = new Map();
  for (const e of neu) {
    const key = e.meisterung || e.id;
    const alt = stapel.get(key);
    stapel.set(key, { e: !alt || e.rang >= alt.e.rang ? e : alt.e, stufen: (alt?.stufen || 0) + 1 });
  }
  // Das Beste kommt zuletzt, wie bei einem Feuerwerk.
  return [...stapel.values()].sort((a, b) => a.e.rang - b.e.rang).map(({ e, stufen }) => ({
    id: e.id, zeichen: e.zeichen, name: e.name, text: e.text, rang: e.rang, rangName: e.meisterung ? RAENGE[e.rang].name : "Geheim",
    punkte: neu.filter((x) => (x.meisterung || x.id) === (e.meisterung || e.id)).reduce((s, x) => s + RAENGE[x.rang].punkte, 0), stufen,
    meisterung: MEISTERUNGEN.find((m) => m.id === e.meisterung)?.name || "" }));
}

module.exports = { KATALOG, RAENGE, MEISTERUNGEN, GEHEIME, ERFOLGE, NACH_ID, messen, auswerten, meldungen, level };
