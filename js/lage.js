// Erkennt, ob das Handy mit dem Display nach unten liegt.

// Wie stark das Display nach oben zeigt: 1 = flach nach oben, 0 = senkrecht, -1 = flach nach unten.
const blick = ({ beta, gamma }) => Math.cos(beta * Math.PI / 180) * Math.cos(gamma * Math.PI / 180);
const hatWerte = e => Number.isFinite(e?.beta) && Number.isFinite(e?.gamma);

const UNTEN = -0.866; // mehr als 60 Grad unter der Waagerechten
const OBEN = -0.7;    // etwas Abstand zur anderen Schwelle, damit nichts flackert

export const istUmgedreht = e => hatWerte(e) && blick(e) < UNTEN;
export const istHochgenommen = e => hatWerte(e) && blick(e) > OBEN;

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
    let unten = false, gemeldet = false;
    const stopp = () => window.removeEventListener('deviceorientation', hoere);
    const frist = setTimeout(() => { stopp(); fertig(ohne); }, 1000);
    function hoere(e) {
      if (!hatWerte(e)) return; // Rechner ohne Sensor schicken leere Werte
      if (!gemeldet) { gemeldet = true; clearTimeout(frist); fertig({ sensor: true, stopp }); }
      if (!unten && istUmgedreht(e)) { unten = true; umgedreht(); }
      else if (unten && istHochgenommen(e)) { unten = false; hochgenommen(); }
    }
    window.addEventListener('deviceorientation', hoere);
  });
}
