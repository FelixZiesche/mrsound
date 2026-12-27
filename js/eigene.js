// Eigene Songlisten anlegen, ändern, als Datei sichern und wieder einlesen.
import { ladeListen, loescheListe, pruefeListe, pruefeSong, speichereListe } from './listen.js';
import { esc } from './teile.js';

export function zeigeEigene(app, zurueck) {
  let offen = null, meldung = ''; // offen: die Liste, die gerade bearbeitet wird

  const versuche = lauf => { try { meldung = ''; lauf(); } catch (fehler) { meldung = fehler.message; } zeichne(); };

  const uebersicht = () => {
    const listen = ladeListen();
    return `<ul class="kachel listen">${listen.map((l, i) => `<li><b>${esc(l.name)}</b><span>${l.songs.length} Songs</span>
        <button type="button" data-auf="${i}">Bearbeiten</button><button type="button" data-sichern="${i}">Als Datei sichern</button>
        <button type="button" class="leise" data-weg="${i}">Löschen</button></li>`).join('') || '<li>Noch keine Liste. Legt eine an oder lest eine Datei ein.</li>'}</ul>
      <form class="kachel" data-form="neu"><label>Name der neuen Liste <input name="name" required maxlength="40"></label><button>Liste anlegen</button></form>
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
    if (e.target.dataset.form === 'neu') {
      versuche(() => {
        const name = eingabe.name.trim();
        if (name === 'Top-Hits' || ladeListen().some(l => l.name === name)) throw new Error('Diesen Namen gibt es schon.');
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
}
