// Sound without files: a few WebAudio synth blips — a kick thump, the
// referee's whistle, a skill-move chirp and a crowd roar on a goal. Everything
// is guarded: no AudioContext, no sound, no crash (headless screenshots).
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(amp).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  function noise(dur, gain) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const length = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      source.connect(amp).connect(ctx.destination);
      source.start();
    } catch {
      // See above.
    }
  }

  return {
    /** Unlock audio on a real user gesture; screenshots never call this. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    play(kind) {
      if (kind === 'kick') tone(140, 0.09, 'sine', 0.25, 60);
      else if (kind === 'skill') tone(880, 0.12, 'triangle', 0.12, 1320);
      else if (kind === 'save') { tone(220, 0.15, 'sine', 0.2, 110); noise(0.4, 0.08); }
      else if (kind === 'whistle') { tone(2350, 0.25, 'square', 0.06); setTimeout(() => tone(2350, 0.4, 'square', 0.06), 300); }
      else if (kind === 'goal') { noise(1.6, 0.22); tone(523, 0.5, 'triangle', 0.1, 784); }
    },
  };
}
