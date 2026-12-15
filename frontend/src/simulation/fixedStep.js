import { TICK_SECONDS } from './config.js';

/** Nach langen Pausen (z. B. Tab im Hintergrund) wird höchstens so viel Zeit nachgeholt. */
const MAX_FRAME_SECONDS = 0.25;

/**
 * Übersetzt unregelmässige Bild-Zeiten in Ticks fester Länge. So läuft die Simulation
 * gleich schnell, egal wie viele Bilder pro Sekunde der Browser schafft.
 *
 * Die zurückgegebene Funktion liefert, wie weit der nächste Tick schon angebrochen ist (0 bis 1).
 */
export function createFixedStep(step) {
  let pending = 0;
  return function advance(frameSeconds) {
    pending += Math.min(frameSeconds, MAX_FRAME_SECONDS);
    while (pending >= TICK_SECONDS) {
      step();
      pending -= TICK_SECONDS;
    }
    return pending / TICK_SECONDS;
  };
}
