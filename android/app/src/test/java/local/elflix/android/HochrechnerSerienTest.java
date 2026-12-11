package local.elflix.android;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** PC-Hochrechner nur fuer unterstuetzte Episodenquellen anfragen. */
public class HochrechnerSerienTest {
    @Test
    public void erkenntS_toUndAniworldFolgenAberKeineFilmeOderFremdhoster() {
        assertTrue(DirektWiedergabe.istPcSerienfolge(
            "https://s.to/serie/stream/dark/staffel-2/episode-3"));
        assertTrue(DirektWiedergabe.istPcSerienfolge(
            "https://serienstream.cx/serie/stream/dark/staffel-2/episode-3"));
        assertTrue(DirektWiedergabe.istPcSerienfolge(
            "https://aniworld.to/anime/stream/bleach/staffel-2/episode-3"));
        assertFalse(DirektWiedergabe.istPcSerienfolge(
            "https://s.to/film/stream/dark"));
        assertFalse(DirektWiedergabe.istPcSerienfolge(
            "https://filmo.example/serie/stream/dark/staffel-2/episode-3"));
    }
}
