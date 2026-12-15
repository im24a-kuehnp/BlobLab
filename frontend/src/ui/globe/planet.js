import * as THREE from 'three';
import { createIcosphere } from './geometry.js';
import { INK, createOutlineMaterial, createToonMaterial, glslColor, time } from './materials.js';

/** Land, Meer und Lufthülle */
export function createPlanet(terrain, radius, level) {
  const land = createIcosphere(level);
  const sea = land.clone();
  const { position } = land.attributes;
  const seaPosition = sea.attributes.position;
  const ground = new Float32Array(position.count * 3);
  const depths = new Float32Array(position.count);
  const point = new THREE.Vector3();

  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const height = terrain.heightAt(point);
    ground.set([height, moistureAt(point, terrain), temperatureAt(point, terrain)], i * 3);
    depths[i] = -height;
    seaPosition.setXYZ(i, point.x * radius, point.y * radius, point.z * radius);
    point.multiplyScalar(radius + height);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  land.setAttribute('ground', new THREE.BufferAttribute(ground, 3));
  land.computeVertexNormals();
  sea.setAttribute('depth', new THREE.BufferAttribute(depths, 1));
  sea.computeVertexNormals();

  const landMesh = new THREE.Mesh(land, createLandMaterial());
  const seaMesh = new THREE.Mesh(sea, createSeaMaterial());
  landMesh.receiveShadow = seaMesh.receiveShadow = true;

  const group = new THREE.Group();
  group.add(
    landMesh,
    seaMesh,
    new THREE.Mesh(land, createOutlineMaterial(2)),
    // Das Meer ist rund, für seinen Rand reicht eine grobe Kugel
    new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), createOutlineMaterial(2)),
    createHalo(radius * 1.07, 0.22),
    createHalo(radius * 1.15, 0.12),
  );
  return group;
}

/** 0 = Pol, 1 = Äquator, mit unregelmässigem Rand */
export function temperatureAt(point, terrain) {
  return 1 - Math.abs(point.y) + terrain.layeredNoise(point, 4, 2, 200) * 0.07;
}

/** Etwa -1 (Wüste) bis 1 (sehr grün) */
export function moistureAt(point, terrain) {
  return terrain.layeredNoise(point, 2.2, 3, 160);
}

/**
 * Die Bodenfarbe wird pro Bildpunkt entschieden statt pro Eckpunkt.
 * So haben Strand, Wiese, Fels und Schnee scharfe Ränder wie gezeichnet.
 */
function createLandMaterial() {
  const material = createToonMaterial();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec3 ground;
      varying vec3 vGround;
      varying float vFlatness;
      ${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGround = ground;
      vFlatness = dot(normalize(normal), normalize(position));`,
    );
    shader.fragmentShader = `varying vec3 vGround;
      varying float vFlatness;
      ${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `float height = vGround.x;
      float moisture = vGround.y;
      float temperature = vGround.z;
      vec3 groundColor = ${glslColor('#8ed15f')};
      if (moisture > 0.1) groundColor = ${glslColor('#62b866')};
      if (moisture > 0.34) groundColor = ${glslColor('#45a06a')};
      if (moisture < -0.2) groundColor = ${glslColor('#c3d666')};
      if (moisture < -0.36 && temperature > 0.45) groundColor = ${glslColor('#f0cf78')};
      if (height < 1.2) groundColor = ${glslColor('#ffe6a3')};
      if (height > 17.0 || vFlatness < 0.8) groundColor = ${glslColor('#b59c93')};
      if (height > 23.0 && vFlatness < 0.86) groundColor = ${glslColor('#94808a')};
      if (height > 27.0 || temperature < 0.13) groundColor = ${glslColor('#f7fbff')};
      diffuseColor.rgb = groundColor;`,
    );
  };
  material.customProgramCacheKey = () => 'land';
  return material;
}

function createSeaMaterial() {
  const material = createToonMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = `attribute float depth;
      varying float vDepth;
      varying vec3 vPlace;
      ${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vDepth = depth;
      vPlace = position;`,
    );
    shader.fragmentShader = `uniform float time;
      varying float vDepth;
      varying vec3 vPlace;
      ${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `float ripple = sin(vPlace.x * 0.11 + time * 0.5) + sin(vPlace.y * 0.13 - time * 0.4)
        + sin(vPlace.z * 0.12 + time * 0.3);
      float depth = vDepth + ripple * 0.5;
      vec3 seaColor = ${glslColor('#7fe3d8')};
      if (depth > 5.0) seaColor = ${glslColor('#4fc4dd')};
      if (depth > 12.0) seaColor = ${glslColor('#3a9fd6')};
      // Schaum, der auf die Küste zuläuft und dabei dicker und wieder dünner wird
      float wave = fract(time * 0.16 + ripple * 0.06);
      float foamDepth = mix(4.6, 0.8, wave);
      float foamWidth = 0.4 * (1.0 - abs(wave * 2.0 - 1.0));
      if (abs(vDepth - foamDepth) < foamWidth) seaColor = vec3(1.0);
      // Gezeichnete Küstenlinie, aus der Nähe nur wenige Bildpunkte dick
      if (vDepth < min(0.45, fwidth(vDepth) * 3.0)) seaColor = ${glslColor(INK)};
      diffuseColor.rgb = seaColor;`,
    );
  };
  material.customProgramCacheKey = () => 'sea';
  return material;
}

function createHalo(radius, opacity) {
  const material = new THREE.MeshBasicMaterial({
    color: '#8fd3ff',
    opacity,
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), material);
}
