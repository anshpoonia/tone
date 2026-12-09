// Machine listening: turns the mic (and our own output) into musical features.
import { findKey, clamp, smoothstep } from './theory.js';

const FFT_SIZE = 4096;
const ema = (dt, tau) => 1 - Math.exp(-dt / Math.max(1e-4, tau));

export class Listener {
  constructor(ctx, inputNode, outputNode) {
    this.ctx = ctx;
    this.sr = ctx.sampleRate;
    this.inA = ctx.createAnalyser();
    this.outA = ctx.createAnalyser();
    for (const a of [this.inA, this.outA]) {
      a.fftSize = FFT_SIZE;
      a.smoothingTimeConstant = 0.15;
      a.minDecibels = -120;
      a.maxDecibels = 0;
    }
    inputNode.connect(this.inA);
    outputNode.connect(this.outA);

    const n = (this.n = FFT_SIZE / 2);
    this.binHz = this.sr / FFT_SIZE;
    this.inDb = new Float32Array(n);
    this.outDb = new Float32Array(n);
    this.inMag = new Float32Array(n);
    this.outMag = new Float32Array(n);
    this.clean = new Float32Array(n);
    this.logPrev = new Float32Array(n);
    this.mixDb = new Float32Array(n);

    // 128 log-spaced bands, 30 Hz .. 16 kHz, for visuals.
    this.VB = 128;
    this.vis = new Float32Array(this.VB);
    this.visEdges = new Uint16Array(this.VB + 1);
    for (let i = 0; i <= this.VB; i++) {
      const f = 30 * Math.pow(16000 / 30, i / this.VB);
      this.visEdges[i] = Math.min(n - 1, Math.max(1, Math.round(f / this.binHz)));
    }

    this.beta = 0; // estimated self-leakage (output -> mic)
    this.f = {
      db: -120, floor: null, level: 0, outLevel: 0,
      centroid: 0, brightness: 0, flatness: 0,
      flux: 0, fluxMean: 0, fluxVar: 0, onset: 0, onsetRate: 0, lastOnset: 0, onsetPulse: false,
      speech: 0, modDepth: 0, bandRatio: 0,
      chroma: new Float32Array(12), chromaLong: new Float32Array(12),
      key: null, peaks: [], bass: 0, mid: 0, high: 0, energy: 0,
      hum50: 0, hum60: 0, beta: 0,
    };
    this._envFast = -120; this._envSlow = -120; this._modE = 0;
    this._keyTimer = 0;
    this._chromaFrame = new Float32Array(12);
    this.time = 0;
  }

  bin(hz) { return Math.max(1, Math.min(this.n - 2, Math.round(hz / this.binHz))); }

  update(dt) {
    const f = this.f, n = this.n;
    this.time += dt;
    this.inA.getFloatFrequencyData(this.inDb);
    this.outA.getFloatFrequencyData(this.outDb);
    const inMag = this.inMag, outMag = this.outMag, clean = this.clean;
    for (let k = 0; k < n; k++) {
      const a = this.inDb[k], b = this.outDb[k];
      inMag[k] = a > -150 ? Math.pow(10, a / 20) : 0;
      outMag[k] = b > -150 ? Math.pow(10, b / 20) : 0;
      this.mixDb[k] = Math.max(a > -150 ? a : -150, b > -150 ? b : -150);
    }

    // --- Self-subtraction: least-squares estimate of how much of our output the mic hears.
    const kLo = this.bin(150), kHi = this.bin(6000);
    let num = 0, den = 0;
    for (let k = kLo; k < kHi; k++) { num += inMag[k] * outMag[k]; den += outMag[k] * outMag[k]; }
    if (den > 1e-8) {
      const raw = clamp(num / den, 0, 4);
      // fall fast, rise slowly: biased towards "it's the room, not me"
      this.beta += (raw - this.beta) * (raw < this.beta ? ema(dt, 0.4) : ema(dt, 6));
    }
    f.beta = this.beta;
    for (let k = 0; k < n; k++) clean[k] = Math.max(0, inMag[k] - 1.3 * this.beta * outMag[k]);

    // --- Loudness, centroid, flatness, speech band
    const k60 = this.bin(60), k12k = this.bin(12000), k100 = this.bin(100), k8k = this.bin(8000);
    const ks0 = this.bin(300), ks1 = this.bin(3400);
    let E = 0, Es = 0, cNum = 0, cDen = 0, logSum = 0, linSum = 0, cnt = 0, Eo = 0;
    for (let k = k60; k < k12k; k++) {
      const m = clean[k], p = m * m;
      E += p; cNum += k * this.binHz * m; cDen += m;
      if (k >= ks0 && k < ks1) Es += p;
      if (k >= k100 && k < k8k) { logSum += Math.log(m + 1e-9); linSum += m; cnt++; }
      Eo += outMag[k] * outMag[k];
    }
    const db = 10 * Math.log10(E + 1e-12);
    f.db = db;
    f.outLevel = clamp((10 * Math.log10(Eo + 1e-12) + 70) / 60);
    if (f.floor === null) f.floor = db;
    if (db < f.floor) f.floor += (db - f.floor) * ema(dt, 0.3);
    else f.floor += Math.min(db - f.floor, 0.6 * dt); // minimum statistics: creep up 0.6 dB/s
    const lvlTarget = smoothstep(f.floor + 3, f.floor + 32, db);
    f.level += (lvlTarget - f.level) * ema(dt, lvlTarget > f.level ? 0.08 : 0.6);
    if (cDen > 1e-9) {
      const c = cNum / cDen;
      f.centroid += (c - f.centroid) * ema(dt, 0.5);
    }
    f.brightness = clamp(Math.log2(Math.max(1, f.centroid) / 250) / Math.log2(5000 / 250));
    const flat = cnt ? Math.exp(logSum / cnt) / (linSum / cnt + 1e-12) : 0;
    f.flatness += (flat - f.flatness) * ema(dt, 0.4);

    // --- Speechiness: syllable-rate (2–8 Hz) modulation of the speech-band envelope
    const sdb = 10 * Math.log10(Es + 1e-12);
    this._envFast += (sdb - this._envFast) * ema(dt, 0.03);
    this._envSlow += (sdb - this._envSlow) * ema(dt, 0.25);
    const bp = this._envFast - this._envSlow;
    this._modE += (bp * bp - this._modE) * ema(dt, 1.0);
    f.modDepth = Math.sqrt(this._modE);
    f.bandRatio += ((E > 0 ? Es / E : 0) - f.bandRatio) * ema(dt, 0.3);
    const sp = smoothstep(2.0, 6.5, f.modDepth) * smoothstep(0.3, 0.65, f.bandRatio)
      * smoothstep(f.floor + 4, f.floor + 14, db) * (1 - smoothstep(0.35, 0.65, f.flatness));
    f.speech += (sp - f.speech) * ema(dt, sp > f.speech ? 0.35 : 1.8);

    // --- Spectral flux -> onsets (adaptive threshold)
    let flux = 0;
    for (let k = k60; k < k12k; k++) {
      const L = Math.log1p(clean[k] * 2000);
      const d = L - this.logPrev[k];
      if (d > 0) flux += d;
      this.logPrev[k] = L;
    }
    flux /= (k12k - k60);
    f.flux = flux;
    const sd = Math.sqrt(Math.max(1e-9, f.fluxVar));
    f.onsetPulse = false;
    if (flux > f.fluxMean + 2.6 * sd && flux > 0.02 && this.time - f.lastOnset > 0.12 && f.level > 0.08) {
      const strength = clamp((flux - f.fluxMean) / (sd * 8 + 1e-6));
      f.onset = Math.max(f.onset, 0.35 + 0.65 * strength);
      f.lastOnset = this.time;
      f.onsetPulse = strength;
      f.onsetRate += 1 * 0.25; // impulse into rate estimator
    }
    f.onsetRate *= Math.exp(-dt / 4);
    f.onset *= Math.exp(-dt / 0.25);
    f.fluxMean += (flux - f.fluxMean) * ema(dt, 0.6);
    f.fluxVar += ((flux - f.fluxMean) ** 2 - f.fluxVar) * ema(dt, 0.6);

    // --- Chroma via peak picking with parabolic interpolation
    const cf = this._chromaFrame; cf.fill(0);
    const kc0 = this.bin(110), kc1 = this.bin(2500);
    let csum = 0;
    for (let k = kc0; k < kc1; k++) {
      const m = clean[k];
      if (m <= clean[k - 1] || m < clean[k + 1]) continue;
      let loc = 0;
      for (let j = -5; j <= 5; j++) loc += clean[k + j];
      if (m < 2.2 * (loc / 11)) continue;
      const a = Math.log(clean[k - 1] + 1e-12), b = Math.log(m + 1e-12), c = Math.log(clean[k + 1] + 1e-12);
      const den2 = a - 2 * b + c;
      const p = den2 !== 0 ? clamp(0.5 * (a - c) / den2, -0.5, 0.5) : 0;
      const hz = (k + p) * this.binHz;
      const midi = 69 + 12 * Math.log2(hz / 440);
      const r = Math.round(midi), dev = Math.abs(midi - r);
      const w = m * (1 - dev);
      cf[((r % 12) + 12) % 12] += w; csum += w;
    }
    const gate = f.level;
    for (let i = 0; i < 12; i++) {
      const v = csum > 0 ? cf[i] / csum : 0;
      f.chroma[i] += (v - f.chroma[i]) * ema(dt, 1.5) * (0.2 + gate);
      f.chromaLong[i] += (v - f.chromaLong[i]) * ema(dt, 25) * gate;
    }
    this._keyTimer += dt;
    if (this._keyTimer > 0.5) {
      this._keyTimer = 0;
      let s = 0; for (let i = 0; i < 12; i++) s += f.chromaLong[i];
      f.key = s > 0.05 ? findKey(f.chromaLong) : null;
      // Mains hum (room electricity) relative to neighbouring bins
      const hum = (hz) => {
        const k = this.bin(hz); let nb = 0;
        for (let j = 4; j <= 9; j++) nb += inMag[k - j] + inMag[k + j];
        return 20 * Math.log10((inMag[k] + 1e-9) / (nb / 12 + 1e-9));
      };
      f.hum50 = hum(50); f.hum60 = hum(60);
    }

    // --- Visual spectrum (everything audible: room + us), 128 log bands
    const V = this.vis, edges = this.visEdges;
    let bass = 0, mid = 0, high = 0, tot = 0;
    for (let i = 0; i < this.VB; i++) {
      let mx = -150;
      for (let k = edges[i]; k <= edges[i + 1]; k++) if (this.mixDb[k] > mx) mx = this.mixDb[k];
      const v = clamp((mx + 95) / 70);
      V[i] += (v - V[i]) * (v > V[i] ? 0.6 : ema(dt, 0.18));
      if (i < 24) bass += V[i]; else if (i < 80) mid += V[i]; else high += V[i];
      tot += V[i];
    }
    f.bass = bass / 24; f.mid = mid / 56; f.high = high / 48; f.energy = tot / this.VB;

    // --- Dominant peaks of everything audible (for the Chladni plate)
    const peaks = [];
    const kp0 = this.bin(45), kp1 = this.bin(4000);
    for (let k = kp0; k < kp1; k++) {
      const d = this.mixDb[k];
      if (d < -80 || d <= this.mixDb[k - 1] || d < this.mixDb[k + 1]) continue;
      const a = this.mixDb[k - 1], c = this.mixDb[k + 1];
      const den2 = a - 2 * d + c;
      const p = den2 !== 0 ? clamp(0.5 * (a - c) / den2, -0.5, 0.5) : 0;
      peaks.push({ hz: (k + p) * this.binHz, a: clamp((d + 85) / 60) });
    }
    peaks.sort((x, y) => y.a - x.a);
    f.peaks = peaks.slice(0, 5);
    return f;
  }
}
