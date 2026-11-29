// DOM adapter for the Rechenbaum game. Renders a question set into `root`; progress lives in localStorage.
// A run in progress survives a reload; any other page load starts a freshly shuffled run.
import {
  newRun, start, current, tapOp, answer, placeBracket, removePair, compare, stepAnswer, next, toPart2, summary, livesOf, MAX_STARS,
} from './rechenbaum-game.js';
import { plan } from './distributive.js';
import { tokenize, parse, evaluate, withBracket, withoutPair, bracketPairs, format } from './expression.js';
import { rowLayout, treeLayout, ROW_H, BOX } from './rechenbaum-layout.js';

const BLOCKED = {
  'bracket-first': 'Klammern zuerst: Rechne zuerst, was in der Klammer steht.',
  'inner-bracket-first': 'Klammer in der Klammer: Rechne zuerst die innere Klammer.',
  'dot-before-dash': 'Punkt vor Strich: Mal und Geteilt kommen vor Plus und Minus.',
};
// 'left-to-right' only fires between operations of the same kind, so the message names that kind.
const blockedText = (reason, op) => (reason !== 'left-to-right' ? BLOCKED[reason]
  : op === '*' || op === '/' ? 'Mal und Geteilt rechnest du von links nach rechts.'
    : 'Plus und Minus rechnest du von links nach rechts.');
const WRONG = {
  'ignored-brackets': 'Da hast du die Klammer nicht beachtet. Rechne nach deinem Rechenbaum.',
  'ignored-dot-before-dash': 'Da hast du Punkt vor Strich nicht beachtet. Rechne nach deinem Rechenbaum.',
  'wrong-order': 'Das kommt heraus, wenn man in einer anderen Reihenfolge rechnet. Halte dich an deinen Rechenbaum.',
  miscalculated: 'Das stimmt noch nicht. Rechne Schritt für Schritt nach.',
};
const PLAIN = { opW: 24 }; // part 2 rows: operators are plain signs
// Compare questions: the top row is without the bracket, the bottom row with it (the validator enforces this),
// so each sign is explained as what happens when the bracket is dropped.
const CHOICES = [
  { sym: '<', name: 'kleiner als', meaning: 'Ohne Klammer kommt weniger heraus.' },
  { sym: '=', name: 'gleich', meaning: 'Mit und ohne Klammer kommt gleich viel heraus.' },
  { sym: '>', name: 'größer als', meaning: 'Ohne Klammer kommt mehr heraus.' },
];
// Verteilungsgesetz questions (expand / factor): what to do at each kind of step.
const STEP_PROMPT = {
  expand: 'Rechne vorteilhaft: Multipliziere aus. Welche Rechnung ist richtig?',
  behind: 'Rechne vorteilhaft: Klammere aus. Tippe die Zahl an, die in beiden Malaufgaben steht. Sie kommt hinter die Klammer.',
  front: 'Rechne vorteilhaft: Klammere aus. Tippe die Zahl an, die in beiden Malaufgaben steht. Sie kommt vor die Klammer.',
  divide: 'Rechne vorteilhaft: Klammere aus. Tippe die Zahl an, durch die beide Male geteilt wird. Sie kommt hinter die Klammer.',
};

// Storage --------------------------------------------------------------------------------------------------

const runKey = (set) => `homework-practice:${set.id}`;
const bestKey = (set) => `homework-practice:${set.id}:best`;

// A saved run only fits the questions it was shuffled from; any edit to the set starts a fresh run.
function fingerprint(set) {
  let hash = 5381;
  for (const ch of JSON.stringify([set.order, set.brackets])) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return hash.toString(36);
}

function load(set) {
  try {
    const saved = JSON.parse(localStorage.getItem(runKey(set)));
    const s = saved?.fp === fingerprint(set) ? saved.state : null;
    if (s && ['order', 'break', 'brackets'].includes(s.part)) return s;
  } catch { /* storage can be unavailable; fall through to a fresh run */ }
  return newRun(set);
}
const save = (set, state) => {
  try { localStorage.setItem(runKey(set), JSON.stringify({ fp: fingerprint(set), state })); } catch { /* ignore */ }
};
const loadBest = (set) => { try { return Number(localStorage.getItem(bestKey(set))) || 0; } catch { return 0; } };
const saveBest = (set, n) => { try { localStorage.setItem(bestKey(set), String(n)); } catch { /* ignore */ } };

// DOM helpers ----------------------------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';

function build(make, tag, attrs, kids) {
  const e = make(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k === 'className' ? 'class' : k, v);
  }
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
const h = (tag, attrs = {}, ...kids) => build((t) => document.createElement(t), tag, attrs, kids);
const s = (tag, attrs = {}, ...kids) => build((t) => document.createElementNS(SVGNS, t), tag, attrs, kids);
const label = (x, y, str, cls) => s('text', { x, y, dy: '0.35em', class: cls }, String(str));

function tappable(g, name, onTap) {
  g.setAttribute('role', 'button');
  g.setAttribute('tabindex', '0');
  g.setAttribute('aria-label', name);
  g.addEventListener('click', onTap);
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } });
  return g;
}

function svgFrame(width, height, ...kids) {
  const pad = 6;
  return s('svg', {
    class: 'rb-svg', viewBox: `${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`,
    style: `max-width:${Math.round((width + 2 * pad) * 1.3)}px`, role: 'group',
  }, ...kids);
}

// Lives are shown as hearts and carry over between questions (+1 per solved question); every heart left when a
// question is solved becomes a coin, and the coins are the score. U+FE0E asks for the text heart, so iOS does not swap in a fixed-colour emoji.
const HEART = '♥\uFE0E';
const coin = (attrs = {}) => h('span', { class: 'coin', 'aria-hidden': 'true', ...attrs });
const livesText = (n) => h('span', { class: 'lives', 'aria-label': `${n} von ${MAX_STARS} Leben` },
  ...Array.from({ length: MAX_STARS }, (_, k) => h('span', { class: k < n ? 'on' : 'off' }, HEART)));

const opName = (op) => ({ '+': 'plus', '-': 'minus', '*': 'mal', '/': 'geteilt durch' })[op];
const sign = (op) => ({ '+': '+', '-': '−', '*': '·', '/': ':' })[op];
// The multiplication dot is drawn as a circle: fonts render '·' anywhere from a speck to a square.
const signNode = (x, y, op, cls = '', r = 4) => (op === '*' ? s('circle', { cx: x, cy: y, r, class: `${cls} mul-dot` })
  : label(x, y, sign(op), cls));

// Draws one expression row. Options decide what can be tapped and how things look.
function drawRow(row, o = {}) {
  const out = [];
  let ordinal = -1;
  for (const it of row.items) {
    if (it.t === 'num') {
      ordinal++;
      const n = ordinal;
      const g = s('g', { class: `tok numtok${o.selected?.has(n) ? ' sel' : ''}` },
        s('rect', { class: 'ntile', x: it.x, y: 2, width: it.w, height: ROW_H - 4, rx: 7 }),
        label(it.cx, ROW_H / 2, it.v));
      if (o.onNum) {
        g.prepend(s('rect', { class: 'hit', x: it.x - 3, y: -4, width: it.w + 6, height: ROW_H + 8 }));
        tappable(g, `Zahl ${it.v}`, () => o.onNum(n));
      }
      out.push(g);
    } else if (it.t === 'op' && !o.onOp && !o.steps) {
      out.push(signNode(it.cx, ROW_H / 2, it.v, 'sign', 3.5)); // part 2: a plain sign, nothing to tap
    } else if (it.t === 'op') {
      const step = o.steps?.get(it.i);
      const g = s('g', { class: `tok op${step ? ' done' : ''}${o.flash === `op${it.i}` ? ' flash' : ''}` },
        s('rect', { class: 'face', x: it.x + 1, y: 5, width: it.w - 2, height: ROW_H - 10, rx: 9 }),
        signNode(it.cx, ROW_H / 2, it.v));
      if (step) {
        g.append(s('g', { class: 'badge' }, s('circle', { cx: it.x + it.w - 2, cy: 6, r: 9 }), label(it.x + it.w - 2, 6, step)));
      }
      if (o.onOp) {
        g.prepend(s('rect', { class: 'hit', x: it.x - 14, y: -4, width: it.w + 28, height: ROW_H + 12 }));
        tappable(g, `Rechenzeichen ${opName(it.v)}`, () => o.onOp(it.i));
      }
      out.push(g);
    } else if (it.t === '(' || it.t === ')') {
      out.push(label(it.cx, ROW_H / 2 - 2, it.t, `paren${o.placedParens ? ' placed' : ''}`));
    } else if (it.t === 'eq') {
      out.push(label(it.cx, ROW_H / 2, '=', 'eq'));
    } else if (it.t === 'res') {
      out.push(label(it.cx, ROW_H / 2, it.v, 'res'));
    }
  }
  return out;
}

function drawTree(tree, values, finalActive, pop) {
  const out = [];
  for (const n of tree.nodes) {
    const xs = n.from.map((f) => f.x);
    const g = s('g', { class: `node${n.at === pop ? ' pop' : ''}` },
      ...n.from.map((f) => s('path', { class: 'wire', d: `M${f.x} ${f.y}V${n.barY}` })),
      s('path', { class: 'wire', d: `M${Math.min(...xs)} ${n.barY}H${Math.max(...xs)}M${n.cx} ${n.barY}V${n.boxY}` }),
      s('circle', { class: 'dot', cx: n.cx, cy: n.barY, r: 13 }),
      signNode(n.cx, n.barY, n.op, 'dot-sign', 3),
      s('rect', { class: `rbox${n.last ? ' final' : ''}${n.last && finalActive ? ' active' : ''}`, x: n.cx - BOX.w / 2, y: n.boxY, width: BOX.w, height: BOX.h, rx: 5 }),
      values.has(n.at) ? label(n.cx, n.boxY + BOX.h / 2, values.get(n.at), 'rbox-val')
        : n.last && finalActive ? label(n.cx, n.boxY + BOX.h / 2, '?', 'rbox-val ask') : null);
    out.push(g);
  }
  return out;
}

// Value of every operator node, keyed by its token index.
function nodeValues(root) {
  const m = new Map();
  (function walk(n) {
    if (n.kind !== 'op') return;
    walk(n.left);
    walk(n.right);
    m.set(n.at, evaluate(n));
  })(root);
  return m;
}

// Mount ----------------------------------------------------------------------------------------------------

export function mount(root, set) {
  let state = load(set);
  let best = loadBest(set);
  let ui = {};
  const resetUi = () => { ui = { msg: null, flash: null, pop: null, coinBump: false, sel: null, newRecord: false }; };
  resetUi();

  const apply = (r) => {
    if (r.outcome.type === 'ignored') return null;
    state = r.state;
    save(set, state);
    return r.outcome;
  };
  const say = (text, kind = '', coins) => { ui.msg = { text, kind, coins }; ui.coinBump = coins > 0; };

  // Actions ------------------------------------------------------------------------------------------------

  const begin = () => { state = start(state); save(set, state); resetUi(); render('top'); };
  const restart = () => { state = start(newRun(set)); save(set, state); resetUi(); render('top'); };
  const goPart2 = () => { state = toPart2(state); save(set, state); resetUi(); render('top'); };

  const goNext = () => {
    const out = apply(next(set, state));
    if (!out) return;
    resetUi();
    if (out.type === 'done') {
      const sum = summary(set, state);
      if (sum.stars > best) { ui.newRecord = best > 0; best = sum.stars; saveBest(set, best); }
    }
    render('top');
  };

  const onOp = (at) => {
    const out = apply(tapOp(set, state, at));
    if (!out) return;
    if (out.type === 'blocked') {
      ui.flash = `op${at}`;
      say(blockedText(out.reason, tokenize(current(set, state).expr)[at].v), 'bad');
      render();
      return;
    }
    ui.pop = at;
    if (out.complete) say('Reihenfolge stimmt! Jetzt rechne aus: Was kommt unten heraus?', 'good');
    else say('', '');
    render(out.complete ? 'input' : null);
  };

  const onAnswer = (n, expr) => {
    const out = apply(answer(set, state, n));
    if (!out) return;
    if (out.type === 'wrong') { ui.flash = 'answer'; say(WRONG[out.reason], 'bad'); render('input'); return; }
    say(`Richtig! ${format(tokenize(expr))} = ${out.value}`, 'good', out.stars);
    render('next');
  };

  const onNum = (n) => {
    const sel = ui.sel;
    if (!sel || sel.to !== undefined) ui.sel = { from: n };
    else if (sel.from === n) ui.sel = null;
    else ui.sel = { from: Math.min(sel.from, n), to: Math.max(sel.from, n) };
    ui.msg = null;
    render();
  };

  const onPlace = (item) => {
    if (!ui.sel || ui.sel.to === undefined) return;
    const out = apply(placeBracket(set, state, ui.sel.from, ui.sel.to));
    if (!out) return;
    const placed = withBracket(tokenize(item.expr), ui.sel.from, ui.sel.to);
    if (out.type === 'wrong') {
      ui.flash = 'row';
      if (out.reason === 'value') say(`Mit dieser Klammer kommt ${out.value} heraus, nicht ${item.target}.`, 'bad');
      if (out.reason === 'negative') say('Das geht nicht: Du müsstest eine größere Zahl von einer kleineren abziehen.', 'bad');
      if (out.reason === 'two-numbers') say('Nimm genau zwei Zahlen in die Klammer.', 'bad');
      if (out.reason === 'not-round') say(`In der Klammer steht ${out.inner}. Das ist kein voller Zehner.`, 'bad');
      render();
      return;
    }
    ui.sel = null;
    if (item.kind === 'target') say(`Richtig! ${format(placed)} = ${out.value}`, 'good', out.stars);
    else {
      const [o, c] = bracketPairs(placed)[0];
      const easy = [...placed.slice(0, o), { t: 'num', v: out.inner }, ...placed.slice(c + 1)];
      say(`Geschickt! In der Klammer steht ${out.inner}. Dann ist es leicht: ${format(easy)} = ${out.value}`, 'good', out.stars);
    }
    render('next');
  };

  // What surrounds bracket pair k: the signs just before and after it, and the operation inside it.
  const around = (tokens, k) => {
    const [o, c] = bracketPairs(tokens)[k];
    return { before: tokens[o - 1]?.v, after: tokens[c + 1]?.v, inner: parse(tokens.slice(o + 1, c)).op };
  };

  const onGroup = (item, k) => {
    const out = apply(removePair(set, state, k));
    if (!out) return;
    const tokens = tokenize(item.expr);
    const a = around(tokens, k);
    if (out.type === 'wrong') {
      ui.flash = `group${k}`;
      const why = a.before === '*' || a.after === '*' ? ' Ohne Klammer gilt Punkt vor Strich!'
        : a.before === '-' ? ' Vor der Klammer steht ein Minus!' : '';
      say(`Ohne diese Klammer käme ${out.value} heraus statt ${out.original}.${why}`, 'bad');
      render();
      return;
    }
    const why = a.inner === '*' ? 'In der Klammer steht eine Malaufgabe: Punkt vor Strich rechnet sie sowieso zuerst.'
      : a.before === '+' ? 'Vor der Klammer steht ein Plus, da darf sie weg.'
        : 'Die Klammer steht ganz vorne, die rechnest du sowieso zuerst.';
    say(`Richtig! ${format(withoutPair(tokens, k))} = ${out.value}. ${why}`, 'good', out.stars);
    render('next');
  };

  // Verteilungsgesetz questions: one step at a time (choose the expansion / tap the common number / fill a box).
  const onStep = (input) => {
    const c = current(set, state);
    const p = plan(c.item);
    const st = p.steps[c.q.step];
    const out = apply(stepAnswer(set, state, input));
    if (!out) return;
    if (out.type === 'wrong') {
      ui.flash = st.type === 'tap' ? `tap${input}` : st.type === 'choose' ? `opt${input}` : 'answer';
      if (st.type === 'choose') say(`Die ${p.c} muss mit beiden Zahlen in der Klammer malgenommen werden.`, 'bad');
      if (st.type === 'tap') {
        say(p.variant === 'divide' ? `Die ${out.value} steht nur einmal da. Durch welche Zahl wird beide Male geteilt?`
          : `Die ${out.value} steht nur in einer Malaufgabe. Welche Zahl steht in beiden?`, 'bad');
      }
      if (st.type === 'fill') say(`Das stimmt noch nicht. Rechne ${st.hint} nochmal.`, 'bad');
      render(st.type === 'fill' ? 'input' : null);
      return;
    }
    if (out.type === 'solved') {
      say(`Richtig! ${format(tokenize(c.item.expr))} = ${out.value}`, 'good', out.stars);
      render('next');
      return;
    }
    if (st.type === 'choose') say(`Genau: Die ${p.c} wird mit beiden Zahlen in der Klammer malgenommen.`, 'good');
    else if (st.type === 'tap') say(`Genau, die ${p.c} steht in beiden. Sie kommt ${p.variant === 'front' ? 'vor' : 'hinter'} die Klammer.`, 'good');
    else say('', '');
    render(p.steps[out.step].type === 'fill' ? 'input' : null);
  };

  const onCompare = (sym) => {
    const out = apply(compare(set, state, sym));
    if (!out) return;
    if (out.type === 'wrong') { ui.flash = `cmp${sym}`; say('Stimmt nicht. Rechne beide Aufgaben aus und vergleiche die Ergebnisse.', 'bad'); render(); return; }
    const { name, meaning } = CHOICES.find((ch) => ch.sym === sym);
    const why = sym === '=' ? 'Hier darf die Klammer weg.' : 'Die Klammer verändert das Ergebnis.';
    say(`Richtig: ${out.left} ${sym} ${out.right}, also ${out.left} ist ${name} ${out.right}. ${meaning} ${why}`, 'good', out.stars);
    render('next');
  };

  // Views --------------------------------------------------------------------------------------------------

  function hud() {
    const total = state.order1.length + state.order2.length;
    const c = current(set, state);
    const earned = state.stars.reduce((a, b) => a + b, 0);
    return h('header', { class: 'hud' },
      h('div', { class: 'hud-line' },
        h('span', { class: 'hud-part' }, `Teil ${state.part === 'order' ? 1 : 2} · ${set.parts[state.part].name}`),
        h('span', { class: `hud-coins${ui.coinBump ? ' bump' : ''}`, 'aria-label': `${earned} Münzen` }, coin(), ` ${earned}`)),
      h('div', { class: 'bar', 'aria-hidden': 'true' }, h('div', { class: 'bar-fill', style: `width:${(100 * state.stars.length) / total}%` })),
      h('div', { class: 'hud-line small' },
        h('span', {}, c.number ? `Aufgabe ${c.number} von ${c.count}` : ''),
        state.streak >= 2 ? h('span', { class: 'streak' }, `🔥 ${state.streak}er-Serie`) : h('span')));
  }

  function nextButton() {
    return h('button', { class: 'next', onclick: goNext }, 'Weiter');
  }

  function cardHead(c) {
    const left = livesOf(state);
    return h('div', { class: 'card-head' }, h('p', { class: 'num' }, `Aufgabe ${c.number}`),
      h('span', { class: c.stage === 'solved' ? 'won' : '' }, livesText(left)));
  }

  function orderCard(c) {
    const tokens = tokenize(c.expr);
    const tree = parse(tokens);
    const row = rowLayout(tokens);
    const layout = treeLayout(tree, row, c.q.done);
    const all = nodeValues(tree);
    const lastAt = c.q.done.at(-1);
    // Every in-between box shows its result straight away; only the final box (the root) is for Felix to fill.
    const shown = new Map([...all].filter(([at]) => c.stage === 'solved' || at !== tree.at));
    const steps = new Map(c.q.done.map((at, k) => [at, k + 1]));
    const svg = svgFrame(row.width, layout.height,
      ...drawTree(layout, shown, c.stage === 'answer', ui.pop === lastAt ? lastAt : null),
      ...drawRow(row, { steps, flash: ui.flash, onOp: c.stage === 'tap' ? onOp : null }));
    svg.setAttribute('aria-label', format(tokens));

    const prompt = c.stage === 'tap' ? 'Tippe die Rechenzeichen in der Reihenfolge an, in der du rechnest.'
      : c.stage === 'answer' ? 'Wie lautet das Ergebnis?' : 'Gelöst!';
    let foot = null;
    if (c.stage === 'answer') {
      const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', 'aria-label': 'Ergebnis', enterkeyhint: 'go', class: ui.flash === 'answer' ? 'flash' : '' });
      const form = h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim() !== '') onAnswer(Number(input.value), c.expr); } },
        input, h('button', { type: 'submit' }, 'Prüfen'));
      foot = form;
    } else if (c.stage === 'solved') foot = nextButton();
    return h('section', { class: 'card' }, cardHead(c), h('p', { class: 'question' }, prompt), svg, foot);
  }

  function bracketSetCard(c) {
    const { item } = c;
    const base = tokenize(item.expr);
    const solved = c.stage === 'solved';
    const sel = solved ? { from: c.q.placed[0], to: c.q.placed[1] } : ui.sel;
    const full = sel && sel.to !== undefined;
    const tokens = full ? withBracket(base, sel.from, sel.to) : base;
    const extra = item.kind === 'target' ? [{ t: 'eq' }, { t: 'res', v: item.target }] : [];
    const row = rowLayout(tokens, extra, PLAIN);
    const selected = new Set(sel ? (full ? range(sel.from, sel.to) : [sel.from]) : []);
    const svg = svgFrame(row.width, row.height, ...drawRow(row, { onNum: solved ? null : onNum, selected, placedParens: full }));
    if (ui.flash === 'row') svg.classList.add('flash');
    const prompt = item.kind === 'target'
      ? `Setze eine Klammer, damit das Ergebnis ${item.target} ist.`
      : 'Rechne geschickt: Setze eine Klammer um zwei Nachbarn, die zusammen einen vollen Zehner ergeben.';
    const help = solved ? null : h('p', { class: 'help' }, !sel ? 'Tippe die erste Zahl in der Klammer an.'
      : !full ? 'Jetzt die letzte Zahl in der Klammer.' : 'Passt die Klammer? Dann prüfe.');
    const foot = solved ? nextButton() : h('div', { class: 'actions' },
      h('button', { disabled: full ? null : 'disabled', onclick: () => onPlace(item) }, 'Prüfen'),
      sel ? h('button', { class: 'link', onclick: () => { ui.sel = null; ui.msg = null; render(); } }, 'Klammer löschen') : null);
    return h('section', { class: 'card' }, cardHead(c), h('p', { class: 'question' }, prompt), help, svg, foot);
  }

  function removeCard(c) {
    const { item } = c;
    const solved = c.stage === 'solved';
    const base = tokenize(item.expr);
    const tokens = solved ? withoutPair(base, c.q.removed) : base;
    const row = rowLayout(tokens, [], PLAIN);
    const groups = solved ? [] : bracketPairs(tokens).map(([o, cl], k) => {
      const x0 = row.items[o].x - 4;
      const x1 = row.items[cl].x + row.items[cl].w + 4;
      return tappable(s('g', { class: `group${ui.flash === `group${k}` ? ' flash' : ''}` },
        s('rect', { x: x0, y: -3, width: x1 - x0, height: ROW_H + 6, rx: 12 })), `Klammer ${k + 1}`, () => onGroup(item, k));
    });
    const svg = svgFrame(row.width, row.height, ...groups, ...drawRow(row));
    svg.classList.add('passive'); // taps on the tiles fall through to the bracket group behind them
    const prompt = 'Eine der Klammern darf weg, ohne dass sich das Ergebnis ändert. Tippe diese Klammer an.';
    return h('section', { class: 'card' }, cardHead(c), h('p', { class: 'question' }, prompt), svg, solved ? nextButton() : null);
  }

  function compareCard(c) {
    const { item } = c;
    const solved = c.stage === 'solved';
    const rows = [item.left, item.right].map((src) => rowLayout(tokenize(src), [], PLAIN));
    const width = Math.max(...rows.map((r) => r.width)); // same scale for both sides
    const side = (row) => svgFrame(width, row.height, s('g', { transform: `translate(${(width - row.width) / 2} 0)` }, ...drawRow(row)));
    const labelled = (text, row) => h('div', { class: 'cmp-side' }, h('p', { class: 'cmp-label' }, text), side(row));
    const buttons = h('div', { class: 'cmp' }, ...CHOICES.map(({ sym, name, meaning }) => h('button', {
      class: `${ui.flash === `cmp${sym}` ? 'flash' : ''}${solved && c.q.picked === sym ? ' picked' : ''}`,
      disabled: solved ? 'disabled' : null, 'aria-label': `${name}: ${meaning}`,
      onclick: () => onCompare(sym),
    }, h('span', { class: 'sym' }, sym), h('span', { class: 'cap' }, h('strong', {}, name), h('span', {}, meaning)))));
    return h('section', { class: 'card' }, cardHead(c),
      h('p', { class: 'question' }, 'Was passiert, wenn die Klammer wegfällt? Rechne beide Aufgaben aus und vergleiche.'),
      labelled('Ohne Klammer', rows[0]), labelled('Mit Klammer', rows[1]), buttons,
      h('p', { class: 'help tip' }, 'So liest du die Zeichen: 3 < 5 heißt „3 ist kleiner als 5“. Die Spitze zeigt immer zur kleineren Zahl, die offene Seite zur größeren.'),
      solved ? nextButton() : null);
  }

  function chainCard(c) {
    const p = plan(c.item);
    const solved = c.stage === 'solved';
    const k = solved ? p.steps.length : c.q.step;
    const cur = solved ? null : p.steps[k];
    const tokens = tokenize(c.item.expr);
    const marked = k > 0 && p.steps[0].type === 'tap' ? p.steps[0].targets : [];
    const task = () => h('span', { class: 'task' }, ...tokens.map((t, i) => {
      if (t.t === 'op') return h('span', {}, ` ${sign(t.v)} `);
      if (t.t !== 'num') return h('span', {}, t.t);
      if (cur?.type === 'tap') {
        return h('button', { class: `ntap${ui.flash === `tap${i}` ? ' flash' : ''}`, 'aria-label': `Zahl ${t.v}`, onclick: () => onStep(i) }, String(t.v));
      }
      return h('span', { class: marked.includes(i) ? 'mark' : '' }, String(t.v));
    }));
    const seg = (g) => (g.t === 'task' ? task()
      : g.t === 'text' ? h('span', {}, g.v)
        : g.t === 'mark' ? h('span', { class: 'mark' }, g.v)
          : h('span', { class: `box${g.step === k ? ' ask' : ''}` }, g.step < k ? String(p.steps[g.step].value) : g.step === k ? '?' : '\u00a0'));
    const chain = h('div', { class: 'chain' }, ...p.lines.filter((l) => l.after <= k).map((l) => h('div', { class: 'chain-line' }, ...l.segs.map(seg))));
    const prompt = solved ? 'Gelöst!' : cur.type === 'fill' ? 'Rechne jetzt Schritt für Schritt aus.' : STEP_PROMPT[p.variant];
    let foot = null;
    if (solved) foot = nextButton();
    else if (cur.type === 'choose') {
      foot = h('div', { class: 'opts' }, ...cur.options.map((o, i) => h('button', { class: ui.flash === `opt${i}` ? 'flash' : '', onclick: () => onStep(i) }, o)));
    } else if (cur.type === 'fill') {
      const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', 'aria-label': `${cur.hint} =`, enterkeyhint: 'go', class: ui.flash === 'answer' ? 'flash' : '' });
      foot = h('div', {}, h('p', { class: 'fill-label' }, `${cur.hint} = ?`),
        h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim() !== '') onStep(Number(input.value)); } },
          input, h('button', { type: 'submit' }, 'Prüfen')));
    }
    return h('section', { class: 'card' }, cardHead(c), h('p', { class: 'question' }, prompt), chain, foot);
  }

  function introCard() {
    return h('section', { class: 'card' },
      h('p', { class: 'num' }, 'So geht’s'),
      h('ol', { class: 'steps' },
        h('li', {}, h('strong', {}, `Teil 1 · ${set.parts.order.name}. `), `${set.order.length} Aufgaben: ${set.parts.order.intro}`),
        h('li', {}, h('strong', {}, `Teil 2 · ${set.parts.brackets.name}. `), `${set.brackets.length} Aufgaben: ${set.parts.brackets.intro}`)),
      h('div', { class: 'rule' }, h('strong', {}, 'Reihenfolge beim Rechnen'), h('ol', {},
        h('li', {}, 'Klammern zuerst (bei Klammer in Klammer: die innere zuerst).'),
        h('li', {}, 'Punkt vor Strich: Mal und Geteilt vor Plus und Minus.'),
        h('li', {}, 'Sonst von links nach rechts.'))),
      h('p', { class: 'help' }, `Du startest mit ${MAX_STARS} Leben ${HEART.repeat(MAX_STARS)}. Jeder Fehler kostet ein Leben, jede richtige Aufgabe gibt dir ein Leben zurück (höchstens ${MAX_STARS}). Für jedes Herz, das du bei einer richtigen Aufgabe noch hast, bekommst du eine Münze.`,
        ...(best ? [' Dein Rekord: ', coin(), ` ${best}`] : [])),
      h('button', { class: 'next', onclick: begin }, 'Los geht’s'));
  }

  function breakCard() {
    const sum = summary(set, state);
    return h('section', { class: 'card center' },
      h('p', { class: 'num' }, 'Teil 1 geschafft!'),
      h('p', { class: 'score' }, coin(), ` ${sum.part1} von ${state.order1.length * MAX_STARS}`),
      h('p', {}, `Jetzt kommt Teil 2, ${set.parts.brackets.name}: ${set.parts.brackets.intro}`),
      set.parts.brackets.rules ? h('div', { class: 'rule' }, h('strong', {}, 'So geht’s'),
        h('ul', {}, ...set.parts.brackets.rules.map(([name, example]) => h('li', {}, h('strong', {}, `${name}: `), example)))) : null,
      h('button', { class: 'next', onclick: goPart2 }, 'Weiter zu Teil 2'));
  }

  function doneCard() {
    const sum = summary(set, state);
    return h('section', { class: 'card center done' },
      h('div', { class: 'confetti', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, k) => coin({
        style: `left:${(k * 37) % 100}%;animation-delay:${(k % 8) * 0.15}s;animation-duration:${1.6 + (k % 5) * 0.25}s`,
      }))),
      h('p', { class: 'num' }, 'Geschafft!'),
      h('p', { class: 'trophy', 'aria-hidden': 'true' }, '🏆'),
      h('p', { class: 'big' }, sum.rank),
      h('p', { class: 'score' }, coin(), ` ${sum.stars} von ${sum.max}`),
      h('p', { class: 'help' }, `Teil 1: ${sum.part1} von ${state.order1.length * MAX_STARS} · Teil 2: ${sum.part2} von ${state.order2.length * MAX_STARS}`),
      h('p', {}, `Längste Serie ohne Fehler: ${sum.bestStreak}`),
      h('p', { class: ui.newRecord ? 'record' : 'help' }, ...(ui.newRecord ? ['Neuer Rekord!'] : ['Rekord: ', coin(), ` ${best}`])),
      h('button', { class: 'next', onclick: restart }, 'Nochmal (neu gemischt)'));
  }

  function card() {
    if (state.part === 'intro') return introCard();
    if (state.part === 'break') return breakCard();
    if (state.part === 'done') return doneCard();
    const c = current(set, state);
    if (c.kind === 'order') return orderCard(c);
    if (c.kind === 'target' || c.kind === 'round') return bracketSetCard(c);
    if (c.kind === 'remove') return removeCard(c);
    if (c.kind === 'expand' || c.kind === 'factor') return chainCard(c);
    return compareCard(c);
  }

  function message() {
    const m = ui.msg;
    return h('p', { class: `msg ${m?.kind ?? ''}`, 'aria-live': 'polite' },
      m?.text ?? '', m?.coins ? h('span', { class: 'earned' }, ` +${m.coins} `, coin()) : null);
  }

  function render(focus) {
    const playing = state.part === 'order' || state.part === 'brackets';
    root.replaceChildren(h('main', { class: 'rb' },
      h('h1', {}, set.title),
      playing ? hud() : null,
      card(),
      message(),
      state.part === 'intro' || state.part === 'done' ? null : h('footer', {}, h('button', { class: 'link', onclick: restart }, 'Neu starten (neu gemischt)'))));
    ui.flash = null; // animations play once, on the render that created them
    ui.pop = null;
    ui.coinBump = false;
    if (focus === 'input') root.querySelector('input')?.focus();
    if (focus === 'next') root.querySelector('button.next')?.focus();
    if (focus === 'top') window.scrollTo(0, 0);
  }

  render();
}

function range(a, b) {
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}
