const BACKGROUND_COLOR = '#eef5f1';

/**
 * Verbindet ein Canvas mit der Welt und gibt eine Funktion zurück, die die Welt zeichnet.
 * Das Canvas hat die Masse der Welt, CSS skaliert es auf die verfügbare Breite.
 */
export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  canvas.width = world.width;
  canvas.height = world.height;

  return function render() {
    context.fillStyle = BACKGROUND_COLOR;
    context.fillRect(0, 0, world.width, world.height);
  };
}
