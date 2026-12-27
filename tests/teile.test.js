import { pruefe, gleich } from './pruefen.js';
import { TEAMFARBEN } from '../js/spiel.js';
import { teamName } from '../js/teile.js';

pruefe('Teamnamen: ohne Eingabe gilt die Farbe', () => {
  gleich(teamName('blau'), 'Team Blau'); // Spielstand aus einer älteren Fassung
  gleich(teamName('gruen', { gruen: '' }), 'Team Grün');
  gleich(teamName('rot', { rot: '   ' }), 'Team Rot');
  gleich(teamName('tuerkis'), 'Team Türkis');
});

pruefe('Teamnamen: Sind die Farben verbraucht, bekommen die nächsten Teams eine Nummer', () => {
  gleich([TEAMFARBEN[10], teamName(TEAMFARBEN[10])], ['blau2', 'Team Blau 2']);
  gleich(teamName('blau2', { blau: 'Die Checker' }), 'Team Blau 2');
  const namen = TEAMFARBEN.map(f => teamName(f));
  gleich([new Set(namen).size, namen.some(n => n.includes('undefined'))], [TEAMFARBEN.length, false]);
});

pruefe('Teamnamen: Leerzeichen werden bereinigt, Sonderzeichen landen nie als HTML in der Seite', () => {
  gleich(teamName('rot', { rot: '  Die   Checker ' }), 'Die Checker');
  gleich(teamName('rot', { rot: '<img src=x>&"' }), '&lt;img src=x&gt;&amp;&quot;');
});
