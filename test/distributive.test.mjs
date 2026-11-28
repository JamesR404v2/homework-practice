import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape, plan } from '../shared/distributive.js';

test('shape recognises Ausmultiplizieren: (a ± b) · c', () => {
  const s = shape('(30 + 4) * 6');
  assert.equal(s.kind, 'expand');
  assert.deepEqual([s.a, s.op, s.b, s.c], [30, '+', 4, 6]);
});

test('shape recognises the three kinds of Ausklammern', () => {
  const behind = shape('14 * 7 + 16 * 7');
  assert.deepEqual([behind.kind, behind.variant, behind.a, behind.b, behind.c], ['factor', 'behind', 14, 16, 7]);
  assert.deepEqual(behind.common, [2, 6]); // token indices of both 7s
  const front = shape('5 * 13 + 5 * 7');
  assert.deepEqual([front.variant, front.a, front.b, front.c], ['front', 13, 7, 5]);
  assert.deepEqual(front.common, [0, 4]);
  const divide = shape('84 : 7 - 56 : 7');
  assert.deepEqual([divide.variant, divide.op, divide.a, divide.b, divide.c], ['divide', '-', 84, 56, 7]);
});

test('shape rejects everything else, including a divisor in front', () => {
  for (const src of ['7 : 84 + 7 : 56', '5 * 13 + 6 * 7', '(30 + 4) * 6 + 1', '14 * 7 + 16 : 7', '5 * 5 + 5 * 5']) {
    assert.equal(shape(src), null, src);
  }
});

test('plan for Ausmultiplizieren: pick the right expansion, then three numbers', () => {
  const p = plan({ kind: 'expand', expr: '(30 + 4) * 6' });
  const [choose, ...fills] = p.steps;
  assert.equal(choose.type, 'choose');
  assert.equal(choose.options[choose.correct], '30 · 6 + 4 · 6');
  assert.deepEqual([...choose.options].sort(), ['30 + 4 · 6', '30 · 6 + 4', '30 · 6 + 4 · 6']);
  assert.deepEqual(fills.map((f) => [f.hint, f.value]), [['30 · 6', 180], ['4 · 6', 24], ['180 + 24', 204]]);
});

test('plan for Ausklammern: tap the common number, then the bracket, then the result', () => {
  const p = plan({ kind: 'factor', expr: '14 * 7 + 16 * 7' });
  assert.deepEqual(p.steps.map((s) => s.type), ['tap', 'fill', 'fill']);
  assert.deepEqual(p.steps[0].targets, [2, 6]);
  assert.deepEqual(p.steps.slice(1).map((f) => [f.hint, f.value]), [['14 + 16', 30], ['30 · 7', 210]]);
  const text = (line) => line.segs.map((g) => (g.t === 'blank' ? '_' : g.v ?? '')).join('');
  assert.equal(text(p.lines[1]), '= (14 + 16) · 7');
  assert.equal(text(p.lines[2]), '= _ · 7');
});

test('plan puts the common number in front of the bracket when it stands in front', () => {
  const p = plan({ kind: 'factor', expr: '5 * 13 + 5 * 7' });
  const text = (line) => line.segs.map((g) => (g.t === 'blank' ? '_' : g.v ?? '')).join('');
  assert.equal(text(p.lines[1]), '= 5 · (13 + 7)');
  assert.deepEqual(p.steps.slice(1).map((f) => [f.hint, f.value]), [['13 + 7', 20], ['5 · 20', 100]]);
});

test('plan for division keeps the divisor behind the bracket', () => {
  const p = plan({ kind: 'factor', expr: '84 : 7 + 56 : 7' });
  const text = (line) => line.segs.map((g) => (g.t === 'blank' ? '_' : g.v ?? '')).join('');
  assert.equal(text(p.lines[1]), '= (84 + 56) : 7');
  assert.deepEqual(p.steps.slice(1).map((f) => [f.hint, f.value]), [['84 + 56', 140], ['140 : 7', 20]]);
});

test('lines appear as the steps are done', () => {
  const p = plan({ kind: 'factor', expr: '14 * 7 + 16 * 7' });
  assert.deepEqual(p.lines.map((l) => l.after), [0, 1, 1, 2]);
});
