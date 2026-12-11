'use strict';

(function (global) {
  function shuf(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function clamp(min, max, val) {
    return Math.min(max, Math.max(min, val));
  }

  const WARMUP_RULE = (r, c) => ({ s: r, n: c + 1, f: 0, z: 1 });

  const RULES = [
    (r, c) => ({ s: c, n: r + 1, f: 0, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: c + 1, f: 0, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: r + 1, f: c, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: (r + 2 * c) % 3 + 1, f: r, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: (r + 2 * c) % 3 + 1, f: (2 * r + c) % 3, z: c % 2 }),
    (r, c) => ({ s: r, n: (r + c) % 3 + 1, f: c, z: 1 }),
    (r, c) => ({ s: (2 * r + c) % 3, n: c + 1, f: r, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: 3 - r, f: (r + c) % 3, z: 1 }),
    (r, c) => ({ s: c, n: (r + c) % 3 + 1, f: (r + 2 * c) % 3, z: r % 2 }),
    (r, c) => ({ s: (r + 2 * c) % 3, n: (2 * r + c) % 3 + 1, f: 0, z: (r + c) % 2 }),
    (r, c) => ({ s: r, n: 3 - c, f: (r + c) % 3, z: c % 2 }),
    (r, c) => ({ s: (2 * r + c) % 3, n: (r + c) % 3 + 1, f: (2 * r + 2 * c) % 3, z: (r + c) % 2 }),
    (r, c) => ({ s: 2 - c, n: (r + c) % 3 + 1, f: 2 - r, z: 1 }),
    (r, c) => ({ s: (r + 2 * c) % 3, n: 3 - r, f: (2 * r + c) % 3, z: (r + 1) % 2 }),
    (r, c) => ({ s: (2 * r + 2 * c) % 3, n: (r + c) % 3 + 1, f: c, z: (c + 1) % 2 }),
    (r, c) => ({ s: 2 - r, n: (2 * r + c) % 3 + 1, f: (r + 2 * c) % 3, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: 3 - c, f: (2 * r + c) % 3, z: (r + c) % 2 }),
    (r, c) => ({ s: (2 * r + c) % 3, n: (2 * r + 2 * c) % 3 + 1, f: (r + c) % 3, z: r % 2 }),
    (r, c) => ({ s: (r + 2 * c) % 3, n: r + 1, f: (c + 1) % 3, z: 1 }),
    (r, c) => ({ s: (2 * r + c) % 3, n: 3 - c, f: (r + 1) % 3, z: 1 }),
    (r, c) => ({ s: (r + c) % 3, n: (2 * r + c) % 3 + 1, f: (2 * c + r) % 3, z: (r + 1) % 2 }),
    (r, c) => ({ s: 2 - r, n: 3 - c, f: (r + c) % 3, z: 1 }),
    (r, c) => ({ s: 2 - c, n: (2 * r + c) % 3 + 1, f: (r + c) % 3, z: (c + 1) % 2 }),
    (r, c) => ({ s: (r + 1) % 3, n: (r + c) % 3 + 1, f: 2 - c, z: 1 }),
    (r, c) => ({ s: (c + 1) % 3, n: (2 * r + 2 * c) % 3 + 1, f: r, z: 1 }),
    (r, c) => ({ s: (2 * r + 2 * c) % 3, n: r + 1, f: (2 * r + c) % 3, z: (r + c) % 2 }),
    (r, c) => ({ s: (r + c) % 3, n: (r + c) % 3 + 1, f: 2 - r, z: c % 2 }),
    (r, c) => ({ s: (2 * r + c) % 3, n: (r + 2 * c) % 3 + 1, f: (c + 2) % 3, z: 1 }),
    (r, c) => ({ s: c, n: 3 - r, f: (r + 2 * c) % 3, z: (r + 1) % 2 }),
    (r, c) => ({ s: r, n: (2 * r + c) % 3 + 1, f: (2 * r + 2 * c) % 3, z: (c + 1) % 2 }),
    (r, c) => ({ s: (r + 2 * c) % 3, n: (r + c) % 3 + 1, f: (2 * r + 2 * c) % 3, z: 1 })
  ];

  const mxKey = (a) => [a.s, a.n, a.f, a.z].join();

  function renderMatrixCell(a) {
    const P = { 1: [[30, 30]], 2: [[19, 30], [41, 30]], 3: [[30, 17], [18, 41], [42, 41]] }[a.n];
    const r = (a.n === 1 ? 15 : 10) * (a.z ? 1 : 0.7);
    const g = P.map(([x, y]) => (
      a.s === 0
        ? `<circle cx="${x}" cy="${y}" r="${r}"/>`
        : a.s === 1
          ? `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}"/>`
          : `<polygon points="${x},${y - r} ${x + r},${y + r} ${x - r},${y + r}"/>`
    )).join('');
    return `<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="${['none', 'currentColor', 'url(#h)'][a.f]}" stroke="currentColor" stroke-width="2">${g}</g></svg>`;
  }

  function mutateAttr(a, ...keys) {
    const b = { ...a };
    keys.forEach((x) => {
      b[x] = x === 's' ? (b.s + 1) % 3 : x === 'n' ? (b.n % 3) + 1 : x === 'f' ? (b.f + 1) % 3 : 1 - b.z;
    });
    return b;
  }

  function generateDigitString(len) {
    const capped = clamp(2, 9, len);
    let s = '';
    while (s.length < capped) {
      const d = 1 + Math.floor(Math.random() * 9);
      if (s.slice(-1) !== String(d) && !s.includes(String(d))) s += d;
    }
    return s;
  }

  function generateGridCells(count) {
    const capped = clamp(2, 20, count);
    return shuf([...Array(25).keys()]).slice(0, capped);
  }

  function mc(secName, secDesc, k, t, q, ok, bad) {
    const o = shuf([ok, ...bad]);
    return { secName, secDesc, k, t, type: 'mc', q, o, a: o.indexOf(ok) };
  }

  function mx(secName, secDesc, k, ruleIdx, t = 90) {
    const f = RULES[ruleIdx % RULES.length];
    const ans = f(2, 2);
    const o = shuf([
      ans,
      mutateAttr(ans, 's'),
      mutateAttr(ans, 'n'),
      mutateAttr(ans, 'f'),
      mutateAttr(ans, 'z'),
      mutateAttr(ans, 's', 'n')
    ]);
    return { secName, secDesc, k, t, type: 'mx', f, o, a: o.findIndex((x) => mxKey(x) === mxKey(ans)) };
  }

  function digitItem(secName, secDesc, k, len, rev = false) {
    return { secName, secDesc, k, type: 'digit', s: generateDigitString(len), rev };
  }

  function gridItem(secName, secDesc, k, count, ms) {
    return { secName, secDesc, k, type: 'grid', cells: generateGridCells(count), ms };
  }

  function stroopItem(secName, secDesc, k, t, word, inkName, shapeWord, shape, ask) {
    const palette = {
      BLUE: '#007aff',
      RED: '#ff3b30',
      GREEN: '#30d158',
      AMBER: '#ff9f0a'
    };
    const colorChoices = ['BLUE', 'RED', 'GREEN', 'AMBER'];
    const shapeChoices = ['CIRCLE', 'SQUARE', 'TRIANGLE', 'DIAMOND'];
    const o = shuf(colorChoices);
    const shapeO = shuf(shapeChoices);
    const colorCorrect = ask === 'TARGET' ? inkName : word;
    const shapeCorrect = ask === 'TARGET' ? shape : shapeWord;
    return {
      secName,
      secDesc,
      k,
      t,
      type: 'stroop',
      word,
      inkName,
      inkColor: palette[inkName],
      shapeWord,
      shape,
      ask,
      o,
      a: o.indexOf(colorCorrect),
      shapeO,
      shapeA: shapeO.indexOf(shapeCorrect)
    };
  }

  function buildStroopBlock(secName, secDesc) {
    const colors = ['BLUE', 'RED', 'GREEN', 'AMBER'];
    const shapes = ['CIRCLE', 'SQUARE', 'TRIANGLE', 'DIAMOND'];
    const asks = shuf(['TARGET', 'TARGET', 'TARGET', 'TARGET', 'TARGET', 'WORD', 'WORD', 'WORD']);
    const out = [];
    for (let i = 0; i < 8; i++) {
      const word = colors[Math.floor(Math.random() * colors.length)];
      const inkName = shuf(colors.filter((c) => c !== word))[0];
      const shapeWord = shapes[Math.floor(Math.random() * shapes.length)];
      const shape = shuf(shapes.filter((s) => s !== shapeWord))[0];
      const k = Math.floor(i / 2);
      const t = i < 4 ? 10 : 9;
      out.push(stroopItem(secName, secDesc, k, t, word, inkName, shapeWord, shape, asks[i]));
    }
    return out;
  }

  /* ==========================================================================
     1. Full Cognitive Battery (48 items, 8 domains)
     ========================================================================== */

  const STUDY_WORDS_12 = [
    'lantern', 'orchard', 'velvet', 'thistle', 'marble', 'compass',
    'harbor', 'ember', 'parchment', 'anchor', 'glacier', 'cypress'
  ];

  function buildFullCognitive() {
    const S = [
      { n: 'Pattern logic', d: 'Find the missing piece of each 3×3 grid across rows and columns.' },
      { n: 'Sequence reasoning', d: 'Identify the rule behind each sequence and select what comes next.' },
      { n: 'Verbal knowledge', d: 'Word meanings, analogies, and semantic relationships.' },
      { n: 'Working memory', d: 'Digits appear one at a time. Type them back forward or reversed as asked.' },
      { n: 'Spatial memory', d: 'A pattern flashes on a 5×5 board. Tap the matching squares.' },
      { n: 'Deductive reasoning', d: 'Formal logic puzzles. Read every premise carefully.' },
      { n: 'Processing speed', d: 'Rapid comparisons and calculations under tight time limits.' },
      { n: 'Delayed recall', d: 'Identify the words from the twelve-word study list shown at the start.' }
    ];

    const items = [
      { type: 'study-words', secName: 'Memory encoding', secDesc: 'Memorize these twelve words.', words: shuf(STUDY_WORDS_12), waitSec: 30 }
    ];

    [0, 1, 2, 3, 4, 5].forEach((ruleIdx, k) => items.push(mx(S[0].n, S[0].d, k, ruleIdx, 90)));

    items.push(mc(S[1].n, S[1].d, 0, 45, '3, 6, 9, 12, ?', '15', ['14', '16', '18']));
    items.push(mc(S[1].n, S[1].d, 1, 55, '2, 6, 12, 20, 30, ?', '42', ['40', '38', '44']));
    items.push(mc(S[1].n, S[1].d, 2, 60, '1, 2, 6, 24, 120, ?', '720', ['240', '600', '840']));
    items.push(mc(S[1].n, S[1].d, 3, 70, '1, 3, 2, 6, 5, 15, 14, ?', '42', ['28', '43', '30']));
    items.push(mc(S[1].n, S[1].d, 3, 70, 'A, C, F, J, O, ?', 'U', ['T', 'V', 'W']));
    items.push(mc(S[1].n, S[1].d, 4, 75, '3, 7, 16, 35, 74, ?', '153', ['148', '151', '155']));

    items.push(mc(S[2].n, S[2].d, 0, 35, 'EPHEMERAL most nearly means:', 'short-lived', ['ancient', 'fragile', 'beautiful']));
    items.push(mc(S[2].n, S[2].d, 1, 40, 'Thermometer is to temperature as barometer is to:', 'pressure', ['altitude', 'wind', 'humidity']));
    items.push(mc(S[2].n, S[2].d, 2, 40, 'OBSEQUIOUS most nearly means:', 'excessively eager to please', ['openly hostile', 'quietly secretive', 'easily confused']));
    items.push(mc(S[2].n, S[2].d, 2, 40, 'Verbose is to terse as frugal is to:', 'lavish', ['careful', 'poor', 'generous']));
    items.push(mc(S[2].n, S[2].d, 3, 40, 'PELLUCID most nearly means:', 'transparently clear', ['deeply colored', 'slightly damp', 'smoothly polished']));
    items.push(mc(S[2].n, S[2].d, 4, 45, 'RECALCITRANT most nearly means:', 'stubbornly resistant to authority', ['eager to compromise', 'physically exhausted', 'chronically forgetful']));

    [[5, false], [6, false], [7, false], [4, true], [5, true], [7, true]].forEach(([len, rev], k) => {
      items.push(digitItem(S[3].n, S[3].d, k, len, rev));
    });

    [4, 5, 5, 6, 7, 8].forEach((count, k) => {
      items.push(gridItem(S[4].n, S[4].d, k, count, 1500 + count * 250));
    });

    items.push(mc(S[5].n, S[5].d, 0, 55, 'All bloops are razzies. All razzies are lazzies.\nAre all bloops definitely lazzies?', 'Yes', ['No', 'Cannot be determined']));
    items.push(mc(S[5].n, S[5].d, 1, 60, 'Some artists are musicians. All musicians are curious.\nWhich statement must be true?', 'Some artists are curious', ['All artists are curious', 'Some curious people are not artists', 'No musicians are artists']));
    items.push(mc(S[5].n, S[5].d, 2, 70, 'Ann is taller than Ben. Cara is shorter than Ben. Dev is taller than Ann.\nWho is second shortest?', 'Ben', ['Ann', 'Cara', 'Dev']));
    items.push(mc(S[5].n, S[5].d, 2, 70, 'If it rains, the match is cancelled. The match was not cancelled.\nWhat follows?', 'It did not rain', ['It rained', 'It might have rained', 'Nothing can be said']));
    items.push(mc(S[5].n, S[5].d, 3, 85, 'Every club member plays chess, go, or both. 12 play chess, 9 play go, and 5 play both.\nHow many members are there?', '16', ['21', '14', '26']));
    items.push(mc(S[5].n, S[5].d, 4, 85, 'Exactly one of A, B, C is telling the truth.\nA says: "B is lying." B says: "C is lying." C says: "A and B are both lying."\nWho tells the truth?', 'B', ['A', 'C', 'None of them']));

    items.push(mc(S[6].n, S[6].d, 0, 8, '17 + 26 = ?', '43', ['41', '44', '53']));
    items.push(mc(S[6].n, S[6].d, 1, 9, '9 × 7 − 15 = ?', '48', ['42', '54', '51']));
    items.push(mc(S[6].n, S[6].d, 1, 10, 'Which is largest?', '3 × 19', ['7 × 8', '9 × 6', '4 × 13']));
    items.push(mc(S[6].n, S[6].d, 2, 14, 'How many pairs are identical?\n4829 – 4829\n7316 – 7361\n5502 – 5502\n1938 – 1983', '2', ['1', '3', '4']));
    items.push(mc(S[6].n, S[6].d, 3, 16, 'Count every letter E:\nPERCEPTION EXCEEDED EXPECTATION', '8', ['6', '7', '9']));
    items.push(mc(S[6].n, S[6].d, 3, 12, '144 ÷ 12 + 19 = ?', '31', ['29', '33', '35']));

    const recallSets = [
      ['lantern', 'lamp', 'candle', 'torch'],
      ['orchard', 'garden', 'meadow', 'vineyard'],
      ['velvet', 'silk', 'satin', 'linen'],
      ['thistle', 'nettle', 'bramble', 'clover'],
      ['parchment', 'scroll', 'vellum', 'papyrus'],
      ['glacier', 'iceberg', 'tundra', 'fjord']
    ];
    recallSets.forEach((f, k) => items.push(mc(S[7].n, S[7].d, k, 25, 'Which word was on your list?', f[0], f.slice(1))));

    return items;
  }

  /* ==========================================================================
     2. General & Specific Reasoning (36 items, 3 factors)
     ========================================================================== */

  function buildGeneralSpecific() {
    const gDesc = 'Abstract relational induction across patterns and symbolic structures.';
    const s1Desc = 'Quantitative sequences, algebraic modeling, and numerical inference.';
    const s2Desc = 'Lexical precision, verbal analogies, and semantic discrimination.';

    return [
      mx('General Reasoning (g)', gDesc, 0, 6, 75),
      mx('General Reasoning (g)', gDesc, 1, 7, 75),
      mx('General Reasoning (g)', gDesc, 2, 8, 80),
      mx('General Reasoning (g)', gDesc, 2, 9, 85),
      mx('General Reasoning (g)', gDesc, 3, 10, 85),
      mx('General Reasoning (g)', gDesc, 4, 11, 90),
      mc('General Reasoning (g)', gDesc, 1, 55, '2, 5, 11, 23, 47, ?', '95', ['89', '93', '97']),
      mc('General Reasoning (g)', gDesc, 2, 60, 'Z, X, U, Q, L, ?', 'F', ['E', 'G', 'H']),
      mc('General Reasoning (g)', gDesc, 2, 60, '1, 4, 9, 16, 25, 36, ?', '49', ['45', '48', '52']),
      mc('General Reasoning (g)', gDesc, 3, 65, 'AZ, CX, EV, GT, ?', 'IR', ['IQ', 'JQ', 'HS']),
      mc('General Reasoning (g)', gDesc, 3, 70, 'If * transforms (a, b) into a² − b, what is (5, (3, 2))?', '18', ['19', '21', '23']),
      mc('General Reasoning (g)', gDesc, 4, 75, '2, 3, 5, 9, 17, 33, 65, ?', '129', ['127', '131', '133']),

      mc('Specific Quantitative (s1)', s1Desc, 0, 45, '3, 5, 9, 17, 33, ?', '65', ['57', '63', '67']),
      mc('Specific Quantitative (s1)', s1Desc, 1, 50, 'If 3x + 7 = 2x + 19, what is 2x − 5?', '19', ['17', '21', '24']),
      mc('Specific Quantitative (s1)', s1Desc, 2, 60, 'A train travels 180 km at 60 km/h and returns 180 km at 90 km/h.\nAverage speed for the round trip?', '72 km/h', ['75 km/h', '70 km/h', '78 km/h']),
      mc('Specific Quantitative (s1)', s1Desc, 2, 50, 'What is the remainder when 7³ is divided by 9?', '1', ['3', '4', '7']),
      mc('Specific Quantitative (s1)', s1Desc, 2, 50, 'Each term is the sum of the two preceding terms:\n2, 5, 7, 12, 19, 31, ?', '50', ['43', '48', '52']),
      mc('Specific Quantitative (s1)', s1Desc, 2, 50, 'If 40% of a number is 28, what is 75% of that number?', '52.5', ['49', '54', '56']),
      mc('Specific Quantitative (s1)', s1Desc, 1, 45, 'The ratio of boys to girls is 3 : 5. If there are 40 students total, how many are girls?', '25', ['15', '20', '30']),
      mc('Specific Quantitative (s1)', s1Desc, 2, 55, 'A price rises by 25% and is then discounted by 20%.\nNet change from the original price?', '0% (unchanged)', ['+5%', '-5%', '+2%']),
      mc('Specific Quantitative (s1)', s1Desc, 3, 60, 'Sum of all integers from 1 to 20 inclusive?', '210', ['190', '200', '220']),
      mc('Specific Quantitative (s1)', s1Desc, 3, 60, 'If 2^x = 32 and 3^y = 27, what is x + y?', '8', ['7', '9', '10']),
      mc('Specific Quantitative (s1)', s1Desc, 3, 65, 'A rectangle has perimeter 34 cm and area 60 cm².\nLength of its longer side?', '12 cm', ['10 cm', '15 cm', '14 cm']),
      mc('Specific Quantitative (s1)', s1Desc, 4, 70, 'How many positive integers below 100 are divisible by both 4 and 6?', '8', ['6', '7', '9']),

      mc('Specific Verbal (s2)', s2Desc, 0, 35, 'LACONIC most nearly means:', 'using very few words', ['filled with anger', 'excessively ornate', 'chronically indecisive']),
      mc('Specific Verbal (s2)', s2Desc, 1, 40, 'Architect is to blueprint as composer is to:', 'score', ['instrument', 'auditorium', 'applause']),
      mc('Specific Verbal (s2)', s2Desc, 1, 40, 'Which word does NOT belong with the others conceptually?', 'anecdote', ['axiom', 'theorem', 'postulate']),
      mc('Specific Verbal (s2)', s2Desc, 2, 40, 'EQUIVOCAL most nearly means:', 'open to more than one interpretation', ['perfectly balanced', 'strictly literal', 'universally praised']),
      mc('Specific Verbal (s2)', s2Desc, 2, 45, 'Mitigate is to intensify as candid is to:', 'evasive', ['blunt', 'sincere', 'articulate']),
      mc('Specific Verbal (s2)', s2Desc, 3, 45, 'Which pair shares the same relationship as "catalyst : reaction"?', 'spark : combustion', ['shadow : sunlight', 'anchor : harbor', 'echo : canyon']),
      mc('Specific Verbal (s2)', s2Desc, 1, 40, 'FASTIDIOUS most nearly means:', 'attentive to fine detail', ['moving rapidly', 'easily frightened', 'loudly boastful']),
      mc('Specific Verbal (s2)', s2Desc, 2, 40, 'Antidote is to poison as balm is to:', 'pain', ['wound', 'herb', 'medicine']),
      mc('Specific Verbal (s2)', s2Desc, 2, 45, 'Which word is opposite in meaning to "ephemeral"?', 'perpetual', ['transient', 'delicate', 'obscure']),
      mc('Specific Verbal (s2)', s2Desc, 3, 45, 'SOLIPSISTIC most nearly means:', 'centered solely on the self', ['economically frugal', 'scientifically rigorous', 'socially adaptable']),
      mc('Specific Verbal (s2)', s2Desc, 3, 45, 'Opaque is to translucent as rigid is to:', 'supple', ['brittle', 'heavy', 'solid']),
      mc('Specific Verbal (s2)', s2Desc, 4, 45, 'Which pair shares the relationship of "epilogue : novel"?', 'coda : symphony', ['preface : chapter', 'stanza : poem', 'index : margin'])
    ];
  }

  /* ==========================================================================
     3. Core Mental Abilities (35 scored items, 7 domains)
     ========================================================================== */

  function buildCoreAbilities() {
    const V = 'Verbal Comprehension (V)';
    const W = 'Word Fluency (W)';
    const N = 'Number Facility (N)';
    const S = 'Spatial Visualization (S)';
    const M = 'Associative Memory (M)';
    const P = 'Perceptual Speed (P)';
    const R = 'Inductive Reasoning (R)';

    const pairs = [
      ['CEDAR', '47'], ['PRISM', '83'], ['QUARTZ', '29'], ['FALCON', '64'], ['BASALT', '91'],
      ['COBALT', '52'], ['LUMEN', '38'], ['ANCHOR', '76'], ['VELVET', '14'], ['ZENITH', '95']
    ];

    return [
      mc(V, 'Vocabulary comprehension and semantic precision.', 0, 35, 'ASCETIC most nearly means:', 'practicing strict self-denial', ['deeply artistic', 'politically neutral', 'physically fragile']),
      mc(V, 'Vocabulary comprehension and semantic precision.', 1, 40, 'Conjecture is to proof as suspicion is to:', 'evidence', ['verdict', 'rumor', 'motive']),
      mc(V, 'Vocabulary comprehension and semantic precision.', 2, 40, 'In "Her terse reply foreclosed further debate," "foreclosed" most nearly means:', 'ruled out', ['invited', 'summarized', 'delayed']),
      mc(V, 'Vocabulary comprehension and semantic precision.', 2, 40, 'INTRANSIGENT most nearly means:', 'unwilling to compromise', ['briefly passing', 'widely celebrated', 'easily distracted']),
      mc(V, 'Vocabulary comprehension and semantic precision.', 3, 45, 'Prosaic is to poetic as mundane is to:', 'sublime', ['ordinary', 'earthly', 'tedious']),

      mc(W, 'Rapid lexical assembly under orthographic constraints.', 1, 25, 'Which option uses ALL and ONLY the letters of C-A-S-T-L-E?', 'CLEATS', ['CASTERS', 'STABLES', 'CATTLE']),
      mc(W, 'Rapid lexical assembly under orthographic constraints.', 2, 25, 'Which word begins with P, ends with S, and has no repeated letters?', 'PLANTS', ['PAPERS', 'PRISMS', 'PROOFS']),
      mc(W, 'Rapid lexical assembly under orthographic constraints.', 2, 25, 'Which word follows SNOW and precedes ROOM to form two common compound words?', 'BALL', ['FLAKE', 'MAN', 'FALL']),
      mc(W, 'Rapid lexical assembly under orthographic constraints.', 2, 25, 'Which option uses ALL and ONLY the letters of S-I-L-E-N-T?', 'LISTEN', ['INLETS', 'TINSEL', 'TENSE']),
      mc(W, 'Rapid lexical assembly under orthographic constraints.', 3, 25, 'Which four-letter word follows WATER and precedes STONE to form two valid compound words?', 'MILL', ['MARK', 'FALL', 'LINE']),

      mc(N, 'Speed and accuracy of numerical operations.', 0, 15, '18 × 15 − 30 = ?', '240', ['210', '255', '270']),
      mc(N, 'Speed and accuracy of numerical operations.', 1, 15, '64 ÷ 0.25 = ?', '256', ['16', '128', '512']),
      mc(N, 'Speed and accuracy of numerical operations.', 2, 18, 'Which expression equals 144?', '12 × 13 − 12', ['16 × 8', '19 × 7', '11 × 14']),
      mc(N, 'Speed and accuracy of numerical operations.', 2, 16, '37 × 3 + 19 = ?', '130', ['120', '128', '132']),
      mc(N, 'Speed and accuracy of numerical operations.', 3, 18, '15% of 240 + 14 = ?', '50', ['46', '48', '52']),

      mx(S, 'Mental rotation and 2D/3D spatial transformation.', 1, 12, 75),
      mx(S, 'Mental rotation and 2D/3D spatial transformation.', 2, 13, 75),
      mx(S, 'Mental rotation and 2D/3D spatial transformation.', 3, 14, 80),
      mc(S, 'Mental rotation and 2D/3D spatial transformation.', 2, 60, 'A 3×3×3 cube is painted blue on all outer faces, then sliced into 27 unit cubes.\nHow many unit cubes have paint on EXACTLY two faces?', '12', ['8', '6', '24']),
      mc(S, 'Mental rotation and 2D/3D spatial transformation.', 3, 60, 'In the same painted 3×3×3 cube cut into 27 unit cubes, how many unit cubes have ZERO painted faces?', '1', ['0', '3', '6']),

      { type: 'study-pairs', secName: M, secDesc: 'Memorize these ten word–number pairs before recall.', pairs, waitSec: 24 },
      mc(M, 'Paired-associate recall.', 1, 20, 'Which number was paired with PRISM?', '83', ['47', '64', '91']),
      mc(M, 'Paired-associate recall.', 1, 20, 'Which word was paired with 29?', 'QUARTZ', ['CEDAR', 'BASALT', 'COBALT']),
      mc(M, 'Paired-associate recall.', 2, 20, 'Which number was paired with FALCON?', '64', ['52', '83', '47']),
      mc(M, 'Paired-associate recall.', 2, 20, 'Which word was paired with 76?', 'ANCHOR', ['LUMEN', 'VELVET', 'ZENITH']),
      mc(M, 'Paired-associate recall.', 3, 20, 'Which number was paired with LUMEN?', '38', ['14', '52', '95']),

      mc(P, 'Rapid visual scanning and symbol comparison.', 0, 14, 'How many pairs are exact matches?\nXQ74-M9  |  XQ74-M9\nKL28-P3  |  KL82-P3\nVN90-R4  |  VN90-R4\nZT51-W6  |  ZT51-V6', '2', ['1', '3', '4']),
      mc(P, 'Rapid visual scanning and symbol comparison.', 1, 14, 'Using key A=1, B=3, C=5, D=7, what is the code for C-A-D-B?', '5-1-7-3', ['5-3-7-1', '3-1-7-5', '7-1-5-3']),
      mc(P, 'Rapid visual scanning and symbol comparison.', 2, 15, 'Count every digit "7":\n7147 9721 3774 8072 7913', '7', ['5', '6', '8']),
      mc(P, 'Rapid visual scanning and symbol comparison.', 2, 14, 'How many pairs are identical?\nB9K2  |  B9K2\nM4P7  |  M4P7\nR8T1  |  R8T7\nW3Q5  |  W3Q5', '3', ['1', '2', '4']),
      mc(P, 'Rapid visual scanning and symbol comparison.', 3, 15, 'Count every letter "M":\nMINIMUM MOMENTUM COMMEMORATE', '7', ['5', '6', '8']),

      mc(R, 'Deriving general rules from structured instances.', 1, 50, '4, 9, 19, 39, 79, ?', '159', ['119', '139', '169']),
      mc(R, 'Deriving general rules from structured instances.', 2, 60, 'B2, D6, G12, K20, ?', 'P30', ['O28', 'P28', 'Q30']),
      mc(R, 'Deriving general rules from structured instances.', 3, 60, '1, 4, 27, 256, ?', '3125', ['1024', '1296', '6250']),
      mc(R, 'Deriving general rules from structured instances.', 2, 55, '7, 10, 16, 28, 52, ?', '100', ['88', '96', '104']),
      mc(R, 'Deriving general rules from structured instances.', 3, 60, 'J, F, M, A, M, J, ?', 'J', ['A', 'S', 'O'])
    ];
  }

  /* ==========================================================================
     4. Cognitive Processing (32 items, 4 PASS processes)
     ========================================================================== */

  function buildCognitiveProcessing() {
    const PL = 'Planning';
    const AT = 'Attention';
    const SI = 'Simultaneous Processing';
    const SU = 'Successive Processing';

    return [
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 0, 45, 'Four tasks take A=4m, B=2m, C=7m, D=3m on one processor.\nWhich order minimizes average completion time?', 'B, D, A, C', ['C, A, D, B', 'A, B, C, D', 'D, B, C, A']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 1, 55, 'Start at S and visit X, Y, Z.\nDistances: S–X=4, S–Y=6, X–Y=3, X–Z=8, Y–Z=2.\nShortest total route?', 'S → X → Y → Z (9)', ['S → Y → Z → X (16)', 'S → X → Z → Y (14)', 'S → Y → X → Z (17)']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 1, 50, 'Prerequisites: M before N, N before P, Q before P; R has none.\nWhich order is valid?', 'R, M, Q, N, P', ['M, P, N, Q, R', 'Q, N, P, M, R', 'N, M, Q, P, R']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 2, 60, 'Three people cross a bridge at night with 1 torch (max 2 at once).\nTimes: 1m, 2m, 5m. Minimum total crossing time?', '8 minutes', ['7 minutes', '9 minutes', '10 minutes']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 2, 55, 'You have 8 identical-looking coins; one is heavier. Using a balance scale, what is the minimum weighings guaranteed to find it?', '2', ['1', '3', '4']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 2, 50, 'In a sorted list of 1,000 items, what is the worst-case number of comparisons for binary search?', '10', ['8', '16', '500']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 3, 60, 'Jobs require: X (3h, due 4h), Y (2h, due 2h), Z (4h, due 9h).\nWhich schedule meets every deadline?', 'Y, X, Z', ['X, Y, Z', 'Z, Y, X', 'X, Z, Y']),
      mc(PL, 'Strategic sequencing, constraint scheduling, and optimization.', 3, 60, 'A courier must deliver packages at floors 2, 7, 4, 9 starting from 1.\nWhat total floor distance is traveled on the optimal one-way ascent?', '8 floors', ['10 floors', '12 floors', '14 floors']),

      ...buildStroopBlock(AT, 'Selective attention and cognitive interference control.'),

      mx(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 1, 15, 75),
      mx(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 2, 16, 80),
      mx(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 2, 17, 80),
      mx(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 3, 18, 85),
      mc(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 2, 65, 'Five books sit left-to-right. History is immediately left of Physics. Biology is at one end. Chemistry sits between Physics and Economics. Economics is not at either end.\nWhich book is 3rd?', 'Chemistry', ['Physics', 'Economics', 'History']),
      mc(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 2, 50, 'North of Alpha is Beta. East of Beta is Gamma. South of Gamma is Delta, at Alpha’s latitude.\nDirection of Alpha from Delta?', 'West', ['East', 'North', 'South']),
      mc(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 3, 65, 'Four houses in a row are Red, Blue, Green, Yellow. Red is left of Blue. Yellow is not next to Red. Green is between Red and Blue.\nWhich house is on the far left?', 'Red', ['Blue', 'Green', 'Yellow']),
      mc(SI, 'Integrating parallel stimuli into unified spatial and relational wholes.', 3, 60, 'In a circle of 4 people (N, E, S, W), Alice sits opposite Bob. Carol sits immediately clockwise from Alice.\nWho sits opposite Carol?', 'Dave', ['Alice', 'Bob', 'No one']),

      digitItem(SU, 'Serial order retention and sequential step execution.', 0, 5, false),
      digitItem(SU, 'Serial order retention and sequential step execution.', 1, 6, false),
      digitItem(SU, 'Serial order retention and sequential step execution.', 2, 7, false),
      digitItem(SU, 'Serial order retention and sequential step execution.', 3, 8, false),
      mc(SU, 'Serial order retention and sequential step execution.', 1, 40, 'Apply in strict order to "AB12":\n(1) Reverse string\n(2) Replace "1" with "9"\n(3) Append "X"', '29BAX', ['BA92X', '21BAX', 'X29BA']),
      mc(SU, 'Serial order retention and sequential step execution.', 1, 35, 'Start at 4.\n1. Multiply by 3\n2. Subtract 2\n3. Divide by 2\n4. Add 7', '12', ['10', '11', '14']),
      mc(SU, 'Serial order retention and sequential step execution.', 2, 45, 'Apply in order to [3, 5, 8]:\n(1) Double each element\n(2) Remove the middle element\n(3) Sum remaining elements', '22', ['16', '26', '32']),
      mc(SU, 'Serial order retention and sequential step execution.', 3, 45, 'Encode "CAT" by shifting each letter +2 in the alphabet (A→C, B→D...):', 'ECV', ['DBU', 'ECW', 'FDW'])
    ];
  }

  /* ==========================================================================
     5. Triarchic Reasoning (36 items, 3 dimensions)
     ========================================================================== */

  function buildTriarchic() {
    const AN = 'Analytical';
    const CR = 'Creative';
    const PR = 'Practical';

    return [
      mx(AN, 'Componential evaluation, deduction, and formal analysis.', 1, 19, 75),
      mx(AN, 'Componential evaluation, deduction, and formal analysis.', 2, 20, 80),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 0, 45, 'No reptiles are warm-blooded. All snakes are reptiles.\nWhich conclusion is logically certain?', 'No snakes are warm-blooded', ['Some snakes are warm-blooded', 'All cold-blooded animals are snakes', 'Some reptiles are not snakes']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 1, 40, 'A cluster processes 240 requests in 6 seconds at steady throughput.\nRequests processed in 15 seconds?', '600', ['480', '540', '720']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 2, 55, '"Bike ridership doubled after adding protected lanes; therefore protected lanes caused the increase."\nRequired assumption?', 'No unrelated factor independently doubled ridership in that period', ['Bike prices stayed constant', 'Pedestrian traffic decreased', 'Every rider used the new lanes']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 2, 50, 'P scored higher than Q. R scored lower than S. Q scored higher than S.\nWhich prototype scored lowest?', 'R', ['P', 'Q', 'S']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 1, 45, 'If a number is divisible by 6, it is divisible by 3. Number N is NOT divisible by 3.\nWhat follows?', 'N is not divisible by 6', ['N is odd', 'N is prime', 'N is divisible by 2']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 2, 50, 'In a survey, 60% chose A and 55% chose B (everyone chose at least one).\nWhat percentage chose BOTH A and B?', '15%', ['5%', '10%', '20%']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 2, 55, 'Four witnesses give statements; only one lies.\n1: "It was rainy."\n2: "It was sunny."\n3: "1 or 2 is right."\n4: "3 is telling the truth."\nWhich statement is false?', 'Statement 1 or 2 (not 3 or 4)', ['Statement 3', 'Statement 4', 'All four']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 3, 60, 'A tank fills in 6 hours via Pipe A and drains in 12 hours via Pipe B.\nIf both open together, how long to fill from empty?', '12 hours', ['8 hours', '9 hours', '18 hours']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 3, 55, 'Which statement is logically equivalent to "If X, then Y"?', 'If not Y, then not X', ['If Y, then X', 'If not X, then not Y', 'X and not Y']),
      mc(AN, 'Componential evaluation, deduction, and formal analysis.', 3, 60, 'Average of five numbers is 24. Removing one number lowers the average to 20.\nWhat was the removed number?', '40', ['32', '36', '44']),

      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 1, 55, 'On Aurelia, "glim" objects are blue before 2050 and green from 2050 onward, while "plax" objects stay blue forever.\nObserving a blue rock in 2048 proves:', 'It could be either glim or plax', ['It must be glim', 'It must be plax', 'It will turn green in 2049']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 1, 40, 'Which single word connects ALL three:\nCRACKER · FLY · FIGHTER', 'FIRE', ['STAR', 'LIGHT', 'NIGHT']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 1, 40, 'Which single word connects ALL three:\nDUCK · FOLD · DOLLAR', 'BILL', ['PAPER', 'SILVER', 'GOLD']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 40, 'Which single word connects ALL three:\nBOARD · MAGIC · JACK', 'BLACK', ['WHITE', 'CARD', 'DARK']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 40, 'Which single word connects ALL three:\nRAIN · TIE · ARCH', 'BOW', ['DROP', 'BAND', 'RIBBON']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 40, 'Which single word connects ALL three:\nTIME · OUT · DOWN', 'BREAK', ['OVER', 'FALL', 'BACK']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 50, 'Before leaving on a 7-day trip, a bus driver gives his partner seven apples to keep a rival doctor away. What proverb explains this?', 'An apple a day keeps the doctor away', ['Too many cooks spoil the broth', 'A stitch in time saves nine', 'Look before you leap']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 55, 'Suppose "north" and "south" swap meanings, and "left" means "right".\nIf a map tells you to face true north and turn true west, which instruction describes that turn?', 'Face south and turn right', ['Face south and turn left', 'Face north and turn right', 'Face north and turn left']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 3, 55, 'Suppose every mammal lays eggs, and whales are mammals.\nUnder those counterfactual rules, what follows about whales?', 'Whales lay eggs', ['Whales live on land', 'Whales are reptiles', 'Whales are smaller than fish']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 2, 50, 'A windowless room has 3 switches outside and 3 bulbs inside. You may flip switches freely, then enter ONCE.\nHow can you identify every switch?', 'Turn switch 1 on for 5 min then off, turn switch 2 on, and enter to check lit vs warm vs cold', ['Flip all three switches and count flashes', 'Turn two switches on and guess the third', 'It is impossible in one entry']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 3, 50, 'Which metaphor best captures "technical debt" in software engineering?', 'Taking a high-interest loan to ship earlier, knowing refactoring adds compounding interest', ['Buying permanent hardware upfront', 'Deleting old archive logs', 'Running unit tests before commits']),
      mc(CR, 'Experiential novelty projection and remote conceptual synthesis.', 3, 55, 'Suppose gravity pushed objects UPWARD from dense masses rather than pulling them.\nWhat would happen to Earth’s atmosphere?', 'It would disperse rapidly into space rather than clinging to the surface', ['Oceans would freeze instantly', 'Mountains would double in height', 'Rain would fall sideways']),

      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 1, 50, 'A production service degrades 2 hours before a major demo. Telemetry points to a recent config change. Best first step?', 'Roll back the config change immediately to restore stability, then inspect root cause offline', ['Rewrite the service module from scratch', 'Cancel the demo before testing rollback', 'Wait 60 minutes to collect more logs']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 1, 50, 'Two engineers disagree on index design 48 hours before launch. Both meet latency targets. Best practical move?', 'Timebox a 20-minute tradeoff review, pick the reversible option, and document why', ['Escalate to executives for a vote', 'Delay launch by two weeks', 'Implement both designs in parallel']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 1, 50, 'A colleague sends vague updates ("making progress") on a blocking dependency. Most effective response?', 'Ask for the next concrete milestone and target completion timestamp in writing', ['Take over their task without asking', 'Ignore the dependency until launch day', 'Send daily public callouts']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 2, 50, 'You inherit a weekly report taking 3 hours manually, but leadership only reads one headline KPI. Best action?', 'Confirm only that KPI is needed, then automate just that metric', ['Continue the 3-hour manual process', 'Stop sending the report without notice', 'Rebuild the entire warehouse first']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 2, 50, 'A client demands an SLA you cannot meet without doubling infrastructure cost. Best negotiation response?', 'Present tiered SLA options showing exact cost tradeoffs or phased reliability targets', ['Accept the SLA silently and absorb the loss', 'Refuse the contract without alternatives', 'Promise best-effort without terms']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 1, 45, 'A recurring team meeting consistently runs 20 minutes over with no decisions made. Highest-leverage fix?', 'Require a written agenda with explicit decision owners 24 hours beforehand', ['Double the meeting duration', 'Cancel all team meetings permanently', 'Ban questions during the call']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 2, 50, 'You discover an error in a report you sent an executive 10 minutes ago. Best practical response?', 'Send an immediate brief correction noting the exact updated figure and impact', ['Wait to see if anyone notices', 'Blame the upstream data team', 'Resend silently without mentioning the change']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 2, 50, 'Two urgent requests arrive simultaneously from different departments with half a day available. What do you do first?', 'Clarify concrete deadlines and consequences with both, then escalate tradeoff if both remain immovable', ['Work on whichever arrived second', 'Split time 50/50 and deliver neither complete', 'Turn off notifications until done']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 2, 50, 'A new hire repeatedly asks questions already answered in internal docs. Best coaching habit?', 'Answer the immediate blocker, share the doc link, and invite them to flag gaps they find', ['Refuse to answer until they read all docs', 'Always answer verbally without sharing links', 'Report them to HR']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 3, 50, 'When scoping an unfamiliar feature with high uncertainty, which estimation strategy is most reliable?', 'Timebox a short spike prototype to uncover hidden unknowns before committing to a date', ['Multiply an arbitrary guess by 2', 'Commit to the optimistic best-case date', 'Defer scoping until code is complete']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 3, 50, 'A vendor demo looks flawless, but integration timelines seem aggressive. Most revealing due-diligence check?', 'Run a small proof-of-concept using your own messy sample data and inspect error handling', ['Rely solely on the vendor’s slide deck', 'Check only their marketing logo wall', 'Sign an annual contract with auto-renewal']),
      mc(PR, 'Contextual tacit knowledge and real-world adaptation.', 3, 50, 'An automated alert fires 40 times a week for benign spikes, causing engineers to ignore it. Best fix?', 'Tune thresholds or suppress known benign noise so every alert demands real action', ['Mute the alert channel completely', 'Add more people to the paging rotation', 'Keep it noisy to look vigilant'])
    ];
  }

  /* ==========================================================================
     6. Multiple Domains (36 items, 6 modalities)
     ========================================================================== */

  function buildMultipleDomains() {
    const LI = 'Linguistic';
    const LM = 'Logical-Mathematical';
    const SP = 'Spatial';
    const MU = 'Musical-Rhythmic';
    const IE = 'Interpersonal';
    const IA = 'Intrapersonal';

    return [
      mc(LI, 'Syntax, nuance, and semantic precision.', 0, 45, 'Which sentence avoids dangling-modifier ambiguity?', 'Walking through the archive, the historian noticed an unsigned letter.', ['Walking through the archive, an unsigned letter caught the historian’s eye.', 'Unsigned, the historian noticed a letter walking through the archive.', 'An unsigned letter, walking through the archive, noticed the historian.']),
      mc(LI, 'Syntax, nuance, and semantic precision.', 1, 40, 'PROLIX is to SUCCINCT as TURBID is to:', 'limpid', ['murky', 'dense', 'verbose']),
      mc(LI, 'Syntax, nuance, and semantic precision.', 1, 35, 'In formal usage, "disinterested" most accurately means:', 'impartial and unbiased', ['bored and apathetic', 'reluctant to act', 'uninformed']),
      mc(LI, 'Syntax, nuance, and semantic precision.', 2, 40, 'Which sentence uses "fewer" and "less" correctly?', 'Fewer attendees stayed, leaving less water in the dispenser.', ['Less attendees stayed, leaving fewer water in the dispenser.', 'Fewer water remained after less attendees arrived.', 'Less than ten people stayed, leaving fewer time.']),
      mc(LI, 'Syntax, nuance, and semantic precision.', 2, 40, 'PERNICIOUS most nearly means:', 'having a subtle, destructive effect', ['overly generous', 'strictly temporary', 'mechanically precise']),
      mc(LI, 'Syntax, nuance, and semantic precision.', 3, 45, 'Identify the pair that preserves the exact relationship of "iconoclast : tradition":', 'maverick : convention', ['disciple : doctrine', 'curator : museum', 'architect : foundation']),

      mc(LM, 'Probability, combinatorics, and formal deduction.', 1, 50, 'A fair 6-sided die is rolled twice.\nProbability that the sum is 11?', '1/18', ['1/12', '1/9', '1/36']),
      mc(LM, 'Probability, combinatorics, and formal deduction.', 1, 45, 'How many distinct 3-letter codes can be formed from {A, B, C, D} without repeating letters?', '24', ['12', '16', '64']),
      mc(LM, 'Probability, combinatorics, and formal deduction.', 2, 40, 'If p → q is true and q is false, what must follow?', 'p is false', ['p is true', 'p is unknown', 'q implies p']),
      mc(LM, 'Probability, combinatorics, and formal deduction.', 2, 50, 'How many subsets does a 4-element set {a, b, c, d} have (including empty set and itself)?', '16', ['8', '12', '24']),
      mc(LM, 'Probability, combinatorics, and formal deduction.', 2, 50, 'What is the greatest common divisor (GCD) of 84 and 120?', '12', ['6', '14', '24']),
      mc(LM, 'Probability, combinatorics, and formal deduction.', 3, 55, 'A bag holds 4 red and 6 blue marbles. Drawing 2 without replacement, probability BOTH are red?', '2/15', ['4/25', '1/5', '6/45']),

      mx(SP, 'Visual pattern synthesis, grid recall, and orientation.', 1, 21, 75),
      mx(SP, 'Visual pattern synthesis, grid recall, and orientation.', 2, 22, 80),
      gridItem(SP, 'Visual pattern synthesis, grid recall, and orientation.', 1, 5, 2400),
      gridItem(SP, 'Visual pattern synthesis, grid recall, and orientation.', 3, 7, 2800),
      mc(SP, 'Visual pattern synthesis, grid recall, and orientation.', 2, 50, 'Facing North, walk 10 m forward, turn 90° right, walk 10 m, turn 90° right, walk 5 m, turn 90° left.\nWhich direction are you facing?', 'East', ['North', 'South', 'West']),
      mc(SP, 'Visual pattern synthesis, grid recall, and orientation.', 3, 55, 'A square sheet of paper is folded in half vertically, then folded in half horizontally, and the folded center corner (where all folds meet) is snipped off.\nHow many holes appear when unfolded?', '1 center hole', ['2 holes', '4 corner holes', '8 holes']),

      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 0, 35, 'In 3/4 time (quarter-note beat), how many sixteenth notes fill one full measure?', '12', ['6', '8', '16']),
      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 1, 45, 'Two percussionists accent every 3 beats and every 4 beats, starting together on beat 1.\nAfter how many beats do accents next align?', '12', ['7', '16', '24']),
      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 1, 40, 'A four-note motif ascends C–E–G–A.\nWhat is its exact retrograde (reverse order)?', 'A–G–E–C', ['C–A–G–E', 'E–G–A–C', 'G–E–C–A']),
      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 2, 45, 'At 120 BPM (quarter-note beat), how many seconds does a single 4/4 measure last?', '2.0 seconds', ['1.0 second', '3.0 seconds', '4.0 seconds']),
      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 2, 45, 'An octave spans 12 semitones. A perfect fifth spans 7 semitones.\nHow many semitones remain from the fifth up to the octave?', '5 (a perfect fourth)', ['4 (a major third)', '6 (a tritone)', '3 (a minor third)']),
      mc(MU, 'Meter subdivision, polyrhythm, and melodic symmetry.', 3, 45, 'In 6/8 compound meter, a dotted quarter note equals how many eighth notes?', '3', ['2', '4', '6']),

      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 1, 45, 'Maya thinks launch is Friday. After Maya left, the PM moved launch to Monday by email.\nBefore Maya checks email, what will she say the launch day is?', 'Friday', ['Monday', 'Tuesday', 'She does not know']),
      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 1, 45, 'A teammate says, "Sure, I guess we can rewrite the whole module tonight if that’s really the only way."\nPrimary pragmatic subtext?', 'Concern that the scope is unreasonable for one night', ['Enthusiastic agreement', 'Confusion about syntax', 'Request for a promotion']),
      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 2, 50, 'When mediating two teammates who feel unheard, which opening best de-escalates defensiveness?', 'Summarize each person’s core constraint neutrally and ask both to verify', ['Decide immediately who is right', 'Ask who started the disagreement', 'Postpone without summarizing']),
      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 2, 45, 'A high performer suddenly becomes quiet in sprint planning after their last proposal was dismissed abruptly.\nMost constructive manager step?', 'Check in privately with curiosity to understand their perspective and rebuild safety', ['Call on them publicly to speak up', 'Assume they are disengaged', 'Reassign their tasks immediately']),
      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 2, 45, 'When giving critical feedback on a collaborator’s draft, which framing preserves trust while driving clarity?', 'Point to specific passages and their effect on the reader alongside concrete alternatives', ['Label the entire draft sloppy', 'Withhold criticism to stay polite', 'Rewrite it silently without telling them']),
      mc(IE, 'Mental-state modeling, subtext, and conflict resolution.', 3, 50, 'In cross-functional alignment, Engineering optimizes for reliability while Sales optimizes for rapid custom features.\nBest framing to resolve friction?', 'Translate both goals into shared customer retention and contract risk metrics', ['Tell Sales to stop talking to customers', 'Tell Engineering to skip testing', 'Escalate weekly without joint goals']),

      mc(IA, 'Metacognition and recognition of cognitive biases.', 0, 40, 'You continue funding a failing project solely because you already spent 200 hours on it.\nWhich bias is this?', 'Sunk-cost fallacy', ['Anchoring bias', 'Survivorship bias', 'Availability heuristic']),
      mc(IA, 'Metacognition and recognition of cognitive biases.', 2, 55, 'A condition has 1% prevalence. A test has 95% sensitivity and 95% specificity.\nAssuming a positive test means a ~95% chance of having the condition illustrates:', 'Base-rate neglect', ['Gambler’s fallacy', 'Hindsight bias', 'Dunning-Kruger effect']),
      mc(IA, 'Metacognition and recognition of cognitive biases.', 1, 40, 'Seeking only articles that support your hypothesis while skimming past counterevidence reflects:', 'Confirmation bias', ['Framing effect', 'Recency bias', 'Status quo bias']),
      mc(IA, 'Metacognition and recognition of cognitive biases.', 2, 45, 'Consistently estimating a task will take 2 hours despite past similar tasks taking 5 hours illustrates:', 'Planning fallacy', ['Loss aversion', 'Spotlight effect', 'Halo effect']),
      mc(IA, 'Metacognition and recognition of cognitive biases.', 2, 45, 'After an unexpected market crash, claiming "I knew it was inevitable all along" exemplifies:', 'Hindsight bias', ['Survivorship bias', 'Anchoring effect', 'Fundamental attribution error']),
      mc(IA, 'Metacognition and recognition of cognitive biases.', 3, 45, 'Judging plane travel riskier than driving because crashes dominate news coverage reflects:', 'Availability heuristic', ['Sunk-cost fallacy', 'Status quo bias', 'Zero-risk bias'])
    ];
  }

  /* ==========================================================================
     7. Intellect Operations (35 items, 5 Guilford operations)
     ========================================================================== */

  function buildIntellectOperations() {
    const CO = 'Cognition';
    const ME = 'Memory';
    const CP = 'Convergent Production';
    const DP = 'Divergent Production';
    const EV = 'Evaluation';

    return [
      mx(CO, 'Discovery of figural, symbolic, and semantic structures.', 1, 23, 75),
      mx(CO, 'Discovery of figural, symbolic, and semantic structures.', 2, 24, 80),
      mx(CO, 'Discovery of figural, symbolic, and semantic structures.', 3, 25, 85),
      mc(CO, 'Discovery of figural, symbolic, and semantic structures.', 0, 35, 'Discover the shared rule:\n(4, 16), (5, 25), (7, 49), (9, ?)', '81', ['64', '72', '90']),
      mc(CO, 'Discovery of figural, symbolic, and semantic structures.', 2, 40, 'INELUCTABLE most nearly means:', 'impossible to avoid or escape', ['difficult to pronounce', 'open to negotiation', 'briefly fashionable']),
      mc(CO, 'Discovery of figural, symbolic, and semantic structures.', 2, 45, 'Discover the transformation rule:\n"CAT" → 3-1-20, "DOG" → 4-15-7, "BED" → ?', '2-5-4', ['2-4-5', '3-5-4', '1-5-4']),
      mc(CO, 'Discovery of figural, symbolic, and semantic structures.', 3, 50, 'APOCRYPHAL most nearly means:', 'of doubtful authenticity', ['universally accepted', 'historically ancient', 'scientifically proven']),

      digitItem(ME, 'Retention and transformation of symbolic and spatial units.', 0, 4, true),
      digitItem(ME, 'Retention and transformation of symbolic and spatial units.', 2, 6, true),
      gridItem(ME, 'Retention and transformation of symbolic and spatial units.', 1, 5, 2500),
      gridItem(ME, 'Retention and transformation of symbolic and spatial units.', 3, 7, 2800),
      mc(ME, 'Retention and transformation of symbolic and spatial units.', 1, 45, 'Take the code "K7M2P9", reverse it mentally, and identify the 4th character from the left.', 'M', ['2', '7', 'P']),
      mc(ME, 'Retention and transformation of symbolic and spatial units.', 2, 45, 'Sort "7-2-9-4-1" in descending order mentally. What is the 3rd digit?', '4', ['2', '7', '9']),
      mc(ME, 'Retention and transformation of symbolic and spatial units.', 3, 50, 'Reverse the word "PORTAL" mentally and remove its 2nd letter. Result?', 'LATORP', ['LATROP', 'LARTPO', 'ALTRPO']),

      mc(CP, 'Deriving a unique, logically determined solution.', 1, 50, 'Find the unique digit X (1–9) such that two-digit X4 + 2X = 68.', '4', ['3', '5', '6']),
      mc(CP, 'Deriving a unique, logically determined solution.', 1, 40, 'Only one integer strictly between 20 and 40 is divisible by both 3 and 4, and is NOT 24.\nWhat is it?', '36', ['28', '30', '32']),
      mc(CP, 'Deriving a unique, logically determined solution.', 2, 50, 'W, X, Y, Z finish a race. W finished ahead of X. Z finished behind Y. X finished ahead of Y.\nWho finished 2nd?', 'X', ['W', 'Y', 'Z']),
      mc(CP, 'Deriving a unique, logically determined solution.', 2, 55, 'What two-digit number has digits summing to 11, and increases by 27 when its digits are reversed?', '47', ['38', '56', '74']),
      mc(CP, 'Deriving a unique, logically determined solution.', 2, 55, 'Solve for a unique positive integer n: n² + n = 72.', '8', ['7', '9', '12']),
      mc(CP, 'Deriving a unique, logically determined solution.', 3, 60, 'Three boxes labeled "Apples", "Oranges", and "Mixed" are ALL mislabeled.\nDrawing 1 fruit from "Mixed" gives an Apple. What is inside "Oranges"?', 'Mixed', ['Apples', 'Oranges', 'Cannot be determined']),
      mc(CP, 'Deriving a unique, logically determined solution.', 3, 60, 'If 5x − 3y = 19 and x + y = 7, what is x?', '5', ['3', '4', '6']),

      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 1, 45, 'What concept unifies: compass needle, sundial shadow, metronome pendulum, barometer column?', 'Physical indicators translating invisible forces or states into motion', ['Devices powered by lithium batteries', 'Instruments invented in ancient Rome', 'Tools requiring digital calibration']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 1, 40, 'In divergent-thinking scoring, "flexibility" measures:', 'The number of distinct conceptual categories across generated ideas', ['Total word count of all responses', 'Speed of selecting one canonical answer', 'Grammatical complexity']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 2, 45, 'Which alternative use of a brick represents a structural category shift beyond weight or building?', 'Grinding it into red pigment powder for masonry dye', ['Using it as a doorstop', 'Stacking two bricks as a step', 'Holding down a tarp']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 2, 45, 'Which grouping places a whale, a submarine, and a sonar bat into one functional class?', 'Systems navigating via acoustic wave reflection', ['Mammals living underwater', 'Vehicles built from steel', 'Organisms with gills']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 2, 45, 'In Guilford’s model, "originality" is operationally defined as:', 'Statistical infrequency of a valid response relative to the peer group', ['Length of the essay response', 'Confidence of the speaker', 'Number of synonyms listed']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 3, 45, 'Which unconventional use of a paperclip alters its electrical rather than mechanical function?', 'Bridging two low-voltage test pins as a temporary jumper wire', ['Holding stacked invoices', 'Picking a simple latch', 'Bookmarking a manual']),
      mc(DP, 'Conceptual flexibility and cross-category abstraction.', 3, 45, 'What connects a vaccine, a firebreak, and a circuit breaker?', 'Preventive barriers designed to halt cascading propagation', ['Devices that amplify signal gain', 'Tools used for thermal welding', 'Instruments measuring pressure']),

      mc(EV, 'Testing logical validity, rules, and internal consistency.', 1, 50, 'Identify the flaw:\n"All prime numbers > 2 are odd. 9 is odd. Therefore 9 is prime."', 'Affirming the consequent (oddness is necessary, not sufficient)', ['Equivocation on "prime"', 'Circular definition of "odd"', 'False major premise']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 1, 45, 'Rule: "Access is granted ONLY IF user is verified AND token is unexpired."\nWhich case violates the rule if access was granted?', 'User is verified, token expired 1 minute ago', ['User is verified, token expires tomorrow', 'User is unverified, access denied', 'User is verified, token unexpired']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 2, 45, 'Evaluate claims: (1) A > B, (2) B > C, (3) C > A.\nWhich assessment is accurate?', 'The claims form an inconsistent cycle and cannot all be true', ['Claim 3 follows from 1 and 2', 'Exactly two must be false', 'A equals C']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 2, 50, '"Every student who passed studied daily. Elena studied daily. Therefore Elena passed."\nValidity?', 'Invalid; studying daily is necessary here, not sufficient', ['Valid by modus ponens', 'Valid by disjunctive syllogism', 'Invalid because the first premise is contradictory']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 2, 50, 'A quality gate rejects batches if defect rate > 2% OR weight variance > 5 g.\nBatch Z has 1.8% defects and 6.2 g variance. Verdict?', 'Reject Batch Z', ['Accept Batch Z', 'Retest only defect rate', 'Ambiguous without sample size']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 3, 50, 'Which evidence most strongly falsifies "All swans are white"?', 'A single verified wild black swan', ['One thousand white swans', 'A painting of a gray goose', 'A white swan in winter']),
      mc(EV, 'Testing logical validity, rules, and internal consistency.', 3, 50, 'In comparing two metrics, A has mean 50 (SD 2) and B has mean 50 (SD 18).\nWhich measurement is more consistent?', 'Metric A', ['Metric B', 'Identical consistency', 'Cannot compare without median'])
    ];
  }

  /* ==========================================================================
     8. Hierarchical Reasoning (36 items, 3 Vernon strata)
     ========================================================================== */

  function buildHierarchical() {
    const GF = 'General Factor (g)';
    const VE = 'Verbal-Educational (v:ed)';
    const KM = 'Spatial-Mechanical (k:m)';

    return [
      mx(GF, 'Top-stratum general fluid reasoning across domains.', 0, 26, 75),
      mx(GF, 'Top-stratum general fluid reasoning across domains.', 1, 27, 80),
      mx(GF, 'Top-stratum general fluid reasoning across domains.', 2, 28, 80),
      mx(GF, 'Top-stratum general fluid reasoning across domains.', 3, 29, 85),
      mx(GF, 'Top-stratum general fluid reasoning across domains.', 4, 30, 90),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 1, 50, '5, 11, 23, 47, 95, ?', '191', ['179', '189', '193']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 2, 55, 'Every X is Y. Some Y are Z.\nWhich conclusion MUST be true?', 'None of these conclusions is guaranteed', ['All X are Z', 'Some X are Z', 'No X are Z']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 2, 55, '2, 6, 18, 54, ?', '162', ['108', '144', '216']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 2, 60, 'If a clock shows 3:15, what is the acute angle between the hour and minute hands?', '7.5°', ['0°', '15°', '22.5°']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 3, 60, 'M, V, E, M, J, S, U, ?', 'N', ['P', 'K', 'T']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 3, 65, 'If 6 machines take 6 minutes to make 6 widgets, how long do 100 machines take to make 100 widgets?', '6 minutes', ['100 minutes', '60 minutes', '1 minute']),
      mc(GF, 'Top-stratum general fluid reasoning across domains.', 4, 70, 'How many handshakes occur if 7 people in a room shake hands with every other person once?', '21', ['14', '42', '49']),

      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 0, 35, 'OBDURATE most nearly means:', 'stubbornly refusing to change', ['deeply apologetic', 'easily persuaded', 'mildly curious']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 1, 40, 'Hypothesis is to experiment as diagnosis is to:', 'clinical examination', ['prescription', 'recovery', 'symptom']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 1, 35, 'Which word is opposite in meaning to "ubiquitous"?', 'rare', ['pervasive', 'abundant', 'familiar']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 2, 40, 'SANGUINE most nearly means:', 'optimistic and confident', ['pale and weak', 'bitterly sarcastic', 'strictly methodical']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 2, 40, 'Eloquent is to speech as lucid is to:', 'explanation', ['volume', 'silence', 'debate']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 3, 45, 'PARSIMONIOUS most nearly means:', 'excessively unwilling to spend', ['evenly distributed', 'eloquently phrased', 'morally neutral']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 1, 55, '30 students average 80. 10 new students join averaging 92.\nCombined average of all 40 students?', '83', ['84', '86', '82']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 1, 45, 'Simplify: 3/4 + 5/8 − 1/2', '7/8', ['5/8', '3/4', '9/8']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 1, 45, 'After a 20% discount, a book costs $24.\nOriginal price?', '$30', ['$28.80', '$29', '$32']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 2, 50, 'If a car travels at 75 km/h for 2 hours 24 minutes, how far does it travel?', '180 km', ['168 km', '175 km', '192 km']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 3, 55, 'Solve for y: (y + 4) / 3 = (2y − 1) / 5', '23', ['17', '19', '25']),
      mc(VE, 'Verbal comprehension and scholastic numerical reasoning.', 3, 55, 'Compound interest: $1,000 invested at 10% annually for 2 years yields:', '$1,210', ['$1,200', '$1,220', '$1,110']),

      gridItem(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 0, 4, 2200),
      gridItem(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 1, 5, 2500),
      gridItem(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 2, 6, 2600),
      gridItem(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 3, 7, 2800),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 2, 55, 'Three spur gears A, B, C mesh in a row (A drives B, B drives C).\nGear A (12 teeth) spins clockwise at 60 RPM. How does Gear C (24 teeth) spin?', 'Clockwise at 30 RPM', ['Counter-clockwise at 30 RPM', 'Clockwise at 120 RPM', 'Counter-clockwise at 120 RPM']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 1, 45, 'A uniform seesaw balances at its center pivot. A 12 kg weight sits 2 m left of the pivot.\nWhere must an 8 kg weight sit on the right to balance?', '3 m from the pivot', ['1.5 m from the pivot', '2 m from the pivot', '4 m from the pivot']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 2, 50, 'An ideal 2-pulley block-and-tackle system gives a mechanical advantage of 2.\nTo lift a 100 kg load by 1 meter, how much rope must you pull?', '2 meters at half the force', ['1 meter at half the force', '0.5 meters at double the force', '2 meters at double the force']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 2, 50, 'For a simple pendulum swinging with small amplitude, doubling the bob’s mass (same string length) does what to its period?', 'Leaves the period unchanged', ['Doubles the period', 'Halves the period', 'Increases period by √2']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 1, 45, 'An unfolded T-shaped cube net has Top, Front, Bottom, Back down its spine, with Left and Right attached to Front.\nWhen folded, which face is opposite Left?', 'Right', ['Top', 'Bottom', 'Back']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 2, 40, 'Which uppercase block letter looks identical after a 180° rotation in the plane?', 'N', ['A', 'E', 'K']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 3, 50, 'A right circular cylinder is sliced horizontally parallel to its base.\nWhat shape is the cross-section?', 'A circle', ['An ellipse', 'A rectangle', 'A trapezoid']),
      mc(KM, 'Spatial memory, mechanical ratios, and geometric orientation.', 3, 55, 'How many edges does a triangular prism have?', '9', ['6', '8', '12'])
    ];
  }

  /* ==========================================================================
     Exported Catalog (8 Assessments, Generic Titles + "Based on..." Subtitles)
     ========================================================================== */

  const ASSESSMENTS = [
    {
      id: 'full-cognitive',
      title: 'Full Cognitive Battery',
      meta: 'Based on Cattell–Horn–Carroll · 8 domains · 48 items',
      scoringMode: 'iq',
      buildItems: buildFullCognitive
    },
    {
      id: 'general-specific',
      title: 'General & Specific Reasoning',
      meta: "Based on Spearman's Two-Factor Theory · 3 factors · 36 items",
      scoringMode: 'iq',
      buildItems: buildGeneralSpecific
    },
    {
      id: 'core-abilities',
      title: 'Core Mental Abilities',
      meta: "Based on Thurstone's Primary Mental Abilities · 7 abilities · 35 items",
      scoringMode: 'iq',
      buildItems: buildCoreAbilities
    },
    {
      id: 'cognitive-processing',
      title: 'Cognitive Processing',
      meta: 'Based on PASS Theory of Intelligence · 4 processes · 32 items',
      scoringMode: 'iq',
      hasStroop: true,
      buildItems: buildCognitiveProcessing
    },
    {
      id: 'triarchic-reasoning',
      title: 'Triarchic Reasoning',
      meta: "Based on Sternberg's Triarchic Theory · 3 dimensions · 36 items",
      scoringMode: 'iq',
      buildItems: buildTriarchic
    },
    {
      id: 'multiple-domains',
      title: 'Multiple Domains',
      meta: "Based on Gardner's Multiple Intelligences · 6 modalities · 36 items",
      scoringMode: 'percent',
      buildItems: buildMultipleDomains
    },
    {
      id: 'intellect-operations',
      title: 'Intellect Operations',
      meta: "Based on Guilford's Structure of Intellect · 5 operations · 35 items",
      scoringMode: 'iq',
      buildItems: buildIntellectOperations
    },
    {
      id: 'hierarchical-reasoning',
      title: 'Hierarchical Reasoning',
      meta: "Based on Vernon's Hierarchical Model · 3 strata · 36 items",
      scoringMode: 'iq',
      buildItems: buildHierarchical
    }
  ];

  const DOMAIN_NOTES = {
    'Pattern logic': 'Fluid visual induction across multi-attribute geometric matrices.',
    'Sequence reasoning': 'Extrapolating mathematical and symbolic progression rules.',
    'Verbal knowledge': 'Crystallized vocabulary precision and relational analogies.',
    'Working memory': 'Holding and mentally manipulating digit spans in short-term memory.',
    'Spatial memory': 'Encoding and reproducing two-dimensional visual locations.',
    'Deductive reasoning': 'Drawing valid conclusions strictly from formal premises.',
    'Processing speed': 'Rapid perceptual matching and mental arithmetic under tight limits.',
    'Delayed recall': 'Retrieving previously encoded verbal items after interfering tasks.',
    'General Reasoning (g)': 'Cross-domain abstract reasoning shared across novel cognitive tasks.',
    'Specific Quantitative (s1)': 'Specialized numerical manipulation, ratios, and algebraic modeling.',
    'Specific Verbal (s2)': 'Specialized lexical discrimination and semantic analogies.',
    'Verbal Comprehension (V)': 'Understanding nuanced word meanings and contextual implications.',
    'Word Fluency (W)': 'Rapidly assembling words under orthographic and letter constraints.',
    'Number Facility (N)': 'Fast and accurate mental arithmetic execution.',
    'Spatial Visualization (S)': 'Mental rotation and three-dimensional spatial transformation.',
    'Associative Memory (M)': 'Binding and recalling paired verbal-numeric associations.',
    'Perceptual Speed (P)': 'Rapid visual scanning and exact symbol discrimination.',
    'Inductive Reasoning (R)': 'Discovering general rules from structured symbol sequences.',
    'Planning': 'Selecting optimal action sequences, schedules, and search strategies.',
    'Attention': 'Maintaining focus while resisting conflicting stimulus interference.',
    'Simultaneous Processing': 'Integrating separate elements into one coherent spatial or logical whole.',
    'Successive Processing': 'Retaining and executing information in strict linear order.',
    'Analytical': 'Deconstructing formal problems, arguments, and quantitative data.',
    'Creative': 'Synthesizing novel rules, remote associations, and counterfactual scenarios.',
    'Practical': 'Applying tacit judgment to real-world constraints and tradeoffs.',
    'Linguistic': 'Precision with syntax, rhetoric, and verbal nuance.',
    'Logical-Mathematical': 'Formal probability, combinatorics, and deductive proof.',
    'Spatial': 'Visual-spatial transformation, memory, and directional orientation.',
    'Musical-Rhythmic': 'Meter subdivision, polyrhythmic alignment, and pitch structure.',
    'Interpersonal': 'Modeling others’ beliefs, pragmatic subtext, and conflict dynamics.',
    'Intrapersonal': 'Metacognitive awareness and recognition of cognitive biases.',
    'Cognition': 'Recognizing underlying figural, symbolic, and semantic patterns.',
    'Memory': 'Retaining and mentally reordering symbolic and spatial units.',
    'Convergent Production': 'Narrowing constraints to arrive at a single logically unique answer.',
    'Divergent Production': 'Generating cross-category abstractions and flexible associations.',
    'Evaluation': 'Auditing logical validity, consistency, and criterion compliance.',
    'General Factor (g)': 'Top-stratum fluid reasoning integrating abstract visual and logical tasks.',
    'Verbal-Educational (v:ed)': 'Acquired verbal literacy paired with scholastic quantitative reasoning.',
    'Spatial-Mechanical (k:m)': 'Spatial orientation, visual memory, and physical-mechanical intuition.'
  };

  const REFERENCES = [
    'Carroll, J. B. (1993). Human Cognitive Abilities: A Survey of Factor-Analytic Studies. Cambridge University Press.',
    'Spearman, C. (1904). "General intelligence," objectively determined and measured. American Journal of Psychology, 15, 201–293.',
    'Thurstone, L. L. (1938). Primary Mental Abilities. Psychometric Monographs, No. 1. University of Chicago Press.',
    'Das, J. P., Naglieri, J. A., & Kirby, J. R. (1994). Assessment of Cognitive Processes: The PASS Theory of Intelligence. Allyn & Bacon.',
    'Sternberg, R. J. (1985). Beyond IQ: A Triarchic Theory of Human Intelligence. Cambridge University Press.',
    'Gardner, H. (1983). Frames of Mind: The Theory of Multiple Intelligences. Basic Books.',
    'Guilford, J. P. (1967). The Nature of Human Intelligence. McGraw-Hill.',
    'Vernon, P. E. (1950). The Structure of Human Abilities. Methuen.'
  ];

  const payload = { ASSESSMENTS, renderMatrixCell, clamp, WARMUP_RULE, DOMAIN_NOTES, REFERENCES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = payload;
  }
  if (global) {
    global.IQITY_BATTERIES = payload;
  }
})(typeof window !== 'undefined' ? window : globalThis);
