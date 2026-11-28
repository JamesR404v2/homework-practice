// Pure geometry for the Rechenbaum SVG: one row of expression tiles, and the tree that grows under it
// one row per step (like the Rechenbäume in the school book). Units are SVG user units.

export const ROW_H = 44; // number tiles: y 2..42
const NUM_BOTTOM = 42;
const GAP = 6;
const TIGHT = 2; // gap next to a bracket
const TREE_TOP = ROW_H + 18; // y of the first step's bar
const STEP_H = 64;
export const BOX = { w: 46, h: 28, below: 20 }; // result box: top is `below` under the bar

function widthOf(t, opW) {
  if (t.t === 'num' || t.t === 'res') return Math.max(40, String(t.v).length * 13.5 + 14);
  if (t.t === 'op') return opW;
  if (t.t === 'eq') return 24;
  return 13; // ( )
}

// `extra` tokens (e.g. { t: 'eq' }, { t: 'res', v: 7 }) follow the expression and are only drawn.
// `opW` is the operator width: 34 for tappable blocks, less for plain signs.
export function rowLayout(tokens, extra = [], { opW = 34 } = {}) {
  const items = [];
  let x = 0;
  [...tokens, ...extra].forEach((t, i) => {
    if (i > 0) x += t.t === ')' || items[i - 1].t === '(' ? TIGHT : GAP;
    const w = widthOf(t, opW);
    items.push({ ...t, i, x, w, cx: x + w / 2 });
    x += w;
  });
  return { items, width: x, height: ROW_H };
}

// Tree nodes for the operators in `done` (token indices, in the order they were tapped).
// Each node: { at, op, step, cx, barY, boxY, from: [{x, y}, {x, y}], last }
export function treeLayout(root, row, done) {
  const byAt = new Map();
  (function collect(n) {
    if (n.kind !== 'op') return;
    byAt.set(n.at, n);
    collect(n.left);
    collect(n.right);
  })(root);
  const total = byAt.size;
  const placed = new Map();
  const anchor = (n) => (n.kind === 'num'
    ? { x: row.items[n.at].cx, y: NUM_BOTTOM }
    : { x: placed.get(n.at).cx, y: placed.get(n.at).boxY + BOX.h });
  const nodes = done.map((at, k) => {
    const n = byAt.get(at);
    const from = [anchor(n.left), anchor(n.right)];
    const barY = TREE_TOP + k * STEP_H;
    const node = { at, op: n.op, step: k + 1, cx: (from[0].x + from[1].x) / 2, barY, boxY: barY + BOX.below, from, last: k === total - 1 };
    placed.set(at, node);
    return node;
  });
  return { nodes, total, height: TREE_TOP + (total - 1) * STEP_H + BOX.below + BOX.h + 4 };
}
