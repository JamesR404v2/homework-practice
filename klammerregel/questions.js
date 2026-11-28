// Rechenbaum question set: Klammerregel und Rechengesetze (Klasse 5, "Natürliche Zahlen addieren und subtrahieren").
// Part 1 expressions are only + and −; every intermediate result must stay a natural number (checked by tests).
// Answers are computed from the expressions, so nothing here can drift out of sync.

export const set = {
  id: 'klammerregel',
  title: 'Klammer-Challenge',
  order: [
    // von links nach rechts
    '70 - 5 - 8 - 15',
    '90 - 35 + 12',
    '48 + 27 - 15',
    '100 - 20 - 30 - 40',
    '64 - 24 + 18 - 9',
    // eine Klammer
    '70 - (5 + 8 + 15)',
    '47 - (25 + 12)',
    '55 - (17 - 9)',
    '16 + 54 - (23 - 13)',
    '80 - (66 + 13)',
    '101 - 15 + (27 + 33)',
    '52 - (67 - 26) + 84',
    '78 - (22 - 14)',
    '96 - (38 + 22)',
    '63 + (45 - 18)',
    '120 - (75 - 25) - 30',
    '35 + 47 - (19 + 21)',
    '85 - (40 - 15) + 10',
    // Klammer vorne, zwei Klammern
    '(54 - 18) + 26',
    '(90 - 45) - (20 + 5)',
    '(45 + 55) + (87 + 63) + 49',
    '150 - (30 + 20) - (60 - 35)',
    '(72 - 36) + (19 + 11) - 6',
    // Klammer in der Klammer
    '100 - (45 - (20 + 5))',
    '120 - ((35 + 15) - 20)',
  ],
  brackets: [
    { kind: 'target', expr: '64 - 28 + 12', target: 24 },
    { kind: 'target', expr: '75 - 30 - 15', target: 60 },
    { kind: 'target', expr: '80 - 30 + 20', target: 30 },
    { kind: 'target', expr: '100 - 40 + 35 - 15', target: 40 },
    { kind: 'target', expr: '90 - 45 - 15 + 10', target: 20 },
    { kind: 'round', expr: '23 + 12 + 18' },
    { kind: 'round', expr: '37 + 13 + 29' },
    { kind: 'round', expr: '57 + 78 + 22' },
    { kind: 'round', expr: '15 + 17 + 23 + 15' },
    { kind: 'remove', expr: '74 + (12 + 88) - (30 + 5)' },
    { kind: 'remove', expr: '(54 - 18) + 26 - (14 - 4)' },
    { kind: 'remove', expr: '90 - (25 + 15) + (32 - 12)' },
    { kind: 'compare', left: '37 - 19 + 11', right: '37 - (19 + 11)' },
    { kind: 'compare', left: '48 + 35 - 16', right: '48 + (35 - 16)' },
    { kind: 'compare', left: '52 - 26 - 19', right: '52 - (26 - 19)' },
  ],
  ranks: [[0.9, 'Klammer-Profi'], [0.7, 'Rechenbaum-Meister'], [0.45, 'Klammer-Entdecker'], [0, 'Klammer-Lehrling']],
};
