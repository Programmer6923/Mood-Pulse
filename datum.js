// Datumsfunktionen. Sie berühren die Seite nicht und werden von der App und von den Tests genutzt.
// Ein Datum ist immer ein Text "JJJJ-MM-TT" in der Ortszeit des Geräts.

// Datum als Text "JJJJ-MM-TT" in der Ortszeit des Geräts (nicht UTC)
function datumAlsText(d) {
  const monat = String(d.getMonth() + 1).padStart(2, '0');
  const tag = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${monat}-${tag}`;
}

function textAlsDatum(text) {
  const [j, m, t] = text.split('-').map(Number);
  return new Date(j, m - 1, t);
}

function datumLesbar(text) {
  return textAlsDatum(text).toLocaleDateString('de-DE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

function tageVerschieben(text, anzahl) {
  const d = textAlsDatum(text);
  d.setDate(d.getDate() + anzahl);
  return datumAlsText(d);
}

function heuteText() {
  return datumAlsText(new Date());
}

// Monat als fortlaufende Zahl (zum Vergleichen: Dezember 2026 < Januar 2027)
function monatsIndex(text) {
  const d = textAlsDatum(text);
  return d.getFullYear() * 12 + d.getMonth();
}
