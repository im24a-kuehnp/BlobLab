import * as THREE from 'three';
import { GENES } from '../../simulation/genes.js';
import { ball, model, part, standingRotation } from './geometry.js';
import { INK, createOutlineMaterial, createToonMaterial } from './materials.js';

/** So viele Blobs werden höchstens gezeichnet */
const MAX_BLOBS = 1500;
const GROW_SECONDS = 0.5;
const VANISH_SECONDS = 0.45;
const TURN_SPEED = 9;

/** Von langsam bis schnell. Kein Grün, damit man die Blobs auf der Wiese sieht. */
export const SPEED_COLORS = ['#4aa8ff', '#8f7bff', '#e26be0', '#ff6f7d', '#ffa23e', '#ffe14d'];
/** Ab hier ist alles gelb. Noch schnellere Blobs sind selten. */
const FASTEST_COLOR_SPEED = 130;
const speedColors = SPEED_COLORS.map((color) => new THREE.Color(color));

/**
 * Zeichnet alle Blobs. Merkt sich pro Blob, wie er zuletzt aussah, damit Drehen, Hüpfen,
 * Wachsen und Verschwinden weich aussehen.
 */
export class Blobs extends THREE.Group {
  #terrain;
  #radius;
  #body;
  #meshes;
  #looks = new Map();

  #matrix = new THREE.Matrix4();
  #rotation = new THREE.Quaternion();
  #scale = new THREE.Vector3();
  #place = new THREE.Vector3();

  constructor(terrain, planetRadius) {
    super();
    this.#terrain = terrain;
    this.#radius = planetRadius;

    const shape = createBodyShape();
    const faceMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.#body = new THREE.InstancedMesh(shape, createToonMaterial(), MAX_BLOBS);
    this.#body.setColorAt(0, speedColors[0]);
    this.#body.castShadow = true;
    const face = new THREE.InstancedMesh(createFace(), faceMaterial, MAX_BLOBS);
    const outline = new THREE.InstancedMesh(shape, createOutlineMaterial(0.95), MAX_BLOBS);
    face.instanceMatrix = outline.instanceMatrix = this.#body.instanceMatrix;

    this.#meshes = [this.#body, face, outline];
    for (const mesh of this.#meshes) mesh.frustumCulled = false;
    this.add(...this.#meshes);
  }

  /** Vergisst alle Blobs sofort, ohne sie verschwinden zu lassen. */
  reset() {
    this.#looks.clear();
  }

  /** @param {number} seconds Zeit seit dem letzten Bild, 0 bei Pause */
  update(blobs, progress, seconds) {
    const alive = new Set();
    for (const blob of blobs) {
      alive.add(blob.id);
      this.#follow(blob, progress, seconds);
    }

    let count = 0;
    for (const [id, look] of this.#looks) {
      if (!alive.has(id)) look.vanished += seconds / VANISH_SECONDS;
      if (look.vanished >= 1) this.#looks.delete(id);
      else if (count < MAX_BLOBS) this.#draw(look, count++);
    }
    for (const mesh of this.#meshes) mesh.count = count;
    this.#body.instanceMatrix.needsUpdate = true;
    this.#body.instanceColor.needsUpdate = true;
  }

  #follow(blob, progress, seconds) {
    this.#place.copy(blob.previousPosition).lerp(blob.position, progress).normalize();
    let look = this.#looks.get(blob.id);
    if (!look) {
      look = {
        up: this.#place.clone(),
        heading: new THREE.Vector3().copy(blob.heading),
        hop: Math.random(),
        vanished: 0,
        size: blob.genes.size,
        color: speedColor(blob.genes.speed),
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

  #draw(look, index) {
    const inAir = Math.abs(Math.sin(look.hop * Math.PI));
    // In der Luft lang gezogen, beim Landen platt gedrückt
    const stretch = 0.84 + inAir * 0.3;
    const grown = easeOutBack(Math.min(1, look.age / GROW_SECONDS + 0.15));
    const size = look.size * grown * (1 - look.vanished);
    const wide = size / Math.sqrt(stretch);
    const height = this.#terrain.heightAt(look.up) + inAir * look.size * 0.65;

    this.#place.copy(look.up).multiplyScalar(this.#radius + height);
    standingRotation(look.up, look.heading, this.#rotation);
    this.#scale.set(wide, size * stretch, wide);
    this.#body.setMatrixAt(index, this.#matrix.compose(this.#place, this.#rotation, this.#scale));
    this.#body.setColorAt(index, look.color);
  }
}

/** Wächst kurz über das Ziel hinaus und federt zurück */
export function easeOutBack(t) {
  return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
}

function speedColor(speed) {
  const { min } = GENES.speed;
  const share = THREE.MathUtils.clamp((speed - min) / (FASTEST_COLOR_SPEED - min), 0, 1);
  const position = share * (speedColors.length - 1);
  const index = Math.min(speedColors.length - 2, Math.floor(position));
  return speedColors[index].clone().lerp(speedColors[index + 1], position - index);
}

/** Tropfenform mit Füssen und einem Fühler. Radius 1, steht auf y = 0, schaut nach +z. */
function createBodyShape() {
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const { position } = sphere.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    // Unten breit und flach, oben schmaler
    const width = 1.06 - 0.2 * Math.max(0, y) ** 1.5;
    position.setXYZ(i, position.getX(i) * width, y < 0 ? y * 0.75 : y, position.getZ(i) * width);
  }
  sphere.computeVertexNormals();
  const feeler = new THREE.CylinderGeometry(0.06, 0.09, 0.5, 8).rotateX(-0.25);
  const foot = (x) =>
    ball(0.3, '#ffffff', { x, y: 0.15, z: 0.35, stretch: [1, 0.6, 1.4], detail: 8 });
  return model(
    part(sphere.translate(0, 0.85, 0), '#ffffff'),
    part(feeler.translate(0, 2, -0.08), '#ffffff'),
    ball(0.19, '#ffffff', { y: 2.3, z: -0.15, detail: 8 }),
    foot(0.45),
    foot(-0.45),
  );
}

function createFace() {
  const eye = (side) => [
    ball(0.335, INK, { x: side * 0.4, y: 1.18, z: 0.74, stretch: [1, 1.15, 0.6] }),
    ball(0.28, '#ffffff', { x: side * 0.41, y: 1.18, z: 0.83, stretch: [1, 1.15, 0.6] }),
    ball(0.15, INK, { x: side * 0.38, y: 1.17, z: 0.98, stretch: [1, 1.2, 0.5] }),
    ball(0.05, '#ffffff', { x: side * 0.38 + 0.05, y: 1.25, z: 1.055, stretch: [1, 1, 0.5] }),
  ];
  const cheek = (side) =>
    ball(0.14, '#ff9fb0', { x: side * 0.68, y: 0.82, z: 0.76, stretch: [1, 0.65, 0.5] });
  const mouth = new THREE.TorusGeometry(0.13, 0.035, 6, 12, Math.PI).rotateZ(Math.PI);
  return model(
    ...eye(1),
    ...eye(-1),
    cheek(1),
    cheek(-1),
    part(mouth.translate(0, 0.82, 1.04), INK),
  );
}
