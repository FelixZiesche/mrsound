// Songreihenfolge für das Musikhandy: "1.<Songnummer>.<Kennungen ohne Trennzeichen>", ohne Titel und Jahre.
export const MAX_KLASSE = 60; // mehr macht den QR-Code zu fein für die Kamera

export const verpacke = (nummer, kennungen) => `1.${nummer}.${kennungen.join('')}`;

/** Was der nächste QR-Code enthält: Kennungen ab dem laufenden Song und die letzte Songnummer darin. */
export function naechsteSongs({ nummer, song, stapel }) {
  const kennungen = [song, ...stapel].slice(0, MAX_KLASSE).map(s => s.id);
  return { kennungen, bis: nummer + kennungen.length - 1 };
}

export function entpacke(text) {
  const teile = /^#?1\.([1-9]\d{0,3})\.((?:[\w-]{11})+)$/.exec(text ?? '');
  return teile && { nummer: Number(teile[1]), kennungen: teile[2].match(/.{11}/g) };
}
