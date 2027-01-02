"use strict";

/*
 * Das Freunde-Menue am rechten Rand des eigenen Players (31.12.2026).
 *
 * Es ist dasselbe Menue wie im Hauptfenster (profil-ui.js) - Liste, Anfragen,
 * Code, Chat, Vergleich, Einstellungen, Rangliste -, nur ohne die Profile und
 * nicht modal: der Film daneben laeuft weiter und bleibt bedienbar. Ein Freund
 * hat eine eigene Seite, "zurueck" fuehrt zur Liste.
 *
 * Ausgefuehrt wird alles im Hauptprozess; der prueft auch, welche Auftraege von
 * hier kommen duerfen.
 */
(() => {
  const bruecke = window.elfixSpieler || {};
  const knopf = document.getElementById("freundeKnopf");
  const panel = document.getElementById("freundePanel");
  if (!knopf || !panel || !bruecke.freundeStand || !window.ProfilUi) return;

  const wege = { freundeSchalten: "schalten", freundeTeilen: "teilen", freundeVergleichen: "vergleichen", freundeAuftrag: "auftrag", freundeNotiz: "notiz",
    freundeVerstecken: "verstecken", freundeLoeschen: "loeschen", freundeEinladen: "einladen", freundeEinladung: "einladung", freundeMitschauen: "mitschauen",
    freundeMitantwort: "mitantwort", freundeSchreiben: "schreiben", freundeEmpfehlen: "empfehlen", freundeReagieren: "reagieren",
    freundeEmpfehlungNehmen: "empfehlung-nehmen", freundeSeite: "seite", freundeUebersicht: "uebersicht", freundeLink: "link",
    freundeTitelwahl: "titelwahl", freundeVerabreden: "verabreden", freundeTermin: "termin", freundeTerminStarten: "termin-starten",
    freundeAussuchen: "aussuchen", freundeWischen: "wischen", freundeTrefferNehmen: "treffer-nehmen" };
  const api = Object.fromEntries(Object.entries(wege).map(([name, kanal]) => [name, (...werte) => bruecke.freundeRuf(`freunde:${kanal}`, ...werte)]));
  api.profilStand = () => bruecke.freundeStand();
  api.erfolgeWaehlen = (wahl) => bruecke.freundeRuf("erfolge:waehlen", wahl);

  const menue = window.ProfilUi.erstellen(panel, {
    api, nurFreunde: true,
    kopieren: (text) => bruecke.kopieren(text),
    erfolgZeigen: (meldungen) => { if (typeof erfolgAnzeige !== "undefined") erfolgAnzeige?.zeigen(meldungen); },
    aufStand: ({ einladungen, fragenMit, freunde }) => {
      const offen = einladungen.length + fragenMit.length + (freunde.gewollt ? freunde.anfragen.length + freunde.freunde.reduce((s, f) => s + (f.ungelesen || 0), 0) : 0);
      if (offen) knopf.dataset.ungelesen = String(Math.min(99, offen));
      else knopf.removeAttribute("data-ungelesen");
    }
  });

  function oeffnen() {
    menue.oeffnen();
    knopf.setAttribute("aria-expanded", "true");
    if (typeof schichtenZeigen === "function") schichtenZeigen();
  }
  function geschlossen() {
    if (knopf.getAttribute("aria-expanded") === "false") return;
    knopf.setAttribute("aria-expanded", "false");
    knopf.focus();
  }
  // Das "close"-Ereignis kommt erst mit dem naechsten Bild; hier soll es sofort stimmen.
  const schliessen = () => { if (panel.open) { panel.close(); geschlossen(); } };
  panel.addEventListener("close", geschlossen);
  knopf.addEventListener("click", () => { if (panel.open) schliessen(); else oeffnen(); });
  panel.addEventListener("keydown", (ereignis) => {
    if (ereignis.key === "Escape") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      if (!menue.zurueck()) schliessen();
      return;
    }
    // In Feldern und Klappen gehoeren die Tasten dem Menue, nicht dem Film.
    if (ereignis.target.matches?.("input, textarea, select, summary")) ereignis.stopPropagation();
  });
  bruecke.aufFreunde((stand) => menue.setzen(stand));
  Promise.resolve(bruecke.freundeStand()).then((stand) => menue.setzen(stand)).catch(() => {});

  window.ElfixSpielerFreunde = { oeffnen, schliessen, istOffen: () => panel.open };
})();
