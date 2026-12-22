"use strict";

// npm audit mit ausdruecklich begruendeten Ausnahmen.
//
// Release und Abhaengigkeitspruefung brechen bei jeder Meldung ab. Eine
// Ausnahme gibt es nur fuer eine Meldung, fuer die keine reparierte Fassung
// existiert und deren Angriffsweg ELFIX nicht trifft. Sie gilt nur bis zu
// ihrem Datum und nur, solange jede betroffene Paketkette allein auf sie
// zurueckgeht. Jede andere Meldung - auch eine zweite im selben Paket - laesst
// die Pruefung weiter scheitern.
const { execFileSync } = require("node:child_process");

const AUSNAHMEN = {
  // sprintf-js <= 1.1.3: Dienstverweigerung ueber unbegrenzte Genauigkeit im
  // Formatstring. 1.1.3 ist die neueste Fassung, eine reparierte gibt es nicht.
  // Die Formatstrings stammen hier nur aus festem Code (AdGuard-Regelparser,
  // argparse, roarr beim Electron-Download), nie aus fremden Eingaben.
  "GHSA-hp3w-g68c-fv3c": { bis: "2026-12-31", paket: "sprintf-js" },
  // zod < 4.6.6: Speichererschoepfung beim Pruefen uebergrosser Zeichenketten
  // mit Laengenbegrenzung. Eine reparierte Fassung gibt es, sie ist hier aber
  // nicht zu erreichen: @adguard/tsurlfilter nagelt zod fest, auch in seiner
  // neuesten Fassung (6.0.4 verlangt genau 3.24.4). Was npm als "fix"
  // vorschlaegt, ist ein Ruecksprung auf tsurlfilter 1.0.81 - fuenf
  // Hauptfassungen zurueck, also keine Reparatur, sondern ein anderer
  // Adblocker. Der Weg dorthin fuehrt durch den Regelparser (agtree) und damit
  // ueber die Filterlisten der eingestellten Quellen; getroffen wuerde der
  // eigene Speicher beim Einlesen einer absichtlich entarteten Liste.
  "GHSA-mrhx-c7xc-m3w5": { bis: "2027-03-31", paket: "zod" },
  // minimatch >= 7 < 11.0.1: Dienstverweigerung ueber aufgeblaehte Glob-Teile.
  // Auch hier existiert eine reparierte Fassung (11.0.1), und auch hier nimmt
  // sie niemand: app-builder-lib verlangt bis heute ^10.2.5 und
  // @electron/universal ^9.0.3 - in electron-builder 26.18.0 ebenso wie in der
  // hier verwendeten. minimatch laeuft in dieser Kette nur beim Bauen, ueber
  // die Dateimuster unserer eigenen Konfiguration; zur Laufzeit ist es nicht
  // dabei.
  "GHSA-g3hv-75wg-m249": { bis: "2027-03-31", paket: "minimatch" },
  // minimatch >= 7.4.0 <= 11.0.7: minimatch.escape() liefert ein Muster, das
  // mehr oder weniger trifft als der woertliche Text. Repariert in 11.0.8 -
  // unerreichbar aus denselben Gruenden wie oben (^10.2.5 bzw. ^9.0.3).
  // Getroffen wird nur, wer escape() aufruft; in app-builder-lib (fileMatcher)
  // und @electron/universal steht das nirgends (geprueft 2026-12-02), dort
  // laufen nur Minimatch/minimatch() ueber unsere eigenen Dateimuster.
  "GHSA-c859-jr93-m5j4": { bis: "2027-03-31", paket: "minimatch" },
  // glob <= 14.0.5: ein absolutes `ignore`-Muster greift nicht, wenn root/cwd
  // geschweifte Klammern enthaelt. Repariert erst in 14.0.6, eine reparierte
  // 7er-Fassung gibt es nicht; @electron/asar 3.4.1 und rimraf 2 (ueber temp
  // in electron-winstaller) verlangen ^7. Ein Override auf 14 ginge nicht:
  // beide rufen glob mit Rueckruf auf. Getroffen wird nur, wer `ignore`
  // setzt: electron-builder nutzt von asar nur createPackageFromStreams und
  // statFile (nicht das glob-basierte crawl), rimraf ruft glob mit
  // {nosort, silent} auf (geprueft 2026-12-05). Nur beim Bauen dabei.
  "GHSA-c6wh-w8c3-cv3g": { bis: "2027-03-31", paket: "glob" }
};
// tar (18 Meldungen bis 8.0.4) steht nicht hier: app-builder-lib und node-gyp
// verlangen ^7.5.7, eine reparierte 7er-Fassung gibt es nicht. package.json
// ueberschreibt tar deshalb auf 8.0.5 - die Aufrufe dort (create mit gzip,
// extract mit strip) sind in 8 unveraendert und per require ladbar.
// semver >= 7.0.0 < 7.8.6 (GHSA-rfgr-cjwv-66j6, ReDoS beim Lesen von
// Versionsbereichen) steht ebenfalls nicht hier: 7.8.6 ist repariert und
// innerhalb von ^7 verträglich - package.json hebt nur die 7er-Linie an
// ("semver@^7.0.0"); die 5er/6er anderer Pakete sind nicht betroffen
// (16.12.2026, liess den Release 2.1.27 scheitern).
// plist < 5.0.1 (GHSA-rwwr-mcmf-whxp, Rekursion im Leser fuer binaere Listen)
// ebenso: package.json hebt plist auf 5.2.2 und dessen @xmldom/xmldom auf
// 0.9.12. Beides nutzt electron-builder nur fuer macOS-Bauten; plist 5 ist
// ESM und per require ladbar ab Node 22.12 (22.12.2026).

function bericht() {
  try {
    return execFileSync("npm", ["audit", "--json"], { encoding: "utf8", shell: process.platform === "win32" });
  } catch (fehler) {
    // npm audit endet mit Code 1, sobald es etwas meldet; die Ausgabe gilt trotzdem.
    if (fehler.stdout) return fehler.stdout;
    throw fehler;
  }
}

function pruefen(daten, heute = new Date()) {
  const verwundbar = daten.vulnerabilities || {};
  const fehler = [];
  const genutzt = new Set();
  // Schlecht ist ein Paket mit einer nicht entschuldigten eigenen Meldung -
  // und alles, was ueber ein schlechtes Paket kommt. Ringe in den Ketten
  // (app-builder-lib <-> dmg-builder) bleiben so ohne Wirkung.
  const schlecht = new Set();
  for (const [name, eintrag] of Object.entries(verwundbar)) {
    for (const via of eintrag.via || []) {
      if (typeof via !== "object") continue;
      const id = String(via.url || "").split("/").pop();
      const ausnahme = AUSNAHMEN[id];
      if (!ausnahme || ausnahme.paket !== name) { schlecht.add(name); continue; }
      if (heute > new Date(`${ausnahme.bis}T23:59:59Z`)) {
        fehler.push(`Ausnahme ${id} ist am ${ausnahme.bis} abgelaufen`);
        schlecht.add(name);
        continue;
      }
      genutzt.add(id);
    }
    // Ein Eintrag ohne bekannte Herkunft ist nicht entschuldigt.
    if (!(eintrag.via || []).length) schlecht.add(name);
  }
  let geaendert = true;
  while (geaendert) {
    geaendert = false;
    for (const [name, eintrag] of Object.entries(verwundbar)) {
      if (schlecht.has(name)) continue;
      if ((eintrag.via || []).some((v) => typeof v === "string" && (schlecht.has(v) || !verwundbar[v]))) {
        schlecht.add(name);
        geaendert = true;
      }
    }
  }
  for (const name of schlecht) fehler.push(`${name} (${verwundbar[name].severity})`);
  const erlaubt = Object.keys(verwundbar).filter((name) => !schlecht.has(name));
  return { fehler, genutzt: [...genutzt], erlaubt };
}

if (require.main === module) {
  const ergebnis = pruefen(JSON.parse(bericht()));
  if (ergebnis.fehler.length) {
    console.error("npm audit meldet:\n  " + ergebnis.fehler.join("\n  "));
    process.exit(1);
  }
  for (const id of ergebnis.genutzt) {
    console.log(`Ausnahme ${id} (${AUSNAHMEN[id].paket}, bis ${AUSNAHMEN[id].bis}) deckt: ${ergebnis.erlaubt.join(", ")}`);
  }
  console.log("npm audit: keine weiteren Meldungen");
}

module.exports = { pruefen, AUSNAHMEN };
