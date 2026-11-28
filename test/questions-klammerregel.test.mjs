import { test } from 'node:test';
import assert from 'node:assert/strict';
import { set } from '../klammerregel/questions.js';
import { validateSet } from '../shared/validate-rechenbaum.js';
import { tokenize, parse, evaluate, readyOps } from '../shared/expression.js';
import {
  newRun, start, current, tapOp, answer, placeBracket, removePair, compare, stepAnswer, next, toPart2, summary,
} from '../shared/rechenbaum-game.js';
import { shape, plan } from '../shared/distributive.js';

test('question set is valid', () => {
  assert.deepEqual(validateSet(set), []);
});

test('25 order questions and 15 bracket questions', () => {
  assert.equal(set.order.length, 25);
  assert.equal(set.brackets.length, 15);
});

test('part 2 covers the four book exercises: Ausmultiplizieren and Ausklammern behind, in front and with division', () => {
  const variants = set.brackets.map((b) => shape(b.expr)?.variant);
  for (const v of ['expand', 'behind', 'front', 'divide']) {
    assert.ok(variants.filter((x) => x === v).length >= 3, v);
  }
});

test('some questions in both parts practise Punkt vor Strich', () => {
  const hasMul = (src) => tokenize(src).some((t) => t.v === '*');
  assert.ok(set.order.filter(hasMul).length >= 6);
  assert.ok(set.brackets.filter((b) => hasMul(b.expr ?? b.left)).length >= 4);
});

// Plays the current question perfectly using only the public engine.
function solve(state) {
  const c = current(set, state);
  if (c.part === 'order') {
    const root = parse(tokenize(c.expr));
    while (current(set, state).stage === 'tap') state = tapOp(set, state, readyOps(root, state.q.done)[0]).state;
    return answer(set, state, evaluate(root)).state;
  }
  if (c.kind === 'expand' || c.kind === 'factor') {
    for (const st of plan(c.item).steps) {
      state = stepAnswer(set, state, st.type === 'choose' ? st.correct : st.type === 'tap' ? st.targets[0] : st.value).state;
    }
    return state;
  }
  const n = tokenize(c.item.expr ?? c.item.left).filter((t) => t.t === 'num').length;
  if (c.kind === 'compare') {
    for (const sym of ['<', '=', '>']) {
      const r = compare(set, state, sym);
      if (r.outcome.type === 'solved') return r.state;
    }
  }
  if (c.kind === 'remove') {
    for (let k = 0; k < n; k++) {
      const r = removePair(set, state, k);
      if (r.outcome.type === 'solved') return r.state;
    }
  }
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const r = placeBracket(set, state, a, b);
      if (r.outcome.type === 'solved') return r.state;
    }
  }
  throw new Error(`no solution for ${JSON.stringify(c.item)}`);
}

test('a perfect run through a shuffled game earns every star', () => {
  let s = start(newRun(set, Math.random));
  while (s.part === 'order') s = next(set, solve(s)).state;
  assert.equal(s.part, 'break');
  s = toPart2(s);
  while (s.part === 'brackets') s = next(set, solve(s)).state;
  assert.equal(s.part, 'done');
  const sum = summary(set, s);
  assert.equal(sum.stars, sum.max);
  assert.equal(sum.bestStreak, 40);
});
