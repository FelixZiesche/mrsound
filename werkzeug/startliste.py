#!/usr/bin/env python3
"""Baut daten/startliste.json aus werkzeug/wunschliste.txt.

Aufruf:  python3 werkzeug/startliste.py [Zwischenspeicher.json]

Ein Song kommt nur in die Liste, wenn
- sein Jahr stimmt: Von Wikidata, MusicBrainz, deutscher und englischer Wikipedia nennen es mindestens drei,
  oder zwei und keine Quelle widerspricht. Steht statt des Wikidata-Eintrags ein Strich, ist das Jahr von Hand geprüft,
- noembed.com das Video kennt, es zum Song passt und nicht in werkzeug/gesperrt.txt steht.
Alles andere wird mit Grund ausgegeben und weggelassen.
Die Reihenfolge bleibt: Bekanntere Songs stehen in der Wunschliste weiter oben, „Top-Songs je Jahrzehnt“ zählt danach.
"""
import json
import re
import socket
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

ORDNER = Path(__file__).resolve().parent.parent
KENNUNG = {'User-Agent': 'song-year-check/0.1 (Python urllib)'}
SPEICHER = Path(sys.argv[1]) if len(sys.argv) > 1 else None
GESPERRT = {z for z in (ORDNER / 'werkzeug' / 'gesperrt.txt').read_text().split('\n') if z and z[0] != '#'}
gemerkt = json.loads(SPEICHER.read_text()) if SPEICHER and SPEICHER.exists() else {}

# IPv4 zuerst: Python probiert die Adressen nacheinander und hängt minutenlang, wenn IPv6 im Netz nicht geht.
_alle_adressen = socket.getaddrinfo
socket.getaddrinfo = lambda *a, **k: sorted(_alle_adressen(*a, **k), key=lambda adresse: adresse[0] != socket.AF_INET)


def sichere():
    if SPEICHER:
        SPEICHER.write_text(json.dumps(gemerkt, ensure_ascii=False))


def hole(adresse, **werte):
    """JSON holen. Bei 4xx kommt der Statuscode zurück, bei Überlastung wartet die Funktion wie verlangt."""
    adresse = f'{adresse}?{urllib.parse.urlencode(werte)}'
    for versuch in range(40):
        try:
            with urllib.request.urlopen(urllib.request.Request(adresse, headers=KENNUNG), timeout=60) as antwort:
                return json.load(antwort)
        except urllib.error.HTTPError as fehler:
            if fehler.code not in (429, 500, 502, 503, 504):
                return fehler.code
            time.sleep(1 + max(1, float(fehler.headers.get('Retry-After') or 0)))
        except OSError:  # Verbindung abgebrochen oder Zeit abgelaufen
            time.sleep(5)
    raise SystemExit(f'Keine Antwort: {adresse[:120]}')


def fehlende(art, schluessel):
    """Der Vorrat einer Art und die Schlüssel, die darin noch fehlen."""
    vorrat = gemerkt.setdefault(art, {})
    return vorrat, [s for s in dict.fromkeys(schluessel) if s not in vorrat]


def schlicht(text):
    text = unicodedata.normalize('NFKD', text.lower().replace('ß', 'ss').replace('&', 'and'))
    return re.sub(r'(?<=[aou])e|[^a-z0-9]', '', text) # König = Koenig


def aehnlich(a, b):
    a, b = (schlicht(re.sub(r'^the ', '', x, flags=re.I)) for x in (a, b))
    return bool(a and b) and (a in b or b in a)


def lies_wunschliste():
    for zeile in (ORDNER / 'werkzeug' / 'wunschliste.txt').read_text().splitlines():
        if zeile.strip() and not zeile.startswith('#'):
            titel, interpret, jahr, art, sprache, video, eintrag = [t.strip() for t in zeile.split(' | ')]
            yield titel, interpret, int(jahr), art, sprache, video, eintrag


def wikidata(eintraege):
    """{Eintrag: {jahr, mb: [Kennungen], de: Artikel, en: Artikel}}"""
    vorrat, offen = fehlende('wikidata', eintraege)
    for i in range(0, len(offen), 150):
        frage = f'''SELECT ?e (MIN(YEAR(?d)) AS ?jahr) (GROUP_CONCAT(DISTINCT ?m) AS ?mb) (SAMPLE(?dt) AS ?de) (SAMPLE(?et) AS ?en) WHERE {{
          VALUES ?e {{ {' '.join('wd:' + e for e in offen[i:i + 150])} }}
          OPTIONAL {{ ?e wdt:P577 ?d }} OPTIONAL {{ ?e wdt:P436 ?m }}
          OPTIONAL {{ ?da schema:about ?e; schema:isPartOf <https://de.wikipedia.org/>; schema:name ?dt }}
          OPTIONAL {{ ?ea schema:about ?e; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?et }} }} GROUP BY ?e'''
        for b in hole('https://query.wikidata.org/sparql', query=frage, format='json')['results']['bindings']:
            wert = {k: v['value'] for k, v in b.items()}
            vorrat[wert['e'].rsplit('/', 1)[1]] = {'jahr': int(wert['jahr']) if wert.get('jahr') else None,
                                                   'mb': wert.get('mb', '').split(), 'de': wert.get('de'), 'en': wert.get('en')}
        time.sleep(1)
    return vorrat


def infoboxen(sprache, artikel):
    """{Artikel: Text der Zeile „Veröffentlichung“ in der Infobox}"""
    vorrat, offen = fehlende(sprache, artikel)
    zeile = r'\|\s*(?:Veröffentlichung|VÖ|Erscheinungsdatum|Jahr|released|published)\s*=\s*(.*?)(?=\n\s*\||\n\}\})'
    for i in range(0, len(offen), 50):
        antwort = hole(f'https://{sprache}.wikipedia.org/w/api.php', action='query', format='json', formatversion=2, prop='revisions',
                       rvprop='content', rvslots='main', rvsection=0, titles='|'.join(offen[i:i + 50]))
        for seite in antwort['query']['pages']:
            text = seite['revisions'][0]['slots']['main']['content'] if seite.get('revisions') else ''
            fund = re.search(zeile, text, re.S | re.I)
            vorrat[seite['title']] = fund.group(1)[:200] if fund else ''
        sichere()
        time.sleep(3)
    return vorrat


def musicbrainz(kennungen):
    """{Kennung der Single: Jahr der ersten Veröffentlichung oder ''}, eine Anfrage je Sekunde"""
    vorrat, offen = fehlende('mb', kennungen)
    for i, kennung in enumerate(offen):
        antwort = hole(f'https://musicbrainz.org/ws/2/release-group/{kennung}', fmt='json')
        vorrat[kennung] = (antwort.get('first-release-date') or '')[:4] if isinstance(antwort, dict) else ''
        if i % 20 == 0:
            sichere()
        time.sleep(1.1)
    return vorrat


def videos(kennungen):
    """{Video-Kennung: {title, author_name} oder {error}}"""
    vorrat, offen = fehlende('video', kennungen)
    for i, kennung in enumerate(offen):
        antwort = hole('https://noembed.com/embed', url=f'https://www.youtube.com/watch?v={kennung}')
        vorrat[kennung] = {k: antwort.get(k) for k in ('title', 'author_name', 'error')} if isinstance(antwort, dict) else {'error': antwort}
        if i % 20 == 0:
            sichere()
        time.sleep(.4)
    return vorrat


def stimmen(eintrag, wd, mb, boxen):
    """Welche Quelle nennt welches Jahr?"""
    daten, aus = wd.get(eintrag, {}), {}
    if daten.get('jahr'):
        aus['Wikidata'] = daten['jahr']
    singles = [int(mb[m]) for m in daten.get('mb', [])[:2] if mb.get(m)]
    if singles:
        aus['MusicBrainz'] = min(singles)
    for sprache, box in boxen.items():
        jahre = re.findall(r'(?<!\d)((?:19|20)\d\d)(?!\d)', box.get(daten.get(sprache), ''))
        if jahre:
            aus[f'Wikipedia {sprache}'] = int(min(jahre))
    return aus


def jahr_stimmt(jahr, quellen):
    dafuer = sum(j == jahr for j in quellen.values())
    return dafuer >= 3 or (dafuer == 2 and len(quellen) == 2)


def video_passt(kennung, titel, interpret, video):
    """None, wenn das Video zum Song passt, sonst der Grund."""
    if kennung in GESPERRT:
        return 'spielt in Deutschland nicht'
    if not video.get('title'):
        return f'nicht abrufbar ({video.get("error")})'
    if not aehnlich(titel, video['title']):
        return f'anderes Video: {video["title"]}'
    if not any(aehnlich(name, video[feld] or '') for name in [interpret, *re.split(r' & |, ', interpret)] for feld in ('title', 'author_name')):
        return f'anderer Kanal: {video["author_name"]}'
    return None


def main():
    wunsch = list(lies_wunschliste())
    wd = wikidata([w[6] for w in wunsch if w[6] != '-'])
    genutzt = [wd[w[6]] for w in wunsch if w[6] in wd]
    boxen = {s: infoboxen(s, [e[s] for e in genutzt if e[s]]) for s in ('de', 'en')}
    # MusicBrainz antwortet langsam und wird deshalb nur gefragt, wenn sich die anderen drei nicht einig sind
    strittig = [wd[w[6]] for w in wunsch if w[6] in wd and not jahr_stimmt(w[2], stimmen(w[6], wd, {}, boxen))]
    mb = musicbrainz([m for e in strittig for m in e['mb'][:2]])
    video = videos([w[5] for w in wunsch if w[5] not in GESPERRT])
    sichere()
    songs, weg = [], []
    for titel, interpret, jahr, art, sprache, kennung, eintrag in wunsch:
        grund = video_passt(kennung, titel, interpret, video.get(kennung, {}))
        quellen = stimmen(eintrag, wd, mb, boxen)
        if not grund and eintrag != '-' and not jahr_stimmt(jahr, quellen):
            grund = f'Jahr strittig (Liste {jahr}, {quellen})'
        if grund:
            weg.append(f'{titel} – {interpret}: {grund}')
        else:
            songs.append({'id': kennung, 'titel': titel, 'interpret': interpret, 'jahr': jahr, 'art': art, **({'deutsch': True} if sprache == 'de' else {})})
    ziel = ORDNER / 'daten' / 'startliste.json'
    ziel.parent.mkdir(exist_ok=True)
    zeilen = ',\n'.join('  ' + json.dumps(s, ensure_ascii=False) for s in songs)
    ziel.write_text(f'{{ "name": "Top-Hits", "songs": [\n{zeilen}\n] }}\n')
    print(f'{len(songs)} Songs übernommen, {len(weg)} weggelassen')
    print(dict(sorted(Counter(s['jahr'] // 10 * 10 for s in songs).items())))
    print(dict(Counter(s['art'] for s in songs)), 'deutsch:', sum('deutsch' in s for s in songs))
    print('\n'.join(weg))


if __name__ == '__main__':
    main()
