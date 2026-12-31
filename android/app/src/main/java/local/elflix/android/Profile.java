package local.elflix.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

/**
 * Welches Profil offen ist und wo seine Dateien liegen.
 *
 * <p>Das Hauptprofil ist das, was es immer gab: seine Dateien bleiben genau da,
 * wo sie sind. Jedes weitere hat einen eigenen Ordner ({@code files/profile/<id>})
 * und eigene Voreinstellungen. Gemeinsam bleibt, was dem Geraet gehoert:
 * Anbieter und ihre Anmeldungen, Filterlisten, Bild und Ton, die Relay-Adresse.
 *
 * <p>Wer es gibt und wer wechseln darf, entscheidet das geteilte Modul im Kern
 * (siehe {@code profil-bruecke.js}). Der Kern steht beim Start aber noch nicht,
 * und die Ablage wird vorher gebraucht - deshalb liest diese Klasse die Liste
 * selbst, einmal je Programmlauf. Gewechselt wird durch einen Neustart: ELFIX
 * haelt an vielen Stellen den Stand eines Menschen im Speicher.
 */
final class Profile {
    private static final String TAG = CrashReporter.TAG;
    static final String HAUPT = "haupt";
    static final String LISTE = "profile.json";
    private static final String SAMMLUNG = "profile";
    /** So lange gilt ein Wechsel als "gerade eben" - dieselbe Zahl wie in profile.js. */
    private static final long GEWECHSELT_MS = 90_000;
    /** Voreinstellungen, die einem Menschen gehoeren und nicht dem Geraet. */
    private static final String[] EIGENE_PREFS = {"elflix_watchparty", "elflix_startseite"};

    private static String aktiv;
    private static JSONObject liste = new JSONObject();

    private Profile() {
    }

    // --- Lesen ----------------------------------------------------------------

    private static synchronized void sicherstellen(Context context) {
        if (aktiv != null) return;
        liste = parsen(lesen(new File(context.getFilesDir(), LISTE)));
        aktiv = aktivesAus(liste);
        if (!HAUPT.equals(aktiv)) Log.i(TAG, "Profil offen: " + aktiv);
    }

    static JSONObject parsen(String text) {
        try {
            return new JSONObject(text);
        } catch (Exception leer) {
            return new JSONObject();
        }
    }

    /** Dieselbe Regel wie in profile.js: ein Profil, das es nicht gibt, ist das Hauptprofil. */
    static String aktivesAus(JSONObject liste) {
        String id = liste.optString("aktiv", HAUPT);
        if (!istKennung(id)) return HAUPT;
        if (id.equals(liste.optString("gast"))) return id;
        return eintrag(liste, id) == null ? HAUPT : id;
    }

    static boolean istKennung(String id) {
        return id != null && id.matches("[0-9a-f]{12}");
    }

    private static JSONObject eintrag(JSONObject liste, String id) {
        JSONArray profile = liste.optJSONArray("profile");
        for (int i = 0; profile != null && i < profile.length(); i += 1) {
            JSONObject satz = profile.optJSONObject(i);
            if (satz != null && id.equals(satz.optString("id"))) return satz;
        }
        return null;
    }

    /**
     * Ob beim Start zuerst der Kern gefragt werden muss, wer davorsitzt.
     *
     * <p>Lieber einmal zu oft: der Kern gibt sofort frei, wenn nichts zu fragen
     * ist. Nach einem Wechsel eben gerade ist die PIN schon eingegeben.
     */
    static boolean erstFragen(JSONObject liste, long jetzt) {
        if (Math.abs(jetzt - liste.optLong("gewechselt", 0)) < GEWECHSELT_MS) return false;
        JSONObject haupt = liste.optJSONObject("haupt");
        boolean pin = haupt != null && haupt.optJSONObject("pin") != null;
        JSONArray profile = liste.optJSONArray("profile");
        int anzahl = profile == null ? 0 : profile.length();
        for (int i = 0; i < anzahl; i += 1) {
            JSONObject satz = profile.optJSONObject(i);
            if (satz != null && satz.optJSONObject("pin") != null) pin = true;
        }
        return pin || (anzahl > 0 && liste.optBoolean("fragen", true));
    }

    static boolean erstFragen(Context context) {
        sicherstellen(context);
        return erstFragen(liste, System.currentTimeMillis());
    }

    static String aktiv(Context context) {
        sicherstellen(context);
        return aktiv;
    }

    static boolean istHaupt(Context context) {
        return HAUPT.equals(aktiv(context));
    }

    /** Der Schluessel des offenen Profils; beim Gast leer. Nur fuer Nebenprofile. */
    static String schluessel(Context context) {
        sicherstellen(context);
        JSONObject satz = eintrag(liste, aktiv);
        return satz == null ? "" : satz.optString("key", "");
    }

    static String name(Context context) {
        sicherstellen(context);
        if (aktiv.equals(liste.optString("gast"))) return "Gast";
        JSONObject satz = HAUPT.equals(aktiv) ? liste.optJSONObject("haupt") : eintrag(liste, aktiv);
        return satz == null ? "" : satz.optString("name", "");
    }

    /** Kinderprofil oder Zeitlimit - dann fragt jede Wiedergabe erst nach. */
    static boolean geschuetzt(Context context) {
        sicherstellen(context);
        JSONObject satz = eintrag(liste, aktiv);
        return satz != null && (satz.optJSONObject("kind") != null || satz.optJSONObject("limit") != null);
    }

    static boolean kinderprofil(Context context) {
        sicherstellen(context);
        JSONObject satz = eintrag(liste, aktiv);
        return satz != null && satz.optJSONObject("kind") != null;
    }

    // --- Wo es liegt ------------------------------------------------------------

    /** Der Ordner fuer alles, was dem offenen Profil gehoert. */
    static File ordner(Context context) {
        File wurzel = context.getFilesDir();
        if (istHaupt(context)) return wurzel;
        File ordner = new File(new File(wurzel, SAMMLUNG), aktiv);
        if (!ordner.isDirectory() && !ordner.mkdirs()) Log.e(TAG, "Profilordner nicht anlegbar");
        return ordner;
    }

    /** Die Voreinstellungen des offenen Profils unter diesem Namen. */
    static SharedPreferences prefs(Context context, String name) {
        return context.getSharedPreferences(istHaupt(context) ? name : prefsName(name, aktiv), Context.MODE_PRIVATE);
    }

    static String prefsName(String name, String id) {
        return name + ".p-" + id;
    }

    // --- Schreiben: nur im Auftrag des Kerns --------------------------------------

    /** Was der Kern beim Start braucht: die Liste, die Saetze in den Ordnern und deren Namen. */
    static JSONObject fuerKern(Context context) throws Exception {
        sicherstellen(context);
        File wurzel = context.getFilesDir();
        JSONObject dateien = new JSONObject();
        String text = lesen(new File(wurzel, LISTE));
        if (!text.isEmpty()) dateien.put(LISTE, text);
        JSONArray namen = new JSONArray();
        String[] ordner = new File(wurzel, SAMMLUNG).list();
        for (String name : ordner == null ? new String[0] : ordner) {
            namen.put(name);
            String satz = istKennung(name) ? lesen(new File(wurzel, SAMMLUNG + "/" + name + "/profil.json")) : "";
            if (!satz.isEmpty()) dateien.put(SAMMLUNG + "/" + name + "/profil.json", satz);
        }
        return new JSONObject().put("dateien", dateien).put("ordner", namen);
    }

    /** Nur die Dateien, die profile.js selbst fuehrt - kein Pfad, der irgendwohin sonst zeigt. */
    static boolean pfadErlaubt(String pfad) {
        return pfad != null && (LISTE.equals(pfad) || pfad.matches("profile/[0-9a-f]{12}/profil\\.json"));
    }

    static boolean ordnerErlaubt(String name) {
        return name != null && name.matches("(?:geloescht-\\d{10,16}-)?[0-9a-f]{12}");
    }

    static synchronized void dateiSchreiben(Context context, String pfad, String text) {
        if (!pfadErlaubt(pfad)) return;
        File ziel = new File(context.getFilesDir(), pfad);
        File zwischen = new File(ziel.getPath() + ".neu");
        try {
            File ordner = ziel.getParentFile();
            if (ordner != null && !ordner.isDirectory() && !ordner.mkdirs()) throw new IllegalStateException("Ordner fehlt");
            try (FileOutputStream strom = new FileOutputStream(zwischen)) {
                strom.write(text.getBytes(StandardCharsets.UTF_8));
                strom.getFD().sync();
            }
            if (!zwischen.renameTo(ziel) && !(ziel.delete() && zwischen.renameTo(ziel))) Log.e(TAG, "Profilliste nicht ersetzt");
        } catch (Exception fehler) {
            Log.e(TAG, "Profilliste nicht gespeichert", fehler);
        }
        // Das offene Profil bleibt bis zum Neustart dasselbe; Name und Schluessel nicht.
        if (LISTE.equals(pfad)) liste = parsen(text);
    }

    /** Einen Ordner beiseitelegen oder - bei leerem Ziel - ganz entfernen. */
    static void ordnerBewegen(Context context, String von, String nach) {
        if (!ordnerErlaubt(von) || von.equals(aktiv(context))) return;
        File sammlung = new File(context.getFilesDir(), SAMMLUNG);
        File quelle = new File(sammlung, von);
        if (ordnerErlaubt(nach)) {
            if (!quelle.renameTo(new File(sammlung, nach))) Log.w(TAG, "Profilordner nicht beiseitegelegt");
            return;
        }
        if (!nach.isEmpty()) return;
        entfernen(quelle);
        String id = von.substring(von.length() - 12);
        for (String name : EIGENE_PREFS) context.deleteSharedPreferences(prefsName(name, id));
    }

    private static void entfernen(File datei) {
        File[] kinder = datei.listFiles();
        for (File kind : kinder == null ? new File[0] : kinder) entfernen(kind);
        if (!datei.delete() && datei.exists()) Log.w(TAG, "Blieb liegen: " + datei.getName());
    }

    private static String lesen(File datei) {
        if (!datei.isFile()) return "";
        try {
            return new String(Files.readAllBytes(datei.toPath()), StandardCharsets.UTF_8);
        } catch (Exception fehler) {
            Log.e(TAG, datei.getName() + " unlesbar", fehler);
            return "";
        }
    }

    /** Die Sitzungen, die fuer das Zeitlimit von heute zaehlen koennen - hoechstens die letzten zwei Tage. */
    static JSONArray vonHeute(JSONArray sitzungen, long jetzt) {
        List<JSONObject> passend = new ArrayList<>();
        String grenze = java.time.Instant.ofEpochMilli(jetzt - 48L * 3600 * 1000).toString();
        for (int i = sitzungen == null ? -1 : sitzungen.length() - 1; i >= 0; i -= 1) {
            JSONObject satz = sitzungen.optJSONObject(i);
            if (satz != null && satz.optString("begonnenAm").compareTo(grenze) >= 0) passend.add(satz);
        }
        return new JSONArray(passend);
    }
}
