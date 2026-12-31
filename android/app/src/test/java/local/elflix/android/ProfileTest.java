package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/** Was Java ueber Profile selbst entscheidet, bevor der Kern steht - und was es sich von ihm sagen laesst. */
public class ProfileTest {
    private static final String LENA = "0123456789ab";

    private static JSONObject liste(String felder) throws Exception {
        return new JSONObject("{\"haupt\":{\"name\":\"Ich\"},\"profile\":[{\"id\":\"" + LENA + "\",\"name\":\"Lena\"}]" + felder + "}");
    }

    @Test
    public void ohneListeIstEsDasHauptprofilUndNiemandWirdGefragt() {
        JSONObject leer = Profile.parsen("");
        assertEquals("haupt", Profile.aktivesAus(leer));
        assertFalse(Profile.erstFragen(leer, 1_000_000));
    }

    @Test
    public void nurBekannteProfileWerdenGeoeffnet() throws Exception {
        assertEquals(LENA, Profile.aktivesAus(liste(",\"aktiv\":\"" + LENA + "\"")));
        assertEquals("haupt", Profile.aktivesAus(liste(",\"aktiv\":\"ffffffffffff\"")));
        assertEquals("haupt", Profile.aktivesAus(liste(",\"aktiv\":\"../../databases\"")));
        assertEquals("ffffffffffff", Profile.aktivesAus(liste(",\"aktiv\":\"ffffffffffff\",\"gast\":\"ffffffffffff\"")));
    }

    @Test
    public void beimStartWirdGefragtAusserGleichNachDemWechsel() throws Exception {
        long jetzt = 1_800_000_000_000L;
        assertTrue(Profile.erstFragen(liste(""), jetzt));
        assertFalse(Profile.erstFragen(liste(",\"fragen\":false"), jetzt));
        assertFalse(Profile.erstFragen(liste(",\"gewechselt\":" + (jetzt - 5_000)), jetzt));
        assertTrue(Profile.erstFragen(liste(",\"gewechselt\":" + (jetzt - 200_000)), jetzt));
        JSONObject mitPin = liste(",\"fragen\":false");
        mitPin.getJSONObject("haupt").put("pin", new JSONObject().put("salz", "x"));
        assertTrue("Eine PIN gilt auch, wenn sonst nicht gefragt wird", Profile.erstFragen(mitPin, jetzt));
    }

    @Test
    public void derKernSchreibtNurSeineEigenenDateien() {
        assertTrue(Profile.pfadErlaubt("profile.json"));
        assertTrue(Profile.pfadErlaubt("profile/" + LENA + "/profil.json"));
        for (String fremd : new String[]{null, "", "favorites.json", "../profile.json", "profile/" + LENA + "/../../x/profil.json",
            "profile/" + LENA + "/favorites.json"}) assertFalse(String.valueOf(fremd), Profile.pfadErlaubt(fremd));
        assertTrue(Profile.ordnerErlaubt(LENA));
        assertTrue(Profile.ordnerErlaubt("geloescht-1800000000000-" + LENA));
        for (String fremd : new String[]{null, "", ".", "..", "haupt", "geloescht-1-" + LENA, LENA + "/x"}) {
            assertFalse(String.valueOf(fremd), Profile.ordnerErlaubt(fremd));
        }
    }

    @Test
    public void fuerDasZeitlimitZaehltNurDasLetzteStueckDerListe() throws Exception {
        long jetzt = java.time.Instant.parse("2026-12-30T12:00:00Z").toEpochMilli();
        JSONArray alle = new JSONArray()
            .put(new JSONObject().put("id", "alt").put("begonnenAm", "2026-12-01T12:00:00.000Z"))
            .put(new JSONObject().put("id", "heute").put("begonnenAm", "2026-12-30T08:00:00.000Z"));
        assertEquals(1, Profile.vonHeute(alle, jetzt).length());
        assertEquals("heute", Profile.vonHeute(alle, jetzt).getJSONObject(0).getString("id"));
        assertEquals(0, Profile.vonHeute(null, jetzt).length());
    }

    @Test
    public void gewarntWirdBeiZehnFuenfUndEiner() {
        assertEquals(Integer.MAX_VALUE, ProfilSteuerung.stufe(11));
        assertEquals(10, ProfilSteuerung.stufe(10));
        assertEquals(5, ProfilSteuerung.stufe(4));
        assertEquals(1, ProfilSteuerung.stufe(1));
    }

    @Test
    public void dasBildZeigtZeichenOderAnfangsbuchstaben() {
        assertEquals("🦊", ProfilAnsicht.kuerzel("🦊", "Lena"));
        assertEquals("Ö", ProfilAnsicht.kuerzel("", " özge"));
        assertEquals("?", ProfilAnsicht.kuerzel(null, null));
    }

    /** Der Vektor aus RFC 7914 mit genau den Werten, die auch die Profil-PIN benutzt. */
    @Test
    public void scryptRechnetWieNode() {
        Krypto krypto = new Krypto();
        assertEquals("7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887",
            krypto.scrypt(hex("pleaseletmein"), hex("SodiumChloride"), 16384, 8, 1, 64));
        assertEquals("Absurde Angaben werden abgelehnt", "", krypto.scrypt(hex("a"), hex("b"), 1 << 20, 8, 1, 32));
    }

    private static String hex(String text) {
        StringBuilder aus = new StringBuilder();
        for (byte b : text.getBytes(java.nio.charset.StandardCharsets.UTF_8)) aus.append(String.format("%02x", b));
        return aus.toString();
    }

    @Test
    public void nurHlsUeberHttpsGehtAlsFilmAnDenPc() throws Exception {
        JSONObject gut = new JSONObject("{\"ok\":true,\"quelle\":{\"typ\":\"hls\",\"adresse\":\"https://a.example/m.m3u8\"},\"kopfzeilen\":{\"Referer\":\"https://voe.sx/\"}}");
        JSONObject quelle = DirektWiedergabe.filmQuelle(gut, "voe");
        assertEquals("https://a.example/m.m3u8", quelle.getString("adresse"));
        assertEquals("https://voe.sx/", quelle.getString("referer"));
        assertEquals("voe", quelle.getString("hoster"));
        assertNull(DirektWiedergabe.filmQuelle(new JSONObject(gut.toString().replace("hls", "mp4")), "voe"));
        assertNull(DirektWiedergabe.filmQuelle(new JSONObject(gut.toString().replace("https://a", "http://a")), "voe"));
        assertNull(DirektWiedergabe.filmQuelle(new JSONObject("{\"ok\":false}"), "voe"));
        assertNull(DirektWiedergabe.filmQuelle(null, "voe"));
    }
}
