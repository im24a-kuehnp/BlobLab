import { ABILITIES, BLOB_TYPES } from '../../simulation/blobTypes.js';
import { GENES } from '../../simulation/genes.js';
import { CHEMICALS, MAX_DROPS, mix, RECIPES } from '../../simulation/mixing.js';
import { BlobPreview } from './blobPreview.js';
import { beaker, bottle, dots } from './drawings.js';
import { loadDiscovered, saveDiscovered } from './recipeMemory.js';

const MAX_BATCH = 20;
const MIX_MILLISECONDS = 900;
/** Balken für Werte sind hier voll. Mehr schafft man im Labor kaum. */
const FULL_BAR = { speed: 110, size: 18, vision: 235 };
const GENE_LABELS = { speed: 'Tempo', size: 'Grösse', vision: 'Sicht' };

const $ = (selector) => document.querySelector(selector);

/**
 * Das Labor: mischen, herstellen und auswählen, wer auf den Planeten kommt.
 */
export class Lab {
  #drops = [];
  #recipe = null;
  #isMixing = false;
  #batchSize = 5;
  /** Hergestellte Blobs: Mischung, Anzahl im Vorrat und wie viele davon mitkommen */
  #stock = new Map();
  #discovered = loadDiscovered();
  #preview;
  #onLaunch;

  /** @param {{ onLaunch: (batches: {type, genes, count}[]) => void }} options */
  constructor({ onLaunch }) {
    this.#onLaunch = onLaunch;
    this.#preview = new BlobPreview($('#blob-preview'));

    $('#chemicals').innerHTML = Object.entries(CHEMICALS).map(chemicalButton).join('');
    $('#chemicals').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) this.#addDrop(button.dataset.chemical);
    });
    $('#undo-drop').addEventListener('click', () => this.#setDrops(this.#drops.slice(0, -1)));
    $('#empty-beaker').addEventListener('click', () => this.#setDrops([]));
    $('#mix').addEventListener('click', () => this.#mix());
    $('#batch-size').addEventListener('input', (event) => {
      this.#batchSize = Number(event.target.value);
      this.#showBatchSize();
    });
    $('#brew').addEventListener('click', () => this.#brew());
    $('#stock').addEventListener('click', (event) => this.#changeSelection(event));
    $('#launch').addEventListener('click', () => this.#launch());

    $('#batch-size').max = MAX_BATCH;
    this.#showBeaker();
    this.#showBatchSize();
    this.#showStock();
    this.#showRecipes();
  }

  render(now) {
    if (this.#recipe) this.#preview.render(now);
  }

  #addDrop(chemical) {
    if (this.#drops.length < MAX_DROPS) this.#setDrops([...this.#drops, chemical]);
  }

  #setDrops(drops) {
    if (this.#isMixing) return;
    this.#drops = drops;
    // Das alte Ergebnis passt nicht mehr zum Becherglas
    this.#recipe = null;
    this.#showBeaker();
    this.#showResult();
  }

  #mix() {
    if (this.#isMixing) return;
    this.#isMixing = true;
    this.#showBeaker();
    setTimeout(() => {
      this.#isMixing = false;
      this.#recipe = mix(this.#drops);
      const { type, genes } = this.#recipe;
      const isNew = !this.#discovered.has(type);
      this.#discovered.add(type);
      saveDiscovered(this.#discovered);
      this.#preview.show(type, genes.size);
      this.#showBeaker();
      this.#showResult(isNew);
      this.#showRecipes();
    }, MIX_MILLISECONDS);
  }

  #brew() {
    const { id } = this.#recipe;
    const entry = this.#stock.get(id) ?? { recipe: this.#recipe, count: 0, selected: 0 };
    entry.count += this.#batchSize;
    // Wer etwas herstellt, will es meistens auch freilassen
    entry.selected += this.#batchSize;
    this.#stock.set(id, entry);
    this.#showStock();
  }

  #changeSelection(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const entry = this.#stock.get(button.dataset.recipe);
    const changes = { none: -Infinity, less: -1, more: 1, all: Infinity };
    const selected = entry.selected + changes[button.dataset.change];
    entry.selected = Math.min(entry.count, Math.max(0, selected));
    this.#showStock();
    // Die Liste wurde neu gebaut, der Fokus soll auf dem gleichen Knopf bleiben
    const { recipe, change } = button.dataset;
    $(`#stock [data-recipe="${recipe}"][data-change="${change}"]`)?.focus();
  }

  #launch() {
    const batches = [];
    for (const [id, entry] of this.#stock) {
      if (entry.selected === 0) continue;
      const { type, genes } = entry.recipe;
      batches.push({ type, genes, count: entry.selected });
      entry.count -= entry.selected;
      entry.selected = 0;
      if (entry.count === 0) this.#stock.delete(id);
    }
    this.#showStock();
    this.#onLaunch(batches);
  }

  #showBeaker() {
    const isFull = this.#drops.length === MAX_DROPS;
    $('#beaker').innerHTML = beaker(this.#drops);
    $('#beaker').classList.toggle('mixing', this.#isMixing);
    $('#drop-count').textContent = `${this.#drops.length} von ${MAX_DROPS} Portionen`;
    for (const button of $('#chemicals').children) button.disabled = isFull || this.#isMixing;
    $('#undo-drop').disabled = $('#empty-beaker').disabled =
      this.#drops.length === 0 || this.#isMixing;
    $('#mix').disabled = this.#isMixing;
    $('#mix').textContent = this.#isMixing ? 'Blubbert …' : 'Mischen!';
  }

  #showResult(isNew = false) {
    const recipe = this.#recipe;
    $('#result').dataset.state = recipe ? 'ready' : 'empty';
    $('#brew').disabled = !recipe;
    if (!recipe) return;

    const { name, text, abilities } = BLOB_TYPES[recipe.type];
    $('#result-name').textContent = name;
    $('#result-new').hidden = !isNew;
    $('#result-text').textContent = text;
    $('#result-genes').innerHTML = Object.keys(GENES)
      .map((gene) => geneBar(gene, recipe.genes[gene]))
      .join('');
    $('#result-abilities').innerHTML = abilities.length
      ? abilities.map(abilityTag).join('')
      : '<li>Keine besondere Fähigkeit</li>';
  }

  #showBatchSize() {
    $('#batch-size').value = this.#batchSize;
    $('#brew').textContent = `${this.#batchSize} Stück herstellen`;
  }

  #showStock() {
    const entries = [...this.#stock.values()];
    const total = entries.reduce((sum, { selected }) => sum + selected, 0);
    $('#stock').innerHTML = entries.length
      ? entries.map(stockRow).join('')
      : '<li class="empty">Noch leer. Misch etwas und stell es her!</li>';
    $('#launch').disabled = total === 0;
    $('#launch').textContent = total
      ? `${total} ${total === 1 ? 'Blob' : 'Blobs'} freilassen`
      : 'Blobs freilassen';
  }

  #showRecipes() {
    const types = Object.entries(BLOB_TYPES);
    $('#recipe-count').textContent = `${this.#discovered.size} von ${types.length} entdeckt`;
    $('#recipes').innerHTML = types
      .map(([id, type]) => recipeRow(type, RECIPES[id], this.#discovered.has(id)))
      .join('');
  }
}

function chemicalButton([id, { name, color, text }], index) {
  return `<button type="button" data-chemical="${id}">
    ${bottle(color, index)}<strong>${name}</strong><span>${text}</span>
  </button>`;
}

function geneBar(gene, value) {
  const percent = Math.min(100, (value / FULL_BAR[gene]) * 100);
  return `<dt>${GENE_LABELS[gene]}</dt>
    <dd><span class="bar"><span style="width:${percent}%"></span></span>${Math.round(value)}</dd>`;
}

function abilityTag(id) {
  const { name, text } = ABILITIES[id];
  return `<li><strong>${name}</strong> ${text}</li>`;
}

function stockRow({ recipe, count, selected }) {
  const { name, color } = BLOB_TYPES[recipe.type];
  const button = (change, label, text, isDisabled) =>
    `<button type="button" data-recipe="${recipe.id}" data-change="${change}"
      aria-label="${name}: ${label}" ${isDisabled ? 'disabled' : ''}>${text}</button>`;
  return `<li>
    <i class="swatch" style="background:${color}"></i>
    <span class="stock-name"><strong>${name}</strong>${dots(recipe.drops)}</span>
    <span class="stepper">
      ${button('none', 'keinen freilassen', '0', selected === 0)}
      ${button('less', 'einen weniger', '−', selected === 0)}
      <output>${selected} / ${count}</output>
      ${button('more', 'einen mehr', '+', selected === count)}
      ${button('all', 'alle freilassen', 'Alle', selected === count)}
    </span>
  </li>`;
}

/** Unentdeckte Rezepte verraten nur die erste Zutat. */
function recipeRow({ name, color }, drops, isDiscovered) {
  if (isDiscovered) {
    const ingredients = drops.length ? dots(drops) : '<span class="dots">ohne Zutaten</span>';
    return `<li><i class="swatch" style="background:${color}"></i><strong>${name}</strong>${ingredients}</li>`;
  }
  const hint = drops.map((drop, i) => (i === 0 ? drop : '?'));
  return `<li class="unknown"><i class="swatch">?</i><strong>???</strong>${dots(hint)}</li>`;
}
