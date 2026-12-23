// Erster Start: Die App fragt nach dem Namen (Package 3.1).
// Der Name steht in der Datenbank unter der Einstellung "name". Solange keiner gespeichert ist,
// liegt die Namensabfrage über der App. Mit dem Namen wird oben im Heute-Tab begrüßt (Package 3.2).

const elWillkommen = document.getElementById('willkommen');
const elWillkommenFormular = document.getElementById('willkommen-formular');
const elNameFeld = document.getElementById('name-feld');
const elNameWeiter = document.getElementById('name-weiter');
const elNameFehler = document.getElementById('name-fehler');
const elBegruessung = document.getElementById('begruessung');
const elBegruessungszeile = document.getElementById('begruessungszeile');
const elHauptbereich = document.querySelector('main');
const elTableiste = document.querySelector('.tabbar');

let nutzerName = null;   // der gespeicherte Name, solange keiner da ist: null

// Der Text der Begrüßung. Der Name wird mit Komma angehängt (Übersetzung folgt in Phase 4).
const BEGRUESSUNG = 'Schön, dass du da bist';

// Zeigt die Begrüßung mit dem aktuellen Namen. Ohne Namen bleibt sie ausgeblendet.
// textContent statt innerHTML, damit ein eingegebener Name nie als Code gelesen wird.
function begruessungAktualisieren() {
  if (nutzerName === null) {
    elBegruessungszeile.hidden = true;
  } else {
    elBegruessung.textContent = `${BEGRUESSUNG}, ${nutzerName}`;
    elBegruessungszeile.hidden = false;
  }
  // Der Kreis neben der Begrüßung zeigt das Foto oder den Anfangsbuchstaben (profil.js)
  if (typeof avatarAktualisieren === 'function') avatarAktualisieren();
  // Das Namensfeld in den Einstellungen zeigt den gespeicherten Namen (profil.js)
  if (typeof nameFeldAktualisieren === 'function') nameFeldAktualisieren();
}

// Speichert den Namen und aktualisiert Begrüßung, Kreis und das Namensfeld in den Einstellungen.
// Wird von der Namensabfrage und von den Einstellungen genutzt. Bei einem Fehler bleibt alles beim Alten.
async function nameSpeichern(name) {
  await einstellungSpeichern('name', name);
  nutzerName = name;
  begruessungAktualisieren();
}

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
    await nameSpeichern(name);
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
      nutzerName = gespeichert;   // Name vorhanden: nichts zu fragen, die App begrüßt mit dem Namen
      begruessungAktualisieren();
    } else {
      willkommenZeigen();
    }
  } catch (fehler) {
    // Lässt sich der Speicher nicht lesen, wird die App nicht blockiert
    console.error(fehler);
  }
}

namePruefen();
