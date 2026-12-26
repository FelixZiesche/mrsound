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

pruefe('Lage: hochgenommen erst mit Abstand zur ersten Schwelle', () => {
  gleich(istHochgenommen({ beta: 180, gamma: 0 }), false);
  gleich([istUmgedreht({ beta: 142, gamma: 0 }), istHochgenommen({ beta: 142, gamma: 0 })], [false, false]);
  gleich(istHochgenommen({ beta: 130, gamma: 0 }), true);
  gleich(istHochgenommen({ beta: null, gamma: null }), false);
});

pruefe('Lage: meldet jedes Umdrehen und Hochnehmen genau einmal', async () => {
  const ablauf = [];
  const warten = beobachteLage({ umgedreht: () => ablauf.push('unten'), hochgenommen: () => ablauf.push('oben') });
  const takt = setInterval(() => melde(10, 0), 20); // Chrome klärt erst kurz die Erlaubnis
  const lage = await warten;
  clearInterval(takt);
  gleich(lage.sensor, true);
  for (const b of [178, 179, 142, 178, 40, 20, 180, 0]) melde(b, 0);
  lage.stopp();
  melde(180, 0);
  gleich(ablauf, ['unten', 'oben', 'unten', 'oben']);
});

pruefe('Lage: ohne Messwerte wird kein Sensor gemeldet', async () => {
  const warten = beobachteLage({ umgedreht() {}, hochgenommen() {} });
  melde(null, null);
  gleich((await warten).sensor, false);
});
