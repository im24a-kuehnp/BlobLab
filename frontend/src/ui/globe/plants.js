import * as THREE from 'three';
import { createRandom, randomBetween } from '../../simulation/random.js';
import { randomDirection, randomPoint } from '../../simulation/sphere.js';
import { ball, model, part, standingRotation } from './geometry.js';
import { createOutlineMaterial, createToonMaterial } from './materials.js';
import { moistureAt, temperatureAt } from './planet.js';

/** So viele zufällige Orte werden geprüft. Nur an einem Teil davon wächst etwas. */
const ATTEMPTS = 26000;
const FLOWER_COLORS = ['#ffffff', '#ffb3d1', '#ffd0a6', '#d3c0ff'];

/** Alle Modelle stehen auf y = 0. Bäume sind etwa 10 Einheiten hoch. */
const SPECIES = {
  conifer: {
    create: () => model(trunk(0.9, 3), cone(3.8, 5, 4.2), cone(3.1, 4.4, 6.8), cone(2.2, 4, 9.4)),
    sway: 0.006,
  },
  roundTree: {
    create: () =>
      model(
        trunk(0.9, 5),
        ball(3.4, '#5fc46a', { y: 7 }),
        ball(2.3, '#74d477', { x: 2.3, y: 6 }),
        ball(2.2, '#54b565', { x: -2.1, y: 6.1, z: 0.8 }),
      ),
    sway: 0.006,
  },
  cactus: {
    create: () =>
      model(
        ball(1.3, '#4fae74', { y: 4, stretch: [1, 3.2, 1] }),
        ball(0.8, '#4fae74', { x: 1.9, y: 4.6, stretch: [1, 2, 1] }),
        ball(0.8, '#4fae74', { x: -1.8, y: 3.7, stretch: [1, 1.8, 1] }),
        ball(0.7, '#ff8fb3', { y: 8.2 }),
      ),
    sway: 0.002,
  },
  rock: {
    create: () =>
      model(
        ball(2.2, '#b9b4c4', { y: 0.8, stretch: [1.2, 0.8, 1], detail: 4 }),
        ball(1.3, '#a39db3', { x: 2, y: 0.4, z: 0.8, detail: 4 }),
      ),
    sway: 0,
  },
  grass: {
    create: () =>
      model(blade('#57b357', 0, 0.1), blade('#6cc760', 0.6, -0.35), blade('#57b357', -0.6, 0.4)),
    sway: 0.06,
    isSmall: true,
  },
  flower: {
    create: () =>
      model(blade('#57b357', 0, 0), ...petals(), ball(0.45, '#ffd23f', { y: 2.7, detail: 4 })),
    sway: 0.04,
    isSmall: true,
    colors: FLOWER_COLORS,
  },
};

/**
 * Verteilt Pflanzen und Steine passend zu Höhe, Feuchtigkeit und Temperatur.
 * @param {number} density 1 = volle Anzahl, weniger für schwache Geräte
 */
export function createPlants(terrain, radius, density) {
  const random = createRandom(5);
  const places = Object.fromEntries(Object.keys(SPECIES).map((name) => [name, []]));
  for (let i = 0; i < ATTEMPTS * density; i++) {
    const point = randomPoint(random);
    const height = terrain.heightAt(point);
    const species = chooseSpecies(point, height, terrain, random);
    if (species) places[species].push({ point, height });
  }

  const plants = new Plants(radius);
  for (const [name, spots] of Object.entries(places)) {
    plants.addSpecies(SPECIES[name], spots, random);
  }
  return plants;
}

/** Mitten der zwölf Regionen, gleichmässig über die Kugel verteilt (Ecken eines Ikosaeders) */
const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;
const REGIONS = [1, -1].flatMap((a) =>
  [GOLDEN_RATIO, -GOLDEN_RATIO].flatMap((b) =>
    [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ].map((corner) => new THREE.Vector3(...corner).normalize()),
  ),
);
/** Weitester Punkt einer Region von ihrer Mitte, mit etwas Reserve für hohe Bäume (Radiant) */
const REGION_REACH = 0.66 + 0.3;

/** Pflanzen sind nach Regionen aufgeteilt, damit die Rückseite nicht gezeichnet werden muss. */
class Plants extends THREE.Group {
  #radius;
  #regions = REGIONS.map((center) => ({ center, group: new THREE.Group() }));

  constructor(radius) {
    super();
    this.#radius = radius;
    this.add(...this.#regions.map(({ group }) => group));
  }

  addSpecies(species, spots, random) {
    const geometry = species.create();
    const nearestRegion = (point) =>
      REGIONS.reduce(
        (best, center, i) => (center.dot(point) > REGIONS[best].dot(point) ? i : best),
        0,
      );
    const regionOf = spots.map(({ point }) => nearestRegion(point));
    this.#regions.forEach(({ group }, region) => {
      const own = spots.filter((_, i) => regionOf[i] === region);
      if (own.length) group.add(...createCrowd(geometry, species, own, this.#radius, random));
    });
  }

  /** Blendet Regionen hinter dem Horizont aus. */
  update(cameraPosition) {
    const horizon = Math.acos(Math.min(1, this.#radius / cameraPosition.length()));
    for (const { center, group } of this.#regions) {
      group.visible = center.angleTo(cameraPosition) < horizon + REGION_REACH;
    }
  }
}

function createCrowd(geometry, { sway, isSmall, colors }, spots, radius, random) {
  const material = createToonMaterial({ vertexColors: true, sway });
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();

  spots.forEach(({ point, height }, i) => {
    // Etwas einsinken lassen, damit am Hang keine Lücke entsteht
    transform.position.copy(point).multiplyScalar(radius + height - 0.4);
    const up = new THREE.Vector3().copy(point);
    standingRotation(up, randomDirection(point, random), transform.quaternion);
    transform.scale.setScalar(randomBetween(random, 0.75, 1.35));
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
    if (colors) color.set(colors[Math.floor(random() * colors.length)]);
    else color.setScalar(randomBetween(random, 0.86, 1.08));
    mesh.setColorAt(i, color);
  });
  mesh.frustumCulled = false;
  mesh.castShadow = !isSmall;
  mesh.receiveShadow = true;
  if (isSmall) return [mesh];

  const outline = new THREE.InstancedMesh(
    geometry,
    createOutlineMaterial(0.55, { sway }),
    spots.length,
  );
  outline.instanceMatrix = mesh.instanceMatrix;
  outline.frustumCulled = false;
  return [mesh, outline];
}

function chooseSpecies(point, height, terrain, random) {
  if (height < 1.7 || height > 24) return null;
  const temperature = temperatureAt(point, terrain);
  const moisture = moistureAt(point, terrain);
  const chance = random();
  if (chance < 0.012) return 'rock';
  if (temperature < 0.15 || height > 17) return null;
  if (moisture < -0.36) return temperature > 0.45 && chance < 0.05 ? 'cactus' : null;

  // Wälder stehen in Gruppen, dazwischen bleibt Platz, um die Blobs zu sehen
  const forest = terrain.layeredNoise(point, 7, 2, 240) + moisture * 0.4;
  if (forest > 0.12 && chance < 0.34) {
    return temperature < 0.4 || height > 9 ? 'conifer' : 'roundTree';
  }
  if (chance > 0.93) return 'flower';
  return chance > 0.6 ? 'grass' : null;
}

function trunk(radius, height) {
  const cylinder = new THREE.CylinderGeometry(radius * 0.8, radius, height, 8);
  return part(cylinder.translate(0, height / 2, 0), '#8a5a44');
}

function cone(radius, height, y) {
  return part(new THREE.ConeGeometry(radius, height, 12).translate(0, y, 0), '#3f9d74');
}

function blade(color, x, lean) {
  const geometry = new THREE.ConeGeometry(0.32, 2.6, 4);
  return part(geometry.translate(0, 1.3, 0).rotateZ(lean).translate(x, 0, 0), color);
}

function petals() {
  return Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * 0.65, Math.sin(angle) * 0.65];
    return ball(0.5, '#ffffff', { x, y: 2.5, z, detail: 4 });
  });
}
