// Einstellungen-Tab (Phase 4). Package 4.2: Design Hell, Dunkel oder System.
// Die Wahl steht in der Datenbank unter "design" ('system', 'hell' oder 'dunkel').
// Zusätzlich liegt eine schnelle Kopie in localStorage, die index.html ganz am Anfang liest,
// damit beim Start nichts kurz in der falschen Farbe aufblitzt. Maßgeblich ist immer die Datenbank.

const DESIGN_WERTE = ['system', 'hell', 'dunkel'];
const elDesignKnoepfe = document.querySelectorAll('[data-design]');
const elDesignMeldung = document.getElementById('design-meldung');

let designMeldungTimer = null;

function designMeldung(text) {
  elDesignMeldung.textContent = text;
  clearTimeout(designMeldungTimer);
  if (text) designMeldungTimer = setTimeout(() => { elDesignMeldung.textContent = ''; }, 4000);
}

// Wendet das Design an: "hell" und "dunkel" setzen die Farben fest, "system" folgt dem iPhone
function designAnwenden(wert) {
  const wurzel = document.documentElement;
  if (wert === 'hell' || wert === 'dunkel') wurzel.setAttribute('data-theme', wert);
  else wurzel.removeAttribute('data-theme');

  try { localStorage.setItem('design', wert); } catch (fehler) { /* nur die schnelle Kopie, nicht schlimm */ }

  elDesignKnoepfe.forEach(knopf => {
    const aktiv = knopf.dataset.design === wert;
    knopf.classList.toggle('aktiv', aktiv);
    knopf.setAttribute('aria-pressed', aktiv);
  });
}

elDesignKnoepfe.forEach(knopf => {
  knopf.addEventListener('click', async () => {
    const wert = knopf.dataset.design;
    designAnwenden(wert);   // sofort sichtbar, dann speichern
    try {
      await einstellungSpeichern('design', wert);
      designMeldung('Design gespeichert');
    } catch (fehler) {
      console.error(fehler);
      designMeldung('Das Design konnte nicht gespeichert werden und gilt nur, bis du die App schließt.');
    }
  });
});

// Beim Start: gespeichertes Design laden. Lässt sich die Datenbank nicht lesen, bleibt der Stand
// aus der schnellen Kopie unverändert.
einstellungLesen('design', 'system')
  .then(wert => designAnwenden(DESIGN_WERTE.includes(wert) ? wert : 'system'))
  .catch(fehler => console.error(fehler));
