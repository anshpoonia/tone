// The dream layer: PaulStretch (Nasca Paul, 2006) applied live to the room.
// Big window -> FFT -> keep magnitudes, randomise phases -> IFFT -> window -> overlap-add.
// Extras done in the spectral domain: octave drop (bin remap) and "tuning" toward the scale.
import { fft } from './fft.js';
import { clamp } from './theory.js';

export class Dream {
  constructor(e) {
    this.e = e;
    const sr = (this.sr = e.sr);
    this.N = sr > 50000 ? 65536 : 32768;
    this.hop = this.N / 2;
    this.len = Math.floor(sr * 45);
    this.ring = new Float32Array(this.len);
    this.blk = 2048;
    this.energy = new Float32Array(Math.ceil(this.len / this.blk)); // rms per block for skipping silence
    this.w = 0; // total samples written
    this.read = 0;
    this.win = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) this.win[i] = Math.sin((Math.PI * (i + 0.5)) / this.N);
    this.re = new Float64Array(this.N); this.im = new Float64Array(this.N);
    this.re2 = new Float64Array(this.N); this.im2 = new Float64Array(this.N);
    this.mag = new Float32Array(this.N / 2 + 1);
    this.mask = new Float32Array(this.N / 2 + 1).fill(1);
    this.stretch = 14; this.freeze = false; this.pitch = 0; this.tune = 0.6;
    this.pcs = [0, 2, 3, 5, 7, 8, 10];
    this.agc = 1; this.gateDb = -58;
    this.nextTime = 0;
    this.bus = e.bus(0.75, 0.15);
    this.hp = e.ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 55;
    this.lp = e.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 7000;
    this.hp.connect(this.lp).connect(this.bus.in);
    this.activity = 0; // how much "material" the dream currently has (for HUD/visuals)
    this.buildMask();
  }

  async attach(sourceNode) {
    const ctx = this.e.ctx;
    await ctx.audioWorklet.addModule('js/recorder-worklet.js');
    this.node = new AudioWorkletNode(ctx, 'roomtone-recorder', { numberOfOutputs: 1 });
    const silent = ctx.createGain(); silent.gain.value = 0;
    sourceNode.connect(this.node);
    this.node.connect(silent).connect(ctx.destination);
    this.node.port.onmessage = (ev) => this.push(ev.data);
  }

  push(chunk) {
    for (let i = 0; i < chunk.length; i++) {
      const idx = (this.w + i) % this.len;
      this.ring[idx] = chunk[i];
    }
    const b0 = Math.floor(this.w / this.blk), b1 = Math.floor((this.w + chunk.length) / this.blk);
    this.w += chunk.length;
    for (let b = b0; b < b1; b++) {
      let s = 0;
      for (let i = 0; i < this.blk; i++) { const v = this.ring[(b * this.blk + i) % this.len]; s += v * v; }
      this.energy[b % this.energy.length] = 10 * Math.log10(s / this.blk + 1e-12);
    }
  }

  setScale(pcs) {
    if (pcs.join() === this.pcs.join()) return;
    this.pcs = pcs.slice(); this.buildMask();
  }
  setTune(t) { if (Math.abs(t - this.tune) > 0.01) { this.tune = t; this.buildMask(); } }

  // Gaussian comb centred on every scale tone (in cents), blended by `tune`.
  buildMask() {
    const binHz = this.sr / this.N;
    for (let k = 0; k <= this.N / 2; k++) {
      const hz = k * binHz;
      if (hz < 30) { this.mask[k] = 0; continue; }
      const midi = 69 + 12 * Math.log2(hz / 440);
      let best = 99;
      for (const pc of this.pcs) {
        let d = (((midi - pc) % 12) + 12) % 12; if (d > 6) d -= 12;
        if (Math.abs(d) < best) best = Math.abs(d);
      }
      const g = Math.exp(-Math.pow((best * 100) / 28, 2));
      this.mask[k] = 1 - this.tune + this.tune * g * 2.2;
    }
  }

  blockDb(pos) { return this.energy[Math.floor(pos / this.blk) % this.energy.length]; }

  // Called often by the brain; schedules grains ~1.5 s ahead.
  update() {
    const now = this.e.now;
    if (this.nextTime < now) this.nextTime = now + 0.05;
    let guard = 0;
    while (this.nextTime < now + 1.5 && guard++ < 6) this.grain();
  }

  grain() {
    const N = this.N, sr = this.sr;
    const dur = this.hop / sr;
    if (this.w < N * 1.5) { this.nextTime += dur; return; }
    // keep the read head inside the recorded window
    if (this.w - this.read > this.len - N * 2 || this.read < this.w - this.len) this.read = this.w - this.len * 0.5;
    if (this.read > this.w - N) this.read = this.w - N;
    // fast-forward through silence so it always dreams about something that happened
    let skips = 0;
    while (!this.freeze && skips < 40 && this.blockDb(this.read + N / 2) < this.gateDb && this.read + N + this.hop < this.w) {
      this.read += this.hop / 2; skips++;
    }
    const loud = this.blockDb(this.read + N / 2) >= this.gateDb;
    this.activity += ((loud ? 1 : 0) - this.activity) * 0.3;

    const { re, im, re2, im2, mag, win, mask } = this;
    const start = Math.floor(this.read);
    for (let i = 0; i < N; i++) { re[i] = this.ring[(start + i) % this.len] * win[i]; im[i] = 0; }
    fft(re, im);
    const half = N / 2;
    for (let k = 0; k <= half; k++) mag[k] = Math.hypot(re[k], im[k]);
    const ratio = Math.pow(2, this.pitch / 12);
    for (const [R, I] of [[re, im], [re2, im2]]) {
      R[0] = 0; I[0] = 0; R[half] = 0; I[half] = 0;
      for (let k = 1; k < half; k++) {
        const src = Math.round(k / ratio);
        const m = (src < half ? mag[src] : 0) * mask[k];
        const ph = Math.random() * 2 * Math.PI;
        R[k] = m * Math.cos(ph); I[k] = m * Math.sin(ph);
        R[N - k] = R[k]; I[N - k] = -I[k];
      }
      fft(R, I, true);
    }
    // automatic gain: keep the dream audible even when the room is quiet
    let s = 0;
    for (let i = 0; i < N; i += 4) s += re[i] * re[i];
    const rms = Math.sqrt((s / (N / 4)) || 0) * 0.7071;
    const target = loud ? clamp(0.12 / (rms + 1e-5), 0, 60) : this.agc * 0.6;
    this.agc += (target - this.agc) * 0.35;
    const g = this.agc;

    const buf = this.e.ctx.createBuffer(2, N, sr);
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1);
    for (let i = 0; i < N; i++) { L[i] = re[i] * win[i] * g; Rr[i] = re2[i] * win[i] * g; }
    const src = this.e.ctx.createBufferSource();
    src.buffer = buf; src.connect(this.hp);
    src.start(this.nextTime);
    this.nextTime += dur;
    if (!this.freeze) this.read += this.hop / this.stretch;
  }
}
