/** Alle Stellschrauben der Simulation. Zeiten in Sekunden, Längen in Welt-Einheiten. */
export const DEFAULT_CONFIG = {
  planetRadius: 300,

  // Normalerweise kommen alle Blobs aus dem Labor
  initialBlobs: 0,
  startEnergy: 50,

  initialFood: 120,
  foodPerSecond: 20,
  maxFood: 250,
  foodEnergy: 20,
  foodRadius: 3,

  // Ab dieser Energie teilt sich ein Blob
  reproductionEnergy: 100,
  // Maximale Änderung pro Gen und Geburt: 0.15 = ±15 %
  mutationStrength: 0.15,

  // Energieverbrauch pro Sekunde, siehe energyCostPerSecond() in blob.js
  heatCost: 1.8,
  movementCost: 0.8,
  visionCost: 0.8,
};

/** Dauer eines Simulationsschritts (Tick) */
export const TICK_SECONDS = 1 / 30;
