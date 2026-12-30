"use strict";

/*
 * "Hey ELFIX, wechsle zu Mia" - die paar Saetze ueber Profile und Freunde.
 *
 * Mit festen Regeln und nicht ueber das Sprachmodell: die Namen kennt nur die
 * App, und ein falsch verstandener Wechsel startet ELFIX neu.
 */

const befehle = require("../shared/sprachbefehle");

const FUELL = /^(?:(?:zu|zum|zur|auf|in|ins|dem|das|den|die|mein|meine|meinen|meinem|unser|profil|von|freund|freundin|to|the|my|profile|friend)\s+)+/;
const sauber = (name) => String(name || "").replace(FUELL, "").replace(/\s+(?:profil|profile|bitte|please|mal|doch|jetzt|now)$/g, "").trim();

/**
 * @param namen { profile: string[], freunde: string[] }
 * @returns {{aktion: "wechseln"|"einladen"|"mitschauen"|"wer_ist_da", name: string}|null}
 */
function verstehen(satz, namen = {}) {
  const s = befehle.flach(satz).replace(/^(?:kannst du|kannst|bitte|can you|please)\s+/, "").replace(/\s+(?:bitte|please)$/, "").trim();
  if (!s) return null;
  const kennt = (liste, name) => (liste || []).some((n) => befehle.titelPunkte(name, n) >= 0.6);
  const treffer = (...muster) => { for (const m of muster) { const t = s.match(m); if (t) return sauber(t[1] || ""); } return null; };

  if (!/party|raum|room/.test(s) && /^(?:wer|welche freunde|who)\b.*\b(?:online|on|da)$/.test(s)) return { aktion: "wer_ist_da", name: "" };

  const ohneParty = s.replace(/\s+(?:zur|zu einer|zu meiner|in die|in meine|to the|to my|to a)\s+(?:watch ?party|party|runde)\b/, "");
  const laden = ((m) => (m ? sauber(m[1]) : null))(ohneParty.match(/^(?:lad|lade|ladt|ladet)\s+(.+)\s+ein$/) || ohneParty.match(/^(.+?)\s+einladen$/) || ohneParty.match(/^invite\s+(.+)$/));
  if (laden !== null && (kennt(namen.freunde, laden) || /^(?:lad|lade|invite)\b/.test(s))) return { aktion: "einladen", name: laden };

  const mit = treffer(/^frag(?:e)?\s+(.+?)\s+ob\s+ich\s+mit(?:schauen|gucken|schaun|sehen)\b/, /^(?:ich (?:will|mochte|moechte|wurde gern|wuerde gern)\s+)?(?:bei|mit)\s+(.+?)\s+(?:mitschauen|mitgucken|mitschaun)$/, /^ask\s+(.+?)\s+(?:if|whether)\s+i\s+can\s+(?:watch|join)\b/);
  if (mit !== null && kennt(namen.freunde, mit)) return { aktion: "mitschauen", name: mit };

  const wechsel = treffer(/^(?:wechs(?:el|le|ele|eln)|geh|schalt(?:e)?|switch|change)\s+(?:um\s+)?((?:zu|zum|zur|auf|in|ins|to)\s+.+)$/, /^(?:profil\s+)(?:wechseln\s+(?:zu|auf)\s+)?(.+?)(?:\s+(?:offnen|oeffnen))?$/, /^(?:offne|oeffne|open)\s+(?:das\s+)?profil\s+(.+)$/);
  // Ohne das Wort "Profil" nur, wenn es den Namen gibt: "wechsle zu Deutsch"
  // meint die Fassung.
  const genau = (name) => (namen.profile || []).some((n) => befehle.titelPunkte(name, n) >= 0.8);
  if (wechsel && (genau(wechsel) || (/\bprofile?\b/.test(s) && kennt(namen.profile, wechsel)))) return { aktion: "wechseln", name: wechsel };
  return null;
}

module.exports = { verstehen };
