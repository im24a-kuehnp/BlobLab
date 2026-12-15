/**
 * Erstellt eine leere Welt. Masse in Welt-Einheiten, unabhängig von der Bildschirmgrösse.
 */
export function createWorld({ width = 1000, height = 600 } = {}) {
  return { width, height, blobs: [], food: [] };
}
