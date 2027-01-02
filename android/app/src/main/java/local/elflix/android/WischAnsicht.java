package local.elflix.android;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * "Was schauen wir?": ein Stapel Karten ohne Ende, nach rechts ja, nach links
 * nein. Der Freund hat denselben Stapel; was beide moegen, ist ein Match. Was
 * zaehlt und welche Karten kommen, entscheidet der Kern - hier wird gewischt.
 */
final class WischAnsicht {
    interface Umgebung {
        String bild(String adresse);
        void sagen(String text);
        /** Das eigene Profil, fuer das Bild beim Match. */
        JSONObject ich();
        /** Die Reihen der Startseite - die ersten Karten. */
        JSONArray vorschlaege();
        void zusammen(String runde, int nr);
        void verabreden(JSONObject titel);
        void geschlossen();
    }

    private static final int NACHSCHUB_AB = 8;
    private static final float DAHINTER = 0.93f;
    private static final int GRUEN = 0xFF1FC77A;
    private static final int ROT = 0xFFFF4F6D;
    /** Mit dem Zusatz bleibt es ein Zeichen in unserer Farbe; sonst malt Android ein rotes Emoji. */
    static final String HERZ = "♥\uFE0E";
    private static final int GELB = 0xFFF5B72E;

    private final Activity activity;
    private final FreundeSteuerung freunde;
    private final Umgebung umgebung;
    private final JSONObject freund;
    private final boolean weiter;
    private final List<JSONObject> stapel = new ArrayList<>();
    private final Set<String> bekannt = new HashSet<>();
    private final ArrayDeque<JSONObject> zuletzt = new ArrayDeque<>();
    /** Die Karten, die gerade liegen: vorn die naechste, dahinter die uebernaechste. */
    private final Map<String, View> liegend = new HashMap<>();

    private FrameLayout flaeche;
    private FrameLayout buehne;
    private View leer;
    private View match;
    private TextView zurueckKnopf;
    private TextView neinKnopf;
    private TextView jaKnopf;
    private boolean sucht;
    /** Der letzte Versuch brachte nichts Neues: erst auf Wunsch noch einmal. */
    private boolean trocken;
    private String warum = "";

    /**
     * @param karten was im Chat schon offen liegt
     * @param weiter nur weiterwischen; sonst erfaehrt der Freund davon
     */
    WischAnsicht(Activity activity, FreundeSteuerung freunde, JSONObject freund, List<JSONObject> karten, boolean weiter, Umgebung umgebung) {
        this.activity = activity;
        this.freunde = freunde;
        this.freund = freund;
        this.weiter = weiter;
        this.umgebung = umgebung;
        dazu(karten);
    }

    private static String kennung(JSONObject t) {
        return t.optString("runde") + "|" + t.optInt("nr");
    }

    private boolean dazu(List<JSONObject> karten) {
        boolean neu = false;
        for (JSONObject t : karten) {
            if (!bekannt.add(kennung(t))) continue;
            stapel.add(t);
            neu = true;
        }
        return neu;
    }

    boolean liegt() {
        return flaeche != null;
    }

    void oeffnen() {
        flaeche = new FrameLayout(activity);
        flaeche.setBackgroundColor(Theme.BACKGROUND);
        flaeche.setClickable(true);
        flaeche.setFitsSystemWindows(true);
        flaeche.setElevation(dp(20));
        LinearLayout spalte = new LinearLayout(activity);
        spalte.setOrientation(LinearLayout.VERTICAL);
        spalte.setClipChildren(false);
        LinearLayout zeile = new LinearLayout(activity);
        zeile.setGravity(Gravity.CENTER_VERTICAL);
        zeile.setPadding(dp(4), dp(4), dp(16), dp(4));
        View zurueck = MobileViews.iconButton(activity, R.drawable.ic_arrow_back, this::schliessen);
        zurueck.setContentDescription("Zurück");
        zeile.addView(zurueck, new LinearLayout.LayoutParams(dp(MobileViews.TOUCH_TARGET), dp(MobileViews.TOUCH_TARGET)));
        LinearLayout kopf = new LinearLayout(activity);
        kopf.setOrientation(LinearLayout.VERTICAL);
        kopf.addView(text("Was schauen wir?", 20, Theme.TEXT_PRIMARY, true));
        kopf.addView(text(freund.optString("name") + " bekommt dieselben Karten.", 13, Theme.TEXT_SECONDARY, false));
        zeile.addView(kopf, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        spalte.addView(zeile, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        buehne = new FrameLayout(activity);
        buehne.setClipChildren(false);
        spalte.addView(buehne, breit(0, 1));
        LinearLayout unten = new LinearLayout(activity);
        unten.setGravity(Gravity.CENTER);
        unten.setPadding(dp(20), dp(14), dp(20), dp(26));
        zurueckKnopf = rund("↶", "Letzte Karte zurück", GELB, 48, 26, this::zuruecknehmen);
        neinKnopf = rund("✕", "Nein", ROT, 68, 28, () -> waehlen(false));
        jaKnopf = rund(HERZ, "Ja", GRUEN, 68, 28, () -> waehlen(true));
        unten.addView(zurueckKnopf);
        unten.addView(neinKnopf);
        unten.addView(jaKnopf);
        spalte.addView(unten, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        flaeche.addView(spalte, ganz());
        ((ViewGroup) activity.findViewById(android.R.id.content)).addView(flaeche, ganz());
        flaeche.requestApplyInsets();
        // Die Karte richtet sich nach dem Platz, den es wirklich gibt.
        buehne.post(() -> {
            if (flaeche == null) return;
            if (!weiter) nachfuellen(false);
            auslegen();
        });
    }

    void schliessen() {
        if (flaeche == null) return;
        if (flaeche.getParent() instanceof ViewGroup) ((ViewGroup) flaeche.getParent()).removeView(flaeche);
        flaeche = null;
        umgebung.geschlossen();
    }

    // --- Der Stapel ---

    private void nachfuellen(boolean nur) {
        if (sucht) return;
        sucht = true;
        freunde.auftrag("aussuchen", Kern.args(freund.optString("id"), nur, umgebung.vorschlaege()), antwort -> {
            sucht = false;
            if (flaeche == null) return;
            boolean ok = antwort.optBoolean("ok");
            boolean neu = dazu(FreundeAnsicht.liste(antwort.optJSONObject("stapel"), "offen"));
            trocken = !neu && (nur || !ok);
            warum = ok ? "" : antwort.optString("text");
            auslegen();
        });
    }

    /** Vorn die naechste Karte, dahinter schon die uebernaechste: so ist ihr Bild da, wenn sie drankommt. */
    private void auslegen() {
        if (flaeche == null) return;
        List<JSONObject> soll = stapel.subList(0, Math.min(2, stapel.size()));
        Set<String> bleibt = new HashSet<>();
        for (JSONObject t : soll) bleibt.add(kennung(t));
        for (String da : new ArrayList<>(liegend.keySet())) if (!bleibt.contains(da)) buehne.removeView(liegend.remove(da));
        if (leer != null) buehne.removeView(leer);
        leer = null;
        for (int i = 0; i < soll.size(); i += 1) {
            JSONObject t = soll.get(i);
            View karte = liegend.get(kennung(t));
            boolean neu = karte == null;
            if (neu) {
                karte = karteBauen(t);
                buehne.addView(karte, i == 0 ? liegend.size() : 0);
                liegend.put(kennung(t), karte);
            }
            float groesse = i == 0 ? 1 : DAHINTER;
            karte.setElevation(i == 0 ? dp(6) : 0);
            karte.setImportantForAccessibility(i == 0 ? View.IMPORTANT_FOR_ACCESSIBILITY_YES : View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            if (neu) {
                karte.setScaleX(groesse);
                karte.setScaleY(groesse);
            } else karte.animate().scaleX(groesse).scaleY(groesse).setDuration(Bewegung.dauer(activity, 160));
        }
        if (stapel.size() <= NACHSCHUB_AB && !trocken) nachfuellen(true);
        if (stapel.isEmpty()) leerZeigen();
        an(neinKnopf, !stapel.isEmpty());
        an(jaKnopf, !stapel.isEmpty());
        an(zurueckKnopf, !zuletzt.isEmpty());
    }

    private static void an(TextView knopf, boolean an) {
        knopf.setEnabled(an);
        knopf.setAlpha(an ? 1 : 0.35f);
    }

    private void leerZeigen() {
        LinearLayout kasten = new LinearLayout(activity);
        kasten.setOrientation(LinearLayout.VERTICAL);
        kasten.setGravity(Gravity.CENTER);
        kasten.setPadding(dp(32), 0, dp(32), 0);
        View bild = ProfilAnsicht.bild(activity, freund, dp(88));
        kasten.addView(bild, new LinearLayout.LayoutParams(dp(88), dp(88)));
        TextView wort = text(sucht ? "Neue Vorschläge kommen …" : warum.isEmpty() ? "Gerade gibt es keine neuen Vorschläge." : warum, 16, Theme.TEXT_SECONDARY, false);
        wort.setGravity(Gravity.CENTER);
        wort.setPadding(0, dp(18), 0, dp(18));
        kasten.addView(wort);
        if (!sucht) kasten.addView(MobileViews.secondaryButton(activity, "Erneut versuchen", () -> {
            trocken = false;
            auslegen();
        }), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        leer = kasten;
        buehne.addView(kasten, ganz());
    }

    private View karteBauen(JSONObject t) {
        int hoehe = Math.max(dp(160), buehne.getHeight() - dp(12));
        int breite = Math.min(buehne.getWidth() - dp(32), Math.round(hoehe * 0.68f));
        hoehe = Math.min(hoehe, Math.round(breite / 0.68f));
        float dichte = activity.getResources().getDisplayMetrics().density;
        FrameLayout karte = MobileViews.poster(activity, null, t.optString("titel"), umgebung.bild(t.optString("bild")), 0, Math.round(breite / dichte), Math.round(hoehe / dichte), 64, 0);
        LinearLayout schild = new LinearLayout(activity);
        schild.setOrientation(LinearLayout.VERTICAL);
        schild.setPadding(dp(18), dp(72), dp(18), dp(18));
        schild.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{Color.TRANSPARENT, 0xA0000000, 0xE6000000}));
        TextView name = text(t.optString("titel"), 27, Color.WHITE, true);
        name.setMaxLines(3);
        name.setEllipsize(TextUtils.TruncateAt.END);
        schild.addView(name);
        String art = "film".equals(t.optString("typ")) ? "Film" : "anime".equals(t.optString("typ")) ? "Anime" : "serie".equals(t.optString("typ")) ? "Serie" : "";
        String dazu = art + (art.isEmpty() || t.optString("anbieter").isEmpty() ? "" : " · ") + t.optString("anbieter");
        if (!dazu.isEmpty()) schild.addView(text(dazu, 15, 0xE0FFFFFF, false));
        if (!t.optString("info").isEmpty()) schild.addView(text(t.optString("info"), 15, 0xE0FFFFFF, false));
        karte.addView(schild, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
        TextView like = stempel("LIKE", GRUEN, -16, Gravity.LEFT);
        TextView nope = stempel("NOPE", ROT, 16, Gravity.RIGHT);
        karte.addView(like);
        karte.addView(nope);
        karte.setTag(new View[]{like, nope});
        ziehbar(karte, t);
        karte.setLayoutParams(new FrameLayout.LayoutParams(breite, hoehe, Gravity.CENTER));
        return karte;
    }

    private TextView stempel(String wort, int farbe, int drehung, int seite) {
        TextView stempel = text(wort, 32, farbe, true);
        stempel.setBackground(MobileViews.shape(activity, 0x33000000, 10, farbe, 4));
        stempel.setPadding(dp(12), dp(2), dp(12), dp(2));
        stempel.setRotation(drehung);
        stempel.setAlpha(0);
        stempel.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        FrameLayout.LayoutParams masse = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | seite);
        masse.setMargins(dp(20), dp(32), dp(20), 0);
        stempel.setLayoutParams(masse);
        return stempel;
    }

    /** Die Stempel werden deutlicher, je weiter man zieht, und die Karte dahinter waechst nach vorn. */
    private void zug(View karte, float weg) {
        float nah = Math.min(1, Math.abs(weg) / dp(96));
        View[] stempel = (View[]) karte.getTag();
        stempel[0].setAlpha(weg > 0 ? nah : 0);
        stempel[1].setAlpha(weg < 0 ? nah : 0);
        if (stapel.size() < 2) return;
        View hinten = liegend.get(kennung(stapel.get(1)));
        if (hinten == null) return;
        hinten.animate().cancel();
        hinten.setScaleX(DAHINTER + (1 - DAHINTER) * nah);
        hinten.setScaleY(DAHINTER + (1 - DAHINTER) * nah);
    }

    private void ziehbar(View ansicht, JSONObject t) {
        float[] ab = new float[1];
        boolean[] zieht = new boolean[1];
        ansicht.setOnTouchListener((v, e) -> {
            float weg = e.getRawX() - ab[0];
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    zieht[0] = match == null && !stapel.isEmpty() && stapel.get(0) == t;
                    if (!zieht[0]) return true;
                    v.animate().cancel();
                    v.setScaleX(1);
                    v.setScaleY(1);
                    ab[0] = e.getRawX();
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (!zieht[0]) return true;
                    v.setTranslationX(weg);
                    v.setTranslationY(Math.abs(weg) / 12);
                    v.setRotation(weg / dp(16));
                    zug(v, weg);
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (!zieht[0]) return true;
                    zieht[0] = false;
                    if (e.getActionMasked() == MotionEvent.ACTION_UP && Math.abs(weg) > dp(96)) {
                        waehlen(weg > 0);
                        break;
                    }
                    zug(v, 0);
                    v.animate().translationX(0).translationY(0).rotation(0).setDuration(Bewegung.dauer(activity, 180));
                    break;
                default:
            }
            return true;
        });
    }

    private void waehlen(boolean ja) {
        if (stapel.isEmpty() || match != null) return;
        JSONObject t = stapel.remove(0);
        zuletzt.add(t);
        View weg = liegend.remove(kennung(t));
        if (weg != null) {
            weg.setElevation(dp(8));
            weg.setOnTouchListener(null);
            ((View[]) weg.getTag())[ja ? 0 : 1].setAlpha(1);
            FrameLayout hier = buehne;
            weg.animate().translationX((ja ? 1.4f : -1.4f) * buehne.getWidth()).rotation(ja ? 22 : -22)
                .setDuration(Bewegung.dauer(activity, 260)).withEndAction(() -> hier.removeView(weg));
        }
        auslegen();
        schicken(t, ja);
    }

    private void schicken(JSONObject t, Boolean ja) {
        freunde.auftrag("wischen", Kern.args(freund.optString("id"), t.optString("runde"), t.optInt("nr"), ja), antwort -> {
            if (flaeche == null) return;
            if (antwort.optBoolean("ok")) {
                if (antwort.optBoolean("treffer")) matchZeigen(t);
                return;
            }
            umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
            if (ja == null) return;
            zuletzt.remove(t);
            stapel.add(0, t);
            auslegen();
        });
    }

    private void zuruecknehmen() {
        if (zuletzt.isEmpty() || match != null) return;
        JSONObject t = zuletzt.removeLast();
        stapel.add(0, t);
        auslegen();
        schicken(t, null);
    }

    // --- Das Match ---

    private void matchZeigen(JSONObject t) {
        if (match != null) flaeche.removeView(match);
        LinearLayout spalte = new LinearLayout(activity);
        spalte.setOrientation(LinearLayout.VERTICAL);
        spalte.setGravity(Gravity.CENTER);
        spalte.setPadding(dp(28), dp(28), dp(28), dp(28));
        TextView titel = text("Es ist ein Match!", 36, Color.WHITE, true);
        titel.setTypeface(Typeface.DEFAULT_BOLD, Typeface.BOLD_ITALIC);
        titel.setGravity(Gravity.CENTER);
        spalte.addView(titel);
        LinearLayout paar = new LinearLayout(activity);
        paar.setGravity(Gravity.CENTER);
        paar.setPadding(0, dp(20), 0, dp(20));
        paar.addView(ring(umgebung.ich()));
        TextView herz = text(HERZ, 32, Color.WHITE, true);
        herz.setPadding(dp(14), 0, dp(14), 0);
        paar.addView(herz);
        paar.addView(ring(freund));
        spalte.addView(paar);
        FrameLayout poster = MobileViews.poster(activity, null, t.optString("titel"), umgebung.bild(t.optString("bild")), 0, 150, 221, 48, 0);
        poster.setElevation(dp(8));
        spalte.addView(poster, new LinearLayout.LayoutParams(dp(150), dp(221)));
        TextView wort = text("Du und " + freund.optString("name") + " wollt beide „" + t.optString("titel") + "“ sehen.", 16, Color.WHITE, false);
        wort.setGravity(Gravity.CENTER);
        wort.setPadding(0, dp(18), 0, dp(18));
        spalte.addView(wort);
        spalte.addView(pille("Jetzt zusammen schauen", true, () -> {
            schliessen();
            umgebung.zusammen(t.optString("runde"), t.optInt("nr"));
        }));
        spalte.addView(pille("Verabreden", false, () -> {
            schliessen();
            umgebung.verabreden(t);
        }));
        spalte.addView(pille("Weiterwischen", false, () -> {
            flaeche.removeView(match);
            match = null;
        }));
        ScrollView rolle = new ScrollView(activity);
        rolle.setFillViewport(true);
        rolle.setClickable(true);
        rolle.setElevation(dp(24));
        rolle.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0xFFFD267A, 0xFFFF6036}));
        rolle.addView(spalte, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        match = rolle;
        flaeche.addView(rolle, ganz());
        Bewegung.hereinPoppen(rolle);
        Bewegung.gelungen(herz);
    }

    /** Ein Profilbild mit weissem Ring. */
    private View ring(JSONObject profil) {
        FrameLayout ring = new FrameLayout(activity);
        ring.setBackground(MobileViews.shape(activity, Color.WHITE, 44, Color.TRANSPARENT, 0));
        ring.addView(ProfilAnsicht.bild(activity, profil, dp(80)), new FrameLayout.LayoutParams(dp(80), dp(80), Gravity.CENTER));
        ring.setLayoutParams(new LinearLayout.LayoutParams(dp(88), dp(88)));
        return ring;
    }

    private TextView pille(String wort, boolean voll, Runnable klick) {
        TextView knopf = text(wort, 16, voll ? 0xFFC4164F : Color.WHITE, true);
        knopf.setGravity(Gravity.CENTER);
        knopf.setMinHeight(dp(50));
        MobileViews.addPressFeedback(knopf, MobileViews.shape(activity, voll ? Color.WHITE : Color.TRANSPARENT, 25, Color.WHITE, 2),
            MobileViews.shape(activity, voll ? 0xFFFFE1EA : 0x40FFFFFF, 25, Color.WHITE, 2));
        knopf.setOnClickListener(v -> klick.run());
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(dp(290), ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.topMargin = dp(10);
        knopf.setLayoutParams(masse);
        return knopf;
    }

    // --- Bausteine ---

    private TextView rund(String zeichen, String name, int farbe, int groesse, int schrift, Runnable klick) {
        TextView knopf = text(zeichen, schrift, farbe, true);
        knopf.setGravity(Gravity.CENTER);
        knopf.setIncludeFontPadding(false);
        knopf.setContentDescription(name);
        MobileViews.addPressFeedback(knopf, MobileViews.shape(activity, Theme.SURFACE_ELEVATED, groesse / 2, farbe, 2),
            MobileViews.shape(activity, (farbe & 0x00FFFFFF) | 0x55000000, groesse / 2, farbe, 2));
        knopf.setOnClickListener(v -> klick.run());
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(dp(groesse), dp(groesse));
        masse.setMargins(dp(11), 0, dp(11), 0);
        knopf.setLayoutParams(masse);
        return knopf;
    }

    private static FrameLayout.LayoutParams ganz() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private static LinearLayout.LayoutParams breit(int hoehe, float anteil) {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, hoehe, anteil);
    }

    private TextView text(String wort, int groesse, int farbe, boolean fett) {
        TextView text = new TextView(activity);
        text.setText(wort);
        text.setTextSize(groesse);
        text.setTextColor(farbe);
        if (fett) text.setTypeface(Typeface.DEFAULT_BOLD);
        return text;
    }

    private int dp(float wert) {
        return MobileViews.dp(activity, wert);
    }
}
