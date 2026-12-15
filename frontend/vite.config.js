import { defineConfig } from 'vite';

/**
 * Macht dist/index.html per Doppelklick spielbar. Bei file:// blockieren Browser Modul-Skripte
 * und alles mit crossorigin, normale Skripte und Stylesheets aber nicht.
 */
function openWithoutServer() {
  return {
    name: 'open-without-server',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html
          .replace('<script type="module" crossorigin', '<script defer')
          .replace('<link rel="stylesheet" crossorigin', '<link rel="stylesheet"'),
    },
  };
}

export default defineConfig({
  // Relative Pfade, damit die Seite auch in einem Unterordner läuft (GitHub Pages)
  base: './',
  plugins: [openWithoutServer()],
  build: {
    // Three.js allein ist grösser als die Standardgrenze von 500 kB
    chunkSizeWarningLimit: 800,
    // Schriften kommen direkt ins CSS, als eigene Dateien blockiert sie Firefox bei file://
    assetsInlineLimit: 100_000,
    // Eigene CSS-Datei, sonst ist die Seite ohne Design, bis das Skript geladen ist
    cssCodeSplit: false,
    // Ein einziges normales Skript statt Module
    rolldownOptions: { output: { format: 'iife' } },
  },
});
