/* Emberfall: original sound effects, made live with the Web Audio API (no sound files). */
'use strict';

const Sfx = (() => {
  let ctx = null;
  let muted = false;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One note with a soft attack and a decay.
  function note(c, freq, at, dur, { type = 'sine', vol = 0.18, slideTo = null } = {}) {
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // A bell: a base tone plus quieter overtones.
  function bell(c, freq, at, dur = 0.9, vol = 0.14) {
    note(c, freq, at, dur, { vol });
    note(c, freq * 2.01, at, dur * 0.6, { vol: vol * 0.35 });
    note(c, freq * 3.02, at, dur * 0.35, { vol: vol * 0.15 });
  }

  function noise(c, at, dur, vol = 0.08, from = 2000, to = 300) {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    const t = c.currentTime + at;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  const S = {
    tap(c) { note(c, 660, 0, 0.06, { type: 'triangle', vol: 0.06 }); },
    open(c) { noise(c, 0, 0.25, 0.05, 600, 2400); },
    set(c) { // clink of steel
      note(c, 1320, 0, 0.12, { type: 'triangle', vol: 0.1 });
      note(c, 1980, 0.04, 0.2, { type: 'sine', vol: 0.08 });
    },
    coin(c) {
      note(c, 988, 0, 0.08, { type: 'square', vol: 0.05 });
      note(c, 1319, 0.07, 0.25, { type: 'square', vol: 0.05 });
    },
    pr(c) { [523, 659, 784, 1047].forEach((f, i) => bell(c, f, i * 0.07, 0.6, 0.1)); },
    finish(c) { // drum hits then a horn call
      noise(c, 0, 0.18, 0.12, 300, 80);
      noise(c, 0.22, 0.18, 0.12, 300, 80);
      [392, 523, 659, 784].forEach((f, i) => note(c, f, 0.45 + i * 0.12, 0.5, { type: 'sawtooth', vol: 0.05 }));
      note(c, 784, 0.95, 0.9, { type: 'sawtooth', vol: 0.06 });
      bell(c, 1568, 0.95, 1.2, 0.06);
    },
    level(c) { // rising shimmer and a big bell
      noise(c, 0, 0.8, 0.05, 400, 6000);
      [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => note(c, f, i * 0.07, 0.4, { type: 'triangle', vol: 0.08 }));
      bell(c, 523, 0.55, 1.6, 0.16);
      bell(c, 784, 0.55, 1.6, 0.1);
    },
    rank(c) { // two horns and a gong
      note(c, 196, 0, 0.6, { type: 'sawtooth', vol: 0.07 });
      note(c, 294, 0.3, 0.6, { type: 'sawtooth', vol: 0.07 });
      note(c, 392, 0.6, 1.2, { type: 'sawtooth', vol: 0.08 });
      bell(c, 98, 0.6, 2.2, 0.2);
    },
    achieve(c) { [784, 988, 1175].forEach((f, i) => bell(c, f, i * 0.09, 0.7, 0.08)); },
    rest(c) { bell(c, 880, 0, 0.5, 0.12); bell(c, 880, 0.3, 0.7, 0.12); },
    error(c) { note(c, 180, 0, 0.25, { type: 'square', vol: 0.05, slideTo: 120 }); },
    sage(c) { [523, 784].forEach((f, i) => note(c, f, i * 0.1, 0.5, { type: 'sine', vol: 0.06 })); },
  };

  return {
    play(name) {
      if (muted) return;
      const c = ac();
      if (!c || !S[name]) return;
      try { S[name](c); } catch (e) { /* sound is optional */ }
    },
    unlock() { if (!muted) ac(); },
    setMuted(m) { muted = !!m; },
    isMuted: () => muted,
  };
})();
