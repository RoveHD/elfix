"use strict";
// Die natuerliche Stimme (src/ki-stimme.js) ohne Netz und ohne piper.exe: ein
// nachgebauter Prozess beantwortet jede JSON-Zeile wie piper (WAV schreiben,
// Pfad auf stdout). Geprueft wird das Protokoll drumherum. Den echten Lauf
// (Thorsten, 0,2-0,9 s je Satz) beschreibt docs/hey-elfix-ki.md.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { EventEmitter } = require("events");
const { PassThrough } = require("stream");
const stimme = require("../src/ki-stimme");

const pruefungen = [];
const pruefe = (n, b, d) => { pruefungen.push(Boolean(b)); console.log(`${b ? "OK  " : "FAIL"}  ${n}${d !== undefined && !b ? "   -> " + d : ""}`); };

pruefe("Zeilenumbrueche teilen keinen Satz", stimme.textFuerPiper("Mir geht's gut!\nUnd dir?\r\n") === "Mir geht's gut! Und dir?");
pruefe("Archiv: nur piper/... wird ausgepackt", stimme.archivPfad("piper/espeak-ng-data/de_dict") === "espeak-ng-data/de_dict"
  && stimme.archivPfad("piper/piper.exe") === "piper.exe");
pruefe("Archiv: kein Ausbruch", stimme.archivPfad("piper/../../boese.exe") === null && stimme.archivPfad("anders/x") === null
  && stimme.archivPfad("piper/C:/x") === null);

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "elfix-kistimme-"));
const starts = [];
const zeilen = [];
let verweigern = false;
function attrappe(exe, argumente) {
  const kind = new EventEmitter();
  kind.stdin = new PassThrough();
  kind.stdout = new PassThrough();
  kind.stderr = new PassThrough();
  kind.kill = () => { kind.emit("exit", 1); };
  starts.push(argumente);
  let rest = "";
  kind.stdin.on("data", (teil) => {
    rest += teil.toString("utf8");
    let ende;
    while ((ende = rest.indexOf("\n")) >= 0) {
      const zeile = JSON.parse(rest.slice(0, ende));
      rest = rest.slice(ende + 1);
      zeilen.push(zeile);
      if (verweigern) { kind.stderr.write("[error] kaputt\n"); kind.emit("exit", 1); return; }
      const wav = Buffer.alloc(44 + zeile.text.length * 100);
      wav.write("RIFF");
      setTimeout(() => { fs.writeFileSync(zeile.output_file, wav); kind.stdout.write(`${zeile.output_file}\n`); }, 5);
    }
  });
  return kind;
}

(async () => {
  const s = stimme.erstellen({ verzeichnis: ordner, abrufen: async () => new Response("", { status: 404 }), starten: attrappe, ruheMs: 60000 });
  pruefe("Ohne Dateien nicht bereit, sprechen scheitert sauber", !s.zustand().bereit
    && await s.sprechen("Hallo").then(() => false, (e) => /nicht geladen/.test(e.message)));
  // Dateien in der richtigen Groesse (duenn angelegt) und eine Laufzeit.
  const laufzeit = path.join(ordner, `piper-${stimme.STIMME_LAUFZEIT.version}`);
  fs.mkdirSync(path.join(laufzeit, "espeak-ng-data"), { recursive: true });
  fs.writeFileSync(path.join(laufzeit, "piper.exe"), "");
  for (const d of stimme.STIMMEN["thorsten-high"].dateien) {
    fs.writeFileSync(path.join(ordner, d.datei), "");
    fs.truncateSync(path.join(ordner, d.datei), d.groesse);
  }
  pruefe("Mit Laufzeit und Stimme bereit", s.zustand().bereit === true);

  const eins = await s.sprechen("Öffne Bleach.", { tempo: 1.1 });
  pruefe("Ein Satz kommt als WAV zurueck", eins.slice(0, 4).toString() === "RIFF" && eins.length === 44 + 13 * 100);
  pruefe("Dauerprozess mit JSON-Eingabe und Tempo", starts.length === 1 && starts[0].includes("--json-input")
    && starts[0][starts[0].indexOf("--length_scale") + 1] === (1 / 1.1).toFixed(3));
  await s.sprechen("Leiser.");
  pruefe("Der zweite Satz nutzt denselben Prozess", starts.length === 1);
  const [a, b] = await Promise.all([s.sprechen("Eins."), s.sprechen("Zwei, drei, vier.")]);
  pruefe("Gleichzeitige Saetze in der richtigen Reihenfolge", a.length === 44 + 5 * 100 && b.length === 44 + 17 * 100);
  await s.sprechen("Mir geht's gut!\nUnd dir?");
  pruefe("Mehrzeilige Antwort ist eine Zeile fuer piper", zeilen.at(-1).text === "Mir geht's gut! Und dir?");
  await s.sprechen("Schneller.", { tempo: 1.5 });
  pruefe("Anderes Tempo startet neu", starts.length === 2);
  pruefe("Keine WAV bleibt liegen", fs.readdirSync(path.join(ordner, "ausgabe")).length === 0);
  verweigern = true;
  const fehler = await s.sprechen("Kaputt.", { tempo: 1.5 }).then(() => "", (e) => e.message);
  pruefe("Stirbt piper, scheitert der Satz mit seiner Meldung", /kaputt/.test(fehler), fehler);
  verweigern = false;
  const danach = await s.sprechen("Wieder da.", { tempo: 1.5 }).then(() => true, () => false);
  pruefe("Danach startet piper neu", danach && starts.length === 3, `${danach} starts=${starts.length}`);
  await s.loeschen();
  pruefe("Loeschen entfernt Laufzeit und Stimme", !s.zustand().laufzeit && !s.zustand().stimme);
  s.beenden();
  fs.rmSync(ordner, { recursive: true, force: true });

  const ok = pruefungen.filter(Boolean).length;
  console.log(`\n${ok}/${pruefungen.length} bestanden`);
  process.exit(ok === pruefungen.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
