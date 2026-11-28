import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tokenize, parse, evaluate, isNatural, readyOps, blockReason,
  stripBrackets, orderValues, withBracket, withoutPair, bracketPairs, format,
} from '../shared/expression.js';

const P = (s) => { const tokens = tokenize(s); return { tokens, root: parse(tokens) }; };
// Token index of the nth operator (0-based) in a token list.
const opAt = (tokens, nth) => tokens.flatMap((t, i) => (t.t === 'op' ? [i] : []))[nth];

test('tokenize reads numbers, plus, both minus signs and brackets', () => {
  assert.deepEqual(tokenize('70 − (5+8)'), [
    { t: 'num', v: 70 }, { t: 'op', v: '-' }, { t: '(' }, { t: 'num', v: 5 }, { t: 'op', v: '+' }, { t: 'num', v: 8 }, { t: ')' },
  ]);
});

test('tokenize rejects anything else', () => {
  assert.throws(() => tokenize('2 ^ 3'));
});

test('without brackets the expression is computed left to right', () => {
  const { root } = P('70 - 5 - 8');
  assert.equal(evaluate(root), 57);
  assert.equal(root.left.op, '-');
  assert.equal(root.right.value, 8);
});

test('brackets are computed first, also nested', () => {
  assert.equal(evaluate(P('70 - (5 + 8 + 15)').root), 42);
  assert.equal(evaluate(P('100 - (45 - (20 + 5))').root), 80);
  assert.equal(evaluate(P('(54 - 18) + 26').root), 62);
});

test('parse rejects malformed expressions', () => {
  for (const s of ['5 +', '(5 + 3', '5 + 3)', '(5) + 3', '5 3', '', '+ 5']) assert.throws(() => P(s), s);
});

test('isNatural is false when an intermediate result is negative', () => {
  assert.equal(isNatural(P('120 - 75 - 25 - 30').root), false);
  assert.equal(isNatural(P('120 - (75 - 25) - 30').root), true);
});

test('readyOps: without brackets only the leftmost operator', () => {
  const { tokens, root } = P('70 - 5 - 8 - 15');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 0)]);
  assert.deepEqual(readyOps(root, [opAt(tokens, 0)]), [opAt(tokens, 1)]);
});

test('readyOps: the bracket comes first, even when the part before it could be computed', () => {
  const { tokens, root } = P('16 + 54 - (23 - 13)');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 2)]);
  assert.deepEqual(readyOps(root, [opAt(tokens, 2)]), [opAt(tokens, 0)]);
});

test('readyOps: two separate brackets may be done in either order', () => {
  const { tokens, root } = P('(45 + 55) + (87 + 63) + 49');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 0), opAt(tokens, 2)]);
});

test('readyOps: the inner bracket first', () => {
  const { tokens, root } = P('100 - (45 - (20 + 5))');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 2)]);
});

test('blockReason names the rule that was broken', () => {
  const a = P('70 - (5 + 8 + 15)');
  assert.equal(blockReason(a.root, [], opAt(a.tokens, 0)), 'bracket-first');
  assert.equal(blockReason(a.root, [], opAt(a.tokens, 2)), 'left-to-right');
  assert.equal(blockReason(a.root, [], opAt(a.tokens, 1)), 'ready');
  assert.equal(blockReason(a.root, [opAt(a.tokens, 1)], opAt(a.tokens, 1)), 'done');
  assert.equal(blockReason(a.root, [], 0), 'not-an-op');
  const b = P('100 - (45 - (20 + 5))');
  assert.equal(blockReason(b.root, [], opAt(b.tokens, 1)), 'inner-bracket-first');
});

test('stripBrackets gives the value you get by ignoring the brackets', () => {
  assert.equal(evaluate(parse(stripBrackets(tokenize('37 - (19 + 11)')))), 29);
});

test('orderValues lists every result reachable by some order of operations', () => {
  assert.deepEqual([...orderValues(tokenize('90 - 35 + 12'))].sort((x, y) => x - y), [43, 67]);
});

test('withBracket puts a bracket around the numbers from..to (0-based)', () => {
  assert.equal(format(withBracket(tokenize('37 - 19 + 11'), 1, 2)), '37 − (19 + 11)');
  assert.equal(format(withBracket(tokenize('100 - 40 + 35 - 15'), 0, 1)), '(100 − 40) + 35 − 15');
});

test('bracketPairs and withoutPair find and remove a bracket pair', () => {
  const tokens = tokenize('74 + (12 + 88) - (30 + 5)');
  assert.deepEqual(bracketPairs(tokens), [[2, 6], [8, 12]]);
  assert.equal(format(withoutPair(tokens, 1)), '74 + (12 + 88) − 30 + 5');
  assert.equal(format(withoutPair(tokens, 0)), '74 + 12 + 88 − (30 + 5)');
});

// Punkt vor Strich ------------------------------------------------------------------------------------------

test('tokenize reads *, · and × as multiplication', () => {
  assert.deepEqual(tokenize('2*3·4×5').filter((t) => t.t === 'op').map((t) => t.v), ['*', '*', '*']);
});

test('multiplication binds tighter than + and −, brackets override it', () => {
  assert.equal(evaluate(P('2 + 3 * 4').root), 14);
  assert.equal(evaluate(P('(2 + 3) * 4').root), 20);
  assert.equal(evaluate(P('20 - 8 + 3 * 4').root), 24);
  assert.equal(evaluate(P('100 - (6 + 4) * 7').root), 30);
});

test('parse without precedence computes strictly left to right (the typical mistake)', () => {
  assert.equal(evaluate(parse(tokenize('2 + 3 * 4'), { precedence: false })), 20);
  assert.equal(evaluate(parse(tokenize('(2 + 3) * 4'), { precedence: false })), 20);
});

test('readyOps: multiplications first, even when the + or − before them could be computed', () => {
  const { tokens, root } = P('20 - 8 + 3 * 4');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 2)]);
  assert.deepEqual(readyOps(root, [opAt(tokens, 2)]), [opAt(tokens, 0)]);
});

test('readyOps: two separate multiplications may be done in either order', () => {
  const { tokens, root } = P('3 * 8 + 4 * 6');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 0), opAt(tokens, 2)]);
});

test('readyOps: Punkt vor Strich only counts inside the same bracket', () => {
  const { tokens, root } = P('(2 + 3) + (4 * 5)');
  assert.deepEqual(readyOps(root, []), [opAt(tokens, 0), opAt(tokens, 2)]);
});

test('blockReason: Punkt vor Strich, and several multiplications left to right', () => {
  const a = P('20 - 8 + 3 * 4');
  assert.equal(blockReason(a.root, [], opAt(a.tokens, 0)), 'dot-before-dash');
  const b = P('4 * 5 * 3 - 15');
  assert.equal(blockReason(b.root, [], opAt(b.tokens, 1)), 'left-to-right');
  assert.equal(blockReason(b.root, [], opAt(b.tokens, 2)), 'dot-before-dash');
});

test('orderValues and format handle multiplication', () => {
  assert.deepEqual([...orderValues(tokenize('2 + 3 * 4'))].sort((x, y) => x - y), [14, 20]);
  assert.equal(format(tokenize('(2+3)*4')), '(2 + 3) · 4');
});

// Division -------------------------------------------------------------------------------------------------

test('division is a point operation like multiplication', () => {
  assert.equal(evaluate(P('84 : 7 + 56 : 7').root), 20);
  assert.equal(evaluate(P('(84 + 56) : 7').root), 20);
  assert.equal(format(tokenize('84:7')), '84 : 7');
  const a = P('20 - 12 : 4');
  assert.equal(blockReason(a.root, [], opAt(a.tokens, 0)), 'dot-before-dash');
});

test('isNatural is false when a division does not come out even', () => {
  assert.equal(isNatural(P('7 : 2 + 1').root), false);
  assert.equal(isNatural(P('8 : 2 + 1').root), true);
});
