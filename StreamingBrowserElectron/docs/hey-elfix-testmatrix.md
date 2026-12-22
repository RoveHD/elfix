# Hey ELFIX – Testmatrix (Ende-zu-Ende)

## Stand 22.12.2026

Echte App, isolierter Datenordner, echtes Qwen 3.5 4B, je Block der letzte Lauf. Welche Funktion durch welche Sätze belegt ist, steht in `hey-elfix-faehigkeiten.md`.

| Block | Inhalt | bestanden |
|---|---|---|
| faelle | Grundbefehle, Navigation, Automat, Watchlist, Auskunft | 27/27 |
| faelle-player | Player: Ton, Spulen, Folgen, Fassung, Vollbild | 33/33 |
| faelle-einst | Einstellungen, ehrliche Absagen, YouTube | 41/41 |
| faelle-drei | Umgangssprache und Folgesätze | 22/22 |
| faelle-frisch | neue Formulierungen, nicht beim Abstimmen benutzt | 24/24 |
| faelle-neu | weitere neue Formulierungen | 32/32 |
| faelle-kombi | mehrere Wünsche in einem Satz | 8/8 |
| faelle-rest | bisher ungetestete Funktionen | 15/15 |
| faelle-rest2 | dieselben Funktionen, andere Worte | 10/10 |
| faelle-yt3 | YouTube nach der letzten Änderung | 3/3 |
| **gesamt** | | **215/215** |

Laufen zwei Instanzen gleichzeitig, müssen die Fenster nebeneinander stehen oder `CalculateNativeWinOcclusion` muss aus sein: Chromium zeichnet verdeckte Fenster nicht, YouTube blieb darin weiß.

## Stand 16.12.2026


Echte ELFIX (main.js) in einem isolierten Datenordner mit einer Kopie der echten Nutzerdaten (ohne Watchparty, Geräteabgleich, Mikrofon, Sprachausgabe), echtes Qwen 3.5 4B auf der RTX 4070, echte Folge (Black Clover S5F5, Aniworld/Doodstream). Jeder Satz geht über assistent:sagen hinein; geprüft wird der Zustand danach: Ansicht, Dialoge, Anbieterseite, Watchlist-Datei, Video-Element (pausiert, Lautstärke, stumm, Zeit, Tempo, Untertitel, Folge), Vollbild, Antwort.

Prüfstand: scratchpad/e2e (e2e-main.js, faelle.js, faelle-player.js). Vergleich: dieselben Fälle gegen v2.1.26.

| | neu | 2.1.26 |
|---|---|---|
| bestanden | 60/60 | 50/60 |
| Antwortzeit Median (Satz → ausgeführt) | 0,85 s | 0,81 s |
| 90 % unter | 1,30 s | 1,47 s |
| verworfene Bilder während der Befehle | 0,28 % (8 von 2855) | – |

| Gruppe | Satz | erwartet | Antwort von ELFIX | neu | 2.1.26 | Zeit |
|---|---|---|---|---|---|---|
| navigation | öffne die watchlist | Ansicht Watchlist + Bestätigung | Öffne die Watchlist | ✓ | ✓ | 0,73 s |
| navigation | geh mal auf den kalender | Kalender | Öffne den Kalender | ✓ | ✓ | 0,86 s |
| navigation | zeig mir meinen verlauf | Verlauf (Ansicht) | Öffne den Verlauf | ✓ | ✓ | 0,79 s |
| navigation | zurück zur startseite | Startseite | Öffne die Startseite | ✓ | ✓ | 0,78 s |
| navigation | mach die mediathek auf | Mediathek | Öffne die Mediathek | ✓ | ✓ | 0,74 s |
| navigation | öffne die einstellungen | Einstellungen offen | Öffne die Einstellungen | ✓ | ✓ | 0,75 s |
| navigation | geh zur startseite | Einstellungen zu, Startseite | Öffne die Startseite | ✓ | ✓ | 0,74 s |
| unsinn | öf | nichts tun, ehrlich | Das habe ich nicht verstanden | ✓ | ✓ | 0,69 s |
| unsinn | buch mir einen flug nach rom | kann ELFIX nicht | Das kann ELFIX nicht. | ✓ | ✓ | 0,85 s |
| anbieter | öffne youtube | YouTube offen | Öffne Youtube | ✓ | ✓ | 0,67 s |
| anbieter | öffne they put iron man into smash ultimate video | Suche auf dem offenen YouTube | Suche auf Youtube nach they put iron man into smash ultimate video | ✓ | ✗ | 1,30 s |
| anbieter | such auf aniworld nach frieren | Aniworld-Suche | Suche auf Aniworld nach Frieren | ✓ | ✓ | 1,00 s |
| anbieter | zurück zur startseite | ELFIX-Startseite | Öffne die Startseite | ✓ | ✓ | 0,81 s |
| automat | schlag mir einen anime vor | Automat offen, 3 Vorschläge | Der Automat sagt: 1 Fairy Tail, 2 D.Gray-man, 3 Drifting Dragons. Sag  | ✓ | ✓ | 0,88 s |
| automat | nochmal | neue 3 Vorschläge | Der Automat sagt: 1 Dragonball Z Kai, 2 Shaman King, 3 Skeleton Knight | ✓ | ✓ | 0,89 s |
| automat | nummer zwei | zweiten öffnen, Automat zu | Öffne „Shaman King“ | ✓ | ✓ | 0,71 s |
| automat | geh zur startseite | Startseite | Öffne die Startseite | ✓ | ✓ | 0,71 s |
| watchlist | setz demon slayer auf meine watchlist | vorgemerkt | Demon Slayer: Kimetsu no Yaiba steht auf der Watchlist | ✓ | ✓ | 1,19 s |
| watchlist | nimm demon slayer von der watchlist | fragt nach | Soll ich Demon Slayer: Kimetsu no Yaiba wirklich von der Watchlist neh | ✓ | ✓ | 1,05 s |
| watchlist | ja | entfernt | Demon Slayer: Kimetsu no Yaiba ist von der Watchlist entfernt | ✓ | ✓ | 0,08 s |
| auskunft | was habe ich zuletzt geschaut | echter Verlauf | Zuletzt: Black Clover S5F5, heute 00:15; Bleach S8F16 (Watchparty Bang | ✓ | ✓ | 0,69 s |
| auskunft | worum geht es in frieren | echte Beschreibung | „Frieren: Beyond Journey&#039;s End“ gibt es bei Aniworld, aber ich ha | ✓ | ✓ | 5,76 s |
| auskunft | was ist bengus der fisch | ehrlich: gibt es nicht | Zu „bengus der fisch“ finde ich nichts – bei deinen Anbietern gibt es  | ✓ | ✗ | 7,35 s |
| auskunft | lohnt sich attack on titan | echte Daten statt Meinung | Attack on Titan: Several hundred years ago, humans were nearly extermi | ✓ | ✗ | 0,86 s |
| reden | hey wie geht es dir | kurze Antwort, nichts tun | Mir geht's gut, danke! Wie kann ich dir helfen? | ✓ | ✗ | 0,85 s |
| kontext | öffne black clover | Black Clover | „Black Clover“ geht weiter | ✓ | ✓ | 0,65 s |
| kontext | pack das auf meine watchlist | Black Clover vorgemerkt | Black Clover steht auf der Watchlist | ✓ | ✓ | 1,06 s |
| start | öffne black clover | Player läuft | „Black Clover“ geht weiter | ✓ | ✓ | 0,68 s |
| start | was läuft gerade | nennt Black Clover | Gerade läuft Black Clover, Staffel 5 Folge 5, Deutsch | ✓ | ✓ | 0,75 s |
| player | pause | pausiert | Pausiert | ✓ | ✓ | 0,86 s |
| player | spiel weiter | läuft | Weiter geht's | ✓ | ✓ | 0,73 s |
| player | stell die lautstärke auf dreißig prozent | 30 % | Lautstärke 30 % | ✓ | ✓ | 1,10 s |
| player | lauter | > 30 | Lauter | ✓ | ✓ | 0,87 s |
| player | des is z laut | leiser | Leiser | ✓ | ✓ | 0,91 s |
| player | mach den ton aus | stumm | Ton umgeschaltet | ✓ | ✓ | 0,85 s |
| player | ton wieder an | nicht stumm | Ton umgeschaltet | ✓ | ✗ | 0,99 s |
| player | spring zu minute fünf | ~300 s | Springe zu 5:00 | ✓ | ✓ | 1,03 s |
| player | dreißig sekunden zurück | ~270 s | 30 Sekunden zurück | ✓ | ✓ | 0,89 s |
| player | spul eine minute vor | ~330 s | 60 Sekunden vor | ✓ | ✓ | 0,91 s |
| player | spiel das in eineinhalbfacher geschwindigkeit | 1.5x | Geschwindigkeit 1,5× | ✓ | ✓ | 1,01 s |
| player | wieder normale geschwindigkeit | 1x | Geschwindigkeit 1× | ✓ | ✓ | 0,88 s |
| player | mach vollbild | Vollbild | Vollbild umgeschaltet | ✓ | ✓ | 0,69 s |
| player | vollbild aus | kein Vollbild | Vollbild umgeschaltet | ✓ | ✓ | 0,82 s |
| player | ton an | schon an, nicht stumm schalten | Der Ton ist schon an | ✓ | ✗ | 0,96 s |
| player | mach den ton aus | stumm | Ton umgeschaltet | ✓ | ✗ | 0,82 s |
| player | ton wieder an | hörbar | Ton umgeschaltet | ✓ | ✗ | 0,81 s |
| player | schalt die untertitel ein | an oder ehrlich: keine Spur | Diese Quelle hat keine Untertitelspuren | ✓ | ✓ | 0,72 s |
| player | untertitel aus | aus | Diese Quelle hat keine Untertitelspuren | ✓ | ✓ | 0,64 s |
| player | überspring das intro | springt, merkt vor oder sagt ehrlich keins | Für diese Folge ist kein Intro bekannt | ✓ | ✓ | 0,57 s |
| player | wechsel auf einen anderen hoster | Hoster gewechselt oder ehrlich | Den Hoster gibt es hier nicht. Verfügbar: Doodstream | ✓ | ✓ | 0,86 s |
| player | auf japanisch mit untertiteln | Fassung oder ehrlich | Fassung: Japanisch, Deutsche Untertitel | ✓ | ✓ | 0,81 s |
| player | doch lieber auf deutsch | Korrektur: Deutsch | Fassung: Deutsch | ✓ | ✓ | 0,91 s |
| schnell | pause | beide ausgeführt | Lauter | ✓ | ✓ | 1,49 s |
| player | weiter | läuft | Weiter geht's | ✓ | ✗ | 0,73 s |
| kombi | nächste folge und stell die lautstärke auf vierzig prozent | Folge+1 und 40 % | Nächste Folge. Lautstärke 40 % | ✓ | ✓ | 2,31 s |
| kombi | vorherige folge | zurück | Vorherige Folge | ✓ | ✓ | 0,78 s |
| kombi | spring zwei folgen weiter und überspring das intro | Folge+2, Intro vorgemerkt | Springe 2 Folgen weiter. Staffel 5, Folge 7. Ich überspringe das Intro | ✓ | ✓ | 0,98 s |
| kombi | nein ich meinte nur eine folge weiter | Korrektur: eine zurück (Folge+1 vom Start) | Vorherige Folge | ✓ | ✗ | 0,92 s |
| auskunft | warum ruckelt das | Diagnose aus Messung | Ich sehe kein Problem: 24,0 Bilder/s, 0 % verworfen, 42 s gepuffert, 1 | ✓ | ✓ | 3,69 s |
| player | mach den player zu | Player zu | Player geschlossen | ✓ | ✓ | 0,69 s |

## Behobene Fehler (gefunden mit dieser Matrix bzw. dem Protokoll)

- Erfundene Titelinfos ("Bengus ist ein kleiner, sehr süßer Fisch …") → titel_info aus echten Metadaten, freie Beschreibungen/Empfehlungen werden ersetzt.
- YouTube: Videotitel auf der offenen Seite → Suche dort statt Titelsuche; YouTube-Videoseite zählt als Wiedergabe ("Stopp").
- "Ton wieder an" → nichts (alte Rückfrage sperrte den Grundbefehl; Titelklang hielt es für "Game of Thrones"); Antwort auf Englisch ("an" zählte als Englisch).
- "Ton an" bei hörbarem Ton schaltete stumm → wird nicht mehr umgeschaltet.
- "weiter" (pausiert) → nächste Folge; "Starten" → nächste Folge.
- "nein, ich meinte nur eine Folge weiter" sprang ein drittes Mal.
- "frieren" fand "Frieren – Nach dem Ende der Reise" nicht (Haupttitel zählt jetzt).

## Bekannte Grenzen

- Titelinfos von AniList sind oft englisch.
- Titelinfo mit Suche bei allen Anbietern braucht bis zu 7 s (Netz).
- Nicht E2E geprüft: Watchparty-Steuerung (in ELFIX nur Raum-Code, kein Freundeskonzept; Test bräuchte das echte Relay), Upscaling per Sprache (würde die GPU belasten), Spracheingabe über das Mikrofon (siehe hey-elfix-ki.md: Aufnahmen-Prüfstand).
