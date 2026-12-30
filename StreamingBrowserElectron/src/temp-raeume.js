"use strict";

/*
 * Die Raeume, die es nur fuer einen gemeinsamen Abend gibt.
 *
 * Bis 2.1.33 legte jedes Mitschauen einen Raum in den Einstellungen an, und zwar
 * auf beiden Seiten einen eigenen. Nach drei Freunden standen dort sechs Raeume,
 * die niemand angelegt hatte. Diese hier stehen nur im Speicher: nicht in den
 * Einstellungen, nicht im Geraeteabgleich. Wer nicht mehr darin schaut, ist nach
 * einer kurzen Schonfrist draussen.
 */
const NACH_DEM_SCHAUEN_MS = 90 * 1000;
// Eingeladen, aber noch nichts angemacht: da darf man sich Zeit lassen.
const OHNE_SCHAUEN_MS = 30 * 60 * 1000;
const HOECHSTENS = 3;

class TempRaeume {
  constructor(jetzt = Date.now) {
    this.jetzt = jetzt;
    this.raeume = new Map();
  }

  get codes() { return [...this.raeume.keys()]; }
  hat(raum) { return this.raeume.has(raum); }

  betreten(raum, freundId = "") {
    const alt = this.raeume.get(raum);
    this.raeume.set(raum, { freundId: freundId || alt?.freundId || "", benutzt: alt?.benutzt || false, zuletzt: this.jetzt() });
  }

  /** Der offene Raum mit diesem Freund - damit aus zwei Fragen nicht zwei Raeume werden. */
  mit(freundId) {
    return this.codes.find((raum) => freundId && this.raeume.get(raum).freundId === freundId) || "";
  }

  verlassen(raum) { return this.raeume.delete(raum); }

  /** Zu viele auf einmal: die am laengsten unbenutzten muessen weichen. */
  ueberzaehlig(behalten) {
    return this.codes.filter((raum) => raum !== behalten).sort((a, b) => this.raeume.get(a).zuletzt - this.raeume.get(b).zuletzt)
      .slice(0, Math.max(0, this.raeume.size - HOECHSTENS));
  }

  /** @param inBenutzung(raum) @returns die Raeume, die jetzt gehen */
  faellig(inBenutzung) {
    const jetzt = this.jetzt();
    return this.codes.filter((raum) => {
      const r = this.raeume.get(raum);
      if (inBenutzung(raum)) { r.benutzt = true; r.zuletzt = jetzt; return false; }
      return jetzt - r.zuletzt > (r.benutzt ? NACH_DEM_SCHAUEN_MS : OHNE_SCHAUEN_MS);
    });
  }
}

module.exports = { TempRaeume, NACH_DEM_SCHAUEN_MS, OHNE_SCHAUEN_MS, HOECHSTENS };
