package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.Collections;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/**
 * Das Archiv fuer alte Sitzungen (9.12.2026). Am Rechner gemessen: 1477 Saetze
 * in vier Monaten, 1 MB; davon 195 mit null Sekunden. Auf dem Fernseher lag
 * das alles dauernd im Speicher.
 */
public class SitzungenArchivTest {
    private static final long TAG = 24L * 60 * 60 * 1000;
    private static final long JETZT = java.time.Instant.parse("2026-12-09T12:00:00Z").toEpochMilli();

    private static JSONObject sitzung(String id, String beginn, double sekunden) throws Exception {
        return new JSONObject()
            .put("id", id).put("favoriteId", "f-1").put("url", "https://aniworld.to/anime/x/staffel-1/episode-1")
            .put("titel", "Sentenced to Be a Hero · Staffel 1 · Episode 1").put("providerId", "aniworld")
            .put("anbieter", "Aniworld").put("gattung", "anime").put("season", 1).put("episode", 1)
            .put("begonnenAm", beginn).put("beendetAm", beginn).put("sekunden", sekunden)
            .put("startPosition", 321).put("endPosition", 358.567).put("laufzeit", 3480.172)
            .put("abgeschlossen", false).put("wiederholung", false).put("qualitaet", "gemessen");
    }

    @Test public void altIstAelterAlsSechzigTage() throws Exception {
        assertTrue(Sitzungen.alt(sitzung("a", "2026-09-01T10:00:00.000Z", 60), JETZT, Sitzungen.AKTUELL_MS));
        assertFalse(Sitzungen.alt(sitzung("b", "2026-12-01T10:00:00.000Z", 60), JETZT, Sitzungen.AKTUELL_MS));
        // Ohne lesbares Datum bleibt ein Satz im Speicher statt verloren zu gehen.
        assertFalse(Sitzungen.alt(sitzung("c", "kaputt", 60), JETZT, Sitzungen.AKTUELL_MS));
    }

    @Test public void schlankBehaeltWasDieStatistikLiest() throws Exception {
        JSONObject schlank = Sitzungen.schlank(sitzung("a", "2026-09-01T10:00:00.000Z", 37));
        for (String feld : new String[] { "id", "titel", "anbieter", "gattung", "season", "episode",
            "begonnenAm", "beendetAm", "sekunden", "laufzeit" }) {
            assertTrue("fehlt: " + feld, schlank.has(feld));
        }
        for (String feld : new String[] { "url", "favoriteId", "providerId", "startPosition", "endPosition",
            "qualitaet", "abgeschlossen", "wiederholung" }) {
            assertFalse("noch da: " + feld, schlank.has(feld));
        }
        assertEquals(3480, schlank.getLong("laufzeit"));
        assertTrue(schlank.toString().length() < sitzung("a", "2026-09-01T10:00:00.000Z", 37).toString().length() * 0.75);
    }

    @Test public void ohneTitelBleibenAdresseUndFavorit() throws Exception {
        JSONObject ohne = sitzung("a", "2026-09-01T10:00:00.000Z", 37);
        ohne.remove("titel");
        JSONObject schlank = Sitzungen.schlank(ohne);
        assertTrue(schlank.has("url"));
        assertTrue(schlank.has("favoriteId"));
    }

    @Test public void rekonstruiertUndAbgeschlossenBleibenErhalten() throws Exception {
        JSONObject satz = sitzung("a", "2026-09-01T10:00:00.000Z", 0)
            .put("qualitaet", "rekonstruiert").put("abgeschlossen", true);
        JSONObject schlank = Sitzungen.schlank(satz);
        assertEquals("rekonstruiert", schlank.getString("qualitaet"));
        assertTrue(schlank.getBoolean("abgeschlossen"));
    }

    @Test public void nullSekundenOhneAbschlussFallenWeg() throws Exception {
        assertNull(Sitzungen.schlank(sitzung("a", "2026-09-01T10:00:00.000Z", 0)));
    }

    @Test public void teilenLaesstLaufendeImmerImSpeicher() throws Exception {
        JSONArray liste = new JSONArray()
            .put(sitzung("alt", "2026-08-01T10:00:00.000Z", 100))
            .put(sitzung("offen-alt", "2026-08-02T10:00:00.000Z", 100))
            .put(sitzung("neu", "2026-12-08T10:00:00.000Z", 100));
        JSONArray[] teile = Sitzungen.teilen(liste, JETZT, Sitzungen.AKTUELL_MS, Collections.singleton("offen-alt"));
        assertEquals(2, teile[0].length());
        assertEquals(1, teile[1].length());
        assertEquals("alt", teile[1].getJSONObject(0).getString("id"));
    }

    @Test public void archivUndAktuelleErgebenJedeKennungEinmal() throws Exception {
        JSONArray archiv = Sitzungen.schlankeListe(new JSONArray()
            .put(sitzung("a", "2026-08-01T10:00:00.000Z", 100))
            .put(sitzung("b", "2026-08-02T10:00:00.000Z", 0)));
        JSONArray aktuell = new JSONArray()
            .put(sitzung("a", "2026-08-01T10:00:00.000Z", 100))
            .put(sitzung("c", "2026-12-08T10:00:00.000Z", 50));
        JSONArray alle = Sitzungen.vereinen(archiv, aktuell).sitzungen;
        assertEquals(2, alle.length());
        assertEquals(150.0, Sitzungen.sekunden(alle), 0.001);
    }
}
