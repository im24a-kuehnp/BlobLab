import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../src/simulation/random.js';
import { randomPoint } from '../src/simulation/sphere.js';
import { Terrain } from '../src/simulation/terrain.js';

const terrain = new Terrain();
const random = createRandom(7);
const points = Array.from({ length: 4000 }, () => randomPoint(random));

test('gleicher Startwert ergibt den gleichen Planeten', () => {
  const twin = new Terrain();
  const other = new Terrain(12);
  for (const point of points.slice(0, 50)) {
    assert.equal(twin.heightAt(point), terrain.heightAt(point));
  }
  assert.ok(points.some((point) => other.heightAt(point) !== terrain.heightAt(point)));
});

test('der Planet hat Land und Meer', () => {
  const land = points.filter((point) => terrain.heightAt(point) > 0).length / points.length;
  assert.ok(land > 0.4 && land < 0.85);
});

test('Lebensraum liegt nie im tiefen Wasser', () => {
  for (const point of points) {
    if (terrain.isHabitat(point)) assert.ok(terrain.heightAt(point) > -3);
  }
});

test('der berechnete Anteil Lebensraum stimmt', () => {
  const share = points.filter((point) => terrain.isHabitat(point)).length / points.length;
  assert.ok(Math.abs(share - terrain.habitatShare) < 0.04);
});
