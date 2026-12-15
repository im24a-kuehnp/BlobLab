import { createFixedStep } from './simulation/fixedStep.js';
import { PopulationHistory } from './simulation/populationHistory.js';
import { Simulation } from './simulation/simulation.js';
import { Controls } from './ui/controls.js';
import { PopulationChart } from './ui/populationChart.js';
import { Renderer } from './ui/renderer.js';
import { configForScreen } from './ui/worldSize.js';

let simulation;
let history;
let advance;
let state;
let tickProgress = 0;
let lastFrameTime;

const renderer = new Renderer(document.querySelector('#world'), { onResize: draw });
const chart = new PopulationChart(document.querySelector('#population-chart'));
const controls = new Controls({ onToggle: toggle, onRestart: restart });

createWorld();
setState('ready');
requestAnimationFrame(frame);

function createWorld() {
  simulation = new Simulation(configForScreen());
  history = new PopulationHistory();
  history.record(simulation.time, simulation.blobs.length);
  advance = createFixedStep(step);
  tickProgress = 0;
  renderer.setWorldSize(simulation.config);
  chart.update(history);
  draw();
}

function step() {
  if (state !== 'running') return;
  simulation.step();
  if (history.record(simulation.time, simulation.blobs.length)) chart.update(history);
  if (simulation.blobs.length === 0) setState('extinct');
}

function frame(now) {
  if (state === 'running') {
    tickProgress = advance((now - lastFrameTime) / 1000);
    draw();
  }
  lastFrameTime = now;
  requestAnimationFrame(frame);
}

function draw() {
  if (!simulation) return;
  renderer.render(simulation, tickProgress);
  controls.showNumbers(simulation);
}

function toggle() {
  setState(state === 'running' ? 'paused' : 'running');
}

/** Neue Welt. Lief die Simulation, läuft sie direkt weiter. */
function restart() {
  createWorld();
  if (state !== 'running') setState('ready');
}

function setState(newState) {
  state = newState;
  controls.showState(state);
}
