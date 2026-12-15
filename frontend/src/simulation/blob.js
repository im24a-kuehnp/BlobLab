/** Bezugswerte: Ein Blob mit genau diesen Genen zahlt die Kosten aus der Konfiguration 1:1. */
const REFERENCE = { speed: 60, size: 8, vision: 80 };

/** position und heading sind Vektoren auf der Kugel, siehe sphere.js. */
export function createBlob({ id, position, heading, energy, genes, generation }) {
  return {
    id,
    position,
    // Ort vor dem letzten Tick, damit die Darstellung weich dazwischen zeichnen kann
    previousPosition: position,
    heading,
    energy,
    age: 0,
    genes,
    generation,
    // Futter, das der Blob gerade holen will
    target: null,
    // So lange achtet er nach einem Hindernis nicht auf Futter (Sekunden)
    detourSeconds: 0,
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
