// The delver: a small platformer body that mines, builds and falls into the void.

import { PHYS, START_STOCK, WORLD_H, TILE } from './config.js';

export class Player {
  constructor(world) {
    const spawn = world.spawnPoint();
    this.w = PHYS.width;
    this.h = PHYS.height;
    this.x = spawn.x - this.w / 2;
    this.y = spawn.y - this.h;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.mineTimer = 0;
    this.swing = 0;
    this.placeFlash = 0;
    this.walkPhase = 0;
    this.landSquash = 0;
    this.inventory = { ...START_STOCK };
    this.selected = 1;
    this.blocksMined = 0;
    this.blocksPlaced = 0;
    this.dead = false;
    this.fallSpeed = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get feet() {
    return this.y + this.h;
  }

  collides(world, x, y) {
    const x0 = Math.floor(x + 0.001);
    const x1 = Math.floor(x + this.w - 0.001);
    const y0 = Math.floor(y + 0.001);
    const y1 = Math.floor(y + this.h - 0.001);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (world.solidAt(tx, ty)) return true;
      }
    }
    return false;
  }

  update(dt, world, input) {
    if (this.dead) {
      this.vy = Math.min(PHYS.maxFall, this.vy + PHYS.gravity * dt);
      this.y += (this.vy * dt) / TILE;
      this.fallSpeed = this.vy;
      return;
    }

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * PHYS.runSpeed;
    const control = this.onGround ? 1 : PHYS.airControl;
    const accel = this.onGround ? 1900 : 1200;
    const delta = target - this.vx;
    this.vx += Math.max(-accel * control * dt, Math.min(accel * control * dt, delta));
    if (dir === 0 && this.onGround) this.vx *= Math.pow(0.0009, dt);
    if (dir !== 0) this.facing = dir;

    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (input.jumpPressed) this.jumpBuffer = PHYS.jumpBuffer;
    this.jumpHeld = input.jump;

    if (this.onGround) this.coyote = PHYS.coyote;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = -PHYS.jumpSpeed;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      input.consumeJump?.();
    }
    // A tap is still a real hop: let go early and the jump is cut to a 1.4-tile rise.
    if (!this.jumpHeld && this.vy < -360) this.vy = -360;
    this.vy = Math.min(PHYS.maxFall, this.vy + PHYS.gravity * dt);

    this.moveX(world, (this.vx * dt) / TILE);
    const wasGround = this.onGround;
    this.onGround = false;
    this.moveY(world, (this.vy * dt) / TILE);
    if (!wasGround && this.onGround && this.fallSpeed > 300) this.landSquash = 0.16;
    this.fallSpeed = this.vy;

    this.mineTimer = Math.max(0, this.mineTimer - dt);
    this.swing = Math.max(0, this.swing - dt * 5.2);
    this.placeFlash = Math.max(0, this.placeFlash - dt * 4);
    this.landSquash = Math.max(0, this.landSquash - dt);
    if (Math.abs(this.vx) > 12 && this.onGround) this.walkPhase += dt * Math.abs(this.vx) * 0.055;
    else this.walkPhase *= Math.pow(0.02, dt);

    if (this.y > WORLD_H + 2) this.dead = true;
  }

  moveX(world, dx) {
    if (!dx) return;
    const next = this.x + dx;
    if (!this.collides(world, next, this.y)) {
      this.x = next;
      return;
    }
    this.vx = 0;
  }

  moveY(world, dy) {
    if (!dy) return;
    const next = this.y + dy;
    if (!this.collides(world, this.x, next)) {
      this.y = next;
      if (dy < 0) this.fallSpeed = 0;
      return;
    }
    if (dy > 0) {
      this.y = Math.floor(this.y + this.h + dy) - this.h - 0.001;
      if (this.collides(world, this.x, this.y)) this.y = next - dy;
      this.onGround = true;
    } else {
      this.y = Math.floor(next) + 1.001;
    }
    this.vy = 0;
  }

  canReach(tx, ty) {
    const dx = tx + 0.5 - this.cx;
    const dy = ty + 0.5 - (this.y + this.h * 0.5);
    return Math.hypot(dx, dy) <= PHYS.mineReach;
  }

  overlapsTile(tx, ty) {
    return (
      tx + 1 > this.x + 0.02 && tx < this.x + this.w - 0.02 &&
      ty + 1 > this.y + 0.02 && ty < this.y + this.h - 0.02
    );
  }

  swingPick() {
    this.swing = 1;
  }
}
