"use strict";

/*
 * Profile und Freunde - das Fenster am rechten Rand (30.12.2026).
 *
 * Es zeigt nur, was der Hauptprozess als Stand schickt, und schickt Auftraege
 * zurueck; jede Antwort bringt { ok, text, stand } mit. Namen, Titel und
 * Raumcodes kommen von anderen Menschen und landen ausschliesslich ueber
 * textContent auf der Seite.
 *
 * Neu gezeichnet wird je Abschnitt und nur, wenn sich dessen Inhalt geaendert
 * hat: der Stand kommt auch, waehrend jemand gerade einen Namen tippt.
 */
(() => {
  function el(art, klasse, inhalt, eigenschaften = {}) {
    const knoten = document.createElement(art);
    if (klasse) knoten.className = klasse;
    if (inhalt !== undefined && inhalt !== null) knoten.textContent = inhalt;
    for (const [name, wert] of Object.entries(eigenschaften)) {
      if (name.includes("-")) knoten.setAttribute(name, wert);
      else knoten[name] = wert;
    }
    return knoten;
  }

  const kuerzel = (profil) => profil?.zeichen
    || (String(profil?.name || "?").trim().split(/\s+/).map((wort) => [...wort][0] || "").slice(0, 2).join("") || "?").toUpperCase();

  function bild(profil, klasse = "") {
    const kreis = el("span", `profil-bild ${klasse}`.trim(), profil?.bild ? "" : kuerzel(profil), { "aria-hidden": "true" });
    if (profil?.bild) kreis.append(el("img", "", null, { src: profil.bild, alt: "" }));
    kreis.style.setProperty("--profil-farbe", profil?.farbe || "var(--accent)");
    return kreis;
  }

  /**
   * Ein Titelbild, das nie als kaputter Rahmen stehen bleibt. Bricht das Laden ab,
   * gibt es einen zweiten Versuch; klappt auch der nicht, steht dort `ersatz()`.
   */
  function titelbild(adresse, ersatz) {
    if (!adresse) return ersatz();
    const poster = el("img", "", null, { alt: "", loading: "lazy", referrerPolicy: "no-referrer", src: adresse });
    let versuche = /^https?:/i.test(adresse) ? 1 : 0;
    poster.addEventListener("error", () => {
      if (versuche <= 0) { poster.replaceWith(ersatz()); return; }
      versuche -= 1;
      setTimeout(() => { poster.src = adresse; }, 1200);
    });
    return poster;
  }
  const anfang = (titel, klasse) => el("span", klasse, ([...String(titel || "").trim()][0] || "?").toUpperCase(), { "aria-hidden": "true" });

  function schautText(spielt) {
    if (!spielt?.titel) return "";
    const folge = spielt.staffel && spielt.folge ? ` · S${spielt.staffel} F${spielt.folge}` : spielt.folge ? ` · Folge ${spielt.folge}` : "";
    return `Schaut gerade ${spielt.titel}${folge}`;
  }

  function zuletztText(zeit, jetzt = Date.now()) {
    const minuten = Math.floor((jetzt - Number(zeit)) / 60000);
    if (!(Number(zeit) > 0) || !Number.isFinite(minuten)) return "Offline";
    if (minuten < 2) return "Gerade eben da";
    if (minuten < 60) return `Vor ${minuten} Minuten da`;
    if (minuten < 24 * 60) return minuten < 120 ? "Vor einer Stunde da" : `Vor ${Math.floor(minuten / 60)} Stunden da`;
    const tage = Math.floor(minuten / 1440);
    return tage === 1 ? "Gestern da" : tage < 60 ? `Vor ${tage} Tagen da` : "Lange nicht da";
  }

  const stundenText = (sekunden) => {
    const minuten = Math.round((Number(sekunden) || 0) / 60);
    return minuten < 60 ? `${minuten} min` : `${Math.floor(minuten / 60)} h${minuten % 60 && minuten < 600 ? ` ${minuten % 60} min` : ""}`;
  };
  const folgeText = (s) => (s.fertig ? "fertig" : s.folge ? `S${s.staffel || 1} F${s.folge}` : "angefangen");

  /** Ein Bild auf 128 Pixel zuschneiden - klein genug fuer den Abgleich. */
  async function zuschneiden(quelle) {
    const roh = el("img", "", null, { src: quelle });
    await roh.decode();
    const kante = Math.min(roh.naturalWidth, roh.naturalHeight);
    const flaeche = el("canvas", "", null, { width: 128, height: 128 });
    // Hochkant liegt das Gesicht oben, nicht in der Mitte.
    flaeche.getContext("2d").drawImage(roh, (roh.naturalWidth - kante) / 2, (roh.naturalHeight - kante) * 0.12, kante, kante, 0, 0, 128, 128);
    for (const guete of [0.82, 0.65, 0.45, 0.25]) {
      const fertig = flaeche.toDataURL("image/webp", guete);
      if (fertig.length < 13000) return fertig;
    }
    throw new Error("Das Bild ist zu groß.");
  }

  /**
   * wege: api (die Aufrufe aus preload.js), hinweis(text), kopieren(text),
   *       aufStand(stand) - fuer den Knopf in der Kopfzeile und die Zahl,
   *       titel() - [{ id, titel, bild }], die Watchlist fuer Profilbilder,
   *       nurFreunde - die Schublade im Player: ohne Profile, und der Film
   *       daneben bleibt bedienbar.
   */
  function erstellen(dialog, wege) {
    const { api, nurFreunde = false } = wege;
    dialog.classList.toggle("im-player", nurFreunde);
    let stand = null;
    let bearbeitet = null; // Id eines Profils, "neu" oder null
    let beschaeftigt = false;
    const gezeichnet = new Map();

    const kopf = el("header", "profil-kopf");
    const zu = el("button", "profil-zu", "✕", { type: "button", title: "Schließen", "aria-label": "Schließen" });
    kopf.append(el("h2", "", nurFreunde ? "Freunde" : "Profile & Freunde"), zu);
    const meldung = el("p", "profil-meldung", "", { hidden: true, "aria-live": "polite" });
    // Drei Reiter und die Seite eines einzelnen Freundes. Fragen von Freunden
    // stehen ueberall oben.
    const REITER = { profile: ["Profile", ["zeit", "profile", "geraet"]],
      freunde: ["Freunde", ["status", "lage", "anfragen", "termine", "liste", "code", "freunde", "blockiert", "versteckt", "fuss"]],
      erfolge: ["Erfolge", ["rangliste", "aktivitaeten", "erfolge"]], freund: ["", ["person", "gespraech", "vergleich", "notizen"]] };
    const teile = Object.fromEntries(["einladungen", ...Object.values(REITER).flatMap(([, namen]) => namen)]
      .map((name) => [name, el("section", `profil-teil teil-${name}`)]));
    let reiter = nurFreunde ? "freunde" : "profile";
    let freundId = "";
    const leiste = el("nav", "profil-reiter", null, { "aria-label": "Bereiche" });
    for (const [name, [text]] of Object.entries(REITER)) {
      if (!text || (nurFreunde && name === "profile")) continue;
      const k = el("button", "", text, { type: "button" });
      k.dataset.reiter = name;
      k.addEventListener("click", () => zeigen(name));
      leiste.append(k);
    }
    const seiten = Object.fromEntries(Object.entries(REITER).map(([name, [, namen]]) => {
      const seite = el("div", "profil-seite", null, { hidden: name !== reiter });
      seite.append(...namen.map((n) => teile[n]));
      return [name, seite];
    }));
    const rumpf = el("div", "profil-rumpf");
    rumpf.append(teile.einladungen, ...Object.values(seiten));
    // Die Meldung steht ganz unten und immer im Blick, egal wie weit gerollt ist.
    dialog.replaceChildren(kopf, leiste, rumpf, meldung);
    zu.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (ereignis) => { if (ereignis.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => { bearbeitet = null; melden(""); });

    let meldeUhr = 0;
    function melden(text, fehler = false) {
      clearTimeout(meldeUhr);
      // Was geklappt hat, geht von selbst wieder; ein Fehler bleibt stehen.
      if (text && !fehler) meldeUhr = setTimeout(() => { meldung.hidden = true; }, 6000);
      meldung.textContent = text || "";
      meldung.hidden = !text;
      meldung.classList.toggle("ist-fehler", fehler);
    }

    function zeigen(name, id = "") {
      reiter = name;
      freundId = name === "freund" ? id : "";
      for (const [n, seite] of Object.entries(seiten)) seite.hidden = n !== name;
      for (const k of leiste.children) k.setAttribute("aria-current", String(k.dataset.reiter === (name === "freund" ? "freunde" : name)));
      // Im Player ist die Seite eines Freundes nur dieser Freund.
      leiste.hidden = nurFreunde && name === "freund";
      // Was den Fokus hatte, ist jetzt weg. Escape soll trotzdem hier ankommen und nicht beim Film.
      if (nurFreunde && dialog.open) zu.focus({ preventScroll: true });
      dialog.classList.remove("zeigt-chat");
      melden("");
      rumpf.scrollTop = 0;
      if (name === "freund") { ansichtZeigen("gespraech"); freundLaden(); }
      if (name === "erfolge") uebersichtLaden();
    }

    // Eine PIN - in einem eigenen kleinen Fenster ueber allem. Null heisst abgebrochen.
    const kasten = el("dialog", `profil-kasten${nurFreunde ? " im-player" : ""}`);
    // Im Player gehoeren Pfeile und Leertaste hier dem Kasten, nicht dem Film.
    if (nurFreunde) kasten.addEventListener("keydown", (ereignis) => ereignis.stopPropagation());
    document.body.append(kasten);
    // Nicht am "close"-Ereignis haengen: Chromium stellt es erst mit dem naechsten
    // Bild zu, und dann traefe es womoeglich schon die naechste Frage.
    function kastenOeffnen(form, fertig) {
      const ende = (wert) => { kasten.oncancel = null; if (kasten.open) kasten.close(); fertig(wert); };
      kasten.oncancel = (ereignis) => { ereignis.preventDefault(); ende(null); };
      kasten.replaceChildren(form);
      kasten.showModal();
      return ende;
    }
    function fragen(titel, inhalt, bereit) {
      return new Promise((fertig) => {
        const form = el("form", "");
        const knoepfe = el("div", "profil-knoepfe");
        knoepfe.append(el("button", "primary-action", bereit, { type: "submit" }), knopf("Abbrechen", () => ende(null)));
        form.append(el("h3", "", titel), ...inhalt.felder, knoepfe);
        form.addEventListener("submit", (ereignis) => {
          ereignis.preventDefault();
          const wert = inhalt.lesen();
          if (wert !== null) ende(wert);
        });
        const ende = kastenOeffnen(form, fertig);
        inhalt.felder.find((f) => f.matches?.("input,textarea"))?.focus();
      });
    }
    function pinFragen({ name }, fehler = "", neu = false) {
      const feld = el("input", "profil-pin", null, { type: "password", inputMode: "numeric", maxLength: 8, autocomplete: "off", "aria-label": "PIN" });
      return fragen(neu ? `Neue PIN für ${name}` : `PIN von ${name}`, {
        felder: [feld, el("p", `profil-hinweis${fehler ? " ist-fehler" : ""}`, fehler || (neu ? "4 bis 8 Ziffern." : "")) ],
        lesen: () => { if (/^\d{4,8}$/.test(feld.value)) return feld.value; feld.value = ""; feld.placeholder = "4 bis 8 Ziffern"; return null; }
      }, neu ? "Festlegen" : "Weiter");
    }

    /** Einen Auftrag geben; zwei zugleich gibt es nicht. Verlangt die App eine PIN, wird sie erfragt. */
    async function tun(arbeit, gelungen = "") {
      if (beschaeftigt) return null;
      beschaeftigt = true;
      dialog.classList.add("ist-beschaeftigt");
      try {
        let antwort = await arbeit();
        while (antwort?.pinVon) {
          const pin = await pinFragen(antwort.pinVon, antwort.text);
          if (pin === null) return null;
          antwort = await arbeit(pin);
        }
        if (antwort?.ok && !antwort.abgebrochen) melden(antwort.text || gelungen);
        else if (!antwort?.ok) melden(antwort?.text || "Das hat nicht geklappt.", true);
        if (antwort?.stand) setzen(antwort.stand);
        return antwort;
      } catch {
        melden("Das hat nicht geklappt.", true);
        return null;
      } finally {
        beschaeftigt = false;
        dialog.classList.remove("ist-beschaeftigt");
      }
    }

    function knopf(text, arbeit, klasse = "soft-action", beschreibung = "") {
      const k = el("button", klasse, text, { type: "button" });
      if (beschreibung) { k.title = beschreibung; k.setAttribute("aria-label", beschreibung); }
      k.addEventListener("click", arbeit);
      return k;
    }

    function teilZeichnen(name, daten, bauen) {
      const abdruck = JSON.stringify(daten ?? null);
      if (gezeichnet.get(name) === abdruck) return;
      gezeichnet.set(name, abdruck);
      const kinder = bauen();
      teile[name].replaceChildren(...kinder);
      teile[name].hidden = !kinder.length;
    }

    // --- Profile ---------------------------------------------------------------

    function formular(profil) {
      const neu = !profil;
      let foto = profil?.bild || "";
      let farbe = profil?.farbe || stand.farben.find((f) => !stand.profile.some((p) => p.farbe === f)) || stand.farben[0];
      const form = el("form", "profil-formular");
      const name = el("input", "", null, { type: "text", maxLength: 30, value: profil?.name || "", placeholder: "Name", autocomplete: "off", "aria-label": "Name" });
      const zeichen = el("input", "profil-zeichen", null, { type: "text", maxLength: 8, value: profil?.zeichen || "", placeholder: "Kürzel", autocomplete: "off", "aria-label": "Kürzel oder Emoji (höchstens zwei Zeichen)", title: "Kürzel oder Emoji, höchstens zwei Zeichen" });
      const farben = el("div", "profil-farben", null, { role: "group", "aria-label": "Farbe" });
      stand.farben.forEach((wert, nummer) => {
        const wahl = el("button", "", null, { type: "button", "aria-label": `Farbe ${nummer + 1}`, "aria-pressed": String(wert === farbe) });
        wahl.style.setProperty("--profil-farbe", wert);
        wahl.addEventListener("click", () => {
          farbe = wert;
          for (const andere of farben.children) andere.setAttribute("aria-pressed", String(andere === wahl));
        });
        farben.append(wahl);
      });
      const zeile = el("div", "profil-felder");
      zeile.append(name, zeichen);
      const fotoZeile = el("div", "profil-foto");
      const fotoZeigen = () => {
        const datei = el("input", "", null, { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true });
        datei.addEventListener("change", async () => {
          if (!datei.files[0]) return;
          const adresse = URL.createObjectURL(datei.files[0]);
          try { foto = await zuschneiden(adresse); fotoZeigen(); } catch { melden("Das Bild ließ sich nicht lesen.", true); } finally { URL.revokeObjectURL(adresse); }
        });
        fotoZeile.replaceChildren(bild({ name: name.value || profil?.name, farbe, zeichen: zeichen.value, bild: foto }), datei, knopf("Eigenes Bild", () => datei.click()),
          knopf("Aus deinen Titeln", () => titelbilder()), ...(foto ? [knopf("Ohne Bild", () => { foto = ""; fotoZeigen(); })] : []));
      };
      const titelbilder = () => {
        const wand = el("div", "profil-wand");
        for (const t of (wege.titel?.() || []).slice(0, 60)) {
          const k = el("button", "", null, { type: "button", title: t.titel, "aria-label": t.titel });
          k.append(titelbild(t.bild, () => anfang(t.titel, "profil-wand-leer")));
          k.addEventListener("click", async () => {
            const antwort = await tun(() => api.profilBildHolen(t.id), "Bild übernommen. Noch speichern.");
            try { if (antwort?.bild) { foto = await zuschneiden(antwort.bild); fotoZeigen(); } } catch { melden("Das Bild ließ sich nicht lesen.", true); }
          });
          wand.append(k);
        }
        fotoZeile.replaceChildren(wand.childElementCount ? wand : el("p", "profil-hinweis", "Deine Watchlist hat noch keine Bilder."), knopf("Zurück", fotoZeigen));
      };
      fotoZeigen();
      const knoepfe = el("div", "profil-knoepfe");
      knoepfe.append(el("button", "primary-action", neu ? "Anlegen" : "Speichern", { type: "submit" }),
        knopf("Abbrechen", () => bearbeiten(null)));
      if (profil && profil.id !== "haupt" && !profil.aktiv) {
        knoepfe.append(knopf("Löschen", async () => {
          const antwort = await tun((pin) => api.profilLoeschen(profil.id, pin), `„${profil.name}“ ist gelöscht.`);
          if (antwort?.ok && !antwort.abgebrochen) bearbeiten(null);
        }, "soft-action profil-gefahr"));
      }
      form.append(zeile, farben, fotoZeile, knoepfe, ...(neu ? [] : [schutz(profil)]));
      form.addEventListener("submit", async (ereignis) => {
        ereignis.preventDefault();
        const wunsch = { name: name.value, zeichen: zeichen.value, farbe, bild: foto };
        const antwort = await tun((pin) => (neu ? api.profilAnlegen(wunsch, pin) : api.profilAendern(profil.id, wunsch, pin)),
          neu ? `„${wunsch.name.trim()}“ ist angelegt. Klick darauf, um zu wechseln.` : "Gespeichert.");
        if (antwort?.ok) bearbeiten(null);
      });
      return form;
    }

    /** PIN, Kinderprofil, Zeitlimit. */
    function schutz(profil) {
      const box = el("div", "profil-schutz");
      const setzenAuf = (wunsch, text) => tun((pin) => api.profilSchutz(profil.id, wunsch, pin), text);
      const pinZeile = el("div", "profil-zeile");
      pinZeile.append(el("span", "", profil.pin ? "🔒 PIN ist gesetzt" : "Ohne PIN kann jeder an diesem PC das Profil öffnen."), knopf(profil.pin ? "PIN ändern" : "PIN festlegen", async () => {
        const neu = await pinFragen(profil, "", true);
        if (neu !== null) await setzenAuf({ pin: neu }, "Die PIN gilt.");
      }), ...(profil.pin ? [knopf("PIN entfernen", () => setzenAuf({ pin: "" }, "Die PIN ist weg."))] : []));
      box.append(pinZeile);
      if (profil.id === "haupt") return box;
      const wahl = (beschriftung, werte, jetzt, tunMit) => {
        const zeile = el("label", "profil-zeile");
        const feld = el("select", "", null, { "aria-label": beschriftung });
        for (const [wert, text] of werte) feld.append(el("option", "", text, { value: wert, selected: wert === jetzt }));
        feld.addEventListener("change", async () => { const antwort = await tunMit(feld.value); if (!antwort?.ok) feld.value = jetzt; });
        zeile.append(el("span", "", beschriftung), feld);
        return zeile;
      };
      const limit = profil.limit || {};
      const limitSetzen = (neu) => setzenAuf({ limit: { ...limit, ...neu } }, "Das Zeitlimit gilt.");
      box.append(
        wahl("Kinderprofil", [["", "Aus"], ...(stand.fsk || []).map((n) => [String(n), `Nur Titel bis FSK ${n}`])], profil.kind ? String(profil.kind.fsk) : "",
          (wert) => setzenAuf({ kind: wert === "" ? null : { fsk: Number(wert) } }, wert === "" ? "Kein Kinderprofil mehr." : `Nur noch Titel bis FSK ${wert}. Titel ohne Angabe und YouTube bleiben zu.`)),
        wahl("Am Tag höchstens", [["0", "Ohne Grenze"], ...[30, 60, 90, 120, 180, 240].map((n) => [String(n), n < 60 ? `${n} Minuten` : `${String(n / 60).replace(".", ",")} ${n === 60 ? "Stunde" : "Stunden"}`])],
          String(limit.minuten || 0), (wert) => limitSetzen({ minuten: Number(wert) })),
        wahl("Nur bis", [["", "Ohne Grenze"], ...Array.from({ length: 12 }, (_, i) => { const t = 17 * 60 + 30 + i * 30; return `${Math.floor(t / 60)}:${t % 60 ? "30" : "00"}`; }).map((t) => [t, `${t} Uhr`])],
          limit.bis || "", (wert) => limitSetzen({ bis: wert })),
        el("p", "profil-hinweis", "PIN und Grenzen halten Kinder und Neugierige ab. Wer sich am PC gut auskennt, kommt daran vorbei."));
      return box;
    }

    function bearbeiten(id) {
      bearbeitet = id;
      profileZeichnen();
      if (id) teile.profile.querySelector("form input")?.focus();
    }

    function profileZeichnen() {
      const { profile, hoechstens, abgleich, zeit, fragen: startfrage } = stand;
      const offen = profile.find((p) => p.aktiv) || {};
      teilZeichnen("zeit", offen.limit ? [zeit, offen.limit] : null, () => {
        if (!offen.limit) return [];
        const zeile = el("div", "profil-zeile profil-karte-breit");
        zeile.append(el("strong", "", zeit?.frei ? `Heute noch ${zeit.rest} Minuten` : zeit?.grund || ""), knopf("30 Minuten mehr", () => tun((pin) => api.profilZeitMehr(30, pin))));
        return [zeile];
      });
      if (bearbeitet && bearbeitet !== "neu" && !profile.some((p) => p.id === bearbeitet && !p.gast)) bearbeitet = null;
      teilZeichnen("profile", { profile, hoechstens, abgleich, bearbeitet }, () => {
        const reihe = el("div", "profil-reihe");
        for (const profil of profile) {
          const karte = el("div", `profil-karte${profil.aktiv ? " ist-aktiv" : ""}`);
          const wahl = el("button", "profil-wahl", null, { type: "button",
            title: profil.aktiv ? "Dieses Profil ist offen" : `Zu ${profil.name} wechseln`, "aria-current": String(Boolean(profil.aktiv)) });
          wahl.append(bild(profil, "ist-gross"), el("strong", "", profil.name),
            el("small", "", [profil.aktiv ? "Offen" : "Wechseln", profil.pin ? "🔒" : "", profil.kind ? `FSK ${profil.kind.fsk}` : ""].filter(Boolean).join(" · ")));
          wahl.addEventListener("click", () => {
            if (profil.aktiv) { if (!profil.gast) bearbeiten(profil.id); return; }
            tun((pin) => api.profilWechseln(profil.id, pin), `ELFIX startet neu als „${profil.name}“ …`);
          });
          karte.append(wahl);
          if (!profil.gast) karte.append(knopf("✎", () => bearbeiten(profil.id), "profil-stift", `${profil.name} bearbeiten`));
          reihe.append(karte);
        }
        if (!offen.gast) {
          const gast = el("button", "profil-wahl", null, { type: "button", title: "Watchlist und Verlauf verschwinden beim Beenden" });
          gast.append(bild({ zeichen: "👋", farbe: "#64748b" }, "ist-gross"), el("strong", "", "Gast"), el("small", "", "Ohne Spuren"));
          gast.addEventListener("click", () => tun((pin) => api.profilGast(pin), "ELFIX startet neu als Gast …"));
          reihe.append(gast);
        }
        if (profile.filter((p) => !p.gast).length < hoechstens) {
          const neu = el("button", "profil-wahl profil-neu", null, { type: "button" });
          neu.append(el("span", "profil-bild ist-gross", "＋", { "aria-hidden": "true" }), el("strong", "", "Neues Profil"));
          neu.addEventListener("click", () => bearbeiten("neu"));
          reihe.append(neu);
        }
        const kinder = [el("h3", "", "Wer schaut?"), reihe];
        if (bearbeitet) kinder.push(formular(profile.find((p) => p.id === bearbeitet)));
        kinder.push(el("p", "profil-hinweis", "Jedes Profil hat eigene Watchlist, eigenen Verlauf, eigene Statistik, Vorschläge, Räume und Freunde. Beim Wechseln startet ELFIX kurz neu. "
          + (abgleich ? "Deine Profile erscheinen auf allen PCs mit deinem Geräteschlüssel."
            : "Damit sie auch auf deinen anderen PCs erscheinen, erzeuge unter Einstellungen → Geräte & TV einen Schlüssel.")));
        return kinder;
      });
      teilZeichnen("geraet", [profile, startfrage], () => {
        const andere = profile.filter((p) => !p.aktiv && !p.gast);
        const kinder = [];
        if (andere.length) {
          kinder.push(schalter("Beim Start fragen, wer schaut", "Nur auf diesem PC. Nach einem Wechsel wird nicht noch einmal gefragt.", startfrage, (an) => tun((pin) => api.profilFragen(an, pin))),
            el("h4", "", "Ihr schaut zusammen?"),
            el("p", "profil-hinweis", "Was jetzt läuft, zählt auch bei den anderen: Folge, Fortschritt und Statistik. Gilt, bis du es ausschaltest oder ELFIX beendest."));
          const reihe = el("div", "profil-dabei");
          for (const p of andere) {
            const k = knopf("", () => tun(() => api.profilDabei(p.id, !p.dabei)), "profil-dabei-knopf");
            k.setAttribute("aria-pressed", String(Boolean(p.dabei)));
            k.append(bild(p), el("span", "", p.name));
            reihe.append(k);
          }
          kinder.push(reihe);
        }
        if (andere.length || profile.some((p) => p.pin)) kinder.push(knopf("Jetzt sperren", async () => { const a = await tun(() => api.profilSperren()); if (a?.ok) dialog.close(); }));
        return kinder;
      });
    }

    // --- Freunde ---------------------------------------------------------------

    function schalter(titel, erklaerung, an, arbeit) {
      const zeile = el("label", "setting-row toggle-row");
      const text = el("span");
      text.append(el("strong", "", titel), el("small", "", erklaerung));
      const feld = el("input", "", null, { type: "checkbox", checked: an });
      feld.addEventListener("change", async () => {
        const antwort = await arbeit(feld.checked);
        if (!antwort?.ok) feld.checked = an;
      });
      zeile.append(text, feld);
      return zeile;
    }

    function mensch(person, unter, ...rechts) {
      const zeile = el("div", `profil-mensch${person.online ? " ist-da" : ""}`);
      const text = el("span", "profil-mensch-text");
      text.append(el("strong", "", person.name), el("small", "", unter));
      const knoepfe = el("span", "profil-mensch-knoepfe");
      knoepfe.append(...rechts);
      zeile.append(bild(person), text, knoepfe);
      if (person.stern) text.firstChild.prepend("★ ");
      return zeile;
    }

    /**
     * Die ganze Karte fuehrt zum Freund. Der Name ist der Knopf fuer die Tastatur;
     * geklickt wird die Karte selbst. Eine ueber sie gespannte Flaeche des Knopfs
     * schrumpfte beim Aufhellen (filter) auf den Namen: Flackern, verlorene Klicks.
     */
    function zumFreund(zeile, id) {
      const name = zeile.querySelector(".profil-mensch-text strong");
      name.replaceChildren(el("button", "profil-mensch-auf", name.textContent, { type: "button" }));
      zeile.addEventListener("click", (ereignis) => {
        if (!ereignis.target.closest(".profil-mensch-knoepfe button")) zeigen("freund", id);
      });
      zeile.classList.add("ist-klickbar");
      return zeile;
    }

    // Entfernen und Blockieren fragen nach, ohne ein zweites Fenster: der erste
    // Klick macht den Knopf scharf, der zweite tut es.
    function doppelt(text, sicher, arbeit) {
      const k = knopf(text, () => {
        if (k.dataset.scharf) { arbeit(); return; }
        k.dataset.scharf = "1";
        k.textContent = sicher;
        k.classList.add("profil-gefahr");
        setTimeout(() => { delete k.dataset.scharf; k.textContent = text; k.classList.remove("profil-gefahr"); }, 4000);
      });
      return k;
    }

    let vorCode = "";
    const CODE_OFFEN = "elfix-freundescode-offen";
    const codeOffen = () => { try { const wert = localStorage.getItem(CODE_OFFEN); return wert === null ? null : wert === "1"; } catch { return null; } };
    const codeMerken = (offen) => { try { localStorage.setItem(CODE_OFFEN, offen ? "1" : "0"); } catch { /* dann gilt es bis zum Schliessen */ } };
    const auftrag = (art, wert, gelungen) => tun(() => api.freundeAuftrag(art, wert), gelungen);

    function freundeZeichnen() {
      const { freunde, teilen, vergleichen, einladungen, fragenMit = [], gefragt = [], versteckt = [], termine = [] } = stand;
      const an = freunde.gewollt;
      const bereit = an && Boolean(freunde.ich);

      const mit = (t) => freunde.freunde.find((f) => f.id === t.freundId) || { name: t.name };
      const vorschlaege = termine.filter((t) => t.stand === "offen" && t.ich === null);
      const verabredet = termine.filter((t) => !vorschlaege.includes(t));
      teilZeichnen("termine", verabredet, () => (!verabredet.length ? [] : [el("h4", "", "Verabredet"),
        ...verabredet.map((t) => zumFreund(mensch({ ...mit(t), name: t.name }, `${t.was} · ${t.wannText}${t.stand === "offen" ? " · wartet auf Antwort" : ""}`,
          ...(t.stand === "jetzt" ? [knopf("Jetzt starten", () => terminStarten(t.freundId, t.id), "primary-action")] : [])), t.freundId))]));

      teilZeichnen("einladungen", [einladungen, fragenMit, vorschlaege], () => [
        ...vorschlaege.map((t) => mensch({ ...mit(t), name: t.name }, `Will mit dir schauen: ${t.was}, ${t.wannText}`,
          knopf("Zusagen", () => tun(() => api.freundeTermin(t.freundId, t.id, true)), "primary-action"),
          knopf("Ablehnen", () => tun(() => api.freundeTermin(t.freundId, t.id, false))))),
        ...fragenMit.map((e) => mensch(e.von, `Möchte mitschauen${e.titel ? ` · ${e.titel}` : ""}`,
          knopf("Annehmen", () => tun(() => api.freundeMitantwort(e.id, true)), "primary-action"),
          knopf("Ablehnen", () => tun(() => api.freundeMitantwort(e.id, false))))),
        ...einladungen.map((e) => mensch(e.von, `Lädt dich zur Watchparty ein${e.titel ? ` · ${e.titel}` : ""}`,
          knopf("Mitschauen", () => tun(() => api.freundeEinladung(e.id, true)), "primary-action"),
          knopf("Ablehnen", () => tun(() => api.freundeEinladung(e.id, false)))))]);

      const problem = !an || freunde.gast ? "" : freunde.fehler || (freunde.verbunden ? "" : "Verbinde mit dem Relay …");
      teilZeichnen("lage", problem, () => (problem ? [el("p", `profil-hinweis${freunde.fehler ? " ist-fehler" : ""}`, problem)] : []));

      teilZeichnen("status", bereit && !freunde.gast ? [freunde.ich.status || ""] : null, () => {
        if (!bereit || freunde.gast) return [];
        const zeile = el("div", "profil-status", null, { role: "group", "aria-label": "Dein Status" });
        for (const [wert, text, hinweis] of [["", "Online", "Freunde sehen, dass du da bist"], ["stoeren", "Nicht stören", "Keine Einladungen, Anfragen und Meldungen"], ["unsichtbar", "Unsichtbar", "Du siehst für alle offline aus"]]) {
          const k = knopf(text, () => auftrag("statusSetzen", wert, hinweis + "."), "", hinweis);
          k.setAttribute("aria-pressed", String((freunde.ich.status || "") === wert));
          zeile.append(k);
        }
        return [zeile];
      });

      teilZeichnen("freunde", { an, teilen, vergleichen, gast: freunde.gast }, () => {
        if (freunde.gast) return [el("p", "profil-hinweis", "Als Gast gibt es keine Freunde.")];
        const kinder = [...(an ? [el("h4", "", "Einstellungen")] : []),
          schalter("Freunde einschalten", an ? "Freunde sehen deinen Namen und ob du da bist."
            : "Legt Name, Farbe und Freundescode dieses Profils auf dem Relay ab. Vorher wird nichts übertragen.", an, (wert) => tun(() => api.freundeSchalten(wert)))];
        if (!an) return kinder;
        kinder.push(schalter("Zeigen, was ich schaue", "Freunde sehen Titel und Folge, solange etwas läuft.", teilen, (wert) => tun(() => api.freundeTeilen(wert))));
        kinder.push(schalter("Mit Freunden vergleichen", "Freunde sehen deine Wochenzahlen, Lieblingsgenres, Erfolge und wie weit du bei Serien bist. Verschlüsselt, versteckte Titel fehlen.", vergleichen, (wert) => tun(() => api.freundeVergleichen(wert))));
        return kinder;
      });

      teilZeichnen("code", bereit ? freunde.ich.code : null, () => {
        if (!bereit) return [];
        const eigen = el("div", "profil-code");
        const qr = el("div", "profil-qr");
        const text = el("span");
        text.append(el("small", "", "Dein Freundescode"), el("strong", "", freunde.ich.code));
        eigen.append(text, knopf("Kopieren", async () => {
          const ok = await wege.kopieren(freunde.ich.code);
          melden(ok === false ? "Kopieren ging nicht." : "Code kopiert.", ok === false);
        }), knopf("Link & QR", async () => {
          if (qr.childElementCount) { qr.replaceChildren(); return; }
          const { adresse, svg } = await api.freundeLink();
          if (!adresse) { melden("Dein Relay hat keine Webadresse für Links.", true); return; }
          qr.append(el("img", "", null, { src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`, alt: "QR-Code zu deinem Freundescode" }), el("code", "", adresse),
            knopf("Link kopieren", async () => { const ok = await wege.kopieren(adresse); melden(ok === false ? "Kopieren ging nicht." : "Link kopiert.", ok === false); }));
        }), doppelt("Neuer Code", "Alten ungültig machen?", () => auftrag("neuerCode", "", "Du hast einen neuen Code. Deine Freunde bleiben.")));
        const form = el("form", "profil-hinzufuegen");
        const feld = el("input", "", null, { type: "text", maxLength: 200, placeholder: "Code deines Freundes", autocomplete: "off", spellcheck: false, "aria-label": "Code deines Freundes" });
        form.append(feld, el("button", "primary-action", "Hinzufügen", { type: "submit" }));
        form.addEventListener("submit", async (ereignis) => {
          ereignis.preventDefault();
          if (!feld.value.trim()) return;
          const antwort = await auftrag("hinzufuegen", feld.value, "Anfrage ist raus.");
          if (antwort?.ok) feld.value = "";
        });
        eigen.append(qr);
        // Zugeklappt steht der Code nirgends. Ohne Freunde ist er das Erste, was man braucht.
        const klappe = el("details", "profil-klappe", null, { open: Boolean(vorCode) || (codeOffen() ?? !freunde.freunde.length) });
        const zeile = el("summary", "", "Freund hinzufügen · Dein Freundescode");
        zeile.addEventListener("click", () => codeMerken(!klappe.open));
        klappe.append(zeile, form, eigen);
        if (vorCode) { feld.value = vorCode; vorCode = ""; setTimeout(() => { klappe.scrollIntoView({ block: "center" }); feld.focus(); }, 0); }
        return [klappe];
      });

      teilZeichnen("anfragen", an ? [freunde.anfragen, freunde.gesendet] : null, () => {
        if (!an || !(freunde.anfragen.length + freunde.gesendet.length)) return [];
        return [el("h4", "", "Anfragen"),
          ...freunde.anfragen.map((p) => mensch(p, "Möchte mit dir befreundet sein",
            knopf("Annehmen", () => auftrag("annehmen", p.id), "primary-action"),
            knopf("Ablehnen", () => auftrag("entfernen", p.id, "Abgelehnt.")),
            doppelt("Blockieren", "Wirklich?", () => auftrag("blockieren", p.id)))),
          ...freunde.gesendet.map((p) => mensch(p, "Wartet auf Antwort", knopf("Zurückziehen", () => auftrag("entfernen", p.id, "Zurückgezogen."))))];
      });

      teilZeichnen("liste", an && (bereit || freunde.freunde.length) ? [freunde.freunde, gefragt] : null, () => {
        if (!an || !(bereit || freunde.freunde.length)) return [];
        if (!freunde.freunde.length) return [el("p", "profil-hinweis", "Noch keine Freunde. Schick jemandem deinen Code oder gib seinen ein.")];
        const da = freunde.freunde.filter((f) => f.online).length;
        return [el("h4", "", `Deine Freunde · ${da} von ${freunde.freunde.length} online`),
          ...[...freunde.freunde].sort((a, b) => Number(b.favorit) - Number(a.favorit) || Number(b.online) - Number(a.online) || rufname(a).localeCompare(rufname(b), "de")).map((f) => {
            const zeile = mensch({ ...f, name: rufname(f), stern: f.favorit }, lage(f), ...(f.spielt && !f.zusammen ? [mitschauKnopf(f, gefragt)] : []),
              ...(nurFreunde ? einladeKnopf(f, "Einladen") : []));
            if (f.ungelesen) zeile.querySelector(".profil-mensch-knoepfe").prepend(el("b", "profil-zahl", String(f.ungelesen), { title: `${f.ungelesen} neue Nachrichten` }));
            return zumFreund(zeile, f.id);
          })];
      });

      teilZeichnen("blockiert", an ? freunde.blockiert : null, () => (!an || !freunde.blockiert.length ? [] : [el("h4", "", "Blockiert"),
        ...freunde.blockiert.map((p) => mensch(p, "Kann dir nichts schicken", knopf("Freigeben", () => auftrag("freigeben", p.id))))]));

      teilZeichnen("versteckt", an ? versteckt : null, () => (!an || !versteckt.length ? [] : [el("h4", "", "Vor Freunden versteckt"),
        ...versteckt.map((t) => { const zeile = el("div", "profil-zeile"); zeile.append(el("span", "", t.titel), knopf("Wieder zeigen", () => tun(() => api.freundeVerstecken(t.titel, false)))); return zeile; })]));

      teilZeichnen("fuss", bereit, () => (!bereit ? [] : [knopf("Freunde-Profil vom Relay löschen", () => tun(() => api.freundeLoeschen(), "Gelöscht."), "profil-leise")]));
    }

    const rufname = (f) => f.spitz || f.name;
    const lage = (f) => (f.zusammen ? "Ihr schaut zusammen" : f.online ? [schautText(f.spielt) || "Online", f.stoeren ? "Nicht stören" : ""].filter(Boolean).join(" · ") : zuletztText(f.zuletzt));
    // Wer schon mit in der Runde sitzt (weiss nur der Player), braucht weder Frage noch Einladung.
    const einladeKnopf = (f, text) => ((f.online || f.erreichbar) && !f.stoeren && !f.zusammen
      ? [knopf(text, () => tun(() => api.freundeEinladen(f.id, "")), "soft-action", `${rufname(f)} zu dir einladen. Legt bei Bedarf einen Raum für euch beide an`)] : []);
    function mitschauKnopf(f, gefragt = stand.gefragt || []) {
      const wartet = gefragt.includes(f.id);
      const k = knopf(wartet ? "Gefragt …" : "Mitschauen fragen", () => tun(() => api.freundeMitschauen(f.id)), "primary-action");
      k.disabled = wartet || f.stoeren;
      return k;
    }

    // --- Ein Freund -----------------------------------------------------------------

    let seite = null;
    let seiteMarke = "";
    // Ein Termin aendert sich auch ohne neue Nachricht: wenn er beginnt.
    const marke = (f) => JSON.stringify([f.letzte, f.karte, (stand.termine || []).filter((t) => t.freundId === f.id).map((t) => t.stand)]);
    const freund = () => stand?.freunde.freunde.find((f) => f.id === freundId) || null;

    async function freundLaden() {
      const id = freundId;
      const f = freund();
      if (!f) { zeigen("freunde"); return; }
      seiteMarke = marke(f);
      const antwort = await api.freundeSeite(id).catch(() => null);
      if (freundId !== id) return;
      if (!antwort?.ok) { melden(antwort?.text || "Das hat nicht geklappt.", true); return; }
      const andere = seite?.id !== id;
      const neu = andere || seite.verlauf.length !== antwort.verlauf.length;
      seite = { ...antwort, id };
      freundZeichnen();
      ansichtZeigen(ansicht);
      if (neu) { const liste = teile.gespraech.querySelector(".profil-verlauf"); if (liste) liste.scrollTop = liste.scrollHeight; }
      if (nurFreunde && andere && ansicht === "gespraech" && document.activeElement === zu) teile.gespraech.querySelector("textarea")?.focus();
    }

    const zeitText = (at) => new Date(at).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    function tagText(at) {
      const tag = new Date(at);
      const abstand = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
      return abstand === 0 ? "Heute" : abstand === 1 ? "Gestern" : tag.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
    }

    function nachricht(n, f) {
      const zeile = el("div", `profil-nachricht${n.eigen ? " ist-eigen" : ""} art-${n.art}`);
      if (n.art === "text") zeile.append(el("p", "", n.text));
      if (n.art === "empfehlung") {
        const karte = el("div", "profil-empfehlung");
        // Ohne Bild, oder wenn es nicht laedt: der Anfangsbuchstabe statt eines kaputten Rahmens.
        karte.append(titelbild(n.bild, () => anfang(n.titel, "profil-empfehlung-leer")));
        const text = el("div", "");
        text.append(el("small", "", n.eigen ? "Du empfiehlst" : `${rufname(f)} empfiehlt dir`), el("strong", "", n.titel),
          ...(n.anbieter ? [el("small", "", n.anbieter)] : []), ...(n.text ? [el("p", "", `„${n.text}“`)] : []));
        karte.append(text);
        zeile.append(karte);
        if (!n.eigen) {
          const knoepfe = el("div", "profil-knoepfe");
          knoepfe.append(knopf("Ansehen", async () => { const a = await tun(() => api.freundeEmpfehlungNehmen(f.id, n.id, true)); if (a?.ok) dialog.close(); }, "primary-action"),
            knopf("Auf die Watchlist", () => tun(() => api.freundeEmpfehlungNehmen(f.id, n.id, false))));
          zeile.append(knoepfe);
        }
      }
      if (n.art === "termin") terminKarte(zeile, n, f);
      if (n.art === "wischen") wischKarte(zeile, n, f);
      if (n.art === "reaktion") {
        zeile.append(el("small", "", `${n.titel}${n.folge ? ` · S${n.staffel || 1} F${n.folge}` : ""}`),
          n.verdeckt ? el("p", "profil-verdeckt", "🙈 Zu sehen, sobald du die Folge gesehen hast") : el("p", "", [n.zeichen, n.text].filter(Boolean).join(" ")));
      }
      return zeile;
    }

    // --- Verabreden ------------------------------------------------------------------

    async function terminStarten(id, terminId) {
      const a = await tun(() => api.freundeTerminStarten(id, terminId));
      if (a?.ok) dialog.close();
      return a;
    }

    function terminKarte(zeile, n, f) {
      const karte = el("div", "profil-empfehlung");
      const text = el("div", "");
      text.append(el("small", "", n.eigen ? "Du schlägst vor" : `${rufname(f)} schlägt vor`), el("strong", "", n.was), el("span", "profil-wann", n.wannText), ...(n.text ? [el("p", "", `„${n.text}“`)] : []));
      karte.append(titelbild(n.bild, () => anfang(n.titel, "profil-empfehlung-leer")), text);
      const antworten = (ja) => tun(() => api.freundeTermin(f.id, n.id, ja));
      const knoepfe = el("div", "profil-knoepfe");
      if (n.stand === "offen" && n.ich === null) knoepfe.append(knopf("Zusagen", () => antworten(true), "primary-action"), knopf("Ablehnen", () => antworten(false)));
      if (n.stand === "offen" && n.ich) knoepfe.append(doppelt("Zurückziehen", "Wirklich?", () => antworten(false)));
      if (n.stand === "jetzt") knoepfe.append(knopf("Jetzt starten", () => terminStarten(f.id, n.id), "primary-action"));
      if (n.stand === "steht") knoepfe.append(doppelt("Absagen", "Wirklich absagen?", () => antworten(false)));
      const lageText = { offen: n.ich ? `Wartet auf ${rufname(f)}` : "", steht: "✓ Abgemacht. ELFIX erinnert euch und öffnet dann den Raum.", jetzt: "Es ist so weit.",
        abgesagt: n.ich === false ? "Du hast abgesagt" : `${rufname(f)} hat abgesagt`, vorbei: "Vorbei" }[n.stand];
      zeile.append(karte, ...(lageText ? [el("small", "", lageText)] : []), ...(knoepfe.childElementCount ? [knoepfe] : []));
    }

    /** @param was ein fester Titel (aus einem Treffer); sonst wird er ausgesucht */
    async function verabreden(f, was = null) {
      const auswahl = was ? [{ ...was, serie: was.typ !== "film", staffel: 1, folge: 1 }] : (await api.freundeTitelwahl().catch(() => null))?.titel || [];
      if (!auswahl.length) { melden("Schau zuerst etwas oder setz einen Titel auf deine Watchlist.", true); return; }
      const wahl = el("select", "", null, { "aria-label": "Titel" });
      auswahl.forEach((t, i) => wahl.append(el("option", "", t.titel, { value: String(i) })));
      const nummer = (name) => el("input", "", null, { type: "number", min: "1", max: "9999", "aria-label": name });
      const staffel = nummer("Staffel");
      const folge = nummer("Folge");
      const feld = (name, ...inhalt) => { const l = el("label", "profil-feld"); l.append(el("span", "", name), ...inhalt); return l; };
      const folgen = el("div", "profil-felder");
      folgen.append(feld("Staffel", staffel), feld("Folge", folge));
      const gewaehlt = () => auswahl[Number(wahl.value)];
      const anpassen = () => { const t = gewaehlt(); folgen.hidden = !t.serie; staffel.value = String(t.staffel || 1); folge.value = String(t.folge || 1); };
      wahl.addEventListener("change", anpassen);
      anpassen();
      const jetzt = new Date();
      const tagWert = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      // Abends ist "heute um 20 Uhr" schon vorbei.
      const vorschlag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + (jetzt.getHours() >= 19 ? 1 : 0));
      const tag = el("input", "", null, { type: "date", min: tagWert(jetzt), value: tagWert(vorschlag), required: true, "aria-label": "Tag" });
      const uhr = el("input", "", null, { type: "time", value: "20:00", required: true, "aria-label": "Uhrzeit" });
      const zeit = el("div", "profil-felder");
      zeit.append(feld("Tag", tag), feld("Uhrzeit", uhr));
      const wort = el("input", "", null, { type: "text", maxLength: 300, placeholder: "Kommentar (freiwillig)", autocomplete: "off", "aria-label": "Kommentar" });
      const fehler = el("p", "profil-hinweis ist-fehler", "", { hidden: true, "aria-live": "polite" });
      const termin = await fragen(was ? `„${was.titel}“ mit ${rufname(f)}` : `Mit ${rufname(f)} verabreden`, { felder: [...(was ? [] : [wahl]), folgen, zeit, wort, fehler], lesen: () => {
        const wann = new Date(`${tag.value}T${uhr.value}`).getTime();
        if (!(wann > Date.now())) { fehler.textContent = "Der Zeitpunkt ist schon vorbei."; fehler.hidden = false; return null; }
        const t = gewaehlt();
        return { titel: t.titel, url: t.url, anbieter: t.anbieter, bild: t.bild, typ: t.typ, staffel: t.serie ? Number(staffel.value) || 1 : 0, folge: t.serie ? Number(folge.value) || 1 : 0, wann, text: wort.value.trim() };
      } }, "Vorschlagen");
      if (termin) await tun(() => api.freundeVerabreden(f.id, termin));
    }

    // --- Was schauen wir? ---------------------------------------------------------------

    const NACHSCHUB_AB = 8;
    const ZIEHEN_PX = 90;

    /** Der Wischstapel im Chat: wie weit beide sind und was beide moegen. */
    function wischKarte(zeile, n, f) {
      zeile.append(el("strong", "", "🔥 Was schauen wir?"), el("small", "", `Gewischt: du ${n.ich} · ${rufname(f)} ${n.er}`));
      if (n.treffer.length) {
        const liste = el("div", "profil-treffer");
        for (const t of n.treffer) {
          const k = knopf("", () => trefferWahl(f, t), "");
          k.append(titelbild(t.bild, () => anfang(t.titel, "profil-serie-leer")), el("strong", "", t.titel), el("small", "", "Match"));
          liste.append(k);
        }
        zeile.append(liste);
      }
      zeile.append(knopf(n.ich ? "Weiterwischen" : "Loswischen", () => wischen(f, true), "primary-action"));
    }

    const nehmen = async (f, t, was) => { const a = await tun(() => api.freundeTrefferNehmen(f.id, t.runde, t.nr, was)); if (a?.ok && was !== "merken") dialog.close(); };
    async function trefferWahl(f, t) {
      const was = await new Promise((fertig) => {
        const form = el("form", "");
        const wege = el("div", "profil-wege");
        wege.append(knopf("Jetzt zusammen schauen", () => ende("zusammen"), "primary-action"), knopf("Dafür verabreden", () => ende("verabreden")),
          knopf("Allein ansehen", () => ende("ansehen")), knopf("Auf die Watchlist", () => ende("merken")), knopf("Abbrechen", () => ende(null)));
        form.append(el("h3", "", t.titel), wege);
        const ende = kastenOeffnen(form, fertig);
      });
      if (was === "verabreden") await verabreden(f, t);
      else if (was) await nehmen(f, t, was);
    }

    /**
     * Ein Stapel Karten ohne Ende: nach rechts ja, nach links nein. Dazu Knoepfe und
     * Pfeiltasten. Wird er duenn, holt er sich die naechsten Karten selbst.
     * @param weiter nur weiterwischen; sonst erfaehrt der Freund davon
     */
    function wischen(f, weiter) {
      const stapel = [];
      const bekannt = new Set();
      const zuletzt = [];
      const kennung = (k) => `${k.runde}|${k.nr}`;
      const dazu = (karten) => (karten || []).filter((k) => { if (bekannt.has(kennung(k))) return false; bekannt.add(kennung(k)); stapel.push(k); return true; }).length;
      dazu(seite?.id === f.id ? seite.verlauf.find((n) => n.art === "wischen")?.offen : []);

      const form = el("form", "profil-stapel");
      const buehne = el("div", "profil-buehne");
      const unten = el("div", "profil-wischknoepfe");
      const fehler = el("p", "profil-hinweis ist-fehler", "", { hidden: true, "aria-live": "polite" });
      const stelle = el("p", "profil-hinweis", `${rufname(f)} bekommt dieselben Karten.`, { "aria-live": "polite" });
      const zurueck = knopf("↶", () => zuruecknehmen(), "profil-wischzurueck", "Letzte Karte zurück");
      const nein = knopf("✕", () => waehlen(false), "profil-wischnein", "Nein (Pfeil nach links)");
      const ja = knopf("♥", () => waehlen(true), "profil-wischja", "Ja (Pfeil nach rechts)");
      unten.append(zurueck, nein, ja);
      form.append(el("h3", "", "Was schauen wir?"), stelle, buehne, unten, fehler);
      form.addEventListener("submit", (e) => e.preventDefault());

      let sucht = false;
      // Der letzte Versuch brachte nichts Neues: erst auf Wunsch noch einmal.
      let trocken = false;
      let warum = "";
      const offen = () => form.isConnected && kasten.open;

      async function nachfuellen(nur) {
        if (sucht) return;
        sucht = true;
        const a = await api.freundeAussuchen(f.id, nur).catch(() => null);
        sucht = false;
        if (!offen()) return;
        const neu = dazu(a?.stapel?.offen);
        trocken = !neu && (nur || !a?.ok);
        warum = a?.ok ? "" : a?.text || "";
        auslegen();
      }

      function karteBauen(t) {
        const karte = el("div", "profil-wischkarte");
        karte.dataset.karte = kennung(t);
        const schild = el("div", "profil-wischkarte-text");
        schild.append(el("strong", "", t.titel), el("small", "", [{ film: "Film", anime: "Anime", serie: "Serie" }[t.typ] || "", t.anbieter].filter(Boolean).join(" · ")));
        if (t.info) schild.append(el("small", "", t.info));
        karte.append(titelbild(t.bild, () => anfang(t.titel, "profil-wischkarte-leer")), schild,
          el("span", "profil-stempel ist-like", "Like", { "aria-hidden": "true" }), el("span", "profil-stempel ist-nope", "Nope", { "aria-hidden": "true" }));
        ziehbar(karte, t);
        return karte;
      }

      /** Vorn die naechste Karte, dahinter schon die uebernaechste: so ist ihr Bild da, wenn sie drankommt. */
      function auslegen() {
        const da = new Map([...buehne.querySelectorAll(".profil-wischkarte:not(.fliegt)")].map((k) => [k.dataset.karte, k]));
        const soll = stapel.slice(0, 2);
        for (const [id, k] of da) if (!soll.some((t) => kennung(t) === id)) k.remove();
        buehne.querySelector(".profil-wischleer")?.remove();
        soll.forEach((t, i) => {
          const karte = da.get(kennung(t)) || karteBauen(t);
          karte.classList.toggle("ist-dahinter", i === 1);
          if (i) karte.setAttribute("aria-hidden", "true"); else karte.removeAttribute("aria-hidden");
          if (!karte.isConnected) buehne.prepend(karte);
        });
        buehne.style.setProperty("--nah", "0");
        if (stapel.length <= NACHSCHUB_AB && !trocken) nachfuellen(true);
        if (!stapel.length) leerZeigen();
        nein.disabled = ja.disabled = !stapel.length;
        zurueck.disabled = !zuletzt.length;
      }

      function leerZeigen() {
        const leer = el("div", `profil-wischleer${sucht ? " sucht" : ""}`);
        leer.append(bild({ ...f, name: rufname(f) }, "ist-gross"), el("p", "", sucht ? "Neue Vorschläge kommen …" : warum || "Gerade gibt es keine neuen Vorschläge."));
        if (!sucht) leer.append(knopf("Erneut versuchen", () => { trocken = false; auslegen(); }));
        buehne.append(leer);
      }

      function waehlen(wahl) {
        const t = stapel[0];
        if (!t || form.classList.contains("ist-match")) return;
        stapel.shift();
        zuletzt.push(t);
        fehler.hidden = true;
        const karte = buehne.querySelector(`[data-karte="${kennung(t)}"]`);
        if (karte) {
          karte.classList.remove("wird-gezogen");
          karte.classList.add("fliegt", wahl ? "geht-rechts" : "geht-links");
          setTimeout(() => karte.remove(), 320);
        }
        auslegen();
        schicken(t, wahl);
      }

      async function schicken(t, wahl) {
        const a = await api.freundeWischen(f.id, t.runde, t.nr, wahl).catch(() => null);
        if (!offen()) return;
        if (a?.ok) { if (a.treffer) matchZeigen(t); return; }
        fehler.textContent = a?.text || "Das hat nicht geklappt.";
        fehler.hidden = false;
        if (wahl === null) return;
        zuletzt.splice(zuletzt.indexOf(t), 1);
        stapel.unshift(t);
        auslegen();
      }

      function zuruecknehmen() {
        const t = zuletzt.pop();
        if (!t) return;
        stapel.unshift(t);
        auslegen();
        schicken(t, null);
      }

      function matchZeigen(t) {
        form.querySelector(".profil-match")?.remove();
        const match = el("div", "profil-match", null, { role: "alertdialog", "aria-label": "Es ist ein Match!" });
        const paar = el("div", "profil-match-paar");
        paar.append(bild(stand.profile.find((p) => p.aktiv) || stand.profile[0], "ist-gross"), el("span", "", "♥", { "aria-hidden": "true" }), bild({ ...f, name: rufname(f) }, "ist-gross"));
        const poster = el("div", "profil-match-poster");
        poster.append(titelbild(t.bild, () => anfang(t.titel, "profil-wischkarte-leer")));
        const wege = el("div", "profil-wege");
        const los = knopf("Jetzt zusammen schauen", () => ende({ t, was: "zusammen" }), "profil-match-los");
        wege.append(los, knopf("Verabreden", () => ende({ t, was: "verabreden" })), knopf("Weiterwischen", () => { match.remove(); form.classList.remove("ist-match"); ja.focus(); }));
        match.append(el("h3", "", "Es ist ein Match!"), paar, poster, el("p", "", `Du und ${rufname(f)} wollt beide „${t.titel}“ sehen.`), wege);
        form.classList.add("ist-match");
        form.append(match);
        los.focus();
      }

      function ziehbar(karte, t) {
        let ab = null;
        const zeigen = (weg) => {
          karte.style.transform = weg ? `translate(${weg}px, ${Math.abs(weg) / 12}px) rotate(${weg / 16}deg)` : "";
          karte.style.setProperty("--ja", String(Math.min(1, Math.max(0, weg / ZIEHEN_PX))));
          karte.style.setProperty("--nein", String(Math.min(1, Math.max(0, -weg / ZIEHEN_PX))));
          buehne.style.setProperty("--nah", String(Math.min(1, Math.abs(weg) / ZIEHEN_PX)));
        };
        karte.addEventListener("dragstart", (e) => e.preventDefault());
        karte.addEventListener("pointerdown", (e) => { if (e.button || stapel[0] !== t) return; ab = e.clientX; karte.setPointerCapture(e.pointerId); karte.classList.add("wird-gezogen"); });
        karte.addEventListener("pointermove", (e) => { if (ab !== null) zeigen(e.clientX - ab); });
        const los = (e) => {
          if (ab === null) return;
          const weg = e.type === "pointerup" ? e.clientX - ab : 0;
          ab = null;
          karte.classList.remove("wird-gezogen");
          if (Math.abs(weg) > ZIEHEN_PX) waehlen(weg > 0); else zeigen(0);
        };
        karte.addEventListener("pointerup", los);
        karte.addEventListener("pointercancel", los);
      }

      // Am Dokument, nicht am Formular: ein Knopf, der gerade ausgeht, verliert den Fokus,
      // und dann kaemen die Pfeile hier nie an - oder spulten im Player.
      const tasten = (e) => {
        if (!offen()) { document.removeEventListener("keydown", tasten, true); return; }
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) waehlen(e.key === "ArrowRight");
      };
      document.addEventListener("keydown", tasten, true);
      const ende = kastenOeffnen(form, async (wahl) => {
        document.removeEventListener("keydown", tasten, true);
        if (freundId === f.id) freundLaden();
        if (wahl?.was === "verabreden") await verabreden(f, wahl.t);
        else if (wahl) await nehmen(f, wahl.t, wahl.was);
      });
      form.append(knopf("Schließen", () => ende(null), "profil-leise"));
      if (!weiter) nachfuellen(false);
      auslegen();
      ja.focus();
    }

    /**
     * Der Verlauf, nach Tagen getrennt. Was jemand kurz hintereinander schreibt,
     * steht dicht beisammen und traegt eine Uhrzeit - nicht jede Zeile ihre eigene.
     */
    function verlaufBauen(nachrichten, f) {
      const zeilen = [];
      let tag = "";
      nachrichten.forEach((n, i) => {
        const davor = nachrichten[i - 1];
        const danach = nachrichten[i + 1];
        const heute = tagText(n.at);
        const neuerTag = heute !== tag;
        if (neuerTag) zeilen.push(el("div", "profil-tag", heute));
        tag = heute;
        const folgt = (a, b) => a && b && Boolean(a.eigen) === Boolean(b.eigen) && b.at - a.at < 5 * 60000 && tagText(a.at) === tagText(b.at);
        const zeile = nachricht(n, f);
        zeile.classList.toggle("ist-weiter", Boolean(folgt(davor, n)) && !neuerTag);
        zeilen.push(zeile);
        if (!folgt(n, danach)) zeilen.push(el("time", `profil-uhr${n.eigen ? " ist-eigen" : ""}`, new Date(n.at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })));
      });
      return zeilen;
    }

    /** Du links, der Freund rechts, dazwischen ein Balken: wer vorn liegt, sieht man ohne zu lesen. */
    function tafelBauen(v, f) {
      const tafel = el("div", "profil-tafel");
      const kopf = el("div", "profil-tafel-kopf");
      const ich = stand.profile.find((p) => p.aktiv) || stand.profile[0];
      const seite = (wer, name) => { const s = el("span", ""); s.append(bild(wer), el("strong", "", name)); return s; };
      kopf.append(seite(ich, "Du"), seite(f, rufname(f)));
      tafel.append(kopf);
      const reihe = (was, a, b, text = String) => {
        const zeile = el("div", "profil-duell");
        const werte = el("div", "profil-duell-werte");
        werte.append(el("strong", a > b ? "ist-vorn" : "", text(a)), el("small", "", was), el("strong", b > a ? "ist-vorn" : "", text(b)));
        const balken = el("div", "profil-duell-balken", null, { "aria-hidden": "true" });
        const summe = a + b;
        for (const [wert, wer] of [[a, "ich"], [b, "er"]]) {
          const teil = el("i", `ist-${wer}`);
          teil.style.flexGrow = String(summe ? Math.max(0.02, wert / summe) : 0.5);
          balken.append(teil);
        }
        zeile.append(werte, balken);
        tafel.append(zeile);
      };
      reihe("Folgen diese Woche", v.ich.woche.folgen, v.er.woche.folgen);
      reihe("Folgen insgesamt", v.ich.gesamt.folgen, v.er.gesamt.folgen);
      reihe("Zeit insgesamt", v.ich.gesamt.sekunden, v.er.gesamt.sekunden, stundenText);
      reihe("zu Ende geschaut", v.ich.gesamt.fertig, v.er.gesamt.fertig);
      reihe("Erfolge", v.ich.erfolge, v.er.erfolge);
      if (v.er.level) reihe("Level", v.ich.level, v.er.level);
      return tafel;
    }

    let alleGemeinsamen = "";
    /** Was beide schauen, danach sortiert, wer weiter ist. */
    function gemeinsameBauen(v, f) {
      const alles = alleGemeinsamen === f.id;
      const gruppen = [
        [`${rufname(f)} ist weiter`, (s) => s.vorn < 0], ["Du bist weiter", (s) => s.vorn > 0],
        ["Gleich weit", (s) => !s.vorn && !(s.ich.fertig && s.er.fertig)], ["Habt ihr beide fertig", (s) => !s.vorn && s.ich.fertig && s.er.fertig]
      ];
      const aus = [el("h4", "", `Schaut ihr beide · ${v.gemeinsamGesamt}`)];
      let verborgen = 0;
      for (const [name, passt] of gruppen) {
        const serien = v.gemeinsame.filter(passt);
        if (!serien.length) continue;
        const gruppe = el("div", "profil-gruppe");
        gruppe.append(el("h5", "", `${name} · ${serien.length}`));
        for (const s of alles ? serien : serien.slice(0, 4)) {
          const zeile = el("div", "profil-serie");
          zeile.append(titelbild(s.bild, () => el("span", "profil-serie-leer", "", { "aria-hidden": "true" })), el("strong", "", s.titel));
          const gleich = !s.vorn;
          const staende = el("span", "profil-staende");
          if (gleich) staende.append(el("b", "", folgeText(s.ich)));
          else for (const [wer, st, vorn] of [["Du", s.ich, s.vorn > 0], [rufname(f), s.er, s.vorn < 0]]) {
            const b = el("b", vorn ? "ist-vorn" : "", folgeText(st));
            b.prepend(el("small", "", `${wer} `));
            staende.append(b);
          }
          zeile.append(staende);
          gruppe.append(zeile);
        }
        verborgen += alles ? 0 : Math.max(0, serien.length - 4);
        aus.push(gruppe);
      }
      if (verborgen) aus.push(knopf(`${verborgen} weitere zeigen`, () => { alleGemeinsamen = f.id; gezeichnet.delete("vergleich"); freundZeichnen(); }));
      return aus;
    }

    // Chat, Vergleich und Einstellungen untereinander waren eine einzige lange
    // Seite. Jetzt ist immer nur eines davon zu sehen.
    let ansicht = "gespraech";
    function ansichtZeigen(name) {
      ansicht = name;
      dialog.classList.toggle("zeigt-chat", reiter === "freund" && name === "gespraech");
      for (const n of ["gespraech", "vergleich", "notizen"]) teile[n].hidden = n !== name;
      for (const k of teile.person.querySelectorAll("[data-ansicht]")) k.setAttribute("aria-pressed", String(k.dataset.ansicht === name));
      if (name === "gespraech") { const liste = teile.gespraech.querySelector(".profil-verlauf"); if (liste) liste.scrollTop = liste.scrollHeight; }
    }

    function freundZeichnen() {
      const f = freund();
      if (!f || !seite || seite.id !== f.id) return;
      teilZeichnen("person", [f, stand.gefragt], () => {
        const zeile = mensch({ ...f, name: rufname(f) }, [f.spitz ? f.name : "", lage(f)].filter(Boolean).join(" · "));
        const knoepfe = el("div", "profil-knoepfe");
        if (f.spielt && !f.zusammen) knoepfe.append(mitschauKnopf(f));
        knoepfe.append(...einladeKnopf(f, "Zu mir einladen"));
        const zuZweit = el("div", "profil-knoepfe");
        if (f.post) zuZweit.append(knopf("Was schauen wir?", () => wischen(f, false), "soft-action", "Ihr wischt beide durch dieselben Vorschläge. Mögt ihr dasselbe, ist es ein Match"),
          knopf("Verabreden", () => verabreden(f), "soft-action", "Titel, Tag und Uhrzeit vorschlagen"));
        for (const reihe of [knoepfe, zuZweit]) if (reihe.childElementCount) zeile.append(reihe);
        const wahl = el("div", "profil-status");
        for (const [name, text] of [["gespraech", "Chat"], ["vergleich", "Vergleich"], ["notizen", "Einstellungen"]]) {
          const k = knopf(text, () => ansichtZeigen(name), "");
          k.dataset.ansicht = name;
          k.setAttribute("aria-pressed", String(name === ansicht));
          wahl.append(k);
        }
        return [knopf("← Alle Freunde", () => zeigen("freunde"), "profil-leise"), zeile, wahl];
      });
      // Eine neue Nachricht zeichnet den Chat neu. Wer gerade tippt, tippt weiter.
      const vorher = document.activeElement;
      const tippt = vorher?.matches?.(".profil-schreiben textarea") && teile.gespraech.contains(vorher) ? [vorher.selectionStart, vorher.selectionEnd] : null;
      teilZeichnen("gespraech", [seite.verlauf, seite.folgen, f.post], () => {
        const liste = el("div", "profil-verlauf");
        liste.append(...(seite.verlauf.length ? verlaufBauen(seite.verlauf, f) : [el("p", "profil-hinweis", "Noch keine Nachrichten. Nur ihr beide könnt sie lesen; nach 30 Tagen löscht das Relay seine Kopie.")]));
        const alt = teile.gespraech.querySelector("textarea")?.value || "";
        const form = el("form", "profil-schreiben");
        const feld = el("textarea", "", null, { rows: 1, maxLength: 1000, placeholder: `Nachricht an ${rufname(f)}`, "aria-label": "Nachricht", value: alt });
        feld.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
        form.append(feld, el("button", "primary-action", "Senden", { type: "submit" }));
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const text = feld.value.trim();
          if (!text) return;
          const antwort = await tun(() => api.freundeSchreiben(f.id, text));
          // Der Verlauf kommt vom Relay zurueck und zeichnet das Feld neu.
          if (antwort?.ok) for (const t of teile.gespraech.querySelectorAll("textarea")) if (t.value.trim() === text) t.value = "";
        });
        const reagieren = el("details", "profil-reagieren");
        reagieren.append(el("summary", "", "🎬 Auf eine Folge reagieren"));
        if (seite.folgen.length) {
          const wahl = el("select", "", null, { "aria-label": "Folge" });
          seite.folgen.forEach((x, i) => wahl.append(el("option", "", `${x.titel}${x.folge ? ` · S${x.staffel || 1} F${x.folge}` : ""}`, { value: String(i) })));
          const wort = el("input", "", null, { type: "text", maxLength: 300, placeholder: "Kommentar (freiwillig)", autocomplete: "off", "aria-label": "Kommentar zur Folge" });
          const zeichen = el("div", "profil-zeichenwahl");
          for (const z of seite.zeichen) zeichen.append(knopf(z, async () => {
            const a = await tun(() => api.freundeReagieren(f.id, seite.folgen[Number(wahl.value)], z, wort.value), "Reaktion ist raus.");
            if (a?.ok) wort.value = "";
          }, "", `Mit ${z} reagieren`));
          reagieren.append(wahl, wort, zeichen, el("p", "profil-hinweis", `${rufname(f)} sieht sie erst, wenn die Folge dort gesehen ist.`));
        } else reagieren.append(el("p", "profil-hinweis", "Dafür musst du erst eine Folge zu Ende schauen."));
        return [liste, form, reagieren];
      });
      if (tippt && !vorher.isConnected) {
        const feld = teile.gespraech.querySelector(".profil-schreiben textarea");
        feld?.focus();
        feld?.setSelectionRange(...tippt);
      }
      teilZeichnen("vergleich", [seite.vergleich, f.name, f.spitz, f.farbe, f.bild], () => {
        const v = seite.vergleich;
        if (!v) return [el("h4", "", "Vergleich"), el("p", "profil-hinweis", `${rufname(f)} hat „Mit Freunden vergleichen“ noch nicht eingeschaltet.`)];
        const kinder = [el("h4", "", "Vergleich"), tafelBauen(v, f)];
        if (v.genres.length) kinder.push(el("p", "profil-hinweis", `Beide mögen ${v.genres.slice(0, 4).join(", ")}.`));
        if (v.gemeinsame.length) kinder.push(...gemeinsameBauen(v, f));
        if (v.beide.length) {
          kinder.push(el("h4", "", "Das passt zu euch beiden"));
          const wand = el("div", "profil-wand ist-gross");
          for (const t of v.beide) {
            const k = el("button", "", null, { type: "button", title: `${t.titel} · ${t.genres.join(", ")}` });
            k.append(titelbild(t.bild, () => anfang(t.titel, "profil-wand-leer")), el("span", "", t.titel));
            k.addEventListener("click", () => empfehlenAn(f, { titel: t.titel, url: t.url, anbieter: t.anbieter, bild: t.bild }));
            wand.append(k);
          }
          kinder.push(wand, el("p", "profil-hinweis", "Aus deinen Vorschlägen, sortiert nach euren gemeinsamen Genres. Ein Klick empfiehlt den Titel."));
        }
        return kinder;
      });
      teilZeichnen("notizen", [f.spitz, f.favorit, f.melden, f.sicht, f.name], () => {
        const form = el("form", "profil-hinzufuegen");
        const feld = el("input", "", null, { type: "text", maxLength: 30, value: f.spitz, placeholder: `Spitzname für ${f.name}`, autocomplete: "off", "aria-label": "Spitzname" });
        form.append(feld, el("button", "soft-action", "Merken", { type: "submit" }));
        form.addEventListener("submit", (e) => { e.preventDefault(); tun(() => api.freundeNotiz(f.id, { spitz: feld.value }), "Gemerkt."); });
        const notiz = (feldname) => (an) => tun(() => api.freundeNotiz(f.id, { [feldname]: an }));
        const weg = el("div", "profil-knoepfe");
        weg.append(doppelt("Freund entfernen", "Wirklich entfernen?", async () => { const a = await auftrag("entfernen", f.id, `${f.name} ist kein Freund mehr.`); if (a?.ok) zeigen("freunde"); }),
          doppelt("Blockieren", "Wirklich blockieren?", async () => { const a = await auftrag("blockieren", f.id); if (a?.ok) zeigen("freunde"); }));
        return [el("h4", "", "Einstellungen"), form,
          schalter("Favorit", "Steht oben in deiner Liste.", f.favorit, notiz("favorit")),
          schalter("Melden, wenn online", "Ein Hinweis, sobald dieser Freund ELFIX öffnet.", f.melden, notiz("melden")),
          schalter("Darf sehen, was ich schaue", "Aus heißt: kein laufender Titel und keine Vergleichszahlen für diesen Freund.", f.sicht !== false, notiz("sicht")), weg];
      });
    }

    async function empfehlenAn(f, was) {
      const feld = el("textarea", "", null, { rows: 3, maxLength: 300, placeholder: "Kurzer Kommentar (freiwillig)", "aria-label": "Kommentar" });
      const text = await fragen(`„${was.titel}“ an ${rufname(f)}`, { felder: [feld], lesen: () => feld.value.trim() }, "Empfehlen");
      return text === null ? null : tun(() => api.freundeEmpfehlen(f.id, was, text));
    }

    // --- Rangliste, Aktivitaeten, Erfolge ------------------------------------------------

    async function uebersichtLaden() {
      const u = await api.freundeUebersicht().catch(() => null);
      if (!u?.ok || reiter !== "erfolge") return;
      teilZeichnen("rangliste", u.rangliste, () => (!u.rangliste.length ? [] : [el("h4", "", "Diese Woche"), ...u.rangliste.map((p, i) => {
        const zeile = mensch(p, `${p.folgen} ${p.folgen === 1 ? "Folge" : "Folgen"} · ${stundenText(p.sekunden)}`);
        zeile.prepend(el("b", "profil-platz", ["🥇", "🥈", "🥉"][i] || String(i + 1)));
        zeile.classList.toggle("ist-ich", p.ich === true);
        return p.ich ? zeile : zumFreund(zeile, p.id);
      })]));
      teilZeichnen("aktivitaeten", u.aktivitaeten, () => (!u.aktivitaeten.length ? [] : [el("h4", "", "Bei deinen Freunden"),
        ...u.aktivitaeten.slice(0, 12).map((a) => zumFreund(mensch({ ...a }, `${a.art === "fertig" ? `Hat ${a.titel} beendet` : `Erfolg: ${a.titel}`} · ${zeitText(a.at)}`), a.id))]));
      teilZeichnen("erfolge", u.erfolge, () => erfolgeBauen(u.erfolge));
    }

    const RAENGE = ["Bronze", "Silber", "Gold", "Platin", "Diamant", "Meister", "Großmeister", "Legende", "Mythos", "Unendlich"];
    const amTag = (at) => (at ? new Date(at).toLocaleDateString("de-DE") : "");
    const viele = (n) => Number(n).toLocaleString("de-DE");
    let erfolgAuf = "";
    const gruppenAuf = new Set(["Schauen"]);

    /** Ein aufklappbarer Bereich. Bei tausend Erfolgen entsteht der Inhalt erst beim Aufklappen. */
    function erfolgGruppe(name, da, gesamt, fuellen) {
      const k = el("details", "erfolg-gruppe", null, { open: gruppenAuf.has(name) });
      const kopfzeile = el("summary", "");
      kopfzeile.append(el("strong", "", name), el("progress", "", null, { max: gesamt, value: da, "aria-label": `${da} von ${gesamt}` }), el("small", "", `${da} / ${gesamt}`));
      k.append(kopfzeile);
      const bauen = () => { if (k.children.length === 1) k.append(...fuellen()); };
      if (k.open) bauen();
      k.addEventListener("toggle", () => { if (k.open) { gruppenAuf.add(name); bauen(); } else gruppenAuf.delete(name); });
      return k;
    }

    function erfolgMeister(m) {
      const k = el("details", `erfolg-meister erfolg-rang-${Math.max(0, m.rang)}${m.stufe ? " ist-da" : ""}${m.ziel ? "" : " ist-voll"}`, null, { open: erfolgAuf === m.id });
      const zusammen = el("summary", "");
      const text = el("span", "erfolg-text");
      text.append(el("small", "", m.stufe ? `${m.name} · ${RAENGE[m.rang]}` : m.name), el("strong", "", m.titel || "Noch offen"),
        el("span", "", m.naechste ? `${m.stufe ? "Als Nächstes: " : ""}${m.naechste.text}` : `${m.text} – alles geschafft`));
      const punkte = el("span", "erfolg-stufen", null, { "aria-label": `Stufe ${m.stufe} von ${m.stufen}` });
      for (const st of m.alle) punkte.append(el("i", `erfolg-rang-${st.rang}${st.da ? " ist-da" : ""}`));
      zusammen.append(el("span", "erfolg-bild", m.zeichen), text, punkte);
      if (m.ziel) zusammen.append(el("progress", "", null, { max: m.ziel - m.von, value: Math.max(0, m.wert - m.von), "aria-label": `${m.wert} von ${m.ziel}` }), el("small", "erfolg-wert", `${viele(m.wert)} / ${viele(m.ziel)}`));
      k.append(zusammen);
      const leiterBauen = () => {
        if (k.querySelector("ol")) return;
        const leiter = el("ol", "");
        for (const st of m.alle) {
          const zeile = el("li", `erfolg-rang-${st.rang}${st.da ? " ist-da" : ""}`);
          zeile.append(el("b", "", RAENGE[st.rang]), el("span", "", `${st.titel} – ${st.text}`), el("small", "", st.da ? amTag(st.at) || "✓" : ""));
          leiter.append(zeile);
        }
        k.append(leiter);
      };
      if (k.open) leiterBauen();
      k.addEventListener("toggle", () => {
        if (!k.open) { if (erfolgAuf === m.id) erfolgAuf = ""; return; }
        erfolgAuf = m.id;
        leiterBauen();
        for (const andere of teile.erfolge.querySelectorAll(".erfolg-meister[open]")) if (andere !== k) andere.open = false;
      });
      return k;
    }

    function erfolgeBauen({ stand: s, meisterungen, geheime, wahl }) {
      const kopfteil = el("div", "erfolg-kopf");
      const zahl = el("div", "erfolg-level");
      zahl.append(el("small", "", "Level"), el("strong", "", String(s.level)));
      const daneben = el("div", "erfolg-kopf-text");
      daneben.append(el("strong", "", `${viele(s.erreicht)} von ${viele(s.gesamt)} Erfolgen`),
        el("progress", "", null, { max: s.bis, value: s.seit, "aria-label": `Bis Level ${s.level + 1}` }),
        el("small", "", `Noch ${viele(s.bis - s.seit)} Punkte bis Level ${s.level + 1} · ${viele(s.punkte)} insgesamt`));
      kopfteil.append(zahl, daneben);

      const schalter = el("div", "erfolg-schalter");
      const haken = (text, name) => {
        const feld = el("label", "");
        const kasten = el("input", "", null, { type: "checkbox", checked: wahl[name] });
        kasten.addEventListener("change", () => { api.erfolgeWaehlen({ [name]: kasten.checked }).catch(() => {}); });
        feld.append(kasten, el("span", "", text));
        return feld;
      };
      const laut = el("input", "", null, { type: "range", min: "0", max: "100", value: String(wahl.laut), "aria-label": "Lautstärke der Erfolge" });
      const probe = (rang = 4) => wege.erfolgZeigen?.([{ zeichen: "🏆", name: "So klingt es", text: `Rang ${RAENGE[rang]}`, rang, rangName: RAENGE[rang], punkte: 0, stufen: 1, ton: true, laut: Number(laut.value) }]);
      laut.addEventListener("change", () => { api.erfolgeWaehlen({ laut: Number(laut.value) }).catch(() => {}); });
      let probeRang = 0;
      const lautFeld = el("label", "erfolg-laut");
      lautFeld.append(el("span", "", "Lautstärke"), laut);
      schalter.append(haken("Einblenden", "zeigen"), haken("Ton", "ton"), lautFeld,
        knopf("Probe hören", () => { probe(probeRang); probeRang = (probeRang + 1) % RAENGE.length; }, "soft-action"));

      const kinder = [el("h4", "", "Deine Erfolge"), kopfteil, schalter];
      // Was fast geschafft ist, steht oben: das ist der Grund, noch eine Folge zu schauen.
      const anteil = (m) => (m.ziel ? (m.wert - m.von) / (m.ziel - m.von) : 0);
      const nah = meisterungen.filter((m) => m.ziel && m.wert > 0 && m.nah).sort((a, b) => anteil(b) - anteil(a)).slice(0, 5);
      if (nah.length) {
        const liste = el("div", "erfolg-nah");
        for (const m of nah) {
          const zeile = el("div", `erfolg-rang-${m.naechste.rang}`);
          const text = el("span", "");
          text.append(el("strong", "", m.naechste.titel), el("small", "", `${m.naechste.text} · noch ${viele(m.ziel - m.wert)}`));
          zeile.append(el("span", "erfolg-bild", m.zeichen), text);
          liste.append(zeile);
        }
        kinder.push(el("h5", "", "Fast geschafft"), liste);
      }
      kinder.push(el("h5", "", "Alle Erfolge"));
      for (const gruppe of [...new Set(meisterungen.map((m) => m.gruppe))]) {
        const drin = meisterungen.filter((m) => m.gruppe === gruppe);
        kinder.push(erfolgGruppe(gruppe, drin.reduce((n, m) => n + m.stufe, 0), drin.reduce((n, m) => n + m.stufen, 0), () => {
          const feld = el("div", "erfolg-gitter");
          feld.append(...drin.map(erfolgMeister));
          return [feld];
        }));
      }
      const offen = geheime.filter((g) => !g.da).length;
      kinder.push(erfolgGruppe("Geheim", geheime.length - offen, geheime.length, () => {
        const feld = el("div", "erfolg-gitter");
        for (const g of geheime.filter((x) => x.da)) {
          const k = el("div", "erfolg-geheimnis erfolg-rang-geheim");
          const text = el("span", "erfolg-text");
          text.append(el("strong", "", g.name), el("span", "", g.text), el("small", "", amTag(g.at)));
          k.append(el("span", "erfolg-bild", g.zeichen), text);
          feld.append(k);
        }
        return [feld, el("p", "profil-hinweis", offen ? `${offen} sind noch verborgen. Wie man sie bekommt, steht erst da, wenn du sie hast.` : "Alle Geheimnisse gelüftet.")];
      }));
      return kinder;
    }

    // --- Wer schaut? ----------------------------------------------------------------------

    // Beim Start, ueber allem. Zu ist es erst, wenn jemand gewaehlt hat.
    const tor = el("dialog", "profil-tor", null, { "aria-label": "Wer schaut?" });
    if (!nurFreunde) document.body.append(tor);
    tor.addEventListener("cancel", (ereignis) => ereignis.preventDefault());
    tor.addEventListener("close", () => { if (stand?.gesperrt) tor.showModal(); });
    let torMarke = "";
    function torZeichnen() {
      if (!stand.gesperrt) { if (tor.open) tor.close(); return; }
      const marke = JSON.stringify(stand.profile);
      if (marke !== torMarke) {
        torMarke = marke;
        const fehler = el("p", "profil-hinweis ist-fehler", "", { "aria-live": "polite" });
        const oeffnen = async (arbeit, name) => {
          fehler.textContent = "";
          let antwort = await arbeit().catch(() => null);
          while (antwort?.pinVon) {
            const pin = await pinFragen(antwort.pinVon, antwort.text);
            if (pin === null) return;
            antwort = await arbeit(pin).catch(() => null);
          }
          if (!antwort?.ok) { fehler.textContent = antwort?.text || "Das hat nicht geklappt."; return; }
          if (!antwort.offen) fehler.textContent = `Einen Moment, ELFIX öffnet ${name} …`;
          setzen(antwort.stand);
        };
        const reihe = el("div", "profil-tor-reihe");
        for (const p of [...stand.profile, ...(stand.profile.some((x) => x.gast) ? [] : [{ id: "", name: "Gast", zeichen: "👋", farbe: "#64748b" }])]) {
          const k = el("button", "", null, { type: "button" });
          k.append(bild(p, "ist-riesig"), el("strong", "", `${p.name}${p.pin ? " 🔒" : ""}`));
          k.addEventListener("click", () => oeffnen((pin) => (p.id ? api.profilWechseln(p.id, pin) : api.profilGast(pin)), p.name));
          reihe.append(k);
        }
        tor.replaceChildren(el("h1", "", "Wer schaut?"), reihe, fehler);
      }
      if (!tor.open) { tor.showModal(); tor.querySelector("button")?.focus(); }
    }

    /** Eine Person aus einer Liste. */
    function waehlen(titel, leute, leer) {
      return new Promise((fertig) => {
        const liste = el("div", "profil-dabei");
        for (const p of leute) {
          const k = knopf("", () => ende(p), "profil-dabei-knopf");
          k.append(bild(p), el("span", "", p.name));
          liste.append(k);
        }
        const form = el("form", "");
        form.append(el("h3", "", titel), leute.length ? liste : el("p", "profil-hinweis", leer), knopf("Abbrechen", () => ende(null)));
        const ende = kastenOeffnen(form, fertig);
      });
    }

    function setzen(neu) {
      if (!neu?.profile || !neu.freunde) return;
      stand = neu;
      if (dialog.open) {
        if (!nurFreunde) profileZeichnen();
        freundeZeichnen();
        const f = freundId ? freund() : null;
        if (freundId && !f) zeigen("freunde");
        else if (f) { freundZeichnen(); if (seiteMarke !== marke(f)) freundLaden(); }
      }
      if (!nurFreunde) torZeichnen();
      wege.aufStand?.(stand);
    }

    // Ein verabredeter Termin beginnt. Ohne Antwort geht er von selbst auf; gezaehlt
    // wird im Hauptprozess, hier steht nur die Zahl dazu.
    const beginn = el("dialog", "profil-kasten", null, { "aria-label": "Verabredet" });
    if (!nurFreunde) document.body.append(beginn);
    beginn.addEventListener("cancel", () => api.freundeTerminWarten());
    let beginnUhr = 0;
    function terminZeigen(t) {
      clearInterval(beginnUhr);
      if (!t) { if (beginn.open) beginn.close(); return; }
      const bis = Date.now() + t.sekunden * 1000;
      const rest = el("p", "profil-hinweis", "");
      const zaehlen = () => { rest.textContent = `Geht in ${Math.max(0, Math.ceil((bis - Date.now()) / 1000))} Sekunden von selbst auf.`; };
      const knoepfe = el("div", "profil-knoepfe");
      const los = knopf("Jetzt starten", () => { beginn.close(); terminStarten(t.freund, t.termin).then((a) => { if (a?.text && !a.ok) wege.hinweis?.(a.text); }); }, "primary-action");
      knoepfe.append(los, knopf("Nicht jetzt", () => { beginn.close(); api.freundeTerminWarten(); }));
      const form = el("form", "");
      form.append(el("h3", "", t.text), rest, knoepfe);
      zaehlen();
      beginnUhr = setInterval(zaehlen, 500);
      beginn.replaceChildren(form);
      if (!beginn.open) beginn.showModal();
      los.focus();
    }

    return {
      setzen,
      terminZeigen,
      zu() { for (const d of [kasten, beginn, dialog]) if (d.open) d.close(); },
      offen: () => dialog.open,
      /** Eine Ebene zurueck: vom Freund zur Liste. false heisst, weiter zurueck geht es nicht. */
      zurueck: () => reiter === "freund" && (zeigen("freunde"), true),
      /** @param wunsch { freund?: id, code?: string, wechseln?: id } */
      async oeffnen(wunsch = {}) {
        if (stand?.gesperrt) return;
        if (!dialog.open) { if (nurFreunde) dialog.show(); else dialog.showModal(); }
        if (wunsch.code) { vorCode = wunsch.code; gezeichnet.delete("code"); }
        const neu = await api.profilStand().catch(() => null);
        if (neu) setzen(neu);
        else { melden("Der Stand ist gerade nicht lesbar.", true); return; }
        zeigen(wunsch.reiter ? wunsch.reiter : wunsch.freund ? "freund" : wunsch.code || neu.einladungen.length || neu.fragenMit?.length || neu.freunde.anfragen.length ? "freunde" : freundId ? "freund" : reiter, wunsch.freund || freundId);
        if (wunsch.code) melden(neu.freunde.gewollt ? "Der Code steht im Feld. Klick auf „Hinzufügen“." : "Schalte Freunde ein, dann steht der Code im Feld.");
        if (wunsch.wechseln) await tun((pin) => api.profilWechseln(wunsch.wechseln, pin), "ELFIX startet neu …");
      },
      /** Aus dem Menue einer Karte: wem? */
      async empfehlen(was) {
        const f = await waehlen(`„${was.titel}“ empfehlen`, (stand?.freunde.freunde || []).filter((x) => x.post).map((x) => ({ ...x, name: rufname(x) })), "Kein Freund mit passender Version. Beide brauchen dieselbe ELFIX-Fassung.");
        const antwort = f ? await empfehlenAn(stand.freunde.freunde.find((x) => x.id === f.id), was) : null;
        if (antwort) wege.hinweis?.(antwort.text);
      },
      async titelGeben(favoriteId, titel) {
        const p = await waehlen(`„${titel}“ geben an`, (stand?.profile || []).filter((x) => !x.aktiv && !x.gast), "Es gibt noch kein weiteres Profil.");
        const antwort = p ? await tun(() => api.profilTitelGeben(favoriteId, p.id)) : null;
        if (antwort) wege.hinweis?.(antwort.text);
      },
      async verstecken(titel, an) {
        const antwort = await tun(() => api.freundeVerstecken(titel, an));
        if (antwort) wege.hinweis?.(antwort.text);
      },
      stand: () => stand
    };
  }

  window.ProfilUi = { erstellen, kuerzel, schautText, zuletztText };
})();
