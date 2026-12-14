# Hoster- und Stream-Kompatibilität

Stand der internen Prüfung: 13. Dezember 2026. Diese Matrix beschreibt nur tatsächlich geprüfte Wege. Ein erkannter Hoster, ein gefundenes Quellformat und eine erfolgreiche Wiedergabe sind verschiedene Prüfergebnisse. Aus einem Erfolg bei einer Folge folgt keine Verfügbarkeit anderer Folgen oder Hosterkonten.

## Live-Prüfungen

Die Quellprüfungen liefen in isolierten, unsichtbaren Electron-Ansichten mit getrennten Browsersitzungen. Es wurden keine Download-Dialoge angenommen und keine CAPTCHA- oder Startbestätigungen automatisch gelöst. Ein notwendiges Bestätigungsfenster wurde als solche Grenze erfasst. Wiedergabe wurde durch dekodierte Videobilder in einem separaten, stummgeschalteten ELFIX-Player geprüft.

| Anbieter und echter Inhalt | Hoster / Transport | Quelle gefunden | Bild tatsächlich dekodiert | Upscaling tatsächlich gerendert | Ergebnis und Grenze |
| --- | --- | --- | --- | --- | --- |
| Aniworld, Black Clover S5 E5, deutsche Fassung | Doodstream, signierte progressive MP4-Datei, H.264 1280×720 plus AAC | Ja | Ja, inklusive Spulen auf etwa 46 s; Audio- und Videodekodierung bestätigt | Ja, AnimeJaNai erzeugte ein 2560×1440-HEVC-Segment mit AAC-Ton | Bestätigter vollständiger Einzeltest. Auflösung und Verfügbarkeit können je Folge variieren. |
| Aniworld, Black Clover S5 E5 | VOE, HLS | Ja | Ja, 1920×1080 | In dieser Hosterprüfung nicht erneut gerendert | Erfolgreiche echte Wiedergabe. Die zuvor protokollierte ELFIX-Quellwahl fand VOE über zwei Weiterleitungen. |
| Aniworld, Black Clover S5 E5 | Vidmoly, HLS | Ja | Ja, 1600×900 | In dieser Hosterprüfung nicht erneut gerendert | Erfolgreiche echte Wiedergabe. |
| Aniworld, Black Clover S5 E5 | Filemoon, eingebetteter Player | Kachel und Einbettung erkannt | Nein | Nein | Player verlangte eine sichtbare Bestätigung. Sie wurde im internen Test nicht betätigt. |
| Filmo, The Call – Leg nicht auf | Byse, eingebetteter Player | Kachel und Einbettung erkannt | Nein | Nein | Player verlangte eine sichtbare Bestätigung. Sie wurde im internen Test nicht betätigt. |

Der Doodstream-Test wurde bei mehreren internen Abrufen wiederholt. Ein Abruf überschritt die Zeitgrenze, ein späterer erreichte den Stream. Deshalb kann eine einzelne langsam antwortende Hosterseite trotz funktionierender Wiedergabe weiterhin Zeitüberschreitungen verursachen.


## Echte Proxy-Tests für den Hochrechner

Die folgenden Ergebnisse stammen aus dem End-to-End-Test über den aktuellen lokalen Medien-Proxy. Der Hochrechner erhielt bei jeder Quelle die Wiedergabedaten der echten Stream-Auflösung.

| Black Clover S5 E5, reale Quelle | Eingangsbild | AnimeJaNai-Ausgabe | Nachweis |
| --- | --- | --- | --- |
| VOE, HLS | 1920×1080 | 3840×2160, Sharp Balanced | HEVC-Segment mit AAC-Ton ab 40 s erzeugt |
| Vidmoly, HLS | 1600×900 | 3200×1800, Performance | HEVC-Segment mit AAC-Ton ab 40 s erzeugt |
| Doodstream, progressive MP4 | 1280×720 | 2560×1440, Sharp Balanced | HEVC-Segment mit AAC-Ton ab 40 s erzeugt |

Das prüft die jeweilige Segmenterzeugung über den echten lokalen Medien-Proxy an einer realen Position. Es wurde keine vollständige Folge durchgerechnet und kein Langzeittest durchgeführt.

## Naruto und weitere Episoden

Die interne Electron-Abfrage der Adresse `s.to` für Naruto S1 E1 lud die Seite, fand in dieser Sitzung aber keine Hosterkacheln. Eine zweite, direkte Live-Abfrage der kanonischen SerienStream-Adresse konnte in der Testumgebung nicht ausgeführt werden. Daher gibt es für S.to Naruto S1 E1 keinen nachgewiesenen echten Stream oder Upscaler-Lauf.

Eine öffentliche Seitenaufnahme der Staffelübersicht von serienstream.to (vom Suchwerkzeug als vor etwa drei Monaten gecrawlt angezeigt) nennt VOE für Naruto S1 E1 bis E27. Eine ältere Suchaufnahme zeigte zusätzlich Vidoza für E1–E11 und E23. Weil die Aufnahmen einander widersprechen und nicht live verifiziert wurden, ist Vidoza für Naruto in dieser Matrix nicht als aktuell verfügbar eingestuft. Quellen: [Naruto Staffel 1 bei S.to](https://serienstream.to/serie/naruto/staffel-1).

Die öffentliche AniWorld-Seite für Black Clover S5 E2 listet VOE, Doodstream, Filemoon und Vidmoly. Für S5 E10 zeigt die abgerufene öffentliche Seitenaufnahme VOE, Doodstream und Filemoon. Das ergänzt die Kachel-Inventur über S5 E5 hinaus, bestätigt aber keine zusätzliche Wiedergabe dieser Folgen. Quellen: [Black Clover S5 E2](https://aniworld.to/anime/stream/black-clover/staffel-5/episode-2) und [Black Clover S5 E10](https://aniworld.to/anime/black-clover/staffel-5/episode-10).

## Erkannte Hoster

Die geordnete Auswahl kennt VOE, Vidmoly, Vidoza, Streamtape, Filemoon, Luluvdo und Doodstream. Die Seiten können außerdem weitere Anbieter-Kacheln liefern. Die Liste bezeichnet die Auswahlreihenfolge und Parser-Unterstützung, keine Live-Freigabe jedes Hosters.

| Hoster | Echter Live-Nachweis in dieser Prüfung | HLS | Progressive Datei | Bestätigung |
| --- | --- | --- | --- | --- |
| VOE | Ja, Aniworld Black Clover S5 E5 | Ja, Wiedergabe geprüft | Nicht geprüft | Keine im geprüften Stream |
| Vidmoly | Ja, Aniworld Black Clover S5 E5 | Ja, Wiedergabe geprüft | Nicht geprüft | Keine im geprüften Stream |
| Doodstream | Ja, Aniworld Black Clover S5 E5 | Nicht nötig; progressive MP4 geprüft | Ja, Video und Ton geprüft | Keine im geprüften Stream |
| Filemoon | Ja, Kachel und eingebetteter Player erkannt | Nicht festgestellt | Nicht festgestellt | Player-Bestätigung erforderlich, Wiedergabe offen |
| Byse | Ja, Filmo The Call, Kachel und eingebetteter Player erkannt | Nicht festgestellt | Nicht festgestellt | Player-Bestätigung erforderlich, Wiedergabe offen |
| Vidoza | In dieser Prüfung nicht erreicht | Nicht geprüft | Nicht geprüft | Unbekannt |
| Streamtape | In dieser Prüfung nicht erreicht | Nicht geprüft | Nicht geprüft | Unbekannt |
| Luluvdo | In dieser Prüfung nicht erreicht | Nicht geprüft | Nicht geprüft | Unbekannt |
| Weitere Seiten-Kacheln | Parser kann zusätzliche Einträge erkennen | Nicht verallgemeinerbar | Nicht verallgemeinerbar | Anbieterspezifisch |

## Protokoll- und Upscaler-Kompatibilität

| Eingang | Wiedergabepfad | Upscaling-Nachweis |
| --- | --- | --- |
| HLS `m3u8` mit authentifizierter Playlist | ELFIX-HLS-Player und lokaler Medien-Proxy | VOE und Vidmoly wurden über den echten Proxy an AnimeJaNai übergeben und erzeugten HEVC/AAC-Segmente. |
| Signierte MP4-Datei mit Referer und User-Agent | ELFIX-Player und lokaler Medien-Proxy mit den beim Abruf benötigten Anforderungsdaten | Doodstream wurde über den echten Proxy in AnimeJaNai eingespeist und erzeugte ein HEVC/AAC-Segment. |
| Eingebettete Hoster-Player mit menschlicher Bestätigung | ELFIX erkennt den Bestätigungsschritt und wartet | Keine Aussage über Format oder Upscaling bis der Player tatsächlich gestartet ist. |
| DASH, Smooth Streaming, RTSP und weitere FFmpeg-Eingänge | Nicht durch die obigen Tests nachgewiesen. Browser-Player, Hoster-Zugang, Segmentabrufe und das jeweilige Containerformat müssen gemeinsam geprüft werden. | Keine pauschale Kompatibilitätszusage. Eine FFmpeg-Demuxer-Unterstützung allein beweist weder ELFIX-Wiedergabe noch kompatibles Upscaling. |

Die Kompatibilität hängt zusätzlich von Codec, Profil, Bit-Tiefe, Chroma-Abtastung, Hardwaredecoder und Audioformat ab. Geschützte oder verschlüsselte Streams lassen sich nicht durch eine allgemeine Formatunterstützung freischalten. Bei wechselnden signierten URLs müssen Authentifizierungsdaten und Range-Anfragen für die konkrete Wiedergabesitzung erhalten bleiben.

## Noch offen

- Vidoza, Streamtape und Luluvdo mit echten Streams testen.
- S.to und weitere konfigurierte Inhaltsanbieter mit echten Episoden und mehreren Hostern testen.
- Die aufgelösten HLS-Streams von VOE und Vidmoly zusätzlich durch AnimeJaNai und Real-ESRGAN rendertesten.
- Filemoon und Byse nach einer vom Nutzer bestätigten sichtbaren Player-Freigabe live abspielen und, soweit das Format passt, durch Upscaling prüfen.
- DASH, fMP4, MPEG-TS, WebM und weitere tatsächlich angebotene Quelltypen separat auf Dekodierung, Seeking und synchronisierten Ton prüfen.

Die Matrix bleibt bewusst beim belegten Testumfang. „ELFIX kann den Stream abspielen“ ist eine Eigenschaft des konkreten Streams und des benutzten Browsers. Daraus allein folgt nicht, dass die Quelle als FFmpeg-Eingang oder mit jedem KI-Modell funktioniert.