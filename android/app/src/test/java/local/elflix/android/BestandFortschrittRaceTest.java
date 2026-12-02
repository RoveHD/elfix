package local.elflix.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;

/** Verzögerte echte Bestand-Callbacks dürfen einen neueren Folgenstand nicht ersetzen. */
public class BestandFortschrittRaceTest {
    /** Seit 2.0.84 verbucht Android ueber bestand-bruecke.js statt mit der ganzen Liste. */
    private static final String VERBUCHEN = "bestand-bruecke.verbuchen";
    private static final String ID = "weise-leute";
    private static final String BASIS =
        "https://aniworld.to/anime/stream/wise-mans-grandchild/staffel-1/episode-";

    private FakeKern kern;
    private Speicher ablage;
    private Bestand bestand;
    private Provider provider;

    @Before
    public void vorbereiten() throws Exception {
        kern = new FakeKern();
        ablage = new Speicher(liste(eintrag(BASIS + "3", 180)));
        bestand = new Bestand(kern, ablage, null, null);
        bestand.laden();
        bestand.setzeAktivenEintrag(ID);
        provider = new Provider();
        provider.id = "aniworld";
        provider.name = "AniWorld";
        provider.startUrl = "https://aniworld.to";
    }

    @Test
    public void folgeDreiKannFolgeVierNichtMehrSpaetUeberschreiben() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        bestand.verbuchen(provider, BASIS + "4", messung(20), false);

        assertEquals("Nur der Kopf darf bereits im Kern laufen", 1,
            kern.anzahl(VERBUCHEN));
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "3", 360)));

        FakeKern.Aufruf folgeVier = kern.nimm(VERBUCHEN);
        // Die Antwort trug keine Stand-Kennung - also geht die Liste wieder mit.
        assertEquals(BASIS + "3", folgeVier.argumente.getJSONArray(1).getJSONObject(0).getString("url"));
        folgeVier.antwort(fortschritt(eintrag(BASIS + "4", 20)));

        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void geraeteAbgleichAufSpaetereFolgeVerwirftAlteMessung() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        FakeKern.Aufruf alt = kern.nimm(VERBUCHEN);

        bestand.setzeRoh(liste(eintrag(BASIS + "5", 25)));
        alt.antwort(fortschritt(eintrag(BASIS + "3", 360)));

        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
        assertEquals(0, kern.anzahl(VERBUCHEN));
    }

    @Test
    public void auchBereitsWartendeAlteMessungBleibtHinterGeraeteFolgeFuenf() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(350), false);
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        FakeKern.Aufruf laufend = kern.nimm(VERBUCHEN);

        bestand.setzeRoh(liste(eintrag(BASIS + "5", 25)));
        laufend.antwort(fortschritt(eintrag(BASIS + "3", 350)));

        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
        assertEquals("Auch der schon wartende E3-Stand muss verworfen sein", 0,
            kern.anzahl(VERBUCHEN));
    }

    @Test
    public void alteAntwortSetztDenInzwischenAktivenEintragNichtZurueck() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        FakeKern.Aufruf alt = kern.nimm(VERBUCHEN);
        bestand.setzeAktivenEintrag("anderer-eintrag");
        alt.antwort(fortschritt(eintrag(BASIS + "3", 360)));

        bestand.verbuchen(provider, BASIS + "4", messung(20), false);
        FakeKern.Aufruf neu = kern.nimm(VERBUCHEN);
        assertEquals("anderer-eintrag", neu.argumente.getString(2));
    }

    /*
     * Der Kern haelt die Liste (bestand-bruecke.js). Nach einer Antwort mit
     * Stand-Kennung geht die naechste Meldung ohne Liste hinaus - das war der
     * ganze Zweck: bisher je Meldung rund 0,9 MB.
     */
    @Test
    public void nachEinerAntwortMitStandGehtDieListeNichtMehrMit() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        FakeKern.Aufruf erste = kern.nimm(VERBUCHEN);
        assertEquals("Die erste Meldung bringt die Liste mit", 1, erste.argumente.getJSONArray(1).length());
        erste.antwort(fortschritt(eintrag(BASIS + "3", 360)).put("stand", "k1"));

        bestand.verbuchen(provider, BASIS + "3", messung(365), false);
        FakeKern.Aufruf zweite = kern.nimm(VERBUCHEN);
        assertEquals("k1", zweite.argumente.getString(0));
        assertEquals("Ohne Liste", true, zweite.argumente.isNull(1));
    }

    @Test
    public void eineJavaAenderungSchicktDieListeWiederMit() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "3", 360)).put("stand", "k1"));

        bestand.setzeRoh(liste(eintrag(BASIS + "5", 25)));
        bestand.verbuchen(provider, BASIS + "5", messung(30), false);
        FakeKern.Aufruf danach = kern.nimm(VERBUCHEN);
        assertEquals("Der Kern kennt die abgeglichene Liste nicht", BASIS + "5",
            danach.argumente.getJSONArray(1).getJSONObject(0).getString("url"));
    }

    @Test
    public void einNeuGeladenerKernBekommtDieListeUndRechnetDieselbeMeldung() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "3", 360)).put("stand", "k1"));

        bestand.verbuchen(provider, BASIS + "4", messung(20), false);
        FakeKern.Aufruf ohneListe = kern.nimm(VERBUCHEN);
        assertEquals(true, ohneListe.argumente.isNull(1));
        ohneListe.antwort(new JSONObject().put("neuLaden", true));

        FakeKern.Aufruf mitListe = kern.nimm(VERBUCHEN);
        assertEquals(BASIS + "4", mitListe.argumente.getString(5));
        assertEquals(BASIS + "3", mitListe.argumente.getJSONArray(1).getJSONObject(0).getString("url"));
        mitListe.antwort(fortschritt(eintrag(BASIS + "4", 20)).put("stand", "k2"));
        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void leereKernantwortBlockiertDieNaechsteMessungNicht() throws Exception {
        bestand.verbuchen(provider, BASIS + "3", messung(360), false);
        bestand.verbuchen(provider, BASIS + "4", messung(20), false);

        kern.nimm(VERBUCHEN).antwortLeer();
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "4", 20)));

        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void spaeterRaumSnapshotWirdAufAktuelleFolgeNeuGerechnet() throws Exception {
        AtomicInteger fertig = new AtomicInteger();
        bestand.raumEintraegeSichern(new JSONArray(), fertig::incrementAndGet);
        FakeKern.Aufruf alterRaum = kern.nimm("watchparty-bruecke.raumEintraegeSichern");

        bestand.verbuchen(provider, BASIS + "4", messung(20), false);
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "4", 20)));

        alterRaum.antwort(raumErgebnis(eintrag(BASIS + "3", 180)));
        assertEquals("Der veraltete Raumlauf ist noch nicht fertig", 0, fertig.get());
        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));

        FakeKern.Aufruf neuerRaum = kern.nimm("watchparty-bruecke.raumEintraegeSichern");
        assertEquals(BASIS + "4", neuerRaum.argumente.getJSONObject(0)
            .getJSONArray("favoriten").getJSONObject(0).getString("url"));
        JSONObject mitRaum = eintrag(BASIS + "4", 20).put("watchpartyRoom", "ABCD");
        neuerRaum.antwort(raumErgebnis(mitRaum));

        assertEquals(1, fertig.get());
        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void geraeteDeltaWirdNachPlayerstandAufAktuelleFolgeNeuAngewandt() throws Exception {
        JSONObject delta = batch("anderer-titel");
        bestand.geraeteAenderungenUebernehmen(delta);
        FakeKern.Aufruf altesDelta =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");

        bestand.verbuchen(provider, BASIS + "4", messung(20), false);
        kern.nimm(VERBUCHEN)
            .antwort(fortschritt(eintrag(BASIS + "4", 20)));
        altesDelta.antwort(geraeteErgebnis(eintrag(BASIS + "3", 180), true));

        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
        FakeKern.Aufruf neu = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals(BASIS + "4", neu.argumente.getJSONArray(0)
            .getJSONObject(0).getString("url"));
        JSONObject e4 = eintrag(BASIS + "4", 20).put("favorite", true);
        neu.antwort(geraeteErgebnis(e4, true));

        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
        assertEquals(true, ablage.aktuell().getJSONObject(0).getBoolean("favorite"));
    }

    @Test
    public void geraeteBatchesLaufenInAnkunftsreihenfolgeUndAlsKopie() throws Exception {
        JSONObject erster = batch("eins");
        JSONObject zweiter = batch("zwei");
        bestand.geraeteAenderungenUebernehmen(erster);
        bestand.geraeteAenderungenUebernehmen(zweiter);

        assertEquals(1, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));
        zweiter.getJSONArray("aenderungen").getJSONObject(0).put("key", "nachtraeglich-veraendert");
        kern.nimm("geraete-bruecke.aenderungenUebernehmen")
            .antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));

        FakeKern.Aufruf zweiterLauf =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("zwei", zweiterLauf.argumente.getJSONObject(1)
            .getJSONArray("aenderungen").getJSONObject(0).getString("key"));
        assertEquals(BASIS + "4", zweiterLauf.argumente.getJSONArray(0)
            .getJSONObject(0).getString("url"));
        zweiterLauf.antwort(geraeteErgebnis(eintrag(BASIS + "5", 25), true));
        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void fehlgeschlagenerGeraeteBatchBleibtVorDemNaechstenBisZumFortsetzen()
            throws Exception {
        bestand.geraeteAenderungenUebernehmen(batch("eins"));
        bestand.geraeteAenderungenUebernehmen(batch("zwei"));

        FakeKern.Aufruf ersterVersuch =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("eins", batchKey(ersterVersuch));
        ersterVersuch.antwortFehler("voruebergehend");
        assertEquals("Nach einem Fehler darf kein spaeterer Batch vorbeiziehen", 0,
            kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));

        assertEquals("Wartende Deltas sperren den ausgehenden Bestandsabgleich", false,
            bestand.geraeteAenderungenFortsetzen());
        FakeKern.Aufruf ersterNeustart =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("Der fehlgeschlagene Kopf muss zuerst erneut laufen", "eins",
            batchKey(ersterNeustart));
        ersterNeustart.antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));

        FakeKern.Aufruf zweiterLauf =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("zwei", batchKey(zweiterLauf));
        zweiterLauf.antwort(geraeteErgebnis(eintrag(BASIS + "5", 25), true));
        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
        assertEquals("Nach dem Sichern darf der aktuelle Bestand hinaus", true,
            bestand.geraeteAenderungenFortsetzen());
    }

    @Test
    public void unlesbareGeraeteAntwortBehaeltDenBatchFuerSpaeterenVersuch()
            throws Exception {
        bestand.geraeteAenderungenUebernehmen(batch("kaputt"));
        kern.nimm("geraete-bruecke.aenderungenUebernehmen").antwortText("{");
        assertEquals(0, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));

        bestand.geraeteAenderungenFortsetzen();
        FakeKern.Aufruf neustart =
            kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("kaputt", batchKey(neustart));
        neustart.antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));
        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void geraetefehlerErholtSichOhneNeueMessungOderBedienung() throws Exception {
        ArrayDeque<Runnable> geplant = new ArrayDeque<>();
        bestand.setzeGeraeteFortsetzung(() -> geplant.addLast(
            () -> bestand.geraeteAenderungenFortsetzen()));
        bestand.geraeteAenderungenUebernehmen(batch("eins"));
        bestand.geraeteAenderungenUebernehmen(batch("zwei"));
        kern.nimm("geraete-bruecke.aenderungenUebernehmen").antwortFehler("voruebergehend");
        assertEquals(1, geplant.size());
        geplant.removeFirst().run();
        FakeKern.Aufruf erneut = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("eins", batchKey(erneut));
        erneut.antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));
        FakeKern.Aufruf zweiter = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("zwei", batchKey(zweiter));
        zweiter.antwort(geraeteErgebnis(eintrag(BASIS + "5", 25), true));
        geplant.removeFirst().run();
        assertEquals(0, geplant.size());
        assertEquals(0, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));
        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void ersterGeraetefehlerPlantOhneBedienungEinenBegrenztenNachlauf() throws Exception {
        ArrayDeque<Runnable> geplant = new ArrayDeque<>();
        bestand.setzeGeraeteFortsetzung(() -> geplant.addLast(
            () -> bestand.geraeteAenderungenFortsetzen()));
        bestand.geraeteAenderungenUebernehmen(batch("eins"));
        bestand.geraeteAenderungenUebernehmen(batch("zwei"));
        kern.nimm("geraete-bruecke.aenderungenUebernehmen").antwortFehler("voruebergehend");

        assertEquals("Der erste Fehler plant selbst den normalen Folgeabgleich", 1, geplant.size());
        geplant.removeFirst().run();
        FakeKern.Aufruf nachlauf = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("eins", batchKey(nachlauf));
        nachlauf.antwortText("{");
        assertEquals("Dauerhaft unlesbare Antworten starten keine Endlosschleife", 0, geplant.size());
        assertEquals(0, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));

        // Ein neuer ausdruecklicher Abgleich darf denselben Kopf wiederholen.
        bestand.geraeteAenderungenFortsetzen();
        kern.nimm("geraete-bruecke.aenderungenUebernehmen")
            .antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));
        FakeKern.Aufruf zweiter = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("zwei", batchKey(zweiter));
        zweiter.antwort(geraeteErgebnis(eintrag(BASIS + "5", 25), true));
        assertEquals(1, geplant.size());
        geplant.removeFirst().run();
        assertEquals(0, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));
        assertEquals(BASIS + "5", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void wartenderGeraeteBatchStartetBeiKernBereitschaft() throws Exception {
        kern.setzeBereit(false);
        bestand.geraeteAenderungenUebernehmen(batch("wartend"));
        assertEquals(0, kern.anzahl("geraete-bruecke.aenderungenUebernehmen"));

        kern.setzeBereit(true);
        FakeKern.Aufruf lauf = kern.nimm("geraete-bruecke.aenderungenUebernehmen");
        assertEquals("wartend", batchKey(lauf));
        lauf.antwort(geraeteErgebnis(eintrag(BASIS + "4", 20), true));
        assertEquals(BASIS + "4", ablage.aktuell().getJSONObject(0).getString("url"));
    }

    @Test
    public void raumAbdruckWirdNurNachGueltigerAntwortBestaetigt() throws Exception {
        AtomicReference<Boolean> fehlgeschlagen = new AtomicReference<>();
        bestand.raumEintraegeSichern(new JSONArray(),
            (Boolean erfolgreich) -> fehlgeschlagen.set(erfolgreich));
        kern.nimm("watchparty-bruecke.raumEintraegeSichern").antwortText("{");
        assertEquals(Boolean.FALSE, fehlgeschlagen.get());

        AtomicReference<Boolean> gelungen = new AtomicReference<>();
        bestand.raumEintraegeSichern(new JSONArray(),
            (Boolean erfolgreich) -> gelungen.set(erfolgreich));
        kern.nimm("watchparty-bruecke.raumEintraegeSichern")
            .antwort(raumErgebnis(eintrag(BASIS + "3", 180)));
        assertEquals(Boolean.TRUE, gelungen.get());
    }

    private static JSONObject messung(double position) throws Exception {
        return new JSONObject().put("currentTime", position).put("duration", 1400)
            .put("watchedSeconds", 180).put("progress", Math.round(position / 14));
    }

    private static JSONObject eintrag(String url, double position) throws Exception {
        return new JSONObject().put("id", ID).put("providerId", "aniworld")
            .put("providerName", "AniWorld").put("title", "wise-mans-grandchild")
            .put("type", "serie").put("url", url).put("normalizedUrl", url)
            .put("currentTime", position).put("position", position).put("duration", 1400)
            .put("progress", Math.round(position / 14)).put("favorite", false)
            .put("completed", false).put("watchpartyRoom", "");
    }

    private static JSONArray liste(JSONObject eintrag) {
        return new JSONArray().put(eintrag);
    }

    private static JSONObject fortschritt(JSONObject eintrag) throws Exception {
        return new JSONObject().put("favoriten", liste(eintrag)).put("eintrag", eintrag)
            .put("meldungen", new JSONArray()).put("diagnosen", new JSONArray());
    }

    private static JSONObject raumErgebnis(JSONObject eintrag) throws Exception {
        return new JSONObject().put("favoriten", liste(eintrag)).put("geaendert", true)
            .put("angelegt", 0).put("gesichert", new JSONArray());
    }

    private static JSONObject geraeteErgebnis(JSONObject eintrag, boolean geaendert)
            throws Exception {
        return new JSONObject().put("favoriten", liste(eintrag)).put("geaendert", geaendert);
    }

    private static JSONObject batch(String key) throws Exception {
        return new JSONObject().put("aenderungen", new JSONArray()
            .put(new JSONObject().put("key", key).put("vorher", JSONObject.NULL)
                .put("stand", new JSONObject().put("id", key))));
    }

    private static String batchKey(FakeKern.Aufruf aufruf) throws Exception {
        return aufruf.argumente.getJSONObject(1).getJSONArray("aenderungen")
            .getJSONObject(0).getString("key");
    }

    private static final class Speicher implements Bestand.Ablage {
        private JSONArray daten;

        Speicher(JSONArray daten) { this.daten = kopie(daten); }
        @Override public JSONArray laden() { return kopie(daten); }
        int schreibvorgaenge = 0;
        @Override public void speichern(JSONArray eintraege) { daten = kopie(eintraege); schreibvorgaenge += 1; }
        JSONArray aktuell() { return kopie(daten); }

        private static JSONArray kopie(JSONArray wert) {
            try { return new JSONArray(wert.toString()); }
            catch (Exception fehler) { throw new AssertionError(fehler); }
        }
    }

    /** Eine Uhr, die nur weiterlaeuft, wenn die Pruefung es sagt. */
    private static final class HandUhr implements Bestand.Zeitgeber {
        private final List<Runnable> wartend = new ArrayList<>();
        long zuletztMs = -1;
        @Override public void spaeter(Runnable auftrag, long ms) { wartend.add(auftrag); zuletztMs = ms; }
        @Override public void abbrechen(Runnable auftrag) { wartend.remove(auftrag); }
        int wartet() { return wartend.size(); }
        void ablaufen() {
            List<Runnable> jetzt = new ArrayList<>(wartend);
            wartend.clear();
            for (Runnable auftrag : jetzt) auftrag.run();
        }
    }

    private Bestand gebuendelt(HandUhr uhr) throws Exception {
        Bestand b = new Bestand(kern, ablage, null, null, uhr);
        b.laden();
        b.setzeAktivenEintrag(ID);
        return b;
    }

    @Test
    public void fortschrittKommtGebuendeltAufDiePlatte() throws Exception {
        HandUhr uhr = new HandUhr();
        Bestand b = gebuendelt(uhr);
        int vorher = ablage.schreibvorgaenge;
        b.verbuchen(provider, BASIS + "3", messung(360), false);
        kern.nimm(VERBUCHEN).antwort(fortschritt(eintrag(BASIS + "3", 360)));
        b.verbuchen(provider, BASIS + "3", messung(365), false);
        kern.nimm(VERBUCHEN).antwort(fortschritt(eintrag(BASIS + "3", 365)));

        assertEquals("Zwei Meldungen, noch kein Schreiben", vorher, ablage.schreibvorgaenge);
        assertEquals("Ein einziger Auftrag wartet", 1, uhr.wartet());
        assertEquals(Bestand.FORTSCHRITT_SPEICHERN_MS, uhr.zuletztMs);
        assertEquals("Im Speicher steht der neue Stand sofort", 365.0,
            b.roh().getJSONObject(0).getDouble("currentTime"), 0.01);
        assertTrue(b.schreibenAussteht());

        uhr.ablaufen();
        assertEquals("Ein Schreiben fuer beide Meldungen", vorher + 1, ablage.schreibvorgaenge);
        assertEquals(365.0, ablage.aktuell().getJSONObject(0).getDouble("currentTime"), 0.01);
        assertFalse(b.schreibenAussteht());
    }

    @Test
    public void beimVerlassenWirdAusstehendesSofortGeschrieben() throws Exception {
        HandUhr uhr = new HandUhr();
        Bestand b = gebuendelt(uhr);
        b.verbuchen(provider, BASIS + "3", messung(360), false);
        kern.nimm(VERBUCHEN).antwort(fortschritt(eintrag(BASIS + "3", 360)));
        int vorher = ablage.schreibvorgaenge;

        b.ausstehendesJetztSchreiben();
        assertEquals(vorher + 1, ablage.schreibvorgaenge);
        assertEquals(360.0, ablage.aktuell().getJSONObject(0).getDouble("currentTime"), 0.01);
        assertEquals("Der Auftrag ist abgemeldet", 0, uhr.wartet());
        b.ausstehendesJetztSchreiben();
        assertEquals("Nichts wartet: kein zweites Schreiben", vorher + 1, ablage.schreibvorgaenge);
    }

    @Test
    public void eineMeldungIstMehrAlsEinStandUndWirdSofortGeschrieben() throws Exception {
        HandUhr uhr = new HandUhr();
        Bestand b = gebuendelt(uhr);
        int vorher = ablage.schreibvorgaenge;
        b.verbuchen(provider, BASIS + "3", messung(1390), false);
        JSONObject antwort = fortschritt(eintrag(BASIS + "3", 1390));
        antwort.put("meldungen", new JSONArray().put("Folge abgeschlossen"));
        kern.nimm(VERBUCHEN).antwort(antwort);

        assertEquals(vorher + 1, ablage.schreibvorgaenge);
        assertEquals(0, uhr.wartet());
    }

    @Test
    public void jedesAndereSpeichernNimmtDenAusstehendenStandMit() throws Exception {
        HandUhr uhr = new HandUhr();
        Bestand b = gebuendelt(uhr);
        b.verbuchen(provider, BASIS + "3", messung(360), false);
        kern.nimm(VERBUCHEN).antwort(fortschritt(eintrag(BASIS + "3", 360)));
        assertEquals(1, uhr.wartet());

        b.speichern();
        assertEquals(360.0, ablage.aktuell().getJSONObject(0).getDouble("currentTime"), 0.01);
        assertEquals("Der gebuendelte Auftrag ist ueberfluessig geworden", 0, uhr.wartet());
        assertFalse(b.schreibenAussteht());
    }

    private static final class FakeKern implements Bestand.KernZugang {
        private final ArrayDeque<Aufruf> offen = new ArrayDeque<>();
        private final List<Runnable> bereitAufgaben = new ArrayList<>();
        private boolean bereit = true;

        @Override public boolean istBereit() { return bereit; }

        @Override public void wennBereit(Runnable aufgabe) {
            if (bereit) aufgabe.run();
            else bereitAufgaben.add(aufgabe);
        }

        void setzeBereit(boolean wert) {
            bereit = wert;
            if (!wert) return;
            List<Runnable> aufgaben = new ArrayList<>(bereitAufgaben);
            bereitAufgaben.clear();
            for (Runnable aufgabe : aufgaben) aufgabe.run();
        }

        @Override public void rufe(String pfad, JSONArray argumente, Kern.Antwort antwort) {
            if (antwort == null) return;
            if ("watchlist.schluesselJeEintrag".equals(pfad)) {
                antwort.fertig("{}", null);
                return;
            }
            if ("geraete-stand.geseheneNachschubHinweise".equals(pfad)) {
                antwort.fertig("[]", null);
                return;
            }
            offen.addLast(new Aufruf(pfad, kopie(argumente), antwort));
        }

        @Override public void rufe(String pfad, Kern.Antwort antwort) {
            rufe(pfad, new JSONArray(), antwort);
        }

        int anzahl(String pfad) {
            int anzahl = 0;
            for (Aufruf aufruf : offen) if (pfad.equals(aufruf.pfad)) anzahl += 1;
            return anzahl;
        }

        Aufruf nimm(String pfad) {
            for (Iterator<Aufruf> lauf = offen.iterator(); lauf.hasNext(); ) {
                Aufruf aufruf = lauf.next();
                if (!pfad.equals(aufruf.pfad)) continue;
                lauf.remove();
                return aufruf;
            }
            throw new AssertionError("Kein offener Aufruf: " + pfad);
        }

        private static JSONArray kopie(JSONArray wert) {
            try { return new JSONArray(wert.toString()); }
            catch (Exception fehler) { throw new AssertionError(fehler); }
        }

        static final class Aufruf {
            final String pfad;
            final JSONArray argumente;
            final Kern.Antwort rueckweg;

            Aufruf(String pfad, JSONArray argumente, Kern.Antwort rueckweg) {
                this.pfad = pfad;
                this.argumente = argumente;
                this.rueckweg = rueckweg;
            }

            void antwort(JSONObject wert) { rueckweg.fertig(wert.toString(), null); }
            void antwortLeer() { rueckweg.fertig(null, null); }
            void antwortText(String wert) { rueckweg.fertig(wert, null); }
            void antwortFehler(String fehler) { rueckweg.fertig(null, fehler); }
        }
    }
}
