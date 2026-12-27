import { pruefe, gleich, wirft } from './pruefen.js';
import { qrMatrix } from '../js/qr.js';
import { verpacke, entpacke, naechsteSongs, MAX_KLASSE } from '../js/uebergabe.js';

const zeile = (m, y, von, bis) => m[y].slice(von, bis).map(Number).join('');

pruefe('QR: Größe wächst mit dem Text, zu lange Texte werden abgelehnt', () => {
  gleich([17, 18, 858, 859, 1732].map(n => (qrMatrix('a'.repeat(n)).length - 17) / 4), [1, 2, 20, 21, 30]);
  wirft(() => qrMatrix('a'.repeat(1733)), /zu lang/);
});

pruefe('QR: Suchmuster, Taktlinie und dunkles Feld sitzen richtig', () => {
  const m = qrMatrix('Jahrgang'), n = m.length;
  gleich([0, 1, 2, 6, 7].map(y => zeile(m, y, 0, 8)), ['11111110', '10000010', '10111010', '11111110', '00000000']);
  gleich(zeile(m, 6, 8, n - 8), '10101');
  gleich(m[n - 8][8], true);
});

pruefe('QR: Versionsangabe für Version 7 entspricht der Norm', () => {
  const m = qrMatrix('a'.repeat(150)), n = m.length;
  gleich(n, 45);
  let bits = '';
  for (let i = 17; i >= 0; i--) bits += Number(m[Math.floor(i / 3)][n - 11 + i % 3]);
  gleich(bits, '000111110010010100');
});

pruefe('Übergabe: Hin- und Rückweg, auch mit voller Songzahl', () => {
  const ids = Array.from({ length: MAX_KLASSE }, (_, i) => `ab-_EFGH${String(i).padStart(3, '0')}`);
  gleich(entpacke(`#${verpacke(7, ids)}`), { nummer: 7, kennungen: ids });
  gleich(qrMatrix(`https://ein-langer-name.example.org/jahrgang/abspielen.html#${verpacke(1, ids)}`).length <= 97, true);
});

pruefe('Übergabe: Unvollständiges und Fremdes wird abgelehnt', () => {
  for (const text of ['', '#', '#1.1.', '#1.1.zukurz', '#2.1.abcdefghijk', '#1.0.abcdefghijk', '#1.1.abcdefghijkl']) gleich(entpacke(text), null);
});

pruefe('Übergabe: Ein langer Stapel verteilt sich auf mehrere Codes, ohne Lücke und ohne Doppeltes', () => {
  const songs = Array.from({ length: 150 }, (_, i) => ({ id: `ab-_EFGH${String(i).padStart(3, '0')}` }));
  const lage = n => ({ nummer: n, song: songs[n - 1], stapel: songs.slice(n) }); // Stand bei Song n
  const gelesen = [];
  for (let n = 1; n <= songs.length;) {
    const { kennungen } = naechsteSongs(lage(n));
    gleich(kennungen.length <= MAX_KLASSE, true);
    gelesen.push(...kennungen);
    n = naechsteSongs(lage(n)).bis + 1;
  }
  gleich(gelesen, songs.map(s => s.id));
  gleich([1, 61, 121].map(n => naechsteSongs(lage(n)).bis), [60, 120, 150]);
});
