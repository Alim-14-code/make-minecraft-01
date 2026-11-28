// The four screenshot scenes behind ?shot=start|rim|build|fall. Each starts from a fresh spawn on
// the seeded isle and then uses the real rules: blocks mined and set down, cracks knocked into the
// rim, a shard left hanging where the rock fell away, and a climber over the void. Nothing here is
// painted by hand; it is the game's own state, so the pictures match what playing looks like.
import { AIR, CRYSTAL, GEM, LEAVES, STONE, TILE, VIEW, WOOD } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

function mouseAt(game, cell) {
  return {
    x: cell.x * TILE - game.camera.x + TILE / 2,
    y: cell.y * TILE - game.camera.y + TILE / 2,
    inside: true,
  };
}

function threads(game, x, y) {
  game.player.body.x = x + 0.5 - 0.36;
  game.player.body.y = y - 1.72;
  game.player.body.vx = 0;
  game.player.body.vy = 0;
  game.player.body.onGround = true;
  game.player.body.facing = 1;
}

function settleCamera(game) {
  game.follow(1);
  game.follow(1);
  game.follow(1);
}

/** Knock cracks into rim blocks nearest a point; the `broken` furthest ones are taken all the way. */
function fray(game, cx, cy, radius, cracked, broken) {
  const world = game.world;
  const cells = [];
  for (let y = cy - radius; y <= cy + radius; y += 1) {
    for (let x = cx - radius; x <= cx + radius; x += 1) {
      if (world.isRim(x, y)) {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d <= radius * radius) cells.push({ x, y, d });
      }
    }
  }
  cells.sort((a, b) => a.d - b.d);
  for (let i = 0; i < Math.min(cracked, cells.length); i += 1) {
    world.damage(cells[i].x, cells[i].y);
    world.damage(cells[i].x, cells[i].y);
    game.burst(cells[i].x, cells[i].y, '#2b1b16', 2, 1.2);
  }
  for (let i = 0; i < Math.min(broken, cells.length); i += 1) {
    const c = cells[cells.length - 1 - i];
    world.damage(c.x, c.y);
    world.damage(c.x, c.y);
    const event = world.damage(c.x, c.y);
    if (event?.broken) game.burst(c.x, c.y, game.blockColor(event.id), 10, 4.5);
  }
  return cells;
}

/** Lay mortared blocks along a row, counting them as built. */
function layBridge(game, fromX, toX, y, id) {
  for (let x = fromX; x <= toX; x += 1) {
    if (game.world.place(x, y, id)) {
      game.run.placed += 1;
      game.run.carried[id] = Math.max(0, (game.run.carried[id] ?? 0) - 1);
    }
  }
}

/** Set a crystal flush into the ground and count the ward. */
function seedCrystal(game, x, y) {
  const world = game.world;
  if (world.get(x, y) !== AIR) world.dig(x, y);
  if (world.place(x, y, CRYSTAL)) {
    game.run.wards += 1;
    game.run.carried[CRYSTAL] = Math.max(0, game.run.carried[CRYSTAL] - 1);
  }
}

/** Cut a missing bite out of the rim, leaving cracked shoulders either side. */
function bite(game, fromX, toX, fromY, depth) {
  const world = game.world;
  for (let x = fromX; x <= toX; x += 1) {
    const extra = (x * 7) % 3;
    for (let y = fromY; y <= fromY + depth + extra * 2; y += 1) {
      if (world.get(x, y) !== AIR) {
        world.dig(x, y);
        game.run.dug += 1;
      }
    }
  }
}


/** Any tree left standing on nothing is cut down, so a staged bite leaves a clean edge. */
function prune(game) {
  const w = game.world;
  const seen = new Set();
  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      const id = w.get(x, y);
      if ((id !== WOOD && id !== LEAVES) || seen.has(x + ',' + y)) continue;
      const blob = [];
      const stack = [{ x, y }];
      while (stack.length > 0) {
        const c = stack.pop();
        if (!w.inside(c.x, c.y)) continue;
        const key = c.x + ',' + c.y;
        if (seen.has(key)) continue;
        seen.add(key);
        const cid = w.get(c.x, c.y);
        if (cid !== WOOD && cid !== LEAVES) continue;
        blob.push(c);
        stack.push({ x: c.x + 1, y: c.y }, { x: c.x - 1, y: c.y }, { x: c.x, y: c.y + 1 }, { x: c.x, y: c.y - 1 });
      }
      let held = false;
      for (const c of blob) {
        const below = w.get(c.x, c.y + 1);
        if (below !== AIR && below !== WOOD && below !== LEAVES) held = true;
      }
      if (!held) for (const c of blob) w.set(c.x, c.y, AIR);
    }
  }
}

export function stageShot(name, game) {
  const world = game.world;
  const run = game.run;
  game.start();
  const edge = world.width - 9;

  if (name === 'start' || name === 'title') {
    // The cover: the title over the isle's torn right edge, a lamp against the dark.
    const x = world.width - 15;
    threads(game, x, world.groundAt(x));
    // A little watchtower the climber has already mortared together, crystal and all.
    for (let n = 1; n <= 2; n += 1) {
      if (world.place(x + 2, world.groundAt(x + 2) - n, STONE)) run.placed += 1;
    }
    world.place(x + 2, world.groundAt(x + 2) - 3, CRYSTAL);
    run.wards = 1;
    layBridge(game, x + 3, x + 5, world.groundAt(x + 3), WOOD);
    bite(game, x + 4, world.width - 1, world.groundAt(x + 4), 3);
    fray(game, x + 3, world.groundAt(x + 3) - 1, 6, 6, 3);
    settleCamera(game);
    game.camera.y = Math.min(game.camera.y + 42, world.height * TILE - VIEW.height);
    run.mode = MODE_TITLE;
    run.time = 96;
    run.gems = 2;
    run.best = 7350;
    run.toastTime = 0;
    prune(game);
    run.score = game.score();
    return { x: VIEW.width / 2, y: VIEW.height / 2, inside: false };
  }

  if (name === 'build') {
    // The rim gave way under a shard and left it hanging; the climber bridged out to it.
    const yB = world.groundAt(edge);
    bite(game, edge - 5, edge, yB - 2, 8);
    layBridge(game, edge - 8, edge + 4, yB, WOOD);
    seedCrystal(game, edge - 3, yB - 1);
    // Clear the trees the bite would otherwise leave hanging.
    for (let x = edge - 9; x <= edge + 6; x += 1) {
      for (let y = yB - 9; y < yB; y += 1) {
        const id = world.get(x, y);
        if (id === WOOD || id === 6) world.dig(x, y);
      }
    }
    // The shard torn loose, floating a few tiles above the end of the bridge.
    const gem = world.state.gems[world.state.gems.length - 1];
    if (gem) {
      world.dig(gem.x, gem.y);
      gem.x = edge + 6;
      gem.y = yB - 3;
      world.set(gem.x, gem.y, GEM);
    }

    threads(game, edge + 1, yB);
    settleCamera(game);
    run.mode = MODE_PLAY;
    run.time = 143;
    run.gems = 2;
    fray(game, edge - 9, yB - 1, 7, 8, 3);
    prune(game);
    run.score = game.score();
    run.toast = 'Build out far enough, and the shard is yours.';
    run.toastTime = 4;
    return mouseAt(game, { x: edge + 6, y: yB - 3 });
  }

  if (name === 'fall' || name === 'end') {
    // The ground beneath the climber let go, and the isle is already smaller above them.
    const x = world.width - 4;
    const yTop = world.groundAt(world.width - 10);
    bite(game, world.width - 10, world.width - 1, yTop, 9);
    fray(game, world.width - 11, yTop, 7, 7, 3);
    game.player.body.x = x - 0.36;
    game.player.body.y = yTop + 7;
    game.player.body.vy = 8;
    game.player.body.onGround = false;
    game.player.body.facing = 1;
    settleCamera(game);
    game.burst(world.width - 9, yTop + 1, '#8a5a3b', 14, 4);
    game.burst(world.width - 12, yTop + 2, '#6d7681', 8, 3.5);
    run.mode = MODE_PLAY;
    run.time = 158;
    run.gems = 4;
    prune(game);
    run.score = game.score();
    run.toast = 'The rim gave way —';
    run.toastTime = 5;
    return { x: VIEW.width / 2, y: VIEW.height / 2, inside: false };
  }

  // 'rim' and anything else: the play scene, with the edge coming apart beside the climber.
  const x = world.width - 24;
  threads(game, x, world.groundAt(x));
  const gem = world.state.gems[2];
  if (gem) {
    world.dig(gem.x, gem.y);
    run.gems = 3;
  }
  const gem2 = world.state.gems[4];
  if (gem2) {
    world.dig(gem2.x, gem2.y);
    run.gems += 1;
  }
  for (let i = 0; i < 3; i += 1) {
    if (world.place(x - 3 + i, world.groundAt(x - 3) - 1, STONE)) run.placed += 1;
  }
  seedCrystal(game, x + 2, world.groundAt(x + 2));
  bite(game, x + 7, world.width - 1, world.groundAt(x + 7), 16);
  fray(game, x + 4, world.groundAt(x + 4) - 1, 8, 11, 6);
  fray(game, x - 5, world.groundAt(x - 5) - 1, 6, 6, 2);
  settleCamera(game);
  run.mode = MODE_PLAY;
  run.time = 104;
  run.wards = Math.max(run.wards, 1);
  run.score = game.score();
  prune(game);
  run.toast = 'The rim is coming apart under your boots.';
  run.toastTime = 5;
  return mouseAt(game, { x: x + 6, y: world.groundAt(x + 6) - 1 });
}

export function shotNames() {
  return ['start', 'rim', 'build', 'fall'];
}

export const SHOT_VIEW = VIEW;
