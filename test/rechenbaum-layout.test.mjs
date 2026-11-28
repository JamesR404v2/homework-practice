import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, parse, readyOps } from '../shared/expression.js';
import { rowLayout, treeLayout } from '../shared/rechenbaum-layout.js';

test('row items sit left to right without overlapping', () => {
  const row = rowLayout(tokenize('100 - (45 - (20 + 5))'));
  assert.equal(row.items.length, 11);
  for (let i = 1; i < row.items.length; i++) {
    assert.ok(row.items[i].x >= row.items[i - 1].x + row.items[i - 1].w, `item ${i}`);
  }
  assert.ok(row.width >= row.items.at(-1).x + row.items.at(-1).w);
});

test('extra trailing items (like "= 7") are laid out after the expression', () => {
  const row = rowLayout(tokenize('37 - 19 + 11'), [{ t: 'eq' }, { t: 'res', v: 7 }]);
  assert.equal(row.items.length, 7);
  assert.equal(row.items.at(-1).t, 'res');
});

test('each tree node hangs between its two children, one row per step', () => {
  const tokens = tokenize('70 - (5 + 8 + 15)');
  const root = parse(tokens);
  const done = [];
  while (done.length < 3) done.push(readyOps(root, done)[0]);
  const row = rowLayout(tokens);
  const tree = treeLayout(root, row, done);
  assert.deepEqual(tree.nodes.map((n) => n.at), done);
  for (const n of tree.nodes) {
    assert.ok(n.cx > Math.min(n.from[0].x, n.from[1].x) && n.cx < Math.max(n.from[0].x, n.from[1].x));
  }
  for (let k = 1; k < tree.nodes.length; k++) assert.ok(tree.nodes[k].barY > tree.nodes[k - 1].barY);
});

test('the tree reserves room for every step from the start, so it never jumps', () => {
  const tokens = tokenize('70 - (5 + 8 + 15)');
  const root = parse(tokens);
  const row = rowLayout(tokens);
  assert.equal(treeLayout(root, row, []).height, treeLayout(root, row, readyOps(root, [])).height);
});
