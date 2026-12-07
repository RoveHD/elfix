"use strict";

/*
 * Die Rueckblick-Party - die Rechnung, einmal fuer Rechner und Android.
 *
 * Zwei reine Funktionen:
 *
 *   zusammenfassung(daten, jahr) macht aus der eigenen Auswertung
 *   (statistik.auswerten) die kurze Karte, die in den Raum geht. Drin steht nur,
 *   was der eigene Rueckblick ohnehin zeigt - und nur so viel, wie fuer einen
 *   Vergleich noetig ist: keine Sitzungen, keine Tage, keine Adressen.
 *
 *   partyKarten(teilnehmer, jahr) macht aus den Karten aller die Vergleiche.
 *   Jede Karte erscheint nur, wenn mindestens zwei etwas zu vergleichen haben;
 *   ein "Wer hat am meisten geschaut" mit einem einzigen Namen ist keiner.
 *
 * Die Karten sind Beschreibungen (Ueberschrift, grosse Zahl, Zeilen), keine
 * Oberflaeche. Der Rechner baut daraus HTML, Android Views - so steht die
 * Regel, was verglichen wird, an genau einer Stelle.
 */

const taste = require("./taste");

const zahl = (wert) => (Number.isFinite(Number(wert)) ? Number(wert) : 0);
const text = (wert, laenge = 120) => String(wert == null ? "" : wert).slice(0, laenge);

function stunden(sekunden) {
  return Math.round(zahl(sekunden) / 3600);
}

function stundenText(sekunden) {
  const h = stunden(sekunden);
  if (h >= 1) return `${h} h`;
  return `${Math.max(1, Math.round(zahl(sekunden) / 60))} min`;
}

// Nur Bilder, die jeder laden kann: eine Adresse im Netz, kein Pfad auf der
// eigenen Platte.
function bildOderLeer(bild) {
  const wert = text(bild, 400);
  return /^https?:\/\//.test(wert) ? wert : "";
}

function anteilNacht(daten) {
  const faecher = Array.isArray(daten?.tageszeiten) ? daten.tageszeiten : [];
  const summe = faecher.reduce((a, f) => a + zahl(f.sekunden), 0);
  const nacht = faecher.find((f) => f.fach === "nacht");
  return summe >= 36000 && nacht ? Math.round((zahl(nacht.sekunden) / summe) * 100) / 100 : 0;
}

/**
 * Die eigene Karte fuer die Runde.
 *
 * @param daten Ergebnis von statistik.auswerten fuer das Jahr
 * @param jahr  die Jahreszahl
 */
function zusammenfassung(daten, jahr) {
  const d = daten || {};
  const zeitBekannt = zahl(d.sekundenBekannt) > 0 && zahl(d.sekunden) > 0;
  const titel = (Array.isArray(d.titel) ? d.titel : []).slice(0, 5).map((eintrag) => ({
    titel: text(eintrag.titel),
    gattung: text(eintrag.gattung, 20),
    sekunden: zeitBekannt ? Math.round(zahl(eintrag.sekunden)) : 0,
    folgen: zahl(eintrag.folgen),
    bild: bildOderLeer(eintrag.bild)
  }));
  return {
    v: 1,
    jahr: zahl(jahr),
    sekunden: zeitBekannt ? Math.round(zahl(d.sekunden)) : 0,
    folgen: zahl(d.folgen),
    tage: zahl(d.tage),
    strecke: zahl(d.strecke?.tage),
    nacht: zeitBekannt ? anteilNacht(d) : 0,
    abschluesse: zahl(d.abschluesse?.gesamt),
    welten: zahl(d.welten),
    titel,
    genres: (Array.isArray(d.genres) ? d.genres : []).slice(0, 3).map((genre) => ({
      label: text(genre.label, 40), sekunden: Math.round(zahl(genre.sekunden))
    })),
    typ: d.typ ? { typ: text(d.typ.typ, 20), name: text(d.typ.name, 40) } : null,
    binge: d.bingeRekord ? { titel: text(d.bingeRekord.titel), folgen: zahl(d.bingeRekord.folgen) } : null,
    gemeinsam: zeitBekannt ? Math.round(zahl(d.gemeinsam?.sekunden)) : 0,
    wiederholungen: zahl(d.wiederholungen),
    lieblingsfolge: d.lieblingsfolge ? { titel: text(d.lieblingsfolge.titel), gattung: text(d.lieblingsfolge.gattung, 20), season: zahl(d.lieblingsfolge.season),
      episode: zahl(d.lieblingsfolge.episode), ansichten: zahl(d.lieblingsfolge.ansichten) } : null,
    // Die Stunde mit der meisten Zeit - fuer "Wer schaut wann".
    spitzenstunde: zeitBekannt && Array.isArray(d.stunden) && d.stunden.some((s) => zahl(s.sekunden) > 0)
      ? d.stunden.reduce((beste, s) => (zahl(s.sekunden) > zahl(beste.sekunden) ? s : beste), d.stunden[0]).stunde : null
  };
}

// Eine Rangliste aus einem Wert je Person. Wer null hat, steht nicht drin.
function rangliste(teilnehmer, wert, anzeige) {
  return teilnehmer
    .map((person) => ({ name: person.name, wert: wert(person.karte) }))
    .filter((zeile) => zeile.wert > 0)
    .sort((a, b) => b.wert - a.wert || a.name.localeCompare(b.name))
    .map((zeile, stelle) => ({ name: zeile.name, wert: anzeige(zeile.wert), erster: stelle === 0 }));
}

function sauber(teilnehmer) {
  return (Array.isArray(teilnehmer) ? teilnehmer : [])
    .filter((person) => person && person.karte && typeof person.karte === "object")
    .map((person, stelle) => ({
      name: text(person.name, 40).trim() || `Mitglied ${stelle + 1}`,
      deviceId: text(person.deviceId, 64),
      karte: person.karte
    }));
}

/**
 * Die Vergleichskarten.
 *
 * @param teilnehmer [{name, deviceId, karte}] - die Karten aus dem Raum
 * @param jahr       die Jahreszahl der Party
 * @return [{schluessel, art, eyebrow, titel, zahl, einheit, satz, zeilen, bild}]
 */
function partyKarten(teilnehmer, jahr) {
  const leute = sauber(teilnehmer);
  const karten = [];
  if (leute.length < 2) return karten;

  karten.push({
    schluessel: "auftakt", art: "is-auftakt",
    eyebrow: `Rückblick-Party ${jahr}`,
    titel: `${leute.length} in der Runde`,
    satz: leute.map((person) => person.name).join(" · ")
  });

  const zeit = rangliste(leute, (k) => zahl(k.sekunden), stundenText);
  if (zeit.length >= 2) {
    const summe = leute.reduce((a, p) => a + zahl(p.karte.sekunden), 0);
    // Erst die Minuten aller zusammen - die grosse Zahl, wie bei Spotify.
    karten.push({
      schluessel: "minuten", art: "is-zeit",
      eyebrow: "Zusammen geschaut",
      zahl: Math.round(summe / 60), einheit: "Minuten",
      satz: `Das sind ${stunden(summe)} Stunden – ${Math.round((summe / 86400) * 10) / 10} Tage am Stück.`
    });
    karten.push({
      schluessel: "zeit", art: "is-zeit",
      eyebrow: "Wer hat am meisten geschaut?",
      zahl: stunden(summe), einheit: "Stunden zusammen",
      zeilen: zeit
    });
  }

  const folgen = rangliste(leute, (k) => zahl(k.folgen), (w) => `${w} Folgen`);
  if (folgen.length >= 2) {
    karten.push({
      schluessel: "folgen", art: "is-folgen",
      eyebrow: "Die meisten Folgen",
      zahl: leute.reduce((a, p) => a + zahl(p.karte.folgen), 0), einheit: "Folgen zusammen",
      zeilen: folgen
    });
  }

  // Was mehrere in ihren fuenf meistgeschauten Titeln haben.
  const nachTitel = new Map();
  for (const person of leute) {
    for (const eintrag of Array.isArray(person.karte.titel) ? person.karte.titel : []) {
      const schluessel = taste.titelSchluessel(eintrag.titel);
      if (!schluessel) continue;
      const stand = nachTitel.get(schluessel) || { titel: text(eintrag.titel), gattung: text(eintrag.gattung, 20), bild: "", namen: [] };
      // Ein bekannter Film bleibt auch bei aelteren Teilnehmern ohne Gattung
      // ein Film und bekommt kein zufaellig gleichnamiges Anime-Opening.
      if (eintrag.gattung === "film") stand.gattung = "film";
      if (!stand.namen.includes(person.name)) stand.namen.push(person.name);
      if (!stand.bild) stand.bild = bildOderLeer(eintrag.bild);
      nachTitel.set(schluessel, stand);
    }
  }
  const geteilt = [...nachTitel.values()]
    .filter((stand) => stand.namen.length >= 2)
    .sort((a, b) => b.namen.length - a.namen.length || a.titel.localeCompare(b.titel));
  if (geteilt.length) {
    const alle = geteilt[0].namen.length === leute.length;
    karten.push({
      schluessel: "geteilt", art: "is-top",
      eyebrow: alle ? "Das habt ihr alle geschaut" : "Das verbindet euch",
      titel: geteilt[0].titel,
      musik: { titel: geteilt[0].titel, gattung: geteilt[0].gattung },
      bild: geteilt[0].bild,
      satz: geteilt[0].namen.join(" · "),
      zeilen: geteilt.slice(1, 4).map((stand) => ({ name: stand.titel, wert: stand.namen.join(", ") }))
    });
  }

  const gemeinsam = rangliste(leute, (k) => zahl(k.gemeinsam), stundenText);
  if (gemeinsam.length >= 2) {
    karten.push({
      schluessel: "gemeinsam", art: "is-gemeinsam",
      eyebrow: "Am meisten in Watchpartys",
      titel: gemeinsam[0].name,
      zeilen: gemeinsam
    });
  }

  const nacht = rangliste(leute, (k) => zahl(k.nacht), (w) => `${Math.round(w * 100)} % nachts`);
  if (nacht.length >= 2) {
    karten.push({
      schluessel: "nacht", art: "is-nacht",
      eyebrow: "Die Nachteule der Runde",
      titel: nacht[0].name,
      satz: `${nacht[0].wert} – zwischen 22 und 4 Uhr.`,
      zeilen: nacht.slice(1)
    });
  }

  const binge = leute
    .filter((p) => p.karte.binge && zahl(p.karte.binge.folgen) >= 3)
    .sort((a, b) => zahl(b.karte.binge.folgen) - zahl(a.karte.binge.folgen));
  if (binge.length >= 2) {
    const sieger = binge[0];
    karten.push({
      schluessel: "binge", art: "is-binge",
      eyebrow: "Marathon-Krone",
      titel: sieger.name,
      zahl: zahl(sieger.karte.binge.folgen), einheit: `Folgen ${text(sieger.karte.binge.titel)} an einem Tag`,
      zeilen: binge.slice(1).map((p) => ({ name: p.name, wert: `${zahl(p.karte.binge.folgen)} × ${text(p.karte.binge.titel)}` }))
    });
  }

  const strecke = rangliste(leute, (k) => zahl(k.strecke), (w) => `${w} Tage`);
  if (strecke.length >= 2) {
    karten.push({
      schluessel: "streak", art: "is-streak",
      eyebrow: "Längste Strecke am Stück",
      titel: strecke[0].name,
      zeilen: strecke
    });
  }

  // Genre der Runde: die Zeit aller zusammen.
  const genres = new Map();
  for (const person of leute) {
    for (const genre of Array.isArray(person.karte.genres) ? person.karte.genres : []) {
      const label = text(genre.label, 40);
      if (!label) continue;
      genres.set(label, (genres.get(label) || 0) + zahl(genre.sekunden));
    }
  }
  const genreListe = [...genres.entries()].filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  if (genreListe.length >= 2) {
    karten.push({
      schluessel: "genre", art: "is-genre",
      eyebrow: "Das Genre der Runde",
      titel: genreListe[0][0],
      zeilen: genreListe.slice(1, 4).map(([label, s]) => ({ name: label, wert: stundenText(s) }))
    });
  }

  const welten = rangliste(leute, (k) => zahl(k.welten), (w) => `${w} Titel`);
  if (welten.length >= 2) {
    karten.push({
      schluessel: "welten", art: "is-posterwand",
      eyebrow: "Die meisten Welten",
      titel: welten[0].name,
      satz: "So viele verschiedene Serien und Filme.",
      zeilen: welten
    });
  }

  const rewatch = rangliste(leute, (k) => zahl(k.wiederholungen), (w) => `${w} Folgen nochmal`);
  if (rewatch.length >= 2) {
    karten.push({
      schluessel: "rewatch", art: "is-rewatch",
      eyebrow: "Rewatch-König der Runde",
      titel: rewatch[0].name,
      zeilen: rewatch
    });
  }

  // Wer schaut wann: die Spitzenstunde je Person, frueh bis spaet sortiert
  // (der Tag beginnt hier um 5 Uhr - 1 Uhr nachts ist spaet, nicht frueh).
  const wann = leute.filter((p) => Number.isInteger(p.karte.spitzenstunde))
    .map((p) => ({ name: p.name, stunde: p.karte.spitzenstunde, rang: (p.karte.spitzenstunde + 19) % 24 }))
    .sort((a, b) => a.rang - b.rang);
  if (wann.length >= 2) {
    karten.push({
      schluessel: "wann", art: "is-nacht",
      eyebrow: "Wer schaut wann?",
      titel: `${wann[0].name} früh, ${wann[wann.length - 1].name} spät`,
      zeilen: wann.map((p, i) => ({ name: p.name, wert: `meist um ${p.stunde} Uhr`, erster: i === wann.length - 1 }))
    });
  }

  const tage = rangliste(leute, (k) => zahl(k.tage), (w) => `${w} Tage`);
  if (tage.length >= 2) {
    karten.push({
      schluessel: "tage", art: "is-tag",
      eyebrow: "Die meisten Schautage",
      titel: tage[0].name,
      zeilen: tage
    });
  }

  const lieblinge = leute.filter((p) => p.karte.lieblingsfolge && zahl(p.karte.lieblingsfolge.ansichten) >= 3)
    .sort((a, b) => zahl(b.karte.lieblingsfolge.ansichten) - zahl(a.karte.lieblingsfolge.ansichten));
  if (lieblinge.length >= 1 && leute.length >= 2) {
    const f = lieblinge[0].karte.lieblingsfolge;
    karten.push({
      schluessel: "lieblingsfolge", art: "is-rewatch",
      eyebrow: "Die meistgesehene Folge der Runde",
      titel: `${text(f.titel)} · S${f.season} F${f.episode}`,
      musik: { titel: text(f.titel), gattung: text(f.gattung, 20) },
      zahl: zahl(f.ansichten), einheit: `× bei ${lieblinge[0].name}`,
      zeilen: lieblinge.slice(1, 4).map((p) => ({ name: p.name,
        wert: `${text(p.karte.lieblingsfolge.titel)} · ${zahl(p.karte.lieblingsfolge.ansichten)}×` }))
    });
  }

  const typen = leute.filter((p) => p.karte.typ && p.karte.typ.name);
  if (typen.length >= 2) {
    karten.push({
      schluessel: "typen", art: "is-typ",
      eyebrow: "Eure Schau-Typen",
      zeilen: typen.map((p) => ({ name: p.name, wert: text(p.karte.typ.name, 40) }))
    });
  }

  const summeSekunden = leute.reduce((a, p) => a + zahl(p.karte.sekunden), 0);
  const summeFolgen = leute.reduce((a, p) => a + zahl(p.karte.folgen), 0);
  karten.push({
    schluessel: "finale", art: "is-finale",
    eyebrow: `Eure Runde ${jahr}`,
    zahl: summeSekunden > 0 ? Math.round(summeSekunden / 60) : summeFolgen,
    einheit: summeSekunden > 0 ? "Minuten zusammen" : "Folgen zusammen",
    satz: summeSekunden > 0 ? `${summeFolgen} Folgen · ${leute.length} Leute` : `${leute.length} Leute`
  });
  return karten;
}

module.exports = { zusammenfassung, partyKarten, stundenText };
