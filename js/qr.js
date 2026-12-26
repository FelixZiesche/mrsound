// QR-Code nach ISO/IEC 18004: Byte-Modus, Fehlerstufe L, Versionen 1 bis 30.
const MAX_VERSION = 30;
const ECC_LAENGE = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30];
const BLOECKE = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15];

function mal(a, b) { // Produkt im Körper GF(256) mit Polynom 0x11D
  let r = 0;
  for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >>> 7) * 0x11d) ^ (((b >>> i) & 1) * a);
  return r;
}

function pruefbytes(daten, laenge) {
  const teiler = Array(laenge).fill(0);
  teiler[laenge - 1] = 1;
  for (let i = 0, wurzel = 1; i < laenge; i++, wurzel = mal(wurzel, 2)) {
    for (let j = 0; j < laenge; j++) teiler[j] = mal(teiler[j], wurzel) ^ (teiler[j + 1] ?? 0);
  }
  const rest = Array(laenge).fill(0);
  for (const b of daten) {
    const faktor = b ^ rest.shift();
    rest.push(0);
    teiler.forEach((t, i) => { rest[i] ^= mal(t, faktor); });
  }
  return rest;
}

function rohBytes(v) {
  let module = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    module -= (25 * n - 10) * n - 55;
    if (v >= 7) module -= 36;
  }
  return Math.floor(module / 8);
}

const datenBytes = v => rohBytes(v) - ECC_LAENGE[v] * BLOECKE[v];

function kodiere(text) {
  const bytes = new TextEncoder().encode(text);
  let v = 1;
  while (v <= MAX_VERSION && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > datenBytes(v) * 8) v++;
  if (v > MAX_VERSION) throw new Error('Der Text ist zu lang für einen QR-Code.');
  const bits = [];
  const haenge = (wert, n) => { for (let i = n - 1; i >= 0; i--) bits.push((wert >>> i) & 1); };
  haenge(4, 4);
  haenge(bytes.length, v < 10 ? 8 : 16);
  bytes.forEach(b => haenge(b, 8));
  const platz = datenBytes(v) * 8;
  haenge(0, Math.min(4, platz - bits.length));
  haenge(0, (8 - bits.length % 8) % 8);
  for (let fuell = 0xec; bits.length < platz; fuell ^= 0xec ^ 0x11) haenge(fuell, 8);
  const daten = [];
  for (let i = 0; i < bits.length; i += 8) daten.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const anzahl = BLOECKE[v], ecc = ECC_LAENGE[v], roh = rohBytes(v);
  const kurze = anzahl - roh % anzahl, kurz = Math.floor(roh / anzahl) - ecc;
  const bloecke = [];
  for (let i = 0, k = 0; i < anzahl; i++) {
    const teil = daten.slice(k, k += kurz + (i < kurze ? 0 : 1));
    bloecke.push({ teil, pruef: pruefbytes(teil, ecc) });
  }
  const folge = [];
  for (let i = 0; i <= kurz; i++) for (const b of bloecke) if (i < b.teil.length) folge.push(b.teil[i]);
  for (let i = 0; i < ecc; i++) for (const b of bloecke) folge.push(b.pruef[i]);
  return { v, folge };
}

const MASKEN = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
  (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0,
];

function strafe(m) {
  const n = m.length;
  let punkte = 0, dunkel = 0;
  for (const spalten of [false, true]) {
    for (let a = 0; a < n; a++) {
      let zeile = '';
      for (let b = 0; b < n; b++) zeile += (spalten ? m[b][a] : m[a][b]) ? '1' : '0';
      for (const lauf of zeile.match(/0{5,}|1{5,}/g) ?? []) punkte += lauf.length - 2;
      const rand = `0000${zeile}0000`;
      for (const muster of ['00001011101', '10111010000']) {
        for (let i = rand.indexOf(muster); i >= 0; i = rand.indexOf(muster, i + 1)) punkte += 40;
      }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) dunkel++;
    if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) punkte += 3;
  }
  return punkte + Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10;
}

export function qrMatrix(text) {
  const { v, folge } = kodiere(text);
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => Array(n).fill(false));
  const fest = Array.from({ length: n }, () => Array(n).fill(false));
  const setze = (x, y, dunkel) => { m[y][x] = Boolean(dunkel); fest[y][x] = true; };

  for (let i = 0; i < n; i++) { setze(6, i, i % 2 === 0); setze(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < n && y >= 0 && y < n) setze(x, y, d !== 2 && d !== 4);
    }
  }
  const mitten = [];
  if (v > 1) {
    const anzahl = Math.floor(v / 7) + 2, schritt = Math.ceil((v * 4 + 4) / (anzahl * 2 - 2)) * 2;
    for (let i = 0; i < anzahl - 1; i++) mitten.unshift(n - 7 - i * schritt);
    mitten.unshift(6);
  }
  const letzte = mitten.length - 1;
  mitten.forEach((cx, i) => mitten.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === letzte) || (i === letzte && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      setze(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));

  const format = maske => {
    const daten = (1 << 3) | maske;
    let rest = daten;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const bits = ((daten << 10) | rest) ^ 0x5412, bit = i => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) setze(8, i, bit(i));
    setze(8, 7, bit(6)); setze(8, 8, bit(7)); setze(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setze(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setze(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setze(8, n - 15 + i, bit(i));
    setze(8, n - 8, true);
  };
  format(0); // reserviert die Felder
  if (v >= 7) {
    let rest = v;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
    const bits = (v << 12) | rest;
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + i % 3, b = Math.floor(i / 3), dunkel = (bits >>> i) & 1;
      setze(a, b, dunkel); setze(b, a, dunkel);
    }
  }

  let i = 0;
  for (let rechts = n - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = rechts - j, y = ((rechts + 1) & 2) === 0 ? n - 1 - k : k;
      if (!fest[y][x] && i < folge.length * 8) { m[y][x] = ((folge[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }

  const maskiere = nr => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && MASKEN[nr](x, y)) m[y][x] = !m[y][x]; };
  let beste = 0, wenigste = Infinity;
  for (let nr = 0; nr < 8; nr++) {
    maskiere(nr); format(nr);
    const punkte = strafe(m);
    if (punkte < wenigste) { wenigste = punkte; beste = nr; }
    maskiere(nr);
  }
  maskiere(beste); format(beste);
  return m;
}
