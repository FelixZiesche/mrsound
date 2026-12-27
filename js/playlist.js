// Liest eine Playlist von YouTube oder YouTube Music ein: Kennungen vom YouTube-Player, Titel von noembed.com, Jahre von Wikidata und MusicBrainz.
import { HOST, ladeApi } from './player.js';

const schlafe = ms => new Promise(f => setTimeout(f, ms));

/** Findet im geteilten Text eine Playlist oder ein einzelnes Video: {liste}, {video} oder null. */
export function leseLink(text) {
  const eingabe = String(text ?? '').trim();
  const link = /https?:\/\/\S+/i.exec(eingabe)?.[0] ?? (/^[\w.]+\.(com|be)\//i.test(eingabe) ? `https://${eingabe}` : null);
  if (!link) return /^(PL|OLAK5uy_|RDCLAK|UU|FL)[\w-]{10,}$/.test(eingabe) ? { liste: eingabe } : null;
  let adresse;
  try { adresse = new URL(link); } catch { return null; }
  const host = adresse.hostname.replace(/^(www|m|music)\./, '');
  if (!['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) return null;
  const liste = adresse.searchParams.get('list')?.replace(/^VL/, '') ?? '';
  const video = host === 'youtu.be' ? adresse.pathname.slice(1, 12) : adresse.searchParams.get('v') ?? '';
  // „Songs, die ich mag“ (LM, LL) und „Später ansehen“ (WL) sind immer privat, RD… sind Radiosender ohne feste Liste.
  if (/^(LM|LL|WL)/.test(liste)) throw new Error('Diese Playlist ist bei YouTube immer privat. Kopiert die Songs in eine eigene Playlist und teilt diese.');
  if (/^[\w-]{12,}$/.test(liste) && !/^RD(?!CLAK)/.test(liste)) return { liste };
  return /^[\w-]{11}$/.test(video) ? { video } : null;
}

/* ---------- Titel und Interpret ---------- */

const BEIWERK = /official|offiziell|video|audio|lyric|remaster|\bhd\b|\bhq\b|\b4k\b|visuali[sz]er|\bmv\b|\blive\b|version|\bedit\b|explicit|clip|feat\b|\bft\b|\bfeaturing\b|soundtrack|full song/i;

const ohneBeiwerk = text => text
  .replace(/[([{][^)\]}]*[)\]}]/g, k => (BEIWERK.test(k) ? ' ' : k))
  .replace(/\s*[|•].*$/, '')
  .replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, '')
  .replace(/\s+-\s+[^-]*(remaster|version|edit|live)[^-]*$/i, '')
  .replace(/\s+(official|offizielles)\s+(music\s*)?(lyric\s*)?(video|audio|musikvideo).*$/i, '')
  .replace(/\s+/g, ' ').trim();

const schlicht = text => String(text ?? '').toLowerCase().replaceAll('ß', 'ss').replaceAll('&', 'and').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
const aehnlich = (a, b) => { const [x, y] = [schlicht(a), schlicht(b)]; return Boolean(x && y) && (x.includes(y) || y.includes(x)); };

/** Trennt „Interpret - Titel (Official Video)“. Bei YouTube Music steht der Interpret im Kanalnamen: „Queen - Topic“. */
export function trenne(titel, kanal = '') {
  const thema = /^(.*?)\s+-\s+(Topic|Thema)$/.exec(kanal);
  const sender = (thema?.[1] ?? kanal).replace(/\s*(VEVO|Official|Offiziell|TV|Music|Channel)$/i, '').replace(/^(\p{Lu}\p{Ll}+)(?=\p{Lu}\p{Ll})/u, thema ? '$1' : '$1 ').trim();
  if (thema) return { titel: ohneBeiwerk(titel), interpret: sender };
  const teile = /^(.+?)(?:\s+[-–—]\s*|\s*[-–—:]\s+)(.+)$/.exec(titel) ?? /^(.+?)\s*["„“](.+?)["“”]/.exec(titel);
  if (!teile) return { titel: ohneBeiwerk(titel), interpret: sender };
  let [, links, rechts] = teile;
  if (aehnlich(rechts, sender) && !aehnlich(links, sender)) [links, rechts] = [rechts, links];
  return { titel: ohneBeiwerk(rechts).replace(/^["„“](.*)["“”]$/, '$1'), interpret: ohneBeiwerk(links) };
}

/* ---------- YouTube und noembed ---------- */

/** Alle Video-Kennungen einer Playlist, höchstens die ersten 200. Es wird nichts abgespielt. */
export async function leseKennungen(liste) {
  const YT = await ladeApi();
  const kasten = document.body.appendChild(Object.assign(document.createElement('div'), { hidden: true }));
  const stelle = kasten.appendChild(document.createElement('div'));
  let player;
  try {
    return await new Promise((fertig, fehler) => {
      let zuletzt = 0; // erst wenn sich die Anzahl nicht mehr ändert, ist die Liste vollständig
      const schau = () => {
        const k = player?.getPlaylist?.() ?? [];
        if (k.length && k.length === zuletzt) fertig([...new Set(k)]);
        zuletzt = k.length;
      };
      const privat = () => fehler(new Error('Diese Playlist lässt sich nicht lesen. Stellt sie in YouTube Music auf „Nicht gelistet“ oder „Öffentlich“.'));
      let ab = 0;
      const lade = () => player.cuePlaylist({ listType: 'playlist', list: liste, index: ab });
      player = new YT.Player(stelle, {
        host: HOST, playerVars: { listType: 'playlist', list: liste, origin: location.origin },
        // Ist der Song am Anfang gesperrt, gibt YouTube die Liste nicht heraus. Dann ab dem nächsten.
        events: { onReady: lade, onError: () => { if (++ab < 15) lade(); } },
      });
      const uhr = setInterval(schau, 400);
      setTimeout(() => { clearInterval(uhr); privat(); }, 10000);
    });
  } finally {
    try { player?.destroy(); } catch { /* war noch nicht fertig */ }
    kasten.remove();
  }
}

/** Titel und Interpret zu einer Kennung. null heißt: privat, gelöscht oder nicht einbettbar. */
export async function leseTitel(id) {
  for (let versuch = 0; versuch < 3; versuch++) {
    try {
      const antwort = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
      if (antwort.ok) {
        const d = await antwort.json();
        return d.title ? { id, ...trenne(d.title, d.author_name) } : null;
      }
    } catch { /* noch einmal */ }
    await schlafe(800);
  }
  throw new Error('Die Titel lassen sich gerade nicht lesen. Versucht es später noch einmal.');
}

/** Führt eine Aufgabe für alle Einträge aus, höchstens fünf gleichzeitig. Die Reihenfolge bleibt. */
export async function alleNacheinander(eintraege, aufgabe, zugleich = 5) {
  const aus = [];
  let naechster = 0;
  await Promise.all(Array.from({ length: zugleich }, async () => {
    while (naechster < eintraege.length) { const i = naechster++; aus[i] = await aufgabe(eintraege[i], i); }
  }));
  return aus;
}

/* ---------- Jahre ---------- */

const kern = titel => titel.replace(/\s*[([].*$/, '').replaceAll('’', "'") || titel; // „Love Yourself (Live-Fassung)“ steht dort nur als „Love Yourself“
const fruehestes = jahre => { const gut = jahre.map(Number).filter(j => j >= 1900); return gut.length ? Math.min(...gut) : null; };

// Wikidata unterscheidet große und kleine Buchstaben, Videotitel halten sich nicht daran: „TAKE ON ME“, „Take on Me“.
const KLEIN = /^(a|an|the|and|or|of|in|on|at|to|for|by|with|from|but|as)$/i;
function schreibweisen(titel) {
  const laut = titel === titel.toUpperCase();
  const gross = titel.split(' ').map(w => w.slice(0, 1).toUpperCase() + (laut ? w.slice(1).toLowerCase() : w.slice(1)));
  return [...new Set([titel, gross.join(' '), gross.map((w, i) => (i && KLEIN.test(w) ? w.toLowerCase() : w)).join(' ')])];
}

/** Früheste Jahre laut Wikidata, viele Songs in einer Anfrage. Alben mit demselben Namen zählen nicht. */
async function frageWikidata(songs) {
  const werte = songs.flatMap((s, i) => schreibweisen(kern(s.titel)).flatMap(t => ['en', 'de', 'mul'].map(l => `("${i}" ${JSON.stringify(t)}@${l})`)));
  const query = `SELECT ?n ?name (MIN(YEAR(?datum)) AS ?jahr) WHERE { VALUES (?n ?titel) { ${werte.join(' ')} }
    ?song rdfs:label ?titel; wdt:P175 ?wer; wdt:P577 ?datum. FILTER NOT EXISTS { ?song wdt:P31 wd:Q482994 }
    ?wer rdfs:label ?name. FILTER(LANG(?name) IN ("en", "de", "mul")) } GROUP BY ?n ?name`;
  const antwort = await fetch('https://query.wikidata.org/sparql', { method: 'POST', body: new URLSearchParams({ query, format: 'json' }) });
  if (!antwort.ok) throw new Error();
  const zeilen = (await antwort.json()).results.bindings;
  return songs.map((s, i) => fruehestes(zeilen.filter(z => z.n.value === String(i) && aehnlich(z.name.value, s.interpret)).map(z => z.jahr.value)));
}

const zitat = text => `"${text.replace(/(["\\])/g, '\\$1')}"`;
const erster = interpret => interpret.split(/\s*(?:,|&|\+|\/|\sx\s|\sund\s|\sand\s|\svs\.?\s)\s*/i)[0] || interpret;

let letzte = 0;
/** Höchstens eine Anfrage je Sekunde. Der Dienst ist oft ausgelastet, nach vier Versuchen kommt null. */
async function frageMusicBrainz(art, suche, pause) {
  for (let versuch = 0; versuch < 4; versuch++) {
    await schlafe(Math.max(0, letzte + pause - Date.now()));
    letzte = Date.now();
    try {
      const antwort = await fetch(`https://musicbrainz.org/ws/2/${art}?fmt=json&limit=100&query=${encodeURIComponent(suche)}`);
      if (antwort.ok) return await antwort.json();
      if (antwort.status < 429) return {};
    } catch { /* noch einmal */ }
  }
  return null;
}

const jahrAus = (treffer, song) => fruehestes((treffer ?? [])
  .filter(t => schlicht(t.title).startsWith(schlicht(kern(song.titel))) && (t['artist-credit'] ?? []).some(k => aehnlich(k.name, song.interpret)))
  .map(t => String(t['first-release-date'] ?? '').slice(0, 4)));

/**
 * Sucht zu jedem Song das Jahr der ersten Veröffentlichung: in der mitgelieferten Liste, bei Wikidata, sonst bei MusicBrainz.
 * gefunden(song, jahr) meldet Treffer, ein deutlich früheres Jahr ersetzt ein späteres. geprueft(n, von) zählt mit, weiter() false bricht ab.
 * Antwort: false, wenn MusicBrainz nicht zu erreichen war.
 */
export async function sucheJahre(songs, { bekannt = [], gefunden, geprueft = () => {}, weiter = () => true, pause = 1100 }) {
  const jahre = new Map();
  // Ein oder zwei Jahre Abstand sind oft nur Tippfehler oder das Album vor der Single.
  const treffer = (song, jahr) => { if (jahr && jahr < (jahre.get(song) ?? Infinity) - 2) { jahre.set(song, jahr); gefunden(song, jahr); } };
  for (const s of songs) treffer(s, bekannt.find(k => k.id === s.id || (schlicht(k.titel) === schlicht(s.titel) && aehnlich(k.interpret, s.interpret)))?.jahr);
  const offen = () => songs.filter(s => !jahre.has(s) && schlicht(s.titel) && schlicht(s.interpret));

  let rest = offen();
  for (let i = 0; i < rest.length && weiter(); i += 40) {
    const teil = rest.slice(i, i + 40);
    try { (await frageWikidata(teil)).forEach((jahr, n) => treffer(teil[n], jahr)); } catch { /* dann eben MusicBrainz */ }
  }

  rest = offen();
  let fehlend = 0; // so viele Fragen in Folge blieben ohne Antwort
  const frage = async (art, suche) => {
    const antwort = fehlend < 2 ? await frageMusicBrainz(art, suche, pause) : null;
    fehlend = antwort ? 0 : fehlend + 1;
    return antwort ?? {};
  };
  for (let i = 0; i < rest.length && weiter(); i += 12) { // Singles, zwölf je Anfrage
    const teil = rest.slice(i, i + 12);
    const antwort = await frage('release-group',
      teil.map(s => `(releasegroup:${zitat(kern(s.titel))} AND artist:${zitat(erster(s.interpret))} AND primarytype:single)`).join(' OR '));
    for (const s of teil) treffer(s, jahrAus(antwort['release-groups'], s));
  }
  // Eine Single kann viel später erschienen sein als der Song. Deshalb zählt auch die früheste Aufnahme, erst die Songs ohne Jahr.
  rest.sort((a, b) => jahre.has(a) - jahre.has(b));
  for (const [i, s] of rest.entries()) {
    if (!weiter() || fehlend >= 2) break;
    treffer(s, jahrAus((await frage('recording', `recording:${zitat(kern(s.titel))} AND artist:${zitat(erster(s.interpret))}`)).recordings, s));
    geprueft(i + 1, rest.length);
  }
  return fehlend < 2;
}
