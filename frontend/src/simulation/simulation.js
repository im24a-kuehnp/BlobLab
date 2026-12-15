import { createBlob, energyCostPerSecond } from './blob.js';
import { DEFAULT_CONFIG, TICK_SECONDS } from './config.js';
import { FoodGrid } from './foodGrid.js';
import { mutateGenes, randomGenes } from './genes.js';
import { randomBetween } from './random.js';

/** So stark dreht ein suchender Blob höchstens ab, in Radiant pro Sekunde */
const WANDER_TURN = 4;

/**
 * Die ganze Simulation, ohne Darstellung. step() rechnet genau einen Tick.
 */
export class Simulation {
  blobs = [];
  time = 0;
  births = 0;
  deaths = 0;
  highestGeneration = 1;

  #random;
  #nextId = 1;
  #foodDue = 0;

  constructor(config = {}, random = Math.random) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.#random = random;
    this.food = new FoodGrid(this.config.width, this.config.height);

    for (let i = 0; i < this.config.initialFood; i++) this.#spawnFood();
    for (let i = 0; i < this.config.initialBlobs; i++) {
      this.addBlob({ genes: randomGenes(random) });
    }
  }

  /** Setzt einen Blob in die Welt. Fehlende Angaben sind zufällig oder Standardwerte. */
  addBlob({ genes, x, y, energy = this.config.startEnergy, generation = 1 }) {
    const { width, height } = this.config;
    const blob = createBlob({
      id: this.#nextId++,
      x: keepInside(x ?? this.#random() * width, genes.size, width),
      y: keepInside(y ?? this.#random() * height, genes.size, height),
      heading: this.#random() * Math.PI * 2,
      energy,
      genes,
      generation,
    });
    this.blobs.push(blob);
    return blob;
  }

  step() {
    this.time += TICK_SECONDS;
    this.#growFood();

    // Neugeborene kommen erst im nächsten Tick an die Reihe
    const count = this.blobs.length;
    for (let i = 0; i < count; i++) {
      const blob = this.blobs[i];
      blob.age += TICK_SECONDS;
      blob.energy -= energyCostPerSecond(blob.genes, this.config) * TICK_SECONDS;
      if (blob.energy <= 0) continue;

      this.#move(blob);
      this.#eat(blob);
      if (blob.energy >= this.config.reproductionEnergy) this.#reproduce(blob);
    }

    const before = this.blobs.length;
    this.blobs = this.blobs.filter((blob) => blob.energy > 0);
    this.deaths += before - this.blobs.length;
  }

  #growFood() {
    this.#foodDue += this.config.foodPerSecond * TICK_SECONDS;
    while (this.#foodDue >= 1) {
      this.#foodDue--;
      if (this.food.count < this.config.maxFood) this.#spawnFood();
    }
  }

  #spawnFood() {
    const { width, height, foodRadius } = this.config;
    this.food.add({
      x: randomBetween(this.#random, foodRadius, width - foodRadius),
      y: randomBetween(this.#random, foodRadius, height - foodRadius),
    });
  }

  #move(blob) {
    const { width, height } = this.config;
    const { speed, size, vision } = blob.genes;
    let distance = speed * TICK_SECONDS;

    const target = this.food.findNearest(blob.x, blob.y, vision);
    if (target) {
      blob.heading = Math.atan2(target.y - blob.y, target.x - blob.x);
      // Nicht über das Futter hinausschiessen
      distance = Math.min(distance, Math.hypot(target.x - blob.x, target.y - blob.y));
    } else {
      blob.heading += randomBetween(this.#random, -WANDER_TURN, WANDER_TURN) * TICK_SECONDS;
    }

    blob.previousX = blob.x;
    blob.previousY = blob.y;
    const x = blob.x + Math.cos(blob.heading) * distance;
    const y = blob.y + Math.sin(blob.heading) * distance;
    blob.x = keepInside(x, size, width);
    blob.y = keepInside(y, size, height);

    // Am Rand abprallen, ausser der Blob will dort Futter holen
    if (!target) {
      if (blob.x !== x) blob.heading = Math.PI - blob.heading;
      if (blob.y !== y) blob.heading = -blob.heading;
    }
  }

  /** Frisst alles, was der Körper berührt. Grosse Blobs erreichen dadurch mehr. */
  #eat(blob) {
    const reach = blob.genes.size + this.config.foodRadius;
    let food;
    while ((food = this.food.findNearest(blob.x, blob.y, reach))) {
      this.food.remove(food);
      blob.energy += this.config.foodEnergy;
    }
  }

  /** Der Blob teilt sich: Die Hälfte der Energie geht an den Nachwuchs mit mutierten Genen. */
  #reproduce(parent) {
    parent.energy /= 2;
    const child = this.addBlob({
      genes: mutateGenes(parent.genes, this.config.mutationStrength, this.#random),
      x: parent.x,
      y: parent.y,
      energy: parent.energy,
      generation: parent.generation + 1,
    });
    this.births++;
    this.highestGeneration = Math.max(this.highestGeneration, child.generation);
  }
}

/** Schiebt eine Koordinate so weit in die Welt, dass der ganze Körper Platz hat. */
function keepInside(position, size, worldSize) {
  return Math.min(worldSize - size, Math.max(size, position));
}
