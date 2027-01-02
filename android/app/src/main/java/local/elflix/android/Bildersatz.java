package local.elflix.android;

import java.net.URI;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Das heutige Titelbild zu einer Bildadresse, die es nicht mehr gibt.
 *
 * <p>Die Anbieter tauschen ihre Bilder aus und loeschen die alten. Gemessen am
 * 2. Januar 2027 mit der echten Mediathek: vier von 129 eigenen Titeln (darunter
 * Black Clover) und vier von 40 AniWorld-Titeln der Vorschlaege antworteten mit
 * 404. Die Adresse steht im Eintrag, aendert sich dort nie mehr - und die Karte
 * zeigte auf Dauer zwei Buchstaben.
 *
 * <p>Gesucht wird nichts Aehnliches: der Name des Titels steht in der alten
 * Adresse, und daraus ergibt sich seine eigene Seite. Von dort kommt genau das
 * Poster, das der Anbieter selbst zeigt. Gibt es die Seite nicht, bleibt der
 * Platzhalter - ein falsches Bild waere schlimmer als keins.
 *
 * <p>Ohne Zustand und ohne Android, wie {@link Trefferbild}.
 */
final class Bildersatz {
    private Bildersatz() {
    }

    /** {@code /public/img/cover/black-clover-stream-cover-WWoA…_220x330.jpg} */
    private static final Pattern ALTES_COVER =
        Pattern.compile("^/public/img/cover/([a-z0-9][a-z0-9-]*?)-stream-cover-[^/]+$");
    /** {@code /media/images/channel/desktop/lanterns-7Dz3W8WH} */
    private static final Pattern NEUES_BILD =
        Pattern.compile("^/media/images/(?:channel|backdrop)/[^/]+/([a-z][a-z0-9-]*)-[A-Za-z0-9]{8,10}$");
    /** Der Kasten mit dem eigenen Poster - nicht die Empfehlungen darunter. */
    private static final Pattern POSTERKASTEN = Pattern.compile(
        "class\\s*=\\s*\"[^\"]*(?:series-hero__poster|show-cover-mobile|seriesCoverBox)[^\"]*\"");
    private static final Pattern VORSCHAUBILD = Pattern.compile(
        "(?i)<meta[^>]*property\\s*=\\s*[\"']og:image[\"'][^>]*content\\s*=\\s*[\"']([^\"']+)[\"']");

    /** Der Name des Titels in der Adresse, oder leer. */
    static String name(String bildAdresse) {
        try {
            String pfad = new URI(bildAdresse).getPath();
            if (pfad == null) return "";
            for (Pattern muster : new Pattern[]{ALTES_COVER, NEUES_BILD}) {
                Matcher treffer = muster.matcher(pfad);
                if (treffer.find()) return treffer.group(1);
            }
        } catch (Exception ungueltig) {
            // Keine lesbare Adresse, also auch kein Name.
        }
        return "";
    }

    /**
     * Dasselbe Bild in einfacher Groesse. Manche Titel gibt es nur so: bei
     * "Lanterns" antwortete {@code /2x-desktop/} mit 404 und {@code /desktop/}
     * mit dem Bild.
     */
    static String einfacheGroesse(String bildAdresse) {
        return bildAdresse == null || !bildAdresse.contains("/media/images/") || !bildAdresse.contains("/2x-")
            ? "" : bildAdresse.replaceFirst("/2x-([a-z]+)/", "/$1/");
    }

    /** Die Seite des Titels, zu dem dieses Bild gehoerte - oder leer. */
    static String seiteZu(String bildAdresse) {
        String name = name(bildAdresse);
        if (name.isEmpty()) return "";
        try {
            URI adresse = new URI(bildAdresse);
            String wirt = adresse.getHost();
            if (wirt == null) return "";
            String weg = wirt.toLowerCase(java.util.Locale.ROOT).contains("aniworld") ? "/anime/" : "/serie/";
            return adresse.getScheme() + "://" + adresse.getRawAuthority() + weg + name;
        } catch (Exception ungueltig) {
            return "";
        }
    }

    /** Ob diese Antwort noch die Seite des Titels ist - und keine Umleitung woandershin. */
    static boolean gehoertZu(String gelandet, String bildAdresse) {
        String name = name(bildAdresse);
        if (name.isEmpty() || gelandet == null) return false;
        try {
            String pfad = new URI(gelandet).getPath();
            return pfad != null && pfad.replaceAll("/+$", "").endsWith("/" + name);
        } catch (Exception ungueltig) {
            return false;
        }
    }

    /**
     * Das Poster von der Seite des Titels: zuerst der Kasten, in dem es dort
     * steht, sonst das Bild, das die Seite zum Teilen angibt.
     */
    static String ausSeite(String html, String seite) {
        if (html == null || html.isEmpty()) return "";
        Matcher kasten = POSTERKASTEN.matcher(html);
        while (kasten.find()) {
            int ende = html.indexOf("</picture>", kasten.end());
            if (ende < 0 || ende - kasten.end() > 8000) continue;
            String bild = Trefferbild.ausMarkup(html.substring(kasten.end(), ende), seite);
            if (!bild.isEmpty()) return bild;
        }
        Matcher vorschau = VORSCHAUBILD.matcher(html);
        return vorschau.find() ? Trefferbild.absolut(seite, vorschau.group(1).replace("&amp;", "&")) : "";
    }
}
