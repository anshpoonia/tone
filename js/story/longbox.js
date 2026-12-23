// Every song leaves a page behind: its best moments, laid out, with a title in the alien alphabet.
import { layout, random } from './layout.js';
const NODES = [[-1, 1, 0, 1], [0, 1, 1, 1], [-1, 0, 0, 0], [0, 0, 1, 0], [-1, -1, 0, -1], [0, -1, 1, -1], [-1, 1, -1, 0], [-1, 0, -1, -1], [1, 1, 1, 0], [1, 0, 1, -1], [0, 0, 1, 1], [0, 0, -1, -1]];
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
export function glyph(g, bits, x, y, s) { g.beginPath(); NODES.forEach(([a, b, c, d], i) => { if ((bits >> i) & 1) { g.moveTo(x + a * s * 0.8, y - b * s); g.lineTo(x + c * s * 0.8, y - d * s); } }); g.stroke(); }

export class Longbox {
  constructor() { this.pages = []; this.fresh(); }
  fresh() { this.shots = []; this.chroma = new Float32Array(12); this.spec = new Float32Array(48); this.n = 0; }
  listen(f) { if (f.silent) return; this.n++; for (let i = 0; i < 12; i++) this.chroma[i] += f.chroma[i]; for (let i = 0; i < 48; i++) this.spec[i] += f.spec[i]; }
  keep(canvas, worth) { // called right after a frame was drawn
    const c = document.createElement('canvas'), w = (c.width = 960), h = (c.height = Math.round((960 * canvas.height) / canvas.width)); c.getContext('2d').drawImage(canvas, 0, 0, w, h); this.shots.push({ c, worth, at: this.shots.length });
    if (this.shots.length > 7) { let k = 1; this.shots.forEach((s, i) => { if (i && i < this.shots.length - 1 && s.worth < this.shots[k].worth) k = i; }); this.shots.splice(k, 1); }
  }
  // Compose the page. Returns a canvas, or null when the song was too short to say anything.
  bind(look, asp) {
    if (this.shots.length < 3) { this.fresh(); return null; }
    const W = 1680, H = Math.round(W / asp), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), [ink, paper, dark, field, main, accent, pop] = look.colors.map(css), order = [...this.chroma.keys()].sort((a, b) => this.chroma[b] - this.chroma[a]);
    const seed = order.reduce((a, v, i) => a * 13 + v * (i + 1), 7) % 99991, r = random(seed); g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.fillStyle = field; g.globalAlpha = 0.16; for (let y = 0; y < H + 14; y += 14) for (let x = 0; x < W + 14; x += 14) { g.beginPath(); g.arc(x + ((y / 14) % 2) * 7, y, 4.2 * (y / H), 0, 7); g.fill(); } g.globalAlpha = 1;
    const m = 0.05, quads = layout(this.shots.length, { seed, slant: 0.05, asp, gutter: 0.009 }).map((q) => q.map(([x, y]) => [(m / asp + x * (1 - (2 * m) / asp)) * W, (1 - (m + y * (1 - 2 * m))) * H]));
    this.shots.forEach((s, i) => {
      const q = quads[i], xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, path = () => { g.beginPath(); q.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
      path(); g.save(); g.clip(); const k = Math.max(w / s.c.width, h / s.c.height) * 1.04, dw = s.c.width * k, dh = s.c.height * k; g.drawImage(s.c, x0 + (w - dw) / 2, y0 + (h - dh) / 2, dw, dh); g.restore(); path(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke();
    });
    // Title block: seven letters, the seven strongest notes of the song. Underneath, its average spectrum.
    const bw = W * 0.31, bh = H * 0.15, bx = W * (m / asp) * 0.6, by = H * 0.035; g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(-0.025); g.fillStyle = ink; g.fillRect(-bw / 2 + 9, -bh / 2 + 9, bw, bh); g.fillStyle = accent; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.lineWidth = 6; g.strokeStyle = ink; g.strokeRect(-bw / 2, -bh / 2, bw, bh);
    const s = bh * 0.2; for (let i = 0; i < 7; i++) { const bits = (1 << order[i]) | (1 << order[(i + 3) % 12]) | (1 << order[(i * 2 + 5) % 12]) | (1 << ((order[i] * 5 + i) % 12)), x = -bw / 2 + bw * ((i + 0.75) / 7.5), y = -bh * 0.13; g.lineCap = 'round'; g.lineWidth = s * 0.62; g.strokeStyle = ink; glyph(g, bits, x + 5, y + 5, s); g.lineWidth = s * 0.42; g.strokeStyle = i % 2 ? pop : main; glyph(g, bits, x, y, s); }
    const top = Math.max(...this.spec, 1e-6); g.fillStyle = ink; for (let i = 0; i < 48; i++) { const v = (this.spec[i] / top) ** 2 * bh * 0.24 + 2; g.fillRect(-bw / 2 + bw * (0.05 + (0.9 * i) / 48), bh / 2 - bh * 0.07 - v, (bw * 0.9) / 48 - 2, v); } g.restore(); void dark; void r;
    this.pages.unshift(c); if (this.pages.length > 16) this.pages.pop(); this.fresh(); return c;
  }
}
