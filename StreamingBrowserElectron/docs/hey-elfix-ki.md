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
