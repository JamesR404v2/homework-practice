// Expressions with natural numbers, +, −, ·, : and brackets: tokens, a parse tree, and the order of operations
// (brackets first, innermost first; then Punkt vor Strich; operations of the same kind left to right).
// Pure functions, no DOM.
//
// Token: { t: 'num', v } | { t: 'op', v: '+' | '-' | '*' | '/' } | { t: '(' } | { t: ')' }
// Node:  { kind: 'num', value, at } | { kind: 'op', op, left, right, at, bracketed?, open?, close? }
//        `at` is the token index of the number or operator; open/close are the bracket token indices.

const OPS = { '+': '+', '-': '-', '−': '-', '*': '*', '·': '*', '×': '*', ':': '/', '/': '/' };
const isPoint = (op) => op === '*' || op === '/';

export function tokenize(src) {
  const tokens = [];
  for (let i = 0; i < src.length;) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/\d/.test(c)) {
      let j = i;
      while (/\d/.test(src[j] ?? '')) j++;
      tokens.push({ t: 'num', v: Number(src.slice(i, j)) });
      i = j;
      continue;
    }
    if (OPS[c]) tokens.push({ t: 'op', v: OPS[c] });
    else if (c === '(' || c === ')') tokens.push({ t: c });
    else throw new Error(`unexpected "${c}" in "${src}"`);
    i++;
  }
  return tokens;
}

// With `precedence: false` every operation has the same rank: the "strictly left to right" mistake.
export function parse(tokens, { precedence = true } = {}) {
  let i = 0;
  const operand = () => (precedence ? term() : factor());
  function expr() { // + and − (and · : without precedence)
    let left = operand();
    while (tokens[i]?.t === 'op') {
      const at = i++;
      left = { kind: 'op', op: tokens[at].v, left, right: operand(), at };
    }
    return left;
  }
  function term() { // · and :
    let left = factor();
    while (tokens[i]?.t === 'op' && isPoint(tokens[i].v)) {
      const at = i++;
      left = { kind: 'op', op: tokens[at].v, left, right: factor(), at };
    }
    return left;
  }
  function factor() {
    const tok = tokens[i];
    if (tok?.t === 'num') return { kind: 'num', value: tok.v, at: i++ };
    if (tok?.t === '(') {
      const open = i++;
      const inner = expr();
      if (tokens[i]?.t !== ')') throw new Error(`missing ")" for the bracket at token ${open}`);
      if (inner.kind !== 'op') throw new Error('bracket around a single number');
      return { ...inner, bracketed: true, open, close: i++ };
    }
    throw new Error(`expected a number at token ${i}`);
  }
  const root = expr();
  if (i !== tokens.length) throw new Error(`unexpected token at ${i}`);
  return root;
}

export const calc = (op, l, r) => (op === '+' ? l + r : op === '-' ? l - r : op === '*' ? l * r : l / r);

export function evaluate(node) {
  if (node.kind === 'num') return node.value;
  return calc(node.op, evaluate(node.left), evaluate(node.right));
}

// Every operator node in token order, with how many brackets enclose it and which bracket it sits in
// (the opening token index of the innermost bracket, -1 for none).
function opsWithDepth(node, depth = 0, group = -1, out = []) {
  if (node.kind !== 'op') return out;
  const d = depth + (node.bracketed ? 1 : 0);
  const g = node.bracketed ? node.open : group;
  opsWithDepth(node.left, d, g, out);
  out.push({ node, depth: d, group: g });
  opsWithDepth(node.right, d, g, out);
  return out;
}

// Every intermediate result is a natural number: never negative, every division comes out even.
export function isNatural(root) {
  return opsWithDepth(root).every(({ node }) => Number.isInteger(evaluate(node)) && evaluate(node) >= 0);
}

// Why operator `me` may or may not be computed now, given the operators already `done`:
// no unfinished operator deeper inside brackets; no unfinished · or : in the same bracket before a + or −;
// both operands ready (otherwise an operation of the same kind further left comes first).
function reasonFor(all, done, me) {
  if (done.includes(me.node.at)) return 'done';
  const open = all.filter((o) => !done.includes(o.node.at));
  if (open.some((o) => o.depth > me.depth)) return me.depth > 0 ? 'inner-bracket-first' : 'bracket-first';
  if (!isPoint(me.node.op) && open.some((o) => isPoint(o.node.op) && o.group === me.group)) return 'dot-before-dash';
  const complete = (n) => n.kind === 'num' || done.includes(n.at);
  return complete(me.node.left) && complete(me.node.right) ? 'ready' : 'left-to-right';
}

// Operators (token indices) that may be computed next.
export function readyOps(root, done) {
  const all = opsWithDepth(root);
  return all.filter((o) => reasonFor(all, done, o) === 'ready').map((o) => o.node.at);
}

// Why the operator at token index `at` may or may not be computed now.
export function blockReason(root, done, at) {
  const all = opsWithDepth(root);
  const me = all.find((o) => o.node.at === at);
  return me ? reasonFor(all, done, me) : 'not-an-op';
}

export function stripBrackets(tokens) {
  return tokens.filter((t) => t.t === 'num' || t.t === 'op');
}

// Every result reachable by computing the (bracket-free) sequence in some order.
export function orderValues(tokens) {
  const flat = stripBrackets(tokens);
  const nums = flat.filter((t) => t.t === 'num').map((t) => t.v);
  const ops = flat.filter((t) => t.t === 'op').map((t) => t.v);
  const memo = new Map();
  const vals = (a, b) => {
    if (a === b) return new Set([nums[a]]);
    const key = `${a},${b}`;
    if (!memo.has(key)) {
      const out = new Set();
      for (let m = a; m < b; m++) {
        for (const x of vals(a, m)) for (const y of vals(m + 1, b)) out.add(calc(ops[m], x, y));
      }
      memo.set(key, out);
    }
    return memo.get(key);
  };
  return vals(0, nums.length - 1);
}

// The bracket-free expression with one bracket around the numbers from..to (0-based number positions).
export function withBracket(tokens, from, to) {
  const out = [];
  let n = -1;
  for (const t of stripBrackets(tokens)) {
    if (t.t === 'num') {
      n++;
      if (n === from) out.push({ t: '(' });
      out.push(t);
      if (n === to) out.push({ t: ')' });
    } else out.push(t);
  }
  return out;
}

// [openIndex, closeIndex] for every bracket pair, in order of the opening bracket.
export function bracketPairs(tokens) {
  const pairs = [];
  const stack = [];
  tokens.forEach((t, i) => {
    if (t.t === '(') { stack.push(pairs.length); pairs.push([i, -1]); }
    if (t.t === ')') pairs[stack.pop()][1] = i;
  });
  return pairs;
}

export function withoutPair(tokens, k) {
  const [o, c] = bracketPairs(tokens)[k];
  return tokens.filter((_, i) => i !== o && i !== c);
}

export function format(tokens) {
  const sign = { '+': ' + ', '-': ' − ', '*': ' · ', '/': ' : ' };
  return tokens.map((t) => (t.t === 'num' ? String(t.v) : t.t === 'op' ? sign[t.v] : t.t)).join('');
}
