const BACKGROUND_COLOR = '#eef5f1';
const FOOD_COLOR = '#e08a2e';
const BLOB_COLOR = '#2e7d5b';
const EYE_COLOR = '#ffffff';
const PUPIL_COLOR = '#16382a';

const FULL_CIRCLE = Math.PI * 2;
/** So lange wächst ein neuer Blob, bis er seine volle Grösse hat (Sekunden) */
const GROW_SECONDS = 0.4;

/**
 * Zeichnet die Simulation auf ein Canvas. Liest nur den Zustand, ändert ihn nie.
 */
export class Renderer {
  #canvas;
  #context;

  constructor(canvas, { onResize }) {
    this.#canvas = canvas;
    this.#context = canvas.getContext('2d');
    new ResizeObserver(() => {
      this.#fitToScreen();
      onResize();
    }).observe(canvas);
  }

  /** Passt das Seitenverhältnis an die Welt an. Die Breite bestimmt das CSS. */
  setWorldSize({ width, height }) {
    this.#canvas.style.aspectRatio = `${width} / ${height}`;
    this.#fitToScreen();
  }

  /** @param {number} progress Fortschritt zum nächsten Tick (0 bis 1), für weiche Bewegung */
  render(simulation, progress) {
    const { width, height } = simulation.config;
    const context = this.#context;
    context.setTransform(this.#canvas.width / width, 0, 0, this.#canvas.height / height, 0, 0);

    context.fillStyle = BACKGROUND_COLOR;
    context.fillRect(0, 0, width, height);
    this.#drawFood(simulation);
    for (const blob of simulation.blobs) this.#drawBlob(blob, progress);
  }

  /** Ein Canvas-Pixel pro Bildschirm-Pixel, damit auch auf dem Handy alles scharf ist. */
  #fitToScreen() {
    const { clientWidth, clientHeight } = this.#canvas;
    this.#canvas.width = Math.round(clientWidth * devicePixelRatio);
    this.#canvas.height = Math.round(clientHeight * devicePixelRatio);
  }

  #drawFood({ food, config }) {
    const context = this.#context;
    context.fillStyle = FOOD_COLOR;
    context.beginPath();
    for (const { x, y } of food) {
      context.moveTo(x + config.foodRadius, y);
      context.arc(x, y, config.foodRadius, 0, FULL_CIRCLE);
    }
    context.fill();
  }

  #drawBlob(blob, progress) {
    const context = this.#context;
    const x = blob.previousX + (blob.x - blob.previousX) * progress;
    const y = blob.previousY + (blob.y - blob.previousY) * progress;
    const radius = blob.genes.size * Math.min(1, 0.5 + (0.5 * blob.age) / GROW_SECONDS);
    // Schnelle Blobs wabbeln schneller. Die id sorgt dafür, dass nicht alle gleichzeitig wabbeln.
    const wobble = 1 + 0.08 * Math.sin(blob.age * blob.genes.speed * 0.15 + blob.id);

    context.save();
    context.translate(x, y);
    context.rotate(blob.heading);

    context.fillStyle = BLOB_COLOR;
    context.beginPath();
    context.ellipse(0, 0, radius * wobble, radius / wobble, 0, 0, FULL_CIRCLE);
    context.fill();

    this.#drawEyes(radius * 0.4, radius * 0.45, radius * 0.3, EYE_COLOR);
    this.#drawEyes(radius * 0.5, radius * 0.45, radius * 0.15, PUPIL_COLOR);
    context.restore();
  }

  #drawEyes(forward, sideways, radius, color) {
    const context = this.#context;
    context.fillStyle = color;
    context.beginPath();
    context.arc(forward, -sideways, radius, 0, FULL_CIRCLE);
    context.arc(forward, sideways, radius, 0, FULL_CIRCLE);
    context.fill();
  }
}
