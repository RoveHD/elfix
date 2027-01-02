# Changelog

Alle Versionen von ELFIX, neueste zuerst. Die Eintraege stammen aus den
Release-Commits - was dort steht, ist auch tatsaechlich in der Version drin.

## 2.1.37 — 2. Januar 2027

- **Was schauen wir?** Du und ein Freund wischt durch dieselben Karten, am PC und am Handy: nach
  rechts heißt Ja, nach links Nein. Mögt ihr beide denselben Titel, ist es ein Match: gleich zusammen
  schauen oder dafür verabreden. Der Stapel füllt sich aus dem ganzen Katalog von selbst nach. Was
  einer von euch schon kennt, kommt nicht vor, und ein falscher Wisch lässt sich zurücknehmen.
- **Verabreden:** Schlag einem Freund Titel, Folge, Tag und Uhrzeit vor. Sagt er zu, erinnert ELFIX
  euch eine Viertelstunde vorher, und zum Zeitpunkt öffnet sich der gemeinsame Raum von selbst mit
  dieser Folge. Läuft gerade etwas anderes, fragt ELFIX vorher.
- **Benachrichtigungen am Handy:** Chat, Anfragen, Einladungen und Verabredungen kommen auf Wunsch
  auch an, wenn ELFIX zu ist – Freundschaftsanfragen und Verabredungen mit „Annehmen“ direkt darin.
  Zur Wahl stehen „Sofort“ (dafür zeigt Android dauerhaft eine stille Meldung) und „Etwa alle 15
  Minuten“. Ohne deine Zustimmung bleibt es aus. Ist ELFIX zu, öffnet es sich am Handy zum Termin
  nicht von selbst, sondern mit einem Tipp auf die Erinnerung; am PC muss ELFIX dafür offen sein.
- Für diese drei Neuerungen brauchen beide Freunde und das Relay 2.1.37.
- **Handy: Freunde bleiben an.** Nach einem Neustart der App stand dort oft wieder „Freunde
  einschalten“, obwohl alles eingerichtet war.
- **Freunde und Watchparty:** Schaut ein Freund schon mit dir, steht dort „Ihr schaut zusammen“ statt „Mitschauen fragen“ und „Zu mir einladen“. Bisher klappte das nur in Räumen, die über „Mitschauen“ entstanden sind, jetzt in jedem Raum, am PC, Handy und Fernseher.
- **Titelbilder im Freunde-Menü:** Bricht ein Bild beim Laden ab, versucht ELFIX es noch einmal. Klappt auch das nicht, steht dort der Anfangsbuchstabe statt eines kaputten Bildes.
- **Hey ELFIX redet nicht mehr dazwischen.** Nebenbei Gesagtes wie „Das ist geil.“, „ich weiß.“ oder
  „du hast gelogen“ bleibt unbeantwortet. Die KI hatte aus solchen Sätzen auch Befehle gemacht und
  zum Beispiel „Sprache je Serie merken“ umgestellt oder Bleach auf die Watchlist gesetzt – auch das
  passiert nicht mehr. Umgekehrt werden Aufforderungen wie „Erzähl mir einen Witz“ oder „Hilf mir“
  wieder beantwortet; die waren seit 2.1.34 verschluckt worden.
- **Handy und Fernseher: Titelbilder kommen wieder an.** Löscht ein Anbieter ein Bild (zuletzt zum
  Beispiel bei Black Clover), holt ELFIX das heutige von der Seite des Titels. Reißt ein Abruf ab,
  versucht ELFIX es noch einmal, auch wenn das Netz erst später zurück ist.
- **Handy und Fernseher: weniger Ladefehler.** Anbieterseiten und Player laden bei einer kurzen
  Störung von selbst ein zweites Mal. „Erneut versuchen“ öffnet jetzt genau die Seite, die gefehlt
  hat. Vorschläge und Kalender füllen sich von selbst, sobald die Verbindung wieder da ist.

## 2.1.36 — 31. Dezember 2026

- **Keine Anbieterseiten mehr aus Versehen (Handy und Fernseher):** Eine Serie von AniWorld oder S.to öffnet jetzt immer die Folgenliste im Player. Seit dem Umbau der beiden Seiten landete man stattdessen oft auf der Seite des Anbieters. Dorthin führen nur noch die eigenen Knöpfe dafür.
- **Startkarte:** Ohne Verlauf steht dort ein Vorschlag mit Bild und „Ansehen“ statt „Aniworld öffnen“.
- **Diese Woche (Handy):** Kommen mehrere Folgen einer Serie am selben Tag, gibt es dafür nur noch eine Karte.
- **Empfehlungen im Chat:** Am Handy mit Bild, ganzem Titel, „Ansehen“ und „Watchlist“; bisher wurde aus „One Piece (2023)“ nur „One“. Am PC fehlte im Player bei S.to das Bild. Lädt eins gar nicht, steht dort der Anfangsbuchstabe.
- **Freunde-Menü:** Online, Nicht stören und Unsichtbar stehen ganz oben, Meldungen ganz unten. Der Chat hat einen feinen Rahmen.
- **Behoben:** Beim Drüberfahren flackerte die Karte eines Freundes im Player, und Klicks darauf gingen manchmal verloren.

## 2.1.35 — 31. Dezember 2026

- **✕ schließt ELFIX jetzt wirklich.** Bisher blieb dafür die ganze App unsichtbar offen. Jetzt läuft nur noch ein kleiner Dienst weiter, der für den Fernseher hochrechnet – auch nach der Windows-Anmeldung. Schaut der Fernseher gerade über den PC, wartet ELFIX, bis die Folge fertig ist, und geht dann zu. Öffnest du ELFIX wieder, übernimmt es selbst. Mit dem Schalter „Im Hintergrund“ aus bleibt gar nichts offen; die tragbare Fassung bleibt wie bisher im Infobereich.
- **Real-ESRGAN rechnet für den Fernseher alles hoch:** Filme, Serien und Anime. Wer etwas anderes möchte, stellt es in den Einstellungen um.
- **Profile auf Handy und Fernseher:** „Wer schaut?“, Profile anlegen, wechseln und löschen, Gast und PIN. Jedes Profil hat auch dort seine eigene Mediathek, seinen Verlauf und seine Vorschläge, und alles gleicht sich mit deinen anderen Geräten ab. Kinderprofil und Zeitlimit gelten mit; eingerichtet werden sie am Rechner.
- **Freunde auf dem Handy:** Oben rechts in der Kopfzeile. Freundescode teilen oder eingeben, Anfragen, verschlüsselter Chat, Titel empfehlen, auf Folgen reagieren, Vergleich und Wochenrangliste – und zusammen schauen, in beide Richtungen: mitschauen, einladen und die Frage direkt über dem laufenden Film beantworten.
- Räume mit Freunden heißen auch auf dem Handy „Elias & David“ und verschwinden nach dem Abend von selbst.
- **Das ganze Freunde-Menü im Player:** Der Pfeil rechts öffnet jetzt dasselbe Menü wie „Profile & Freunde“ – Anfragen, Freundescode, Wochenrangliste, Erfolge und Einstellungen. Ein Klick auf einen Freund öffnet nur dessen Seite mit Chat, Vergleich und Einstellungen, „Alle Freunde“ führt zurück. Der Film läuft daneben weiter und bleibt bedienbar.
- **Behoben:** Kam im Chat eine Nachricht an, während du geschrieben hast, sprang die Schreibmarke aus dem Feld.
- **Erfolge zählen von allen Geräten:** Was am Handy oder Fernseher läuft, zählt mit. Angezeigt werden sie weiterhin nur am Rechner.
- **Aufgeräumt:** Der Knopf „Anbieter“ oben in der Kopfzeile ist auf Fernseher und Handy weg. Wer die Anbieter auf der Startseite haben möchte: Einstellungen > Startseite > Deine Anbieter.
- **Sicherheit:** Neue Fassungen von ws (Relay) und js-yaml schließen gerade gemeldete Lücken, über die sich ein Relay von außen lahmlegen ließ. Das Relay braucht dafür das Update.

## 2.1.34 — 30. Dezember 2026

- **Behoben:** „Kopieren ging nicht.“ beim Freundescode und beim Freundes-Link. Das Hauptfenster darf selbst nicht in die Zwischenablage schreiben, jetzt erledigt das die App. Derselbe Fehler steckte in „Schlüssel kopieren“ für deine Geräte und im Code für die Handy-Fernbedienung – dort passierte bisher einfach nichts.
- **Bei deinen Freunden** steht von jedem Freund nur noch das Neueste statt des ganzen Verlaufs.
- **Freunde direkt anklicken:** Ein Klick auf die Karte öffnet den Freund, auch in der Wochenrangliste und bei den Neuigkeiten.
- Der Reiter „Freunde“ beginnt jetzt mit deinen Freunden. Freundescode und Schalter stehen darunter, der Code lässt sich ausblenden, und ELFIX merkt sich das.
- **Freundescode:** Groß, klein, mit oder ohne Bindestrich oder gleich der ganze Link – alles geht. Tippfehler, der eigene Code und schon Befreundete zählen nicht mehr zur Sperre „Zu viele Versuche“; die ist außerdem großzügiger und sagt, wie lange sie noch dauert (dafür braucht das Relay das Update).
- **Behoben: Mitschauen.** Nach dem Annehmen lag das Freunde-Fenster über dem Player, und war die Folge gerade pausiert, passierte nichts weiter. Jetzt geht das Fenster zu, und ihr startet zusammen. „Spiel weiter“ per Stimme oder Handy bricht einen gerade beginnenden gemeinsamen Start außerdem nicht mehr ab.
- **Räume mit Freunden sind nur noch vorübergehend.** Sie heißen „Elias & David“ statt nach einem langen Code, stehen nicht mehr in deiner Raumliste und verschwinden etwa anderthalb Minuten, nachdem du den Player geschlossen hast. Übrig gebliebene alte werden aufgeräumt. In der Statistik zählt alles weiter, auch als gemeinsam geschaut.
- **Freunde im Player:** Der Pfeil rechts öffnet deine Freunde – wer da ist, was er schaut, mitschauen, einladen, Anfragen annehmen und schreiben, ohne die Folge zu verlassen.
- **Chat und Vergleich** haben je eine eigene Ansicht. Der Chat zeigt Tage und Uhrzeiten und fasst Nachrichten zusammen; der Vergleich stellt euch mit Balken gegenüber und sortiert die gemeinsamen Serien danach, wer weiter ist.
- **Hey ELFIX wacht seltener von allein auf:** Eine dritte Prüfung hört noch einmal hin, ohne den Namen zu kennen. Gerede, das nicht an ELFIX gerichtet ist, beantwortet es nicht mehr.

## 2.1.33 — 30. Dezember 2026

- **1000 Erfolge statt 260:** 92 Meisterungen mit je zehn Stufen und 80 geheime. Neu sind eigene Meisterungen für 19 Genres, jeden Wochentag, jeden Monat und jede Tageszeit, dazu Staffeln, Filmabende, Binge-Tage, Wochen- und Jahresrekorde, Watchparty-Tage und geheime Erfolge für bestimmte Serien, Feiertage und Uhrzeiten.
- Was du davon schon verdient hast, kommt in einer einzigen Meldung dazu. Bereits Erreichtes bleibt.
- Die Seite ist nach Bereichen aufklappbar und zeigt oben, was du durch Weiterschauen als Nächstes schaffst.
- **Behoben:** Der Rückblick kannte die Genres nur von wenigen Folgen, weil er die Serienseite über die Adresse der einzelnen Folge suchte. Lieblingsgenres und Genrezeiten stimmen jetzt, auch auf der Vergleichskarte für Freunde.

## 2.1.32 — 30. Dezember 2026

- **260 Erfolge mit Meisterstufen:** 39 Meisterungen steigen Stufe für Stufe von Bronze bis Unendlich auf und werden dabei immer schwerer, dazu 24 geheime Erfolge. Jede Stufe gibt Punkte, Punkte geben Level.
- **Einblendung mit Klang:** Freigeschaltetes erscheint unten rechts, auch über dem Film, und stapelt sich. Je höher der Rang, desto voller der Klang; kommen mehrere nacheinander, steigt er. Einblendung, Ton und Lautstärke lassen sich unter Profile & Freunde → Erfolge einstellen.
- Was du mit deinem bisherigen Verlauf schon verdient hast, kommt in einer einzigen Meldung.
- **Behoben:** Die Vergleichskarte für Freunde konnte bei sehr vielen langen Titeln zu groß werden und kam dann nicht an.

## 2.1.31 — 30. Dezember 2026

- **Profile.** Jeder hat ein Hauptprofil (dort liegt alles wie bisher) und kann bis zu sieben weitere anlegen. Jedes hat eigene Watchlist, eigenen Verlauf, eigene Statistik, eigene Vorschläge, eigene Watchparty-Räume, eigenes Aussehen und eine eigene Freundesliste. Anbieter, Ton, Upscaling und Mikrofon gelten für alle. Oben rechts im Kreis oder links unter „Freunde“; beim Wechseln startet ELFIX kurz neu.
- **Profile auf allen PCs.** Mit Geräteschlüssel erscheinen sie verschlüsselt auch auf deinen anderen Rechnern, samt Inhalt. Auf Handy und Fernseher läuft ein Profil, wenn man dort dessen Schlüssel einträgt (Einstellungen → Geräte & TV).
- **„Wer schaut?“ beim Start.** Abschaltbar, nur auf diesem PC. Jedes Profil kann eine PIN haben. Vor der Auswahl öffnet sich nichts, auch nicht per Stimme.
- **Kinderprofil und Zeitlimit.** Ein Kinderprofil öffnet nur Titel bis zur gewählten FSK; YouTube und Titel ohne verlässliche Angabe bleiben zu. AniWorld und s.to schreiben „FSK 0“ oft auch dann, wenn sie nichts wissen – das zählt deshalb nur bei Kinder- und Familientiteln. Dazu höchstens so viele Minuten am Tag oder nur bis zu einer Uhrzeit. PIN und Grenzen sind Familienschutz, keine Verschlüsselung.
- **Gastprofil.** Startet leer und ist nach dem Beenden weg.
- **Profile teilen sich, was sie wollen.** Eigenes Bild (Datei oder Titelbild), Titel samt Fortschritt an ein anderes Profil geben, „Ihr schaut zusammen?“ zählt die Folge bei mehreren. Untertitel, Sprache, Filler und Spoilerschutz merkt sich jedes Profil selbst.
- **Freunde.** Freundescode, Link oder QR-Code tauschen, Anfrage annehmen und sehen, wer da ist. Mit Spitznamen, Favoriten und Hinweis, wenn jemand online kommt. Entfernen und Blockieren gehen auch. Standardmäßig aus: vorher erfährt das Relay nichts. Braucht das aktualisierte Relay.
- **Mitschauen fragen.** Schaut ein Freund etwas, fragst du mit einem Klick; nimmt er an, entsteht der Raum von selbst und ihr schaut im Gleichtakt. Einladen geht genauso ohne vorher angelegten Raum.
- **Du bestimmst, was Freunde sehen.** „Nicht stören“ und „Unsichtbar“, für jeden Freund einzeln, ob er sieht, was du schaust, und einzelne Titel verstecken.
- **Nachrichten, Empfehlungen, Reaktionen.** Ende-zu-Ende verschlüsselt; das Relay behält sie höchstens 30 Tage. Eine Empfehlung kommt mit einem Klick auf die Watchlist. Reaktionen auf eine Folge bleiben verdeckt, bis du sie gesehen hast.
- **Vergleichen.** Wer ist wie weit, Wochen-Rangliste, gemeinsame Genres, „Das passt zu euch beiden“ und 28 Erfolge. Eigener Schalter, ebenfalls verschlüsselt.
- **Hey ELFIX** versteht „wechsle zu Mia“, „lad Ben ein“, „frag Ben, ob ich mitschauen kann“ und „wer ist online?“.
- **Behoben: Der Hochrechner ließ Gigabytes liegen.** Wer ELFIX während einer hochgerechneten Folge beendete, behielt deren Zwischendateien für immer. Sie werden jetzt nach dem Start weggeräumt.
- **Das Relay verliert bei einem Absturz nichts mehr.** Seine Ablage wird erst vollständig daneben geschrieben und dann getauscht, dazu kommt eine tägliche Sicherung. Vorher konnte eine halb geschriebene Datei alle Räume und Gerätestände kosten.
- **Sicherheit:** tar (nur beim Bauen verwendet) auf eine reparierte Fassung angehoben.

## 2.1.30 — 23. Dezember 2026

- **YouTube-Kanäle per Sprache.** „Öffne den Kanal“ nimmt den Kanal des laufenden Videos oder der Suche, „öffne den Kanal Domtendo“ geht von überall, „zeig mir die Shorts von …“ springt in den Reiter und „spiel das neueste Video von …“ startet es. Klingt ein Name nur ungefähr („Tom Tendo“), gewinnt der Kanal, der so klingt und bekannt ist, nicht der wortgleiche mit acht Abonnenten.
- **Das richtige Video.** „Öffne das Video …“ sucht auf der Seite und auf YouTube und startet nur, was wirklich passt; sonst stehen die Suchergebnisse da, und ELFIX sagt es. „Das erste Video“ zählt nach dem Scrollen ab dem, was man sieht.
- **Ganzer YouTube-Player per Sprache.** Lautstärke in Prozent, an eine Stelle springen, Tempo, Qualität, Untertitel, nächstes Video, zurück, scrollen, Abos, Später ansehen, Shorts. Vorher hieß es „Das geht nur im ELFIX-Player“. Während du sprichst, wird auch YouTube leiser.
- **Kanalnamen werden besser verstanden.** Ist YouTube offen, kennt die Spracherkennung die Kanäle auf der Seite, deine Abos und zuletzt geöffnete Kanäle. Gemessen mit 28 künstlich gesprochenen Sätzen: 27 statt 14 wörtlich richtig. Die Liste bleibt auf dem Rechner.
- **Behoben:** Nach „Nintendo“ suchte „Nein, öffne Domtendo“ noch einmal Nintendo; „mach Bleach an, Watchparty“ teilte, bevor die Folge offen war. „Black Clover Staffel 2 Folge 4“ suchte die Folge manchmal beim gerade offenen Titel. Titel aus der Suche enthielten „&#039;“ statt eines Apostrophs.
- **Wann seid ihr durch?** Auf den Karten laufender Serien steht jetzt „Noch 137 Folgen · durch ~17. Apr.“. Gerechnet wird mit den Folgen der letzten fünf Wochen; reine Filler zählen nicht mit, wenn sie übersprungen werden. Bei weniger als fünf Folgen oder nach zwei Wochen Pause steht nichts da. Abschalten: Einstellungen → Aussehen → Karten.
- **Behoben: Wer spät dazukam, hielt die ganze Runde an.** Lud die Folge beim Einsteigen länger als 2,5 Sekunden, pausierten alle, ohne dass jemand etwas gedrückt hatte. Jetzt lädt der Nachzügler in Ruhe und springt dorthin, wo die Runde inzwischen ist.
- **Behoben: Das KI-Bild konnte minutenlang fehlen.** Dauerte ein Sprung im hochgerechneten Bild länger als etwa 0,1 Sekunden, lief es dem Film endlos hinterher und man sah nur das Original.
- **Hey ELFIX als Chat.** Unten rechts auf der Oberfläche sitzt jetzt ein Knopf, der ein Chatfenster ausklappt. Getippte Sätze gehen denselben Weg wie gesprochene, die Antwort steht im Chat und wird nicht vorgelesen; Gesprochenes erscheint dort ebenfalls. Der Verlauf bleibt nur bis zum Beenden. Abschalten: Einstellungen → Hey ELFIX → Chatfenster.
- **Behoben: Nach dem ✕ lief der Ton weiter.** Bleibt ELFIX für den Fernseher im Infobereich, gehen jetzt Player, Mini-Player und Anbieterseiten zu, und das Gerät meldet sich aus der laufenden Runde ab. Vorher war nur pausiert – schaute ein Freund weiter, hörte man es ohne Fenster. Die Runde der anderen läuft dabei weiter, statt mit anzuhalten.
- **YouTube-Watchparty zeigt nur noch, wer wirklich schaut.** Bisher zählte jeder als „dabei“, dessen ELFIX lief, auch ohne offenes Video. Jetzt stehen dort nur die Leute, die dasselbe Video offen haben, und die Leiste verschwindet nach fünf Sekunden; mit der Mausbewegung kommt sie zurück. Braucht das aktualisierte Relay; mit einem älteren steht dort „im Raum“.
- **Behoben: Ein Freund ohne offenes YouTube brach den gemeinsamen Start ab.** Die YouTube-Warteschlange wartete auf jeden im Raum, und seine Absage galt für alle. Aus demselben Grund übersprang in der Runde manchmal niemand die Sponsoren.
- **Behoben: Hakte die Quelle einmal, war das KI-Bild bis zum Ende der Folge weg.** Jetzt setzt der Hochrechner bis zu dreimal neu an, und das Protokoll nennt den Grund.
- **ELFIX-Intro deutlich leiser.** Es war rund 14 dB lauter als übliche Filme und Serien. Steht der Regler auf 0, bleibt es still; vorher lief es dann mit voller Lautstärke.
- **Einstellungen übersichtlicher.** Alle Bereiche stehen links ohne Scrollen, die Übersicht ist nach denselben Gruppen sortiert, „Hey ELFIX“ und „Daten & Updates“ sind viel kürzer, Technisches ist eingeklappt. Die Suche springt direkt zur Einstellung und markiert sie. „Einstellungen exportieren“ in der Seitenleiste speicherte nur das Design und ist weg: Das Design sicherst du unter „Aussehen“, alles zusammen unter „Daten & Updates“.
- **Watchparty speichert nur noch halb so oft.** Jeder Stand der Runde kam doppelt an und schrieb die Mediathek alle fünf Sekunden zweimal; der gleiche Stand wird jetzt übersprungen.
- Abonnieren, Liken und Kommentieren macht ELFIX absichtlich nicht per Sprache.
- **Upscaling „Automatisch“ nimmt jetzt Real-ESRGAN für alles** – Anime mit dem Anime-Modell, Serien und Filme mit dem allgemeinen. AnimeJaNai springt nur noch bei Anime ein, wenn die Grafikkarte für Real-ESRGAN zu langsam ist oder es sich nicht laden lässt. Wer ein Verfahren selbst gewählt hat, behält es.

## 2.1.29 — 22. Dezember 2026

- **„Hey ELFIX“ hört dich auch bei laufendem Film deutlich besser.** Solange jemand spricht, prüft die genaue Erkennung jede Sekunde die letzten Sekunden Ton, statt auf eine Sprechpause zu warten. Gemessen mit 24 echten Headset-Aufnahmen: mit Film im Hintergrund 17–19 von 24 statt 8, leise gesprochen 24 statt 22; in 2:41 Minuten Filmdialog kein Fehlalarm statt einem. Ohne passende Grafikkarte bleibt es beim bisherigen Weg.
- **Längere Befehle werden seltener zerschnitten.** Das Ende richtet sich nach der Stimme, nicht nach dem Filmton. Nach bloßem „Hey ELFIX“ wartet ELFIX bis zu 9 Sekunden auf den Befehl.
- **Fast alle Einstellungen per Sprache.** 89 Einstellungen und 12 Aktionen laufen über dieselben Wege wie die Knöpfe der App; danach liest ELFIX den Wert zurück, bevor es Erfolg meldet. Löschendes fragt nach. Was geht und was getestet ist, steht in `docs/hey-elfix-faehigkeiten.md`.
- **Behoben:** „nimm X aus Weiterschauen raus“ wollte den Titel von der Watchlist nehmen; „merk dir, dass ich …“ schaltete eine Einstellung um; „nach der Folge ist Schluss“ schaltete den Schlafmodus ein; „X nochmal von vorne“ sprang zur vorherigen Folge; eine Suche antwortete „nicht verstanden“, obwohl sie lief; „zu laut“ stellte stumm statt leiser.
- **YouTube:** Selbst angelegte YouTube-Anbieter nutzen die richtige Suchadresse, und „öffne das zweite Video“ zählt Endlos-Mixe nicht mehr mit.
- **Datenschutz:** 2.1.26 bis 2.1.28 schrieben den Wortlaut abgelehnter Weckwort-Prüfungen ins lokale Protokoll – also auch Gesprochenes, das nicht ELFIX galt. Das passiert nicht mehr, und vorhandene Einträge werden beim Start geschwärzt. Wer in der Zwischenzeit einen Fehlerbericht weitergegeben hat, sollte ihn darauf durchsehen.
- **Sicherheit:** plist (nur beim Bauen verwendet) auf eine reparierte Fassung angehoben.

## 2.1.28 — 16. Dezember 2026

2.1.27 ist nie erschienen: die Abhängigkeitsprüfung meldete eine neue Sicherheitslücke in semver (ReDoS, behoben in 7.8.6). 2.1.28 enthält alles von dort und hebt semver an.


- **Hey ELFIX erfindet keine Titel mehr.** Fragen wie „worum geht es in Frieren“ oder „lohnt sich Attack on Titan“ beantwortet ELFIX aus echten Daten (AniList/TMDB) – gibt es einen Titel bei deinen Anbietern nicht, sagt es das ehrlich. Freie Beschreibungen und Empfehlungen des Sprachmodells werden nicht mehr vorgelesen, sondern durch die echten Werkzeuge ersetzt (vorher: „Bengus der Fisch ist ein lustiges Anime mit einem Fisch-Helden“).
- **Geprüft an der echten App.** Ein neuer Prüfstand startet ELFIX mit echter KI und echter Folge und kontrolliert nach jedem Befehl, was wirklich passiert ist: 60 von 60 Fällen (Navigation, Anbieter, Vorschlags-Automat, Watchlist, Auskünfte, Player, kombinierte Befehle, Korrekturen) – die Vorversion schaffte 50. Antwortzeit im Median 0,85 s, ohne spürbare Ruckler.
- **YouTube:** Ein Videotitel bei offenem YouTube wird dort gesucht statt in der Titelsuche; „Stopp“ auf einer YouTube-Videoseite funktioniert.
- **Behoben:** „Ton wieder an“ ging nicht (eine alte Rückfrage blockierte, und der Satz klang für die Titelerkennung wie „Game of Thrones“); „Ton an“ schaltete bei hörbarem Ton stumm; „weiter“ und „Starten“ sprangen zur nächsten Folge; „nein, ich meinte nur eine Folge weiter“ sprang noch einmal; „Frieren“ wurde nicht gefunden; kurze Antworten kamen manchmal auf Englisch.

## 2.1.26 — 15. Dezember 2026

- **Vorschlags-Automat.** „Hey ELFIX, schlag mir was vor“ (oder der Knopf „🎰 Vorschlags-Automat“ auf der Startseite): drei Walzen drehen sich und bleiben auf je einem Vorschlag stehen – mit Bild, Grund („Ähnlich wie Solo Leveling“) und Anbieter. „Nochmal“ dreht neu, ohne Wiederholungen; „Nummer 2“ oder ein Klick öffnet den Titel. Für dich, Anime, Serien oder Filme.
- **„Hey ELFIX“ hört auch, wenn ein Film läuft.** Mit Filmton davor kam das Weckwort in 2 von 29 echten Aufnahmen an, jetzt in 18 – ohne Fehlauslösungen bei reinem Film (0 von 14). „hell fix“ zählt auch mitten im Satz, verhörte Formen prüft die genaue Erkennung über den Klang, und ein Befehl wird auch ohne Sprechpause abgeschlossen.
- **„Ich höre …“ nur, wenn ELFIX wirklich zuhört**, und die Anzeige hängt nicht mehr. Im Vollbild erscheint sie oben über Player und Anbieterseite.
- **Die genaue Erkennung bleibt geladen**, solange das Weckwort zuhört (ihr Neustart dauerte 7–8 s und verschluckte Befehle).
- **Behoben:** „Öffne die Watchlist“ statt „Das habe ich nicht verstanden“ nach dem Öffnen einer Ansicht; Wortfetzen öffnen keine Ansicht mehr; „öffne Bleach und mach Vollbild“ wartet auf den Player; ein zweites „Hey ELFIX“ wird nicht mehr als Befehl verstanden.

## 2.1.25 — 15. Dezember 2026

- **Natürliche Stimme.** „Hey ELFIX“ kann mit Thorsten sprechen, einer neuronalen deutschen Stimme (Piper), die offline auf dem Prozessor läuft: Einstellungen → Hey ELFIX → Antworten → Herunterladen (130 MB). Nach dem einmaligen Laden 0,2–0,9 s je Satz; die Grafikkarte bleibt frei. Unterbrechen mit „Hey ELFIX“ oder „Stopp“ geht wie gewohnt, andere Sprachen spricht weiter eine Windows-Stimme.
- **Die KI redet.** Begrüßung, Smalltalk und Fragen wie „worum geht es in One Piece“ oder „lohnt sich Attack on Titan“ beantwortet sie in ein bis drei Sätzen. Endet die Antwort mit einer Rückfrage, hört ELFIX einmal ohne Weckwort zu.
- **YouTube und die anderen Anbieter per Sprache.** „Öffne YouTube“, „YouTube-Startseite“, „such auf YouTube nach Lofi-Musik“, „geh auf Aniworld“, „mach S.to auf“, auch verhört („Jutjub“, „es to“). Vorher landete das in der Titelsuche (0 von 20 Sätzen richtig, jetzt 20 von 20).
- **Ansichten.** „Öffne den Verlauf“, „zeig mir meinen Rückblick“, „was kommt diese Woche neu“ öffnen die Ansicht statt einer Auskunft.
- **Angefangene Serien gewinnen bei gleichem Klang.** „Bleach öffnen“ kam als „Blitz“ an und öffnete einen nie geschauten Film „Blitz“ aus der Watchlist – jetzt Bleach.
- **Deutsche Fragen mit englischem Titel** werden auf Deutsch beantwortet.
- **KI meidet eine ausgelastete Grafikkarte** (z. B. mit einem Spiel), wenn die andere reicht – der Start dauerte dort 47 s.

## 2.1.24 — 15. Dezember 2026

2.1.23 ist nie erschienen (ein Player-Test zählte das neue Intro-Video als zweiten Abspieler). 2.1.24 enthält alles von dort; das Intro-Video wird zudem erst beim Abspielen geladen.


- **„Hey ELFIX“ versteht echte Stimmen.** Gemessen mit einer echten Stimme über ein Headset: 30 von 30 Befehlen führten genau das Gesagte aus (vorher kam teils Unsinn an, etwa eine Titelsuche nach „mutins fucking stream“). Die genaue Erkennung nutzt jetzt Qwen3-ASR 1.7B (2,5 GB, wählbar; 0.6B bleibt als leichte Wahl) und bekommt die eigenen Titel als Hilfe mit: 3 statt 24 % falsche Wörter, 111 von 116 gesprochenen Titeln richtig.
- **Weckwort mit Zweitprüfung.** Klingt ein Satz für Vosk nur beinahe nach „Hey ELFIX“, hört die genaue Erkennung ihn sich an. Mit echter Stimme 24 von 24 statt 19 von 24, ohne Fehlalarm bei Filmsätzen.
- **Jeder Satz zuerst durch die KI.** Ton aus, lauter, leiser, Pause, weiter und Vollbild funktionieren trotzdem immer, auch mit Füll- und Schimpfwörtern und Verhörern („mute den fucking stream“, „mach den Ton aus“, „viel zu laut“).
- **Angefangene Serien zuerst.** „Öffne Bleach“ führt zu der Folge, an der man steht, auch wenn sie in einer Watchparty geschaut wird. Gesprochene Titel werden über ihren Klang auf die eigene Bibliothek abgebildet („Blitz“ ist Bleach, „das Not“ ist Death Note).
- **Weniger Fehlgriffe der KI.** Den Titel bestimmt das Gesagte. Fassung, Untertitel, Tempo, Hoster, Pause und Abspielen führt ELFIX nur aus, wenn im Satz davon die Rede ist. „Nächste Folge“ wird nicht mehr abgeschnitten.
- **Behoben:** gleichlautende Befehle wurden lange nach einer Antwort als Echo verworfen; Navigation bei offenen Einstellungen landete falsch; auf der Anbieterseite kannte die KI den Titel nicht; ein abgebrochener Download zeigte einen Fehler.
- **ELFIX-Intro.** Vor jeder neuen Folge im ELFIX-Player läuft ein fünf Sekunden langes Logo, während die Folge lädt. „Intro aus“ oben rechts schaltet es ab (wieder an: Einstellungen → Wiedergabe); Klick oder Esc überspringt es einmal. In der Watchparty hält es nichts auf.

## 2.1.22 — 15. Dezember 2026

- **„Hey ELFIX“ mit lokaler KI.** Neben den festen Befehlen versteht der Sprachassistent jetzt freie Sätze, mehrere Anweisungen auf einmal, Korrekturen („nein, den anderen“), Rückfragen, Umgangssprache und Österreichisch – etwa „Spiel die nächste Folge, aber diesmal auf Deutsch“ oder „Spring zwei Folgen weiter und überspring das Intro“. Einfache Befehle laufen weiter sofort ohne KI. Die KI (Qwen 3.5 4B, Apache 2.0) läuft mit llama.cpp auf dem eigenen Rechner, ohne Konto und Kosten, und wird nur auf Knopfdruck geladen (rund 3 GB, mit Prüfsumme, fortsetzbar). Ohne KI bleibt alles wie bisher.
- **Nur echte ELFIX-Funktionen.** Die KI handelt ausschließlich über 26 geprüfte Werkzeuge: Wiedergabe, Folgen und Staffeln, Fassung, Hoster, Untertitel, Tempo, Lautstärke, Intro, Upscaling-Verfahren und -Auflösung, Watchlist, Verlauf, Empfehlungen („etwas wie Black Clover“), Diagnose („warum ruckelt es?“), Ansichten und einige Schalter. Auskünfte kommen aus den eigenen Daten und Messungen, nicht vom Modell. Entfernen von der Watchlist fragt nach.
- **Gesprächsgedächtnis.** „Such Black Clover“ – „Starte Folge 20“ – „Doch lieber auf Englisch“ bezieht sich auf denselben Titel. Vorlieben merkt sich ELFIX nur auf ausdrücklichen Wunsch; zurücksetzbar.
- **Zuhören und Antworten.** Antworten werden mit einer lokalen Windows-Stimme vorgelesen, der Film wird dabei leiser, und „Hey ELFIX“ oder „Stopp“ unterbricht. Die eigene Stimme löst keine Befehle aus. Neu: Gesprächsmodus, Mikrofonwahl, Weckwort-Empfindlichkeit und eine optionale genaue Befehlserkennung (Qwen3-ASR, rund 1 GB, gemessen 16 statt 55 % falsche Wörter). Das Weckwort wird in zwei weiteren gemessenen Schreibweisen erkannt.
- **Leistung.** Gemessen auf einer RTX 3050: Antwort meist 0,9 s. Die KI meidet automatisch die Grafikkarte, auf der hochgerechnet wird; geladen, aber untätig kostet sie das Upscaling nichts. Nach der eingestellten Ruhezeit gibt sie den Speicher frei.
- **Eigene Einstellungsseite „Hey ELFIX“** mit Zustandsanzeige (Zuhören, Verstehen, Verarbeiten, Ausführen, Antworten), Modell, Gerät, Verbrauch und einer Testfunktion zum Tippen. Messwerte stehen in `docs/hey-elfix-ki.md`.

## 2.1.21 — 14. Dezember 2026

- **KI-Bild wieder sichtbar.** In 2.1.20 lag das stumme AnimeJaNai-/Real-ESRGAN-Video hinter dem weiterhin sichtbaren Original. Es liegt jetzt davor; Originalton, Zeitachse und Watchparty bleiben erhalten. Ein Chromium-Bildtest prueft den sichtbaren Wechsel zwischen verschiedenfarbiger Original- und KI-Quelle.

## 2.1.20 — 14. Dezember 2026

- **Upscaling im Player.** Originalvideo, Ton, Position und Watchparty laufen beim Ein- und Ausschalten weiter. Das KI-Bild wird stumm zugeschaltet. Bereits geladene Bilder und dieselbe Hochrechner-Sitzung bleiben beim Umschalten erhalten.
- **Gemeinsamer Medieneingang.** Der Hochrechner verwendet die aufgelöste Quelle und die Browsersitzung des Players. Cookies, Referer, Weiterleitungen und Byte-Bereiche bleiben beim Lesen erhalten. HLS, direkte Videodateien und ungeschütztes DASH werden unterstützt. Der lokale Eingang puffert progressive Dateien nicht zusätzlich.
- **Formate und Qualität.** Fehlende Metadaten werden vor dem Start gemessen. Eine ausdrücklich gewählte HLS-Qualität wird an den Hochrechner übergeben. Die formatabhängigen Grenzen und tatsächlich getesteten Hoster sind in `docs/formatpruefung.md` und `docs/hoster-kompatibilitaet.md` dokumentiert.

## 2.1.19 — 13. Dezember 2026

- **Doodstream-Quellensuche.** Nach der Weiterleitung auf die bestätigte Doodstream-Hauptseite bekommt der Player ein eigenes Zeitfenster zum Laden. Werbung verlängert es nicht. Damit bricht die Suche bei langsamen Antworten nicht mehr vorzeitig ab, etwa bei Black Clover Folge 175 auf Deutsch, wo Doodstream die einzige deutsche Quelle ist.
- **AnimeJaNai mit Videodateien.** Hat der Player schon eine Doodstream-Videodatei, übernimmt der Hochrechner genau diese Datei, statt beim Anbieter erneut zu suchen. Bisher gab ELFIX nur HLS-Playlists weiter, und es hieß „AnimeJaNai nicht verfügbar“.

## 2.1.18 — 13. Dezember 2026

- **Quellensuche.** ELFIX öffnet die einmaligen Links für Doodstream, Filemoon und Byse direkt im eingebetteten Player. Bei Filemoon und Byse kann eine manuelle Bestätigung nötig sein. Ein langsamer Hoster allein öffnet dabei kein zusätzliches Bestätigungsfenster.
- **Upscaling.** Der Desktop übernimmt die gewählte HLS-Quelle. Beim Vorrechnen berücksichtigt er die Fassung und unterscheidet deutschen Ton von deutschen Untertiteln. Abgebrochene lokale Abrufe der Spulvorschau geben ihre Verbindung frei.
- **Bildqualität.** Fehlt die Auflösung in der Playlist, liest ELFIX sie nach Möglichkeit aus dem Video. Bei einer einzelnen Qualität zeigt der Player die Quellauflösung kompakt an.
- **Watchparty.** Nach einer abgebrochenen Wiederverbindung verschwindet die alte Teilnehmeranzeige zur Quellensuche.
- **Watchlist.** Der Zähler berücksichtigt nur sichtbare Watchlist-Einträge. Veraltete Staffelhinweise werden beim Laden entfernt.

## 2.1.16 — 13. Dezember 2026

- **Spulen mit Upscaling hängt nicht mehr.** Bricht der Player einen Abruf beim Hochrechner ab, etwa beim Springen, Zurückspulen oder Schließen, wird die Verbindung jetzt wirklich beendet. Bisher blieb sie offen. Nach wenigen Sprüngen waren alle sechs Verbindungen zum Hochrechner belegt, und das Video blieb stehen („Die Zeitachse der Playlist konnte nicht gelesen werden“). Dasselbe ließ auch den Start in der Watchparty scheitern („Watchparty konnte nicht vorbereitet werden“).
- **Folgenwechsel.** Wird eine Folge geschlossen, beantwortet der Hochrechner ihre noch wartenden Abrufe sofort.
- **Anime auf S.to.** Die Automatik erkennt Anime wie Naruto jetzt auch auf S.to unter `/serie/` und wählt dann AnimeJaNai statt Real-ESRGAN. Voraussetzung ist ein exakt bestätigter, gleichnamiger AniWorld-Eintrag mit passendem Jahr bzw. passender IMDb-Nummer.
- **SD → HD in der Automatik.** Bei SD-Anime bis 576p und 25 FPS prüft die Automatik vor dem Start die zweistufige Kette mit einer kurzen Leistungsmessung, die je Grafikkarte und Bildgröße gespeichert wird. Neue Einstellung „SD-Anime“: nach Kompression oder SD → HD bevorzugen.
- **Zwei NVIDIA-Karten.** Bei passenden H.264-Quellen dekodiert die zweite Karte das Video, die erste rechnet hoch. Die Anzeige über der Zeitleiste nennt die Dekodierkarte beim Überfahren mit der Maus.

## 2.1.15 — 13. Dezember 2026

- **Upscaling umschalten.** Der Desktop-Player hält bereits gepufferte Originalstücke mit Bild und Ton zusammen mit der hochgerechneten Fassung lokal bereit. So kann er auch in der Watchparty ohne erneuten Hosterabruf auf gespeicherte Abschnitte zurückschalten. Beim Quellenwechsel wird der Sitzungsspeicher freigegeben.
- **Kürzere Fortschrittsanzeige.** Über der Zeitleiste stehen der hochgerechnete Bereich und die geschätzte Restzeit. Modell, Grafikkarte, Bildrate und Pufferstand erscheinen beim Überfahren mit der Maus.

## 2.1.14 — 13. Dezember 2026

- **Ladezeit im Player.** Beim Vorbereiten und Puffern zeigt ELFIX die bisherige Wartezeit. Über der Zeitleiste steht eine geschätzte Restzeit für die gesamte Folge, sobald die nötigen Messwerte vorliegen.
- **Automatisches Upscaling.** Die Automatik wartet beim Start bis zu 45 Sekunden auf die Modellvorbereitung. Eine TLS-Warnung beim Auslesen des Videos verwirft die erkannte Bildrate nicht mehr.
- **Doodstream.** Der Direktplayer erkennt die Weiterleitung desselben Videos und kann bestätigte Videoadressen ohne Dateiendung übernehmen. Das hilft auch bei der Quellensuche in der Watchparty.

## 2.1.13 — 12. Dezember 2026

- **Watchparty und Doodstream.** Der Direktplayer prüft die angeforderte Doodstream-Einbettung wie die Anbieterseite. Bei einem blockierten Hoster endet die Suche dort schneller. Alternativen bleiben in der gewählten Sprachfassung.
- **Automatisches Upscaling.** Die Desktop-App bereitet die Modelle im Hintergrund vor. Bei Anime bevorzugt sie AnimeJaNai V3.1 Sharp Balanced, wenn die lokale Leistungsmessung genug Reserve zeigt. Für Realfilme und Serien nutzt sie Real-ESRGAN. Die Wahl bleibt während der Wiedergabe fest.
- **SD → HD für Anime.** In den Bildqualitätseinstellungen ist die zweistufige Verarbeitung für passende SD-Quellen wählbar. Der Player zeigt Modell, GPU, Auflösungen und Renderfortschritt.
- **Pausieren und Vorladen.** Der Desktop-Player hält die vorgerechnete Folge auch bei längerer Pause. Im Automatikmodus kann er die nächste Folge vorbereiten, sobald der Encoder fertig ist und genügend Platz frei ist.
- **Stabilität.** ELFIX meldet Speicherplatzprobleme und behandelt das Schließen noch nicht verbundener Watchparty-Verbindungen.

## 2.1.12 — 11. Dezember 2026

Der erste Build für 2.1.11 wurde vor der Veröffentlichung wegen einer Layout-Prüfung abgebrochen.

- **Upscaler im Bildvergleich.** Unter Einstellungen → Bildqualität lassen sich Original, AnimeJaNai, Real-ESRGAN, Anime4K, FSR 1 und RTX Video direkt vergleichen. Die vorberechneten Anime- und Realfilm-Standbilder gibt es aus 420p-, 720p- und 1080p-Quellen. Eine verschiebbare Trennlinie und die 2×-Lupe zeigen Details.
- **Wofür die Verfahren gedacht sind.** Das Player-Menü und die Bildqualitätseinstellungen nennen den Einsatz und die typische GPU-Last.
- **Richtige Methodenanzeige.** Nach der Übernahme eines hochgerechneten Streams bleibt die bestätigte Auswahl im Player-Menü sichtbar.
- **PC-Upscaling für Serien am Fernseher.** Android TV fragt bei unterstützten S.to-Folgen auch für Realserien den gekoppelten PC an. Auf einer geeigneten NVIDIA-Karte skaliert Real-ESRGAN Allgemein das Bild für den Fernseher. Dafür brauchen PC und Fernseher dieses Update.

## 2.1.10 — 11. Dezember 2026

2.1.9 ist nie erschienen: Der Release-Build scheiterte an zwei Testprüfungen,
die unter Windows-Zeilenenden (CRLF) falsch suchten. Inhalt wie geplant für 2.1.9:


- **AnimeJaNai bricht beim Einstieg mitten in die Folge nicht mehr ab.** Seit
  2.1.8 scheiterte die Kette, sobald die Startstelle nicht genau auf einer
  Stückgrenze der Quelle lag – in der Watchparty bei jedem Abgleich. Dann kam
  „AnimeJaNai nicht verfügbar“, Play wurde immer wieder pausiert und die
  Vorbereitung scheiterte mit „Video nicht rechtzeitig bereit“.
- **Die Stelle stimmt sekundengenau.** VOEs Liste nennt für das Bild falsche
  Stücklängen (Stück 27 beginnt bei 328 statt 324 s). Der Einstieg richtet sich
  jetzt nach den Zeitstempeln im Stück selbst; geprüft mit Bildvergleich.
- **Abgleich der Runde behält das Vorgerechnete.** Springt die Runde innerhalb
  derselben Folge, bleibt die laufende Hochrechner-Sitzung; schon Gerechnetes
  kommt sofort.
- **Upscaling in der Watchparty jederzeit umschalten.** An, aus oder andere
  Methode gilt sofort: die Runde hält an der Stelle an, die anderen warten, bis
  das neue Bild steht, dann geht es gemeinsam weiter. Bisher galt es erst ab
  der nächsten Folge.
- **Methoden-Menü erklärt sich.** Jeder Eintrag nennt, wofür er gedacht ist,
  die Qualität und wie viel Leistung er braucht.
- „Hochgerechnet …“ steht über der Zeitleiste statt darunter.

## 2.1.8 — 11. Dezember 2026

- **Hochrechner ohne Stocken.** Die AnimeJaNai- und Real-ESRGAN-Kette blieb
  an jeder Stückgrenze der Quelle stehen und startete nach 8 Sekunden neu –
  im Player Ruckler und Sprünge. Ursache: Verbindungen von ffmpeg wurden auf
  dem Rechner sporadisch abgebrochen (gemessen 6 von 20, auch auf
  127.0.0.1). Jetzt lädt ELFIX die Stücke von Bild und Ton selbst
  vollständig vor und gibt sie ffmpeg über Windows-Pipes. An einer echten
  Folge: keine Neustarts mehr, ein 4-Sekunden-Stück in 1–3 Sekunden. Die
  Anime4K-Kette für den Fernseher liest wie bis 2.1.6 direkt vom Hoster.
- **Kein „Zeitachse der Playlist konnte nicht gelesen werden“ beim Start.**
  Eine überholte Anfrage an den Hochrechner fällt nicht mehr auf die
  Originalquelle zurück, die dann neben dem Hochrechner hing.
- **„Automatisch“ ohne Wartezeit.** Fehlen ffmpeg oder die Modelle noch,
  lädt ELFIX sie erst beim ersten Folgenstart im Hintergrund, und diese
  Folge rechnet der Player selbst; auf einen noch startenden Hochrechner
  wartet er höchstens 15 Sekunden. Vorher blieb der Player dabei leer.
- **„Hey ELFIX“ als Assistent.** Versteht Befehle in Deutsch, Englisch,
  Französisch, Spanisch und Italienisch: Serie öffnen, Folge und Staffel
  wählen, Wiedergabe steuern, Intro überspringen, Upscaling schalten; bei
  Unklarem fragt er nach. Die Erkennung mit echtem Mikrofon und in den
  Sprachen außer Deutsch ist noch nicht im Alltag erprobt.

## 2.1.7 — 10. Dezember 2026

- **Ton beim Hochrechnen.** AnimeJaNai und Real-ESRGAN behalten separate Tonspuren der HLS-Quelle. Zwei echte 4K-Proben liefen im ELFIX-Player mit messbarem Ton.
- **Upscaling im Player.** Der Player zeigt das ladende Verfahren, die aktive Methode und bei Bedarf das Ersatzverfahren. Ausschalten während des Ladens verhindert, dass eine späte Antwort Upscaling wieder einschaltet.
- **Fortschritt an der Zeitleiste.** Türkis markiert den bereits hochgerechneten Abschnitt. Der Text nennt den zugehörigen Zeitbereich.
- **Automatische Wahl.** „Automatisch“ verwendet AnimeJaNai bei Anime und Real-ESRGAN bei Filmen und Serien. Falls nötig, springt Anime4K, RTX Video oder FSR 1 ein. Feste Einstellungen bleiben auswählbar.

## 2.1.6 — 10. Dezember 2026

- **Real-ESRGAN als neue Upscaling-Methode.** Der Hochrechner am PC rechnet
  mit Real-ESRGAN (xinntao, BSD-3) – bei Anime mit dem Anime-Modell, bei
  Serien und Filmen mit dem allgemeinen, als Alternative zu RTX Video. Die
  beiden Modelle (zusammen 3,7 MB) lädt ELFIX beim ersten Mal mit Prüfsumme
  nach und misst die Karte; dafür braucht es die AnimeJaNai-Laufzeit. Schafft
  die Karte das allgemeine Modell nicht sicher in Echtzeit, rechnet sie das
  schnellere Anime-Modell; geht beides nicht, rechnet der Player selbst wie
  bei „Automatisch“. Eine echte Folge im Player ist damit noch nicht
  abgespielt worden, nur die Kette mit einem Testvideo.
- **Folgenstart wartet auf AnimeJaNai.** Allein wie in der Watchparty lädt
  der Player am Folgenanfang direkt AnimeJaNai, ohne Anime4K vorweg. In 2.1.5
  blieb eine Runde ohne vorgerechnete Folge ganz bei Anime4K.
- **Methode oben im Player wählbar.** Die Leiste zeigt Filler, Upscaling,
  Methode und Auflösung nebeneinander; in schmalen Fenstern brechen die
  Knöpfe um, „Schließen“ bleibt daneben.
- **Längere Startfrist für ladende Teilnehmer.** Meldet ein Gerät „lädt das
  Video“, wartet ein gemeinsamer Start einmalig bis zu 30 Sekunden statt 5.
  Wer gar nichts meldet, hält die Runde weiter nur 5 Sekunden auf. Wirkt erst
  mit dem Relay aus dieser Version.
- **Ton nach dem Umschalten auf AnimeJaNai.** Nach der Übernahme des
  hochgerechneten Stroms wird die Tonausgabe ausdrücklich fortgesetzt und ihr
  Zustand protokolliert. Die Ursache des gemeldeten fehlenden Tons ist damit
  nicht belegt behoben.

## 2.1.5 — 10. Dezember 2026

- **Gemeinsamer Filler-Schalter im Player.** Neben Upscaling kann jedes
  Mitglied für den aktuellen Raum „Filler überspringen“ ein- oder ausschalten.
  Die Runde verwendet beim Weitergehen dasselbe Ziel; persönliche Einstellungen
  anderer Geräte entscheiden nicht mehr über den gemeinsamen Filler-Sprung.
  Eine manuell ausgewählte Folge bleibt weiterhin erreichbar.
  Der gemeinsame Schalter benötigt auch das Relay aus dieser Version;
  bei älteren Relays bleibt er ausgeblendet.
- **AnimeJaNai gleichmäßiger vorbereiten.** Nach 24 Sekunden Anlauf liest
  der Hochrechner die Quelle mit 1,5-facher Echtzeit statt ungebremst in
  Schüben. Der Vorrat wächst weiter, während die Last gleichmäßiger verteilt
  werden soll. Ob die sichtbaren Aussetzer damit verschwinden, muss die
  Wiedergabe einer echten Folge zeigen.
- **Watchparty startet ohne Wartezeit auf den Hochrechner.** Ist die Folge
  noch nicht vorbereitet, spielt der PC sofort mit Anime4K. Die nächste Folge
  wird trotzdem für AnimeJaNai vorbereitet. So blockiert der Hochrechner nicht
  mehr den gemeinsamen Start mit „Video nicht rechtzeitig bereit“.
- **Bildmessung erweitert.** Das Protokoll erfasst jetzt auch gezeichnete und
  ausgelassene Bilder der Linien-/FSR-Leinwand. Die Videostatistik allein
  konnte trotz sichtbarer Aussetzer null verworfene Bilder melden.
- **Rücksprünge beim Übergang protokollieren.** Ein unerwarteter Rücksprung
  während laufender Wiedergabe wird mit Ausgangsstelle, Ziel und
  Übergangsphase erfasst. Die Ursache des gemeldeten Rücksprungs ist damit
  noch nicht behoben.
- **Ruhigerer Watchparty-Abgleich.** Unveränderte Raumoperationen lösen keinen
  erneuten Beitritt und keinen Neustart der Raumbarriere mehr aus.
- Die Raumübersicht wird nur bei Änderungen protokolliert. Die unnötige
  Updater-Warnung zum nicht verwendeten Web-Installer entfällt.

## 2.1.4 — 9. Dezember 2026

- **Intro-Knopf an der richtigen Stelle.**
  - Widersprechen sich zwei Quellen für Skip-Zeiten, gewinnt jetzt die besser
    belegte, nicht einfach die erste. Bei Bleach Staffel 8 Folge 9 stand das
    Intro vier Minuten zu spät: AniSkip hatte genau einen falschen Eintrag,
    IntroDB die richtige Stelle von zwei Leuten. Jetzt gewinnt IntroDB, und
    der vorher verdrängte Rückblick ist wieder da.
  - Bereits gespeicherte Skip-Zeiten werden einmal neu geholt.
  - Gilt auch auf Handy und Fernseher.
- **Mehr Vorrat im PC-Player.**
  - Der Player lädt bis zu drei Minuten voraus statt einer. Bei AnimeJaNai
    war bisher schon nach gut 30 Sekunden Schluss, weil der Puffer nach
    Größe begrenzt war.
- **Messung im Protokoll.**
  - Der Player schreibt mit, wie viele Bilder er gezeigt und verworfen hat
    und wie weit er vorausgeladen hat – sofort, wenn Bilder fehlen, sonst
    einmal pro Minute. Damit lässt sich Ruckeln mit AnimeJaNai belegen statt
    raten.

## 2.1.3 — 9. Dezember 2026

(2.1.2 ist nie erschienen: der Windows-Build scheiterte an einem Watchparty-Test,
der Inhalt steckt vollständig in 2.1.3.)

- **Watchparty mit AnimeJaNai: kein Zurückspringen auf 0 mehr.**
  - In einer Runde wartet der Player vor dem Start ein paar Sekunden auf den
    Hochrechner. In dieser Zeit meldete er der Runde „pausiert bei 0“. War
    der PC Host, wurden alle anderen auf 0 gezogen und angehalten – das
    Ruckeln, die übersprungenen Bilder und das „zurück auf 0“.
  - Jetzt nennt der Player beim Laden die Stelle, an der er gleich steht,
    statt 0 – im Lebenszeichen an die Runde genauso wie bei Play oder Pause.
- **Hochrechner startet zuverlässiger.**
  - War sein Port beim Start noch von der vorigen ELFIX-Instanz belegt,
    blieb der Hochrechner bis zum nächsten Neustart aus (am 8.12. gut zwei
    Stunden ohne Hochrechnen für den Fernseher). Jetzt versucht er es nach
    5, 15 und 30 Sekunden und danach jede Minute erneut.
  - Ein belegter Suchport ließ den Start bisher für immer hängen, der Player
    wartete endlos auf „AnimeJaNai startet“. Jetzt ist das ein normaler
    Startfehler mit neuem Versuch.
- **AnimeJaNai im PC-Player blendet weich über.**
  - Der Wechsel von Anime4K zu AnimeJaNai (und zurück) blendet in einer
    halben Sekunde über, die dunklen Linien sind von Anfang an dabei. Vorher
    änderte sich das Bild zweimal.
  - Verpasst der Player den Übergang, rückt AnimeJaNai in derselben Sitzung
    nach, statt neue Sitzungen zu starten.
  - „4K“ bleibt 4K, auch auf einem 1440p-Bildschirm („4K SSAA“: hochgerechnet
    und vom Bildschirm wieder heruntergerechnet, wirkt feiner).
- **Einstellungen aufgeräumt.**
  - Die Karten fließen in Spalten ohne Lücken und nutzen breite Fenster mit
    bis zu drei Spalten. Seiten mit wenigen Karten bleiben schmaler.
  - Lange Titel in der Seitenleiste (etwa „Mitteilungen & Sprache“) brechen
    sauber um, statt über den Untertitel zu laufen.
- **„Gelernte Intros“ entfernt** – am PC, auf dem Handy und auf dem Fernseher.
  Die Knöpfe für Intro, Rückblick und Abspann kommen nur noch aus AniSkip,
  IntroDB und Co. Die alten gelernten Daten werden beim Start gelöscht;
  ältere Sicherungen lassen sich weiter einlesen.

## 2.1.1 — 9. Dezember 2026

- **Handy und Fernseher: Titel im Player gut lesbar.**
  - Oben steht groß die Serie, darunter in einer eigenen Zeile Staffel und
    Folge. Vorher klemmte alles in einer kleinen Zeile, mit breiten Lücken
    und abgeschnittener Folge.
  - Leichter Schatten hinter der Schrift, damit sie auch auf hellem Bild
    lesbar bleibt.
- **Statistik auf Handy und Fernseher entlastet.**
  - Im Speicher liegen nur noch die Sitzungen der letzten 60 Tage. Ältere
    stehen in einem schlanken Archiv, das nur Statistik und Rückblick lesen.
    Die Zahlen bleiben gleich; das volle Archiv ist der PC.
  - Der Geräteabgleich schickt nur noch frische Sitzungen statt jedes Mal
    der ganzen Geschichte. Sitzungen mit null Sekunden fallen im Archiv weg.
  - Vorher wuchs die Statistik um gut 3 MB im Jahr und lag ganz im
    Speicher, auf dem Fire TV Stick mit ein Grund für den Absturz.

## 2.1.0 — 9. Dezember 2026

- **AnimeJaNai ohne Warten im PC-Player.**
  - Die Folge startet sofort mit Anime4K (gemessen 4,4 s bis zum Bild).
    Sobald AnimeJaNai bereitsteht, wechselt das Bild an derselben Stelle,
    ohne Standbild, Sprung oder Ladekreis. Vorher stand das Bild 10 bis 15
    Sekunden.
  - Ausschalten genauso: Das AnimeJaNai-Bild läuft weiter, bis das Original
    steht. Auch schnelles Hin- und Herschalten mitten im Wechsel bleibt
    nahtlos.
- **Nächste Folge vorgerechnet:** Zwei Minuten vor Schluss rechnet der PC
  schon die nächste Folge. Sie beginnt nach rund einer Sekunde, direkt in
  AnimeJaNai. Das gilt auch in einer Watchparty, wo beim Folgenwechsel sonst
  die ganze Runde auf den Hochrechner wartete.
- **Fernseher ohne Anime4K vom PC** (eine Grafikkarte ohne Resizable BAR):
  Ist AnimeJaNai schon installiert, bekommt er AnimeJaNai Performance mit
  dunklen Linien statt nichts.
- **Zielauflösung nie über dem Monitor:** 4K gilt nur auf einem 4K-Monitor.
  Auf 1440p rechnet ELFIX auch bei der Wahl „4K“ nur 1440p und spart so
  Rechenzeit.
- **Fernseher:**
  - Absturz behoben: Beim 4K-Strom vom PC durfte der Player rund 170 MB
    puffern, auf dem Fire TV Stick fast der ganze Speicher. Jetzt höchstens
    gut ein Drittel. Die Statistik schreibt ihre Datei stückweise, und ein
    fehlgeschlagenes Sichern beendet die App nicht mehr.
  - „Intro überspringen · OK“ bleibt nicht mehr stehen. Auf dem langsamen
    Stick kamen die Antworten, ob der Knopf bleiben soll, zu spät und wurden
    verworfen.
  - Die Player-Leiste blendet sich auch aus, wenn der Moment dafür gerade in
    ein Nachladen fiel.
- **Fortschritt:**
  - Vor dem Anspringen der gemerkten Stelle wurde kurz „0 %“ gespeichert.
    Wer den Player genau dann schloss, fand Weiterschauen bei 0.
  - Die geschaute Zeit bleibt beim Umschalten von AnimeJaNai erhalten.
  - „Nächste Folge“, Folgentitel und Intro-Marke gehen bei einem
    Quellwechsel in derselben Folge nicht mehr verloren.

## 2.0.99 — 8. Dezember 2026

- **AnimeJaNai nur, wo die Grafikkarte es schafft.**
  - Beim Einrichten misst ELFIX, wie schnell AnimeJaNai auf dieser Karte
    rechnet (1080p-Testbild, beide Stufen). Eine Stufe gilt erst ab 30 Bildern
    je Sekunde.
  - Ist Balanced zu langsam, rechnet Performance; reicht auch das nicht,
    übernimmt Anime4K. Die Einstellung sagt, warum.
  - Läuft beim Messen gerade ein Spiel, misst ELFIX später nach und behält
    den besseren Wert.
- **Dunkle Linien ohne die zweite Grafikkarte.**
  - Bisher brauchten die Linien einen kleinen Speicherbereich der Karte, der
    auf der Karte am Bildschirm oft voll ist. Dann liefen sie auf der zweiten
    Karte und der Strom ruckelte; mit nur einer Karte gab es gar keine.
  - Im PC-Player zeichnet der Player die Linien jetzt selbst auf der Karte,
    die das Video zeigt. Für den Fernseher rechnet sie der Prozessor, das
    Kodieren macht dieselbe Karte wie AnimeJaNai.
  - Der Hochrechner startet jetzt auch, wenn dieser Speicherbereich auf allen
    Karten voll ist. Dann gibt es dort nur kein Anime4K vom PC.
- **AnimeJaNai mitten in der Folge aus- und einschalten:**
  - Einschalten startet den Hochrechner nur noch einmal und genau an der
    aktuellen Stelle. Vorher waren es zwei Starts ab dem Folgenanfang, bis zum
    Bild rund 25 Sekunden.
- **Stufe und dunkle Linien direkt unter Bildqualität**, sobald AnimeJaNai
  gewählt ist. Sie gelten für Player und Fernseher gemeinsam.

## 2.0.98 — 8. Dezember 2026

- **AnimeJaNai jetzt auch im Player am PC.**
  - Einstellungen › Bildqualität › Verfahren hat die neue Wahl „AnimeJaNai
    V3.1 (Anime, NVIDIA)“.
  - Der Hochrechner des PCs rechnet die Folge vor, der Player spielt das
    fertige Bild in Monitorgröße (z. B. 1440p oder 4K). Stufe und dunkle
    Linien kommen aus Geräte & TV › Hochrechner.
  - Dafür braucht es keinen Fernseher und keinen Geräteabgleich, und Windows
    fragt nicht nach der Firewall. Der Strom ist nur vom eigenen PC aus
    erreichbar und mit einem eigenen Schlüssel je Start geschützt.
  - Gemessen: Bild nach rund 10 Sekunden, nach dem Spulen nach rund 6.
    Zeit, Fortschritt und Watchparty bleiben wie bei der Originalquelle.
  - Ohne Anime nimmt der Player RTX Video oder FSR. Klappt AnimeJaNai nicht
    oder bricht der Strom ab, läuft die Folge an derselben Stelle mit
    Anime4K weiter.

## 2.0.97 — 8. Dezember 2026

- **Hochrechner: AnimeJaNai V3.1 als Alternative zu Anime4K.**
  - Unter Geräte & TV › Hochrechner gibt es jetzt die Wahl „Verfahren“:
    Anime4K, AnimeJaNai V3.1 Balanced oder AnimeJaNai V3.1 Performance.
  - AnimeJaNai ist ein KI-Modell: Es rechnet das Bild hoch und entfernt dabei
    Blockartefakte und Rauschen der Komprimierung. Es braucht eine NVIDIA-Karte
    ab RTX 30, TensorRT ist nicht nötig.
  - Beim ersten Wählen lädt ELFIX Rechenprogramm und Modelle (ca. 185 MB) vom
    AnimeJaNai-Entwickler auf GitHub, prüft die Prüfsumme und macht einen
    Probelauf. Geht es nicht, rechnet weiter Anime4K, und die Einstellung sagt,
    warum.
- **Dunkle Linien wie Anime4K, auch mit AnimeJaNai** (von Haus aus an):
  - Nach AnimeJaNai dunkelt ein eigener Schritt nur die Linien ab. Der Rest
    des Bildes bleibt sauber.
  - Gemessen auf einer RTX 4070, 1080p auf 4K: Balanced mit dunklen Linien
    schafft rund die 1,4-fache Echtzeit, Performance die 2,1-fache.
  - Im Probelauf wie am Fernseher: 50 Stücke ohne Abbruch, das Bild stand nie.
- **Fernseher:** Die Zeile unter dem Titel nennt das Verfahren des PCs, etwa
  „AnimeJaNai V3.1 Balanced + dunkle Linien vom PC“.

## 2.0.96 — 8. Dezember 2026

- **Anime4K vom PC hält die ganze Folge durch:**
  - Bisher brach der Strom nach 8 bis 36 Sekunden ab. ffmpeg blieb am PC stumm
    auf einer toten Verbindung zum Hoster hängen, ohne Meldung und ohne
    Rechenlast, und der Fernseher wartete vergeblich.
  - Jetzt bricht ffmpeg eine Verbindung ab, die 6 Sekunden nichts liefert,
    und lädt das Stück neu.
  - Steht ffmpeg trotzdem 8 Sekunden still, startet ELFIX ihn genau ab dem
    Stück neu, auf das der Fernseher wartet.
  - Geprüft mit einer ganzen Folge im Echtzeit-Takt.
- **Fernseher: PC aus, Folge läuft weiter.**
  - Fällt der PC während Anime4K weg (ausgeschaltet, Netz weg), spielt der
    Fernseher an derselben Stelle selbst weiter, statt mit „Diese Quelle
    spielt nicht“ stehen zu bleiben.
  - Am Fire TV gemessen: rund 6 Sekunden Stillstand, danach geht es weiter,
    auf schwachen Geräten im Originalbild.
- **Hochrechner: zweite Grafikkarte als Ausweg.** Bekommt libplacebo auf der
  Grafikkarte keinen Speicher (VK_ERROR_OUT_OF_DEVICE_MEMORY im kleinen
  gemeinsamen Bereich, den viele Programme teilen), rechnet ELFIX auf einer
  anderen Karte weiter, sofern eine da ist.
- **Neue Einstellungsseite „Ton“** für den ELFIX-Player:
  - **Lautstärke angleichen** (von Haus aus an): leise und laute Folgen
    klingen gleich laut.
  - **Nachtmodus:** dämpft laute Stellen, hebt leise Stimmen an.
  - **Lautstärke beim Start** und **Ton-Boost** bis 200 %, mit Begrenzer
    gegen Übersteuern.
  - **Ausgabegerät:** Kopfhörer, Boxen oder Fernseher statt des
    Windows-Standards.
  - Von dort aus erreichbar: die Klick-Töne und das Sprachchat-Mikrofon.
- **Einstellungen nutzen die Breite:** Auf breiten Bildschirmen stehen die
  Gruppen in zwei Spalten.
- **Eingeklappte Seitenleiste:** Im Dezember ragten der Rückblick-Eintrag und
  die Markierung von „Startseite“ über den Rand; die Jahreszahl ist dort jetzt
  ein Punkt.

## 2.0.95 — 8. Dezember 2026

Enthält alles aus 2.0.94 – die Fassung wurde nie veröffentlicht, weil acht
Prüfungen am Build-Server scheiterten. Dazu:

- Freie Seiten wie Google mit eingeschaltetem Werbeblocker: Pop-ups, die die
  Filterlisten als Werbung kennen, bleiben gesperrt; alle anderen Links öffnen
  im selben Tab.
- Das Fenster kommt aus dem Infobereich über denselben Weg zurück wie beim
  Start (Updatetor), statt an ihm vorbei.
- Einstellungen: Die Hinweise zum Zwischenspeicher und zum Autoplay nennen
  wieder, was bleibt.

## 2.0.94 — 8. Dezember 2026

- **Einstellungen aufgeräumt – am PC, auf dem Handy und am Fernseher:**
  - PC: eigene Bereiche für Wiedergabe, Bildqualität, YouTube, Geräte & TV,
    Werbeblocker und Mitteilungen & Sprache.
  - Jede Zeile ist gleich gebaut: Titel und eine kurze Zeile links, Schalter
    oder Auswahl rechts. Lange Erklärungen stehen eingeklappt unter „Mehr
    dazu“. Die Suche findet jetzt jede einzelne Einstellung.
  - Handy und Fernseher: „Wiedergabe“ ist geteilt in Wiedergabe,
    Bildqualität, Spoiler-Schutz und YouTube; die Texte sind deutlich kürzer.
- **Schlafmodus:** Laufen zwei Folgen hintereinander von selbst, ohne dass du
  etwas drückst, fragt der Player „Bist du noch wach?“. Am PC, auf dem Handy
  und am Fernseher; von Haus aus an, nicht in einer Watchparty.
- **Anime4K vom PC auch bei geschlossenem ELFIX:**
  - Mit Hochrechner und gekoppeltem Fernseher bleibt ELFIX beim Schließen im
    Infobereich und startet unsichtbar mit Windows.
  - Abschaltbar unter Geräte & TV → „Auch wenn ELFIX geschlossen ist“.
- **Google funktioniert:** Seiten, die kein Streaming-Anbieter sind, laufen
  jetzt ohne ELFIX-Logik, nur mit dem Werbeblocker. Bisher wurde Google
  unsichtbar nach Hostern abgesucht und nie gezeigt.
- **Video-Upscaling am PC ist von Haus aus an.** Eine eigene Wahl bleibt.
- **Verlauf:**
  - Die Filter bleiben beim Scrollen oben.
  - Die Liste baut sich in Schritten auf, statt bei jeder Aktualisierung alle
    Zeilen neu zu zeichnen. Damit ist das Ruckeln weg.
- **Player:** Der Hinweis „Abspielen (Leertaste)“ bleibt nicht mehr mitten im
  Bild stehen.
- **Suche:** Die Direktsuche-Kacheln sind weg.

## 2.0.93 — 8. Dezember 2026

- **Filmo: Englisch und Deutsch umschalten geht:**
  - Filmo liefert einen Film als eine Datei mit beiden Tonspuren (de, en).
  - Der Player nahm immer die erste. Jetzt wählt er die Spur der gewählten
    Fassung.
  - Am PC wechselt „Englisch“ ↔ „Deutsch“ nur die Spur: sofort, ohne
    Neuladen, an derselben Stelle. Die Wahl wird gemerkt und an die Runde
    gemeldet.
  - Handy und Fernseher wählen die Spur ebenfalls nach der Fassung.
- **Filmo-Filme bekommen Bild und richtigen Titel.** Die Bildreparatur kannte
  nur S.to und AniWorld. Jetzt holt ELFIX Cover und Titel von der
  Filmo-Seite: „Der gestiefelte Kater: Der letzte Wunsch“ statt „Der
  Gestiefelte Kater Der Letzte Wunsch“.
- **Anime4K vom PC für den Fernseher ist von Haus aus an.**
  - Er startet nur mit Geräteabgleich.
  - Wer ihn selbst ausschaltet, behält das.
  - Das „aus“, das frühere Fassungen ungefragt gespeichert haben, zählt nicht
    als Wahl.
- **Fernseher:** Findet der Fernseher keinen PC, sagt er jetzt warum und was zu
  tun ist (einmal je Sitzung). Bisher spielte er nach „Frage den PC nach
  Anime4K …“ kommentarlos normal weiter.

## 2.0.92 — 7. Dezember 2026

- **Kartenreihen mit der Maus ziehen:** Die linke Maustaste gedrückt halten
  und die Reihe seitwärts ziehen. Ein Zug öffnet keinen Titel; normale Klicks
  und das Kartenmenü bleiben bedienbar.
- **Rückblick-Party:** Bei mehr als zwei Räumen gibt es eine kompakte
  Raumauswahl mit dem aktiven Raum vorausgewählt.
- **Filmcover im Rückblick und in der Filmübersicht:** Vorhandene Cover
  werden auch dann wieder zugeordnet, wenn ältere Sitzungen noch eine
  inzwischen ersetzte Favoritenkennung tragen. Gleichnamige verschiedene
  Filme werden nicht verwechselt.
- **Anime-Openings in ELFIX Wrapped:**
  - Die Musiksuche nutzt die aktuelle AnimeThemes-Schnittstelle. Der alte
    Zugang lieferte keine verwertbaren Antworten mehr.
  - Auch die gemeinsamen Titel und die Lieblingsfolge in der Rückblick-Party
    bekommen passende Opening-Musik. Das nächste Opening wird vorbereitet.
  - Haupttitel und belegte Alternativtitel verhindern falsche Zuordnungen,
    etwa bei „Demon Slayer“.
  - Vorübergehende Ladefehler schalten den Rückblick nicht mehr bis zum
    App-Neustart stumm. Parallele Suchen teilen sich einen Abruf.
  - Ausschalten, Schließen und schnelle Kartenwechsel bleiben auch bei
    verspäteten Ladeantworten wirksam.

## 2.0.91 — 7. Dezember 2026

- **Scrollen auf der Startseite:**
  - Das Mausrad scrollt immer die Seite. Bisher blieb man an jeder
    Kartenreihe hängen, weil die Reihe stattdessen seitwärts sprang.
  - Seitwärts geht es über Pfeile am Rand der Reihe, wie bei Streamingdiensten,
    mit dem Touchpad oder mit Umschalt+Rad.
  - Die Karten rasten ein, und das Mausrad scrollt weich.
- **Karten besser lesbar:**
  - Ein Verlauf über dem Titelbild macht Titel und Fortschritt auch auf
    hellen Postern lesbar.
  - Der „⋯“-Knopf liegt nicht mehr auf dem Titel.
  - Richtig geschriebene Titel werden nicht mehr in Großbuchstaben umgesetzt:
    „Gebrüll des Erwachens“ statt „Gebrüll Des Erwachens“.
- **Umbenannte AniWorld-Serien werden nachgezogen.** Endet die Serienseite in
  404, sucht ELFIX den Titel in der A–Z-Liste und stellt den Eintrag um. Die
  Folge bleibt erhalten. Beispiel: „My Hero Academia“ liegt jetzt unter
  my-hero-academia-anime.
- **Rückblick:**
  - **Übergänge:** Die alte Karte geht mit hinaus, und jeder Wechsel ist ein
    anderer: durchzoomen, Kreis, Wischen, Kippen. Am Handy und Fernseher gibt
    es Zoom, Kippen und Gleiten.
  - **Minuten:** Die Wiedergabezeit steht als große Minutenzahl.
  - **Deine ELFIX-Karte:** eine holografische Sammelkarte mit Seltenheit nach
    Stunden. Sie kippt mit der Maus und lässt sich als Bild speichern.
  - **Fehlende Poster:** Ohne Poster stehen die Anfangsbuchstaben auf
    farbiger Fläche statt einer Lücke.
  - **Schau-Typ:** Der Titel ist wieder lesbar. Die Wörter lagen übereinander.
- **Rückblick-Party:**
  - **Leichter zu finden:** am Anfang des Rückblicks, auf der Rückblick-Seite
    und am Dezember-Hinweis. Der Knopf fehlte, wenn man den Rückblick früh
    öffnete.
  - **Neue Karten:** Minuten aller zusammen, die meisten Welten, der
    Rewatch-König, wer wann schaut, die meisten Schautage und die
    meistgesehene Folge der Runde.

## 2.0.90 — 7. Dezember 2026

2.0.89 wurde nicht ausgeliefert (eine neue Prüfung scheiterte am Build-Server
an Windows-Zeilenenden). Alles aus 2.0.89 kommt mit dieser Version.

- **ELFIX am PC läuft wieder flüssig:**
  - Die Startseite zeichnete sich seit 2.0.86 in einer Endlosschleife neu. Die
    neuen AniWorld-Bildadressen galten als ungültig, also bat jede Karte bei
    jedem Zeichnen um eine Bildreparatur. Die Antwort mit der ganzen
    Favoritenliste löste das nächste Zeichnen aus.
  - Gemessen im Leerlauf: Oberfläche vorher 104 bis 113 % eines Prozessorkerns,
    jetzt um 10 %. Der Hauptprozess wird um rund 22 % entlastet.
  - Eine Reparatur ohne Ergebnis wartet jetzt zehn Minuten, statt sofort von
    vorn zu beginnen.
- Der leuchtende Dezember-Eintrag „Rückblick“ in der Seitenleiste zeichnet
  nicht mehr sechzigmal je Sekunde neu. Das Pochen läuft jetzt über die
  Grafikkarte: Oberfläche 6,6 → 1,9 %.

## 2.0.89 — 7. Dezember 2026 (nicht ausgeliefert)

- **Sprachchat wie bei Discord** (PC und Handy):
  - Oben stehen der Raum und ein Zahnrad für die Einstellungen (Mikrofon,
    Geräuschunterdrückung, Gedrückthalten, Film leiser, Lautstärke je Person).
  - Darunter steht, wer im Sprachchat ist: runde Avatare mit Anfangsbuchstaben,
    ein grüner Ring, wer spricht, ein durchgestrichenes Mikrofon, wer stumm ist.
  - Unten ist ein Knopf „Beitreten“. Wer drin ist, hat Mikrofon und Auflegen.
  - Wer im Sprachchat ist, sieht man jetzt auch vor dem eigenen Beitritt. Das
    Relay verrät dafür nur Name und Mikrofonzustand.
- **Folgen ansehen ohne Player:**
  - Im Kartenmenü steht „Folgen anzeigen“: die Staffeln als Reiter, je Folge
    der Titel, ✓ für gesehen, „▶ hier“ für die aktuelle Folge, Filler markiert.
  - Ein Klick startet genau diese Folge.
  - Der Spoilerschutz gilt wie im Player.

## 2.0.88 — 7. Dezember 2026

- **Rückblick wie eine Story:** Jede Karte steht acht Sekunden, der Strich oben
  füllt sich, dann geht es von selbst weiter. Gedrückt halten hält an.
  - Karten gleiten in Blätterrichtung herein.
  - Große Titel kommen Wort für Wort.
  - Auf den Höhepunkten gibt es Konfetti.
  - Wer Animationen ausgeschaltet hat, bekommt das alles nicht.
- **Neue Karten (PC und Android):**
  - **Lieblingsfolge:** die Folge, die du am öftesten gesehen hast, zum
    Beispiel „Code Geass · Staffel 1 · Folge 20 – 5× gesehen“.
  - **Immer wieder von vorn:** eine Staffel komplett mehrfach. Nur wenn wirklich
    jede Folge so oft lief.
  - **Deine Stunde:** eine 24-Stunden-Uhr, die sich aufbaut, mit der Uhrzeit, zu
    der am meisten lief.
  - **Dein Jahr in Kapiteln:** welche Serie welche Phase des Jahres geprägt hat.
  - **Deine Top 5:** als Countdown von Platz 5 bis Platz 1.
  - **Dein Jahr in Postern:** eine bewegte Wand aus allen Titeln des Jahres.
  - **Der Kassenbon:** das Jahr als Bon zum Speichern und Teilen.
  - **Quiz:** „Rate deine Serie des Jahres“, mit Auflösung.
- **Film des Jahres** ist jetzt der Film, den du am öftesten gesehen hast. Bisher
  gewann der mit den meisten Minuten. Weil jeder Film nur einmal lief, war das
  schlicht der längste. Liegen mehrere gleichauf, zeigt der Rückblick „Deine
  Filme“ als Reihe statt einen auszuwürfeln.
- **Bilder in Watchparty-Räumen:** Ein totes AniWorld-Cover im Raum zählt
  jetzt wie keines. Der PC nimmt sein eigenes funktionierendes Bild und reicht
  es dem Raum nach. Bisher fehlten so die Bilder bei Bleach, Black Clover, One
  Piece, Naruto, Pokémon & Co. auf allen Geräten der Runde.

## 2.0.87 — 7. Dezember 2026

- **Rückblick-Party:** Vergleicht euren Jahresrückblick mit der Runde.
  - Ihr seht, wer am meisten geschaut hat und wer die meisten Folgen hat.
  - Ihr seht, was ihr alle geschaut habt, eure Watchparty-Stunden und die
    Nachteule der Runde.
  - Dazu kommen die Marathon-Krone, die längste Strecke, das Genre der Runde
    und eure Schau-Typen.
  - Wer mitmacht, blättert für alle mit.
  - Zu finden am Ende des Rückblicks („Mit der Runde vergleichen“) und auf der
    Watchparty-Seite. Das geht am PC, auf dem Handy und auf dem Fernseher.
  - Geteilt wird nur auf Klick, und nur eine kurze Zusammenfassung: Stunden,
    Folgen, Lieblingstitel, Schau-Typ.
  - Das Relay hält sie nur im Speicher und nur zwölf Stunden lang.
  - Zurückziehen ist jederzeit möglich.
- **Neue Rückblick-Karten:**
  - „Nicht allein“ zeigt, wie viele Stunden du in Watchpartys geschaut hast und
    mit welchem Titel am meisten.
  - „Nur noch eine Folge …“ zeigt die meisten Folgen eines Titels an einem Tag.
  - „Dein Schau-Typ“ fasst das Jahr zusammen, zum Beispiel Nachteule,
    Marathon-Modus, Watchparty-Herz oder Jeden Abend dabei. Die Zahl, aus der
    der Typ folgt, steht immer dabei.
  - Statt 8 kommen jetzt bis zu 10 wechselnde Karten.
- **Rückblick sieht besser aus:**
  - Jede Karte hat ihr eigenes Licht und eigene Farben, am PC und auf Android.
  - Die letzte Karte zeigt den Schau-Typ und die gemeinsamen Stunden.
  - Die letzte Karte lässt sich als Bild speichern (PC: Bilder › ELFIX) oder
    teilen (Handy).
- **Titel:** Einträge, die nur nach ihrer Adresse hießen („Marvels Cloak
  Dagger“), bekommen den richtigen Titel eines anderen Eintrags zur selben
  Serie („Marvel’s Cloak & Dagger“). Android schreibt richtige Titel nicht
  mehr in Großbuchstaben um („Lelouch Of The Rebellion“).
- **Fernseher:** Der Sprachchat steht auf der Watchparty-Seite unten, als ein
  Kasten mit einem Knopf je Raum, statt einer bildschirmhohen Karte je Raum
  vor den Titeln.

## 2.0.86 — 7. Dezember 2026

2.0.85 wurde nie ausgeliefert (der Build scheiterte an der
Abhängigkeitsprüfung). Alles aus 2.0.85 kommt mit dieser Version.

- Anime in voller Anime4K-Qualität auf dem Fernseher: Der PC, der im
  Geräteabgleich verbunden ist, rechnet Anime für den Fire TV hoch
  (Einstellungen → Meine Geräte → „Anime für den Fernseher hochrechnen“).
  Er muss eingeschaltet und im selben Netz sein. Gebaut für NVIDIA, AMD und
  Intel, getestet auf NVIDIA. ffmpeg wird beim ersten Einschalten geladen und
  geprüft. Für die Firewall-Freigabe fragt Windows einmal nach
  Administratorrechten. Ohne PC spielt der Fernseher wie bisher.
- Fernseher: Intro und Rückblick überspringen funktioniert wieder. Der Knopf
  „Intro überspringen · OK“ erscheint unten links, OK springt. Ab der zweiten
  Folge greift der Sprung sofort.
- Fernseher: Anime4K ruckelt auf schwachen Geräten nicht mehr. „Automatisch“
  bleibt dort aus, und ein zu schwerer Modus schaltet sich stufenweise
  zurück.
- AniWorld-Bilder laden wieder, am PC und auf Android. Die alten Cover-Adressen
  gibt es nicht mehr, sie werden ersetzt.
- Die Übersicht einer Serie zeigt die richtige Staffel.
- Rückblick: „21× noch einmal gesehen“ war falsch. Gezählt wurden
  Sitzungen, auch leere und angespielte. Jetzt zählt eine wiedergesehene
  Folge, wenn mindestens die Hälfte lief, und bei Serien heißt es „19 Folgen“
  statt „19×“.
- Der eigene Player lag über dem Rückblick und den Einstellungen, wenn man sie
  bei laufender Folge öffnete. Jetzt tritt er zurück und kommt beim
  Schließen wieder.
- Startseite: Die Karten in „Gemeinsam weiterschauen“ und „Weiterschauen“
  springen nicht mehr, wenn die Maus darauf liegt und in der Runde jemand
  schaut. Der Fortschritt wird in der Karte nachgezogen, statt sie neu zu
  bauen.
- Android: Die Watchparty-Seite zeigt die laufenden Titel oben. Der Sprachchat
  steht unten als ein kompakter Kasten mit einer Zeile je Raum.
- Android: „Weiterschauen“ und der Verlauf zeigen den Fortschritt als Balken
  mit Prozentzahl.
- Android: Zeitangaben wie „12:04 / 24:10“ brechen nicht mehr mitten um, und
  der letzte Absturzbericht steht nur noch beim ersten Start danach im
  Protokoll.

## 2.0.85 — 5. Dezember 2026

- Filler-Folgen überspringen (Einstellungen → Wiedergabe, von Haus aus aus):
  Bei Anime gehen „Nächste Folge“, der Autoplay-Zähler und „Weiterschauen“
  direkt zur nächsten Folge mit Handlung, auch über Staffelgrenzen hinweg.
  Ausgelassen werden nur reine Filler laut AnimeFillerList – gemischte Folgen,
  Anime- und Manga-Canon bleiben drin. Die Karte sagt, wie viele Folgen
  übersprungen werden. In einer Watchparty entscheidet das Gerät, das den
  Folgenwechsel auslöst.
- Kalender: Neue Folgen von Serien, die du gerade schaust oder auf der
  Watchlist hast, sind markiert („Schaust du gerade“ / „Auf deiner
  Watchlist“), stehen am Tag zuerst und lassen sich mit „Meine Serien“
  filtern. Die doppelten Sprachfilter („Deutsch“ und „Deutsch · synchron“)
  sind zusammengelegt, Anime mit Untertiteln heißen wieder „Japanisch,
  Deutsche Untertitel“.
- Serienlänge wird nachgetragen: Serien ohne bekannte Länge (bei 24 von 86
  Einträgen, darunter alle Raum-Einträge) holen sie im Hintergrund von der
  Anbieterseite. Ohne sie wurde eine Serie nie als abgeschlossen erkannt und
  neue Folgen nicht gemeldet.
- Eigener Player: Doppelklick schaltet auf Vollbild (in einer Runde ohne
  Pause an alle), die Lautstärke bleibt über Neustarts erhalten, das Mausrad
  auf dem Regler ändert sie, Zifferntasten 0–9 springen auf 0–90 %, J/L und
  Umschalt+Pfeil springen 10 bzw. 30 Sekunden. Alle Tasten stehen in der Hilfe.
- Watchparty: Eine Wiederherstellung wirft eine laufende Quelle nicht mehr weg
  („sucht eine Quelle“, obwohl das Video schon da war). Zu jeder Pause und
  jedem Start, die an die Runde gehen, schreibt das Protokoll, welche Eingabe
  davor kam – oder dass keine kam.
- Rohe Seitentitel („Reacher Staffel 1 | SerienStream (S.to)“) werden beim
  Start bereinigt, und die Meldung „Titel in die Mediathek zurückgeholt“
  erscheint nicht mehr bei jedem Start für von Hand abgeschlossene Titel.

## 2.0.84 — 2. Dezember 2026

- Sub/Dub-Vorwahl wirkt wieder auf AniWorld und S.to: Die neue Plattform
  trägt die Sprache an den Hoster-Knöpfen (AniWorld zusätzlich in einer eigenen
  Sprachleiste), ELFIX hat sie bisher nicht gefunden. Gespeicherte Wahlen wie
  „Japanisch, Deutsche Untertitel“ greifen ohne neues Lernen, und der eigene
  Player zeigt die Fassung wieder richtig an. Gilt am Rechner und auf
  Android/TV.
- Kleines Fenster: Die Player-Leiste bricht in zwei Zeilen um, statt Autoplay,
  Mini-Player und Vollbild rechts abzuschneiden. Kopfleiste und Anbieterleiste
  lassen sich mit dem Mausrad seitlich rollen, ein Verlauf am Rand zeigt, dass
  es weitergeht; die Anbieterkacheln schrumpfen mit. Unter 760 px gibt es
  keine doppelte untere Navigation mehr, und im Stil „oben“ fehlt zwischen 760
  und 1120 px die Navigation nicht mehr.
- Android/TV: Der Fortschritt während der Wiedergabe wird gebündelt höchstens
  alle 30 Sekunden im Hintergrund gespeichert statt alle 5 Sekunden der ganze
  Bestand im Hauptthread. Neue Einträge, abgeschlossene Folgen und das
  Verlassen der App werden weiterhin sofort gesichert, die Datei wird jetzt
  auch tatsächlich auf den Speicher geschrieben (fsync).

## 2.0.83 — 2. Dezember 2026

- Filme auf AniWorld und S.to verschieben die Serie nicht mehr: Auf der neuen
  Plattform stehen Filme unter „Staffel 0“, und ELFIX hielt sie bisher für eine
  Folge der Serie – wer einen Film schaute, verlor damit den Stand der Serie.
  Filme haben jetzt wieder ihren eigenen Eintrag. Alte Filmeinträge
  (/filme/film-N, die bei AniWorld ins Leere führten) werden automatisch auf
  die neue Adresse umgestellt. Gilt am Rechner und auf Android/TV.
- Die Intro-Erkennung nutzt die neue Schnittstelle von TheIntroDB (v4), bevor
  die alte abgeschaltet wird. Widersprechen sich Rückblick und Opening, gewinnt
  das Opening.
- AniWorld-Suchen sind schneller: Die alte Schnellsuche, die es nicht mehr gibt,
  wird nach der ersten Fehlanzeige für einige Stunden übersprungen.
- Nutzerdaten werden sicher geschrieben: Ein Absturz oder voller Datenträger
  kann Mediathek, Einstellungen und Watchpartys nicht mehr halb überschreiben.
  Ist eine Datei doch beschädigt, stellt ELFIX sie aus der letzten Sicherung
  wieder her und sagt Bescheid.
- Android/TV: Jede Fortschrittsmeldung bewegt nur noch den geänderten Eintrag
  statt des ganzen Bestands – deutlich weniger Arbeit während der Wiedergabe.
- Fehlerbericht: Unter „Über ELFIX“ lässt sich am Rechner und auf Android ein
  Bericht mit den letzten Protokollen erstellen (Schlüssel und Adresszeichen
  werden geschwärzt). Der Rechner führt dafür ein rollendes Protokoll.
- Watchparty: Wer einen Raum erstellt hat, kann dessen Verlauf ansehen (wer
  wann beigetreten ist, Starts, Pausen, Folgenwechsel). Dafür muss auch das
  Watchparty-Relay aktualisiert werden.
- Der Verlauf in der Mediathek erkennt die neuen AniWorld-Adressen.
- Sicherheit: Electron 45.6.0 (Chromium-Sicherheitskorrekturen). Im
  Watchparty-Relay ist eine Lücke in `ws` geschlossen, über die sich der Server
  lahmlegen ließ – das Relay bitte aktualisieren.

## 2.0.82 — 1. Dezember 2026

- AniWorld lädt wieder: Die Seite ist auf dieselbe Plattform wie das neue S.to
  umgezogen (neue Adressen ohne „/stream/", Hoster als Auswahlknöpfe, neue
  Suche). ELFIX erkennt alte und neue Adressen jetzt als dieselbe Folge, liest
  die Hoster wieder richtig (VOE zuerst) und nutzt für AniWorld denselben
  Bestätigungs- und Rückfallweg wie bei S.to. Gilt am Rechner und auf Android/TV.
- Die AniWorld-Suche läuft über die neue Suchseite; gespeicherte Anbieter werden
  automatisch umgestellt.
- Bekannt: Alte AniWorld-Filmeinträge (/filme/film-N) gibt es bei AniWorld nicht
  mehr – Filme stehen jetzt unter Staffel 0 und müssen einmal neu geöffnet werden.

## 2.0.81 — 26. November 2026

- Der Windows-Player zeigt bei der Watchparty pro Person, ob eine Quelle gesucht,
  eine Anbieterbestätigung benötigt oder das Video geladen wird. Nach 90 Sekunden
  ohne gemeinsamen Start wird die Wiedergabe einmal zurückgesetzt und für die
  Teilnehmer nacheinander neu geladen. Fehlgeschlagene Teilnehmer blockieren den
  anschließenden Start der übrigen nicht dauerhaft; die Wiederverbindung lässt
  sich abbrechen und die Raumzugehörigkeit bleibt erhalten. Dafür müssen App
  und Watchparty-Relay aktualisiert werden.
- Verspätete Serien- und Fortschrittsmeldungen können die Zielfolge einer
  laufenden Startvorbereitung nicht mehr zurücksetzen. Ferngesteuerte Sprünge
  werden auch bei längerem Nachladen nicht als eigene Nutzersprünge zurückgemeldet.
- Suchtreffer fertiger Anbieter sind sofort nutzbar, während weitere Anbieter
  noch suchen. Empfehlungen werden in kurzen Arbeitsschritten berechnet; bereits
  gespeicherte Vorschläge erscheinen sofort. Große Cache-Schreibvorgänge warten,
  solange der Player geöffnet ist.
- Beim Abhaken gesehener Folgen bleibt die Scrollposition erhalten. Die
  Folgenauswahl zeigt zusätzlich die fortlaufende Folgennummer über Staffeln
  hinweg, sobald die vorherigen Staffellisten vollständig ermittelt sind.
- Der Windows-Deinstaller bietet die ausdrückliche Wahl, zusätzlich lokale
  Benutzerdaten zu löschen. Updates und stille Deinstallationen behalten sie.
- Aktualisiert: Electron 45.2.3, electron-builder 26.18.0,
  electron-updater 6.8.11, HLS.js 1.7.4 und AdGuard tsurlfilter 6.1.0.
  Die zusätzliche Watchparty-Diagnose mit drei getrennten App-Prozessen
  kann direkt auf `main` von Hand gestartet werden.

## 2.0.80 — 10. November 2026

- Das Rätselfenster der Abfrage bleibt sichtbar. Bei AniWorld hinter
  DDoS-Guard ließ sich „Ich bin ein Mensch" anhaken, und danach passierte
  sichtbar nichts: hCaptcha hängt sein Rätsel ans Ende der Seite statt in den
  Abfragekasten, und beide Masken blenden alles außerhalb des Kastens aus.
  Jetzt gehören die Fenster von hCaptcha, reCAPTCHA und Turnstile dazu — am
  Telefon wie am Rechner. Bei S.to fiel das nie auf, weil dessen Abfrage im
  selben Kasten bleibt.
- „Anbieter öffnen" im Rechtsklickmenü zeigt die Anbieterseite jetzt wirklich.
  Vorher nahm der Eintrag denselben Weg wie der Klick auf die Kachel und
  endete im Direktbetrieb, der die Seite absichtlich im Hintergrund hält — der
  Knopf tat also nichts Sichtbares. Zum Anmelden, zum Stöbern und vor allem,
  um eine Abfrage des Anbieters selbst zu durchlaufen. Kachelklick und
  Doppelklick bleiben unverändert.

## 2.0.79 — 9. November 2026

- Die Bestätigung bleibt nicht mehr bei „Bestätigung wird vorbereitet …"
  hängen. ELFIX deckt die Anbieterseite ab und schneidet ein Loch für die
  Abfrage hinein — das passt, solange die Abfrage ein Kasten in der Seite ist
  (Cloudflare, S.to). Bei DDoS-Guard ist die ganze Seite die Abfrage, es gab
  also nichts auszuschneiden, und die Abdeckung blieb liegen: die Abfrage lag
  unsichtbar darunter und wartete auf jemanden, der sie nie zu sehen bekam.
  Jetzt wird in diesem Fall aufgedeckt statt zugedeckt.
- Rechtsklick auf einen Anbieter bietet „Anbieter öffnen" — zuoberst, über
  „Anbieter bestätigen". Es öffnet dort, wo du warst; die Startseite des
  Anbieters bleibt der Doppelklick auf die Kachel.

## 2.0.78 — 9. November 2026

- AniWorld hinter DDoS-Guard funktioniert wieder. Gemeldet war dreierlei auf
  einmal — die Seite lädt nicht, die Suche findet nichts, der eigene Player
  findet keine Quelle —, und es war ein Fehler: ELFIX kannte nur
  Cloudflare-Sperren und hielt die Warteseite von DDoS-Guard für die echte
  Seite. Eine Trefferliste ohne Treffer, eine Folgenseite ohne Folgen, und
  nirgends der Hinweis, dass jemand eine Bestätigung will.
- Erkannt wird sie jetzt auf allen drei Geräten: Suche, Folgenliste und
  Quellensuche sagen „Bestätigung erforderlich" statt „nichts gefunden", die
  Seite wird dafür sichtbar geöffnet, und nach deiner Freigabe läuft der
  abgebrochene Abruf von selbst weiter.
- Die Suche hatte dafür eine zweite, eigene Erkennung — deshalb fiel die
  Sperre dem Player auf und ihr nicht. Sie benutzt jetzt dieselbe Regel wie
  alles andere.
- Im Protokoll steht, welcher Dienst gesperrt hat; vorher stand dort immer
  „Cloudflare". Meldung und Menüeintrag heißen entsprechend „Anbieter
  bestätigen".
- Unverändert: ELFIX löst keine Abfrage selbst. Es erkennt sie, zeigt sie und
  wartet auf die echte Freigabe durch dich.

## 2.0.77 — 6. November 2026

- Fernseher: Am Ende einer Reihe wechselt das Steuerkreuz nicht mehr von selbst
  die Reihe. Links und rechts bleiben in der Reihe, oben und unten halten die
  Spalte — wer bei der vierten sichtbaren Kachel nach unten drückt, landet
  unter ihr und nicht irgendwo in der nächsten Reihe. Dasselbe an den Kanten
  des Entdeckungsrasters. Hintergrund: Androids Fokussuche nahm die Kachel, die
  am weitesten rechts liegt, und das war die unsichtbare zwölfte der
  Nachbarreihe — deshalb sah der Sprung zufällig aus.
- Fernseher: Die Kopfzeile verschwindet nicht mehr, wenn man auf einer eigenen
  Seite nach unten drückt. Bisher waren Suche, Favoriten, Watchparty und
  Einstellungen danach bis zum nächsten Seitenaufbau nicht erreichbar.
  Eingeklappt wird sie nur noch auf einer Anbieterseite, wo sie Bild kostet.
- Handy und Fernseher: Die Anbieter haben eine eigene Seite — am Fernseher der
  Knopf „Anbieter" in der Kopfzeile, am Telefon der oben rechts. Auf der
  Startseite stehen die Anbieterkacheln nur noch auf Wunsch
  (Einstellungen → Startseite → Deine Anbieter, standardmäßig aus).
- Handy und Fernseher: „Dein Rückblick" steht jetzt am Ende der Startseite
  statt zwischen Mediathek und Vorschlägen. Der Jahresrückblick blendet sich im
  Dezember weiter von selbst ein, schiebt dabei aber nicht mehr alles andere
  nach unten.
- Handy und Fernseher: Alle Karten einer Reihe sind gleich hoch. Vorher
  bestimmte die Länge des Titels die Höhe jeder einzelnen Karte, und die Reihe
  hatte eine ausgefranste Unterkante. Die Reihe ist jetzt so hoch, wie ihre
  höchste Karte sein muss — keine feste Höhe, also kein zusätzlicher Leerraum.
- Neu: [docs/STEUERKREUZ.md](docs/STEUERKREUZ.md) beschreibt, nach welchen
  Regeln der Fokus am Fernseher wandert.
- Electron 44.10.2 (behebt GHSA-jr5w-w6x2-84p9), dazu aktualisierte
  Bauwerkzeuge (undici, fast-uri). Für zwei Meldungen ohne reparierte Fassung
  stromaufwärts — zod über den AdGuard-Regelparser, minimatch in der
  electron-builder-Kette — steht eine begründete, bis März 2027 befristete
  Ausnahme in `scripts/audit.js`.

## 2.0.76 — 23. Oktober 2026

- Intro-Daten bei aufgeteilten Anime-Staffeln: Black Clover wird anhand der
  vollständigen Anbieter-Folgenlisten durchgehend zugeordnet. Staffel 2,
  Folge 20 fragt damit MAL-Folge 71 ab. Spätere eigenständige Staffeln werden
  nicht mit der alten Anime-ID verwechselt. Gilt für PC, Handy und Android TV.
- Vorhandene AniSkip-Zeiten werden bei kleinen Unterschieden der Videolänge
  nicht mehr vorschnell verworfen. Die Laufzeitprüfung folgt der 20-Sekunden-Grenze
  der API; Zeiten außerhalb des Videos bleiben ausgeschlossen.
- Eine bereits bekannte IMDb-ID verhindert bei Anime nicht mehr den Abruf der
  für AniSkip nötigen MAL-ID. Alte leere Segment-Caches werden neu geprüft.
- Die zusätzliche Staffelzuordnung läuft im Hintergrund, ohne den Stream zu
  wechseln oder eine weitere Cloudflare-Bestätigung zu öffnen.
- Electron 44.5.0 behebt die gemeldete fehlerhafte Zuordnung von Pointer-Lock-
  Berechtigungsanfragen aus eingebetteten Seiten (GHSA-x562-297c-g43g).

## 2.0.75 — 21. Oktober 2026

- Windows: ELFIX meldet tatsaechlich beobachtete Medienverbindungen automatisch
  an DYNEX. Verschluesselte Hoster koennen dadurch unterhalb von Spielen und
  Sprache priorisiert werden, ohne manuelle Kopplung oder Proxy-Einrichtung.
- Die lokale Benutzermeldung enthaelt nur Server-IP, Port und eigene Prozess-IDs.
  Webseiten, Updates und Dateianhaenge erhalten keinen Mediennachweis; URLs,
  Cookies, Titel und Inhalte werden nicht uebertragen. Ohne DYNEX bleibt die
  Wiedergabe unveraendert.

## 2.0.66 — 12. Oktober 2026

- Suche auf Handy und Fernseher hat jetzt dieselben Regeln wie am Rechner:
  „häfen", „haefen" und „hafen" gelten gleich, ein Jahr am Ende zaehlt nicht,
  und findet ein Anbieter den langen Titel nicht (S.to), fragt ELFIX mit
  Kernwoertern nach und filtert selbst. „Sieben hafen avatar" findet damit
  „Avatar - Die sieben Häfen".
- Alle Anbieter suchen gleichzeitig, jeder mit eigener Frist.
- Suchanfragen gehen mit Kennung und Keksen des Anbieter-WebViews hinaus -
  eine dort bestaetigte Cloudflare-Abfrage gilt auch fuer die Suche.
- Treffer zeigen den echten Namen statt des Namens aus der Adresse.

## 2.0.65 — 12. Oktober 2026

- Android: Anime4K laeuft jetzt auch bei Animation ausserhalb von AniWorld,
  etwa „Avatar - Die sieben Häfen" auf S.to. Der Player liest dafuer die
  Genre-Links der Folgenseite (Anime, Animation, Zeichentrick) - dieselben
  Genres wie am Rechner.

## 2.0.64 — 12. Oktober 2026

- Android: Ein privater Eintrag aus „Weiterschauen" oeffnet jetzt privat, auch
  wenn derselbe Titel gerade in einer Watchparty laeuft. Bisher landete man
  immer in der Runde. „Gemeinsam weiterschauen" und „Live beitreten" im Player
  fuehren weiter in die Watchparty.

## 2.0.63 — 12. Oktober 2026

- Sprachsuche: Mikrofon neben dem Suchfeld am Desktop, auf dem Handy und auf
  dem Fernseher. „Such nach …", „zeig mir …" und Aehnliches werden entfernt.
- Desktop: „Hey Elfix" (Einstellungen → Sprachsuche, standardmaessig aus).
  ELFIX hoert dann auf das Weckwort und sucht, was danach kommt - „Hey Elfix,
  Breaking Bad". Erkannt wird offline; beim ersten Gebrauch laedt ELFIX ein
  deutsches Sprachmodell (rund 45 MB). Das Mikrofon bekommt nur ein eigenes,
  unsichtbares Fenster, nie das Hauptfenster.
- Android: nutzt die Spracheingabe des Systems.

## 2.0.62 — 12. Oktober 2026

- Automatisch-Upscaling: Anime4K jetzt auch fuer Animation und Zeichentrick
  (Genres der Titelkarte, auch auf S.to und bei Animationsfilmen). Spaet
  nachgereichte Genres wechseln das Verfahren ohne Neuladen.
- RTX Video: Der Helper verwendet seine Texturen wieder, statt fuer jedes Bild
  neue anzulegen - kein wachsender Speicher mehr.
- Sprachchat: Schalter fuer Geraeuschunterdrueckung. Am Desktop blenden
  Hintergrund, Minimieren und X das Sprachfenster ganz aus, die Verbindung
  laeuft weiter.

## 2.0.61 — 11. Oktober 2026

- Rechtsklick auf einen Anbieter → „Cloudflare bestätigen": ELFIX laedt dessen
  Suchseite in der Anbietersitzung. Fragt Cloudflare nach, erscheint kurz nur
  das Bestaetigungsfenster und verschwindet wieder, sobald der Anbieter die
  Bestaetigung angenommen hat. Eine offene Suche laeuft danach von selbst
  noch einmal. Braucht der Anbieter gerade keine Bestaetigung, zeigt sich nichts.
- Der Suchhinweis bei Cloudflare nennt diesen Weg.

## 2.0.60 — 11. Oktober 2026

- Warteschlange im Raum ist ganz einklappbar (Knopf „Einklappen/Ausklappen"
  oder Klick auf den Titel) und startet standardmaessig eingeklappt. Wer sie
  aufklappt, findet sie beim naechsten Start wieder offen.

## 2.0.59 — 10. Oktober 2026

- Suche: Jeder Anbieter hat jetzt sein eigenes Zeitlimit. Bisher galt eines
  fuer alle zusammen - probierten Google, YouTube oder Filmo bei einem langen
  Titel ihre Schreibweisen durch, lief es ab und der fertige S.to-Treffer
  („Avatar - Die sieben Häfen") ging mit unter: „Keine Treffer".
- Ein Jahr am Ende („… (2026)", wie beim Vorschlag) wird fuer die Anfrage und
  den Abgleich weggelassen.
- Die Suchzeile nennt Anbieter, die nicht rechtzeitig geantwortet haben.
- Neue Pruefung gegen nachgebaute Anbieter mit zwoelf Schreibweisen des
  Titels (Umlaute, ae, Gross/Klein, Doppelpunkt, Gedankenstrich, Jahr,
  Teiltitel) plus langsamem, kaputtem und Cloudflare-Anbieter.

## 2.0.58 — 10. Oktober 2026

- Suche mit vollem Titel: Findet ein Anbieter den langen Titel nicht (S.to
  bei „Avatar - Die sieben Häfen"), fragt ELFIX mit einem Kernwort wie
  „Avatar" nach und filtert die Antwort selbst nach dem vollen Titel. Damit
  findet auch ein Klick auf den Vorschlag den Titel.
- Suchkarten zeigen den echten Namen („Avatar - Die sieben Häfen") statt des
  Namens aus der Adresse („Avatar Die Sieben Hafen").

## 2.0.57 — 10. Oktober 2026

- Suche findet Titel mit Umlauten: „Avatar - Die sieben Häfen" passt jetzt zur
  S.to-Adresse `avatar-die-sieben-hafen`. Die Suche fragt zusätzlich ohne „e"
  nach und gleicht „ä/ae" mit „a" ab.
- Die Anbietersuche läuft über die Sitzung der Anbieteransichten. Nach einer
  bestätigten Cloudflare-Abfrage gilt deren Freigabe damit auch für die Suche.
- Hängt eine Suche an der Cloudflare-Abfrage, sagt ELFIX das, statt „keine
  Treffer" zu melden.

## 2.0.56 — 1. Oktober 2026

- Sprachchat in Watchparty-Räumen auf Desktop und Android/TV: bewusstes
  Beitreten zum Zuhören, Mikrofon einschalten, Push-to-talk und eigene
  Lautstärke pro Teilnehmer. Das Handy kann den Sprachchat übernehmen,
  während das Video auf dem Fernseher läuft.
- Mikrofon-Auswahl unter Einstellungen → Watchparty → Mikrofon einstellen.
  Die Auswahl bleibt auf dem jeweiligen Gerät gespeichert; ein Gerätewechsel
  beendet die laufende Aufnahme und verlangt erneutes Einschalten.
- Optional wird der Filmton während anderer Stimmen abgesenkt. Minimieren
  und Folgenwechsel erhalten den Sprachchat; Verlassen beendet die Aufnahme.
- Das mitgelieferte Relay unterstützt die neue Sprachverhandlung. Apps und
  Relay gemeinsam aktualisieren; für restriktive Netze einen TURN-Server
  konfigurieren (siehe docs/SPRACHCHAT.md).
- Cloudflare-Verifizierung mit manueller Bestätigung, automatischer Fortsetzung
  und geteilter Provider-/Player-Session; keine automatische CAPTCHA-Lösung.

## 2.0.54 — 30. September 2026

- Android-Player auf dem Handy: Wischen über das Bild spult nicht mehr. Beim
  Scrollen oder Hochziehen der Systemleiste sprang die Wiedergabe sonst
  ungewollt. Gespult wird per Doppel-Tipp (10 Sekunden zurück/vor) oder über
  die Zeitleiste.
- Build-Abhängigkeiten mit neuen Sicherheitsmeldungen aktualisiert
  (`fast-uri` 3.1.8, `undici` 6.29.0, `brace-expansion`); betrifft nur den
  Bau, nicht die ausgelieferte App.

## 2.0.53 — 27. September 2026

- Android/TV-Player zeigt oben wie am Rechner, was passiert, zum Beispiel
  „Anime4K Qualität · 1280 × 720 → 2560 × 1440“ oder „1920 × 1080 · Originalbild“.
- Bei Anime schaltet der Knopf **Anime4K an/aus** neben „Schließen“ sofort um,
  ohne Neuladen, und speichert die Wahl wie die Einstellungsseite.
- Eine Rückstufung wegen Ruckelns wird im Player kurz angesagt.

## 2.0.52 — 27. September 2026

- **Anime4K auf Android-Telefonen und Fernsehern:** Der eigene Player rechnet
  Anime (AniWorld) mit denselben Anime4K-Netzen wie am Rechner hoch. Serien und
  Filme bleiben unverändert.
- Neue Einstellung unter Wiedergabe → **Anime4K für Anime**: Automatisch
  (Standard), Qualität, Schnell, Aus. Automatisch beginnt am Telefon mit
  Qualität und am Fernseher mit Schnell.
- Ruckelt die Wiedergabe, schaltet Anime4K ohne Unterbrechung eine Stufe
  zurück; bei Automatisch bleibt das für das Gerät gemerkt.
- Ohne OpenGL ES 3 mit Float-Rendertargets oder bei HDR-Videos läuft das
  Originalbild weiter.

## 2.0.51 — 27. September 2026

- Neues Upscaling-Verfahren **Anime4K** (v4.0, CNN-Shader „Mode A“:
  Restore M, Upscale x2 M/S) für Zeichentrick. Läuft über WebGL2 auf AMD-,
  Intel- und NVIDIA-Grafik und braucht mehr Grafikleistung als FSR 1.
- Neues Verfahren **Automatisch** (Standard für neue Einstellungen):
  Anime4K für Anime, NVIDIA RTX Video für Serien und Filme. Ohne akzeptierte
  NVIDIA-Lizenz laufen Serien und Filme mit FSR 1. Eine bereits gespeicherte
  Auswahl bleibt erhalten.
- Die **RTX-Qualitätsstufe** ist einstellbar: 1 (niedrig) bis 4 (ultra),
  Standard 2 wie bisher. Änderungen gelten ab dem nächsten Bild.
- Zielauflösung **Auto (Monitor)** (Standard für neue Einstellungen): 4K nur
  auf einem 4K-Bildschirm, sonst 1440p – auch bei Ultrawide-Monitoren. Beim
  Verschieben auf einen anderen Monitor passt sich das Ziel ohne Pause an.
  1440p und 4K bleiben fest wählbar.

## 2.0.49 — 27. September 2026

- Video-Upscaling lässt sich direkt oben rechts im ELFIX-Player ein- und
  ausschalten. Der Schalter speichert dieselbe Einstellung wie das Einstellungsmenü,
  ohne die Wiedergabe anzuhalten oder neu zu laden.
- Darunter stehen Verfahren, Quellauflösung und tatsächlich gerenderte
  Ausgabeauflösung, zum Beispiel „FSR 1 · 1280 × 720 → 3840 × 2160“.
  Schwarze Balken zählen nicht zur Bildauflösung; ohne aktives Upscaling zeigt
  die Anzeige das Originalbild.
- Zielauflösung direkt im Player und in den Einstellungen wählbar: 1440p
  (2560 × 1440) oder 4K (3840 × 2160). FSR 1 und RTX Video erzeugen das Bild
  unabhängig von der Fenstergröße. Das Seitenverhältnis bleibt erhalten;
  größere Quellen werden nicht verkleinert. Standardziel ist 1440p.
- Die RTX-Ausgabetextur verwendet die von NVIDIAs DX11-Beispiel vorgesehenen
  Eigenschaften. Zusätzlich wird die Verarbeitung vor der ersten sichtbaren
  Ausgabe initialisiert, um die beobachteten Erstbild-Artefakte zu vermeiden.
  Der Release-Bau von 2.0.48 wurde vor der Veröffentlichung angehalten.

## 2.0.47 — 27. September 2026

- Optionales Video-Upscaling im ELFIX-Desktop-Player unter Einstellungen →
  Wiedergabe → Videoqualität. Standardmäßig ausgeschaltet, während der Wiedergabe
  umschaltbar, ohne das Video neu zu laden oder anzuhalten.
- AMD FSR 1 mit EASU und RCAS für unterstützte AMD-, Intel- und NVIDIA-Grafik.
  Skaliert und schärft das Bild ohne KI oder Zwischenbildberechnung.
- NVIDIA RTX Video Super Resolution mit dem echten RTX Video SDK auf
  unterstützten RTX-Grafikkarten. Die optionale NVIDIA-Komponente wird nach
  Zustimmung zu ihren mitgelieferten Lizenzbedingungen aktiviert.
- Verarbeitung beim Vergrößern bis 4K. Bei Untertiteln, Mini-Player oder fehlender
  Unterstützung bleibt das Originalbild sichtbar; der Status erklärt den Grund.
  Ton, Fortschritt und Watchparty-Takt bleiben beim bestehenden Videoplayer.
- Neue Tests für Einstellungen, Grafikverarbeitung, Quellenwechsel, Spulen,
  Größenänderungen bei Pause und sicheren Rückfall auf das Originalvideo.

## 2.0.46 — 22. September 2026

- Die Suche schlägt beim Tippen vor, was gemeint sein könnte — Filme, Serien
  und Anime. Vier Quellen, die eine kurze Antwort geben: die Watchlist, die
  Schnellsuche des Anbieters, der eigene Metadaten-Cache (der kennt deutsche
  und Originaltitel, „froz" bringt also die Eiskönigin) und das Metadaten-Tor
  des Relays für alles, was ELFIX noch nie gesehen hat. Was eine Adresse hat,
  öffnet sich sofort; der Rest führt in die Suche. Ab zwei Zeichen, mit
  Pfeiltasten und Enter. Die Vorschläge des Relays brauchen ein Relay-Update.
- „Gemeinsam weiterschauen" zeigt denselben Titel nicht mehr zweimal. Wurde der
  eigene Eintrag an eine Runde gebunden, konnte er den Raum aufgestempelt
  bekommen, obwohl es den Eintrag der Runde schon gab — der lief dann mit den
  neuen Folgen weiter, der andere blieb stehen. Gebunden wird jetzt nur noch,
  wo es den Eintrag der Runde nicht schon gibt, und Ablagen, in denen zwei
  stehen, ziehen sich beim nächsten Raumzustand selbst gerade: einer bleibt der
  Eintrag der Runde, der andere zählt wieder privat weiter.
- Aktualisierte Abhängigkeiten: Electron 44.4.3 (Chromium-Sicherheitsfixes,
  schnellere Dateizugriffe im Paket) und hls.js 1.7.3.
- Neue Prüfungen vorschlagtest und raumdublettentest.

## 2.0.45 — 21. September 2026

- Der Vollbild-Knopf im Player greift auch nach dem Mini-Player wieder. Wer den
  Mini-Player aufmachte und danach zurück in den Player ging, konnte das
  Vollbild nicht mehr einschalten — der Knopf tat nichts. Dasselbe traf F11,
  Alt+Links und das Stummschalten der Seite hinter dem Player.
- Die Suche findet einen Titel jetzt auch unter seinem fremdsprachigen Namen.
  „Frozen" führte zu nichts, weil der Film bei den Anbietern „Die Eiskönigin —
  Völlig unverfroren" heißt; gesucht wird nun beides, und ebenso umgekehrt. Die
  Übersetzung kommt aus dem Metadaten-Tor des Relays (TMDB für Filme und
  Serien, AniList für Anime) und nur dann, wenn der eingegebene Begriff selbst
  nichts gefunden hat. Die Trefferliste sagt dazu, unter welchem Namen gefunden
  wurde.
- Neue Prüfungen minivollbildtest und fremdtiteltest.

## 2.0.44 — 21. September 2026

- Android und TV speichern Wiedergabefortschritt in der richtigen Reihenfolge.
  Veraltete Antworten aus Wiedergabe, Watchparty und Geräteabgleich ersetzen
  keinen inzwischen neueren Bestand mehr.
- Entfernte Watchparty-Titel werden nach dem Wiederverbinden auch auf Handy
  und TV aus „Gemeinsam weiterschauen“ gelöst. Position, Verlauf und
  Gesehen-Markierungen bleiben erhalten; Verbindungsabbrüche löschen nichts.
- Archivierte Raumtitel werden beim App-Start ebenfalls abgeglichen, auch
  wenn die Watchparty-Liste selbst bereits leer ist.

## 2.0.43 — 16. September 2026

- Watchparty: Der Folgenwechsel läuft weiter. Bisher startete die neue Folge
  kurz und ging sofort wieder aus — ein Player, der eine neue Quelle lädt oder
  auf den gemeinsamen Start wartet, meldet im Sekundentakt „pausiert", und das
  Relay hielt daraufhin alle an, die gerade losgefahren waren. Solch ein
  Ladezustand gilt jetzt als das, was er ist: Vorbereitung, bis der Host sich
  wirklich laufend meldet.
- Und der Wunsch der Runde überlebt den Wechsel: Lief sie vorher, läuft die
  neue Folge weiter. War sie ausdrücklich angehalten, kommt sie auf der neuen
  Folge gemeinsam zum Stehen, statt ungefragt zu starten. Dasselbe gilt für das
  Überspringen von Intro und Rückblick.
- Beitritt in eine laufende Runde: Wer dazukommt, hält sie nicht mehr an. Sein
  frisch geöffneter Player kündigt nichts mehr an, sondern fragt nach dem Stand
  der Runde — Stelle und Play/Pause — und übernimmt ihn. Vorher ging sein
  eigenes Losspielen als „Play" hinaus, die Runde hielt für die Abstimmung an
  und blieb nach Ablauf der Frist stehen.
- Im Protokoll steht jetzt bei jedem Play und jeder Pause, woher sie kam
  (Zuschauer, Runde oder Technik), dazu Beginn und Ziel eines Folgenwechsels
  und das Ergebnis jedes automatischen Starts.
- Die Änderungen am Relay wirken nach dem Relay-Update, die am Player nach dem
  Update des Rechners; Android und TV profitieren über das Relay mit. Neue
  Prüfungen rundenzustandtest und beitrittuebernahmetest.

## 2.0.42 — 15. September 2026

- Der ⇄ Knopf zum Hinzufügen in eine Watchparty steht jetzt auch da, während
  eine Folge im eigenen Player läuft. Bisher richtete sich die Kopfzeile allein
  danach, welche Ansicht offen ist — im Direktbetrieb zeigt die weiter auf die
  Startseite oder die Mediathek, von der aus die Folge geöffnet wurde, und der
  Knopf fehlte ausgerechnet dann, wenn es etwas hinzuzufügen gibt.
- Und er teilt auch wirklich die laufende Folge. Gefragt wurde bisher die
  Anbieterseite im Hintergrund; die steht während der Wiedergabe auf der
  zuletzt gelesenen Staffelseite, beim Hoster oder gar nicht mehr da.

## 2.0.41 — 15. September 2026

- Watchparty: Nach dem Autoplay-Wechsel auf die nächste Folge fährt die Runde
  wieder von selbst an. Was ein Player beim Laden ungefragt meldet – die Pause
  des Quellenwechsels, das kurze Anspielen der frischen Quelle, ein spätes
  playWhenReady vom Fernseher –, gilt nicht mehr als Tastendruck und reißt die
  gemeinsame Startverabredung nicht mehr ein. Vorher standen danach alle
  vorbereitet auf derselben Stelle, „pausiert und synchronisiert", und niemand
  fuhr los.
- Das Intro oder den Rückblick überspringt jetzt auch der Host über dieselbe
  gemeinsame Startverabredung wie ein Gast: alle halten am Ende des Segments,
  bestätigen und fahren zusammen wieder an. Freies Spulen bleibt daneben seine
  Sache.
- Läuft der Autoplay-Zähler auf mehreren Geräten gleichzeitig ab, lädt die
  wiederholte Vorbereitung die Folge kein zweites Mal und wirft die laufende
  Bereitschaft nicht weg.
- Die Relay-Änderung wirkt nach dem Relay-Update, die Player-Änderungen nach
  dem Update von Rechner und Android/TV. Neue Prüfung rundenechotest, dazu
  zwei Fälle in barrierstarttest.

## 2.0.40 — 15. September 2026

- Relay: Doppelte Mitglieder aus der Zeit vor dem Gerätenachweis verschwinden,
  sobald das Gerät sich unter seinem Namen wieder meldet; die Ersteller-Rolle
  eines Titels geht dabei auf die neue Kennung über – und über das Konto auf
  alle Geräte derselben Person. Rauswerfen und Herausnehmen funktionieren
  wieder. Wirkt nach dem Relay-Update.

## 2.0.39 — 15. September 2026

- Watchparty: Nach einem kurzen Verbindungsaussetzer pausiert der Player nicht
  mehr von selbst. Der Host wendet den Abgleich seines eigenen Stands nicht
  mehr an, und ein exakter Sprung, der nicht auf die Millisekunde sitzt,
  lässt den Player (Android/TV wie Rechner) nicht mehr angehalten stehen –
  Vorbereitung und gemeinsamer Start gehen mit dem erreichten Bild weiter.

## 2.0.38 — 15. September 2026

- Die Warteschlange des Raums springt erst an, wenn die Serie zu Ende ist –
  nicht mehr nach jeder Folge. Black Clover geht von Folge 7 auf 8 weiter,
  Game of Thrones aus der Warteschlange kommt erst nach der letzten Folge.
  Gilt am Rechner und auf Android/TV.
- Ein Start aus der Warteschlange legt keine doppelten privaten Einträge in
  „Weiterschauen" mehr an; der Eintrag bleibt an die Runde gebunden.
- Die Marke „Folge 23 ist da" auf den Karten ist wieder eine kleine Marke
  statt eines roten Balkens über die ganze Breite.

## 2.0.37 — 14. September 2026

- Watchparty: „Nächste Folge" nimmt jetzt verlässlich alle mit – egal, wer
  drückt. Der Fortschritt eines Geräts (bei 90 % rückt der eigene Eintrag auf
  die nächste Folge vor) verschiebt die Folge der Runde nicht mehr, solange
  jemand die laufende Folge schaut. Vorher galt die Runde dadurch schon als
  „bei Folge 2", der Nachziehtakt riss jedes Gerät einzeln dorthin, und ein
  echtes „Weiter" brachte nur den Drücker bei 0 s pausiert nach – die Folge
  schien neu zu starten, der Host kam nicht mit.
- Wer aus einer dem Relay unbekannten Ausgangsfolge nach vorn wechselt, nimmt
  die Runde mit; nachgeholt wird nur noch, wer hinter der Runde hängt.
- Die Änderung liegt im Relay (sync-server) und gilt damit für PC, Android und
  TV gleichermaßen; neue Prüfung folgenendetest.

## 2.0.36 — 13. September 2026

- Watchparty-Folgenwechsel behalten das gewählte Ziel: verspäteter Fortschritt
  und Herzschläge ersetzter Player setzen die Runde nicht auf die alte Folge zurück.
- Der Desktop öffnet bei fehlenden Hosterkacheln keine andere gespeicherte Folge
  als Ersatz und prüft beim Lesen, ob die Quelle zur gewählten Folgenseite gehört.
- Android und TV bleiben beim gemeinsamen Folgenwechsel in der Startabstimmung;
  veraltete Bereitschaftsmeldungen können den neuen Player nicht übernehmen.
- Der Autoplay-Countdown ersetzt die manuelle Nächste-Folge-Karte, damit die
  beiden Hinweise nicht übereinanderliegen.

## 2.0.35 — 13. September 2026

- Folgen gelten in der Auswahl erst nach dem normalen Abschluss ab 90 %
  inklusive Sehzeitprüfung als gesehen. Das bloße Starten gibt auf Desktop,
  Android und TV noch keine geschützten Folgentitel frei. Manuelle Haken
  und ihre Rücknahme bleiben erhalten.
- Beim Durchblättern der Staffeln im Desktop-Player läuft die aktuelle
  Folge weiter. Die Folgenliste lädt getrennt im Hintergrund; auch die
  Leertaste auf einem Staffel-Reiter löst keine zusätzliche Pause aus.
- Veraltete Staffelabrufe werden beim Verlassen des Players verworfen und
  ihre Hintergrundansichten zuverlässig geschlossen.

## 2.0.33 — 13. September 2026

- Filler- und Canon-Kennzeichnungen erscheinen jetzt auch bei Bleach und
  anderen Serien, deren Anbieter an englische Folgentitel noch eine absolute
  Nummer wie `[Episode 064]` anhaengt. Diese Anbieterangabe wird vor dem
  sicheren Staffelabgleich entfernt.
- Die Folgenauswahl am Desktop ist breiter und hat eine schlanke, zum dunklen
  Design passende Scrollleiste. Der Spoiler-Schutz steht in einer eigenen
  übersichtlichen Einstellungskarte.
- Geprueft mit der vollstaendigen Desktop-Suite, echten Electron-Tests fuer
  Folgenauswahl, Spoiler-Schutz und Filler-Labels sowie Android-Regressionen.

## 2.0.32 — 13. September 2026

- Fortschritt wird auch dann zwischen TV, Android und Desktop abgeglichen,
  wenn die Geraete nicht gleichzeitig eingeschaltet sind. Eine am Fernseher
  gesehene Folge erscheint beim spaeter gestarteten Rechner oder Handy als
  gesehen.
- Titelbilder und Folgenangaben werden zusammen mit dem Geraetebestand
  nachgereicht. Dadurch verschwinden leere Android-Bilder und ein bereits auf
  einem anderen Geraet gesehener Titel bleibt nicht faelschlich als „Neue
  Folge“ markiert.
- Unter „Meine Geraete“ steht live, welches andere Geraet gerade welchen Titel,
  welche Staffel und Folge schaut. Pause, Pufferung, Wiedergabeende und
  Verbindungsabbruch werden zeitnah aktualisiert; alte Anzeigen laufen
  automatisch ab.
- Der Live-Status ist Ende-zu-Ende verschluesselt und wird vom Relay nur
  weitergereicht, nicht dauerhaft gespeichert.
- Anime-Folgen zeigen jetzt „Manga-Canon“, „Filler“, „Canon / Filler“ oder
  „Anime-Canon“ in der Folgenauswahl auf Desktop, Android und TV. Die Angaben
  werden ohne Anmeldung von AnimeFillerList geladen und zwischengespeichert;
  unklare Zuordnungen bleiben bewusst leer.
- Geprueft mit Desktop-, Relay- und Android-Regressionen sowie Desktop- und
  Android-Debug-Builds.

## 2.0.31 — 13. September 2026

- „Naechste Folge“ und die direkte Folgenauswahl funktionieren in der
  Watchparty wieder zuverlaessig. Hat ein Geraet die Vorbereitung verpasst,
  reicht das Relay ihm die aktuelle Folge gezielt nach, ohne die uebrigen
  Teilnehmer erneut anzuhalten.
- Desktop und Android laden eine nachgeholte Folge zuerst pausiert und fragen
  danach den aktuellen Raumstand ab. Verspaetete Start-, Pause- oder
  Ladeantworten koennen eine neuere Folgenwahl nicht mehr ueberschreiben.
- Fehlgeschlagene Folgenwechsel bleiben nicht mehr unsichtbar: Die Apps melden
  eine unterbrochene Watchparty-Verbindung und lassen den Wechsel erneut zu.
- Die Android-Watchparty zeigt ihre Warteschlange nur noch einmal und trennt
  Serien/Filme und YouTube innerhalb derselben Karte.
- Neue verfuegbare Folgen werden in laufende Watchparty-Raeume nachgetragen.
  Das Bestätigungsfenster fuer geschuetzte Anbieter ist auf Desktop und Android
  klarer abgegrenzt und blockiert die Wiedergabe nicht mehr dauerhaft.
- Geprueft mit Desktop- und Relay-Regressionen, der Watchparty-Matrix (53/53),
  318 Android-Unit-Tests, Android-Lint sowie App- und Test-APK-Builds.

## 2.0.30 — 10. September 2026

- Die Android- und TV-Oberflaechen sind ueberarbeitet: groessere Titelbilder,
  klarere Karten und Schrift, abgestimmte dunkle Flaechen und eine dauerhaft
  erkennbare Auswahl in der Navigation. Am TV passen vier Poster nebeneinander;
  Kopfzeile und Titelbereich beruecksichtigen kleinere Bildschirme.
- Fokus und Touch reagieren ohne Nachwippen. Der dauernde Zoom der Titelbilder
  entfaellt. TV-Reihen bauen beim Nachladen hoechstens zwei Karten pro Schritt,
  statt den direkten Fokuswechsel mit sechs neuen Karten zu belasten.
- Beim Titelwechsel bleiben Bild, Text und Aktionen zusammen stehen, bis das
  neue Bild bereit ist. Verspaetete Antworten koennen eine neuere Auswahl nicht
  mehr ueberschreiben; fehlende Bilder bekommen einen passenden Platzhalter.
- Sicherungen behalten Kopien nach ihrem Zeitstempel. Nach einem Import werden
  Caches und laufende Anbieter aktualisiert; leere Anbieterlisten und die
  Android-Anbieterschalter bleiben erhalten.
- Beim YouTube-Reconnect kann das Schliessen der alten Verbindung die neue
  Sitzung nicht mehr abmelden.
- Android-Unit-Tests, Lint und Debug-Build geprueft. Neue Geraeteregressionen
  fuer Fokus- und Titelwechsel sind enthalten; eine Sicht- und Leistungskontrolle
  auf echten Handys und Fernsehern steht noch aus.

## 2.0.29 — 9. September 2026

- Die Warteschlange hat eine Suche. Im Reiter „Serien & Filme" laesst sich jetzt
  jeder Titel finden und vorschlagen - vorher ging nur, was ohnehin schon in der
  Watchlist stand. Gefragt wird dieselbe Abfrage wie in der grossen Suche, ueber
  alle Anbieter; darunter stehen bis zu acht Treffer mit Titel und Quelle.
- Gesucht wird erst, wenn es beim Tippen kurz ruhig ist, und eine ueberholte
  Antwort ueberschreibt die neuere nicht. YouTube-Treffer bleiben draussen -
  dafuer gibt es den zweiten Reiter.
- Geprueft mit der vollstaendigen Suite einschliesslich Relay.

## 2.0.28 — 9. September 2026

- Der Play-Knopf geht nach einem Folgenwechsel wieder. Er stand auf Play,
  obwohl pausiert war, und liess sich nicht druecken. Wer bei der
  Startverabredung absagt, gehoert nicht mehr dazu - bekam danach aber gar
  nichts mehr, weder den gemeinsamen Start noch eine Freigabe. Sein Player
  wartete weiter, und solange er wartet, ist die Bedienung gesperrt.
- Ein Absagender bekommt jetzt dieselbe Freigabe wie beim Fristablauf. Und sie
  kommt auch an: sie traegt die Folge der Runde, und wer noch bei der alten
  steht - genau der Absagende - fiel bisher durch die Folgenpruefung.
- Am Gluecksrad sitzt der Zeiger wieder auf dem Rand. Er war in festen Pixeln
  gebaut, die Scheibe waechst beim Drehen aber - die Spitze schwebte darueber.
  Er misst jetzt in Anteilen der Buehne und passt in jeder Groesse.
- Und es tickt zur Linie. Der Ton wurde angesetzt, wenn die Kante schon da war,
  und kam um die Puffer der Tonausgabe zu spaet. Vorgehalten wird jetzt um
  genau die gemessene Verzoegerung; der Anschlag des Zeigers laeuft nicht mit
  vor, der gehoert zum Bild.
- Geprueft mit der vollstaendigen Suite einschliesslich Relay.

## 2.0.27 — 9. September 2026

- Niemand haelt die Runde mehr neunzig Sekunden fest. Wechselte ein Gast die
  Folge, zog das Telefon in Sekunden nach - und der Rechner stand still, bis
  die Startverabredung von selbst aufgab. Solange ging gar nichts: der Player
  angehalten, „Warten auf alle", jeder Druck ins Leere.
- Der Grund war Schweigen. An zwei Stellen endete eine Vorbereitung, ohne der
  Runde etwas zu sagen: wenn eine neuere Nachricht sie ueberholt, und wenn die
  Ladefrist ablaeuft. Beide kehrten einfach zurueck, und alle anderen warteten
  auf eine Bereitmeldung, die nicht mehr kam.
- Wer nicht bereit werden kann, sagt jetzt ab. Das ist kein Aufgeben: die Runde
  startet ohne diesen einen, und der Nachziehtakt holt ihn wenige Sekunden
  spaeter auf die neue Folge. Aus neunzig Sekunden Stillstand werden ein paar.
- Geprueft mit der vollstaendigen Suite einschliesslich Relay.

## 2.0.26 — 9. September 2026

- Ein Folgenwechsel vom Gast bleibt jetzt stehen. Er kam an - die Raumkarte
  sprang auf die neue Folge und zweihundert Millisekunden spaeter zurueck auf
  die alte. Danach stand das Telefon allein bei der neuen Folge, der Rechner
  unbeirrt bei der alten, und der gemeinsame Start galt der Folge, die
  niemand gewaehlt hatte. Am Rechner stand „Warten auf alle".
- Der Grund war der Herzschlag. Er traegt die Folge der offenen Seite, und wer
  fuehrt, zieht die Runde damit nach - genau deshalb kommt ein Wechsel am
  Telefon ueberhaupt an. Waehrend einer Startverabredung ist das falsch: der
  Host laedt die neue Folge erst, sein Herzschlag traegt weiter die alte, und
  als Fuehrender ueberschrieb er im Sekundentakt das gerade verabredete Ziel.
- Solange die Schranke offen ist, entscheidet die Schranke.
- Neue Pruefung dafuer: der Gast blaettert weiter, der Host pulst zweieinhalb
  Sekunden lang mit der alten Folge. Ohne den Fix faellt sie mit demselben
  Bild wie auf dem Server.
- Geprueft mit der vollstaendigen Suite einschliesslich Relay.

## 2.0.25 — 9. September 2026

- Das Relay bleibt stehen. Es stuerzte alle fuenf Sekunden ab und kam neu
  hoch — sichtbar als „Verbindung weg" am Telefon, wechselnder Host,
  „Warten auf alle" und zwei Geraeten in verschiedenen Folgen. Nicht die
  Watchparty war kaputt, sondern der Boden darunter: jede Startverabredung
  wurde mittendrin weggerissen.
- Der Grund lag in der Ablage. Der Takt, der Nachzuegler holt, merkt sich, wen
  er wohin geschickt hat. Dieser Merker wurde mitgespeichert, kam als leeres
  Objekt statt als Map zurueck, und der naechste Takt fiel darueber. Der Dienst
  startete neu, las dieselbe Datei und fiel wieder — stundenlang.
- Er wird jetzt behandelt wie der Playerstand: beim Speichern faellt er weg,
  beim Laden entsteht er frisch. Das Zweite raeumt auch eine Ablage wieder auf,
  die schon beschrieben ist.
- Neue Pruefung dafuer, dass ein Neustart ueberhaupt vorkommt: sie bringt ihr
  eigenes Relay mit, haelt es an, beschreibt die Datei von Hand und sieht nach,
  ob es wieder hochkommt. Ohne den Fix stirbt es dort mit demselben Fehler wie
  auf dem Server.
- Geprueft mit der vollstaendigen Suite einschliesslich Relay.

## 2.0.24 — 9. September 2026

- Als Gast lässt sich das Intro wieder überspringen. Auf dem Telefon fiel die
  Meldung durch ein Schema, das nur „play", „pause" und „seek" kannte — sie
  verließ das Gerät nie. Der Player sprang örtlich, die Runde erfuhr nichts,
  und der nächste Abgleich holte den Gast zurück.
- Neue Prüfung für den Weg, den es bisher nirgends gab: der Gast wechselt die
  Folge. Der Host bekommt die Vorbereitung, beide werden bereit, der Start
  kommt gemeinsam, und die Hostrolle bleibt.
- Geprüft mit der vollständigen Suite (158 Prüfungen inklusive Relay), 17
  Electron-Suiten und 306 Android-Unit-Tests.

## 2.0.23 — 9. September 2026

- Beim Folgenwechsel wird jetzt wirklich jeder mitgezogen. Die Vorbereitung
  trägt die Kennung der neuen Folge und fiel dadurch bei genau dem durch, den
  sie holen soll — auf Android blieb deshalb jeder Gast stehen, während der
  Rest weiterschaute.
- Die Hostrolle bleibt über den Wechsel hinweg beim selben Gerät. Während der
  Startverabredung lädt jeder; wer lädt, ist nicht weg.
- Auf dem Telefon sitzt „Intro überspringen" und „Abspann überspringen" links.
  Rechts liegt die Karte „Nächste Folge" — im Abspann verdeckten sie sich.
- Das Glücksrad ist ein Rad geworden: Messingrand mit Nieten, gewölbte
  Scheibe, Nabe mit Glanz. Beim Drehen wird es groß, es tickt bei jeder
  Feldkante, der Zeiger schlägt an, und eine Begleitung zieht an, während das
  Rad ausläuft. Alle Klänge sind selbst erzeugt und folgen den Einstellungen
  für Bedienklänge.
- Es dreht fünfmal so lang (21 Sekunden); ein Haken „Schnell" macht daraus
  wieder gut vier. Die Länge gilt für den ganzen Raum, damit alle zugleich
  anhalten — ein Deckel im Client hätte ein Gerät eine Sekunde früher
  anhalten lassen.
- Geprüft mit der vollständigen Suite (158 Prüfungen inklusive Relay), 17
  Electron-Suiten, 305 Android-Unit-Tests und einem Gerätetest auf einem
  Galaxy S24 Ultra.

## 2.0.22 — 9. September 2026

- „Warten auf alle" bleibt nicht mehr stehen, wenn ein Gerät nur im Raum sitzt,
  ohne den Titel im Player zu haben. Erwartet wird beim Folgenwechsel, wer
  wirklich zuschaut; wer die neue Folge nicht aufbekommt, sagt jetzt ab, statt
  die Runde neunzig Sekunden festzuhalten.
- Wer eine Folgenvorbereitung verpasst — etwa direkt nach einem
  Wiederanschluss — wird vom gemeinsamen Start nachgeholt, statt auf der alten
  Folge sitzen zu bleiben.
- Der Spoilerschutz zählt jetzt auch den Verlauf: was die Mediathek als
  geschaut führt, gilt als gesehen. Was ELFIX nie mitbekommen hat, lässt sich
  in der Folgenliste selbst abhaken — je Folge oder ganze Staffel, mit
  Rücknahme. Die drei Schalter des Spoilerschutzes stehen dort ebenfalls;
  Mindeststand und Teilen gelten von Haus aus.
- Ein Gerät verliert beim Wechsel zwischen zwei Titeln derselben Runde nicht
  mehr seinen Playerstand; „Abgleichen" richtet sich wieder am Host aus.
- Jeder hat in der Warteschlange drei gewichtete Stimmen (3, 2 und 1), jedes
  Gewicht genau einmal. Sortiert wird nach der Summe. Ein Vorschlag vergibt
  keine Stimme mehr von selbst, und starten lässt sich jeder Eintrag.
- Optionales Glücksrad für die gemeinsame Entscheidung: die Punkte bestimmen
  die Segmentgrößen, jeder Vorschlag behält ein Stück. Das Los fällt im Relay,
  und alle sehen dieselbe Scheibe zur selben Zeit — auch wer mitten im Lauf
  dazukommt.
- Ein Gerät steht nach einer Neuinstallation nicht mehr zweimal in der
  Teilnehmerliste. Weggeräumt wird nur der eindeutige Vorgänger — gleiches
  Konto, gleicher Name, nicht verbunden; zwei echte Geräte einer Person
  bleiben beide stehen.
- Wer einen Titel eingestellt hat, bleibt auch nach einem Gerätewechsel
  dessen Ersteller und kann wieder Mitglieder entfernen.
- Geprüft mit der vollständigen Suite (158 Prüfungen inklusive Relay), 17
  Electron-Suiten und 305 Android-Unit-Tests.

## 2.0.21 — 8. September 2026

- Gemeinsame Warteschlange je Raum: jeder schlägt Titel vor, die Runde stimmt
  ab, und der gewählte Titel läuft danach für alle. YouTube-Runden führen ihre
  eigene Videoliste mit eigenem Zustand.
- Der Start der Warteschlange läuft zweiphasig: erst laden alle die neue
  Quelle, und erst wenn jedes Gerät sie bestätigt, wechselt die Runde. Meldet
  eines einen Fehler, kommt der Vorschlag zurück in die Liste und der bisherige
  Titel bleibt stehen.
- Der Miniplayer wirft niemanden mehr aus der Watchparty. PiP, Vollbild und der
  normale Player sind nur Darstellungen desselben Laufs: Raum, Geräte-ID,
  Player-Sitzung, Herzschlag und Hostrolle bleiben erhalten.
- „Nächste Folge · auf alle warten" bleibt nicht mehr hängen, wenn jemand seinen
  Player schließt. Wer eine Folge verlässt, zählt sofort nicht mehr als
  erwarteter Teilnehmer, und die Runde startet mit den übrigen.
- Das Intro darf jeder überspringen, nicht nur der Host — so wie jeder die Folge
  wechseln darf. Der Sprung läuft über dieselbe gemeinsame Startverabredung wie
  das Weiterlaufen; freies Spulen bleibt beim Host.
- Spoilerschutz für Folgentitel und Vorschauen auf Windows und Android, mit
  Gesehen-Markierung in der Folgenliste.
- Ein Gerät verliert beim Wechsel zwischen zwei Titeln derselben Runde nicht
  mehr seinen Playerstand; „Abgleichen" richtet sich wieder am Host aus.
- Geprüft mit der vollständigen Suite (157 Prüfungen inklusive Relay) und 17
  Electron-Suiten, alle grün.

## 2.0.20 — 8. September 2026

- Der Windows-Miniplayer läuft beim Stöbern auf Startseite, Suche und Mediathek
  weiter. Laufende Videos wechseln beim Minimieren automatisch hinein; Pause,
  Fokusverlust und Vollbild werden dabei berücksichtigt.
- Android-Handys aktivieren automatisches Bild-in-Bild beim Verlassen der App.
  Der Übergang pausiert weder das native Video noch die Watchparty vorzeitig.
- Große Entdeckungslisten auf Handy und TV halten nur ein begrenztes Fenster
  von Karten bereit. TV-Fokus, Nachladen und Scrollposition bleiben erhalten.
- Empfehlungs- und Metadaten-Caches werden im Hintergrund atomar geschrieben;
  während PiP bleibt die Übergabe großer Daten aufgeschoben.
- Überholte Suchanfragen werden abgebrochen, identische Abrufe zusammengelegt
  und erfolgreiche Ergebnisse zwölf Sekunden zwischengespeichert.
- Die Watchparty vermeidet zusätzliche Frame-Abfragen bei frischen Meldungen.
  Beim Stöbern überschreibt keine Anbieterseite den laufenden Player-Status.
- Videovorschauen aktualisieren sich auch bei fortlaufender Mausbewegung.
- Geprüft mit 13 Electron-Suiten, 292 Android-Unit-Tests und drei echten
  TV-Tests. Der erneute Handy-PiP-Gerätetest war durch die PIN-Sperre blockiert.

## 2.0.19 — 8. September 2026

- Öffentliche Skip-Daten für Intro, Rückblick, Abspann und Vorschau werden
  zusammengeführt, zwischengespeichert und im Player farbig markiert.
- „Nächste Folge“ erscheint ab erkanntem Abspann; ohne Daten bleiben 90 Prozent
  der Videolänge der Rückfall. Die Zeitleiste nennt den jeweiligen Abschnitt.
- Android-Watchparty: Der Verbindungsnachweis verwendet das erwartete
  Base64-Format und verhindert hängenbleibende Raumverbindungen.
- Mini-Player auf Windows und Android-Handy; Größenwechsel erhalten den Player.
- Echte Videovorschau beim Spulen, gespeicherte Untertitelwahl und gemeinsame
  Suchtreffer mit Anbieterauswahl. YouTube bleibt getrennt.
- Handy: Doppel-Tap für zehn Sekunden vor/zurück und horizontales Wischen mit
  Vorschau. Abbruch, Watchparty-Rechte und TV-D-Pad-Spulen werden berücksichtigt.
- Geprüft mit 136 Node-/Relay-Suiten, zwölf Electron-Suiten, 289 Android-Unit-Tests
  und echten Handytests für Gesten, Bildvorschau und den Mini-Player.

## 2.0.18 — 8. September 2026

- Gemeinsam weiterschauen behält gespeicherte Beitritte bei Verbindungsaufbau,
  Neustart und Geräteabgleich. Explizite Austritte werden mit Zeitstempel
  abgeglichen; leere Zustände älterer Geräte löschen keine Mitgliedschaften.
- Die Geräteübersicht zeigt Namen, Gerätetyp und Verbindungsstatus. Dafür
  müssen auch das Relay und die beteiligten Geräte aktualisiert werden.
- Der Player-Chat lässt sich über einen kleinen Pfeil am linken Rand öffnen.
  Die Qualitätsauswahl zeigt verfügbare Stufen oder einen verständlichen Status.
- Die separate YouTube-Watchparty verhindert verspätete Start-/Pause-Echos
  und überträgt SponsorBlock-Sprünge vom zuständigen Teilnehmer an die Runde.
- SponsorBlock unterstützt acht Kategorien einschließlich Nicht-Musik sowie
  automatisches Überspringen, manuelles Überspringen und farbige Markierungen.
- Return YouTube Dislike ergänzt geschätzte Dislike-Zahlen direkt bei YouTube;
  die Funktion lässt sich auf Desktop und Android ausschalten.
- Veraltete Electron-Navigationsaufrufe wurden ersetzt. Zusätzliche Tests
  prüfen Zustandswechsel, Geräteabgleich, Player und YouTube-Erweiterungen.

## 2.0.17 — 7. September 2026

Enthält alle Änderungen der zuvor durch Release-Prüfungen gestoppten Fassungen
2.0.14 bis 2.0.16. Der Player-Chat zeigt Uhrzeiten unabhängig von der
Systemsprache im deutschen 24-Stunden-Format. Der Chat-Test prüft Textschutz
und Uhrzeit getrennt unter englischer Sprache. Player-Testumgebungen ohne
Watchparty liefern einen inaktiven Chatstatus statt fehlender IPC-Handler.

## 2.0.16 — 7. September 2026

Enthält die Änderungen aus 2.0.14 und 2.0.15, deren Release-Prüfungen die
Veröffentlichung gestoppt haben. Lokale Dateiadressen werden bei der
IPC-Prüfung jetzt unabhängig von gleichwertiger URL-Kodierung verglichen.
Windows-Kurzpfade mit `~` funktionieren damit auch dann, wenn Node `%7E`
schreibt. Absender, Hauptframe und die erlaubte lokale Datei bleiben geprüft.

## 2.0.15 — 7. September 2026

Enthält alle unten beschriebenen Änderungen aus 2.0.14. Dessen Veröffentlichung
wurde durch einen Fehler im Windows-Testlauf verhindert.

Der Relay-Test zum Einzelbild-Abgleich bestätigt jetzt zuerst die Host-Rolle
und wartet auf verarbeitete Nachrichten. Zuvor konnte die zufällige Reihenfolge
zweier WebSocket-Verbindungen den Gast zum aktiven Host machen und den Test
fehlschlagen lassen. Die Prüfung des exakten Bildabgleichs bleibt erhalten;
die produktiven Host-Rechte werden nicht verändert.

## 2.0.14 — 7. September 2026

**Watchparty wartet beim Folgenwechsel auf die Runde.** Auch Gäste dürfen die
nächste Folge wählen. Die verbundenen Teilnehmer wechseln gemeinsam, laden
pausiert und starten erst nach ihren Bereitschaftsmeldungen. Abbruch, verspätete
Quellen und Wiederverbindungen können keinen veralteten Start mehr auslösen.
Die Host-Rolle wird auch bei nur einer Person zuverlässig an den Player gemeldet.

**Livechat im Player.** Ein links ausklappbarer Chat steht im eigenen Player auf
PC, Handy und TV bereit. Nachrichten und Entwürfe bleiben dem jeweiligen Raum
zugeordnet; Lesen und Schreiben stören die Player-Tastatursteuerung nicht.

**TV und Handy übersichtlicher.** TV-Karten, Kopfzeile und Fokusmarkierungen sind
klarer; der Zeitregler besitzt einen eindeutigen Rückweg zu Play/Pause. Auf dem
Handy gibt es größere Touchziele, einheitliche Abstände und dezente Animationen,
die ausgeschaltete Systemanimationen respektieren.

**Sicherheitsüberarbeitung.** Electron wurde aktualisiert, IPC und Navigation
sind enger begrenzt, und Medien laufen mit aktivierter Websicherheit. Android
prüft Player-Signale sowie Paket und Signatur heruntergeladener Updates.
Watchparty-Geräte verwenden private, an den Relay-Endpunkt gebundene Nachweise;
frei behauptete Kennungen oder gleiche Namen übertragen keine Rechte.

**Updatehinweis:** Relay und Clients müssen gemeinsam aktualisiert werden.
Alte Besitzrechte ohne privaten Nachweis werden nicht anhand des Anzeigenamens
übernommen; bei alten Raumzuständen kann eine manuelle Bereinigung oder ein
erneutes Einstellen des Titels nötig sein. Das öffentliche Relay wird separat
vom Betreiber aktualisiert.

Validiert: 125 Desktop-Testsuiten, 272 Android-Unit-Tests sowie echte Electron-
Player- und Chatprüfungen. Die abschließende Handy-/TV-Geräteprüfung der letzten
Korrekturen blieb wegen abgebrochener ADB-Verbindungen offen.

## 2.0.13 — 7. September 2026

**Aussehen neu geordnet.** Darstellung und Feinschliff sind in einer gemeinsamen
Ansicht mit verständlichen Kategorien und Erklärungen zusammengefasst. Die
Live-Vorschau verwendet die echte Oberfläche. Änderungen lassen sich direkt
vergleichen und rückgängig machen; Farbauswahl und eigene Farben sind übersichtlicher.

**Watchparty-Quellen bleiben beim Host.** Nur der Host darf Hoster und Fassung
ändern; alle angebotenen Sprachen bleiben für ihn verfügbar. Jeder Teilnehmer
darf die nächste Folge wählen. Der Wechsel wird direkt an die Runde gemeldet,
ohne doppelte Meldungen durch das Nachladen der Anbieterseite.

**TV-Player mit direktem Play/Pause.** Die mittlere Fernbedienungstaste schaltet
die Wiedergabe auch bei ausgeblendeter Leiste um. Play/Pause ist beim Öffnen
ausgewählt; angewählte Knöpfe und Menüs bleiben mit OK bedienbar. Fokusmarkierungen
sind deutlicher. Tonknopf und Lautstärkeregler entfallen am Fernseher, bleiben
auf dem Handy aber erhalten. Der Mauszeiger verschwindet mit der Player-Bedienung.

**Folgenlisten vervollständigt.** S.to zeigt Episodentitel auch bei klickbaren
Tabellenzeilen ohne Titellink. AniWorld bietet den Filme-Reiter samt Filmtiteln;
Android öffnet diese Filme weiterhin im nativen Player.

Dieses Release enthält außerdem die Trennung von YouTube unter „Weiterschauen –
Alle anzeigen“ aus der zuvor nicht veröffentlichten Version 2.0.12.

## 2.0.12 — 7. September 2026

**Weiterschauen trennt auch unter „Alle anzeigen“ YouTube von Serien und
Filmen.** Beide Bereiche haben eigene Reiter mit Anzahl. Die Startseiten-
Buttons öffnen direkt den passenden Reiter; gemeinsame Einträge bleiben
innerhalb ihrer Auswahl als Watchparty-Gruppe sichtbar.

## 2.0.11 — 7. September 2026

**Der Verlauf am PC öffnet deutlich schneller.** Tageszähler werden in einem
Durchlauf berechnet und Datumsformatierer wiederverwendet. Zeilen außerhalb
des sichtbaren Bereichs werden erst beim Scrollen gezeichnet. Suche,
Tagesgruppen und sämtliche Verlaufseinträge bleiben erhalten.

## 2.0.10 — 7. September 2026

**Watchparty: gleiche Videozeit nach dem Spulen.** HLS-Streams mit ungenauen
Segmentlängen bekamen bisher je nach Einstiegsstelle unterschiedliche Zeitachsen.
Desktop und Android verankern unterstützte Streams jetzt am tatsächlichen
Anfang. Android lädt bei einem neuen Sprung zusätzlich das vorherige Segment,
damit das gewünschte Bild auch erreichbar ist. Abgebrochene Ladevorgänge
vergiften diese Zeitreferenz nicht.

Auch Spulen im pausierten Zustand wird am gerenderten Bild des Hosts
ausgerichtet. Der Desktop berücksichtigt die Rundung an Bildgrenzen und
bestätigt die Bereitschaft erst mit dem tatsächlich dargestellten Zielbild.
Gäste können nicht mehr unbemerkt nur ihren eigenen Player
versetzen; Spulbedienung und Host-Wechsel berücksichtigen die aktuelle Rolle.

**Startabbruch nach dem Laden behoben.** Die vollständige Android-App reicht
die Teilnahme jetzt bis zum nativen Player weiter. Play wartet dadurch auf
den gemeinsamen Start. Alte Autostart-Versuche überschreiben keine neuen
Befehle mehr. Abbruch und Ladefehler lösen den wartenden Playbutton wieder
und verhindern einen verspäteten Start.

Das Einlesen der Folgenliste im Hintergrund meldet keinen falschen
Folgenwechsel mehr. Desktop und Relay schützen die Startvorbereitung auch
vor Befehlen anderer Folgen und Einstellungsänderungen während des Ladens.
Staffelwechsel mit gleicher Folgennummer werden korrekt erkannt.
Schnelles Play direkt nach Pause nutzt ebenfalls den gemeinsamen Start.

**Weiterschauen auf Android wählt die gespeicherte Folge automatisch.** Auch
wenn am Favoriten nur die Serienadresse gespeichert ist, werden die passende
Staffel und die konkrete Folge aus der Folgenliste geöffnet.

Geräteprüfung mit den vollständigen Apps auf Windows und einem per USB
angeschlossenen Galaxy S24 Ultra an AniWorld/VOE. Die Gerätetests von 2.0.9
verwendeten dagegen einen isolierten Player-Prüfstand und erfassten diese
Fehler der App-Anbindung nicht. Für den vollständigen Einzelbild-Abgleich
muss auch das Relay auf 2.0.10 aktualisiert werden.

## 2.0.9 — 7. September 2026

**Watchparty pausiert auf demselben Einzelbild und startet gemeinsam.** Desktop
und Android übertragen jetzt den Zeitstempel des tatsächlich dargestellten
Bildes. Dadurch wählen Chromium und Media3 auch bei Bildraten wie 23,976 fps
dasselbe Standbild, statt trotz gleicher Zeitanzeige benachbarte Bilder zu zeigen.

Beim Weiterlaufen wartet das Relay auf die bestätigte Bereitschaft der Player
und gibt anschließend einen gemeinsamen Startzeitpunkt vor. Eine Pause bricht
auch einen noch vorbereiteten Start ab. Verspätete Bereitmeldungen, alte Befehle
nach einem Folgenwechsel und Statusmeldungen aus der Vorbereitung können die
Wiedergabe nicht erneut starten oder auf die alte Startposition zurücksetzen.

**Die Playbuttons zeigen einen einheitlichen Zustand.** Desktop verwendet
zentrierte, einfarbige Symbole und einen abbrechbaren Wartezustand. Auf Android
zeigen der große Button und der Button in der Leiste dieselbe Aktion; Play und
Pause auf der Fernbedienung werden getrennt behandelt. Auch die Zeitanzeige
rundet auf beiden Plattformen gleich.

Auf einem echten Windows-PC und Galaxy S24 Ultra mit Videos bei 25 und
23,976 fps geprüft: zehn Pausen auf demselben Einzelbild, acht gemeinsame
Starts mit zuletzt unter 10 ms gemessener Wiedergabeabweichung sowie Abbruch
während der Startvorbereitung. 116 Testsuiten bestanden; die abschließenden
Button-Änderungen wurden zusätzlich gezielt und auf den Geräten geprüft.

2.0.8 wurde nicht veröffentlicht: Der neue Vorbereitungstest erkannte beim
frischen Windows-Checkout die CRLF-Zeilenenden nicht. 2.0.9 korrigiert die
Testauswertung für beide Zeilenenden; der getestete Anwendungscode bleibt gleich.

**Desktop, APK und Relay aktualisieren.** Die neue Startvorbereitung benötigt
das Relay aus dieser Version. Die Messungen gelten für dieselbe Videofassung
auf beiden Geräten; sie messen keine physische Display-Latenz.

## 2.0.7 — 7. September 2026

**Die Ausrichtung nach der Pause kam zur falschen Zeit — und danach gar nicht
mehr.** Nach einer Pause rücken alle auf die genaue Stelle des Hosts; ausgelöst
wird das von dessen Herzschlag. Seit dem gemeinsamen Start aus 2.0.5 bleibt der
Host nach einem Play aber noch einen Moment stehen und meldet genau das — das
Relay las darin eine Pause und schickte allen mitten in den Start hinein einen
Sprungbefehl. Schlimmer noch: damit war die Ausrichtung für diese Runde
verbraucht, und die danach folgende *echte* Pause richtete nie mehr aus.

An zwei echten Geräten gemessen: Rechner und Telefon standen nach einer Pause
**45,7 Millisekunden** auseinander — beide zeigten `2:45`, die Sekundenanzeige
stimmte, das Bild nicht. Und der Abstand blieb stehen.

Jetzt beginnt jede Pause wieder ihre eigene Ausrichtung, und während eine
Startverabredung läuft, wird nicht ausgerichtet.

**Das steckt im Relay** — auf den Geräten allein wirkt es nicht. Wer die
Watchparty benutzt, muss das Relay aktualisieren.

## 2.0.6 — 7. September 2026

**Beim Anhalten steht jetzt wirklich überall dasselbe Bild.** Die Stelle wurde
schon in 2.0.5 auf die Millisekunde genau übertragen — und trotzdem zeigten zwei
Geräte verschiedene Bilder. Der Grund lag nicht an der Zahl: wer die Pause
auslöste, sprang selbst nicht darauf. Sein Video blieb irgendwo zwischen zwei
Bildern stehen, wo die Wiedergabe zufällig endete, diese Zahl ging hinaus, und
alle anderen sprangen darauf und landeten auf dem Bild darunter — ein Video kann
nur Bilder zeigen, die es gibt. Die Empfänger waren untereinander immer
bitgleich; der Ausreißer war jedes Mal der, von dem die Zahl kam.

Jetzt geht auch er denselben Weg: wer die Stelle verschickt, springt auf sie.
Beim stehenden Bild kostet das nichts, und es ist der einzige Weg, auf dem am
Ende überall dasselbe steht — am Rechner wie am Telefon, obwohl beide
verschiedene Player benutzen.

Nachgewiesen mit einem neuen Prüfstand, der drei echte Player an einem echten
Relay laufen lässt, über einem Video, das seine Suchvorgänge ernst nimmt. Er
verlangt **exakte Gleichheit** und keine Toleranz: ein Bild ist entweder dasselbe
oder nicht.

## 2.0.5 — 7. September 2026

**In einer Runde fängt jetzt niemand mehr allein an.** Wer Play drückte, lief
sofort los, und die anderen holten auf — der Rückstand war die Laufzeit der
Nachricht plus Springen und Puffern, jedes Mal, und er blieb stehen, weil der
laufende Ausgleich erst bei fünf Sekunden eingreift. Jetzt bleibt auch der
Auslöser zunächst stehen: es wird ein gemeinsamer Zeitpunkt verabredet, alle
springen hin und machen sich fertig, und dann lassen alle zum selben Augenblick
los. Gemessen mit einer eingebauten Leitung von 12 gegen 95 Millisekunden je
Richtung: **8,5 Millisekunden** Abweichung statt rund 95 — ein Fünftel Bild.

**Beim Anhalten zeigten zwei Geräte dieselbe Sekunde und trotzdem ein anderes
Bild.** Dahinter steckten zwei Dinge. Die Stelle ging auf zwei Nachkommastellen
gerundet hinaus — aus 421,037 wurde 421,04, und zwar bevor die Zahl den Player
überhaupt verlassen hatte. Und niemand hat nachgesehen, wo der Sprung wirklich
gelandet ist: eine Stelle zu setzen ist kein Zuweisen, sondern der Anfang einer
Suche, und wo sie endet, steht erst hinterher fest. Jetzt geht die volle Zahl
hinaus, und der Empfänger misst nach und setzt bei mehr als zwanzig
Millisekunden genau einmal nach. Am Telefon galt dort bisher eine Toleranz von
anderthalb Sekunden — drei Dutzend Bilder.

**Und am Telefon geht es ohne Umweg zum Player.** Wer eine Serie antippte, bekam
erst einen eigenen Bildschirm: die Anbieterseite wurde hinter dem Ladebalken
gelesen, daraus eine Übersicht gebaut, und erst ein Tipp darin führte zum
Player. Am Fire TV waren das elf Sekunden Balken, um danach einmal OK zu
drücken. Der Player führt seine Folgen- und Staffelliste inzwischen selbst — er
steht jetzt sofort da, liest hinter seiner eigenen Anzeige und schlägt die Liste
auf, sobald sie da ist. Der Ladevorhang fällt überall dort weg, wo der eigene
Player übernimmt.

An Driftgrenzen, laufendem Ausgleich, Hostzeit-Abgleich und Beitritt wurde
nichts geändert.

## 2.0.4 — 7. September 2026

**Die Startkarte zeigt, worum es geht.** Die Beschreibung reist jetzt die ganze
Strecke mit: AniList und TMDB liefern sie, und die Anbieterseiten halten sie im
Attribut hinter „mehr anzeigen". Gefragt wird nur, was in den vorhandenen
Zwischenspeichern ohnehin schon steht — kein zusätzlicher Abruf, kein Eingriff
in Fortschritt oder Favoriten. Der Aufruf dafür war in 2.0.3 schon da, die
Brücke dahinter fehlte noch.

**Am Relay eine Lücke von wenigen Millisekunden.** Ein sich schließender Socket
gilt bereits als getrennt, bevor sein Abschluss den Stand entfernt — ein
Herzschlag eines Gastes genau in diesem Fenster ließ die Gnadenfrist
überspringen und den Host wechseln, obwohl er nur kurz weg war. Jetzt zählt
zusätzlich, ob die Verbindung wirklich noch steht.

## 2.0.3 — 7. September 2026

**Die Oberfläche gibt jetzt kurze Töne.** Einen für den Klick, einen für den
Dialog, einen für die Bestätigung — im Gerät erzeugt, nicht geladen. Der
Tonkanal geht erst bei einer echten Benutzeraktion auf, und gehört wird nichts
beim Überfahren, beim Tippen oder wenn das Fenster im Hintergrund liegt. In den
Einstellungen stehen ein Schalter und eine Lautstärke; aus ist aus.

**Die Startkarte hält lange Titel aus.** Sie bricht nicht mehr aus dem Rahmen,
sie nennt die verbleibenden Minuten statt nur des Prozentsatzes, und hinter dem
Poster liegt dessen eigene Farbe als Fläche. Der Knopf „Einstellungen" ist von
dort verschwunden — er stand neben „Weiter schauen" und „Details" und gehörte
nicht in dieselbe Reihe.

**Und die Auftritte, die fehlten**: die Reihen der Startseite und die Karten der
Einstellungen kommen gestaffelt, der Dialog hat eine eigene Bewegung, die
Meldung unten ebenso.

## 2.0.2 — 7. September 2026

**Die Geschwindigkeit ließ sich am Rechner nicht auswählen.** Der Grund lag
nicht am Tempo, sondern am Auswahlfeld: das aufgeklappte Menü eines `<select>`
zeichnet das Betriebssystem und nicht die Seite — und der Player läuft in einer
Ansicht, die im Fenster verschoben sitzt, also landete das Menü daneben. Dazu
kam ein zweites: Kopf und Leiste blenden sich nach knapp drei Sekunden aus, und
solange ein Systemmenü offensteht, kommt keine Mausbewegung mehr in der Seite
an. Die Leiste ging also weg, während man noch wählte, und nahm das Feld mit.

Alle fünf Felder der Leiste — Fassung, Hoster, Untertitel, Bildqualität, Tempo —
gehören jetzt der Seite. Sie halten die Leiste wach, solange sie offen sind, sie
zeigen mit einem Haken, was gerade gilt, und sie lassen sich mit Pfeiltasten und
OK bedienen. In ein Systemmenü kam ein Steuerkreuz nie hinein.

**Damit geht das Tempo auch in die Runde.** Die Strecke vom Player über das
Relay zu allen Geräten gab es seit 2.0.1 vollständig — sie wurde nur nie
ausgelöst, weil die Wahl gar nicht erst ankam.

**Gestartet wird jetzt gleichzeitig, nicht so schnell wie möglich.** Zwischen
"die Nachricht ist da" und dem ersten bewegten Bild liegen der Sprung, das
Puffern an der neuen Stelle und die Annahme des Befehls durch den Player — auf
dem Telefon ein paar Zehntel, am Fernseher gern eine ganze Sekunde. Wer auf die
Stelle von *jetzt* springt und sofort losfährt, ist um genau diese Spanne zu
spät, jedes Mal, und es bleibt für den Rest der Folge stehen: die Notbremse
greift erst ab fünf Sekunden. Jetzt wird ein Zeitpunkt verabredet: alle springen
dorthin, wo der Host gleich stehen wird, machen sich in der Zwischenzeit fertig
und lassen dann zusammen los. Wer zu spät fertig wird, bekommt die Verspätung an
der Stelle gutgeschrieben. Der Host verabredet nichts — er läuft schon und ist
die Vorlage.

**Beim Anhalten bleibt es, wie es war**: sofort und auf die Millisekunde. Dort
zählt das Bild und nicht der Zeitpunkt.

**Am Telefon stand die Bildqualität mehrfach da.** Eine Playlist führt dieselbe
Höhe oft mehrmals — einmal je Bitrate, je Codec —, und in der Liste standen dann
viermal "1080p" untereinander, zwischen denen sich nicht wählen ließ. Jetzt eine
Zeile je Stufe, die beste zuerst.

**Und die Folgenliste am Telefon sieht aus wie die am Rechner.** Vorher war es
eine einzige flache Liste: erst fünf Zeilen "Staffel 2 öffnen", dann die Folgen.
Wer eine Serie mit acht Staffeln aufmachte, musste erst scrollen, um zur ersten
Folge zu kommen, und wo man gerade war, stand nirgends. Jetzt eine Reiterzeile
oben, darunter die Folgen mit Nummer und Titel, die laufende hervorgehoben.
Gelesene Staffeln bleiben liegen — jede kostet einen Seitenaufruf.

**Kurze Ansagen gehen von selbst wieder weg.** "In einer Runde stellt der Host
das Tempo" ist nichts, was man wegdrücken muss; nach 1,2 Sekunden ist es weg.
Der Kasten in der Mitte bleibt dem vorbehalten, was wirklich eine Antwort
braucht.

**Die Fernbedienung kann mehr.** Stopp schließt den Player, der
Untertitelknopf öffnet die Spuren, Info weckt die Bedienleiste, und Links oder
Rechts gedrückt zu halten spult schneller, statt hundert einzelne Sprünge zu
machen. In jeder Liste steht das Steuerkreuz auf der Zeile, die gerade gilt.

## 2.0.1 — 7. September 2026

**Am Telefon wurde bei jedem Pausieren neu geladen.** Und weil in einer Runde
jedes Pausieren und Starten ein Sprung ist — der Befehl trägt die Stelle des
Absenders —, hieß das: bei jedem Takt der Runde ein paar Sekunden schwarzes
Bild. Der Grund war eine Zahl, die der Rechner hat und Android nicht: dort
werden seit jeher 60 Sekunden vorausgeladen und **30 Sekunden hinter der Stelle
behalten**, ExoPlayer behält von sich aus nichts. Ohne diesen Rückpuffer wirft
er beim Sprung alles Geladene weg und holt das ganze Stück neu — bei Vidmoly
sind das 15-Sekunden-Stücke. Jetzt gelten am Telefon dieselben Zahlen wie am
Rechner.

**Beim Anhalten sitzt die Stelle jetzt auf die Millisekunde.** Der Befehl trug
sie schon immer; gesprungen wird jetzt auch wirklich, und zwar genau — nicht
auf das nächste Schlüsselbild davor, was bei diesen Stückgrößen bis zu fünfzehn
Sekunden daneben liegen kann. Beim Weiterlaufen bleibt eine kleine Toleranz:
dort kostet ein Sprung mehr, als er einbringt.

**Abspielen und Pause stehen jetzt in der Mitte** — am Rechner und am Telefon,
dort wo der Blick ohnehin ist. Der Knopf geht mit der übrigen Bedienung und
tritt zurück, sobald der Ladekringel oder eine Meldung dort steht.

**In einer Runde spielen jetzt alle dieselbe Fassung.** Das war keine
Kleinigkeit: zwei Fassungen derselben Folge sind bei Vidmoly 1371 und 1376
Sekunden lang. Dieselbe Stelle ist dort schlicht nicht dasselbe Bild, und kein
Abgleich kann das einholen — wer verschiedene Dateien synchronisiert,
synchronisiert Zahlen. Was der Host wählt, gilt jetzt für die Runde: wer
beitritt, startet gleich damit, und wechselt der Host, ziehen die anderen nach.
Gibt der Hoster in dieser Fassung nichts her, bleibt es trotzdem nicht schwarz.

**Und das Tempo lässt sich einstellen — 0,5× bis 2×.** In einer Runde stellt es
der Host, für alle; bei den anderen steht es da und ist nicht anfassbar. Zwei
Geräte mit verschiedenem Tempo laufen unweigerlich auseinander. Die Rechnung
für den Einstieg zählt es mit: bei doppeltem Tempo ist die Quelle in derselben
Zeit doppelt so weit.

Fassung und Tempo wirken erst mit einem **aktualisierten Relay**.

## 2.0.0 — 6. September 2026

**ELFIX zeigt nur noch sich selbst.** Die Seiten von AniWorld, S.to und den
anderen werden weiter geladen, gelesen und wieder verlassen — gesehen werden
sie nicht mehr. Sie sind Werkbank, nicht Fenster. Gebraucht wird von dort
zweierlei: die Folgenliste und die Adresse hinter dem Hoster, und beides lässt
sich lesen, ohne es herzuzeigen. Aus der aufgelösten Adresse macht ein eigener
Player ein Bild — kein Rahmen im Rahmen, keine Werbeschicht, kein
Überlagerungsknopf, den erst ein Klick wegnimmt. HLS spielt hls.js, eine
einzelne Datei spielt der Browser selbst. Jede Navigation endet jetzt sichtbar:
eine Folge läuft, eine Serie wird zur Folgenauswahl, oder die eigene Oberfläche
kommt zurück.

**Der Player kann, was vorher der Anbieterseite gehörte.** Folgen, Hoster,
Fassung und Untertitel stehen in seiner eigenen Bedienung, dazu der Intro-Knopf,
die Karte zur nächsten Folge, ein Schalter für Autoplay und ein Fehlerkasten,
der über der laufenden Folge steht, statt sie zu ersetzen. Der Fortschritt wird
verbucht wie zuvor — dieselbe Rechnung, dieselbe Ablage, derselbe Rückblick —,
und gezählt werden nur Sekunden, die wirklich gelaufen sind. Filme und YouTube
behalten ihren bisherigen Weg.

**Am Telefon spielt derselbe Weg nativ.** Der Direktspieler auf Android zeichnet
seine Bedienung jetzt selbst, in den Farben und Abständen der App, statt drei
fremde Gestaltungen übereinanderzulegen. Alles ist mit dem Steuerkreuz
erreichbar, Fassung und Hoster stehen getrennt zur Wahl, und die Karte zur
nächsten Folge kommt ab neunzig Prozent statt dauerhaft über dem Bild zu hängen.

**Die Watchparty erreicht den eigenen Player.** Sie redete noch mit dem
Hoster-Rahmen: sie fragte auf „play", „pause" und „seek" ab, zurück kommt aber
für alle drei „anwenden", und sie sprang auf „springen" statt auf „hard-seek".
Am Rechner kam damit aus der Runde nichts an außer dem gemeinsamen Start, und
eine Notbremse gab es nicht. Die Teilnehmerleiste zeichnet der Player jetzt
selbst — seine Seite gehört uns.

**Der Start wartet nicht mehr auf den Werbefilter.** Dessen Aufbau lief bisher
genau dann los, wenn das Fenster entsteht; der Hauptprozess hat aber nur einen
Faden, und solange er Regeln baut, wartet jede Antwort an die Oberfläche hinter
ihm. Die Umwandlung läuft jetzt in einem eigenen Faden, und die Startlast
beginnt erst, wenn die Oberfläche steht. Auch das Leeren des
Anbieter-Zwischenspeichers hält den Start nicht mehr auf — warten muss nur, wer
die Anbietersitzung wirklich benutzt.

**Kacheln kommen und gehen sichtbar,** statt lautlos in einer neu gezeichneten
Liste zu erscheinen oder zu fehlen: ein vorgemerkter Titel fährt heran, ein aus
dem Weiterschauen entfernter zerfällt in Funken — beides erst nach
erfolgreichem Speichern.

**Und die Suche zeigt Bilder.** Sie standen längst neben dem Titel, im selben
Verweis, den die Suche ohnehin zerlegt; sie wurden nur nicht mitgenommen. Bei
AniWorld liefert die Schnellsuche keines — dort wird es von der Titelseite
nachgeholt, nach dem Zeichnen und je Adresse nur einmal.

## 1.91.9 — 4. September 2026

**Wer weiterläuft, wird angehalten.** Am Fernseher lief der Film weiter,
während Handy und PC pausiert waren — und nichts holte ihn je zurück. Für
diese Richtung gab es bisher gar nichts: die Driftmessung verlangt, dass
*beide* laufen (steht der Host, misst sie nicht), das Nachreichen gilt nur
dem, der selbst steht, und `pause` geht genau einmal hinaus. Wer den einen
Befehl verpasst — weil sein Player gerade neu lud oder die Leitung zuckte —,
lief danach für immer allein weiter. Das Relay hält die Pause jetzt nach: auf
die Stelle des Hosts, nur bei derselben Folge, nur an das eine Gerät und
höchstens alle drei Sekunden. Ein frisches Play der Runde hat Vorfahrt, damit
das Weiterschauen nicht mit einem Ruck anfängt, während der Player des Hosts
noch puffert.

**Und wer weiterblättert, nimmt alle mit.** „Ich geh am Handy eine Folge
weiter, PC und Fernseher machen nix." Dass die Runde einem Folgenwechsel
folgt, hing an einer einzigen Meldung, die das Gerät selbst schicken muss.
Kommt sie nicht an, erfährt die Runde davon nie: sie bleibt bei der alten
Folge, der Nachzügler-Takt zieht niemanden, und die Leiste zeigt „2 woanders".
Der Herzschlag dagegen kommt im Sekundentakt und trägt Folge und Adresse — die
Runde folgt jetzt ihm. Mitnehmen darf dabei jeder, nicht nur der Host. Wer neu
dazukommt, wirft die Runde damit nicht zurück, und wer ohnehin woanders stand,
zieht niemanden zu sich.

Beides wirkt erst mit einem **aktualisierten Relay**.

**Auch die Werbeschicht, die erst in der zwanzigsten Minute erscheint.** Am
Fernseher lagen manchmal noch Werbe-Overlays über dem Video. Beide
Werbeschichten-Skripte hängen an einem Beobachter, und der meldet nur *neue*
Knoten: eine Schicht, die beim Laden schon dasteht und später bloß sichtbar
geschaltet wird, hängt niemand ein. Nach den Nachschauen der ersten Sekunden
hielt sie nichts mehr auf. Jetzt wird im Fünf-Sekunden-Takt weiter
nachgesehen — und zwar billig zuerst: nur was gerade wirklich frei über allem
liegt, kostet ein Urteil. Am Urteil selbst ändert sich nichts, es gibt nur
einen zweiten Anlass hinzusehen.

**Die Folge hat einen Namen.** In der Übersicht stand einundvierzigmal
„Folge N" über „Staffel 1" — eine Liste aus Nummern, in der man nichts
wiedererkennt. Der Anbieter kennt den Titel; er steht in derselben Zeile wie
der Link. Jetzt steht er oben, die Nummer rückt in die zweite Zeile. Gelesen
wird nur aus einer Zelle, die sich selbst als Folgentitel ausweist — führt ein
Anbieter keinen, bleibt es bei „Folge N". Geraten wird nichts.

## 1.91.7 und 1.91.8 — 4. September 2026

Nachgetragen: zu diesen beiden Fassungen stand hier nichts. Der Code ist
derselbe, 1.91.8 hat nur nachgebracht, was in der Werkbank gescheitert war.

**Niemand bleibt auf einer alten Folge sitzen.** `navigate` geht einmal
hinaus; wer ihn verpasste, stand danach allein bei der alten Folge. Das Relay
vergleicht seitdem alle fünf Sekunden, wer wo steht, und schickt genau dem
einen Wechselbefehl, der woanders ist — mit Sperre, damit ein langsames Gerät
nicht im Takt eine neue Seite aufgerissen bekommt. Auslösen darf den Wechsel
weiterhin jeder. Dazu der Vorhang beim Mitziehen (wer geholt wurde, sah die
nackte Anbieterseite durchblitzen) und die Regel, dass ein Takt beobachtet und
nicht entscheidet: der Nachzügler-Takt wählt keinen Host mehr.

## 1.91.6 — 3. September 2026

**Wer nicht Host ist, bewegt niemanden mehr.** Spulte ein Zuschauer von Hand
an den Anfang, sprangen die anderen kurz mit und wurden gleich darauf wieder
zum Host zurückgezogen. Und die Teilnehmerleiste zeigte alle paar Sekunden bei
allen 0:00, dann wieder die richtige Zeit — auf dem Handy wie am Rechner.

Beides war dieselbe Zeile. Der Sprung selbst war längst abgesichert, das
**Play danach** nicht: es trug die Stelle dessen, der es ausgelöst hat, und
ging so an alle. Dieselbe Zeile schrieb die Stelle eines einzelnen Geräts
außerdem in die Anzeige **aller** Teilnehmer — ein Player, der beim Puffern
kurz „bin bei 0" meldet, setzte damit die ganze Leiste auf null, bis jedes
Gerät eine Sekunde später seinen eigenen Stand nachreichte.

Die Regel jetzt: **den Zustand — läuft, hält an — darf jeder ändern, die
Stelle kommt immer vom Host.** Eine Pause von einem beliebigen Gerät hält die
Runde also weiterhin an, nur eben an der Stelle des Hosts. Beim Folgenwechsel
gilt das nicht: eine neue Folge fängt bei null an.

Dazu die Unterscheidung, die vorher fehlte. 0:00 ist eine völlig gültige
Stelle — ein Player, der gerade lädt, meldet aber dieselbe Zahl. Die
Standmeldung trägt deshalb jetzt die Laufzeit mit: fehlen Stelle **und**
Laufzeit, während schon etwas Gültiges dastand, bleibt der bisherige Wert
stehen.

**Die Leiste wird erst ab drei Sekunden orange** statt ab zwei. Zwischen zwei
Playern liegt beim Puffern regelmäßig eine Sekunde, und eine Warnung, die fast
immer steht, sagt nichts mehr. Gemessen und ausgeglichen wird unverändert.

**Und auf dem Handy steht kein „Nächste Folge:" mehr** über den Karten. Die
vierzehn Zeichen schoben Staffel, Folge und Raum in den Umbruch; bei einem
langen Titel blieb vom Raum nichts übrig. Jetzt steht dort
„Staffel 23 Folge 16 · ⇄ Bangus".

**Der Sync-Teil wirkt erst mit einem aktualisierten Relay.**

## 1.91.5 — 3. September 2026

**Wer neu in eine Watchparty kommt, wirft sie nicht mehr zurück.** Gemeldet
waren zwei Dinge, und sie hatten dieselbe Ursache: die Fortschrittsleiste am
Handy sprang zwischen der richtigen Stelle und 0 hin und her, und wenn ein
Handy einer laufenden Runde beitrat, sprangen manchmal die anderen Geräte an
den Anfang.

Dahinter stand ein einziger Wert. Den Stand einer Runde führte das Relay in
*einem* Feld, und jedes Mitglied durfte es überschreiben — auch ein Gerät,
dessen Player gerade erst lädt und dabei „Position 0, Länge 0" meldet. Dieser
Wert ist aber nicht nur Anzeige: Er ist auch die Stelle, bei der ein Gerät
einsteigt. Ein beitretendes Handy zog damit die ganze Runde auf null, und die
anderen übernahmen das ungeprüft — bis ihr eigener Player eine Sekunde später
die richtige Stelle zurückschrieb. Daher das Springen.

Jetzt bestimmt **der Host** den Stand der Runde. Zwei Ausnahmen, beide nur nach
vorn: eine wirklich neuere Folge darf jedes Gerät melden — daran hängt, dass
eine abgehakte Serie zurückkommt —, und in einer Runde, in der gerade niemand
führt, gibt es nichts zu schützen. Die Stelle jedes einzelnen Geräts bleibt
davon unberührt; Teilnehmerleiste und Drifterkennung brauchen sie.

Zwei kleinere Wege in dieselbe Richtung sind mit zu: Ein Gerät, das der
laufenden Folge nur nachzog, galt als Folgenwechsel, sobald seine Adresse
anders geschrieben war — und setzte die Runde damit auf null. Und eine Pause
von einem Gerät, das nicht Host ist, schrieb dessen eigene Stelle als Stand der
Runde, wenn die des Hosts gerade unbekannt war.

Entschieden wird das im Relay und nicht in der App: so gilt dieselbe Regel für
Rechner, Handy und Fernseher, und kein Gerät kann sie umgehen. **Die Änderung
wirkt erst, wenn auch das Relay aktualisiert ist.**

## 1.91.4 — 3. September 2026

**Der Ladebildschirm behauptet nicht mehr, was gar nicht stimmt.** Gemeldet vom
Fernseher: der Film lief, und darüber stand „Der Player hat kein Video
geladen". Dahinter steckten zwei Dinge, und beide sind jetzt behoben.

**Die Ursache:** Der Autostart schickt sein Startskript in alle Rahmen der
Seite, und in einem Rahmen ohne Video bleibt es absichtlich still — dort ist
nichts anzuklicken. Gezählt wurde ein solcher Anlauf trotzdem als Versuch, und
danach wartete der Ablauf neun Sekunden auf eine Antwort, die es nie geben
konnte. Vier davon, und die Geduld war weg. Genau das passiert regelmäßig: die
Rahmen des Hosters entstehen nacheinander, im Protokoll „in 2 Rahmen", dann 4,
dann 5 — die Versuche wurden an Rahmen verbraucht, in denen der Player noch gar
nicht war. Jetzt zählt nur noch, worauf ein Player wirklich geantwortet hat.
Stille Anläufe laufen daneben weiter, bis ein eigener, weiterer Deckel greift.

**Und das Netz darunter:** Sollte die Ansage doch einmal erscheinen, während
das Video läuft, verschwindet sie von selbst. Die Messung sieht den Player
unabhängig vom Startablauf — rückt die Stelle zwischen zwei Messungen vor,
läuft das Video, und dann hat die Ansage kein Recht mehr, stehenzubleiben. Nur
aus der Fehleransage heraus: während der Balken läuft, geht der Vorhang erst
auf, wenn auch das Vollbild sitzt.

## 1.91.3 — 3. September 2026

**Der Autostart wartet nicht mehr blind zwölf Sekunden.** Anbieter ohne
eingebetteten Player — Filmo vor allem — ließen den Ladebalken bei „Player
wird geladen" jedes Mal die volle Frist absitzen, bevor der Klick auf die
Hosterliste kam. Gemessen: Filmo 12,2 Sekunden bis „nichts eingebettet",
AniWorld 0,5 Sekunden bis zum fertigen Player. Eine kurze Schonfrist plus eine
Probe, ob die Seite überhaupt noch einen Player bauen kann, kürzt den
Wartelauf jetzt auf wenige Sekunden — ohne den frühen Klick zu riskieren, den
diese Seiten gern an ein Popunder verlieren.

**Und eine zweite Form der Werbung im Rahmen des Hosters fällt jetzt auch.**
1.91.1 nahm das falsche Captcha und den Bonuskasten aus dem fremden Rahmen —
diesmal traf es einen Gewinnspielkasten in einem `iframe` ganz ohne Quelle,
bildschirmgroß, direkt über dem Video. Sein Inhalt bekommt kein Startskript,
und die bisherige Regel für fremde Rahmen verlangte eine Quelle, an der sie
einen fremden Wirt hätte ablesen können. Ein neuer Fall erkennt ihn jetzt an
Quelle, Freistellung und daran, dass in diesem Dokument etwas spielt — eine
echte Vollbildhülle bleibt unangetastet, denn die enthält das Video, statt
darüber zu liegen.

**Die Bildstufenwahl räumt ihre eigene Anzeige jetzt weg.** VOE quittierte das
Setzen der höchsten Qualität mit „Quality: 1080p" über dem Bild und ließ es
stehen, bis man die Bedienleiste zweimal antippte. VOE schreibt den Stil
dieses Feldes bei jeder Gelegenheit neu, deshalb wird jetzt der Text selbst
geleert statt nur die Sichtbarkeit — und über einen Beobachter statt eine
feste Frist, weil VOE die Anzeige erst Sekunden nach dem Umschalten schreibt.
Ein späterer Wechsel von Hand behält seine eigene Bestätigung.

## 1.91.2 — 2. September 2026

**Das Relay sagt jetzt auch, ob es Trailer kann.** Dass es läuft, zeigt es
seit 1.90.1 selbst. Offen blieb die Frage dahinter: zu einem Film, zu dem TMDB
einen deutschen Trailer führt, sagte ELFIX „kein Trailer hinterlegt" — das
Relay kannte das Feld nur nicht, und die App konnte das nicht wissen.

Jetzt steht „trailer" in den Merkmalen des Relays, und unter Einstellungen ›
Watchparty gibt es die Zeile **„Kann das Relay Trailer?"** mit einem Knopf.
Die Antwort nennt jeden Fall beim Namen: keine Adresse eingetragen, nicht
erreichbar, läuft mit Trailern, läuft ohne (dann fehlt ein Relay-Update), oder
läuft mit dem Feld, aber ohne TMDB-Schlüssel.

## 1.91.1 — 3. September 2026

**Die Werbung im Rahmen des Hosters — das falsche Captcha und der
Bonuskasten.** Zwei Meldungen vom Fernseher, dieselbe Herkunft: neben dem
laufenden Film ein Kasten mit „Herzlichen Glückwunsch!", einem Zähler auf 00:22
und „Fordern Sie Ihren Bonus an!" — und über dem Film eine ganze Fläche mit
„BESTÄTIGEN SIE, DASS SIE KEIN ROBOTER SIND", einem nachgemalten reCAPTCHA und
einem „Weiter". Wer darauf klickt, ist in der Werbekette.

Beide saßen im Rahmen des Hosters, und dorthin kam bisher nichts. Der
Werbeblocker kannte diese Stücke nur an vier Adressen — die sind umgezogen. Und
die kosmetische Filterung geht bewusst nur auf die Seiten des Anbieters: sie
bringt ein Stilblatt mit, und ein Stilblatt, das Werbeplätze ausblendet, ist
genau das, woran ein Hoster einen Werbeblocker misst. Er legt einen solchen
Platz als Köder aus und sieht nach, ob er noch da ist; am Ende steht dann „Ad
blockers are not allowed" statt eines Videos.

Deshalb jetzt ein zweites, viel engeres Verfahren, das in jeden fremden Rahmen
geht: kein Stilblatt, keine zusätzlich gesperrte Anfrage — der Hoster sieht
alles, was er zählt —, und der Player bleibt unantastbar. Es kennt drei Formen.

**Das falsche Captcha** erkennt es daran, dass die Seite den Satz „kein
Roboter" selbst anzeigt. Ein echtes reCAPTCHA malt ihn nämlich nie in die
Seite, sondern in ein eigenes Fenster von Google — dasselbe gilt für hCaptcha
und Cloudflare. Was ein Dokument selbst behauptet und wozu es kein solches
Fenster hat, ist keine Prüfung, sondern ein Bild davon. Echte Prüfungen bleiben
unberührt, auch die auf den Anbieterseiten.

**Den Kasten über allem** erkennt es an seiner eigenen Ansage: „Fordern Sie
Ihren Bonus an!", „Sie haben gewonnen", „Ihr Gerät ist infiziert". Das ist das
Einzige, was so ein Stück nicht wechseln kann, ohne aufzuhören zu wirken —
Adressen wechselt es täglich. Ein Text allein reicht nie: er muss dazu
freigestellt und vor allem anderen liegen. Auf den Anbieterseiten zählt er
weiterhin nur als zwei von vier Punkten wie jeder andere Werbetext.

**Und ein fremdes Fenster über dem Video** — aber nur dort, wo das Video
wirklich auf der Seite selbst liegt. Eine Zwischenseite der Hosterkette, die
den Player erst einbettet, hat keines; ihr Rahmen ist der Player und bleibt.

Geprüft wurde beides ohne Fernseher, an einem nachgebauten Dokument: die
Werbung muss verschwinden, und der Player, seine Bedienleiste, die
Qualitätswahl, ein echtes reCAPTCHA, ein echtes Turnstile und der eingebettete
Rahmen einer Zwischenseite müssen stehenbleiben.

## 1.91.0 — 2. September 2026

**Der Host führt die Runde — und bleibt es.** Drei gemeldete Fehler, eine
Wurzel: das Relay hat an mehreren Stellen etwas anderes geglaubt als den Host.

**Ein Gast konnte die anderen wegspulen.** Ein Sprung ging an alle hinaus,
gleich von wem er kam — den Stand der Runde änderte er aber nur beim Host. Wer
beitrat und sich dabei zurechtruckelte, riss die halbe Runde kurz mit sich, und
der nächste Ausgleich zog sie gleich wieder zurück. Jetzt bewegt nur der Host
die Runde durch Spulen. Am eigenen Player darf jeder spulen, wohin er will; wo
er steht, sehen die anderen wie bisher in der Leiste. Play und Pause von Gästen
wirken unverändert für alle.

**Der Fernseher blieb stehen, während alle liefen.** Ob ein pausiertes Gerät
sein Play nachgereicht bekommt — und was ein beitretendes Gerät hört —, entschied
der zuletzt verschickte Befehl. Der veraltet: die Pause eines Gasts wurde
vermerkt, sein späteres Weiterlaufen nicht. Danach stand dort „pausiert",
während der Host längst wieder lief, und ein Fernseher, der in dieser Lage
beitrat oder stand, startete nie. Jetzt zählt der wirkliche Zustand des Hosts.

**Und der Host wechselte bei jeder Folge.** Er war, wer die neue Folge zuerst
geöffnet hatte — es entschied also, wessen Hoster schneller lädt. Ein
Player-Neuladen oder ein Sprachwechsel reichte ebenfalls. Jetzt behält er die
Rolle; gewählt wird nur, wenn keiner da ist. Abgegeben wird sie, wenn er die
Folge oder den Titel verlässt, entfernt wird oder sie ausdrücklich übergibt.
Ein kurzer Verbindungsabriss zählt nicht dazu — zwölf Sekunden lang bleibt er
Host, danach rückt jemand nach, damit ein Gerät, das nicht wiederkommt, die
Runde nicht blockiert.

Geändert wurde allein das Relay. Damit gilt für Rechner, Handy und Fernseher
dieselbe Regel, und alle sehen dieselbe Host-Kennung.

**Die Fernbedienung sagt jetzt, wenn ein Filter ihr Manifest wegnimmt.** Auf
einem Gerät ließ sie sich in keinem Browser installieren, während sie es auf
allen anderen anbot — und die Selbstauskunft stand dabei vollständig auf grün.
Sie holte das Manifest selbst und meldete „gelesen"; das beweist aber nur, dass
die Datei erreichbar ist, und nicht, dass der Browser eines kennt. Ein
systemweiter Inhaltsfilter hatte den Verweis darauf aus der Seite entfernt,
bevor sie ankam. Geprüft wird jetzt zuerst der Verweis im Dokument, und die
Meldung nennt den Filter als Ursache statt „Chrome prüft noch".

## 1.90.3 — 2. September 2026

**Der Trailer läuft jetzt wirklich — 1.90.2 hat einen Fehler gegen den anderen
getauscht.** Damit der eingebettete Player überhaupt lädt, bekommt er seit
1.90.2 gesagt, auf welcher Seite er steht. Genannt wurde dafür `youtube.com` —
der naheliegende Wert, und der falsche. Damit behauptet der Rahmen, YouTube
bette sich selbst ein, und genau das lässt YouTube nicht gelten: Statt „Fehler
153" stand nun „Dieses Video ist nicht verfügbar — Fehlercode: 152 - 4".

Am Titel lag es nie. Nachgestellt wurde es mit einem Video, das jeder einbetten
darf; derselbe Rahmen, nur die genannte Herkunft unterscheidet sich:

| genannte Herkunft | Ergebnis |
| --- | --- |
| keine | Fehler 153 |
| `https://www.youtube.com/` | Fehlercode 152 - 4 |
| `https://elfix.local/` | spielt |

Es muss also eine fremde Seite sein, und dann taugt jede. ELFIX nennt jetzt
sich selbst — das ist die Wahrheit über den Rahmen, und `.local` ist genau für
Namen da, die nie zu einem Rechner im Netz gehören. Der Name einer echten
fremden Seite wäre eine Behauptung über jemand anderen.

Nachgewiesen nicht am Bild — eine dunkle Szene sieht aus wie ein Fehler —,
sondern daran, ob Videodaten fließen: mit der neuen Herkunft spielen alle fünf
geprüften Trailer, mit der alten und ohne keiner. Darunter der gemeldete Titel
sowie Trailer aus beiden Quellen, TMDB und AniList. Die Anbieteransichten
laufen in einer eigenen Sitzung und sind davon unberührt.

## 1.90.2 — 2. September 2026

**Der Trailer läuft jetzt auch wirklich.** Gefunden wurde er seit 1.90.1, im
Rahmen stand aber „Fehler bei der Konfiguration des Videoplayers — Fehler 153".
Das lag weder am Titel noch am Relay: die Oberfläche von ELFIX kommt von der
Platte, und ein Dokument von dort hat keinen Ursprung, den YouTube gelten lässt.
Der eingebettete Player prüft, auf welcher Seite er steht, findet nichts und
verweigert.

Jetzt wird es ihm gesagt — für genau die eine Anfrage, mit der der Rahmen
aufgeht, und nur auf der Sitzung des Fensters. Die Anbieteransichten sind davon
unberührt.

**Und ein Ausweg, falls ein Player trotzdem nein sagt.** Gesperrte Einbettung,
Altersfreigabe, eine Regel des Rechteinhabers — Gründe, die keine App behebt.
Unter dem Rahmen steht deshalb „Auf YouTube ansehen"; der Knopf in YouTubes
eigener Fehlerseite kann nichts öffnen, weil der Rahmen abgeschottet ist.

## 1.90.1 — 2. September 2026

**Der fehlende TMDB-Schlüssel nennt sich jetzt selbst — und blockiert nicht
mehr nach, wenn er nachgetragen wird.** Zwei Meldungen nannten bisher eine
Folge statt der Ursache: „ließ sich keinem Werk zuordnen" und „Dein
Metadaten-Dienst kennt noch keine Trailer — Relay aktualisieren". Beide traten
auf, wenn dem Relay schlicht der TMDB-Zugang fehlte: ohne ihn kommt es an Filme
und Serien gar nicht heran, findet kein Werk und liefert keinen Trailer. Wer
der Meldung folgte, aktualisierte ein Relay, das längst die neueste Fassung
hatte.

Das Relay sagt seinen Zustand in jeder Antwort mit; die App merkt ihn sich
jetzt und meldet stattdessen den Schlüssel — mit dem Hinweis auf die
Statusseite, wo dasselbe steht. Nur wenn sie es wirklich weiß: ohne Auskunft
vom Relay wird nichts behauptet. Anime bleibt außen vor, das kommt von AniList.

**Und der Nachlauf.** Ohne Schlüssel antwortet das Relay auf jedes Werk mit
„nicht gefunden", und das merkt sich die App fünf Tage lang. Wer den Schlüssel
danach einträgt, saß deshalb knapp eine Woche auf lauter Absagen, während die
Statusseite schon „eingetragen" sagte. Ein „nicht gefunden" ohne TMDB ist aber
kein Ergebnis, sondern eine fehlende Quelle: solche Einträge gelten jetzt als
hinfällig, sobald ein Schlüssel da ist, und werden einmal neu gefragt. Das gilt
auch für alles, was vor dieser Fassung gemerkt wurde — gerade wer den Fehler
erlebt hat, soll etwas davon haben.

## 1.90.0 — 2. September 2026

**Man sieht dem Relay jetzt an, dass es läuft.** Bisher gab es dafür drei Wege,
und alle drei setzten voraus, dass man an die Maschine herankommt und weiß,
wonach man sucht: `systemctl status`, `curl /health` samt JSON lesen, oder das
Protokollfenster unter Windows. Wer die Adresse in den Browser tippte, bekam
eine Zeile Text.

**Eine Statusseite.** Neu unter `/status` und — für Browser — schon unter `/`:
Zustand, Fassung, Laufzeit, Räume, Verbindungen, YouTube-Runden,
Geräteschlüssel, Fernbedienungen, Port, der Stand des Metadaten-Tors und die
Adresse, die in die App gehört, samt Knopf zum Kopieren und Weg zur
Fernbedienung. Sie fragt alle drei Sekunden nach; bleibt das Relay stehen, sagt
sie das und legt die alten Zahlen blass — sie stehen noch da, denn wer hinsieht,
will wissen, wobei es aufgehört hat, aber sie sehen nicht mehr wie aktuelle aus.

Was nicht daraufsteht: keine Raumcodes, keine Titel, keine Namen, kein Pfad zur
Ablage. Die Seite ist so öffentlich wie das Relay selbst.

**Ein Punkt in der Statusleiste.** Grün, solange das Relay antwortet, rot, wenn
nicht — unter Windows aus der Datei selbst heraus, unter Linux aus dem
`.deb`-Paket, das ihn bei jeder Anmeldung startet. Doppelklick öffnet die
Statusseite, Rechtsklick zeigt ein Menü. Dafür kam keine einzige neue
Abhängigkeit dazu: unter Windows PowerShell, unter Linux python3 mit GTK — was
auf diesen Maschinen ohnehin liegt. Fehlt es, fehlt der Punkt und sonst nichts.

**Beim allerersten Start geht die Seite von selbst auf.** Einmal, damit man
sieht, dass es läuft; danach nicht mehr. Abschalten lässt sich beides mit
`ELFIX_RELAY_LEISTE=0` und `ELFIX_RELAY_SEITE=0`.

**Im Linux-Paket** außerdem: ein Menüeintrag *ELFIX Relay*, der die Statusseite
öffnet, und eine Rückmeldung nach dem Installieren, ob der Dienst läuft. Beide
sehen den Port nach, statt 8787 zu raten.

**In der App** steht unter *Einstellungen › Watchparty* jetzt ein Knopf
*Statusseite öffnen*. Er beantwortet die Frage, die „Nicht verbunden" offen
lässt: liegt es am Relay oder an dieser Seite?

`/health` bleibt unverändert die Auskunft für Programme und nennt zusätzlich
`fassung`, `port`, `gepackt`, `laeuftSeitS` und `verbindungen`; unter `features`
steht `status`. `curl` auf `/` bekommt weiterhin seine Zeile Text.

**Zum Nachziehen:** Das Relay besteht aus mehreren `.js`-Dateien, und es sind
zwei dazugekommen (`status-seite.js`, `statusleiste.js`, `seite-zeigen.js`).
Wer aus dem Quelltext betreibt, kopiert wie immer alle.

## 1.89.2 — 2. September 2026

**„Kein Trailer hinterlegt" war die falsche Auskunft.** Zu einem Film, zu dem
TMDB einen deutschen Trailer führt, sagte ELFIX trotzdem, es gebe keinen.

Die Ursache lag zwischen App und Dienst: die Metadaten kommen vom eigenen
Relay (Einstellungen › Watchparty), und dort lief noch eine Fassung ohne
Trailer. Die App trug daraufhin „keiner" ein — und weil damit ein Wert
dastand, wurde nie wieder gefragt. Ein Relay-Update hätte nichts geändert.

Jetzt gilt: „kein Trailer" und „von Trailern noch nie gehört" sind zwei
verschiedene Antworten. Fehlt das Feld, bleibt der Eintrag unvollständig und
wird beim nächsten Öffnen neu gefragt.

Und die Meldung nennt den Grund: kein Metadaten-Dienst eingetragen, Dienst zu
alt (Relay aktualisieren), Titel nicht zugeordnet — oder es gibt wirklich
keinen.

**Wichtig:** Für Trailer muss auch das Relay auf 1.89.1 oder neuer laufen und
neu gestartet sein. Der TMDB-Zugang liegt dort, nicht in der App.

## 1.89.1 — 2. September 2026

**Der Trailer steht jetzt auch bei den Vorschlägen.** In „Filme für dich" und
„Serien für dich" bot das Menü nur „Auf die Watchlist" und „Als gesehen
abhaken" — dabei gehört er gerade dorthin: zu einem eigenen Titel ist die
Frage „vormerken oder nicht", zu einem Vorschlag ist die erste Frage „was ist
das überhaupt?".

Gefragt wird dafür mit Titel und Adresse statt mit einer Kennung aus der
Mediathek — ein Vorschlag hat keine. „Trailer ansehen" steht damit in beiden
Menüs: auf den eigenen Kacheln und auf den Vorschlägen.

## 1.89.0 — 2. September 2026

**Zu jedem Titel gibt es jetzt den Trailer.**

ELFIX holt ohnehin Metadaten zu jedem Titel — Genres, Besetzung, Laufstatus.
Der Trailer steht dort auch, bei TMDB zu jedem Werk und bei AniList zu jedem
Anime; benutzt wurde er bisher nicht.

Es muss dabei der Trailer sein und nicht irgendein Video: TMDB hängt an ein
Werk alles an, was jemand hochgeladen hat — Clips, Interviews, Featurettes —,
und der erste Eintrag der Antwort ist regelmäßig eine Szene aus der Mitte des
Films, die Handlung verrät, die man noch nicht kennen wollte. Gewählt wird
deshalb in vier Stufen: Trailer vor Teaser, deutsch vor englisch, der
offizielle vor dem nachgeladenen, und bei gleicher Art der neuere — zu einer
Serie ist die laufende Staffel gemeint und nicht die von 2013.

Abgespielt wird er im Fenster der App und nicht in der Anbieteransicht. Ein
Trailer ist kein Titel, den man schaut: er zählt nicht für die Statistik,
gehört in keine Watchparty und rührt den Verlauf nicht an.

Zu finden ist er an zwei Stellen: im Menü jeder Titelkachel („Trailer
ansehen") und im Verlaufskasten eines Titels, der jetzt eine Knopfreihe trägt
— **▶ Abspielen · ▷ Trailer · ♡ Auf die Watchlist**. Gibt es zu einem Titel
keinen Trailer, sagt das eine Zeile.

Nur am Rechner — auf Android fehlt er noch.

## 1.88.1 — 2. September 2026

**Der Autoplay-Schalter klebte auf YouTube über dem Video.** Er heißt „nächste
Folge von selbst starten", und die nächste Folge gibt es dort nicht — was nach
einem Video kommt, entscheidet YouTube selbst und hat dafür seinen eigenen
Schalter im eigenen Player. Er ist auf YouTube jetzt weg, am Rechner wie auf
Telefon und Fernseher (dort die Leiste mit „Nächste Folge" und Autoplay).

Gemessen und gemerkt wird davon unabhängig weiter: ein YouTube-Video zählt
nach wie vor in „Weiterschauen" und in der Statistik.

## 1.88.0 — 2. September 2026

**SponsorBlock: bezahlte Einschübe in YouTube-Videos werden übersprungen.**

Erkannt wird nichts. Was ein Sponsorenblock ist, haben andere gemeldet; ELFIX
holt das fertige Ergebnis aus dem offenen Katalog von sponsor.ajay.app und
springt. Ein eigener Erkenner wäre ein anderes Programm — und ein schlechteres,
denn er sähe nur dieses eine Video, während dort Tausende dasselbe längst
eingetragen haben.

Gefragt wird nur bei YouTube, und nur mit den ersten vier Zeichen eines
Kürzels: die Antwort umfasst dann tausende Videos, und der Dienst erfährt
nicht, welches gerade läuft. Bei jedem anderen Anbieter kommt gar kein Skript
in die Seite. Geht etwas schief — kein Netz, keine Antwort, nichts eingetragen
—, läuft das Video weiter, als gäbe es SponsorBlock nicht.

Sieben Schalter unter Einstellungen › Wiedergabe, auf Rechner, Telefon und
Fernseher dieselben: SponsorBlock aktivieren, Sponsoren, Eigenwerbung,
Interaktionen, Intros, Outros, Meldung anzeigen. Übersprungen werden von Haus
aus die ersten drei — ein Intro ist keine Werbung. Beim Sprung erscheint kurz
„Sponsor übersprungen · 27 Sek." mit „Rückgängig"; wer zurückspult, wird nicht
wieder weggeschoben, und auf dem Fernseher nimmt die Einblendung der
Fernbedienung nie den Fokus weg.

**Und in der YouTube-Runde darf man jetzt stöbern.**

Wer während einer laufenden Runde auf die Startseite ging — das nächste Video
suchen, in den Abos nachsehen —, wurde sofort ins Video zurückgeholt. Dieses
Zurückholen lud die Seite neu, der Player lief an und meldete Stelle und
Laufzustand: ein Blick auf die Startseite riss die ganze Runde mit.

Beides ist weg. Wer ein Video verlässt, stöbert: die Runde läuft ohne ihn
weiter, holt ihn nicht zurück, und er zieht auch niemanden mit. Öffnet er ein
Video, wird es wie bisher das Video der Runde — so sucht man gemeinsam das
nächste aus. Wer nur schauen wollte, kommt über „Zum Video" zurück. Die
Statuszeile sagt, was gerade gilt.

## 1.87.2 — 2. September 2026

**Zu einer Serie ohne Anime-Gegenstück läuft jetzt gar nichts statt irgendwas.**

Seit 1.87.1 wurde zu jeder Serie nach einem Opening gesucht, und wo der Titel
nicht traf, nahm ELFIX, was die Suche eben ausgeworfen hatte. Zu „Prison
Break" liefert eine Anime-Suche trotzdem Anime — und darunter lief dann ein
völlig fremdes Lied. Das war als Preis für die Musik zu jeder Serie angesetzt
und ist keiner: eine Serie, zu der es im Katalog nichts gibt, hat kein
Opening.

Der Grund fürs Raten fällt weg, weil die Zweitnamen jetzt mitgeholt werden.
Der Katalog führt die Serie als „Shingeki no Kyojin" und „Attack on Titan"
als Zweitnamen; gefragt wurde bisher nur nach dem Namen, und deshalb traf der
englische Titel nie. Verglichen wird jetzt gegen Name und Zweitnamen — trifft
keiner, bleibt es still. Als dieselbe Serie zählt noch die erkennbare
Fortsetzung („Shingeki no Kyojin Season 2"), nicht aber ein bloß angehängtes
Wort („Naruto Shippuuden" ist nicht „Naruto").

## 1.87.1 — 2. September 2026

Drei Fehler im Jahresrückblick, alle drei gemeldet und alle drei sichtbar.

**Unter der großen Zahl fehlte, worum es geht.** Da stand „25" und darunter
„hast du dieses Jahr mit ELFIX geschaut" — 25 was? „200 hast du 2026
angesehen" — 200 was? Die Einheit war da, bis die Zähl-Animation über die
Zahl lief: die schreibt bei jedem Bild den Text ihres Feldes neu, und die
Einheit lag im selben Feld. Sie hat jetzt ein eigenes, und wo ein Tag
gemeint ist, steht auch „1 Tag" statt „1 Tage".

**Zu Serien lief keine Musik.** Gefragt wurde nur, wo die Anbieter „Anime"
schrieben — und die schreiben bei einem guten Teil ihrer Anime „Serie".
Kurzzeitig durfte auch dort gefragt werden, aber nur mit genauem
Titeltreffer, und der trifft aus demselben Grund selten wie eh und je
(„Attack on Titan" gegen „Shingeki no Kyojin"). Jetzt wird zu jeder Serie
gefragt, und die Staffelangabe fällt vorher weg: „One Piece Staffel 21"
sucht nach „One Piece". Der Preis ist bekannt und in Kauf genommen — eine
Serie ohne Gegenstück im Katalog bekommt das Opening dessen, was die Suche
für ähnlich hält. Am Knopf steht, was läuft und aus welchem Anime; ein
Fehlgriff ist damit sichtbar. Zu Filmen wird weiterhin gar nicht gefragt.

**Und die Musik lief weiter, wenn man den Rückblick mit Escape verließ.**
Sie hing am Schließknopf; der Dialog schließt sich aber auch von selbst, und
dann spielte das Opening ohne Fenster und ohne Knopf, der es abstellt. Jetzt
endet der Ton mit dem Fenster, auf welchem Weg es auch zugeht.

Bleibt es trotzdem still, steht der Grund jetzt im Protokoll
(`[ELFIX MUSIK] …`): nicht gefragt, nichts gefunden oder kein Netz waren von
außen nicht zu unterscheiden.

## 1.87.0 — 2. September 2026

Im Jahresrückblick läuft die Musik jetzt zu jeder Karte, die einen Titel zeigt.

Bisher lief sie nur zur Serie des Jahres. Das war Vorsicht und keine Absicht:
das Titelbild hinter den Karten musste weichen, weil es auf Karte eins verriet,
worauf der ganze Rückblick hinausläuft — und Musik verrät dieselbe Pointe, nur
akustisch. Diese Sorge trifft aber nur Musik zu einer Karte, die noch gar nicht
dran ist. Aufgefallen ist das an „So hat dein Jahr begonnen": dort steht der
Titel groß auf dem Schirm, und dazu blieb es still.

Jede Karte spielt jetzt den Titel, den sie selbst zeigt — die Serie des Jahres,
den ersten und den letzten Titel des Jahres, den am häufigsten wiederholten.
Was zu hören ist, steht dabei gleichzeitig da; vorwegnehmen kann es nichts.

**Karten mit bloßen Zahlen wechseln nichts.** Sie haben keinen Titel, und dort
läuft weiter, was gerade läuft — sonst risse der Ton zwischen zwei Titelkarten
jedes Mal ab, und der Rückblick klänge wie ein Sender, der ständig umschaltet.
Aus demselben Grund fängt dieselbe Karte beim Zurückblättern nicht von vorn an,
und zwei Karten, die dasselbe Stück meinen, lassen es durchlaufen. Ein Wechsel
blendet über eine halbe Sekunde auf, statt zu knallen.

**Gefragt wird jetzt auch bei Serien.** Die Anbieter führen einen guten Teil
ihrer Anime als gewöhnliche Serie, und der Rückblick schwieg dort ohne Not. Was
dabei wegfällt, ist die Nachsicht der Suche: für alles, was nicht ausdrücklich
Anime ist, zählt nur der genaue Titeltreffer — sonst legte die Suche einer
Krimiserie das Opening irgendeines Anime unter, den sie für ähnlich hält, und
das wäre schlimmer als Stille. Zu einem Film wird weiterhin gar nicht erst
gefragt; der Katalog kennt nur Anime.

Der Ausweg bleibt und wird deutlicher: der Knopf oben rechts schaltet den Ton
für den Rest des Rückblicks ab und nicht nur für die Karte, auf der er gedrückt
wurde. Die Einstellung schaltet ihn ganz aus und verhindert schon die Anfrage,
das Schließen beendet ihn. Bleibt eine Suche ohne Treffer, ist das kein Grund
für Stille — dann läuft weiter, was schon lief.

## 1.86.0 — 2. September 2026

Der Jahresrückblick verrät seine Pointe nicht mehr — und hat dafür Musik
bekommen.

**Das Titelbild hinter den Karten ist weg.** Es gab zwei Anläufe, und beide
waren falsch. Zuerst trug jede Karte das Poster des Titels, von dem sie
handelte, und die Karten mit bloßen Zahlen gar keines — unruhig, gemeldet als
„sieht immer unterschiedlich aus". Dann trugen alle dasselbe, nämlich das der
Serie des Jahres. Einheitlich war es damit, und es verriet auf Karte eins,
worauf der ganze Rückblick hinausläuft: „dann weiß man ja schon, was man als
Serie hat."

Die Karte „Deine Serie des Jahres" ist die Pointe. Wer eine Serie geschaut hat,
erkennt sie auch weichgezeichnet. Zurück auf den ersten Zustand ist keine
Lösung — der war ja der Anlass für den zweiten. Einheitlich *und* ohne Verrat
geht nur ohne Titelbild: die Bühne trägt jetzt nur noch ihren eigenen Verlauf,
auf jeder Karte denselben. Die Poster stehen weiterhin auf den Karten, die von
einem Titel handeln, und fallen dort mehr auf als vorher, weil nichts mehr
dagegen anläuft.

**Und zur Serie des Jahres läuft ihr Opening.** Bei Anime — für Serien und
Filme gibt es keinen vergleichbaren Katalog, dort wird gar nicht erst gefragt.
Geholt wird es bei animethemes.moe; mitgeliefert wird nichts, und versteckt bei
YouTube abgespielt auch nicht.

Sie fängt genau dann an, wenn die Serie auf dem Schirm steht, und nicht früher.
Das ist derselbe Gedanke wie beim Titelbild: Musik verrät dieselbe Pointe, nur
akustisch — wer sein Lieblings-Opening nach zwei Takten erkennt, braucht die
Karte nicht mehr. Ein Knopf oben rechts schaltet sie ab, eine Einstellung
schaltet sie ganz aus (und verhindert dann schon die Anfrage), das Schließen
des Rückblicks beendet sie. Am Knopf steht, was läuft und aus welchem Anime —
die Zuordnung ist eine Heuristik, und ein Fehlgriff soll sichtbar sein statt
rätselhaft.

Findet sich nichts — kein Anime, kein Netz, kein Eintrag im Katalog —, bleibt
der Rückblick stumm und läuft weiter. Das ist genau der Zustand, den es vorher
gab; ein Rückblick ohne Musik ist kein Fehler.

## 1.85.0 — 1. September 2026

Nichts Neues zu sehen — die App rechnet nur weniger. Die Zahlen bleiben, wo sie
waren; das ist der Punkt.

**Der Rückblick rechnete neunmal, wo einmal reicht.** Die Reiterleiste bietet
nur Zeiträume an, in denen wirklich etwas liegt — ein Reiter, hinter dem nichts
steht, ist eine Enttäuschung mit Vorankündigung. Herausgefunden wurde das,
indem jeder Zeitraum einzeln durchgerechnet wurde: vier feste, einer je Jahr,
und danach noch einmal der gewählte.

Bei drei Jahren sind das neun vollständige Auswertungen über *alle* Sitzungen —
für eine Frage, die mit „ja" oder „nein" zu beantworten ist. Und zwar im
Hauptprozess, der solange nichts anderes tut, bei jedem Öffnen des Rückblicks
und bei jedem Klick auf einen Reiter erneut. Gemessen:

| Ablage | vorher | jetzt |
|---|---|---|
| 250 Sitzungen, 7 Reiter | 14 ms | 3 ms |
| 1000 Sitzungen, 8 Reiter | 42 ms | 12 ms |
| 5000 Sitzungen, 9 Reiter | 214 ms | 66 ms |

Gebraucht wird dafür keine zweite Rechnung, sondern eine, die schon da ist: die
Auswertung nennt ohnehin jeden Tag, an dem etwas lief — bereinigt und ohne
YouTube, nach genau denselben Regeln, nach denen auch gezählt wird. Ein
Zeitraum gibt etwas her, wenn einer dieser Tage hineinfällt.

Dass dabei dasselbe herauskommt, ist nicht behauptet, sondern gefahren: 1800
zufällige Ablagen durch beide Fassungen, null Abweichungen.

Zwei Kleinigkeiten aus derselben Ecke: der Favoritennachschlag lief für *jede*
Sitzung linear durch *alle* Favoriten — bei 5000 Sitzungen und 600 Favoriten
drei Millionen Vergleiche je Auswertung. Und das Dezember-Banner auf der
Startseite und der Eintrag in der Seitenleiste holten dieselbe Auskunft
getrennt, also zweimal dieselbe volle Auswertung je Aufbau der Startseite.

**Und abgeschaltete Reihen der Startseite werden nicht mehr gebaut.** Die drei
Weiterschauen-Reihen wurden immer gefüllt und danach gegebenenfalls
ausgeblendet. Wer eine davon in den Einstellungen abgeschaltet hat, ließ bei
jedem Aufbau der Startseite bis zu vierundzwanzig Kacheln bauen, die er nie zu
sehen bekommt — und sie standen anschließend unsichtbar im Dokument, mit ihren
Bildern und Zuhörern. Bei eingeschalteten Reihen ändert sich nichts.

Zwei Dinge sind bewusst geblieben, wie sie sind, weil die Messung sie nicht
rechtfertigt: der Wächter, der im Fünfsekundentakt prüft, ob sich am Bestand
etwas geändert hat, kostet bei 500 Einträgen 1,6 Millisekunden. Und die
Sitzungsdatei wird weiterhin eingerückt geschrieben — kompakt wäre doppelt so
schnell, aber bei einer üblichen Ablage sind das eine Millisekunde alle dreißig
Sekunden, und eine von Hand lesbare Datenablage ist mehr wert.

## 1.84.0 — 1. September 2026

Drei Meldungen zum Jahresrückblick, alle aus derselben Runde wie 1.83.0 — und
eine davon ist keine Politur, sondern ein Fehler, der nur manchmal auftrat.

**Die Knöpfe waren nicht immer zu sehen.** „Zurück" und „Weiter" hingen unten am
Inhalt: der Rückblick stand auf einer gewöhnlichen Seite, und die rollt. Bei
einer kurzen Karte passte das gerade noch aufs Bild; bei einer langen — der Mix
mit fünf Balken, die Monatsreihe, die Nebenbei-Liste — rutschten sie unter den
Falz. Genau deshalb „nicht immer": es hing daran, auf welcher Karte man stand.

Am Fernseher war es schlimmer als auf dem Telefon. Dort gibt es keinen Daumen
zum Schieben; man kommt an einen Knopf nur über den Fokus, und einen Knopf, den
man nicht sieht, sucht man nicht.

Ein Jahresrückblick ist auch keine Seite zum Rollen — er ist eine Folge von
Bildern, und da gehört die Bedienung jedes Mal an dieselbe Stelle. Jetzt nimmt
die Karte den Platz, der übrig bleibt, Punkte und Knöpfe stehen fest darunter,
und was in der Karte nicht aufgeht, rollt innerhalb der Karte.

**Der Hintergrund wechselte von Karte zu Karte.** Nachgezählt: einundzwanzig
Karten, davon zwölf ganz ohne Hintergrund und die übrigen mit fünf
verschiedenen Bildern. Jede Karte, die von einem Titel handelte, trug dessen
Poster; die mit bloßen Zahlen trugen nichts. Beim Blättern also Foto, leere
Fläche, anderes Foto in anderer Farbe.

Jetzt liegt hinter allen dasselbe Bild. Wo ein bestimmter Titel gemeint ist,
steht er weiterhin als Poster *auf* der Karte — dort fällt er auch auf, während
ihn als weichgezeichneten Hintergrund ohnehin niemand als „seinen" erkannt hat.
Und das Bild wird jetzt entsättigt statt verstärkt: sonst hinge die Farbe der
ganzen Bühne daran, welches Poster jemand zufällig als Serie des Jahres hat.
Auf beiden Geräten dieselbe Zahl.

**Und jedes Jahr sah aus wie das davor.** Beide Geräte bauten ihre Karten in
der Reihenfolge, in der sie im Quelltext stehen, und zeigten sie auch so: 2027
wie 2026, 2026 wie 2025 — dieselben Karten, dieselbe Folge, nur andere Zahlen
darauf.

Jetzt wird gemischt, mit der Jahreszahl als Saat. Das heißt beides zugleich:
verschieden von Jahr zu Jahr, und innerhalb eines Jahres immer gleich — wäre es
echter Zufall, sähe der Rückblick bei jedem Öffnen anders aus, und man könnte
niemandem zeigen, was man gerade gesehen hat.

Der Rahmen bleibt: der Auftakt eröffnet, das Finale schließt, und Zeit und
Folgen stehen gleich danach, weil sie den Maßstab setzen. Serie und Film des
Jahres fallen nie weg — sie wandern nur. Gezeigt werden höchstens acht der
übrigen Karten, und darin liegt der Unterschied: acht von dreizehn möglichen
sind eine Auswahl, dreizehn von dreizehn sind eine Liste. Wer wenig geschaut
hat, verliert dabei nichts, und die vollständigen Zahlen stehen ohnehin weiter
auf der Statistikseite.

Erfunden wird nichts: die Regel darf kürzen und ordnen, nicht hinzufügen. Sie
steht im geteilten Kern, und beide Geräte fragen sie — sonst erzählten zwei
Geräte denselben Rückblick verschieden.

Am Bau, nicht am Programm: ein Untermodul-Verweis auf einen Commit, den es
nirgends gibt, ließ seit fünf Tagen jeden Lauf vier Warnungen ausgeben; die
GitHub-Actions laufen wieder auf der Node-Fassung, die sie angeben; und der
Gradle-Zwischenspeicher wird zum ersten Mal überhaupt gespeichert — ein
zurückgelassener Daemon hielt die Sperrdateien offen, und das Archiv fiel
jedes Mal ganz weg.

## 1.83.0 — 1. September 2026

Eine Meldung, drei Punkte, alle zum Jahresrückblick — und einer davon deckte
auf, dass die Bilder aus 1.82.0 nie angekommen sind.

**Das Wrapped hatte auf dem Telefon und am Fernseher immer noch keine Bilder.**
Die Karten konnten seit 1.82.0 eines tragen: drei Schichten liegen bereit, das
Titelbild, ein Schleier darüber, der Text zuoberst. Nur war die Bedingung „wenn
ein Bild da ist" nie wahr.

Der Grund lag eine Ebene tiefer und war von außen nicht zu sehen. Am Rechner
bekommt die Auswertung eine Nachschlagefunktion mitgereicht — dort läuft sie im
selben Prozess wie die Favoriten. Android ruft dasselbe Modul über den Kern, und
durch diese Brücke passt JSON, aber keine Funktion; hinüber ging also nur der
Zeitraum, und jeder Titel kam ohne Bild zurück.

Jetzt geht eine Titeltabelle mit, die durch die Brücke passt. Geschlüsselt wird
sie im Kern und nicht in Java, mit derselben Normalisierung, mit der die
Auswertung ohnehin zwei Schreibweisen desselben Titels zusammenbringt — ein
zweiter Schlüssel wäre die Sorte Unterschied, die man erst ein Jahr später an
einem fehlenden Poster bemerkt. Nachgeschlagen wird über den Titel und erst
danach über die Kennung des Favoriten: seit die Geräte ihre Sätze austauschen,
trägt eine Sitzung vom Rechner eine Kennung, die es auf dem Telefon gar nicht
gibt. Die Bilder kommen aus denselben Favoriten wie die Kacheln der Startseite,
also ohne einen einzigen zusätzlichen Abruf.

**Am Rechner war die Bühne leer.** Sie war die flache Hintergrundfarbe, in der
Mitte drei Zeilen Text, ringsum nichts — und die Seiten ohne Titelbild, der Mix,
die Streak, die Nebenbei-Liste, hatten überhaupt keinen Hintergrund. Jetzt
derselbe Aufbau wie auf der Startseite: die Grundfarbe, darauf zwei weiche
Lichter in der Akzentfarbe, dahinter eine Schicht, die langsam driftet (26
Sekunden für einen Durchlauf — man sieht es nicht, man merkt nur, dass das Bild
nicht tot ist), darüber eine Vignette zur Mitte hin, wo die Zahl steht.

Das Titelbild selbst kam zu schwach durch: 22 Prozent Deckkraft unter einem
gleichmäßigen Schleier ergaben ein Grau, und ein Grau ist kein Bild — es ist nur
eine dunklere Karte. Jetzt 38 Prozent, auf beiden Geräten, und der Schleier ist
in der Mitte offen und nur zu den Rändern hin dicht. Dazu ein Schein hinter der
großen Zahl und um das Poster, und die Jahreszahl des Auftakts in der Größe, die
ihr zusteht — sie ist das Bild dieser Seite und stand da wie eine Zwischenzeile.

**Im Dezember stand der Rückblick nur da, statt aufzufallen.** Der Dezember tat
genau eines: er blendete den Eintrag in der Seitenleiste ein. Damit saß er als
neunter Punkt in einer Liste aus acht — dieselbe Farbe, dieselbe Höhe, dieselbe
Schrift wie „Verlauf" —, und einen neunten Punkt bemerkt niemand.

Die Einstellung und die Saison sind ab jetzt nicht dasselbe, und das ist die
Regel, nach der hier alles entschieden ist: wer die Statistik in den
Einstellungen selbst einschaltet, hat danach gegriffen — der bekommt weiterhin
einen Eintrag wie jeden anderen, der auf die Statistikseite führt. Nur der
Dezember ist der Fall, in dem ELFIX von sich aus etwas anbietet.

In der Saison trägt der Eintrag deshalb die Akzentfarbe, einen ruhigen Puls und
die Jahreszahl daneben (Anfang Januar geht es noch um das vergangene Jahr — ohne
sie wäre unklar, worauf man klickt), und der Klick führt geradewegs in die
Karten statt über die Statistikseite mit ihren Reitern und Ranglisten. Geht der
Rückblick nicht auf, bleibt sie der Rückfall.

Der Hinweis auf der Startseite ist ein Banner statt einer Zeile. Er war „dezent"
gemeint und wurde dadurch übersehen: derselbe Kartenrand wie die zwanzig Reihen
darunter. Jetzt mit eigener Höhe, Akzentrand, einem Licht, das darüberwandert,
einer Kopfzeile „Nur im Dezember" — und mit dem, was drinsteht, statt „Sieh dir
dein Jahr an": „23 h 5 min · 195 Folgen · 17 Tage". Ein Popup wird er trotzdem
nicht; auffallen heißt groß und hell, nicht ungefragt im Weg.

Auf dem Telefon und am Fernseher dieselbe Trennung: die Karte, die in den
Jahresrückblick führt, bekommt in der Saison den Akzent und dieselbe Kopfzeile.
Angefasst wird nur der Hintergrund und eine Zeile ganz oben — was in der Karte
steckt, am Fernseher der fokussierbare Knopf, bleibt unberührt.

Wann Saison ist, entscheidet weiterhin die geteilte Regel (1. Dezember bis
6. Januar) und nicht eine dieser Stellen. Die Zahlen ändern sich durch keine
Zeile davon; gerechnet wird nach wie vor in derselben Auswertung, aus der auch
die Statistikseite liest.

## 1.82.0 — 1. September 2026

Vier Meldungen, und drei davon betreffen den Fernseher.

**Die Mediathek war eine Sackgasse.** Ein Titel dort ist durch, und seine
gespeicherte Adresse ist die *letzte* Folge — ein Tipp darauf landete also am
Ende einer Serie, die man gerade zu Ende gesehen hatte. Auf dem Knopf stand
„Nochmal ansehen", und was kam, war der Abspann. Der Weg zum Anfang gab es
längst, nur im Aktionsmenü: mit einer Maus ein Rechtsklick, mit einem
Steuerkreuz drei Schritte.

Jetzt tut der Tipp, was auf dem Knopf steht: Staffel 1, Folge 1, und der
Eintrag zählt als weiterer Durchlauf. Er bleibt dabei in der Mediathek und
steht zusätzlich in „Weiterschauen". Genau einmal, und nicht bei jedem Tipp —
läuft der zweite Durchlauf schon, heißt „weiter" wieder weiter. Gezählt wird
am Ende: erst wenn die letzte Folge wieder durch ist, steht auf der Kachel
„2× gesehen".

**Das Wrapped auf dem Telefon hatte keine Bilder.** Am Rechner trägt jede Karte
ein Titelbild, heruntergedimmt und weich; auf dem Telefon stand ein grauer
Kasten mit linksbündigem Text. Dabei fehlten die Bilder nie — sie stehen in
derselben Auswertung, aus der die Zahlen kommen, es hat sie nur niemand geholt.

Jetzt: das Titelbild als Hintergrund (bei denselben 22 Prozent wie am Rechner,
mit einem Schleier darüber, damit die Schrift lesbar bleibt), ein Poster auf
jeder Karte, die von einem Titel handelt, mittig statt linksbündig, feste
Kartenhöhe statt Karten, die beim Blättern um die halbe Bildschirmhöhe
springen, und die große Zahl über ihrer Einheit statt daneben.

**Am Fernseher gab es den Jahresrückblick überhaupt nicht.** Er hing an der
Startseite des Telefons und war dort schlicht nicht aufzurufen. Zwei Wege
hinein: die Einstellung *Startseite → Rückblick*, die jetzt beide Geräte
schaltet — und der Dezember. Vom 1. Dezember bis zum 6. Januar steht der
Jahresrückblick von selbst da, auch wenn die Einstellung aus ist; dieselbe
Saison, die am Rechner den Eintrag in der Seitenleiste einblendet. Die Regel
dafür stand bisher nur im Hauptprozess und ist jetzt geteilt, damit „Dezember"
auf beiden Geräten dasselbe heißt.

Am Fernseher führt der Weg geradewegs in die Karten und nicht über die
Statistikseite: die ist eine Tabelle mit Ranglisten, und eine Tabelle liest
niemand aus drei Metern Entfernung. Die Knöpfe darunter sind fokussierbar,
„Weiter" hat den Fokus, und die Karte ist begrenzt — über die ganze Breite
gezogen wäre sie ein Band mit einem Wort in der Mitte.

**Beim Start am Rechner stand das Hauptfenster neben dem Updatefenster.** Das
Tor dafür gibt es seit 1.78.0 und es entschied auch richtig — umgangen wurde es
eine Zeile darüber: `ready-to-show` maximierte das Fenster, bevor jemand
gefragt hatte, ob es aufgehen darf, und `maximize()` zeigt ein verstecktes
Fenster mit. Maximiert wird jetzt erst unmittelbar vor dem Anzeigen. Der
Schönheitsfehler, dessentwegen früh maximiert wurde, bleibt trotzdem weg:
dazwischen liegt kein Bild.

## 1.81.0 — 1. September 2026

Am Fernseher starten jetzt auch Filme, und die Sprungtasten der Fernbedienung
blättern durch die Folgen statt durch die Anbieter.

**Filme starteten nicht.** Gemeldet vom Fernseher: AniWorld und s.to liefen,
filmo.to nicht. Der Grund stand nicht am Anbieter, sondern an der Weiche davor.
Wer einen Titel aus der Suche, den Vorschlägen, dem Kalender oder der
Entdeckung wählt, bekommt erst die Serienübersicht — und von dort führt jede
Folge in den begleiteten Start: Ladevorhang, Autostart, Vollbild. Ein Film hat
keine Übersicht. Er fiel aus dieser Weiche heraus und landete auf der nackten
Anbieterseite: kein Vorhang, kein Autostart, kein Vollbild. Den Hoster musste
man sich von Hand suchen — auf einem Fernseher, mit einem Steuerkreuz.

**Warum es so lange unauffällig blieb.** Die Startkette kann filmo.to längst;
sie klickt dort erst den Hoster-Chip und dann seinen Abspielknopf. Nur wurde
sie für einen Film nie scharf gemacht. Über „Weiterschauen" lief er trotzdem,
weil dieser Weg den Start selbst anstößt — dort kommt nur nichts an, was man
noch nie angefangen hat.

Was keine Übersicht bekommt, wird deshalb jetzt gestartet statt ausgestellt:
derselbe Vorhang, derselbe gespeicherte Stand wie bei „Weiterschauen". Die
Grenze ist eng gezogen — eine bestimmte Folge oder ein Film ja, eine
Serienseite ohne Folge nein (dort gibt es keinen Player, auf den zu warten sich
lohnte), YouTube nein (es bringt seinen eigenen Weg mit).

**Die Sprungtasten wechselten den Anbieter.** Das war die falsche Aufgabe für
sie: der Anbieter steht ohnehin auf der Startseite in seinem Rost, also einen
Druck entfernt. Die Folge davor dagegen war von der Fernbedienung aus gar nicht
zu erreichen. Vor und Zurück blättern jetzt durch die Folgen.

Vorwärts ist derselbe Weg wie die 9 und wie der Knopf in der Wiedergabeleiste.
Rückwärts gab es bisher niemanden, der ihn kannte — die Regel dafür steht neu
im geteilten Kern und nicht in Java: eine zweite Rechnung neben der ersten ist
genau das, woran die alte Taste 9 gescheitert war.

**Rückwärts ist die kürzere Regel.** Vorwärts muss geraten werden, wo eine
Serie aufhört; rückwärts steht die Grenze in der Adresse und heißt Folge 1.
Nicht abspielbare Nummern („[In E10 enthalten]") werden in beide Richtungen
übersprungen. Über die Staffelgrenze geht es nicht zurück: wie viele Folgen die
vorige Staffel hat, sagt keine der Auskünfte, die hier vorliegen — eine Zahl zu
raten hieße, auf einer Adresse zu landen, die es nicht gibt. Und am Anfang
einer Serie gibt es eine Auskunft und keinen Rauswurf: das Ende einer Serie ist
ein Ende, ihr Anfang ist keins.

**Auf dem Telefon ändert sich eins mit:** ein Film aus der Suche startet dort
ebenfalls hinter dem Vorhang. Am Relay und am Rechner ändert sich nichts.

## 1.80.0 — 1. September 2026

Am Fernseher ist die Anbieterseite ein Durchgang und kein Ort — jetzt auch,
wenn eine Folge zu Ende ist.

**Warum das am Fernseher anders sein muss.** Auf dem Telefon ist die
Anbieterseite ein Ort: man scrollt dort, wählt eine Folge, geht zurück. Am
Fernseher kommt man von der Startseite, der Ladevorhang liegt davor, die Folge
geht ins Vollbild — gesehen hat man die Seite dabei nie. Wer das Vollbild
verließ, stand bis hierher trotzdem darauf: eine fremde Seite mit fremder
Navigation, durch die sich ein Steuerkreuz mühsam bewegt und auf der die
nächste Werbekarte ohnehin nur wartet.

Sie fällt jetzt heraus, wie schon die Anbieterseite hinter der
Serienübersicht: was man nicht gesehen hat, will man nicht zurück. Der Weg
führt über dieselbe Stelle wie sonst auch, und die räumt alles Nötige ab —
Runde abmelden, Autostart abbrechen, Wiedergabe anhalten, Zählung der Sitzung
schließen.

**Vier Wege führen nach Hause:** Zurück, Escape und der Vollbildschalter der
Fernbedienung — und das Ende einer Folge selbst.

**Der letzte ist der heikle.** Nicht jeder Ausstieg des Players ist ein Ende:
zwischen zwei Folgen blättert der Autostart weiter, das Vollbild geht aus und
kommt gleich wieder. Vor allem aber kommt die nächste Folge nicht über das
Ende-Ereignis, sondern über den Zähler in der Wiedergabeleiste, und der
braucht seine Sekunden — in denen kein Merker steht. Ein Sprung nach Hause
hätte ihn abgeräumt. Gefragt wird deshalb vierfach, und keine der Fragen ist
eine Frist: läuft ein Folgenwechsel, ist ein Start scharf, steht das Vollbild
schon wieder, ist Autoplay an.

Damit bleibt genau ein Fall, den Autoplay nicht abfängt: die letzte Folge
einer Serie. Dort meldet sich der Folgenwechsel mit „keine nächste Folge", und
erst dort steht fest, dass nichts mehr kommt — also geht es von dort nach
Hause. Aber nur ohne Vollbild: denselben Weg nimmt der Knopf „Nächste Folge"
mitten in einer Folge, und wer ihn am Serienende drückt, will eine Auskunft
und keinen Rauswurf.

Ein Zugeständnis bleibt und sei genannt: läuft der Autoplay-Zähler außerhalb
des Vollbilds, ist die Anbieterseite währenddessen zu sehen. Den Zähler dafür
zu töten wäre der schlechtere Handel.

**Unberührt bleibt, was jemand absichtlich tut:** der Anbieterrost der
Startseite, „Beim Anbieter ansehen" aus der Übersicht, und der gehobene
Ladevorhang nach einem gescheiterten Start — dort muss etwas dastehen, sonst
steht man vor nichts.

Auf dem Telefon ändert sich nichts. Am Relay und am Rechner ebenso wenig.

## 1.79.0 — 1. September 2026

Der Kalender auf dem Telefon zeigte die falsche Woche, keine Bilder und eine
Bandwurmzeile statt der Fassungen.

**Das Datum war falsch, und zwar aus zwei Gründen übereinander.** Über der
Liste stand „Montag, 7. September", während Dienstag, der 1. September war.
Die Leiste stand fest auf Montag bis Sonntag, und das Datum dazu kam aus den
*Einträgen*: genommen wurde das Datum des ersten Eintrags dieses Wochentags.
Ein Anbieter kündigt aber nur nach vorn an — an einem Dienstag ist der nächste
Montag der in sieben Tagen. Der 7. September war also völlig korrekt, nur die
Antwort auf die falsche Frage. Dazu sprang die Auswahl auf den ersten Tag mit
Inhalt statt auf heute.

Die Woche wird jetzt gerechnet statt abgelesen: sie fängt heute an und läuft
sieben Tage — genau das Fenster, das der geteilte Lauf holt. Der erste Reiter
heißt „Heute" und ist vorausgewählt. Und weil derselbe Wochentagsname am
siebten Tag wiederkommt, entscheidet jetzt das Datum und nicht mehr nur der
Name, welche Einträge zu einem Tag gehören — eine Folge in einer Woche stand
sonst unter „Heute".

**Unter dem Wochentag stand die Anzahl der Einträge** — „Mo 22", „Di 16",
„Mi 30". Das liest sich wie ein Datum und ist keines. Dort steht jetzt der Tag
im Monat.

**Es gab keine Bilder**, obwohl jeder Eintrag eines mitbringt: die Karte war
eine Einstellungskarte, also Überschrift und Absatz. Sie hat jetzt ein Poster
links wie in „Meine Liste", und der Text daneben ist gegliedert statt gereiht —
Uhrzeit über dem Titel, Herkunft darunter, und jede Fassung auf einer eigenen
Zeile. Vorher stand alles in einem Absatz („S1E10 · Japanisch, Deutsche
Untertitel · Japanisch, Englische Untertitel · Aniworld") und brach mitten im
Namen um; der Rechner setzt die Fassungen aus genau demselben Grund einzeln.

**Und es lässt sich nach Fassung filtern, wie am Rechner.** Das ging bisher
nicht einmal im Ansatz: Android las nur `language`, und das ist die mit „ · "
zusammengeklebte Zeile — eine Zeichenkette ist keine Auswahl. Gelesen wird
jetzt `languages`; wo ein Anbieter nur die eine Zeile liefert, wird sie
zurückgedreht. Die Knöpfe stehen in der Ordnung des Rechners — deutsche
Synchronfassung zuerst, dann deutsche, dann englische Untertitel — je mit
Anzahl, und wer mehrere Fassungen trägt, steht unter jeder. Die Zeile erscheint
nur, wenn es an diesem Tag überhaupt mehr als eine gibt.

Die Wochenrechnung und die Fassungslogik stehen jetzt im Kalender-Modul statt
in der Ansicht und werden dort geprüft. Ein Datum, das um eine Woche daneben
liegt, fällt sonst erst dem auf, der es liest.

**Und die Werbung über dem Video fällt jetzt auch auf dem Telefon.** Gemeldet
mit einem Foto: ein Glücksspiel-Overlay mitten im laufenden Video, mit
Countdown und „Fordern Sie Ihren Bonus an!" — in einer App mit drei
Werbefiltern.

Die drei erreichen verschiedene Tiefen, und genau dazwischen saß die Lücke.
Der Adblocker sperrt Anfragen und kommt überall hin — aber hier gibt es nichts
zu sperren: der Hoster baut die Schicht mit eigenem Skript und liefert das Bild
vom eigenen Ursprung. Werbefilter und Kosmetik spielen über
`evaluateJavascript` ein, und das erreicht nur das oberste Dokument — genau
deshalb bringt ELFIX für die Spielerskripte überhaupt androidx.webkit mit. Die
Schicht über dem Video sitzt aber im Rahmen des Hosters.

Der einzige Weg auf Android, der in *jedes* Dokument einspielt, ist
`addDocumentStartJavaScript`, und den benutzt genau eine Klasse. Sie stand
hinter einer Fernseher-Abfrage, weil sie für den Fernsehstick geschrieben
wurde: dort läuft der Werbefilter nicht, er braucht drei Gigabyte. Für das
Telefon galt die Annahme, der Werbefilter decke es ab — und die stimmt nur
für das oberste Dokument. Die Sperre fällt; die Punktevergabe, die Schwelle
von vier Punkten und die geschützten Elemente (was ein Video, ein Captcha, ein
Eingabefeld oder einen fremden Rahmen enthält, wird nie angefasst) bleiben
unverändert.

Am Relay und am Rechner ändert sich nichts.

## 1.78.0 — 1. September 2026

Zwei Dinge: der Start am Rechner fragt jetzt zuerst nach Updates, und auf
Android bleibt die Startseite beim Laden stehen.

**Erst fragen, dann zeigen.** ELFIX startete am Rechner vollständig sichtbar,
lud danach das Update, schloss sich und startete neu. Wer gerade angefangen
hatte, etwas zu suchen, verlor es wieder. Die Reihenfolge ist jetzt umgekehrt:
das Hauptfenster entsteht weiterhin zuerst — es soll während der Prüfung schon
laden, sonst kostet das Warten Startzeit —, aber unsichtbar. Zu sehen ist es
erst, wenn feststeht, dass dieser Start der bleibende ist. Nebenbei fällt ein
alter Schönheitsfehler weg: bisher ging das Fenster in 1540×940 auf und sprang
gleich darauf ins Maximum.

Gibt es nichts Neues, erscheint das Fenster einfach — die Prüfung ist meist
schneller beantwortet, als die Oberfläche fertig lädt. Gibt es ein Update,
bleibt das Hauptfenster zu, ein kleiner Vorhang sagt „ELFIX 1.79.0 wird
geladen … 42 %", danach wird gesichert, installiert und neu gestartet. Der
Vorhang erscheint erst nach 400 ms: der häufigste Fall ist „kein Update", und
dann blitzt gar nichts auf.

Entschieden wird das in einem eigenen Modul, das sich ohne Fenster, ohne
Updateserver und ohne Netz prüfen lässt. Es hält zwei Zusagen: was einmal
offen ist, bleibt offen — ein Update, das nach dem Zeitablauf doch noch
gefunden wird, kann das Fenster nicht mehr zumachen —, und es gibt kein Warten
ohne Ende. Antwortet niemand, startet ELFIX trotzdem mit der installierten
Fassung. Die Sicherung vor dem Update bleibt unverändert an ihrer Stelle,
direkt vor der Installation.

**Und auf Android blitzte die Startseite beim Laden noch kurz auf.** Zwei
weitere Ursachen, und die zweite erklärt, warum ein *stiller* Neuaufbau
überhaupt zu sehen ist.

Ein Titelbild steht beim ersten Ansehen noch nicht in der Ablage; der Leser
der Folgenseite trägt es Augenblicke später nach. Solange `bild()` im
Vergleich der Seite stand, war jedes nachgereichte Cover eine „andere Seite" —
und das hieß: ganze Startseite neu, während die Anbieterseiten luden also
mehrfach hintereinander. Ein neues Bild ist aber kein neuer Aufbau. Jede
Kachel merkt sich jetzt ihren Bildkasten samt Maßen, und das Cover wird in die
Kachel geschrieben, die schon dasteht; steht dasselbe schon drin, geschieht
gar nichts.

Die zweite Ursache ist der eigentliche Fund: die gerettete Scrollstelle wurde
über `post()` gesetzt, also erst im nächsten Durchlauf des Hauptfadens. Das
erste gezeichnete Bild einer frisch gebauten Seite stand damit am
Seitenanfang, erst das zweite an der gemerkten Stelle — wer weiter unten war,
sah für ein Bild den Kopf der Seite, ganz ohne Animation. Gesetzt wird sie
jetzt vor dem Zeichnen statt danach, und das gilt für jeden verbleibenden
Neuaufbau.

Dazu der Kalender: die Woche kommt beim Start ebenso nach und baute bis
hierher die ganze Startseite neu, ohne jeden Vergleich. Sie bekommt denselben
eigenen Kasten wie die Vorschlagsreihen.

Was jetzt noch einen Neuaufbau auslöst, sind echte Änderungen am Bestand — ein
Eintrag kommt dazu, verschwindet, rückt eine Folge weiter. Nicht mehr das
Laden.

## 1.77.0 — 1. September 2026

Zwei Meldungen von der Startseite, zwei verschiedene Ursachen.

**Das Zittern beim Laden der Vorschläge.** Fünf Vorschlagsreihen werden im
Hintergrund geholt, und jede fertige Reihe meldete sich über
`empfehlungenGeaendert()` — das ging auf `seiteSammelnd()`, und das baut die
*ganze* Startseite neu: Titelbild, alle Kachelreihen, Anbieterrost, Kalender.
Alles wurde weggeworfen und neu angelegt, nur weil unten eine Reihe fertig
geworden war. Dazu die gerettete Scrollstelle, die erst einen Durchlauf später
wieder gesetzt wird — dazwischen steht ein Bild an der falschen Stelle. Fünfmal
hintereinander, während man draufschaut.

Jede Reihe hat jetzt ihren eigenen Kasten in der Seite. Wird sie fertig, wird
nur dieser Kasten gefüllt; alles darüber — und das ist alles, was man gerade
ansieht — bleibt dieselbe Ansicht an derselben Stelle. Die Seite scrollt nicht,
das Titelbild fängt seinen Wechseltakt nicht von vorn an, und die waagerechten
Reihen behalten ihre Stelle.

Gefüllt wird still. Dafür gehört auch `abschnittEinblenden` hinter dasselbe
Tor wie die übrigen Auftritte: es fängt bei Deckkraft null an, und die
abgelöste Reihe wäre sonst für ein Bild verschwunden — genau das Muster, das in
1.76.0 aus den Seitenwechseln geflogen ist. Und der Kasten reicht selbst bis an
den Bildschirmrand und holt sich den Seitenrand als Füllung zurück: sonst wäre
er die Falle, die er verhindern soll, denn die Kachelreihen ziehen sich mit
negativen Rändern bis an den Rand, und ein Kasten, der am Seitenrand endet,
hätte genau das abgeschnitten.

**Gewischt werden konnte nur auf der Schrift, nicht auf dem Bild.** Das lag
nicht an der Erkennung, sondern daran, wo sie lief.
`ViewGroup.dispatchTouchEvent` fragt `onInterceptTouchEvent` bei den Bewegungen
nur dann weiter, wenn ein Kind das erste Niedergehen angenommen hat. Auf der
Schrift tun das die Knöpfe „Weiter schauen" und „Meine Liste" — dort lief die
Erkennung. Auf dem Bild nimmt niemand etwas an, die Gruppe bekommt die
Bewegungen also selbst, und dort stand nur ein `return true`, das nichts
geprüft hat: der Finger wischte, und beim Loslassen passierte nichts.

Beide Wege laufen jetzt durch dieselben drei Schritte. Die Regel selbst steht
als eigene Funktion daneben — weit genug zur Seite und deutlicher zur Seite als
nach oben — und lässt sich damit ohne Finger prüfen. Die zweite Bedingung ist
die wichtigere: ohne sie bliebe ein schräg geführter Daumen, der eigentlich
scrollen will, am Titelbild hängen.

Beide Regeln stehen als Prüfung da und sind mutationsgeprüft. Der Neuaufbau der
Startseite und der leere Frame sind beide schon einmal zurückgekommen.

Am Relay und am Rechner ändert sich nichts.

## 1.76.0 — 1. September 2026

Das Zucken auf Android war zweimal am Auslöser behoben worden und kam zweimal
zurück. Diesmal ist der Neuaufbau selbst weg.

**Die Einstellungen werden nicht mehr weggeworfen.** Achtzehn Handgriffe und
drei Hintergrundmelder liefen über `settingsNeuZeichnen()`, und das ging über
`showSettings()`, und das fängt mit `content.removeAllViews()` an: ScrollView,
Karten, Texte, Schalter und Eingabefelder wurden bei jedem umgelegten Schalter
verworfen und neu angelegt. 1.74.0 rettete die Scrollposition, 1.75.0 den
Fingerabdruck — beide Male blieb der Neuaufbau stehen, und mit ihm das
Flackern, der verlorene Fokus und der Sprung im Layout.

Die Seite wird jetzt genau einmal gebaut. Was sich ändern kann, meldet sich
beim Bauen mit einem Auffrischer an; eine Änderung schreibt danach nur noch
Text, Schalterstand und Sichtbarkeit an denselben Ansichten fort. Eine
TextView, die dasselbe zeigen soll wie eben, wird gar nicht erst angefasst —
genau diese Messdurchläufe stehen sonst als Spitzen in `gfxinfo`. Der
Fingerabdruck ist ersatzlos gelöscht: er verschluckte Änderungen, sobald er
eine Stelle vergaß, und gebraucht wird er nicht mehr. Strukturell neu gebaut
wird nur noch, was wirklich seine Gestalt ändert — die Raumliste der
Watchparty, in ihrem eigenen Kasten. Knöpfe, die kommen und gehen („Löschen",
„Dieses Gerät trennen"), stehen immer da und werden ein- und ausgeblendet. Ein
Eingabefeld wird nur nachgeführt, wenn niemand darin schreibt. Scrollposition
und Fokus überstehen einen Seitenwechsel, weil es dieselben Ansichten sind.

**Und der zweite Teil, der bisher gar nicht angefasst war.**
`Bewegung.seitenAuftritt` stellte die fertige Seite durchsichtig und fing die
Bewegung erst im nächsten Durchlauf des Hauptfadens an — dazwischen liegt
mindestens ein gezeichnetes Bild, in dem Kopf- und Fußleiste stehen und die
Mitte leer ist. 1.75.0 hat das nur für die allererste Seite umgangen; jeder
gewöhnliche Seitenwechsel lief weiter hindurch. Dazu kam die Staffel: jeder
Abschnitt bekam seinen eigenen Auftritt ab Deckkraft null, 38 ms versetzt, bis
zu acht Stufen — über 300 ms unvollständiger Inhalt.

Deckkraft ist deshalb aus dem Seitenübergang heraus. Was bleibt, ist ein Weg
von 24 dp; er braucht keine Breite und damit keine Messung, also lässt er sich
sofort setzen statt im nächsten Durchlauf. Während eines Seitenaufbaus bekommen
die Teile keinen eigenen Auftritt mehr — dass man woanders ist, sagt der Weg
der Seite, und zwei Bewegungen für einen Vorgang sind eine zu viel. Die Regel
„kein Seitenauftritt fängt bei Deckkraft null an" steht jetzt als Prüfung da,
damit sie nicht ein drittes Mal zurückkommt.

**Der Titelhintergrund lässt sich wischen.** Nach links weiter, nach rechts
zurück. Abgefangen wird erst, wenn der Finger die Schwelle des Geräts
waagerecht überschreitet und deutlicher quer als hoch fährt: bis dahin bleibt
jeder Tipp bei „Weiter schauen" oder „Meine Liste", und das senkrechte Scrollen
gehört weiter der Seite. Die Punkte darunter ziehen mit, und der
Fünfzehn-Sekunden-Takt fängt von vorn an — wer von Hand blättert, hat gerade
hingesehen.

**„Gemeinsam weiterschauen" ist auch in „Meine Liste" eine eigene Liste.** Die
Startseite trennt beides seit jeher in zwei Reihen; unter „Meine Liste" standen
sie zusammen, und ein Titel, den man mit jemandem schaut, stand mitten zwischen
den eigenen — mit einem Stand, der nicht der eigene ist. Geschieden wird am
Watchparty-Raum, mit derselben Frage wie auf der Startseite, damit ein Titel
nicht auf der einen Seite hier und auf der anderen dort steht. „Alle anzeigen"
an der Startseiten-Reihe führt jetzt in den richtigen Reiter.

Am Relay und am Rechner ändert sich nichts.

## 1.75.0 — 31. August 2026

Nachgetragen: der Eintrag hat beim Release gefehlt.

Die Android-App zuckte an zwei Stellen, beim Starten und in den Einstellungen.
Beim Starten lag zwischen dem Startbild des Systems und der Startseite eine
Lücke, in der nur Kopf- und Fußleiste standen — am Telefon rund 130 ms, auf dem
Emulator 700 ms. Die erste Seite bekommt seither keinen Auftritt mehr: beim
Start ist niemand irgendwohin gegangen, den Übergang hat das Startbild schon
gemacht.

In den Einstellungen verglich der Wächter `geraete.zustand().toString()`, also
den ganzen Abgleichzustand als JSON. Darin steht `lastSync` in Millisekunden,
während die Karte davon Stunde und Minute zeigt — die Zahl war bei jeder
Meldung eine andere, der Vergleich fand also immer einen Unterschied, und jede
Meldung baute die Seite neu. Verglichen wurde danach an den Werten, die die
Seite wirklich hinschreibt.

Beides hat den jeweiligen Auslöser behoben und nicht den Neuaufbau; siehe
1.76.0.

## 1.74.0 — 31. August 2026

Watchparty-Räume verschwanden nach dreißig Tagen von selbst, und die Titel
darin verschwanden nie. Beides war verkehrt herum.

**Ein Raum ist eine Verabredung und kein Zwischenspeicher.** Im Relay stand
eine Lebensdauer von dreißig Tagen, und die Aufräumrunde löschte jeden Raum, in
dem so lange niemand war — mit allen Mitgliedschaften und allen eingestellten
Titeln. „Bangus" gehört aber denselben vier Leuten, ob sie diese Woche zusammen
geschaut haben oder ein halbes Jahr nicht. Die Frist fällt weg; verschwinden
darf ein Raum nur, wenn ihn jemand selbst entfernt. Die Grabsteine behalten ihre
eigene Frist — sie ist es, die einen herausgenommenen Titel draußen hält —, und
sie werden jetzt zusätzlich beim Start des Relays einmal geprüft statt erst zur
nächsten vollen Stunde.

**Ein Titel dagegen ist irgendwann durch.** Ein zu Ende geschauter Film stand
dauerhaft unter „Gemeinsam weiterschauen", und eine Serie, deren letzte
verfügbare Folge alle gesehen hatten, ebenso. Beides wird im Raum jetzt
archiviert: der Eintrag bleibt liegen — Raum, Mitglieder und Werk werden
gebraucht, sobald eine Folge erscheint —, er zählt nur nicht mehr zum aktiven
Bestand der Runde. Gelöscht wird nichts. Mediathek, Verlauf und der eigene
Fortschritt bleiben unangetastet, und die private Watchlist entsteht weiterhin
nie aus einem Raumeintrag.

Spider-Man in „Bangus" fertig geschaut: verschwindet aus der Reihe, der Raum
bleibt. Black Torch bis Folge 8 durch: archiviert. Korra nach dem Finale:
bleibt archiviert und stört niemanden. Und Black Torch in „Familie" läuft
davon unberührt bei Folge 4 weiter — zwei Räume, zwei Stände.

**Ob etwas nachkommt, entscheidet das Gerät und nicht das Relay.** Nur die App
kennt die Seriengrenzen und weiß, ob nach Folge 8 noch etwas kommt; das Relay
führt die Antwort bloß und sorgt dafür, dass sie sich nicht rückwärts umstoßen
lässt. Solange ein Titel archiviert ist, kommt nur eine wirklich neue Folge
durch. Ein Handy, das eine Woche aus war, meldet beim Start seinen alten Stand
— der würde die Runde sonst auf eine Folge zurückdrehen, die alle längst
gesehen haben. Wer einen Titel von Hand wieder einstellt, bekommt ihn zurück;
dieselbe Trennung zwischen Nachtrag und Absicht wie beim Grabstein.

**Das Telefon findet neue Folgen jetzt selbst.** Am Rechner sieht ELFIX seit
jeher von Zeit zu Zeit nach, ob zu einer abgeschlossenen Serie Nachschub
erschienen ist. Auf Android gab es das nicht — der ganze Vorgang lag an einer
Stelle, die das Telefon nie sieht. Black Torch war am Samstag mit Folge 9 da,
und am Fernseher blieb der Titel archiviert, bis irgendwann jemand den PC
einschaltete; wer den Fernseher als einziges Gerät benutzt, bekam den Nachschub
überhaupt nie zu sehen. Die Entscheidung steht jetzt in einem gemeinsamen
Modul, das beide Geräte fragen. Verschieden bleibt nur die Leitung: der Rechner
holt die Anbieterseite über Electron, das Telefon über Java.

Auf Android läuft der Blick dreißig Sekunden nach dem Start und danach alle
sechs Stunden, sechs Titel je Durchgang — dieselben Zahlen wie am Rechner. Die
Reihenfolge wandert durch den ganzen Bestand, damit nicht immer dieselben
drankommen, und der Zeitpunkt des letzten Durchgangs überlebt einen Neustart:
ein Telefon wird zwanzigmal am Tag gestartet, und ohne diesen Stempel wäre
jeder Start ein Durchgang.

Reaktiviert wird nur, wenn der neue Umfang zuverlässig hinter dem
abgeschlossenen Stand liegt — hinter der zuletzt bekannten Grenze *und* hinter
der Folge, auf der der Titel abgehakt wurde. Leere Seite, halbe Antwort,
Cloudflare-Zwischenseite, Netzfehler, geschrumpfte Folgenzahl: alles lässt den
Eintrag, wie er ist. Ein laufendes Wiederansehen kommt gar nicht erst in den
Durchgang. Ein falscher Nachschub ist teurer als ein verpasster — er reißt
einen Titel aus der Mediathek und stellt eine archivierte Runde wieder auf
aktiv.

Findet Android den Nachschub zuerst, verteilt er sich wie jeder andere Stand:
ein reaktivierter Raumtitel über die Runde, ein privater über den
Geräteabgleich. Eine Desktop-Sonderstellung gibt es nicht mehr — wer es zuerst
sieht, aktualisiert den gemeinsamen Stand.

Nebenbei zwei alte Unstimmigkeiten: die Rückkehr einer abgeschlossenen Serie
setzte auch Watchparty-Einträge auf die private Merkliste, und der Zeitstempel
der Nachschub-Runde überlebte am Rechner keinen Neustart — geprüft wurden
dadurch bei jedem Start dieselben sechs Titel, der Rest nie.

**Wichtig:** der Raumteil steckt im Relay. Solange dort eine ältere Fassung
läuft, verfallen Räume weiter nach dreißig Tagen und kein Titel wird je
archiviert. Das Relay liegt dieser Version als `ELFIX-Relay-*` bei.

## 1.73.0 — 31. August 2026

Zwei Stellen nachgezogen, die nach dem Umbau der Watchlist offen geblieben
waren — beide klein, beide von derselben Art: eine zweite Antwort auf die
Frage, welcher Titel ein Eintrag ist.

**Die Mediathek legt dasselbe Werk jetzt wirklich zusammen.** Am Rechner
entdoppelte sie über die normalisierte Adresse. Die trennt aber, was
zusammengehört: steht der private Eintrag auf Folge 14 und der aus einer
Watchparty-Runde auf Folge 16, sind das zwei Adressen — und waren zwei Karten.
Dass es bisher nicht auffiel, war Zufall; beide endeten meist auf derselben
Folge. Jetzt entscheidet der kanonische Schlüssel, und die Adresse bleibt nur
der Rückfall für Einträge, die keinen haben.

**Am Telefon entdoppelte die Mediathek überhaupt nicht.** Der private Eintrag
und der aus jeder Runde standen nebeneinander — dieselbe Sache, die am Rechner
längst behoben war. Übrig bleibt der private: er trägt die von Hand gelegte
Stelle und die längere Geschichte. Gerechnet wird der Schlüssel dabei nicht in
Java, sondern einmal im Kern; behalten wird er, solange sich die
Zusammensetzung der Ablage nicht ändert. Während der Wiedergabe ändern sich
Stände, nicht Werke — dort geht kein einziger Aufruf hinaus.

**Das Herz am Telefon zeigte während einer Watchparty das Falsche.** Es las den
*aktiven* Eintrag, und das ist in einer Runde der des Raums; der steht nie auf
der eigenen Merkliste, also blieb das Symbol leer, obwohl der Titel vorgemerkt
war. Jetzt fragt es nach dem Werk der offenen Seite — beim Seitenwechsel einmal
bestimmt, dann ohne Warten geprüft. Gehandelt hat der Knopf schon seit 1.72.0
richtig; nur seine Anzeige log. Antwortet der Kern noch nicht, fällt er auf das
bisherige Verhalten zurück, statt „nicht vorgemerkt" zu behaupten.

Am Relay ändert sich nichts — wer 1.72.0 dort schon eingespielt hat, muss nichts
tun.

## 1.72.0 — 31. August 2026

Ein Titel ließ sich nicht aus der Watchparty nehmen — er kam immer wieder.
Dahinter lagen zwei Ursachen, und jede allein genügt für den Fehler.

**Nur das einstellende Gerät durfte herausnehmen.** Das Relay verglich die
Gerätekennung und schwieg, wenn sie nicht passte. Gemeldet an „Avatar Aang: Der
Herr der Elemente" im Raum „Bangus": das Handy hatte den Film eingestellt, der
Rechner drückte Entfernen, und es geschah nichts — ohne Fehlermeldung, ohne
Hinweis. Wer den Geräteabgleich benutzt, hat aber kein „der Rechner" und „das
Handy", sondern ein Konto; dass ein Titel sich nur dort herausnehmen ließ, wo er
zufällig eingestellt wurde, war niemandem zu erklären.

**Und jedes Gerät trug ihn beim Verbinden wieder nach.** Die App merkt sich, was
sie selbst in eine Runde gestellt hat, und stellt es wieder ein, falls es dort
fehlt — richtig nach einem Serverneustart, falsch nach einem Entfernen. Nimmt
einer den Titel heraus, während das andere Gerät aus ist, kommt er beim nächsten
Start zurück. Der Geräteabgleich hatte diese Lehre längst gezogen und legt
Grabsteine an; der Watchparty fehlte sie.

**Der Geräteabgleich wirkt in einer Runde jetzt als Konto.** Beim Beitreten geht
eine Kontokennung mit; wer sie teilt, darf herausnehmen — Rechner, Handy oder
Fernseher, unabhängig davon, wo der Titel eingestellt wurde. Am Telefon und am
Fernseher gab es den Menüpunkt „Aus dem Raum nehmen" bereits, er war nur immer
ausgegraut. Ohne Geräteabgleich bleibt alles wie bisher: dann entscheidet allein
das Gerät.

Hinaus geht dabei ausdrücklich **nicht** die Kennung des Abgleichs, sondern ein
HMAC darüber. Das Relay kann damit zwei Verbindungen als dieselbe Person
erkennen und trotzdem nicht auf deren Abgleichsraum schließen — die beiden
Ableitungen haben nichts miteinander zu tun. Der Komfort kostet die Trennung
nicht, auf der der Abgleich beruht.

**Herausgenommenes bleibt draußen.** Ein Grabstein hält den Titel dreißig Tage
lang aus dem Raum; ein Nachtrag beim Verbinden prallt daran ab. Wer ihn bewusst
wieder einstellt, bekommt ihn zurück — ein Grabstein ist keine Sperre. Der
Rechner räumt beim Entfernen zusätzlich sofort seine eigene Merkliste auf,
statt auf die Antwort des Relays zu warten: kommt sie nicht an, stünde der
Wunsch sonst nirgends.

Dazu eine Unstimmigkeit aus 1.71.0: die Watchlist am Rechner ließ Einträge einer
Watchparty-Runde zu, während das geteilte Modul und das Telefon sie richtig
draußen ließen. Jetzt ziehen alle drei dieselbe Grenze, und ein Test hält sie
zusammen — er vergleicht die Auswahl von Modul und Oberfläche an denselben
Daten, statt Quelltext abzugleichen.

**Wichtig:** der Kontoteil steckt im Relay. Solange dort eine ältere Fassung
läuft, greift nur die Hälfte — das eigene Gerät kann entfernen, der Grabstein
fehlt. Das Relay liegt dieser Version als `ELFIX-Relay-*` bei.

## 1.71.0 — 31. August 2026

Die Watchlist hatte drei Fehler, und es war einer: ELFIX hatte keine
einheitliche Antwort darauf, welcher Titel ein Eintrag ist.

**„Pokémon · Staffel 1 Folge 16" stand zweimal da, ließ sich nicht entfernen
und nicht hinzufügen.** An der echten Ablage nachgestellt, bevor eine Zeile
geändert wurde. Für „derselbe Titel" gab es vier Antworten, je nachdem wer
fragte: der Fortschritt nahm Anbieter und Slug aus der Adresse, der
Geräteabgleich einen Schlüssel aus dem *Titel*, das eigene Bild eine dritte
Regel, die Oberfläche eine vierte. Wo zwei davon aufeinandertreffen, entsteht
ein zweiter Eintrag — und niemand führt ihn je wieder zusammen.

Ausgelöst hat es die Titelnormalisierung: sie faltet ä, ö, ü und ß, streicht
aber jeden anderen Akzent ersatzlos. „Pokémon" ergibt `pokmon`, „Pokemon"
ergibt `pokemon`. Meldet ein Gerät die eine Schreibweise und das andere die
andere, findet der Abgleich nichts und legt an. In der Ablage standen daraufhin
**drei** private Pokémon-Einträge mit identischer Adresse, identischem Anbieter
und identischem Slug; zwei davon vorgemerkt. Betroffen waren drei Titel:
Pokémon, Tomb Raider King und Die Legende von Korra.

**Entfernen lief ins Leere, weil die Karte einem fremden Eintrag gehörte.** Die
Watchlist zeigte auf jeder Karte den *weitesten* Stand — und der gehört meist
dem Eintrag einer Watchparty-Runde. Die Karte trug damit dessen Kennung, und
„Aus Watchlist entfernen" setzte ein `favorite` auf `false`, das dort schon
`false` war. Beide Pokémon-Karten trugen dieselbe Kennung (die des Raums
„Gummikäse") und sahen deshalb bis auf den Pixel gleich aus. Aus demselben
Grund zeigte das Herz in der Kopfzeile ein leeres Symbol für einen längst
vorgemerkten Titel: es verglich die offene Adresse mit der Adresse der Karte,
und die stand bei Folge 16, während man Folge 1 ansah. Ein Druck darauf legte
dann an, statt herunterzunehmen.

**Es gibt jetzt genau einen kanonischen Schlüssel**, und alle fragen ihn. Er
kommt aus der Adresse und nicht aus dem Titel — eine Adresse schreibt niemand
ab. Der Slug einer Serie ist auf jedem Gerät, in jeder Schreibweise und unter
jedem Wirt derselbe; S.to läuft hier über eine IP und dort über seine Domain.
Vormerken, Entfernen, Nachfragen, die Liste selbst und das Zusammenführen
benutzen dieselbe Funktion, am Rechner wie auf dem Telefon und am Fernseher.
Die vierte Identität in der Oberfläche ist ersatzlos entfallen.

Ausdrücklich **nicht** angefasst: die Titelnormalisierung selbst und der
Schlüssel des Geräteabgleichs. An ihnen hängen der Raumschlüssel der Watchparty
und die Folgenkennung der Statistik — wer sie ändert, benennt laufende Runden
um und zählt gesehene Folgen ein zweites Mal. Der Abgleich sucht stattdessen
duldsam: geschrieben wird weiter der alte Schlüssel, gefunden wird zusätzlich
über den kanonischen. Auf der Leitung ändert sich kein Byte.

**Bestehende Doppelte werden beim Laden zusammengeführt, nicht gelöscht.**
Leiteintrag ist der weiteste Stand; Verlauf, abgeschlossene Folgen, eigenes
Bild samt Ausschnitt, die von Hand gelegte Stelle in der Mediathek, die
Serienlänge, die Zahl der Durchläufe und das älteste Anlegedatum gehen mit.
„Von Hand abgehakt" überlebt, Einträge einer Watchparty-Runde bleiben
unberührt — sie sind bewusst eigene Stände. Zusammengeführt wird über den
Schlüssel und nie über den sichtbaren Namen: zwei Titel können gleich heißen
und verschiedene Werke sein.

Die Karte behält damit die Kennung ihres eigenen Eintrags, zeigt aber weiterhin
den weitesten Stand — und öffnet ihn auch. Vorher hätte auf ihr „Folge 16"
gestanden und Folge 12 gestartet.

Eine Serie ist dabei eine Serie: derselbe Titel bei zwei Anbietern ist ein
Watchlist-Eintrag, nicht zwei.

## 1.70.0 — 31. August 2026

Die Mediathek war eine Sackgasse. Wer eine Serie durch hatte, konnte sie nicht
mehr weiterschauen — sie stand dort richtig, aber sie stand nirgends sonst
mehr.

**Alles ist wieder ansehbar, und nichts verlässt dafür die Mediathek.** Gemeldet
und an der echten Ablage nachgestellt: `completed` sperrte *jede*
Weiterschauen-Liste — die Reihe auf der Startseite, die Liste fürs Handy, die
Kacheln am Fernseher. Wer eine fertige Serie noch einmal anfing, sah den
Fortschritt ins Leere laufen. Der einzige Weg zurück führte darüber, den Titel
aus der Mediathek zu nehmen — also genau das aufzugeben, was man behalten
wollte. Und beim Folgenwechsel geschah das sogar von selbst: `favoritNachziehen`
löschte den Abschluss, sobald man während des zweiten Durchlaufs eine Folge
weiterging.

Neben `completed` steht jetzt ein zweiter Merker. Er sagt nur, dass gerade ein
weiterer Durchlauf läuft, und rührt den Abschluss nicht an: solange er steht,
zählt der Eintrag in **beide** Listen. Gesetzt wird er bei echtem Fortschritt
auf einem fertigen Titel, gelöscht, sobald der Durchlauf wieder am Ende des
ganzen Werks ankommt. Filme genauso wie Serien.

**Drei Stellen hätten den Durchlauf sonst zerrissen.** Die Serienlängen-Prüfung
und die nächtliche Suche nach neuen Folgen vergleichen die letzte bekannte Folge
mit der, auf der der Eintrag steht — mitten im zweiten Durchlauf ist das Folge 1
von 12, und das sah aus wie Nachschub: der Eintrag wäre bei jedem Takt ans
Serienende geworfen worden, ohne Stand und ohne Mediathek. Und beim Neustart
leitete die App den Abschluss einer Serie aus der Adresse her — Folge 1 von 3
ist nicht durch, also wäre die Mediathek lautlos weg gewesen. Alle drei kennen
den Durchlauf jetzt.

**„Nochmal von vorn ansehen".** Eine Kachel in der Mediathek öffnete bisher die
gespeicherte Adresse — bei einer durchgeschauten Serie also die letzte Folge,
das Ende statt des Anfangs. Der neue Punkt im Kartenmenü springt auf Folge 1,
leert den Stand und lässt den Titel trotzdem stehen, wo er steht. Die Regel dazu
liegt im geteilten Modul; Rechner und Telefon wenden dieselbe an.

**Man sieht jetzt, dass wiedergesehen wird.** In „Weiterschauen" steht „↻ 2.
Durchlauf" auf der Karte — sonst sähe eine gesehene Serie dort wie ein Fehler
aus. In der Mediathek steht „↻ 3× gesehen", und „Gesehen am" meint das letzte
Mal statt des ersten. Am Telefon und am Fernseher dieselbe Zeile.

**Der Rückblick bekommt endlich Futter.** Die Wiederholungs-Zählung gab es
schon; sie lief nur ins Leere, weil der Fortschritt eines zweiten Durchlaufs gar
nicht erst verbucht wurde. Dazu neu: **Titel wiedergesehen** neben
**Wiederholungen** — dreißig Wiederholungen sind eine durchgeschaute
Lieblingsserie oder dreißig einzelne Folgen aus dreißig Serien, und ohne die
zweite Zahl ist die erste nicht zu lesen. Gezählt werden abgeschlossene
Durchläufe als Übergang, nicht als Zustand: der Player meldet sein Ende
sekundenlang weiter, und ein Zustand ließe sich so ein Dutzend Mal zählen.

Der Geräteabgleich trägt beides mit — die Zahl der Durchläufe kann dabei nur
wachsen, damit ein Gerät, das eine Runde verpasst hat, sie nicht zurückdreht.

## 1.69.0 — 29. August 2026

Drei Fehler in „Gemeinsam weiterschauen“ — alle drei aus derselben Reihe, die
1.68.0 gerade erst zum Laufen gebracht hatte. Jeder am Fire TV Stick oder an
der echten Ablage nachgestellt, bevor eine Zeile geändert wurde.

**Am Fernseher kam je App-Start genau eine Runde dazu.** Gemeldet: die Reihe
zeigte One Piece, Bleach und Avatar — Loki, I Parry Everything und Tomb Raider
King fehlten, obwohl alle in denselben Räumen stehen. Im Protokoll des Sticks
standen vier Einträge als angelegt, und der Bestand wuchs dabei von 80 auf
**81**; beim nächsten Start wurden drei davon wieder als neu gemeldet. Der
Grund: die Einträge wurden je Titel einzeln durch den Kern geschickt. Jeder
Aufruf reicht die ganze Ablage hinein und bekommt sie neu zurück — aber erst
später, denn der Kern antwortet asynchron. Die Schleife war also durch, bevor
die erste Antwort eintraf: alle trugen denselben Schnappschuss, und die letzte
Antwort überschrieb, was die anderen angelegt hatten. Jetzt läuft die Schleife
im Kern, in einem einzigen Aufruf, und zwei Läufe überlappen nie — bei vier
eingerichteten Räumen melden die Zustände kurz hintereinander, das ist der
Normal- und nicht der Ausnahmefall.

**Ein abgeschlossener Titel blieb am Fernseher stehen.** „Avatar Aang“ wurde am
26.08. am Rechner in der Runde zu Ende geschaut und stand drei Tage später
immer noch in „Gemeinsam weiterschauen“. Ein Stand aus der Runde wurde bis
hierher nur übernommen, wenn er als *Meldung* hereinkam — also nur von einem
Gerät, das gerade lief. Wer aus war, behielt seinen Eintrag für immer. Dabei
trägt jeder Raumzustand den zuletzt gemeldeten Stand ohnehin mit. Er wird jetzt
angewandt, aber nur, wenn er wirklich jünger ist als das, was hier steht: sonst
überschriebe ein liegengebliebener Raumzustand ein Gerät, das gerade selbst
weitergeschaut hat.

**Ein Eintrag, der auf einer abgehakten Folge entsteht, war ab Geburt
unsichtbar.** Gemeldet an „Pokémon“ in der Runde „Gummikäse“: die Runde stand
bei Folge 11, fertig geschaut — und genau danach filtert die Reihe. Nachrücken
auf Folge 12 hätte die Länge der Serie vorausgesetzt, und die kennt ein
Raum-Eintrag nie: er entsteht aus dem Stand der Runde, nicht aus einer
gelesenen Staffelübersicht. Steht die abgehakte Folge vor der letzten
spielbaren *dieser* Staffel, kommt sicher noch eine — dafür muss niemand
wissen, wie lang die Serie insgesamt ist. Dazu nimmt der Reparaturlauf jetzt
abgehakte Einträge zuerst: er prüft acht je Durchgang, und die waren mit
gesunden belegt. In der echten Ablage erreicht er damit vier stehengebliebene
Einträge statt einem.

## 1.68.0 — 29. August 2026

Sechs gemeldete Fehler, jeder am Gerät oder an der echten Ablage nachgestellt,
bevor eine Zeile geändert wurde.

**s.to ist umgezogen — und der Autostart blieb zurück.** Die Adressen heißen
jetzt `/serie/<titel>/staffel-N/episode-M` statt `/serie/stream/…`; die alte
Form antwortet mit einer Weiterleitung. Jeder Eintrag in „Weiterschauen“, der
vor dem Umzug entstanden ist, trägt noch die alte. Geöffnet wurde die Folge
damit weiterhin — aber ELFIX sah eine andere Adresse als die, für die es
scharf gemacht war, und entschärfte den Autostart: Vorhang nach einer halben
Sekunde auf, Folgenseite da, nichts läuft. Eine vom Server angesagte
Weiterleitung nimmt den Autostart jetzt mit. Am Fire TV Stick belegt: aus
`Autostart disarmed` wird `Autostart folgt der Weiterleitung`, und die Folge
startet. Der Eintrag zieht die neue Adresse dabei von selbst nach.

**Filmo konnte gar nicht starten.** Der Autostart kannte genau eine Bauform von
Hosterliste — die von AniWorld. Filmo hat eine andere: eine Reihe von Chips,
und der Player daneben ist ausgeblendet, bis einer davon geklickt wurde. Also
fand ELFIX weder einen eingebetteten Player noch einen Hosterlink und gab nach
einer Minute auf („Der Hoster hat keinen Player geliefert“) — auf dem
Fernseher wie auf dem Telefon. Filmo braucht dabei zwei Klicks und nicht einen:
der erste wählt den Hoster, erst der zweite holt die Quelle. Beides kann der
Autostart jetzt, und die neue Bauform von s.to gleich mit.

**„Folge öffnen“ ließ den Player stehen.** Aus der Watchparty geöffnet kam das
Vollbild, die Überlagerung wurde geklickt, die Quelle lud — und dann hielt
ELFIX pflichtschuldig wieder an. Der Stand der Runde sagte „pausiert bei 0“,
weil den Titel dort noch nie jemand gestartet hatte. Das ist eine Sackgasse:
jedes Mitglied spiegelt die Pause und wartet auf ein anderes, das aus demselben
Grund wartet. Eine Pause bei null ist jetzt kein Befehl mehr — wer öffnet,
fängt an. Sobald wirklich jemand schaut, gilt wieder die Runde.

**„Gemeinsam weiterschauen“ zeigte nicht alle Runden — auf dem Fernseher gar
keine.** Die Reihe lebt von Einträgen mit Raum, und einen solchen legte bisher
nur ein *eingehender Fortschritt* an. Ein Titel, den in der Runde noch niemand
angefangen hat, meldet nie einen; wer beitritt und die App neu startet, hat den
Beitritt, aber keinen Eintrag. Der Beitritt selbst ist die verlässliche
Auskunft, und die steht in jedem Raumzustand — daraus entsteht der Eintrag
jetzt, auf beiden Geräten und über dieselbe geteilte Regel wie bisher.

**Intro überspringen lernt endlich, wie man wirklich spult.** Wer sich mit den
Pfeiltasten nach vorn tippt, macht zehn Sprünge zu je zehn Sekunden — jeder
einzelne zu kurz, um als Intro zu gelten. Gelernt wurde also nie etwas, obwohl
jede Folge gleich ablief. Und wer zu weit spult und zurückgeht, brachte ELFIX
den Überschuss bei statt der Stelle, an der die Folge anfängt. Gezählt wird
jetzt nicht der einzelne Sprung, sondern wo jemand losging und wo er zur Ruhe
kam. Dazu: in einer Watchparty lernt der **Host** wieder mit. Sein Sprung ist
seine Entscheidung — nur beim Gast wird der Player von außen gezogen.

**Korra hatte eine Staffel 5.** Im Verlauf stand „Zuletzt gesehen: Staffel 5
Folge 1“ — Korra hat vier Bücher. Das Ereignis lag dreihundert Millisekunden
hinter dem Abschluss des Finales: der alte Staffelübergang, der über das Ende
der Serie hinauszählte. Der Fehler ist längst behoben, seine Hinterlassenschaft
stand in jeder Ablage, die damals lief. Eine Folge hinter dem Ende der Serie
zählt jetzt beim Lesen nicht mehr mit — ohne Wanderung durch die Datei, also
auch auf Geräten, die ihre Ablage nur über den Abgleich bekommen.

**Neue Folgen wurden für zwölf von achtzehn Serien nie gesucht.** Der Suchlauf
nimmt sechs abgeschlossene Serien je Durchgang und sortierte sie danach, was
zuletzt zu Ende geschaut wurde — also immer *dieselben* sechs, alle sechs
Stunden, für immer. Für den Rest konnte eine neue Staffel erscheinen, ohne dass
ELFIX es je bemerkt hätte: kein Hinweis, keine Rückkehr in die Watchlist, keine
Meldung. Sortiert wird jetzt nach dem letzten Blick auf den Titel, damit die
Portion durch den ganzen Bestand wandert.

## 1.67.0 — 28. August 2026

Eine Runde auf einem echten Fire TV Stick — 1,7 GB RAM, 32 Bit, Android 9. Ein
anderes Gerät als die Emulatoren, auf denen bisher geprüft wurde, und drei der
fünf Befunde gibt es nur dort.

**Der Start, der nie kam.** Gemeldet an COLORFUL STAGE! The Movie. Im Protokoll
stand: Seite geladen, Player gefunden — und trotzdem nach neunzig Sekunden „Die
Folgenseite lädt nicht. Prüfe deine Internetverbindung.“ Der Grund: der
Autostart wird gezündet, wenn eine Seite zu *laden anfängt*. Steht sie schon,
fängt nichts mehr an — das Ereignis kam nie, der Auftrag blieb scharf liegen,
der Ladevorhang lief in seine Frist. Jetzt wird auch auf einer stehenden Seite
gezündet: aus 90 Sekunden und einem Fehler werden **33,9 Sekunden und
Vollbild**.

**Zwei Abstürze.** Der erste stand im Absturzspeicher des Geräts: eine
NullPointerException, sobald ein Watchparty-Beitritt von einem anderen Gerät
übernommen wurde. Der zweite traf die ganze App: stirbt der WebView-Renderer —
auf diesen Seiten Alltag —, fragt Android *jeden* WebView, ob er das behandelt;
sagt einer nein, wird die App abgeschossen. Zwei sagten nein: das Popup-Fenster
und der Schriftzug in der Kopfzeile — ein WebView für ein PNG, auf jedem
Bildschirm. Der Schriftzug ist jetzt ein Bild und kann gar nicht mehr sterben.

**Ein Drittel weniger Ruckeln.** Gemessen am Gerät, gleiche Bedienung:

| | vorher | nachher |
|---|---|---|
| gezeichnete Bilder | 1856 | 427 |
| davon zu spät | 612 (32,97 %) | 28 (6,56 %) |
| 90. Perzentil | 21 ms | 11 ms |

Der Unterschied ist der langsame Zoom auf dem Titelbild. Er ist die einzige
Bewegung, die nie aufhört — die Startseite zeichnete dauernd, auch wenn niemand
etwas tat. Auf kleinen Geräten fällt er weg; alle übrigen Bewegungen bleiben.
Dazu: der Bildspeicher nimmt auf solchen Geräten höchstens 16 MB statt einem
Viertel des Heaps, und unter Speicherdruck gibt die App freiwillig ab — alle
Bilder und jede Anbieterseite, die gerade niemand ansieht.

**Die Seite mit Staffeln und Folgen.** Sie steht am Fernseher, nur führte kein
Weg dorthin, den man dort nimmt: ein Eintrag der Merkliste oder der Mediathek
wird von dort aus zum ersten Mal angefangen und ging bisher geradewegs auf die
Anbieterseite. Jetzt über die Übersicht — aber nur, wenn die Adresse auf eine
Serie zeigt und nicht auf eine bestimmte Folge. Und eine Auswahl mit genau einem
Eintrag ist keine Auswahl: Aniworld führt Filme als „Staffel 1 Folge 1“, und
dafür gab es elf Sekunden Ladevorhang und eine Liste mit einer Zeile. Wo es nur
eine Folge gibt, wird sie gestartet. Während die Übersicht steht, wird die
Anbieterseite dahinter stumm gestellt — gemeldet als „im Hintergrund lief
irgendwas anderes“.

## 1.66.0 — 28. August 2026

**Die App bewegt sich jetzt.** Ein Durchgang durch die ganze Oberfläche, Handy
und Fernseher — mit zwei Regeln, die den Unterschied zwischen Gestaltung und
Unruhe ausmachen: jede Ansicht bekommt ihren Auftritt genau einmal, und ein
Neuzeichnen im Hintergrund bekommt gar keinen. Wer im Gerät „Animationen
entfernen“ gesetzt hat, bekommt weiterhin keine.

*Die Startseite* baut sich von oben nach unten auf: Abschnitte im Abstand von
55 ms, Kacheln im Abstand von 38 ms — und nur die, die wirklich im Bild stehen.
Das Titelbild atmet: zwölf Sekunden von 1,00 auf 1,06 und zurück.

*Der Titelwechsel* ist kein Austausch mehr. Das alte Bild dunkelt ab und zoomt
weg, das neue fängt größer an und geht auf seine Größe zurück, und der Textblock
geht nach oben hinaus und kommt von unten nach — die Knöpfe darin gehen mit.

*Seiten* kommen vorwärts von rechts, zurück von links, die Serienübersicht als
Zoom. Dialoge federn auf. Knöpfe geben unter dem Daumen nach und schnellen
zurück. Der Schalter in den Einstellungen lässt seinen Daumen hinübergleiten,
der Pfeil eines Abschnitts dreht sich, und nur der Abschnitt bewegt sich, den
man gerade angefasst hat. Der Ladevorhang geht auf, statt weggerissen zu werden.

*Am Fernseher* wächst die fokussierte Karte auf 1,09 statt 1,05, mit Feder
hinein und ohne Überschwinger zurück, dazu ein Schatten, der sie aus der Reihe
hebt. Die OK-Taste wird endlich quittiert — vorher sah man bis zur nächsten
Seite überhaupt nichts.

*Im Player* fährt die Leiste von unten herein und wieder hinaus, und der
Countdown der nächsten Folge füllt seinen Knopf über die fünf Sekunden und
schlägt einmal je Sekunde. Im Watchparty-Streifen klappen die Details auf und
zu; wer neu dazustoßt, kommt mit einem Popp — wer schon dabei war, steht still.

**Zwei Leistungsprobleme dabei gefunden.** Der Fortschrittsbalken auf einer
Kachel setzte alle paar Sekunden seine Layoutmaße und ließ damit die ganze
Karte neu vermessen — in jeder sichtbaren Kachel, während eine Folge läuft. Er
liegt jetzt in voller Breite da und wird ab der linken Kante skaliert: das
kostet nichts und läuft obendrein weich hinüber. Und eine Kachel, die rechts
außerhalb der Reihe steht, animiert gar nicht mehr.

**Die Seite mit Staffeln und Folgen fehlte nach der Suche.** Gemeldet vom
Fernseher — und es lag nicht am Fernseher: die Übersicht hängt an einer
Funktion, die nur von einer Vorschlagskarte und einem Kalendereintrag gerufen
wurde. Alle drei Wege über die Suche gingen geradewegs auf die Anbieterseite.
Am Telefon fällt das kaum auf; am Fernseher ist die Suche fast der einzige Weg
zu einer Serie, die man noch nicht hat. Jetzt gehen alle drei Trefferlisten
durch dieselbe Stelle: „naruto“ suchen, ersten Treffer öffnen — 4 Staffeln,
52 Folgen.

## 1.65.0 — 28. August 2026

**In der App waren Wörter abgeschnitten.** Gemeldet und nachgesehen — es waren
drei verschiedene Ursachen, keine davon ein Zufall.

*Auf den Kacheln.* Die Unterzeile einer Kachel durfte genau eine Zeile hoch
sein. Eine Kachel ist auf dem Telefon 137 dp breit, und dort stand
„Nächste Folge: Staffel 1 Folge 4“ — das passt nicht in eine Zeile und wurde
zu „Nächste Folge: Staffel 1 Folg…“. Genauso erging es dem Grund unter einem
Vorschlag, der Folgenzeile in den Listen, dem Namen eines Anbieters und der
Unterzeile des Titelbilds. Diese siebzehn Stellen dürfen jetzt zwei Zeilen
hoch sein. Knöpfe, Reiter und die Zeitangabe bleiben einzeilig — ein Knopf, der
umbricht, sprengt seine Reihe.

*Bei den Titeln.* Zwei Zeilen reichen für einen Serientitel oft nicht:
„Attack on Titan - Movie Teil 3: Gebrüll…“ und „A Herbivorous Dragon of 5,000
Years…“. Kacheln und Vorschläge geben dem Titel jetzt drei Zeilen. Die dritte
kostet nur dort Höhe, wo sie gebraucht wird.

*In der Kopfzeile am Fernseher.* Dort stand „Einstellunge“. Seit die Zeile den
Knopf „Start“ trägt, sind es fünf Knöpfe: gemessen auf 1920x1080 brauchten sie
733 dp, das Logo 150 — zusammen 883, verfügbar waren 864. Was darüber
hinausging, schnitt die Randbegrenzung ab, und das war das letzte Wort. Die
Knöpfe sind schmaler geworden und das Logo kleiner, zusammen 805 dp. Dahinter
liegt eine Sicherung: die Leiste steht jetzt in einem Schieber. Wird die
Schrift des Geräts größer oder kommt ein Knopf dazu, wandert sie, statt ein
Wort abzuschneiden — und das Steuerkreuz zieht den Knopf, auf dem der Fokus
steht, von selbst in den sichtbaren Teil.

Geprüft am Telefon und am Fernseher: die Kachelunterzeile bricht um, der lange
Anime-Titel steht vollständig, „Einstellungen“ steht ganz da, und der Fokus
erreicht alle fünf Knöpfe der Kopfzeile weiterhin.

## 1.64.0 — 28. August 2026

Drei Meldungen aus der App.

**Bei der Suche fehlten manche Bilder.** Und zwar anbieterweise: von Aniworld kam
kein einziges, von S.to alle. Der Grund liegt an der Seite des Anbieters —
Aniworld beantwortet seine Suchadresse mit einem Rahmen ohne einen einzigen
Serienlink, die Treffer kommen dort erst per JavaScript nach. Der Bildnachtrag
holte damit eine Seite, auf der nichts steht.

Drei Wege nachgesehen: die Ajax-Antwort trägt nur Titel, Beschreibung und
Adresse; die Serienübersicht listet 2462 Serien und kein einziges Bild; das
Cover steht nur auf der Titelseite selbst. Also von dort — und bezahlbar, weil
nur ihr Anfang gebraucht wird: das Cover steht bei Byte 11500, gelesen werden
24 KB und dann wird abgebrochen. Geholt wird nur für Treffer, die wirklich
angezeigt werden, und was einmal gefunden wurde, bleibt gemerkt.

**Der Autoplay-Schalter lag auf der Watchparty-Leiste.** Beide hängen im selben
Vollbildrahmen und beide oben; der Schalter mit so wenig Abstand, dass er mitten
in der Leiste saß, sobald eine Runde lief. Er rückt jetzt darunter — und zwar
immer, auch ohne Runde: ein Schalter ein Stück weiter unten fällt niemandem
auf, ein Schalter unter einer Leiste schon.

**Am Fernseher fehlte der Weg nach Hause.** Die Kopfzeile trug Suche, Favoriten,
Watchparty und Einstellungen — und aus keiner dieser Seiten führte ein Knopf
zurück. Wer in den Einstellungen stand, kam nur über die Zurück-Taste heraus,
und die ist auf einer Fernbedienung nicht dort, wo man sie sucht. **„Start"**
steht jetzt als erster Knopf in der Kopfzeile.

## 1.63.0 — 28. August 2026

Die Einstellungen der App waren dreißig Karten am Stück — jetzt sind es sechs
Zeilen.

Wer den Raumcode ändern wollte, scrollte an Werbeblocker, Filterlisten,
Favoriten-Fortschritt, Autoplay, sieben Startseiten-Schaltern, Intromarken und
Sprachfassung vorbei — und wusste unterwegs nie, wie weit es noch ist. Zwei
Überschriften gab es auf der ganzen Seite.

Jetzt stehen sechs Abschnitte da, und die ganze Seite passt ohne Scrollen auf
den Schirm:

| | |
|---|---|
| Startseite | 6 von 7 Reihen sichtbar |
| Wiedergabe | Autoplay an · Folge rückt mit |
| Werbeblocker | Das Gerät entscheidet |
| Watchparty | Nicht verbunden · Raum Salon |
| Meine Geräte | Verbunden · 5 Titel |
| Über ELFIX | ELFIX 1.63.0 |

**Die Zustandszeile ist der eigentliche Gewinn**, nicht das Zuklappen: die
häufigste Frage an eine Einstellungsseite ist nicht „was kann ich ändern",
sondern „wie steht es gerade". Sie steht jetzt da, ohne dass man irgendwo
hineingehen muss.

Aufgeklappt wird mit einem Tipp, am Fernseher mit OK. Was offen ist, bleibt
offen — auch wenn ein Handgriff die Seite neu zeichnet.

**Nebenbefund:** am Fernseher ließen sich die Reihen der Startseite gar nicht
abschalten. Die Einstellungen standen als zwei getrennte Seiten nebeneinander,
und die eine hatte diesen Abschnitt nie bekommen. Es ist jetzt eine Seite für
beide Geräte.

## 1.62.0 — 28. August 2026

Das Watchparty-Relay ist jetzt ein Programm, kein Ordner mit Quelltext.

Wer die Watchparty benutzen will, muss das Relay betreiben. Bis hierher hieß
das: Node installieren, `npm ci`, `node server.js`, systemd-Vorlage von Hand
anpassen. Für einen Server in Ordnung, für jeden anderen eine Hürde.

**Es gibt es jetzt als fertige Datei** — mit eigener Laufzeit, Node muss nicht
installiert sein:

- `ELFIX-Relay-…-win-x64.exe` — herunterladen, starten, fertig
- `ELFIX-Relay-…-linux-x64` — dasselbe für Linux
- `ELFIX-Relay-…-amd64.deb` — `sudo apt install ./…deb`, und der Dienst läuft

Das Paket legt einen eigenen Benutzer an, richtet den Dienst ein und startet
ihn. Es passt auf alles Debian-basierte: **Debian, Ubuntu und Linux Mint.**

**Es hält sich selbst auf dem neuesten Stand.** Einmal am Tag sieht es bei den
Releases nach; ist dort etwas Neueres, holt es die passende Datei und tauscht
sich aus. Unter systemd startet der Dienst danach von selbst neu.

Zwei Dinge tut es dabei ausdrücklich nicht. Es holt **nie eine ältere Fassung** —
sonst genügte ein zurückgezogenes Release, um jedes Relay im Netz
zurückzudrehen. Und es tauscht sich **nicht unter `/usr/bin` aus**: wer über
`apt` installiert hat, bekommt seine Aktualisierung von `apt`; eine Datei, die
sich unter einem verwalteten Pfad selbst ersetzt, wäre ein Paket, das seiner
Verwaltung widerspricht. Abschalten lässt es sich mit
`ELFIX_RELAY_KEIN_UPDATE=1`.

Aus dem Quelltext gestartet aktualisiert sich nichts — wer ein Repository hat,
aktualisiert mit `git`. Die Anleitung steht in `sync-server/README.md`.

## 1.61.0 — 28. August 2026

Die Sicherung ließ den Rückblick zurück — und vor einem Update gab es keine.

**Was gefehlt hat.** Verglichen wurde die Sicherung mit dem, was im Datenordner
wirklich liegt. Drei Dinge waren nicht dabei, und das teuerste davon still: die
**gemessenen Wiedergabesitzungen**. Das ist der ganze Rückblick — beim Benutzer
224 Sätze über siebzehn Stunden, gemessene Zeit, die nie wiederkommt. Wer eine
Sicherung einlas, verlor sie vollständig, ohne dass irgendwo etwas davon stand.
Dazu die gemerkten Sprachfassungen und die Intromarken; beides ist Handarbeit je
Titel und ebenso wenig nachzubauen.

Draußen bleiben weiterhin Filterlisten, Geschmacksprofil und der
Metadaten-Zwischenspeicher: zusammen über zehn Megabyte, mehr als alles andere,
und sie bauen sich von selbst wieder auf. Ebenso die Gerätekennung — zwei Geräte
mit derselben gelten im Raum als eines.

Eine ältere Sicherung bleibt lesbar. Was ihr fehlt, bleibt beim Einlesen stehen,
statt geleert zu werden.

**Vor einem Update entsteht jetzt von selbst eine.** Ein Update lässt den
Bestand in aller Regel stehen — es wird darüber installiert, nicht neu. In aller
Regel ist aber nicht immer, und der eine Fall, in dem es schiefgeht, ist genau
der, in dem niemand eine Sicherung hat. Sie entsteht ohne Nachfrage, auf beiden
Geräten, und hält ein Update nicht auf: schlägt sie fehl, wird trotzdem
installiert.

Sie liegen in einem eigenen Ordner, mit Anlass und Uhrzeit im Namen — zwei am
selben Tag dürfen einander nicht überschreiben. Behalten wird die jüngste
Handvoll; von Hand gespeicherte Sicherungen räumt niemand weg.

**Android kannte überhaupt keine Sicherung.** Jetzt schon, und zwar dieselbe
Datei wie am Rechner: eine auf dem Telefon gebaute lässt sich dort einlesen und
umgekehrt.

## 1.60.0 — 28. August 2026

Eine neue Serie fängt jetzt mit einer eigenen Seite an, nicht beim Anbieter.

Wer auf dem Telefon oder am Fernseher eine neue Serie öffnete, landete
unvermittelt auf der Seite des Anbieters: fremde Gestaltung, fremde Navigation,
Werbung — und irgendwo darin die Folgenliste. Stattdessen kommt jetzt eine
eigene Seite: **wie viele Staffeln, wie viele Folgen, und welche davon.** Erst
mit der Wahl geht es los, direkt in den Ladebalken.

Die Anbieterseite wird dafür trotzdem geladen — anders kommt niemand an eine
Folgenliste. Sie bleibt aber hinter dem Ladevorhang, der ohnehin schon da war,
und was von ihr bleibt, sind Zahlen und Adressen.

Der Umweg gilt nur für Neuanfänge. Wer weiterschaut, weiß längst, welche Folge
dran ist; ihn noch einmal wählen zu lassen wäre ein Schritt zu viel. Filme und
YouTube sind ausgenommen — sie haben keine Folgen.

**Eine Sackgasse kann daraus nicht werden.** Gibt die Seite nichts her — ein
Anbieter mit anderem Aufbau, eine Seite, die noch lädt —, steht die
Anbieterseite da wie bisher. Dazu eine Geduld von zwölf Sekunden: manche
Anbieter melden das Seitenende erst, wenn auch die letzte Werbung geladen ist,
und so lange soll niemand vor einem Vorhang sitzen.

Eine Folge, die der Anbieter zwar listet, aber nicht einzeln abspielt — S.to
fasst Doppelfolgen zusammen —, steht mit da und ist nicht wählbar. Sie
wegzulassen wäre die schlechtere Auskunft: dann fehlte in der Liste eine Nummer
und niemand wüsste, warum.

Die Folgenzahl ist die der gezeigten Staffel, nicht die der ganzen Serie. Nur
das ist belegt: eine Anbieterseite listet die Folgen einer Staffel, die übrigen
nur als Reiter. Eine Gesamtzahl wäre geschätzt, und geschätzte Zahlen stehen in
ELFIX nicht auf dem Schirm.

## 1.59.0 — 28. August 2026

Die Bilder flackerten beim Start etwa fünfmal.

Gemessen, erste 45 Sekunden nach dem Start: sechs komplette Neuaufbauten der
Startseite in acht Sekunden, 280 Fehlgriffe im Bildspeicher gegen 399 Treffer —
und **165 Verdrängungen** bei einem randvollen Speicher.

Das ist die ganze Erklärung. Sechs Neuaufbauten allein flackern nicht: ein Bild
aus dem Speicher steht im selben Zeichenlauf wieder da. Ein Bild aber, das
zwischendurch verdrängt wurde, fängt beim nächsten Aufbau wieder beim
Platzhalter an und muss neu von der Platte geholt werden — und das sieht man.

Die Ursache war nicht die Zahl der Bilder, sondern ihr Gewicht: jedes lag mit
vier Byte je Bildpunkt im Speicher. Der Titelhintergrund wird in
Bildschirmbreite dekodiert und wiegt damit allein 3,7 MB; fünf davon sind ein
Drittel des ganzen Speichers. Ein Titelbild ist aber ein Foto ohne Transparenz —
hinter ihm liegt der gestaltete Platzhalter, davor ein Verlauf. Mit zwei Byte je
Bildpunkt braucht es genau die Hälfte, und auf dem Schirm ist der Unterschied
keiner.

Danach: **null Verdrängungen**, 126 Fehlgriffe bei 126 verschiedenen Bildern —
also genau ein Ladevorgang je Bild. Am Gerät nachgesehen: sechs Aufnahmen in
Folge während der ersten Sekunden, alle bytegleich, während im Hintergrund
weiter neu gezeichnet wurde.

Die Neuaufbauten selbst bleiben — sie kommen von den Vorschlagsreihen, die
nacheinander fertig werden, und jede bringt wirklich neuen Inhalt. Zu sehen
sind sie jetzt nicht mehr.

## 1.58.0 — 28. August 2026

Wer denselben Schlüssel hat, bekommt auch die Räume — und die Oberfläche hält still.

**Räume und Beitritte gehen mit.** Bisher glich der gemeinsame Schlüssel nur
Stände und Sitzungen ab. Raumcodes musste man auf jedem Gerät einzeln eintippen
und beitreten auf jedem einzeln, obwohl beide Geräte demselben Konto gehören.
Sie laufen jetzt über denselben Kanal — über die Watchparty selbst ginge es
nicht, denn ein Raumcode ist genau das, was man braucht, um überhaupt in einen
Raum zu kommen.

Ersetzt und nicht vereinigt: wer einen Raum entfernt oder eine Runde verlässt,
schickt eine kürzere Liste, und die gilt. Nicht mitgeschickt werden die
Serveradresse — sie kann je Gerät eine andere sein — und die Gerätekennung, denn
zwei Geräte mit derselben gelten im Raum als eines.

Mit zwei Geräten an einem echten Relay nachgeprüft: das zweite übernahm den Raum
nach fünf Sekunden und den Beitritt nach zehn.

**Die Einstellungen springen nicht mehr nach oben.** Jeder Schalter baute die
ganze Seite neu auf und legte dabei eine neue Scrollfläche an — wer weit unten
etwas umlegte, stand danach wieder ganz oben. Dazu bauten drei Melder von außen
(Abgleich, Filterlisten, Fassungsprüfung) die Seite ungefragt neu, während man
nur scrollte. Ein Handgriff behält jetzt die Stelle, und ein Melder von außen
zeichnet überhaupt nur, wenn die Seite danach anders aussähe. Zwanzig
Änderungen hintereinander: pixelgleich.

**Der Fortschrittsbalken ist immer da**, auch bei null Prozent, und die Zeit
daneben ebenso. Beide entstanden vorher erst ab einem Prozent — eine gerade
begonnene Folge hatte deshalb keinen Balken, und wenn der Fortschritt nachzog,
musste eine Ansicht nachgelegt werden. Eine Meldung, die sonst nichts ändert,
zieht jetzt nur noch Balkenbreite und Zeit nach; gebaut wird dabei nichts.

**Die Meldungen unten am Rand sind weg.** Vierundsiebzig Stellen sagten
"Gelöscht", "Zur Watchlist hinzugefügt", "Empfehlungen werden neu berechnet" —
einzeln harmlos, zusammen ein schwarzer Kasten, der beim Bedienen dauernd über
der Leiste und der letzten Kachelreihe stand. Und fast jede sagte etwas, das
ohnehin zu sehen war.

## 1.57.0 — 28. August 2026

„Gemeinsam weiterschauen" blieb auf Android leer.

Kein Anzeigefehler. Beide Seiten zeigen dieselbe Bedingung — Einträge, die zu
einer Runde gehören —, aber einen solchen Eintrag hat auf Android nie jemand
angelegt. Am Rechner entsteht er, sobald der Stand eines Mitglieds hereinkommt;
die Regel dafür lag aber in einer Datei, die das Telefon nie sieht. Androids
Gegenstück stieg an derselben Stelle wortlos aus. Füllen konnte die Reihe
deshalb nur, wer einen Titel ausdrücklich über die Watchparty-Seite öffnete.

Nachgestellt mit einem echten Relay und einem zweiten Mitglied, das im
Sekundentakt meldet: Android trat dem Titel bei, das Relay leitete weiter — und
nach zwanzig Sekunden stand in der Ablage kein einziger Eintrag mit Raum, der
eingestellte Titel gar nicht.

Die Regel steht jetzt im geteilten Modul, das beide Seiten benutzen. Sie sucht
über Serie **und** Raum: ein Titel kann privat laufen und zugleich in zwei
Runden stehen, und die drei Stände haben nichts miteinander zu tun. Der eigene
Eintrag wird dabei nie angefasst — vorher hätte Android den fremden Stand in den
privaten Verlauf geschrieben.

Am Gerät nachgeprüft: der Eintrag entsteht, trägt seinen Raum, die richtige
Folge und die Stelle des anderen — und die Reihe steht auf der Startseite.

## 1.56.0 — 28. August 2026

YouTube zählte als Serie mit — und eine Zeile in der Statistik hatte kein Bild.

**YouTube.** Die Gattungsbestimmung kannte Film, Anime und Serie; alles andere
fiel auf „Serie". Ein Reaktionsvideo von einer Stunde lief damit in dieselbe
Rechnung wie eine Serienfolge. In echten Zahlen: 2 von 224 Sitzungen, aber eine
von siebzehn Stunden — 5,9 % der gemessenen Zeit. Das Video stand in „Deine
meistgesehenen Serien" und verschob Gesamtzeit, Genres, Folgenzahl, stärksten
Tag und die Serie des Jahres.

YouTube ist jetzt eine eigene Gattung und wird **vor** jeder Zählung
herausgenommen, nicht erst bei der Anzeige. Was es betrifft, steht als eigener
Abschnitt daneben: Zeit, Anzahl, Tage und eine kleine Bestenliste. Bewusst
knapp — Genres, Strecken und ein „Video des Jahres" geben die Daten nicht her.
Darunter steht ein Satz, dass diese Zeit in keiner Zahl darüber enthalten ist;
sonst sucht man seine Stunde vergeblich und hält die Statistik für kaputt.

Erkannt wird an Adresse und Anbieter, nicht an der abgelegten Gattung: alte
Sitzungen tragen „serie" und zählen trotzdem als Video. Umgeschrieben wird
nichts, es wird nur richtig gelesen. Aus 17,00 h werden damit 15,98 h regulär
und 1,01 h YouTube daneben. Android bekommt dasselbe — es rechnet mit
demselben Modul.

**Das fehlende Bild.** Ohne Bild entstand gar kein Element, und die Zeile
verlor ihren Bildplatz: Titel und Anbieter rutschten nach links und standen auf
einer Linie. Der Grund ist harmloser, als er aussieht — die Zeile kommt aus den
Sitzungen, das Bild aus der Ablage. Wer einen Titel aus der Mediathek löscht,
behält seine Sitzungen; die Statistik vergisst nichts. Dann gibt es eben kein
Bild mehr. Jetzt steht dort derselbe gestaltete Platzhalter wie auf den Karten,
und ein Bild, das sich nicht laden lässt, fällt genau einmal darauf zurück.

**Der Geräteabgleich** rechnet richtig zusammen — nachgesehen, nicht vermutet:
keine doppelten Sitzungen, keine Überschneidungen. Eine Folge zählt einmal, auch
wenn sie über zwei Geräte lief; die Zeit addiert sich, weil die Sätze
verschiedene Stücke abdecken.

## 1.55.1 — 28. August 2026

Nachtrag zu 1.55.0: die Startseite konnte in der falschen Reihenfolge
stehenbleiben.

Der Vergleich, der die dauernden Neuaufbauten beendet hat, sah auf die
Einträge — aber nicht darauf, in welcher Reihenfolge die Startseite sie zeigt.
Die hängt an Zeitstempeln, und die wandern weiter, ohne dass sich am Eintrag
selbst etwas ändert. Eine Kachel, die nach vorn gehört hätte, blieb deshalb
stehen, bis irgendetwas anderes ein Zeichnen erzwang.

Verglichen wird jetzt das Ergebnis der Sortierung statt ihrer Eingabe: eine
neue Zeit zählt nur, wenn sie wirklich etwas verschiebt. Dazu drei Felder, die
auf den Karten stehen und im Vergleich fehlten — Anbietername, die Beschriftung
neuer Folgen und die Gesehen-Marke.

## 1.55.0 — 28. August 2026

Die Oberfläche baute sich ständig selbst neu — auf dem Telefon, am Fernseher
und am Rechner.

Gemeldet war das Zucken: Bereiche, die sich neu aufbauen, Bilder, die kurz
verschwinden und wieder laden, springende Listen. Zuerst gemessen, dann
geändert.

**Auf dem Telefon**, erste 45 Sekunden nach dem Start: acht komplette
Neuaufbauten der Startseite, fünf davon in 3,4 Sekunden. 569 Bild-Ladeaufträge
für 108 verschiedene Bilder — eines allein vierzehnmal. Und 279 abgelegte
Bilder, von denen 235 sofort wieder verdrängt wurden.

Fünf Ursachen. Jede fertige Vorschlagsreihe baute die ganze Seite neu; jetzt
werden Meldungen in einem Fenster von 180 ms gesammelt und ergeben ein
Zeichnen. Die Watchparty-Seite entstand bei jeder Meldung des Relays neu — bei
zwei Teilnehmern alle paar Sekunden; jetzt nur, wenn sie danach anders aussähe.
Der Titelhintergrund warf alle fünfzehn Sekunden seinen ganzen Kasten weg,
samt Bild; jetzt wird umgeschrieben, was anders ist. Ein Bild, das schon da
steht, wird nicht mehr erst gelöscht und dann neu geholt. Und der Bildspeicher
ist von einem Achtel auf ein Viertel gewachsen, weil er sich sonst selbst
leerräumte.

Danach: fünf Neuaufbauten statt acht — die übrigen sind echte neue Inhalte —
und 182 Ladeaufträge statt 569.

**Am Rechner** dasselbe Muster, anderer Takt: 253 ersetzte Bereiche in 45
Sekunden Leerlauf, jede Reihe elfmal, im Fünfsekundentakt. Der Hauptprozess
meldet seinen Stand, und jede Meldung war ein Neuaufbau — auch wenn sich an
keinem Eintrag etwas geändert hatte. Jetzt 92.

**Übergänge** gibt es erst danach, und das ist keine Reihenfolge aus
Bequemlichkeit: auf einem Fünfsekundentakt wäre jede Animation alle fünf
Sekunden neu angelaufen. Bewegt wird nur, was einen Wechsel bedeutet — eine
Ansicht, die aufgeht, eine Reihe, die zum ersten Mal etwas zu zeigen hat, ein
Knopf unter dem Finger. Beim Löschen blendet die Kachel aus und zieht sich
zusammen, und *dann* ändert sich die Ablage; vorher war der Eintrag weg, bevor
etwas zu sehen war. Wer „Bewegung reduzieren" eingestellt hat, bekommt nichts
davon.

**„Verlauf ansehen" fehlte** in der Mediathek bei jedem einzelnen Titel. Zwei
geteilte Dateien vergaben denselben Namen auf oberster Ebene, und weil die
Oberfläche sie als gewöhnliche Skripte lädt, brach die zweite beim Laden ab —
nicht die Zeile, die ganze Datei. In den Prüfungen fiel das nie auf: die laden
dieselben Dateien anders. Jetzt tun sie es so wie die Oberfläche. Filme bekommen
den Punkt ebenfalls wieder; sie haben keine Folgen, und die Bedingung war für
sie nie erfüllbar.

**Am Fernseher** blendete sich die Wiedergabeleiste im Vollbild nicht mehr aus.
Zwei Gründe, beide nachgestellt. Meldete der Player seine eigene Bedienleiste
als sichtbar, endete die Ausblendkette und lief nie wieder an. Und der Fokus
stand nach jedem Druck auf das Steuerkreuz auf dem Autoplay-Schalter — dem
einzigen Fokusziel im Vollbild —, und der Schutz „solange der Fokus darauf
steht, passiert nichts" hielt damit jeden Schritt auf. Beim Schauen drückt
niemand eine Taste, also blieb der Kasten bis zum Ende der Folge über dem Bild.
Jetzt tritt er auch mit Fokus zurück; ganz verschwinden darf er nur, wenn er
den Fokus nicht hält.

## 1.54.0 — 27. August 2026

„4 Mal abgeschlossen" stand da, dabei war die Serie nur vier Mal eingeholt.

Gemeldet an „BLACK TORCH": vier Serienabschlüsse, acht identische Zeilen für
Folge 8, mehrere Zeilen derselben Folge innerhalb weniger Minuten und nackte
„Abgeschlossen"-Einträge ohne jede Folgenangabe. In der echten Ablage standen
dort dreiunddreißig Ereignisse für acht Folgen.

**Die Duplikate.** Der Kasten hat nie einen Verlauf gezeigt, sondern ein
Ereignisprotokoll. Dort landet jede Meldung des Players, jedes Neuladen, jedes
erneute Öffnen; zusammengefasst wurde nur, wenn zwei gleiche Zeilen direkt
hintereinander standen. Das trifft im Betrieb selten zu — zwischen zwei
Meldungen zu Folge 8 liegt ein „Geöffnet", oder eine zweite Seite meldet
dazwischen Folge 4, und schon ist es eine neue Zeile.

Gezeigt wird jetzt, was daraus folgt: **je Staffel und Folge genau ein
Eintrag**, mit dem neuesten Zeitpunkt, dem höchsten Fortschritt und dem
Abschluss, falls diese Folge zu Ende lief. Staffel und Folge kommen dabei
ausschließlich aus der Adresse des Ereignisses selbst — nie aus dem Zeiger des
Eintrags, der längst woanders steht.

**Die vier Abschlüsse.** Ein Titel galt als durch, sobald die laufende Folge die
letzte war, die der Anbieter gerade hatte. Bei einer wöchentlich erscheinenden
Serie ist das keine feste Grenze: erreicht nach Folge 3, dann nach Folge 6, dann
zweimal nach Folge 8. Das waren keine vier Serienabschlüsse, sondern vier
konkrete Folgenabschlüsse und ein neu berechneter Zustand.

Der Zähler ist deshalb weg, ersatzlos. Aus diesen Daten lässt sich ein echtes
Wiederschauen nicht belegen, und eine Zahl, die man nicht belegen kann, gehört
nicht auf den Schirm. Ein Abschluss hängt jetzt immer an einer konkreten Staffel
und Folge; nackte „Abgeschlossen"-Zeilen entstehen für Serien gar nicht mehr.

Nebenbefund aus derselben Ecke: die **letzte Folge einer Serie** wurde nie als
abgeschlossene Folge vermerkt. Den Eintrag legt nur der Schritt auf eine nächste
Folge an, und den gibt es am Serienende nicht mehr. Bei BLACK TORCH standen
deshalb Folge 2 bis 7 in der Ablage — und Folge 8, die gemeinte, nicht.

**„Auf aktuellem Stand"** ist kein Ereignis, das man ablegen könnte. Es hängt
daran, was der Anbieter gerade hat und was AniList beziehungsweise TMDB über die
Serie sagen — und beides wusste ELFIX bisher nicht. Laufzustand, Folgenzahl und
nächste Folge kommen jetzt mit. Ein endgültiger Abschluss wird nie behauptet,
solange er nicht belegt ist: eine bekannte nächste Folge schlägt jeden
Statuseintrag, und „beim Anbieter kommt gerade nichts mehr" ist kein Beleg,
sondern der Normalzustand zwischen zwei Folgen. Fehlt die Auskunft ganz, steht
dort „Auf aktuellem Stand" oder gar nichts — nie ein Abschluss.

**Der Raum.** Der Fortschritt einer Runde landet im Eintrag, aber nie im
persönlichen Verlauf. Wer bis Folge 8 dabei war, während der Raum bis Folge 10
weiterschaute, hat Folge 8 im Verlauf und nicht Folge 10. War man dabei, steht
der Raum bei der Folge.

Der Kasten ist derselbe wie bisher, nur gegliedert: Staffeln als Überschrift,
die beim Scrollen oben stehen bleibt, darunter je Folge eine Zeile mit „Folge 8
· Abgeschlossen" oder „Folge 9 · 12:41 von 24:10". „An X Tagen geschaut" bleibt
und zählt eindeutige Kalendertage mit tatsächlicher Wiedergabe.

Migriert wird nichts und gelöscht wird nichts. Gerechnet wird bei jeder Anzeige
neu, aus den unveränderten Rohdaten.

## 1.53.0 — 27. August 2026

Ein dunkler Punkt klebte im Video, und der Knopf daneben ging nie ganz weg.

Zwei Meldungen, eine Ursache: die Wiedergabeleiste war sichtbar, solange
überhaupt eine Folge lief — auch dann, wenn beide Knöpfe darin verborgen waren.

**Der Punkt.** Übrig blieb in diesem Fall ihr eigener Hintergrund: ein
gerundeter Kasten ohne Inhalt, also ein dunkler Punkt unten rechts im Bild. Er
stand dort die ersten neunzig Prozent jeder Folge und war das Einzige, was von
der Leiste zu sehen war. Ein Behälter ohne Inhalt gehört nicht auf den Schirm —
steht weder „Nächste Folge" noch „Abbrechen", ist die Leiste jetzt weg statt
leer.

**Der Knopf.** Und wenn sie Inhalt hat, geht sie in drei Schritten statt in
zweien: voll da, nach fünf Sekunden zurückgetreten, nach zehn ganz weg.

Hier stand einmal das Gegenteil, und beides aus gutem Grund. Nach dreieinhalb
Sekunden ganz zu verschwinden war ein Fehler: auf dem Telefon lief eine Folge
bis zum Ende, ohne dass je ein Knopf zu sehen war. Die Antwort darauf — „sie
verschwindet nie", fest bei vierzig Prozent Deckkraft — war der nächste Fehler,
nur ein leiserer: ein Kasten, der eine Stunde lang halb durchsichtig über dem
Bild klebt, ist genau das, was beim Schauen stört.

Der Unterschied zum ersten Anlauf ist nicht die Zeit, sondern der Rückweg.
Damals gab es keinen. Heute holt jede Berührung und jede Taste die Leiste
zurück — dieselbe Geste, mit der man auch die Bedienleiste des Hosters wieder
hervorholt. Wer den Knopf sucht, tippt ohnehin ans Bild. Meldet der Player
selbst, dass seine Überlagerung steht, fängt sie ebenfalls wieder bei voll an.

Zwei Ausnahmen bleiben: während eines Zählers steht sie voll da (eine Ansage,
die sich wegduckt, ist keine), und solange der Fokus auf ihr liegt, rücken die
Schritte gar nicht erst weiter.

Auf beiden Emulatoren nachgesehen — auf dem Telefon mit Knopf, auf dem
Fernseher ohne: die drei Schritte kamen auf die Sekunde genau, an der Stelle des
Punktes steht nur noch Bild, und aus dem letzten Schritt heraus holt ein Druck
auf der Fernbedienung die Leiste zurück und setzt den Fokus hinein.

## 1.52.0 — 27. August 2026

Auf dem Telefon sah man beim Start einer Folge alles, was man nicht sehen soll.

Ein Tipp auf „Weiterschauen" hieß auf Android: die Anbieterseite baut sich auf,
die Hosterliste erscheint, die Überlagerung des Players blitzt kurz, das Bild
klappt ins Vollbild — und irgendwann läuft etwas. Am Rechner liegt vor genau
dieser Strecke seit jeher ein Vorhang. Auf Android gab es nur einen Hinweis
„Startet …".

Jetzt liegt der Vorhang auf beiden Geräten, und er zeigt **echte Schritte**:
*Folge wird geöffnet* (8 %), *Player wird geladen* (32 %), *Video wird
vorbereitet* (58 %), *Zur gespeicherten Stelle* (78 %), *Vollbild wird gesetzt*
(90 %), *Wiedergabe läuft*.

**Der Balken zählt keine Zeit hoch.** Ein Ladebalken, der das tut, sieht bei
einer Leitung, die dreißig Sekunden braucht, genauso aus wie bei einer, die drei
braucht — er wäre gelogen. Er springt nur, wenn ein Schritt wirklich hinter der
Startkette liegt, und steht sonst still. Rückwärts geht er nie. Ohne
gespeicherten Stand fällt „Zur gespeicherten Stelle" aus der Liste, statt als
Schritt dazustehen, den niemand je meldet.

Welche Schritte es gibt, wie sie heißen, wie voll der Balken dabei ist und wie
lange jeder dauern darf, steht **an einer Stelle** und gilt für Telefon,
Fernseher und Rechner gleichermaßen. Der Rechner bekommt damit denselben Balken
und dieselben Texte; sein Vorhang hatte bisher nur einen Spinner und einen Satz.

**Der Vorhang geht erst auf, wenn das Video wirklich läuft** — nicht, wenn die
Seite geladen ist. Er liegt über dem Seitenaufbau, über den Überlagerungen des
Hosters und über dem Wechsel ins Vollbild, und solange er liegt, gehören ihm
Finger und Fernbedienung: keine Taste erreicht ein Ziel, das man nicht sieht.

**Und wenn nichts kommt,** bleibt er nicht ewig liegen. Jeder Schritt hat seine
Frist, über allem steht ein Deckel von zweieinhalb Minuten. Läuft eine ab, wird
aus dem Ladebildschirm eine Ansage mit zwei Wegen: „Erneut versuchen" fährt
denselben Start noch einmal von vorn, „Zurück" gibt ihn auf. Der Text nennt den
Schritt, an dem es hängt — wer liest, dass der Hoster keinen Player geliefert
hat, weiß, dass ein zweiter Versuch etwas bringen kann.

Auf beiden Emulatoren durchgespielt, Handy und Fernseher mit D-Pad:
„Weiterschauen" startet die richtige Folge an der gespeicherten Stelle, beim
Aufziehen läuft das Video bereits im Vollbild, „Nächste Folge" ebenso. Acht
D-Pad-Tasten während des Vorhangs ließen den Bildschirm unverändert. Der
Fehlerfall wurde mit abgeschaltetem Netz geprüft, das Zeitlimit griff nach
genau neunzig Sekunden, und „Erneut versuchen" führte bis ins laufende Bild.

## 1.51.0 — 27. August 2026

Autoplay und „Nächste Folge" waren auf Android ein Element. Jetzt sind es zwei.

Beide saßen in derselben Zeile derselben Ansicht und teilten sich damit
zwangsläufig alles: Platz, Deckkraft, Sichtbarkeit. Zwei Bedienelemente mit zwei
Aufgaben können aber nicht eine Regel haben.

Sichtbar wurde es am Schalter. Die Leiste tritt im Vollbild nach fünf Sekunden
Ruhe auf 40 Prozent Deckkraft zurück, statt zu verschwinden — mit gutem Grund:
sie trägt den einzigen Weg zur nächsten Folge, und als sie das einmal nicht tat,
lief eine Folge bis zum Ende, ohne dass je ein Knopf zu sehen war. Für eine
*Einstellung* ist dieselbe Regel falsch. Halb durchsichtig auf dem Video ist sie
nur im Weg, und „durchsichtig" heißt in Android weiterhin: belegt Platz, nimmt
Fokus an, fängt Berührungen ab.

**Der Knopf** bleibt unverändert, wo er war — unten rechts über der Bedienleiste
des Hosters, ab neunzig Prozent, mit derselben Logik wie am Rechner. Er rührt den
Schalter nicht an.

**Der Schalter** liegt oben links und geht mit der Bedienleiste des Players:
steht sie, steht er; ist sie weg, ist er wirklich weg — nicht durchsichtig,
sondern aus dem Ansichtsbaum. Die eine Ausnahme ist der Zähler am Ende einer
Folge: während einer Ansage soll man den Automatismus abschalten können, ohne
erst das Bild antippen zu müssen.

Auf Telefon und Fernseher durchgespielt: bei stehender Bedienleiste beide
gleichzeitig, bei ausgeblendeter findet die Ansichtsprüfung „Autoplay" kein
einziges Mal mehr, während „Nächste Folge" weiter dasteht. Eine Berührung
beziehungsweise eine Taste holt beides zurück; umgeschaltet wird per Tipp und
per D-Pad, und der Fokus erreicht den Schalter nur, solange er da ist, und fällt
danach sauber ins Video zurück.

## 1.50.0 — 26. August 2026

Die Startseite von Handy und Fernseher — sie zuckte, und sie zeigte das Falsche
zuerst.

### Alle fünf Sekunden ein Sprung

Besonders, wenn man weiter unten gescrollt war. Das ist kein Zufall gewesen:
`bestandGeaendert` hat bei *jeder* Meldung aus dem Bestand die ganze Seite neu
gebaut und danach die Scrollstelle wiederhergestellt. Genau dieses Zusammen- und
Wiederaufklappen sieht man — und es fällt erst auf, wenn man nicht ganz oben
steht.

Aufgefallen ist es jetzt, weil Android seit 1.49.0 überhaupt wieder Fortschritt
bucht: der Messtakt meldet alle fünf Sekunden. Der Fehler ist älter, er hatte nur
nichts, was ihn auslöst.

Was so eine Meldung wirklich bringt, ist eine andere *Stelle* im laufenden
Titel — kein anderer Titel, keine andere Reihenfolge, keine andere Reihe. Dafür
muss keine Seite entstehen. Zusammengefasst wird jetzt, was auf den Kacheln zu
sehen ist und sich nicht im Sekundentakt bewegt: Einträge und ihre Ordnung,
Titel, Staffel und Folge, das Titelbild (es wird oft nachgereicht), ob einer auf
die nächste Folge wartet, und zu welcher Runde er gehört. Ist das gleich
geblieben, wird nicht neu gezeichnet.

Am Gerät nachgemessen, auf der Startseite und nach unten gescrollt: bei
derselben Folge nur weiter wird der Stand gebucht, ohne dass sich außerhalb der
Statusleiste ein einziger Pixel ändert; bei einer anderen Folge zeichnet die
Seite neu. Der Preis ist, dass Balken und Zeit auf der Kachel bis zum nächsten
echten Anlass stillstehen — kleiner als eine Seite, die im Fünfsekundentakt
springt, und die Kacheln einer Runde zieht ohnehin der Sekundentakt nach, ohne
die Seite anzufassen.

### Weiterschauen steht jetzt oben

Am Rechner stehen Neue Folgen, Weiterschauen und Gemeinsam weiterschauen ganz
oben; auf Telefon und Fernseher lagen sie hinter dem Anbieterrost und dem
Kalender. Beide Reihen gab es also längst und getrennt — man kam nur an drei
Reihen vorbei, bevor man weiterschauen konnte, und mit einer Fernbedienung ist
das jedes Mal ein Druck mehr.

Sie stehen jetzt direkt unter dem Titelbild, der Anbieterrost darunter. Er
bleibt, wo er inhaltlich hingehört — auf Telefon und Fernseher gibt es keine
Seitenleiste, und die Anbieter sind der Weg zu allem, was ELFIX nicht selbst
weiß —, nur nicht mehr vor dem, was gerade läuft.

## 1.49.0 — 26. August 2026

Zwei Meldungen von Android, und beide waren nicht das, wonach sie aussahen: die
eine war kein Popup, die andere war nicht „unzuverlässig", sondern nie.

### Die Karte oben rechts hatte ihre Merkmale hinter einer Dokumentgrenze

Gemeldet als „Popups und Weiterleitungen" auf Android TV. Was da erscheint, ist
weder das eine noch das andere: es ist ein Rahmen, den ein Werbeskript in die
Seite hängt — ohne src, ohne id, ohne Klasse, das einzige Attribut ist der Stil.
Er hängt an `<html>`, liegt fest in der Ecke und ganz vorn, und darin stehen
zwei „BROWSER-UPDATE"-Karten. Auf dem Fernseher und auf dem Telefon
gleichermaßen.

Warum ihn keine der vier vorhandenen Schichten gesehen hat, ist bei allen vieren
derselbe Grund: sie lesen das Element von außen, und von außen steht nichts
darauf. Kein Name für die Werbekennungen, kein Text für die Textmuster — der
Text liegt in seinem eigenen Dokument —, kein Ziel für die Domainlisten, und
weil es für `about:blank` keine Anfrage gibt, auch nichts für den Anfragefilter.
Die Punktevergabe kam auf zwei von vier, die geteilte Kosmetik verwarf ihn mit
14 Prozent Deckung als „zu klein".

Übrig bleibt genau ein Merkmal, das von außen sichtbar ist: der Rahmen hat keine
Quelle. Ein Player wird immer von einer Adresse geholt — gemessen
`aniworld.to/redirect/<id>` und `filmo.to/n/<id>`, beide mit src und beide im
Textfluss ihres Kastens. Ein Rahmen ohne Adresse ist keiner. Liegt er zusätzlich
fest und vor allem anderen, hat er keine andere Aufgabe, als auf der Seite zu
liegen.

Eng gehalten, damit die Regel den Player nicht mitnimmt: die Ebene muss
vierstellig sein, der Rahmen muss Fläche haben, und wer fast den ganzen Schirm
einnimmt, fällt heraus. Der Schutz steht unverändert davor — eine Verifizierung
bleibt auch dann stehen, wenn sie diese Form hätte.

Und ausdrücklich kosmetisch, nicht als Sperre: die Bilder kommen als
Seitenbestandteile herein, und ein Anfragefilter davor wäre genau das, was VOE
als Werbeblocker meldet. Was nie blockiert wird, kann kein Erkenner sehen — die
Folge lief beim Nachmessen in 1080p weiter.

### Weiterschauen funktionierte auf Android nicht selten, sondern nie

Auf einem frisch eingerichteten Gerät entstand `favorites.json` überhaupt nicht.

In `MainActivity` stand `messung.setzeRahmen(rahmen)` zweiundsiebzig Zeilen
*vor* der Zeile, die das Feld belegt. Weitergereicht wurde also das noch leere
Feld. Marken und Mitschauen, die weiter unten angelegt werden, bekamen den
Rahmen richtig — die Messung als einzige nicht.

Damit fragte sie nur noch das Hauptdokument. Bei AniWorld, s.to und filmo.to
liegt dort nie ein Video: es liegt im Rahmen des Hosters. Kein Messwert, keine
Buchung, kein Weiterschauen — und weil die früheste Rückgabe der Regel keine
Diagnose trägt, stand darüber auch nichts im Protokoll.

Zwei Zeilen, und die zweite ist die wichtigere: der Rahmen wird jetzt angelegt,
bevor ihn jemand bekommt, und `setzeRahmen(null)` beschwert sich. Ein Feld, das
später belegt wird, ist beim Weitergeben trotzdem null; ohne diese Zeile wäre
derselbe Fehler wieder lautlos, und lautlos hat er die ganze Funktion gekostet.

Nachgemessen auf Telefon und Fire TV Stick, die ganze Kette: der
Fünfsekundentakt zählt, der Eintrag steht in `favorites.json`, die Startseite
zeigt „Fortsetzen" mit Stelle und Prozent, ein Neustart ändert nichts, und
„Weiter schauen" setzt an der gebuchten Stelle an statt bei null.

Damit hat auch der Geräteabgleich zum ersten Mal etwas zu melden: gegen ein
echtes Relay geprüft, meldet das Telefon seinen Geräteraum an und legt seinen
Weiterschauen-Stand dort ab — verschlossen, nur mit dem eigenen Schlüssel wieder
aufzumachen.

## 1.48.0 — 26. August 2026

Auf dem Telefon und am Fernseher geht es endlich zur nächsten Folge weiter. Am
Rechner gibt es beides seit Langem: einen Knopf „Nächste Folge“ und den
Schalter, ob es am Ende von selbst weitergeht. Auf Android war weder das eine
noch das andere zu haben — am Fernseher lag die nächste Folge auf der 9 der
Fernbedienung und sonst nirgends, ein Knopf, den niemand sieht.

### Die nächste Folge kommt aus derselben Regel wie am Rechner

Android hatte diese Frage ein zweites Mal beantwortet: ein Textblock in
`MainActivity` zählte die Folgennummer hoch und sprang, wenn die Seite dazu
keinen Link hatte, in die nächste Staffel. Zwei Regeln für dieselbe Frage laufen
auseinander, sobald nur eine gepflegt wird — und diese war die schlechtere: sie
kannte weder das Ende einer Serie noch zusammengefasste Folgen
(„[In E10 enthalten]“). Gefragt wird jetzt `fortschritt.nextEpisodeContinueUrl`
im gemeinsamen Kern, und davor derselbe Torwächter `darfNaechsteFolgeSein`:
dieselbe Serie, weiter vorn als die laufende Folge.

Für den Staffelübergang fehlte der Regel eine Zahl — wo die *laufende* Staffel
aufhört. Am Rechner kommt sie aus der nachgeladenen Staffelübersicht, die es auf
dem Telefon nicht gibt; dort endete deshalb jede Staffel im Nichts. Die
Folgenseite listet ihre eigene Staffel ohnehin: `seitendaten.js` meldet sie
jetzt als `seasonLastEpisode`, aber nur, wenn die laufende Folge in dieser Liste
steht — eine halb geladene Liste hieße sonst, mitten in der Staffel zu springen.

### Drei Abschnitte statt eines Sprungs

Unter neunzig Prozent steht nichts. Ab neunzig Prozent kommt „Nächste Folge ›“
dazu — dieselbe Schwelle wie am Rechner. Am Ende der Folge zählt es von fünf,
mit „Abbrechen“ daneben; ein Abbruch gilt für diese Folge, der Knopf bleibt
danach stehen. Autoplay aus heißt: kein Zähler, aber der Knopf bleibt. Der
Schalter selbst steht unabhängig davon da, solange etwas läuft — eine
Einstellung, die man nur in den letzten zehn Prozent erreicht, ist keine.

Ausgelöst wird am tatsächlichen Ende und nicht bei den neunzig Prozent, ab denen
eine Folge als gesehen zählt. Wer bei 91 Prozent weiterschaut, sieht einen Knopf
und wird nicht aus seiner Folge geworfen.

### Zwei Dinge, die nur auf echter Hardware auffielen

**Die Serienlänge kam nie an.** `Titelbild` hatte genau einen Platz für das, was
eine Seite hergibt, und jede neue Seite hat ihn geleert. Am Rechner fällt das
nicht auf — dort liegt der Hoster in einem Rahmen *innerhalb* der Anbieterseite,
und der Hauptrahmen steht die ganze Wiedergabe über auf der Folge. Auf dem
Telefon nimmt der Hoster den Hauptrahmen, und mit seinem Seitenende war die
Auskunft der Folgenseite weg. Ohne `finalSeason` gibt die Regel nichts zurück:
kein Ziel, kein Knopf, bei 98 Prozent so wenig wie bei 100. Gespeichert wird
jetzt je Adresse, und gelesen wird schon beim Seitenanfang — bei diesen
Anbietern kommt das Seitenende erst mit der letzten Werbung, der Autostart
klickt den Hoster aber nach zwölf Sekunden an. Damit lässt sich eine Serie auf
dem Telefon auch endlich abschließen.

**Und die Leiste verschwand.** Sie hatte den Rückfall des Live-Streifens
übernommen — nach kurzer Ruhe weg, zurück nur auf Berührung. Dessen Auslöser
gibt es beim Alleinschauen aber gar nicht: ob die Bedienelemente des Players
stehen, meldet der Horcher der Watchparty, und der wird ohne eingeschaltete
Watchparty nie eingesetzt. Der Rechner lässt seine Karte verblassen statt
verschwinden; genau das steht jetzt hier.

### Am Fernseher

D-Pad ab führt in die Leiste, auf zurück ins Bild, OK drückt den Knopf statt
aufs Video zu tippen, und der Weg von der Kopfzeile nach unten geht durch die
Leiste statt an ihr vorbei. Die 9 tut weiterhin, was der Knopf tut; die 8 legt
den Schalter um. Zurück bleibt, wie es war.

### Watchparty

Ein Folgenwechsel geht durch dieselbe Kette wie jede andere Navigation und wird
der Runde wie bisher gemeldet — keine zweite Meldung von der Leiste aus. Wer
gerade einem Wechsel der Runde folgt, fängt gar nicht erst an zu zählen; der
Knopf bleibt trotzdem bedienbar.

## 1.47.0 — 26. August 2026

Zwei Sachen in einer Version, und beide fangen an derselben Stelle an: etwas
war gebaut, hiess ueberall gleich und meinte trotzdem nicht dasselbe.

### Android und der Rechner schauen endlich dieselbe Runde

Auf dem Telefon tauchte niemand in der Runde des Rechners auf, eine Pause vom
Handy kam drueben nie an, im Player fehlte die Teilnehmerleiste, und ein Tipp
auf Weiterschauen oeffnete ein Vollbild, in dem nichts lief. Vier Meldungen, im
Kern zwei Missverstaendnisse.

**Der Titelschluessel lief auseinander.** Der Rechner fuehrt einen Titel als
`serie:bleach`, gebildet aus Art und Titel; Android bildete ihn aus der
Serienadresse. Dieselbe Runde, derselbe Anime, zwei Schluessel - und alles, was
daran haengt, fand einander nie: die Mitgliedschaft im Titel, die Standmeldung,
jeder Steuerbefehl, die Hostwahl, die Leiste. Android bildet ihn jetzt nicht
mehr selbst, sondern fragt den Kern, und der benutzt dieselbe Regel wie der
Rechner. Den Rueckweg vom Raumschluessel in die eigene Ablage uebersetzt eine
zweite Auskunft: die Ablage kennt Adressen, der Raum kennt Titel.

**Und die Anwesenheit hing am laufenden Video.** Alles, was das Relay darueber
wusste, kam vom Horcher im Player - und der braucht Medien-Ereignisse eines
`<video>` mit Laufzeit. Bei VOE gibt es die erst nach dem Klick auf die
Ueberlagerung des Hosters. Kein Video, keine Meldung; keine Meldung, keine
Sitzung; keine Sitzung, kein Host; kein Host, keine Antwort auf den Abgleich;
keine Antwort, kein Start - und damit nie ein Video. Ein geschlossener Kreis,
und er stand auf dem Telefon als vier Versuche ohne Antwort und einem stehenden
Bild. Jetzt meldet sich ein Geraet beim Einklinken selbst an, und wer die Runde
fuehrt, wartet nicht auf einen Hostzustand - er ist einer.

### Weiterschauen schaut wirklich weiter

Die Kette endete bisher im Vollbild, und zwar mit Absicht: ein blinder Tipp auf
eine fremde Seite kann auch pausieren. Fuer eine Fernbedienung war das
Zurueckhaltung, fuer einen Tipp auf Weiterschauen war es der gemeldete Fehler -
Vollbild da, Folge steht.

Der Ablauf, der einen VOE-Player wirklich startet, steht seit 1.46.0 im
Folgen-Autostart und hing nur an einer Runde: Ueberlagerung klicken, auf die
Quelle warten, Stelle setzen, starten, nachsehen, ob die Stelle weiterlaeuft.
Er gilt jetzt auch ohne Runde - mit dem gespeicherten Stand statt dem des
Hosts. Das Vollbild kommt erst, wenn der Player gemeldet hat, dass es wirklich
laeuft; startet er nicht, gibt es eine Ansage statt einer schwarzen Flaeche.
Mehrfaches schnelles Tippen auf denselben Eintrag ist ein Tipp.

### Die Teilnehmerleiste im Player

Am Rechner steht waehrend des Schauens oben, wer mitschaut. Auf Android gab es
das nur auf der Watchparty-Seite - also genau dort, wo man beim Schauen nicht
ist. Jetzt liegt der Streifen im Vollbild ueber dem Video: Raum, Host,
Mitschauer, Stand, und aufgeklappt die Aktionen.

Er kommt und geht mit den Bedienelementen des Players, und deren Zustand wird
gemessen und nicht geraten. JW Player, den VOE fuehrt, laesst `.jw-controls`
deckend stehen und blendet `.jw-controlbar` aus - wer den Rahmen misst, meldet
immer "sichtbar" und der Streifen verschwindet nie. Findet sich keine Leiste,
zaehlt die Regung.

### Drei Regeln, die einen Bestand gekostet haben

In der Nacht davor verschwanden 67 Eintraege in derselben Sekunde - Mediathek,
Weiterschauen, Verlauf. Nicht durch einen Absturz: durch Regeln, die einzeln
vertretbar aussahen.

Der Watchparty-Aufraeumer loeschte den *ganzen* Eintrag, sobald ein Favorit
einen Raum trug, dem dieses Geraet gerade nicht beigetreten war. "Ich bin in
dieser Runde nicht mehr dabei" heisst aber nicht, dass es den Titel nie gab -
was jemand gesehen hat, gehoert ihm und nicht dem Raum. Es faellt jetzt nur die
Bindung.

Der Geraeteabgleich uebergeht raumgebundene Titel, weil ihr Stand der Runde
gehoert - und leitete zugleich aus dem, was in seiner Liste *fehlt*, ab, was
hier geloescht wurde. Zurueckgehalten sah damit aus wie weggeworfen, und der
Grabstein ging an alle Geraete. Beides sind jetzt zwei verschiedene Auskuenfte.

Die letzte Staffel einer Serie wurde aus allen `/staffel-N`-Links der Seite
gebildet - auch aus denen fremder Serien in der Randspalte. "Die Legende von
Korra" hat vier Buecher und stand auf sechzehn; danach zaehlte die Regel nach
der letzten Folge brav auf Staffel 5 Folge 1 weiter, die Serie liess sich nie
abschliessen, und in Weiterschauen stand eine Folge, die es nicht gibt. Es
zaehlen jetzt nur die Staffeln der eigenen Serie.

Und "die naechste Folge steht an" faellt erst weg, wenn an ihr wirklich etwas
gelaufen ist. Vorher genuegte das blosse Oeffnen: die Folge hatte keinen
Fortschritt, die vorige war abgehakt, und der Titel war aus Weiterschauen
verschwunden - genau in dem Augenblick, in dem man weiterschauen wollte.

### Geprueft

Am Telefon gegen den Rechner: Weiterschauen startet bei 5:13 und 10:12
wirklich, das Handy erscheint drueben als "Handy (Host) @391s laeuft", Pause in
beide Richtungen, Sprung, Folgenwechsel, App in den Hintergrund und zurueck,
Player verlassen, dreifaches Tippen ergibt einen Start. Dazu 30 Pruefungen an
einem echten Relay, in denen der Titelschluessel nirgends vorgegeben wird -
jede Seite bildet ihn so, wie sie es im Betrieb tut - und 23 Pruefungen, die
festhalten, dass ein Bestand eine Runde ueberlebt, die endet.

Nicht geprueft: Android TV, mangels Geraet.

Bekannt und nicht behoben: Android kann einen Titel weiterhin nicht selbst in
einen Raum einstellen - der Schluessel dafuer stimmt jetzt, der Knopf fehlt.

## 1.46.0 — 25. August 2026

Vier Fehler, drei davon am selben Punkt: gebaut war alles, aber der letzte
Handgriff fehlte. Die Watchparty oeffnete auf Android die richtige Folge und
liess sie dann stehen, und am Fernseher gab es sie ueberhaupt nicht.

### Der Player startet jetzt wirklich

Die Folge ging auf, das Vollbild kam, und dann stand das Bild - mit dem
"Spielen"-Knopf des Hosters mitten drauf. Wer der Runde folgte, musste jedes Mal
selbst tippen, waehrend die anderen weiterschauten.

Gemessen auf dem Telefon (AniWorld -> VOE) liegt es an etwas, das man dem Player
nicht ansieht: der Rahmen des Hosters traegt nach dem Laden ein `<video>` *ohne
Quelle* - `duration=null`, `readyState=0`, `src=""`. Erst der Klick auf seine
eigene Ueberlagerung laedt sie; danach steht `duration=1371` und
`readyState=4`. Autoplay ist auf diesen Geraeten also gar nicht gesperrt - es
fehlte der Klick, und ein `play()` davor lief ins Leere. Dass das nie auffiel,
hatte einen zweiten Grund: das Versprechen von `play()` wurde weggefangen, ein
abgelehnter Start sah damit von aussen aus wie ein gelungener.

Neu ist ein Autostart-*Auftrag*. Er traegt Raum, Titel, Staffel, Folge,
Zieladresse, eine laufende Nummer, die Zeit und den Stand des Hosts - und er
liegt im Kern, nicht in der Ansicht. Das ist der Punkt: eine Navigation raeumt
die Ansicht ab, und genau daran ist die alte Kette gescheitert. Der Ablauf ist
begrenzt und richtet sich nach dem, was die Seite wirklich tut: hoechstens vier
Anlaeufe mit wachsendem Abstand, vor jedem wird der Stand der Runde neu geholt,
das Skript klickt die Ueberlagerung, wartet auf die Quelle, rechnet die Stelle
*danach* neu aus, startet und sieht nach, ob die Stelle auch weiterlaeuft. Erst
dann gilt der Start als gelungen. Klappt es endgueltig nicht, steht es am
Bildschirm statt nur im Protokoll.

Auf dem Telefon war die neue Folge damit nach fuenf Sekunden am Laufen, auf dem
Fernseher nach drei Anlaeufen und fuenfundzwanzig - dieselbe Regel, verschieden
schnelle Geraete, und genau dafuer gibt es die Anlaeufe statt einer festen
Frist.

Wer waehrend des Ladens einsteigt, kommt dort an, wo die Runde inzwischen steht:
Host bei 300 Sekunden und weiterlaufend, Gast steigt bei 333 ein. Steht der Host,
wird nicht hochgerechnet - Host pausiert bei 400, Gast kommt pausiert bei 400 an.
Und wechselt der Host waehrend des Ladens noch einmal, startet nur die neueste
Folge; die uebersprungene kommt gar nicht erst hoch.

### Am Fernseher gibt es die Watchparty jetzt

Die Einstellungen des Fernsehers kannten den ganzen Abschnitt nicht. Unter "Meine
Geraete" stand die Auskunft "die Adresse steht bei der Watchparty" - und verwies
damit auf eine Seite, die es dort nicht gab. Die Serveradresse liess sich weder
eintragen noch aendern, und ohne sie bleibt nicht nur die Watchparty aus, sondern
auch der Geraeteabgleich: beide fahren zum selben Relay. Die Watchparty-Seite
selbst war ebenso unerreichbar, weil sie auf dem Telefon in der unteren Leiste
haengt und die auf dem Fernseher ausgeblendet wird.

Beides steht jetzt da, und zwar aus demselben Code wie auf dem Telefon: ein
Eingabefeld, das wirklich dasteht statt in einem Dialog zu stecken, mit
sichtbarem Fokus, Bildschirmtastatur auf OK und "Fertig" zum Speichern - dazu ein
Knopf in der Kopfzeile. Was eine gueltige Adresse ist, entscheidet ein Modul fuer
alle drei Geraete: Leerzeichen und Schraegstriche am Ende fallen weg, unsichtbare
Zeichen aus einer Fernbedienungstastatur auch, `http`, `https` und ein Port sind
erlaubt, und wer sich vertippt, bekommt es gesagt statt es zu erraten. Eine
falsche Adresse sieht nicht mehr aus wie eine funktionierende: der Status nennt
den Fehler und die Adresse, mit der er auftritt.

### Wer pausiert hat, steht auch richtig da

Das Relay schickt hinter ein Pause sofort die genaue Stelle hinterher. Beide
Anweisungen waren angewendet, bevor der eigene Player sein Pause-Ereignis
meldete - und der Merker, der genau dieses Echo verschlucken soll, trug da schon
die zweite. Also ging das Echo als eigene Tat zurueck an die Runde, und danach
stand in der Leiste "angehalten von" dem Geraet, das die Pause nur befolgt hatte.
Gemerkt wird jetzt in einer Liste statt in einem einzelnen Fach.

Dazu die kleine Schwester desselben Problems: waehrend ein Autostart laeuft, wird
am Player gearbeitet, und was er dabei von sich aus meldet, ist eine Nebenwirkung
und keine Entscheidung. In diesen paar Sekunden geht nichts hinaus - sonst legte
ein Player, der beim Anlauf kurz pausiert, die ganze Runde stumm.

### Geprueft

An drei Geraeten gleichzeitig: dem Rechner-Modul an einem echten Relay, einem
Samsung SM-S928B mit Android 16 und einem Android-TV-Emulator mit API 34.
Folgenwechsel mit Autostart in beide Richtungen, Start bei laufendem und bei
pausiertem Host, zweifacher Wechsel waehrend des Ladens, Play, Pause und Sprung
danach, ein halber bis drei Sekunden Versatz ohne Korrektur und knapp sechs mit,
Hostwechsel, Wiederanschluss, drei Teilnehmer, zwei Titel im selben Raum und der
ganze Weg mit der Fernbedienung durch Einstellungen und Overlay. Dazu 2414
Einzelpruefungen in 65 Suiten samt Typecheck und Lint - darunter eine neue Suite
fuer den Autostart - und 120 JUnit-Faelle.

Nebenbei aufgefallen und mitrepariert: in `package-lock.json` trugen drei fremde
Pakete eine Versionsnummer, die nicht zu ihrem eigenen Paket passte. Eine
Textersetzung bei einem alten Release hatte sie mitgenommen. Aufgefallen ist es
nie, weil installiert wird, was danebensteht.

Nicht belegt: die Desktop-Oberflaeche lief bei diesen Geraetetests nicht mit -
die Rechner-Seite war das echte Modul an einem echten Relay, aber nicht das
Fenster. Und die Hostuebergabe von Hand ist eingebaut und erreichbar, aber nicht
am Geraet ausgeloest worden.

## 1.45.0 — 25. August 2026

Zwei Dinge, die zusammengehoeren und beide dasselbe Muster hatten: gebaut war
alles, nur die Leitung dorthin fehlte. Der Rueckblick zaehlte auf jedem Geraet
fuer sich, und die Watchparty lief auf Android, ohne dass man sie sah oder sie
mitkam.

### Der Rueckblick zaehlt endlich ueber alle Geraete

PC drei Stunden, Handy zwei, Fernseher vier - und jedes Geraet zeigte seine
eigene Zahl. Der Geraeteabgleich war dafuer laengst eingerichtet: `sitzungen.json`
traegt auf beiden Seiten dasselbe Format, `statistik.vereinen` legt zwei Listen
zusammen, und das Relay reicht Sitzungen wie Staende weiter.

Nur reichte Android die Sitzungen genau einmal in die Bruecke - beim Start der
App. Alles, was an dem Abend gemessen wurde, kannte der Abgleich bis zum
naechsten Start nicht. Und was von einem anderen Geraet hereinkam, ging direkt
in die Datei, waehrend das laufende `Statistik` seine alte Liste im Speicher
behielt: ein Rueckblick, den man danach oeffnete, rechnete mit den Zahlen von
vorhin, und beim naechsten Sichern schrieb `Statistik` seinen alten Stand
darueber. Zwei Schreiber auf einer Datei.

Jetzt meldet jedes Sichern der Statistik den neuen Stand, gebuendelt mit
denselben drei Sekunden wie am Rechner. Die Liste kommt aus dem
`Statistik`-Objekt und nicht aus der Datei - dieselbe Ueberlegung wie beim
Bestand: wer daneben die Datei liest, liest im ungluecklichen Augenblick den
Stand von vorhin. Die laufende Sitzung reist als "offen" gekennzeichnet mit und
bleibt beim Abgleich draussen; sie waechst noch, und was von ihr hinausginge,
stuende auf dem anderen Geraet fuer immer als abgeschlossener Satz da. Umgekehrt
reicht die Bruecke nur noch den Zuwachs nach Java statt der ganzen Liste - eine
abgeschlossene Sitzung ist ein Ereignis, und Ereignisse addieren sich, waehrend
bei einer ganzen Liste die Reihenfolge zweier Nachrichten darueber entschied,
ob eine gerade gemessene Sitzung ueberlebt.

Entdoppelt wird ueber die Kennung, an drei Stellen mit derselben Regel: der
Spiegel schickt jede Sitzung genau einmal hinaus, die Bruecke fragt
`statistik.vereinen`, und `Sitzungen.vereinen` in Java tut dasselbe fuer den
Weg hinein. Ueberschrieben wird nie - zwei Geraete koennen denselben Satz nicht
verschieden wissen. Aus 3 + 2 + 4 werden neun Stunden, nicht achtzehn und nicht
drei. Ein offener Rueckblick und ein offenes Wrapped rechnen sofort neu, ohne
Neustart.

### Die Watchparty kommt auf Android wirklich mit

Wechselte die Runde auf Folge 5, oeffnete Android zwar die Seite - aber ohne
Autostart. Der Gast sass vor einer Folgenuebersicht ohne Player, waehrend die
anderen weiterschauten.

Dazu ein zweiter Fehler an derselben Stelle: der Stand der Runde wurde
anderthalb Sekunden nach dem Seitenende angefordert. Auf dem Telefon gibt es
dann noch kein Videoelement - der Hoster wird erst danach angeklickt, und das
dauert Sekunden. Die Antwort traf auf ein Dokument ohne Video, das Skript
meldete "kein-video", und der Gast startete bei 0:00, waehrend die anderen bei
0:12 standen.

Der Folgenwechsel macht den Autostart jetzt scharf, und gefragt wird erst, wenn
sich wirklich ein Rahmen mit Video meldet - einmal je Raum, Titel und Folge, wie
`watchpartyAngeklinkt` am Rechner. Die Zielzeit rechnet danach das Player-Skript
selbst aus, im Augenblick der Anwendung: die Ladezeit steht damit in der
Rechnung. Play bei 12,0 Sekunden und fuenf Sekunden Laden ergeben 17,0. Haelt
der Host waehrenddessen an, wird nicht hochgerechnet und der Gast kommt pausiert
und auf der Stelle des Hosts an. Ohne gemessenen Uhrversatz wird gar nicht
hochgerechnet, und nach oben ist es auf dreissig Sekunden gedeckelt.

Ebenso verlorengegangen war der Watchparty-Kontext beim Hosterwechsel.
`Mitschauen` fragte den WebView nach seiner Adresse; nach "Video oeffnen" steht
dort vidmoly.biz, und damit gehoerte die Seite zu keiner Runde mehr - kein Raum,
kein Schluessel, keine Steuerung. Es zaehlt jetzt dieselbe Folgenadresse wie bei
der Messung.

### Der Live-Streifen ueber dem Bild

Am Rechner steht waehrend des Schauens oben, dass diese Folge live mitlaeuft:
Raum, wer fuehrt, wer angehalten hat, ob die Verbindung steht - und daneben je
Geraet ein Zeichen, ein Name und eine Uhr. Auf Android gab es davon nichts. Der
einzige Ort mit einer Auskunft ueber die Runde war die Watchparty-Seite, also
genau die Seite, auf der man beim Schauen nicht ist.

Jetzt steht dort ein Streifen: zusammengeklappt eine Zeile, auf Tippen oder OK
klappt er Teilnehmer und Aktionen aus und faellt nach kurzer Ruhe von selbst
wieder zusammen. Im Vollbild zieht er in den Vollbild-Rahmen um - deckend, oben,
schmal. Aufgefrischt wird im Sekundentakt, aber ohne Neuaufbau: die Textfelder
bleiben stehen und bekommen neue Texte, und die Teilnehmerzeilen werden nur neu
gebaut, wenn sich die Besetzung wirklich aendert. Auf einem Fernseher ist das
der Unterschied zwischen "der Fokus steht" und "der Fokus faengt jede Sekunde
von vorn an". Mit der Fernbedienung fuehrt D-Pad hoch aus dem Vollbild in den
Streifen, OK klappt auf, Zurueck schliesst die Details und nicht die Folge.

`Livestand.java` rechnet dabei dasselbe wie `renderWatchpartyStand` und
`watchpartyHostText` am Rechner, mit der Frischegrenze aus `Mitschaustand`: wer
eine halbe Minute nichts gemeldet hat, verschwindet, statt fuer immer als
"schaut gerade" dazustehen. Genau daran krankte auch die Karte auf der
Watchparty-Seite - dort stand bisher jedes Mitglied, das je gemeldet hatte, und
die Uhr stimmte eine Sekunde nach dem Empfang schon nicht mehr.

### Abgleichen, weitergeben, privat schauen

Die drei Aktionen des Rechners gab es auf Android nirgends. "Mit Host
abgleichen" laesst alle anhalten, auf die Stelle des Hosts springen und startet
sie gemeinsam - im Streifen und zusaetzlich im Menue jeder Karte, damit man
abgleichen kann, ohne die Folge erst zu oeffnen. Wer bei der falschen Folge
steht, wechselt dabei zuerst dorthin: ein `syncprepare` wird nicht mehr als
"andere Folge" abgewiesen, dieselbe Reihenfolge wie `prepareWatchpartySync` am
Rechner. Der Takt laesst sich weitergeben; das Relay prueft nach, ob der
Empfaenger wirklich bei derselben Folge sitzt.

Und "Live verlassen" beendet ausdruecklich nur die Teilnahme an dieser Folge.
Der Titel bleibt im Raum, die Mitgliedschaft bleibt bestehen, der gemessene
Fortschritt bleibt stehen und zaehlt wieder allein fuer dieses Geraet.
"Live beitreten" holt einen zurueck. Der Merker haengt am Raum, damit man in
einer Runde live sein kann und in der anderen nicht - auch beim selben Anime.

Nebenbei zwei Stellen, die noch auf "es gibt kein Live-Mitschauen auf Android"
standen: die Fortschrittsregel weiss jetzt, wann die Runde die Folge vorgibt,
und Intromarken werden waehrend einer laufenden Runde nicht mehr gelernt - ein
Sprung, den die Runde ausgeloest hat, ist keine Gewohnheit dessen, der hier
sitzt. Und `Watchparty.java` legt `pausedBy` und `lastAction` jetzt nach Titel
und Raum ab statt nur die letzte Meldung: in einem Raum mit drei Serien galt
"Angehalten von Elias" sonst allen dreien.

### Geprueft

2341 Einzelpruefungen in 64 Suiten, dazu Typecheck und Lint. Neu sind zwei
Suiten an einem echt laufenden Relay:

`sitzungentest` 20/20 - drei Geraete nebeneinander, davon zwei echte
Android-Bruecken. Die Zahlen aus der Aufgabe auf die Sekunde: 10800 + 7200 +
14400 = 32400, also neun Stunden, auf allen drei Geraeten. Vier weitere
Abgleiche bringen keine einzige Uebernahme mehr. Die laufende Sitzung bleibt
lokal und geht erst abgeschlossen hinaus, mit ihrer wirklichen Dauer.

`watchpartymatrixtest` 52/52 - zwei Android-Geraete gegeneinander, ohne Rechner
dazwischen, der etwas ausgleichen koennte: Einstieg nach einem Folgenwechsel,
Pause waehrend des Ladens, Drift bei zwei und bei sechseinhalb Sekunden,
Hostwechsel, Wiederanschluss, drei Titel in einem Raum.

Dazu 119 JUnit-Faelle - neu die Zusammenfuehrung der Sitzungen und die
Rechnung des Live-Streifens. `android/jvmprobe/lauf.sh` laesst sie ohne
Android-SDK laufen und uebersetzt dabei beide Bau-Varianten der App vollstaendig
mit; ein Tippfehler in `MainActivity` faellt damit vor dem Release auf und nicht
darin.

Ein Geraet stand wieder nicht zur Verfuegung, und diesmal war auch kein
Android-SDK erreichbar. Der Live-Streifen ist als gezeichnete Ansicht nicht
belegt: nicht auf einem schmalen Display, nicht im Quermodus, nicht im
Vollbild, und der D-Pad-Durchlauf auf einem Fernseher ebenso wenig. Die
Autostart-Kette auf einer echten Anbieterseite ist ausdruecklich "best effort" -
diese Seiten verbrauchen den ersten Klick oft auf ein Popunder. Die
Zielzeit-Rechnung ist am echten Relay gemessen, aber gegen ein nachgebautes
Video und nicht gegen einen Hoster-Player.

## 1.44.0 — 25. August 2026

Die Watchparty auf Android hatte alles ausser einem Weg hinein: man sah, dass
etwas eingestellt war, konnte es aber nicht oeffnen. Dazu die Startseite, die
von einer laufenden Runde nichts zeigte, und Suchtreffer, die als Textzeilen
dastanden.

### Die Watchparty-Seite laesst sich endlich bedienen

Unter jedem Titel im Raum stand genau ein Knopf: "Verlassen". Die Folge liess
sich nicht oeffnen, die Staffel stand nirgends, und wer mitschaut, sah man
nicht. Am Rechner gibt es das alles seit langem - die Daten dafuer schickt das
Relay ohnehin mit, sie wurden nur nicht ausgelesen.

Jede Karte traegt jetzt Poster, Titel, "Staffel 3 · Folge 8 · AniWorld", die
Laufstelle, die Mitglieder und den Host, dazu die Aktionen "Folge oeffnen",
"Beitreten"/"Verlassen" und ein Mehr-Menue mit Hostuebergabe und Rauswurf.
Staffel und Folge stehen nur da, wo die Daten es hergeben; erfunden wird
nichts.

Geoeffnet wird ueber `oeffnungsZiel` in der Bruecke - dieselbe Aufloesung wie
`openWatchpartyItem` am Rechner: Anbieter aus `geraete-stand.anbieterFinden`,
Zieladresse aus dem Fortschritt der Runde statt aus der Serienadresse. Damit
landet man auf `.../bleach/staffel-3/episode-8` und nicht auf der Uebersicht.
Ohne aufloesbaren Anbieter bleibt der Knopf abgeschaltet, statt ins Leere zu
fuehren.

Ein Raum darf mehrere Titel fuehren. Jede Karte reicht ihren eigenen
Schluessel *und* ihren Raum durch, es gibt keinen "aktuellen Eintrag", der sich
ueberschreiben liesse - ein Klick auf Bleach oeffnet nie BLACK TORCH. Steht
derselbe Titel in zwei Raeumen, bleiben es zwei Karten mit zwei Staenden.
"Verlassen" betrifft wie am Rechner nur den einen Titel; der Raum selbst wird
allein in den Einstellungen entfernt.

Wer aus der Watchparty eine Folge oeffnet, kommt mit Zurueck auch wieder
dorthin und nicht auf die Startseite. Auf dem Fernseher sind alle drei
Aktionen je Karte eigene Fokusziele in der Reihenfolge der Karten.

Die Sync-Engine selbst ist unberuehrt: Driftgrenze, Hostwahl, Relay-Protokoll,
Wiederanschluss, Uhrenabgleich und Schleifenschutz stehen unveraendert in
`watchparty-sync.js`.

### Gemeinsam weiterschauen auf der Startseite

Die Reihe gab es, aber ihre Kacheln waren die einer Serie, die man allein
schaut: ein Balken vom letzten eigenen Messwert und sonst nichts. Man sah der
Startseite nicht an, dass ueberhaupt jemand mitschaut.

Jede Kachel in "Weiterschauen" zeigt jetzt die Stelle im Klartext
("12:04 / 24:10"). Eine Kachel aus einer Runde traegt zusaetzlich ihren Raum
unter dem Titel und darunter, wer gerade schaut - "Anna schaut gerade", "Anna
pausiert" -, und ihr Balken folgt der Stelle des Fuehrenden statt der eigenen
von vorhin. Ohne Standmeldung gilt fuenfundzwanzig Sekunden lang, wer zuletzt
einen Fortschritt geteilt hat.

Nachgezogen wird im Sekundentakt in Ort - nur Text und Balkenbreite, keine neue
Seite. Am Telefon spraenge sie sonst beim Blaettern, auf dem Fernseher
verschwaende jede Sekunde die Ansicht, die den Fokus haelt. Dieselbe
Ueberlegung wie `aktualisiereLiveKarten` am Rechner.

`Mitschaustand.java` rechnet dabei woertlich dasselbe wie `renderer.js`:
Frische von zwanzig Sekunden, der Host fuehrt, Position plus Alter plus Zeit
seit dem Empfang - bei einem Pausierten laeuft nichts weiter. Nicht ueber den
Kern, weil eine Bildlaufliste beim Zeichnen nicht auf eine Antwort warten kann;
die Prueffaelle daneben halten beide Fassungen zusammen.

`Watchparty.java` legt Standmeldungen jetzt nach Titel und Raum ab statt nur
die letzte. In einem Raum mit Bleach, BLACK TORCH und Korra zeigten sonst alle
drei Kacheln den Stand dessen, der zufaellig zuletzt gemeldet hat. Beim
Eintreffen wird markiert, welches Mitglied dieses Geraet ist - ohne das stuende
auf der eigenen Startseite "Wohnzimmer schaut gerade", waehrend man selbst das
Wohnzimmer ist.

### pausedBy und lastAction kamen nie an

`watchparty.js` warf beim Empfang einer Standmeldung zwei Felder weg. Das Relay
schickt sie, `main.js` und die Android-Oberflaeche lesen sie - angekommen sind
sie nie. Deshalb blieb "Angehalten von ..." auf beiden Geraeten leer. Wer
gedrueckt hat, ist etwas anderes als wer gerade stillsteht: zieht ein zweites
Geraet die Pause nur mit, bleibt der Ausloeser derselbe.

### Suchtreffer mit Bild

Die Suche geht ueber alle Anbieter gleichzeitig und zeigte ihre Treffer als
Textzeilen mit zwei Buchstaben als Platzhalter. Das Bild steht aber im selben
Verweis, den die Suche ohnehin ausliest.

`Trefferbild.java` holt es dort heraus: Bildmarke, Auswahlliste (die groesste
Fassung), verzoegerte Adressen wie `data-src` - denn wo eine steht, ist `src`
meist nur das durchsichtige Pixel -, sonst das Hintergrundbild. Nichts wird
nachgeschlagen und nichts aus dem Namen geraten. Logos, Sprachabzeichen,
Sprites, SVG-Symbole und Platzhalter zaehlen nicht: ein falsches Bild ist
schlechter als keins, und ohne Bild bleibt der gestaltete Platzhalter.

Anbieter mit reiner JSON-Schnellsuche liefern kein Bild mit. Fuer sie wird
einmal je Suche die gewoehnliche Trefferseite geholt und ueber die Adresse
zugeordnet - nicht je Treffer, und gar nicht, wenn schon alle Treffer ein Bild
haben.

### Geprueft

Gegen ein echt laufendes Relay mit der echten Android-Bruecke: `mitschauentest`
49/49, darunter drei Titel in einem Raum, derselbe Titel in zwei Raeumen und
die Standmeldung mit Kennung, Alter, Host, `pausedBy` und `lastAction`. Dazu 88
JUnit-Faelle - neu die Kachelrechnung und die Bildauslese - und die volle
JS-Suite, Typecheck und Lint.

Ein Android-TV-Emulator stand erneut nicht zur Verfuegung: kein Geraetetest,
kein Logcat, keine Screenshots. Die echte WebView-Navigation, das Bildladen der
Anbieter und der D-Pad-Durchlauf auf einem Fernseher sind damit nicht belegt.

## 1.43.0 — 25. August 2026

Zwei Dinge, die es auf dem Fernseher gar nicht gab: eine Startseite, die dem
Rechner entspricht, und eine Watchparty, die wirklich mitschaut. Dazu die
Werbung, die auf dem Foto oben rechts stand.

### Werbung auf den Anbieterseiten

Die beiden Karten auf AniWorld - "Wir sind fuer dich da" und "The file is ready
to download" - kamen durch drei Luecken zugleich. `isPageCriticalRequest` laesst
Bilder, Stilblaetter und Schriften ungeprueft durch, damit keine Seite am Filter
zerbricht; genau daraus bestehen diese Karten. Der `Werbefilter` mit den vollen
AdGuard-Regeln laeuft laut `geraetTraegt` erst ab drei Gigabyte und damit auf
keinem Fernseh-Stick. Und die `Kosmetik` fragt nur, was den Player zudeckt, und
fragt es erst nach dem Seitenende - eine Karte in der Ecke faellt gar nicht in
ihre Frage, und selbst wenn, haette sie vorher aufgeblitzt.

`Fernsehwerbung.java` schliesst alle drei. Ein Stilblatt geht ueber
`addDocumentStartJavaScript` in jedes Dokument, bevor dessen eigene Skripte
laufen - was benannt ist, ist nie sichtbar. Was nicht benannt ist, entscheidet
eine Punktevergabe mit der Schwelle vier, und keine einzelne Beobachtung gibt
vier: "Banner", "Popup" oder "Overlay" allein reichen konstruktiv nie. Ein
begrenzter MutationObserver holt das Nachgereichte, mit hartem Deckel bei 4000
geprueften Elementen je Dokument.

Geschuetzt sind Video, Formular, Anmeldung, Captcha und jeder Rahmen mit
unbekanntem fremdem Wirt - dort laeuft der Player, und die Hoster liefern ihn
von wechselnden Wegwerf-Adressen. Iframes werden nie pauschal entfernt.
Nirgends steht eine Bildschirmstelle: eine unsichtbare Klickflaeche wird daran
erkannt, dass sie durchsichtig und inhaltsleer ist, nicht daran, wo sie liegt.
Das Skript geht ausdruecklich nicht in den Rahmen des Hosters - VOE zaehlt mit,
was auf seiner Seite fehlt.

Auf der Anfrageseite prueft `istKernWerbeAnfrage` die kuratierten Kernlisten
jetzt *vor* der Ausnahme fuer Seitenbestandteile. Nur auf dem Fernseher, und
nicht im Hosterrahmen.

### Die Sperrmeldungen sind weg

"Popup blockiert", "Weiterleitung blockiert", "Externer Link blockiert" und
"Provider-Wechsel blockiert" - alle vier. Sie waren als Erklaerung gedacht und
kamen als Stoerung an: eine Werbekette versucht es in Schueben, und auf einem
Fernseher stand die Meldung quer ueber dem laufenden Bild. Gesperrt wird
unveraendert weiter; was geschehen ist, steht im Debug-Bau in der Spur.

### Die Startseite des Fernsehers

Sie zeigte drei Reihen zu je fuenf Kacheln. Jetzt zeigt sie, was der Rechner
zeigt: Titelhintergrund mit Bild, Folge, Fortschritt und zwei Aktionen, Wechsel
durch die zuletzt angefangenen Titel, Weiterschauen, Watchlist, Mediathek, Neue
Folgen, "Neu bei deinen Anbietern", "Empfohlen fuer dich", Anime, Serien und
Filme je einzeln mit ihren ausformulierten Gruenden, "Mehr anzeigen" und die
Entdeckungsseiten mit Nachladen. Gerechnet wird nichts davon dort: es sind
dieselben Klassen wie auf Telefon und Rechner.

Bedient wird sie mit der Fernbedienung: jedes Ziel traegt seinen Fokuszustand,
jede Reihe legt nach, bevor der Fokus ihr Ende erreicht, und der Platz wird je
Seite gemerkt. Der Titelhintergrund haelt an, sobald jemand in ihm navigiert.
In der Anbieteransicht erreicht das Steuerkreuz jetzt auch Sprachwahl und
Hosterliste - auf AniWorld sind das `<img>`- und `<li>`-Elemente, die keine
Auswahl nach Links und Knoepfen findet.

### Die Watchparty schaut auf Android wirklich mit

Bis hierher war sie auf Telefon und Fernseher ein Fortschrittsabgleich:
derselbe Raumcode, derselbe Weiterschauen-Stand - aber wer Pause drueckte,
drueckte allein. Gefehlt hat dabei keine Fachlogik. Verbindung,
Wiederanschluss, Uhrenabgleich, Raeume, Zielzeit und Driftgrenze standen von
Anfang an in den geteilten Modulen; wer Host ist, entscheidet ohnehin das
Relay. Gefehlt hat die Verkabelung zum Video im WebView - und ein Stueck, das
nur der Rechner hatte.

Dieses Stueck ist der Horcher am Player. Er stand in `main.js` und ist jetzt
`watchparty-sync.beobachterScript()`: woertlich dasselbe Skript auf beiden
Geraeten. Dazu kommt `steuerungEntscheiden()` - was mit einem eingehenden
Befehl zu geschehen hat, entschied bisher `main.js` allein. Beide Seiten fragen
jetzt dieselbe Funktion; `main.js` ist um ihre Kopie leichter geworden.

`Mitschauen.java` entscheidet nichts: was zu tun ist, fragt es ueber die
Bruecke im Kern, und was es in den Player einsetzt, ist das Skript, das der
Rechner dort einsetzt. Play, Pause, Sprung, Folgenwechsel und
Beitrittsabgleich laufen damit in beide Richtungen.

Dass es einen Folgenwechsel ueberlebt, haengt an drei Dingen: der Horcher
haengt am Dokument in der Abfangphase und nicht an einem Videoelement, er wird
bei jeder Rahmenmeldung nachgereicht - also auch nach Hoster- und
Sprachwechsel, nicht nur am Seitenende -, und der Zustand der alten Folge wird
verworfen, sonst wiese die Veraltungspruefung die ersten Befehle der neuen
Folge als Nachzuegler ab.

Keine Schleife: `applyScript` meldet vor jeder Anwendung an, was der eigene
Player gleich zurueckmelden wird, und der Horcher verschluckt genau dieses eine
Echo. Wer waehrend eines eingehenden Play selbst Pause drueckt, kommt weiterhin
durch. Kein Zeitgeber.

Kein Host, der keiner mehr ist: beim Verlassen der Anbieterseite und beim
Wechsel in den Hintergrund meldet sich das Geraet sofort ab. Im Hintergrund
geht ausserdem keine Tat mehr hinaus - ein von Android angehaltener Player ist
keine Entscheidung des Zuschauers.

Die Medientasten der Fernbedienung gehen jetzt in den Rahmen des Hosters.
Vorher liefen sie ueber `evaluateJavascript` und erreichten nur das
Hauptdokument - bei AniWorld und s.to liegt das Video woanders, und die Taste
tat schlicht nichts. Play und Pause sind getrennt statt Umschalter.

### Der 502 im Playerkasten

Ein Serverfehler im Rahmen blieb als fremde Fehlerseite stehen, weil
`onReceivedError` nur den Hauptrahmen sieht und `onReceivedHttpError` gar nicht
ueberschrieben war. Jetzt wird der Rahmen einmal nachgeladen und beim zweiten
Mal durch einen eigenen Satz ersetzt - nur der Rahmen; Folgenliste, Sprachwahl
und Hosterliste bleiben unberuehrt.

### Geprueft

Die neue Suite `mitschauentest` faehrt die echte Android-Bruecke gegen ein
echtes Relay: Play, Pause, Sprung in beide Richtungen, Folgenwechsel von beiden
Seiten, Hoster- und Sprachwechsel, Hostwechsel beim Verlassen, Beitrittsabgleich,
Reconnect und zehn Tastendruecke, die zehn Ereignisse ergeben (31/31).
`playertest` prueft den Horcher gegen ein nachgebautes Video samt Loop-Schutz
und Austausch des Videoelements (32/32). Dazu 43 JUnit-Faelle fuer die
Regellisten der Werbeentfernung und die Folgenerkennung.

**Nicht geprueft:** Es stand kein Android-TV-Emulator zur Verfuegung. Kein
Gerätetest, kein Logcat, keine Screenshots.

## 1.42.0 — 25. August 2026

Die vier letzten Unterschiede zur Startseite des Rechners sind weg: Kalender,
Jahresrueckblick, YouTube-Reihe und die Schalter fuer sichtbare Reihen. Auf dem
Weg dorthin kam wieder ein Fehler ans Licht, der schwerer wiegt als das Feature.

### Eine Serie konnte auf Android nie abgeschlossen werden

Nicht selten - nie. `seitendaten.js` liest laengst die Grenzen einer Serie:
welche Staffel die letzte ist und welche Folge darin. `Titelbild` griff daraus
nur das Bild und das Favicon heraus und warf den Rest weg. Damit erreichten
`finalSeason` und `finalEpisode` die geteilte Regel nie. Die letzte Folge wurde
abgehakt wie jede andere, der Eintrag blieb in "Weiterschauen" stehen und
wartete auf eine Folge, die es nicht gibt - die Mediathek konnte auf diesem Weg
gar nicht gefuellt werden.

Die Auskunft der Seite laeuft jetzt durch `fortschritt.gepruefteSeitendaten` -
dieselbe Pruefung, die der Rechner benutzt, und sie wirft weg, was zu einer
anderen Adresse gehoert. Uebernommen werden Titel, Art, Staffelgrenzen und
nicht spielbare Folgen. Mit denselben Messwerten in Node: ohne Grenzen
`completed=false`, mit ihnen `completed=true`.

### Der Kalender

Die Runde um die beiden Parser stand in `main.js` und war damit an Electron
gebunden - welche Adressen probiert werden, in welcher Reihenfolge, wie lange
eine Antwort gilt und auf welche Woche gekuerzt wird. Sie steht jetzt in
`src/kalender.js`; `discover.js` mit den Parsern war ohnehin schon geteilt.
`main.js` wird dabei um 144 Zeilen leichter.

Auf dem Telefon steht der Kalender als Reihe "Diese Woche" auf der Startseite,
mit einer eigenen Ansicht dahinter: ein Reiter je Wochentag mit Eintragszahl,
darunter die Folgen mit Fassung und Anbieter. Gemessen auf dem Emulator: 139
Eintraege von S.to ueber `api/calendar`, 92 von AniWorld ueber `animekalender`,
nach dem Wochenfilter 134.

### Rueckblick und Jahresrueckblick

Hier fehlte nicht die Ansicht, sondern die Datenbasis: **die Android-App hat nie
eine Sekunde Wiedergabezeit aufgezeichnet.** Der Schritt von der Messung zur
Sitzung stand in `main.js`. `statistik.js` lag zwar laengst im Kern, bekam dort
aber nie eine Meldung; ein Rueckblick haette zwangslaeufig eine leere Bilanz
gezeigt - schlimmer als keiner, weil eine Null wie eine Aussage aussieht.

Der Schritt liegt jetzt in `src/sitzungslauf.js` und wird von beiden Geraeten
gefahren, die Ablage in `Statistik.java` mit `sitzungen.json` im Format des
Rechners. Geschrieben wird alle 30 Sekunden und beim Pausieren - auf einem
Telefon wird eine App nicht beendet, sie verschwindet.

Darauf sitzen zwei Ansichten. Der Rueckblick mit Zeitraeumen, Kennzahlen und
Ranglisten; der Jahresrueckblick als Kartenfolge mit derselben Abfolge wie am
Rechner - Auftakt, Watchtime, Folgen, Abschluesse je Gattung, Serie und Film des
Jahres, Genre, Mix, Strecke, Wochentag, Rekordtag, laengste Sitzung,
Tageszeit-Typ, Wiederholungen, Monat, erster und letzter Titel, Fakten, Finale.
Jede Karte faellt weg, wenn ihre Zahl nicht belegt ist, und der Zeitraum steht
ausdruecklich dabei: was vor der Messung liegt, wird nicht behauptet.

### YouTube bekommt seine eigene Reihe

Mit der Begruendung des Rechners: ein angefangenes Video und eine angefangene
Serie sind zwei verschiedene Dinge. Gemischt schiebt das eine das andere aus der
Reihe, und weil YouTube-Videos oft kommen und gehen, waeren es meist die Serien,
die verdraengt werden. Die Namensliste kommt aus `youtube.js` im Kern; nur der
dreizeilige Abgleich laeuft in Java, damit nicht je Eintrag und Zeichenlauf ein
Aufruf in den Kern geht.

### Sichtbare Startseitenreihen

Sieben Schalter unter "Startseite" in den Einstellungen. Die Schluessel sind
absichtlich dieselben wie am Rechner (`showHero`, `showFavorites`,
`showYoutube`, `showPersonal`, `showCategories`, `showReview`), damit sie
spaeter ueber denselben Geraeteabgleich wandern koennen; `showCalendar` kommt
dazu, weil der Kalender hier eine Reihe ist und keine Seite in der Seitenleiste.
Sind alle Reihen aus, steht der Weg zurueck auf der Startseite selbst - dort, wo
der Mangel auffaellt, und nicht in einer Einstellung, die man erst suchen muss.

### Ohne Netz verschwindet nichts mehr wortlos

Der Empfehlungslauf faengt einen gescheiterten Abruf ab und gibt eine leere
Liste zurueck. Das ist richtig - ein Ausfall bei einem Anbieter soll nicht die
ganze Reihe zum Fehler machen. Die Oberflaeche las "leer und fertig geholt" als
"dazu gibt es nichts" und liess die Reihe ganz weg; auf einem Telefon ohne
Empfang verschwand damit die halbe Startseite kommentarlos.

Jetzt unterscheidet `Netz.vorhanden()` die beiden Faelle. Dazu ein
Zwischenspeicher, der die fuenf Vorschlagsreihen und die Kalenderwoche als
Ergebnis auf die Platte legt und beim Start *vor* dem Lauf einliest: ein Start
ohne Netz zeigt den letzten bekannten Stand samt seinem Alter ("Ohne Netz -
Stand vor 2 Minuten") und einen Knopf. Ist gar nichts da, steht ein erklaerter
Offline-Zustand mit "Erneut versuchen" - einmal fuer alle Vorschlagsreihen, und
die oertlichen Bereiche bleiben unangetastet.

Ein alter Stand bekommt eine kuerzere Frist als ein frischer (eine Minute statt
einer Viertelstunde), damit die Rueckkehr des Netzes schnell auffaellt. Und
"Ohne Netz" steht nur da, wenn wirklich keine Leitung da ist; sonst heisst es
"Gerade nicht erreichbar" - eine Zeile behauptet nichts ueber einen Zustand, den
sie nicht kennt.

### Der Pruefstand

Die Fortschrittsregel haengt an Schwellen, die in echter Zeit gemessen werden:
2:30 Wiedergabe, 90 Prozent, 60 Sekunden fuer den Rueckweg. `messung.js`
deckelt den Zuwachs bewusst auf die wirklich verstrichene Zeit - ein schnell
durchgezogenes Video zaehlt nicht. Eine Pruefung aller Faelle dauerte damit
Stunden.

Abgekuerzt wird deshalb nicht die Regel, sondern das Video. Der Pruefstand
liefert genau das, was das Messskript aus der Seite gelesen haette, und
uebergibt es `Messung.verbuchen`; ab dieser Zeile ist alles unveraendert die
Strecke einer echten Wiedergabe. Er liegt in `app/src/debug/java` - der
Release-Bau uebersetzt einen leeren Rumpf ohne Empfaenger, ohne Aktion und ohne
einen einzigen Zugriff auf die Ablage. Es fehlt dort also nicht der Schalter,
sondern der Code.

### Kleinigkeiten

- Beim Verlassen einer Anbieterseite wird die offene Sitzung geschlossen; ohne
  das bliebe die letzte Folge eines Abends ungezaehlt.
- Ein vorgeladener Stand loeste beim Einbau eine Abrufschleife aus - sechs
  Abrufe derselben Reihe in drei Sekunden. Jetzt entscheidet der Zeitpunkt und
  nicht die Herkunft, und er wird auch dann gesetzt, wenn nichts hereinkam.
- Der Pruefstand haengt sich an die App, die ihn eingerichtet hat. Beim
  Neuaufbau leben zwei Ansichten kurz nebeneinander, und das `onDestroy` der
  alten meldete den Empfaenger der neuen ab.

### Geprueft

Neu: 33 Unit-Pruefungen und 17 Pruefungen auf dem Geraet
(`FortschrittGeraeteTest`, `StartseiteGeraeteTest`), dazu drei Faelle mehr im
`rueckblicktest` (78/78). Alle Suiten des Rechners bestanden, Lint und Typecheck
sauber, `assembleDebug` und `lintDebug` erfolgreich.

Gefahren auf einem eigens angelegten Emulator (AVD `elfix_pruef_api35`, Pixel 6,
Android 15 / API 35, 1080x2400 bei 420 dpi): alle elf Wiedergabefaelle - vor
2:30, ueber 2:30, 75 Prozent, Folgenwechsel, Sprung nach vorn, letzte
Serienfolge, Film, Watchlist zu Mediathek, App-Neustart, Prozessabbruch und die
Frage nach Doppelten. Dieselbe Abfolge wurde anschliessend Schritt fuer Schritt
durch `fortschritt.medienStandVerbuchen` in Node nachgefahren; jeder Wert stimmt
ueberein.

Dazu Hoch- und Querformat, 720x1280 und 1440x3120, Prozessneustart nach
Rotation, Offline-Start mit und ohne Cache, langsames Netz (EDGE mit
UMTS-Verzoegerung), fehlende Bilder, schnelles Scrollen, mehrfaches Antippen,
Watchlist und Weiterschauen, Zuruecknavigation, Hintergrund und Fortsetzen. Der
Speicher steigt beim Scrollen nicht (233 MB vor, 161 MB nach vierzig Wischen),
und nach dem Start steht je Reihe genau ein Abruf - auch nach zwanzig
Bildschirmwechseln.

Nicht uebernommen und einzeln begruendet: die Kalenderfilter nach Art und
Fassung, die Genre-Aufteilung im Rueckblick (sie kommt aus dem Geschmacks-Cache
des Empfehlungslaufs), `providerCardMeta`, `librarySort` und das
Erscheinungsbild des Rechners.

## 1.41.0 — 25. August 2026

Die Startseite des Telefons zeigt jetzt dasselbe wie die des Rechners. Auf dem
Weg dorthin kamen zwei Fehler ans Licht, die schwerer wiegen als das Feature:
Android hat nie einen Wiedergabefortschritt gespeichert, und der Herz-Knopf tat
in den meisten Faellen gar nichts.

### Android hat nie Fortschritt verbucht

Nicht selten, nicht gelegentlich — nie. "Weiterschauen" konnte damit gar nicht
funktionieren, und was dort trotzdem stand, kam vom Geraeteabgleich.

Die Ursache liegt im Unterschied der beiden Apps. Am Rechner liegt der Hoster in
einem eingebetteten Rahmen, und die Adresse der Anbieterseite bleibt in der
Ansicht stehen. Auf dem Telefon ersetzt "Video oeffnen" bei AniWorld das
*oberste* Dokument: danach steht dort vidmoly.biz. Gemeldet wurde genau diese
Adresse, und die Fortschrittsregel verwarf sie zu Recht — sie erkennt darin
keine Folge.

Lautlos war es, weil ausgerechnet dieser frueheste Ausstieg der Regel als
einziger keine Diagnose traegt. Im Protokoll stand also die gemessene Sekunde
und danach nichts.

Jetzt zaehlt die zuletzt besuchte Folgenseite, sobald die laufende Adresse dem
Anbieter nicht mehr gehoert. Nur dann — wer beim Anbieter selbst weiterblaettert,
meldet weiter seinen wirklichen Ort. Nachgemessen auf einem S24 Ultra: vor 150
Sekunden Wiedergabe bleibt der Stand bei null, die 2:30-Schwelle haelt; danach
steht er in der Ablage.

Dazu protokolliert Android jetzt, *warum* die Regel einen Stand nicht uebernimmt
— einmal je Art, nicht zwoelfmal in der Minute.

### Der Herz-Knopf tat meistens nichts

Er taeuschte der Fortschrittsregel einen Mindeststand vor, damit sie ueberhaupt
einen Eintrag anlegt. Das hatte zwei Folgen, und beide waren falsch: bei einer
Serienuebersicht und bei jeder Folge ausser der ersten legte sie nichts an — ohne
2:30 Wiedergabe und ohne Folge 1 blockiert sie —, und wo sie anlegte, trug der
Eintrag zehn Prozent Fortschritt und stand damit sofort auch in
"Weiterschauen". Vorgemerkt und angefangen sind aber zwei verschiedene Dinge.

Vormerken hat jetzt eine eigene Regel im geteilten Modul. Der Rechner benutzt
dieselbe, wenn ein Suchtreffer auf die Watchlist wandert.

### Der Empfehlungslauf steht jetzt einmal

Geschmacksprofil, Kandidatensuche, Katalogtiefe, Entdeckungsseiten und die
Anreicherung mit externen Metadaten lagen in main.js und waren dadurch an
Electron gebunden — an drei Dinge: einen Seitenabruf, eine Datei und ein
Fenster. Android konnte damit nichts anfangen und hatte deshalb ueberhaupt keine
Empfehlungen.

Sie stehen jetzt in src/empfehlungslauf.js, bekommen diese drei Dinge gereicht
und laufen unveraendert im Kern der Android-App. Damit rechnen beide Geraete
dieselbe Rangfolge mit denselben Schwellen und denselben Begruendungen.

Das Telefon rechnet mit kleineren Zahlen — Pool 1200 statt 4000 —, weil der
Kern-WebView daneben schon den Werbefilter traegt. Es ist dieselbe Liste, sie
endet nur frueher.

### Die Startseite des Telefons

Titelhintergrund mit dem Bild des Titels, der Folge, dem echten Stand
("3:18 / 22:51"), einem Fortschrittsbalken und zwei Knoepfen; er wechselt alle
fuenfzehn Sekunden durch die fuenf zuletzt geschauten Titel, und die Punkte
darunter sind auch Bedienung.

Darunter waagerechte Reihen statt einer senkrechten Liste: Neue Folgen,
Weiterschauen, Gemeinsam weiterschauen, Watchlist, Mediathek, Neu bei deinen
Anbietern, Empfohlen fuer dich, Anime, Serien und Filme fuer dich. Jede
Vorschlagskarte traegt den Satz, warum sie dasteht — "Passend zu Naruto auf
deiner Watchlist", nicht "empfohlen".

"Mehr anzeigen" oeffnet je Art eine eigene Seite, die beim Scrollen weiterlaedt
und ihre Stelle behaelt, wenn man einen Titel oeffnet und zurueckkommt.

Hochkant statt quer, weil eine liegende 16:9-Flaeche auf einem schmalen
Bildschirm entweder zwei Zentimeter hoch waere oder das Bild bis zur
Unkenntlichkeit beschneidet. Die Reihen laufen ueber den Seitenrand hinaus,
damit die letzte sichtbare Kachel andeutet, dass es weitergeht. Beim Drehen
werden die Masse neu gerechnet — vorher blieben es die des Hochformats —, ohne
dass dabei irgendetwas neu geholt wird.

### Und die Bilder bleiben bezahlbar

Ein Raster, das beim Scrollen unbegrenzt waechst, haelt jedes gesetzte Bild an
seiner Ansicht fest, auch wenn die Karte laengst hundert Zeilen weiter oben
steht. Bei dreihundert Karten sind das mehrere hundert Megabyte, und die App
verschwindet lautlos. Geladen wird jetzt, was in der Naehe des Bildschirms ist,
und wieder freigegeben, was es nicht mehr ist; zurueck bleibt der gestaltete
Platzhalter.

### Kleinigkeiten

- "Weiterschauen" sortiert auf dem Telefon jetzt nach derselben Staffelung wie
  am Rechner. Vorher zaehlte nur "zuletzt geschaut", und ein Eintrag ohne diesen
  Zeitstempel fiel ans Ende, obwohl er der zuletzt angefasste war.
- Auf keiner Kachel von "Neu bei deinen Anbietern" stand je ein
  Erscheinungsdatum — auch am Rechner nicht: in die Extraktion ging das ganze
  Abrufergebnis statt seines Quelltextes, und daraus wurde "[object Object]".
- Der Fortschrittsbalken zeigt Stand durch Laufzeit, nicht das abgelegte Feld.
  Das ist dieselbe Rechnung wie am Rechner und aktueller als der Merker, der an
  bestimmten Stellen absichtlich gesetzt wird.

## 1.40.1 — 24. August 2026

Zwei Sperren, die zu spaet kamen - und deshalb selbst das waren, was sie
verhindern sollten.

### AniWorld wurde weiss, nachdem die Werbung blockiert war

Gemeldet war: auf AniWorld erschien "Weiterleitung blockiert", und danach war
die Ansicht weiss oder blieb dauerhaft bei "wird geladen ...". Die naheliegende
Lesart - der Blocker sperrt zu viel - war die falsche. Er sperrte zu spaet.

Ein Klick auf einen Hoster gab der Seite vier Spruenge Budget, damit die Kette
des Hosters aufgehen kann. Verbraucht wurde dieses Budget aber, *bevor*
irgendjemand nach dem Ziel gefragt hatte. Die Werbeskripte einer Episodenseite
feuern genau in diesem Augenblick; sie nahmen die vier Spruenge, und gesperrt
wurde erst der fuenfte. Da war die Folgenseite drei Navigationen her, und
stehen blieb, was zuletzt bestaetigt worden war: eine leere Werbe-Weiche.

Genau in dieser Reihenfolge sah es der Benutzer - erst die Meldung, dann weiss.
Die Meldung war nie zu frueh, sie war zu spaet.

Das Budget bleibt, denn ohne es geht der Hoster nicht auf: dessen zweiter
Sprung kommt vom Skript und nicht vom Server. Es greift jetzt aber nur noch
dort, wo wirklich eine solche Kette laufen kann - bei einer Weiterleitung des
Servers, oder bei einem Sprung aus einem Dokument, das dem Anbieter schon nicht
mehr gehoert. Der Werbesprung ist keines von beidem: er kommt aus dem Skript
und geht von einer Seite des Anbieters aus. Er wird gesperrt, waehrend die
Folgenseite noch dasteht - und damit bleibt sie stehen.

### Und die Ladeschicht ging nie wieder weg

Der zweite Teil derselben Meldung, aber eine eigene Ursache: die Schicht
"AniWorld wird geladen ..." wird abgeraeumt, wenn eine Seite fertig laedt. Eine
abgebrochene Navigation laedt nie fertig. Also blieb sie stehen, bis jemand den
Anbieter wechselte.

### Der Autoplay-Schalter klebte ueber der Serienuebersicht

Er entschied nach der Form der Seite - "oberstes Dokument, kein grosser Rahmen"
-, und das trifft auf jede Hosterseite zu, aber eben auch auf eine Startseite
ohne jedes Video. Jetzt entscheidet, ob dort etwas laeuft: Folge, Film,
YouTube-Video ja; Startseite, Suche, Uebersicht und Shorts nein. Und er
verschwindet wieder, wenn man vom Video zurueckgeht - YouTube wechselt die
Seite, ohne das Dokument neu zu laden.

## 1.40.0 — 24. August 2026

Drei Fehler, die sich beim Nachmessen als drei ganz verschiedene Dinge
herausgestellt haben - und zweimal war die naheliegende Erklaerung die falsche.

### Aus Attack on Titan wurde eine fremde Serie

Gemeldet war: nach dem Wechsel zur naechsten Folge standen Titel, Beschreibung
und Genres von "Young Ladies Don't Play Fighting Games" auf der Karte, waehrend
das Bild noch Attack on Titan zeigte. In den Daten sah das so aus:

    url:          .../attack-on-titan/staffel-3/episode-20
    thumbnail:    .../attack-on-titan-stream-cover-...
    title:        "Young Ladies Don't Play Fighting Games"
    finalSeason:  1     (Attack on Titan hat vier)

- **Der Autostart hat eine Empfehlungskachel angeklickt.** Er sucht auf der
  Seite einen Play-Knopf und wertet dafuer das Wort "play" - im Text wie in der
  Klasse. In "Young Ladies Don't **Play** Fighting Games" steht es. Die Kachel
  liegt auf AniWorld in jeder Empfehlungsspalte, und deshalb war es immer
  dieselbe fremde Serie. Im Protokoll:
  `startknopf-geklickt:Young Ladies Don't Play Fighti`
- Ein Play-Knopf fuehrt jetzt nicht mehr von der Seite weg - er startet, was
  schon da liegt -, und "play" zaehlt nur als Aufschrift eines Knopfes, nicht
  als Wort in einem Titel. Die Aufforderung von Filmo ("Tippe auf Play, um die
  Wiedergabe zu starten") hat ihre eigene Regel und bleibt
- **Danach schrieb der Fortschritts-Takt die falsche Serie fest.** Er merkt
  sich die Adresse ganz oben und schickt das Seitenskript erst ein Dutzend
  Awaits spaeter los - Steuerung, Chat, Bildstufe, Autoplay, Marke liegen
  dazwischen. Wechselt die Folge in diesem Fenster, liest das Skript die neue
  Seite, waehrend der Aufrufer noch die alte Adresse haelt
- Jedes Ergebnis des Seitenskripts traegt jetzt seine eigene Adresse mit. Passt
  sie nicht zur Serie, fallen Titel, Titelbild und Serienlaenge heraus, und der
  bestaetigte Stand bleibt stehen. Lieber eine Angabe zu wenig als die einer
  fremden Serie
- Eine Folgenueberschrift ist kein Serientitel mehr: "Episode 21 Staffel 3 von
  Attack on Titan | AniWorld.to" wird auf "Attack on Titan" zurueckgefuehrt,
  und wo die Seite nichts hergibt, entscheidet der Serien-Slug der Adresse
  statt des letzten Pfadteils - der hiess bisher bei jeder Serie "Episode 21"
- Ein verdorbener Titel blieb nicht bei sich: er ging als Suchbegriff an die
  Metadaten und erzeugte dort einen Eintrag, der zu keiner der beiden Serien
  gehoerte - fremder Titel, eigenes Jahr, eigene IMDB-Kennung, Konfidenz
  UNMATCHED

### Leere Flaechen statt Titelbilder

- **Die Bilder waren da.** 337 Bilder auf der Startseite von AniWorld, keines
  ohne Masse, jedes vollstaendig geladen - und die Kachelreihe oben trotzdem
  dunkelblau. AniWorld blendet in seinem eigenen Stylesheet jedes Bild aus,
  das noch ein `data-src` traegt:

      .homeContentPromotionBoxPicture img[data-src],
      .seriesCoverBox img[data-src],
      .coverListItem img[data-src] { opacity: 0; }

  Sichtbar wird ein Bild dort nicht durch seine Adresse, sondern dadurch, dass
  das Lazyload-Skript das Attribut nach dem Umhaengen entfernt. Kommt dieses
  Skript nicht durch, laedt ELFIX das Bild - und die Seite versteckt es
- Die Nachreichung raeumt die Lazy-Attribute jetzt ab, genau wie das Skript der
  Seite es taete. Nur dort, wo wirklich ein Bild uebernommen wurde: sonst
  bliebe der durchsichtige Platzhalter sichtbar und nichts koennte mehr
  nachkommen
- **Karten mit gescheitertem Bild sehen nicht mehr aus wie Karten ohne Bild.**
  Es gibt eine gezeichnete Ersatzgrafik, und der Fehlschlag wird mit Zeitpunkt
  gemerkt statt als Urteil: nach fuenf Minuten ist dieselbe Adresse wieder
  einen Versuch wert, und wer wieder online geht, bekommt ihn sofort
- Frueher wurde die Adresse bei einer fehlgeschlagenen Reparatur geleert. Damit
  kostete ein Aussetzer von zehn Sekunden das Bild bis zum naechsten Neustart -
  ohne Adresse konnte die Karte nie wieder etwas anzeigen
- Und kein Kreislauf mehr: eine Adresse, die eben gescheitert ist, wird nicht
  im naechsten Zeichnen wieder in denselben `src` gesetzt

### "Werbeblocker sind auf VOE nicht erlaubt"

Bei Filmo zeigte der deutsche VOE-Stream statt des Films eine Warnung. Zwei
naheliegende Erklaerungen waren falsch, und das Nachmessen hat sie beide
ausgeschlossen: am Netz lag es nicht - im Mitschnitt fiel keine einzige Anfrage
an VOE selbst, und auch mit allen sechs geblockten Fremdhosts freigegeben blieb
die Warnung. Am Popup-Schutz lag es auch nicht - ein Spion auf `window.open`
zeigt, dass der Player es beim Klick gar nicht aufruft.

- **Es lag an einer Datei, die der Filter zu Recht abweist:** Googles
  Werbe-SDK `imasdk.googleapis.com/js/sdkloader/ima3.js`. VOEs Player fragt
  nach `google.ima`; findet er nichts, haelt er das fuer einen Werbeblocker
  und spielt nicht
- **AdGuard loest das seit Langem - aber domaingebunden.** Fuer `voe.sx` traegt
  die Regel ein `$redirect=google-ima3` ("nicht abweisen, sondern eine Attrappe
  ausliefern"), dazu sieben voe.sx-eigene Scriptlets. Gemessen an den echten
  Listen: `voe.sx` bekommt 11 Scriptlets und den Redirect,
  `tracylocalschool.com` vier Scriptlets und keinen. VOE liefert seinen Player
  naemlich laengst nicht mehr von `voe.sx`, sondern von taeglich wechselnden
  Adressen - dort greift keine dieser Regeln. Deshalb ist der Fehler
  zurueckgekommen, ohne dass an ELFIX etwas geaendert wurde
- Das SDK bleibt geblockt. In den Rahmen des Hosters wird AdGuards eigene
  Attrappe eingespielt - sie beantwortet die Frage, ob es das SDK gibt, und
  kann keine Werbung zeigen. Erkannt wird der Rahmen an der Einbettung, nicht
  am Namen: eine Liste von VOE-Adressen waere schon beim Aufschreiben veraltet
- **Im Player-Rahmen fallen die generischen Verbergen-Regeln weg**, die
  hosterspezifischen bleiben. 278 kB Selektoren gehoeren auf eine Inhaltsseite,
  nicht in einen fremden Player: dort legt ein Anti-Adblock-Skript einen Koeder
  mit genau so einem Namen an und misst seine Hoehe. Nachgemessen im laufenden
  Rahmen - ein `<div class="ad-space">` stand sofort auf `display:none`
- Popunder, Umleitungen, Werbeskripte und Tracker fallen unveraendert. Geprueft
  mit echten Klicks: der Film laeuft (1:21:27), Pause haelt, Play setzt fort,
  der Streamwechsel auf Englisch laedt neu, und der Popunder auf
  `blue-ribbonmacadamizeprovide.com` bleibt geblockt
- Jede Blockade **im Rahmen des Hosters** kommt jetzt zusaetzlich ins
  Protokoll, mit Rahmen, Typ, Ziel und Regel. Genau diese Angabe hat bei der
  Suche gefehlt: die Liste im Fenster nennt die Adresse, aber nicht, in welchem
  Dokument die Anfrage entstand - und was auf der Anbieterseite faellt, ist
  Werbung, waehrend dasselbe im Player-Rahmen der Grund sein kann, warum nichts
  mehr laeuft

### Proben

- `startknopftest` faehrt die echte Auswahl aus main.js gegen eine Seite mit
  genau der Kachel, die den Fehler ausgeloest hat - und gegen die Knoepfe, die
  weiter als Startknopf gelten muessen
- `folgentiteltest` deckt den ganzen Weg ab: Serienkennung aus Folgen-,
  Staffel- und Serienadresse, das verspaetete Ergebnis der vorigen Navigation,
  und der Cache-Eintrag, der aus einem verdorbenen Titel entstanden ist. Mit
  Gegenprobe - ohne den Riegel entsteht er wieder
- `bildfallbacktest` prueft Ersatzgrafik, Wiederholbarkeit und den fehlenden
  Kreislauf am echten Quelltext des Renderers
- `hosterplayertest` haelt fest, dass AdGuards Attrappe da ist, `google.ima`
  anlegt und nichts nachlaedt - und dass im Player-Rahmen die generischen
  Regeln weg sind, die hosterspezifischen aber nicht
- `bildnachreichungtest` misst jetzt auch, dass das Lazy-Attribut wirklich
  verschwindet - daran hing die ganze Sichtbarkeit

## 1.39.2 — 24. August 2026

Die Liste sprang beim Scrollen nach oben.

- Kein Scroll-Fehler, sondern ein Neuzeichnen. `bestandGeaendert()` baut die
  sichtbare Seite von Grund auf neu auf - `content.removeAllViews()`, und
  `mobilePage()` legt dabei eine neue ScrollView an. Die alte ist danach weg,
  samt ihrer Position, also faengt die Seite oben an
- Solange das nur nach einem eigenen Handgriff geschah, fiel es kaum auf: der
  kam ja von einer sichtbaren Stelle. Seit der Geraeteabgleich in 1.38.0 ueber
  `Bestand.setzeRoh()` hier hereinreicht, kommt es auch von aussen - ein Schub
  vom anderen Geraet, und die Liste springt unter dem Finger nach oben. Daher
  auch das "manchmal": es haengt daran, ob gerade ein Abgleich hereinkommt
- Die Position wird jetzt vor dem Neuzeichnen gemerkt und danach wieder
  gesetzt. Ausdruecklich nur an dieser Stelle und nicht in `mobilePage()`: wer
  eine Liste *oeffnet*, soll weiter oben anfangen
- `scrollTo` statt `setScrollY`, weil die ScrollView dabei auf das kappt, was
  wirklich da ist - wurde die Liste durch den Abgleich kuerzer, landet man am
  neuen Ende statt im Leeren. Und der Umweg ueber `post()`, weil die frisch
  gebaute Seite noch nicht vermessen ist; vorher waere jede Position ausserhalb
  und wuerde auf null gekappt

Nur Android. Am Rechner aendert sich nichts.

## 1.39.1 — 24. August 2026

Zwei Dinge, die auf AniWorld gemeldet wurden - beide am Rechner, beide aelter
als 1.39.0.

- **"Naechste Folge" landete bei einer fremden Serie.** Gemeldet an Attack on
  Titan: der Knopf fuehrte immer zu "Young Ladies Don't Play Fighting Games".
  Der Knopf und der Zaehler leben in der Anbieterseite - im Vollbild deckt
  deren Fenster alles zu -, und ihr Klick kommt ueber eine Konsolenzeile
  zurueck, den einzigen Kanal, den es dort ohne Preload gibt. Was dort
  hereinkam, wurde gefahren: ohne Frage, ob es dieselbe Serie ist. Jetzt steht
  ein Torwaechter davor, und was nicht die naechste Folge derselben Serie ist,
  wird nicht gefahren, sondern gemeldet
- **Der Folgenlink wurde an der blossen Nummer gesucht** - "irgendein Link, der
  auf `/episode-N+1` endet". Auf einer Anbieterseite stehen davon Dutzende: in
  "Neue Episoden", in "Das schauen andere", in der Vorschlagsspalte. An zwei
  Stellen (`readNextEpisodeLink` und der Fuehler in `messung.js`) wird jetzt
  zuerst gefragt, ob der Link ueberhaupt zu dieser Serie gehoert
- **Die Bilder auf AniWorld blieben leer.** Die Seite haengt ihre Cover nicht
  in den `<img>`, sondern daneben in `data-src`; im `src` steht ein
  durchsichtiges PNG von einem Pixel, und tauschen soll das ein Skript von
  einem fremden Wirt. ELFIX reicht solche Bilder selbst nach - nur war die
  Nachreichung blind geworden: der eingebettete Platzhalter trug keines der
  Woerter, an denen ELFIX Beiwerk erkennt, galt damit als brauchbares Bild, und
  ein Bild von einem Pixel ist sofort fertig geladen. Sie sah also ein Bild,
  das schon da war, und liess das Cover daneben liegen. Eine eingebettete
  Adresse ist jetzt nie das gemeinte Bild
- Zwei neue Proben fahren beides mit dem echten Quelltext: die Folgensuche in
  einer Seite mit genau den Links, die den Fehler ausgeloest haben, und die
  Bildnachreichung an den `<img>`, wie sie auf aniworld.to stehen

## 1.39.0 — 24. August 2026

Die APK holt auf: sie zeigt Titelbilder statt Anfangsbuchstaben, und sie
filtert Werbung nach denselben Regeln wie der Rechner statt nach Domainnamen.

### Titelbilder

- **Die Karten der APK zeigen das Titelbild** - in Weiterschauen, auf der
  Merkliste, in der Mediathek und im Verlauf, auf dem Telefon wie auf dem
  Fernseher. Das Bild fehlte nie: es steht im Eintrag und kommt sogar ueber den
  Geraeteabgleich mit. Es hat nur niemand geholt. Bis es da ist - und fuer
  Eintraege, die keines haben - bleibt der gestaltete Platzhalter mit den
  Anfangsbuchstaben stehen, es entsteht also kein Loch
- **Welches Bild zum Titel gehoert, entscheidet dieselbe Regel wie am
  Rechner.** Die Auswahl stand als Textblock mitten in `main.js` und war damit
  nur dort zu haben; sie liegt jetzt in `src/seitendaten.js`, und der Kern der
  Android-App spielt genau diesen Quelltext in die Anbieterseite ein - wie
  schon beim Messskript. Ein zweites Verfahren waere ein zweites Programm, und
  ein Bild aus der Empfehlungsspalte nebenan ist schlimmer als gar keins
- **Ein Eintrag ohne Bild bekommt eines nachgereicht**, sobald seine Seite
  offen ist. Die geteilte Regel setzt das Bild nur beim Anlegen - wer seine
  Titel vom Rechner geerbt hat oder aus einer aelteren Fassung mitbringt, saehe
  sonst dauerhaft Buchstaben. Nachgetragen wird nur, wo nichts steht, und an
  dem Eintrag, den der Kern zu dieser Adresse nennt
- Geholte Bilder liegen im Arbeitsspeicher und auf der Platte, verkleinert
  schon beim Dekodieren: eine Liste flackert beim Blaettern nicht, ein Telefon
  im Mobilfunk laedt dasselbe Poster kein zweites Mal, und vierzig Megabyte
  Ablage sind die Grenze
- Noch ohne Bild bleiben Suchtreffer: sie sind noch gar kein Eintrag, und die
  Trefferliste der Anbieter gibt keines her
- Eine neue Probe faehrt das Skript in einem nackten Kontext, wie ihn ein
  WebView stellt: es kommt ohne Electron und ohne Node aus, findet das Bild
  einer Seite - und erfindet keins, wo keins steht

### Der Werbeblocker

- **tsurlfilter faehrt jetzt in der APK mit** - dieselbe Engine, die am Rechner
  filtert, und dieselbe Datei (`adblock-engine.js`) faehrt sie. Damit gilt auf
  dem Telefon die ganze Regelsprache der AdGuard-Listen: Regeln mit Pfad,
  Bedingungen wie `$script`, `$third-party` oder `$domain=`, die Ausnahmen
  (`@@`), ueber die Captchas durchkommen - und die kosmetischen Regeln, gegen
  die ein Domainfilter grundsaetzlich nichts ausrichtet. Bisher konnte die APK
  genau eines: eine Domain sperren
- **Die Schichten ueber dem Player gehen jetzt auch nach Liste weg.** Ein
  Werbe-Overlay ist oft gar keine eigene Anfrage, sondern ein paar DIVs, die
  ein laengst geladenes Skript einhaengt - genau dafuer stehen die
  `##`-Regeln in den Listen. Die eigene Overlay-Erkennung bleibt daneben
  bestehen: die Listen kennen die benannten Werbeplaetze, sie erkennt die
  unbenannten
- **Kein Warten und kein Risiko fuer den Rest.** `shouldInterceptRequest` ist
  synchron und laeuft im Netzfaden, die Engine antwortet ueber den Hauptfaden;
  beides zusammenzuzwingen hiesse, den Netzverkehr auf die Oberflaeche warten
  zu lassen. Also entscheidet ein Zwischenspeicher, was die Engine schon
  beurteilt hat, und was neu ist, geht als Stapel hinterher - die erste
  Anfrage einer Adresse entscheidet noch die Domainliste, jede weitere die
  Engine
- **Nicht auf jedem Geraet.** Eine Regelbasis dieser Groesse kostet dauerhaft
  ein paar hundert Megabyte; auf einem Fernseh-Stick ist das nicht zu halten.
  Geraete unter drei Gigabyte bleiben deshalb bei der Domainliste - und wer
  das anders will, stellt es unter *Einstellungen > Volle Regeln* um, in beide
  Richtungen
- **Die Domainliste bleibt der Boden.** Sie filtert vor dem Aufbau, waehrend er
  laeuft und ueberall dort, wo die Engine nicht laeuft. Es gibt keinen
  Augenblick, in dem gar nichts filtert
- Die Filterlisten werden beim Laden zweimal ausgewertet: der Rohtext bleibt
  liegen (aus ihm baut sich die Engine), die Domainsperren wie bisher. Geholt
  wird weiter einmal
- Stirbt der Kern-WebView - dem Renderer kann der Speicher ausgehen -, wird er
  neu hochgezogen und jeder offene Aufruf scheitert mit einer Auskunft. Vorher
  waere das ein stiller Ausfall gewesen: Fortschritt, Watchparty und Abgleich
  haetten auf Antworten gewartet, die niemand mehr gibt
- Eine neue Probe faehrt den ganzen Weg in einem nackten Kontext: das Buendel
  entsteht, laeuft ohne Node, `adblock-engine.js` findet es, und die Bruecke
  baut daraus eine Engine, die Pfadregeln blockt, `@@`-Ausnahmen erlaubt und
  die kosmetischen Regeln fertig zum Einspielen herausgibt

## 1.38.0 — 24. August 2026

Der Geraeteabgleich hat auf dem Telefon nichts angezeigt und dabei still den
Bestand geloescht. Und die APK konnte sich nie aktualisieren - auch das lag an
etwas, das niemand sehen konnte.

### Der Geraeteabgleich

- **Das Telefon zeigte nach dem Abgleich nichts an.** Was hereinkam, ging
  direkt in `favorites.json` - am `Bestand` vorbei, der die Liste im Speicher
  haelt und aus dem Weiterschauen, Merkliste, Mediathek und Verlauf gezeichnet
  werden. Die Datei war voll, die Oberflaeche leer. Schlimmer noch: beim
  naechsten oertlichen Handgriff schrieb der Bestand seinen alten Stand
  darueber, und der Abgleich meldete den Verlust als Loeschung weiter. Der
  Abgleich geht jetzt durch den Bestand - er speichert, und die Ansicht
  zeichnet sofort neu
- **Der erste Blick loeschte den Bestand des anderen Geraets.** Eine Sekunde
  nach dem Einrichten sieht das Telefon nach, ob etwas hinaus muss. Ueber
  Mobilfunk ist der Raum bis dahin oft noch nicht da: es sah in eine leere
  Liste, bekam einen Augenblick spaeter den ganzen Bestand des Rechners - und
  schickte fuer jeden dieser Titel einen Grabstein zurueck. Danach stand die
  Mediathek auf keinem Geraet mehr. Was fehlt, gilt nur noch dann als
  geloescht, wenn die Liste juenger ist als das zuletzt Empfangene
- **Ein Geraet, dem der Bestand abhanden kam, loescht ihn nicht mehr ueberall.**
  Eine leere Liste neben einem Spiegel voller Titel ist kein Aufraeumen - wer
  aufraeumt, loescht Stueck fuer Stueck. Statt zu loeschen wird jetzt der
  Spiegel vergessen und alles noch einmal geholt. Das ist zugleich der Weg
  zurueck fuer jedes Geraet, das der alte Fehler leergeraeumt hat
- **Android schnitt beim Speichern bei sechshundert Eintraegen ab** - mit der
  Begruendung, der Rechner tue dasselbe. Er tut es nicht. Wer mehr Titel
  mitbrachte, verlor den Rest, und der Abgleich trug den Verlust auf die
  anderen Geraete weiter
- „Jetzt abgleichen" holt am Telefon jetzt den ganzen Raum noch einmal, genau
  wie am Rechner. Nur nachzusehen, ob etwas hinaus muss, hilft dem nicht, der
  den Knopf drueckt - wer ihn drueckt, vermisst etwas
- Der Status zaehlt Titel und nicht mehr die Groesse des Spiegels.
  „231 Titel" neben einer leeren Mediathek waren Wiedergabesitzungen und
  Grabsteine und schickten beim Suchen in die falsche Richtung
- Zwei neue Proben mit der echten Android-Bruecke halten beides fest: der Blick
  vor dem Zustand und das Telefon ohne Bestand. Gegen den alten Stand
  gefahren, bleiben von zwoelf Titeln null uebrig

### Die APK bringt sich selbst auf den neuesten Stand

- **Jede je gebaute APK trug eine andere Unterschrift.** Der Workflow baute
  `assembleDebug`, und Gradle unterschreibt dann mit `~/.android/debug.keystore` -
  den legt jede Maschine selbst an, mit einem *zufaelligen* Schluessel. Auf
  einem GitHub-Runner, der nach jedem Lauf verschwindet, hiess das: Android
  verweigerte jedes Update, und der einzige Weg war Deinstallieren - mitsamt
  allem, was auf dem Geraet stand. Die APK wird jetzt mit einem festen
  Schluessel unterschrieben, der als Geheimnis hereinkommt
- **Und jede trug dieselbe Fassungsnummer** (`versionCode 150`, `versionName
  1.5.0`), fest in `build.gradle`. Android entscheidet an genau dieser Nummer,
  ob eine APK neuer ist, und die App konnte gar nicht ablesen, ob es etwas
  Neueres gibt. Beides kommt jetzt aus dem Tag: `v1.38.0` wird zu `1.38.0` und
  `versionCode 13800`
- ELFIX sieht beim Start nach neuen Fassungen - hoechstens alle sechs Stunden -,
  laedt sie im Hintergrund und fragt dann einmal. Wer „Spaeter" sagt, wird zu
  dieser Fassung nicht noch einmal gefragt; sie bleibt in den Einstellungen
  stehen
- Installiert wird nie von allein. Das kann eine App auf Android auch nicht:
  der Paketinstaller zeigt immer seinen eigenen Dialog, und die Erlaubnis
  „Unbekannte Apps installieren" muss einmal von Hand gegeben werden. Fehlt
  sie, schickt ELFIX auf die richtige Systemseite statt eine Fehlermeldung
  anzuzeigen
- Neue Karte in den Einstellungen, auf dem Telefon wie am Fernseher: welche
  Fassung laeuft, was gerade geschieht, und ein Knopf, der sofort nachsieht
- Nach draussen geht dabei eine Anfrage an die oeffentliche GitHub-API und,
  wenn wirklich etwas Neues da ist, das Herunterladen der Datei. Kein Konto,
  keine Kennung, nichts ueber das Geraet

**Einmalig noch von Hand:** die gerade installierte APK traegt eine der alten
Zufallsunterschriften. Diese eine Fassung muss deshalb noch deinstalliert und
neu installiert werden - ab da laeuft es von selbst. Vorher den
Geraeteabgleich einschalten, dann steht der Bestand nachher wieder da.

Android traegt ab hier dieselbe Fassungsnummer wie der Rechner. Die bisherige
Zaehlung (zuletzt 1.5.0) war eine zweite Buchfuehrung fuer dasselbe Programm.

## 1.37.2 — 24. August 2026

Und noch einmal die Umgebung, nicht der Code.

- Die Probe des Geraeteabgleichs laesst die echte Android-Bruecke laufen. Die
  gibt `geraete.js` keine WebSocket-Klasse mit, weil es im WebView nichts
  mitzugeben gibt - dort ist WebSocket eine Globale. Node bringt die erst ab
  Fassung 22 mit, der Bau-Server faehrt 20: hier gruen, dort rot
- Die Probe stellt die Globale jetzt selbst bereit und bildet damit die
  WebView-Umgebung nach, statt sich auf die des Rechners zu verlassen.
  Nachgewiesen mit geloeschter Globale: 18/18, also genau der Fall des
  Bau-Servers

An ELFIX selbst aendert sich wieder nichts. Android bleibt bei 1.5.0.

## 1.37.1 — 24. August 2026

Ein Test, der die Maschine geprueft hat statt den Code.

- Die neue Probe des Geraeteabgleichs wartete feste Zeitspannen auf einen
  Abgleich ueber eine echte Verbindung. Auf diesem Rechner genuegten 900 ms, auf
  dem Bau-Server nicht - der Lauf von 1.37.0 ist daran gescheitert, ohne dass am
  Abgleich selbst etwas falsch war
- Jetzt wird auf das Eintreten gewartet und nicht auf die Uhr: hoechstens 15
  Sekunden, und im Regelfall ist es nach Millisekunden vorbei. Nur an der einen
  Stelle, an der geprueft wird, dass *nichts* geschieht, steht weiterhin eine
  feste Spanne - darauf laesst sich nicht warten
- Dazu jede Behauptung gegen einen fehlenden Wert abgesichert. Ein Abbruch
  mitten in der Probe verdeckte vorher die Pruefungen darueber

An ELFIX selbst aendert sich nichts. Android bleibt bei 1.5.0.

## 1.37.0 — 24. August 2026

„Meine Geräte" gibt es jetzt auch am Telefon und am Fernseher.

**Denselben Schlüssel eintragen, und der Stand läuft zusammen**

- Was am Rechner läuft, steht am Handy in „Weiterschauen" an derselben Stelle -
  und umgekehrt. Kein Konto, kein Raum: ein Schlüssel, den nur die eigenen
  Geräte kennen
- Abgeglichen wird dasselbe wie am Rechner: Folge, Stelle, abgeschlossene
  Titel, die Reihenfolge in der Mediathek und die gemessene Wiedergabezeit
- Auf dem Gerät bleiben: selbst gewählte Bilder, der Verlauf je Eintrag und
  alles, was zu einer Watchparty gehört
- Der Server sieht nichts davon. Die Einträge sind verschlossen, bevor sie das
  Gerät verlassen; der Schlüssel geht nie hinaus und steht in keiner
  Protokollzeile

**Kein zweiter Abgleich, sondern derselbe**

- Verbindung, Wiederanschluss, Uhrabgleich, Spiegel, Grabsteine und die Frage,
  welcher Stand gewinnt, laufen auf beiden Geräten in denselben Dateien. Ein
  zweiter Abgleich wäre ein zweiter Abgleich - und zwei Geräte kämen an
  derselben Stelle zu verschiedenen Ergebnissen
- Was beim Übernehmen mit einem Stand geschieht, lag bis hierher in `main.js`
  und war damit an Electron gebunden. Es steht jetzt in `geraete-stand.js`;
  der Rechner reicht fünf Rückrufe hinein und verhält sich unverändert

**Das Hindernis war die Krypto**

- Der Schlüssel wird synchron abgeleitet und synchron verschlüsselt; die
  WebCrypto-API des WebViews kann das nur mit Versprechen. Also liefert Java
  die Grundrechenarten, und der Kern übersetzt darauf
- Belegt statt behauptet: Prüfvektoren aus Node gegen javax.crypto (17/17), das
  echte Schlüsselmodul durch den Ersatz gefahren (24/24), und Rechner gegen
  Telefon an einem echten Relay mit der Brücke aus dem Paket der App (18/18) -
  darunter der teuerste Fall überhaupt: ein leeres Telefon darf den Bestand des
  Rechners nicht überschreiben

**Am Telefon anders als am Rechner, und mit Absicht**

- Am Rechner steht das Schlüsselfeld neben vier Knöpfen in einer Zeile. Auf
  sechs Zoll wären das vier Ziele von je zwei Zentimetern - hier stehen sie
  untereinander und sind daumenhoch. Am Fernseher nebeneinander und mit
  Fokusrahmen
- Der Status sagt, was wirklich los ist: nicht verbunden, keine Server-Adresse,
  wird verbunden, oder verbunden samt Anzahl und Uhrzeit. Jeder Fall braucht
  einen anderen Handgriff
- Kommt die Leitung zurück, wird sofort abgeglichen statt bis zu einer Minute
  gewartet

**Noch nicht auf einem Gerät bestätigt**

- Wie schon in 1.36.0: geprüft sind Build und Logik, nicht der Lauf auf echter
  Hardware

## 1.36.0 — 24. August 2026

Android hoert auf, ELFIX ein zweites Mal zu sein.

**Die Regeln stehen jetzt einmal**

- Die Android-App hatte die Geschaeftslogik von ELFIX in Java nachgebaut: 37
  gleichnamige Funktionen, von Hand nachgezogen und laengst auseinander-
  gelaufen. Zwei Abschriften derselben Regel laufen auseinander, sobald nur
  eine gepflegt wird
- Statt weiter abzuschreiben laedt die App die Original-Module in einen
  unsichtbaren WebView. Sie brauchen kein Electron und kein Node, sondern nur
  `fetch`, `WebSocket` und `setTimeout`. Ein Kopierschritt beim Bauen sorgt
  dafuer, dass immer dieselbe Fassung laeuft wie am Rechner
- Die Fortschrittsregel wandert dafuer aus `main.js` nach `fortschritt.js`, die
  Messung nach `messung.js`. Am Rechner aendert sich dadurch nichts - dieselben
  Namen, dieselben Aufrufstellen
- Belegt statt behauptet: 14 Faelle der Fortschrittsregel fahren auf beiden
  Geraeten, der Rechner ueber `fortschritttest`, das Telefon beim Start

**Sub bleibt Sub - auch am Telefon**

- Womit du eine Serie angefangen hast, steht ab der zweiten Folge vorgewaehlt
  da. Bisher klickte man die Flaggenreihe bei jeder Folge neu, mit dem Daumen
- Der Autostart wartet auf die Umschaltung, bevor er einen Hoster anklickt: die
  Anbieterseite zeigt nur die Hoster der gewaehlten Fassung
- `fassungen.json` hat auf beiden Geraeten dasselbe Format - der Abgleich kann
  sie spaeter ohne Uebersetzung mitnehmen

**Der Weg in den Rahmen des Hosters**

- Das Video liegt nicht auf der Anbieterseite, sondern in einem Rahmen von
  einem fremden Wirt. Dorthin reichte auf Android nichts: drei Funktionen des
  Rechners waren damit gar nicht zu haben
- Jetzt schon - ueber die beiden AndroidX-Gegenstuecke zu dem, was Electron
  mitbringt. Damit kommen **Intro ueberspringen** (gelernt aus den eigenen
  Spruengen) und die **beste Bildstufe beim Hoster** auf Android an, und die
  Fortschrittsmessung sieht endlich, was wirklich laeuft
- Ist die System-WebView zu alt (aelter als 83), faellt alles still auf das
  Hauptdokument zurueck - und die Einstellungen sagen es, statt einen Schalter
  anzubieten, der nichts bewirkt
- Ein Punkt ist auf Android bewusst besser geloest als am Rechner: wird "Intro
  ueberspringen" mitten in einer Folge abgeschaltet, hoert das Telefon sofort
  auf zu lernen

**Neu geprueft**

- `brueckentest` fuehrt die Android-Bruecken wirklich aus und haelt ihre
  Schluessel gegen die, die `main.js` bildet. Laufen die auseinander, merken
  sich beide Geraete dasselbe und finden das des anderen nie wieder - ohne
  diesen Test waere das still passiert

**Noch nicht auf einem Geraet bestaetigt**

- Rahmenzugriff, Intromarke, Bildstufe und die Messung im Rahmen sind gebaut
  und gegen die geteilten Module geprueft, aber zur Laufzeit noch nicht auf
  einem Telefon oder Fernseher nachgemessen

## 1.35.1 — 23. August 2026

Warum sich die Fernbedienung nicht installieren liess - und warum das dreimal
nicht zu finden war.

**Der Grund: das Relay war zu alt**

- Manifest, Symbole und Service Worker kamen erst mit 1.34.0 dazu. Die App
  aktualisiert sich von selbst, das Relay wird von Hand kopiert - wessen
  `.js`-Dateien vom Stand 1.33.0 sind, bekommt am Handy eine Seite ganz ohne
  Manifest
- Die sieht gleich aus, die Fernbedienung funktioniert, und Chrome bietet
  trotzdem nur "Zum Startbildschirm hinzufuegen" an. Das ist eine Verknuepfung
  mit Browserleiste, keine App - und Chrome sagt nirgends, warum
- Nachgemessen statt vermutet: mit der Seite von 1.33.0 meldet Chromium
  `no-manifest`, mit der aktuellen Seite null Beanstandungen. Auch die
  Selbstauskunft aus 1.35.0 half hier nicht - sie steht in derselben Seite, die
  vom alten Relay gar nicht erst kommt

**Also fragt ELFIX jetzt nach**

- `/health` weist mit `fernapp` aus, dass die ausgelieferte Seite Manifest,
  Symbole und Service Worker mitbringt. Getrennt von `fern`, das es seit
  1.33.0 gibt
- Unter *Einstellungen > Fernbedienung* steht eine Zeile **Relay**, sobald
  etwas im Weg ist: "zu alt zum Installieren" samt Handgriff, "nicht
  erreichbar" oder "kein https". Steht dort nichts, ist drueben alles in
  Ordnung
- Ein Blick pro Minute, nicht pro Tastendruck

**Und ein Fehler, der noch niemandem aufgefallen ist**

- `start_url`, `scope` und die Symbolpfade im Manifest standen ab der Wurzel.
  Haengt das Relay hinter einem Vorspann wie `/elfix/`, zeigten sie ins Leere -
  installieren liess sich die App noch, aber sie oeffnete danach eine
  404-Seite. Jetzt stehen sie relativ und werden gegen die Adresse des
  Manifests aufgeloest
- Die feste `id` faellt damit weg: Chrome leitet sie aus `start_url` ab, und die
  ist jetzt an jeder Stelle die richtige
- `prefer_related_applications: false` steht ausdruecklich da. Es ist der
  Vorgabewert, aber es ist auch die einzige Angabe im Manifest, mit der man die
  Installation abschalten koennte - wer dort sucht, soll die Antwort sehen

## 1.35.0 — 23. August 2026

Die Fassung bleibt gemerkt, die Fernbedienung kann jetzt auch anfangen, und sie
sagt selbst, warum Chrome sie nicht installieren will.

**Sub bleibt Sub**

- AniWorld und S.to legen jede Folge einmal je Synchronfassung ab, und die
  Flaggenreihe steht bei jeder neuen Folge wieder auf der Vorgabe des
  Anbieters. Wer eine Serie mit Untertiteln schaut, hat das bisher zwanzig Mal
  angeklickt
- Jetzt sagt die erste Folge, womit man angefangen hat, und ab der zweiten
  klickt ELFIX die Flagge selbst an. Kein Erkennen, kein Raten - gelernt wird
  aus dem, was jemand selbst tut, wie beim Intro
- Was beim Laden dasteht, ueberschreibt nie eine gelernte Fassung: das ist die
  Vorgabe des Anbieters und keine Entscheidung. Sonst haette die Vorwahl sich
  nach der ersten Folge selbst wieder abgewaehlt
- Und der eigene Klick der Vorwahl zaehlt auch nicht - nur ein Klick mit
  `isTrusted` ist einer von einem Menschen
- Der Autostart wartet, bis die Fassung steht. Das ist der eigentliche Punkt:
  die Seite zeigt nur die Hoster der gewaehlten Fassung, und wer davor auf
  einen Hoster klickt, startet die falsche und merkt es erst am Ton. Hoechstens
  vier Sekunden, und nur, wenn ueberhaupt etwas umzustellen ist
- Gibt es die gemerkte Fassung bei einer Folge nicht, bleibt stehen, was der
  Anbieter anbietet
- Ab- und anschalten unter *Einstellungen > Wiedergabe*, mit Anzeige und
  **Vergessen** - dieselbe Zeile wie bei den Intros

**Aussuchen statt nur druecken**

- Unter den Knoepfen steht "Weiterschauen": die angefangenen Serien dieses
  Rechners, mit Folge und Fortschrittsbalken. Ein Tipp oeffnet den Eintrag und
  spielt ihn an - bisher konnte die Fernbedienung nur bedienen, was schon lief,
  und wer vom Sofa aus anfangen wollte, musste doch aufstehen
- Drei Knoepfe mehr: vorherige Folge, lauter, leiser. Lauter hebt nebenbei die
  Stummschaltung auf - lauter zu stellen, was stumm ist, waere folgenlos
- Was hinausgeht, ist damit mehr als vorher, und das steht auch so im README:
  Wer den Kopplungscode hat, sieht Titel und Folge der angefangenen Serien.
  Adressen, Verlauf und Mediathek bleiben hier, und das Handy schickt nie eine
  Adresse, sondern nur die Kennung eines Eintrags, den ELFIX selbst
  herausgegeben hat

**"Es installiert nicht" ist keine Sackgasse mehr**

- Chrome nennt seine Gruende in der Entwicklerkonsole. Am Handy kommt da
  niemand hin, und uebrig bleibt eine Verknuepfung mit Browserleiste, ohne dass
  jemand erfaehrt, woran es lag
- Darum fragt die Seite jede Bedingung selbst ab und schreibt sie hin: https,
  Service Worker vorhanden, Service Worker laeuft (mit seiner Fehlermeldung,
  falls nicht), Manifest ladbar, beide Symbole ladbar, Angebot von Chrome da.
  Die Auskunft steht nur da, solange das Installieren nicht geht
- Der haeufigste Grund steht dabei ganz oben: ueber `http` - eine nackte IP im
  WLAN - bietet Chrome grundsaetzlich keine Installation an, sondern nur die
  Verknuepfung. Der Cloudflare Tunnel erfuellt die Bedingung, der Umweg ueber
  die lokale Adresse nicht

**Unter der Haube**

- `fnliste` und `fnoeffnen` im Relay: die Frage geht durch, die Antwort wird
  gekuerzt (40 Eintraege, feste Felder). Was auf der Liste steht, entscheidet
  ELFIX - das Relay sieht sie nur im Vorbeigehen
- `favoritOeffnen` ist aus dem IPC herausgeloest, weil jetzt zwei Wege dorthin
  fuehren: die Oberflaeche und das Handy

## 1.34.0 — 21. August 2026

Ein QR-Code fuer die Fernbedienung, und zwei Dinge an ihr, die nicht stimmten.

**Scannen statt abtippen**

- Neben dem Kopplungscode steht jetzt ein QR-Code. Wer ihn mit der Kamera
  scannt, hat die Fernbedienung offen und ist gekoppelt, ohne etwas getippt zu
  haben - die Adresse traegt den Code mit
- Aus der Adresszeile verschwindet er sofort wieder. Ein Geheimnis hat weder im
  Verlauf des Browsers noch in einem geteilten Link etwas verloren
- Gerechnet wird der Code selbst. ELFIX hat zwei Laufzeit-Abhaengigkeiten und
  das Relay keine einzige; im README steht ausdruecklich, dass ein `npm ci`
  beim Aktualisieren nie noetig war. Ein Bildchen ist kein Grund, das
  aufzugeben
- Byte-Modus, Fehlerkorrektur M, Fassungen 1 bis 10 - das reicht fuer 213
  Zeichen, und eine Adresse mit Code ist halb so lang

**Vollbild meint den Player**

- Der Knopf machte das Fenster gross. Das ist nicht dasselbe: die Anbieterseite
  fuellt dann den Bildschirm, das Video sitzt aber weiter in seinem Kasten
  mittendrin, mit Kopfzeile und Empfehlungen ringsum
- Jetzt wird der Player gefragt, so wie es ein Klick auf seinen eigenen Knopf
  taete. Das Fenster bleibt der Rueckfall, wenn kein Video da ist oder der
  Rahmen kein Vollbild zulaesst
- Genommen wird das groesste sichtbare Video - auf Anbieterseiten liegen
  Vorschauen in Briefmarkengroesse daneben
- Dieselbe Aenderung fuer `F11`: auch dort war es bisher das Fenster

**Installieren, das wirklich installiert**

- Chrome fiel auf eine blosse Verknuepfung zurueck, und die oeffnet mit
  Browserleiste. Drei Dinge daran waren zu holen
- Die Seite trug nur die veraltete Apple-Angabe. Chrome sagt das sogar in der
  Konsole und fragt nach `mobile-web-app-capable` - jetzt steht beides da
- Das Manifest nannte nur ein Symbol. Jetzt sind es beide Groessen, die Chrome
  kennt: 192 fuer den Startbildschirm, 512 fuer alles Groessere
- Und es hat eine eigene Kennung. Ohne sie nimmt Chrome die Startadresse dafuer
  - aendert die sich einmal, gilt es als andere App und liegt zweimal auf dem
  Startbildschirm
- Vor allem aber sagt die Seite jetzt, wenn es *nicht* geht: ohne `https` gibt
  es keinen Service Worker und damit kein Installieren. Das ist der haeufigste
  Fall und der unauffaelligste - vorher passierte schlicht nichts

**Geprueft**

- Der QR-Code laesst sich nicht ansehen, sondern nur lesen: ein falscher sieht
  vollkommen richtig aus. Beim Bauen lag die Formatangabe transponiert, und
  aufgefallen ist das erst, als ein fremder Decoder nichts fand
- Nachgerechnet wird die Fehlerkorrektur gegen die Musterloesung der Norm, dazu
  jede Fassungsgrenze und der Aufbau des Musters. Fuer das Ganze steht ein
  Fingerabdruck: drei Codes, einmal mit einem fremden Leser geprueft und
  seither festgeschrieben
- Fuer das Installieren wird jede Bedingung einzeln geprueft - die Umleitung
  auf `/fern/`, das Manifest samt Geltungsbereich, beide Symbole in der
  Groesse, die das Manifest behauptet, und der Service Worker mit seiner
  fetch-Behandlung. Keine davon meldet sich, wenn sie fehlt

## 1.33.0 — 21. August 2026

Das Handy wird zur Fernbedienung. Ohne App - eine Seite im Browser genuegt.

**Vom Sofa aus**

- Unter *Einstellungen > Fernbedienung* einschalten, im Handybrowser
  `…/fern` oeffnen, den Kopplungscode eintippen. Das war es; das Handy merkt
  ihn sich und ist beim naechsten Mal sofort da
- Sechs Knoepfe: 10 Sekunden zurueck, Pause/Weiter, 30 Sekunden vor, Ton aus,
  Vollbild, naechste Folge. Vorwaerts weiter als rueckwaerts - nach vorn spult
  man ueber etwas hinweg, zurueck holt man etwas nach, das man eben verpasst hat
- Daneben steht, was laeuft: Titel, Folge, Stelle, Fortschrittsbalken
- Gesteuert wird immer, was gerade vorn liegt. Eine Fernbedienung bedient das,
  was zu sehen ist, und nicht eine Seite, die vorhin einmal offen war
- Die naechste Folge rechnet dieselbe Adresse aus wie der Knopf im Bild und das
  Tastenkuerzel - drei Wege, eine Regel

**Die Seite kommt aus dem Relay**

- Ausgeliefert unter `/fern`, in einem Stueck: kein Stylesheet, kein Skript von
  aussen. Sie laedt oft ueber Mobilfunk und soll dann sofort dastehen
- Sie steht als Zeichenkette in `fern-seite.js` und nicht als `.html` daneben.
  Das README sagt beim Aktualisieren des Relays "alle .js-Dateien kopieren", und
  eine einzelne HTML-Datei waere genau die, die dabei jedes Mal liegenbliebe -
  dann liefe der Dienst mit neuem Code und alter Seite
- Wacht das Handy aus dem Ruhezustand auf, verbindet sie sich von selbst neu.
  Ein Telefon schlaeft ein, sobald man es weglegt

**Als App auf dem Startbildschirm**

- Ein Knopf *Als App installieren* auf der Seite selbst - im Chrome-Menue ist
  das gut versteckt. Danach liegt die Fernbedienung als eigenes Symbol auf dem
  Handy, oeffnet ohne Browserleiste und startet mit dem letzten Code
- Dafuer liefert das Relay Manifest, Symbol und Service Worker mit. Chrome
  bietet das Installieren nur an, wenn alle drei da sind - und nur ueber
  `https`. Ueber den Cloudflare Tunnel ist das erfuellt, ueber eine nackte IP im
  WLAN nicht
- `/fern` leitet auf `/fern/` um. Der Service Worker gilt fuer sein Verzeichnis,
  und eine Startadresse ohne Schraegstrich laege ausserhalb - Chrome verweigerte
  dann die Installation
- Das Symbol ist der ELFIX-Mark auf dem dunklen Grund der App, auf 62 Prozent
  der Flaeche: so schneidet ein rundes oder abgerundetes Ausschneiden nichts ab
- Der Service Worker haelt die Seite vor, aber nur als Rueckfall - geladen wird
  immer erst aus dem Netz. Sonst stuende nach einem Aktualisieren des Relays
  wochenlang die alte Fassung da. Ohne Verbindung oeffnet sie trotzdem und sagt
  selbst, dass gerade nichts geht
- Symbol und Seite liegen als Zeichenketten in `.js`-Dateien. Beim Aktualisieren
  des Relays werden nur solche kopiert, und ein Startbildschirm-Symbol, das ins
  Leere zeigt, faellt erst auf, wenn jemand sein Handy neu einrichtet

**Was durchgeht - und was nicht**

- Vom Rechner zum Handy: Titel, Folge, Stelle, laeuft oder nicht. Keine Liste,
  kein Verlauf, keine Adresse. Wer den Code hat, kann druecken, nicht mitlesen
- Vom Handy zum Rechner: acht feste Befehlswoerter. Eine Liste im Relay und
  keine durchgereichte Zeichenkette - was die Fernbedienung kann, entscheidet
  ELFIX und nicht das, was jemand in eine Nachricht schreibt
- Der Code ist acht Zeichen aus zweiunddreissig, also vierzig Bit, und nach drei
  Fehlversuchen ist fuer diese Verbindung Schluss. Durchprobieren geht damit
  nicht
- Ausschalten nimmt jedem Handy die Moeglichkeit, auch dem, das den Code kennt.
  Ein neuer Code loest alle gekoppelten
- Geht ELFIX aus, erfahren die Handys es und der Code koppelt niemanden mehr.
  Eine Kopplung ohne Gegenstelle waere ein Knopf ins Leere
- Der Stand geht nur hinaus, wenn er sich geaendert hat, und die Stelle zaehlt
  sekundenweise. Sonst liefe je Takt eine Nachricht durch die Leitung, auch wenn
  das Bild seit zehn Minuten steht

**Geprueft**

- Gegen das echte Relay, mit beiden Seiten an einer echten Verbindung. Die
  Haelfte gilt dem, was nicht durchgeht: ein falscher Code, ein fremder Code,
  ein Befehl, den es nicht gibt, ein Rechner, der sich selbst steuern will, und
  zwei Kopplungen, die einander nicht in die Quere kommen duerfen
- Dazu die Frage, die sonst erst am toten Knopf auffiele: kennt jede Seite
  dieselben Befehle? Geprueft wird, dass jedes Wort aus dem Relay im
  Hauptprozess behandelt wird und jeder Knopf der Seite eines davon ist

**Relay**

- Neue Dateien `fern.js`, `fern-seite.js` und `fern-icon.js`. `/health` weist die
  Fernbedienung unter `features` als `fern` aus und zaehlt unter
  `fernbedienungen`, wie viele Rechner gerade steuerbar sind

## 1.32.1 — 21. August 2026

Die Leiste links oben blendete sich von selbst ein, immer wieder, ohne dass
jemand die Maus bewegt hatte.

**Der Takt statt der Maus**

- Chat und Autoplay-Schalter verblassen nach dreieinhalb Sekunden Stille - wer
  schaut, bewegt die Maus nicht. Zurueckholen sollte sie nur eine Bewegung
- Beide Skripte werden aber im Fortschritts-Takt erneut eingespielt, alle paar
  Sekunden, und beide weckten die Leiste bei jedem Durchlauf auf. Das Ergebnis
  war ein Blinken waehrend der ganzen Folge: kurz weg, wieder da, kurz weg
- Erneut eingespielt wird jetzt still. Der Chat bleibt, wie er ist; der
  Schalter zieht den Stand nach, ohne sich zu melden
- Nur wenn sich wirklich etwas geaendert hat, blendet sich noch etwas ein: eine
  eingehende Chatzeile, oder ein Schalter, der in den Einstellungen umgelegt
  wurde, waehrend die Folge lief. Das ist eine Nachricht und kein Takt
- Der Fehler steckte seit 1.28.1 im Chat und seit 1.30.0 im Schalter. Beide
  Suiten pruefen jetzt genau das: ein zweites Einspielen darf nichts sichtbar
  machen, eine echte Aenderung schon

## 1.32.0 — 21. August 2026

Der Rueckblick zaehlt jetzt alles zusammen. Bisher zeigte jedes Geraet seine
eigene Haelfte.

**Wiedergabezeit gehoert dazu**

- Seit 1.31.0 gleichen die Geraete ihren Stand ab - die gemessene Zeit aber
  nicht. Wer abends am Rechner und am Wochenende auf dem Laptop schaut, sah
  zweimal die halbe Bilanz. Vorher war das folgerichtig: die Zahlen sagten,
  was *dieses* Geraet gesehen hat. Seit die Titel mitwandern, war es ein
  Widerspruch
- Sitzungen gehen jetzt denselben Weg wie die Staende, aber nach anderen
  Regeln. Ein Stand aendert sich - eine abgeschlossene Sitzung nie. Sie kommt
  dazu oder sie ist schon da; ueberschrieben wird nichts, und einen Grabstein
  gibt es nicht. Zwei Geraete koennen denselben Satz nicht verschieden wissen
- Die gerade laufende Sitzung bleibt, wo sie ist. Sie waechst noch, und
  drueben stuende sie als fertiger Satz da - ihre halbe Stunde zaehlte als
  ganze
- Verschickt wird in Schueben. Beim ersten Abgleich eines Geraets sind das
  leicht ein paar tausend Saetze, und die will niemand auf einmal durch eine
  Leitung schieben, an der nebenbei eine Folge laeuft

**Wann sind zwei Saetze dieselbe Folge?**

- Daran haengt alles, und die bisherige Antwort taugte nicht mehr: es war die
  Kennung des Favoriten. Auf einem Geraet ist die eindeutig - sie entsteht
  aber beim Anlegen und ist auf jedem Geraet eine andere. Zusammengelegt
  stuende dieselbe Folge zweimal da, und zwar ohne dass es auffiele: die
  Stundenzahl bliebe richtig, nur die Zahl der Folgen waere zu hoch
- Jetzt entscheidet der Titel, mit derselben Normalisierung wie ueberall sonst
  in ELFIX. Nebenbei raeumt das einen alten Fehler mit auf: wer eine Serie bei
  zwei Anbietern schaute, hatte zwei Favoriten - und damit doppelt so viele
  Folgen in der Bilanz
- Dieselbe Umstellung bei den Saetzen, die 1.28.0 aus dem Verlauf uebernommen
  hat. Ihre Kennungen werden einmalig umgerechnet, Doppelgaenger fallen dabei
  weg. Ohne das truege jedes Geraet dieselbe Vorgeschichte noch einmal
- Gemessen schlaegt rekonstruiert: liegt zu einer Folge beides vor - das eine
  Geraet hat sie gemessen, das andere sie beim Einrichten aus dem Verlauf
  nachgetragen -, faellt der rekonstruierte Satz weg. Er beschreibt dasselbe
  Ansehen und weiss weniger darueber

**Eine Folge zaehlt einmal**

- Fuer die Gesamtzahl galt das immer. Die Zahlen je Tag, Wochentag, Monat und
  Titel zaehlten dagegen Sitzungen, und auf einem Geraet fiel der Unterschied
  kaum auf. Wer eine Folge auf dem Rechner anfaengt und auf dem Laptop zu Ende
  sieht, haette sie dort sonst zweimal stehen
- Die Saetze werden vor dem Zaehlen nach Zeit sortiert. Seit sie von mehreren
  Geraeten kommen, ist die Reihenfolge in der Ablage die des Eintreffens und
  nicht die des Schauens - ohne diese Zeile haenge daran, welchem Tag eine
  Folge zugerechnet wird

**Intro ueberspringen**

- Gelernt statt erkannt. Ein Intro zu erkennen geht hier nicht - ELFIX sieht das
  Video nie, es liegt im Rahmen des Hosters. Also andersherum: wer eine Serie
  schaut, spult das Intro selbst weg, jede Folge an derselben Stelle. Der Player
  meldet Anfang und Ziel eines Sprungs auf die Sekunde
- Aus zwei aehnlichen Sprüngen in zwei **verschiedenen** Folgen derselben
  Staffel wird eine Marke, und ab der naechsten Folge steht dort ein Knopf. Ein
  einzelner Sprung kann Langeweile gewesen sein; zweimal in derselben Folge ist
  Herumspulen, und dort zaehlt der letzte
- Gesprungen wird nur auf Druck. Derselbe Grund wie bei der Bildstufe in
  1.29.0: ein Skript, das ungefragt eingreift, ist eine Bevormundung - und ein
  falscher Sprung kostet neunzig Sekunden Handlung, die man erst wiederfinden
  muss
- Gelernt wird nur, was ein Intro sein kann: vorwaerts, 20 bis 180 Sekunden, in
  den ersten zehn Minuten. Was spaeter uebersprungen wird, ist Handlung
- Je Titel und Staffel, nicht je Folge und nicht je Adresse. Intros wechseln
  zwischen Staffeln, und ein Anbieterumzug soll das Gelernte nicht mitnehmen
  muessen
- Aendert sich das Intro mitten in der Serie, zieht die Marke nach: gerechnet
  wird der Median der groessten uebereinstimmenden Gruppe. Ein einzelner
  Ausreisser verzieht sie nicht
- Der eigene Knopf zaehlt nie als Beleg. Lernte die Marke von sich selbst,
  verschoebe sie sich mit jedem Druck ein Stueck weiter, und niemand koennte
  sagen, warum das Intro nach zehn Folgen mitten in der Handlung anfaengt
- Waehrend einer Watchparty wird nicht gelernt. Dort zieht der Host den Player,
  und diese Sprünge sind nicht die Entscheidung dessen, der hier sitzt
- Abspanne bleiben aussen vor: was am Ende zu tun ist, weiss ELFIX laengst -
  dort steht der Knopf zur naechsten Folge
- Unter *Einstellungen > Wiedergabe* abschaltbar, mit Anzeige, fuer wie viele
  Serien etwas gelernt wurde, und einem **Vergessen**

**Tastenkuerzel**

- Fuenf Stueck, und es gab bisher kein einziges: `Strg + K` fuer die Suche,
  `Alt + ←` fuer zurueck, `F11` fuers Vollbild, `Strg + →` fuer die naechste
  Folge und `Strg + Umschalt + W` fuer *Wofuer zaehlt das hier?*
- Sie gelten auch, waehrend eine Anbieterseite vorn liegt. Genau deshalb haengen
  sie im Hauptprozess: die Anbieterseite ist eine eigene Ansicht **ueber** der
  Oberflaeche, und ein Tastendruck dort erreicht den Renderer nie. Ein
  systemweites Kuerzel waere das andere Extrem - das naehme die Taste auch jedem
  anderen Programm weg
- Was gerade nichts bedeutet, bedeutet nichts: `Alt + ←` ohne Verlauf,
  `Strg + →` ausserhalb einer Folgenseite und `F11` ohne geoeffnete
  Anbieterseite werden an die Seite durchgereicht, statt geschluckt zu werden.
  Jede Taste, die hier abgefangen wird, fehlt der Anbieterseite - abgefangen
  wird deshalb nur, was wirklich etwas tut
- Jedes Kuerzel traegt eine Zusatztaste oder ist eine Funktionstaste. Ein
  blosses `n` waere im Suchfeld einer Anbieterseite ein Aerger
- `F11` machte bisher das Falsche: Electron legt darauf von Haus aus sein
  Fenster-Vollbild, und das kennt weder die Bildflaeche noch die Einblendung
  zum Verlassen. Jetzt ist es das Vollbild von ELFIX - solange eine
  Anbieterseite offen ist. Sonst bleibt es beim alten Verhalten
- Nachzulesen unter *Einstellungen > Wiedergabe*
- Das Escape aus dem Vollbild stand bis dahin an zwei Stellen mit demselben
  Code. Beide rufen jetzt dieselbe Weiche

**Anbieter umziehen**

- Wechselt AniWorld oder S.to die Adresse, zeigt jeder Eintrag ins Leere:
  Watchlist, Mediathek, abgehakte Folgen, Verlauf und die Vorschaubilder gleich
  mit. Von Hand ist das ein Nachmittag
- Neuer Knopf unter *Einstellungen > Anbieter*: neue Adresse ins Feld
  **Website**, dann **Adresse hat sich geaendert**. Kein zweites Eingabefeld
  dafuer - das waere ein zweiter Ort fuer dieselbe Angabe, und man muesste sie
  zweimal richtig eintippen
- Vor dem Umschreiben kommt eine Rueckfrage, und sie sagt, was passieren wird:
  wie viele Eintraege mitziehen, wie viele davon in der Mediathek stehen, wie
  viele Bilder betroffen sind. Gerechnet wird vorher, geschrieben erst danach -
  was der Bericht nennt, ist genau das, was hinterher anders ist
- Umgezogen wird ausschliesslich der Wirt; Pfad, Abfrage und Anker bleiben. Und
  weil geparst und nicht ersetzt wird, bleibt ein alter Wirt, der in einer
  Abfrage steht (`?ziel=https://alt.example/x`), unangetastet - eine
  Textersetzung truege ihn mit um
- Nicht angefasst wird, was nicht dazugehoert: ein Vorschaubild auf einem
  fremden Server, ein eigenes Bild als Data-URL, ein Unterwirt wie
  `cdn.alt.example`, und die Eintraege aller anderen Anbieter. Steht ein
  zweiter Anbieter auf derselben alten Adresse, nennt die Rueckfrage ihn - er
  bleibt, wo er ist
- Strenger als sonst bei Adressen: ein Wirt ohne Punkt wird abgewiesen. Beim
  Anlegen eines Anbieters ist Grosszuegigkeit richtig, hier nicht - ein
  Vertipper zoege die ganze Watchlist auf einen Wirt, den es nicht gibt, und
  die alte Adresse waere danach nirgends mehr nachzuschlagen
- Die offene Anbieterseite wird gleich mit auf die neue Adresse gezogen, statt
  als tote Seite stehenzubleiben
- Ueber *Meine Geraete* wandert die neue Adresse nicht mit. Wer denselben
  Anbieter anderswo unter einer anderen Adresse erreicht, behaelt seine

**Relay**

- Ein Schluessel fasst jetzt zwanzigtausend Eintraege statt zweitausend. Die
  Titel sind wenige hundert; die Sitzungen treiben die Zahl, und sie verfallen
  nicht - ein Jahresrueckblick, der mit der Zeit schrumpft, waere keiner. Das
  reicht fuer ungefaehr ein Jahrzehnt taeglichen Schauens
- Zu sehen bekommt es davon so wenig wie bisher: eine Sitzung traegt den Titel
  der Folge, und sie ist verschlossen, bevor sie das Geraet verlaesst

## 1.31.0 — 21. August 2026

Laptop und Rechner haben ab jetzt denselben Stand. Ein Schluessel, kein Konto -
und das Relay kann nicht mitlesen.

**Meine Geraete**

- Neuer Punkt in den Einstellungen. Auf dem ersten Geraet einen Schluessel
  erzeugen, auf dem zweiten denselben eintragen - fertig. Was am Rechner
  geschaut wird, steht auf dem Laptop in *Weiterschauen* an derselben Stelle
- Nichts einzustellen und nichts beizutreten. Die Watchparty verbindet
  Menschen, und dort ist jeder Schritt eine Entscheidung: einstellen, beitreten,
  mitschauen. Zwischen den eigenen Geraeten gibt es nichts zu entscheiden - wer
  denselben Schluessel traegt, ist dieselbe Person
- Der Schluessel ist zugleich der Schalter. Ein zweiter daneben koennte nur
  einen Zustand herstellen, den niemand haben will: Schluessel eingetragen,
  Abgleich trotzdem aus
- Abgetipptes wird geradegezogen. Gross- und Kleinschreibung, Striche und
  Leerzeichen sind egal; `I` und `L` gelten als Eins, `O` als Null - genau die
  Verwechslungen, die beim Abschreiben vorkommen. Was danach nicht passt, wird
  abgewiesen: ein "fast richtig" gibt es hier nicht
- Es ist dasselbe Relay wie fuer die Watchparty. Eingeschaltet sein muss die
  dafuer nicht - die eigenen Geraete sollen zusammenbleiben, auch wenn gerade
  niemand mit anderen schaut

**Was mitgeht**

- Folge, Stelle, Fortschritt, abgeschlossene Titel und Folgen, Watchlist und
  die Reihenfolge in der Mediathek. Geloeschtes verschwindet ueberall - dafuer
  bleibt beim Relay ein Grabstein liegen, sonst holte das andere Geraet den
  Titel beim naechsten Abgleich zurueck
- Nicht mit gehen das eigene Titelbild und der Verlauf je Eintrag. Das Bild
  liegt als Data-URL vor und ist um ein Vielfaches groesser als alles andere
  zusammen; der Verlauf ist die Chronik eines Geraets. Was daran zaehlt, steht
  ohnehin im Stand
- Watchparty-Eintraege bleiben bei ihrem Raum. Dort werden sie abgeglichen, und
  zwei Wege fuer denselben Stand wuerden einander ueberholen
- Faellt etwas auseinander, gilt der neuere Stand - dieselbe Regel wie in der
  Watchparty. Gerechnet wird in der Zeit des Relays: zwei Rechner sind sich
  ueber die Uhrzeit selten einig, und ein Geraet mit falsch gestellter Uhr
  gewaenne sonst jeden Vergleich, fuer immer

**Was das Relay sieht**

- Nichts von dem, was dort steht. Aus dem Schluessel faellt eine Raumkennung
  (dort liegen die Eintraege), je Titel eine Eintragskennung (welcher Eintrag
  welcher ist) und eine Chiffre. Die ersten beiden gehen hinaus, die Chiffre
  nie - verschlossen wird mit AES-256-GCM, bevor etwas das Geraet verlaesst
- Die Eintragskennung ist ein HMAC, keine Pruefsumme: ohne den Schluessel laesst
  sich weder ein Titel zurueckrechnen noch eine Liste bekannter Titel
  durchprobieren. Sichtbar bleibt, wie viele Eintraege es gibt und wann sie
  sich aendern
- Das ist der Unterschied zur Watchparty, und er ist beabsichtigt: dort muss
  der Raum die Titel kennen, um sie anzuzeigen. Hier liest ohnehin nur der
  Besitzer
- Ein blosses Anmelden legt keinen Raum an. Ein vertippter Schluessel
  hinterlaesst damit nichts

**Der Kreis, der keiner werden durfte**

- Jedes Uebernehmen schreibt die Favoriten, und jedes Schreiben meldet den
  Stand hinaus. Merkt sich ein Geraet dabei das Empfangene statt das daraus
  Gewordene, schieben sich zwei Geraete denselben Eintrag ewig hin und her
- Das ist kein Sonderfall: die Adresse ist auf jedem Geraet eine andere, sobald
  ein Anbieter unter zwei Namen erreichbar ist - S.to laeuft hier ueber eine
  IP, dort ueber die Domain. Gemerkt wird deshalb, was hier gilt, nicht, was
  hereinkam
- Geprueft wird das ausgefuehrt, nicht gelesen: zwei echte Geraete an einer
  echten Verbindung, mit verschiedenen Adressen fuer denselben Titel. Nimmt man
  die Korrektur weg, faellt die Pruefung um

**Relay**

- Neue Datei `geraete.js`. Beim Aktualisieren muessen weiterhin alle
  `.js`-Dateien mit - `/health` weist den Abgleich unter `features` als
  `geraete` aus und zaehlt unter `geraeteRaeume`, wie viele Schluessel dort
  liegen
- Der Abgleich haengt an keinem Raumcode und steht deshalb vor der Raumpflicht:
  wer nur seine eigenen Geraete zusammenhaelt, soll keine Watchparty betreten
  muessen

## 1.30.0 — 21. August 2026

Ein Autoplay-Schalter im Bild, neben dem Chat. Und drei Stellen, an denen sich
etwas ausblenden liess, ohne dass es verschwand.

**Autoplay-Schalter**

- Links oben im Bild, neben dem Chat: ein kleiner Schalter fuer "Naechste Folge
  von selbst starten" - wie bei YouTube, an Ort und Stelle statt in den
  Einstellungen
- Es ist derselbe Schalter wie dort, nicht ein zweiter daneben. Er schreibt
  dieselbe Einstellung und gilt damit ueber die Folge hinaus. Was nur fuer die
  laufende Folge gilt, steht weiterhin am Ende in der Einblendung ("Danach
  aufhoeren") - zwei Dinge, die verschieden lange gelten, duerfen nicht gleich
  aussehen
- Er legt sich sofort um und meldet erst danach nach aussen. Die Einstellung
  liegt eine Prozessgrenze weiter; ein Schalter, der erst danach reagiert,
  fuehlt sich kaputt an
- Laeuft gerade ein Zaehler zur naechsten Folge, spuert er die Ansage sofort -
  nicht erst bei der uebernaechsten Folge
- Die Seitenleiste erfaehrt davon. Ohne diese Meldung stuende dort weiter der
  alte Stand, und das naechste Speichern von dort haette den Schalter aus dem
  Bild still wieder zurueckgedreht

**Eine Leiste fuer beides**

- Chat und Schalter teilen sich jetzt einen Kasten links oben, statt jeder fuer
  sich in derselben Ecke zu liegen. Der Schalter steht links und ist immer da;
  der Chat kommt und geht mit der Watchparty und haengt sich rechts daneben -
  so springt der Schalter nicht, wenn eine Runde beginnt oder endet
- Bleibt nichts uebrig, verschwindet auch die Leiste. Ein leerer Kasten ueber
  dem Bild finge sonst Klicks ab, die dem Player gehoeren

**Ausblenden, das wirklich ausblendet**

- Der Punkt "Rueckblick" stand in der Seitenleiste, auch wenn die Statistik
  abgeschaltet war. Der Code setzte die Klasse brav - nur hob sie das
  `display` der Grundregel nicht auf. Eine allgemeine Regel dafuer gibt es in
  dieser Datei bewusst nicht; jede haengt an ihrer Klasse, und diese fehlte
- Dieselbe Falle an zwei weiteren Stellen, gefunden beim Nachsehen: die
  Standzeile der Watchparty und die Jahresleiste auf der Statistikseite liessen
  sich ebenso wenig ausblenden
- Geprueft wird das jetzt fuer die ganze Oberflaeche auf einmal: jedes Element,
  das im Markup verborgen anfaengt, braucht eine Regel, die auf eine seiner
  Klassen passt. An dieser Stelle war ELFIX schon zweimal haengengeblieben -
  einmal bei "Live verlassen", einmal hier

## 1.29.0 — 21. August 2026

Der Player beim Hoster startet nicht mehr auf "Auto", sondern auf der hoechsten
angebotenen Stufe.

**Beste Bildstufe**

- VOE liess den Player auf "Auto" stehen. Auto waehlt nach Leitung und Puffer
  und liegt dabei gern eine Stufe unter dem, was moeglich waere - einmal nach
  unten geregelt, kommt es von selbst oft nicht wieder hoch
- Gewaehlt wird die hoechste echte Stufe: der Hoehe nach, sonst aus der
  Beschriftung ("1080p"), sonst nach Bitrate. "Auto" zaehlt dabei nicht mit -
  das ist keine Qualitaet, sondern der Verzicht auf die Wahl
- Gesetzt wird einmal je Folge, nicht dauernd. Wer waehrend des Schauens von
  Hand auf 720p geht, hat einen Grund dafuer; ein Skript, das ihn sofort wieder
  hochdreht, waere eine Bevormundung. Erst die naechste Folge faengt wieder oben
  an
- Gibt es nur eine Stufe, bleibt alles, wie es ist

**Wo es greift**

- Der Player sitzt im Rahmen des Hosters, nicht im Dokument von AniWorld.
  Deshalb geht das Skript in alle Rahmen und tut nur dort etwas, wo ein solcher
  Player wirklich liegt
- Am Hostnamen laesst sich das nicht festmachen - VOE wechselt seine Adressen
  staendig. Deshalb entscheidet der Player selbst: findet sich keiner mit einer
  Stufenliste, geschieht nichts
- Eingespielt wird beim Laden und im Fortschritts-Takt. Beim Laden steht der
  Rahmen des Hosters oft noch nicht, und ohne Manifest kennt sein Player noch
  keine Stufen

**Hinweis**

- Immer die hoechste Stufe heisst auch: mehr Daten und, auf einer schwachen
  Leitung, eher ein Nachladen als bei "Auto". Wer das nicht will, stellt die
  Stufe im Player von Hand zurueck - fuer die laufende Folge bleibt sie dann
  stehen

## 1.28.2 — 21. August 2026

Der Watchparty-Chat aus 1.28.0 hat nie funktioniert. Beim Absenden stuerzte
ELFIX ab, empfangene Zeilen kamen nie an. Ausserdem sitzt er jetzt links oben.

**Der Absturz**

- Beim Absenden einer Zeile beendete sich der Hauptprozess mit
  "watchparty.chatSenden is not a function". ELFIX spricht nicht mit einer
  einzelnen Watchparty, sondern mit der Fassade ueber alle Raeume - und die
  kannte kein chatSenden. Sie hat es jetzt
- Eine Chatzeile geht in jeden Raum, in dem dieser Titel mitlaeuft - wie Pause
  und Sprung auch. Wer dieselbe Folge in zwei Raeumen schaut, schreibt in beide.
  Laeuft der Titel in keinem Raum, geht nichts hinaus

**Der Rueckkanal**

- Empfangene Zeilen erreichten die Seite nie. Die Fassade bekam einen Weg nach
  oben uebergeben, las ihn aber nicht aus - jede eingehende Nachricht verfiel
  still. Auch das ist verbunden, und die Zeile traegt jetzt den Raum, aus dem
  sie kam

**Warum das durchging**

- Geprueft wurde der Sendeweg mit einem Textvergleich ueber den Quelltext. Der
  stand richtig da - nur fand der Aufruf am anderen Ende niemanden. Das sieht
  man einem Quelltext nicht an
- An dieser Stelle laeuft jetzt die echte Fassade an einer echten Verbindung:
  eine Zeile hinaus, eine Zeile herein. Nimmt man die Korrektur weg, faellt die
  Pruefung um

**Position**

- Der Chat sitzt links oben statt rechts unten und waechst von dort nach unten.
  Der Knopf steht an derselben Ecke wie die Kopfzeile des Feldes, das er
  ersetzt. Der Folgenknopf und die Hinweise liegen am rechten Rand - dort kamen
  sie sich in die Quere

## 1.28.1 — 21. August 2026

Zwei Nachbesserungen an 1.28.0: der Watchparty-Chat war eingebaut, aber nicht zu
sehen, und der Rueckblick stand ungefragt in der Seitenleiste.

**Chat erscheint jetzt wirklich**

- Der Merker fuer den Chat wurde nur beim Laden der Seite gesetzt. Zu diesem
  Zeitpunkt steht noch gar nicht fest, ob hier eine Watchparty laeuft - der
  Live-Zustand entsteht erst danach. Damit war der Merker praktisch immer leer
  und die Einblendung fiel aus
- Er haengt jetzt am selben Fortschritts-Takt wie die Steuerung der Watchparty,
  die dieses Problem seit jeher so loest. Wer erst nach dem Laden beitritt oder
  live schaltet, bekommt den Chat damit ebenfalls - und endet die Runde,
  verschwindet er wieder

**Rueckblick nur auf Wunsch**

- Die Statistik ist von Haus aus ausgeblendet und laesst sich unter Startseite
  einschalten. Wer sie sucht, findet sie; wer sie nie brauchte, hat den Punkt
  nicht mehr in der Seitenleiste
- Im Dezember erscheint sie trotzdem, solange der Jahresrueckblick verfuegbar
  ist. Dafuer gibt es einen eigenen Merker neben "faellig": "faellig" erlischt,
  sobald man Wrapped angesehen hat - haenge die Sichtbarkeit daran, verschwaende
  der Weg zum Archiv genau dann, wenn man ihn wiederfinden moechte

**Relay**

- `/health` weist den Chat unter "features" aus. Das README verspricht, dass
  dort steht, was die laufende Fassung kann - genau daran sieht man nach dem
  Kopieren, ob der Dienst die neue Datei wirklich benutzt. Fuer den Chat stand
  dort bisher nichts
- Die Alternative waere gewesen, versuchsweise eine Chatzeile durch einen Raum
  zu schicken. Das will man nicht: entweder ist niemand da und man weiss
  weiterhin nichts, oder es sitzt jemand darin und liest den Test mit

## 1.28.0 — 21. August 2026

ELFIX misst ab jetzt, wie lange wirklich geschaut wurde - und baut daraus eine
Statistik, einen Jahresrueckblick und einen Chat fuer die Watchparty.

**Wiedergabezeit**

- Die Messung gab es laengst: ein Takt in der Anbieterseite vergleicht die
  Position des Players mit der real vergangenen Zeit und zaehlt nur, was zu
  beidem passt. Pause bewegt die Position nicht, ein Sprung nach vorn bewegt
  sie zu weit, ein schlafender Rechner gar nicht. Benutzt wurde das bisher nur
  als Schwelle - der Wert selbst wurde weggeworfen. Jetzt wird er gespeichert
- Eine Folge mit 24 Minuten Laufzeit ergibt keine 24 Minuten Wiedergabe. Wer
  fuenf Minuten schaut, zehn pausiert, sieben weiterschaut, acht vorspringt und
  zwei zu Ende sieht, hat 14 Minuten geschaut - nicht 24
- Wiedergabesitzungen liegen in einer eigenen Datei und werden alle 30 Sekunden
  gesichert. Ein Absturz kostet hoechstens eine halbe Minute, nie eine Sitzung
- Aus dem bisherigen Verlauf wurde uebernommen, was sicher ableitbar ist:
  Folgen, Abschluesse, Tage. **Keine** Wiedergabezeit - aus "abgeschlossen"
  folgt keine Stundenzahl. Solche Saetze sind als rekonstruiert gekennzeichnet
  und ihre Zeit zaehlt nirgends mit

**Statistik**

- Neuer Punkt "Rueckblick" in der Seitenleiste: Folgen, abgeschlossene Titel,
  Schautage, laengste Strecke, staerkster Tag, Genres, Top-Titel
- Zeitraum waehlbar - 7 Tage, 30 Tage, dieser Monat, Kalenderjahre, gesamt
- Wo nichts gemessen wurde, steht nichts. Keine Karte mit "0 Stunden", wenn die
  Wahrheit "unbekannt" lautet - stattdessen der Hinweis, ab wann gemessen wird
- Laeuft ein Titel unter mehreren Genres, wird seine Zeit anteilig verteilt.
  Sonst zaehlte eine Stunde bei drei Genres als drei

**ELFIX Wrapped**

- Ein eigener Jahresrueckblick im Vollbild: bis zu 19 Bilder, eine Aussage je
  Bild, grosse Zahlen, Poster im Hintergrund
- Verfuegbar vom 1. Dezember bis 6. Januar. Er meldet sich dezent auf der
  Startseite - kein Fenster, das sich vor die App stellt - und ist danach
  jederzeit ueber das Archiv auf der Statistikseite erreichbar
- Jedes Bild kennt seine Bedingung: ohne Wiederholungen keine Rewatch-Seite,
  ohne gemessene Zeit keine Stundenseite, ohne Anime keine Anime-Seite
- Ein angefangenes Jahr sagt, ab wann es Daten gibt. Januar bis Juli erscheinen
  nicht als ausgewertet, wenn im August angefangen wurde
- Statistik und Wrapped rechnen an derselben Stelle. Zwei Rechenwege ergaeben
  irgendwann zwei verschiedene Folgenzahlen fuer dasselbe Jahr

**Watchparty-Chat**

- Ein paar Zeilen ueber dem Video. Das Relay kannte Raum, Mitglieder und
  Absender ohnehin - der Chat ist ein kleiner Aufsatz darauf
- Eingeklappt, bis man ihn aufmacht, und sichtbar nur, solange die Maus sich
  bewegt. Unter dem Zeiger und beim Tippen bleibt er stehen
- Gespeichert wird nichts, weder im Relay noch in der App. Wer nicht dabei war,
  hat es nicht gelesen
- Das Relay muss dafuer neu ausgerollt werden. Aeltere ELFIX-Fassungen stoeren
  sich nicht daran: sie senden nie eine solche Nachricht

**Nach der Folge**

- Neue Einstellung "Naechste Folge von selbst starten". Aus heisst: der Knopf
  steht weiter da, nur der Zaehler laeuft nicht. Abgeschaltet ist der
  Automatismus, nicht der Weg zur naechsten Folge
- Und in der Einblendung selbst ein "Danach aufhoeren" fuer genau diese eine
  Folge. Zuruecknehmen nimmt den Zaehler wieder auf

## 1.27.2 — 20. August 2026

ELFIX loeschte bei jedem Start die Einstellungen der Websites mit. Deshalb
stand der Ton ueberall wieder auf 100.

**Was die Seiten sich merken**

- Im localStorage jeder Seite liegt, was du dort eingestellt hast - bei jedem
  Player die Lautstaerke, bei YouTube Qualitaet und Untertitel. ELFIX raeumte
  ihn zusammen mit dem Cache weg. Das stellt nichts zurueck, es verstellt es:
  jede Seite fing wieder bei ihrem eigenen Standard an, also bei voller
  Lautstaerke. Der localStorage bleibt jetzt
- Cache, Service Worker und die Ablagen der Werbenetze werden weiter geraeumt -
  sie sind der Grund, warum ueberhaupt geloescht wird. Cookies ebenfalls
  unberuehrt, du bleibst eingeloggt
- Der Taktgeber, der zusaetzlich alle 15 Minuten loeschte - auch mitten im
  Film -, ist weg. Geloescht wird nur noch beim Start und bei "Alles neu
  laden", also genau das, was in der Einstellung steht

**YouTube**

- Beste verfuegbare Qualitaet und Untertitel aus, gesetzt beim Oeffnen eines
  Videos und bei jedem Videowechsel. Nur einmal je Video: wer Untertitel fuer
  eine Szene einschaltet oder bei schlechter Leitung heruntergeht, behaelt
  seine Wahl
- Wem YouTube als Anbieter fehlt, bekommt ihn einmalig nachgetragen. Erkannt
  wird ein vorhandener Eintrag an seiner Adresse, nicht am Namen. Einmalig
  heisst einmalig: wer ihn danach loescht, behaelt ihn geloescht
- Steht "YouTube-Videos in die Mediathek" an, hat die Mediathek jetzt zwei
  Reiter: "Serien & Filme" und "YouTube". Vorher liefen die Videos zwischen
  die Serien, und wer nachsehen wollte, was er durchhat, fand es nicht mehr.
  Ohne die Einstellung sieht die Mediathek aus wie zuvor

**Anbieter**

- Rechtsklick auf einen Anbieter in der Leiste fuehrt ueber "Bearbeiten"
  direkt zu seinen Einstellungen - Anbieterseite, er selbst ausgewaehlt,
  Formular ausgefuellt
- Rechts neben den Anbietern steht ein Plus, das einen neuen anlegt

## 1.27.1 — 20. August 2026

Der Verlauf in der Mediathek zaehlte das Oeffnen statt das Schauen, und die
YouTube-Watchparty ist jetzt auch in der App da.

**YouTube-Watchparty**

- Auf YouTube ist nicht ein Video die Runde, sondern die Sitzung: man klickt
  sich durch Empfehlungen, Suche und "Naechstes Video", und genau dieses
  Weiterklicken machen jetzt alle mit. Ein Videowechsel beendet die Runde
  also nicht, sondern zieht sie mit
- Einen Host gibt es nicht - jedes Mitglied darf anhalten, springen und
  weiterschalten
- Der eigene Raum wird oben in der Leiste gewaehlt: die Anzeige der Runde ist
  zugleich der Schalter zwischen "privat" und einem Raum. Sie erscheint nur
  auf YouTube-Seiten, und dort verschwindet dafuer der ⇄ Knopf der
  Serien-Watchparty. Der stellt einen Titel in einen Raum, und ein
  YouTube-Video ist keiner - nebeneinander waren es zwei Schalter fuer
  dasselbe, von denen einer das Falsche tat
- Eingerichtet wird sie ueber Server und Raeume der bestehenden Watchparty;
  ein eigener Bereich dafuer steht in der Watchparty-Ansicht

**Verlauf**

- "3 Mal geschaut an 2 Tagen" stand an einem Film, den ELFIX dreimal
  geoeffnet, aber nie beim Abschluss gesehen hatte. Die Zeilen hiessen
  "Film geöffnet" - das sagt nur, dass die Seite auf war
- Gezaehlt werden jetzt Abschluesse. Aufgelistet wird nur, was wirklich
  geschaut wurde: abgeschlossene Durchlaeufe und einzelne Folgen
- ELFIX haelt den Abschluss ab jetzt auch fest. Vorher gab es das Ereignis
  nur, wenn der Player ein echtes Ende meldete - bei einem Film, der ueber
  die 90 Prozent oder von Hand fertig wird, also nie. Vermerkt wird nur der
  Uebergang: wer einen fertigen Titel noch einmal oeffnet, erzeugt keinen
  zweiten Abschluss
- Fuer Titel aus der Zeit davor zaehlt der gespeicherte Abschlusszeitpunkt
  mit, damit dort nicht "null Mal abgeschlossen" steht
- Der Menuepunkt erscheint nur noch, wenn es mehr als den einen
  offensichtlichen Abschluss gibt - dessen Datum steht ohnehin auf der Karte

**Kleinigkeit**

- Im Verlaufs-Kasten stand ein "Abbrechen"-Knopf, obwohl es dort nichts
  abzubrechen gibt. Er war als versteckt markiert, aber in dieser Oberflaeche
  gibt es keine allgemeine Regel dafuer - jede haengt an ihrer Klasse

## 1.27.0 — 20. August 2026

Die Mediathek laesst sich sortieren und sagt, wann du etwas gesehen hast, ELFIX
meldet neue Folgen auch bei geschlossenem Fenster, und in einer Watchparty auf
YouTube zieht ein Videowechsel die Runde mit.

**Mediathek**

- Sortieren nach "Von Hand", "Zuletzt gesehen", "A-Z" und "Nach Anbieter".
  Keine dieser Ansichten schreibt die Reihenfolge - nur das Ziehen tut das,
  und Ziehen gibt es nur in "Von Hand". Eine selbst gelegte Reihenfolge
  ueberlebt also einen Ausflug nach A-Z unveraendert
- Jede Karte sagt, wann der Titel durch war
- Wer einen Titel mehrfach geschaut hat, findet unter den drei Punkten
  "Verlauf ansehen": wie oft, an wie vielen Tagen, und die Liste mit Datum
  und Folge. Gezaehlt werden Tage, nicht Folgen - zwanzig Folgen an einem
  Abend sind ein Abend
- Derselbe Titel stand doppelt da, wenn man ihn privat und in einer
  Watchparty geschaut hatte. Jeder Raum fuehrt seinen eigenen Fortschritt,
  das ist gewollt - aber in der Mediathek zaehlt das Werk, nicht der Raum.
  Uebrig bleibt der private Eintrag mit der laengeren Geschichte

**Benachrichtigungen**

- ELFIX meldet neue Folgen jetzt ueber Windows, auch wenn das Fenster zu ist.
  Erkannt wurden sie laengst - gesagt wurde es nur, solange man hinschaute,
  und genau dann braucht man es nicht
- Standardmaessig aus. Eine Meldung, die man nicht bestellt hat, ist eine
  Stoerung

**Watchparty auf YouTube**

- Klickte jemand ein neues Video an, ruehrten sich die anderen nicht. Bei
  Serien nimmt ein Folgenwechsel die Runde laengst mit - die Kette war also
  da und scheiterte an einer Stelle: der Serienschluessel wirft die Abfrage
  einer Adresse weg, und die YouTube-Videokennung steckt genau dort. Fuer die
  Watchparty sah damit jedes Video aus wie dasselbe
- Verglichen wird jetzt die Videokennung. Mitgezogen wird weiterhin nur, wer
  live geschaltet ist; die Startseite, ein Kanal oder Shorts loesen nichts aus
- Nebenbei behoben: eine Pause an einem YouTube-Video wurde bisher auch bei
  jemandem angewendet, der gerade ein ganz anderes schaute

## 1.26.0 — 20. August 2026

Ein neuer Werbefilter, der die AdGuard-Listen wirklich versteht, das
Vorbereitungsfenster bei S.to klickt sich selbst durch, und YouTube ist vom
geduldeten Sonderfall zum richtigen Anbieter geworden.

**Der Werbefilter blockt jetzt auch, was keine eigene Anfrage ist**

- Trotz eingeschaltetem Adblocker standen Fake-Gewinnspiele, Casino- und
  "Virus gefunden"-Einblendungen ueber dem Player. Die sind meist kein
  zweites Fenster, sondern ein paar DIVs, die ein laengst geladenes Skript
  in die Seite haengt - dagegen half kein Domainfilter
- Der bisherige Filter war ein Teilparser: er zog Domainnamen aus den
  AdGuard-Listen und warf den Rest weg. Typoptionen ($script, $third-party),
  Domaineinschraenkungen, Ausnahmen (@@) und jede kosmetische Regel (##)
  fielen unter den Tisch
- Neu laeuft @adguard/tsurlfilter, die Engine aus AdGuards eigener
  Browsererweiterung. Sie liest dieselben Listen, die ELFIX ohnehin holt,
  und versteht sie vollstaendig
- Listen: Base, Tracking Protection, Annoyances und neu German. Social Media
  faellt weg - Teilen-Knoepfe gibt es auf Streaming-Seiten kaum
- Die Selektoren der Listen werden je Rahmen als CSS eingespielt, im
  Hauptdokument wie im eingebetteten Hoster-Rahmen, nach jeder Navigation
  neu. Weil es CSS ist, greift es auch bei Elementen, die erst spaeter
  entstehen
- Fuer Overlays mit zufaelligen Klassennamen, die in keiner Liste stehen
  koennen, kommt eine eigene Erkennung dazu. Sie entscheidet nie nach
  Groesse allein: ohne Werbesignal - ein Ziel, das die Listen kennen, ein
  verraeterischer Text oder ein Werbename - bleibt alles stehen.
  Player-Bedienung, Captchas, Anmeldefenster und Cookie-Hinweise sind
  ausdruecklich geschuetzt
- Werberahmen koennen sich nicht mehr unbemerkt auf eine Gewinnspielseite
  schicken; der Hoster-Rahmen darf innerhalb seiner Seite weiter umleiten
- Der Hoster-Freibrief ist weg. Frueher hiess es "kommt es von VOE, ist es
  Wiedergabe" und die Anfrage lief komplett am Filter vorbei - genau
  darueber kamen die Popunder herein, denn die liegen auf denselben Hostern.
  Freigegeben wird jetzt nur noch, was ein Player wirklich laedt: Manifest,
  Segmente, Mediendatei und der eine Rahmen, mit dem der Anbieter den Hoster
  einbettet
- Geprueft an VOE, Filemoon, StreamWish, Dood, Vidmoly und Streamtape:
  Wiedergabe laeuft, Werbe- und Popunder-Skripte fallen trotzdem
- Das Protokoll trennt jetzt Netzregel, Skript, Tracker, Overlay, Popup,
  Haupt- und Rahmenumleitung sowie die Ausnahmen fuer Medien, Player und
  Verifizierung

**Das Vorbereitungsfenster bei S.to**

- S.to legt manchmal ein Fenster "Video wird vorbereitet..." vor den Stream,
  mit einer Cloudflare-Abfrage und einem Knopf "Weiter". Der Autostart
  wartete davor auf ein Video, das erst hinter diesem Knopf entsteht, und
  gab nach seinem Zeitfenster auf
- ELFIX bestaetigt das Fenster jetzt selbst, und zwar sofort - es wartet
  nicht darauf, dass Cloudflare fertig ist
- Geklickt wird ausschliesslich innerhalb eines Kastens, in dem eine echte
  Cloudflare-Abfrage steckt, und nur bei passender Knopfbeschriftung.
  "Schliessen", "Abbrechen" und Werbeknoepfe werden nie angefasst
- Oeffnet die Seite den Stream daraufhin in einem neuen Fenster, darf er
  ausnahmsweise in die laufende Ansicht laden - sonst haette der
  Popup-Schutz genau den Klick entwertet, den ELFIX gerade gemacht hat

**YouTube**

- YouTube ist bei einer Neuinstallation als vierter Anbieter dabei
- "Weiterschauen" setzt an der richtigen Sekunde fort statt am Anfang. Die
  Sekunde wird der Adresse mitgegeben, dadurch startet der Player von sich
  aus an der Stelle
- Dieselbe Adresse mit "list", "index", "pp" oder "si" ist nicht mehr ein
  eigener Titel mit eigenem Stand - alle Schreibweisen fuehren auf dasselbe
  Video
- Das Kartenbild ist das Vorschaubild des Videos. Vorher stand dort das Bild
  aus der Empfehlungsspalte, weil das laufende Video gar kein Bild ist,
  sondern ein Videoelement
- Vollbild macht den Player gross, nicht die ganze Seite. Der allgemeine
  Notfallweg zog auf YouTube das groesste iframe ins Vollbild, und das ist
  dort ein unsichtbarer Anmelde-Rahmen von accounts.google.com
- Shorts kommen nicht mehr in "Weiterschauen" - sie dauern Sekunden und
  laufen in einer Schleife. Bereits gespeicherte werden aussortiert
- Ein Video gilt ab 90 Prozent als durch und verschwindet aus
  "Weiterschauen". Faellt der Fortschritt wieder darunter, ist es auch
  wieder offen
- YouTube-Videos landen nicht mehr in der Mediathek. Wer sie dort haben
  will, schaltet das unter "Fortschritt in Weiterschauen" ein
- Angefangene YouTube-Videos stehen in einer eigenen Reihe auf der
  Startseite, getrennt von Serien und Filmen. Sie steht an der Stelle, an
  der bisher "Beliebte Anbieter" stand; die Anbieter bleiben ueber die
  Seitenleiste erreichbar

**Unter der Haube**

- Der Aufbau des Filters dauert rund vier Sekunden und laeuft nebenher.
  Bis er steht, filtert eine eingebaute Notfallliste weiter - ELFIX startet
  nie ungeschuetzt und wartet nie auf den Werbefilter
- Die Listen liegen als Text auf der Platte. Ohne Internet startet ELFIX mit
  dem letzten gueltigen Stand; nachgeladen wird nur, was aelter als eine
  Woche ist
- Der Filter braucht dauerhaft rund 480 MB Arbeitsspeicher im
  Hauptprozess - das ist der Preis dieser Engine

## 1.25.0 — 19. August 2026

Vier Einstellungen, die nichts bewirkt haben, ein Kalenderfilter nach Fassung
und eine Seitenleiste, die beim Kleinerziehen des Fensters verschwand.

**Das Kartenmenue am Vorschlag und am Suchtreffer**

- Ein Vorschlag auf der Startseite und ein Treffer in der Suche waren
  Sackgassen: vormerken ging nur ueber das Herz in der Suche, abhaken gar
  nicht - man musste den Titel dafuer erst beim Anbieter oeffnen
- Beide tragen jetzt dasselbe Menue wie eine Karte, mit "Auf die Watchlist"
  und "Als gesehen abhaken". Weil ein Vorschlag noch kein Eintrag ist, legt
  ihn beides erst an
- Der Knopf haengt nur dort, wo es auch etwas anzulegen gibt: ein Vorschlag,
  der bloss zur Suche des Anbieters fuehrt, wuerde sonst mit der Suchadresse
  auf der Watchlist landen
- Steht ein Titel schon auf der Watchlist, fehlt der Eintrag - gefragt wird
  beim Oeffnen des Menues und nicht beim Bauen der Karte

**Rechtsklick auf die Kachel**

- Der Knopf mit den drei Punkten ist klein und sitzt in einer Ecke. Die rechte
  Maustaste oeffnet jetzt dasselbe Menue, ueberall: Weiterschauen, Startseite,
  Watchlist, Mediathek, Vorschlaege, Suchtreffer
- Das Kaestchen haengt sich an den Knopf und nicht an den Zeiger. So steht es
  immer an derselben Stelle der Kachel, und das Nachfuehren beim Neuzeichnen
  greift unveraendert
- Der Rechtsklick oeffnet immer und schaltet nie - sonst waere das Menue beim
  zweiten Druck auf dieselbe Kachel zugeblieben
- Neben allen Kacheln bleibt das Menue des Systems stehen

**Die Seitenleiste beim Kleinerziehen**

Zwei Fehler, die zusammen so aussahen, als loese sich die Leiste auf.

- Niedriges Fenster: die Leiste schnitt unten einfach ab. Bei 620 Pixeln
  Fensterhoehe endete sie bei "Watchparty", und Anbieter, Einstellungen und
  Hilfe standen 334 Pixel unterhalb der Kante - erreichbar mit nichts. Jetzt
  scrollt sie, und ihre Abschnitte lassen sich nicht mehr zusammendruecken
- Schmales Fenster: unter 1180 Pixeln blendete eine Regel Zeichen und
  Beschriftung jedes Eintrags aus. Sie stammte aus der Zeit, als die Leiste
  dort auf 78 Pixel schrumpfte - heute behaelt sie bis 980 Pixel ihre vollen
  232. Zurueck blieben leere Streifen mit den Ueberschriften dazwischen. Genau
  so sah es aus
- Auf Zeichenbreite schrumpft die Leiste weiterhin ab 980 Pixeln. Dort bleiben
  die Zeichen stehen und nur die Beschriftungen weichen
- Dabei aufgefallen: auf 64 Pixeln passten das "E"-Zeichen und der Pfeil
  daneben nicht nebeneinander, das Zeichen stand angeschnitten am Rand. Der
  Pfeil weicht dort jetzt; ein- und ausklappen geht weiter ueber das Zeichen in
  der Kopfzeile der Startseite

**Kalender: Filter nach Fassung**

- Wer nur deutsche Synchronfassungen schaut, interessierte sich fuer den Rest
  der Woche gar nicht - alles stand gemischt untereinander. Ueber der Woche
  steht jetzt eine zweite Filterzeile
- "Alle Fassungen", danach die vorkommenden: deutsche Synchronfassung zuerst,
  dann die Untertitelfassungen, der Rest alphabetisch
- Gezaehlt wird innerhalb der schon gewaehlten Art, damit die Zahlen zu dem
  passen, was danach dasteht. Bei nur einer Fassung bleibt die Zeile leer
- Dafuer mussten die Anbieter erst dieselbe Sprache sprechen: AniWorld nennt
  die Fassung ueber die Flagge neben der Folge ("japanese-german"), S.to
  schreibt sie in seine Schnittstelle ("Ger-Sub"). Ohne Abgleich stuenden zwei
  Knoepfe fuer dieselbe Sache nebeneinander
- "Ger-Sub" wird zu "Deutsche Untertitel" und nicht zu "Japanisch, Deutsche
  Untertitel" - was der Ton ist, steht in den Daten nicht

**Vier Einstellungen, die nichts bewirkt haben**

- "Groesse der Anbieter-Kacheln" wirkte auf keine einzige Kachel. Die Masse
  standen an fuenf Stellen fest, auf der Startseite sogar als Inline-Stil, der
  ohnehin jede Regel schlaegt. Jetzt stehen sie an einer Stelle, und die Dichte
  rechnet relativ dazu
- Der Netflix-Stil gab den Watchlist-Karten 320 auf 250 Pixel, also liegend -
  und setzte in den Einstellungen gleichzeitig "Poster", hochkant. Der Regler
  zeigte "Poster", die Karten waren keine. Welche Form sie haben, entscheidet
  jetzt allein "Groesse der Watchlist-Karten"
- Poster ist die Werkseinstellung. Der Hauptprozess sagte hier "medium", die
  Oberflaeche "poster" - wer nie an den Einstellungen drehte, sah nie Poster
- In "Dichte & Groesse" leuchteten zwei Knoepfe gleichzeitig: der zur
  eingestellten Dichte und "Benutzerdef.". Beide hingen an demselben Feld, das
  auch die Layout-Voreinstellung traegt. Ob die Dichte von Hand gesetzt wurde,
  steht jetzt fuer sich

Neu: leistetest mit 15 Pruefungen, die beide Regeln der Seitenleiste
festhalten. Dazu 12 Faelle fuer den Rechtsklick und der Filter nach Fassung.
24 Suiten, alle bestanden.

## 1.24.1 — 19. August 2026

Ein Fehler aus 1.24.0 und das Kartenmenue, das dabei aufgefallen ist.

**Nichts liegt mehr hinter dem Bild**

- In 1.24.0 wurde das eigene Titelbild vom Hintergrund der Karte zu einer
  eigenen Ebene. Die lag ueber jedem Kind, das nicht selbst positioniert ist -
  als Hintergrund lag das Bild vorher automatisch unter allem
- Lautlos verschwunden waren dadurch: die Mitglieder-Zeile einer Watchparty,
  ihre Knoepfe "Verlassen", "Oeffnen" und "Entfernen", die Zeile mit dem Stand
  und die Begruendung unter einer Empfehlung
- Titel, Anbieter und Fortschrittsbalken blieben zufaellig sichtbar - deshalb
  sah eine Karte auf den ersten Blick richtig aus
- Behoben an der Wurzel statt Element fuer Element. Jedes kuenftige Kind ist
  damit automatisch mit abgedeckt
- Geprueft wird das nicht an Klassennamen: fuer jedes sichtbare Kind aller vier
  Kartenarten und des Banners fragt die Pruefung, was an der Stelle wirklich
  obenauf liegt

**Das Kartenmenue**

- Es lag in der Karte, und eine Karte schneidet alles ab, was ueber ihren Rand
  hinausragt. Sechs Eintraege brauchten 262 Pixel, eine gewoehnliche Karte ist
  220 hoch - der untere Teil war schlicht abgeschnitten
- Ausserdem trug jede Karte ihr eigenes: wer nacheinander auf drei Karten
  tippte, hatte drei offene Menues nebeneinander, und keines ging von selbst
  wieder zu
- Jetzt gibt es ein einziges Kaestchen, das unter seinen Knopf gestellt wird.
  Zu geht es bei einem Druck woanders hin, bei Escape, beim zweiten Druck auf
  denselben Knopf und wenn der Knopf aus dem Bild scrollt
- Listenzeilen statt fetter Pillen: sechs Eintraege brauchen 216 statt 262
  Pixel. Die Schrift kam vorher aus einem fest verdrahteten Rosa, das zu keiner
  Einstellung passte - jetzt kommt sie aus dem Theme
- Die Eintraege stehen in drei Gruppen, durch eine duenne Linie getrennt: was
  man mit dem Titel vorhat, wie er aussieht, was man wegnimmt. Das Wegnehmen
  steht unten - es ist das Seltenste und das, was man am ehesten aus Versehen
  trifft
- Jeder Eintrag traegt ein Symbol, alle als Schriftzeichen und keines farbig,
  damit die Spalte ruhig bleibt. Das Herz ist dasselbe wie in der Kopfleiste -
  hohl, solange ein Titel nicht vorgemerkt ist, voll wenn doch

Zwei Dinge, die dabei gemessen und nicht vermutet wurden: waehrend einer
Watchparty werden die Karten alle paar Sekunden neu gezeichnet - das Menue
haengt sich deshalb an den neuen Knopf derselben Karte um, statt zuzugehen. Und
ein Horcher auf "scroll" war schaedlich, weil beim Neuzeichnen die
Scrollposition einer Reihe auf Null springt und ihn feuerte.

32 Pruefungen am Menue selbst und 111 an der laufenden App. Die Symbole werden
gegen ein Zeichen gemessen, das es in keiner Schrift gibt - fehlt eines in der
Schrift des Systems, malt der Browser ein leeres Kaestchen, und im Quelltext
faellt das nie auf.

## 1.24.0 — 19. August 2026

Zwei Arbeitsstaende, die seit 1.23.0 liegengeblieben sind.

**Titelhintergrund: Bildausschnitt waehlen**

- Ein eigenes Titelbild wurde ueberall mittig gedeckt - auf dem breiten Banner
  der Startseite genauso wie auf den schmalen Karten. Bei einem Bild, dessen
  Logo oben sitzt, schnitt ELFIX genau das Logo weg
- Nach der Wahl eines Bildes - und ueber "Ausschnitt bearbeiten" auch spaeter
  noch - geht jetzt ein Editor auf. Die Vorschau darin ist keine nachgebaute
  Ansicht, sondern die echte Karte samt Titel, Anbieter, Fortschrittsbalken,
  Laufzeit und Abdunklung
- Vier Formen lassen sich einzeln einstellen und einzeln speichern: Poster
  (2:3), Mittel, Gross (16:9) und Banner. Jede haelt ihren eigenen Zoom und
  ihre eigene Lage; ein Zug im Poster laesst das Banner unberuehrt
- Verschoben wird mit Maus oder Finger direkt im Bild, gezoomt mit Regler,
  Mausrad oder zwei Fingern. Dazu "Zuruecksetzen", "Bild zentrieren",
  "Speichern", "Abbrechen" und "Uebernehmen"
- Gestreckt wird nie, und leere Flaechen kann es nicht geben: der Zoom faellt
  nie unter die Deckungsgroesse. Das gilt ohne Fallunterscheidung, in jeder
  Form und bei jeder Fenstergroesse
- Gespeichert wird getrennt vom Bild, am Titel, in Verhaeltnissen statt in
  Pixeln. Ein neuer Ausschnitt bewegt damit ein paar Zahlen und nicht ein paar
  hundert Kilobyte - dasselbe Bild wird nie zweimal abgelegt
- Aeltere Eintraege mit nur einer Lage werden auf alle vier Formen gelegt,
  damit sich am Bild nichts aendert
- Nebenbei laesst sich der Text auf Karten und im Banner nicht mehr markieren.
  Ein Zug ueber den Titel bewegt jetzt das Bild - das half auch beim
  Umsortieren in der Mediathek

**Externe Metadaten und bessere Empfehlungen**

- TMDB und AniList haengen jetzt am Watchparty-Relay statt an jedem Geraet
  einzeln, dazu ein Client in der App, der zuerst den eigenen Zwischenspeicher
  fragt und einen Treffer bei zu geringer Konfidenz nachprueft
- Der Kandidaten-Pool der Empfehlungen ist gerichtet: paginierte Genrelisten,
  kein Genre-Kollaps mehr, gleichmaessigeres Genre-Wissen ueber die Anbieter
  hinweg und Adressen nicht mehr nur aus der Saat
- Die sichtbare Begruendung kommt aus dem finalen Scoring, damit dort nicht ein
  Grund steht, der die Reihenfolge gar nicht bestimmt hat

79 Rechenpruefungen zum Ausschnitt und 94 an der laufenden App: alle vier
Formen, fuenf Bildformate von 3840x600 bis 600x3000, Ziehen mit echter Maus,
Mausrad, Regler, Anschlag - und ein Ende-zu-Ende-Lauf, der einen Ausschnitt
speichert und danach an den echten Karten und am Banner nachliest. Insgesamt
23 Suiten, davon vier gegen ein laufendes Relay.

## 1.23.0 — 19. August 2026

Empfehlungen: der Kandidaten-Pool war kaputt, nicht die Bewertung.

Die Genre-Uebersichten der Anbieter sind blaetterbar und alphabetisch
sortiert. Gelesen wurde nur Seite 1 - bei AniWorld eine von 36, bei S.to eine
von 60. Damit bestand das Angebot, aus dem ueberhaupt ausgewaehlt werden
konnte, dauerhaft aus dem Anfang des Alphabets: 46 Prozent aller Vorschlaege
begannen mit "A". Ein Limit beim Lesen einer Seite behebt das nicht - was nie
Kandidat war, kann nicht empfohlen werden.

**Vier Fehler, alle vor dem Ranking**

- Nur Seite 1 je Genre-Liste. Jetzt wird die Blaetterleiste ausgelesen und
  gleichmaessig ueber ihre ganze Laenge gelesen: statt 859 Rohtiteln aus 26
  Seiten sind es 4642 aus 136
- Die Kappung auf 900 Kandidaten ging nach blosser Profilpassung und liess den
  Pool auf das staerkste Genre zusammenfallen - 81 Prozent trugen "Abenteuer".
  Jetzt bekommt jedes Lieblingsgenre einen Anteil an den Plaetzen, der seinem
  Gewicht im Profil entspricht
- Die beiden Kandidatenquellen wurden mit ungleichem Wissen bewertet: ein
  Titel aus einer Genre-Liste kannte nur die Genres der Listen, in denen er
  zufaellig gefunden wurde. Jetzt bekommen die aussichtsreichsten Kandidaten
  ihre echten Genres von der Detailseite
- Genre-Adressen kamen nur aus den zwoelf Verlaufstiteln. Fiel der letzte
  Actionfilm aus dem Verlauf, war der Action-Katalog unerreichbar. Jetzt zaehlt
  jede je gelesene Detailseite als Adressquelle

Mit echten Daten nachgerechnet: A-Anteil 46 auf 13 Prozent, Kandidaten 416 auf
968. Bei einem Naruto-Verlauf steht Naruto Shippuden auf Platz 1, Hunter x
Hunter auf 3; bei Iron Man stehen Teil 2 und 3 in der Top 15.

**Die Anbieterseiten geben mehr her als Genres**

- Gelesen werden jetzt auch IMDB-Kennung, Altersfreigabe, Anfangs- und
  Endjahr, fremdsprachige Titel sowie Besetzung und Regie. Das war schon immer
  da und wurde nie gelesen
- Die IMDB-Kennung loest ein Werk eindeutig auf: kein Titelvergleich, keine
  Verwechslung zwischen zwei Verfilmungen desselben Stoffs
- Die Altersfreigabe trennt, was die Genres nicht trennen: Paw Patrol 0, Korra
  6, Naruto 12, One Piece 16. Fuer die Genres ist beides "Animation, Abenteuer"

**Metadaten-Tor im Watchparty-Relay**

- Der TMDB-Schluessel darf nicht auf die Geraete - alles, was in ein
  Electron-Bundle wandert, ist lesbar. Deshalb fragt die App nicht TMDB,
  sondern das Relay
- Vier Routen und eine Statusauskunft. Keine allgemeine Weiterleitung, kein
  durchgereichter Pfad, nach aussen nur eine Normalform statt roher
  Fremdantworten
- Mit Cache und Negativ-Cache, Zusammenlegung gleichzeitiger gleicher
  Anfragen, Taktbremse je Adresse, Zeitgrenzen und geprueftem Eingabeschema
- Belegte Beziehungen und fremde Empfehlungen bleiben getrennte Felder - eine
  TMDB-Empfehlung wird nie zu einer Fortsetzung
- Fehlt der Schluessel, laeuft alles weiter: Anime kommt von AniList, Filme und
  Serien bleiben ohne Anreicherung

Alte, abgeschnittene Listen werden beim Start automatisch verworfen - ohne das
haetten sie sechs Stunden ueberdauert. 17 Suiten, darunter drei neue: Katalog
(Blaetterleisten und Stichproben), Metadaten (die Angaben der Anbieterseiten)
und Gateway (52 Pruefungen mit gestellten Fremdantworten, bis hin zu
Ausbruchsversuchen aus dem Pfad und dem Nachweis, dass der Schluessel nirgends
auftaucht).

## 1.22.0 — 18. August 2026

Die Empfehlungen verstehen jetzt Filmreihen.

Bisher lief alles ueber ein einziges Signal: passt das Genre zum Profil? Wer
Teil 1 einer Reihe durchgeschaut hatte, bekam irgendeinen Actionfilm
vorgeschlagen - nur nicht Teil 2. Das Ranking hat jetzt mehrere Signale, und
das staerkste davon ist die Reihe.

**Reihen und Fortsetzungen**

- Aus dem Titel wird erkannt, was zusammengehoert: "John Wick: Kapitel 4",
  "Iron Man 2", "Harry Potter und die Kammer des Schreckens", "The Dark Knight
  Rises". Auch ueber Schreibweisen hinweg - roemische Zahlen, "Teil 2",
  "Chapter 3", "Vol. 2"
- Wer Teil 1 fertig hat, bekommt Teil 2 ganz oben. Wer Teil 2 fertig hat,
  Teil 3 - und Teil 2 nicht noch einmal
- Ohne Nummern gilt es als dieselbe Reihe, aber nicht als belegte
  Fortsetzung: dass "Die Kammer des Schreckens" nach "Der Stein der Weisen"
  kommt, steht nirgends in den Daten
- In der echten Ablage findet das Iron Man 1 bis 3, Avengers 1 bis 4,
  Dark Knight und Harry Potter zusammen

**Dubletten**

- Derselbe Film bei drei Anbietern ist eine Empfehlung, nicht drei. "Ger Dub"
  neben "Ger Sub" ebenfalls nicht. Die anderen Fassungen haengen als
  Alternativen daran
- Auch "Reacher Staffel 1 | SerienStream (S.to)" und "Reacher" fallen
  zusammen - Anbieter- und Staffelzusaetze gehoeren nicht zum Titel

**Was sonst noch zaehlt**

- Was gerade laeuft, wiegt schwerer als der Verlauf von vor Monaten - ohne
  dass der langfristige Geschmack wegfaellt
- Genres werden als Mengen verglichen, nicht einzeln: "Action+SciFi+Thriller"
  passt deutlich besser zu "Action+SciFi" als zu "Action+Comedy+Family"
- Die Watchlist zaehlt positiv, aber schwaecher als etwas, das wirklich
  geschaut wurde. Mehrere aehnliche Merkzettel verstaerken sich
- Mehrere kurze Abbrueche in dieselbe Richtung wirken vorsichtig negativ. Ein
  einzelner Abbruch bedeutet nichts
- Ein Titel, der oft gezeigt und nie geoeffnet wurde, sinkt langsam ab statt
  ewig oben zu stehen. Wird er doch geoeffnet, faengt die Zaehlung von vorn an
- Abgeschlossenes kommt nicht erneut

**Aufgeraeumt**

- Empfehlungen bleiben bei gleichem Profil gleich. Der Zufallswert, der
  bisher mit ins Ranking ging, ist weg - Erkundung laeuft ueber einen festen
  Wert je Titel
- Eine Reihe fuellt nicht mehr die ganze Startseite: nach dem naechsten Teil
  kommt etwas anderes
- Die alte Bewertung ist entfernt statt danebengestellt worden. Es gibt genau
  eine
- Mit ELFIX_EMPFEHLUNG_DEBUG=1 schreibt das System in die Konsole, woher die
  Punkte jedes Vorschlags kommen

Nicht umgesetzt, weil die Daten fehlen: Aehnlichkeit ueber Beschreibungen und
ueber Besetzung/Regie. ELFIX hat weder das eine noch das andere, und geraten
waere schlechter als weggelassen.

77 neue Pruefungen in zwei Suiten.

## 1.21.0 — 18. August 2026

Sicherung und Wiederherstellung.

Bisher gab es keinen Weg, den eigenen Stand mitzunehmen - man musste wissen,
welche Dateien im Datenordner die wichtigen sind. Unter "Daten & Updates" steht
jetzt ein eigener Abschnitt mit zwei Knoepfen.

- "Sicherung erstellen" schreibt eine einzelne Datei mit allem, was nicht von
  selbst wiederkommt: Einstellungen, Watchlist samt Weiterschauen-Staenden und
  eigenen Bildern, die Watchparty-Ablage und die eigenen Anbieter
- Die beiden Zwischenspeicher bleiben ausdruecklich draussen - Filterlisten und
  Geschmacksprofil sind zusammen groesser als alles andere und bauen sich von
  selbst wieder auf
- "Sicherung einlesen" zeigt vorher, was in der Datei steckt: von wann sie ist,
  wie viele Eintraege, wie viele davon mit Weiterschauen-Stand und eigenem
  Bild. Erst danach wird ersetzt
- Der bisherige Stand wird davor als Kopie in den Datenordner gelegt. Wer die
  falsche Datei erwischt hat, hat eine Rueckfahrkarte
- Eingelesen wird ueber denselben Weg wie beim Programmstart. Eine von Hand
  bearbeitete oder aeltere Sicherung laeuft damit durch dieselbe Pruefung wie
  sonst auch, statt ungeprueft hereinzukommen

Die Geraetekennung der Watchparty bleibt bewusst draussen:

- Sonst gaebe es nach dem Einlesen auf einem zweiten Rechner zwei Geraete mit
  derselben Kennung, und das Relay haelt sie fuer eines - Host-Wahl und Leiste
  waeren dahin
- Beim Einlesen gilt darum immer die Kennung des Rechners, auf dem eingelesen
  wird. Der Geraetename kommt dagegen mit, und daran erkennt das Relay ein
  wiederhergestelltes Geraet wieder und zieht seinen Stand um
- Wer also nach einer Neuinstallation einliest, steht in seinen Runden wieder
  da, wo er war

Dazu 26 Pruefungen, die vor allem festhalten, was NICHT mitkommen darf.

## 1.20.0 — 17. August 2026

Der Abgleich startet jetzt klug und laesst danach in Ruhe.

Mit 1.19.0 war der laufende Ausgleich weg - dafuer stieg jeder Client an der
Stelle ein, an der der Host beim Absenden stand, und lag damit von Anfang an
zurueck. Beides ist jetzt zusammengefuehrt.

**Der Start rechnet mit**

- Jedes Ereignis traegt Stelle, Zeitpunkt, Laufzustand, eine laufende Nummer
  und die Folge. Der Empfaenger rechnet daraus aus, wo die Quelle in dem
  Augenblick steht, in dem er wirklich einsteigt - nicht, wo sie beim
  Absenden stand
- Unmittelbar vor dem Start wird noch einmal nachgerechnet. Der Host hat
  waehrend des Puffems ja weitergeschaut; bei einer halben Sekunde Puffern
  wird entsprechend weiter vorn eingestiegen
- Der Host wartet dabei auf niemanden. Er drueckt und laeuft los
- Gerechnet wird in Serverzeit. Die App misst den Uhrversatz zum Relay nach
  dem Muster von NTP - fuenf Proben beim Verbinden, danach alle halbe Minute,
  und es zaehlt die schnellste. Ohne belastbare Messung wird bewusst gar
  nicht hochgerechnet: lieber eine halbe Sekunde zu frueh als die Differenz
  zweier Systemuhren als Videozeit verrechnet

**Danach passiert nichts mehr**

- Kein Tempo, keine kleinen Korrekturen, kein Nachregeln. Bis fuenf Sekunden
  Versatz wird der Player nicht angefasst, und das steht so auch im Log
- Gesprungen wird erst, wenn drei Messungen hintereinander darueber lagen -
  eine einzelne faellt schon dann aus dem Rahmen, wenn der Host gerade
  puffert. Danach fuenfzehn Sekunden Ruhe
- Waehrend gepuffert, gespult oder gestockt wird, gar nicht: da steht die
  Stelle, waehrend die Zeit laeuft. Danach wird neu bewertet

**Verspaetete Ereignisse kommen nicht mehr durch**

- Ein Play, das sich unterwegs mit einem neueren Pause ueberholt hat, wird
  abgewiesen - ebenso alles aus einer Folge, die nicht mehr laeuft, und
  Messungen von einem Host, der keiner mehr ist

**Aufgeraeumt**

- Die gesamte Sync-Logik liegt jetzt in einer Datei und gibt es nur einmal:
  die Skripte im Player werden aus demselben Quelltext gebaut, der geprueft
  wird. Zwei Fassungen, die auseinanderlaufen koennen, gibt es nicht mehr
- Nirgends im Player wird noch playbackRate gesetzt - ausser auf 1, wenn eine
  aeltere Fassung etwas stehengelassen hat. Eine Pruefung haelt das fest
- 64 neue Pruefungen in zwei Suiten, darunter das Zusammenspiel mit einem
  nachgebauten Video: gemeinsamer Start, Pause und Play, manueller Sprung,
  Puffern, ein bis vier Sekunden Drift, kuenstlich mehr als fuenf, und zehn
  Minuten Wiedergabe am Stueck

## 1.19.0 — 17. August 2026

Der Abgleich fasst die laufende Wiedergabe nicht mehr an.

Abgeglichen wird nur noch, was jemand tut: Play, Pause, Folgenwechsel,
absichtliches Spulen. Der Zeitversatz, der beim Schauen von allein entsteht,
bleibt stehen.

- Am Tempo wird gar nicht mehr gedreht. Bei VOE hat das die Tonhoehe hoerbar
  verzogen, und manche Player stellen die Rate von sich aus zurueck - worauf
  sofort die naechste Korrektur ansetzte
- Auch die seltenen Spruenge sind weg. Jedes Setzen der Stelle laesst den
  Hoster neu puffern, und das Puffern erzeugt genau den Versatz, den der
  Sprung beheben sollte
- Uebrig bleibt eine Notbremse: erst ab fuenf Sekunden Unterschied wird
  gesprungen, und hoechstens alle fuenfzehn Sekunden. Weniger sieht beim
  gemeinsamen Schauen niemand, fuenf schon - dann redet der eine ueber etwas,
  das der andere noch nicht gesehen hat
- Das Relay meldet die Host-Zeit entsprechend erst ab vier Sekunden und
  hoechstens alle fuenf Sekunden statt alle zwei. Ob daraus ein Sprung wird,
  entscheidet weiterhin der Player - nur er kennt seine Stelle in dem Moment,
  in dem er handelt

Pause, Weiter und Spulen sitzen unveraendert auf die Hundertstelsekunde - an
den Ereignissen selbst aendert sich nichts.

## 1.18.3 — 16. August 2026

Der Windows-Build lief noch immer nicht durch:
- In drei der vier Relay-Pruefungen stand noch der absolute Pfad aus meinem
  Arbeitsverzeichnis. Auf dem Bauserver gibt es das Laufwerk nicht, also
  stuerzten sie ab, bevor sie irgendetwas melden konnten - und weil der
  Laeufer nur die Ausgabe las, stand dort nur "FEHL" ohne Grund
- Alle Pruefungen finden das Relay jetzt ueber einen relativen Pfad

## 1.18.2 — 16. August 2026

Der Windows-Build lief nicht mehr durch:
- Mit 1.18.1 sind die Pruefungen in "npm test" gewandert. Vier davon starten
  ein echtes Relay - dessen Abhaengigkeit war auf dem Bauserver aber nie
  installiert, also schlugen sie dort fehl und der Installer wurde gar nicht
  erst gebaut
- Der Bauserver richtet das Relay jetzt mit ein
- Fehlt es trotzdem, werden diese vier Pruefungen uebersprungen statt
  fehlzuschlagen - mit einem deutlichen Hinweis, damit die Abdeckung nicht
  still wegfaellt

## 1.18.1 — 16. August 2026

Der Abgleich dreht nicht mehr am Ton:
- Bis zu einer Sekunde Unterschied bleibt jetzt einfach stehen. Das sieht
  niemand, und jede Korrektur ist hoerbar oder sichtbar - beides stoert mehr
  als der Versatz selbst
- Zwischen einer und zweieinhalb Sekunden wird noch angeglichen, aber
  hoechstens um zwei Prozent statt fuenf. Dazu bleibt die Tonhoehe erhalten,
  soweit der Player das kennt - ohne das klingt schon ein Prozent seltsam
- Angefangen wird ueber einer Sekunde, aufgehoert schon unter 0,7: dazwischen
  passiert nichts Neues, damit das Tempo nicht staendig wechselt
- Erst ueber zweieinhalb Sekunden wird gesprungen

Die Anzeige "X schaut gerade" flackerte:
- Der Kartenbau nahm den gebuchten Fortschritt, der Sekundentakt den
  Live-Stand - jeder Neuaufbau nahm die Zeile weg, der Takt setzte sie wieder
  ein. Beide fragen jetzt dieselbe Stelle, und der Takt frischt nur noch den
  Text auf, statt die Zeile anzuhaengen
- Eine leere Meldung loescht den Stand nicht mehr; ob jemand dabei ist,
  entscheidet allein das Alter der Meldung

Die Pruefungen liegen jetzt im Projekt:
- Acht Suiten mit 152 Pruefungen unter "tests/", darunter vier, die je ein
  frisches Relay starten und das Zusammenspiel zweier Geraete pruefen
- "npm test" faehrt sie mit; bisher pruefte es nur die Syntax und hat damit
  keinen der Fehler dieser Reihe gefunden
- Die echten Kalenderseiten beider Anbieter liegen als Testdaten dabei -
  aendert sich dort das Markup, schlagen die Pruefungen an

## 1.18.0 — 16. August 2026

Der Abgleich ruckelt nicht mehr alle paar Sekunden.

Bisher hat das Relay bei jeder kleinen Abweichung einen Sprung angeordnet, und
jedes Setzen der Stelle laesst den Hoster neu puffern - das Puffern erzeugte
prompt die naechste Abweichung. Die Regelung sitzt jetzt dort, wo der Player
ist, und das Relay meldet nur noch, wie spaet es beim Host ist:

- Unter einer halben Sekunde passiert nichts. Das sieht niemand
- Zwischen einer halben und zweieinhalb Sekunden wird ueber die
  Abspielgeschwindigkeit angeglichen, zwischen 0,95 und 1,05 je nach Abstand.
  Das faellt nicht auf, und es puffert nichts nach
- Erst unter einer viertel Sekunde geht es zurueck auf Normalgeschwindigkeit -
  diese Hysterese verhindert das staendige Hin und Her
- Ueber zweieinhalb Sekunden bleibt es beim Sprung, danach acht Sekunden Ruhe
- Der Host ist die Zeitquelle und wird nie nachgeregelt
- Pause, Weiter und bewusste Spruenge laufen unveraendert ueber den exakten
  Weg - nur der laufende Drift ist sanft

Dazu:
- Das Skript wirkt in dem Rahmen, in dem das Video wirklich haengt - bei VOE
  ist das der Rahmen des Hosters, nicht das Dokument von AniWorld. Kann ein
  Player die Geschwindigkeit nicht aendern, wird die Totzone groesser und nur
  noch selten gesprungen, statt wieder im Sekundentakt zu zappeln
- Waehrend gepuffert oder gesprungen wird, regelt nichts nach
- Ein Folgenwechsel setzt Tempo, Merker und Sperren zurueck
- Ein Bericht im Log, hoechstens alle fuenf Sekunden und nur bei echter
  Aktion: hostTime, clientTime, drift, action und rate

## 1.17.7 — 16. August 2026

Der Kalender laeuft fluessiger:
- Beim Ueberfahren wurde neben der Groesse auch die Helligkeit angepasst.
  Ein Helligkeitsfilter zwingt zum Neuzeichnen der ganzen Kachel samt Cover,
  und bei bis zu sechzig Kacheln nebeneinander laufen davon mehrere
  gleichzeitig. Jetzt bleibt es bei der Groesse - die schiebt die Grafikkarte,
  ohne neu zu zeichnen
- Was ausserhalb des Sichtfensters liegt, wird gar nicht erst gezeichnet
- Die Kachel unter dem Zeiger bekommt eine eigene Ebene, solange er darauf
  steht. Dauerhaft fuer alle waere teurer als das Problem
- Alles nur im Kalender: die uebrigen Ansichten sehen aus wie bisher

Die Fassungen stehen jetzt untereinander:
- Hintereinander mit Trennpunkten brach der Text mitten im Namen um. Jede
  Fassung ist eine eigene Zeile
- Ausgeschrieben statt abgekuerzt: "Japanisch, Deutsche Untertitel" statt
  "Japanisch, dt. Untertitel"

## 1.17.6 — 16. August 2026

Der Kalender zeigt jetzt eine Woche statt drei:
- S.to liefert ueber seine Schnittstelle knapp drei Wochen am Stueck - unter
  "Montag" standen deshalb gleich drei verschiedene Montage untereinander.
  Gezeigt wird jetzt heute und die sechs Tage danach
- An den Wochentagen steht das Datum: "Montag 17.08. (56)". Es kommt aus den
  Eintraegen selbst, damit Reiter und Karten darunter dasselbe zeigen

Eine Folge, ein Eintrag:
- Die Anbieter listen dieselbe Folge je Synchronfassung einmal - sie stand
  dadurch dreifach untereinander. Jetzt steht sie einmal da und traegt ihre
  Fassungen gemeinsam: "Deutsch · Japanisch, dt. Untertitel · Japanisch,
  engl. Untertitel". Deutsch zuerst, danach die Untertitelfassungen
- Bei AniWorld werden aus 172 Zeilen damit 91 Eintraege

Filter zwischen Animes und Serien:
- Ueber den Wochentagen steht "Alles / Animes / Serien" mit der jeweiligen
  Anzahl. Die Wahl bleibt beim Blaettern durch die Woche bestehen
- Die Art kommt aus der Adresse, nicht vom Anbieter - fuehrt einer beides,
  stimmt die Zuordnung trotzdem
- Angeboten wird die Zeile nur, wenn es wirklich beides gibt

## 1.17.5 — 16. August 2026

Ein Kalender, zwischen Suche und Watchlist:
- Zeigt, wann die naechsten Folgen bei deinen Anbietern erscheinen - nach
  Wochentagen, geoeffnet auf heute, mit der Anzahl je Tag
- Je Eintrag Cover, Titel, Anbieter, Staffel und Folge, Datum und Uhrzeit.
  Ein Klick oeffnet den Titel beim Anbieter
- Bei AniWorld steht dazu die Fassung: Deutsch, Japanisch mit deutschem oder
  mit englischem Untertitel. Dieselbe Folge steht deshalb mehrfach im
  Kalender - das sind keine Doppelten, sondern die Synchronfassungen. Wirklich
  Doppeltes, also gleiche Folge in gleicher Fassung, wird zusammengefasst
- Die beiden Anbieter bauen ihren Kalender verschieden: AniWorld liefert
  fertiges HTML, S.to laedt ihn per JavaScript nach und stellt die Daten unter
  einer Schnittstelle bereit. Probiert wird erst die Schnittstelle, dann die
  Seite - was zuerst etwas hergibt, gewinnt

Erscheinungsdatum in "Neu bei deinen Anbietern":
- Auf der Kachel steht jetzt, wann der Titel erschienen ist; liegt das Datum
  in der Zukunft, steht "Ab" davor
- Die Anbieter schreiben es in drei Formaten und an drei Stellen. Eine leere
  Angabe kommt dabei als "November 30, -0001" daher - alles vor 1900 wird
  verworfen, sonst stuende dort ein Datum aus dem Jahr null
- "Veroeffentlicht bei uns" bleibt aussen vor, das ist der Zeitpunkt des
  Uploads und nicht der Erscheinung

Ausserdem:
- In der Seitenleiste leuchteten Startseite und Kalender gleichzeitig: der
  neuen Ansicht fehlte ihre Zuordnung, damit galt fuer sie die Route der
  Startseite

## 1.17.4 — 16. August 2026

Die Watchlist nimmt jetzt den weitesten Stand:
- Denselben Titel gibt es mehrfach in der Ablage: den eigenen Eintrag und je
  einen pro Watchparty-Runde. Die Watchlist zeigte stur den eigenen - stand
  die Runde laengst bei Folge 3, hing die Watchlist weiter auf Folge 1
- Jetzt zaehlt je Titel der weiteste Stand: hoehere Staffel vor hoeherer
  Folge, bei gleicher Folge die weitere Stelle. Abgeschlossene Eintraege
  zaehlen nicht mit
- Zusammengehoerig ist, was auf dieselbe Serien-Adresse zeigt; fehlt die,
  entscheidet der Titel ohne Staffel- und Folgenangabe

## 1.17.3 — 16. August 2026

Host weitergeben, jetzt dort, wo man es sucht:
- Ein Knopf in der Kopfzeile neben "Sync". Er erscheint nur, wenn man den Takt
  selbst hat und ausser einem noch jemand mitschaut
- Ein Klick fragt, wer es werden soll - zur Wahl steht, wer gerade wirklich
  bei derselben Folge dabei ist, mitsamt Hinweis, wer davon pausiert hat
- Gefragt wird ueber ein Fenstermenue: ueber der Anbieterseite waere ein
  Kaestchen aus HTML nicht anklickbar
- In der Watchparty-Karte bleibt der Knopf je Mitglied bestehen

Die Kacheln auf der Startseite sprangen hin und her:
- Sortiert wird nach "zuletzt geschaut" - und eine Runde schreibt diese Zeit
  bei jeder fremden Meldung neu, also im Sekundentakt. Schauten zwei Leute
  gleichzeitig, tauschten ihre Kacheln staendig die Plaetze
- Fuer Eintraege einer Runde zaehlt jetzt, wann dieses Geraet zuletzt selbst
  dran war. Die Reihe steht damit still, waehrend die Inhalte weiterlaufen

## 1.17.2 — 16. August 2026

Die Karten in "Gemeinsam weiterschauen" zeigen jetzt, was gerade passiert:
- "Jakob schaut gerade" und der Stand kamen bisher allein aus dem gebuchten
  Fortschritt - also aus derselben Buchhaltung, die schon die Folgen haengen
  liess. Meist stand deshalb gar nichts da
- Die Live-Meldungen des Relays wurden ausserdem verworfen, sobald sie nicht
  zur gerade offenen Seite gehoerten. Fuer eine Karte traf das praktisch
  immer zu. Jetzt gehen sie fuer alle Titel durch; Kopfzeile und Player
  nehmen weiterhin nur die offene Seite
- Auf der Karte steht, wer laeuft und wer angehalten hat, dazu die Stelle und
  der Balken. Das eigene Geraet bleibt aussen vor
- Nachgezogen wird in Ort, nicht durch einen Neuaufbau: eine
  Sekundenaktualisierung der ganzen Startseite wuerde beim Scrollen springen
- Wer nichts mehr meldet, verschwindet nach zwanzig Sekunden aus dem Hinweis

Den Host weitergeben:
- In der Watchparty-Karte steht neben jedem anderen Mitglied ein Knopf dafuer
  - sichtbar nur, wenn man selbst Host ist
- Das Relay prueft es noch einmal: nur der aktuelle Host darf, und nur an
  jemanden, der bei derselben Folge wirklich mitschaut
- Umgesetzt im bestehenden Modell statt daneben: Host ist, wer die Folge
  zuerst betreten hat, also wird der Beschenkte vorgereiht

## 1.17.1 — 16. August 2026

Wer die Folge nicht mehr offen hat, ist sofort raus:
- Bisher wurde ein Geraet einfach still und verschwand erst, wenn sein
  Herzschlag fuenfzehn Sekunden alt war. So lange stand oben noch jemand, der
  laengst die Startseite anschaute
- Jetzt meldet sich das Geraet ausdruecklich ab. Das gilt fuer Startseite,
  Watchlist, Mediathek, Verlauf, Einstellungen, geschlossene Anbieterseite,
  eine andere Serie und das Umschalten auf privat
- Der Herzschlag schweigt ausserdem, solange eine eigene Ansicht ueber der
  Anbieterseite liegt. Vorher lief er weiter, weil die Seite dahinter am Leben
  bleibt - man stand also in der Leiste, waehrend man die Startseite ansah
- Der Ablauf nach fuenfzehn Sekunden bleibt als Netz fuer Absturz, Netzausfall
  und geschlossenes Fenster

Die Mitschauenden stehen jetzt auch im Player:
- Oben im Bild, sichtbar bei Mausbewegung, Klick oder Tastendruck, und nach
  gut zwei Sekunden Ruhe wieder weg - wie die Bedienleiste des Players
- Je Geraet Name, Zeichen fuer laeuft oder haelt an, die Sekunde und die
  Marke fuer den Host
- Allein in der Runde bleibt sie leer und damit unsichtbar
- Sie wird in den Rahmen eingespritzt, der das Video fuehrt: die
  Anbieterseite liegt ueber der Oberflaeche, ein Element der App waere dort
  nie zu sehen. Dadurch geht sie auch ins Vollbild mit - dort ist genau
  dieser Rahmen der Vollbild-Rahmen

## 1.17.0 — 16. August 2026

Der Host gehoert jetzt zur Folge, nicht zum Raum. Das war die Ursache dafuer,
dass oben "Host: Jakob" stehen blieb, obwohl Jakob laengst eine Folge weiter
oder gar nicht mehr am Player war - und niemand konnte sich an ihm ausrichten.

Die alte Logik ist entfernt, nicht ueberlagert: raumweite Beitritts-
Reihenfolge, gespeicherter Host, hostSicherstellen. An ihrer Stelle steht eine
Ableitung aus lebenden Meldungen:
- Aktiv ist, wer verbunden ist, Mitglied ist, dieselbe Staffel und Folge offen
  hat, eine laufende Player-Sitzung meldet und dessen Herzschlag keine 15
  Sekunden alt ist
- Host ist unter diesen der, der die Folge zuerst betreten hat
- Die Player-Sitzung wechselt bei jeder Navigation. Ein alter Player kann
  damit nicht weiter als aktiv gelten
- Weil der Host je Folge gilt, werden Raumzustand und Leiste je Empfaenger
  gebaut: jeder sieht den Host seiner eigenen Folge
- Wechselt der Host die Folge, verliert er den Host der alten. Kommt er
  spaeter zurueck, wird er dort nur Teilnehmer

Kein Host, wenn niemand mehr am Player ist:
- In der Uebersicht stand an jeder Karte ein Host, auch wenn dort seit Stunden
  niemand schaute. Jetzt bleibt in dem Fall nur der zuletzt bekannte Stand,
  und die Leiste ist leer statt voller Karteileichen

Wer pausiert hat, getrennt davon, wer pausiert ist:
- Das Relay fuehrt die letzte Aktion samt Ausloeser. Zieht ein zweites Geraet
  die Pause nur mit, bleibt der Ausloeser derselbe - vorher haette dort
  ploetzlich der Mitzieher gestanden
- Die Kopfzeile zeigt "Pausiert von Elias", solange die Runde steht
- Die Anzeige greift nur noch auf den bestaetigten Stand zurueck. Ein
  Zwischenruf ("X hat pausiert") ueberschreibt den Hostnamen nicht mehr

Spulen und Auseinanderlaufen:
- Der Echo-Schutz sah beim Sprung nur auf die Art des Ereignisses. Wer zweimal
  schnell hintereinander spulte, dessen zweiter Sprung kam bei niemandem an -
  er galt als Echo des ersten. Jetzt entscheidet die Stelle
- Hoster springen auf das naechste Schluesselbild, und das liegt bei jedem
  woanders. Weicht ein Geraet beim Schauen um mehr als 1,2 Sekunden vom Host
  ab, bekommt genau es einen Sprung auf dessen Stelle. Danach bleibt es sechs
  Sekunden ruhig: enger waere Zappeln, weil jeder Sprung den Hoster neu
  puffern laesst
- Der Host wird dabei nie gerueckt, und pausierte Geraete bleiben unangetastet

Befehle bleiben in ihrer Folge:
- Pause, Weiter und Sprung gingen an alle Mitglieder des Raums, auch an die
  mit einer ganz anderen Folge. Nur der Client filterte das weg - der
  Raumzustand war trotzdem verfaelscht. Jetzt filtert das Relay, und nur wer
  bei der Folge der Runde steht, bewegt deren Zustand
- Ein Folgenwechsel ist ausgenommen: der muss gerade die erreichen, die noch
  bei der alten Folge stehen

Der Raum folgte der Folge des Hosts nur ueber den Wechsel-Befehl:
- Die Pruefung dafuer fragte, wer *jetzt* Host ist - da stand das Geraet aber
  schon auf der neuen Folge und zaehlte fuer die alte nicht mehr mit. Die
  Bedingung konnte nie wahr werden. Blieb der Wechsel-Befehl aus, hing die
  Runde fest
- Massgeblich ist jetzt, wer die Runde vor dieser Meldung gefuehrt hat

Geprueft mit 78 Pruefungen gegen das laufende Relay: Host je Folge, die zwoelf
Ablaeufe einer Watchparty, Abgleich und Steuerung, Spulen und Ausgleich.

## 1.16.4 — 16. August 2026

Die Leiste sagt jetzt auf einen Blick, was los ist:
- Statt zweier Grautoene ein Zeichen samt Farbe - gruen fuer laeuft, gelb fuer
  angehalten. Beides zusammen, damit es auch dann eindeutig bleibt, wenn eine
  Schrift das Zeichen nicht kennt
- Wer den Takt vorgibt, traegt eine eigene Marke "Host". Vorher war er nur
  etwas fetter als die anderen und kaum zu erkennen
- Es steht nur noch da, wer diese Serie gerade wirklich offen hat. Jedes
  Geraet meldet sich alle paar Sekunden, auch pausiert; bleibt das aus,
  schaut dort jemand etwas anderes oder ist auf privat umgestellt

Der Fortschritt im Raum gehoerte noch zur Folge davor:
- Die Karte zeigte "Staffel 1 Folge 2" und daneben acht Minuten, die es in
  dieser Folge nie gab - der gebuchte Stand stammte aus Folge 1
- Beim Folgenwechsel faengt der Stand jetzt bei der neuen Folge an, egal ob
  der Wechsel ueber die Adresse oder ueber die Meldung des Hosts hereinkommt.
  Vorher wirkte das nur auf einem der beiden Wege

Vollbild ging bei allen verloren, die nichts gedrueckt hatten:
- Der Merker fuers Vollbild wurde erst nach der Navigation gelesen - und die
  verlaesst das Vollbild und setzt ihn vorher zurueck. Wer selbst
  weiterschaltete, blieb drin; wer nur mitgezogen wurde, fiel heraus
- Jetzt wird vor dem Wechsel gemerkt, was war

Filme bei Filmo starteten nicht:
- Vor dem Player steht dort "Tippe auf Play, um die Wiedergabe zu starten" -
  erst dieser Klick holt den Hoster herein. Der Autostart brach aber ab,
  sobald irgendein Rahmen im Dokument lag, und die Seite bringt einen mit.
  Der Klick-Teil wurde nie erreicht, also blieben Wiedergabe und Vollbild aus
- Die Suche nach dem Startknopf steht jetzt vor dieser Pruefung. Sie nimmt
  auch einen Knopf ohne Beschriftung, wie den runden Play-Knopf, und laesst
  Trailer, Anmeldung, Hoster-Auswahl und Beschreibung in Ruhe

Ausserdem:
- Sind die Anbieterseiten zu, wird aufgeraeumt: Cache, Service Worker und die
  lokalen Ablagen der Werbenetze. Anmeldungen bleiben, Cookies fasst das
  nicht an
- "X schaut gerade" stand zwei Minuten nach der letzten Meldung noch da.
  Jetzt sind es 25 Sekunden, und die Karte zeichnet sich genau zum Ablauf
  neu - vorher blieb der Hinweis stehen, bis zufaellig etwas anderes die
  Ansicht erneuerte, und genau das passiert nicht mehr, sobald der andere
  aufhoert
- Ein selbst gewaehltes Bild hat auch im Watchparty-Tab Vorrang. Dort gewann
  bisher das Bild aus dem Raum. Ans Relay weitergereicht wird weiterhin nur
  ein echtes Anbieterbild

## 1.16.3 — 16. August 2026

Nach einem Folgenwechsel riss die Watchparty ab. Dahinter stand kein toter
Player, sondern ein Kreis, aus dem niemand herauskam:

    Raum kennt neue Folge <- Fortschritt gemeldet <- Eintrag auf neuer Folge
                          <- Raum kennt neue Folge

Der eigene Eintrag rueckte erst nach zweieinhalb Minuten auf die neue Folge -
es sei denn, die Runde fuehrte sie schon. Und die Runde erfuhr davon nur aus
dem gemeldeten Fortschritt, der genau an diesem Eintrag haengt. Also blieb
alles auf der Folge davor stehen:
- Die Karte zeigte weiter "Staffel 1 Folge 1", obwohl laengst Folge 2 lief
- Pause und Weiter kamen beim anderen nicht mehr an: die Befehle trugen keine
  Adresse, also entschied der Raumzustand, ob es dieselbe Folge ist - und der
  stand auf der alten. Jede Pause fiel durch diese Pruefung

Behoben an den Ursachen, nicht an den Symptomen:
- Jeder Steuerbefehl traegt jetzt die Adresse seines Absenders. Der Empfaenger
  prueft damit gegen dessen Folge statt gegen den Raumzustand
- Die Runde folgt der Folge des Hosts, sobald sein Player sie meldet. Das ging
  ohnehin schon jede Sekunde hinaus - jetzt zieht der Raum daran nach, ohne
  Umweg ueber den gebuchten Fortschritt
- In einer Watchparty rueckt ein Eintrag nach 30 Sekunden auf die neue Folge
  statt nach zweieinhalb Minuten. Ausserhalb einer Runde bleibt es bei den
  bisherigen 2:30
- Die alte Abhaengigkeit vom gebuchten Fortschritt ist aus dem Steuerpfad
  entfernt, nicht ergaenzt

Host-Wahl nach Beitritts-Reihenfolge:
- Wer zuerst dabei war, ist Host, und solange er verbunden ist, aendert sich
  daran nichts. Faellt er weg, uebernimmt der naechste nach Beitritt
- Diese Reihenfolge fuehrt jetzt das Relay. Vorher entschied die Reihenfolge
  der Socket-Verbindungen - also wer zuletzt verbunden hat. Nach einem
  Reconnect stand der Erste damit ploetzlich hinten
- Dasselbe Geraet mit neuer Kennung behaelt seinen Platz, statt ans Ende zu
  rutschen
- Kommt ein abgemeldeter Host zurueck, bleibt der neue Host Host. Sonst
  spraenge die Rolle bei jeder wackligen Leitung hin und her

## 1.16.2 — 16. August 2026

Zwei Uhren, ein Fehler - an zwei Stellen:
- Die App rechnete `Date.now()` des eigenen Rechners gegen den Zeitstempel des
  Relays. Jede Abweichung zwischen beiden Uhren ging unbesehen ins Ergebnis:
  in der Leiste stand "2:25", waehrend der Player bei 1:48 lief, und beim
  Eintreffen einer Meldung sprang die Anzeige
- Dieselbe Rechnung steckte im Abgleich - dort landete die Differenz direkt in
  der Sprungstelle. Das war der Versatz nach vorn
- Das Relay rechnet das Alter jetzt selbst und schickt eine fertige
  Sekundenzahl; sein roher Zeitstempel geht gar nicht mehr hinaus. Beim
  Abgleich faellt der Zuschlag ersatzlos weg: das Relay verschickt sofort,
  nachdem es die Stelle bestimmt hat, uebrig bleibt reine Leitungszeit

Pause und Weiter wirken jetzt jedes Mal:
- Die Horcher hingen an den Video-Elementen, die beim Einhaengen zufaellig da
  waren. Tauscht die Seite den Player aus - anderer Hoster, andere Qualitaet,
  neu geladener Rahmen -, sassen sie an einem Element, das niemand mehr sieht.
  Der Merker stand auf "schon eingehaengt", also wurde nie nachgebessert, und
  das Geraet meldete Pause und Weiter ueberhaupt nicht mehr
- Sie haengen jetzt am Dokument in der Abfangphase und gelten damit auch fuer
  ein Video, das die Seite spaeter einsetzt
- Ausserdem stehen sie schon beim Laden der Seite statt erst im
  Fortschritts-Takt: das erste Play einer frischen Folge ging vorher unter

Bei jeder Pause stehen alle auf der Stelle des Hosts:
- Zuerst haelt jeder sofort an, egal wer gedrueckt hat - ohne das liefe man
  waehrend der Rueckfrage weiter. Danach meldet der Player des Hosts seine
  echte Stelle, und alle anderen ruecken exakt dorthin
- Die Toleranz liegt dafuer bei 50 statt 300 Millisekunden. Beim blossen
  Mitlaufen bleibt sie grob, sonst puffert der Hoster staendig neu
- Ausgerichtet wird einmal je Pause, nicht bei jedem Herzschlag

Der Host springt nie:
- Er bekommt Pause und Weiter weiter mit, damit er waehrend eines Abgleichs
  nicht davonlaeuft - aber keinen Sprungbefehl mehr. Alle richten sich nach
  ihm, nicht umgekehrt
- Damit das stimmt, nimmt das Relay als Ziel die Meldung aus seinem Player
  statt einer Hochrechnung aus der letzten Steuerung

Folgenwechsel lief in eine Pause:
- Beim Wechsel stand der Raum auf "pausiert bei 0". Jedes Geraet, das die neue
  Folge oeffnet, fragt den Stand ab - und bekam prompt eine Pause zurueck. Die
  Folge startete, lud und blieb stehen
- Eine neue Folge ist jetzt weder angehalten noch laufend: der Autostart
  laeuft durch, und das erste echte Play gibt den Takt vor

Ausserdem:
- Bleibt ein Geraet stehen, waehrend die Runde laeuft, reicht das Relay ihm
  gezielt ein Play nach - nur ihm, nur bei derselben Folge, hoechstens alle
  drei Sekunden
- Der Stand kommt nicht mehr aus einem Zeitgeber, der die ganze Seite
  abfragt, sondern die Seite meldet von selbst: sofort bei Pause, Weiter,
  Sprung und Puffern, waehrend der Wiedergabe nebenher im Sekundentakt. Der
  Zeitgeber bleibt als Rueckfallebene fuer Seiten, auf denen sich das Skript
  nicht einhaengen konnte
- Im Relay gehen Zustandswechsel ungedrosselt hinaus; nur reine
  Stellenmeldungen werden gebuendelt

## 1.16.1 — 16. August 2026

Die Zeit in der Leiste stimmt jetzt:
- Die Leiste hing an der Fortschritts-Buchhaltung - alle fuenf Sekunden, und
  nur wenn der aktive Eintrag zur Runde gehoert. Nach einem Folgenwechsel
  greift die nicht mehr: dann stand bei allen Geraeten dieselbe Sekunde aus
  der letzten Rundsendung und lief nur noch oertlich weiter. Dass hier
  pausiert war, wusste das Relay gar nicht
- Jedes Geraet meldet jetzt alle zwei Sekunden unmittelbar aus dem Player, wo
  es steht und ob es angehalten ist. Das Relay verteilt es an die Runde,
  hoechstens einmal pro Sekunde gebuendelt
- Wer bei einer anderen Folge steht, zeigt "S1E4" statt einer Sekunde. Ein
  Sekundenvergleich ueber Folgen hinweg sagt nichts, und vorher galt so
  jemand faelschlich als jemand, der hinterherhaengt

Nach einem Folgenwechsel blieb die Watchparty auf der alten Folge:
- Beim Wechsel wurde im Raum nur die Adresse gesetzt. Staffel und Folge zog
  allein der Fortschritt nach - und der kam nach dem Wechsel nicht mehr an.
  In der Karte stand deshalb weiter "Folge 1", obwohl laengst Folge 2 lief
- Das Relay liest die Folge jetzt aus der Adresse und meldet den neuen Stand
  sofort an alle

## 1.16.0 — 16. August 2026

Eine Leiste zeigt, wo die anderen stehen:
- In der Kopfzeile steht je Geraet ein Feld mit Name, Sekunde und einem Punkt
  fuer laeuft oder pausiert. Der Host steht fett, das eigene Geraet heisst
  "Du". Wer mehr als zwei Sekunden vom Host abweicht, wird gelb - dann lohnt
  ein Sync
- Zwischen zwei Meldungen laufen die Uhren in der Anzeige weiter, sonst
  haengt sie sichtbar hinter dem Bild her
- Sie sitzt in der Kopfzeile, weil die Anbieterseite ueber der Oberflaeche
  liegt: ein Streifen darunter waere ausgerechnet beim Schauen verdeckt
- Das Relay fuehrt dafuer je Geraet Stelle und Pausenzustand. Beides ist
  fluechtig - nach einem Neustart des Dienstes melden es die Geraete binnen
  Sekunden von selbst. Ein aelteres Relay schickt es nicht, dann bleibt die
  Leiste leer und alles andere laeuft unveraendert

Pausieren ging nach einem Sync manchmal ins Leere:
- Nach einer fremden Anweisung schwieg das Geraet ein paar Sekunden lang
  ganz, damit sich zwei Player nicht gegenseitig aufschaukeln. In 1.15.0 war
  dieses Fenster fuer das Puffer-Warten auf vier Sekunden gewachsen - wer
  darin Pause drueckte, pausierte nur bei sich
- Jetzt wird gezielt nur das Echo verschluckt: kam ein Play herein, gilt ein
  Play vom eigenen Player als Echo. Ein Pause ist die Gegenrichtung, also
  eine echte Tat, und geht sofort an alle

Der Abgleich sprang zu weit:
- Der Host meldet seine Stelle nur, wenn er drueckt. Laeuft er lange durch,
  ist dieser Wert Minuten alt, und das Relay rechnet von dort hoch, als waere
  lueckenlos abgespielt worden - jedes Puffern schob das Ziel nach vorn
- Der Fortschritt kommt alle paar Sekunden frisch aus dem Player. Massgeblich
  ist jetzt die juengere der beiden Meldungen

Eigene Bilder gelten ueberall:
- Denselben Titel gibt es mehrfach in der Ablage: den eigenen Eintrag und je
  einen pro Watchparty-Runde. Ein eigenes Bild klebte bisher an genau der
  Kachel, auf der es gesetzt wurde - in "Gemeinsam weiterschauen" stand
  weiter das Bild des Anbieters
- Setzen und Entfernen gelten jetzt fuer alle Eintraege desselben Titels, und
  ein neu entstehender Raum-Eintrag uebernimmt ein vorhandenes Bild
- Schon gesetzte Bilder werden beim ersten Start einmalig nachgezogen; von
  Hand noch einmal auswaehlen muss man nichts

Startseite:
- Aus "Weiterschauen" liess sich ein Titel nur im Weiterschauen-Tab
  entfernen. Die Kacheln auf der Startseite koennen es jetzt auch - in beiden
  Reihen, der eigenen und der gemeinsamen

## 1.15.0 — 16. August 2026

Popups bleiben weg, auch ohne eigenen Adblocker:
- Der haeufigste "Popup" auf diesen Seiten ist gar kein zweites Fenster: ein
  Werbeskript schiebt die ganze Ansicht auf eine Werbeseite, und mitten im
  Schauen ist die Folge weg. Das hing bisher an den Filterlisten - ohne
  geladene Listen kam es immer durch. Jetzt zaehlt nicht mehr, ob eine
  Adresse bekannt boese ist, sondern ob sie ueberhaupt hierher gehoert:
  Anbieter, bekannte Hoster, Verifizierung, Anmeldung, Ausnahmeliste - sonst
  nichts
- Ein neues Fenster geht nur noch fuer eine echte Abfrage auf. Vorher genuegte
  "video", "stream" oder "player" irgendwo in der Adresse, und weil ein
  erlaubtes Fenster in der laufenden Ansicht geoeffnet wird, landete man
  mitten im Schauen auf einer Werbeseite
- Die eingebaute Liste deckt jetzt 57 statt 23 Domains ab, vor allem die
  Popunder-Netze. Sie gilt immer, auch wenn kein Download klappt
- Fehlende oder ueber eine Woche alte Filterlisten werden beim Start
  nachgeholt, ueber den Netzwerk-Stack von Chromium. Eine hakende Liste
  reisst die anderen drei nicht mehr mit
- Serverseitige Weiterleitungen werden bewusst milder geprueft: ein
  Domainwechsel des Anbieters (aniworld.to zu aniworld.sx) muss durchgehen

Die Cloudflare-Abfrage von S.to ("Bist du ein Mensch?") geht unveraendert auf -
Turnstile, hCaptcha und reCAPTCHA stehen jetzt an einer Stelle und werden vor
jeder Blockade geprueft.

Watchparty bei S.to:
- Fortschritt kam in der Runde nicht an, und nach einem Folgenwechsel war es
  still. Beides hatte dieselbe Ursache: der Schluessel, unter dem ein Titel in
  der Runde laeuft, kommt aus dem Seitentitel, und "Staffel 1 Folge 2" wurde
  nur weggeschnitten, wenn ein Trennzeichen davorstand. S.to schreibt es ohne,
  also bekam jede Folge einen eigenen Schluessel, der zu keinem Raum-Eintrag
  passte. Zusaetzlich entscheidet jetzt die Adresse, falls ein Anbieter den
  Titel doch einmal anders schreibt
- Bestehende S.to-Eintraege in einer Runde bekommen dadurch einen neuen
  Schluessel und muessen einmal neu eingestellt werden

Der Sync-Knopf tut endlich das, was draufsteht:
- Er hat nie wieder gestartet - das Startsignal kannte die Wiedergabe nicht,
  also blieben alle pausiert stehen. Jetzt: alle anhalten, exakt auf die Zeit
  des Hosts springen, warten bis der Sprung wirklich sitzt und genug gepuffert
  ist, dann gemeinsam weiter
- Jede Pause zieht alle auf die Sekunde des Hosts, auch den, der gedrueckt hat
- Die mitgerechnete Laufzeit wurde bisher ermittelt und dann verworfen: alle
  lagen dauerhaft ein Stueck hinter dem Host
- Stellen laufen mit zwei Nachkommastellen statt gerundeter Sekunden

Am Relay (`sync-server/server.js` muss dafuer nachgezogen werden):
- "Der Host steht bei 0" war nicht von "vom Host ist nichts bekannt" zu
  unterscheiden. Direkt nach einem Folgenwechsel steht er bei 0 - der Abgleich
  lieferte deshalb gar keine Antwort mehr
- Eine neue Folge setzt den Stand der Runde zurueck. Wer dem Wechsel nur
  nachzieht, meldet dieselbe Adresse und faengt die Runde nicht noch einmal
  von vorn an
- Der zuletzt an alle geschickte Befehl ist der Stand der Runde, egal von wem
  er kam - sonst passt das, woran sich ein Abgleich orientiert, nicht zu dem,
  was auf den Geraeten laeuft
- `/health` nennt unter `features` jetzt `syncall` und `hostpause`

Kopfzeile:
- "Live aus" gibt es nicht mehr. Es bleiben zwei Zustaende: privat oder live
  in einer Runde. "Live beitreten" fragt bei mehreren Watchpartys, welche
  gemeint ist; "Live verlassen" stellt zurueck auf privat. Die Mitgliedschaft
  bleibt beides Mal bestehen
- Der Knopf steht jetzt in beiden Zustaenden da, nicht nur in der Runde

## 1.14.0 — 16. August 2026

Aus der Suche direkt auf die Watchlist:
- Jeder Treffer hat oben rechts ein Herz. Ein Klick nimmt den Titel auf die
  Watchlist, ohne ihn zu oeffnen; was schon drauf steht, ist beim Aufbau der
  Liste schon gefuellt
- Die Trefferkarte ist dafuer kein Knopf mehr, sondern ein anklickbarer
  Bereich - ein Knopf im Knopf waere kein gueltiges HTML. Klick und Enter
  oeffnen den Treffer weiter wie bisher
- Ein Treffer ohne eigene Adresse waere als Startseite des Anbieters auf der
  Watchlist gelandet: die leere Adresse loeste sich gegen die Basis auf. Wird
  jetzt abgelehnt

Live-Vorschau zeigt endlich alles:
- Der Einstellungsdialog liegt ausserhalb der App-Huelle. Farben und Radien
  kamen ueber die Variablen an, aber alles, was als Klasse auf der Huelle
  sitzt, wirkte dort gar nicht - Kartenstil, Ecken, Schatten, Navigationsstil,
  Anbieter-Kacheln und Dichte blieben unsichtbar. Die Modi werden jetzt auf
  die Vorschau gespiegelt, mit passenden Regeln dafuer
- Die Vorschau zeigt zusaetzlich, was es inzwischen gibt: Seitenleiste mit der
  Zahl an der Watchlist, die Reihe "Neue Folgen" mit Marken, "Gemeinsam
  weiterschauen" mit Raumangabe, Fortschrittsbalken in der eigenen Farbe und
  Anbieterkacheln mit Logo und Name. Statt vier grauer Flaechen stehen dort
  vier verschiedene Poster - sonst fielen Kartenstil und Ecken nicht auf

Kopfzeile:
- Favorit, Watchparty, Stop und Vollbild erscheinen nur noch auf einer
  Anbieterseite. Auf Startseite, Suche, Watchlist, Mediathek, Verlauf und
  Watchparty gibt es nichts, worauf sie sich beziehen koennten

## 1.13.0 — 16. August 2026

Neue Folgen zu abgeschlossenen Serien:
- Serien in der Mediathek werden im Hintergrund auf Nachschub geprueft: alle
  sechs Stunden nachgeschlagen, wie viele Staffeln es gibt und wie viele
  Folgen die letzte hat. Ist etwas dazugekommen, gilt die Serie wieder als
  offen, rueckt auf die erste neue Folge und kommt zurueck in die Watchlist
- In der Seitenleiste steht dann eine Zahl an der Watchlist, auf der
  Startseite eine eigene Reihe "Neue Folgen" mit "Staffel 4 ist da" oder
  "Folge 15 ist da". Der Hinweis verschwindet beim Oeffnen oder ueber
  "Gesehen"
- Filme werden nie geprueft, und ohne verlaessliche Angaben wird nichts geraten

Von Hand als gesehen abhaken:
- Ueber das ⋯ Menue in Watchlist und Weiterschauen wandert ein Titel in die
  Mediathek, ohne ihn durchlaufen zu muessen - mit Rueckfrage
- Der gespeicherte Stand bleibt liegen, und auch ein erneutes Ansehen holt den
  Titel nicht zurueck. Nur neue Folgen tun das

Eigene Bilder:
- Ueber dasselbe Menue laesst sich fuer jeden Titel ein eigenes Bild waehlen;
  es gilt auf den Kacheln und im grossen Bild der Startseite. Ohne eigenes
  Bild bleibt alles wie bisher
- Das Bild wird beim Auswaehlen auf Kachelgroesse gebracht, damit die Ablage
  nicht mit Megabytes vollaeuft. Die automatische Bildreparatur laesst ein
  eigenes Bild in Ruhe

Verlauf:
- Jeder Fortschritts-Takt schrieb bisher eine eigene Zeile - dieselbe Folge
  stand dutzendfach untereinander. Derselbe Vorgang innerhalb einer Stunde
  schreibt jetzt den vorhandenen Eintrag weiter, und was schon in der Ablage
  steht, wird beim Anzeigen zusammengefasst: eine Zeile mit Zeitspanne und
  der Zahl der Aufrufe
- Dazu Suche ueber Titel, Folge und Anbieter, Filter nach Zeitraum, Art und
  Anbieter, Ueberschriften je Tag und eine Zusammenfassung. Filtergruppen
  erscheinen nur, wenn es etwas zu waehlen gibt

Einstellungen:
- Beim Schliessen geht es zurueck zu der Ansicht, aus der sie geoeffnet
  wurden - aus der Watchparty also wieder dorthin. Bisher landete man immer
  auf der Startseite
- Der Einstellungen-Knopf in der Watchparty oeffnet gleich deren Bereich

Seitenleiste:
- Bei schmalem Fenster standen Wortmarke und Ersatzzeichen nebeneinander: der
  Umbruchpunkt blendet nur das Bild der Startseiten-Leiste aus, eine genauere
  Regel holte es in der App-Leiste zurueck. Vom Logo blieb ein angeschnittener
  Rest - sichtbar beim Wechsel auf einen kleineren Bildschirm

## 1.12.4 — 16. August 2026

Gemeinsame Staende ueberleben den Neustart:
- Nach dem Start trug die App ihre Mitgliedschaften nach und raeumte im selben
  Zug auf - die Bestaetigung vom Relay kommt aber erst mit dem naechsten
  Zustand. In diesem Moment meldet der Raum "nirgends dabei", also flogen alle
  Eintraege aus "Gemeinsam weiterschauen". Anschliessend wurde dieser leere
  Stand als Merkliste gespeichert, sodass beim naechsten Start nichts mehr
  nachzutragen war
- Aufgeraeumt und gemerkt wird jetzt erst, wenn der Raum-Zustand sechs
  Sekunden ruht. Ein Raum wird ausserdem nur angefasst, wenn seine Verbindung
  steht und seine Mitgliedschaften nachgetragen wurden
- Beim Beenden wird der Stand noch einmal gesichert, damit eine Aenderung der
  letzten Sekunden nicht verlorengeht

## 1.12.3 — 16. August 2026

Stand ueber 90 Prozent verschwand aus "Weiterschauen":
- Wer in einer Folge weit nach vorn sprang und die Seite verliess, fand den
  Eintrag nicht mehr in der Liste. Seit eine Folge erst mit 2:30 Minuten
  Wiedergabe als gesehen gilt, war ein solcher Stand weder offen noch fertig:
  die Filter fuer "Weiterschauen" verlangten weiterhin weniger als 90 Prozent,
  also fiel er durch beide Raster
- Diese Grenze ist jetzt raus - aus der Oberflaeche wie aus dem Hauptprozess.
  Ob eine Folge erledigt ist, steht in "gesehen" beziehungsweise "Folge
  fertig"; danach wird ohnehin gefiltert, und die Prozentzahl entscheidet das
  nicht mehr ein zweites Mal
- Ausgeblendete, abgeschlossene und nie begonnene Eintraege bleiben draussen
  wie bisher

## 1.12.2 — 16. August 2026

Weiterschauen getrennt:
- Auf der Startseite gibt es jetzt zwei Reihen: "Weiterschauen" mit dem
  eigenen Stand und darunter "Gemeinsam weiterschauen" mit dem, was in einer
  Watchparty laeuft. Die zweite Reihe erscheint nur, wenn dort etwas offen ist
- In der Weiterschauen-Ansicht dasselbe, durch einen Strich abgesetzt: oben
  die eigenen Titel, darunter die Runden. Auf den Karten steht weiterhin, zu
  welchem Raum ein Stand gehoert

Stand verschwindet mit der Runde:
- Wer eine Runde verlaesst, herausgeworfen wird, oder deren Titel jemand
  herausnimmt, behaelt keinen Stand mehr davon. Dasselbe gilt, wenn ein Raum
  aus den Einstellungen entfernt wird - bisher blieb die Karte stehen, ohne
  dass es die Runde noch gab
- Zwei Sicherungen dagegen: Bei fehlender Verbindung und bei ausgeschalteter
  Watchparty wird nichts geloescht. Ein Aussetzer darf keine Staende kosten
- Der eigene, private Stand bleibt in jedem Fall unberuehrt
- Wer einen Watchparty-Titel nur oeffnet, ohne beigetreten zu sein, bekommt
  keinen Runden-Eintrag mehr: ohne Mitgliedschaft gibt es keinen gemeinsamen
  Stand

## 1.12.1 — 16. August 2026

Immer sichtbar, wofuer das Geschaute zaehlt:
- Die Anzeige oben sagt jetzt in jedem Fall, ob gerade privat oder fuer eine
  bestimmte Runde geschaut wird - "Privat" oder der Raum samt Live-Zustand.
  Sie ist zugleich der Schalter: ein Klick oeffnet ein Fenstermenue mit
  "Privat (nur fuer dich)" und allen Runden, in denen der Titel laeuft, die
  aktuelle mit Haken. Die Wahl gilt sofort fuer Fortschritt, Live-Steuerung
  und Abgleich
- Beim Wechsel auf privat endet nur die Live-Steuerung; die Mitgliedschaft im
  Raum bleibt bestehen

Eindeutig beim Hereinkommen:
- Ueber die Watchparty geoeffnet gilt diese Runde, ueber Weiterschauen die
  Runde der Karte (oder privat), ueber Suche und Adresszeile privat. Bisher
  wurde eine Runde automatisch angenommen, sobald der Titel in genau einer
  stand - auch beim Einstieg ueber die Suche. Jetzt zaehlt nur, was wirklich
  geoeffnet oder oben ausgewaehlt wurde

Knoepfe in der Kopfzeile:
- "Sync" und "Live verlassen" blieben immer stehen. Der Code setzte zwar
  "is-hidden", nur gab es dafuer keine Regel im Stylesheet - die galt allein
  fuer die Live-Anzeige. Damit standen sie auch ausserhalb jeder Watchparty in
  der Leiste. Ausserhalb einer Runde sind sie jetzt weg, und bei "Privat"
  ebenso

## 1.12.0 — 16. August 2026

Jede Watchparty steht fuer sich:
- Jede Runde fuehrt ihren eigenen Weiterschauen-Eintrag. Derselbe Anime in
  zwei Raeumen steht zweimal in der Liste, jeweils mit dem Raum unter dem
  Titel und dem Stand dieser Runde. Bisher teilten sich alle Raeume einen
  Eintrag, und der zuletzt gemeldete Stand ueberschrieb den anderen
- Welche Runde gilt, entscheidet der geoeffnete Eintrag. Aus der Watchparty-
  Karte von "Bangus" geoeffnet, laeuft der Fortschritt in den Bangus-Eintrag.
  Dafuer hat der gerade geoeffnete Eintrag beim Speichern Vorrang - vorher
  traf es immer den erstbesten mit gleichem Titel
- Der Eintrag ohne Raum ist der eigene und bleibt privat: aus ihm fliesst
  nichts mehr in eine Watchparty
- Steht derselbe Anime in mehreren Runden, fragt "Live beitreten" ueber ein
  Fenstermenue, welcher man folgt. Danach haengen Live-Schalter, Sync und
  Steuerung an dieser Runde
- Live wird je Raum gefuehrt: in der einen Runde live, in der anderen nicht,
  beim selben Anime
- Steuerbefehle aus einer anderen Runde werden nicht mehr befolgt. Vorher
  hielt eine Pause dort die eigene Wiedergabe hier mit an

## 1.11.3 — 16. August 2026

Updates laufen still durch:
- Der Installer zeigte bei jedem Update seine Seiten und wartete auf einen
  Klick ("Fuer wen soll installiert werden?"). Er ist jetzt als Ein-Klick-
  Installer gebaut und wird still gestartet: ELFIX laedt, installiert und
  startet von selbst neu. Installiert wird wie bisher nur fuer den
  angemeldeten Benutzer, in denselben Ordner

Wann eine Folge als gesehen gilt:
- Ueber 90 Prozent genuegte bisher allein. Wer hineinsprang und den Regler
  ans Ende zog, hatte die Folge in einer Sekunde durch - samt Vorruecken und,
  an der letzten Folge, Abschliessen der ganzen Serie. Jetzt muss beides
  zusammenkommen: ueber 90 Prozent und 2:30 Minuten tatsaechlich gelaufen
- Bei Folgen, die kuerzer als 2:30 sind, gelten stattdessen 90 Prozent ihrer
  Laufzeit - sonst liessen sich Specials und Kurzfolgen nie abschliessen
- Zurueck auf eine aeltere Folge bleibt bei einer Minute, und eine Folge, die
  gerade in der Watchparty laeuft, zaehlt weiterhin sofort

Watchparty-Knoepfe:
- "Sync" und "Live beitreten" blieben stehen, wenn gar keine Anbieterseite
  offen war: Startseite, Mediathek und Einstellungen legen sich als eigene
  Ansicht darueber, die zuletzt geladene Adresse blieb aber stehen. Sie
  erscheinen jetzt nur noch, solange wirklich eine Seite offen ist, die zu
  einer beigetretenen Serie gehoert - und verschwinden beim Wechsel sofort

Naechste Folge:
- Der Knopf ueber dem Bild wird nach fuenf Sekunden ohne Mausbewegung fast
  durchsichtig und kommt bei der naechsten Bewegung sofort zurueck. Liegt der
  Zeiger auf ihm, bleibt er sichtbar; startet der Countdown, meldet er sich
  von selbst wieder

## 1.11.2 — 16. August 2026

Mediathek:
- Eintraege lassen sich ueber das ⋯ Menue loeschen, mit Rueckfrage und dem
  Titel darin. Geloescht wird wirklich: das bisherige "Entfernen" nimmt einen
  geschauten Titel nur aus der Watchlist, in der Mediathek stand er weiter
- Die Reihenfolge laesst sich mit der Maus umstellen. Beim Ziehen wandert die
  Karte mit, die gezogene bleibt blass sichtbar, damit die Luecke erkennbar
  ist. Losgelassen wird sofort gespeichert - am Eintrag selbst, also bleibt
  sie nach einem Neustart und verschwindet mit ihm. Frisch abgeschlossene
  Titel stehen weiter oben. Der Klick nach dem Loslassen oeffnet nichts mehr

Ein Geraet, mehrere Raeume:
- Wer keine feste Kennung hatte, bekam von jedem Raum eine eigene. Damit galt
  man in einem Raum als dabei und im naechsten als fremd: der Beitritt im
  einen warf einen aus dem anderen. Jetzt gilt eine Kennung fuer alle Raeume
- Die Kennung ging beim Speichern der Einstellungen verloren, weil sie nicht
  im Formular steht - und seit "Raum hinzufuegen" mitspeichert, bei jedem
  Raumwechsel. Sie wird jetzt mitgefuehrt, auch beim Zuruecksetzen, und der
  Hauptprozess behaelt eine bekannte Kennung, statt eine neue zu vergeben
- Benennt jemand sein Geraet um, zieht das Relay den Namen ueberall nach:
  Mitgliederliste, Host-Anzeige und "eingestellt von". Vorher stand dort
  weiter der alte Name
- Die Anzeige "du bist Host" haengt an der Kennung statt am Namen. Ueber den
  Namen sah man sich als Host, obwohl man gar nicht mehr dabei war

Weiterschauen:
- Eine zu Ende geschaute Folge rueckte nicht nach, solange die Folgenzahl der
  letzten Staffel unbekannt war - bei Pokemon mit 25 Staffeln also immer. Der
  Titel fiel damit aus "Weiterschauen". Diese Zahl zaehlt jetzt nur noch in
  der letzten Staffel; davor geht es normal weiter, am echten Serienende wird
  weiterhin nichts geraten
- Meldet die Watchparty eine fertige Folge, rueckt der eigene Eintrag sofort
  nach statt erst beim naechsten Start

## 1.11.1 — 16. August 2026

Raeume mit Umlaut:
- Das Relay liess nur A-Z, Ziffern, Bindestrich und Unterstrich zu. Ein Raum
  wie "Gummikaese" mit Umlaut wurde abgewiesen, und die App zeigte nur "0
  verbunden", ohne den Grund zu nennen. Jetzt sind Buchstaben aller Sprachen
  erlaubt
- Umlaute werden zusammengezogen (NFC). Je nach Tastatur kommt "ä" als ein
  Zeichen oder als a mit Trema - vorher waren das zwei verschiedene Raeume
- Beim Eintragen prueft die App nach derselben Regel und sagt den Grund
  sofort, statt ihn erst beim Verbinden zu melden

Auswahl beim Teilen:
- Die Abfrage, in welchen Raum ein Titel soll, war aus HTML gebaut. Die Seite
  des Anbieters liegt aber als eigene Ansicht darueber: das Kaestchen war
  abgeschnitten und die Klicks landeten im Player. Jetzt oeffnet sich ein
  Fenstermenue, das darueber liegt. Raeume ohne Verbindung stehen mit Grund
  darin und sind gesperrt

Uebersicht:
- Die Abschnitte richteten sich danach, in welchen Raeumen schon Titel stehen.
  Lagen alle im selben Raum, fehlte jede Ueberschrift und der zweite Raum kam
  gar nicht vor. Jetzt bekommt jeder eingerichtete Raum seinen Abschnitt -
  auch ein leerer -, mit der Zahl der Geraete oder dem Verbindungsproblem

## 1.11.0 — 15. August 2026

Mehrere Watchpartys nebeneinander:
- Aus dem einen Raumcode ist eine Liste geworden. Codes werden einzeln
  eingetragen und stehen als Marken mit Verbindungspunkt darunter, bis zu acht
  Raeume. Der bisherige Code wandert beim Update von selbst in die Liste,
  ebenso die gespeicherten Mitgliedschaften - eine laufende Runde bleibt
- Jeder Raum ist eine eigene Verbindung. Verwaltendes - einstellen, beitreten,
  entfernen, rauswerfen - geht an genau einen Raum. Alles rund ums Schauen -
  Fortschritt, Pause, Springen, Abgleich - geht an jeden Raum, in dem der
  Titel mitlaeuft. Dieselbe Serie in zwei Raeumen laeuft also in beiden mit
- Der ⇄ Knopf fragt bei mehreren Raeumen, wohin der Titel soll, und nennt je
  Raum die Zahl der Titel und der verbundenen Geraete. Bei einem Raum wie
  bisher ohne Nachfrage
- In der Uebersicht bekommt jeder Raum einen eigenen Abschnitt; die Live-
  Anzeige oben sagt, welcher Raum gerade laeuft

Relay:
- Wer eine Serie verlassen hat oder herausgeworfen wurde, blieb Host. Alle
  anderen glichen sich weiter mit jemandem ab, der nicht mehr mitschaute.
  Jetzt wird bei Verlassen, Rauswerfen und Verbindungsabbruch neu bestimmt,
  und ist niemand mehr da, bleibt kein Name stehen. Das galt auch fuer eine
  einzelne Watchparty

## 1.10.0 — 15. August 2026

Watchparty:
- Es gibt immer einen Host. Bisher wurde er einmal gesetzt und blieb stehen,
  auch wenn derjenige laengst offline war. Jetzt wird bei jedem Anlass geprueft,
  ob er noch verbunden ist - faellt er weg, uebernimmt der naechste Teilnehmer
- Wer der Host ist, steht in der Kopfzeile ("Live · Host: David") und auf der
  Karte vor den Mitgliedern
- "⟲ Sync" richtet sich nach der Zeit des Hosts. Vorher zaehlte die Stelle
  dessen, der gedrueckt hat - ein Nachzuegler zog damit alle anderen zu sich
  zurueck. Die eigene Stelle gilt nur noch, wenn vom Host nichts bekannt ist
- Der Stand des Hosts wird auch aus seinem laufenden Fortschritt abgeleitet,
  nicht nur aus seinen Steuerbefehlen: schaut er einfach durch, weiss der Raum
  trotzdem, wo er steht
- Wer eine Folge verlaesst und zurueckkommt, gleicht wieder mit dem Host ab.
  Der Merker dafuer galt vorher dauerhaft und verhinderte das

Oberflaeche:
- Neu laden zeigt einen laufenden Ring, solange wirklich geladen wird - der
  Hauptprozess meldet dafuer jetzt den Ladezustand. "Alles neu laden" sagt
  danach, wie viele Anbieter neu geladen wurden. Denselben Ring nutzt der
  Abgleich in der Watchparty
- In der Seitenleiste stand bei mittleren Fensterbreiten ein angeschnittenes
  Logo: die Wortmarke verschwand ab 1180 Pixeln, das Ersatzzeichen kam aber
  erst ab 980. Dazwischen wurde das Bild nur gequetscht

## 1.9.3 — 15. August 2026

Behoben:
- Der Vorrang der Watchparty beim Fortschritt galt nur beim Zurueckspringen.
  Wechselte die Gruppe auf eine spaetere Folge, wartete der eigene Eintrag
  trotzdem zweieinhalb Minuten, obwohl alle dieselbe Folge schauten. Laeuft
  eine Folge in der Watchparty, zaehlt sie jetzt in beide Richtungen sofort

Unveraendert bleibt: nach vorne zaehlt eine Folge ohne Watchparty erst nach
zweieinhalb Minuten, zurueck nach einer Minute, und eine durchgelaufene Folge
immer.

## 1.9.2 — 15. August 2026

Live-Zustand:
- Der Zustand wurde nur im Fortschritts-Takt gemeldet - und der laeuft nur bei
  offener Medienseite. Umschalten wirkte dadurch verzoegert, und beim Wechsel
  auf eine andere Seite blieb die alte Anzeige stehen. Gemeldet wird jetzt bei
  jedem Anlass sofort: Umschalten, Seiten- und Folgenwechsel, Aenderungen im
  Raum und Verbindungswechsel
- Verbindungsabbrueche sind sichtbar ("Verbindung weg …", rote Anzeige). Solange
  keine Verbindung steht, sind die Knoepfe gesperrt - steuern liesse sich
  ohnehin nichts
- "⟲ Sync" erscheint nur noch, wenn Live wirklich an und die Verbindung da ist

Fortschritt bei aelteren Folgen:
- Eine aeltere Folge wurde nie uebernommen: der Eintrag liess sich praktisch
  nur ueber Umwege zurueckstellen. Jetzt zaehlt bewusstes Schauen - ab einer
  Minute oder wenn die Folge durchlaeuft. Kurzes Reinschauen aendert weiterhin
  nichts
- Gibt die Watchparty die Folge vor, zaehlt sie sofort. Sonst haengt der eigene
  Eintrag hinter der Gruppe, wenn gemeinsam zurueckgesprungen wird

## 1.9.1 — 15. August 2026

Behoben:
- "Live aus" stand da, obwohl live lief. Der Zustand haing an der Folge des
  Raum-Eintrags: wer weiter war als der gespeicherte Stand, galt als nicht
  live. Live gilt jetzt fuer die Serie - wer Mitglied ist, Live anhat und
  irgendeine Folge davon offen hat, ist live, auch bei pausiertem Player.
  Damit greift auch "Live beitreten" wieder zuverlaessig
- Steuerbefehle wirken weiterhin nur bei genau derselben Folge; nur die
  Anzeige und der Schalter haengen an der Serie

Gemeinsam gleichziehen:
- "⟲ Sync" haelt jetzt alle an, setzt sie auf dieselbe Stelle und startet sie
  zusammen, statt nur den eigenen Stand nachzuziehen. Wer die falsche Folge
  offen hat, wechselt vorher dorthin
- Waehrend des Abgleichs steht in der Kopfzeile, worauf gewartet wird
  ("Wird abgeglichen auf 12:34 …")
- Meldet sich ein Geraet nicht, startet der Raum nach vier Sekunden trotzdem -
  lieber leicht versetzt als gar nicht

## 1.9.0 — 15. August 2026

Live zuschauen, zweiter Schritt:
- Wechselt jemand die Folge, ziehen die anderen nach - aber nur, wenn sie bei
  derselben Serie stehen. Wer woanders ist, bleibt, wo er ist
- Es gibt einen Host: wer zuerst spielt, gibt den Takt vor. Sein Stand ist die
  Referenz fuer alle, die spaeter dazukommen
- Neuer Knopf "⟲ Sync" holt Folge und Stelle des Hosts. Beim Oeffnen einer
  Folge, die live mitlaeuft, passiert das automatisch - man haengt sich also
  ohne Zutun an
- Die Zeit auf dem Weg wird mitgerechnet: bei laufender Wiedergabe zaehlt die
  Uebertragungsdauer mit, sonst landet man immer ein Stueck hinter dem anderen
- "Live verlassen" trennt nur noch die gemeinsame Steuerung. Die Mitgliedschaft
  in der Watchparty und der geteilte Fortschritt bleiben bestehen; derselbe
  Knopf heisst danach "Live beitreten"

## 1.8.1 — 15. August 2026

Behoben:
- Ausserhalb des Vollbilds verrutschte die Oberflaeche, sobald jemand steuerte.
  Der Live-Streifen sass ueber der Anbieteransicht und nahm dieser den Platz
  weg. Er sitzt jetzt in der Kopfzeile - der Player ist eine eigene Ansicht
  ueber der Oberflaeche, alles davor wird entweder verdeckt oder verschiebt
  das Layout
- Steuerbefehle galten fuer die ganze Serie statt fuer die laufende Folge: der
  Schluessel wirft Staffel und Folge weg. Wer in Folge 2 war, wurde von Folge 3
  mitpausiert. Verglichen wird jetzt Staffel und Folge genau; Filme ohne
  Folgenangabe bleiben davon unberuehrt
- Oben rechts steht jetzt "Live verlassen", solange die laufende Folge live
  mitlaeuft. Damit endet die gemeinsame Steuerung, ohne die Watchparty selbst
  anzufassen

## 1.8.0 — 15. August 2026

Live zuschauen:
- Pause, Weiter und Springen gelten fuer alle, die einer Serie beigetreten sind.
  Wer pausiert, pausiert bei allen; wer springt, nimmt die anderen mit
- Ein kleines Skript im Player-Frame horcht auf die Ereignisse des Videos und
  meldet sie ueber die Konsole zurueck - denselben Rueckkanal nutzt schon der
  "Naechste Folge"-Knopf. Waehrend eine fremde Anweisung ausgefuehrt wird,
  schweigt das Geraet, sonst schaukeln sich zwei Player gegenseitig auf
- Wer spaeter dazukommt, landet ueber "Oeffnen" an der Stelle der anderen und
  haengt sich damit ohne Umweg an
- Ueber dem Player steht, wer gerade steuert ("Live: King PC hat pausiert").
  Der Streifen verschwindet, wenn eine Weile nichts mehr kommt
- Das Relay reicht die Befehle nur an Beigetretene weiter und speichert sie
  nicht - es zaehlt allein der Moment

## 1.7.1 — 15. August 2026

Watchparty:
- Fehlte einer Serie im Raum das Bild - weil das einstellende Geraet keines
  hatte -, blieb die Karte grau, obwohl dasselbe Geraet den Titel in
  "Weiterschauen" mit Bild fuehrt. Jetzt wird das eigene Bild angezeigt und
  einmalig an den Raum nachgereicht, damit auch die anderen es sehen. Nur dort,
  wo dieses Geraet ohnehin Mitglied ist: ein Bild ist kein Beitritt
- "Oeffnen" verhaelt sich jetzt wie eine Karte aus "Weiterschauen": Vorhang,
  Autostart und Vollbild. Bisher wurde die Seite nur aufgerufen und blieb
  stehen. Der Sprung an die Stelle des anderen Geraets bleibt erhalten

## 1.7.0 — 15. August 2026

Weiterschauen und Watchparty wachsen zusammen:
- Auf der Startseite fehlte der Fortschrittsbalken. Die Reihe rief die Karten
  ohne die Fortschrittsanzeige auf, waehrend die Vollansicht sie hatte
- Schaut jemand aus der Watchparty gerade einen Titel, steht das jetzt auf der
  Karte ("King PC schaut gerade"), und der Balken zeigt dessen Stand. Nach zwei
  Minuten ohne neue Meldung verschwindet der Hinweis wieder
- Beim Oeffnen einer Watchparty-Folge wird an die Stelle gesprungen, an der das
  andere Geraet steht - egal ob aus der Watchparty-Ansicht oder ueber die
  Weiterschauen-Karte. Bisher fing die Anbieterseite bei ihrem eigenen Stand an
- Der Sprung wird erst ausgeloest, wenn wirklich ein Video laeuft, und nur bei
  mehr als acht Sekunden Abweichung. Bleibt die Folge aus, verfaellt er nach
  drei Minuten

## 1.6.2 — 15. August 2026

Behoben - Beitreten schlug auf dem zweiten Geraet fehl:
- Eine App ohne gespeicherte Geraete-Kennung schickte eine leere mit. Das Relay
  vergab daraufhin eine eigene, die die App nicht kannte - sie erkannte sich in
  der Mitgliederliste nicht wieder. Der Knopf blieb auf "Beitreten", die
  Bestaetigung lief in den Timeout ("Der Raum hat nicht geantwortet"), und weil
  die App sich fuer nicht beigetreten hielt, meldete sie nie Fortschritt. Auf
  dem anderen Geraet stand das Mitglied trotzdem in der Liste
- Das Relay teilt jedem Geraet jetzt mit, unter welcher Kennung es gefuehrt
  wird; die App uebernimmt und speichert sie

Behoben - Fortschritt kam nicht an:
- Der Zeitpunkt einer Meldung kam vom Geraet. Gehen die Uhren auseinander,
  galten die Meldungen des einen dauerhaft als aelter und wurden verworfen.
  Den Zeitpunkt setzt jetzt das Relay, und der Empfaenger vergleicht ihn nicht
  mehr mit seiner eigenen Uhr

## 1.6.1 — 15. August 2026

Watchparty bleibt bestehen:
- Die App merkt sich, welche Serien sie eingestellt hat und wo sie dabei ist.
  Beim Verbinden traegt sie nach, was im Raum fehlt - dadurch ueberlebt die
  Watchparty ein Update der App, einen Neustart des Relays und selbst ein
  Relay, das gar keine Ablage kennt
- Bewusst Verlassenes bleibt draussen: beim Verlassen faellt der Titel aus der
  lokalen Liste, es wird also nichts ungefragt wieder beigetreten
- Die Merkliste liegt neben den Favoriten in den Anwendungsdaten und ist von
  einer Neuinstallation der App nicht betroffen

## 1.6.0 — 15. August 2026

Watchparty:
- Wer eine Serie eingestellt hat, kann einzelne Mitglieder wieder herauswerfen.
  Der eigene Name steht dabei nicht zur Auswahl
- Der Fortschritt eines Mitglieds steht jetzt direkt auf der Karte und
  aktualisiert sich beim Schauen. Bisher kam er zwar an, wurde aber nie in die
  angezeigte Liste uebernommen - es sah aus, als tue sich minutenlang nichts
- Raeume liegen auf der Platte statt nur im Arbeitsspeicher. Ein Neustart des
  Relays kostete bisher alle Mitgliedschaften, jeder musste neu beitreten.
  Die systemd-Vorlage legt das Verzeichnis dafuer selbst an (StateDirectory)
- Meldet sich ein Geraet mit gleichem Namen, aber neuer Kennung - etwa nach
  einer Neuinstallation -, uebernimmt das Relay dessen Mitgliedschaften. Vorher
  stand derselbe Name doppelt in der Liste und musste ueberall neu beitreten

## 1.5.5 — 15. August 2026

Behoben:
- Nach dem Entfernen blieb die Karte stehen, obwohl daneben schon "Noch nichts
  eingestellt" stand. Das Gitter wurde nur mit der Klasse "is-hidden" versehen -
  fuer ".favorite-grid" gibt es im Stylesheet aber gar keine Ausblend-Regel, die
  Klasse blieb also wirkungslos. Statt darauf zu bauen, wird das Gitter jetzt
  geleert

## 1.5.4 — 15. August 2026

Behoben:
- Beitreten und Verlassen schalteten hin und her. Die Knoepfe arbeiteten mit dem
  Stand vom Renderzeitpunkt: ein zweiter Klick schickte dieselbe Aktion noch
  einmal, und weil eine Rueckmeldung fehlte, klickte man nach - im Log zeigte
  sich das als Wechsel zwischen "1 dabei" und "0 dabei", in der Oberflaeche als
  doppelte Meldung
- Die Knoepfe richten sich jetzt nach dem aktuellen Stand, sind waehrend der
  Anfrage gesperrt und melden erst, wenn der Raum die Aenderung bestaetigt hat.
  Bleibt sie aus, sagt die Meldung das auch - statt Erfolg vorzutaeuschen
- Gleiches gilt fuer "Entfernen"

## 1.5.3 — 15. August 2026

Behoben:
- Der Knopf "Entfernen" verschwand, sobald das Relay noch eine aeltere Fassung
  fuhr: die Anzeige haengte hart an der neuen Geraete-Kennung, die ein altes
  Relay gar nicht mitschickt. Fehlt sie, wird wieder der Name verglichen -
  damit bleibt die App auch an einem nicht aktualisierten Relay bedienbar

## 1.5.2 — 15. August 2026

Behoben:
- Wer eine Serie in den Raum gestellt hat, wurde ueber den Geraetenamen erkannt.
  Der Renderer verglich dabei gegen den gespeicherten Namen, der Server gegen
  seinen eigenen Ersatzwert - dadurch erschien der Knopf "Entfernen" auch dort,
  wo er nichts bewirkte. Besitz und Mitgliedschaft haengen jetzt an der
  Geraete-Kennung, die weder doppelt vorkommt noch sich aendert
- Die Geraete-Kennung wurde beim Start zwar erzeugt, aber nie gespeichert. Nach
  jedem Neustart war es damit ein anderes Geraet und fiel aus seinen eigenen
  Mitgliedschaften heraus. Sie wird jetzt beim ersten Start festgeschrieben
- Die Watchparty-Ansicht haelt im Log fest, welche Titel mit wie vielen
  Mitgliedern ankommen - vorher liess sich von aussen nicht unterscheiden, ob
  eine Meldung fehlte oder nur nicht angezeigt wurde

## 1.5.1 — 15. August 2026

Behoben:
- Der Release-Build brach ab: beim Hochsetzen der Version wurde in
  package-lock.json per Textersetzung gearbeitet, wodurch auch fremde Pakete
  mit derselben Versionsnummer umgeschrieben wurden - zuletzt elf Stueck. Die
  Lock-Datei ist aus dem letzten unversehrten Stand wiederhergestellt, die
  Projektversion wird jetzt gezielt in den beiden Feldern gesetzt, die sie
  wirklich meinen. "npm ci" laeuft wieder durch
- Der Knopf "Zur Watchparty" meldete Erfolg, sobald die Nachricht abgeschickt
  war. Faehrt das Relay noch eine aeltere Fassung, verwirft es sie stumm - die
  Serie tauchte nie auf, gemeldet wurde trotzdem "hinzugefuegt". Bestaetigt wird
  jetzt erst, wenn der Raum die Serie zurueckspiegelt; bleibt das aus, sagt die
  Meldung, dass das Relay veraltet sein koennte

## 1.5.0 — 15. August 2026

Watchparty auf Beitreten umgestellt:
- Nichts wird mehr von selbst geteilt. Ueber den neuen Knopf neben dem
  Watchlist-Herz stellt man die geoeffnete Serie in den Raum
- Alle im Raum sehen sie als Vorschlag mit Titel, Folge und den Mitgliedern.
  Per Knopf tritt man bei oder verlaesst wieder; wer sie eingestellt hat, kann
  sie auch entfernen
- Erst nach dem Beitreten fliesst der Fortschritt dieser Serie - und nur
  zwischen den Beigetretenen. Was man sonst schaut, bleibt fuer sich
- Der gemeinsame Stand landet jetzt auch in der eigenen Weiterschauen-Liste:
  schaut ein Mitglied weiter, springt der Eintrag mit. Fehlt die Serie noch,
  wird sie angelegt, sofern ein passender Anbieter eingerichtet ist
- Wer spaeter beitritt, bekommt den bereits erreichten Stand
- Jedes Geraet bekommt eine feste Kennung in den Einstellungen, sonst waere die
  Mitgliedschaft nach jedem Neustart verloren

Relay:
- Verwaltet Mitgliedschaften je Serie und reicht Fortschritt ausschliesslich an
  Mitglieder weiter. Meldungen von Nichtmitgliedern werden verworfen
- Anleitung fuer Linux und Cloudflare Tunnel im README, dazu eine
  systemd-Vorlage

Behoben:
- Ansichten ueberlagerten sich: jede Ansicht zaehlte die anderen einzeln auf,
  wodurch eine neu hinzugekommene zwangslaeufig vergessen wurde. Die Watchparty
  blieb dadurch sichtbar, wenn man danach auf die Startseite wechselte. Alle
  Wechsel laufen jetzt ueber eine gemeinsame Stelle

## 1.4.0 — 15. August 2026

Watchparty - Weiterschauen zwischen mehreren Geraeten teilen:
- Eigener Eintrag in der Seitenleiste unter Bibliothek mit eigener Ansicht. Was
  die anderen im Raum schauen, steht ausschliesslich dort - die eigene
  Weiterschauen-Liste, die Watchlist und die Mediathek bleiben unberuehrt
- Die Karten zeigen Folge, Geraet und Anbieter und lassen sich anklicken. Titel
  ohne passenden eigenen Anbieter werden gedaempft dargestellt statt ins Leere
  zu fuehren
- Abgeglichen wird ueber Medientyp und Titel, nicht ueber die Adresse: dieselbe
  Serie liegt bei jedem unter einem anderen Anbieter, S.to laeuft hier ueber
  eine IP und anderswo ueber die Domain
- Uebertragen wird nur der Fortschritt. Die Wiedergabe laeuft auf jedem Geraet
  fuer sich
- Ein spaeter beitretendes Geraet bekommt den Stand des Raums nachgereicht, ein
  aelterer Stand ueberschreibt nie einen neueren
- Beim Wechsel von Raum oder Server wird die geteilte Liste geleert
- Einstellungen unter Watchparty: Server, Raumcode, Geraetename, dazu der
  Verbindungszustand

Relay in sync-server/:
- Kleiner WebSocket-Server ohne Datenbank und ohne Konten, haelt nur den letzten
  Stand je Titel im Arbeitsspeicher. Genau eine Abhaengigkeit, kein nativer
  Code - laeuft auf jedem Free-Tier-Hoster und unter Linux
- systemd-Vorlage fuer den Dauerbetrieb, bewusst ohne Schreibrechte
- Anleitung im README fuer Linux Mint und Cloudflare Tunnel, inklusive der
  Node-Version, die Mint 21 nicht mitbringt

Behoben:
- Ein Fehler beim Einarbeiten fremder Meldungen verschwand still im
  Ereignis-Handler: die Meldung kam an, es passierte nichts, und es gab keine
  Spur davon. Solche Faelle werden jetzt festgehalten

## 1.3.0 — 15. August 2026

Vorschlaege auf der Startseite:
- Neue Reihe "Empfohlen fuer dich": aus dem Verlauf entsteht ein Geschmacksprofil
  aus gewichteten Genres - frisch Geschautes und Durchgeschautes zaehlen mehr.
  Passende Titel kommen aus den Aehnlichkeitslisten der Anbieter ("Das schauen
  andere", "Verwandte Filme"), aus den Lieblingsgenres und von den Startseiten
- Genres werden ueber Anbieter hinweg vereinheitlicht, damit "Comedy" bei S.to
  und "Komoedie" bei AniWorld zusammenfinden
- Drei Kategoriereihen: "Anime fuer dich", "Serien fuer dich", "Filme fuer dich".
  Der Medientyp wird an der Adresse abgelesen, Anime-Filme bleiben bei Anime
- Alle Reihen teilen sich einen Durchlauf und sind ueberschneidungsfrei: was
  schon in einer Reihe steht, taucht in keiner zweiten auf
- Detailseiten liegen sieben Tage im Cache, Genre-Listen sechs Stunden
- Zwei neue Schalter unter Einstellungen > Startseite

Neu bei deinen Anbietern:
- Die Reihe liest jetzt gezielt den Neuheiten-Abschnitt der Startseite ("Neue
  Animes", "Neu auf SerienStream", "Neu veroeffentlichte Filme") statt der
  ganzen Seite, dazu das grosse Titelbild bei Filmo
- Aktualisiert sich alle 15 Minuten, solange die Startseite offen ist

Behoben:
- Der Hauptprozess erreichte aniworld.to und filmo.to nicht: Nodes fetch lief
  dort in einen Timeout, waehrend dieselbe Adresse in der Browser-Ansicht laedt.
  Abrufe laufen jetzt ueber Chromiums Netzwerkschicht, dadurch sind wieder alle
  Anbieter in den Reihen vertreten
- Zusammengefasste Folgen: S.to listet Doppelfolgen mit "[In E18 enthalten]"
  ohne Hoster. Solche Folgen beenden keine Staffel mehr und werden beim
  Weiterschauen uebersprungen, dadurch laesst sich die Serie abschliessen
- Am Ende einer Staffel geht es in die naechste Staffel weiter. Vorher brach die
  Weiterschaltung ab, sobald die laufende nicht die letzte Staffel war - die
  Folge galt als fertig, der Eintrag verschwand aus Weiterschauen und kam nie in
  der Mediathek an
- Beim Start werden so haengengebliebene Eintraege eingesammelt und auf die
  naechste abspielbare Folge gesetzt
- Vorschaubilder: Fuellwoerter wie "der" oder "the" zaehlen beim Abgleich nicht
  mehr mit, sonst galt das Poster eines Vorschlags als passend. Ausserdem
  gelten titelfaehige Woerter (avatar, black, flag) nur noch im Ordnerpfad als
  Ausschluss - im Dateinamen steht der Name der Serie, weshalb ausgerechnet
  "Avatar" nie sein eigenes Cover bekam
- Falsch gespeicherte Bilder werden beim Laden verworfen und neu geholt
- Kachel-Titel von AniWorld ohne "Cover"-Beiwerk und ohne Folgennummer

## 1.2.0 — 15. August 2026

Naechste Folge wie bei Netflix:
- Ab 90 Prozent erscheint unten rechts ein "Naechste Folge"-Knopf, direkt in der
  Anbieterseite und in dem Frame, in dem auch das Video liegt
- Am echten Ende (nicht schon bei der 90-Prozent-Markierung) laeuft ein
  5-Sekunden-Countdown mit Abbrechen, danach wird gewechselt
- Beide Wege laden die naechste Folge, starten sie und gehen ins Vollbild,
  hinter demselben Vorhang wie der Start aus Weiterschauen
- Link zur naechsten Folge wird zusaetzlich im Hauptdokument gesucht, weil das
  Video im Frame des Hosters liegt und dort keine Folgenliste steht

Behoben:
- Autoplay wartet auf die Zielseite: vorher startete der erste Versuch das
  gerade beendete Video der alten Seite neu und verbrauchte den Auftrag
- Frame-Scripts haben ein Zeitlimit: ein Frame, der beim Wechsel neu aufgebaut
  wird, loeste sein Versprechen nie ein und blockierte den Autoplay dauerhaft
- Protokoll [ELFIX FOLGE] fuer den gesamten Ablauf des Folgenwechsels

## 1.1.0 — 14. August 2026

Desktop:
- Weiterschauen: Filme zaehlen einzeln, Fortschritt unter 1% verschwindet nicht mehr
- Autostart aus Weiterschauen: Player startet und geht ins Vollbild, Vorhang bis es laeuft
- Vollbild entspricht dem Knopf im Player statt die ganze Seite aufzuziehen
- Verlauf loeschbar inkl. zuletzt gesuchter Begriffe, mit eigenem Dialog im App-Design
- Einstellungen neu geordnet: 7 Bereiche statt 16 Tabs, jede Option erklaert,
  keine doppelten Regler, kein einfacher Modus mehr
- Theme hell/dunkel/OLED wirkt jetzt wirklich, Navigation links/rechts/kompakt
- Startseite: Held wechselt durch die letzten Titel, Reihen scrollen mit dem Mausrad
- Neue Reihe "Neu bei deinen Anbietern" aus den Startseiten von AniWorld, S.to und Filmo
- Startseite scrollt wieder - Inhalte unterhalb des Fensters waren nicht erreichbar

Android: Stand aus dem Arbeitsbaum uebernommen.

## 1.0.9 — 11. August 2026

- Mehr Einstellmoeglichkeiten im Einstellungsbereich

## 1.0.8 — 11. August 2026

- Die App startet im Vollbild

## 1.0.7 — 11. August 2026

- Bei AniWorld werden nur noch Cover als Titelbild genommen

## 1.0.6 — 11. August 2026

- Kein automatisches Veroeffentlichen mehr durch electron-builder im Release-Workflow

## 1.0.4 — 11. August 2026

- Android-Upload laeuft nacheinander statt parallel

## 1.0.3 — 11. August 2026

- Build der Android-Datei fuer Releases repariert

## 1.0.2 — 11. August 2026

- Android-APK liegt jetzt bei den Releases

## 1.0.1 — 11. August 2026

- Versionsnummer auf 1.0.1 gehoben

## 1.0.0 — 10. August 2026

- Erste Fassung von ELFIX
