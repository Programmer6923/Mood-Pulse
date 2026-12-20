// ---------- Einstellung: ab wann die App Einträge erlaubt ----------
// Zum Testen vor dem 1.1.2027 kurz auf '2026-12-01' ändern, danach WIEDER auf '2027-01-01'.
const STARTDATUM = '2027-01-01';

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
const elNotiz = document.getElementById('notiz');
const elStatus = document.getElementById('status');

let eintrag = null;       // der Eintrag des Tages, der gerade bearbeitet wird
let statusTimer = null;
let notizTimer = null;

function zeigeStatus(text) {
  elStatus.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { elStatus.textContent = ''; }, 2000);
}

async function speichern() {
  if (!eintrag) return;
  try {
    await eintragSpeichern(eintrag);
    zeigeStatus('Gespeichert');
  } catch (fehler) {
    console.error(fehler);
    zeigeStatus('Speichern fehlgeschlagen. Bitte noch einmal versuchen.');
  }
}

// Zeigt die gewählte Zahl farbig an
function skalaAnzeigen() {
  elSkala.querySelectorAll('button').forEach(knopf => {
    const gewaehlt = Number(knopf.dataset.wert) === eintrag.stimmung;
    knopf.classList.toggle('gewaehlt', gewaehlt);
    knopf.setAttribute('aria-pressed', gewaehlt);
  });
}

// Die zehn Knöpfe 1 bis 10 aufbauen
for (let wert = 1; wert <= 10; wert++) {
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.textContent = wert;
  knopf.dataset.wert = wert;
  knopf.addEventListener('click', () => {
    if (!eintrag) return;
    // Nochmal auf dieselbe Zahl tippen nimmt die Wahl zurück (Tag zählt dann wieder als "fehlend")
    eintrag.stimmung = (eintrag.stimmung === wert) ? null : wert;
    skalaAnzeigen();
    speichern();
  });
  elSkala.appendChild(knopf);
}

// Notiz: kurz nach dem letzten Tippen automatisch speichern
elNotiz.addEventListener('input', () => {
  if (!eintrag) return;
  eintrag.notiz = elNotiz.value;
  clearTimeout(notizTimer);
  notizTimer = setTimeout(speichern, 600);
});

// Sofort speichern, wenn die App in den Hintergrund geht
document.addEventListener('visibilitychange', () => {
  if (document.hidden && eintrag) {
    clearTimeout(notizTimer);
    eintragSpeichern(eintrag).catch(console.error);
  }
});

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
}

heuteLaden();
