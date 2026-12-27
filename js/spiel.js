// Spielregeln als reine Funktionen: Jeder Zug bekommt einen Zustand und gibt einen neuen zurück.
export const FARBEN = ['blau', 'rot', 'gelb', 'gruen', 'lila', 'orange', 'tuerkis', 'pink', 'limette', 'grau'];
export const MIN = 2, MAX_TEAMS = 30, MAX_ZIEL = 99; // MIN gilt für Teams und Karten zum Sieg
export const CHIPS = 2;

// Kennung je Team. Sind die Farben verbraucht, geht es mit blau2, rot2 … weiter.
export const TEAMFARBEN = Array.from({ length: MAX_TEAMS }, (_, i) => {
  const runde = Math.floor(i / FARBEN.length) + 1;
  return FARBEN[i % FARBEN.length] + (runde > 1 ? runde : '');
});

/** Macht aus einer Eingabe eine ganze Zahl in den Grenzen. Unlesbares ergibt den alten Wert. */
export function begrenze(wert, min, max, sonst) {
  const n = String(wert ?? '').trim() === '' ? NaN : Math.trunc(Number(wert));
  return Number.isNaN(n) ? sonst : Math.min(max, Math.max(min, n));
}

const kopie = z => structuredClone(z);
const verlange = (bedingung, meldung) => { if (!bedingung) throw new Error(meldung); };

export function mische(liste, zufall = Math.random) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function neuesSpiel({ teams, ziel, songs, zufall = Math.random }) {
  verlange(Number.isInteger(teams) && teams >= MIN && teams <= MAX_TEAMS, `Möglich sind ${MIN} bis ${MAX_TEAMS} Teams.`);
  verlange(Number.isInteger(ziel) && ziel >= MIN && ziel <= MAX_ZIEL, `Möglich sind ${MIN} bis ${MAX_ZIEL} Karten zum Sieg.`);
  verlange(songs.length > teams, 'Die Liste hat zu wenige Songs für so viele Teams.');
  const stapel = mische(songs, zufall);
  const liste = TEAMFARBEN.slice(0, teams).map(farbe => ({ farbe, karten: [stapel.shift()], chips: CHIPS }));
  return {
    teams: liste, song: stapel.shift(), stapel, nummer: 1, amZug: 0, ziel,
    phase: 'hoeren', luecke: null, einspruch: null, ergebnis: null, sieger: [],
  };
}

// Lücke 0 liegt vor der ersten Karte, Lücke n hinter der letzten. Gleiche Jahre passen auf beiden Seiten.
export function passt(karten, luecke, jahr) {
  const davor = karten[luecke - 1]?.jahr ?? -Infinity;
  const danach = karten[luecke]?.jahr ?? Infinity;
  return davor <= jahr && jahr <= danach;
}

const gueltig = (karten, luecke) => Number.isInteger(luecke) && luecke >= 0 && luecke <= karten.length;

export function setze(z, luecke) {
  verlange(z.phase === 'hoeren', 'Gerade kann keine Lücke gewählt werden.');
  verlange(gueltig(z.teams[z.amZug].karten, luecke), 'Diese Lücke gibt es nicht.');
  return { ...kopie(z), luecke, phase: 'einspruch' };
}

export function erhebeEinspruch(z, team, luecke) {
  verlange(z.phase === 'einspruch' && !z.einspruch, 'Gerade ist kein Einspruch möglich.');
  verlange(z.teams[team] && team !== z.amZug, 'Einspruch erhebt immer ein anderes Team.');
  verlange(z.teams[team].chips > 0, 'Dieses Team hat keinen Chip mehr.');
  verlange(gueltig(z.teams[z.amZug].karten, luecke) && luecke !== z.luecke, 'Der Einspruch braucht eine andere Lücke.');
  const neu = kopie(z);
  neu.teams[team].chips--;
  neu.einspruch = { team, luecke };
  return neu;
}

export function loeseAuf(z) {
  verlange(z.phase === 'einspruch', 'Erst muss eine Lücke gewählt sein.');
  const neu = kopie(z);
  const { karten } = neu.teams[neu.amZug];
  neu.phase = 'aufgeloest';
  if (passt(karten, neu.luecke, neu.song.jahr)) {
    neu.ergebnis = 'richtig';
    karten.splice(neu.luecke, 0, neu.song);
  } else if (neu.einspruch && passt(karten, neu.einspruch.luecke, neu.song.jahr)) {
    neu.ergebnis = 'einspruch';
    const eigene = neu.teams[neu.einspruch.team].karten;
    const stelle = eigene.findIndex(k => k.jahr > neu.song.jahr);
    eigene.splice(stelle < 0 ? eigene.length : stelle, 0, neu.song);
  } else {
    neu.ergebnis = 'falsch';
  }
  neu.sieger = neu.teams.flatMap((t, i) => (t.karten.length >= neu.ziel ? [i] : []));
  return neu;
}

function weiter(neu, amZug) {
  if (neu.sieger.length || !neu.stapel.length) {
    if (!neu.sieger.length) {
      const meiste = Math.max(...neu.teams.map(t => t.karten.length));
      neu.sieger = neu.teams.flatMap((t, i) => (t.karten.length === meiste ? [i] : []));
    }
    neu.phase = 'ende';
    return neu;
  }
  neu.song = neu.stapel.shift();
  return Object.assign(neu, { amZug, nummer: neu.nummer + 1, phase: 'hoeren', luecke: null, einspruch: null, ergebnis: null });
}

export function naechsteRunde(z) {
  verlange(z.phase === 'aufgeloest', 'Die Runde ist noch nicht aufgelöst.');
  return weiter(kopie(z), (z.amZug + 1) % z.teams.length);
}

// Für gesperrte Videos: gleiches Team, nächster Song, ein gesetzter Chip kommt zurück.
export function ueberspringe(z) {
  verlange(z.phase === 'hoeren' || z.phase === 'einspruch', 'Dieser Song ist schon aufgelöst.');
  const neu = kopie(z);
  if (neu.einspruch) neu.teams[neu.einspruch.team].chips++;
  return weiter(neu, z.amZug);
}
