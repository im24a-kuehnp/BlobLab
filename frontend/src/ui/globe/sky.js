import * as THREE from 'three';
import { createRandom, randomBetween } from '../../simulation/random.js';
import { randomDirection, randomPoint } from '../../simulation/sphere.js';
import { ball, model, standingRotation } from './geometry.js';
import { createOutlineMaterial, createToonMaterial, time } from './materials.js';

const CLOUD_COUNT = 22;
const CLOUD_HEIGHT = 58;
/** Radiant pro Sekunde */
const DRIFT_SPEED = 0.012;
const DRIFT_AXIS = new THREE.Vector3(0.2, 1, 0.1).normalize();
const STAR_COUNT = 700;
const STAR_DISTANCE = 4000;

/** Wolken, die um den Planeten ziehen. Direkt vor der Kamera lösen sie sich auf. */
export class Clouds extends THREE.Group {
  #clouds;
  #mesh;
  #transform = new THREE.Object3D();
  #place = new THREE.Vector3();
  #cameraDirection = new THREE.Vector3();

  constructor(planetRadius) {
    super();
    const geometry = model(
      ball(9, '#ffffff', { y: 2 }),
      ball(7, '#ffffff', { x: 10 }),
      ball(6.5, '#ffffff', { x: -10, y: -0.5 }),
      ball(5, '#ffffff', { x: 17, y: -1.5 }),
      ball(6, '#ffffff', { x: 3, z: 7 }),
    );
    this.#mesh = new THREE.InstancedMesh(geometry, createToonMaterial(), CLOUD_COUNT);
    const outline = new THREE.InstancedMesh(
      geometry,
      createOutlineMaterial(1.1, { color: '#5b7fb5' }),
      CLOUD_COUNT,
    );
    outline.instanceMatrix = this.#mesh.instanceMatrix;
    this.#mesh.frustumCulled = outline.frustumCulled = false;
    this.add(this.#mesh, outline);

    const random = createRandom(9);
    this.#clouds = Array.from({ length: CLOUD_COUNT }, () => {
      const point = randomPoint(random);
      const up = new THREE.Vector3().copy(point);
      return {
        up,
        rotation: standingRotation(up, randomDirection(point, random)),
        size: randomBetween(random, 0.7, 1.5),
        distance: planetRadius + CLOUD_HEIGHT * randomBetween(random, 0.85, 1.2),
      };
    });
  }

  update(camera) {
    const angle = time.value * DRIFT_SPEED;
    this.quaternion.setFromAxisAngle(DRIFT_AXIS, angle);
    this.#cameraDirection.copy(camera.position).normalize();

    this.#clouds.forEach(({ up, rotation, size, distance }, i) => {
      const facing = this.#place
        .copy(up)
        .applyQuaternion(this.quaternion)
        .dot(this.#cameraDirection);
      const visible = 1 - THREE.MathUtils.smoothstep(facing, 0.35, 0.6);
      this.#transform.position.copy(up).multiplyScalar(distance);
      this.#transform.quaternion.copy(rotation);
      this.#transform.scale.setScalar(size * visible);
      this.#transform.updateMatrix();
      this.#mesh.setMatrixAt(i, this.#transform.matrix);
    });
    this.#mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Funkelnde Sterne mit vier Zacken */
export function createStars() {
  const random = createRandom(3);
  const positions = [];
  const sizes = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    const { x, y, z } = randomPoint(random);
    positions.push(x * STAR_DISTANCE, y * STAR_DISTANCE, z * STAR_DISTANCE);
    const isBig = random() < 0.12;
    sizes.push(isBig ? randomBetween(random, 10, 17) : randomBetween(random, 3, 7));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { time, pixelRatio: { value: Math.min(devicePixelRatio, 2) } },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time;
      uniform float pixelRatio;
      attribute float size;
      varying float vGlow;
      void main() {
        vGlow = 0.7 + 0.3 * sin(time * 1.5 + position.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * vGlow * pixelRatio;
      }`,
    fragmentShader: `varying float vGlow;
      void main() {
        vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
        if (sqrt(p.x) + sqrt(p.y) > 1.0) discard;
        gl_FragColor = vec4(1.0, 0.96, 0.8, vGlow);
      }`,
  });
  return new THREE.Points(geometry, material);
}
