// Starfall Harvest — synthesized sound. One clear job: every effect and
// jingle is built from raw WebAudio oscillators, no audio files, no network.
const AudioSys = {
  ctx: null,
  master: null,
  muted: false,
  drone: null,

  // Lazily create the context on the first user gesture (autoplay policy).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startDrone();
      return true;
    } catch (e) {
      return false;
    }
  },

  // A quiet two-oscillator night hum under everything.
  startDrone() {
    try {
      const g = this.ctx.createGain();
      g.gain.value = 0.035;
      g.connect(this.master);
      const o1 = this.ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 55;
      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 82.4;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.4;
      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      o1.start();
      o2.start();
      this.drone = { o1, o2, g };
    } catch (e) { /* drone is optional */ }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  // One short oscillator blip with an exponential decay envelope.
  blip(freqA, freqB, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freqA, t0);
      if (freqB !== freqA) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* sound is best-effort */ }
  },

  // A filtered noise burst (explosions, hits).
  noise(dur, vol, cutoff) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
    } catch (e) { /* sound is best-effort */ }
  },

  // Pickup chime: pitch climbs with the combo chain.
  pickup(combo) {
    const step = Math.min(combo, 16);
    const base = 520 * Math.pow(1.059463, step);
    this.blip(base, base, 0.12, 'sine', 0.22);
    this.blip(base * 1.5, base * 1.5, 0.16, 'sine', 0.14, 0.05);
  },

  shoot() {
    this.blip(880, 220, 0.09, 'square', 0.08);
  },

  wispPop() {
    this.noise(0.18, 0.25, 1800);
    this.blip(320, 60, 0.2, 'sawtooth', 0.16);
  },

  playerHit() {
    this.noise(0.4, 0.4, 900);
    this.blip(220, 40, 0.45, 'sawtooth', 0.3);
  },

  powerup() {
    this.blip(660, 660, 0.1, 'triangle', 0.2);
    this.blip(880, 880, 0.1, 'triangle', 0.2, 0.09);
    this.blip(1320, 1320, 0.18, 'triangle', 0.2, 0.18);
  },

  waveFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.blip(n, n, 0.22, 'triangle', 0.18, i * 0.09));
  },

  bossRoar() {
    this.blip(110, 55, 0.7, 'sawtooth', 0.3);
    this.noise(0.6, 0.25, 500);
  },

  gameOver() {
    const notes = [392, 311.13, 261.63, 196];
    notes.forEach((n, i) => this.blip(n, n * 0.98, 0.5, 'triangle', 0.2, i * 0.28));
  },

  extraLife() {
    const notes = [784, 988, 1175, 1568];
    notes.forEach((n, i) => this.blip(n, n, 0.14, 'sine', 0.18, i * 0.07));
  },
};
