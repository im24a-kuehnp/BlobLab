import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ABILITIES, BLOB_TYPES } from '../src/simulation/blobTypes.js';
import { GENES } from '../src/simulation/genes.js';
import { BASE_GENES, CHEMICALS, MAX_DROPS, mix, RECIPES } from '../src/simulation/mixing.js';

const NAMES = Object.keys(CHEMICALS);

/** Alle Mischungen mit 0 bis MAX_DROPS Portionen */
function allMixes(drops = [], from = 0) {
  if (drops.length === MAX_DROPS) return [drops];
  const longer = NAMES.slice(from).flatMap((name, i) => allMixes([...drops, name], from + i));
  return [drops, ...longer];
}

test('jede Art lässt sich mischen, und jede Mischung ergibt eine Art', () => {
  const found = new Set(allMixes().map((drops) => mix(drops).type));
  assert.deepEqual([...found].sort(), Object.keys(BLOB_TYPES).sort());
});

test('das Rezeptbuch stimmt', () => {
  assert.deepEqual(Object.keys(RECIPES).sort(), Object.keys(BLOB_TYPES).sort());
  for (const [type, drops] of Object.entries(RECIPES)) {
    if (type !== 'rainbow') assert.equal(mix(drops).type, type);
  }
});

test('alle Arten haben nur bekannte Fähigkeiten', () => {
  for (const { abilities } of Object.values(BLOB_TYPES)) {
    for (const ability of abilities) assert.ok(ABILITIES[ability], ability);
  }
});

test('die Reihenfolge der Zutaten spielt keine Rolle', () => {
  const drops = ['zornium', 'blitzin', 'blitzin', 'metallit'];
  assert.deepEqual(mix(drops), mix([...drops].reverse()));
});

test('mehr von einer Zutat wirkt stärker, bleibt aber im gültigen Bereich', () => {
  assert.deepEqual(mix([]).genes, BASE_GENES);
  assert.ok(mix(['blitzin']).genes.speed > BASE_GENES.speed);
  assert.ok(mix(['blitzin', 'blitzin']).genes.speed > mix(['blitzin']).genes.speed);
  assert.ok(mix(['riesolin']).genes.size > BASE_GENES.size);
  assert.ok(mix(['glotzium']).genes.vision > BASE_GENES.vision);
  for (const drops of allMixes()) {
    for (const [name, value] of Object.entries(mix(drops).genes)) {
      assert.ok(value >= GENES[name].min && value <= GENES[name].max);
    }
  }
});
