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
const { SPUR_FLAGGE, bezeichnung } = require("./fassung");

const STUECK_S = 4;
// Die Umgebungsvariable ist fuer Pruefungen neben einem laufenden ELFIX.
const PORT = Number(process.env.ELFIX_HOCHRECHNER_PORT) || 47820;
const SUCH_PORT = PORT + 1;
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
function besteVariante(text, basis, fassung = "", bevorzugt = null) {
  const zeilen = String(text).split(/\r?\n/);
  let beste = null;
  let audiogruppe = "";
  let bestePasst = false;
  for (let i = 0; i < zeilen.length; i++) {
    if (!zeilen[i].startsWith("#EXT-X-STREAM-INF:")) continue;
    const werte = attribute(zeilen[i].slice(18));
    const adresse = (zeilen.slice(i + 1).find((z) => z && !z.startsWith("#")) || "").trim();
    if (!adresse) continue;
    const [breite, hoehe] = String(werte.RESOLUTION || "0x0").split("x").map(Number);
    const kandidat = { adresse: new URL(adresse, basis).href, breite: breite || 0, hoehe: hoehe || 0,
      bandbreite: Number(werte.BANDWIDTH) || 0 };
    const passt = Boolean(bevorzugt?.hoehe > 0 && kandidat.hoehe === bevorzugt.hoehe
      && (!(bevorzugt.breite > 0) || kandidat.breite === bevorzugt.breite));
    if (!beste || (passt && !bestePasst) || (passt === bestePasst && (kandidat.hoehe > beste.hoehe
      || (kandidat.hoehe === beste.hoehe && kandidat.bandbreite > beste.bandbreite)))) {
      beste = kandidat;
      bestePasst = passt;
      audiogruppe = werte.AUDIO || "";
    }
  }
  if (!audiogruppe) return beste;
  const spuren = zeilen.filter((z) => z.startsWith("#EXT-X-MEDIA:"))
    .map((z) => attribute(z.slice(13)))
    .filter((spur) => spur.TYPE === "AUDIO" && spur["GROUP-ID"] === audiogruppe);
  const sprache = String(fassung).split(",")[0].trim();
  const kuerzel = /^de(?:$|[-\s])|deutsch|german/i.test(sprache) ? /^(de|deu|ger)$/i
    : /^ja(?:$|[-\s])|japan/i.test(sprache) ? /^(ja|jpn)$/i
    : /^en(?:$|[-\s])|engl/i.test(sprache) ? /^(en|eng)$/i : null;
  const ton = (kuerzel && spuren.find((spur) => kuerzel.test(String(spur.LANGUAGE || "").split("-")[0])))
    || spuren.find((spur) => spur.DEFAULT === "YES") || spuren[0];
  if (ton?.URI) beste.tonAdresse = new URL(ton.URI, basis).href;
  return beste;
}

/** Die gewaehlte Bildvariante und ihre Tonspur als ein FFmpeg-Eingang. */
function masterMitTon(variante) {
  const adresse = (wert) => {
    const url = new URL(wert);
    if (!/^https?:$/.test(url.protocol)) throw new Error("Ungültige Adresse in der HLS-Quelle");
    return url.href.replace(/"/g, "%22");
  };
  return ["#EXTM3U",
    `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="ton",NAME="Ton",DEFAULT=YES,AUTOSELECT=YES,URI="${adresse(variante.tonAdresse)}"`,
    `#EXT-X-STREAM-INF:BANDWIDTH=${Math.max(1, Math.floor(variante.bandbreite || 1))},AUDIO="ton"`,
    adresse(variante.adresse), ""].join("\n");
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

/*
 * Der Bildteil der ffmpeg-Zeile. Im Vergleichsmodus (8.12.2026: "will direkten
 * Vergleich sehen") wird dasselbe Bild zweimal gerechnet - links normal
 * vergroessert (Lanczos), rechts mit Anime4K - und nebeneinander gesetzt,
 * beschriftet und mit einem Strich in der Mitte. So sieht man den Unterschied
 * auf dem eigenen Fernseher, ohne dort etwas zu aendern.
 */
function bildArgumente({ ziel, shaderDatei, encoder, vergleich = false }) {
  const format = encoder === "hevc_vulkan" ? "nv12" : "yuv420p";
  const hochladen = encoder === "hevc_vulkan" ? ",hwupload" : "";
  const shader = `custom_shader_path='${String(shaderDatei).replace(/\\/g, "/").replace(/:/g, "\\:")}'`;
  const anime4k = `libplacebo=w=${ziel.breite}:h=${ziel.hoehe}:${shader}:format=${format}`;
  if (!vergleich) return ["-map", "0:v:0", "-map", "0:a:0?", "-vf", `${anime4k}${hochladen}`];
  const halb = Math.round(ziel.breite / 4) * 2;
  const schrift = Math.round(ziel.hoehe / 22);
  const marke = (text, x) => `drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${text}':x=${x}:y=${schrift}`
    + `:fontsize=${schrift}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=${Math.round(schrift / 3)}`;
  const graph = [
    "[0:v]split=2[o][a]",
    `[o]scale=${ziel.breite}:${ziel.hoehe}:flags=lanczos,format=${format},crop=${halb}:${ziel.hoehe}:0:0,${marke("Original", schrift)}[l]`,
    `[a]${anime4k},crop=${ziel.breite - halb}:${ziel.hoehe}:${halb}:0,${marke("Anime4K", `w-tw-${schrift}`)}[r]`,
    `[l][r]hstack=inputs=2,drawbox=x=${halb - 3}:y=0:w=6:h=${ziel.hoehe}:color=white@0.9:t=fill${hochladen}[v]`
  ].join(";");
  return ["-filter_complex", graph, "-map", "[v]", "-map", "0:a:0?"];
}

function ffmpegArgumente({ quelle, referer, agent, datei = false, proxied = false, ab = 0, ziel, shaderDatei, ordner, gpu = 0,
  vulkan = "", bitrate = "15M", praefix = "stueck", encoder = "hevc_nvenc", vergleich = false }) {
  const start = ab * STUECK_S;
  const kopf = [referer ? `Referer: ${referer}` : "", agent ? `User-Agent: ${agent}` : ""]
    .filter(Boolean).map((zeile) => `${zeile}\r\n`).join("");
  return [
    "-hide_banner", "-nostdin", "-loglevel", "warning", "-stats_period", "2", "-progress", "pipe:1",
    ...(!proxied && kopf ? ["-headers", kopf] : []),
    // Eine Verbindung zum Hoster, die stumm haengen bleibt, darf ffmpeg nicht
    // ewig festhalten (8.12.2026: nach 2-18 Stuecken kein weiteres, 0 % CPU,
    // keine Meldung, zwei offene Verbindungen zum VOE-Server - der frisch
    // angefragt sofort lieferte). Nach 6 s ohne ein Byte abbrechen (ein VOE-Stueck
    // kommt normal in ~2,5 s), das Stueck
    // neu laden statt es zu ueberspringen, und keine wiederverwendeten
    // Verbindungen.
    "-rw_timeout", "6000000", ...(datei ? [] : ["-http_persistent", "0", "-seg_max_retry", "5"]),
    "-reconnect", "1", "-reconnect_on_network_error", "1", "-reconnect_delay_max", "5",
    ...(start > 0 ? ["-ss", String(start)] : []),
    "-i", quelle,
    "-map", "0:v:0", "-map", "0:a:0?",
    "-init_hw_device", vulkan ? `vulkan=vk:${vulkan}` : "vulkan=vk",
    "-filter_hw_device", "vk",
    ...bildArgumente({ ziel, shaderDatei, encoder, vergleich }),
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

/* ------------------------------------------------------------ AnimeJaNai */

/*
 * AnimeJaNai V3.1 als zweites Verfahren neben Anime4K (8.12.2026: "mach noch
 * AnimeJanai v3 als alternative"). Kein Shader, sondern ein Netz (SPAN), das
 * libaji mit eigenen CUDA-Kerneln rechnet - ohne TensorRT, nur mit dem
 * NVIDIA-Treiber, ab RTX 30. Gemessen auf der RTX 4070, 60 s Black Torch
 * 1080p -> 2160p samt NVENC: Performance 13,8 s, Balanced 26,6 s. In der Kette
 * unten (Quelle -> aji_encode -> HLS) kamen 12 Stuecke Balanced in 32 s.
 *
 * Beide Pakete sind festgenagelt (Fassung und SHA-256), geladen wird erst,
 * wenn jemand AnimeJaNai waehlt. aji_encode nutzt dieselben ffmpeg-DLLs wie
 * der BtbN-Build (avcodec-63 ...), er laeuft mit dessen bin-Ordner im PATH.
 */
const ANIMEJANAI = {
  laufzeit: {
    adresse: "https://github.com/the-database/animejanai-inference/releases/download/v0.35.1/aji-windows-x64.zip",
    sha256: "e113f45eb0d651941aa2c949f06954613dcc0a948227951467b9d54a8d47fed7",
    mb: 58,
    // Mehr braucht der CUDA-Weg nicht; aji_trt/aji_dml/aji_vk blieben ungenutzt.
    dateien: ["aji.dll", "aji_cuda.dll", "aji_encode.exe"]
  },
  modelle: {
    adresse: "https://github.com/the-database/mpv-AnimeJaNai/releases/download/3.13.0/mpv-upscale-2x_animejanai-overlay-3.13.0.7z",
    sha256: "c502309c67fd09091c42134cc192661a0ef7c0136b9f5e34a72b5e8b8fedfa52",
    mb: 126,
    innen: "animejanai/onnx/"
  },
  // Stufe -> Steckplatz in animejanai.conf und Modell.
  stufen: {
    sharp: { slot: 6, titel: "Sharp Balanced", modell: "2x_AnimeJaNai_HD_V3.1Sharp1_Balanced_SPANF3_b8f64_unshuffle_fp16",
      sha256: "dde763c8202cfebac5ec030ea6644f3ee339ea35bbda8a76e257405399552f0f", faktor: 2 },
    performance: { slot: 1, titel: "Performance", modell: "2x_AnimeJaNai_HD_V3.1_Performance_SPANF3_b5f48_unshuffle_fp16",
      sha256: "7b804d87320f37b7269d6e27796046fbd975e95e2aa1f65d5557f52a36282716", faktor: 2 },
    balanced: { slot: 2, titel: "Balanced", modell: "2x_AnimeJaNai_HD_V3.1_Balanced_SPANF3_b8f64_unshuffle_fp16",
      sha256: "b308e93c3dda3c4f9f968295b2b7b8d1c0583a711bca53a08d51134d9d1cbd5c", faktor: 2 }
  },
  // Im selben offiziellen Archiv, beim bisherigen HD-Download nicht erforderlich.
  optional: {
    sd: { slot: 5, titel: "SD V1 beta34", modell: "2x_AnimeJaNai_SD_V1beta34_Compact_1x3xHxW_dyn-HW_strong_fp16_op21_dynamo",
      sha256: "ded46591ddfaeb22b3daaf84ad7b36838335aa3efca66acfa36177ce4ab21eb5", faktor: 2 }
  }
};
/*
 * Real-ESRGAN (10.12.2026, "Real-ESRGAN als Alternative statt VSR"). Die
 * beiden schlanken Video-Modelle von xinntao/Real-ESRGAN (BSD-3), einmal aus
 * den PyTorch-Gewichten nach ONNX fp16 umgewandelt und als Anhang eines
 * eigenen Releases abgelegt - laufen in derselben aji-Kette wie AnimeJaNai.
 * Beide vervierfachen; die Kette verkleinert vorher auf 540 Zeilen, heraus
 * kommen 2160. Gemessen auf der RTX 4070 (1080p rein, 4K raus, waehrend dort
 * eine Folge lief): Anime 44, Allgemein 25 Bilder/s samt Start; AnimeJaNai
 * Balanced daneben 32. Fehlt ein Modell, rechnet aji nicht und gibt still das
 * Original weiter - darum wird vor jeder Sitzung geprueft, ob es da ist.
 */
const REALESRGAN = {
  adresse: "https://github.com/RoveHD/elfix/releases/download/modelle-realesrgan-1/",
  vorHoehe: 540,
  faktor: 4,
  modelle: {
    anime: { slot: 3, titel: "Anime", modell: "4x_realesr-animevideov3_fp16", mb: 1.3,
      sha256: "0a9890c5b7ac4254ac342374bbf0274618bfcd2db692ea8f2d008f2de9bf1d03" },
    allgemein: { slot: 4, titel: "Allgemein", modell: "4x_realesr-general-x4v3_fp16", mb: 2.4,
      sha256: "2fd1048b16c943d0f2738952960ac13087ea6c2989aa875bf05b907b622fe0a6" }
  }
};
const VERFAHREN = ["anime4k", "animejanai", "realesrgan"];

function verfahrenNormalisieren(wert) {
  return VERFAHREN.includes(wert) ? wert : "anime4k";
}

function ajiStufe(wert) {
  if (wert === "sdhd") return wert;
  return ANIMEJANAI.stufen[wert] ? wert : "balanced";
}

/** Real-ESRGAN-Modell: "anime" oder "allgemein" (Unbekanntes: allgemein). */
function esrganModell(wert) {
  return REALESRGAN.modelle[wert] ? wert : "allgemein";
}

/*
 * Die Stufe der aji-Kette: "performance"/"balanced" (AnimeJaNai) oder
 * "esrgan-anime"/"esrgan-allgemein" (Real-ESRGAN) -> Steckplatz in der conf.
 */
function ajiSlot(stufe) {
  if (stufe === "sdhd") throw new Error("SD→HD braucht die vor dem Start erzeugte Sitzungs-Konfiguration");
  const esrgan = /^esrgan-(.+)$/.exec(String(stufe || ""));
  if (esrgan) return REALESRGAN.modelle[esrganModell(esrgan[1])].slot;
  return ANIMEJANAI.stufen[ajiStufe(stufe)].slot;
}

/** animejanai.conf: Backend CUDA (ohne TensorRT faellt libaji auf die eigenen Kernel). */
function ajiKonfiguration() {
  const zeilen = ["[global]", "config_version=2", "backend=cuda", "logging=no"];
  for (const stufe of Object.values(ANIMEJANAI.stufen)) {
    zeilen.push(`[slot_${stufe.slot}]`, `profile_name=ELFIX ${stufe.titel}`, "chain_1_max_fps=61",
      `chain_1_model_1_name=${stufe.modell}`);
  }
  for (const modell of Object.values(REALESRGAN.modelle)) {
    zeilen.push(`[slot_${modell.slot}]`, `profile_name=ELFIX Real-ESRGAN ${modell.titel}`, "chain_1_max_fps=61",
      `chain_1_model_1_resize_height_before_upscale=${REALESRGAN.vorHoehe}`, `chain_1_model_1_name=${modell.modell}`);
  }
  return `${zeilen.join("\n")}\n`;
}

/** Die geprueften ONNX-Dateien des installierbaren Modellbestands. */
function ajiModell(id) {
  if (Object.hasOwn(ANIMEJANAI.stufen, id)) return ANIMEJANAI.stufen[id];
  if (Object.hasOwn(ANIMEJANAI.optional, id)) return ANIMEJANAI.optional[id];
  const esrgan = /^esrgan-(anime|allgemein)$/.exec(String(id));
  return esrgan ? { ...REALESRGAN.modelle[esrgan[1]], faktor: REALESRGAN.faktor } : null;
}

/** Ein kompletter, von spaeteren Einstellungen unabhaengiger Inferenzplan. */
function ajiModellPlan({ breite, hoehe, zielBreite, zielHoehe, modelle, vorHoehen = [] }) {
  const groessen = [breite, hoehe, zielBreite, zielHoehe];
  if (!groessen.every(n => Number.isSafeInteger(n) && n >= 2)) throw new Error("Ungueltige Bildgroesse fuer den KI-Plan");
  if (!Array.isArray(modelle) || !modelle.length || !Array.isArray(vorHoehen) || vorHoehen.length > modelle.length) {
    throw new Error("Ungueltige KI-Modellkette");
  }
  const eingang = Object.freeze({ breite, hoehe });
  let groesse = eingang;
  const kette = modelle.map((id, index) => {
    const modell = ajiModell(id);
    if (!modell) throw new Error(`Unbekanntes KI-Modell: ${String(id)}`);
    const vorHoehe = vorHoehen[index] ?? 0;
    if (!Number.isSafeInteger(vorHoehe) || vorHoehe < 0 || vorHoehe > groesse.hoehe || vorHoehe === 1) {
      throw new Error("Die KI-Vorskalierung muss im Bereich der vorhandenen Bildhoehe liegen");
    }
    const vorherigeHoehe = groesse.hoehe;
    const modellEingang = vorHoehe
      ? Object.freeze(zielGroesse(groesse.breite, groesse.hoehe, groesse.breite, vorHoehe)) : groesse;
    groesse = Object.freeze({ breite: modellEingang.breite * modell.faktor, hoehe: modellEingang.hoehe * modell.faktor });
    return Object.freeze({ id, modell: modell.modell, sha256: modell.sha256, faktor: modell.faktor,
      vorHoehe: modellEingang.hoehe === vorherigeHoehe ? 0 : vorHoehe,
      eingang: modellEingang, ausgang: groesse });
  });
  const ausgang = Object.freeze(zielGroesse(breite, hoehe, zielBreite, zielHoehe));
  return Object.freeze({ eingang, kette: Object.freeze(kette),
    zwischen: Object.freeze(kette.map(stufe => stufe.ausgang)), ausgang,
    finalHoehe: ausgang.breite === groesse.breite && ausgang.hoehe === groesse.hoehe ? 0 : ausgang.hoehe });
}

/** Exakte libaji-v0.35.1-Schluessel fuer eine Kette in einem einzigen Encoder. */
function ajiPlanKonfiguration(plan, slot = 1) {
  if (!Number.isSafeInteger(slot) || slot < 1 || !plan?.kette?.length) throw new Error("Ungueltiger KI-Steckplatz");
  const zeilen = ["[global]", "config_version=2", "backend=cuda", "logging=no", `[slot_${slot}]`, "profile_name=ELFIX KI-Plan"];
  for (const [index, stufe] of plan.kette.entries()) {
    const modell = ajiModell(stufe.id);
    if (!modell || modell.modell !== stufe.modell || modell.sha256 !== stufe.sha256) throw new Error("KI-Plan passt nicht zum Modellbestand");
    const name = `chain_1_model_${index + 1}`;
    zeilen.push(`${name}_name=${modell.modell}`);
    if (stufe.vorHoehe) zeilen.push(`${name}_resize_height_before_upscale=${stufe.eingang.hoehe}`);
  }
  return `${zeilen.join("\n")}\n`;
}

/** Die SD→HD-Wahl gilt nur, wenn beide Stufen zur Quelle und zum Ziel passen. */
function ajiSdHdPlan(breite, hoehe, zielBreite, zielHoehe, hdStufe = "balanced") {
  if (!Number.isSafeInteger(breite) || !Number.isSafeInteger(hoehe) || hoehe < 2 || hoehe > 576
    || !Number.isSafeInteger(zielHoehe) || zielHoehe < hoehe * 2
    || hoehe > (zielHoehe <= 1080 ? 480 : 360)) return null;
  if (!["performance", "balanced"].includes(hdStufe)) throw new Error("Unbekannte HD-Stufe der SD→HD-Kette");
  return ajiModellPlan({ breite, hoehe, zielBreite, zielHoehe, modelle: ["sd", hdStufe],
    vorHoehen: [0, Math.min(hoehe * 2, Math.floor(zielHoehe / 2))] });
}

// Die konkrete Kette muss vor dem Start noch den GPU-Test bestehen.
function ajiAutoSdPlan(quelle, fps, zielBreite, zielHoehe, bevorzugt) {
  const { breite, hoehe } = quelle;
  if (!(fps > 0 && fps <= 25 && breite > 0 && hoehe > 0 && hoehe <= 576
    && breite <= 1024 && zielHoehe >= hoehe * 2 && zielBreite >= breite * 2)) return null;
  const rate = quelle.videoBitrate || quelle.bandbreite;
  const komprimiert = quelle.codec === "h264" && rate > 0 && rate / (breite * hoehe * fps) <= 0.04;
  if (!bevorzugt && !komprimiert) return null;
  // Eine gerade Zwischenbreite vermeidet einen zweiten Rundungsfehler beim
  // Endformat. Beispiel 720×546 → 960×728 statt 948×720.
  const maximum = Math.min(hoehe * 2, Math.floor(zielHoehe / 4) * 2);
  let zwischen = Math.min(maximum, 720);
  for (let h = zwischen; h <= Math.min(maximum, 728); h += 2) {
    if ((breite * h) % (2 * hoehe) === 0) { zwischen = h; break; }
  }
  return ajiModellPlan({ breite, hoehe, zielBreite, zielHoehe, modelle: ["sd", "performance"],
    vorHoehen: [0, zwischen] });
}

/** "24000/1001" oder "25" -> Bilder je Sekunde; Unsinn -> 0. */
function bildrate(text) {
  const [zaehler, nenner = "1"] = String(text || "").trim().split("/");
  const wert = Number(zaehler) / Number(nenner);
  return Number.isFinite(wert) && wert > 1 && wert < 241 ? wert : 0;
}

/**
 * AnimeJaNai verdoppelt immer. Passt das Doppelte nicht aufs Bild (1080p auf
 * einem 1080p-Fernseher), rechnet aji_encode danach auf die Bildhoehe zurueck -
 * das Netz bereinigt dann nur.
 */
/*
 * Ziel fuer Real-ESRGAN: auf 540 Zeilen verkleinert und vervierfacht, also
 * 2160 Zeilen; ist das Bild kleiner (1440p), rechnet aji am Ende herunter.
 * Kleinere Quellen als 540 Zeilen hebt die Kette vorher auf 540 an.
 */
function esrganZiel(quelleBreite, quelleHoehe, bildBreite, bildHoehe) {
  if (!(quelleBreite > 0) || !(quelleHoehe > 0)) return null;
  const hoehe = REALESRGAN.vorHoehe * REALESRGAN.faktor;
  const voll = { breite: Math.round(quelleBreite * hoehe / quelleHoehe / 2) * 2, hoehe };
  const bild = zielGroesse(quelleBreite, quelleHoehe, bildBreite, bildHoehe);
  if (!bild) return null;
  return bild.hoehe < voll.hoehe ? { ...bild, zurueck: bild.hoehe } : voll;
}

function ajiZiel(quelleBreite, quelleHoehe, bildBreite, bildHoehe) {
  const doppelt = zielGroesse(quelleBreite, quelleHoehe, quelleBreite * 2, quelleHoehe * 2);
  const bild = zielGroesse(quelleBreite, quelleHoehe, bildBreite, bildHoehe);
  if (!doppelt || !bild) return null;
  return bild.hoehe < doppelt.hoehe ? { ...bild, zurueck: bild.hoehe } : doppelt;
}

/**
 * Die drei Aufrufe der AnimeJaNai-Kette ab Stueck {@code ab}:
 * 1. ffmpeg holt die Quelle (dieselben Sicherungen wie bei Anime4K), springt
 *    genau und gibt Rohbilder plus PCM-Ton als NUT auf stdout. (AAC als Kopie
 *    verlor die Kennung - aji_encode brach mit "unable to determine
 *    samplerate" ab.)
 * 2. aji_encode liest stdin, rechnet AnimeJaNai und kodiert mit NVENC. Er
 *    schreibt Matroska in eine benannte Pipe: auf "pipe:1" lehnt er ab (kein
 *    Format zur Endung), "pipe:1.mkv" kennt das pipe-Protokoll nicht.
 * 3. ffmpeg kopiert das Bild in die HLS-Stuecke und kodiert den Ton.
 * Stueckgrenzen: aji_encode kann keine Schluesselbilder nach Zeit erzwingen,
 * also eine feste GOP von 4 s in Bildern - dafuer die Bildrate der Quelle.
 */
function ajiArgumente({ quelle, referer, agent, datei = false, proxied = false, ab = 0, rohr, ordner, ajiOrdner, stufe = "balanced", fps = 24,
  zurueck = 0, bitrate = "15M", praefix = "stueck", linien = null, tempo = 1.5, anlauf = 24, eingang = null, decoder = null }) {
  const start = ab * STUECK_S;
  const kopf = [referer ? `Referer: ${referer}` : "", agent ? `User-Agent: ${agent}` : ""]
    .filter(Boolean).map((zeile) => `${zeile}\r\n`).join("");
  const gop = Math.max(1, Math.round(STUECK_S * (fps || 24)));
  // Gleichmaessig statt in Schueben (9.12.2026, "es darf niemals ein Bild
  // fehlen"). Ungebremst rechnete die Kette, so schnell die Quelle lieferte:
  // 3-4 s lang 95 % auf der Karte, die auch das Bild zeigt, dann Pause - in
  // drei Minuten 55-mal ueber 90 %, selbst mit vollem Vorrat. Jetzt liest
  // das erste Glied nach einem Anlauf von 24 s (der Start und der Uebergang
  // brauchen das erste Bild schnell) mit 1,5-facher Echtzeit: der Vorrat
  // waechst weiter um eine halbe Sekunde je Sekunde, die Karte bleibt frei.
  // Faellt die Quelle zurueck (Netz), holt sie mit doppeltem Tempo auf.
  const bremse = ["-readrate", String(tempo), "-readrate_initial_burst", String(anlauf), "-readrate_catchup", String(tempo + 0.5)];
  const holen = [
    "-hide_banner", "-nostdin", "-loglevel", "warning",
    ...(decoder ? ["-hwaccel", "cuda", "-hwaccel_device", String(decoder.index)] : []),
    // Eingang ueber Named Pipes aus dem Quellenpuffer (10.12.2026, quellenpuffer.js):
    // je Spur ab dem Stueck, in dem die Startstelle liegt. Der Sprung dahin
    // steht HINTER den Eingaengen: vor einer Pipe scheitert -ss bei fMP4 mit
    // "Invalid data" (11.12.2026, Hell's Paradise ab 5:33 - jeder Einstieg,
    // der nicht auf einer 12-s-Grenze der Quelle lag). Beginnt das Tonstueck
    // anders als das Bildstueck, verschiebt -itsoffset den Ton passend.
    ...(eingang ? [
      ...bremse, "-i", eingang.bild,
      ...(eingang.ton ? [...(eingang.tonVerschiebung ? ["-itsoffset", String(eingang.tonVerschiebung)] : []), ...bremse, "-i", eingang.ton] : []),
      ...(eingang.versatz > 0 ? ["-ss", String(eingang.versatz)] : [])
    ] : [
      ...(!proxied && kopf ? ["-headers", kopf] : []),
      "-rw_timeout", "6000000", ...(datei ? [] : ["-http_persistent", "0", "-seg_max_retry", "5"]),
      "-reconnect", "1", "-reconnect_on_network_error", "1", "-reconnect_delay_max", "5",
      ...(start > 0 ? ["-ss", String(start)] : []),
      ...bremse,
      "-i", quelle
    ]),
    "-map", "0:v:0", "-map", eingang?.ton ? "1:a:0?" : "0:a:0?", "-c:v", "rawvideo", "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le",
    "-f", "nut", "pipe:1"
  ];
  const rechnen = [
    "--input", "pipe:0", "--output", rohr, "--overwrite",
    "--conf", path.join(ajiOrdner, "animejanai.conf"), "--slot", String(ajiSlot(stufe)),
    "--model-dir", path.join(ajiOrdner, "onnx"), "--backend", "cuda",
    "--vcodec", "hevc_nvenc", "--pix-fmt", "yuv420p",
    // Mit dunklen Linien kodiert das letzte Glied neu: hier nur schnell und
    // fast verlustfrei, die Stueckgrenzen setzt dann -force_key_frames.
    "--vquality", linien ? "-preset p1 -rc constqp -qp 18"
      : `-preset p4 -tune hq -forced-idr 1 -no-scenecut 1 -g ${gop} -b:v ${bitrate} -maxrate ${bitrate} -bufsize ${bitrate}`,
    ...(zurueck ? ["--final-resize-height", String(zurueck)] : []),
    "--progress", "none", "--no-subs", "--no-chapters"
  ];
  const stuecke = [
    "-hide_banner", "-nostdin", "-loglevel", "warning", "-stats_period", "2", "-progress", "pipe:1",
    // Mit Linien dekodiert die Karte das Zwischenbild (13 % schneller als die CPU).
    ...(linien ? ["-hwaccel", "cuda"] : []),
    "-i", "pipe:0",
    "-map", "0:v:0", "-map", "0:a:0?",
    ...(linien ? [
      "-vf", linienFilter(linien.ziel.hoehe),
      // Dieselbe Karte wie aji_encode (CUDA-Geraet 0 ist auch NVENC 0).
      ...encoderArgumente("hevc_nvenc", { gpu: 0, bitrate }),
      "-force_key_frames", `expr:gte(t,n_forced*${STUECK_S})`
    ] : ["-c:v", "copy"]),
    "-tag:v", "hvc1",
    "-c:a", "aac", "-b:a", "192k", "-ac", "2",
    ...(start > 0 ? ["-output_ts_offset", String(start)] : []),
    "-muxdelay", "0", "-muxpreload", "0",
    "-f", "hls", "-hls_time", String(STUECK_S), "-hls_list_size", "0",
    "-hls_flags", "temp_file+independent_segments", "-start_number", String(ab),
    "-hls_segment_type", "mpegts",
    "-hls_segment_filename", path.join(ordner, `${praefix}%05d.ts`),
    path.join(ordner, `ffmpeg-${ab}.m3u8`)
  ];
  return { holen, rechnen, stuecke };
}

/*
 * Dunkle Linien nach AnimeJaNai (8.12.2026: "ich mag die dunklen Linien von
 * Anime4K, aber auch das AnimeJaNai"). AnimeJaNai glaettet einen vorgeschalteten
 * Anime4K-Restore wieder weg, also danach: Helligkeit minus ihr Weichgezeichnetes
 * (Difference of Gaussians) ist an dunklen Linien negativ - genau dort wird
 * abgedunkelt, sonst nirgends. Dieselbe Idee wie Anime4K Darken; die Breite
 * waechst mit der Bildhoehe. Gemessen mit Performance 2,1-fache Echtzeit,
 * Balanced 1,4-fach (RTX 4070, 1080p -> 2160p).
 */
function abdunkelnGlsl(staerke = 1.5) {
  const sigma = "(1.0 * HOOKED_size.y / 1080.0)";
  const unschaerfe = (achse, quelle) => [
    `float g(float x) { return exp(-0.5 * x * x / (${sigma} * ${sigma})); }`,
    "float weich() {",
    `    int r = int(ceil(${sigma} * 2.0));`,
    "    float summe = 0.0, gewicht = 0.0;",
    "    for (int i = -r; i <= r; i++) {",
    "        float w = g(float(i));",
    `        summe += w * ${quelle}_texOff(${achse === "x" ? "vec2(float(i), 0.0)" : "vec2(0.0, float(i))"}).x;`,
    "        gewicht += w;",
    "    }",
    "    return summe / gewicht;",
    "}"
  ].join("\n");
  return [
    "//!DESC ELFIX Linien abdunkeln: Helligkeit", "//!HOOK MAIN", "//!BIND HOOKED", "//!SAVE LINIENLUMA", "//!COMPONENTS 1",
    "vec4 hook() { return vec4(dot(HOOKED_tex(HOOKED_pos).rgb, vec3(0.299, 0.587, 0.114)), 0.0, 0.0, 0.0); }", "",
    "//!DESC ELFIX Linien abdunkeln: weich X", "//!HOOK MAIN", "//!BIND HOOKED", "//!BIND LINIENLUMA", "//!SAVE LINIENX", "//!COMPONENTS 1",
    unschaerfe("x", "LINIENLUMA"), "vec4 hook() { return vec4(weich(), 0.0, 0.0, 0.0); }", "",
    "//!DESC ELFIX Linien abdunkeln: weich Y und Maske", "//!HOOK MAIN", "//!BIND HOOKED", "//!BIND LINIENLUMA", "//!BIND LINIENX",
    "//!SAVE LINIENMASKE", "//!COMPONENTS 1",
    unschaerfe("y", "LINIENX"),
    `vec4 hook() { return vec4(clamp((LINIENLUMA_tex(LINIENLUMA_pos).x - weich()) * ${staerke.toFixed(2)}, -0.3, 0.0), 0.0, 0.0, 0.0); }`, "",
    "//!DESC ELFIX Linien abdunkeln: anwenden", "//!HOOK MAIN", "//!BIND HOOKED", "//!BIND LINIENMASKE",
    "vec4 hook() { vec4 f = HOOKED_tex(HOOKED_pos); return vec4(f.rgb + LINIENMASKE_tex(LINIENMASKE_pos).x, f.a); }", ""
  ].join("\n");
}

/*
 * Dieselben dunklen Linien ohne libplacebo (8.12.2026). libplacebo braucht
 * Speicher im kleinen Fenster, das die CPU auf der Karte direkt beschreibt
 * (ohne Resizable BAR 256 MB). Auf der Karte am Bildschirm war das voll -
 * Windows, Hintergrundbild, Discord -, selbst 228 KB scheiterten. Mit nur
 * einer Karte gaebe es dann gar keine Linien. Hier rechnet die CPU, nur auf
 * der Helligkeit: weichzeichnen, Differenz, Tabelle (lut2). In 4K rund
 * 5,5-fache Echtzeit (gemessen 8.12.2026). Helligkeit liegt bei 16..235: die
 * Grenze -0,3 der vollen Skala sind in 8 Bit -0,3 x 219 = -66.
 */
function linienFilter(hoehe, staerke = 1.5) {
  const sigma = Math.max(0.5, (Number(hoehe) || 2160) / 1080).toFixed(3);
  const grenze = Math.round(0.3 * 219);
  const formel = `clip(x+clip((x-y)*${staerke}\\,-${grenze}\\,0)\\,16\\,255)`;
  return `format=yuv420p,split[linien_a][linien_b];[linien_b]gblur=sigma=${sigma}:planes=1[linien_w];`
    + `[linien_a][linien_w]lut2=c0='${formel}':c1=x:c2=x`;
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
    if (wert("data-auto-embed") === "0") continue;
    liste.push({
      adresse: new URL(treffer[1].replace(/&amp;/g, "&"), basis).href,
      hoster: wert("data-provider-name"),
      spur: SPUR_FLAGGE[wert("data-track-key")],
      sprachId: wert("data-language-id"),
      sprache: wert("data-language-label").replace(/&middot;|·/g, "·").trim()
    });
  }
  return liste;
}

/** VOE zuerst (traegt ohne Browser), dann Vidmoly; die Fassung des Fernsehers zuerst. */
function hosterWaehlen(liste, fassung = "", exakt = false) {
  const rang = (h) => (/^voe$/i.test(h.hoster) ? 0 : /vidmoly/i.test(h.hoster) ? 1 : 9);
  const sprache = bezeichnung(fassung).toLowerCase();
  const passend = h => !sprache || h.sprachId === sprache
    || bezeichnung(h.spur || h.sprache).toLowerCase() === sprache
    || bezeichnung(h.sprache).toLowerCase() === sprache;
  const quellen = liste.filter(h => rang(h) < 9).sort((a, b) => rang(a) - rang(b));
  return quellen.find(passend) || (!exakt && quellen[0]) || null;
}

module.exports = {
  STUECK_S, PORT, SUCH_PORT, SUCH_FRAGE, NEUSTART_AB,
  shaderStufen, stufen, glsl, zielGroesse,
  besteVariante, masterMitTon, laufzeit, playlist, ffmpegArgumente, encoderArgumente, hersteller, ENCODER_JE_HERSTELLER,
  zugangPruefen, istHeimnetz, suchAntwort,
  hosterAusSeite, hosterWaehlen,
  ANIMEJANAI, REALESRGAN, VERFAHREN, verfahrenNormalisieren, ajiStufe, esrganModell, ajiSlot, esrganZiel, ajiKonfiguration,
  ajiModellPlan, ajiPlanKonfiguration, ajiSdHdPlan, ajiAutoSdPlan, bildrate, ajiZiel, ajiArgumente, abdunkelnGlsl, linienFilter
};
