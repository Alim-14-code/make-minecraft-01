// Keyboard and mouse, read once per simulation step.
//
// The canvas is letterboxed by CSS, so pointer coordinates are mapped back through the element's
// bounding box into the 1280 x 720 drawing space; the rest of the game never sees a CSS pixel.
// Clicks are queued and handed out per step, so a fast click can never be swallowed by a long frame.

const KEY_MOVE = {
  KeyA: -1,
  ArrowLeft: -1,
  KeyD: 1,
  ArrowRight: 1,
};

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, view) {
  const keys = new Set();
  const pressed = new Set();
  // `pressed` remembers which keys went down this frame; it is only read by flush() today, but
  // keeping it here means a future action can ask "was this key fresh?" without new plumbing.
  const mouse = { x: view.width / 2, y: view.height / 2, inside: false };
  let clicks = { dig: false, place: false };
  let slot = -1;
  let confirm = false;
  let pause = false;
  let digHeld = false;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = view.width / Math.max(1, rect.width);
    const scaleY = view.height / Math.max(1, rect.height);
    mouse.x = (event.clientX - rect.left) * scaleX;
    mouse.y = (event.clientY - rect.top) * scaleY;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') {
      confirm = true;
      event.preventDefault();
    }
    if (event.code === 'Escape' || event.code === 'KeyP') pause = true;
    if (event.code === 'KeyR') confirm = true;
    const digit = Number.parseInt(event.code.replace('Digit', ''), 10);
    if (Number.isInteger(digit) && digit >= 1 && digit <= 4) slot = digit - 1;
    if (event.code === 'KeyF') clicks = { ...clicks, place: true };
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  canvas.addEventListener('pointermove', (event) => {
    toCanvas(event);
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    toCanvas(event);
    mouse.inside = true;
    canvas.setPointerCapture?.(event.pointerId);
    if (event.button === 0) {
      clicks = { ...clicks, dig: true };
      digHeld = true;
    } else if (event.button === 2) {
      clicks = { ...clicks, place: true };
    }
    confirm = true;
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) digHeld = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', () => {
    keys.clear();
    digHeld = false;
  });

  return {
    move() {
      let move = 0;
      for (const [code, dir] of Object.entries(KEY_MOVE)) if (keys.has(code)) move += dir;
      return Math.max(-1, Math.min(1, move));
    },
    jump() {
      return keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space');
    },
    mouse,
    /** Clicks since the last step: dig on the left button, place on the right (or F). */
    takeClicks() {
      const out = { ...clicks, dig: clicks.dig || digHeld };
      clicks = { dig: false, place: false };
      return out;
    },
    digHeld() {
      return digHeld;
    },
    takeSlot() {
      const s = slot;
      slot = -1;
      return s;
    },
    takeActions() {
      const actions = (confirm ? ACTION_CONFIRM : 0) | (pause ? ACTION_PAUSE : 0);
      confirm = false;
      pause = false;
      return actions;
    },
    /** Forget any queued click and key press (used when a screen changes under the player). */
    flush() {
      clicks = { dig: false, place: false };
      pressed.clear();
    },
  };
}
