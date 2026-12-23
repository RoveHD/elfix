"use strict";
// Das KI-Bild des Hochrechners liegt ueber dem laufenden Original und muss es
// einholen (ueberAbgleichen in spieler.js). Am 17. und 22.12.2026 sprang es dem
// Film 8-10 Minuten hinterher: ein 4K-Sprung dauert laenger als die erlaubte
// Abweichung. Hier laeuft die echte Funktion gegen eine simulierte Uhr.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const pruefungen = [];
const pruefe = (name, ok, mehr = "") => { pruefungen.push(Boolean(ok)); console.log(`${ok ? "OK   " : "FAIL "} ${name}${mehr ? `   -> ${mehr}` : ""}`); };
const quelle = fs.readFileSync(path.join(__dirname, "../src/renderer/spieler.js"), "utf8").replace(/\r/g, "");
const ab = quelle.indexOf("function ueberAbgleichen()");
const funktion = quelle.slice(ab, quelle.indexOf("\n}\n", ab) + 3);

function lauf({ sprungMs, sekunden = 30, tempo = 1, gepuffert = () => 1e9, je = () => {} }) {
  let ms = 0;
  const stand = { spruenge: 0, sichtbar: 0, erst: null, falsch: 0, zuletzt: false };
  const bild = { currentTime: 100, playbackRate: tempo, paused: false, ended: false, seeking: false };
  const video = {
    t: 0, bis: 0, duration: 1400, paused: true, playbackRate: 1, muted: true,
    get readyState() { return this.t <= gepuffert(ms) ? 4 : 1; },
    buffered: { length: 1, start: () => 0, end: () => gepuffert(ms) },
    get seeking() { return ms < this.bis || this.t > gepuffert(ms); },
    get currentTime() { return this.t; },
    set currentTime(wert) { this.t = wert; stand.spruenge += 1; this.bis = ms + sprungMs; },
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; }
  };
  const ueber = { generation: 1, video, huelle: { style: {} }, sichtbar: false };
  const c = vm.createContext({ ueber, quellenGeneration: 1, hochrechnerSoll: true, bild, standBereit: true,
    hochrechnerAntwort: { stueck: 4 }, hochrechnerName: () => "KI", hochrechnerWartezeit() {}, hochrechnerStrom: false,
    hochrechnerStromMethode: "", upscalingMelden() {}, performance: { now: () => ms } });
  vm.runInContext(funktion, c);
  for (; ms < sekunden * 1000; ms += 10) {
    je(ms, bild);
    if (!bild.paused) bild.currentTime += 0.01 * tempo;
    if (!video.paused && !video.seeking) video.t += 0.01 * video.playbackRate;
    if (ms % 80) continue;
    c.ueberAbgleichen();
    if (ueber.sichtbar) {
      stand.sichtbar += 0.08;
      stand.erst ??= ms;
      if (Math.abs(video.t - bild.currentTime) > 0.121) stand.falsch += 1;
    }
    stand.zuletzt = ueber.sichtbar;
  }
  return stand;
}
const kurz = (s) => `${s.spruenge} Sprünge, zuerst nach ${s.erst} ms, ${s.sichtbar.toFixed(1)} s sichtbar`;

for (const sprungMs of [40, 100, 200, 400, 900]) {
  const s = lauf({ sprungMs });
  pruefe(`Sprung dauert ${sprungMs} ms: das KI-Bild kommt`, s.erst !== null && s.erst <= sprungMs * 2 + 500 && s.spruenge <= 4 && s.falsch === 0, kurz(s));
}
let s = lauf({ sprungMs: 400, tempo: 2 });
pruefe("Auch bei doppeltem Tempo", s.sichtbar > 27 && s.falsch === 0, kurz(s));
s = lauf({ sprungMs: 400, je: (ms, bild) => { if (ms === 600) bild.paused = true; } });
pruefe("Pause mitten im Aufholen: das KI-Bild steht genau dort", s.zuletzt && s.falsch === 0, kurz(s));
s = lauf({ sprungMs: 400, je: (ms, bild) => { if (ms === 10000) bild.currentTime = 879; if (ms === 20000) bild.currentTime = 300; } });
pruefe("Nach Sprüngen vor und zurück ist es wieder da", s.zuletzt && s.sichtbar > 25 && s.falsch === 0, kurz(s));
s = lauf({ sprungMs: 400, sekunden: 60, gepuffert: (ms) => 100 + ms / 1000 * 1.3 });
pruefe("Wird gerade erst gerechnet, springt es nicht über das Fertige hinaus", s.zuletzt && s.sichtbar > 40 && s.falsch === 0, kurz(s));

console.log(`\n${pruefungen.filter(Boolean).length}/${pruefungen.length} bestanden`);
process.exit(pruefungen.every(Boolean) ? 0 : 1);
