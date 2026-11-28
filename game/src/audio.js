// Every sound is synthesised here at run time: no audio files, no network.

import { STONE, WOOD } from './config.js';

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.drone = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.startDrone();
  }

  startDrone() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 3);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    const a = ctx.createOscillator();
    a.type = 'sine';
    a.frequency.value = 55;
    const b = ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.value = 82.5;
    b.detune.value = -7;
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    a.start();
    b.start();
    this.drone = { gain, a, b };
  }

  tone(opts) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const {
      freq = 440, type = 'sine', dur = 0.18, gain = 0.18,
      slideTo = null, delay = 0, attack = 0.006,
    } = opts;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise(opts) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const { dur = 0.2, gain = 0.12, freq = 900, q = 0.9, type = 'bandpass', delay = 0 } = opts;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  mine(block) {
    const hard = block === STONE ? 620 : block === WOOD ? 380 : 760;
    this.noise({ dur: 0.1, gain: 0.1, freq: hard, q: 1.4 });
    this.tone({ freq: 170, type: 'square', dur: 0.07, gain: 0.05, slideTo: 110 });
  }

  place() {
    this.noise({ dur: 0.07, gain: 0.06, freq: 500, q: 1.1, type: 'lowpass' });
    this.tone({ freq: 210, type: 'triangle', dur: 0.1, gain: 0.09, slideTo: 300 });
  }

  gem() {
    const notes = [784, 988, 1319, 1568];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.1, delay: i * 0.075 }));
    this.tone({ freq: 392, type: 'sine', dur: 0.9, gain: 0.06, delay: 0.1 });
  }

  crack() {
    this.noise({ dur: 0.14, gain: 0.1, freq: 1400, q: 2.2 });
    this.tone({ freq: 90, type: 'sawtooth', dur: 0.2, gain: 0.04, slideTo: 55 });
  }

  crumble() {
    this.noise({ dur: 0.55, gain: 0.16, freq: 420, q: 0.7, type: 'lowpass' });
    this.noise({ dur: 0.35, gain: 0.09, freq: 1800, q: 1.2, delay: 0.03 });
  }

  jump() {
    this.tone({ freq: 320, type: 'triangle', dur: 0.2, gain: 0.08, slideTo: 620 });
  }

  land() {
    this.noise({ dur: 0.12, gain: 0.07, freq: 260, q: 0.8, type: 'lowpass' });
  }

  step() {
    this.noise({ dur: 0.05, gain: 0.025, freq: 700, q: 1.2 });
  }

  start() {
    const notes = [262, 330, 392, 523];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.09, delay: i * 0.11 }));
  }

  warn() {
    this.tone({ freq: 196, type: 'square', dur: 0.18, gain: 0.05 });
    this.tone({ freq: 147, type: 'square', dur: 0.26, gain: 0.05, delay: 0.16 });
  }

  fall() {
    this.tone({ freq: 700, type: 'sawtooth', dur: 1.3, gain: 0.09, slideTo: 48 });
    this.noise({ dur: 1.1, gain: 0.08, freq: 300, q: 0.6, type: 'lowpass' });
  }

  win() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.75, gain: 0.1, delay: i * 0.13 }));
  }

  lose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.8, gain: 0.12, delay: i * 0.17 }));
  }

  ui() {
    this.tone({ freq: 660, type: 'square', dur: 0.05, gain: 0.03 });
  }
}
