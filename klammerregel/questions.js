// Rechenbaum question set: Klammerregel, Punkt vor Strich und Rechengesetze (Klasse 5, "Rechenvorteile und
// Rechengesetze", plus multiplication). Write · as *. Every intermediate result must stay a natural number (checked by tests).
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
  brackets: [
    { kind: 'target', expr: '64 - 28 + 12', target: 24 },
    { kind: 'target', expr: '2 + 3 * 4', target: 20 },
    { kind: 'target', expr: '7 * 8 - 3', target: 35 },
    { kind: 'target', expr: '100 - 40 + 35 - 15', target: 40 },
    { kind: 'target', expr: '90 - 45 - 15 + 10', target: 20 },
    { kind: 'round', expr: '23 + 12 + 18' },
    { kind: 'round', expr: '37 + 13 + 29' },
    { kind: 'round', expr: '15 + 17 + 23 + 15' },
    { kind: 'remove', expr: '74 + (12 + 88) - (30 + 5)' },
    { kind: 'remove', expr: '(54 - 18) + 26 - (14 - 4)' },
    { kind: 'remove', expr: '60 - (4 * 5) - (10 - 4)' },
    { kind: 'remove', expr: '(4 * 5) + 3 * (6 + 2)' },
    { kind: 'compare', left: '37 - 19 + 11', right: '37 - (19 + 11)' },
    { kind: 'compare', left: '48 + 35 - 16', right: '48 + (35 - 16)' },
    { kind: 'compare', left: '6 + 4 * 5', right: '(6 + 4) * 5' },
  ],
  ranks: [[0.9, 'Klammer-Profi'], [0.7, 'Rechenbaum-Meister'], [0.45, 'Klammer-Entdecker'], [0, 'Klammer-Lehrling']],
};
