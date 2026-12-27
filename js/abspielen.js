// Musikhandy für die Beamer-Variante. Kennt nur die Reihenfolge der Videos, keine Titel und keine Jahre.
import { hoere, MELDUNG } from './hoeren.js';
import { bereiteVor } from './player.js';
import { entpacke } from './uebergabe.js';
import { bart, faerbeLeiste, lies, meldeAppAn, merke } from './teile.js';

const app = document.getElementById('app');
let plan = null, platz = 0, zustand = 'neu', hoert = false;

function lade() {
  plan = entpacke(location.hash);
  const alt = lies('mrsound-musikhandy');
  platz = plan && alt?.plan === location.hash ? Math.min(alt.platz, plan.kennungen.length) : 0;
  zustand = 'neu';
  zeichne();
}

function springe(schritt) {
  platz = Math.max(0, platz + schritt);
  zustand = 'neu';
  merke('mrsound-musikhandy', { plan: location.hash, platz });
  zeichne();
}

function zeichne() {
  faerbeLeiste();
  if (!plan) {
    app.innerHTML = `<section class="musikhandy"><div class="oben">${bart()}<h1 class="riesig wort">Musikhandy</h1><p>Startet das Spiel am Beamer und scannt dort den QR-Code.</p></div></section>`;
    return;
  }
  const nummer = plan.nummer + platz;
  if (platz >= plan.kennungen.length) {
    app.innerHTML = `<section class="musikhandy"><div class="oben"><h1 class="riesig wort">Nächsten Code scannen</h1><p>Diese Songs sind gespielt. Scannt am Beamer den nächsten QR-Code. Steht dort keiner, tippt am Beamer auf „QR-Code zeigen“.</p></div>
      <div class="tasten"><button type="button" data-schritt="-1">Zurück zu Song ${nummer - 1}</button></div></section>`;
    return;
  }
  const gehoert = zustand === 'gehoert', gesperrt = zustand === 'gesperrt';
  app.innerHTML = `<section class="musikhandy">
    <div class="oben"><p>Am Beamer steht dieselbe Nummer:</p><h1 class="riesig">Song ${nummer}</h1></div>
    ${MELDUNG[zustand] ? `<p class="hinweis" role="alert">${gesperrt ? 'Dieses Video ist gesperrt. Tippt hier auf „Weiter“ und am Beamer auf „Song überspringen“.' : MELDUNG[zustand]}</p>` : ''}
    <div class="tasten">
      ${gesperrt ? '' : `<button class="${gehoert ? '' : 'haupt'}" type="button" data-hoeren>${gehoert ? 'Nochmal hören' : 'Song starten'}</button>`}
      <button class="${gehoert || gesperrt ? 'haupt' : ''}" type="button" data-schritt="1">Weiter zu Song ${nummer + 1}</button>
      ${platz ? `<button class="leise" type="button" data-schritt="-1">Zurück zu Song ${nummer - 1}</button>` : ''}
    </div></section>`;
  // Der Song lädt schon jetzt unsichtbar vor. Eine Sperre fällt so oft vor dem Umdrehen auf.
  const kennung = plan.kennungen[platz];
  bereiteVor(kennung, { gesperrt() {
    if (hoert || zustand !== 'neu' || plan.kennungen[platz] !== kennung) return;
    zustand = 'gesperrt';
    zeichne();
  } });
}

app.addEventListener('click', e => {
  const knopf = e.target.closest('button');
  if (!knopf) return;
  if (knopf.dataset.schritt) springe(Number(knopf.dataset.schritt));
  else if ('hoeren' in knopf.dataset) {
    hoert = true;
    hoere(app, { videoId: plan.kennungen[platz], nummer: plan.nummer + platz, fertig(was) { hoert = false; zustand = was; zeichne(); } });
  }
});
addEventListener('hashchange', lade);
lade();
meldeAppAn();
