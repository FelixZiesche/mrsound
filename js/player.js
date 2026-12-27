// Einzige Stelle, die YouTube lädt. Ein Player reicht für das ganze Spiel: Er wird unsichtbar vorbereitet,
// damit der Song beim Umdrehen sofort startet. Solange er spielt, steht er unverdeckt über der Seite.
let api = null;

export function ladeApi() {
  api ??= new Promise((fertig, fehler) => {
    if (window.YT?.Player) return fertig(window.YT);
    window.onYouTubeIframeAPIReady = () => fertig(window.YT);
    const skript = document.createElement('script');
    skript.src = 'https://www.youtube.com/iframe_api';
    skript.onerror = () => { api = null; skript.remove(); fehler(new Error('YouTube ist nicht erreichbar.')); };
    document.head.append(skript);
  });
  return api;
}

const GESPERRT = new Set([2, 5, 100, 101, 150, 153]);
export const HOST = 'https://www.youtube-nocookie.com';

let buehne = null;    // Behälter am Ende der Seite. Der Player darf nicht umziehen, sonst lädt er neu.
let player = null;    // Zusage auf den fertigen Player
let vorgemerkt = '';  // Kennung, die ohne Laden starten kann
let sperre = 0;       // Fehlernummer des zuletzt geladenen Videos
let hoerer = {};      // Rückrufe des Songs, der gerade vorbereitet wird oder läuft

function holePlayer(videoId) {
  player ??= ladeApi().then(YT => new Promise(fertig => {
    buehne ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'buehne', hidden: true }));
    const stelle = document.createElement('div');
    buehne.replaceChildren(stelle);
    vorgemerkt = videoId;
    new YT.Player(stelle, {
      width: '100%', height: '100%', videoId, host: HOST,
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: e => fertig(e.target),
        onStateChange: e => { if (e.data === YT.PlayerState.PLAYING) hoerer.laeuft?.(); },
        onError: e => { if (GESPERRT.has(e.data)) { sperre = e.data; hoerer.gesperrt?.(e.data); } },
        onAutoplayBlocked: () => hoerer.blockiert?.(),
      },
    });
  }));
  player.catch(() => { player = null; }); // beim nächsten Song neu versuchen
  return player;
}

/** Lädt einen Song unsichtbar vor, ohne ihn zu spielen. gesperrt(code) meldet sich, wenn YouTube ihn schon jetzt ablehnt. */
export function bereiteVor(videoId, { gesperrt } = {}) {
  const meine = hoerer = { gesperrt };
  holePlayer(videoId).then(p => {
    if (hoerer !== meine) return;
    if (vorgemerkt === videoId) { if (sperre) gesperrt?.(sperre); return; }
    vorgemerkt = videoId;
    sperre = 0;
    p.cueVideoById(videoId);
  }).catch(() => { /* ohne Netz meldet es sich beim Abspielen */ });
}

/**
 * Zeigt den Player und spielt den Song.
 * bereit(): Der Player ist da. Bis laeuft() kommt, kann noch Werbung laufen.
 * gesperrt(code): Video fehlt oder darf nicht eingebettet werden.
 * blockiert(): Der Browser lässt den automatischen Start nicht zu.
 * offline(): YouTube ist nicht erreichbar.
 */
export function spieleAb(videoId, rueckrufe = {}) {
  const meine = hoerer = rueckrufe;
  holePlayer(videoId).then(p => {
    if (hoerer !== meine) return;
    if (vorgemerkt === videoId && sperre) return meine.gesperrt?.(sperre);
    buehne.hidden = false;
    meine.bereit?.();
    if (vorgemerkt === videoId) p.playVideo();
    else { sperre = 0; p.loadVideoById(videoId); }
    vorgemerkt = ''; // einmal gespielt, das nächste Mal wieder von vorn laden
  }).catch(() => { if (hoerer === meine) meine.offline?.(); });
  return {
    entferne() {
      if (hoerer !== meine) return;
      hoerer = {};
      if (buehne) buehne.hidden = true; // sofort weg, der Titel steht im Player
      player?.then(p => p.stopVideo()).catch(() => {});
    },
  };
}
