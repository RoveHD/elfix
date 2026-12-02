package local.elflix.android;

import java.net.URI;
import java.util.HashMap;
import java.util.Map;

/**
 * Ob sich eine Schnellsuche (AniWorld /ajax/search) noch lohnt - dieselbe
 * Regel wie src/schnellsuche.js am Rechner.
 *
 * AniWorld ist im November 2026 auf die Plattform des neuen S.to umgezogen;
 * die alte Ajax-Suche antwortet seither mit 404. Jede Suche, jede Variante und
 * jede Kernwortsuche fragte sie trotzdem zuerst. Antwortet die Adresse mit 404,
 * 405 oder 410, bleibt sie fuer RUHE_MS still; eine brauchbare Antwort hebt das
 * sofort auf. Netzfehler, 5xx und 429 zaehlen nicht.
 */
final class Schnellsuche {
    static final long RUHE_MS = 6L * 60L * 60L * 1000L;

    interface Uhr { long jetzt(); }

    private static final Schnellsuche STANDARD = new Schnellsuche(System::currentTimeMillis, RUHE_MS);

    static Schnellsuche standard() { return STANDARD; }

    private final Uhr uhr;
    private final long ruheMs;
    private final Map<String, Long> stillBis = new HashMap<>();

    Schnellsuche(Uhr uhr, long ruheMs) {
        this.uhr = uhr;
        this.ruheMs = ruheMs > 0 ? ruheMs : RUHE_MS;
    }

    private static String schluessel(String adresse) {
        try {
            URI uri = new URI(adresse == null ? "" : adresse);
            if (uri.getScheme() != null && uri.getHost() != null) {
                String port = uri.getPort() >= 0 ? ":" + uri.getPort() : "";
                return uri.getScheme().toLowerCase() + "://" + uri.getHost().toLowerCase() + port;
            }
        } catch (Exception ignored) {
            // Unlesbare Adresse: dann eben als Ganzes merken.
        }
        return adresse == null ? "" : adresse;
    }

    /** Lohnt sich die Frage an diese Adresse gerade? */
    synchronized boolean fragen(String adresse) {
        String ziel = schluessel(adresse);
        Long bis = stillBis.get(ziel);
        if (bis == null) return true;
        if (uhr.jetzt() >= bis) {
            stillBis.remove(ziel);
            return true;
        }
        return false;
    }

    /** Was die Adresse geantwortet hat; {@code status} 0 heisst: gar keine Antwort. */
    synchronized void antwort(String adresse, int status, boolean brauchbar) {
        String ziel = schluessel(adresse);
        if (brauchbar) stillBis.remove(ziel);
        else if (status == 404 || status == 405 || status == 410) stillBis.put(ziel, uhr.jetzt() + ruheMs);
    }
}
