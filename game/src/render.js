// Everything the player sees, drawn with plain Canvas 2D calls: the void sky, the floating isle, the
// cracks running down its rim, the miner, the particles, the HUD and the three screens.
//
// The world is exactly one screen, so the renderer never needs a camera. Only a small shake offset is
// applied while blocks drop, and it is undone before the HUD is painted.
import {
  AIR,
  BLOCKS,
  CRYSTAL,
  GEMS,
  GRASS,
  HOTBAR,
  LEAVES,
  SAND,
  STONE,
  TILE,
  VIEW,
  WOOD,
} from './config.js';
import { createRandom, hash2 } from './random.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, monospace';

function rounded(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

/** A tiny faceted gem, used in the HUD and on crystals. */
function gemPath(ctx, cx, cy, size) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.8, cy - size * 0.15);
  ctx.lineTo(cx + size * 0.42, cy + size);
  ctx.lineTo(cx - size * 0.42, cy + size);
  ctx.lineTo(cx - size * 0.8, cy - size * 0.15);
  ctx.closePath();
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const rng = createRandom((seed ^ 0x6a09e667) >>> 0);
  let time = 0;

  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({ x: rng.range(0, VIEW.width), y: rng.range(0, 430), r: rng.range(0.5, 1.9), phase: rng.range(0, 6.28), tint: rng.pick(['#e9e4ff', '#b8d7ff', '#ffd9ec']) });
  }
  const islands = [
    { x: 170, y: 150, w: 150, h: 46, drift: 0.3 },
    { x: 1050, y: 110, w: 190, h: 54, drift: 0.45 },
    { x: 320, y: 250, w: 84, h: 26, drift: 0.22 },
  ];
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#090716');
  sky.addColorStop(0.42, '#1b1330');
  sky.addColorStop(0.72, '#2a1a44');
  sky.addColorStop(1, '#0b0815');
  const voidGlow = ctx.createRadialGradient(VIEW.width / 2, 700, 40, VIEW.width / 2, 700, 620);
  voidGlow.addColorStop(0, 'rgba(122, 70, 190, 0.35)');
  voidGlow.addColorStop(0.55, 'rgba(64, 34, 112, 0.12)');
  voidGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');

  /** One block, with grain, a lit top edge and a dark underside. */
  function drawBlock(x, y, block, tint = 1) {
    const px = x * TILE;
    const py = y * TILE;
    const info = BLOCKS[block];
    if (!info || info.color === null) return;
    ctx.fillStyle = info.color;
    ctx.fillRect(px, py, TILE, TILE);
    if (block === STONE) {
      // Deep stone shifts a shade per tile, so the keel reads as rock rather than one flat slab.
      const shade = hash2(x, y, 77);
      ctx.fillStyle = shade > 0.5 ? 'rgba(210, 220, 240, 0.05)' : 'rgba(18, 16, 32, 0.16)';
      ctx.fillRect(px, py, TILE, TILE);
    }
    if (tint < 1) {
      ctx.fillStyle = `rgba(8, 4, 18, ${1 - tint})`;
      ctx.fillRect(px, py, TILE, TILE);
    }

    if (block === GRASS) {
      ctx.fillStyle = '#559b3d';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#6fc356';
      ctx.fillRect(px, py, TILE, 6);
      ctx.fillStyle = '#8ada6a';
      ctx.fillRect(px, py, TILE, 2);
      // A few blades hanging off the lip of the grass.
      for (let i = 0; i < 3; i += 1) {
        const h = 3 + Math.floor(hash2(x, y, i) * 5);
        const bx = px + 2 + Math.floor(hash2(x, y, i + 9) * (TILE - 5));
        ctx.fillStyle = i === 0 ? '#6fc356' : '#4d8a37';
        ctx.fillRect(bx, py + TILE - 2, 2, h - 2);
      }
    } else if (block === WOOD) {
      ctx.fillStyle = '#6a452a';
      ctx.fillRect(px + 2, py, TILE - 4, TILE);
      ctx.fillStyle = '#8a5e39';
      ctx.fillRect(px + 5, py, 3, TILE);
      ctx.fillStyle = '#a97947';
      ctx.fillRect(px + 11, py, 2, TILE);
      ctx.fillStyle = '#4e301c';
      ctx.fillRect(px + 2, py + 4 + Math.floor(hash2(x, y, 1) * 4), TILE - 4, 2);
    } else if (block === LEAVES) {
      for (let i = 0; i < 7; i += 1) {
        const lx = px + hash2(x, y, i) * (TILE - 6);
        const ly = py + hash2(x, y, i + 20) * (TILE - 6);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 214, 122, 0.55)' : 'rgba(20, 66, 34, 0.45)';
        ctx.fillRect(lx, ly, 4, 3);
      }
    } else if (block === CRYSTAL) {
      ctx.fillStyle = '#2b2b46';
      ctx.fillRect(px, py, TILE, TILE);
      const pulse = 0.75 + Math.sin(time * 3 + x * 0.7 + y) * 0.25;
      ctx.save();
      ctx.shadowColor = `rgba(92, 230, 220, ${0.55 * pulse})`;
      ctx.shadowBlur = 14;
      const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
      grad.addColorStop(0, '#d8fffb');
      grad.addColorStop(0.45, '#6ee9df');
      grad.addColorStop(1, '#1f9db2');
      ctx.fillStyle = grad;
      gemPath(ctx, px + TILE / 2, py + TILE / 2, TILE * 0.42);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(236, 255, 255, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 3);
      ctx.lineTo(px + TILE / 2 - 1, py + TILE - 4);
      ctx.stroke();
    } else {
      // Dirt, stone and sand: six grains apiece, deterministic from the tile position.
      const grains = block === SAND ? 8 : 6;
      for (let i = 0; i < grains; i += 1) {
        const gx = px + 2 + Math.floor(hash2(x, y, i) * (TILE - 5));
        const gy = py + 2 + Math.floor(hash2(x, y, i + 30) * (TILE - 5));
        const shade = hash2(x, y, i + 60);
        ctx.fillStyle = block === STONE
          ? shade > 0.5 ? 'rgba(214, 220, 232, 0.22)' : 'rgba(36, 40, 52, 0.28)'
          : block === SAND
            ? shade > 0.5 ? 'rgba(255, 246, 205, 0.5)' : 'rgba(148, 120, 66, 0.32)'
            : shade > 0.5 ? 'rgba(210, 160, 108, 0.35)' : 'rgba(60, 34, 18, 0.32)';
        ctx.fillRect(gx, gy, 2 + (i % 2), 2);
      }
    }

    // The bevel: light on top and left, dark on the bottom and right.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(px, py, TILE, 1);
    ctx.fillRect(px, py, 1, TILE);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(px, py + TILE - 1, TILE, 1);
    ctx.fillRect(px + TILE - 1, py, 1, TILE);
  }

  function drawCrack(x, y, progress) {
    const px = x * TILE;
    const py = y * TILE;
    ctx.strokeStyle = `rgba(16, 4, 24, ${0.6 + progress * 0.35})`;
    ctx.lineWidth = 1.4 + progress * 1.6;
    const seedA = hash2(x, y, 3);
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 2 + seedA * 5);
    let cx = px + 2;
    let cy = py + 2 + seedA * 5;
    for (let i = 0; i < 4; i += 1) {
      cx += TILE / 4;
      cy += (hash2(x, y, i + 11) - 0.5) * 9;
      cy = Math.max(py + 1, Math.min(py + TILE - 1, cy));
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(214, 168, 255, ${0.35 + progress * 0.55})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    // A breath of glow makes a cell that is about to go unmistakable at a glance.
    ctx.fillStyle = `rgba(186, 122, 255, ${0.08 + progress * 0.2})`;
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }

  function drawPlayer(game) {
    const { body } = game.player;
    const px = body.x * TILE;
    const py = body.y * TILE;
    const w = body.width * TILE;
    const h = body.height * TILE;
    const walking = Math.sin(game.player.walkTime * 6) * 2;
    const air = !body.onGround;

    // The lamp glow that keeps the miner readable against the void.
    const lamp = ctx.createRadialGradient(px + w / 2, py + h * 0.35, 2, px + w / 2, py + h * 0.4, 70);
    lamp.addColorStop(0, 'rgba(255, 214, 150, 0.22)');
    lamp.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(px - 70, py - 50, w + 140, h + 100);

    if (air) {
      ctx.strokeStyle = 'rgba(190, 214, 255, 0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i += 1) {
        const sx = px + w * (0.2 + i * 0.28);
        ctx.beginPath();
        ctx.moveTo(sx, py - 6 - i * 5);
        ctx.lineTo(sx, py - 18 - i * 5);
        ctx.stroke();
      }
    }

    // Legs.
    ctx.fillStyle = '#2c3350';
    ctx.fillRect(px + 2, py + h - 7 + walking * 0.25, w * 0.4, 7);
    ctx.fillRect(px + w - 2 - w * 0.4, py + h - 7 - walking * 0.25, w * 0.4, 7);
    // Boots.
    ctx.fillStyle = '#191c2c';
    ctx.fillRect(px + 1, py + h - 2, w * 0.44, 2);
    ctx.fillRect(px + w - 1 - w * 0.44, py + h - 2, w * 0.44, 2);
    // Torso: a quilted teal coat.
    ctx.fillStyle = '#2f7b76';
    ctx.fillRect(px + 1, py + h * 0.36, w - 2, h * 0.42);
    ctx.fillStyle = '#3f9d92';
    ctx.fillRect(px + 2, py + h * 0.37, w - 4, 3);
    ctx.fillStyle = 'rgba(18, 54, 58, 0.65)';
    ctx.fillRect(px + w * 0.48, py + h * 0.36, 1.5, h * 0.42);
    // Scarf.
    ctx.fillStyle = '#e2794a';
    ctx.fillRect(px + 1, py + h * 0.3, w - 2, 4);
    ctx.fillRect(px + (body.facing > 0 ? w - 6 : 2), py + h * 0.32, 4, 6 + Math.abs(walking));
    // Head.
    ctx.fillStyle = '#e8c39a';
    ctx.fillRect(px + 2, py + 1, w - 4, h * 0.26);
    ctx.fillStyle = '#43301f';
    ctx.fillRect(px + 2, py, w - 4, 3);
    ctx.fillStyle = '#1c1822';
    const eyeX = body.facing > 0 ? px + w - 7 : px + 3;
    ctx.fillRect(eyeX, py + h * 0.13, 3, 2);
    // Pick, held ahead of the body.
    const pickX = body.facing > 0 ? px + w + 1 : px - 6;
    ctx.strokeStyle = '#b9c4d6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pickX, py + h * 0.5);
    ctx.lineTo(pickX + (body.facing > 0 ? 8 : -8), py + h * 0.28);
    ctx.stroke();
    ctx.strokeStyle = '#8b6a45';
    ctx.beginPath();
    ctx.moveTo(pickX, py + h * 0.62);
    ctx.lineTo(pickX, py + h * 0.5);
    ctx.stroke();
  }

  function drawWorld(game) {
    const world = game.world;
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const block = world.get(x, y);
        if (block !== AIR) drawBlock(x, y, block);
      }
    }
    // Rim cracks: first a dim fracture, then a wide gap as the cell gives way.
    for (const [idx, crack] of world.cracks) {
      const x = idx % world.width;
      const y = Math.floor(idx / world.width);
      if (crack.t < 0) continue;
      const progress = Math.min(1, crack.t / crack.life);
      drawCrack(x, y, progress);
      if (progress > 0.45) {
        ctx.fillStyle = `rgba(10, 4, 20, ${(progress - 0.45) * 0.9})`;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.strokeStyle = `rgba(190, 150, 255, ${progress * 0.55})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
      }
    }
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * TILE - p.size / 2, p.y * TILE - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  /** The current rim face glows softly, so the danger is legible before it cracks. */
  function drawRimWarnings(game) {
    const world = game.world;
    const pulse = 0.35 + Math.sin(time * 2.4) * 0.18;
    const face = [world.rim.left, world.rim.left + 1, world.rim.left + 2, world.rim.right, world.rim.right - 1];
    for (const x of face) {
      for (let y = 0; y < world.height; y += 1) {
        if (world.get(x, y) === AIR) continue;
        const px = x * TILE;
        ctx.fillStyle = `rgba(255, 96, 150, ${pulse * 0.18})`;
        ctx.fillRect(px, y * TILE, TILE, TILE);
      }
    }
  }

  function drawSky(game) {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = voidGlow;
    ctx.fillRect(0, 300, VIEW.width, VIEW.height - 300);
    for (const s of stars) {
      const twinkle = 0.45 + Math.sin(time * 1.6 + s.phase) * 0.35;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.tint;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Distant isles drifting in the dark, well behind the one being stood on.
    for (const isle of islands) {
      const bob = Math.sin(time * isle.drift + isle.x) * 4;
      ctx.fillStyle = 'rgba(38, 28, 60, 0.85)';
      ctx.beginPath();
      ctx.moveTo(isle.x, isle.y + bob);
      ctx.lineTo(isle.x + isle.w, isle.y + bob);
      ctx.lineTo(isle.x + isle.w * 0.62, isle.y + bob + isle.h);
      ctx.lineTo(isle.x + isle.w * 0.3, isle.y + bob + isle.h * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(86, 68, 122, 0.5)';
      ctx.fillRect(isle.x, isle.y + bob, isle.w, 2);
    }
    // Embers rising out of the void under the isle.
    for (let i = 0; i < 26; i += 1) {
      const speed = 8 + (i % 5) * 4;
      const ex = 60 + ((i * 197 + time * 6) % (VIEW.width - 120));
      const ey = VIEW.height - ((time * speed + i * 53) % (VIEW.height - 180));
      const alpha = 0.06 + (i % 3) * 0.05;
      ctx.fillStyle = `rgba(168, 126, 255, ${alpha})`;
      ctx.fillRect(ex, ey, 2, 2);
    }
    // The eclipse moon behind the title, a quiet bit of scenery.
    ctx.fillStyle = 'rgba(214, 196, 255, 0.1)';
    ctx.beginPath();
    ctx.arc(VIEW.width * 0.8, 150, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(9, 7, 22, 0.9)';
    ctx.beginPath();
    ctx.arc(VIEW.width * 0.8 - 26, 138, 66, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(game) {
    const { run } = game;
    // Gem count.
    ctx.save();
    rounded(ctx, 20, 18, 178, 52, 12);
    ctx.fillStyle = 'rgba(12, 9, 26, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 220, 214, 0.28)';
    ctx.stroke();
    const glow = 0.7 + (run.pulse > 0 ? Math.abs(Math.sin(run.pulse * 12)) * 0.3 : 0);
    ctx.shadowColor = 'rgba(92, 230, 222, 0.7)';
    ctx.shadowBlur = run.pulse > 0 ? 16 : 6;
    ctx.fillStyle = `rgba(92, 230, 222, ${glow})`;
    gemPath(ctx, 48, 44, 11);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `700 22px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${run.gems} / ${GEMS}`, 68, 45);
    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = 'rgba(168, 190, 214, 0.8)';
    ctx.letterSpacing = '1.6px';
    ctx.fillText('CRYSTALS', 69, 60);
    ctx.letterSpacing = '0px';

    // Timer, centred.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 240, 255, 0.95)';
    ctx.font = `700 30px ${MONO}`;
    ctx.fillText(formatTime(run.time), VIEW.width / 2, 40);
    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = 'rgba(168, 190, 214, 0.7)';
    ctx.letterSpacing = '2.4px';
    ctx.fillText('RIMHOLD', VIEW.width / 2, 60);
    ctx.letterSpacing = '0px';

    // The rim meter: how much of the isle has already gone.
    const erosion = game.world.erosionFraction();
    const barW = 190;
    rounded(ctx, VIEW.width / 2 - barW / 2, 70, barW, 5, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    rounded(ctx, VIEW.width / 2 - barW / 2, 70, Math.max(3, barW * erosion), 5, 3);
    ctx.fillStyle = erosion > 0.55 ? '#ff6d95' : '#b07dff';
    ctx.fill();

    // Score.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232, 240, 255, 0.95)';
    ctx.font = `700 24px ${MONO}`;
    ctx.fillText(String(run.score), VIEW.width - 24, 40);
    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = 'rgba(168, 190, 214, 0.7)';
    ctx.letterSpacing = '2px';
    ctx.fillText('SCORE', VIEW.width - 24, 60);
    ctx.letterSpacing = '0px';

    drawHotbar(game);
    drawCrosshair(game);
    ctx.restore();
  }

  function drawHotbar(game) {
    const { run } = game;
    const slotW = 62;
    const gap = 8;
    const total = HOTBAR.length * slotW + (HOTBAR.length - 1) * gap;
    const x0 = VIEW.width / 2 - total / 2;
    const y0 = VIEW.height - 84;
    HOTBAR.forEach((block, i) => {
      const x = x0 + i * (slotW + gap);
      const selected = i === run.hotbar;
      rounded(ctx, x, y0, slotW, 56, 9);
      ctx.fillStyle = selected ? 'rgba(40, 92, 96, 0.92)' : 'rgba(14, 11, 28, 0.78)';
      ctx.fill();
      ctx.strokeStyle = selected ? 'rgba(122, 240, 226, 0.9)' : 'rgba(150, 160, 200, 0.22)';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.stroke();
      const info = BLOCKS[block];
      ctx.fillStyle = info.color;
      rounded(ctx, x + 12, y0 + 9, 22, 22, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(x + 12, y0 + 9, 22, 4);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(238, 244, 255, 0.96)';
      ctx.font = `700 14px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(String(run.inventory[block] ?? 0), x + slotW - 8, y0 + 28);
      ctx.textAlign = 'center';
      ctx.fillStyle = selected ? 'rgba(190, 255, 248, 0.95)' : 'rgba(170, 182, 210, 0.75)';
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText(info.name.toUpperCase(), x + slotW / 2, y0 + 47);
      ctx.fillStyle = 'rgba(180, 194, 220, 0.5)';
      ctx.font = `600 9px ${MONO}`;
      ctx.fillText(String(i + 1), x + 9, y0 + 14);
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(168, 186, 212, 0.6)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('LEFT CLICK mine   ·   RIGHT CLICK or F place   ·   1-4 pick block', VIEW.width / 2, VIEW.height - 22);
  }

  function drawCrosshair(game) {
    const { mouse } = game;
    if (!mouse || !mouse.inside) return;
    const tx = Math.floor(mouse.x / TILE);
    const ty = Math.floor(mouse.y / TILE);
    const reachable = game.player.inReach(tx, ty);
    const solid = game.world.isSolid(tx, ty);
    const px = tx * TILE;
    const py = ty * TILE;
    ctx.strokeStyle = reachable ? (solid ? 'rgba(255, 224, 150, 0.95)' : 'rgba(140, 245, 220, 0.8)') : 'rgba(255, 120, 150, 0.5)';
    ctx.lineWidth = 1.5;
    const c = 5;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const cx = px + dx * TILE;
      const cy = py + dy * TILE;
      ctx.beginPath();
      ctx.moveTo(cx, cy + (dy === 0 ? c : -c) * 0);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + (dx === 0 ? c : -c), cy);
      ctx.stroke();
    }
    if (solid && reachable) {
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }

  function drawMessage(run) {
    if (run.messageT <= 0 || run.message === '') return;
    const alpha = Math.min(1, run.messageT / 0.5);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT}`;
    const width = ctx.measureText(run.message).width + 36;
    rounded(ctx, VIEW.width / 2 - width / 2, VIEW.height - 128, width, 32, 16);
    ctx.fillStyle = 'rgba(10, 8, 22, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 210, 220, 0.3)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(226, 240, 255, 0.95)';
    ctx.textBaseline = 'middle';
    ctx.fillText(run.message, VIEW.width / 2, VIEW.height - 112);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  function drawTitle(game) {
    ctx.fillStyle = 'rgba(6, 4, 14, 0.58)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const float = Math.sin(time * 1.2) * 4;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.letterSpacing = '14px';
    ctx.font = `800 92px ${FONT}`;
    ctx.shadowColor = 'rgba(120, 240, 230, 0.45)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#f2fbff';
    ctx.fillText('RIMHOLD', VIEW.width / 2 + 7, 236 + float);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160, 240, 230, 0.85)';
    ctx.font = `500 18px ${FONT}`;
    ctx.letterSpacing = '3px';
    ctx.fillText('THE ISLE THAT EATS ITS OWN EDGE', VIEW.width / 2, 272 + float);
    ctx.letterSpacing = '0px';

    rounded(ctx, VIEW.width / 2 - 300, 312 + float, 600, 186, 16);
    ctx.fillStyle = 'rgba(12, 9, 26, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 200, 220, 0.24)';
    ctx.stroke();
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = 'rgba(212, 226, 244, 0.92)';
    ctx.fillText('Dig out the six crystals before the rim gives way beneath you.', VIEW.width / 2, 348 + float);
    ctx.fillStyle = 'rgba(168, 190, 214, 0.85)';
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText('WASD or arrows to move   ·   SPACE to jump   ·   LEFT CLICK to mine', VIEW.width / 2, 384 + float);
    ctx.fillText('RIGHT CLICK or F to place   ·   1-4 to pick a block   ·   R to restart', VIEW.width / 2, 408 + float);

    const blink = 0.55 + Math.sin(time * 3) * 0.45;
    ctx.fillStyle = `rgba(126, 246, 230, ${blink})`;
    ctx.font = `700 17px ${FONT}`;
    ctx.letterSpacing = '2px';
    ctx.fillText('CLICK OR PRESS ENTER TO DIG IN', VIEW.width / 2, 462 + float);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = 'rgba(255, 120, 150, 0.8)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('THE CRACKS START IN FIVE SECONDS', VIEW.width / 2, 484 + float);
    if (game.run.best > 0) {
      ctx.fillStyle = 'rgba(180, 198, 224, 0.7)';
      ctx.font = `600 12px ${MONO}`;
      ctx.fillText(`BEST ${game.run.best}`, VIEW.width / 2, 546 + float);
    }
  }

  function drawEnd(game, won) {
    const { run } = game;
    ctx.fillStyle = won ? 'rgba(6, 14, 16, 0.6)' : 'rgba(8, 3, 16, 0.52)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // The card sits high so the isle, and the body falling past it, stay in view underneath.
    const top = 88;
    rounded(ctx, VIEW.width / 2 - 280, top, 560, 226, 18);
    ctx.fillStyle = 'rgba(10, 8, 22, 0.9)';
    ctx.fill();
    ctx.strokeStyle = won ? 'rgba(120, 246, 214, 0.5)' : 'rgba(255, 110, 150, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#8ff5dc' : '#ff9ab6';
    ctx.font = `800 46px ${FONT}`;
    ctx.letterSpacing = '6px';
    ctx.fillText(won ? 'ISLE SECURED' : 'THE VOID TOOK YOU', VIEW.width / 2, top + 74);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = 'rgba(214, 226, 244, 0.9)';
    ctx.font = `500 15px ${FONT}`;
    ctx.fillText(won ? 'All six crystals are yours, and the rim did not get you.' : 'The edge let go. The isle keeps its crystals.', VIEW.width / 2, top + 108);

    ctx.font = `700 26px ${MONO}`;
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(`CRYSTALS ${run.gems}/${GEMS}   TIME ${formatTime(run.time)}   SCORE ${run.score}`, VIEW.width / 2, top + 154);
    const blink = 0.55 + Math.sin(time * 3) * 0.45;
    ctx.fillStyle = `rgba(126, 246, 230, ${blink})`;
    ctx.font = `700 15px ${FONT}`;
    ctx.letterSpacing = '2px';
    ctx.fillText('PRESS R OR ENTER TO RISE AGAIN', VIEW.width / 2, top + 194);
    ctx.letterSpacing = '0px';
  }

  function draw(game, mouse) {
    time += 1 / 60;
    game.mouse = mouse;
    const { run } = game;
    const shake = run.shake;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 22 : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 22 : 0;

    drawSky(game);
    ctx.save();
    ctx.translate(sx, sy);
    drawWorld(game);
    drawRimWarnings(game);
    drawParticles(game);
    drawPlayer(game);
    ctx.restore();

    // A soft vignette pins the eye to the middle of the isle.
    const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 260, VIEW.width / 2, VIEW.height / 2, 780);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(3, 2, 10, 0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (run.mode === MODE_TITLE) {
      drawTitle(game);
    } else {
      drawHud(game);
      drawMessage(run);
      if (run.mode === MODE_WON) drawEnd(game, true);
      if (run.mode === MODE_LOST) drawEnd(game, false);
      if (run.mode === MODE_PLAY && game.world.erosionFraction() > 0.6) {
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 110, 150, ${0.4 + Math.sin(time * 4) * 0.2})`;
        ctx.font = `700 12px ${FONT}`;
        ctx.letterSpacing = '3px';
        ctx.fillText('THE RIM IS GOING', VIEW.width / 2, 112);
        ctx.letterSpacing = '0px';
      }
    }
  }

  return { draw };
}
