import { pruefe, gleich, wirft } from './pruefen.js';
import { ARTEN, filtere, videoKennung, pruefeListe, ladeListen, speichereListe, loescheListe } from '../js/listen.js';

const A = 'abcdefghijk', B = 'ABC-_678901';
const song = (id, jahr = 1999) => ({ id, titel: 'T', interpret: 'I', jahr });

pruefe('Kennung aus allen üblichen Linkformen', () => {
  for (const link of [
    A, ` ${A} `,
    `https://www.youtube.com/watch?v=${A}`,
    `https://www.youtube.com/watch?list=PL123&v=${A}&t=30s`,
    `https://music.youtube.com/watch?v=${A}&list=RDAMVM${A}`,
    `https://m.youtube.com/watch?v=${A}`,
    `https://youtu.be/${A}?si=xyz`,
    `youtu.be/${A}`,
    `https://www.youtube.com/shorts/${A}`,
    `https://www.youtube.com/embed/${A}`,
  ]) gleich(videoKennung(link), A);
  gleich(videoKennung(`https://youtu.be/${B}`), B);
});

pruefe('Fremde Adressen und Unsinn ergeben keine Kennung', () => {
  for (const text of ['', null, undefined, 'hallo', `https://example.org/watch?v=${A}`,
    `https://youtube.com.example.org/watch?v=${A}`, 'https://www.youtube.com/playlist?list=PL123',
    'https://open.spotify.com/track/abc', 'https://youtu.be/zukurz']) gleich(videoKennung(text), null);
});

pruefe('Liste: Links werden zu Kennungen, Jahreszahlen als Text sind erlaubt', () => {
  gleich(pruefeListe({ name: ' Party ', songs: [{ id: `https://youtu.be/${A}`, titel: ' T ', interpret: 'I', jahr: '1999' }] }),
    { name: 'Party', songs: [song(A)] });
});

pruefe('Liste: fehlende Songs, falsches Jahr, doppelte Videos und fehlende Angaben werden abgelehnt', () => {
  wirft(() => pruefeListe(null), /Namen/);
  wirft(() => pruefeListe({ name: 'x' }), /keine Songs/);
  wirft(() => pruefeListe({ name: 'x', songs: [song(A), song(B, 'abc')] }), /Song 2.*Jahr/);
  wirft(() => pruefeListe({ name: 'x', songs: [song(A, 3000)] }), /Jahr/);
  wirft(() => pruefeListe({ name: 'x', songs: [song(A), song(A)] }), /schon in der Liste/);
  wirft(() => pruefeListe({ name: 'x', songs: [{ id: A, jahr: 1999 }] }), /Titel/);
  wirft(() => pruefeListe({ name: 'x', songs: [song('nix')] }), /YouTube-Link/);
});

pruefe('Filter: Jahrzehnt, Musikrichtung und Sprache lassen sich kombinieren', () => {
  const songs = [
    { ...song('a', 1984), art: 'pop', deutsch: true }, { ...song('b', 1989), art: 'rock' },
    { ...song('c', 1990), art: 'pop' }, song('d', 1985),
  ];
  const ids = wahl => filtere(songs, wahl).map(s => s.id).join('');
  gleich(ids(), 'abcd');
  gleich(ids({ jahrzehnte: [1980] }), 'abd');
  gleich(ids({ jahrzehnte: [1980, 1990], arten: ['pop'] }), 'ac');
  gleich(ids({ sprache: 'deutsch' }), 'a');
  gleich(ids({ arten: ['pop'], sprache: 'international' }), 'c');
});

pruefe('Filter: Top-Songs zählen je Jahrzehnt und erst nach den anderen Filtern', () => {
  const songs = [{ ...song('a', 1984), art: 'pop' }, { ...song('b', 1981), art: 'rock' }, { ...song('c', 1995), art: 'pop' }, { ...song('d', 1989), art: 'pop' }];
  const ids = wahl => filtere(songs, wahl).map(s => s.id).join('');
  gleich([1, 2, 3].map(top => ids({ top })), ['ac', 'abc', 'abcd']);
  gleich(ids({ top: 2, arten: ['pop'] }), 'acd');
});

pruefe('Speichern, ersetzen, löschen; ein fehlerhafter Import ändert nichts', () => {
  localStorage.clear();
  speichereListe({ name: 'Party', songs: [song(A)] });
  speichereListe({ name: 'Party', songs: [song(A), song(B)] });
  gleich(ladeListen().map(l => [l.name, l.songs.length]), [['Party', 2]]);
  const vorher = localStorage.getItem('mrsound-listen');
  wirft(() => speichereListe({ name: 'Party', songs: [song(A, 'abc')] }));
  gleich(localStorage.getItem('mrsound-listen'), vorher);
  loescheListe('Party');
  gleich(ladeListen(), []);
  localStorage.setItem('mrsound-listen', '{kaputt');
  gleich(ladeListen(), []);
  localStorage.clear();
});

pruefe('Die Startliste ist gültig, groß genug und in keinem Jahrzehnt einseitig', async () => {
  const { songs } = pruefeListe(await (await fetch('../daten/startliste.json')).json());
  const zehner = {}, je = {}, doppelt = new Set();
  for (const s of songs) {
    const z = Math.floor(s.jahr / 10) * 10, wer = `${z} ${s.interpret.split(/ & |, /)[0]}`, was = `${s.titel} ${s.interpret}`.toLowerCase();
    zehner[z] = (zehner[z] ?? 0) + 1;
    je[wer] = (je[wer] ?? 0) + 1;
    if (je[wer] > 3) throw new Error(`${wer} kommt zu oft vor`);
    if (!Object.hasOwn(ARTEN, s.art)) throw new Error(`${s.titel} hat keine Musikrichtung`);
    if (doppelt.has(was)) throw new Error(`${s.titel} steht doppelt drin`);
    doppelt.add(was);
  }
  for (const z of [1980, 1990, 2000, 2010]) if (filtere(songs, { jahrzehnte: [z], top: 100 }).length < 100) throw new Error(`${z}er: nur ${zehner[z]} Songs`);
  for (const z of [1960, 1970, 2020]) if (zehner[z] < 60) throw new Error(`${z}er: nur ${zehner[z]} Songs`);
  if (filtere(songs, { sprache: 'deutsch' }).length < 40) throw new Error('zu wenige deutsche Songs');
});
