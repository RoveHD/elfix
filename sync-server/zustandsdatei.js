"use strict";

/*
 * Die eine Datei des Relays - so geschrieben, dass ein Absturz sie nicht kostet.
 *
 * Bis 2.1.30 schrieb das Relay direkt ueber raeume.json. Ein Stromausfall mitten
 * im Schreiben liess eine halbe Datei zurueck; der naechste Start konnte sie
 * nicht lesen, fing still bei null an und ueberschrieb sie. Raeume, der Stand
 * aller Geraete und jetzt auch die Freundeslisten waeren weg gewesen.
 *
 * Jetzt: Zwischendatei, auf die Platte zwingen, umbenennen. Einmal am Tag bleibt
 * der vorige Stand als .sicherung liegen, und eine unlesbare Datei wird zur
 * Seite gelegt statt ueberschrieben.
 */

const fs = require("fs");

const SICHERUNG_ABSTAND_MS = 24 * 60 * 60 * 1000;

function lesen(datei) {
  return JSON.parse(fs.readFileSync(datei, "utf8"));
}

/** Der gespeicherte Zustand oder null, wenn es (noch) keinen gibt. */
function zustandDateiLesen(datei) {
  try {
    return lesen(datei);
  } catch (fehler) {
    if (fehler?.code === "ENOENT" && !fs.existsSync(`${datei}.sicherung`)) return null;
    if (fehler?.code !== "ENOENT") {
      const beiseite = `${datei}.defekt-${Date.now()}`;
      try { fs.renameSync(datei, beiseite); } catch { /* bleibt liegen */ }
      console.error(`Ablage nicht lesbar (${fehler.message}) - liegt jetzt als ${beiseite}`);
    }
  }
  try {
    const roh = lesen(`${datei}.sicherung`);
    console.error("Zustand aus der letzten Sicherung geladen.");
    return roh;
  } catch {
    return null;
  }
}

function zustandDateiSchreiben(datei, text) {
  const zwischen = `${datei}.neu`;
  const handle = fs.openSync(zwischen, "w");
  try {
    fs.writeFileSync(handle, text);
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
  try {
    const sicherung = `${datei}.sicherung`;
    const alter = fs.existsSync(sicherung) ? Date.now() - fs.statSync(sicherung).mtimeMs : Infinity;
    if (alter > SICHERUNG_ABSTAND_MS && fs.existsSync(datei)) {
      // Erst daneben, dann umbenennen: auch die Sicherung ist nie halb.
      fs.copyFileSync(datei, `${sicherung}.neu`);
      fs.renameSync(`${sicherung}.neu`, sicherung);
      const jetzt = new Date();
      fs.utimesSync(sicherung, jetzt, jetzt);
    }
  } catch (fehler) {
    console.error("Sicherung der Ablage nicht angelegt:", fehler.message);
  }
  // Unter Windows haelt ein Virenscanner die Datei manchmal kurz fest.
  for (let versuch = 0; ; versuch += 1) {
    try {
      fs.renameSync(zwischen, datei);
      return;
    } catch (fehler) {
      if (versuch >= 5 || !["EPERM", "EBUSY", "EACCES"].includes(fehler?.code)) throw fehler;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * (versuch + 1));
    }
  }
}

module.exports = { zustandDateiLesen, zustandDateiSchreiben, SICHERUNG_ABSTAND_MS };
