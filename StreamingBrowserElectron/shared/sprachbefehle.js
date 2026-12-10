"use strict";

// Was ein gesprochener Satz an "Hey Elfix" bedeutet: Befehl, Titel, Zahl.
//
// Die Spracherkennung (Vosk, offline) liefert kleine Woerter ohne Satzzeichen,
// Zahlen als Woerter ("staffel zwei folge dreiundzwanzig"). Dieses Modul macht
// daraus eine Absicht - in fuenf Sprachen, gleich welche gerade erkannt wird:
// erst die eingestellte, dann die anderen. Wer Deutsch eingestellt hat und
// "next episode" sagt, wird trotzdem verstanden, soweit die Erkennung es hoert.
//
// Hier wird nichts ausgefuehrt und nichts gesucht - das macht
// src/sprachassistent.js. Laeuft in Node; im Browser nur als Skript mit
// eigenem Namensraum (globalThis.ELFIX_SPRACHBEFEHLE).
(function sprachbefehleUmd(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ELFIX_SPRACHBEFEHLE = api;
}(globalThis, function createSprachbefehle() {
  const SPRACHEN = ["de", "en", "fr", "es", "it"];

  /** Klein, ohne Akzente und Satzzeichen: "Nächste Folge!" -> "nachste folge". */
  function flach(text) {
    return String(text || "").toLowerCase()
      .replace(/ß/g, "ss")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  // --- Zahlen ---------------------------------------------------------------
  //
  // Deutsch und Italienisch schreiben Zahlen zusammen ("dreiundzwanzig",
  // "ventitre"); die Erkennung trennt sie manchmal ("drei und zwanzig"). Dort
  // werden bis zu sechs Woerter zusammengeschoben und als ein Wort gelesen.
  // Englisch, Franzoesisch und Spanisch zaehlen Wort fuer Wort zusammen.
  const DE_EINER = { ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, funf: 5, fuenf: 5,
    sechs: 6, sieben: 7, acht: 8, neun: 9 };
  const DE_TEEN = { zehn: 10, elf: 11, zwolf: 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, funfzehn: 15, fuenfzehn: 15,
    sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
  const DE_ZEHNER = { zwanzig: 20, dreissig: 30, dreizig: 30, vierzig: 40, funfzig: 50, fuenfzig: 50, sechzig: 60,
    siebzig: 70, achtzig: 80, neunzig: 90 };

  function deUnter100(wort) {
    if (wort in DE_EINER) return DE_EINER[wort];
    if (wort in DE_TEEN) return DE_TEEN[wort];
    if (wort in DE_ZEHNER) return DE_ZEHNER[wort];
    const teile = /^([a-z]+?)und([a-z]+)$/.exec(wort);
    if (teile && teile[1] in DE_EINER && teile[2] in DE_ZEHNER) return DE_EINER[teile[1]] + DE_ZEHNER[teile[2]];
    return null;
  }

  function deZahl(wort) {
    const hundert = /^([a-z]*?)hundert(?:und)?([a-z]*)$/.exec(wort);
    if (hundert) {
      const vorne = hundert[1] ? DE_EINER[hundert[1]] : 1;
      const hinten = hundert[2] ? deUnter100(hundert[2]) : 0;
      return vorne && hinten !== null ? vorne * 100 + hinten : null;
    }
    return deUnter100(wort);
  }

  const IT_EINER = { uno: 1, un: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9 };
  const IT_TEEN = { dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16,
    diciassette: 17, diciotto: 18, diciannove: 19 };
  const IT_ZEHNER = [["venti", 20], ["trenta", 30], ["quaranta", 40], ["cinquanta", 50], ["sessanta", 60],
    ["settanta", 70], ["ottanta", 80], ["novanta", 90]];

  function itUnter100(wort) {
    if (wort in IT_EINER) return IT_EINER[wort];
    if (wort in IT_TEEN) return IT_TEEN[wort];
    for (const [zehner, wert] of IT_ZEHNER) {
      if (wort === zehner) return wert;
      // "ventitre", aber "ventuno" und "ventotto": vor uno und otto faellt der Vokal.
      for (const stamm of [zehner, zehner.slice(0, -1)]) {
        if (wort.startsWith(stamm) && wort.slice(stamm.length) in IT_EINER) return wert + IT_EINER[wort.slice(stamm.length)];
      }
    }
    return null;
  }

  function itZahl(wort) {
    for (const muster of [/^([a-z]*?)cento([a-z]*)$/, /^([a-z]*?)cent([a-z]*)$/]) {
      const teile = muster.exec(wort);
      if (!teile) continue;
      const vorne = teile[1] ? IT_EINER[teile[1]] : 1;
      const hinten = teile[2] ? itUnter100(teile[2]) : 0;
      if (vorne && hinten !== null) return vorne * 100 + hinten;
    }
    return itUnter100(wort);
  }

  // Wortweise zaehlende Sprachen: Werte, Vervielfacher, Bindewoerter.
  const WORTWEISE = {
    en: {
      werte: { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
        twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
        twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 },
      hundert: ["hundred"], binde: ["and"], eins: ["a"]
    },
    fr: {
      werte: { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
        onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30,
        quarante: 40, cinquante: 50, soixante: 60 },
      hundert: ["cent", "cents"], binde: ["et"], eins: []
    },
    es: {
      werte: { uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
        diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
        dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23,
        veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
        treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
        cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
        seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 },
      hundert: [], binde: ["y"], eins: []
    }
  };

  /** Eine Zahl ab Wort `i`: { wert, laenge } oder null. */
  function zahlLesen(woerter, i, sprache) {
    const erstes = woerter[i];
    if (erstes === undefined) return null;
    if (/^\d{1,4}$/.test(erstes)) return { wert: Number(erstes), laenge: 1 };
    const zusammen = sprache === "de" ? deZahl : sprache === "it" ? itZahl : null;
    if (zusammen) {
      for (let laenge = Math.min(6, woerter.length - i); laenge >= 1; laenge -= 1) {
        const wert = zusammen(woerter.slice(i, i + laenge).join(""));
        if (wert !== null && wert > 0) return { wert, laenge };
      }
      return null;
    }
    const regeln = WORTWEISE[sprache];
    if (!regeln) return null;
    let summe = 0;
    let letzter = Infinity;
    let laenge = 0;
    let gelesen = 0;
    for (let j = i; j < woerter.length; j += 1) {
      const wort = woerter[j];
      if (regeln.eins.includes(wort) && regeln.hundert.includes(woerter[j + 1]) && gelesen === 0) {
        summe = 1; letzter = 1; gelesen = j - i + 1; continue;
      }
      // "cent douze": hundert ganz vorn ist einhundert.
      if (regeln.hundert.includes(wort) && gelesen === 0) {
        summe = 100; letzter = 100; gelesen = j - i + 1; laenge = gelesen; continue;
      }
      if (regeln.hundert.includes(wort) && gelesen > 0) {
        const rest = summe % 100;
        summe = summe - rest + (rest || 1) * 100;
        letzter = 100; gelesen = j - i + 1; laenge = gelesen; continue;
      }
      if (regeln.binde.includes(wort) && gelesen > 0 && woerter[j + 1] in regeln.werte) continue;
      if (!(wort in regeln.werte)) break;
      const wert = regeln.werte[wort];
      // "quatre vingt" ist achtzig, nicht vierundzwanzig.
      if (sprache === "fr" && (wort === "vingt" || wort === "vingts") && letzter === 4) {
        summe += 76; letzter = 20; gelesen = j - i + 1; laenge = gelesen; continue;
      }
      // Absteigend: "twenty three" ja, "two three" nicht.
      if (gelesen > 0 && wert >= letzter) break;
      summe += wert; letzter = wert; gelesen = j - i + 1; laenge = gelesen;
    }
    return laenge > 0 && summe > 0 ? { wert: summe, laenge } : null;
  }

  // --- Ordnungszahlen ("die zweite", "the third", "le premier") --------------
  const ORDNUNG = {
    de: [/^erst/, /^zweit/, /^dritt/, /^viert/, /^(?:funft|fuenft)/, /^sechst/, /^sieb(?:en)?t/, /^acht(?:e|er|en|es|em)$/,
      /^neunt/, /^zehnt/],
    en: [/^first$/, /^second$/, /^third$/, /^fourth$/, /^fifth$/, /^sixth$/, /^seventh$/, /^eighth$/, /^ninth$/, /^tenth$/],
    fr: [/^premi(?:er|ere)$/, /^(?:deuxieme|second|seconde)$/, /^troisieme$/, /^quatrieme$/, /^cinquieme$/, /^sixieme$/,
      /^septieme$/, /^huitieme$/, /^neuvieme$/, /^dixieme$/],
    es: [/^primer[oa]?$/, /^segund[oa]$/, /^tercer[oa]?$/, /^cuart[oa]$/, /^quint[oa]$/, /^sext[oa]$/, /^septim[oa]$/,
      /^octav[oa]$/, /^noven[oa]$/, /^decim[oa]$/],
    it: [/^prim[oa]$/, /^second[oa]$/, /^terz[oa]$/, /^quart[oa]$/, /^quint[oa]$/, /^sest[oa]$/, /^settim[oa]$/,
      /^ottav[oa]$/, /^non[oa]$/, /^decim[oa]$/]
  };

  function ordnungLesen(wort, sprache) {
    const liste = ORDNUNG[sprache] || [];
    const stelle = liste.findIndex((muster) => muster.test(wort));
    return stelle >= 0 ? stelle + 1 : null;
  }

  // --- Woerter je Sprache ---------------------------------------------------
  //
  // Alles auf flachen Text bezogen (ohne Umlaute und Akzente): "nachste",
  // "zuruck", "episode", "precedent". Die ae/oe/ue-Schreibweise getippter
  // Saetze steht jeweils mit drin.
  const W = {
    de: {
      fuell: /^(?:(?:hey|hallo|okay|ok|elfix|bitte|mal|doch|jetzt|einfach|kannst du|konntest du|koenntest du|wurdest du|wuerdest du|du|mir|uns)\s+)+|(?:\s+(?:bitte|mal|doch|jetzt|danke))+$/g,
      abbrechen: /^(?:nein|ne|nee|abbrechen|abbruch|vergiss es|egal|nichts|lass es|lass mal|stopp zuhoren|keine?s?|keine davon)$/,
      ja: /^(?:ja|jawohl|genau|richtig|okay|ok|passt|ja bitte|den|die|das)$/,
      hilfe: /^(?:hilfe|hilf mir|was kannst du(?: alles)?(?: machen| tun)?|welche befehle(?: gibt es| kennst du)?|befehle)$/,
      intro: /\b(?:intro|opening|vorspann|titelsong|titelmusik|titellied)\b/,
      ueberspringen: /\b(?:uberspring\w*|ueberspring\w*|skip\w*|spring\w*|weg)\b/,
      navVerb: /^(?:spiel|spiele|starte|start|zeig|zeige|geh|gehe|spring|springe|mach|mache|weiter|offne|oeffne)\s+(?:(?:zur|zu|die|der|mit der|auf die)\s+)?/,
      naechste: /^(?:(?:die|zur|zu)\s+)?(?:nachste|naechste|nachsten|naechsten|kommende)(?:\s+(?:folge|episode|teil))?$|^(?:folge|episode)\s+weiter$|^(?:eine\s+)?folge\s+vor$/,
      vorherige: /^(?:(?:die|zur|zu)\s+)?(?:vorherige|vorherigen|vorige|vorigen|letzte|letzten)(?:\s+(?:folge|episode))?$|^(?:eine\s+)?(?:folge|episode)\s+(?:zuruck|zurueck)$/,
      staffel: /^staffel$/,
      folge: /^(?:folge|episode|teil)$/,
      von: /^(?:von|aus|bei)$/,
      sekunde: /^(?:sekunden?|sek)$/,
      minute: /^(?:minuten?|min)$/,
      vor: /\b(?:vor|vorwarts|vorwaerts|nach vorne|vorspulen|weiter)\b/,
      zurueck: /\b(?:zuruck|zurueck|ruckwarts|rueckwaerts|zuruckspulen|zurueckspulen)\b/,
      spulVerb: /\b(?:spul\w*|spring\w*|vorspulen|zuruckspulen|zurueckspulen|geh|gehe)\b/,
      // "hause": so hoert das deutsche Modell ein "Pause" nach "Hey Elfix" oft.
      pause: /^(?:(?:mach|mache|video|das video|die folge|den film)\s+)?(?:pause|hause|pausier\w*|anhalten|halt(?: an)?|stopp?|stoppen|warte)(?:\s+machen)?$/,
      abspielen: /^(?:weiter|weiterspielen|weiter spielen|spiel weiter|spiele weiter|mach weiter|mache weiter|weitermachen|weiter machen|fortsetzen|fortfahren|abspielen|play|los|los gehts?|weiter gehts?|wiedergabe|(?:video|folge|film)\s+(?:fortsetzen|abspielen|starten))$/,
      stumm: /^(?:stumm|stummschalten|stumm schalten|ton aus|ton an|ton ein|ton wieder an|ton|mute|laut an)$/,
      lauter: /^(?:lauter|mach lauter|lauter machen|ton lauter|lautstarke hoch|lautstaerke hoch|lauter bitte)$/,
      leiser: /^(?:leiser|mach leiser|leiser machen|ton leiser|lautstarke runter|lautstaerke runter)$/,
      vollbild: /^(?:vollbild|vollbildmodus|vollbild an|vollbild aus|vollbild modus|grosses bild)$/,
      an: /\b(?:an|ein|einschalten|anschalten|anmachen|aktivier\w*)\b/,
      aus: /\b(?:aus|ausschalten|abschalten|ausmachen|deaktivier\w*|weg)\b/,
      weiterschauen: /^(?:weiter\s*schauen|weiter\s*gucken|weiter\s*sehen)(?:\s+(?:von|mit))?(?:\s+(.+))?$|^(?:mach|mache|schau|schaue|guck|gucke)\s+(?:mit\s+)?(.+?)\s+weiter$/,
      oeffnen: /^(?:(?:offne|oeffne|offnen|oeffnen|starte|start|spiel|spiele|schau|schaue|guck|gucke|leg|lege|mach|mache)(?:\s+(?:mal|mir|uns|bitte|doch))*|ich\s+(?:will|mochte|moechte|wurde gern|wuerde gern|wurde gerne|wuerde gerne)(?:\s+(?:gern|gerne))?(?:\s+(?:schauen|sehen|gucken))?)\s+(.+?)(?:\s+(?:an|ab|auf|ein|starten|abspielen|anschauen|schauen|sehen|gucken|offnen|oeffnen|weiter))?$/,
      suche: /^(?:such|suche|suchen|finde|find|zeig|zeige|zeigen)(?:\s+(?:mal|mir|uns|bitte|doch))*(?:\s+nach)?\s+(.+?)(?:\s+(?:suchen|finden|an))?$/,
      art: /^(?:(?:die|den|das|der)\s+)?(?:serie|film|anime|staffel)\s+|^(?:die|den|das)\s+(?=serie|film|anime)/
    },
    en: {
      fuell: /^(?:(?:hey|hi|okay|ok|elfix|please|can you|could you|would you|will you|just|now|go ahead and|lets|let s)\s+)+|(?:\s+(?:please|now|thanks|thank you))+$/g,
      abbrechen: /^(?:no|nope|cancel|never mind|nevermind|forget it|none|none of them|stop listening|nothing)$/,
      ja: /^(?:yes|yeah|yep|sure|right|correct|that one|ok|okay)$/,
      hilfe: /^(?:help|what can you do|what can i say|commands|show commands)$/,
      intro: /\b(?:intro|opening|theme song|title sequence)\b/,
      ueberspringen: /\b(?:skip\w*|jump over|pass)\b/,
      navVerb: /^(?:play|go|skip|jump|start|open|put on|watch)\s+(?:(?:to|on)\s+)?(?:the\s+)?/,
      naechste: /^(?:the\s+)?(?:next|next one|next episode|next part|following episode)$|^skip episode$/,
      vorherige: /^(?:the\s+)?(?:previous|previous one|previous episode|last episode|episode before)$|^(?:back|go back)\s+(?:an|one)\s+episode$|^one episode back$/,
      staffel: /^season$/,
      folge: /^(?:episode|ep|part)$/,
      von: /^(?:of|from)$/,
      sekunde: /^(?:seconds?|secs?)$/,
      minute: /^(?:minutes?|mins?)$/,
      vor: /\b(?:forward|forwards|ahead|fast forward)\b/,
      zurueck: /\b(?:back|backward|backwards|rewind)\b/,
      spulVerb: /\b(?:skip|jump|go|seek|rewind|fast forward|move)\b/,
      pause: /^(?:pause(?:\s+(?:it|the video|the episode|playback))?|stop|hold on|wait)$/,
      abspielen: /^(?:play|resume|continue|unpause|go on|keep playing|keep going|carry on|play it|resume playback|continue playback)$/,
      stumm: /^(?:mute|unmute|sound off|sound on|toggle sound)$/,
      lauter: /^(?:louder|volume up|turn it up|turn up the volume|turn the volume up|increase volume)$/,
      leiser: /^(?:quieter|softer|volume down|turn it down|turn down the volume|turn the volume down|decrease volume)$/,
      vollbild: /^(?:full ?screen|full screen mode|toggle full ?screen)$/,
      an: /\b(?:on|enable|activate|switch on|turn on)\b/,
      aus: /\b(?:off|disable|deactivate)\b/,
      weiterschauen: /^(?:continue watching|keep watching|resume watching|resume)(?:\s+(.+))?$/,
      oeffnen: /^(?:open|play|start|watch|put on|launch|i want to watch|i d like to watch|id like to watch|lets watch|let s watch)\s+(.+)$/,
      suche: /^(?:search(?:\s+for)?|find|look for|look up|show me)\s+(.+)$/,
      art: /^(?:the\s+)?(?:show|series|tv show|anime|movie|film)\s+(?:called\s+)?/
    },
    fr: {
      fuell: /^(?:(?:he|eh|hey|salut|ok|okay|dis|elfix|s il te plait|s il vous plait|stp|peux tu|tu peux|pourrais tu|maintenant)\s+)+|(?:\s+(?:s il te plait|s il vous plait|stp|merci|maintenant))+$/g,
      abbrechen: /^(?:non|annule|annuler|laisse tomber|aucun|aucune|rien|oublie)$/,
      ja: /^(?:oui|ouais|d accord|exact|celui la|celle la)$/,
      hilfe: /^(?:aide|qu est ce que tu sais faire|que sais tu faire|commandes)$/,
      intro: /\b(?:intro|introduction|generique|opening)\b/,
      ueberspringen: /\b(?:passe\w*|saute\w*|skip\w*|zappe\w*)\b/,
      navVerb: /^(?:mets|lance|joue|passe|va|ouvre)\s+(?:(?:a|au|a l)\s+)?(?:l\s+|le\s+)?/,
      naechste: /^(?:(?:l|le)\s+)?(?:episode\s+suivant|suivant|prochain|prochain episode|episode d apres)$/,
      vorherige: /^(?:(?:l|le)\s+)?(?:episode\s+precedent|precedent|dernier episode|episode d avant)$/,
      staffel: /^saison$/,
      folge: /^(?:episode|partie)$/,
      von: /^(?:de|du|des|d)$/,
      sekunde: /^(?:secondes?|sec)$/,
      minute: /^(?:minutes?|min)$/,
      vor: /\b(?:avance\w*|en avant)\b/,
      zurueck: /\b(?:recule\w*|retour|en arriere|arriere)\b/,
      spulVerb: /\b(?:avance\w*|recule\w*|saute\w*|va|retourne)\b/,
      pause: /^(?:pause|mets en pause|mettre en pause|arrete|stop|attends)$/,
      abspielen: /^(?:lecture|reprends|reprendre|reprise|continue|continuer|joue|relance|play|vas y|lance la lecture)$/,
      stumm: /^(?:muet|mode muet|coupe le son|remets le son|son)$/,
      lauter: /^(?:plus fort|monte le son|augmente le volume|monte le volume)$/,
      leiser: /^(?:moins fort|baisse le son|baisse le volume|diminue le volume)$/,
      vollbild: /^(?:plein ecran|mode plein ecran)$/,
      an: /\b(?:active|activer|allume|allumer)\b/,
      aus: /\b(?:desactive|desactiver|eteins|eteindre|coupe|couper)\b/,
      weiterschauen: /^(?:reprends|reprendre|continue|continuer)(?:\s+(?:a regarder|de regarder|le visionnage de))?\s+(.+)$/,
      oeffnen: /^(?:ouvre|ouvrir|lance|lancer|joue|jouer|mets|mettre|regarde|regarder|je veux regarder|j aimerais regarder|on regarde)(?:\s+moi)?\s+(.+)$/,
      suche: /^(?:cherche|chercher|recherche|rechercher|trouve|trouver|montre moi)\s+(.+)$/,
      art: /^(?:(?:la|le|l)\s+)?(?:serie|film|anime)\s+/
    },
    es: {
      fuell: /^(?:(?:oye|hola|ey|hey|vale|ok|elfix|por favor|puedes|podrias|ahora)\s+)+|(?:\s+(?:por favor|gracias|ahora))+$/g,
      abbrechen: /^(?:no|cancela|cancelar|olvidalo|ninguno|ninguna|nada|dejalo)$/,
      ja: /^(?:si|claro|vale|exacto|ese|esa)$/,
      hilfe: /^(?:ayuda|que puedes hacer|comandos)$/,
      intro: /\b(?:intro|introduccion|opening|cabecera|apertura)\b/,
      ueberspringen: /\b(?:salta\w*|omit\w*|skip\w*|pasa\w*)\b/,
      navVerb: /^(?:pon|ponme|reproduce|ve|ir|pasa|salta|abre)\s+(?:(?:al|a la|a)\s+)?(?:el\s+)?/,
      naechste: /^(?:el\s+)?(?:siguiente|proximo)(?:\s+(?:episodio|capitulo))?$|^(?:el\s+)?(?:episodio|capitulo)\s+(?:siguiente|proximo)$/,
      vorherige: /^(?:el\s+)?anterior(?:\s+(?:episodio|capitulo))?$|^(?:el\s+)?(?:episodio|capitulo)\s+anterior$/,
      staffel: /^temporada$/,
      folge: /^(?:episodio|capitulo|parte)$/,
      von: /^(?:de|del)$/,
      sekunde: /^(?:segundos?|seg)$/,
      minute: /^(?:minutos?|min)$/,
      vor: /\b(?:adelanta\w*|avanza\w*|hacia delante|adelante)\b/,
      zurueck: /\b(?:retrocede\w*|atras|rebobina\w*|hacia atras)\b/,
      spulVerb: /\b(?:adelanta\w*|avanza\w*|retrocede\w*|rebobina\w*|salta\w*|ve|vuelve)\b/,
      pause: /^(?:pausa|pausar|pon pausa|para|parar|deten|detener|espera)$/,
      abspielen: /^(?:reproduce|reproducir|continua|continuar|sigue|seguir|reanuda|reanudar|play|dale)$/,
      stumm: /^(?:silencio|silenciar|quita el sonido|pon el sonido|sonido|mute)$/,
      lauter: /^(?:mas alto|sube el volumen|subir volumen|mas volumen|sube)$/,
      leiser: /^(?:mas bajo|baja el volumen|bajar volumen|menos volumen|baja)$/,
      vollbild: /^(?:pantalla completa|modo pantalla completa)$/,
      an: /\b(?:activa|activar|enciende|encender)\b/,
      aus: /\b(?:desactiva|desactivar|apaga|apagar|quita|quitar)\b/,
      weiterschauen: /^(?:sigue viendo|seguir viendo|continua viendo|continuar viendo|continua con|continuar con)\s+(.+)$/,
      oeffnen: /^(?:abre|abrir|pon|ponme|poner|reproduce|reproducir|inicia|iniciar|quiero ver|vamos a ver|ver)\s+(.+)$/,
      suche: /^(?:busca|buscar|encuentra|encontrar|muestrame)\s+(.+)$/,
      art: /^(?:(?:la|el)\s+)?(?:serie|pelicula|anime)\s+/
    },
    it: {
      fuell: /^(?:(?:ehi|ehy|hey|ciao|ok|okay|elfix|per favore|per piacere|puoi|potresti|ora|adesso)\s+)+|(?:\s+(?:per favore|per piacere|grazie|ora|adesso))+$/g,
      abbrechen: /^(?:no|annulla|annullare|lascia perdere|nessuno|nessuna|niente)$/,
      ja: /^(?:si|certo|esatto|quello|quella|va bene)$/,
      hilfe: /^(?:aiuto|cosa sai fare|che cosa sai fare|comandi)$/,
      intro: /\b(?:intro|sigla|introduzione|opening)\b/,
      ueberspringen: /\b(?:salta\w*|skip\w*|passa\w*)\b/,
      navVerb: /^(?:metti|avvia|vai|passa|salta|apri|riproduci)\s+(?:(?:al|alla|a)\s+)?(?:l\s+|il\s+|la\s+)?/,
      naechste: /^(?:il\s+|la\s+)?(?:prossimo|prossima)(?:\s+(?:episodio|puntata))?$|^(?:l\s+)?(?:episodio|puntata)\s+(?:successiv[oa]|seguente)$/,
      vorherige: /^(?:l\s+)?(?:episodio|puntata)\s+precedente$|^(?:il\s+|la\s+)?precedente$/,
      staffel: /^stagione$/,
      folge: /^(?:episodio|puntata|parte)$/,
      von: /^(?:di|del|della|dello)$/,
      sekunde: /^(?:secondi|secondo|sec)$/,
      minute: /^(?:minuti|minuto|min)$/,
      vor: /\b(?:avanti|avanza\w*|manda avanti)\b/,
      zurueck: /\b(?:indietro|riavvolgi\w*|torna indietro)\b/,
      spulVerb: /\b(?:vai|manda|avanza\w*|torna|salta\w*|riavvolgi\w*)\b/,
      pause: /^(?:pausa|metti in pausa|ferma|fermati|stop|aspetta)$/,
      abspielen: /^(?:riprendi|riproduci|continua|play|vai|avvia|fai partire)$/,
      stumm: /^(?:muto|silenzio|togli l audio|rimetti l audio|audio)$/,
      lauter: /^(?:piu alto|alza il volume|alza|piu forte)$/,
      leiser: /^(?:piu basso|abbassa il volume|abbassa|piu piano)$/,
      vollbild: /^(?:schermo intero|a schermo intero)$/,
      an: /\b(?:attiva|attivare|accendi|accendere)\b/,
      aus: /\b(?:disattiva|disattivare|spegni|spegnere|togli|togliere)\b/,
      weiterschauen: /^(?:continua a guardare|continua con|riprendi)\s+(.+)$/,
      oeffnen: /^(?:apri|aprire|metti|mettere|avvia|avviare|riproduci|guarda|guardare|voglio guardare|fammi vedere)\s+(.+)$/,
      suche: /^(?:cerca|cercare|trova|trovare|mostrami)\s+(.+)$/,
      art: /^(?:(?:la|il|l)\s+)?(?:serie|film|anime)\s+/
    }
  };

  // Upscaling ist ein Lehnwort, das jede Erkennung anders verhoert. Ein
  // Ausdruck fuer alle Sprachen.
  // Gemessen mit dem deutschen Modell: "Upscaling" kommt als "apps killing",
  // "app skalieren", "apps gelingen" oder "apps galileo" an.
  const UPSCALING = /\b(?:up ?scal\w*|apps? ?scal\w*|ab ?scal\w*|upscaler?|hoch ?skalier\w*|hoch ?rechn\w*|skalier\w*|scaling|escalado|reescalado|mise a l echelle|super ?resolution|anime ?4 ?k|anime for k|bildverbesserung|apps? (?:killing|gelingen|gar gelingen|galileo|skating|kehling))\b/;

  // Woerter, die allein nie ein Titel sind: Verben, Artikel, Praepositionen.
  const KEIN_TITEL = new Set(("offne oeffne offnen starte start spiel spiele spring springe geh gehe mach mache zeig zeige "
    + "schau schaue guck gucke leg lege zu zur zum auf in die der den das dem und dann mal mir uns bitte weiter jetzt "
    + "play open go to jump skip watch put on the a an and then now please ouvre lance joue mets va passe regarde "
    + "au aux l la le les et puis abre pon ponme reproduce ve ir pasa salta al el los las y luego apri metti avvia vai "
    + "passa guarda alla allo il lo gli e poi").split(" "));

  function reihenfolge(sprache) {
    const zuerst = SPRACHEN.includes(sprache) ? sprache : "de";
    return [zuerst, ...SPRACHEN.filter((eintrag) => eintrag !== zuerst)];
  }

  function fuellweg(satz, sprache) {
    let vorher;
    let jetzt = satz;
    do {
      vorher = jetzt;
      jetzt = jetzt.replace(W[sprache].fuell, " ").replace(/\s+/g, " ").trim();
    } while (jetzt !== vorher);
    return jetzt;
  }

  /** Den Titel aus dem Rest eines Satzes: Artikel und "die Serie" weg. */
  function titelSaeubern(rest, sprache) {
    let titel = flach(rest);
    for (const eintrag of reihenfolge(sprache)) titel = titel.replace(W[eintrag].art, "");
    return titel.trim();
  }

  /**
   * Staffel und Folge im Satz ("staffel zwei folge fuenf", "season 2 episode
   * 5", "die dritte folge"). Liefert die Zahlen und die Woerter davor als
   * moeglichen Titel ("one piece staffel 2 folge 5").
   */
  function folgeLesen(satz, sprache) {
    const woerter = satz.split(" ").filter(Boolean);
    const w = W[sprache];
    let staffel = null;
    let folge = null;
    let ersteStelle = -1;
    let letzteStelle = -1;
    const merken = (von, bis) => {
      if (ersteStelle < 0 || von < ersteStelle) ersteStelle = von;
      if (bis > letzteStelle) letzteStelle = bis;
    };
    for (let i = 0; i < woerter.length; i += 1) {
      const istStaffel = w.staffel.test(woerter[i]);
      const istFolge = w.folge.test(woerter[i]);
      if (!istStaffel && !istFolge) continue;
      // "staffel zwei" oder "zweite staffel".
      const danach = zahlLesen(woerter, i + 1, sprache);
      const davor = i > 0 ? ordnungLesen(woerter[i - 1], sprache) : null;
      if (danach) {
        if (istStaffel) staffel = danach.wert; else folge = danach.wert;
        merken(i, i + danach.laenge);
        i += danach.laenge;
      } else if (davor) {
        if (istStaffel) staffel = davor; else folge = davor;
        const artikel = i > 1 && /^(?:die|der|den|das|the|la|le|el|il|l)$/.test(woerter[i - 2]) ? 2 : 1;
        merken(i - artikel, i);
      } else if (istFolge && sprache !== "de") {
        // "episode" allein ist im Englischen auch ein Titelwort - nur zaehlen,
        // wenn eine Zahl dabei ist.
        continue;
      } else {
        merken(i, i);
        if (istStaffel && staffel === null) staffel = 0;
        if (istFolge && folge === null) folge = 0;
      }
    }
    if (staffel === null && folge === null) return null;
    let titelWoerter = ersteStelle > 0 ? woerter.slice(0, ersteStelle) : [];
    // "staffel 2 folge 5 von one piece"
    const nachher = woerter.slice(letzteStelle + 1);
    if (nachher.length > 1 && w.von.test(nachher[0])) titelWoerter = nachher.slice(1);
    return {
      staffel: staffel || null,
      folge: folge || null,
      // Ohne Zahl: gemeint, aber unvollstaendig ("oeffne folge").
      fehlt: (staffel === 0 && !folge) || folge === 0,
      vorne: titelWoerter.join(" ")
    };
  }

  function dauerLesen(satz, sprache) {
    const woerter = satz.split(" ").filter(Boolean);
    const w = W[sprache];
    for (let i = 0; i < woerter.length; i += 1) {
      const zahl = zahlLesen(woerter, i, sprache);
      if (!zahl) continue;
      const einheit = woerter[i + zahl.laenge];
      if (einheit && w.sekunde.test(einheit)) return zahl.wert;
      if (einheit && w.minute.test(einheit)) return zahl.wert * 60;
    }
    // "eine minute", "a minute", "une minute" ohne Zahlwort davor
    if (woerter.some((wort) => w.minute.test(wort))) return 60;
    return null;
  }

  /** Die Absicht in genau einer Sprache, oder null. */
  function inSprache(roh, sprache) {
    const w = W[sprache];
    const satz = fuellweg(roh, sprache);
    if (!satz) return null;
    const fertig = (absicht, mehr = {}) => ({ absicht, sprache, ...mehr });

    if (w.abbrechen.test(satz)) return fertig("abbrechen");
    if (w.hilfe.test(satz)) return fertig("hilfe");

    // Intro: "intro ueberspringen", "skip intro", "salta la sigla", oder nur
    // "ueberspringen"/"skip" - der Knopf im Player heisst genauso.
    if ((w.intro.test(satz) && (w.ueberspringen.test(satz) || satz.split(" ").length <= 2))
      || /^(?:uberspringen|ueberspringen|skip|skippen|passer|saltar|salta|passe)$/.test(satz)) {
      return fertig("intro");
    }

    if (UPSCALING.test(satz)) {
      const an = w.aus.test(satz) ? false : w.an.test(satz) ? true : null;
      return fertig("upscaling", { an });
    }

    const nav = satz.replace(w.navVerb, "");
    if (w.naechste.test(satz) || w.naechste.test(nav)) return fertig("naechste");
    if (w.vorherige.test(satz) || w.vorherige.test(nav)) return fertig("vorherige");

    const folge = folgeLesen(satz, sprache);
    if (folge) {
      let titel = folge.vorne;
      const offen = w.oeffnen.exec(titel) || w.weiterschauen.exec(titel);
      if (offen) titel = offen[1] || offen[2] || "";
      titel = titelSaeubern(titel.replace(/^(?:von|of|de|di|del)\s+/, ""), sprache);
      // Was vorn nur noch Verb und Artikel ist ("spring zu", "play the"), ist kein Titel.
      if (titel.split(" ").every((wort) => KEIN_TITEL.has(wort))) titel = "";
      if (folge.fehlt) return fertig("unklar", { fehlt: "folge", titel });
      return fertig("folge", { staffel: folge.staffel, folge: folge.folge, titel });
    }

    // Spulen: eine Richtung und entweder ein Spulwort oder eine Dauer.
    const vor = w.vor.test(satz);
    const zurueck = w.zurueck.test(satz);
    const dauer = dauerLesen(satz, sprache);
    if ((vor || zurueck) && !(vor && zurueck && !dauer)
      && (dauer || w.spulVerb.test(satz) || satz.split(" ").length === 1)
      && !w.abspielen.test(satz)) {
      return fertig("spulen", { richtung: zurueck ? "zurueck" : "vor", sekunden: dauer });
    }
    // "skip 30 seconds", "30 sekunden" (ohne Richtung): vor.
    if (dauer && w.spulVerb.test(satz) && !zurueck) return fertig("spulen", { richtung: "vor", sekunden: dauer });

    for (const absicht of ["pause", "abspielen", "stumm", "lauter", "leiser", "vollbild"]) {
      if (w[absicht].test(satz)) return fertig(absicht);
    }

    const weiter = w.weiterschauen.exec(satz);
    if (weiter) return fertig("weiterschauen", { titel: titelSaeubern(weiter[1] || weiter[2] || "", sprache) });

    const oeffnen = w.oeffnen.exec(satz);
    if (oeffnen) {
      const titel = titelSaeubern(oeffnen[1], sprache);
      return titel ? fertig("oeffnen", { titel }) : fertig("unklar", { fehlt: "titel" });
    }
    const suche = w.suche.exec(satz);
    if (suche) {
      const titel = titelSaeubern(suche[1], sprache);
      if (titel) return fertig("suche", { text: titel });
    }
    return null;
  }

  // Ein einzelnes Verb ohne Titel ("oeffne", "play", "such") - gemeint ist
  // etwas, nur nicht was.
  const NUR_VERB = {
    oeffnen: /^(?:offne|oeffne|starte|open|ouvre|lance|abre|apri|metti)$/,
    suche: /^(?:such|suche|finde|search|find|cherche|busca|cerca)$/
  };

  /**
   * Die Absicht eines Satzes.
   *
   *   { absicht, sprache, ... }
   *
   *   pause | abspielen | stumm | lauter | leiser | vollbild | naechste |
   *   vorherige | intro | hilfe | abbrechen
   *   upscaling     an: true | false | null (umschalten)
   *   spulen        richtung: "vor" | "zurueck", sekunden: Zahl | null
   *   folge         staffel, folge (Zahl oder null), titel ("" = was laeuft)
   *   oeffnen       titel
   *   weiterschauen titel ("" = das Zuletzt-Geschaute)
   *   suche         text
   *   unklar        fehlt: "titel" | "folge"
   *
   * Ein Satz ohne Befehl ist eine Suche - so wie die Sprachsuche bisher alles
   * behandelt hat.
   */
  function verstehen(text, { sprache = "de" } = {}) {
    const satz = flach(text);
    const reihe = reihenfolge(sprache);
    if (!satz) return { absicht: "unklar", sprache: reihe[0], fehlt: "titel" };
    // Ein "unklar" ("episode" ohne Zahl, die das Deutsche lesen kann) ist nur
    // der Rueckfall: vielleicht versteht eine andere Sprache den ganzen Satz
    // ("season two episode twenty three").
    let rueckfall = null;
    for (const eintrag of reihe) {
      const gefunden = inSprache(satz, eintrag);
      if (gefunden && gefunden.absicht !== "unklar") return gefunden;
      if (gefunden && !rueckfall) rueckfall = gefunden;
    }
    if (rueckfall) return rueckfall;
    const nackt = fuellweg(satz, reihe[0]);
    if (NUR_VERB.oeffnen.test(nackt)) return { absicht: "unklar", sprache: reihe[0], fehlt: "titel" };
    if (NUR_VERB.suche.test(nackt)) return { absicht: "unklar", sprache: reihe[0], fehlt: "titel", suche: true };
    return { absicht: "suche", sprache: reihe[0], text: titelSaeubern(nackt, reihe[0]) || nackt };
  }

  /**
   * Eine Auswahl aus angebotenen Treffern: "nummer zwei", "die zweite",
   * "the third one", "le premier", "2". Liefert 1..10 oder null.
   */
  function auswahl(text, { sprache = "de" } = {}) {
    const satz = flach(text);
    if (!satz) return null;
    for (const eintrag of reihenfolge(sprache)) {
      const ohne = fuellweg(satz, eintrag)
        .replace(/^(?:nimm|nehme|ich nehme|ich will|take|i ll take|ill take|i want|je prends|prends|quiero|dame|voglio|prendo)\s+/, "")
        .replace(/^(?:nummer|nr|number|no|numero|num)\s+/, "")
        .replace(/^(?:die|der|den|das|the|le|la|el|il|lo)\s+/, "")
        .replace(/\s+(?:one|davon|bitte|please|option|treffer|eintrag)$/, "")
        .trim();
      const woerter = ohne.split(" ").filter(Boolean);
      if (!woerter.length || woerter.length > 3) continue;
      const ordnung = ordnungLesen(woerter[0], eintrag);
      if (ordnung) return ordnung;
      const zahl = zahlLesen(woerter, 0, eintrag);
      if (zahl && zahl.laenge === woerter.length && zahl.wert >= 1 && zahl.wert <= 10) return zahl.wert;
    }
    return null;
  }

  /** Die erste Zahl im Satz - fuer die Antwort auf "Welche Folge?". */
  function ersteZahl(text, { sprache = "de" } = {}) {
    const woerter = flach(text).split(" ").filter(Boolean);
    for (const eintrag of reihenfolge(sprache)) {
      for (let i = 0; i < woerter.length; i += 1) {
        const zahl = zahlLesen(woerter, i, eintrag) || (ordnungLesen(woerter[i], eintrag) ? { wert: ordnungLesen(woerter[i], eintrag) } : null);
        if (zahl) return zahl.wert;
      }
    }
    return null;
  }

  // --- Titelvergleich ---------------------------------------------------------
  //
  // Die Erkennung schreibt Titel, wie sie klingen: "one piece" wird bei einer
  // deutschen Erkennung schon mal "wann piece", "Naruto Shippuden" zu "naruto
  // schippuden". Verglichen wird deshalb dreifach - Woerter, Buchstabenpaare
  // und ein grober Klang -, und das Beste zaehlt.
  function titelForm(text) {
    return flach(text).replace(/\b(?:the|der|die|das|le|la|les|el|los|il|lo|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
  }

  function paare(text) {
    const kompakt = text.replace(/ /g, "");
    const liste = [];
    for (let i = 0; i < kompakt.length - 1; i += 1) liste.push(kompakt.slice(i, i + 2));
    return liste;
  }

  function dice(links, rechts) {
    const a = paare(links);
    const b = paare(rechts);
    if (!a.length || !b.length) return links === rechts ? 1 : 0;
    const vorrat = new Map();
    for (const paar of b) vorrat.set(paar, (vorrat.get(paar) || 0) + 1);
    let gleich = 0;
    for (const paar of a) {
      const anzahl = vorrat.get(paar) || 0;
      if (anzahl > 0) { gleich += 1; vorrat.set(paar, anzahl - 1); }
    }
    return (2 * gleich) / (a.length + b.length);
  }

  // Ein grober Klangschluessel (angelehnt an die Koelner Phonetik, auch fuer
  // englische Woerter tauglich genug): gleich Klingendes wird gleich.
  function klang(text) {
    return titelForm(text)
      .replace(/ph/g, "f").replace(/th/g, "t").replace(/sch|sh|ch/g, "s").replace(/ck|q|c(?=[aou])|k/g, "k")
      .replace(/c/g, "s").replace(/z|x/g, "s").replace(/v|w/g, "f").replace(/dt|d/g, "t").replace(/b/g, "p")
      .replace(/g/g, "k").replace(/y|j/g, "i").replace(/h/g, "")
      .replace(/[aeiou]+/g, "a")
      .replace(/(.)\1+/g, "$1");
  }

  /** Wie gut passt der gesprochene Titel zu einem Treffer? 0..1 */
  function titelPunkte(gesagt, titel) {
    const a = titelForm(gesagt);
    const b = titelForm(titel);
    if (!a || !b) return 0;
    if (a === b) return 1;
    const woerterA = a.split(" ");
    const woerterB = b.split(" ");
    // Der ganze gesprochene Titel steht am Anfang des Treffers: "naruto" in
    // "naruto shippuden". Hoch, aber unter einem genauen Treffer.
    let enthalten = 0;
    if (b.startsWith(`${a} `)) enthalten = 0.9 - Math.min(0.25, (woerterB.length - woerterA.length) * 0.06);
    else if (` ${b} `.includes(` ${a} `)) enthalten = 0.8 - Math.min(0.25, (woerterB.length - woerterA.length) * 0.06);
    else if (` ${a} `.includes(` ${b} `)) enthalten = 0.75 * (woerterB.length / woerterA.length) + 0.1;
    const gemeinsam = woerterA.filter((wort) => woerterB.includes(wort)).length;
    const woerter = (2 * gemeinsam) / (woerterA.length + woerterB.length);
    const zeichen = dice(a, b);
    const klangA = klang(a);
    const klangB = klang(b);
    const klingt = klangA && klangA === klangB ? 0.92 : dice(klangA, klangB) * 0.9;
    return Math.max(enthalten, woerter * 0.95, zeichen, klingt);
  }

  // --- Antworten ----------------------------------------------------------------
  const TEXTE = {
    de: {
      pause: "Pausiert", abspielen: "Weiter geht's", stumm: "Ton umgeschaltet", lauter: "Lauter", leiser: "Leiser",
      vollbild: "Vollbild umgeschaltet", naechste: "Nächste Folge", vorherige: "Vorherige Folge",
      folge: "Staffel {staffel}, Folge {folge}", vor: "{n} Sekunden vor", zurueck: "{n} Sekunden zurück",
      intro: "Intro wird übersprungen", introFehlt: "Für diese Folge ist kein Intro bekannt",
      upscalingAn: "Upscaling an", upscalingAus: "Upscaling aus", upscalingLizenz: "Für RTX Video zuerst die NVIDIA-Lizenz in den Einstellungen akzeptieren",
      nichtsLaeuft: "Gerade läuft nichts", nurSpieler: "Das geht nur im ELFIX-Player",
      oeffne: "Öffne „{titel}“", oeffneFolge: "Öffne „{titel}“, Staffel {staffel}, Folge {folge}",
      weiterschauen: "„{titel}“ geht weiter", sucht: "Suche „{titel}“ …",
      auswahl: "Welche meinst du? Sag „Nummer 1“ bis „Nummer {n}“ – oder klick eine an.",
      keineTreffer: "Nichts Passendes zu „{titel}“ gefunden", nichtsZumWeiterschauen: "In „Weiterschauen“ steht nichts",
      frageTitel: "Was soll ich öffnen?", frageFolge: "Welche Folge?", frageSerie: "Von welcher Serie?",
      abgebrochen: "Okay, abgebrochen", folgeGehtNicht: "Diese Folge kann ich hier nicht direkt öffnen – ich zeige die Serie",
      hilfe: "Sag z. B. „Öffne One Piece“, „Staffel 2 Folge 5“, „Nächste Folge“, „Pause“, „30 Sekunden vor“, „Intro überspringen“ oder „Upscaling an“."
    },
    en: {
      pause: "Paused", abspielen: "Playing", stumm: "Sound toggled", lauter: "Louder", leiser: "Quieter",
      vollbild: "Full screen toggled", naechste: "Next episode", vorherige: "Previous episode",
      folge: "Season {staffel}, episode {folge}", vor: "Forward {n} seconds", zurueck: "Back {n} seconds",
      intro: "Skipping intro", introFehlt: "No intro known for this episode",
      upscalingAn: "Upscaling on", upscalingAus: "Upscaling off", upscalingLizenz: "Accept the NVIDIA licence in settings first to use RTX Video",
      nichtsLaeuft: "Nothing is playing", nurSpieler: "That only works in the ELFIX player",
      oeffne: "Opening “{titel}”", oeffneFolge: "Opening “{titel}”, season {staffel}, episode {folge}",
      weiterschauen: "Continuing “{titel}”", sucht: "Searching “{titel}” …",
      auswahl: "Which one? Say “number 1” to “number {n}” – or click one.",
      keineTreffer: "Found nothing matching “{titel}”", nichtsZumWeiterschauen: "Nothing to continue watching",
      frageTitel: "What should I open?", frageFolge: "Which episode?", frageSerie: "Which show?",
      abgebrochen: "Okay, cancelled", folgeGehtNicht: "I can't open that episode directly here – showing the series",
      hilfe: "Try “Open One Piece”, “Season 2 episode 5”, “Next episode”, “Pause”, “Forward 30 seconds”, “Skip intro” or “Upscaling on”."
    },
    fr: {
      pause: "En pause", abspielen: "Lecture", stumm: "Son basculé", lauter: "Plus fort", leiser: "Moins fort",
      vollbild: "Plein écran basculé", naechste: "Épisode suivant", vorherige: "Épisode précédent",
      folge: "Saison {staffel}, épisode {folge}", vor: "Avance de {n} secondes", zurueck: "Recul de {n} secondes",
      intro: "Intro passée", introFehlt: "Aucune intro connue pour cet épisode",
      upscalingAn: "Upscaling activé", upscalingAus: "Upscaling désactivé", upscalingLizenz: "Accepte d'abord la licence NVIDIA dans les réglages pour RTX Video",
      nichtsLaeuft: "Rien n'est en lecture", nurSpieler: "Ça ne marche que dans le lecteur ELFIX",
      oeffne: "J'ouvre « {titel} »", oeffneFolge: "J'ouvre « {titel} », saison {staffel}, épisode {folge}",
      weiterschauen: "On reprend « {titel} »", sucht: "Je cherche « {titel} » …",
      auswahl: "Lequel ? Dis « numéro 1 » à « numéro {n} » – ou clique dessus.",
      keineTreffer: "Rien trouvé pour « {titel} »", nichtsZumWeiterschauen: "Rien à reprendre",
      frageTitel: "Qu'est-ce que j'ouvre ?", frageFolge: "Quel épisode ?", frageSerie: "De quelle série ?",
      abgebrochen: "D'accord, annulé", folgeGehtNicht: "Je ne peux pas ouvrir cet épisode directement – voici la série",
      hilfe: "Dis par exemple « Ouvre One Piece », « Saison 2 épisode 5 », « Épisode suivant », « Pause », « Avance de 30 secondes », « Passe l'intro » ou « Active l'upscaling »."
    },
    es: {
      pause: "En pausa", abspielen: "Reproduciendo", stumm: "Sonido cambiado", lauter: "Más alto", leiser: "Más bajo",
      vollbild: "Pantalla completa cambiada", naechste: "Siguiente episodio", vorherige: "Episodio anterior",
      folge: "Temporada {staffel}, episodio {folge}", vor: "Adelanta {n} segundos", zurueck: "Atrás {n} segundos",
      intro: "Saltando la intro", introFehlt: "No se conoce la intro de este episodio",
      upscalingAn: "Escalado activado", upscalingAus: "Escalado desactivado", upscalingLizenz: "Acepta primero la licencia de NVIDIA en los ajustes para RTX Video",
      nichtsLaeuft: "No se está reproduciendo nada", nurSpieler: "Eso solo funciona en el reproductor de ELFIX",
      oeffne: "Abriendo «{titel}»", oeffneFolge: "Abriendo «{titel}», temporada {staffel}, episodio {folge}",
      weiterschauen: "Seguimos con «{titel}»", sucht: "Buscando «{titel}» …",
      auswahl: "¿Cuál? Di «número 1» a «número {n}», o haz clic en una.",
      keineTreffer: "No encontré nada para «{titel}»", nichtsZumWeiterschauen: "No hay nada para seguir viendo",
      frageTitel: "¿Qué abro?", frageFolge: "¿Qué episodio?", frageSerie: "¿De qué serie?",
      abgebrochen: "Vale, cancelado", folgeGehtNicht: "No puedo abrir ese episodio directamente; te muestro la serie",
      hilfe: "Prueba «Abre One Piece», «Temporada 2 episodio 5», «Siguiente episodio», «Pausa», «Adelanta 30 segundos», «Salta la intro» o «Activa el escalado»."
    },
    it: {
      pause: "In pausa", abspielen: "Riproduzione", stumm: "Audio commutato", lauter: "Più alto", leiser: "Più basso",
      vollbild: "Schermo intero commutato", naechste: "Prossimo episodio", vorherige: "Episodio precedente",
      folge: "Stagione {staffel}, episodio {folge}", vor: "Avanti di {n} secondi", zurueck: "Indietro di {n} secondi",
      intro: "Salto la sigla", introFehlt: "Nessuna sigla nota per questo episodio",
      upscalingAn: "Upscaling attivo", upscalingAus: "Upscaling disattivato", upscalingLizenz: "Accetta prima la licenza NVIDIA nelle impostazioni per RTX Video",
      nichtsLaeuft: "Non è in riproduzione nulla", nurSpieler: "Funziona solo nel player di ELFIX",
      oeffne: "Apro «{titel}»", oeffneFolge: "Apro «{titel}», stagione {staffel}, episodio {folge}",
      weiterschauen: "Riprendo «{titel}»", sucht: "Cerco «{titel}» …",
      auswahl: "Quale? Di «numero 1»–«numero {n}», oppure cliccane una.",
      keineTreffer: "Non ho trovato nulla per «{titel}»", nichtsZumWeiterschauen: "Niente da riprendere",
      frageTitel: "Cosa apro?", frageFolge: "Quale episodio?", frageSerie: "Di quale serie?",
      abgebrochen: "Ok, annullato", folgeGehtNicht: "Non posso aprire direttamente quell'episodio: ti mostro la serie",
      hilfe: "Prova «Apri One Piece», «Stagione 2 episodio 5», «Prossimo episodio», «Pausa», «Avanti di 30 secondi», «Salta la sigla» o «Attiva upscaling»."
    }
  };

  function antwort(schluessel, sprache = "de", werte = {}) {
    const vorlage = (TEXTE[sprache] || TEXTE.de)[schluessel] || TEXTE.de[schluessel] || "";
    return vorlage.replace(/\{(\w+)\}/g, (_ganz, name) => (werte[name] === undefined ? "" : String(werte[name])));
  }

  return { SPRACHEN, flach, verstehen, auswahl, ersteZahl, zahlLesen, titelPunkte, antwort, TEXTE };
}));
