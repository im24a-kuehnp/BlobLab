import { BLOB_TYPES } from '../simulation/blobTypes.js';

const UPDATE_SECONDS = 0.5;

/** Liste der Arten auf dem Planeten, die häufigste zuerst. */
export class SpeciesList {
  #list = document.querySelector('#species');
  #lastUpdate = -Infinity;

  reset() {
    this.#lastUpdate = -Infinity;
  }

  /** Wird bei jedem Bild aufgerufen, schreibt aber nur ab und zu neu. */
  update({ blobs, time }) {
    if (time - this.#lastUpdate < UPDATE_SECONDS) return;
    this.#lastUpdate = time;

    const counts = new Map();
    for (const { type } of blobs) counts.set(type, (counts.get(type) ?? 0) + 1);
    this.#list.innerHTML = [...counts]
      .sort(([, a], [, b]) => b - a)
      .map(([type, count]) => {
        const { name, color } = BLOB_TYPES[type];
        return `<li><i class="swatch" style="background:${color}"></i>${name}<output>${count}</output></li>`;
      })
      .join('');
  }
}
