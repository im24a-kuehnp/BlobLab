import { BLOB_TYPES } from '../../simulation/blobTypes.js';

const KEY = 'bloblab-entdeckt';

/** Entdeckte Arten bleiben im Browser gespeichert. Ohne Speicher (z. B. privat) geht es auch. */
export function loadDiscovered() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? [];
    return new Set(saved.filter((type) => type in BLOB_TYPES));
  } catch {
    return new Set();
  }
}

export function saveDiscovered(discovered) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...discovered]));
  } catch {
    // Dann gilt es eben nur bis zum Neuladen
  }
}
