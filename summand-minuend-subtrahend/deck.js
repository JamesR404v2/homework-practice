// Card-chain deck: Summand, Minuend, Subtrahend (Klasse 5, "Addieren und subtrahieren").
// Each question's answer is the number of the next card. `expr` re-computes the answer (checked by tests).

export const deck = {
  id: 'summand-minuend-subtrahend',
  title: 'Der Fall der Zahlenkarten',
  intro: 'Jede Antwort ist die Nummer der nächsten Karte. Wenn du dich verrechnest, liegt dort eine Fallenkarte.',
  start: 1,
  cards: {
    1: {
      kind: 'question', expr: '26', answer: 26, traps: [47],
      text: 'In der Rechnung 47 + 26 = 73 ist 73 der Wert der Summe. Welche Zahl ist der 2. Summand?',
    },
    26: {
      kind: 'question', expr: '35', answer: 35, traps: [90],
      text: 'In der Rechnung 90 − 35 = 55: Welche Zahl ist der Subtrahend?',
    },
    35: {
      kind: 'question', expr: '64-19', answer: 45, traps: [83],
      text: 'Der Minuend ist 64, der Subtrahend ist 19. Wie groß ist der Wert der Differenz?',
    },
    45: {
      kind: 'question', expr: '33+29', answer: 62,
      text: 'Der 1. Summand ist 33, der 2. Summand ist 29. Wie groß ist der Wert der Summe?',
    },
    62: {
      kind: 'question', expr: '81-54', answer: 27,
      text: 'Der Wert der Summe ist 81. Der 1. Summand ist 54. Wie groß ist der 2. Summand?',
    },
    27: {
      kind: 'question', expr: '23+48', answer: 71, traps: [25],
      text: 'Der Wert der Differenz ist 23. Der Subtrahend ist 48. Wie groß ist der Minuend?',
    },
    71: {
      kind: 'question', expr: '100-37', answer: 63,
      text: 'Der Minuend ist 100. Der Wert der Differenz ist 37. Wie groß ist der Subtrahend?',
    },
    63: {
      kind: 'question', expr: '18*2', answer: 36, traps: [18],
      text: 'Der Minuend ist doppelt so groß wie der Subtrahend. Der Wert der Differenz ist 18. Wie groß ist der Minuend?',
    },
    36: {
      kind: 'question', expr: '(52+12)/2', answer: 32, traps: [20],
      text: 'Der 1. Summand ist um 12 größer als der 2. Summand. Der Wert der Summe ist 52. Wie groß ist der 1. Summand?',
    },
    32: {
      kind: 'question', expr: '20/2*3', answer: 30,
      text: 'Der Minuend ist dreimal so groß wie der Subtrahend. Der Wert der Differenz ist 20. Wie groß ist der Minuend?',
    },
    30: {
      kind: 'question', expr: '84/3*2', answer: 56,
      text: 'Der Wert der Summe ist 84. Der 2. Summand ist halb so groß wie der 1. Summand. Wie groß ist der 1. Summand?',
    },
    56: {
      kind: 'question', expr: '150-51', answer: 99,
      text: 'Der Minuend ist 150. Der Wert der Differenz ist 51. Wie groß ist der Subtrahend?',
    },
    47: { kind: 'trap', expr: '47', note: 'Du hast den 1. Summanden genommen, gefragt war der 2. Summand.' },
    90: { kind: 'trap', expr: '90', note: 'Du hast den Minuenden genommen, gefragt war der Subtrahend.' },
    83: { kind: 'trap', expr: '64+19', note: 'Du hast addiert. Bei der Differenz wird subtrahiert: Minuend − Subtrahend.' },
    25: { kind: 'trap', expr: '48-23', note: 'Der Minuend ist die größte der drei Zahlen: Differenz + Subtrahend. Mach die Probe!' },
    18: { kind: 'trap', expr: '18', note: 'Du hast den Subtrahenden angegeben, gefragt war der Minuend.' },
    20: { kind: 'trap', expr: '20', note: 'Du hast den 2. Summanden angegeben, gefragt war der 1. Summand.' },
    99: {
      kind: 'finale',
      text: 'Fast geschafft. Auf dem Tisch liegen noch die Fallenkarten. Beantworte die Fragen: Jede Antwort ist die Nummer einer Karte, die du ablegen kannst.',
      cleanup: [
        { expr: '63-16', answer: 47, text: 'Der Wert der Summe ist 63. Der 2. Summand ist 16. Wie groß ist der 1. Summand?' },
        { expr: '40+50', answer: 90, text: 'Der Subtrahend ist 40. Der Wert der Differenz ist 50. Wie groß ist der Minuend?' },
        { expr: '58+25', answer: 83, text: 'Der 1. Summand ist 58, der 2. Summand ist 25. Wie groß ist der Wert der Summe?' },
        { expr: '75-50', answer: 25, text: 'Der Minuend ist 75, der Subtrahend ist 50. Wie groß ist der Wert der Differenz?' },
        { expr: '40-22', answer: 18, text: 'Der Wert der Summe ist 40. Der 1. Summand ist 22. Wie groß ist der 2. Summand?' },
        { expr: '56-36', answer: 20, text: 'Der Minuend ist 56. Der Wert der Differenz ist 36. Wie groß ist der Subtrahend?' },
      ],
    },
  },
};
