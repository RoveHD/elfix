"use strict";
// "Hey ELFIX" - die Pruefung durch die genaue Erkennung (src/weckwort-pruefung.js).
// Die Trefferquote selbst ist nur mit echtem Ton messbar (docs/hey-elfix-testmatrix.md);
// hier steht, was die Pruefung aus den Texten macht.
const pruefung = require("../src/weckwort-pruefung");
const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

/** 16-kHz-WAV mit fortlaufenden Probenwerten: man sieht, was abgeschnitten wurde. */
function wav(sekunden) {
  const n = Math.round(sekunden * 16000);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) b.writeInt16LE(i % 30000, 44 + i * 2);
  return b;
}
const laenge = (b) => (b.length - 44) / 32000;

(async () => {
  const kurz = pruefung.ohneRand(wav(3.2));
  pruefe("Das Fenster verliert vorn und hinten 0,35 s", Math.abs(laenge(kurz) - 2.5) < 0.001 && kurz.readInt16LE(44) === 5600 && kurz.readUInt32LE(40) === kurz.length - 44, laenge(kurz));
  pruefe("Zu Kurzes bleibt ganz", laenge(pruefung.ohneRand(wav(1))) === 1);

  const lauf = async (texte, ereignis) => {
    const gehoert = []; let geweckt = 0; let abgelehnt = 0; const kontexte = new Set();
    const p = pruefung.erstellen({
      transkribieren: async (ton, { kontext }) => { gehoert.push(laenge(ton)); kontexte.add(kontext); const t = texte.shift(); if (t instanceof Error) throw t; return { text: t }; },
      gewecktMit: async () => { geweckt += 1; }, abgelehnt: () => { abgelehnt += 1; }
    });
    await p.pruefen({ audio: wav(3.2).toString("base64"), ...ereignis });
    return { gehoert, geweckt, abgelehnt, kontexte };
  };
  const ja = await lauf(["Hey Elfix, öffne", "Ja. Hey Elfix, öffne Bleach", "Ja. Hey Netflix, öffne Bleach"], { fenster: true, ab: 5 });
  pruefe("Steht der Name im Fenster und in der Gegenprobe: geweckt", ja.geweckt === 1 && ja.gehoert.length === 3 && ja.kontexte.size === 2 && ja.gehoert[0] < ja.gehoert[1]);
  const felix = await lauf(["Elfix, komm sofort her!", "Herr Felix, komm sofort her!"], { fenster: true, ab: 5 });
  pruefe("\"Herr Felix\" weckt nicht (gemessen)", felix.geweckt === 0 && felix.abgelehnt === 1);
  // Wer den Namen erwartet, hoert ihn: die dritte Pruefung kennt ihn nicht (30.12.2026).
  const erwartet = await lauf(["Elfix, komm sofort her!", "Elfix, komm sofort her!", "Felix, komm sofort her!"], { fenster: true, ab: 5 });
  pruefe("Steht der Name nur mit Hinweis da, weckt nichts", erwartet.geweckt === 0 && erwartet.abgelehnt === 1);
  pruefe("Echte Weckrufe klingen auch ohne Hinweis so", ["Hey Elfex.", "Hey Netflix, öffne Black Clover.", "Helix.", "Help fix.", "Hey Alex.", "Herr L fix, überspring das Intro.", "Netflix, mach weiter", "Hilfiks macht Vollbild"].every(pruefung.klingtNachElfix));
  pruefe("Gerede nicht", ["Felix, komm sofort her!", "Elmos.", "Ah, 15 Minuten Aufwand für sechs Stunden ist ganz okay.", "Alex war gestern hier.", "Ganz ruhig. Alles ist gut.", "Wir gucken das bei Netflix weiter.", ""].every((t) => !pruefung.klingtNachElfix(t)),
    ["Felix, komm sofort her!", "Elmos.", "Alex war gestern hier.", "Wir gucken das bei Netflix weiter."].filter(pruefung.klingtNachElfix).join("|"));
  const nein = await lauf(["Wir müssen los."], { fenster: true, ab: 5 });
  pruefe("Gewoehnlicher Dialog kostet nur eine Pruefung", nein.gehoert.length === 1 && nein.geweckt === 0);
  pruefe("\"Hey, Netflix hat die Serie abgesetzt\" weckt nicht", !pruefung.istGeweckt("Hey, Netflix hat die Serie abgesetzt."));
  pruefe("Verhoerer des Namens wecken", ["Hey Elfix.", "Hey Elfex, Pause", "Hellfix, mach lauter", "Ok Elfiks"].every(pruefung.istGeweckt));
  const kaputt = await lauf([new Error("weg")], { fenster: true, ab: 5 });
  pruefe("Ein Fehler der Erkennung weckt nicht", kaputt.geweckt === 0 && kaputt.abgelehnt === 1);

  // Kommt die Erkennung nicht nach, zaehlt das Neueste.
  let frei; const geprueft = [];
  const langsam = pruefung.erstellen({ transkribieren: () => new Promise((ok) => { frei = () => ok({ text: "nichts" }); }), gewecktMit: () => {}, abgelehnt: (e) => geprueft.push(e.ab) });
  const audio = wav(3.2).toString("base64");
  const fertig = langsam.pruefen({ audio, fenster: true, ab: 1 });
  for (const ab of [2, 3, 4, 5]) langsam.pruefen({ audio, fenster: true, ab });
  for (let i = 0; i < 6; i += 1) { frei(); await new Promise((ok) => setImmediate(ok)); }
  await fertig;
  pruefe("Kein Stau: alte Fenster fallen weg", geprueft.join() === "1,4,5", geprueft.join());

  const vosk = (text) => pruefung.erstellen({ transkribieren: async () => { if (!text) throw new Error("weg"); return { text }; }, gewecktMit: () => {} }).bestaetigen(audio);
  pruefe("Vosk weckte mit \"um elf fix\": die genaue Erkennung widerspricht", (await vosk("Er hat um elf fix alles fertig gemacht")) === false);
  pruefe("Ist sie nicht erreichbar, gilt Vosk", (await vosk("")) === true);

  const viele = Array.from({ length: 40 }, (_, i) => `Titel ${i}`);
  const k = pruefung.befehlKontext(viele, true);
  pruefe("Der Hinweis fuer den Befehl nennt App, Weckwort und 25 Titel", /Elfix, er beginnt mit "Hey Elfix"/.test(k) && k.includes("Titel 24") && !k.includes("Titel 25"));
  pruefe("Ohne Weckwort in der Aufnahme steht es nicht im Hinweis", !/beginnt/.test(pruefung.befehlKontext([], false)));

  pruefe("Ein zurueckgegebener Hinweis faellt auf, ein Befehl nicht", pruefung.hinweisEcho('Er beginnt mit "Hey Elfix"') && !pruefung.hinweisEcho("öffne Bleach auf Deutsch"));

  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})();
