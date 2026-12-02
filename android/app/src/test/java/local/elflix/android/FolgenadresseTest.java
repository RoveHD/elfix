package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/**
 * Dieselbe Probendatei wie tests/folgenadressetest.js am Rechner: Java und
 * shared/folgenadresse.js stellen alte Filmadressen gleich um.
 */
public class FolgenadresseTest {
    private static JSONArray probenLesen() throws Exception {
        String[] wege = {
            "../../StreamingBrowserElectron/tests/folgenadresse-proben.json",
            "../StreamingBrowserElectron/tests/folgenadresse-proben.json",
            "StreamingBrowserElectron/tests/folgenadresse-proben.json",
            "../../../StreamingBrowserElectron/tests/folgenadresse-proben.json",
        };
        for (String weg : wege) {
            File datei = new File(weg);
            if (datei.isFile()) {
                return new JSONObject(new String(Files.readAllBytes(datei.toPath()), StandardCharsets.UTF_8))
                    .getJSONArray("proben");
            }
        }
        throw new AssertionError("folgenadresse-proben.json nicht gefunden, gesucht ab "
            + new File(".").getAbsolutePath());
    }

    @Test
    public void alleProbenStellenGleichUmWieAmRechner() throws Exception {
        JSONArray proben = probenLesen();
        assertTrue(proben.length() >= 20);
        for (int i = 0; i < proben.length(); i += 1) {
            JSONObject probe = proben.getJSONObject(i);
            assertEquals(probe.getString("adresse"), probe.getString("filmUmzug"),
                Folgenadresse.filmUmzug(probe.getString("adresse")));
        }
    }

    @Test
    public void nichtsIstKeineAdresse() {
        assertEquals("", Folgenadresse.filmUmzug(null));
        assertEquals("", Folgenadresse.filmUmzug(""));
    }

    @Test
    public void wirteWieImModul() {
        assertTrue(Folgenadresse.istStoWirt("www.serienstream.to"));
        assertTrue(Folgenadresse.istStoWirt("186.2.175.5"));
        assertFalse(Folgenadresse.istStoWirt("serienstream.to.example"));
        assertTrue(Folgenadresse.istAniworldWirt("aniworld.to"));
        assertFalse(Folgenadresse.istAniworldWirt("aniworld.to.example"));
    }
}
