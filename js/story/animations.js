// Everything the comic can play on its own, in the order of the number keys.
// cast: shots with somebody in them. The camera keeps cutting between these; the others just play.
export const COMIC = {
  dancer: { name: 'Dancer', cast: ['body', 'low', 'bust', 'face', 'high', 'body'] }, crowd: { name: 'Crowd', cast: ['crowd'] },
  sea: { name: 'Waves' }, rings: { name: 'Rings' }, tunnel: { name: 'Tunnel' }, disc: { name: 'Disc' }, burst: { name: 'Burst' }, plates: { name: 'Bars' }, plate: { name: 'Sand plate' },
  spiral: { name: 'Spiral' }, ribbons: { name: 'Ribbons' }, cells: { name: 'Cells' }, bolt: { name: 'Lightning' }, shoal: { name: 'Shoal' }, krackle: { name: 'Crackle' }, wash: { name: 'Ink drops' }, blob: { name: 'Blob' }, knot: { name: 'Knot' }, eye: { name: 'Eye' }, grin: { name: 'Grin' },
};

// The wall: n tiles in a rectangle, as close to the shape of a screen as they will go.
export function tiles(n, [x, y, w, h], asp, gap = 0.012) {
  let best = null; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), a = ((w / c) * asp) / (h / r), score = Math.abs(Math.log(a / 1.6)) + (c * r - n) * 0.07; if (!best || score < best.score) best = { c, r, score }; }
  const { c, r } = best, gx = gap / asp, last = n - (r - 1) * c; return Array.from({ length: n }, (_, i) => { const row = Math.floor(i / c), k = row === r - 1 ? last : c, W = (w - gx) / k, H = (h - gap) / r; return [x + gx + (i - row * c) * W, y + gap + (r - 1 - row) * H, W - gx, H - gap]; });
}
export const quad = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const ALL = [0, 0, 1, 1];
