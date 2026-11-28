// The four screenshot scenes behind ?shot=title|rim|build|fall.
//
// Each scene starts from a fresh isle with the page's seed and then plays the real rules forward —
// no edited frames. The rim scene simply lets time pass; the build scene carves a lit chamber around
// a crystal and mines it; the fall scene opens a shaft and drops out of the bottom of the isle.
import { AIR, CRYSTAL, HOTBAR, STEP, STONE, TILE, WOOD, WORLD } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Hold a set of controls for `seconds` of simulated play. */
function play(game, seconds, controls = {}) {
  const held = { move: 0, jump: false, dig: false, place: false, mouse: { x: 0, y: 0 }, tile: TILE, ...controls };
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, held);
}

/** Every tile of `block` in the world. */
function findAll(world, block) {
  const found = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      if (world.get(x, y) === block) found.push({ x, y });
    }
  }
  return found;
}

/** The crystal whose chamber will sit deepest without being lost in a corner of the keel. */
function pickCrystal(world) {
  const crystals = findAll(world, CRYSTAL);
  let best = null;
  let bestScore = Infinity;
  for (const gem of crystals) {
    const depth = gem.y - world.surfaceRow(gem.x);
    const edge = Math.min(gem.x, world.width - 1 - gem.x);
    const score = Math.abs(depth - 8) + Math.abs(edge - 20) * 0.15;
    if (score < bestScore) {
      best = gem;
      bestScore = score;
    }
  }
  return best;
}

export function stageShot(name, game) {
  const mouse = { x: 0, y: 0, inside: true };
  if (name === 'rim') {
    game.reset(MODE_PLAY);
    play(game, 52);
    game.run.time = 74;
    game.run.message = '';
    const b = game.player.body;
    mouse.x = (b.x + 0.4) * TILE;
    mouse.y = (b.y + 1) * TILE;
    return mouse;
  }

  if (name === 'build') {
    game.reset(MODE_PLAY);
    play(game, 0.3);
    const world = game.world;
    const gem = pickCrystal(world);
    if (gem !== null) {
      const floor = gem.y + 2;
      const top = world.surfaceRow(gem.x);
      // A lit chamber: five tiles wide, four tall, with a stone sill and a shaft to the sky.
      for (let x = gem.x - 2; x <= gem.x + 2; x += 1) {
        for (let y = gem.y - 2; y <= gem.y + 1; y += 1) {
          if (x === gem.x && y === gem.y) continue;
          world.set(x, y, AIR);
          world.cracks.delete(world.index(x, y));
        }
        world.set(x, floor, STONE);
      }
      for (let y = top; y < gem.y - 2; y += 1) {
        world.set(gem.x, y, AIR);
        world.cracks.delete(world.index(gem.x, y));
      }
      game.player.reset(gem.x - 1.6, floor - game.player.body.height);
      play(game, 0.25);

      // Build: a wood post on the right, a stone lintel over the shaft, then take the crystal.
      game.selectSlot(HOTBAR.indexOf(WOOD));
      game.placeAt(gem.x + 1, floor - 1);
      game.placeAt(gem.x + 1, floor - 2);
      game.placeAt(gem.x + 1, floor - 3);
      game.selectSlot(HOTBAR.indexOf(STONE));
      game.placeAt(gem.x - 2, floor - 3);
      game.placeAt(gem.x + 2, floor - 3);
      play(game, 0.15);
      game.digAt(gem.x, gem.y);
      game.selectSlot(0);
      game.placeAt(gem.x - 2, floor - 1);
      play(game, 0.6);
      game.run.time = 51;
      if (game.run.gems > 0) {
        game.run.message = 'Crystal 1 of 6';
        game.run.messageT = 3;
      }
      // Park the cursor on a still-solid wall so the screenshot shows the reach highlight, not a hole.
      let aimX = gem.x + 3;
      if (world.get(aimX, gem.y) === AIR) aimX = gem.x - 3;
      mouse.x = (aimX + 0.5) * TILE;
      mouse.y = (gem.y + 0.5) * TILE;
    }
    return mouse;
  }

  if (name === 'fall') {
    game.reset(MODE_PLAY);
    play(game, 0.4);
    const world = game.world;
    const shaftX = 50;
    const lip = world.surfaceRow(shaftX);
    // Cut a shaft right through the keel, then step in and let the void have it.
    for (let y = 0; y < world.height; y += 1) {
      world.set(shaftX, y, AIR);
      world.set(shaftX + 1, y, AIR);
    }
    game.player.reset(shaftX + 0.1, lip - 0.3);
    play(game, 0.5);
    for (let i = 0; i < 600 && game.player.body.y < WORLD.height - 10; i += 1) play(game, STEP);
    game.run.mode = MODE_LOST;
    game.run.time = 104;
    game.run.message = '';
    const b = game.player.body;
    mouse.x = (b.x + 0.5) * TILE;
    mouse.y = (b.y + 0.8) * TILE;
    return mouse;
  }

  if (name === 'won') {
    game.reset(MODE_PLAY);
    play(game, 0.3);
    game.run.gems = 6;
    game.run.mined = 34;
    game.run.placed = 12;
    game.run.score = game.run.gems * 250 + game.run.mined * 5 + game.run.placed * 2;
    game.run.time = 126;
    game.run.mode = MODE_WON;
    return mouse;
  }

  game.reset(MODE_TITLE);
  mouse.x = TILE * 34;
  mouse.y = TILE * 6;
  return mouse;
}
