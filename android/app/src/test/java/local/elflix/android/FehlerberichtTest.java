package local.elflix.android;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/**
 * Dieselben Faelle wie tests/protokolltest.js am Rechner: ein Fehlerbericht
 * darf auf keinem Geraet Schluessel tragen, und beide schwaerzen gleich.
 */
public class FehlerberichtTest {
    @Test
    public void dasTokenEinerHosterkachelWirdGekuerzt() {
        assertEquals("https://aniworld.to/r?t=<gekürzt>",
            Fehlerbericht.schwaerzen("https://aniworld.to/r?t=eyJpdiI6InM5OUlmRmptemJL"));
    }

    @Test
    public void signaturenEinerStreamAdresseWerdenGekuerztDerRestBleibt() {
        assertEquals("https://cdn.example/master.m3u8?t=<gekürzt>&s=<gekürzt>&e=<gekürzt>&f=59053578&q=h",
            Fehlerbericht.schwaerzen("https://cdn.example/master.m3u8?t=abc&s=123&e=999&f=59053578&q=h"));
    }

    @Test
    public void geheimnisUndNachweiseInJsonWerdenGekuerzt() {
        assertEquals("{\"deviceSecret\":\"<gekürzt>\",\"deviceProof\":\"<gekürzt>\",\"name\":\"Elias\"}",
            Fehlerbericht.schwaerzen("{\"deviceSecret\":\"2C2EMZ7bdj\",\"deviceProof\":\"abc\",\"name\":\"Elias\"}"));
    }

    @Test
    public void zuweisungenUndBearerWerdenGekuerzt() {
        assertEquals("TMDB_API_TOKEN=<gekürzt> Authorization: Bearer <gekürzt>",
            Fehlerbericht.schwaerzen("TMDB_API_TOKEN=geheim Authorization: Bearer abc.def"));
    }

    @Test
    public void langeSchluesselImPfadWerdenGekuerzt() {
        assertEquals("https://voe.example/e/<gekürzt>/x",
            Fehlerbericht.schwaerzen("https://voe.example/e/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdef/x"));
    }

    @Test
    public void titelUndFolgenadressenBleibenLesbar() {
        String zeile = "Folge geoeffnet: https://aniworld.to/anime/naruto/staffel-1/episode-3 (Naruto)";
        assertEquals(zeile, Fehlerbericht.schwaerzen(zeile));
    }
}
