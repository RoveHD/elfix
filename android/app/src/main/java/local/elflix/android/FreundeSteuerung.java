package local.elflix.android;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashSet;
import java.util.Set;
import java.util.function.Consumer;

/**
 * Der Draht zwischen der App und den Freunden im Kern
 * ({@code freunde-bruecke.js}). Dort liegen Verbindung, Postfach und die Regeln;
 * hier wird geschrieben, geoeffnet und gemeldet, was der Kern verlangt.
 */
final class FreundeSteuerung {
    private static final String TAG = CrashReporter.TAG;
    private static final String DATEI = "freunde.json";
    /** So lange darf die App weg sein, ohne dass man fuer Freunde offline ist. */
    private static final long SCHLAF_MS = 90_000;
    private static final long DATEN_MS = 1_500;

    interface Umgebung {
        JSONArray favoriten();
        JSONArray sitzungen();
        /** @param freund wen es angeht, oder leer */
        void sagen(String text, String freund);
        /** Der Kern hat einen neuen Stand. */
        void standGeaendert();
        /** Jemand moechte mitschauen; das darf auch ueber den Film. */
        void mitschauFrage(String id, String text);
        void mitschauFrageWeg(String id);
        /** Diesen Titel der Runde oeffnen. */
        void titelOeffnen(String key, String raum);
        /** Ein verabredeter Termin steht an oder beginnt: {id, freund, name, was, wann, art, laeuft}. */
        void terminErinnern(JSONObject termin);
        /** Ist fuer diese Adresse ein Anbieter eingerichtet? */
        boolean anbieterDa(String url);
        /** Laeuft der Film klein weiter, waehrend eine andere App vorn ist? */
        boolean bildImBild();
    }

    private final Context context;
    private final Kern kern;
    private final Watchparty watchparty;
    private final Mitschauen mitschauen;
    private final Umgebung umgebung;
    private final FreundeWache wache;
    private boolean vorn;
    private final Handler haupt = new Handler(Looper.getMainLooper());
    private final Runnable schlafen = () -> rufe("wach", Kern.args(false, 0));
    private final Runnable datenSenden = this::datenJetzt;

    private JSONObject stand = new JSONObject();
    private JSONObject laeuft;
    /** Was der Player zuletzt gemeldet hat - fuer "steht die Runde schon?". */
    private JSONObject playerStand;
    private String gemeldet = "";

    FreundeSteuerung(Context context, Kern kern, Watchparty watchparty, Mitschauen mitschauen, Umgebung umgebung) {
        this.context = context;
        this.kern = kern;
        this.watchparty = watchparty;
        this.mitschauen = mitschauen;
        this.umgebung = umgebung;
        wache = FreundeWache.von(context);
    }

    void starten() {
        // Von einem frueheren Abend uebrig: der Raum ist laengst zu.
        watchparty.setzeFreundeRaeume(new HashSet<>());
        rufe("starten", Kern.args(lesen(), wache.gemeldetBis()));
        rufe("wache", Kern.args(wache.art() != FreundeWache.AUS));
        FreundeWache.mitschauAntwort = (id, ja) -> haupt.post(() -> {
            umgebung.mitschauFrageWeg(id);
            auftrag("mitantwort", Kern.args(id, ja), antwort -> {
                if (!antwort.optBoolean("ok")) umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."), "");
            });
        });
        datenSpaeter();
    }

    /** @return {@link FreundeWache#AUS}, RUHIG oder SOFORT */
    int benachrichtigen() {
        return wache.art();
    }

    boolean benachrichtigenGefragt() {
        return wache.gefragt();
    }

    void benachrichtigenSetzen(int art) {
        wache.artSetzen(art);
        rufe("wache", Kern.args(art != FreundeWache.AUS));
        umgebung.standGeaendert();
    }

    /** Sieht gerade niemand auf ELFIX? Dann gehoert eine Meldung in die Leiste des Systems. */
    private boolean unsichtbar() {
        return !vorn || umgebung.bildImBild();
    }

    void abgleichen(Geraete geraete) {
        try {
            rufe("konfigurieren", Kern.args(new JSONObject().put("serverUrl", watchparty.serverUrl())
                .put("abgleich", geraete != null && geraete.hauptEingeschaltet())));
        } catch (Exception fehler) {
            Log.e(TAG, "Freunde nicht eingerichtet", fehler);
        }
    }

    void vordergrund(boolean an) {
        haupt.removeCallbacks(schlafen);
        if (an && !vorn) wache.einrichten();
        vorn = an;
        wache.vorn(an);
        rufe("sichtbar", Kern.args(an));
        if (an) rufe("wach", Kern.args(true, wache.gemeldetBis()));
        else haupt.postDelayed(schlafen, SCHLAF_MS);
    }

    void beenden() {
        vorn = false;
        FreundeWache.mitschauAntwort = null;
        wache.kernVerbunden(false);
        wache.vorn(false);
        haupt.removeCallbacksAndMessages(null);
    }

    JSONObject stand() {
        return stand;
    }

    boolean an() {
        return stand.optBoolean("gewollt");
    }

    /** Wie viel gerade auf eine Antwort wartet: Fragen, Einladungen, Anfragen und Ungelesenes. */
    int offenes() {
        int summe = 0;
        for (String feld : new String[]{"fragen", "einladungen", "anfragen"}) {
            JSONArray liste = stand.optJSONArray(feld);
            summe += liste == null ? 0 : liste.length();
        }
        JSONArray freunde = stand.optJSONArray("freunde");
        for (int i = 0; freunde != null && i < freunde.length(); i += 1) {
            summe += freunde.optJSONObject(i) == null ? 0 : freunde.optJSONObject(i).optInt("ungelesen");
        }
        return summe;
    }

    // --- Was hier geschaut wird -----------------------------------------------------

    /** Mediathek und Verlauf fuer den Vergleich - nur wenn jemand Freunde benutzt. */
    void datenSpaeter() {
        haupt.removeCallbacks(datenSenden);
        haupt.postDelayed(datenSenden, DATEN_MS);
    }

    private void datenJetzt() {
        if (an()) rufe("daten", Kern.args(umgebung.favoriten(), umgebung.sitzungen()));
    }

    /** Der Player meldet sich im Sekundentakt; an den Kern geht nur ein anderer Titel. */
    void spielt(JSONObject titel, double stelle, boolean steht) {
        laeuft = titel;
        try {
            playerStand = new JSONObject().put("stelle", stelle).put("steht", steht).put("url", titel.optString("url"));
        } catch (Exception ignoriert) { }
        String jetzt = titel.toString();
        if (jetzt.equals(gemeldet)) return;
        gemeldet = jetzt;
        rufe("spielt", Kern.args(titel));
    }

    void spieltNichts() {
        laeuft = null;
        playerStand = null;
        if (gemeldet.isEmpty()) return;
        gemeldet = "";
        rufe("spielt", Kern.args(JSONObject.NULL));
        datenSpaeter();
    }

    // --- Auftraege ----------------------------------------------------------------------

    /** @param fertig bekommt {@code {ok, text}} - nie {@code null} */
    void auftrag(String was, JSONArray werte, Consumer<JSONObject> fertig) {
        kern.rufe("freunde-bruecke.auftrag", Kern.args(was, werte), (wert, fehler) -> {
            JSONObject antwort = fehler == null ? Profile.parsen(wert) : new JSONObject();
            if (antwort.optBoolean("ok") && ("schalten".equals(was) || "vergleichen".equals(was))) datenSpaeter();
            fertig.accept(antwort);
        });
    }

    /** Aus einer Benachrichtigung: die App geht gerade erst auf, der Kern vielleicht auch. */
    void auftragSobaldBereit(String was, JSONArray werte, Consumer<JSONObject> fertig) {
        kern.wennBereit(() -> auftrag(was, werte, fertig));
    }

    /** Der Auftrag hinter einer angetippten Benachrichtigung, oder {@code null}. */
    void einloesen(String kennung, Consumer<JSONObject> fertig) {
        wache.einloesen(kennung, auftrag -> haupt.post(() -> fertig.accept(auftrag)));
    }

    void seite(String id, Consumer<JSONObject> fertig) {
        kern.rufe("freunde-bruecke.seite", Kern.args(id), (wert, fehler) ->
            fertig.accept(fehler != null || wert == null || "null".equals(wert) ? null : Profile.parsen(wert)));
    }

    void rangliste(Consumer<JSONArray> fertig) {
        kern.rufe("freunde-bruecke.rangliste", (wert, fehler) -> {
            JSONArray liste = new JSONArray();
            try {
                if (fehler == null) liste = new JSONArray(wert);
            } catch (Exception leer) {
                Log.w(TAG, "Rangliste unlesbar");
            }
            fertig.accept(liste);
        });
    }

    // --- Vom Kern -------------------------------------------------------------------------

    /** @return ob das Ereignis hierher gehoerte. Nachrichten stehen nie im Protokoll. */
    boolean ereignis(String name, String nutzlast) {
        if (name == null || !name.startsWith("freunde:")) return false;
        JSONObject wert = Profile.parsen(nutzlast);
        switch (name) {
            case "freunde:stand": {
                boolean vorher = an();
                stand = wert;
                if (!vorher && an()) datenSpaeter();
                wache.kernVerbunden(an() && stand.optBoolean("verbunden"));
                umgebung.standGeaendert();
                break;
            }
            case "freunde:datei":
                schreiben(wert.optString("text"));
                break;
            case "freunde:melden":
                if (wert.optString("frage").isEmpty()) {
                    if (unsichtbar() && wache.art() != FreundeWache.AUS) wache.vomKern(wert.optString("text"), wert);
                    else umgebung.sagen(wert.optString("text"), wert.optString("freund"));
                } else {
                    umgebung.mitschauFrage(wert.optString("frage"), wert.optString("text"));
                    if (unsichtbar()) wache.mitschauFrage(wert.optString("frage"), wert.optString("text"));
                }
                break;
            case "freunde:frageweg":
                umgebung.mitschauFrageWeg(wert.optString("id"));
                wache.mitschauFrageWeg(wert.optString("id"));
                break;
            case "freunde:wache":
                wache.angaben(wert);
                break;
            case "freunde:termin":
                if (unsichtbar() && wache.art() != FreundeWache.AUS) wache.erinnerung(wert);
                else umgebung.terminErinnern(wert);
                break;
            case "freunde:raeume": {
                Set<String> codes = new HashSet<>();
                JSONArray liste = wert.optJSONArray("codes");
                for (int i = 0; liste != null && i < liste.length(); i += 1) codes.add(liste.optString(i));
                watchparty.setzeFreundeRaeume(codes);
                break;
            }
            case "freunde:tun":
                tun(wert);
                break;
            default:
                Log.w(TAG, "Unbekanntes Freunde-Ereignis: " + name);
        }
        return true;
    }

    private void tun(JSONObject wunsch) {
        int nr = wunsch.optInt("nr");
        String raum = wunsch.optString("raum");
        String key = wunsch.optString("key");
        try {
            switch (wunsch.optString("was")) {
                case "lage":
                    getan(nr, lage(), "");
                    break;
                case "anbieter":
                    getan(nr, new JSONObject().put("da", umgebung.anbieterDa(wunsch.optString("url"))), "");
                    break;
                case "raumDazu":
                    watchparty.setzeEingeschaltet(true);
                    watchparty.raumHinzufuegen(raum, (wert, fehler) -> getan(nr, null, fehler));
                    break;
                case "mitspielen":
                    mitschauen.inRunde(key, raum, wunsch.optString("url"), (wert, fehler) -> getan(nr, null, fehler));
                    break;
                case "oeffnen":
                    // Erst den Eintrag der Runde, sonst faende der Player den privaten derselben Serie.
                    watchparty.raumEintragSichern(key, raum, id -> {
                        umgebung.titelOeffnen(key, raum);
                        getan(nr, null, "");
                    });
                    break;
                default:
                    getan(nr, null, "Das kann diese Fassung nicht.");
            }
        } catch (Exception fehler) {
            Log.e(TAG, "Freunde: " + wunsch.optString("was"), fehler);
            getan(nr, null, "Das ging gerade nicht.");
        }
    }

    private JSONObject lage() throws Exception {
        JSONObject lage = new JSONObject();
        String raum = mitschauen.aktiverRaum();
        if (laeuft == null || raum.isEmpty()) return lage;
        lage.put("raum", raum).put("key", mitschauen.aktiverSchluessel());
        if (playerStand != null) {
            lage.put("bereit", true).put("steht", playerStand.optBoolean("steht"))
                .put("stelle", playerStand.optDouble("stelle", 0)).put("url", playerStand.optString("url"));
        }
        return lage;
    }

    private void getan(int nr, JSONObject wert, String fehler) {
        rufe("getan", Kern.args(nr, wert == null ? new JSONObject() : wert, fehler == null ? "" : fehler));
    }

    private void rufe(String was, JSONArray werte) {
        kern.wennBereit(() -> kern.rufe("freunde-bruecke." + was, werte, (wert, fehler) -> {
            if (fehler != null) Log.w(TAG, "Freunde " + was + ": " + fehler);
        }));
    }

    // --- Die Datei des Profils: Verlauf, Karten, Zaehler --------------------------------------

    private String lesen() {
        File datei = new File(Profile.ordner(context), DATEI);
        if (!datei.isFile()) return "";
        try {
            return new String(Files.readAllBytes(datei.toPath()), StandardCharsets.UTF_8);
        } catch (Exception fehler) {
            Log.e(TAG, "Freunde unlesbar", fehler);
            return "";
        }
    }

    private void schreiben(String text) {
        File ziel = new File(Profile.ordner(context), DATEI);
        File zwischen = new File(ziel.getPath() + ".neu");
        try {
            try (FileOutputStream strom = new FileOutputStream(zwischen)) {
                strom.write(text.getBytes(StandardCharsets.UTF_8));
                strom.getFD().sync();
            }
            if (!zwischen.renameTo(ziel) && !(ziel.delete() && zwischen.renameTo(ziel))) Log.e(TAG, "Freunde nicht ersetzt");
        } catch (Exception fehler) {
            Log.e(TAG, "Freunde nicht gespeichert", fehler);
        }
    }
}
