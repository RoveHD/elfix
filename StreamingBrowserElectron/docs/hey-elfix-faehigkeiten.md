# Hey ELFIX – was per Sprache geht (Stand 22.12.2026)

Jede Funktion läuft über den vorhandenen Handler der App, nie über simulierte Klicks. Danach wird der gespeicherte Wert bzw. der Zustand des Players zurückgelesen; erst dann meldet ELFIX Erfolg.

„Getestet“ heißt: Satz in die echte, isolierte App gegeben (`assistent:sagen`, echte KI) und den Zustand danach geprüft. Gesamt zuletzt **215 von 215** Sätzen; ein Satz kann mehrere Funktionen prüfen. Nicht Getestetes steht als „–“ da.

## Funktionen

| Funktion | Werkzeug | Anbindung | Parameter | Beispiele, die bestanden haben | Getestet |
| --- | --- | --- | --- | --- | --- |
| Wiedergabe, Pause, Ton, Vollbild | `wiedergabe` | Player (`spieler:tun`) | aktion | „stopp“, „black clover staffel 2 folge 4 abspielen und mach auf 40 prozent“, „pause“ | 21/21 Sätze |
| Lautstärke | `lautstaerke` | Player | lauter / leiser / 0–100 | „zu laut“, „stell die lautstärke auf dreißig prozent“, „lauter“ | 9/9 Sätze |
| Spulen | `spulen` | Player | Richtung, Sekunden | „dreißig sekunden zurück“, „spul eine minute vor“, „spul mal zwei minuten vor“ | 5/5 Sätze |
| An eine Stelle springen | `springen` | Player | Sekunden | „die folge nochmal von vorne“, „spring zu minute fünf“ | 2/2 Sätze |
| Intro überspringen | `intro` | Skip-Segmente | – | „überspring das intro“, „spring zwei folgen weiter und überspring das intro“ | 2/2 Sätze |
| Folge und Staffel wechseln | `folge` | Folgenliste | relativ oder Staffel/Folge | „black clover staffel 2 folge 4 abspielen und mach auf 40 prozent“, „eine folge zurück“, „weiter“ | 9/9 Sätze |
| Titel öffnen | `oeffnen` | Mediathek, dann Anbietersuche | Titel | „öffne black clover“, „black clover staffel 2 folge 4 abspielen und mach auf 40 prozent“, „öffne bleach“ | 8/8 Sätze |
| Weiterschauen | `weiterschauen` | Verlauf | Titel, heute/gestern | „ich will black clover weiterschauen aber leise so 15 prozent“, „Starte Black Clover auf Deutsch bei meiner letzten Folge, stell die Lautstärke auf 30 Prozent, mach Vollbild und pack die Serie auf meine Watchlist“ | 2/2 Sätze |
| Aus einer Liste wählen | `auswahl` | Treffer, Automat | Nummer | „nummer zwei“, „nimm den dritten“, „nimm gleich das erste“ | 3/3 Sätze |
| Suchen | `suchen` | Suche | Text | „such nach naruto“, „kannst du mal nach one punch man suchen“ | 2/2 Sätze |
| Sprachfassung | `fassung` | Fassungen der Folge | Ton, Untertitel | „auf japanisch mit untertiteln“, „doch lieber auf deutsch“, „hau mal prison break rein“ | 4/4 Sätze |
| Untertitel | `untertitel` | Player | an/aus, Sprache | „schalt die untertitel ein“, „untertitel aus“, „auf japanisch mit untertiteln“ | 3/3 Sätze |
| Hoster wechseln | `hoster` | Hosterliste | Name | „wechsel auf einen anderen hoster“ | 1/1 Sätze |
| Tempo | `tempo` | Player | 0,5–2 | „mach schneller so eineinhalb“, „spiel das in eineinhalbfacher geschwindigkeit“, „wieder normale geschwindigkeit“ | 5/5 Sätze |
| Bildqualität | `qualitaet` | Player | Stufe | „stell die qualität auf 720p“ | 1/1 Sätze |
| Upscaling | `upscaling` | Einstellungen, Hochrechner | an/aus, Verfahren, Auflösung | „upscaling verfahren auf anime4k stellen“, „upscaling auflösung auf 4k“, „nimm fürs upscaling anime4k“ | 7/7 Sätze |
| Bild schärfer/weicher | `bild` | Upscaling | Richtung | „schärferes bild bitte“ | 1/1 Sätze |
| Nach der Folge aufhören | `nach_folge_aufhoeren` | Player | an/aus | „nach der folge ist schluss“, „nach dieser folge will ich aufhören“ | 2/2 Sätze |
| Player schließen | `player_schliessen` | Player | – | „beende das video“, „mach den player zu“, „schluss jetzt player weg“ | 5/5 Sätze |
| Watchlist | `watchlist` | Favoriten | hinzufügen/entfernen*, Titel | „setz demon slayer auf meine watchlist“, „nimm demon slayer von der watchlist“, „pack das auf meine watchlist“ | 6/6 Sätze |
| Verlauf | `verlauf` | Verlauf | Anzahl | „zeig mir meinen verlauf“, „was habe ich zuletzt geschaut“, „wo seh ich was ich alles geschaut hab“ | 4/4 Sätze |
| Was läuft | `was_laeuft` | Player | – | „was läuft gerade“ | 1/1 Sätze |
| Vorschläge (Automat) | `empfehlungen` | Empfehlungslauf | Art, ähnlich wie | „schlag mir einen anime vor“, „nochmal“, „irgendein film vorschlag“ | 4/4 Sätze |
| Neu drehen | `nochmal_drehen` | Automat | – | „nochmal“ | 1/1 Sätze |
| Auskunft zu Titeln | `titel_info` | Metadaten, Anbieterseite | Titel | „worum geht es in frieren“, „was ist bengus der fisch“, „lohnt sich attack on titan“ | 7/7 Sätze |
| Diagnose | `diagnose` | Leistungsdaten | – | „warum ruckelt das“ | 1/1 Sätze |
| Ansichten | `navigieren` | Oberfläche | Ziel | „öffne die watchlist“, „geh mal auf den kalender“, „zurück zur startseite“ | 19/19 Sätze |
| Anbieter und Webseiten | `anbieter` | Anbieter | Name, Startseite, Suche | „öffne youtube“, „öffne they put iron man into smash ultimate video“, „such auf aniworld nach frieren“ | 6/6 Sätze |
| YouTube-Video aus der Liste | `youtube_video` | YouTube-Ansicht | Nummer oder Titel | „öffne das zweite video“ | 2/2 Sätze |
| Einstellungen | `einstellung` | `einstellungenAnwenden` | Name, Wert (unten) | „schalt den werbeblocker aus“, „werbeblocker wieder an“, „mach das farbschema hell“ | 66/66 Sätze |
| Watchparty | `watchparty` | Watchparty-Handler | teilen, beitreten, verlassen, status | „starte eine watchparty“, „wer ist gerade online in der watchparty“ | 2/2 Sätze |
| Vorlieben merken | `vorliebe` | Gedächtnis | merken/vergessen | „merk dir dass ich animes am liebsten auf japanisch mit deutschen untertiteln schaue“, „vergiss dass ich animes auf japanisch schaue“, „merke dir bitte ich mag keine horrorfilme“ | 4/4 Sätze |

\* Entfernen fragt nach.

## Aktionen

| Aktion | fragt vorher nach | Beispiele, die bestanden haben | Getestet |
| --- | --- | --- | --- |
| Als gesehen abhaken | nein | „markier prison break als fertig geschaut“ | 1/1 Sätze |
| Von vorn schauen | nein | „ich will bleach nochmal von vorne schauen“, „fang black clover nochmal von vorne an“ | 2/2 Sätze |
| Aus Weiterschauen nehmen | ja | „nimm black clover aus weiterschauen raus“, „ja“, „bleach soll aus weiterschauen verschwinden, nimm das weg“ | 4/4 Sätze |
| Aus der Mediathek löschen | ja | „lösch prison break aus der mediathek“, „schmeiß bleach komplett aus der mediathek“, „um gottes willen nein“ | 4/4 Sätze |
| Verlauf löschen | ja | „lösch meinen ganzen verlauf“ | 1/1 Sätze |
| Browser-Cache leeren | ja | „leer mal den browser cache“ | 1/1 Sätze |
| Filterlisten aktualisieren | nein | „aktualisier die filterlisten vom werbeblocker“ | 1/1 Sätze |
| Geräte jetzt abgleichen | nein | „gleich meine geräte ab“ | 1/1 Sätze |
| Nach Updates suchen | nein | „such nach updates“ | 1/1 Sätze |
| Hilfe öffnen | nein |  | – |
| Datenordner öffnen | nein |  | – |
| Sicherung speichern | nein |  | – |

## Einstellungen (90)

Jeder Wert jeder Einstellung wurde einmal in der echten App gesetzt und zurückgelesen (233 Werte, 0 falsch). Ausgenommen sind die mit „–“: Sie bauen Verbindungen nach außen auf oder starten Dienste, und der Test läuft bewusst abgeschottet.

Dass ein Wert annehmbar ist, heißt nicht, dass jede Formulierung dafür getestet ist.

| Einstellung | Werte | alle Werte getestet |
| --- | --- | --- |
| Nächste Folge automatisch | an / aus | ja |
| ELFIX-Intro vor jeder Folge | an / aus | ja |
| Intro und Abspann überspringen | an / aus | ja |
| Filler-Folgen überspringen | an / aus | ja |
| Schlafmodus | an / aus | ja |
| Direktmodus (eigener Player) | an / aus | ja |
| Sprache je Serie merken | an / aus | ja |
| Pause beim Anbieterwechsel | an / aus | ja |
| Pause beim Minimieren | an / aus | ja |
| Pause, wenn ELFIX den Fokus verliert | an / aus | ja |
| YouTube in der Mediathek | an / aus | ja |
| Fortschritt nach dem Ansehen | auf die nächste Folge, auf derselben Folge | ja |
| Spoilerschutz | an / aus | ja |
| Spoilerschutz nach dem Stand der Runde | an / aus | ja |
| Gesehenes mit der Runde teilen | an / aus | ja |
| Upscaling | an / aus | nur aus |
| Upscaling-Verfahren | Automatisch, Anime4K, AnimeJaNai, Real-ESRGAN, AMD FSR, NVIDIA RTX Video | ja |
| Upscaling-Auflösung | Automatisch, 1440p, 4K | ja |
| Upscaling für SD-Quellen | nach Kompression, SD→HD bevorzugen | ja |
| RTX-Video-Qualität | 1–4 | ja |
| Nachtmodus | an / aus | ja |
| Lautstärke angleichen | an / aus | ja |
| Lautstärke-Verstärkung | aus, 125 %, 150 %, 200 % | ja |
| Lautstärke beim Start | wie zuletzt, 25 %, 50 %, 75 %, 100 % | ja |
| SponsorBlock | an / aus | ja |
| SponsorBlock-Hinweis | an / aus | ja |
| SponsorBlock: Sponsoren | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Eigenwerbung | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Abo-Aufrufe | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Intro | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Abspann | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Vorschau | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Musik ohne Musik | überspringen, Knopf zeigen, nur markieren, aus | ja |
| SponsorBlock: Füller | überspringen, Knopf zeigen, nur markieren, aus | ja |
| YouTube-Dislikes anzeigen | an / aus | ja |
| Werbeblocker | an / aus | ja |
| Tracking-Schutz | an / aus | ja |
| Pop-ups blockieren | an / aus | ja |
| Weiterleitungen blockieren | an / aus | ja |
| Benachrichtigung bei neuen Folgen | an / aus | ja |
| Watchparty | an / aus | – |
| Rauschfilter im Sprachchat | an / aus | ja |
| Geräteabgleich | an / aus | – |
| Handy-Fernbedienung | an / aus | – |
| Hochrechner für den Fernseher | an / aus | – |
| Hochrechner im Hintergrund | an / aus | – |
| Linien nachschärfen (Hochrechner) | an / aus | ja |
| Cache leeren | nie automatisch, bei jedem Start, bei Start und regelmäßig | ja |
| Großes Titelbild auf der Startseite | an / aus | ja |
| YouTube auf der Startseite | an / aus | ja |
| Watchlist auf der Startseite | an / aus | ja |
| Empfehlungen auf der Startseite | an / aus | ja |
| Kategorien auf der Startseite | an / aus | ja |
| Rückblick auf der Startseite | an / aus | ja |
| Anbieter-Kacheln | Kürzel und Name, nur Kürzel, nur Name | ja |
| Sortierung der Mediathek | zuletzt gesehen, A–Z, nach Anbieter, von Hand | ja |
| Musik im Rückblick | an / aus | ja |
| Design | ELFIX, Kino, OLED, Glas, Minimal, Kompakt, Bunt, Eigene Anpassungen | ja |
| Farbschema | wie Windows, Dunkel, Hell, OLED-Schwarz | ja |
| Akzentfarbe | ELFIX-Standard, Blau, Violett, Rot, Grün, Orange, Pink, Türkis, Gelb, Gold | ja |
| Akzentstärke | 30–100 | ja |
| Animationen | voll, reduziert, aus | ja |
| Animationstempo | 60–160 | ja |
| Klänge der Oberfläche | an / aus | ja |
| Lautstärke der Klänge | 0–100 | ja |
| Schriftgröße | 80–140 | ja |
| Skalierung der Oberfläche | 90–118 | ja |
| Abstände | 80–130 | ja |
| Kartengröße | klein, mittel, groß | ja |
| Dichte | kompakt, normal, luftig | ja |
| Kartenstil | Standard, Flach, Glas, Umrandet, Minimal | ja |
| Schatten | aus, leicht, Standard, stark | ja |
| Ecken | weich, kantig, sehr rund | ja |
| Hintergrund | Kino-Verlauf, einfarbig, schlicht, Poster-Schein, rein schwarz, dunkelgrau, Glas-Look | ja |
| Ansicht der Watchlist | Raster, breit, Liste | ja |
| Seitenleiste automatisch einklappen | an / aus | ja |
| Kompakte Kopfzeile | an / aus | ja |
| Anbieterleiste | an / aus | ja |
| „Noch N Folgen“ auf den Karten | an / aus | noch nicht |
| „Hey ELFIX“ hört zu | an / aus | – |
| Antworten vorlesen | an / aus | ja |
| Gesprächsmodus | an / aus | ja |
| Chatfenster | an / aus | ja |
| Film leiser beim Reden | an / aus | ja |
| Gedächtnis | an / aus | ja |
| Genaue Erkennung | an / aus | ja |
| Weckwort-Empfindlichkeit | niedrig, normal, hoch | ja |
| Sprache der Erkennung | automatisch, Deutsch, Englisch, Französisch, Spanisch, Italienisch | ja |
| Sprechtempo | 0.7–1.6 | ja |
| KI im Speicher halten | 5 Minuten, 15 Minuten, 30 Minuten, 1 Stunde, immer | ja |
| Stimme | Thorsten (natürlich), Windows-Stimme | ja |

## Was nicht geht oder nicht getestet ist

- **Watchparty** ist angebunden, aber nicht live getestet: Der Prüfstand darf nicht an das echte Relay.
- **Upscaling einschalten** ist nur als Einstellung geprüft, nicht das Bild dazu.
- **Hilfe, Datenordner und Sicherung** öffnen ein Programm oder einen Speicherdialog und wurden nicht Ende-zu-Ende ausgelöst.
- **Die KI selbst ausschalten** geht absichtlich nur von Hand: Danach gäbe es niemanden, der sie wieder einschaltet.
- **Einzelne Farbwerte, Geräte- und Mikrofonnamen** bleiben Handarbeit in den Einstellungen.
- **Profile, Downloads, Freundesliste und Einladungen** gibt es in ELFIX nicht. Hey ELFIX sagt das auch so.
