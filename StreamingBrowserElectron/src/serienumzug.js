"use strict";

/*
 * Wenn AniWorld eine Serie umbenennt.
 *
 * Gesehen am 7.12.2026: /anime/stream/my-hero-academia endet im 404, die Serie
 * heisst jetzt /anime/my-hero-academia-anime. Der Eintrag in ELFIX zeigte
 * dadurch weder Bild noch Folgen - er zeigte auf nichts.
 *
 * Gesucht wird in der A-Z-Liste von AniWorld (/animes): ein Eintrag mit genau
 * demselben Titel (nach titelSchluessel, also ohne Gross-/Kleinschreibung und
 * Satzzeichen). Gibt es keinen, aber einen Slug "<alt>-anime", wird der
 * genommen - genau das Muster des gesehenen Falls. Alles andere bleibt, wie es
 * ist: lieber ein toter Eintrag als einer, der auf eine fremde Serie zeigt.
 */

const taste = require("./taste");

/** Der Serien-Slug aus einer AniWorld-Adresse (alte und neue Form). */
function slugAusAdresse(adresse) {
  try {
    const url = new URL(String(adresse || ""));
    if (!/(?:^|\.)aniworld\.[a-z]+$/i.test(url.hostname)) return "";
    const teile = url.pathname.split("/").filter(Boolean);
    if (teile[0] !== "anime") return "";
    const slug = teile[1] === "stream" ? teile[2] : teile[1];
    return /^[a-z0-9-]+$/i.test(slug || "") ? slug.toLowerCase() : "";
  } catch {
    return "";
  }
}

/** Die A-Z-Liste: [{slug, titel}]. */
function listeLesen(html) {
  const liste = [];
  const muster = /<a[^>]*href="\/anime\/(?:stream\/)?([a-z0-9-]+)"[^>]*>([^<]{1,200})</gi;
  let treffer;
  while ((treffer = muster.exec(String(html || "")))) {
    const titel = treffer[2].replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, "\"").trim();
    if (titel) liste.push({ slug: treffer[1].toLowerCase(), titel });
  }
  return liste;
}

/** Der neue Slug fuer einen Titel - oder "", wenn es keinen eindeutigen gibt. */
function neuerSlug(liste, titel, alterSlug) {
  const schluessel = taste.titelSchluessel(titel);
  const andere = (Array.isArray(liste) ? liste : []).filter((e) => e.slug !== alterSlug);
  const gleich = schluessel ? andere.filter((e) => taste.titelSchluessel(e.titel) === schluessel) : [];
  const slugs = [...new Set(gleich.map((e) => e.slug))];
  if (slugs.length === 1) return slugs[0];
  if (slugs.length > 1) {
    const naechster = slugs.filter((s) => s.startsWith(`${alterSlug}-`));
    return naechster.length === 1 ? naechster[0] : "";
  }
  const anime = andere.find((e) => e.slug === `${alterSlug}-anime`);
  return anime ? anime.slug : "";
}

/** Dieselbe Adresse mit neuem Slug; Staffel und Folge bleiben. */
function adresseUmziehen(adresse, alterSlug, neuerSlugWert) {
  try {
    const url = new URL(String(adresse || ""));
    const teile = url.pathname.split("/").filter(Boolean);
    const stelle = teile[1] === "stream" ? 2 : 1;
    if (teile[0] !== "anime" || teile[stelle] !== alterSlug || !neuerSlugWert) return "";
    const rest = teile.slice(stelle + 1);
    url.pathname = "/" + ["anime", neuerSlugWert, ...rest].join("/");
    return url.href;
  } catch {
    return "";
  }
}

module.exports = { slugAusAdresse, listeLesen, neuerSlug, adresseUmziehen };
