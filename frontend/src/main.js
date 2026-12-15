import { createWorld } from './simulation/world.js';
import { createRenderer } from './ui/renderer.js';

const world = createWorld();
const render = createRenderer(document.querySelector('#world'), world);

render();
