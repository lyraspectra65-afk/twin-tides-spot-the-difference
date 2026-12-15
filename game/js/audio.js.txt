// Twin Tides — tiny synthesized sound effects (WebAudio, no audio files).
// Everything is generated from oscillators, so the game stays fully offline.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.16, type = 'sine', gain = 0.16, slide = 0 } = {}) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sound = {
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    if (!muted) this.click();
    return muted;
  },
  unlock() { ensure(); },
  click() { tone(660, { dur: 0.07, type: 'triangle', gain: 0.08 }); },
  found(combo = 1) {
    const base = 523 * Math.pow(1.059, Math.min(combo - 1, 7));
    tone(base, { dur: 0.14, type: 'triangle', gain: 0.18 });
    tone(base * 1.335, { at: 0.07, dur: 0.16, type: 'triangle', gain: 0.18 });
    tone(base * 2, { at: 0.14, dur: 0.22, type: 'sine', gain: 0.14 });
  },
  wrong() {
    tone(196, { dur: 0.2, type: 'sawtooth', gain: 0.07, slide: -70 });
    tone(147, { at: 0.05, dur: 0.24, type: 'sawtooth', gain: 0.06, slide: -50 });
  },
  hint() {
    tone(880, { dur: 0.12, type: 'sine', gain: 0.12 });
    tone(1175, { at: 0.1, dur: 0.18, type: 'sine', gain: 0.12 });
  },
  tick() { tone(1046, { dur: 0.05, type: 'square', gain: 0.035 }); },
  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, { at: i * 0.11, dur: 0.26, type: 'triangle', gain: 0.17 }));
    tone(1318, { at: 0.46, dur: 0.4, type: 'sine', gain: 0.15 });
  },
  gameOver() {
    [392, 330, 262].forEach((f, i) => tone(f, { at: i * 0.17, dur: 0.3, type: 'triangle', gain: 0.15 }));
  },
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, { at: i * 0.13, dur: 0.3, type: 'triangle', gain: 0.17 }));
  },
};
