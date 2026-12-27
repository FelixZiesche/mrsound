# Mr.Sound: Design

Stand: 26.12.2026. Der Arbeitstitel war „Jahrgang“, der Projektordner heißt noch so.

## Worum es geht

Ein Partyspiel für Gruppen: Ein Song läuft, das Team schätzt das Erscheinungsjahr und sortiert ihn in seine Zeitleiste ein. Eigenständiges Spiel mit eigenem Namen, eigener Gestaltung und eigenen Songlisten.

## Vom Auftraggeber entschieden

- Zwei Varianten: am Tisch mit einem Handy und in der Klasse mit Beamer plus Handy.
- Musik kommt von YouTube bzw. YouTube Music. Spotify entfällt.
- Niemand kennt den Song vor der Auflösung, auch der DJ nicht.
- Die App heißt Mr.Sound und ist eine installierbare PWA wie Morgenblick.
- Gespielt werden bekannte Top-Hits, filterbar nach Kategorien. Einstellbar sind bis zu 100 Songs je Jahrzehnt.
- Eine eigene Playlist lässt sich nutzen.
- Songs sollen sofort starten.

## Ziele

- In unter einer Minute spielbereit, ohne Konto und ohne Installation.
- Der Songtitel ist vor der Auflösung auf keinem Bildschirm zu lesen, den jemand ansieht.
- Bedienung und Texte auf Deutsch.

## Nicht dabei

- Konten, Online-Spiel über mehrere Orte, Kartendruck, Spotify.
- Namen von Mitspielern. Teams können einen eigenen Namen bekommen, er bleibt auf dem Gerät und steht nicht im QR-Code.

## Woran es scheitern würde

- Der Titel blitzt beim Umdrehen kurz auf.
- Falsche Jahre in der Startliste.
- Ein gesperrtes Video hält die Runde auf.

## Rahmenbedingungen

- YouTube: Der Player darf nicht verdeckt werden, muss mindestens 200 x 200 px groß sein und darf erst automatisch starten, wenn er mehr als zur Hälfte sichtbar ist. Ton ohne Bild und Hintergrundwiedergabe sind nicht erlaubt.
- Der YouTube-Player braucht einen Referer, läuft also nicht aus einer lokalen Datei. Lagesensoren brauchen HTTPS. Fürs Handy muss die Seite deshalb im Netz liegen. Veröffentlicht wird erst nach ausdrücklichem Ja.
- Vor manchen Songs kann YouTube Werbung zeigen. Darauf hat die App keinen Einfluss.
- Auf dem Rechner gibt es Python 3, aber kein Node. Die App kommt ohne Build-Schritt aus.

## Ansätze

1. **Handy mit dem Display nach unten (gewählt).** Der Player ist auf der Seite voll sichtbar, nur schaut niemand darauf. Nachteil: Das Handy ist während des Songs nicht bedienbar, und YouTube regelt den Fall nicht ausdrücklich.
2. **DJ sieht den Titel und rät nicht mit.** Technisch am einfachsten, widerspricht aber der Vorgabe.
3. **Video in der App verdecken oder ausblenden.** Bequem, verstößt aber gegen die YouTube-Regeln.

Für die Klasse:

1. **QR-Code mit fester Songreihenfolge (gewählt).** Kein Server, funktioniert auch in strengen Schulnetzen. Nachteil: Beamer und Handy zählen getrennt, beide zeigen deshalb groß die Songnummer.
2. **Live-Verbindung der Geräte.** Komfortabler, braucht aber einen Vermittlungsserver und scheitert leicht am Schulnetz.

## Spielregeln

- 2 bis 30 Teams. Jedes beginnt mit einer offenen Karte und 2 Chips.
- Das Team am Zug hört den Song und wählt eine Lücke in seiner Zeitleiste. Gleiche Jahre gelten links und rechts als richtig.
- Einspruch: Vor der Auflösung kann genau ein anderes Team einen Chip setzen und eine andere Lücke wählen. Der Chip ist in jedem Fall weg.
- Auflösung: Jahr, Titel, Interpret. Liegt das Team am Zug richtig, behält es die Karte. Liegt nur der Einspruch richtig, geht die Karte an das andere Team. Sonst wird sie abgelegt.
- Wer zuerst 10 Karten hat, gewinnt. Das Ziel ist beim Start frei einstellbar, von 2 bis 99.
- Ein QR-Code fasst 60 Songs, mehr wäre für die Kamera zu fein. Sind sie gespielt, zeigt der Beamer von selbst den nächsten Code.

## Ablauf am Tisch

1. „Song starten“ antippen, Handy umdrehen.
2. Der Player lädt den Song vor, während das Team sich bereit macht. Zu sehen ist er erst, wenn das Handy mit dem Display nach unten liegt, und erst dann spielt er. Ohne Lagesensor startet er nach einem kurzen Countdown. Ein gesperrtes Video fällt schon beim Vorladen auf und wird übersprungen, höchstens fünf nacheinander.
3. Handy hochnehmen: Sobald das Display nach oben zeigt, verschwindet der Player sofort und die Zeitleiste erscheint. Kurzes Wackeln und Schräghalten stoppen den Song nicht.
4. Lücke wählen, Einspruch abfragen, auflösen. „Nochmal hören“ geht bis zur Auflösung.

## Ablauf in der Klasse

1. Der Beamer zeigt einen QR-Code. Er enthält nur die Video-Kennungen in gemischter Reihenfolge, im Teil der Adresse hinter dem #, der nicht an den Server geht.
2. Das Handy öffnet damit die Abspielseite. Sie kennt keine Titel und zeigt nur „Song 7“.
3. Bedient wird das Spielfeld am Rechner. Dort wird YouTube nie geladen.
4. Gesperrtes Video: Das Handy gibt einen Signalton und meldet nach dem Hochnehmen „Song 7 überspringen“. Am Beamer gibt es dafür einen Knopf.

## Songs

- Startliste „Top-Hits“ quer durch die Jahrzehnte, filterbar nach Jahrzehnt, Musikrichtung (Pop, Rock, Hip-Hop & R&B, Dance & Disco, Schlager & Party) und Sprache.
- Das Jahr ist das der Erstveröffentlichung, nicht das des Videos. Jedes Jahr wird gegen eine zweite Quelle geprüft, strittige Songs fliegen raus.
- Die Reihenfolge der Startliste ist die Bekanntheit: zuerst von Hand ausgewählte große Hits, dann nach Aufrufen der deutschen Wikipedia-Artikel und Zahl der Sprachfassungen. „Top-Songs je Jahrzehnt“ nimmt nach den anderen Filtern die ersten N jedes Jahrzehnts.
- Zu jedem Video wird geprüft, ob Titel und Interpret passen. Wirklich angespielt wurden nur die ersten rund 240 Songs. Ländersperren zeigen sich erst beim Abspielen, deshalb überspringt die App gesperrte Songs.
- Eigene Listen: Link, Titel, Interpret, Jahr. Gespeichert wird im Browser, Export und Import als Datei.

## Eigene Playlist

- Eine Webseite kann nicht in andere Apps hineinsehen. Der kürzeste Weg ist das Teilen-Menü (`share_target` im Manifest, nur Android und nur installiert), sonst der kopierte Link.
- Der YouTube-Player nennt nur die Kennungen, höchstens 200, und nur bei öffentlichen oder nicht gelisteten Playlists. Titel und Kanal kommen von noembed.com, die Jahre von Wikidata, 40 Songs je Anfrage.
- Was Wikidata nicht kennt, sucht die App bei MusicBrainz, höchstens eine Anfrage je Sekunde: erst die Single, dann die früheste Aufnahme. Die Aufnahme zählt nur, wenn sie mehr als zwei Jahre älter ist. Der Dienst ist oft überlastet, dann hört die Suche nach zwei Fragen ohne Antwort auf und sagt es. Kleinere Abstände sind meist Tippfehler oder das Album vor der Single.
- Songs ohne Jahr bleiben draußen, bis jemand es einträgt.

## Bleibt dem Bauenden überlassen

- Dateiaufteilung, Gestaltung, Schwellwerte für den Lagesensor, Umsetzung des QR-Codes.

## Offenes Risiko

Ob der Song nach dem Umdrehen auf iPhones ohne weiteres Antippen startet, zeigt erst der Test am echten Gerät.

## Gestaltung (Stand 26.12.2026)

Glas-Stil: Eine weiche Farbform läuft ins Dunkle, darüber liegen Kacheln aus Milchglas mit 28 px Radius, dazu runde Knöpfe, Pillen und sehr große, dünne Schrift wie bei der Uhr auf dem Startbildschirm. Startseite und Icon laufen von Apricot nach Petrol, im Spiel trägt die Form die Farbe des Teams am Zug.

- Weiß heißt überall: gewählt oder der nächste Schritt. Rot gehört nur der Nadel und den Warnungen.
- Dunkle Schrift steht immer auf dem hellen Teil der Form. Die Form hängt deshalb am Kopfbereich (`.oben`) und nicht am Bildschirm.
- Milchglas liegt nie in Milchglas. Flächen in einer Kachel sind nur heller getönt.
- Eigen bleibt die Zeitleiste als Senderskala mit Nadel.
