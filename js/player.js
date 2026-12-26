// Einzige Stelle, die YouTube lädt. Der Player steht immer unverdeckt in der Seite und wird nach dem Hören entfernt.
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

/**
 * Spielt ein Video im Behälter ab.
 * bereit(): Der Player ist da. Bis laeuft() kommt, kann noch Werbung laufen.
 * gesperrt(code): Video fehlt oder darf nicht eingebettet werden.
 * blockiert(): Der Browser lässt den automatischen Start nicht zu.
 * offline(): YouTube ist nicht erreichbar.
 */
export function spieleAb(behaelter, videoId, { bereit, laeuft, gesperrt, blockiert, offline } = {}) {
  let player = null, weg = false;
  ladeApi().then(YT => {
    if (weg) return;
    const stelle = document.createElement('div');
    behaelter.replaceChildren(stelle);
    player = new YT.Player(stelle, {
      width: '100%', height: '100%', videoId, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: e => { if (!weg) { bereit?.(); e.target.playVideo(); } },
        onStateChange: e => { if (!weg && e.data === YT.PlayerState.PLAYING) laeuft?.(); },
        onError: e => { if (!weg && GESPERRT.has(e.data)) gesperrt?.(e.data); },
        onAutoplayBlocked: () => { if (!weg) blockiert?.(); },
      },
    });
  }).catch(() => { if (!weg) offline?.(); });
  return {
    entferne() {
      weg = true;
      try { player?.destroy(); } catch { /* Player war noch nicht fertig */ }
      behaelter.replaceChildren();
    },
  };
}
