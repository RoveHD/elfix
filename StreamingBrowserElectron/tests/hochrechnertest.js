"use strict";
// Der Hochrechner: der Rechner rechnet Anime fuer den Fernseher mit Anime4K.
//
// Gemessen am 7.12.2026 (RTX 4070, Bleach S7E15 von VOE): 1440x1080 ->
// 2880x2160 mit Restore + Upscale M, 2,35-fache Echtzeit, Stuecke exakt 4 s,
// Stueck 50 beginnt bei 200,0 s. Am Fire TV: gefunden, gespielt mit 359/360
// Bildern, Sprung um 5 Minuten nach ~10 s wieder fluessig.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const r = require("../src/hochrechner");
const schluessel = require("../src/geraete-schluessel");

const pruefungen = [];
const pruefe = (name, bedingung, detail = "") => {
  pruefungen.push(Boolean(bedingung));
  console.log(`${bedingung ? "OK  " : "FAIL"}  ${name}${detail ? "   -> " + detail : ""}`);
};

// Stufen wie im eigenen Player.
pruefe("1080p-Quelle auf 4K: Restore und ein Upscale",
  r.stufen(2880, 2160, 1440, 1080).join(",") === "restoreM,upscaleM");
pruefe("1080p-Quelle auf 1080p-Bild: nur bereinigen", r.stufen(1440, 1080, 1440, 1080).join(",") === "restoreM");
pruefe("480p-Quelle auf 4K: zwei Upscales", r.stufen(2880, 2160, 640, 480).join(",") === "restoreM,upscaleM,upscaleS");

// Seitenverhaeltnis bleibt.
const vier = r.zielGroesse(1440, 1080, 3840, 2160);
pruefe("4:3 wird nicht gestreckt (2880x2160)", vier.breite === 2880 && vier.hoehe === 2160, JSON.stringify(vier));
const breit = r.zielGroesse(1920, 1080, 3840, 2160);
pruefe("16:9 fuellt das Bild", breit.breite === 3840 && breit.hoehe === 2160);
pruefe("Gerade Zahlen fuer den Encoder", r.zielGroesse(1001, 999, 1919, 1081).breite % 2 === 0);

// GLSL fuer libplacebo aus denselben Shaderdaten wie der Player.
const text = r.glsl(["restoreM", "upscaleM"]);
pruefe("GLSL hat mpv-Kopfzeilen und alle Durchgaenge",
  (text.match(/^\/\/!HOOK MAIN$/gm) || []).length === 17 && /\/\/!SAVE MAIN/.test(text)
    && /\/\/!WIDTH MAIN\.w 2 \*|\/\/!WIDTH conv2d_\w+\.w 2 \*/.test(text));

// HLS.
const master = "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=640x480\nl.m3u8\n"
  + "#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1440x1080\nh.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=960x720\nn.m3u8\n";
const v = r.besteVariante(master, "https://cdn.example/x/master.m3u8?t=1");
pruefe("Beste Variante ist die groesste", v.adresse === "https://cdn.example/x/h.m3u8" && v.hoehe === 1080);
const gewaehlt = r.besteVariante(master, "https://cdn.example/x/master.m3u8", "Deutsch", { breite: 640, hoehe: 480 });
pruefe("Eine manuell gewählte HLS-Auflösung bleibt Eingang aller Modelle",
  gewaehlt.adresse === "https://cdn.example/x/l.m3u8" && gewaehlt.hoehe === 480);
const split = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="ton",NAME="English",LANGUAGE="en",DEFAULT=YES,URI="en/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="ton",NAME="Deutsch",LANGUAGE="de-DE",URI="de/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="anderes",NAME="Andere Gruppe",LANGUAGE="de",URI="falsch.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080,AUDIO="ton"
video/playlist.m3u8`;
const splitBasis = "https://cdn.example/x/master.m3u8";
const splitDeutsch = r.besteVariante(split, splitBasis, "Deutsch");
const masterFFmpeg = r.masterMitTon(splitDeutsch);
pruefe("Separater HLS-Ton: passende Gruppe und Fassung bleiben mit der Bildvariante verbunden",
  splitDeutsch.tonAdresse === "https://cdn.example/x/de/playlist.m3u8"
  && masterFFmpeg.includes('URI="https://cdn.example/x/de/playlist.m3u8"')
  && masterFFmpeg.includes("https://cdn.example/x/video/playlist.m3u8\n")
  && r.besteVariante(split, splitBasis).tonAdresse === "https://cdn.example/x/en/playlist.m3u8"
  && !v.tonAdresse);
pruefe("Laufzeit aus #EXTINF", r.laufzeit("#EXTINF:6.0,\na\n#EXTINF:5.5,\nb\n") === 11.5);
const liste = r.playlist(10);
pruefe("VOD-Liste mit festen 4-s-Stuecken und Rest",
  /#EXT-X-PLAYLIST-TYPE:VOD/.test(liste) && (liste.match(/^#EXTINF/gm) || []).length === 3
    && /#EXTINF:2\.000,\nstueck00002\.ts/.test(liste) && /#EXT-X-ENDLIST/.test(liste));

// ffmpeg.
const args = r.ffmpegArgumente({ quelle: "https://cdn/h.m3u8", referer: "https://voe/", agent: "A", ab: 50,
  ziel: { breite: 2880, hoehe: 2160 }, shaderDatei: "C:\\x\\a.glsl", ordner: "C:\\s", gpu: 0, vulkan: "0" });
const at = (name) => args[args.indexOf(name) + 1];
pruefe("Sprung auf Stueck 50 und Zeitstempel der Quelle", at("-ss") === "200" && at("-output_ts_offset") === "200"
  && at("-start_number") === "50");
pruefe("Echte IDR-Bilder alle 4 s (sonst ~10 s lange Stuecke)",
  args.includes("-forced-idr") && /n_forced\*4/.test(at("-force_key_frames")));
pruefe("Kein TS-Versatz von 1,4 s", at("-muxdelay") === "0" && at("-muxpreload") === "0");
pruefe("Shaderpfad fuer den Filter maskiert", /custom_shader_path='C\\:\/x\/a\.glsl'/.test(at("-vf")));
// 8.12.2026: ffmpeg blieb nach einigen Stuecken stumm auf einer toten
// Verbindung zum Hoster stehen - der Fernseher wartete vergeblich.
pruefe("Tote Verbindungen zum Hoster halten ffmpeg nicht fest",
  at("-rw_timeout") === "6000000" && at("-http_persistent") === "0" && Number(at("-seg_max_retry")) > 0
  && at("-reconnect") === "1" && args.indexOf("-rw_timeout") < args.indexOf("-i"));

// Ausbleibender Fortschritt meldet die Belastung, ohne das laufende Profil
// oder die Stream-Sitzung selbständig neu zu starten.
{
  const { Hochrechner } = require("../src/hochrechner-dienst");
  const h = new Hochrechner({ ordner: "x", zugang: () => "" });
  const neu = [];
  const meldungen = [];
  h.log = (text) => meldungen.push(text);
  h.laufStarten = (_s, ab) => neu.push(ab);
  const sitzung = { lauf: { ab: 0, ende: false, bilder: 900, bilderAm: Date.now() - 9000 } };
  h.stillstandPruefen(sitzung, 18);
  h.stillstandPruefen(sitzung, 18);
  h.stillstandPruefen({ lauf: { ab: 0, ende: false, bilder: 900, bilderAm: Date.now() - 3000 } }, 18);
  h.stillstandPruefen({ lauf: { ab: 40, ende: false, bilder: 0, bilderAm: Date.now() - 30000 } }, 40);
  pruefe("Steht der Bildzaehler, erscheint ein Hinweis ohne Neustart oder Profilwechsel",
    neu.length === 0 && meldungen.length === 1 && /schnelleres Profil/.test(sitzung.warnung));
  const dienst = fs.readFileSync(path.join(__dirname, "../src/hochrechner-dienst.js"), "utf8").replace(/\r\n/g, "\n");
  pruefe("Kein Grafikspeicher fuer libplacebo: Warnung, dieselbe Karte bleibt gewählt",
    /GRAFIKSPEICHER_FEHLER = \/VK_ERROR_OUT_OF_DEVICE_MEMORY/.test(dienst)
    && !dienst.includes("this.gpuAusweichen()") && dienst.includes("sitzung.warnung = \"Grafikspeicher reicht nicht.")
    && /libplacebo=w=1920:h=1080:format=yuv420p/.test(dienst));
}

// Hersteller.
pruefe("NVIDIA, AMD, Intel werden erkannt",
  r.hersteller("NVIDIA GeForce RTX 4070") === "nvidia" && r.hersteller("AMD Radeon RX 7800 XT") === "amd"
    && r.hersteller("Intel(R) Arc(TM) A770 Graphics") === "intel");
pruefe("AMD kodiert mit AMF, Intel mit Quick Sync",
  r.encoderArgumente("hevc_amf").includes("hevc_amf") && r.encoderArgumente("hevc_qsv").includes("hevc_qsv"));
const vk = r.ffmpegArgumente({ quelle: "q", ab: 0, ziel: { breite: 2, hoehe: 2 }, shaderDatei: "a", ordner: "o", encoder: "hevc_vulkan" });
pruefe("Vulkan-Rueckfall laedt die Bilder hoch", /format=nv12,hwupload/.test(vk[vk.indexOf("-vf") + 1]));

// Zugang.
const key = schluessel.erzeugen();
const zugang = schluessel.hochrechnerZugang(key);
pruefe("Ausweis aus dem Geraeteschluessel, 64 Hex-Zeichen", /^[0-9a-f]{64}$/.test(zugang));
pruefe("Anderer Schluessel, anderer Ausweis", zugang !== schluessel.hochrechnerZugang(schluessel.erzeugen()));
pruefe("Zugang nur mit genau diesem Ausweis",
  r.zugangPruefen(zugang, zugang) && !r.zugangPruefen(zugang, zugang.replace(/.$/, "0") === zugang ? "x" : zugang.replace(/.$/, "0"))
    && !r.zugangPruefen(zugang, "") && !r.zugangPruefen("", ""));
pruefe("Nur Heimnetz", r.istHeimnetz("192.168.1.120") && r.istHeimnetz("::ffff:10.0.0.5")
  && r.istHeimnetz("172.20.1.1") && !r.istHeimnetz("8.8.8.8") && !r.istHeimnetz("172.40.1.1"));
const nonce = crypto.randomBytes(16).toString("hex");
const antwort = JSON.parse(r.suchAntwort(zugang, `${r.SUCH_FRAGE} ${nonce}`));
pruefe("Suchantwort belegt den Ausweis, ohne ihn zu nennen",
  antwort.port === r.PORT && antwort.beweis === crypto.createHmac("sha256", zugang).update(`hochrechner:${nonce}`).digest("hex")
    && !JSON.stringify(antwort).includes(zugang));
pruefe("Fremde Fragen bleiben unbeantwortet",
  r.suchAntwort(zugang, "HALLO") === null && r.suchAntwort(zugang, `${r.SUCH_FRAGE} kurz`) === null);

// Folgenseite.
const seite = `<button data-play-url="/r?t=a&amp;b" data-provider-name="Vidmoly" data-language-label="Deutsch · Synchron">
<button data-play-url="/r?t=c" data-provider-name="VOE" data-language-label="Japanisch · Untertitel">
<button data-play-url="/r?t=d" data-provider-name="VOE" data-language-label="Deutsch · Synchron">
<button data-play-url="/r?t=e" data-provider-name="Doodstream" data-language-label="Deutsch · Synchron">`;
const hoster = r.hosterAusSeite(seite, "https://aniworld.to/anime/bleach/staffel-7/episode-15");
pruefe("Hoster aus der Folgenseite", hoster.length === 4 && hoster[0].adresse === "https://aniworld.to/r?t=a&b");
pruefe("Fassung des Fernsehers zuerst, darin VOE vor Vidmoly",
  r.hosterWaehlen(hoster, "Deutsch")?.adresse === "https://aniworld.to/r?t=d");
pruefe("Ohne passende Fassung trotzdem ein tragender Hoster",
  ["VOE", "Vidmoly"].includes(r.hosterWaehlen(hoster, "Englisch")?.hoster));
const getrennt = r.hosterAusSeite(`
<button data-play-url="/sub" data-provider-name="VOE" data-track-key="ja+de" data-language-label="Deutsch · Untertitel">
<button data-play-url="/dub" data-provider-name="Doodstream" data-track-key="de" data-language-label="Deutsch · Synchron">`, "https://aniworld.to");
pruefe("Deutsche Untertitel ersetzen beim Vorrechnen nie den deutschen Ton",
  !r.hosterWaehlen(getrennt, "Deutsch", true)
  && r.hosterWaehlen(getrennt, "Japanisch, Deutsche Untertitel", true)?.hoster === "VOE");

// Verdrahtung.
const main = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8").replace(/\r\n/g, "\n");
pruefe("Rechner startet den Hochrechner nur mit Schalter und Schluessel",
  /settings\.hochrechner\?\.enabled === true && Boolean\(hochrechnerZugang\(\)\)/.test(main));
pruefe("Kein ffmpeg ueberlebt die App", /hochrechner\?\.ausschalten\(\)/.test(main));
// Von Haus aus an (2.0.93); nur eine eigene Wahl haelt ihn aus - das false
// frueherer Fassungen zaehlt nicht als Wahl.
pruefe("Hochrechner von Haus aus an, eigene Wahl bleibt",
  /return \{ enabled: gewaehlt \? quelle\.enabled === true : true, gewaehlt, hintergrund: quelle\.hintergrund !== false,/.test(main)
  && /settings\.hochrechner = \{ \.\.\.\(settings\.hochrechner \|\| \{\}\), enabled: Boolean\(an\), gewaehlt: true \};/.test(main));
// Weiterarbeiten bei geschlossenem Fenster (2.0.94): nur mit Hochrechner und
// Schluessel, Autostart nur in der installierten Fassung.
pruefe("Hochrechner arbeitet nach dem Schliessen weiter",
  /mainWindow\.on\("close", \(ereignis\) => \{\s*if \(elfixBeenden \|\| !hintergrundErwuenscht\(\)\) return;/.test(main)
  && /function hintergrundAutostartAbgleichen\(\) \{\s*hintergrundAuftragSchreiben\(\);\s*if \(!app\.isPackaged/.test(main)
  && /app\.isPackaged && !app\.requestSingleInstanceLock\(\)/.test(main));
const dienst = fs.readFileSync(path.join(__dirname, "../src/hochrechner-dienst.js"), "utf8").replace(/\r\n/g, "\n");
pruefe("ffmpeg wird gegen die SHA-256 von GitHub geprueft", /Pruefsumme von ffmpeg stimmt nicht/.test(dienst));
pruefe("Firewall-Freigabe eng: Programm, Ports, privat, Subnetz",
  /-Profile Private -RemoteAddress LocalSubnet/.test(dienst) && /-Program '\$\{p\}'/.test(dienst));

// AnimeJaNai V3.1 (8.12.2026): zweites Verfahren, festgenagelte Pakete,
// Kette Quelle -> aji_encode -> HLS.
pruefe("Verfahren: nur anime4k oder animejanai", r.verfahrenNormalisieren("animejanai") === "animejanai"
  && r.verfahrenNormalisieren("x") === "anime4k" && r.ajiStufe("performance") === "performance" && r.ajiStufe("?") === "balanced");
pruefe("AnimeJaNai-Pakete mit fester SHA-256",
  /^[0-9a-f]{64}$/.test(r.ANIMEJANAI.laufzeit.sha256) && /^[0-9a-f]{64}$/.test(r.ANIMEJANAI.modelle.sha256)
  && /\/v0\.35\.1\//.test(r.ANIMEJANAI.laufzeit.adresse) && /\/3\.13\.0\//.test(r.ANIMEJANAI.modelle.adresse));
const konf = r.ajiKonfiguration();
pruefe("animejanai.conf: CUDA, Performance in 1, Balanced in 2", /backend=cuda/.test(konf)
  && /\[slot_1\][\s\S]*Performance_SPANF3[\s\S]*\[slot_2\][\s\S]*Balanced_SPANF3/.test(konf));
pruefe("Bildrate aus ffprobe", Math.abs(r.bildrate("24000/1001") - 23.976) < 0.001 && r.bildrate("25/1") === 25
  && r.bildrate("0/0") === 0 && r.bildrate("") === 0);
pruefe("AnimeJaNai verdoppelt: 1080p -> 2160p", JSON.stringify(r.ajiZiel(1920, 1080, 3840, 2160)) === JSON.stringify({ breite: 3840, hoehe: 2160 }));
pruefe("AnimeJaNai auf 1080p-Bild rechnet zurueck", r.ajiZiel(1920, 1080, 1920, 1080).zurueck === 1080);
pruefe("AnimeJaNai 720p: 1440p, der Fernseher skaliert", r.ajiZiel(1280, 720, 3840, 2160).hoehe === 1440
  && !r.ajiZiel(1280, 720, 3840, 2160).zurueck);
const kette = r.ajiArgumente({ quelle: "https://q/x.m3u8", referer: "https://r/", agent: "A", ab: 50, rohr: "\\\\.\\pipe\\elfix-aji-x.mkv",
  ordner: "C:\\s", ajiOrdner: "C:\\aji", stufe: "balanced", fps: 25 });
const dateiAbruf = r.ajiArgumente({ quelle: "https://cdn.example/signiert", datei: true,
  referer: "https://playmogo.com/", agent: "Test", ab: 10, rohr: "R", ordner: "o", ajiOrdner: "a" }).holen;
pruefe("Direktdatei behält Referer und Sprung ohne Optionen des HLS-Demuxers",
  !dateiAbruf.includes("-http_persistent") && !dateiAbruf.includes("-seg_max_retry")
  && dateiAbruf.join(" ").includes("Referer: https://playmogo.com/") && dateiAbruf.includes("40")
  && kette.holen.includes("-seg_max_retry"));
const proxyAbruf = r.ajiArgumente({ quelle: "http://127.0.0.1/stream.mpd", datei: true, proxied: true,
  referer: "https://hoster.example/", rohr: "R", ordner: "o", ajiOrdner: "a" }).holen;
const shaderDateiAbruf = r.ffmpegArgumente({ quelle: "http://127.0.0.1/stream.webm", datei: true, proxied: true,
  agent: "Test", ziel: { breite: 1920, hoehe: 1080 }, ordner: "o", shaderDatei: "a" });
pruefe("FFmpeg und KI-Kette nutzen denselben authentifizierten Eingang ohne fremde HTTP-Header",
  !proxyAbruf.includes("-headers") && !shaderDateiAbruf.includes("-headers")
  && !shaderDateiAbruf.includes("-seg_max_retry") && shaderDateiAbruf.includes("0:a:0?"));
const gesprungen = kette.holen.indexOf("-ss");
pruefe("Kette holt genau ab Stueck 50 mit den Hoster-Sicherungen", kette.holen[gesprungen + 1] === "200"
  && gesprungen < kette.holen.indexOf("-i") && kette.holen.includes("-rw_timeout")
  && kette.holen.join(" ").includes("-c:v rawvideo -pix_fmt yuv420p -c:a pcm_s16le -f nut pipe:1"));
// Gleichmaessig statt in Schueben (9.12.2026): 24 s Anlauf, dann 1,5-fache
// Echtzeit - gemessen 70 s Material in 30,75 s statt 0,2 s.
const tempoAb = kette.holen.indexOf("-readrate");
pruefe("Kette liest gebremst: 1,5-fache Echtzeit nach 24 s Anlauf, vor -i",
  tempoAb > 0 && tempoAb < kette.holen.indexOf("-i") && kette.holen[tempoAb + 1] === "1.5"
  && kette.holen[kette.holen.indexOf("-readrate_initial_burst") + 1] === "24");
pruefe("aji_encode: stdin, benannte Pipe, Balanced, GOP = 4 s in Bildern",
  kette.rechnen[kette.rechnen.indexOf("--input") + 1] === "pipe:0"
  && /^\\\\\.\\pipe\\.+\.mkv$/.test(kette.rechnen[kette.rechnen.indexOf("--output") + 1])
  && kette.rechnen[kette.rechnen.indexOf("--slot") + 1] === "2"
  && / -g 100 /.test(kette.rechnen[kette.rechnen.indexOf("--vquality") + 1]) && kette.rechnen.includes("--backend"));
pruefe("Stuecke: Bild kopiert, auf Quellzeit geschoben, ab Stueck 50",
  kette.stuecke.join(" ").includes("-c:v copy") && kette.stuecke[kette.stuecke.indexOf("-output_ts_offset") + 1] === "200"
  && kette.stuecke[kette.stuecke.indexOf("-start_number") + 1] === "50" && kette.stuecke.includes("pipe:0"));
// Dunkle Linien nach AnimeJaNai: das letzte Glied kodiert neu.
const abd = r.abdunkelnGlsl();
pruefe("Abdunkeln: vier Durchgaenge, nur abdunkeln (clamp bis 0)",
  (abd.match(/^\/\/!HOOK MAIN$/gm) || []).length === 4 && /clamp\(.*, -0\.3, 0\.0\)/.test(abd) && /HOOKED_size\.y \/ 1080\.0/.test(abd));
const dunkel = r.ajiArgumente({ quelle: "q", ab: 3, rohr: "R", ordner: "o", ajiOrdner: "a",
  linien: { ziel: { breite: 3840, hoehe: 2160 } } });
// Ohne libplacebo/Vulkan (8.12.2026): das kleine Speicherfenster der Karte am
// Bildschirm war voll - mit nur einer Karte gaebe es sonst keine Linien.
pruefe("Dunkle Linien: aji schnell, dann CPU-Linien ohne Vulkan + NVENC auf der aji-Karte, Schluesselbilder alle 4 s",
  dunkel.rechnen[dunkel.rechnen.indexOf("--vquality") + 1] === "-preset p1 -rc constqp -qp 18"
  && dunkel.stuecke.includes(r.linienFilter(2160)) && !/vulkan|libplacebo/.test(dunkel.stuecke.join(" "))
  && dunkel.stuecke.includes("hevc_nvenc") && dunkel.stuecke.includes("expr:gte(t,n_forced*4)") && !dunkel.stuecke.includes("copy"));
pruefe("Linienfilter: nur Helligkeit, Breite waechst mit der Hoehe, nur abdunkeln bis -66",
  r.linienFilter(2160).includes("gblur=sigma=2.000:planes=1") && r.linienFilter(1440).includes("gblur=sigma=1.333")
  && r.linienFilter(2160).includes("clip((x-y)*1.5\\,-66\\,0)") && r.linienFilter(2160).endsWith(":c1=x:c2=x"));
pruefe("Dienst: AnimeJaNai mit Pruefsumme und Probelauf, ohne stillen Methodenwechsel",
  /Pruefsumme von \$\{name\} stimmt nicht/.test(dienst) && dienst.includes("ajiProbe(exe, ffmpegExe, ordner, umgebung, fortschritt)")
  && !/weiter mit Anime4K/.test(dienst) && dienst.includes('if (w.verfahren === "animejanai" && !ajiStufe) throw new Error'));
// Die konkrete Methode bleibt die Wunschmethode, auch wenn sie zu langsam ist.
{
  const { Hochrechner } = require("../src/hochrechner-dienst");
  const h = new Hochrechner({ ordner: require("os").tmpdir(), zugang: () => "x".repeat(64), log: () => {} });
  const wahl = (tempo, stufe) => { h.aji = { tempo, karte: "Testkarte" }; return h.ajiStufeWaehlen(stufe); };
  pruefe("Stufe nach Messung: schnelle Karte wie gewuenscht, langsame Stufe wird gemeldet",
    wahl({ balanced: 76, performance: 140 }, "balanced") === "balanced"
    && wahl({ balanced: 15, performance: 45 }, "balanced") === null
    && wahl({ balanced: 15, performance: 25 }, "performance") === null
    && wahl({ balanced: 15, performance: 25 }, "balanced") === null
    && /zu langsam/.test(h.ajiTempoGrund("balanced")));
  h.aji = null;
}
pruefe("Ohne Vulkan-Speicher startet der Hochrechner trotzdem (nur ohne Anime4K)",
  dienst.includes("placebo: false") && dienst.includes("return ohnePlacebo;")
  && /if \(this\.gpu\.placebo === false\) \{\s*throw new Error/.test(dienst));
// AnimeJaNai im eigenen Player: lokaler Ausweis nur ueber die Schleife,
// Firewall nur fuer den Fernseher, Sitzung endet mit der Folge.
pruefe("Lokaler Ausweis gilt nur von 127.0.0.1/::1",
  /this\.lokalZugang = crypto\.randomBytes\(24\)/.test(dienst)
  && /const lokal = schleife && regeln\.zugangPruefen\(this\.lokalZugang/.test(dienst));
pruefe("Firewall-Frage nur, wenn der Fernseher bedient wird",
  /hochrechner\.programm = fernseher && app\.isPackaged \? process\.execPath : ""/.test(main)
  && /async freigabePruefen\(fortschritt = \(\) => \{\}\) \{\s*if \(!this\.programm/.test(dienst));
pruefe("Player-Strom: eigene Wahl je Sitzung, Ausweis nur fuer 127.0.0.1, Ende mit dem Player",
  /ipcMain\.handle\("spieler:hochrechner-quelle"/.test(main)
  && main.includes('stufe: plan?.stufe ?? settings.hochrechner?.stufe, linien: false') && main.includes("    wahl });")
  && /spielerHochrechnerAdresse\(request\?\.url\)/.test(main) && /spielerRtxStop\(\);\s*spielerHochrechnerBeenden\(\);/.test(main));
const spielerSkript = fs.readFileSync(path.join(__dirname, "../src/renderer/spieler.js"), "utf8").replace(/\r\n/g, "\n");
pruefe("Player: Hochrechner-Strom ohne Anker ab der Stelle, Fehler ohne automatischen Modellwechsel",
  /if \(absolut\) \{\s*tonspurWaehlen\(instanz, fassungWahl\.value\);\s*anker\.beenden\(true\);/.test(spielerSkript)
  && spielerSkript.includes("hochrechnerProblem(daten.details || daten.type);")
  && !spielerSkript.includes("auftrag.videoUpscalingMethod = ersatz;"));
// Aus/An mitten in der Folge (8.12.2026 gemessen: zwei Sitzungen, 25 s bis zum Bild).
pruefe("Player: KI-Anfrage an aktueller Quellposition, Linien im eigenen Overlay",
  spielerSkript.includes("hochrechnerFragen(jetzt)") && spielerSkript.includes("hoehe, ab, ...(variante ? { variante } : {})")
  && spielerSkript.includes("hochrechnerFragen(Number(auftrag.startzeit) || 0)")
  && spielerSkript.includes('window.ElfixSpielerFsr.erstellen({ video, canvas: leinwand, verfahren: "linien" })')
  && main.includes("const ab = Number.isFinite(Number(bild.ab))"));
// Nahtlos (9.12.2026): vorher 10-15 s Standbild beim Start, 5 s Ladekreis beim Aus.
// Gemessen danach: erstes Bild 4,4 s, Wechsel ohne Stand, Sprung oder Ladekreis.
// Seit 10.12.2026 wartet der Start auf AnimeJaNai (Wunsch des Nutzers); das
// Ueberbild bleibt fuer das Umschalten mitten in der Folge.
pruefe("Player: KI-Start behält Originaldecoder und nimmt nur stummes Overlay dazu",
  spielerSkript.includes("function ueberVorbereiten(adresse, ab, linien, typ =")
  && spielerSkript.includes("quelleOriginalStarten();\n  hochrechnerSoll = true;")
  && spielerSkript.includes("v.muted = true;") && !spielerSkript.includes("function ueberUmschalten("));
// 9.12.2026 nachmittags: "ruckelt, Szenen werden geskippt" - im Protokoll vier
// Sitzungen in zwei Sekunden; und der Wechsel zeigte erst AnimeJaNai ohne, dann
// mit Linien. Gemessen danach: eine Sitzung, auch mit 12 s langsamerem Hochrechner.
pruefe("Overlay: KI folgt Quelluhr, Seeking versteckt veraltete Szene ohne neue Sitzung",
  spielerSkript.includes('const abstand = t - (Number(v.currentTime) || 0);')
  && spielerSkript.includes('if (bild.paused || bild.ended) v.pause();')
  && spielerSkript.includes('bild.addEventListener("seeking", () => {')
  && spielerSkript.includes('ueber.video.pause();') && main.includes('ipcMain.on("spieler:hinweis"'));
pruefe("Zielaufloesung: Auto wird vor der Wiedergabe festgelegt, ausdruecklich 4K bleibt 4K (SSAA)",
  spielerSkript.includes('const ziel = wahl === "auto" ? (auftrag?.videoUpscalingZiel ?? monitorZiel()) : wahl;')
  && spielerSkript.includes('auftrag.videoUpscalingZiel ??= (gleicherAuftrag ? alterAuftrag.videoUpscalingZiel : null) ?? monitorZiel();')
  && spielerSkript.includes('"4K SSAA"'));
pruefe("Player: Aus behält KI-MediaSource, Originalton bleibt im Originaldecoder",
  spielerSkript.includes("delete auftrag.hochrechnerFertig;")
  && spielerSkript.includes("startUebergang = { fertig: neuerAuftrag?.hochrechnerFertig || null")
  && spielerSkript.includes('ueber.hls?.startLoad(Number(bild.currentTime) || 0);')
  && spielerSkript.includes('u.hls?.stopLoad();')
  && !spielerSkript.includes('bild.muted = true;')
  && main.includes("hochrechner?.sitzungRuhen(sitzung.id)"));
// Fortschritt (9.12.2026): "0 s von 1430 s" vor dem Anspringen der Startstelle
// wurde fuer dieselbe Folge gespeichert (28-mal im Protokoll).
pruefe("Player: keine Standmeldung vor der Startstelle, geschaute Zeit uebersteht den Quellwechsel",
  // Seit 9.12. abends eine gemeinsame Pruefung fuer Fortschritt und Live-Puls
  // (tests/ladepulstest.js prueft ihr Verhalten).
  spielerSkript.includes("if (stelleUnbekannt()) return;")
  && spielerSkript.includes("return (Number(bild.currentTime) || 0) < 1 && Number(auftrag?.startzeit) > 1;")
  && /if \(meineQuellenGeneration !== quellenGeneration\) return;\s*standBereit = true;/.test(spielerSkript)
  && spielerSkript.includes("gelaufen = Number(neuerAuftrag?.gelaufenBisher) || 0;"));
// Naechste Folge vorrechnen (9.12.2026): gemessen erstes Bild nach 1,0 s, gleich AnimeJaNai.
pruefe("Vorrat: zwei Minuten vor Schluss angelegt, beim Start uebernommen, lebt 5 min ohne Abruf",
  spielerSkript.includes("dauer - (Number(bild.currentTime) || 0) > 120) return;")
  && spielerSkript.includes("bruecke.hochrechnerVorrat(id)") && main.includes('ipcMain.handle("spieler:hochrechner-vorrechnen"')
  && main.includes("if (spielerVorrat?.url === lauf.url && spielerVorrat.signatur === signatur) {")
  && /spielerHochrechnerBeenden\(\);\s*spielerVorratBeenden\(\);/.test(main)
  && dienst.includes("sitzung.vorrat ? 5 * 60 * 1000 : LEERLAUF_MS"));
pruefe("Player: Nachgereichtes (naechste Folge, Titel) steht auch im Auftrag",
  spielerSkript.includes("if (auftrag) { auftrag.naechste = wert || null; auftrag.folgentitel = folgentitel || \"\"; }"));
// Watchparty: beim Folgenwechsel wartet das Relay bis zu 90 s auf alle - der Vorrat
// macht den AnimeJaNai-Teilnehmer so schnell bereit wie die anderen.
pruefe("Runde: Vorrat und lokaler KI-Wechsel verwenden denselben Originaldecoder",
  spielerSkript.includes("const vorrat = bruecke.hochrechnerVorrat ? await bruecke.hochrechnerVorrat(id)")
  && !spielerSkript.includes("function rundenUpscalingWechsel("));
pruefe("Fernseher ohne libplacebo: Anime4K meldet den Fehler ohne Modellwechsel",
  dienst.includes('if (this.gpu.placebo === false) {')
  && dienst.includes('throw new Error(`Anime4K braucht Vulkan-Speicher')
  && !dienst.includes(': ersatz ? this.ajiStufeWaehlen("performance") : null;'));
pruefe("Einstellung: Verfahren und Stufe ueberstehen das Speichern",
  main.includes('verfahren: quelle.esrganFuerAlles === true ? hochrechnerRegeln.verfahrenNormalisieren(quelle.verfahren) : "realesrgan",')
  && /ipcMain\.handle\("hochrechner:verfahren"/.test(main));

/* ------------------------------------------- Real-ESRGAN (10.12.2026) */
{
  const conf = r.ajiKonfiguration();
  pruefe("Real-ESRGAN: eigene Steckplaetze 3/4, vorher auf 540 Zeilen, AnimeJaNai unveraendert",
    r.ajiSlot("performance") === 1 && r.ajiSlot("balanced") === 2 && r.ajiSlot("esrgan-anime") === 3
    && r.ajiSlot("esrgan-allgemein") === 4 && r.ajiSlot("esrgan-unsinn") === 4 && r.ajiSlot("unsinn") === 2
    && /\[slot_3\]\nprofile_name=ELFIX Real-ESRGAN Anime\nchain_1_max_fps=61\nchain_1_model_1_resize_height_before_upscale=540\nchain_1_model_1_name=4x_realesr-animevideov3_fp16\n/.test(conf)
    && /\[slot_4\][^[]*chain_1_model_1_name=4x_realesr-general-x4v3_fp16\n/.test(conf)
    && /\[slot_2\]\nprofile_name=ELFIX Balanced\nchain_1_max_fps=61\nchain_1_model_1_name=2x_AnimeJaNai/.test(conf), conf);
  const stapel = r.ajiModellPlan({ breite: 854, hoehe: 480, zielBreite: 3840, zielHoehe: 2160,
    modelle: ["sd", "performance"], vorHoehen: [0, 720] });
  const stapelConf = r.ajiPlanKonfiguration(stapel);
  pruefe("libaji-Kette: SD verdoppelt, danach HD mit begrenzter Zwischenhoehe im selben Profil",
    stapel.kette[0].ausgang.hoehe === 960 && stapel.kette[1].eingang.hoehe === 720
    && stapel.kette[1].ausgang.hoehe === 1440
    && stapelConf.includes("chain_1_model_2_resize_height_before_upscale=720")
    && stapelConf.includes("chain_1_model_2_name=2x_AnimeJaNai_HD_V3.1_Performance"));
  const sdQuellen = [240, 360].map((hoehe) => r.ajiSdHdPlan(Math.round(hoehe * 16 / 9), hoehe, 3840, 2160));
  pruefe("SD→HD-Wahl: gemessene SD-/Zielgrößen erhalten zwei Stufen vor dem Start",
    r.ajiStufe("sdhd") === "sdhd" && sdQuellen.every((plan) => plan?.kette.length === 2
      && plan.kette[1].eingang.hoehe <= 1080 && plan.ausgang.hoehe >= 2158 && plan.ausgang.hoehe <= 2160)
    && r.ajiSdHdPlan(1280, 720, 3840, 2160) === null
    && r.ajiSdHdPlan(854, 480, 3840, 2160) === null
    && r.ajiSdHdPlan(854, 480, 1920, 1080)?.kette[1].eingang.hoehe === 540
    && r.ajiSdHdPlan(1024, 576, 2560, 1440) === null
    && /V3.1_Performance/.test(r.ajiSdHdPlan(640, 360, 3840, 2160, "performance").kette[1].modell));
  pruefe("Real-ESRGAN: Verfahren und Modellwahl normalisiert",
    r.verfahrenNormalisieren("realesrgan") === "realesrgan" && r.verfahrenNormalisieren("x") === "anime4k"
    && r.esrganModell("anime") === "anime" && r.esrganModell("allgemein") === "allgemein" && r.esrganModell("balanced") === "allgemein");
  const z = [r.esrganZiel(1920, 1080, 3840, 2160), r.esrganZiel(1920, 1080, 2560, 1440), r.esrganZiel(1280, 720, 3840, 2160),
    r.esrganZiel(1920, 800, 3840, 2160), r.esrganZiel(0, 0, 3840, 2160)];
  pruefe("Real-ESRGAN: 540 -> 2160, kleineres Bild am Ende heruntergerechnet, Breitbild passend",
    JSON.stringify(z) === JSON.stringify([{ breite: 3840, hoehe: 2160 }, { breite: 2560, hoehe: 1440, zurueck: 1440 },
      { breite: 3840, hoehe: 2160 }, { breite: 3840, hoehe: 1600, zurueck: 1600 }, null]), JSON.stringify(z));
  const esrganKette = r.ajiArgumente({ quelle: "q", ab: 2, rohr: "R", ordner: "o", ajiOrdner: "a", stufe: "esrgan-allgemein",
    fps: 25, zurueck: 1440 });
  const slot = esrganKette.rechnen[esrganKette.rechnen.indexOf("--slot") + 1];
  pruefe("Real-ESRGAN: die Kette rechnet auf Steckplatz 4 und rechnet auf 1440 zurueck",
    slot === "4" && esrganKette.rechnen.includes("--final-resize-height") && esrganKette.rechnen.includes("1440"), slot);
  const { modelle, adresse } = r.REALESRGAN;
  pruefe("Real-ESRGAN: Modelle aus dem eigenen Release, festgenagelt per SHA-256",
    adresse === "https://github.com/RoveHD/elfix/releases/download/modelle-realesrgan-1/"
    && Object.values(modelle).every((m) => /^[0-9a-f]{64}$/.test(m.sha256) && /^4x_realesr-[a-z0-9-]+_fp16$/.test(m.modell)));
  pruefe("Real-ESRGAN im Dienst: laedt nur Fehlendes, prueft vor jeder Sitzung, ohne Modell keine Sitzung",
    dienst.includes("async function realesrganBereitstellen(aji,") && dienst.includes("if (fs.existsSync(ziel)) continue;")
    && dienst.includes("if (this.esrgan && this.aji && realesrganVorhanden(this.aji.ordner)) return Promise.resolve(this.esrgan);")
    && dienst.includes('if (!esrganWahl) throw new Error(this.esrganGrund || this.esrganTempoGrund(w.stufe, w.ohneModellwechsel) || "Real-ESRGAN nicht bereit");')
    && dienst.includes('if (!kurz.ok || !lang.ok || /no chain active/.test(lang.text)) { tempo[name] = 0; continue; }'));
  pruefe("Real-ESRGAN im Player: Anime-Modell bei Anime, sonst Allgemein; Linien nur bei AnimeJaNai",
    main.includes('return { verfahren: "realesrgan", stufe: anime ? "anime" : "allgemein", linien: false,')
    && main.includes('const linienErlaubt = wahl.verfahren === "animejanai" && (lauf.upscalingPlan?.linien ?? (settings.hochrechner?.linien !== false));')
    && main.includes('if (methode !== "auto") return ["animejanai", "realesrgan", "rtx", "anime4k"].includes(methode) ? methode : "fsr1";')
    && main.includes('const SPIELER_UPSCALING_METHODEN = ["auto", "animejanai", "realesrgan", "anime4k", "fsr1", "rtx"];')
    && spielerSkript.includes('["realesrgan", "Real-ESRGAN"]')
    && spielerSkript.includes("ueber.methode === auftrag.videoUpscalingMethod"));
}

/* ------------------------- "Automatisch" ueber den Hochrechner (10.12.2026) */
pruefe("Automatisch: Real-ESRGAN fuer alles, AnimeJaNai nur als Ersatz bei Anime",
  main.includes('return spielerUpscalingAnimation() && realesrganFuerAnimeZuSchwach() ? "animejanai" : "realesrgan";'));
pruefe("Automatisch lädt beim Start der installierten App und in der Entwicklungsfassung nie",
  /function hochrechnerDarfLaden\(laden\) \{\s*if \(settings\.playback\?\.videoUpscalingMethod !== "auto"\) return true;\s*return laden === true && app\.isPackaged;/.test(main)
  && main.includes("syncFern();\n  syncHochrechner({ laden: true });")
  && main.includes("const soll = fernseher || (desktopAnimeJaNai() && (hochrechnerWerkzeugeDa() || hochrechnerDarfLaden(laden)))")
  && main.includes("|| Boolean(spielerHochrechner && spielerHochrechner.lauf === spielerLauf)"));
pruefe("Automatisch wartet vor dem Start auf den laufenden Modelltest und prüft den Auftrag erneut",
  main.includes("await hochrechner.verfahrenVorbereiten(wahl.verfahren")
  && main.includes("wahl.automatisch ? 45000 : SPIELER_HOCHRECHNER_AUFBAU_MS")
  && main.includes("if (!aktuell()) return { ok: false, grund: \"alt\" };")
  && main.includes("const SPIELER_HOCHRECHNER_AUFBAU_MS = 15 * 1000;")
  && main.includes('if (!aufgebaut) return { ok: false, grund: "Hochrechner wird noch vorbereitet" };'));
pruefe("Ueberholte Anfrage faellt nicht auf das Original zurueck",
  spielerSkript.includes('if (antwort?.grund === "alt" && hochrechnerGewuenscht()) {')
  && spielerSkript.includes('if (antwort?.grund !== "alt") hochrechnerProblem(antwort?.grund);'));

pruefe("Abgleich der Runde in derselben Folge verwendet die laufende Sitzung weiter (11.12.2026)",
  main.includes("if (bestehend?.lauf === lauf && bestehend.antwort && bestehend.verfahren === wahl.verfahren")
  && main.includes("return { ...bestehend.antwort, wiederverwendet: true };")
  && main.indexOf("return { ...bestehend.antwort, wiederverwendet: true };") < main.indexOf("  spielerHochrechnerBeenden();\n  // Vorgerechnet")
  && main.includes("spielerHochrechner = { id: antwort.id, lauf, antwort: ergebnis, verfahren: wahl.verfahren, linien, signatur };"));

const toggleStart = spielerSkript.indexOf("function upscalingAnwenden(");
const toggleEnde = spielerSkript.indexOf("/**\n * Die erste HLS-Probe", toggleStart);
const toggleCode = spielerSkript.slice(toggleStart, toggleEnde);
pruefe("Upscaling an/aus in der Runde lädt weder Original noch Raum neu",
  toggleStart > 0 && toggleEnde > toggleStart && !/\b(starten|pauseAnfordern|startAnfordern|stelleSetzen)\(/.test(toggleCode)
  && toggleCode.includes("ueberVerbergen();") && toggleCode.includes("if (gleicheAusgabe) {"));

// Ein gescheiterter Lauf beendet nicht das KI-Bild der ganzen Folge (23.12.2026).
const neuAnsetzen = (async () => {
  const { Hochrechner } = require("../src/hochrechner-dienst");
  const ordner = fs.mkdtempSync(path.join(require("os").tmpdir(), "elfix-kette-"));
  const lauf = async (fehlerText, wannGut, extra = {}) => {
    const h = new Hochrechner({ ordner: "x", zugang: () => "", log: () => {} });
    const s = { ordner: fs.mkdtempSync(path.join(ordner, "s")), quelle: { dauer: 1400 }, lauf: null };
    let starts = 0;
    h.laufStarten = (sitzung, ab) => {
      starts += 1;
      sitzung.lauf = { ab, fehler: fehlerText, ende: starts < wannGut, code: starts < wannGut ? 1 : 0, bilder: 0, bilderAm: Date.now(), ...extra };
      if (starts >= wannGut) fs.writeFileSync(h.stueckDatei(sitzung, ab), "bild");
    };
    let status = 0;
    for (let anfrage = 0; anfrage < 7 && status !== 200; anfrage++) {
      const antwort = new (require("node:stream").PassThrough)();
      antwort.writeHead = (code) => { status = code; };
      antwort.resume();
      await h.stueckSenden(s, 12, antwort);
    }
    return { status, starts };
  };
  const einmal = await lauf("animejanai: Invalid data found when processing input", 2);
  pruefe("Scheitert die Kette einmal, setzt die naechste Anfrage neu an", einmal.status === 200 && einmal.starts === 2, JSON.stringify(einmal));
  const immer = await lauf("quelle: 404", 99);
  pruefe("Scheitert sie immer, ist nach drei Neuansaetzen Schluss", immer.status === 502 && immer.starts === 4, JSON.stringify(immer));
  const voll = await lauf("stuecke: No space left on device", 99);
  const start = await lauf("start: ENOENT", 99, { fehlerhaft: true });
  pruefe("Volle Platte und Startfehler werden nicht wiederholt", voll.starts === 1 && start.starts === 1);
  fs.rmSync(ordner, { recursive: true, force: true });
})();

// Reste frueherer Laeufe: 37 GB in 42 Ordnern (30.12.2026).
const reste = neuAnsetzen.then(async () => {
  const { sitzungsresteAufraeumen } = require("../src/hochrechner-dienst");
  const ordner = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "elfix-reste-"));
  for (const name of ["0123456789abcdef", "fedcba9876543210", "modelle"]) {
    fs.mkdirSync(path.join(ordner, name));
    fs.writeFileSync(path.join(ordner, name, "stueck.ts"), "12345");
  }
  const ergebnis = await sitzungsresteAufraeumen(ordner, (id) => id.startsWith("fed"));
  pruefe("Alte Sitzungsordner gehen weg, die laufende und Fremdes bleiben",
    ergebnis.anzahl === 1 && ergebnis.bytes === 5 && fs.readdirSync(ordner).sort().join() === "fedcba9876543210,modelle", JSON.stringify(ergebnis));
  pruefe("Ohne Ordner ist nichts zu tun", (await sitzungsresteAufraeumen(path.join(ordner, "fehlt"))).anzahl === 0);
  fs.rmSync(ordner, { recursive: true, force: true });
});

reste.then(() => {
const fehler = pruefungen.filter((ok) => !ok).length;
console.log(`\n${pruefungen.length - fehler}/${pruefungen.length} bestanden`);
process.exit(fehler ? 1 : 0);
}).catch((fehler) => { console.error(fehler); process.exit(1); });
