// Erster Start: Die App fragt nach dem Namen (Package 3.1).
// Der Name steht in der Datenbank unter der Einstellung "name". Solange keiner gespeichert ist,
// liegt die Namensabfrage über der App. Die Begrüßung mit dem Namen kommt in Package 3.2.

const elWillkommen = document.getElementById('willkommen');
const elWillkommenFormular = document.getElementById('willkommen-formular');
const elNameFeld = document.getElementById('name-feld');
const elNameWeiter = document.getElementById('name-weiter');
const elNameFehler = document.getElementById('name-fehler');
const elHauptbereich = document.querySelector('main');
const elTableiste = document.querySelector('.tabbar');

let nutzerName = null;   // der gespeicherte Name, solange keiner da ist: null

function willkommenZeigen() {
  elWillkommen.hidden = false;
  // Die App dahinter ist solange nicht bedienbar (auch nicht per Tastatur oder Screenreader)
  elHauptbereich.inert = true;
  elTableiste.inert = true;
  elNameFeld.focus();
}

function willkommenSchliessen() {
  elWillkommen.hidden = true;
  elHauptbereich.inert = false;
  elTableiste.inert = false;
}

// Der Knopf ist nur aktiv, wenn mindestens ein Zeichen (kein bloßes Leerzeichen) im Feld steht
elNameFeld.addEventListener('input', () => {
  elNameWeiter.disabled = nameBereinigen(elNameFeld.value) === '';
  elNameFehler.textContent = '';
});

// Gilt für den Knopf und für die Eingabetaste auf der Tastatur
elWillkommenFormular.addEventListener('submit', async ereignis => {
  ereignis.preventDefault();
  const name = nameBereinigen(elNameFeld.value);
  if (name === '') return;

  elNameWeiter.disabled = true;   // Doppelt-Tippen verhindern
  try {
    await einstellungSpeichern('name', name);
    nutzerName = name;
    willkommenSchliessen();
  } catch (fehler) {
    console.error(fehler);
    elNameFehler.textContent = 'Der Name konnte nicht gespeichert werden. Bitte versuche es noch einmal.';
    elNameWeiter.disabled = false;
  }
});

async function namePruefen() {
  try {
    const gespeichert = await einstellungLesen('name', null);
    if (typeof gespeichert === 'string' && nameBereinigen(gespeichert) !== '') {
      nutzerName = gespeichert;   // Name vorhanden: nichts zu fragen, die App bleibt wie sie ist
    } else {
      willkommenZeigen();
    }
  } catch (fehler) {
    // Lässt sich der Speicher nicht lesen, wird die App nicht blockiert
    console.error(fehler);
  }
}

namePruefen();
