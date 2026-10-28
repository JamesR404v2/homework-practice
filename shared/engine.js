// Card-chain engine: pure functions, no DOM. See README for the deck format.

export function newGame(deck) {
  return { current: deck.start, discarded: [], flipped: [], cleared: [], mistakes: 0, phase: 'play' };
}

export function tilesLeft(deck, state) {
  return Object.keys(deck.cards).length - state.discarded.length;
}

const nothing = (state) => ({ state: { ...state, mistakes: state.mistakes + 1 }, outcome: { type: 'nothing' } });

export function submit(deck, state, n) {
  return state.phase === 'play' ? answerQuestion(deck, state, n) : answerCleanup(deck, state, n);
}

function answerQuestion(deck, state, n) {
  const card = deck.cards[state.current];
  if (n === card.answer) {
    const next = { ...state, discarded: [...state.discarded, state.current], current: n };
    if (deck.cards[n].kind === 'finale') next.phase = 'cleanup';
    return { state: next, outcome: { type: 'correct' } };
  }
  if ((card.traps ?? []).includes(n)) {
    const flipped = state.flipped.includes(n) ? state.flipped : [...state.flipped, n];
    return { state: { ...state, flipped, mistakes: state.mistakes + 1 }, outcome: { type: 'trap', id: n } };
  }
  return nothing(state);
}

function answerCleanup(deck, state, n) {
  const open = deck.cards[state.current].cleanup.some((c) => c.answer === n && !state.cleared.includes(n));
  if (!open) return nothing(state);
  const cleared = [...state.cleared, n];
  const next = { ...state, cleared, discarded: [...state.discarded, n] };
  if (cleared.length === deck.cards[state.current].cleanup.length) {
    next.discarded = [...next.discarded, state.current];
    next.phase = 'done';
  }
  return { state: next, outcome: { type: 'cleared', id: n, note: deck.cards[n].note } };
}
