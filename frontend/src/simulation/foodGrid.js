/**
 * Futter, einsortiert in quadratische Zellen. Die Suche prüft nur Zellen in der Nähe
 * statt das ganze Futter, damit auch viele Blobs flüssig laufen.
 */
export class FoodGrid {
  #cells;
  #columns;
  #rows;
  #cellSize;
  #count = 0;

  constructor(width, height, cellSize = 40) {
    this.#cellSize = cellSize;
    this.#columns = Math.ceil(width / cellSize);
    this.#rows = Math.ceil(height / cellSize);
    this.#cells = Array.from({ length: this.#columns * this.#rows }, () => []);
  }

  get count() {
    return this.#count;
  }

  add(food) {
    this.#cellOf(food).push(food);
    this.#count++;
  }

  remove(food) {
    const cell = this.#cellOf(food);
    const index = cell.indexOf(food);
    if (index === -1) return;
    cell.splice(index, 1);
    this.#count--;
  }

  *[Symbol.iterator]() {
    for (const cell of this.#cells) yield* cell;
  }

  /** Nächstes Futter im Umkreis von radius, sonst null. Sucht ringweise von innen nach aussen. */
  findNearest(x, y, radius) {
    const centerColumn = this.#column(x);
    const centerRow = this.#row(y);
    const maxRing = Math.ceil(radius / this.#cellSize);
    let nearest = null;
    let nearestSquared = radius * radius;

    for (let ring = 0; ring <= maxRing; ring++) {
      // Alles in diesem Ring ist mindestens so weit weg
      const ringDistance = (ring - 1) * this.#cellSize;
      if (ring > 0 && ringDistance * ringDistance > nearestSquared) break;

      for (let row = centerRow - ring; row <= centerRow + ring; row++) {
        if (row < 0 || row >= this.#rows) continue;
        const isEdgeRow = Math.abs(row - centerRow) === ring;
        const step = isEdgeRow || ring === 0 ? 1 : ring * 2;
        for (let column = centerColumn - ring; column <= centerColumn + ring; column += step) {
          if (column < 0 || column >= this.#columns) continue;
          for (const food of this.#cells[row * this.#columns + column]) {
            const squared = (food.x - x) ** 2 + (food.y - y) ** 2;
            if (squared <= nearestSquared) {
              nearest = food;
              nearestSquared = squared;
            }
          }
        }
      }
    }
    return nearest;
  }

  #cellOf({ x, y }) {
    return this.#cells[this.#row(y) * this.#columns + this.#column(x)];
  }

  #column(x) {
    return Math.min(this.#columns - 1, Math.max(0, Math.floor(x / this.#cellSize)));
  }

  #row(y) {
    return Math.min(this.#rows - 1, Math.max(0, Math.floor(y / this.#cellSize)));
  }
}
