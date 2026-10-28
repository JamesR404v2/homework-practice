import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDeck } from '../shared/validate-deck.js';

const good = () => ({
  start: 1,
  cards: {
    1: { kind: 'question', text: 'q1', expr: '2', answer: 2, traps: [5] },
    2: { kind: 'question', text: 'q2', expr: '4+5', answer: 9 },
    5: { kind: 'trap', note: 'n' },
    9: { kind: 'finale', text: 'f', cleanup: [{ text: 'c', expr: '2+3', answer: 5 }] },
  },
});

test('a well-formed deck has no errors', () => {
  assert.deepEqual(validateDeck(good()), []);
});

test('flags an answer that does not match its expression', () => {
  const d = good(); d.cards[2].expr = '4+4';
  assert.match(validateDeck(d).join('\n'), /card 2.*expr/);
});

test('flags an answer pointing at a missing card', () => {
  const d = good(); d.cards[2].answer = 7; d.cards[2].expr = '7';
  assert.match(validateDeck(d).join('\n'), /card 2.*missing/);
});

test('flags a question card the route never reaches', () => {
  const d = good(); d.cards[3] = { kind: 'question', text: 'x', expr: '9', answer: 9 };
  assert.match(validateDeck(d).join('\n'), /card 3.*not on the route/);
});

test('flags a route loop', () => {
  const d = good(); d.cards[2].answer = 1; d.cards[2].expr = '1';
  assert.match(validateDeck(d).join('\n'), /loop/);
});

test('flags a trap that no cleanup question clears', () => {
  const d = good(); d.cards[7] = { kind: 'trap', note: 'n' }; d.cards[1].traps = [5, 7];
  assert.match(validateDeck(d).join('\n'), /trap 7.*cleanup/);
});

test('flags a cleanup question that targets a non-trap card', () => {
  const d = good(); d.cards[9].cleanup[0].answer = 2; d.cards[9].cleanup[0].expr = '2';
  assert.match(validateDeck(d).join('\n'), /cleanup.*2.*not a trap/);
});

test('flags a trap shared by two questions or equal to the correct answer', () => {
  const d = good(); d.cards[2].traps = [5];
  assert.match(validateDeck(d).join('\n'), /trap 5.*more than one/);
  const e = good(); e.cards[1].traps = [2];
  assert.match(validateDeck(e).join('\n'), /card 1.*trap 2/);
});

test('flags an unsafe expression', () => {
  const d = good(); d.cards[1].expr = 'process.exit()';
  assert.match(validateDeck(d).join('\n'), /card 1.*unsafe/);
});

test('flags a trap whose expr does not equal its card number', () => {
  const d = good(); d.cards[5].expr = '2+2';
  assert.match(validateDeck(d).join('\n'), /trap 5.*expr/);
});
