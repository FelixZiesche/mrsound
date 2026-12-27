// Kleine Bausteine, die mehrere Seiten brauchen.
const TEAM = { blau: 'Team Blau', rot: 'Team Rot', gelb: 'Team Gelb', gruen: 'Team Grün', lila: 'Team Lila', orange: 'Team Orange',
  tuerkis: 'Team Türkis', pink: 'Team Pink', limette: 'Team Limette', grau: 'Team Grau' };

/** Name ohne eigene Eingabe: blau ergibt „Team Blau“, blau2 ergibt „Team Blau 2“. */
export const farbName = kennung => {
  const [, farbe, nr] = /^(\D+)(\d*)$/.exec(kennung);
  return nr ? `${TEAM[farbe]} ${nr}` : TEAM[farbe];
};

const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text ?? '').replace(/[&<>"']/g, z => ZEICHEN[z]);

/** Eigener Name oder die Farbe, fertig für die Ausgabe als HTML. namen: {blau: 'Die Checker'} */
export const teamName = (farbe, namen) => esc(namen?.[farbe]?.replace(/\s+/g, ' ').trim() || farbName(farbe));

// Der Schnurrbart von Mr.Sound besteht aus Pegelbalken: [Abstand zur Mitte, oben, Höhe]
const BALKEN = [[5, 13, 15], [15, 8, 27], [25, 7, 30], [35, 11, 24], [45, 14, 16], [55, 10, 11], [65, 3, 9]];
export const bart = () => `<svg class="bart" viewBox="-72 0 144 40" aria-hidden="true">${
  BALKEN.flatMap(([x, y, h]) => [x, -x].map(m => `<rect x="${m - 4}" y="${y}" width="8" height="${h}" rx="4"/>`)).join('')}</svg>`;

/** Färbt die Statusleiste des Handys passend zum oberen Rand der Seite. */
export function faerbeLeiste(dunkel = false) {
  const farbe = dunkel ? '#0c2032' : getComputedStyle(document.body).getPropertyValue('--hell').trim();
  document.querySelector('meta[name=theme-color]').content = farbe;
}

let klang = null;
export function bereiteTonVor() { // nur aus einem Antippen heraus erlaubt
  try { klang ??= new AudioContext(); klang.resume(); } catch { /* dann eben ohne Signalton */ }
}

export function ton(hoehen) {
  if (!klang) return;
  hoehen.forEach((hoehe, i) => {
    const o = klang.createOscillator(), g = klang.createGain(), t = klang.currentTime + i * 0.22;
    o.frequency.value = hoehe;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(klang.destination);
    o.start(t); o.stop(t + 0.2);
  });
}

export const lies = (schluessel, sonst = null) => {
  try { return JSON.parse(localStorage.getItem(schluessel)) ?? sonst; } catch { return sonst; }
};
export const merke = (schluessel, wert) => {
  try { wert === null ? localStorage.removeItem(schluessel) : localStorage.setItem(schluessel, JSON.stringify(wert)); }
  catch { /* Speicher gesperrt: Das Spiel läuft weiter, übersteht aber kein Neuladen */ }
};

export function meldeAppAn() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
