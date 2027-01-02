package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

import java.util.Calendar;

/** Was die Benachrichtigung ohne den Kern selbst kann. Der Umschlag stammt aus freunde-post.js. */
public class FreundeWacheTest {
    private static final String SCHLUESSEL = "kJAv0bGP5nsUiqw4FpZoNA7nQ80uLM+3B6ZVTSodN1U=";
    private static final String ABSENDER = "nZLJJLi4Vzh9KV5pgMtp0lAZirZfZSVyeCfltvfFlzI";
    private static final String UMSCHLAG = "Xr6oNXF8H8M29Foh9yymTbWHFLefIHkht0ybeLkg-Xh3lsmgVuHLcBMNWUdnXAhscZOeDc2Ms-0A4ROo4c81Q5I77UlJcKYk7eATJrws1zW2PMg-sZ_jLQ";

    @Test
    public void liestWasDerRechnerVerschliesst() {
        JSONObject n = FreundeWache.oeffnen(SCHLUESSEL, ABSENDER, UMSCHLAG);
        assertNotNull(n);
        assertEquals("Gr\u00fc\u00dfe \ud83d\udc4b", n.optString("text"));
    }

    @Test
    public void fremderAbsenderUndKaputtesBleibenZu() {
        assertNull(FreundeWache.oeffnen(SCHLUESSEL, "jemand-anderes", UMSCHLAG));
        assertNull(FreundeWache.oeffnen(SCHLUESSEL, ABSENDER, UMSCHLAG.substring(4)));
        for (String unsinn : new String[]{"", "x", "AAAA", "###"}) assertNull(FreundeWache.oeffnen(SCHLUESSEL, ABSENDER, unsinn));
    }

    @Test
    public void verschlossenesGehtWiederAuf() throws Exception {
        String blob = FreundeWache.verschliessen(SCHLUESSEL, ABSENDER, new JSONObject().put("art", "terminantwort").put("ja", true));
        assertTrue(FreundeWache.oeffnen(SCHLUESSEL, ABSENDER, blob).optBoolean("ja"));
    }

    @Test
    public void nenntTagUndUhrzeit() {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DATE, 1);
        c.set(Calendar.HOUR_OF_DAY, 20);
        c.set(Calendar.MINUTE, 0);
        assertEquals("morgen um 20:00", FreundeWache.wannText(c.getTimeInMillis()));
    }

    @Test
    public void fremderTextBleibtKurzUndSauber() {
        assertEquals("a b", FreundeWache.sauber("a\u202eb", 10));
        assertEquals("abc\u2026", FreundeWache.sauber("abcdef", 3));
    }
}
