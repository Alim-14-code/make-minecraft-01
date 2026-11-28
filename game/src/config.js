// Every tuning number of RIMHOLD in one place: the drawing surface, the floating isle's shape,
// the block kinds, the climber's body, the reach, and the erosion that eats the rim.
// Tiles are the unit of length and seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels. The canvas is scaled to fit the window. */
export const VIEW = { width: 1280, height: 720 };
/** One block on screen, in pixels. */
export const TILE = 32;

/** The isle: how wide it is, how tall the sky is, where its crown sits and how far it reaches. */
export const WORLD = {
  width: 140,
  height: 72,
  center: 70,
  halfSpan: 61,
  crown: 21,
  depth: 27,
};

/** How many shards the isle hides, and how many crystal seams are buried in its stone. */
export const GEMS = 6;
export const CRYSTAL_SEAMS = 7;
/** How far a placed crystal's ward reaches, in tiles, and how many blocks a shard's pickup gives. */
export const WARD_RADIUS = 5.5;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const WOOD = 5;
export const LEAVES = 6;
export const CRYSTAL = 7;
export const GEM = 8;

/**
 * Each block kind: its name, its colour, whether it stops the climber, and whether it is part of
 * the isle's body. Body blocks crack when they lose their grip on the rim; placed blocks are
 * mortared and never do, and shards and crystal are too bright to be eaten.
 */
export const BLOCKS = [
  { name: 'Void', color: null, solid: false, body: false },
  { name: 'Mossgrass', color: '#5fae62', solid: true, body: true },
  { name: 'Loam', color: '#8a5a3b', solid: true, body: true },
  { name: 'Slate', color: '#6d7681', solid: true, body: true },
  { name: 'Dunesand', color: '#ddc786', solid: true, body: true },
  { name: 'Heartwood', color: '#9a6b3f', solid: true, body: false },
  { name: 'Canopy', color: '#3f8f4f', solid: true, body: false },
  { name: 'Brightcrystal', color: '#66e0ff', solid: true, body: false },
  { name: 'Shard', color: '#ff5d8f', solid: true, body: false },
];

/** The six blocks the climber can set down, in hotbar order. */
export const HOTBAR = [DIRT, STONE, SAND, WOOD, LEAVES, CRYSTAL];

/** A cracked block breaks after this many knocks. */
export const CRACK_MAX = 3;
/** Seconds between erosion beats, before the shards make the isle more impatient. */
export const ERODE_EVERY = 1.55;
/** How many fresh rim blocks each beat reaches for, nearest the climber first. */
export const ERODE_SWEEP = 12;
export const ERODE_HITS = 2;
/** Each shard brought home shortens the beat by this much (the isle grows restless). */
export const ERODE_PER_GEM = 0.13;
export const ERODE_FLOOR = 0.72;

/** The body: half a tile wide, nearly two tall, and how it moves. */
export const PLAYER = { width: 0.72, height: 1.7, speed: 6.4, jump: 12, gravity: 34, reach: 5.4 };
/** Falling past this row ends the run. */
export const DEATH_ROW = WORLD.height - 8;
/** The starting kit: enough to shore up a landing and reach one stranded shard. */
export const START_KIT = { [DIRT]: 14, [STONE]: 6, [SAND]: 0, [WOOD]: 8, [LEAVES]: 0, [CRYSTAL]: 1 };
export const BEST_KEY = 'rimhold-best-score';
