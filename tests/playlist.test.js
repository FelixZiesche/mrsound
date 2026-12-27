import { pruefe, gleich, wirft } from './pruefen.js';
import { alleNacheinander, leseKennungen, leseLink, sucheJahre, trenne } from '../js/playlist.js';
import { zeigeEigene } from '../js/eigene.js';

pruefe('Playlist-Link: aus der Adresse, aus geteiltem Text und als bloße Kennung', () => {
  const L = 'PLabcdefghijklmnopqrstuv_-123456789';
  for (const text of [`https://music.youtube.com/playlist?list=${L}&si=x`, `https://www.youtube.com/watch?v=aaaaaaaaaaa&list=${L}`,
    `Hör mal rein: https://music.youtube.com/playlist?list=${L}`, `youtube.com/playlist?list=${L}`, `https://youtube.com/playlist?list=VL${L}`, L]) gleich(leseLink(text), { liste: L });
  gleich(leseLink('https://music.youtube.com/playlist?list=OLAK5uy_abcdefghijklmnopqrstuv'), { liste: 'OLAK5uy_abcdefghijklmnopqrstuv' });
});

pruefe('Playlist-Link: einzelner Song, Radiosender, private Listen und Fremdes', () => {
  gleich(leseLink('https://music.youtube.com/watch?v=aaaaaaaaaaa&si=y'), { video: 'aaaaaaaaaaa' });
  gleich(leseLink('https://youtu.be/aaaaaaaaaaa?si=y'), { video: 'aaaaaaaaaaa' });
  gleich(leseLink('https://music.youtube.com/watch?v=aaaaaaaaaaa&list=RDAMVMaaaaaaaaaaa'), { video: 'aaaaaaaaaaa' });
  wirft(() => leseLink('https://music.youtube.com/playlist?list=LM'), /privat/);
  gleich([leseLink('https://example.org/playlist?list=PLabcdefghijklmnop'), leseLink('Hallo'), leseLink('')], [null, null, null]);
});

pruefe('Titel trennen: übliche Schreibweisen bei YouTube und YouTube Music', () => {
  const t = (titel, kanal) => { const e = trenne(titel, kanal); return [e.interpret, e.titel]; };
  gleich(t('Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley'), ['Rick Astley', 'Never Gonna Give You Up']);
  gleich(t('Bohemian Rhapsody (Remastered 2011)', 'Queen - Topic'), ['Queen', 'Bohemian Rhapsody']);
  gleich(t('Billie Jean', 'Michael Jackson - Topic'), ['Michael Jackson', 'Billie Jean']);
  gleich(t('Hips Don\'t Lie (Official 4K Video) ft. Wyclef Jean', 'shakiraVEVO'), ['shakira', 'Hips Don\'t Lie']);
  gleich(t('Mark Forster – Au Revoir (Videoclip) ft. Sido', 'MarkForsterVEVO'), ['Mark Forster', 'Au Revoir']);
  gleich(t('(I Can\'t Get No) Satisfaction (Mono)', 'The Rolling Stones - Topic'), ['The Rolling Stones', '(I Can\'t Get No) Satisfaction (Mono)']);
  gleich(t('Major Tom (völlig losgelöst) - Peter Schilling', 'Peter Schilling'), ['Peter Schilling', 'Major Tom (völlig losgelöst)']);
  gleich(t("The Rembrandts- I'll be there for you", 'irgendwer'), ['The Rembrandts', "I'll be there for you"]);
  gleich(t('99 Luftballons', 'NenaVEVO'), ['Nena', '99 Luftballons']);
  gleich(t('Thriller', 'MichaelJacksonVEVO'), ['Michael Jackson', 'Thriller']);
  gleich(t('AC/DC - Highway to Hell (Live At River Plate, December 2009)', 'acdcVEVO'), ['AC/DC', 'Highway to Hell']);
});

const bis = async bedingung => { for (let i = 0; i < 100 && !bedingung(); i++) await new Promise(f => setTimeout(f, 50)); };
const mbTreffer = (title, name, jahr) => ({ title, 'artist-credit': [{ name }], 'first-release-date': jahr });

async function mitFetch(antworten, tu) {
  const echt = window.fetch, fragen = [];
  window.fetch = async (adresse, wahl) => {
    const art = new URL(adresse).pathname.split('/').at(-1);
    fragen.push(art);
    const inhalt = antworten[art]?.(wahl?.body?.get('query'));
    return inhalt ? new Response(JSON.stringify(inhalt)) : new Response('{}', { status: 503 });
  };
  try { await tu(fragen); } finally { window.fetch = echt; }
}

pruefe('Jahre: eigene Liste, dann Wikidata, dann MusicBrainz nur für den Rest', async () => {
  const songs = [{ titel: 'Hey Jude', interpret: 'Beatles' }, { titel: 'BIRDS OF A FEATHER', interpret: 'Billie Eilish' }, { titel: 'Africa (Live)', interpret: 'Toto' },
    { titel: 'Echoes', interpret: 'Pink Floyd' }, { titel: 'Rosanna', interpret: 'Toto' }, { titel: 'Unbekannt', interpret: 'Niemand' }];
  const wd = (n, name, jahr) => ({ n: { value: String(n) }, name: { value: name }, jahr: { value: String(jahr) } });
  let frage = '';
  await mitFetch({
    sparql: q => { frage = q; return { results: { bindings: [wd(0, 'Billie Eilish', 2024), wd(0, 'Jemand anders', 1970), wd(1, 'Weezer', 2018)] } }; },
    'release-group': () => ({ 'release-groups': [mbTreffer('Africa', 'Toto', '1982-05'), mbTreffer('Africa', 'Weezer', '1960'), mbTreffer('Echoes', 'Pink Floyd', '2025'), mbTreffer('Rosanna', 'Toto', '')] }),
    recording: () => ({ recordings: [mbTreffer('Rosanna (live)', 'Toto', '1993'), mbTreffer('Rosanna', 'Toto', '1982-04'), mbTreffer('Africa', 'Toto', '1981'), mbTreffer('Echoes', 'Pink Floyd', '1971')] }),
  }, async fragen => {
    const jahre = {}, verlauf = [];
    const alles = await sucheJahre(songs, { bekannt: [{ id: 'x', titel: 'Hey Jude', interpret: 'The Beatles', jahr: 1968 }], gefunden: (s, j) => { jahre[s.titel] = j; verlauf.push(j); } });
    gleich([jahre, verlauf], [{ 'Hey Jude': 1968, 'BIRDS OF A FEATHER': 2024, 'Africa (Live)': 1982, Echoes: 1971, Rosanna: 1982 }, [1968, 2024, 1982, 2025, 1982, 1971]]);
    gleich(fragen, ['sparql', 'release-group', 'recording', 'recording', 'recording', 'recording']);
    gleich(alles, true);
  });
  for (const teil of ['"Birds of a Feather"@en', '"BIRDS OF A FEATHER"@de', '"Africa"@en']) if (!frage.includes(teil)) throw new Error(`fehlt in der Frage: ${teil}`);
});

pruefe('Jahre: Ist MusicBrainz überlastet, hört die Suche bald auf und meldet es', async () => {
  const songs = ['A1', 'B2', 'C3', 'D4', 'E5'].map(titel => ({ titel, interpret: 'Band' }));
  await mitFetch({ sparql: () => ({ results: { bindings: [] } }) }, async fragen => {
    gleich(await sucheJahre(songs, { gefunden() {}, pause: 1 }), false);
    if (fragen.length > 10) throw new Error(`${fragen.length} Anfragen`);
  });
});

pruefe('Viele Anfragen: höchstens fünf gleichzeitig, die Reihenfolge bleibt', async () => {
  let offen = 0, hoechstens = 0;
  const aus = await alleNacheinander([...Array(12).keys()], async i => {
    hoechstens = Math.max(hoechstens, ++offen);
    await new Promise(f => setTimeout(f, (12 - i) % 4));
    offen--;
    return i * 2;
  });
  gleich([aus, hoechstens], [[...Array(12).keys()].map(i => i * 2), 5]);
});

pruefe('Ein geteilter Link, der nicht geht, zeigt den Grund statt einer leeren Seite', () => {
  for (const [geteilt, grund] of [['https://music.youtube.com/playlist?list=LM', /immer privat/], ['nur Text', /kein Link/]]) {
    const app = document.createElement('div');
    zeigeEigene(app, () => {}, { geteilt });
    if (!grund.test(app.querySelector('.hinweis')?.textContent)) throw new Error(`Hinweis fehlt: ${app.innerHTML.slice(0, 80)}`);
    if (!app.querySelector('[name=link]')) throw new Error('Formular fehlt');
  }
});

pruefe('Fällt ein Titel aus, fehlt nur dieser Song', async () => {
  const echt = window.fetch;
  window.fetch = async adresse => {
    if (!adresse.includes('noembed')) return new Response('{"results":{"bindings":[]}}');
    if (adresse.includes('bbbbbbbbbbb')) throw new TypeError('Netz weg');
    return new Response(JSON.stringify({ title: 'Toto - Africa', author_name: 'Toto' }));
  };
  const app = document.createElement('div');
  try {
    zeigeEigene(app, () => {}, { geteilt: 'https://youtu.be/bbbbbbbbbbb' });
    await bis(() => app.querySelector('.hinweis'));
    gleich(/gerade nicht lesen/.test(app.querySelector('.hinweis').textContent), true);
    zeigeEigene(app, () => {}, { bekannt: [{ id: 'aaaaaaaaaaa', titel: 'Africa', interpret: 'Toto', jahr: 1982 }], geteilt: 'https://youtu.be/aaaaaaaaaaa' });
    await bis(() => /bereit/.test(app.querySelector('[role=status]')?.textContent));
    gleich([...app.querySelectorAll('.songzeile input')].map(i => i.value), ['Africa', 'Toto', '1982']);
  } finally { window.fetch = echt; }
});

pruefe('Playlist: Sind die ersten Songs gesperrt, wird ab dem nächsten gelesen', async () => {
  const echt = window.YT.Player, ab = [];
  window.YT.Player = class { // YouTube gibt die Liste erst heraus, wenn der Song an der gewählten Stelle geht
    constructor(stelle, { events }) { this.events = events; setTimeout(() => { events.onReady({ target: this }); events.onError({ data: 150 }); }, 5); }
    cuePlaylist({ index = 0 }) { ab.push(index); setTimeout(() => (index < 2 ? this.events.onError({ data: 150 }) : (this.liste = ['a', 'b', 'c', 'b'])), 5); }
    getPlaylist() { return this.liste ?? null; }
    destroy() {}
  };
  try { gleich(await leseKennungen('PLx'), ['a', 'b', 'c']); } finally { window.YT.Player = echt; }
  if (ab.length > 5) throw new Error(`${ab.length} Versuche`);
});
