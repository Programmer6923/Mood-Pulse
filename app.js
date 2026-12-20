// ---------- Einstellung: ab wann die App Einträge erlaubt ----------
// Erster Tag, für den Einträge möglich sind (Format JJJJ-MM-TT).
const STARTDATUM = '2026-12-20';

// ---------- Tab-Wechsel ----------
const knoepfe = document.querySelectorAll('.tabknopf');
const bereiche = document.querySelectorAll('.tab');

knoepfe.forEach(knopf => {
  knopf.addEventListener('click', () => {
    const ziel = knopf.dataset.ziel;
    knoepfe.forEach(k => k.classList.toggle('aktiv', k === knopf));
    bereiche.forEach(b => b.classList.toggle('aktiv', b.id === ziel));
  });
});

// ---------- Hilfsfunktionen für Datum ----------
// Datum als Text "JJJJ-MM-TT" in der Ortszeit des Geräts (nicht UTC)
function datumAlsText(d) {
  const monat = String(d.getMonth() + 1).padStart(2, '0');
  const tag = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${monat}-${tag}`;
}

function datumLesbar(text) {
  const [j, m, t] = text.split('-').map(Number);
  return new Date(j, m - 1, t).toLocaleDateString('de-DE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

// ---------- Tab "Heute" ----------
const elDatum = document.getElementById('heute-datum');
const elHinweis = document.getElementById('heute-hinweis');
const elEingabe = document.getElementById('heute-eingabe');
const elSkala = document.getElementById('skala');
const elSkalaWert = document.getElementById('skala-wert');
const elSkalaLeeren = document.getElementById('skala-leeren');
const elNotiz = document.getElementById('notiz');
const elStatus = document.getElementById('status');
const elSpeichern = document.getElementById('speichern');

let eintrag = null;       // der Eintrag, der gerade auf dem Bildschirm bearbeitet wird
let stand = '';           // so sah der Eintrag beim Laden bzw. letzten Speichern aus
let statusTimer = null;

function abbild() {
  return JSON.stringify([eintrag.stimmung, eintrag.notiz]);
}

// Prüft, ob es ungespeicherte Änderungen gibt, und schaltet den Knopf entsprechend
function aenderungPruefen() {
  clearTimeout(statusTimer);
  const offen = abbild() !== stand;
  elSpeichern.disabled = !offen;
  elStatus.textContent = offen ? 'Noch nicht gespeichert' : '';
}

function zeigeStatus(text) {
  elStatus.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { elStatus.textContent = ''; }, 2500);
}

// Wird nur durch Klick auf "Speichern" ausgelöst
async function speichern() {
  if (!eintrag) return;
  try {
    await eintragSpeichern(eintrag);
    stand = abbild();
    aenderungPruefen();
    zeigeStatus('Gespeichert');
  } catch (fehler) {
    console.error(fehler);
    zeigeStatus('Speichern fehlgeschlagen. Bitte noch einmal versuchen.');
  }
}

// Zeigt den Wert des Schiebereglers groß an.
// Ohne Wert (stimmung = null) steht dort "–", und der Regler ist grau.
function skalaAnzeigen() {
  const leer = eintrag.stimmung === null;
  if (!leer) elSkala.value = eintrag.stimmung;
  elSkala.classList.toggle('leer', leer);
  elSkalaWert.classList.toggle('leer', leer);
  elSkalaWert.textContent = leer ? '–' : eintrag.stimmung;
  elSkala.setAttribute('aria-valuetext', leer ? 'noch nicht gewählt' : `${eintrag.stimmung} von 10`);
  elSkalaLeeren.hidden = leer;
}

function stimmungUebernehmen() {
  if (!eintrag) return;
  eintrag.stimmung = Number(elSkala.value);
  skalaAnzeigen();
  aenderungPruefen();
}

// Beim Ziehen: Anzeige live aktualisieren (gespeichert wird noch nicht)
elSkala.addEventListener('input', stimmungUebernehmen);
// Antippen des Reglers ohne Ziehen (z. B. genau auf der Startposition) zählt auch als Eingabe
elSkala.addEventListener('pointerup', () => {
  if (eintrag && eintrag.stimmung === null) stimmungUebernehmen();
});

// Wahl zurücknehmen: Der Tag zählt dann wieder als "fehlend" (nach dem Speichern)
elSkalaLeeren.addEventListener('click', () => {
  if (!eintrag) return;
  eintrag.stimmung = null;
  elSkala.value = 5;
  skalaAnzeigen();
  aenderungPruefen();
});

// Notiz tippen: nur merken, nicht speichern
elNotiz.addEventListener('input', () => {
  if (!eintrag) return;
  eintrag.notiz = elNotiz.value;
  aenderungPruefen();
});

elSpeichern.addEventListener('click', speichern);

async function heuteLaden() {
  const heute = datumAlsText(new Date());
  elDatum.textContent = datumLesbar(heute);

  // Vor dem Startdatum gibt es noch nichts einzutragen
  if (heute < STARTDATUM) {
    elEingabe.hidden = true;
    elHinweis.hidden = false;
    elHinweis.textContent = `Mood Pulse startet am ${datumLesbar(STARTDATUM)}. Ab dann kannst du hier jeden Tag deine Stimmung eintragen.`;
    return;
  }

  try {
    eintrag = (await eintragLesen(heute)) || { datum: heute, stimmung: null, notiz: '' };
  } catch (fehler) {
    console.error(fehler);
    elEingabe.hidden = true;
    elHinweis.hidden = false;
    elHinweis.textContent = 'Der Speicher auf diesem Gerät ist nicht erreichbar. Bitte die App neu öffnen.';
    return;
  }

  elNotiz.value = eintrag.notiz;
  skalaAnzeigen();
  stand = abbild();
  aenderungPruefen();
}

heuteLaden();
