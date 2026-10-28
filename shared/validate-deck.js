// Structural + arithmetic check of a card-chain deck. Returns a list of error strings.

const SAFE_EXPR = /^[0-9+\-*/() .]+$/;

function evalExpr(expr) {
  if (!SAFE_EXPR.test(expr)) return { unsafe: true };
  return { value: Function(`"use strict"; return (${expr});`)() };
}

export function validateDeck(deck) {
  const errors = [];
  const cards = deck.cards;
  const ids = Object.keys(cards).map(Number);
  const ofKind = (k) => ids.filter((id) => cards[id].kind === k);
  const questions = ofKind('question');
  const traps = ofKind('trap');
  const finales = ofKind('finale');

  const checkExpr = (label, expr, answer) => {
    if (expr === undefined) return errors.push(`${label}: expr missing`);
    const r = evalExpr(expr);
    if (r.unsafe) errors.push(`${label}: unsafe expr "${expr}"`);
    else if (r.value !== answer) errors.push(`${label}: expr "${expr}" = ${r.value}, but answer is ${answer}`);
  };

  if (finales.length !== 1) errors.push(`expected exactly one finale card, found ${finales.length}`);
  if (!cards[deck.start] || cards[deck.start].kind !== 'question') errors.push('start must be a question card');

  const trapOwners = new Map();
  for (const id of questions) {
    const c = cards[id];
    if (!cards[c.answer]) errors.push(`card ${id}: answer ${c.answer} points to a missing card`);
    else if (cards[c.answer].kind === 'trap') errors.push(`card ${id}: answer ${c.answer} points to a trap`);
    checkExpr(`card ${id}`, c.expr, c.answer);
    for (const t of c.traps ?? []) {
      if (t === c.answer) errors.push(`card ${id}: trap ${t} equals the correct answer`);
      if (!cards[t] || cards[t].kind !== 'trap') errors.push(`card ${id}: trap ${t} is not a trap card`);
      trapOwners.set(t, [...(trapOwners.get(t) ?? []), id]);
    }
  }
  for (const id of traps) if (cards[id].expr !== undefined) checkExpr(`trap ${id}`, cards[id].expr, id);
  for (const [t, owners] of trapOwners) {
    if (owners.length > 1) errors.push(`trap ${t} is used by more than one question (${owners.join(', ')})`);
  }

  // Walk the route from start.
  const seen = new Set();
  let at = deck.start;
  while (cards[at] && cards[at].kind === 'question') {
    if (seen.has(at)) { errors.push(`route loop at card ${at}`); break; }
    seen.add(at);
    at = cards[at].answer;
  }
  for (const id of questions) if (!seen.has(id)) errors.push(`card ${id} is not on the route`);
  if (finales.length === 1 && at !== finales[0] && !errors.some((e) => /loop/.test(e))) {
    errors.push(`route ends at card ${at}, not at the finale`);
  }

  // Cleanup: every trap cleared exactly once, nothing else targeted.
  if (finales.length === 1) {
    const cleanup = cards[finales[0]].cleanup ?? [];
    const targeted = cleanup.map((c) => c.answer);
    for (const c of cleanup) {
      if (!cards[c.answer] || cards[c.answer].kind !== 'trap') {
        errors.push(`cleanup answer ${c.answer} is not a trap card`);
      }
      checkExpr(`cleanup ${c.answer}`, c.expr, c.answer);
    }
    if (new Set(targeted).size !== targeted.length) errors.push('cleanup targets the same trap twice');
    for (const t of traps) {
      if (!targeted.includes(t)) errors.push(`trap ${t} is not cleared by any cleanup question`);
      if (!trapOwners.has(t)) errors.push(`trap ${t} is not caught by any question`);
    }
  }
  return errors;
}
