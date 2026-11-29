# homework-practice

Small browser practice games for school topics. Static site, no build step, hosted on GitHub Pages.

- `summand-minuend-subtrahend/` card-chain game for the German terms Summand, Minuend, Subtrahend (Klasse 5)
- `klammerregel/` Rechenbaum game for the Klammerregel and adding/removing brackets (Klasse 5)
- `shared/engine.js` pure card-chain rules; `shared/card-chain-ui.js` DOM adapter; `shared/validate-deck.js` deck checker
- `shared/expression.js` + `shared/rechenbaum-game.js` + `shared/distributive.js` pure Rechenbaum rules; `shared/rechenbaum-layout.js` pure SVG geometry;
  `shared/rechenbaum-ui.js` DOM adapter; `shared/validate-rechenbaum.js` question-set checker

## Card-chain format

Each question's answer is the number of the next card. A wrong-but-plausible answer is a `trap` card.
The `finale` card is a normal last question (`expr` + `answer`, no card number); answering it triggers confetti and ends the game.
`expr` on every question, trap and the finale re-computes its number, so `npm test` catches a wrong deck.

## Rechenbaum format

Part 1: tap the operators in the order of operations (brackets first, innermost first; then Punkt vor Strich;
operations of the same kind left to right); each tap grows the Rechenbaum, then type the result.
Part 2 kinds: `expand` (Ausmultiplizieren) and `factor` (Ausklammern, common number behind, in front, or a
common divisor), worked through step by step (`shared/distributive.js`); the older kinds `target`, `round`,
`remove` and `compare` still work for other topics. Screen texts come from the set's `parts`.
Answers are computed from the expressions; the checker enforces natural-number intermediate results.
Questions are reshuffled on every page load unless a run is in progress (that one resumes).

## Add an assignment

1. Copy `summand-minuend-subtrahend/` (card chain) or `klammerregel/` (Rechenbaum) to a new folder,
   write a new `deck.js` / `questions.js`, add a test like `test/questions-klammerregel.test.mjs`, run `npm test`.
2. Add a link in the root `index.html`, and a QR code: `qrencode -s 12 -o qr/<folder>.png <url>`.

## Test

`npm test` (Node 20+).
