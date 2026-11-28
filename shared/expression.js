// Expressions with natural numbers, + and − and brackets: tokens, a parse tree, and the order-of-operations
// rules (brackets first, innermost first, otherwise left to right). Pure functions, no DOM.
//
// Token: { t: 'num', v } | { t: 'op', v: '+' | '-' } | { t: '(' } | { t: ')' }
// Node:  { kind: 'num', value, at } | { kind: 'op', op, left, right, at, bracketed?, open?, close? }
//        `at` is the token index of the number or operator; open/close are the bracket token indices.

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
    if (c === '+') tokens.push({ t: 'op', v: '+' });
    else if (c === '-' || c === '−') tokens.push({ t: 'op', v: '-' });
    else if (c === '(' || c === ')') tokens.push({ t: c });
    else throw new Error(`unexpected "${c}" in "${src}"`);
    i++;
  }
  return tokens;
}

export function parse(tokens) {
  let i = 0;
  function expr() {
    let left = factor();
    while (tokens[i]?.t === 'op') {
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

export function evaluate(node) {
  if (node.kind === 'num') return node.value;
  const l = evaluate(node.left);
  const r = evaluate(node.right);
  return node.op === '+' ? l + r : l - r;
}

// Every operator node in token order, with how many brackets enclose it.
function opsWithDepth(node, depth = 0, out = []) {
  if (node.kind !== 'op') return out;
  const d = depth + (node.bracketed ? 1 : 0);
  opsWithDepth(node.left, d, out);
  out.push({ node, depth: d });
  opsWithDepth(node.right, d, out);
  return out;
}

export function isNatural(root) {
  return opsWithDepth(root).every(({ node }) => evaluate(node) >= 0);
}

// Operators (token indices) that may be computed next, given the ones already `done`:
// both operands are ready, and no unfinished operator sits deeper inside brackets.
export function readyOps(root, done) {
  const open = opsWithDepth(root).filter(({ node }) => !done.includes(node.at));
  const deepest = Math.max(...open.map((o) => o.depth));
  const complete = (n) => n.kind === 'num' || done.includes(n.at);
  return open
    .filter(({ node, depth }) => depth === deepest && complete(node.left) && complete(node.right))
    .map(({ node }) => node.at);
}

// Why the operator at token index `at` may or may not be computed now.
export function blockReason(root, done, at) {
  const all = opsWithDepth(root);
  const me = all.find((o) => o.node.at === at);
  if (!me) return 'not-an-op';
  if (done.includes(at)) return 'done';
  if (all.some((o) => !done.includes(o.node.at) && o.depth > me.depth)) {
    return me.depth > 0 ? 'inner-bracket-first' : 'bracket-first';
  }
  return readyOps(root, done).includes(at) ? 'ready' : 'left-to-right';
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
        for (const x of vals(a, m)) for (const y of vals(m + 1, b)) out.add(ops[m] === '+' ? x + y : x - y);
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
  return tokens.map((t) => (t.t === 'num' ? String(t.v) : t.t === 'op' ? (t.v === '+' ? ' + ' : ' − ') : t.t)).join('');
}
