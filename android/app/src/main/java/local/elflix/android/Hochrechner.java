package local.elflix.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

/**
 * Der Hochrechner auf dem Rechner, vom Fernseher aus gesehen.
 *
 * <p>Gemessen am 6.12.2026: der Fire TV Stick schafft Anime4K "Qualität"
 * nicht (1-3 von 120 Bildern), die RTX 4070 im Rechner mit 2,35-facher
 * Echtzeit. Ist der Rechner an und im selben Netz, rechnet er; der Fernseher
 * spielt den fertigen Strom (src/hochrechner*.js auf dem Rechner).
 *
 * <p>Gefunden wird der Rechner per UDP-Rundruf im eigenen Netz. Er antwortet
 * mit einem HMAC ueber eine Zufallszahl, gerechnet mit dem Ausweis aus dem
 * Geraeteabgleich - ein fremdes Geraet im WLAN kann sich so nicht als Rechner
 * ausgeben, und der Ausweis selbst geht nur im Kopf der HTTP-Anfragen mit.
 */
final class Hochrechner {
    private static final String TAG = "ELFIX";
    static final int SUCH_PORT = 47821;
    static final String SUCH_FRAGE = "ELFIX-HOCHRECHNER?";
    static final String ZUGANG_KOPF = "X-Elfix-Zugang";
    private static final long GEFUNDEN_GUELTIG_MS = 5 * 60 * 1000;
    private static final long NICHT_GEFUNDEN_PAUSE_MS = 60 * 1000;

    /** Eine Sitzung auf dem Rechner: dorthin spielt der Player. */
    static final class Sitzung {
        final String playlist;
        final Map<String, String> kopf;
        final JSONObject info;

        Sitzung(String playlist, Map<String, String> kopf, JSONObject info) {
            this.playlist = playlist;
            this.kopf = kopf;
            this.info = info;
        }
    }

    interface Antwort {
        void fertig(Sitzung sitzung, String grund);
    }

    private static final ExecutorService NETZ = Executors.newSingleThreadExecutor();
    private static final Handler HAUPT = new Handler(Looper.getMainLooper());
    private static String gefundenBasis = "";
    private static long gefundenAm;
    private static long zuletztVergeblich;

    private final Context context;
    private final Kern kern;
    private final Geraete geraete;

    Hochrechner(Context context, Kern kern, Geraete geraete) {
        this.context = context.getApplicationContext();
        this.kern = kern;
        this.geraete = geraete;
    }

    /** Der Schalter in den Einstellungen - von Haus aus an, wirkt nur mit Geraeteabgleich. */
    static boolean erlaubt(Context context) {
        return context.getSharedPreferences("elflix_settings", Context.MODE_PRIVATE)
            .getBoolean("hochrechner_nutzen", true);
    }

    static void erlauben(Context context, boolean an) {
        context.getSharedPreferences("elflix_settings", Context.MODE_PRIVATE).edit()
            .putBoolean("hochrechner_nutzen", an).apply();
    }

    /**
     * Der Strom des Rechners brach ab (PC aus, Netz weg). Die naechste Folge
     * sucht ihn neu, statt eine Minute lang die alte Adresse anzufragen.
     */
    static void verloren() {
        gefundenBasis = "";
        gefundenAm = 0;
        zuletztVergeblich = System.currentTimeMillis();
    }

    /**
     * Ist der PC selbst nicht mehr da? Verbindung abgelehnt, keine Route,
     * Verbindungsaufbau abgelaufen, Verbindung mitten im Stueck abgerissen.
     * Ein HTTP-Fehler oder ein Lese-Timeout heisst dagegen: der PC lebt und
     * rechnet nur noch (nach einem Sprung wartet er bis zu 45 s auf ffmpeg).
     */
    static boolean pcUnerreichbar(Throwable fehler) {
        for (Throwable t = fehler; t != null; t = t.getCause()) {
            if (t instanceof java.net.ConnectException || t instanceof java.net.NoRouteToHostException
                || t instanceof java.net.PortUnreachableException) return true;
            String text = t.getMessage() == null ? "" : t.getMessage().toLowerCase(java.util.Locale.ROOT);
            if (t instanceof java.net.SocketTimeoutException) return text.contains("connect");
            if (t instanceof java.net.SocketException || t instanceof java.io.EOFException) {
                if (text.contains("reset") || text.contains("abort") || text.contains("broken pipe")
                    || text.contains("unreachable") || t instanceof java.io.EOFException) return true;
            }
            if (text.contains("unexpected end of stream")) return true;
            if (t.getCause() == t) break;
        }
        return false;
    }

    /** Zuletzt gefundener Rechner, fuer die Anzeige in den Einstellungen. */
    static String zuletztGefunden() {
        return System.currentTimeMillis() - gefundenAm < GEFUNDEN_GUELTIG_MS ? gefundenBasis : "";
    }

    /**
     * Fragt den Rechner nach einer Sitzung fuer diese Folge. Antwortet im
     * Hauptfaden; {@code sitzung == null} heisst: selbst abspielen.
     */
    void sitzung(String folge, double start, String fassung, String titel, int bildBreite, int bildHoehe,
                 String inhalt, Antwort antwort) {
        sitzung(folge, start, fassung, titel, bildBreite, bildHoehe, inhalt, null, antwort);
    }

    /** {@code medien}: die am Fernseher gefundene Quelle, wo der Rechner die Seite nicht selbst lesen kann (Filme). */
    void sitzung(String folge, double start, String fassung, String titel, int bildBreite, int bildHoehe,
                 String inhalt, JSONObject medien, Antwort antwort) {
        if (!erlaubt(context) || geraete == null || !geraete.eingeschaltet() || kern == null || !kern.istBereit()) {
            antwort.fertig(null, "aus");
            return;
        }
        if (gefundenBasis.isEmpty() && System.currentTimeMillis() - zuletztVergeblich < NICHT_GEFUNDEN_PAUSE_MS) {
            antwort.fertig(null, "kein Rechner im Netz");
            return;
        }
        kern.rufe("geraete-schluessel.hochrechnerZugang", Kern.args(geraete.schluessel()), (wert, fehler) -> {
            String zugang = fehler == null && wert != null ? wert.replace("\"", "").trim() : "";
            if (zugang.length() != 64) {
                antwort.fertig(null, "kein Ausweis");
                return;
            }
            NETZ.execute(() -> {
                Sitzung ergebnis = null;
                String grund = "";
                try {
                    String basis = finden(zugang);
                    if (basis.isEmpty()) {
                        grund = "kein Rechner im Netz";
                    } else {
                        ergebnis = anlegen(basis, zugang, folge, start, fassung, titel, bildBreite, bildHoehe, inhalt, medien);
                    }
                } catch (Exception problem) {
                    grund = problem.getMessage() == null ? problem.toString() : problem.getMessage();
                    // Vielleicht ist der Rechner weg oder hat eine neue Adresse.
                    gefundenBasis = "";
                }
                final Sitzung fertig = ergebnis;
                final String warum = grund;
                if (fertig == null) Log.i(TAG, "Hochrechner nicht genutzt: " + warum);
                HAUPT.post(() -> antwort.fertig(fertig, warum));
            });
        });
    }

    /** Den Rechner im Netz suchen - oder den zuletzt gefundenen nehmen. */
    private static String finden(String zugang) throws Exception {
        if (!gefundenBasis.isEmpty() && System.currentTimeMillis() - gefundenAm < GEFUNDEN_GUELTIG_MS) {
            return gefundenBasis;
        }
        byte[] zufall = new byte[16];
        new SecureRandom().nextBytes(zufall);
        String nonce = hex(zufall);
        byte[] frage = (SUCH_FRAGE + " " + nonce).getBytes(StandardCharsets.UTF_8);
        try (DatagramSocket sock = new DatagramSocket()) {
            sock.setBroadcast(true);
            sock.setSoTimeout(700);
            for (int versuch = 0; versuch < 3; versuch++) {
                sock.send(new DatagramPacket(frage, frage.length, InetAddress.getByName("255.255.255.255"), SUCH_PORT));
                long ende = System.currentTimeMillis() + 700;
                while (System.currentTimeMillis() < ende) {
                    byte[] puffer = new byte[512];
                    DatagramPacket paket = new DatagramPacket(puffer, puffer.length);
                    try {
                        sock.receive(paket);
                    } catch (SocketTimeoutException still) {
                        break;
                    }
                    String text = new String(paket.getData(), 0, paket.getLength(), StandardCharsets.UTF_8);
                    String basis = antwortPruefen(text, nonce, zugang, paket.getAddress().getHostAddress());
                    if (!basis.isEmpty()) {
                        gefundenBasis = basis;
                        gefundenAm = System.currentTimeMillis();
                        Log.i(TAG, "Hochrechner gefunden: " + basis);
                        return basis;
                    }
                }
            }
        }
        zuletztVergeblich = System.currentTimeMillis();
        return "";
    }

    /** Prueft die Antwort des Rechners; liefert seine Basisadresse oder "". */
    static String antwortPruefen(String text, String nonce, String zugang, String absender) {
        try {
            JSONObject antwort = new JSONObject(text);
            if (!"hochrechner".equals(antwort.optString("elfix"))) return "";
            int port = antwort.optInt("port", 0);
            String beweis = antwort.optString("beweis", "");
            String erwartet = hmac(zugang, "hochrechner:" + nonce);
            if (port <= 0 || port > 65535 || !java.security.MessageDigest.isEqual(
                erwartet.getBytes(StandardCharsets.UTF_8), beweis.getBytes(StandardCharsets.UTF_8))) return "";
            return "http://" + absender + ":" + port;
        } catch (Exception kaputt) {
            return "";
        }
    }

    private static Sitzung anlegen(String basis, String zugang, String folge, double start, String fassung,
                                   String titel, int breite, int hoehe, String inhalt, JSONObject medien) throws Exception {
        JSONObject auftrag = new JSONObject()
            .put("url", folge).put("start", start).put("fassung", fassung == null ? "" : fassung)
            .put("inhalt", "anime".equals(inhalt) ? "anime" : "realfilm")
            .put("titel", titel == null ? "" : titel)
            .put("bild", new JSONObject().put("breite", breite).put("hoehe", hoehe));
        if (medien != null) auftrag.put("medien", medien);
        HttpURLConnection verbindung = (HttpURLConnection) new URL(basis + "/sitzung").openConnection();
        try {
            verbindung.setConnectTimeout(2500);
            // Der Rechner loest die Quelle erst auf: Folgenseite, Hoster, VOE.
            verbindung.setReadTimeout(20000);
            verbindung.setRequestMethod("POST");
            verbindung.setDoOutput(true);
            verbindung.setRequestProperty("Content-Type", "application/json");
            verbindung.setRequestProperty(ZUGANG_KOPF, zugang);
            try (OutputStream aus = verbindung.getOutputStream()) {
                aus.write(auftrag.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = verbindung.getResponseCode();
            InputStream ein = status < 400 ? verbindung.getInputStream() : verbindung.getErrorStream();
            String text = lesen(ein);
            JSONObject antwort = new JSONObject(text.isEmpty() ? "{}" : text);
            if (status != 200) throw new IllegalStateException("Rechner: " + antwort.optString("fehler", "HTTP " + status));
            String playlist = antwort.optString("playlist", "");
            if (!playlist.startsWith("/s/")) throw new IllegalStateException("Rechner: keine Liste");
            Map<String, String> kopf = new HashMap<>();
            kopf.put(ZUGANG_KOPF, zugang);
            Log.i(TAG, "Hochrechner: " + antwort.optString("hoster") + " "
                + antwort.optJSONObject("quelle") + " -> " + antwort.optJSONObject("ziel"));
            return new Sitzung(basis + playlist, kopf, antwort);
        } finally {
            verbindung.disconnect();
        }
    }

    private static String lesen(InputStream ein) throws Exception {
        if (ein == null) return "";
        try (InputStream strom = ein) {
            ByteArrayOutputStream puffer = new ByteArrayOutputStream();
            byte[] block = new byte[8192];
            int n;
            while ((n = strom.read(block)) > 0) puffer.write(block, 0, n);
            return puffer.toString("UTF-8");
        }
    }

    static String hmac(String schluessel, String text) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(schluessel.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return hex(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)));
    }

    private static String hex(byte[] daten) {
        StringBuilder text = new StringBuilder();
        for (byte b : daten) text.append(String.format("%02x", b & 0xff));
        return text.toString();
    }
}
