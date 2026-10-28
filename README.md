# homework-practice

Small browser practice games for school topics. Static site, no build step, hosted on GitHub Pages.

- `summand-minuend-subtrahend/` card-chain game for the German terms Summand, Minuend, Subtrahend (Klasse 5)
- `shared/engine.js` pure card-chain rules; `shared/card-chain-ui.js` DOM adapter; `shared/validate-deck.js` deck checker

## Card-chain format

Each question's answer is the number of the next card. A wrong-but-plausible answer is a `trap` card.
The `finale` card asks one cleanup question per trap; clearing them all empties the table.
`expr` on every question, trap and cleanup item re-computes its number, so `npm test` catches a wrong deck.

## Add an assignment

1. Copy `summand-minuend-subtrahend/` to a new folder, write a new `deck.js`, run `npm test`.
2. Add a link in the root `index.html`.

## Test

`npm test` (Node 20+).
