package local.elflix.android;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Dieselben Faelle wie tests/schnellsuchetest.js am Rechner. */
public class SchnellsucheTest {
    private long uhr = 1_000_000L;
    private final Schnellsuche stand = new Schnellsuche(() -> uhr, 60_000L);
    private static final String ANI = "https://aniworld.to/ajax/search";

    @Test
    public void ohneVorgeschichteWirdGefragt() {
        assertTrue(stand.fragen(ANI));
    }

    @Test
    public void nach404SchweigtDieAdresseBisZumEndeDerRuhe() {
        stand.antwort(ANI, 404, false);
        assertFalse(stand.fragen(ANI));
        assertFalse(stand.fragen("https://ANIWORLD.to/ajax/search"));
        uhr += 59_999L;
        assertFalse(stand.fragen(ANI));
        uhr += 1L;
        assertTrue(stand.fragen(ANI));
    }

    @Test
    public void auch405Und410ZaehlenAlsWeg() {
        stand.antwort("https://a.example/ajax/search", 405, false);
        stand.antwort("https://b.example/ajax/search", 410, false);
        assertFalse(stand.fragen("https://a.example/ajax/search"));
        assertFalse(stand.fragen("https://b.example/ajax/search"));
    }

    @Test
    public void stoerungenUndNetzfehlerSagenNichtsUeberDieAdresse() {
        for (int status : new int[] {0, 429, 500, 502, 503, 403}) stand.antwort(ANI, status, false);
        assertTrue(stand.fragen(ANI));
    }

    @Test
    public void eineBrauchbareAntwortHebtDieRuheAuf() {
        stand.antwort(ANI, 404, false);
        stand.antwort(ANI, 200, true);
        assertTrue(stand.fragen(ANI));
    }

    @Test
    public void andereAnbieterBleibenUnberuehrt() {
        stand.antwort(ANI, 404, false);
        assertTrue(stand.fragen("https://aniworld.cx/ajax/search"));
    }
}
