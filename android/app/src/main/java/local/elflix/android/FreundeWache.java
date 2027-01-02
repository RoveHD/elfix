package local.elflix.android;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Calendar;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

/**
 * Sagt Bescheid, wenn Freunde etwas wollen und ELFIX nicht offen ist (2.1.2027).
 *
 * <p>Der Kern lebt in einem WebView und damit nur, solange die App da ist. Was
 * danach noch noetig ist, steht hier in Java: eine stille Leitung zum Relay -
 * sie macht niemanden "online" -, das Oeffnen der Nachrichten, die Benachrichtigung
 * mit ihren Knoepfen und der Wecker fuer Verabredungen. Alle Regeln bleiben im
 * Kern; er legt in {@link #angaben} ab, was dafuer gebraucht wird, und gleicht
 * beim naechsten Oeffnen alles wieder ab.
 *
 * <p>Zwei Gangarten: alle 15 Minuten nachsehen ({@link FreundeWacheJob}) oder
 * dauernd lauschen ({@link FreundeWacheDienst}). Ohne Googles Push-Dienst geht
 * "sofort" nur mit einer offenen Leitung, und die verlangt Android sichtbar.
 *
 * <p>Alles hier laeuft auf einem eigenen Faden.
 */
final class FreundeWache {
    static final int AUS = 0;
    static final int RUHIG = 1;
    static final int SOFORT = 2;

    static final String AKTION_ANTWORT = "local.elflix.android.FREUNDE_ANTWORT";
    static final String AKTION_WECKER = "local.elflix.android.FREUNDE_WECKER";
    static final String AKTION_OEFFNEN = "local.elflix.android.FREUNDE_OEFFNEN";
    static final String KENNUNG = "kennung";
    static final int DIENST_ID = 811;

    private static final String TAG = CrashReporter.TAG;
    private static final String DATEI = "freunde-wache.json";
    private static final String KANAL_POST = "elfix-freunde";
    private static final String KANAL_TERMIN = "elfix-verabredungen";
    private static final String KANAL_DIENST = "elfix-freunde-wache";
    private static final int JOB_ID = 812;
    private static final long JOB_MS = 15 * 60_000L;
    private static final long BALD_MS = 15 * 60_000L;
    /** So lange nach dem Zeitpunkt sagt der Wecker noch Bescheid (Handy war aus). */
    private static final long SPAET_MS = 10 * 60_000L;
    private static final long NACHLAUF_MS = 2_500;
    private static final long AUFTRAG_MS = 9_000;
    private static final long EINLADUNG_MS = 30 * 60_000L;
    private static final int NEU_MAX_MS = 5 * 60_000;

    private static FreundeWache eine;

    private final Context context;
    private final SharedPreferences wahl;
    private final Handler faden;
    private final OkHttpClient netz = new OkHttpClient.Builder().connectTimeout(12, TimeUnit.SECONDS)
        // Merkt eine tote Leitung (WLAN weg, Mobilfunk da), wenn das Geraet ohnehin wach ist.
        .pingInterval(9, TimeUnit.MINUTES).build();

    /** Die Angaben des Kerns und was die Wache selbst dazu vermerkt hat. */
    private JSONObject akte;
    private WebSocket leitung;
    private boolean angemeldet;
    private int versuche;
    private int nummer;
    private boolean dienst;
    /** Die App liegt vorn oder der Kern haelt selbst die Leitung. */
    private boolean appVorn;
    private boolean kernDa;
    private boolean kurz;
    private final List<Runnable> danach = new ArrayList<>();
    private final ArrayDeque<Sendung> ausgang = new ArrayDeque<>();
    private volatile long gemeldetBis;
    private final Runnable neuVersuchen = this::lauschen;
    private final Runnable kurzEnde = this::kurzFertig;

    private static final class Sendung {
        final JSONObject satz;
        final BiConsumer<Boolean, String> fertig;
        int nr;

        Sendung(JSONObject satz, BiConsumer<Boolean, String> fertig) {
            this.satz = satz;
            this.fertig = fertig;
        }
    }

    static synchronized FreundeWache von(Context context) {
        if (eine == null) eine = new FreundeWache(context.getApplicationContext());
        return eine;
    }

    private FreundeWache(Context context) {
        this.context = context;
        wahl = context.getSharedPreferences("elflix_freunde_wache", Context.MODE_PRIVATE);
        HandlerThread thread = new HandlerThread("elfix-freunde-wache");
        thread.start();
        faden = new Handler(thread.getLooper());
        akte = lesen();
        gemeldetBis = akte.optLong("seit");
    }

    // --- Was gewaehlt ist -------------------------------------------------------------

    int art() {
        return wahl.getInt("art", AUS);
    }

    /** Hat jemand die Frage schon beantwortet? Sonst darf die App sie einmal stellen. */
    boolean gefragt() {
        return wahl.contains("art");
    }

    void artSetzen(int art) {
        wahl.edit().putInt("art", art).apply();
        if (art == AUS) {
            faden.post(() -> {
                akte = new JSONObject();
                schreiben();
                allesWeg();
            });
        }
        einrichten();
    }

    /** Auftrag und Dienst passend zur Wahl - beim Start der App, nach dem Hochfahren, nach einem Update. */
    void einrichten() {
        int art = art();
        JobScheduler planer = context.getSystemService(JobScheduler.class);
        if (planer != null) {
            if (art == AUS) planer.cancel(JOB_ID);
            else if (planer.getPendingJob(JOB_ID) == null) {
                planer.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(context, FreundeWacheJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(JOB_MS).setPersisted(true).build());
            }
        }
        Intent absicht = new Intent(context, FreundeWacheDienst.class);
        try {
            if (art == SOFORT) context.startForegroundService(absicht);
            else context.stopService(absicht);
        } catch (RuntimeException verwehrt) {
            // Aus dem Hintergrund nicht erlaubt: beim naechsten Oeffnen, bis dahin der Auftrag.
            Log.i(TAG, "Freunde-Dienst gerade nicht erlaubt");
        }
        faden.post(this::weckerStellen);
    }

    // --- Von der App -------------------------------------------------------------------

    /** Bis zu welcher Nachricht hier schon Bescheid gesagt wurde. */
    long gemeldetBis() {
        return gemeldetBis;
    }

    void vorn(boolean an) {
        faden.post(() -> {
            appVorn = an;
            if (an) wegMit("freund:", null);
            abwaegen();
        });
    }

    /** Haelt der Kern gerade selbst eine Leitung? Dann braucht es hier keine zweite. */
    void kernVerbunden(boolean an) {
        faden.post(() -> {
            if (kernDa == an) return;
            kernDa = an;
            abwaegen();
        });
    }

    void angaben(JSONObject neu) {
        faden.post(() -> {
            if (neu.optBoolean("aus") || art() == AUS) {
                akte = new JSONObject();
                allesWeg();
            } else {
                try {
                    boolean selbes = neu.optString("nachweis").equals(akte.optString("nachweis"));
                    if (selbes) {
                        neu.put("seit", Math.max(neu.optLong("seit"), akte.optLong("seit")));
                        neu.put("erinnert", akte.optJSONObject("erinnert"));
                        neu.put("auftraege", akte.optJSONObject("auftraege"));
                    } else {
                        // Ein anderes Profil: was das vorige betrifft, geht hier niemanden mehr etwas an.
                        allesWeg();
                        leitungZu();
                    }
                    neu.put("bekannt", neu.optJSONArray("anfragen"));
                } catch (JSONException unmoeglich) {
                    return;
                }
                akte = neu;
                gemeldetBis = akte.optLong("seit");
                aufraeumen();
            }
            schreiben();
            weckerStellen();
            abwaegen();
        });
    }

    /** Was im Kern schon erledigt ist, steht nicht laenger in der Leiste. */
    private void aufraeumen() {
        List<String> offen = new ArrayList<>();
        for (JSONObject t : FreundeAnsicht.liste(akte, "termine")) offen.add("termin:" + t.optString("id") + (t.isNull("ich") ? "?" : ""));
        for (StatusBarNotification da : aktive()) {
            String marke = da.getTag() == null ? "" : da.getTag();
            if (marke.startsWith("termin:") && !offen.contains(marke) && !offen.contains(marke + "?")) weg(marke);
            // Beantwortet, und die Erinnerung ist noch nicht dran.
            else if (marke.startsWith("termin:") && offen.contains(marke) && "frage".equals(da.getNotification().getGroup())) weg(marke);
            else if (marke.startsWith("anfrage:") && !enthaelt(akte.optJSONArray("anfragen"), marke.substring(8))) weg(marke);
        }
    }

    // --- Dienst und Auftrag ---------------------------------------------------------------

    void dienstLaeuft(boolean an) {
        faden.post(() -> {
            dienst = an;
            abwaegen();
        });
    }

    /** Einmal nachsehen. {@code fertig} kommt immer. */
    void einmal(Runnable fertig) {
        faden.post(() -> {
            if (fertig != null) danach.add(fertig);
            if (ruht() || art() == AUS || akte.optString("url").isEmpty()) {
                kurzFertig();
                return;
            }
            if (leitung != null && angemeldet) {
                kurzFertig();
                return;
            }
            kurz = true;
            faden.removeCallbacks(kurzEnde);
            faden.postDelayed(kurzEnde, 25_000);
            lauschen();
        });
    }

    private void kurzFertig() {
        kurz = false;
        faden.removeCallbacks(kurzEnde);
        List<Runnable> alle = new ArrayList<>(danach);
        danach.clear();
        abwaegen();
        for (Runnable einer : alle) einer.run();
    }

    // --- Die Leitung -------------------------------------------------------------------------

    private boolean ruht() {
        return appVorn || kernDa;
    }

    /** Wird die Leitung gebraucht? */
    private boolean noetig() {
        return !ausgang.isEmpty() || !ruht() && art() != AUS && (kurz || dienst);
    }

    private void abwaegen() {
        if (noetig()) lauschen();
        else leitungZu();
    }

    private void leitungZu() {
        faden.removeCallbacks(neuVersuchen);
        versuche = 0;
        angemeldet = false;
        WebSocket alt = leitung;
        leitung = null;
        if (alt != null) alt.close(1000, null);
    }

    /** Ein neues Netz: nicht erst die lange Wartezeit absitzen. */
    void netzDa() {
        faden.post(() -> {
            versuche = 0;
            if (leitung == null && noetig()) lauschen();
        });
    }

    private void lauschen() {
        faden.removeCallbacks(neuVersuchen);
        String url = akte.optString("url");
        if (leitung != null || !noetig() || url.isEmpty()) return;
        angemeldet = false;
        Request anfrage;
        try {
            anfrage = new Request.Builder().url(url).build();
        } catch (IllegalArgumentException unsinn) {
            return;
        }
        leitung = netz.newWebSocket(anfrage, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket ws, Response antwort) {
                faden.post(() -> {
                    if (ws != leitung) return;
                    try {
                        ws.send(new JSONObject().put("type", "frhello").put("still", true).put("nachweis", akte.optString("nachweis"))
                            .put("seit", akte.optLong("seit")).toString());
                    } catch (JSONException unmoeglich) { }
                });
            }

            @Override
            public void onMessage(WebSocket ws, String text) {
                faden.post(() -> {
                    if (ws != leitung) return;
                    try {
                        empfangen(new JSONObject(text));
                    } catch (Exception unlesbar) {
                        Log.w(TAG, "Freunde-Wache: unlesbare Nachricht");
                    }
                });
            }

            @Override
            public void onClosing(WebSocket ws, int code, String grund) {
                ws.close(1000, null);
                faden.post(() -> abgerissen(ws));
            }

            @Override
            public void onFailure(WebSocket ws, Throwable fehler, Response antwort) {
                faden.post(() -> abgerissen(ws));
            }
        });
    }

    private void abgerissen(WebSocket ws) {
        if (ws != leitung) return;
        leitung = null;
        angemeldet = false;
        for (Sendung s : ausgang) s.nr = 0;
        if (!noetig()) return;
        versuche += 1;
        faden.postDelayed(neuVersuchen, ausgang.isEmpty() ? Math.min(NEU_MAX_MS, 3_000L << Math.min(versuche, 8)) : 1_500);
    }

    private void empfangen(JSONObject n) throws JSONException {
        switch (n.optString("type")) {
            case "frstate": {
                angemeldet = true;
                versuche = 0;
                JSONObject ich = n.optJSONObject("ich");
                akte.put("ruhe", ich != null && "stoeren".equals(ich.optString("status")));
                for (JSONObject p : FreundeAnsicht.liste(n, "anfragen")) anfrage(p);
                schreiben();
                hinaus();
                // Die Post folgt gleich danach.
                if (kurz) {
                    faden.removeCallbacks(kurzEnde);
                    faden.postDelayed(kurzEnde, NACHLAUF_MS);
                }
                break;
            }
            case "frpost":
                for (JSONObject eintrag : FreundeAnsicht.liste(n, "eintraege")) post(eintrag);
                schreiben();
                weckerStellen();
                break;
            case "frhinweis":
                hinweis(n);
                break;
            case "frantwort":
                beantwortet(n.optInt("nr"), n.optBoolean("ok"), n.optString("text"));
                break;
            case "frgeloescht":
                akte = new JSONObject();
                schreiben();
                allesWeg();
                leitungZu();
                break;
            case "frfehler":
                // Das Relay kennt das Profil nicht oder ist voll: spaeter noch einmal.
                leitungZu();
                if (kurz) kurzFertig();
                break;
            default:
        }
    }

    // --- Hinausschicken ------------------------------------------------------------------------

    private void schicken(JSONObject satz, BiConsumer<Boolean, String> fertig) {
        Sendung sendung = new Sendung(satz, fertig);
        ausgang.add(sendung);
        faden.postDelayed(() -> {
            if (ausgang.remove(sendung)) {
                fertig.accept(false, "");
                abwaegen();
            }
        }, AUFTRAG_MS);
        if (angemeldet) hinaus();
        else lauschen();
    }

    private void hinaus() {
        for (Sendung s : ausgang) {
            if (s.nr != 0 || leitung == null) continue;
            s.nr = ++nummer;
            try {
                leitung.send(s.satz.put("nr", s.nr).toString());
            } catch (JSONException unmoeglich) { }
        }
    }

    private void beantwortet(int nr, boolean ok, String text) {
        for (Iterator<Sendung> lauf = ausgang.iterator(); lauf.hasNext(); ) {
            Sendung s = lauf.next();
            if (s.nr != nr) continue;
            lauf.remove();
            s.fertig.accept(ok, text);
            break;
        }
        abwaegen();
    }

    // --- Was ankommt -------------------------------------------------------------------------------

    private void post(JSONObject eintrag) throws JSONException {
        long nr = eintrag.optLong("nr");
        if (nr <= akte.optLong("seit")) return;
        akte.put("seit", nr);
        gemeldetBis = nr;
        String id = eintrag.optString("id");
        boolean eigen = eintrag.optBoolean("eigen");
        JSONObject freunde = akte.optJSONObject("freunde");
        JSONObject freund = freunde == null ? null : freunde.optJSONObject(id);
        if (akte.optBoolean("diskret") || freund == null || freund.optString("k").isEmpty()) {
            if (!eigen) melden("freund:" + id, "ELFIX", "Etwas Neues von deinen Freunden", "chat", new JSONObject().put("was", "chat").put("freund", id), KANAL_POST);
            return;
        }
        JSONObject n = oeffnen(freund.optString("k"), eigen ? akte.optString("pub") : freund.optString("pub"), eintrag.optString("blob"));
        if (n == null) return;
        String name = freund.optString("name");
        String art = n.optString("art");
        if ("termin".equals(art)) {
            long wann = n.optLong("wann");
            if (wann < System.currentTimeMillis()) return;
            String was = was(n);
            JSONObject t = new JSONObject().put("id", n.optString("id")).put("freund", id).put("name", name).put("was", was).put("wann", wann)
                .put("ich", eigen ? true : JSONObject.NULL).put("er", eigen ? JSONObject.NULL : true);
            JSONArray termine = akte.optJSONArray("termine");
            if (termine == null) akte.put("termine", termine = new JSONArray());
            if (termin(t.optString("id")) == null) termine.put(t);
            if (!eigen) terminFrage(t);
            return;
        }
        if ("terminantwort".equals(art)) {
            JSONObject t = termin(n.optString("zu"));
            if (t == null) return;
            t.put(eigen ? "ich" : "er", n.optBoolean("ja"));
            if (eigen) weg("termin:" + t.optString("id"));
            else melden("termin:" + t.optString("id"), name, (n.optBoolean("ja") ? "Ist dabei: " : "Sagt ab: ") + t.optString("was") + ", " + wannText(t.optLong("wann")),
                "", oeffne(id), KANAL_POST);
            return;
        }
        if (eigen) return;
        String text = "";
        if ("text".equals(art)) text = sauber(n.optString("text"), 400);
        else if ("empfehlung".equals(art)) text = "Empfiehlt dir " + sauber(n.optString("titel"), 120) + (n.optString("text").isEmpty() ? "" : ": " + sauber(n.optString("text"), 200));
        else if ("reaktion".equals(art)) text = "Hat auf " + was(n) + " reagiert";
        else if ("wischen".equals(art)) text = "Was schauen wir? " + (n.optJSONArray("titel") == null ? 0 : n.optJSONArray("titel").length()) + " Vorschläge zum Durchwischen";
        else if ("wischwahl".equals(art)) text = treffer(n);
        if (!text.isEmpty()) melden("freund:" + id, name, text, "chat", oeffne(id), KANAL_POST);
    }

    /** Ein Treffer ist, was beide mit Ja gewischt haben - gemeldet wird nur der neue. */
    private String treffer(JSONObject n) throws JSONException {
        JSONObject runden = akte.optJSONObject("runden");
        JSONObject runde = runden == null ? null : runden.optJSONObject(n.optString("zu"));
        JSONArray ja = n.optJSONArray("ja");
        if (runde == null || ja == null) return "";
        StringBuilder namen = new StringBuilder();
        for (int i = 0; i < ja.length(); i += 1) {
            String nr = String.valueOf(ja.optInt(i, -1));
            if (!enthaelt(runde.optJSONArray("meine"), nr) || enthaelt(runde.optJSONArray("seine"), nr)) continue;
            JSONArray titel = runde.optJSONArray("titel");
            String name = titel == null ? "" : sauber(titel.optString(ja.optInt(i)), 80);
            if (!name.isEmpty()) namen.append(namen.length() == 0 ? "" : ", ").append(name);
        }
        runde.put("seine", ja);
        return namen.length() == 0 ? "" : "Treffer! Ihr mögt beide " + namen;
    }

    private void anfrage(JSONObject p) throws JSONException {
        String id = p.optString("id");
        JSONArray bekannt = akte.optJSONArray("bekannt");
        if (bekannt == null) akte.put("bekannt", bekannt = new JSONArray());
        if (id.isEmpty() || enthaelt(bekannt, id)) return;
        bekannt.put(id);
        anfrageMelden(id, sauber(p.optString("name"), 40));
    }

    private void hinweis(JSONObject n) throws JSONException {
        JSONObject von = n.optJSONObject("von");
        if (von == null) return;
        String id = von.optString("id");
        JSONObject freunde = akte.optJSONObject("freunde");
        JSONObject freund = freunde == null ? null : freunde.optJSONObject(id);
        String name = sauber(freund == null ? von.optString("name") : freund.optString("name"), 40);
        switch (n.optString("art")) {
            case "anfrage":
                anfrage(von);
                schreiben();
                break;
            case "angenommen":
                melden("freund:" + id, akte.optBoolean("diskret") ? "ELFIX" : name, akte.optBoolean("diskret") ? "Etwas Neues von deinen Freunden" : "Hat deine Freundschaftsanfrage angenommen", "", oeffne(id), KANAL_POST);
                break;
            case "einladung":
                einladungMelden(id, name, n.optString("raum"), sauber(n.optString("titel"), 120));
                break;
            default:
        }
    }

    // --- Benachrichtigungen -------------------------------------------------------------------------

    /** Der Kern laeuft, aber niemand sieht die App: seine Meldung kommt hierher statt auf den Bildschirm. */
    void vomKern(String text, JSONObject dazu) {
        // Der Termin selbst kommt einen Augenblick nach der Meldung (angaben).
        faden.postDelayed(() -> {
            if (art() == AUS) return;
            try {
                String id = dazu.optString("freund");
                JSONObject t = termin(dazu.optString("termin"));
                if (!dazu.optString("anfrage").isEmpty()) anfrageMelden(dazu.optString("anfrage"), name(text));
                else if (!dazu.optString("einladung").isEmpty()) einladungMelden(dazu.optString("einladung"), name(text), dazu.optString("raum"), dazu.optString("titel"));
                else if (t != null) terminFrage(t);
                else melden("freund:" + id, "ELFIX", akte.optBoolean("diskret") ? "Etwas Neues von deinen Freunden" : text, "chat", oeffne(id), KANAL_POST);
            } catch (JSONException unmoeglich) { }
        }, dazu.optString("termin").isEmpty() ? 0 : 500);
    }

    /** "Mia moechte ..." - der Name steht in jedem dieser Saetze vorn. */
    private static String name(String text) {
        for (String grenze : new String[]{" möchte ", " lädt "}) if (text.contains(grenze)) return text.substring(0, text.indexOf(grenze));
        return "Jemand";
    }

    /** Jemand moechte mitschauen, waehrend der Film klein laeuft. Beantworten kann das nur die laufende App. */
    void mitschauFrage(String id, String text) {
        faden.post(() -> {
            if (art() == AUS) return;
            try {
                zeigen("mitschauen:" + id, bauen(KANAL_POST, "Zusammen schauen?", akte.optBoolean("diskret") ? "Jemand möchte mitschauen." : text, oeffne(id)).setTimeoutAfter(3 * 60_000L)
                    .addAction(knopf("Annehmen", new JSONObject().put("was", "mitschauen").put("id", id).put("ja", true)))
                    .addAction(knopf("Ablehnen", new JSONObject().put("was", "mitschauen").put("id", id).put("ja", false))));
            } catch (JSONException unmoeglich) { }
        });
    }

    void mitschauFrageWeg(String id) {
        faden.post(() -> weg("mitschauen:" + id));
    }

    private void anfrageMelden(String id, String name) throws JSONException {
        Notification.Builder n = bauen(KANAL_POST, akte.optBoolean("diskret") ? "ELFIX" : name, akte.optBoolean("diskret") ? "Neue Freundschaftsanfrage" : "Möchte mit dir befreundet sein",
            new JSONObject().put("was", "liste"));
        if (!akte.optBoolean("diskret")) {
            n.addAction(knopf("Annehmen", new JSONObject().put("was", "anfrage").put("id", id).put("name", name).put("ja", true)))
                .addAction(knopf("Ablehnen", new JSONObject().put("was", "anfrage").put("id", id).put("name", name).put("ja", false)));
        }
        zeigen("anfrage:" + id, n);
    }

    private void einladungMelden(String id, String name, String raum, String titel) throws JSONException {
        JSONObject auf = new JSONObject().put("was", "einladung").put("id", id).put("raum", raum).put("titel", titel);
        boolean diskret = akte.optBoolean("diskret");
        Notification.Builder n = bauen(KANAL_POST, diskret ? "ELFIX" : name, diskret ? "Einladung zum Mitschauen" : "Lädt dich zur Watchparty ein" + (titel.isEmpty() ? "" : ": " + titel),
            new JSONObject().put("was", "liste")).setTimeoutAfter(EINLADUNG_MS);
        // "Mitschauen" muss die App oeffnen: einen Film startet niemand im Hintergrund.
        if (!diskret) n.addAction(new Notification.Action.Builder(null, "Mitschauen", oeffnenMit(auf)).build());
        zeigen("einladung:" + id, n);
    }

    private void terminFrage(JSONObject t) throws JSONException {
        String id = t.optString("id");
        if (akte.optBoolean("diskret")) {
            melden("freund:" + t.optString("freund"), "ELFIX", "Etwas Neues von deinen Freunden", "", oeffne(t.optString("freund")), KANAL_POST);
            return;
        }
        zeigen("termin:" + id, bauen(KANAL_POST, t.optString("name"), "Will mit dir schauen: " + t.optString("was") + ", " + wannText(t.optLong("wann")), oeffne(t.optString("freund")))
            .setGroup("frage")
            .addAction(knopf("Annehmen", new JSONObject().put("was", "termin").put("id", id).put("ja", true)))
            .addAction(knopf("Ablehnen", new JSONObject().put("was", "termin").put("id", id).put("ja", false))));
    }

    private static JSONObject oeffne(String freund) throws JSONException {
        return new JSONObject().put("was", "chat").put("freund", freund);
    }

    private void melden(String marke, String titel, String text, String art, JSONObject auf, String kanal) {
        StringBuilder alles = new StringBuilder();
        // Mehrere Nachrichten desselben Freundes stehen untereinander in einer Benachrichtigung.
        if ("chat".equals(art) && !akte.optBoolean("diskret")) {
            for (StatusBarNotification da : aktive()) {
                CharSequence vorher = marke.equals(da.getTag()) ? da.getNotification().extras.getCharSequence(Notification.EXTRA_BIG_TEXT) : null;
                if (vorher != null) alles.append(vorher).append('\n');
            }
            while (alles.length() > 1200) alles.delete(0, Math.max(1, alles.indexOf("\n") + 1));
        }
        alles.append(text);
        zeigen(marke, bauen(kanal, titel, text, auf).setStyle(new Notification.BigTextStyle().bigText(alles)));
    }

    private Notification.Builder bauen(String kanal, String titel, String text, JSONObject auf) {
        kanaele();
        return new Notification.Builder(context, kanal).setSmallIcon(R.drawable.ic_nav_freunde).setContentTitle(titel).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(oeffnenMit(auf)).setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setCategory(KANAL_TERMIN.equals(kanal) ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_MESSAGE);
    }

    private void zeigen(String marke, Notification.Builder was) {
        Notification fertig = was.build();
        // "Nicht stoeren" gilt fuer alles ausser der eigenen Verabredung.
        if (akte.optBoolean("ruhe") && !KANAL_TERMIN.equals(fertig.getChannelId())) return;
        try {
            context.getSystemService(NotificationManager.class).notify(marke, 1, fertig);
        } catch (RuntimeException verweigert) {
            Log.w(TAG, "Benachrichtigung nicht gezeigt");
        }
    }

    Notification dienstAnzeige() {
        kanaele();
        return new Notification.Builder(context, KANAL_DIENST).setSmallIcon(R.drawable.ic_nav_freunde).setContentTitle("ELFIX wartet auf Nachrichten")
            .setContentText("Damit Nachrichten deiner Freunde sofort ankommen").setOngoing(true).setShowWhen(false)
            .setContentIntent(PendingIntent.getActivity(context, 813, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build();
    }

    private void kanaele() {
        NotificationManager leiste = context.getSystemService(NotificationManager.class);
        leiste.createNotificationChannel(new NotificationChannel(KANAL_POST, "Freunde", NotificationManager.IMPORTANCE_HIGH));
        leiste.createNotificationChannel(new NotificationChannel(KANAL_TERMIN, "Verabredungen", NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel still = new NotificationChannel(KANAL_DIENST, "Wartet auf Nachrichten", NotificationManager.IMPORTANCE_MIN);
        still.setShowBadge(false);
        leiste.createNotificationChannel(still);
    }

    private StatusBarNotification[] aktive() {
        try {
            return context.getSystemService(NotificationManager.class).getActiveNotifications();
        } catch (RuntimeException fehler) {
            return new StatusBarNotification[0];
        }
    }

    private void weg(String marke) {
        context.getSystemService(NotificationManager.class).cancel(marke, 1);
    }

    private void wegMit(String anfang, String ausser) {
        for (StatusBarNotification da : aktive()) if (da.getTag() != null && da.getTag().startsWith(anfang) && !da.getTag().equals(ausser)) weg(da.getTag());
    }

    private void allesWeg() {
        for (String anfang : new String[]{"freund:", "termin:", "anfrage:", "einladung:", "mitschauen:"}) wegMit(anfang, null);
        weckerStellen();
    }

    // --- Knoepfe ---------------------------------------------------------------------------------------

    /**
     * Was ein Knopf tun soll, steht nicht in der Absicht, sondern unter einer
     * zufaelligen Kennung in der eigenen Ablage. MainActivity ist von aussen
     * erreichbar; ohne Kennung kann dort keine andere App etwas anstossen.
     */
    private String ablegen(JSONObject auftrag) {
        byte[] roh = new byte[16];
        new SecureRandom().nextBytes(roh);
        String kennung = Base64.getUrlEncoder().withoutPadding().encodeToString(roh);
        try {
            JSONObject alle = akte.optJSONObject("auftraege");
            if (alle == null) akte.put("auftraege", alle = new JSONObject());
            while (alle.length() >= 60) {
                String aelteste = null;
                for (Iterator<String> lauf = alle.keys(); lauf.hasNext(); ) {
                    String k = lauf.next();
                    if (aelteste == null || alle.optJSONObject(k).optLong("at") < alle.optJSONObject(aelteste).optLong("at")) aelteste = k;
                }
                alle.remove(aelteste);
            }
            alle.put(kennung, auftrag.put("at", System.currentTimeMillis()));
            schreiben();
        } catch (JSONException unmoeglich) { }
        return kennung;
    }

    private PendingIntent oeffnenMit(JSONObject auftrag) {
        String kennung = ablegen(auftrag);
        return PendingIntent.getActivity(context, kennung.hashCode(), new Intent(context, MainActivity.class).setAction(AKTION_OEFFNEN).putExtra(KENNUNG, kennung)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification.Action knopf(String name, JSONObject auftrag) {
        String kennung = ablegen(auftrag);
        return new Notification.Action.Builder(null, name, PendingIntent.getBroadcast(context, kennung.hashCode(),
            new Intent(context, FreundeEmpfaenger.class).setAction(AKTION_ANTWORT).putExtra(KENNUNG, kennung), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build();
    }

    /** Der Auftrag hinter einer Kennung - genau einmal, oder {@code null}. */
    void einloesen(String kennung, java.util.function.Consumer<JSONObject> fertig) {
        faden.post(() -> {
            JSONObject alle = akte.optJSONObject("auftraege");
            JSONObject auftrag = alle == null || kennung == null ? null : alle.optJSONObject(kennung);
            if (auftrag != null) {
                alle.remove(kennung);
                schreiben();
                if ("einladung".equals(auftrag.optString("was"))) weg("einladung:" + auftrag.optString("id"));
                if ("begonnen".equals(auftrag.optString("was"))) weg("termin:" + auftrag.optString("id"));
            }
            fertig.accept(auftrag);
        });
    }

    /** Was "Mitschauen" bei laufender App beantwortet. Gesetzt, solange sie lebt. */
    static volatile BiConsumer<String, Boolean> mitschauAntwort;

    /** Ein Knopf in der Benachrichtigung. @param fertig kommt immer */
    void antworten(String kennung, Runnable fertig) {
        einloesen(kennung, auftrag -> {
            try {
                if (auftrag == null) {
                    fertig.run();
                    return;
                }
                String id = auftrag.optString("id");
                boolean ja = auftrag.optBoolean("ja");
                switch (auftrag.optString("was")) {
                    case "termin":
                        terminAntworten(id, ja, fertig);
                        break;
                    case "anfrage": {
                        String marke = "anfrage:" + id;
                        String name = auftrag.optString("name");
                        schicken(new JSONObject().put("type", ja ? "frannehmen" : "frweg").put("id", id), (ok, text) -> {
                            ergebnis(marke, name, ok, ja ? "Ihr seid jetzt befreundet" : "", new JSONObject());
                            fertig.run();
                        });
                        break;
                    }
                    case "mitschauen": {
                        weg("mitschauen:" + id);
                        BiConsumer<String, Boolean> app = mitschauAntwort;
                        if (app != null) app.accept(id, ja);
                        fertig.run();
                        break;
                    }
                    default:
                        fertig.run();
                }
            } catch (Exception fehler) {
                Log.e(TAG, "Freunde-Knopf", fehler);
                fertig.run();
            }
        });
    }

    private void terminAntworten(String id, boolean ja, Runnable fertig) throws Exception {
        JSONObject t = termin(id);
        JSONObject freunde = akte.optJSONObject("freunde");
        JSONObject freund = t == null || freunde == null ? null : freunde.optJSONObject(t.optString("freund"));
        String marke = "termin:" + id;
        if (freund == null || freund.optString("k").isEmpty()) {
            ergebnis(marke, "ELFIX", false, "", new JSONObject());
            fertig.run();
            return;
        }
        JSONObject inhalt = new JSONObject().put("id", neueId()).put("art", "terminantwort").put("zu", id).put("ja", ja);
        schicken(new JSONObject().put("type", "frpost").put("id", t.optString("freund")).put("blob", verschliessen(freund.optString("k"), akte.optString("pub"), inhalt)), (ok, text) -> {
            try {
                if (ok) t.put("ich", ja);
                schreiben();
                weckerStellen();
                ergebnis(marke, t.optString("name"), ok, ja ? "Abgemacht: " + t.optString("was") + ", " + wannText(t.optLong("wann")) : "", oeffne(t.optString("freund")));
            } catch (JSONException unmoeglich) { }
            fertig.run();
        });
    }

    /** Aus der Frage wird ihre Antwort; ein Nein verschwindet einfach. */
    private void ergebnis(String marke, String titel, boolean ok, String text, JSONObject auf) {
        if (ok && text.isEmpty()) {
            weg(marke);
            return;
        }
        zeigen(marke, bauen(KANAL_POST, titel, ok ? text : "Das hat nicht geklappt. Tipp hier und antworte in ELFIX.", auf).setOnlyAlertOnce(true).setTimeoutAfter(ok ? 15_000 : 0));
    }

    // --- Verabredungen -------------------------------------------------------------------------------------

    private JSONObject termin(String id) {
        for (JSONObject t : FreundeAnsicht.liste(akte, "termine")) if (!id.isEmpty() && id.equals(t.optString("id"))) return t;
        return null;
    }

    private static boolean abgemacht(JSONObject t) {
        return t.optBoolean("ich") && t.optBoolean("er");
    }

    /** Ein einziger Wecker, immer auf das Naechste. */
    private void weckerStellen() {
        AlarmManager uhr = context.getSystemService(AlarmManager.class);
        if (uhr == null) return;
        PendingIntent wecken = PendingIntent.getBroadcast(context, 814, new Intent(context, FreundeEmpfaenger.class).setAction(AKTION_WECKER), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        long jetzt = System.currentTimeMillis();
        long naechster = Long.MAX_VALUE;
        for (JSONObject t : FreundeAnsicht.liste(akte, "termine")) {
            if (!abgemacht(t)) continue;
            long wann = t.optLong("wann");
            for (long punkt : new long[]{wann - BALD_MS, wann}) if (punkt > jetzt) naechster = Math.min(naechster, punkt);
        }
        if (naechster == Long.MAX_VALUE || art() == AUS) {
            uhr.cancel(wecken);
            return;
        }
        try {
            if (Build.VERSION.SDK_INT < 31 || uhr.canScheduleExactAlarms()) uhr.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, naechster, wecken);
            else uhr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, naechster, wecken);
        } catch (SecurityException verwehrt) {
            uhr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, naechster, wecken);
        }
    }

    /** Der Wecker klingelt, oder das Geraet ist gerade hochgefahren. */
    void wecker(Runnable fertig) {
        faden.post(() -> {
            // Liegt ELFIX vorn, erinnert die App selbst - mit dem Countdown.
            if (!appVorn) erinnern();
            weckerStellen();
            fertig.run();
        });
    }

    private void erinnern() {
        long jetzt = System.currentTimeMillis();
        try {
            JSONObject erinnert = akte.optJSONObject("erinnert");
            JSONObject neu = new JSONObject();
            for (JSONObject t : FreundeAnsicht.liste(akte, "termine")) {
                if (!abgemacht(t)) continue;
                String id = t.optString("id");
                long wann = t.optLong("wann");
                String schon = erinnert == null ? "" : erinnert.optString(id);
                String faellig = jetzt >= wann - 2_000 && jetzt < wann + SPAET_MS ? "jetzt" : jetzt < wann && wann - jetzt <= BALD_MS + 2_000 ? "bald" : "";
                if (!faellig.isEmpty() && !schon.equals(faellig)) erinnerung(t, "jetzt".equals(faellig));
                if (wann + SPAET_MS > jetzt) neu.put(id, faellig.isEmpty() ? schon : faellig);
            }
            akte.put("erinnert", neu);
            schreiben();
        } catch (JSONException unmoeglich) { }
    }

    /** Die laufende App erinnert, aber niemand sieht sie (Bild im Bild). */
    void erinnerung(JSONObject t) {
        faden.post(() -> {
            try {
                erinnerung(t, "jetzt".equals(t.optString("art")));
            } catch (JSONException unmoeglich) { }
        });
    }

    private void erinnerung(JSONObject t, boolean jetzt) throws JSONException {
        boolean diskret = akte.optBoolean("diskret");
        long minuten = Math.max(1, Math.round((t.optLong("wann") - System.currentTimeMillis()) / 60_000.0));
        String text = diskret ? "Du bist verabredet" : t.optString("was") + " mit " + t.optString("name");
        JSONObject auf = new JSONObject().put("was", jetzt ? "begonnen" : "chat").put("freund", t.optString("freund")).put("id", t.optString("id"));
        Notification.Builder n = bauen(KANAL_TERMIN, jetzt ? "Es geht los" : minuten == 1 ? "In einer Minute" : "In " + minuten + " Minuten", text, auf);
        // Von selbst oeffnen darf eine geschlossene App nichts - ein Tipp genuegt.
        if (jetzt) n.addAction(new Notification.Action.Builder(null, "Starten", oeffnenMit(new JSONObject(auf.toString()))).build()).setTimeoutAfter(60 * 60_000L);
        zeigen("termin:" + t.optString("id"), n);
    }

    // --- Kleinteile ----------------------------------------------------------------------------------------------

    private static String was(JSONObject n) {
        return sauber(n.optString("titel"), 120) + (n.optInt("folge") > 0 ? " S" + Math.max(1, n.optInt("staffel")) + " F" + n.optInt("folge") : "");
    }

    /** Dieselben Worte wie im Kern (freunde-plan.js): "Freitag um 20:00". */
    static String wannText(long wann) {
        Calendar heute = Calendar.getInstance();
        for (int feld : new int[]{Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND, Calendar.MILLISECOND}) heute.set(feld, 0);
        Calendar tag = (Calendar) heute.clone();
        tag.setTimeInMillis(wann);
        for (int feld : new int[]{Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND, Calendar.MILLISECOND}) tag.set(feld, 0);
        long abstand = Math.round((tag.getTimeInMillis() - heute.getTimeInMillis()) / 86_400_000.0);
        String name = abstand == 0 ? "heute" : abstand == 1 ? "morgen"
            : new SimpleDateFormat(abstand > 1 && abstand < 7 ? "EEEE" : "d. MMMM", Locale.GERMANY).format(new Date(wann));
        return name + " um " + new SimpleDateFormat("HH:mm", Locale.GERMANY).format(new Date(wann));
    }

    /** Fremder Text: ohne Steuer- und Richtungszeichen, und nicht beliebig lang. */
    static String sauber(String text, int laenge) {
        String rein = text == null ? "" : text.replaceAll("[\\p{Cc}\\p{Cf}&&[^\\u200d]]", " ").trim();
        return rein.length() <= laenge ? rein : rein.substring(0, rein.offsetByCodePoints(0, Math.min(laenge, rein.codePointCount(0, rein.length())))).trim() + "…";
    }

    private static boolean enthaelt(JSONArray liste, String wert) {
        for (int i = 0; liste != null && i < liste.length(); i += 1) if (wert.equals(liste.optString(i))) return true;
        return false;
    }

    private static String neueId() {
        byte[] roh = new byte[8];
        new SecureRandom().nextBytes(roh);
        StringBuilder aus = new StringBuilder();
        for (byte b : roh) aus.append(String.format(Locale.ROOT, "%02x", b));
        return aus.toString();
    }

    /** Gegenstueck zu freunde-post.js: iv (12), Siegel (16), Geheimtext; der Absender ist mitversiegelt. */
    static JSONObject oeffnen(String schluessel, String absender, String blob) {
        try {
            byte[] roh = Base64.getUrlDecoder().decode(blob);
            byte[] geheim = new byte[roh.length - 12];
            System.arraycopy(roh, 28, geheim, 0, roh.length - 28);
            System.arraycopy(roh, 12, geheim, roh.length - 28, 16);
            Cipher chiffre = chiffre(Cipher.DECRYPT_MODE, schluessel, absender, java.util.Arrays.copyOf(roh, 12));
            return new JSONObject(new String(chiffre.doFinal(geheim), StandardCharsets.UTF_8));
        } catch (Exception unlesbar) {
            return null;
        }
    }

    static String verschliessen(String schluessel, String absender, JSONObject inhalt) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        byte[] geheim = chiffre(Cipher.ENCRYPT_MODE, schluessel, absender, iv).doFinal(inhalt.toString().getBytes(StandardCharsets.UTF_8));
        byte[] aus = new byte[12 + geheim.length];
        System.arraycopy(iv, 0, aus, 0, 12);
        System.arraycopy(geheim, geheim.length - 16, aus, 12, 16);
        System.arraycopy(geheim, 0, aus, 28, geheim.length - 16);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(aus);
    }

    private static Cipher chiffre(int richtung, String schluessel, String absender, byte[] iv) throws Exception {
        Cipher chiffre = Cipher.getInstance("AES/GCM/NoPadding");
        chiffre.init(richtung, new SecretKeySpec(Base64.getDecoder().decode(schluessel), "AES"), new GCMParameterSpec(128, iv));
        chiffre.updateAAD(absender.getBytes(StandardCharsets.UTF_8));
        return chiffre;
    }

    /** Nicht in Sicherungen: hier stehen Schluessel. */
    private File datei() {
        return new File(context.getNoBackupFilesDir(), DATEI);
    }

    private JSONObject lesen() {
        try {
            return new JSONObject(new String(Files.readAllBytes(datei().toPath()), StandardCharsets.UTF_8));
        } catch (Exception keine) {
            return new JSONObject();
        }
    }

    private void schreiben() {
        File ziel = datei();
        if (akte.length() == 0) {
            if (ziel.exists() && !ziel.delete()) Log.w(TAG, "Freunde-Wache nicht gelöscht");
            return;
        }
        File neu = new File(ziel.getPath() + ".neu");
        try (FileOutputStream strom = new FileOutputStream(neu)) {
            strom.write(akte.toString().getBytes(StandardCharsets.UTF_8));
        } catch (Exception fehler) {
            Log.e(TAG, "Freunde-Wache nicht gespeichert", fehler);
            return;
        }
        if (!neu.renameTo(ziel)) Log.e(TAG, "Freunde-Wache nicht ersetzt");
    }
}
