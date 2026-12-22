// Rechenfunktionen für Wochen, Monate und Durchschnitte.
// Sie greifen nur auf die Datumsfunktionen aus app.js zu und berühren die Seite nicht.
// Wichtig: Tage ohne Eintrag oder ohne gewählte Zahl (stimmung = null) fließen NIE in Durchschnitte ein.

// Montag der Woche, in der "text" liegt
function montagVon(text) {
  const wochentag = (textAlsDatum(text).getDay() + 6) % 7;   // Montag = 0 ... Sonntag = 6
  return tageVerschieben(text, -wochentag);
}

// Kalenderwoche nach ISO 8601 (Woche 1 ist die mit dem ersten Donnerstag des Jahres)
function kalenderwoche(text) {
  const d = textAlsDatum(text);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));   // Donnerstag derselben Woche
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

function ersterVomMonat(text) {
  return text.slice(0, 8) + '01';
}

function monatsende(text) {
  const d = textAlsDatum(text);
  return datumAlsText(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

// Erster Tag des Monats, der "anzahl" Monate vor oder nach dem Monat von "text" liegt
function monatVerschieben(text, anzahl) {
  const d = textAlsDatum(text);
  return datumAlsText(new Date(d.getFullYear(), d.getMonth() + anzahl, 1));
}

// Durchschnitt pro Kalenderwoche für einen Monat.
// Pro Woche zählen nur die Tage, die in diesem Monat liegen (die Randwochen sind also verkürzt).
// start: erster Tag des Monats, eintraege: Einträge des Monats aus der Datenbank.
// Ergebnis: eine Liste in zeitlicher Reihenfolge mit { montag, von, bis, anzahl, mittel }.
// "mittel" ist null, wenn die Woche keinen einzigen Wert hat (Lücke im Graphen).
function wochenMittel(start, eintraege) {
  const ende = monatsende(start);
  const gruppen = new Map();   // merkt sich die Einfügereihenfolge, also die zeitliche

  for (let tag = start; tag <= ende; tag = tageVerschieben(tag, 1)) {
    const montag = montagVon(tag);
    let g = gruppen.get(montag);
    if (!g) {
      g = { montag, von: tag, bis: tag, summe: 0, anzahl: 0 };
      gruppen.set(montag, g);
    }
    g.bis = tag;
  }

  for (const e of eintraege) {
    if (e.stimmung === null || e.stimmung === undefined) continue;   // fehlende Tage ignorieren
    const g = gruppen.get(montagVon(e.datum));
    if (g && e.datum >= start && e.datum <= ende) {
      g.summe += e.stimmung;
      g.anzahl += 1;
    }
  }

  return [...gruppen.values()].map(g => ({
    montag: g.montag,
    von: g.von,
    bis: g.bis,
    anzahl: g.anzahl,
    mittel: g.anzahl > 0 ? g.summe / g.anzahl : null
  }));
}

// Zahl mit einer Nachkommastelle und deutschem Komma, z. B. 6,5
function mittelText(zahl) {
  return zahl.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Durchschnitt pro Monat für ein ganzes Jahr (Package 2.4).
// Gerechnet wird über alle Tage mit Wert in diesem Monat, nicht über die Wochendurchschnitte.
// Tage ohne Eintrag oder ohne gewählte Zahl (stimmung = null) zählen nicht mit.
// Ergebnis: immer 12 Einträge { monat (1 bis 12), anzahl, mittel }, "mittel" ist null ohne Werte.
function monatsMittel(jahr, eintraege) {
  const summe = new Array(12).fill(0);
  const anzahl = new Array(12).fill(0);

  for (const e of eintraege) {
    if (e.stimmung === null || e.stimmung === undefined) continue;
    if (Number(e.datum.slice(0, 4)) !== jahr) continue;
    const i = Number(e.datum.slice(5, 7)) - 1;
    summe[i] += e.stimmung;
    anzahl[i] += 1;
  }

  return summe.map((s, i) => ({
    monat: i + 1,
    anzahl: anzahl[i],
    mittel: anzahl[i] > 0 ? s / anzahl[i] : null
  }));
}

// ---------- Jahr wechseln (Package 2.6) ----------
function begrenzen(wert, min, max) {
  return wert < min ? min : wert > max ? max : wert;
}

// Das Jahr einer Woche ist das Jahr ihres Donnerstags (wie bei der ISO-Kalenderwoche).
// So gehört die Woche 28.12. bis 3.1. zu dem Jahr, in dem die meisten ihrer Tage liegen.
function jahrDerWoche(montag) {
  return Number(tageVerschieben(montag, 3).slice(0, 4));
}

// Welche Woche zeigt die Wochenansicht, wenn man das Jahr wechselt?
// Die Woche um denselben Kalendertag im neuen Jahr, begrenzt auf die erlaubten Wochen.
function wocheInJahr(montag, jahr, ersteWoche, aktuelleWoche) {
  const donnerstag = textAlsDatum(tageVerschieben(montag, 3));
  let ziel = montagVon(datumAlsText(new Date(jahr, donnerstag.getMonth(), donnerstag.getDate())));
  const j = jahrDerWoche(ziel);
  if (j < jahr) ziel = tageVerschieben(ziel, 7);        // Randfall am Jahreswechsel: ins gewählte Jahr schieben
  else if (j > jahr) ziel = tageVerschieben(ziel, -7);
  return begrenzen(ziel, ersteWoche, aktuelleWoche);
}

// Welcher Monat in der Monatsansicht? Derselbe Monat im neuen Jahr, begrenzt auf die erlaubten Monate.
function monatInJahr(monatStart, jahr, ersterMonat, aktuellerMonat) {
  const d = textAlsDatum(monatStart);
  return begrenzen(datumAlsText(new Date(jahr, d.getMonth(), 1)), ersterMonat, aktuellerMonat);
}

// ---------- Name (Phase 3) ----------
// Entfernt Leerzeichen am Anfang und Ende und ersetzt mehrfache Leerzeichen durch eines.
function nameBereinigen(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

// ---------- Profilbild (Package 3.3) ----------
// Größtes zentriertes Quadrat in einem Bild: Startpunkt (sx, sy) und Seitenlänge in Pixeln.
function quadratAusschnitt(breite, hoehe) {
  const seite = Math.min(breite, hoehe);
  return {
    sx: Math.floor((breite - seite) / 2),
    sy: Math.floor((hoehe - seite) / 2),
    seite
  };
}

// Erster Buchstabe des Namens in Großbuchstaben, für den Kreis ohne Foto.
// Array.from zählt auch Emojis als ein Zeichen. Ohne Namen kommt ein Punkt.
function anfangsbuchstabe(name) {
  const text = name === null || name === undefined ? '' : nameBereinigen(name);
  const erstes = Array.from(text)[0];
  return erstes ? erstes.toLocaleUpperCase('de-DE') : '•';
}
