"use strict";

/*
 * Die Einblendung beim Freischalten: unten rechts, gestapelt, mit Klang.
 *
 * Laeuft in der Oberflaeche und im Player. Die Klaenge entstehen hier aus
 * Oszillatoren - keine Datei, kein Netz. Je hoeher der Rang, desto voller; und
 * kommen mehrere Erfolge kurz nacheinander, steigt der Klang mit jedem eine
 * Stufe hoeher.
 */
(function (root) {
  const STAPEL_MAX = 4;
  const ABSTAND_MS = 750;
  const STEHT_MS = 6500;
  const KETTE_MS = 9000;

  // --- Klang -----------------------------------------------------------------

  // Tonleiter fuer die Kette: jede Meldung im Stapel klingt eine Stufe hoeher.
  const LEITER = [0, 2, 4, 7, 9, 12, 14, 16];
  // Halbtoene ueber dem Grundton. Bronze zwei Toene, ganz oben eine Fanfare.
  const MELODIEN = [
    [0, 7], [0, 4, 7], [0, 4, 7, 12], [0, 7, 12, 16], [0, 4, 7, 12, 16], [0, 7, 12, 16, 19],
    [0, 4, 7, 12, 16, 19], [0, 7, 12, 16, 19, 24], [0, 4, 7, 12, 16, 19, 24], [0, 4, 7, 12, 16, 19, 24, 28]
  ];
  const GEHEIM = [0, 6, 3, 9, 12];

  /** Legt den Klang in einen AudioContext (auch OfflineAudioContext). Gibt die Laenge in Sekunden zurueck. */
  function klang(kontext, { rang = 0, geheim = false, stufe = 0, laut = 0.5, ziel = kontext.destination, ab = kontext.currentTime } = {}) {
    const melodie = geheim ? GEHEIM : MELODIEN[Math.max(0, Math.min(MELODIEN.length - 1, rang))];
    const grund = 392 * 2 ** (LEITER[Math.min(stufe, LEITER.length - 1)] / 12);
    const takt = geheim ? 0.11 : 0.085;
    const dauer = 0.9 + rang * 0.16 + (geheim ? 0.6 : 0);
    const ende = ab + melodie.length * takt + dauer;

    const summe = kontext.createGain();
    // Quadratisch: der Regler fuehlt sich so gleichmaessig an.
    summe.gain.value = Math.min(1, Math.max(0, laut)) ** 2 * 0.9;
    const bremse = kontext.createDynamicsCompressor();
    bremse.threshold.value = -14;
    bremse.ratio.value = 8;
    bremse.connect(summe).connect(ziel);
    // Ein kurzes Echo macht den Raum - lang bei hohen Raengen.
    const trocken = kontext.createGain();
    const echo = kontext.createDelay(1);
    const zurueck = kontext.createGain();
    echo.delayTime.value = 0.13;
    zurueck.gain.value = Math.min(0.42, 0.16 + rang * 0.03);
    trocken.connect(bremse);
    trocken.connect(echo);
    echo.connect(zurueck).connect(echo);
    zurueck.connect(bremse);

    const ton = (hz, start, laenge, pegel, form = "sine") => {
      const quelle = kontext.createOscillator();
      const huelle = kontext.createGain();
      quelle.type = form;
      quelle.frequency.value = hz;
      huelle.gain.setValueAtTime(0, start);
      huelle.gain.linearRampToValueAtTime(pegel, start + 0.008);
      huelle.gain.exponentialRampToValueAtTime(0.0001, start + laenge);
      quelle.connect(huelle).connect(trocken);
      quelle.start(start);
      quelle.stop(start + laenge + 0.02);
      return quelle;
    };
    // Eine Glocke: Grundton, Oktave und ein schiefer Oberton, der schnell verschwindet.
    const glocke = (hz, start, laenge, pegel) => {
      ton(hz, start, laenge, pegel, "triangle");
      ton(hz * 2, start, laenge * 0.6, pegel * 0.35);
      ton(hz * 3.01, start, laenge * 0.22, pegel * 0.22);
    };
    melodie.forEach((halb, i) => {
      const letzter = i === melodie.length - 1;
      glocke(grund * 2 ** (halb / 12), ab + i * takt, letzter ? dauer : 0.42, letzter ? 0.34 : 0.24);
    });
    const schluss = ab + (melodie.length - 1) * takt;
    // Ab Gold ein Wumms, ab Diamant ein Akkord darunter, ab Grossmeister ein Aufschwung davor.
    if (rang >= 2 || geheim) {
      const bass = ton(geheim ? 98 : 130.8, schluss, 0.55, 0.42);
      bass.frequency.setValueAtTime(geheim ? 98 : 130.8, schluss);
      bass.frequency.exponentialRampToValueAtTime(49, schluss + 0.3);
    }
    if (rang >= 4) for (const halb of [0, 4, 7, 12]) ton(grund / 2 * 2 ** (halb / 12), schluss, dauer * 1.1, 0.07, "sawtooth");
    if (rang >= 6) {
      const schwung = ton(grund / 2, ab, melodie.length * takt, 0.09, "sawtooth");
      schwung.frequency.setValueAtTime(grund / 2, ab);
      schwung.frequency.exponentialRampToValueAtTime(grund * 2, schluss);
    }
    // Glitzern: kurze hohe Toene, mehr mit jedem Rang. Fest gestreut, damit ein Rang immer gleich klingt.
    for (let i = 0; i < rang * 2; i += 1) ton(grund * 4 * 2 ** (LEITER[(i * 5) % LEITER.length] / 12), schluss + 0.06 + i * 0.045, 0.16, 0.05);
    return ende - ab + 0.5;
  }

  // --- Einblendung ---------------------------------------------------------------

  const el = (art, klasse, inhalt) => { const k = document.createElement(art); k.className = klasse; if (inhalt) k.textContent = inhalt; return k; };

  /**
   * @param {{ bereit?: () => boolean, oeffnen?: () => void, ansage?: string }} optionen
   *   bereit: solange falsch, warten die Meldungen - etwa, wenn eine Anbieterseite darueberliegt
   */
  function erstellen({ bereit = () => true, oeffnen = null } = {}) {
    const warten = [];
    const stapel = el("div", "erfolg-stapel");
    stapel.setAttribute("role", "status");
    stapel.setAttribute("aria-live", "polite");
    let kontext = null; let uhr = 0; let kette = 0; let zuletzt = -Infinity;

    function toenen(meldung) {
      if (!meldung.ton || !(meldung.laut > 0)) return;
      try {
        const Audio = root.AudioContext || root.webkitAudioContext;
        kontext ||= new Audio();
        const los = () => klang(kontext, { rang: meldung.rang, geheim: meldung.rangName === "Geheim", stufe: kette, laut: meldung.laut / 100, ab: kontext.currentTime + 0.02 });
        if (kontext.state === "suspended") kontext.resume().then(los).catch(() => {}); else los();
      } catch { /* Ohne Ton bleibt die Karte. */ }
    }

    function karte(meldung) {
      const k = el(oeffnen ? "button" : "div", `erfolg-karte erfolg-rang-${meldung.rangName === "Geheim" ? "geheim" : meldung.rang}`);
      if (oeffnen) { k.type = "button"; k.addEventListener("click", () => { weg(k); oeffnen(); }); }
      const bild = el("span", "erfolg-bild", meldung.zeichen);
      const text = el("span", "erfolg-text");
      const kopf = meldung.kopf || [meldung.rangName, meldung.meisterung, meldung.stufen > 1 ? `+${meldung.stufen} Stufen` : ""].filter(Boolean).join(" · ");
      text.append(el("small", "", kopf), el("strong", "", meldung.name), el("span", "", meldung.text));
      k.append(bild, text, el("b", "erfolg-punkte", `+${meldung.punkte}`));
      return k;
    }

    function weg(k) {
      if (k.dataset.weg) return;
      k.dataset.weg = "1";
      setTimeout(() => k.remove(), 260);
    }

    function weiter() {
      uhr = 0;
      if (!warten.length) return;
      if (document.hidden || !bereit()) { uhr = setTimeout(weiter, 1000); return; }
      // Im Vollbild liegt nur das Vollbild-Element oben - dort muss der Stapel hinein.
      const heim = document.fullscreenElement && document.fullscreenElement.tagName !== "VIDEO" ? document.fullscreenElement
        : [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
      if (stapel.parentElement !== heim) heim.append(stapel);
      const meldung = warten.shift();
      const jetzt = performance.now();
      kette = jetzt - zuletzt < KETTE_MS ? kette + 1 : 0;
      zuletzt = jetzt;
      const stehend = [...stapel.children].filter((k) => !k.dataset.weg);
      if (stehend.length >= STAPEL_MAX) weg(stehend[0]);
      const k = karte(meldung);
      stapel.append(k);
      toenen(meldung);
      setTimeout(() => weg(k), STEHT_MS + meldung.rang * 300);
      uhr = setTimeout(weiter, ABSTAND_MS + meldung.rang * 60);
    }

    return {
      zeigen(meldungen) {
        for (const m of Array.isArray(meldungen) ? meldungen : []) if (m?.name) warten.push(m);
        if (!uhr) weiter();
      },
      wartend: () => warten.length
    };
  }

  root.ELFIX_ERFOLGE = { erstellen, klang };
})(globalThis);
