import assert from 'node:assert/strict';
import { test } from 'node:test';
import { energyCostPerSecond } from '../src/simulation/blob.js';
import { DEFAULT_CONFIG, TICK_SECONDS } from '../src/simulation/config.js';
import { createRandom } from '../src/simulation/random.js';
import { Simulation } from '../src/simulation/simulation.js';
import { angleBetween, pointAhead, turn } from '../src/simulation/sphere.js';
import { Terrain } from '../src/simulation/terrain.js';

const GENES = { speed: 60, size: 8, vision: 80 };
const EMPTY = { initialBlobs: 0, initialFood: 0, foodPerSecond: 0 };

const PLANET = new Terrain();
/** Planet ohne Wasser, damit nichts im Weg ist */
const ALL_LAND = { isHabitat: () => true };
const START = { x: 1, y: 0, z: 0 };
const EAST = { x: 0, y: 0, z: 1 };

function emptySimulation(config, terrain = ALL_LAND) {
  return new Simulation({ terrain, config: { ...EMPTY, ...config }, random: createRandom(1) });
}

/** Ort in einer bestimmten Entfernung (Welt-Einheiten) östlich vom Start */
function eastOfStart(distance) {
  return pointAhead(START, EAST, distance / DEFAULT_CONFIG.planetRadius);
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
  const blob = simulation.addBlob({ genes: GENES, position: START, energy: 50 });
  simulation.addFood(eastOfStart(60));
  run(simulation, 1.5);
  assert.equal(simulation.food.length, 0);
  assert.ok(blob.energy > 50);
  assert.ok(angleBetween(blob.position, eastOfStart(60)) < angleBetween(START, eastOfStart(60)));
});

test('Futter ausserhalb der Sichtweite wird nicht angesteuert', () => {
  const simulation = emptySimulation();
  const blob = simulation.addBlob({ genes: GENES, position: START });
  blob.heading = turn(EAST, START, Math.PI);
  simulation.addFood(eastOfStart(GENES.vision + 10));
  run(simulation, 0.5);
  assert.equal(blob.target, null);
});

test('Futter hinter Wasser wird ignoriert, Futter ohne Wasser dazwischen nicht', () => {
  const river = { isHabitat: ({ z }) => z < 0.08 || z > 0.12 };
  const behindRiver = emptySimulation({}, river);
  const blocked = behindRiver.addBlob({ genes: GENES, position: START });
  behindRiver.addFood(eastOfStart(60));
  for (let i = 0; i < 5; i++) behindRiver.step();
  assert.equal(blocked.target, null);

  const open = emptySimulation();
  const free = open.addBlob({ genes: GENES, position: START });
  const food = open.addFood(eastOfStart(60));
  for (let i = 0; i < 5; i++) open.step();
  assert.equal(free.target, food);
});

test('Blobs, die ineinander stehen, schieben sich auseinander', () => {
  const simulation = emptySimulation();
  const a = simulation.addBlob({ genes: { ...GENES, speed: 0 }, position: START });
  const b = simulation.addBlob({ genes: { ...GENES, speed: 0 }, position: START });
  run(simulation, 2);
  const distance = angleBetween(a.position, b.position) * DEFAULT_CONFIG.planetRadius;
  assert.ok(distance > GENES.size);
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
  assert.ok(simulation.food.length >= 9 && simulation.food.length <= 10);
  run(simulation, 10);
  assert.equal(simulation.food.length, 25);
});

test('Blobs und Futter sind nie im Wasser', () => {
  const simulation = new Simulation({
    terrain: PLANET,
    config: { initialBlobs: 40 },
    random: createRandom(5),
  });
  for (let i = 0; i < 1800; i++) {
    simulation.step();
    for (const { position } of simulation.blobs) assert.ok(PLANET.isHabitat(position));
  }
  for (const { position } of simulation.food) assert.ok(PLANET.isHabitat(position));
});
