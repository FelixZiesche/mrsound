import { pruefe, gleich } from './pruefen.js';
import { teamName } from '../js/teile.js';

pruefe('Teamnamen: ohne Eingabe gilt die Farbe', () => {
  gleich(teamName('blau'), 'Team Blau'); // Spielstand aus einer älteren Fassung
  gleich(teamName('gruen', { gruen: '' }), 'Team Grün');
  gleich(teamName('rot', { rot: '   ' }), 'Team Rot');
});

pruefe('Teamnamen: Leerzeichen werden bereinigt, Sonderzeichen landen nie als HTML in der Seite', () => {
  gleich(teamName('rot', { rot: '  Die   Checker ' }), 'Die Checker');
  gleich(teamName('rot', { rot: '<img src=x>&"' }), '&lt;img src=x&gt;&amp;&quot;');
});
