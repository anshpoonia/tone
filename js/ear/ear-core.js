// The ear. Pure signal processing, no Web Audio, so it runs in a worklet or in a test.
// push(samples) → calls emit(frame) once per hop and emit(event) when something happens.

export const BANDS = 48;
export const HOP = 512;
const N = 2048, LO = 45, HI = 15000;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const db = (p) => 10 * Math.log10(p + 1e-12);

class FFT {
  constructor(n) {
    this.n = n; this.cos = new Float32Array(n / 2); this.sin = new Float32Array(n / 2); this.rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = Math.sin((2 * Math.PI * i) / n); }
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
    this.re = new Float32Array(n); this.im = new Float32Array(n);
  }
  run() {
    const { n, re, im, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = i, k = 0; j < i + half; j++, k += step) {
        const c = cos[k], s = sin[k], a = re[j + half], b = im[j + half], tr = a * c + b * s, ti = b * c - a * s;
        re[j + half] = re[j] - tr; im[j + half] = im[j] - ti; re[j] += tr; im[j] += ti;
      }
    }
  }
}

// Adaptive peak picker: a hit is a local maximum that stands clear of the last second.
class Picker {
  constructor(rate, { floor, ratio, rest }) { this.h = new Float32Array(Math.round(rate * 0.9)); this.i = 0; this.a = this.b = 0; this.top = 0; this.floor = floor; this.ratio = ratio; this.rest = Math.round(rest * rate); this.wait = 0; this.decay = Math.exp(-1 / (rate * 2.5)); }
  push(x) {
    const was = this.b, before = this.a, s = Float32Array.from(this.h).sort(), med = s[s.length >> 1];
    this.top = Math.max(this.top * this.decay, was);
    const bar = Math.max(this.floor, med * 1.6 + 0.04, this.top * this.ratio);
    const hit = this.wait <= 0 && was > bar && was >= x && was > before;
    this.h[this.i++ % this.h.length] = x; this.a = was; this.b = x; this.wait--;
    if (!hit) return 0;
    this.wait = this.rest; return clamp(was / (this.top + 1e-6), 0.2, 1);
  }
}

class Biquad {
  constructor(type, f, sr) {
    const w = (2 * Math.PI * f) / sr, c = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al;
    this.b = type === 'lp' ? [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0] : [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0];
    this.a1 = (-2 * c) / a0; this.a2 = (1 - al) / a0; this.z1 = this.z2 = 0;
  }
  run(x) { const y = this.b[0] * x + this.z1; this.z1 = this.b[1] * x - this.a1 * y + this.z2; this.z2 = this.b[2] * x - this.a2 * y; return y; }
}

export class EarCore {
  constructor(sr, emit) {
    this.sr = sr; this.emit = emit; this.rate = sr / HOP; this.n = 0; this.fill = 0;
    this.ring = new Float32Array(N); this.fft = new FFT(N);
    // Lopsided window: it leans on the newest samples, which buys back about 10 ms of delay.
    this.win = new Float32Array(N); const fall = 384;
    for (let i = 0; i < N; i++) this.win[i] = i < N - fall ? Math.sin((Math.PI / 2) * (i / (N - fall))) ** 2 : Math.cos((Math.PI / 2) * ((i - (N - fall)) / fall)) ** 2;
    this.centre = []; this.map = [];
    for (let b = 0; b < BANDS; b++) {
      const f = (k) => LO * (HI / LO) ** (k / (BANDS - 1)), lo = (f(b - 1) * N) / sr, mid = (f(b) * N) / sr, hi = (f(b + 1) * N) / sr, w = [];
      for (let k = Math.max(1, Math.floor(lo)); k <= Math.min(N / 2 - 1, Math.ceil(hi)); k++) { const g = k < mid ? (k - lo) / Math.max(mid - lo, 1e-3) : (hi - k) / Math.max(hi - mid, 1e-3); if (g > 0) w.push([k, g]); }
      if (!w.length) w.push([Math.max(1, Math.round(mid)), 1]);
      const s = w.reduce((a, x) => a + x[1], 0); this.map.push(w.map(([k, g]) => [k, g / s])); this.centre.push(f(b));
    }
    const upto = (hz) => this.centre.findIndex((f) => f > hz);
    this.cut = { low: upto(142), mid: upto(1500), high: upto(6500), v0: upto(300), v1: upto(3000) };
    const F = () => new Float32Array(BANDS);
    this.pow = new Float32Array(N / 2); this.peak = F().fill(1e-9); this.white = [F(), F(), F()]; this.rise = F(); this.spec = F(); this.dB = F(); this.ref = F().fill(-70);
    this.hist = Array.from({ length: 9 }, F); this.perc = 0.5; this.voicePeak = 0.3; this.voiceMean = 0.1; this.voice = 0;
    this.soft = null; this.mean = F(); this.vary = F(); this.life = 0; this.still = 0; this.floor = -90;
    this.level = -90; this.loud = -50; this.hush = 0; this.silent = true; this.sound = 0; this.energy = 0; this.slow = -60; this.fast = -60;
    this.lowDb = -90; this.lowTop = -60; this.bass = 0; this.away = 0; this.tension = 0; this.lastDrop = -99; this.rest = 0; this.topRise = 0; this.kicks = []; this.hits = [];
    this.pick = { kick: new Picker(this.rate, { floor: 0.2, ratio: 0.5, rest: 0.14 }), snare: new Picker(this.rate, { floor: 0.2, ratio: 0.5, rest: 0.11 }), hat: new Picker(this.rate, { floor: 0.16, ratio: 0.4, rest: 0.06 }) };
    // tempo
    this.M = 1024; this.odf = new Float32Array(this.M); this.cum = new Float32Array(this.M); this.odfDev = 0.1; this.odfMean = 0.1;
    this.grid = []; for (let b = 62; b < 192; b *= 1.012) this.grid.push(b);
    this.score = new Float32Array(this.grid.length); this.bpm = 0; this.P = (60 / 115) * this.rate; this.next = 0; this.ask = Math.round(this.rate); this.last = 0; this.index = 0; this.conf = 0; this.due = [];
    this.vote = new Float32Array(4); this.one = 0; this.beatChroma = new Float32Array(12); this.oldChroma = null; this.beatSpecs = []; this.lastSection = 0; this.noveltyMean = 0.02;
    // pitch
    this.slowN = 4096; this.dec = Math.max(1, Math.round(sr / 12000)); this.slowRing = new Float32Array(this.slowN); this.slowFill = 0; this.aa = [new Biquad('lp', 4200, sr), new Biquad('lp', 4200, sr)]; this.decI = 0; this.slowFFT = new FFT(this.slowN);
    this.chroma = new Float32Array(12); this.root = 0; this.minor = false; this.chordFor = 0;
    // three plates of waveform
    this.xo = { l1: new Biquad('lp', 190, sr), l2: new Biquad('lp', 190, sr), h1: new Biquad('hp', 2000, sr), h2: new Biquad('hp', 2000, sr), m1: new Biquad('hp', 190, sr), m2: new Biquad('lp', 2000, sr) };
    this.W = 4096; this.plates = [0, 1, 2].map(() => new Float32Array(this.W)); this.raw = new Float32Array(this.W); this.wp = 0; this.gains = [1, 1, 1, 1];
    this.feel = { perc: 0.5, bright: 0.4, flat: 0.3, bass: 0.4, four: 0, back: 0, dyn: 0, pulse: 0, busy: 0, heard: 0 }; this.beatLog = []; this.words = [];
    this.now = 0; this.since = 0; this.pitchLog = []; this.beatTimes = []; this.offbeat = 0; this.hitSeen = { kick: 0, snare: 0, hat: 0 };
  }

  push(x) {
    const { xo } = this;
    for (let i = 0; i < x.length; i++) {
      const s = x[i]; this.ring[this.fill++] = s;
      const l = xo.l2.run(xo.l1.run(s)), h = xo.h2.run(xo.h1.run(s)), m = xo.m2.run(xo.m1.run(s)), w = this.wp++ & (this.W - 1);
      this.plates[0][w] = l; this.plates[1][w] = m; this.plates[2][w] = h; this.raw[w] = l + m;
      const d = this.aa[1].run(this.aa[0].run(s)); if (++this.decI >= this.dec) { this.decI = 0; this.slowRing[this.slowFill++ & (this.slowN - 1)] = d; }
      if (this.fill === N) { this.frame(); this.ring.copyWithin(0, HOP); this.fill = N - HOP; }
    }
  }

  // Hiss, fans and a microphone's own noise hold still; music does not. How much do the bands above 500 Hz move, in dB?
  stir() {
    const { dB, mean, vary, rate } = this; if (!this.soft) { this.soft = dB.slice(); mean.set(dB); }
    const k = 1 - Math.exp(-1 / (rate * 0.07)), m = 1 - Math.exp(-1 / (rate * 1.1)), from = this.centre.findIndex((f) => f > 500); let sum = 0, n = 0;
    for (let b = from; b < BANDS - 2; b++) { this.soft[b] += (dB[b] - this.soft[b]) * k; const d = this.soft[b] - mean[b]; mean[b] += d * m; vary[b] += (d * d - vary[b]) * m; sum += Math.sqrt(vary[b]); n++; }
    this.life = sum / n;
  }

  frame() {
    const { fft, ring, win, rate, cut } = this, n = ++this.n; this.now = this.wp / this.sr;
    let e = 0; for (let i = 0; i < N; i++) { fft.re[i] = ring[i] * win[i]; fft.im[i] = 0; } for (let i = N - HOP * 2; i < N; i++) e += ring[i] * ring[i];
    fft.run(); const pow = this.pow; for (let k = 0; k < N / 2; k++) pow[k] = (fft.re[k] ** 2 + fft.im[k] ** 2) / (N * N * 0.09);
    this.level = db(e / (HOP * 2));

    // Loudness. The reference drifts down slowly, so quiet verses stay quiet.
    this.loud = Math.max(this.loud - 0.25 / rate, Math.min(this.level, this.loud + 60 / rate), -58);
    this.fast += (this.level - this.fast) * (1 - Math.exp(-1 / (rate * 0.35))); this.slow += (this.level - this.slow) * (1 - Math.exp(-1 / (rate * clamp(this.now - (this.since ?? 0), 0.7, 5))));
    this.body = (this.body ?? -60) + (this.level - (this.body ?? -60)) * 0.12; this.crest = Math.max(this.body, (this.crest ?? -60) - 2.2 / rate); this.crestSlow = (this.crestSlow ?? -60) + (this.crest - (this.crestSlow ?? -60)) * (1 - Math.exp(-1 / (rate * 5)));
    if (this.crest - this.crestSlow > 13) { this.crestSlow = this.crest; this.slow = this.fast = this.level; this.since = this.now; this.feel.heard = 0; } // that was not a drop, that was someone pressing play
    this.energy += (clamp((this.fast - this.loud + 26) / 24) - this.energy) * 0.12;
    // Learn how loud the room itself is while nothing moves, then only wake for something that does.
    this.still = this.life < 0.8 ? this.still + 1 / rate : 0; if (this.still > 1) this.floor += (this.fast - this.floor) * 0.04; else if (this.fast < this.floor) this.floor += (this.fast - this.floor) * 0.01;
    const quiet = this.level < Math.max(-78, this.loud - 34) || this.fast < this.floor + 2 || this.still > 2.5; this.hush = quiet ? this.hush + 1 / rate : Math.max(0, this.hush - 3 / rate);
    if (!quiet) { if (this.life > 1) this.sound += 1 / rate; } else if (this.hush > 0.8) this.sound = 0;
    if (this.silent && this.sound > 0.35) { this.silent = false; this.hush = 0; this.slow = this.fast = this.body = this.crest = this.crestSlow = this.level; this.since = this.now; this.lowTop = this.lowDb; this.rest = this.tension = 0; this.emit({ type: 'wake', t: this.now }); }
    if (!this.silent && this.hush > 1.1) { this.silent = true; this.sound = 0; this.emit({ type: 'hush', t: this.now }); this.conf = 0; this.feel.heard = 0; }

    // Bands, whitened by their own recent peak so a microphone that is deaf below 150 Hz still finds the kick.
    const now = this.white[n % 3], ref = this.white[(n + 1) % 3], { peak, rise, spec, dB } = this, old = this.hist[n % 9];
    let top = 1e-9; for (let b = 0; b < BANDS; b++) { let p = 0; for (const [k, g] of this.map[b]) p += pow[k] * g; const a = Math.sqrt(p); this.mag = a; dB[b] = db(p); now[b] = a; top = Math.max(top, peak[b]); }
    this.stir();
    const pk = Math.exp(-1 / (rate * 7)); let logs = 0, lin = 0, cnt = 0, num = 0, den = 0;
    for (let b = 0; b < BANDS; b++) {
      const a = now[b]; peak[b] = Math.max(peak[b] * pk, a, 1e-5);
      const w = a / Math.max(peak[b], top * 0.004, 4e-4);
      this.ref[b] = Math.max(this.ref[b] - 0.6 / rate, Math.min(dB[b], this.ref[b] + 90 / rate));
      const s = clamp((dB[b] - Math.max(this.ref[b], this.loud - 42) + 26) / 26); spec[b] += (s - spec[b]) * (s > spec[b] ? 0.75 : 0.22);
      if (b >= cut.v0 && b < cut.high) { logs += Math.log(a * a + 1e-12); lin += a * a; cnt++; }
      num += a * b; den += a; now[b] = Math.log1p(18 * w);
    }
    for (let b = 0; b < BANDS; b++) { const m = Math.max(ref[b], ref[b ? b - 1 : 0], ref[b < BANDS - 1 ? b + 1 : b]); rise[b] = Math.max(0, now[b] - m); }

    // Harmonic or percussive? Compare each band's median over time with its median over frequency.
    old.set(now); let H = 0, Pc = 0, hv = 0;
    if (n % 2 === 0) {
      const t = [], f = [];
      for (let b = 2; b < BANDS - 2; b++) { for (let k = 0; k < 9; k++) t[k] = this.hist[k][b]; for (let k = 0; k < 5; k++) f[k] = now[b - 2 + k]; t.sort((a, c) => a - c); f.sort((a, c) => a - c); const h = t[4], p = f[2]; if (b >= cut.v0 && b < cut.v1) hv += h; H += h * h; Pc += p * p * (rise[b] > 0.15 ? 2.5 : 0.6); }
      this.perc += (Pc / (H + Pc + 1e-6) - this.perc) * 0.03;
      const v = hv / (cut.v1 - cut.v0); this.voicePeak = Math.max(this.voicePeak * 0.9985, v, 0.4); this.voiceMean += (v - this.voiceMean) * 0.006;
      const open = clamp((v - this.voiceMean * 0.85) / (this.voicePeak - this.voiceMean * 0.85 + 0.05)); this.voice += (open - this.voice) * 0.45;
    }

    const avg = (a, i, j) => { let s = 0; for (let k = i; k < j; k++) s += a[k]; return s / (j - i); };
    const fl = avg(rise, 0, cut.low), fm = avg(rise, cut.v0, cut.mid), fs = avg(rise, cut.mid - 2, cut.high), fh = avg(rise, cut.high, BANDS);
    const wide = rise.slice(cut.mid - 2, cut.high).reduce((a, x) => a + (x > 0.22), 0) / (cut.high - cut.mid + 2);
    const awake = !this.silent;
    const body = clamp((this.lowDb - this.lowTop + 8.5) / 4), k = this.pick.kick.push(fl * (0.25 + 0.75 * body)), s = this.pick.snare.push(fs * clamp(wide * 1.5 - 0.35)), h = this.pick.hat.push(fh);
    const t = this.now - 0.021; // window lean plus the one-frame wait of the picker
    if (awake) {
      if (k) this.hit('kick', k, t); if (s) this.hit('snare', s, t); else if (h) this.hit('hat', h, t);
    }

    // Bass, tension and drops.
    const lp = db(avg(Float32Array.from(dB.subarray(1, cut.low), (d) => 10 ** (d / 10)), 0, cut.low - 1));
    this.lowCrest = Math.max(lp, (this.lowCrest ?? -80) - 14 / rate);
    // While the bass is away its reference waits for it. After half a minute it gives up: that was a new song.
    this.lowTop = Math.max(this.lowTop - (this.rest > 0 && this.rest < 28 ? 0.02 : this.rest >= 28 ? 1.5 : 0.3) / rate, Math.min(lp, this.lowTop + 40 / rate), this.loud - 40);
    this.lowDb = lp; const b0 = clamp((lp - this.lowTop + 20) / 18); this.bass += (b0 - this.bass) * (b0 > this.bass ? 0.5 : 0.09);
    this.weigh(k, t, avg(spec, cut.high - 4, BANDS), s);

    // Onsets → tempo → beats.
    const o = awake ? 2.2 * fl * (0.3 + 0.7 * body) + 0.8 * fm + fs + 0.2 * fh : 0; this.odfMean += (o - this.odfMean) * 0.01; const x = Math.max(0, o - this.odfMean); this.odfDev += (Math.abs(o - this.odfMean) - this.odfDev) * 0.01;
    this.odf[n & (this.M - 1)] = Math.min(6, x / (this.odfDev + 0.02)); this.track(n);
    if (n % 34 === 0) this.tempo(n);
    if (n % 8 === 0) this.pitch();

    const F = this.feel, ff = 1 - Math.exp(-1 / (rate * clamp(F.heard, 0.4, 5)));
    if (awake) { F.heard += 1 / rate; F.perc = this.perc; F.bright += (num / (den + 1e-9) / BANDS - F.bright) * ff; F.flat += (Math.exp(logs / cnt) / (lin / cnt + 1e-12) - F.flat) * ff; F.bass += (this.bass - F.bass) * ff; F.dyn += (Math.abs(this.fast - this.slow) - F.dyn) * ff; F.pulse = this.conf; }
    this.emit({
      type: 'frame', t: this.now, level: this.level, energy: awake ? this.energy : 0, silent: this.silent, spec: spec, bass: awake ? this.bass : 0, voice: awake ? this.voice : 0,
      mid: avg(spec, cut.low, cut.mid), high: avg(spec, cut.high, BANDS), flux: Math.min(1, x / (this.odfDev * 5 + 0.05)), tension: this.tension, chroma: this.chroma, root: this.root, minor: this.minor, bpm: this.bpm, conf: this.conf, feel: F,
    });
  }

  hit(kind, v, t) {
    this.hitSeen[kind] = t; this.hits.push({ kind, v, t }); while (this.hits.length && this.hits[0].t < t - 6) this.hits.shift();
    this.emit({ type: kind, t, v, word: kind === 'hat' ? null : this.word(kind) });
  }

  // Sound effects: hits are grouped by the shape of their spectrum. Each group owns one word, spelled by that shape.
  word(kind) {
    const v = new Float32Array(12); let m = 0; for (let i = 0; i < 12; i++) { for (let k = 0; k < 4; k++) v[i] += this.rise[i * 4 + k] / 4; m += v[i]; } m /= 12;
    let len = 1e-6; for (let i = 0; i < 12; i++) { v[i] = v[i] - m * 0.5; len += v[i] * v[i]; } len = Math.sqrt(len); for (let i = 0; i < 12; i++) v[i] /= len;
    let best = null, sim = 0; for (const w of this.words) { if (w.kind !== kind) continue; let d = 0; for (let i = 0; i < 12; i++) d += w.v[i] * v[i]; if (d > sim) { sim = d; best = w; } }
    if (best && (sim > 0.6 || this.words.filter((w) => w.kind === kind).length > 2)) { best.used++; best.at = this.now; for (let i = 0; i < 12; i++) best.v[i] += (v[i] - best.v[i]) * 0.1; return best.letters; }
    const order = [...v.keys()].sort((a, b) => v[b] - v[a]), bits = (from, n) => order.slice(from, from + n).reduce((a, i) => a | (1 << i), 0);
    const w = { kind, v, used: 1, at: this.now, letters: [bits(0, 5), bits(1, 4) | (1 << order[7]), bits(0, 3) | (1 << order[5]) | (1 << order[9])] };
    this.words.push(w);  return w.letters;
  }

  weigh(kick, t, top, snare) {
    const { rate } = this, dt = 1 / rate;
    if (kick) { this.kicks.push(t); } while (this.kicks.length && this.kicks[0] < t - 8) this.kicks.shift();
    this.topSlow = (this.topSlow ?? top) + (top - (this.topSlow ?? top)) * 0.003; this.topFast = (this.topFast ?? top) + (top - (this.topFast ?? top)) * 0.03;
    if (this.silent) this.rest = 0; else if (this.lowCrest < this.lowTop - 7.5) this.rest += dt;
    const climb = clamp((this.topFast - this.topSlow) * 4 + (this.fast - this.slow) * 0.06 + (this.hits.filter((h) => h.kind !== 'kick' && h.t > t - 1).length - 4) * 0.08);
    const want = this.silent ? 0 : clamp((this.rest - 0.8) / 4) * (0.3 + 0.7 * climb); this.tension += (want - this.tension) * (want > this.tension ? 0.02 : 0.06);
    const jump = this.crest - this.crestSlow;
    // A drop is bass returning after a rest, or the whole room suddenly getting bigger.
    const here = this.lowCrest > this.lowTop - 4, back = this.rest > 1.7 && here, lift = kick && jump > 4.6 && this.rest < 1 && this.energy > 0.72 && this.level > this.loud - 6 && here;
    if (!this.silent && t - this.since > 7 && t - this.lastDrop > 9 && (back || lift)) { this.lastDrop = t; this.emit({ type: 'drop', t, v: clamp(0.45 + this.tension * 0.5 + this.rest * 0.03 + jump * 0.03), why: back ? 'bass' : 'lift' }); this.rest = 0; this.tension *= 0.2; }
    else if (here) this.rest = 0;
  }

  // Which tempo explains the last nine seconds best? Autocorrelation read at the beat and its multiples.
  tempo(n) {
    const { M, odf, rate, grid, score } = this, L = Math.min(n, 860), max = Math.min(Math.ceil((60 / 62) * rate * 4) + 2, L - 60); if (L < 260) return;
    const x = new Float32Array(L); let mean = 0; for (let i = 0; i < L; i++) { x[i] = odf[(n - L + 1 + i) & (M - 1)]; mean += x[i]; } mean /= L; for (let i = 0; i < L; i++) x[i] -= mean;
    const ac = new Float32Array(max + 2); let zero = 1e-6; for (let i = 0; i < L; i++) zero += x[i] * x[i];
    for (let l = 8; l <= max; l++) { let s = 0; for (let i = l; i < L; i++) s += x[i] * x[i - l]; ac[l] = (s / (L - l)) * (L / zero); }
    const at = (l) => { const i = l | 0; return i + 1 > max ? 0 : ac[i] + (ac[i + 1] - ac[i]) * (l - i); };
    let best = 0, bi = 0; const W = [1, 0.8, 0.5, 0.8];
    for (let g = 0; g < grid.length; g++) {
      const P = (60 / grid[g]) * rate; let s = 0, w = 0; for (let k = 1; k <= 4; k++) { if (k * P + 2 > max) break; s += W[k - 1] * Math.max(at(k * P), at(k * P - 0.6), at(k * P + 0.6)); w += W[k - 1]; }
      s = Math.max(0, s / w) * Math.exp(-0.5 * (Math.log2(grid[g] / 112) / 0.62) ** 2);
      score[g] = score[g] * 0.86 + s * 0.14; const near = this.bpm && Math.abs(Math.log2(grid[g] / this.bpm)) < 0.03 ? 1.22 : 1;
      if (score[g] * near > best) { best = score[g] * near; bi = g; }
    }
    // Refine on the fourth multiple, where a small tempo error is four times as visible.
    let P = (60 / grid[bi]) * rate, k = 4 * P + 4 < max ? 4 : 2, bestA = -1, bestP = P; for (let q = P * 0.985; q <= P * 1.015; q += P * 0.0015) { const a = at(q * k) + 0.6 * at(q * k / 2) + 0.4 * at(q); if (a > bestA) { bestA = a; bestP = q; } }
    const bpm = (60 / bestP) * rate; this.bpm = this.bpm && Math.abs(bpm / this.bpm - 1) < 0.03 ? this.bpm + (bpm - this.bpm) * 0.3 : bpm; this.P = (60 / this.bpm) * rate; this.acf = clamp(at(this.P) * 1.6);
  }

  // Dynamic programming beat tracker (after Stark, Davies & Plumbley): it commits to the next beat half a beat early.
  track(n) {
    const { M, cum, odf, P } = this, m = M - 1, a = Math.round(P / 2), z = Math.min(M - 2, Math.round(P * 2));
    const reach = (i, store) => { let best = 0; for (let v = a; v <= z; v++) { const w = -5 * Math.log(v / P), s = Math.exp(-0.5 * w * w) * store(i - v); if (s > best) best = s; } return best; };
    cum[n & m] = 0.12 * odf[n & m] + 0.88 * reach(n, (i) => (i > 0 ? cum[i & m] : 0));
    if (n >= this.ask) {
      const ahead = Math.round(P), f = new Float32Array(ahead + 1), read = (i) => (i <= n ? (i > 0 ? cum[i & m] : 0) : f[i - n]); let best = -1, bi = Math.round(P / 2);
      for (let i = 1; i <= ahead; i++) { f[i] = reach(n + i, read); const g = Math.exp(-((i - P / 2) ** 2) / (2 * (P / 2) ** 2)), s = f[i] * g; if (s > best) { best = s; bi = i; } }
      this.next = n + bi; this.ask = this.next + Math.round(P / 2); this.index++;
      const at = this.now + bi / this.rate - 0.018, bar = (((this.index - this.one) % 4) + 4) % 4;
      this.due.push({ n: this.next, i: this.index, at }); this.emit({ type: 'beat', t: at, index: this.index, bar, bpm: this.bpm, conf: this.conf });
    }
    const d = this.due[0]; if (d && n >= d.n + 6) { this.due.shift(); this.judge(d); }
  }

  // After each beat: was there really something there, and what does it say about where the bar starts?
  judge(d) {
    const { M, odf } = this, m = M - 1; let on = 0, off = 0, c = 0; const half = Math.round(this.P * 0.35);
    for (let i = d.n - 4; i <= d.n + 4; i++) on = Math.max(on, odf[i & m]); for (let i = d.n - half - 6; i <= d.n - 6; i++) { off += odf[i & m]; c++; } off /= c;
    this.conf += (clamp((on - off * 1.5) / 2.6) * (0.35 + 0.65 * (this.acf ?? 0)) - this.conf) * (this.now - this.since < 12 ? 0.3 : 0.12);
    const near = (k) => this.hits.filter((h) => h.kind === k && Math.abs(h.t - d.at) < 0.075).reduce((a, h) => Math.max(a, h.v), 0), kick = near('kick'), snare = near('snare');
    const mid = this.hits.filter((h) => h.kind === 'kick' && Math.abs(h.t - (d.at - 30 / this.bpm)) < 0.06).reduce((a, h) => Math.max(a, h.v), 0);
    this.offbeat = this.offbeat * 0.9 + clamp(mid - kick, -1, 1) * 0.1; if (this.offbeat > 0.3) { this.offbeat = -0.2; const h = Math.round(this.P / 2), c = Float32Array.from(this.cum); for (let i = 0; i < M; i++) this.cum[i] = c[(i - h) & m]; this.next += h; this.ask += h; }
    this.beatLog.push({ kick, snare }); if (this.beatLog.length > 16) this.beatLog.shift();
    const L = this.beatLog, F = this.feel; F.four = L.reduce((a, b) => a + (b.kick > 0.3), 0) / L.length; const odd = [0, 0], even = [0, 0]; L.forEach((b, i) => { (i % 2 ? odd : even)[0] += b.snare; }); F.back = clamp(Math.abs(odd[0] - even[0]) / (L.length * 0.35));
    F.busy += (clamp(this.hits.filter((h) => h.t > this.now - 4).length / 32) - F.busy) * 0.15;
    this.beatTimes.push(d.at); if (this.beatTimes.length > 4) this.beatTimes.shift(); let change = 0; const T = this.beatTimes, q = T.length;
    if (q > 2) {
      const mean = (k, a, b) => { const o = new Float32Array(12); for (const p of this.pitchLog) if (p.t >= a && p.t < b) for (let i = 0; i < 12; i++) o[i] += p[k][i]; return o; };
      const turn = (k) => { const x = mean(k, T[q - 3], T[q - 2]), y = mean(k, T[q - 2], T[q - 1]); let dot = 0, a = 1e-6, b = 1e-6; for (let i = 0; i < 12; i++) { dot += x[i] * y[i]; a += x[i] ** 2; b += y[i] ** 2; } return 1 - dot / Math.sqrt(a * b); };
      change = 0.5 * turn('c') + 0.7 * turn('low');
    }
    this.changeMean = (this.changeMean ?? 0.1) * 0.95 + change * 0.05; const slot = ((d.i % 4) + 4) % 4;
    for (let j = 0; j < 4; j++) this.vote[j] *= 0.985; this.vote[(slot + 3) % 4] += clamp(change / (this.changeMean * 3 + 0.02)) * 1.1; this.vote[slot] += 0.3 * kick - 0.45 * snare;
    let best = 0; for (let j = 1; j < 4; j++) if (this.vote[j] > this.vote[best]) best = j; if (best !== this.one && this.vote[best] > this.vote[this.one] + 0.8) this.one = best;
    // Sections: does this bar sound like the three before it?
    this.beatSpecs.push(Float32Array.from(this.spec)); if (this.beatSpecs.length > 16) this.beatSpecs.shift();
    if (this.beatSpecs.length === 16) {
      let q = 0; for (let b = 0; b < BANDS; b++) { let x = 0, y = 0; for (let i = 0; i < 16; i++) i < 12 ? (y += this.beatSpecs[i][b] / 12) : (x += this.beatSpecs[i][b] / 4); q += (x - y) ** 2; } q = Math.sqrt(q / BANDS); this.novelty = q;
      if (q > 0.13 && q > this.noveltyMean * 1.7 && d.i - this.lastSection >= 12) { this.lastSection = d.i; this.emit({ type: 'section', t: this.now, v: q }); } this.noveltyMean += (q - this.noveltyMean) * 0.05;
    }
  }

  pitch() {
    const low = new Float32Array(12), f = this.slowFFT, Q = this.slowN, sr = this.sr / this.dec, c = new Float32Array(12); if (this.slowFill < Q) return;
    for (let i = 0; i < Q; i++) { f.re[i] = this.slowRing[(this.slowFill + i) & (Q - 1)] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Q)); f.im[i] = 0; } f.run();
    const mag = (k) => Math.hypot(f.re[k], f.im[k]); let a = mag(24), b = mag(25);
    for (let k = 26; k < Math.min(Q / 2, (2200 * Q) / sr); k++) { const d = mag(k); if (b > a && b >= d && b > 1e-4) { const p = (0.5 * (a - d)) / (a - 2 * b + d + 1e-9), hz = ((k - 1 + p) * sr) / Q, m = 69 + 12 * Math.log2(hz / 440), pc = ((Math.round(m) % 12) + 12) % 12; if (hz < 270) low[pc] += b; c[pc] += Math.sqrt(b) * Math.exp(-(((m - Math.round(m)) / 0.28) ** 2)) * (hz < 1000 ? 1 : 0.5); } a = b; b = d; }
    let top = 1e-6; for (const v of c) top = Math.max(top, v); for (let i = 0; i < 12; i++) this.chroma[i] += ((c[i] / top) ** 1.5 - this.chroma[i]) * 0.3;
    this.pitchLog.push({ t: this.now - 0.17, c: c.map((v) => (v / top) ** 1.5), low }); if (this.pitchLog.length > 40) this.pitchLog.shift();
    let best = -1, r = 0, mi = false; for (let i = 0; i < 12; i++) for (const q of [3, 4]) { const s = this.chroma[i] + 0.7 * this.chroma[(i + q) % 12] + 0.8 * this.chroma[(i + 7) % 12] - 0.3 * this.chroma[(i + 7 - q) % 12]; if (s > best) { best = s; r = i; mi = q === 3; } }
    if (r === this.cand?.[0] && mi === this.cand[1]) { if (++this.chordFor === 3 && (r !== this.root || mi !== this.minor)) { this.root = r; this.minor = mi; this.emit({ type: 'chord', t: this.now, root: r, minor: mi }); } } else { this.cand = [r, mi]; this.chordFor = 0; }
  }

  // 256 points per plate, started on a rising zero so the picture holds still, plus the raw signal for the knot.
  waves(out) {
    const m = this.W - 1, spans = [2048, 1024, 420];
    for (let p = 0; p < 3; p++) {
      const x = this.plates[p], span = spans[p], end = this.wp - span; let s = end; for (let k = 0; k < Math.min(1400, this.W - span - 8); k++) if (x[(end - k) & m] >= 0 && x[(end - k - 1) & m] < 0) { s = end - k; break; }
      let top = 1e-4; for (let i = 0; i < 256; i++) { const v = x[(s + ((i * span) / 256 | 0)) & m]; out[p * 256 + i] = v; top = Math.max(top, Math.abs(v)); }
      this.gains[p] = Math.max(this.gains[p] === 1 ? top : this.gains[p] * 0.985, top, 0.0015); for (let i = 0; i < 256; i++) out[p * 256 + i] /= this.gains[p];
    }
    let top = 1e-4; for (let i = 0; i < 1024; i++) { const v = this.raw[(this.wp - 1024 + i) & m]; out[768 + i] = v; top = Math.max(top, Math.abs(v)); } this.gains[3] = Math.max(this.gains[3] === 1 ? top : this.gains[3] * 0.985, top, 0.0015); for (let i = 0; i < 1024; i++) out[768 + i] /= this.gains[3];
    return out;
  }
}
