// RIMHOLD's beating heart: the title, the run, the fall, and the loop that ties them.

import {
  TILE, VIEW_W, VIEW_H, WORLD_W, SURFACE_Y,
  AIR, WOOD, CRYSTAL, HOTBAR, GEMS_TO_WIN, SCORE, COLORS, EROSION, PHYS,
} from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { clamp } from './random.js';

export class Game {
  constructor(canvas, seed = 7) {
    this.canvas = canvas;
    this.seed = seed;
    this.renderer = new Renderer(canvas);
    this.audio = new Audio();
    this.input = canvas.__input ?? null;
    this.state = 'title';
    this.elapsed = 0;
    this.score = 0;
    this.scoreFloat = 0;
    this.gems = 0;
    this.gemScore = 0;
    this.integrity = 1;
    this.message = '';
    this.messageTimer = 0;
    this.messageColor = COLORS.mint;
    this.aim = null;
    this.erodeCount = 0;
    this.fallTimer = 0;
    this.flashTitle = 0;
    this.warned = false;
    this.newSeed();
  }

  newSeed() {
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.gems = 0;
    this.gemScore = 0;
    this.elapsed = 0;
    this.score = 0;
    this.scoreFloat = 0;
    this.integrity = 1;
    this.erodeCount = 0;
    this.fallTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.warned = false;
    this.aim = null;
    this.renderer.camera.x = WORLD_W * TILE / 2 - VIEW_W / 2;
    this.renderer.camera.y = SURFACE_Y * TILE - 180;
  }

  attachInput(input) {
    this.input = input;
    input.onFirstGesture = () => this.audio.unlock();
  }

  start() {
    this.audio.unlock();
    this.audio.start();
    this.newSeed();
    this.state = 'play';
    this.say('THE CRACKS START IN FIVE SECONDS', COLORS.mint, 2.6);
    this.renderer.follow({ x: this.player.cx, y: this.player.feet - 2 }, 0, true);
  }

  restart() {
    this.audio.ui();
    this.seed = (this.seed + 1) >>> 0;
    this.state = 'play';
    this.newSeed();
    this.audio.start();
    this.say('A FRESH ISLE — SAME APPETITE', COLORS.mint, 2.4);
    this.renderer.follow({ x: this.player.cx, y: this.player.feet - 2 }, 0, true);
  }

  say(text, color = COLORS.mint, duration = 2.2) {
    this.message = text;
    this.messageColor = color;
    this.messageTimer = duration;
  }

  update(dt) {
    const input = this.input;
    if (!input) return;

    if (this.state === 'title') {
      this.renderer.camera.x = WORLD_W * TILE / 2 - VIEW_W / 2 + Math.sin(this.renderer.time * 0.16) * 90;
      this.renderer.camera.y = SURFACE_Y * TILE - 182 + Math.sin(this.renderer.time * 0.11) * 8;
      this.titleBob = (this.titleBob ?? 0) + dt;
      if (input.anyKeyPressed || input.leftPressed || input.hit('Enter') || input.hit('Space')) {
        this.start();
      }
      input.endFrame();
      return;
    }

    if (this.state === 'lost' || this.state === 'won') {
      this.player.update(dt, this.world, input);
      this.renderer.follow({ x: this.player.cx, y: this.player.feet - 2 }, dt);
      this.messageTimer = Math.max(0, this.messageTimer - dt);
      if (this.state === 'lost') this.fallTimer += dt;
      if (input.hit('KeyR')) this.restart();
      input.endFrame();
      return;
    }

    this.elapsed += dt;
    this.scoreFloat += SCORE.survivalPerSecond * dt;
    this.score = Math.floor(this.scoreFloat) + this.gemScore;
    this.messageTimer = Math.max(0, this.messageTimer - dt);

    const wasGround = this.player.onGround;
    this.player.update(dt, this.world, input);
    if (this.player.onGround && !wasGround && this.player.fallSpeed > 320) {
      this.audio.land();
      this.renderer.addShake(2);
    }

    this.handleSelection(input);
    this.handleMining(input);
    this.handlePlacing(input);

    const erosion = this.world.update(dt, this.elapsed, this.gems);
    if (erosion) this.absorbErosion(erosion);

    this.integrity = this.world.solidTotal / Math.max(1, this.world.initialSolid);
    this.renderer.follow({ x: this.player.cx, y: this.player.feet - 2 }, dt);

    if (this.gems >= GEMS_TO_WIN) {
      this.win();
    } else if (this.player.dead) {
      this.lose();
    } else if (this.player.y > this.world.h + 1) {
      this.lose();
    }

    this.aim = this.computeAim();
    input.endFrame();
  }

  handleSelection(input) {
    for (let i = 0; i < HOTBAR.length; i += 1) {
      if (input.hit('Digit' + (i + 1))) {
        this.player.selected = i + 1;
        this.audio.ui();
        this.say(BLOCKS_NAME(HOTBAR[i]), COLORS.mint, 0.7);
      }
    }
  }

  computeAim() {
    if (!this.input) return null;
    const tile = this.renderer.screenToTile(this.input.mouse.x, this.input.mouse.y);
    if (!this.world.inBounds(tile.x, tile.y)) return null;
    const reach = this.player.canReach(tile.x, tile.y);
    const block = this.world.get(tile.x, tile.y);
    const blockSel = HOTBAR[this.player.selected - 1];
    let valid = false;
    if (block !== AIR) valid = reach;
    else if (this.player.inventory[blockSel] > 0) {
      valid = reach && this.world.canPlace(tile.x, tile.y) && !this.player.overlapsTile(tile.x, tile.y);
    }
    return { ...tile, reach, block, valid, placing: block === AIR };
  }

  handleMining(input) {
    if (!input.mouse.left) return;
    const aim = this.computeAim();
    if (!aim || aim.block === AIR || !aim.reach) return;
    if (this.player.mineTimer > 0) return;
    const result = this.world.mine(aim.x, aim.y);
    if (!result) return;
    this.player.mineTimer = PHYS.mineCooldown;
    this.player.swingPick();
    this.renderer.burst(aim.x, aim.y, result.block, result.kind === 'gem' ? 20 : 9);
    this.audio.mine(result.block);

    if (result.kind === 'gem') {
      this.gems += 1;
      this.gemScore += SCORE.gem;
      this.player.gems = this.gems;
      this.renderer.sparkle(aim.x, aim.y, 26);
      this.renderer.addFlash(0.26);
      this.renderer.addShake(8);
      this.audio.gem();
      if (this.gems >= GEMS_TO_WIN) {
        this.say('THE SIXTH CRYSTAL — THE ISLE HOLDS ITS BREATH', COLORS.amber, 4);
      } else {
        const left = GEMS_TO_WIN - this.gems;
        this.say(`CRYSTAL ${this.gems} OF ${GEMS_TO_WIN} — ${left} LEFT, AND THE RIM SPEEDS UP`, COLORS.amber, 3.2);
      }
      this.player.blocksMined += 0;
      return;
    }

    this.player.inventory[result.block] = (this.player.inventory[result.block] ?? 0) + 1;
    this.player.blocksMined += 1;
    this.scoreFloat += SCORE.block;
  }

  handlePlacing(input) {
    const wants = input.rightPressed || input.hit('KeyF');
    if (!wants) return;
    const aim = this.computeAim();
    if (!aim || aim.block !== AIR) return;
    const block = HOTBAR[this.player.selected - 1];
    if (!(this.player.inventory[block] > 0)) {
      this.say('NO ' + BLOCKS_NAME(block) + ' LEFT — MINE SOME', COLORS.danger, 1.6);
      this.audio.warn();
      return;
    }
    if (!this.player.canReach(aim.x, aim.y)) return;
    if (this.player.overlapsTile(aim.x, aim.y)) return;
    if (!this.world.canPlace(aim.x, aim.y)) {
      this.say('THAT NEEDS A NEIGHBOUR TO HOLD IT', COLORS.danger, 1.4);
      return;
    }
    this.world.place(aim.x, aim.y, block);
    this.player.inventory[block] -= 1;
    this.player.blocksPlaced += 1;
    this.player.placeFlash = 1;
    this.audio.place();
    this.renderer.burst(aim.x, aim.y, block, 5, 1.2);
    this.scoreFloat += 1;
    if (block === WOOD) this.say('TIMBER SETTLES A CRACKING RIM', COLORS.mint, 1.7);
  }

  absorbErosion({ cracked, fallen }) {
    for (const tile of cracked) {
      if (this.erodeCount % 3 === 0) this.audio.crack();
      this.renderer.burst(tile.x, tile.y, tile.block, 2, 0.8);
      if (!this.warned && this.elapsed > EROSION.grace) {
        this.warned = true;
        this.say('THE RIM IS CRACKING — TIMBER HOLDS IT', COLORS.danger, 3.2);
        this.audio.warn();
      }
    }
    for (const tile of fallen) {
      this.erodeCount += 1;
      this.renderer.burst(tile.x, tile.y, tile.block, 14, 3);
      this.renderer.addShake(5);
      this.audio.crumble();
      if (this.erodeCount % 5 === 0) {
        this.say('THE EDGE IS GONE — BUILD INWARD', COLORS.danger, 2);
        this.renderer.addFlash(0.1);
      }
    }
  }

  lose() {
    if (this.state === 'lost') return;
    this.state = 'lost';
    this.player.dead = true;
    this.audio.lose();
    this.audio.fall();
    this.renderer.addFlash(0.18);
    this.say('', COLORS.danger, 0);
  }

  win() {
    if (this.state === 'won') return;
    this.state = 'won';
    const timeBonus = Math.max(0, Math.round(SCORE.winTimeBonus - this.elapsed * 4));
    this.gemScore += Math.max(0, timeBonus);
    this.score = Math.floor(this.scoreFloat) + this.gemScore;
    this.audio.win();
    this.renderer.addFlash(0.35);
    this.say('', COLORS.mint, 0);
  }
}

function BLOCKS_NAME(block) {
  return {
    1: 'TURF', 2: 'LOAM', 3: 'STONE', 4: 'TIMBER', 5: 'LEAF', 7: 'SAND',
  }[block] ?? 'BLOCK';
}
