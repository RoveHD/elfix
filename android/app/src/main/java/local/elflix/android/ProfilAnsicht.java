package local.elflix.android;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.drawable.GradientDrawable;
import android.text.InputFilter;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * "Wer schaut?" - die Auswahl der Profile, die Eingabe der PIN und das Anlegen
 * eines neuen. Eine Flaeche ueber allem, auf Fernseher und Handy dieselbe.
 *
 * <p>Solange sie liegt, gehoert ihr die Bedienung: was dahinter steht, bekommt
 * weder Fokus noch Tasten. Ob eine PIN noetig ist, sagt der Kern.
 */
final class ProfilAnsicht {
    interface Umgebung {
        void neuStarten();
        /** Zurueck, obwohl noch niemand feststeht: die App verlassen. */
        void verlassen();
        /** Die Auswahl ist zu. */
        void fertig();
    }

    private static final int MAX_PIN = 8;

    private final Activity activity;
    private final ProfilSteuerung steuerung;
    private final Umgebung umgebung;
    private final boolean fernseher;

    private FrameLayout flaeche;
    private LinearLayout spalte;
    private View dahinter;
    private int dahinterFokus;
    /** Was die Zurueck-Taste in dieser Ansicht tut. */
    private Runnable zurueck;
    private Consumer<String> pinFertig;
    private StringBuilder pin = new StringBuilder();
    private TextView pinPunkte;
    private boolean auswahlSteht;
    private boolean wartet;
    private String gezeigt = "";

    ProfilAnsicht(Activity activity, ProfilSteuerung steuerung, boolean fernseher, Umgebung umgebung) {
        this.activity = activity;
        this.steuerung = steuerung;
        this.fernseher = fernseher;
        this.umgebung = umgebung;
    }

    boolean liegt() {
        return flaeche != null;
    }

    boolean wartet() {
        return flaeche != null && wartet;
    }

    // --- Die Flaeche ------------------------------------------------------------

    private void oeffnen() {
        if (flaeche != null) return;
        ViewGroup wurzel = activity.findViewById(android.R.id.content);
        dahinter = wurzel.getChildAt(0);
        if (dahinter instanceof ViewGroup) {
            dahinterFokus = ((ViewGroup) dahinter).getDescendantFocusability();
            ((ViewGroup) dahinter).setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        }
        flaeche = new FrameLayout(activity);
        flaeche.setBackgroundColor(Theme.BACKGROUND);
        flaeche.setClickable(true);
        flaeche.setFitsSystemWindows(true);
        flaeche.setElevation(dp(24));
        wurzel.addView(flaeche, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        flaeche.requestApplyInsets();
    }

    void schliessen() {
        if (flaeche == null) return;
        tastaturZu();
        if (flaeche.getParent() instanceof ViewGroup) ((ViewGroup) flaeche.getParent()).removeView(flaeche);
        if (dahinter instanceof ViewGroup) ((ViewGroup) dahinter).setDescendantFocusability(dahinterFokus);
        flaeche = null;
        spalte = null;
        pinFertig = null;
        auswahlSteht = false;
        umgebung.fertig();
    }

    /** Eine leere Seite mit Ueberschrift. */
    private LinearLayout seite(String ueberschrift, String unterzeile) {
        oeffnen();
        flaeche.removeAllViews();
        pinFertig = null;
        auswahlSteht = false;
        wartet = false;
        ScrollView rolle = new ScrollView(activity);
        rolle.setFillViewport(true);
        rolle.setVerticalScrollBarEnabled(false);
        spalte = new LinearLayout(activity);
        spalte.setOrientation(LinearLayout.VERTICAL);
        spalte.setGravity(Gravity.CENTER);
        int rand = dp(fernseher ? 48 : 20);
        spalte.setPadding(rand, rand, rand, rand);
        rolle.addView(spalte, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        flaeche.addView(rolle, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        spalte.addView(text(ueberschrift, fernseher ? 34 : 26, Theme.TEXT_PRIMARY, true));
        if (unterzeile != null && !unterzeile.isEmpty()) {
            TextView zeile = text(unterzeile, fernseher ? 18 : 15, Theme.TEXT_SECONDARY, false);
            zeile.setPadding(0, dp(8), 0, 0);
            spalte.addView(zeile);
        }
        return spalte;
    }

    /** Solange der Kern noch nicht sagen kann, wer davorsitzt. */
    void warten() {
        LinearLayout seite = seite("ELFIX", "Einen Moment …");
        wartet = true;
        zurueck = umgebung::verlassen;
        // Kommt der Kern gar nicht hoch, soll hier niemand festsitzen.
        seite.postDelayed(() -> {
            if (spalte != seite || flaeche == null) return;
            LinearLayout reihe = zeile();
            View knopf = knopf(reihe, "ELFIX neu starten", true, umgebung::neuStarten);
            abstand(seite, reihe, 24);
            fokussieren(knopf);
        }, 15_000);
    }

    // --- Wer schaut? --------------------------------------------------------------

    void auswahl() {
        JSONObject stand = steuerung.stand();
        if (stand == null) {
            warten();
            return;
        }
        boolean gesperrt = steuerung.gesperrt();
        gezeigt = stand.toString();
        LinearLayout seite = seite("Wer schaut?", "");
        auswahlSteht = true;
        zurueck = gesperrt ? umgebung::verlassen : this::schliessen;

        List<View> kacheln = new ArrayList<>();
        View fokus = null;
        JSONArray profile = stand.optJSONArray("profile");
        for (int i = 0; profile != null && i < profile.length(); i += 1) {
            JSONObject satz = profile.optJSONObject(i);
            if (satz == null) continue;
            View kachel = kachel(satz);
            kacheln.add(kachel);
            if (satz.optBoolean("aktiv")) fokus = kachel;
        }
        // Zu zweit bis viert nebeneinander, am Handy immer zu zweit.
        int jeZeile = fernseher ? 5 : 2;
        LinearLayout zeile = null;
        for (int i = 0; i < kacheln.size(); i += 1) {
            if (i % jeZeile == 0) {
                zeile = zeile();
                abstand(seite, zeile, i == 0 ? 28 : 12);
            }
            zeile.addView(kacheln.get(i), masse(dp(fernseher ? 168 : 146), ViewGroup.LayoutParams.WRAP_CONTENT, 8));
        }

        LinearLayout knoepfe = zeile();
        if (kacheln.size() < stand.optInt("hoechstens", 8)) knopf(knoepfe, "Neues Profil", false, this::neu);
        knopf(knoepfe, "Gast", false, () -> ausfuehren("gast", "", wert -> new JSONArray().put(wert)));
        if (!gesperrt) knopf(knoepfe, "Schließen", false, this::schliessen);
        abstand(seite, knoepfe, 28);
        fokussieren(fokus);
    }

    /** Die Liste hat sich geaendert: nur die Auswahl zieht nach, eine Eingabe bleibt stehen. */
    void auffrischen() {
        if (flaeche == null) return;
        JSONObject stand = steuerung.stand();
        if (stand != null && (auswahlSteht || wartet) && !stand.toString().equals(gezeigt)) auswahl();
    }

    private View kachel(JSONObject satz) {
        LinearLayout kachel = new LinearLayout(activity);
        kachel.setOrientation(LinearLayout.VERTICAL);
        kachel.setGravity(Gravity.CENTER_HORIZONTAL);
        int rand = dp(12);
        kachel.setPadding(rand, rand, rand, rand);
        int groesse = dp(fernseher ? 96 : 84);
        kachel.addView(bild(satz, groesse), new LinearLayout.LayoutParams(groesse, groesse));
        TextView name = text(satz.optString("name"), fernseher ? 19 : 16, Theme.TEXT_PRIMARY, true);
        name.setMaxLines(1);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        name.setPadding(0, dp(10), 0, 0);
        kachel.addView(name);
        List<String> zusatz = new ArrayList<>();
        if (satz.optJSONObject("kind") != null) zusatz.add("Kinderprofil");
        if (satz.optBoolean("pin")) zusatz.add("PIN");
        if (satz.optBoolean("aktiv") && !steuerung.gesperrt()) zusatz.add("offen");
        TextView zeile = text(zusatz.isEmpty() ? " " : android.text.TextUtils.join(" · ", zusatz), fernseher ? 14 : 12, Theme.TEXT_SECONDARY, false);
        zeile.setMaxLines(1);
        kachel.addView(zeile);
        kachel.setContentDescription(satz.optString("name"));
        GradientDrawable ruhe = TvViews.shape(activity, Color.TRANSPARENT, 18, Color.TRANSPARENT, 0);
        GradientDrawable wach = TvViews.shape(activity, Theme.PRIMARY_MUTED, 18, Theme.PRIMARY, 2);
        if (fernseher) TvViews.applyFocus(kachel, ruhe, wach);
        else MobileViews.addPressFeedback(kachel, ruhe, wach);
        String id = satz.optString("id");
        kachel.setOnClickListener(v -> ausfuehren(satz.optBoolean("gast") ? "gast" : "wechseln", "",
            wert -> satz.optBoolean("gast") ? new JSONArray().put(wert) : new JSONArray().put(id).put(wert)));
        return kachel;
    }

    /** Das runde Bild eines Profils: Foto, Zeichen oder Anfangsbuchstabe auf seiner Farbe. */
    static View bild(Activity activity, JSONObject satz, int groesse) {
        int farbe;
        try {
            farbe = Color.parseColor(satz.optString("farbe", "#3b82f6"));
        } catch (Exception unbekannt) {
            farbe = Theme.PRIMARY_DEEP;
        }
        GradientDrawable kreis = new GradientDrawable();
        kreis.setShape(GradientDrawable.OVAL);
        kreis.setColor(farbe);
        Bitmap foto = foto(satz.optString("bild"));
        if (foto != null) {
            ImageView bild = new ImageView(activity);
            bild.setImageBitmap(foto);
            bild.setScaleType(ImageView.ScaleType.CENTER_CROP);
            bild.setBackground(kreis);
            bild.setClipToOutline(true);
            bild.setOutlineProvider(new ViewOutlineProvider() {
                @Override
                public void getOutline(View view, Outline umriss) {
                    umriss.setOval(0, 0, view.getWidth(), view.getHeight());
                }
            });
            return bild;
        }
        TextView zeichen = new TextView(activity);
        zeichen.setText(kuerzel(satz.optString("zeichen"), satz.optString("name")));
        zeichen.setTextColor(Color.WHITE);
        zeichen.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, groesse * 0.42f);
        zeichen.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        zeichen.setIncludeFontPadding(false);
        zeichen.setGravity(Gravity.CENTER);
        zeichen.setBackground(kreis);
        return zeichen;
    }

    private View bild(JSONObject satz, int groesse) {
        return bild(activity, satz, groesse);
    }

    static String kuerzel(String zeichen, String name) {
        if (zeichen != null && !zeichen.isEmpty()) return zeichen;
        String sauber = name == null ? "" : name.trim();
        return sauber.isEmpty() ? "?" : new String(Character.toChars(sauber.codePointAt(0))).toUpperCase(java.util.Locale.GERMANY);
    }

    private static Bitmap foto(String datenAdresse) {
        int komma = datenAdresse == null ? -1 : datenAdresse.indexOf(',');
        if (komma < 0) return null;
        try {
            byte[] roh = Base64.decode(datenAdresse.substring(komma + 1), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(roh, 0, roh.length);
        } catch (Exception kaputt) {
            return null;
        }
    }

    // --- PIN ------------------------------------------------------------------------

    interface Werte {
        JSONArray mit(String pin);
    }

    /** Einen Auftrag geben; verlangt der Kern eine PIN, fragt diese Ansicht danach und versucht es noch einmal. */
    private void ausfuehren(String was, String mitPin, Werte werte) {
        steuerung.auftrag(was, werte.mit(mitPin), antwort -> {
            if (flaeche == null) return;
            JSONObject von = antwort.optJSONObject("pinVon");
            if (von != null) {
                pinFragen(von.optString("name"), antwort.optString("text"), eingabe -> ausfuehren(was, eingabe, werte));
            } else if (!antwort.optBoolean("ok")) {
                fehlerZeigen(antwort.optString("text", "Das ging gerade nicht."));
            } else if (antwort.optBoolean("neustart")) {
                seite("Profil wird geöffnet", "Einen Moment …");
                zurueck = () -> { };
                umgebung.neuStarten();
            } else if (steuerung.gesperrt()) {
                auswahl();
            } else {
                schliessen();
            }
        });
    }

    /** Dieselbe Eingabe fuer andere Stellen, etwa "mehr Zeit" in den Einstellungen. */
    void mitPin(String was, Werte werte, Consumer<JSONObject> fertig) {
        versuchen(was, "", werte, fertig);
    }

    private void versuchen(String was, String eingabe, Werte werte, Consumer<JSONObject> fertig) {
        steuerung.auftrag(was, werte.mit(eingabe), antwort -> {
            JSONObject von = antwort.optJSONObject("pinVon");
            if (von != null) {
                pinFragen(von.optString("name"), antwort.optString("text"), neu -> versuchen(was, neu, werte, fertig));
                return;
            }
            schliessen();
            fertig.accept(antwort);
        });
    }

    private void pinFragen(String name, String hinweis, Consumer<String> fertig) {
        LinearLayout seite = seite("PIN von " + name, hinweis);
        pin = new StringBuilder();
        pinFertig = fertig;
        zurueck = steuerung.gesperrt() ? this::auswahl : this::schliessen;
        pinPunkte = text("", fernseher ? 34 : 30, Theme.TEXT_PRIMARY, true);
        pinPunkte.setMinHeight(dp(48));
        abstand(seite, pinPunkte, 12);
        View erste = null;
        String[] tasten = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "←", "0", "OK"};
        LinearLayout zeile = null;
        for (int i = 0; i < tasten.length; i += 1) {
            if (i % 3 == 0) {
                zeile = zeile();
                abstand(seite, zeile, 8);
            }
            String taste = tasten[i];
            View knopf = knopf(zeile, taste, "OK".equals(taste), () -> pinTaste(taste));
            knopf.setLayoutParams(masse(dp(fernseher ? 92 : 84), dp(fernseher ? 52 : 56), 5));
            if (i == 4) erste = knopf;
        }
        LinearLayout unten = zeile();
        knopf(unten, "Abbrechen", false, () -> zurueck.run());
        abstand(seite, unten, 16);
        pinZeigen();
        fokussieren(erste);
    }

    private void pinTaste(String taste) {
        if ("←".equals(taste)) {
            if (pin.length() > 0) pin.setLength(pin.length() - 1);
        } else if ("OK".equals(taste)) {
            Consumer<String> fertig = pinFertig;
            if (fertig != null && pin.length() >= 4) {
                String eingabe = pin.toString();
                pin.setLength(0);
                fertig.accept(eingabe);
            }
        } else if (pin.length() < MAX_PIN) {
            pin.append(taste);
        }
        pinZeigen();
    }

    private void pinZeigen() {
        if (pinPunkte == null) return;
        StringBuilder punkte = new StringBuilder();
        for (int i = 0; i < Math.max(4, pin.length()); i += 1) punkte.append(i < pin.length() ? "●" : "○").append(' ');
        pinPunkte.setText(punkte.toString().trim());
    }

    // --- Neues Profil und Name -----------------------------------------------------------

    private void neu() {
        nameFragen("Neues Profil", "Eigene Mediathek, eigener Verlauf, eigene Vorschläge.", "", "Anlegen", name -> {
            try {
                JSONObject wunsch = new JSONObject().put("name", name);
                versuchen("anlegen", "", eingabe -> new JSONArray().put(wunsch).put(eingabe), antwort -> {
                    if (!antwort.optBoolean("ok")) {
                        neu();
                        fehlerZeigen(antwort.optString("text"));
                        return;
                    }
                    auswahl();
                });
            } catch (Exception unmoeglich) {
                fehlerZeigen("Das ging gerade nicht.");
            }
        });
    }

    void nameFragen(String ueberschrift, String unterzeile, String vorgabe, String knopfText, Consumer<String> fertig) {
        boolean ausAuswahl = auswahlSteht;
        LinearLayout seite = seite(ueberschrift, unterzeile);
        zurueck = ausAuswahl || steuerung.gesperrt() ? this::auswahl : this::schliessen;
        EditText feld = new EditText(activity);
        feld.setSingleLine(true);
        feld.setText(vorgabe);
        feld.setHint("Name");
        feld.setTextColor(Theme.TEXT_PRIMARY);
        feld.setHintTextColor(Theme.TEXT_DISABLED);
        feld.setTextSize(fernseher ? 20 : 17);
        feld.setFilters(new InputFilter[]{new InputFilter.LengthFilter(30)});
        feld.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        feld.setImeOptions(EditorInfo.IME_ACTION_DONE);
        feld.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, 12, Theme.BORDER, 1));
        feld.setOnFocusChangeListener((view, hat) -> feld.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, 12,
            hat ? Theme.PRIMARY : Theme.BORDER, hat ? 2 : 1)));
        int rand = dp(14);
        feld.setPadding(rand, rand, rand, rand);
        Runnable senden = () -> {
            String name = feld.getText().toString().trim();
            if (name.isEmpty()) return;
            tastaturZu();
            fertig.accept(name);
        };
        feld.setOnEditorActionListener((view, aktion, ereignis) -> {
            if (aktion != EditorInfo.IME_ACTION_DONE) return false;
            senden.run();
            return true;
        });
        LinearLayout.LayoutParams breite = new LinearLayout.LayoutParams(dp(fernseher ? 420 : 300), ViewGroup.LayoutParams.WRAP_CONTENT);
        breite.topMargin = dp(24);
        seite.addView(feld, breite);
        LinearLayout knoepfe = zeile();
        knopf(knoepfe, knopfText, true, senden);
        knopf(knoepfe, "Abbrechen", false, () -> zurueck.run());
        abstand(seite, knoepfe, 20);
        fokussieren(feld);
    }

    // --- Tasten -----------------------------------------------------------------------------

    /** @return ob die Taste hier ihren Zweck erfuellt hat */
    boolean taste(KeyEvent ereignis) {
        if (flaeche == null || pinFertig == null || ereignis.getAction() != KeyEvent.ACTION_DOWN) return false;
        int code = ereignis.getKeyCode();
        if (code >= KeyEvent.KEYCODE_0 && code <= KeyEvent.KEYCODE_9) {
            pinTaste(String.valueOf(code - KeyEvent.KEYCODE_0));
            return true;
        }
        if (code >= KeyEvent.KEYCODE_NUMPAD_0 && code <= KeyEvent.KEYCODE_NUMPAD_9) {
            pinTaste(String.valueOf(code - KeyEvent.KEYCODE_NUMPAD_0));
            return true;
        }
        if (code == KeyEvent.KEYCODE_DEL) {
            pinTaste("←");
            return true;
        }
        return false;
    }

    boolean zurueckTaste() {
        if (flaeche == null) return false;
        if (zurueck != null) zurueck.run();
        return true;
    }

    // --- Kleinteile ---------------------------------------------------------------------------

    private void fehlerZeigen(String wort) {
        if (spalte == null) return;
        TextView alt = spalte.findViewWithTag("fehler");
        if (alt == null) {
            alt = text("", fernseher ? 17 : 14, Color.parseColor("#FF8A8A"), false);
            alt.setTag("fehler");
            abstand(spalte, alt, 14);
        }
        alt.setText(wort);
    }

    private TextView text(String inhalt, int groesse, int farbe, boolean fett) {
        TextView text = new TextView(activity);
        text.setText(inhalt);
        text.setTextSize(groesse);
        text.setTextColor(farbe);
        text.setGravity(Gravity.CENTER);
        if (fett) text.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        return text;
    }

    private LinearLayout zeile() {
        LinearLayout zeile = new LinearLayout(activity);
        zeile.setOrientation(LinearLayout.HORIZONTAL);
        zeile.setGravity(Gravity.CENTER);
        return zeile;
    }

    private View knopf(LinearLayout reihe, String beschriftung, boolean betont, Runnable klick) {
        TextView knopf = text(beschriftung, fernseher ? 17 : 15, Theme.TEXT_PRIMARY, true);
        knopf.setPadding(dp(16), 0, dp(16), 0);
        knopf.setMaxLines(1);
        knopf.setFocusable(true);
        GradientDrawable ruhe = MobileViews.shape(activity, betont ? Theme.PRIMARY_DEEP : Theme.SURFACE_ELEVATED, 14, Theme.BORDER, 1);
        GradientDrawable wach = MobileViews.shape(activity, betont ? Theme.PRIMARY : Theme.PRIMARY_MUTED, 14, Theme.PRIMARY, 2);
        if (fernseher) TvViews.applyFocus(knopf, ruhe, wach);
        else MobileViews.addPressFeedback(knopf, ruhe, wach);
        knopf.setOnClickListener(v -> klick.run());
        reihe.addView(knopf, masse(ViewGroup.LayoutParams.WRAP_CONTENT, dp(fernseher ? 52 : 48), 5));
        return knopf;
    }

    private LinearLayout.LayoutParams masse(int breite, int hoehe, int rand) {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(breite, hoehe);
        masse.setMargins(dp(rand), 0, dp(rand), 0);
        return masse;
    }

    private void abstand(LinearLayout seite, View ansicht, int oben) {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.topMargin = dp(oben);
        masse.gravity = Gravity.CENTER_HORIZONTAL;
        seite.addView(ansicht, masse);
    }

    private void fokussieren(View ansicht) {
        if (ansicht == null || (!fernseher && !(ansicht instanceof EditText))) return;
        ansicht.post(ansicht::requestFocus);
    }

    private void tastaturZu() {
        InputMethodManager tastatur = (InputMethodManager) activity.getSystemService(Activity.INPUT_METHOD_SERVICE);
        if (tastatur != null && flaeche != null) tastatur.hideSoftInputFromWindow(flaeche.getWindowToken(), 0);
    }

    private int dp(float wert) {
        return TvViews.dp(activity, wert);
    }
}
