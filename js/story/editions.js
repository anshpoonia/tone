// Print styles. Eight ways the same comic can be printed, each at home with a kind of music.
// Colours: ink, paper, dark, field, main (hoodie), accent, pop, skin.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const E = (name, note, colors, o) => ({ name, note, colors: colors.map(hex), gutter: hex(o.gutter ?? colors[0]), haloColor: hex(o.haloColor ?? colors[1]), screen: 0, dot: 11, line: 3, wobble: 2.4, halo: 9, grit: 1, glow: 0.8, slip: 5, cut: 1, flash: 0.6, ...o, ...(o.gutter ? { gutter: hex(o.gutter) } : {}), ...(o.haloColor ? { haloColor: hex(o.haloColor) } : {}) });

export const EDITIONS = {
  mixtape: E('Mixtape', 'hip hop', ['#0d0716', '#fff3d6', '#2a0f52', '#6a2bd9', '#ff5a1f', '#ffd400', '#ff2e88', '#39e0c8'], { dance: ['bounce'], cut: 0.9, slip: 6, backs: ['disc', 'burst', 'plates', 'grin', 'krackle', 'tunnel', 'eye'] }),
  bubblegum: E('Bubblegum', 'pop', ['#1a1030', '#fffaf0', '#2b4bd8', '#35c5f0', '#ff3f8e', '#ffe14a', '#7b3ff2', '#ff9ec4'], { dance: ['pop'], dot: 15, gutter: '#fffaf0', haloColor: '#ffffff', glow: 0.5, backs: ['burst', 'disc', 'plates', 'plate', 'grin', 'eye'] }),
  engraving: E('Engraving', 'classical', ['#1b1a2e', '#f4e8cf', '#27407a', '#8fb0bd', '#c8412f', '#e0a63a', '#2f6d72', '#9ec9b8'], { dance: ['conduct'], screen: 3, dot: 9, line: 2.2, wobble: 1.6, halo: 0, gutter: '#f4e8cf', glow: 0.25, slip: 2.5, cut: 0.15, flash: 0, backs: ['wash', 'sea', 'plate', 'wash', 'krackle'] }),
  mirrorball: E('Mirrorball', 'electro disco', ['#1c0a24', '#ffeccb', '#5a1468', '#c2256f', '#12b5a6', '#ff8a1e', '#ffd75e', '#8a5cff'], { dance: ['disco'], dot: 12, backs: ['disc', 'burst', 'tunnel', 'plate', 'plates', 'sea'] }),
  xerox: E('Xerox', 'alt rock', ['#0b0a0c', '#efe9dc', '#3a3536', '#a39c92', '#d9201a', '#ff4b2b', '#efe9dc', '#d9d2c3'], { dance: ['bang'], screen: 2, dot: 10, line: 3.8, wobble: 5, halo: 7, gutter: '#efe9dc', slip: 7, glow: 0.3, cut: 1.3, grit: 2, backs: ['burst', 'plates', 'krackle', 'grin', 'sea', 'eye'] }),
  machine: E('Machine', 'techno', ['#050706', '#e9ffe0', '#0d2618', '#14532d', '#1c2a24', '#b6ff1a', '#e9ffe0', '#6dff6a'], { dance: ['robot'], screen: 1, dot: 9, line: 2.8, wobble: 0.6, halo: 6, haloColor: '#b6ff1a', glow: 1.1, slip: 3, cut: 1.1, flash: 1, backs: ['tunnel', 'plate', 'tunnel', 'plates', 'eye', 'burst'] }),
  afterglow: E('Afterglow', 'house', ['#160b2a', '#ffe9d2', '#33207a', '#7a4be0', '#ff6f59', '#ffb03a', '#ff4fa0', '#5fd0ff'], { dance: ['slide'], backs: ['disc', 'sea', 'plates', 'tunnel', 'burst', 'plate'] }),
  overdrive: E('Overdrive', 'EDM', ['#07040f', '#ffffff', '#1a0b4a', '#3b12c9', '#ff1f6b', '#00f0ff', '#ffe600', '#c04bff'], { dance: ['jump', 'pop'], glow: 1.2, slip: 8, cut: 1.3, flash: 1, backs: ['burst', 'tunnel', 'krackle', 'sea', 'plates', 'grin', 'eye'] }),
};
export const NAMES = Object.keys(EDITIONS);

// The second shelf. Never chosen automatically: these are for when you want something else.
const ALL = ['burst', 'spiral', 'cells', 'bolt', 'ribbons', 'shoal', 'rings', 'tunnel', 'krackle', 'sea', 'plates', 'plate', 'disc', 'eye', 'grin'], pick = (...skip) => ALL.filter((b) => !skip.includes(b));
Object.assign(EDITIONS, {
  manga: E('Manga', 'black and white, screentone', ['#0c0c0e', '#ffffff', '#26262c', '#c9c9d0', '#f2f2f4', '#ff2f45', '#9a9aa4', '#ffffff'], { dance: ['bang', 'pop'], screen: 4, dot: 9, line: 3, wobble: 1.6, halo: 11, gutter: '#ffffff', glow: 0.25, slip: 0, cut: 1.2, backs: pick('plate') }),
  noir: E('Noir', 'no light, one colour', ['#060608', '#f3efe6', '#17171b', '#34343b', '#25252b', '#ec1430', '#ec1430', '#f3efe6'], { dance: ['slide', 'bounce'], screen: 5, dot: 10, line: 3.6, wobble: 3, halo: 0, gutter: '#060608', glow: 0.5, slip: 0, cut: 0.7, backs: pick('plates', 'disc') }),
  riso: E('Riso', 'spot inks and grain', ['#24307f', '#f6efe0', '#3b54ab', '#8accd6', '#ff4fa8', '#ffdf1a', '#ff6a48', '#79d6bd'], { dance: ['pop', 'slide'], screen: 6, line: 2.4, wobble: 1.6, halo: 0, gutter: '#f6efe0', glow: 0.2, slip: 13, cut: 0.8, backs: pick() }),
  clearline: E('Clear line', 'calm, flat, precise', ['#2b2540', '#fdf5e4', '#5c6cab', '#a7d7d1', '#ea8659', '#f5d06c', '#d95a7e', '#a5cbea'], { dance: ['slide', 'conduct'], screen: 7, line: 1.7, wobble: 0.7, halo: 0, gutter: '#fdf5e4', glow: 0.25, slip: 0, cut: 0.5, flash: 0.4, backs: pick('burst') }),
  sunday: E('Sunday', 'four inks on cheap paper', ['#1a1410', '#f7e8c4', '#24408a', '#4a9ddb', '#e8352e', '#ffd321', '#35a35c', '#f9b88c'], { dance: ['bounce', 'disco'], screen: 8, dot: 10, line: 3.2, wobble: 3, halo: 8, gutter: '#f7e8c4', glow: 0.2, slip: 5, grit: 1.8, backs: pick() }),
  blacklight: E('Blacklight', 'neon on velvet', ['#07030f', '#f6f0ff', '#1b0642', '#4a1bff', '#ff2ad4', '#3dff1f', '#ffe81a', '#00e1ff'], { dance: ['robot', 'jump'], screen: 9, dot: 10, line: 2.6, wobble: 1, halo: 0, glow: 1.5, slip: 3, cut: 1.1, flash: 1, backs: pick() }),
  linocut: E('Linocut', 'carved, then printed by hand', ['#17141a', '#f3e5ca', '#7d2d24', '#cfa96c', '#d8482b', '#ebb64d', '#2f7376', '#f0d9ae'], { dance: ['bounce', 'conduct'], screen: 10, dot: 11, line: 3.4, wobble: 3.5, halo: 0, gutter: '#f3e5ca', glow: 0.15, slip: 2, grit: 1.6, cut: 0.7, flash: 0.5, backs: pick() }),
  pixel: E('Pixel', 'four by four dither', ['#14142b', '#f5f2e8', '#4a2470', '#2f62d9', '#e0405e', '#ffd15c', '#ff8a4c', '#3ccf7a'], { dance: ['robot', 'pop'], screen: 11, dot: 11, line: 3, wobble: 0, halo: 8, glow: 0.5, slip: 0, cut: 1, backs: pick() }),
});
export const MORE = Object.keys(EDITIONS).slice(NAMES.length);

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function blend(a, b, t) {
  const o = { ...(t < 0.5 ? a : b) }; for (const k of ['dot', 'line', 'wobble', 'halo', 'grit', 'glow', 'slip', 'cut', 'flash']) o[k] = a[k] + (b[k] - a[k]) * t;
  o.colors = a.colors.map((c, i) => mix(c, b.colors[i], t)); o.gutter = mix(a.gutter, b.gutter, t); o.haloColor = mix(a.haloColor, b.haloColor, t); o.flat = new Float32Array(o.colors.flat()); return o;
}
