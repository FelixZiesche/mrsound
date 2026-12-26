// Erkennt, ob das Handy mit dem Display nach unten liegt.

// Wie stark das Display nach oben zeigt: 1 = flach nach oben, 0 = senkrecht, -1 = flach nach unten.
const blick = ({ beta, gamma }) => Math.cos(beta * Math.PI / 180) * Math.cos(gamma * Math.PI / 180);
const hatWerte = e => Number.isFinite(e?.beta) && Number.isFinite(e?.gamma);

const UNTEN = -0.866; // höchstens 30 Grad schräg auf dem Tisch
const SCHRAEG = -0.5; // mehr als 60 Grad schräg
const OFFEN = 0;      // das Display zeigt nach oben, alle könnten es sehen
const HALTEN = { umdrehen: 500, schraeg: 900 }; // Millisekunden, damit Wackeln und Weiterschieben nichts auslösen

export const istUmgedreht = e => hatWerte(e) && blick(e) < UNTEN;
export const istHochgenommen = e => hatWerte(e) && blick(e) > SCHRAEG;
const istOffen = e => blick(e) > OFFEN;

// Muss aus einem Antippen heraus aufgerufen werden, sonst fragt das iPhone nicht nach der Erlaubnis.
export async function beobachteLage({ umgedreht, hochgenommen }) {
  const ohne = { sensor: false, stopp() {} };
  const Ereignis = window.DeviceOrientationEvent;
  if (!Ereignis) return ohne;
  if (typeof Ereignis.requestPermission === 'function') {
    try { if (await Ereignis.requestPermission() !== 'granted') return ohne; }
    catch { return ohne; }
  }
  return new Promise(fertig => {
    let unten = false, gemeldet = false, uhr = null;
    const warteAb = () => { clearTimeout(uhr); uhr = null; };
    const stopp = () => { warteAb(); window.removeEventListener('deviceorientation', hoere); };
    const wechsle = () => { warteAb(); unten = !unten; (unten ? umgedreht : hochgenommen)(); };
    const frist = setTimeout(() => { stopp(); fertig(ohne); }, 1000);
    function hoere(e) {
      if (!hatWerte(e)) return; // Rechner ohne Sensor schicken leere Werte
      if (!gemeldet) { gemeldet = true; clearTimeout(frist); fertig({ sensor: true, stopp }); }
      if (!(unten ? istHochgenommen(e) : istUmgedreht(e))) warteAb();
      else if (unten && istOffen(e)) wechsle(); // sofort, sonst wäre der Titel kurz zu sehen
      else uhr ??= setTimeout(wechsle, unten ? HALTEN.schraeg : HALTEN.umdrehen);
    }
    window.addEventListener('deviceorientation', hoere);
  });
}
