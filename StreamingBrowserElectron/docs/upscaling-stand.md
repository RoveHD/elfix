# ELFIX-Upscaling: geprüfter Stand vom 12.12.2026

## Quellen und Technik

- [mpv Desuka v2.0](https://github.com/AlwaysBorderRadius/mpv-desuka/releases/tag/v2.0) liefert V2 Performance/Balanced/Quality, V3.1 Standard/Sharp, SD V1 und TemporalFix. [Der Entwicklervergleich](https://github.com/AlwaysBorderRadius/mpv-desuka#%EF%B8%8F-shader-comparisons) bewertet V2 Balanced als besonders scharf, warnt aber vor zusätzlichen Artefakten. Das ist seine Einschätzung und kein ELFIX-Bildtest.
- [mpv AnimeJaNai](https://github.com/the-database/mpv-AnimeJaNai) beschreibt HD V3.1 als SPAN und SD V1 als Compact. Die V2-Dateien im Desuka-Archiv sind bytegleich mit [AnimeJaNai 2.0.0](https://github.com/the-database/mpv-AnimeJaNai/releases/tag/2.0.0).
- [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN/blob/master/inference_realesrgan.py) definiert x2plus und x4plus als RRDBNet mit je 23 Blöcken. Die offiziellen Gewichte wurden lokal in FP16-ONNX umgewandelt und mit libaji CUDA ausgeführt. Sie sind wegen der gemessenen Geschwindigkeit **nicht** in ELFIX integriert.
- `libaji` v0.35.1 liest `chain_1_model_N_name` und `chain_1_model_N_resize_height_before_upscale`. Die CUDA-Laufzeit verarbeitet die Stufen nacheinander auf der GPU. SD V1 → HD V3.1 wurde mit beiden tatsächlich angewendeten Modellen in einem Encoder gemessen. Die vorhandene ELFIX-Kette liest die Quelle über FFmpeg, übergibt unkomprimierte Bilder an `aji_encode` und kodiert das Ergebnis einmal per NVENC. Sie ist nicht auf dem gesamten Weg frei von CPU-Transfers.
- V2 und V3.1 besitzen verschiedene Gewichts- und Graphstrukturen. Eine direkte Mischung ihrer Gewichte ist nicht kompatibel. V3.1 Standard und Sharp haben identische Tensor-Namen, Formen und Graphstrukturen. Eine Gewichtsmischung wäre dort technisch denkbar, hat aber noch keinen belegten Qualitätsgewinn.
- TemporalFix erwartet 21 Eingangskanäle für sieben Bilder. Die untersuchte libaji-Laufzeit hat eine Temporal-Kette und `aji_encode` verwaltet dafür einen Bildverlauf. Die Kombination ist noch nicht auf Langzeitstabilität und Qualität geprüft.

## Gemessene Kurztest-Leistung

Alle Zahlen sind **FPS auf 96 synthetischen 24-FPS-Bildern** mit NVDEC, CUDA, FP16 und HEVC NVENC. Ein Profil braucht nach der anfänglichen 25-%-Regel mindestens 30 FPS. Die Messdaten und die genaue Testmethode stehen in [benchmarks/README.md](benchmarks/README.md). Andere Anwendungen liefen teilweise gleichzeitig auf der RTX 4070. Die Werte taugen daher zum Ausschluss deutlich langsamer Modelle, nicht als universeller Leistungsbeweis.

| Quelle → Ziel | Modell oder Kette | RTX 4070 | RTX 3050 |
| --- | --- | ---: | ---: |
| 720p → 4K | AnimeJaNai V2 Balanced | 50,14 | 31,89 |
| 1080p → 4K | AnimeJaNai V2 Balanced | 22,57 | 15,28 |
| 720p → 4K | AnimeJaNai V3.1 Sharp Balanced | 60,34 | 40,15 |
| 1080p → 4K | AnimeJaNai V3.1 Sharp Balanced | 30,54 | 20,02 |
| 1080p → 4K | AnimeJaNai V3.1 Standard Performance | 129,74 | 47,90 |
| 480p → 4K | SD V1 → HD V3.1 Performance, Zwischenhöhe 1080p | 84,44 | 25,55 |
| 480p → 4K | SD V1 → HD V3.1 Balanced, Zwischenhöhe 1080p | 55,37 | 14,46 |
| 720p → 4K | Real-ESRGAN General x4v3 ohne 540p-Vorskalierung | 34,60 | 9,27 |
| 1080p → 4K | Real-ESRGAN General x4v3 ohne 540p-Vorskalierung | 15,65 | 4,19 |

Das aktuelle ELFIX verwendet bei Real-ESRGAN weiterhin eine 540p-Vorskalierung. Die beiden direkten General-x4v3-Zeilen messen **nicht** dessen bisherige Wiedergabekette. Die offizielle RRDB-Variante x2plus erreichte auf der RTX 4070 bei 480p → 1080p in zwei kurzen Läufen 6,14 und 11,24 FPS; x4plus erreichte 2,93 FPS. Bei 240p → 1080p waren es 32,93 beziehungsweise 11,56 FPS. Ein einzelner knapper 240p-Wert ist kein Nachweis für störungsfreie Echtzeitwiedergabe.

## Bildvergleich mit frei verfügbaren Clips

Am 12.12.2026 wurden je zwölf Sekunden aus [Morevna Project Demo](https://morevnaproject.org/anime/demo/) (2D-Animation, 90–102 s) und [Tears of Steel](https://mango.blender.org/about/) (Realfilm, 240–252 s) geprüft. Beide Bildquellen stehen unter CC BY 3.0. Aus den Originalen entstanden 480p-Quellen mit Lanczos und H.264 CRF 24. Die 1080p-Referenzen wurden mit H.264 CRF 10 aus den Originalen erzeugt. Die Modell-Ausgaben sind verlustfrei als FFV1 kodiert. Vor SSIM/PSNR wurden die Zeitstempel anhand der Bildnummer auf 24 FPS ausgerichtet. Rohwerte und Modellnamen stehen in [morevna-quality.json](benchmarks/morevna-quality.json) und [tears-of-steel-quality.json](benchmarks/tears-of-steel-quality.json).

| Szene, 480p → Originalhöhe | Verfahren | SSIM | PSNR (dB) |
| --- | --- | ---: | ---: |
| Morevna, 854 × 480 → 1920 × 1080 | Lanczos | 0,961313 | 35,586 |
| Morevna | AnimeJaNai V2 Balanced | 0,966899 | 36,039 |
| Morevna | AnimeJaNai V3.1 Standard Balanced | 0,971961 | 36,337 |
| Morevna | AnimeJaNai V3.1 Sharp Balanced | **0,975837** | **37,878** |
| Morevna | SD V1 → V3.1 Balanced | 0,972584 | 36,709 |
| Tears of Steel, 1152 × 480 → 1920 × 800 | Lanczos | **0,967910** | **40,221** |
| Tears of Steel | Real-ESRGAN General x4v3 | 0,958338 | 35,799 |
| Tears of Steel | Real-ESRGAN x2plus | 0,958321 | 36,991 |
| Tears of Steel | Real-ESRGAN x4plus | 0,958448 | 36,548 |

Bei der einen Morevna-Szene brachte die zweite Anime-Stufe keinen Vorteil gegenüber V3.1 Sharp allein. Beim getesteten Realfilm-Ausschnitt lag sogar Lanczos bei beiden Referenzmetriken vorn; General x4v3 glättete Gesichter im Sichtvergleich stark. Das beweist weder einen universellen Gewinner noch, dass jedes synthetische Detail schlecht ist. Die gemessenen Laufzeiten mit FFV1-Ausgabe sind **keine** HLS-/NVENC-Echtzeit-Benchmarks. Deshalb wird durch diesen Vergleich kein Modell und keine Kette automatisch aktiviert.

## Änderungen in dieser Arbeitskopie

- Auto bestimmt die Methode anhand vorhandener Genre-Daten vor dem ersten Wiedergabeauftrag. Spätere Cache-Einträge ändern die laufende Methode nicht. Ein manueller Wechsel bleibt möglich.
- Sitzungen behalten ihr Verfahren, Ziel, ihren Modellstand, die Programmdatei und die GPU über Seek und Einstellungsänderungen hinweg. Wiederverwendung und Vorrechnen prüfen die gesamte Auswahl. Ein gescheiterter Stream startet sich nicht unbemerkt mit einem anderen Modell oder einer anderen Karte neu.
- Der Desktop-Player hält seine aktive Hochrechner-Sitzung auch ohne neue Segmentabrufe. Eine fertig geladene oder pausierte Folge wird somit nicht nach 90 Sekunden mitsamt den Segmenten gelöscht. Ein weiterer Auftrag verdrängt keine aktive Sitzung; beim Schließen oder Quellenwechsel gibt der Player sie frei. Der Vorrat der nächsten Folge behält seine eigene Frist.
- WebSocket-Schließen während des Verbindungsaufbaus kann den Electron-Hauptprozess nicht mehr durch ein nachlaufendes `error`-Ereignis beenden. Speicherplatzfehler bei Nutzerdaten und Encoder werden sichtbar gemeldet, ohne bestehende Daten durch einen unsicheren Schreibersatz zu überschreiben.
- Der Player zeigt bei Stillstand und zu wenig Verarbeitungsgeschwindigkeit eine Warnung. Über der Zeitleiste stehen die tatsächlich gerenderten Sekunden sowie Modell, GPU, Auflösungen, Quell- und Verarbeitungs-FPS, verworfene Bilder und Puffer, sofern die Werte vorliegen.
- Die auswählbare AnimeJaNai-Stufe „SD→HD nach Auflösung“ lädt SD V1 bei Bedarf mit geprüfter Prüfsumme. Sie legt vor dem Streamstart **eine** libaji-Kette mit SD V1 und HD V3.1 fest: bei 240p/360p und ermittelter Quellbildrate bis 25 FPS für 1080p bis 4K, bei 480p nur für Ausgabe bis 1080p. Für höhere Quellen, Ziele, Bildraten oder unbekannte Bildrate verwendet diese Stufe ein einzelnes HD-Modell. Die Messung des vorhandenen AnimeJaNai-HD-Profils entscheidet vor dem Start zwischen HD Performance und Balanced; während der Wiedergabe bleibt die Wahl unverändert. „Automatisch“ bleibt vorerst beim bisherigen Einzelmodell, bis weitere Qualitäts- und Langzeittests die Kette als allgemeinen Standard tragen.

## Automatische Auswahl und Vorladen

**Seit 22.12.2026 nimmt Auto auf Wunsch des Nutzers Real-ESRGAN für alles:** Anime mit dem Anime-Modell, alles andere mit General x4v3. AnimeJaNai ist nur noch Ersatz bei Anime, wenn Real-ESRGAN auf der Karte unter 30 Bilder/s gemessen wurde oder nicht bereitsteht (`realesrganFuerAnimeZuSchwach` in `main.js`). Das ist eine Geschmackswahl und kein Messergebnis: Der Bildvergleich oben enthält für Anime keinen Wert zu Real-ESRGAN, und die Kette verkleinert jede Quelle weiterhin auf 540 Zeilen, also auch 1080p. Die folgenden Absätze zur AnimeJaNai-Auswahl und SD→HD gelten nur noch für diesen Ersatz.

Bei eingeschaltetem Auto bereitet die installierte Desktop-App beim Start AnimeJaNai und Real-ESRGAN vor. Das offizielle Archiv 3.13.0 enthält auch V3.1 Sharp Balanced. Seine SHA-256-Summe stimmt mit der Datei aus dem Morevna-Vergleich überein. Sharp erzielte dort bei einer Szene die höchsten Referenzwerte. Der Vergleich begründet die Priorität in Auto, aber keinen allgemeinen Qualitätsvorsprung.

Für Anime prüft Auto vor dem Start Sharp Balanced, Standard Balanced und Performance in dieser Reihenfolge. Die lokale 1080p-Probe muss mindestens 30 FPS und bei bekannter Bildrate mindestens 125 % der Quell-FPS erreichen. Bei unbekannter Bildrate kommt für Anime nur Performance infrage. Realvideos verwenden General x4v3 mit derselben Reserve. Über 1080 Zeilen oder 2048 Pixel Breite sowie bei unzureichender Leistung startet Auto sichtbar im Original. Die SD→HD-Kette bleibt manuell auswählbar.

In einer isolierten Installation mit dem geprüften Archiv ergab die kurze 1080p-Probe auf der RTX 4070 für Sharp 70,2 FPS, für Standard Balanced 67,9 und für Performance 129,7. Die Probe ermittelt die Differenz zwischen 24 und 96 synthetischen Bildern. Ein gesonderter Durchlauf mit 288 Morevna-Bildern bei 720p und dem neuen Sharp-Steckplatz 6 erreichte laut Encoder zuletzt 158 FPS mit NVDEC und HEVC NVENC ohne Ton. Diese Werte messen keine dauerhafte HLS-Wiedergabe.

Sobald der Auto-Encoder erfolgreich endet, kann der Player die nächste bekannte Folge vorrechnen. Die Fortschrittsabfrage hält den Vorrat während der laufenden Folge frisch. Die Platzprüfung kalkuliert 2,1 MB pro Sekunde plus 512 MiB Reserve. Sie ersetzt keine Überwachung anderer Schreibvorgänge.

## Laufzeitprüfung der auswählbaren SD→HD-Stufe

Mit zwölf Sekunden der oben genannten Morevna-Szene (288 echte 24-FPS-Bilder, H.264 CRF 24) wurde dieselbe aus ELFIX erzeugte Zweimodell-Konfiguration auf RTX 4070 und RTX 3050 über NVDEC, CUDA und HEVC NVENC ausgeführt. Es gab keine verlustbehaftete Kodierung zwischen SD und HD; `--no-reuse-held-frames` erzwang beide Modellaufrufe je Bild. [Messwerte und Methode](benchmarks/sdhd-open-clip-2026-12-12.json):

| Quelle → Ziel | RTX 4070 Balanced | RTX 3050 Balanced | RTX 3050 Performance |
| --- | ---: | ---: | ---: |
| 360p → 4K | 35,20 FPS | 26,56 FPS | 40,38 FPS |
| 480p → 1080p | 31,72 FPS | 27,44 FPS | 33,80 FPS |
| 480p → 4K | 19,58 FPS | nicht gemessen | nicht gemessen |

Die 4070 war während der Messung auch anderweitig belastet. Die Läufe sind kurz und ohne Ton und HLS; sie beweisen keine langfristige Stabilität. Deshalb schließt die auswählbare Stufe 480p→4K aus, obwohl die Kette technisch funktioniert. Bei 360p→4K und 480p→1080p braucht die 3050 die Performance-Variante für die anfängliche 25-%-Reserve gegenüber 24 FPS. Diese Auswahl ist ein Profil **vor** Wiedergabebeginn und kein automatischer Wechsel im laufenden Video.

## Offene Prüfungen

Es gibt noch keine ehrliche Gewinner-Matrix für 240p bis 2160p und 1080p bis 2160p Ausgabe. Die zwei echten 480p-Szenen oben reichen dafür nicht. Es fehlen insbesondere 540p, 1440p und 2160p als Eingang, weitere Anime- und Realfilmszenen, 25/30/50/60 FPS, Bildvergleich von V3 und TemporalFix, lange HLS-Läufe, GPU-Frametime-Spitzen, Android- und Google-TV-Geräte und ein gemeinsamer Watchparty-Dauertest. Daher sind neue Performance/Balanced/Quality/Ultra/Benutzerdefiniert-Profile und eine dauerhafte Gewinnerwahl für alle Kombinationen **nicht freigeschaltet**. Die JSON-Dateien speichern bisherige Messungen und auch langsame Fälle; sie stellen noch keine allgemeinen Qualitätsurteile dar.

Die Android-/TV-App hält eine Hochrechner-Sitzung bisher nicht ausdrücklich fest. Eine dort lange pausierte Folge kann weiterhin nach 90 Sekunden ohne Abruf verfallen. Der oben beschriebene Pausen-Fix gilt für den Desktop-Player; die TV-Lebensdauer muss mit einem echten Gerät und einem sauberen Freigabeweg erweitert werden.

Der bestehende Real-ESRGAN-Pfad skaliert weiterhin starr auf 540p vor. Eine Änderung ohne Realfilm-Bildvergleich könnte zwar schneller sein, aber Details oder Gesichter verschlechtern. Die heutige Arbeit verbessert dessen Sitzungsstabilität und Anzeige, nicht seine Bildqualität. Kein neuer Modelltyp wird als Verbesserung behauptet, solange seine Qualität und Langzeitgeschwindigkeit nicht belegt sind.
