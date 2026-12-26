#!/usr/bin/env python3
"""Baut daten/startliste.json aus werkzeug/wunschliste.txt.

Aufruf:  python3 werkzeug/startliste.py [Zwischenspeicher.json]

Ein Song kommt nur in die Liste, wenn
- Wikidata oder die Zeile selbst (letzte Spalte) eine Video-Kennung kennt,
- MusicBrainz und die Wunschliste dasselbe Jahr nennen und Wikidata nicht widerspricht,
- YouTube das Einbetten erlaubt, das Video zum Song passt und nicht in werkzeug/gesperrt.txt steht.
Alles andere wird mit Grund ausgegeben und weggelassen.
"""
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ORDNER = Path(__file__).resolve().parent.parent
KENNUNG = {'User-Agent': 'song-year-check/0.1 (Python urllib)'}
SPEICHER = Path(sys.argv[1]) if len(sys.argv) > 1 else None
GESPERRT = {z for z in (ORDNER / 'werkzeug' / 'gesperrt.txt').read_text().split('\n') if z and z[0] != '#'}
gemerkt = json.loads(SPEICHER.read_text()) if SPEICHER and SPEICHER.exists() else {}


def sichere():
    if SPEICHER:
        SPEICHER.write_text(json.dumps(gemerkt))


def hole(adresse):
    """JSON holen, Antworten merken. Bei 4xx kommt der Statuscode zurück."""
    if adresse in gemerkt:
        return gemerkt[adresse]
    for versuch in range(40):
        try:
            with urllib.request.urlopen(urllib.request.Request(adresse, headers=KENNUNG), timeout=60) as antwort:
                ergebnis = json.load(antwort)
            break
        except urllib.error.HTTPError as fehler:
            if fehler.code in (429, 500, 502, 503, 504) and versuch < 39:
                time.sleep(max(1.5, float(fehler.headers.get('Retry-After') or 0)))  # MusicBrainz ist oft ausgelastet
                continue
            ergebnis = fehler.code
            break
    if not (isinstance(ergebnis, int) and ergebnis >= 429):
        gemerkt[adresse] = ergebnis
        if len(gemerkt) % 5 == 0:
            sichere()
    return ergebnis


def schlicht(text):
    text = unicodedata.normalize('NFKD', text.lower().replace('ß', 'ss').replace('&', 'and'))
    return re.sub(r'[^a-z0-9]', '', text)


def aehnlich(a, b):
    a, b = schlicht(a), schlicht(b)
    return bool(a and b) and (a in b or b in a)


def lies_wunschliste():
    for zeile in (ORDNER / 'werkzeug' / 'wunschliste.txt').read_text().splitlines():
        if zeile.strip() and not zeile.startswith('#'):
            titel, interpret, jahr, art, sprache, *video = [t.strip() for t in zeile.split('|')]
            yield titel, interpret, int(jahr), art, sprache, video


def wikidata(titel):
    """Alle Einträge zu den Titeln: [(Titel, Interpret, Jahr oder None, Kennung)]."""
    treffer = []
    for i in range(0, len(titel), 40):
        werte = ' '.join(f'{json.dumps(t, ensure_ascii=False)}@{s}' for t in titel[i:i + 40] for s in ('en', 'de', 'mul'))
        frage = f'''SELECT ?t ?pl ?y (MIN(YEAR(?d)) AS ?jahr) WHERE {{
          VALUES ?t {{ {werte} }} ?item rdfs:label ?t; wdt:P1651 ?y; wdt:P175 ?p.
          ?p rdfs:label ?pl. FILTER(LANG(?pl) IN ("en","de","mul"))
          OPTIONAL {{ ?item wdt:P577 ?d }} }} GROUP BY ?t ?pl ?y'''
        antwort = hole('https://query.wikidata.org/sparql?' + urllib.parse.urlencode({'query': frage, 'format': 'json'}))
        for b in antwort['results']['bindings']:
            treffer.append((b['t']['value'], b['pl']['value'], int(b['jahr']['value']) if 'jahr' in b else None, b['y']['value']))
        time.sleep(1)
    return treffer


def sauber(text):
    return re.sub(r'(["\\])', r'\\\1', text)


def singles(wunsch, je=12):
    """Erscheinungsjahre der Singles laut MusicBrainz, mehrere Songs je Anfrage: {(Titel, Interpret): Jahr}."""
    jahre = {}
    for i in range(0, len(wunsch), je):
        teil = wunsch[i:i + je]
        frage = ' OR '.join(f'(releasegroup:"{sauber(w[0])}" AND artist:"{sauber(w[1])}" AND primarytype:single)' for w in teil)
        adresse = 'https://musicbrainz.org/ws/2/release-group?' + urllib.parse.urlencode({'query': frage, 'fmt': 'json', 'limit': 100})
        neu = adresse not in gemerkt
        antwort = hole(adresse)
        if neu:
            time.sleep(1.1)
        if isinstance(antwort, int):
            continue
        for g in antwort['release-groups']:
            datum = g.get('first-release-date', '')[:4]
            for w in teil:
                if datum.isdigit() and schlicht(g['title']).startswith(schlicht(w[0])) \
                        and any(aehnlich(k['name'], w[1]) for k in g.get('artist-credit', []) if 'name' in k):
                    jahre[w[:2]] = min(int(datum), jahre.get(w[:2], 9999))
    return jahre


def musicbrainz(titel, interpret):
    """Frühestes Jahr, das MusicBrainz für diese Aufnahme kennt."""
    frage = f'recording:"{sauber(titel)}" AND artist:"{sauber(interpret)}"'
    adresse = 'https://musicbrainz.org/ws/2/recording?' + urllib.parse.urlencode({'query': frage, 'fmt': 'json', 'limit': 100})
    neu = adresse not in gemerkt
    antwort = hole(adresse)
    if neu:
        time.sleep(1.1)
    if isinstance(antwort, int):
        return None
    jahre = [int(a['first-release-date'][:4]) for a in antwort['recordings']
             if a.get('first-release-date') and schlicht(a['title']).startswith(schlicht(titel))
             and any(aehnlich(k['name'], interpret) for k in a.get('artist-credit', []) if 'name' in k)]
    return min(jahre, default=None)


def video_passt(kennung, titel, interpret):
    """None, wenn das Video einbettbar ist und zum Song passt, sonst der Grund."""
    if kennung in GESPERRT:
        return 'spielt in Deutschland nicht'
    antwort = hole('https://www.youtube.com/oembed?' + urllib.parse.urlencode({'format': 'json', 'url': f'https://www.youtube.com/watch?v={kennung}'}))
    if isinstance(antwort, int):
        return {401: 'Einbetten gesperrt', 403: 'Einbetten gesperrt'}.get(antwort, f'nicht abrufbar ({antwort})')
    if not aehnlich(titel, antwort['title']):
        return f'anderes Video: {antwort["title"]}'
    if not (aehnlich(interpret, antwort['title']) or aehnlich(interpret, antwort['author_name'])):
        return f'anderer Kanal: {antwort["author_name"]}'
    return None


def main():
    wunsch = list(lies_wunschliste())
    eintraege = wikidata([w[0] for w in wunsch])
    mit_video = {e[0] for e in eintraege}
    single = singles([w for w in wunsch if w[0] in mit_video] + [w for w in wunsch if w[0] not in mit_video and w[5]])
    songs, weg = [], []
    for titel, interpret, jahr, art, sprache, video in wunsch:
        passend = [e for e in eintraege if e[0] == titel and aehnlich(e[1], interpret)]
        kennungen = list(dict.fromkeys(video + [e[3] for e in passend]))
        name = f'{titel} – {interpret}'
        if not kennungen:
            weg.append(f'{name}: keine Video-Kennung')
            continue
        wd = min((e[2] for e in passend if e[2]), default=None)
        mb = single.get((titel, interpret))
        if mb != jahr and wd in (None, jahr):  # keine Single oder erst später ausgekoppelt: Aufnahmen einzeln prüfen
            mb = musicbrainz(titel, interpret)
        if mb != jahr or (wd and wd != jahr):
            weg.append(f'{name}: Jahr strittig (Liste {jahr}, Wikidata {wd}, MusicBrainz {mb})')
            continue
        gruende = []
        for kennung in kennungen:
            grund = video_passt(kennung, titel, interpret)
            if not grund:
                songs.append({'id': kennung, 'titel': titel, 'interpret': interpret, 'jahr': jahr, 'art': art, **({'deutsch': True} if sprache == 'de' else {})})
                break
            gruende.append(f'{kennung} {grund}')
        else:
            weg.append(f'{name}: {"; ".join(gruende)}')
    sichere()
    ziel = ORDNER / 'daten' / 'startliste.json'
    ziel.parent.mkdir(exist_ok=True)
    ziel.write_text(json.dumps({'name': 'Top-Hits', 'songs': songs}, ensure_ascii=False, indent=1) + '\n')
    print(f'{len(songs)} Songs übernommen, {len(weg)} weggelassen')
    zehner = [s['jahr'] // 10 * 10 for s in songs]
    print({z: zehner.count(z) for z in sorted(set(zehner))})
    arten = [s['art'] for s in songs]
    print({a: arten.count(a) for a in sorted(set(arten))}, 'deutsch:', sum('deutsch' in s for s in songs))
    print('\n'.join(weg))


if __name__ == '__main__':
    main()
