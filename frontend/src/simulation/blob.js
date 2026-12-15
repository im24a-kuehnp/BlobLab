import { ABILITIES_OF, COST_FACTOR_OF } from './blobTypes.js';

/** Bezugswerte: Ein Blob mit genau diesen Genen zahlt die Kosten aus der Konfiguration 1:1. */
const REFERENCE = { speed: 60, size: 8, vision: 80 };

/** position und heading sind Vektoren auf der Kugel, siehe sphere.js. */
export function createBlob({ id, type, position, heading, energy, genes, generation }) {
  return {
    id,
    type,
    abilities: ABILITIES_OF[type],
    position,
    // Ort vor dem letzten Tick, damit die Darstellung weich dazwischen zeichnen kann
    previousPosition: position,
    heading,
    energy,
    age: 0,
    genes,
    generation,
    // Beere oder Blob, den er gerade fressen will
    target: null,
    isGone: false,
    // So lange achtet er nach einem Hindernis nicht auf Futter (Sekunden)
    detourSeconds: 0,
    // So lange bremst ihn der Frost noch (Sekunden)
    slowedSeconds: 0,
    // So lange ist ein Räuber noch satt (Sekunden)
    fullSeconds: 0,
  };
}

/**
 * Energieverbrauch pro Sekunde:
 *   Wärme / Grösse + Bewegung · Grösse² · Geschwindigkeit³ + Sicht · Sichtweite
 * (Gene jeweils relativ zu REFERENCE).
 *
 * Dazu kommt ein Faktor für die Fähigkeiten der Art, siehe blobTypes.js.
 *
 * Grosse und schnelle Blobs zahlen viel für die Bewegung. Kleine verlieren dafür mehr Wärme,
 * wie kleine Tiere in der Natur. Ohne diesen Nachteil würden alle Blobs immer nur schrumpfen.
 */
export function energyCostPerSecond(genes, config, type = 'normal') {
  const speed = genes.speed / REFERENCE.speed;
  const size = genes.size / REFERENCE.size;
  const vision = genes.vision / REFERENCE.vision;
  return (
    COST_FACTOR_OF[type] *
    (config.heatCost / size +
      config.movementCost * size ** 2 * speed ** 3 +
      config.visionCost * vision)
  );
}
