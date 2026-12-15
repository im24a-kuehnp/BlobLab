import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GENES, GENE_NAMES, mutateGenes, randomGenes } from '../src/simulation/genes.js';
import { createRandom } from '../src/simulation/random.js';

test('Startgene liegen im Startbereich', () => {
  const random = createRandom(1);
  for (let i = 0; i < 200; i++) {
    const genes = randomGenes(random);
    for (const name of GENE_NAMES) {
      assert.ok(genes[name] >= GENES[name].startMin && genes[name] <= GENES[name].startMax);
    }
  }
});

test('Mutation ändert jedes Gen höchstens um die Mutationsstärke', () => {
  const random = createRandom(2);
  const parent = { speed: 60, size: 8, vision: 80 };
  for (let i = 0; i < 200; i++) {
    const child = mutateGenes(parent, 0.1, random);
    for (const name of GENE_NAMES) {
      assert.ok(Math.abs(child[name] / parent[name] - 1) <= 0.1 + 1e-9);
      assert.notEqual(child[name], parent[name]);
    }
  }
  assert.deepEqual(parent, { speed: 60, size: 8, vision: 80 });
});

test('Gene bleiben auch nach vielen starken Mutationen im gültigen Bereich', () => {
  const random = createRandom(3);
  let genes = randomGenes(random);
  for (let i = 0; i < 2000; i++) {
    genes = mutateGenes(genes, 0.9, random);
    for (const name of GENE_NAMES) {
      assert.ok(genes[name] >= GENES[name].min && genes[name] <= GENES[name].max);
    }
  }
});
