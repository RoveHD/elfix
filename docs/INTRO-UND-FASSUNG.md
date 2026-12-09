# Gelernte Gewohnheiten: Fassung

ELFIX rät nichts, sondern lernt aus dem, was du selbst tust — und greift nie
ungefragt ein.

> **Gelernte Intros gibt es seit 2.1.2 nicht mehr.** Bis 2.1.1 entstand aus
> zwei gleichen eigenen Sprüngen eine Intro-Marke mit Knopf. Die Knöpfe für
> Intro, Rückblick, Abspann und Vorschau kommen jetzt nur noch aus
> öffentlichen Skip-Daten, beschrieben in [`SKIP-SEGMENTE.md`](SKIP-SEGMENTE.md).
> Die alte Datei `marken.json` löscht ELFIX beim Start.

## Fassung merken (Sub/Dub)

AniWorld und S.to legen jede Folge mehrfach ab — einmal je Synchronfassung.
Welche man bekommt, entscheidet die Reihe kleiner Flaggen über der Hosterliste,
und die steht bei jeder neuen Folge wieder auf der Vorgabe des Anbieters. Wer
eine Serie mit Untertiteln schaut, klickt das zwanzig Mal.

Also gelernt aus dem, was du selbst tust:

- **Die erste Folge** sagt, womit du angefangen hast. Was beim Laden dasteht,
  wird gemerkt — aber nur, solange für diesen Titel noch nichts bekannt ist.
- **Ab der zweiten** klickt ELFIX die Flagge an, bevor der Hoster geladen wird.
  Kurz steht dann *„Japanisch, Deutsche Untertitel vorgewählt"* im Bild.
- **Klickst du selbst eine andere an**, gilt ab dann die. Nur ein echter Klick
  zählt als Entscheidung — der eigene Klick der Vorwahl trägt `isTrusted` nicht
  und lernt deshalb nichts von sich selbst.

Die Reihenfolge ist der eigentliche Punkt: die Anbieterseite zeigt nur die
Hoster der gewählten Fassung. Wer davor auf einen Hoster klickt, startet die
falsche und merkt es erst am Ton. Der Autostart wartet deshalb, bis die Fassung
steht — höchstens vier Sekunden, und nur, wenn überhaupt etwas umzustellen ist.

Gibt es die gemerkte Fassung bei einer Folge nicht — eine Staffel, die nur
untertitelt vorliegt —, bleibt stehen, was der Anbieter anbietet. Etwas anderes
anzuklicken wäre schlechter als nichts zu tun.

Gemerkt wird der Titel, nicht die Adresse: ein Anbieterumzug nimmt die Fassung
mit. Erkannt wird sie über die Angabe der Seite (`data-lang-key`) und den
Dateinamen der Flagge — der Schlüssel ist eindeutig, der Dateiname überlebt den
Umzug.

Ab- und wieder anschalten unter *Einstellungen > Wiedergabe*; dort steht auch,
für wie viele Serien etwas gemerkt ist und in welchen Fassungen, samt
**Vergessen**. Die Angaben liegen in `fassungen.json` im Datenordner und gelten
nur für dieses Gerät.

## Untertitelspur

Im eigenen Player wird zusätzlich die ausdrückliche Untertitelwahl gespeichert —
anhand von Sprache und Bezeichnung, nicht anhand einer wechselnden Spurnummer.
Sprachcode-Aliase und regionale Varianten werden berücksichtigt. Eine fehlende
Sprache löscht die Präferenz nicht; „Aus" bleibt ausgeschaltet.
