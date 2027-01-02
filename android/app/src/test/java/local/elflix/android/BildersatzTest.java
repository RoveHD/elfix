package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/**
 * Aus einer toten Bildadresse zum heutigen Poster.
 *
 * <p>Die Adressen sind echte: sie antworteten am 2. Januar 2027 mit 404.
 */
public class BildersatzTest {
    private static final String COVER = "https://aniworld.to/public/img/cover/"
        + "cyberpunk-edgerunners-2-stream-cover-EIxSJkgRSN69tSNya9wa61aEheUFNN5l_220x330.png";
    private static final String LANTERNS =
        "http://186.2.175.5/media/images/channel/2x-desktop/lanterns-7Dz3W8WH?format=jpg";

    @Test
    public void dieSeiteStecktImNamenDesBildes() {
        assertEquals("https://aniworld.to/anime/cyberpunk-edgerunners-2", Bildersatz.seiteZu(COVER));
        assertEquals("http://186.2.175.5/serie/lanterns", Bildersatz.seiteZu(LANTERNS));
    }

    @Test
    public void ohneNamenWirdNichtGeraten() {
        assertEquals("", Bildersatz.seiteZu("https://aniworld.to/media/images/channel/desktop/640x905-1796190397?format=jpg"));
        assertEquals("", Bildersatz.seiteZu("https://i.ytimg.com/vi/abc/hqdefault.jpg"));
        assertEquals("", Bildersatz.seiteZu("https://filmo.to/img/backdrop/hero-sx1080/dBlyDLDz7IIUp2zdit897UTV"));
        assertEquals("", Bildersatz.seiteZu(""));
    }

    @Test
    public void zuerstDieEinfacheGroesse() {
        assertEquals("http://186.2.175.5/media/images/channel/desktop/lanterns-7Dz3W8WH?format=jpg",
            Bildersatz.einfacheGroesse(LANTERNS));
        assertEquals("", Bildersatz.einfacheGroesse(COVER));
    }

    @Test
    public void nurDieSeiteDesTitelsZaehlt() {
        assertTrue(Bildersatz.gehoertZu("https://aniworld.to/anime/cyberpunk-edgerunners-2/", COVER));
        assertFalse(Bildersatz.gehoertZu("https://aniworld.to/", COVER));
        assertFalse(Bildersatz.gehoertZu("https://aniworld.to/anime/cyberpunk-edgerunners", COVER));
    }

    @Test
    public void dasEigenePosterUndNichtDasDerEmpfehlung() {
        String html = "<meta property=\"og:image\" content=\"https://aniworld.to/media/images/backdrop/orig/rail-wars-03izwpad\">"
            + "<img data-src=\"/media/images/backdrop/desktop/rail-wars-03izwpad?format=jpg\">"
            + "<div class=\"series-hero__poster\"><picture><source data-srcset=\"/media/images/channel/desktop/rail-wars-y1whbknk?format=avif 1024w\">"
            + "<img data-src=\"/media/images/channel/desktop/rail-wars-y1whbknk?format=jpg\"></picture></div>"
            + "<picture><img data-src=\"/media/images/channel/desktop/samurai-girls-2tz5y1bt?format=jpg\"></picture>";
        assertEquals("https://aniworld.to/media/images/channel/desktop/rail-wars-y1whbknk?format=jpg",
            Bildersatz.ausSeite(html, "https://aniworld.to/anime/rail-wars"));
    }

    @Test
    public void ohnePosterkastenDasBildZumTeilen() {
        assertEquals("https://aniworld.to/media/images/backdrop/orig/rail-wars-03izwpad",
            Bildersatz.ausSeite("<meta property=\"og:image\" content=\"https://aniworld.to/media/images/backdrop/orig/rail-wars-03izwpad\">",
                "https://aniworld.to/anime/rail-wars"));
        assertEquals("", Bildersatz.ausSeite("<html></html>", "https://aniworld.to/anime/rail-wars"));
    }
}
