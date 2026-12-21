// Tab "Verlauf": Graph mit Chart.js (Datei chart.umd.js liegt im Projektordner, damit es offline läuft).
// Package 2.2: Wochenansicht (Montag bis Sonntag, Einzeltage, Lücken bei fehlenden Tagen).
// Monat, Jahr und der Umschalter folgen in 2.3 bis 2.5.

const elGraph = document.getElementById('graph');
const elGraphRahmen = document.getElementById('graph-rahmen');
const elVerlaufZeitraum = document.getElementById('verlauf-zeitraum');
const elVerlaufHinweis = document.getElementById('verlauf-hinweis');
const elWochenwahl = document.getElementById('wochenwahl-bereich');
const elWocheZurueck = document.getElementById('woche-zurueck');
const elWocheVor = document.getElementById('woche-vor');
const elWocheAktuell = document.getElementById('woche-aktuell');

// Kurzformen der Wochentage, Woche beginnt am Montag (Sprachumschaltung folgt in Phase 4)
const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

let graph = null;
let verlaufZaehler = 0;
let wochenStart = null;   // Montag der angezeigten Woche ("JJJJ-MM-TT")

// ---------- Hilfsfunktionen ----------
// Liest eine Farbe aus style.css, damit der Graph zu Hell/Dunkel passt
function cssFarbe(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function datumKurz(text) {
  return textAlsDatum(text).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Montag der Woche, in der "text" liegt
function montagVon(text) {
  const wochentag = (textAlsDatum(text).getDay() + 6) % 7;   // Montag = 0 ... Sonntag = 6
  return tageVerschieben(text, -wochentag);
}

// Kalenderwoche nach ISO 8601 (Woche 1 ist die mit dem ersten Donnerstag des Jahres)
function kalenderwoche(text) {
  const d = textAlsDatum(text);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));   // Donnerstag derselben Woche
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

function wochenText(von, bis) {
  const a = textAlsDatum(von);
  const b = textAlsDatum(bis);
  const ohneJahr = a.getFullYear() === b.getFullYear();
  const anfang = a.toLocaleDateString('de-DE',
    ohneJahr ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  return `KW ${kalenderwoche(von)}: ${anfang} – ${datumKurz(bis)}`;
}

function verlaufMeldung(text) {
  elVerlaufHinweis.textContent = text;
  elVerlaufHinweis.hidden = !text;
}

function verlaufAusblenden(meldung) {
  elWochenwahl.hidden = true;
  elGraphRahmen.hidden = true;
  verlaufMeldung(meldung);
}

// ---------- Graph zeichnen ----------
// beschriftungen: Text unter der Achse (eine Zeile oder mehrere als Liste),
// werte: Zahl oder null (null = fehlender Tag, es entsteht eine Lücke),
// tooltipTitel: Text, der beim Antippen eines Punktes oben steht.
function graphZeichnen(beschriftungen, werte, tooltipTitel) {
  const akzent = cssFarbe('--akzent');
  const leise = cssFarbe('--text-leise');
  const linie = cssFarbe('--linie');

  if (graph) graph.destroy();

  graph = new Chart(elGraph, {
    type: 'line',
    data: {
      labels: beschriftungen,
      datasets: [{
        data: werte,
        borderColor: akzent,
        backgroundColor: akzent,
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.25,
        spanGaps: false,   // fehlende Tage bleiben Lücken (keine Linie über sie hinweg, kein Wert 0)
        clip: false        // Punkte bei 1 und 10 werden nicht am Rand abgeschnitten
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 10, right: 12, bottom: 0, left: 0 } },
      scales: {
        y: {
          min: 1,
          max: 10,
          ticks: { stepSize: 1, color: leise },
          grid: { color: linie },
          border: { display: false }
        },
        x: {
          ticks: { color: leise, maxRotation: 0, autoSkip: false },   // alle 7 Tage beschriften
          grid: { display: false },
          border: { color: linie }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: {
            title: items => tooltipTitel[items[0].dataIndex],
            label: item => `Stimmung: ${item.parsed.y}`
          }
        }
      }
    }
  });
}

// ---------- Wochenansicht ----------
async function verlaufAktualisieren() {
  const lauf = ++verlaufZaehler;

  if (typeof Chart === 'undefined') {
    verlaufAusblenden('Der Graph konnte nicht geladen werden: Die Datei chart.umd.js fehlt im Projektordner.');
    return;
  }

  const heute = heuteText();
  if (heute < STARTDATUM) {
    verlaufAusblenden(`Sobald Einträge vorhanden sind (ab ${datumLesbar(STARTDATUM)}), siehst du hier deinen Verlauf.`);
    return;
  }

  // Welche Woche? Standard: die aktuelle. Nie vor der Startwoche und nie nach der aktuellen.
  const ersteWoche = montagVon(STARTDATUM);
  const aktuelleWoche = montagVon(heute);
  if (wochenStart === null || wochenStart < ersteWoche || wochenStart > aktuelleWoche) {
    wochenStart = aktuelleWoche;
  }

  const tage = [];
  for (let i = 0; i < 7; i++) tage.push(tageVerschieben(wochenStart, i));
  const wochenEnde = tage[6];

  elWochenwahl.hidden = false;
  elWocheZurueck.disabled = wochenStart <= ersteWoche;
  elWocheVor.disabled = wochenStart >= aktuelleWoche;
  elWocheAktuell.hidden = wochenStart === aktuelleWoche;
  elVerlaufZeitraum.textContent = wochenText(wochenStart, wochenEnde);

  let eintraege;
  try {
    eintraege = await eintraegeLesen(wochenStart, wochenEnde);
  } catch (fehler) {
    console.error(fehler);
    elGraphRahmen.hidden = true;
    verlaufMeldung('Die Einträge konnten nicht gelesen werden. Bitte die App neu öffnen.');
    return;
  }
  if (lauf !== verlaufZaehler) return;   // inzwischen wurde neu geladen

  const stimmungen = new Map(eintraege.map(e => [e.datum, e.stimmung]));
  // Tage ohne Eintrag oder ohne gewählte Zahl werden null (Lücke), nie 0
  const werte = tage.map(t => (stimmungen.has(t) ? stimmungen.get(t) : null));

  elGraphRahmen.hidden = false;
  graphZeichnen(
    tage.map((t, i) => [WOCHENTAGE[i], `${t.slice(8)}.`]),   // z. B. ["Mo", "21."] in zwei Zeilen
    werte,
    tage.map(datumLesbar)
  );

  // Für Screenreader: Werte der Woche als Text
  elGraph.setAttribute('aria-label',
    `Stimmung von 1 bis 10, ${wochenText(wochenStart, wochenEnde)}: ` +
    tage.map((t, i) => `${WOCHENTAGE[i]} ${werte[i] === null ? 'kein Eintrag' : werte[i]}`).join(', '));

  const anzahlWerte = werte.filter(w => w !== null).length;
  verlaufMeldung(anzahlWerte === 0 ? 'In dieser Woche gibt es noch keine Stimmungseinträge.' : '');
}

function wocheVerschieben(anzahlWochen) {
  wochenStart = tageVerschieben(wochenStart, 7 * anzahlWochen);
  verlaufAktualisieren();
}

elWocheZurueck.addEventListener('click', () => wocheVerschieben(-1));
elWocheVor.addEventListener('click', () => wocheVerschieben(1));
elWocheAktuell.addEventListener('click', () => {
  wochenStart = null;   // wird in verlaufAktualisieren auf die aktuelle Woche gesetzt
  verlaufAktualisieren();
});
