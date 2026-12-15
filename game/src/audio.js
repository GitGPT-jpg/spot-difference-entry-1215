// Tiny WebAudio synth: no audio files, everything is oscillators + envelopes.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.16, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  found(streak = 0) {
    const base = 523 * Math.pow(2, Math.min(streak, 8) / 12);
    tone(base, 0.16, { type: 'sine', gain: 0.18 });
    tone(base * 1.25, 0.2, { delay: 0.07, gain: 0.18 });
    tone(base * 1.5, 0.3, { delay: 0.14, gain: 0.16 });
  },
  wrong() { tone(196, 0.22, { type: 'sawtooth', gain: 0.07, slide: -70 }); },
  hint() {
    tone(880, 0.35, { gain: 0.1 });
    tone(1174, 0.4, { delay: 0.09, gain: 0.09 });
    tone(1568, 0.45, { delay: 0.18, gain: 0.07 });
  },
  tick() { tone(1046, 0.06, { type: 'square', gain: 0.045 }); },
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, 0.34, { delay: i * 0.13, type: 'triangle', gain: 0.17 }));
  },
  lose() {
    [392, 370, 349, 311].forEach((f, i) =>
      tone(f, 0.36, { delay: i * 0.17, type: 'triangle', gain: 0.14 }));
  },
  unlock() {
    tone(784, 0.18, { type: 'triangle', gain: 0.14 });
    tone(1046, 0.3, { delay: 0.1, type: 'triangle', gain: 0.14 });
  },
};
