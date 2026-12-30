// Tab "Verlauf": Graph mit Chart.js (Datei chart.umd.js liegt im Projektordner, damit es offline läuft).
// Ansichten: Woche (Einzeltage, 2.2), Monat (Durchschnitt pro Woche, 2.3) und Jahr (Durchschnitt pro Monat, 2.4).
// Die zuletzt gewählte Ansicht wird gemerkt (2.5). Über dem Graphen wählt man das Jahr (2.6).
// Rechenfunktionen stehen in auswertung.js.

const elGraph = document.getElementById('graph');
const elGraphRahmen = document.getElementById('graph-rahmen');
const elVerlaufZeitraum = document.getElementById('verlauf-zeitraum');
const elVerlaufHinweis = document.getElementById('verlauf-hinweis');
const elAnsichtBereich = document.getElementById('ansicht-bereich');
const umschaltKnoepfe = document.querySelectorAll('.umschalt-knopf');
const elZeitZurueck = document.getElementById('zeit-zurueck');
const elZeitVor = document.getElementById('zeit-vor');
const elZeitAktuell = document.getElementById('zeit-aktuell');
const elJahrChip = document.getElementById('jahr-chip');
const elJahrChipText = document.getElementById('jahr-chip-text');
const elJahrMenue = document.getElementById('jahr-menue');

// Kurzformen der Wochentage, Woche beginnt am Montag (Sprachumschaltung folgt in Phase 4)
const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONATE_KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

let graph = null;
let verlaufZaehler = 0;
let ansicht = 'woche';    // 'woche', 'monat' oder 'jahr'
let wochenStart = null;   // Montag der angezeigten Woche ("JJJJ-MM-TT")
let monatStart = null;    // erster Tag des angezeigten Monats
let jahrStart = null;     // angezeigtes Jahr als Zahl, z. B. 2026

// Die zuletzt gewählte Ansicht wird beim Start aus der Datenbank geladen (Einstellung "verlaufAnsicht").
// Ist noch nichts gespeichert oder lässt sie sich nicht lesen, bleibt es bei der Wochenansicht.
const ANSICHTEN = ['woche', 'monat', 'jahr'];
const ansichtBereit = einstellungLesen('verlaufAnsicht', 'woche')
  .then(wert => { if (ANSICHTEN.includes(wert)) ansicht = wert; })
  .catch(fehler => console.error(fehler));

// ---------- Hilfsfunktionen ----------
// Liest eine Farbe aus style.css, damit der Graph zu Hell/Dunkel passt
function cssFarbe(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function datumKurz(text) {
  return textAlsDatum(text).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
}

// z. B. "KW 52: 21. Dez. – 27. Dez. 2026"
function wochenText(von, bis) {
  const a = textAlsDatum(von);
  const b = textAlsDatum(bis);
  const ohneJahr = a.getFullYear() === b.getFullYear();
  const anfang = a.toLocaleDateString('de-DE',
    ohneJahr ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  return `KW ${kalenderwoche(von)}: ${anfang} – ${datumKurz(bis)}`;
}

// Wie wochenText, aber das Jahr steht nur dabei, wenn die Woche über den Jahreswechsel geht
function wochenLabel(von, bis) {
  const a = textAlsDatum(von);
  const b = textAlsDatum(bis);
  if (a.getFullYear() !== b.getFullYear()) return wochenText(von, bis);
  const kurz = { day: 'numeric', month: 'short' };
  return `KW ${kalenderwoche(von)}: ${a.toLocaleDateString('de-DE', kurz)} – ${b.toLocaleDateString('de-DE', kurz)}`;
}

function monatText(start) {
  return textAlsDatum(start).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}

function verlaufMeldung(text) {
  elVerlaufHinweis.textContent = text;
  elVerlaufHinweis.hidden = !text;
}

function verlaufAusblenden(meldung) {
  elAnsichtBereich.hidden = true;
  elGraphRahmen.hidden = true;
  verlaufMeldung(meldung);
}

// ---------- Graph zeichnen ----------
// beschriftungen: Text unter der Achse (eine Zeile oder mehrere als Liste),
// werte: Zahl oder null (null = fehlender Wert, es entsteht eine Lücke),
// tooltipTitel / tooltipText: Texte, die beim Antippen eines Punktes erscheinen.
function graphZeichnen({ beschriftungen, werte, tooltipTitel, tooltipText, kompakt }) {
  const akzent = cssFarbe('--akzent');
  const leise = cssFarbe('--text-leise');
  const linie = cssFarbe('--linie');

  // Die Schrift im Graphen wächst und schrumpft mit der gewählten Schriftgröße der App
  const basis = parseFloat(getComputedStyle(document.documentElement).fontSize) || 17;
  const schrift = Math.round(basis * 0.7);
  const achsenSchrift = kompakt ? Math.min(12, Math.round(basis * 0.65)) : schrift;   // 12 Monate müssen nebeneinander passen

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
        spanGaps: false,   // fehlende Werte bleiben Lücken (keine Linie über sie hinweg, kein Wert 0)
        clip: false        // Punkte bei 1 und 10 werden nicht am Rand abgeschnitten
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      font: { size: schrift },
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
          ticks: { color: leise, maxRotation: 0, autoSkip: false, font: { size: achsenSchrift } },   // alle Beschriftungen zeigen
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
            label: item => tooltipText[item.dataIndex]
          }
        }
      }
    }
  });
}

// ---------- Datenmodelle der Ansichten ----------
// Jede Ansicht liefert alles, was zum Zeichnen und für die Bedienelemente nötig ist.

async function wochenModell(heute) {
  const ersteWoche = montagVon(STARTDATUM);
  const aktuelleWoche = montagVon(heute);
  if (wochenStart === null || wochenStart < ersteWoche || wochenStart > aktuelleWoche) {
    wochenStart = aktuelleWoche;   // Standard: die aktuelle Woche
  }

  const tage = [];
  for (let i = 0; i < 7; i++) tage.push(tageVerschieben(wochenStart, i));
  const ende = tage[6];

  const eintraege = await eintraegeLesen(wochenStart, ende);
  const stimmungen = new Map(eintraege.map(e => [e.datum, e.stimmung]));
  // Tage ohne Eintrag oder ohne gewählte Zahl werden null (Lücke), nie 0
  const werte = tage.map(t => (stimmungen.has(t) ? stimmungen.get(t) : null));
  const text = wochenText(wochenStart, ende);

  return {
    zeitraum: wochenLabel(wochenStart, ende),
    jahr: jahrDerWoche(wochenStart),
    zurueckGesperrt: wochenStart <= ersteWoche,
    vorGesperrt: wochenStart >= aktuelleWoche,
    aktuellText: wochenStart === aktuelleWoche ? null : 'Zur aktuellen Woche',
    beschriftungen: tage.map((t, i) => [WOCHENTAGE[i], `${t.slice(8)}.`]),   // z. B. ["Mo", "21."]
    werte,
    tooltipTitel: tage.map(datumLesbar),
    tooltipText: werte.map(w => (w === null ? [] : [`Stimmung: ${w}`])),
    aria: `Stimmung von 1 bis 10, ${text}: ` +
      tage.map((t, i) => `${WOCHENTAGE[i]} ${werte[i] === null ? 'kein Eintrag' : werte[i]}`).join(', '),
    leerMeldung: 'In dieser Woche gibt es noch keine Stimmungseinträge.'
  };
}

async function monatsModell(heute) {
  const ersterMonat = ersterVomMonat(STARTDATUM);
  const aktuellerMonat = ersterVomMonat(heute);
  if (monatStart === null || monatStart < ersterMonat || monatStart > aktuellerMonat) {
    monatStart = aktuellerMonat;   // Standard: der aktuelle Monat
  }

  const eintraege = await eintraegeLesen(monatStart, monatsende(monatStart));
  const wochen = wochenMittel(monatStart, eintraege);   // Durchschnitt pro Woche, leere Tage ignoriert
  const text = monatText(monatStart);

  return {
    zeitraum: textAlsDatum(monatStart).toLocaleDateString('de-DE', { month: 'long' }),
    jahr: Number(monatStart.slice(0, 4)),
    zurueckGesperrt: monatStart <= ersterMonat,
    vorGesperrt: monatStart >= aktuellerMonat,
    aktuellText: monatStart === aktuellerMonat ? null : 'Zum aktuellen Monat',
    // z. B. ["KW 49", "1.–6."]: der Datumsbereich zeigt, welche Tage dieses Monats in der Woche stehen
    beschriftungen: wochen.map(w => {
      const a = Number(w.von.slice(8));
      const b = Number(w.bis.slice(8));
      return [`KW ${kalenderwoche(w.montag)}`, a === b ? `${a}.` : `${a}.–${b}.`];
    }),
    werte: wochen.map(w => w.mittel),
    tooltipTitel: wochen.map(w => wochenText(w.von, w.bis)),
    tooltipText: wochen.map(w => (w.mittel === null ? [] : [
      `Ø Stimmung: ${mittelText(w.mittel)}`,
      `aus ${w.anzahl} ${w.anzahl === 1 ? 'Eintrag' : 'Einträgen'}`
    ])),
    aria: `Durchschnittliche Stimmung pro Woche, ${text}: ` +
      wochen.map(w => `KW ${kalenderwoche(w.montag)} ${w.mittel === null ? 'kein Eintrag' : mittelText(w.mittel)}`).join(', '),
    leerMeldung: 'In diesem Monat gibt es noch keine Stimmungseinträge.'
  };
}

async function jahresModell(heute) {
  const erstesJahr = Number(STARTDATUM.slice(0, 4));
  const aktuellesJahr = Number(heute.slice(0, 4));
  if (jahrStart === null || jahrStart < erstesJahr || jahrStart > aktuellesJahr) {
    jahrStart = aktuellesJahr;   // Standard: das aktuelle Jahr
  }

  const eintraege = await eintraegeLesen(`${jahrStart}-01-01`, `${jahrStart}-12-31`);
  const monate = monatsMittel(jahrStart, eintraege);   // Durchschnitt pro Monat, leere Tage ignoriert
  const text = String(jahrStart);

  return {
    zeitraum: 'Durchschnitt pro Monat',
    jahr: jahrStart,
    zurueckGesperrt: jahrStart <= erstesJahr,
    vorGesperrt: jahrStart >= aktuellesJahr,
    aktuellText: jahrStart === aktuellesJahr ? null : 'Zum aktuellen Jahr',
    kompakt: true,   // kleinere Achsenbeschriftung, damit 12 Monate nebeneinander passen
    beschriftungen: MONATE_KURZ,
    werte: monate.map(m => m.mittel),
    tooltipTitel: monate.map(m => monatText(`${jahrStart}-${String(m.monat).padStart(2, '0')}-01`)),
    tooltipText: monate.map(m => (m.mittel === null ? [] : [
      `Ø Stimmung: ${mittelText(m.mittel)}`,
      `aus ${m.anzahl} ${m.anzahl === 1 ? 'Eintrag' : 'Einträgen'}`
    ])),
    aria: `Durchschnittliche Stimmung pro Monat, ${text}: ` +
      monate.map(m => `${MONATE_KURZ[m.monat - 1]} ${m.mittel === null ? 'kein Eintrag' : mittelText(m.mittel)}`).join(', '),
    leerMeldung: 'In diesem Jahr gibt es noch keine Stimmungseinträge.'
  };
}

// ---------- Anzeige ----------
async function verlaufAktualisieren() {
  const lauf = ++verlaufZaehler;
  await ansichtBereit;                    // erst die gemerkte Ansicht abwarten
  if (lauf !== verlaufZaehler) return;
  jahrMenueSchliessen();

  if (typeof Chart === 'undefined') {
    verlaufAusblenden('Der Graph konnte nicht geladen werden: Die Datei chart.umd.js fehlt im Projektordner.');
    return;
  }

  const heute = heuteText();
  if (heute < STARTDATUM) {
    verlaufAusblenden(`Sobald Einträge vorhanden sind (ab ${datumLesbar(STARTDATUM)}), siehst du hier deinen Verlauf.`);
    return;
  }

  elAnsichtBereich.hidden = false;
  umschaltKnoepfe.forEach(k => {
    const aktiv = k.dataset.ansicht === ansicht;
    k.classList.toggle('aktiv', aktiv);
    k.setAttribute('aria-pressed', aktiv);
  });

  let modell;
  try {
    const modelle = { woche: wochenModell, monat: monatsModell, jahr: jahresModell };
    modell = await modelle[ansicht](heute);
  } catch (fehler) {
    console.error(fehler);
    elGraphRahmen.hidden = true;
    verlaufMeldung('Die Einträge konnten nicht gelesen werden. Bitte die App neu öffnen.');
    return;
  }
  if (lauf !== verlaufZaehler) return;   // inzwischen wurde neu geladen

  elVerlaufZeitraum.textContent = modell.zeitraum;
  jahrAuswahlAktualisieren(modell.jahr, heute);
  elZeitZurueck.disabled = modell.zurueckGesperrt;
  elZeitVor.disabled = modell.vorGesperrt;
  elZeitAktuell.hidden = modell.aktuellText === null;
  if (modell.aktuellText !== null) elZeitAktuell.textContent = modell.aktuellText;

  elGraphRahmen.hidden = false;
  graphZeichnen(modell);
  elGraph.setAttribute('aria-label', modell.aria);   // Text für Screenreader

  const gibtWerte = modell.werte.some(w => w !== null);
  verlaufMeldung(gibtWerte ? '' : modell.leerMeldung);
}

// ---------- Jahr wählen ----------
// Das Jahr über dem Graphen ist ein Knopf. Er öffnet eine Liste aller Jahre ab dem Startjahr.
// Gibt es erst ein Jahr, ist er nur eine Anzeige.
function jahrMenueOeffnen() {
  elJahrMenue.hidden = false;
  elJahrChip.setAttribute('aria-expanded', 'true');
}

function jahrMenueSchliessen() {
  elJahrMenue.hidden = true;
  elJahrChip.setAttribute('aria-expanded', 'false');
}

function jahrAuswahlAktualisieren(angezeigt, heute) {
  const erstes = Number(STARTDATUM.slice(0, 4));
  const aktuelles = Number(heute.slice(0, 4));
  const nurEinJahr = erstes === aktuelles;

  elJahrChipText.textContent = angezeigt;
  elJahrChip.disabled = nurEinJahr;
  elJahrChip.setAttribute('aria-label', nurEinJahr ? `Jahr ${angezeigt}` : `Jahr ${angezeigt}, Jahr wählen`);

  elJahrMenue.replaceChildren();
  for (let jahr = aktuelles; jahr >= erstes; jahr--) {   // neuestes Jahr oben
    const gewaehlt = jahr === angezeigt;
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.setAttribute('role', 'option');
    knopf.setAttribute('aria-selected', gewaehlt);
    knopf.classList.toggle('gewaehlt', gewaehlt);
    knopf.textContent = jahr;
    knopf.addEventListener('click', () => {
      jahrMenueSchliessen();
      if (!gewaehlt) jahrWaehlen(jahr);
    });
    elJahrMenue.appendChild(knopf);
  }
}

// Wechselt in das gewählte Jahr und bleibt dabei möglichst beim gleichen Zeitraum
function jahrWaehlen(jahr) {
  const heute = heuteText();
  if (ansicht === 'jahr') {
    jahrStart = jahr;
  } else if (ansicht === 'monat') {
    monatStart = monatInJahr(monatStart, jahr, ersterVomMonat(STARTDATUM), ersterVomMonat(heute));
  } else {
    wochenStart = wocheInJahr(wochenStart, jahr, montagVon(STARTDATUM), montagVon(heute));
  }
  verlaufAktualisieren();
}

elJahrChip.addEventListener('click', () => {
  if (elJahrMenue.hidden) jahrMenueOeffnen(); else jahrMenueSchliessen();
});

// Antippen außerhalb der Liste oder Escape schließt sie.
// "pointerdown" statt "click", weil iOS Klicks auf leere Flächen nicht zuverlässig meldet.
document.addEventListener('pointerdown', ereignis => {
  if (!elJahrMenue.hidden && !elJahrMenue.contains(ereignis.target) && !elJahrChip.contains(ereignis.target)) {
    jahrMenueSchliessen();
  }
});
document.addEventListener('keydown', ereignis => {
  if (ereignis.key === 'Escape' && !elJahrMenue.hidden) {
    jahrMenueSchliessen();
    elJahrChip.focus();
  }
});

// ---------- Bedienung ----------
umschaltKnoepfe.forEach(knopf => {
  knopf.addEventListener('click', () => {
    ansicht = knopf.dataset.ansicht;
    einstellungSpeichern('verlaufAnsicht', ansicht).catch(console.error);   // für den nächsten Start merken
    verlaufAktualisieren();
  });
});

function zeitVerschieben(richtung) {   // -1 = zurück, 1 = vor
  if (ansicht === 'monat') monatStart = monatVerschieben(monatStart, richtung);
  else if (ansicht === 'jahr') jahrStart += richtung;
  else wochenStart = tageVerschieben(wochenStart, 7 * richtung);
  verlaufAktualisieren();
}

elZeitZurueck.addEventListener('click', () => zeitVerschieben(-1));
elZeitVor.addEventListener('click', () => zeitVerschieben(1));
elZeitAktuell.addEventListener('click', () => {
  // null wird beim Aktualisieren wieder auf die aktuelle Woche, den aktuellen Monat bzw. das aktuelle Jahr gesetzt
  if (ansicht === 'monat') monatStart = null;
  else if (ansicht === 'jahr') jahrStart = null;
  else wochenStart = null;
  verlaufAktualisieren();
});
