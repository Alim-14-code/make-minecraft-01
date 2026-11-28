// Entry point: build the game once, then pump the loop. No network, no build step.

import { Game } from './game.js';
import { Input } from './input.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seedValue = Number(params.get('seed'));
const seed = Number.isFinite(seedValue) && seedValue > 0 ? Math.floor(seedValue) : 7;

const game = new Game(canvas, seed);
const input = new Input(canvas);
game.attachInput(input);
canvas.__input = input;

const boot = document.getElementById('boot');
if (boot) boot.remove();

window.__rimhold = { game, input, canvas };
window.__shotReady = false;

const scene = params.get('shot');
let staged = false;
if (scene) {
  setupShot(game, scene);
  staged = true;
}

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!staged) {
    game.update(dt);
    game.renderer.draw(game, dt);
  } else {
    game.renderer.draw(game, dt);
    frames += 1;
    if (frames >= 4) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('beforeunload', () => {
  window.__shotReady = false;
});
