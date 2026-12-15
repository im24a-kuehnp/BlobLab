import * as THREE from 'three';
import { blobModel } from './blobModels.js';
import { standingRotation } from './geometry.js';

/** So viele Blobs einer Art werden höchstens gezeichnet */
const MAX_PER_TYPE = 700;
const GROW_SECONDS = 0.5;
const VANISH_SECONDS = 0.45;
const TURN_SPEED = 9;
/** Blobs aus dem Labor fallen vom Himmel */
const FALL_SECONDS = 0.9;
const FALL_HEIGHT = 130;
/** Am Rand des Planeten schauen Blobs noch hervor, auch wenn ihr Boden schon verdeckt ist */
const HORIZON_MARGIN = 0.3;

/**
 * Zeichnet alle Blobs. Merkt sich pro Blob, wie er zuletzt aussah, damit Drehen, Hüpfen,
 * Wachsen und Verschwinden weich aussehen.
 */
export class Blobs extends THREE.Group {
  #terrain;
  #radius;
  #crowds = new Map();
  #looks = new Map();

  #viewDirection = new THREE.Vector3();
  #horizon = 0;
  #matrix = new THREE.Matrix4();
  #rotation = new THREE.Quaternion();
  #scale = new THREE.Vector3();
  #place = new THREE.Vector3();

  constructor(terrain, planetRadius) {
    super();
    this.#terrain = terrain;
    this.#radius = planetRadius;
  }

  /** Vergisst alle Blobs sofort, ohne sie verschwinden zu lassen. */
  reset() {
    this.#looks.clear();
  }

  /**
   * @param {number} seconds Zeit seit dem letzten Bild, 0 bei Pause
   * @param {THREE.Vector3} cameraPosition Blobs hinter dem Horizont werden nicht gezeichnet
   */
  update(blobs, progress, seconds, cameraPosition) {
    const distance = cameraPosition.length();
    this.#viewDirection.copy(cameraPosition).divideScalar(distance);
    this.#horizon = this.#radius / distance - HORIZON_MARGIN;

    const alive = new Set();
    for (const blob of blobs) {
      alive.add(blob.id);
      this.#follow(blob, progress, seconds);
    }

    for (const crowd of this.#crowds.values()) crowd.count = 0;
    for (const [id, look] of this.#looks) {
      if (!alive.has(id)) look.vanished += seconds / VANISH_SECONDS;
      if (look.vanished >= 1) this.#looks.delete(id);
      else this.#draw(look);
    }
    for (const { meshes, count } of this.#crowds.values()) {
      for (const mesh of meshes) mesh.count = count;
      meshes[0].instanceMatrix.needsUpdate = true;
    }
  }

  #follow(blob, progress, seconds) {
    this.#place.copy(blob.previousPosition).lerp(blob.position, progress).normalize();
    let look = this.#looks.get(blob.id);
    if (!look) {
      look = {
        type: blob.type,
        up: this.#place.clone(),
        heading: new THREE.Vector3().copy(blob.heading),
        hop: Math.random(),
        vanished: 0,
        size: blob.genes.size,
        fallsFromSky: blob.generation === 1,
      };
      this.#looks.set(blob.id, look);
    }

    // Ein Hüpfer ist etwa vier Körperradien lang
    const walked = look.up.distanceTo(this.#place) * this.#radius;
    look.hop += walked / (look.size * 4);
    look.up.copy(this.#place);
    look.age = blob.age;

    // Richtung nachziehen statt ruckartig drehen. Bei einer Kehrtwende zuerst seitlich anstossen.
    if (look.heading.dot(blob.heading) < -0.95) {
      look.heading.add(this.#place.cross(look.heading).multiplyScalar(0.2));
    }
    look.heading.lerp(blob.heading, 1 - Math.exp(-seconds * TURN_SPEED)).normalize();
  }

  #draw(look) {
    const falling = look.fallsFromSky ? Math.max(0, 1 - look.age / FALL_SECONDS) : 0;
    if (falling === 0 && look.up.dot(this.#viewDirection) < this.#horizon) return;
    const crowd = this.#crowdOf(look.type);
    if (crowd.count >= MAX_PER_TYPE) return;

    const inAir = falling > 0 ? 1 : Math.abs(Math.sin(look.hop * Math.PI));
    // In der Luft lang gezogen, beim Landen platt gedrückt
    const stretch = 0.84 + inAir * 0.3;
    const grown = look.fallsFromSky ? 1 : easeOutBack(Math.min(1, look.age / GROW_SECONDS + 0.15));
    const size = look.size * grown * (1 - look.vanished);
    const wide = size / Math.sqrt(stretch);
    // Schwimmer liegen halb im Wasser
    const ground = Math.max(-look.size * 0.5, this.#terrain.heightAt(look.up));
    const height = ground + inAir * look.size * 0.65 + falling * FALL_HEIGHT;

    this.#place.copy(look.up).multiplyScalar(this.#radius + height);
    standingRotation(look.up, look.heading, this.#rotation);
    this.#scale.set(wide, size * stretch, wide);
    this.#matrix.compose(this.#place, this.#rotation, this.#scale);
    crowd.meshes[0].setMatrixAt(crowd.count++, this.#matrix);
  }

  /** Alle Blobs einer Art werden zusammen gezeichnet. Das entsteht erst, wenn es sie gibt. */
  #crowdOf(type) {
    if (!this.#crowds.has(type)) {
      const { layers, color } = blobModel(type);
      const meshes = layers.map(({ geometry, material, isTinted }) => {
        const mesh = new THREE.InstancedMesh(geometry, material, MAX_PER_TYPE);
        if (isTinted) for (let i = 0; i < MAX_PER_TYPE; i++) mesh.setColorAt(i, color);
        mesh.frustumCulled = false;
        return mesh;
      });
      for (const mesh of meshes) mesh.instanceMatrix = meshes[0].instanceMatrix;
      meshes[0].castShadow = true;
      this.add(...meshes);
      this.#crowds.set(type, { meshes, count: 0 });
    }
    return this.#crowds.get(type);
  }
}

/** Wächst kurz über das Ziel hinaus und federt zurück */
export function easeOutBack(t) {
  return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
}
