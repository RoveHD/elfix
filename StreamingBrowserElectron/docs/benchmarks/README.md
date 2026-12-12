# ELFIX: GPU-Messungen vom 11.12.2026

Diese Dateien enthalten **Kurztests**, keine allgemeingültigen Qualitätsprofile. Eingabe war ein bewegtes `testsrc2`-Video mit H.264 CRF 30, 24 FPS und 96 Bildern. Die Tests dekodierten per NVDEC, rechneten mit `aji_encode` v0.35.1 auf CUDA und kodierten einmal per HEVC NVENC. `--no-reuse-held-frames` erzwang KI-Inferenz für jedes Bild. `fps` ist die Verarbeitungsrate aus dem Encoder-Protokoll. Die GPU konnte parallel von anderen Anwendungen genutzt werden; die Messungen enthalten keine garantierte Leistungsreserve oder Langzeitstabilität.

- `single-models.json`: 96 Läufe für AnimeJaNai V3.1 Standard, Real-ESRGAN AnimeVideo v3 und General x4v3 auf RTX 4070 und RTX 3050.
- `sd-hd-chains.json`: 36 Läufe mit SD V1 allein und SD V1 → HD V3.1.
- `sd-hd-targets.json`: 24 Läufe mit SD V1 → HD V3.1 und begrenzter Zwischenauflösung.
- `desuka-v2-sharp.json`: 20 Läufe mit den originalen V2-Modellen und V3.1 Sharp aus [mpv Desuka v2.0](https://github.com/AlwaysBorderRadius/mpv-desuka/releases/tag/v2.0). Die drei V2-Dateien stimmen SHA-256-genau mit dem [offiziellen AnimeJaNai-Archiv 2.0.0](https://github.com/the-database/mpv-AnimeJaNai/releases/tag/2.0.0) überein.
- `morevna-quality.json`: Bildvergleich auf zwölf Sekunden der frei verfügbaren [Morevna Project Demo](https://morevnaproject.org/anime/demo/), Original 1920 × 1080/24 FPS, Quellausschnitt 854 × 480. V2, V3.1 und SD V1 → V3.1 wurden mit derselben Quelle und Referenz verglichen.
- `tears-of-steel-quality.json`: Bildvergleich auf zwölf Sekunden des frei verfügbaren [Tears of Steel](https://mango.blender.org/about/), Original 1920 × 800/24 FPS, Quellausschnitt 1152 × 480. General x4v3, x2plus und x4plus wurden verglichen.
- `sdhd-open-clip-2026-12-12.json`: 288 echte Morevna-Bilder mit SD V1 → HD V3.1 in einer CUDA-Kette, NVDEC und HEVC NVENC. Misst die zwei Karten und Ziele, die für die auswählbare Stufe relevant sind; die 4070 hatte gleichzeitig andere GPU-Last.

Verarbeitung und Ausgabe wurden in den Protokollen geprüft. Bei den Ketten nennt `applied` beide Modelle; sie liefen in **einem** `aji_encode`-Prozess ohne verlustbehaftete Zwischenkodierung. GPU-Auslastung und Speicher in `single-models.json` sind Werte der **gesamten Karte**, nicht ausschließlich von ELFIX.

Die JSON-Dateien sind Messbelege. Der Player wählt daraus derzeit keine neuen Standardmodelle. Dafür fehlen weitere Szenen und Auflösungen sowie längere Tests unter echter HLS-Wiedergabe.

Die beiden neuen Bildvergleiche verwenden Szenen bei 90–102 s beziehungsweise 240–252 s. Die 480p-Quelle wurde mit Lanczos verkleinert und als H.264 CRF 24 gespeichert, die Referenz aus dem Original als H.264 CRF 10. Das Ergebnis wurde auf der RTX 4070 per libaji CUDA mit `--no-reuse-held-frames` berechnet und als verlustfreies FFV1 gespeichert. SSIM und PSNR wurden nach einer Zeitstempel-Normalisierung auf Bildnummer/24 FPS gemessen. Die Lanczos-Vergleichswerte lauten Morevna SSIM 0,961313, PSNR 35,586138 dB und Tears of Steel SSIM 0,967910, PSNR 40,221381 dB. `elapsedMs` enthält Start und FFV1-Ausgabe und ist kein Wiedergabe-FPS-Wert. Beide Ausschnitte sind CC BY 3.0; die Videoquellen selbst und die großen verlustfreien Ausgaben liegen nur im lokalen Testordner und werden nicht ins Repository übernommen.
