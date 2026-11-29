import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newRun, start, current, tapOp, answer, placeBracket, removePair, compare, stepAnswer, next, toPart2, summary, livesOf,
} from '../shared/rechenbaum-game.js';
import { tokenize } from '../shared/expression.js';

const set = {
  id: 'test',
  order: ['70 - 5 - 8', '47 - (25 + 12)'],
  brackets: [
    { kind: 'target', expr: '64 - 28 + 12', target: 24 },
    { kind: 'round', expr: '23 + 12 + 18' },
    { kind: 'remove', expr: '74 + (12 + 88) - (30 + 5)' },
    { kind: 'compare', left: '37 - 19 + 11', right: '37 - (19 + 11)' },
  ],
  ranks: [[0.9, 'Profi'], [0, 'Lehrling']],
  parts: { order: { name: 'A', intro: 'a' }, brackets: { name: 'B', intro: 'b' } },
};

const opAt = (expr, nth) => tokenize(expr).flatMap((t, i) => (t.t === 'op' ? [i] : []))[nth];
const keep = () => 0.999; // Fisher-Yates with this rng keeps the original order
// A started run whose questions come in the order of the set.
const begun = () => start(newRun(set, keep));
const atPart2 = () => ({ ...begun(), part: 'brackets' });
const goto = (state, i) => ({ ...state, i });

test('newRun starts at the intro with every question exactly once', () => {
  const s = newRun(set, Math.random);
  assert.equal(s.part, 'intro');
  assert.deepEqual([...s.order1].sort(), [0, 1]);
  assert.deepEqual([...s.order2].sort(), [0, 1, 2, 3]);
});

test('newRun shuffles: a different random source gives a different order', () => {
  assert.notDeepEqual(newRun(set, keep).order2, newRun(set, () => 0).order2);
});

test('start moves to part 1 at the first question in the tap stage', () => {
  const c = current(set, begun());
  assert.equal(c.part, 'order');
  assert.equal(c.number, 1);
  assert.equal(c.count, 2);
  assert.equal(c.expr, '70 - 5 - 8');
  assert.equal(c.stage, 'tap');
});

test('tapping operators in the right order completes the tree and asks for the result', () => {
  let r = tapOp(set, begun(), opAt('70 - 5 - 8', 0));
  assert.deepEqual(r.outcome, { type: 'step', step: 1, complete: false });
  r = tapOp(set, r.state, opAt('70 - 5 - 8', 1));
  assert.deepEqual(r.outcome, { type: 'step', step: 2, complete: true });
  assert.equal(current(set, r.state).stage, 'answer');
});

test('a tap in the wrong order is blocked with the reason and costs a mistake', () => {
  const s = goto(begun(), 1); // 47 - (25 + 12)
  const r = tapOp(set, s, opAt('47 - (25 + 12)', 0));
  assert.deepEqual(r.outcome, { type: 'blocked', reason: 'bracket-first', at: opAt('47 - (25 + 12)', 0) });
  assert.equal(r.state.q.mistakes, 1);
  assert.deepEqual(r.state.q.done, []);
});

test('tapping a finished operator or a number is ignored and free', () => {
  const s = tapOp(set, begun(), opAt('70 - 5 - 8', 0)).state;
  assert.equal(tapOp(set, s, opAt('70 - 5 - 8', 0)).outcome.type, 'ignored');
  assert.equal(tapOp(set, s, 0).outcome.type, 'ignored');
  assert.equal(tapOp(set, s, 0).state.q.mistakes, 0);
});

const tapped = (i) => {
  let s = goto(begun(), i);
  const expr = set.order[i];
  const n = tokenize(expr).filter((t) => t.t === 'op').length;
  // For these two questions the leftmost-ready order is: 70-5-8 → ops 0,1; 47-(25+12) → ops 1,0.
  const seq = i === 0 ? [0, 1] : [1, 0];
  for (let k = 0; k < n; k++) s = tapOp(set, s, opAt(expr, seq[k])).state;
  return s;
};

test('a wrong result names the typical mistake', () => {
  const s = tapped(1); // 47 - (25 + 12) = 10; ignoring the bracket gives 34
  assert.deepEqual(answer(set, s, 34).outcome, { type: 'wrong', reason: 'ignored-brackets' });
  assert.deepEqual(answer(set, s, 11).outcome, { type: 'wrong', reason: 'miscalculated' });
  const t = tapped(0); // 70 - 5 - 8 = 57; 70 - (5 - 8) = 73
  assert.deepEqual(answer(set, t, 73).outcome, { type: 'wrong', reason: 'wrong-order' });
});

test('the right result solves the question with 3 stars minus mistakes, and builds the streak', () => {
  let r = answer(set, tapped(0), 57);
  assert.deepEqual(r.outcome, { type: 'solved', stars: 3, value: 57 });
  assert.equal(r.state.streak, 1);
  const s = answer(set, r.state, 1).state; // already solved: ignored
  assert.equal(s.q.mistakes, 0);

  r = answer(set, answer(set, tapped(1), 34).state, 10);
  assert.equal(r.outcome.stars, 2);
  assert.equal(r.state.streak, 0);
});

test('stars never go below zero', () => {
  let s = tapped(1);
  for (let k = 0; k < 5; k++) s = answer(set, s, 1).state;
  assert.equal(answer(set, s, 10).outcome.stars, 0);
});

test('next only works on a solved question; after part 1 comes the break, then part 2', () => {
  assert.equal(next(set, begun()).outcome.type, 'ignored');
  let s = next(set, answer(set, tapped(0), 57).state).state;
  assert.equal(current(set, s).number, 2);
  assert.equal(current(set, s).stage, 'tap');
  s = next(set, answer(set, tapped(1), 10).state).state;
  assert.equal(s.part, 'break');
  s = toPart2(s);
  assert.equal(s.part, 'brackets');
  assert.equal(current(set, s).kind, 'target');
});

test('target: a bracket that gives another value says which value', () => {
  const s = atPart2(); // 64 - 28 + 12 = 24 wanted
  assert.deepEqual(placeBracket(set, s, 0, 1).outcome, { type: 'wrong', reason: 'value', value: 48 });
  assert.equal(placeBracket(set, s, 0, 1).state.q.mistakes, 1);
  assert.deepEqual(placeBracket(set, s, 1, 2).outcome, { type: 'solved', stars: 3, value: 24, inner: 40 });
  assert.equal(placeBracket(set, s, 1, 1).outcome.type, 'ignored');
});

test('target: a bracket that needs a negative intermediate result is refused as such', () => {
  const s = { ...atPart2(), part: 'brackets' };
  const custom = { ...set, brackets: [{ kind: 'target', expr: '10 - 20 + 30', target: 0 }] };
  assert.deepEqual(placeBracket(custom, s, 1, 2).outcome, { type: 'wrong', reason: 'negative', value: -40 });
});

test('round: exactly two neighbours that make a full ten', () => {
  const s = goto(atPart2(), 1); // 23 + 12 + 18
  assert.deepEqual(placeBracket(set, s, 0, 1).outcome, { type: 'wrong', reason: 'not-round', inner: 35 });
  assert.deepEqual(placeBracket(set, s, 0, 2).outcome, { type: 'wrong', reason: 'two-numbers' });
  assert.deepEqual(placeBracket(set, s, 2, 1).outcome, { type: 'solved', stars: 3, value: 53, inner: 30 });
});

test('remove: only the bracket that keeps the result may go', () => {
  const s = goto(atPart2(), 2); // 74 + (12 + 88) - (30 + 5) = 139
  assert.deepEqual(removePair(set, s, 1).outcome, { type: 'wrong', value: 149, original: 139 });
  assert.deepEqual(removePair(set, s, 0).outcome, { type: 'solved', stars: 3, value: 139 });
});

test('compare: <, = or > between the two sides', () => {
  const s = goto(atPart2(), 3); // 29 > 7
  assert.deepEqual(compare(set, s, '<').outcome, { type: 'wrong' });
  assert.deepEqual(compare(set, s, '>').outcome, { type: 'solved', stars: 3, left: 29, right: 7 });
});

test('part 2 actions do nothing on the wrong kind of question', () => {
  const s = atPart2(); // target question
  assert.equal(removePair(set, s, 0).outcome.type, 'ignored');
  assert.equal(compare(set, s, '=').outcome.type, 'ignored');
  assert.equal(tapOp(set, s, 1).outcome.type, 'ignored');
});

test('the last part 2 question ends the run; summary adds the stars and picks a rank', () => {
  let s = goto(atPart2(), 3);
  s = { ...s, stars: [3, 3, 3, 1, 3] };
  s = next(set, compare(set, s, '>').state).state;
  assert.equal(s.part, 'done');
  assert.deepEqual(summary(set, s), { stars: 16, max: 18, part1: 6, part2: 10, bestStreak: 1, rank: 'Lehrling' });
});

test('state survives a JSON round trip and actions never mutate it', () => {
  const s = tapped(1);
  const before = JSON.stringify(s);
  answer(set, s, 34);
  answer(set, s, 10);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(JSON.parse(before), s);
});

test('part 2 remembers the last attempt so a reloaded page can show it', () => {
  assert.deepEqual(placeBracket(set, atPart2(), 2, 1).state.q.placed, [1, 2]);
  assert.equal(removePair(set, goto(atPart2(), 2), 0).state.q.removed, 0);
  assert.equal(compare(set, goto(atPart2(), 3), '<').state.q.picked, '<');
});

test('a multiplication question: Punkt vor Strich when tapping, and the left-to-right mistake when answering', () => {
  const mul = { ...set, order: ['20 + 3 * 5'] };
  const s = start(newRun(mul, keep));
  const blocked = tapOp(mul, s, opAt('20 + 3 * 5', 0));
  assert.deepEqual(blocked.outcome, { type: 'blocked', reason: 'dot-before-dash', at: opAt('20 + 3 * 5', 0) });
  let t = tapOp(mul, s, opAt('20 + 3 * 5', 1)).state;
  t = tapOp(mul, t, opAt('20 + 3 * 5', 0)).state;
  assert.deepEqual(answer(mul, t, 115).outcome, { type: 'wrong', reason: 'ignored-dot-before-dash' });
  assert.deepEqual(answer(mul, t, 35).outcome, { type: 'solved', stars: 3, value: 35 });
});

// Verteilungsgesetz questions -------------------------------------------------------------------------------

const dist = { ...set, brackets: [{ kind: 'expand', expr: '(30 + 4) * 6' }, { kind: 'factor', expr: '14 * 7 + 16 * 7' }] };
const distAt = (i) => ({ ...start(newRun(dist, keep)), part: 'brackets', i });

test('Ausmultiplizieren: choose the expansion, fill the products and the sum; every slip costs a heart', () => {
  let r = stepAnswer(dist, distAt(0), 1); // options rotate per question; find the wrong one
  const correct = [0, 1, 2].find((k) => stepAnswer(dist, distAt(0), k).outcome.type === 'step');
  const wrong = [0, 1, 2].find((k) => k !== correct);
  r = stepAnswer(dist, distAt(0), wrong);
  assert.deepEqual(r.outcome, { type: 'wrong', step: 0 });
  r = stepAnswer(dist, r.state, correct);
  assert.deepEqual(r.outcome, { type: 'step', step: 1 });
  r = stepAnswer(dist, r.state, 180);
  r = stepAnswer(dist, r.state, 23);
  assert.deepEqual(r.outcome, { type: 'wrong', step: 2 });
  r = stepAnswer(dist, stepAnswer(dist, r.state, 24).state, 204);
  assert.deepEqual(r.outcome, { type: 'solved', stars: 1, value: 204 });
});

test('Ausklammern: tapping a number that is not in both parts is a slip, tapping a sign does nothing', () => {
  const s = distAt(1);
  assert.deepEqual(stepAnswer(dist, s, 0).outcome, { type: 'wrong', step: 0, value: 14 });
  assert.equal(stepAnswer(dist, s, 1).outcome.type, 'ignored');
  let r = stepAnswer(dist, s, 6);
  assert.deepEqual(r.outcome, { type: 'step', step: 1 });
  r = stepAnswer(dist, stepAnswer(dist, r.state, 30).state, 210);
  assert.deepEqual(r.outcome, { type: 'solved', stars: 3, value: 210 });
  assert.equal(stepAnswer(dist, r.state, 210).outcome.type, 'ignored');
});

test('stepAnswer does nothing on other kinds of questions', () => {
  assert.equal(stepAnswer(set, atPart2(), 0).outcome.type, 'ignored');
});

test('lives carry over: a mistake costs one, each solved question gives one back, never above 3', () => {
  let s = tapped(0);
  assert.equal(livesOf(s), 3);
  s = answer(set, s, 1).state; // wrong
  s = answer(set, s, 1).state; // wrong
  assert.equal(livesOf(s), 1);
  const r = answer(set, s, 57);
  assert.equal(r.outcome.stars, 1); // coins = hearts left when solved
  s = next(set, r.state).state;
  assert.equal(livesOf(s), 2); // +1 for the correct answer, not back to 3
  assert.equal(livesOf(next(set, answer(set, tapped(0), 57).state).state), 3); // capped
});

test('lives never go below zero and a run saved without lives counts as full', () => {
  let s = tapped(1);
  for (let k = 0; k < 5; k++) s = answer(set, s, 1).state;
  assert.equal(livesOf(s), 0);
  const { lives, ...old } = begun();
  assert.equal(livesOf(old), 3);
});
