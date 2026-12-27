// Hält die App startbereit, auch bei schlechtem Netz. Erst Netz, dann Speicher, damit neue Fassungen sofort ankommen.
// Musik wird nie gespeichert: Anfragen an YouTube laufen an diesem Skript vorbei.
const SPEICHER = 'mrsound-3';
const DATEIEN = [
  './', 'index.html', 'abspielen.html', 'css/stil.css', 'manifest.webmanifest', 'daten/startliste.json',
  'app/form.svg', 'app/icon.svg', 'app/icon-192.png', 'app/icon-512.png',
  ...['app', 'abspielen', 'eigene', 'hoeren', 'lage', 'listen', 'player', 'playlist', 'qr', 'spiel', 'teile', 'uebergabe'].map(n => `js/${n}.js`),
];

self.addEventListener('install', e => e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(alle => Promise.all(alle.filter(n => n.startsWith('mrsound-') && n !== SPEICHER).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    try {
      const antwort = await fetch(e.request);
      if (antwort.ok) speicher.put(e.request.url.split('?')[0], antwort.clone()); // geteilte Links nicht mitspeichern
      return antwort;
    } catch (fehler) {
      const alt = await speicher.match(e.request, { ignoreSearch: true });
      if (alt) return alt;
      throw fehler;
    }
  })());
});
