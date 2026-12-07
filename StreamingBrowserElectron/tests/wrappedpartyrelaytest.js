"use strict";

// Die Rueckblick-Party am echten Relay: teilen, holen, blaettern, zurueckziehen -
// und nichts davon erreicht einen anderen Raum.

const crypto = require("node:crypto");
const WS = require("../../sync-server/node_modules/ws");

const PORT = Number(process.env.TESTPORT) || 8799;
const ADRESSE = `ws://127.0.0.1:${PORT}`;
const RAUM = "wrapped-party";
const KARTE = { v: 1, jahr: 2026, sekunden: 360000, folgen: 300, titel: [{ titel: "Black Clover", sekunden: 100 }] };

let bestanden = 0;

function nachweis(name) {
  return crypto.createHash("sha256").update(name).digest("base64url");
}

function client(name) {
  const eingang = [];
  const wartende = [];
  let socket;

  function empfangen(meldung) {
    eingang.push(meldung);
    for (let i = wartende.length - 1; i >= 0; i -= 1) {
      const warte = wartende[i];
      if (eingang.length <= warte.ab || !warte.passt(meldung)) continue;
      clearTimeout(warte.timer);
      wartende.splice(i, 1);
      warte.resolve(meldung);
    }
  }

  return {
    name,
    eingang,
    marke() { return eingang.length; },
    senden(meldung) { socket.send(JSON.stringify(meldung)); },
    warten(ab, passt, was) {
      const vorhanden = eingang.slice(ab).find(passt);
      if (vorhanden) return Promise.resolve(vorhanden);
      return new Promise((resolve, reject) => {
        const warte = { ab, passt, resolve, timer: null };
        warte.timer = setTimeout(() => {
          const index = wartende.indexOf(warte);
          if (index >= 0) wartende.splice(index, 1);
          reject(new Error(`Zeitueberschreitung: ${name} wartet auf ${was}`));
        }, 2500);
        warte.timer.unref?.();
        wartende.push(warte);
      });
    },
    async verbinden() {
      socket = new WS(ADRESSE);
      socket.on("message", (roh) => empfangen(JSON.parse(String(roh))));
      await new Promise((resolve, reject) => {
        socket.once("open", resolve);
        socket.once("error", reject);
      });
      const ab = eingang.length;
      this.senden({ type: "join", room: this.raum || RAUM, name, deviceProof: nachweis(name) });
      return this.warten(ab, (m) => m.type === "state" && m.you, "Raumbeitritt");
    },
    schliessen() { socket?.close(); }
  };
}

/**
 * Eine Chat-Marke ueber denselben Socket hinterherschicken. Kommt sie zurueck,
 * hat das Relay den Befehl davor sicher verarbeitet - ohne feste Pause und
 * ohne vorwegzunehmen, was dabei herauskam.
 */
async function abwarten(geraet, ab) {
  const marker = `skip-marker-${crypto.randomUUID()}`;
  geraet.senden({ type: "chat", text: marker });
  await geraet.warten(ab, (m) => m.type === "chat" && m.text === marker, "Ordnungsmarkierung");
}

function pruefen(bedingung, text) {
  if (!bedingung) throw new Error(text);
  bestanden += 1;
}

(async () => {
  const anna = client("Party Anna");
  const ben = client("Party Ben");
  const fremd = client("Party Fremd");
  fremd.raum = "anderer-raum";
  try {
    await anna.verbinden();
    await ben.verbinden();
    await fremd.verbinden();

    let ab = ben.marke();
    anna.senden({ type: "wrapped:teilen", jahr: 2026, karte: KARTE });
    const erster = await ben.warten(ab, (m) => m.type === "wrapped:stand" && m.teilnehmer.length === 1, "Annas Karte");
    pruefen(erster.teilnehmer[0].name === "Party Anna" && erster.teilnehmer[0].karte.folgen === 300,
      "Ben sieht Annas Karte");

    ab = ben.marke();
    ben.senden({ type: "wrapped:holen" });
    const geholt = await ben.warten(ab, (m) => m.type === "wrapped:stand", "Stand auf Nachfrage");
    pruefen(geholt.jahr === 2026 && geholt.teilnehmer.length === 1, "Holen liefert den Stand");

    ab = anna.marke();
    ben.senden({ type: "wrapped:teilen", jahr: 2026, karte: { ...KARTE, folgen: 400 } });
    const zwei = await anna.warten(ab, (m) => m.type === "wrapped:stand" && m.teilnehmer.length === 2, "zwei Karten");
    pruefen(zwei.teilnehmer.some((t) => t.karte.folgen === 400), "Anna sieht Bens Karte");

    ab = ben.marke();
    anna.senden({ type: "wrapped:stelle", stelle: 3 });
    const stelle = await ben.warten(ab, (m) => m.type === "wrapped:stelle", "Blaettern");
    pruefen(stelle.stelle === 3 && stelle.von === "Party Anna", "Anna blaettert fuer Ben mit");

    ab = anna.marke();
    ben.senden({ type: "wrapped:zurueckziehen" });
    const weg = await anna.warten(ab, (m) => m.type === "wrapped:stand" && m.teilnehmer.length === 1, "Zurueckziehen");
    pruefen(weg.teilnehmer[0].name === "Party Anna", "Ben ist draussen, Anna bleibt");

    // Ordnung: eine Chatmarke im fremden Raum - kommt sie an, waere eine
    // Party-Nachricht davor auch angekommen.
    const marker = `marke-${crypto.randomUUID()}`;
    ab = fremd.marke();
    fremd.senden({ type: "chat", text: marker });
    await fremd.warten(ab, (m) => m.type === "chat" && m.text === marker, "Marke");
    pruefen(!fremd.eingang.some((m) => String(m.type).startsWith("wrapped:")), "Ein anderer Raum sieht nichts");

    console.log(`OK Rueckblick-Party am Relay: ${bestanden} Pruefungen`);
  } catch (fehler) {
    console.error(`FAIL ${fehler.message}`);
    process.exitCode = 1;
  } finally {
    anna.schliessen();
    ben.schliessen();
    fremd.schliessen();
  }
})();
