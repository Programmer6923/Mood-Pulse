// Profilbild (Package 3.3): Foto wählen, quadratisch verkleinern und in der Datenbank speichern.
// Das Foto bleibt auf dem Gerät. Gespeichert wird ein kleines JPEG als Text (Einstellung "profilbild").
// Rechenhilfen (Ausschnitt, Anfangsbuchstabe) stehen in auswertung.js.

const elAvatarKlein = document.getElementById('avatar-klein');
const elAvatarGross = document.getElementById('avatar-gross');
const elBildWaehlen = document.getElementById('bild-waehlen');
const elBildEntfernen = document.getElementById('bild-entfernen');
const elBildDatei = document.getElementById('bild-datei');
const elBildMeldung = document.getElementById('bild-meldung');

const BILD_GROESSE = 320;                  // gespeichert wird höchstens ein Quadrat von 320 x 320 Pixeln
const BILD_MAX_BYTES = 30 * 1024 * 1024;   // größere Dateien werden abgelehnt

let profilbild = null;   // das gespeicherte Bild als Text (data:image/...), ohne Foto: null
let bildMeldungTimer = null;

function bildMeldung(text, dauerhaft = false) {
  elBildMeldung.textContent = text;
  clearTimeout(bildMeldungTimer);
  if (text && !dauerhaft) bildMeldungTimer = setTimeout(() => { elBildMeldung.textContent = ''; }, 3000);
}

// Füllt einen Kreis mit dem Foto oder, ohne Foto, mit dem Anfangsbuchstaben des Namens
function avatarFuellen(element) {
  element.replaceChildren();
  if (profilbild) {
    const bild = document.createElement('img');
    bild.alt = '';
    bild.src = profilbild;
    element.appendChild(bild);
  } else {
    const buchstabe = document.createElement('span');
    buchstabe.textContent = anfangsbuchstabe(nutzerName);
    element.appendChild(buchstabe);
  }
}

// Wird aufgerufen, wenn sich Foto oder Name ändern
function avatarAktualisieren() {
  avatarFuellen(elAvatarKlein);
  avatarFuellen(elAvatarGross);
  elBildEntfernen.hidden = profilbild === null;
  elBildWaehlen.textContent = profilbild === null ? 'Foto auswählen' : 'Anderes Foto wählen';
  elAvatarGross.setAttribute('aria-label', profilbild === null ? 'Kein Profilbild, Anfangsbuchstabe des Namens' : 'Dein Profilbild');
}

// Macht aus einem Foto ein kleines, quadratisches JPEG (zentrierter Ausschnitt) und liefert es als Text.
// Gedrehte Handyfotos richtet der Browser beim Zeichnen selbst richtig aus.
async function bildVerkleinern(datei) {
  const adresse = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = adresse;
    await bild.decode();

    const { sx, sy, seite } = quadratAusschnitt(bild.naturalWidth, bild.naturalHeight);
    const zielGroesse = Math.min(BILD_GROESSE, seite);   // kleine Bilder werden nicht aufgeblasen
    const leinwand = document.createElement('canvas');
    leinwand.width = zielGroesse;
    leinwand.height = zielGroesse;

    const stift = leinwand.getContext('2d');
    stift.fillStyle = '#FFFFFF';                // Hintergrund für Bilder mit durchsichtigen Stellen
    stift.fillRect(0, 0, zielGroesse, zielGroesse);
    stift.imageSmoothingQuality = 'high';
    stift.drawImage(bild, sx, sy, seite, seite, 0, 0, zielGroesse, zielGroesse);
    return leinwand.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

elBildWaehlen.addEventListener('click', () => elBildDatei.click());

elBildDatei.addEventListener('change', async () => {
  const datei = elBildDatei.files[0];
  elBildDatei.value = '';   // damit dasselbe Foto später noch einmal gewählt werden kann
  if (!datei) return;

  if (!datei.type.startsWith('image/')) {
    bildMeldung('Das ist kein Bild. Bitte wähle ein Foto aus.');
    return;
  }
  if (datei.size > BILD_MAX_BYTES) {
    bildMeldung('Das Foto ist zu groß. Bitte wähle ein kleineres.');
    return;
  }

  bildMeldung('Foto wird verarbeitet …', true);
  try {
    const neu = await bildVerkleinern(datei);
    await einstellungSpeichern('profilbild', neu);
    profilbild = neu;
    avatarAktualisieren();
    bildMeldung('Foto gespeichert');
  } catch (fehler) {
    console.error(fehler);
    bildMeldung('Das Foto konnte nicht verarbeitet werden. Bitte versuche ein anderes.');
  }
});

elBildEntfernen.addEventListener('click', async () => {
  try {
    await einstellungLoeschen('profilbild');
    profilbild = null;
    avatarAktualisieren();
    bildMeldung('Foto entfernt');
  } catch (fehler) {
    console.error(fehler);
    bildMeldung('Das Foto konnte nicht entfernt werden. Bitte versuche es noch einmal.');
  }
});

// Beim Start: gespeichertes Foto laden. Nur echte Bild-Texte werden akzeptiert.
einstellungLesen('profilbild', null)
  .then(wert => { if (typeof wert === 'string' && wert.startsWith('data:image/')) profilbild = wert; })
  .catch(fehler => console.error(fehler))
  .finally(avatarAktualisieren);

// ---------- Name ändern (Package 3.4) ----------
const elNameFormular = document.getElementById('name-formular');
const elNameAendernFeld = document.getElementById('name-aendern-feld');
const elNameAendernSpeichern = document.getElementById('name-aendern-speichern');
const elNameAendernMeldung = document.getElementById('name-aendern-meldung');
let nameMeldungTimer = null;

function nameMeldung(text) {
  elNameAendernMeldung.textContent = text;
  clearTimeout(nameMeldungTimer);
  if (text) nameMeldungTimer = setTimeout(() => { elNameAendernMeldung.textContent = ''; }, 3000);
}

// Zeigt den gespeicherten Namen im Feld (willkommen.js ruft das auf, wenn der Name geladen oder geändert wurde)
function nameFeldAktualisieren() {
  elNameAendernFeld.value = nutzerName === null ? '' : nutzerName;
  elNameAendernSpeichern.disabled = true;
}

// Speichern ist nur möglich, wenn der Name nicht leer ist und sich vom gespeicherten unterscheidet
function nameAenderungPruefen() {
  const name = nameBereinigen(elNameAendernFeld.value);
  elNameAendernSpeichern.disabled = name === '' || name === nutzerName;
}
elNameAendernFeld.addEventListener('input', nameAenderungPruefen);

// Gilt für den Knopf und für die Eingabetaste auf der Tastatur
elNameFormular.addEventListener('submit', async ereignis => {
  ereignis.preventDefault();
  const name = nameBereinigen(elNameAendernFeld.value);
  if (name === '' || name === nutzerName) return;

  elNameAendernSpeichern.disabled = true;   // Doppelt-Tippen verhindern
  try {
    await nameSpeichern(name);              // aktualisiert Begrüßung, Kreis und dieses Feld
    nameMeldung('Name gespeichert');
  } catch (fehler) {
    console.error(fehler);
    nameMeldung('Der Name konnte nicht gespeichert werden. Bitte versuche es noch einmal.');
    nameAenderungPruefen();
  }
});
