"use strict";

/*
 * Raeume zwischen Freunden sind Wegwerf-Raeume (30.12.2026): sie entstehen beim
 * Mitschauen oder Einladen, heissen "Elias-David-0720cd43f6e3" und verschwinden
 * wieder, sobald niemand mehr darin schaut. Der Code ist nur fuer das Relay da -
 * auf dem Bildschirm und beim Vorlesen steht "Elias & David".
 */
(function raumnameUmd(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ELFIX_RAUMNAME = api;
}(globalThis, function createRaumname() {
  const FREUNDE_RAUM = /^((?:[\p{L}\p{N}]+-){1,2})[0-9a-f]{12}$/u;
  const istFreundeRaum = (code) => FREUNDE_RAUM.test(String(code || ""));
  function raumName(code) {
    const text = String(code || "");
    const treffer = FREUNDE_RAUM.exec(text);
    return treffer ? treffer[1].split("-").filter(Boolean).join(" & ") : text;
  }
  return { istFreundeRaum, raumName };
}));
