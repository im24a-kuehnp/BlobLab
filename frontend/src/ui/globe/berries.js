import * as THREE from 'three';
import { easeOutBack } from './blobs.js';
import { ball, model, standingRotation } from './geometry.js';
import { createOutlineMaterial, createToonMaterial } from './materials.js';

const GROW_SECONDS = 0.6;

/** Futter: Beeren mit Blatt, die aus dem Boden wachsen und leicht wippen */
export class Berries extends THREE.Group {
  #terrain;
  #radius;
  #mesh;
  #outline;
  /** Ort und Drehung pro Beere. Ändern sich nie, darum nur einmal berechnet. */
  #spots = new WeakMap();
  #transform = new THREE.Object3D();

  constructor(terrain, planetRadius, maxCount) {
    super();
    this.#terrain = terrain;
    this.#radius = planetRadius;
    const geometry = model(
      ball(1, '#ff4f5e', { y: 1, detail: 8 }),
      ball(0.28, '#ffd9dc', { x: 0.45, y: 1.5, z: 0.65, detail: 5 }),
      ball(0.5, '#4fbf5b', { x: 0.35, y: 2.05, stretch: [1.4, 0.4, 0.8], detail: 5 }),
    );
    const material = createToonMaterial({ vertexColors: true });
    this.#mesh = new THREE.InstancedMesh(geometry, material, maxCount);
    this.#outline = new THREE.InstancedMesh(geometry, createOutlineMaterial(0.6), maxCount);
    this.#outline.instanceMatrix = this.#mesh.instanceMatrix;
    this.#mesh.castShadow = true;
    this.#mesh.frustumCulled = this.#outline.frustumCulled = false;
    this.add(this.#mesh, this.#outline);
  }

  update(food, simulationTime, size) {
    const transform = this.#transform;
    food.forEach((berry, i) => {
      if (!this.#spots.has(berry)) this.#spots.set(berry, this.#plant(berry.position));
      const { place, rotation } = this.#spots.get(berry);
      const age = simulationTime - berry.bornAt;
      // Futter vom Anfang ist schon reif
      const grown = berry.bornAt === 0 ? 1 : easeOutBack(Math.min(1, age / GROW_SECONDS));
      const bounce = 1 + Math.sin(age * 3) * 0.05;
      transform.position.copy(place);
      transform.quaternion.copy(rotation);
      transform.scale.set(1 / bounce, bounce, 1 / bounce).multiplyScalar(size * grown);
      transform.updateMatrix();
      this.#mesh.setMatrixAt(i, transform.matrix);
    });
    this.#mesh.count = this.#outline.count = food.length;
    this.#mesh.instanceMatrix.needsUpdate = true;
  }

  #plant(position) {
    const up = new THREE.Vector3().copy(position);
    const side = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    return {
      rotation: standingRotation(up, side),
      place: up.clone().multiplyScalar(this.#radius + this.#terrain.heightAt(position)),
    };
  }
}
