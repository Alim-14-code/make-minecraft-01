// Seeded randomness: one small, fast generator so a seed always rebuilds the same isle, the same
// stars and the same rim order. Mulberry32 is a 32-bit state, which is plenty for a game and keeps
// the whole thing to a few lines.

/**
 * A generator with `next()` (a float in [0, 1)), `int(n)` (a whole number in [0, n)), `range(a, b)`
 * and `pick(list)`.
 */
export function createRandom(seed) {
  let state = (Number.isInteger(seed) ? seed : 1) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + next() * (b - a),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

/** A stable hash of a coordinate pair to [0, 1), used for block grain and star placement. */
export function hash2(x, y, salt = 0) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
