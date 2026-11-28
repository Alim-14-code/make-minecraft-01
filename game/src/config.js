// RIMHOLD tuning and block catalogue. Every number a designer might turn lives here.

export const TILE = 28;
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 88;
export const WORLD_H = 64;
export const SURFACE_Y = 22;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const CRYSTAL = 6;
export const SAND = 7;

export const BLOCKS = {
  [GRASS]: {
    name: 'Turf',
    short: 'TURF',
    solid: true,
    placeable: true,
    yield: GRASS,
    score: 4,
    palette: ['#4c8a4b', '#5da157', '#3c7440', '#7ab86a', '#8f5a37'],
    spark: ['#7ab86a', '#4c8a4b'],
  },
  [DIRT]: {
    name: 'Loam',
    short: 'LOAM',
    solid: true,
    placeable: true,
    yield: DIRT,
    score: 3,
    palette: ['#6d4a31', '#7c5538', '#5d3f2b', '#8a6242', '#4a3122'],
    spark: ['#7c5538', '#5d3f2b'],
  },
  [STONE]: {
    name: 'Bedrock',
    short: 'STONE',
    solid: true,
    placeable: true,
    yield: STONE,
    score: 3,
    palette: ['#5c6675', '#697585', '#4c5663', '#77828f', '#3f4854'],
    spark: ['#77828f', '#4c5663'],
  },
  [WOOD]: {
    name: 'Pale timber',
    short: 'TIMBER',
    solid: true,
    placeable: true,
    yield: WOOD,
    score: 6,
    palette: ['#7b5535', '#8d6440', '#66462c', '#a1794f', '#543924'],
    spark: ['#a1794f', '#66462c'],
  },
  [LEAVES]: {
    name: 'Mossleaf',
    short: 'LEAF',
    solid: true,
    placeable: true,
    yield: LEAVES,
    score: 2,
    palette: ['#2f6b4a', '#3b8058', '#25593d', '#4b9567', '#1d4a33'],
    spark: ['#4b9567', '#3b8058'],
  },
  [CRYSTAL]: {
    name: 'Rim crystal',
    short: 'GEM',
    solid: true,
    placeable: false,
    yield: -1,
    score: 0,
    palette: ['#42e0cf', '#7bf0e2', '#1fb5ad', '#c9fff8', '#0f827f'],
    spark: ['#9dfff5', '#42e0cf'],
  },
  [SAND]: {
    name: 'Drift sand',
    short: 'SAND',
    solid: true,
    placeable: true,
    yield: SAND,
    score: 2,
    palette: ['#c6a86c', '#d4b87c', '#b2955a', '#e0c78d', '#9d8049'],
    spark: ['#e0c78d', '#b2955a'],
  },
};

// The six blocks a delver carries in the hotbar (crystal is a prize, not a brick).
export const HOTBAR = [GRASS, DIRT, STONE, WOOD, LEAVES, SAND];

export const START_STOCK = { [GRASS]: 4, [DIRT]: 12, [STONE]: 8, [WOOD]: 5, [LEAVES]: 0, [SAND]: 0 };

export const GEMS_TO_WIN = 6;

export const PHYS = {
  runSpeed: 236,
  airControl: 0.62,
  jumpSpeed: 548,
  gravity: 1620,
  maxFall: 980,
  coyote: 0.10,
  jumpBuffer: 0.12,
  width: 0.66,
  height: 1.62,
  mineReach: 5.1,
  mineCooldown: 0.11,
};

export const EROSION = {
  grace: 5.0,
  startInterval: 1.55,
  endInterval: 0.52,
  rampSeconds: 150,
  crackStages: 3,
  woodResists: true,
  sideTrickle: 2,
  underTrickle: 1,
};

export const SCORE = {
  gem: 250,
  block: 4,
  survivalPerSecond: 2,
  winTimeBonus: 900,
};

export const COLORS = {
  voidTop: '#100a1f',
  voidMid: '#0a0714',
  voidDeep: '#05040a',
  nebulaA: 'rgba(86, 42, 138, 0.16)',
  nebulaB: 'rgba(20, 122, 128, 0.12)',
  star: '#cfd8ff',
  ink: '#07110f',
  paper: '#e9fbf6',
  mint: '#5ff0d6',
  mintDim: '#2b8f83',
  amber: '#ffc15e',
  danger: '#ff6b6b',
  hudBack: 'rgba(5, 14, 16, 0.72)',
};

export const PLAYER_LOOK = {
  cloak: '#1f7d76',
  cloakDark: '#145651',
  hood: '#2aa79b',
  skin: '#e7c39b',
  boot: '#2f2a24',
  pick: '#cfd6da',
  pickHandle: '#8a5a35',
  glow: 'rgba(95, 240, 214, 0.5)',
};
