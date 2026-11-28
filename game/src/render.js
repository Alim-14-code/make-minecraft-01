// Drawing. A dusky sky with stars and far islets, the visible blocks in flat colours with their own
// texture, cracks and crumble debris, the climber and their lamp, then the HUD (shards, score,
// clock, isle integrity, hotbar) and the title, pause, win and lost cards over the world.
import { AIR, BLOCKS, CRYSTAL, CRACK_MAX, GEM, HOTBAR, PLAYER, TILE, VIEW, WARD_RADIUS } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { hashCell } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const UI = '#e8f4f8';
const ACCENT = '#63e6d6';
const WARM = '#ff6f91';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function spaced(g, text, x, y, gap) {
  const chars = [...text];
  let width = 0;
  for (const ch of chars) width += g.measureText(ch).width + gap;
  width -= gap;
  let cursor = x - width / 2;
  for (const ch of chars) {
    g.fillText(ch, cursor, y);
    cursor += g.measureText(ch).width + gap;
  }
}

function drawShard(g, cx, cy, r, filled, t = 0) {
  g.save();
  g.translate(cx, cy);
  if (filled) {
    g.shadowColor = WARM;
    g.shadowBlur = 14;
  }
  g.beginPath();
  g.moveTo(0, -r);
  g.lineTo(r * 0.72, -r * 0.15);
  g.lineTo(0, r);
  g.lineTo(-r * 0.72, -r * 0.15);
  g.closePath();
  if (filled) {
    const grad = g.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#ffc2d8');
    grad.addColorStop(0.5, '#ff6f91');
    grad.addColorStop(1, '#c8325f');
    g.fillStyle = grad;
  } else {
    g.fillStyle = 'rgba(255,255,255,0.09)';
  }
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = filled ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.22)';
  g.lineWidth = 1.4;
  g.stroke();
  if (filled) {
    g.beginPath();
    g.moveTo(-r * 0.2, -r * 0.6);
    g.lineTo(r * 0.3, -r * 0.05);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    g.stroke();
    g.beginPath();
    g.globalAlpha = 0.5 + Math.sin(t * 3) * 0.2;
    g.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,111,145,0.3)';
    g.lineWidth = 1;
    g.stroke();
  }
  g.restore();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d', { alpha: false });
  let clock = 0;

  const STAR = Array.from({ length: 150 }, (_, i) => ({
    x: hashCell(i, 7, 11) * VIEW.width,
    y: hashCell(i, 13, 5) * (VIEW.height * 0.78),
    r: 0.6 + hashCell(i, 3, 9) * 1.5,
    phase: hashCell(i, 17, 2) * Math.PI * 2,
  }));

  function drawSky(camera) {
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#060818');
    sky.addColorStop(0.38, '#151a3b');
    sky.addColorStop(0.62, '#33243f');
    sky.addColorStop(0.78, '#4d2c42');
    sky.addColorStop(1, '#0a0812');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // A pale ringed wanderer, far off.
    const mx = VIEW.width * 0.8 - camera.x * 0.012;
    const my = 150 - camera.y * 0.01;
    g.save();
    g.globalAlpha = 0.85;
    const halo = g.createRadialGradient(mx, my, 8, mx, my, 110);
    halo.addColorStop(0, 'rgba(190,205,255,0.22)');
    halo.addColorStop(1, 'rgba(190,205,255,0)');
    g.fillStyle = halo;
    g.fillRect(mx - 120, my - 120, 240, 240);
    g.fillStyle = '#cfd6f2';
    g.beginPath();
    g.arc(mx, my, 26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(120,130,175,0.35)';
    g.beginPath();
    g.arc(mx - 8, my - 6, 7, 0, Math.PI * 2);
    g.arc(mx + 9, my + 8, 5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(205,190,230,0.45)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(mx, my, 52, 12, -0.28, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // Stars, with a slow twinkle.
    for (const star of STAR) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(clock * 0.9 + star.phase));
      g.globalAlpha = twinkle * 0.85;
      g.fillStyle = '#dbe6ff';
      g.beginPath();
      g.arc(star.x - camera.x * 0.02, star.y - camera.y * 0.02, star.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // Far islets: silhouettes that never quite leave the corner of the eye.
    const far = [
      { x: 140, y: 250, w: 150, h: 34, p: 0.06 },
      { x: 980, y: 330, w: 210, h: 44, p: 0.1 },
      { x: 620, y: 120, w: 110, h: 26, p: 0.04 },
    ];
    for (const isle of far) {
      const sx = isle.x - camera.x * isle.p;
      const sy = isle.y - camera.y * isle.p;
      g.fillStyle = 'rgba(22,26,52,0.85)';
      g.beginPath();
      g.ellipse(sx, sy, isle.w, isle.h, 0, Math.PI, Math.PI * 2);
      g.lineTo(sx - isle.w * 0.55, sy + isle.h * 0.9);
      g.lineTo(sx, sy + isle.h * 0.2);
      g.lineTo(sx + isle.w * 0.55, sy + isle.h * 0.9);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(52,68,96,0.6)';
      g.fillRect(sx - isle.w, sy - 4, isle.w * 2, 4);
    }

    // Haze that the isle floats in, and the Hollow below it.
    const haze = g.createLinearGradient(0, VIEW.height * 0.55, 0, VIEW.height);
    haze.addColorStop(0, 'rgba(12,10,26,0)');
    haze.addColorStop(1, 'rgba(5,5,12,0.96)');
    g.fillStyle = haze;
    g.fillRect(0, VIEW.height * 0.55, VIEW.width, VIEW.height * 0.45);
  }

  function drawBlock(x, y, id, sx, sy, time) {
    const base = BLOCKS[id].color;
    const n1 = hashCell(x, y, 1);
    const n2 = hashCell(x, y, 2);
    const n3 = hashCell(x, y, 3);
    g.fillStyle = base;
    g.fillRect(sx, sy, TILE, TILE);

    if (id === 1) {
      // Mossgrass: a bright crown with blades, loam showing at the foot of the tile.
      g.fillStyle = '#8a5a3b';
      g.fillRect(sx, sy + TILE * 0.62, TILE, TILE * 0.38);
      g.fillStyle = '#74c46a';
      g.fillRect(sx, sy, TILE, TILE * 0.44);
      g.fillStyle = '#5cae57';
      g.fillRect(sx, sy + TILE * 0.28, TILE, TILE * 0.2);
      g.fillStyle = '#8ad47b';
      for (let i = 0; i < 3; i += 1) {
        const bx = sx + ((n1 * 17 + i * 11) % 28);
        g.fillRect(bx, sy - 2, 2, 4);
      }
      g.fillStyle = 'rgba(40,28,20,0.25)';
      g.fillRect(sx, sy + TILE * 0.58, TILE, 2);
    } else if (id === 2) {
      g.fillStyle = 'rgba(255,225,190,0.07)';
      for (let i = 0; i < 3; i += 1) {
        const ox = ((n1 * 31 + i * 13) % 26) + 2;
        const oy = ((n2 * 29 + i * 9) % 26) + 3;
        g.fillRect(sx + ox, sy + oy, 3, 2);
      }
    } else if (id === 3) {
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(sx + 2 + n1 * 12, sy + 3 + n2 * 14, 10, 6);
      g.fillStyle = 'rgba(20,26,36,0.25)';
      g.fillRect(sx + 4 + n3 * 16, sy + 16 + n1 * 10, 8, 5);
    } else if (id === 4) {
      g.fillStyle = 'rgba(120,90,40,0.22)';
      for (let i = 0; i < 4; i += 1) {
        g.fillRect(sx + ((n1 * 33 + i * 9) % 28) + 2, sy + ((n2 * 37 + i * 7) % 28) + 2, 2, 2);
      }
    } else if (id === 5) {
      g.fillStyle = 'rgba(55,35,18,0.35)';
      g.fillRect(sx + 6, sy, 2, TILE);
      g.fillRect(sx + 16, sy, 2, TILE);
      g.fillRect(sx + 25, sy, 2, TILE);
      g.fillStyle = 'rgba(220,170,110,0.18)';
      g.fillRect(sx + 9, sy + 2, 5, TILE - 4);
      g.fillRect(sx + 19, sy + 2, 4, TILE - 4);
    } else if (id === 6) {
      g.fillStyle = '#357a44';
      g.beginPath();
      g.arc(sx + 9 + n1 * 5, sy + 10, 9, 0, Math.PI * 2);
      g.arc(sx + 22 - n2 * 4, sy + 14, 8, 0, Math.PI * 2);
      g.arc(sx + 14, sy + 24, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#4fa45a';
      g.beginPath();
      g.arc(sx + 8 + n3 * 4, sy + 8, 5, 0, Math.PI * 2);
      g.arc(sx + 22, sy + 21, 4, 0, Math.PI * 2);
      g.fill();
    } else if (id === CRYSTAL) {
      g.fillStyle = '#123a4a';
      g.fillRect(sx, sy, TILE, TILE);
      g.save();
      g.shadowColor = '#4fd8f0';
      g.shadowBlur = 12;
      g.fillStyle = '#57d9f2';
      g.beginPath();
      g.moveTo(sx + 6, sy + 26);
      g.lineTo(sx + 12, sy + 4);
      g.lineTo(sx + 18, sy + 16);
      g.lineTo(sx + 24, sy + 2);
      g.lineTo(sx + 27, sy + 26);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(230,255,255,0.85)';
      g.beginPath();
      g.moveTo(sx + 12, sy + 4);
      g.lineTo(sx + 18, sy + 16);
      g.lineTo(sx + 14, sy + 24);
      g.closePath();
      g.fill();
      g.restore();
    } else if (id === GEM) {
      g.fillStyle = 'rgba(30,16,34,0.55)';
      g.fillRect(sx, sy, TILE, TILE);
      const bob = Math.sin(time * 2.2 + x * 0.7) * 2;
      g.save();
      g.translate(sx + TILE / 2, sy + TILE / 2 + bob);
      g.shadowColor = WARM;
      g.shadowBlur = 18;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(9, -2);
      g.lineTo(0, 12);
      g.lineTo(-9, -2);
      g.closePath();
      const grad = g.createLinearGradient(-9, -11, 9, 12);
      grad.addColorStop(0, '#ffd1e0');
      grad.addColorStop(0.45, '#ff6f91');
      grad.addColorStop(1, '#a81f4d');
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 1.4;
      g.stroke();
      g.shadowBlur = 0;
      g.beginPath();
      g.moveTo(-3, -7);
      g.lineTo(2, -1);
      g.lineTo(-1, 6);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
      return;
    }

    // A thin lit edge wherever a block meets the sky, so the isle reads as a shape.
    if (hashCell(x, y, 5) > 0.15) {
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(sx, sy, TILE, 2);
    }
    g.strokeStyle = 'rgba(8,10,18,0.18)';
    g.lineWidth = 1;
    g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
  }

  function drawCracks(world, x, y, sx, sy) {
    const level = world.crackAt(x, y);
    if (level <= 0) return;
    // One deep fissure, then a second and third branch; at the last knock it glows hot.
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(14,9,12,0.78)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(sx + 6, sy + 2);
    g.lineTo(sx + 13, sy + 11);
    g.lineTo(sx + 10, sy + 19);
    g.lineTo(sx + 17, sy + 30);
    g.stroke();
    if (level >= 2) {
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(sx + 26, sy + 3);
      g.lineTo(sx + 19, sy + 13);
      g.lineTo(sx + 25, sy + 22);
      g.stroke();
    }
    if (level >= CRACK_MAX) {
      const pulse = 0.55 + Math.sin(clock * 4 + x) * 0.25;
      g.strokeStyle = `rgba(255,107,87,${pulse})`;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(sx + 3, sy + 18);
      g.lineTo(sx + 12, sy + 15);
      g.lineTo(sx + 21, sy + 21);
      g.lineTo(sx + 30, sy + 16);
      g.stroke();
      g.fillStyle = `rgba(255,120,90,${0.1 + pulse * 0.12})`;
      g.fillRect(sx, sy, TILE, TILE);
    }
    g.strokeStyle = 'rgba(255,255,255,0.1)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(sx + 7, sy + 3);
    g.lineTo(sx + 14, sy + 12);
    g.stroke();
    g.lineCap = 'butt';
  }

  function drawWorld(game) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE) - 1;
    const x1 = Math.ceil((camera.x + VIEW.width) / TILE) + 1;
    const y0 = Math.floor(camera.y / TILE) - 1;
    const y1 = Math.ceil((camera.y + VIEW.height) / TILE) + 1;

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        drawBlock(x, y, id, sx, sy, clock);
        const depth = y - (world.state.surface[x] ?? y);
        if (depth > 1 && id !== GEM) {
          g.fillStyle = `rgba(4,6,15,${Math.min(0.46, depth * 0.023)})`;
          g.fillRect(sx, sy, TILE, TILE);
        }
      }
    }
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.crackAt(x, y) > 0) drawCracks(world, x, y, Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y));
      }
    }

    // Wards: a soft ring of held-together air around each placed crystal.
    for (const ward of world.state.wards) {
      const wx = (ward.x + 0.5) * TILE - camera.x;
      const wy = (ward.y + 0.5) * TILE - camera.y;
      if (wx < -WARD_RADIUS * TILE || wy < -WARD_RADIUS * TILE || wx > VIEW.width + WARD_RADIUS * TILE || wy > VIEW.height + WARD_RADIUS * TILE) continue;
      const pulse = 0.55 + Math.sin(clock * 2.4) * 0.12;
      const halo = g.createRadialGradient(wx, wy, TILE * 0.4, wx, wy, WARD_RADIUS * TILE);
      halo.addColorStop(0, `rgba(99,230,214,${0.14 * pulse})`);
      halo.addColorStop(1, 'rgba(99,230,214,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(wx, wy, WARD_RADIUS * TILE, 0, Math.PI * 2);
      g.fill();
      g.setLineDash([6, 10]);
      g.strokeStyle = `rgba(99,230,214,${0.35 * pulse})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(wx, wy, WARD_RADIUS * TILE, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
  }

  function drawParticles(game) {
    const { camera, particles } = game;
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / 0.6));
      g.globalAlpha = alpha;
      if (p.glow) {
        g.shadowColor = p.color;
        g.shadowBlur = 8;
      }
      g.fillStyle = p.color;
      g.fillRect(p.x * TILE - camera.x, p.y * TILE - camera.y, p.size, p.size);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
  }

  function drawClimber(game) {
    const { player, camera } = game;
    const b = player.body;
    const px = b.x * TILE - camera.x;
    const py = b.y * TILE - camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const facing = b.facing >= 0 ? 1 : -1;
    const swing = Math.sin(b.walk) * 4;
    const airborne = !b.onGround;

    // The lamp's cone: the isle is dim, and the climber brings their own light.
    g.save();
    const beam = g.createLinearGradient(px + w / 2, py + 14, px + w / 2 + facing * 150, py + 40);
    beam.addColorStop(0, 'rgba(255,226,150,0.16)');
    beam.addColorStop(1, 'rgba(255,226,150,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(px + w / 2, py + 12);
    g.lineTo(px + w / 2 + facing * 170, py - 20);
    g.lineTo(px + w / 2 + facing * 170, py + 96);
    g.closePath();
    g.fill();
    g.restore();

    g.save();
    g.globalAlpha = 0.28;
    g.fillStyle = '#000';
    g.beginPath();
    g.ellipse(px + w / 2, py + h + 2, w * 0.8, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Falling fast: streaks of air left behind.
    if (!b.onGround && b.vy > 6) {
      g.save();
      g.strokeStyle = 'rgba(210,235,255,0.3)';
      g.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const ox = (i - 1.5) * 9;
        const len = 18 + Math.min(50, b.vy * 2.4) + i * 6;
        g.beginPath();
        g.moveTo(px + w / 2 + ox, py - 8 - i * 4);
        g.lineTo(px + w / 2 + ox, py - 8 - i * 4 - len);
        g.stroke();
      }
      g.restore();
    }

    // Legs.
    g.fillStyle = '#2e3a52';
    const legY = py + h - 15;
    g.fillRect(px + 3, legY + (airborne ? -2 : 0), 9, 15 + (airborne ? 2 : 0));
    g.fillRect(px + w - 12, legY + (airborne ? 2 : 0), 9, 15 - (airborne ? 2 : 0));
    g.fillStyle = '#141a26';
    g.fillRect(px + 1, py + h - 4 + (airborne ? -2 : 0), 12, 4);
    g.fillRect(px + w - 13, py + h - 4 + (airborne ? 2 : 0), 12, 4);
    if (!airborne && Math.abs(b.vx) > 0.1) {
      g.fillStyle = '#2e3a52';
      g.fillRect(px + 3 + swing, legY, 9, 15);
    }

    // Torso, backpack, arms.
    g.fillStyle = '#e07b3c';
    roundRect(g, px + 2, py + 14, w - 4, h - 28, 5);
    g.fill();
    g.fillStyle = '#f2a15c';
    g.fillRect(px + 5, py + 17, 5, h - 34);
    g.fillStyle = '#4d5a6e';
    roundRect(g, px + (facing > 0 ? 1 : w - 9), py + 19, 8, 18, 3);
    g.fill();
    g.fillStyle = '#f0c9a0';
    g.fillRect(px + (facing > 0 ? w - 7 : 2), py + 22, 5, 14);
    g.fillStyle = '#d8a97c';
    g.fillRect(px + (facing > 0 ? w - 7 : 2), py + 31, 5, 5);

    // Head, helmet, lamp.
    g.fillStyle = '#f0c9a0';
    g.beginPath();
    g.arc(px + w / 2, py + 10, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2c14e';
    g.beginPath();
    g.arc(px + w / 2, py + 7, 10, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(px + w / 2 - 11, py + 6, 22, 3);
    g.fillStyle = '#ffe9a3';
    g.beginPath();
    g.arc(px + w / 2 + facing * 8, py + 8, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d2330';
    g.fillRect(px + w / 2 - 2 + facing * 3, py + 12, 2.4, 3);
    g.restore();
  }

  function drawAim(game, mouse) {
    if (!mouse.inside) return;
    const cell = game.cellAt(mouse.x, mouse.y);
    const reachable = game.player.reaches(cell.x, cell.y);
    const sx = Math.round(cell.x * TILE - game.camera.x);
    const sy = Math.round(cell.y * TILE - game.camera.y);
    const cracked = game.world.crackAt(cell.x, cell.y) > 0;
    g.save();
    g.strokeStyle = reachable ? (cracked ? 'rgba(255,150,120,0.95)' : 'rgba(235,255,250,0.85)') : 'rgba(255,255,255,0.2)';
    g.lineWidth = 2;
    const c = 8;
    g.beginPath();
    g.moveTo(sx + 2, sy + c);
    g.lineTo(sx + 2, sy + 2);
    g.lineTo(sx + c, sy + 2);
    g.moveTo(sx + TILE - c, sy + 2);
    g.lineTo(sx + TILE - 2, sy + 2);
    g.lineTo(sx + TILE - 2, sy + c);
    g.moveTo(sx + TILE - 2, sy + TILE - c);
    g.lineTo(sx + TILE - 2, sy + TILE - 2);
    g.lineTo(sx + TILE - c, sy + TILE - 2);
    g.moveTo(sx + c, sy + TILE - 2);
    g.lineTo(sx + 2, sy + TILE - 2);
    g.lineTo(sx + 2, sy + TILE - c);
    g.stroke();
    g.restore();
  }

  function panel(x, y, w, h) {
    g.fillStyle = 'rgba(7,11,22,0.62)';
    roundRect(g, x, y, w, h, 10);
    g.fill();
    g.strokeStyle = 'rgba(150,220,230,0.16)';
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHud(game) {
    const { run } = game;
    panel(18, 16, 300, 94);
    g.textAlign = 'left';
    g.font = `600 12px ${FONT}`;
    g.fillStyle = 'rgba(190,225,235,0.75)';
    g.fillText('SHARDS', 34, 38);
    for (let i = 0; i < 6; i += 1) drawShard(g, 96 + i * 30, 34, 9, i < run.gems, clock);
    g.font = `700 13px ${FONT}`;
    g.fillStyle = ACCENT;
    g.fillText(`${run.gems} / 6`, 282, 39);
    g.font = `600 12px ${FONT}`;
    g.fillStyle = 'rgba(190,225,235,0.75)';
    g.fillText('SCORE', 34, 62);
    g.font = `700 24px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(String(run.score).padStart(5, '0'), 34, 88);
    g.font = `500 11px ${FONT}`;
    g.fillStyle = 'rgba(190,225,235,0.55)';
    g.fillText(`DIG ${run.dug}   BUILT ${run.placed}   WARDS ${run.wards}`, 148, 88);

    panel(VIEW.width - 300, 16, 282, 94);
    g.textAlign = 'right';
    g.font = `600 12px ${FONT}`;
    g.fillStyle = 'rgba(190,225,235,0.75)';
    g.fillText('TIME', VIEW.width - 36, 38);
    g.font = `700 24px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(formatTime(run.time), VIEW.width - 36, 62);
    const integrity = game.integrity();
    const barX = VIEW.width - 266;
    const barW = 200;
    g.font = `600 11px ${FONT}`;
    g.fillStyle = 'rgba(190,225,235,0.7)';
    g.fillText(`ISLE ${Math.round(integrity * 100)}%`, VIEW.width - 266, 84);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(g, barX, 92, barW, 8, 4);
    g.fill();
    const hue = 8 + integrity * 120;
    g.fillStyle = `hsl(${hue} 72% 55%)`;
    roundRect(g, barX, 92, Math.max(6, barW * integrity), 8, 4);
    g.fill();

    // Hotbar.
    const size = 58;
    const gap = 8;
    const total = HOTBAR.length * size + (HOTBAR.length - 1) * gap;
    const hx = VIEW.width / 2 - total / 2;
    const hy = VIEW.height - size - 22;
    HOTBAR.forEach((id, i) => {
      const x = hx + i * (size + gap);
      const selected = i === run.slot;
      g.fillStyle = selected ? 'rgba(20,40,54,0.9)' : 'rgba(7,11,22,0.68)';
      roundRect(g, x, hy - (selected ? 5 : 0), size, size, 9);
      g.fill();
      g.strokeStyle = selected ? 'rgba(99,230,214,0.95)' : 'rgba(150,220,230,0.16)';
      g.lineWidth = selected ? 2.4 : 1;
      g.stroke();
      // A little block swatch, drawn like the world's.
      g.save();
      g.translate(x + size / 2 - 16, hy - (selected ? 5 : 0) + 9);
      g.fillStyle = BLOCKS[id].color;
      g.fillRect(0, 0, 32, 32);
      if (id === CRYSTAL) {
        g.fillStyle = 'rgba(230,255,255,0.8)';
        g.beginPath();
        g.moveTo(6, 26);
        g.lineTo(12, 4);
        g.lineTo(20, 18);
        g.lineTo(26, 3);
        g.lineTo(27, 26);
        g.closePath();
        g.fill();
      } else {
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, 0, 32, 5);
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.fillRect(4, 9, 9, 6);
      }
      g.restore();
      g.font = `700 11px ${FONT}`;
      g.fillStyle = 'rgba(220,245,250,0.7)';
      g.textAlign = 'left';
      g.fillText(String(i + 1), x + 7, hy - (selected ? 5 : 0) + 15);
      const count = run.carried[id] ?? 0;
      g.font = `700 14px ${FONT}`;
      g.fillStyle = count > 0 ? '#ffffff' : 'rgba(255,255,255,0.28)';
      g.textAlign = 'right';
      g.fillText(String(count), x + size - 7, hy - (selected ? 5 : 0) + size - 7);
    });

    // Toast, fading after a couple of seconds.
    if (run.toastTime > 0 && run.toast) {
      const alpha = Math.min(1, run.toastTime * 1.4);
      g.globalAlpha = alpha;
      g.font = `600 17px ${FONT}`;
      g.textAlign = 'center';
      const w = g.measureText(run.toast).width + 40;
      g.fillStyle = 'rgba(7,11,22,0.78)';
      roundRect(g, VIEW.width / 2 - w / 2, 124, w, 40, 20);
      g.fill();
      g.fillStyle = '#eafffb';
      g.fillText(run.toast, VIEW.width / 2, 150);
      g.globalAlpha = 1;
    }
  }

  function vignette(strength = 0.5) {
    const v = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.9);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(0,0,0,${strength})`);
    g.fillStyle = v;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawCard(game) {
    const { run } = game;
    const cx = VIEW.width / 2;

    if (run.mode === MODE_TITLE) {
      // A left-hand scrim keeps the type readable while the isle's torn edge stays visible.
      const scrim = g.createLinearGradient(0, 0, 1100, 0);
      scrim.addColorStop(0, 'rgba(4,7,16,0.92)');
      scrim.addColorStop(0.42, 'rgba(4,7,16,0.82)');
      scrim.addColorStop(0.72, 'rgba(4,7,16,0.34)');
      scrim.addColorStop(1, 'rgba(4,7,16,0.02)');
      g.fillStyle = scrim;
      g.fillRect(0, 0, VIEW.width, VIEW.height);

      g.textAlign = 'left';
      g.letterSpacing = '12px';
      g.font = `800 94px ${FONT}`;
      const grad = g.createLinearGradient(70, 0, 660, 0);
      grad.addColorStop(0, '#7ff0e0');
      grad.addColorStop(0.55, '#eafffb');
      grad.addColorStop(1, '#ff8fae');
      g.fillStyle = grad;
      g.shadowColor = 'rgba(99,230,214,0.4)';
      g.shadowBlur = 30;
      g.fillText('RIMHOLD', 68, 206);
      g.letterSpacing = '0px';
      g.shadowBlur = 0;

      g.font = `500 21px ${FONT}`;
      g.fillStyle = 'rgba(226,244,250,0.88)';
      g.fillText('A floating isle that eats its own rim.', 74, 250);
      g.font = `500 15px ${FONT}`;
      g.fillStyle = 'rgba(190,225,235,0.6)';
      g.fillText('Six shards are buried below. The edge is already giving way.', 74, 278);

      panel(64, 308, 556, 204);
      g.font = `600 12px ${FONT}`;
      g.fillStyle = ACCENT;
      g.fillText('HOW TO HOLD ON', 88, 334);
      const rows = [
        ['A / D', 'walk'],
        ['W / Space', 'jump'],
        ['Left click', 'mine a block'],
        ['Right click', 'set one down'],
        ['1 – 6 or wheel', 'choose a block'],
      ];
      rows.forEach(([key, doing], i) => {
        const y = 362 + i * 27;
        g.font = `600 14px ${FONT}`;
        g.fillStyle = '#ffffff';
        g.fillText(key, 92, y);
        g.font = `500 14px ${FONT}`;
        g.fillStyle = 'rgba(210,235,242,0.78)';
        g.fillText(doing, 262, y);
      });

      g.font = `600 14px ${FONT}`;
      g.fillStyle = 'rgba(255,170,190,0.96)';
      g.fillText('Blocks you set down are mortared: they never crack.', 74, 550);
      g.font = `500 14px ${FONT}`;
      g.fillStyle = 'rgba(190,225,235,0.7)';
      g.fillText('The isle\'s own body does. A placed crystal wards the rim.', 74, 574);

      const pulse = 0.62 + Math.sin(clock * 2.6) * 0.28;
      g.globalAlpha = pulse;
      g.font = `700 20px ${FONT}`;
      g.fillStyle = '#eafffb';
      g.fillText('PRESS SPACE OR CLICK TO STEP ONTO THE ISLE', 74, 632);
      g.globalAlpha = 1;
      if (run.best > 0) {
        g.font = `600 13px ${FONT}`;
        g.fillStyle = 'rgba(190,225,235,0.6)';
        g.fillText(`BEST SCORE ${String(run.best).padStart(5, '0')}`, 74, 662);
      }
    } else {
      g.fillStyle = 'rgba(5,8,18,0.62)';
      g.fillRect(0, 0, VIEW.width, VIEW.height);
      if (run.mode === MODE_PAUSED) {
      g.textAlign = 'center';
      g.font = `800 64px ${FONT}`;
      g.fillStyle = '#eafffb';
      g.fillText('HELD', cx, 300);
      g.font = `500 20px ${FONT}`;
      g.fillStyle = 'rgba(220,240,246,0.8)';
      g.fillText('The rim waits while you breathe.', cx, 344);
      g.font = `700 18px ${FONT}`;
      g.fillStyle = ACCENT;
      g.fillText('PRESS P OR SPACE TO GO ON', cx, 404);
    } else if (run.mode === MODE_WON) {
      drawShard(g, cx, 196, 30, true, clock);
      g.textAlign = 'center';
      g.font = `800 60px ${FONT}`;
      g.fillStyle = '#b9f7ea';
      g.fillText('THE ISLE HELD', cx, 284);
      g.font = `500 20px ${FONT}`;
      g.fillStyle = 'rgba(226,244,250,0.85)';
      g.fillText('All six shards, and still ground beneath your boots.', cx, 324);
      g.font = `700 40px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(String(run.score).padStart(5, '0'), cx, 386);
      g.font = `500 15px ${FONT}`;
      g.fillStyle = 'rgba(190,225,235,0.7)';
      g.fillText(`${formatTime(run.time)} on the isle   ·   ${run.dug} blocks mined   ·   ${run.placed} set down   ·   ${run.wards} wards`, cx, 418);
      g.font = `700 20px ${FONT}`;
      g.fillStyle = ACCENT;
      g.fillText('PRESS SPACE FOR A NEW ISLE', cx, 478);
    } else if (run.mode === MODE_LOST) {
      g.textAlign = 'center';
      g.font = `800 58px ${FONT}`;
      g.fillStyle = '#ffb3c4';
      g.fillText('THE VOID TOOK YOU', cx, 268);
      g.font = `500 20px ${FONT}`;
      g.fillStyle = 'rgba(226,244,250,0.85)';
      g.fillText(run.cause || 'You fell into the Hollow', cx, 308);
      g.font = `700 40px ${FONT}`;
      g.fillStyle = '#ffffff';
      g.fillText(String(run.score).padStart(5, '0'), cx, 372);
      g.font = `500 15px ${FONT}`;
      g.fillStyle = 'rgba(190,225,235,0.7)';
      g.fillText(`${run.gems} of 6 shards in ${formatTime(run.time)}   ·   isle ${Math.round(game.integrity() * 100)}% intact`, cx, 404);
      g.font = `700 20px ${FONT}`;
      g.fillStyle = ACCENT;
      g.fillText('PRESS SPACE TO TRY AGAIN', cx, 464);
      }
    }
  }

  /** Paint one whole frame. */
  function draw(game, mouse) {
    clock = performance.now() / 1000;
    drawSky(game.camera);
    drawWorld(game);
    drawParticles(game);
    drawClimber(game);
    if (game.run.mode === MODE_PLAY || game.run.mode === MODE_PAUSED) drawAim(game, mouse);
    vignette(game.run.mode === MODE_PLAY ? 0.45 : 0.6);
    if (game.run.mode !== MODE_TITLE) drawHud(game);
    if (game.run.mode !== MODE_PLAY) drawCard(game);
  }

  return { draw };
}
