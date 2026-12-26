// Kleinstes Testgerüst: sammelt Prüfungen und schreibt das Ergebnis in die Seite.
const faelle = [];

export const pruefe = (name, lauf) => faelle.push({ name, lauf });

export function gleich(ist, soll) {
  const a = JSON.stringify(ist), b = JSON.stringify(soll);
  if (a !== b) throw new Error(`erwartet ${b}, bekommen ${a}`);
}

export function wirft(lauf, muster = /./) {
  try { lauf(); } catch (fehler) {
    if (muster.test(fehler.message)) return;
    throw new Error(`falsche Meldung: ${fehler.message}`);
  }
  throw new Error('es wurde kein Fehler geworfen');
}

export async function starte() {
  const zeilen = [];
  let fehler = 0;
  for (const { name, lauf } of faelle) {
    try { await lauf(); zeilen.push(`ok      ${name}`); }
    catch (e) { fehler++; zeilen.push(`FEHLER  ${name}: ${e.message}`); }
  }
  zeilen.push(`ERGEBNIS ${faelle.length} Tests, ${fehler} Fehler`);
  document.querySelector('pre').textContent = zeilen.join('\n');
}
