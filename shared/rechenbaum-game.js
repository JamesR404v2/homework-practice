// Rechenbaum game. Part 1 ('order'): tap the operators of an expression in the order of operations
// (this builds the Rechenbaum), then type the result. Part 2 ('brackets'): set, remove and compare brackets.
// Pure functions over a JSON-serialisable state; every action returns { state, outcome }. No DOM.
//
// Question set: { id, title, order: [expr], brackets: [item], ranks: [[minShare, name], ...] }
//   item: { kind: 'target', expr, target } | { kind: 'round', expr } | { kind: 'remove', expr } | { kind: 'compare', left, right }
//       | { kind: 'expand', expr } | { kind: 'factor', expr }   (Verteilungsgesetz, see distributive.js)
//   parts: { order: { name, intro }, brackets: { name, intro, rules? } }   (texts for the screens)
import {
  tokenize, parse, evaluate, isNatural, blockReason, stripBrackets, orderValues, withBracket, withoutPair, bracketPairs,
} from './expression.js';
import { plan } from './distributive.js';

export const MAX_STARS = 3;

// Lives carry over between questions: a mistake costs one, each solved question gives one back (up to MAX_STARS).
// Runs saved before this rule have no `lives` and count as full.
export const livesOf = (state) => state.lives ?? MAX_STARS;

const freshQ = () => ({ done: [], step: 0, mistakes: 0, solved: false });

function shuffled(n, rng) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newRun(set, rng = Math.random) {
  return {
    part: 'intro', order1: shuffled(set.order.length, rng), order2: shuffled(set.brackets.length, rng),
    i: 0, q: freshQ(), lives: MAX_STARS, stars: [], streak: 0, bestStreak: 0,
  };
}

export const start = (state) => (state.part === 'intro' ? { ...state, part: 'order' } : state);
export const toPart2 = (state) => (state.part === 'break' ? { ...state, part: 'brackets', i: 0, q: freshQ() } : state);

const opCount = (expr) => tokenize(expr).filter((t) => t.t === 'op').length;

export function current(set, state) {
  const { part, i, q } = state;
  if (part === 'order') {
    const expr = set.order[state.order1[i]];
    const stage = q.solved ? 'solved' : q.done.length < opCount(expr) ? 'tap' : 'answer';
    return { part, kind: 'order', number: i + 1, count: state.order1.length, expr, stage, q };
  }
  if (part === 'brackets') {
    const item = set.brackets[state.order2[i]];
    return { part, kind: item.kind, number: i + 1, count: state.order2.length, item, stage: q.solved ? 'solved' : 'open', q };
  }
  return { part };
}

const ignored = (state) => ({ state, outcome: { type: 'ignored' } });
const withQ = (state, patch) => ({ ...state, q: { ...state.q, ...patch } });
const mistake = (state, outcome, patch = {}) => ({
  state: { ...withQ(state, { mistakes: state.q.mistakes + 1, ...patch }), lives: Math.max(0, livesOf(state) - 1) }, outcome,
});

function solved(state, extra) {
  const stars = livesOf(state);
  const streak = state.q.mistakes === 0 ? state.streak + 1 : 0;
  return {
    state: { ...withQ(state, { solved: true }), stars: [...state.stars, stars], streak, bestStreak: Math.max(state.bestStreak, streak) },
    outcome: { type: 'solved', stars, ...extra },
  };
}

// Part 1 ---------------------------------------------------------------------------------------------------

export function tapOp(set, state, at) {
  const c = current(set, state);
  if (c.kind !== 'order' || c.stage !== 'tap') return ignored(state);
  const reason = blockReason(parse(tokenize(c.expr)), state.q.done, at);
  if (reason === 'done' || reason === 'not-an-op') return ignored(state);
  if (reason !== 'ready') return mistake(state, { type: 'blocked', reason, at });
  const done = [...state.q.done, at];
  return { state: withQ(state, { done }), outcome: { type: 'step', step: done.length, complete: done.length === opCount(c.expr) } };
}

export function answer(set, state, n) {
  const c = current(set, state);
  if (c.kind !== 'order' || c.stage !== 'answer') return ignored(state);
  const tokens = tokenize(c.expr);
  const value = evaluate(parse(tokens));
  if (n === value) return solved(state, { value });
  const reason = n === evaluate(parse(stripBrackets(tokens))) ? 'ignored-brackets'
    : n === evaluate(parse(tokens, { precedence: false })) ? 'ignored-dot-before-dash'
      : orderValues(tokens).has(n) ? 'wrong-order' : 'miscalculated';
  return mistake(state, { type: 'wrong', reason });
}

// Part 2 ---------------------------------------------------------------------------------------------------

// Bracket around the numbers at positions a..b (0-based, either order). The last attempt is kept in q.placed,
// like q.removed and q.picked below, so a reloaded page can show it again.
export function placeBracket(set, state, a, b) {
  const c = current(set, state);
  if ((c.kind !== 'target' && c.kind !== 'round') || c.stage !== 'open') return ignored(state);
  const [from, to] = a < b ? [a, b] : [b, a];
  const tokens = tokenize(c.item.expr);
  if (from === to || from < 0 || to >= tokens.filter((t) => t.t === 'num').length) return ignored(state);
  state = withQ(state, { placed: [from, to] });
  const placed = withBracket(tokens, from, to);
  const root = parse(placed);
  const value = evaluate(root);
  const [o, cl] = bracketPairs(placed)[0];
  const inner = evaluate(parse(placed.slice(o + 1, cl)));
  if (c.kind === 'target') {
    if (!isNatural(root)) return mistake(state, { type: 'wrong', reason: 'negative', value });
    if (value !== c.item.target) return mistake(state, { type: 'wrong', reason: 'value', value });
    return solved(state, { value, inner });
  }
  if (to - from !== 1) return mistake(state, { type: 'wrong', reason: 'two-numbers' });
  if (inner % 10 !== 0) return mistake(state, { type: 'wrong', reason: 'not-round', inner });
  return solved(state, { value, inner });
}

// Remove bracket pair k (in order of the opening bracket); right when the result stays the same.
export function removePair(set, state, k) {
  const c = current(set, state);
  if (c.kind !== 'remove' || c.stage !== 'open') return ignored(state);
  const tokens = tokenize(c.item.expr);
  if (!(k >= 0 && k < bracketPairs(tokens).length)) return ignored(state);
  state = withQ(state, { removed: k });
  const original = evaluate(parse(tokens));
  const value = evaluate(parse(withoutPair(tokens, k)));
  return value === original ? solved(state, { value }) : mistake(state, { type: 'wrong', value, original });
}

export function compare(set, state, sym) {
  const c = current(set, state);
  if (c.kind !== 'compare' || c.stage !== 'open') return ignored(state);
  const left = evaluate(parse(tokenize(c.item.left)));
  const right = evaluate(parse(tokenize(c.item.right)));
  const truth = left < right ? '<' : left > right ? '>' : '=';
  state = withQ(state, { picked: sym });
  return sym === truth ? solved(state, { left, right }) : mistake(state, { type: 'wrong' });
}

// Verteilungsgesetz questions: one step at a time. `input` is an option index (choose), a token index (tap)
// or a number (fill).
export function stepAnswer(set, state, input) {
  const c = current(set, state);
  if ((c.kind !== 'expand' && c.kind !== 'factor') || c.stage !== 'open') return ignored(state);
  const { steps } = plan(c.item);
  const k = state.q.step ?? 0;
  const st = steps[k];
  if (st.type === 'choose' && !(input >= 0 && input < st.options.length)) return ignored(state);
  if (st.type === 'tap') {
    const tok = tokenize(c.item.expr)[input];
    if (tok?.t !== 'num') return ignored(state);
    if (!st.targets.includes(input)) return mistake(state, { type: 'wrong', step: k, value: tok.v });
  }
  if (st.type === 'choose' && input !== st.correct) return mistake(state, { type: 'wrong', step: k });
  if (st.type === 'fill' && input !== st.value) return mistake(state, { type: 'wrong', step: k });
  const next = withQ(state, { step: k + 1 });
  if (k + 1 === steps.length) return solved(next, { value: st.value });
  return { state: next, outcome: { type: 'step', step: k + 1 } };
}

// Flow ---------------------------------------------------------------------------------------------------

export function next(set, state) {
  if (current(set, state).stage !== 'solved') return ignored(state);
  const i = state.i + 1;
  const base = { ...state, i, q: freshQ(), lives: Math.min(MAX_STARS, livesOf(state) + 1) };
  if (state.part === 'order' && i === state.order1.length) return { state: { ...base, part: 'break', i: 0 }, outcome: { type: 'break' } };
  if (state.part === 'brackets' && i === state.order2.length) return { state: { ...base, part: 'done', i: 0 }, outcome: { type: 'done' } };
  return { state: base, outcome: { type: 'next' } };
}

export function summary(set, state) {
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const n1 = state.order1.length;
  const stars = sum(state.stars);
  const max = (n1 + state.order2.length) * MAX_STARS;
  const rank = set.ranks.find(([min]) => stars / max >= min)[1];
  return { stars, max, part1: sum(state.stars.slice(0, n1)), part2: sum(state.stars.slice(n1)), bestStreak: state.bestStreak, rank };
}
