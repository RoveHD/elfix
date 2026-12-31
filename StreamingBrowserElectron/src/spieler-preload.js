"use strict";

/*
 * Die Bruecke des eigenen Players.
 *
 * Eine eigene und nicht die der Oberflaeche (preload.js): der Player laeuft in
 * einer eigenen Ansicht und braucht seinen Auftrag, das
 * Melden des Stands, das Nachfragen von Folgen und Hostern und das Zumachen. Alles andere,
 * was die Oberflaeche darf, hat hier nichts zu suchen; die Seite dahinter
 * zeigt eine fremde Videoadresse an, und je kleiner ihre Reichweite ist, desto
 * weniger kann eine kaputte Playlist anrichten.
 */

const { contextBridge, ipcRenderer, sharedTexture } = require("electron");

// VideoFrame is transferable across isolated worlds; native texture handles
// never enter the page. Chromium retains the GPU resource until frame.close().
sharedTexture?.setSharedTextureReceiver(async ({ importedSharedTexture }, metadata) => {
  let frame;
  try {
    frame = importedSharedTexture.getVideoFrame();
    window.postMessage({ type: "elfix-rtx-frame", metadata, frame }, "*", [frame]);
  } finally {
    frame?.close();
    importedSharedTexture.release();
  }
});

contextBridge.exposeInMainWorld("elfixSpieler", {
  /** Der Auftrag: Quelle, Titel, Startzeit. Kommt einmal, kurz nach dem Laden. */
  aufAuftrag: (rueckruf) => ipcRenderer.on("spieler:auftrag", (_ereignis, auftrag) => rueckruf(auftrag)),
  /** Jemand moechte mitschauen: { id, text } - oder { id, weg }. */
  aufAnfrage: (rueckruf) => ipcRenderer.on("spieler:anfrage", (_ereignis, anfrage) => rueckruf(anfrage)),
  anfrageAntwort: (id, ja) => ipcRenderer.send("spieler:anfrage-antwort", String(id || ""), ja === true),
  /** Frisch freigeschaltet - die Einblendung liegt hier, ueber dem Film. */
  aufErfolge: (rueckruf) => ipcRenderer.on("spieler:erfolge", (_ereignis, meldungen) => rueckruf(meldungen)),
  /** Bereit - der Hauptprozess darf den Auftrag schicken. */
  bereit: () => ipcRenderer.send("spieler:bereit"),
  /** Wo der Film steht. Geht im Takt hinaus, nicht bei jedem Bild. */
  stand: (stand) => ipcRenderer.send("spieler:stand", stand),
  /** Etwas ist schiefgegangen - mit Text, den ein Mensch lesen kann. */
  fehler: (text, auftragId) => ipcRenderer.send("spieler:fehler", String(text || ""), auftragId),
  /** Zu. `grund` steht danach im Protokoll. */
  schliessen: (grund) => ipcRenderer.send("spieler:schliessen", String(grund || "")),
  /** Vollbild an oder aus - das Fenster gehoert dem Hauptprozess. */
  vollbild: (an) => ipcRenderer.send("spieler:vollbild", Boolean(an)),
  // `vorbereiten` sperrt nur eine eventuelle Hintergrundpause. Sichtbar
  // minimiert wird erst nach dem nativen enterpictureinpicture-Ereignis.
  miniStatus: (an, vorbereiten = false) =>
    ipcRenderer.send("spieler:mini-status", Boolean(an), Boolean(vorbereiten)),
  /**
   * Die Staffel- und Folgenliste. Sie kostet einen Seitenaufruf, deshalb wird
   * sie erst geholt, wenn jemand sie aufklappt - und danach gemerkt.
   */
  /*
   * Der Autoplay-Schalter und das einmalige "Danach aufhören".
   *
   * Beide gehen an dieselbe Stelle, die es schon fuer die Anbieterseite gab:
   * die Einstellung gilt dauerhaft, das Aufhoeren nur fuer diese Folge.
   * Zurueck kommt der neue Zaehler, damit der Player nicht raten muss.
   */
  autoplay: (an) => ipcRenderer.invoke("spieler:autoplay", Boolean(an)),
  schlussNachFolge: (an) => ipcRenderer.invoke("spieler:schluss", Boolean(an)),
  // `staffelUrl` waehlt eine andere Staffel; ohne sie gilt die laufende.
  folgen: (frisch = false, staffelUrl = "") =>
    ipcRenderer.invoke("spieler:folgen", Boolean(frisch), String(staffelUrl || "")),
  /** Die Einordnung wird erst nach dem ersten Zeichnen der Liste angefragt. */
  filler: (staffelUrl = "") => ipcRenderer.invoke("spieler:folgen-filler", String(staffelUrl || "")),
  fillerUeberspringenSetzen: (id, an) => ipcRenderer.invoke("spieler:filler-ueberspringen", id, Boolean(an)),
  aufFillerEinstellung: (callback) => ipcRenderer.on("spieler:filler-einstellung", (_event, wert) => callback(wert)),
  naechste: (id) => ipcRenderer.invoke("spieler:naechste", id),
  /**
   * Den Haken "Gesehen" setzen oder zuruecknehmen - fuer eine Folge oder
   * gleich fuer alle, die die Liste gerade zeigt.
   */
  gesehen: (folgen, an) => ipcRenderer.invoke("spieler:gesehen",
    (Array.isArray(folgen) ? folgen : []).map((wert) => ({
      season: Number(wert?.season ?? wert?.staffel) || 0,
      episode: Number(wert?.episode ?? wert?.folge) || 0
    })), Boolean(an)),
  /** Einer der drei Schalter des Spoiler-Schutzes, aus der Folgenliste heraus. */
  spoilerSchalter: (feld, an) =>
    ipcRenderer.invoke("spieler:spoiler-einstellung", String(feld || ""), Boolean(an)),
  /** Zu einer anderen Folge. Die Kette dahinter ist dieselbe wie beim Start. */
  wechseln: (url) => ipcRenderer.invoke("spieler:wechseln", String(url || "")),
  /** Ein anderer Hoster fuer dieselbe Folge - an derselben Stelle weiter. */
  hoster: (link, stelle) => ipcRenderer.invoke("spieler:hoster", String(link || ""), Number(stelle) || 0),
  // Fassung per Tonspur gewechselt (gleiche Datei, andere Sprache): nur merken.
  fassungGemerkt: (link) => ipcRenderer.invoke("spieler:fassung-gemerkt", String(link || "")),
  /** Die Anbieterseite ueber dem bestehenden Player oeffnen. Main waehlt die URL. */
  anbieterSeite: (id) => ipcRenderer.invoke("spieler:anbieter-seite", id),
  /** Die naechste Folge wird nachgereicht: sie steht erst nach einem Abruf fest. */
  // Der Folgentitel reist mit: er kommt aus derselben Liste wie die naechste
  // Folge, und beides trifft zusammen ein.
  queueWeiter: (id) => ipcRenderer.invoke("spieler:queue-weiter", id),
  aufQueue: (callback) => ipcRenderer.on("spieler:queue", (_event, an) => callback(an)),
  aufSpoiler: (rueckruf) => ipcRenderer.on("spieler:spoiler", (_event, wert) => rueckruf(wert)),
  aufNaechste: (rueckruf) =>
    ipcRenderer.on("spieler:naechste", (_ereignis, naechste, folgentitel) => rueckruf(naechste, folgentitel)),
  skipSegmente: (id, dauer) => ipcRenderer.invoke("spieler:skip-segmente", id, dauer),
  untertitelMerken: (id, vorgabe) => ipcRenderer.send("spieler:untertitel", id, vorgabe),
  aufSkipEinstellung: (rueckruf) => ipcRenderer.on("spieler:skip-einstellung", (_ereignis, an) => rueckruf(an)),
  aufTon: (rueckruf) => ipcRenderer.on("spieler:ton", (_ereignis, ton) => rueckruf(ton)),
  aufUpscaling: (rueckruf) => ipcRenderer.on("spieler:upscaling", (_ereignis, an, methode, aufloesung, methodeWahl) =>
    rueckruf(an, methode, aufloesung, methodeWahl)),
  upscalingStatus: (id, status) => ipcRenderer.send("spieler:upscaling-status", id, status),
  upscalingSetzen: (id, an, aufloesung, methode) => ipcRenderer.invoke("spieler:upscaling-setzen", id, an, aufloesung,
    ...(methode === undefined ? [] : [methode])),
  hochrechnerQuelle: (id, bild) => ipcRenderer.invoke("spieler:hochrechner-quelle", id, bild),
  hochrechnerVorrechnen: (id, bild) => ipcRenderer.invoke("spieler:hochrechner-vorrechnen", id, bild),
  hochrechnerVorrat: (id) => ipcRenderer.invoke("spieler:hochrechner-vorrat", id),
  hochrechnerFortschritt: (id) => ipcRenderer.invoke("spieler:hochrechner-fortschritt", id),
  hinweis: (text) => ipcRenderer.send("spieler:hinweis", String(text || "")),
  /** Das ELFIX-Intro dauerhaft abschalten (Knopf oben rechts im Intro). */
  introAus: () => ipcRenderer.invoke("spieler:intro-aus"),
  /** hls.js hat einen lokalen Abruf abgebrochen - Electron meldet das nicht selbst (spieler-netz.js). */
  abrufAbbrechen: (marke) => ipcRenderer.send("spieler:abruf-abbrechen", String(marke || "")),
  /** Gezeigte und verworfene Bilder, Vorrat - nur fuers Protokoll. */
  messung: (text) => ipcRenderer.send("spieler:messung", String(text || "")),
  rtxBild: (id, bild) => ipcRenderer.invoke("spieler:rtx-bild", id, bild),
  rtxStop: id => ipcRenderer.send("spieler:rtx-stop", id),
  /**
   * Die Watchparty. Drei Dinge, mehr braucht sie nicht:
   * der Takt (wo stehe ich), die eigene Tat (was habe ich getan) und der
   * Befehl der Runde (wohin soll ich).
   */
  takt: (takt) => ipcRenderer.send("spieler:takt", takt),
  aktion: (aktion, stelle) => ipcRenderer.send("spieler:aktion", String(aktion || ""), Number(stelle) || 0),
  syncBereit: (id) => ipcRenderer.send("spieler:sync-bereit", String(id || "")),
  /** Das Tempo, das der Host fuer die ganze Runde stellt. */
  tempo: (wert) => ipcRenderer.send("spieler:tempo", Number(wert) || 1),
  /** Das Tempo der Runde, hereingereicht - der Player setzt es und zeigt es an. */
  aufTempo: (rueckruf) => ipcRenderer.on("spieler:rundentempo", (_ereignis, wert, binHost) => rueckruf(wert, binHost)),
  aufSteuern: (rueckruf) => ipcRenderer.on("spieler:steuern", (_ereignis, befehl) => rueckruf(befehl)),
  /** Quelle suchen / Wiederverbindung je Teilnehmer. */
  aufVorbereitung: (rueckruf) => ipcRenderer.on("spieler:vorbereitung", (_ereignis, wert) => rueckruf(wert)),
  VorbereitungAbbrechen: (syncId) => ipcRenderer.send("spieler:vorbereitung-abbrechen", String(syncId || "")),
  neustartBereit: (syncId) => ipcRenderer.send("spieler:neustart-bereit", String(syncId || "")),
  /** Wer sonst noch bei dieser Folge sitzt - Name, Zeichen, Uhr. */
  aufLeiste: (rueckruf) => ipcRenderer.on("spieler:leiste", (_ereignis, leute) => rueckruf(leute)),
  /** Der Chat bleibt im Hauptprozess; die Playerseite bekommt nur Textzeilen. */
  chatStatus: () => ipcRenderer.invoke("spieler:chat-status"),
  sprachchat: () => ipcRenderer.invoke("spieler:voice-open"),
  aufSprachchatDucking: (callback) => ipcRenderer.on("spieler:voice-duck", (_event, active) => callback(active === true)),
  chatSenden: (text) => ipcRenderer.invoke("spieler:chat-senden", String(text || "")),
  aufChat: (rueckruf) => ipcRenderer.on("spieler:chat", (_ereignis, nachricht) => rueckruf(nachricht)),
  /** Das Freunde-Menue am rechten Rand: Stand, Auftrag (welche erlaubt sind, prueft der Hauptprozess), Neuigkeit. */
  freundeStand: () => ipcRenderer.invoke("spieler:freunde"),
  freundeRuf: (kanal, ...werte) => ipcRenderer.invoke("spieler:freunde-tun", String(kanal || ""), ...werte),
  kopieren: (text) => ipcRenderer.invoke("ablage:kopieren", String(text || "")),
  aufFreunde: (rueckruf) => ipcRenderer.on("spieler:freunde", (_ereignis, stand) => rueckruf(stand))
});
