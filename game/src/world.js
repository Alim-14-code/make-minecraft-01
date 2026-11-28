// The block grid and the isle's one unhappy rule. A seeded seed grows a floating island: a moss
// crown over loam and slate, dunesand pockets, crystal seams, trees, and six buried shards. Body
// blocks are the isle's own; when one sits on the rim (an open side) it takes cracks from the
// erosion sweep and eventually breaks off into the void. Placed blocks are mortared and never
// crack, and a placed crystal wards the body blocks around it.
import {
  AIR,
  BLOCKS,
  CRACK_MAX,
  CRYSTAL,
  CRYSTAL_SEAMS,
  GEM,
  GEMS,
  GRASS,
  DIRT,
  LEAVES,
  SAND,
  STONE,
  WARD_RADIUS,
  WOOD,
  WORLD,
} from './config.js';

export function createWorld(random) {
  const width = WORLD.width;
  const height = WORLD.height;
  const cells = new Uint8Array(width * height);
  const natural = new Uint8Array(width * height);
  const cracks = new Uint8Array(width * height);
  const state = {
    gems: [],
    wards: [],
    cracks,
    surface: new Int16Array(width).fill(WORLD.crown),
    bodyLeft: 0,
    bodyTotal: 1,
    gemsTaken: 0,
    lastDrop: [],
  };

  const index = (x, y) => y * width + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => {
    if (!inside(x, y)) return;
    cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const crackAt = (x, y) => (inside(x, y) ? cracks[index(x, y)] : 0);

  /** Is this cell still part of the isle's body, and open to the sky or the void on one side? */
  function isRim(x, y) {
    if (!inside(x, y)) return false;
    const i = index(x, y);
    const id = cells[i];
    if (!BLOCKS[id].body || natural[i] === 0) return false;
    return get(x - 1, y) === AIR || get(x + 1, y) === AIR || get(x, y - 1) === AIR || get(x, y + 1) === AIR;
  }

  /** The crown and the keel of the isle at column x, or null beyond its reach. */
  function column(x) {
    const u = (x - WORLD.center) / WORLD.halfSpan;
    if (Math.abs(u) > 1) return null;
    const crown = WORLD.crown + Math.round(3.2 * u * u) + Math.round(Math.sin(x * 0.41) * 1.4);
    const depth = Math.max(2, Math.round(WORLD.depth * (1 - u * u) - Math.abs(u) * 2));
    return { crown, keel: crown + depth };
  }

  function generate() {
    cells.fill(AIR);
    natural.fill(0);
    cracks.fill(0);
    state.gems.length = 0;
    state.wards.length = 0;
    state.gemsTaken = 0;

    // The lens: moss on top, loam under it, slate to the keel, tapering to two tiles at the rim.
    for (let x = 0; x < width; x += 1) {
      const col = column(x);
      state.surface[x] = col ? col.crown : WORLD.crown;
      if (!col) continue;
      for (let y = col.crown; y <= col.keel; y += 1) {
        const depth = y - col.crown;
        const id = depth === 0 ? GRASS : depth < 4 ? DIRT : STONE;
        const i = index(x, y);
        cells[i] = id;
        natural[i] = 1;
      }
    }

    // Dunesand pockets just under the crown and lower down, rounded blobs.
    for (let pocket = 0; pocket < 11; pocket += 1) {
      const cx = random.int(10, width - 11);
      const col = column(cx);
      if (!col) continue;
      const cy = random.int(col.crown + 3, Math.max(col.crown + 4, col.keel - 2));
      const rx = random.int(2, 4);
      const ry = random.int(1, 2);
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue;
          if (get(cx + dx, cy + dy) === STONE) set(cx + dx, cy + dy, SAND);
        }
      }
    }

    // Crystal seams: bright, mineable, and the only way to ward a stretch of rim.
    for (let seam = 0; seam < CRYSTAL_SEAMS; seam += 1) {
      const cx = random.int(8, width - 9);
      const col = column(cx);
      if (!col) continue;
      const cy = random.int(col.crown + 4, Math.max(col.crown + 5, col.keel - 2));
      const size = random.int(3, 5);
      for (let n = 0; n < size; n += 1) {
        const x = cx + random.int(-2, 2);
        const y = cy + random.int(-1, 1);
        if (get(x, y) === STONE || get(x, y) === SAND) set(x, y, CRYSTAL);
      }
    }

    // Trees: heartwood trunks with a canopy, spaced out along the crown.
    let lastTree = -99;
    for (let x = 8; x < width - 8; x += 1) {
      const col = column(x);
      if (!col || x - lastTree < 13 || random.next() > 0.16) continue;
      const trunk = random.int(3, 5);
      for (let n = 1; n <= trunk; n += 1) {
        if (get(x, col.crown - n) === AIR) set(x, col.crown - n, WOOD);
      }
      const top = col.crown - trunk;
      for (let dy = -2; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) === 2 && dy !== 0) continue;
          if (get(x + dx, top + dy) === AIR) set(x + dx, top + dy, LEAVES);
        }
      }
      lastTree = x;
    }

    // The six shards, spread across the isle and buried deeper than the trees are tall.
    let body = 0;
    for (let i = 0; i < cells.length; i += 1) if (BLOCKS[cells[i]].body && natural[i]) body += 1;
    state.bodyTotal = body;
    for (let gem = 0; gem < GEMS; gem += 1) {
      const spread = (gem + 0.5) / GEMS;
      const x = Math.round(14 + spread * (width - 28) + (random.next() - 0.5) * 8);
      const col = column(Math.max(2, Math.min(width - 3, x)));
      if (!col) continue;
      const room = Math.max(0, col.keel - col.crown - 10);
      const y = col.crown + 6 + Math.floor(random.next() * room);
      set(x, y, GEM);
      natural[index(x, y)] = 1;
      state.gems.push({ x, y, taken: false });
    }
    state.bodyLeft = countBody();
    return state;
  }

  function countBody() {
    let n = 0;
    for (let i = 0; i < cells.length; i += 1) if (BLOCKS[cells[i]].body) n += 1;
    return n;
  }

  /** Take the block out of a cell; returns the block id (AIR when there was nothing to take). */
  function dig(x, y) {
    if (!inside(x, y)) return AIR;
    const i = index(x, y);
    const id = cells[i];
    if (id === AIR) return AIR;
    cells[i] = AIR;
    natural[i] = 0;
    cracks[i] = 0;
    if (id === CRYSTAL) state.wards = state.wards.filter((ward) => ward.x !== x || ward.y !== y);
    state.bodyLeft = countBody();
    state.lastDrop = dropTree(x, y);
    return id;
  }

  /** Nothing holds wood up: when the block under a tree goes, the whole tree comes down with it. */
  function dropTree(cx, cy) {
    const startId = get(cx, cy - 1);
    if (startId !== WOOD && startId !== LEAVES) return [];
    const stack = [{ x: cx, y: cy - 1 }];
    const seen = new Set();
    const out = [];
    while (stack.length > 0 && out.length < 160) {
      const cell = stack.pop();
      if (!inside(cell.x, cell.y) || Math.abs(cell.y - cy) > 16) continue;
      const key = cell.x + ',' + cell.y;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = cells[index(cell.x, cell.y)];
      if (id !== WOOD && id !== LEAVES) continue;
      cells[index(cell.x, cell.y)] = AIR;
      natural[index(cell.x, cell.y)] = 0;
      cracks[index(cell.x, cell.y)] = 0;
      out.push({ x: cell.x, y: cell.y, id });
      stack.push({ x: cell.x + 1, y: cell.y }, { x: cell.x - 1, y: cell.y }, { x: cell.x, y: cell.y + 1 }, { x: cell.x, y: cell.y - 1 });
    }
    return out;
  }

  /** Set a mortared block into an empty cell; a crystal also starts a ward around it. */
  function place(x, y, id) {
    if (!inside(x, y) || cells[index(x, y)] !== AIR) return false;
    const i = index(x, y);
    cells[i] = id;
    natural[i] = 0;
    cracks[i] = 0;
    if (id === CRYSTAL) {
      state.wards.push({ x, y });
      soften(x, y, WARD_RADIUS);
    }
    return true;
  }

  /** True when a placed crystal stands close enough to keep this cell from cracking. */
  function warded(x, y) {
    for (const ward of state.wards) {
      const dx = ward.x + 0.5 - (x + 0.5);
      const dy = ward.y + 0.5 - (y + 0.5);
      if (dx * dx + dy * dy <= WARD_RADIUS * WARD_RADIUS) return true;
    }
    return false;
  }

  /** Heal existing cracks inside `radius` of a cell (used when a crystal is set down). */
  function soften(cx, cy, radius) {
    const r = Math.ceil(radius);
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if (!inside(x, y)) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > radius * radius) continue;
        cracks[index(x, y)] = 0;
      }
    }
  }

  /**
   * The erosion beat. `nearX`/`nearY` are the climber's cell: the isle is most impatient under
   * their feet, so the sweep reaches for rim blocks closest to them first. Returns one event per
   * knock, with `broken` true when the block let go.
   */
  function erode(nearX, nearY, sweep, hits) {
    const candidates = [];
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        if (!isRim(x, y) || warded(x, y)) continue;
        const dx = x - nearX;
        const dy = y - nearY;
        candidates.push({ x, y, d: dx * dx + dy * dy });
      }
    }
    if (candidates.length === 0) return [];
    candidates.sort((a, b) => a.d - b.d);
    const events = [];
    const pool = candidates.slice(0, Math.min(sweep, candidates.length));
    for (let hit = 0; hit < hits && pool.length > 0; hit += 1) {
      const pick = pool.splice(Math.floor(random.next() * pool.length), 1)[0];
      const event = damage(pick.x, pick.y);
      if (event) events.push(event);
    }
    return events;
  }

  /** Knock one crack into a rim block, breaking it off when it has had enough. */
  function damage(x, y) {
    if (!isRim(x, y)) return null;
    const i = index(x, y);
    const id = cells[i];
    cracks[i] = Math.min(CRACK_MAX, cracks[i] + 1);
    if (cracks[i] < CRACK_MAX) return { x, y, id, broken: false };
    cells[i] = AIR;
    natural[i] = 0;
    cracks[i] = 0;
    state.bodyLeft = countBody();
    state.lastDrop = dropTree(x, y);
    return { x, y, id, broken: true, drop: state.lastDrop.length };
  }

  function topAt(x) {
    for (let y = 0; y < height; y += 1) if (solid(x, y)) return y;
    return height - 1;
  }

  /** The first solid row that is ground, not a tree: where a climber can actually stand. */
  function groundAt(x) {
    for (let y = 0; y < height; y += 1) {
      const id = get(x, y);
      if (BLOCKS[id].solid && id !== WOOD && id !== LEAVES) return y;
    }
    return height - 1;
  }

  generate();
  return {
    state,
    width,
    height,
    get,
    set,
    inside,
    solid,
    dig,
    place,
    erode,
    damage,
    crackAt,
    warded,
    isRim,
    topAt,
    groundAt,
    countBody,
    generate,
  };
}
