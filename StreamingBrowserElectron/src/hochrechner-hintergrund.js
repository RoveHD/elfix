"use strict";

/*
 * Der Hochrechner fuer den Fernseher, wenn ELFIX zu ist.
 *
 * "dass es zugeht, aber ein Service offen bleibt, der sich mit dem Fernseher
 * verbindet" (30.12.2026). Bis 2.1.34 blieb dafuer ganz ELFIX im Infobereich:
 * Fenster, Oberflaeche und Grafikprozess, nur unsichtbar. Der Hochrechner selbst
 * braucht davon nichts. Er laeuft hier als einzelner Prozess derselben ELFIX.exe
 * im Node-Modus - dieselbe Datei, damit die Firewall-Freigabe weiter gilt und
 * nichts Zweites installiert werden muss.
 *
 * Es rechnet immer nur einer: ELFIX oder dieser Dienst. Beide sprechen ueber eine
 * benannte Leitung, die zugleich die Sperre gegen einen zweiten Dienst ist.
 * Schaut der Fernseher gerade, wartet der Wechsel, bis er fertig ist.
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { spawn } = require("node:child_process");

const AUFTRAG = "dienst.json";
const VERSUCHE_S = [2, 3, 5, 10, 30];
const HOECHSTENS_VERSUCHE = 30;
const LOG_GRENZE = 512 * 1024;

/** Je Ablage eine eigene Leitung: eine Testinstanz spricht nie mit dem echten Dienst. */
function leitung(ordner) {
  const kennung = crypto.createHash("sha256").update(path.resolve(ordner).toLowerCase()).digest("hex").slice(0, 20);
  return process.platform === "win32" ? `\\\\.\\pipe\\elfix-hochrechner-${kennung}` : path.join(ordner, "dienst.sock");
}

/** Was der Dienst wissen muss. Ohne Auftrag (Hintergrund aus) startet er nicht. */
function auftragSchreiben(ordner, auftrag) {
  const datei = path.join(ordner, AUFTRAG);
  if (!auftrag) { fs.rmSync(datei, { force: true }); return; }
  fs.mkdirSync(ordner, { recursive: true });
  fs.writeFileSync(`${datei}.neu`, JSON.stringify(auftrag));
  fs.renameSync(`${datei}.neu`, datei);
}

function auftragLesen(ordner) {
  try {
    const roh = JSON.parse(fs.readFileSync(path.join(ordner, AUFTRAG), "utf8"));
    const zugaenge = (Array.isArray(roh.zugaenge) ? roh.zugaenge : []).filter((z) => typeof z === "string" && z);
    return zugaenge.length ? { zugaenge, verfahren: roh.verfahren || {} } : null;
  } catch { return null; }
}

/** Den Dienst abgeloest starten: er ueberlebt das Ende von ELFIX. */
function starten(ordner, { programm = process.execPath } = {}) {
  if (!auftragLesen(ordner)) return false;
  const kind = spawn(programm, [__filename, ordner], { cwd: ordner, detached: true, stdio: "ignore", windowsHide: true,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
  kind.on("error", () => {});
  kind.unref();
  return Boolean(kind.pid);
}

/** Eine Frage an den laufenden Dienst; null, wenn keiner da ist. */
function fragen(ordner, befehl, frist = 3000) {
  return new Promise((fertig) => {
    let text = "";
    const ende = (wert) => { clearTimeout(uhr); verbindung.destroy(); fertig(wert); };
    const verbindung = net.connect(leitung(ordner), () => verbindung.write(`${befehl}\n`));
    const uhr = setTimeout(() => ende(null), frist);
    verbindung.setEncoding("utf8");
    verbindung.on("data", (d) => {
      text += d;
      if (!text.includes("\n")) return;
      try { ende(JSON.parse(text)); } catch { ende(null); }
    });
    verbindung.on("error", () => ende(null));
    verbindung.on("close", () => ende(null));
  });
}

/**
 * ELFIX ist wieder da und will selbst rechnen.
 * @returns true: der Platz ist frei. false: der Fernseher schaut gerade darueber.
 */
async function abloesen(ordner) {
  const antwort = await fragen(ordner, "ende");
  if (!antwort) return true;
  if (antwort.besetzt) return false;
  // Die Leitung schliesst als Letztes: ist sie weg, sind auch die Ports frei.
  for (let i = 0; i < 50 && await fragen(ordner, "stand", 500); i += 1) await new Promise((f) => { setTimeout(f, 100); });
  return true;
}

/** Der Dienst selbst. */
async function laufen(ordner, { Klasse = require("./hochrechner-dienst").Hochrechner, beenden = (code) => process.exit(code), versuche = VERSUCHE_S } = {}) {
  const auftrag = auftragLesen(ordner);
  if (!auftrag) return beenden(0);
  const logdatei = path.join(ordner, "dienst.log");
  const log = (text) => {
    try {
      if (fs.existsSync(logdatei) && fs.statSync(logdatei).size > LOG_GRENZE) fs.renameSync(logdatei, `${logdatei}.alt`);
      fs.appendFileSync(logdatei, `${new Date().toISOString()} ${text}\n`);
    } catch { /* ohne Protokoll weiter */ }
  };
  const dienst = new Klasse({ ordner, zugang: () => auftrag.zugaenge, log, programm: "" });
  let schluss = false;
  const wecken = { uhr: null, los: () => {} };
  const server = net.createServer((verbindung) => {
    verbindung.setEncoding("utf8");
    verbindung.on("error", () => {});
    let text = "";
    verbindung.on("data", async (d) => {
      text += d;
      if (!text.includes("\n")) return;
      const befehl = text.trim(); text = "";
      const sitzungen = dienst.sitzungen.size;
      const besetzt = sitzungen > 0;
      verbindung.end(`${JSON.stringify({ besetzt, sitzungen, zustand: dienst.status().zustand, pid: process.pid })}\n`);
      if (befehl !== "ende" || besetzt || schluss) return;
      schluss = true;
      log("ELFIX uebernimmt - Dienst endet");
      clearTimeout(wecken.uhr); wecken.los();
      await dienst.ausschalten().catch(() => {});
      server.close();
      beenden(0);
    });
  });
  const allein = await new Promise((fertig) => {
    server.once("error", () => fertig(false));
    server.listen(leitung(ordner), () => fertig(true));
  });
  if (!allein) return beenden(0);
  log(`Dienst gestartet (PID ${process.pid})`);
  await dienst.verfahrenSetzen(auftrag.verfahren);
  // Das endende ELFIX haelt den Port noch einen Augenblick, und kurz nach der
  // Windows-Anmeldung ist der Grafiktreiber manchmal noch nicht so weit.
  for (let i = 0; !schluss; i += 1) {
    if ((await dienst.einschalten()).zustand === "bereit") break;
    if (schluss) break;
    if (i + 1 >= HOECHSTENS_VERSUCHE) { log("Aufgegeben"); server.close(); return beenden(1); }
    await new Promise((los) => { wecken.los = los; wecken.uhr = setTimeout(los, 1000 * (versuche[i] ?? 60)); });
  }
  // Kam "ende" mitten im Einschalten, steht der Server erst jetzt.
  if (schluss) await dienst.ausschalten().catch(() => {});
  return dienst;
}

module.exports = { leitung, auftragSchreiben, auftragLesen, starten, fragen, abloesen, laufen };

if (require.main === module) {
  const ordner = process.argv[2];
  if (!ordner) process.exit(2);
  const notiz = (fehler) => {
    try { fs.appendFileSync(path.join(ordner, "dienst.log"), `${new Date().toISOString()} Fehler: ${fehler?.stack || fehler}\n`); } catch { /* nichts zu machen */ }
  };
  process.on("uncaughtException", notiz);
  process.on("unhandledRejection", notiz);
  laufen(ordner);
}
