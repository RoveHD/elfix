"use strict";

// Welcher Titel der eigenen Bibliothek wurde gesagt?
//
// Die Spracherkennung schreibt englische Titel so, wie sie im Deutschen
// klingen: "Bleach" wird "blick", "blieb", "Blitz", "Blech"; "Ragna Crimson"
// wird "Ragnar Crimson"; "Prison Break" wird "Prisenbrick" (gemessen am
// 15.12.2026 an 116 gesprochenen Befehlen mit Titeln aus einer echten
// Bibliothek). Ein Buchstabenvergleich findet davon wenig - der Klang schon.
//
// Verglichen wird deshalb die Aussprache: Titel werden zusaetzlich in eine
// deutsche Lautschrift umgeschrieben ("ea" -> "i", "ch" -> "tsch" ...), beide
// Seiten mit der Koelner Phonetik verschluesselt und gegen jede Wortgruppe
// des Gesagten gelegt. Gewinnt ein Titel deutlich, ist er gemeint.
(function titelklangUmd(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ELFIX_TITELKLANG = api;
}(globalThis, function createTitelklang() {
  function flach(text) {
    return String(text || "").toLowerCase()
      .replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/&/g, " und ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  // Englisch geschrieben, deutsch gesprochen. Grob, aber genau die Faelle,
  // die beim Messen auffielen.
  function deutschGesprochen(text) {
    return ` ${flach(text)} `
      .replace(/ the /g, " de ")
      .replace(/ea|ee|ie(?= )/g, "i")
      .replace(/oo/g, "u")
      .replace(/ou|ow/g, "au")
      .replace(/igh/g, "ai")
      .replace(/ay|ai/g, "ei")
      .replace(/sh/g, "sch")
      .replace(/tch|ch(?=[^aeiou]|$| )/g, "tsch")
      .replace(/ph/g, "f")
      .replace(/th/g, "s")
      .replace(/qu/g, "kw")
      .replace(/ce|ci/g, (silbe) => `s${silbe[1]}`)
      .replace(/ck/g, "k")
      .replace(/j/g, "dsch")
      .replace(/w/g, "w")
      .replace(/y(?= )/g, "i")
      .replace(/([^aeiou ])e(?= )/g, "$1")
      .trim();
  }

  // Koelner Phonetik (Postel 1969).
  function koelner(text) {
    const s = flach(text).replace(/ /g, "").replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
    let code = "";
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      const vor = s[i - 1] || "";
      const nach = s[i + 1] || "";
      let z = "";
      if ("aeijouy".includes(c)) z = "0";
      else if (c === "h") z = "";
      else if (c === "b") z = "1";
      else if (c === "p") z = nach === "h" ? "3" : "1";
      else if (c === "d" || c === "t") z = "csz".includes(nach) && nach ? "8" : "2";
      else if ("fvw".includes(c)) z = "3";
      else if ("gkq".includes(c)) z = "4";
      else if (c === "c") {
        if (i === 0) z = "ahkloqrux".includes(nach) && nach ? "4" : "8";
        else z = "ahkoqux".includes(nach) && nach && !"sz".includes(vor) ? "4" : "8";
      } else if (c === "x") z = "ckq".includes(vor) && vor ? "8" : "48";
      else if (c === "l") z = "5";
      else if (c === "m" || c === "n") z = "6";
      else if (c === "r") z = "7";
      else if (c === "s" || c === "z") z = "8";
      else if (/[0-9]/.test(c)) z = `|${c}|`;
      code += z;
    }
    let ohne = "";
    for (const z of code) if (z !== ohne[ohne.length - 1]) ohne += z;
    return ohne[0] + ohne.slice(1).replace(/0/g, "");
  }

  function abstand(a, b) {
    if (a === b) return 0;
    const zeile = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i += 1) {
      let links = i;
      let diagonal = i - 1;
      for (let j = 1; j <= b.length; j += 1) {
        const oben = zeile[j];
        const neu = Math.min(oben + 1, links + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = oben;
        zeile[j] = neu;
        links = neu;
      }
    }
    return zeile[b.length];
  }

  function aehnlich(a, b) {
    if (!a || !b) return 0;
    return 1 - abstand(a, b) / Math.max(a.length, b.length);
  }

  function zeichenpaare(text) {
    const s = flach(text).replace(/ /g, "");
    const paare = [];
    for (let i = 0; i < s.length - 1; i += 1) paare.push(s.slice(i, i + 2));
    return paare;
  }

  function dice(a, b) {
    const x = zeichenpaare(a);
    const y = zeichenpaare(b);
    if (!x.length || !y.length) return flach(a) === flach(b) ? 1 : 0;
    const rest = [...y];
    let gleich = 0;
    for (const paar of x) {
      const stelle = rest.indexOf(paar);
      if (stelle >= 0) { gleich += 1; rest.splice(stelle, 1); }
    }
    return (2 * gleich) / (x.length + y.length);
  }

  /** Wie gleich klingen zwei Namen (0-1)? "Tom Tendo" / "Domtendo" = 0,97. */
  function punkte(gesagt, name) {
    const gruppe = flach(gesagt);
    return gruppe && flach(name) ? punkteFuer(gruppe, vorbereiten(name)) : 0;
  }

  // Woerter, die zum Befehl gehoeren und nie zum Titel.
  const BEFEHL = new Set(("hey hej harry hallo okay ok elfix elfiks elphix elphick elphicks elfickz "
    + "oeffne oeffnen offne oeffnet oeffnete starte starten starken start startet spiel spiele spielen spielt zeig zeige "
    // Artikel bleiben: "Der Herr der Ringe", und "das Not" ist Death Note.
    + "kannst du bitte mal mir mach mache schau schauen weiter weitermachen mit von "
    // Gattungswoerter: "Anime" klang wie das Video "Aniimo".
    + "anime animes serie serien film filme "
    + "open play show me please can you start watch continue").split(" "));

  // Ein Titel mit Vorbereitung: Klangschluessel einmal, nicht je Vergleich.
  function vorbereiten(titel) {
    const formen = [...new Set([flach(titel), deutschGesprochen(titel)])].filter(Boolean);
    // Der Haupttitel ohne Zusatz ("Code Geass: Lelouch of the Rebellion" ->
    // "Code Geass") - gesagt wird meist nur der.
    const haupt = String(titel || "").split(/[:\-–(\[]|\s(?:staffel|season|movie|film)\b/i)[0];
    const kurz = flach(haupt).split(" ").length >= 1 && flach(haupt) !== flach(titel) ? flach(haupt) : "";
    return {
      titel,
      woerter: Math.max(1, flach(titel).split(" ").length),
      formen,
      kurzformen: kurz && kurz.replace(/ /g, "").length >= 4 ? [kurz, deutschGesprochen(kurz)] : [],
      klaenge: [...new Set(formen.map(koelner).concat(kurz && kurz.replace(/ /g, "").length >= 4 ? [koelner(kurz), koelner(deutschGesprochen(kurz))] : []))]
        .filter((k) => k.length >= 3)
    };
  }

  function punkteFuer(gruppe, eintrag) {
    const klang = koelner(gruppe);
    let beste = 0;
    for (const k of eintrag.klaenge) {
      const laengen = Math.min(klang.length, k.length) / Math.max(klang.length, k.length);
      // Reiner Gleichklang bleibt knapp unter einem woertlichen Treffer: fuer
      // die Koelner Phonetik klingt "black" wie "Bleach" (ch = k).
      beste = Math.max(beste, aehnlich(klang, k) * (0.85 + 0.15 * laengen) * 0.97);
    }
    for (const form of [...eintrag.formen, ...(eintrag.kurzformen || [])]) beste = Math.max(beste, dice(gruppe, form));
    // Ein Klangschluessel aus zwei Ziffern passt zu zu vielem - kurze Gruppen
    // zaehlen nur, wenn auch die Buchstaben passen.
    if (klang.length < 3) beste = Math.min(beste, Math.max(...eintrag.formen.map((form) => dice(gruppe, form))));
    return beste;
  }

  /**
   * Der Titel aus der Liste, der im Gesagten steckt.
   * Liefert { titel, punkte, abstand, gruppe } oder null.
   *   schwelle - ab hier gilt er als gemeint (0.78)
   *   vorsprung - so weit muss er vor dem zweiten liegen (0.06)
   */
  function finden(text, titelListe, { schwelle = 0.72, vorsprung = 0.06 } = {}) {
    const worte = flach(text).split(" ").filter((wort) => wort && !BEFEHL.has(wort));
    if (!worte.length) return null;
    const eintraege = (titelListe || []).filter(Boolean).map((t) => (typeof t === "string" ? vorbereiten(t) : t));
    const bewertet = [];
    for (const eintrag of eintraege) {
      let beste = { punkte: 0, gruppe: "" };
      for (let laenge = 1; laenge <= Math.min(worte.length, eintrag.woerter + 2); laenge += 1) {
        for (let start = 0; start + laenge <= worte.length; start += 1) {
          const gruppe = worte.slice(start, start + laenge).join(" ");
          if (gruppe.replace(/ /g, "").length < 3) continue;
          const punkte = punkteFuer(gruppe, eintrag);
          if (punkte > beste.punkte) beste = { punkte, gruppe };
        }
      }
      // Wie viel vom Gesagten erklaert der Treffer? "black clary war" ist
      // nicht Bleach, nur weil "black" wie "Bleach" klingt - der Rest bliebe
      // unerklaert.
      const alles = worte.join("").length;
      const abdeckung = beste.gruppe ? beste.gruppe.replace(/ /g, "").length / alles : 0;
      // Angefangene Serien zuerst: bei aehnlichem Klang ist die gemeint, die
      // man gerade schaut.
      const vorsprungAngefangen = eintrag.angefangen ? 0.05 : 0;
      bewertet.push({ titel: eintrag.titel, angefangen: eintrag.angefangen === true, ...beste, rohPunkte: beste.punkte,
        punkte: beste.punkte - 0.2 * (1 - abdeckung) + (beste.punkte > 0 ? vorsprungAngefangen : 0) });
    }
    bewertet.sort((a, b) => b.punkte - a.punkte || flach(b.gruppe).length - flach(a.gruppe).length);
    let [erster, zweiter] = bewertet;
    // Der Bonus fuer Angefangenes entscheidet zwischen aehnlichen Titeln, macht
    // aber keinen zu schwachen Treffer zum Treffer: "ton wieder an" klang mit
    // Bonus wie "Game of Thrones" (roh 0,68) und sperrte den Grundbefehl
    // (E2E, 16.12.2026).
    if (!erster || erster.punkte < schwelle || erster.rohPunkte < schwelle - 0.03) return null;
    // Gleicher Anfang: "naruto schipperten" ist Naruto Shippuden, nicht
    // Naruto - der laengere Titel gewinnt, wenn er passt und mehr vom
    // Gesagten abdeckt.
    const laenger = bewertet.find((eintrag) => eintrag !== erster && eintrag.punkte >= schwelle
      && flach(eintrag.titel).startsWith(`${flach(erster.titel)} `)
      && flach(eintrag.gruppe).split(" ").length > flach(erster.gruppe).split(" ").length
      && flach(eintrag.gruppe).includes(flach(erster.gruppe)));
    if (laenger) {
      zweiter = bewertet.find((eintrag) => eintrag !== laenger && eintrag !== erster) || null;
      erster = laenger;
    }
    const luecke = erster.punkte - (zweiter ? zweiter.punkte : 0);
    // Woertlich gesagt schlaegt fast gleich klingend.
    const woertlich = (eintrag) => {
      const gruppe = flach(eintrag.gruppe);
      const titelForm = flach(eintrag.titel);
      const haupt = flach(String(eintrag.titel).split(/[:\-–(\[]/)[0]);
      return gruppe === titelForm || gruppe === haupt;
    };
    // Gleich klingend, aber nur einer davon angefangen: der gemeint ist, den
    // man schaut. Gemessen am 15.12.2026 mit echter Stimme: "Bleach oeffnen"
    // kam als "Blitz oeffnen" an, und ein nie geschauter Film "Blitz" in der
    // Watchlist gewann woertlich gegen Bleach (S8F14).
    const verwandt = (a, b) => flach(a.titel).startsWith(`${flach(b.titel)} `) || flach(b.titel).startsWith(`${flach(a.titel)} `);
    if (zweiter && luecke < vorsprung && erster.angefangen !== zweiter.angefangen && !verwandt(erster, zweiter)
      && Math.min(erster.rohPunkte, zweiter.rohPunkte) >= schwelle) {
      return { ...(erster.angefangen ? erster : zweiter), abstand: luecke };
    }
    if (zweiter && luecke < vorsprung && woertlich(erster) && !woertlich(zweiter)) return { ...erster, abstand: luecke };
    // Derselbe Anfang ("Naruto" / "Naruto Shippuden"): der laengere gewinnt
    // nur, wenn er auch gesagt wurde - sonst der kuerzere.
    if (zweiter && luecke < vorsprung) {
      const a = flach(erster.titel);
      const b = flach(zweiter.titel);
      if (b.startsWith(`${a} `) || a.startsWith(`${b} `)) {
        const kuerzer = a.length < b.length ? erster : zweiter;
        const laenger = kuerzer === erster ? zweiter : erster;
        const gewaehlt = flach(laenger.gruppe).split(" ").length > flach(kuerzer.gruppe).split(" ").length ? laenger : kuerzer;
        return { ...gewaehlt, abstand: luecke };
      }
      return null;
    }
    return { ...erster, abstand: luecke };
  }

  /**
   * Hat die Erkennung nur den mitgegebenen Kontext nachgeplappert? Gemessen:
   * Qwen3-ASR gab bei 2 von 116 Saetzen statt des Gesagten die Titelliste
   * zurueck. Drei oder mehr Bibliothekstitel in einem Satz sagt niemand.
   */
  function kontextEcho(text, titelListe) {
    const satz = ` ${flach(text)} `;
    let anzahl = 0;
    for (const titel of titelListe || []) {
      const form = flach(titel);
      if (form.length >= 4 && satz.includes(` ${form} `)) anzahl += 1;
      if (anzahl >= 3) return true;
    }
    return false;
  }

  return { finden, punkte, vorbereiten, koelner, deutschGesprochen, flach, kontextEcho };
}));
