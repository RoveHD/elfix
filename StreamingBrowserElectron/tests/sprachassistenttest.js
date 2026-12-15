"use strict";
// Der Ablauf von "Hey Elfix" (src/sprachassistent.js) mit nachgebauten
// Wegen: Watchlist, Suche, Player. Geprueft wird, was am Ende passiert -
// welcher Befehl an den Player geht, was geoeffnet wird, was gefragt wird.
const assistent = require("../src/sprachassistent");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined ? "   -> " + d : ""}`); };

const ANIWORLD = "https://aniworld.to/anime/stream";
function buehne({ laeuft = null, watchlist = [], treffer = {}, upscaling = null, sprache = "de" } = {}) {
  const log = { gesteuert: [], geoeffnet: [], gesucht: [], gezeigt: [], auswahl: [], antworten: [], nachfragen: 0, upscaling: [] };
  let uhr = 1000;
  const a = assistent.erstellen({
    sprache: () => sprache,
    watchlist: () => watchlist,
    suchen: async (titel) => { log.gesucht.push(titel); return treffer[titel] || []; },
    wiedergabe: () => laeuft || { art: "" },
    steuern: async (befehl, optionen) => { log.gesteuert.push({ befehl, ...optionen }); return { ok: true }; },
    upscaling: async (an) => { log.upscaling.push(an); return upscaling || { ok: true, an: an === null ? true : an }; },
    oeffnen: async (ziel) => { log.geoeffnet.push(ziel); },
    suchenZeigen: (text) => log.gezeigt.push(text),
    auswahlZeigen: (daten) => log.auswahl.push(daten),
    antworten: (text, info) => log.antworten.push({ text, ...info }),
    nachfragen: () => { log.nachfragen += 1; },
    jetzt: () => uhr
  });
  return { a, log, warten: (ms) => { uhr += ms; } };
}
const sag = (b, roh, quelle = "weckwort") => b.a.verarbeiten({ text: roh, roh, quelle });
const letzte = (liste) => liste[liste.length - 1];

(async () => {
  const SPIELER = { art: "spieler", url: `${ANIWORLD}/one-piece/staffel-1/episode-7` };
  const SEITE = { art: "seite", url: "https://s.to/serie/dark/staffel-2/episode-3" };

  // --- Wiedergabe steuern, mehrsprachig ---
  for (const [satz, befehl, sprache] of [["pause", "pause", "de"], ["spiel weiter", "abspielen", "de"], ["pause", "pause", "en"],
    ["resume", "abspielen", "en"], ["mets en pause", "pause", "fr"], ["reanuda", "abspielen", "es"], ["metti in pausa", "pause", "it"],
    ["nächste folge", "naechste", "de"], ["next episode", "naechste", "de"], ["épisode précédent", "vorherige", "fr"],
    ["lauter", "lauter", "de"], ["mute", "stumm", "en"], ["vollbild", "vollbild", "de"]]) {
    const b = buehne({ laeuft: SPIELER, sprache });
    await sag(b, satz);
    pruefe(`[${sprache}] "${satz}" steuert ${befehl}`, b.log.gesteuert[0]?.befehl === befehl, JSON.stringify(b.log.gesteuert));
  }
  const fr = buehne({ laeuft: SPIELER, sprache: "fr" });
  await sag(fr, "épisode suivant");
  pruefe("Die Antwort kommt in der gesprochenen Sprache", letzte(fr.log.antworten)?.text === "Épisode suivant",
    letzte(fr.log.antworten)?.text);
  pruefe("Der Player bekommt die Antwort als Hinweis mit", fr.log.gesteuert[0]?.hinweis === "Épisode suivant");

  const nichts = buehne();
  await sag(nichts, "pause");
  pruefe("Ohne Wiedergabe: kein Befehl, sondern ein Satz", nichts.log.gesteuert.length === 0
    && letzte(nichts.log.antworten)?.text === "Gerade läuft nichts", JSON.stringify(nichts.log.antworten));

  // --- Spulen ---
  const spul = buehne({ laeuft: SEITE });
  await sag(spul, "spul dreißig sekunden vor");
  await sag(spul, "zwei minuten zurück");
  await sag(spul, "vorspulen");
  pruefe("Spulen mit Dauer", spul.log.gesteuert[0]?.befehl === "vor" && spul.log.gesteuert[0].sekunden === 30, JSON.stringify(spul.log.gesteuert[0]));
  pruefe("Zurueck in Minuten", spul.log.gesteuert[1]?.befehl === "zurueck" && spul.log.gesteuert[1].sekunden === 120);
  pruefe("Ohne Dauer die Fernbedienungsweite (30 s)", spul.log.gesteuert[2]?.sekunden === 30);
  pruefe("Spulen sagt, was passiert ist", letzte(spul.log.antworten)?.text === "30 Sekunden vor");

  // --- Intro ---
  const intro = buehne({ laeuft: SPIELER, sprache: "en" });
  await sag(intro, "skip intro");
  pruefe("Intro im Player: Befehl mit beiden Hinweisen", intro.log.gesteuert[0]?.befehl === "intro"
    && intro.log.gesteuert[0].hinweis === "Skipping intro" && intro.log.gesteuert[0].hinweisFehlt === "No intro known for this episode",
    JSON.stringify(intro.log.gesteuert[0]));
  const introSeite = buehne({ laeuft: SEITE });
  await sag(introSeite, "intro überspringen");
  pruefe("Intro auf der Anbieterseite: ehrliche Absage", introSeite.log.gesteuert.length === 0
    && letzte(introSeite.log.antworten)?.text === "Das geht nur im ELFIX-Player");

  // --- Upscaling ---
  const up = buehne({ laeuft: SPIELER });
  await sag(up, "upscaling aus");
  await sag(up, "upscaling");
  pruefe("Upscaling aus geht als false", up.log.upscaling[0] === false && letzte(up.log.antworten)?.text === "Upscaling an");
  pruefe("Upscaling ohne an/aus schaltet um (null)", up.log.upscaling[1] === null);
  const lizenz = buehne({ upscaling: { ok: false, grund: "rtx-lizenz" } });
  await sag(lizenz, "upscaling an");
  pruefe("Fehlende RTX-Lizenz wird gesagt", /NVIDIA-Lizenz/.test(letzte(lizenz.log.antworten)?.text || ""));

  // --- Folge waehlen in dem, was laeuft ---
  const folge = buehne({ laeuft: SPIELER });
  await sag(folge, "staffel zwei folge fünf");
  pruefe("Staffel und Folge im laufenden Anime", folge.log.gesteuert[0]?.befehl === "folge"
    && folge.log.gesteuert[0].url === `${ANIWORLD.replace("/stream", "")}/one-piece/staffel-2/episode-5`, folge.log.gesteuert[0]?.url);
  await sag(folge, "folge zwölf");
  pruefe("Nur die Folge: Staffel bleibt", folge.log.gesteuert[1]?.url.endsWith("/one-piece/staffel-1/episode-12"), folge.log.gesteuert[1]?.url);
  const fremdeSeite = buehne({ laeuft: { art: "seite", url: "https://filmpalast.to/stream/irgendwas" } });
  await sag(fremdeSeite, "folge drei");
  pruefe("Ohne Folgenadresse: nicht raten, sagen", fremdeSeite.log.gesteuert.length === 0
    && /nicht direkt/.test(letzte(fremdeSeite.log.antworten)?.text || ""));

  // --- Unklar: nachfragen, Antwort ohne Weckwort ---
  const frage = buehne({ laeuft: SPIELER });
  await sag(frage, "folge");
  pruefe("\"Folge\" ohne Zahl fragt nach", letzte(frage.log.antworten)?.text === "Welche Folge?" && frage.log.nachfragen === 1);
  await sag(frage, "neun", "nachfrage");
  pruefe("Die Antwort \"neun\" waehlt Folge 9", frage.log.gesteuert[0]?.url.endsWith("/staffel-1/episode-9"), frage.log.gesteuert[0]?.url);
  const spaet = buehne({ laeuft: SPIELER });
  await sag(spaet, "folge");
  spaet.warten(assistent.NACHFRAGE_MS + 1);
  await sag(spaet, "neun");
  pruefe("Nach der Frist ist \"neun\" wieder eine Suche", spaet.log.gesteuert.length === 0 && spaet.log.gezeigt[0] === "neun",
    JSON.stringify(spaet.log));
  const ohneSerie = buehne();
  await sag(ohneSerie, "staffel 2 folge 3");
  pruefe("Folge ohne laufende Serie fragt nach der Serie", letzte(ohneSerie.log.antworten)?.text === "Von welcher Serie?");

  // --- Oeffnen: Watchlist zuerst ---
  const WATCHLIST = [
    { id: "w1", titel: "One Piece", url: `${ANIWORLD}/one-piece/staffel-1/episode-7`, providerId: "aniworld", fortschritt: true },
    { id: "w2", titel: "Dark", url: "https://s.to/serie/dark", providerId: "sto", fortschritt: false }
  ];
  const wl = buehne({ watchlist: WATCHLIST });
  await sag(wl, "öffne one piece");
  pruefe("Ein Titel aus der Watchlist oeffnet ohne Suche", wl.log.gesucht.length === 0
    && wl.log.geoeffnet[0]?.art === "favorit" && wl.log.geoeffnet[0].id === "w1" && wl.log.geoeffnet[0].autoplay === true,
    JSON.stringify(wl.log));
  pruefe("und sagt, dass es weitergeht", letzte(wl.log.antworten)?.text === "„One Piece“ geht weiter");
  await sag(wl, "open dark season two episode three");
  pruefe("Englisch mit Folge: Folge des Watchlist-Eintrags", wl.log.geoeffnet[1]?.art === "favorit"
    && wl.log.geoeffnet[1].url === "https://s.to/serie/dark/staffel-2/episode-3", JSON.stringify(wl.log.geoeffnet[1]));
  await sag(wl, "weiterschauen");
  pruefe("\"Weiterschauen\" ohne Titel nimmt das Zuletzt-Geschaute", wl.log.geoeffnet[2]?.id === "w1");

  // --- Oeffnen ueber die Anbietersuche ---
  const suche = buehne({ treffer: {
    "demon slayer": [{ titel: "Demon Slayer", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/demon-slayer` }] },
      { titel: "Demon Slayer: Mugen Train", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/demon-slayer-mugen-train` }] }],
    naruto: [{ titel: "Naruto", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/naruto` }] },
      { titel: "Naruto Shippuden", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/naruto-shippuden` }] },
      { titel: "Boruto: Naruto Next Generations", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/boruto` }] }],
    "dragon": [{ titel: "Dragon Ball", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/dragon-ball` }] },
      { titel: "Dragon Ball Z", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/dragon-ball-z` }] },
      { titel: "Dragon Ball Super", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/dragon-ball-super` }] }]
  } });
  await sag(suche, "öffne demon slayer");
  pruefe("Ein klarer Suchtreffer oeffnet direkt", suche.log.gesucht[0] === "demon slayer"
    && suche.log.geoeffnet[0]?.art === "treffer" && suche.log.geoeffnet[0].url === `${ANIWORLD}/demon-slayer`, JSON.stringify(suche.log.geoeffnet));
  await sag(suche, "öffne naruto");
  pruefe("Genauer Titel schlaegt Fortsetzung (Naruto vor Naruto Shippuden)",
    suche.log.geoeffnet[1]?.url === `${ANIWORLD}/naruto`, JSON.stringify(suche.log.geoeffnet[1]));
  await sag(suche, "öffne dragon");
  pruefe("Mehrere gleich gute Treffer: Auswahl statt Raten", suche.log.geoeffnet.length === 2
    && letzte(suche.log.auswahl)?.kandidaten.length === 3 && suche.log.nachfragen === 1, JSON.stringify(suche.log.auswahl));
  pruefe("Die Frage nennt die Zahl der Angebote", /Nummer 3/.test(letzte(suche.log.antworten)?.text || ""), letzte(suche.log.antworten)?.text);
  await sag(suche, "nummer zwei", "nachfrage");
  pruefe("\"Nummer zwei\" oeffnet das zweite Angebot", suche.log.geoeffnet[2]?.url === `${ANIWORLD}/dragon-ball-z`, JSON.stringify(suche.log.geoeffnet[2]));
  await sag(suche, "öffne dragon");
  await sag(suche, "dragon ball super", "nachfrage");
  pruefe("Den Titel eines Angebots sagen waehlt es", suche.log.geoeffnet[3]?.url === `${ANIWORLD}/dragon-ball-super`);
  await sag(suche, "öffne dragon");
  const klick = await suche.a.waehlen(1);
  pruefe("Ein Klick in die Auswahl oeffnet", klick.getan === "oeffnen" && suche.log.geoeffnet[4]?.url === `${ANIWORLD}/dragon-ball`);
  await sag(suche, "öffne dragon");
  await sag(suche, "the third one", "nachfrage");
  pruefe("Auch englisch gewaehlt (\"the third one\")", suche.log.geoeffnet[5]?.url === `${ANIWORLD}/dragon-ball-super`);
  await sag(suche, "öffne dragon");
  await sag(suche, "abbrechen", "nachfrage");
  pruefe("\"Abbrechen\" beendet die Auswahl", suche.a.offen === null && letzte(suche.log.antworten)?.text === "Okay, abgebrochen");
  await sag(suche, "öffne dragon");
  await sag(suche, "pause", "nachfrage");
  pruefe("Ein anderer Befehl statt einer Antwort wird ausgefuehrt", suche.a.offen === null
    && letzte(suche.log.antworten)?.text === "Gerade läuft nichts");

  const leer = buehne();
  await sag(leer, "öffne gibtsnichtfoo");
  pruefe("Keine Treffer: sagen und die Suche zeigen", leer.log.gezeigt[0] === "gibtsnichtfoo"
    && /Nichts Passendes/.test(letzte(leer.log.antworten)?.text || ""));

  // --- Folge eines gesuchten Titels ---
  const mitFolge = buehne({ treffer: { "demon slayer": [{ titel: "Demon Slayer", quellen: [{ providerId: "aniworld", providerName: "AniWorld", url: `${ANIWORLD}/demon-slayer` }] }] } });
  await sag(mitFolge, "öffne demon slayer staffel zwei folge drei");
  pruefe("Titel mit Staffel und Folge oeffnet gleich die Folge",
    mitFolge.log.geoeffnet[0]?.url === "https://aniworld.to/anime/demon-slayer/staffel-2/episode-3", mitFolge.log.geoeffnet[0]?.url);

  // --- Was soll ich oeffnen? ---
  const ohneTitel = buehne({ watchlist: WATCHLIST });
  await sag(ohneTitel, "öffne");
  pruefe("\"Öffne\" allein fragt nach dem Titel", letzte(ohneTitel.log.antworten)?.text === "Was soll ich öffnen?");
  await sag(ohneTitel, "dark", "nachfrage");
  pruefe("Die Antwort ist der Titel", ohneTitel.log.geoeffnet[0]?.id === "w2", JSON.stringify(ohneTitel.log.geoeffnet));
  const serieFehlt = buehne({ watchlist: WATCHLIST });
  await sag(serieFehlt, "staffel 3 folge 1");
  await sag(serieFehlt, "dark", "nachfrage");
  pruefe("\"Von welcher Serie?\" - \"Dark\" oeffnet Staffel 3 Folge 1",
    serieFehlt.log.geoeffnet[0]?.url === "https://s.to/serie/dark/staffel-3/episode-1", JSON.stringify(serieFehlt.log.geoeffnet));

  // --- Suche wie bisher, Hilfe ---
  const bisher = buehne();
  await sag(bisher, "avatar die sieben häfen");
  pruefe("Ein Titel ohne Befehl sucht wie bisher", bisher.log.gezeigt[0] === "avatar die sieben hafen", bisher.log.gezeigt[0]);
  await sag(bisher, "help");
  pruefe("Hilfe nennt Beispiele", /Open One Piece/.test(letzte(bisher.log.antworten)?.text || ""));

  // --- Adressen ---
  pruefe("Folgenadresse aus Serienadresse (s.to)", assistent.folgenAdresse("https://s.to/serie/dark", 2, 3) === "https://s.to/serie/dark/staffel-2/episode-3");
  pruefe("Folgenadresse aus alter Form (AniWorld /stream/)",
    assistent.folgenAdresse(`${ANIWORLD}/one-piece/staffel-1/episode-7`, 1, 8) === "https://aniworld.to/anime/one-piece/staffel-1/episode-8");
  pruefe("Kein Film wird zur Folge", assistent.folgenAdresse("https://s.to/serie/dark/staffel-0/episode-1", 1, 2) === "");
  pruefe("Fremde Adresse mit Folge: nur Nummern tauschen",
    assistent.folgenAdresse("https://x.example/season-1/episode-2", 3, 4) === "https://x.example/season-3/episode-4");
  pruefe("Staffel aus der Adresse", assistent.staffelAus(`${ANIWORLD}/one-piece/staffel-4/episode-1`) === 4);

  // --- Angefangene Serien zuerst (echte Ablage, 15.12.2026) ---
  const ablage = [
    { id: "bleach-privat", titel: "Bleach", url: `${ANIWORLD}/bleach/staffel-1/episode-1`, providerId: "p", fortschritt: false, zuletzt: "2026-09-07T10:00:00Z", raum: "" },
    { id: "bleach-raum", titel: "Bleach", url: `${ANIWORLD}/bleach/staffel-8/episode-14`, providerId: "p", fortschritt: true, zuletzt: "2026-12-14T21:00:00Z", raum: "Bangus" },
    { id: "naruto", titel: "Naruto", url: `${ANIWORLD}/naruto/staffel-1/episode-1`, providerId: "p", fortschritt: false, zuletzt: "2026-12-14T10:00:00Z", raum: "" },
    { id: "shippuden-raum", titel: "Naruto Shippuden", url: `${ANIWORLD}/naruto-shippuden/staffel-1/episode-30`, providerId: "p", fortschritt: true, zuletzt: "2026-12-12T10:00:00Z", raum: "Bangus" }
  ];
  const angefangen = buehne({ watchlist: ablage });
  await sag(angefangen, "öffne bleach");
  pruefe("Bleach: der angefangene Eintrag (S8F14 im Raum), nicht S1F1 von September",
    angefangen.log.geoeffnet[0]?.id === "bleach-raum" && angefangen.log.geoeffnet[0]?.autoplay === true, JSON.stringify(angefangen.log.geoeffnet));
  const weiter = buehne({ watchlist: ablage });
  await sag(weiter, "weiterschauen");
  pruefe("Weiterschauen: das zuletzt Geschaute mit Fortschritt", weiter.log.geoeffnet[0]?.id === "bleach-raum", JSON.stringify(weiter.log.geoeffnet));

  console.log(`${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
  process.exit(pruefungen.every(Boolean) ? 0 : 1);
})().catch((fehler) => { console.error(fehler); process.exit(1); });
