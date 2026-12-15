import * as THREE from 'three';

/** Farbe aller Umrisse */
export const INK = '#1b1f3b';

/** Läuft für alle animierten Materialien mit (Sekunden) */
export const time = { value: 0 };

/** Drei harte Helligkeitsstufen statt weicher Schatten, das ergibt den Comic-Look. */
const shades = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat);
shades.minFilter = THREE.NearestFilter;
shades.magFilter = THREE.NearestFilter;
shades.needsUpdate = true;

export function createToonMaterial({ sway = 0, ...options } = {}) {
  const material = new THREE.MeshToonMaterial({ gradientMap: shades, ...options });
  if (sway > 0) {
    material.onBeforeCompile = (shader) => addSway(shader, sway);
    material.customProgramCacheKey = () => `toon-sway-${sway}`;
  }
  return material;
}

/**
 * Umriss: Das Objekt wird etwas aufgeblasen und nur von innen gezeichnet.
 * Sichtbar bleibt davon der Rand hinter dem eigentlichen Objekt.
 */
export function createOutlineMaterial(width, { sway = 0, color = INK } = {}) {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    if (sway > 0) addSway(shader, sway);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 outlineNormal = normal;
      #ifdef USE_INSTANCING
        outlineNormal = mat3(instanceMatrix) * outlineNormal;
      #endif
      mvPosition.xyz += normalize(normalMatrix * outlineNormal) * ${width.toFixed(3)};
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  material.customProgramCacheKey = () => `outline-${width}-${sway}`;
  return material;
}

/** Pflanzen wiegen sich im Wind, oben mehr als unten. */
function addSway(shader, strength) {
  shader.uniforms.time = time;
  shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    float swayPhase = instanceMatrix[3].x * 0.05 + instanceMatrix[3].z * 0.07;
    transformed.x += sin(time * 1.6 + swayPhase) * position.y * position.y * ${strength.toFixed(4)};`,
  );
}

/** Farbe als GLSL-Konstante, umgerechnet in den linearen Farbraum der Shader */
export function glslColor(hex) {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}
