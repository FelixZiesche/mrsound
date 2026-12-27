# Mr.Sound

Musik-Zeitleistenspiel für 2 bis 30 Teams. Ein Song läuft, das Team sortiert ihn nach Erscheinungsjahr in seine Zeitleiste ein. Die Musik kommt von YouTube, gebraucht wird also Internet, aber kein Konto.

Spielen: https://felixziesche.github.io/mrsound/

## So wird gespielt

**Am Tisch:** Ein Handy für alle. „Song starten“ antippen und das Handy mit dem Display nach unten hinlegen. Der Song startet dann von selbst. Beim Hochnehmen verschwindet das Video, und die Zeitleiste erscheint.

**Am Beamer:** Der Rechner zeigt das Spielfeld, ein Handy an der Box spielt die Musik. Das Handy scannt am Anfang den QR-Code. Beide zeigen dieselbe Songnummer. Der Code enthält keine Titel.

**Teams und Ziel:** 2 bis 30 Teams und 2 bis 99 Karten zum Sieg, frei einstellbar. Die ersten zehn Teams haben eigene Farben, danach geht es mit „Team Blau 2“ weiter. Teams können eigene Namen bekommen. Sie bleiben auf dem Gerät und stehen nicht im QR-Code.

**Regeln:** Jedes Team startet mit einer Karte und zwei Chips. Vor der Auflösung darf ein anderes Team mit einem Chip Einspruch erheben und eine andere Stelle wählen. Liegt nur der Einspruch richtig, geht die Karte an dieses Team. Wer zuerst das Ziel erreicht, gewinnt.

**Songauswahl:** Jahrzehnte, Musikrichtung und Sprache lassen sich kombinieren. „Top-Songs je Jahrzehnt“ legt fest, wie viele der bekanntesten Songs mitspielen, von 10 bis 100.

## Eigene Playlist

„Eigene Playlist nutzen“ liest eine Playlist von YouTube oder YouTube Music ein, höchstens 200 Songs. Sie muss „Öffentlich“ oder „Nicht gelistet“ sein. „Songs, die ich mag“ ist immer privat und geht deshalb nicht.

Auf Android geht es auch über das Teilen-Menü: Mr.Sound installieren, in der Musik-App die Playlist teilen und Mr.Sound antippen.

Die Kennungen liefert der YouTube-Player, die Titel noembed.com, die Jahre Wikidata und MusicBrainz. Die Jahre können danebenliegen und lassen sich vor dem Speichern ändern. Die Liste bleibt im Browser.

## Am Rechner ausprobieren

```bash
python3 -m http.server 8795 --bind 127.0.0.1
```

Danach `http://localhost:8795` öffnen. Aufs Handy kommt das Spiel über den Link oben, denn der Lagesensor braucht HTTPS.

## Tests

```bash
bash tests/laufen.sh
```

## Songliste ändern

Songs stehen in `werkzeug/wunschliste.txt`, je Jahrzehnt die bekannteren weiter oben. Ganz vorn stehen von Hand ausgewählte große Hits, danach entscheiden vor allem die Aufrufe der deutschen Wikipedia-Artikel und die Zahl der Sprachfassungen.

Das Jahr ist das der Erstveröffentlichung der gespielten Aufnahme. Erscheint ein Song erst auf dem Album und später als Single, zählt das Album. Das Werkzeug vergleicht Wikidata, MusicBrainz und die Infoboxen der deutschen und englischen Wikipedia. Es übernimmt ein Jahr, wenn drei Quellen es nennen oder zwei und keine widerspricht. Steht in der letzten Spalte ein Strich, ist das Jahr von Hand festgelegt und wird nicht geprüft.

Über noembed.com prüft das Werkzeug außerdem, ob das Video zum Song passt, und schreibt dann `daten/startliste.json`. Was nicht passt, listet es mit Grund auf. Videos, die in Deutschland gesperrt sind, stehen in `werkzeug/gesperrt.txt`.

```bash
python3 werkzeug/startliste.py
```

Eigene Listen lassen sich auch direkt in der App anlegen.
