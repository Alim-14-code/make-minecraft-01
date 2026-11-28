// WebAudio sounds, made from oscillators and noise — no files, no network.
//
// Browsers refuse to start an AudioContext before a gesture, so the context opens lazily on the first
// play() after the player has clicked or pressed a key. Every sound is short and ends itself: nothing
// is scheduled after it, and nothing is decoded.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  /** One reusable noise buffer: mining and building are frequent, resampling it is cheap. */
  let noiseBuffer = null;

  function open() {
    if (ctx === null) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** A short tone with an exponential fall, the bread of all these sounds. */
  function tone(freq, to, duration, type, gain, delay = 0) {
    if (!open() || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /** A burst of filtered noise for rock and dirt. */
  function noise(duration, gain, cutoff, delay = 0) {
    if (!open() || muted) return;
    const t = ctx.currentTime + delay;
    if (noiseBuffer === null) {
      const length = Math.floor(ctx.sampleRate * 0.75);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const env = ctx.createGain();
    env.gain.value = gain;
    source.connect(filter).connect(env).connect(master);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  return {
    /** Boots meeting the ground after a drop. */
    land() {
      noise(0.11, 0.34, 320);
      tone(92, 44, 0.13, 'sine', 0.16);
    },
    /** A pick into stone or dirt: a filtered knock with a little pitch. */
    mine(block = 0) {
      noise(0.09, 0.5, 900 + block * 120);
      tone(180 - block * 8, 70, 0.08, 'square', 0.08);
    },
    /** Setting a block down: a soft low thud, different for soft and hard blocks. */
    place(block = 0) {
      noise(0.07, 0.32, 500 + block * 60);
      tone(120, 60, 0.1, 'triangle', 0.16);
    },
    /** A crystal: two bright notes that ring. */
    gem() {
      tone(880, 880, 0.16, 'sine', 0.22);
      tone(1320, 1320, 0.3, 'sine', 0.16, 0.07);
      tone(1760, 1760, 0.42, 'triangle', 0.08, 0.14);
    },
    /** The rim giving way: a low grind with a scatter of clicks. */
    crack() {
      noise(0.16, 0.22, 420);
      tone(90, 55, 0.2, 'sawtooth', 0.05);
    },
    /** A block falling into the void: a long descending sweep and a whisper of noise. */
    drop() {
      tone(420, 90, 0.55, 'triangle', 0.09);
      noise(0.35, 0.18, 700);
    },
    /** The player falling: a longer, sadder slide all the way down. */
    fall() {
      tone(330, 42, 1.35, 'sine', 0.24);
      tone(220, 30, 1.6, 'triangle', 0.12, 0.05);
      noise(1.1, 0.2, 300);
    },
    /** All six gems: a small rising arpeggio. */
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.34, 'sine', 0.16, i * 0.11));
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A user gesture: open the context now so the first real sound is not late. */
    unlock() {
      open();
    },
  };
}
