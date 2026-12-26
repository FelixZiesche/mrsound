// Songreihenfolge für das Musikhandy: "1.<Songnummer>.<Kennungen ohne Trennzeichen>", ohne Titel und Jahre.
export const MAX_KLASSE = 60;

export const verpacke = (nummer, kennungen) => `1.${nummer}.${kennungen.join('')}`;

export function entpacke(text) {
  const teile = /^#?1\.([1-9]\d{0,3})\.((?:[\w-]{11})+)$/.exec(text ?? '');
  return teile && { nummer: Number(teile[1]), kennungen: teile[2].match(/.{11}/g) };
}
