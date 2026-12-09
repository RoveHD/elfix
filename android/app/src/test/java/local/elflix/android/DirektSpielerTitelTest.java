package local.elflix.android;

import static org.junit.Assert.assertArrayEquals;

import org.junit.Test;

/**
 * Titel in zwei Zeilen (9.12.2026): "Sentenced to Be a Hero · Staffel 1 · Epi…"
 * stand in einer Zeile, mit breiten Luecken und abgeschnittener Folge.
 */
public class DirektSpielerTitelTest {
    @Test public void serieObenFolgeDarunter() {
        assertArrayEquals(new String[] { "Sentenced to Be a Hero", "Staffel 1 Folge 3" },
            DirektSpieler.titelTeilen("Sentenced to Be a Hero · Staffel 1 Folge 3"));
    }

    @Test public void weitereTeileBleibenInDerZweitenZeile() {
        assertArrayEquals(new String[] { "Bleach", "Staffel 8 · Episode 6" },
            DirektSpieler.titelTeilen("Bleach · Staffel 8 · Episode 6"));
    }

    @Test public void tabulatorenUndUmbruecheWerdenEinLeerzeichen() {
        assertArrayEquals(new String[] { "Sentenced to Be a Hero", "Staffel 1 · Episode 3" },
            DirektSpieler.titelTeilen("Sentenced to Be a Hero\t\t ·  Staffel 1\n\t · Episode 3 "));
    }

    @Test public void ohneFolgeNurDerTitel() {
        assertArrayEquals(new String[] { "Wiedergabe", "" }, DirektSpieler.titelTeilen("Wiedergabe"));
        assertArrayEquals(new String[] { "", "" }, DirektSpieler.titelTeilen(null));
    }
}
