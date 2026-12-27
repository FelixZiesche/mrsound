// Spielfeld: Start, Runden, Auflösung, Ende. Läuft am Tisch auf dem Handy und in der Klasse am Beamer.
import { MAX_TEAMS, MAX_ZIEL, MIN, TEAMFARBEN, begrenze, neuesSpiel, setze, erhebeEinspruch, loeseAuf, naechsteRunde, ueberspringe } from './spiel.js';
import { ARTEN, JAHRZEHNTE, filtere, ladeListen, pruefeListe } from './listen.js';
import { hoere, MELDUNG } from './hoeren.js';
import { bereiteVor } from './player.js';
import { qrMatrix } from './qr.js';
import { naechsteSongs, verpacke } from './uebergabe.js';
import { zeigeEigene } from './eigene.js';
import { bart, esc, faerbeLeiste, farbName, lies, meldeAppAn, merke, teamName } from './teile.js';

const app = document.getElementById('app');
const WENIGE = 6;     // bis zu so vielen Teams: Namensfelder offen, Beamer zeigt auch die Jahre der anderen
const ZEILE_BIS = 10; // so viele Karten passen am Beamer in eine Zeile der Skala
const TOPHITS = 'Top-Hits', MIN_TOP = 10, MAX_TOP = 100;
let topHits = [];
let wahl = { variante: 'tisch', teams: 2, ziel: 10, top: 50, quelle: TOPHITS, jahrzehnte: [], arten: [], sprache: 'alle', namen: {}, ...lies('mrsound-wahl', {}) };
wahl.teams = begrenze(wahl.teams, MIN, MAX_TEAMS, 2);
wahl.ziel = begrenze(wahl.ziel, MIN, MAX_ZIEL, 10);
wahl.top = begrenze(wahl.top, MIN_TOP, MAX_TOP, 50);
let stand = lies('mrsound-spiel'); // {variante, namen, spiel, gehoert, qr, qrBis}
let imSpiel = false, auswahl = null, einspruchTeam = null, hinweis = '';
let hoert = false, gesperrte = 0; // läuft gerade das Hören? Wie viele Videos in Folge waren gesperrt?

const sichere = () => merke('mrsound-spiel', stand);
const name = farbe => teamName(farbe, stand.namen);

/* ---------- Start ---------- */

function passendeSongs() {
  const eigene = ladeListen().find(l => l.name === wahl.quelle);
  return eigene ? eigene.songs : filtere(topHits, wahl);
}

const knopfwahl = (name, wert, text, an, art = 'radio') =>
  `<label class="wahl"><input type="${art}" name="${name}" value="${esc(wert)}" ${an ? 'checked' : ''}><span>${text}</span></label>`;

// Zähler: Minus, Zahl zum Eintippen, Plus
const zaehler = (feld, text, max, { min = MIN, schritt = 1 } = {}) => `<div class="zeile"><label for="${feld}">${text}</label><div class="zaehler">
  <button type="button" data-tu="zaehle" data-feld="${feld}" data-schritt="${-schritt}" aria-label="${text}: weniger">−</button>
  <input id="${feld}" name="${feld}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${wahl[feld]}" autocomplete="off">
  <button type="button" data-tu="zaehle" data-feld="${feld}" data-schritt="${schritt}" aria-label="${text}: mehr">+</button></div></div>`;

const BILD = {
  tisch: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  klasse: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M12 16v4M8 20.5h8"/></svg>',
};

function startSeite() {
  const listen = ladeListen();
  if (wahl.quelle !== TOPHITS && !listen.some(l => l.name === wahl.quelle)) wahl.quelle = TOPHITS;
  const eigene = wahl.quelle !== TOPHITS;
  return `
    <header class="oben kopf"><div>${bart()}<h1>Mr.Sound</h1><p>Hört den Song und stellt das Jahr ein.</p></div></header>
    <form class="start">
      ${stand ? `<div class="kachel offen"><p>Ihr habt noch ein offenes Spiel bei Song ${stand.spiel.nummer}.</p>
        <button type="button" data-tu="fortsetzen">Weiterspielen</button></div>` : ''}
      <fieldset class="varianten"><legend class="unsichtbar">Wo spielt ihr?</legend><div class="gross">
        ${knopfwahl('variante', 'tisch', `${BILD.tisch}<b>Am Tisch</b> Ein Handy für alle`, wahl.variante === 'tisch')}
        ${knopfwahl('variante', 'klasse', `${BILD.klasse}<b>Am Beamer</b> Rechner zeigt das Spiel, ein Handy die Musik`, wahl.variante === 'klasse')}
      </div></fieldset>
      <div class="kachel">
      ${zaehler('teams', 'Teams', MAX_TEAMS)}
      ${zaehler('ziel', 'Karten zum Sieg', MAX_ZIEL)}
      <details ${wahl.teams <= WENIGE ? 'open' : ''}><summary>Teamnamen <small>leer gilt die Farbe</small></summary><div class="namen">
        ${TEAMFARBEN.map((f, i) => `<input type="text" name="namen" data-team="${f}" value="${esc(wahl.namen[f])}" placeholder="${farbName(f)}" aria-label="Name für ${farbName(f)}"
          maxlength="20" autocomplete="off" enterkeyhint="next" ${i < wahl.teams ? '' : 'hidden'}>`).join('')}</div></details>
      </div><div class="kachel">
      ${listen.length ? `<fieldset><legend>Songliste</legend><div class="reihe">
        ${[TOPHITS, ...listen.map(l => l.name)].map(n => knopfwahl('quelle', n, esc(n), wahl.quelle === n)).join('')}</div></fieldset>` : ''}
      ${eigene ? '' : `
      ${zaehler('top', 'Top-Songs je Jahrzehnt', MAX_TOP, { min: MIN_TOP, schritt: 10 })}
      <fieldset><legend>Jahrzehnte <small>ohne Auswahl alle</small></legend><div class="reihe skalenwahl">
        ${JAHRZEHNTE.map(j => knopfwahl('jahrzehnte', j, `${String(j).slice(2)}er`, wahl.jahrzehnte.includes(j), 'checkbox')).join('')}</div></fieldset>
      <fieldset><legend>Musikrichtung <small>ohne Auswahl alle</small></legend><div class="reihe">
        ${Object.entries(ARTEN).map(([k, t]) => knopfwahl('arten', k, esc(t), wahl.arten.includes(k), 'checkbox')).join('')}</div></fieldset>
      <fieldset><legend>Sprache</legend><div class="reihe">
        ${[['alle', 'Alle'], ['deutsch', 'Deutsch'], ['international', 'International']].map(([k, t]) => knopfwahl('sprache', k, t, wahl.sprache === k)).join('')}</div></fieldset>`}
      <button type="button" data-tu="eigene">Eigene Playlist nutzen</button></div>
      <div class="tasten"><p class="treffer" role="status"></p><button class="haupt" type="submit">Spiel starten</button></div>
    </form>`;
}

function zeigeTreffer() {
  const n = passendeSongs().length, knapp = wahl.teams * wahl.ziel;
  app.querySelector('.treffer').textContent = n <= wahl.teams
    ? `${n} Songs passen. Das reicht nicht für ${wahl.teams} Teams.`
    : n < knapp ? `${n} Songs passen. Wenn sie ausgehen, gewinnen die meisten Karten.` : `${n} Songs passen.`;
  app.querySelector('.haupt').disabled = n <= wahl.teams;
  app.querySelectorAll('.zaehler').forEach(z => {
    const [weniger, feld, mehr] = z.children;
    weniger.disabled = Number(feld.value) <= Number(feld.min);
    mehr.disabled = Number(feld.value) >= Number(feld.max);
  });
}

function liesWahl(form) {
  const d = new FormData(form);
  const quelle = d.get('quelle') ?? TOPHITS, vorher = wahl.teams;
  const teams = begrenze(d.get('teams'), MIN, MAX_TEAMS, wahl.teams), ziel = begrenze(d.get('ziel'), MIN, MAX_ZIEL, wahl.ziel);
  form.elements.teams.value = teams;
  form.elements.ziel.value = ziel;
  wahl = { ...wahl, variante: d.get('variante'), teams, ziel, quelle,
    namen: Object.fromEntries(d.getAll('namen').map((n, i) => [TEAMFARBEN[i], n])) };
  // Viele Namensfelder klappen von selbst zu, danach entscheidet der Mensch.
  if ((vorher <= WENIGE) !== (teams <= WENIGE)) form.querySelector('details').open = teams <= WENIGE;
  form.querySelectorAll('.namen input').forEach((feld, i) => { feld.hidden = i >= wahl.teams; });
  if (form.elements.sprache) {
    wahl.top = form.elements.top.value = begrenze(d.get('top'), MIN_TOP, MAX_TOP, wahl.top);
    Object.assign(wahl, { jahrzehnte: d.getAll('jahrzehnte').map(Number), arten: d.getAll('arten'), sprache: d.get('sprache') });
  }
  merke('mrsound-wahl', wahl);
}

function starteSpiel() {
  stand = { variante: wahl.variante, namen: wahl.namen, spiel: neuesSpiel({ teams: wahl.teams, ziel: wahl.ziel, songs: passendeSongs() }), gehoert: false, qr: wahl.variante === 'klasse' };
  imSpiel = true;
  zugFertig();
}

/* ---------- Spiel ---------- */

function stelle(karten, luecke) {
  if (luecke === 0) return `vor ${karten[0].jahr}`;
  if (luecke === karten.length) return `nach ${karten.at(-1).jahr}`;
  const [a, b] = [karten[luecke - 1].jahr, karten[luecke].jahr];
  return a === b ? `im Jahr ${a}` : `zwischen ${a} und ${b}`;
}

const karte = (k, neu) => `<div class="karte ${neu ? 'neu' : ''}"><strong>${k.jahr}</strong><span class="titel">${esc(k.titel)}</span><span>${esc(k.interpret)}</span></div>`;

// nadel: gewählte Lücke. waehlbar: Lücken sind Knöpfe. tipps: schon vergebene Lücken mit der Teamfarbe.
function skala(team, { waehlbar = false, nadel = null, tipps = {}, neu = null } = {}) {
  // Am Beamer liegt die Skala quer. Viele Karten verteilen sich dort auf gleich volle Zeilen.
  const n = team.karten.length, klasse = stand.variante === 'klasse';
  const zeilen = klasse ? Math.ceil(n / ZEILE_BIS) : 1, jeZeile = Math.ceil(n / zeilen), baender = [];
  let teile;
  for (let i = 0; i <= n; i++) {
    if (i % jeZeile === 0 && i < n) baender.push(teile = []);
    const ort = stelle(team.karten, i);
    if (tipps[i]) {
      teile.push(`<div class="luecke fest" data-team="${tipps[i]}"><span>${name(tipps[i])}</span></div>`);
    } else if (waehlbar) {
      teile.push(`<button type="button" class="luecke" data-tu="luecke" data-nr="${i}" aria-pressed="${nadel === i}"><span>${ort}</span></button>`);
    }
    if (team.karten[i]) teile.push(karte(team.karten[i], neu === team.karten[i].id));
  }
  if (!klasse) return `<div class="skala">${teile.join('')}</div>`;
  return `<div class="skala ${zeilen > 1 ? 'viele' : ''}" style="--n:${zeilen > 1 ? Math.max(8, jeZeile) : n}">${baender.map(b => `<div class="band">${b.join('')}</div>`).join('')}</div>`;
}

const chips = n => `<span class="chips" aria-label="${n} Chips">${'<i></i>'.repeat(n)}</span>`;

function uebersicht(z, mitKarten) {
  const andere = z.teams.map((t, i) => ({ t, i })).filter(({ i }) => i !== z.amZug);
  return `<ul class="uebersicht ${z.teams.length > WENIGE ? 'viele' : ''}">${andere.map(({ t }) => {
    const wieviele = `${t.karten.length} von ${z.ziel}`;
    return `<li data-team="${t.farbe}"><b>${name(t.farbe)}</b>${mitKarten ? '' : `<span>${wieviele}</span>`}${chips(t.chips)}
    ${mitKarten ? `<span class="jahre"><small>${wieviele}</small>  ${t.karten.map(k => k.jahr).join('  ')}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function qrSeite(z) {
  const adresse = `${new URL('abspielen.html', location.href).href}#${verpacke(z.nummer, naechsteSongs(z).kennungen)}`;
  const m = qrMatrix(adresse), n = m.length + 8;
  const pfad = m.flatMap((r, y) => r.map((an, x) => (an ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  const lokal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return `<section class="koppeln">
    <svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR-Code für das Musikhandy" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${pfad}"/></svg>
    <div class="kachel"><h1>${z.nummer > stand.qrBis ? 'Nächste Songs laden' : 'Musikhandy verbinden'}</h1>
      <ol>${z.nummer > stand.qrBis ? '<li>Nehmt wieder das Musikhandy.</li>' : '<li>Verbindet ein Handy mit der Box.</li>'}<li>Scannt den Code mit der Kamera.</li><li>Das Handy zeigt jetzt groß „Song ${z.nummer}“.</li></ol>
      ${lokal ? '<p class="hinweis">Diese Seite läuft nur auf diesem Rechner. Ein Handy erreicht sie erst, wenn sie im Netz liegt.</p>' : ''}
      <button class="haupt" type="button" data-tu="qr-zu">Handy ist bereit</button></div>
  </section>`;
}

// Teams, die jetzt Einspruch erheben dürfen
const freie = z => z.teams.map((t, i) => ({ t, i })).filter(({ t, i }) => i !== z.amZug && t.chips > 0);
const einspruchKnoepfe = (frei, davor = '') => frei.map(({ t, i }) =>
  `<button type="button" class="teamknopf" data-team="${t.farbe}" data-tu="einspruch" data-nr="${i}">${davor}${name(t.farbe)}</button>`).join('');

function rundenSeite(z) {
  const team = z.teams[z.amZug], klasse = stand.variante === 'klasse';
  let oben = '', mitte = '', tasten = '';

  if (z.phase === 'hoeren' && !klasse && !stand.gehoert) {
    oben = '<p class="ansage">ist dran. Gebt das Handy weiter.</p>';
    mitte = skala(team);
    tasten = stand.problem === 'gesperrt'
      ? '<button class="haupt" type="button" data-tu="ueberspringen">Nächster Song</button>'
      : '<button class="haupt" type="button" data-tu="hoeren">Song starten</button>';
  } else if (z.phase === 'hoeren') {
    oben = `<p class="ansage">${klasse ? 'ist dran. ' : ''}Wohin gehört der Song?</p>`;
    mitte = skala(team, { waehlbar: true, nadel: auswahl });
    tasten = `<button class="haupt" type="button" data-tu="setzen" ${auswahl === null ? 'disabled' : ''}>Hier einsortieren</button>
      ${klasse ? '' : '<button type="button" data-tu="hoeren">Nochmal hören</button>'}
      <button class="leise" type="button" data-tu="ueberspringen">Song überspringen</button>`;
  } else if (z.phase === 'einspruch' && einspruchTeam === 'offen') {
    oben = '<p class="ansage">Welches Team erhebt Einspruch?</p>';
    mitte = `<div class="kachel auswahl">${einspruchKnoepfe(freie(z))}</div>`;
    tasten = '<button type="button" data-tu="einspruch-zurueck">Doch kein Einspruch</button>';
  } else if (z.phase === 'einspruch' && einspruchTeam !== null) {
    oben = `<p class="ansage">${name(z.teams[einspruchTeam].farbe)} erhebt Einspruch. Wohin gehört der Song wirklich?</p>`;
    mitte = skala(team, { waehlbar: true, nadel: auswahl, tipps: { [z.luecke]: team.farbe } });
    tasten = `<button class="haupt" type="button" data-tu="einspruch-setzen" ${auswahl === null ? 'disabled' : ''}>Chip setzen</button>
      <button type="button" data-tu="einspruch-zurueck">Doch kein Einspruch</button>`;
  } else if (z.phase === 'einspruch') {
    const e = z.einspruch, frei = freie(z);
    oben = `<p class="ansage">sagt: ${stelle(team.karten, z.luecke)}.${e ? ` ${name(z.teams[e.team].farbe)} sagt: ${stelle(team.karten, e.luecke)}.` : ''}</p>`;
    mitte = skala(team, { tipps: { [z.luecke]: team.farbe, ...(e && { [e.luecke]: z.teams[e.team].farbe }) } });
    tasten = `<button class="haupt" type="button" data-tu="aufloesen">Auflösen</button>
      ${e || !frei.length ? '' : frei.length > (klasse ? 5 : 3) ? '<button type="button" data-tu="einspruch-wer">Einspruch erheben</button>' : einspruchKnoepfe(frei, 'Einspruch ')}`;
  } else {
    const gewinner = z.ergebnis === 'richtig' ? team : z.ergebnis === 'einspruch' ? z.teams[z.einspruch.team] : null;
    oben = `<div class="loesung"><strong>${z.song.jahr}</strong><p><b>${esc(z.song.titel)}</b><br>${esc(z.song.interpret)}</p></div>
      <p class="ansage">${gewinner ? `${gewinner === team ? 'Richtig.' : 'Der Einspruch stimmt.'} Die Karte geht an ${name(gewinner.farbe)}.` : 'Leider daneben. Niemand bekommt die Karte.'}</p>`;
    mitte = skala(gewinner ?? team, { neu: z.song.id });
    tasten = `<button class="haupt" type="button" data-tu="weiter">${z.sieger.length ? 'Zum Ergebnis' : 'Nächste Runde'}</button>
      <a class="leise" href="https://www.youtube.com/watch?v=${z.song.id}" target="_blank" rel="noopener">Video auf YouTube ansehen</a>`;
  }

  return `<section class="runde phase-${z.phase}">
    <div class="oben"><header><p class="nummer">Song ${z.nummer}</p>
      ${klasse ? '<button class="leise" type="button" data-tu="qr">QR-Code zeigen</button>' : ''}
      <button class="leise" type="button" data-tu="menue">Pause</button></header>
    <h1>${name(team.farbe)}</h1><p class="stand">${team.karten.length} von ${z.ziel} Karten ${chips(team.chips)}</p>
    ${hinweis ? `<p class="hinweis" role="alert">${hinweis}</p>` : ''}${oben}</div>
    ${mitte}
    <div class="tasten">${tasten}</div>
    ${uebersicht(z, klasse && z.teams.length <= WENIGE)}
  </section>`;
}

function endSeite(z) {
  const rang = [...z.teams].sort((a, b) => b.karten.length - a.karten.length), n = z.sieger.length;
  const namen = n > 3 ? `${n} Teams` : new Intl.ListFormat('de').format(z.sieger.map(i => name(z.teams[i].farbe)));
  return `<section class="ende"><div class="oben">${bart()}<h1>${namen} ${n > 1 ? 'gewinnen' : 'gewinnt'}</h1></div>
    <ol class="kachel ${z.teams.length > WENIGE ? 'viele' : ''}">${rang.map(t => `<li data-team="${t.farbe}"><b>${name(t.farbe)}</b><span>${t.karten.length} ${t.karten.length === 1 ? 'Karte' : 'Karten'}</span></li>`).join('')}</ol>
    <button class="haupt" type="button" data-tu="nochmal">Neues Spiel</button></section>`;
}

/* ---------- Ablauf ---------- */

function eigeneListen(geteilt) {
  imSpiel = false;
  delete document.body.dataset.team;
  document.body.className = '';
  faerbeLeiste();
  zeigeEigene(app, name => {
    if (name) { wahl.quelle = name; merke('mrsound-wahl', wahl); }
    zeichne();
    scrollTo(0, 0);
  }, { bekannt: topHits, geteilt });
}

function zeichne() {
  if (!imSpiel || !stand) {
    delete document.body.dataset.team;
    document.body.className = '';
    app.innerHTML = startSeite();
    faerbeLeiste();
    zeigeTreffer();
    return;
  }
  const z = stand.spiel;
  document.body.className = stand.variante;
  document.body.dataset.team = z.teams[z.phase === 'ende' ? z.sieger[0] : z.amZug].farbe;
  faerbeLeiste();
  app.innerHTML = z.phase === 'ende' ? endSeite(z) : stand.qr ? qrSeite(z) : rundenSeite(z);
  if (z.phase === 'hoeren' && stand.variante === 'tisch') bereiteSongVor(z.song.id);
}

// Lädt den Song schon vor dem Umdrehen. Lehnt YouTube ihn dabei ab, kommt ohne Zutun der nächste dran.
function bereiteSongVor(videoId) {
  bereiteVor(videoId, { gesperrt() {
    if (!imSpiel || hoert || stand?.gehoert || stand?.problem === 'gesperrt' || stand?.spiel.song.id !== videoId) return;
    if (++gesperrte > 5) { // dann liegt es eher an YouTube als an den Songs
      stand.problem = 'gesperrt';
      hinweis = MELDUNG.gesperrt;
      return zeichne();
    }
    neuerSong(ueberspringe(stand.spiel));
  } });
}

function zugFertig() {
  auswahl = einspruchTeam = null;
  hinweis = '';
  sichere();
  zeichne();
  scrollTo(0, 0);
}

function neuerSong(spiel) {
  Object.assign(stand, { spiel, gehoert: false, problem: null });
  if (stand.variante === 'klasse' && spiel.nummer > stand.qrBis) stand.qr = true; // das Musikhandy braucht die nächsten Songs
  zugFertig();
}

const TUN = {
  fortsetzen() { imSpiel = true; zeichne(); },
  eigene() { eigeneListen(); },
  menue() { imSpiel = false; zeichne(); scrollTo(0, 0); },
  qr() { stand.qr = true; zugFertig(); },
  'qr-zu'() { stand.qr = false; stand.qrBis = naechsteSongs(stand.spiel).bis; zugFertig(); },
  zaehle(knopf) {
    const feld = app.querySelector(`input[name=${knopf.dataset.feld}]`);
    feld.value = Number(feld.value) + Number(knopf.dataset.schritt);
    feld.dispatchEvent(new Event('change', { bubbles: true })); // die Grenzen setzt liesWahl
  },
  hoeren() {
    const { song, nummer } = stand.spiel;
    hoert = true;
    hoere(app, { videoId: song.id, nummer, fertig(was) {
      hoert = false;
      if (was === 'gehoert') { stand.gehoert = true; gesperrte = 0; }
      stand.problem = was;
      zugFertig();
      if (MELDUNG[was]) { hinweis = MELDUNG[was]; zeichne(); }
    } });
  },
  luecke(knopf) {
    auswahl = Number(knopf.dataset.nr);
    app.querySelectorAll('.luecke[aria-pressed]').forEach(l => l.setAttribute('aria-pressed', l === knopf));
    const haupt = app.querySelector('.haupt');
    haupt.disabled = false;
    if (haupt.dataset.tu === 'setzen') {
      const ort = stelle(stand.spiel.teams[stand.spiel.amZug].karten, auswahl);
      haupt.textContent = `${ort[0].toUpperCase()}${ort.slice(1)} einsortieren`;
    }
  },
  setzen() { stand.spiel = setze(stand.spiel, auswahl); zugFertig(); },
  einspruch(knopf) { einspruchTeam = Number(knopf.dataset.nr); auswahl = null; zeichne(); scrollTo(0, 0); },
  'einspruch-wer'() { einspruchTeam = 'offen'; auswahl = null; zeichne(); scrollTo(0, 0); },
  'einspruch-zurueck'() { einspruchTeam = auswahl = null; zeichne(); },
  'einspruch-setzen'() { stand.spiel = erhebeEinspruch(stand.spiel, einspruchTeam, auswahl); zugFertig(); },
  aufloesen() { stand.spiel = loeseAuf(stand.spiel); zugFertig(); },
  weiter() { neuerSong(naechsteRunde(stand.spiel)); },
  ueberspringen() { neuerSong(ueberspringe(stand.spiel)); },
  nochmal() { stand = null; imSpiel = false; sichere(); zeichne(); scrollTo(0, 0); },
};

app.addEventListener('click', e => {
  const knopf = e.target.closest('[data-tu]');
  if (knopf && !knopf.disabled) TUN[knopf.dataset.tu]?.(knopf);
});
app.addEventListener('change', e => {
  const form = e.target.closest('form.start');
  if (!form) return;
  const vorher = wahl.quelle;
  liesWahl(form);
  if (wahl.quelle !== vorher) zeichne(); else zeigeTreffer();
});
app.addEventListener('keydown', e => { // Eingabetaste springt ins nächste Namensfeld, statt das Spiel zu starten
  if (e.key === 'Enter' && e.target.matches('.zaehler input')) { e.preventDefault(); e.target.blur(); }
  if (e.key !== 'Enter' || !e.target.matches('.namen input')) return;
  e.preventDefault();
  const felder = [...app.querySelectorAll('.namen input:not([hidden])')], naechstes = felder[felder.indexOf(e.target) + 1];
  if (naechstes) naechstes.focus(); else e.target.blur();
});
app.addEventListener('submit', e => {
  if (!e.target.matches('form.start')) return;
  e.preventDefault();
  liesWahl(e.target);
  starteSpiel();
});

try {
  const antwort = await fetch('daten/startliste.json');
  if (!antwort.ok) throw new Error();
  topHits = pruefeListe(await antwort.json()).songs;
  imSpiel = Boolean(stand);
  // Aus dem Teilen-Menü des Handys kommt eine Playlist als Teil der Adresse, siehe share_target im Manifest.
  const geteilt = [...new URLSearchParams(location.search).values()].join(' ').trim();
  if (geteilt) { history.replaceState(null, '', location.pathname); eigeneListen(geteilt); } else zeichne();
} catch {
  app.innerHTML = '<p class="hinweis" role="alert">Die Songliste ließ sich nicht laden. Prüft die Internetverbindung und ladet die Seite neu.</p>';
}
meldeAppAn();
