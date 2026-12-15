import { GENES, GENE_NAMES } from './genes.js';

/** So viele Portionen passen ins Becherglas */
export const MAX_DROPS = 4;

/** Werte eines Blobs ohne Chemie. Absichtlich klein und langsam, der Rest kommt aus dem Labor. */
export const BASE_GENES = { speed: 32, size: 5.2, vision: 60 };

/** factors: Damit werden die Gene pro Portion multipliziert. */
export const CHEMICALS = {
  blitzin: {
    name: 'Blitzin',
    color: '#ffd93b',
    text: 'Schneller',
    factors: { speed: 1.35 },
  },
  riesolin: {
    name: 'Riesolin',
    color: '#a66bff',
    text: 'Grösser',
    factors: { size: 1.35, speed: 0.95 },
  },
  glotzium: {
    name: 'Glotzium',
    color: '#35d0c8',
    text: 'Sieht weiter',
    factors: { vision: 1.4 },
  },
  zornium: {
    name: 'Zornium',
    color: '#e8394a',
    text: 'Macht böse',
    factors: { speed: 1.15, size: 1.15 },
  },
  metallit: {
    name: 'Metallit',
    color: '#aab6c8',
    text: 'Härter, träger',
    factors: { speed: 0.88, size: 1.08 },
  },
  glibberin: {
    name: 'Glibberin',
    color: '#7be04f',
    text: 'Glitschig',
    factors: { speed: 1.08, vision: 0.92 },
  },
  frostin: {
    name: 'Frostin',
    color: '#a9e8ff',
    text: 'Eiskalt',
    factors: { speed: 0.92, vision: 1.12 },
  },
  magmat: {
    name: 'Magmat',
    color: '#ff7a2e',
    text: 'Glühend heiss',
    factors: { speed: 1.12, size: 1.05, vision: 0.95 },
  },
};

/** Was entsteht, wenn keine Reaktion zwischen zwei Chemikalien stattfindet */
const SINGLE_TYPES = {
  blitzin: 'flash',
  riesolin: 'giant',
  glotzium: 'scout',
  zornium: 'evil',
  metallit: 'metal',
  glibberin: 'slime',
  frostin: 'ice',
  magmat: 'lava',
};

/** Reaktionen zweier Chemikalien. Passen mehrere, gilt die oberste. */
const REACTIONS = [
  ['zornium', 'riesolin', 'monster'],
  ['zornium', 'blitzin', 'hunter'],
  ['zornium', 'frostin', 'yeti'],
  ['zornium', 'magmat', 'demon'],
  ['zornium', 'glibberin', 'poison'],
  ['metallit', 'blitzin', 'robot'],
  ['metallit', 'glotzium', 'magnet'],
  ['metallit', 'magmat', 'gold'],
  ['metallit', 'frostin', 'crystal'],
  ['glibberin', 'frostin', 'water'],
  ['glibberin', 'blitzin', 'rubber'],
  ['glibberin', 'glotzium', 'ghost'],
  ['glibberin', 'riesolin', 'plant'],
  ['magmat', 'frostin', 'stone'],
];

/** Zutaten pro Art, für das Rezeptbuch */
export const RECIPES = {
  normal: [],
  ...Object.fromEntries(Object.entries(SINGLE_TYPES).map(([chemical, type]) => [type, [chemical]])),
  ...Object.fromEntries(REACTIONS.map(([a, b, type]) => [type, [a, b]])),
  rainbow: ['?', '?', '?', '?'],
};

/**
 * Mischt Portionen zu einer Sorte Blob. Die Reihenfolge spielt keine Rolle.
 * @param {string[]} drops Namen aus CHEMICALS, höchstens MAX_DROPS
 */
export function mix(drops) {
  const sorted = [...drops].sort();
  const genes = { ...BASE_GENES };
  for (const drop of sorted) {
    for (const [gene, factor] of Object.entries(CHEMICALS[drop].factors)) genes[gene] *= factor;
  }
  for (const name of GENE_NAMES) {
    genes[name] = Math.min(GENES[name].max, Math.max(GENES[name].min, genes[name]));
  }
  return { id: sorted.join('+') || 'pur', drops: sorted, type: findType(sorted), genes };
}

function findType(drops) {
  if (drops.length === 0) return 'normal';
  // Vier verschiedene Chemikalien auf einmal geraten ausser Kontrolle
  if (new Set(drops).size === MAX_DROPS) return 'rainbow';

  const reaction = REACTIONS.find(([a, b]) => drops.includes(a) && drops.includes(b));
  if (reaction) return reaction[2];

  const count = (chemical) => drops.filter((drop) => drop === chemical).length;
  const strongest = drops.reduce((best, drop) => (count(drop) > count(best) ? drop : best));
  return SINGLE_TYPES[strongest];
}
