# Hey ELFIX – Bestandsaufnahme (16.12.2026)

Grundlage: der Code (`src/ki-assistent.js`, `src/sprachassistent.js`, `src/main.js`,
`shared/sprachsuche-*.js`), alle IPC-Kanäle der App und das Protokoll echter Nutzung
(`%APPDATA%\ELFIX\protokoll`, 15.12.2026). Gemessenes steht in `hey-elfix-ki.md`.

## Architektur in einem Satz

Vosk (Weckwort, immer an) → Qwen3-ASR (genauer Befehl, GPU 2) → Qwen 3.5 4B mit
festem System-Prompt und JSON-Schema (nur registrierte Werkzeuge, llama.cpp-Grammatik)
→ Prüfung jedes Schritts (`schrittPruefen`, `planBelegen`, Anbieter/Ansicht-Korrektur)
→ Ausführung über dieselben Wege wie Klicks → eine Antwort aus echten Ergebnissen,
gesprochen von Piper (Thorsten) oder der Windows-Stimme.

Der System-Prompt bleibt bewusst fest: llama-server hält ihn im KV-Cache (2580 Token),
ein Satz kostet so ~0,4 s statt ~2 s. Kontext (Lage, Fokus, Treffer, Verlauf, Gespräch,
Anbieter) kommt je Satz in die Nutzernachricht. „Dynamische Werkzeugauswahl“ würde den
Cache bei jedem Satz verwerfen – deshalb nicht.

## Was funktioniert (gemessen)

| Bereich | Werkzeuge | Beleg |
|---|---|---|
| Wiedergabe | Pause/Weiter/Stumm/Vollbild, Lautstärke (relativ, %), Spulen, Springen, Tempo | 30/30 echte Stimme |
| Folgen | nächste/vorherige/relativ, Staffel+Folge, Titel+Folge | Benchmark 70/74 |
| Öffnen | Titel über Klang aus der eigenen Ablage, angefangene zuerst, Suche | 118/124 TTS |
| Fassung | Ton/Untertitel-Fassung, Untertitelspur, Hoster wechseln | Benchmark |
| Intro | überspringen, auch für die nächste Folge vormerken | Benchmark |
| Upscaling | an/aus, Verfahren, Auflösung, schärfer/weicher | Benchmark |
| Watchlist | hinzufügen/entfernen (mit Bestätigung) | Tests |
| Auskunft | Verlauf, was läuft, Diagnose (Ruckeln), Empfehlungen | Tests |
| Navigation | alle Ansichten, Einstellungsseiten, Anbieter (YouTube, Aniworld …) mit Startseite/Suche | 37/37 |
| Vorschläge | Vorschlags-Automat, nochmal, Nummer N | 8/8, 7/7 |
| Reden | Smalltalk, Wissensfragen | 6/6 |
| Einstellungen | 11 Schalter, nach dieser Folge aufhören, Player schließen | Tests |
| Gedächtnis | Gespräch (10 min), Vorlieben merken/vergessen | Tests |

## Fehlerhaft (aus dem Protokoll vom 15.12.2026)

1. **Erfundene Titelinfos**: „Bengus der Fisch“ → „ein lustiges Anime mit einem
   Fisch-Helden“; auf „du hast gelogen“ blieb die KI dabei. Freie Antworten über Titel
   kamen aus dem Modell statt aus Daten.
2. **YouTube**: Der Videotitel ohne das Wort „YouTube“ verlor den Anbieter (Titelsuche
   statt YouTube-Suche); „öffne das zweite Video“ ging nicht; „Stopp“ auf einer
   YouTube-Videoseite → „Gerade läuft nichts“ (die Seite galt nicht als Wiedergabe).
3. **„Starten“** nach dem Öffnen eines Titels wurde „nächste Folge“.
4. **Sagt „kann ich nicht“, obwohl es geht** – z. B. YouTube-Videos: das Modell kannte
   die Fähigkeit nicht, weil es sie nicht gab.

## Fehlt (App kann es, Hey ELFIX nicht)

- Watchparty: Geschautes in einen Raum stellen, Raumstatus (wer ist online, welche
  Titel), Titel im Raum beitreten, verlassen (`watchparty:share-current`, `status`,
  `open`, `leave`).
- Videoqualität im Player (Stufen), Theme/Erscheinungsbild.
- Rückgängig machen, eigene Routinen, Gedächtnis einzeln bearbeiten, Persönlichkeit.
- Filler überspringen als Schalter ist da (`filler_ueberspringen`), aber nicht als
  „überspring alle Filler-Folgen“ erklärt.

## Gibt es in ELFIX nicht (wird nicht versprochen)

- **Freunde einladen**: Räume laufen über einen geteilten Code; es gibt keine
  Freundesliste. Hey ELFIX nennt den Raum und wer dort online ist.
- **Downloads**: ELFIX lädt keine Folgen herunter.
- **Universen, Chronologie, Remakes**: Die Metadaten tragen das nicht verlässlich
  (siehe `docs`/Gedächtnis „ELFIX-Metadaten-Grenzen“) – nur Staffel-/Film-Reihen der
  Anbieter.
- **Eigene Sammlungen**: keine Datenstruktur dafür in ELFIX.

## Performance

- Antwortzeit KI 0,8–1,5 s in der App (4070), 4–9 s auf dem Prozessor, wenn beide
  Karten belegt sind. Die genaue Erkennung bleibt geladen (3 GB, Karte 2).
- Erster Satz nach langer Ruhe: Neustart des 4B 4–8 s (einmal 47 s mit einem Spiel
  auf derselben Karte – „auto“ meidet seit 2.1.25 ausgelastete Karten).

## Umgesetzt (16.12.2026) – nur Zuverlässigkeit, keine neuen Funktionen

Vorgabe des Nutzers: bestehende Funktionen perfektionieren, keine neuen. Umgesetzt:

1. Ehrliche Antworten: `titel_info` (echte Metadaten statt Modellwissen) und eine
   Prüfung freier Antworten – Beschreibungen von Titeln und Empfehlungen kommen aus den
   Werkzeugen, nicht aus dem Modell.
2. YouTube: offene Anbieterseite gilt als genannt; YouTube-Videoseiten zählen als
   Wiedergabe.
3. Player: „Ton an“ schaltet nicht stumm; „Ton wieder an“ geht trotz alter Rückfrage;
   „weiter“ setzt fort; „Starten“ wechselt keine Folge; Korrekturen verrechnen den
   vorigen Sprung.
4. Titelklang: der Angefangen-Bonus macht keinen schwachen Treffer zum Treffer.

Ergebnis: Testmatrix in `hey-elfix-testmatrix.md` (60/60 E2E, vorher 50/60).

## Vorschläge für später (nicht umgesetzt)

Watchparty per Sprache (teilen, Status, beitreten, verlassen), YouTube-Video Nummer N
öffnen, Rückgängig, eigene Routinen, Persönlichkeit, Ereignisregeln, Qualitätsstufen
per Sprache.
