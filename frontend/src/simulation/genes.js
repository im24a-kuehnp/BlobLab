import { randomBetween } from './random.js';

/** Erlaubter Bereich (min/max), Startbereich (startMin/startMax) pro Gen */
export const GENES = {
  // Welt-Einheiten pro Sekunde
  speed: { min: 15, max: 200, startMin: 40, startMax: 80 },
  // Radius des Körpers
  size: { min: 4, max: 20, startMin: 6, startMax: 10 },
  // So weit sieht der Blob Futter
  vision: { min: 15, max: 250, startMin: 50, startMax: 110 },
};

export const GENE_NAMES = Object.keys(GENES);

export function randomGenes(random) {
  return mapGenes((name) => randomBetween(random, GENES[name].startMin, GENES[name].startMax));
}

/** Kopiert die Gene und ändert jedes zufällig um höchstens ±strength (0.15 = 15 %). */
export function mutateGenes(genes, strength, random) {
  return mapGenes((name) => {
    const { min, max } = GENES[name];
    const mutated = genes[name] * (1 + randomBetween(random, -strength, strength));
    return Math.min(max, Math.max(min, mutated));
  });
}

function mapGenes(getValue) {
  return Object.fromEntries(GENE_NAMES.map((name) => [name, getValue(name)]));
}
