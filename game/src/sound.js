// sound.js: synthesizes every cue with Web Audio. No files, no network. Silent until the first user gesture.

const CUES = {
  tick: [{ f: 1500, d: 0.035, type: 'square', v: 0.07 }],
  soft: [{ f: 520, d: 0.05, type: 'sine', v: 0.06 }],
  detent: [{ f: 900, d: 0.03, type: 'square', v: 0.07 }, { f: 420, d: 0.05, type: 'triangle', v: 0.06, at: 0.025 }],
  latch: [{ f: 700, d: 0.04, type: 'square', v: 0.08 }, { f: 160, d: 0.12, type: 'sine', v: 0.14, at: 0.04 }],
  pickup: [{ f: 520, d: 0.08, type: 'triangle', v: 0.1 }, { f: 780, d: 0.1, type: 'triangle', v: 0.1, at: 0.07 }],
  clunk: [{ f: 110, d: 0.16, type: 'sine', v: 0.2 }, { f: 330, d: 0.05, type: 'square', v: 0.05 }],
  sweep: [{ f: 300, d: 0.28, type: 'sawtooth', v: 0.035, to: 900 }],
  wind: [{ f: 240, d: 0.4, type: 'sawtooth', v: 0.04, to: 520 }, { f: 1300, d: 0.03, type: 'square', v: 0.05, at: 0.2 }],
  wrong: [{ f: 150, d: 0.2, type: 'sawtooth', v: 0.09, to: 90 }],
  knock: [{ f: 85, d: 0.18, type: 'sine', v: 0.28 }, { f: 85, d: 0.18, type: 'sine', v: 0.2, at: 0.16 }],
  bolt: [{ f: 70, d: 0.22, type: 'sine', v: 0.3 }, { f: 1100, d: 0.04, type: 'square', v: 0.07, at: 0.02 }, { f: 90, d: 0.2, type: 'sine', v: 0.22, at: 0.22 }],
  chime: [{ f: 659, d: 0.35, type: 'sine', v: 0.1 }, { f: 880, d: 0.4, type: 'sine', v: 0.1, at: 0.12 }, { f: 1175, d: 0.6, type: 'sine', v: 0.09, at: 0.26 }],
};

export function createSound() {
  let ctx = null;
  let muted = false;
  let unlocked = false; // browsers only allow audio after a user gesture; replays stay silent until one arrives
  const ensure = () => {
    if (ctx || !unlocked) return ctx;
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  };
  return {
    get muted() { return muted; },
    setMuted(m) { muted = m; },
    unlock() { unlocked = true; },
    play(name) {
      const c = muted ? null : ensure();
      const cue = CUES[name];
      if (!c || !cue) return;
      if (c.state === 'suspended') c.resume();
      const now = c.currentTime;
      for (const n of cue) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        const t0 = now + (n.at ?? 0);
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.f, t0);
        if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.d);
        gain.gain.setValueAtTime(n.v, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);
        osc.connect(gain).connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + n.d + 0.02);
      }
    },
  };
}
