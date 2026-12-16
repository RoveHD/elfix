"use strict";
// Laut-Zuordnung von Titeln. Schwelle 0,72 gemessen: an 116 Aufnahmen 98
// richtig mit genauer Erkennung, 0 falsch; keine Fehltreffer bei Befehlen
// und fremden Titeln.
// Laut-Zuordnung von Titeln (shared/titelklang.js). Die Faelle sind echt
// gemessen (15.12.2026): so schrieben Vosk und Qwen3-ASR gesprochene Befehle
// mit Titeln aus einer echten Bibliothek.
const k = require("../shared/titelklang");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

const BIBLIOTHEK = ["Hell's Paradise", "Bleach", "Naruto", "Black Clover", "One Piece", "BLACK TORCH", "Attack on Titan", "Pokémon",
  "Naruto Shippuden", "Wise Man’s Grandchild", "Prison Break", "Marvel’s Cloak & Dagger", "Dragonball Super", "Ragna Crimson",
  "Game of Thrones", "Sword of the Wizard King", "Code Geass: Lelouch of the Rebellion", "Cyberpunk: Edgerunners", "Cyberpunk: Edgerunners 2",
  "House of the Dragon", "Fullmetal Alchemist: Brotherhood", "Demon Slayer: Kimetsu no Yaiba", "Death Note", "Loki", "Dragonball Z",
  "Inception", "In the Land of Leadale", "Mushoku Tensei: Jobless Reincarnation", "Der Herr der Ringe: Die Ringe der Macht"];

for (const [gesagt, soll] of [
  ["Blitz", "Bleach"], ["kannst du Blitz starten", "Bleach"], ["öffne Blech", "Bleach"],
  ["öffne Hells Paradise", "Hell's Paradise"], ["öffne Health Paradise", "Hell's Paradise"], ["kannst du hältst paradise starken", "Hell's Paradise"],
  ["öffne Ragnar Crimson", "Ragna Crimson"], ["kannst du Ragnar Kriemson starten", "Ragna Crimson"],
  ["öffne Prisenbrick", "Prison Break"], ["öffne Codegeas", "Code Geass: Lelouch of the Rebellion"],
  ["kannst du Black Clover war starten", "Black Clover"], ["öffne Black Torch", "BLACK TORCH"],
  ["kannst du naruto schipperten starten", "Naruto Shippuden"], ["öffne naruto", "Naruto"],
  ["öffne Cyberpunk Edgerunners", "Cyberpunk: Edgerunners"], ["öffne die Manslayer", "Demon Slayer: Kimetsu no Yaiba"],
  ["kannst du von peace starten", null], ["kannst du blieb starten", "?Bleach"], ["öffne one piece", "One Piece"], ["spiel attack on titan", "Attack on Titan"]
]) {
  const r = k.finden(gesagt, BIBLIOTHEK);
  // null: darf offen bleiben (dann sucht ELFIX), aber nie falsch zuordnen.
  if (soll === null) pruefe(`"${gesagt}" bleibt offen oder richtig`, !r || r.titel === "One Piece", JSON.stringify(r));
  else if (soll.startsWith("?")) pruefe(`"${gesagt}" bleibt offen oder ${soll.slice(1)}`, !r || r.titel === soll.slice(1), JSON.stringify(r));
  else pruefe(`"${gesagt}" -> ${soll}`, r?.titel === soll, JSON.stringify(r));
}

// Keine Titel in gewoehnlichen Befehlen.
for (const satz of ["nächste folge", "vorherige folge", "pause", "spiel weiter", "lauter", "vollbild", "intro überspringen",
  "dreißig sekunden zurück", "upscaling an", "staffel zwei folge fünf", "warum ruckelt es gerade", "was habe ich zuletzt angeschaut",
  "mach das bild schärfer", "spiel die nächste folge aber diesmal auf deutsch", "schalt die untertitel ein", "auf englisch",
  "wechsel auf vidmoly", "zeig mir den kalender", "nach der folge ist schluss", "nein den anderen", "ja", "stopp"]) {
  pruefe(`kein Titel in "${satz}"`, k.finden(satz, BIBLIOTHEK) === null, JSON.stringify(k.finden(satz, BIBLIOTHEK)));
}

// Titel, die nicht in der Bibliothek stehen, werden nicht auf einen anderen gebogen.
for (const satz of ["öffne Frieren", "öffne Solo Leveling", "spiel Jujutsu Kaisen", "öffne Breaking Bad", "öffne Chainsaw Man",
  "öffne Spy x Family", "öffne Vinland Saga", "öffne Dark"]) {
  pruefe(`fremder Titel "${satz}" wird nicht verbogen`, k.finden(satz, BIBLIOTHEK) === null, JSON.stringify(k.finden(satz, BIBLIOTHEK)));
}

pruefe("Nachgeplapperte Titelliste wird erkannt", k.kontextEcho("Hell's Paradise, Bleach, Naruto, Black Clover, One Piece", BIBLIOTHEK));
pruefe("Ein Satz mit einem Titel ist kein Nachplappern", !k.kontextEcho("Hey Elfix, öffne Black Clover", BIBLIOTHEK));
{
  const liste = [["Blitz", false], ["Bleach", true], ["Blue Lock", false]].map(([titel, angefangen]) => ({ ...k.vorbereiten(titel), angefangen }));
  pruefe("Gleichstand: angefangenes Bleach schlaegt nie geschauten Film Blitz", k.finden("Blitz öffnen.", liste)?.titel === "Bleach");
  pruefe("Eindeutig gesagt bleibt eindeutig", k.finden("öffne blue lock", liste)?.titel === "Blue Lock");
}
pruefe("Angefangen-Bonus macht keinen schwachen Treffer ('ton wieder an' ist nicht Game of Thrones)",
  k.finden("ton wieder an", [{ ...k.vorbereiten("Game of Thrones"), angefangen: true }]) === null);
pruefe("Bleach klingt deutsch wie blitsch", k.deutschGesprochen("Bleach") === "blitsch" && k.koelner("blitsch") === k.koelner("Blitz"));

const ok = pruefungen.filter(Boolean).length;
console.log(`\n${ok}/${pruefungen.length} bestanden`);
process.exit(ok === pruefungen.length ? 0 : 1);
