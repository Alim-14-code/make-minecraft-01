// Deterministic scenes for the four screenshots: ?shot=title|rim|build|fall&seed=7

import {
  TILE, VIEW_W, VIEW_H, AIR, GRASS, DIRT, STONE, WOOD, LEAVES, SAND, CRYSTAL,
  HOTBAR, SURFACE_Y, COLORS,
} from './config.js';

function seat(game, tx) {
  const top = game.world.topAt[Math.round(tx)];
  const p = game.player;
  p.x = tx + 0.5 - p.w / 2;
  p.y = (top > 0 ? top : SURFACE_Y) - p.h - 0.02;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.facing = 1;
  p.dead = false;
}

function fill(game, x0, y0, x1, y1, block) {
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) game.world.set(x, y, block);
  }
}

function collectSome(game, count) {
  let taken = 0;
  for (const gem of game.world.gems) {
    if (taken >= count) break;
    gem.collected = true;
    game.world.set(gem.x, gem.y, AIR);
    taken += 1;
  }
  game.world.gemsLeft = game.world.gems.filter((g) => !g.collected).length;
  game.gems = count;
  game.gemScore = count * 250;
  game.score = game.gemScore + 620;
}

function collectExcept(game, skipX) {
  let taken = 0;
  for (const gem of game.world.gems) {
    if (gem.x === skipX) continue;
    gem.collected = true;
    game.world.set(gem.x, gem.y, AIR);
    taken += 1;
  }
  game.world.gemsLeft = game.world.gems.filter((g) => !g.collected).length;
  game.gems = taken;
  game.gemScore = taken * 250;
}

function crackRim(game, spots) {
  for (const [x, y, stage] of spots) {
    if (game.world.inBounds(x, y) && game.world.get(x, y) !== AIR) {
      game.world.crack[y * game.world.w + x] = stage;
    }
  }
}

function lookAt(game, x, y, instant = true) {
  game.renderer.follow({ x, y }, 0, instant);
  game.renderer.camera.x = Math.max(0, Math.min(game.world.w * TILE - VIEW_W, game.renderer.camera.x));
}

export function setupShot(game, name) {
  game.renderer.time = name === 'title' ? 3 : 24;
  const world = game.world;

  if (name === 'title') {
    game.state = 'title';
    game.newSeed();
    world.gems.forEach((g) => {
      if (g.x > 26 && g.x < 60) game.renderer.sparkle(g.x, g.y, 2);
    });
    game.renderer.camera.x = world.w * TILE / 2 - VIEW_W / 2;
    game.renderer.camera.y = SURFACE_Y * TILE - 182;
    return;
  }

  game.state = 'play';
  game.newSeed();

  if (name === 'rim') {
    for (let i = 0; i < 7; i += 1) world.erode(2);
    seat(game, 15);
    collectSome(game, 2);
    game.elapsed = 71;
    game.score = 1240;
    game.player.selected = 4;
    game.player.inventory[WOOD] = 3;
    game.player.inventory[STONE] = 9;
    game.player.inventory[DIRT] = 6;
    game.integrity = world.solidTotal / world.initialSolid;
    crackRim(game, [
      [13, world.topAt[13], 3], [13, world.topAt[13] + 1, 2],
      [11, world.topAt[11], 2], [11, world.topAt[11] + 1, 3],
      [17, world.topAt[17], 1], [9, world.topAt[9], 2],
      [16, world.topAt[16] + 2, 3], [12, world.topAt[12] + 3, 2],
    ]);
    game.say('THE RIM IS CRACKING — TIMBER HOLDS IT', COLORS.danger, 9);
    game.messageTimer = 9;
    game.aim = { x: 13, y: world.topAt[13] + 1, block: DIRT, valid: true, reach: true, placing: true };
    lookAt(game, game.player.cx, game.player.feet - 3);
    game.renderer.camera.x = Math.max(-160, game.renderer.camera.x - 150);
    for (let i = 0; i < 5; i += 1) game.renderer.burst(13, world.topAt[13], DIRT, 2, 1.4);
    return;
  }

  if (name === 'build') {
    for (let i = 0; i < 3; i += 1) world.erode(3);
    const cut = 35;
    const base = world.topAt[cut];
    const buried = world.gems.find((g) => g.x === cut) ?? world.gems.find((g) => !g.collected);
    const gemY = buried ? buried.y : base + 8;
    // A pit dug straight down to a buried crystal, then bridged and braced with new timber.
    fill(game, cut - 4, base, cut + 3, gemY, AIR);
    fill(game, cut - 4, base, cut + 3, base, WOOD);
    fill(game, cut - 4, base + 1, cut - 4, gemY, STONE);
    fill(game, cut + 3, base + 1, cut + 3, gemY, STONE);
    fill(game, cut - 2, base - 1, cut - 2, base - 3, WOOD);
    fill(game, cut + 1, base - 1, cut + 1, base - 3, WOOD);
    fill(game, cut - 2, base - 4, cut + 1, base - 4, LEAVES);
    fill(game, cut - 5, base - 1, cut - 5, base - 2, WOOD);
    fill(game, cut + 4, base - 1, cut + 4, base - 2, STONE);
    for (let s = 0; s < 5; s += 1) fill(game, cut - 4 + s, base + 4 + s, cut - 4 + s, base + 4 + s, WOOD);
    fill(game, cut - 2, gemY + 1, cut + 2, gemY + 1, SAND);
    if (buried) world.set(buried.x, buried.y, CRYSTAL);
    game.player.x = cut + 0.5 - game.player.w / 2;
    game.player.y = base - 1 - game.player.h - 0.02;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.onGround = true;
    game.player.facing = 1;
    game.player.dead = false;
    collectExcept(game, cut);
    game.score = game.gemScore + 810;
    game.elapsed = 96;
    game.player.selected = 4;
    game.player.inventory = { [GRASS]: 2, [DIRT]: 7, [STONE]: 5, [WOOD]: 8, [LEAVES]: 3, [SAND]: 1 };
    game.player.swing = 0.55;
    game.player.blocksPlaced = 23;
    game.integrity = world.solidTotal / world.initialSolid;
    game.say('TIMBER SPANS WHAT YOU DIG', COLORS.mint, 9);
    game.messageTimer = 9;
    game.aim = { x: cut + 1, y: base + 2, block: DIRT, valid: true, reach: true, placing: true };
    crackRim(game, [[cut + 4, base - 1, 2], [cut - 5, base - 2, 2], [cut + 5, base, 1]]);
    lookAt(game, cut + 2, (base + gemY) / 2 - 0.5);
    for (let i = 0; i < 6; i += 1) game.renderer.burst(cut + 1, base + 2, WOOD, 2, 1.1);
    return;
  }

  if (name === 'fall') {
    for (let i = 0; i < 6; i += 1) world.erode(3);
    collectSome(game, 3);
    game.elapsed = 104;
    game.state = 'lost';
    game.player.dead = true;
    game.player.x = 6.3;
    game.player.y = 48.2;
    game.player.vy = 430;
    game.player.fallSpeed = 430;
    game.player.facing = 1;
    game.integrity = world.solidTotal / world.initialSolid;
    game.renderer.camera.x = -120;
    game.renderer.camera.y = 32 * TILE;
    crackRim(game, [[5, 36, 3], [5, 37, 2], [6, 35, 2], [4, 38, 3], [7, 34, 1]]);
    for (let i = 0; i < 12; i += 1) game.renderer.burst(5, 36, DIRT, 3, 2.6);
    for (let i = 0; i < 14; i += 1) game.renderer.burst(6.6, 44, STONE, 2, 1.8);
    for (let i = 0; i < 6; i += 1) game.renderer.burst(6.5, 47, DIRT, 2, 1.4);
  }
}
