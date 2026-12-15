import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade, damit die Seite auch in einem Unterordner läuft (GitHub Pages)
  base: './',
  // Three.js allein ist grösser als die Standardgrenze von 500 kB
  build: { chunkSizeWarningLimit: 800 },
});
