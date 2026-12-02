package local.elflix.android;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Der Fehlerbericht am Telefon und Fernseher.
 *
 * <p>Das Gegenstueck zu "Fehlerbericht exportieren" am Rechner (src/protokoll.js).
 * Android fuehrt sein rollendes Protokoll schon selbst: das System-Log behaelt
 * die Zeilen der App ueber App-Neustarts hinweg, bis das Geraet neu startet.
 * Eine App darf ihre eigenen Zeilen ohne Berechtigung lesen - genau daraus,
 * aus den Geraetedaten und dem letzten Absturz entsteht der Bericht.
 *
 * <p>Gemessen am 15.9.2026 am Fire TV: die "zufaellige Pause" stand vollstaendig
 * im System-Log, war aber nur ueber adb erreichbar. Mit diesem Bericht reicht
 * ein Knopf.
 *
 * <p>Geschwaerzt wird nach denselben Regeln wie am Rechner: Tokens, Signaturen,
 * Geraetegeheimnisse und Nachweise kommen nicht hinein.
 */
final class Fehlerbericht {
    private static final String TAG = CrashReporter.TAG;
    /** Mehr passt nicht sinnvoll in eine Nachricht, und aelter hilft selten. */
    private static final int MAX_LOG_ZEICHEN = 1_500_000;
    private static final String ORDNER = "berichte";

    private static final String GEHEIME_NAMEN = "t|token|access_token|refresh_token|key|apikey|api_key|secret|"
        + "devicesecret|deviceproof|accountproof|konto|password|passwort|auth|authorization|sig|signature|"
        + "hash|session|sid|cookie|s|e|st|expires|md5|rq|node";
    private static final Pattern PARAMETER = Pattern.compile(
        "([?&](?:" + GEHEIME_NAMEN + ")=)[^&#\\s\"'<>]+", Pattern.CASE_INSENSITIVE);
    private static final Pattern JSON_FELD = Pattern.compile(
        "(\"(?:" + GEHEIME_NAMEN + ")\"\\s*:\\s*\")[^\"]*(\")", Pattern.CASE_INSENSITIVE);
    private static final Pattern ZUWEISUNG = Pattern.compile(
        "\\b((?:deviceSecret|deviceProof|accountProof|TMDB_API_TOKEN|token|secret)\\s*[=:]\\s*)[^\\s,;\"'}]+",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern BEARER = Pattern.compile("\\b(Bearer\\s+)[A-Za-z0-9._~+/=-]+",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern PFADSTUECK = Pattern.compile("(/)([A-Za-z0-9_-]{40,})(?=[/?#\\s\"']|$)",
        Pattern.MULTILINE);

    private Fehlerbericht() {
    }

    /** Dieselben Regeln wie protokoll.schwaerzen am Rechner. */
    static String schwaerzen(String text) {
        if (text == null) return "";
        String wert = PARAMETER.matcher(text).replaceAll("$1<gekürzt>");
        wert = JSON_FELD.matcher(wert).replaceAll("$1<gekürzt>$2");
        wert = ZUWEISUNG.matcher(wert).replaceAll("$1<gekürzt>");
        wert = BEARER.matcher(wert).replaceAll("$1<gekürzt>");
        return PFADSTUECK.matcher(wert).replaceAll("$1<gekürzt>");
    }

    /** Der ganze Bericht als Text. Liest das System-Log - nicht im Hauptfaden aufrufen. */
    static String erstellen(Context context, String watchpartyStand) {
        StringBuilder bericht = new StringBuilder();
        bericht.append("ELFIX-Fehlerbericht vom ")
            .append(new SimpleDateFormat("dd.MM.yyyy HH:mm:ss", Locale.GERMANY).format(new Date()))
            .append('\n')
            .append(CrashReporter.environment(context));
        abschnitt(bericht, "Watchparty");
        bericht.append(watchpartyStand == null || watchpartyStand.isEmpty() ? "(keine Angaben)" : watchpartyStand)
            .append('\n');
        abschnitt(bericht, "Letzter Absturz");
        String absturz = CrashReporter.readLastCrash(context);
        bericht.append(absturz == null ? "(keiner gespeichert)" : absturz).append('\n');
        abschnitt(bericht, "System-Log dieser App (neueste zuletzt)");
        bericht.append(eigenesLog());
        return schwaerzen(bericht.toString());
    }

    private static void abschnitt(StringBuilder bericht, String titel) {
        bericht.append("\n=== ").append(titel).append(" ===\n");
    }

    private static String eigenesLog() {
        Process prozess = null;
        try {
            // Eine App bekommt hier nur ihre eigenen Zeilen zu sehen.
            prozess = new ProcessBuilder("logcat", "-d", "-v", "time").redirectErrorStream(true).start();
            StringBuilder log = new StringBuilder();
            try (BufferedReader leser = new BufferedReader(
                new InputStreamReader(prozess.getInputStream(), StandardCharsets.UTF_8))) {
                String zeile;
                while ((zeile = leser.readLine()) != null) {
                    log.append(zeile).append('\n');
                    // Nur das Ende behalten - aeltere Zeilen fallen vorn heraus.
                    if (log.length() > MAX_LOG_ZEICHEN * 2) log.delete(0, log.length() - MAX_LOG_ZEICHEN);
                }
            }
            if (log.length() > MAX_LOG_ZEICHEN) log.delete(0, log.length() - MAX_LOG_ZEICHEN);
            return log.length() == 0 ? "(leer)\n" : log.toString();
        } catch (Exception fehler) {
            return "(System-Log nicht lesbar: " + fehler.getMessage() + ")\n";
        } finally {
            if (prozess != null) prozess.destroy();
        }
    }

    /**
     * Legt den Bericht als Datei im eigenen Ordner der App ab und gibt sie zurueck.
     * Der Ordner liegt unter Android/data/&lt;Paket&gt;/files/berichte und ist ohne
     * Berechtigung per USB oder adb erreichbar - wichtig am Fernseher, wo es
     * meist keine App zum Teilen gibt.
     */
    static File speichern(Context context, String text) throws Exception {
        File basis = context.getExternalFilesDir(null);
        if (basis == null) basis = context.getFilesDir();
        File ordner = new File(basis, ORDNER);
        if (!ordner.isDirectory() && !ordner.mkdirs()) throw new IllegalStateException("Ordner nicht anlegbar");
        // Alte Berichte nicht ansammeln: die letzten fuenf genuegen.
        File[] alte = ordner.listFiles((dir, name) -> name.startsWith("ELFIX-Fehlerbericht-"));
        if (alte != null && alte.length >= 5) {
            java.util.Arrays.sort(alte, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
            for (int i = 0; i <= alte.length - 5; i++) {
                if (!alte[i].delete()) Log.d(TAG, "Alter Bericht blieb liegen: " + alte[i].getName());
            }
        }
        String stempel = new SimpleDateFormat("yyyy-MM-dd-HHmm", Locale.GERMANY).format(new Date());
        File datei = new File(ordner, "ELFIX-Fehlerbericht-" + stempel + ".txt");
        Files.write(datei.toPath(), text.getBytes(StandardCharsets.UTF_8));
        return datei;
    }

    /** Ein Teilen-Auftrag fuer die Datei, oder null, wenn keine App ihn annimmt. */
    static Intent teilen(Context context, File datei) {
        try {
            Uri weg = androidx.core.content.FileProvider.getUriForFile(
                context, context.getPackageName() + ".dateien", datei);
            Intent senden = new Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_STREAM, weg)
                .putExtra(Intent.EXTRA_SUBJECT, datei.getName())
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (senden.resolveActivity(context.getPackageManager()) == null) return null;
            return Intent.createChooser(senden, "Fehlerbericht teilen")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception fehler) {
            Log.d(TAG, "Fehlerbericht nicht teilbar: " + fehler);
            return null;
        }
    }
}
