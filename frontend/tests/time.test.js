import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixedStep } from '../src/simulation/fixedStep.js';
import { PopulationHistory } from '../src/simulation/populationHistory.js';

function ticksIn(seconds, framesPerSecond) {
  let ticks = 0;
  const advance = createFixedStep(() => ticks++);
  for (let i = 0; i < seconds * framesPerSecond; i++) advance(1 / framesPerSecond);
  return ticks;
}

test('gleich viele Ticks bei 20, 60 und 144 Bildern pro Sekunde', () => {
  for (const framesPerSecond of [20, 60, 144]) {
    assert.ok(Math.abs(ticksIn(10, framesPerSecond) - 300) <= 1);
  }
});

test('eine lange Pause wird nicht nachgeholt', () => {
  let ticks = 0;
  createFixedStep(() => ticks++)(3600);
  assert.ok(ticks <= 8);
});

test('der Verlauf bleibt begrenzt und behält den Anfang', () => {
  const history = new PopulationHistory(100);
  for (let time = 0; time < 10000; time++) history.record(time, time * 2);
  assert.ok(history.times.length < 100);
  assert.equal(history.times[0], 0);
  assert.ok(history.times.at(-1) > 9800);
  history.times.forEach((time, i) => assert.equal(history.counts[i], time * 2));
});
