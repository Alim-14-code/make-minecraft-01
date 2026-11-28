// The rules of RIMHOLD: what a step does, what mining and building change, and how the isle's rim
// takes itself apart while the player hunts six crystals.
//
// All state lives in one object (`game.run`) so a screenshot scene or a restart can put every number
// back the way it was without tearing anything down.
import {
  AIR,
  BEST_KEY,
  BLOCKS,
  CRYSTAL,
  DIRT,
  GEMS,
  GRASS,
  HOTBAR,
  PULSE_TIME,
  START_COUNT,
  STONE,
} from './config.js';
import { createRandom } from './random.js';
import { World } from './world.js';
import { Player } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const MAX_PARTICLES = 260;

/** A short-lived square of colour: dust from a crack, rubble from a fall, sparkle from a gem. */
function makeParticle(x, y, vx, vy, color, life, size, gravity = 18) {
  return { x, y, vx, vy, color, life, max: life, size, gravity };
}

export function createGame(seed) {
  const random = createRandom(seed);
  let world = new World(random);
  const spawn = world.spawn();
  const player = new Player(spawn.x, spawn.y);

  const run = {
    mode: MODE_TITLE,
    time: 0,
    gems: 0,
    mined: 0,
    placed: 0,
    score: 0,
    message: '',
    messageT: 0,
    pulse: 0,
    shake: 0,
    hotbar: 0,
    inventory: { ...START_COUNT },
    crystalsLost: 0,
    rimDrops: 0,
    best: 0,
    fallTime: 0,
  };
  const particles = [];
  let digCooldown = 0;
  let placeCooldown = 0;
  let lastCrackSound = 0;
  let lastDropSound = 0;

  const game = {
    seed,
    run,
    particles,
    get world() {
      return world;
    },
    player,
  };

  /** Put every number back: fresh isle, fresh body, title screen. */
  game.reset = (mode = MODE_TITLE) => {
    world = new World(createRandom(seed));
    const at = world.spawn();
    player.reset(at.x, at.y);
    run.mode = mode;
    run.time = 0;
    run.gems = 0;
    run.mined = 0;
    run.placed = 0;
    run.score = 0;
    run.message = '';
    run.messageT = 0;
    run.pulse = 0;
    run.shake = 0;
    run.hotbar = 0;
    run.inventory = { ...START_COUNT };
    run.crystalsLost = 0;
    run.rimDrops = 0;
    run.fallTime = 0;
    particles.length = 0;
    digCooldown = 0;
    placeCooldown = 0;
  };

  function say(text, seconds = 2.2) {
    run.message = text;
    run.messageT = seconds;
  }

  function scoreOf() {
    return run.gems * 250 + run.mined * 5 + run.placed * 2;
  }

  function burst(x, y, color, count, spread = 1.4) {
    for (let i = 0; i < count && particles.length < MAX_PARTICLES; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * spread;
      particles.push(makeParticle(x + 0.5, y + 0.5, Math.cos(a) * s, Math.sin(a) * s - 0.6, color, 0.5 + Math.random() * 0.4, 2 + Math.random() * 3, 14));
    }
  }

  /** Keep a crystal in play when the rim drops the ground out from under it. */
  function hideAnotherCrystal() {
    for (let tries = 0; tries < 300; tries += 1) {
      const x = 8 + Math.floor(Math.random() * (world.width - 16));
      const top = world.surfaceRow(x);
      const y = top + 3 + Math.floor(Math.random() * 9);
      if (world.get(x, y) === STONE) {
        world.set(x, y, CRYSTAL);
        say('A crystal tumbles deeper into the isle');
        return;
      }
    }
  }

  game.digAt = (tx, ty) => {
    if (run.mode !== MODE_PLAY) return false;
    if (!world.inBounds(tx, ty)) return false;
    const block = world.get(tx, ty);
    if (block === AIR || !BLOCKS[block].solid) return false;
    if (!player.inReach(tx, ty)) {
      say('Too far to reach');
      return false;
    }
    world.set(tx, ty, AIR);
    world.cracks.delete(world.index(tx, ty));
    run.mined += 1;
    run.score = scoreOf();
    burst(tx, ty, BLOCKS[block].color, block === CRYSTAL ? 14 : 5, block === CRYSTAL ? 2.4 : 1.4);
    if (block === CRYSTAL) {
      run.gems += 1;
      run.pulse = PULSE_TIME;
      run.shake = Math.max(run.shake, 0.18);
      if (run.gems >= GEMS) {
        run.mode = MODE_WON;
        game.onWin?.();
      } else {
        say(`Crystal ${run.gems} of ${GEMS}`, 2.6);
      }
    } else {
      const kind = block === GRASS ? DIRT : block;
      run.inventory[kind] = (run.inventory[kind] ?? 0) + 1;
      game.onMine?.(block);
    }
    run.score = scoreOf();
    return true;
  };

  game.placeAt = (tx, ty) => {
    if (run.mode !== MODE_PLAY) return false;
    if (!world.inBounds(tx, ty) || world.get(tx, ty) !== AIR) return false;
    if (!player.inReach(tx, ty)) {
      say('Too far to reach');
      return false;
    }
    const block = HOTBAR[run.hotbar];
    if ((run.inventory[block] ?? 0) <= 0) {
      say(`${BLOCKS[block].name}: none left`);
      return false;
    }
    if (player.overlaps(tx, ty)) return false;
    world.set(tx, ty, block);
    run.inventory[block] -= 1;
    run.placed += 1;
    run.score = scoreOf();
    burst(tx, ty, BLOCKS[block].color, 3, 0.8);
    game.onPlace?.(block);
    return true;
  };

  game.selectSlot = (index) => {
    if (index >= 0 && index < HOTBAR.length) run.hotbar = index;
  };

  /** The tile under a canvas-space point. */
  game.tileAt = (px, py, tile) => ({ x: Math.floor(px / tile), y: Math.floor(py / tile) });

  game.step = (dt, controls) => {
    if (run.messageT > 0) run.messageT = Math.max(0, run.messageT - dt);
    run.pulse = Math.max(0, run.pulse - dt);
    run.shake = Math.max(0, run.shake - dt * 1.6);
    digCooldown = Math.max(0, digCooldown - dt);
    placeCooldown = Math.max(0, placeCooldown - dt);

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (run.mode === MODE_LOST) {
      run.fallTime += dt;
      return;
    }
    if (run.mode !== MODE_PLAY) return;

    run.time += dt;
    player.step(dt, controls, world);

    if (controls.dig && digCooldown <= 0 && controls.mouse) {
      const tx = Math.floor(controls.mouse.x / controls.tile);
      const ty = Math.floor(controls.mouse.y / controls.tile);
      if (game.digAt(tx, ty)) digCooldown = 0.16;
    }
    if (controls.place && placeCooldown <= 0 && controls.mouse) {
      const tx = Math.floor(controls.mouse.x / controls.tile);
      const ty = Math.floor(controls.mouse.y / controls.tile);
      if (game.placeAt(tx, ty)) placeCooldown = 0.14;
    }

    const slice = world.update(dt, (kind, x, y, block) => {
      if (kind === 'crack') {
        burst(x, y, '#c9b7ff', 2, 0.7);
        if (world.clock - lastCrackSound > 0.22) {
          lastCrackSound = world.clock;
          game.onCrack?.();
        }
      } else {
        run.rimDrops += 1;
        run.shake = Math.max(run.shake, 0.1);
        burst(x, y, BLOCKS[block]?.color ?? '#8d84a8', 4, 1.8);
        if (world.clock - lastDropSound > 0.11) {
          lastDropSound = world.clock;
          game.onDrop?.();
        }
        if (block === CRYSTAL) {
          run.crystalsLost += 1;
          hideAnotherCrystal();
        }
      }
    });
    if (slice) run.shake = Math.max(run.shake, 0.22);

    if (player.isLost(world)) {
      run.mode = MODE_LOST;
      run.fallTime = 0;
      run.shake = 0.5;
      game.onFall?.();
    }
  };

  /** The best score on this machine, if the browser lets us read it. */
  game.readBest = () => {
    try {
      const value = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10);
      return Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  };

  game.finish = () => {
    if (run.mode !== MODE_WON) return;
    if (run.score > run.best) {
      run.best = run.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(run.best));
      } catch {
        // Storage off: the best score is just for this visit.
      }
    }
  };

  run.best = game.readBest();
  return game;
}
