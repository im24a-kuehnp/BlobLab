import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Berries } from './berries.js';
import { Blobs } from './blobs.js';
import { time } from './materials.js';
import { createPlanet } from './planet.js';
import { createPlants } from './plants.js';
import { Clouds, createStars } from './sky.js';

const PHONE = '(max-width: 700px), (pointer: coarse)';
/** Dauern viele Bilder länger, sinkt die Auflösung eine Stufe */
const SLOW_FRAME_SECONDS = 1 / 40;
const SLOW_FRAMES_ALLOWED = 60;
const LOWEST_PIXEL_RATIO = 0.75;
/** Kleinster Abstand zum Boden, als Anteil des Planetenradius */
const CLOSEST = 0.3;
/** Neigung der Kamera beim kleinsten Abstand (Radiant) */
const CLOSE_TILT = 0.75;
const FLIGHT_SECONDS = 2.5;
/** Abstand nach dem Flug, als Anteil des Abstands, aus dem man den ganzen Planeten sieht */
const LANDING_DISTANCE = 0.55;

/**
 * Die 3D-Ansicht des Planeten. Liest die Simulation nur, ändert sie nie.
 */
export class Globe {
  #canvas;
  #radius;
  #renderer;
  #scene = new THREE.Scene();
  #camera = new THREE.PerspectiveCamera(38, 1, 5, 9000);
  #controls;
  #sun = new THREE.DirectionalLight('#fff4dc', 2.4);
  #clouds;
  #plants;
  #isShadowFrame = false;
  #blobs;
  #berries;
  #pixelRatio;
  #slowFrames = 0;
  #flight = null;

  constructor(canvas, terrain, { planetRadius, maxFood }) {
    const isPhone = window.matchMedia(PHONE).matches;
    this.#canvas = canvas;
    this.#radius = planetRadius;
    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.autoUpdate = false;
    this.#pixelRatio = Math.min(devicePixelRatio, isPhone ? 1.5 : 2);

    this.#clouds = new Clouds(planetRadius);
    this.#plants = createPlants(terrain, planetRadius, isPhone ? 0.45 : 1);
    this.#blobs = new Blobs(terrain, planetRadius);
    this.#berries = new Berries(terrain, planetRadius, maxFood);
    this.#scene.add(
      createStars(),
      createPlanet(terrain, planetRadius, isPhone ? 6 : 7),
      this.#plants,
      this.#clouds,
      this.#blobs,
      this.#berries,
    );
    this.#addLight(isPhone ? 1024 : 2048);

    new ResizeObserver(() => this.#fitToScreen()).observe(canvas);
    this.#fitToScreen();
    this.#camera.position.set(0.35, 0.45, 1).setLength(this.#startDistance());
    this.#controls = this.#createControls();
  }

  /** Ort auf dem Planeten, auf den die Kamera gerade schaut (Vektor der Länge 1) */
  facingPoint() {
    const { x, y, z } = this.#camera.position.clone().normalize();
    return { x, y, z };
  }

  /** Fliegt zu einem Ort, damit man sieht, was dort landet. */
  flyTo(point) {
    this.#controls.autoRotate = false;
    this.#flight = { target: new THREE.Vector3().copy(point), secondsLeft: FLIGHT_SECONDS };
  }

  /** Nach einem Neustart sollen die alten Blobs sofort weg sein. */
  reset() {
    this.#blobs.reset();
  }

  /**
   * @param {number} progress Fortschritt zum nächsten Tick (0 bis 1)
   * @param {number} seconds Zeit seit dem letzten Bild
   * @param {boolean} isRunning Bei Pause stehen die Blobs still, Wolken und Meer nicht
   */
  render(simulation, progress, seconds, isRunning) {
    time.value += Math.min(seconds, 0.1);
    this.#adaptQuality(seconds);
    this.#fly(seconds);
    this.#controls.update(seconds);
    this.#tiltCamera();
    this.#moveSun();
    this.#clouds.update(this.#camera);
    this.#plants.update(this.#camera.position);
    this.#blobs.update(simulation.blobs, progress, isRunning ? seconds : 0, this.#camera.position);
    this.#berries.update(simulation.food, simulation.time, simulation.config.foodRadius * 0.9);
    // Schatten nur bei jedem zweiten Bild neu berechnen. Das fällt nicht auf und spart viel.
    this.#isShadowFrame = !this.#isShadowFrame;
    if (this.#isShadowFrame) this.#renderer.shadowMap.needsUpdate = true;
    this.#renderer.render(this.#scene, this.#camera);
  }

  #fly(seconds) {
    if (!this.#flight) return;
    const { target } = this.#flight;
    const { position } = this.#camera;
    const part = 1 - Math.exp(-seconds * 3);
    const distance = position.length();
    const goal = Math.min(distance, this.#startDistance() * LANDING_DISTANCE);
    position
      .normalize()
      .lerp(target, part)
      .setLength(THREE.MathUtils.lerp(distance, goal, part));
    this.#flight.secondsLeft -= seconds;
    if (this.#flight.secondsLeft <= 0) this.#flight = null;
  }

  #createControls() {
    const controls = new OrbitControls(this.#camera, this.#canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = this.#radius * (1 + CLOSEST);
    controls.maxDistance = this.#radius * 8;
    controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotateSpeed = 0.5;
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
      this.#flight = null;
    });
    // Nah am Boden langsamer drehen, sonst springt die Ansicht
    controls.addEventListener('change', () => {
      const height = this.#camera.position.length() - this.#radius;
      controls.rotateSpeed = THREE.MathUtils.clamp(height / (this.#radius * 2.2), 0.08, 1);
    });
    return controls;
  }

  #addLight(shadowSize) {
    const reach = this.#radius * 1.15;
    const { shadow } = this.#sun;
    this.#sun.castShadow = true;
    shadow.mapSize.set(shadowSize, shadowSize);
    shadow.camera.left = shadow.camera.bottom = -reach;
    shadow.camera.right = shadow.camera.top = reach;
    shadow.camera.near = this.#radius;
    shadow.camera.far = this.#radius * 4;
    shadow.bias = -0.0015;
    shadow.normalBias = 1.5;
    this.#scene.add(this.#sun, new THREE.AmbientLight('#cfd6ff', 1.5));
  }

  /** Die Sonne steht immer schräg hinter der Kamera. So ist nie Nacht, wo man hinschaut. */
  #moveSun() {
    this.#sun.position
      .set(-0.55, 0.6, 1)
      .applyQuaternion(this.#camera.quaternion)
      .setLength(this.#radius * 2.5);
  }

  /** Aus der Nähe schaut die Kamera schräg zum Horizont, damit man die Gesichter sieht. */
  #tiltCamera() {
    const height = this.#camera.position.length() / this.#radius - 1;
    const closeness = 1 - THREE.MathUtils.smoothstep(height, CLOSEST, 1.3);
    this.#camera.rotateX(closeness * CLOSE_TILT);
  }

  /** So weit weg, dass der ganze Planet ins Bild passt */
  #startDistance() {
    const vertical = THREE.MathUtils.degToRad(this.#camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * this.#camera.aspect);
    return (this.#radius * 1.22) / Math.sin(Math.min(vertical, horizontal));
  }

  #fitToScreen() {
    const { clientWidth, clientHeight } = this.#canvas;
    if (!clientWidth || !clientHeight) return;
    this.#renderer.setPixelRatio(this.#pixelRatio);
    this.#renderer.setSize(clientWidth, clientHeight, false);
    this.#camera.aspect = clientWidth / clientHeight;
    this.#camera.updateProjectionMatrix();
  }

  /** Ruckelt es länger, wird die Auflösung gesenkt. */
  #adaptQuality(seconds) {
    // Sehr lange Bilder kommen von einem Tab im Hintergrund, nicht von zu viel Arbeit
    if (seconds > 0.5 || this.#pixelRatio <= LOWEST_PIXEL_RATIO) return;
    this.#slowFrames = Math.max(0, this.#slowFrames + (seconds > SLOW_FRAME_SECONDS ? 1 : -1));
    if (this.#slowFrames < SLOW_FRAMES_ALLOWED) return;
    this.#slowFrames = 0;
    this.#pixelRatio = Math.max(LOWEST_PIXEL_RATIO, this.#pixelRatio * 0.8);
    this.#fitToScreen();
  }
}
