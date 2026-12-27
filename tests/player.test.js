import { pruefe, gleich } from './pruefen.js';
import { bereiteVor, spieleAb } from '../js/player.js';

// Nachgebauter YouTube-Player: merkt sich alle Befehle, Ereignisse löst der Test selbst aus.
const befehle = [];
let gebaut = 0, melde = null;
const merke = was => (...werte) => befehle.push([was, ...werte]);
window.YT = {
  PlayerState: { PLAYING: 1, CUED: 5 },
  Player: class {
    constructor(stelle, { videoId, events }) {
      gebaut++;
      befehle.push(['neu', videoId]);
      const rahmen = document.createElement('iframe');
      stelle.replaceWith(rahmen);
      melde = { bereit: () => events.onReady({ target: this }), zustand: data => events.onStateChange({ data, target: this }), fehler: data => events.onError({ data }) };
      Object.assign(this, { playVideo: merke('spiele'), stopVideo: merke('stopp'), cueVideoById: merke('vormerken'), loadVideoById: merke('laden') });
    }
  },
};
const kurz = () => new Promise(f => setTimeout(f, 5));
const buehne = () => document.querySelector('#buehne');
const seit = n => befehle.slice(n);

pruefe('Player: wird unsichtbar vorbereitet und startet beim Umdrehen sofort, ohne neu zu laden', async () => {
  bereiteVor('aaaaaaaaaaa');
  await kurz(); melde.bereit();
  gleich([gebaut, buehne().hidden, befehle], [1, true, [['neu', 'aaaaaaaaaaa']]]);
  const n = befehle.length, lauf = [];
  const p = spieleAb('aaaaaaaaaaa', { bereit: () => lauf.push('bereit'), laeuft: () => lauf.push('läuft') });
  await kurz(); melde.zustand(1);
  gleich([gebaut, buehne().hidden, seit(n), lauf], [1, false, [['spiele']], ['bereit', 'läuft']]);
  p.entferne();
  gleich(buehne().hidden, true); // sofort, der Titel steht im Player
  await kurz();
  gleich(befehle.at(-1), ['stopp']);
});

pruefe('Player: der nächste Song wird im selben Player vorgemerkt, derselbe nur einmal', async () => {
  const n = befehle.length;
  bereiteVor('bbbbbbbbbbb'); bereiteVor('bbbbbbbbbbb');
  await kurz();
  gleich([gebaut, buehne().hidden, seit(n)], [1, true, [['vormerken', 'bbbbbbbbbbb']]]);
});

pruefe('Player: ohne Vorbereitung lädt er den Song direkt, nochmal Hören startet von vorn', async () => {
  let n = befehle.length;
  const p = spieleAb('ccccccccccc'); await kurz();
  gleich(seit(n), [['laden', 'ccccccccccc']]);
  p.entferne(); n = befehle.length;
  spieleAb('ccccccccccc').entferne(); await kurz();
  gleich(seit(n).filter(b => b[0] === 'spiele' || b[0] === 'laden'), []); // vor dem Start schon wieder beendet
  n = befehle.length;
  const q = spieleAb('ccccccccccc'); await kurz();
  gleich(seit(n), [['laden', 'ccccccccccc']]);
  q.entferne();
});

pruefe('Player: ein gesperrtes Video fällt schon beim Vorbereiten auf, Meldungen alter Songs zählen nicht', async () => {
  const lauf = [];
  bereiteVor('ddddddddddd', { gesperrt: () => lauf.push('d') });
  await kurz(); melde.fehler(150);
  gleich(lauf, ['d']);
  // Ein vorgemerkter Song, dessen Sperre schon bekannt ist, meldet sich beim Start sofort
  spieleAb('ddddddddddd', { gesperrt: () => lauf.push('Start') }).entferne();
  await kurz();
  const p = spieleAb('ddddddddddd', { gesperrt: () => lauf.push('Start') }); await kurz();
  gleich(lauf, ['d', 'Start']);
  p.entferne();
  bereiteVor('eeeeeeeeeee', { gesperrt: () => lauf.push('e') });
  await kurz(); melde.zustand(5);
  gleich(lauf, ['d', 'Start']);
});
