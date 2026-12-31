/** Procedural audio — every sound is synthesised at runtime with the Web
 *  Audio API. No sampled/recorded audio is shipped, so everything here is
 *  original by construction. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private started = false;

  // continuous engine
  private engOsc?: OscillatorNode;
  private engOsc2?: OscillatorNode;
  private engGain?: GainNode;
  private engFilter?: BiquadFilterNode;

  // ambience (sea / wind / rain)
  private seaGain?: GainNode;
  private rainGain?: GainNode;
  private noiseSrc?: AudioBufferSourceNode;

  // siren
  private sirenOsc?: OscillatorNode;
  private sirenGain?: GainNode;
  private sirenLfo?: OscillatorNode;

  muted = false;

  init() {
    if (this.started) return;
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch { this.ctx = null; return; }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);
    this.started = true;
    this.buildAmbience();
  }

  resume() { this.ctx?.resume?.(); }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.now, 0.1);
  }

  private get now() { return this.ctx?.currentTime ?? 0; }

  private makeNoiseBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private buildAmbience() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer();
    noise.loop = true;
    this.noiseSrc = noise;

    // sea: low-passed noise, gentle swell
    const seaFilter = ctx.createBiquadFilter();
    seaFilter.type = "lowpass"; seaFilter.frequency.value = 480;
    this.seaGain = ctx.createGain(); this.seaGain.gain.value = 0.0;
    noise.connect(seaFilter).connect(this.seaGain).connect(this.master);

    // rain: high-passed noise
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "highpass"; rainFilter.frequency.value = 1800;
    this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0.0;
    noise.connect(rainFilter).connect(this.rainGain).connect(this.master);

    noise.start();

    // slow swell LFO on sea
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(this.seaGain.gain); lfo.start();
  }

  setSea(v: number) { this.seaGain?.gain.setTargetAtTime(0.06 + v * 0.12, this.now, 0.4); }
  setRain(on: boolean) { this.rainGain?.gain.setTargetAtTime(on ? 0.14 : 0, this.now, 0.6); }

  // ---------------- engine ----------------
  startEngine() {
    if (!this.ctx || this.engOsc) return;
    const ctx = this.ctx;
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = "lowpass"; this.engFilter.frequency.value = 700;
    this.engOsc = ctx.createOscillator(); this.engOsc.type = "sawtooth"; this.engOsc.frequency.value = 60;
    this.engOsc2 = ctx.createOscillator(); this.engOsc2.type = "square"; this.engOsc2.frequency.value = 40;
    this.engOsc.connect(this.engFilter);
    this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(this.master);
    this.engOsc.start(); this.engOsc2.start();
    this.engGain.gain.setTargetAtTime(0.14, this.now, 0.2);
  }
  updateEngine(rpm01: number, load: number) {
    if (!this.engOsc) return;
    const base = 55 + rpm01 * 230;
    this.engOsc.frequency.setTargetAtTime(base, this.now, 0.05);
    this.engOsc2!.frequency.setTargetAtTime(base * 0.5, this.now, 0.05);
    this.engFilter!.frequency.setTargetAtTime(500 + rpm01 * 2600, this.now, 0.05);
    this.engGain!.gain.setTargetAtTime(0.1 + load * 0.12, this.now, 0.1);
  }
  stopEngine() {
    if (!this.engOsc) return;
    this.engGain?.gain.setTargetAtTime(0, this.now, 0.15);
    const o = this.engOsc, o2 = this.engOsc2;
    setTimeout(() => { try { o?.stop(); o2?.stop(); } catch { /* */ } }, 300);
    this.engOsc = undefined; this.engOsc2 = undefined;
  }

  // ---------------- one-shots ----------------
  private blip(freq: number, dur: number, type: OscillatorType, vol = 0.3) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.now);
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(this.now + dur);
  }
  ui() { this.blip(660, 0.08, "triangle", 0.18); }
  uiBack() { this.blip(330, 0.09, "triangle", 0.16); }
  pickup() { this.blip(880, 0.1, "square", 0.22); setTimeout(() => this.blip(1320, 0.12, "square", 0.2), 80); }
  success() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, "triangle", 0.22), i * 110)); }
  fail() { [392, 311, 233].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, "sawtooth", 0.2), i * 140)); }

  crash(power: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.makeNoiseBuffer();
    const g = ctx.createGain(); const f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 400 + power * 1200;
    g.gain.setValueAtTime(Math.min(0.5, 0.12 + power * 0.4), this.now);
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + 0.35);
    src.connect(f).connect(g).connect(this.master); src.start(); src.stop(this.now + 0.4);
  }
  step() { this.blip(140 + Math.random() * 40, 0.05, "sine", 0.06); }
  skid() {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.makeNoiseBuffer();
    const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1200;
    const g = this.ctx.createGain(); g.gain.value = 0.08;
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + 0.3);
    src.connect(f).connect(g).connect(this.master); src.start(); src.stop(this.now + 0.3);
  }

  // ---------------- siren ----------------
  setSiren(on: boolean) {
    if (!this.ctx) return;
    if (on && !this.sirenOsc) {
      const ctx = this.ctx;
      this.sirenGain = ctx.createGain(); this.sirenGain.gain.value = 0.0;
      this.sirenOsc = ctx.createOscillator(); this.sirenOsc.type = "sawtooth";
      this.sirenOsc.frequency.value = 680;
      this.sirenLfo = ctx.createOscillator(); this.sirenLfo.type = "sine"; this.sirenLfo.frequency.value = 1.1;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 220;
      this.sirenLfo.connect(lfoGain).connect(this.sirenOsc.frequency);
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 900; f.Q.value = 3;
      this.sirenOsc.connect(f).connect(this.sirenGain).connect(this.master);
      this.sirenOsc.start(); this.sirenLfo.start();
      this.sirenGain.gain.setTargetAtTime(0.07, this.now, 0.3);
    } else if (!on && this.sirenOsc) {
      this.sirenGain?.gain.setTargetAtTime(0, this.now, 0.25);
      const o = this.sirenOsc, l = this.sirenLfo;
      setTimeout(() => { try { o?.stop(); l?.stop(); } catch { /* */ } }, 400);
      this.sirenOsc = undefined; this.sirenLfo = undefined;
    }
  }
  setSirenDistance(d01: number) {
    this.sirenGain?.gain.setTargetAtTime(Math.max(0, 0.08 * (1 - d01)), this.now, 0.2);
  }
}
