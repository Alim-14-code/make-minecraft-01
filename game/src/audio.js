// Every sound in RIMHOLD is made here, in the browser, from oscillators and a noise buffer: no
// audio files, nothing fetched. The context is created on the first real input, as browsers ask.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate * 0.5);
    noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume();
  }

  function tone({ type = 'square', from = 440, to = from, length = 0.12, volume = 0.25, delay = 0 }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + length);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  }

  function crunch({ length = 0.18, volume = 0.3, cutoff = 1200, delay = 0 }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.25), t0 + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + length + 0.02);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    dig(id) {
      tone({ type: 'square', from: 150 + (id % 5) * 35, to: 90, length: 0.075, volume: 0.16 });
      crunch({ length: 0.06, volume: 0.12, cutoff: 2600 });
    },
    place() {
      tone({ type: 'triangle', from: 210, to: 130, length: 0.09, volume: 0.2 });
      crunch({ length: 0.05, volume: 0.1, cutoff: 900 });
    },
    crack() {
      tone({ type: 'square', from: 340, to: 210, length: 0.05, volume: 0.08 });
    },
    crumble() {
      crunch({ length: 0.42, volume: 0.34, cutoff: 700 });
      tone({ type: 'sine', from: 90, to: 40, length: 0.35, volume: 0.18 });
    },
    gem() {
      [523, 659, 784, 1047].forEach((note, i) => tone({ type: 'sine', from: note, to: note, length: 0.16, volume: 0.2, delay: i * 0.07 }));
    },
    jump() {
      tone({ type: 'sine', from: 300, to: 470, length: 0.09, volume: 0.1 });
    },
    land() {
      crunch({ length: 0.07, volume: 0.12, cutoff: 500 });
    },
    fall() {
      tone({ type: 'sawtooth', from: 380, to: 55, length: 0.9, volume: 0.2 });
    },
    win() {
      [392, 523, 659, 784, 1047].forEach((note, i) => tone({ type: 'triangle', from: note, to: note, length: 0.3, volume: 0.22, delay: i * 0.12 }));
    },
    lose() {
      [330, 262, 196, 147].forEach((note, i) => tone({ type: 'sawtooth', from: note, to: note * 0.98, length: 0.34, volume: 0.16, delay: i * 0.16 }));
    },
    ui() {
      tone({ type: 'triangle', from: 660, to: 880, length: 0.07, volume: 0.14 });
    },
  };
}
