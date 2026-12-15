import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../src/simulation/random.js';
import {
  alignDirection,
  angleBetween,
  directionTo,
  dot,
  pointAhead,
  randomDirection,
  randomPoint,
  turn,
} from '../src/simulation/sphere.js';

const random = createRandom(6);
const isClose = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} statt ${b}`);

test('wer die richtige Strecke Richtung Ziel läuft, kommt dort an', () => {
  for (let i = 0; i < 200; i++) {
    const [from, to] = [randomPoint(random), randomPoint(random)];
    const arrived = pointAhead(from, directionTo(from, to), angleBetween(from, to));
    assert.ok(angleBetween(arrived, to) < 1e-6);
  }
});

test('Richtungen berühren die Kugel auch nach Drehen und Laufen', () => {
  for (let i = 0; i < 200; i++) {
    const point = randomPoint(random);
    const direction = turn(randomDirection(point, random), point, random() * 6);
    const next = pointAhead(point, direction, 0.05);
    for (const [place, heading] of [
      [point, direction],
      [next, alignDirection(direction, next)],
    ]) {
      isClose(dot(place, heading), 0);
      isClose(dot(heading, heading), 1);
    }
  }
});

test('geradeaus um den ganzen Planeten führt zurück zum Start', () => {
  const start = randomPoint(random);
  let point = start;
  let direction = randomDirection(start, random);
  for (let i = 0; i < 360; i++) {
    point = pointAhead(point, direction, (Math.PI * 2) / 360);
    direction = alignDirection(direction, point);
  }
  assert.ok(angleBetween(point, start) < 1e-6);
});

test('eine Richtung gibt es auch zum gleichen Ort und zur Gegenseite', () => {
  const point = { x: 0, y: 1, z: 0 };
  for (const target of [point, { x: 0, y: -1, z: 0 }]) {
    const direction = directionTo(point, target);
    isClose(dot(direction, direction), 1);
    isClose(dot(direction, point), 0);
  }
});
