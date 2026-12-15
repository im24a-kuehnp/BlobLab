/**
 * Fähigkeiten. costFactor verändert den Energieverbrauch, alles andere
 * passiert in simulation.js.
 */
export const ABILITIES = {
  predator: { name: 'Räuber', text: 'Jagt und frisst kleinere Blobs', costFactor: 1.1 },
  armored: { name: 'Panzer', text: 'Kann nicht gefressen werden', costFactor: 1.15 },
  dash: { name: 'Sprint', text: 'Rennt los, sobald er ein Ziel sieht', costFactor: 1.2 },
  splitter: { name: 'Drilling', text: 'Teilt sich in drei statt in zwei', costFactor: 1 },
  swimmer: { name: 'Schwimmer', text: 'Kommt übers Wasser', costFactor: 1 },
  frost: { name: 'Frost', text: 'Bremst andere Arten bei Berührung', costFactor: 1 },
  burning: { name: 'Glut', text: 'Verbrennt andere Arten bei Berührung', costFactor: 1.1 },
  toxic: { name: 'Giftig', text: 'Wer ihn frisst, verliert viel Energie', costFactor: 1.05 },
  hidden: { name: 'Unsichtbar', text: 'Räuber sehen ihn nicht', costFactor: 1.05 },
  magnet: { name: 'Magnet', text: 'Zieht Futter aus der Nähe an', costFactor: 1.1 },
  gourmet: { name: 'Goldmagen', text: 'Holt mehr Energie aus jeder Beere', costFactor: 1.1 },
  sunlight: { name: 'Sonnenkraft', text: 'Braucht viel weniger Energie', costFactor: 0.65 },
  mutant: { name: 'Mutant', text: 'Nachwuchs verändert sich dreimal so stark', costFactor: 1 },
};

/** Alle Arten von Blobs. Wie man sie mischt, steht in mixing.js. */
export const BLOB_TYPES = {
  normal: type('Normalo', '#6fa8ff', [], 'Ganz ohne Chemie. Ein ehrlicher Blob.'),
  flash: type('Flitzer', '#ffd93b', ['dash'], 'Kann einfach nicht stillsitzen.'),
  giant: type('Brocken', '#a66bff', [], 'Gross, rund und gemütlich.'),
  scout: type('Späher', '#35d0c8', [], 'Ein Auge, aber was für eins.'),
  evil: type('Fiesling', '#e8394a', ['predator'], 'Hat andere Blobs zum Fressen gern.'),
  metal: type('Blechblob', '#aab6c8', ['armored'], 'Hart im Nehmen, schwer zu kauen.'),
  slime: type('Schleimer', '#7be04f', ['splitter'], 'Überall, wo er war, klebt es.'),
  ice: type('Frostbeule', '#a9e8ff', ['frost'], 'Bitte nicht anfassen. Kalt!'),
  lava: type('Lavablob', '#5a3038', ['burning'], 'Innen flüssig, aussen schlecht gelaunt.'),
  monster: type('Monster', '#8c1f4f', ['predator', 'armored'], 'Der Grund, warum andere rennen.'),
  hunter: type('Jäger', '#ff6a2b', ['predator', 'dash'], 'Schnell, hungrig, zielstrebig.'),
  yeti: type('Yeti', '#dfeaff', ['predator', 'frost'], 'Erst einfrieren, dann fressen.'),
  demon: type('Teufelchen', '#b3122e', ['predator', 'burning'], 'Kommt direkt aus dem Vulkan.'),
  poison: type('Giftblob', '#b6e021', ['toxic', 'splitter'], 'Schmeckt genau einmal.'),
  robot: type('Robo-Blob', '#7f93ad', ['armored', 'dash'], 'Piep. Futter erkannt. Piep.'),
  magnet: type('Magnetblob', '#e2525f', ['magnet', 'armored'], 'Findet alles anziehend.'),
  gold: type('Goldblob', '#ffc21a', ['gourmet'], 'Isst nur vom Feinsten.'),
  crystal: type('Kristallblob', '#ff9be8', ['armored', 'gourmet'], 'Funkelt und ist unverdaulich.'),
  water: type('Wasserblob', '#3c9dff', ['swimmer'], 'Überquert jedes Meer.'),
  rubber: type('Gummiblob', '#ff7fb5', ['dash', 'splitter'], 'Boing. Boing. Boing.'),
  ghost: type('Geisterblob', '#f1ecff', ['hidden'], 'War da gerade jemand?'),
  stone: type('Steinblob', '#978f9c', ['armored', 'frost'], 'Abgekühlte Lava mit Gesicht.'),
  plant: type('Pflanzenblob', '#4fbf5b', ['sunlight'], 'Lebt von Luft und Licht. Fast.'),
  rainbow: type(
    'Regenbogenblob',
    '#ff8ad1',
    ['mutant'],
    'Niemand weiss, was er als Nächstes wird.',
  ),
};

/** Abfrage pro Art, z. B. ABILITIES_OF.evil.predator. Schneller als jedes Mal suchen. */
export const ABILITIES_OF = mapTypes(({ abilities }) =>
  Object.fromEntries(abilities.map((name) => [name, true])),
);

/** So viel mehr oder weniger Energie braucht eine Art wegen ihrer Fähigkeiten */
export const COST_FACTOR_OF = mapTypes(({ abilities }) =>
  abilities.reduce((factor, name) => factor * ABILITIES[name].costFactor, 1),
);

function type(name, color, abilities, text) {
  return { name, color, abilities, text };
}

function mapTypes(getValue) {
  return Object.fromEntries(Object.entries(BLOB_TYPES).map(([id, value]) => [id, getValue(value)]));
}
