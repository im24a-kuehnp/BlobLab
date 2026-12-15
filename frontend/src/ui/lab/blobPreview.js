import * as THREE from 'three';
import { blobModel } from '../globe/blobModels.js';
import { easeOutBack } from '../globe/blobs.js';
import { time } from '../globe/materials.js';

const TURN_SPEED = 0.7;
const GROW_SECONDS = 0.6;
/** Ab dieser Körpergrösse füllt der Blob das Bild */
const LARGEST_SIZE = 16;
/** Gleicher Massstab wie auf dem Planeten, sonst wären die Umrisse viel zu dick */
const UNIT = 9;

/** Zeigt einen einzelnen Blob, der sich dreht und hüpft. */
export class BlobPreview {
  #canvas;
  #renderer;
  #scene = new THREE.Scene();
  #camera = new THREE.PerspectiveCamera(30, 1, 1, 50 * UNIT);
  #blob = new THREE.Group();
  #age = 0;
  #size = 1;
  #lastTime;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.#camera.position.set(0, 2.1 * UNIT, 7.6 * UNIT);
    this.#camera.lookAt(0, 1.25 * UNIT, 0);
    const sun = new THREE.DirectionalLight('#fff4dc', 2.4);
    sun.position.set(-2, 3, 4);
    this.#scene.add(sun, new THREE.AmbientLight('#cfd6ff', 1.5), this.#blob);
  }

  /** @param {number} size Grösse-Gen, damit man den Unterschied schon im Labor sieht */
  show(type, size) {
    const { layers, color } = blobModel(type, true);
    this.#blob.clear();
    for (const { geometry, material, isTinted } of layers) {
      // Gleiche Technik wie auf dem Planeten, damit Farbe und Umriss gleich aussehen
      const mesh = new THREE.InstancedMesh(geometry, material, 1);
      mesh.setMatrixAt(0, new THREE.Matrix4());
      if (isTinted) mesh.setColorAt(0, color);
      mesh.frustumCulled = false;
      this.#blob.add(mesh);
    }
    this.#age = 0;
    this.#size = UNIT * (0.62 + 0.5 * Math.min(1, size / LARGEST_SIZE));
  }

  /** Ein Bild zeichnen. Läuft nur, solange das Labor offen ist. */
  render(now) {
    const seconds = Math.min(0.1, (now - (this.#lastTime ?? now)) / 1000);
    this.#lastTime = now;
    this.#age += seconds;
    time.value += seconds;

    const hop = Math.abs(Math.sin(this.#age * 3.2));
    const stretch = 0.9 + hop * 0.16;
    const size = this.#size * easeOutBack(Math.min(1, this.#age / GROW_SECONDS));
    this.#blob.scale.set(size / Math.sqrt(stretch), size * stretch, size / Math.sqrt(stretch));
    this.#blob.position.y = hop * 0.25 * UNIT;
    this.#blob.rotation.y = Math.sin(this.#age * TURN_SPEED) * 0.9;

    this.#fitToScreen();
    this.#renderer.render(this.#scene, this.#camera);
  }

  #fitToScreen() {
    const { clientWidth, clientHeight } = this.#canvas;
    const ratio = Math.min(devicePixelRatio, 2);
    const isSame =
      this.#canvas.width === Math.floor(clientWidth * ratio) &&
      this.#canvas.height === Math.floor(clientHeight * ratio);
    if (isSame || !clientWidth) return;
    this.#renderer.setPixelRatio(ratio);
    this.#renderer.setSize(clientWidth, clientHeight, false);
    this.#camera.aspect = clientWidth / clientHeight;
    this.#camera.updateProjectionMatrix();
  }
}
