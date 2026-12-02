package local.elflix.android;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Die eine Adressregel, die Java selbst braucht: die neue Adresse eines Films
 * in alter Form.
 *
 * <p>Alles andere ueber s.to- und AniWorld-Adressen steht in
 * {@code shared/folgenadresse.js} und laeuft im Kern. Diese Umschreibung
 * braucht aber {@link MainActivity#openProvider} synchron, bevor eine Seite
 * geladen wird: /filme/film-N endet seit dem Plattformumzug im 404, derselbe
 * Film steht unter staffel-0/episode-N. Dass beide Seiten dasselbe sagen,
 * pruefen FolgenadresseTest und tests/folgenadressetest.js an derselben
 * Probendatei (tests/folgenadresse-proben.json).
 */
final class Folgenadresse {
    private Folgenadresse() {}

    private static final Pattern FILM = Pattern.compile(
        "^(https?://)([^/?#]+)/(serie|anime)/(?:stream/)?([^/?#]+)/filme?/film-(\\d+)/?([?#].*)?$",
        Pattern.CASE_INSENSITIVE);

    private static final String[] STO_WIRTE = {"s.to", "serienstream.to", "serienstream.cx"};
    private static final String STO_IP = "186.2.175.5";
    private static final Pattern ANIWORLD = Pattern.compile("(?:^|\\.)aniworld\\.[a-z]+$");

    private static String wirt(String autoritaet) {
        String wirt = autoritaet.toLowerCase(Locale.ROOT);
        int at = wirt.lastIndexOf('@');
        if (at >= 0) wirt = wirt.substring(at + 1);
        int doppelpunkt = wirt.indexOf(':');
        if (doppelpunkt >= 0) wirt = wirt.substring(0, doppelpunkt);
        return wirt.startsWith("www.") ? wirt.substring(4) : wirt;
    }

    static boolean istStoWirt(String hostname) {
        String wirt = wirt(hostname == null ? "" : hostname);
        if (STO_IP.equals(wirt)) return true;
        for (String alias : STO_WIRTE) {
            if (wirt.equals(alias) || wirt.endsWith("." + alias)) return true;
        }
        return false;
    }

    static boolean istAniworldWirt(String hostname) {
        return ANIWORLD.matcher(wirt(hostname == null ? "" : hostname)).find();
    }

    /** Die neue Adresse eines Films in alter Form (/filme/film-N), sonst "". */
    static String filmUmzug(String adresse) {
        if (adresse == null) return "";
        Matcher treffer = FILM.matcher(adresse);
        if (!treffer.matches()) return "";
        String autoritaet = treffer.group(2).toLowerCase(Locale.ROOT);
        String art = treffer.group(3).toLowerCase(Locale.ROOT);
        if ("serie".equals(art) && !istStoWirt(autoritaet)) return "";
        if ("anime".equals(art) && !istAniworldWirt(autoritaet)) return "";
        long nummer;
        try {
            nummer = Long.parseLong(treffer.group(5));
        } catch (NumberFormatException zuGross) {
            return "";
        }
        if (nummer <= 0) return "";
        String rest = treffer.group(6) == null ? "" : treffer.group(6);
        return treffer.group(1).toLowerCase(Locale.ROOT) + autoritaet + "/" + art + "/"
            + treffer.group(4).toLowerCase(Locale.ROOT) + "/staffel-0/episode-" + nummer + rest;
    }
}
