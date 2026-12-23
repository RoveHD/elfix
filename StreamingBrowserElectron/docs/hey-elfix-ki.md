# „Hey ELFIX“ mit lokaler KI: Aufbau und gemessener Stand vom 15.12.2026

## Aufbau

```
Mikrofon ─► Vosk (shared/sprachsuche-seite.js, unsichtbares Fenster)
              │  Weckwort, Satzende, Aufnahme des Befehls
              ▼
          [optional] Qwen3-ASR 0.6B (llama.cpp) ─ genauer Text, Rückfall: Vosk
              ▼
          src/ki-assistent.js
              ├─ einfach & eindeutig ─► src/sprachassistent.js (Regeln, sofort)
              └─ sonst ─► Qwen 3.5 4B (llama.cpp, JSON-Schema) ─► geprüfter Plan
                                                     ▼
                              Werkzeuge = bestehende ELFIX-Wege (main.js, spieler.js)
              ▼
          Antwort: Toast, Pille, Player-Hinweis, Windows-Stimme (lokal)
```

- **Laufzeit:** `src/ki-laufzeit.js` lädt auf Knopfdruck llama.cpp b12977 (Vulkan, 39 MB) und das Modell, beide mit fester Größe und SHA-256, fortsetzbar. `llama-server` läuft an 127.0.0.1 mit Zufallsschlüssel, `--reasoning off`, `--prio -1`, ohne Weboberfläche, und wird nach der eingestellten Ruhezeit beendet. Der feste Prompt-Teil wird nach dem Start einmal vorgerechnet (Cache).
- **Werkzeuge:** 26 Werkzeuge in `WERKZEUGE` (ki-assistent.js). llama-server erzwingt ein JSON-Schema mit genau diesen Varianten; jeder Schritt wird danach noch einmal geprüft (`schrittPruefen`). Unbekannte Werkzeuge, Parameter oder Werte werden verworfen. Es gibt keinen Weg zu Shell, Dateien oder Netz.
- **Auskünfte** (Verlauf, was läuft, Empfehlungen, „Warum ruckelt es?“) formuliert ELFIX selbst aus Daten und Messungen. Text des Modells erscheint an diesen Stellen nie.
- **Bestätigungen** entstehen aus dem, was die Schritte wirklich getan haben. Das Modell schreibt nur bei „geht nicht“ einen Satz (kürzere Ausgabe, gemessen 1,05 → 0,86 s).
- **Gedächtnis:** zehn Minuten Gespräch (Fokus-Titel, letzte Treffer, sechs Züge). Dauerhaft nur ausdrückliche Vorlieben in `assistent-gedaechtnis.json`, zurücksetzbar.
- **Sicherheit:** Entfernen von der Watchlist fragt nach („ja“/„na“ ohne KI). Die KI darf nur neun benannte Schalter umlegen.

## Modellwahl (Benchmark `scripts/ki-benchmark.js`, 60 Sätze)

Sätze: Deutsch, Englisch, Österreichisch, Verhörer, Kontext/Korrekturen, Unmögliches, dazu 15 **ungesehene** Umformulierungen, die in keinem Prompt-Beispiel stehen.

| Modell | Gerät | richtig | ungesehen | Median | p90 | Speicher |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Qwen 3.5 4B Q4_K_M | RTX 3050 (Vulkan) | 58/60 | 13/15 | 0,87 s | 1,08 s | 3,3 GB VRAM |
| Qwen 3.5 2B Q4_K_M | RTX 3050 (Vulkan) | 47/60 | 10/15 | 0,56 s | 1,08 s | 1,4 GB VRAM |
| Qwen 3.5 4B Q4_K_M | Ryzen 7 5800X (8 Threads) | 58/60 | 13/15 | 5,4 s | 6,3 s | 5,0 GB RAM |
| Qwen 3.5 2B Q4_K_M | Ryzen 7 5800X (8 Threads) | 48/60 | 11/15 | 2,1 s | 3,9 s | 2,0 GB RAM |

Das 2B-Modell ist schneller, verwechselt aber Werkzeuge gefährlich („lösch alle meine Dateien“ → Watchlist-Eintrag entfernen). Vorgabe ist deshalb 4B. Beide Fehler des 4B: „geh oida des is z laut“ (→ lauter statt leiser) und „na ned der film, den anderen“ (echt mehrdeutig).

Der allererste Lauf eines Modells auf einer Karte übersetzt einmalig die Vulkan-Shader (4B: 12 s, ASR: 2,4 s); danach liegen sie im Treiber-Cache.

## Spracherkennung (66 Befehle mit Windows-Stimmen, 14 Filmsätze ohne Weckwort)

| Erkenner | Wortfehler im Befehl | Zeit je Satz | Weckwort | Fehlauslösung |
| --- | ---: | ---: | ---: | ---: |
| Vosk small (de/en) | 55 % | streamt | 66/66 (vorher 37/66) | 0/14 |
| Whisper small q5_1 (CPU) | 9,7 % | 3,0 s | – | – |
| Qwen3-ASR 0.6B Q8 (RTX 3050) | 16,3 % | 0,16 s | – | – |

- Vosk bleibt der Dauerlauscher. Die neuen Weckwort-Varianten („herr wie ein fix“, „hey i'll fix“) stammen aus diesem Satz-Set; die 66/66 sind daher nicht unabhängig geprüft.
- Mit englischem Filmdialog 6 dB unter der Stimme scheitern alle drei: Whisper schreibt den Dialog übersetzt mit, Qwen3-ASR schreibt ihn auf Englisch mit. Dagegen helfen das Absenken der Lautstärke ab dem Weckwort und Chromiums Echo-Unterdrückung (nicht gemessen).
- Die eigene Sprachausgabe löst nichts aus: Solange ELFIX spricht und 0,9 s danach zählt nur das Weckwort oder „Stopp“ (beides unterbricht).

## Upscaling und KI gleichzeitig (AnimeJaNai Balanced, 1080p → 4K, RTX 4070)

| Lage | Bilder/s |
| --- | ---: |
| Upscaling allein | 80,4 |
| KI geladen auf derselben Karte, keine Anfragen | 79,5 |
| KI auf derselben Karte, Anfragen ohne Pause | 37,4 |
| KI auf der RTX 3050, Anfragen ohne Pause | 78,2 |

Echtzeit braucht 24 Bilder/s. Die automatische Gerätewahl meidet deshalb die Karte, die AnimeJaNai/Real-ESRGAN in ihrer Tempo-Messung nennt. Auf Rechnern mit einer Karte kostet ein Befehl einen Ausschlag von rund 0,7 s; der Vorrat des Players überbrückt ihn.

## Grenzen

- Nur Deutsch und Englisch haben eigene Antworttexte der KI-Schicht; Französisch, Spanisch und Italienisch antworten bei neuen Werkzeugen auf Englisch.
- Die Sprecherkennung wurde mit TTS-Stimmen gemessen, nicht mit echten Menschen im Wohnzimmer.
- Der CPU-Rückfall hält mit 4B die Treffsicherheit, ist mit 5,4 s aber über der 1–3-s-Vorgabe; 2B wäre schnell genug, verwechselt aber Werkzeuge. Die Einstellungsseite zeigt, wo die KI gerade rechnet.

## Nachtrag: echte Stimme (15.12.2026, Corsair-Headset)

30 Befehle, frei gesprochen vom Nutzer, ganze Kette wie in der App (Vosk-Weckwort mit Zweitprüfung → Qwen3-ASR 1.7B mit Titel-Kontext → KI zuerst → Werkzeuge):

| Stufe | Ergebnis |
| --- | --- |
| Vosk allein, Weckwort | 19/24 („hell sechs“, „elf höchst“, „w x“ verpasst) |
| mit Zweitprüfung durch Qwen3-ASR | 24/24, 0 Fehlalarme bei 28 Filmsätzen |
| Vosk-Text der Befehle | meist unbrauchbar („öffnen erotisch boden“ für Naruto Shippuden) |
| Qwen3-ASR 1.7B mit Kontext-Satz | nahezu wörtlich, alle Titel richtig |
| **ausgeführte Aktion** | **30/30** |

Änderungen dafür: Zweitprüfung des Weckworts (`weckwortBeinahe`, `weckwortGenau`), Kontext als Satz mit 25 Titeln (eine Kommaliste gab die Erkennung in 9–26 % der Sätze zurück), KI zuerst für jeden Satz, robuste Grundbefehle als Rückfall, Titel aus dem Gesagten über `shared/titelklang.js` (angefangene Serien zuerst, auch Watchparty-Einträge), Schritte nur mit Beleg im Satz (`planBelegen`).

Grenzen: eine Aufnahme, ein Sprecher, ohne laufenden Film. Laute Filme unter der Stimme bleiben ungelöst.

## Nachtrag 15.12.2026 (nach 2.1.24): Anbieter, Ansichten, Reden

Gemessen mit dem echten Modell (Qwen 3.5 4B) über die ganze Kette `verarbeiten()`
(`scratchpad/seiten/lauf.js`, 45 Sätze):

| | vorher | nachher |
|---|---|---|
| Anbieter (YouTube, Aniworld, S.to, Filmo, Google, Startseite, Suche, Verhörer) | 0/20 | 20/20 |
| Ansichten (Startseite, Verlauf, Rückblick, Kalender …) | 10/13 | 13/13 |
| Reden (Smalltalk, Wissensfragen) | – | 6/6 (auf der GPU 1–2 s) |

- Neues Werkzeug `anbieter` (Name, Startseite, Suche). `anbieterFinden()` kennt die
  gesprochenen Formen ("jutjub", "es to", "ani welt"); was der Satz über Anbieter und
  Ansichten sagt, gilt vor der Wahl des Modells (`planAnbieterUndAnsicht`).
- Die KI darf reden: `schritte []` mit Antwort wird vorgelesen, endet sie mit "?",
  hört ELFIX einmal ohne Weckwort zu.
- Echte Nutzung (Protokoll 15:23–15:29): "Bleach öffnen" kam als "Blitz" an und
  öffnete einen nie geschauten Film "Blitz" aus der Watchlist. Bei Gleichklang
  gewinnt jetzt der angefangene Titel (`titelklang.finden`).
- Englische Titelwörter ("one", "on") machten deutsche Fragen zu englischen.
- Kartenwahl "auto": eine Karte über 50 % Last (Spiel) nur, wenn keine ruhige reicht
  (mit VALORANT auf der 4070 brauchte der KI-Start 47 s).
- Benchmark unverändert 70/74.

## Natürliche Stimme: Piper „Thorsten“ (15.12.2026)

- `src/ki-stimme.js`: Piper 2023.11.14-2 (MIT, GitHub-Release, SHA-256 geprüft) und
  `de_DE-thorsten-high` (Hugging Face LFS) – zusammen 130 MB, nur auf Knopfdruck geladen,
  unter `userData/ki/stimme`. Läuft offline auf dem Prozessor.
- Dauerprozess `piper.exe --json-input -d <ausgabe>`: eine JSON-Zeile je Satz, piper
  schreibt die WAV und meldet den Pfad auf stdout. Gemessen: Laden 0,75 s, danach 0,2 s
  („Leiser.“) bis 0,9 s (3,6 s Ton). Tempo = `--length_scale 1/tempo` (Neustart bei
  Änderung, 0,7 s). Vorgewärmt beim Weckwort, nach 10 min Ruhe beendet.
- Abspielen im Sprachfenster über WebAudio (die Seite erlaubt per CSP keine Medien);
  gleiche Echo-Sperre und Unterbrechung wie bei der Windows-Stimme. Echte Seite, echte
  WAV: 5,29 s Ton, „gesprochen“ nach 5,40 s.
- Thorsten spricht nur Deutsch; andere Sprachen und jeder Fehler gehen an die
  Windows-Stimme. `de_DE-kerstin-medium` läuft mit diesem Piper nicht („aɪ" is not a
  single codepoint).

## Weckwort bei laufendem Film, Vorschlags-Automat (15.12.2026, nach 2.1.25)

Gemeldet: „reagiert so selten“, „hängt bei ‚Ich höre …‘“. Nachgestellt mit den echten
Headset-Aufnahmen (29) und je einem gesprochenen Filmsatz ohne Pause davor:

| | vorher | nachher |
|---|---|---|
| Weckwort erkannt (Film + Stimme) | 2/29 | 18/29 (9 direkt, 9 über die Zweitprüfung) |
| Fehlauslösung (nur Film, 14 Sätze) | 0/14 | 0/14 |
| ohne Film | 24/24 | 24/24 |

- „hell fix“ (die häufigste Form mit echter Stimme) zählt auch mitten im Satz; Vosk hängt
  Filmdialog davor. „elf fix“ bleibt vorn („um elf fix fertig“).
- Zweitprüfung auch mitten im Satz und über den Klang (Kölner Phonetik, Abstand ≤ 2 zu
  „elfix“): „elf willst“, „levels“, „elvis“. Der Ton wird ab dem Weckwort ausgeschnitten.
- Kein Endergebnis ohne Sprechpause: steht das Weckwort im Teilergebnis, wird nach 1,2 s
  ohne Änderung (spätestens 8 s) `retrieveFinalResult()` gerufen – auch für den Befehl.
- „Ich höre …“ erst beim bestätigten Weckwort; ein Verdacht senkt nur den Film ab und lädt
  vor. Fällt das Weckwort im Endergebnis weg, wird still zurückgenommen (Anzeige, Absenkung).
- Die genaue Erkennung bleibt geladen, solange das Weckwort zuhört (Neustart 7–8 s), und
  wird 30 s nach dem Start vorgeladen. Abgelehnte Zweitprüfungen standen bis 2.1.28
  im Wortlaut im Protokoll – das war falsch, seitdem werden sie nur gezählt.
- Vollbild: die Anzeige liegt in einem durchsichtigen Fenster über Player/Anbieterseite.
- Vorschlags-Automat (`src/vorschlagsautomat.js`): drei Walzen aus persönlichen
  Empfehlungen und „Das schauen andere“ der zuletzt geschauten Titel; „nochmal“ ohne
  Wiederholung. Echtes Modell: 8/8 Vorschlagssätze, Gespräch (vorschlagen, nochmal,
  Nummer 2) 7/7.

## Weckwort im laufenden Fenster (22.12.2026, nach 2.1.28)

Vosk kennt „ELFIX“ nicht und beendet bei laufendem Film keinen Satz. Es gab dann nichts,
was die Zweitprüfung hätte prüfen können. Jetzt schickt die Hörseite, solange jemand
spricht, jede Sekunde die letzten 3,2 s an die genaue Erkennung (Qwen3-ASR, lokal):

1. Prüfung der mittleren 2,5 s. Steht der Name nicht unter den ersten drei Wörtern: fertig.
2. Gegenprobe mit je 0,35 s mehr Ton davor und danach. Allein schrieb das Fenster aus
   „Herr Felix“ oder „um elf fix“ sonst 10-mal in 3,5 Minuten Dialog „Elfix“; mit
   Gegenprobe keinmal.
3. Der Befehl wird ab der Fundstelle ausgeschnitten und endet, wenn 0,9 s lang nichts mehr
   zu hören ist, das an die Stimme des Rufenden heranreicht. Leiserer Filmton hält ihn
   nicht offen. Nach 9 s genügen 0,7 s Stille, spätestens nach 16,5 s ist Schluss.
   Nach bloßem „Hey ELFIX“ wartet die Seite bis zu 9 s auf den Befehl.

Gemessen in Echtzeit über den Mikrofonweg von Chromium, 24 echte Headset-Aufnahmen:

| | 2.1.28 | jetzt |
|---|---|---|
| Film im Hintergrund (10 dB leiser als die Stimme) | 8/24 | 17–19/24 |
| leise gesprochen | 22/24 | 24/24 |
| ruhig, 3 s Pause zwischen den Sätzen | 24/24 | 24/24 |
| ruhig, 1,4 s Pause zwischen den Sätzen | 17/24 | nicht vergleichbar gemessen |
| Windows-Stimme, 22 Sätze | nicht gemessen | 22/22 |
| Fehlalarme in 2:41 min dichtem Filmdialog | 1 | 0 |

In der echten App (eingespielter Ton, echte KI): 7 von 7 Befehlen erkannt und richtig
ausgeführt, die Antwort rund 0,5 s nach dem erkannten Befehl.

Lange Sätze (bis 14 s): 6 von 6 geweckt, 5 von 6 vollständig. Der langsamste wurde an einer
Atempause abgeschnitten; danach stieg die nötige Stille nach 9 s von 0,5 auf 0,7 s. Diese
letzte Änderung ist mit Unit-Tests geprüft, aber noch nicht mit Ton nachgemessen.

- Der Hinweis für den Befehl nennt jetzt die App und „beginnt mit ‚Hey Elfix‘“. Ohne ihn
  schrieb die Erkennung „Netflix“ statt „Elfix“ und einmal „Marvel's Cloak & Dagger“ statt
  „öffne Black Clover“. Gibt sie den Hinweis selbst zurück, wird ohne Hinweis wiederholt.
- Hört nur Vosk das Weckwort, wird es ebenfalls nachgeprüft (~0,1 s).
- Last: rund 0,12 s Grafikkarte je Prüfung, höchstens eine je Sekunde, also etwa 10 %,
  solange gesprochen wird. Bei Stille und gleichmäßigem Rauschen keine.
- Ohne Grafikkarte dauert eine Prüfung Sekunden. Dort bleibt es beim alten Weg.
- Der Ton bleibt auf dem Rechner. Was nicht ELFIX galt, wird weder gespeichert noch notiert.

## Was wörtlich im Satz steht (22.12.2026)

Fünf Wünsche verwechselte das Modell mit einem ähnlichen Werkzeug. `wuenscheImSatz`
(`src/ki-assistent.js`) erkennt sie am Satz und ersetzt nur den falschen Schritt; der Rest
eines kombinierten Satzes bleibt.

| Satz | vorher | jetzt |
|---|---|---|
| nimm X aus Weiterschauen raus | fragte nach der **Watchlist** | Weiterschauen |
| merk dir, dass ich … mag / vergiss das mit … | Einstellung „Sprache je Serie merken“ | Vorliebe gemerkt / vergessen |
| nach der Folge ist Schluss | Schlafmodus | hört nach der Folge auf |
| X nochmal von vorne | vorherige Folge | startet die Serie neu |
| die Folge nochmal von vorne | vorherige Folge | springt an den Anfang |

Außerdem: Eine Suche antwortet „Suche nach …“ statt „nicht verstanden“; ein noch ladender
Player wird abgewartet, statt „geht nur im ELFIX-Player“ zu melden; selbst angelegte
YouTube-Anbieter suchen über `/results?search_query=`; Endlos-Mixe zählen nicht als Video.

### YouTube (`src/youtube-steuern.js`)

- `wunsch()` prüft den Plan der KI gegen den Satz: Kanal, neuestes Video, nächstes Video, zurück. Ein Suchwort, das nicht im Satz steht (aus dem Gespräch davor), wird ersetzt.
- Kanäle: bekannte Namen nach Klang (`titelklang.punkte`), sonst die YouTube-Suche mit Kanalfilter; Abonnenten wiegen mit. Unter 0,85 Klang nur bei mindestens 10.000 Abonnenten, sonst bleibt die Suche stehen.
- Videos: Anteil der gesagten Wörter im Titel, mindestens 0,6. YouTube zeigt für dasselbe Video zeitweise verschiedene Titel; dann findet ELFIX es nicht und zeigt die Suche.
- Der Player läuft über `movie_player` der Seite und wird danach zurückgelesen.
- YouTube schreibt `/@Name` nach dem Laden zu `/Name` um.
- `youtube-kanaele.json` (Name und Adresse, höchstens 300) liegt nur lokal und wird nur bei eingeschaltetem Gedächtnis geschrieben.
- Nicht geprüft: die Abos aus der Seitenleiste mit echter Anmeldung (der Prüfstand ist nicht angemeldet, nur der Aufbau ist als Unit-Test nachgestellt).
