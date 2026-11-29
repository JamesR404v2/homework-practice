// DOM adapter for the card-chain engine. Renders one deck into `root`; progress lives in localStorage.
import { newGame, submit, tilesLeft } from './engine.js';

const keyFor = (deck) => `homework-practice:${deck.id}`;
const CONFETTI = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#4361ee', '#b5179e'];
const PHASES = ['play', 'done'];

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
      : { text: '', kind: '' };
    render(true);
  };

  const answerForm = (label, button = 'Karte nehmen') => {
    const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', 'aria-label': label, enterkeyhint: 'go' });
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim() !== '') act(Number(input.value)); } },
      input, h('button', { type: 'submit' }, button));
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
      return { node: h('section', { class: 'card done' },
        h('div', { class: 'confetti', 'aria-hidden': 'true' }, ...Array.from({ length: 40 }, (_, k) => h('i', {
          style: `left:${(k * 37) % 100}%;background:${CONFETTI[k % CONFETTI.length]};animation-delay:${(k % 8) * 0.15}s;animation-duration:${1.8 + (k % 5) * 0.3}s`,
        }))),
        h('p', { class: 'num' }, 'Fall gelöst'),
        h('p', { class: 'big' }, 'Geschafft! Alle Karten sind abgelegt.'),
        h('p', {}, `Verrechnet: ${state.mistakes}`),
        h('button', { onclick: restart }, 'Nochmal spielen')) };
    }
    const { form, input } = cur.kind === 'finale' ? answerForm('Antwort', 'Antworten') : answerForm('Nummer der nächsten Karte');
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
