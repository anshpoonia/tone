// Small WebGL2 helpers.
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('This needs WebGL 2.');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This needs floating point render targets.');
  return gl;
}

export class Program {
  constructor(gl, vert, frag, name = '') {
    this.gl = gl; this.name = name; this.p = gl.createProgram(); this.units = {}; this.loc = {};
    this.sh = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, '#version 300 es\n' + src); gl.compileShader(s); gl.attachShader(this.p, s); return s; });
    gl.linkProgram(this.p);
  }
  check() {
    const { gl, p } = this; if (gl.getProgramParameter(p, gl.LINK_STATUS)) { this.find(); return this; }
    const log = this.sh.map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(p); throw new Error(`${this.name}: ${log}`);
  }
  find() {
    const { gl, p } = this; let unit = 0; gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), n = u.name.replace('[0]', ''), l = gl.getUniformLocation(p, u.name); this.loc[n] = { l, t: u.type, size: u.size }; if (u.type === gl.SAMPLER_2D) { this.units[n] = unit; gl.uniform1i(l, unit++); } }
  }
  use(set) { this.gl.useProgram(this.p); return this.set(set); }
  set(set) {
    const { gl } = this;
    for (const k in set) {
      const u = this.loc[k], v = set[k]; if (!u || v === undefined) continue;
      switch (u.t) {
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + this.units[k]); gl.bindTexture(gl.TEXTURE_2D, v.tex ?? v); break;
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
        case gl.INT: gl.uniform1i(u.l, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break;
      }
    }
    return this;
  }
}

export function texture(gl, w, h, { internal = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, data = null } = {}) {
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return { tex, w, h, internal, format, type };
}

export function target(gl, w, h, specs, depth = false) {
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const tex = specs.map((s) => texture(gl, w, h, s));
  tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  let rb = null; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb); }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + s);
  return { fb, w, h, tex: tex[0].tex, all: tex, free() { gl.deleteFramebuffer(fb); tex.forEach((t) => gl.deleteTexture(t.tex)); if (rb) gl.deleteRenderbuffer(rb); } };
}

export function mesh(gl, attrs, index) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  for (const [loc, data, size] of attrs) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  return { vao, n: index.length, draw(k = 1) { gl.bindVertexArray(vao); if (k > 1) gl.drawElementsInstanced(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0, k); else gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0); } };
}

export function grid(gl, nu, nv) {
  const p = new Float32Array((nu + 1) * (nv + 1) * 2), ix = []; for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p[k++] = i / nu; p[k++] = j / nv; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, c, b, d, c); } return mesh(gl, [[0, p, 2]], new Uint32Array(ix));
}

export const FULL = `out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

// Vectors and matrices (column major), just enough for one alien.
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const basis = (x, y, z, t = [0, 0, 0]) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...t, 1]);
export const euler = ([x, y, z], t = [0, 0, 0]) => { const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z); return basis([cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz], [-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz], [sy * cx, -sx, cy * cx], t); };
export const point = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export const dir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
export const inverseRigid = (m) => { const x = [m[0], m[4], m[8]], y = [m[1], m[5], m[9]], z = [m[2], m[6], m[10]], t = [m[12], m[13], m[14]]; const o = basis(x, y, z); o[12] = -dot([m[0], m[1], m[2]], t); o[13] = -dot([m[4], m[5], m[6]], t); o[14] = -dot([m[8], m[9], m[10]], t); return o; };
export function camera(eye, at, fov, aspect, roll = 0, near = 0.1, far = 120) {
  const z = unit(sub(eye, at)); let x = unit(cross([Math.sin(roll), Math.cos(roll), 0], z)); const y = cross(z, x), view = inverseRigid(basis(x, y, z, eye)), f = 1 / Math.tan(fov / 2), p = new Float32Array(16);
  p[0] = f / aspect; p[5] = f; p[10] = (far + near) / (near - far); p[11] = -1; p[14] = (2 * far * near) / (near - far); return { vp: mul(p, view), view, eye };
}
