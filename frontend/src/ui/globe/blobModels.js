import * as THREE from 'three';
import { BLOB_TYPES } from '../../simulation/blobTypes.js';
import { createSkin, darker } from './blobSkins.js';
import { ball as createBall, model, part } from './geometry.js';
import { createOutlineMaterial, INK } from './materials.js';

const OUTLINE_WIDTH = 0.85;

/** Aussehen pro Art: Muster, Gesicht und was oben auf dem Kopf ist. */
const LOOKS = {
  normal: { skin: 'plain', face: cute, extras: () => feeler('#6fa8ff') },
  flash: { skin: 'plain', face: cute, extras: () => quiff('#ff9d2e') },
  giant: { skin: 'spots', face: sleepy, extras: () => feeler('#a66bff') },
  scout: { skin: 'plain', face: cyclops, extras: () => feeler('#35d0c8') },
  evil: { skin: 'plain', face: angry, extras: () => horns('#5c1424') },
  metal: { skin: 'metal', face: cute, extras: () => bolt() },
  slime: { skin: 'gel', opacity: 0.78, face: cute, extras: () => drips('#7be04f') },
  ice: { skin: 'ice', isFaceted: true, face: cute, extras: () => spikes('#dff7ff') },
  lava: { skin: 'lava', isFaceted: true, face: angry, extras: () => flames() },
  monster: {
    skin: 'spots',
    face: angry,
    extras: () => [...horns('#f2e3c6'), ...spikes('#5e1236')],
  },
  hunter: { skin: 'stripes', face: angry, extras: () => ears('#ff6a2b') },
  yeti: { skin: 'fur', face: angry, extras: () => horns('#8fb3d9') },
  demon: { skin: 'lava', face: angry, extras: () => [...horns('#2a0a12'), ...flames()] },
  poison: { skin: 'spots', face: queasy, extras: () => mushroom() },
  robot: { skin: 'robot', face: screen, extras: () => antenna() },
  magnet: { skin: 'plain', face: cute, extras: () => horseshoe() },
  gold: { skin: 'gold', face: cute, extras: () => crown() },
  crystal: { skin: 'ice', isFaceted: true, face: cute, extras: () => spikes('#ffd6f6') },
  water: { skin: 'gel', opacity: 0.72, face: cute, extras: () => fin('#3c9dff') },
  rubber: { skin: 'plain', face: cute, extras: () => quiff('#ff4f97') },
  ghost: { skin: 'gel', opacity: 0.55, face: spooky, extras: () => [] },
  stone: { skin: 'rock', isFaceted: true, face: sleepy, extras: () => moss() },
  plant: { skin: 'stripes', face: cute, extras: () => leaves() },
  rainbow: { skin: 'rainbow', face: cute, extras: () => antenna('#ffd93b') },
};

const models = new Map();

/** 1 = so rund wie im Labor, kleiner = weniger Dreiecke. Gilt für das Modell, das gerade entsteht. */
let roundness = 1;
const ROUNDNESS_ON_PLANET = 0.55;

/**
 * Formen und Materialien einer Art. Werden einmal gebaut und danach geteilt.
 * Alle Formen: Radius 1, stehen auf y = 0, schauen nach +z.
 * @param {boolean} isCloseUp Feinere Form für die grosse Vorschau im Labor
 */
export function blobModel(typeId, isCloseUp = false) {
  const key = `${typeId}-${isCloseUp}`;
  if (!models.has(key)) {
    roundness = isCloseUp ? 1 : ROUNDNESS_ON_PLANET;
    models.set(key, createModel(typeId));
  }
  return models.get(key);
}

function ball(radius, color, { detail = 10, ...options }) {
  return createBall(radius, color, {
    ...options,
    detail: Math.max(4, Math.round(detail * roundness)),
  });
}

function createModel(typeId) {
  const { skin, opacity = 1, isFaceted = false, face, extras } = LOOKS[typeId];
  const { color } = BLOB_TYPES[typeId];
  const body = createBody(isFaceted);
  const top = extras();
  const ink = opacity < 1 ? darker(color, 0.45) : INK;
  return {
    color: new THREE.Color(color),
    layers: [
      { geometry: body, material: createSkin(skin, { opacity, isFaceted }), isTinted: true },
      {
        geometry: model(...face(), ...top),
        material: new THREE.MeshBasicMaterial({ vertexColors: true }),
      },
      {
        geometry: top.length ? model(body, ...top) : body,
        material: createOutlineMaterial(OUTLINE_WIDTH, { color: ink }),
      },
    ],
  };
}

/** Tropfenform mit zwei Füssen. Kantig heisst: wenige, sichtbare Flächen wie bei Kristallen. */
function createBody(isFaceted) {
  const rings = isFaceted ? 6 : Math.round(20 * roundness);
  const sphere = new THREE.SphereGeometry(1, isFaceted ? 9 : rings + 8, rings);
  const { position } = sphere.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const width = 1.06 - 0.2 * Math.max(0, y) ** 1.5;
    position.setXYZ(i, position.getX(i) * width, y < 0 ? y * 0.75 : y, position.getZ(i) * width);
  }
  sphere.computeVertexNormals();
  const foot = (x) =>
    ball(0.3, '#ffffff', { x, y: 0.15, z: 0.35, stretch: [1, 0.6, 1.4], detail: 8 });
  return model(part(sphere.translate(0, 0.85, 0), '#ffffff'), foot(0.45), foot(-0.45));
}

// --- Gesichter ---------------------------------------------------------------

function eye(side, { white = '#ffffff', pupil = INK, size = 1, height = 1.15 } = {}) {
  const x = side * 0.4;
  return [
    ball(0.335 * size, INK, { x, y: 1.18, z: 0.74, stretch: [1, height, 0.6] }),
    ball(0.28 * size, white, { x: side * 0.41, y: 1.18, z: 0.83, stretch: [1, height, 0.6] }),
    ball(0.15 * size, pupil, { x: side * 0.38, y: 1.17, z: 0.98, stretch: [1, height, 0.5] }),
    ball(0.05, '#ffffff', { x: side * 0.38 + 0.05, y: 1.25, z: 1.055, stretch: [1, 1, 0.5] }),
  ];
}

function mouth({ isSad = false, width = 0.13, y = 0.82 } = {}) {
  const arc = new THREE.TorusGeometry(width, 0.035, 6, 12, Math.PI);
  if (!isSad) arc.rotateZ(Math.PI);
  return part(arc.translate(0, y, 1.04), INK);
}

function cheeks(color) {
  const cheek = (side) =>
    ball(0.14, color, { x: side * 0.68, y: 0.82, z: 0.76, stretch: [1, 0.65, 0.5] });
  return [cheek(1), cheek(-1)];
}

function box(size, color, { x = 0, y = 0, z = 0, turn = 0, tilt = 0 } = {}) {
  return part(new THREE.BoxGeometry(...size).rotateZ(turn).rotateX(tilt).translate(x, y, z), color);
}

function cute() {
  return [...eye(1), ...eye(-1), ...cheeks('#ff9fb0'), mouth()];
}

function angry() {
  const look = { white: '#fff3b0', pupil: '#a30f1f', height: 0.95 };
  const brow = (side) =>
    box([0.52, 0.13, 0.12], INK, { x: side * 0.4, y: 1.5, z: 0.93, turn: side * 0.45 });
  const fang = (side) =>
    cone(0.06, 0.2, '#ffffff', { x: side * 0.13, y: 0.72, z: 1.05, flip: true });
  const grin = part(new THREE.CapsuleGeometry(0.06, 0.4, 4, 8).rotateZ(Math.PI / 2), INK);
  return [
    ...eye(1, look),
    ...eye(-1, look),
    brow(1),
    brow(-1),
    grin.translate(0, 0.8, 1.02),
    fang(1),
    fang(-1),
  ];
}

function cyclops() {
  return [
    ball(0.56, INK, { y: 1.2, z: 0.6, stretch: [1, 1, 0.6] }),
    ball(0.49, '#ffffff', { y: 1.2, z: 0.7, stretch: [1, 1, 0.6] }),
    ball(0.28, '#1f8f9c', { y: 1.2, z: 0.9, stretch: [1, 1, 0.5] }),
    ball(0.16, INK, { y: 1.2, z: 0.98, stretch: [1, 1, 0.5] }),
    ball(0.07, '#ffffff', { x: 0.1, y: 1.32, z: 1.04, stretch: [1, 1, 0.5] }),
    mouth({ y: 0.56, width: 0.1 }),
  ];
}

function sleepy() {
  const lid = (side) =>
    ball(0.3, '#564a63', { x: side * 0.41, y: 1.34, z: 0.87, stretch: [1.05, 0.6, 0.62] });
  return [...eye(1), ...eye(-1), lid(1), lid(-1), mouth({ width: 0.16 })];
}

function queasy() {
  return [
    ...eye(1, { white: '#f3ffc2', size: 1.1 }),
    ...eye(-1, { white: '#f3ffc2', size: 0.85 }),
    ...cheeks('#7aa31a'),
    mouth({ isSad: true, y: 0.72 }),
  ];
}

function screen() {
  const light = (side) => box([0.2, 0.26, 0.05], '#5dff8f', { x: side * 0.28, y: 1.18, z: 1.06 });
  return [
    box([1.18, 0.62, 0.3], INK, { y: 1.16, z: 0.86 }),
    light(1),
    light(-1),
    box([0.34, 0.05, 0.05], '#5dff8f', { y: 0.94, z: 1.03 }),
  ];
}

function spooky() {
  const hole = (side) =>
    ball(0.2, INK, { x: side * 0.34, y: 1.2, z: 0.88, stretch: [1, 1.5, 0.5] });
  return [hole(1), hole(-1), ball(0.15, INK, { y: 0.76, z: 0.97, stretch: [1, 1.3, 0.5] })];
}

// --- Auf dem Kopf --------------------------------------------------------------

function cone(radius, height, color, { x = 0, y = 0, z = 0, turn = 0, flip = false } = {}) {
  const geometry = new THREE.ConeGeometry(radius, height, 10);
  // An der Spitze zeigen alle Normalen nach oben, sonst franst der Umriss dort aus
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > height * 0.49) normal.setXYZ(i, 0, 1, 0);
  }
  if (flip) geometry.rotateX(Math.PI);
  return part(
    geometry
      .translate(0, flip ? 0 : height / 2, 0)
      .rotateZ(turn)
      .translate(x, y, z),
    color,
  );
}

function stick(color) {
  return part(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 8).translate(0, 2, -0.05), color);
}

function feeler(color) {
  return [stick(color), ball(0.19, color, { y: 2.3, z: -0.05, detail: 8 })];
}

function antenna(light = '#ff4f5e') {
  return [stick('#dfe6f0'), ball(0.17, light, { y: 2.32, z: -0.05, detail: 8 })];
}

function horns(color) {
  return [1, -1].map((side) =>
    cone(0.2, 0.62, color, { x: side * 0.5, y: 1.55, turn: side * -0.45 }),
  );
}

function ears(color) {
  return [1, -1].flatMap((side) => [
    cone(0.3, 0.75, color, { x: side * 0.5, y: 1.5, turn: side * -0.25 }),
    cone(0.16, 0.45, '#ffd9b8', { x: side * 0.52, y: 1.6, z: 0.17, turn: side * -0.25 }),
  ]);
}

function quiff(color) {
  return [0.35, 0, -0.35].map((turn, i) =>
    cone(0.17, 0.7 - Math.abs(turn) * 0.5, color, { x: -turn * 0.6, y: 1.7, z: i * 0.02, turn }),
  );
}

function spikes(color) {
  return [0.75, 0.25, -0.25, -0.75].map((turn) =>
    cone(0.2, 0.75, color, {
      x: -Math.sin(turn) * 0.8,
      y: 0.85 + Math.cos(turn) * 0.8,
      z: -0.3,
      turn,
    }),
  );
}

function flames() {
  return [
    cone(0.3, 0.85, '#ff6a1f', { y: 1.65, z: -0.1 }),
    cone(0.2, 0.6, '#ff9d2e', { x: 0.3, y: 1.6, z: -0.1, turn: -0.35 }),
    cone(0.2, 0.6, '#ff9d2e', { x: -0.3, y: 1.6, z: -0.1, turn: 0.35 }),
    cone(0.16, 0.5, '#ffe14d', { y: 1.72, z: 0.12 }),
  ];
}

function bolt() {
  const head = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 6).translate(0, 2.05, 0);
  const shaft = new THREE.CylinderGeometry(0.15, 0.15, 0.3, 10).translate(0, 1.88, 0);
  return [part(head, '#7d8aa0'), part(shaft, '#c5cedb')];
}

function drips(color) {
  return [
    ball(0.34, color, { y: 1.85, stretch: [1, 0.8, 1] }),
    ball(0.17, color, { x: 0.12, y: 2.2, detail: 8 }),
    ball(0.1, color, { x: 0.02, y: 2.46, detail: 8 }),
  ];
}

function mushroom() {
  const dot = (x, y, z) => ball(0.11, '#ffffff', { x, y, z, detail: 6 });
  return [
    part(new THREE.CylinderGeometry(0.14, 0.18, 0.35, 10).translate(0, 1.95, 0), '#fff1d6'),
    ball(0.46, '#a44be0', { y: 2.12, stretch: [1, 0.6, 1] }),
    dot(0.2, 2.3, 0.22),
    dot(-0.24, 2.26, 0.2),
    dot(0, 2.39, -0.05),
  ];
}

function horseshoe() {
  const arc = new THREE.TorusGeometry(0.36, 0.13, 8, 16, Math.PI).rotateZ(Math.PI);
  return [
    part(arc.translate(0, 2.15, 0), '#d92f43'),
    box([0.27, 0.26, 0.27], '#eef2f8', { x: 0.36, y: 2.26 }),
    box([0.27, 0.26, 0.27], '#eef2f8', { x: -0.36, y: 2.26 }),
  ];
}

function crown() {
  const ring = new THREE.CylinderGeometry(0.5, 0.46, 0.24, 14).translate(0, 1.84, 0);
  const points = Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
    return cone(0.14, 0.32, '#ffe14d', {
      x: Math.cos(angle) * 0.4,
      y: 1.93,
      z: Math.sin(angle) * 0.4,
    });
  });
  return [part(ring, '#ffe14d'), ball(0.1, '#ff4f5e', { y: 1.85, z: 0.48, detail: 6 }), ...points];
}

function fin(color) {
  return [
    cone(0.32, 0.8, color, { y: 1.6, z: -0.25 }),
    cone(0.22, 0.55, color, { x: 0.85, y: 0.8, turn: -1.1 }),
    cone(0.22, 0.55, color, { x: -0.85, y: 0.8, turn: 1.1 }),
  ];
}

function moss() {
  return [
    ball(0.5, '#6fae4f', { y: 1.72, stretch: [1.1, 0.35, 1] }),
    ball(0.24, '#86c561', { x: 0.45, y: 1.62, z: 0.15, stretch: [1, 0.5, 1], detail: 8 }),
  ];
}

function leaves() {
  const leaf = (side) =>
    part(
      new THREE.SphereGeometry(0.36, 12, 8)
        .scale(1.3, 0.28, 0.7)
        .rotateZ(side * 0.5)
        .translate(side * 0.42, 2.3, 0),
      '#8be05f',
    );
  return [stick('#3b8f45'), leaf(1), leaf(-1)];
}
