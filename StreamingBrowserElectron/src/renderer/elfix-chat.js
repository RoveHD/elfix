"use strict";

/*
 * Der Hey-ELFIX-Chat unten rechts (23.12.2026: "livechat maessig, ausklappbar").
 *
 * Er ist nur ein zweites Fenster auf denselben Assistenten: ein getippter Satz
 * nimmt den Weg eines gesprochenen, und was gesprochen wurde, steht hier
 * ebenfalls. Der Verlauf lebt nur im Arbeitsspeicher und ist nach dem Beenden
 * weg. Texte landen ausschliesslich ueber textContent auf der Seite - Titel und
 * Kanalnamen kommen von fremden Seiten.
 */
(() => {
  const HOECHSTENS = 60;
  const BEISPIELE = ["Was kannst du?", "Schlag mir einen Anime vor", "Öffne die Watchlist"];
  const PHASEN = { zuhoeren: "Ich höre …", verstehen: "Verstehe …", verarbeiten: "Ich denke nach …", ausfuehren: "Wird erledigt …" };
  const LEISTE = `
    <button type="button" class="elfix-chat-knopf" aria-expanded="false" aria-controls="elfixChatFenster" title="Hey ELFIX – Chat">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 20l1.6-4.4A7.5 7.5 0 1 1 20 11.5z"/><path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01"/></svg>
      <i class="elfix-chat-punkt" hidden></i>
    </button>
    <section class="elfix-chat-fenster" id="elfixChatFenster" role="dialog" aria-label="Chat mit Hey ELFIX" hidden>
      <header><span class="elfix-chat-name"><strong>Hey ELFIX</strong><small></small></span>
        <button type="button" data-tun="leeren" title="Verlauf leeren" aria-label="Verlauf leeren">⌫</button>
        <button type="button" data-tun="zu" title="Einklappen" aria-label="Einklappen">⌄</button></header>
      <div class="elfix-chat-verlauf" role="log" aria-live="polite" tabindex="0"></div>
      <form><input type="text" maxlength="200" autocomplete="off" placeholder="Nachricht an ELFIX …" aria-label="Nachricht an ELFIX">
        <button type="button" data-tun="mikrofon" title="Sprechen" aria-label="Sprechen"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
        <button type="submit" title="Senden" aria-label="Senden"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7"/></svg></button></form>
    </section>`;

  /** wege: sagen(satz) -> {ok}, waehlen(nummer) -> bool, sprechen(), kiAn() -> bool */
  function erstellen(huelle, wege) {
    huelle.innerHTML = LEISTE;
    const knopf = huelle.querySelector(".elfix-chat-knopf");
    const punkt = huelle.querySelector(".elfix-chat-punkt");
    const fenster = huelle.querySelector(".elfix-chat-fenster");
    const verlauf = huelle.querySelector(".elfix-chat-verlauf");
    const lage = huelle.querySelector(".elfix-chat-name small");
    const eingabe = huelle.querySelector("input");
    const senden = huelle.querySelector("button[type=submit]");
    let tippt = null;
    let laeuft = false;
    let antworten = 0;

    const offen = () => !huelle.hidden && !fenster.hidden;
    const nachUnten = () => { verlauf.scrollTop = verlauf.scrollHeight; };

    function element(klasse, text) {
      const neu = document.createElement("div");
      neu.className = klasse;
      neu.textContent = text;
      return neu;
    }

    function anhaengen(neu) {
      verlauf.querySelector(".elfix-chat-start")?.remove();
      verlauf.append(neu);
      if (tippt) verlauf.append(tippt);
      const zeilen = verlauf.querySelectorAll(":scope > :not(.elfix-chat-tippt)");
      for (let i = 0; i < zeilen.length - HOECHSTENS; i += 1) zeilen[i].remove();
      nachUnten();
    }

    function nachricht(wer, text) {
      const inhalt = String(text || "").trim();
      if (!inhalt) return;
      anhaengen(element(`elfix-chat-blase von-${wer}`, inhalt));
      if (wer === "elfix" && !offen()) punkt.hidden = false;
    }

    function phase(name) {
      const text = PHASEN[name] || "";
      lage.textContent = text || (wege.kiAn() ? "Bereit" : "Nur feste Befehle – KI ist aus");
      if (!text || name === "zuhoeren") { tippt?.remove(); tippt = null; return; }
      if (!tippt) {
        tippt = element("elfix-chat-blase von-elfix elfix-chat-tippt", "");
        tippt.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
      }
      tippt.setAttribute("aria-label", text);
      verlauf.append(tippt);
      nachUnten();
    }

    function begruessen() {
      const start = element("elfix-chat-start", "Schreib mir, was du willst: eine Serie öffnen, etwas suchen, eine Einstellung ändern.");
      const reihe = element("elfix-chat-beispiele", "");
      for (const satz of BEISPIELE) {
        const vorschlag = document.createElement("button");
        vorschlag.type = "button";
        vorschlag.textContent = satz;
        vorschlag.addEventListener("click", () => absenden(satz));
        reihe.append(vorschlag);
      }
      start.append(reihe);
      verlauf.replaceChildren(start);
    }

    async function absenden(roh) {
      const satz = String(roh || "").trim().slice(0, 200);
      if (!satz || laeuft) return;
      laeuft = true;
      senden.disabled = true;
      nachricht("mir", satz);
      phase("verarbeiten");
      const vorher = antworten;
      let ergebnis = null;
      try { ergebnis = await wege.sagen(satz); } catch { ergebnis = null; }
      laeuft = false;
      senden.disabled = false;
      phase("bereit");
      // Kein Erfolg ohne Beleg: kam keine Antwort, steht das auch da.
      if (antworten === vorher) {
        nachricht("elfix", ergebnis?.ok ? "Dazu habe ich keine Antwort." : "Das hat gerade nicht geklappt. Versuch es bitte noch einmal.");
      }
    }

    function auswahl(kandidaten) {
      const reihe = element("elfix-chat-wahl", "");
      for (const kandidat of kandidaten.slice(0, 10)) {
        const wahl = document.createElement("button");
        wahl.type = "button";
        wahl.textContent = `${kandidat.nummer}. ${kandidat.titel || ""}`;
        const herkunft = kandidat.art === "favorit" ? "Watchlist" : String(kandidat.anbieter || "");
        if (herkunft) wahl.append(Object.assign(document.createElement("small"), { textContent: herkunft }));
        wahl.addEventListener("click", async () => {
          const geoeffnet = await Promise.resolve(wege.waehlen(kandidat.nummer)).catch(() => false);
          if (!geoeffnet) nachricht("elfix", "Die Auswahl ist abgelaufen. Frag mich einfach noch einmal.");
        });
        reihe.append(wahl);
      }
      if (reihe.childElementCount) anhaengen(reihe);
    }

    /** Dieselben Ereignisse, die auch die Kopfzeile bekommt. */
    function ereignis(e) {
      if (e?.typ === "gesagt") nachricht("mir", e.text);
      else if (e?.typ === "antwort") {
        // "Suche ..." ist ein Zwischenstand, die Antwort kommt noch.
        if (e.art !== "laeuft") antworten += 1;
        nachricht("elfix", e.text);
      } else if (e?.typ === "auswahl" && Array.isArray(e.kandidaten)) { antworten += 1; auswahl(e.kandidaten); }
      else if (e?.typ === "anfrage" && e.text) { antworten += 1; nachricht("elfix", `Ich suche nach „${String(e.text).trim()}“.`); }
      else if (e?.typ === "phase") { if (!laeuft || PHASEN[e.phase]) phase(e.phase); }
      else if (e?.typ === "nichts" && !e.still) phase("bereit");
    }

    function klappen(auf) {
      fenster.hidden = !auf;
      huelle.classList.toggle("is-offen", auf);
      knopf.setAttribute("aria-expanded", String(auf));
      if (!auf) { knopf.focus({ preventScroll: true }); return; }
      punkt.hidden = true;
      if (!laeuft) phase("bereit");
      nachUnten();
      eingabe.focus({ preventScroll: true });
    }

    function leeren() {
      tippt = null;
      begruessen();
      if (laeuft) phase("verarbeiten");
      eingabe.focus({ preventScroll: true });
    }

    knopf.addEventListener("click", () => klappen(fenster.hidden));
    huelle.querySelector('[data-tun="zu"]').addEventListener("click", () => klappen(false));
    huelle.querySelector('[data-tun="leeren"]').addEventListener("click", leeren);
    huelle.querySelector('[data-tun="mikrofon"]').addEventListener("click", () => wege.sprechen());
    huelle.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (laeuft) return;
      const satz = eingabe.value;
      eingabe.value = "";
      absenden(satz);
    });
    // Tasten gehoeren hier dem Tippen, nicht den Tastenkuerzeln der Oberflaeche.
    fenster.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") klappen(false);
    });

    begruessen();
    return {
      ereignis,
      offen,
      zeigen(an) { huelle.hidden = !an; document.body.classList.toggle("hat-elfix-chat", an); }
    };
  }

  window.ElfixChat = { erstellen };
})();
