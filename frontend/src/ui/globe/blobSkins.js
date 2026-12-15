import * as THREE from 'three';
import { createToonMaterial, glslColor, INK, time } from './materials.js';

/**
 * Muster für die Oberfläche. Der Code läuft pro Bildpunkt und ändert "light" (die fertige Farbe).
 * p = Ort auf dem Blob, n = Richtung der Oberfläche zur Kamera, time = Sekunden.
 */
const PATTERNS = {
  plain: '',
  metal: `
    float shine = n.y * 0.5 + 0.5 + n.x * 0.15;
    if (shine < 0.34) light *= 0.72;
    if ((shine > 0.6 && shine < 0.7) || (shine > 0.78 && shine < 0.82)) light = mix(light, vec3(1.0), 0.8);`,
  robot: `
    float shine = n.y * 0.5 + 0.5 + n.x * 0.15;
    if (shine > 0.66 && shine < 0.76) light = mix(light, vec3(1.0), 0.7);
    if (abs(p.y - 0.62) < 0.035) light = ${glslColor(INK)};
    if (p.y < 0.5 && p.z > 0.0 && length(p.xy - vec2(0.0, 0.36)) < 0.1)
      light = mix(${glslColor('#5dff8f')}, ${glslColor('#1f7a45')}, step(0.5, fract(time * 0.8)));`,
  gold: `
    float shine = n.y * 0.5 + 0.5 - n.x * 0.2;
    if (shine < 0.34) light *= vec3(0.85, 0.62, 0.4);
    if (shine > 0.62 && shine < 0.75) light = mix(light, vec3(1.0, 1.0, 0.85), 0.85);
    vec3 cell = floor(p * 9.0);
    float sparkle = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 43758.5);
    if (sparkle > 0.93 && sin(time * 3.0 + sparkle * 400.0) > 0.5) light = vec3(1.0);`,
  lava: `
    float crack = abs(sin(p.x * 5.0 + sin(p.y * 4.0 + time * 0.5)) + sin(p.y * 5.0 + sin(p.z * 4.0)));
    if (crack < 0.5) light = ${glslColor('#ff6a1f')};
    if (crack < 0.24) light = ${glslColor('#ffe14d')};`,
  ice: `
    if (fract(p.y * 1.1 + p.x * 0.8) > 0.78) light = mix(light, vec3(1.0), 0.65);`,
  rock: `
    float grain = sin(p.x * 11.0) * sin(p.y * 13.0 + 1.0) * sin(p.z * 12.0 + 2.0);
    if (grain > 0.3) light *= 0.72;
    if (grain < -0.4) light *= 1.2;`,
  spots: `
    float spot = sin(p.x * 6.0) * sin(p.y * 6.5 + 1.0) * sin(p.z * 6.0 + 2.0);
    if (spot > 0.22) light *= vec3(0.55, 0.72, 0.5);`,
  stripes: `
    if (sin(atan(p.z, p.x) * 9.0) > 0.55) light *= 0.78;`,
  gel: `
    float edge = 1.0 - abs(n.z);
    if (edge > 0.6) light *= 0.8;
    vec3 bubble = vec3(0.0, fract(time * 0.25) * 1.6, 0.0);
    if (length(p - bubble - vec3(0.35, 0.0, 0.75)) < 0.14) light = mix(light, vec3(1.0), 0.6);
    if (n.y > 0.55 && n.x < -0.25) light = mix(light, vec3(1.0), 0.75);`,
  rainbow: `
    float hue = fract(p.y * 0.55 + p.x * 0.12 + time * 0.12);
    vec3 candy = 0.55 + 0.45 * cos(6.2832 * (floor(hue * 7.0) / 7.0 + vec3(0.0, 0.33, 0.67)));
    light = candy * (0.45 + 0.65 * dot(light, vec3(0.333)));`,
  fur: `
    float hair = sin(atan(p.z, p.x) * 26.0 + sin(p.y * 22.0) * 1.5);
    if (hair > 0.72) light *= 0.8;`,
};

export function createSkin(pattern, { opacity = 1, isFaceted = false } = {}) {
  const material = createToonMaterial({
    transparent: opacity < 1,
    opacity,
  });
  // Im Konstruktor kennt das Toon-Material diese Einstellung nicht, der Shader aber schon
  material.flatShading = isFaceted;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = `varying vec3 vSpot;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvSpot = position;',
    );
    shader.fragmentShader = `uniform float time;
      varying vec3 vSpot;
      vec3 paint(vec3 light, vec3 p, vec3 n) {
        ${PATTERNS[pattern]}
        return light;
      }
      ${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      'outgoingLight = paint(outgoingLight, vSpot, normal);\n#include <opaque_fragment>',
    );
  };
  material.customProgramCacheKey = () => `skin-${pattern}`;
  return material;
}

/** Dunklere Variante einer Farbe, für Umrisse durchsichtiger Blobs */
export function darker(hex, factor) {
  return `#${new THREE.Color(hex).multiplyScalar(factor).getHexString()}`;
}
