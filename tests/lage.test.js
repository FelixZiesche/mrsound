import { pruefe, gleich } from './pruefen.js';
import { istUmgedreht, istHochgenommen, beobachteLage } from '../js/lage.js';

const melde = (beta, gamma) => window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma }));

pruefe('Lage: nur mit dem Display nach unten gilt das Handy als umgedreht', () => {
  gleich(istUmgedreht({ beta: 0, gamma: 0 }), false);     // flach, Display oben
  gleich(istUmgedreht({ beta: 90, gamma: 0 }), false);    // aufrecht in der Hand
  gleich(istUmgedreht({ beta: 0, gamma: 90 }), false);    // auf der Seite
  gleich(istUmgedreht({ beta: 135, gamma: 0 }), false);   // über Kopf gehalten
  gleich(istUmgedreht({ beta: 180, gamma: 0 }), true);
  gleich(istUmgedreht({ beta: -175, gamma: 5 }), true);
  gleich(istUmgedreht({ beta: null, gamma: null }), false);
});

pruefe('Lage: hochgenommen erst ab 60 Grad Schräglage', () => {
  gleich(istHochgenommen({ beta: 180, gamma: 0 }), false);
  gleich([istUmgedreht({ beta: 130, gamma: 0 }), istHochgenommen({ beta: 130, gamma: 0 })], [false, false]);
  gleich(istHochgenommen({ beta: 110, gamma: 0 }), true);
  gleich(istHochgenommen({ beta: null, gamma: null }), false);
});

const pause = ms => new Promise(f => setTimeout(f, ms));

// Liefert eine Lage-Beobachtung mit Sensor und das Protokoll ihrer Meldungen.
async function beobachte() {
  const ablauf = [];
  const warten = beobachteLage({ umgedreht: () => ablauf.push('unten'), hochgenommen: () => ablauf.push('oben') });
  const takt = setInterval(() => melde(10, 0), 20); // Chrome klärt erst kurz die Erlaubnis
  const lage = await warten;
  clearInterval(takt);
  gleich(lage.sensor, true);
  return { ablauf, lage };
}

pruefe('Lage: meldet jedes Umdrehen und Hochnehmen genau einmal', async () => {
  const { ablauf, lage } = await beobachte();
  for (const b of [178, 40, 180, 0]) { melde(b, 0); await pause(700); melde(b, 1); }
  lage.stopp();
  melde(180, 0); await pause(700);
  gleich(ablauf, ['unten', 'oben', 'unten', 'oben']);
});

pruefe('Lage: der Song startet erst, wenn das Handy kurz ruhig liegt', async () => {
  const { ablauf, lage } = await beobachte();
  melde(178, 0); await pause(200); melde(90, 0); await pause(700);
  gleich(ablauf, []);
  melde(178, 0); await pause(700); // danach kommt kein weiterer Messwert, Chrome meldet nur Änderungen
  gleich(ablauf, ['unten']);
  lage.stopp();
});

pruefe('Lage: kurzes Wackeln stoppt den Song nicht, längeres Schräghalten schon', async () => {
  const { ablauf, lage } = await beobachte();
  melde(178, 0); await pause(700);
  melde(130, 0); await pause(1500);                       // angehoben, aber noch deutlich nach unten
  melde(105, 0); await pause(400); melde(170, 0); await pause(1500); // kurzer Wackler
  gleich(ablauf, ['unten']);
  melde(105, 0); await pause(1000);
  gleich(ablauf, ['unten', 'oben']);
  lage.stopp();
});

pruefe('Lage: zeigt das Display nach oben, ist sofort Schluss', async () => {
  const { ablauf, lage } = await beobachte();
  melde(178, 0); await pause(700);
  melde(80, 0);
  gleich(ablauf, ['unten', 'oben']);
  lage.stopp();
});

pruefe('Lage: nach dem Beenden kommt keine verspätete Meldung', async () => {
  const { ablauf, lage } = await beobachte();
  melde(178, 0); lage.stopp(); await pause(700);
  gleich(ablauf, []);
});

pruefe('Lage: ohne Messwerte wird kein Sensor gemeldet', async () => {
  const warten = beobachteLage({ umgedreht() {}, hochgenommen() {} });
  melde(null, null);
  gleich((await warten).sensor, false);
});
