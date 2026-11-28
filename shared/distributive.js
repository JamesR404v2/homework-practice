// Verteilungsgesetz (distributive law) questions, as in the school book:
//   expand  (Ausmultiplizieren)        (30 + 4) · 6     = 30 · 6 + 4 · 6
//   factor  (Ausklammern), behind      14 · 7 + 16 · 7  = (14 + 16) · 7
//                          front       5 · 13 + 5 · 7   = 5 · (13 + 7)
//                          divide      84 : 7 + 56 : 7  = (84 + 56) : 7
// Pure: recognises the shape of a question and lays out the steps the player works through.
// Plan: { variant, c, steps, lines }   (c: the number that is multiplied out / factored out)
//   step: { type: 'choose', options, correct } | { type: 'tap', targets: [tokenIndex] } | { type: 'fill', hint, value }
//   line: { after: stepsDone, segs: [{ t: 'task' } | { t: 'text', v } | { t: 'mark', v } | { t: 'blank', step }] }
import { tokenize, parse, calc } from './expression.js';

const SIGN = { '+': '+', '-': '−', '*': '·', '/': ':' };
const isNum = (n) => n.kind === 'num';
const isPlusMinus = (op) => op === '+' || op === '-';
const product = (n) => n.kind === 'op' && !n.bracketed && (n.op === '*' || n.op === '/') && isNum(n.left) && isNum(n.right);

export function shape(src) {
  const root = parse(tokenize(src));
  const { left: l, right: r } = root;
  if (root.op === '*' && l.bracketed && isPlusMinus(l.op) && isNum(l.left) && isNum(l.right) && isNum(r)) {
    return { kind: 'expand', variant: 'expand', a: l.left.value, op: l.op, b: l.right.value, c: r.value };
  }
  if (!isPlusMinus(root.op) || root.bracketed || !product(l) || !product(r) || l.op !== r.op) return null;
  const behind = l.right.value === r.right.value;
  const front = l.op === '*' && l.left.value === r.left.value;
  if (behind === front) return null; // no common number, or ambiguous
  const base = { kind: 'factor', op: root.op, point: l.op };
  return behind
    ? { ...base, variant: l.op === '/' ? 'divide' : 'behind', a: l.left.value, b: r.left.value, c: l.right.value, common: [l.right.at, r.right.at] }
    : { ...base, variant: 'front', a: l.right.value, b: r.right.value, c: l.left.value, common: [l.left.at, r.left.at] };
}

const text = (v) => ({ t: 'text', v });
const mark = (v) => ({ t: 'mark', v: String(v) });
const blank = (step) => ({ t: 'blank', step });

export function plan(item) {
  const sh = shape(item.expr);
  if (!sh) throw new Error(`not a Verteilungsgesetz question: ${item.expr}`);
  const { a, b, c, op, variant } = sh;
  const o = SIGN[op];
  if (sh.kind === 'expand') {
    const ac = a * c;
    const bc = b * c;
    const right = `${a} · ${c} ${o} ${b} · ${c}`;
    const options = [right, `${a} ${o} ${b} · ${c}`, `${a} · ${c} ${o} ${b}`]; // the two typical slips
    const shift = (a + b + c) % 3; // the right option sits in a different place from question to question
    const order = [0, 1, 2].map((k) => (k + shift) % 3);
    return {
      variant,
      c,
      steps: [
        { type: 'choose', options: order.map((k) => options[k]), correct: order.indexOf(0) },
        { type: 'fill', hint: `${a} · ${c}`, value: ac },
        { type: 'fill', hint: `${b} · ${c}`, value: bc },
        { type: 'fill', hint: `${ac} ${o} ${bc}`, value: calc(op, ac, bc) },
      ],
      lines: [
        { after: 0, segs: [{ t: 'task' }] },
        { after: 1, segs: [text(`= ${right}`)] },
        { after: 1, segs: [text('= '), blank(1), text(` ${o} `), blank(2)] },
        { after: 3, segs: [text('= '), blank(3)] },
      ],
    };
  }
  const inner = calc(op, a, b);
  const p = SIGN[sh.point];
  const bracket = `(${a} ${o} ${b})`;
  const isFront = variant === 'front';
  return {
    variant,
    c,
    steps: [
      { type: 'tap', targets: sh.common },
      { type: 'fill', hint: `${a} ${o} ${b}`, value: inner },
      { type: 'fill', hint: isFront ? `${c} · ${inner}` : `${inner} ${p} ${c}`, value: isFront ? c * inner : calc(sh.point, inner, c) },
    ],
    lines: [
      { after: 0, segs: [{ t: 'task' }] },
      { after: 1, segs: isFront ? [text('= '), mark(c), text(` · ${bracket}`)] : [text(`= ${bracket} ${p} `), mark(c)] },
      { after: 1, segs: isFront ? [text('= '), mark(c), text(' · '), blank(1)] : [text('= '), blank(1), text(` ${p} `), mark(c)] },
      { after: 2, segs: [text('= '), blank(2)] },
    ],
  };
}
