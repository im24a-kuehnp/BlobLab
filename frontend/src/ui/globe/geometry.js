import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const T = (1 + Math.sqrt(5)) / 2;
const ICOSAHEDRON_POINTS = [
  [-1, T, 0],
  [1, T, 0],
  [-1, -T, 0],
  [1, -T, 0],
  [0, -1, T],
  [0, 1, T],
  [0, -1, -T],
  [0, 1, -T],
  [T, 0, -1],
  [T, 0, 1],
  [-T, 0, -1],
  [-T, 0, 1],
];
const ICOSAHEDRON_TRIANGLES = [
  0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
];

/**
 * Kugel mit Radius 1 aus fast gleich grossen Dreiecken, ohne doppelte Punkte.
 * Jede Stufe vervierfacht die Anzahl Dreiecke (Stufe 0 = 20).
 */
export function createIcosphere(level) {
  const points = [];
  const addPoint = (x, y, z) => {
    const length = Math.hypot(x, y, z);
    points.push(x / length, y / length, z / length);
    return points.length / 3 - 1;
  };
  for (const point of ICOSAHEDRON_POINTS) addPoint(...point);

  let triangles = ICOSAHEDRON_TRIANGLES;
  for (let i = 0; i < level; i++) {
    const middles = new Map();
    const count = points.length / 3;
    const middle = (a, b) => {
      const key = Math.min(a, b) * count + Math.max(a, b);
      if (!middles.has(key)) {
        const sum = [0, 1, 2].map((axis) => points[a * 3 + axis] + points[b * 3 + axis]);
        middles.set(key, addPoint(...sum));
      }
      return middles.get(key);
    };
    const finer = [];
    for (let j = 0; j < triangles.length; j += 3) {
      const [a, b, c] = [triangles[j], triangles[j + 1], triangles[j + 2]];
      const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
      finer.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    triangles = finer;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(triangles);
  return geometry;
}

/** Ein Teil eines Modells in einer Farbe */
export function part(geometry, hex) {
  const color = new THREE.Color(hex);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function ball(
  radius,
  color,
  { x = 0, y = 0, z = 0, stretch = [1, 1, 1], detail = 10 } = {},
) {
  const sphere = new THREE.SphereGeometry(radius, detail * 2, detail);
  return part(sphere.scale(...stretch).translate(x, y, z), color);
}

export function model(...parts) {
  return mergeGeometries(parts);
}

const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Drehung, bei der ein Modell aufrecht auf dem Planeten steht und in Richtung heading schaut */
export function standingRotation(up, heading, target = new THREE.Quaternion()) {
  right.crossVectors(up, heading).normalize();
  forward.crossVectors(right, up);
  return target.setFromRotationMatrix(basis.makeBasis(right, up, forward));
}
