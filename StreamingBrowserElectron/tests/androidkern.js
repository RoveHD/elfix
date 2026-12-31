"use strict";
require("../../android/kryptoprobe/KnotenProbe");
// Der Android-Kern in Node: der echte Lader, die echten Node-Bausteine und die
// echten Module aus dem Paket der App. Nachgebaut ist nur, was Java beisteuert.

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const WS = require("../../sync-server/node_modules/ws");

const WURZEL = path.join(__dirname, "..");
const KERN = path.join(WURZEL, "..", "android/app/src/main/assets/kern");
const MODULE = [...fs.readFileSync(path.join(WURZEL, "..", "android/app/build.gradle"), "utf8").matchAll(/"((?:src|shared)\/[a-z0-9-]+\.js)"/g)].map((m) => m[1]);
const hex = (h) => Buffer.from(h, "hex");

/** Krypto.java, gerechnet von Node. Dass beide dasselbe rechnen, prueft die JVM-Probe. */
const krypto = {
  zufall: (n) => crypto.randomBytes(n).toString("hex"),
  hash: (t) => crypto.createHash("sha256").update(String(t)).digest("hex"),
  hkdf: (i, s, f, l) => Buffer.from(crypto.hkdfSync("sha256", hex(i), hex(s), hex(f), l)).toString("hex"),
  hmac: (k, t) => crypto.createHmac("sha256", hex(k)).update(String(t)).digest("hex"),
  gcmZu: (k, iv, klar) => krypto.gcmZuMit(k, iv, klar, ""),
  gcmAuf: (k, iv, daten, marke) => krypto.gcmAufMit(k, iv, daten, marke, ""),
  gcmZuMit(k, iv, klar, beigabe) {
    const c = crypto.createCipheriv("aes-256-gcm", hex(k), hex(iv));
    c.setAAD(hex(beigabe));
    const daten = Buffer.concat([c.update(String(klar), "utf8"), c.final()]);
    return `${daten.toString("hex")}:${c.getAuthTag().toString("hex")}`;
  },
  gcmAufMit(k, iv, daten, marke, beigabe) {
    try {
      const c = crypto.createDecipheriv("aes-256-gcm", hex(k), hex(iv));
      c.setAAD(hex(beigabe));
      c.setAuthTag(hex(marke));
      return Buffer.concat([c.update(hex(daten)), c.final()]).toString("utf8");
    } catch { return ""; }
  },
  x25519(privat, punkt) {
    try {
      const privateKey = crypto.createPrivateKey({ key: Buffer.concat([hex("302e020100300506032b656e04220420"), hex(privat)]), format: "der", type: "pkcs8" });
      if (!punkt) return crypto.createPublicKey(privateKey).export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
      const publicKey = crypto.createPublicKey({ key: Buffer.concat([hex("302a300506032b656e032100"), hex(punkt)]), format: "der", type: "spki" });
      return crypto.diffieHellman({ privateKey, publicKey }).toString("hex");
    } catch { return ""; }
  },
  scrypt: (p, s, N, r, q, l) => crypto.scryptSync(hex(p), hex(s), l, { N, r, p: q }).toString("hex")
};

/**
 * @param ereignis (art, wert) was der Kern nach Java meldet
 * @param fenster  Zusaetzliches am window
 * @param ersatz   { modul: quelltext } - was hier nicht Gegenstand ist
 * @param jetzt    die Uhr des Geraets, oder null
 * @param hoechstens laenger als so viele Millisekunden wartet kein Zeitgeber
 * @returns rufe("modul.funktion", ...werte)
 */
function kernStarten({ ereignis = () => {}, fenster: dazu = {}, ersatz = {}, jetzt = null, hoechstens = 0 } = {}) {
  const quellen = {};
  for (const m of MODULE) quellen[path.basename(m, ".js")] = fs.readFileSync(path.join(WURZEL, m), "utf8");
  for (const d of fs.readdirSync(path.join(KERN, "eigen"))) quellen[path.basename(d, ".js")] = fs.readFileSync(path.join(KERN, "eigen", d), "utf8");
  Object.assign(quellen, ersatz);
  const offen = new Map();
  let nummer = 0;
  const fenster = {
    AndroidKrypto: krypto,
    AndroidKern: {
      protokoll() {}, bereit() {},
      antwort(id, text) { offen.get(id)(JSON.parse(text)); offen.delete(id); },
      ereignis: (art, text) => ereignis(art, JSON.parse(text))
    },
    ...dazu
  };
  const kurz = (stellen) => (tun, ms, ...werte) => stellen(tun, hoechstens ? Math.min(ms, hoechstens) : ms, ...werte);
  Object.assign(fenster, { window: fenster, console, setTimeout: kurz(setTimeout), clearTimeout, setInterval: kurz(setInterval), clearInterval, TextEncoder, TextDecoder, URL, URLSearchParams,
    btoa, atob, crypto: crypto.webcrypto, WebSocket: WS });
  const ctx = vm.createContext(fenster);
  // Vor allem anderen: manches Modul merkt sich Date.now schon beim Laden.
  vm.runInContext(`{ const Echt = Date; let versatz = ${jetzt ? `${jetzt} - Echt.now()` : "0"}; globalThis.uhrVor = (ms) => { versatz += ms; }; Date = class extends Echt { constructor(...a) { if (a.length) super(...a); else super(Echt.now() + versatz); } static now() { return Echt.now() + versatz; } }; }`, ctx);
  vm.runInContext(fs.readFileSync(path.join(KERN, "kern-knoten.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(KERN, "kern-host.js"), "utf8"), ctx);
  for (const [n, q] of Object.entries(quellen)) fenster.ElfixKern.quelle(n, q);
  fenster.ElfixKern.start();
  const rufe = (was, ...werte) => new Promise((gut, schlecht) => {
    nummer += 1;
    offen.set(String(nummer), (a) => (a.ok ? gut(a.wert) : schlecht(new Error(a.fehler))));
    fenster.ElfixKern.aufruf(String(nummer), was, JSON.stringify(werte));
  });
  /** Die Uhr des Geraets weiterstellen. */
  rufe.vor = (ms) => fenster.uhrVor(ms);
  return rufe;
}

module.exports = { kernStarten };
