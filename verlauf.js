// Tab "Verlauf": Graph mit Chart.js (Datei chart.umd.js liegt im Projektordner, damit es offline läuft).
// Package 2.1: Grundgraph mit den Einzeltagen der letzten 14 Tage.
// Die Ansichten Woche, Monat und Jahr folgen in 2.2 bis 2.5.

const elGraph = document.getElementById('graph');
const elVerlaufZeitraum = document.getElementById('verlauf-zeitraum');
const elVerlaufHinweis = document.getElementById('verlauf-hinweis');
const elGraphRahmen = document.getElementById('graph-rahmen');

const ANZAHL_TAGE = 14;

let graph = null;
let verlaufZaehler = 0;

// Liest eine Farbe aus style.css, damit der Graph zu Hell/Dunkel passt
function cssFarbe(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function datumKurz(text) {
  return textAlsDatum(text).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
}

function verlaufMeldung(text) {
  elVerlaufHinweis.textContent = text;
  elVerlaufHinweis.hidden = !text;
}

// Zeichnet den Graphen neu.
// beschriftungen: Text unter der Achse, werte: Zahl oder null (null = fehlender Tag, es entsteht eine Lücke),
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
          ticks: { color: leise, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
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

async function verlaufAktualisieren() {
  const lauf = ++verlaufZaehler;

  if (typeof Chart === 'undefined') {
    elGraphRahmen.hidden = true;
    elVerlaufZeitraum.textContent = '';
    verlaufMeldung('Der Graph konnte nicht geladen werden: Die Datei chart.umd.js fehlt im Projektordner.');
    return;
  }

  const heute = heuteText();
  if (heute < STARTDATUM) {
    elGraphRahmen.hidden = true;
    elVerlaufZeitraum.textContent = '';
    verlaufMeldung(`Sobald Einträge vorhanden sind (ab ${datumLesbar(STARTDATUM)}), siehst du hier deinen Verlauf.`);
    return;
  }

  // Zeitraum: die letzten 14 Tage, aber nie vor dem Startdatum
  let von = tageVerschieben(heute, -(ANZAHL_TAGE - 1));
  if (von < STARTDATUM) von = STARTDATUM;
  const tage = [];
  for (let t = von; t <= heute; t = tageVerschieben(t, 1)) tage.push(t);

  let eintraege;
  try {
    eintraege = await eintraegeLesen(von, heute);
  } catch (fehler) {
    console.error(fehler);
    elGraphRahmen.hidden = true;
    verlaufMeldung('Die Einträge konnten nicht gelesen werden. Bitte die App neu öffnen.');
    return;
  }
  if (lauf !== verlaufZaehler) return;   // inzwischen wurde neu geladen

  const stimmungen = new Map(eintraege.map(e => [e.datum, e.stimmung]));
  const werte = tage.map(t => (stimmungen.has(t) ? stimmungen.get(t) : null));

  elGraphRahmen.hidden = false;
  elVerlaufZeitraum.textContent =
    (tage.length < ANZAHL_TAGE ? 'Seit dem Start' : `Letzte ${ANZAHL_TAGE} Tage`) +
    `: ${datumKurz(von)} bis ${datumKurz(heute)}`;

  graphZeichnen(
    tage.map(t => `${t.slice(8)}.${t.slice(5, 7)}.`),
    werte,
    tage.map(datumLesbar)
  );

  const anzahlWerte = werte.filter(w => w !== null).length;
  verlaufMeldung(anzahlWerte === 0 ? 'In diesem Zeitraum gibt es noch keine Stimmungseinträge.' : '');
}
