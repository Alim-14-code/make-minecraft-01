// Keyboard and mouse, mapped into the canvas's fixed 1280x720 space.

import { VIEW_W, VIEW_H } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, left: false, right: false };
    this.leftPressed = false;
    this.rightPressed = false;
    this.leftReleased = false;
    this.jumpPressed = false;
    this.anyKeyPressed = false;
    this.onFirstGesture = null;
    this.gestured = false;

    window.addEventListener('keydown', (event) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      if (event.code === 'Space' || event.code === 'KeyW' || event.code === 'ArrowUp') this.jumpPressed = true;
      this.noteGesture();
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.left = false;
      this.mouse.right = false;
    });

    const point = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
    };

    canvas.addEventListener('mousemove', point);
    canvas.addEventListener('mousedown', (event) => {
      point(event);
      this.noteGesture();
      if (event.button === 0) {
        this.mouse.left = true;
        this.leftPressed = true;
      }
      if (event.button === 2) {
        this.mouse.right = true;
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) {
        this.mouse.left = false;
        this.leftReleased = true;
      }
      if (event.button === 2) this.mouse.right = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  noteGesture() {
    if (this.gestured) return;
    this.gestured = true;
    this.onFirstGesture?.();
    this.anyKeyPressed = true;
  }

  get left() {
    return this.keys.has('KeyA') || this.keys.has('ArrowLeft');
  }

  get right() {
    return this.keys.has('KeyD') || this.keys.has('ArrowRight');
  }

  get jump() {
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
  }

  consumeJump() {
    this.jumpPressed = false;
  }

  hit(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
    this.leftPressed = false;
    this.rightPressed = false;
    this.leftReleased = false;
    this.jumpPressed = false;
    this.anyKeyPressed = false;
  }
}
