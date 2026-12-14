Die Formatprüfung vom 13. Dezember 2026 verwendet den echten [Sintel-Trailer auf dem W3C-Medienserver](https://media.w3.org/2010/05/sintel/trailer.mp4). Der heruntergeladene Clip umfasst 4.372.373 Bytes, 52,208333 Sekunden und H.264/AAC mit 854 × 480 Pixeln bei 24 Bildern pro Sekunde. Seine SHA-256 lautet `b670602fa00934ca27c4351bb0efe7ea7a07fae57284e44226025eeed7c51254`.

`StreamingBrowserElectron/scripts/hochrechner-medienprobe.js` erstellt daraus kurze reale Videoausschnitte. MP4, MOV, MKV und MPEG-TS mit H.264 werden ohne erneute Videokodierung remuxt. HEVC, VP9 und AV1 werden für den jeweiligen Containertest mit Softwareencodern erzeugt. Die HLS- und DASH-Varianten besitzen zweisekündige Segmente mit passenden IDR-Bildern. Die zusätzlichen Kodierungen dienen ausschließlich dem Aufbau der Testmedien.

Der Test stellt die Varianten über einen isolierten HTTP-Server mit echten Byte-Range-Antworten bereit. Er ruft die produktive Metadatenabfrage `Hochrechner.bildrateHolen()` sowie die Decoderargumente aus `ajiArgumente()` auf. Für jede Variante wird bei Sekunde 4 eingestiegen und 0,8 Sekunden Audio und Video dekodiert. FFprobe prüft die tatsächliche Ausgabe auf Rohvideo mit den richtigen Abmessungen und PCM-Ton.

| Eingang | Videocodec | Audiocodec | Gemessene Laufzeit | Metadaten | Audio-/Videodekodierung | Einstieg bei 4 s |
| --- | --- | --- | --- | --- | --- | --- |
| MP4 | H.264 | AAC | 7,083333 s | bestanden | bestanden | bestanden |
| MOV | H.264 | AAC | 7,083333 s | bestanden | bestanden | bestanden |
| MKV | H.264 | AAC | 7,167 s | bestanden | bestanden | bestanden |
| MPEG-TS | H.264 | AAC | 7,166667 s | bestanden | bestanden | bestanden |
| MP4 | HEVC | AAC | 7,018667 s | bestanden | bestanden | bestanden |
| WebM | VP9 | Opus | 7,009 s | bestanden | bestanden | bestanden |
| MKV | AV1 | Opus | 7,009 s | bestanden | bestanden | bestanden |
| HLS | H.264 | AAC | 7 s | bestanden | bestanden | bestanden |
| DASH | H.264 | AAC | 7 s | bestanden | bestanden | bestanden |

Alle neun Varianten wurden als 854 × 480 bei 24 Quellbildern pro Sekunde erkannt. Der gemeinsame Decoder lieferte `rawvideo` und `pcm_s16le` im NUT-Container. Damit ist der Eingang bis vor der Modellinferenz geprüft. Dieser Test führt keine GPU-Inferenz aus und misst keine Echtzeitfähigkeit eines KI-Modells.

Der erfolgreiche Lauf benutzte FFmpeg `n9.1-12-g79619c55e3-20261207` und verarbeitete insgesamt 78 HTTP-Range-Anfragen. Die Rohdaten wurden unter `C:\Users\elias\AppData\Local\Temp\elfix-formatprobe-utj7C5\ergebnisse.json` gespeichert. Dieser temporäre Pfad ist ein lokaler Testnachweis und gehört nicht zum ausgelieferten Programm.

Die Prüfung lässt sich mit einer lokalen Kopie des Clips und der vorhandenen FFmpeg-Installation wiederholen.

```powershell
$env:ELFIX_MEDIEN_QUELLE = 'C:\Pfad\zum\sintel.mp4'
$env:ELFIX_FFMPEG = 'C:\Pfad\zu\ffmpeg.exe'
node scripts/hochrechner-medienprobe.js
```

Vorläufe mit nur einem sehr kurzen HLS- oder DASH-Videosegment aus unverändert remuxtem Material mit langer GOP zeigten beim direkten eingangsseitigen Seek sporadisch leere oder beschädigte Decoder-Ausgaben. Ein früher MPEG-TS-Vorlauf konnte die Containerlaufzeit nicht ermitteln. Die Tabelle belegt den erfolgreichen Lauf mit den beschriebenen Testmedien. Diese Vorbefunde erlauben keine Zusage für beliebige segmentierte Dateien. Die bestehende HLS-Pipe berechnet den Einstieg aus Segmentzeiten und setzt den verbleibenden Versatz hinter den Eingang.

Weiterhin ungetestet sind in dieser Formatprüfung DRM, Live-Manifeste, HDR-Farbtreue, Langzeitwiedergabe, Mehrsprachenwechsel und die Wiedergabe auf Android oder Google TV. Die KI-Pipeline verarbeitet aktuell 8-Bit-YUV420-Rohvideo. Eine fehlerfreie Dekodierung eines HDR-Eingangs belegt deshalb keine korrekte HDR-Wiedergabe. VOD ohne ermittelbare feste Laufzeit wird mit einer konkreten Fehlermeldung abgewiesen. Die Tests umgehen keine technischen Schutzmechanismen.
