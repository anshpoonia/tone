// The alien: skeleton, key poses, dances and tendrils. No drawing here, only where everything is.
import { add, sub, cross, unit, len, lerp3, dir, point, mul, euler, basis } from './gl.js';
import { REST } from './sculpt.js';

export const CHAINS = 9, NODES = 14, ROWS = 4, BONES = 15;
const BASE = { p: [0, -0.12, 0], pr: [0, 0, 0], c: [0.05, 0, 0], h: [0, 0, 0], L: [0.85, -1.45, 0.25], R: [-0.85, -1.45, 0.25], fL: [0.1, 0, 0], fR: [-0.1, 0, 0], poleL: [0.9, -0.5, -0.7], poleR: [-0.9, -0.5, -0.7] };
const KEYS = Object.keys(BASE), P = (o) => ({ ...BASE, ...o });
const flip = (v) => [-v[0], v[1], v[2]], turn = (v) => [v[0], -v[1], -v[2]];
const mirror = (q) => ({ p: flip(q.p), pr: turn(q.pr), c: turn(q.c), h: turn(q.h), L: flip(q.R), R: flip(q.L), fL: flip(q.fR), fR: flip(q.fL), poleL: flip(q.poleR), poleR: flip(q.poleL) });
const mix = (a, b, t) => { const o = {}; for (const k of KEYS) o[k] = lerp3(a[k], b[k], t); return o; };
const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

// Hands are placed relative to the middle of the shoulders, feet relative to where they rest. `step` is in beats.
export const DANCES = {
  bounce: { step: 1, snap: 0.42, drop: 0.2, nod: 0.3, both: true, poses: [
    P({ p: [-0.22, -0.34, 0], pr: [0.08, 0.3, 0.07], c: [0.18, 0.12, -0.12], h: [0.05, -0.35, 0.16], L: [0.75, -0.42, 1.25], R: [-0.95, -1.05, 0.5], fL: [0.32, 0, 0.12], fR: [-0.3, 0, -0.1] }),
    P({ p: [0.16, -0.24, 0], pr: [0.06, -0.25, -0.06], c: [0.1, -0.3, 0.14], h: [0, 0.1, -0.2], L: [0.35, 0.18, 1.4], R: [-1.05, -0.75, 0.55], fL: [0.32, 0, 0.12], fR: [-0.3, 0, -0.1] }),
    P({ p: [0, -0.5, 0], pr: [0.15, 0, 0], c: [0.3, 0, 0], h: [0.12, 0, 0.2], L: [0.3, -0.62, 0.85], R: [-0.3, -0.42, 0.95], fL: [0.36, 0, 0.05], fR: [-0.36, 0, 0.05] }),
    P({ p: [0.24, -0.26, 0], pr: [0, -0.35, -0.08], c: [-0.05, -0.2, 0.16], h: [-0.1, 0.35, -0.1], L: [1.15, 0.95, 0.55], R: [-0.7, -0.95, 0.75], fL: [0.32, 0, 0.12], fR: [-0.3, 0, -0.1] })] },
  pop: { step: 1, snap: 0.38, drop: 0.13, nod: 0.18, both: true, poses: [
    P({ p: [0.32, -0.12, 0], pr: [0, 0.12, -0.2], c: [0, 0.1, 0.26], h: [0, 0, -0.22], L: [1.05, 1.35, 0.25], R: [-0.5, -1.08, 0.22], fL: [0.12, 0, 0], fR: [-0.3, 0, 0.15], poleR: [-1, -0.1, -0.4] }),
    P({ p: [-0.3, -0.12, 0], pr: [0, -0.12, 0.2], c: [0, -0.1, -0.24], h: [0, 0.1, 0.22], L: [0.3, 1.62, 0.25], R: [-0.3, 1.62, 0.25], fL: [0.3, 0, 0.1], fR: [-0.12, 0, 0] }),
    P({ p: [0.25, -0.2, 0], pr: [0, 0.4, -0.12], c: [0.05, 0.2, 0.1], h: [0, -0.5, 0.1], L: [1.6, 0.18, 0.35], R: [-0.35, 0.05, 0.9], fL: [0.3, 0, 0], fR: [-0.25, 0, 0.1] }),
    P({ p: [0, -0.32, 0], pr: [0.05, 0, 0], c: [0.12, 0, 0], h: [-0.1, 0, 0.15], L: [1.0, 0.5, 0.55], R: [-1.0, 0.5, 0.55], fL: [0.25, 0, 0.1], fR: [-0.25, 0, 0.1], poleL: [1, -1, 0], poleR: [-1, -1, 0] })] },
  disco: { step: 1, snap: 0.36, drop: 0.12, nod: 0.12, both: false, poses: [
    P({ p: [-0.26, -0.1, 0], pr: [0, 0.2, 0.2], c: [0, 0.1, -0.24], h: [-0.15, 0.4, -0.1], L: [1.25, 1.42, 0.3], R: [-0.55, -1.02, 0.2], fL: [0.42, 0, 0.05], fR: [-0.05, 0, 0], poleR: [-1, 0, -0.5] }),
    P({ p: [0.24, -0.2, 0], pr: [0, 0.35, -0.12], c: [0.12, 0.35, 0.2], h: [0.15, -0.3, 0.1], L: [-0.55, -1.05, 0.85], R: [-0.55, -1.02, 0.2], fL: [0.42, 0, 0.05], fR: [-0.05, 0, 0], poleR: [-1, 0, -0.5] }),
    P({ p: [-0.26, -0.1, 0], pr: [0, 0.2, 0.2], c: [0, 0.1, -0.24], h: [-0.15, 0.4, -0.1], L: [1.25, 1.42, 0.3], R: [-0.55, -1.02, 0.2], fL: [0.42, 0, 0.05], fR: [-0.05, 0, 0], poleR: [-1, 0, -0.5] }),
    P({ p: [0, -0.38, 0], pr: [0.05, 0, 0], c: [0.15, -0.2, 0], h: [0, 0, 0], L: [0.75, -0.35, 0.95], R: [-0.75, -0.15, 0.95], fL: [0.35, 0, 0], fR: [-0.35, 0, 0] }),
    P({ p: [0.26, -0.1, 0], pr: [0, -0.2, -0.2], c: [0, -0.1, 0.24], h: [-0.15, -0.4, 0.1], R: [-1.25, 1.42, 0.3], L: [0.55, -1.02, 0.2], fR: [-0.42, 0, 0.05], fL: [0.05, 0, 0], poleL: [1, 0, -0.5] }),
    P({ p: [-0.24, -0.2, 0], pr: [0, -0.35, 0.12], c: [0.12, -0.35, -0.2], h: [0.15, 0.3, -0.1], R: [0.55, -1.05, 0.85], L: [0.55, -1.02, 0.2], fR: [-0.42, 0, 0.05], fL: [0.05, 0, 0], poleL: [1, 0, -0.5] }),
    P({ p: [0, -0.05, 0], pr: [0, 0, 0], c: [-0.15, 0, 0], h: [-0.3, 0, 0], L: [1.35, 1.2, 0], R: [-1.35, 1.2, 0], fL: [0.45, 0, 0], fR: [-0.45, 0, 0] }),
    P({ p: [0, -0.38, 0], pr: [0.05, 0, 0], c: [0.15, 0.2, 0], h: [0, 0, 0], L: [0.75, -0.15, 0.95], R: [-0.75, -0.35, 0.95], fL: [0.35, 0, 0], fR: [-0.35, 0, 0] })] },
  slide: { step: 1, snap: 0.5, drop: 0.16, nod: 0.2, both: true, poses: [
    P({ p: [0.36, -0.22, 0.05], pr: [0, 0.18, -0.08], c: [0.08, 0.15, 0.08], h: [0, -0.2, -0.12], L: [0.9, -0.55, 0.75], R: [-0.75, -0.15, 0.9], fL: [0.62, 0, 0.1], fR: [-0.1, 0, 0] }),
    P({ p: [0.44, -0.08, 0], pr: [0, -0.12, 0.06], c: [0, -0.12, -0.05], h: [0, 0.2, 0.1], L: [0.75, -0.1, 0.95], R: [-0.95, -0.6, 0.6], fL: [0.62, 0, 0.1], fR: [0.42, 0, 0.05] }),
    P({ p: [0.05, -0.28, 0], pr: [0, 0.1, 0.12], c: [0.12, 0, -0.16], h: [0.05, 0, 0.15], L: [1.15, 0.55, 0.65], R: [-0.7, -0.85, 0.6], fL: [0.3, 0, 0.1], fR: [-0.3, 0, 0] })] },
  robot: { step: 1, snap: 0.16, drop: 0.07, nod: 0.05, both: true, poses: [
    P({ p: [0, -0.1, 0], pr: [0, 0.35, 0], c: [0, 0.3, 0], h: [0, -0.75, 0], L: [1.3, 0.35, 0.75], R: [-0.7, -0.95, 0.95], fL: [0.22, 0, 0], fR: [-0.22, 0, 0], poleL: [1, -1, 0], poleR: [-1, 0.2, -0.6] }),
    P({ p: [0.1, -0.18, 0], pr: [0, 0, -0.08], c: [0.1, -0.3, 0], h: [0.15, 0.7, 0], L: [1.2, 0.95, 0.15], R: [-1.2, -0.75, 0.15], fL: [0.22, 0, 0], fR: [-0.22, 0, 0], poleL: [1, -1, 0], poleR: [-1, 1, 0] }),
    P({ p: [0, -0.3, 0], pr: [0, -0.3, 0], c: [0.25, 0, 0], h: [-0.1, 0, 0], L: [0.8, -0.35, 1.2], R: [-0.8, -0.35, 1.2], fL: [0.3, 0, 0], fR: [-0.3, 0, 0], poleL: [1, 0, 0], poleR: [-1, 0, 0] }),
    P({ p: [-0.08, -0.12, 0], pr: [0, 0, 0.08], c: [0, 0.4, 0.12], h: [0, 0, 0.35], L: [0.95, 0.1, 0.9], R: [-1.35, 0.62, 0.2], fL: [0.22, 0, 0], fR: [-0.22, 0, 0], poleL: [1, 0.3, 0], poleR: [-1, -1, 0] })] },
  bang: { step: 0.5, snap: 0.6, drop: 0.08, nod: 0, both: false, poses: [
    P({ p: [0, -0.42, 0.05], pr: [0.2, 0.25, 0], c: [0.5, 0.1, 0], h: [0.6, 0, 0], L: [1.2, -0.3, 1.0], R: [-0.1, -1.0, 0.68], fL: [0.5, 0, 0.2], fR: [-0.4, 0, -0.2], poleR: [-1, 0, -0.3] }),
    P({ p: [0, -0.22, -0.08], pr: [-0.08, 0.25, 0], c: [-0.12, 0.1, 0], h: [-0.45, 0.1, 0.08], L: [1.2, -0.1, 1.0], R: [-0.25, -0.72, 0.8], fL: [0.5, 0, 0.2], fR: [-0.4, 0, -0.2], poleR: [-1, 0, -0.3] }),
    P({ p: [0.1, -0.45, 0.05], pr: [0.2, 0.2, 0.05], c: [0.52, 0, -0.1], h: [0.6, 0.15, 0.1], L: [1.12, -0.42, 1.05], R: [-0.1, -1.05, 0.68], fL: [0.5, 0, 0.2], fR: [-0.4, 0, -0.2], poleR: [-1, 0, -0.3] }),
    P({ p: [-0.05, -0.18, -0.1], pr: [-0.1, 0.3, -0.05], c: [-0.2, 0.15, 0.08], h: [-0.5, -0.1, -0.1], L: [1.25, 0.1, 0.95], R: [-0.5, 0.35, 0.6], fL: [0.5, 0, 0.2], fR: [-0.4, 0, -0.2], poleR: [-1, 0, -0.3] })] },
  jump: { step: 0.5, snap: 0.75, drop: 0, nod: 0.1, both: false, poses: [
    P({ p: [0, -0.5, 0], pr: [0.12, 0, 0], c: [0.28, 0, 0], h: [0.15, 0, 0], L: [0.85, 0.75, 0.6], R: [-0.85, 0.75, 0.6], fL: [0.2, 0, 0], fR: [-0.2, 0, 0] }),
    P({ p: [0, 0.62, 0], pr: [-0.05, 0, 0], c: [-0.15, 0, 0], h: [-0.3, 0, 0], L: [0.62, 1.78, 0.1], R: [-0.62, 1.78, 0.1], fL: [0.12, 0.62, -0.1], fR: [-0.12, 0.45, -0.3] }),
    P({ p: [0, -0.5, 0], pr: [0.12, 0.2, 0], c: [0.28, 0, 0], h: [0.15, 0.2, 0.1], L: [0.95, 0.55, 0.7], R: [-0.8, -0.4, 0.8], fL: [0.2, 0, 0], fR: [-0.2, 0, 0] }),
    P({ p: [0, 0.55, 0], pr: [-0.05, 0.25, 0], c: [-0.12, 0, 0.14], h: [-0.25, 0, -0.1], L: [0.55, 1.8, 0.15], R: [-0.95, -0.5, 0.5], fL: [0.15, 0.4, -0.35], fR: [-0.12, 0.6, 0.05] })] },
  conduct: { step: 2, snap: 1, drop: 0.02, nod: 0, both: true, poses: [
    P({ p: [0.1, -0.05, 0], pr: [0, 0.12, -0.03], c: [-0.05, 0.12, 0.06], h: [-0.12, -0.2, -0.1], L: [1.15, 0.85, 0.8], R: [-1.0, 0.1, 0.95], fR: [-0.15, 0, -0.1] }),
    P({ p: [0, -0.12, 0], pr: [0, 0, 0], c: [0.12, 0, 0], h: [0.15, 0, 0], L: [0.55, 0.05, 1.15], R: [-0.55, 0.35, 1.1] }),
    P({ p: [-0.1, -0.05, 0], pr: [0, -0.15, 0.04], c: [-0.08, -0.1, -0.08], h: [-0.2, 0.2, 0.1], L: [1.45, 0.25, 0.65], R: [-0.85, 1.15, 0.7], fL: [0.15, 0, -0.1] }),
    P({ p: [0, -0.18, 0.05], pr: [0.05, 0, 0], c: [0.18, 0, 0], h: [0.2, 0, 0], L: [0.8, -0.35, 1.1], R: [-0.8, -0.35, 1.1] })] },
  sleep: { step: 4, snap: 1, drop: 0, nod: 0, both: false, poses: [
    P({ p: [0, -1.15, 0], pr: [0.05, 0, 0], c: [0.22, 0, 0], h: [0.42, 0, 0.12], L: [0.85, -1.12, 0.75], R: [-0.85, -1.12, 0.75], fL: [-0.6, 0.62, 0.72], fR: [0.6, 0.7, 0.5] }),
    P({ p: [0, -1.02, 0], pr: [0.03, 0, 0], c: [0.12, 0, 0], h: [0.34, 0, 0.1], L: [0.87, -1.08, 0.75], R: [-0.87, -1.08, 0.75], fL: [-0.6, 0.74, 0.72], fR: [0.6, 0.82, 0.5] })] },
};
for (const d of Object.values(DANCES)) if (d.both) d.poses = [...d.poses, ...d.poses.map(mirror)];

export function choreograph(name, q, energy = 1) {
  const d = DANCES[name], n = d.poses.length, x = q / d.step, k = Math.floor(x), f = x - k, at = (i) => d.poses[((i % n) + n) % n];
  const a = at(k), b = at(k + 1), z = at(k - 1); let o = mix(a, b, smooth((f - (1 - d.snap)) / d.snap));
  if (d.snap < 0.7) { const s = 0.17 * Math.exp(-7 * f) * Math.sin(3 + 10 * f); for (const key of KEYS) o[key] = add(o[key], sub(a[key], z[key]), s); } // overshoot, then settle
  const size = 0.4 + 0.6 * Math.min(1, energy); if (name !== 'sleep') o = mix(P({}), o, size);
  const c = 0.5 + 0.5 * Math.cos(2 * Math.PI * q); o.p = [o.p[0], o.p[1] - d.drop * c * c * size, o.p[2]]; o.h = [o.h[0] + d.nod * (c * c - 0.35) * size, o.h[1], o.h[2]]; return o;
}

const T = (v) => basis([1, 0, 0], [0, 1, 0], [0, 0, 1], v), S0 = (v, s) => [v[0] * s, v[1], v[2]];
const frameOf = (d, pole) => { const z = unit(cross(d, pole)); return basis(d, cross(z, d), z); };
const transpose3 = (m) => basis([m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]);
function limb(root, goal, pole, l1, l2) { let v = sub(goal, root), d = len(v); const m = (l1 + l2) * 0.998; if (d > m) { goal = add(root, v, m / d); v = sub(goal, root); d = m; } d = Math.max(d, Math.abs(l1 - l2) + 0.05, 0.25); const u = unit(v), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), s = unit(sub(pole, add([0, 0, 0], u, u[0] * pole[0] + u[1] * pole[1] + u[2] * pole[2]))); return [add(add(root, u, a), s, h), goal]; }

const RESTS = [1, -1].map((s) => {
  const g = (k) => S0(REST[k], s), aim = (a, b) => unit(sub(g(b), g(a))), armPole = [0.3 * s, -0.9, -0.35], legPole = [0, 0, 1];
  return { s, shoulder: g('shoulder'), elbow: g('elbow'), wrist: g('wrist'), hip: g('hip'), knee: g('knee'), ankle: g('ankle'), a1: transpose3(frameOf(aim('shoulder', 'elbow'), armPole)), a2: transpose3(frameOf(aim('elbow', 'wrist'), armPole)), l1: transpose3(frameOf(aim('hip', 'knee'), legPole)), l2: transpose3(frameOf(aim('knee', 'ankle'), legPole)), la: len(sub(REST.elbow, REST.shoulder)), lb: len(sub(REST.wrist, REST.elbow)), lc: len(sub(REST.knee, REST.hip)), ld: len(sub(REST.ankle, REST.knee)) };
});

// Pose → 14 bone matrices plus the head (index 14, in head space).
export function solve(q) {
  const m = new Array(BONES), M0 = mul(T(add(REST.pelvis, q.p)), euler(q.pr)); m[0] = mul(M0, T(S0(REST.pelvis, 1).map((v) => -v)));
  const M1 = mul(mul(M0, T(sub(REST.chest, REST.pelvis))), euler(q.c)); m[1] = mul(M1, T(REST.chest.map((v) => -v))); m[14] = mul(mul(M1, T(sub(REST.neck, REST.chest))), euler(q.h));
  const joints = {};
  RESTS.forEach((r, i) => {
    const o = i ? 5 : 2, w = i ? 11 : 8, hand = i ? q.R : q.L, foot = i ? q.fR : q.fL, pole = dir(m[1], i ? q.poleR : q.poleL);
    const sh = point(m[1], r.shoulder), [el, wr] = limb(sh, point(m[1], [hand[0], REST.shoulder[1] + hand[1], hand[2]]), pole, r.la, r.lb), d1 = unit(sub(el, sh)), d2 = unit(sub(wr, el));
    const put = (d, pl, rest, at, from) => mul(mul(T(at), mul(frameOf(d, pl), rest)), T(from.map((v) => -v)));
    m[o] = put(d1, pole, r.a1, sh, r.shoulder); m[o + 1] = put(d2, pole, r.a2, el, r.elbow); m[o + 2] = m[o + 1];
    const hp = point(m[0], r.hip), kp = dir(euler([0, q.pr[1] * 0.5, 0]), [0.42 * r.s, 0, 1]), [kn, an] = limb(hp, add(r.ankle, foot), kp, r.lc, r.ld), e1 = unit(sub(kn, hp)), e2 = unit(sub(an, kn));
    m[w] = put(e1, kp, r.l1, hp, r.hip); m[w + 1] = put(e2, kp, r.l2, kn, r.knee); const up = Math.max(0, an[1] - r.ankle[1]);
    m[w + 2] = mul(mul(T(an), euler([Math.min(0.9, up * 1.3), 0.32 * r.s, 0])), T(r.ankle.map((v) => -v))); joints[i ? 'R' : 'L'] = wr;
  });
  joints.head = point(m[14], [0, 0.65, 0]); joints.chest = point(m[1], [0, 3.5, 0]); joints.hips = point(m[0], REST.pelvis); return { m, joints };
}

export class Alien {
  constructor() {
    this.dance = 'sleep'; this.from = 'sleep'; this.blend = 1; this.bones = new Float32Array(ROWS * BONES * 16); this.tubes = new Float32Array(CHAINS * NODES * 4); this.spec = new Float32Array(48);
    this.roots = Array.from({ length: CHAINS }, (_, i) => { const a = (i / (CHAINS - 1) - 0.5) * 3, row = i % 2, sn = Math.sin(a); return { at: [sn * 0.47, 1.16 - 0.22 * Math.abs(sn) - row * 0.14, -0.3 - 0.24 * Math.cos(a)], out: unit([sn * 1.5, 0.75 - row * 0.35, -0.55]), len: 1.95 - 0.35 * Math.abs(sn) + 0.25 * row, r: 0.118 - 0.02 * row }; });
    this.own = this.roots; this.x = null; this.state = solve(choreograph('sleep', 0)); this.wave = 0;
  }
  // Someone else steps into the skeleton: other hair, same dances.
  become(hair) { this.roots = hair ? hair.map((r) => ({ ...r, out: unit(r.out) })) : this.own; this.x = null; }
  want(name) { if (name === this.dance || !DANCES[name]) return; this.from = this.dance; this.dance = name; this.blend = 0; }
  // Called on every drawn "two", about twelve times a second.
  move(q, energy, dt, spec) {
    this.blend = Math.min(1, this.blend + dt * 3.2); this.wave += dt; if (spec) this.spec.set(spec);
    const at = (shift) => { const b = choreograph(this.dance, q + shift, energy); return this.blend < 1 ? mix(choreograph(this.from, q + shift, energy), b, smooth(this.blend)) : b; };
    this.state = solve(at(0)); const rows = [this.state, solve(at(4)), solve(mirror(at(this.dance === 'jump' ? 0 : 2))), solve(at(this.dance === 'jump' ? 1 : 6))];
    rows.forEach((r, i) => r.m.forEach((m, k) => this.bones.set(m, (i * BONES + k) * 16))); this.hang(dt);
  }
  // Tendrils are ropes with a kick from the head, plus the harmonics of a plucked string on top.
  hang(dt) {
    const H = this.state.m[14], fresh = !this.x; if (fresh) this.x = this.roots.map((r) => Array.from({ length: NODES }, (_, i) => { const p = point(H, add(r.at, r.out, (r.len * i) / (NODES - 1))); return { p, q: p }; }));
    if (this.roots !== this.own) return this.hair(fresh, dt);
    const steps = fresh ? 40 : Math.max(1, Math.min(6, Math.round(dt * 60))), h = 1 / 60, was = this.H ?? H;
    for (let s = 1; s <= steps; s++) this.roots.forEach((r, c) => {
      const chain = this.x[c], seg = r.len / (NODES - 1), a = lerp3(point(was, r.at), point(H, r.at), s / steps), o = unit(lerp3(dir(was, r.out), dir(H, r.out), s / steps));
      for (let i = 2; i < NODES; i++) { const n = chain[i], v = sub(n.p, n.q); n.q = n.p; n.p = add(add(n.p, v, 0.93), [0, -7.5, 0], h * h); n.p = add(n.p, o, 0.034 * (1 - i / NODES) ** 2); }
      chain[0].p = a; chain[1].p = add(a, o, seg);
      for (let it = 0; it < 4; it++) for (let i = 1; i < NODES; i++) { const A = chain[i - 1], B = chain[i], d = sub(B.p, A.p), l = len(d) || 1e-4, e = (l - seg) / l; if (i > 2) { A.p = add(A.p, d, e * 0.5); B.p = add(B.p, d, -e * 0.5); } else if (i === 2) B.p = add(B.p, d, -e); }
      const hc = point(H, [0, 0.72, -0.05]); for (let i = 2; i < NODES; i++) { const d = sub(chain[i].p, hc), l = len(d); if (l < 0.74) chain[i].p = add(hc, d, 0.74 / l); const b = sub(chain[i].p, this.state.joints.chest); if (Math.hypot(b[0], b[2]) < 0.5 && b[1] < 0.3) chain[i].p = [chain[i].p[0], chain[i].p[1], Math.min(chain[i].p[2], this.state.joints.chest[2] - 0.5)]; }
    });
    this.H = H; let k = 0;
    this.roots.forEach((r, c) => {
      const chain = this.x[c]; for (let i = 0; i < NODES; i++) {
        const s = i / (NODES - 1), a = chain[Math.max(0, i - 1)].p, b = chain[Math.min(NODES - 1, i + 1)].p, side = unit(cross(sub(b, a), [0.2, 0.3, 1])); let w = 0;
        for (let h2 = 1; h2 <= 4; h2++) w += this.spec[(c * 3 + h2 * 7) % 44] * 0.13 * Math.sin(h2 * Math.PI * s) * Math.cos(this.wave * (5 + 6 * h2) + c) / Math.sqrt(h2);
        const p = add(chain[i].p, side, w); this.tubes.set([...p, r.r * (1 - 0.72 * s ** 1.4)], k); k += 4;
      }
    });
  }
  // Hair of the others. hold: 1 is a spike, 0 is a rope. band: the note that makes it stand up.
  hair(fresh, dt) {
    const n = fresh ? 30 : Math.max(1, Math.min(6, Math.round(dt * 60))), h = 1 / 60; let k = 0;
    this.roots.forEach((r, c) => {
      const M = this.state.m[r.bone ?? 14], chain = this.x[c], seg = r.len / (NODES - 1), a = point(M, r.at), o = unit(dir(M, r.out)), stiff = r.hold * r.hold;
      for (let s = 0; s < n; s++) {
        for (let i = 2; i < NODES; i++) { const p = chain[i], v = sub(p.p, p.q); p.q = p.p; p.p = add(add(p.p, v, 0.93), [0, r.fall, 0], h * h); p.p = lerp3(p.p, add(a, o, seg * i), stiff * (1 - (0.7 * i) / NODES)); }
        chain[0].p = a; chain[1].p = add(a, o, seg); for (let it = 0; it < 4; it++) for (let i = 2; i < NODES; i++) { const A = chain[i - 1], B = chain[i], d = sub(B.p, A.p), l = len(d) || 1e-4, e = (l - seg) / l; if (i > 2) { A.p = add(A.p, d, e * 0.5); B.p = add(B.p, d, -e * 0.5); } else B.p = add(B.p, d, -e); }
        if (r.bone !== undefined) for (let i = 3; i < NODES; i++) if (chain[i].p[1] < 0.1) chain[i].p = [chain[i].p[0], 0.1, chain[i].p[2]];
      }
      const e = this.spec[r.band % 48], grow = r.hold > 0.95 ? 0.45 + 0.95 * e * e + 0.25 * e : 1;
      for (let i = 0; i < NODES; i++) { const s = i / (NODES - 1), side = unit(cross(sub(chain[Math.min(NODES - 1, i + 1)].p, chain[Math.max(0, i - 1)].p), [0.2, 0.3, 1])), w = r.hold > 0.95 ? 0 : 0.16 * e * Math.sin(2 * Math.PI * s + c) * Math.cos(this.wave * 11 + c) * s; const p = add(lerp3(a, chain[i].p, grow), side, w); this.tubes.set([...p, r.r * (r.r < 0.05 ? (i > 11 ? 2.4 : 1) : 1 - 0.72 * s ** 1.4)], k); k += 4; }
    });
  }
}
