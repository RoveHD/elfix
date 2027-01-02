package local.elflix.android;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/**
 * Die Freunde auf dem Handy: oben, was auf eine Antwort wartet, dann die Leute,
 * ganz unten Code und Einstellungen. Ein Tipp auf einen Freund oeffnet den Chat.
 *
 * <p>Eine Flaeche ueber allem wie {@link ProfilAnsicht}. Gezeichnet wird nur,
 * was der Kern sagt; getippter Text und die Stelle in der Liste bleiben stehen.
 */
final class FreundeAnsicht {
    interface Umgebung {
        void sagen(String text);
        void textFrage(String titel, String hinweis, String vorbelegung, Consumer<String> beiOk);
        void kopieren(String text);
        void teilen(String text);
        /** Einen empfohlenen Titel aufschlagen. */
        void oeffnen(String url, String titel, String anbieter);
        /** Einen empfohlenen Titel auf die Watchlist setzen. */
        void merken(String url, String titel, String bild);
        /** Die Vorschlaege der Startseite - daraus waehlt der Kern die Wischrunde. */
        JSONArray vorschlaege();
        /** Benachrichtigungen bei geschlossener App einstellen; fragt nach dem Recht dafuer. */
        void benachrichtigen(int art);
        /** Die Bildadresse, wenn sie von einem bekannten Anbieter kommt, sonst leer. */
        String bild(String adresse);
    }

    private final Activity activity;
    private final FreundeSteuerung freunde;
    private final Umgebung umgebung;

    private FrameLayout flaeche;
    private LinearLayout kopf;
    private LinearLayout inhalt;
    private ScrollView rolle;
    private int fensterModus;
    /** Leer: die Liste. Sonst die Kennung des aufgeschlagenen Freundes. */
    private String offen = "";
    private boolean vergleichOffen;
    private boolean allesGemeinsame;
    private JSONObject seite;
    private JSONArray rangliste = new JSONArray();
    private String gezeigt = "";
    private String entwurf = "";
    private EditText feld;
    private WischAnsicht wischen;
    /** Aus einer Benachrichtigung: dieses Gespraech, sobald der Kern die Freunde kennt. */
    private String gewuenscht = "";
    /** Gerade eine Runde gestartet: sie geht auf, sobald sie im Verlauf steht. Merkt sich, welche schon da waren. */
    private java.util.Set<String> rundenVorher;

    FreundeAnsicht(Activity activity, FreundeSteuerung freunde, Umgebung umgebung) {
        this.activity = activity;
        this.freunde = freunde;
        this.umgebung = umgebung;
    }

    boolean liegt() {
        return flaeche != null;
    }

    void oeffnenBei(String id) {
        oeffnen();
        if (freund(id) != null) aufschlagen(id);
        else gewuenscht = id;
    }

    /** Ist gerade genau dieses Gespraech zu sehen? Dann braucht es keine Meldung dazu. */
    boolean zeigt(String id) {
        return flaeche != null && !vergleichOffen && !id.isEmpty() && id.equals(offen);
    }

    void oeffnen() {
        if (flaeche == null) {
            ViewGroup wurzel = activity.findViewById(android.R.id.content);
            flaeche = new FrameLayout(activity);
            flaeche.setBackgroundColor(Theme.BACKGROUND);
            flaeche.setClickable(true);
            flaeche.setFitsSystemWindows(true);
            flaeche.setElevation(dp(16));
            wurzel.addView(flaeche, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            flaeche.requestApplyInsets();
            // Das Schreibfeld steht ganz unten: die Seite muss der Tastatur weichen.
            fensterModus = activity.getWindow().getAttributes().softInputMode;
            activity.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        offen = "";
        gewuenscht = "";
        freunde.datenSpaeter();
        neuZeichnen();
        ranglisteHolen();
    }

    void schliessen() {
        if (wischen != null) wischen.schliessen();
        if (flaeche == null) return;
        tastaturZu();
        activity.getWindow().setSoftInputMode(fensterModus);
        if (flaeche.getParent() instanceof ViewGroup) ((ViewGroup) flaeche.getParent()).removeView(flaeche);
        flaeche = null;
        kopf = null;
        inhalt = null;
        rolle = null;
        feld = null;
        seite = null;
        offen = "";
        entwurf = "";
    }

    boolean zurueckTaste() {
        if (wischen != null && wischen.liegt()) {
            wischen.schliessen();
            return true;
        }
        if (flaeche == null) return false;
        if (offen.isEmpty()) schliessen();
        else zurListe();
        return true;
    }

    /** Der Kern hat etwas Neues. */
    void auffrischen() {
        if (flaeche == null) return;
        if (offen.isEmpty()) {
            if (!gewuenscht.isEmpty() && freund(gewuenscht) != null) {
                String id = gewuenscht;
                gewuenscht = "";
                aufschlagen(id);
            } else zeichnen();
            return;
        }
        if (freund(offen) == null) {
            zurListe();
            return;
        }
        seiteHolen();
    }

    // --- Weg durch die Seiten --------------------------------------------------------

    private void zurListe() {
        tastaturZu();
        offen = "";
        seite = null;
        entwurf = "";
        neuZeichnen();
        ranglisteHolen();
    }

    private void aufschlagen(String id) {
        offen = id;
        vergleichOffen = false;
        allesGemeinsame = false;
        seite = null;
        entwurf = "";
        rundenVorher = null;
        neuZeichnen();
        seiteHolen();
    }

    private void seiteHolen() {
        String id = offen;
        freunde.seite(id, antwort -> {
            if (flaeche == null || !id.equals(offen) || antwort == null) return;
            seite = antwort;
            zeichnen();
            if (rundenVorher == null) return;
            for (JSONObject n : liste(seite, "verlauf")) {
                if (!"wischen".equals(n.optString("art")) || !n.optBoolean("eigen") || rundenVorher.contains(n.optString("id"))) continue;
                rundenVorher = null;
                wischen(n);
                return;
            }
        });
    }

    private void ranglisteHolen() {
        freunde.rangliste(liste -> {
            rangliste = liste;
            if (flaeche != null && offen.isEmpty()) zeichnen();
        });
    }

    private void neuZeichnen() {
        gezeigt = "";
        rolle = null;
        zeichnen();
    }

    /** Nur wenn sich etwas geaendert hat - sonst spraenge die Liste bei jeder Meldung. */
    private void zeichnen() {
        if (flaeche == null) return;
        JSONObject stand = freunde.stand();
        String jetzt = offen + freunde.benachrichtigen() + freunde.benachrichtigenGefragt() + vergleichOffen + allesGemeinsame + stand + seite + (offen.isEmpty() ? rangliste : "");
        if (jetzt.equals(gezeigt)) return;
        gezeigt = jetzt;
        if (rolle == null) geruest();
        int stelle = rolle.getScrollY();
        boolean unten = stelle + rolle.getHeight() >= inhalt.getHeight() - dp(40);
        boolean chat = !offen.isEmpty() && !vergleichOffen;
        kopf.removeAllViews();
        inhalt.removeAllViews();
        if (offen.isEmpty()) {
            kopf.addView(kopfzeile("Freunde", null, this::schliessen, null));
            listeBauen(stand);
        } else {
            JSONObject f = freund(offen);
            if (f == null) return;
            kopf.addView(kopfzeile(f.optString("name"), f, this::zurListe, anker -> freundMenue(anker, f)));
            kopf.addView(reiter(f));
            if (!vergleichOffen && f.optBoolean("post")) kopf.addView(zuZweit(f));
            if (vergleichOffen) vergleichBauen(f);
            else chatBauen(f);
        }
        ScrollView diese = rolle;
        diese.post(() -> diese.scrollTo(0, chat && unten ? Integer.MAX_VALUE / 2 : stelle));
    }

    /** Was beim Auffrischen stehen bleibt - vor allem das Schreibfeld samt Tastatur. */
    private void geruest() {
        flaeche.removeAllViews();
        feld = null;
        LinearLayout spalte = senkrecht();
        flaeche.addView(spalte, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        kopf = senkrecht();
        spalte.addView(kopf);
        rolle = new ScrollView(activity);
        rolle.setVerticalScrollBarEnabled(false);
        inhalt = senkrecht();
        int rand = dp(MobileViews.SCREEN_PADDING);
        inhalt.setPadding(rand, dp(4), rand, dp(28));
        rolle.addView(inhalt, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        spalte.addView(rolle, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        if (!offen.isEmpty() && !vergleichOffen) {
            spalte.addView(schreiben(offen));
            // Geht die Tastatur auf, wird die Flaeche niedriger: das Letzte bleibt zu sehen.
            ScrollView diese = rolle;
            diese.addOnLayoutChangeListener((v, l, o, r, u, altL, altO, altR, altU) -> {
                if (u - o < altU - altO) diese.post(() -> diese.scrollTo(0, Integer.MAX_VALUE / 2));
            });
        }
    }

    // --- Die Liste ---------------------------------------------------------------------

    private void listeBauen(JSONObject stand) {
        boolean an = stand.optBoolean("gewollt");
        if (stand.optBoolean("gast")) {
            hinweis("Als Gast gibt es keine Freunde. Wechsle dafür in ein anderes Profil.");
            return;
        }
        if (!an) {
            hinweis("Schreibt euch, seht, was der andere schaut, vergleicht eure Woche und schaut zusammen.");
            hinweis("Dafür legt ELFIX Name, Farbe und Freundescode dieses Profils auf deinem Relay ab. Vorher wird nichts übertragen.");
            dazu(MobileViews.primaryButton(activity, "Freunde einschalten", () -> tun("schalten", werte(true), "")), 18);
            return;
        }
        // Der eigene Status steht ganz oben.
        LinearLayout status = waagerecht();
        String[][] arten = {{"", "Online"}, {"stoeren", "Nicht stören"}, {"unsichtbar", "Unsichtbar"}};
        for (String[] art : arten) {
            LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, art[0].equals("stoeren") ? 1.3f : 1);
            if (status.getChildCount() > 0) masse.leftMargin = dp(6);
            TextView wahl = knopf(art[1], art[0].equals(stand.optString("status")), () -> auftrag("statusSetzen", art[0], ""));
            wahl.setPadding(dp(4), 0, dp(4), 0);
            status.addView(wahl, masse);
        }
        dazu(status, 4);
        String problem = stand.optString("fehler");
        if (problem.isEmpty() && !stand.optBoolean("verbunden")) problem = "Verbinde mit dem Relay …";
        if (!problem.isEmpty()) hinweis(problem);

        List<JSONObject> termine = liste(stand, "termine");
        for (JSONObject t : termine) {
            if (!"offen".equals(t.optString("stand")) || !t.isNull("ich")) continue;
            person(t, "Will mit dir schauen: " + t.optString("was") + ", " + t.optString("wannText"), null,
                knopf("Zusagen", true, () -> zusagen(t.optString("id"), t.optString("termin"), true)),
                knopf("Ablehnen", false, () -> zusagen(t.optString("id"), t.optString("termin"), false)));
        }
        for (JSONObject p : liste(stand, "fragen")) {
            person(p, "Möchte mitschauen" + zusatz(p), null,
                knopf("Annehmen", true, () -> tun("mitantwort", werte(p.optString("id"), true), "")),
                knopf("Ablehnen", false, () -> tun("mitantwort", werte(p.optString("id"), false), "")));
        }
        for (JSONObject p : liste(stand, "einladungen")) {
            person(p, "Lädt dich zur Watchparty ein" + zusatz(p), null,
                knopf("Mitschauen", true, () -> tun("einladung", werte(p.optString("id"), true), "")),
                knopf("Ablehnen", false, () -> tun("einladung", werte(p.optString("id"), false), "")));
        }
        for (JSONObject p : liste(stand, "anfragen")) {
            person(p, "Möchte mit dir befreundet sein", null,
                knopf("Annehmen", true, () -> auftrag("annehmen", p.optString("id"), "")),
                knopf("Ablehnen", false, () -> auftrag("entfernen", p.optString("id"), "Abgelehnt.")));
        }

        List<JSONObject> leute = liste(stand, "freunde");
        if (!leute.isEmpty() && !freunde.benachrichtigenGefragt()) {
            LinearLayout kasten = kasten();
            kasten.addView(text("Nachrichten aufs Handy?", 16, Theme.TEXT_PRIMARY, true));
            TextView satz = text("Chat, Einladungen und Verabredungen als Benachrichtigung, auch wenn ELFIX zu ist.", 14, Theme.TEXT_SECONDARY, false);
            satz.setPadding(0, dp(4), 0, dp(10));
            kasten.addView(satz);
            LinearLayout reihe = waagerecht();
            reihe.addView(knopf("Einschalten", true, this::benachrichtigenWaehlen));
            reihe.addView(knopf("Nein danke", false, () -> freunde.benachrichtigenSetzen(FreundeWache.AUS)), nebenan());
            kasten.addView(reihe);
            dazu(kasten, 12);
        }
        boolean verabredet = false;
        for (JSONObject t : termine) {
            if ("offen".equals(t.optString("stand")) && t.isNull("ich")) continue;
            if (!verabredet) ueberschrift("Verabredet");
            verabredet = true;
            person(t, t.optString("was") + " · " + t.optString("wannText") + ("offen".equals(t.optString("stand")) ? " · wartet auf Antwort" : ""),
                () -> aufschlagen(t.optString("id")), "jetzt".equals(t.optString("stand")) ? knopf("Starten", true, () -> tun("terminStarten", werte(t.optString("id"), t.optString("termin")), "")) : null);
        }
        int da = 0;
        for (JSONObject f : leute) if (f.optBoolean("online")) da += 1;
        if (leute.isEmpty()) {
            if (stand.optBoolean("verbunden")) hinweis("Noch keine Freunde. Schick jemandem deinen Code oder gib seinen ein.");
        } else {
            ueberschrift(da + " von " + leute.size() + " online");
            for (JSONObject f : leute) {
                String id = f.optString("id");
                TextView mit = f.optBoolean("schaut") && !f.optBoolean("zusammen") ? mitschauKnopf(f) : null;
                person(f, f.optString("lage"), () -> aufschlagen(id), mit);
            }
        }

        if (rangliste.length() > 1) {
            ueberschrift("Diese Woche");
            LinearLayout kasten = kasten();
            for (int i = 0; i < rangliste.length(); i += 1) {
                JSONObject platz = rangliste.optJSONObject(i);
                if (platz == null) continue;
                LinearLayout zeile = waagerecht();
                zeile.setPadding(0, dp(i == 0 ? 0 : 10), 0, 0);
                TextView name = text((i + 1) + ".  " + (platz.optBoolean("ich") ? "Du" : platz.optString("name")), 15,
                    platz.optBoolean("ich") ? Theme.PRIMARY : Theme.TEXT_PRIMARY, true);
                eineZeile(name);
                zeile.addView(name, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
                zeile.addView(text(platz.optInt("folgen") + " Folgen · " + stunden(platz.optLong("sekunden")), 13, Theme.TEXT_SECONDARY, false));
                kasten.addView(zeile);
            }
            dazu(kasten, 8);
        }

        ueberschrift("Freund hinzufügen");
        dazu(MobileViews.primaryButton(activity, "Code eingeben", () -> umgebung.textFrage("Freund hinzufügen", "Freundescode oder Link", "",
            code -> { if (!code.isEmpty()) auftrag("hinzufuegen", code, ""); })), 8);
        String code = stand.optString("code");
        if (!code.isEmpty()) {
            LinearLayout kasten = kasten();
            kasten.addView(text("Dein Freundescode", 13, Theme.TEXT_SECONDARY, false));
            TextView zahl = text(code, 24, Theme.TEXT_PRIMARY, true);
            zahl.setLetterSpacing(0.08f);
            zahl.setTextIsSelectable(true);
            kasten.addView(zahl);
            LinearLayout reihe = waagerecht();
            reihe.setPadding(0, dp(10), 0, 0);
            String link = stand.optString("link");
            reihe.addView(knopf("Teilen", true, () -> umgebung.teilen("Mein Freundescode in ELFIX: " + code + (link.isEmpty() ? "" : "\n" + link))));
            reihe.addView(knopf("Kopieren", false, () -> umgebung.kopieren(code)), nebenan());
            kasten.addView(reihe);
            dazu(kasten, 10);
        }

        ueberschrift("Einstellungen");
        int art = freunde.benachrichtigen();
        LinearLayout meldungen = kasten();
        meldungen.addView(text("Benachrichtigungen, wenn ELFIX zu ist", 16, Theme.TEXT_PRIMARY, true));
        meldungen.addView(text(art == FreundeWache.SOFORT ? "Sofort" : art == FreundeWache.RUHIG ? "Etwa alle 15 Minuten" : "Aus", 13, art == FreundeWache.AUS ? Theme.TEXT_SECONDARY : Theme.PRIMARY, false));
        meldungen.setOnClickListener(v -> benachrichtigenWaehlen());
        dazu(meldungen, 8);
        schalter("Zeigen, was ich schaue", "Freunde sehen Titel und Folge, solange etwas läuft.", stand.optBoolean("teilen"), "teilen");
        schalter("Mit Freunden vergleichen", "Freunde sehen deine Wochenzahlen, Lieblingsgenres und wie weit du bei Serien bist. Verschlüsselt.",
            stand.optBoolean("vergleichen"), "vergleichen");
        for (JSONObject p : liste(stand, "gesendet")) {
            person(p, "Wartet auf Antwort", null, knopf("Zurückziehen", false, () -> auftrag("entfernen", p.optString("id"), "Zurückgezogen.")));
        }
        for (JSONObject p : liste(stand, "blockiert")) {
            person(p, "Blockiert", null, knopf("Freigeben", false, () -> auftrag("freigeben", p.optString("id"), "")));
        }
        leise("Neuen Freundescode holen", () -> frage("Neuen Code holen?", "Der alte Code gilt dann nicht mehr. Deine Freunde bleiben.",
            "Neuer Code", () -> auftrag("neuerCode", "", "")));
        leise("Freunde ausschalten", () -> frage("Freunde ausschalten?", "Du bist für alle offline. Freunde und Code bleiben für später.",
            "Ausschalten", () -> tun("schalten", werte(false), "")));
        leise("Freunde-Profil vom Relay löschen", () -> frage("Freunde-Profil löschen?",
            "Name, Code und alle Freundschaften dieses Profils verschwinden vom Relay. Das lässt sich nicht zurückholen.",
            "Löschen", () -> tun("loeschen", new JSONArray(), "Gelöscht.")));
    }

    /** Eine Karte je Mensch; ein Tipp darauf schlaegt ihn auf. */
    private void person(JSONObject p, String unter, Runnable auf, TextView... knoepfe) {
        LinearLayout karte = senkrecht();
        karte.setPadding(dp(12), dp(10), dp(12), dp(10));
        if (auf == null) karte.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, MobileViews.CARD_RADIUS, Theme.BORDER, 1));
        else {
            MobileViews.addPressFeedback(karte, MobileViews.shape(activity, Theme.SURFACE_ELEVATED, MobileViews.CARD_RADIUS, Theme.BORDER, 1),
                MobileViews.shape(activity, Theme.SURFACE_PRESSED, MobileViews.CARD_RADIUS, Theme.PRIMARY, 1));
            karte.setOnClickListener(v -> auf.run());
        }
        LinearLayout zeile = waagerecht();
        int groesse = dp(44);
        View bild = ProfilAnsicht.bild(activity, p, groesse);
        if (auf != null && !p.optBoolean("online")) bild.setAlpha(0.45f);
        zeile.addView(bild, new LinearLayout.LayoutParams(groesse, groesse));
        LinearLayout texte = senkrecht();
        texte.setPadding(dp(12), 0, dp(8), 0);
        TextView name = text((p.optBoolean("favorit") ? "★ " : "") + p.optString("name"), 16, Theme.TEXT_PRIMARY, true);
        eineZeile(name);
        texte.addView(name);
        TextView lage = text(unter, 13, p.optBoolean("online") ? Theme.PRIMARY : Theme.TEXT_SECONDARY, false);
        lage.setMaxLines(2);
        lage.setEllipsize(TextUtils.TruncateAt.END);
        texte.addView(lage);
        zeile.addView(texte, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        int neu = p.optInt("ungelesen");
        if (neu > 0) {
            TextView zahl = text(String.valueOf(neu), 12, Color.WHITE, true);
            zahl.setPadding(dp(8), dp(3), dp(8), dp(3));
            zahl.setBackground(MobileViews.shape(activity, Theme.PRIMARY_DEEP, 12, Color.TRANSPARENT, 0));
            zahl.setContentDescription(neu + " neue Nachrichten");
            zeile.addView(zahl);
        }
        // Ein einzelner Knopf steht daneben; zwei brauchen ihre eigene Zeile.
        LinearLayout reihe = knoepfe.length == 1 ? zeile : waagerecht();
        for (TextView knopf : knoepfe) if (knopf != null) reihe.addView(knopf, nebenan());
        karte.addView(zeile);
        if (reihe != zeile && reihe.getChildCount() > 0) {
            reihe.setPadding(0, dp(10), 0, 0);
            karte.addView(reihe);
        }
        dazu(karte, 8);
    }

    private TextView mitschauKnopf(JSONObject f) {
        boolean gefragt = f.optBoolean("gefragt");
        TextView knopf = knopf(gefragt ? "Gefragt …" : "Mitschauen", !gefragt, () -> tun("mitschauen", werte(f.optString("id")), ""));
        if (gefragt || f.optBoolean("stoeren")) {
            knopf.setEnabled(false);
            knopf.setAlpha(0.5f);
        }
        return knopf;
    }

    private void benachrichtigenWaehlen() {
        auswahl("Wenn ELFIX zu ist", new String[]{"Sofort – dafür steht dauerhaft eine stille Meldung in der Leiste", "Etwa alle 15 Minuten – schont den Akku", "Aus"},
            nummer -> umgebung.benachrichtigen(nummer == 0 ? FreundeWache.SOFORT : nummer == 1 ? FreundeWache.RUHIG : FreundeWache.AUS));
    }

    private void zusagen(String id, String termin, boolean ja) {
        freunde.auftrag("termin", werte(id, termin, ja), antwort -> {
            umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
            if (ja && antwort.optBoolean("ok")) erinnernAnbieten();
        });
    }

    /** Eine Verabredung ohne Erinnerung ist schnell vergessen - einmal fragen, mehr nicht. */
    private void erinnernAnbieten() {
        if (freunde.benachrichtigenGefragt()) return;
        frage("Soll ELFIX dich erinnern?", "15 Minuten vorher und wenn es losgeht, auch wenn ELFIX zu ist.", "Ja", () -> umgebung.benachrichtigen(FreundeWache.RUHIG));
    }

    // --- Zu zweit: aussuchen und verabreden ---------------------------------------------------

    private View zuZweit(JSONObject f) {
        LinearLayout zeile = waagerecht();
        zeile.setPadding(dp(MobileViews.SCREEN_PADDING), 0, dp(MobileViews.SCREEN_PADDING), dp(8));
        zeile.addView(knopf("Was schauen wir?", false, () -> aussuchen(f)), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        LinearLayout.LayoutParams rechts = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        rechts.leftMargin = dp(8);
        zeile.addView(knopf("Verabreden", false, () -> verabreden(f, null)), rechts);
        return zeile;
    }

    private static int gewischt(JSONObject runde) {
        JSONObject ich = runde.optJSONObject("ich");
        int summe = 0;
        for (String feldName : new String[]{"ja", "nein"}) summe += ich == null || ich.optJSONArray(feldName) == null ? 0 : ich.optJSONArray(feldName).length();
        return summe;
    }

    /** Eine angefangene Runde geht weiter; sonst beginnt eine neue. */
    private void aussuchen(JSONObject f) {
        JSONObject weiter = null;
        java.util.Set<String> da = new java.util.HashSet<>();
        for (JSONObject n : liste(seite, "verlauf")) {
            if (!"wischen".equals(n.optString("art"))) continue;
            da.add(n.optString("id"));
            if (gewischt(n) < liste(n, "titel").size() && System.currentTimeMillis() - n.optLong("at") < 3 * 86_400_000L) weiter = n;
        }
        if (weiter != null) {
            wischen(weiter);
            return;
        }
        rundenVorher = da;
        freunde.auftrag("aussuchen", werte(f.optString("id"), umgebung.vorschlaege()), antwort -> {
            umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
            if (!antwort.optBoolean("ok")) rundenVorher = null;
        });
    }

    private void wischen(JSONObject runde) {
        JSONObject f = freund(offen);
        if (f == null || wischen != null && wischen.liegt()) return;
        tastaturZu();
        wischen = new WischAnsicht(activity, freunde, f, runde, new WischAnsicht.Umgebung() {
            @Override
            public String bild(String adresse) {
                return umgebung.bild(adresse);
            }

            @Override
            public void sagen(String text) {
                umgebung.sagen(text);
            }

            @Override
            public void zusammen(String rundeId, int nr) {
                tun("zusammen", werte(f.optString("id"), rundeId, nr), "");
            }

            @Override
            public void verabreden(JSONObject titel) {
                FreundeAnsicht.this.verabreden(f, titel);
            }

            @Override
            public void geschlossen() {
                if (flaeche != null && !offen.isEmpty()) seiteHolen();
            }
        });
        wischen.oeffnen();
    }

    private void trefferWahl(JSONObject f, JSONObject runde, int nr) {
        JSONObject t = liste(runde, "titel").get(nr);
        auswahl(t.optString("titel"), new String[]{"Jetzt zusammen schauen", "Dafür verabreden", "Allein ansehen", "Auf die Watchlist"}, wahl -> {
            if (wahl == 0) tun("zusammen", werte(f.optString("id"), runde.optString("id"), nr), "");
            else if (wahl == 1) verabreden(f, t);
            else if (wahl == 2) umgebung.oeffnen(t.optString("url"), t.optString("titel"), t.optString("anbieter"));
            else umgebung.merken(t.optString("url"), t.optString("titel"), umgebung.bild(t.optString("bild")));
        });
    }

    /** @param fest ein Titel aus einem Treffer; sonst wird er ausgesucht */
    private void verabreden(JSONObject f, JSONObject fest) {
        if (fest != null) {
            List<JSONObject> einer = new ArrayList<>();
            try {
                einer.add(new JSONObject(fest.toString()).put("serie", !"film".equals(fest.optString("typ"))).put("staffel", 1).put("folge", 1));
            } catch (Exception unmoeglich) {
                return;
            }
            verabredungZeigen(f, einer);
            return;
        }
        freunde.auftrag("titelwahl", new JSONArray(), antwort -> {
            List<JSONObject> titel = liste(antwort, "titel");
            if (titel.isEmpty()) umgebung.sagen("Schau zuerst etwas oder setz einen Titel auf deine Watchlist.");
            else verabredungZeigen(f, titel);
        });
    }

    private void verabredungZeigen(JSONObject f, List<JSONObject> titel) {
        new VerabredungDialog(activity, titel).zeigen(f.optString("name"), was -> freunde.auftrag("verabreden", werte(f.optString("id"), was), antwort -> {
            umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
            if (antwort.optBoolean("ok")) erinnernAnbieten();
        }));
    }

    private View terminKarte(JSONObject n, boolean eigen) {
        String id = offen;
        String nr = n.optString("id");
        String stand = n.optString("stand");
        int leise = eigen ? 0xCCFFFFFF : Theme.TEXT_SECONDARY;
        LinearLayout karte = senkrecht();
        LinearLayout oben = waagerecht();
        oben.addView(MobileViews.poster(activity, null, n.optString("titel"), umgebung.bild(n.optString("bild")), 0, 72, 104, 22, 0), new LinearLayout.LayoutParams(dp(72), dp(104)));
        LinearLayout texte = senkrecht();
        texte.setPadding(dp(12), 0, 0, 0);
        texte.addView(text(eigen ? "Du schlägst vor" : "Zusammen schauen?", 12, leise, false));
        TextView was = text(n.optString("was"), 16, Color.WHITE, true);
        was.setMaxLines(3);
        was.setEllipsize(TextUtils.TruncateAt.END);
        was.setPadding(0, dp(3), 0, dp(3));
        texte.addView(was);
        texte.addView(text(n.optString("wannText"), 14, Color.WHITE, true));
        oben.addView(texte, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        karte.addView(oben);
        if (!n.optString("text").isEmpty()) karte.addView(abstand(text("„" + n.optString("text") + "“", 15, Color.WHITE, false), 10));
        String lage = "";
        TextView links = null;
        TextView rechts = null;
        if ("offen".equals(stand) && n.isNull("ich")) {
            links = knopf("Zusagen", true, () -> zusagen(id, nr, true));
            rechts = knopf("Ablehnen", false, () -> zusagen(id, nr, false));
        } else if ("offen".equals(stand)) {
            lage = "Wartet auf Antwort";
            links = knopf("Zurückziehen", false, () -> zusagen(id, nr, false));
        } else if ("steht".equals(stand)) {
            lage = "✓ Abgemacht";
            links = knopf("Absagen", false, () -> frage("Absagen?", n.optString("was") + ", " + n.optString("wannText"), "Absagen", () -> zusagen(id, nr, false)));
        } else if ("jetzt".equals(stand)) {
            lage = "Es ist so weit.";
            links = knopf("Jetzt starten", true, () -> tun("terminStarten", werte(id, nr), ""));
        } else lage = "vorbei".equals(stand) ? "Vorbei" : n.optBoolean("ich", true) ? "Abgesagt" : "Du hast abgesagt";
        if (!lage.isEmpty()) karte.addView(abstand(text(lage, 13, leise, true), 10));
        if (links != null) {
            LinearLayout knoepfe = waagerecht();
            knoepfe.addView(links, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            if (rechts != null) {
                LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
                masse.leftMargin = dp(8);
                knoepfe.addView(rechts, masse);
            }
            karte.addView(abstand(knoepfe, 10));
        }
        return karte;
    }

    private View rundenKarte(JSONObject n, boolean eigen) {
        JSONObject f = freund(offen);
        List<JSONObject> titel = liste(n, "titel");
        int ich = gewischt(n);
        LinearLayout karte = senkrecht();
        karte.addView(text("🍿 Was schauen wir?", 16, Color.WHITE, true));
        karte.addView(abstand(text(titel.size() + " Vorschläge · du: " + ich + " · " + (f == null ? "" : f.optString("name")) + ": " + n.optInt("erWeit"), 13, eigen ? 0xCCFFFFFF : Theme.TEXT_SECONDARY, false), 3));
        JSONArray treffer = n.optJSONArray("treffer");
        for (int i = 0; f != null && treffer != null && i < treffer.length(); i += 1) {
            int nr = treffer.optInt(i, -1);
            if (nr < 0 || nr >= titel.size()) continue;
            TextView zeile = knopf("♥  " + titel.get(nr).optString("titel"), false, () -> trefferWahl(f, n, nr));
            zeile.setGravity(Gravity.CENTER_VERTICAL);
            zeile.setMaxLines(2);
            zeile.setMinHeight(dp(46));
            zeile.setContentDescription("Treffer: " + titel.get(nr).optString("titel"));
            karte.addView(abstand(zeile, 8));
        }
        if (ich < titel.size()) karte.addView(abstand(knopf(ich > 0 ? "Weiterwischen" : "Loswischen", true, () -> wischen(n)), 10));
        else if ((treffer == null || treffer.length() == 0) && n.optInt("erWeit") >= titel.size()) {
            karte.addView(abstand(text("Diesmal kein Treffer. Startet einfach eine neue Runde.", 13, eigen ? 0xCCFFFFFF : Theme.TEXT_SECONDARY, false), 8));
        }
        return karte;
    }

    private View abstand(View ansicht, int oben) {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.topMargin = dp(oben);
        ansicht.setLayoutParams(masse);
        return ansicht;
    }

    // --- Ein Freund -----------------------------------------------------------------------

    private View reiter(JSONObject f) {
        LinearLayout zeile = waagerecht();
        zeile.setPadding(dp(MobileViews.SCREEN_PADDING), 0, dp(MobileViews.SCREEN_PADDING), dp(8));
        zeile.addView(knopf("Chat", !vergleichOffen, () -> wechseln(false)));
        zeile.addView(knopf("Vergleich", vergleichOffen, () -> wechseln(true)), nebenan());
        zeile.addView(new View(activity), new LinearLayout.LayoutParams(0, 1, 1));
        if (f.optBoolean("schaut") && !f.optBoolean("zusammen")) zeile.addView(mitschauKnopf(f), nebenan());
        else if ((f.optBoolean("online") || f.optBoolean("erreichbar")) && !f.optBoolean("stoeren") && !f.optBoolean("zusammen")) {
            zeile.addView(knopf("Einladen", false, () -> tun("einladen", werte(f.optString("id")), "")), nebenan());
        }
        return zeile;
    }

    private void wechseln(boolean vergleich) {
        if (vergleichOffen == vergleich) return;
        tastaturZu();
        vergleichOffen = vergleich;
        neuZeichnen();
    }

    private void chatBauen(JSONObject f) {
        JSONArray verlauf = seite == null ? null : seite.optJSONArray("verlauf");
        if (verlauf == null) return;
        if (verlauf.length() == 0) {
            hinweis("Noch keine Nachrichten. Nur ihr beide könnt sie lesen; nach 30 Tagen löscht das Relay seine Kopie.");
            return;
        }
        String tag = "";
        for (int i = 0; i < verlauf.length(); i += 1) {
            JSONObject n = verlauf.optJSONObject(i);
            if (n == null) continue;
            String heute = tag(n.optLong("at"));
            if (!heute.equals(tag)) {
                TextView trenner = text(heute, 12, Theme.TEXT_SECONDARY, false);
                trenner.setGravity(Gravity.CENTER);
                dazu(trenner, 14);
                tag = heute;
            }
            blase(n);
        }
    }

    /**
     * Eine Empfehlung: Bild, Titel, Kommentar und zwei Wege.
     *
     * <p>Mit fester Breite. Vorher richtete sich die Blase allein nach dem Knopf,
     * und aus "One Piece (2023)" wurde "One".
     */
    private View empfehlungsKarte(JSONObject n, boolean eigen) {
        String url = n.optString("url");
        String titel = n.optString("titel");
        String bild = umgebung.bild(n.optString("bild"));
        int leise = eigen ? 0xCCFFFFFF : Theme.TEXT_SECONDARY;
        LinearLayout karte = senkrecht();
        LinearLayout oben = waagerecht();
        oben.addView(MobileViews.poster(activity, null, titel, bild, 0, 84, 122, 24, 0),
            new LinearLayout.LayoutParams(dp(84), dp(122)));
        LinearLayout texte = senkrecht();
        texte.setPadding(dp(12), 0, 0, 0);
        texte.addView(text(eigen ? "Du empfiehlst" : "Empfehlung für dich", 12, leise, false));
        TextView name = text(titel, 16, Color.WHITE, true);
        name.setMaxLines(3);
        name.setEllipsize(TextUtils.TruncateAt.END);
        name.setPadding(0, dp(3), 0, dp(3));
        texte.addView(name);
        if (!n.optString("anbieter").isEmpty()) texte.addView(text(n.optString("anbieter"), 12, leise, false));
        oben.addView(texte, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        karte.addView(oben);
        if (!n.optString("text").isEmpty()) {
            TextView wort = text("„" + n.optString("text") + "“", 15, Color.WHITE, false);
            wort.setPadding(0, dp(10), 0, 0);
            karte.addView(wort);
        }
        if (eigen) return karte;
        LinearLayout knoepfe = waagerecht();
        knoepfe.setPadding(0, dp(12), 0, dp(2));
        knoepfe.addView(knopf("Ansehen", true, () -> umgebung.oeffnen(url, titel, n.optString("anbieter"))),
            new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        LinearLayout.LayoutParams rechts = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        rechts.leftMargin = dp(8);
        knoepfe.addView(knopf("Watchlist", false, () -> umgebung.merken(url, titel, bild)), rechts);
        karte.addView(knoepfe);
        return karte;
    }

    private void blase(JSONObject n) {
        boolean eigen = n.optBoolean("eigen");
        LinearLayout blase = senkrecht();
        blase.setPadding(dp(13), dp(9), dp(13), dp(8));
        blase.setBackground(MobileViews.shape(activity, eigen ? Theme.PRIMARY_DEEP : Theme.SURFACE_ELEVATED, 16, eigen ? Color.TRANSPARENT : Theme.BORDER, 1));
        String art = n.optString("art");
        String wort = n.optString("text");
        if ("empfehlung".equals(art)) {
            blase.addView(empfehlungsKarte(n, eigen), new LinearLayout.LayoutParams(dp(272), ViewGroup.LayoutParams.WRAP_CONTENT));
            wort = "";
        } else if ("termin".equals(art) || "wischen".equals(art)) {
            blase.addView("termin".equals(art) ? terminKarte(n, eigen) : rundenKarte(n, eigen), new LinearLayout.LayoutParams(dp(272), ViewGroup.LayoutParams.WRAP_CONTENT));
            wort = "";
        } else if ("reaktion".equals(art)) {
            blase.addView(text(n.optString("titel") + folge(n.optInt("staffel"), n.optInt("folge")), 12, eigen ? Color.WHITE : Theme.TEXT_SECONDARY, false));
            if (n.optBoolean("verdeckt")) wort = "Reaktion verdeckt, bis du die Folge gesehen hast.";
            else if (!n.optString("zeichen").isEmpty()) blase.addView(text(n.optString("zeichen"), 28, Color.WHITE, false));
        }
        if (!wort.isEmpty()) {
            TextView zeile = text(wort, 15, Color.WHITE, false);
            zeile.setMaxWidth(dp(270));
            if ("text".equals(art)) zeile.setTextIsSelectable(true);
            blase.addView(zeile);
        }
        TextView uhr = text(new SimpleDateFormat("HH:mm", Locale.GERMANY).format(new Date(n.optLong("at"))), 11, eigen ? 0xCCFFFFFF : Theme.TEXT_SECONDARY, false);
        uhr.setGravity(Gravity.END);
        blase.addView(uhr);
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.gravity = eigen ? Gravity.END : Gravity.START;
        masse.topMargin = dp(6);
        inhalt.addView(blase, masse);
    }

    private View schreiben(String id) {
        LinearLayout zeile = waagerecht();
        zeile.setPadding(dp(10), dp(8), dp(10), dp(10));
        zeile.setBackgroundColor(Theme.SURFACE);
        TextView mehr = knopf("+", false, null);
        mehr.setContentDescription("Empfehlen oder reagieren");
        mehr.setOnClickListener(v -> {
            JSONObject f = freund(id);
            if (f != null) mehrMenue(v, f);
        });
        zeile.addView(mehr);
        feld = new EditText(activity);
        feld.setText(entwurf);
        feld.setSelection(feld.length());
        feld.setHint("Nachricht");
        feld.setMaxLines(4);
        feld.setTextSize(16);
        feld.setTextColor(Theme.TEXT_PRIMARY);
        feld.setHintTextColor(Theme.TEXT_DISABLED);
        feld.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        feld.setFilters(new InputFilter[]{new InputFilter.LengthFilter(1000)});
        feld.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, 14, Theme.BORDER, 1));
        feld.setPadding(dp(12), dp(10), dp(12), dp(10));
        feld.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void afterTextChanged(Editable s) { entwurf = s.toString(); }
        });
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        masse.setMargins(dp(8), 0, dp(8), 0);
        zeile.addView(feld, masse);
        zeile.addView(knopf("Senden", true, () -> {
            String wort = entwurf.trim();
            if (wort.isEmpty()) return;
            freunde.auftrag("schreiben", werte(id, wort), antwort -> {
                if (!antwort.optBoolean("ok")) {
                    umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
                    return;
                }
                if (!id.equals(offen) || !entwurf.trim().equals(wort)) return;
                entwurf = "";
                if (feld != null) feld.setText("");
            });
        }));
        return zeile;
    }

    private void mehrMenue(View anker, JSONObject f) {
        PopupMenu menue = new PopupMenu(activity, anker);
        menue.getMenu().add(0, 1, 0, "Titel empfehlen");
        menue.getMenu().add(0, 2, 1, "Auf eine Folge reagieren");
        menue.setOnMenuItemClickListener(wahl -> {
            if (wahl.getItemId() == 1) empfehlen(f);
            else reagieren(f);
            return true;
        });
        menue.show();
    }

    private void empfehlen(JSONObject f) {
        List<JSONObject> titel = liste(seite, "titel");
        if (titel.isEmpty()) {
            umgebung.sagen("Schau erst etwas, dann kannst du es empfehlen.");
            return;
        }
        String[] namen = new String[titel.size()];
        for (int i = 0; i < namen.length; i += 1) namen[i] = titel.get(i).optString("titel");
        auswahl("An " + f.optString("name") + " empfehlen", namen, nummer -> umgebung.textFrage(namen[nummer], "Kommentar (freiwillig)", "",
            wort -> tun("empfehlen", werte(f.optString("id"), titel.get(nummer), wort), "")));
    }

    private void reagieren(JSONObject f) {
        List<JSONObject> folgen = liste(seite, "folgen");
        JSONArray zeichen = seite == null ? null : seite.optJSONArray("zeichen");
        if (folgen.isEmpty() || zeichen == null) {
            umgebung.sagen("Dafür musst du erst eine Folge zu Ende schauen.");
            return;
        }
        String[] namen = new String[folgen.size()];
        for (int i = 0; i < namen.length; i += 1) {
            JSONObject folge = folgen.get(i);
            namen[i] = folge.optString("titel") + folge(folge.optInt("staffel"), folge.optInt("folge"));
        }
        String[] wahl = new String[zeichen.length()];
        for (int i = 0; i < wahl.length; i += 1) wahl[i] = zeichen.optString(i);
        auswahl("Auf welche Folge?", namen, nummer -> auswahl(namen[nummer], wahl,
            z -> tun("reagieren", werte(f.optString("id"), folgen.get(nummer), wahl[z], ""), "Reaktion ist raus.")));
    }

    private void freundMenue(View anker, JSONObject f) {
        String id = f.optString("id");
        String name = f.optString("name");
        PopupMenu menue = new PopupMenu(activity, anker);
        menue.getMenu().add(0, 1, 0, "Spitzname");
        menue.getMenu().add(0, 2, 1, f.optBoolean("favorit") ? "Kein Favorit mehr" : "Als Favorit merken");
        menue.getMenu().add(0, 3, 2, f.optBoolean("melden") ? "Nicht mehr melden, wenn online" : "Melden, wenn online");
        menue.getMenu().add(0, 4, 3, f.optBoolean("sicht", true) ? "Nicht zeigen, was ich schaue" : "Zeigen, was ich schaue");
        menue.getMenu().add(0, 5, 4, "Freund entfernen");
        menue.getMenu().add(0, 6, 5, "Blockieren");
        menue.setOnMenuItemClickListener(wahl -> {
            switch (wahl.getItemId()) {
                case 1:
                    umgebung.textFrage("Spitzname für " + f.optString("echt"), "Sieht nur du", f.optString("spitz"), wort -> notiz(id, "spitz", wort));
                    break;
                case 2: notiz(id, "favorit", !f.optBoolean("favorit")); break;
                case 3: notiz(id, "melden", !f.optBoolean("melden")); break;
                case 4: notiz(id, "sicht", !f.optBoolean("sicht", true)); break;
                case 5:
                    frage(name + " entfernen?", "Ihr seht euch nicht mehr, und euer Chat verschwindet hier.", "Entfernen",
                        () -> auftrag("entfernen", id, name + " ist kein Freund mehr."));
                    break;
                default:
                    frage(name + " blockieren?", "Kann dir nichts mehr schicken und dich nicht mehr finden.", "Blockieren",
                        () -> auftrag("blockieren", id, ""));
            }
            return true;
        });
        menue.show();
    }

    private void notiz(String id, String name, Object wert) {
        try {
            tun("notiz", werte(id, new JSONObject().put(name, wert)), "");
        } catch (Exception ignoriert) { }
    }

    // --- Der Vergleich -----------------------------------------------------------------------

    private void vergleichBauen(JSONObject f) {
        String name = f.optString("name");
        JSONObject v = seite == null ? null : seite.optJSONObject("vergleich");
        if (v == null) {
            if (seite != null) hinweis(f.optBoolean("karte") ? "Einen Moment …" : name + " hat „Mit Freunden vergleichen“ noch nicht eingeschaltet.");
            return;
        }
        JSONObject ich = v.optJSONObject("ich");
        JSONObject er = v.optJSONObject("er");
        if (ich == null || er == null) return;
        LinearLayout kasten = kasten();
        LinearLayout kopf = waagerecht();
        kopf.addView(text("Du", 15, Theme.PRIMARY, true), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        kopf.addView(text(name, 15, Theme.TEXT_PRIMARY, true));
        kasten.addView(kopf);
        duell(kasten, "Folgen diese Woche", ich.optJSONObject("woche"), er.optJSONObject("woche"), "folgen", false);
        duell(kasten, "Zeit diese Woche", ich.optJSONObject("woche"), er.optJSONObject("woche"), "sekunden", true);
        duell(kasten, "Folgen insgesamt", ich.optJSONObject("gesamt"), er.optJSONObject("gesamt"), "folgen", false);
        duell(kasten, "Zeit insgesamt", ich.optJSONObject("gesamt"), er.optJSONObject("gesamt"), "sekunden", true);
        duell(kasten, "Zu Ende geschaut", ich.optJSONObject("gesamt"), er.optJSONObject("gesamt"), "fertig", false);
        dazu(kasten, 4);

        List<JSONObject> serien = liste(v, "gemeinsame");
        if (serien.isEmpty()) return;
        ueberschrift("Schaut ihr beide · " + v.optInt("gemeinsamGesamt"));
        String[] gruppen = {name + " ist weiter", "Du bist weiter", "Gleich weit"};
        int verborgen = 0;
        for (int g = 0; g < gruppen.length; g += 1) {
            int vorn = g == 0 ? -1 : g == 1 ? 1 : 0;
            LinearLayout gruppe = null;
            int gezeigte = 0;
            for (JSONObject s : serien) {
                if (Integer.signum(s.optInt("vorn")) != vorn) continue;
                if (!allesGemeinsame && gezeigte >= 4) {
                    verborgen += 1;
                    continue;
                }
                if (gruppe == null) {
                    gruppe = kasten();
                    gruppe.addView(text(gruppen[g], 13, Theme.TEXT_SECONDARY, true));
                }
                TextView titel = text(s.optString("titel"), 15, Theme.TEXT_PRIMARY, true);
                eineZeile(titel);
                titel.setPadding(0, dp(10), 0, 0);
                gruppe.addView(titel);
                String meins = weit(s.optJSONObject("ich"));
                String seins = weit(s.optJSONObject("er"));
                gruppe.addView(text(vorn == 0 ? meins : "Du " + meins + "  ·  " + name + " " + seins, 13, Theme.TEXT_SECONDARY, false));
                gezeigte += 1;
            }
            if (gruppe != null) dazu(gruppe, 8);
        }
        if (verborgen > 0) leise(verborgen + " weitere zeigen", () -> {
            allesGemeinsame = true;
            zeichnen();
        });
    }

    /** Du links, der Freund rechts, dazwischen ein Balken: wer vorn liegt, sieht man ohne zu lesen. */
    private void duell(LinearLayout kasten, String was, JSONObject ich, JSONObject er, String feldName, boolean zeit) {
        long a = ich == null ? 0 : ich.optLong(feldName);
        long b = er == null ? 0 : er.optLong(feldName);
        LinearLayout werte = waagerecht();
        werte.setPadding(0, dp(14), 0, dp(5));
        werte.addView(text(zeit ? stunden(a) : String.valueOf(a), 16, a >= b ? Theme.TEXT_PRIMARY : Theme.TEXT_SECONDARY, true),
            new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        werte.addView(text(was, 12, Theme.TEXT_SECONDARY, false));
        TextView rechts = text(zeit ? stunden(b) : String.valueOf(b), 16, b >= a ? Theme.TEXT_PRIMARY : Theme.TEXT_SECONDARY, true);
        rechts.setGravity(Gravity.END);
        werte.addView(rechts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        kasten.addView(werte);
        LinearLayout balken = waagerecht();
        float summe = a + b;
        float links = summe == 0 ? 0.5f : Math.max(0.02f, Math.min(0.98f, a / summe));
        View teilIch = new View(activity);
        teilIch.setBackground(MobileViews.shape(activity, Theme.PRIMARY, 3, Color.TRANSPARENT, 0));
        View teilEr = new View(activity);
        teilEr.setBackground(MobileViews.shape(activity, Theme.BORDER, 3, Color.TRANSPARENT, 0));
        balken.addView(teilIch, new LinearLayout.LayoutParams(0, dp(6), links));
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(0, dp(6), 1 - links);
        masse.leftMargin = dp(3);
        balken.addView(teilEr, masse);
        kasten.addView(balken);
    }

    // --- Kleinteile -----------------------------------------------------------------------------

    private void tun(String was, JSONArray werte, String gelungen) {
        freunde.auftrag(was, werte, antwort -> {
            String text = antwort.optString("text");
            if (!antwort.optBoolean("ok")) umgebung.sagen(text.isEmpty() ? "Das ging gerade nicht." : text);
            else if (!text.isEmpty() || !gelungen.isEmpty()) umgebung.sagen(text.isEmpty() ? gelungen : text);
        });
    }

    private void auftrag(String art, String wert, String gelungen) {
        tun("auftrag", werte(art, wert), gelungen);
    }

    private static JSONArray werte(Object... werte) {
        return Kern.args(werte);
    }

    private JSONObject freund(String id) {
        for (JSONObject f : liste(freunde.stand(), "freunde")) if (id.equals(f.optString("id"))) return f;
        return null;
    }

    static List<JSONObject> liste(JSONObject satz, String name) {
        List<JSONObject> aus = new ArrayList<>();
        JSONArray roh = satz == null ? null : satz.optJSONArray(name);
        for (int i = 0; roh != null && i < roh.length(); i += 1) if (roh.optJSONObject(i) != null) aus.add(roh.optJSONObject(i));
        return aus;
    }

    private static String zusatz(JSONObject p) {
        return p.optString("titel").isEmpty() ? "" : " · " + p.optString("titel");
    }

    static String folge(int staffel, int folge) {
        return folge > 0 ? " · S" + Math.max(1, staffel) + " F" + folge : "";
    }

    static String weit(JSONObject stand) {
        if (stand == null) return "";
        if (stand.optBoolean("fertig")) return "fertig";
        return stand.optInt("folge") > 0 ? "S" + Math.max(1, stand.optInt("staffel")) + " F" + stand.optInt("folge") : "angefangen";
    }

    static String stunden(long sekunden) {
        long minuten = sekunden / 60;
        return minuten < 60 ? minuten + " Min." : (minuten / 60) + " Std.";
    }

    static String tag(long wann) {
        SimpleDateFormat tag = new SimpleDateFormat("d. MMMM", Locale.GERMANY);
        String text = tag.format(new Date(wann));
        if (text.equals(tag.format(new Date()))) return "Heute";
        return text.equals(tag.format(new Date(System.currentTimeMillis() - 86_400_000L))) ? "Gestern" : text;
    }

    private View kopfzeile(String titel, JSONObject f, Runnable zurueck, Consumer<View> menue) {
        LinearLayout zeile = waagerecht();
        zeile.setPadding(dp(4), dp(4), dp(8), dp(4));
        View pfeil = MobileViews.iconButton(activity, R.drawable.ic_arrow_back, zurueck);
        pfeil.setContentDescription("Zurück");
        zeile.addView(pfeil, new LinearLayout.LayoutParams(dp(MobileViews.TOUCH_TARGET), dp(MobileViews.TOUCH_TARGET)));
        if (f != null) {
            LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(dp(36), dp(36));
            masse.rightMargin = dp(10);
            zeile.addView(ProfilAnsicht.bild(activity, f, dp(36)), masse);
        }
        LinearLayout texte = senkrecht();
        TextView name = text(titel, f == null ? 22 : 17, Theme.TEXT_PRIMARY, true);
        eineZeile(name);
        texte.addView(name);
        if (f != null) {
            TextView lage = text(f.optString("lage"), 12, f.optBoolean("online") ? Theme.PRIMARY : Theme.TEXT_SECONDARY, false);
            eineZeile(lage);
            texte.addView(lage);
        }
        zeile.addView(texte, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        if (menue != null) {
            View mehr = MobileViews.iconButton(activity, R.drawable.ic_more_vert, null);
            mehr.setContentDescription("Mehr zu " + titel);
            mehr.setOnClickListener(menue::accept);
            zeile.addView(mehr, new LinearLayout.LayoutParams(dp(MobileViews.TOUCH_TARGET), dp(MobileViews.TOUCH_TARGET)));
        }
        return zeile;
    }

    private void schalter(String titel, String erklaerung, boolean an, String was) {
        View[] zeile = new View[1];
        zeile[0] = MobileViews.schalterZeile(activity, titel, erklaerung, an, () -> tun(was, werte(!an), ""));
        dazu(zeile[0], 8);
    }

    private void frage(String titel, String text, String ja, Runnable beiJa) {
        AlertDialog dialog = new AlertDialog.Builder(activity).setTitle(titel).setMessage(text)
            .setNegativeButton("Abbrechen", null).setPositiveButton(ja, (welcher, was) -> beiJa.run()).create();
        Bewegung.dialogAuftritt(dialog);
        dialog.show();
    }

    private void auswahl(String titel, String[] namen, Consumer<Integer> fertig) {
        AlertDialog dialog = new AlertDialog.Builder(activity).setTitle(titel)
            .setItems(namen, (welcher, nummer) -> fertig.accept(nummer)).setNegativeButton("Abbrechen", null).create();
        Bewegung.dialogAuftritt(dialog);
        dialog.show();
    }

    private void ueberschrift(String wort) {
        dazu(text(wort, 14, Theme.TEXT_SECONDARY, true), 24);
    }

    private void hinweis(String wort) {
        TextView zeile = text(wort, 15, Theme.TEXT_SECONDARY, false);
        zeile.setLineSpacing(0, 1.15f);
        dazu(zeile, 8);
    }

    private void leise(String wort, Runnable klick) {
        TextView zeile = text(wort, 14, Theme.TEXT_SECONDARY, false);
        zeile.setPadding(0, dp(12), 0, dp(12));
        zeile.setOnClickListener(v -> klick.run());
        dazu(zeile, 2);
    }

    private LinearLayout kasten() {
        LinearLayout kasten = senkrecht();
        kasten.setPadding(dp(14), dp(12), dp(14), dp(14));
        kasten.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, MobileViews.CARD_RADIUS, Theme.BORDER, 1));
        return kasten;
    }

    private void dazu(View ansicht, int oben) {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.topMargin = dp(oben);
        inhalt.addView(ansicht, masse);
    }

    private TextView knopf(String wort, boolean betont, Runnable klick) {
        TextView knopf = text(wort, 14, betont ? Color.WHITE : Theme.TEXT_PRIMARY, true);
        knopf.setGravity(Gravity.CENTER);
        knopf.setMaxLines(1);
        knopf.setMinHeight(dp(40));
        knopf.setMinWidth(dp(44));
        knopf.setPadding(dp(14), 0, dp(14), 0);
        MobileViews.addPressFeedback(knopf,
            MobileViews.shape(activity, betont ? Theme.PRIMARY_DEEP : Theme.SURFACE_ELEVATED, 12, betont ? Color.TRANSPARENT : Theme.BORDER, 1),
            MobileViews.shape(activity, betont ? Theme.PRIMARY : Theme.SURFACE_PRESSED, 12, Theme.PRIMARY, 1));
        if (klick != null) knopf.setOnClickListener(v -> klick.run());
        return knopf;
    }

    private LinearLayout.LayoutParams nebenan() {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.leftMargin = dp(8);
        return masse;
    }

    private TextView text(String inhaltText, int groesse, int farbe, boolean fett) {
        TextView text = new TextView(activity);
        text.setText(inhaltText);
        text.setTextSize(groesse);
        text.setTextColor(farbe);
        if (fett) text.setTypeface(Typeface.DEFAULT_BOLD);
        return text;
    }

    private static void eineZeile(TextView text) {
        text.setMaxLines(1);
        text.setEllipsize(TextUtils.TruncateAt.END);
    }

    private LinearLayout senkrecht() {
        LinearLayout ansicht = new LinearLayout(activity);
        ansicht.setOrientation(LinearLayout.VERTICAL);
        return ansicht;
    }

    private LinearLayout waagerecht() {
        LinearLayout ansicht = new LinearLayout(activity);
        ansicht.setOrientation(LinearLayout.HORIZONTAL);
        ansicht.setGravity(Gravity.CENTER_VERTICAL);
        return ansicht;
    }

    private void tastaturZu() {
        InputMethodManager tastatur = (InputMethodManager) activity.getSystemService(Activity.INPUT_METHOD_SERVICE);
        if (tastatur != null && flaeche != null) tastatur.hideSoftInputFromWindow(flaeche.getWindowToken(), 0);
    }

    private int dp(float wert) {
        return MobileViews.dp(activity, wert);
    }
}
