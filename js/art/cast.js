// The other characters. Same skeleton as the alien, so they already know every dance.
// Shapes only: how they are coloured is in cast.more.glsl.js.
import { REST, join, cut, ball, limb, box, body, cans, nets, weigh } from './sculpt.js';
const { min, max, abs, hypot, sin } = Math;

// ---- Bones: a skull in a hoodie
function skull(x0, y, z) {
  const x = abs(x0); let d = ball(x, y - 0.98, z + 0.1, 0.57, 0.53, 0.64);
  d = join(d, ball(x, y - 0.58, z - 0.2, 0.37, 0.3, 0.36), 0.16); d = join(d, limb(x, y, z, [0.2, 0.55, 0.47], [0.5, 0.63, 0.06], 0.085, 0.07), 0.1); // cheekbones
  d = join(d, limb(x, y, z, [0.06, 0.93, 0.53], [0.4, 0.93, 0.36], 0.075, 0.07), 0.1); // brow
  d = cut(d, ball(x - 0.235, y - 0.73, z - 0.55, 0.165, 0.16, 0.22), 0.05); d = cut(d, ball(x - 0.03, y - 0.5, z - 0.6, 0.05, 0.085, 0.12), 0.03); d = cut(d, ball(x - 0.6, y - 0.78, z - 0.12, 0.13, 0.2, 0.22), 0.12);
  let j = box(x, y - 0.24, z - 0.27, 0.27, 0.12, 0.22, 0.1); j = join(j, limb(x, y, z, [0.3, 0.22, 0.1], [0.44, 0.52, -0.08], 0.075, 0.06), 0.08); d = min(d, j);
  return join(d, limb(x, y, z, [0, -0.2, -0.08], [0, 0.4, -0.08], 0.12, 0.13), 0.05);
}

// ---- Channel: a television with a suit on
function tv(x0, y0, z) {
  const x = abs(x0), y = y0 - 0.74; let d = box(x, y, z - 0.04, 0.76, 0.56, 0.42, 0.13); d = join(d, box(x, y + 0.02, z + 0.42, 0.5, 0.4, 0.26, 0.16), 0.12);
  const glass = max(ball(x, y, z + 0.55, 0.95, 0.75, 1.06), box(x, y, z - 0.3, 0.6, 0.43, 0.6, 0.14)); d = cut(d, box(x, y, z - 0.62, 0.61, 0.44, 0.24, 0.14), 0.03); d = min(d, glass);
  return join(d, limb(x, y0, z, [0, -0.2, 0], [0, 0.3, 0], 0.14, 0.16), 0.06);
}
const aerials = (x0, y, z) => { const x = abs(x0); let d = max(hypot(y - 0.7, z) - 0.24, abs(x - 0.84) - 0.09) - 0.03; d = min(d, ball(x, y - 1.33, z, 0.2, 0.1, 0.2)); return min(d, max(hypot(y - 0.7, z) - 0.1, abs(x - 0.95) - 0.05) - 0.02); };
function suit(x0, y, z) { // the alien's body without a hood, with shoulders
  const x = abs(x0); let d = body(x0, y, z); d = max(d, -(ball(x, y - 4.05, z + 0.12, 0.5, 0.2, 0.5) - 0.0));
  d = join(d, limb(x, y, z * 1.1, [0, 3.66, 0], [0.5, 3.76, 0], 0.27, 0.25), 0.1); return join(d, limb(x, y, z, [0, 3.7, 0], [0, 4.1, 0.02], 0.17, 0.15), 0.08);
}

// ---- Cosmo: an astronaut who drifted off
function helmet(x0, y, z) { const x = abs(x0); let d = ball(x, y - 0.72, z, 0.76, 0.74, 0.78); const k = hypot(x / 0.6, (y - 0.74) / 0.47); d = join(d, max(abs(ball(x, y - 0.72, z, 0.79, 0.77, 0.81)) - 0.035, abs(k - 1) - 0.09, -z), 0.03); return join(d, hypot(hypot(x, z) - 0.42, y - 0.02) - 0.13, 0.05); }
const lamps = (x0, y, z) => { const x = abs(x0); let d = max(hypot(y - 0.72, z + 0.05) - 0.24, abs(x - 0.8) - 0.1) - 0.03; d = min(d, box(x - 0.8, y - 1.05, z + 0.05, 0.07, 0.17, 0.07, 0.05)); return min(d, box(x - 0.36, y - 1.44, z + 0.1, 0.12, 0.08, 0.12, 0.05)); };
function spacesuit(x0, y, z) {
  const x = abs(x0), R = REST; let d = limb(x, y, z * 1.1, [0, 2.65, 0], [0, 3.5, 0], 0.52, 0.55); d = join(d, limb(x, y, z, [0, 3.55, 0], [0.45, 3.72, 0], 0.4, 0.32), 0.2);
  d = join(d, limb(x, y, z, R.shoulder, R.elbow, 0.3, 0.26), 0.1); d = join(d, limb(x, y, z, R.elbow, [2.08, 3.025, 0], 0.27, 0.25), 0.08);
  const ring = (a, b, t, r, w) => { const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...u), q = [x - p[0], y - p[1], z - p[2]], h = (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) / l, e = hypot(q[0] - (u[0] / l) * h, q[1] - (u[1] / l) * h, q[2] - (u[2] / l) * h); return max(e - r, abs(h) - w) - 0.025; };
  d = min(d, ring(R.shoulder, R.elbow, 0.55, 0.3, 0.05)); d = min(d, ring(R.elbow, R.wrist, 0.8, 0.27, 0.05));
  let h = ball(x - 2.42, y - 2.86, z, 0.22, 0.17, 0.2); h = join(h, limb(x, y, z, [2.12, 3.0, 0], [2.32, 2.91, 0], 0.13, 0.13), 0.08); for (const [w, q] of [[0.1, 0.18], [0, 0], [-0.1, -0.17]]) h = join(h, limb(x, y, z, [2.5, 2.83, w], [2.82, 2.69, q], 0.08, 0.07), 0.05); h = join(h, limb(x, y, z, [2.38, 2.94, 0.12], [2.54, 3.08, 0.26], 0.08, 0.065), 0.05); d = min(d, h);
  let p = ball(x, y - 2.52, z, 0.5, 0.3, 0.42); p = join(p, limb(x, y, z, [0.29, 2.45, 0], [0.33, 1.36, 0.02], 0.29, 0.235), 0.08); p = join(p, limb(x, y, z, [0.33, 1.36, 0.02], [0.35, 0.5, -0.03], 0.235, 0.235), 0.08); d = join(d, p, 0.06); d = min(d, ring([0.29, 2.45, 0], [0.33, 1.36, 0.02], 0.58, 0.25, 0.05)); d = min(d, ring([0.33, 1.36, 0.02], [0.35, 0.3, -0.04], 0.7, 0.235, 0.05));
  d = min(d, join(box(x, y - 3.25, z + 0.62, 0.44, 0.52, 0.2, 0.12), box(x, y - 2.72, z + 0.6, 0.3, 0.16, 0.16, 0.08), 0.05)); d = min(d, box(x, y - 3.28, z - 0.55, 0.27, 0.19, 0.08, 0.05));
  let s = join(ball(x - 0.34, y - 0.24, z - 0.2, 0.25, 0.22, 0.36), ball(x - 0.33, y - 0.3, z + 0.08, 0.24, 0.3, 0.28), 0.1); s = join(s, box(x - 0.34, y - 0.08, z - 0.1, 0.27, 0.09, 0.46, 0.06), 0.02); return min(d, max(s, -y));
}

// ---- Grim: horns, fangs, fur
function beast(x0, y, z) {
  const x = abs(x0); let d = ball(x, y - 0.76, z + 0.05, 0.72, 0.62, 0.64); d = join(d, ball(x, y - 0.45, z - 0.3, 0.5, 0.33, 0.4), 0.2); d = join(d, limb(x, y, z, [0.05, 0.86, 0.62], [0.52, 1.06, 0.36], 0.09, 0.08), 0.12);
  d = cut(d, ball(x - 0.27, y - 0.79, z - 0.64, 0.17, 0.09, 0.12), 0.05);
  const fur = 0.03 * sin(x * 23 + y * 9) * sin(y * 21 - z * 8) * sin(z * 19 + x * 7); if (z < 0.35 || y > 1.05 || x > 0.55) d += fur;
  d = join(d, limb(x, y, z, [0.62, 0.78, -0.12], [1.1, 0.98, -0.22], 0.17, 0.03), 0.1); // ears
  let h = limb(x, y, z, [0.36, 1.18, 0.02], [0.72, 1.5, -0.02], 0.17, 0.14); h = join(h, limb(x, y, z, [0.72, 1.5, -0.02], [0.86, 1.92, 0.12], 0.14, 0.09), 0.06); h = join(h, limb(x, y, z, [0.86, 1.92, 0.12], [0.74, 2.28, 0.3], 0.09, 0.015), 0.05); d = min(d, h + 0.012 * sin(y * 34));
  d = min(d, limb(x, y, z, [0.24, 0.3, 0.62], [0.27, 0.56, 0.72], 0.055, 0.012)); return join(d, limb(x, y, z, [0, -0.2, 0], [0, 0.35, 0], 0.32, 0.36), 0.15);
}
const beastCans = (x, y, z) => cans(x * 0.84, y, z) * 1.02;
function hulk(x0, y, z) {
  const x = abs(x0), R = REST; let d = body(x0, y, z); d = join(d, limb(x, y, z * 0.95, [0, 2.75, 0.04], [0, 3.5, 0], 0.5, 0.55), 0.12); d = join(d, limb(x, y, z, R.shoulder, R.elbow, 0.31, 0.25), 0.1); d = join(d, limb(x, y, z, R.elbow, [2.1, 3.02, 0], 0.27, 0.27), 0.08); d = join(d, ball(x - 2.4, y - 2.88, z, 0.23, 0.18, 0.21), 0.05);
  const w = 0.028 * sin(x * 19 + y * 11) * sin(y * 23 - z * 9) * sin(z * 17 + x * 5); return x > 0.9 && y > 2.3 ? d + w : y < 2.3 && y > 0.5 ? d + w * 0.6 : d;
}

// Hair, spikes, aerials and cables: ropes that hang from a bone. out: which way they grow, hold: how stiffly, fall: gravity.
const line = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));
export const CAST = {
  alien: { name: 'Alien' },
  bones: { name: 'Bones', body, head: skull, gear: cans, hair: line(9, (i, t) => { const a = -0.95 + 2.75 * t; return { at: [0, 0.94 + 0.5 * Math.cos(a), -0.08 - 0.6 * Math.sin(a)], out: [0, Math.cos(a) * 1.1 + 0.18, -Math.sin(a)], len: 0.85 - 0.3 * abs(t - 0.4), r: 0.115, hold: 1, fall: 0, band: 3 + i * 4 }; }) },
  channel: { name: 'Channel', body: suit, head: tv, gear: aerials, hair: line(2, (i) => ({ at: [i ? 0.08 : -0.08, 1.36, 0], out: [i ? 0.62 : -0.62, 1, -0.05], len: 1.45, r: 0.04, hold: 0.85, fall: 0, band: 6 + i * 20 })) },
  cosmo: { name: 'Cosmo', body: spacesuit, head: helmet, gear: lamps, hair: line(3, (i) => ({ bone: 1, at: [(i - 1) * 0.26, 3.05 - 0.2 * (i % 2), -0.78], out: [(i - 1) * 0.7, 0.35 - 0.5 * (i % 2), -1], len: 3.1 - 0.5 * (i % 2), r: 0.075, hold: 0.05, fall: -0.4, band: 4 + i * 12 })) },
  grim: { name: 'Grim', body: hulk, head: beast, gear: beastCans, hair: [{ bone: 0, at: [0, 2.45, -0.38], out: [0.1, 0.2, -1], len: 2.5, r: 0.14, hold: 0.12, fall: -4, band: 2 }, ...line(6, (i, t) => { const a = (t - 0.5) * 2; return { at: [Math.sin(a) * 0.36, 1.3, 0.12 - 0.18 * (i % 2)], out: [Math.sin(a) * 0.6, 1, 0.25 - 0.5 * (i % 2)], len: 0.62, r: 0.1, hold: 0.6, fall: -2, band: 5 + i * 6 }; })] },
};
export const NAMES = Object.keys(CAST);

// Runs in a worker, so that nothing stutters while they are being sculpted.
export function carve(who) {
  const C = CAST[who], fine = nets(C.body, [-3.1, -0.08, -1.05], [3.1, 4.4, 1.0], 0.052), rough = nets(C.body, [-3.15, -0.15, -1.1], [3.15, 4.45, 1.05], 0.115), lo = [-1.3, -0.35, -1.05], hi = [1.3, 2.45, 1.0];
  const head = nets(C.head, lo, hi, 0.038), gear = nets(C.gear, lo, hi, 0.036), both = nets((x, y, z) => min(C.head(x, y, z), C.gear(x, y, z)), lo, hi, 0.1);
  const pack = (m, w) => ({ pos: m.pos, nor: m.nor, ix: m.ix, bone: w ? weigh(m.pos) : new Float32Array((m.pos.length / 3) * 4) }); return { body: pack(fine, true), crowd: pack(rough, true), head: pack(head), cans: pack(gear), crowdHead: pack(both) };
}
