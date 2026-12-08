// Sunset Strikers — every sound is synthesized with WebAudio, no audio files.
// One job: whistle, kick, bounce, click and the crowd's goal cheer.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Browsers only allow audio after a gesture; call from any key or click.
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freqA, freqB, seconds, type, volume) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, freqA, freqB) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqA, t0);
    filter.frequency.exponentialRampToValueAtTime(freqB, t0 + seconds);
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  // A boot meeting the ball: low thump, harder when the kick is harder.
  kick(power) {
    const p = Math.min(1, Math.max(0.2, power));
    this.tone(150, 55, 0.09, 'sine', 0.25 + 0.3 * p);
    this.noise(0.05, 0.12 * p, 900, 300);
  }

  bounce() {
    this.tone(110, 70, 0.06, 'sine', 0.12);
  }

  click() {
    this.tone(660, 520, 0.05, 'square', 0.08);
  }

  // A referee's whistle: `times` short blasts.
  whistle(times) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < times; i++) {
      const at = this.ctx.currentTime + i * 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      lfo.type = 'sine';
      lfo.frequency.value = 28;
      lfoGain.gain.value = 90;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.11, at + 0.02);
      gain.gain.setValueAtTime(0.11, at + 0.2);
      gain.gain.linearRampToValueAtTime(0.0001, at + 0.26);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(at);
      osc.stop(at + 0.3);
      lfo.start(at);
      lfo.stop(at + 0.3);
    }
  }

  // The crowd erupts: a swell of noise that rises and falls.
  cheer() {
    this.noise(1.8, 0.5, 500, 2400);
    this.noise(1.2, 0.3, 900, 3200);
  }
}
