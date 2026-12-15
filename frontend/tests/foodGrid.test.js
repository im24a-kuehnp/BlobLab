import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FoodGrid } from '../src/simulation/foodGrid.js';
import { createRandom } from '../src/simulation/random.js';

test('findet dasselbe wie eine Suche über das ganze Futter', () => {
  const random = createRandom(4);
  const grid = new FoodGrid(1000, 600);
  const all = Array.from({ length: 150 }, () => ({ x: random() * 1000, y: random() * 600 }));
  all.forEach((food) => grid.add(food));

  for (let i = 0; i < 1000; i++) {
    const [x, y, radius] = [random() * 1000, random() * 600, random() * 250];
    const distances = all.map((food) => Math.hypot(food.x - x, food.y - y));
    const shortest = Math.min(...distances);
    const expected = shortest <= radius ? all[distances.indexOf(shortest)] : null;
    assert.equal(grid.findNearest(x, y, radius), expected);
  }
});

test('entferntes Futter wird nicht mehr gefunden', () => {
  const grid = new FoodGrid(100, 100);
  const food = { x: 50, y: 50 };
  grid.add(food);
  grid.remove(food);
  grid.remove(food);
  assert.equal(grid.count, 0);
  assert.equal(grid.findNearest(50, 50, 100), null);
});
