const STATES = {
  ready: { status: 'Bereit', button: 'Start' },
  running: { status: 'Läuft', button: 'Pause' },
  paused: { status: 'Pausiert', button: 'Weiter' },
  extinct: { status: 'Ausgestorben', button: 'Start' },
};

/** Buttons und Anzeige über der Welt. */
export class Controls {
  #toggle = document.querySelector('#toggle');
  #status = document.querySelector('#status');
  #population = document.querySelector('#population');
  #generation = document.querySelector('#generation');
  #time = document.querySelector('#time');

  constructor({ onToggle, onRestart, onOpenLab }) {
    this.#toggle.addEventListener('click', onToggle);
    document.querySelector('#restart').addEventListener('click', onRestart);
    document.querySelector('#open-lab').addEventListener('click', onOpenLab);
  }

  /** @param {'ready' | 'running' | 'paused' | 'extinct'} state */
  showState(state) {
    this.#toggle.textContent = STATES[state].button;
    this.#toggle.disabled = state === 'extinct';
    this.#status.textContent = STATES[state].status;
    this.#status.dataset.state = state;
  }

  showNumbers({ blobs, highestGeneration, time }) {
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    this.#population.textContent = blobs.length;
    this.#generation.textContent = highestGeneration;
    this.#time.textContent = `${minutes}:${seconds}`;
  }
}
