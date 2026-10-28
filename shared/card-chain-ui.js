// DOM adapter for the card-chain engine. Renders one deck into `root`; progress lives in localStorage.
import { newGame, submit, tilesLeft } from './engine.js';

const keyFor = (deck) => `homework-practice:${deck.id}`;
const PHASES = ['play', 'cleanup', 'done'];

function load(deck) {
  try {
    const s = JSON.parse(localStorage.getItem(keyFor(deck)));
    if (s && deck.cards[s.current] && PHASES.includes(s.phase)) return s;
  } catch { /* storage can be unavailable; fall through to a fresh game */ }
  return newGame(deck);
}

function save(deck, state) {
  try { localStorage.setItem(keyFor(deck), JSON.stringify(state)); } catch { /* ignore */ }
}

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
}

export function mount(root, deck) {
  let state = load(deck);
  let msg = { text: '', kind: '' };
  let trapShown = null;

  const act = (n) => {
    const { state: next, outcome } = submit(deck, state, n);
    state = next;
    save(deck, state);
    trapShown = null;
    if (outcome.type === 'trap') trapShown = outcome.id;
    msg = outcome.type === 'nothing' ? { text: 'Diese Zahl führt zu keiner Karte.', kind: '' }
      : outcome.type === 'cleared' ? { text: `Karte ${outcome.id} abgelegt. Das war eine Falle: ${outcome.note}`, kind: 'cleared' }
      : { text: '', kind: '' };
    render(true);
  };

  const answerForm = (label) => {
    const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', 'aria-label': label, enterkeyhint: 'go' });
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim() !== '') act(Number(input.value)); } },
      input, h('button', { type: 'submit' }, 'Karte nehmen'));
    return { form, input };
  };

  const restart = () => { state = newGame(deck); save(deck, state); msg = { text: '', kind: '' }; trapShown = null; render(false); };

  function cardView() {
    const cur = deck.cards[state.current];
    if (trapShown !== null) {
      return { node: h('section', { class: 'card trap' },
        h('p', { class: 'num' }, `Karte ${trapShown}`),
        h('p', { class: 'big' }, 'Du hast dich irgendwo verrechnet. Geh zurück.'),
        h('button', { onclick: () => { trapShown = null; render(true); } }, 'Zurück zur Frage')) };
    }
    if (state.phase === 'done') {
      return { node: h('section', { class: 'card' },
        h('p', { class: 'num' }, 'Fall gelöst'),
        h('p', { class: 'big' }, 'Der Tisch ist leer.'),
        h('p', {}, `Verrechnet: ${state.mistakes}`),
        h('button', { onclick: restart }, 'Nochmal spielen')) };
    }
    const { form, input } = answerForm('Nummer der nächsten Karte');
    if (state.phase === 'cleanup') {
      const open = cur.cleanup.filter((c) => !state.cleared.includes(c.answer));
      return { input, node: h('section', { class: 'card' },
        h('p', { class: 'num' }, `Karte ${state.current}`),
        h('p', { class: 'question' }, cur.text),
        h('ol', { class: 'cleanup' }, ...open.map((c) => h('li', {}, c.text))),
        form) };
    }
    return { input, node: h('section', { class: 'card' },
      h('p', { class: 'num' }, `Karte ${state.current}`),
      h('p', { class: 'question' }, cur.text),
      form) };
  }

  function render(focus) {
    const total = Object.keys(deck.cards).length;
    const tiles = Object.keys(deck.cards).map(Number).map((id) => h('span', {
      class: `tile${state.discarded.includes(id) ? ' gone' : ''}${state.flipped.includes(id) && !state.discarded.includes(id) ? ' flipped' : ''}`,
    }));
    const { node, input } = cardView();
    root.replaceChildren(h('main', {},
      h('h1', {}, deck.title),
      h('p', { class: 'intro' }, deck.intro),
      h('div', { class: 'table', 'aria-hidden': 'true' }, ...tiles),
      h('p', { class: 'stats' }, h('span', {}, `Karten auf dem Tisch: ${tilesLeft(deck, state)} von ${total}`), h('span', {}, `Verrechnet: ${state.mistakes}`)),
      node,
      h('p', { class: `msg ${msg.kind}`, 'aria-live': 'polite' }, msg.text),
      h('footer', {}, h('button', { class: 'link', onclick: restart }, 'Neu starten'))));
    if (focus && input) input.focus();
  }

  render(false);
}
