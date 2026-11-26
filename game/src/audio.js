// Kestrel Bay Mail Run — procedural WebAudio: engine drone, wind rush,
// ring chime, touchdown thud. No audio files, everything synthesised.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineGain = null;
    this.windGain = null;
    this.osc1 = null;
    this.osc2 = null;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc1.frequency.value = 55;
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'sawtooth';
    this.osc2.frequency.value = 82;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.osc1.connect(filter); this.osc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.osc1.start(); this.osc2.start();
    // Wind: looped noise buffer, gain follows airspeed.
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain);
    this.windGain.connect(this.ctx.destination);
    noise.start();
  }
  update(throttle, speed01, running) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const eg = running ? 0.05 + throttle * 0.09 : 0;
    this.engineGain.gain.setTargetAtTime(eg, t, 0.1);
    this.osc1.frequency.setTargetAtTime(48 + throttle * 70, t, 0.1);
    this.osc2.frequency.setTargetAtTime(72 + throttle * 105, t, 0.1);
    this.windGain.gain.setTargetAtTime(running ? speed01 * 0.06 : 0, t, 0.15);
  }
  blip(freq, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  ring() { this.blip(880, 0.5, 'sine', 0.22); this.blip(1318, 0.6, 'sine', 0.16, 0.08); }
  land() { this.blip(70, 0.35, 'sine', 0.3); this.blip(140, 0.2, 'triangle', 0.15, 0.02); }
  crash() { this.blip(55, 0.8, 'sawtooth', 0.25); this.blip(38, 1.0, 'sine', 0.3, 0.05); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.5, 'triangle', 0.18, i * 0.13)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
