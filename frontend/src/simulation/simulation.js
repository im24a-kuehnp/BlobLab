import { createBlob, energyCostPerSecond } from './blob.js';
import { DEFAULT_CONFIG, TICK_SECONDS } from './config.js';
import { mutateGenes, randomGenes } from './genes.js';
import { randomBetween } from './random.js';
import {
  alignDirection,
  angleBetween,
  directionTo,
  dot,
  pointAhead,
  randomDirection,
  randomPoint,
  turn,
} from './sphere.js';

/** So stark dreht ein suchender Blob höchstens ab, in Radiant pro Sekunde */
const WANDER_TURN = 4;
/** Blobs schauen sich nur jeden x-ten Tick neu um, das spart Rechenzeit */
const LOOK_EVERY_TICKS = 5;
/** Abstand der Punkte, an denen ein Weg auf Wasser geprüft wird (Welt-Einheiten) */
const PATH_CHECK_DISTANCE = 4;
const DETOUR_SECONDS = 0.7;
/** Ab so viel Abstand (Anteil beider Radien) schieben sich Blobs auseinander */
const PERSONAL_SPACE = 0.85;

/**
 * Die ganze Simulation auf einem Planeten, ohne Darstellung. step() rechnet genau einen Tick.
 */
export class Simulation {
  blobs = [];
  food = [];
  time = 0;
  births = 0;
  deaths = 0;
  highestGeneration = 1;

  #random;
  #nextId = 1;
  #foodDue = 0;
  #tick = 0;

  constructor({ terrain, config = {}, random = Math.random }) {
    this.terrain = terrain;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.#random = random;

    for (let i = 0; i < this.config.initialFood; i++) this.addFood(this.#randomHabitat());
    for (let i = 0; i < this.config.initialBlobs; i++) {
      this.addBlob({ genes: randomGenes(random) });
    }
  }

  /** Setzt einen Blob in die Welt. Fehlende Angaben sind zufällig oder Standardwerte. */
  addBlob({ genes, position, energy = this.config.startEnergy, generation = 1 }) {
    const place = position ?? this.#randomHabitat();
    const blob = createBlob({
      id: this.#nextId++,
      position: place,
      heading: randomDirection(place, this.#random),
      energy,
      genes,
      generation,
    });
    this.blobs.push(blob);
    return blob;
  }

  addFood(position) {
    const food = { position, bornAt: this.time, isEaten: false };
    this.food.push(food);
    return food;
  }

  step() {
    this.#tick++;
    this.time += TICK_SECONDS;
    this.#growFood();

    // Neugeborene kommen erst im nächsten Tick an die Reihe
    const count = this.blobs.length;
    for (let i = 0; i < count; i++) {
      const blob = this.blobs[i];
      blob.age += TICK_SECONDS;
      blob.energy -= energyCostPerSecond(blob.genes, this.config) * TICK_SECONDS;
      if (blob.energy <= 0) continue;

      blob.previousPosition = blob.position;
      this.#look(blob);
      this.#move(blob);
      this.#eat(blob);
      if (blob.energy >= this.config.reproductionEnergy) this.#reproduce(blob);
    }

    this.food = this.food.filter((food) => !food.isEaten);
    const before = this.blobs.length;
    this.blobs = this.blobs.filter((blob) => blob.energy > 0);
    this.deaths += before - this.blobs.length;
    this.#keepApart();
  }

  #growFood() {
    this.#foodDue += this.config.foodPerSecond * TICK_SECONDS;
    while (this.#foodDue >= 1) {
      this.#foodDue--;
      if (this.food.length < this.config.maxFood) this.addFood(this.#randomHabitat());
    }
  }

  #randomHabitat() {
    let point;
    do point = randomPoint(this.#random);
    while (!this.terrain.isHabitat(point));
    return point;
  }

  /** Sucht das nächste Futter in Sichtweite, das ohne Schwimmen erreichbar ist. */
  #look(blob) {
    if (blob.detourSeconds > 0) {
      blob.detourSeconds -= TICK_SECONDS;
      blob.target = null;
      return;
    }
    if (blob.target?.isEaten) blob.target = null;
    else if ((this.#tick + blob.id) % LOOK_EVERY_TICKS !== 0) return;

    // Grösserer Wert = näher, 1 = am gleichen Ort. Das spart den teuren acos.
    let closest = Math.cos(blob.genes.vision / this.config.planetRadius);
    let nearest = null;
    for (const food of this.food) {
      const closeness = dot(blob.position, food.position);
      if (closeness < closest || food.isEaten) continue;
      if (!this.#isPathClear(blob.position, food.position)) continue;
      closest = closeness;
      nearest = food;
    }
    blob.target = nearest;
  }

  #isPathClear(from, to) {
    const angle = angleBetween(from, to);
    const direction = directionTo(from, to);
    const stepAngle = PATH_CHECK_DISTANCE / this.config.planetRadius;
    for (let walked = stepAngle; walked < angle; walked += stepAngle) {
      if (!this.terrain.isHabitat(pointAhead(from, direction, walked))) return false;
    }
    return true;
  }

  #move(blob) {
    let angle = (blob.genes.speed * TICK_SECONDS) / this.config.planetRadius;
    if (blob.target) {
      blob.heading = directionTo(blob.position, blob.target.position);
      // Nicht über das Futter hinausschiessen
      angle = Math.min(angle, angleBetween(blob.position, blob.target.position));
    } else {
      const change = randomBetween(this.#random, -WANDER_TURN, WANDER_TURN) * TICK_SECONDS;
      blob.heading = turn(blob.heading, blob.position, change);
    }

    const next = pointAhead(blob.position, blob.heading, angle);
    if (this.terrain.isHabitat(next)) {
      blob.position = next;
      blob.heading = alignDirection(blob.heading, next);
    } else {
      this.#turnAwayFromWater(blob, angle);
    }
  }

  /** Dreht so wenig wie nötig, bis wieder Land vor dem Blob liegt. */
  #turnAwayFromWater(blob, angle) {
    const side = this.#random() < 0.5 ? 1 : -1;
    const lookAhead = angle + blob.genes.size / this.config.planetRadius;
    for (let change = Math.PI / 6; change <= Math.PI; change += Math.PI / 6) {
      for (const sign of [side, -side]) {
        const heading = turn(blob.heading, blob.position, change * sign);
        if (!this.terrain.isHabitat(pointAhead(blob.position, heading, lookAhead))) continue;
        blob.heading = heading;
        blob.detourSeconds = DETOUR_SECONDS;
        return;
      }
    }
    blob.heading = randomDirection(blob.position, this.#random);
  }

  /** Frisst alles, was der Körper berührt. Grosse Blobs erreichen dadurch mehr. */
  #eat(blob) {
    const reach = Math.cos((blob.genes.size + this.config.foodRadius) / this.config.planetRadius);
    for (const food of this.food) {
      if (food.isEaten || dot(blob.position, food.position) < reach) continue;
      food.isEaten = true;
      blob.energy += this.config.foodEnergy;
    }
  }

  /** Der Blob teilt sich: Die Hälfte der Energie geht an den Nachwuchs mit mutierten Genen. */
  #reproduce(parent) {
    parent.energy /= 2;
    const child = this.addBlob({
      genes: mutateGenes(parent.genes, this.config.mutationStrength, this.#random),
      position: parent.position,
      energy: parent.energy,
      generation: parent.generation + 1,
    });
    this.births++;
    this.highestGeneration = Math.max(this.highestGeneration, child.generation);
  }

  /** Schiebt Blobs auseinander, die ineinander stehen. */
  #keepApart() {
    const { planetRadius } = this.config;
    for (let i = 0; i < this.blobs.length; i++) {
      const a = this.blobs[i];
      for (let j = i + 1; j < this.blobs.length; j++) {
        const b = this.blobs[j];
        const space = ((a.genes.size + b.genes.size) * PERSONAL_SPACE) / planetRadius;
        // Für kleine Winkel gilt cos(w) ≈ 1 - w²/2
        if (dot(a.position, b.position) < 1 - (space * space) / 2) continue;
        const overlap = space - angleBetween(a.position, b.position);
        // Nur ein Teil pro Tick, damit es wie sanftes Wegdrücken aussieht
        const direction = overlap > space * 0.99 ? a.heading : directionTo(a.position, b.position);
        this.#push(b, direction, overlap * 0.15);
        this.#push(a, direction, -overlap * 0.15);
      }
    }
  }

  #push(blob, direction, angle) {
    const next = pointAhead(blob.position, direction, angle);
    if (!this.terrain.isHabitat(next)) return;
    blob.position = next;
    blob.heading = alignDirection(blob.heading, next);
  }
}
