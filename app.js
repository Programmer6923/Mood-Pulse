// ---------- Einstellung ----------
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

    // Der Graph wird bei jedem Öffnen neu gezeichnet, damit er den neuesten Stand zeigt
    if (ziel === 'tab-verlauf') verlaufAktualisieren();
  });
});

// ---------- Hilfsfunktionen für Datum ----------
// Datum als Text "JJJJ-MM-TT" in der Ortszeit des Geräts (nicht UTC)
function datumAlsText(d) {
  const monat = String(d.getMonth() + 1).padStart(2, '0');
  const tag = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${monat}-${tag}`;
}

function textAlsDatum(text) {
  const [j, m, t] = text.split('-').map(Number);
  return new Date(j, m - 1, t);
}

function datumLesbar(text) {
  return textAlsDatum(text).toLocaleDateString('de-DE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

function tageVerschieben(text, anzahl) {
  const d = textAlsDatum(text);
  d.setDate(d.getDate() + anzahl);
  return datumAlsText(d);
}

function heuteText() {
  return datumAlsText(new Date());
}

// Monat als fortlaufende Zahl (zum Vergleichen: Dezember 2026 < Januar 2027)
function monatsIndex(text) {
  const d = textAlsDatum(text);
  return d.getFullYear() * 12 + d.getMonth();
}

// ---------- Elemente ----------
const elTitel = document.getElementById('heute-titel');
const elTagwahl = document.getElementById('tagwahl-bereich');
const elTagZurueck = document.getElementById('tag-zurueck');
const elTagKalender = document.getElementById('tag-kalender');
const elTagVor = document.getElementById('tag-vor');
const elKalender = document.getElementById('kalender');
const elMonatZurueck = document.getElementById('monat-zurueck');
const elMonatTitel = document.getElementById('monat-titel');
const elMonatVor = document.getElementById('monat-vor');
const elKalenderTage = document.getElementById('kalender-tage');
const elZuHeute = document.getElementById('zu-heute');
const elHinweis = document.getElementById('heute-hinweis');
const elEingabe = document.getElementById('heute-eingabe');
const elSkala = document.getElementById('skala');
const elSkalaWert = document.getElementById('skala-wert');
const elSkalaLeeren = document.getElementById('skala-leeren');
const elNotiz = document.getElementById('notiz');
const elStatus = document.getElementById('status');
const elSpeichern = document.getElementById('speichern');

// ---------- Zustand ----------
let gewaehlt = null;      // der Tag, der gerade angezeigt wird ("JJJJ-MM-TT")
let heuteMerker = heuteText();   // merkt sich, welcher Tag beim Start "heute" war
let eintrag = null;       // der Eintrag, der gerade auf dem Bildschirm bearbeitet wird
let stand = '';           // so sah der Eintrag beim Laden bzw. letzten Speichern aus
let statusTimer = null;
let ladeZaehler = 0;      // schützt vor Durcheinander, wenn man schnell Tage wechselt
let kalenderZaehler = 0;
let kalenderMonat = null; // { jahr, monat } mit monat 0 bis 11

// ---------- Speichern-Logik ----------
function abbild() {
  return JSON.stringify([eintrag.stimmung, eintrag.notiz]);
}

function ungespeichert() {
  return eintrag !== null && abbild() !== stand;
}

// Prüft, ob es ungespeicherte Änderungen gibt, und schaltet den Knopf entsprechend
function aenderungPruefen() {
  clearTimeout(statusTimer);
  if (!eintrag) {
    elSpeichern.disabled = true;
    return;
  }
  const offen = ungespeichert();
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
    if (!elKalender.hidden) kalenderZeichnen();
  } catch (fehler) {
    console.error(fehler);
    zeigeStatus('Speichern fehlgeschlagen. Bitte noch einmal versuchen.');
  }
}

// ---------- Regler ----------
// Zeigt den Wert des Schiebereglers groß an.
// Ohne Wert (stimmung = null) steht dort "–", und der Regler ist grau.
function skalaAnzeigen() {
  const leer = eintrag.stimmung === null;
  if (!leer) elSkala.value = eintrag.stimmung;
  else elSkala.value = 5;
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

// ---------- Tag anzeigen und wechseln ----------
function navigationAktualisieren() {
  const heute = heuteText();
  elTitel.textContent = gewaehlt === heute ? 'Heute' : 'Früherer Tag';
  elTagKalender.textContent = datumLesbar(gewaehlt);
  elTagZurueck.disabled = gewaehlt <= STARTDATUM;
  elTagVor.disabled = gewaehlt >= heute;
}

async function tagLaden(datum) {
  const lauf = ++ladeZaehler;
  gewaehlt = datum;
  eintrag = null;
  aenderungPruefen();
  navigationAktualisieren();

  let geladen;
  try {
    geladen = await eintragLesen(datum);
  } catch (fehler) {
    console.error(fehler);
    elEingabe.hidden = true;
    elHinweis.hidden = false;
    elHinweis.textContent = 'Der Speicher auf diesem Gerät ist nicht erreichbar. Bitte die App neu öffnen.';
    return;
  }
  if (lauf !== ladeZaehler) return;   // inzwischen wurde ein anderer Tag gewählt

  elEingabe.hidden = false;
  elHinweis.hidden = true;
  eintrag = geladen || { datum, stimmung: null, notiz: '' };
  elNotiz.value = eintrag.notiz;
  skalaAnzeigen();
  stand = abbild();
  aenderungPruefen();
  if (!elKalender.hidden) kalenderZeichnen();
}

function tagWechseln(datum) {
  if (datum < STARTDATUM || datum > heuteText() || datum === gewaehlt) return;
  if (ungespeichert() &&
      !confirm('Du hast ungespeicherte Änderungen. Wechseln und die Änderungen verwerfen?')) {
    return;
  }
  tagLaden(datum);
}

elTagZurueck.addEventListener('click', () => tagWechseln(tageVerschieben(gewaehlt, -1)));
elTagVor.addEventListener('click', () => tagWechseln(tageVerschieben(gewaehlt, 1)));

// ---------- Kalender ----------
function kalenderOeffnen() {
  const d = textAlsDatum(gewaehlt);
  kalenderMonat = { jahr: d.getFullYear(), monat: d.getMonth() };
  elKalender.hidden = false;
  elTagKalender.setAttribute('aria-expanded', 'true');
  kalenderZeichnen();
}

function kalenderSchliessen() {
  elKalender.hidden = true;
  elTagKalender.setAttribute('aria-expanded', 'false');
}

elTagKalender.addEventListener('click', () => {
  if (elKalender.hidden) kalenderOeffnen(); else kalenderSchliessen();
});

function monatVerschieben(anzahl) {
  const d = new Date(kalenderMonat.jahr, kalenderMonat.monat + anzahl, 1);
  kalenderMonat = { jahr: d.getFullYear(), monat: d.getMonth() };
  kalenderZeichnen();
}
elMonatZurueck.addEventListener('click', () => monatVerschieben(-1));
elMonatVor.addEventListener('click', () => monatVerschieben(1));

elZuHeute.addEventListener('click', () => {
  tagWechseln(heuteText());
  kalenderSchliessen();
});

async function kalenderZeichnen() {
  const lauf = ++kalenderZaehler;
  const { jahr, monat } = kalenderMonat;
  const erster = new Date(jahr, monat, 1);
  const tageImMonat = new Date(jahr, monat + 1, 0).getDate();
  const versatz = (erster.getDay() + 6) % 7;   // Woche beginnt am Montag
  const heute = heuteText();

  elMonatTitel.textContent = erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const monatNr = jahr * 12 + monat;
  elMonatZurueck.disabled = monatNr <= monatsIndex(STARTDATUM);
  elMonatVor.disabled = monatNr >= monatsIndex(heute);

  // Welche Tage dieses Monats haben schon einen Eintrag?
  let eintraege = [];
  try {
    eintraege = await eintraegeLesen(
      datumAlsText(erster),
      datumAlsText(new Date(jahr, monat, tageImMonat))
    );
  } catch (fehler) {
    console.error(fehler);
  }
  if (lauf !== kalenderZaehler) return;
  const nachDatum = new Map(eintraege.map(e => [e.datum, e]));

  elKalenderTage.replaceChildren();
  for (let i = 0; i < versatz; i++) {
    elKalenderTage.appendChild(document.createElement('span'));   // leere Felder vor dem 1.
  }
  for (let tag = 1; tag <= tageImMonat; tag++) {
    const text = datumAlsText(new Date(jahr, monat, tag));
    const e = nachDatum.get(text);
    const hatWert = !!e && e.stimmung !== null;
    const hatNotiz = !!e && !hatWert && e.notiz.trim() !== '';

    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.textContent = tag;
    knopf.disabled = text < STARTDATUM || text > heute;
    knopf.classList.toggle('ist-heute', text === heute);
    knopf.classList.toggle('gewaehlt', text === gewaehlt);
    knopf.classList.toggle('hat-wert', hatWert);
    knopf.classList.toggle('hat-notiz', hatNotiz);
    knopf.setAttribute('aria-label',
      datumLesbar(text) + (hatWert ? `, Stimmung ${e.stimmung}` : hatNotiz ? ', nur Notiz' : ''));
    knopf.addEventListener('click', () => {
      tagWechseln(text);
      kalenderSchliessen();
    });
    elKalenderTage.appendChild(knopf);
  }
}

// ---------- Start ----------
function startAnzeigen() {
  const heute = heuteText();
  heuteMerker = heute;

  // Vor dem Startdatum gibt es noch nichts einzutragen
  if (heute < STARTDATUM) {
    elTagwahl.hidden = true;
    elEingabe.hidden = true;
    elHinweis.hidden = false;
    elHinweis.textContent = `Mood Pulse startet am ${datumLesbar(STARTDATUM)}. Ab dann kannst du hier jeden Tag deine Stimmung eintragen.`;
    return;
  }
  tagLaden(heute);
}

// Wenn die App über Mitternacht offen blieb: Ansicht auf den neuen Tag bringen
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const neu = heuteText();
  if (neu === heuteMerker) return;

  const warHeute = gewaehlt === heuteMerker;
  heuteMerker = neu;
  if (!eintrag && elEingabe.hidden) {
    startAnzeigen();                       // z. B. Startdatum ist inzwischen erreicht
  } else if (warHeute && !ungespeichert()) {
    tagLaden(neu);
  } else if (gewaehlt) {
    navigationAktualisieren();
  }
});

startAnzeigen();
