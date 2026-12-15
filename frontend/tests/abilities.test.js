import assert from 'node:assert/strict';
import { test } from 'node:test';
import { energyCostPerSecond } from '../src/simulation/blob.js';
import { DEFAULT_CONFIG, TICK_SECONDS } from '../src/simulation/config.js';
import { createRandom } from '../src/simulation/random.js';
import { Simulation } from '../src/simulation/simulation.js';
import { angleBetween, directionTo, pointAhead } from '../src/simulation/sphere.js';

const GENES = { speed: 40, size: 6, vision: 80 };
const BIG = { ...GENES, size: 9 };
const START = { x: 1, y: 0, z: 0 };
const EAST = { x: 0, y: 0, z: 1 };
const ALL_LAND = { isHabitat: () => true };

function emptySimulation(terrain = ALL_LAND) {
  const config = { initialFood: 0, foodPerSecond: 0 };
  return new Simulation({ terrain, config, random: createRandom(1) });
}

function eastOfStart(distance) {
  return pointAhead(START, EAST, distance / DEFAULT_CONFIG.planetRadius);
}

/** Setzt einen Blob, der alt genug ist, um gefressen zu werden */
function place(simulation, type, distance, genes = GENES) {
  const blob = simulation.addBlob({ type, genes, position: eastOfStart(distance) });
  blob.age = 10;
  return blob;
}

function run(simulation, seconds) {
  for (let i = 0; i < seconds / TICK_SECONDS; i++) simulation.step();
}

function distanceBetween(a, b) {
  return angleBetween(a.position, b.position) * DEFAULT_CONFIG.planetRadius;
}

test('Räuber fressen kleinere Blobs und bekommen Energie', () => {
  const simulation = emptySimulation();
  const evil = place(simulation, 'evil', 0, BIG);
  const prey = place(simulation, 'normal', 12);
  simulation.step();
  for (let i = 0; i < 10 && !prey.isGone; i++) simulation.step();
  assert.ok(prey.isGone);
  assert.ok(!simulation.blobs.includes(prey));
  assert.ok(evil.energy > DEFAULT_CONFIG.startEnergy);
  assert.equal(simulation.deaths, 1);
});

test('Räuber fressen weder die eigene Art noch grössere, gepanzerte oder unsichtbare', () => {
  for (const [type, genes] of [
    ['evil', GENES],
    ['normal', { ...GENES, size: 14 }],
    ['metal', GENES],
    ['ghost', GENES],
  ]) {
    const simulation = emptySimulation();
    place(simulation, 'evil', 0, BIG);
    const other = place(simulation, type, 12, genes);
    run(simulation, 3);
    assert.ok(simulation.blobs.includes(other), type);
  }
});

test('satte Räuber jagen eine Weile nicht', () => {
  const simulation = emptySimulation();
  const evil = place(simulation, 'evil', 0, BIG);
  const first = place(simulation, 'normal', 10);
  const second = place(simulation, 'normal', -10);
  run(simulation, 1);
  assert.equal([first, second].filter((blob) => blob.isGone).length, 1);
  assert.ok(evil.fullSeconds > 0);
});

test('Beute läuft vor Räubern weg', () => {
  const simulation = emptySimulation();
  const evil = place(simulation, 'evil', 0, { ...BIG, speed: 15 });
  const prey = place(simulation, 'normal', 35, { ...GENES, speed: 60 });
  run(simulation, 1);
  assert.ok(distanceBetween(evil, prey) > 45);
});

test('Giftblobs schaden dem Räuber, der sie frisst', () => {
  const simulation = emptySimulation();
  const evil = place(simulation, 'evil', 0, BIG);
  const poison = place(simulation, 'poison', 10);
  for (let i = 0; i < 30 && !poison.isGone; i++) simulation.step();
  assert.ok(poison.isGone);
  assert.ok(evil.energy < DEFAULT_CONFIG.startEnergy);
});

test('Frost bremst und Glut verbrennt andere Arten, aber nicht die eigene', () => {
  const cold = emptySimulation();
  place(cold, 'ice', 0);
  const slowed = place(cold, 'normal', 3);
  cold.step();
  assert.ok(slowed.slowedSeconds > 0);

  const hot = emptySimulation();
  const lava = place(hot, 'lava', 0);
  const burned = place(hot, 'normal', 3);
  const friend = place(hot, 'lava', -3);
  hot.step();
  assert.ok(burned.energy < friend.energy - 0.5);
  assert.ok(Math.abs(lava.energy - friend.energy) < 1e-9);
});

test('nur Schwimmer holen Futter hinter Wasser', () => {
  const river = { isHabitat: ({ z }) => z < 0.05 || z > 0.12 };
  for (const [type, remaining] of [
    ['water', 0],
    ['normal', 1],
  ]) {
    const simulation = emptySimulation(river);
    place(simulation, type, 0);
    simulation.addFood(eastOfStart(60));
    run(simulation, 2);
    assert.equal(simulation.food.length, remaining, type);
  }
});

test('Drillinge teilen sich in drei, die Art vererbt sich', () => {
  const simulation = emptySimulation();
  const parent = place(simulation, 'slime', 0);
  parent.energy = 120;
  simulation.step();
  assert.equal(simulation.blobs.length, 3);
  assert.ok(simulation.blobs.every((blob) => blob.type === 'slime'));
  assert.ok(Math.abs(parent.energy - 40) < 1);
});

test('Magnete fressen aus der Entfernung, Goldmägen holen mehr Energie heraus', () => {
  const energyAfterBerry = (type, distance) => {
    const simulation = emptySimulation();
    const blob = place(simulation, type, 0);
    simulation.addFood(eastOfStart(distance));
    simulation.step();
    return { energy: blob.energy, left: simulation.food.length };
  };
  assert.equal(energyAfterBerry('magnet', 22).left, 0);
  assert.equal(energyAfterBerry('normal', 22).left, 1);
  assert.ok(energyAfterBerry('gold', 3).energy > energyAfterBerry('normal', 3).energy + 5);
});

test('Sprinter sind mit Ziel schneller, Sonnenkraft spart Energie', () => {
  const walked = (type) => {
    const simulation = emptySimulation();
    const blob = place(simulation, type, 0);
    simulation.addFood(eastOfStart(70));
    blob.heading = directionTo(blob.position, eastOfStart(70));
    run(simulation, 1);
    return distanceBetween(blob, { position: START });
  };
  assert.ok(walked('flash') > walked('normal') * 1.3);
  const cost = (type) => energyCostPerSecond(GENES, DEFAULT_CONFIG, type);
  assert.ok(cost('plant') < cost('normal') * 0.7);
});

test('aus dem Labor landet die bestellte Anzahl auf Land', () => {
  const coast = { isHabitat: ({ z }) => z > 0 };
  const simulation = emptySimulation(coast);
  simulation.spawn({ type: 'gold', genes: GENES, count: 12, near: START });
  assert.equal(simulation.blobs.length, 12);
  for (const { type, position, genes } of simulation.blobs) {
    assert.equal(type, 'gold');
    assert.ok(position.z > 0);
    assert.ok(Math.abs(genes.speed / GENES.speed - 1) <= 0.1 + 1e-9);
  }
});

test('als Landeplatz wird das nächste Land gesucht', () => {
  const coast = { isHabitat: ({ z }) => z > 0.2 };
  const place = emptySimulation(coast).findLandNear(START);
  assert.ok(place.z > 0.2);
  assert.ok(angleBetween(place, START) < 1);
});
