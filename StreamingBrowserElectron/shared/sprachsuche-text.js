"use strict";

// Was aus gesprochenem Text eine Suchanfrage macht - am Desktop und, als
// Zwilling in SprachSuche.java, auf Android.
//
// Die Spracherkennung liefert Woerter, wie sie gehoert wurden: klein, ohne
// Satzzeichen, und "Elfix" kennt sie nicht. Das Weckwort wird deshalb an den
// Schreibweisen erkannt, die eine deutsche Erkennung daraus macht ("elf fix",
// "elf ix", "helfix" ...). Damit ein Satz im Film nicht staendig die Suche
// oeffnet, braucht es davor eine Anrede ("hey", "hallo", "okay") - oder es
// steht ganz am Anfang des Gesagten.
//
// Seit es die Erkennung auch auf Englisch, Franzoesisch, Spanisch und
// Italienisch gibt, stehen deren Anreden ("hi", "salut", "oye", "ehi") und
// Verhoerer ("health fix", "elle fixe") mit drin. Die nicht-deutschen
// Verhoerer sind vermutet, nicht an einer echten Aufnahme gemessen.
(function sprachsucheTextUmd(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ELFIX_SPRACHSUCHE_TEXT = api;
}(globalThis, function createSprachsucheText() {
  const KERN = "elf\\s*fix(?:e|es)?|elf\\s*ix|elf\\s*vix|elf\\s*ficks|elf\\s*fisch|elfi[sx]?|helf\\s*fix|helf\\s*ix|hell\\s*fix|el\\s*fixe?"
    + "|elf\\s*(?:ex|eggs|fixed)|elfics";
  // Nur mit Anrede: "elle fixe" ist ein ganz gewoehnlicher franzoesischer
  // Satzanfang, "health fix" ein englischer.
  const NAME = `(?:${KERN}|health\\s*fix|elle\\s*fixe?|el\\s*fis)`;
  // "herr"/"hier": so kommt ein "Hey" beim deutschen Modell oft an (gemessen).
  const ANREDE = "(?:hey|hei|hej|hay|he|hé|hi|ey|eh|hallo|okay|ok|o\\s*k|herr|hier|salut|dis|oye|hola|ehi|ciao)";
  // Zwischen Anrede und Name darf eine kurze Silbe stehen ("herr wie elf fix").
  const MIT_ANREDE = new RegExp(`(?:^|\\s)${ANREDE}\\s+(?:\\S{1,4}\\s+)?${NAME}(?=\\s|$)`, "u");
  const AM_ANFANG = new RegExp(`^(?:${KERN})(?=\\s|$)`, "u");
  // Gemessen am 10.12.2026 mit dem echten deutschen Modell (vosk-model-small-
  // de-0.15) und sechs Windows-Stimmen: "Hey Elfix" kommt meist als "herr wie
  // l fix", "herr ihr l fix", "die l fix", "o k l fix" an - der Name wird zum
  // Buchstaben L, die Anrede zu irgendeiner kurzen Silbe. Nach dem alten
  // Muster weckte davon kein einziger Satz (0 von 28). "l fix" schreibt die
  // Erkennung sonst nie, es reicht deshalb mit bis zu zwei kurzen Woertern
  // davor. "fix" allein ist ein gewoehnliches Wort ("mach mal fix") und zaehlt
  // nur direkt nach einer klaren Anrede ("hey fix", "okay fix").
  const L_FIX = /(?:^|\s)(?:\S{1,6}\s+){0,2}l\s*fix(?=\s|$)/u;
  const NUR_FIX = /(?:^|\s)(?:hey|hallo|okay|ok|o\s*k)\s+fix(?=\s|$)/u;
  // Gemessen am 15.12.2026 (Hedda, schneller gesprochen): 17 von 17 Mal
  // "herr wie ein fix ..."; das englische Modell schreibt 12 von 12 Mal
  // "hey i'll fix ...". Beide nur nach einer Anrede - und "i'll fix" nicht vor
  // "it", "that" ...: "Hey, I'll fix it" sagt in Filmen jemand anderes.
  const EIN_FIX = new RegExp(`(?:^|\\s)${ANREDE}\\s+(?:\\S{1,4}\\s+)?ein\\s+fix(?=\\s|$)`, "u");
  const ILL_FIX = /(?:^|\s)(?:hey|hi|okay|ok)\s+i\s*ll\s+fix(?!\s+(?:it|that|this|them|him|her|you|everything|the|a|my|your|his|our)\b)(?=\s|$)/u;

  function normal(text) {
    return String(text || "").toLocaleLowerCase("de")
      .replace(/[.,!?;:"„“”'’]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  // Empfindlichkeit (Einstellung "Hey ELFIX"):
  //   niedrig - nur mit Anrede ("hey elfix", "herr wie l fix"): weniger
  //             Fehlausloesungen durch Filme, dafuer muss man deutlich sprechen.
  //   normal  - wie gemessen (57 von 64 TTS-Saetzen, siehe oben).
  //   hoch    - auch "elf fix"/"l fix" mitten im Satz und weitere Anreden.
  const L_FIX_ANREDE = new RegExp(`(?:^|\\s)${ANREDE}\\s+(?:\\S{1,4}\\s+)?l\\s*fix(?=\\s|$)`, "u");
  const HOCH = /(?:^|\s)(?:\S+\s+){0,3}(?:elf|l|el)\s*(?:fix|vix|fiks|fisch)(?=\s|$)|(?:^|\s)(?:hey|he|hi|ey|herr|hallo|okay|ok|hier|die)\s+(?:\S{1,4}\s+)?fix(?=\s|$)/u;

  function weckTreffer(satz, empfindlichkeit = "normal") {
    if (empfindlichkeit === "niedrig") {
      return MIT_ANREDE.exec(satz) || AM_ANFANG.exec(satz) || L_FIX_ANREDE.exec(satz) || EIN_FIX.exec(satz) || ILL_FIX.exec(satz);
    }
    const normalTreffer = MIT_ANREDE.exec(satz) || AM_ANFANG.exec(satz) || L_FIX.exec(satz) || NUR_FIX.exec(satz)
      || EIN_FIX.exec(satz) || ILL_FIX.exec(satz);
    if (normalTreffer || empfindlichkeit !== "hoch") return normalTreffer;
    return HOCH.exec(satz);
  }

  /**
   * Steht das Weckwort im Gesagten? `rest` ist, was danach kam - bei
   * "hey elfix avatar" also gleich die Suche.
   */
  function weckwort(text, { empfindlichkeit = "normal" } = {}) {
    const satz = normal(text);
    const treffer = weckTreffer(satz, empfindlichkeit);
    if (!treffer) return { erkannt: false, rest: "", roh: "" };
    // roh: das Gesagte nach dem Weckwort, unbereinigt - daraus liest der
    // Sprachassistent Befehle ("spiel weiter" ist kein Titel "weiter").
    const roh = satz.slice(treffer.index + treffer[0].length).trim();
    return { erkannt: true, rest: bereinigen(roh), roh };
  }

  // Was vor dem Titel steht, wenn man mit einer App spricht.
  const VORNE = [
    /^(?:bitte\s+)?(?:such(?:e)?|finde?|zeig(?:e)?|oeffne|öffne|spiel(?:e)?|starte?|schau(?:e)?|guck(?:e)?)(?:\s+(?:mal|bitte|mir|uns))*(?:\s+(?:nach|die|den|das|der|serie|film|anime))*\s+/u,
    /^ich\s+(?:will|möchte|moechte|würde\s+gern|wuerde\s+gern)(?:\s+(?:gern|gerne))?\s+/u,
    /^(?:die\s+)?(?:serie|film|anime)\s+/u
  ];
  const HINTEN = /\s+(?:suchen|anschauen|schauen|sehen|gucken|abspielen|spielen|anzeigen|starten|bitte|finden|ab)$/u;

  /** Aus dem Gesagten die Anfrage: Weckwort und Befehlswoerter weg. */
  function bereinigen(text) {
    let satz = normal(text);
    const weck = weckTreffer(satz);
    if (weck && weck.index === 0) satz = satz.slice(weck[0].length).trim();
    for (let runde = 0; runde < 3; runde += 1) {
      const vorher = satz;
      for (const muster of VORNE) satz = satz.replace(muster, "");
      satz = satz.replace(HINTEN, "").trim();
      if (satz === vorher) break;
    }
    return satz;
  }

  /**
   * Das Weckwort vorn aus einem genau erkannten Satz nehmen. Qwen3-ASR
   * schreibt "Hey Elfix" als "Harry Elphicks", "Herr Elfiks", "Hierflix" ...
   * (gemessen 15.12.2026) - gesucht wird deshalb in den ersten vier Woertern
   * nach einem, das wie der Name klingt, und alles bis dahin faellt weg.
   * Findet sich keins, bleibt der Satz, wie er ist.
   */
  function weckwortAbtrennen(text) {
    const satz = String(text || "").trim();
    const worte = satz.split(/\s+/);
    const name = /^(?:el[fvp]h?\w*|helf\w*|alf\w*|\w*f[il][ixk]+s?\w*|\w*ph[ie][xk]\w*|\w*fiks?|felix)[,.!?:;']*$/i;
    let bis = -1;
    for (let i = 0; i < Math.min(4, worte.length); i += 1) {
      if (name.test(worte[i].replace(/'s$/i, ""))) bis = i;
    }
    if (bis < 0) return satz;
    return worte.slice(bis + 1).join(" ").replace(/^[\s,.!?:;-]+/, "").trim();
  }

  return { weckwort, bereinigen, normal, weckwortAbtrennen };
}));
