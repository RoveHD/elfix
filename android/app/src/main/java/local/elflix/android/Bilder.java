package local.elflix.android;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;
import android.util.LruCache;
import android.view.View;
import android.widget.ImageView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Die Titelbilder der Karten - holen, merken, anzeigen.
 *
 * <p>Am Rechner traegt jede Karte das Bild des Titels; auf dem Telefon standen
 * dort zwei Buchstaben. Nicht, weil das Bild fehlte - es steht laengst im
 * Eintrag und kommt sogar ueber den Geraeteabgleich mit -, sondern weil es
 * niemand geholt hat. Genau das tut diese Klasse, und mehr nicht.
 *
 * <p>Zwei Speicher, aus zwei Gruenden. Der im Arbeitsspeicher haelt, was gerade
 * auf dem Schirm ist: eine Liste wird beim Blaettern staendig neu gezeichnet,
 * und ohne ihn flackerte jede Karte. Der auf der Platte haelt es ueber den
 * Neustart hinaus - ein Titelbild aendert sich nicht, und ein Telefon im
 * Mobilfunk soll es kein zweites Mal laden muessen.
 *
 * <p>Verkleinert wird schon beim Dekodieren. Ein Poster kommt mit 600 mal 900
 * Pixeln herein und liegt auf einer Karte von 66 dp - ungerechnet waeren das
 * zwei Megabyte je Karte, und zwanzig Karten haetten die App aus dem Speicher
 * getragen.
 *
 * <p>Alles hier ist statisch und ohne Zustand ausser den Speichern: eine Karte
 * entsteht in {@link MobileViews} und {@link TvViews}, und die kennen keine
 * Activity.
 */
public final class Bilder {
    private static final String TAG = CrashReporter.TAG;
    private static final String ORDNER = "titelbilder";
    /** Wie viel Platz die Bilder auf der Platte hoechstens belegen. */
    private static final long PLATZ_BYTES = 40L * 1024 * 1024;
    private static final int TIMEOUT_MS = 12_000;
    private static final String AGENT =
        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";

    /**
     * Mit wie vielen Bits je Bildpunkt ein Titelbild im Speicher liegt.
     *
     * <p><b>Zwei statt vier Byte.</b> Gemessen am 2026-08-28 auf dem Handy-
     * Emulator, erste 45 Sekunden nach dem Start: <em>165 Verdraengungen</em>
     * bei einem randvollen Speicher (46610 von 49152 KB). Genau das ist das
     * gemeldete Flackern: was verdraengt wurde, faengt beim naechsten Zeichnen
     * wieder beim Platzhalter an - und beim Start wird sechsmal gezeichnet.
     *
     * <p>Der Titelhintergrund allein wiegt schwer. Er wird in Bildschirmbreite
     * dekodiert; ein Quellbild von 1280 mal 720 ergibt in ARGB_8888 3,7 MB, und
     * fuenf davon sind ein Drittel des ganzen Speichers.
     *
     * <p>Ein Titelbild ist ein Foto ohne Transparenz - hinter ihm liegt der
     * gestaltete Platzhalter, davor ein Verlauf. RGB_565 halbiert den Bedarf
     * genau und ist an einem Foto dieser Groesse nicht zu unterscheiden. Was
     * damit *nicht* geht, ist Transparenz: ein PNG mit durchsichtigen Stellen
     * bekaeme Schwarz dahinter. Anbieter liefern Poster als JPEG oder WebP,
     * und der Fall ist in dieser App keiner.
     */
    private static final Bitmap.Config FARBEN = Bitmap.Config.RGB_565;

    private static final ExecutorService netz = Executors.newFixedThreadPool(3);
    /** Die Suche nach Ersatz liest ganze Seiten - sie soll die Karten nicht aufhalten. */
    private static final ExecutorService ersatzNetz = Executors.newSingleThreadExecutor();
    private static final Handler haupt = new Handler(Looper.getMainLooper());

    /**
     * Wann ein gescheiterter Abruf noch einmal laeuft.
     *
     * <p>Bis 2.1.36 gar nicht: ein Aussetzer im Mobilfunk, und die Karte zeigte
     * ihre zwei Buchstaben, bis jemand die Seite neu aufbaute.
     */
    private static final long[] WIEDER_MS = {1500, 6000, 20_000};
    /** So lange gilt eine Adresse ohne Ersatz als erledigt. */
    private static final long TOT_MS = 30L * 60 * 1000;
    private static final java.util.concurrent.ConcurrentHashMap<String, Long> tot =
        new java.util.concurrent.ConcurrentHashMap<>();
    /** Bilder, die auf die Rueckkehr des Netzes warten. Nur im Hauptthread. */
    private static final java.util.ArrayList<java.lang.ref.WeakReference<ImageView>> offen =
        new java.util.ArrayList<>();

    /** Diese Adresse gibt es beim Anbieter nicht mehr (404, 410). */
    private static final class NichtMehrDa extends java.io.IOException {
        NichtMehrDa(String adresse) {
            super("nicht mehr da: " + adresse);
        }
    }

    private static LruCache<String, Bitmap> speicher;
    private static boolean aufgeraeumt;

    /**
     * Wer gerade auf welches Bild wartet.
     *
     * <p><b>Warum es das gibt.</b> Gemessen am 2026-08-28 auf dem Handy-
     * Emulator, erste 45 Sekunden nach dem Start: <em>569 Ladeauftraege fuer
     * 108 verschiedene Bilder</em>, eines allein vierzehnmal. Der Grund war
     * nicht der Speicher - der greift erst, wenn ein Auftrag fertig ist. Bis
     * dahin lief jeder weitere Auftrag zu derselben Adresse an ihm vorbei und
     * legte noch eine Datei-Lesung samt vollstaendiger Dekodierung auf die drei
     * Threads. Die Karten, die gerade auf dem Schirm standen, warteten damit
     * hinter der vierzehnten Kopie eines Bildes, das laengst unterwegs war.
     *
     * <p>Also wird je Schluessel genau einmal geholt. Wer in der Zwischenzeit
     * dasselbe Bild will, haengt sich an und bekommt dieselbe Bitmap.
     */
    private static final java.util.HashMap<String, java.util.ArrayList<Wartender>> laufend =
        new java.util.HashMap<>();

    /** Ein Ziel, das auf ein Bild wartet - samt dem, was danach zu tun ist. */
    private static final class Wartender {
        final ImageView ziel;
        final String schluessel;
        final Runnable beiBild;
        final BildAntwort antwort;
        /** Woran ein zweiter Versuch ansetzt. */
        String adresse = "";
        int breite;
        int hoehe;
        int versuch;

        /** Ob dieses Bild noch gewollt ist - Listen benutzen ihre Ansichten wieder. */
        boolean gewollt() {
            return ziel == null || schluessel.equals(ziel.getTag());
        }

        Wartender(ImageView ziel, String schluessel, Runnable beiBild) {
            this.ziel = ziel;
            this.schluessel = schluessel;
            this.beiBild = beiBild;
            this.antwort = null;
        }

        Wartender(String schluessel, BildAntwort antwort) {
            this.ziel = null;
            this.schluessel = schluessel;
            this.beiBild = null;
            this.antwort = antwort;
        }
    }

    /** Ergebnis eines vorbereiteten Bildes; beide Wege laufen im Hauptthread. */
    interface BildAntwort {
        void bereit(String schluessel, Bitmap bild);
        void fehlgeschlagen(String schluessel);
    }

    private Bilder() {
    }

    /**
     * Das Bild an eine Karte haengen.
     *
     * <p>Der Aufruf kehrt sofort zurueck; geholt wird nebenher. Bis dahin
     * bleibt stehen, was die Karte ohnehin zeigt - der gestaltete Platzhalter
     * mit den Anfangsbuchstaben. Scheitert der Abruf am Netz, laeuft er von
     * selbst noch einmal ({@link #WIEDER_MS}); hat der Anbieter das Bild
     * geloescht, kommt das heutige ({@link Bildersatz}). Kommt nie eines (kaputte
     * Adresse, Anbieter blockt), bleibt er einfach stehen; ein Loch entsteht
     * nicht.
     *
     * <p><b>Steht schon das richtige Bild da, geschieht nichts.</b> Hier wurde
     * bis hierher bei jedem Aufruf zuerst {@code setImageDrawable(null)} und
     * {@code GONE} gesetzt - auch dann, wenn genau dieses Bild in genau dieser
     * Groesse schon in genau diesem {@link ImageView} stand. Beim Titel-
     * hintergrund, der sich alle fuenfzehn Sekunden neu zeichnet, war das der
     * sichtbare Sprung: Bild weg, Platzhalter da, Bild wieder da.
     *
     * @param ziel     wohin das Bild gehoert
     * @param adresse  die Bildadresse aus dem Eintrag, leer erlaubt
     * @param breiteDp Kartenmass, damit nicht groesser dekodiert wird als noetig
     * @param beiBild  laeuft im Hauptthread, sobald wirklich ein Bild da ist
     */
    static void laden(ImageView ziel, String adresse, int breiteDp, int hoeheDp, Runnable beiBild) {
        if (ziel == null) return;
        String sauber = adresse == null ? "" : adresse.trim();
        if (sauber.isEmpty()) {
            ziel.setTag(null);
            ziel.setImageDrawable(null);
            ziel.setVisibility(ImageView.GONE);
            return;
        }

        Context context = ziel.getContext().getApplicationContext();
        float dichte = context.getResources().getDisplayMetrics().density;
        int breite = Math.max(1, Math.round(breiteDp * dichte));
        int hoehe = Math.max(1, Math.round(hoeheDp * dichte));
        String schluessel = sauber + "@" + breite + "x" + hoehe;

        // Dasselbe Bild in derselben Groesse steht schon da. Nichts anfassen -
        // aber die Karte erfaehrt es trotzdem, sonst blendet sie ihren
        // Platzhalter wieder ein.
        if (schluessel.equals(ziel.getTag()) && ziel.getDrawable() != null) {
            if (beiBild != null) beiBild.run();
            return;
        }

        // Ein anderes Bild als bisher: erst jetzt raeumen. Der Merker haengt am
        // Ziel, nicht am Auftrag - Listen benutzen ihre Ansichten wieder, und
        // die Antwort auf den vorigen Auftrag darf nicht im Bild des naechsten
        // landen.
        ziel.setTag(schluessel);
        ziel.setImageDrawable(null);
        ziel.setVisibility(ImageView.GONE);

        Bitmap bekannt = speicher(context).get(schluessel);
        if (bekannt != null) {
            zeigen(ziel, schluessel, bekannt, beiBild, false);
            return;
        }
        anstellen(context, sauber, schluessel, breite, hoehe,
            new Wartender(ziel, schluessel, beiBild));
    }

    /**
     * Ein Bild holen, ohne das derzeit sichtbare Bild anzufassen.
     *
     * <p>Der Titelhintergrund braucht diese zweite Form: Beim Wechsel bleibt
     * das bisherige Bild samt passendem Text stehen, bis der Nachfolger
     * tatsaechlich dekodiert ist. Erst der Aufrufer entscheidet dann in einem
     * Schritt ueber Bild und Text. Dadurch gibt es weder einen leeren
     * Zwischenstand noch altes Bild unter einem neuen Titel.
     *
     * <p>Speicher, Platte, Netz und laufende gleiche Auftraege werden mit
     * {@link #laden} geteilt. Nur das Ziel wird nicht vorzeitig veraendert.
     */
    static void vorbereiten(Context context, String adresse, int breiteDp, int hoeheDp,
                             BildAntwort antwort) {
        if (antwort == null) return;
        String sauber = adresse == null ? "" : adresse.trim();
        if (context == null || sauber.isEmpty()) {
            imHauptthread(() -> antwort.fehlgeschlagen(""));
            return;
        }
        Context anwendung = context.getApplicationContext();
        float dichte = anwendung.getResources().getDisplayMetrics().density;
        int breite = Math.max(1, Math.round(breiteDp * dichte));
        int hoehe = Math.max(1, Math.round(hoeheDp * dichte));
        String schluessel = sauber + "@" + breite + "x" + hoehe;
        Bitmap bekannt = speicher(anwendung).get(schluessel);
        if (bekannt != null) {
            imHauptthread(() -> antwort.bereit(schluessel, bekannt));
            return;
        }
        anstellen(anwendung, sauber, schluessel, breite, hoehe,
            new Wartender(schluessel, antwort));
    }

    /** Ob genau dieses fertig geladene Bild bereits im Ziel steht. */
    static boolean stehtIn(ImageView ziel, String adresse, int breiteDp, int hoeheDp) {
        if (ziel == null || ziel.getDrawable() == null || ziel.getVisibility() != View.VISIBLE) {
            return false;
        }
        String sauber = adresse == null ? "" : adresse.trim();
        if (sauber.isEmpty()) return false;
        Context context = ziel.getContext().getApplicationContext();
        float dichte = context.getResources().getDisplayMetrics().density;
        int breite = Math.max(1, Math.round(breiteDp * dichte));
        int hoehe = Math.max(1, Math.round(hoeheDp * dichte));
        return (sauber + "@" + breite + "x" + hoehe).equals(ziel.getTag());
    }

    /** Ein fertig vorbereitetes Bild ohne eine zweite Ladeanimation uebernehmen. */
    static void vorbereitetZeigen(ImageView ziel, String schluessel, Bitmap bild) {
        if (ziel == null || bild == null) return;
        ziel.animate().cancel();
        ziel.setTag(schluessel);
        ziel.setImageBitmap(bild);
        ziel.setVisibility(View.VISIBLE);
        ziel.setAlpha(1f);
        ziel.setScaleX(1f);
        ziel.setScaleY(1f);
    }

    /** Das Bild fuer einen fehlenden Nachfolger bewusst zum Platzhalter machen. */
    static void vorbereitetLeeren(ImageView ziel, String schluessel) {
        if (ziel == null) return;
        ziel.animate().cancel();
        ziel.setTag(schluessel == null ? "" : schluessel);
        ziel.setImageDrawable(null);
        ziel.setVisibility(View.GONE);
        ziel.setAlpha(1f);
        ziel.setScaleX(1f);
        ziel.setScaleY(1f);
    }

    private static void imHauptthread(Runnable was) {
        if (Looper.myLooper() == Looper.getMainLooper()) was.run();
        else haupt.post(was);
    }

    /**
     * Einen Wartenden an den Auftrag zu diesem Schluessel haengen - und den
     * Auftrag anlegen, falls er noch nicht laeuft.
     */
    private static void anstellen(Context context, String adresse, String schluessel,
                                  int breite, int hoehe, Wartender wartender) {
        wartender.adresse = adresse;
        wartender.breite = breite;
        wartender.hoehe = hoehe;
        synchronized (laufend) {
            java.util.ArrayList<Wartender> warteschlange = laufend.get(schluessel);
            if (warteschlange != null) {
                warteschlange.add(wartender);
                return;
            }
            warteschlange = new java.util.ArrayList<>();
            warteschlange.add(wartender);
            laufend.put(schluessel, warteschlange);
        }
        netz.execute(() -> {
            try {
                Bitmap bild = holen(context, adresse, breite, hoehe);
                fertigstellen(context, schluessel, bild, bild == null && !istTot(adresse));
            } catch (NichtMehrDa weg) {
                // Die Wartenden bleiben angehaengt: kommt der Ersatz, ist er ihr Bild.
                ersatzNetz.execute(() -> {
                    Bitmap ersatz = null;
                    boolean nochmal = false;
                    try {
                        ersatz = ersatzHolen(context, lesbareAdresse(adresse), breite, hoehe);
                    } catch (NichtMehrDa endgueltig) {
                        tot.put(adresse, android.os.SystemClock.elapsedRealtime());
                        Log.d(TAG, "Titelbild ohne Ersatz: " + adresse);
                    } catch (Exception | OutOfMemoryError fehler) {
                        nochmal = true;
                    }
                    fertigstellen(context, schluessel, ersatz, nochmal);
                });
            }
        });
    }

    /**
     * Das Ergebnis an alle verteilen, die darauf warten.
     *
     * @param nochmal ob ein weiterer Versuch lohnt, wenn kein Bild da ist
     */
    private static void fertigstellen(Context context, String schluessel, Bitmap bild, boolean nochmal) {
        if (bild != null) speicher(context).put(schluessel, bild);
        java.util.ArrayList<Wartender> fertig;
        synchronized (laufend) {
            fertig = laufend.remove(schluessel);
        }
        if (fertig == null) return;
        haupt.post(() -> {
            for (Wartender einer : fertig) {
                if (bild != null) {
                    if (einer.antwort != null) einer.antwort.bereit(einer.schluessel, bild);
                    else zeigen(einer.ziel, einer.schluessel, bild, einer.beiBild, true);
                } else if (nochmal && einer.versuch < (einer.antwort == null ? WIEDER_MS.length : 1)) {
                    // Der Titelhintergrund haelt solange das vorige Bild fest;
                    // er fragt deshalb nur ein zweites Mal.
                    haupt.postDelayed(() -> {
                        if (!einer.gewollt()) return;
                        anstellen(context, einer.adresse, einer.schluessel, einer.breite, einer.hoehe, einer);
                    }, WIEDER_MS[einer.versuch++]);
                } else if (einer.antwort != null) {
                    einer.antwort.fehlgeschlagen(einer.schluessel);
                } else if (nochmal && einer.gewollt()) {
                    einer.ziel.setTag(R.id.elfix_bild_offen, einer);
                    offen.add(new java.lang.ref.WeakReference<>(einer.ziel));
                }
            }
        });
    }

    /** Das Netz ist wieder da: alles noch Sichtbare holen, was daran gescheitert war. */
    private static void offeneHolen(Context context) {
        java.util.ArrayList<java.lang.ref.WeakReference<ImageView>> liste = new java.util.ArrayList<>(offen);
        offen.clear();
        for (java.lang.ref.WeakReference<ImageView> verweis : liste) {
            ImageView ziel = verweis.get();
            if (ziel == null) continue;
            Object auftrag = ziel.getTag(R.id.elfix_bild_offen);
            ziel.setTag(R.id.elfix_bild_offen, null);
            if (!(auftrag instanceof Wartender)) continue;
            Wartender einer = (Wartender) auftrag;
            if (!einer.gewollt() || ziel.getDrawable() != null) continue;
            einer.versuch = 0;
            anstellen(context, einer.adresse, einer.schluessel, einer.breite, einer.hoehe, einer);
        }
    }

    /**
     * Bilder nur laden, solange ihre Karte in der Naehe des Bildschirms ist.
     *
     * <p>Fuer kurze Reihen braucht es das nicht - da laedt {@link #laden}
     * einfach alles. Die Entdeckungsseite ist etwas anderes: sie waechst beim
     * Scrollen unbegrenzt weiter, und jedes gesetzte Bitmap bleibt am
     * {@link ImageView} haengen, auch wenn die Karte laengst hundert Zeilen
     * weiter oben steht. Der Bildspeicher raeumt es dann nicht mehr weg - er
     * kennt es zwar nicht mehr, aber die Ansicht haelt es fest. Bei
     * dreihundert Karten sind das mehrere hundert Megabyte, und die App
     * verschwindet lautlos.
     *
     * <p>Also wird geladen, was in der Naehe ist, und wieder freigegeben, was
     * es nicht mehr ist. Zurueck bleibt der gestaltete Platzhalter - dieselbe
     * Karte wie vor dem Laden, kein Loch.
     */
    public static final class Sichtfenster {
        /** So weit ueber den Bildschirm hinaus wird geladen. */
        private static final int VORLAUF_DP = 600;

        private static final class Posten {
            final ImageView bild;
            final String adresse;
            final int breiteDp;
            final int hoeheDp;
            final Runnable beiBild;
            final Runnable beiLeer;
            boolean geladen;

            Posten(ImageView bild, String adresse, int breiteDp, int hoeheDp,
                   Runnable beiBild, Runnable beiLeer) {
                this.bild = bild;
                this.adresse = adresse;
                this.breiteDp = breiteDp;
                this.hoeheDp = hoeheDp;
                this.beiBild = beiBild;
                this.beiLeer = beiLeer;
            }
        }

        private final java.util.ArrayList<Posten> posten = new java.util.ArrayList<>();
        /**
         * Wann zuletzt nachgesehen wurde.
         *
         * <p>Der Aufruf haengt an jedem Scrollschritt, und die Liste hat auf
         * einer weit gescrollten Entdeckungsseite mehrere hundert Eintraege.
         * Jeden davon sechzigmal in der Sekunde zu vermessen waere genau das
         * Ruckeln, das diese Klasse verhindern soll. Ein Achtelsekunde reicht:
         * so weit scrollt niemand, dass ein Bild zu spaet kaeme.
         */
        private long zuletzt;
        private static final long PAUSE_MS = 120;

        /**
         * Ein Bild anmelden. Geholt wird es erst, wenn seine Karte in die Naehe
         * des Bildschirms kommt.
         *
         * @param beiLeer laeuft, wenn das Bild wieder freigegeben wird - dort
         *                gehoert der Platzhalter zurueck
         */
        public void merken(ImageView bild, String adresse, int breiteDp, int hoeheDp,
                           Runnable beiBild, Runnable beiLeer) {
            if (bild == null) return;
            String sauber = adresse == null ? "" : adresse.trim();
            if (sauber.isEmpty()) return;
            posten.add(new Posten(bild, sauber, breiteDp, hoeheDp, beiBild, beiLeer));
        }

        /** Alles vergessen - beim Verlassen der Seite. */
        public void leeren() {
            posten.clear();
        }

        /** Entfernt nur Bilder abgehaengter Karten; ueberlappende Rasterzeilen bleiben unveraendert. */
        public void behalten(java.util.List<? extends View> ansichten) {
            java.util.HashSet<ImageView> behalten = new java.util.HashSet<>();
            if (ansichten != null) for (View ansicht : ansichten) bilderDarunter(ansicht, behalten);
            for (int i = posten.size() - 1; i >= 0; i -= 1) {
                Posten eintrag = posten.get(i);
                if (behalten.contains(eintrag.bild)) continue;
                eintrag.bild.setImageDrawable(null);
                eintrag.bild.setVisibility(View.GONE);
                eintrag.bild.setTag(null);
                if (eintrag.beiLeer != null) eintrag.beiLeer.run();
                posten.remove(i);
            }
        }

        private static void bilderDarunter(View ansicht, java.util.Set<ImageView> ziel) {
            if (ansicht instanceof ImageView) ziel.add((ImageView) ansicht);
            if (!(ansicht instanceof android.view.ViewGroup)) return;
            android.view.ViewGroup gruppe = (android.view.ViewGroup) ansicht;
            for (int i = 0; i < gruppe.getChildCount(); i += 1) bilderDarunter(gruppe.getChildAt(i), ziel);
        }

        /**
         * Nachsehen, was jetzt in der Naehe ist.
         *
         * <p>Billig gehalten: es wird nur gerechnet, kein Bild angefasst, das
         * schon im richtigen Zustand ist. Der Aufruf haengt an jedem
         * Scrollschritt.
         */
        public void pruefen(View fenster) {
            pruefen(fenster, false);
        }

        /** @param sofort ohne Pause - nach dem Anhaengen neuer Karten */
        public void pruefen(View fenster, boolean sofort) {
            if (fenster == null || posten.isEmpty()) return;
            long jetzt = android.os.SystemClock.uptimeMillis();
            if (!sofort && jetzt - zuletzt < PAUSE_MS) return;
            zuletzt = jetzt;
            int vorlauf = Math.round(VORLAUF_DP
                * fenster.getResources().getDisplayMetrics().density);
            int[] rahmen = new int[2];
            fenster.getLocationOnScreen(rahmen);
            int oben = rahmen[1] - vorlauf;
            int unten = rahmen[1] + fenster.getHeight() + vorlauf;
            int[] stelle = new int[2];
            for (Posten eintrag : posten) {
                if (eintrag.bild.getWindowToken() == null) continue;
                eintrag.bild.getLocationOnScreen(stelle);
                int hoehe = eintrag.bild.getHeight();
                // Eine Karte, die noch nie gemessen wurde, steht bei 0 - das
                // waere "weit oben" und damit nie in der Naehe. Sie gilt
                // deshalb als sichtbar, bis sie eine Hoehe hat.
                boolean nah = hoehe <= 0 || (stelle[1] + hoehe >= oben && stelle[1] <= unten);
                if (nah == eintrag.geladen) continue;
                eintrag.geladen = nah;
                if (nah) {
                    laden(eintrag.bild, eintrag.adresse, eintrag.breiteDp, eintrag.hoeheDp,
                        eintrag.beiBild);
                } else {
                    eintrag.bild.setImageDrawable(null);
                    eintrag.bild.setVisibility(View.GONE);
                    eintrag.bild.setTag(null);
                    if (eintrag.beiLeer != null) eintrag.beiLeer.run();
                }
            }
        }
    }

    /**
     * @param eingeblendet ob das Bild sanft aufkommen soll. Nur fuer Bilder, auf
     *                     die wirklich gewartet wurde: was aus dem Speicher
     *                     kommt, steht schon im ersten Bild der Seite da und
     *                     duerfte nicht erst einblenden - das waere ein
     *                     Flackern, wo vorher keins war.
     */
    private static void zeigen(ImageView ziel, String schluessel, Bitmap bild, Runnable beiBild,
                               boolean eingeblendet) {
        if (!schluessel.equals(ziel.getTag())) return;
        ziel.setImageBitmap(bild);
        ziel.setVisibility(ImageView.VISIBLE);
        if (eingeblendet) {
            long dauer = Bewegung.dauer(ziel.getContext(), Bewegung.AUFTRITT);
            if (dauer > 0) {
                // Blende und ein Hauch Zoom: von 1.03 auf 1. Das Bild kommt
                // damit aus der Tiefe statt aus dem Nichts - und weil der
                // Platzhalter darunter dieselbe Flaeche fuellt, sieht man
                // keinen Rand, waehrend es noch groesser ist.
                ziel.setAlpha(0f);
                boolean weit = Bewegung.weiteWege(ziel.getContext());
                ziel.setScaleX(weit ? 1.03f : 1f);
                ziel.setScaleY(weit ? 1.03f : 1f);
                ziel.animate().alpha(1f).scaleX(1f).scaleY(1f)
                    .setDuration(dauer).setInterpolator(Bewegung.hinein()).start();
            } else {
                ziel.setAlpha(1f);
                ziel.setScaleX(1f);
                ziel.setScaleY(1f);
            }
        } else {
            // Aus dem Speicher: es stand schon im ersten Bild der Seite da und
            // darf nicht erst einblenden - das waere ein Flackern, wo vorher
            // keins war.
            ziel.animate().cancel();
            ziel.setAlpha(1f);
            ziel.setScaleX(1f);
            ziel.setScaleY(1f);
        }
        if (beiBild != null) beiBild.run();
    }

    /** Wie viel Arbeitsspeicher das ganze Geraet hat, in Megabyte. */
    private static long geraeteSpeicherMb(android.app.ActivityManager verwalter) {
        try {
            android.app.ActivityManager.MemoryInfo lage = new android.app.ActivityManager.MemoryInfo();
            verwalter.getMemoryInfo(lage);
            return lage.totalMem / (1024 * 1024);
        } catch (Exception fehler) {
            // Keine Auskunft heisst: nicht klein. Ein Deckel, den man nicht
            // begruenden kann, ist keiner.
            return Long.MAX_VALUE;
        }
    }

    /**
     * Alle gemerkten Bilder hergeben - wenn das Geraet Speicher braucht.
     *
     * <p>Kein Verlust, nur Arbeit: jedes Bild liegt auf der Platte und ist von
     * dort in Millisekunden wieder da. Was hier zaehlt, ist der Augenblick, in
     * dem Android sonst den WebView-Renderer abschiesst.
     */
    static synchronized void speicherFreigeben() {
        if (speicher == null) return;
        speicher.evictAll();
    }

    private static synchronized LruCache<String, Bitmap> speicher(Context context) {
        if (speicher == null) {
            // Ein Viertel des Heaps.
            //
            // <p>Hier stand ein Achtel - die uebliche Faustregel, und fuer eine
            // Liste, die man durchblaettert, die richtige. Fuer diese
            // Startseite war sie zu klein. Gemessen am 2026-08-28 auf dem
            // Handy-Emulator (192 MB Heap, also 24 MB Speicher): <em>279
            // abgelegte Bilder, 235 davon wieder verdraengt</em>. Der
            // Titelhintergrund allein wiegt schwer - er wird in Bildschirm-
            // breite dekodiert, waehrend eine Kachel ein Sechstel davon
            // braucht -, und fuenf davon reichen, um die uebrigen hundert
            // hinauszudraengen.
            //
            // <p>Sichtbar wurde das als das gemeldete Flackern: jedes
            // Neuzeichnen fand einen leeren Speicher vor und musste jedes Bild
            // von der Platte neu dekodieren. Der Platzhalter stand also nicht
            // deshalb da, weil ein Bild fehlte, sondern weil es zum wievielten
            // Mal auch immer geholt wurde.
            int platz = (int) (Runtime.getRuntime().maxMemory() / 1024 / 4);
            // Ein Deckel fuer kleine Geraete.
            //
            // Das Viertel oben ist am Handy-Emulator gemessen, und dort stimmt
            // es. Ein Fernsehstick rechnet anders: derselbe Heap, aber 1,7 GB
            // fuer das ganze Geraet - und der WebView-Renderer, der die
            // Anbieterseite traegt, ist ein *eigener* Prozess, der sich aus
            // demselben Vorrat bedient. Ein Viertel Heap voller Bitmaps heisst
            // dort: der Renderer wird abgeschossen, und das ist der Absturz.
            //
            // Also auf kleinen Geraeten hoechstens sechzehn Megabyte. Das
            // reicht fuer die sichtbaren Kacheln und den Titelhintergrund; was
            // darueber hinaus faellt, liegt auf der Platte und ist in
            // Millisekunden wieder da.
            android.app.ActivityManager verwalter =
                (android.app.ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            boolean klein = verwalter != null
                && (verwalter.isLowRamDevice() || geraeteSpeicherMb(verwalter) < 2048);
            if (klein) platz = Math.min(platz, 16 * 1024);
            speicher = new LruCache<String, Bitmap>(Math.max(2048, platz)) {
                @Override
                protected int sizeOf(String schluessel, Bitmap wert) {
                    return wert.getByteCount() / 1024;
                }
            };
        }
        if (!aufgeraeumt) {
            aufgeraeumt = true;
            Context anwendung = context.getApplicationContext();
            netz.execute(() -> aufraeumen(anwendung));
            Netz.beiRueckkehr(anwendung, () -> offeneHolen(anwendung));
        }
        return speicher;
    }

    /* --------------------------------------------------------------- Holen */

    /** Ob diese Adresse gerade erst als endgueltig leer festgestellt wurde. */
    private static boolean istTot(String adresse) {
        Long erledigt = tot.get(adresse);
        return erledigt != null && android.os.SystemClock.elapsedRealtime() - erledigt < TOT_MS;
    }

    private static Bitmap holen(Context context, String adresse, int breite, int hoehe) throws NichtMehrDa {
        try {
            String gewollt = adresse;
            if (adresse.startsWith("data:")) return ausDatenAdresse(adresse, breite, hoehe);
            if (!adresse.startsWith("http")) throw new NichtMehrDa(adresse);
            adresse = lesbareAdresse(adresse);

            File datei = ablage(context, adresse);
            if (datei.isFile() && datei.length() > 0) {
                Bitmap ausAblage = dekodieren(datei, breite, hoehe);
                if (ausAblage != null) return ausAblage;
                // Eine unlesbare Datei ist schlimmer als keine: sie stuende
                // jedem weiteren Versuch im Weg.
                if (!datei.delete()) Log.d(TAG, "Titelbild nicht loeschbar: " + datei.getName());
            }
            if (istTot(gewollt)) return null;
            return ablegen(datei, herunterladen(adresse), breite, hoehe);
        } catch (NichtMehrDa weg) {
            throw weg;
        } catch (Exception fehler) {
            Log.d(TAG, "Titelbild nicht geladen: " + fehler);
            return null;
        } catch (OutOfMemoryError knapp) {
            Log.w(TAG, "Titelbild zu gross fuer den Speicher", knapp);
            return null;
        }
    }

    /** Geholte Bytes auf die Platte legen und als Bild in Kartengroesse zurueckgeben. */
    private static Bitmap ablegen(File datei, byte[] roh, int breite, int hoehe) {
        if (roh == null || roh.length == 0) return null;
        Bitmap bild = dekodieren(roh, breite, hoehe);
        // Erst pruefen, dann ablegen: eine Fehlerseite mit Status 200 ist kein
        // Bild und hat auf der Platte nichts verloren.
        if (bild != null) schreiben(datei, roh);
        return bild;
    }

    /**
     * Ersatz fuer ein Bild, das der Anbieter geloescht hat - siehe {@link Bildersatz}.
     *
     * <p>Abgelegt wird er unter der <em>alten</em> Adresse. Damit ist er beim
     * naechsten Mal auf jeder Karte sofort da, die sie noch im Eintrag traegt.
     *
     * @throws NichtMehrDa wenn es auch keinen Ersatz gibt
     */
    private static Bitmap ersatzHolen(Context context, String adresse, int breite, int hoehe) throws Exception {
        File datei = ablage(context, adresse);
        String einfach = Bildersatz.einfacheGroesse(adresse);
        if (!einfach.isEmpty()) {
            try {
                Bitmap bild = ablegen(datei, herunterladen(einfach), breite, hoehe);
                if (bild != null) return bild;
            } catch (NichtMehrDa auchNicht) {
                // Dann ueber die Seite des Titels.
            }
        }
        String seite = Bildersatz.seiteZu(adresse);
        if (seite.isEmpty()) throw new NichtMehrDa(adresse);
        String[] gelandet = {seite};
        String html = seitentext(seite, 400_000, gelandet);
        if (!Bildersatz.gehoertZu(gelandet[0], adresse)) throw new NichtMehrDa(adresse);
        String neu = lesbareAdresse(Bildersatz.ausSeite(html, gelandet[0]));
        if (neu.isEmpty() || neu.equals(adresse)) throw new NichtMehrDa(adresse);
        Bitmap bild = ablegen(datei, herunterladen(neu), breite, hoehe);
        if (bild != null) Log.i(TAG, "Titelbild ersetzt: " + Bildersatz.name(adresse));
        return bild;
    }

    /** Eine Seite als Text. In {@code gelandet[0]} steht danach, wo sie wirklich lag. */
    static String seitentext(String adresse, int hoechstens, String[] gelandet) throws Exception {
        HttpURLConnection verbindung = verbinden(adresse, "text/html,application/xhtml+xml", 8000);
        try {
            if (gelandet != null) gelandet[0] = verbindung.getURL().toString();
            StringBuilder text = new StringBuilder();
            try (java.io.Reader leser = new java.io.InputStreamReader(verbindung.getInputStream(),
                java.nio.charset.StandardCharsets.UTF_8)) {
                char[] block = new char[8192];
                int gelesen;
                while (text.length() < hoechstens && (gelesen = leser.read(block)) > 0) {
                    text.append(block, 0, gelesen);
                }
            }
            return text.toString();
        } finally {
            verbindung.disconnect();
        }
    }

    /**
     * Eine Verbindung, die Umleitungen auch ueber die Grenze von https nach
     * http folgt.
     *
     * <p>{@code HttpURLConnection} tut das nie, und AniWorld leitet genau so um
     * (gemessen am 2.1.2027: {@code https://aniworld.to/anime/stream/…} nach
     * {@code http://aniworld.to/anime/…}). Derselbe Wirt bleibt dabei auf https.
     */
    private static HttpURLConnection verbinden(String adresse, String annahme, int frist) throws Exception {
        URL ziel = new URL(adresse);
        for (int sprung = 0; sprung < 5; sprung += 1) {
            HttpURLConnection verbindung = (HttpURLConnection) ziel.openConnection();
            verbindung.setConnectTimeout(frist);
            verbindung.setReadTimeout(frist);
            verbindung.setInstanceFollowRedirects(false);
            verbindung.setRequestProperty("Accept", annahme);
            verbindung.setRequestProperty("User-Agent", AGENT);
            // Manche Anbieter geben ihre Bilder nur an ihre eigene Seite
            // heraus. Der Verweis auf den eigenen Wirt ist das, was ein
            // Browser ohnehin schickte, wenn die Karte dort stuende.
            String herkunft = herkunftVon(ziel.toString());
            if (!herkunft.isEmpty()) verbindung.setRequestProperty("Referer", herkunft);
            int status = verbindung.getResponseCode();
            if (status >= 200 && status < 300) return verbindung;
            String weiter = verbindung.getHeaderField("Location");
            verbindung.disconnect();
            if (status == 404 || status == 410) throw new NichtMehrDa(adresse);
            if (status < 300 || status >= 400 || weiter == null) throw new java.io.IOException("Status " + status);
            URL naechstes = new URL(ziel, weiter);
            if (!naechstes.getProtocol().startsWith("http")) throw new java.io.IOException("Fremdes Ziel");
            if ("https".equals(ziel.getProtocol()) && "http".equals(naechstes.getProtocol())
                && ziel.getHost().equalsIgnoreCase(naechstes.getHost())) {
                naechstes = new URL("https", naechstes.getHost(), naechstes.getFile());
            }
            ziel = naechstes;
        }
        throw new java.io.IOException("Zu viele Umleitungen");
    }

    private static byte[] herunterladen(String adresse) throws Exception {
        HttpURLConnection verbindung = null;
        try {
            // Kein AVIF: BitmapFactory liest es erst ab Android 12, der Fire TV
            // Stick hat Android 9. AniWorld/S.to liefern ohne Formatangabe
            // aber genau das - siehe lesbareAdresse.
            verbindung = verbinden(adresse, "image/webp,image/jpeg,image/png,image/*;q=0.8", TIMEOUT_MS);
            try (InputStream strom = verbindung.getInputStream()) {
                ByteArrayOutputStream puffer = new ByteArrayOutputStream(32 * 1024);
                byte[] block = new byte[16 * 1024];
                int gelesen;
                int gesamt = 0;
                while ((gelesen = strom.read(block)) > 0) {
                    gesamt += gelesen;
                    // Ein Titelbild ist keine zehn Megabyte gross. Was
                    // groesser ist, ist kein Titelbild.
                    if (gesamt > 10 * 1024 * 1024) return null;
                    puffer.write(block, 0, gelesen);
                }
                return puffer.toByteArray();
            }
        } finally {
            if (verbindung != null) verbindung.disconnect();
        }
    }

    /**
     * Bildadressen der S.to-Plattform (S.to, seit 11/2026 auch AniWorld) in
     * eine Form bringen, die dieses Geraet lesen kann.
     *
     * <p>Gemessen am 6.12.2026: {@code /media/images/channel/desktop/<name>}
     * ohne Angabe liefert AVIF, mit {@code ?format=avif} ebenso - beides kann
     * Android 9 nicht dekodieren, die Karte blieb leer. Mit {@code format=jpg}
     * kommt dasselbe Bild als JPEG. {@code /orig/} (so steht es in
     * {@code og:image}) gibt es gar nicht, {@code /desktop/} schon.
     */
    static String lesbareAdresse(String adresse) {
        if (adresse == null || !adresse.contains("/media/images/")) return adresse;
        try {
            java.net.URI uri = new java.net.URI(adresse);
            String pfad = uri.getPath();
            if (pfad == null || !pfad.startsWith("/media/images/")) return adresse;
            pfad = pfad.replaceFirst("^/media/images/([a-z]+)/orig/", "/media/images/$1/desktop/");
            String abfrage = uri.getRawQuery() == null ? "" : uri.getRawQuery();
            if (abfrage.matches("(?i)(?:.*&)?format=(?:avif|webp)(?:&.*)?")) {
                abfrage = abfrage.replaceAll("(?i)format=(?:avif|webp)", "format=jpg");
            } else if (!abfrage.matches("(?i)(?:.*&)?format=[a-z]+(?:&.*)?")) {
                abfrage = abfrage.isEmpty() ? "format=jpg" : abfrage + "&format=jpg";
            }
            return new java.net.URI(uri.getScheme(), uri.getRawAuthority(), pfad, null, null).toString()
                + "?" + abfrage;
        } catch (Exception ungueltig) {
            return adresse;
        }
    }

    private static String herkunftVon(String adresse) {
        try {
            URL url = new URL(adresse);
            return url.getProtocol() + "://" + url.getHost() + "/";
        } catch (Exception fehler) {
            return "";
        }
    }

    private static Bitmap ausDatenAdresse(String adresse, int breite, int hoehe) {
        int komma = adresse.indexOf(',');
        if (komma < 0 || !adresse.substring(0, komma).contains("base64")) return null;
        byte[] roh = Base64.decode(adresse.substring(komma + 1), Base64.DEFAULT);
        return roh.length == 0 ? null : dekodieren(roh, breite, hoehe);
    }

    private static Bitmap dekodieren(byte[] roh, int breite, int hoehe) {
        BitmapFactory.Options masse = new BitmapFactory.Options();
        masse.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(roh, 0, roh.length, masse);
        if (masse.outWidth <= 0 || masse.outHeight <= 0) return null;
        BitmapFactory.Options einstellung = new BitmapFactory.Options();
        einstellung.inSampleSize = schrittweite(masse, breite, hoehe);
        einstellung.inPreferredConfig = FARBEN;
        return BitmapFactory.decodeByteArray(roh, 0, roh.length, einstellung);
    }

    private static Bitmap dekodieren(File datei, int breite, int hoehe) {
        BitmapFactory.Options masse = new BitmapFactory.Options();
        masse.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(datei.getAbsolutePath(), masse);
        if (masse.outWidth <= 0 || masse.outHeight <= 0) return null;
        BitmapFactory.Options einstellung = new BitmapFactory.Options();
        einstellung.inSampleSize = schrittweite(masse, breite, hoehe);
        einstellung.inPreferredConfig = FARBEN;
        return BitmapFactory.decodeFile(datei.getAbsolutePath(), einstellung);
    }

    /**
     * Um welche Zweierpotenz beim Dekodieren verkleinert wird.
     *
     * <p>Halbiert wird, solange beide Seiten noch groesser bleiben als die
     * Karte - so bleibt das Bild scharf und kostet trotzdem nur einen Bruchteil.
     */
    private static int schrittweite(BitmapFactory.Options masse, int breite, int hoehe) {
        int schritt = 1;
        while (masse.outWidth / (schritt * 2) >= breite && masse.outHeight / (schritt * 2) >= hoehe) {
            schritt *= 2;
        }
        return schritt;
    }

    /* -------------------------------------------------------------- Ablage */

    private static File ablage(Context context, String adresse) {
        File ordner = new File(context.getCacheDir(), ORDNER);
        if (!ordner.isDirectory() && !ordner.mkdirs()) {
            Log.d(TAG, "Bildablage nicht angelegt");
        }
        return new File(ordner, name(adresse));
    }

    private static String name(String adresse) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-1");
            byte[] abdruck = sha.digest(adresse.getBytes("UTF-8"));
            StringBuilder text = new StringBuilder(abdruck.length * 2);
            for (byte wert : abdruck) text.append(String.format("%02x", wert));
            return text.toString();
        } catch (Exception fehler) {
            return Integer.toHexString(adresse.hashCode());
        }
    }

    private static void schreiben(File ziel, byte[] roh) {
        // Erst daneben, dann umbenennen - wie bei der Favoritenablage: ein
        // abgebrochener Schreibvorgang hinterlaesst sonst eine halbe Datei,
        // die von da an als "schon geholt" gilt.
        File zwischen = new File(ziel.getAbsolutePath() + ".neu");
        try (FileOutputStream aus = new FileOutputStream(zwischen)) {
            aus.write(roh);
            aus.flush();
        } catch (Exception fehler) {
            Log.d(TAG, "Titelbild nicht abgelegt: " + fehler);
            return;
        }
        if (!zwischen.renameTo(ziel) && !zwischen.delete()) {
            Log.d(TAG, "Zwischendatei blieb liegen: " + zwischen.getName());
        }
    }

    /**
     * Platz schaffen, wenn die Ablage zu gross wird.
     *
     * <p>Weg kommt das Aelteste zuerst. Ein Bild, das noch gebraucht wird,
     * wird beim naechsten Zeichnen einfach wieder geholt - hier geht nichts
     * verloren, was nicht wiederzubeschaffen waere.
     */
    private static void aufraeumen(Context context) {
        File ordner = new File(context.getCacheDir(), ORDNER);
        File[] dateien = ordner.listFiles();
        if (dateien == null || dateien.length == 0) return;
        long gesamt = 0;
        for (File datei : dateien) gesamt += datei.length();
        if (gesamt <= PLATZ_BYTES) return;

        Arrays.sort(dateien, (links, rechts) -> Long.compare(links.lastModified(), rechts.lastModified()));
        for (File datei : dateien) {
            if (gesamt <= PLATZ_BYTES) break;
            long groesse = datei.length();
            if (datei.delete()) gesamt -= groesse;
        }
    }
}
