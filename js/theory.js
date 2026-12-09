// Music theory + perception constants.

export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// Church modes as semitone offsets.
export const MODES = {
  lydian:     [0, 2, 4, 6, 7, 9, 11],
  ionian:     [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian:     [0, 2, 3, 5, 7, 9, 10],
  aeolian:    [0, 2, 3, 5, 7, 8, 10],
  phrygian:   [0, 1, 3, 5, 7, 8, 10],
};
// The "brightness ladder": each step down flattens one more degree.
export const MODE_LADDER = ['phrygian', 'aeolian', 'dorian', 'mixolydian', 'ionian', 'lydian'];

// valence in [-1, 1] -> mode name
export function modeFromValence(v) {
  const i = Math.round(((v + 1) / 2) * (MODE_LADDER.length - 1));
  return MODE_LADDER[Math.max(0, Math.min(MODE_LADDER.length - 1, i))];
}

// Krumhansl & Kessler (1982) probe-tone key profiles.
export const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
export const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pearson(a, b, rot) {
  let ma = 0, mb = 0;
  for (let i = 0; i < 12; i++) { ma += a[i]; mb += b[i]; }
  ma /= 12; mb /= 12;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[(i + rot) % 12] - ma, y = b[i] - mb;
    num += x * y; da += x * x; db += y * y;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

// Krumhansl–Schmuckler key finding: correlate chroma with all 24 rotated profiles.
export function findKey(chroma) {
  let best = { root: 0, minor: false, r: -2 }, second = -2;
  for (let root = 0; root < 12; root++) {
    for (const minor of [false, true]) {
      const r = pearson(chroma, minor ? KK_MINOR : KK_MAJOR, root);
      if (r > best.r) { second = best.r; best = { root, minor, r }; }
      else if (r > second) second = r;
    }
  }
  best.margin = best.r - second;
  return best;
}

export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const hzToMidi = (f) => 69 + 12 * Math.log2(f / 440);

// All MIDI notes of a scale in [lo, hi].
export function scaleNotes(root, mode, lo, hi) {
  const steps = MODES[mode] || MODES.aeolian;
  const out = [];
  for (let m = lo; m <= hi; m++) {
    if (steps.includes((((m - root) % 12) + 12) % 12)) out.push(m);
  }
  return out;
}

// Pitch classes of a scale (for spectral tuning masks).
export function scalePCs(root, mode) {
  return (MODES[mode] || MODES.aeolian).map((s) => (root + s) % 12);
}

// A chord built by stacking scale thirds from a degree; returns semitone offsets from root.
export function chordFromDegree(mode, degree, size = 4) {
  const s = MODES[mode] || MODES.aeolian;
  const out = [];
  for (let i = 0; i < size; i++) {
    const idx = degree + i * 2;
    out.push(s[idx % 7] + 12 * Math.floor(idx / 7));
  }
  return out;
}

// Scriabin's "clavier à lumières" colours (approximate), indexed by pitch class.
export const SCRIABIN = [
  '#ff2020', '#9b30ff', '#ffee00', '#b0508a', '#bfefff', '#a3002a',
  '#5d7bff', '#ff8a00', '#b56cff', '#2fd34a', '#a5677c', '#7cc8ff',
];

// Hue -> pitch class: the note whose Scriabin colour has the nearest hue.
// (His wheel follows the circle of fifths: C red, G orange, D yellow, A green, E/B blues, F♯ violet...)
const hexHue = (h) => {
  const v = parseInt(h.slice(1), 16), r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const mx = Math.max(r, g, b), c = mx - Math.min(r, g, b);
  if (!c) return 0;
  const hh = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return (hh * 60 + 360) % 360;
};
const SCRIABIN_HUE = SCRIABIN.map(hexHue);
export function hueToPitchClass(hueDeg) {
  let best = 0, bd = 999;
  for (let pc = 0; pc < 12; pc++) {
    let d = Math.abs(hueDeg - SCRIABIN_HUE[pc]); d = Math.min(d, 360 - d);
    if (d < bd) { bd = d; best = pc; }
  }
  return best;
}

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
