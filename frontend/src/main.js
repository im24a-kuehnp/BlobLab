import { DEFAULT_CONFIG } from './simulation/config.js';
import { createFixedStep } from './simulation/fixedStep.js';
import { PopulationHistory } from './simulation/populationHistory.js';
import { Simulation } from './simulation/simulation.js';
import { Terrain } from './simulation/terrain.js';
import { Controls } from './ui/controls.js';
import { Globe } from './ui/globe/globe.js';
import { Lab } from './ui/lab/lab.js';
import { PopulationChart } from './ui/populationChart.js';
import { SpeciesList } from './ui/speciesList.js';

const labView = document.querySelector('#lab');
const planetView = document.querySelector('#planet');
const backButton = document.querySelector('#back-to-planet');
const message = document.querySelector('#message');

const lab = new Lab({ onLaunch: launch });

// Entsteht erst beim ersten Freilassen, damit das Labor sofort da ist
let planet = null;
let simulation;
let history;
let advance;
let state = 'ready';
let wasRunning = false;
let lastFrameTime = performance.now();
/** Alles, was seit dem letzten Neustart freigelassen wurde */
let launched = [];

backButton.addEventListener('click', () => {
  showPlanet();
  if (wasRunning) setState('running');
});
requestAnimationFrame(frame);

function launch(batches) {
  showPlanet();
  if (planet) {
    release(batches);
    return;
  }
  message.textContent = 'Der Planet entsteht …';
  // Das Berechnen dauert kurz. Vorher soll der Browser die Meldung anzeigen.
  setTimeout(() => {
    planet = createPlanet();
    if (!planet) return;
    message.textContent = '';
    createWorld();
    release(batches);
  }, 50);
}

function createPlanet() {
  const terrain = new Terrain();
  let globe;
  try {
    globe = new Globe(document.querySelector('#world'), terrain, DEFAULT_CONFIG);
  } catch (error) {
    console.error(error);
    message.textContent = 'Die 3D-Ansicht konnte nicht starten. Unterstützt dein Browser WebGL?';
    return null;
  }
  return {
    terrain,
    globe,
    chart: new PopulationChart(document.querySelector('#population-chart')),
    species: new SpeciesList(),
    controls: new Controls({ onToggle: toggle, onRestart: restart, onOpenLab: showLab }),
  };
}

function createWorld() {
  simulation = new Simulation({ terrain: planet.terrain });
  history = new PopulationHistory();
  advance = createFixedStep(step);
  planet.globe.reset();
}

/** Lässt Blobs auf dem Land landen, das am nächsten bei der Blickrichtung liegt. */
function release(batches) {
  const near = simulation.findLandNear(planet.globe.facingPoint());
  for (const batch of batches) simulation.spawn({ ...batch, near });
  planet.globe.flyTo(near);
  launched.push(...batches);
  planet.species.reset();
  setState('running');
}

function step() {
  if (state !== 'running') return;
  simulation.step();
  if (history.record(simulation.time, simulation.blobs.length)) planet.chart.update(history);
  if (simulation.blobs.length === 0) setState('extinct');
}

function frame(now) {
  const seconds = Math.max(0, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  requestAnimationFrame(frame);
  if (!labView.hidden) {
    lab.render(now);
    return;
  }
  if (!simulation) return;

  const isRunning = state === 'running';
  // Bei Pause bleibt der angebrochene Tick stehen
  const progress = advance(isRunning ? seconds : 0);
  planet.globe.render(simulation, progress, seconds, isRunning);
  planet.controls.showNumbers(simulation);
  planet.species.update(simulation);
}

function toggle() {
  setState(state === 'running' ? 'paused' : 'running');
}

/** Neuer Versuch mit den gleichen Blobs, die bisher freigelassen wurden */
function restart() {
  const batches = launched;
  launched = [];
  createWorld();
  release(batches);
}

function showLab() {
  wasRunning = state === 'running';
  if (wasRunning) setState('paused');
  backButton.hidden = false;
  planetView.hidden = true;
  labView.hidden = false;
  window.scrollTo(0, 0);
}

function showPlanet() {
  labView.hidden = true;
  planetView.hidden = false;
}

function setState(newState) {
  state = newState;
  planet.controls.showState(state);
}
