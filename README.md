# Mr.Sound

Musik-Zeitleistenspiel für 2 bis 30 Teams. Ein Song läuft, das Team sortiert ihn nach Erscheinungsjahr in seine Zeitleiste ein. Die Musik kommt von YouTube, gebraucht wird also Internet, aber kein Konto.

Spielen: https://felixziesche.github.io/mrsound/

## So wird gespielt

**Am Tisch:** Ein Handy für alle. „Song starten“ antippen und das Handy mit dem Display nach unten hinlegen. Der Song startet dann von selbst. Beim Hochnehmen verschwindet das Video, und die Zeitleiste erscheint.

**Am Beamer:** Der Rechner zeigt das Spielfeld, ein Handy an der Box spielt die Musik. Das Handy scannt am Anfang den QR-Code. Beide zeigen dieselbe Songnummer. Der Code enthält keine Titel.

**Teams und Ziel:** 2 bis 30 Teams und 2 bis 99 Karten zum Sieg, frei einstellbar. Die ersten zehn Teams haben eigene Farben, danach geht es mit „Team Blau 2“ weiter. Teams können eigene Namen bekommen. Sie bleiben auf dem Gerät und stehen nicht im QR-Code.

**Regeln:** Jedes Team startet mit einer Karte und zwei Chips. Vor der Auflösung darf ein anderes Team mit einem Chip Einspruch erheben und eine andere Stelle wählen. Liegt nur der Einspruch richtig, geht die Karte an dieses Team. Wer zuerst das Ziel erreicht, gewinnt.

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

Songs stehen in `werkzeug/wunschliste.txt`. Das Werkzeug gleicht die Jahre mit MusicBrainz und Wikidata ab, prüft, ob sich das Video einbetten lässt, und schreibt `daten/startliste.json`. Was nicht passt, listet es mit Grund auf.

```bash
python3 werkzeug/startliste.py
```

Eigene Listen lassen sich auch direkt in der App anlegen.
