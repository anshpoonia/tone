// The stage that every theme except the comic is played on. A theme brings scenes, colours and a way of
// changing between them. This brings light that can be brighter than white, and the camera, and the wall.
import { Program, target, FULL } from './gl.js';
import { DECK, FIGURE_V, TUBE_V } from './cast.glsl.js';
import { CAST, NAMES as WHO } from './cast.js';
import { CHAINS } from './alien.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const palette = (name, ...c) => ({ name, colors: c.map(hex), flat: new Float32Array(c.map(hex).flat()) });
export const linear = (p) => ({ ...p, flat: p.flat.map((v) => v ** 2.2) });

// For every full-screen scene. vP: middle of the picture is 0, top is 1. vUv: 0 to 1.
export const SCENE = `${DECK}
in vec2 vP,vUv; uniform sampler2D uLong; uniform float uChroma[12],uNow,uAge,uCalm,uSince,uDropped,uBar,uPx,uFlash; uniform vec4 uRip[8]; out vec4 o;
#define PI 3.14159265
// seconds ago, up to eighty: loudness, bass, middle, treble
vec4 lng(float age){ return texture(uLong,vec2((uNow-max(age,0.))*3./256.-.004,.5)); }
float mir(float x){ return abs(fract(x)*2.-1.); }
float hash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fog3(vec3 p){ return .5*noise3(p)+.27*noise3(p*2.1+7.)+.14*noise3(p*4.3+3.)+.07*noise3(p*8.7); }
vec3 ramp(float x){ x=clamp(x,0.,1.)*3.; return x<1.?mix(MAIN,ACCENT,x):x<2.?mix(ACCENT,POP,x-1.):mix(POP,SKIN,x-2.); }
`;
export const LINE_V = `precision highp float; layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform vec3 uEye; out vec3 vW,vD; out vec2 vQ; flat out vec4 vC; void main(){ vec2 q=vec2(gl_VertexID>>1,(gl_VertexID&1)*2-1); vec3 p=mix(aA.xyz,aB.xyz,q.x), d=normalize(aB.xyz-aA.xyz+1e-5), s=normalize(cross(d,uEye-p)+1e-6); p+=s*q.y*mix(aA.w,aB.w,q.x)*3.; vW=p; vD=d; vQ=q*vec2(1.,3.); vC=aC; gl_Position=uVP*vec4(p,1.); }`;
export const SCENE_V = `precision highp float; uniform float uAsp; out vec2 vP,vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vP=vec2(p.x*uAsp,p.y); vUv=p*.5+.5; gl_Position=vec4(p,.9999,1.); }`;
const QUAD_V = 'precision highp float;' + FULL;
const DOWN_F = `precision highp float; in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uTexel; out vec4 o; void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++) c+=min(texture(uSrc,vUv+(vec2(x,y)*2.-1.)*uTexel).rgb,vec3(40.)); o=vec4(c*.25,1.); }`;
const UP_F = `precision highp float; in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uK; out vec4 o; void main(){ vec3 c=texture(uSrc,vUv).rgb*4.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uSrc,vUv+vec2(x,y)*uTexel).rgb*(x==0||y==0?(x==0&&y==0?0.:2.):1.); o=vec4(c/16.*uK,1.); }`;
const COPY_F = `precision highp float; in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPart; out vec4 o; void main(){ o=vec4(texture(uSrc,vUv*uPart).rgb,1.); }`;
// Develop: bloom and grade from the theme, then whatever is left of the last scene.
const DEVELOP = (grade, change) => `${SCENE}
uniform sampler2D uHdr,uBloom,uSnap; uniform float uMix; uniform vec2 uSize; ${grade}
${change ?? 'vec3 turn(vec3 now,vec3 was,vec2 uv,float k){ return mix(was,now,k); }'}
void main(){ vec3 c=grade(texture(uHdr,vUv).rgb,texture(uBloom,vUv).rgb,vUv); if(uMix<1.) c=turn(c,texture(uSnap,vUv).rgb,vUv,uMix); o=vec4(c,0.); }`;

export class World {
  constructor(press) { this.press = press; this.gl = press.gl; this.P = {}; this.palette = 0; this.rips = new Float32Array(32); this.ripK = 0; this.cutAt = -99; this.since = -9; this.scene = null; this.used = []; this.until = 0; this.lastNote = 0; this.stale = 'first'; this.dressedAt = 0; }
  // Subclasses: static title, palettes, scenes, bars, mixTime, grade, change, extra(gl programs)
  get D() { return this.constructor; }
  static keys() { return Object.keys(this.scenes); }
  build() {
    return (this.built ??= (() => {
      const { gl, D, P } = this, p = (n, v, f) => (P[n] = new Program(gl, v, f, D.id + ':' + n)); for (const [k, s] of Object.entries(D.scenes)) if (s.frag) p('@' + k, SCENE_V, SCENE + s.frag); for (const [k, [v, f]] of Object.entries(D.programs ?? {})) p(k, v, f);
      p('develop', `precision highp float; out vec2 vUv,vP; uniform float uAsp; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; vP=vec2((p.x*2.-1.)*uAsp,p.y*2.-1.); gl_Position=vec4(p*2.-1.,0.,1.); }`, DEVELOP(D.grade, D.change)); p('down', QUAD_V, DOWN_F); p('up', QUAD_V, UP_F); p('copy', QUAD_V, COPY_F); this.init?.(); return this.press.settle(Object.values(P)).then(() => (this.ready = true));
    })());
  }
  free() { const { gl } = this; if (this.soft) { gl.deleteFramebuffer(this.soft.fb); this.soft.rb.forEach((b) => gl.deleteRenderbuffer(b)); this.soft = null; } this.hdr?.free(); this.low?.free(); this.snap?.free(); this.bloom?.forEach((b) => b.free()); this.hdr = this.low = this.snap = this.bloom = null; this.w = 0; }
  resize() {
    const { gl, press } = this, { w, h } = press; if (this.w === w && this.h === h) return; this.free(); this.w = w; this.h = h; const F = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
    this.hdr = target(gl, w, h, [F], true); this.low = target(gl, w >> 1, h >> 1, [F]); this.snap = target(gl, w, h, [{}]); this.bloom = [2, 4, 8, 16, 32, 64].map((s) => target(gl, Math.max(2, Math.ceil(w / s)), Math.max(2, Math.ceil(h / s)), [F])); this.cutAt = -99;
    // Solid things need clean edges: draw four samples per pixel, then average.
    if (this.D.msaa) { const n = Math.min(this.D.msaa, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0); if (n > 1) { const fb = gl.createFramebuffer(), rb = [gl.RGBA16F, gl.DEPTH24_STENCIL8].map((f) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return b; }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb[1]); this.soft = { fb, rb, w, h }; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(fb); rb.forEach((b) => gl.deleteRenderbuffer(b)); this.soft = null; } } }
  }

  // ---- which scene, and for how long
  choose(show) { const only = show.opts.only[this.D.id]; if (only) return only; const all = this.D.keys(), mood = this.D.mood?.(show) ?? all, fresh = mood.filter((k) => !this.used.includes(k)), pool = fresh.length ? fresh : mood, k = pool[Math.floor(show.rnd() * pool.length)]; this.used.push(k); if (this.used.length > Math.min(3, all.length - 2)) this.used.shift(); return k; }
  // Scenes for the wall are made the same way, only without being put on.
  make(key, show) { const r = show.rnd; return { key, born: show.now, seed: 1 + Math.floor(r() * 90), side: r() < 0.5 ? -1 : 1, a: r(), b: r(), c: r() }; }
  next(show, how, key) { const was = this.scene; if (was && how !== 'cut') this.dissolve(show.now); this.dress(show); this.put(this.make(key ?? this.choose(show), show), show); this.enter?.(this.scene, show); }
  put(scene, show) { this.scene = scene; const pace = Math.min(2, Math.max(0.3, show.opts.pace)); this.until = show.count + Math.round(((this.D.bars ?? 8) * 4) / pace); this.leave = show.now + (this.D.secs ?? 26) / pace; }
  dissolve(now) { if (this.snap) { this.copy(this.press.sheet, this.snap); this.cutAt = now; } }
  // Colours: the ones that were asked for, or others for every song and every minute or so of a long one.
  dress(show) { const asked = show.opts.paint[this.D.id], n = this.D.palettes.length; if (asked !== undefined) this.palette = asked; else if (this.stale || show.now - this.dressedAt > 75) { this.palette = this.stale === 'first' ? Math.floor(show.rnd() * n) : (this.palette + 1 + Math.floor(show.rnd() * (n - 1))) % n; this.stale = null; this.dressedAt = show.now; show.onchoice?.(); } }
  onBeat(show, bar) { if (bar === 0 && (show.count >= this.until || (show.section && show.now - this.scene.born > 9))) this.next(show); }
  drop(show) { this.next(show, 'cut'); }
  note(x, y, v, now) { this.rips.set([x, y, now, v], this.ripK * 4); this.ripK = (this.ripK + 1) % 8; }
  hearNotes(show) { const f = show.f, now = show.now; if (f.silent || f.flux < 0.3 || now - this.lastNote < 0.11) return; this.lastNote = now; this.onNote?.(f.root, Math.min(1.4, f.flux), show); }
  copy(a, b) { const { gl } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.fb); gl.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

  // ---- drawing
  render(s, show, views) {
    const { gl, press, P, D } = this, pal = D.palettes[this.palette]; this.resize(); press.t = s.time; const q = press.clock(), asp = this.w / this.h; if (!this.scene) this.next(show, 'cut'); this.s = s; this.show = show;
    const U = (this.U = { ...press.uniforms(s, pal.flat), uLong: press.T.long, uNow: s.time, uCalm: s.calm, uSince: s.time - this.since, uDropped: s.time - s.dropT, uFlash: s.flash ?? 1, uBar: s.beat / 4, uRip: this.rips, uAsp: asp, uPx: 2 / this.h }); this.walled = !!views; this.tick?.(s, show);
    const out = (this.out = this.soft ?? this.hdr); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    for (const v of views ?? [{ scene: this.scene, rect: [0, 0, 1, 1] }]) this.draw(v.scene, v.rect.map((x, i) => Math.round(x * (i % 2 ? this.h : this.w))));
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(press.none); if (this.soft) this.copy(this.soft, this.hdr);
    // Light spills: six blurs, small to large, added back together.
    const B = this.bloom, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3); B.forEach((b, i) => { const src = i ? B[i - 1] : this.hdr; gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); P.down.use({ uSrc: src, uTexel: [0.5 / src.w, 0.5 / src.h] }); tri(); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { const d = B[i - 1], src = B[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); P.up.use({ uSrc: src, uTexel: [1 / src.w, 1 / src.h], uK: D.spill ?? 0.85 }); tri(); } gl.disable(gl.BLEND);
    const k = views ? 1 : (s.time - this.cutAt) / (D.mixTime ?? 1.2); gl.bindFramebuffer(gl.FRAMEBUFFER, press.sheet.fb); gl.viewport(0, 0, this.w, this.h); P.develop.use({ ...U, uHdr: this.hdr, uBloom: B[0], uSnap: this.snap, uMix: k >= 0 && k < 1 ? k : 1, uSize: [this.w, this.h], uSeed: 3 }); tri();
    press.finish({ ...s, plain: true, ...(D.page?.(s) ?? {}) }, U, q);
  }
  draw(scene, [x, y, w, h]) {
    const { gl, press, P, D } = this, S = D.scenes[scene.key], asp = w / h, V = { ...this.U, uAsp: asp, uSeed: scene.seed, uAge: this.s.time - scene.born, uPx: 2 / h }; this.box = [x, y, w, h];
    if (S.half) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.low.fb); const lw = Math.max(2, w >> 1), lh = Math.max(2, h >> 1); gl.viewport(0, 0, lw, lh); gl.scissor(0, 0, lw, lh); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(press.none); P['@' + scene.key].use({ ...V, uPx: 4 / h, ...(S.with?.call(this, scene, asp) ?? {}) }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.fb); gl.scissor(x, y, w, h); gl.viewport(x, y, w, h); P.copy.use({ uSrc: this.low, uPart: [lw / this.low.w, lh / this.low.h] }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    else { gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); if (S.frag) { gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(press.none); P['@' + scene.key].use({ ...V, ...(S.with?.call(this, scene, asp) ?? {}) }); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    S.draw?.call(this, scene, V, asp); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  // Whoever is on tonight, in this theme's material. F and H: programs for the body and for the hair.
  figure(F, H, K, crowd = 0) {
    const { press } = this, who = press.who, M = press.troupe[who]; F.use({ ...K, uBones: press.T.bones, uCrowd: 0, uWho: who }); if (crowd) { F.set({ uCrowd: crowd, uPart: 0 }); M.crowd.draw(crowd); F.set({ uPart: 1 }); M.crowdHead.draw(crowd); F.set({ uCrowd: 0 }); if (crowd < 0) return; }
    F.set({ uPart: 0 }); M.body.draw(); F.set({ uPart: 1 }); M.head.draw(); F.set({ uPart: 2 }); M.cans.draw(); if (H) { H.use({ ...K, uTubes: press.T.tubes, uWho: who }); press.tube.draw(who ? CAST[WHO[who]].hair.length : CHAINS); }
  }
  // Lines of light. Each one: from, width there, to, width there, colour, softness.
  lines(max) { const { gl } = this, data = new Float32Array(12 * max), vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { n: 0, max, data, vao, buf, clear() { this.n = 0; }, add(a, wa, b, wb, c, k, soft = 0) { if (this.n >= max || k < 0.004) return; data.set([a[0], a[1], a[2], wa, b[0], b[1], b[2], wb, c[0] * k, c[1] * k, c[2] * k, soft], this.n++ * 12); }, draw(P, U) { if (!this.n) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, this.n * 12)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); P.use(U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); } }; }
  // The same camera as a set of rays, for scenes that are drawn pixel by pixel.
  rays(L, asp, fov) { const v = L.view, t = Math.tan(fov / 2); return { uRx: [v[0] * t, v[4] * t, v[8] * t], uRy: [v[1] * t, v[5] * t, v[9] * t], uRz: [-v[2], -v[6], -v[10]], uEye: L.eye }; }
  static body(frag) { return [FIGURE_V, `${SCENE.replace('in vec2 vP,vUv;', '')} in vec3 vR,vN,vW; in float vZ; flat in float vI; uniform int uPart,uWho; uniform vec3 uEye,uKey; uniform mat4 uView; uniform vec2 uLook; uniform float uThird,uBlink,uMouth,uJoy; ${frag}`]; }
  static hair(frag) { return [TUBE_V, `${SCENE.replace('in vec2 vP,vUv;', '')} in vec3 vN,vW; in vec2 vP; in float vZ; flat in float vK; uniform int uWho; uniform vec3 uEye,uKey; uniform mat4 uView; ${frag}`]; }
}
