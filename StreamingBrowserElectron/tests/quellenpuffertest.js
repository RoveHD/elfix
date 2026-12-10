"use strict";
/*
 * Quellenpuffer des Hochrechners (10.12.2026): Node laedt die Stuecke der
 * Hoster-Quelle ganz und speist sie ffmpeg ueber Named Pipes. Hier ohne Netz
 * und ohne Hoster - ein falscher Abruf liefert die Listen und Stuecke.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { Quellenpuffer, medienlisteLesen, listeUmschreiben, endung } = require("../src/quellenpuffer");
const regeln = require("../src/hochrechner");

let bestanden = 0;
const pruefungen = [];
const pruefe = (name, fn) => pruefungen.push({ name, fn });

const BILD = ["#EXTM3U", "#EXT-X-VERSION:6", "#EXT-X-TARGETDURATION:12", "#EXT-X-PLAYLIST-TYPE:VOD",
  '#EXT-X-MAP:URI="init-v1.mp4"',
  "#EXTINF:12.000,", "seg-1-v1.m4s?t=a", "#EXTINF:12.000,", "seg-2-v1.m4s?t=b",
  "#EXTINF:12.000,", "seg-3-v1.m4s?t=c", "#EXTINF:6.500,", "seg-4-v1.m4s?t=d", "#EXT-X-ENDLIST"].join("\n");
const TON = BILD.replace(/v1/g, "a1");

function falscherAbruf({ fehlschlaege = {}, verzoegerung = 0 } = {}) {
  const abrufe = [];
  const abruf = async (adresse, optionen = {}) => {
    abrufe.push({ adresse, kopf: optionen.headers });
    if (verzoegerung) await new Promise((r) => setTimeout(r, verzoegerung));
    if (fehlschlaege[adresse] > 0) {
      fehlschlaege[adresse]--;
      return { ok: false, status: 503, url: adresse, text: async () => "", arrayBuffer: async () => new ArrayBuffer(0) };
    }
    const text = adresse.endsWith("bild.m3u8") ? BILD : adresse.endsWith("ton.m3u8") ? TON : `INHALT:${new URL(adresse).pathname.split("/").pop()}`;
    return { ok: true, status: 200, url: adresse, text: async () => text,
      arrayBuffer: async () => { const b = Buffer.from(text); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } };
  };
  return { abruf, abrufe };
}

pruefe("Medienliste: Stuecke, Dauern, Init; Endungen bleiben (ffmpeg verlangt sie)", () => {
  const liste = medienlisteLesen(BILD, "https://cdn.example/x/bild.m3u8");
  assert.equal(liste.stuecke.length, 4);
  assert.deepEqual(liste.dauern, [12, 12, 12, 6.5]);
  assert.equal(liste.init, "https://cdn.example/x/init-v1.mp4");
  assert.equal(liste.bereich, false);
  const neu = listeUmschreiben(liste, "https://cdn.example/x/bild.m3u8", "/quelle/t/bild");
  assert.match(neu, /#EXT-X-MAP:URI="\/quelle\/t\/bild\/init\.mp4"/);
  assert.match(neu, /\n\/quelle\/t\/bild\/0\.m4s\n/);
  assert.match(neu, /\n\/quelle\/t\/bild\/3\.m4s\n#EXT-X-ENDLIST/);
  assert.doesNotMatch(neu, /cdn\.example/);
  assert.equal(endung("https://x/a.ts?t=1"), "ts");
  assert.equal(endung("https://x/ohne"), "ts");
  assert.equal(medienlisteLesen("#EXTINF:4,\n#EXT-X-BYTERANGE:100@0\na.ts", "https://x/").bereich, true);
});

pruefe("Stelle: Stueck und Beginn je Spur (fuer -ss relativ zum gespeisten Stueck)", async () => {
  const { abruf } = falscherAbruf();
  const p = await new Quellenpuffer({ abruf, spuren: { bild: "https://cdn.example/bild.m3u8" } }).vorbereiten();
  assert.deepEqual(p.stelle("bild", 0), { n: 0, beginn: 0 });
  assert.deepEqual(p.stelle("bild", 11.9), { n: 0, beginn: 0 });
  assert.deepEqual(p.stelle("bild", 12), { n: 1, beginn: 12 });
  assert.deepEqual(p.stelle("bild", 300), { n: 3, beginn: 36 });
  p.beenden();
});

pruefe("Abruf: mit Referer/Agent, Vorlauf in Reihe, ein Stueck nur einmal geladen", async () => {
  const { abruf, abrufe } = falscherAbruf();
  const p = await new Quellenpuffer({ abruf, referer: "https://hoster/", agent: "A",
    spuren: { bild: "https://cdn.example/bild.m3u8" }, vorlauf: 2 }).vorbereiten();
  const roh = await p.stueck("bild", 0);
  assert.equal(String(roh), "INHALT:seg-1-v1.m4s");
  await new Promise((r) => setTimeout(r, 30));
  const stuecke = abrufe.filter((a) => /seg-/.test(a.adresse)).map((a) => a.adresse.split("/").pop());
  assert.deepEqual(stuecke, ["seg-1-v1.m4s?t=a", "seg-2-v1.m4s?t=b", "seg-3-v1.m4s?t=c"]);
  assert.equal(abrufe[0].kopf.referer, "https://hoster/");
  assert.equal(abrufe[0].kopf["user-agent"], "A");
  await p.stueck("bild", 1);
  assert.equal(abrufe.filter((a) => /seg-2/.test(a.adresse)).length, 1, "aus dem Speicher");
  p.beenden();
});

pruefe("Abruf: Fehler des Hosters wird wiederholt, nach allen Versuchen gemeldet und nicht behalten", async () => {
  const adresse = "https://cdn.example/seg-1-v1.m4s?t=a";
  const { abruf } = falscherAbruf({ fehlschlaege: { [adresse]: 2 } });
  const p = await new Quellenpuffer({ abruf, spuren: { bild: "https://cdn.example/bild.m3u8" }, vorlauf: 0 }).vorbereiten();
  assert.equal(String(await p.stueck("bild", 0)), "INHALT:seg-1-v1.m4s", "dritter Versuch traegt");
  const { abruf: immer } = falscherAbruf({ fehlschlaege: { [adresse]: 99 } });
  const q = await new Quellenpuffer({ abruf: immer, spuren: { bild: "https://cdn.example/bild.m3u8" }, vorlauf: 0, versuche: 2 }).vorbereiten();
  await assert.rejects(q.stueck("bild", 0), /503/);
  assert.equal(q.speicher.size, 0, "ein Fehler bleibt nicht im Speicher");
  p.beenden(); q.beenden();
});

pruefe("Byte-Bereiche: der Puffer lehnt ab, der Dienst nimmt dann den Hoster direkt", async () => {
  const abruf = async (adresse) => ({ ok: true, status: 200, url: adresse, text: async () => "#EXTM3U\n#EXTINF:4,\n#EXT-X-BYTERANGE:100@0\na.ts" });
  await assert.rejects(new Quellenpuffer({ abruf, spuren: { bild: "https://x/l.m3u8" } }).vorbereiten(), /Byte-Bereiche/);
  const dienst = fs.readFileSync(path.join(__dirname, "../src/hochrechner-dienst.js"), "utf8");
  assert.match(dienst, /Quellenpuffer aus \(/);
  assert.match(dienst, /eingang = await this\.quellRohre\(sitzung, ab, lauf\);/);
});

pruefe("Named Pipe: Init und Stuecke ab der Startstelle in Reihenfolge, dann Ende", async () => {
  if (process.platform !== "win32") return;
  const { abruf } = falscherAbruf();
  const p = await new Quellenpuffer({ abruf, spuren: { bild: "https://cdn.example/bild.m3u8" } }).vorbereiten();
  const rohr = path.join("\\\\.\\pipe\\", `elfix-quellenpuffertest-${process.pid}-${Date.now()}`);
  const server = await p.rohrOeffnen("bild", 2, rohr);
  const inhalt = await new Promise((fertig, fehler) => {
    const teile = [];
    const c = net.connect(rohr);
    c.on("data", (b) => teile.push(b));
    c.on("end", () => fertig(Buffer.concat(teile).toString()));
    c.on("error", fehler);
  });
  assert.equal(inhalt, "INHALT:init-v1.mp4INHALT:seg-3-v1.m4sINHALT:seg-4-v1.m4s");
  server.close(); p.beenden();
});

pruefe("ffmpeg-Eingang: Pipes ohne Netzoptionen, -ss je Spur, Ton aus dem zweiten Eingang", () => {
  const a = regeln.ajiArgumente({ quelle: "http://127.0.0.1/x.m3u8", referer: "https://r/", agent: "A", ab: 75, rohr: "R",
    ordner: "o", ajiOrdner: "a", eingang: { bild: "\\\\.\\pipe\\b", ton: "\\\\.\\pipe\\t", versatzBild: 12, versatzTon: 0 } });
  const h = a.holen;
  for (const netz of ["-headers", "-rw_timeout", "-http_persistent", "-seg_max_retry", "-reconnect"]) assert.ok(!h.includes(netz), netz);
  assert.deepEqual(h.slice(h.indexOf("-ss"), h.indexOf("-ss") + 2), ["-ss", "12"]);
  assert.equal(h.filter((x) => x === "-ss").length, 1, "Ton beginnt genau am Stueck: kein -ss");
  assert.equal(h.filter((x) => x === "-readrate").length, 2, "die Bremse gilt fuer beide Eingaenge");
  assert.equal(h[h.indexOf("-i") + 1], "\\\\.\\pipe\\b");
  assert.equal(h[h.lastIndexOf("-i") + 1], "\\\\.\\pipe\\t");
  assert.deepEqual(h.slice(h.indexOf("-map"), h.indexOf("-map") + 4), ["-map", "0:v:0", "-map", "1:a:0?"]);
  const alt = regeln.ajiArgumente({ quelle: "https://q/x.m3u8", ab: 75, rohr: "R", ordner: "o", ajiOrdner: "a" }).holen;
  assert.ok(alt.includes("-rw_timeout") && alt.includes("300") && alt.includes("0:a:0?"), "ohne Puffer wie bisher");
});

(async () => {
  for (const { name, fn } of pruefungen) {
    try { await fn(); bestanden++; console.log(`OK    ${name}`); } catch (fehler) { console.log(`FAIL  ${name}\n      ${fehler.message}`); }
  }
  console.log(`\n${bestanden}/${pruefungen.length} bestanden`);
  process.exit(bestanden === pruefungen.length ? 0 : 1);
})();
