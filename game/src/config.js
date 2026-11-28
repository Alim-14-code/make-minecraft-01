// RIMHOLD — every tuning number in one place.
//
// RIMHOLD is a 2D voxel sandbox on a floating isle whose rim cracks and lets go into the void.
// Tiles are the unit of length, seconds the unit of time. The world is exactly one screen, so there
// is no camera to think about: 64 x 36 tiles at 20 px fills a 1280 x 720 canvas.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;

/** The drawing surface, in pixels; the canvas is letterboxed into the window. */
export const VIEW = { width: 1280, height: 720 };

/** One tile on screen, in pixels. */
export const TILE = 20;

/** The isle, in tiles: 36 rows leaves room for the tapering underside and the void under it. */
export const WORLD = { width: 64, height: 36, surface: 9 };

/** How many crystal gems the isle hides. */
export const GEMS = 6;

/** Every block kind. Crystals are the gems; they are what the run is about. */
export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const CRYSTAL = 6;
export const SAND = 7;

/**
 * Each block: the name the HUD shows, its base colour, whether it is solid, and the pattern the
 * renderer uses to give it grain ('speckle', 'bark', 'leaf' or 'facet').
 */
export const BLOCKS = [
  { name: 'Air', color: null, solid: false, pattern: 'none' },
  { name: 'Grass', color: '#8a5a36', solid: true, pattern: 'speckle' },
  { name: 'Dirt', color: '#8a5a36', solid: true, pattern: 'speckle' },
  { name: 'Stone', color: '#727a86', solid: true, pattern: 'speckle' },
  { name: 'Wood', color: '#7d5433', solid: true, pattern: 'bark' },
  { name: 'Leaves', color: '#3f8f52', solid: true, pattern: 'leaf' },
  { name: 'Crystal', color: '#5ce6dc', solid: true, pattern: 'facet' },
  { name: 'Sand', color: '#e0c884', solid: true, pattern: 'speckle' },
];

/** The blocks that go in the hotbar, in key order (1 to 4). */
export const HOTBAR = [DIRT, SAND, STONE, WOOD];

/** What the player starts with in each hotbar slot, so building is possible before mining. */
export const START_COUNT = { [DIRT]: 24, [SAND]: 10, [STONE]: 8, [WOOD]: 6 };

/** The player: a small, quick body with a generous reach. */
export const PLAYER = {
  width: 0.78,
  height: 1.68,
  speed: 5.4,
  accel: 52,
  jump: 10.9,
  gravity: 31,
  maxFall: 34,
  reach: 4.6,
};

/** The rim: when erosion begins, how fast a column is taken once cracking starts, and how it cracks. */
export const RIM = {
  startDelay: 5,
  interval: 1.0,
  crackLife: 0.75,
  crackStep: 0.055,
  minWidth: 6,
};

/** How long the little score pulse stays up after a gem. */
export const PULSE_TIME = 1.6;

/** Local storage key for the best score. */
export const BEST_KEY = 'rimhold-best-score';
