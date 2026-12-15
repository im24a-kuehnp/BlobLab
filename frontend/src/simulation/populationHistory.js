/**
 * Verlauf der Anzahl Blobs. Wird die Liste zu lang, fällt jeder zweite Wert weg und es wird
 * halb so oft gemessen. So bleibt das Diagramm auch nach Stunden schnell.
 */
export class PopulationHistory {
  times = [];
  counts = [];

  #maxPoints;
  #interval = 1;
  #nextTime = 0;

  constructor(maxPoints = 600) {
    this.#maxPoints = maxPoints;
  }

  /** Misst nur, wenn das Intervall abgelaufen ist. Gibt zurück, ob ein Wert dazukam. */
  record(time, count) {
    if (time < this.#nextTime) return false;
    this.times.push(time);
    this.counts.push(count);

    if (this.times.length >= this.#maxPoints) {
      const isEven = (_, index) => index % 2 === 0;
      this.times = this.times.filter(isEven);
      this.counts = this.counts.filter(isEven);
      this.#interval *= 2;
    }
    this.#nextTime = time + this.#interval;
    return true;
  }
}
