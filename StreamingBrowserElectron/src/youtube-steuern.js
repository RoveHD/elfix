"use strict";

// YouTube per Sprache: Kanaele, das richtige Video, die Steuerung.
//
// Anlass (22.12.2026, echtes Protokoll): "Nein, er oeffnet Domtendo" war
// richtig gehoert, gesucht wurde "Nintendo" aus dem Satz davor. "Oeffne den
// Kanal" startete die Suche neu, weil es fuer Kanaele kein Werkzeug gab. Und
// "Domtendo" kam als "Don Tendo" und "Tom Tendo" an.
//
// Dieses Modul rechnet nur: Daten aus YouTube-Seiten lesen, Kanal und Video
// waehlen, den Wunsch im Satz erkennen, Skripte fuer die Seite bauen. Netz und
// Fenster bleiben in main.js.

const titelklang = require("../shared/titelklang");
const befehle = require("../shared/sprachbefehle");

const BASIS = "https://www.youtube.com";
const BEREICHE = ["start", "videos", "shorts", "live", "playlists"];
const AKTIONEN = ["naechstes_video", "zurueck", "abos", "verlauf", "spaeter_ansehen", "mag_ich", "playlists", "shorts", "startseite", "runter", "hoch"];
const SEITEN = {
  abos: "/feed/subscriptions", verlauf: "/feed/history", spaeter_ansehen: "/playlist?list=WL", mag_ich: "/playlist?list=LL",
  playlists: "/feed/playlists", shorts: "/shorts", startseite: "/"
};

// --- Daten aus der Seite ----------------------------------------------------

/** ytInitialData aus dem HTML einer YouTube-Seite. */
function datenAus(html) {
  const text = String(html || "");
  const treffer = /(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*/.exec(text);
  if (!treffer) return null;
  const start = treffer.index + treffer[0].length;
  const ende = text.indexOf(";</script>", start);
  if (ende < 0) return null;
  try { return JSON.parse(text.slice(start, ende)); } catch { return null; }
}

function durchlaufen(knoten, besuch) {
  const stapel = [knoten];
  while (stapel.length) {
    const jetzt = stapel.pop();
    if (!jetzt || typeof jetzt !== "object") continue;
    if (besuch(jetzt) === false) continue;
    // Rueckwaerts auf den Stapel: so bleibt die Reihenfolge der Seite.
    const kinder = Object.values(jetzt);
    for (let i = kinder.length - 1; i >= 0; i -= 1) if (kinder[i] && typeof kinder[i] === "object") stapel.push(kinder[i]);
  }
}

const textVon = (x) => (typeof x === "string" ? x : x?.simpleText || x?.content || (x?.runs || []).map((r) => r.text).join("") || "").trim();

/** "1,64 Mio. Abonnenten", "856.000 Abonnenten", "1.2M subscribers" -> Zahl. */
function abonnenten(text) {
  const t = String(text || "").toLowerCase();
  const m = /([\d.,]+)\s*(mio|mrd|tsd|k\b|m\b|b\b)?/.exec(t);
  if (!m || !/abonn|subscri/.test(t)) return 0;
  if (!m[2]) return Number(m[1].replace(/[.,]/g, "")) || 0;
  const faktor = { mio: 1e6, m: 1e6, mrd: 1e9, b: 1e9, tsd: 1e3, k: 1e3 }[m[2]];
  return Math.round((Number(m[1].replace(",", ".")) || 0) * faktor);
}

const KANAL_PFAD = /^\/(?:@[^/?#]+|channel\/UC[\w-]+)$/;
function kanalUrl(pfad, kennung) {
  let p = String(pfad || "");
  try { p = decodeURIComponent(p); } catch { /* dann eben kodiert */ }
  if (KANAL_PFAD.test(p)) return BASIS + encodeURI(p);
  return /^UC[\w-]+$/.test(kennung || "") ? `${BASIS}/channel/${kennung}` : "";
}

/** Kanaele einer Suchseite, in der Reihenfolge von YouTube. */
function kanaeleAus(daten) {
  const liste = [];
  durchlaufen(daten, (k) => {
    const r = k.channelRenderer;
    if (!r) return true;
    const url = kanalUrl(r.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl, r.channelId);
    const name = textVon(r.title);
    // Die Zahl steht je nach Ausspielung in einem der beiden Felder.
    if (url && name) liste.push({ name, url, abos: abonnenten(textVon(r.videoCountText)) || abonnenten(textVon(r.subscriberCountText)) });
    return false;
  });
  return liste;
}

/** Videos einer Such- oder Kanalseite. Angekuendigte Premieren fehlen. */
function videosAus(daten) {
  const je = new Map();
  durchlaufen(daten, (k) => {
    const v = k.videoRenderer || k.gridVideoRenderer;
    if (v?.videoId) {
      if (!v.upcomingEventData && !je.has(v.videoId)) je.set(v.videoId, { id: v.videoId, titel: textVon(v.title), kanal: textVon(v.ownerText || v.longBylineText) });
      return false;
    }
    const l = k.lockupViewModel;
    if (l) {
      const titel = textVon(l.metadata?.lockupMetadataViewModel?.title);
      const premiere = /"(?:UPCOMING|THUMBNAIL_OVERLAY_BADGE_STYLE_UPCOMING)"|upcomingEventData/.test(JSON.stringify(l));
      if (/VIDEO$/.test(l.contentType || "") && l.contentId && titel && !premiere && !je.has(l.contentId)) je.set(l.contentId, { id: l.contentId, titel, kanal: "" });
      return false;
    }
    return true;
  });
  return [...je.values()].filter((v) => /^[\w-]{11}$/.test(v.id) && v.titel);
}

/** Die abonnierten Kanaele aus der Seitenleiste (nur angemeldet vorhanden). */
function abosAus(leiste) {
  const je = new Map();
  durchlaufen(leiste, (k) => {
    if (!k.guideSubscriptionsSectionRenderer) return true;
    durchlaufen(k.guideSubscriptionsSectionRenderer, (e) => {
      const r = e.guideEntryRenderer;
      if (!r) return true;
      const b = r.navigationEndpoint?.browseEndpoint;
      const url = kanalUrl(b?.canonicalBaseUrl, b?.browseId);
      const name = textVon(r.formattedTitle || r.title);
      if (url && name) je.set(url, { name, url });
      return false;
    });
    return false;
  });
  return [...je.values()];
}

// --- Waehlen ----------------------------------------------------------------

/**
 * Welcher Kanal war gemeint? YouTube stellt den bekannten meist selbst nach
 * oben; ein wortgleicher Kanal mit acht Abonnenten ("Tom tendo") soll gegen
 * Domtendo (1,64 Mio.) nicht gewinnen.
 */
function kanalWaehlen(name, kanaele) {
  const bewertet = (kanaele || []).map((k, i) => {
    const klang = titelklang.punkte(name, k.name);
    return { ...k, klang, punkte: klang + 0.06 * Math.log10(1 + (k.abos || 0)) - 0.03 * i };
  }).filter((k) => k.klang >= 0.85 || (k.klang >= 0.65 && k.abos >= 10000))
    .sort((a, b) => b.punkte - a.punkte);
  return bewertet[0] || null;
}

/** Ein bekannter Kanal (abonniert oder schon geoeffnet), der so klingt. */
function bekannterKanal(name, kanaele, schwelle = 0.88) {
  const bewertet = (kanaele || []).map((k) => ({ ...k, klang: titelklang.punkte(name, k.name) })).sort((a, b) => b.klang - a.klang);
  if (!bewertet[0] || bewertet[0].klang < schwelle) return null;
  // Zwei gleich gut klingende: lieber YouTube suchen lassen als raten.
  if (bewertet[1] && bewertet[0].klang - bewertet[1].klang < 0.04 && titelklang.flach(bewertet[0].name) !== titelklang.flach(name)) return null;
  return bewertet[0];
}

/** Der Kanal, von dem die meisten der ersten Videos stammen (mindestens zwei). */
function haeufigsterKanal(videos) {
  const je = new Map();
  for (const v of (videos || []).slice(0, 6)) if (v.kanal) je.set(v.kanal, (je.get(v.kanal) || 0) + 1);
  const [erster] = [...je].sort((a, b) => b[1] - a[1]);
  return erster && erster[1] >= 2 ? erster[0] : "";
}

const FUELL = new Set(("der die das den dem des ein eine einen einem und oder in im auf an am mit von vom zu zum zur ueber uber fuer fur wo es er sie "
  + "ist video videos clip clips youtube bitte mal mir jetzt the a an of with about on in and to").split(" "));
const inhalt = (text) => titelklang.flach(text).split(" ").filter((w) => w && !FUELL.has(w));

/** Wie gut passt ein Videotitel zum Gesagten (0-1)? Anteil der gesagten Woerter. */
function videoPunkte(gesagt, titel) {
  const g = inhalt(gesagt);
  const t = inhalt(titel);
  if (!g.length || !t.length) return 0;
  const klang = new Map(t.map((w) => [w, [titelklang.koelner(w), titelklang.koelner(titelklang.deutschGesprochen(w))]]));
  let summe = 0;
  for (const wort of g) {
    if (t.includes(wort)) { summe += 1; continue; }
    const k = titelklang.koelner(wort);
    let beste = 0;
    for (const w of t) {
      if (/\d/.test(wort) || /\d/.test(w)) continue;
      if (wort.length >= 4 && (w.startsWith(wort) || (w.length >= 4 && wort.startsWith(w)))) beste = Math.max(beste, 0.9);
      if (k.length >= 3 && klang.get(w).includes(k)) beste = Math.max(beste, 0.85);
    }
    summe += beste;
  }
  const anteil = summe / g.length;
  // Zusammen- und getrennt Geschriebenes ("Mine craft"): ganze Titel vergleichen.
  return Math.max(anteil, titelklang.punkte(g.join(" "), t.join(" ")) * 0.95);
}

function videoWaehlen(gesagt, videos, schwelle = 0.6) {
  let beste = null;
  // Bei langen Titeln stecken 60 % der Woerter auch in fremden Videos: "they
  // put iron man into smash ultimate" startete "IRON MAN IS BACK! This time in
  // Smash Ultimate." Wer so viel sagt, meint genau diesen Titel.
  const noetig = inhalt(gesagt).length >= 5 ? Math.max(schwelle, 0.75) : schwelle;
  (videos || []).forEach((v, i) => {
    const punkte = videoPunkte(gesagt, `${v.titel}`) - 0.004 * i;
    if (punkte >= noetig && (!beste || punkte > beste.punkte)) beste = { ...v, punkte };
  });
  return beste;
}

// --- Der Wunsch im Satz -----------------------------------------------------

const VERB = /\b(?:nein|na|naja|jo|ja|also|doch|hey|elfix|bitte|mal|mir|jetzt|kannst|konntest|koenntest|du|ich|will|mochte|moechte|er|eroffne\w*|offne\w*|oeffne\w*|eroeffne\w*|geh\w*|gehe|wechsel\w*|zeig\w*|mach\w*|aufmach\w*|anmach\w*|schnell|endlich|einfach|kurz|dann|start\w*|spiel\w*|abspiel\w*|schau\w*|anschau\w*|such\w*|open|show|go|play|start|watch|to|me|please)\b/g;
const KANAL = /\b(?:kanal\w*|kanale\w*|channel\w*)\b/;
const NEUESTES = /\b(?:neu\w*ste\w*|aktuellste\w*|latest|newest)\b(?: \w+)? \b(?:video|upload|clip)\w*\b|\bletzte\w* (?:video|upload)\w* (?:von|from|by)\b/;
const AKTION_BELEG = {
  naechstes_video: /nachste|naechste|next|weiter|skip|ubersprin|uberspring/, zurueck: /zuruck|zurueck|back|vorige|vorherige/, abos: /abo|subscri/, verlauf: /verlauf|history/,
  spaeter_ansehen: /spater|spaeter|later/, mag_ich: /mag|gefall|gelikt|like/, playlists: /playlist/, shorts: /short/, startseite: /start|home|haupt/,
  runter: /runter|unten|down|weiter/, hoch: /hoch|rauf|oben|\bup\b|top/
};
// Aendert das YouTube-Konto (oeffentlich) - das macht ELFIX nicht per Sprache.
const KONTO = /\b(?:de|des)?abonnier(?:e|en|t)?\b|\bdaumen (?:hoch|runter|rauf)\b|\b(?:like|liken|dislike|gefallt mir|subscribe)\b|\bkommentier\w*\b/;
// Bleibt nur das uebrig, war kein Name gemeint.
const KEIN_NAME = new Set("weiter es das dieses video clip los ab wieder nochmal ton laut lauter leiser leise vollbild pause start startseite home hauptseite stopp stop nicht hier da dort bitte".split(" "));

/** Der Name, der nach Abzug von Verben und Fuellwoertern uebrig bleibt. */
function nameImSatz(satz) {
  const rest = befehle.flach(satz)
    .replace(/\b(?:auf |bei |in )?(?:you ?tube|jutjub|jutube)\b/g, " ")
    .replace(NEUESTES, " ").replace(KANAL, " ")
    .replace(/\b(?:shorts?|videos?|livestreams?|streams?|playlists?|clips?|startseite|homepage)\b/g, " ")
    .replace(VERB, " ")
    .replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:auf|zu|zum|zur|den|der|die|das|dem|des|nur|vom|von|nach|namens|the|of|from|for|an|ab|seite|seinen|seine|diesen|diese|dieses)\b\s*)+/, "")
    .replace(/(?:\s*\b(?:auf|an|ab|zu|her|von|seite|den|der|die|das))+$/, "").trim();
  if (!rest || rest.split(" ").every((w) => KEIN_NAME.has(w))) return "";
  // Wieder in der Schreibweise des Satzes: "Broki" sucht schlechter als "Bröki".
  const worte = String(satz).split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
  for (let von = 0; von < worte.length; von += 1) {
    for (let bis = von + 1; bis <= worte.length; bis += 1) if (befehle.flach(worte.slice(von, bis).join(" ")) === rest) return worte.slice(von, bis).join(" ");
  }
  return rest;
}

const OEFFNEN = /\b(?:offne\w*|oeffne\w*|eroffne\w*|eroeffne\w*|open|play|start\w*|spiel\w*|abspiel\w*|zeig\w*|schau\w*)\b|\bmach\w*\b.*\b(?:an|auf)\b/;

const imSatz = (text, flachSatz) => {
  const worte = befehle.flach(text).split(" ").filter((w) => w.length > 2);
  return worte.length > 0 && worte.filter((w) => flachSatz.includes(w)).length / worte.length >= 0.6;
};

/**
 * Den Plan der KI fuer YouTube geraderuecken.
 *   lage = { offen, video, genannt, titel, kanaele }
 *     offen - YouTube ist zu sehen, video - ein Video laeuft dort,
 *     genannt - YouTube steht im Satz, titel - Titel der Mediathek im Satz
 * Ohne YouTube-Bezug bleibt der Plan, wie er ist.
 */
function wunsch(schritte, satz, lage = {}) {
  const f = befehle.flach(satz);
  const yt = lage.offen || lage.genannt;
  const youtubeSchritt = (x) => x.tool === "youtube_kanal" || x.tool === "youtube" || x.tool === "youtube_video" || (x.tool === "anbieter" && /tube/i.test(x.name || ""));
  const ersetzbar = (x) => youtubeSchritt(x) || ["oeffnen", "suchen", "weiterschauen", "auswahl"].includes(x.tool) || (x.tool === "folge") || (x.tool === "navigieren");
  const statt = (neu, weg = ersetzbar) => {
    const stelle = schritte.findIndex(weg);
    const rest = schritte.filter((x) => !weg(x));
    rest.splice(stelle < 0 ? 0 : Math.min(stelle, rest.length), 0, neu);
    return rest;
  };
  // Mehrere Wuensche in einem Satz: den Namen nur aus dem ersten Teil nehmen.
  const teile = String(satz).split(/\s+und\s+(?=(?:mach|stell|spul|spring|dann|schalt|setz)\w*\b)/i);
  const teil = teile.find((t) => KANAL.test(befehle.flach(t)) || NEUESTES.test(befehle.flach(t))) || teile[0];
  const name = nameImSatz(teil);
  const bereich = /\bshorts?\b/.test(f) ? "shorts" : /\b(?:live|livestream\w*|streams)\b/.test(f) ? "live" : /\bplaylists?\b/.test(f) ? "playlists"
    : /\b(?:alle|die) videos\b/.test(f) ? "videos" : "";

  // Eine Frage oeffnet nichts - "Kannst du ... oeffnen?" ist keine.
  const oeffnen = OEFFNEN.test(f);
  if (/^(?:was|wer|wie|welche\w*|warum|wieso|wann|what|who|which|why|how)\b/.test(f) || (/\?/.test(satz) && !oeffnen && !KANAL.test(f))) {
    // "Welcher Kanal ist das" oeffnete den YouTube-Verlauf (E2E, 22.12.2026).
    if (lage.video && /\b(?:kanal|channel|video|clip)\b/.test(f)) return [{ tool: "was_laeuft" }];
    return schritte.filter((x) => x.tool !== "youtube" && x.tool !== "youtube_kanal");
  }
  if (KONTO.test(f) && (lage.offen || lage.genannt)) return [{ tool: "youtube", aktion: "konto" }];

  if (NEUESTES.test(f) && (yt || (name && !lage.titel && /\b(?:von|vom|from|by)\b/.test(f)))) {
    return statt({ tool: "youtube_kanal", ...(name ? { name } : {}), neuestes: true });
  }
  if (KANAL.test(f) || (yt && name && bereich && /\b(?:von|vom|from|by)\b/.test(f))) {
    if (name || lage.offen) return statt({ tool: "youtube_kanal", ...(name ? { name } : {}), ...(bereich ? { bereich } : {}) });
    return schritte;
  }
  if (!yt) {
    // Ohne YouTube-Bezug hat die KI hier nichts zu suchen - ausser sie nennt
    // einen Kanal, der im Satz steht ("oeffne Domtendo" von der Startseite).
    return schritte.filter((x) => (x.tool !== "youtube" && x.tool !== "youtube_kanal") || (x.name && !lage.titel && imSatz(x.name, f)));
  }

  const nurBefehl = (aktion) => statt({ tool: "youtube", aktion });
  if (/\b(?:abos?|abonnements?|abonnierte\w*|subscriptions?)\b/.test(f)) return nurBefehl("abos");
  if (/\b(?:spater (?:an)?(?:sehen|schauen|gucken)|spaeter (?:an)?(?:sehen|schauen|gucken)|watch later)\b/.test(f)) return nurBefehl("spaeter_ansehen");
  if (lage.genannt && /\bverlauf|history\b/.test(f)) return nurBefehl("verlauf");
  if (/\b(?:gelikte\w*|liked) \w*videos?\b|\bvideos die ich mag\b/.test(f)) return nurBefehl("mag_ich");
  if (/\bplaylists?\b/.test(f) && !name) return nurBefehl("playlists");
  if (/\bshorts?\b/.test(f) && !name) return nurBefehl("shorts");
  if (lage.offen) {
    if (/\b(?:scroll\w*|geh\w*|weiter|mach\w*)\b.*\b(?:runter|unten|down)\b|^(?:weiter )?(?:nach unten|runter)$/.test(f) && !/laut|ton|leis/.test(f)) return nurBefehl("runter");
    if (/\b(?:scroll\w*|geh\w*)\b.*\b(?:hoch|rauf|oben|up)\b|^(?:ganz )?nach oben$/.test(f)) return nurBefehl("hoch");
    if (/\b(?:nachste\w*|naechste\w*|next)\b/.test(f) && !/\b(?:staffel|season|\d+)\b/.test(f) && (lage.video || !/\b(?:folge|episode)\b/.test(f)) && !lage.titel) return nurBefehl("naechstes_video");
    if (/\b(?:zuruck|zurueck|back|vorige\w*|vorherige\w*)\b/.test(f) && !/spul|sekunde|minute|second|\d|start|home|elfix|bisschen|stuck|stueck|etwas/.test(f)) return nurBefehl("zurueck");
  }

  // Die KI-Aktion braucht ihr Wort im Satz - sonst raet sie.
  schritte = schritte.filter((x) => x.tool !== "youtube" || (AKTION_BELEG[x.aktion] || /$^/).test(f));

  // Suche: nur mit Woertern, die auch gesagt wurden ("Nintendo" stammte aus
  // dem Satz davor), und bekannte Kanaele richtig geschrieben.
  let liste = schritte.map((x) => {
    if (x.tool !== "anbieter" || !/tube/i.test(x.name || "") || !x.suche) return x;
    const suche = imSatz(x.suche, f) ? x.suche : name;
    if (!suche) { const { suche: _weg, ...ohne } = x; return ohne; }
    return { ...x, suche: bekannterKanal(suche, lage.kanaele, 0.9)?.name || suche };
  });
  const youtubeOhne = liste.find((x) => x.tool === "anbieter" && /tube/i.test(x.name || "") && !x.suche && !x.startseite);
  // "Mach YouTube an, Nintendo": das Suchwort steht hinter dem Anbieter.
  if (youtubeOhne && lage.genannt && name && !lage.titel && /tube?\b.*\S/.test(f) && f.indexOf(befehle.flach(name)) > f.search(/tube|tjub/)) {
    liste = liste.map((x) => (x === youtubeOhne ? { ...x, suche: bekannterKanal(name, lage.kanaele, 0.9)?.name || name } : x));
  }
  // YouTube oeffnen ist nicht zugleich die ELFIX-Startseite.
  if (liste.some((x) => x.tool === "anbieter" && /tube/i.test(x.name || "")) && !/elfix/.test(f)) liste = liste.filter((x) => x.tool !== "navigieren" || x.ziel !== "start");
  // Gesucht heisst gesucht, auch wenn die KI gleich den Kanal nennt.
  if (lage.offen && name && !lage.titel && /\b(?:such\w*|search)\b/.test(f) && !liste.some((x) => x.tool === "anbieter") && (!liste.length || liste.some((x) => youtubeSchritt(x) || ["oeffnen", "suchen"].includes(x.tool)))) {
    return [{ tool: "anbieter", name: "YouTube", suche: bekannterKanal(name, lage.kanaele, 0.9)?.name || name }, ...liste.filter((x) => !youtubeSchritt(x) && !["oeffnen", "suchen"].includes(x.tool))];
  }
  liste = liste.flatMap((x) => (x.tool !== "youtube_kanal" || !x.name || imSatz(x.name, f) ? [x] : name ? [{ ...x, name }] : []));
  liste = liste.map((x) => (x.tool === "youtube_video" && x.titel && !imSatz(x.titel, f) && name ? { ...x, titel: name } : x));

  // "Oeffne Domtendo", "mach das Mario-Odyssey-Video an": oeffnen, nicht nur
  // suchen. Main entscheidet: Video der Seite, Kanal, sonst Suche.
  const suchen = /\b(?:such\w*|find\w*|search)\b/.test(f);
  const zahl = liste.some((x) => x.tool === "youtube_video" && x.nummer);
  // Zaehlen soll, was am Satz haengt: nur Schritte, die ein Ziel meinen.
  const ziel = liste.filter((x) => youtubeSchritt(x) || ["oeffnen", "suchen"].includes(x.tool));
  const video = /\b(?:video|clip)\w*\b/.test(f);
  const bekannt = video ? null : bekannterKanal(name, lage.kanaele);
  if ((lage.offen || (lage.genannt && (video || bekannt))) && oeffnen && !suchen && name && !lage.titel && !zahl && (ziel.length || !liste.length)) {
    const weg = (x) => youtubeSchritt(x) || ["oeffnen", "suchen"].includes(x.tool);
    const neu = bekannt ? { tool: "youtube_kanal", name: bekannt.name } : { tool: "youtube_video", titel: name };
    const stelle = Math.max(0, liste.findIndex(weg));
    const rest = liste.filter((x) => !weg(x));
    rest.splice(Math.min(stelle, rest.length), 0, neu);
    return rest;
  }
  return liste;
}

// --- Skripte fuer die Seite -------------------------------------------------

/** Lage des YouTube-Players: laeuft, Zeit, Lautstaerke, Kanal. */
const LAGE_SCRIPT = `(() => {
  const m = document.getElementById("movie_player") || document.getElementById("shorts-player");
  const v = m && m.querySelector("video");
  if (!v || !/^\\/(?:watch|shorts\\/|live\\/)/.test(location.pathname)) return null;
  const d = (m.getPlayerResponse && m.getPlayerResponse() || {}).videoDetails || {};
  return { dauer: Number(v.duration) || 0, zeit: v.currentTime, laeuft: !v.paused, stumm: v.muted, tempo: v.playbackRate,
    titel: String(d.title || ""), lautstaerke: Math.round((window.__elfixDuck ? window.__elfixDuck.vorher : v.volume) * 100),
    kanal: String(d.author || ""), kanalId: String(d.channelId || ""), video: String(d.videoId || "") };
})()`;

/** Ein Auftrag an den YouTube-Player; liest danach zurueck, was gilt. */
function playerScript(auftrag) {
  return `(async () => {
    const a = ${JSON.stringify(auftrag || {})};
    const m = document.getElementById("movie_player") || document.getElementById("shorts-player");
    const v = m && m.querySelector("video");
    if (!v) return { ok: false, grund: "kein-video" };
    const warten = (ms) => new Promise((r) => setTimeout(r, ms));
    if (a.tun === "lautstaerke" || a.tun === "lauter" || a.tun === "leiser") {
      const duck = window.__elfixDuck;
      const jetzt = duck ? duck.vorher : v.volume;
      const ziel = Math.max(0, Math.min(1, a.tun === "lautstaerke" ? a.wert / 100 : jetzt + (a.tun === "lauter" ? 0.1 : -0.1)));
      delete window.__elfixDuck;
      if (m.setVolume) m.setVolume(Math.round(ziel * 100)); else v.volume = ziel;
      if (ziel > 0 && a.tun !== "leiser") { if (m.unMute) m.unMute(); v.muted = false; }
      await warten(80);
      return { ok: Math.abs(v.volume - ziel) < 0.03, wert: Math.round(v.volume * 100) };
    }
    if (a.tun === "stelle") {
      const ziel = Math.max(0, Math.min((v.duration || Infinity) - 2, a.sekunden));
      if (m.seekTo) m.seekTo(ziel, true); else v.currentTime = ziel;
      await warten(200);
      return { ok: Math.abs(v.currentTime - ziel) < 4 };
    }
    if (a.tun === "tempo") {
      if (m.setPlaybackRate) m.setPlaybackRate(a.faktor); else v.playbackRate = a.faktor;
      await warten(80);
      return { ok: Math.abs(v.playbackRate - a.faktor) < 0.01 };
    }
    if (a.tun === "untertitel") {
      const spuren = (((m.getPlayerResponse && m.getPlayerResponse() || {}).captions || {}).playerCaptionsTracklistRenderer || {}).captionTracks || [];
      if (!spuren.length) return { ok: false, grund: "keine-spuren" };
      const knopf = m.querySelector(".ytp-subtitles-button");
      const an = () => knopf && knopf.getAttribute("aria-pressed") === "true";
      if (knopf && an() !== a.an) { knopf.click(); await warten(300); }
      const kurz = { deutsch: "de", englisch: "en", japanisch: "ja" }[a.sprache];
      const spur = kurz && spuren.find((s) => String(s.languageCode).startsWith(kurz));
      if (a.an && spur && m.setOption) m.setOption("captions", "track", { languageCode: spur.languageCode });
      const name = (s) => s && s.name && (s.name.simpleText || (s.name.runs || []).map((r) => r.text).join("")) || "";
      return { ok: an() === a.an, name: name(spur || spuren[0]) };
    }
    if (a.tun === "qualitaet") {
      const namen = { hd2880: 2880, hd2160: 2160, hd1440: 1440, hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
      const stufen = (m.getAvailableQualityLevels && m.getAvailableQualityLevels() || []).filter((q) => namen[q]);
      if (!stufen.length || !m.setPlaybackQualityRange) return { ok: false, stufen: [] };
      const wunsch = String(a.stufe).toLowerCase();
      if (/auto/.test(wunsch)) { m.setPlaybackQualityRange("auto", "auto"); return { ok: true, name: "Automatisch" }; }
      const zahl = /4k/.test(wunsch) ? 2160 : Number((wunsch.match(/\\d{3,4}/) || [])[0]);
      const ziel = /best|hoch|max/.test(wunsch) ? stufen[0] : /niedrig|schlecht|min/.test(wunsch) ? stufen[stufen.length - 1] : stufen.find((q) => namen[q] === zahl);
      if (!ziel) return { ok: false, stufen: stufen.map((q) => namen[q] + "p") };
      m.setPlaybackQualityRange(ziel, ziel);
      for (let i = 0; i < 25 && m.getPlaybackQuality() !== ziel; i += 1) await warten(200);
      return { ok: m.getPlaybackQuality() === ziel, name: namen[ziel] + "p", stufen: stufen.map((q) => namen[q] + "p") };
    }
    if (a.tun === "ton") { if (a.an) { if (m.unMute) m.unMute(); v.muted = false; } return { ok: true }; }
    if (a.tun === "naechstes") {
      if (/^\\/shorts/.test(location.pathname)) {
        const k = document.querySelector("#navigation-button-down button");
        if (!k) return { ok: false }; k.click(); return { ok: true };
      }
      if (!m.nextVideo) return { ok: false };
      m.nextVideo(); return { ok: true };
    }
    return { ok: false, grund: "unbekannt" };
  })()`;
}

/** Das Video leiser, solange gesprochen wird - und danach wie zuvor. */
function duckScript(an) {
  return `(() => {
    const m = document.getElementById("movie_player") || document.getElementById("shorts-player");
    const v = m && m.querySelector("video");
    if (!v) return false;
    if (${an ? "true" : "false"}) {
      if (!window.__elfixDuck && !v.muted) { window.__elfixDuck = { vorher: v.volume }; v.volume = v.volume * 0.2; }
    } else if (window.__elfixDuck) { v.volume = window.__elfixDuck.vorher; delete window.__elfixDuck; }
    return true;
  })()`;
}

/**
 * Die Videos der offenen Liste, in der Reihenfolge, in der man sie sieht. Wer
 * gescrollt hat, meint mit "das erste" das erste im Bild.
 */
const LISTE_SCRIPT = `(() => {
  const links = [...document.querySelectorAll("ytd-video-renderer a#video-title, ytd-rich-item-renderer a#video-title-link, ytd-rich-grid-media a#video-title-link, ytd-compact-video-renderer a#video-title, ytd-grid-video-renderer a#video-title, ytd-playlist-video-renderer a#video-title, yt-lockup-view-model a[href*='watch?v=']")]
    .filter((a) => a.href && a.offsetParent !== null && !a.closest("ytd-ad-slot-renderer"));
  // Vorschaubild und Titel verweisen auf dasselbe Video: es zaehlt einmal, mit
  // dem laengeren Text (am Bild steht nur die Dauer). Endlos-Mixe sind keine Videos.
  const je = new Map();
  for (const a of links) {
    const p = new URL(a.href).searchParams;
    const id = p.get("v");
    if (!id) continue;
    if ((p.has("start_radio") || /^RD/.test(p.get("list") || "")) && a.closest("yt-lockup-view-model")) continue;
    const titel = (a.getAttribute("title") || a.textContent || "").trim().replace(/\\s+/g, " ").replace(/ · [\\d:]+$/, "");
    const unten = a.getBoundingClientRect().bottom;
    const alt = je.get(id);
    if (!alt) je.set(id, { id, titel, unten });
    else { if (titel.length > alt.titel.length) alt.titel = titel; alt.unten = Math.max(alt.unten, unten); }
  }
  const alle = [...je.values()].filter((v) => v.titel);
  const ab = window.scrollY > 300 ? alle.filter((v) => v.unten > 90) : alle;
  return { alle: alle.slice(0, 80).map(({ id, titel }) => ({ id, titel })), sichtbar: (ab.length ? ab : alle).slice(0, 30).map(({ id, titel }) => ({ id, titel })) };
})()`;

/** Kanal der offenen Seite: das laufende Video, die Kanalseite, der Suchtreffer. */
const KANAL_SCRIPT = `(() => {
  const pfad = decodeURIComponent(location.pathname);
  const seite = /^\\/(@[^/]+|channel\\/UC[\\w-]+)/.exec(pfad);
  // /@Name steht nach dem Laden oft als /Name in der Adresse.
  const kanalseite = document.querySelector('ytd-browse[page-subtype="channels"]:not([hidden])');
  const kurz = !seite && kanalseite && /^\\/([^/]+)/.exec(pfad);
  if (kurz && !/^(?:results|watch|shorts|live|feed|playlist|c|user)$/.test(kurz[1])) {
    return { art: "kanal", pfad: "/@" + kurz[1], name: (document.title || "").replace(/ - YouTube$/, "").replace(/^\\(\\d+\\) /, "") };
  }
  if (seite) return { art: "kanal", pfad: "/" + seite[1], name: (document.title || "").replace(/ - YouTube$/, "").replace(/^\\(\\d+\\) /, "") };
  const m = document.getElementById("movie_player") || document.getElementById("shorts-player");
  const d = /^\\/(?:watch|shorts\\/|live\\/)/.test(pfad) && m && m.getPlayerResponse ? (m.getPlayerResponse() || {}).videoDetails : null;
  if (d && d.channelId) return { art: "video", id: d.channelId, name: d.author || "" };
  const treffer = document.querySelector("ytd-channel-renderer");
  if (treffer) {
    const a = treffer.querySelector("a[href^='/@'], a[href^='/channel/']");
    const n = treffer.querySelector("ytd-channel-name #text, #channel-title #text");
    if (a) return { art: "suche", pfad: decodeURIComponent(a.getAttribute("href")), name: n ? n.textContent.trim() : "" };
  }
  return null;
})()`;

/** Namen fuer die Spracherkennung: Abos aus der Leiste, Kanaele auf der Seite. */
const NAMEN_SCRIPT = `(() => {
  const leiste = document.querySelector("ytd-guide-renderer");
  let daten = null;
  try { daten = leiste && leiste.data ? JSON.parse(JSON.stringify(leiste.data)) : null; } catch (_) { daten = null; }
  const namen = [...document.querySelectorAll("ytd-channel-name #text, ytd-channel-renderer #text.ytd-channel-name, yt-lockup-metadata-view-model a[href^='/@']")]
    .map((e) => e.textContent.trim()).filter(Boolean);
  return { leiste: daten, namen: [...new Set(namen)].slice(0, 40) };
})()`;

function sucheUrl(text, nurKanaele = false) {
  return `${BASIS}/results?search_query=${encodeURIComponent(text)}${nurKanaele ? "&sp=EgIQAg%253D%253D" : ""}`;
}

module.exports = {
  BASIS, BEREICHE, AKTIONEN, SEITEN, datenAus, kanaeleAus, videosAus, abosAus, abonnenten, kanalUrl, kanalWaehlen, bekannterKanal, haeufigsterKanal,
  videoPunkte, videoWaehlen, nameImSatz, wunsch, LAGE_SCRIPT, LISTE_SCRIPT, KANAL_SCRIPT, NAMEN_SCRIPT, playerScript, duckScript, sucheUrl
};
