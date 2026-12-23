// Sculpting: signed distance fields turned into meshes with naive surface nets.
import { mesh } from './gl.js';
const { min, max, abs, hypot, sqrt } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const cut = (a, b, k) => -join(-a, b, k);
export const ball = (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1; };
export const limb = (x, y, z, a, b, r0, r1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - r0 - (r1 - r0) * t; };
export const box = (x, y, z, a, b, c, r) => { const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r; return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r; };

// Rest pose, in units where the figure stands about 5.6 tall. Arms point down 25 degrees.
export const REST = { hip: [0.27, 2.5, 0], knee: [0.31, 1.36, 0.02], ankle: [0.33, 0.3, -0.04], pelvis: [0, 2.6, 0], chest: [0, 3.0, 0], neck: [0, 4.02, 0.02], shoulder: [0.5, 3.76, 0], elbow: [1.36, 3.36, 0], wrist: [2.22, 2.96, 0], tip: [2.6, 2.78, 0] };

export function body(x0, y, z) {
  const x = abs(x0), R = REST; let d;
  // hoodie
  d = limb(x, y, z * 1.22, [0, 2.6, 0], [0, 3.55, 0], 0.4, 0.45);
  d = join(d, limb(x, y, z * 1.1, [0, 3.62, -0.02], [0.42, 3.72, -0.02], 0.3, 0.24), 0.25);
  d = join(d, hypot(hypot(x, z * 1.15) - 0.41, (y - 2.5) * 0.8) - 0.075, 0.07);
  { const Y = y - 3.98 + z * 0.35, Z = z + 0.06; d = join(d, hypot(hypot(x, Z) - 0.3, Y * 0.85) - 0.15, 0.1); d = join(d, ball(x, y - 3.8, z + 0.36, 0.34, 0.3, 0.18), 0.12); }
  d = join(d, limb(x, y, z, R.shoulder, R.elbow, 0.22, 0.2), 0.12);
  d = join(d, limb(x, y, z, R.elbow, [2.08, 3.025, 0], 0.2, 0.205), 0.08);
  // hands: three fingers and a thumb
  let h = ball(x - 2.4, y - 2.87, z, 0.17, 0.13, 0.15); h = join(h, limb(x, y, z, [2.12, 3.0, 0], [2.32, 2.91, 0], 0.085, 0.09), 0.08);
  h = join(h, limb(x, y, z, [2.48, 2.84, 0.09], [2.82, 2.72, 0.17], 0.062, 0.045), 0.05); h = join(h, limb(x, y, z, [2.5, 2.83, 0], [2.88, 2.65, 0], 0.064, 0.045), 0.05); h = join(h, limb(x, y, z, [2.48, 2.83, -0.09], [2.8, 2.65, -0.16], 0.062, 0.045), 0.05);
  h = join(h, limb(x, y, z, [2.36, 2.92, 0.1], [2.52, 3.06, 0.24], 0.06, 0.045), 0.05);
  d = min(d, h);
  // trousers
  let p = ball(x, y - 2.5, z, 0.46, 0.3, 0.36); p = join(p, limb(x, y, z, R.hip, R.knee, 0.3, 0.24), 0.1); p = join(p, limb(x, y, z, R.knee, [0.33, 0.52, -0.03], 0.24, 0.27), 0.08); p = join(p, hypot(hypot(x - 0.33, z + 0.03) - 0.2, (y - 0.42) * 0.8) - 0.09, 0.05); d = join(d, p, 0.04);
  // sneakers, chunky
  let s = join(ball(x - 0.34, y - 0.2, z - 0.26, 0.2, 0.17, 0.3), ball(x - 0.33, y - 0.26, z + 0.06, 0.18, 0.25, 0.24), 0.1); s = join(s, box(x - 0.34, y - 0.075, z - 0.14, 0.23, 0.085, 0.47, 0.07), 0.025);
  return min(d, max(s, -y));
}

// The head lives in its own space, origin at the neck joint.
export function head(x0, y, z) {
  const x = abs(x0); let d = ball(x, y - 0.8, z + 0.08, 0.57, 0.63, 0.66); d = join(d, ball(x, y - 0.47, z - 0.14, 0.42, 0.42, 0.43), 0.28);
  d = join(d, limb(x, y, z, [0, -0.2, 0], [0, 0.3, 0], 0.19, 0.2), 0.12);
  d = join(d, limb(x, y, z, [0.08, 0.93, 0.54], [0.42, 0.98, 0.3], 0.05, 0.05), 0.16); // brow
  d = cut(d, ball(x - 0.25, y - 0.72, z - 0.62, 0.2, 0.13, 0.12), 0.08); return d;
}
export function cans(x0, y, z) {
  const x = abs(x0); let d = max(hypot(y - 0.7, z) - 0.29, abs(x - 0.63) - 0.12); d = join(d, max(hypot(y - 0.7, z) - 0.2, abs(x - 0.76) - 0.07), 0.04) - 0.03;
  const band = hypot(max(abs(hypot(x / 0.96, (y - 0.7) / 1.08) - 0.71) - 0.035, 0), max(abs(z) - 0.1, 0)) - 0.03; return min(d, y > 0.72 ? band : 9);
}

export function nets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const pos = [], ix = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const g = (a, b, e) => v[at(i + a, j + b, k + e)];
    const edge = (a0, b0, c0, a1, b1, c1) => { const p = g(a0, b0, c0), q = g(a1, b1, c1); if (p < 0 !== q < 0) { const t = p / (p - q); sx += a0 + (a1 - a0) * t; sy += b0 + (b1 - b0) * t; sz += c0 + (c1 - c0) * t; c++; } };
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (c) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h); }
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const nor = new Float32Array(pos.length), e = h * 0.6;
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; }
  return { pos: new Float32Array(pos), nor, ix: new Uint32Array(ix) };
}

// Bones: 0 pelvis 1 chest | 2-4 arm +x | 5-7 arm -x | 8-10 leg +x | 11-13 leg -x. Two influences per vertex.
export function weigh(pos) {
  const n = pos.length / 3, bone = new Float32Array(n * 4), S = REST.shoulder, D = [0.9067, -0.4217];
  for (let i = 0; i < n; i++) {
    const x0 = pos[i * 3], y = pos[i * 3 + 1], x = abs(x0), side = x0 > 0 ? 0 : 3; let a = 0, b = 1, w = 0;
    const s = (x - S[0]) * D[0] + (y - S[1]) * D[1], q = abs((x - S[0]) * -D[1] + (y - S[1]) * D[0]);
    if (y > 2.4 && x > 0.4 && s > -0.12 && q < 0.42) {
      if (s < 0.45) { a = 1; b = 2 + side; w = step(-0.1, 0.22, s) * step(0.42, 0.26, q); } else if (s < 1.42) { a = 2 + side; b = 3 + side; w = step(0.8, 1.1, s); } else { a = 3 + side; b = 4 + side; w = step(1.84, 1.98, s); }
    } else if (y < 2.62) {
      if (y > 1.9) { a = 0; b = 8 + side; w = step(2.6, 2.25, y) * step(-0.02, 0.14, x); if (y > 2.42 && hypot(x, pos[i * 3 + 2]) > 0.36) w *= 0.25; } else if (y > 0.8) { a = 8 + side; b = 9 + side; w = step(1.54, 1.18, y); } else { a = 9 + side; b = 10 + side; w = step(0.46, 0.3, y); }
    } else { a = 0; b = 1; w = step(2.62, 3.25, y); }
    bone.set([a, b, w, 0], i * 4);
  }
  return bone;
}

export function sculpt(gl) {
  const make = (m, bones) => mesh(gl, [[0, m.pos, 3], [1, m.nor, 3], [2, bones ?? new Float32Array((m.pos.length / 3) * 4), 4]], m.ix);
  const fine = nets(body, [-3.05, -0.08, -0.75], [3.05, 4.35, 0.95], 0.052), rough = nets(body, [-3.1, -0.15, -0.8], [3.1, 4.4, 1], 0.115);
  const hd = nets(head, [-0.75, -0.3, -0.95], [0.75, 1.6, 0.8], 0.036), hc = nets(cans, [-0.95, 0.3, -0.4], [0.95, 1.6, 0.4], 0.034), hr = nets((x, y, z) => min(head(x, y, z), cans(x, y, z)), [-1, -0.35, -1], [1, 1.65, 0.85], 0.095);
  return { body: make(fine, weigh(fine.pos)), crowd: make(rough, weigh(rough.pos)), head: make(hd), cans: make(hc), crowdHead: make(hr), size: [fine, rough, hd, hc, hr].map((m) => m.ix.length / 3) };
}
