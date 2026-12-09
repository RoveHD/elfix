package local.elflix.android;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Zwei Sitzungslisten zu einer machen - die eine Regel, an der eine
 * Jahresbilanz haengt.
 *
 * <p>Eine abgeschlossene Sitzung ist ein <em>Ereignis</em> und kein Zustand.
 * Sie aendert sich nie wieder, und zwei Geraete koennen denselben Satz nicht
 * verschieden wissen. Also gibt es dieselbe Kennung genau einmal, und
 * ueberschrieben wird nichts. Wer das anders macht, bekommt entweder neun
 * Stunden aus drei plus zwei plus vier - oder achtzehn.
 *
 * <p>Dieselbe Regel wie {@code statistik.vereinen} im Kern, und aus demselben
 * Grund noch einmal in Java wie bei {@link Mitschaustand}: der Weg ueber die
 * Bruecke ist asynchron, und eine Sitzung, die von einem anderen Geraet
 * hereinkommt, muss <em>sofort</em> in {@link Statistik#auswerten} auftauchen -
 * ein Rueckblick, der gerade offen steht, darf nicht auf eine Antwort aus dem
 * Kern warten muessen. Der Test daneben haelt beide Fassungen zusammen.
 *
 * <p>Reine Rechnung, kein Android: deshalb laesst sie sich als gewoehnlicher
 * Unit-Test pruefen, ohne Geraet und ohne Emulator.
 */
final class Sitzungen {
    private Sitzungen() {
    }

    /** Das Ergebnis einer Vereinigung: die Liste und was daran neu war. */
    static final class Ergebnis {
        final JSONArray sitzungen;
        final int dazu;

        Ergebnis(JSONArray sitzungen, int dazu) {
            this.sitzungen = sitzungen;
            this.dazu = dazu;
        }
    }

    /**
     * Ob ein Satz ueberhaupt eine Sitzung ist.
     *
     * <p>Dieselben zwei Bedingungen wie in {@code geraete-bruecke.js}: ohne
     * Kennung liesse sich nichts entdoppeln, ohne Beginn nichts einordnen. Ein
     * Satz ohne beides zaehlt nicht, statt eine Bilanz um einen erfundenen
     * Eintrag zu verlaengern.
     */
    static boolean brauchbar(JSONObject sitzung) {
        if (sitzung == null) return false;
        return !sitzung.optString("id", "").isEmpty()
            && !sitzung.optString("begonnenAm", "").isEmpty();
    }

    /**
     * Die Kennungen, die in einer Liste schon stehen.
     *
     * <p>Eigene Funktion, weil {@link Statistik} sie auch fuer sich braucht -
     * und weil eine zweite Schleife an anderer Stelle die naechste Gelegenheit
     * waere, "schon da" verschieden zu beantworten.
     */
    static java.util.HashSet<String> kennungen(JSONArray liste) {
        java.util.HashSet<String> bekannt = new java.util.HashSet<>();
        if (liste == null) return bekannt;
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject sitzung = liste.optJSONObject(i);
            if (sitzung == null) continue;
            String id = sitzung.optString("id", "");
            if (!id.isEmpty()) bekannt.add(id);
        }
        return bekannt;
    }

    /**
     * Neue Sitzungen an eine bestehende Liste anfuegen.
     *
     * <p>Der Bestand wird an Ort und Stelle erweitert, wenn er uebergeben
     * wurde: {@link Statistik} haelt genau diese Liste im Speicher, und eine
     * Abschrift waere ein zweiter Stand.
     *
     * @return dieselbe Liste und die Zahl der wirklich dazugekommenen Saetze
     */
    static Ergebnis vereinen(JSONArray bestand, JSONArray neue) {
        JSONArray liste = bestand == null ? new JSONArray() : bestand;
        if (neue == null || neue.length() == 0) return new Ergebnis(liste, 0);
        java.util.HashSet<String> bekannt = kennungen(liste);
        int dazu = 0;
        for (int i = 0; i < neue.length(); i += 1) {
            JSONObject sitzung = neue.optJSONObject(i);
            if (!brauchbar(sitzung)) continue;
            // add() sagt selbst, ob die Kennung neu war - damit faellt auch ein
            // Doppel innerhalb derselben Lieferung heraus.
            if (!bekannt.add(sitzung.optString("id", ""))) continue;
            liste.put(sitzung);
            dazu += 1;
        }
        return new Ergebnis(liste, dazu);
    }

    /* ------------------------------------------------ Archiv (9.12.2026) */

    /*
     * Warum es ein Archiv gibt: sitzungen.json wuchs auf dem Fernseher um gut
     * 3 MB im Jahr (gemessen am Rechner: 1477 Saetze in vier Monaten, 1 MB),
     * lag ganz im Speicher und wurde bei jedem Sichern ganz neu geschrieben -
     * am Fire TV Stick der Tropfen zum OutOfMemoryError. Der Rechner bleibt
     * das volle Archiv; hier liegen alte Saetze schlank in einer eigenen
     * Datei, die nur die Auswertung liest.
     */

    /** Juenger als das bleibt im Speicher und in sitzungen.json. */
    static final long AKTUELL_MS = 60L * 24 * 60 * 60 * 1000;

    /** Begann die Sitzung vor mehr als {@code grenzeMs}? Ohne lesbares Datum: nein. */
    static boolean alt(JSONObject sitzung, long jetzt, long grenzeMs) {
        if (sitzung == null) return false;
        try {
            long beginn = java.time.Instant.parse(sitzung.optString("begonnenAm", "")).toEpochMilli();
            return jetzt - beginn > grenzeMs;
        } catch (Exception unlesbar) {
            return false;
        }
    }

    /**
     * Die schlanke Fassung fuer das Archiv - {@code null}, wenn der Satz nichts zaehlt.
     *
     * <p>Bleibt, was {@code statistik.js} liest: Titel, Gattung, Staffel,
     * Folge, Beginn und Ende (Abende), Sekunden, Laufzeit (Wiedersehen),
     * Anbieter, Kennung (Entdoppeln). Faellt weg: Adresse und Favorit, solange
     * ein Titel da ist (beide nur Ersatz dafuer), Anbieterkennung, Start- und
     * Endstelle, "gemessen" (fehlend heisst dasselbe), falsche Schalter.
     * Sitzungen mit null Sekunden - 195 von 1477 am Rechner - zaehlen nichts.
     */
    static JSONObject schlank(JSONObject sitzung) {
        if (!brauchbar(sitzung)) return null;
        boolean abgeschlossen = sitzung.optBoolean("abgeschlossen", false);
        boolean wiederholung = sitzung.optBoolean("wiederholung", false);
        if (sitzung.optDouble("sekunden", 0) <= 0 && !abgeschlossen && !wiederholung) return null;
        try {
            JSONObject kopie = new JSONObject(sitzung.toString());
            if (!kopie.optString("titel", "").trim().isEmpty()) {
                kopie.remove("url");
                kopie.remove("favoriteId");
            }
            kopie.remove("providerId");
            kopie.remove("startPosition");
            kopie.remove("endPosition");
            if ("gemessen".equals(kopie.optString("qualitaet"))) kopie.remove("qualitaet");
            if (kopie.has("laufzeit")) kopie.put("laufzeit", Math.round(kopie.optDouble("laufzeit", 0)));
            if (!abgeschlossen) kopie.remove("abgeschlossen");
            if (!wiederholung) kopie.remove("wiederholung");
            return kopie;
        } catch (Exception fehler) {
            return sitzung;
        }
    }

    /**
     * Teilt eine Liste in [aktuell, alt]. Was in {@code behalten} steht (die
     * laufenden Sitzungen), bleibt immer aktuell.
     */
    static JSONArray[] teilen(JSONArray liste, long jetzt, long grenzeMs, java.util.Collection<String> behalten) {
        JSONArray aktuell = new JSONArray();
        JSONArray alte = new JSONArray();
        if (liste == null) return new JSONArray[] { aktuell, alte };
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject sitzung = liste.optJSONObject(i);
            if (sitzung == null) continue;
            boolean offen = behalten != null && behalten.contains(sitzung.optString("id", ""));
            if (!offen && alt(sitzung, jetzt, grenzeMs)) alte.put(sitzung);
            else aktuell.put(sitzung);
        }
        return new JSONArray[] { aktuell, alte };
    }

    /** Schlanke Fassungen einer Liste, ohne die Saetze, die nichts zaehlen. */
    static JSONArray schlankeListe(JSONArray liste) {
        JSONArray ergebnis = new JSONArray();
        if (liste == null) return ergebnis;
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject sitzung = schlank(liste.optJSONObject(i));
            if (sitzung != null) ergebnis.put(sitzung);
        }
        return ergebnis;
    }

    /**
     * Die Summe der gemessenen Sekunden.
     *
     * <p>Nur fuer Pruefungen und Protokollzeilen: die Bilanz selbst rechnet
     * {@code statistik.auswerten} im Kern, damit auf Rechner und Telefon
     * dieselbe Zahl steht.
     */
    static double sekunden(JSONArray liste) {
        double summe = 0;
        if (liste == null) return 0;
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject sitzung = liste.optJSONObject(i);
            if (sitzung != null) summe += sitzung.optDouble("sekunden", 0);
        }
        return summe;
    }
}
