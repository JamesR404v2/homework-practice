// Rechenbaum question set (Klasse 5, "Rechenvorteile und Rechengesetze"). Part 1: Klammerregel and Punkt vor Strich;
// part 2: Ausmultiplizieren and Ausklammern. Write · as * and : as :. Every intermediate result must stay a natural
// number (checked by tests).
// Answers are computed from the expressions, so nothing here can drift out of sync.

export const set = {
  id: 'klammerregel',
  title: 'Klammer-Challenge',
  order: [
    // nur Plus und Minus: von links nach rechts
    '70 - 5 - 8 - 15',
    '100 - 20 - 30 - 40',
    // eine Klammer
    '70 - (5 + 8 + 15)',
    '47 - (25 + 12)',
    '55 - (17 - 9)',
    '16 + 54 - (23 - 13)',
    '80 - (66 + 13)',
    '101 - 15 + (27 + 33)',
    '52 - (67 - 26) + 84',
    '78 - (22 - 14)',
    '120 - (75 - 25) - 30',
    '35 + 47 - (19 + 21)',
    // Klammer vorne, zwei Klammern
    '(54 - 18) + 26',
    '(45 + 55) + (87 + 63) + 49',
    '150 - (30 + 20) - (60 - 35)',
    // Klammer in der Klammer
    '100 - (45 - (20 + 5))',
    '120 - ((35 + 15) - 20)',
    // Punkt vor Strich
    '20 + 3 * 5',
    '50 - 4 * 6 + 10',
    '6 * 7 - 12',
    '3 * 8 + 4 * 6',
    '4 * 5 * 3 - 15',
    '(8 + 4) * 5',
    '100 - (6 + 4) * 7',
    '2 * (15 - 6) + 12',
  ],
  // Part 2: Verteilungsgesetz (book exercises 7–10), with other numbers than the book.
  brackets: [
    // Ausmultiplizieren (7)
    { kind: 'expand', expr: '(30 + 7) * 6' },
    { kind: 'expand', expr: '(6 + 90) * 3' },
    { kind: 'expand', expr: '(70 - 3) * 5' },
    { kind: 'expand', expr: '(40 - 2) * 9' },
    // Ausklammern, die Zahl kommt hinter die Klammer (8)
    { kind: 'factor', expr: '23 * 6 + 17 * 6' },
    { kind: 'factor', expr: '36 * 5 + 64 * 5' },
    { kind: 'factor', expr: '58 * 3 - 28 * 3' },
    { kind: 'factor', expr: '81 * 4 - 11 * 4' },
    // Ausklammern, die Zahl kommt vor die Klammer (9)
    { kind: 'factor', expr: '4 * 17 + 4 * 13' },
    { kind: 'factor', expr: '8 * 45 + 8 * 55' },
    { kind: 'factor', expr: '6 * 73 - 6 * 33' },
    { kind: 'factor', expr: '3 * 29 + 3 * 21' },
    // Ausklammern beim Teilen, die Zahl kommt hinter die Klammer (10)
    { kind: 'factor', expr: '57 : 3 + 33 : 3' },
    { kind: 'factor', expr: '125 : 5 + 75 : 5' },
    { kind: 'factor', expr: '96 : 4 - 56 : 4' },
  ],
  parts: {
    order: {
      name: 'Rechenbaum',
      intro: 'Tippe die Rechenzeichen in der Reihenfolge an, in der du rechnest. Dann trägst du das Ergebnis ein.',
    },
    brackets: {
      name: 'Rechenvorteile',
      intro: 'Multipliziere aus und klammere aus, damit du geschickt rechnen kannst.',
      rules: [
        ['Ausmultiplizieren', '(30 + 4) · 6 = 30 · 6 + 4 · 6'],
        ['Ausklammern', '14 · 7 + 16 · 7 = (14 + 16) · 7'],
        ['Ausklammern', '5 · 13 + 5 · 7 = 5 · (13 + 7)'],
        ['Auch beim Teilen', '84 : 7 + 56 : 7 = (84 + 56) : 7'],
      ],
    },
  },
  ranks: [[0.9, 'Klammer-Profi'], [0.7, 'Rechenbaum-Meister'], [0.45, 'Klammer-Entdecker'], [0, 'Klammer-Lehrling']],
};
