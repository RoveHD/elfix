package local.elflix.android;

import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Der gemeinsame Kern: die Geschaeftslogik der Desktop-App, hier ausgefuehrt.
 *
 * <p>Bis hierher hatte Android die Regeln von ELFIX ein zweites Mal - in Java,
 * von Hand nachgezogen. Gemessen: 37 Funktionen mit denselben Namen wie in
 * {@code main.js}, dazu {@code Provider.java} als Abschrift von
 * {@code provider-model.js}. Zwei Abschriften derselben Regel laufen
 * auseinander, sobald nur eine gepflegt wird, und genau das war passiert.
 *
 * <p>Statt weiter abzuschreiben laedt diese Klasse die Original-Module in einen
 * unsichtbaren {@link WebView}. Sie brauchen kein Electron und kein Node,
 * sondern nur {@code fetch}, {@code WebSocket} und {@code setTimeout} - alles
 * vorhanden. Der Kopierschritt beim Bauen (siehe {@code app/build.gradle})
 * sorgt dafuer, dass immer dieselbe Fassung laeuft wie am Desktop.
 *
 * <p>Alle oeffentlichen Methoden sind vom Hauptthread aufzurufen; die Antworten
 * kommen ebenfalls dort an.
 */
public final class Kern {
    private static final String TAG = CrashReporter.TAG;
    private static final String SEITE = "file:///android_asset/kern/kern.html";
    private static final String MODULE_ORDNER = "kern/module";
    /**
     * Android-eigene Ergaenzungen im Kern.
     *
     * <p>Hier steht nur Verkabelung - was am Rechner in main.js liegt und dort
     * an Electron haengt. Geschaeftslogik gehoert nicht hierher, sondern nach
     * {@code kern/module}, damit beide Geraete sie teilen.
     */
    private static final String EIGEN_ORDNER = "kern/eigen";
    /**
     * Unter dieser Adresse liefert der Kern die Filterlisten an sich selbst aus.
     *
     * <p>Sie geht nie ins Netz: {@link #listeAusliefern} faengt sie ab und
     * reicht die Datei von der Platte durch. Der Umweg ueber eine Adresse ist
     * Absicht - die Listen sind mehrere Megabyte gross, und die Bruecke
     * (evaluateJavascript) traegt Antworten als Text in einem einzigen Aufruf.
     * So streamt der WebView sie stattdessen selbst, ohne dass ein Byte durch
     * die Bruecke muss.
     */
    static final String LISTEN_WIRT = "https://elfix.listen/";
    /**
     * Unter dieser Adresse liegen die Zwischenspeicher des Kerns.
     *
     * <p>Derselbe Kniff wie bei den Filterlisten und aus demselben Grund: der
     * Geschmacks-Cache traegt mehrere tausend Katalogtitel und wird
     * megabytegross. Ueber die Bruecke kaeme er als eine einzige Zeichenkette
     * herein - hier streamt der WebView ihn stattdessen von der Platte.
     *
     * <p>Zurueck geht er in Stuecken (siehe {@link Zwischenlager}); ein
     * Rueckweg ueber eine Adresse gibt es nicht.
     */
    static final String DATEI_WIRT = "https://elfix.dateien/";
    /** Wo die Zwischenspeicher liegen. Nicht die Ablage - das hier ist wegwerfbar. */
    static final String ZWISCHEN_ORDNER = "kern-zwischen";
    /** Ein Abruf ueber Java, damit die Anbieter-Kekse mitgehen und CORS nicht im Weg steht. */
    private static final int NETZ_TIMEOUT_MS = 20_000;
    private final String netzAgent;

    /** Ergebnis eines Kern-Aufrufs. Genau eine der beiden Seiten ist gesetzt. */
    public interface Antwort {
        void fertig(String wertJson, String fehler);
    }

    /** Was der Kern von sich aus meldet - Watchparty-Zustaende etwa. */
    public interface Horcher {
        void ereignis(String name, String nutzlastJson);
    }

    private final Context context;
    private final Horcher horcher;
    private final Handler haupt = new Handler(Looper.getMainLooper());
    private final ExecutorService netz = Executors.newFixedThreadPool(4);
    /** Cache replacements share one writer, so index and detail saves cannot race. */
    private final ZwischenspeicherSchreiber zwischenSchreiber = new ZwischenspeicherSchreiber();
    private final Map<String, Antwort> offeneAufrufe = new ConcurrentHashMap<>();
    private final AtomicLong zaehler = new AtomicLong();
    private final okhttp3.OkHttpClient http = CookieNetz.erstellen();
    private final Map<String, okhttp3.Call> verbindungen = new ConcurrentHashMap<>();
    private final java.util.Set<String> netzWartend = ConcurrentHashMap.newKeySet();
    private final List<Runnable> nachStart = new ArrayList<>();

    private WebView webView;
    private boolean bereit;
    private String startFehler;

    public Kern(Context context, Horcher horcher) {
        this.context = context.getApplicationContext();
        this.horcher = horcher;
        this.netzAgent = CookieNetz.kennung(context);
    }

    /** Ob der Kern Aufrufe schon selbst beantwortet. Vorher werden sie gepuffert. */
    public boolean istBereit() {
        return bereit;
    }

    /** Warum der Kern nicht hochkam, oder {@code null}, solange alles in Ordnung ist. */
    public String startFehler() {
        return startFehler;
    }

    /**
     * Fuehrt etwas aus, sobald der Kern steht - oder sofort, wenn er es schon
     * tut. Der Start dauert einen Wimpernschlag; die Oberflaeche ist frueher
     * da und soll deswegen nicht auf ihn warten muessen.
     */
    public void wennBereit(Runnable aufgabe) {
        if (aufgabe == null) return;
        if (bereit) aufgabe.run();
        else nachStart.add(aufgabe);
    }

    @SuppressLint("SetJavaScriptEnabled")
    public void starten() {
        if (webView != null) return;
        try {
            webView = new WebView(context);
        } catch (Throwable schwer) {
            // Ohne WebView gibt es kein ELFIX - aber der Absturz gehoert hierhin
            // gemeldet und nicht in einen leeren Bildschirm.
            startFehler = "WebView nicht verfuegbar: " + schwer;
            Log.e(TAG, startFehler, schwer);
            return;
        }
        WebSettings einstellungen = webView.getSettings();
        einstellungen.setJavaScriptEnabled(true);
        einstellungen.setDomStorageEnabled(true);
        einstellungen.setUserAgentString(netzAgent);
        einstellungen.setAllowContentAccess(false);
        einstellungen.setAllowFileAccessFromFileURLs(false);
        einstellungen.setAllowUniversalAccessFromFileURLs(false);
        // Der Kern zeigt nichts an; er darf trotzdem nicht wegen fehlender
        // Groesse angehalten werden, deshalb bleibt er im Baum der Activity.
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (istKernSeite(url)) moduleEinspielen();
                else startFehler = "Fremde Navigation des Kerns blockiert";
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest anfrage) {
                if (anfrage == null || !anfrage.isForMainFrame()) return false;
                boolean erlaubt = istKernSeite(anfrage.getUrl() == null
                    ? "" : anfrage.getUrl().toString());
                if (!erlaubt) Log.e(TAG, "Fremde Kern-Navigation blockiert");
                return !erlaubt;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest anfrage, WebResourceError fehler) {
                if (anfrage != null && anfrage.isForMainFrame()) {
                    startFehler = "Kern-Seite lud nicht: " + fehler.getDescription();
                    Log.e(TAG, startFehler);
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest anfrage) {
                WebResourceResponse liste = listeAusliefern(anfrage);
                if (liste != null) return liste;
                WebResourceResponse zwischen = zwischenAusliefern(anfrage);
                if (zwischen != null) return zwischen;
                if (anfrage != null && anfrage.getUrl() != null) {
                    String schema = anfrage.getUrl().getScheme();
                    if ("http".equalsIgnoreCase(schema) || "https".equalsIgnoreCase(schema)) {
                        return new WebResourceResponse("text/plain", "utf-8",
                            new java.io.ByteArrayInputStream(new byte[0]));
                    }
                }
                return null;
            }

            /**
             * Der Kern ist gestorben - meist, weil der Renderer keinen
             * Speicher mehr hatte.
             *
             * <p>Ohne diese Stelle waere das ein stiller Ausfall: der WebView
             * ist weg, jeder weitere Aufruf ginge ins Leere, und jeder offene
             * bliebe fuer immer offen. Die Oberflaeche wartete dann auf
             * Antworten, die niemand mehr gibt.
             *
             * <p>Also: alle offenen Aufrufe scheitern lassen und den Kern neu
             * hochziehen. Was er haelt, ist wiederherstellbar - die Regel
             * steht in den Modulen, der Bestand in der Ablage.
             */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail hinweis) {
                Log.e(TAG, "Kern-WebView gestorben (abgestuerzt: "
                    + (hinweis != null && hinweis.didCrash()) + ") - wird neu gestartet");
                neuStarten();
                return true;
            }
        });
        webView.addJavascriptInterface(new Bruecke(), "AndroidKern");
        // Die Krypto-Grundrechenarten. Eigene Bruecke, weil sie nichts mit dem
        // Kern zu tun haben: sie kennen keinen Aufruf, keine Antwort und keinen
        // Zustand - sie rechnen. Was damit geschieht, entscheidet ausschliesslich
        // geraete-schluessel.js.
        webView.addJavascriptInterface(new Krypto(), "AndroidKrypto");
        // Der Rueckweg der Zwischenspeicher. Eigene Bruecke, weil sie mit dem
        // Aufruf-Antwort-Spiel des Kerns nichts zu tun hat: hier reisen Stuecke
        // einer Datei, keine Werte.
        webView.addJavascriptInterface(new Zwischenlager(), "AndroidEmpfehlung");
        webView.loadUrl(SEITE);
    }

    static boolean istKernSeite(String url) {
        return SEITE.equals(url);
    }

    /**
     * Eine Filterliste an den Kern selbst ausliefern.
     *
     * <p>Nur unter {@link #LISTEN_WIRT} und nur ein Dateiname aus Ziffern -
     * damit hier kein Pfad hereinkommt, der irgendwohin sonst zeigt.
     *
     * <p>Der Kopf {@code Access-Control-Allow-Origin} muss sein: die Kern-Seite
     * kommt aus dem Paket und hat damit gar keinen Ursprung, den ein Browser
     * als denselben ansieht. Ohne ihn duerfte das Skript die Antwort nicht
     * lesen, obwohl sie aus der eigenen App kommt.
     */
    private WebResourceResponse listeAusliefern(WebResourceRequest anfrage) {
        if (anfrage == null || anfrage.getUrl() == null) return null;
        String adresse = anfrage.getUrl().toString();
        if (!adresse.startsWith(LISTEN_WIRT)) return null;
        String name = adresse.substring(LISTEN_WIRT.length());
        if (!name.matches("\\d{1,4}\\.txt")) return null;
        File datei = new File(new File(context.getFilesDir(), Filterlisten.ROH_ORDNER), name);
        Map<String, String> kopf = new java.util.HashMap<>();
        kopf.put("Access-Control-Allow-Origin", "*");
        kopf.put("Cache-Control", "no-store");
        try {
            if (!datei.isFile()) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Nicht da", kopf,
                    new java.io.ByteArrayInputStream(new byte[0]));
            }
            return new WebResourceResponse("text/plain", "utf-8", 200, "OK", kopf,
                new java.io.FileInputStream(datei));
        } catch (Exception fehler) {
            Log.e(TAG, "Filterliste nicht ausgeliefert: " + name, fehler);
            return null;
        }
    }

    /* --------------------------------------------------- Zwischenspeicher */

    /** Nur Kleinbuchstaben - damit hier kein Pfad hereinkommt, der irgendwohin sonst zeigt. */
    private static boolean zwischenName(String name) {
        return name != null && name.matches("[a-z]{1,20}");
    }

    private static File zwischenDatei(Context context, String art) {
        return new File(new File(Profile.ordner(context), ZWISCHEN_ORDNER), art + ".json");
    }

    /**
     * Einen Zwischenspeicher an den Kern ausliefern.
     *
     * <p>Fehlt die Datei, ist das kein Fehler, sondern der erste Start: der
     * Kern faengt dann mit einem leeren Cache an und fuellt ihn.
     */
    private WebResourceResponse zwischenAusliefern(WebResourceRequest anfrage) {
        if (anfrage == null || anfrage.getUrl() == null) return null;
        String adresse = anfrage.getUrl().toString();
        if (!adresse.startsWith(DATEI_WIRT)) return null;
        String name = adresse.substring(DATEI_WIRT.length());
        int frage = name.indexOf('?');
        if (frage >= 0) name = name.substring(0, frage);
        if (!name.endsWith(".json")) return null;
        String art = name.substring(0, name.length() - 5);
        if (!zwischenName(art)) return null;

        Map<String, String> kopf = new java.util.HashMap<>();
        kopf.put("Access-Control-Allow-Origin", "*");
        kopf.put("Cache-Control", "no-store");
        File datei = zwischenDatei(context, art);
        try {
            if (!datei.isFile()) {
                return new WebResourceResponse("application/json", "utf-8", 404, "Nicht da", kopf,
                    new java.io.ByteArrayInputStream(new byte[0]));
            }
            return new WebResourceResponse("application/json", "utf-8", 200, "OK", kopf,
                new java.io.FileInputStream(datei));
        } catch (Exception fehler) {
            Log.e(TAG, "Zwischenspeicher nicht ausgeliefert: " + art, fehler);
            return null;
        }
    }

    /**
     * Der Rueckweg: eine Datei in Stuecken.
     *
     * <p>Warum in Stuecken? Weil die Bruecke jeden Wert als eine einzige
     * Zeichenkette traegt und der Geschmacks-Cache mehrere Megabyte gross wird.
     * Ein Aufruf mit allem darin sucht die Groessengrenze zwischen den
     * Prozessen - und die faellt nicht beim Schreiben auf, sondern erst, wenn
     * beim naechsten Start die halbe Datei dasteht.
     *
     * <p>Geschrieben wird erst bei {@code fertig}, und dort erst daneben und
     * dann umbenannt. Ein Absturz mitten im Sammeln laesst damit die alte Datei
     * unangetastet stehen.
     */
    private final class Zwischenlager {
        private final Map<String, StringBuilder> offen = new ConcurrentHashMap<>();

        @JavascriptInterface
        public void teil(String art, int nummer, String text) {
            if (!zwischenName(art) || text == null) return;
            StringBuilder puffer = offen.get(art);
            if (nummer == 0 || puffer == null) {
                puffer = new StringBuilder(text.length() * 2);
                offen.put(art, puffer);
            }
            puffer.append(text);
        }

        @JavascriptInterface
        public void fertig(String art, int anzahl) {
            if (!zwischenName(art)) return;
            StringBuilder puffer = offen.remove(art);
            if (puffer == null) return;
            String inhalt = puffer.toString();
            zwischenSchreiber.ausfuehren(() -> zwischenSchreiben(art, inhalt));
        }
    }

    private void zwischenSchreiben(String art, String inhalt) {
        File ziel = zwischenDatei(context, art);
        File zwischen = new File(ziel.getParentFile(), art + ".json.neu");
        try {
            File ordner = ziel.getParentFile();
            if (ordner != null && !ordner.isDirectory() && !ordner.mkdirs()) {
                Log.e(TAG, "Zwischenordner nicht angelegt");
                return;
            }
            try (OutputStream strom = new java.io.FileOutputStream(zwischen)) {
                strom.write(inhalt.getBytes(StandardCharsets.UTF_8));
            }
            if (!zwischen.renameTo(ziel) && !(ziel.delete() && zwischen.renameTo(ziel))) {
                Log.e(TAG, "Zwischenspeicher nicht ersetzt: " + art);
            }
        } catch (Exception fehler) {
            Log.e(TAG, "Zwischenspeicher nicht geschrieben: " + art, fehler);
        } finally {
            if (zwischen.exists() && !zwischen.delete()) {
                Log.w(TAG, "Zwischendatei blieb liegen: " + zwischen.getName());
            }
        }
    }

    /**
     * Den Kern noch einmal hochziehen.
     *
     * <p>Wer auf eine Antwort wartet, bekommt einen Fehler statt ewiger Stille -
     * das ist der Unterschied zwischen "hat nicht geklappt" und "haengt".
     */
    private void neuStarten() {
        bereit = false;
        for (String id : new java.util.ArrayList<>(offeneAufrufe.keySet())) {
            melde(id, null, "Kern wurde neu gestartet");
        }
        if (webView != null) {
            try {
                webView.destroy();
            } catch (Exception fehler) {
                Log.e(TAG, "Alten Kern nicht abgeraeumt", fehler);
            }
            webView = null;
        }
        starten();
    }

    public void beenden() {
        netzWartend.clear();
        for (okhttp3.Call verbindung : verbindungen.values()) verbindung.cancel();
        verbindungen.clear();
        netz.shutdownNow();
        zwischenSchreiber.beenden();
        if (webView == null) return;
        webView.removeJavascriptInterface("AndroidKern");
        webView.destroy();
        webView = null;
        bereit = false;
    }

    /**
     * Ruft eine Ausfuhr eines Kern-Moduls auf, etwa {@code "titel.werkSchluessel"}.
     *
     * <p>Gibt die Funktion ein Promise zurueck, kommt die Antwort erst, wenn es
     * sich aufgeloest hat - der Aufrufer merkt keinen Unterschied.
     */
    public void rufe(String pfad, JSONArray argumente, Antwort antwort) {
        String id = "a" + zaehler.incrementAndGet();
        if (antwort != null) offeneAufrufe.put(id, antwort);
        String args = argumente == null ? "[]" : argumente.toString();
        String skript = "ElfixKern.aufruf("
            + JSONObject.quote(id) + "," + JSONObject.quote(pfad) + "," + JSONObject.quote(args) + ")";
        fuehreAus(skript, id);
    }

    /** Wie {@link #rufe}, aber ohne Argumente. */
    public void rufe(String pfad, Antwort antwort) {
        rufe(pfad, new JSONArray(), antwort);
    }

    /** Baut eine Argumentliste. Bequemer als jedes Mal ein {@link JSONArray} zu fuellen. */
    public static JSONArray args(Object... werte) {
        JSONArray liste = new JSONArray();
        for (Object wert : werte) liste.put(wert == null ? JSONObject.NULL : wert);
        return liste;
    }

    /**
     * Faehrt die Faelle aus {@code kern/fortschritt-proben.json} durch die
     * geteilte Regel und meldet, ob dasselbe herauskommt wie am Rechner.
     *
     * <p>Dass beide Seiten dieselbe Datei laden, heisst noch nicht, dass beide
     * dasselbe rechnen: hier laeuft ein WebView, dort Node. Ein anderes
     * Zahlenformat oder eine andere Zeitzone genuegte fuer einen Unterschied,
     * den sonst erst der Benutzer bemerkt - an einem Stand, der nicht passt.
     * Dieselben Faelle stehen in {@code tests/fortschritttest.js}.
     */
    /**
     * Ein Textwert aus einer Kern-Antwort.
     *
     * <p>Die Antworten kommen als JSON-Text herein; eine Zeichenkette steht
     * darin in Anfuehrungszeichen und mit maskierten Sonderzeichen. Das hier
     * macht daraus wieder den Text - eine Stelle, damit nicht jeder Aufrufer
     * seine eigene halbe Loesung dafuer mitbringt.
     */
    public static String text(String jsonWert) {
        String text = jsonWert == null ? "" : jsonWert.trim();
        if (text.isEmpty() || "null".equals(text)) return "";
        if (text.length() >= 2 && text.startsWith("\"") && text.endsWith("\"")) {
            try {
                return new JSONArray("[" + text + "]").getString(0);
            } catch (Exception ignoriert) {
                return text.substring(1, text.length() - 1);
            }
        }
        return text;
    }

    public void probenFahren(Antwort antwort) {
        String roh = assetLesen("kern/fortschritt-proben.json");
        if (roh == null) {
            haupt.post(() -> antwort.fertig(null, "Probenliste fehlt im Paket"));
            return;
        }
        try {
            JSONArray argumente = new JSONArray().put(new JSONObject(roh));
            rufe("fortschritt-proben.pruefen", argumente, (wert, fehler) -> {
                if (fehler != null) {
                    antwort.fertig(null, fehler);
                    return;
                }
                try {
                    JSONObject bericht = new JSONObject(wert);
                    String zeile = bericht.optString("zeile", wert);
                    boolean vollstaendig = bericht.optInt("bestanden") == bericht.optInt("gesamt")
                        && bericht.optInt("gesamt") > 0;
                    antwort.fertig(zeile, vollstaendig ? null : "Proben weichen ab: " + zeile);
                } catch (Exception ausnahme) {
                    antwort.fertig(wert, null);
                }
            });
        } catch (Exception fehler) {
            haupt.post(() -> antwort.fertig(null, "Probenliste unlesbar: " + fehler));
        }
    }

    private void fuehreAus(String skript, String rufId) {
        if (webView == null) {
            melde(rufId, null, startFehler == null ? "Kern wurde nicht gestartet" : startFehler);
            return;
        }
        if (Looper.myLooper() == Looper.getMainLooper()) {
            webView.evaluateJavascript(skript, null);
        } else {
            haupt.post(() -> {
                if (webView != null) webView.evaluateJavascript(skript, null);
                else melde(rufId, null, "Kern wurde beendet");
            });
        }
    }

    private void melde(String id, String wertJson, String fehler) {
        Antwort antwort = offeneAufrufe.remove(id);
        if (antwort == null) return;
        haupt.post(() -> antwort.fertig(wertJson, fehler));
    }

    /**
     * Schiebt die Modul-Quelltexte in die Seite und startet den Kern.
     *
     * <p>Jedes Modul geht einzeln hinueber. Ein einziger Aufruf mit allen
     * zusammen waere bequemer, liefe aber in die Groessengrenze, die Android
     * zwischen den Prozessen zieht - und ein Modul, das dabei abgeschnitten
     * wuerde, faellt erst beim Benutzen auf.
     */
    private void moduleEinspielen() {
        if (webView == null || bereit) return;
        // Zuerst die geteilten Module, dann die Android-eigenen: letztere
        // bauen auf ersteren auf. Die Reihenfolge des Einspielens ist zwar
        // gleichgueltig - geladen wird erst beim ersten require -, aber sie
        // sagt, was wovon abhaengt.
        if (!ordnerEinspielen(MODULE_ORDNER, true)) return;
        ordnerEinspielen(EIGEN_ORDNER, false);
        webView.evaluateJavascript("ElfixKern.start()", null);
    }

    /**
     * @param noetig ob ein leerer Ordner ein Fehler ist - die geteilten Module
     *               muessen da sein, eigene Ergaenzungen duerfen fehlen
     */
    private boolean ordnerEinspielen(String ordner, boolean noetig) {
        String[] dateien;
        try {
            dateien = context.getAssets().list(ordner);
        } catch (Exception fehler) {
            if (noetig) {
                startFehler = "Kern-Module nicht lesbar: " + fehler;
                Log.e(TAG, startFehler, fehler);
            }
            return !noetig;
        }
        if (dateien == null || dateien.length == 0) {
            if (noetig) {
                startFehler = "Kern-Module fehlen im Paket";
                Log.e(TAG, startFehler);
                return false;
            }
            return true;
        }
        Arrays.sort(dateien);
        for (String datei : dateien) {
            if (!datei.endsWith(".js")) continue;
            String quelle = assetLesen(ordner + "/" + datei);
            if (quelle == null) {
                startFehler = "Kern-Modul unlesbar: " + datei;
                Log.e(TAG, startFehler);
                return false;
            }
            webView.evaluateJavascript(
                "ElfixKern.quelle(" + JSONObject.quote(datei) + "," + JSONObject.quote(quelle) + ")", null);
        }
        return true;
    }

    private String assetLesen(String pfad) {
        try (InputStream strom = context.getAssets().open(pfad)) {
            ByteArrayOutputStream puffer = new ByteArrayOutputStream(Math.max(1024, strom.available()));
            byte[] block = new byte[8192];
            int gelesen;
            while ((gelesen = strom.read(block)) > 0) puffer.write(block, 0, gelesen);
            return puffer.toString(StandardCharsets.UTF_8.name());
        } catch (Exception fehler) {
            Log.e(TAG, "Kern-Asset " + pfad + " nicht lesbar", fehler);
            return null;
        }
    }

    /* ------------------------------------------------------------ Bruecke */

    private final class Bruecke {
        @JavascriptInterface
        public void bereit(String moduleJson) {
            haupt.post(() -> {
                bereit = true;
                Log.i(TAG, "Kern bereit: " + moduleJson);
                for (Runnable aufgabe : nachStart) aufgabe.run();
                nachStart.clear();
            });
        }

        @JavascriptInterface
        public void antwort(String id, String ergebnisJson) {
            String wert = null;
            String fehler = null;
            try {
                JSONObject ergebnis = new JSONObject(ergebnisJson);
                if (ergebnis.optBoolean("ok")) {
                    // Der Wert reist als Text weiter: er kann Objekt, Feld,
                    // Zahl oder null sein, und der Aufrufer weiss selbst, was
                    // er erwartet.
                    wert = ergebnis.isNull("wert") ? "null" : rohWert(ergebnis);
                } else {
                    fehler = ergebnis.optString("fehler", "Unbekannter Fehler im Kern");
                }
            } catch (Exception ausnahme) {
                fehler = "Antwort des Kerns unlesbar: " + ausnahme;
            }
            melde(id, wert, fehler);
        }

        @JavascriptInterface
        public void ereignis(String name, String nutzlastJson) {
            if (horcher == null) return;
            haupt.post(() -> horcher.ereignis(name, nutzlastJson));
        }

        @JavascriptInterface
        public void protokoll(String stufe, String text) {
            if ("fehler".equals(stufe)) Log.e(TAG, "Kern: " + text);
            else Log.i(TAG, "Kern: " + text);
        }

        @JavascriptInterface
        public void netzStart(String id, String url, String optionenJson) {
            netzWartend.add(id);
            netz.execute(() -> netzAusfuehren(id, url, optionenJson));
        }

        @JavascriptInterface
        public void netzAbbrechen(String id) {
            netzWartend.remove(id);
            okhttp3.Call offen = verbindungen.remove(id);
            if (offen != null) offen.cancel();
        }
    }

    private static String rohWert(JSONObject ergebnis) {
        Object wert = ergebnis.opt("wert");
        if (wert instanceof JSONObject || wert instanceof JSONArray) return wert.toString();
        if (wert instanceof String) return JSONObject.quote((String) wert);
        return String.valueOf(wert);
    }

    /* --------------------------------------------------------------- Netz */

    /**
     * Der Abruf, den der Kern statt des eigenen {@code fetch} benutzt.
     *
     * <p>Zwei Gruende, warum das nicht im WebView bleiben kann: die Kern-Seite
     * hat einen eigenen Ursprung, also waere jede Anbieterseite fremd und die
     * Antwort nicht lesbar - und ohne die Kekse der laufenden Anbieter-Sitzung
     * kaeme ohnehin nur die Anmeldeseite zurueck. Der Hauptprozess am Desktop
     * holt aus genau denselben Gruenden ueber die Sitzung des Anbieters.
     */
    private void netzAusfuehren(String id, String adresse, String optionenJson) {
        if (!netzWartend.contains(id)) return;
        JSONObject antwort = new JSONObject();
        okhttp3.Call verbindung = null;
        try {
            JSONObject optionen = new JSONObject(optionenJson == null ? "{}" : optionenJson);
            okhttp3.Request.Builder request = new okhttp3.Request.Builder().url(adresse)
                .header("User-Agent", netzAgent).header("Accept-Language", "de-DE,de;q=0.9,en;q=0.8");

            JSONObject kopf = optionen.optJSONObject("kopf");
            if (kopf != null) {
                for (java.util.Iterator<String> namen = kopf.keys(); namen.hasNext(); ) {
                    String name = namen.next();
                    if (!"cookie".equalsIgnoreCase(name)) request.header(name, kopf.optString(name));
                }
            }

            String koerper = optionen.isNull("koerper") ? null : optionen.optString("koerper", null);
            String methode = optionen.optString("methode", "GET");
            okhttp3.RequestBody body = koerper == null && ("GET".equals(methode) || "HEAD".equals(methode)) ? null
                : okhttp3.RequestBody.create(null, (koerper == null ? "" : koerper).getBytes(StandardCharsets.UTF_8));
            okhttp3.Request anfrage = request.method(methode, body).build();
            verbindung = http.newCall(anfrage);
            verbindungen.put(id, verbindung);
            if (!netzWartend.contains(id)) { verbindung.cancel(); return; }
            okhttp3.Response erste;
            long beginn = android.os.SystemClock.elapsedRealtime();
            try {
                erste = verbindung.execute();
            } catch (java.io.IOException aussetzer) {
                // Ein zweiter Versuch fuer reine Abfragen, wenn die Leitung
                // gleich am Anfang wegblieb: daran hingen leere Vorschlags- und
                // Kalenderreihen. Nach einer langen Wartezeit nicht mehr - wer
                // fragt, hat seine eigene Frist.
                if (body != null || verbindung.isCanceled()
                    || android.os.SystemClock.elapsedRealtime() - beginn > 5000) throw aussetzer;
                Thread.sleep(700);
                if (!netzWartend.contains(id)) return;
                verbindung = http.newCall(anfrage);
                verbindungen.put(id, verbindung);
                erste = verbindung.execute();
            }
            try (okhttp3.Response response = erste) {
                JSONObject kopfzeilen = new JSONObject();
                for (String name : response.headers().names()) kopfzeilen.put(name, response.header(name));
                int grenze = optionen.optInt("maxBytes", 0);
                String text = response.body() == null ? "" : stromLesen(response.body().byteStream(), grenze);
                antwort.put("status", response.code());
                antwort.put("statusText", response.message());
                antwort.put("url", response.request().url().toString());
                antwort.put("umgeleitet", !response.request().url().toString().equals(adresse));
                antwort.put("kopf", kopfzeilen);
                antwort.put("koerper", text);
            }
        } catch (Exception fehler) {
            try {
                antwort = new JSONObject().put("fehler", String.valueOf(fehler.getMessage() == null ? fehler : fehler.getMessage()));
            } catch (Exception ignoriert) {
                // Ein JSONObject mit einem einzigen Textfeld kann nicht scheitern.
            }
        } finally {
            verbindungen.remove(id);
            netzWartend.remove(id);
            if (verbindung != null) verbindung.cancel();
        }
        String nutzlast = antwort.toString();
        haupt.post(() -> {
            if (webView == null) return;
            webView.evaluateJavascript(
                "ElfixKern.netzFertig(" + JSONObject.quote(id) + "," + JSONObject.quote(nutzlast) + ")", null);
        });
    }

    private static String stromLesen(InputStream strom) throws Exception {
        return stromLesen(strom, 0);
    }

    private static String stromLesen(InputStream strom, int grenze) throws Exception {
        try (InputStream offen = strom) {
            ByteArrayOutputStream puffer = new ByteArrayOutputStream(16384);
            byte[] block = new byte[8192];
            int gelesen;
            while ((gelesen = offen.read(block)) > 0) {
                if (grenze > 0 && puffer.size() + gelesen > grenze) throw new java.io.IOException("Antwort zu gross");
                puffer.write(block, 0, gelesen);
            }
            return puffer.toString(StandardCharsets.UTF_8.name());
        }
    }
}
