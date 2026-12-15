import { CHEMICALS, MAX_DROPS } from '../../simulation/mixing.js';

/** Gezeichnete Laborgeräte als SVG. Verschiedene Flaschen, damit man sie schnell erkennt. */
const BOTTLES = [
  // Erlenmeyerkolben
  { glass: 'M24 8h16v18l16 30a7 7 0 0 1-6 10H14a7 7 0 0 1-6-10l16-30z', level: 40 },
  // Rundkolben
  { glass: 'M25 8h14v17a22 22 0 1 1-14 0z', level: 38 },
  // Reagenzglas
  { glass: 'M22 8h20v44a10 14 0 0 1-20 0z', level: 26 },
  // Eckige Flasche
  { glass: 'M25 8h14v12l13 8v32a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V28l13-8z', level: 36 },
];

export function bottle(color, index) {
  const { glass, level } = BOTTLES[index % BOTTLES.length];
  const clip = `bottle-${index}`;
  return `<svg viewBox="0 0 64 72" aria-hidden="true">
    <clipPath id="${clip}"><path d="${glass}"/></clipPath>
    <path d="${glass}" fill="#ffffff" fill-opacity="0.55"/>
    <g clip-path="url(#${clip})">
      <rect x="0" y="${level}" width="64" height="40" fill="${color}"/>
      <ellipse cx="32" cy="${level}" rx="30" ry="3" fill="#ffffff" fill-opacity="0.45"/>
      <circle cx="28" cy="${level + 14}" r="2.5" fill="#ffffff" fill-opacity="0.7"/>
      <circle cx="37" cy="${level + 9}" r="1.8" fill="#ffffff" fill-opacity="0.7"/>
    </g>
    <path d="${glass}" fill="none" stroke="#1b1f3b" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="20" y="3" width="24" height="8" rx="3" fill="#c98f5a" stroke="#1b1f3b" stroke-width="3"/>
  </svg>`;
}

const BEAKER = 'M34 20h132v128a22 22 0 0 1-22 22H56a22 22 0 0 1-22-22z';
const BEAKER_BOTTOM = 170;
const LAYER_HEIGHT = 31;

/** Becherglas mit einer Schicht pro Portion */
export function beaker(drops) {
  const layers = drops.map((drop, i) => {
    const y = BEAKER_BOTTOM - (i + 1) * LAYER_HEIGHT;
    const { color } = CHEMICALS[drop];
    return `<rect x="30" y="${y}" width="140" height="${LAYER_HEIGHT + 1}" fill="${color}"/>
      <ellipse cx="100" cy="${y}" rx="70" ry="5" fill="${color}"/>
      <ellipse cx="100" cy="${y}" rx="66" ry="3" fill="#ffffff" fill-opacity="0.35"/>`;
  });
  const surface = BEAKER_BOTTOM - drops.length * LAYER_HEIGHT;
  const bubbles = [60, 84, 112, 138].map(
    (x, i) => `<circle class="bubble" cx="${x}" cy="160" r="${4 + (i % 2) * 2}"
      style="--rise: ${surface - 160}px; animation-delay: ${i * -0.45}s"/>`,
  );
  const marks = Array.from({ length: MAX_DROPS }, (_, i) => {
    const y = BEAKER_BOTTOM - (i + 1) * LAYER_HEIGHT;
    return `<path d="M146 ${y}h16"/>`;
  });
  return `<svg viewBox="0 0 200 190" aria-hidden="true">
    <clipPath id="beaker-shape"><path d="${BEAKER}"/></clipPath>
    <path d="${BEAKER}" fill="#ffffff" fill-opacity="0.35"/>
    <g clip-path="url(#beaker-shape)">${layers.join('')}${drops.length ? bubbles.join('') : ''}</g>
    <g stroke="#1b1f3b" stroke-width="3" stroke-linecap="round">${marks.join('')}</g>
    <path d="M50 36v96" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-opacity="0.7"/>
    <path d="${BEAKER}" fill="none" stroke="#1b1f3b" stroke-width="6" stroke-linejoin="round"/>
    <path d="M26 20h148" stroke="#1b1f3b" stroke-width="9" stroke-linecap="round"/>
  </svg>`;
}

/** Kleine farbige Punkte für die Zutaten einer Mischung */
export function dots(drops) {
  const dot = (drop) =>
    CHEMICALS[drop]
      ? `<i style="background:${CHEMICALS[drop].color}" title="${CHEMICALS[drop].name}"></i>`
      : '<i class="unknown">?</i>';
  return `<span class="dots">${drops.map(dot).join('')}</span>`;
}
