package local.elflix.android;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/**
 * Die Suche nach dem Hochrechner im Heimnetz.
 *
 * <p>Der Beweis unten stammt aus src/hochrechner.js (suchAntwort) - Java und
 * Node muessen fuer denselben Ausweis und dieselbe Zufallszahl dasselbe HMAC
 * rechnen, sonst findet der Fernseher den Rechner nie.
 */
public class HochrechnerTest {

    private static final String ZUGANG = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    private static final String NONCE = "0123456789abcdef0123456789abcdef";
    private static final String ANTWORT_VOM_RECHNER = "{\"elfix\":\"hochrechner\",\"port\":47820,"
        + "\"beweis\":\"8688af2285bd776cd5d8aed2ea181346bcb2e68c64909d3a9d621286e5dfe574\"}";

    @Test
    public void echterRechnerWirdErkannt() {
        assertEquals("http://192.168.1.210:47820",
            Hochrechner.antwortPruefen(ANTWORT_VOM_RECHNER, NONCE, ZUGANG, "192.168.1.210"));
    }

    @Test
    public void falscherAusweisOderAndereZufallszahlWirdAbgelehnt() {
        assertEquals("", Hochrechner.antwortPruefen(ANTWORT_VOM_RECHNER, NONCE,
            ZUGANG.replace('a', 'b'), "192.168.1.210"));
        assertEquals("", Hochrechner.antwortPruefen(ANTWORT_VOM_RECHNER,
            "fedcba9876543210fedcba9876543210", ZUGANG, "192.168.1.210"));
    }

    @Test
    public void kaputteAntwortenWerdenAbgelehnt() {
        assertEquals("", Hochrechner.antwortPruefen("kein json", NONCE, ZUGANG, "192.168.1.210"));
        assertEquals("", Hochrechner.antwortPruefen(
            ANTWORT_VOM_RECHNER.replace("47820", "0"), NONCE, ZUGANG, "192.168.1.210"));
        assertEquals("", Hochrechner.antwortPruefen(
            ANTWORT_VOM_RECHNER.replace("hochrechner\",", "anderes\","), NONCE, ZUGANG, "192.168.1.210"));
    }
}
