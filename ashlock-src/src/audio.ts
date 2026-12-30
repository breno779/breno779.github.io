// Ashlock — 100% original procedural audio (WebAudio). No samples shipped.
// Original score "The Winter Term" + resonance SFX. All synthesised at runtime.

export class AudioEngine {
  ctx: AudioContext | null = null;
  musicGain!: GainNode;
  sfxGain!: GainNode;
  master!: GainNode;
  musicVol = 0.6;
  sfxVol = 0.8;
  started = false;
  private musicTimer = 0;
  private step = 0;
  private night = false;
  private intensity = 0; // 0 calm .. 1 combat

  init() {
    if (this.ctx) return;
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.master);
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setMusicVol(v: number) { this.musicVol = v; if (this.musicGain) this.musicGain.gain.value = v; }
  setSfxVol(v: number) { this.sfxVol = v; if (this.sfxGain) this.sfxGain.gain.value = v; }
  setNight(n: boolean) { this.night = n; }
  setIntensity(v: number) { this.intensity = Math.max(0, Math.min(1, v)); }

  private now() { return this.ctx!.currentTime; }

  // ---- low-level voice ----
  private tone(freq: number, dur: number, type: OscillatorType, gain: number, dest: GainNode, when = 0, detune = 0, slideTo = 0) {
    if (!this.ctx) return;
    const t0 = this.now() + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  private noise(dur: number, gain: number, dest: GainNode, when = 0, hp = 300, lp = 6000) {
    if (!this.ctx) return;
    const t0 = this.now() + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hpf = this.ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = hp;
    const lpf = this.ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = lp;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(hpf); hpf.connect(lpf); lpf.connect(g); g.connect(dest);
    src.start(t0);
  }

  // ---- SFX ----
  cast(note: number) {
    // note 0..3 -> distinct timbre
    const base = [523.25, 329.63, 392.0, 440.0][note] || 440; // C5, E4, G4, A4
    const types: OscillatorType[] = ['triangle', 'sawtooth', 'square', 'sine'];
    this.tone(base, 0.28, types[note] || 'sine', 0.22, this.sfxGain, 0, 0, base * 1.6);
    this.tone(base * 2, 0.16, 'sine', 0.1, this.sfxGain, 0.01);
  }
  impact(note: number) {
    const base = [700, 440, 520, 600][note] || 500;
    this.tone(base, 0.12, 'triangle', 0.2, this.sfxGain, 0, 0, base * 0.5);
    this.noise(0.09, 0.16, this.sfxGain, 0, 800, 5000);
  }
  chord() {
    // bright resonant triad sweep
    [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.18, this.sfxGain, i * 0.015, 0, f * 1.01));
    this.tone(1046.5, 0.4, 'sine', 0.12, this.sfxGain, 0.05);
    this.noise(0.25, 0.1, this.sfxGain, 0, 1200, 9000);
  }
  hurt() {
    this.tone(180, 0.2, 'sawtooth', 0.22, this.sfxGain, 0, 0, 90);
    this.noise(0.14, 0.14, this.sfxGain, 0, 200, 2200);
  }
  enemyDie() {
    this.tone(300, 0.35, 'triangle', 0.18, this.sfxGain, 0, 0, 80);
    this.noise(0.3, 0.12, this.sfxGain, 0, 300, 3000);
  }
  dash() { this.noise(0.22, 0.14, this.sfxGain, 0, 500, 7000); this.tone(300, 0.2, 'sine', 0.1, this.sfxGain, 0, 0, 700); }
  pickup() { this.tone(660, 0.1, 'sine', 0.18, this.sfxGain); this.tone(990, 0.12, 'sine', 0.16, this.sfxGain, 0.08); }
  ui() { this.tone(520, 0.06, 'sine', 0.14, this.sfxGain); }
  brazier() { this.tone(140, 0.5, 'sine', 0.2, this.sfxGain, 0, 0, 220); this.noise(0.5, 0.1, this.sfxGain, 0, 400, 3000); }
  bell() { [523.25, 784, 1046].forEach((f, i) => this.tone(f, 1.6, 'sine', 0.16 - i * 0.03, this.musicGain, i * 0.02)); }
  footstep() { this.noise(0.05, 0.05, this.sfxGain, 0, 400, 1600); }

  // ---- adaptive score ----
  // D natural minor feel: D F A C ; arpeggio + pad, intensity adds a driving pulse at night/combat.
  private scaleCalm = [146.83, 174.61, 220.0, 261.63, 293.66]; // D3 F3 A3 C4 D4
  private bassPattern = [73.42, 73.42, 98.0, 87.31]; // D2 D2 G2 F2

  tickMusic(dt: number) {
    if (!this.ctx || !this.started) return;
    this.musicTimer += dt;
    const beat = 0.5 - this.intensity * 0.12; // faster when intense
    if (this.musicTimer >= beat) {
      this.musicTimer -= beat;
      const s = this.step;
      // bass every beat
      const bass = this.bassPattern[Math.floor(s / 2) % this.bassPattern.length];
      this.tone(bass, beat * 1.8, 'triangle', 0.12 + this.intensity * 0.05, this.musicGain, 0, 0, bass * 0.98);
      // pad chord on downbeats
      if (s % 4 === 0) {
        const root = this.bassPattern[(Math.floor(s / 4)) % this.bassPattern.length] * 2;
        [root, root * 1.2, root * 1.5].forEach(f => this.tone(f, beat * 3.5, 'sine', 0.05 + this.intensity * 0.02, this.musicGain));
      }
      // arpeggio sparkle — denser at night/combat
      const density = this.night ? 2 : 1;
      for (let k = 0; k < density; k++) {
        if (Math.random() < 0.55 + this.intensity * 0.3) {
          const n = this.scaleCalm[(s + k * 2) % this.scaleCalm.length] * 2;
          this.tone(n, beat * 0.9, 'sine', 0.045 + this.intensity * 0.03, this.musicGain, k * beat * 0.5);
        }
      }
      // combat shimmer
      if (this.intensity > 0.4 && s % 2 === 0) this.noise(0.08, 0.02 * this.intensity, this.musicGain, 0, 3000, 12000);
      this.step = (s + 1) % 64;
    }
  }
  startMusic() { this.started = true; }
  stopMusic() { this.started = false; }
}

export const audio = new AudioEngine();
