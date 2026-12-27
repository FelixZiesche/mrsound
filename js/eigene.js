// Eigene Songlisten: Playlist einlesen, von Hand anlegen, ändern, als Datei sichern und wieder einlesen.
import { ladeListen, loescheListe, pruefeListe, pruefeSong, speichereListe } from './listen.js';
import { alleNacheinander, leseKennungen, leseLink, leseTitel, sucheJahre } from './playlist.js';
import { esc } from './teile.js';

const TOPHITS = 'Top-Hits';

/** zurueck(name) führt zum Start. Mit Namen ist diese Liste dort gewählt. geteilt: Text aus dem Teilen-Menü des Handys. */
export function zeigeEigene(app, zurueck, { bekannt = [], geteilt = '' } = {}) {
  let offen = null, meldung = ''; // offen: die Liste, die gerade bearbeitet wird
  let lauf = 0;                   // Nummer des Einlesens, das gerade gilt. Verlässt man die Seite, zählt sie weiter.

  const versuche = tu => { try { meldung = ''; tu(); } catch (fehler) { meldung = fehler.message; } zeichne(); };

  const uebersicht = () => {
    const listen = ladeListen();
    return `<form class="kachel" data-form="playlist"><h2>Playlist einlesen</h2>
        <label>Link von YouTube Music oder YouTube <input name="link" required inputmode="url" autocomplete="off" placeholder="https://music.youtube.com/playlist…"></label>
        <button class="haupt">Playlist einlesen</button>
        <p class="klein">Die Playlist muss „Öffentlich“ oder „Nicht gelistet“ sein. Am Android-Handy geht es noch kürzer: Mr.Sound installieren, in der Musik-App die Playlist teilen und Mr.Sound antippen.</p></form>
      <ul class="kachel listen">${listen.map((l, i) => `<li><b>${esc(l.name)}</b><span>${l.songs.length} Songs</span>
        <button type="button" data-auf="${i}">Bearbeiten</button><button type="button" data-sichern="${i}">Als Datei sichern</button>
        <button type="button" class="leise" data-weg="${i}">Löschen</button></li>`).join('') || '<li>Noch keine eigene Liste.</li>'}</ul>
      <form class="kachel" data-form="neu"><label>Leere Liste anlegen <input name="name" required maxlength="40" placeholder="Name"></label><button>Liste anlegen</button></form>
      <label class="kachel datei">Liste aus Datei einlesen <input type="file" accept="application/json,.json"></label>`;
  };

  const bearbeiten = () => `<form class="kachel" data-form="song">
      <label>Link von YouTube oder YouTube Music <input name="id" required inputmode="url" autocomplete="off"></label>
      <label>Titel <input name="titel" required autocomplete="off"></label>
      <label>Interpret <input name="interpret" required autocomplete="off"></label>
      <label>Jahr der ersten Veröffentlichung <input name="jahr" required inputmode="numeric" pattern="[0-9]{4}" autocomplete="off"></label>
      <button class="haupt">Song hinzufügen</button></form>
    ${offen.songs.length ? `<ul class="kachel listen">${offen.songs.map((s, i) => `<li><b>${s.jahr}</b><span>${esc(s.titel)}, ${esc(s.interpret)}</span>
      <button type="button" class="leise" data-song-weg="${i}">Entfernen</button></li>`).join('')}</ul>` : ''}`;

  /* ---------- Playlist einlesen ---------- */

  const zeile = (s, i) => `<li class="songzeile" data-zeile="${i}"><input name="titel" value="${esc(s.titel)}" aria-label="Titel" autocomplete="off">
    <input name="interpret" value="${esc(s.interpret)}" aria-label="Interpret" autocomplete="off">
    <input name="jahr" inputmode="numeric" maxlength="4" placeholder="Jahr" aria-label="Jahr" autocomplete="off">
    <button type="button" class="leise" data-zeile-weg aria-label="${esc(s.titel)} entfernen">×</button></li>`;

  function seite(titel, inhalt) {
    app.innerHTML = `<section class="eigene"><div class="oben"><h1>${titel}</h1></div>${inhalt}
      <button type="button" class="leise" data-abbruch>Abbrechen</button></section>`;
    app.firstElementChild.onclick = e => {
      const knopf = e.target.closest('button');
      if (knopf && 'abbruch' in knopf.dataset) { lauf++; meldung = ''; zeichne(); }
      else if (knopf && 'zeileWeg' in knopf.dataset) { knopf.closest('li').remove(); app.firstElementChild.dispatchEvent(new Event('stand')); }
    };
    scrollTo(0, 0);
  }

  async function leseEin(text) {
    const meiner = ++lauf, gilt = () => meiner === lauf && app.querySelector('.eigene');
    const status = t => { if (gilt()) app.querySelector('[role=status]').textContent = t; };
    try {
      const link = leseLink(text);
      if (!link) throw new Error('Das ist kein Link zu einer Playlist. In YouTube Music: Playlist öffnen, „Teilen“, „Link kopieren“.');
      seite('Playlist einlesen', '<div class="kachel"><p role="status">Playlist wird geöffnet …</p></div>');
      const kennungen = link.liste ? await leseKennungen(link.liste) : [link.video];
      if (!gilt()) return;
      let fertig = 0, aussetzer = 0, grund = null;
      const alle = await alleNacheinander(kennungen, async id => {
        let song = null;
        try { if (gilt()) song = await leseTitel(id); }
        catch (fehler) { grund = fehler; if (++aussetzer > 5) throw fehler; } // ein einzelner Aussetzer kostet nur den Song
        status(`${++fertig} von ${kennungen.length} Titeln gelesen …`);
        return song;
      });
      if (!gilt()) return;
      const songs = alle.filter(Boolean);
      if (!songs.length) throw grund ?? new Error('Keiner dieser Songs lässt sich in anderen Apps abspielen.');
      await pruefeEinlesen(songs, { gesperrt: kennungen.length - songs.length, voll: kennungen.length >= 200 }, gilt, status);
    } catch (fehler) {
      if (!gilt()) return;
      lauf++;
      meldung = fehler.message;
      zeichne();
      scrollTo(0, 0);
    }
  }

  async function pruefeEinlesen(songs, { gesperrt, voll }, gilt, status) {
    const namen = ladeListen().map(l => l.name);
    let name = 'Meine Playlist';
    for (let n = 2; namen.includes(name); n++) name = `Meine Playlist ${n}`;
    seite('Playlist einlesen', `
      <form class="kachel" id="speichern"><p role="status"></p>
        <label>Name der Liste <input name="name" required maxlength="40" list="namen" value="${esc(name)}" autocomplete="off"></label>
        <datalist id="namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <button class="haupt">Liste speichern und spielen</button></form>
      <details class="kachel"><summary>Songs ansehen und Jahre ändern</summary>
        <p class="klein">Die Jahre kommen von Wikidata und MusicBrainz und können danebenliegen. Gefragt ist die erste Veröffentlichung.</p>
        <ul class="songzeilen">${songs.map(zeile).join('')}</ul></details>`);
    const flaeche = app.firstElementChild, form = flaeche.querySelector('form');
    const zeilen = () => [...flaeche.querySelectorAll('.songzeile')];
    const werte = z => ({ id: songs[z.dataset.zeile].id, ...Object.fromEntries([...z.querySelectorAll('input')].map(i => [i.name, i.value.trim()])) });
    const gut = z => { try { return pruefeSong(werte(z)); } catch { return null; } };
    let sucht = 'Jahre werden gesucht', zusatz = '';
    const zeigeStand = () => {
      const alle = zeilen(), mit = alle.filter(gut).length, ohne = alle.length - mit;
      status(`${sucht ? `${sucht}. ${mit} von ${alle.length} Songs haben ein Jahr.` : `${mit} ${mit === 1 ? 'Song ist' : 'Songs sind'} bereit.`}${
        ohne && !sucht ? ` ${ohne} ohne gültiges Jahr ${ohne === 1 ? 'bleibt' : 'bleiben'} draußen, wenn ihr es nicht unten eintragt.` : ''}${
        gesperrt ? ` ${gesperrt} ${gesperrt === 1 ? 'Video ist' : 'Videos sind'} privat oder gesperrt und ${gesperrt === 1 ? 'fehlt' : 'fehlen'} deshalb.` : ''}${
        voll ? ' YouTube gibt höchstens 200 Songs je Playlist heraus.' : ''}${zusatz}`);
      form.querySelector('.haupt').disabled = !mit;
    };
    flaeche.oninput = zeigeStand;
    flaeche.addEventListener('stand', zeigeStand);
    form.onsubmit = e => {
      e.preventDefault();
      const titel = form.elements.name.value.trim(), alt = ladeListen().find(l => l.name === titel)?.songs ?? [];
      const neu = zeilen().map(gut).filter(s => s && !alt.some(a => a.id === s.id));
      try {
        if (!titel || titel === TOPHITS) throw new Error('Gebt der Liste einen eigenen Namen.');
        speichereListe({ name: titel, songs: [...alt, ...neu] }); // gibt es den Namen schon, kommen die Songs dazu
        lauf++;
        zurueck(titel);
      } catch (fehler) { status(fehler.message); }
    };
    zeigeStand();
    const alles = await sucheJahre(songs, { bekannt, weiter: gilt, gefunden(song, jahr) {
      const feld = flaeche.querySelector(`[data-zeile="${songs.indexOf(song)}"] [name=jahr]`);
      if (feld && (!feld.value || feld.value === feld.dataset.gefunden)) feld.value = feld.dataset.gefunden = jahr; // Eingetipptes bleibt
      zeigeStand();
    }, geprueft(n, von) {
      sucht = `Jahre werden genau geprüft: ${n} von ${von}`;
      zeigeStand();
    } });
    if (!gilt()) return;
    sucht = '';
    if (!alles) zusatz = ' MusicBrainz ist gerade überlastet, deshalb fehlen vielleicht Jahre.';
    zeilen().filter(z => !gut(z)).forEach(z => z.classList.add('fehlt')); // nach oben, damit man sie gleich findet
    zeigeStand();
  }

  function zeichne() {
    app.innerHTML = `<section class="eigene"><div class="oben"><h1>${offen ? esc(offen.name) : 'Eigene Songlisten'}</h1></div>
      ${meldung ? `<p class="hinweis" role="alert">${esc(meldung)}</p>` : ''}
      ${offen ? bearbeiten() : uebersicht()}
      <button type="button" class="leise" data-zurueck>${offen ? 'Zu allen Listen' : 'Zurück zum Start'}</button></section>`;
    const flaeche = app.firstElementChild;
    flaeche.onclick = klick;
    flaeche.onsubmit = absenden;
    flaeche.onchange = einlesen;
  }

  function klick(e) {
    const d = e.target.closest('button')?.dataset;
    if (!d) return;
    const listen = ladeListen();
    if ('zurueck' in d) { if (offen) { offen = null; meldung = ''; zeichne(); } else zurueck(); }
    else if (d.auf) { offen = listen[d.auf]; meldung = ''; zeichne(); }
    else if (d.sichern) sichereDatei(listen[d.sichern]);
    else if (d.weg && confirm(`Liste „${listen[d.weg].name}“ löschen?`)) versuche(() => loescheListe(listen[d.weg].name));
    else if (d.songWeg) versuche(() => {
      const songs = offen.songs.filter((_, i) => i !== Number(d.songWeg));
      offen = speichereListe({ name: offen.name, songs });
    });
  }

  function absenden(e) {
    e.preventDefault();
    const eingabe = Object.fromEntries(new FormData(e.target));
    if (e.target.dataset.form === 'playlist') { leseEin(eingabe.link); return; }
    if (e.target.dataset.form === 'neu') {
      versuche(() => {
        const name = eingabe.name.trim();
        if (name === TOPHITS || ladeListen().some(l => l.name === name)) throw new Error('Diesen Namen gibt es schon.');
        offen = speichereListe({ name, songs: [] });
      });
      return;
    }
    try {
      offen = speichereListe({ name: offen.name, songs: [...offen.songs, pruefeSong(eingabe)] });
      meldung = '';
      zeichne();
      app.querySelector('input[name=id]').focus();
    } catch (fehler) { // Eingaben stehen lassen, nur die Meldung zeigen
      app.querySelector('.hinweis')?.remove();
      e.target.insertAdjacentHTML('beforebegin', `<p class="hinweis" role="alert">${esc(fehler.message)}</p>`);
    }
  }

  async function einlesen(e) {
    const datei = e.target.files?.[0];
    if (!datei) return;
    const text = await datei.text();
    versuche(() => {
      let inhalt;
      try { inhalt = JSON.parse(text); } catch { throw new Error('Diese Datei ist keine Songliste.'); }
      const liste = pruefeListe(inhalt);
      if (ladeListen().some(l => l.name === liste.name) && !confirm(`Die Liste „${liste.name}“ gibt es schon. Ersetzen?`)) return;
      speichereListe(liste);
    });
  }

  function sichereDatei(liste) {
    const verweis = document.createElement('a');
    verweis.href = URL.createObjectURL(new Blob([JSON.stringify(liste, null, 1)], { type: 'application/json' }));
    verweis.download = `${liste.name.replace(/[^\p{L}\p{N} _-]/gu, '')}.json`;
    verweis.click();
    setTimeout(() => URL.revokeObjectURL(verweis.href), 1000);
  }

  zeichne();
  if (geteilt) leseEin(geteilt);
}
