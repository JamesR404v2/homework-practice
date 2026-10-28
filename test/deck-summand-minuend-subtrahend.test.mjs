import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deck } from '../summand-minuend-subtrahend/deck.js';
import { validateDeck } from '../shared/validate-deck.js';
import { newGame, submit, tilesLeft } from '../shared/engine.js';

test('deck is structurally valid and every answer re-computes', () => {
  assert.deepEqual(validateDeck(deck), []);
});

test('every question names at least one German term it is practising', () => {
  const terms = /Summand|Summe|Minuend|Subtrahend|Differenz/;
  for (const [id, c] of Object.entries(deck.cards)) {
    if (c.kind === 'question') assert.match(c.text, terms, `card ${id}`);
  }
});

test('the right route plus cleanup empties the table with zero mistakes', () => {
  let s = newGame(deck);
  while (s.phase === 'play') s = submit(deck, s, deck.cards[s.current].answer).state;
  for (const c of deck.cards[s.current].cleanup) s = submit(deck, s, c.answer).state;
  assert.equal(s.phase, 'done');
  assert.equal(tilesLeft(deck, s), 0);
  assert.equal(s.mistakes, 0);
});

test('every trap number actually trips its question', () => {
  for (const [id, c] of Object.entries(deck.cards)) {
    for (const t of c.traps ?? []) {
      const s = { ...newGame(deck), current: Number(id) };
      assert.equal(submit(deck, s, t).outcome.type, 'trap', `card ${id} trap ${t}`);
    }
  }
});
