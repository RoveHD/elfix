"use strict";

/*
 * Der Hochrechner: der Rechner rechnet Anime fuer den Fernseher.
 *
 * Gemessen am 6.12.2026: der Fire TV Stick schafft Anime4K "Qualität" mit
 * 1-3 von 120 Bildern und gibt dann auf. Die RTX 4070 im Rechner schafft
 * dieselbe Kette (Restore M + Upscale x2 M) auf 2160p samt NVENC mit 2,35-
 * facher Echtzeit. Also rechnet der Rechner, und der Fernseher spielt nur noch
 * einen fertigen HLS-Strom ab.
 *
 * Aufbau:
 * - ffmpeg (BtbN-Build mit libplacebo/Vulkan und NVENC) wird erst geladen,
 *   wenn jemand den Hochrechner einschaltet, und gegen die SHA-256 geprueft,
 *   die GitHub zur Datei nennt.
 * - Die Anime4K-Shader sind dieselben wie im eigenen Player
 *   (renderer/spieler-anime4k-shaders.js); hier werden sie nur in mpv-GLSL
 *   zurueckuebersetzt, das libplacebo versteht.
 * - Der Fernseher bekommt eine vollstaendige VOD-Liste mit festen
 *   4-Sekunden-Stuecken. Ein Stueck, das noch nicht gerechnet ist, wartet; liegt
 *   es weit weg (gespult), startet ffmpeg ab genau dort neu. Die Zeitstempel
 *   bleiben die der Quelle - die Watchparty rechnet mit denselben Sekunden.
 * - Zugang nur mit dem Ausweis aus dem Geraeteabgleich
 *   (geraete-schluessel.hochrechnerZugang) und nur aus dem eigenen Netz.
 *
 * Alles, was Netz, Dateien oder Prozesse anfasst, wird hereingereicht. So
 * laesst sich die Logik ohne GPU und ohne Hoster pruefen.
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const STUECK_S = 4;
const PORT = 47820;
const SUCH_PORT = 47821;
const SUCH_FRAGE = "ELFIX-HOCHRECHNER?";
// Ab wie vielen Stuecken Abstand zum gerade Gerechneten neu gestartet wird.
// Darunter lohnt das Warten: der Rechner ist schneller als Echtzeit.
const NEUSTART_AB = 4;

/* ------------------------------------------------------------ Die Shader */

let shaderDaten = null;

/** Die Stufen, wie sie der eigene Player traegt - aus derselben Datei. */
function shaderStufen(datei = path.join(__dirname, "renderer", "spieler-anime4k-shaders.js")) {
  if (shaderDaten) return shaderDaten;
  const kontext = { window: {} };
  vm.createContext(kontext);
  vm.runInContext(fs.readFileSync(datei, "utf8"), kontext);
  const quelle = kontext.window.ElfixAnime4kShader;
  shaderDaten = quelle?.STUFEN || quelle;
  if (!shaderDaten?.restoreM) throw new Error("Anime4K-Shader fehlen");
  return shaderDaten;
}

/**
 * Welche Netze laufen - dieselbe Regel wie im Player (spieler-anime4k.js):
 * immer Restore, dann je Verdopplung ein Upscale, solange das Ziel noch
 * deutlich groesser ist als das, was schon da ist.
 */
function stufen(zielBreite, zielHoehe, breite, hoehe, schwelle = 1.2) {
  const liste = ["restoreM"];
  for (const name of ["upscaleM", "upscaleS"]) {
    if (zielBreite / breite <= schwelle || zielHoehe / hoehe <= schwelle) break;
    liste.push(name);
    breite *= 2;
    hoehe *= 2;
  }
  return liste;
}

/** mpv-GLSL fuer libplacebo, aus den Durchgaengen der gewaehlten Stufen. */
function glsl(namen, daten = shaderStufen()) {
  const teile = [];
  for (const name of namen) {
    for (const pass of daten[name] || []) {
      const [quelle, faktor] = pass.groesse;
      const achse = (a) => (faktor === 1 ? `${quelle}.${a}` : `${quelle}.${a} ${faktor} *`);
      teile.push([
        `//!DESC ${pass.name}`,
        "//!HOOK MAIN",
        ...pass.binds.map((bind) => `//!BIND ${bind}`),
        `//!SAVE ${pass.save}`,
        `//!WIDTH ${achse("w")}`,
        `//!HEIGHT ${achse("h")}`,
        ...(pass.save === "MAIN" ? [] : ["//!COMPONENTS 4"]),
        pass.code
      ].join("\n"));
    }
  }
  return `${teile.join("\n\n")}\n`;
}

/**
 * Die Ausgabegroesse: so gross wie das Bild des Fernsehers, im
 * Seitenverhaltnis der Quelle. Bleach (1440x1080, 4:3) auf 3840x2160 wird
 * 2880x2160 - gestreckt waere es falsch. Gerade Zahlen, sonst lehnt NVENC ab.
 */
function zielGroesse(quelleBreite, quelleHoehe, bildBreite, bildHoehe) {
  if (!(quelleBreite > 0) || !(quelleHoehe > 0) || !(bildBreite > 0) || !(bildHoehe > 0)) return null;
  const faktor = Math.min(bildBreite / quelleBreite, bildHoehe / quelleHoehe);
  const gerade = (wert) => Math.max(2, Math.floor(wert / 2) * 2);
  return { breite: gerade(quelleBreite * faktor), hoehe: gerade(quelleHoehe * faktor) };
}

/* ------------------------------------------------------- Die HLS-Quelle */

function attribute(zeile) {
  const werte = {};
  for (const treffer of String(zeile).matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)) {
    werte[treffer[1]] = treffer[2].replace(/^"|"$/g, "");
  }
  return werte;
}

/** Die beste Variante einer Master-Liste: groesste Hoehe, dann Bitrate. */
function besteVariante(text, basis) {
  const zeilen = String(text).split(/\r?\n/);
  let beste = null;
  for (let i = 0; i < zeilen.length; i++) {
    if (!zeilen[i].startsWith("#EXT-X-STREAM-INF:")) continue;
    const werte = attribute(zeilen[i].slice(18));
    const adresse = (zeilen.slice(i + 1).find((z) => z && !z.startsWith("#")) || "").trim();
    if (!adresse) continue;
    const [breite, hoehe] = String(werte.RESOLUTION || "0x0").split("x").map(Number);
    const kandidat = { adresse: new URL(adresse, basis).href, breite: breite || 0, hoehe: hoehe || 0,
      bandbreite: Number(werte.BANDWIDTH) || 0 };
    if (!beste || kandidat.hoehe > beste.hoehe
      || (kandidat.hoehe === beste.hoehe && kandidat.bandbreite > beste.bandbreite)) beste = kandidat;
  }
  return beste;
}

/** Laufzeit einer Medienliste: die Summe ihrer #EXTINF. */
function laufzeit(text) {
  let summe = 0;
  for (const treffer of String(text).matchAll(/^#EXTINF:([0-9.]+)/gm)) summe += Number(treffer[1]) || 0;
  return Math.round(summe * 1000) / 1000;
}

/** Die VOD-Liste fuer den Fernseher: feste Stuecke ueber die ganze Laufzeit. */
function playlist(dauer, praefix = "stueck") {
  const anzahl = Math.max(1, Math.ceil(dauer / STUECK_S));
  const zeilen = ["#EXTM3U", "#EXT-X-VERSION:3", `#EXT-X-TARGETDURATION:${STUECK_S + 1}`,
    "#EXT-X-MEDIA-SEQUENCE:0", "#EXT-X-PLAYLIST-TYPE:VOD", "#EXT-X-INDEPENDENT-SEGMENTS"];
  for (let i = 0; i < anzahl; i++) {
    const rest = Math.max(0.001, Math.min(STUECK_S, dauer - i * STUECK_S));
    zeilen.push(`#EXTINF:${rest.toFixed(3)},`, `${praefix}${String(i).padStart(5, "0")}.ts`);
  }
  zeilen.push("#EXT-X-ENDLIST");
  return `${zeilen.join("\n")}\n`;
}

/**
 * Die ffmpeg-Aufrufe fuer eine Sitzung ab Stueck {@code ab}.
 *
 * Eingangsseitig gesprungen und mit output_ts_offset auf die Quellzeit
 * zurueckgeschoben: Stueck N beginnt so immer bei N*4 s, egal ab wo gerechnet
 * wird. Schluesselbilder kommen erzwungen alle 4 s, damit jedes Stueck mit
 * einem beginnt.
 */
/**
 * Encoder je Hersteller. Die Shader laufen ueber Vulkan auf jeder Karte; nur
 * das Kodieren ist herstellerspezifisch. Jeder Encoder bekommt echte
 * IDR-Bilder alle 4 s - sonst schneidet der HLS-Muxer, wo NVENC von selbst
 * eines setzt (gemessen: alle ~10 s, die Liste haette nicht gestimmt).
 */
function encoderArgumente(encoder, { gpu = 0, bitrate = "15M", gop = 96 } = {}) {
  const rate = ["-b:v", bitrate, "-maxrate", bitrate, "-bufsize", bitrate, "-g", String(gop)];
  if (encoder === "hevc_nvenc") {
    return ["-c:v", "hevc_nvenc", "-gpu", String(gpu), "-preset", "p4", "-tune", "hq",
      "-forced-idr", "1", "-no-scenecut", "1", ...rate];
  }
  if (encoder === "hevc_amf") {
    return ["-c:v", "hevc_amf", "-quality", "balanced", "-rc", "vbr_peak", "-forced_idr", "1",
      "-header_insertion_mode", "idr", ...rate];
  }
  if (encoder === "hevc_qsv") {
    return ["-c:v", "hevc_qsv", "-preset", "medium", "-forced_idr", "1", "-idr_interval", "0", ...rate];
  }
  return ["-c:v", "hevc_vulkan", ...rate];
}

function ffmpegArgumente({ quelle, referer, agent, ab = 0, ziel, shaderDatei, ordner, gpu = 0,
  vulkan = "", bitrate = "15M", praefix = "stueck", encoder = "hevc_nvenc" }) {
  const start = ab * STUECK_S;
  const kopf = [referer ? `Referer: ${referer}` : "", agent ? `User-Agent: ${agent}` : ""]
    .filter(Boolean).map((zeile) => `${zeile}\r\n`).join("");
  return [
    "-hide_banner", "-nostdin", "-loglevel", "warning", "-stats_period", "2", "-progress", "pipe:1",
    ...(kopf ? ["-headers", kopf] : []),
    // Eine Verbindung zum Hoster, die stumm haengen bleibt, darf ffmpeg nicht
    // ewig festhalten (8.12.2026: nach 2-18 Stuecken kein weiteres, 0 % CPU,
    // keine Meldung, zwei offene Verbindungen zum VOE-Server - der frisch
    // angefragt sofort lieferte). Nach 6 s ohne ein Byte abbrechen (ein VOE-Stueck
    // kommt normal in ~2,5 s), das Stueck
    // neu laden statt es zu ueberspringen, und keine wiederverwendeten
    // Verbindungen.
    "-rw_timeout", "6000000", "-http_persistent", "0", "-seg_max_retry", "5",
    "-reconnect", "1", "-reconnect_on_network_error", "1", "-reconnect_delay_max", "5",
    ...(start > 0 ? ["-ss", String(start)] : []),
    "-i", quelle,
    "-init_hw_device", vulkan ? `vulkan=vk:${vulkan}` : "vulkan=vk",
    "-filter_hw_device", "vk",
    "-map", "0:v:0", "-map", "0:a:0?",
    "-vf", `libplacebo=w=${ziel.breite}:h=${ziel.hoehe}:custom_shader_path='${String(shaderDatei).replace(/\\/g, "/").replace(/:/g, "\\:")}':format=${encoder === "hevc_vulkan" ? "nv12" : "yuv420p"}${encoder === "hevc_vulkan" ? ",hwupload" : ""}`,
    ...encoderArgumente(encoder, { gpu, bitrate }),
    "-force_key_frames", `expr:gte(t,n_forced*${STUECK_S})`,
    "-c:a", "aac", "-b:a", "192k", "-ac", "2",
    ...(start > 0 ? ["-output_ts_offset", String(start)] : []),
    // Ohne die beiden schiebt der TS-Muxer alles um 1,4 s - Stueck N soll
    // genau bei N*4 s beginnen.
    "-muxdelay", "0", "-muxpreload", "0",
    "-f", "hls", "-hls_time", String(STUECK_S), "-hls_list_size", "0",
    "-hls_flags", "temp_file+independent_segments", "-start_number", String(ab),
    "-hls_segment_type", "mpegts",
    "-hls_segment_filename", path.join(ordner, `${praefix}%05d.ts`),
    path.join(ordner, `ffmpeg-${ab}.m3u8`)
  ];
}

/** Hersteller aus dem Kartennamen - fuer die Wahl des Encoders. */
function hersteller(name) {
  const n = String(name || "");
  if (/nvidia|geforce|quadro|rtx|gtx/i.test(n)) return "nvidia";
  if (/amd|radeon/i.test(n)) return "amd";
  if (/intel|arc\b|iris|uhd graphics/i.test(n)) return "intel";
  return "";
}

const ENCODER_JE_HERSTELLER = { nvidia: "hevc_nvenc", amd: "hevc_amf", intel: "hevc_qsv" };

/* ------------------------------------------------------------ Der Zugang */

function zugangPruefen(erwartet, angegeben) {
  const a = Buffer.from(String(erwartet || ""), "utf8");
  const b = Buffer.from(String(angegeben || ""), "utf8");
  return a.length >= 32 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Nur aus dem eigenen Netz: privat, Schleife oder verbindungslokal. */
function istHeimnetz(adresse) {
  const ip = String(adresse || "").replace(/^::ffff:/i, "");
  if (ip === "::1" || ip === "127.0.0.1") return true;
  const teile = ip.split(".").map(Number);
  if (teile.length === 4 && teile.every((t) => Number.isInteger(t) && t >= 0 && t <= 255)) {
    const [a, b] = teile;
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 169 && b === 254);
  }
  return /^(?:fe80:|fc|fd)/i.test(ip);
}

/** Antwort auf die Suche im Netz: belegt den Schluessel, ohne ihn zu nennen. */
function suchAntwort(zugang, frage) {
  const text = String(frage || "");
  if (!text.startsWith(SUCH_FRAGE)) return null;
  const nonce = text.slice(SUCH_FRAGE.length).trim();
  if (!/^[0-9a-f]{16,64}$/i.test(nonce) || !zugang) return null;
  const beweis = crypto.createHmac("sha256", zugang).update(`hochrechner:${nonce}`).digest("hex");
  return JSON.stringify({ elfix: "hochrechner", port: PORT, beweis });
}

/* ------------------------------------------------------- Die Folgenseite */

/**
 * Die Hoster einer Folgenseite (AniWorld und S.to teilen seit 11/2026 das
 * Markup): data-play-url, data-provider-name, data-language-label.
 */
function hosterAusSeite(html, basis) {
  const liste = [];
  for (const treffer of String(html).matchAll(/<[^>]*data-play-url="([^"]+)"[^>]*>/g)) {
    const tag = treffer[0];
    const wert = (name) => (new RegExp(`${name}="([^"]*)"`).exec(tag) || [])[1] || "";
    liste.push({
      adresse: new URL(treffer[1].replace(/&amp;/g, "&"), basis).href,
      hoster: wert("data-provider-name"),
      sprache: wert("data-language-label").replace(/&middot;|·/g, "·").trim()
    });
  }
  return liste;
}

/** VOE zuerst (traegt ohne Browser), dann Vidmoly; die Fassung des Fernsehers zuerst. */
function hosterWaehlen(liste, fassung = "") {
  const rang = (h) => (/^voe$/i.test(h.hoster) ? 0 : /vidmoly/i.test(h.hoster) ? 1 : 9);
  const sprache = String(fassung || "").toLowerCase();
  const passend = (h) => (sprache && h.sprache.toLowerCase().includes(sprache.split(",")[0].trim()) ? 0 : 1);
  return liste.filter((h) => rang(h) < 9)
    .sort((a, b) => passend(a) - passend(b) || rang(a) - rang(b))[0] || null;
}

module.exports = {
  STUECK_S, PORT, SUCH_PORT, SUCH_FRAGE, NEUSTART_AB,
  shaderStufen, stufen, glsl, zielGroesse,
  besteVariante, laufzeit, playlist, ffmpegArgumente, encoderArgumente, hersteller, ENCODER_JE_HERSTELLER,
  zugangPruefen, istHeimnetz, suchAntwort,
  hosterAusSeite, hosterWaehlen
};
