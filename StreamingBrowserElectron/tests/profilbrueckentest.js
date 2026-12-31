"use strict";
// Profile auf Android: die echte Bruecke aus dem Paket der App, geladen mit dem
// echten Lader und den echten Node-Bausteinen (kern-host.js, kern-knoten.js).
// Java ist nachgebaut: ein Ordner im Speicher, gefuehrt allein ueber die
// Ereignisse der Bruecke - genau das, was Profile.java damit tut.

const crypto = require("crypto");
const WS = require("../../sync-server/node_modules/ws");
const schutz = require("../src/profil-schutz");
const { kernStarten } = require("./androidkern");

let fehler = 0;
function pruefe(name, bedingung, detail) {
  if (!bedingung) fehler += 1;
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail && !bedingung ? "   -> " + detail : ""}`);
}

/** Der Ordner der App - ueberlebt "Neustarts", wie auf dem Geraet. */
const platte = { dateien: {}, ordner: [] };
const seiten = {};
let laeufe = 0;

function start({ name = "Wohnzimmer", fernseher = true, jetzt = null } = {}) {
  const staende = [];
  const rufeKern = kernStarten({
    jetzt,
    // Die Vorschlaege selbst sind nicht Gegenstand dieser Probe, nur ihre Auskunft zur FSK.
    ersatz: { "empfehlung-bruecke": `module.exports = { fskBekannt: (u) => window.FSK.bekannt(u), fskHolen: (p, u) => window.FSK.holen(p, u) };` },
    // Das ist Profile.java: Datei schreiben, Ordner bewegen - sonst nichts.
    ereignis(art, wert) {
      if (art === "profil:datei") {
        platte.dateien[wert.pfad] = wert.text;
        const teile = wert.pfad.split("/");
        if (teile.length === 3 && !platte.ordner.includes(teile[1])) platte.ordner.push(teile[1]);
      }
      if (art === "profil:ordner") {
        platte.ordner = platte.ordner.filter((o) => o !== wert.von);
        if (wert.nach) platte.ordner.push(wert.nach);
        delete platte.dateien[`profile/${wert.von}/profil.json`];
      }
      if (art === "profil:stand") staende.push(wert);
    },
    fenster: { FSK: {
      bekannt: (u) => (seiten[u] && seiten[u].da ? seiten[u].fsk : undefined),
      holen: async (p, u) => { laeufe += 1; if (!seiten[u]) return undefined; seiten[u].da = true; return seiten[u].fsk; }
    } }
  });
  const rufe = (was, ...werte) => rufeKern(`profil-bruecke.${was}`, ...werte);
  return rufe("starten", { dateien: { ...platte.dateien }, ordner: [...platte.ordner], fernseher, name }).then((stand) => ({ rufe, stand, staende }));
}

const liste = () => JSON.parse(platte.dateien["profile.json"]);
// Jedes Mal eine Viertelstunde weiter: sonst gilt der Wechsel von eben noch als gerade geschehen.
let uhr = Date.now();
const spaeter = () => (uhr += 15 * 60 * 1000);
/** Wie am Rechner: PIN, Kinderprofil und Limit kommen ueber die Liste herein. */
function einrichten(id, felder) {
  const l = liste();
  Object.assign(id === "haupt" ? l.haupt : l.profile.find((p) => p.id === id), felder);
  platte.dateien["profile.json"] = JSON.stringify(l);
}
const warteBis = async (bedingung, ms = 8000) => {
  for (const bis = Date.now() + ms; Date.now() < bis; await new Promise((r) => setTimeout(r, 40))) if (bedingung()) return true;
  return false;
};

(async () => {
  // --- Ein Geraet mit nur einem Menschen: nichts aendert sich ---
  let tv = await start();
  pruefe("Ohne Profile ist sofort offen", tv.stand.gesperrt === false && tv.stand.profile.length === 1, JSON.stringify(tv.stand));
  pruefe("Das Hauptprofil heisst nach dem Geraetenamen", tv.stand.profile[0].name === "Wohnzimmer", tv.stand.profile[0].name);

  // --- Anlegen und wechseln ---
  const neu = await tv.rufe("anlegen", { name: "Lena" }, "");
  pruefe("Ein Profil laesst sich anlegen", neu.ok && /^[0-9a-f]{12}$/.test(neu.id), JSON.stringify(neu));
  const lena = neu.id;
  pruefe("Es hat seinen eigenen Ordner", platte.ordner.includes(lena), platte.ordner.join());
  pruefe("Es hat einen eigenen Schluessel", Boolean(liste().profile[0].key));
  pruefe("Der Schluessel verlaesst den Kern nur in die Datei", !JSON.stringify([neu, ...tv.staende]).includes(liste().profile[0].key));
  const doppelt = await tv.rufe("anlegen", { name: "Lena" }, "");
  pruefe("Denselben Namen gibt es nicht zweimal", doppelt.ok === false && doppelt.text.length > 5, JSON.stringify(doppelt));
  const wechsel = await tv.rufe("wechseln", lena, "");
  pruefe("Wechseln verlangt einen Neustart", wechsel.ok && wechsel.neustart === true);
  tv = await start();
  pruefe("Nach dem Neustart ist Lena offen, ohne noch einmal zu fragen",
    tv.stand.gesperrt === false && tv.stand.profile.find((p) => p.aktiv).id === lena, JSON.stringify(tv.stand));
  tv = await start({ jetzt: spaeter() });
  pruefe("Beim naechsten Start fragt der Fernseher", tv.stand.gesperrt === true);
  const selbst = await tv.rufe("wechseln", lena, "");
  pruefe("Dasselbe Profil geht ohne Neustart auf", selbst.offen === true && selbst.stand.gesperrt === false);
  await tv.rufe("fragen", false, "");
  tv = await start({ jetzt: spaeter() });
  pruefe("Abgeschaltet wird nicht mehr gefragt", tv.stand.gesperrt === false && tv.stand.fragen === false);

  // --- PIN ---
  einrichten("haupt", { pin: schutz.pinErzeugen("4711") });
  tv = await start({ jetzt: spaeter() });
  const ohne = await tv.rufe("wechseln", "haupt", "");
  pruefe("Zum Hauptprofil verlangt er die PIN", ohne.ok === false && ohne.pinVon && ohne.pinVon.id === "haupt", JSON.stringify(ohne));
  const falsch = await tv.rufe("wechseln", "haupt", "0000");
  pruefe("Eine falsche PIN oeffnet nichts", falsch.ok === false && /stimmt nicht/.test(falsch.text), falsch.text);
  const richtig = await tv.rufe("wechseln", "haupt", "4711");
  pruefe("Die am Rechner gesetzte PIN passt hier (scrypt)", richtig.ok && richtig.neustart, JSON.stringify(richtig));
  pruefe("Die PIN steht nie im Stand", !JSON.stringify(richtig.stand).includes(liste().haupt.pin.hash || "~"));
  tv = await start({ jetzt: spaeter() });
  pruefe("Mit PIN bleibt das Hauptprofil beim Start zu", tv.stand.gesperrt === true);
  for (let i = 0; i < 6; i += 1) await tv.rufe("wechseln", "haupt", "1111");
  const gesperrt = await tv.rufe("wechseln", "haupt", "4711");
  pruefe("Nach vielen falschen wartet auch die richtige", gesperrt.ok === false && /Warte/.test(gesperrt.text), gesperrt.text);
  tv = await start({ jetzt: spaeter() });
  pruefe("Ein Neustart umgeht die Wartezeit nicht", liste().pinFehler ? liste().pinFehler.n > 0 : false, JSON.stringify(Object.keys(liste())));

  // --- Kinderprofil und Zeitlimit ---
  einrichten("haupt", { pin: null });
  einrichten(lena, { kind: { fsk: 6 }, limit: { minuten: 60, von: "", bis: "" } });
  { const l = liste(); l.aktiv = lena; l.gewechselt = Date.now(); l.pinFehler = { n: 0, bis: 0 }; platte.dateien["profile.json"] = JSON.stringify(l); }
  tv = await start();
  seiten["https://s.to/serie/stream/bluey"] = { fsk: 0, da: false };
  seiten["https://s.to/serie/stream/conni"] = { fsk: 6, da: false };
  seiten["https://s.to/serie/stream/gore"] = { fsk: 18, da: false };
  pruefe("Kinderprofil: FSK 6 geht auf", await tv.rufe("verboten", "sto", "https://s.to/serie/stream/conni", []) === "");
  pruefe("Kinderprofil: FSK 18 bleibt zu", /ab 18/.test(await tv.rufe("verboten", "sto", "https://s.to/serie/stream/gore", [])));
  pruefe("Kinderprofil: ohne Freigabe bleibt es zu", (await tv.rufe("verboten", "sto", "https://s.to/serie/stream/fremd", [])).length > 5);
  pruefe("Kinderprofil: YouTube bleibt zu", (await tv.rufe("verboten", "yt", "https://www.youtube.com/watch?v=x", [])).length > 5);
  const reihen = await tv.rufe("filtern", [{ url: "https://s.to/serie/stream/gore" }, { url: "https://s.to/serie/stream/conni" }, { items: [{ url: "https://s.to/serie/stream/gore" }] }]);
  pruefe("Kinderprofil: Vorschlaege sind gefiltert", reihen.length === 2 && reihen[1].items.length === 0, JSON.stringify(reihen));
  const suche = await tv.rufe("sucheFiltern", Object.keys(seiten).map((url) => ({ provider: "sto", url })));
  pruefe("Kinderprofil: die Suche zeigt nur Erlaubtes", suche.includes("https://s.to/serie/stream/conni") && !suche.includes("https://s.to/serie/stream/gore"), suche.join());

  const jetzt = new Date();
  const sitzung = (sekunden) => [{ id: "a", begonnenAm: new Date(Math.max(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()).getTime(), jetzt - 1000)).toISOString(), sekunden }];
  pruefe("Zeitlimit: 30 von 60 Minuten lassen 30 uebrig", (await tv.rufe("zeit", sitzung(1800))).rest === 30, JSON.stringify(await tv.rufe("zeit", sitzung(1800))));
  pruefe("Zeitlimit: danach geht nichts mehr auf", (await tv.rufe("verboten", "sto", "https://s.to/serie/stream/conni", sitzung(4000))).length > 5);
  const mehr = await tv.rufe("zeitmehr", 30, "", sitzung(4000));
  pruefe("Mehr Zeit gilt ab jetzt", mehr.ok && (await tv.rufe("zeit", sitzung(4000))).rest === 30, JSON.stringify([mehr, await tv.rufe("zeit", sitzung(4000))]));

  // --- Gast ---
  const gast = await tv.rufe("gast", "");
  pruefe("Der Gast bekommt einen Neustart", gast.ok && gast.neustart, JSON.stringify(gast));
  tv = await start();
  pruefe("Und ist danach offen", tv.stand.profile.find((p) => p.aktiv).gast === true, JSON.stringify(tv.stand.profile));
  await tv.rufe("wechseln", "haupt", "");
  tv = await start();

  // --- Abgleich mit dem Rechner ueber ein echtes Relay ---
  const { Geraeteabgleich } = require("../src/geraete");
  const { haushaltSchluessel, vereinen } = require("../src/profile");
  const schluessel = require("../src/geraete-schluessel").erzeugen();
  const relay = { serverUrl: `ws://127.0.0.1:${process.env.TESTPORT || 8799}`, enabled: true };
  let amRechner = { haupt: { name: "Rechner", at: 1 }, profile: [], weg: [] };
  const rechner = new Geraeteabgleich({ WebSocketImpl: WS, onWatchparty: (fremd) => { amRechner = vereinen(amRechner, fremd); return false; } });
  const geheim = (id) => crypto.createHash("sha256").update(id).digest("base64url");
  rechner.konfigurieren({ ...relay, schluessel: haushaltSchluessel(schluessel), geraetId: "rechner-1", geraetName: "PC", geraetTyp: "pc", geraetGeheimnis: geheim("rechner-1") });
  rechner.watchpartySetzen(amRechner);
  await tv.rufe("konfigurieren", { ...relay, schluessel, geraetId: "tv-1", geraetName: "TV", geraetTyp: "tv", geraetGeheimnis: geheim("tv-1") });
  pruefe("Ein am Fernseher angelegtes Profil kommt am Rechner an", await warteBis(() => amRechner.profile.some((p) => p.id === lena)), JSON.stringify(amRechner.profile.map((p) => p.name)));
  const { id: tom } = await tv.rufe("anlegen", { name: "Tom" }, "");
  pruefe("Auch eines, das spaeter dazukommt", await warteBis(() => amRechner.profile.some((p) => p.id === tom)));
  amRechner = vereinen(amRechner, { ...amRechner, profile: amRechner.profile.filter((p) => p.id !== tom), weg: [{ id: tom, at: Date.now() + 10 }] });
  rechner.watchpartySetzen(amRechner);
  pruefe("Am Rechner geloescht verschwindet es am Fernseher", await warteBis(() => !liste().profile.some((p) => p.id === tom)));
  tv = await start();
  pruefe("Sein Ordner liegt danach im Papierkorb", !platte.ordner.includes(tom) && platte.ordner.some((o) => o.startsWith("geloescht-") && o.endsWith(tom)), platte.ordner.join());

  console.log(`\n${fehler ? `${fehler} FEHLER` : "Alles in Ordnung"}`);
  process.exit(fehler ? 1 : 0);
})().catch((f) => { console.error("FAIL ", f); process.exit(1); });
