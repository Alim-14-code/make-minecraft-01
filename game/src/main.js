// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps, and
// the renderer paints what is there. Title, play, paused, won and lost screens live in game.js.
//
// ?seed=N fixes the isle. ?shot=start|rim|build|fall (with &seed=N) stages that scene once, paints
// it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);
window.__rimhold = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best then lasts this visit only.
  }
}

game.run.best = readBest();

function runShot(name) {
  const mouse = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  const mouse = input.mouse;
  let accumulator = 0;
  let last = performance.now();
  let previous = game.run.mode;

  function finish() {
    if ((game.run.mode === MODE_WON || game.run.mode === MODE_LOST) && game.run.score > game.run.best) {
      game.run.best = game.run.score;
      writeBest(game.run.best);
    }
  }

  window.addEventListener('pointerdown', () => audio.unlock(), { once: false });
  window.addEventListener('keydown', () => audio.unlock(), { once: false });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) game.toast(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
    const { run } = game;

    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.reset();
      previous = run.mode;
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) {
      run.mode = MODE_PAUSED;
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) {
      run.mode = MODE_PLAY;
    }

    const wheel = input.takeWheel();
    const slot = input.takeSlot();
    while (accumulator >= STEP) {
      game.step(STEP, {
        move: input.move(),
        jump: input.jumpHeld(),
        slot,
        wheel,
        dig: mouse.dig,
        place: mouse.place,
        mouse,
      });
      accumulator -= STEP;
    }
    if (previous === MODE_PLAY && run.mode !== MODE_PLAY) finish();
    previous = run.mode;
    renderer.draw(game, mouse);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
