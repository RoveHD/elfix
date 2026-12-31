package local.elflix.android;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/**
 * Der Draht zwischen der App und den Profilregeln im Kern
 * ({@code profil-bruecke.js}): wer davorsitzt, ob ein Titel aufgehen darf und
 * wann Schluss ist. Entschieden wird im Kern, hier wird nur gefragt.
 */
final class ProfilSteuerung {
    private static final String TAG = CrashReporter.TAG;
    private static final long ZEIT_TAKT_MS = 20_000;
    private static final int[] WARNSTUFEN = {1, 5, 10};

    interface Umgebung {
        /** Die Sitzungen dieses Profils - fuer das Zeitlimit. */
        JSONArray sitzungen();
        /** Laeuft oder steht gerade etwas zum Anschauen offen? */
        boolean schaut();
        /** Player und Anbieterseite schliessen und zur Startseite. */
        void schliessen();
        /** Ein Satz fuer den Bildschirm. */
        void sagen(String text);
        /** Name, Liste oder Sperre haben sich geaendert. */
        void standGeaendert(boolean aktivesWeg);
        boolean fernseher();
    }

    private final Context context;
    private final Kern kern;
    private final Umgebung umgebung;
    private final Handler haupt = new Handler(Looper.getMainLooper());
    private final Runnable zeitTakt = this::zeitPruefen;

    private JSONObject stand;
    private boolean gesperrt;
    /** Was aufgehen sollte, waehrend noch niemand feststand - der letzte Wunsch gilt. */
    private Runnable wartend;
    private String freigabe = "";
    private int anfrage;
    private int gewarnt = Integer.MAX_VALUE;

    ProfilSteuerung(Context context, Kern kern, Umgebung umgebung) {
        this.context = context;
        this.kern = kern;
        this.umgebung = umgebung;
        this.gesperrt = Profile.erstFragen(context);
    }

    /** Als Erstes im Kern: die Vorschlaege fragen dort schon nach dem Kinderprofil. */
    void starten() {
        kern.wennBereit(() -> {
            try {
                JSONObject vorgaben = Profile.fuerKern(context)
                    .put("fernseher", umgebung.fernseher())
                    .put("name", context.getSharedPreferences("elflix_watchparty", Context.MODE_PRIVATE).getString("deviceName", ""));
                kern.rufe("profil-bruecke.starten", Kern.args(vorgaben), (wert, fehler) -> {
                    if (fehler != null) {
                        Log.e(TAG, "Profile nicht gestartet: " + fehler);
                        return;
                    }
                    standSetzen(wert, false);
                });
            } catch (Exception fehler) {
                Log.e(TAG, "Profile nicht gestartet", fehler);
            }
        });
        haupt.postDelayed(zeitTakt, ZEIT_TAKT_MS);
    }

    void beenden() {
        haupt.removeCallbacks(zeitTakt);
    }

    /** Den Raum der Profilliste einrichten - bei jeder Aenderung an Schluessel oder Server. */
    void abgleichen(Geraete geraete, Watchparty watchparty) {
        if (geraete == null || watchparty == null) return;
        kern.wennBereit(() -> {
            try {
                kern.rufe("profil-bruecke.konfigurieren", Kern.args(watchparty.hauptKennung()
                    .put("enabled", geraete.hauptEingeschaltet())
                    .put("schluessel", geraete.hauptSchluessel())
                    .put("geraetTyp", geraete.typ())), (wert, fehler) -> {
                        if (fehler != null) Log.w(TAG, "Profilliste nicht abgeglichen: " + fehler);
                    });
            } catch (Exception fehler) {
                Log.e(TAG, "Profilliste nicht abgeglichen", fehler);
            }
        });
    }

    /** Dieses Geraet hat einen anderen Schluessel bekommen: was dort steht, geht vor. */
    void neuerSchluessel() {
        kern.rufe("profil-bruecke.hauptNachgeben", (wert, fehler) -> { });
    }

    /** @return ob das Ereignis hierher gehoerte. Die Nutzlast traegt Schluessel und kommt nie ins Protokoll. */
    boolean ereignis(String name, String nutzlast) {
        if (name == null || !name.startsWith("profil:")) return false;
        JSONObject wert = Profile.parsen(nutzlast);
        switch (name) {
            case "profil:datei":
                Profile.dateiSchreiben(context, wert.optString("pfad"), wert.optString("text"));
                break;
            case "profil:ordner":
                Profile.ordnerBewegen(context, wert.optString("von"), wert.optString("nach"));
                break;
            case "profil:stand":
                standSetzen(nutzlast, wert.optBoolean("aktivesWeg"));
                break;
            default:
                Log.w(TAG, "Unbekanntes Profil-Ereignis: " + name);
        }
        return true;
    }

    private void standSetzen(String json, boolean aktivesWeg) {
        if (json == null || "null".equals(json)) return;
        stand = Profile.parsen(json);
        boolean warGesperrt = gesperrt;
        gesperrt = stand.optBoolean("gesperrt");
        umgebung.standGeaendert(aktivesWeg);
        if (warGesperrt && !gesperrt && wartend != null) {
            Runnable jetzt = wartend;
            wartend = null;
            jetzt.run();
        }
    }

    boolean gesperrt() {
        return gesperrt;
    }

    /** {@code null}, solange der Kern noch nicht geantwortet hat. */
    JSONObject stand() {
        return stand;
    }

    JSONObject aktives() {
        JSONArray profile = stand == null ? null : stand.optJSONArray("profile");
        for (int i = 0; profile != null && i < profile.length(); i += 1) {
            JSONObject satz = profile.optJSONObject(i);
            if (satz != null && satz.optBoolean("aktiv")) return satz;
        }
        return null;
    }

    int anzahl() {
        JSONArray profile = stand == null ? null : stand.optJSONArray("profile");
        return profile == null ? 1 : profile.length();
    }

    /**
     * Einen Auftrag an den Kern.
     *
     * @param fertig bekommt {@code {ok, text, pinVon, neustart, ...}} - nie {@code null}
     */
    void auftrag(String was, JSONArray werte, Consumer<JSONObject> fertig) {
        kern.rufe("profil-bruecke." + was, werte, (wert, fehler) -> {
            JSONObject antwort = fehler == null ? Profile.parsen(wert) : new JSONObject();
            if (antwort.optJSONObject("stand") != null) standSetzen(antwort.optJSONObject("stand").toString(), false);
            fertig.accept(antwort);
        });
    }

    // --- Darf das aufgehen? -------------------------------------------------------

    /**
     * Das Tor vor jeder Seite und jeder Folge.
     *
     * @return ob der Aufrufer jetzt aufhoeren soll. Ist der Titel erlaubt, laeuft
     *         {@code weiter} gleich danach von selbst.
     */
    boolean aufhalten(Provider provider, String url, Runnable weiter) {
        if (gesperrt) {
            wartend = weiter;
            return true;
        }
        if (!Profile.geschuetzt(context)) return false;
        String marke = (provider == null ? "" : provider.id) + "|" + url;
        if (marke.equals(freigabe)) {
            freigabe = "";
            return false;
        }
        pruefen(provider, url, () -> {
            freigabe = marke;
            weiter.run();
        }, umgebung::schliessen);
        return true;
    }

    /** Im Kinderprofil auch jeder Schritt auf der Anbieterseite selbst; ein Nein laesst sie stehen. */
    void pruefen(Provider provider, String url, Runnable erlaubt, Runnable verboten) {
        int nummer = ++anfrage;
        kern.wennBereit(() -> kern.rufe("profil-bruecke.verboten",
            Kern.args(provider == null ? "" : provider.id, url, heute()), (wert, fehler) -> {
                // Inzwischen etwas anderes gewaehlt: das Alte geht nicht mehr auf.
                if (nummer != anfrage) return;
                String grund = fehler != null ? "Das ließ sich gerade nicht prüfen." : Kern.text(wert);
                if (!grund.isEmpty()) {
                    verboten.run();
                    umgebung.sagen(grund);
                    return;
                }
                erlaubt.run();
            }));
    }

    /**
     * Suchtreffer fuer ein Kinderprofil. Laeuft im Such-Faden und wartet dort;
     * ohne Antwort bleibt nichts uebrig statt alles.
     *
     * @return die erlaubten Adressen, oder {@code null}, wenn nichts zu filtern ist
     */
    Set<String> sucheFiltern(List<String[]> treffer) {
        if (!Profile.kinderprofil(context)) return null;
        Set<String> erlaubt = new HashSet<>();
        JSONArray liste = new JSONArray();
        for (String[] paar : treffer) liste.put(new JSONObject(java.util.Map.of("provider", paar[0], "url", paar[1])));
        CountDownLatch da = new CountDownLatch(1);
        JSONArray[] antwort = new JSONArray[1];
        haupt.post(() -> kern.rufe("profil-bruecke.sucheFiltern", Kern.args(liste), (wert, fehler) -> {
            try {
                if (fehler == null) antwort[0] = new JSONArray(wert);
            } catch (Exception unlesbar) {
                Log.w(TAG, "Suche nicht gefiltert: " + unlesbar);
            }
            da.countDown();
        }));
        try {
            if (!da.await(25, TimeUnit.SECONDS)) return erlaubt;
        } catch (InterruptedException abgebrochen) {
            Thread.currentThread().interrupt();
            return erlaubt;
        }
        for (int i = 0; antwort[0] != null && i < antwort[0].length(); i += 1) erlaubt.add(antwort[0].optString(i));
        return erlaubt;
    }

    // --- Zeitlimit ------------------------------------------------------------------

    JSONArray heute() {
        return Profile.vonHeute(umgebung.sitzungen(), System.currentTimeMillis());
    }

    private void zeitPruefen() {
        haupt.removeCallbacks(zeitTakt);
        haupt.postDelayed(zeitTakt, ZEIT_TAKT_MS);
        if (gesperrt || !kern.istBereit() || !Profile.geschuetzt(context) || !umgebung.schaut()) return;
        kern.rufe("profil-bruecke.zeit", Kern.args(heute()), (wert, fehler) -> {
            if (fehler != null || !umgebung.schaut()) return;
            JSONObject lage = Profile.parsen(wert);
            if (lage.isNull("rest")) {
                gewarnt = Integer.MAX_VALUE;
                return;
            }
            int rest = lage.optInt("rest");
            if (!lage.optBoolean("frei", true)) {
                umgebung.schliessen();
                umgebung.sagen(lage.optString("grund"));
                return;
            }
            int stufe = stufe(rest);
            if (stufe < gewarnt) umgebung.sagen("Noch " + rest + (rest == 1 ? " Minute." : " Minuten."));
            gewarnt = stufe;
        });
    }

    static int stufe(int rest) {
        for (int stufe : WARNSTUFEN) if (rest <= stufe) return stufe;
        return Integer.MAX_VALUE;
    }
}
