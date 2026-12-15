import { DEFAULT_CONFIG } from '../simulation/config.js';

const PHONE = '(max-width: 600px)';

/**
 * Auf schmalen Bildschirmen halbiert sich die Welt, sonst wären die Blobs winzig.
 * Futter und Blobs werden mit halbiert, damit gleich viel auf gleichem Platz ist.
 */
export function configForScreen() {
  if (!window.matchMedia(PHONE).matches) return {};
  const half = (name) => DEFAULT_CONFIG[name] / 2;
  return {
    width: half('width'),
    initialBlobs: half('initialBlobs'),
    initialFood: half('initialFood'),
    foodPerSecond: half('foodPerSecond'),
    maxFood: half('maxFood'),
  };
}
