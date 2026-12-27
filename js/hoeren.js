// Ein Song wird gehört, ohne dass jemand den Titel sieht: Der Player existiert nur, solange das Display nach unten zeigt.
import { beobachteLage } from './lage.js';
import { spieleAb } from './player.js';
import { bereiteTonVor, faerbeLeiste, ton } from './teile.js';

const OHNE_SENSOR = { vorlauf: 5, spielzeit: 40, geduld: 25, geduldWerbung: 150 }; // Sekunden
const WERBUNG = 'Vorher kann bis zu eine Minute Werbung laufen.';

export const MELDUNG = {
  gesperrt: 'Dieses Video ist gesperrt. Überspringt den Song.',
  blockiert: 'Der Browser hat den Start verhindert. Erlaubt in seinen Einstellungen für diese Seite die automatische Wiedergabe.',
  zufrueh: 'Der Song hatte noch nicht angefangen, oft läuft vorher Werbung. Startet noch einmal und lasst das Handy liegen, bis die Musik kommt.',
  offline: 'YouTube ist nicht erreichbar. Prüft die Internetverbindung.',
};

/** Aus einem Antippen heraus aufrufen. fertig(was): 'gehoert', 'zufrueh', 'abgebrochen', 'gesperrt', 'blockiert' oder 'offline'. */
export async function hoere(wurzel, { videoId, nummer, fertig }) {
  bereiteTonVor();
  let ergebnis = 'abgebrochen', player = null, bereit = false, lage = null, uhr = null, zu = false;
  const wach = navigator.wakeLock?.request('screen').catch(() => null);

  const schluss = was => {
    if (zu) return;
    zu = true;
    clearInterval(uhr);
    player?.entferne();
    lage?.stopp();
    wach?.then(w => w?.release());
    fertig(was);
  };
  const problem = was => {
    ergebnis = was;
    player?.entferne();
    ton([330, 220]);
    if (!lage?.sensor) schluss(was);
  };
  const starte = () => {
    if (zu || player) return;
    wurzel.querySelector('.umdrehen').hidden = true;
    ergebnis = 'zufrueh';
    player = spieleAb(wurzel.querySelector('.buehne'), videoId, {
      bereit: () => { bereit = true; }, // ab hier kann Werbung laufen, YouTube meldet sie nicht eigens
      laeuft: () => { ergebnis = 'gehoert'; },
      gesperrt: () => problem('gesperrt'),
      blockiert: () => problem('blockiert'),
      offline: () => problem('offline'),
    });
  };

  const messung = beobachteLage({ umgedreht: starte, hochgenommen: () => schluss(ergebnis) });

  wurzel.innerHTML = `
    <section class="hoeren">
      <div class="buehne"></div>
      <div class="umdrehen">
        <p class="nummer">Song ${nummer}</p>
        <h1>Handy umdrehen</h1>
        <p class="anleitung">Legt es mit dem Display nach unten auf den Tisch. Der Song startet von selbst und stoppt, wenn ihr es hochnehmt. ${WERBUNG}</p>
        <button class="leise" type="button">Abbrechen</button>
      </div>
    </section>`;
  faerbeLeiste(true);
  wurzel.querySelector('.umdrehen button').onclick = () => schluss('abgebrochen');

  lage = await messung;
  if (zu) { lage.stopp(); return; }
  if (lage.sensor) return;

  // Ohne Lagesensor: kurzer Vorlauf, feste Spielzeit, danach verschwindet der Player von allein.
  const anleitung = wurzel.querySelector('.anleitung');
  const { vorlauf, spielzeit, geduld, geduldWerbung } = OHNE_SENSOR;
  let rest = vorlauf, gelaufen = 0, gewartet = 0;
  const zeige = () => { anleitung.textContent = `Der Song startet in ${rest} Sekunden und spielt ${spielzeit} Sekunden. ${WERBUNG} Nehmt das Handy erst nach dem Signalton hoch.`; };
  zeige();
  uhr = setInterval(() => {
    if (rest > 0) { if (--rest) zeige(); else starte(); return; }
    if (ergebnis === 'gehoert') { if (++gelaufen >= spielzeit) { ton([523, 659]); schluss('gehoert'); } }
    else if (++gewartet >= (bereit ? geduldWerbung : geduld)) problem('offline');
  }, 1000);
}
