package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/**
 * Der Puffer darf den Java-Speicher nicht fuellen (9.12.2026: Absturz am Fire TV
 * Stick mit OutOfMemoryError, als der 4K-Strom vom PC 60 + 30 Sekunden puffern
 * durfte - rund 170 MB bei 192 MB Grenze).
 */
public class DirektSpielerPufferTest {
    private static final long MB = 1024L * 1024;

    @Test public void fireTvStickBekommtGutEinDrittel() {
        int bytes = DirektSpieler.pufferBytes(192 * MB);
        assertEquals((int) (192 * MB * 0.35), bytes);
        // 15 MBit/s vom PC: so passen noch rund 35 Sekunden hinein - genug im Heimnetz.
        assertTrue(bytes / (15e6 / 8) > 30);
    }

    @Test public void grosseGeraeteHoechstens160Mb() {
        assertEquals((int) (160 * MB), DirektSpieler.pufferBytes(1024 * MB));
    }

    @Test public void winzigerSpeicherBehaeltEinenSinnvollenRest() {
        assertTrue(DirektSpieler.pufferBytes(32 * MB) >= 16 * MB);
    }

    @Test public void gewoehnlicheQuelleBleibtBeiDerZeitgrenze() {
        // 4 MBit/s, 90 Sekunden (60 voraus, 30 zurueck): 45 MB - darunter.
        assertTrue(4e6 / 8 * 90 < DirektSpieler.pufferBytes(192 * MB));
    }
}
