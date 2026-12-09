// Synth layers. Each continuous layer owns a bus; the brain only sets targets.
import { midiToHz } from './theory.js';

const rnd = (a, b) => a + Math.random() * (b - a);

// Vangelis-style pad: 3 detuned oscillators per chord tone -> breathing resonant low-pass.
export class Pad {
  constructor(e, n = 4) {
    const ctx = e.ctx;
    this.e = e; this.n = n;
    this.bus = e.bus(0.75, 0.12);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass'; this.filter.frequency.value = 700; this.filter.Q.value = 3;
    this.filter.connect(this.bus.in);
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 0.07;
    this.lfoAmt = ctx.createGain(); this.lfoAmt.gain.value = 250;
    this.lfo.connect(this.lfoAmt).connect(this.filter.frequency); this.lfo.start();
    this.drift = ctx.createOscillator(); this.drift.frequency.value = 0.19;
    this.driftAmt = ctx.createGain(); this.driftAmt.gain.value = 5; // cents of pitch wander
    this.drift.connect(this.driftAmt); this.drift.start();
    this.voices = [];
    for (let i = 0; i < n; i++) {
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = ctx.createStereoPanner(); pan.pan.value = (n > 1 ? i / (n - 1) * 2 - 1 : 0) * 0.7;
      g.connect(pan).connect(this.filter);
      const oscs = [-1, 0, 1].map((d) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = 110; o.detune.value = d * 9;
        this.driftAmt.connect(o.detune);
        o.connect(g); o.start();
        return o;
      });
      this.voices.push({ g, oscs, pan });
    }
  }
  setTimbre(wave, spread = 9, q = 3) {
    for (const v of this.voices) v.oscs.forEach((o, j) => {
      if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave);
      this.e.ramp(o.detune, (j - 1) * spread, 1);
    });
    this.e.ramp(this.filter.Q, q, 1);
  }
  setChord(midis, glide = 2) {
    const t = this.e.now;
    this.voices.forEach((v, i) => {
      const on = i < midis.length;
      const m = midis[i % midis.length];
      for (const o of v.oscs) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(midiToHz(m), t, glide / 3); }
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setTargetAtTime(on ? 0.17 / Math.sqrt(this.n) : 0, t, glide / 2);
    });
  }
  setCutoff(hz, tau = 1) {
    this.e.ramp(this.filter.frequency, hz, tau);
    this.e.ramp(this.lfoAmt.gain, hz * 0.35, tau);
  }
}

// Sub-bass: felt more than heard. Keeps the root between ~32 and 65 Hz.
export class Sub {
  constructor(e) {
    const ctx = e.ctx; this.e = e;
    this.bus = e.bus(0.08, 0);
    this.osc = ctx.createOscillator(); this.osc.type = 'sine';
    this.g = ctx.createGain(); this.g.gain.value = 0.23;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.045;
    const la = ctx.createGain(); la.gain.value = 0.1;
    lfo.connect(la).connect(this.g.gain); lfo.start();
    this.osc.connect(this.g).connect(this.bus.in); this.osc.start();
  }
  setNote(midi, glide = 3) {
    let hz = midiToHz(midi);
    while (hz > 65) hz /= 2;
    while (hz < 32) hz *= 2;
    this.e.ramp(this.osc.frequency, hz, glide / 3);
  }
}

// Formant vowels for a bass voice (F1, F2, F3 in Hz).
const VOWELS = {
  a: [800, 1150, 2900], o: [450, 800, 2830], u: [325, 700, 2530], e: [400, 1600, 2700], i: [300, 1900, 2800],
};
export const VOWEL_NAMES = Object.keys(VOWELS);

// Throat singing: buzzy glottal source -> parallel vowel formants + a razor-thin resonance
// parked on one harmonic (the overtone "whistle").
export class Throat {
  constructor(e) {
    const ctx = e.ctx; this.e = e;
    this.bus = e.bus(0.6, 0.1);
    const amps = []; for (let k = 1; k <= 48; k++) amps.push(1 / Math.pow(k, 0.75));
    this.src = ctx.createOscillator(); this.src.setPeriodicWave(e.wave(amps)); this.src.frequency.value = 65;
    const vib = ctx.createOscillator(); vib.frequency.value = 4.8;
    const va = ctx.createGain(); va.gain.value = 6; vib.connect(va).connect(this.src.detune); vib.start();
    this.drive = e.shaper(2.5);
    this.out = ctx.createGain(); this.out.gain.value = 0.36;
    this.drive.connect(this.out).connect(this.bus.in);
    this.formants = [[1, 9], [0.55, 11], [0.3, 14]].map(([gain, q], i) => {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.value = VOWELS.o[i];
      const g = ctx.createGain(); g.gain.value = gain * 2.4;
      this.src.connect(f).connect(g).connect(this.drive);
      return f;
    });
    this.over = ctx.createBiquadFilter(); this.over.type = 'bandpass'; this.over.Q.value = 45;
    this.overGain = ctx.createGain(); this.overGain.gain.value = 5;
    this.src.connect(this.over).connect(this.overGain).connect(this.drive);
    this.src.start();
    this.h = 8;
  }
  setNote(midi, glide = 2) {
    let hz = midiToHz(midi);
    while (hz > 110) hz /= 2;
    while (hz < 55) hz *= 2;
    this.f0 = hz;
    this.e.ramp(this.src.frequency, hz, glide / 3);
    this.e.ramp(this.over.frequency, hz * this.h, glide / 3);
  }
  setVowel(name, tau = 1.5) { VOWELS[name].forEach((hz, i) => this.e.ramp(this.formants[i].frequency, hz, tau)); }
  setOvertone(h, tau = 0.6) { this.h = h; if (this.f0) this.e.ramp(this.over.frequency, this.f0 * h, tau); }
}

// Shepard–Risset glissando: octave-spaced sines under a fixed bell curve, all rising forever.
export class Shepard {
  constructor(e, n = 9) {
    const ctx = e.ctx; this.e = e; this.n = n;
    this.bus = e.bus(0.65, 0.05);
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 5000;
    this.lp.connect(this.bus.in);
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g).connect(this.lp); o.start();
      this.parts.push({ o, g, last: 0 });
    }
    this.phase = 0; this.base = 27.5;
  }
  update(dt, octPerSec) {
    this.phase = (this.phase + dt * octPerSec + this.n) % this.n;
    const t = this.e.now;
    this.parts.forEach((p, i) => {
      const pos = (i + this.phase) % this.n;
      const hz = this.base * Math.pow(2, pos);
      const w = Math.exp(-Math.pow((pos - this.n / 2) / (this.n / 5), 2));
      if (Math.abs(pos - p.last) > this.n / 2) p.o.frequency.setValueAtTime(hz, t); // wrapped (inaudible)
      else p.o.frequency.setTargetAtTime(hz, t, 0.05);
      p.g.gain.setTargetAtTime(w * 0.14, t, 0.05);
      p.last = pos;
    });
  }
  setRoot(midi) { let hz = midiToHz(midi); while (hz > 40) hz /= 2; this.base = hz; }
}

// Ligeti-style micropolyphony: a cloud of voices drifting by cents around chord tones.
export class Cluster {
  constructor(e, n = 14) {
    const ctx = e.ctx; this.e = e;
    this.bus = e.bus(0.8, 0.05);
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 2400;
    this.lp.connect(this.bus.in);
    this.v = [];
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = i % 3 ? 'triangle' : 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      const p = ctx.createStereoPanner(); p.pan.value = rnd(-0.9, 0.9);
      o.connect(g).connect(p).connect(this.lp); o.start();
      this.v.push({ o, g, timer: rnd(0, 3) });
    }
    this.centers = [57];
  }
  setChord(midis) { this.centers = midis; }
  update(dt, spread = 1.2) {
    for (const v of this.v) {
      v.timer -= dt;
      if (v.timer > 0) continue;
      v.timer = rnd(2, 7);
      const c = this.centers[Math.floor(Math.random() * this.centers.length)] + 12 * Math.floor(rnd(0, 2));
      const m = c + (Math.random() + Math.random() - 1) * spread;
      v.o.frequency.setTargetAtTime(midiToHz(m), this.e.now, rnd(1.5, 5));
      v.g.gain.setTargetAtTime(rnd(0.03, 0.14), this.e.now, rnd(1, 4));
    }
  }
}

// Additive "pipe organ" (drawbar harmonics) with slow tremolo.
export class Organ {
  constructor(e, n = 4) {
    const ctx = e.ctx; this.e = e;
    this.bus = e.bus(0.85, 0.05);
    const w = e.wave([1, 0.75, 0.42, 0.55, 0.12, 0.3, 0, 0.22, 0, 0.1, 0, 0.08]);
    this.trem = ctx.createGain(); this.trem.gain.value = 0.85;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.31;
    const la = ctx.createGain(); la.gain.value = 0.15; lfo.connect(la).connect(this.trem.gain); lfo.start();
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 3500;
    this.trem.connect(this.lp).connect(this.bus.in);
    this.v = [];
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.setPeriodicWave(w);
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g).connect(this.trem); o.start();
      this.v.push({ o, g });
    }
  }
  setChord(midis, glide = 3) {
    const t = this.e.now;
    this.v.forEach((v, i) => {
      v.o.frequency.setTargetAtTime(midiToHz(midis[i % midis.length]), t, glide / 3);
      v.g.gain.setTargetAtTime(i < midis.length ? 0.15 : 0, t, glide / 2);
    });
  }
}

// Weather beds: rain hiss + droplets, wandering wind.
export class Weather {
  constructor(e) {
    const ctx = e.ctx; this.e = e;
    this.bus = e.bus(0.35, 0);
    const rn = e.noise();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500;
    this.rain = ctx.createGain(); this.rain.gain.value = 0;
    rn.connect(hp).connect(lp).connect(this.rain).connect(this.bus.in);
    const wn = e.noise();
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = 2.2; this.windF.frequency.value = 500;
    this.wind = ctx.createGain(); this.wind.gain.value = 0;
    wn.connect(this.windF).connect(this.wind).connect(this.bus.in);
    this.mode = 'none'; this.t = 0;
  }
  setMode(m) {
    this.mode = m;
    this.e.ramp(this.rain.gain, m === 'rain' || m === 'both' ? 0.7 : 0, 2);
    if (!(m === 'wind' || m === 'both')) this.e.ramp(this.wind.gain, 0, 2);
  }
  update(dt) {
    this.t += dt;
    if (this.mode === 'wind' || this.mode === 'both') {
      const gust = 0.5 + 0.5 * Math.sin(this.t * 0.13) * Math.sin(this.t * 0.051 + 1);
      this.wind.gain.setTargetAtTime(0.25 + 0.9 * gust, this.e.now, 0.8);
      this.windF.frequency.setTargetAtTime(250 + 900 * gust + 200 * Math.sin(this.t * 0.7), this.e.now, 0.6);
    }
    if ((this.mode === 'rain' || this.mode === 'both') && Math.random() < dt * 9) droplet(this.e, this.bus.in);
  }
}

// ---------- One-shot events ----------

export function droplet(e, dest) {
  const ctx = e.ctx, t = e.now;
  const s = ctx.createBufferSource(); s.buffer = e.noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(1800, 7000); f.Q.value = rnd(4, 14);
  const g = ctx.createGain(); g.gain.setValueAtTime(rnd(0.05, 0.35), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  const p = ctx.createStereoPanner(); p.pan.value = rnd(-1, 1);
  s.connect(f).connect(g).connect(p).connect(dest);
  s.start(t, rnd(0, 4), 0.08);
}

// FM bell ("tears in rain" glints): inharmonic ratio 3.5, index decays faster than amplitude.
export function bell(e, dest, midi, vel = 0.5, pan = 0, when = e.now, index = 2.2) {
  const ctx = e.ctx, hz = midiToHz(midi);
  const car = ctx.createOscillator(), mod = ctx.createOscillator();
  car.frequency.value = hz; mod.frequency.value = hz * 3.5;
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(hz * index * vel, when); mg.gain.exponentialRampToValueAtTime(hz * 0.05, when + 1.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(0.22 * vel, when + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 4);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  mod.connect(mg).connect(car.frequency);
  car.connect(g).connect(p).connect(dest);
  car.start(when); mod.start(when); car.stop(when + 4.1); mod.stop(when + 4.1);
}

// Kalimba: a warm fundamental plus the short, inharmonic "tine" overtone (~5.9x) of a metal reed.
export function kalimba(e, dest, midi, vel = 0.5, pan = 0, when = e.now) {
  const ctx = e.ctx, hz = midiToHz(midi);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  p.connect(dest);
  const o1 = ctx.createOscillator(); o1.frequency.value = hz;
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0, when); g1.gain.linearRampToValueAtTime(0.24 * vel, when + 0.006);
  g1.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
  const o2 = ctx.createOscillator(); o2.frequency.value = hz * 5.93;
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.09 * vel, when); g2.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
  const o3 = ctx.createOscillator(); o3.frequency.value = hz * 2.01; // soft octave body
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(0.05 * vel, when); g3.gain.exponentialRampToValueAtTime(0.0001, when + 0.9);
  o1.connect(g1).connect(p); o2.connect(g2).connect(p); o3.connect(g3).connect(p);
  for (const o of [o1, o2, o3]) { o.start(when); o.stop(when + 2.5); }
}

// Karplus–Strong plucked string: noise burst circulating in a delay line with averaging.
const ksCache = new Map();
export function pluck(e, dest, midi, vel = 0.5, pan = 0, when = e.now) {
  const key = Math.round(midi);
  let buf = ksCache.get(key);
  if (!buf) {
    const sr = e.sr, len = Math.floor(sr * 3), N = Math.max(2, Math.round(sr / midiToHz(key)));
    buf = e.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (let i = N; i < len; i++) d[i] = 0.4985 * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
    ksCache.set(key, buf);
  }
  const s = e.ctx.createBufferSource(); s.buffer = buf;
  const g = e.ctx.createGain(); g.gain.value = 0.3 * vel;
  const p = e.ctx.createStereoPanner(); p.pan.value = pan;
  s.connect(g).connect(p).connect(dest);
  s.start(when);
}

// BRAAAM: low brass stack, filter envelope blooming open, overdriven.
export function braam(e, dest, rootMidi, intensity = 1) {
  const ctx = e.ctx, t = e.now;
  let r = rootMidi; while (midiToHz(r) > 70) r -= 12; while (midiToHz(r) < 35) r += 12;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
  lp.frequency.setValueAtTime(60, t);
  lp.frequency.exponentialRampToValueAtTime(900 + 1400 * intensity, t + 0.35);
  lp.frequency.exponentialRampToValueAtTime(140, t + 5.5);
  const sh = e.shaper(3.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * intensity, t + 0.12);
  g.gain.setTargetAtTime(0.32 * intensity, t + 0.4, 0.8);
  g.gain.setTargetAtTime(0, t + 2.2, 1.3);
  lp.connect(sh).connect(g).connect(dest);
  for (const [iv, det] of [[0, -8], [0, 7], [12, -4], [12, 5], [7, 0], [19, 3], [-12, 0]]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(midiToHz(r + iv) * 0.97, t);
    o.frequency.exponentialRampToValueAtTime(midiToHz(r + iv), t + 0.25); // brass "scoop"
    o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + 9);
  }
}

// Clock tick (1.25 s, an Interstellar nod) and a sub heartbeat.
export function tick(e, dest, when) {
  const ctx = e.ctx;
  const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 2400;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 8;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.28, when); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
  o.connect(f).connect(g).connect(dest); o.start(when); o.stop(when + 0.05);
}
export function heartbeat(e, dest, when, vel = 1) {
  for (const [dt, a] of [[0, 1], [0.28, 0.65]]) {
    const ctx = e.ctx, t = when + dt;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.25);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.75 * a * vel, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.55);
  }
}

// Pure sine for the Chladni tone generator.
export class Tone {
  constructor(e) {
    this.e = e;
    this.o = e.ctx.createOscillator(); this.o.frequency.value = 220;
    this.g = e.ctx.createGain(); this.g.gain.value = 0;
    this.o.connect(this.g).connect(e.mix); this.o.start();
    this.on = false;
  }
  set(hz, on, vol = 0.25) {
    this.on = on;
    this.e.ramp(this.o.frequency, hz, 0.05);
    this.e.ramp(this.g.gain, on ? vol : 0, 0.08);
  }
}
