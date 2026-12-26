// Spielfeld: Start, Runden, Auflösung, Ende. Läuft am Tisch auf dem Handy und in der Klasse am Beamer.
import { FARBEN, neuesSpiel, setze, erhebeEinspruch, loeseAuf, naechsteRunde, ueberspringe, mische } from './spiel.js';
import { ARTEN, JAHRZEHNTE, filtere, ladeListen, pruefeListe } from './listen.js';
import { hoere, MELDUNG } from './hoeren.js';
import { qrMatrix } from './qr.js';
import { MAX_KLASSE, verpacke } from './uebergabe.js';
import { zeigeEigene } from './eigene.js';
import { TEAM, bart, esc, lies, meldeAppAn, merke, teamName } from './teile.js';

const app = document.getElementById('app');
const TOPHITS = 'Top-Hits';
let topHits = [];
let wahl = { variante: 'tisch', teams: 2, ziel: 10, quelle: TOPHITS, jahrzehnte: [], arten: [], sprache: 'alle', namen: {}, ...lies('mrsound-wahl', {}) };
let stand = lies('mrsound-spiel'); // {variante, namen, spiel, gehoert, qr}
let imSpiel = false, auswahl = null, einspruchTeam = null, hinweis = '';

const sichere = () => merke('mrsound-spiel', stand);
const name = farbe => teamName(farbe, stand.namen);

/* ---------- Start ---------- */

function passendeSongs() {
  const eigene = ladeListen().find(l => l.name === wahl.quelle);
  return eigene ? eigene.songs : filtere(topHits, wahl);
}

const knopfwahl = (name, wert, text, an, art = 'radio') =>
  `<label class="wahl"><input type="${art}" name="${name}" value="${esc(wert)}" ${an ? 'checked' : ''}><span>${text}</span></label>`;

function startSeite() {
  const listen = ladeListen();
  if (wahl.quelle !== TOPHITS && !listen.some(l => l.name === wahl.quelle)) wahl.quelle = TOPHITS;
  const eigene = wahl.quelle !== TOPHITS;
  return `
    <header class="kopf"><div>${bart()}<h1>Mr.Sound</h1><p>Hört den Song und stellt das Jahr ein.</p></div></header>
    <form class="start">
      ${stand ? `<div class="offen"><p>Ihr habt noch ein offenes Spiel bei Song ${stand.spiel.nummer}.</p>
        <button type="button" data-tu="fortsetzen">Weiterspielen</button></div>` : ''}
      <fieldset><legend>Wo spielt ihr?</legend><div class="reihe gross">
        ${knopfwahl('variante', 'tisch', '<b>Am Tisch</b> Ein Handy für alle', wahl.variante === 'tisch')}
        ${knopfwahl('variante', 'klasse', '<b>Am Beamer</b> Rechner zeigt das Spiel, ein Handy die Musik', wahl.variante === 'klasse')}
      </div></fieldset>
      <fieldset><legend>Wie viele Teams?</legend><div class="reihe">
        ${[2, 3, 4, 5, 6].map(n => knopfwahl('teams', n, n, wahl.teams === n)).join('')}</div></fieldset>
      <fieldset><legend>Teamnamen <small>leer gilt die Farbe</small></legend><div class="namen">
        ${FARBEN.map((f, i) => `<input type="text" name="namen" data-team="${f}" value="${esc(wahl.namen[f])}" placeholder="${TEAM[f]}" aria-label="Name für ${TEAM[f]}"
          maxlength="20" autocomplete="off" enterkeyhint="next" ${i < wahl.teams ? '' : 'hidden'}>`).join('')}</div></fieldset>
      <fieldset><legend>Karten zum Sieg</legend><div class="reihe">
        ${[5, 7, 10].map(n => knopfwahl('ziel', n, n, wahl.ziel === n)).join('')}</div></fieldset>
      ${listen.length ? `<fieldset><legend>Songliste</legend><div class="reihe">
        ${[TOPHITS, ...listen.map(l => l.name)].map(n => knopfwahl('quelle', n, esc(n), wahl.quelle === n)).join('')}</div></fieldset>` : ''}
      ${eigene ? '' : `
      <fieldset><legend>Jahrzehnte <small>ohne Auswahl alle</small></legend><div class="reihe skalenwahl">
        ${JAHRZEHNTE.map(j => knopfwahl('jahrzehnte', j, `${String(j).slice(2)}er`, wahl.jahrzehnte.includes(j), 'checkbox')).join('')}</div></fieldset>
      <fieldset><legend>Musikrichtung <small>ohne Auswahl alle</small></legend><div class="reihe">
        ${Object.entries(ARTEN).map(([k, t]) => knopfwahl('arten', k, esc(t), wahl.arten.includes(k), 'checkbox')).join('')}</div></fieldset>
      <fieldset><legend>Sprache</legend><div class="reihe">
        ${[['alle', 'Alle'], ['deutsch', 'Deutsch'], ['international', 'International']].map(([k, t]) => knopfwahl('sprache', k, t, wahl.sprache === k)).join('')}</div></fieldset>`}
      <p class="treffer" role="status"></p>
      <button class="haupt" type="submit">Spiel starten</button>
      <button class="leise" type="button" data-tu="eigene">Eigene Songlisten</button>
    </form>`;
}

function zeigeTreffer() {
  const n = passendeSongs().length, knapp = wahl.teams * wahl.ziel;
  app.querySelector('.treffer').textContent = n <= wahl.teams
    ? `${n} Songs passen. Das reicht nicht, wählt mehr Kategorien.`
    : n < knapp ? `${n} Songs passen. Wenn sie ausgehen, gewinnen die meisten Karten.` : `${n} Songs passen.`;
  app.querySelector('.haupt').disabled = n <= wahl.teams;
}

function liesWahl(form) {
  const d = new FormData(form);
  const quelle = d.get('quelle') ?? TOPHITS;
  wahl = { ...wahl, variante: d.get('variante'), teams: Number(d.get('teams')), ziel: Number(d.get('ziel')), quelle,
    namen: Object.fromEntries(d.getAll('namen').map((n, i) => [FARBEN[i], n])) };
  form.querySelectorAll('.namen input').forEach((feld, i) => { feld.hidden = i >= wahl.teams; });
  if (form.elements.sprache) {
    Object.assign(wahl, { jahrzehnte: d.getAll('jahrzehnte').map(Number), arten: d.getAll('arten'), sprache: d.get('sprache') });
  }
  merke('mrsound-wahl', wahl);
}

function starteSpiel() {
  let songs = passendeSongs();
  if (wahl.variante === 'klasse') songs = mische(songs).slice(0, wahl.teams + MAX_KLASSE);
  stand = { variante: wahl.variante, namen: wahl.namen, spiel: neuesSpiel({ teams: wahl.teams, ziel: wahl.ziel, songs }), gehoert: false, qr: wahl.variante === 'klasse' };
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
  const teile = [];
  for (let i = 0; i <= team.karten.length; i++) {
    const ort = stelle(team.karten, i);
    if (tipps[i]) {
      teile.push(`<div class="luecke fest" data-team="${tipps[i]}"><span>${name(tipps[i])}</span></div>`);
    } else if (waehlbar) {
      teile.push(`<button type="button" class="luecke" data-tu="luecke" data-nr="${i}" aria-pressed="${nadel === i}"><span>${ort}</span></button>`);
    }
    if (team.karten[i]) teile.push(karte(team.karten[i], neu === team.karten[i].id));
  }
  return `<div class="skala">${teile.join('')}</div>`;
}

const chips = n => `<span class="chips" aria-label="${n} Chips">${'<i></i>'.repeat(n)}</span>`;

function uebersicht(z, mitKarten) {
  const andere = z.teams.map((t, i) => ({ t, i })).filter(({ i }) => i !== z.amZug);
  return `<ul class="uebersicht">${andere.map(({ t }) => `<li data-team="${t.farbe}"><b>${name(t.farbe)}</b>
    <span>${t.karten.length} von ${z.ziel}</span>${chips(t.chips)}
    ${mitKarten ? `<span class="jahre">${t.karten.map(k => k.jahr).join('  ')}</span>` : ''}</li>`).join('')}</ul>`;
}

function qrSeite(z) {
  const adresse = `${new URL('abspielen.html', location.href).href}#${verpacke(z.nummer, [z.song, ...z.stapel].map(s => s.id))}`;
  const m = qrMatrix(adresse), n = m.length + 8;
  const pfad = m.flatMap((r, y) => r.map((an, x) => (an ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  const lokal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return `<section class="koppeln">
    <svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR-Code für das Musikhandy" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${pfad}"/></svg>
    <div><h1>Musikhandy verbinden</h1>
      <ol><li>Verbindet ein Handy mit der Box.</li><li>Scannt den Code mit der Kamera.</li><li>Das Handy zeigt jetzt groß „Song ${z.nummer}“.</li></ol>
      ${lokal ? '<p class="hinweis">Diese Seite läuft nur auf diesem Rechner. Ein Handy erreicht sie erst, wenn sie im Netz liegt.</p>' : ''}
      <button class="haupt" type="button" data-tu="qr-zu">Handy ist bereit</button></div>
  </section>`;
}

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
  } else if (z.phase === 'einspruch' && einspruchTeam !== null) {
    oben = `<p class="ansage">${name(z.teams[einspruchTeam].farbe)} erhebt Einspruch. Wohin gehört der Song wirklich?</p>`;
    mitte = skala(team, { waehlbar: true, nadel: auswahl, tipps: { [z.luecke]: team.farbe } });
    tasten = `<button class="haupt" type="button" data-tu="einspruch-setzen" ${auswahl === null ? 'disabled' : ''}>Chip setzen</button>
      <button type="button" data-tu="einspruch-zurueck">Doch kein Einspruch</button>`;
  } else if (z.phase === 'einspruch') {
    const e = z.einspruch, frei = z.teams.map((t, i) => ({ t, i })).filter(({ t, i }) => i !== z.amZug && t.chips > 0);
    oben = `<p class="ansage">sagt: ${stelle(team.karten, z.luecke)}.${e ? ` ${name(z.teams[e.team].farbe)} sagt: ${stelle(team.karten, e.luecke)}.` : ''}</p>`;
    mitte = skala(team, { tipps: { [z.luecke]: team.farbe, ...(e && { [e.luecke]: z.teams[e.team].farbe }) } });
    tasten = `<button class="haupt" type="button" data-tu="aufloesen">Auflösen</button>
      ${e ? '' : frei.map(({ t, i }) => `<button type="button" class="teamknopf" data-team="${t.farbe}" data-tu="einspruch" data-nr="${i}">Einspruch ${name(t.farbe)}</button>`).join('')}`;
  } else {
    const gewinner = z.ergebnis === 'richtig' ? team : z.ergebnis === 'einspruch' ? z.teams[z.einspruch.team] : null;
    oben = `<div class="loesung"><strong>${z.song.jahr}</strong><p><b>${esc(z.song.titel)}</b><br>${esc(z.song.interpret)}</p></div>
      <p class="ansage">${gewinner ? `${gewinner === team ? 'Richtig.' : 'Der Einspruch stimmt.'} Die Karte geht an ${name(gewinner.farbe)}.` : 'Leider daneben. Niemand bekommt die Karte.'}</p>`;
    mitte = skala(gewinner ?? team, { neu: z.song.id });
    tasten = `<button class="haupt" type="button" data-tu="weiter">${z.sieger.length ? 'Zum Ergebnis' : 'Nächste Runde'}</button>
      <a class="leise" href="https://www.youtube.com/watch?v=${z.song.id}" target="_blank" rel="noopener">Video auf YouTube ansehen</a>`;
  }

  return `<section class="runde phase-${z.phase}">
    <header><p class="nummer">Song ${z.nummer}</p>
      ${klasse ? '<button class="leise" type="button" data-tu="qr">QR-Code zeigen</button>' : ''}
      <button class="leise" type="button" data-tu="menue">Pause</button></header>
    <h1>${name(team.farbe)} <small>${team.karten.length} von ${z.ziel}</small> ${chips(team.chips)}</h1>
    ${hinweis ? `<p class="hinweis" role="alert">${hinweis}</p>` : ''}${oben}${mitte}
    <div class="tasten">${tasten}</div>
    ${uebersicht(z, klasse)}
  </section>`;
}

function endSeite(z) {
  const rang = z.teams.map((t, i) => ({ t, sieg: z.sieger.includes(i) })).sort((a, b) => b.t.karten.length - a.t.karten.length);
  const namen = z.sieger.map(i => name(z.teams[i].farbe)).join(' und ');
  return `<section class="ende">${bart()}<h1>${namen} ${z.sieger.length > 1 ? 'gewinnen' : 'gewinnt'}</h1>
    <ol>${rang.map(({ t }) => `<li data-team="${t.farbe}"><b>${name(t.farbe)}</b><span>${t.karten.length} ${t.karten.length === 1 ? 'Karte' : 'Karten'}</span></li>`).join('')}</ol>
    <button class="haupt" type="button" data-tu="nochmal">Neues Spiel</button></section>`;
}

/* ---------- Ablauf ---------- */

function zeichne() {
  if (!imSpiel || !stand) {
    delete document.body.dataset.team;
    document.body.className = '';
    app.innerHTML = startSeite();
    zeigeTreffer();
    return;
  }
  const z = stand.spiel;
  document.body.className = stand.variante;
  document.body.dataset.team = z.teams[z.phase === 'ende' ? z.sieger[0] : z.amZug].farbe;
  app.innerHTML = z.phase === 'ende' ? endSeite(z) : stand.qr ? qrSeite(z) : rundenSeite(z);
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
  zugFertig();
}

const TUN = {
  fortsetzen() { imSpiel = true; zeichne(); },
  eigene() { zeigeEigene(app, zeichne); },
  menue() { imSpiel = false; zeichne(); scrollTo(0, 0); },
  qr() { stand.qr = true; zugFertig(); },
  'qr-zu'() { stand.qr = false; zugFertig(); },
  hoeren() {
    const { song, nummer } = stand.spiel;
    hoere(app, { videoId: song.id, nummer, fertig(was) {
      if (was === 'gehoert') stand.gehoert = true;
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
  einspruch(knopf) { einspruchTeam = Number(knopf.dataset.nr); auswahl = null; zeichne(); },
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
  zeichne();
} catch {
  app.innerHTML = '<p class="hinweis" role="alert">Die Songliste ließ sich nicht laden. Prüft die Internetverbindung und ladet die Seite neu.</p>';
}
meldeAppAn();
