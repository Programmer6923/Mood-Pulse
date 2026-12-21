// Datenbank im Browser (IndexedDB). Die Daten bleiben auf deinem Gerät.
// Pro Tag gibt es genau einen Eintrag, der Schlüssel ist das Datum, z. B. "2027-01-01".
//   { datum: "2027-01-01", stimmung: 7, notiz: "Guter Tag" }
// "stimmung" ist null, solange für den Tag noch keine Zahl gewählt wurde.

const DB_NAME = 'mood-pulse';
const DB_VERSION = 1;
const STORE = 'eintraege';

let dbVerbindung = null;

function dbOeffnen() {
  if (dbVerbindung) return Promise.resolve(dbVerbindung);

  return new Promise((resolve, reject) => {
    const anfrage = indexedDB.open(DB_NAME, DB_VERSION);

    // Läuft nur beim allerersten Start: legt den "Schrank" für die Einträge an
    anfrage.onupgradeneeded = () => {
      anfrage.result.createObjectStore(STORE, { keyPath: 'datum' });
    };
    anfrage.onsuccess = () => {
      dbVerbindung = anfrage.result;
      resolve(dbVerbindung);
    };
    anfrage.onerror = () => reject(anfrage.error);
  });
}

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

// Alle Einträge von "von" bis "bis" (jeweils einschließlich), z. B. für die Kalenderansicht.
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
