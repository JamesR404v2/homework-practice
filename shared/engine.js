// Card-chain engine: pure functions, no DOM. See README for the deck format.

export function newGame(deck) {
  return { current: deck.start, discarded: [], flipped: [], mistakes: 0, phase: 'play' };
}

export function tilesLeft(deck, state) {
  return Object.keys(deck.cards).length - state.discarded.length;
}

const nothing = (state) => ({ state: { ...state, mistakes: state.mistakes + 1 }, outcome: { type: 'nothing' } });

export function submit(deck, state, n) {
  const card = deck.cards[state.current];
  if (n === card.answer) {
    if (card.kind === 'finale') {
      const discarded = Object.keys(deck.cards).map(Number);
      return { state: { ...state, discarded, phase: 'done' }, outcome: { type: 'correct' } };
    }
    return { state: { ...state, discarded: [...state.discarded, state.current], current: n }, outcome: { type: 'correct' } };
  }
  if ((card.traps ?? []).includes(n)) {
    const flipped = state.flipped.includes(n) ? state.flipped : [...state.flipped, n];
    return { state: { ...state, flipped, mistakes: state.mistakes + 1 }, outcome: { type: 'trap', id: n } };
  }
  return nothing(state);
}
