// WebGL2 renderer: scenes -> feedback -> bloom -> post. Also owns the Chladni mode model.
import { createGL, program, texture, target, bindTex, drawTo } from './gl.js';
import * as SH from './shaders.js';

export const SCENES = ['dunes', 'cymatics', 'pulsar', 'horizon', 'esper'];

// Feedback character per scene: [decay, zoom, rot, warp]
const FEEL = {
  dunes: [0.35, 1.0, 0.0, 0.0],
  cymatics: [0.78, 1.0, 0.0, 0.2],
  pulsar: [0.12, 1.0, 0.0, 0.0],
  horizon: [0.6, 1.0, 0.0, 0.1],
  esper: [0.4, 1.003, 0.0, 0.5],
};

// ---- Chladni eigenmode table ----
function mcmahon(n, s) { // s-th zero of J_n (asymptotic)
  const b = (s + n / 2 - 0.25) * Math.PI;
  const mu = 4 * n * n;
  return b - (mu - 1) / (8 * b) - (4 * (mu - 1) * (7 * mu - 31)) / (3 * Math.pow(8 * b, 3));
}
function modeTable(plate) {
  const out = [];
  if (plate === 0) {
    for (let n = 1; n <= 14; n++) for (let m = n + 1; m <= 15; m++) {
      const lam = n * n + m * m;
      // the ± pair is degenerate on an ideal plate; real plates split them apart
      out.push({ a: n, b: m, w: -1, lam: lam * 0.95, label: `${n},${m}−` });
      out.push({ a: n, b: m, w: 1, lam: lam * 1.05, label: `${n},${m}+` });
    }
  } else {
    for (let n = 0; n <= 9; n++) for (let s = 1; s <= 5; s++) {
      const k = n === 0 && s === 1 ? 2.405 : mcmahon(n, s);
      if (k < 24) out.push({ a: n, b: k, w: Math.random() * 6.28, lam: k * k, label: `n${n} s${s}` });
    }
  }
  for (const md of out) { md.hz = 18 * md.lam; md.amp = 0; }
  return out;
}

export class Visuals {
  constructor(canvas) {
    this.canvas = canvas;
    const { gl, floatRT } = createGL(canvas);
    this.gl = gl; this.floatRT = floatRT;
    this.hdr = floatRT
      ? { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }
      : { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
    this.vao = gl.createVertexArray();
    this.P = {
      field: program(gl, SH.FS_FIELD), sand: program(gl, SH.FS_SAND), sandDraw: program(gl, SH.FS_SAND_DRAW, SH.VS_SAND),
      plate: program(gl, SH.FS_PLATE), pulsar: program(gl, SH.FS_PULSAR), horizon: program(gl, SH.FS_HORIZON),
      esper: program(gl, SH.FS_ESPER), dunes: program(gl, SH.FS_DUNES), feedback: program(gl, SH.FS_FEEDBACK), bright: program(gl, SH.FS_BRIGHT),
      blur: program(gl, SH.FS_BLUR), post: program(gl, SH.FS_POST),
    };
    // particle state (needs float render targets)
    this.S = 640; // 409,600 grains
    const S = this.S, init = new Float32Array(S * S * 4);
    for (let i = 0; i < S * S; i++) { init[i * 4] = Math.random() * 2 - 1; init[i * 4 + 1] = Math.random() * 2 - 1; }
    const st = { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST };
    this.state = floatRT ? [target(gl, S, S, { ...st, data: init }), target(gl, S, S, st)] : null;
    this.fieldRT = target(gl, 384, 384, { ...this.hdr, filter: gl.LINEAR });
    this.specTex = texture(gl, 128, 1, { internal: gl.R16F, format: gl.RED, type: gl.FLOAT });
    this.histTex = texture(gl, 128, 64, { internal: gl.R16F, format: gl.RED, type: gl.FLOAT });
    this.slowTex = texture(gl, 128, 1, { internal: gl.R16F, format: gl.RED, type: gl.FLOAT });
    this.slow = new Float32Array(128); this.travel = 0;
    this.camTex = texture(gl, 2, 2);
    this.head = 0; this.histAcc = 0;

    this.p = { scene: 'dunes', trails: 1, warp: 1, bloom: 1, glitch: 0.6, ca: 1, grain: 0.06, scan: 1, flashAmt: 1, bg: 0, plate: 0, chaos: 1, exposure: 1.1 };
    this.palette = new Float32Array(12);
    this.setPalette(['#05040a', '#3a0ca3', '#f72585', '#4cc9f0']);
    this.plate = -1; this.setPlate(0);
    this.flash = 0; this.glitchPulse = 0; this.modeLabel = '';
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setPalette(hexes) {
    hexes.forEach((h, i) => {
      const v = parseInt(h.slice(1), 16);
      this.palette[i * 3] = ((v >> 16) & 255) / 255;
      this.palette[i * 3 + 1] = ((v >> 8) & 255) / 255;
      this.palette[i * 3 + 2] = (v & 255) / 255;
    });
  }
  setPlate(pl) {
    if (pl === this.plate) return;
    this.plate = pl; this.modes = modeTable(pl);
    this.modes[Math.floor(Math.random() * 12)].amp = 1;
  }

  resize() {
    // pixel budget (~2.1 MP): big fullscreen displays render a bit lower and get upscaled
    const gl = this.gl, dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.1e6 / (innerWidth * innerHeight)));
    const w = (this.w = Math.max(2, Math.floor(innerWidth * dpr)));
    const h = (this.h = Math.max(2, Math.floor(innerHeight * dpr)));
    this.canvas.width = w; this.canvas.height = h;
    const o = { ...this.hdr, filter: gl.LINEAR };
    this.sceneRT = target(gl, w, h, o);
    this.fb = [target(gl, w, h, o), target(gl, w, h, o)];
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    this.bl = [target(gl, bw, bh, o), target(gl, bw, bh, o)];
  }

  // Driven damped oscillator response of every plate mode to the strongest spectral peaks.
  updateModes(peaks, dt) {
    const Q = 16;
    let best = null;
    for (const md of this.modes) {
      let drive = 0;
      for (const pk of peaks) {
        const r = pk.hz / md.hz;
        drive += pk.a / Math.sqrt((1 - r * r) ** 2 + (r / Q) ** 2);
      }
      const target = Math.min(1, drive / Q);
      md.amp += (target - md.amp) * (1 - Math.exp(-dt * (target > md.amp ? 3 : 0.5)));
      if (!best || md.amp > best.amp) best = md;
    }
    const top = [...this.modes].sort((a, b) => b.amp - a.amp).slice(0, 4);
    // weights: dominant mode leads, weaker ones distort it (squared so they stay subtle); sum to 1
    const mx = Math.max(1e-6, top[0].amp);
    const w = top.map((md) => (md.amp / mx) ** 2);
    const sw = w.reduce((a, b) => a + b, 0) || 1;
    this.modeVec = new Float32Array(16);
    top.forEach((md, i) => this.modeVec.set([md.a, md.b, w[i] / sw, md.w], i * 4));
    this.modeLabel = best ? `${best.label} · ${Math.round(best.hz)} Hz` : '';
    this.modeHz = best ? best.hz : 0;
  }

  quad() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  render(dt, time, L, x) {
    const gl = this.gl, p = this.p, pal = this.palette;
    const f = L.f;
    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);
    // spectrum + history textures
    gl.bindTexture(gl.TEXTURE_2D, this.specTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RED, gl.FLOAT, L.vis);
    const ks = 1 - Math.exp(-dt / 0.8); // slow spectrum for things that should breathe, not twitch
    for (let i = 0; i < 128; i++) this.slow[i] += (L.vis[i] - this.slow[i]) * ks;
    gl.bindTexture(gl.TEXTURE_2D, this.slowTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RED, gl.FLOAT, this.slow);
    this.travel += dt * (0.02 + 0.05 * f.energy);
    this.histAcc += dt;
    const rowDt = 1 / 22;
    while (this.histAcc > rowDt) {
      this.histAcc -= rowDt;
      this.head = (this.head + 1) % 64;
      gl.bindTexture(gl.TEXTURE_2D, this.histTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.head, 128, 1, gl.RED, gl.FLOAT, L.vis);
    }
    const res = [this.w, this.h], aspect = this.w / this.h;
    const onset = f.onset;
    this.flash = Math.max(this.flash * Math.exp(-dt * 6), onset > 0.6 ? onset * 0.5 : 0);
    if (f.onsetPulse && f.onsetPulse > 0.4) this.glitchPulse = 1;
    this.glitchPulse *= Math.exp(-dt * 5);

    let scene = p.scene;
    if (scene === 'cymatics' && !this.state) scene = 'pulsar';
    drawTo(gl, this.sceneRT);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);

    if (scene === 'cymatics') {
      this.setPlate(p.plate);
      this.updateModes(x.peaks, dt);
      drawTo(gl, this.fieldRT);
      this.P.field.use({ modes: this.modeVec, plate: this.plate, aspect });
      this.quad();
      const energy = Math.min(1, f.energy * 1.4 + x.tone * 0.6);
      const kick = p.chaos * (0.06 + 1.7 * energy * energy + onset * 2.2);
      drawTo(gl, this.state[1]);
      this.P.sand.use({
        state: bindTex(gl, 0, this.state[0].tex), field: bindTex(gl, 1, this.fieldRT.tex),
        time, dt: Math.min(dt, 1 / 30), kick, slide: 0.12 + 0.12 * energy, respawn: 0.0003 + onset * 0.004, aspect,
      });
      this.quad();
      this.state.reverse();
      const scale = [1, 1]; // the plate is the whole screen
      drawTo(gl, this.sceneRT);
      this.P.plate.use({ field: bindTex(gl, 0, this.fieldRT.tex), glow: 0.12, energy, bg: p.bg, pal });
      this.quad();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      this.P.sandDraw.use({
        state: bindTex(gl, 0, this.state[0].tex), S: this.S, scale,
        psize: Math.max(1, this.h / 900), gain: 0.045 * (this.h / 1000) + 0.015, pal,
      });
      gl.drawArrays(gl.POINTS, 0, this.S * this.S);
      gl.disable(gl.BLEND);
    } else if (scene === 'pulsar') {
      this.P.pulsar.use({ hist: bindTex(gl, 0, this.histTex), head: this.head, frac: this.histAcc / rowDt, energy: f.energy, onset, bg: p.bg, res, pal });
      this.quad();
    } else if (scene === 'horizon') {
      this.P.horizon.use({ spec: bindTex(gl, 0, this.specTex), time, energy: f.energy, bass: f.bass, onset, res, pal });
      this.quad();
    } else if (scene === 'dunes') {
      this.P.dunes.use({
        slow: bindTex(gl, 0, this.slowTex), time, energy: f.energy, bass: f.bass, high: f.high, onset,
        travel: this.travel, res, pal,
      });
      this.quad();
    } else if (scene === 'esper') {
      const cam = x.cam;
      const has = cam && cam.ready && cam.video.readyState >= 2;
      gl.bindTexture(gl.TEXTURE_2D, this.camTex);
      if (has) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cam.video);
      this.P.esper.use({
        cam: bindTex(gl, 0, this.camTex), spec: bindTex(gl, 1, this.specTex), hasCam: has ? 1 : 0,
        scanX: x.scanX, time, energy: f.energy, onset, res,
        camRes: has ? [cam.video.videoWidth || 640, cam.video.videoHeight || 480] : [640, 480],
        motion: x.motion, pal,
      });
      this.quad();
    }

    // feedback (video-feedback trails)
    const [d0, z0, r0, w0] = FEEL[scene];
    const decay = Math.min(0.97, d0 * p.trails);
    drawTo(gl, this.fb[1]);
    this.P.feedback.use({
      scene: bindTex(gl, 0, this.sceneRT.tex), prev: bindTex(gl, 1, this.fb[0].tex),
      decay, zoom: z0 + (p.warp - 1) * 0.004 + f.bass * 0.006 * p.warp * (scene === 'cymatics' ? 0.25 : 1), rot: r0 + 0.0015 * p.warp * Math.sin(time * 0.05),
      warp: w0 * p.warp * (1 + f.energy * 2), time, bass: f.bass, res, pal,
      bg: scene === 'cymatics' || scene === 'pulsar' ? p.bg : 0, selfBase: scene === 'dunes' ? 1 : 0,
    });
    this.quad();
    this.fb.reverse();

    // bloom
    const [b0, b1] = this.bl;
    drawTo(gl, b0);
    this.P.bright.use({ src: bindTex(gl, 0, this.fb[0].tex), texel: [1 / this.w, 1 / this.h], lo: p.bloomLo ?? 0.35, pal });
    this.quad();
    for (const s of [1, 2.5]) {
      drawTo(gl, b1);
      this.P.blur.use({ src: bindTex(gl, 0, b0.tex), dir: [s / b0.w, 0], pal }); this.quad();
      drawTo(gl, b0);
      this.P.blur.use({ src: bindTex(gl, 0, b1.tex), dir: [0, s / b0.h], pal }); this.quad();
    }

    // post to screen
    drawTo(gl, null, this.w, this.h);
    this.P.post.use({
      img: bindTex(gl, 0, this.fb[0].tex), bloom: bindTex(gl, 1, b0.tex), time,
      ca: p.ca * (0.4 + f.energy * 2 + this.glitchPulse * 3), bloomAmt: 0.9 * p.bloom, grain: p.grain,
      glitch: p.glitch * this.glitchPulse, exposure: p.exposure, flash: this.flash * p.flashAmt, scan: p.scan, res, pal,
    });
    this.quad();
  }
}
