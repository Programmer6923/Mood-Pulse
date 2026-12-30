// Einstellungen-Tab (Phase 4): Design (4.2) und Schriftgröße (4.3).
//
// Jede Auswahl-Einstellung funktioniert gleich: Es gibt eine Reihe Knöpfe, ein Tipp wendet die Wahl
// sofort an und speichert sie in der Datenbank. Beim Start wird sie wieder geladen.
// Zusätzlich liegt eine schnelle Kopie in localStorage, die index.html ganz am Anfang liest,
// damit beim Start nichts kurz in der falschen Farbe oder Größe aufblitzt. Maßgeblich ist die Datenbank.

function auswahlEinstellung({ schluessel, kopie, werte, standard, attribut, anwenden, meldungId, erfolg, fehler }) {
  const knoepfe = document.querySelectorAll(`[data-${attribut}]`);
  const elMeldung = document.getElementById(meldungId);
  let meldungTimer = null;

  function meldung(text) {
    elMeldung.textContent = text;
    clearTimeout(meldungTimer);
    if (text) meldungTimer = setTimeout(() => { elMeldung.textContent = ''; }, 4000);
  }

  // Wendet die Wahl an, merkt sich die schnelle Kopie und markiert den passenden Knopf
  function setzen(wert) {
    anwenden(wert);
    try { localStorage.setItem(kopie, wert); } catch (problem) { /* nur die schnelle Kopie, nicht schlimm */ }
    knoepfe.forEach(knopf => {
      const aktiv = knopf.dataset[attribut] === wert;
      knopf.classList.toggle('aktiv', aktiv);
      knopf.setAttribute('aria-pressed', aktiv);
    });
  }

  knoepfe.forEach(knopf => {
    knopf.addEventListener('click', async () => {
      const wert = knopf.dataset[attribut];
      setzen(wert);   // sofort sichtbar, dann speichern
      try {
        await einstellungSpeichern(schluessel, wert);
        meldung(erfolg);
      } catch (problem) {
        console.error(problem);
        meldung(fehler);
      }
    });
  });

  // Beim Start: gespeicherte Wahl laden. Lässt sich die Datenbank nicht lesen, bleibt der Stand
  // aus der schnellen Kopie unverändert.
  einstellungLesen(schluessel, standard)
    .then(wert => setzen(werte.includes(wert) ? wert : standard))
    .catch(problem => console.error(problem));
}

// ---------- Design: System, Hell oder Dunkel ----------
auswahlEinstellung({
  schluessel: 'design',
  kopie: 'design',
  werte: ['system', 'hell', 'dunkel'],
  standard: 'system',
  attribut: 'design',
  // "hell" und "dunkel" setzen die Farben fest, "system" folgt dem iPhone
  anwenden: wert => {
    const wurzel = document.documentElement;
    if (wert === 'hell' || wert === 'dunkel') wurzel.setAttribute('data-theme', wert);
    else wurzel.removeAttribute('data-theme');
  },
  meldungId: 'design-meldung',
  erfolg: 'Design gespeichert',
  fehler: 'Das Design konnte nicht gespeichert werden und gilt nur, bis du die App schließt.'
});

// ---------- Schriftgröße: Klein, Normal, Groß, Sehr groß ----------
// Die Größen selbst stehen in style.css (--schrift-basis). Alle Texte in der App richten sich danach.
auswahlEinstellung({
  schluessel: 'schriftgroesse',
  kopie: 'schrift',
  werte: ['klein', 'normal', 'gross', 'sehrgross'],
  standard: 'normal',
  attribut: 'schrift',
  anwenden: wert => {
    const wurzel = document.documentElement;
    if (wert === 'normal') wurzel.removeAttribute('data-schrift');
    else wurzel.setAttribute('data-schrift', wert);
  },
  meldungId: 'schrift-meldung',
  erfolg: 'Schriftgröße gespeichert',
  fehler: 'Die Schriftgröße konnte nicht gespeichert werden und gilt nur, bis du die App schließt.'
});
