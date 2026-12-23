// The printing press: draws every panel's art, inks it, prints it, and shows the page.
import { context, Program, texture, target, grid, mesh, camera, FULL } from './gl.js';
import { sculpt } from './sculpt.js';
import { CHAINS, NODES, ROWS, BONES } from './alien.js';
import * as C from './cast.glsl.js';
import { BACK_V, BACKS, DYE } from './backs.glsl.js';
import * as Q from './print.glsl.js';
import { TROUPE_F, HAIR_F } from './cast.more.glsl.js';
import { MORE_BACKS } from './backs.more.glsl.js';
import { PRINT2_F } from './print.more.glsl.js';
import { CAST, NAMES as WHO, carve } from './cast.js';

const HIST = 128;
export class Press {
  constructor(canvas) {
    const gl = (this.gl = context(canvas)); this.canvas = canvas; gl.getExtension('OES_texture_float_linear'); this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.gpu = 0; this.maxPixels = 2.1e6; this.scale = 1;
    const p = (n, v, f) => new Program(gl, v, f, n), full = 'precision highp float;' + FULL;
    this.P = { flat: p('flat', Q.FLAT_V, Q.FLAT_F), figure: p('figure', C.FIGURE_V, C.FIGURE_F), tube: p('tube', C.TUBE_V, C.TUBE_F), blob: p('blob', C.BLOB_V, C.BLOB_F), knot: p('knot', C.KNOT_V, C.KNOT_F), word: p('word', Q.SPRITE_V, Q.WORD_F), splat: p('splat', Q.SPRITE_V, Q.SPLAT_F), print: p('print', full, Q.PRINT_F), down: p('down', full, Q.DOWN_F), page: p('page', full, Q.PAGE_F), dye: p('dye', full, DYE), copy: p('copy', full, 'precision highp float; in vec2 vUv; uniform sampler2D uSrc; out vec4 o; void main(){ o=vec4(texture(uSrc,vec2(vUv.x,1.-vUv.y)).rgb,0.); }') };
    this.B = Object.fromEntries(Object.entries(BACKS).map(([k, f]) => [k, p(k, BACK_V, f)]));
    const half = (w, h, o = {}) => texture(gl, w, h, { internal: gl.R16F, format: gl.RED, type: gl.FLOAT, ...o }), data = (w, h) => texture(gl, w, h, { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST });
    this.T = { spec: half(48, HIST, { wrap: gl.CLAMP_TO_EDGE }), wave: half(256, 4), raw: half(1024, 1), bones: data(BONES * 4, ROWS), tubes: data(NODES, CHAINS), long: texture(gl, 256, 1, { internal: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT, wrap: gl.REPEAT }) }; for (let k = 0; k < 256; k++) this.remember(k / 3, 0.18 + 0.12 * Math.sin(k * 0.21) * Math.sin(k * 0.05), 0.2, 0.2, 0.1);
    gl.bindTexture(gl.TEXTURE_2D, this.T.spec.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 48, HIST, gl.RED, gl.FLOAT, new Float32Array(48 * HIST)); this.row = 0; this.lastRow = 0;
    for (const [t, w, h] of [[this.T.wave, 256, 4], [this.T.raw, 1024, 1]]) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, new Float32Array(w * h)); }
    this.none = gl.createVertexArray(); this.poly = gl.createVertexArray(); gl.bindVertexArray(this.poly); this.polyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.polyBuf); gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.meshes = sculpt(gl); this.tube = grid(gl, 12, 44); this.ball = grid(gl, 180, 110); this.line = grid(gl, 7, 620);
    const D = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, wrap: gl.MIRRORED_REPEAT }; this.dye = [target(gl, 480, 300, [D]), target(gl, 480, 300, [D])]; for (const d of this.dye) { gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    this.turnAt = -9; this.t = 0; this.queries = []; this.who = 0; this.troupe = [this.meshes]; this.carving = {};
  }
  // Not needed for the first page, so these are compiled while it is already on screen.
  more() {
    return (this.extra ??= (() => { const { gl, P, B } = this, p = (n, v, f) => new Program(gl, v, f, n), M = { troupe: p('troupe', C.FIGURE_V, TROUPE_F), hair: p('hair', C.TUBE_V, HAIR_F), print2: p('print2', 'precision highp float;' + FULL, PRINT2_F) }, K = Object.fromEntries(Object.entries(MORE_BACKS).map(([k, f]) => [k, p(k, BACK_V, f)])); return this.settle([...Object.values(M), ...Object.values(K)]).then(() => { Object.assign(P, M); Object.assign(B, K); }); })());
  }
  // Wait for a list of programs without holding up a single frame.
  settle(all) { const { gl } = this, ext = gl.getExtension('KHR_parallel_shader_compile'), left = [...all]; return new Promise((ok, no) => { const go = () => { try { const t = performance.now(); while (left.length && performance.now() - t < 4) { if (ext && !gl.getProgramParameter(left[0].p, ext.COMPLETION_STATUS_KHR)) break; left.shift().check(); } left.length ? setTimeout(go, 20) : ok(); } catch (e) { no(e); } }; go(); }); }
  // Sculpt someone else, in a worker where there is one.
  sculpt(name) {
    const i = WHO.indexOf(name); if (i < 1) return Promise.resolve(0);
    return (this.carving[name] ??= new Promise((ok) => {
      const done = (m) => { const { gl } = this, make = (d) => mesh(gl, [[0, d.pos, 3], [1, d.nor, 3], [2, d.bone, 4]], d.ix); this.troupe[i] = Object.fromEntries(Object.entries(m).map(([k, d]) => [k, make(d)])); ok(i); }, here = () => setTimeout(() => done(carve(name)), 30);
      try { const w = (this.hands ??= new Worker(new URL('./carve-worker.js', import.meta.url), { type: 'module' })); w.addEventListener('message', ({ data }) => data.who === name && done(data.m)); w.addEventListener('error', () => this.troupe[i] || here(), { once: true }); w.postMessage(name); } catch { here(); }
    }));
  }
  async enter(name, alien, wanted = () => true) { await this.more(); const i = await this.sculpt(name); if (!wanted()) return false; alien.become(i ? CAST[name].hair : null); alien.hang(0.03); this.who = i; this.pose(alien); return true; }
  ready() { const all = [...Object.values(this.P), ...Object.values(this.B)], ext = this.gl.getExtension('KHR_parallel_shader_compile'); return new Promise((ok, no) => { const go = () => { if (ext && !all.every((p) => this.gl.getProgramParameter(p.p, ext.COMPLETION_STATUS_KHR))) return setTimeout(go, 15); try { all.forEach((p) => p.check()); this.resize(); ok(); } catch (e) { no(e); } }; go(); }); }

  resize() {
    const { gl, canvas } = this, d = window.devicePixelRatio || 1, cw = canvas.clientWidth || 1280, ch = canvas.clientHeight || 800, k = Math.min(1, Math.sqrt(this.maxPixels / (cw * d * ch * d))) * this.scale, w = Math.max(320, Math.round(cw * d * k)), h = Math.max(200, Math.round(ch * d * k)); if (w === this.w && h === this.h) return;
    this.w = canvas.width = w; this.h = canvas.height = h; this.art?.free(); this.sheet?.free(); this.prev?.free(); this.mips?.forEach((m) => m.free());
    this.art = target(gl, w, h, [{}, { internal: gl.RGBA16F, type: gl.HALF_FLOAT, filter: gl.NEAREST }], true); this.sheet = target(gl, w, h, [{}]); this.prev = target(gl, w, h, [{}]); this.mips = [4, 8, 16, 32].map((s) => target(gl, Math.ceil(w / s), Math.ceil(h / s), [{ internal: gl.RGBA16F, type: gl.HALF_FLOAT }])); this.unit = h / 1080;
  }

  // A finished song page, handed over as a canvas.
  load(canvas) { const { gl } = this; if (this.song) gl.deleteTexture(this.song.tex); this.song = texture(gl, 4, 4); gl.bindTexture(gl.TEXTURE_2D, this.song.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }

  // New numbers from the ear.
  hear(f) {
    const { gl, T } = this; if (f.spec && f.t - this.lastRow > 1 / 30) { this.lastRow = f.t; gl.bindTexture(gl.TEXTURE_2D, T.spec.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.row % HIST, 48, 1, gl.RED, gl.FLOAT, f.spec); this.row++; }
    if (f.waves) { gl.bindTexture(gl.TEXTURE_2D, T.wave.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RED, gl.FLOAT, f.waves.subarray(0, 768)); gl.bindTexture(gl.TEXTURE_2D, T.raw.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RED, gl.FLOAT, f.waves.subarray(768)); }
  }
  pose(alien) { const { gl, T } = this; gl.bindTexture(gl.TEXTURE_2D, T.bones.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BONES * 4, ROWS, gl.RGBA, gl.FLOAT, alien.bones); gl.bindTexture(gl.TEXTURE_2D, T.tubes.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, CHAINS, gl.RGBA, gl.FLOAT, alien.tubes); this.joints = alien.state.joints; }
  turn() { const { gl } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sheet.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.prev.fb); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); this.turnAt = this.t; }

  lens(cam, asp, out) {
    const j = this.joints, base = cam.at === 'head' ? j.head : cam.at === 'chest' ? j.chest : cam.at === 'hips' ? j.hips : cam.at === 'hand' ? j.L : cam.at === 'zero' ? [0, 0, 0] : [0, 2.5, 0], still = cam.at === 'head' ? [0, 4.55, 0.1] : cam.at === 'chest' ? [0, 3.4, 0] : base, f = cam.follow ?? 0.55, at = [0, 1, 2].map((i) => still[i] + (base[i] - still[i]) * f + (cam.off?.[i] ?? 0));
    const need = cam.wide ?? 0.8, d = cam.dist * Math.max(1, need / asp), eye = [at[0] + d * Math.sin(cam.az) * Math.cos(cam.el), Math.max(at[1] + d * Math.sin(cam.el), cam.at === 'zero' ? -99 : 0.12), at[2] + d * Math.cos(cam.az) * Math.cos(cam.el)]; const c = camera(eye, at, cam.fov ?? 0.6, asp, cam.roll ?? 0);
    if (out !== 1) for (let i = 0; i < 4; i++) { c.vp[i * 4] /= out; c.vp[i * 4 + 1] /= out; } return c;
  }

  uniforms(s, colors) { const { T } = this; return { uC: colors, uSpec: T.spec, uWave: T.wave, uRow: this.row % HIST, uT: s.twos, uS: s.time, uBeat: s.beat, uKick: s.kick, uSnare: s.snare, uHat: s.hat, uBass: s.bass, uMid: s.mid, uHigh: s.high, uEnergy: s.energy, uVoice: s.voice, uTens: s.tension, uChroma: s.chroma, uBlink: s.blink, uLook: s.gaze, uMouth: s.mouth, uJoy: s.joy, uThird: s.third, uLoudness: s.energy }; }
  clock() { const { gl, timer } = this; if (!timer || this.busy) return null; const q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); this.busy = true; return q; }
  // The last minute and a half, three times a second: loudness, bass, middle, treble. The slow themes draw with it.
  remember(t, e, b, m, h) { const k = Math.floor(t * 3); if (k === this.lastLong) return; const { gl, T } = this; this.lastLong = k; gl.bindTexture(gl.TEXTURE_2D, T.long.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, ((k % 256) + 256) % 256, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array([e, b, m, h])); }
  stir(U, drops, dt) { const { gl } = this, [a, b] = this.dye; gl.disable(gl.BLEND); gl.bindVertexArray(this.none); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); this.P.dye.use({ ...U, uOld: a, uDt: Math.min(0.05, dt), uDrop: drops }); gl.drawArrays(gl.TRIANGLES, 0, 3); this.dye.reverse(); }

  render(s) {
    const { gl, P, B, T, w, h } = this, t = (this.t = s.time), look = s.look, C8 = look.flat; let q = null;
    q = this.clock();
    const U = this.uniforms(s, C8);
    gl.disable(gl.BLEND); gl.bindVertexArray(this.none);
    if (s.recap && this.song) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.sheet.fb); gl.viewport(0, 0, w, h); P.copy.use({ uSrc: this.song }); gl.drawArrays(gl.TRIANGLES, 0, 3); return this.finish(s, U, q); }
    if (s.page.panels.some((p) => p.shot.back === 'wash')) this.stir(U, s.drops, s.dt);

    // Pencils: every panel into the art buffer.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.art.fb); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.stencilMask(255); gl.depthMask(true); const g = look.gutter; gl.clearBufferfv(gl.COLOR, 0, [...g, 0.94]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 70, 0]); gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1, 0);
    const panels = s.page.panels.filter((p) => p.open > 0.01); gl.enable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); P.flat.use({}); gl.bindVertexArray(this.poly); gl.bindBuffer(gl.ARRAY_BUFFER, this.polyBuf);
    panels.forEach((p, i) => { gl.stencilFunc(gl.ALWAYS, i + 1, 255); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(p.quad.flat())); gl.drawArrays(gl.TRIANGLE_FAN, 0, 4); });
    gl.colorMask(true, true, true, true); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    panels.forEach((p, i) => {
      const xs = p.home.map((v) => v[0]), ys = p.home.map((v) => v[1]), x0 = Math.min(...xs) * w, x1 = Math.max(...xs) * w, y0 = Math.min(...ys) * h, y1 = Math.max(...ys) * h, W = x1 - x0, H = y1 - y0, asp = W / H, sh = p.shot, id = i * 8 + 1, V = { ...U, uSeed: sh.seed, uId: id, uAsp: asp };
      gl.viewport(x0, y0, W, H); gl.stencilFunc(gl.EQUAL, i + 1, 255); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); B[sh.back].use({ ...V, uInk: this.dye[0], uZoom: 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!sh.cast || sh.cast === 'none') return;
      // The hero may lean out of the frame: over gutters and earlier panels, never over later ones.
      const out = sh.out ? 1.5 : 1, L = this.lens({ ...sh.cam, az: sh.cam.az + (sh.cam.spin ?? 0) * (t - p.born) }, asp, out), key = sh.key ?? [-0.6, 0.75, 0.7], K = { ...V, uVP: L.vp, uView: L.view, uEye: L.eye, uKey: key };
      gl.viewport(x0 - (W * (out - 1)) / 2, y0 - (H * (out - 1)) / 2, W * out, H * out); gl.enable(gl.DEPTH_TEST); gl.clearBufferfv(gl.DEPTH, 0, [1]); if (sh.out) gl.stencilFunc(gl.GEQUAL, i + 1, 255);
      if (sh.cast === 'blob') { P.blob.use({ ...K, uCalm: s.calm }); this.ball.draw(); }
      else if (sh.cast === 'knot') { P.knot.use({ ...K, uRaw: T.raw, uTau: s.tau }); this.line.draw(); }
      else {
        const n = sh.cast === 'crowd' ? 91 : 0, who = this.who, M = this.troupe[who], F = (who ? P.troupe : P.figure).use({ ...K, uBones: T.bones, uCrowd: 0, uWho: who });
        if (n) { F.set({ uCrowd: n, uPart: 0 }); M.crowd.draw(n); F.set({ uPart: 1 }); M.crowdHead.draw(n); F.set({ uCrowd: 0 }); }
        F.set({ uPart: 0 }); M.body.draw(); F.set({ uPart: 1 }); M.head.draw(); F.set({ uPart: 2 }); M.cans.draw(); (who ? P.hair : P.tube).use({ ...K, uTubes: T.tubes, uWho: who }); this.tube.draw(who ? CAST[WHO[who]].hair.length : CHAINS);
      }
    });
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); gl.viewport(0, 0, w, h);
    s.sprites.forEach((z, i) => { const A = { ...U, uAt: z.at, uSpin: z.spin, uPage: w / h, uAge: z.age, uSeed: z.seed, uId: 90 + i * 1.5 }; if (z.word) P.word.use({ ...A, uWord: z.word, uLoud: z.v }); else P.splat.use({ ...A, uTint: z.tint }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });

    // Inks and plates.
    const u = this.unit; gl.bindFramebuffer(gl.FRAMEBUFFER, this.sheet.fb);
    (look.screen > 3 ? P.print2 : P.print).use({ ...U, uA: this.art.all[0], uB: this.art.all[1], uPx: [1 / w, 1 / h], uDot: look.dot * u * s.dotSize, uLine: look.line * u * s.lineSize, uSlip: s.slip.map((v) => v * u), uBoil: s.boil, uWob: look.wobble * u, uHalo: look.halo * u, uHaloC: look.haloColor, uStyle: look.screen, uMono: s.mono, uImpact: s.impact, uFade: s.fade, uGrit: look.grit, uSeed: 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.finish(s, U, q);
  }

  // Glow, then the page itself.
  finish(s, U, q) {
    const { gl, P, w, h, t } = this, { look } = s, m = this.mips; gl.bindVertexArray(this.none); if (!s.plain) m.forEach((d, i) => { const src = i ? m[i - 1] : this.sheet; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); P.down.use({ uSrc: src, uTexel: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    if (!s.plain) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = m.length - 1; i > 0; i--) { const d = m[i - 1], src = m[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); P.down.use({ uSrc: src, uTexel: [1.2 / src.w, 1.2 / src.h], uFirst: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); } } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const turn = (t - this.turnAt) / 1.5;
    P.page.use({ ...U, uPrint: this.sheet, uGlow: m[0], uPrev: this.prev, uGlowAmt: s.plain ? 0 : look.glow * s.glow, uZoom: s.zoom, uTilt: s.tilt, uShove: s.shove, uSplit: s.split, uTurn: turn > 0 && turn < 1 ? turn : 0, uAspect: w / h, uDim: s.dim }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (q) { gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.queries.push(q); }
    const f = this.queries[0]; if (f && gl.getQueryParameter(f, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(f, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(this.timer.GPU_DISJOINT_EXT)) this.gpu += (ms - this.gpu) * 0.1; gl.deleteQuery(f); this.queries.shift(); this.busy = false; }
  }
}
