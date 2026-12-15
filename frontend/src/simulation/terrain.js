import { createNoise3D } from 'simplex-noise';
import { createRandom } from './random.js';

/** Auflösung der Landkarte, auf der die Blobs nachschauen, ob sie irgendwo laufen können */
const MAP_COLUMNS = 512;
const MAP_ROWS = 256;

/** So hoch über dem Meer muss der Boden sein, damit Blobs dort leben (Welt-Einheiten) */
const SHORE_HEIGHT = 0.8;

/**
 * Das Gelände des Planeten. Gleicher Startwert = gleicher Planet.
 * Orte sind Vektoren der Länge 1, siehe sphere.js.
 */
export class Terrain {
  /** Anteil der Kugel, auf dem Blobs leben können (0 bis 1) */
  habitatShare;

  #noise;
  #habitat;

  constructor(seed = 11) {
    this.#noise = createNoise3D(createRandom(seed));
    this.#habitat = this.#findHabitat();
  }

  /** Höhe über dem Meer in Welt-Einheiten. Negativ = unter Wasser. */
  heightAt(point) {
    const inland = this.layeredNoise(point, 1.15, 5) + 0.14;
    // An den Polen liegt immer etwas Land, damit es Eiskappen gibt
    const continent = inland + smoothstep(0.82, 1, Math.abs(point.y)) * 0.25;
    if (continent < 0) return Math.max(-22, continent * 60);

    const mountains = smoothstep(0.25, 0.65, inland);
    const ridge = (1 - Math.abs(this.layeredNoise(point, 2.6, 4, 40))) ** 3;
    const hills = this.layeredNoise(point, 6, 2, 80) * 1.6 * smoothstep(0, 0.15, continent);
    return continent * 13 + mountains * ridge * 36 + hills;
  }

  /** Können Blobs hier leben? Nur auf der grössten zusammenhängenden Landmasse. */
  isHabitat(point) {
    return this.#habitat[mapIndex(point)] === 1;
  }

  /** Zufallswert von etwa -1 bis 1, der sich von Ort zu Ort weich ändert */
  layeredNoise({ x, y, z }, frequency, layers, offset = 0) {
    let sum = 0;
    let total = 0;
    let amplitude = 1;
    for (let i = 0; i < layers; i++) {
      sum += amplitude * this.#noise(x * frequency + offset, y * frequency, z * frequency);
      total += amplitude;
      amplitude *= 0.5;
      frequency *= 2.05;
    }
    return sum / total;
  }

  /**
   * Auf kleinen Inseln würden Blobs aussterben und Futter ungenutzt liegen bleiben.
   * Darum zählt nur die grösste Landmasse als Lebensraum.
   */
  #findHabitat() {
    const isLand = new Uint8Array(MAP_COLUMNS * MAP_ROWS);
    for (let index = 0; index < isLand.length; index++) {
      isLand[index] = this.heightAt(mapPoint(index)) > SHORE_HEIGHT ? 1 : 0;
    }

    const visited = new Uint8Array(isLand.length);
    let largest = { area: 0, cells: [] };
    for (let start = 0; start < isLand.length; start++) {
      if (!isLand[start] || visited[start]) continue;
      const cells = [start];
      let area = 0;
      visited[start] = 1;
      for (const cell of cells) {
        area += cellArea(cell);
        for (const neighbor of neighbors(cell)) {
          if (!isLand[neighbor] || visited[neighbor]) continue;
          visited[neighbor] = 1;
          cells.push(neighbor);
        }
      }
      if (area > largest.area) largest = { area, cells };
    }

    this.habitatShare = largest.area;
    const habitat = new Uint8Array(isLand.length);
    for (const cell of largest.cells) habitat[cell] = 1;
    return habitat;
  }
}

/** 0 unterhalb von from, 1 oberhalb von to, dazwischen ein weicher Übergang */
export function smoothstep(from, to, value) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function mapIndex({ x, y, z }) {
  const row = Math.min(MAP_ROWS - 1, Math.floor((Math.acos(y) / Math.PI) * MAP_ROWS));
  const turns = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
  return row * MAP_COLUMNS + (Math.floor(turns * MAP_COLUMNS) % MAP_COLUMNS);
}

/** Mittelpunkt einer Zelle der Landkarte */
function mapPoint(index) {
  const latitude = ((Math.floor(index / MAP_COLUMNS) + 0.5) / MAP_ROWS) * Math.PI;
  const longitude = (((index % MAP_COLUMNS) + 0.5) / MAP_COLUMNS - 0.5) * Math.PI * 2;
  return {
    x: Math.sin(latitude) * Math.cos(longitude),
    y: Math.cos(latitude),
    z: Math.sin(latitude) * Math.sin(longitude),
  };
}

/** Anteil einer Zelle an der Kugel. Zellen bei den Polen sind kleiner. */
function cellArea(index) {
  const row = Math.floor(index / MAP_COLUMNS);
  const top = Math.cos((row / MAP_ROWS) * Math.PI);
  const bottom = Math.cos(((row + 1) / MAP_ROWS) * Math.PI);
  return (top - bottom) / 2 / MAP_COLUMNS;
}

function neighbors(index) {
  const row = Math.floor(index / MAP_COLUMNS);
  const column = index % MAP_COLUMNS;
  const result = [
    row * MAP_COLUMNS + ((column + 1) % MAP_COLUMNS),
    row * MAP_COLUMNS + ((column + MAP_COLUMNS - 1) % MAP_COLUMNS),
  ];
  // Über den Pol geht es auf der gegenüberliegenden Seite weiter
  const opposite = row * MAP_COLUMNS + ((column + MAP_COLUMNS / 2) % MAP_COLUMNS);
  result.push(row > 0 ? index - MAP_COLUMNS : opposite);
  result.push(row < MAP_ROWS - 1 ? index + MAP_COLUMNS : opposite);
  return result;
}
