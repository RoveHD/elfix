package local.elflix.android;

import android.content.Context;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Der Rückblick und der Jahresrückblick.
 *
 * <p>Beides steht am Rechner: eine Statistikseite mit Kennzahlen und
 * Ranglisten, und darüber der Jahresrückblick als Geschichte in Karten. Beide
 * lesen dieselbe Auswertung - {@code statistik.auswerten} -, und genau diese
 * Auswertung kommt auf Android jetzt aus demselben Modul im Kern. Was hier
 * steht, ist deshalb nur die Darstellung; gerechnet wird kein Wert.
 *
 * <p>Der Grundsatz der Auswertung gilt auch für die Anzeige: <em>es wird nichts
 * hochgerechnet.</em> Eine Kachel, deren Zahl nicht gemessen wurde, fällt weg
 * statt eine Null zu zeigen - eine Null ist eine Behauptung. Der Hinweis, für
 * wie viele Sätze überhaupt Zeit gemessen ist, steht an derselben Stelle wie am
 * Rechner.
 */
final class Rueckblick {
    private static final String[] MONATE = {
        "Januar", "Februar", "März", "April", "Mai", "Juni",
        "Juli", "August", "September", "Oktober", "November", "Dezember"
    };
    /** Wochentage in der Zählweise von {@code Date.getDay()} - Sonntag ist 0. */
    private static final String[] WOCHENTAGE = {
        "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"
    };



    /** Breite und Höhe des Posters auf den beiden Karten "des Jahres". */
    private static final int POSTER_BREITE_DP = 116;
    private static final int POSTER_HOEHE_DP = 174;

    private Rueckblick() {
    }

    /**
     * Eine Karte des Jahresrückblicks - und wofür sie steht.
     *
     * <p>Der Schlüssel ist neu und der Grund für diese Klasse. Gebaut werden
     * die Karten in der Reihenfolge, in der sie hier im Quelltext stehen, und
     * genau so wurden sie bisher auch gezeigt: 2027 sah aus wie 2026 und 2026
     * wie 2025 - dieselben Karten, dieselbe Folge, nur andere Zahlen darauf.
     *
     * <p>Welche Karte in welchem Jahr an welcher Stelle kommt, entscheidet
     * jetzt {@code statistik.wrappedReihenfolge} im Kern - dieselbe Regel, die
     * auch der Rechner fragt. Damit die Antwort hier ankommt, muss jede Karte
     * sagen können, welche sie ist; eine {@link View} allein kann das nicht.
     */
    static final class Karte {
        final String schluessel;
        final View ansicht;

        Karte(String schluessel, View ansicht) {
            this.schluessel = schluessel;
            this.ansicht = ansicht;
            faerben(schluessel, ansicht);
        }
    }

    /**
     * Jede Karte ihr eigenes Licht - dieselben Farbpaare wie am Rechner
     * ({@code .wrapped-stage.is-*} in styles.css). Bis hierher trug jede Karte
     * denselben Verlauf, und der Rückblick sah von vorn bis hinten gleich aus.
     */
    static int[] kartenFarben(String schluessel) {
        String s = schluessel == null ? "" : schluessel;
        if (s.startsWith("party-")) s = s.substring(6);
        switch (s) {
            case "auftakt": return new int[]{0xFF7C5CFF, 0xFFFF5CAA};
            case "zeit": return new int[]{0xFFFF7846, 0xFFFFC850};
            case "folgen": return new int[]{0xFF3CC8FF, 0xFF5A6EFF};
            case "serien": case "filme": case "anime": return new int[]{0xFF46DCA0, 0xFF288CFF};
            case "top-serie": case "top-film": case "geteilt": return new int[]{0xFFFFC43C, 0xFFFF5A5A};
            case "genre": case "mix": return new int[]{0xFFDC5AFF, 0xFF5AC8FF};
            case "streak": case "binge": return new int[]{0xFFFF5050, 0xFFFFAA3C};
            case "wochentag": case "rekordtag": case "monat": return new int[]{0xFF50AAFF, 0xFF78FFC8};
            case "session": return new int[]{0xFFFF78C8, 0xFF8C5AFF};
            case "tageszeit": case "nacht": return new int[]{0xFF4650FF, 0xFFAA50FF};
            case "rewatch": return new int[]{0xFFFF965A, 0xFFFF5AA0};
            case "erster": case "letzter": return new int[]{0xFF78DCFF, 0xFFFFFFFF};
            case "gemeinsam": case "warten": return new int[]{0xFFFF5A96, 0xFF5ADCFF};
            case "typ": case "typen": return new int[]{0xFFFFD250, 0xFFC85AFF};
            default: return new int[]{0xFF826EFF, 0xFF3CDCC8};
        }
    }

    private static void faerben(String schluessel, View ansicht) {
        if (!(ansicht instanceof FrameLayout)) return;
        int[] farben = kartenFarben(schluessel);
        GradientDrawable grund = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{
                MobileViews.blend(Theme.SURFACE, farben[0], 0.34f),
                Theme.SURFACE,
                MobileViews.blend(Theme.SURFACE, farben[1], 0.22f)});
        grund.setCornerRadius(MobileViews.dp(ansicht.getContext(), MobileViews.CARD_RADIUS));
        grund.setStroke(MobileViews.dp(ansicht.getContext(), 1), MobileViews.blend(Theme.BORDER, farben[0], 0.45f));
        ansicht.setBackground(grund);
    }

    /* ------------------------------------------------------------ Im Dezember */

    /**
     * Der Dezember-Anstrich fuer die Karte, die in den Jahresrückblick führt.
     *
     * <p>Bis hierher tat die Saison nur eines: sie liess die Karte erscheinen.
     * Damit stand sie in einer Startseite voller Karten als eine weitere -
     * derselbe Rand, dieselbe Farbe, dieselbe Schrift. Gemeldet als "im
     * Dezember muss das richtig aufleuchten": eine Karte, die aussieht wie
     * jede andere, ist keine Einladung, sie ist eine Zeile.
     *
     * <p>Also der Akzent statt der Kartenfarbe, ein deutlicher Rand und eine
     * Kopfzeile, die sagt, warum die Karte überhaupt da ist. Fünf Wochen im
     * Jahr, danach von selbst wieder wie vorher - und ausdrücklich nur in der
     * Saison: wer den Rückblick in den Einstellungen selbst eingeschaltet hat,
     * will ihn dahaben und nicht angesprochen werden. Dieselbe Trennung wie am
     * Rechner, wo der Eintrag in der Seitenleiste genau dann leuchtet.
     *
     * <p>Angefasst wird nur der Hintergrund und eine zusätzliche Zeile ganz
     * oben. Was in der Karte steckt - beim Fernseher der fokussierbare Knopf -,
     * bleibt, wie es ist; ein zweiter Kartenbau wäre eine zweite Gelegenheit,
     * den Fokus zu verlieren.
     *
     * @param karte    eine Karte aus {@code settingsCard} oder {@code TvViews.infoCard}
     * @param anlass    die Kopfzeile ganz oben; leer lässt sie weg
     * @param radiusDp  der Eckenradius der Karte - am Fernseher ein anderer als
     *                  auf dem Telefon, und ein Hintergrund mit fremdem Radius
     *                  steht sichtbar über der Kante
     * @return dieselbe Karte, damit sich der Aufruf einsetzen lässt
     */
    static View saisonAnstrich(Context context, View karte, String anlass, int radiusDp) {
        int radius = MobileViews.dp(context, radiusDp);
        GradientDrawable grund = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{
                MobileViews.blend(Theme.SURFACE_ELEVATED, Theme.PRIMARY_DEEP, 0.55f),
                MobileViews.blend(Theme.SURFACE_ELEVATED, Theme.PRIMARY_DEEP, 0.22f),
                Theme.SURFACE_ELEVATED});
        grund.setCornerRadius(radius);
        grund.setStroke(MobileViews.dp(context, 1), Theme.PRIMARY);
        karte.setBackground(grund);

        if (anlass != null && !anlass.isEmpty() && karte instanceof LinearLayout) {
            TextView kopf = new TextView(context);
            kopf.setText(anlass.toUpperCase(Locale.GERMANY));
            kopf.setTextColor(Theme.TEXT_PRIMARY);
            kopf.setTextSize(11);
            kopf.setLetterSpacing(0.18f);
            kopf.setTypeface(Typeface.DEFAULT_BOLD);
            kopf.setPadding(0, 0, 0, MobileViews.dp(context, 6));
            ((LinearLayout) karte).addView(kopf, 0);
        }
        return karte;
    }

    /* ------------------------------------------------------------- In Worte */

    /**
     * Stunden und Minuten, wie man sie sagt.
     *
     * <p>Sekunden sind hier belanglos, und "3,7 Stunden" liest niemand gern -
     * dieselbe Formatierung wie {@code reviewDauer} am Rechner.
     */
    static String dauer(double sekunden) {
        long gesamt = Math.max(0, Math.round(sekunden));
        long stunden = gesamt / 3600;
        long minuten = Math.round((gesamt % 3600) / 60.0);
        if (stunden == 0) return minuten + " min";
        return minuten > 0 ? stunden + " h " + minuten + " min" : stunden + " h";
    }

    /** "4. Januar 2026" - aus einem Tagesschlüssel oder einem Zeitstempel. */
    static String datum(String tag, boolean mitJahr) {
        String text = tag == null ? "" : tag.trim();
        if (text.length() < 10) return "";
        String[] teile = text.substring(0, 10).split("-");
        if (teile.length != 3) return "";
        try {
            int monat = Integer.parseInt(teile[1]);
            return Integer.parseInt(teile[2]) + ". " + MONATE[Math.max(0, Math.min(11, monat - 1))]
                + (mitJahr ? " " + teile[0] : "");
        } catch (NumberFormatException fehler) {
            return "";
        }
    }

    /** Eine Kommazahl deutsch - 1.5 wird zu "1,5", 2.0 zu "2". */
    static String zahl(double wert) {
        if (Math.abs(wert - Math.rint(wert)) < 0.001) return String.valueOf(Math.round(wert));
        return String.format(Locale.GERMANY, "%.1f", wert);
    }

    private static boolean zeitBekannt(JSONObject daten) {
        return daten.optInt("sekundenBekannt", 0) > 0 && daten.optDouble("sekunden", 0) > 0;
    }

    /* ------------------------------------------------------- Die Statistik */

    /**
     * Die Abschnitte der Statistikseite - dieselbe Reihenfolge wie am Rechner.
     *
     * <p>Erst die grossen Zahlen, dann der ehrliche Hinweis, dann die Kacheln,
     * dann die Ranglisten. Der Hinweis steht bewusst <em>vor</em> den Kacheln:
     * er schränkt alles darunter ein.
     */
    static List<View> statistik(Context context, JSONObject daten) {
        ArrayList<View> stuecke = new ArrayList<>();
        boolean zeit = zeitBekannt(daten);

        LinearLayout kopf = new LinearLayout(context);
        kopf.setOrientation(LinearLayout.HORIZONTAL);
        int folgen = daten.optInt("folgen", 0);
        kopfZahl(context, kopf, String.valueOf(folgen), folgen == 1 ? "Folge" : "Folgen");
        kopfZahl(context, kopf, String.valueOf(daten.optInt("folgenAbgeschlossen", 0)), "abgeschlossen");
        if (zeit) kopfZahl(context, kopf, dauer(daten.optDouble("sekunden", 0)), "geschaut");
        stuecke.add(kopf);

        int bekannt = daten.optInt("sekundenBekannt", 0);
        int gesamt = daten.optInt("sekundenGesamt", 0);
        if (bekannt < gesamt) {
            stuecke.add(satz(context, zeit
                ? "Wiedergabezeit ist für " + bekannt + " von " + gesamt + " Einträgen gemessen — "
                    + "ältere stammen aus dem Verlauf und tragen keine Zeit."
                : "Wiedergabezeit wird erst seit dieser Version gemessen. Was hier steht, stammt "
                    + "aus dem bisherigen Verlauf: Folgen und Tage sind belegt, Stunden nicht.",
                Theme.TEXT_SECONDARY, 12));
        }

        ArrayList<View> kacheln = new ArrayList<>();
        int tage = daten.optInt("tage", 0);
        kacheln.add(MobileViews.kennzahl(context, String.valueOf(tage),
            tage == 1 ? "Tag geschaut" : "Tage geschaut", ""));
        JSONObject strecke = daten.optJSONObject("strecke");
        if (strecke != null) {
            String spanne = strecke.optString("von", "").isEmpty() ? ""
                : datum(strecke.optString("von"), false) + " bis " + datum(strecke.optString("bis"), false);
            kacheln.add(MobileViews.kennzahl(context, String.valueOf(strecke.optInt("tage", 0)),
                "Tage am Stück", spanne));
        }
        if (daten.optInt("laufendeStrecke", 0) > 0) {
            kacheln.add(MobileViews.kennzahl(context,
                String.valueOf(daten.optInt("laufendeStrecke")), "Tage aktuell am Stück", ""));
        }
        if (daten.optDouble("folgenJeTag", 0) > 0) {
            kacheln.add(MobileViews.kennzahl(context, zahl(daten.optDouble("folgenJeTag")),
                "Folgen je Schautag", ""));
        }
        if (daten.optInt("wiederholungen", 0) > 0) {
            kacheln.add(MobileViews.kennzahl(context, String.valueOf(daten.optInt("wiederholungen")),
                "Wiederholungen", ""));
        }
        if (zeit && daten.optDouble("laengsteSitzung", 0) > 0) {
            kacheln.add(MobileViews.kennzahl(context, dauer(daten.optDouble("laengsteSitzung")),
                "längste Sitzung", ""));
            kacheln.add(MobileViews.kennzahl(context, dauer(daten.optDouble("sitzungsschnitt")),
                "Sitzung im Schnitt", ""));
        }
        JSONObject besterTag = daten.optJSONObject("aktivsterTag");
        if (besterTag != null) {
            boolean mitZeit = besterTag.optDouble("sekunden", 0) > 0;
            kacheln.add(MobileViews.kennzahl(context,
                mitZeit ? dauer(besterTag.optDouble("sekunden")) : String.valueOf(besterTag.optInt("folgen")),
                mitZeit ? "stärkster Tag" : "Folgen am stärksten Tag",
                datum(besterTag.optString("tag"), true)));
        }
        JSONObject besterWochentag = daten.optJSONObject("aktivsterWochentag");
        if (besterWochentag != null) {
            boolean mitZeit = besterWochentag.optDouble("sekunden", 0) > 0;
            kacheln.add(MobileViews.kennzahl(context, wochentag(besterWochentag.optInt("tag", -1)),
                "liebster Wochentag",
                mitZeit ? dauer(besterWochentag.optDouble("sekunden"))
                    : besterWochentag.optInt("folgen") + " Folgen"));
        }
        stuecke.add(raster(context, kacheln, 2));

        stuecke.addAll(genreBalken(context, daten, zeit));
        stuecke.addAll(titelliste(context, "Deine meistgesehenen Serien",
            daten.optJSONArray("serien"), zeit, "sekunden"));
        stuecke.addAll(titelliste(context, "Deine Filme",
            daten.optJSONArray("filme"), zeit, "sekunden"));
        // YouTube steht fuer sich - und mit einem Satz dazu, warum.
        //
        // Ein Reaktionsvideo ist keine Serienfolge. Solange beides in einem Topf
        // lief, verschob es jede Zahl daneben: Gesamtzeit, Genres, Folgen,
        // staerkster Tag, Serie des Jahres. Ohne den Satz faende jemand seine
        // Stunde YouTube in der Gesamtzeit nicht wieder und hielte die
        // Statistik fuer kaputt.
        JSONObject videos = daten.optJSONObject("videos");
        if (videos != null && videos.optInt("videos", 0) > 0) {
            stuecke.addAll(titelliste(context, "Deine YouTube-Videos",
                videos.optJSONArray("liste"), zeit, "sekunden"));
            stuecke.add(satz(context, videoFussnote(videos), Theme.TEXT_DISABLED, 11));
        }

        JSONArray wiederholt = daten.optJSONArray("wiederholteste");
        if (wiederholt != null && wiederholt.length() > 0) {
            stuecke.addAll(titelliste(context, "Am häufigsten wiederholt",
                wiederholt, zeit, "wiederholungen"));
        }
        return stuecke;
    }

    /** Der Satz unter den Videos - dieselben Worte wie am Rechner. */
    private static String videoFussnote(JSONObject videos) {
        int anzahl = videos.optInt("videos", 0);
        int tage = videos.optInt("tage", 0);
        double sekunden = videos.optDouble("sekunden", 0);
        StringBuilder satz = new StringBuilder();
        satz.append(anzahl).append(anzahl == 1 ? " Video" : " Videos");
        if (tage > 0) satz.append(" an ").append(tage).append(tage == 1 ? " Tag" : " Tagen");
        if (sekunden > 0) satz.append(", zusammen ").append(dauer(sekunden));
        satz.append(". Zählt eigens und ist in keiner Zahl oben enthalten.");
        return satz.toString();
    }

    private static String wochentag(int nummer) {
        return nummer >= 0 && nummer < WOCHENTAGE.length ? WOCHENTAGE[nummer] : "—";
    }

    private static List<View> genreBalken(Context context, JSONObject daten, boolean zeit) {
        ArrayList<View> stuecke = new ArrayList<>();
        JSONArray genres = daten.optJSONArray("genres");
        if (genres == null || genres.length() == 0) return stuecke;

        stuecke.add(ueberschrift(context, "Deine Genres"));
        LinearLayout kasten = kartenKasten(context);
        double groesster = 0;
        for (int i = 0; i < genres.length(); i += 1) {
            JSONObject genre = genres.optJSONObject(i);
            if (genre == null) continue;
            groesster = Math.max(groesster, genreWert(genre, zeit));
        }
        for (int i = 0; i < genres.length(); i += 1) {
            JSONObject genre = genres.optJSONObject(i);
            if (genre == null) continue;
            double wert = genreWert(genre, zeit);
            kasten.addView(MobileViews.balken(context, genre.optString("label", "—"),
                zeit && genre.optDouble("sekunden", 0) > 0
                    ? dauer(genre.optDouble("sekunden"))
                    : String.valueOf(genre.optInt("titel", 0)),
                groesster > 0 ? (float) (wert / groesster) : 0f));
        }
        stuecke.add(kasten);
        stuecke.add(satz(context, zeit
            ? "Läuft ein Titel unter mehreren Genres, wird seine Zeit anteilig verteilt — sonst "
                + "zählte eine Stunde dreifach."
            : "Gezählt werden Titel, solange keine Wiedergabezeit gemessen ist.",
            Theme.TEXT_DISABLED, 11));
        return stuecke;
    }

    private static double genreWert(JSONObject genre, boolean zeit) {
        return zeit && genre.optDouble("sekunden", 0) > 0
            ? genre.optDouble("sekunden") : genre.optInt("titel", 0);
    }

    private static List<View> titelliste(Context context, String titel, JSONArray eintraege,
                                         boolean zeit, String schluessel) {
        ArrayList<View> stuecke = new ArrayList<>();
        if (eintraege == null || eintraege.length() == 0) return stuecke;
        stuecke.add(ueberschrift(context, titel));
        LinearLayout kasten = kartenKasten(context);
        double groesster = 0;
        for (int i = 0; i < eintraege.length(); i += 1) {
            JSONObject eintrag = eintraege.optJSONObject(i);
            if (eintrag != null) groesster = Math.max(groesster, eintrag.optDouble(schluessel, 0));
        }
        for (int i = 0; i < eintraege.length(); i += 1) {
            JSONObject eintrag = eintraege.optJSONObject(i);
            if (eintrag == null) continue;
            double wert = eintrag.optDouble(schluessel, 0);
            String anzeige;
            if ("wiederholungen".equals(schluessel)) {
                anzeige = eintrag.optString("wiederholtText", eintrag.optInt("wiederholungen") + "×");
            } else if (zeit && eintrag.optDouble("sekunden", 0) > 0) {
                anzeige = dauer(eintrag.optDouble("sekunden"));
            } else {
                int folgen = eintrag.optInt("folgen", 0);
                anzeige = folgen + (folgen == 1 ? " Folge" : " Folgen");
            }
            kasten.addView(MobileViews.balken(context, eintrag.optString("titel", "—"), anzeige,
                groesster > 0 ? (float) (wert / groesster) : 0f));
        }
        stuecke.add(kasten);
        return stuecke;
    }

    /* --------------------------------------------------- Der Jahresrückblick */

    /**
     * Die Karten des Jahresrückblicks - dieselbe Abfolge wie am Rechner.
     *
     * <p>Jede Karte fällt weg, wenn ihre Zahl nicht belegt ist. Deshalb hat ein
     * Jahr mit drei Abenden zwei Karten und keine achtzehn leeren.
     */
    static List<Karte> wrapped(Context context, JSONObject daten, int jahr) {
        ArrayList<Karte> seiten = new ArrayList<>();
        boolean zeit = zeitBekannt(daten);
        JSONObject topSerie = erstes(daten.optJSONArray("serien"));
        // Der Film des Jahres ist der meistgesehene - nur wenn einer vorn liegt
        // (statistik.filmDesJahresAus). Sonst kommt die Liste.
        JSONObject topFilm = daten.optJSONObject("filmDesJahres");
        JSONObject ersterTitel = daten.optJSONObject("erster");
        // 1 - Auftakt. Der Zeitraum steht hier und nirgends sonst: er ist die
        // Einschränkung, unter der alles Folgende gilt.
        seiten.add(new Karte("auftakt", karte(context,
            augenbraue(context, "ELFIX Wrapped"),
            zeile(context, String.valueOf(jahr), 56, Theme.TEXT_PRIMARY, true),
            zeile(context, auftakt(daten, jahr), 17, Theme.TEXT_SECONDARY, false),
            zeile(context, zeitraumHinweis(daten, jahr), 12, Theme.TEXT_DISABLED, false))));

        // 2 - Watchtime. Fällt aus, solange nichts gemessen wurde.
        if (zeit) {
            long stunden = Math.round(daten.optDouble("sekunden") / 3600);
            double tage = Math.round(daten.optDouble("sekunden") / 86400 * 10) / 10.0;
            seiten.add(new Karte("zeit", karte(context,
                grosseZahl(context, String.valueOf(stunden), "Stunden"),
                zeile(context, "hast du dieses Jahr mit ELFIX geschaut.", 17, Theme.TEXT_SECONDARY, false),
                tage >= 1
                    ? zeile(context, "Das sind " + zahl(tage) + " Tage am Stück.", 13, Theme.TEXT_DISABLED, false)
                    : null)));
        }

        // 3 - Folgen
        int folgen = daten.optInt("folgen", 0);
        if (folgen > 0) {
            seiten.add(new Karte("folgen", karte(context,
                grosseZahl(context, String.valueOf(folgen), folgen == 1 ? "Folge" : "Folgen"),
                zeile(context, "hast du " + jahr + " angesehen.", 17, Theme.TEXT_SECONDARY, false),
                daten.optDouble("folgenJeTag", 0) > 0
                    ? zeile(context, "Im Schnitt " + zahl(daten.optDouble("folgenJeTag"))
                        + " an jedem Schautag.", 13, Theme.TEXT_DISABLED, false)
                    : null)));
        }

        // 4/5/6 - Abgeschlossenes, je Gattung und nur wenn es etwas gibt.
        JSONObject abschluesse = daten.optJSONObject("abschluesse");
        if (abschluesse != null) {
            abschlussKarte(context, seiten, abschluesse.optInt("serie", 0), "Serie", "Serien",
                "serien");
            abschlussKarte(context, seiten, abschluesse.optInt("film", 0), "Film", "Filme",
                "filme");
            abschlussKarte(context, seiten, abschluesse.optInt("anime", 0), "Anime", "Anime",
                "anime");
        }

        // 7 - Serie und Film des Jahres. Ausgewählt nach geschauter Zeit, und
        // wo die fehlt, nach Folgen - nicht nach einer erfundenen Punktzahl.
        if (topSerie != null) {
            View[] aufloesung = {
                augenbraue(context, "Deine Serie des Jahres"),
                poster(context, topSerie.optString("titel", ""), bild(topSerie)),
                zeile(context, topSerie.optString("titel", "—"), 26, Theme.TEXT_PRIMARY, true),
                zeile(context, titelZahlen(topSerie, zeit), 14, Theme.TEXT_SECONDARY, false)};
            View quiz = quiz(context, topSerie, daten.optJSONArray("serien"), aufloesung);
            seiten.add(new Karte("top-serie", quiz != null ? karte(context, quiz) : karte(context, aufloesung)));
        }
        JSONArray filme = daten.optJSONArray("filme");
        if (topFilm != null) {
            seiten.add(new Karte("top-film", karte(context,
                augenbraue(context, "Dein Film des Jahres"),
                poster(context, topFilm.optString("titel", ""), bild(topFilm)),
                zeile(context, topFilm.optString("titel", "—"), 26, Theme.TEXT_PRIMARY, true),
                zeile(context, topFilm.optInt("ansichten", 1) + "× gesehen", 14, Theme.TEXT_SECONDARY, false))));
        } else if (filme != null && filme.length() >= 2) {
            boolean alleEinmal = true;
            for (int i = 0; i < filme.length(); i += 1) {
                JSONObject film = filme.optJSONObject(i);
                if (film != null && film.optInt("ansichten", 0) > 1) alleEinmal = false;
            }
            seiten.add(new Karte("top-film", karte(context,
                augenbraue(context, "Deine Filme " + jahr),
                posterReihe(context, filme, 5),
                zeile(context, alleEinmal ? "Jeder genau einmal – kein Film hat dich ein zweites Mal gepackt."
                    : "Gleichauf – keiner lag vorn.", 15, Theme.TEXT_SECONDARY, false))));
        }

        // Lieblingsfolge.
        JSONObject lieblingsfolge = daten.optJSONObject("lieblingsfolge");
        if (lieblingsfolge != null) {
            seiten.add(new Karte("lieblingsfolge", karte(context,
                augenbraue(context, "Deine Lieblingsfolge"),
                poster(context, lieblingsfolge.optString("titel", ""), bild(lieblingsfolge)),
                zeile(context, lieblingsfolge.optString("titel", ""), 24, Theme.TEXT_PRIMARY, true),
                zeile(context, "Staffel " + lieblingsfolge.optInt("season") + " · Folge "
                    + lieblingsfolge.optInt("episode"), 15, Theme.TEXT_SECONDARY, false),
                grosseZahl(context, String.valueOf(lieblingsfolge.optInt("ansichten")), "× gesehen"))));
        }

        // Eine Staffel komplett mehrfach.
        JSONObject durchlauf = daten.optJSONObject("durchlauf");
        if (durchlauf != null) {
            int mal = durchlauf.optInt("mal");
            seiten.add(new Karte("durchlauf", karte(context,
                augenbraue(context, "Immer wieder von vorn"),
                poster(context, durchlauf.optString("titel", ""), bild(durchlauf)),
                grosseZahl(context, String.valueOf(mal), "× komplett"),
                zeile(context, durchlauf.optString("titel", "") + " · Staffel " + durchlauf.optInt("season")
                    + " – alle " + durchlauf.optInt("folgen") + " Folgen, jede " + mal + "-mal.",
                    15, Theme.TEXT_SECONDARY, false))));
        }

        // Deine Stunde.
        JSONArray stunden = daten.optJSONArray("stunden");
        double stundenSumme = 0;
        int spitze = 0;
        double spitzenWert = -1;
        if (stunden != null) {
            for (int i = 0; i < stunden.length(); i += 1) {
                JSONObject s = stunden.optJSONObject(i);
                if (s == null) continue;
                double wert = s.optDouble("sekunden", 0);
                stundenSumme += wert;
                if (wert > spitzenWert) {
                    spitzenWert = wert;
                    spitze = s.optInt("stunde", i);
                }
            }
        }
        if (zeit && stunden != null && stundenSumme >= 36000) {
            seiten.add(new Karte("stunde", karte(context,
                augenbraue(context, "Deine Stunde"),
                stundenBalken(context, stunden, spitze),
                zeile(context, spitze + " Uhr", 40, Theme.TEXT_PRIMARY, true),
                zeile(context, dauer(spitzenWert) + " deiner Zeit fingen um diese Uhrzeit an – "
                    + Math.round(spitzenWert / stundenSumme * 100) + " % des Jahres.", 15, Theme.TEXT_SECONDARY, false))));
        }

        // Posterwand.
        JSONArray wand = daten.optJSONArray("posterwand");
        if (wand != null && wand.length() >= 8) {
            seiten.add(new Karte("posterwand", karte(context,
                augenbraue(context, "Dein Jahr in Postern"),
                posterGitter(context, wand, 12),
                grosseZahl(context, String.valueOf(daten.optInt("welten")), "Titel"),
                zeile(context, "So viele Welten hast du besucht.", 15, Theme.TEXT_SECONDARY, false))));
        }

        // Dein Jahr in Kapiteln.
        JSONArray kapitel = daten.optJSONArray("kapitel");
        if (kapitel != null && kapitel.length() >= 2) {
            LinearLayout liste = new LinearLayout(context);
            liste.setOrientation(LinearLayout.VERTICAL);
            int ab = Math.max(0, kapitel.length() - 6);
            for (int i = ab; i < kapitel.length(); i += 1) {
                JSONObject k = kapitel.optJSONObject(i);
                if (k == null) continue;
                String von = monatKurz(k.optString("von")), bis = monatKurz(k.optString("bis"));
                liste.addView(titelZeile(context, k.optString("bild", ""), "KAPITEL " + (i - ab + 1) + " · "
                    + von + (von.equals(bis) ? "" : "–" + bis), k.optString("titel", ""), false));
            }
            seiten.add(new Karte("kapitel", karte(context,
                augenbraue(context, "Dein " + jahr + " in Kapiteln"), liste)));
        }

        // Top 5 als Countdown.
        JSONArray serienListe = daten.optJSONArray("serien");
        if (serienListe != null && serienListe.length() >= 3) {
            LinearLayout liste = new LinearLayout(context);
            liste.setOrientation(LinearLayout.VERTICAL);
            int anzahl = Math.min(5, serienListe.length());
            for (int i = 0; i < anzahl; i += 1) {
                JSONObject s = serienListe.optJSONObject(i);
                if (s == null) continue;
                View z = titelZeile(context, bild(s), "#" + (i + 1) + " · " + titelZahlen(s, zeit),
                    s.optString("titel", ""), i == 0);
                // Platz 5 zuerst, Platz 1 zuletzt.
                final long verzug = 250L + (anzahl - 1 - i) * 450L;
                spaeter(z, () -> {
                    z.setAlpha(0f);
                    z.setTranslationX(-MobileViews.dp(context, 40));
                    z.animate().alpha(1f).translationX(0).setStartDelay(verzug).setDuration(450).start();
                });
                liste.addView(z);
            }
            seiten.add(new Karte("countdown", karte(context, augenbraue(context, "Deine Top 5"), liste)));
        }

        // Der Kassenbon.
        JSONArray alleTitel = daten.optJSONArray("titel");
        if (alleTitel != null && alleTitel.length() >= 3) {
            seiten.add(new Karte("kassenbon", karte(context, kassenbon(context, daten, jahr, zeit, alleTitel))));
        }

        // 8 - Genre des Jahres samt Verfolgerfeld.
        JSONArray genres = daten.optJSONArray("genres");
        if (genres != null && genres.length() > 0) {
            JSONObject erste = genres.optJSONObject(0);
            LinearLayout liste = new LinearLayout(context);
            liste.setOrientation(LinearLayout.VERTICAL);
            for (int i = 0; i < Math.min(3, genres.length()); i += 1) {
                JSONObject genre = genres.optJSONObject(i);
                if (genre == null) continue;
                liste.addView(zeile(context, (i + 1) + ". " + genre.optString("label", "—"),
                    16, i == 0 ? Theme.TEXT_PRIMARY : Theme.TEXT_SECONDARY, i == 0));
            }
            seiten.add(new Karte("genre", karte(context,
                zeile(context, "Du warst dieses Jahr eindeutig auf "
                    + (erste == null ? "—" : erste.optString("label", "—")) + ".",
                    19, Theme.TEXT_PRIMARY, false),
                liste, null)));
        }

        // 9 - Der Mix in Prozent. Nur wo Zeit gemessen wurde: eine
        // Prozentangabe auf Titelzahlen wäre eine andere Aussage, die genauso
        // aussieht.
        List<int[]> mixWerte = new ArrayList<>();
        List<String> mixNamen = new ArrayList<>();
        mix(daten, zeit, mixNamen, mixWerte);
        if (mixNamen.size() >= 2) {
            LinearLayout kasten = new LinearLayout(context);
            kasten.setOrientation(LinearLayout.VERTICAL);
            for (int i = 0; i < mixNamen.size(); i += 1) {
                int prozent = mixWerte.get(i)[0];
                kasten.addView(MobileViews.balken(context, mixNamen.get(i), prozent + " %",
                    prozent / 100f));
            }
            seiten.add(new Karte("mix", karte(context,
                augenbraue(context, "Dein " + jahr + " Mix"), kasten, null)));
        }

        // 10 - Strecke
        JSONObject strecke = daten.optJSONObject("strecke");
        if (strecke != null && strecke.optInt("tage", 0) >= 2) {
            seiten.add(new Karte("streak", karte(context,
                zeile(context, "Du konntest " + strecke.optInt("tage")
                    + " Tage nicht aufhören.", 19, Theme.TEXT_PRIMARY, false),
                grosseZahl(context, String.valueOf(strecke.optInt("tage")), "Tage am Stück"),
                zeile(context, "Deine längste Strecke ohne Pause.", 13, Theme.TEXT_DISABLED, false))));
        }

        // 11 und 12 - Wochentag und Rekordtag sind zwei verschiedene Dinge und
        // stehen deshalb auf zwei Karten.
        JSONObject besterWochentag = daten.optJSONObject("aktivsterWochentag");
        if (besterWochentag != null) {
            String tag = wochentag(besterWochentag.optInt("tag", -1));
            seiten.add(new Karte("wochentag", karte(context,
                zeile(context, tag + " war dein Tag.", 22, Theme.TEXT_PRIMARY, true),
                zeile(context, besterWochentag.optDouble("sekunden", 0) > 0
                    ? "Insgesamt " + dauer(besterWochentag.optDouble("sekunden")) + " an " + tag + "en."
                    : besterWochentag.optInt("folgen") + " Folgen an " + tag + "en.",
                    14, Theme.TEXT_SECONDARY, false), null)));
        }
        JSONObject besterTag = daten.optJSONObject("aktivsterTag");
        if (besterTag != null) {
            seiten.add(new Karte("rekordtag", karte(context,
                augenbraue(context, "Dein intensivster Tag"),
                zeile(context, datum(besterTag.optString("tag"), true), 26, Theme.TEXT_PRIMARY, true),
                zeile(context, besterTag.optDouble("sekunden", 0) > 0
                    ? dauer(besterTag.optDouble("sekunden"))
                    : besterTag.optInt("folgen") + " Folgen", 14, Theme.TEXT_SECONDARY, false))));
        }

        // 13 - Längste Sitzung
        if (zeit && daten.optDouble("laengsteSitzung", 0) >= 1800) {
            seiten.add(new Karte("session", karte(context,
                zeile(context, "Nur noch eine Folge?", 19, Theme.TEXT_PRIMARY, false),
                grosseZahl(context, dauer(daten.optDouble("laengsteSitzung")), ""),
                zeile(context, "Deine längste Sitzung am Stück.", 13, Theme.TEXT_DISABLED, false))));
        }

        // 14 - Tageszeit. Nur bei gemessener Zeit und genug Sitzungen: aus fünf
        // Abenden folgt kein Typ.
        String[] tageszeit = tageszeit(daten, zeit);
        if (tageszeit != null) {
            seiten.add(new Karte("tageszeit", karte(context,
                zeile(context, "Du bist " + tageszeit[0] + " " + tageszeit[1] + ".",
                    22, Theme.TEXT_PRIMARY, true),
                grosseZahl(context, tageszeit[2], "%"),
                zeile(context, "deiner Zeit lagen " + tageszeit[3] + ".", 13, Theme.TEXT_DISABLED, false))));
        }

        // 15 - Wiederholungen, nur wenn es welche gab.
        JSONObject oft = erstes(daten.optJSONArray("wiederholteste"));
        if (oft != null) {
            seiten.add(new Karte("rewatch", karte(context,
                zeile(context, "Das kam dir bekannt vor …", 19, Theme.TEXT_SECONDARY, false),
                poster(context, oft.optString("titel", ""), bild(oft)),
                zeile(context, oft.optString("titel", "—"), 26, Theme.TEXT_PRIMARY, true),
                zeile(context, oft.optString("wiederholtText", oft.optInt("wiederholungen") + "×") + " noch einmal gesehen.",
                    14, Theme.TEXT_SECONDARY, false))));
        }

        // 16 - Monat des Jahres.
        JSONObject besterMonat = daten.optJSONObject("aktivsterMonat");
        JSONArray monate = daten.optJSONArray("monate");
        if (besterMonat != null && monate != null && monate.length() >= 2) {
            seiten.add(new Karte("monat", karte(context,
                zeile(context, monatName(besterMonat.optString("monat"))
                    + " war dein stärkster Monat.", 20, Theme.TEXT_PRIMARY, true),
                zeile(context, besterMonat.optDouble("sekunden", 0) > 0
                    ? dauer(besterMonat.optDouble("sekunden"))
                    : besterMonat.optInt("folgen") + " Folgen", 14, Theme.TEXT_SECONDARY, false),
                monatsreihe(context, monate))));
        }

        // 17 - Anfang und Ende. Solange das Jahr läuft, ist der letzte Titel
        // nur der bisher letzte - alles andere wäre eine Behauptung über die
        // Zukunft.
        JSONObject erster = ersterTitel;
        JSONObject letzter = daten.optJSONObject("letzter");
        if (erster != null) {
            seiten.add(new Karte("erster", karte(context,
                augenbraue(context, "So hat dein Jahr begonnen"),
                poster(context, erster.optString("titel", ""), bild(erster)),
                zeile(context, erster.optString("titel", "—"), 24, Theme.TEXT_PRIMARY, true),
                zeile(context, datum(erster.optString("wann"), true), 14, Theme.TEXT_SECONDARY, false))));
        }
        if (letzter != null && (erster == null
            || !letzter.optString("titel").equals(erster.optString("titel")))) {
            boolean laeuftNoch = java.util.Calendar.getInstance().get(java.util.Calendar.YEAR) == jahr;
            seiten.add(new Karte("letzter", karte(context,
                augenbraue(context, laeuftNoch ? "Dein bisher letzter Titel"
                    : "Und damit hast du das Jahr beendet"),
                poster(context, letzter.optString("titel", ""), bild(letzter)),
                zeile(context, letzter.optString("titel", "—"), 24, Theme.TEXT_PRIMARY, true),
                zeile(context, datum(letzter.optString("wann"), true), 14, Theme.TEXT_SECONDARY, false))));
        }

        // Gemeinsam geschaut - dieselbe Schwelle wie am Rechner: fünf Stunden,
        // nur mit gemessener Zeit.
        JSONObject gemeinsam = daten.optJSONObject("gemeinsam");
        double gemeinsamSekunden = gemeinsam == null ? 0 : gemeinsam.optDouble("sekunden", 0);
        if (zeit && gemeinsamSekunden >= 5 * 3600) {
            long gemeinsamStunden = Math.round(gemeinsamSekunden / 3600);
            long anteil = Math.round(gemeinsamSekunden / daten.optDouble("sekunden") * 100);
            JSONArray raeume = gemeinsam.optJSONArray("raeume");
            int raumAnzahl = raeume == null ? 0 : raeume.length();
            JSONObject zusammen = erstes(gemeinsam.optJSONArray("titel"));
            seiten.add(new Karte("gemeinsam", karte(context,
                augenbraue(context, "Nicht allein"),
                grosseZahl(context, String.valueOf(gemeinsamStunden),
                    gemeinsamStunden == 1 ? "Stunde gemeinsam" : "Stunden gemeinsam"),
                zeile(context, anteil + " % deiner Zeit liefen in einer Watchparty"
                    + (raumAnzahl > 1 ? " – verteilt auf " + raumAnzahl + " Räume."
                        : raumAnzahl == 1 ? " im Raum " + raeume.optString(0) + "." : "."),
                    17, Theme.TEXT_SECONDARY, false),
                zusammen == null ? null : zeile(context, "Am meisten zusammen: "
                    + zusammen.optString("titel", "") + " · " + dauer(zusammen.optDouble("sekunden")),
                    13, Theme.TEXT_DISABLED, false))));
        }

        // Rekordtag eines Titels.
        JSONObject binge = daten.optJSONObject("bingeRekord");
        if (binge != null && binge.optInt("folgen", 0) >= 5) {
            seiten.add(new Karte("binge", karte(context,
                augenbraue(context, "Nur noch eine Folge …"),
                poster(context, binge.optString("titel", ""), bild(binge)),
                grosseZahl(context, String.valueOf(binge.optInt("folgen")),
                    "Folgen " + binge.optString("titel", "")),
                zeile(context, "an einem einzigen Tag – am " + datum(binge.optString("tag"), false) + ".",
                    15, Theme.TEXT_SECONDARY, false))));
        }

        // Der Schau-Typ (Regel: statistik.zuschauerTyp).
        JSONObject typ = daten.optJSONObject("typ");
        if (typ != null && !typ.optString("name", "").isEmpty()) {
            seiten.add(new Karte("typ", karte(context,
                augenbraue(context, "Dein Schau-Typ"),
                zeile(context, typ.optString("name"), 40, Theme.TEXT_PRIMARY, true),
                zeile(context, typ.optString("satz", ""), 17, Theme.TEXT_SECONDARY, false))));
        }

        // 18 - Was sonst noch auffiel. Nur Sätze, deren Zahl eindeutig ist.
        List<String> fakten = fakten(daten, zeit);
        if (!fakten.isEmpty()) {
            LinearLayout liste = new LinearLayout(context);
            liste.setOrientation(LinearLayout.VERTICAL);
            for (String satz : fakten) {
                liste.addView(zeile(context, "• " + satz, 15, Theme.TEXT_SECONDARY, false));
            }
            seiten.add(new Karte("fakten", karte(context,
                augenbraue(context, "Nebenbei"), liste, null)));
        }

        // 19 - Das Finale.
        LinearLayout schluss = new LinearLayout(context);
        schluss.setOrientation(LinearLayout.VERTICAL);
        schluss.addView(zeile(context, folgen + (folgen == 1 ? " Folge" : " Folgen"),
            18, Theme.TEXT_PRIMARY, true));
        if (zeit) {
            schluss.addView(zeile(context, dauer(daten.optDouble("sekunden")) + " geschaut",
                18, Theme.TEXT_PRIMARY, true));
        }
        schluss.addView(zeile(context, daten.optInt("tage", 0) + " Schautage",
            18, Theme.TEXT_PRIMARY, true));
        seiten.add(new Karte("finale", karte(context,
            augenbraue(context, "Dein ELFIX " + jahr), schluss,
            zeile(context, "Gemessen, nicht geschätzt.", 12, Theme.TEXT_DISABLED, false))));
        return seiten;
    }

    private static void abschlussKarte(Context context, List<Karte> seiten, int anzahl,
                                       String einzahl, String mehrzahl, String schluessel) {
        if (anzahl <= 0) return;
        seiten.add(new Karte(schluessel, karte(context,
            grosseZahl(context, String.valueOf(anzahl), anzahl == 1 ? einzahl : mehrzahl),
            zeile(context, "hast du abgeschlossen.", 17, Theme.TEXT_SECONDARY, false), null)));
    }

    /** Das Titelbild eines Eintrags der Auswertung - leer, wenn keines dabei ist. */
    private static String bild(JSONObject eintrag) {
        return eintrag == null ? "" : eintrag.optString("bild", "");
    }

    static String auftakt(JSONObject daten, int jahr) {
        if (daten.optInt("tage", 0) >= 200) return jahr + " hast du kaum einen Abend ausgelassen.";
        if (daten.optInt("folgen", 0) >= 300) return jahr + " war ein gutes Jahr zum Schauen.";
        if (daten.optInt("folgen", 0) >= 50) return "Schauen wir uns dein " + jahr + " an.";
        return "Dein " + jahr + ", kurz zusammengefasst.";
    }

    /**
     * Woraus die Zahlen stammen.
     *
     * <p>Der wichtigste Satz der ganzen Ansicht: die Messung läuft erst seit
     * einer bestimmten Fassung, und ein Jahresrückblick, der das verschweigt,
     * behauptet über die Monate davor etwas, das er nicht weiss.
     */
    static String zeitraumHinweis(JSONObject daten, int jahr) {
        String von = daten.optString("von", "");
        String bis = daten.optString("bis", "");
        if (von.length() < 10) return "Noch keine Sätze für " + jahr + ".";
        String spanne = datum(von, false) + " bis " + datum(bis, false);
        int bekannt = daten.optInt("sekundenBekannt", 0);
        int gesamt = daten.optInt("sekundenGesamt", 0);
        if (bekannt >= gesamt) return "Erfasst: " + spanne + ".";
        return "Erfasst: " + spanne + ". Wiedergabezeit für " + bekannt + " von " + gesamt
            + " Sätzen gemessen.";
    }

    static String titelZahlen(JSONObject eintrag, boolean zeit) {
        int folgen = eintrag.optInt("folgen", 0);
        String folgenText = folgen + (folgen == 1 ? " Folge" : " Folgen");
        if (zeit && eintrag.optDouble("sekunden", 0) > 0) {
            return folgenText + "  ·  " + dauer(eintrag.optDouble("sekunden"));
        }
        return folgenText;
    }

    /**
     * Der Mix in Prozent.
     *
     * <p>Jeden Anteil einzeln zu runden ergibt Summen wie 101 Prozent - auf
     * einer Karte, die "dein Mix" heisst, sieht das schlicht falsch aus.
     * Deshalb erst abrunden und die übrigen Punkte an die grössten Reste
     * vergeben: so stimmt die Summe genau, und keine Zahl weicht um mehr als
     * einen Punkt ab. Dieselbe Rechnung wie {@code wrappedMix} am Rechner.
     */
    static void mix(JSONObject daten, boolean zeit, List<String> namen, List<int[]> anteile) {
        JSONArray genres = daten.optJSONArray("genres");
        if (genres == null) return;
        ArrayList<String> rohNamen = new ArrayList<>();
        ArrayList<Double> rohWerte = new ArrayList<>();
        double summe = 0;
        for (int i = 0; i < genres.length(); i += 1) {
            JSONObject genre = genres.optJSONObject(i);
            if (genre == null) continue;
            double wert = genreWert(genre, zeit);
            if (wert <= 0) continue;
            rohNamen.add(genre.optString("label", "—"));
            rohWerte.add(wert);
            summe += wert;
        }
        if (summe <= 0) return;

        int[] prozente = new int[rohWerte.size()];
        double[] reste = new double[rohWerte.size()];
        int vergeben = 0;
        for (int i = 0; i < rohWerte.size(); i += 1) {
            double genau = rohWerte.get(i) / summe * 100;
            prozente[i] = (int) Math.floor(genau);
            reste[i] = genau - prozente[i];
            vergeben += prozente[i];
        }
        int offen = 100 - vergeben;
        while (offen > 0) {
            int beste = -1;
            for (int i = 0; i < reste.length; i += 1) {
                if (reste[i] > 0 && (beste < 0 || reste[i] > reste[beste])) beste = i;
            }
            if (beste < 0) break;
            prozente[beste] += 1;
            reste[beste] = -1;
            offen -= 1;
        }

        int obenSumme = 0;
        for (int i = 0; i < Math.min(4, prozente.length); i += 1) {
            namen.add(rohNamen.get(i));
            anteile.add(new int[]{prozente[i]});
            obenSumme += prozente[i];
        }
        int rest = 100 - obenSumme;
        if (rest >= 3) {
            namen.add("andere");
            anteile.add(new int[]{rest});
        }
    }

    /**
     * Der Tageszeit-Typ.
     *
     * <p>Zwei Bedingungen, damit daraus keine Behauptung wird: es muss
     * gemessene Zeit geben, und der Anteil muss deutlich genug sein.
     *
     * @return {artikel, name, prozent, satz} oder {@code null}
     */
    static String[] tageszeit(JSONObject daten, boolean zeit) {
        if (!zeit || daten.optInt("sitzungen", 0) < 15) return null;
        JSONArray faecher = daten.optJSONArray("tageszeiten");
        if (faecher == null || faecher.length() == 0) return null;
        double gesamt = 0;
        JSONObject beste = null;
        for (int i = 0; i < faecher.length(); i += 1) {
            JSONObject fach = faecher.optJSONObject(i);
            if (fach == null) continue;
            gesamt += fach.optDouble("sekunden", 0);
            if (beste == null || fach.optDouble("sekunden", 0) > beste.optDouble("sekunden", 0)) {
                beste = fach;
            }
        }
        if (gesamt <= 0 || beste == null) return null;
        int prozent = (int) Math.round(beste.optDouble("sekunden") / gesamt * 100);
        if (prozent < 35) return null;
        switch (beste.optString("fach")) {
            case "nacht":
                return new String[]{"eine", "Nachteule", String.valueOf(prozent), "zwischen 22 und 4 Uhr"};
            case "morgen":
                return new String[]{"ein", "Frühaufsteher", String.valueOf(prozent), "vor 12 Uhr"};
            case "nachmittag":
                return new String[]{"ein", "Nachmittagsschauer", String.valueOf(prozent), "zwischen 12 und 18 Uhr"};
            case "abend":
                return new String[]{"ein", "Abendschauer", String.valueOf(prozent), "nach 18 Uhr"};
            default:
                return null;
        }
    }

    static List<String> fakten(JSONObject daten, boolean zeit) {
        ArrayList<String> fakten = new ArrayList<>();
        if (daten.optInt("welten", 0) >= 3) {
            fakten.add("Du warst in " + daten.optInt("welten") + " verschiedenen Titeln unterwegs.");
        }
        if (daten.optInt("marathon", 0) >= 3) {
            fakten.add("Dein längster Marathon: " + daten.optInt("marathon")
                + " Folgen ohne Unterbrechung.");
        }
        if (zeit && daten.optDouble("sitzungsschnitt", 0) >= 600) {
            fakten.add("Deine Sitzungen dauerten im Schnitt "
                + dauer(daten.optDouble("sitzungsschnitt")) + ".");
        }
        if (daten.optDouble("folgenJeTag", 0) >= 2) {
            fakten.add("An einem Schautag liefen im Schnitt "
                + zahl(daten.optDouble("folgenJeTag")) + " Folgen.");
        }
        return fakten.subList(0, Math.min(4, fakten.size()));
    }

    static String monatName(String schluessel) {
        String text = schluessel == null ? "" : schluessel;
        if (text.length() < 7) return "";
        try {
            return MONATE[Math.max(0, Math.min(11, Integer.parseInt(text.substring(5, 7)) - 1))];
        } catch (NumberFormatException fehler) {
            return "";
        }
    }

    private static View monatsreihe(Context context, JSONArray monate) {
        LinearLayout reihe = new LinearLayout(context);
        reihe.setOrientation(LinearLayout.HORIZONTAL);
        reihe.setGravity(Gravity.BOTTOM);
        double groesster = 1;
        for (int i = 0; i < monate.length(); i += 1) {
            JSONObject monat = monate.optJSONObject(i);
            if (monat == null) continue;
            groesster = Math.max(groesster, monatWert(monat));
        }
        for (int i = 0; i < monate.length(); i += 1) {
            JSONObject monat = monate.optJSONObject(i);
            if (monat == null) continue;
            LinearLayout saeule = new LinearLayout(context);
            saeule.setOrientation(LinearLayout.VERTICAL);
            saeule.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);

            View balken = new View(context);
            balken.setBackground(MobileViews.shape(context, Theme.PRIMARY, 3, Color.TRANSPARENT, 0));
            int hoehe = Math.max(4, (int) Math.round(monatWert(monat) / groesster * 60));
            saeule.addView(balken, new LinearLayout.LayoutParams(
                MobileViews.dp(context, 10), MobileViews.dp(context, hoehe)));

            TextName kurz = new TextName(context);
            kurz.setText(kuerze(monatName(monat.optString("monat"))));
            saeule.addView(kurz);

            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
            reihe.addView(saeule, params);
        }
        return reihe;
    }

    private static double monatWert(JSONObject monat) {
        double sekunden = monat.optDouble("sekunden", 0);
        return sekunden > 0 ? sekunden : monat.optInt("folgen", 0);
    }

    private static String kuerze(String wort) {
        return wort.length() > 3 ? wort.substring(0, 3) : wort;
    }

    /** Die kleine Beschriftung unter einer Monatssäule. */
    private static final class TextName extends TextView {
        TextName(Context context) {
            super(context);
            setTextColor(Theme.TEXT_DISABLED);
            setTextSize(10);
            setGravity(Gravity.CENTER);
            setPadding(0, MobileViews.dp(context, 4), 0, 0);
        }
    }

    /* ------------------------------------------------------------ Bausteine */

    private static JSONObject erstes(JSONArray liste) {
        return liste == null || liste.length() == 0 ? null : liste.optJSONObject(0);
    }

    /* ------------------------------------------------- Neue Karten, Helfer */

    /**
     * Bewegungen, die erst laufen, wenn die Karte zu sehen ist. Gebaut werden
     * alle Karten auf einmal; eine Animation, die beim Bauen startet, waere
     * vorbei, bevor man die Karte erreicht. {@link #abspielen} sucht im Baum
     * der gezeigten Karte nach eingetragenen Ansichten und startet sie.
     */
    private static final java.util.WeakHashMap<View, Runnable> BEWEGUNGEN = new java.util.WeakHashMap<>();

    private static void spaeter(View ansicht, Runnable bewegung) {
        BEWEGUNGEN.put(ansicht, bewegung);
    }

    /** Startet die Bewegungen einer gezeigten Karte - von MainActivity.wrappedZeichnen. */
    static void abspielen(View wurzel) {
        if (wurzel == null) return;
        Runnable eigene = BEWEGUNGEN.get(wurzel);
        if (eigene != null) eigene.run();
        if (wurzel instanceof ViewGroup) {
            ViewGroup gruppe = (ViewGroup) wurzel;
            for (int i = 0; i < gruppe.getChildCount(); i += 1) abspielen(gruppe.getChildAt(i));
        }
    }

    private static String monatKurz(String monat) {
        try {
            String name = MONATE[Math.max(0, Math.min(11, Integer.parseInt(monat.substring(5, 7)) - 1))];
            return name.substring(0, Math.min(3, name.length()));
        } catch (Exception fehler) {
            return "";
        }
    }

    /** Ein Ratespiel vor der Aufloesung - drei Titel aus dem eigenen Jahr. */
    private static View quiz(Context context, JSONObject richtig, JSONArray serien, View[] aufloesung) {
        if (serien == null || serien.length() < 3) return null;
        ArrayList<String> optionen = new ArrayList<>();
        for (int i = 0; i < 3; i += 1) optionen.add(serien.optJSONObject(i).optString("titel", ""));
        java.util.Collections.sort(optionen);
        String loesung = richtig.optString("titel", "");
        LinearLayout kasten = new LinearLayout(context);
        kasten.setOrientation(LinearLayout.VERTICAL);
        kasten.addView(augenbraue(context, "Quiz"));
        kasten.addView(zeile(context, "Rate mal: Was war deine Serie des Jahres?", 24, Theme.TEXT_PRIMARY, true));
        for (String option : optionen) {
            TextView knopf = new TextView(context);
            knopf.setText(option);
            knopf.setTextColor(Theme.TEXT_PRIMARY);
            knopf.setTextSize(16);
            knopf.setTypeface(Typeface.DEFAULT_BOLD);
            knopf.setGravity(Gravity.CENTER);
            int rand = MobileViews.dp(context, 14);
            knopf.setPadding(rand, rand, rand, rand);
            knopf.setFocusable(true);
            knopf.setClickable(true);
            android.graphics.drawable.StateListDrawable grund = new android.graphics.drawable.StateListDrawable();
            grund.addState(new int[]{android.R.attr.state_focused},
                MobileViews.shape(context, Theme.PRIMARY_MUTED, 16, Theme.TEXT_PRIMARY, 2));
            grund.addState(new int[]{android.R.attr.state_pressed},
                MobileViews.shape(context, Theme.SURFACE_PRESSED, 16, Theme.PRIMARY, 1));
            grund.addState(new int[]{}, MobileViews.shape(context, Theme.SURFACE, 16, Theme.BORDER, 1));
            knopf.setBackground(grund);
            knopf.setOnClickListener(v -> {
                boolean treffer = option.equals(loesung);
                kasten.removeAllViews();
                TextView urteil = zeile(context, treffer ? "Richtig! 🎉" : "Knapp daneben – es war …", 20, Theme.PRIMARY, true);
                urteil.setGravity(Gravity.CENTER_HORIZONTAL);
                kasten.addView(urteil);
                for (View teil : aufloesung) {
                    if (teil == null) continue;
                    if (teil.getParent() instanceof ViewGroup) ((ViewGroup) teil.getParent()).removeView(teil);
                    mittig(teil);
                    teil.setAlpha(0f);
                    teil.setScaleX(0.9f);
                    teil.setScaleY(0.9f);
                    kasten.addView(teil);
                    teil.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(420).start();
                }
            });
            LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lage.topMargin = MobileViews.dp(context, 10);
            kasten.addView(knopf, lage);
        }
        return kasten;
    }

    /** Mehrere Poster nebeneinander - die Filme ohne Sieger. */
    private static View posterReihe(Context context, JSONArray eintraege, int hoechstens) {
        LinearLayout reihe = new LinearLayout(context);
        reihe.setOrientation(LinearLayout.HORIZONTAL);
        reihe.setGravity(Gravity.CENTER_HORIZONTAL);
        int anzahl = Math.min(hoechstens, eintraege.length());
        for (int i = 0; i < anzahl; i += 1) {
            JSONObject e = eintraege.optJSONObject(i);
            if (e == null) continue;
            FrameLayout bild = MobileViews.poster(context, null, e.optString("titel", ""), bild(e), 0, 56, 84, 14f, 0);
            LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(MobileViews.dp(context, 56), MobileViews.dp(context, 84));
            lage.leftMargin = lage.rightMargin = MobileViews.dp(context, 4);
            final long verzug = 150L + i * 110L;
            spaeter(bild, () -> {
                bild.setAlpha(0f);
                bild.setTranslationY(MobileViews.dp(context, 20));
                bild.animate().alpha(1f).translationY(0).setStartDelay(verzug).setDuration(400).start();
            });
            reihe.addView(bild, lage);
        }
        return reihe;
    }

    /** Die Posterwand als Gitter, vier je Reihe. */
    private static View posterGitter(Context context, JSONArray poster, int hoechstens) {
        LinearLayout gitter = new LinearLayout(context);
        gitter.setOrientation(LinearLayout.VERTICAL);
        gitter.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout reihe = null;
        int anzahl = Math.min(hoechstens, poster.length());
        for (int i = 0; i < anzahl; i += 1) {
            if (i % 4 == 0) {
                reihe = new LinearLayout(context);
                reihe.setOrientation(LinearLayout.HORIZONTAL);
                reihe.setGravity(Gravity.CENTER_HORIZONTAL);
                gitter.addView(reihe);
            }
            JSONObject e = poster.optJSONObject(i);
            FrameLayout bild = MobileViews.poster(context, null, e == null ? "" : e.optString("titel", ""),
                e == null ? "" : e.optString("bild", ""), 0, 52, 78, 12f, 0);
            LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(MobileViews.dp(context, 52), MobileViews.dp(context, 78));
            int r = MobileViews.dp(context, 3);
            lage.setMargins(r, r, r, r);
            final long verzug = 60L * i;
            final float drehung = i % 2 == 0 ? -4f : 4f;
            spaeter(bild, () -> {
                bild.setAlpha(0f);
                bild.setRotation(drehung);
                bild.animate().alpha(0.85f).rotation(0f).setStartDelay(verzug).setDuration(380).start();
            });
            reihe.addView(bild, lage);
        }
        return gitter;
    }

    /** 24 Balken, die nacheinander wachsen; die Spitze in der Kartenfarbe. */
    private static View stundenBalken(Context context, JSONArray stunden, int spitze) {
        LinearLayout reihe = new LinearLayout(context);
        reihe.setOrientation(LinearLayout.HORIZONTAL);
        reihe.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        double groesste = 1;
        for (int i = 0; i < stunden.length(); i += 1) {
            JSONObject s = stunden.optJSONObject(i);
            if (s != null) groesste = Math.max(groesste, s.optDouble("sekunden", 0));
        }
        int hoehe = MobileViews.dp(context, 110);
        int[] farben = kartenFarben("stunde");
        for (int i = 0; i < stunden.length(); i += 1) {
            JSONObject s = stunden.optJSONObject(i);
            double wert = s == null ? 0 : s.optDouble("sekunden", 0);
            View balken = new View(context);
            balken.setBackground(MobileViews.shape(context, i == spitze ? farben[1]
                : MobileViews.blend(Theme.TEXT_DISABLED, Theme.SURFACE, 0.2f), 3, Color.TRANSPARENT, 0));
            int h = Math.max(MobileViews.dp(context, 4), (int) Math.round(hoehe * wert / groesste));
            LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(MobileViews.dp(context, 8), h);
            lage.leftMargin = lage.rightMargin = MobileViews.dp(context, 2);
            balken.setPivotY(h);
            final long verzug = 30L * i;
            spaeter(balken, () -> {
                balken.setScaleY(0f);
                balken.animate().scaleY(1f).setStartDelay(verzug).setDuration(450).start();
            });
            reihe.addView(balken, lage);
        }
        reihe.setMinimumHeight(hoehe);
        return reihe;
    }

    /** Eine Zeile mit kleinem Poster, Kopf und Titel - fuer Kapitel und Countdown. */
    private static View titelZeile(Context context, String bildUrl, String kopf, String titel, boolean hervor) {
        LinearLayout zeile = new LinearLayout(context);
        zeile.setOrientation(LinearLayout.HORIZONTAL);
        zeile.setGravity(Gravity.CENTER_VERTICAL);
        int rand = MobileViews.dp(context, 10);
        zeile.setPadding(rand, rand / 2, rand, rand / 2);
        if (hervor) {
            zeile.setBackground(MobileViews.shape(context, MobileViews.blend(Theme.SURFACE, kartenFarben("top-serie")[0], 0.28f),
                14, kartenFarben("top-serie")[0], 1));
        }
        FrameLayout bild = MobileViews.poster(context, null, titel, bildUrl, 0, hervor ? 48 : 38, hervor ? 72 : 57, 12f, 0);
        zeile.addView(bild, new LinearLayout.LayoutParams(MobileViews.dp(context, hervor ? 48 : 38),
            MobileViews.dp(context, hervor ? 72 : 57)));
        LinearLayout text = new LinearLayout(context);
        text.setOrientation(LinearLayout.VERTICAL);
        text.setPadding(MobileViews.dp(context, 12), 0, 0, 0);
        TextView oben = new TextView(context);
        oben.setText(kopf);
        oben.setTextColor(Theme.PRIMARY);
        oben.setTextSize(11);
        oben.setTypeface(Typeface.DEFAULT_BOLD);
        TextView name = new TextView(context);
        name.setText(titel);
        name.setTextColor(Theme.TEXT_PRIMARY);
        name.setTextSize(hervor ? 18 : 15);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setMaxLines(2);
        name.setEllipsize(TextUtils.TruncateAt.END);
        text.addView(oben);
        text.addView(name);
        zeile.addView(text, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lage.topMargin = MobileViews.dp(context, 6);
        zeile.setLayoutParams(lage);
        return zeile;
    }

    /** Der Kassenbon in Schreibmaschinenschrift auf hellem Papier. */
    private static View kassenbon(Context context, JSONObject daten, int jahr, boolean zeit, JSONArray titel) {
        LinearLayout bon = new LinearLayout(context);
        bon.setOrientation(LinearLayout.VERTICAL);
        int rand = MobileViews.dp(context, 18);
        bon.setPadding(rand, rand, rand, rand);
        bon.setBackground(MobileViews.shape(context, 0xFFF6F1E6, 6, Color.TRANSPARENT, 0));
        bon.setRotation(-2f);
        int tinte = 0xFF1C1B19;
        TextView kopf = bonZeile(context, "ELFIX · " + jahr, "", tinte, 18, true);
        kopf.setGravity(Gravity.CENTER_HORIZONTAL);
        bon.addView(kopf);
        bon.addView(bonZeile(context, "SCHAUTAGE", String.valueOf(daten.optInt("tage")), tinte, 13, false));
        bon.addView(bonZeile(context, "--------------------------------", "", tinte, 13, false));
        for (int i = 0; i < Math.min(6, titel.length()); i += 1) {
            JSONObject e = titel.optJSONObject(i);
            if (e == null) continue;
            String rechts = zeit && e.optDouble("sekunden", 0) > 0 ? dauer(e.optDouble("sekunden"))
                : e.optInt("folgen") + " F.";
            bon.addView(bonZeile(context, (i + 1) + ". " + e.optString("titel", ""), rechts, tinte, 13, false));
        }
        bon.addView(bonZeile(context, "--------------------------------", "", tinte, 13, false));
        bon.addView(bonZeile(context, "FOLGEN", String.valueOf(daten.optInt("folgen")), tinte, 13, false));
        if (zeit) bon.addView(bonZeile(context, "SUMME", dauer(daten.optDouble("sekunden")), tinte, 16, true));
        JSONObject typ = daten.optJSONObject("typ");
        if (typ != null) bon.addView(bonZeile(context, "TYP", typ.optString("name", ""), tinte, 13, false));
        TextView dank = bonZeile(context, "▌│█║▌║▌║█│▌║▌│║█▌\nDanke fürs Schauen!", "", tinte, 14, true);
        dank.setGravity(Gravity.CENTER_HORIZONTAL);
        bon.addView(dank);
        spaeter(bon, () -> {
            bon.setTranslationY(-MobileViews.dp(context, 60));
            bon.setAlpha(0f);
            bon.animate().translationY(0).alpha(1f).setDuration(700).start();
        });
        // In einen Rahmen, damit karte() die Zeilen nicht mittig stellt.
        FrameLayout huelle = new FrameLayout(context);
        huelle.addView(bon, new FrameLayout.LayoutParams(MobileViews.dp(context, 300),
            ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL));
        return huelle;
    }

    private static TextView bonZeile(Context context, String links, String rechts, int farbe, float groesse, boolean fett) {
        TextView zeile = new TextView(context);
        zeile.setText(rechts.isEmpty() ? links : links + "  " + rechts);
        zeile.setTextColor(farbe);
        zeile.setTextSize(groesse);
        zeile.setTypeface(Typeface.create(Typeface.MONOSPACE, fett ? Typeface.BOLD : Typeface.NORMAL));
        zeile.setPadding(0, MobileViews.dp(context, 2), 0, 0);
        return zeile;
    }

    /* --------------------------------------------------- Die Rueckblick-Party */

    /**
     * Eine Vergleichskarte der Party aus der Beschreibung, die
     * {@code wrapped-party.partyKarten} im Kern liefert - dieselbe, aus der der
     * Rechner seine Karten baut.
     */
    static Karte partyKarte(Context context, JSONObject k) {
        ArrayList<View> teile = new ArrayList<>();
        String eyebrow = k.optString("eyebrow", "");
        if (!eyebrow.isEmpty()) teile.add(augenbraue(context, eyebrow));
        String bild = k.optString("bild", "");
        if (!bild.isEmpty()) teile.add(poster(context, k.optString("titel", ""), bild));
        String titel = k.optString("titel", "");
        if (!titel.isEmpty()) teile.add(zeile(context, titel, 30, Theme.TEXT_PRIMARY, true));
        if (k.has("zahl")) {
            teile.add(grosseZahl(context, String.valueOf(Math.round(k.optDouble("zahl", 0))), k.optString("einheit", "")));
        }
        String satz = k.optString("satz", "");
        if (!satz.isEmpty()) teile.add(zeile(context, satz, 16, Theme.TEXT_SECONDARY, false));
        JSONArray zeilen = k.optJSONArray("zeilen");
        String schluessel = "party-" + k.optString("schluessel", "karte");
        if (zeilen != null && zeilen.length() > 0) teile.add(rangliste(context, zeilen, kartenFarben(schluessel)[0]));
        return new Karte(schluessel, karte(context, teile.toArray(new View[0])));
    }

    /** Solange weniger als zwei geteilt haben. */
    static Karte partyWarten(Context context, String raum, List<String> namen, String fehler) {
        String lead = namen.isEmpty()
            ? "Sobald zwei aus der Runde ihren Rückblick teilen, vergleicht ELFIX eure Jahre."
            : TextUtils.join(", ", namen) + (namen.size() == 1 ? " hat" : " haben") + " geteilt. Ab zwei geht es los.";
        return new Karte("party-warten", karte(context,
            augenbraue(context, "Rückblick-Party · Raum " + raum),
            zeile(context, namen.isEmpty() ? "Wer macht mit?" : "Fast da …", 30, Theme.TEXT_PRIMARY, true),
            zeile(context, lead, 16, Theme.TEXT_SECONDARY, false),
            zeile(context, fehler != null && !fehler.isEmpty() ? fehler
                : "Geteilt werden nur Stunden, Folgen, Lieblingstitel und Schau-Typ – nur mit dieser Runde "
                    + "und nur bis zum Neustart des Relays.", 12, Theme.TEXT_DISABLED, false)));
    }

    private static View rangliste(Context context, JSONArray zeilen, int farbe) {
        LinearLayout liste = new LinearLayout(context);
        liste.setOrientation(LinearLayout.VERTICAL);
        liste.setPadding(0, MobileViews.dp(context, 12), 0, 0);
        for (int i = 0; i < zeilen.length(); i += 1) {
            JSONObject z = zeilen.optJSONObject(i);
            if (z == null) continue;
            LinearLayout reihe = new LinearLayout(context);
            reihe.setOrientation(LinearLayout.HORIZONTAL);
            reihe.setGravity(Gravity.CENTER_VERTICAL);
            int rand = MobileViews.dp(context, 12);
            reihe.setPadding(rand, MobileViews.dp(context, 8), rand, MobileViews.dp(context, 8));
            boolean erster = z.optBoolean("erster", false);
            reihe.setBackground(MobileViews.shape(context,
                erster ? MobileViews.blend(Theme.SURFACE, farbe, 0.30f) : MobileViews.blend(Theme.SURFACE, Theme.BACKGROUND, 0.4f),
                12, erster ? farbe : Color.TRANSPARENT, erster ? 1 : 0));
            TextView platz = new TextView(context);
            platz.setText("#" + (i + 1));
            platz.setTextColor(farbe);
            platz.setTextSize(15);
            platz.setTypeface(Typeface.DEFAULT_BOLD);
            reihe.addView(platz, new LinearLayout.LayoutParams(MobileViews.dp(context, 40), ViewGroup.LayoutParams.WRAP_CONTENT));
            TextView name = new TextView(context);
            name.setText(z.optString("name", ""));
            name.setTextColor(Theme.TEXT_PRIMARY);
            name.setTextSize(16);
            name.setTypeface(Typeface.DEFAULT_BOLD);
            name.setSingleLine(true);
            name.setEllipsize(TextUtils.TruncateAt.END);
            reihe.addView(name, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            TextView wert = new TextView(context);
            wert.setText(z.optString("wert", ""));
            wert.setTextColor(Theme.TEXT_SECONDARY);
            wert.setTextSize(13);
            wert.setTypeface(Typeface.DEFAULT_BOLD);
            reihe.addView(wert);
            LinearLayout.LayoutParams lage = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i > 0) lage.topMargin = MobileViews.dp(context, 6);
            liste.addView(reihe, lage);
        }
        return liste;
    }

    static TextView zeile(Context context, String text, float groesse, int farbe, boolean fett) {
        TextView view = new TextView(context);
        view.setText(text);
        view.setTextColor(farbe);
        view.setTextSize(groesse);
        if (fett) view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setPadding(0, MobileViews.dp(context, 6), 0, 0);
        return view;
    }

    /**
     * Die grosse Zahl einer Wrapped-Karte.
     *
     * <p>Zwei Änderungen gegenüber der Statistikseite, und beide stehen so auch
     * am Rechner: die Einheit steht <em>unter</em> der Zahl statt daneben (in
     * einer Zeile bricht "Stunden" neben einer vierstelligen Zahl um), und die
     * Zahl trägt einen Verlauf von der Textfarbe in die Akzentfarbe
     * ({@code .wrapped-huge}).
     *
     * <p>Der Verlauf wird erst gesetzt, wenn die Zahl ihre Breite kennt: ein
     * Farbverlauf ohne Ausdehnung ist eine Farbe. Deshalb hängt er an der
     * Lage und nicht am Bau. {@code invalidate()} zeichnet nur neu und misst
     * nicht - der Horcher ruft sich damit nicht selbst.
     */
    private static View grosseZahl(Context context, String wert, String einheit) {
        LinearLayout kasten = new LinearLayout(context);
        kasten.setOrientation(LinearLayout.VERTICAL);
        kasten.setGravity(Gravity.CENTER_HORIZONTAL);
        final TextView zahl = new TextView(context);
        zahl.setText(wert);
        zahl.setTextColor(Theme.TEXT_PRIMARY);
        zahl.setTextSize(64);
        zahl.setGravity(Gravity.CENTER_HORIZONTAL);
        zahl.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        zahl.addOnLayoutChangeListener((ansicht, links, oben, rechts, unten,
                                        altLinks, altOben, altRechts, altUnten) -> {
            int breite = rechts - links;
            int hoehe = unten - oben;
            if (breite <= 0 || hoehe <= 0) return;
            zahl.getPaint().setShader(new LinearGradient(0, 0, breite, hoehe,
                new int[]{Theme.TEXT_PRIMARY, Theme.PRIMARY}, null, Shader.TileMode.CLAMP));
            zahl.invalidate();
        });
        kasten.addView(zahl);
        if (einheit != null && !einheit.isEmpty()) {
            TextView name = new TextView(context);
            name.setText(einheit);
            name.setTextColor(Theme.TEXT_SECONDARY);
            name.setTextSize(18);
            name.setGravity(Gravity.CENTER_HORIZONTAL);
            name.setTypeface(Typeface.DEFAULT_BOLD);
            kasten.addView(name);
        }
        return kasten;
    }

    /**
     * Die kleine Zeile über einer Karte - "Deine Serie des Jahres".
     *
     * <p>Versal und gesperrt wie am Rechner ({@code .wrapped-eyebrow}). Sie
     * benennt, was folgt, und soll dabei nicht mit dem Titel darunter um die
     * Aufmerksamkeit streiten.
     */
    private static TextView augenbraue(Context context, String text) {
        TextView view = zeile(context, text == null ? "" : text.toUpperCase(Locale.GERMANY),
            11, Theme.PRIMARY, true);
        view.setLetterSpacing(0.18f);
        return view;
    }

    /**
     * Das Titelbild als Poster - auf den beiden Karten "des Jahres".
     *
     * <p>Derselbe Bildkasten wie auf jeder Kachel ({@link MobileViews#poster}),
     * und damit auch derselbe Rückfall: ohne Bild stehen die Anfangsbuchstaben
     * des Titels da statt einer leeren Fläche.
     */
    private static View poster(Context context, String titel, String bildUrl) {
        FrameLayout bild = MobileViews.poster(context, null, titel, bildUrl, 0,
            POSTER_BREITE_DP, POSTER_HOEHE_DP, 34f, 0);
        LinearLayout kasten = new LinearLayout(context);
        kasten.setOrientation(LinearLayout.VERTICAL);
        kasten.setGravity(Gravity.CENTER_HORIZONTAL);
        kasten.setPadding(0, MobileViews.dp(context, 4), 0, MobileViews.dp(context, 10));
        kasten.addView(bild, new LinearLayout.LayoutParams(
            MobileViews.dp(context, POSTER_BREITE_DP), MobileViews.dp(context, POSTER_HOEHE_DP)));
        return kasten;
    }

    /**
     * Eine Karte des Jahresrückblicks - ohne Bild.
     *
     * <p>Beliebig viele Zeilen, und {@code null} fällt weg. Genau das braucht
     * jede Karte hier: sie hat einen Platz für eine Zahl, die es vielleicht
     * nicht gibt, und dann soll dort nichts stehen - kein leerer Abstand und
     * erst recht keine Null.
     */
    /**
     * Eine Karte des Jahresrückblicks.
     *
     * <p><b>Ohne Titelbild, und das ist der Punkt.</b> Hinter den Karten lag
     * einmal je Karte ein anderes Poster, dann - gegen die Unruhe, die das
     * machte - überall dasselbe: das der Serie des Jahres. Beides war falsch,
     * und der zweite Versuch schlimmer als der erste.
     *
     * <p>Gemeldet als „dann weiss man ja schon, was man als Serie hat". Die
     * Karte „Deine Serie des Jahres" ist die Pointe des ganzen Rückblicks, und
     * ein weichgezeichnetes Poster auf Karte eins nimmt sie vorweg. Wer eine
     * Serie geschaut hat, erkennt sie auch verwaschen - das Bild war stark
     * genug, um die Stimmung zu tragen, also stark genug, um zu verraten.
     *
     * <p>Geblieben ist der eigene Verlauf der Karte. Er ist auf jeder derselbe,
     * kostet nichts und verrät nichts; die Poster stehen weiterhin auf den
     * Karten, die von einem Titel handeln - dort, wo sie hingehören, und wo sie
     * jetzt sogar mehr auffallen, weil nichts mehr dagegen anläuft.
     *
     * <p>Die Höhe steht nicht fest: die Karte füllt, was ihr das Gerüst lässt
     * ({@code MainActivity.wrappedGeruest}), und was darin nicht aufgeht, rollt
     * innerhalb der Karte.
     */

    private static View karte(Context context, View... zeilen) {
        FrameLayout rahmen = new FrameLayout(context);
        final int radius = MobileViews.dp(context, MobileViews.CARD_RADIUS);
        rahmen.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View ansicht, Outline umriss) {
                umriss.setRoundRect(0, 0, ansicht.getWidth(), ansicht.getHeight(), radius);
            }
        });
        // Ohne den Zuschnitt stehen die Ecken des Bildes über den runden Ecken
        // der Karte - derselbe Rand wie bei den Kacheln der Startseite.
        rahmen.setClipToOutline(true);

        GradientDrawable grund = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{
                MobileViews.blend(Theme.SURFACE_ELEVATED, Theme.PRIMARY_DEEP, 0.16f),
                Theme.SURFACE,
                MobileViews.blend(Theme.SURFACE, Theme.BACKGROUND, 0.55f)});
        grund.setCornerRadius(radius);
        grund.setStroke(MobileViews.dp(context, 1), Theme.BORDER);
        rahmen.setBackground(grund);

        LinearLayout inhalt = new LinearLayout(context);
        inhalt.setOrientation(LinearLayout.VERTICAL);
        inhalt.setGravity(Gravity.CENTER);
        inhalt.setPadding(MobileViews.dp(context, 24), MobileViews.dp(context, 30),
            MobileViews.dp(context, 24), MobileViews.dp(context, 30));
        for (View zeile : zeilen) {
            if (zeile == null) continue;
            mittig(zeile);
            inhalt.addView(zeile, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }

        // Was nicht aufgeht, rollt <em>in</em> der Karte.
        //
        // Vorher rollte die ganze Seite, und daran hingen die Knoepfe: bei
        // einer langen Karte - der Mix, die Monatsreihe, die Nebenbei-Liste -
        // standen "Zurueck" und "Weiter" unter dem Falz. Jetzt bleibt die
        // Leiste stehen, und nur der Text darin bewegt sich.
        //
        // {@code setFillViewport} ist der Grund, warum eine kurze Karte
        // trotzdem mittig steht: ohne das bekaeme der Inhalt nur seine eigene
        // Hoehe, und die Zahl klebte oben an der Kante.
        android.widget.ScrollView rolle = new android.widget.ScrollView(context);
        rolle.setFillViewport(true);
        // Am Fernseher zieht der Fokus die Rolle sonst an sich, und das
        // Steuerkreuz haengt in der Karte fest, statt auf "Weiter" zu gehen.
        rolle.setFocusable(false);
        rolle.setVerticalScrollBarEnabled(false);
        rolle.addView(inhalt, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        rahmen.addView(rolle, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return rahmen;
    }

    /**
     * Eine Zeile der Karte mittig stellen.
     *
     * <p>Die Bausteine sind dieselben wie auf der Statistikseite, und dort
     * stehen sie linksbündig - eine Tabelle liest man an ihrer linken Kante.
     * Eine Wrapped-Karte ist keine Tabelle, sondern ein Satz mit einer Zahl;
     * mittig ist dort die Form, die der Rechner auch benutzt.
     *
     * <p>Eine Ebene tief, nicht rekursiv: was hier hereinkommt, ist entweder
     * ein Text oder ein Kasten mit Texten. Balken und Monatsreihen füllen die
     * Breite und sollen von der Mitte nichts wissen.
     */
    private static void mittig(View ansicht) {
        if (ansicht instanceof TextView) {
            ((TextView) ansicht).setGravity(Gravity.CENTER_HORIZONTAL);
            return;
        }
        if (!(ansicht instanceof LinearLayout)) return;
        LinearLayout kasten = (LinearLayout) ansicht;
        if (kasten.getOrientation() == LinearLayout.HORIZONTAL) {
            kasten.setGravity(kasten.getGravity() | Gravity.CENTER_HORIZONTAL);
            return;
        }
        kasten.setGravity(Gravity.CENTER_HORIZONTAL);
        for (int i = 0; i < kasten.getChildCount(); i += 1) {
            View kind = kasten.getChildAt(i);
            if (kind instanceof TextView) ((TextView) kind).setGravity(Gravity.CENTER_HORIZONTAL);
        }
    }

    private static void kopfZahl(Context context, LinearLayout reihe, String wert, String label) {
        LinearLayout block = new LinearLayout(context);
        block.setOrientation(LinearLayout.VERTICAL);
        TextView zahl = new TextView(context);
        zahl.setText(wert);
        zahl.setTextColor(Theme.TEXT_PRIMARY);
        zahl.setTextSize(24);
        zahl.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        block.addView(zahl);
        TextView name = new TextView(context);
        name.setText(label);
        name.setTextColor(Theme.TEXT_SECONDARY);
        name.setTextSize(12);
        // Zwei Zeilen statt einer: Der Titel eines Balkens.
        name.setMaxLines(2);
        name.setEllipsize(TextUtils.TruncateAt.END);
        block.addView(name);
        reihe.addView(block, new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1));
    }

    private static TextView satz(Context context, String text, int farbe, float groesse) {
        TextView view = new TextView(context);
        view.setText(text);
        view.setTextColor(farbe);
        view.setTextSize(groesse);
        view.setPadding(0, MobileViews.dp(context, 10), 0, 0);
        return view;
    }

    private static TextView ueberschrift(Context context, String text) {
        TextView view = new TextView(context);
        view.setText(text);
        view.setTextColor(Theme.TEXT_PRIMARY);
        view.setTextSize(17);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setPadding(0, MobileViews.dp(context, 20), 0, MobileViews.dp(context, 4));
        return view;
    }

    private static LinearLayout kartenKasten(Context context) {
        LinearLayout kasten = new LinearLayout(context);
        kasten.setOrientation(LinearLayout.VERTICAL);
        kasten.setBackground(MobileViews.shape(context, Theme.SURFACE_ELEVATED,
            MobileViews.CARD_RADIUS, Theme.BORDER, 1));
        kasten.setPadding(MobileViews.dp(context, 14), MobileViews.dp(context, 10),
            MobileViews.dp(context, 14), MobileViews.dp(context, 10));
        return kasten;
    }

    /**
     * Ein Raster aus Kacheln.
     *
     * <p>Die Spaltenzahl kommt von aussen: im Hochformat sind zwei richtig, im
     * Querformat passen mehr. Eine feste Zahl wäre auf dem einen Gerät zu eng
     * und auf dem anderen verschenkter Platz.
     */
    static View raster(Context context, List<View> kacheln, int spalten) {
        LinearLayout gitter = new LinearLayout(context);
        gitter.setOrientation(LinearLayout.VERTICAL);
        int stelle = 0;
        while (stelle < kacheln.size()) {
            LinearLayout zeile = new LinearLayout(context);
            zeile.setOrientation(LinearLayout.HORIZONTAL);
            for (int spalte = 0; spalte < spalten; spalte += 1) {
                LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1);
                if (spalte > 0) params.leftMargin = MobileViews.dp(context, MobileViews.ITEM_GAP);
                if (stelle < kacheln.size()) {
                    zeile.addView(kacheln.get(stelle), params);
                } else {
                    // Ein leerer Platz statt einer breiteren letzten Kachel:
                    // sonst springt die Breite in der letzten Zeile.
                    zeile.addView(new View(context), params);
                }
                stelle += 1;
            }
            LinearLayout.LayoutParams zeilenParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            zeilenParams.topMargin = MobileViews.dp(context, MobileViews.ITEM_GAP);
            gitter.addView(zeile, zeilenParams);
        }
        return gitter;
    }

    /** Die Punkte unter einer Karte des Jahresrückblicks. */
    static View punkte(Context context, int anzahl, int aktiv) {
        LinearLayout reihe = new LinearLayout(context);
        reihe.setOrientation(LinearLayout.HORIZONTAL);
        reihe.setGravity(Gravity.CENTER);
        for (int i = 0; i < anzahl; i += 1) {
            View punkt = new View(context);
            punkt.setBackground(MobileViews.shape(context,
                i == aktiv ? Theme.PRIMARY : Theme.BORDER, 3, Color.TRANSPARENT, 0));
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                MobileViews.dp(context, i == aktiv ? 18 : 6), MobileViews.dp(context, 6));
            params.leftMargin = MobileViews.dp(context, 3);
            params.rightMargin = MobileViews.dp(context, 3);
            reihe.addView(punkt, params);
        }
        FrameLayout rahmen = new FrameLayout(context);
        rahmen.addView(reihe, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER));
        return rahmen;
    }
}
