package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/**
 * Bestand.aenderungAnwenden rechnet wie bestand-bruecke.anwenden im Kern.
 *
 * <p>Die Proben erzeugt der Pruefstand am Rechner (tests/bestanddeltatest.js)
 * aus der Bruecke selbst; dort ist auch bewiesen, dass "Kern-Bestand plus
 * Aenderung" dieselbe Liste ergibt wie die alte Rechnung mit der ganzen Liste.
 * Hier steht nur noch die Haelfte, die in Java lebt.
 */
public class BestandDeltaTest {
    private static JSONObject probenLesen() throws Exception {
        String[] wege = {
            "../../StreamingBrowserElectron/tests/bestand-delta-proben.json",
            "../StreamingBrowserElectron/tests/bestand-delta-proben.json",
            "StreamingBrowserElectron/tests/bestand-delta-proben.json",
            "../../../StreamingBrowserElectron/tests/bestand-delta-proben.json",
        };
        for (String weg : wege) {
            File datei = new File(weg);
            if (datei.isFile()) {
                return new JSONObject(new String(Files.readAllBytes(datei.toPath()), StandardCharsets.UTF_8));
            }
        }
        throw new AssertionError("bestand-delta-proben.json nicht gefunden, gesucht ab "
            + new File(".").getAbsolutePath());
    }

    /** Ein Wert als Text mit sortierten Schluesseln - unabhaengig von der Reihenfolge der Felder. */
    private static String kanonisch(Object wert) {
        if (wert instanceof JSONObject) {
            JSONObject objekt = (JSONObject) wert;
            java.util.List<String> namen = new java.util.ArrayList<>();
            java.util.Iterator<String> schluessel = objekt.keys();
            while (schluessel.hasNext()) namen.add(schluessel.next());
            java.util.Collections.sort(namen);
            StringBuilder text = new StringBuilder("{");
            for (String name : namen) text.append(name).append("=").append(kanonisch(objekt.opt(name))).append(";");
            return text.append("}").toString();
        }
        if (wert instanceof JSONArray) {
            JSONArray liste = (JSONArray) wert;
            StringBuilder text = new StringBuilder("[");
            for (int i = 0; i < liste.length(); i += 1) text.append(kanonisch(liste.opt(i))).append(",");
            return text.append("]").toString();
        }
        return String.valueOf(wert);
    }

    private static String kennungen(JSONArray liste) {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < liste.length(); i += 1) {
            if (i > 0) text.append(',');
            text.append(liste.optJSONObject(i).optString("id"));
        }
        return text.toString();
    }

    @Test
    public void dieObergrenzeIstDieselbeWieImKern() throws Exception {
        assertEquals(probenLesen().getInt("hoechstens"), Bestand.HOECHSTENS_EINTRAEGE);
    }

    @Test
    public void jedeProbeErgibtInJavaDieselbeListeWieImKern() throws Exception {
        JSONArray proben = probenLesen().getJSONArray("proben");
        assertTrue("Keine Proben gefunden", proben.length() >= 5);
        for (int i = 0; i < proben.length(); i += 1) {
            JSONObject probe = proben.getJSONObject(i);
            String name = probe.getString("name");
            JSONObject aenderung = probe.getJSONObject("aenderung");
            Object vorherRoh = probe.get("vorher");
            JSONArray vorher;
            if (vorherRoh instanceof JSONObject) {
                vorher = new JSONArray();
                int anzahl = ((JSONObject) vorherRoh).getInt("fuellen");
                for (int n = 0; n < anzahl; n += 1) vorher.put(new JSONObject().put("id", "v" + n));
            } else {
                vorher = (JSONArray) vorherRoh;
            }
            String vorherText = vorher.toString();
            JSONArray nachher = Bestand.aenderungAnwenden(vorher, aenderung);
            assertEquals(name + ": die alte Liste bleibt unberuehrt", vorherText, vorher.toString());

            Object erwartetRoh = probe.get("nachher");
            if (erwartetRoh instanceof JSONObject) {
                JSONObject erwartet = (JSONObject) erwartetRoh;
                assertEquals(name, erwartet.getInt("anzahl"), nachher.length());
                assertEquals(name, erwartet.getString("erste"), nachher.getJSONObject(0).getString("id"));
                assertEquals(name, erwartet.getString("letzte"),
                    nachher.getJSONObject(nachher.length() - 1).getString("id"));
            } else {
                JSONArray erwartet = (JSONArray) erwartetRoh;
                assertEquals(name + ": Reihenfolge", kennungen(erwartet), kennungen(nachher));
                for (int n = 0; n < erwartet.length(); n += 1) {
                    assertEquals(name + ": Eintrag " + n,
                        kanonisch(erwartet.getJSONObject(n)), kanonisch(nachher.getJSONObject(n)));
                }
            }
        }
    }
}
