import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK_SECONDS } from '../src/simulation/config.js';
import { GENE_NAMES } from '../src/simulation/genes.js';
import { createRandom } from '../src/simulation/random.js';
import { Simulation } from '../src/simulation/simulation.js';
import { Terrain } from '../src/simulation/terrain.js';

const terrain = new Terrain();

// Diese Tests prüfen die Standardwerte in config.js. Nach dem Ändern der Werte laufen lassen.

function simulate(config, seed, seconds) {
  const simulation = new Simulation({ terrain, config, random: createRandom(seed) });
  for (let i = 0; i < seconds / TICK_SECONDS; i++) simulation.step();
  return simulation;
}

function averageGenes({ blobs }) {
  const average = (name) => blobs.reduce((sum, blob) => sum + blob.genes[name], 0) / blobs.length;
  return Object.fromEntries(GENE_NAMES.map((name) => [name, average(name)]));
}

test('die Population überlebt mehrere Generationen und explodiert nicht', () => {
  for (const seed of [1, 2, 3]) {
    const simulation = simulate({}, seed, 200);
    assert.ok(simulation.blobs.length > 20 && simulation.blobs.length < 300);
    assert.ok(simulation.highestGeneration >= 5);
  }
});

test('wenig Futter: schneller, kleiner, weitsichtiger als bei viel Futter', () => {
  const scarce = averageGenes(simulate({ foodPerSecond: 7 }, 1, 600));
  const plenty = averageGenes(simulate({ foodPerSecond: 30 }, 1, 600));
  assert.ok(scarce.speed > plenty.speed);
  assert.ok(scarce.size < plenty.size);
  assert.ok(scarce.vision > plenty.vision);
});
