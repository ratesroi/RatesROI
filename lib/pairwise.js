/**
 * Pairwise voting logic — pure JS, no UI dependencies.
 * Safe to import in both client components and server-side API routes.
 */

export const CATEGORIES = [
  'Roads & Transport',
  'Parks & Reserves',
  'Libraries',
  'Water & Waste',
  'Community Services',
  'Economic Development',
  'Public Safety',
  'Environment',
];

/**
 * Generate `count` comparison pairs from given options array.
 *
 * The generator is appearance-balanced: it tries to make each option show up
 * roughly the same number of times (exactly equal when mathematically possible,
 * e.g. 8 options × 12 comparisons => 3 appearances per option).
 *
 * With n options there are n*(n-1)/2 unique pairs.
 */
export function generatePairs(options, count = 12) {
  const n = options.length;
  if (n < 2 || count <= 0) return [];

  const allPairs = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      allPairs.push([i, j]);
    }
  }

  const targetCount = Math.min(count, allPairs.length);
  const totalAppearances = targetCount * 2;

  // Assign each option a target number of appearances as evenly as possible.
  const base = Math.floor(totalAppearances / n);
  const remainder = totalAppearances % n;

  // Retry with different random tie-breaks to avoid greedy dead-ends.
  for (let attempt = 0; attempt < 40; attempt++) {
    const order = [...Array(n).keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    const targets = new Array(n).fill(base);
    for (let i = 0; i < remainder; i++) targets[order[i]]++;

    const appearances = new Array(n).fill(0);
    const selected = [];
    const used = new Set();

    while (selected.length < targetCount) {
      let bestKey = null;
      let bestPair = null;
      let bestNeed = -Infinity;

      for (let i = 0; i < allPairs.length; i++) {
        const [a, b] = allPairs[i];
        const key = `${a}-${b}`;
        if (used.has(key)) continue;

        // Primary constraint: don't exceed target appearances.
        if (appearances[a] >= targets[a] || appearances[b] >= targets[b]) continue;

        const need = (targets[a] - appearances[a]) + (targets[b] - appearances[b]);

        // Randomized tie-break keeps variety across sessions.
        if (need > bestNeed || (need === bestNeed && Math.random() < 0.5)) {
          bestNeed = need;
          bestKey = key;
          bestPair = [a, b];
        }
      }

      if (!bestPair) break;

      selected.push(bestPair);
      used.add(bestKey);
      appearances[bestPair[0]]++;
      appearances[bestPair[1]]++;
    }

    if (selected.length === targetCount) return selected;
  }

  // Fallback: unique random pairs if balancing cannot be satisfied.
  for (let i = allPairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allPairs[i], allPairs[j]] = [allPairs[j], allPairs[i]];
  }
  return allPairs.slice(0, targetCount);
}

/**
 * Calculate win-rate scores (0–100) for each option.
 *
 * @param {Array<string>}            options - array of option names
 * @param {Array<[number, number]>} pairs   - index pairs as returned by generatePairs
 * @param {number[]}                choices - parallel array; 0 = left won, 1 = right won
 * @returns {{ name: string, score: number }[]} sorted descending by score
 */
export function calculateScores(options, pairs, choices) {
  const wins = new Array(options.length).fill(0);
  const appearances = new Array(options.length).fill(0);

  pairs.forEach(([a, b], i) => {
    if (i >= choices.length) return;
    appearances[a]++;
    appearances[b]++;
    if (choices[i] === 0) wins[a]++;
    else wins[b]++;
  });

  return options.map((name, i) => ({
    name,
    score: appearances[i] > 0 ? Math.round((wins[i] / appearances[i]) * 100) : 0,
  })).sort((a, b) => b.score - a.score);
}
