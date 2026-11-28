// The isle: a grid of blocks with a shrinking rim. Generation, mining, building and the
// erosion that walks inward from the silhouette all live here.

import {
  AIR, GRASS, DIRT, STONE, WOOD, LEAVES, CRYSTAL, SAND,
  WORLD_W, WORLD_H, SURFACE_Y, EROSION,
} from './config.js';
import { makeRng, fbm1, clamp } from './random.js';

const idx = (x, y) => y * WORLD_W + x;

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.w = WORLD_W;
    this.h = WORLD_H;
    this.tiles = new Uint8Array(WORLD_W * WORLD_H);
    this.crack = new Uint8Array(WORLD_W * WORLD_H);
    this.variant = new Uint8Array(WORLD_W * WORLD_H);
    this.gems = [];
    this.gemsLeft = 0;
    this.solidTotal = 0;
    this.erosionTimer = 0;
    this.nextGap = EROSION.startInterval;
    this.grace = EROSION.grace;
    this.crackled = 0;
    this.generate();
  }

  generate() {
    const rng = makeRng(this.seed * 2654435761 + 97);
    const cx = (this.w - 1) / 2;
    const halfSpan = this.w * 0.455;
    this.topAt = new Int16Array(this.w).fill(-1);

    for (let x = 1; x < this.w - 1; x += 1) {
      const nx = (x - cx) / halfSpan;
      if (Math.abs(nx) > 1) continue;
      const bulge = Math.pow(Math.abs(nx), 2.35);
      const ripple = (fbm1(x * 0.17, this.seed, 3) - 0.5) * 3.6;
      const top = Math.round(SURFACE_Y + bulge * 15 + ripple);
      const depth = Math.round(5 + (1 - Math.abs(nx)) * 25 + fbm1(x * 0.1, this.seed + 4, 2) * 5);
      const bottom = top + depth;
      this.topAt[x] = top;

      for (let y = top; y <= bottom && y < this.h; y += 1) {
        let block = STONE;
        const into = y - top;
        if (into === 0) block = Math.abs(nx) > 0.66 ? SAND : GRASS;
        else if (into <= 3) block = Math.abs(nx) > 0.66 ? SAND : DIRT;
        else if (into === 4 && Math.abs(nx) > 0.5) block = SAND;
        if (y === bottom) block = STONE;
        this.tiles[idx(x, y)] = block;
        this.variant[idx(x, y)] = Math.floor(rng() * 4);
      }
    }

    // A few pale trees for timber, all on the flat middle.
    const treeXs = [];
    const treeCount = 6;
    for (let i = 0; i < treeCount; i += 1) {
      const x = Math.round(cx - 16 + (i / (treeCount - 1)) * 32 + rng.range(-3, 3));
      if (x < 4 || x > this.w - 5 || this.topAt[x] < 0) continue;
      if (Math.abs(x - cx) > 24) continue;
      if (treeXs.some((t) => Math.abs(t - x) < 4)) continue;
      treeXs.push(x);
      this.growTree(x, rng);
    }

    // Six rim crystals, spread from the middle to the far edges, buried at varied depths.
    const slots = [-0.78, -0.5, -0.21, 0.09, 0.38, 0.7];
    rng.shuffle(slots);
    for (const slot of slots.sort((a, b) => a - b)) {
      const x = clamp(Math.round(cx + slot * halfSpan), 3, this.w - 4);
      const top = this.topAt[x] < 0 ? SURFACE_Y : this.topAt[x];
      let y = -1;
      for (let tries = 0; tries < 40; tries += 1) {
        const candidate = top + rng.int(3, 13);
        if (candidate < this.h - 1 && this.tiles[idx(x, candidate)] !== AIR) {
          y = candidate;
          break;
        }
      }
      if (y < 0) y = Math.min(top + 4, this.h - 2);
      this.tiles[idx(x, y)] = CRYSTAL;
      this.variant[idx(x, y)] = Math.floor(rng() * 4);
      this.gems.push({ x, y, collected: false, twinkle: rng.range(0, 6.28) });
    }
    this.gemsLeft = this.gems.length;

    for (let i = 0; i < this.tiles.length; i += 1) {
      if (this.tiles[i] !== AIR) this.solidTotal += 1;
    }
    this.initialSolid = this.solidTotal;
  }

  growTree(x, rng) {
    const ground = this.topAt[x];
    if (ground < 1) return;
    const trunk = rng.int(3, 5);
    for (let i = 1; i <= trunk; i += 1) {
      const y = ground - i;
      if (y > 0) this.tiles[idx(x, y)] = WOOD;
    }
    const crownY = ground - trunk;
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dy = -2; dy <= 1; dy += 1) {
        const lx = x + dx;
        const ly = crownY + dy;
        if (lx < 0 || lx >= this.w || ly < 1) continue;
        if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
        if (Math.abs(dx) + Math.abs(dy) > 3) continue;
        if (this.tiles[idx(lx, ly)] === AIR) {
          this.tiles[idx(lx, ly)] = LEAVES;
          this.variant[idx(lx, ly)] = Math.floor(rng() * 4);
        }
      }
    }
    if (crownY > 0 && this.tiles[idx(x, crownY)] === AIR) this.tiles[idx(x, crownY)] = LEAVES;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return AIR;
    return this.tiles[idx(x, y)];
  }

  set(x, y, block) {
    if (!this.inBounds(x, y)) return;
    this.tiles[idx(x, y)] = block;
    if (block === AIR) this.crack[idx(x, y)] = 0;
  }

  crackOf(x, y) {
    return this.inBounds(x, y) ? this.crack[idx(x, y)] : 0;
  }

  solidAt(x, y) {
    const b = this.get(x, y);
    return b !== AIR;
  }

  variantAt(x, y) {
    return this.inBounds(x, y) ? this.variant[idx(x, y)] : 0;
  }

  spawnPoint() {
    const cx = Math.floor(this.w / 2);
    for (let x = cx; x < this.w - 2; x += 1) {
      const top = this.topAt[x];
      if (top > 0) return { x: x + 0.5, y: top - 0.01 };
    }
    return { x: cx + 0.5, y: SURFACE_Y - 0.01 };
  }

  mine(x, y) {
    if (!this.inBounds(x, y)) return null;
    const block = this.tiles[idx(x, y)];
    if (block === AIR) return null;
    if (block === CRYSTAL) {
      const gem = this.gems.find((g) => g.x === x && g.y === y && !g.collected);
      if (gem) {
        gem.collected = true;
        this.gemsLeft -= 1;
      }
      this.tiles[idx(x, y)] = AIR;
      this.solidTotal -= 1;
      return { kind: 'gem', block, x, y };
    }
    this.tiles[idx(x, y)] = AIR;
    this.crack[idx(x, y)] = 0;
    this.solidTotal -= 1;
    return { kind: 'block', block, x, y };
  }

  canPlace(x, y) {
    if (!this.inBounds(x, y)) return false;
    if (this.tiles[idx(x, y)] !== AIR) return false;
    return (
      this.solidAt(x + 1, y) || this.solidAt(x - 1, y) ||
      this.solidAt(x, y + 1) || this.solidAt(x, y - 1)
    );
  }

  place(x, y, block) {
    if (!this.canPlace(x, y)) return false;
    this.tiles[idx(x, y)] = block;
    this.solidTotal += 1;
    this.variant[idx(x, y)] = (x * 7 + y * 13) % 4;
    // Timber is the one brace that settles a cracked rim.
    if (block === WOOD) this.crack[idx(x, y)] = 0;
    return true;
  }

  // The outer silhouette of the isle: left and right edge of each filled row, plus the
  // lowest block of each column. These are the tiles the void is allowed to take.
  rimTiles() {
    const left = [];
    const right = [];
    const bottom = [];
    for (let y = 0; y < this.h; y += 1) {
      let lo = -1;
      let hi = -1;
      for (let x = 0; x < this.w; x += 1) {
        if (this.tiles[idx(x, y)] !== AIR) {
          if (lo < 0) lo = x;
          hi = x;
        }
      }
      if (lo >= 0) {
        left.push({ x: lo, y });
        if (hi !== lo) right.push({ x: hi, y });
      }
    }
    for (let x = 0; x < this.w; x += 1) {
      for (let y = this.h - 1; y >= 0; y -= 1) {
        if (this.tiles[idx(x, y)] !== AIR) {
          bottom.push({ x, y });
          break;
        }
      }
    }
    return { left, right, bottom };
  }

  // One erosion beat. Returns the tiles that cracked and the tiles that fell away.
  erode(gemCount) {
    const rng = makeRng((this.seed + this.crackled * 131 + Math.floor(this.solidTotal)) >>> 0);
    const rim = this.rimTiles();
    const cracked = [];
    const fallen = [];
    const picks = [];

    const sideCount = EROSION.sideTrickle;
    for (let i = 0; i < sideCount; i += 1) {
      const pool = i % 2 === 0 ? rim.left : rim.right;
      if (!pool.length) continue;
      // Bias toward the busier lower rim so the isle eats itself from below as well.
      const pick = pool[Math.floor(Math.pow(rng(), 0.72) * pool.length)];
      if (pick) picks.push(pick);
    }
    for (let i = 0; i < EROSION.underTrickle; i += 1) {
      const pick = rim.bottom[Math.floor(rng() * rim.bottom.length)];
      if (pick) picks.push(pick);
    }

    const seen = new Set();
    for (const tile of picks) {
      const key = tile.x + ',' + tile.y;
      if (seen.has(key)) continue;
      seen.add(key);
      const i = idx(tile.x, tile.y);
      const block = this.tiles[i];
      if (block === AIR || block === CRYSTAL) continue;
      if (block === WOOD && EROSION.woodResists) {
        this.crack[i] = 0;
        continue;
      }
      this.crack[i] += 1;
      if (this.crack[i] >= EROSION.crackStages) {
        this.tiles[i] = AIR;
        this.crack[i] = 0;
        this.solidTotal -= 1;
        fallen.push({ ...tile, block, gemBoost: gemCount });
      } else {
        cracked.push({ ...tile, block, stage: this.crack[i] });
      }
    }
    this.crackled += 1;
    return { cracked, fallen };
  }

  intervalFor(elapsed, gemCount) {
    const t = clamp(elapsed / EROSION.rampSeconds, 0, 1);
    const base = EROSION.startInterval + (EROSION.endInterval - EROSION.startInterval) * t;
    const pressure = 1 + gemCount * 0.34;
    return base / pressure;
  }

  update(dt, elapsed, gemCount) {
    if (elapsed < this.grace) return null;
    this.erosionTimer += dt;
    if (this.erosionTimer < this.nextGap) return null;
    this.erosionTimer = 0;
    this.nextGap = this.intervalFor(elapsed, gemCount);
    return this.erode(gemCount);
  }

  integrity() {
    return this.solidTotal / Math.max(1, this.initialSolid ?? this.solidTotal);
  }
}
