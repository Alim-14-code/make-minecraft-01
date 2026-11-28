// A small seeded random source, so the same seed always grows the same isle and every screenshot
// scene is repeatable: mulberry32, plus helpers for a random whole number in a range.

export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(from, to) {
      return from + Math.floor(next() * (to - from + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

/** A stable 0..1 hash of a cell, for speckles and texture that never flicker frame to frame. */
export function hashCell(x, y, salt = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
