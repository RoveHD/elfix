"use strict";

// "Hey ELFIX" - entschieden von der genauen Erkennung (Qwen3-ASR), nicht von
// Vosk. Gemessen am 22.12.2026 mit 24 echten Aufnahmen des Weckworts:
//   Vosk + Pruefung beinahe passender Saetze   17 von 24, mit Filmdialog  5
//   laufendes Fenster (2,5 s, jede Sekunde)    24 von 24, mit Filmdialog 23
// Das Fenster allein schrieb in Filmdialog aber oefter "Elfix", wo keins war:
// aus "Herr Felix" am Rand abgeschnitten, aus "um elf fix". Deshalb die
// Gegenprobe mit je 0,35 s mehr Ton davor und danach - steht der Name auch
// dann noch da, war er es.
const textModul = require("../shared/sprachsuche-text");

// Nur der Name, keine Titel: mit einer Titelliste plapperte die Erkennung bei
// kurzen Lauten die Liste nach.
const KONTEXT = "Das ist ein Sprachbefehl an die Video-App Elfix.";

/**
 * Der Hinweis fuer den Befehl selbst. Ohne den Namen der App schrieb die
 * Erkennung aus "Hey Elfix" staendig "Netflix" und aus "oeffne Black Clover"
 * einmal "Marvel's Cloak & Dagger"; mit ihm stimmten dieselben 48 Aufnahmen
 * fast alle (22.12.2026). Die Titel als Satz und nur 25: eine blosse
 * Kommaliste gab sie in bis zu 26 % der Faelle statt des Gesagten zurueck.
 */
function befehlKontext(titel = [], mitWeckwort = false) {
  return `Das ist ein Sprachbefehl an die Video-App Elfix${mitWeckwort ? ', er beginnt mit "Hey Elfix"' : ""}.`
    + (titel.length ? ` Vorkommen koennen diese Titel: ${titel.slice(0, 25).join("; ")}.` : "");
}

/** Gibt die Erkennung den Hinweis zurueck statt des Gesagten? */
const hinweisEcho = (text) => /beginnt mit|sprachbefehl|vorkommen k|video-app/i.test(String(text || ""));

const RAND_S = 0.35;
const WARTEN_MAX = 2;

/**
 * "Hey, Netflix hat die Serie abgesetzt" ist Filmdialog: mit dem Namen im
 * Hinweis schreibt die Erkennung das echte Weckwort nie als "Netflix".
 */
const istGeweckt = (text) => textModul.weckwortGenau(String(text || "").replace(/netfl[iy]\S*/gi, "netz"));

// Beide Pruefungen kennen den Namen aus dem Hinweis - und wer ihn erwartet, hoert
// ihn auch: aus "Felix, komm sofort her!" wurde zweimal "Elfix, komm sofort her!",
// und nachts weckten Nebengespraeche. Die dritte hoert deshalb ohne den Namen.
// Sie schreibt ihn dann selten richtig ("Hey Elfex", "Hey Netflix", "Helix"),
// aber aehnlich genug. Gemessen am 30.12.2026 an 121 erkannten Weckrufen: 120
// bleiben, der eine falsche faellt weg.
const KONTEXT_OHNE_NAMEN = "Das ist ein Gespräch zwischen Freunden.";
const ANREDE = /^(?:hey|he|hei|hi|herr|harry|har|hallo|ey)$/;
const NACH_BEFEHL = /\b(?:öffne|open|spiel|start|mach|pause|stopp?|skip|überspring|leiser|lauter|nächste|next|play|such|zeig|schalt|wechsel|spring|was habe|weiter|vollbild|untertitel)/i;
function klingtNachElfix(text) {
  const worte = String(text || "").toLowerCase().split(/[\s,.!?;:]+/).filter(Boolean);
  const laute = (wort) => textModul.koelner(wort);
  for (let i = 0; i < Math.min(5, worte.length); i += 1) {
    // "elfix", "hellfix", "jelfix", auch zerlegt: "help fix", "l fix".
    const gruppen = [1, 2, 3].map((n) => worte.slice(i, i + n).join(""));
    if (gruppen.some((g) => /^\d?5\d?3\d?48/.test(laute(g)))) return true;
    const code = laute(worte[i]);
    const endetWieElfix = code.length <= 6 && /[53]\d*48$/.test(code);
    // "Hey Netflix", "Hey Alex", "Hey Elfi" - mit Anrede davor reicht das Aehnliche.
    if (i > 0 && ANREDE.test(worte[i - 1]) && (endetWieElfix || (code.length <= 6 && /^0?53/.test(code)))) return true;
    // Ohne Anrede nur mit einem Befehl dahinter. "Felix, komm her!" ist keiner.
    if (i < 2 && endetWieElfix && (NACH_BEFEHL.test(worte.slice(i + 1).join(" ")) || (worte.length === 1 && !/^(?:f|v|al)/.test(worte[0])))) return true;
  }
  return false;
}

/** Eine 16-kHz-Mono-WAV ohne die ersten und letzten Sekunden. */
function ohneRand(wav, vorn = RAND_S, hinten = vorn) {
  const a = Math.round(vorn * 16000) * 2;
  const b = Math.round(hinten * 16000) * 2;
  if (wav.length - 44 <= a + b + 16000) return wav;
  const daten = wav.subarray(44 + a, wav.length - b);
  const kopf = Buffer.from(wav.subarray(0, 44));
  kopf.writeUInt32LE(36 + daten.length, 4);
  kopf.writeUInt32LE(daten.length, 40);
  return Buffer.concat([kopf, daten]);
}

/**
 * transkribieren(wav, { frist, kontext }) -> Promise<{ text }>
 * gewecktMit(ereignis, text) - das Weckwort steckt darin.
 * abgelehnt(ereignis, fehler) - ohne Wortlaut: er galt nicht ELFIX.
 */
function erstellen({ transkribieren, gewecktMit, abgelehnt = () => {} }) {
  let laeuft = false;
  const schlange = [];

  async function istWeckwort(ereignis) {
    const wav = Buffer.from(ereignis.audio, "base64");
    const hoeren = async (ton) => String((await transkribieren(ton, { frist: 3000, kontext: KONTEXT }))?.text || "");
    if (!ereignis.fenster) {
      const text = await hoeren(wav);
      return istGeweckt(text) ? text : "";
    }
    if (!istGeweckt(await hoeren(ohneRand(wav)))) return "";
    const text = await hoeren(wav);
    if (!istGeweckt(text)) return "";
    return klingtNachElfix((await transkribieren(wav, { frist: 3000, kontext: KONTEXT_OHNE_NAMEN }))?.text) ? text : "";
  }

  async function abarbeiten() {
    if (laeuft) return;
    laeuft = true;
    try {
      while (schlange.length) {
        const ereignis = schlange.shift();
        try {
          const text = await istWeckwort(ereignis);
          if (text) { schlange.length = 0; await gewecktMit(ereignis, text); } else abgelehnt(ereignis);
        } catch (fehler) { abgelehnt(ereignis, fehler); }
      }
    } finally { laeuft = false; }
  }

  return {
    /**
     * Vosk meint, das Weckwort gehoert zu haben: stimmt das? "Er hat um elf fix
     * alles fertig gemacht" weckte sonst. Ist die Erkennung nicht erreichbar,
     * gilt Vosk.
     */
    async bestaetigen(audio) {
      try {
        const wav = Buffer.from(audio, "base64");
        const kopf = wav.length > 44 + 3.2 * 32000 ? ohneRand(wav, 0, (wav.length - 44) / 32000 - 3.2) : wav;
        const { text } = await transkribieren(kopf, { frist: 1500, kontext: KONTEXT });
        if (!istGeweckt(text)) return false;
        return klingtNachElfix((await transkribieren(kopf, { frist: 1500, kontext: KONTEXT_OHNE_NAMEN }))?.text);
      } catch { return true; }
    },
    /** Kommt die Erkennung nicht nach, zaehlt das Neueste. */
    pruefen(ereignis) {
      schlange.push(ereignis);
      while (schlange.length > WARTEN_MAX) schlange.shift();
      return abarbeiten();
    }
  };
}

module.exports = { erstellen, ohneRand, befehlKontext, hinweisEcho, istGeweckt, klingtNachElfix, KONTEXT };
