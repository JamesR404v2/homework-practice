import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSet } from '../shared/validate-rechenbaum.js';

const good = () => ({
  id: 'x',
  order: ['70 - 5 - 8', '47 - (25 + 12)'],
  brackets: [
    { kind: 'target', expr: '64 - 28 + 12', target: 24 },
    { kind: 'round', expr: '23 + 12 + 18' },
    { kind: 'remove', expr: '74 + (12 + 88) - (30 + 5)' },
    { kind: 'compare', left: '37 - 19 + 11', right: '37 - (19 + 11)' },
    { kind: 'expand', expr: '(30 + 4) * 6' },
    { kind: 'factor', expr: '14 * 7 + 16 * 7' },
  ],
  ranks: [[0.5, 'A'], [0, 'B']],
  parts: { order: { name: 'A', intro: 'a' }, brackets: { name: 'B', intro: 'b' } },
});

const errs = (patch) => { const s = good(); patch(s); return validateSet(s); };
const one = (patch, re) => {
  const e = errs(patch);
  assert.equal(e.length, 1, e.join('\n'));
  assert.match(e[0], re);
};

test('a well-formed set has no errors', () => {
  assert.deepEqual(validateSet(good()), []);
});

test('order: unparsable, too short, negative on the way, duplicate', () => {
  one((s) => { s.order[0] = '70 - (5'; }, /order 1/);
  one((s) => { s.order[0] = '70 - 5'; }, /at least 2/);
  one((s) => { s.order[0] = '20 - 30 + 50'; }, /negative/);
  one((s) => { s.order[1] = '70 - 5 - 8'; }, /duplicate/);
});

test('target: needs no brackets, must not already be true, must be reachable', () => {
  one((s) => { s.brackets[0].expr = '64 - (28 + 12)'; }, /already has brackets/);
  one((s) => { s.brackets[0].target = 48; }, /already true/);
  one((s) => { s.brackets[0].target = 25; }, /no bracket gives/);
});

test('round: only plus, and at least one pair of neighbours makes a full ten', () => {
  one((s) => { s.brackets[1].expr = '23 + 12 + 19'; }, /full ten/);
  one((s) => { s.brackets[1].expr = '23 + 18 - 12'; }, /only \+/);
});

test('remove: at least two brackets, exactly one may go', () => {
  one((s) => { s.brackets[2].expr = '74 + (12 + 88) + (30 + 5)'; }, /exactly one/);
  one((s) => { s.brackets[2].expr = '74 - (12 + 8) - (30 + 5)'; }, /exactly one/);
  one((s) => { s.brackets[2].expr = '74 + (12 + 88)'; }, /two brackets/);
});

test('compare: both sides have the same numbers and signs', () => {
  one((s) => { s.brackets[3].right = '37 - (19 + 12)'; }, /same numbers/);
  one((s) => { s.brackets[3].right = '37 - 19 + 11'; }, /identical/);
});

test('compare: the left side is without brackets and the right side has them (the screen labels them so)', () => {
  one((s) => { s.brackets[3] = { kind: 'compare', left: '37 - (19 + 11)', right: '37 - 19 + 11' }; }, /left side without brackets/);
});

test('expand: (a ± b) · c with a full ten in the bracket', () => {
  one((s) => { s.brackets[4].expr = '(30 + 4) * 6 + 1'; }, /form/);
  one((s) => { s.brackets[4].expr = '(31 + 4) * 6'; }, /full ten/);
});

test('factor: a recognisable shape, distinct numbers, whole numbers, a full ten in the bracket', () => {
  one((s) => { s.brackets[5].expr = '14 * 7 + 16 * 8'; }, /form/);
  one((s) => { s.brackets[5].expr = '85 : 7 + 55 : 7'; }, /natural/);
  one((s) => { s.brackets[5].expr = '14 * 7 + 17 * 7'; }, /full ten/);
  one((s) => { s.brackets[5].expr = '7 * 7 + 13 * 7'; }, /differ/);
});

test('part names and intros are required', () => {
  one((s) => { delete s.parts; }, /parts/);
});

test('unknown kinds and missing ranks are reported', () => {
  one((s) => { s.brackets[0].kind = 'guess'; }, /unknown kind/);
  one((s) => { s.ranks = [[0.5, 'A']]; }, /ranks/);
});
