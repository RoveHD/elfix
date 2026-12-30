"use strict";

/*
 * Die Freunde-Schublade am rechten Rand des eigenen Players (30.12.2026) - das
 * Gegenstueck zum Chat links: wer ist da, was schauen sie, mitschauen,
 * einladen, kurz schreiben, ohne das Video zu verlassen.
 *
 * Der Hauptprozess schickt den Stand und fuehrt die Auftraege aus. Namen, Titel
 * und Nachrichten kommen von anderen Menschen: ausnahmslos textContent.
 */
(() => {
  const bruecke = window.elfixSpieler || {};
  const knopf = document.getElementById("freundeKnopf");
  const panel = document.getElementById("freundePanel");
  if (!knopf || !panel || !bruecke.freundeStand) return;
  const zu = document.getElementById("freundeZu");
  const meldung = document.getElementById("freundeMeldung");
  const liste = document.getElementById("freundeListe");

  let stand = { an: false, freunde: [], fragen: [], einladungen: [], gefragt: [] };
  let offenerFreund = "";
  let verlauf = [];
  let entwurf = "";
  let gezeichnet = "";
  let meldeUhr = 0;

  const el = (art, klasse, inhalt = "") => {
    const knoten = document.createElement(art);
    if (klasse) knoten.className = klasse;
    if (inhalt) knoten.textContent = String(inhalt).slice(0, 1000);
    return knoten;
  };

  function melden(text) {
    clearTimeout(meldeUhr);
    meldung.textContent = String(text || "").slice(0, 200);
    if (text) meldeUhr = setTimeout(() => { meldung.textContent = ""; }, 6000);
  }

  async function tun(art, id, wert) {
    const antwort = await Promise.resolve(bruecke.freundeTun(art, id, wert)).catch(() => null);
    melden(antwort?.ok ? antwort.text : antwort?.text || "Das hat nicht geklappt.");
    return antwort;
  }

  function aktion(text, haupt, handlung) {
    const k = el("button", haupt ? "ist-haupt" : "", text);
    k.type = "button";
    k.addEventListener("click", async () => {
      k.disabled = true;
      await handlung();
      k.disabled = false;
    });
    return k;
  }

  function kreis(person) {
    const k = el("span", "freundBild", person.kuerzel);
    if (/^#[0-9a-f]{6}$/i.test(person.farbe || "")) k.style.background = person.farbe;
    k.classList.toggle("ist-da", person.online === true);
    k.setAttribute("aria-hidden", "true");
    return k;
  }

  function karte(person, unter, knoepfe) {
    const zeile = el("section", "freundKarte");
    const kopf = el("div", "freundKopf");
    const text = el("div", "freundText");
    text.append(el("strong", "", person.name), el("small", "", unter));
    kopf.append(kreis(person), text);
    zeile.append(kopf);
    if (knoepfe.length) {
      const reihe = el("div", "freundKnoepfe");
      reihe.append(...knoepfe);
      zeile.append(reihe);
    }
    return zeile;
  }

  async function schreibenAufklappen(id) {
    offenerFreund = offenerFreund === id ? "" : id;
    entwurf = "";
    verlauf = [];
    if (offenerFreund) {
      const antwort = await Promise.resolve(bruecke.freundeTun("verlauf", id)).catch(() => null);
      if (offenerFreund !== id) return;
      verlauf = antwort?.verlauf || [];
    }
    zeichnen(true);
    liste.querySelector(".freundSchreiben textarea")?.focus();
  }

  function schreiben(freund) {
    const kasten = el("div", "freundSchreiben");
    const zeilen = el("div", "freundVerlauf");
    for (const n of verlauf) zeilen.append(el("p", n.eigen ? "ist-eigen" : "", n.text));
    if (!verlauf.length) zeilen.append(el("small", "", "Noch keine Nachrichten."));
    const form = el("form", "");
    const feld = el("textarea", "");
    Object.assign(feld, { rows: 1, maxLength: 500, placeholder: `Nachricht an ${freund.name}`, value: entwurf });
    feld.setAttribute("aria-label", feld.placeholder);
    feld.addEventListener("input", () => { entwurf = feld.value; });
    feld.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    form.append(feld, Object.assign(el("button", "ist-haupt", "Senden"), { type: "submit" }));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = feld.value.trim();
      if (!text) return;
      const antwort = await tun("schreiben", freund.id, text);
      if (!antwort?.ok) return;
      if (entwurf.trim() === text) entwurf = "";
      verlauf = antwort.verlauf || verlauf;
      zeichnen(true);
      liste.querySelector(".freundSchreiben textarea")?.focus();
    });
    kasten.append(zeilen, form);
    queueMicrotask(() => { zeilen.scrollTop = zeilen.scrollHeight; });
    return kasten;
  }

  function zeichnen(erzwingen = false) {
    const offen = stand.fragen.length + stand.einladungen.length + stand.freunde.reduce((s, f) => s + (f.ungelesen || 0), 0);
    if (offen) knopf.dataset.ungelesen = String(Math.min(99, offen));
    else knopf.removeAttribute("data-ungelesen");
    if (panel.hidden) return;
    // Der Stand kommt oft und meist unveraendert. Neu gezeichnet verloere das
    // Textfeld den Fokus und die Liste ihre Stelle.
    const jetzt = JSON.stringify([stand, offenerFreund, verlauf]);
    if (!erzwingen && jetzt === gezeichnet) return;
    gezeichnet = jetzt;
    const tippt = document.activeElement?.closest?.(".freundSchreiben") ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    const stelle = liste.scrollTop;
    const kinder = [];
    if (!stand.an) kinder.push(el("p", "freundHinweis", "Freunde sind für dieses Profil ausgeschaltet. Einschalten kannst du sie unter „Profile & Freunde“."));
    for (const f of stand.fragen) {
      kinder.push(karte(f, "möchte mitschauen", [aktion("Annehmen", true, () => tun("annehmen", f.id)), aktion("Ablehnen", false, () => tun("ablehnen", f.id))]));
    }
    for (const f of stand.einladungen) {
      kinder.push(karte(f, f.titel ? `lädt dich ein: ${f.titel}` : "lädt dich zur Watchparty ein",
        [aktion("Beitreten", true, () => tun("einladung-ja", f.id)), aktion("Ablehnen", false, () => tun("einladung-nein", f.id))]));
    }
    for (const f of stand.freunde) {
      const knoepfe = [];
      if (f.online && !f.stoeren && !f.zusammen) knoepfe.push(aktion("Einladen", !f.schaut, () => tun("einladen", f.id)));
      if (f.schaut && !f.stoeren && !f.zusammen) {
        const k = aktion(stand.gefragt.includes(f.id) ? "Gefragt …" : "Mitschauen", true, () => tun("mitschauen", f.id));
        k.disabled = stand.gefragt.includes(f.id);
        knoepfe.unshift(k);
      }
      if (f.post) knoepfe.push(aktion(f.ungelesen ? `Nachrichten (${f.ungelesen})` : "Schreiben", false, () => schreibenAufklappen(f.id)));
      const k = karte(f, f.lage, knoepfe);
      if (f.id === offenerFreund) k.append(schreiben(f));
      kinder.push(k);
    }
    if (stand.an && !stand.freunde.length) kinder.push(el("p", "freundHinweis", "Noch keine Freunde. Deinen Freundescode findest du unter „Profile & Freunde“."));
    liste.replaceChildren(...kinder);
    liste.scrollTop = stelle;
    if (tippt) {
      const feld = liste.querySelector(".freundSchreiben textarea");
      feld?.focus();
      feld?.setSelectionRange(...tippt);
    }
  }

  async function uebernehmen(neu) {
    if (!neu || !Array.isArray(neu.freunde)) return;
    const vorher = stand.freunde.find((f) => f.id === offenerFreund)?.letzte;
    stand = { an: false, fragen: [], einladungen: [], gefragt: [], ...neu };
    const nachher = stand.freunde.find((f) => f.id === offenerFreund);
    if (offenerFreund && !nachher) offenerFreund = "";
    if (nachher && !panel.hidden && nachher.letzte !== vorher) {
      const id = offenerFreund;
      const antwort = await Promise.resolve(bruecke.freundeTun("verlauf", id)).catch(() => null);
      if (antwort?.ok && offenerFreund === id) verlauf = antwort.verlauf;
    }
    zeichnen();
  }

  function oeffnen() {
    panel.hidden = false;
    knopf.setAttribute("aria-expanded", "true");
    if (typeof schichtenZeigen === "function") schichtenZeigen();
    zeichnen(true);
    zu.focus();
  }

  function schliessen() {
    if (panel.hidden) return;
    panel.hidden = true;
    offenerFreund = "";
    knopf.setAttribute("aria-expanded", "false");
    knopf.focus();
  }

  knopf.addEventListener("click", () => { if (panel.hidden) oeffnen(); else schliessen(); });
  zu.addEventListener("click", schliessen);
  panel.addEventListener("keydown", (ereignis) => {
    if (ereignis.key !== "Escape") return;
    ereignis.preventDefault();
    ereignis.stopPropagation();
    schliessen();
  });
  bruecke.aufFreunde(uebernehmen);
  Promise.resolve(bruecke.freundeStand()).then(uebernehmen).catch(() => {});

  window.ElfixSpielerFreunde = { oeffnen, schliessen, istOffen: () => !panel.hidden };
})();
