"use strict";
// Neue Rueckblick-Kennzahlen (7.12.2026): Film des Jahres nach Ansichten statt
// Minuten, Lieblingsfolge, Durchlaeufe, Kapitel, Stunden, Posterwand.

const fs = require("node:fs");
const path = require("node:path");
const st = require("../src/statistik");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

const zeit = (monat, tag, stunde = 21) => new Date(2026, monat - 1, tag, stunde, 0).toISOString();
const satz = (zusatz) => ({
  id: `s${Math.random()}`, favoriteId: "f", url: "u", titel: "Code Geass", anbieter: "Aniworld", gattung: "anime",
  season: 1, episode: 1, begonnenAm: zeit(10, 1), beendetAm: zeit(10, 1, 22), sekunden: 1400, laufzeit: 1440,
  abgeschlossen: true, wiederholung: false, qualitaet: st.GEMESSEN, ...zusatz
});

// Filme: der laengste lief einmal, der kuerzere zweimal - der zweimal gesehene gewinnt.
const filme = st.auswerten([
  satz({ titel: "Langer Film", gattung: "film", season: 0, episode: 0, sekunden: 9000, laufzeit: 9100, begonnenAm: zeit(3, 1) }),
  satz({ titel: "Kurzer Film", gattung: "film", season: 0, episode: 0, sekunden: 5000, laufzeit: 5100, begonnenAm: zeit(3, 2) }),
  satz({ titel: "Kurzer Film", gattung: "film", season: 0, episode: 0, sekunden: 5000, laufzeit: 5100, begonnenAm: zeit(5, 2), wiederholung: true })
], { heute: "2026-12-07" });
pruefe("Film des Jahres ist der meistgesehene, nicht der laengste", filme.filmDesJahres?.titel === "Kurzer Film",
  filme.filmDesJahres?.titel);
const gleich = st.auswerten([
  satz({ titel: "A", gattung: "film", season: 0, episode: 0, sekunden: 9000, laufzeit: 9100, begonnenAm: zeit(3, 1) }),
  satz({ titel: "B", gattung: "film", season: 0, episode: 0, sekunden: 5000, laufzeit: 5100, begonnenAm: zeit(3, 2) })
], { heute: "2026-12-07" });
pruefe("Gleichauf gibt es keinen Sieger (kein Auswuerfeln)", gleich.filmDesJahres === null);

// Lieblingsfolge und Durchlauf: Staffel mit 6 Folgen, zweimal komplett, Folge 3 dreimal.
const folgen = [];
for (let runde = 0; runde < 2; runde += 1) {
  for (let f = 1; f <= 6; f += 1) folgen.push(satz({ episode: f, begonnenAm: zeit(9 + runde, f * 2), wiederholung: runde > 0 }));
}
folgen.push(satz({ episode: 3, begonnenAm: zeit(11, 20), wiederholung: true }));
folgen.push(satz({ episode: 3, begonnenAm: zeit(11, 20, 21), wiederholung: true, sekunden: 0 }));
const d = st.auswerten(folgen, { heute: "2026-12-07" });
pruefe("Lieblingsfolge: Folge 3 mit drei Ansichten (die leere zaehlt nicht)",
  d.lieblingsfolge?.episode === 3 && d.lieblingsfolge.ansichten === 3, JSON.stringify(d.lieblingsfolge));
pruefe("Durchlauf: Staffel 1 zweimal komplett", d.durchlauf?.mal === 2 && d.durchlauf.folgen === 6);
const luecke = st.auswerten(folgen.filter((s) => !(s.episode === 5 && s.wiederholung)), { heute: "2026-12-07" });
pruefe("Mit einer ausgelassenen Folge kein zweiter Durchlauf", luecke.durchlauf === null);
pruefe("Kapitel: September und Oktober als zwei Kapitel desselben Titels zusammengezogen",
  d.kapitel.length === 0 || d.kapitel.every((k, i, a) => i === 0 || a[i - 1].titel !== k.titel));
pruefe("Stunden: 24 Faecher, alles um 21 Uhr", d.stunden.length === 24 && d.stunden[21].sitzungen === folgen.length);

const kap = st.auswerten([
  satz({ titel: "AoT", begonnenAm: zeit(8, 1) }), satz({ titel: "Death Note", begonnenAm: zeit(9, 1) }),
  satz({ titel: "Death Note", begonnenAm: zeit(10, 1) }), satz({ titel: "Black Clover", begonnenAm: zeit(11, 1) })
], { heute: "2026-12-07" });
pruefe("Kapitel: drei Kapitel, Death Note ueber zwei Monate", kap.kapitel.length === 3
  && kap.kapitel[1].titel === "Death Note" && kap.kapitel[1].von === "2026-09" && kap.kapitel[1].bis === "2026-10");

const renderer = fs.readFileSync(path.join(__dirname, "../src/renderer/renderer.js"), "utf8");
const java = fs.readFileSync(path.join(__dirname, "../../android/app/src/main/java/local/elflix/android/Rueckblick.java"), "utf8");
for (const karte of ["lieblingsfolge", "durchlauf", "stunde", "posterwand", "kapitel", "countdown", "kassenbon"]) {
  pruefe(`Karte ${karte} am Rechner und auf Android`, renderer.includes(`wrappedSeite("${karte}"`)
    && java.includes(`new Karte("${karte}"`) && st.WRAPPED_KARTEN.includes(karte));
}
pruefe("Film des Jahres auf beiden Geraeten aus filmDesJahres",
  /daten\.filmDesJahres/.test(renderer) && /optJSONObject\("filmDesJahres"\)/.test(java));
pruefe("Story-Modus haelt bei Quiz, Party und letzter Karte an",
  /!wrappedPartyModus/.test(renderer) && /\[data-wartet\]/.test(renderer) && /wrappedStelle < wrappedSeiten\.length - 1/.test(renderer));
pruefe("Android spielt Bewegungen erst beim Zeigen", /Rueckblick\.abspielen\(karte\)/.test(
  fs.readFileSync(path.join(__dirname, "../../android/app/src/main/java/local/elflix/android/MainActivity.java"), "utf8")));

const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
