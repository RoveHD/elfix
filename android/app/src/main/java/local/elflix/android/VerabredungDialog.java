package local.elflix.android;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.graphics.Color;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/** "Freitag 20 Uhr, Bleach Folge 12": Titel, Folge, Tag und Uhrzeit vorschlagen. */
final class VerabredungDialog {
    private final Activity activity;
    private final List<JSONObject> titel;
    private final Calendar wann = Calendar.getInstance();
    private int gewaehlt;
    private TextView name;
    private TextView tag;
    private TextView uhr;
    private LinearLayout folgen;
    private EditText staffel;
    private EditText folge;

    /** @param titel {@code {titel, url, anbieter, bild, typ, serie, staffel, folge}}; bei genau einem gibt es nichts auszuwaehlen */
    VerabredungDialog(Activity activity, List<JSONObject> titel) {
        this.activity = activity;
        this.titel = titel;
        // Abends ist "heute um 20 Uhr" schon vorbei.
        if (wann.get(Calendar.HOUR_OF_DAY) >= 19) wann.add(Calendar.DATE, 1);
        wann.set(Calendar.HOUR_OF_DAY, 20);
        for (int feld : new int[]{Calendar.MINUTE, Calendar.SECOND, Calendar.MILLISECOND}) wann.set(feld, 0);
    }

    void zeigen(String freund, Consumer<JSONObject> fertig) {
        LinearLayout spalte = new LinearLayout(activity);
        spalte.setOrientation(LinearLayout.VERTICAL);
        spalte.setPadding(dp(22), dp(10), dp(22), dp(4));
        name = feld(spalte, "Titel", titel.size() > 1 ? this::titelWaehlen : null);
        folgen = new LinearLayout(activity);
        staffel = zahl("Staffel");
        folge = zahl("Folge");
        spalte.addView(folgen, breit(0));
        tag = feld(spalte, "Tag", () -> {
            DatePickerDialog dialog = new DatePickerDialog(activity, (v, jahr, monat, tagZahl) -> {
                wann.set(jahr, monat, tagZahl);
                zeitZeigen();
            }, wann.get(Calendar.YEAR), wann.get(Calendar.MONTH), wann.get(Calendar.DAY_OF_MONTH));
            dialog.getDatePicker().setMinDate(System.currentTimeMillis() - 1000);
            dialog.show();
        });
        uhr = feld(spalte, "Uhrzeit", () -> new TimePickerDialog(activity, (v, stunde, minute) -> {
            wann.set(Calendar.HOUR_OF_DAY, stunde);
            wann.set(Calendar.MINUTE, minute);
            zeitZeigen();
        }, wann.get(Calendar.HOUR_OF_DAY), wann.get(Calendar.MINUTE), true).show());
        EditText wort = eingabe("Kommentar (freiwillig)");
        wort.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        wort.setFilters(new InputFilter[]{new InputFilter.LengthFilter(300)});
        spalte.addView(wort, breit(12));
        titelZeigen();
        zeitZeigen();
        ScrollView rolle = new ScrollView(activity);
        rolle.addView(spalte);
        AlertDialog dialog = new AlertDialog.Builder(activity).setTitle("Mit " + freund + " verabreden").setView(rolle)
            .setNegativeButton("Abbrechen", null).setPositiveButton("Vorschlagen", null).create();
        Bewegung.dialogAuftritt(dialog);
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            if (wann.getTimeInMillis() <= System.currentTimeMillis()) {
                uhr.setError("Schon vorbei");
                android.widget.Toast.makeText(activity, "Der Zeitpunkt ist schon vorbei.", android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
            JSONObject t = titel.get(gewaehlt);
            try {
                JSONObject was = new JSONObject().put("wann", wann.getTimeInMillis()).put("text", wort.getText().toString().trim());
                for (String feld : new String[]{"titel", "url", "anbieter", "bild", "typ"}) was.put(feld, t.optString(feld));
                was.put("staffel", t.optBoolean("serie") ? lesen(staffel) : 0).put("folge", t.optBoolean("serie") ? lesen(folge) : 0);
                dialog.dismiss();
                fertig.accept(was);
            } catch (JSONException unmoeglich) { }
        });
    }

    private static int lesen(EditText feld) {
        try {
            return Math.max(1, Integer.parseInt(feld.getText().toString().trim()));
        } catch (NumberFormatException leer) {
            return 1;
        }
    }

    private void titelWaehlen() {
        String[] namen = new String[titel.size()];
        for (int i = 0; i < namen.length; i += 1) namen[i] = titel.get(i).optString("titel");
        new AlertDialog.Builder(activity).setTitle("Was wollt ihr schauen?").setItems(namen, (dialog, nummer) -> {
            gewaehlt = nummer;
            titelZeigen();
        }).setNegativeButton("Abbrechen", null).show();
    }

    private void titelZeigen() {
        JSONObject t = titel.get(gewaehlt);
        name.setText(t.optString("titel"));
        folgen.setVisibility(t.optBoolean("serie") ? View.VISIBLE : View.GONE);
        staffel.setText(String.valueOf(Math.max(1, t.optInt("staffel"))));
        folge.setText(String.valueOf(Math.max(1, t.optInt("folge"))));
    }

    private void zeitZeigen() {
        tag.setText(new SimpleDateFormat("EEEE, d. MMMM", Locale.GERMANY).format(wann.getTime()));
        uhr.setText(new SimpleDateFormat("HH:mm", Locale.GERMANY).format(wann.getTime()) + " Uhr");
        uhr.setError(null);
    }

    private TextView feld(LinearLayout spalte, String beschriftung, Runnable klick) {
        TextView feld = new TextView(activity);
        feld.setTextSize(16);
        feld.setTextColor(Theme.TEXT_PRIMARY);
        feld.setMaxLines(2);
        feld.setEllipsize(TextUtils.TruncateAt.END);
        feld.setGravity(Gravity.CENTER_VERTICAL);
        feld.setMinHeight(dp(48));
        feld.setPadding(dp(14), dp(8), dp(14), dp(8));
        feld.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, 12, klick == null ? Color.TRANSPARENT : Theme.BORDER, 1));
        if (klick != null) feld.setOnClickListener(v -> klick.run());
        spalte.addView(schild(beschriftung), breit(10));
        spalte.addView(feld, breit(4));
        return feld;
    }

    private EditText zahl(String beschriftung) {
        LinearLayout block = new LinearLayout(activity);
        block.setOrientation(LinearLayout.VERTICAL);
        block.addView(schild(beschriftung));
        EditText feld = eingabe("");
        feld.setInputType(InputType.TYPE_CLASS_NUMBER);
        feld.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4)});
        feld.setContentDescription(beschriftung);
        block.addView(feld, breit(4));
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        masse.topMargin = dp(10);
        if (folgen.getChildCount() > 0) masse.leftMargin = dp(10);
        folgen.addView(block, masse);
        return feld;
    }

    private EditText eingabe(String hinweis) {
        EditText feld = new EditText(activity);
        feld.setHint(hinweis);
        feld.setTextSize(16);
        feld.setTextColor(Theme.TEXT_PRIMARY);
        feld.setHintTextColor(Theme.TEXT_DISABLED);
        feld.setMinHeight(dp(48));
        feld.setPadding(dp(14), dp(8), dp(14), dp(8));
        feld.setBackground(MobileViews.shape(activity, Theme.SURFACE_ELEVATED, 12, Theme.BORDER, 1));
        return feld;
    }

    private TextView schild(String wort) {
        TextView text = new TextView(activity);
        text.setText(wort);
        text.setTextSize(13);
        text.setTextColor(Theme.TEXT_SECONDARY);
        return text;
    }

    private LinearLayout.LayoutParams breit(int oben) {
        LinearLayout.LayoutParams masse = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        masse.topMargin = dp(oben);
        return masse;
    }

    private int dp(float wert) {
        return MobileViews.dp(activity, wert);
    }
}
