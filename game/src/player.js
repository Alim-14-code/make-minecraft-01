// The climber: a small box body that walks, jumps and falls through the block grid, stopped by
// solid cells on each axis in turn. It also answers the two questions the rules ask of it: how far
// its hands reach, and whether a cell would be placed inside its own body.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, walk: 0, coyote: 0 };
  let jumpHeld = false;

  function spawn(x) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = world.groundAt(x) - PLAYER.height - 0.01;
    body.vx = 0;
    body.vy = 0;
    body.onGround = true;
    body.facing = 1;
    body.walk = 0;
    body.coyote = 0;
    jumpHeld = false;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** Advance one step with `move` (-1, 0, 1) and whether jump is held. */
  function update(dt, move, jump) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    const wantsJump = jump && !jumpHeld;
    jumpHeld = jump;
    body.coyote = body.onGround ? 0.1 : Math.max(0, body.coyote - dt);
    if (wantsJump && body.coyote > 0) {
      body.vy = -PLAYER.jump;
      body.onGround = false;
      body.coyote = 0;
    }
    body.vy = Math.min(body.vy + PLAYER.gravity * dt, 32);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) {
      body.y = ny;
    } else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else {
        body.y = Math.ceil(ny);
      }
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) body.y -= 0.5; // a block was set into the climber: step up out of it
    body.walk = body.onGround && Math.abs(body.vx) > 0.1 ? body.walk + dt * 9 : 0;
  }

  const midX = () => body.x + PLAYER.width / 2;
  const midY = () => body.y + PLAYER.height / 2;

  /** Whether a cell is close enough to touch. */
  function reaches(cx, cy) {
    return Math.hypot(cx + 0.5 - midX(), cy + 0.5 - midY()) <= PLAYER.reach;
  }

  /** Whether a cell would overlap the climber's own body. */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps, midX, midY, blocked };
}
