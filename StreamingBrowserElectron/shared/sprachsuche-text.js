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
  // Und "herr will fix" (4 von 124 gemessenen Befehlen, 15.12.2026): nur
  // diese kurzen Fuellwoerter zwischen Anrede und "fix".
  const FUELL_FIX = /(?:^|\s)(?:herr|hey|he|hier|harry)\s+(?:wie|will|wil|wir|ihr|die|d|l|ein|er)\s+fix(?=\s|$)/u;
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

  // Mitten im Satz: so schreibt Vosk "Hey Elfix" mit einer echten Stimme am
  // haeufigsten (15 von 24, Corsair-Headset, 15.12.2026). Laeuft ein Film,
  // haengt Vosk dessen Dialog davor ("... und dann hell fix mach leiser") -
  // nur am Satzanfang gesucht, blieb "Hey ELFIX" dann stumm. "elf fix" bleibt
  // vorn ("um elf fix fertig").
  const HELL_FIX = /(?:^|\s)(?:hell|helf|hel)\s*fix(?:e|es)?(?=\s|$)/u;

  function weckTreffer(satz, empfindlichkeit = "normal") {
    if (empfindlichkeit === "niedrig") {
      return MIT_ANREDE.exec(satz) || AM_ANFANG.exec(satz) || L_FIX_ANREDE.exec(satz) || EIN_FIX.exec(satz) || ILL_FIX.exec(satz) || FUELL_FIX.exec(satz);
    }
    const normalTreffer = MIT_ANREDE.exec(satz) || AM_ANFANG.exec(satz) || L_FIX.exec(satz) || NUR_FIX.exec(satz)
      || EIN_FIX.exec(satz) || ILL_FIX.exec(satz) || FUELL_FIX.exec(satz) || HELL_FIX.exec(satz);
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
    // Ab welchem Wort das Weckwort steht (fuer den Tonausschnitt).
    const davor = satz.slice(0, treffer.index).trim();
    return { erkannt: true, rest: bereinigen(roh), roh, wort: davor ? davor.split(" ").length : 0 };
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
      const wort = worte[i].replace(/'s$/i, "");
      // istWeckName kennt auch "Elfex", "Elfek" (gemessen 15.12.2026).
      if (name.test(wort) || istWeckName(wort)) bis = i;
    }
    // "... an. Hey Elfix, spiel ...": wer es vor jedem Befehl sagt, meint
    // trotzdem nur die Befehle.
    const rest = (bis < 0 ? worte : worte.slice(bis + 1)).join(" ")
      .replace(/(^|[\s,.!?])(?:hey|he|hallo|ok|okay)[\s,]+(\p{L}+)/giu, (ganz, davor, wort) => (istWeckName(wort) ? davor : ganz));
    return rest.replace(/^[\s,.!?:;-]+/, "").replace(/\s+[,;:]\s*/g, " ").replace(/\s{2,}/g, " ").replace(/([.!?])\s*(?:hey|he)[.!?]*$/i, "$1").trim();
  }

  // --- Zweitpruefung des Weckworts --------------------------------------------
  //
  // Mit einer echten Stimme (gemessen am 15.12.2026, Corsair-Headset) erkannte
  // Vosk "Hey Elfix" nur in 19 von 24 Saetzen ("hell sechs", "elf hoechst",
  // "w x"). Die genaue Erkennung (Qwen3-ASR) schrieb dieselben Stellen als
  // "Hey Elfix", "Elfex", "Hellfix" oder "Netflix". Klingt ein Satz fuer Vosk
  // nur beinahe nach dem Weckwort, entscheidet deshalb die genaue Erkennung.
  const BEINAHE = /^(?:hell|hel|helf|elf|el|ell|l|hallo|hey|he|hi|ey|w|h|herr|harry|hier)(?=\s|$)/u;

  /** Koennte das ein verhoertes "Hey Elfix" sein? (Vosk-Text, normalisiert) */
  function weckwortBeinahe(text) {
    return weckwortBeinaheStelle(text) >= 0;
  }

  // Mitten im Satz nur, wenn danach etwas nach "fix" klingt ("hell sechs",
  // "elf hoechst", "w x"): sonst waere jedes "hey" im Filmdialog ein Fall
  // fuer die genaue Erkennung.
  const NACH_FIX = /^(?:fix\w*|f\w*x\w*|\w*fix|sechs|x|ex|höchst|hoechst|füchse|fuechse|fixer|ficks|vix)$/u;

  // Klang statt Schreibweise (Koelner Phonetik, wie shared/titelklang.js -
  // dort in der Oberflaeche, hier im Erkennungsfenster, deshalb eine eigene
  // kleine Fassung). Mit Filmdialog davor schrieb Vosk "Hey Elfix" als "elf
  // willst", "hill willst", "levels", "elvis" (gemessen 15.12.2026); die
  // genaue Erkennung hoerte in denselben Stellen "Hey Elfix", "Hellfix",
  // "Herr Ilfix". Alles, was so klingt, darf sie pruefen.
  function koelner(wort) {
    const s = String(wort || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
    let code = "";
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      const vor = s[i - 1] || "";
      const nach = s[i + 1] || "";
      let z = "";
      if ("aeijouy".includes(c)) z = "0";
      else if (c === "h") z = "";
      else if (c === "b") z = "1";
      else if (c === "p") z = nach === "h" ? "3" : "1";
      else if (c === "d" || c === "t") z = nach && "csz".includes(nach) ? "8" : "2";
      else if ("fvw".includes(c)) z = "3";
      else if ("gkq".includes(c)) z = "4";
      else if (c === "c") z = (i === 0 ? "ahkloqrux" : "ahkoqux").includes(nach) && nach && !(i > 0 && "sz".includes(vor)) ? "4" : "8";
      else if (c === "x") z = vor && "ckq".includes(vor) ? "8" : "48";
      else if (c === "l") z = "5";
      else if (c === "m" || c === "n") z = "6";
      else if (c === "r") z = "7";
      else if (c === "s" || c === "z") z = "8";
      code += z;
    }
    let ohne = "";
    for (const z of code) if (z !== ohne[ohne.length - 1]) ohne += z;
    return ohne ? ohne[0] + ohne.slice(1).replace(/0/g, "") : "";
  }
  function abstand(a, b) {
    const zeile = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i += 1) {
      let links = i;
      let diagonal = i - 1;
      for (let j = 1; j <= b.length; j += 1) {
        const oben = zeile[j];
        const neu = Math.min(oben + 1, links + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = oben;
        zeile[j] = neu;
        links = neu;
      }
    }
    return zeile[b.length];
  }
  const KLANG_ZIEL = ["05348", "5348"];
  function klingtWieName(gruppe) {
    if (!/[fvw]|ph/.test(gruppe)) return false;
    const code = koelner(gruppe.replace(/ /g, ""));
    if (code.length < 4 || code.length > 7) return false;
    return KLANG_ZIEL.some((ziel) => abstand(code, ziel) <= (code.length >= 5 ? 2 : 1));
  }

  /**
   * Wo ein verhoertes "Hey Elfix" beginnen koennte: Wortnummer oder -1.
   * Vorn wie bisher (kurzer Satz, Anfangswort); weiter hinten nur ein
   * Anfangswort, auf das binnen zwei Woertern etwas wie "fix" folgt.
   */
  function weckwortBeinaheStelle(text) {
    const satz = normal(text);
    if (!satz) return -1;
    const worte = satz.split(" ");
    if (worte.length >= 2 && worte.length <= 12 && BEINAHE.test(satz)) return 0;
    for (let i = 1; i < worte.length - 1; i += 1) {
      if (!BEINAHE.test(worte[i])) continue;
      if (worte.slice(i + 1, i + 3).some((wort) => NACH_FIX.test(wort))) return i;
    }
    // Klang: ein oder zwei Woerter, die wie "Elfix" klingen. Begonnen wird
    // ein Wort davor (dort stand meist das "Hey").
    for (let i = 0; i < worte.length; i += 1) {
      if (klingtWieName(worte[i]) || (i + 1 < worte.length && klingtWieName(`${worte[i]} ${worte[i + 1]}`))) return Math.max(0, i - 1);
    }
    return -1;
  }

  /** Ist dieses Wort der Name, so wie die genaue Erkennung ihn schreibt? */
  function istWeckName(wort) {
    const w = String(wort || "").toLowerCase().replace(/ph/g, "f").replace(/[^a-z]/g, "");
    // "Felix" und "Elf" kommen in Filmen vor - gemessen als Fehlalarme.
    if (!w || w === "felix" || w === "elf" || w === "fix" || w.length < 2 || w.length > 9) return false;
    return /fl?(?:i|e|y)?(?:x|ks|cks|kz|chs|kx)$/.test(w);
  }

  /** Steht der Name in den ersten drei Woertern eines genau erkannten Satzes? */
  function weckwortGenau(text) {
    return String(text || "").split(/[\s,.!?;:]+/).filter(Boolean).slice(0, 3).some(istWeckName);
  }

  return { weckwort, bereinigen, normal, weckwortAbtrennen, weckwortBeinahe, weckwortBeinaheStelle, weckwortGenau, istWeckName, koelner };
}));
