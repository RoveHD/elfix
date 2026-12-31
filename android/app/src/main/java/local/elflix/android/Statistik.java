package local.elflix.android;

import android.content.Context;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Die gemessene Wiedergabezeit - und die einzige Stelle, die sie ablegt.
 *
 * <p>Bis hierher hat die Android-App <em>keine einzige Sekunde</em>
 * aufgezeichnet. Nicht wenig, nicht ungenau: gar keine. Ein Rueckblick auf dem
 * Telefon haette zwangslaeufig eine leere Bilanz gezeigt, und eine Null sieht
 * aus wie eine Aussage - deshalb gab es hier bisher auch keinen.
 *
 * <p>Die Regeln stehen nicht hier, sondern in {@code statistik.js} und
 * {@code sitzungslauf.js} im Kern, also in denselben Modulen, die der Rechner
 * fragt. Diese Klasse ist die Ablage: welche Sitzung offen ist, wann
 * geschrieben wird und wohin. Dieselbe Aufteilung wie bei {@link Bestand}, und
 * aus demselben Grund - eine Stunde, die auf zwei Geraeten verschieden zaehlt,
 * faellt in einer Jahresbilanz niemandem mehr auf.
 *
 * <p>Die Datei heisst {@code sitzungen.json} und traegt dasselbe Format wie am
 * Rechner ({@code {version, sitzungen}}), damit der Geraeteabgleich sie ohne
 * Umrechnung austauschen kann.
 */
public final class Statistik {
    private static final String TAG = CrashReporter.TAG;
    private static final String DATEI = "sitzungen.json";
    /** Dieselbe Fassungsnummer wie am Rechner - die Dateien sollen austauschbar sein. */
    private static final int SCHEMA = 2;

    /**
     * So oft wird die laufende Sitzung weggeschrieben.
     *
     * <p>Nicht bei jedem Takt - das waeren alle fuenf Sekunden ein
     * Dateizugriff -, aber oft genug, dass ein Prozessabbruch hoechstens eine
     * halbe Minute kostet. Auf dem Telefon zaehlt das mehr als am Rechner: das
     * System raeumt eine App im Hintergrund ohne Vorwarnung ab.
     */
    private static final long SICHERN_MS = 30 * 1000L;

    /** Was fertig ist. Wird gerufen, sobald eine Auswertung vorliegt. */
    public interface Auswertung {
        void fertig(JSONObject daten, String fehler);
    }

    /**
     * Wer erfahren muss, dass sich an den Sitzungen etwas geaendert hat.
     *
     * <p>Genau hier fehlte bisher eine Leitung, und daran hing der Fehler: die
     * Sitzungen gingen beim Start einmal in den Geraeteabgleich und danach nie
     * wieder. Alles, was an einem Abend gemessen wurde, blieb auf dem Geraet
     * liegen, auf dem es entstand - der Rueckblick zeigte auf dem Telefon zwei
     * Stunden, am Rechner drei, und niemandem fiel auf, dass es fuenf sein
     * muessten.
     *
     * <p>Zwei Anlaesse, weil sie zwei verschiedene Dinge nach sich ziehen:
     * eigene Sitzungen muessen <em>hinaus</em>, fremde muessen <em>angezeigt
     * werden</em>.
     */
    public interface Beobachter {
        /**
         * Hier ist eine Sitzung entstanden oder gewachsen.
         *
         * <p>Der Aufrufer reicht die Liste in den Geraeteabgleich und stoesst
         * ihn gebuendelt an - nicht sofort und nicht bei jedem Takt.
         */
        void sitzungenGespeichert();

        /**
         * Von einem anderen eigenen Geraet sind Sitzungen hereingekommen.
         *
         * <p>Ein offener Rueckblick und ein offenes Wrapped rechnen daraufhin
         * neu. Ohne das stimmten die Zahlen erst nach einem Neustart, und das
         * ist bei einer Jahresbilanz die Art Fehler, die niemand bemerkt.
         */
        default void sitzungenUebernommen() {
        }
    }

    /**
     * Woher die Auswertung erfaehrt, wie ein Titel aussieht.
     *
     * <p>Genau das fehlte, und daran hing ein sichtbarer Fehler: der
     * Jahresrueckblick stand auf dem Telefon und am Fernseher <em>ohne ein
     * einziges Bild</em> da. Die Karten koennen laengst eines tragen
     * ({@link Rueckblick} laedt es ueber {@link Bilder}), nur kam in der
     * Auswertung nie eines an.
     *
     * <p>Der Grund lag eine Ebene tiefer. Am Rechner bekommt
     * {@code statistik.auswerten} eine Nachschlagefunktion mitgereicht; hier
     * geht der Aufruf ueber den Kern, und durch diese Bruecke passt JSON,
     * aber keine Funktion. Es wanderte also nur der Zeitraum hinueber - und
     * jeder Titel kam ohne {@code bild} zurueck.
     *
     * <p>Deshalb eine Tabelle statt einer Funktion: eine Liste aus
     * {@code {id, titel, bild}}, die der Kern schluesselt. Geliefert wird sie
     * vom Bestand, also aus denselben Favoriten, aus denen auch die Kacheln
     * der Startseite ihr Bild nehmen - kein einziger zusaetzlicher Abruf.
     */
    public interface Titelquelle {
        JSONArray titel();
    }

    private final Context context;
    private final Kern kern;

    /** Der Titel-Nachschlag; ohne ihn rechnet die Auswertung wie bisher. */
    private Titelquelle titelquelle;

    /** Je Anbieter genau eine offene Sitzung - mehr kann es nicht geben. */
    private final Map<String, JSONObject> offene = new HashMap<>();

    private JSONArray sitzungen;
    private boolean schmutzig;
    private long zuletztGespeichert;
    private Beobachter beobachter;

    public Statistik(Context context, Kern kern) {
        this.context = context.getApplicationContext();
        this.kern = kern;
    }

    /** Wer von Aenderungen erfaehrt - der Geraeteabgleich und die Oberflaeche. */
    public void setzeBeobachter(Beobachter beobachter) {
        this.beobachter = beobachter;
    }

    /** Woher die Auswertung die Titelbilder nimmt - siehe {@link Titelquelle}. */
    public void setzeTitelquelle(Titelquelle titelquelle) {
        this.titelquelle = titelquelle;
    }

    /**
     * Die Titeltabelle fuer die Auswertung - {@code null}, wenn es keine gibt.
     *
     * <p>Ein Fehler beim Zusammenstellen kostet hoechstens die Bilder und nie
     * die Zahlen: die Auswertung laeuft dann wie vorher, nur ohne Poster.
     */
    private JSONArray titeltabelle() {
        Titelquelle quelle = titelquelle;
        if (quelle == null) return null;
        try {
            JSONArray tabelle = quelle.titel();
            return tabelle != null && tabelle.length() > 0 ? tabelle : null;
        } catch (Exception fehler) {
            Log.e(TAG, "Titeltabelle nicht lesbar", fehler);
            return null;
        }
    }

    /* ------------------------------------------------------------- Ablage */

    /*
     * Zwei Ablagen (9.12.2026). In sitzungen.json und im Speicher liegen nur
     * die letzten 60 Tage - das, was beim Schauen fortgeschrieben wird. Alles
     * Aeltere steht schlank in sitzungen-archiv.json und wird nur gelesen,
     * wenn jemand Statistik oder Rueckblick oeffnet oder sichert. Vorher lag
     * die ganze Geschichte (gut 3 MB im Jahr) dauernd im Speicher, wurde bei
     * jedem Sichern neu geschrieben und bei jeder neuen Sitzung als Ganzes
     * durch die Bruecke gereicht - am Fire TV Stick bis zum OutOfMemoryError.
     * Das volle Archiv ist der Rechner; der Geraeteabgleich bringt ihm alles.
     */
    private static final String ARCHIV = "sitzungen-archiv.json";
    /** Kennungen und Jahre des Archivs - klein, damit es selbst nicht im Speicher liegen muss. */
    private java.util.HashSet<String> archivIds;
    private final java.util.TreeSet<Integer> archivJahre = new java.util.TreeSet<>();
    /** Einmal je Programmstart: Altes aus sitzungen.json ins Archiv. */
    private boolean auslagernFaellig = true;
    /** Einmal je Programmstart bekommt der Abgleich alles - fuer nie verschickte alte Saetze. */
    private boolean abgleichVoll = true;

    /** Die letzten 60 Tage - das, was im Speicher liegt und fortgeschrieben wird. */
    private JSONArray aktuelle() {
        if (sitzungen == null) {
            sitzungen = dateiLesen(DATEI);
            Log.i(TAG, "Sitzungen geladen: " + sitzungen.length());
        }
        if (auslagernFaellig) {
            auslagernFaellig = false;
            auslagern();
        }
        return sitzungen;
    }

    /**
     * Alles - Archiv und die letzten 60 Tage. Wird jedes Mal frisch
     * zusammengesetzt und nicht behalten: nur fuer Auswertung und Sicherung.
     */
    public JSONArray alle() {
        JSONArray aktuell = aktuelle();
        JSONArray archiv = dateiLesen(ARCHIV);
        archivMerken(archiv);
        return Sitzungen.vereinen(archiv, aktuell).sitzungen;
    }

    /**
     * Was der Geraeteabgleich bekommt. Er verschickt nur, was der Spiegel
     * noch nicht kennt - das ist fast immer Frisches. Einmal je Start geht
     * trotzdem alles hinein, falls ein alter Satz nie hinausging.
     */
    public JSONArray fuerAbgleich() {
        if (abgleichVoll) {
            abgleichVoll = false;
            return alle();
        }
        return aktuelle();
    }

    /** Was aelter als 60 Tage ist, wandert schlank ins Archiv. */
    private void auslagern() {
        JSONArray[] teile = Sitzungen.teilen(sitzungen, System.currentTimeMillis(), Sitzungen.AKTUELL_MS, offeneIds());
        if (teile[1].length() == 0) return;
        JSONArray archiv = dateiLesen(ARCHIV);
        Sitzungen.Ergebnis ergebnis = Sitzungen.vereinen(archiv, Sitzungen.schlankeListe(teile[1]));
        // Erst das Archiv sicher schreiben, dann aus der Liste nehmen - sonst
        // waere ein Abbruch dazwischen der Verlust dieser Saetze.
        if (!dateiSchreiben(ARCHIV, ergebnis.sitzungen)) return;
        archivMerken(ergebnis.sitzungen);
        sitzungen = teile[0];
        schmutzig = true;
        speichern();
        Log.i(TAG, "Ins Archiv: " + teile[1].length() + " Sitzungen, im Speicher bleiben " + teile[0].length());
    }

    private void archivMerken(JSONArray archiv) {
        archivIds = Sitzungen.kennungen(archiv);
        archivJahre.clear();
        for (int i = 0; archiv != null && i < archiv.length(); i += 1) {
            Integer jahr = jahrVon(archiv.optJSONObject(i));
            if (jahr != null) archivJahre.add(jahr);
        }
    }

    private void archivKennen() {
        if (archivIds == null) archivMerken(dateiLesen(ARCHIV));
    }

    private static Integer jahrVon(JSONObject sitzung) {
        String beginn = sitzung == null ? "" : sitzung.optString("begonnenAm", "");
        if (beginn.length() < 4) return null;
        try {
            return Integer.parseInt(beginn.substring(0, 4));
        } catch (NumberFormatException unbrauchbar) {
            return null;
        }
    }

    private JSONArray dateiLesen(String name) {
        File datei = new File(Profile.ordner(context), name);
        if (!datei.isFile()) return new JSONArray();
        try (InputStream strom = new java.io.FileInputStream(datei)) {
            byte[] roh = new byte[(int) datei.length()];
            int gelesen = 0;
            while (gelesen < roh.length) {
                int schritt = strom.read(roh, gelesen, roh.length - gelesen);
                if (schritt < 0) break;
                gelesen += schritt;
            }
            JSONObject inhalt = new JSONObject(new String(roh, 0, gelesen, StandardCharsets.UTF_8));
            JSONArray liste = inhalt.optJSONArray("sitzungen");
            return liste == null ? new JSONArray() : liste;
        } catch (Exception | OutOfMemoryError fehler) {
            // Unlesbar loescht nichts: die naechste Aenderung schreibt neu.
            Log.e(TAG, name + " unlesbar", fehler);
            return new JSONArray();
        }
    }

    /**
     * Schreiben - erst daneben, dann umbenennen.
     *
     * <p>Dieselbe Vorsicht wie in {@link Ablage}: ein Absturz mitten im
     * Schreiben laesst sonst eine halbe Datei zurueck, und die ist beim
     * naechsten Start unlesbar. Bei einer Jahresbilanz waere das der Verlust
     * eines Jahres. Gestreamt statt als ein Text: toString() baute die ganze
     * Datei dreifach im Speicher.
     */
    private boolean dateiSchreiben(String name, JSONArray liste) {
        File ziel = new File(Profile.ordner(context), name);
        File zwischen = new File(Profile.ordner(context), name + ".neu");
        try {
            try (FileOutputStream strom = new FileOutputStream(zwischen);
                 java.io.Writer schreiber = new java.io.BufferedWriter(
                     new java.io.OutputStreamWriter(strom, StandardCharsets.UTF_8), 64 * 1024)) {
                schreiber.write("{\"version\":" + SCHEMA + ",\"sitzungen\":[");
                for (int i = 0; liste != null && i < liste.length(); i++) {
                    if (i > 0) schreiber.write(',');
                    Object eintrag = liste.opt(i);
                    schreiber.write(eintrag == null ? "null" : eintrag.toString());
                }
                schreiber.write("]}");
                schreiber.flush();
                strom.getFD().sync();
            }
            if (!zwischen.renameTo(ziel) && !(ziel.delete() && zwischen.renameTo(ziel))) {
                Log.e(TAG, name + " nicht ersetzt");
                return false;
            }
            return true;
        } catch (Exception fehler) {
            Log.e(TAG, name + " nicht gespeichert", fehler);
            return false;
        } catch (OutOfMemoryError fehler) {
            // Lieber einmal nicht sichern als die App verlieren: der naechste
            // Versuch kommt von selbst.
            Log.e(TAG, name + " nicht gespeichert: kein Speicher", fehler);
            return false;
        } finally {
            if (zwischen.exists()) zwischen.delete();
        }
    }

    public void speichern() {
        if (!schmutzig) return;
        if (!dateiSchreiben(DATEI, aktuelle())) return;
        schmutzig = false;
        zuletztGespeichert = System.currentTimeMillis();
        // Der eine Punkt, an dem sich an den Sitzungen wirklich etwas
        // geaendert hat - genau wie am Rechner, wo saveSitzungen() den
        // Abgleich anstoesst. Nicht bei jedem Takt: die laufende Sitzung
        // faellt beim Sammeln ohnehin durch den Filter, weil sie noch
        // waechst.
        if (beobachter != null) beobachter.sitzungenGespeichert();
    }

    /**
     * Die laufende Sitzung steht bereits in der Liste und wird an Ort und
     * Stelle fortgeschrieben.
     *
     * <p>Dadurch ueberlebt sie einen Prozessabbruch mit dem Stand des letzten
     * Sicherns - eine leere Liste waere das schlechtere Ergebnis.
     */
    private void ablegen(JSONObject sitzung) {
        String id = sitzung.optString("id", "");
        if (id.isEmpty()) return;
        JSONArray liste = aktuelle();
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject vorhanden = liste.optJSONObject(i);
            if (vorhanden != null && id.equals(vorhanden.optString("id"))) {
                try {
                    liste.put(i, sitzung);
                } catch (Exception fehler) {
                    Log.e(TAG, "Sitzung nicht ersetzt", fehler);
                }
                schmutzig = true;
                return;
            }
        }
        liste.put(sitzung);
        schmutzig = true;
    }

    private void verwerfen(String id) {
        if (id == null || id.isEmpty()) return;
        JSONArray liste = aktuelle();
        JSONArray behalten = new JSONArray();
        boolean weg = false;
        for (int i = 0; i < liste.length(); i += 1) {
            JSONObject sitzung = liste.optJSONObject(i);
            if (sitzung == null) continue;
            if (id.equals(sitzung.optString("id"))) {
                weg = true;
                continue;
            }
            behalten.put(sitzung);
        }
        if (!weg) return;
        sitzungen = behalten;
        schmutzig = true;
    }

    /* --------------------------------------------- Von den anderen Geraeten */

    /**
     * Sitzungen, die auf einem anderen eigenen Geraet entstanden sind.
     *
     * <p>Sie kommen dazu oder sie sind schon da - ueberschrieben wird nie.
     * Eine abgeschlossene Sitzung ist ein Ereignis und kein Zustand: zwei
     * Geraete koennen denselben Satz nicht verschieden wissen, und dieselbe
     * Kennung darf es nur einmal geben. Genau daran haengt, dass aus drei
     * Stunden am Rechner, zwei am Telefon und vier am Fernseher neun werden -
     * und nicht achtzehn.
     *
     * <p>Der Weg fuehrt ausdruecklich durch dieses Objekt und nicht an ihm
     * vorbei in die Datei. Sonst haelt das laufende {@code Statistik} weiter
     * seine alte Liste im Speicher, und ein Rueckblick, der jetzt geoeffnet
     * wird, rechnet mit Zahlen von vorhin.
     *
     * @return wie viele wirklich dazugekommen sind
     */
    public int uebernehmen(JSONArray neue) {
        // Die Regel selbst steht in Sitzungen.vereinen - dieselbe wie
        // statistik.vereinen im Kern, und einmal geschrieben statt an jeder
        // Stelle, die Sitzungen zusammenlegt.
        // Frisches in die Liste im Speicher, Altes schlank gleich ins Archiv -
        // ein neu verbundener Fernseher bekommt sonst die ganze Geschichte des
        // Rechners in den Speicher (9.12.2026).
        archivKennen();
        JSONArray[] teile = Sitzungen.teilen(neue, System.currentTimeMillis(), Sitzungen.AKTUELL_MS, null);
        JSONArray frisch = new JSONArray();
        for (int i = 0; i < teile[0].length(); i += 1) {
            JSONObject sitzung = teile[0].optJSONObject(i);
            if (sitzung != null && !archivIds.contains(sitzung.optString("id", ""))) frisch.put(sitzung);
        }
        Sitzungen.Ergebnis ergebnis = Sitzungen.vereinen(aktuelle(), frisch);
        sitzungen = ergebnis.sitzungen;
        int dazu = ergebnis.dazu;
        if (teile[1].length() > 0) {
            java.util.HashSet<String> imSpeicher = Sitzungen.kennungen(sitzungen);
            JSONArray alteNeu = new JSONArray();
            JSONArray schlanke = Sitzungen.schlankeListe(teile[1]);
            for (int i = 0; i < schlanke.length(); i += 1) {
                JSONObject sitzung = schlanke.optJSONObject(i);
                String id = sitzung == null ? "" : sitzung.optString("id", "");
                if (!id.isEmpty() && !archivIds.contains(id) && !imSpeicher.contains(id)) alteNeu.put(sitzung);
            }
            if (alteNeu.length() > 0) {
                Sitzungen.Ergebnis insArchiv = Sitzungen.vereinen(dateiLesen(ARCHIV), alteNeu);
                if (insArchiv.dazu > 0 && dateiSchreiben(ARCHIV, insArchiv.sitzungen)) {
                    archivMerken(insArchiv.sitzungen);
                    dazu += insArchiv.dazu;
                }
            }
        }
        if (dazu == 0) return 0;
        if (ergebnis.dazu > 0) {
            schmutzig = true;
            speichern();
        }
        Log.i(TAG, "Sitzungen von einem anderen Geraet uebernommen: " + dazu);
        if (beobachter != null) beobachter.sitzungenUebernommen();
        return dazu;
    }

    /**
     * Die Kennungen der Sitzungen, die gerade noch wachsen.
     *
     * <p>Sie stehen bereits in der Ablage - damit ein Prozessabbruch sie nicht
     * kostet -, sind aber keine fertigen Saetze. Was hier hinausginge, waere
     * ein Zwischenstand, der drueben als abgeschlossene Sitzung dastuende und
     * nie wieder korrigiert wuerde. Dieselbe Auskunft wie
     * {@code laufendeSitzungIds} am Rechner.
     */
    public java.util.List<String> offeneIds() {
        java.util.List<String> ids = new java.util.ArrayList<>();
        for (JSONObject offen : offene.values()) {
            if (offen == null) continue;
            String id = offen.optString("id", "");
            if (!id.isEmpty()) ids.add(id);
        }
        return ids;
    }

    /* ----------------------------------------------------------- Der Takt */

    /**
     * Ein Messwert.
     *
     * <p>Wird bei jedem Takt der {@link Messung} gerufen, also alle fuenf
     * Sekunden, solange etwas laeuft. Entschieden wird nichts hier: der Kern
     * bekommt die vorige offene Sitzung und sagt, was daraus geworden ist.
     *
     * @param eintrag der Favorit, zu dem die Wiedergabe gehoert - ohne ihn ist
     *                nicht zu sagen, welche Serie lief, und die Meldung faellt
     *                aus
     */
    public void melden(Provider provider, String url, JSONObject eintrag, JSONObject fortschritt) {
        if (kern == null || !kern.istBereit() || provider == null || eintrag == null) return;
        if (url == null || !url.startsWith("http")) return;

        JSONObject vorher = offene.get(provider.id);
        JSONObject angaben = new JSONObject();
        try {
            angaben.put("provider", provider.alsJson());
            angaben.put("url", url);
            angaben.put("entry", eintrag);
            angaben.put("fortschritt", fortschritt == null ? new JSONObject() : fortschritt);
        } catch (Exception fehler) {
            Log.e(TAG, "Sitzungsmeldung nicht gebaut", fehler);
            return;
        }

        kern.rufe("sitzungslauf.schritt",
            Kern.args(vorher == null ? JSONObject.NULL : vorher, angaben, System.currentTimeMillis()),
            (wert, fehler) -> {
                if (fehler != null) {
                    Log.e(TAG, "Sitzung nicht fortgeschrieben: " + fehler);
                    return;
                }
                uebernehmen(provider.id, wert);
            });
    }

    private void uebernehmen(String providerId, String ergebnisJson) {
        try {
            JSONObject ergebnis = new JSONObject(ergebnisJson == null ? "{}" : ergebnisJson);
            JSONObject geschlossen = ergebnis.optJSONObject("geschlossen");
            if (geschlossen != null) beenden(geschlossen);

            JSONObject offen = ergebnis.optJSONObject("offen");
            if (offen == null) offene.remove(providerId);
            else offene.put(providerId, offen);

            JSONObject ablegen = ergebnis.optJSONObject("ablegen");
            if (ablegen != null) ablegen(ablegen);
            String weg = ergebnis.optString("verwerfen", "");
            if (!weg.isEmpty()) verwerfen(weg);

            if (System.currentTimeMillis() - zuletztGespeichert >= SICHERN_MS) speichern();
        } catch (Exception fehler) {
            Log.e(TAG, "Sitzungsergebnis unlesbar", fehler);
        }
    }

    /**
     * Alles Offene schliessen - beim Anbieterwechsel, beim Verlassen der
     * Ansicht und wenn die App in den Hintergrund geht.
     *
     * <p>Ohne das bliebe die letzte Folge eines Abends ungezaehlt. Auf dem
     * Telefon ist das der Regelfall und nicht die Ausnahme: eine App wird nicht
     * beendet, sie verschwindet.
     *
     * @param providerId {@code null} schliesst alle
     */
    public void schliessen(String providerId) {
        if (kern == null || !kern.istBereit()) return;
        java.util.List<String> betroffen = new java.util.ArrayList<>();
        if (providerId == null) betroffen.addAll(offene.keySet());
        else betroffen.add(providerId);
        for (String id : betroffen) {
            JSONObject offen = offene.remove(id);
            if (offen != null) beenden(offen);
        }
    }

    private void beenden(JSONObject stand) {
        kern.rufe("sitzungslauf.beenden", Kern.args(stand), (wert, fehler) -> {
            if (fehler != null) {
                Log.e(TAG, "Sitzung nicht beendet: " + fehler);
                return;
            }
            try {
                JSONObject urteil = new JSONObject(wert == null ? "{}" : wert);
                JSONObject ablegen = urteil.optJSONObject("ablegen");
                if (ablegen != null) ablegen(ablegen);
                String weg = urteil.optString("verwerfen", "");
                if (!weg.isEmpty()) verwerfen(weg);
                speichern();
            } catch (Exception ausnahme) {
                Log.e(TAG, "Sitzungsurteil unlesbar", ausnahme);
            }
        });
    }

    /* ------------------------------------------------------- Die Auswertung */

    /**
     * Die Bilanz eines Zeitraums.
     *
     * <p>Gerechnet wird im Kern, mit {@code statistik.auswerten} - derselben
     * Funktion, aus der auch die Statistikseite des Rechners kommt.
     *
     * <p>Den Titel-Nachschlag bekommt sie als Tabelle mitgereicht (siehe
     * {@link Titelquelle}) - daher stammen die Titelbilder der Karten. Was
     * weiterhin fehlt, ist die Genre-Aufteilung: die Genres stehen am Rechner
     * im Geschmacks-Cache des Empfehlungslaufs, und der ist hier ein eigener
     * Zustand im Kern. Alles Uebrige - Zeit, Folgen, Titel, Abende, Strecken -
     * steht in den Sitzungen selbst.
     *
     * @param zeitraum "7tage", "30tage", "monat", "jahr", "alles" oder eine
     *                 Jahreszahl
     */
    public void auswerten(String zeitraum, Auswertung antwort) {
        if (kern == null || !kern.istBereit()) {
            antwort.fertig(null, "Der Kern ist noch nicht bereit.");
            return;
        }
        kern.rufe("sitzungslauf.zeitraumGrenzen",
            Kern.args(zeitraum == null ? "alles" : zeitraum, System.currentTimeMillis()),
            (grenzenJson, fehler) -> {
                if (fehler != null) {
                    antwort.fertig(null, fehler);
                    return;
                }
                JSONObject optionen = new JSONObject();
                try {
                    JSONObject grenzen = new JSONObject(grenzenJson == null ? "{}" : grenzenJson);
                    // JSON kennt kein -Infinity; der Kern bekommt die Grenze
                    // deshalb als 0 und meint damit dasselbe: alles.
                    double von = grenzen.optDouble("von", 0);
                    optionen.put("von", Double.isInfinite(von) || Double.isNaN(von) ? 0 : von);
                    optionen.put("bis", grenzen.optDouble("bis", System.currentTimeMillis()));
                    // Damit die Karten des Jahresrueckblicks ein Bild haben.
                    JSONArray tabelle = titeltabelle();
                    if (tabelle != null) optionen.put("titelKarte", tabelle);
                } catch (Exception ausnahme) {
                    antwort.fertig(null, "Zeitraum unlesbar");
                    return;
                }
                kern.rufe("statistik.auswerten", Kern.args(alle(), optionen), (wert, fehler2) -> {
                    if (fehler2 != null) {
                        antwort.fertig(null, fehler2);
                        return;
                    }
                    try {
                        antwort.fertig(new JSONObject(wert == null ? "{}" : wert), null);
                    } catch (Exception ausnahme) {
                        antwort.fertig(null, "Auswertung unlesbar");
                    }
                });
            });
    }

    /** Was in welcher Folge gezeigt wird. Leer heisst: wie gebaut. */
    public interface Reihenfolge {
        void fertig(java.util.List<String> schluessel);
    }

    /**
     * In welcher Reihenfolge der Jahresrueckblick seine Karten zeigt.
     *
     * <p>Entschieden wird das im Kern ({@code statistik.wrappedReihenfolge}) -
     * derselben Regel, die auch der Rechner fragt. Eine zweite hier waere
     * genau die Sorte Unterschied, die man erst bemerkt, wenn zwei Geraete
     * denselben Rueckblick verschieden erzaehlen.
     *
     * <p>Faellt der Aufruf aus, kommt eine leere Liste zurueck und der
     * Rueckblick bleibt in der Reihenfolge, in der er gebaut wurde. Immer
     * dieselbe Folge ist schlechter als eine wechselnde, aber besser als gar
     * kein Rueckblick.
     */
    public void wrappedReihenfolge(java.util.List<String> schluessel, int jahr,
                                   Reihenfolge antwort) {
        if (antwort == null) return;
        if (kern == null || !kern.istBereit() || schluessel == null || schluessel.isEmpty()) {
            antwort.fertig(java.util.Collections.emptyList());
            return;
        }
        JSONArray liste = new JSONArray();
        for (String eintrag : schluessel) liste.put(eintrag);
        kern.rufe("statistik.wrappedReihenfolge", Kern.args(liste, jahr), (wert, fehler) -> {
            java.util.ArrayList<String> ordnung = new java.util.ArrayList<>();
            if (fehler == null && wert != null) {
                try {
                    JSONArray roh = new JSONArray(wert);
                    for (int i = 0; i < roh.length(); i += 1) {
                        String eintrag = roh.optString(i, "");
                        if (!eintrag.isEmpty()) ordnung.add(eintrag);
                    }
                } catch (Exception ausnahme) {
                    Log.e(TAG, "Reihenfolge unlesbar", ausnahme);
                    ordnung.clear();
                }
            }
            antwort.fertig(ordnung);
        });
    }

    /** Welches Jahr gerade Saison hat - 0 heisst: keine. */
    public interface Saison {
        void fertig(int jahr);
    }

    /**
     * Hat der Jahresrueckblick gerade Saison?
     *
     * <p>Die Frage, an der auf der Startseite haengt, ob der Weg dorthin von
     * selbst dasteht. Entschieden wird sie im Kern - {@code statistik.wrappedJahrFuer}
     * fuer das Fenster (1. Dezember bis 6. Januar) und {@code statistik.wrappedLage}
     * dafuer, ob ueberhaupt genug zu erzaehlen ist. Dieselben zwei Funktionen
     * fragt der Rechner; eine eigene Vorstellung davon, wann Dezember genug
     * Dezember ist, gibt es hier nicht.
     *
     * <p>Ausserhalb des Fensters kostet das genau einen Aufruf und keine
     * Auswertung: die Frist entscheidet sich am Datum, nicht an den Sitzungen.
     * Elf Monate im Jahr ist das die ganze Rechnung.
     */
    public void wrappedSaison(Saison antwort) {
        if (antwort == null) return;
        if (kern == null || !kern.istBereit()) {
            antwort.fertig(0);
            return;
        }
        kern.rufe("statistik.wrappedJahrFuer", Kern.args(System.currentTimeMillis()),
            (wert, fehler) -> {
                int jahr = ganzeZahl(wert);
                if (fehler != null || jahr <= 0) {
                    antwort.fertig(0);
                    return;
                }
                auswerten(String.valueOf(jahr), (daten, fehler2) -> {
                    if (fehler2 != null || daten == null) {
                        antwort.fertig(0);
                        return;
                    }
                    JSONObject optionen = new JSONObject();
                    try {
                        optionen.put("jahrWunsch", jahr);
                        optionen.put("jetzt", System.currentTimeMillis());
                    } catch (Exception ausnahme) {
                        antwort.fertig(0);
                        return;
                    }
                    kern.rufe("statistik.wrappedLage", Kern.args(daten, optionen),
                        (lageJson, fehler3) -> {
                            if (fehler3 != null || lageJson == null) {
                                antwort.fertig(0);
                                return;
                            }
                            try {
                                JSONObject lage = new JSONObject(lageJson);
                                antwort.fertig(lage.optBoolean("saison", false) ? jahr : 0);
                            } catch (Exception ausnahme) {
                                antwort.fertig(0);
                            }
                        });
                });
            });
    }

    /** Eine Zahl aus einer Kern-Antwort. JSON liefert sie als blossen Text. */
    private static int ganzeZahl(String wert) {
        try {
            return (int) Math.round(Double.parseDouble(wert == null ? "" : wert.trim()));
        } catch (NumberFormatException fehler) {
            return 0;
        }
    }

    /** Ob ueberhaupt schon etwas gemessen wurde - sonst hat ein Rueckblick nichts zu zeigen. */
    public boolean hatDaten() {
        if (aktuelle().length() > 0) return true;
        archivKennen();
        return !archivIds.isEmpty();
    }

    /** Die Jahre, zu denen es Sitzungen gibt - jüngstes zuerst. */
    public java.util.List<Integer> jahre() {
        java.util.TreeSet<Integer> gefunden = new java.util.TreeSet<>(java.util.Collections.reverseOrder());
        JSONArray liste = aktuelle();
        for (int i = 0; i < liste.length(); i += 1) {
            // Ein Satz ohne brauchbares Datum zaehlt nicht als Jahr.
            Integer jahr = jahrVon(liste.optJSONObject(i));
            if (jahr != null) gefunden.add(jahr);
        }
        archivKennen();
        gefunden.addAll(archivJahre);
        return new java.util.ArrayList<>(gefunden);
    }
}
