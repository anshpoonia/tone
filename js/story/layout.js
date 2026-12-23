// Page layouts. A page is cut again and again with slanted lines, the way comic pages are.
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const random = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Quads run counterclockwise from the lower left corner. Coordinates are 0..1 of the page, y up.
function split(q, upright, a, b) { if (upright) { const m = lerp(q[0], q[1], a), n = lerp(q[3], q[2], b); return [[q[0], m, n, q[3]], [m, q[1], q[2], n]]; } const m = lerp(q[0], q[3], a), n = lerp(q[1], q[2], b); return [[m, n, q[2], q[3]], [q[0], q[1], n, m]]; }
export function inset(q, g, asp) { // move every side inwards by g (in page heights)
  const p = q.map(([x, y]) => [x * asp, y]), lines = p.map((a, i) => { const b = p[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [[a[0] - (dy / l) * g, a[1] + (dx / l) * g], [dx, dy]]; });
  return lines.map((L, i) => { const K = lines[(i + 3) % 4], c = K[1][0] * L[1][1] - K[1][1] * L[1][0]; if (Math.abs(c) < 1e-9) return [L[0][0] / asp, L[0][1]]; const t = ((L[0][0] - K[0][0]) * L[1][1] - (L[0][1] - K[0][1]) * L[1][0]) / c; return [(K[0][0] + K[1][0] * t) / asp, K[0][1] + K[1][1] * t]; });
}
const size = (q, asp) => { const w = ((q[1][0] - q[0][0] + q[2][0] - q[3][0]) / 2) * asp, h = (q[3][1] - q[0][1] + q[2][1] - q[1][1]) / 2; return [w, h, w * h]; };

export function layout(n, { seed = 1, slant = 0.08, asp = 1.6, gutter = 0.013, slices = false } = {}) {
  const r = random(seed), page = [[0, 0], [1, 0], [1, 1], [0, 1]]; let qs = [page];
  if (slices) { const up = asp > 1; qs = []; for (let i = 0; i < n; i++) { const s = slant * (r() - 0.5) * 0.6, a = i / n, b = (i + 1) / n; qs.push(up ? [[a, 0], [b, 0], [b, 1], [a, 1]] : [[0, 1 - b], [1, 1 - b], [1, 1 - a], [0, 1 - a]]); void s; } if (up) { const j = Array.from({ length: n + 1 }, (_, i) => (i && i < n ? [(r() - 0.5) * slant, (r() - 0.5) * slant] : [0, 0])); qs = qs.map((q, i) => [[q[0][0] + j[i][0], 0], [q[1][0] + j[i + 1][0], 0], [q[2][0] + j[i + 1][1], 1], [q[3][0] + j[i][1], 1]]); } }
  else while (qs.length < n) { let k = 0; qs.forEach((q, i) => { if (size(q, asp)[2] * (0.85 + 0.3 * r()) > size(qs[k], asp)[2]) k = i; }); const [w, h] = size(qs[k], asp), t = 0.36 + 0.28 * r(), s = slant * (r() < 0.5 ? -1 : 1) * (0.5 + r()); qs.splice(k, 1, ...split(qs[k], w > h * 1.05, t + s, t - s)); }
  qs.sort((a, b) => { const c = (q) => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], p = c(a), o = c(b); return Math.abs(p[1] - o[1]) > 0.22 ? o[1] - p[1] : p[0] - o[0]; });
  return qs.map((q) => inset(q, gutter, asp));
}

// A panel being slammed onto the page: a slit that opens, overshoots and settles, on twos.
const STEPS = [0.12, 0.62, 1.05, 0.985, 1];
export function open(home, age, wide) { const k = STEPS[Math.min(STEPS.length - 1, Math.max(0, Math.floor(age * 14)))]; if (k === 1) return home; const c = [0, 1].map((i) => (home[0][i] + home[1][i] + home[2][i] + home[3][i]) / 4); return home.map((v) => (wide ? [v[0], c[1] + (v[1] - c[1]) * k] : [c[0] + (v[0] - c[0]) * k, v[1]])); }
