// Tiny Web Audio synth. No mute button: the phone's own volume and silent switch decide.

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

export function createAudio(AudioContextClass) {
  let ctx = null;

  function tone(freq, start, dur, type = 'triangle', gain = 0.18) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(ctx.destination);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  const note = (base, step) => base * Math.pow(2, PENTA[step % PENTA.length] / 12);

  const SOUNDS = {
    place(t) {
      tone(180, t, 0.09, 'sine', 0.22);
      tone(90, t, 0.12, 'sine', 0.12);
    },
    clear(t, n = 1) {
      for (let i = 0; i < 3 + n; i++) tone(note(392, i), t + i * 0.05, 0.18);
    },
    herd(t) {
      for (let i = 0; i < 6; i++) tone(note(523, i), t + i * 0.06, 0.22, 'square', 0.08);
      tone(130, t, 0.5, 'sawtooth', 0.05);
    },
    perfect(t) {
      for (let i = 0; i < 8; i++) tone(note(523, i), t + i * 0.05, 0.3);
    },
    season(t) {
      [262, 330, 392].forEach(f => tone(f, t, 0.8, 'sine', 0.1));
    },
    over(t) {
      for (let i = 0; i < 4; i++) tone(note(392, 4 - i), t + i * 0.12, 0.25, 'sine', 0.15);
    },
  };

  return {
    unlock() {
      if (!ctx) {
        const AC = AudioContextClass || globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      // iOS reports 'interrupted' after a call or backgrounding; anything not running gets resumed.
      if (ctx.state !== 'running') ctx.resume?.().catch?.(() => {});
    },
    play(name, arg) {
      if (!ctx || ctx.state !== 'running' || !SOUNDS[name]) return;
      SOUNDS[name](ctx.currentTime + 0.01, arg);
    },
  };
}
