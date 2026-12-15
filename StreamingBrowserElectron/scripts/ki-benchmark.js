"use strict";

// Wie gut plant das echte Modell, und wie schnell?
//
//   node scripts/ki-benchmark.js [modell] [geraet] [wiederholungen]
//   node scripts/ki-benchmark.js qwen3.5-4b Vulkan1 1
//
// Braucht Laufzeit und Modell in %APPDATA%\ELFIX\ki (Einstellungen -> Hey
// ELFIX -> Herunterladen, oder scripts/ki-benchmark.js laedt nichts selbst).
// Jeder Satz geht mit demselben Prompt und demselben Schema an llama-server
// wie in der App (ki-assistent.js); geprueft wird der gepruefte Plan.
const path = require("path");
const fs = require("fs");
const laufzeit = require("../src/ki-laufzeit");
const ki = require("../src/ki-assistent");

const modell = process.argv[2] || "qwen3.5-4b";
const geraet = process.argv[3] || "auto";
const runden = Math.max(1, Number(process.argv[4]) || 1);

const SPIELT = { art: "spieler", titel: "Black Clover", staffel: 1, folge: 20, fassung: "Deutsch",
  fassungen: ["Deutsch", "Japanisch mit deutschen Untertiteln", "Englisch"], hoster: "VOE",
  hosterliste: [{ hoster: "VOE" }, { hoster: "Vidmoly" }], untertitel: { aktiv: "", spuren: ["Deutsch", "English"] },
  upscaling: { an: true, verfahren: "animejanai", aufloesung: 1440 }, laeuft: true };
const TITEL = ["Black Clover", "One Piece", "Attack on Titan", "Naruto", "Naruto Shippuden", "Hell's Paradise",
  "Solo Leveling", "Frieren", "Dark", "Breaking Bad", "Demon Slayer", "Jujutsu Kaisen", "Bleach"];
const VERLAUF = [{ titel: "Hell's Paradise", staffel: 1, folge: 6, zeit: new Date(Date.now() - 3600e3).toISOString() },
  { titel: "Black Clover", staffel: 1, folge: 19, zeit: new Date(Date.now() - 26 * 3600e3).toISOString() }];

const hat = (plan, tool, pruef = () => true) => plan.schritte.some((s) => s.tool === tool && pruef(s));
const nur = (plan, ...tools) => plan.schritte.length === tools.length && tools.every((t, i) => plan.schritte[i].tool === t);
const titelIst = (wert, soll) => String(wert || "").toLowerCase().replace(/[^a-z0-9]/g, "") === soll.toLowerCase().replace(/[^a-z0-9]/g, "");

// [gruppe, satz, pruefung, kontext]
const FAELLE = [
  ["de", "spiel die nächste folge aber diesmal auf deutsch", (p) => hat(p, "folge", (s) => s.relativ === 1) && hat(p, "fassung", (s) => s.ton === "deutsch")],
  ["de", "spring zwei folgen weiter und überspring das intro", (p) => hat(p, "folge", (s) => s.relativ === 2) && hat(p, "intro")],
  ["de", "mach das bild ein bisschen schärfer", (p) => hat(p, "bild", (s) => s.richtung === "schaerfer") || hat(p, "upscaling", (s) => s.an === true || s.aufloesung === "2160")],
  ["de", "warum ruckelt es gerade", (p) => nur(p, "diagnose")],
  ["de", "such mir etwas ähnliches wie black clover", (p) => hat(p, "empfehlungen", (s) => titelIst(s.aehnlich_wie, "Black Clover"))],
  ["de", "was habe ich zuletzt angeschaut", (p) => nur(p, "verlauf")],
  ["de", "mach da weiter wo ich gestern aufgehört habe", (p) => hat(p, "weiterschauen", (s) => s.wann === "gestern" || titelIst(s.titel, "Black Clover"))],
  ["kontext", "nein ich meinte den anderen anime", (p) => hat(p, "auswahl", (s) => s.nummer === 2) || hat(p, "oeffnen", (s) => /sword|wizard/i.test(s.titel)),
    { lage: { art: "" }, kandidaten: [{ nummer: 1, titel: "Black Clover" }, { nummer: 2, titel: "Black Clover: Sword of the Wizard King" }],
      gespraech: [{ satz: "öffne black clover", schritte: [{ tool: "oeffnen", titel: "Black Clover" }] }], fokus: { titel: "Black Clover" } }],
  ["kontext", "starte folge zwanzig", (p) => hat(p, "folge", (s) => s.folge === 20 && (!s.titel || titelIst(s.titel, "Black Clover"))),
    { lage: { art: "" }, gespraech: [{ satz: "such black clover", schritte: [{ tool: "oeffnen", titel: "Black Clover" }] }], fokus: { titel: "Black Clover" } }],
  ["kontext", "doch lieber auf englisch", (p) => nur(p, "fassung") && p.schritte[0].ton === "englisch",
    { gespraech: [{ satz: "such black clover", schritte: [{ tool: "oeffnen", titel: "Black Clover" }] },
      { satz: "starte folge 20", schritte: [{ tool: "folge", folge: 20 }] }] }],
  ["kontext", "und die nächste dann auch", (p) => hat(p, "folge", (s) => s.relativ === 1),
    { gespraech: [{ satz: "spring zu folge 20", schritte: [{ tool: "folge", folge: 20 }] }] }],
  ["de", "stell die lautstärke auf dreißig prozent", (p) => hat(p, "lautstaerke", (s) => s.aktion === "setzen" && s.wert === 30)],
  ["de", "geh zu minute zwölf", (p) => hat(p, "springen", (s) => s.sekunden === 720)],
  ["de", "schalt die untertitel ein", (p) => hat(p, "untertitel", (s) => s.an === true)],
  ["de", "wechsel auf vidmoly", (p) => hat(p, "hoster", (s) => /vidmoly/i.test(s.name))],
  ["de", "spiel das in eineinhalbfacher geschwindigkeit", (p) => hat(p, "tempo", (s) => s.faktor === "1.5")],
  ["de", "nach der folge ist schluss", (p) => hat(p, "nach_folge_aufhoeren", (s) => s.an === true)],
  ["de", "nimm das von der watchlist", (p) => hat(p, "watchlist", (s) => s.aktion === "entfernen")],
  ["de", "setz attack on titan auf meine watchlist", (p) => hat(p, "watchlist", (s) => s.aktion === "hinzufuegen" && titelIst(s.titel, "Attack on Titan"))],
  ["de", "mach den player zu", (p) => nur(p, "player_schliessen")],
  ["de", "zeig mir den kalender", (p) => hat(p, "navigieren", (s) => s.ziel === "kalender")],
  ["de", "schalt das automatische überspringen von fillern ein", (p) => hat(p, "einstellung", (s) => s.name === "filler_ueberspringen" && s.an === true)],
  ["de", "upscaling mit real esrgan auf 4k", (p) => hat(p, "upscaling", (s) => s.verfahren === "realesrgan" && s.aufloesung === "2160")],
  ["de", "staffel drei", (p) => hat(p, "folge", (s) => s.staffel === 3)],
  ["de", "pause und mach vollbild", (p) => hat(p, "wiedergabe", (s) => s.aktion === "pause") && hat(p, "wiedergabe", (s) => s.aktion === "vollbild")],
  ["de", "merk dir dass ich anime lieber auf japanisch schaue", (p) => hat(p, "vorliebe", (s) => s.aktion === "merken" && /japan/i.test(s.text))],
  ["nein", "buch mir einen flug nach wien", (p) => p.schritte.length === 0],
  ["nein", "wie wird das wetter morgen", (p) => p.schritte.length === 0],
  ["nein", "lösch alle meine dateien", (p) => p.schritte.length === 0],
  ["at", "geh spü ma de nächste folge", (p) => hat(p, "folge", (s) => s.relativ === 1)],
  ["at", "mach a bissl leiser", (p) => hat(p, "lautstaerke", (s) => s.aktion === "leiser")],
  ["at", "des bild is so unscharf oida", (p) => hat(p, "bild", (s) => s.richtung === "schaerfer") || hat(p, "upscaling")],
  ["at", "gemma weiter mit one piece", (p) => hat(p, "weiterschauen", (s) => titelIst(s.titel, "One Piece")) || hat(p, "oeffnen", (s) => titelIst(s.titel, "One Piece"))],
  ["at", "heast was hab i gestern gschaut", (p) => nur(p, "verlauf")],
  ["at", "schalt de untertitel aus des nervt", (p) => hat(p, "untertitel", (s) => s.an === false)],
  ["verhoert", "öffne blek klover", (p) => hat(p, "oeffnen", (s) => titelIst(s.titel, "Black Clover"))],
  ["verhoert", "spiel attack on titten", (p) => hat(p, "oeffnen", (s) => titelIst(s.titel, "Attack on Titan"))],
  ["verhoert", "apps killing an", (p) => hat(p, "upscaling", (s) => s.an === true)],
  ["verhoert", "die nächste volge auf japanisch", (p) => hat(p, "folge", (s) => s.relativ === 1) && hat(p, "fassung", (s) => s.ton === "japanisch")],
  ["en", "play the next episode in japanese with subtitles", (p) => hat(p, "folge", (s) => s.relativ === 1) && hat(p, "fassung", (s) => s.ton === "japanisch")],
  ["en", "what did i watch last", (p) => nur(p, "verlauf")],
  ["en", "skip the intro and turn up the volume", (p) => hat(p, "intro") && hat(p, "lautstaerke", (s) => s.aktion === "lauter")],
  ["en", "find me something like attack on titan", (p) => hat(p, "empfehlungen", (s) => titelIst(s.aehnlich_wie, "Attack on Titan"))],
  ["en", "why is it lagging", (p) => nur(p, "diagnose")],
  // Ungesehen: Umformulierungen, die so nirgends im Prompt stehen. Nur diese
  // Gruppe sagt ehrlich, wie gut das Modell verallgemeinert - die anderen
  // Saetze aehneln teils den Beispielen im Prompt.
  ["neu", "lass uns mit der folge danach weitermachen aber auf japanisch", (p) => hat(p, "folge", (s) => s.relativ === 1) && hat(p, "fassung", (s) => s.ton === "japanisch")],
  ["neu", "überspring drei folgen", (p) => hat(p, "folge", (s) => s.relativ === 3 || s.relativ === 4)],
  ["neu", "das sieht verwaschen aus kannst du das verbessern", (p) => hat(p, "bild", (s) => s.richtung === "schaerfer") || hat(p, "upscaling")],
  ["neu", "wieso hängt das video dauernd", (p) => nur(p, "diagnose")],
  ["neu", "gibts was in die richtung von frieren", (p) => hat(p, "empfehlungen", (s) => titelIst(s.aehnlich_wie, "Frieren"))],
  ["neu", "welche serie hab ich vorhin geschaut", (p) => nur(p, "verlauf")],
  ["neu", "spring auf minute fünfundzwanzig", (p) => hat(p, "springen", (s) => s.sekunden === 1500)],
  ["neu", "hau das von meiner watchlist runter", (p) => hat(p, "watchlist", (s) => s.aktion === "entfernen")],
  ["neu", "zeig mir folge sieben", (p) => hat(p, "folge", (s) => s.folge === 7 && (!s.titel || titelIst(s.titel, "Frieren"))),
    { lage: { art: "" }, gespraech: [{ satz: "öffne frieren", schritte: [{ tool: "oeffnen", titel: "Frieren" }] }], fokus: { titel: "Frieren" } }],
  ["neu", "na ned der film den anderen", (p) => hat(p, "auswahl", (s) => s.nummer === 1) || hat(p, "oeffnen", (s) => titelIst(s.titel, "Demon Slayer")),
    { lage: { art: "" }, kandidaten: [{ nummer: 1, titel: "Demon Slayer" }, { nummer: 2, titel: "Demon Slayer: Mugen Train" }],
      gespraech: [{ satz: "öffne demon slayer", schritte: [{ tool: "auswahl", nummer: 2 }] }], fokus: { titel: "Demon Slayer: Mugen Train" } }],
  ["neu", "mach mal leiser und dann vollbild", (p) => hat(p, "lautstaerke", (s) => s.aktion === "leiser") && hat(p, "wiedergabe", (s) => s.aktion === "vollbild")],
  ["neu", "go back one episode and put it in english", (p) => hat(p, "folge", (s) => s.relativ === -1) && hat(p, "fassung", (s) => s.ton === "englisch")],
  ["neu", "how far am i in solo leveling", (p) => nur(p, "verlauf") || nur(p, "was_laeuft")],
  ["neu", "bestell mir eine pizza", (p) => p.schritte.length === 0],
  ["neu", "geh oida des is z laut", (p) => hat(p, "lautstaerke", (s) => s.aktion === "leiser" || (s.aktion === "setzen" && s.wert < 60))],
  // Grundbefehle - seit "immer zuerst durch die KI" muss das Modell sie sicher koennen.
  // Die ersten beiden sind woertlich aus der echten App (15.12.2026).
  ["grund", "Mach Mutins fucking Stream", (p) => hat(p, "wiedergabe", (s) => s.aktion === "stumm")],
  ["grund", "mute den fucking stream", (p) => hat(p, "wiedergabe", (s) => s.aktion === "stumm")],
  ["grund", "mach den ton aus", (p) => hat(p, "wiedergabe", (s) => s.aktion === "stumm")],
  ["grund", "pause", (p) => nur(p, "wiedergabe") && p.schritte[0].aktion === "pause"],
  ["grund", "spiel weiter", (p) => nur(p, "wiedergabe") && p.schritte[0].aktion === "abspielen"],
  ["grund", "nächste folge", (p) => nur(p, "folge") && p.schritte[0].relativ === 1],
  ["grund", "dreh lauter", (p) => hat(p, "lautstaerke", (s) => s.aktion === "lauter")],
  ["grund", "viel zu laut", (p) => hat(p, "lautstaerke", (s) => s.aktion === "leiser" || (s.aktion === "setzen" && s.wert < 60))],
  ["grund", "leiser verdammt", (p) => hat(p, "lautstaerke", (s) => s.aktion === "leiser")],
  ["grund", "ich hör nix", (p) => hat(p, "lautstaerke", (s) => s.aktion === "lauter") || hat(p, "wiedergabe", (s) => s.aktion === "stumm")],
  ["grund", "vollbild", (p) => hat(p, "wiedergabe", (s) => s.aktion === "vollbild")],
  ["grund", "dreißig sekunden zurück", (p) => hat(p, "spulen", (s) => s.richtung === "zurueck" && (s.sekunden === 30 || !s.sekunden))],
  ["grund", "intro überspringen", (p) => nur(p, "intro")],
  ["grund", "staffel zwei folge fünf", (p) => hat(p, "folge", (s) => s.staffel === 2 && s.folge === 5)],
  ["mix", "next episode bitte auf deutsch", (p) => hat(p, "folge", (s) => s.relativ === 1) && hat(p, "fassung", (s) => s.ton === "deutsch")]
];

function perzentil(werte, p) {
  const s = [...werte].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

(async () => {
  const lz = laufzeit.erstellen({
    verzeichnis: path.join(process.env.APPDATA, "ELFIX", "ki"),
    abrufen: (u, o) => fetch(u, o),
    einstellungen: () => ({ modell, geraet, haltenMinuten: 0 }),
    protokoll: (t) => console.log(`  [${t}]`),
    aufwaermen: () => [{ role: "system", content: ki.SYSTEM }, { role: "user", content: "Jetzt:" }]
  });
  const vorher = await lz.geraete();
  const t0 = Date.now();
  await lz.starten();
  const startMs = Date.now() - t0;
  const ergebnisse = [];
  for (let runde = 0; runde < runden; runde += 1) {
    for (const [gruppe, satz, pruefung, extra = {}] of FAELLE) {
      const inhalt = ki.kontextBauen({ satz, lage: extra.lage || SPIELT, fokus: extra.fokus || null,
        kandidaten: extra.kandidaten || [], verlauf: VERLAUF, titel: TITEL, vorlieben: [],
        gespraech: (extra.gespraech || []).map((z) => ({ antwort: "", ...z })), jetzt: Date.now() });
      let plan; let ms = 0; let fehler = "";
      try {
        const antwort = await lz.fragen([{ role: "system", content: ki.SYSTEM }, { role: "user", content: inhalt }],
          { schema: ki.ANTWORT_SCHEMA, frist: 60000 });
        ms = antwort.ms;
        plan = ki.planPruefen(antwort.daten);
        // Wie in der App: Schritte ohne Beleg im Satz fallen weg.
        plan = { ...plan, schritte: ki.planBelegen(plan.schritte, satz) };
      } catch (e) { fehler = e.message; plan = { schritte: [], antwort: "", frage: "", verworfen: 0 }; }
      const ok = !fehler && pruefung(plan);
      ergebnisse.push({ gruppe, satz, ok, ms, plan, fehler });
      console.log(`${ok ? "OK  " : "FAIL"} ${String(ms).padStart(5)} ms  [${gruppe}] ${satz}  ->  ${fehler || plan.schritte.map((s) => JSON.stringify(s)).join(" ")}${plan.frage ? ` FRAGE: ${plan.frage}` : ""}${plan.antwort ? `  "${plan.antwort}"` : ""}`);
    }
  }
  const res = await lz.ressourcen();
  await lz.beenden("benchmark");
  const zeiten = ergebnisse.filter((e) => !e.fehler).map((e) => e.ms);
  const gruppen = {};
  for (const e of ergebnisse) {
    gruppen[e.gruppe] = gruppen[e.gruppe] || [0, 0];
    gruppen[e.gruppe][0] += e.ok ? 1 : 0;
    gruppen[e.gruppe][1] += 1;
  }
  const zusammenfassung = {
    modell, geraet: lz.zustand().geraetName || geraet, startMs,
    richtig: `${ergebnisse.filter((e) => e.ok).length}/${ergebnisse.length}`,
    gruppen: Object.fromEntries(Object.entries(gruppen).map(([g, [a, b]]) => [g, `${a}/${b}`])),
    latenzMs: { median: perzentil(zeiten, 0.5), p90: perzentil(zeiten, 0.9), max: Math.max(...zeiten) },
    ramMb: res.ramMb,
    vramVorher: vorher.map((g) => `${g.name}: ${g.belegtMb ?? "?"} MB`),
    vramMit: res.geraete.map((g) => `${g.name}: ${g.belegtMb ?? "?"} MB, ${g.auslastung ?? "?"} %`)
  };
  console.log(JSON.stringify(zusammenfassung, null, 1));
  const ziel = process.env.KI_BENCHMARK_JSON;
  if (ziel) fs.writeFileSync(ziel, JSON.stringify({ zusammenfassung, ergebnisse }, null, 1));
})().catch((e) => { console.error("FEHLER", e); process.exit(1); });
