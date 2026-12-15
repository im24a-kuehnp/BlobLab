import assert from 'node:assert/strict';
import { test } from 'node:test';
import { energyCostPerSecond } from '../src/simulation/blob.js';
import { DEFAULT_CONFIG, TICK_SECONDS } from '../src/simulation/config.js';
import { createRandom } from '../src/simulation/random.js';
import { Simulation } from '../src/simulation/simulation.js';

const GENES = { speed: 60, size: 8, vision: 80 };
const EMPTY = { initialBlobs: 0, initialFood: 0, foodPerSecond: 0 };

function emptySimulation(config) {
  return new Simulation({ ...EMPTY, ...config }, createRandom(1));
}

function run(simulation, seconds) {
  for (let i = 0; i < seconds / TICK_SECONDS; i++) simulation.step();
}

test('schnellere und weiter sehende Blobs brauchen mehr Energie', () => {
  const normal = energyCostPerSecond(GENES, DEFAULT_CONFIG);
  assert.ok(energyCostPerSecond({ ...GENES, speed: 90 }, DEFAULT_CONFIG) > normal);
  assert.ok(energyCostPerSecond({ ...GENES, vision: 120 }, DEFAULT_CONFIG) > normal);
});

test('sehr grosse und sehr kleine Blobs brauchen mehr Energie als mittlere', () => {
  const normal = energyCostPerSecond(GENES, DEFAULT_CONFIG);
  assert.ok(energyCostPerSecond({ ...GENES, size: 20 }, DEFAULT_CONFIG) > normal);
  assert.ok(energyCostPerSecond({ ...GENES, size: 4 }, DEFAULT_CONFIG) > normal);
});

test('ein Tick zieht genau die berechneten Kosten ab', () => {
  const simulation = emptySimulation();
  const blob = simulation.addBlob({ genes: GENES, energy: 50 });
  simulation.step();
  const expected = 50 - energyCostPerSecond(GENES, simulation.config) * TICK_SECONDS;
  assert.ok(Math.abs(blob.energy - expected) < 1e-9);
});

test('ein Blob läuft zu sichtbarem Futter und frisst es', () => {
  const simulation = emptySimulation();
  const blob = simulation.addBlob({ genes: GENES, x: 100, y: 100, energy: 50 });
  simulation.food.add({ x: 160, y: 100 });
  run(simulation, 1.5);
  assert.equal(simulation.food.count, 0);
  assert.ok(blob.x > 100);
  assert.ok(blob.energy > 50);
});

test('Futter ausserhalb der Sichtweite wird nicht angesteuert', () => {
  const simulation = emptySimulation();
  const blob = simulation.addBlob({ genes: GENES, x: 100, y: 100 });
  blob.heading = Math.PI / 2;
  simulation.food.add({ x: 100 + GENES.vision + 10, y: 100 });
  simulation.step();
  assert.ok(Math.abs(blob.heading - Math.PI / 2) < 0.2);
});

test('mit genug Energie teilt sich ein Blob und vererbt mutierte Gene', () => {
  const simulation = emptySimulation();
  const parent = simulation.addBlob({ genes: GENES, energy: 120 });
  simulation.step();
  assert.equal(simulation.blobs.length, 2);
  const child = simulation.blobs[1];
  assert.equal(child.generation, 2);
  assert.equal(child.energy, parent.energy);
  assert.ok(Math.abs(child.energy - 60) < 1);
  assert.notDeepEqual(child.genes, parent.genes);
  assert.equal(simulation.births, 1);
});

test('ein Blob ohne Energie stirbt', () => {
  const simulation = emptySimulation();
  simulation.addBlob({ genes: GENES, energy: 0.01 });
  simulation.step();
  assert.equal(simulation.blobs.length, 0);
  assert.equal(simulation.deaths, 1);
});

test('Futter wächst nach, aber höchstens bis zur Obergrenze', () => {
  const simulation = emptySimulation({ foodPerSecond: 10, maxFood: 25 });
  run(simulation, 1);
  assert.ok(simulation.food.count >= 9 && simulation.food.count <= 10);
  run(simulation, 10);
  assert.equal(simulation.food.count, 25);
});

test('Blobs bleiben in der Welt', () => {
  const simulation = new Simulation({}, createRandom(5));
  for (let i = 0; i < 1800; i++) {
    simulation.step();
    for (const { x, y, genes } of simulation.blobs) {
      assert.ok(x >= genes.size && x <= simulation.config.width - genes.size);
      assert.ok(y >= genes.size && y <= simulation.config.height - genes.size);
    }
  }
});
