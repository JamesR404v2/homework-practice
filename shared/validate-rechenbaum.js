// Checks a Rechenbaum question set. Returns a list of error strings (empty = valid).
import {
  tokenize, parse, evaluate, isNatural, stripBrackets, withBracket, withoutPair, bracketPairs, format, calc,
} from './expression.js';
import { shape } from './distributive.js';

function tryParse(src) {
  try {
    const tokens = tokenize(String(src ?? ''));
    return { tokens, root: parse(tokens) };
  } catch (e) {
    return { error: e.message };
  }
}

const nums = (tokens) => tokens.filter((t) => t.t === 'num').map((t) => t.v);
const hasBrackets = (tokens) => tokens.some((t) => t.t === '(');

const CHECKS = {
  target(item) {
    const p = tryParse(item.expr);
    if (p.error) return [p.error];
    if (hasBrackets(p.tokens)) return ['already has brackets'];
    if (!isNatural(p.root)) return ['negative intermediate result'];
    if (evaluate(p.root) === item.target) return ['target is already true without brackets'];
    const n = nums(p.tokens).length;
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const r = parse(withBracket(p.tokens, a, b));
        if (isNatural(r) && evaluate(r) === item.target) return [];
      }
    }
    return [`no bracket gives ${item.target}`];
  },
  round(item) {
    const p = tryParse(item.expr);
    if (p.error) return [p.error];
    if (hasBrackets(p.tokens)) return ['already has brackets'];
    if (p.tokens.some((t) => t.t === 'op' && t.v !== '+')) return ['only + allowed'];
    const ns = nums(p.tokens);
    return ns.some((x, k) => k > 0 && (ns[k - 1] + x) % 10 === 0) ? [] : ['no two neighbours make a full ten'];
  },
  remove(item) {
    const p = tryParse(item.expr);
    if (p.error) return [p.error];
    if (!isNatural(p.root)) return ['negative intermediate result'];
    const pairs = bracketPairs(p.tokens);
    if (pairs.length < 2) return ['needs at least two brackets to choose from'];
    const value = evaluate(p.root);
    const removable = pairs.filter((_, k) => evaluate(parse(withoutPair(p.tokens, k))) === value).length;
    return removable === 1 ? [] : [`exactly one bracket must be removable, found ${removable}`];
  },
  expand(item) {
    const p = tryParse(item.expr);
    if (p.error) return [p.error];
    const sh = shape(item.expr);
    if (sh?.kind !== 'expand') return ['needs the form (a + b) · c or (a − b) · c'];
    if (!isNatural(p.root)) return ['not natural numbers on the way'];
    if (sh.a % 10 !== 0 && sh.b % 10 !== 0) return ['one number in the bracket should be a full ten'];
    return [];
  },
  factor(item) {
    const p = tryParse(item.expr);
    if (p.error) return [p.error];
    const sh = shape(item.expr);
    if (sh?.kind !== 'factor') return ['needs the form a · c ± b · c, c · a ± c · b or a : c ± b : c'];
    if (!isNatural(p.root)) return ['not natural numbers on the way'];
    if (new Set([sh.a, sh.b, sh.c]).size !== 3) return ['the three numbers must differ, so the common one is clear'];
    if (calc(sh.op, sh.a, sh.b) % 10 !== 0) return ['the bracket should give a full ten'];
    return [];
  },
  compare(item) {
    const l = tryParse(item.left);
    const r = tryParse(item.right);
    if (l.error || r.error) return [l.error ?? r.error];
    if (!isNatural(l.root) || !isNatural(r.root)) return ['negative intermediate result'];
    if (format(l.tokens) === format(r.tokens)) return ['left and right are identical'];
    if (format(stripBrackets(l.tokens)) !== format(stripBrackets(r.tokens))) return ['both sides need the same numbers and signs'];
    if (hasBrackets(l.tokens) || !hasBrackets(r.tokens)) return ['needs the left side without brackets and the right side with them'];
    return [];
  },
};

export function validateSet(set) {
  const errors = [];
  const seen = new Set();
  (set.order ?? []).forEach((src, k) => {
    const label = `order ${k + 1} "${src}"`;
    const p = tryParse(src);
    if (p.error) return errors.push(`${label}: ${p.error}`);
    if (p.tokens.filter((t) => t.t === 'op').length < 2) errors.push(`${label}: needs at least 2 operators`);
    if (!isNatural(p.root)) errors.push(`${label}: negative intermediate result`);
    if (seen.has(format(p.tokens))) errors.push(`${label}: duplicate`);
    seen.add(format(p.tokens));
  });
  (set.brackets ?? []).forEach((item, k) => {
    const label = `brackets ${k + 1} (${item.kind})`;
    const check = CHECKS[item.kind];
    if (!check) return errors.push(`${label}: unknown kind`);
    for (const e of check(item)) errors.push(`${label}: ${e}`);
  });
  const named = (p) => typeof p?.name === 'string' && typeof p?.intro === 'string';
  if (!named(set.parts?.order) || !named(set.parts?.brackets)) errors.push('parts.order and parts.brackets need a name and an intro');
  const r = set.ranks;
  if (!Array.isArray(r) || r.length === 0 || r.at(-1)[0] !== 0 || r.some((x, i) => i > 0 && x[0] >= r[i - 1][0])) {
    errors.push('ranks must have falling thresholds ending at 0');
  }
  return errors;
}
