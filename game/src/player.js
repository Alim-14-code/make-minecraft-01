// The player: a small block person with plain platformer physics against the tile grid.
//
// The body is an axis-aligned box in tile units. Movement is accelerated toward the input rather than
// snapped, so walking feels a little weighty, and each axis is resolved on its own so sliding along
// walls and floors works without special cases. There is no floor under the isle: once the body drops
// past the world, the game ends the run.
import { PLAYER } from './config.js';

export class Player {
  constructor(x, y) {
    this.body = {
      x,
      y,
      width: PLAYER.width,
      height: PLAYER.height,
      vx: 0,
      vy: 0,
      onGround: false,
      facing: 1,
    };
    this.walkTime = 0;
    this.coyote = 0;
    this.jumpLatch = false;
    /** Set for the one step after a hard landing, so the game can throw dust and thud. */
    this.justLanded = false;
  }

  reset(x, y) {
    const b = this.body;
    b.x = x;
    b.y = y;
    b.vx = 0;
    b.vy = 0;
    b.onGround = false;
    b.facing = 1;
    this.walkTime = 0;
    this.coyote = 0;
    this.jumpLatch = false;
    this.justLanded = false;
  }

  /** The tile the player's centre is in. */
  tile() {
    return { x: Math.floor(this.body.x + this.body.width / 2), y: Math.floor(this.body.y + this.body.height / 2) };
  }

  /** Whether a point in tile units is within arm's reach of the body's centre. */
  inReach(px, py) {
    const cx = this.body.x + this.body.width / 2;
    const cy = this.body.y + this.body.height / 2;
    return Math.hypot(px + 0.5 - cx, py + 0.5 - cy) <= PLAYER.reach;
  }

  /** Whether a tile box would overlap the player's body (used to refuse placing a block inside yourself). */
  overlaps(tx, ty) {
    const b = this.body;
    return tx + 1 > b.x && tx < b.x + b.width && ty + 1 > b.y && ty < b.y + b.height;
  }

  step(dt, controls, world) {
    const b = this.body;
    const move = Math.max(-1, Math.min(1, controls.move ?? 0));
    const target = move * PLAYER.speed;
    const accel = (b.onGround ? PLAYER.accel : PLAYER.accel * 0.55) * dt;
    if (b.vx < target) b.vx = Math.min(target, b.vx + accel);
    else if (b.vx > target) b.vx = Math.max(target, b.vx - accel);
    if (move !== 0) b.facing = move > 0 ? 1 : -1;

    // Jumping keeps a few frames of grace after walking off a ledge, which reads as fair.
    this.coyote = b.onGround ? 0.1 : Math.max(0, this.coyote - dt);
    if (controls.jump && !this.jumpLatch && this.coyote > 0) {
      b.vy = -PLAYER.jump;
      b.onGround = false;
      this.coyote = 0;
      this.jumpLatch = true;
    }
    if (!controls.jump) this.jumpLatch = false;

    b.vy = Math.min(PLAYER.maxFall, b.vy + PLAYER.gravity * dt);
    if (b.vy < 0 && !controls.jump) b.vy += PLAYER.gravity * 1.4 * dt;

    this.moveAxis(world, b.vx * dt, 0);
    const fallSpeed = b.vy;
    b.onGround = false;
    this.justLanded = false;
    this.moveAxis(world, 0, b.vy * dt);
    if (b.onGround && fallSpeed > 7) this.justLanded = true;

    if (b.onGround && Math.abs(b.vx) > 0.4) this.walkTime += dt * Math.abs(b.vx) * 2.4;
    else this.walkTime *= 0.9;
  }

  /** Move one axis, then push out of any solid tile the body now overlaps. */
  moveAxis(world, dx, dy) {
    const b = this.body;
    b.x += dx;
    b.y += dy;
    const x0 = Math.floor(b.x);
    const x1 = Math.floor(b.x + b.width - 0.0001);
    const y0 = Math.floor(b.y);
    const y1 = Math.floor(b.y + b.height - 0.0001);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (!world.isSolid(tx, ty)) continue;
        if (dx > 0) {
          b.x = tx - b.width;
          b.vx = Math.min(0, b.vx);
        } else if (dx < 0) {
          b.x = tx + 1;
          b.vx = Math.max(0, b.vx);
        }
        if (dy > 0) {
          b.y = ty - b.height;
          b.vy = 0;
          b.onGround = true;
        } else if (dy < 0) {
          b.y = ty + 1;
          b.vy = Math.max(0, b.vy);
        }
      }
    }
    // Keep the body inside the sides of the world so a fall is always a fall, never a walk-off-screen.
    b.x = Math.max(0.02, Math.min(world.width - b.width - 0.02, b.x));
  }

  /** True once the body is well below the last row of the isle: the void has them. */
  isLost(world) {
    return this.body.y > world.height + 0.5;
  }
}
