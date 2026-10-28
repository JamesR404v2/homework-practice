import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, submit, tilesLeft } from '../shared/engine.js';

// Tiny deck: 1 -> 2 -> 9 (finale). Trap 5 is caught by card 1, trap 6 by card 2.
const deck = {
  start: 1,
  cards: {
    1: { kind: 'question', text: 'q1', answer: 2, traps: [5] },
    2: { kind: 'question', text: 'q2', answer: 9, traps: [6] },
    5: { kind: 'trap', note: 'note5' },
    6: { kind: 'trap', note: 'note6' },
    9: { kind: 'finale', text: 'clear', cleanup: [{ text: 'c5', answer: 5 }, { text: 'c6', answer: 6 }] },
  },
};

test('new game starts on the start card with every card on the table', () => {
  const s = newGame(deck);
  assert.equal(s.current, 1);
  assert.equal(s.phase, 'play');
  assert.equal(s.mistakes, 0);
  assert.equal(tilesLeft(deck, s), 5);
});

test('correct answer discards the card and moves on', () => {
  const { state, outcome } = submit(deck, newGame(deck), 2);
  assert.deepEqual(outcome, { type: 'correct' });
  assert.equal(state.current, 2);
  assert.equal(tilesLeft(deck, state), 4);
});

test('answering the last question reaches the finale in cleanup phase', () => {
  let s = submit(deck, newGame(deck), 2).state;
  s = submit(deck, s, 9).state;
  assert.equal(s.current, 9);
  assert.equal(s.phase, 'cleanup');
});

test('a trap number flips the trap card, counts a mistake, keeps the current card', () => {
  const { state, outcome } = submit(deck, newGame(deck), 5);
  assert.deepEqual(outcome, { type: 'trap', id: 5 });
  assert.equal(state.current, 1);
  assert.equal(state.mistakes, 1);
  assert.deepEqual(state.flipped, [5]);
  assert.equal(tilesLeft(deck, state), 5);
});

test('another card\'s trap number is not a trap for this question', () => {
  const { state, outcome } = submit(deck, newGame(deck), 6);
  assert.deepEqual(outcome, { type: 'nothing' });
  assert.equal(state.mistakes, 1);
  assert.deepEqual(state.flipped, []);
});

test('a route card number that is not this answer leads nowhere', () => {
  const s = submit(deck, newGame(deck), 2).state;
  const { state, outcome } = submit(deck, s, 1);
  assert.deepEqual(outcome, { type: 'nothing' });
  assert.equal(state.current, 2);
});

test('flipping the same trap twice does not duplicate it', () => {
  let s = submit(deck, newGame(deck), 5).state;
  s = submit(deck, s, 5).state;
  assert.deepEqual(s.flipped, [5]);
  assert.equal(s.mistakes, 2);
});

test('cleanup clears trap cards in any order and ends with the table empty', () => {
  let s = newGame(deck);
  s = submit(deck, s, 2).state;
  s = submit(deck, s, 9).state;
  let r = submit(deck, s, 6);
  assert.deepEqual(r.outcome, { type: 'cleared', id: 6, note: 'note6' });
  assert.equal(r.state.phase, 'cleanup');
  assert.equal(tilesLeft(deck, r.state), 2);
  r = submit(deck, r.state, 5);
  assert.deepEqual(r.outcome, { type: 'cleared', id: 5, note: 'note5' });
  assert.equal(r.state.phase, 'done');
  assert.equal(tilesLeft(deck, r.state), 0);
});

test('cleanup ignores a wrong or already cleared answer', () => {
  let s = submit(deck, newGame(deck), 2).state;
  s = submit(deck, s, 9).state;
  s = submit(deck, s, 5).state;
  const { state, outcome } = submit(deck, s, 5);
  assert.deepEqual(outcome, { type: 'nothing' });
  assert.equal(state.mistakes, 1);
});

test('submit does not mutate the previous state', () => {
  const s = newGame(deck);
  const before = JSON.stringify(s);
  submit(deck, s, 2);
  submit(deck, s, 5);
  assert.equal(JSON.stringify(s), before);
});
