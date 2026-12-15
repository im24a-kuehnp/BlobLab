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
/** Unterschiede zwischen Blobs aus der gleichen Mischung */
const SPAWN_VARIATION = 0.1;
/** Umkreis, in dem eine Gruppe landet (Radiant) */
const LANDING_AREA = 0.7;
/** Proviant: So viele Beeren landen pro Blob mit, damit eine Gruppe nicht gleich verhungert */
const BERRIES_PER_BLOB = 2;
/** Ab so viel Abstand (Anteil beider Radien) schieben sich Blobs auseinander */
const PERSONAL_SPACE = 0.85;

/** Räuber fressen nur Blobs, die höchstens so viel grösser sind wie sie selbst */
const PREY_SIZE_LIMIT = 1.1;
/** Nachwuchs wird nicht sofort wieder gefressen (Sekunden) */
const PREY_MIN_AGE = 1.5;
const FULL_SECONDS = 6;
/** Räuber aus dem Labor landen satt, damit sich die Beute zuerst verteilen kann (Sekunden) */
const FULL_AFTER_LANDING = 8;
/** Von der Energie der Beute kommt nur ein Teil an, dazu eine feste Menge */
const PREY_ENERGY_SHARE = 0.6;
const PREY_ENERGY_BASE = 15;
/** Beeren sättigen Räuber schlechter */
const PREDATOR_BERRY_SHARE = 0.5;
const POISON_DAMAGE = 60;
const FLEE_DISTANCE = 45;
const FLEE_SECONDS = 0.6;

const DASH_FACTOR = 1.7;
const FROST_FACTOR = 0.35;
const FROST_SECONDS = 2;
/** Energieverlust pro Sekunde bei Berührung */
const BURN_DAMAGE = 12;
/** So viel weiter reicht ein Magnet (Welt-Einheiten) */
const MAGNET_REACH = 18;
const GOURMET_FACTOR = 1.5;
const MUTANT_FACTOR = 3;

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
  #predators = [];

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
  addBlob({ genes, type = 'normal', position, energy = this.config.startEnergy, generation = 1 }) {
    const place = position ?? this.#randomHabitat();
    const blob = createBlob({
      id: this.#nextId++,
      type,
      position: place,
      heading: randomDirection(place, this.#random),
      energy,
      genes,
      generation,
    });
    this.blobs.push(blob);
    return blob;
  }

  /**
   * Lässt eine Gruppe aus dem Labor landen, möglichst in der Nähe von near.
   * Alle haben fast die gleichen Gene, damit die Auslese etwas zum Auswählen hat.
   */
  spawn({ type, genes, count, near }) {
    for (let i = 0; i < count; i++) {
      const blob = this.addBlob({
        type,
        genes: mutateGenes(genes, SPAWN_VARIATION, this.#random),
        position: this.#habitatNear(near),
      });
      blob.fullSeconds = FULL_AFTER_LANDING;
    }
    const berries = Math.min(count * BERRIES_PER_BLOB, this.config.maxFood - this.food.length);
    for (let i = 0; i < berries; i++) this.addFood(this.#habitatNear(near));
  }

  addFood(position) {
    const food = { position, bornAt: this.time, isGone: false };
    this.food.push(food);
    return food;
  }

  step() {
    this.#tick++;
    this.time += TICK_SECONDS;
    this.#growFood();
    this.#predators = this.blobs.filter((blob) => blob.abilities.predator);

    // Neugeborene kommen erst im nächsten Tick an die Reihe
    const count = this.blobs.length;
    for (let i = 0; i < count; i++) {
      const blob = this.blobs[i];
      blob.age += TICK_SECONDS;
      blob.energy -= energyCostPerSecond(blob.genes, this.config, blob.type) * TICK_SECONDS;
      if (blob.energy <= 0) continue;
      blob.slowedSeconds -= TICK_SECONDS;
      blob.fullSeconds -= TICK_SECONDS;

      blob.previousPosition = blob.position;
      this.#look(blob);
      this.#move(blob);
      this.#eat(blob);
      if (blob.energy >= this.config.reproductionEnergy) this.#reproduce(blob);
    }

    this.food = this.food.filter((food) => !food.isGone);
    this.#removeDead();
    this.#keepApart();
  }

  #removeDead() {
    const before = this.blobs.length;
    for (const blob of this.blobs) blob.isGone = blob.energy <= 0;
    this.blobs = this.blobs.filter((blob) => !blob.isGone);
    this.deaths += before - this.blobs.length;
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

  /** Sucht rund um einen Ort immer weiter aussen, bis Land kommt. */
  findLandNear(center) {
    for (let distance = 0; distance < Math.PI; distance += 0.02) {
      const point = pointAhead(center, randomDirection(center, this.#random), distance);
      if (this.terrain.isHabitat(point)) return point;
    }
    return this.#randomHabitat();
  }

  #habitatNear(center) {
    if (!center) return this.#randomHabitat();
    for (let attempt = 0; attempt < 40; attempt++) {
      const distance = Math.sqrt(this.#random()) * LANDING_AREA;
      const point = pointAhead(center, randomDirection(center, this.#random), distance);
      if (this.terrain.isHabitat(point)) return point;
    }
    // Dort ist nur Meer
    return this.#randomHabitat();
  }

  #canStandOn(blob, point) {
    return blob.abilities.swimmer || this.terrain.isHabitat(point);
  }

  /** Sucht das nächste erreichbare Futter in Sichtweite. Vor Räubern läuft er zuerst weg. */
  #look(blob) {
    if (blob.detourSeconds > 0) {
      blob.detourSeconds -= TICK_SECONDS;
      blob.target = null;
      return;
    }
    if (blob.target?.isGone) blob.target = null;
    else if ((this.#tick + blob.id) % LOOK_EVERY_TICKS !== 0) return;

    const threat = this.#nearestThreat(blob);
    if (threat) {
      const awayFromThreat = turn(
        directionTo(blob.position, threat.position),
        blob.position,
        Math.PI,
      );
      blob.heading = awayFromThreat;
      blob.detourSeconds = FLEE_SECONDS;
      blob.target = null;
      return;
    }

    // Grösserer Wert = näher, 1 = am gleichen Ort. Das spart den teuren acos.
    let closest = Math.cos(blob.genes.vision / this.config.planetRadius);
    let nearest = null;
    const consider = (candidate) => {
      const closeness = dot(blob.position, candidate.position);
      if (closeness < closest || candidate.isGone) return;
      if (!blob.abilities.swimmer && !this.#isPathClear(blob.position, candidate.position)) return;
      closest = closeness;
      nearest = candidate;
    };
    if (blob.abilities.predator && blob.fullSeconds <= 0) {
      for (const other of this.blobs) if (canEat(blob, other)) consider(other);
    }
    // Beeren sind für Räuber nur die Notlösung
    if (!nearest) this.food.forEach(consider);
    blob.target = nearest;
  }

  #nearestThreat(blob) {
    let closest = Math.cos(Math.min(FLEE_DISTANCE, blob.genes.vision) / this.config.planetRadius);
    let nearest = null;
    for (const predator of this.#predators) {
      const closeness = dot(blob.position, predator.position);
      if (closeness < closest || predator.fullSeconds > 0 || !canEat(predator, blob)) continue;
      closest = closeness;
      nearest = predator;
    }
    return nearest;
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
    if (blob.slowedSeconds > 0) angle *= FROST_FACTOR;
    if (blob.target && blob.abilities.dash) angle *= DASH_FACTOR;

    if (blob.target) {
      blob.heading = directionTo(blob.position, blob.target.position);
      // Nicht über das Futter hinausschiessen
      angle = Math.min(angle, angleBetween(blob.position, blob.target.position));
    } else {
      const change = randomBetween(this.#random, -WANDER_TURN, WANDER_TURN) * TICK_SECONDS;
      blob.heading = turn(blob.heading, blob.position, change);
    }

    const next = pointAhead(blob.position, blob.heading, angle);
    if (this.#canStandOn(blob, next)) {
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
    const { predator, magnet, gourmet } = blob.abilities;
    const { foodRadius, foodEnergy, planetRadius } = this.config;
    const reach = blob.genes.size + foodRadius + (magnet ? MAGNET_REACH : 0);
    const closeness = Math.cos(reach / planetRadius);
    const energy =
      foodEnergy * (gourmet ? GOURMET_FACTOR : 1) * (predator ? PREDATOR_BERRY_SHARE : 1);
    for (const food of this.food) {
      if (food.isGone || dot(blob.position, food.position) < closeness) continue;
      food.isGone = true;
      blob.energy += energy;
    }
    if (predator && blob.target?.genes) this.#bite(blob, blob.target);
  }

  #bite(predator, prey) {
    const reach = (predator.genes.size + prey.genes.size) / this.config.planetRadius;
    if (prey.isGone || dot(predator.position, prey.position) < Math.cos(reach)) return;
    predator.energy += prey.energy * PREY_ENERGY_SHARE + PREY_ENERGY_BASE;
    if (prey.abilities.toxic) predator.energy -= POISON_DAMAGE;
    predator.fullSeconds = FULL_SECONDS;
    predator.target = null;
    prey.energy = 0;
    prey.isGone = true;
  }

  /** Der Blob teilt sich und seine Energie gleichmässig auf. Nachwuchs hat mutierte Gene. */
  #reproduce(parent) {
    const { splitter, mutant } = parent.abilities;
    const children = splitter ? 2 : 1;
    const strength = this.config.mutationStrength * (mutant ? MUTANT_FACTOR : 1);
    parent.energy /= children + 1;
    for (let i = 0; i < children; i++) {
      this.addBlob({
        type: parent.type,
        genes: mutateGenes(parent.genes, strength, this.#random),
        position: parent.position,
        energy: parent.energy,
        generation: parent.generation + 1,
      });
      this.births++;
    }
    this.highestGeneration = Math.max(this.highestGeneration, parent.generation + 1);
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
        if (a.type === b.type) continue;
        touch(a, b);
        touch(b, a);
      }
    }
  }

  #push(blob, direction, angle) {
    const next = pointAhead(blob.position, direction, angle);
    if (!this.#canStandOn(blob, next)) return;
    blob.position = next;
    blob.heading = alignDirection(blob.heading, next);
  }
}

/** Die eigene Art wird nie gefressen. */
function canEat(predator, prey) {
  return (
    prey.type !== predator.type &&
    !prey.abilities.armored &&
    !prey.abilities.hidden &&
    !prey.isGone &&
    prey.age > PREY_MIN_AGE &&
    prey.genes.size < predator.genes.size * PREY_SIZE_LIMIT
  );
}

/** Was passiert, wenn ein Blob einen Blob einer anderen Art berührt */
function touch(blob, other) {
  if (blob.abilities.frost && !other.abilities.frost) other.slowedSeconds = FROST_SECONDS;
  if (blob.abilities.burning && !other.abilities.burning && !other.abilities.armored) {
    other.energy -= BURN_DAMAGE * TICK_SECONDS;
  }
}
