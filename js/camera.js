// Seeing: camera features (brightness, Scriabin hue, motion) + a vOICe-style scanning choir.
// The vOICe (Meijer 1992): scan the image left->right; height = pitch, brightness = loudness.
import { midiToHz, clamp } from './theory.js';

const W = 64, H = 48;

export class Camera {
  constructor(e, voices = 20) {
    this.e = e;
    this.video = document.createElement('video');
    this.video.muted = true; this.video.playsInline = true;
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.cx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.prev = new Float32Array(W * H);
    this.lum = new Float32Array(W * H);
    this.ready = false;
    this.f = { brightness: 0.3, hue: 0, sat: 0, motion: 0, mx: 0.5, my: 0.5, scanX: 0, column: new Float32Array(voices) };
    this.scanPeriod = 2.4;

    const ctx = e.ctx;
    this.bus = e.bus(0.7, 0.25);
    this.pan = ctx.createStereoPanner();
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 4000;
    this.pan.connect(this.lp).connect(this.bus.in);
    this.osc = [];
    for (let i = 0; i < voices; i++) {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle';
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(g).connect(this.pan); o.start();
      this.osc.push({ o, g });
    }
  }

  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    this.ready = true;
  }
  stop() {
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.ready = false;
    this.osc.forEach(({ g }) => this.e.ramp(g.gain, 0, 0.3));
  }

  // Assign scale notes low->high to the choir (bottom of image = low notes).
  setNotes(midis) {
    const n = this.osc.length;
    for (let i = 0; i < n; i++) {
      const m = midis[Math.min(midis.length - 1, Math.floor((i / n) * midis.length))];
      this.e.ramp(this.osc[i].o.frequency, midiToHz(m), 0.8);
    }
  }

  update(dt, gainScale = 1) {
    if (!this.ready || this.video.readyState < 2) return this.f;
    const f = this.f;
    this.cx.drawImage(this.video, 0, 0, W, H);
    const d = this.cx.getImageData(0, 0, W, H).data;
    let sumL = 0, hx = 0, hy = 0, sw = 0, mot = 0, mxs = 0, mys = 0;
    for (let y = 0, p = 0; y < H; y++) {
      for (let x = 0; x < W; x++, p++) {
        const r = d[p * 4] / 255, g = d[p * 4 + 1] / 255, b = d[p * 4 + 2] / 255;
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        this.lum[p] = L; sumL += L;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
        if (c > 0.05) {
          let h;
          if (mx === r) h = ((g - b) / c) % 6; else if (mx === g) h = (b - r) / c + 2; else h = (r - g) / c + 4;
          const ang = (h / 6) * 2 * Math.PI, w = (c / mx) * mx;
          hx += Math.cos(ang) * w; hy += Math.sin(ang) * w; sw += w;
        }
        const dm = Math.abs(L - this.prev[p]);
        if (dm > 0.06) { mot += dm; mxs += x * dm; mys += y * dm; }
        this.prev[p] = L;
      }
    }
    const n = W * H;
    f.brightness += (sumL / n - f.brightness) * 0.1;
    if (sw > 1) {
      f.hue = ((Math.atan2(hy, hx) * 180) / Math.PI + 360) % 360;
      f.sat += (Math.hypot(hx, hy) / n - f.sat) * 0.1;
    }
    const motion = clamp((mot / n) * 25);
    f.motion += (motion - f.motion) * (motion > f.motion ? 0.5 : 0.08);
    if (mot > 0.5) { f.mx = 1 - mxs / mot / W; f.my = mys / mot / H; } // mirrored like a selfie view

    // vOICe scan: one column per frame-time, rows -> choir voices
    f.scanX = (f.scanX + dt / this.scanPeriod) % 1;
    const col = Math.floor((1 - f.scanX) * (W - 1)); // mirror so the scan sweeps left->right on screen
    const v = this.osc.length, mean = sumL / n;
    let tot = 0;
    for (let i = 0; i < v; i++) {
      const y0 = Math.floor(((v - 1 - i) / v) * H), y1 = Math.floor(((v - i) / v) * H);
      let s = 0;
      for (let y = y0; y < y1; y++) for (let dx = -1; dx <= 1; dx++) s += this.lum[y * W + clamp(col + dx, 0, W - 1)];
      const b = s / ((y1 - y0) * 3);
      const val = clamp((b - mean) * 3 + b * 0.35);
      f.column[i] = val; tot += val * val;
    }
    const norm = 1 / Math.max(1, Math.sqrt(tot) * 1.2);
    const t = this.e.now;
    for (let i = 0; i < v; i++) this.osc[i].g.gain.setTargetAtTime(f.column[i] * norm * 0.12 * gainScale, t, 0.04);
    this.pan.pan.setTargetAtTime(f.scanX * 1.6 - 0.8, t, 0.05);
    return f;
  }
}
