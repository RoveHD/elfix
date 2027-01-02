package local.elflix.android;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * "Was schauen wir?": ein Stapel Titel, nach rechts ja, nach links nein. Der
 * Freund hat denselben Stapel; was beide moegen, ist ein Treffer. Was zaehlt,
 * entscheidet der Kern - hier wird nur gewischt.
 */
final class WischAnsicht {
    interface Umgebung {
        String bild(String adresse);
        void sagen(String text);
        void zusammen(String runde, int nr);
        void verabreden(JSONObject titel);
        void geschlossen();
    }

    private final Activity activity;
    private final FreundeSteuerung freunde;
    private final Umgebung umgebung;
    private final JSONObject freund;
    private final String runde;
    private final List<JSONObject> titel;
    private final Set<Integer> fertig = new HashSet<>();
    private final ArrayDeque<Integer> zuletzt = new ArrayDeque<>();

    private FrameLayout flaeche;
    private TextView kopf;
    private TextView stelle;
    private FrameLayout buehne;
    private LinearLayout unten;
    private View karte;
    private int nr = -1;
    private boolean gesperrt;

    WischAnsicht(Activity activity, FreundeSteuerung freunde, JSONObject freund, JSONObject runde, Umgebung umgebung) {
        this.activity = activity;
        this.freunde = freunde;
        this.freund = freund;
        this.umgebung = umgebung;
        this.runde = runde.optString("id");
        titel = FreundeAnsicht.liste(runde, "titel");
        JSONObject ich = runde.optJSONObject("ich");
        for (String feld : new String[]{"ja", "nein"}) {
            JSONArray liste = ich == null ? null : ich.optJSONArray(feld);
            for (int i = 0; liste != null && i < liste.length(); i += 1) fertig.add(liste.optInt(i));
        }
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
        spalte.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout zeile = new LinearLayout(activity);
        zeile.setGravity(Gravity.CENTER_VERTICAL);
        zeile.setPadding(dp(4), dp(4), dp(16), dp(4));
        View zurueck = MobileViews.iconButton(activity, R.drawable.ic_arrow_back, this::schliessen);
        zurueck.setContentDescription("Zurück");
        zeile.addView(zurueck, new LinearLayout.LayoutParams(dp(MobileViews.TOUCH_TARGET), dp(MobileViews.TOUCH_TARGET)));
        kopf = text("", 20, Theme.TEXT_PRIMARY, true);
        zeile.addView(kopf, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        spalte.addView(zeile, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        stelle = text("", 14, Theme.TEXT_SECONDARY, false);
        stelle.setGravity(Gravity.CENTER);
        stelle.setPadding(dp(20), dp(2), dp(20), dp(8));
        spalte.addView(stelle, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        buehne = new FrameLayout(activity);
        buehne.setClipChildren(false);
        spalte.setClipChildren(false);
        spalte.addView(buehne, breit(0, 1));
        unten = new LinearLayout(activity);
        unten.setGravity(Gravity.CENTER);
        unten.setPadding(dp(20), dp(16), dp(20), dp(28));
        spalte.addView(unten, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        flaeche.addView(spalte, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        ((ViewGroup) activity.findViewById(android.R.id.content)).addView(flaeche,
            new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        flaeche.requestApplyInsets();
        // Die Karte richtet sich nach dem Platz, den es wirklich gibt.
        buehne.post(this::naechste);
    }

    void schliessen() {
        if (flaeche == null) return;
        if (flaeche.getParent() instanceof ViewGroup) ((ViewGroup) flaeche.getParent()).removeView(flaeche);
        flaeche = null;
        umgebung.geschlossen();
    }

    private int offene() {
        for (int i = 0; i < titel.size(); i += 1) if (!fertig.contains(i)) return i;
        return -1;
    }

    private void naechste() {
        if (flaeche == null) return;
        nr = offene();
        if (nr < 0) {
            umgebung.sagen("Geschafft. Treffer stehen im Chat, sobald " + freund.optString("name") + " auch gewischt hat.");
            schliessen();
            return;
        }
        kopf.setText("Was schauen wir?");
        stelle.setText((fertig.size() + 1) + " von " + titel.size() + " · " + freund.optString("name") + " sieht dieselben");
        karteZeigen(titel.get(nr), true);
        unten.removeAllViews();
        unten.addView(rund("✕", "Nein", 0xFFBE123C, 68, 28, () -> waehlen(false)));
        TextView zurueck = rund("↶", "Letzten noch einmal", Theme.SURFACE_ELEVATED, 48, 20, () -> {
            if (gesperrt || zuletzt.isEmpty()) return;
            fertig.remove(zuletzt.removeLast());
            naechste();
        });
        zurueck.setEnabled(!zuletzt.isEmpty());
        zurueck.setAlpha(zuletzt.isEmpty() ? 0.35f : 1);
        unten.addView(zurueck);
        unten.addView(rund("♥", "Ja", 0xFF15803D, 68, 28, () -> waehlen(true)));
    }

    private void karteZeigen(JSONObject t, boolean ziehbar) {
        buehne.removeAllViews();
        int hoehe = Math.max(dp(160), buehne.getHeight() - dp(8));
        int breite = Math.min(buehne.getWidth() - dp(56), hoehe * 2 / 3);
        hoehe = breite * 3 / 2;
        float dichte = activity.getResources().getDisplayMetrics().density;
        FrameLayout bild = MobileViews.poster(activity, null, t.optString("titel"), umgebung.bild(t.optString("bild")), 0, Math.round(breite / dichte), Math.round(hoehe / dichte), 52, 0);
        LinearLayout schild = new LinearLayout(activity);
        schild.setOrientation(LinearLayout.VERTICAL);
        schild.setPadding(dp(16), dp(44), dp(16), dp(16));
        schild.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM, new int[]{Color.TRANSPARENT, 0xDD000000}));
        TextView name = text(t.optString("titel"), 20, Color.WHITE, true);
        name.setMaxLines(3);
        name.setEllipsize(TextUtils.TruncateAt.END);
        schild.addView(name);
        String art = "film".equals(t.optString("typ")) ? "Film" : "anime".equals(t.optString("typ")) ? "Anime" : "serie".equals(t.optString("typ")) ? "Serie" : "";
        String dazu = art + (art.isEmpty() || t.optString("anbieter").isEmpty() ? "" : " · ") + t.optString("anbieter");
        if (!dazu.isEmpty()) schild.addView(text(dazu, 14, 0xCCFFFFFF, false));
        bild.addView(schild, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
        karte = bild;
        if (ziehbar) ziehbar(bild);
        buehne.addView(bild, new FrameLayout.LayoutParams(breite, hoehe, Gravity.CENTER));
        Bewegung.hereinPoppen(bild);
    }

    private void ziehbar(View ansicht) {
        float[] ab = new float[1];
        ansicht.setOnTouchListener((v, e) -> {
            if (gesperrt) return true;
            float weg = e.getRawX() - ab[0];
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.animate().cancel();
                    v.setScaleX(1);
                    v.setScaleY(1);
                    v.setAlpha(1);
                    ab[0] = e.getRawX();
                    break;
                case MotionEvent.ACTION_MOVE:
                    v.setTranslationX(weg);
                    v.setRotation(weg / dp(18));
                    break;
                case MotionEvent.ACTION_UP:
                    if (Math.abs(weg) > dp(96)) waehlen(weg > 0);
                    else v.animate().translationX(0).rotation(0).setDuration(160);
                    break;
                case MotionEvent.ACTION_CANCEL:
                    v.animate().translationX(0).rotation(0).setDuration(160);
                    break;
                default:
            }
            return true;
        });
    }

    private void waehlen(boolean ja) {
        if (gesperrt || nr < 0 || karte == null) return;
        gesperrt = true;
        int diese = nr;
        View weg = karte;
        weg.animate().translationX((ja ? 1 : -1) * buehne.getWidth()).rotation(ja ? 14 : -14).setDuration(Bewegung.dauer(activity, 190));
        freunde.auftrag("wischen", Kern.args(freund.optString("id"), runde, diese, ja), antwort -> {
            gesperrt = false;
            if (flaeche == null) return;
            if (!antwort.optBoolean("ok")) {
                weg.animate().translationX(0).rotation(0).setDuration(160);
                umgebung.sagen(antwort.optString("text", "Das ging gerade nicht."));
                return;
            }
            fertig.add(diese);
            zuletzt.add(diese);
            JSONArray treffer = antwort.optJSONArray("treffer");
            boolean trifft = false;
            for (int i = 0; ja && treffer != null && i < treffer.length(); i += 1) trifft |= treffer.optInt(i, -1) == diese;
            if (trifft) trefferZeigen(diese);
            else naechste();
        });
    }

    private void trefferZeigen(int diese) {
        nr = -1;
        JSONObject t = titel.get(diese);
        kopf.setText("Treffer!");
        stelle.setText("Du und " + freund.optString("name") + " wollt beide „" + t.optString("titel") + "“ sehen.");
        karteZeigen(t, false);
        Bewegung.gelungen(karte);
        unten.removeAllViews();
        LinearLayout wege = new LinearLayout(activity);
        wege.setOrientation(LinearLayout.VERTICAL);
        wege.addView(MobileViews.primaryButton(activity, "Jetzt zusammen schauen", () -> {
            schliessen();
            umgebung.zusammen(runde, diese);
        }), breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        LinearLayout reihe = new LinearLayout(activity);
        reihe.setPadding(0, dp(10), 0, 0);
        reihe.addView(MobileViews.secondaryButton(activity, "Verabreden", () -> {
            schliessen();
            umgebung.verabreden(t);
        }), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        LinearLayout.LayoutParams rechts = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        rechts.leftMargin = dp(10);
        reihe.addView(MobileViews.secondaryButton(activity, offene() < 0 ? "Fertig" : "Weiterwischen", this::naechste), rechts);
        wege.addView(reihe, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
        unten.addView(wege, breit(ViewGroup.LayoutParams.WRAP_CONTENT, 0));
    }

    private TextView rund(String zeichen, String name, int farbe, int groesse, int schrift, Runnable klick) {
        TextView knopf = text(zeichen, schrift, Color.WHITE, true);
        knopf.setGravity(Gravity.CENTER);
        knopf.setContentDescription(name);
        MobileViews.addPressFeedback(knopf, MobileViews.shape(activity, farbe, groesse / 2, Color.TRANSPARENT, 0), MobileViews.shape(activity, farbe, groesse / 2, Color.WHITE, 2));
        knopf.setOnClickListener(v -> klick.run());
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(dp(groesse), dp(groesse));
        masse.setMargins(dp(12), 0, dp(12), 0);
        knopf.setLayoutParams(masse);
        return knopf;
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
