// All of RIMHOLD's art is drawn here, procedurally, straight onto one canvas.

import {
  TILE, VIEW_W, VIEW_H, WORLD_W, WORLD_H,
  AIR, GRASS, DIRT, STONE, WOOD, LEAVES, CRYSTAL, SAND,
  BLOCKS, HOTBAR, GEMS_TO_WIN, COLORS, PLAYER_LOOK,
} from './config.js';
import { hash2, clamp, lerp } from './random.js';

const PALETTE = (block) => BLOCKS[block]?.palette ?? ['#5c6675'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.camera = { x: 0, y: 0 };
    this.shake = 0;
    this.flash = 0;
    this.particles = [];
    this.stars = [];
    this.motes = [];
    this.time = 0;
    this.seedStars();
    this.camera.x = (WORLD_W * TILE - VIEW_W) / 2;
    this.camera.y = 12 * TILE;
  }

  seedStars() {
    for (let i = 0; i < 150; i += 1) {
      this.stars.push({
        x: hash2(i, 1, 5) * VIEW_W,
        y: hash2(i, 2, 9) * VIEW_H,
        size: 0.6 + hash2(i, 3, 2) * 1.9,
        twinkle: hash2(i, 4, 3) * 6.28,
        depth: 0.2 + hash2(i, 5, 8) * 0.8,
      });
    }
    for (let i = 0; i < 26; i += 1) {
      this.motes.push({
        x: hash2(i, 11, 4) * VIEW_W,
        y: hash2(i, 12, 6) * VIEW_H,
        speed: 4 + hash2(i, 13, 1) * 12,
        drift: hash2(i, 14, 9) * 6,
        size: 1 + hash2(i, 15, 3) * 2.4,
        phase: hash2(i, 16, 2) * 6.28,
      });
    }
  }

  follow(target, dt, instant = false) {
    const tx = target.x * TILE - VIEW_W / 2;
    const ty = target.y * TILE - VIEW_H * 0.52;
    const maxX = WORLD_W * TILE - VIEW_W;
    const maxY = WORLD_H * TILE - VIEW_H * 0.35;
    const wantX = clamp(tx, 0, Math.max(0, maxX));
    const wantY = clamp(ty, 0, Math.max(0, maxY));
    if (instant) {
      this.camera.x = wantX;
      this.camera.y = wantY;
    } else {
      this.camera.x = lerp(this.camera.x, wantX, 1 - Math.pow(0.0015, dt));
      this.camera.y = lerp(this.camera.y, wantY, 1 - Math.pow(0.004, dt));
    }
  }

  screenToTile(sx, sy) {
    return {
      x: Math.floor((sx + this.camera.x) / TILE),
      y: Math.floor((sy + this.camera.y) / TILE),
    };
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  addFlash(amount) {
    this.flash = Math.min(0.5, this.flash + amount);
  }

  burst(tx, ty, block, count = 10, power = 2.2) {
    const colors = BLOCKS[block]?.spark ?? ['#8fa3b0', '#c3d1da'];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: (tx + 0.5) * TILE,
        y: (ty + 0.5) * TILE,
        vx: (Math.random() - 0.5) * power * TILE,
        vy: (Math.random() - 0.85) * power * TILE * 0.85,
        life: 0.45 + Math.random() * 0.5,
        max: 1,
        size: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 900,
        glow: block === CRYSTAL,
      });
    }
  }

  sparkle(tx, ty, count = 6) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: (tx + 0.5) * TILE,
        y: (ty + 0.5) * TILE,
        vx: (Math.random() - 0.5) * 90,
        vy: -40 - Math.random() * 90,
        life: 0.6 + Math.random() * 0.6,
        max: 1,
        size: 1.6 + Math.random() * 2.6,
        color: '#9dfff5',
        gravity: -30,
        glow: true,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(game, dt) {
    this.time += dt;
    const ctx = this.ctx;
    this.updateParticles(dt);
    this.shake *= Math.pow(0.02, dt);
    this.flash = Math.max(0, this.flash - dt * 1.4);

    this.drawVoid(ctx);
    ctx.save();
    let sx = 0;
    let sy = 0;
    if (this.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
    }
    ctx.translate(-this.camera.x + sx, -this.camera.y + sy);
    this.drawTiles(ctx, game.world);
    if (game.state === 'play') this.drawAim(ctx, game);
    if (game.state !== 'lost' || game.player.dead) this.drawPlayer(ctx, game);
    this.drawParticles(ctx);
    ctx.restore();

    this.drawHud(ctx, game);
    if (game.state === 'title') this.drawTitle(ctx, game);
    if (game.state === 'lost') this.drawLost(ctx, game);
    if (game.state === 'won') this.drawWon(ctx, game);

    if (this.flash > 0.002) {
      ctx.fillStyle = `rgba(140, 255, 240, ${this.flash * 0.5})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    this.drawVignette(ctx);
  }

  drawVoid(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, COLORS.voidTop);
    g.addColorStop(0.55, COLORS.voidMid);
    g.addColorStop(1, COLORS.voidDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    const nx = -this.camera.x * 0.04;
    const ny = -this.camera.y * 0.04;
    const blob = (x, y, r, color) => {
      const rad = ctx.createRadialGradient(x, y, 0, x, y, r);
      rad.addColorStop(0, color);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    blob(300 + nx, 190 + ny, 460, COLORS.nebulaA);
    blob(980 + nx, 420 + ny, 520, COLORS.nebulaB);
    blob(640 + nx, 680 + ny, 380, 'rgba(64, 32, 90, 0.14)');

    for (const star of this.stars) {
      const tw = 0.55 + 0.45 * Math.sin(this.time * 1.2 + star.twinkle);
      const x = (star.x + nx * star.depth * 2) % VIEW_W;
      const y = (star.y + ny * star.depth * 2) % VIEW_H;
      ctx.fillStyle = `rgba(210, 224, 255, ${0.28 + tw * 0.5})`;
      ctx.fillRect(x, y, star.size, star.size);
      if (star.size > 2.1) {
        ctx.fillStyle = `rgba(160, 240, 230, ${0.18 * tw})`;
        ctx.fillRect(x - 2, y + star.size / 2, 6, 1);
      }
    }

    for (const mote of this.motes) {
      const x = (mote.x + Math.sin(this.time * 0.4 + mote.phase) * 18 - this.camera.x * 0.12) % (VIEW_W + 40);
      const y = (mote.y - this.time * mote.speed - this.camera.y * 0.12) % (VIEW_H + 40);
      ctx.fillStyle = 'rgba(90, 220, 200, 0.16)';
      ctx.beginPath();
      ctx.arc((x + VIEW_W + 40) % (VIEW_W + 40) - 20, (y + VIEW_H + 40) % (VIEW_H + 40) - 20, mote.size, 0, 6.28);
      ctx.fill();
    }

    // Far, broken islands hanging in the dark, for scale.
    const far = [
      { x: 150, y: 520, w: 120, h: 26, a: 0.3 },
      { x: 1090, y: 250, w: 90, h: 18, a: 0.22 },
      { x: 1010, y: 620, w: 150, h: 34, a: 0.18 },
    ];
    for (const f of far) {
      const x = f.x - this.camera.x * 0.24;
      const y = f.y - this.camera.y * 0.24;
      ctx.fillStyle = `rgba(44, 54, 82, ${f.a})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + f.w, y);
      ctx.lineTo(x + f.w * 0.7, y + f.h);
      ctx.lineTo(x + f.w * 0.34, y + f.h * 1.4);
      ctx.lineTo(x + f.w * 0.12, y + f.h * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawTiles(ctx, world) {
    const x0 = Math.max(0, Math.floor(this.camera.x / TILE) - 1);
    const x1 = Math.min(world.w - 1, Math.ceil((this.camera.x + VIEW_W) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(this.camera.y / TILE) - 1);
    const y1 = Math.min(world.h - 1, Math.ceil((this.camera.y + VIEW_H) / TILE) + 1);

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const block = world.get(x, y);
        if (block === AIR) continue;
        this.drawBlock(ctx, world, x, y, block);
      }
    }
  }

  drawBlock(ctx, world, x, y, block) {
    const px = x * TILE;
    const py = y * TILE;
    const pal = PALETTE(block);
    const v = world.variantAt(x, y);
    const above = world.get(x, y - 1);
    const ry = hash2(x, y, 21);
    const rx = hash2(x, y, 33);

    ctx.fillStyle = pal[v % pal.length];
    ctx.fillRect(px, py, TILE, TILE);

    if (block === GRASS) {
      ctx.fillStyle = pal[1];
      ctx.fillRect(px, py, TILE, TILE * 0.42);
      ctx.fillStyle = pal[3];
      for (let i = 0; i < 3; i += 1) {
        const gx = px + 3 + hash2(x, y + i, 41) * (TILE - 6);
        const gh = 4 + hash2(x, y + i, 43) * 6;
        ctx.fillRect(gx, py - gh + 2, 2, gh);
      }
      ctx.fillStyle = pal[4];
      ctx.fillRect(px, py + TILE * 0.4, TILE, 4);
      if (above === AIR) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px, py, TILE, 2);
      }
    } else if (block === DIRT) {
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = pal[(i + v) % pal.length];
        ctx.globalAlpha = 0.55;
        ctx.fillRect(px + hash2(x, y + i, 51) * (TILE - 5), py + hash2(x + i, y, 52) * (TILE - 5), 4, 3);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(px, py + TILE - 3, TILE, 3);
    } else if (block === STONE) {
      ctx.strokeStyle = 'rgba(20,26,34,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const sh = hash2(x, y, 61);
      ctx.moveTo(px + 4 + sh * 14, py + 2);
      ctx.lineTo(px + 2 + sh * 16, py + TILE * 0.55);
      ctx.lineTo(px + 8 + sh * 10, py + TILE - 3);
      ctx.stroke();
      ctx.fillStyle = pal[1];
      ctx.fillRect(px, py, TILE, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(px, py + TILE - 3, TILE, 3);
    } else if (block === WOOD) {
      ctx.fillStyle = pal[2];
      ctx.fillRect(px + 3, py, 3, TILE);
      ctx.fillRect(px + TILE - 7, py, 3, TILE);
      ctx.fillStyle = pal[3];
      ctx.fillRect(px + 9, py, 2, TILE);
      ctx.fillStyle = 'rgba(30,18,10,0.35)';
      ctx.fillRect(px + 12, py + 4, 1.5, TILE - 8);
    } else if (block === LEAVES) {
      ctx.fillStyle = pal[0];
      ctx.fillRect(px, py, TILE, TILE);
      const dots = ['#4b9567', '#2f6b4a', '#1d4a33', '#5aa877'];
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = dots[(i + v) % dots.length];
        const cxp = px + 3 + hash2(x + i, y, 71) * (TILE - 7);
        const cyp = py + 3 + hash2(x, y + i, 72) * (TILE - 7);
        ctx.beginPath();
        ctx.arc(cxp, cyp, 2.4, 0, 6.28);
        ctx.fill();
      }
      if (above === AIR) {
        ctx.fillStyle = 'rgba(150, 220, 170, 0.14)';
        ctx.fillRect(px, py, TILE, 3);
      }
    } else if (block === SAND) {
      ctx.fillStyle = pal[1];
      ctx.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 ? pal[2] : pal[3];
        ctx.globalAlpha = 0.5;
        ctx.fillRect(px + hash2(x, y + i, 81) * (TILE - 3), py + hash2(x + i, y, 82) * (TILE - 2), 2, 2);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(px, py + TILE - 3, TILE, 3);
    } else if (block === CRYSTAL) {
      ctx.fillStyle = '#2a2036';
      ctx.fillRect(px, py, TILE, TILE);
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 2.4 + rx * 9);
      const cx = px + TILE / 2;
      const cy = py + TILE / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(80, 245, 225, 0.9)';
      ctx.shadowBlur = 16 * pulse;
      ctx.fillStyle = `rgba(66, 224, 207, ${0.75 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(cx, py + 2);
      ctx.lineTo(px + TILE - 4, cy);
      ctx.lineTo(cx, py + TILE - 2);
      ctx.lineTo(px + 4, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(220, 255, 250, ${0.75 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(cx, py + 4);
      ctx.lineTo(cx + 3, cy);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx - 2, cy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = `rgba(120, 250, 235, ${0.5 + 0.4 * pulse})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    }

    const stage = world.crackOf(x, y);
    if (stage > 0) {
      const paths = [
        [[0.1, 0.08], [0.4, 0.34], [0.24, 0.55], [0.46, 0.95]],
        [[0.92, 0.14], [0.68, 0.34], [0.82, 0.56], [0.62, 0.88]],
        [[0.52, 0.02], [0.42, 0.3], [0.58, 0.5], [0.5, 0.72]],
      ];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let p = 0; p < Math.min(paths.length, stage + 1); p += 1) {
        ctx.beginPath();
        const pts = paths[p];
        for (let i = 0; i < pts.length; i += 1) {
          const jx = (hash2(x + p, y + i, 91) - 0.5) * 0.09;
          const jy = (hash2(x + p, y + i, 92) - 0.5) * 0.09;
          const cx = px + (pts[i][0] + jx) * TILE;
          const cy = py + (pts[i][1] + jy) * TILE;
          if (i === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        }
        ctx.strokeStyle = 'rgba(9, 6, 12, 0.78)';
        ctx.lineWidth = 2.6 - p * 0.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(210, 235, 226, 0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
      if (stage >= 2) {
        ctx.fillStyle = `rgba(255, 110, 88, ${0.1 + 0.09 * Math.sin(this.time * 7 + x * 1.7)})`;
        ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      }
    }

    if (ry > 0.86 && block !== CRYSTAL) {
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(px, py, TILE, 1);
    }
  }

  drawAim(ctx, game) {
    const aim = game.aim;
    if (!aim) return;
    const x = aim.x * TILE;
    const y = aim.y * TILE;
    const color = aim.valid ? COLORS.mint : 'rgba(255, 150, 130, 0.6)';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const c = 7;
    const corners = [
      [x, y, 1, 1], [x + TILE, y, -1, 1],
      [x, y + TILE, 1, -1], [x + TILE, y + TILE, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
    if (aim.placing && aim.valid) {
      const block = HOTBAR[game.player.selected - 1];
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = PALETTE(block)[0];
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const a = clamp(p.life / 0.7, 0, 1);
      ctx.globalAlpha = a;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const px = p.cx * TILE;
    const feet = p.feet * TILE;
    const look = PLAYER_LOOK;
    const bob = Math.sin(p.walkPhase) * 2;
    const squash = p.landSquash > 0 ? 1 - p.landSquash * 0.6 : 1;
    const legSwing = Math.sin(p.walkPhase) * 6;

    if (p.onGround) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(px, feet - 1, 13, 4.5, 0, 0, 6.28);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(px, feet);
    ctx.scale(p.facing, 1);
    ctx.scale(1, squash);

    // A soft aura once the delver carries a crystal.
    if (game.gems > 0) {
      const g = ctx.createRadialGradient(0, -26, 2, 0, -26, 34);
      g.addColorStop(0, 'rgba(95, 240, 214, 0.16)');
      g.addColorStop(1, 'rgba(95, 240, 214, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-40, -64, 80, 74);
    }

    ctx.fillStyle = look.boot;
    ctx.fillRect(-8, -10 + Math.max(0, legSwing * 0.5), 7, 10);
    ctx.fillRect(2, -10 - Math.max(0, legSwing * 0.5), 7, 10);

    ctx.fillStyle = look.cloakDark;
    ctx.beginPath();
    ctx.moveTo(-11, -38 + bob);
    ctx.lineTo(11, -38 + bob);
    ctx.lineTo(9, -8);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = look.cloak;
    ctx.beginPath();
    ctx.moveTo(-9, -37 + bob);
    ctx.lineTo(9, -37 + bob);
    ctx.lineTo(7, -11);
    ctx.lineTo(-7, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = look.hood;
    ctx.beginPath();
    ctx.arc(0, -43 + bob, 9.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-9.5, -43 + bob, 19, 5);

    ctx.fillStyle = look.skin;
    ctx.fillRect(-5, -42 + bob, 10, 6);
    ctx.fillStyle = '#101916';
    ctx.fillRect(1, -41 + bob, 2.4, 2.4);

    // Pickaxe.
    const swing = p.swing;
    ctx.save();
    ctx.translate(8, -28 + bob);
    ctx.rotate(-0.5 - swing * 1.5);
    ctx.strokeStyle = look.pickHandle;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.stroke();
    ctx.strokeStyle = look.pick;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.quadraticCurveTo(0, -26, 9, -19);
    ctx.stroke();
    ctx.restore();

    if (p.mineTimer > 0 || swing > 0.2) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(14, -26, 6 * swing, 0, 6.28);
      ctx.fill();
    }

    ctx.restore();
  }

  drawHud(ctx, game) {
    if (game.state === 'title') return;
    const ctxSafe = ctx;
    ctxSafe.save();
    ctxSafe.textBaseline = 'middle';

    // Crystal pips.
    ctxSafe.fillStyle = COLORS.hudBack;
    this.panel(ctxSafe, 22, 20, 246, 72, 10);
    ctxSafe.fillStyle = COLORS.mintDim;
    ctxSafe.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.letterSpacing = '3px';
    ctxSafe.fillText('RIM CRYSTALS', 38, 38);
    for (let i = 0; i < GEMS_TO_WIN; i += 1) {
      const cx = 45 + i * 31;
      const cy = 66;
      const filled = i < game.gems;
      ctxSafe.save();
      if (filled) {
        ctxSafe.shadowColor = 'rgba(95, 240, 214, 0.9)';
        ctxSafe.shadowBlur = 10;
      }
      ctxSafe.fillStyle = filled ? COLORS.mint : 'rgba(95, 240, 214, 0.13)';
      ctxSafe.beginPath();
      ctxSafe.moveTo(cx, cy - 9);
      ctxSafe.lineTo(cx + 8, cy);
      ctxSafe.lineTo(cx, cy + 9);
      ctxSafe.lineTo(cx - 8, cy);
      ctxSafe.closePath();
      ctxSafe.fill();
      ctxSafe.restore();
      if (!filled) {
        ctxSafe.strokeStyle = 'rgba(95, 240, 214, 0.3)';
        ctxSafe.lineWidth = 1;
        ctxSafe.stroke();
      }
    }

    // Rim integrity.
    const integrity = clamp(game.integrity, 0, 1);
    this.panel(ctxSafe, 22, 100, 246, 34, 9);
    ctxSafe.fillStyle = 'rgba(255,255,255,0.08)';
    this.rounded(ctxSafe, 36, 113, 164, 8, 4);
    ctxSafe.fill();
    const grad = ctxSafe.createLinearGradient(36, 0, 200, 0);
    grad.addColorStop(0, integrity < 0.4 ? COLORS.danger : COLORS.mint);
    grad.addColorStop(1, integrity < 0.4 ? '#ff9f6b' : '#2bcfae');
    ctxSafe.fillStyle = grad;
    this.rounded(ctxSafe, 36, 113, Math.max(4, 164 * integrity), 8, 4);
    ctxSafe.fill();
    ctxSafe.fillStyle = 'rgba(233, 251, 246, 0.72)';
    ctxSafe.font = '600 10px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.letterSpacing = '1px';
    ctxSafe.fillText(`${Math.round(integrity * 100)}%`, 210, 117);

    // Clock.
    const time = Math.floor(game.elapsed);
    const mm = String(Math.floor(time / 60)).padStart(2, '0');
    const ss = String(time % 60).padStart(2, '0');
    this.panel(ctxSafe, VIEW_W / 2 - 66, 20, 132, 52, 10);
    ctxSafe.textAlign = 'center';
    ctxSafe.fillStyle = COLORS.mintDim;
    ctxSafe.font = '600 10px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.letterSpacing = '3px';
    ctxSafe.fillText('ON THE ISLE', VIEW_W / 2, 36);
    ctxSafe.fillStyle = COLORS.paper;
    ctxSafe.font = '700 26px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.letterSpacing = '1px';
    ctxSafe.fillText(`${mm}:${ss}`, VIEW_W / 2, 57);

    // Score.
    this.panel(ctxSafe, VIEW_W - 226, 20, 204, 52, 10);
    ctxSafe.textAlign = 'right';
    ctxSafe.fillStyle = COLORS.mintDim;
    ctxSafe.font = '600 10px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.letterSpacing = '3px';
    ctxSafe.fillText('SCORE', VIEW_W - 40, 36);
    ctxSafe.fillStyle = COLORS.amber;
    ctxSafe.font = '700 25px "Trebuchet MS", system-ui, sans-serif';
    ctxSafe.fillText(String(game.score).padStart(5, '0'), VIEW_W - 40, 56);
    ctxSafe.textAlign = 'left';

    // Hotbar.
    const slot = 56;
    const gap = 8;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const hx = VIEW_W / 2 - total / 2;
    const hy = VIEW_H - 78;
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const block = HOTBAR[i];
      const x = hx + i * (slot + gap);
      const selected = i + 1 === game.player.selected;
      ctxSafe.fillStyle = selected ? 'rgba(15, 52, 48, 0.94)' : 'rgba(5, 14, 16, 0.66)';
      this.rounded(ctxSafe, x, hy, slot, slot, 8);
      ctxSafe.fill();
      if (selected) {
        ctxSafe.strokeStyle = COLORS.mint;
        ctxSafe.lineWidth = 2;
        this.rounded(ctxSafe, x, hy, slot, slot, 8);
        ctxSafe.stroke();
      }
      this.drawBlockIcon(ctxSafe, block, x + 10, hy + 9, 20);
      const count = game.player.inventory[block] ?? 0;
      ctxSafe.fillStyle = count > 0 ? COLORS.paper : 'rgba(233,251,246,0.28)';
      ctxSafe.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
      ctxSafe.textAlign = 'right';
      ctxSafe.fillText(String(count), x + slot - 7, hy + slot - 12);
      ctxSafe.fillStyle = 'rgba(95, 240, 214, 0.4)';
      ctxSafe.font = '600 9px "Trebuchet MS", system-ui, sans-serif';
      ctxSafe.textAlign = 'left';
      ctxSafe.fillText(String(i + 1), x + 7, hy + 11);
    }
    ctxSafe.textAlign = 'center';

    if (game.message && game.messageTimer > 0) {
      const alpha = clamp(game.messageTimer, 0, 1);
      ctxSafe.globalAlpha = alpha;
      ctxSafe.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
      const width = ctxSafe.measureText(game.message).width + 44;
      ctxSafe.fillStyle = 'rgba(4, 18, 20, 0.86)';
      this.rounded(ctxSafe, VIEW_W / 2 - width / 2, 150, width, 36, 18);
      ctxSafe.fill();
      ctxSafe.fillStyle = game.messageColor ?? COLORS.mint;
      ctxSafe.letterSpacing = '2px';
      ctxSafe.fillText(game.message, VIEW_W / 2, 168);
      ctxSafe.globalAlpha = 1;
    }

    if (game.gems === GEMS_TO_WIN - 1) {
      ctxSafe.fillStyle = 'rgba(255, 193, 94, 0.75)';
      ctxSafe.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
      ctxSafe.letterSpacing = '3px';
      ctxSafe.fillText('ONE CRYSTAL LEFT — AND THE ISLE KNOWS IT', VIEW_W / 2, 205);
    }
    ctxSafe.restore();
  }

  drawBlockIcon(ctx, block, x, y, size) {
    const pal = PALETTE(block);
    if (block === CRYSTAL) {
      ctx.fillStyle = '#2a2036';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = pal[0];
      ctx.beginPath();
      ctx.moveTo(x + size / 2, y + 2);
      ctx.lineTo(x + size - 2, y + size / 2);
      ctx.lineTo(x + size / 2, y + size - 2);
      ctx.lineTo(x + 2, y + size / 2);
      ctx.closePath();
      ctx.fill();
      return;
    }
    ctx.fillStyle = pal[0];
    ctx.fillRect(x, y, size, size);
    if (block === GRASS) {
      ctx.fillStyle = pal[1];
      ctx.fillRect(x, y, size, size * 0.35);
      ctx.fillStyle = pal[4];
      ctx.fillRect(x, y + size * 0.6, size, size * 0.4);
    } else if (block === WOOD) {
      ctx.fillStyle = pal[2];
      ctx.fillRect(x + 4, y, 3, size);
      ctx.fillRect(x + size - 8, y, 3, size);
    } else if (block === STONE) {
      ctx.fillStyle = 'rgba(20,26,34,0.4)';
      ctx.fillRect(x + 4, y + 5, 2, size - 9);
    } else if (block === LEAVES) {
      ctx.fillStyle = pal[2];
      ctx.fillRect(x + 3, y + 3, 5, 5);
      ctx.fillRect(x + size - 9, y + size - 8, 5, 5);
    } else if (block === SAND) {
      ctx.fillStyle = pal[3];
      ctx.fillRect(x + 4, y + 7, 3, 3);
      ctx.fillRect(x + size - 9, y + 12, 3, 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, size, 2);
  }

  drawTitle(ctx, game) {
    ctx.save();
    const g = ctx.createLinearGradient(0, 150, 0, VIEW_H);
    g.addColorStop(0, 'rgba(4, 6, 14, 0.1)');
    g.addColorStop(0.55, 'rgba(4, 6, 14, 0.55)');
    g.addColorStop(1, 'rgba(4, 6, 14, 0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
    ctx.save();
    ctx.shadowColor = 'rgba(95, 240, 214, 0.55)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#f4fffb';
    ctx.font = '900 118px "Arial Black", "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '10px';
    ctx.fillText('RIMHOLD', VIEW_W / 2, 300);
    ctx.restore();

    ctx.fillStyle = COLORS.mint;
    ctx.font = '600 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '9px';
    ctx.fillText('THE ISLE THAT EATS ITS OWN EDGE', VIEW_W / 2, 368);

    ctx.fillStyle = 'rgba(3, 10, 12, 0.72)';
    this.rounded(ctx, VIEW_W / 2 - 322, 402, 644, 178, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(95, 240, 214, 0.18)';
    ctx.lineWidth = 1;
    this.rounded(ctx, VIEW_W / 2 - 322, 402, 644, 178, 16);
    ctx.stroke();

    ctx.fillStyle = COLORS.paper;
    ctx.font = '500 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '0px';
    ctx.fillText('Dig out the six crystals before the rim gives way beneath you.', VIEW_W / 2, 436);

    ctx.fillStyle = 'rgba(180, 220, 214, 0.78)';
    ctx.font = '500 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('WASD or arrows to move   ·   SPACE to jump   ·   LEFT CLICK to mine', VIEW_W / 2, 472);
    ctx.fillText('RIGHT CLICK or F to place   ·   1–6 to pick a block   ·   R to restart', VIEW_W / 2, 496);

    ctx.fillStyle = `rgba(95, 240, 214, ${0.6 + pulse * 0.4})`;
    ctx.font = '700 16px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillText('CLICK OR PRESS ENTER TO DIG IN', VIEW_W / 2, 542);

    ctx.fillStyle = 'rgba(255, 107, 107, 0.82)';
    ctx.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('THE CRACKS START IN FIVE SECONDS', VIEW_W / 2, 568);
    ctx.restore();
  }

  drawLost(ctx, game) {
    ctx.save();
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 80, VIEW_W / 2, VIEW_H / 2, 820);
    g.addColorStop(0, 'rgba(10, 4, 8, 0.18)');
    g.addColorStop(1, 'rgba(6, 2, 8, 0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 107, 107, 0.9)';
    ctx.font = '600 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '7px';
    ctx.fillText('THE VOID TOOK YOU', VIEW_W / 2, 238);
    ctx.fillStyle = '#f4fffb';
    ctx.font = '900 76px "Arial Black", "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText('LOST TO THE RIM', VIEW_W / 2, 310);
    ctx.fillStyle = 'rgba(200, 232, 226, 0.8)';
    ctx.font = '500 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '1px';
    ctx.fillText(`${game.gems} of ${GEMS_TO_WIN} crystals   ·   score ${game.score}   ·   ${this.clock(game.elapsed)} on the isle`, VIEW_W / 2, 372);
    ctx.fillStyle = COLORS.mint;
    ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText('PRESS R TO TRY THE ISLE AGAIN', VIEW_W / 2, 436);
    ctx.restore();
  }

  drawWon(ctx, game) {
    ctx.save();
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 60, VIEW_W / 2, VIEW_H / 2, 760);
    g.addColorStop(0, 'rgba(6, 36, 34, 0.2)');
    g.addColorStop(1, 'rgba(3, 12, 12, 0.86)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.mint;
    ctx.font = '600 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '7px';
    ctx.fillText('SIX CRYSTALS, ONE DELVER', VIEW_W / 2, 236);
    ctx.fillStyle = '#f4fffb';
    ctx.font = '900 72px "Arial Black", "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillText('THE ISLE HOLDS', VIEW_W / 2, 308);
    ctx.fillStyle = 'rgba(200, 232, 226, 0.85)';
    ctx.font = '500 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '1px';
    ctx.fillText(`${this.clock(game.elapsed)}   ·   score ${game.score}   ·   ${Math.round(game.integrity * 100)}% of the rim still standing`, VIEW_W / 2, 372);
    ctx.fillStyle = COLORS.amber;
    ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText('PRESS R TO DIG AGAIN', VIEW_W / 2, 436);
    ctx.restore();
  }

  clock(seconds) {
    const t = Math.floor(seconds);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  panel(ctx, x, y, w, h, r) {
    ctx.fillStyle = COLORS.hudBack;
    this.rounded(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(95, 240, 214, 0.14)';
    ctx.lineWidth = 1;
    this.rounded(ctx, x, y, w, h, r);
    ctx.stroke();
  }

  rounded(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }
}
