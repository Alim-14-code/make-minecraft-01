// The rules of a run: the isle and the climber, what is carried, the shards brought home, the
// clock, and how a run ends. One step advances the erosion beat, the body, and the dig or build
// the pointer asked for; the score is the shards, the time survived and the isle still there.
import {
  AIR,
  CRYSTAL,
  DEATH_ROW,
  DIRT,
  ERODE_EVERY,
  ERODE_FLOOR,
  ERODE_HITS,
  ERODE_PER_GEM,
  ERODE_SWEEP,
  GEM,
  GRASS,
  GEMS,
  HOTBAR,
  LEAVES,
  PLAYER,
  SAND,
  START_KIT,
  STONE,
  TILE,
  VIEW,
  WOOD,
} from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const MINE_COOLDOWN = 0.16;
const BUILD_COOLDOWN = 0.18;
const MAX_PARTICLES = 420;

export function createGame(random, audio) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, shake: 0 };
  const particles = [];
  const run = {
    mode: MODE_TITLE,
    time: 0,
    gems: 0,
    score: 0,
    best: 0,
    slot: 0,
    carried: { ...START_KIT },
    dug: 0,
    placed: 0,
    wards: 0,
    toast: '',
    toastTime: 0,
    cause: '',
  };
  let erodeClock = 0;
  let mineClock = 0;
  let buildClock = 0;
  let crackSoundClock = 0;
  let deathClock = 0;
  let wasOnGround = true;

  const integrity = () => Math.max(0, Math.min(1, world.state.bodyLeft / world.state.bodyTotal));

  function reset() {
    world.generate();
    start();
  }

  function start() {
    player.spawn(WORLD_CENTER);
    Object.assign(run, {
      mode: MODE_PLAY,
      time: 0,
      gems: 0,
      score: 0,
      slot: 0,
      carried: { ...START_KIT },
      dug: 0,
      placed: 0,
      wards: 0,
      toast: 'The rim is already cracking — shore it up.',
      toastTime: 3.4,
      cause: '',
    });
    particles.length = 0;
    erodeClock = 0;
    mineClock = 0;
    buildClock = 0;
    deathClock = 0;
    world.state.gemsTaken = 0;
    for (const gem of world.state.gems) gem.taken = false;
    follow(1);
  }

  const WORLD_CENTER = Math.floor(world.width / 2);

  function follow(rate) {
    const tx = player.midX() * TILE - VIEW.width / 2;
    const ty = player.midY() * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function toast(text, seconds = 2.6) {
    run.toast = text;
    run.toastTime = seconds;
  }

  function burst(cx, cy, color, count, power = 3) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      particles.push({
        x: cx + Math.random(),
        y: cy + Math.random(),
        vx: (Math.random() - 0.5) * power,
        vy: -Math.random() * power - 0.5,
        life: 0.5 + Math.random() * 0.7,
        max: 1,
        size: 2 + Math.random() * 4,
        color,
        gravity: 14,
        glow: false,
      });
    }
  }

  function sparkle(cx, cy) {
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2;
      particles.push({
        x: cx + 0.5,
        y: cy + 0.5,
        vx: Math.cos(angle) * (2 + Math.random() * 4),
        vy: Math.sin(angle) * (2 + Math.random() * 4),
        life: 0.7 + Math.random() * 0.5,
        max: 1.2,
        size: 2 + Math.random() * 3,
        color: '#ff8fc0',
        gravity: 4,
        glow: true,
      });
    }
  }

  /** Take the block under the pointer, if it is in reach. */
  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    audio.dig(id);
    burst(cx, cy, id === GRASS ? '#7ec96b' : blockColor(id), 7, 3.2);
    for (const fell of world.state.lastDrop) burst(fell.x, fell.y, fell.id === LEAVES ? '#4fa45a' : '#8a5a3b', 2, 1.6);
    if (id === GEM) collectGem(cx, cy);
    else if (id === CRYSTAL) {
      run.carried[CRYSTAL] = (run.carried[CRYSTAL] ?? 0) + 1;
      toast('Brightcrystal — set it down to ward the rim.', 2.8);
    } else if (id === GRASS) run.carried[DIRT] += 1;
    else if (id in run.carried) run.carried[id] += 1;
    return true;
  }

  /** Set the selected block into the pointed cell, if it is empty and out of the body. */
  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if ((run.carried[id] ?? 0) <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    audio.place();
    burst(cx, cy, blockColor(id), 4, 2);
    if (id === CRYSTAL) {
      run.wards += 1;
      toast('Ward raised — the rim holds here.', 2.4);
      camera.shake = Math.max(camera.shake, 3);
    }
    return true;
  }

  function collectGem(cx, cy) {
    run.gems += 1;
    world.state.gemsTaken = run.gems;
    audio.gem();
    sparkle(cx, cy);
    camera.shake = Math.max(camera.shake, 6);
    if (run.gems >= GEMS) {
      run.mode = MODE_WON;
      run.score = score();
      audio.win();
      toast('All six shards. The isle held.', 5);
    } else {
      toast(`Shard ${run.gems} of ${GEMS} — the isle bites back harder.`, 3);
    }
  }

  function score() {
    return run.gems * 1000 + Math.floor(run.time) * 12 + Math.round(integrity() * 500) + run.wards * 60;
  }

  function updateParticles(dt) {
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
  }

  function erodeStep(dt) {
    const interval = Math.max(ERODE_FLOOR, ERODE_EVERY - run.gems * ERODE_PER_GEM);
    erodeClock += dt;
    crackSoundClock = Math.max(0, crackSoundClock - dt);
    if (erodeClock < interval) return;
    erodeClock -= interval;
    const px = Math.floor(player.midX());
    const py = Math.floor(player.midY());
    const events = world.erode(px, py, ERODE_SWEEP, ERODE_HITS);
    let broke = 0;
    for (const event of events) {
      if (event.broken) {
        broke += 1;
        burst(event.x, event.y, blockColor(event.id), 9, 4);
        for (const fell of world.state.lastDrop) burst(fell.x, fell.y, '#4fa45a', 2, 1.4);
      } else {
        burst(event.x, event.y, '#2b1b16', 3, 1.6);
      }
    }
    if (broke > 0) {
      audio.crumble();
      camera.shake = Math.max(camera.shake, 2.5 + broke * 1.5);
    } else if (events.length > 0 && crackSoundClock <= 0) {
      audio.crack();
      crackSoundClock = 0.35;
    }
  }

  function blockColor(id) {
    const table = {
      [DIRT]: '#8a5a3b',
      [STONE]: '#6d7681',
      [SAND]: '#ddc786',
      [WOOD]: '#9a6b3f',
      [LEAVES]: '#3f8f4f',
      [CRYSTAL]: '#66e0ff',
      [GEM]: '#ff5d8f',
    };
    return table[id] ?? '#7f8c8d';
  }

  /** One step of play at a fixed dt. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.toastTime = Math.max(0, run.toastTime - dt);
    camera.shake = Math.max(0, camera.shake - dt * 18);

    erodeStep(dt);
    mineClock = Math.max(0, mineClock - dt);
    buildClock = Math.max(0, buildClock - dt);

    player.update(dt, controls.move, controls.jump);
    if (player.body.onGround && !wasOnGround && player.body.vy >= 0) audio.land();
    wasOnGround = player.body.onGround;

    if (controls.slot >= 0) run.slot = controls.slot;
    const wheel = controls.wheel ?? 0;
    if (wheel !== 0) run.slot = (run.slot + wheel + HOTBAR.length) % HOTBAR.length;

    if (controls.dig && mineClock <= 0) {
      const cell = cellAt(controls.mouse.x, controls.mouse.y);
      if (digAt(cell.x, cell.y)) mineClock = MINE_COOLDOWN;
    }
    if (controls.place && buildClock <= 0) {
      const cell = cellAt(controls.mouse.x, controls.mouse.y);
      if (placeAt(cell.x, cell.y)) buildClock = BUILD_COOLDOWN;
    }

    // Falling out of the isle is the one way to lose: the void is patient.
    if (player.body.y > DEATH_ROW) {
      run.mode = MODE_LOST;
      run.cause = 'You fell into the Hollow';
      run.score = score();
      audio.fall();
      audio.lose();
      deathClock = 0;
    }

    run.score = score();
    updateParticles(dt);
    follow(0.14);
    if (camera.shake > 0) {
      camera.x += (Math.random() - 0.5) * camera.shake;
      camera.y += (Math.random() - 0.5) * camera.shake;
    }
  }

  reset();
  run.mode = MODE_TITLE;

  return {
    world,
    player,
    run,
    camera,
    particles,
    reset,
    start,
    step,
    follow,
    cellAt,
    digAt,
    placeAt,
    score,
    integrity,
    toast,
    burst,
    sparkle,
    blockColor,
  };
}
