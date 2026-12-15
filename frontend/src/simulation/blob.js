/** Bezugswerte: Ein Blob mit genau diesen Genen zahlt die Kosten aus der Konfiguration 1:1. */
const REFERENCE = { speed: 60, size: 8, vision: 80 };

export function createBlob({ id, x, y, heading, energy, genes, generation }) {
  return {
    id,
    x,
    y,
    // Position vor dem letzten Tick, damit die Darstellung weich dazwischen zeichnen kann
    previousX: x,
    previousY: y,
    heading,
    energy,
    age: 0,
    genes,
    generation,
  };
}

/**
 * Energieverbrauch pro Sekunde:
 *   Wärme / Grösse + Bewegung · Grösse² · Geschwindigkeit³ + Sicht · Sichtweite
 * (Gene jeweils relativ zu REFERENCE).
 *
 * Grosse und schnelle Blobs zahlen viel für die Bewegung. Kleine verlieren dafür mehr Wärme,
 * wie kleine Tiere in der Natur. Ohne diesen Nachteil würden alle Blobs immer nur schrumpfen.
 */
export function energyCostPerSecond(genes, config) {
  const speed = genes.speed / REFERENCE.speed;
  const size = genes.size / REFERENCE.size;
  const vision = genes.vision / REFERENCE.vision;
  return (
    config.heatCost / size +
    config.movementCost * size ** 2 * speed ** 3 +
    config.visionCost * vision
  );
}
