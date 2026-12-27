// Songlisten: prüfen, speichern und Video-Kennungen aus YouTube-Links lesen.
const SCHLUESSEL = 'mrsound-listen';
const KENNUNG = /^[\w-]{11}$/;
const HOSTS = new Set(['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com']);

export const JAHRZEHNTE = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
export const ARTEN = { pop: 'Pop', rock: 'Rock', hiphop: 'Hip-Hop & R&B', dance: 'Dance & Disco', schlager: 'Schlager & Party' };

export const jahrzehnt = song => Math.floor(song.jahr / 10) * 10;

// Leere Auswahl heißt: alles. Die Liste ist nach Bekanntheit geordnet, top nimmt je Jahrzehnt die ersten.
export function filtere(songs, { jahrzehnte = [], arten = [], sprache = 'alle', top = Infinity } = {}) {
  const zahl = {};
  return songs.filter(s => (!jahrzehnte.length || jahrzehnte.includes(jahrzehnt(s)))
    && (!arten.length || arten.includes(s.art))
    && (sprache === 'alle' || (sprache === 'deutsch') === Boolean(s.deutsch))
    && (zahl[jahrzehnt(s)] = (zahl[jahrzehnt(s)] ?? 0) + 1) <= top);
}

export function videoKennung(text) {
  const eingabe = String(text ?? '').trim();
  if (KENNUNG.test(eingabe)) return eingabe;
  let adresse;
  try { adresse = new URL(/^https?:\/\//i.test(eingabe) ? eingabe : `https://${eingabe}`); }
  catch { return null; }
  const host = adresse.hostname.replace(/^www\./, '');
  const teile = adresse.pathname.split('/').filter(Boolean);
  let kennung = null;
  if (host === 'youtu.be') kennung = teile[0];
  else if (HOSTS.has(host)) {
    kennung = ['shorts', 'embed', 'live'].includes(teile[0]) ? teile[1] : adresse.searchParams.get('v');
  }
  return KENNUNG.test(kennung ?? '') ? kennung : null;
}

export function pruefeSong(roh, wo = 'Song') {
  const titel = String(roh?.titel ?? '').trim();
  const interpret = String(roh?.interpret ?? '').trim();
  const id = videoKennung(roh?.id);
  const jahr = Number(roh?.jahr);
  const heute = new Date().getFullYear();
  if (!titel || !interpret) throw new Error(`${wo}: Titel und Interpret fehlen.`);
  if (!id) throw new Error(`${wo}: Das ist kein YouTube-Link.`);
  if (!Number.isInteger(jahr) || jahr < 1900 || jahr > heute) throw new Error(`${wo}: Das Jahr muss zwischen 1900 und ${heute} liegen.`);
  const song = { id, titel, interpret, jahr };
  if (Object.hasOwn(ARTEN, roh.art ?? '')) song.art = roh.art;
  if (roh.deutsch === true) song.deutsch = true;
  return song;
}

export function pruefeListe(objekt) {
  const name = String(objekt?.name ?? '').trim();
  if (!name) throw new Error('Die Liste hat keinen Namen.');
  if (!Array.isArray(objekt.songs)) throw new Error('Die Datei enthält keine Songs.');
  const songs = objekt.songs.map((s, i) => pruefeSong(s, `Song ${i + 1}`));
  const gesehen = new Set();
  songs.forEach((s, i) => {
    if (gesehen.has(s.id)) throw new Error(`Song ${i + 1}: Dieses Video ist schon in der Liste.`);
    gesehen.add(s.id);
  });
  return { name, songs };
}

export function ladeListen() {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '[]');
    return Array.isArray(roh) ? roh.filter(l => l && l.name && Array.isArray(l.songs)) : [];
  } catch { return []; }
}

const schreibe = listen => localStorage.setItem(SCHLUESSEL, JSON.stringify(listen));

// Gleicher Name ersetzt die alte Liste. Geprüft wird vor dem Schreiben, damit Fehler nichts verändern.
export function speichereListe(liste) {
  const gut = pruefeListe(liste);
  const listen = ladeListen();
  const stelle = listen.findIndex(l => l.name === gut.name);
  if (stelle < 0) listen.push(gut); else listen[stelle] = gut;
  schreibe(listen);
  return gut;
}

export const loescheListe = name => schreibe(ladeListen().filter(l => l.name !== name));
