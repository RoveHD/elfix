"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const { oeffnen } = require("../src/medienzugang");

const pruefungen = [];
const pruefe = (name, fn) => pruefungen.push({ name, fn });
let basis;
const abrufe = [];
let langsamerAbbruch;
const server = http.createServer((anfrage, antwort) => {
  abrufe.push({ url: anfrage.url, method: anfrage.method, headers: anfrage.headers });
  if (anfrage.url === "/umleitung") { antwort.writeHead(302, { location: "/dash/film.mpd?sig=ok" }).end(); return; }
  if (anfrage.url.startsWith("/dash/film.mpd")) {
    antwort.writeHead(200, { "content-type": "application/dash+xml" }).end(`<?xml version="1.0"?><MPD mediaPresentationDuration="PT10S"><BaseURL>../video/</BaseURL><Period><AdaptationSet><SegmentTemplate media="seg-$RepresentationID$-$Number%05d$.m4s?sig=a&amp;b=c" initialization="init-$RepresentationID$.mp4"/><Representation id="bild" bandwidth="900000"/><Representation id="ton" bandwidth="128000"><BaseURL>audio/</BaseURL><SegmentTemplate media="a-$Time$.m4s" initialization="init.mp4"/></Representation></AdaptationSet></Period></MPD>`);
    return;
  }
  if (anfrage.url === "/dash/liste.mpd") {
    antwort.end(`<MPD><Period><AdaptationSet><Representation><BaseURL>../video/</BaseURL><SegmentList><Initialization sourceURL="init.mp4"/><SegmentURL media="a.m4s" mediaRange="0-20"/></SegmentList></Representation><Representation><BaseURL>../video/film.mp4</BaseURL><SegmentBase indexRange="10-20"><Initialization range="0-9"/></SegmentBase></Representation></AdaptationSet></Period></MPD>`);
    return;
  }
  if (anfrage.url === "/dash/geerbt.mpd") {
    antwort.end('<MPD><Period><AdaptationSet><SegmentTemplate media="seg-$RepresentationID$-$Number$.m4s" initialization="init-$RepresentationID$.mp4" timescale="48000"><SegmentTimeline><S d="48000" r="3"/></SegmentTimeline></SegmentTemplate><Representation id="bild"><BaseURL>../video/</BaseURL></Representation><Representation id="ton"><BaseURL>../audio/</BaseURL><SegmentTemplate media="ton-$Number$.m4s"/></Representation></AdaptationSet></Period></MPD>');
    return;
  }
  if (anfrage.url === "/hls/start.m3u8") { antwort.end('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900000\nvideo/liste.m3u8?x=1\n#EXT-X-MEDIA:TYPE=AUDIO,URI="ton/liste.m3u8"\n'); return; }
  if (anfrage.url.startsWith("/hls/video/liste.m3u8")) { antwort.end('#EXTM3U\n#EXT-X-MAP:URI="init.mp4",BYTERANGE="10@0"\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:4,\nseg.m4s?sig=abc\n#EXT-X-ENDLIST'); return; }
  if (anfrage.url === "/drm.mpd") { antwort.end('<MPD><Period><ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011"/></Period></MPD>'); return; }
  if (anfrage.url === "/drm.m3u8") { antwort.end('#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://protected"'); return; }
  if (anfrage.url === "/falsch.mpd") { antwort.end('<!DOCTYPE MPD [<!ENTITY token SYSTEM "file:///private">]><MPD>&token;</MPD>'); return; }
  if (anfrage.url === "/langsam") {
    antwort.writeHead(200, { "content-type": "video/mp4" });
    antwort.write("1");
    langsamerAbbruch = new Promise(fertig => anfrage.once("close", fertig));
    return;
  }
  if (anfrage.url === "/fehler") { antwort.writeHead(416, { "content-range": "bytes */26" }).end(); return; }
  const daten = Buffer.from("abcdefghijklmnopqrstuvwxyz");
  const bereich = /^bytes=(\d+)-(\d+)$/.exec(anfrage.headers.range || "");
  const teil = bereich ? daten.subarray(Number(bereich[1]), Number(bereich[2]) + 1) : daten;
  antwort.writeHead(bereich ? 206 : 200, { "content-type": "video/mp4", "content-length": teil.length,
    "accept-ranges": "bytes", ...(bereich ? { "content-range": `bytes ${bereich[1]}-${bereich[2]}/${daten.length}` } : {}) });
  antwort.end(anfrage.method === "HEAD" ? undefined : teil);
});

async function mitQuelle(pfad, typ, fn, extra = {}) {
  const quelle = await oeffnen({ adresse: basis + pfad, typ, kopfzeilen: {
    referer: "https://player.example/", origin: "https://player.example", "user-agent": "ELFIX-Test",
    cookie: "sitzung=abc", authorization: "Bearer token"
  }, ...extra });
  try { await fn(quelle); } finally { quelle.beenden(); }
}

pruefe("Direktdatei streamt Bytebereiche mit den Sitzungskopfzeilen", async () => {
  await mitQuelle("/video.mp4", "datei", async quelle => {
    const antwort = await fetch(quelle.adresse, { headers: { range: "bytes=4-9", "if-range": '"v1"' } });
    assert.equal(antwort.status, 206);
    assert.equal(await antwort.text(), "efghij");
    assert.equal(antwort.headers.get("content-range"), "bytes 4-9/26");
    const letzte = abrufe.at(-1);
    assert.equal(letzte.headers.referer, "https://player.example/");
    assert.equal(letzte.headers.origin, "https://player.example");
    assert.equal(letzte.headers["user-agent"], "ELFIX-Test");
    assert.equal(letzte.headers.cookie, "sitzung=abc");
    assert.equal(letzte.headers["if-range"], '"v1"');
  });
});

pruefe("HEAD und HTTP-Fehler behalten Status und Länge", async () => {
  await mitQuelle("/video.mp4", "datei", async quelle => {
    const antwort = await fetch(quelle.adresse, { method: "HEAD" });
    assert.equal(antwort.status, 200);
    assert.equal(antwort.headers.get("content-length"), "26");
    assert.equal(await antwort.text(), "");
    assert.equal(abrufe.at(-1).method, "HEAD");
  });
  await mitQuelle("/fehler", "datei", async quelle => {
    const antwort = await fetch(quelle.adresse);
    assert.equal(antwort.status, 416);
    assert.equal(antwort.headers.get("content-range"), "bytes */26");
  });
});

pruefe("DASH löst BaseURL nach Weiterleitung und Vorlagen samt Ton auf", async () => {
  await mitQuelle("/umleitung", "dash", async quelle => {
    const text = await (await fetch(quelle.adresse)).text();
    assert(text.includes('mediaPresentationDuration="PT10S"'));
    const vorlagen = [...text.matchAll(/\bmedia="([^"]+)"/g)].map(t => t[1]);
    assert.equal(vorlagen.length, 3);
    assert(vorlagen.every(u => u.startsWith("http://127.0.0.1:")));
    await (await fetch(vorlagen[0].replace("$RepresentationID$", "bild").replace("$Number%05d$", "00003"))).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/seg-bild-00003.m4s?sig=a&b=c");
    await (await fetch(vorlagen.at(-1).replace("$Time$", "48000"))).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/audio/a-48000.m4s");
    const init = [...text.matchAll(/initialization="([^"]+)"/g)][0][1].replace("$RepresentationID$", "bild");
    await (await fetch(init)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/init-bild.mp4");
  });
});

pruefe("DASH SegmentList und SegmentBase behalten Bereiche", async () => {
  await mitQuelle("/dash/liste.mpd", "dash", async quelle => {
    const text = await (await fetch(quelle.adresse)).text();
    assert(text.includes('mediaRange="0-20"'));
    assert(text.includes('indexRange="10-20"'));
    const media = /media="([^"]+)"/.exec(text)[1];
    await (await fetch(media)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/a.m4s");
    const dateien = [...text.matchAll(/<BaseURL>([^<]+)<\/BaseURL>/g)].map(m => m[1]);
    await (await fetch(dateien[1], { headers: { range: "bytes=0-9" } })).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/film.mp4");
    assert.equal(abrufe.at(-1).headers.range, "bytes=0-9");
  });
});

pruefe("DASH-Vorlagen erben die Medienbasis jeder Representation", async () => {
  await mitQuelle("/dash/geerbt.mpd", "dash", async quelle => {
    const text = await (await fetch(quelle.adresse)).text();
    const bild = /<Representation id="bild">([\s\S]*?)<\/Representation>/.exec(text)[1];
    const ton = /<Representation id="ton">([\s\S]*?)<\/Representation>/.exec(text)[1];
    assert(bild.includes('<S d="48000" r="3"/>'));
    assert(ton.includes('timescale="48000"'));
    assert(ton.includes('<S d="48000" r="3"/></SegmentTimeline></SegmentTemplate>'));
    const bildUrl = /media="([^"]+)"/.exec(bild)[1].replace("$RepresentationID$", "bild").replace("$Number$", "2");
    await (await fetch(bildUrl)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/video/seg-bild-2.m4s");
    const init = /initialization="([^"]+)"/.exec(ton)[1].replace("$RepresentationID$", "ton");
    await (await fetch(init)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/audio/init-ton.mp4");
  });
});

pruefe("HLS hält Varianten, Audio, MAP, BYTERANGE und AES-128 im Sitzungsabruf", async () => {
  await mitQuelle("/hls/start.m3u8", "hls", async quelle => {
    const master = await (await fetch(quelle.adresse)).text();
    const liste = master.split("\n").find(z => z.startsWith("http"));
    const text = await (await fetch(liste)).text();
    assert(text.includes('BYTERANGE="10@0"'));
    const key = /#EXT-X-KEY:[^\n]*URI="([^"]+)"/.exec(text)[1];
    await (await fetch(key)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/hls/video/key.bin");
    const segment = text.split("\n").find(z => z.startsWith("http"));
    await (await fetch(segment)).arrayBuffer();
    assert.equal(abrufe.at(-1).url, "/hls/video/seg.m4s?sig=abc");
    const ton = /#EXT-X-MEDIA:[^\n]*URI="([^"]+)"/.exec(master)[1];
    assert(ton.startsWith("http://127.0.0.1:"));
  });
});

pruefe("Unregistrierte Ziele, falscher Host, Origin und Methoden bleiben gesperrt", async () => {
  await mitQuelle("/video.mp4", "datei", async quelle => {
    const vorher = abrufe.length;
    for (const [url, optionen, status] of [[quelle.adresse + "?url=https://fremd.example", {}, 404],
      [quelle.adresse.replace(/\/[a-f0-9]{48}\//, "/falsch/"), {}, 404],
      [quelle.adresse, { headers: { origin: "https://fremd.example" } }, 403],
      [quelle.adresse, { method: "POST" }, 405]]) {
      const antwort = await fetch(url, optionen);
      assert.equal(antwort.status, status);
      await antwort.arrayBuffer();
    }
    assert.equal(abrufe.length, vorher);
    const status = await new Promise((fertig, fehler) => {
      http.get(quelle.adresse, { headers: { host: "fremd.example" } }, antwort => {
        antwort.resume(); antwort.once("end", () => fertig(antwort.statusCode));
      }).once("error", fehler);
    });
    assert.equal(status, 403);
    assert.equal(abrufe.length, vorher);
  });
});

pruefe("Weiterleitung an andere Origin erhält keine kopierten Geheimnisse", async () => {
  const koepfe = [];
  await mitQuelle("/video.mp4", "datei", async quelle => {
    assert.equal(await (await fetch(quelle.adresse)).text(), "ok");
    assert.equal(koepfe[0].get("cookie"), "sitzung=abc");
    assert.equal(koepfe[1].get("cookie"), null);
    assert.equal(koepfe[1].get("authorization"), null);
    assert.equal(koepfe[1].get("referer"), "https://player.example/");
  }, { abruf: async (_url, optionen) => {
    assert.equal(optionen.redirect, "manual");
    assert.equal(optionen.credentials, "include");
    koepfe.push(optionen.headers);
    return koepfe.length === 1 ? new Response(null, { status: 302, headers: { location: "https://cdn.example/film.mp4" } }) : new Response("ok");
  } });
});

pruefe("DRM und externe XML-Entitäten werden ausdrücklich abgelehnt", async () => {
  for (const pfad of ["/drm.mpd", "/drm.m3u8", "/falsch.mpd"]) await mitQuelle(pfad, "auto", async quelle => {
    const antwort = await fetch(quelle.adresse);
    assert.equal(antwort.status, 502);
    await antwort.arrayBuffer();
  });
});

pruefe("Abbruch schließt den laufenden Medienabruf und beendet den Server", async () => {
  await mitQuelle("/langsam", "datei", async quelle => {
    const signal = new AbortController();
    const antwort = await fetch(quelle.adresse, { signal: signal.signal });
    const lesen = antwort.body.getReader();
    assert.equal((await lesen.read()).value[0], 49);
    signal.abort();
    await Promise.race([langsamerAbbruch, new Promise((_r, reject) => setTimeout(() => reject(new Error("Upstream blieb offen")), 1000))]);
    quelle.beenden();
    await assert.rejects(fetch(quelle.adresse));
  });
});

(async () => {
  await new Promise(fertig => server.listen(0, "127.0.0.1", fertig));
  basis = `http://127.0.0.1:${server.address().port}`;
  let bestanden = 0;
  try {
    for (const { name, fn } of pruefungen) {
      try { await fn(); bestanden++; console.log(`OK    ${name}`); }
      catch (fehler) { console.log(`FAIL  ${name}\n      ${fehler.stack}`); }
    }
  } finally { server.closeAllConnections(); server.close(); }
  console.log(`\n${bestanden}/${pruefungen.length} bestanden`);
  process.exitCode = bestanden === pruefungen.length ? 0 : 1;
})();
