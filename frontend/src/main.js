import { DEFAULT_CONFIG } from './simulation/config.js';
import { createFixedStep } from './simulation/fixedStep.js';
import { PopulationHistory } from './simulation/populationHistory.js';
import { Simulation } from './simulation/simulation.js';
import { Terrain } from './simulation/terrain.js';
import { Controls } from './ui/controls.js';
import { SPEED_COLORS } from './ui/globe/blobs.js';
import { Globe } from './ui/globe/globe.js';
import { PopulationChart } from './ui/populationChart.js';

const message = document.querySelector('#message');

let terrain;
let globe;
let chart;
let controls;

let simulation;
let history;
let advance;
let state;
let lastFrameTime;

// Den Planeten zu berechnen dauert kurz. Vorher soll der Browser die Seite anzeigen.
setTimeout(start, 50);

function start() {
  terrain = new Terrain();
  try {
    globe = new Globe(document.querySelector('#world'), terrain, DEFAULT_CONFIG);
  } catch (error) {
    console.error(error);
    message.textContent = 'Die 3D-Ansicht konnte nicht starten. Unterstützt dein Browser WebGL?';
    return;
  }
  const colors = SPEED_COLORS.join(', ');
  document.querySelector('#speed-colors').style.background = `linear-gradient(90deg, ${colors})`;
  chart = new PopulationChart(document.querySelector('#population-chart'));
  controls = new Controls({ onToggle: toggle, onRestart: restart });

  createWorld();
  setState('ready');
  message.textContent = '';
  lastFrameTime = performance.now();
  requestAnimationFrame(frame);
}

function createWorld() {
  simulation = new Simulation({ terrain });
  history = new PopulationHistory();
  history.record(simulation.time, simulation.blobs.length);
  advance = createFixedStep(step);
  globe.reset();
  chart.update(history);
}

function step() {
  if (state !== 'running') return;
  simulation.step();
  if (history.record(simulation.time, simulation.blobs.length)) chart.update(history);
  if (simulation.blobs.length === 0) setState('extinct');
}

function frame(now) {
  const seconds = Math.max(0, (now - lastFrameTime) / 1000);
  const isRunning = state === 'running';
  lastFrameTime = now;
  // Bei Pause bleibt der angebrochene Tick stehen
  const progress = advance(isRunning ? seconds : 0);
  globe.render(simulation, progress, seconds, isRunning);
  controls.showNumbers(simulation);
  requestAnimationFrame(frame);
}

function toggle() {
  setState(state === 'running' ? 'paused' : 'running');
}

/** Neue Blobs auf dem gleichen Planeten. Lief die Simulation, läuft sie direkt weiter. */
function restart() {
  createWorld();
  if (state !== 'running') setState('ready');
}

function setState(newState) {
  state = newState;
  controls.showState(state);
}
