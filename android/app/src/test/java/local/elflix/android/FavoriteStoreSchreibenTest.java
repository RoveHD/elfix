package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.Test;

/** Das Schreiben selbst: daneben, sync, umbenennen - und nichts bleibt liegen. */
public class FavoriteStoreSchreibenTest {
    @Test
    public void ersetztDieDateiUndLaesstKeineZwischendatei() throws Exception {
        File ordner = Files.createTempDirectory("elfix-bestand").toFile();
        FavoriteStore.schreiben(ordner, "[{\"id\":\"a\"}]".getBytes(StandardCharsets.UTF_8));
        FavoriteStore.schreiben(ordner, "[{\"id\":\"b\"}]".getBytes(StandardCharsets.UTF_8));
        File ziel = new File(ordner, "favorites.json");
        assertEquals("[{\"id\":\"b\"}]", new String(Files.readAllBytes(ziel.toPath()), StandardCharsets.UTF_8));
        assertFalse(new File(ordner, "favorites.json.neu").exists());
    }
}
