"use strict";

/*
 * Profile auf Fernseher und Handy - die Verkabelung, nicht die Sache selbst.
 *
 * Wer es gibt, wer wechseln darf, wann eine PIN noetig ist, was ein Kind sehen
 * darf und wann Schluss ist: alles das steht in `profile.js` und
 * `profil-schutz.js`, denselben Modulen wie am Rechner. Hier laeuft dieselbe
 * Klasse, nur auf einem Ordner, den Java fuehrt: gelesen wird, was Java beim
 * Start hereinreicht, und jede Aenderung geht als Ereignis zurueck.
 *
 * Gewechselt wird wie am Rechner durch einen Neustart. Java liest beim Start
 * selbst nach, welches Profil offen ist - der Kern steht da noch nicht.
 */
(function () {
  const { Profilablage, haushaltSchluessel, HAUPT, MAX_PROFILE } = require("profile");
  const schutz = require("profil-schutz");
  const statistik = require("statistik");
  const youtube = require("youtube");
  const { Geraeteabgleich } = require("geraete");

  const LISTE = "profile.json";

  let ablage = null;
  let haushalt = null;
  /** Offen ist ein Profil erst, wenn feststeht, wer davorsitzt. */
  let frei = false;
  /** Die Freunde haengen an Namen, Schaltern und daran, ob das Profil offen ist. */
  let haken = null;

  function ereignis(name, nutzlast) {
    if (window.ElfixKern && typeof window.ElfixKern.ereignis === "function") window.ElfixKern.ereignis(name, nutzlast);
  }

  // --- Der Ordner ------------------------------------------------------------

  /** Was `profile.js` von fs braucht - auf dem, was Java hereinreicht. */
  function ordnerErsatz(dateien, ordner) {
    const inhalt = new Map(Object.entries(dateien || {}));
    const namen = new Set(ordner || []);
    const offen = new Map();
    let nummer = 0;
    const fehlt = (pfad) => Object.assign(new Error(`Nicht da: ${pfad}`), { code: "ENOENT" });
    const ordnerName = (pfad) => (String(pfad).startsWith("profile/") && !String(pfad).slice(8).includes("/") ? String(pfad).slice(8) : "");
    return {
      readFileSync(pfad) {
        if (!inhalt.has(pfad)) throw fehlt(pfad);
        return inhalt.get(pfad);
      },
      readdirSync: () => [...namen],
      mkdirSync() {},
      openSync(pfad) { nummer += 1; offen.set(nummer, { pfad, text: "" }); return nummer; },
      writeSync(griff, text) { offen.get(griff).text += text; return Buffer.byteLength(text); },
      fsyncSync() {},
      closeSync(griff) {
        const datei = offen.get(griff);
        if (!datei) return;
        offen.delete(griff);
        inhalt.set(datei.pfad, datei.text);
      },
      renameSync(von, nach) {
        if (ordnerName(von)) {
          if (!namen.delete(ordnerName(von))) throw fehlt(von);
          namen.add(ordnerName(nach));
          ereignis("profil:ordner", { von: ordnerName(von), nach: ordnerName(nach) });
          return;
        }
        if (!inhalt.has(von)) throw fehlt(von);
        inhalt.set(nach, inhalt.get(von));
        inhalt.delete(von);
        const teile = String(nach).split("/");
        if (teile.length === 3) namen.add(teile[1]);
        ereignis("profil:datei", { pfad: nach, text: inhalt.get(nach) });
      },
      rmSync(pfad) {
        if (!ordnerName(pfad)) { inhalt.delete(pfad); return; }
        namen.delete(ordnerName(pfad));
        ereignis("profil:ordner", { von: ordnerName(pfad), nach: "" });
      }
    };
  }

  // --- PIN -------------------------------------------------------------------

  class PinFehlt extends Error {
    constructor(profil, text) { super(text); this.pinVon = { id: profil.id, name: profil.name }; }
  }

  function pinVerlangen(profil, pin) {
    if (!profil || !profil.pin) return;
    const warten = ablage.pinFehler.bis - Date.now();
    if (warten > 0) throw new PinFehlt(profil, `Zu oft falsch. Warte noch ${Math.ceil(warten / 1000)} Sekunden.`);
    if (!pin) throw new PinFehlt(profil, "");
    const passt = schutz.pinPasst(profil.pin, pin);
    ablage.pinFehler = passt ? { n: 0, bis: 0 } : schutz.nachFehler(ablage.pinFehler, Date.now());
    ablage.schreiben();
    if (!passt) throw new PinFehlt(profil, "Die PIN stimmt nicht.");
  }

  const offenes = () => (frei ? ablage.aktives() : null);
  const aenderPin = (pin) => pinVerlangen(schutz.aenderPin(ablage.alle(), ablage.aktives()), pin);

  // --- Einrichten ------------------------------------------------------------

  /**
   * @param vorgaben { dateien, ordner, fernseher, name }
   */
  function starten(vorgaben) {
    const angaben = vorgaben || {};
    const neu = !(angaben.dateien || {})[LISTE];
    ablage = new Profilablage("", { fs: ordnerErsatz(angaben.dateien, angaben.ordner), log: (text) => {
      if (window.AndroidKern && window.AndroidKern.protokoll) window.AndroidKern.protokoll("info", text);
    } });
    // Ein Handy gehoert meist einem, ein Fernseher allen: dort wird gefragt.
    if (neu) ablage.fragen = angaben.fernseher === true;
    ablage.hauptBenennen(angaben.name);
    ablage.aufraeumen();
    const alle = ablage.alle();
    frei = ablage.gewechselt
      || (!(ablage.fragen && alle.length > 1) && !schutz.wechselPin(alle, ablage.aktives(), null));
    return stand();
  }

  /**
   * Der Raum, ueber den die Profilliste laeuft - ein eigener Schluessel aus dem
   * des Hauptprofils, wie am Rechner.
   */
  function konfigurieren(einstellungen) {
    if (!ablage) return null;
    const angaben = einstellungen || {};
    if (!haushalt) {
      haushalt = new Geraeteabgleich({
        onWatchparty: (liste) => {
          const { geaendert, aktivesWeg } = ablage.uebernehmen(liste);
          // Sofort die vereinte Liste, sonst ginge gleich die alte von hier hinaus.
          haushalt.eigeneWatchparty = ablage.liste;
          setTimeout(() => haushalt.watchpartySetzen(ablage.liste), 0);
          if (geaendert) melden({ aktivesWeg });
          return false;
        }
      });
    }
    const schluessel = angaben.enabled ? haushaltSchluessel(angaben.schluessel) : "";
    haushalt.konfigurieren({ ...angaben, enabled: Boolean(schluessel), schluessel });
    haushalt.watchpartySetzen(ablage.liste);
    return haushalt.status();
  }

  /** Dieses Geraet schliesst sich einem anderen Schluessel an. */
  function hauptNachgeben() {
    if (ablage) ablage.hauptNachgeben();
    return true;
  }

  // --- Was zu sehen ist ------------------------------------------------------

  /** Ohne Schluessel und ohne PIN: die Oberflaeche braucht sie nicht. */
  function stand() {
    const aktiv = ablage.aktives();
    return {
      profile: [...ablage.alle(), ...(ablage.istGast() ? [aktiv] : [])].map((p) => ({ id: p.id, name: p.name, farbe: p.farbe,
        zeichen: p.zeichen, bild: p.bild, kind: p.kind, limit: p.limit, pin: Boolean(p.pin), gast: Boolean(p.gast), aktiv: p.id === ablage.aktiv })),
      hoechstens: MAX_PROFILE,
      fragen: ablage.fragen,
      gesperrt: !frei
    };
  }

  function melden(dazu) {
    ereignis("profil:stand", { ...stand(), ...(dazu || {}) });
    if (haken) haken();
  }

  function geaendert() {
    if (haushalt) haushalt.watchpartySetzen(ablage.liste);
    melden();
  }

  // Ein Fehler hier ist eine Auskunft ("Name gibt es schon") und keine Panne.
  function auskunft(arbeit) {
    return (...werte) => {
      try {
        if (!ablage) throw new Error("ELFIX startet noch.");
        const ergebnis = arbeit(...werte) || {};
        if (haken) haken();
        return { ok: true, ...ergebnis, stand: stand() };
      } catch (fehler) {
        return { ok: false, text: String((fehler && fehler.message) || fehler), ...(fehler && fehler.pinVon ? { pinVon: fehler.pinVon } : {}),
          stand: ablage ? stand() : null };
      }
    };
  }

  const anlegen = auskunft((wunsch, pin) => {
    aenderPin(pin);
    const { id } = ablage.anlegen(wunsch);
    geaendert();
    return { id };
  });

  const umbenennen = auskunft((id, name, pin) => {
    if (String(id) !== ablage.aktiv) aenderPin(pin);
    ablage.aendern(String(id), { name });
    geaendert();
  });

  const loeschen = auskunft((id, pin) => {
    aenderPin(pin);
    ablage.loeschen(String(id));
    geaendert();
  });

  const wechseln = auskunft((id, pin) => {
    const ziel = ablage.eintrag(String(id));
    if (!ziel) throw new Error("Dieses Profil gibt es nicht mehr.");
    pinVerlangen(schutz.wechselPin(ablage.alle(), ziel, offenes()), pin);
    if (ziel.id === ablage.aktiv) {
      frei = true;
      return { offen: true };
    }
    ablage.waehlen(ziel.id);
    return { neustart: true };
  });

  const gast = auskunft((pin) => {
    if (ablage.istGast()) { frei = true; return { offen: true }; }
    pinVerlangen(schutz.wechselPin(ablage.alle(), { id: "", pin: null, kind: null, limit: null }, offenes()), pin);
    ablage.waehlen(ablage.gastAnlegen().id);
    return { neustart: true };
  });

  const fragen = auskunft((an, pin) => {
    aenderPin(pin);
    ablage.fragen = an === true;
    ablage.schreiben();
  });

  const sperren = auskunft(() => {
    if (ablage.alle().length < 2 && !ablage.aktives().pin) throw new Error("Dafür braucht es ein zweites Profil oder eine PIN.");
    frei = false;
  });

  // --- Zeitlimit und Kinderprofil ----------------------------------------------

  const heute = () => statistik.tagesschluessel(new Date());

  /** @param sitzungen die von heute - Java reicht sie herein */
  function zeit(sitzungen) {
    const profil = ablage && ablage.aktives();
    if (!profil || !profil.limit) return { frei: true, rest: null, grund: "" };
    const zugabe = ablage.zugaben[profil.id];
    return schutz.zeitStand(profil.limit, profil.limit.minuten ? schutz.heuteGesehen(sitzungen) : 0, new Date(),
      zugabe && zugabe.tag === heute() ? Number(zugabe.minuten) || 0 : 0);
  }

  const zeitmehr = auskunft((minuten, pin, sitzungen) => {
    pinVerlangen(ablage.eintrag(HAUPT), pin);
    const { id, limit } = ablage.aktives();
    if (!limit) return {};
    const alt = ablage.zugaben[id];
    const bisher = alt && alt.tag === heute() ? alt.minuten : 0;
    const dazu = Math.min(240, Math.max(5, Number(minuten) || 30));
    // Ab jetzt so lange - nicht ab dem Ende, das vielleicht eine Stunde her ist.
    const vorbei = zeit(sitzungen).frei ? 0 : schutz.zeitUeberzogen(limit, schutz.heuteGesehen(sitzungen), new Date(), bisher);
    ablage.zugaben = { [id]: { tag: heute(), minuten: bisher + dazu + vorbei } };
    ablage.schreiben();
    return { text: `Noch ${dazu} Minuten.` };
  });

  const kind = () => (ablage && ablage.aktives() && ablage.aktives().kind) || null;
  const seiten = () => require("empfehlung-bruecke");

  /** Darf das hier aufgehen? Leer heisst ja, sonst der Satz fuer den Bildschirm. */
  async function verboten(providerId, url, sitzungen) {
    if (!ablage) return "ELFIX startet noch.";
    const lage = zeit(sitzungen);
    if (!lage.frei) return lage.grund;
    const grenze = kind();
    if (!grenze) return "";
    if (!url || youtube.istYoutubeUrl(url)) return "Das geht in einem Kinderprofil nicht.";
    const fsk = await fskHolen(providerId, url);
    if (schutz.fskErlaubt(grenze, fsk)) return "";
    return Number.isInteger(fsk) ? `Der Titel ist ab ${fsk}, dieses Profil geht bis ${grenze.fsk}.`
      : "Zu dem Titel gibt es keine verlässliche Altersfreigabe. Im Kinderprofil bleibt er deshalb zu.";
  }

  async function fskHolen(providerId, url) {
    const da = seiten().fskBekannt(url);
    return da !== undefined ? da : seiten().fskHolen(providerId, url);
  }

  /** Vorschlaege: im Kinderprofil nur, was nachweislich passt. */
  function filtern(liste) {
    const grenze = kind();
    if (!grenze || !Array.isArray(liste)) return liste;
    return liste.flatMap((e) => {
      if (Array.isArray(e && e.items)) return [{ ...e, items: filtern(e.items) }];
      return schutz.fskErlaubt(grenze, seiten().fskBekannt(e && e.url)) ? [e] : [];
    });
  }

  /**
   * Suchtreffer. Unbekannte Titel werden einmal nachgeschlagen, hoechstens zwoelf
   * je Anbieter - wie am Rechner.
   * @param treffer [{ provider, url }]
   * @returns {string[]} die Adressen, die bleiben duerfen
   */
  async function sucheFiltern(treffer) {
    const grenze = kind();
    const liste = Array.isArray(treffer) ? treffer : [];
    if (!grenze) return liste.map((t) => t.url);
    const jeAnbieter = new Map();
    for (const t of liste) {
      if (seiten().fskBekannt(t.url) !== undefined || youtube.istYoutubeUrl(t.url)) continue;
      const offen = jeAnbieter.get(t.provider) || [];
      if (offen.length < 12) offen.push(t);
      jeAnbieter.set(t.provider, offen);
    }
    await Promise.all([...jeAnbieter.values()].map(async (offen) => {
      for (let i = 0; i < offen.length; i += 4) await Promise.all(offen.slice(i, i + 4).map((t) => fskHolen(t.provider, t.url)));
    }));
    return liste.filter((t) => !youtube.istYoutubeUrl(t.url) && schutz.fskErlaubt(grenze, seiten().fskBekannt(t.url))).map((t) => t.url);
  }

  module.exports = { starten, konfigurieren, hauptNachgeben, stand: () => (ablage ? stand() : null), anlegen, umbenennen, loeschen, wechseln, gast,
    ablage: () => ablage, beiAenderung: (fn) => { haken = fn; }, geaendert, fragen, sperren, zeit, zeitmehr, verboten, filtern, sucheFiltern };
})();
