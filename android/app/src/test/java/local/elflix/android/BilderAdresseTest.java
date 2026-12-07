package local.elflix.android;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/**
 * Bildadressen, die der Fire TV (Android 9) lesen kann.
 *
 * <p>Gemessen am 6.12.2026 an aniworld.to: ohne Formatangabe und mit
 * {@code format=avif} kommt AVIF (BitmapFactory liest es erst ab Android 12),
 * mit {@code format=jpg} dasselbe Bild als JPEG; {@code /orig/} aus
 * {@code og:image} liefert 404, {@code /desktop/} das Bild.
 */
public class BilderAdresseTest {

    private static final String BASIS = "https://aniworld.to/media/images/";

    @Test
    public void ohneFormatWirdJpeg() {
        assertEquals(BASIS + "channel/desktop/bleach-krv5yy9n?format=jpg",
            Bilder.lesbareAdresse(BASIS + "channel/desktop/bleach-krv5yy9n"));
    }

    @Test
    public void avifUndWebpWerdenJpeg() {
        assertEquals(BASIS + "channel/2x-desktop/bleach-krv5yy9n?format=jpg",
            Bilder.lesbareAdresse(BASIS + "channel/2x-desktop/bleach-krv5yy9n?format=avif"));
        assertEquals(BASIS + "channel/desktop/bleach-krv5yy9n?format=jpg",
            Bilder.lesbareAdresse(BASIS + "channel/desktop/bleach-krv5yy9n?format=webp"));
    }

    @Test
    public void jpegBleibtWieEsIst() {
        String jpg = "http://186.2.175.5/media/images/channel/2x-desktop/silo-fy5Ed8iy?format=jpg";
        assertEquals(jpg, Bilder.lesbareAdresse(jpg));
    }

    @Test
    public void origWirdDesktop() {
        assertEquals(BASIS + "backdrop/desktop/bleach-gpth6ika?format=jpg",
            Bilder.lesbareAdresse(BASIS + "backdrop/orig/bleach-gpth6ika"));
    }

    @Test
    public void fremdeBilderBleibenUnberuehrt() {
        String film = "https://filmo.to/img/backdrop/hero-sx1080/dBlyDLDz7IIUp2zdit897UTV";
        String youtube = "https://i.ytimg.com/vi/abc/hqdefault.jpg";
        assertEquals(film, Bilder.lesbareAdresse(film));
        assertEquals(youtube, Bilder.lesbareAdresse(youtube));
        assertEquals(null, Bilder.lesbareAdresse(null));
    }
}
