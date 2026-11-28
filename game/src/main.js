// Boot and the one loop. Input is read each frame, the game advances in fixed 1/60 s steps and the
// renderer paints whatever is there.
//
// ?seed=N fixes the isle. ?shot=title|rim|build|fall stages one scene, paints it twice and sets
// window.__shotReady so a headless browser knows the frame is ready.
import { STEP, TILE, VIEW } from './config.js';
import { createGame, MODE_LOST, MODE_PLAY, MODE_PAUSED, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas, seed);
const audio = createAudio();

if (!shot) {
  game.onMine = (block) => audio.mine(block);
  game.onPlace = (block) => audio.place(block);
  game.onCrack = () => audio.crack();
  game.onDrop = () => audio.drop();
  game.onFall = () => audio.fall();
  game.onWin = () => {
    audio.win();
    game.finish();
  };
}

function unlockAudio() {
  audio.unlock();
}

if (shot) {
  const mouse = stageShot(shot, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas, VIEW);
  let accumulator = 0;
  let last = performance.now();

  function startRun() {
    input.flush();
    game.reset(MODE_PLAY);
    audio.unlock();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const { run } = game;
    if (actions & ACTION_CONFIRM) {
      if (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST) startRun();
    }
    if (actions & ACTION_CONFIRM && run.mode === MODE_PAUSED) run.mode = MODE_PLAY;

    while (accumulator >= STEP) {
      const clicks = input.takeClicks();
      const before = run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        dig: clicks.dig,
        place: clicks.place,
        mouse: input.mouse,
        tile: TILE,
      });
      const picked = input.takeSlot();
      if (picked >= 0) game.selectSlot(picked);
      if (before === MODE_PLAY && run.mode === MODE_WON) game.finish();
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse);
  }

  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}
