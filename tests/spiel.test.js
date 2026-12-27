import { pruefe, gleich, wirft } from './pruefen.js';
import { MAX_TEAMS, MAX_ZIEL, TEAMFARBEN, begrenze, neuesSpiel, passt, setze, erhebeEinspruch, loeseAuf, naechsteRunde, ueberspringe } from '../js/spiel.js';

const song = jahr => ({ id: `v${jahr}`, titel: `Titel ${jahr}`, interpret: `Band ${jahr}`, jahr });
const lied = [1970, 1980, 1990, 2000, 2010, 2020].map(song);

// Fester Ausgangspunkt: Team 0 hat 1980 und 2000, Team 1 hat 1990, gespielt wird das angegebene Jahr.
const lage = (jahr, mehr = {}) => ({
  teams: [
    { farbe: 'blau', karten: [song(1980), song(2000)], chips: 2 },
    { farbe: 'rot', karten: [song(1990)], chips: 2 },
  ],
  stapel: [song(1975), song(1985)], song: song(jahr), nummer: 1, amZug: 0, ziel: 10,
  phase: 'hoeren', luecke: null, einspruch: null, ergebnis: null, sieger: [], ...mehr,
});

pruefe('neues Spiel: jedes Team hat eine Karte und zwei Chips, ein Song läuft', () => {
  const z = neuesSpiel({ teams: 3, ziel: 10, songs: lied });
  gleich(z.teams.map(t => [t.karten.length, t.chips]), [[1, 2], [1, 2], [1, 2]]);
  gleich([z.stapel.length, z.nummer, z.phase, z.amZug], [2, 1, 'hoeren', 0]);
  const alle = [...z.teams.flatMap(t => t.karten), z.song, ...z.stapel].map(s => s.jahr).sort();
  gleich(alle, lied.map(s => s.jahr));
});

pruefe('neues Spiel lehnt falsche Teamzahl und zu wenige Songs ab', () => {
  wirft(() => neuesSpiel({ teams: 1, ziel: 10, songs: lied }), /Teams/);
  wirft(() => neuesSpiel({ teams: MAX_TEAMS + 1, ziel: 10, songs: lied }), /Teams/);
  wirft(() => neuesSpiel({ teams: 2.5, ziel: 10, songs: lied }), /Teams/);
  wirft(() => neuesSpiel({ teams: 6, ziel: 10, songs: lied }), /Songs/);
});

pruefe('neues Spiel: Das Ziel liegt zwischen 2 und dem Höchstwert', () => {
  for (const ziel of [1, MAX_ZIEL + 1, 3.5, NaN]) wirft(() => neuesSpiel({ teams: 2, ziel, songs: lied }), /Karten/);
  gleich(neuesSpiel({ teams: 2, ziel: MAX_ZIEL, songs: lied }).ziel, MAX_ZIEL);
});

pruefe('neues Spiel mit so vielen Teams wie möglich: jedes hat eine eigene Kennung, alle kommen dran', () => {
  let z = neuesSpiel({ teams: MAX_TEAMS, ziel: 2, songs: Array.from({ length: 80 }, (_, i) => song(1940 + i)) });
  gleich([z.teams.length, new Set(z.teams.map(t => t.farbe)).size], [MAX_TEAMS, MAX_TEAMS]);
  gleich(z.teams.map(t => t.farbe), TEAMFARBEN);
  const dran = [];
  for (let i = 0; i <= MAX_TEAMS; i++) {
    dran.push(z.amZug);
    z = naechsteRunde({ ...loeseAuf(setze(z, 0)), sieger: [] });
  }
  gleich(dran, [...TEAMFARBEN.keys(), 0]);
});

pruefe('begrenze: schneidet Nachkommastellen ab, hält die Grenzen ein und behält bei Unsinn den alten Wert', () => {
  gleich(['7', '1', '999', '3.6', '', 'abc', null].map(w => begrenze(w, 2, 30, 4)), [7, 2, 30, 3, 4, 4, 4]);
});

pruefe('passt: Ränder, Mitte und gleiche Jahre', () => {
  const karten = [song(1980), song(2000)];
  gleich([0, 1, 2].map(l => passt(karten, l, 1990)), [false, true, false]);
  gleich([0, 1, 2].map(l => passt(karten, l, 1970)), [true, false, false]);
  gleich([0, 1, 2].map(l => passt(karten, l, 2010)), [false, false, true]);
  gleich([0, 1, 2].map(l => passt(karten, l, 1980)), [true, true, false]);
});

pruefe('richtig einsortiert: Karte landet in der gewählten Lücke', () => {
  const z = loeseAuf(setze(lage(1990), 1));
  gleich(z.ergebnis, 'richtig');
  gleich(z.teams[0].karten.map(s => s.jahr), [1980, 1990, 2000]);
});

pruefe('falsch einsortiert: niemand bekommt die Karte', () => {
  const z = loeseAuf(setze(lage(1990), 0));
  gleich(z.ergebnis, 'falsch');
  gleich(z.teams.map(t => t.karten.length), [2, 1]);
});

pruefe('erfolgreicher Einspruch: Karte geht richtig sortiert an das andere Team', () => {
  const z = loeseAuf(erhebeEinspruch(setze(lage(1985), 0), 1, 1));
  gleich(z.ergebnis, 'einspruch');
  gleich(z.teams[1].karten.map(s => s.jahr), [1985, 1990]);
  gleich([z.teams[0].karten.length, z.teams[1].chips], [2, 1]);
});

pruefe('Einspruch gegen eine richtige Antwort kostet nur den Chip', () => {
  const z = loeseAuf(erhebeEinspruch(setze(lage(1980), 0), 1, 1));
  gleich(z.ergebnis, 'richtig');
  gleich([z.teams[0].karten.length, z.teams[1].karten.length, z.teams[1].chips], [3, 1, 1]);
});

pruefe('Einspruch: nicht gegen sich selbst, nicht dieselbe Lücke, nicht ohne Chip, nur einmal', () => {
  const z = setze(lage(1990), 1);
  wirft(() => erhebeEinspruch(z, 0, 2));
  wirft(() => erhebeEinspruch(z, 1, 1));
  wirft(() => erhebeEinspruch(z, 1, 3));
  wirft(() => erhebeEinspruch(erhebeEinspruch(z, 1, 0), 1, 2));
  const ohne = lage(1990);
  ohne.teams[1].chips = 0;
  wirft(() => erhebeEinspruch(setze(ohne, 1), 1, 0), /Chip/);
});

pruefe('Züge in der falschen Phase und ungültige Lücken werden abgelehnt', () => {
  wirft(() => loeseAuf(lage(1990)));
  wirft(() => naechsteRunde(lage(1990)));
  wirft(() => setze(lage(1990), 3));
  wirft(() => setze(lage(1990), -1));
});

pruefe('nächste Runde: anderes Team, nächster Song, nächste Nummer', () => {
  const z = naechsteRunde(loeseAuf(setze(lage(1990), 1)));
  gleich([z.amZug, z.song.jahr, z.nummer, z.phase, z.luecke, z.ergebnis], [1, 1975, 2, 'hoeren', null, null]);
  gleich(naechsteRunde(loeseAuf(setze(z, 0))).amZug, 0);
});

pruefe('Überspringen: nächster Song, dasselbe Team, Chip kommt zurück', () => {
  const z = ueberspringe(erhebeEinspruch(setze(lage(1990), 1), 1, 0));
  gleich([z.amZug, z.song.jahr, z.nummer, z.phase, z.teams[1].chips], [0, 1975, 2, 'hoeren', 2]);
});

pruefe('Ziel erreicht: Spiel endet mit einem Sieger', () => {
  const z = loeseAuf(setze(lage(1990, { ziel: 3 }), 1));
  gleich(z.sieger, [0]);
  gleich(naechsteRunde(z).phase, 'ende');
});

pruefe('leerer Stapel: die meisten Karten gewinnen, Gleichstand möglich', () => {
  const z = naechsteRunde(loeseAuf(setze(lage(1990, { stapel: [] }), 0)));
  gleich([z.phase, z.sieger], ['ende', [0]]);
  const patt = lage(1990, { stapel: [] });
  patt.teams[1].karten.push(song(1995));
  gleich(ueberspringe(patt).sieger, [0, 1]);
});

pruefe('Züge verändern den alten Zustand nicht', () => {
  const z = lage(1990), vorher = JSON.stringify(z);
  loeseAuf(erhebeEinspruch(setze(z, 1), 1, 0));
  gleich(JSON.stringify(z), vorher);
});
