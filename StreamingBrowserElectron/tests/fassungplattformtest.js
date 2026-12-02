"use strict";

// Die Sub/Dub-Vorwahl auf der neuen Plattform (S.to seit Sommer, AniWorld seit
// November 2026). Dort gibt es kein data-lang-key mehr - ELFIX lernte seitdem
// nichts und waehlte nichts vor, und die 14 gespeicherten Untertitel-Wahlen
// ("3", japanese-german) griffen nicht.
//
// Das Mini-Dokument bildet die echten Seiten nach, wie sie am 2026-12-02
// gemessen wurden (Naruto S01E01 auf AniWorld, Futurama S01E01 auf S.to). Das
// Skript selbst lief am selben Tag im Browser gegen beide echten Seiten und
// schaltete dort um; dieser Test haelt das fest.
const vm = require("node:vm");
const fassung = require("../src/fassung");
const direktlinks = require("../src/direktlinks");

const checks = [];
const check = (name, value, detail = "") => {
  checks.push(Boolean(value));
  console.log(`${value ? "OK  " : "FAIL"}  ${name}${!value && detail ? "   -> " + detail : ""}`);
};

// --- Ein kleines Dokument: Tag, Klassen, Attribute, Kinder ---------------------
function element(tag, attrs = {}, klassen = []) {
  const node = {
    tagName: tag.toUpperCase(), attrs: { ...attrs }, klassen: new Set(klassen), kinder: [], parent: null, horcher: {},
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? String(this.attrs[name]) : null; },
    setAttribute(name, wert) { this.attrs[name] = String(wert); },
    get className() { return [...this.klassen].join(" "); },
    classList: null,
    closest(auswahl) {
      for (let lauf = this; lauf; lauf = lauf.parent) if (passt(lauf, auswahl)) return lauf;
      return null;
    },
    addEventListener(art, fn) { (this.horcher[art] = this.horcher[art] || []).push(fn); },
    dispatchEvent(ereignis) {
      ereignis.target = this;
      for (const fn of dokument.horcher[ereignis.type] || []) fn(ereignis);
      for (let lauf = this; lauf; lauf = lauf.parent) for (const fn of lauf.horcher[ereignis.type] || []) fn(ereignis);
      return true;
    }
  };
  node.classList = {
    contains: (k) => node.klassen.has(k), add: (k) => node.klassen.add(k), remove: (k) => node.klassen.delete(k)
  };
  return node;
}
function haengen(eltern, ...kinder) { for (const kind of kinder) { kind.parent = eltern; eltern.kinder.push(kind); } return eltern; }
function alle(node) { return node.kinder.flatMap((kind) => [kind, ...alle(kind)]); }
// Waehler: ".klasse[attr]", ".klasse", "[attr]", "#id", durch Kommas getrennt.
function passt(node, auswahl) {
  return String(auswahl).split(",").map((teil) => teil.trim()).some((teil) => {
    const m = teil.match(/^(#[\w-]+)?(\.[\w-]+)?(?:\[([\w-]+)\])?$/);
    if (!m || !(m[1] || m[2] || m[3])) return false;
    if (m[1] && node.attrs.id !== m[1].slice(1)) return false;
    if (m[2] && !node.klassen.has(m[2].slice(1))) return false;
    if (m[3] && node.getAttribute(m[3]) === null) return false;
    return true;
  });
}
const dokument = { horcher: {} };

function kontextFuer(wurzel) {
  const meldungen = [];
  const fenster = {};
  fenster.top = fenster;
  const kontext = {
    window: fenster,
    location: { href: "https://aniworld.to/anime/naruto/staffel-1/episode-1" },
    document: {
      querySelectorAll: (auswahl) => alle(wurzel).filter((node) => passt(node, auswahl)),
      querySelector: (auswahl) => alle(wurzel).find((node) => passt(node, auswahl)) || null,
      getElementById: (id) => alle(wurzel).find((node) => node.attrs.id === id) || null,
      addEventListener: (art, fn) => { (dokument.horcher[art] = dokument.horcher[art] || []).push(fn); }
    },
    getComputedStyle: () => ({ display: "block", visibility: "visible" }),
    MouseEvent: function MouseEvent(art, init) { this.type = art; Object.assign(this, init || {}); this.isTrusted = false; },
    console: { log: (zeile) => meldungen.push(String(zeile)) },
    URL, Array, Number, Math, Date, JSON, String, Boolean, Object, Map
  };
  kontext.globalThis = kontext;
  vm.createContext(kontext);
  return {
    kontext, meldungen,
    laufen: (wunsch) => vm.runInContext(fassung.fassungScript(wunsch), kontext),
    staende: () => meldungen.filter((z) => z.startsWith(fassung.MELDE_STAND)),
    wahlen: () => meldungen.filter((z) => z.startsWith(fassung.MELDE_WAHL))
  };
}

// AniWorld: Sprachleiste + Hosterknoepfe je Spur. Die Seite schaltet beim
// Klick auf die Leiste um (aria-pressed), wie ihr eigenes Skript.
function aniworld({ spuren = [["de", "1", "Deutsch · Synchron"], ["ja+de", "3", "Deutsch · Untertitel"], ["ja+en", "2", "Englisch · Untertitel"]], aktiv = "de" } = {}) {
  dokument.horcher = {};
  const wurzel = element("body");
  const leiste = spuren.map(([spur]) => element("button", { "data-track-key": spur, "aria-pressed": spur === aktiv ? "true" : "false" },
    ["hb-lang", "hb-lang-item", ...(spur === aktiv ? ["active"] : [])]));
  const knoepfe = [];
  for (const [spur, id, label] of spuren) {
    for (const hoster of ["VOE", "Filemoon"]) {
      const li = element("li", { "data-track-key": spur }, ["hb-host-li"]);
      const knopf = element("button", { "data-play-url": `/r?t=${spur}-${hoster}`, "data-provider-name": hoster,
        "data-language-label": label, "data-track-key": spur, "data-language-id": id }, ["link-box", "hb-host-item"]);
      haengen(li, knopf);
      knoepfe.push(knopf);
      haengen(wurzel, li);
    }
  }
  haengen(wurzel, ...leiste);
  for (const knopf of leiste) {
    knopf.addEventListener("click", () => {
      for (const anderer of leiste) {
        const an = anderer === knopf;
        anderer.setAttribute("aria-pressed", an ? "true" : "false");
        if (an) anderer.classList.add("active"); else anderer.classList.remove("active");
      }
    });
  }
  return { ...kontextFuer(wurzel), leiste, knoepfe };
}

// S.to: keine Leiste. Knoepfe nach Sprache, der aktive traegt "active", der
// Rahmen bekommt sein src verzoegert (hier: gar nicht - das prueft die Regel,
// dass "active" vor dem Rahmen zaehlt).
function sto({ aktiv = "1" } = {}) {
  dokument.horcher = {};
  const wurzel = element("body");
  const rahmen = element("iframe", { id: "player-iframe", src: "/r?t=1-VOE" });
  const knoepfe = [];
  for (const [id, label] of [["1", "Deutsch"], ["2", "Englisch"]]) {
    for (const hoster of ["VOE", "Vidoza"]) {
      const knopf = element("button", { "data-play-url": `/r?t=${id}-${hoster}`, "data-provider-name": hoster,
        "data-language-label": label, "data-language-id": id }, ["link-box", ...(id === aktiv && hoster === "VOE" ? ["active"] : [])]);
      knoepfe.push(knopf);
      haengen(wurzel, knopf);
    }
  }
  haengen(wurzel, rahmen);
  for (const knopf of knoepfe) {
    knopf.addEventListener("click", () => {
      for (const anderer of knoepfe) if (anderer === knopf) anderer.classList.add("active"); else anderer.classList.remove("active");
    });
  }
  return { ...kontextFuer(wurzel), knoepfe, rahmen };
}

// --- AniWorld --------------------------------------------------------------------
{
  const s = aniworld();
  check("AniWorld ohne Wunsch: nichts geklickt, Stand gemeldet",
    s.laufen(null) === "ohne-wunsch" && s.staende()[0] === `${fassung.MELDE_STAND}1:german`, s.staende().join());
}
{
  const s = aniworld();
  const ergebnis = s.laufen({ key: "3", roh: "japanese-german" });
  check("Gespeicherte Untertitel-Wahl (3) schaltet auf ja+de um", ergebnis === "gewechselt:japanese-german"
    && s.leiste.find((k) => k.getAttribute("aria-pressed") === "true").getAttribute("data-track-key") === "ja+de", ergebnis);
}
{
  const s = aniworld({ aktiv: "ja+de" });
  check("Steht die Wahl schon, passiert nichts", s.laufen({ key: "3" }) === "steht");
}
{
  const s = aniworld({ spuren: [["de", "1", "Deutsch · Synchron"]] });
  check("Gibt es die Fassung bei dieser Folge nicht, bleibt alles stehen", s.laufen({ key: "3" }) === "fehlt");
}
{
  const s = aniworld();
  check("Nur der Flaggenname ohne Zahl findet die Spur auch", s.laufen({ key: "", roh: "japanese-english" }) === "gewechselt:japanese-english");
}
{
  const s = aniworld();
  s.laufen(null);
  s.leiste[2].dispatchEvent({ type: "click", isTrusted: true });
  const wahl = s.wahlen()[0] || "";
  const gelesen = fassung.meldung(wahl);
  check("Ein echter Klick auf die Leiste wird gelernt, mit Namen",
    wahl === `${fassung.MELDE_WAHL}2:japanese-english` && gelesen?.art === "wahl"
    && gelesen.fassung.key === "2" && gelesen.fassung.name === "Japanisch, Englische Untertitel", wahl);
  s.knoepfe[2].dispatchEvent({ type: "click", isTrusted: true });
  check("Ein echter Klick auf einen Hosterknopf lehrt dessen Sprache", s.wahlen()[1] === `${fassung.MELDE_WAHL}3:japanese-german`, s.wahlen().join());
}
{
  const s = aniworld();
  s.laufen({ key: "3" });
  check("Der eigene Klick der Vorwahl lehrt nichts", s.wahlen().length === 0);
}

// --- S.to -----------------------------------------------------------------------
{
  const s = sto();
  const ergebnis = s.laufen({ key: "2", roh: "Englisch" });
  const aktiv = s.knoepfe.filter((k) => k.classList.contains("active"));
  check("S.to: Englisch gewaehlt, derselbe Hoster in der anderen Sprache",
    ergebnis === "gewechselt:Englisch" && aktiv.length === 1 && aktiv[0].getAttribute("data-provider-name") === "VOE"
    && aktiv[0].getAttribute("data-language-id") === "2", ergebnis);
  check("S.to: der Stand ist die Vorgabe der Seite", s.staende()[0] === `${fassung.MELDE_STAND}1:Deutsch`);
}
{
  const s = sto();
  check("Alte S.to-Wahl als Wort ('Deutsch') steht schon", s.laufen({ key: "Deutsch", roh: "Deutsch" }) === "steht");
}

// --- Namen und Direktspieler -----------------------------------------------------
check("Beschriftungen der neuen Seite werden zu Worten",
  fassung.bezeichnung("Deutsch · Untertitel") === "Deutsche Untertitel"
  && fassung.bezeichnung("Englisch · Untertitel") === "Englische Untertitel"
  && fassung.bezeichnung("japanese-german") === "Japanisch, Deutsche Untertitel");
const liste = [
  { adresse: "a", hoster: "VOE", sprache: "1", spracheRoh: "german", sichtbar: false },
  { adresse: "b", hoster: "VOE", sprache: "3", spracheRoh: "japanese-german", sichtbar: false },
  { adresse: "c", hoster: "VOE", sprache: "2", spracheRoh: "japanese-english", sichtbar: false }
];
const gespeichert = { key: "3", roh: "japanese-german", name: "Japanisch, Deutsche Untertitel" };
check("Direktspieler: gespeicherte Wahl (3) stellt die passende Fassung nach vorn",
  direktlinks.linksOrdnen(liste, gespeichert)[0].adresse === "b");
check("Direktspieler-Skript liest data-language-id und die Spur",
  /data-language-id/.test(direktlinks.hosterlinkScript()) && /spurFlagge\[/.test(direktlinks.hosterlinkScript()));
check("Hosterauswahl findet frische Kacheln auch ueber die Zahl",
  /data-language-id'\)\) === klein\(wunsch\.sprache\)/.test(direktlinks.anbieterAuswahlScript({ hoster: "VOE", sprache: "3" })));

console.log(`${checks.filter(Boolean).length}/${checks.length} bestanden`);
process.exit(checks.every(Boolean) ? 0 : 1);
