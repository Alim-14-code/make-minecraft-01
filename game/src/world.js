// The isle itself: a block grid, the gems hidden in it, and the erosion that takes its rim apart.
//
// The world owns three things the rest of the game asks about:
//   - what is at a tile (get/set/isSolid) and how mining changes it,
//   - where the player can stand when the run starts,
//   - the rim schedule: which column is being eaten on each side, which cells have begun to crack,
//     and which have dropped into the void. update() advances those cracks and reports events so the
//     game can play a sound and throw debris.
import {
  AIR,
  BLOCKS,
  CRYSTAL,
  DIRT,
  GEMS,
  GRASS,
  LEAVES,
  PLAYER,
  RIM,
  SAND,
  STONE,
  WOOD,
  WORLD,
} from './config.js';

/** The column height profile: a gentle rolling plateau, deepest in the middle. */
function surfaceAt(x) {
  const rolling = Math.sin(x * 0.31 + 0.7) * 1.5 + Math.sin(x * 0.77 + 2.1) * 0.9;
  return Math.max(6, Math.min(11, Math.round(WORLD.surface + rolling)));
}

/** The isle tapers underneath: shallow at the rim, a deep keel at the centre. */
function bottomAt(x, top) {
  const half = WORLD.width / 2;
  const t = (x - (half - 0.5)) / half;
  const span = Math.sqrt(Math.max(0, 1 - t * t));
  return Math.round(top + 2 + 17 * span + Math.sin(x * 0.9) * 0.6);
}

export class World {
  constructor(random) {
    this.random = random;
    this.width = WORLD.width;
    this.height = WORLD.height;
    this.tiles = new Uint8Array(this.width * this.height);
    /** Cracked cells: tile index -> { t: seconds since the crack opened, life: seconds until it drops }. */
    this.cracks = new Map();
    /** Where the rim erosion has eaten to, on each side. */
    this.rim = { left: 0, right: this.width - 1 };
    this.rimTimer = RIM.startDelay;
    this.rimSide = 0;
    this.rimSlices = 0;
    this.clock = 0;
    this.generate();
  }

  index(x, y) {
    return y * this.width + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return AIR;
    return this.tiles[this.index(x, y)];
  }

  set(x, y, block) {
    if (this.inBounds(x, y)) this.tiles[this.index(x, y)] = block;
  }

  isSolid(x, y) {
    return BLOCKS[this.get(x, y)].solid;
  }

  /** The first open row above the surface at column x, where a body of `height` tiles fits. */
  surfaceRow(x) {
    for (let y = 0; y < this.height; y += 1) {
      if (this.get(x, y) !== AIR) return y;
    }
    return this.height;
  }

  generate() {
    const rng = this.random;
    const tops = [];
    const bottoms = [];
    for (let x = 0; x < this.width; x += 1) {
      const top = surfaceAt(x);
      tops.push(top);
      bottoms.push(Math.min(this.height - 3, bottomAt(x, top)));
      for (let y = top; y <= bottoms[x]; y += 1) {
        const depth = y - top;
        let block = STONE;
        if (depth === 0) block = GRASS;
        else if (depth <= 3) block = DIRT;
        this.set(x, y, block);
      }
    }
    this.tops = tops;
    this.bottoms = bottoms;

    // A few sand shelves near the rim, and shallow caves that make the underside interesting.
    for (let i = 0; i < 6; i += 1) {
      const x = rng.int(this.width);
      const len = 2 + rng.int(4);
      for (let k = 0; k < len; k += 1) {
        const cx = Math.min(this.width - 1, x + k);
        const top = tops[cx];
        if (top === undefined || this.get(cx, top) !== GRASS) continue;
        this.set(cx, top, SAND);
        this.set(cx, top + 1, SAND);
        this.set(cx, top + 2, DIRT);
      }
    }
    for (let i = 0; i < 5; i += 1) {
      const cx = 12 + rng.int(this.width - 24);
      const top = tops[cx];
      const bottom = bottoms[cx];
      const cy = top + 6 + rng.int(Math.max(1, bottom - top - 8));
      const r = 1 + rng.int(2);
      for (let y = cy - r; y <= cy + r; y += 1) {
        for (let x = cx - r; x <= cx + r; x += 1) {
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1 && this.get(x, y) === STONE) this.set(x, y, AIR);
        }
      }
    }

    // Three little trees: trunk up from the grass, a cap of leaves around the crown.
    for (const tx of [18, 31, 46]) {
      const top = this.surfaceRow(tx);
      if (top >= this.height - 1) continue;
      const trunk = 3 + rng.int(2);
      for (let i = 1; i <= trunk; i += 1) this.set(tx, top - i, WOOD);
      const crown = top - trunk;
      for (let dy = -2; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const d = dx * dx + dy * dy;
          if (d > 5 || (dx === 0 && dy === 0)) continue;
          if (this.get(tx + dx, crown + dy) === AIR) this.set(tx + dx, crown + dy, LEAVES);
        }
      }
    }

    // Six gems, spread across the middle so no single shaft finds them all.
    const gemColumns = [10, 17, 25, 38, 46, 53];
    for (let i = 0; i < GEMS; i += 1) {
      const gx = gemColumns[i] + (rng.int(3) - 1);
      const top = tops[Math.max(0, Math.min(this.width - 1, gx))];
      const depth = 4 + rng.int(7);
      let gy = Math.min(this.height - 4, top + depth);
      while (gy > top + 1 && this.get(gx, gy) !== STONE) gy -= 1;
      this.set(gx, gy, CRYSTAL);
    }
  }

  /**
   * Where the player wakes up: the open grass nearest the middle of the plateau. The search skips
   * tree crowns and overhangs, so the run never starts on top of a tree.
   */
  spawn() {
    const centre = Math.floor(this.width / 2);
    let best = centre;
    outer: for (let d = 0; d < this.width / 2; d += 1) {
      for (const x of [centre + d, centre - d]) {
        if (x < 1 || x >= this.width - 1) continue;
        const top = this.surfaceRow(x);
        const block = this.get(x, top);
        if (block !== GRASS && block !== SAND) continue;
        let open = true;
        for (let y = top - 3; y < top; y += 1) if (this.get(x, y) !== AIR) open = false;
        if (open) {
          best = x;
          break outer;
        }
      }
    }
    const top = this.surfaceRow(best);
    return { x: best + 0.1, y: top - PLAYER.height };
  }

  /** Crack the next rim column on one side and schedule its cells to drop top-down. */
  startRimSlice(side) {
    const dir = side === 'left' ? 1 : -1;
    let x = this.rim[side];
    // Skip columns already emptied (mining, or a previous slice against a jagged face).
    for (let guard = 0; guard < 6; guard += 1) {
      if (x < 0 || x >= this.width) return false;
      let hasSolid = false;
      for (let y = 0; y < this.height; y += 1) {
        if (this.get(x, y) !== AIR) {
          hasSolid = true;
          break;
        }
      }
      if (hasSolid) break;
      x += dir;
      if (x < 0 || x >= this.width) return false;
    }
    const cells = [];
    for (let y = 0; y < this.height; y += 1) {
      if (this.get(x, y) !== AIR) cells.push(y);
    }
    if (cells.length === 0) return false;
    cells.forEach((y, i) => {
      this.cracks.set(this.index(x, y), { t: -i * RIM.crackStep, life: RIM.crackLife, announced: false });
    });
    // The shoulder: the top blocks of the next two columns inward crack too, so the rim is nibbled
    // rather than cleanly sliced. This is what makes the edge read as crumbling from above.
    for (let k = 1; k <= 2; k += 1) {
      const nx = x + dir * k;
      if (nx < 0 || nx >= this.width) continue;
      let taken = 0;
      for (let y = 0; y < this.height && taken < 2; y += 1) {
        if (this.get(nx, y) === AIR) continue;
        const idx = this.index(nx, y);
        if (!this.cracks.has(idx)) {
          this.cracks.set(idx, { t: -(0.15 + k * 0.1 + taken * 0.1), life: RIM.crackLife, announced: false });
        }
        taken += 1;
      }
    }
    this.rim[side] = x + dir;
    this.rimSlices += 1;
    return { x, side, cells: cells.length, dir };
  }

  /**
   * Advance the erosion by dt. Calls onEvent('crack', x, y) when a cell first splits and
   * onEvent('drop', x, y, block) as each cracked block lets go. Returns the slice started this step,
   * if any.
   */
  update(dt, onEvent) {
    this.clock += dt;
    for (const [idx, crack] of this.cracks) {
      crack.t += dt;
      const x = idx % this.width;
      const y = Math.floor(idx / this.width);
      if (!crack.announced && crack.t >= 0) {
        crack.announced = true;
        onEvent?.('crack', x, y);
      }
      if (crack.t >= crack.life) {
        const block = this.tiles[idx];
        this.tiles[idx] = AIR;
        this.cracks.delete(idx);
        onEvent?.('drop', x, y, block);
        // A tree does not hang in the air: when a trunk or leaf block goes, its neighbours go too.
        if (block === WOOD || block === LEAVES) {
          for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            if (!this.inBounds(nx, ny)) continue;
            const near = this.get(nx, ny);
            if (near !== WOOD && near !== LEAVES) continue;
            const nidx = this.index(nx, ny);
            if (!this.cracks.has(nidx)) this.cracks.set(nidx, { t: 0, life: RIM.crackLife, announced: false });
          }
        }
      }
    }

    this.rimTimer -= dt;
    if (this.rimTimer <= 0 && this.cracks.size === 0 && this.rim.right - this.rim.left > RIM.minWidth) {
      const side = this.rimSide % 2 === 0 ? 'left' : 'right';
      this.rimSide += 1;
      const slice = this.startRimSlice(side);
      this.rimTimer = slice ? RIM.interval : 0.4;
      return slice;
    }
    return null;
  }

  /** How far in the erosion has reached, as a fraction of the isle's half width. */
  erosionFraction() {
    const half = this.width / 2;
    return Math.min(1, (this.rim.left + (this.width - 1 - this.rim.right)) / (2 * half));
  }
}
