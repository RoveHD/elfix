"use strict";

// Das rollende Protokoll (src/protokoll.js): Rotation, Reihenfolge beim Lesen
// und vor allem das Schwaerzen - ein Fehlerbericht darf keine Schluessel tragen.

const fs = require("fs");
const os = require("os");
const path = require("path");
const protokoll = require("../src/protokoll");

const pruefungen = [];
const pruefe = (name, wert, detail = "") => {
  pruefungen.push(Boolean(wert));
  console.log(`${wert ? "OK  " : "FAIL"}  ${name}${!wert && detail ? "   -> " + detail : ""}`);
};

const ablage = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-protokoll-"));
try {
  // --- Schwaerzen -------------------------------------------------------------
  const s = protokoll.schwaerzen;
  pruefe("Das Token einer Hosterkachel wird gekuerzt",
    s("https://aniworld.to/r?t=eyJpdiI6InM5OUlmRmptemJL") === "https://aniworld.to/r?t=<gekürzt>",
    s("https://aniworld.to/r?t=eyJpdiI6InM5OUlmRmptemJL"));
  pruefe("Signaturen einer Stream-Adresse werden gekuerzt, der Rest bleibt",
    s("https://cdn.example/master.m3u8?t=abc&s=123&e=999&f=59053578&q=h")
      === "https://cdn.example/master.m3u8?t=<gekürzt>&s=<gekürzt>&e=<gekürzt>&f=59053578&q=h");
  pruefe("Geraetegeheimnis und Nachweise in JSON werden gekuerzt",
    s('{"deviceSecret":"2C2EMZ7bdj","deviceProof":"abc","name":"Elias"}')
      === '{"deviceSecret":"<gekürzt>","deviceProof":"<gekürzt>","name":"Elias"}');
  pruefe("Zuweisungen und Bearer werden gekuerzt",
    s("TMDB_API_TOKEN=geheim Authorization: Bearer abc.def") === "TMDB_API_TOKEN=<gekürzt> Authorization: Bearer <gekürzt>");
  pruefe("Lange Schluessel im Pfad werden gekuerzt",
    s("https://voe.example/e/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdef/x") === "https://voe.example/e/<gekürzt>/x");
  pruefe("Titel und Folgenadressen bleiben lesbar",
    s("Folge geoeffnet: https://aniworld.to/anime/naruto/staffel-1/episode-3 (Naruto)")
      === "Folge geoeffnet: https://aniworld.to/anime/naruto/staffel-1/episode-3 (Naruto)");

  // --- Schreiben, Rotation, Lesen ---------------------------------------------
  let uhr = new Date(2026, 11, 2, 10, 0, 0, 0);
  const p = protokoll.erstellen({ verzeichnis: ablage, maxBytes: 400, dateien: 3, jetzt: () => uhr });
  for (let i = 0; i < 40; i += 1) {
    uhr = new Date(uhr.getTime() + 1000);
    p.schreiben("info", `Zeile ${String(i).padStart(2, "0")} mit etwas Text`);
  }
  p.sofort();
  const dateien = fs.readdirSync(ablage).sort();
  pruefe("Es entstehen hoechstens drei Dateien", dateien.length <= 3
    && dateien.every((name) => /^protokoll(\.\d)?\.log$/.test(name)), dateien.join(","));
  pruefe("Keine Datei wird viel groesser als die Grenze",
    dateien.every((name) => fs.statSync(path.join(ablage, name)).size <= 400 + 80));
  const inhalt = p.lesen();
  const nummern = [...inhalt.matchAll(/Zeile (\d\d)/g)].map((m) => Number(m[1]));
  pruefe("Gelesen wird die aelteste Zeile zuerst", nummern.every((n, i) => i === 0 || n > nummern[i - 1]),
    nummern.join(","));
  pruefe("Die neueste Zeile ist dabei, die aeltesten sind herausgerollt",
    nummern.at(-1) === 39 && nummern[0] > 0, `${nummern[0]}..${nummern.at(-1)}`);
  pruefe("Jede Zeile traegt Zeit und Stufe", /^2026-12-02 10:00:\d\d\.000 INFO  Zeile/m.test(inhalt));

  // --- Konsole mitschreiben ---------------------------------------------------
  const ablage2 = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-protokoll-"));
  const p2 = protokoll.erstellen({ verzeichnis: ablage2 });
  const gesehen = [];
  const konsole = { log: (...t) => gesehen.push(t.join(" ")), info() {}, warn() {}, error: (...t) => gesehen.push(t.join(" ")) };
  protokoll.konsoleMitschreiben(p2, konsole);
  konsole.log("[ELFIX DIREKT] Quelle", { url: "https://x.example/a?token=zzz" });
  konsole.error(new Error("kaputt"));
  const mitgeschrieben = p2.lesen();
  pruefe("Die Konsole sieht weiterhin alles", gesehen.length === 2);
  pruefe("Mitgeschrieben wird geschwaerzt und mit Stufe",
    mitgeschrieben.includes("INFO  [ELFIX DIREKT] Quelle") && mitgeschrieben.includes("token=<gekürzt>")
    && !mitgeschrieben.includes("zzz") && /ERROR Error: kaputt/.test(mitgeschrieben), mitgeschrieben);
  fs.rmSync(ablage2, { recursive: true, force: true });
} finally {
  fs.rmSync(ablage, { recursive: true, force: true });
}

// Gespraeche, die nicht ELFIX galten (abgelehnte Weckwort-Pruefung), duerfen
// weder geschrieben noch weitergegeben werden - auch alte Zeilen nicht.
{
  const ablage = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-gespraech-"));
  const alt = '2026-12-19 INFO  [ELFIX ERKENNUNG] Zweitpruefung abgelehnt: Vosk "ganz privat" -> "Ganz privat."\n2026-12-19 INFO  bleibt stehen\n';
  fs.writeFileSync(path.join(ablage, "protokoll.log"), alt);
  const p = protokoll.erstellen({ verzeichnis: ablage });
  const n = p.altlastenSchwaerzen();
  p.schreiben("info", 'Zweitpruefung abgelehnt: Vosk "noch privater" -> "x"');
  p.sofort();
  const text = fs.readFileSync(path.join(ablage, "protokoll.log"), "utf8");
  pruefe("Fremde Gespraeche werden geschwaerzt, der Rest bleibt", n === 1 && !/privat/.test(text) && /bleibt stehen/.test(text) && /abgelehnt/.test(text), text);
  pruefe("Auch der Fehlerbericht enthaelt sie nicht", !/privat/.test(protokoll.schwaerzen(alt)));
  fs.rmSync(ablage, { recursive: true, force: true });
}

const fehler = pruefungen.filter((p) => !p).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
