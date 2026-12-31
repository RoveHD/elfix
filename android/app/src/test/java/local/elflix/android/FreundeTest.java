package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

/** Was Java fuer die Freunde selbst rechnet und schreibt. */
public class FreundeTest {
    private final Krypto krypto = new Krypto();

    /** Der erste Vektor steht in RFC 7748 (5.2), die anderen kommen aus Node. */
    @Test
    public void x25519RechnetWieStandardUndNode() {
        assertEquals("c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552", krypto.x25519(
            "a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4", "e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c"));
        String eins = "77076d0a7318a57d3c16c17251b26645df4c2f92ebc0992ac177fba51db92c2a";
        String zwei = "5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb";
        assertEquals("f8a9535a2d2ff605e8e144d54f4ef5c62313a2055dbb21fddd3fd9c299eb015d", krypto.x25519(eins, ""));
        assertEquals("de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f", krypto.x25519(zwei, ""));
        assertEquals("ec555394277877e3ef665c2af39d396d8572f112cc8ce2af0972cb6a3989406d", krypto.x25519(eins, krypto.x25519(zwei, "")));
        assertEquals("", krypto.x25519("abcd", ""));
    }

    /** Der Geheimtext stammt aus Node ({@code setAAD}). */
    @Test
    public void dieBeigabeBindetDenAbsender() {
        String schluessel = "0707070707070707070707070707070707070707070707070707070707070707";
        String iv = "090909090909090909090909";
        String zu = krypto.gcmZuMit(schluessel, iv, "Hallo J\u00f6rg \ud83c\udfac", "616273656e646572");
        assertEquals("6fe4e8f8d1d08ba21610ac1816752d73:efaecf1b1d4cccad93b445ed8bc102ea", zu);
        String[] teile = zu.split(":");
        assertEquals("Hallo J\u00f6rg \ud83c\udfac", krypto.gcmAufMit(schluessel, iv, teile[0], teile[1], "616273656e646572"));
        assertEquals("", krypto.gcmAufMit(schluessel, iv, teile[0], teile[1], "616273656e646573"));
        assertEquals("", krypto.gcmAuf(schluessel, iv, teile[0], teile[1]));
    }

    @Test
    public void raeumeMitFreundenHeissenNachDenLeuten() {
        assertEquals("Elias & David", Watchparty.raumTitel("Elias-David-0720cd43f6e3"));
        assertEquals("J\u00f6rg", Watchparty.raumName("J\u00f6rg-0720cd43f6e3"));
        assertEquals("Raum Wohnzimmer", Watchparty.raumTitel("Wohnzimmer"));
        assertFalse(Watchparty.istFreundeRaum("Elias-David"));
        assertFalse(Watchparty.istFreundeRaum(null));
        assertTrue(Watchparty.istFreundeRaum("Elias-0720cd43f6e3"));
    }

    @Test
    public void staendeSindKurzUndLesbar() throws Exception {
        assertEquals("S2 F5", FreundeAnsicht.weit(new JSONObject("{\"staffel\":2,\"folge\":5}")));
        assertEquals("fertig", FreundeAnsicht.weit(new JSONObject("{\"staffel\":2,\"folge\":5,\"fertig\":true}")));
        assertEquals("angefangen", FreundeAnsicht.weit(new JSONObject("{}")));
        assertEquals("59 Min.", FreundeAnsicht.stunden(3599));
        assertEquals("2 Std.", FreundeAnsicht.stunden(7300));
        assertEquals("Heute", FreundeAnsicht.tag(System.currentTimeMillis()));
    }
}
