// Synthesized sounds only (WebAudio, no audio files): a kick thump, whistles
// and a goal cheer. Everything is guarded so a missing or suspended
// AudioContext simply means silence, never a crash.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ac() {
    if (muted) return null;
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(f0, f1, dur, type, vol, delay = 0) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol, delay = 0) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + delay;
    const count = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, count, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < count; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / count);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t);
  }

  return {
    unlock() {
      ac();
    },
    setMuted(m) {
      muted = m;
    },
    kick(power = 1) {
      tone(150, 55, 0.09, 'sine', 0.5 * power);
      noiseBurst(0.05, 900, 0.2 * power);
    },
    // 'start': two blasts, 'goal': one short blast, 'full': three blasts.
    whistle(kind = 'start') {
      const blasts = kind === 'full' ? [0, 0.35, 0.7] : kind === 'goal' ? [0] : [0, 0.3];
      for (const d of blasts) tone(2100, 1900, 0.22, 'square', 0.1, d);
    },
    cheer() {
      noiseBurst(1.4, 750, 0.32);
      tone(520, 780, 0.5, 'triangle', 0.11, 0.05);
      tone(660, 990, 0.5, 'triangle', 0.09, 0.15);
    },
  };
}
