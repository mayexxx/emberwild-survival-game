// Programmatic sound effects with WebAudio: no audio files, no network. The
// context is created on the first user gesture, so the page stays silent until
// the player clicks Start.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (ctx || muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    let node = src;
    if (lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      src.connect(filter);
      node = filter;
    }
    node.connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return {
    ensure,
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.18, 70);
    },
    chopWood() {
      noise(0.12, 0.3, 1400);
      tone(220, 0.06, 'square', 0.06, 160);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.12, 990);
    },
    eat() {
      tone(300, 0.07, 'triangle', 0.12, 180);
      tone(240, 0.08, 'triangle', 0.1, 150);
    },
    hurt() {
      tone(110, 0.25, 'sawtooth', 0.2, 55);
      noise(0.15, 0.2, 500);
    },
    wolfHit() {
      tone(180, 0.12, 'sawtooth', 0.16, 90);
    },
    howl() {
      tone(520, 0.9, 'sine', 0.07, 780);
      tone(780, 0.7, 'sine', 0.04, 620);
    },
    build() {
      tone(180, 0.1, 'triangle', 0.16, 120);
      noise(0.08, 0.18, 1200);
      tone(320, 0.12, 'triangle', 0.1, 240);
    },
    cook() {
      tone(440, 0.1, 'sine', 0.1, 660);
      tone(660, 0.14, 'sine', 0.1, 880);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 140);
      });
    },
    startCrackle() {
      if (crackleTimer || !ctx) return;
      crackleTimer = setInterval(() => {
        if (!muted && Math.random() < 0.5) noise(0.03, 0.05, 2400);
      }, 260);
    },
  };
}
