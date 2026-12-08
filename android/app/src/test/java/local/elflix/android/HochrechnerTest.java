package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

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

    /** PC aus: der Fernseher wechselt auf die eigene Quelle. */
    @Test
    public void ausgeschalteterPcGiltAlsWeg() {
        assertTrue(Hochrechner.pcUnerreichbar(new java.io.IOException(new java.net.ConnectException("Failed to connect"))));
        assertTrue(Hochrechner.pcUnerreichbar(new java.net.NoRouteToHostException("No route to host")));
        assertTrue(Hochrechner.pcUnerreichbar(new java.io.IOException(new java.net.SocketTimeoutException("failed to connect to /192.168.1.210 after 12000ms"))));
        assertTrue(Hochrechner.pcUnerreichbar(new java.net.SocketException("Connection reset")));
        assertTrue(Hochrechner.pcUnerreichbar(new java.io.IOException("unexpected end of stream on http://192.168.1.210:47820/...")));
    }

    /** Ein PC, der nach einem Sprung nur langsam rechnet, ist nicht weg. */
    @Test
    public void langsamerPcGiltNichtAlsWeg() {
        assertFalse(Hochrechner.pcUnerreichbar(new java.net.SocketTimeoutException("timeout")));
        assertFalse(Hochrechner.pcUnerreichbar(new java.net.SocketTimeoutException("Read timed out")));
        assertFalse(Hochrechner.pcUnerreichbar(new java.io.IOException("Response code: 503")));
        assertFalse(Hochrechner.pcUnerreichbar(null));
    }
}
