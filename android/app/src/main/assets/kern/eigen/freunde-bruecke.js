"use strict";

/*
 * Freunde auf dem Handy - die Verkabelung, nicht die Sache selbst.
 *
 * Verbindung, Postfach, Verschluesselung und Vergleichskarte sind dieselben
 * Module wie am Rechner (`freunde.js`, `freunde-app.js`, `freunde-post.js`,
 * `freunde-karte.js`). Hier steht, was dort in main.js liegt: wann verbunden
 * wird, was ein Hinweis ausloest und wie aus "darf ich mitschauen?" ein
 * gemeinsamer Raum wird.
 *
 * Was nur Java kann - einen Titel oeffnen, den Player fragen, etwas auf den
 * Bildschirm bringen -, geht als Ereignis hinaus; auf `freunde:tun` antwortet
 * Java mit getan().
 */
(function () {
  const { Freunde } = require("freunde");
  const { FreundeApp, schautMit } = require("freunde-app");
  const post = require("freunde-post");
  const { ZEICHEN } = post;
  const freundeKarte = require("freunde-karte");
  const plan = require("freunde-plan");
  const watchlist = require("watchlist");
  const folgenadresse = require("folgenadresse");
  const { websocketAdresse } = require("watchparty");
  const { TempRaeume } = require("temp-raeume");
  const { istFreundeRaum, raumName } = require("raumname");
  const erfolge = require("erfolge");
  const statistik = require("statistik");
  const taste = require("taste");
  const fortschritt = require("fortschritt");
  const profile = require("profil-bruecke");
  const runde = require("watchparty-bruecke");

  const EINLADUNG_GILT_MS = 6 * 60 * 60 * 1000;
  const MITSCHAUEN_GILT_MS = 3 * 60 * 1000;
  // Erst der Geraeteabgleich: das Hauptprofil koennte seinen Freunde-Schluessel
  // von einem anderen Geraet bekommen. Wer frueher fragt, legt ein zweites Konto an.
  const WARTEN_MS = 6000;
  const TUN_FRIST_MS = 20000;

  let client = null;
  let app = null;
  let angaben = { serverUrl: "", abgleich: false };
  let freigegeben = false;
  let freigabeUhr = 0;
  let schlaeft = false;
  let laeuft = null;
  let favoriten = [];
  let sitzungen = [];
  let datenDa = false;
  // Liegt die App sichtbar vorn? Nur dann erinnert sie selbst; sonst tut es Java.
  let vorn = false;
  let wacheAn = false;
  let wacheZuletzt = "";
  const wacheSchluessel = new Map();

  const einladungen = new Map();
  const fragenMit = new Map();
  const gefragt = new Map();
  const raeume = new TempRaeume();
  const offen = new Map();
  let nummer = 0;

  function ereignis(name, nutzlast) {
    if (window.ElfixKern && typeof window.ElfixKern.ereignis === "function") window.ElfixKern.ereignis(name, nutzlast);
  }

  const ablage = () => profile.ablage();
  const aktives = () => (ablage() && ablage().aktives()) || {};

  // --- Java etwas tun lassen --------------------------------------------------

  function tun(was, felder) {
    return new Promise((fertig, geplatzt) => {
      nummer += 1;
      const nr = nummer;
      const uhr = setTimeout(() => { offen.delete(nr); geplatzt(new Error("Das hat zu lange gedauert.")); }, TUN_FRIST_MS);
      offen.set(nr, { fertig, geplatzt, uhr });
      ereignis("freunde:tun", { ...(felder || {}), nr, was });
    });
  }

  function getan(nr, wert, fehler) {
    const eintrag = offen.get(Number(nr));
    if (!eintrag) return false;
    offen.delete(Number(nr));
    clearTimeout(eintrag.uhr);
    if (fehler) eintrag.geplatzt(new Error(String(fehler)));
    else eintrag.fertig(wert || {});
    return true;
  }

  async function wartenBis(pruefen, frist, text) {
    const ende = Date.now() + frist;
    while (!pruefen()) {
      if (Date.now() > ende) throw new Error(text);
      await new Promise((fertig) => { setTimeout(fertig, 150); });
    }
  }

  // --- Einrichten ---------------------------------------------------------------

  /**
   * @param datei der Inhalt von freunde.json dieses Profils, oder ""
   * @param gemeldetBis bis zu dieser Nummer hat die Benachrichtigung schon Bescheid gesagt
   */
  function starten(datei, gemeldetBis) {
    if (client) return stand();
    client = new Freunde({
      onStand: () => { app.standNeu(); melden(); },
      onPost: (eintraege) => app.postEmpfangen(eintraege),
      onKarte: (karte) => app.karteEmpfangen(karte),
      seit: () => app.seit,
      onHinweis: hinweis,
      onGeloescht: () => {
        if (aktives().freunde) ablage().aendern(ablage().aktiv, { freunde: false, teilen: false, vergleichen: false });
        profile.geaendert();
      }
    });
    app = new FreundeApp({
      client,
      lesen: () => { try { return JSON.parse(datei || "null"); } catch { return null; } },
      schreiben: (daten) => ereignis("freunde:datei", { text: JSON.stringify(daten) }),
      umgebung: {
        schluessel: () => (ablage() ? ablage().freundeSchluessel() : ""),
        name: () => aktives().name || "",
        notizen: () => aktives().notizen || {},
        gesehen: folgeGesehen,
        vergleichen: () => Boolean(aktives().vergleichen),
        // Die Karte rechnet dieses Geraet nur, wenn kein Rechner es tut: beide
        // schickten sonst abwechselnd leicht verschiedene Zahlen.
        karteRuht: () => Boolean(aktives().vergleichen) && (!datenDa || rechnerDabei()),
        karte: eigeneKarte,
        melden: (text, freund, n) => sagen(text, freund, n && n.art === "termin" ? { termin: n.id } : {}),
        geaendert: melden
      }
    });
    profile.beiAenderung(abgleichen);
    runde.beiWechsel(melden);
    app.gemeldetBis = Number(gemeldetBis) || 0;
    setInterval(() => {
      for (const raum of raeume.faellig(inBenutzung)) raumVerlassen(raum);
      if (!vorn || !aktives().freunde || profile.stand().gesperrt) return;
      const jetzt = app.erinnerungen();
      for (const t of jetzt) ereignis("freunde:termin", { ...terminKurz(t), art: t.erinnerung, laeuft: Boolean(laeuft) });
      if (jetzt.length) melden();
    }, 10000);
    // Java schickt die Relay-Adresse meist schon, bevor es hier losgeht. Ohne
    // dieses Nachholen blieben die Freunde nach jedem Neustart aus.
    abgleichen();
    return stand();
  }

  /** @param neu { serverUrl, abgleich } */
  function konfigurieren(neu) {
    angaben = { serverUrl: "", abgleich: false, ...(neu || {}) };
    abgleichen();
    return stand();
  }

  function abgleichen() {
    if (!client || !ablage()) return;
    const profil = aktives();
    const an = Boolean(profil.freunde) && !profile.stand().gesperrt;
    if (!profil.teilen) client.spieltSetzen(null);
    if (!freigegeben && angaben.abgleich) {
      if (an && !freigabeUhr) freigabeUhr = setTimeout(() => { freigegeben = true; abgleichen(); }, WARTEN_MS);
      melden();
      return;
    }
    client.konfigurieren({
      an, serverUrl: angaben.serverUrl, nachweis: ablage().freundeNachweis(), pub: (an && app.paar() && app.paar().pub) || "",
      profil: { name: profil.name, farbe: profil.farbe, zeichen: profil.zeichen, at: profil.at }
    });
    if (schlaeft) client.trennen();
    spieltMelden();
    melden();
  }

  /** Liegt die App laenger weg, ist man auch fuer Freunde nicht da. */
  function wach(an, gemeldetBis) {
    schlaeft = an !== true;
    if (!client) return;
    app.gemeldetBis = Math.max(app.gemeldetBis, Number(gemeldetBis) || 0);
    if (schlaeft) { client.trennen(); melden(); } else if (client.an) client.verbinden();
  }

  function sichtbar(an) { vorn = an === true; }

  // --- Was Java braucht, um bei geschlossener App Bescheid zu sagen -----------------

  const terminKurz = (t) => ({ id: t.id, freund: t.freundId, name: t.name, was: t.was, wann: t.wann, ich: t.ich, er: t.er });

  /** Ohne eingeschaltete Benachrichtigungen verlaesst nichts davon den Kern. */
  function wache(an) {
    wacheAn = an === true;
    wacheZuletzt = "";
    wacheMelden();
  }

  function wacheMelden() {
    if (!wacheAn || !client || !ablage() || profile.stand().gesperrt) return;
    let satz = null;
    if (!aktives().freunde) satz = { aus: true };
    else if (client.stand && client.adresse) {
      const eigenes = app.paar();
      const status = client.status();
      // Ein Profil mit PIN verraet auf dem Sperrbildschirm nichts - dann braucht es auch keine Schluessel.
      const diskret = Boolean((profile.stand().profile || []).find((p) => p.aktiv && p.pin));
      const schluessel = (pub) => {
        if (diskret || !pub || !eigenes) return "";
        if (!wacheSchluessel.has(pub)) {
          try { wacheSchluessel.set(pub, post.gemeinsam(eigenes, pub).toString("base64")); } catch { wacheSchluessel.set(pub, ""); }
        }
        return wacheSchluessel.get(pub);
      };
      satz = { url: websocketAdresse(client.adresse), nachweis: client.nachweis, pub: (eigenes && eigenes.pub) || "", seit: app.seit, diskret,
        ruhe: Boolean(status.ich && status.ich.status === "stoeren"),
        freunde: Object.fromEntries(status.freunde.map((f) => [f.id, { name: app.name(f), pub: f.pub || "", k: schluessel(f.pub) }])),
        anfragen: status.anfragen.map((p) => p.id),
        termine: app.anstehendes().slice(0, 40).map(terminKurz),
        runden: Object.fromEntries(status.freunde.flatMap((f) => app.runden(f.id).slice(-6).map((r) => [r.id, { meine: r.ich.ja, seine: r.er.ja, titel: r.titel.map((t) => t.titel) }]))) };
    }
    const text = satz && JSON.stringify(satz);
    if (!text || text === wacheZuletzt) return;
    wacheZuletzt = text;
    ereignis("freunde:wache", satz);
  }

  const rechnerDabei = () => {
    try { return (require("geraete-bruecke").status().devices || []).some((g) => g.typ === "pc"); } catch { return false; }
  };

  // --- Was dieses Profil gesehen hat ---------------------------------------------

  /** Die Ablage von Java - fuer Vergleich, Karte und "hast du die Folge gesehen?". */
  function daten(neueFavoriten, neueSitzungen) {
    favoriten = Array.isArray(neueFavoriten) ? neueFavoriten : [];
    sitzungen = Array.isArray(neueSitzungen) ? neueSitzungen : [];
    datenDa = true;
    if (app) app.karteSpaeter();
    return true;
  }

  const titelVon = (f) => fortschritt.cleanBaseMediaTitle(f.title, f.url) || f.title;

  function istVersteckt(titel) {
    const key = taste.titelSchluessel(titel);
    return Boolean(key) && (aktives().versteckt || []).some((e) => e.key === key);
  }

  function folgeGesehen(key, staffel, folge) {
    const da = favoriten.filter((f) => taste.titelSchluessel(titelVon(f)) === key);
    if (da.some((f) => f.completed || (f.completedEpisodes || []).some((e) => Number(e.season) === staffel && Number(e.episode) === folge))) return true;
    return sitzungen.some((s) => s.abgeschlossen && Number(s.season) === staffel && Number(s.episode) === folge && taste.titelSchluessel(s.titel) === key);
  }

  function sitzungInfo() {
    const nachId = new Map(favoriten.map((f) => [f.id, f]));
    const genresVon = require("empfehlung-bruecke").genresVon;
    return (sitzung) => {
      const f = nachId.get(sitzung.favoriteId);
      return { genres: genresVon((f && f.url) || sitzung.url), bild: "", raum: sitzung.raum || raumName(f && f.watchpartyRoom) };
    };
  }

  function eigeneKarte() {
    const info = sitzungInfo();
    const zeitraum = (von) => statistik.auswerten(sitzungen, { von, bis: Date.now(), titel: info });
    const alles = zeitraum(Number.NEGATIVE_INFINITY);
    const messung = erfolge.messen({ sitzungen, info, alles, favoriten, zaehler: app.zaehler, freunde: ((client.stand && client.stand.freunde) || []).length, titelVon });
    // Gezaehlt und gemerkt, aber hier nirgends angezeigt.
    const ergebnis = erfolge.auswerten(messung, app.erfolge);
    if (JSON.stringify(ergebnis.bekannt) !== JSON.stringify(app.erfolge)) { app.erfolge = ergebnis.bekannt; app.sichern(); }
    return freundeKarte.bauen({ woche: zeitraum(freundeKarte.wochenbeginn().getTime()), alles, favoriten, erfolge: ergebnis.erreicht, level: ergebnis.stand.level, versteckt: istVersteckt, titelVon });
  }

  // --- Was gerade laeuft ----------------------------------------------------------

  /** @param neu { titel, url, staffel, folge, typ, anbieter, bild } oder null */
  function spielt(neu) {
    laeuft = neu && neu.url ? neu : null;
    spieltMelden();
    if (client) melden();
    return true;
  }

  function spieltMelden() {
    if (!client) return;
    const titel = laeuft ? String(laeuft.titel || "") : "";
    client.spieltSetzen(titel && aktives().teilen && !istVersteckt(titel) ? { titel, staffel: laeuft.staffel, folge: laeuft.folge } : null);
  }

  function inBenutzung(raum) {
    return Boolean(laeuft) && runde.lageFuer(laeuft.url).room === raum;
  }

  // --- Hinweise ---------------------------------------------------------------------

  function sagen(text, freund, dazu) {
    if (text) ereignis("freunde:melden", { text, freund: (freund && freund.id) || "", ...(dazu || {}) });
  }

  function hinweis(nachricht) {
    const id = nachricht.von.id;
    const name = [...app.name(app.freund(id) || nachricht.von)].slice(0, 40).join("");
    const titel = String(nachricht.titel || "").slice(0, 120);
    if (nachricht.art === "anfrage") sagen(`${name} möchte mit dir befreundet sein.`, null, { anfrage: id });
    else if (nachricht.art === "angenommen") sagen(`${name} hat deine Anfrage angenommen.`);
    else if (nachricht.art === "einladung" && !runde.codeBeanstandung(String(nachricht.raum || ""))) {
      einladungen.set(id, { id, von: nachricht.von, raum: nachricht.raum, titel, at: Date.now() });
      sagen(`${name} lädt dich zur Watchparty ein${titel ? `: ${titel}` : ""}.`, null, { einladung: id, raum: nachricht.raum, titel });
    } else if (nachricht.art === "mitschauen") {
      fragenMit.set(id, { id, von: nachricht.von, titel, at: Date.now() });
      sagen(`${name} möchte bei ${titel || "dir"} mitschauen.`, nachricht.von, { frage: id });
    } else if (nachricht.art === "mitschauen-weg") {
      frageWeg(id);
    } else if (gefragt.has(id) && (nachricht.art === "mitschauen-ja" || nachricht.art === "mitschauen-nein")) {
      const frisch = Date.now() - gefragt.get(id) < MITSCHAUEN_GILT_MS + 30000;
      gefragt.delete(id);
      if (nachricht.art === "mitschauen-nein") sagen(`${name} möchte gerade allein schauen.`);
      else if (frisch) mitschauBeitreten(nachricht, name).catch((fehler) => sagen(fehler.message));
    } else return;
    melden();
  }

  function frageWeg(id) {
    fragenMit.delete(id);
    ereignis("freunde:frageweg", { id });
  }

  // --- Der gemeinsame Raum ------------------------------------------------------------

  function raeumeMelden() { ereignis("freunde:raeume", { codes: raeume.codes }); }

  const verbunden = (raum) => (runde.status().rooms || []).some((r) => r.room === raum && r.connected);
  const eintrag = (key, raum) => runde.eintraege().find((e) => e.key === key && e.room === raum) || null;

  async function raumBetreten(raum, { temporaer = false, freundId = "" } = {}) {
    const eingerichtet = runde.status().enabled && (runde.status().rooms || []).some((r) => r.room === raum) && !raeume.hat(raum);
    if (!eingerichtet && (temporaer || istFreundeRaum(raum))) {
      raeume.betreten(raum, freundId);
      for (const alt of raeume.ueberzaehlig(raum)) raumVerlassen(alt);
      raeumeMelden();
    } else if (!eingerichtet) await tun("raumDazu", { raum });
    await wartenBis(() => verbunden(raum), 12000, "Der Raum ist gerade nicht erreichbar.");
  }

  /** Der Raum fuer heute mit diesem Freund. Steht schon einer, ist es derselbe. */
  function raumFuerFreund(freund) {
    return raeume.mit(freund.id) || plan.neuerRaum(aktives().name, freund.name);
  }

  /**
   * Einen Titel fuer beide in diesen Raum stellen.
   * @param zuerst false: der andere stellt ihn ein, hier wird kurz darauf gewartet -
   *   sonst staende er bei gleichzeitigem Beginn zweimal da
   */
  async function gemeinsamTeilen(freund, was, raum, zuerst) {
    if (!(await tun("anbieter", { url: was.url })).da) throw new Error("Den Anbieter dazu hast du nicht eingerichtet.");
    await raumBetreten(raum, { temporaer: true, freundId: freund.id });
    const url = plan.startAdresse(was.url);
    const stelle = plan.folgeAus(url);
    const satz = { title: was.titel, url, providerName: was.anbieter || "", thumbnail: was.bild || "", type: was.typ || fortschritt.inferMediaType(url) || "serie",
      season: stelle.staffel || was.staffel || 0, episode: stelle.folge || was.folge || 0 };
    const key = runde.titelSchluessel(satz);
    if (!zuerst) await wartenBis(() => eintrag(key, raum), 6000, "").catch(() => {});
    if (eintrag(key, raum)) return key;
    if (!key || !runde.teilen({ ...satz, key }, raum)) throw new Error("Der Titel ließ sich nicht teilen.");
    await wartenBis(() => eintrag(key, raum), 8000, "Der Raum hat den Titel nicht bestätigt.");
    return key;
  }

  async function terminStarten(id, terminId) {
    const freund = app.freund(id);
    const t = app.termin(id, terminId);
    if (!freund || !t || !["steht", "jetzt"].includes(t.stand)) throw new Error("Dieser Termin gilt nicht mehr.");
    app.terminBegonnen(t.id);
    if ((await tun("lage", {})).raum === t.raum) return { text: "Ihr seid schon mittendrin." };
    await titelImRaumOeffnen(await gemeinsamTeilen(freund, t, t.raum, t.eigen), t.raum);
    app.zaehlen("mitgeschaut");
    return { text: `${t.was} geht auf.` };
  }

  /** Aus einer Benachrichtigung: die App geht gerade erst auf, die Leitung steht noch nicht. */
  const erstVerbinden = () => wartenBis(() => client.status().verbunden, 25000, "Das Relay ist gerade nicht erreichbar.");

  /**
   * Was sich zu zweit aussuchen laesst: nichts, das einer von beiden kennt.
   * @param vorschlaege die Reihen von Java
   * @param neu lehnt ab, was im Stapel schon dran war
   */
  async function wischQuellen(freund, vorschlaege, neu) {
    const ich = eigeneKarte();
    const er = app.karteVon(freund.id);
    const kennt = new Set([...ich.serien, ...((er && er.serien) || [])].map((s) => s.key));
    const { genresVon, entdeckungsSeite } = require("empfehlung-bruecke");
    const alsTitel = (v) => ({ titel: v.title, url: v.url, anbieter: v.providerName || "", bild: v.image || "", typ: v.type || "" });
    const erlaubt = (t) => /^https?:/.test(t.url) && !folgenadresse.istFreieSeite(t.url) && neu(t.titel) && !kennt.has(taste.titelSchluessel(t.titel)) && !istVersteckt(t.titel);
    const alle = (Array.isArray(vorschlaege) ? vorschlaege : []).filter((v) => v && v.title && v.url && !v.viaSearch && erlaubt(alsTitel(v)));
    const vorgemerkt = favoriten.filter((f) => watchlist.istVorgemerkt(f) && !f.watchpartyRoom && !f.lastWatchedAt && !f.watched && !(f.completedEpisodes || []).length)
      .map((f) => ({ titel: titelVon(f), url: f.url, anbieter: f.providerName || "", bild: f.thumbnail || "", typ: f.type || "" }));
    const beide = er ? freundeKarte.fuerBeide(alle, (v) => genresVon(v.url), ich, er, plan.WISCHEN_MAX) : [];
    const quellen = [beide, vorgemerkt.filter(erlaubt), alle.map(alsTitel)];
    // Das reicht fuer die ersten Karten. Danach geht es durch den ganzen Katalog.
    if (new Set(quellen.flat().map((t) => taste.titelSchluessel(t.titel))).size < plan.WISCHEN_MAX) {
      quellen.push(...(await app.ausKatalog(freund.id, (art, versatz, anzahl) => entdeckungsSeite(art, versatz, anzahl, false), (v) => erlaubt(alsTitel(v)))).map((liste) => liste.map(alsTitel)));
    }
    return quellen.map((liste) => liste.map((t) => ({ ...t, info: (genresVon(t.url) || []).slice(0, 3).map((g) => g.label).join(" · ") })));
  }

  /** Der Abend ist vorbei: austragen, der Titel gehoert wieder nur einem selbst. */
  function raumVerlassen(raum) {
    if (!raeume.hat(raum)) return;
    const andere = (((runde.status().rooms || []).find((r) => r.room === raum) || {}).peers || []).length > 1;
    for (const e of runde.eintraege().filter((x) => x.room === raum)) {
      // Der Letzte raeumt den Titel weg, sonst bliebe er beim Relay liegen.
      if (!andere && e.mine) runde.entfernen(e.key, raum);
      else if (e.joined) runde.verlassen(e.key, raum);
    }
    raeume.verlassen(raum);
    // Einen Augenblick spaeter trennen, damit das Verlassen noch hinausgeht.
    setTimeout(raeumeMelden, 400);
  }

  async function beitreten(key, raum) {
    runde.beitreten(key, raum);
    await wartenBis(() => (eintrag(key, raum) || {}).joined, 8000, "Der Beitritt hat nicht geklappt.");
  }

  /** Was hier gerade laeuft, wird zur Runde - samt dem schon offenen Player. */
  async function laufendesInRunde(raum) {
    if (!laeuft) throw new Error("Kein Titel geöffnet.");
    const satz = { title: laeuft.titel, url: laeuft.url, providerName: laeuft.anbieter || "", thumbnail: laeuft.bild || "",
      type: laeuft.typ || fortschritt.inferMediaType(laeuft.url) || "serie", season: Number(laeuft.staffel) || 0, episode: Number(laeuft.folge) || 0 };
    const key = runde.titelSchluessel(satz);
    if (!key || !runde.teilen({ ...satz, key }, raum)) throw new Error("Der Titel ließ sich nicht teilen.");
    await wartenBis(() => eintrag(key, raum), 8000, "Der Raum hat den Titel nicht bestätigt.");
    await beitreten(key, raum);
    await tun("mitspielen", { key, raum, url: laeuft ? laeuft.url : satz.url });
    return key;
  }

  async function titelImRaumOeffnen(key, raum) {
    await wartenBis(() => eintrag(key, raum), 15000, "Der Titel ist im Raum nicht angekommen.");
    await beitreten(key, raum);
    await tun("oeffnen", { key, raum });
    anschieben(key, raum).catch(() => {});
  }

  /**
   * Steht die Runde beim Beitritt auf Pause, faehrt sie jetzt los - fuer beide.
   * Laeuft sie bei einem anderen, bleibt sie in Ruhe: dann holt der normale
   * Beitritt auf.
   */
  async function anschieben(key, raum) {
    let lage = null;
    for (const bis = Date.now() + 60000; ; await new Promise((fertig) => { setTimeout(fertig, 700); })) {
      if (Date.now() > bis) return;
      lage = await tun("lage", {});
      if (lage.raum === raum && lage.bereit) break;
    }
    for (const bis = Date.now() + 4000; Date.now() < bis; await new Promise((fertig) => { setTimeout(fertig, 700); })) {
      lage = await tun("lage", {});
      if (lage.raum !== raum || !lage.steht || runde.andereSpielen(key, raum)) return;
    }
    runde.meldungSenden(`${runde.MELDE_AKTION}play:${Number(lage.stelle) || 0}`, key, lage.url, raum);
  }

  // --- Mitschauen und einladen -----------------------------------------------------------

  async function mitschauAnnehmen(id) {
    const frage = fragenMit.get(id);
    const freund = app.freund(id);
    frageWeg(id);
    if (!frage || !freund || Date.now() - frage.at > MITSCHAUEN_GILT_MS) throw new Error("Die Anfrage gilt nicht mehr.");
    let { raum, key } = await tun("lage", {});
    if (!raum || !key) {
      raum = raumFuerFreund(freund);
      await raumBetreten(raum, { temporaer: true, freundId: freund.id });
      key = await laufendesInRunde(raum);
    }
    const antwort = await client.mitschauenAntwort(id, { ja: true, raum, key, titel: frage.titel });
    if (!antwort.ok) throw new Error(antwort.text);
    app.zaehlen("mitgeschaut");
    return { text: `${app.name(freund)} schaut gleich mit.` };
  }

  async function mitschauBeitreten({ von, raum, key }, name) {
    if (runde.codeBeanstandung(String(raum || "")) || !key) throw new Error("Die Antwort war unvollständig.");
    sagen(`${name} hat angenommen. Einen Moment …`);
    await raumBetreten(raum, { temporaer: true, freundId: von.id });
    await titelImRaumOeffnen(key, raum);
    app.zaehlen("mitgeschaut");
  }

  async function mitantwort(id, ja) {
    if (ja === true) return mitschauAnnehmen(id);
    frageWeg(id);
    await client.mitschauenAntwort(id, { ja: false });
    return {};
  }

  async function einladen(id) {
    const freund = app.freund(id);
    if (!freund) throw new Error("Das geht nur bei Freunden.");
    const lage = await tun("lage", {});
    const raum = lage.raum || raumFuerFreund(freund);
    await raumBetreten(raum, { freundId: freund.id });
    let key = lage.key;
    if (!lage.raum) key = laeuft ? await laufendesInRunde(raum).catch(() => "") : "";
    const titel = key ? (eintrag(key, raum) || {}).title || "" : "";
    const antwort = await client.einladen(freund.id, raum, titel);
    if (!antwort.ok) throw new Error(antwort.text);
    return { text: antwort.text };
  }

  async function einladung(id, annehmen) {
    const da = einladungen.get(id);
    einladungen.delete(id);
    if (annehmen !== true) return {};
    if (!da) throw new Error("Diese Einladung gilt nicht mehr.");
    await raumBetreten(da.raum, { freundId: da.id });
    if (da.titel) {
      const gemeint = () => runde.eintraege().find((e) => e.room === da.raum && e.title === da.titel);
      await wartenBis(gemeint, 6000, "").catch(() => {});
      const treffer = gemeint();
      if (treffer) {
        titelImRaumOeffnen(treffer.key, da.raum).catch((fehler) => sagen(fehler.message));
        return { text: `„${da.titel}“ geht gleich auf.` };
      }
    }
    return { text: `Du bist im Raum „${raumName(da.raum)}“.` };
  }

  async function mitschauen(id) {
    const antwort = await client.mitschauen(id);
    if (!antwort.ok) throw new Error(antwort.text);
    gefragt.set(id, Date.now());
    return { text: antwort.text };
  }

  // --- Auftraege der Oberflaeche ------------------------------------------------------------

  const AUFTRAEGE = new Set(["hinzufuegen", "annehmen", "entfernen", "blockieren", "freigeben", "neuerCode", "statusSetzen"]);
  const gekonnt = (antwort) => { if (!antwort.ok) throw new Error(antwort.text); return { text: antwort.text || "" }; };

  function aendern(felder) {
    ablage().aendern(ablage().aktiv, felder);
    profile.geaendert();
  }

  const WEGE = {
    schalten(an) {
      if (ablage().istGast()) throw new Error("Ein Gast hat keine Freunde. Wechsle dafür in ein anderes Profil.");
      freigegeben = true;
      aendern({ freunde: an === true, ...(an === true ? {} : { teilen: false, vergleichen: false }) });
    },
    teilen(an) { aendern({ teilen: an === true }); },
    async vergleichen(an) {
      aendern({ vergleichen: an === true });
      if (an === true) { app.karteSpaeter(500); return; }
      // Abschalten heisst: die Karten verschwinden jetzt - auch die, die der Rechner verteilt hat.
      for (const f of (client.stand && client.stand.freunde) || []) await client.karte(f.id, "");
      app.geschickt.clear();
      app.sichern();
    },
    async auftrag(art, wert) {
      if (!AUFTRAEGE.has(art)) throw new Error("Das geht nicht.");
      return gekonnt(await client[art](String(wert || "").slice(0, 200)));
    },
    async loeschen() { return gekonnt(await client.loeschen()); },
    async notiz(id, felder) {
      const freund = app.freund(id);
      if (!freund) throw new Error("Das geht nur bei Freunden.");
      const neu = {};
      if (felder.spitz !== undefined) neu.spitz = String(felder.spitz || "").slice(0, 60);
      for (const feld of ["favorit", "melden"]) if (felder[feld] !== undefined) neu[feld] = felder[feld] === true;
      if (Object.keys(neu).length) {
        const notizen = aktives().notizen || {};
        aendern({ notizen: { ...notizen, [id]: { ...(notizen[id] || {}), ...neu } } });
      }
      if (felder.sicht !== undefined) {
        gekonnt(await client.sicht(id, felder.sicht === true));
        if (felder.sicht === true) app.karteSpaeter(500);
        else { await client.karte(id, ""); app.geschickt.delete(id); app.sichern(); }
      }
      return {};
    },
    mitschauen,
    mitantwort,
    einladen,
    einladung,
    async schreiben(id, text) { return gekonnt(await app.schicken(id, "text", { text })); },
    async empfehlen(id, was, text) {
      const titel = fortschritt.cleanBaseMediaTitle(was.titel, was.url) || was.titel;
      gekonnt(await app.schicken(id, "empfehlung", { titel, url: was.url, anbieter: was.anbieter, bild: was.bild, typ: was.typ, text }));
      return { text: `„${titel}“ ist empfohlen.` };
    },
    titelwahl() {
      const offene = favoriten.filter((f) => f.lastWatchedAt || watchlist.istVorgemerkt(f));
      const sortiert = neuesteZuerst(offene, (f) => f.lastWatchedAt).filter((f) => /^https?:/.test(String(f.url)) && !folgenadresse.istFreieSeite(f.url) && !istVersteckt(titelVon(f)));
      return { titel: einmal(sortiert.map((f) => {
        const gelesen = folgenadresse.lesen(f.url);
        return { titel: titelVon(f), url: f.url, anbieter: f.providerName || "", bild: f.customThumbnail || f.thumbnail || "", typ: f.type || "", serie: Boolean(gelesen && !gelesen.filme),
          staffel: (gelesen && gelesen.staffel) || Number(f.season) || 1, folge: (gelesen && gelesen.folge) || Number(f.episode) || 1 };
      }), (t) => taste.titelSchluessel(t.titel), 80) };
    },
    async verabreden(id, was) { return gekonnt(await app.verabreden(id, was)); },
    async termin(id, terminId, ja) { return gekonnt(await app.terminAntworten(id, terminId, ja === true)); },
    terminStarten,
    async terminAussen(id, terminId) {
      await erstVerbinden();
      // Die Post kommt kurz nach dem Stand.
      await wartenBis(() => app.termin(id, terminId), 8000, "Dieser Termin gilt nicht mehr.");
      return terminStarten(id, terminId);
    },
    async einladungAussen(id, raum, titel) {
      await erstVerbinden();
      const freund = app.freund(id);
      if (!freund || runde.codeBeanstandung(String(raum || ""))) throw new Error("Diese Einladung gilt nicht mehr.");
      einladungen.set(id, { id, von: freund, raum, titel: String(titel || "").slice(0, 120), at: Date.now() });
      return einladung(id, true);
    },
    /** Karten fuer "Was schauen wir?". @param weiter nur Nachschub, ohne dem Freund Bescheid zu sagen */
    async aussuchen(id, weiter, vorschlaege) {
      const freund = app.freund(id);
      if (!freund) throw new Error("Das geht nur bei Freunden.");
      if (!datenDa) throw new Error("Einen Moment noch, deine Titel werden geladen.");
      const antwort = await app.aussuchen(id, weiter === true, (neu) => wischQuellen(freund, vorschlaege, neu));
      return { ...gekonnt(antwort), stapel: antwort.stapel };
    },
    wischen(id, rundeId, nr, ja) {
      const antwort = app.wischen(id, rundeId, Number(nr), ja === null ? null : ja === true);
      if (!antwort) throw new Error("Diese Karte gibt es nicht mehr.");
      return antwort;
    },
    async zusammen(id, rundeId, nr) {
      const freund = app.freund(id);
      const r = app.runden(id).find((x) => x.id === rundeId);
      const t = r && r.titel[Number(nr)];
      if (!freund || !t) throw new Error("Diese Karte gibt es nicht mehr.");
      if (!freund.online && !freund.erreichbar) throw new Error(`${app.name(freund)} ist gerade nicht online. Verabredet euch dafür.`);
      const raum = raumFuerFreund(freund);
      const key = await gemeinsamTeilen(freund, t, raum, true);
      const antwort = gekonnt(await client.einladen(id, raum, (eintrag(key, raum) || {}).title || t.titel));
      await titelImRaumOeffnen(key, raum);
      return antwort;
    },
    async reagieren(id, folge, zeichen, text) {
      return gekonnt(await app.schicken(id, "reaktion", { key: taste.titelSchluessel(folge.titel), titel: folge.titel, staffel: folge.staffel, folge: folge.folge, zeichen, text }));
    }
  };

  /** Ein Fehler hier ist eine Auskunft und keine Panne. */
  async function auftrag(was, werte) {
    try {
      if (!client || !Object.prototype.hasOwnProperty.call(WEGE, was)) throw new Error("Das geht gerade nicht.");
      if (was !== "schalten" && profile.stand().gesperrt) throw new Error("Wähle zuerst dein Profil.");
      return { ok: true, text: "", ...((await WEGE[was](...(Array.isArray(werte) ? werte : []))) || {}) };
    } catch (fehler) {
      return { ok: false, text: String((fehler && fehler.message) || fehler) };
    } finally {
      melden();
    }
  }

  // --- Was zu sehen ist ------------------------------------------------------------------------

  function link(code) {
    try {
      const url = new URL(String(angaben.serverUrl || "").replace(/^ws/, "http"));
      return code && /^https?:$/.test(url.protocol) ? `${url.origin}/freund/${code}` : "";
    } catch { return ""; }
  }

  function person(p) { return { id: p.id, name: app.name(p), farbe: p.farbe || "", zeichen: p.zeichen || "" }; }

  function stand() {
    if (!client || !ablage()) return { gewollt: false, freunde: [] };
    const nun = Date.now();
    for (const [id, e] of einladungen) if (nun - e.at > EINLADUNG_GILT_MS) einladungen.delete(id);
    for (const [id, e] of fragenMit) if (nun - e.at > MITSCHAUEN_GILT_MS) frageWeg(id);
    for (const [id, at] of gefragt) if (nun - at > MITSCHAUEN_GILT_MS) gefragt.delete(id);
    const profil = aktives();
    const status = client.status();
    const lageHier = laeuft ? runde.lageFuer(laeuft.url) : {};
    const hier = lageHier.room || "";
    const andere = hier ? runde.andereNamen(lageHier.key, hier) : [];
    const folge = (s) => (s.folge ? ` · S${s.staffel || 1} F${s.folge}` : "");
    const rang = (f) => (f.spielt ? 0 : f.online ? 1 : 2);
    const code = (status.ich && status.ich.code) || "";
    return {
      gewollt: Boolean(profil.freunde),
      gast: Boolean(profil.gast),
      verbunden: status.verbunden,
      fehler: status.fehler,
      name: profil.name || "",
      code,
      link: link(code),
      status: (status.ich && status.ich.status) || "",
      teilen: Boolean(profil.teilen),
      vergleichen: Boolean(profil.vergleichen),
      freunde: app.liste().sort((a, b) => rang(a) - rang(b) || Number(b.favorit) - Number(a.favorit) || b.letzte - a.letzte).map((f) => {
        // Wer schon mit in der Runde sitzt, braucht weder Frage noch Einladung.
        const zusammen = Boolean(hier) && (Boolean(f.online && f.spielt && raeume.mit(f.id) === hier) || schautMit(f, laeuft, andere));
        return { ...person(f), echt: f.name, spitz: f.spitz, online: f.online === true, schaut: Boolean(f.online && f.spielt), stoeren: Boolean(f.stoeren),
          favorit: f.favorit, melden: f.melden, sicht: f.sicht !== false, post: f.post, ungelesen: f.ungelesen, karte: f.karte, zusammen,
          gefragt: gefragt.has(f.id), erreichbar: f.erreichbar === true,
          lage: !f.online ? "Offline" : zusammen ? "Ihr schaut zusammen" : f.spielt ? `Schaut ${f.spielt.titel}${folge(f.spielt)}` : f.stoeren ? "Nicht stören" : "Online" };
      }),
      anfragen: status.anfragen.map(person),
      gesendet: status.gesendet.map(person),
      blockiert: status.blockiert.map(person),
      einladungen: [...einladungen.values()].map((e) => ({ ...person(app.freund(e.id) || e.von), titel: e.titel })),
      fragen: [...fragenMit.values()].map((e) => ({ ...person(app.freund(e.id) || e.von), titel: e.titel })),
      termine: app.anstehendes().slice(0, 20).map((t) => ({ ...person(app.freund(t.freundId)), termin: t.id, was: t.was, wannText: t.wannText, stand: t.stand, ich: t.ich })),
      schautGerade: laeuft ? laeuft.titel : ""
    };
  }

  // Viele kleine Meldungen hintereinander werden eine.
  let meldeUhr = 0;
  function melden() {
    if (meldeUhr) return;
    meldeUhr = setTimeout(() => { meldeUhr = 0; ereignis("freunde:stand", stand()); wacheMelden(); }, 60);
  }

  const einmal = (liste, schluessel, hoechstens) => {
    const da = new Set();
    return liste.filter((e) => { const k = schluessel(e); if (!k || da.has(k)) return false; da.add(k); return true; }).slice(0, hoechstens);
  };
  const neuesteZuerst = (liste, wann) => [...liste].sort((a, b) => String(wann(b) || "").localeCompare(String(wann(a) || "")));

  /** Zu Ende geschaute Folgen - auf die kann man reagieren. */
  function letzteFolgen() {
    const fertig = neuesteZuerst(sitzungen.filter((s) => s.abgeschlossen && s.titel), (s) => s.beendetAm || s.begonnenAm);
    return einmal(fertig.map((s) => ({ titel: s.titel, staffel: Number(s.season) || 0, folge: Number(s.episode) || 0 })), (s) => `${s.titel}|${s.staffel}|${s.folge}`, 12);
  }

  /** Was sich empfehlen laesst: das zuletzt Geschaute. */
  function letzteTitel() {
    const da = neuesteZuerst(favoriten.filter((f) => f.lastWatchedAt && /^https?:/.test(String(f.url))), (f) => f.lastWatchedAt);
    return einmal(da.map((f) => ({ titel: titelVon(f), url: f.url, anbieter: f.providerName || "", bild: f.customThumbnail || f.thumbnail || "", typ: f.type || "" })), (f) => taste.titelSchluessel(f.titel), 20);
  }

  /** Alles zu einem Freund: Verlauf und Vergleich. */
  function seite(id) {
    const freund = app && app.freund(String(id));
    if (!freund) return null;
    app.lesen(freund.id);
    const karte = app.karteVon(freund.id);
    let vergleich = null;
    if (karte && datenDa) {
      const ich = eigeneKarte();
      const { gemeinsame, gemeinsamGesamt } = freundeKarte.vergleichen(ich, karte);
      vergleich = { gemeinsame: gemeinsame.slice(0, 12), gemeinsamGesamt,
        ich: { woche: ich.woche, gesamt: ich.gesamt, level: ich.level }, er: { woche: karte.woche, gesamt: karte.gesamt, level: karte.level } };
    }
    return { id: freund.id, verlauf: app.verlauf(freund.id).slice(-60), vergleich, zeichen: ZEICHEN, folgen: letzteFolgen(), titel: letzteTitel() };
  }

  /** Wer diese Woche am meisten geschaut hat. */
  function rangliste() {
    if (!app || !datenDa) return [];
    const leute = app.liste().map((f) => ({ id: f.id, name: f.spitz || f.name, farbe: f.farbe, zeichen: f.zeichen, karte: app.karteVon(f.id) })).filter((f) => f.karte);
    const ich = aktives();
    return leute.length ? freundeKarte.rangliste([{ id: "ich", name: ich.name, farbe: ich.farbe, zeichen: ich.zeichen, ich: true, karte: eigeneKarte() }, ...leute]) : [];
  }

  module.exports = { starten, konfigurieren, wach, sichtbar, wache, daten, spielt, getan, auftrag, stand, seite, rangliste, raumName, istFreundeRaum };
})();
