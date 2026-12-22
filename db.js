// Datenbank im Browser (IndexedDB). Die Daten bleiben auf deinem Gerät.
//
// Zwei Bereiche ("Stores"):
//  1. "eintraege": pro Tag genau ein Eintrag, Schlüssel ist das Datum, z. B. "2027-01-01".
//       { datum: "2027-01-01", stimmung: 7, notiz: "Guter Tag" }
//     "stimmung" ist null, solange für den Tag noch keine Zahl gewählt wurde.
//  2. "einstellungen": Schlüssel und Wert, z. B. "verlaufAnsicht" = "monat" (ab Package 2.5).
//
// Datenbank-Version 1 hatte nur die Einträge, Version 2 kommt mit den Einstellungen dazu.
// Beim Update auf eine neue Version bleiben alle vorhandenen Einträge unverändert erhalten.

const DB_NAME = 'mood-pulse';
const DB_VERSION = 2;
const STORE = 'eintraege';
const STORE_EINSTELLUNGEN = 'einstellungen';

let dbVersprechen = null;   // merkt sich die Verbindung, damit sie nur einmal geöffnet wird

function dbOeffnen() {
  if (dbVersprechen) return dbVersprechen;

  dbVersprechen = new Promise((resolve, reject) => {
    const anfrage = indexedDB.open(DB_NAME, DB_VERSION);

    // Läuft nur, wenn die Datenbank neu angelegt oder auf eine höhere Version gebracht wird.
    // Es wird nur angelegt, was noch fehlt. Bestehende Daten werden nie angefasst.
    anfrage.onupgradeneeded = () => {
      const db = anfrage.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'datum' });
      }
      if (!db.objectStoreNames.contains(STORE_EINSTELLUNGEN)) {
        db.createObjectStore(STORE_EINSTELLUNGEN);   // der Schlüssel wird beim Speichern mitgegeben
      }
    };

    // Ist die App noch in einem zweiten Fenster in alter Version offen, wartet das Update darauf
    anfrage.onblocked = () => {
      console.warn('Datenbank-Update wartet: Bitte andere Fenster oder Tabs mit Mood Pulse schließen.');
    };

    anfrage.onsuccess = () => {
      const db = anfrage.result;
      // Wenn eine neuere Version der App ein Update braucht, Verbindung freigeben
      db.onversionchange = () => {
        db.close();
        dbVersprechen = null;
      };
      resolve(db);
    };

    anfrage.onerror = () => {
      dbVersprechen = null;
      reject(anfrage.error);
    };
  });

  return dbVersprechen;
}

// ---------- Einträge ----------
async function eintragLesen(datum) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const anfrage = db.transaction(STORE).objectStore(STORE).get(datum);
    anfrage.onsuccess = () => resolve(anfrage.result || null);
    anfrage.onerror = () => reject(anfrage.error);
  });
}

async function eintragSpeichern(eintrag) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const aktion = db.transaction(STORE, 'readwrite');
    aktion.objectStore(STORE).put(eintrag);   // legt an oder überschreibt
    aktion.oncomplete = () => resolve();
    aktion.onerror = () => reject(aktion.error);
  });
}

// Alle Einträge von "von" bis "bis" (jeweils einschließlich), z. B. für Kalender und Graphen.
// Das Datum als Text "JJJJ-MM-TT" lässt sich korrekt nach Datum sortieren und vergleichen.
async function eintraegeLesen(von, bis) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const anfrage = db.transaction(STORE).objectStore(STORE)
      .getAll(IDBKeyRange.bound(von, bis));
    anfrage.onsuccess = () => resolve(anfrage.result);
    anfrage.onerror = () => reject(anfrage.error);
  });
}

// ---------- Einstellungen ----------
// Liefert den gespeicherten Wert oder "standard", wenn noch nichts gespeichert wurde.
async function einstellungLesen(schluessel, standard = null) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const anfrage = db.transaction(STORE_EINSTELLUNGEN).objectStore(STORE_EINSTELLUNGEN).get(schluessel);
    anfrage.onsuccess = () => resolve(anfrage.result === undefined ? standard : anfrage.result);
    anfrage.onerror = () => reject(anfrage.error);
  });
}

async function einstellungSpeichern(schluessel, wert) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const aktion = db.transaction(STORE_EINSTELLUNGEN, 'readwrite');
    aktion.objectStore(STORE_EINSTELLUNGEN).put(wert, schluessel);
    aktion.oncomplete = () => resolve();
    aktion.onerror = () => reject(aktion.error);
  });
}

// Entfernt eine Einstellung ganz (z. B. das Profilbild)
async function einstellungLoeschen(schluessel) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const aktion = db.transaction(STORE_EINSTELLUNGEN, 'readwrite');
    aktion.objectStore(STORE_EINSTELLUNGEN).delete(schluessel);
    aktion.oncomplete = () => resolve();
    aktion.onerror = () => reject(aktion.error);
  });
}
