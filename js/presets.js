// Atmospheres: every one is just numbers over the same engine.
// family: 'calm' (warm, colourful, soft post-FX) or 'cyber' (dystopian, glitchy).
// levels: base gain of each layer (the drawer's mix sliders multiply these).

export const FX = {
  calm: { glitch: 0, ca: 0.15, grain: 0.022, scan: 0, flash: 0, bloom: 0.9, exposure: 0.8, bloomLo: 0.72 },
  cyber: { glitch: 1, ca: 1, grain: 0.06, scan: 1, flash: 1, bloom: 1, exposure: 1.1, bloomLo: 0.35 },
};

export const ATMOS = {
  // ---------- calm ----------
  'GOLDEN DRIFT': {
    family: 'calm', blurb: 'warm wind over endless dunes, the sun going down slow',
    palette: ['#2b1b4a', '#c8577a', '#ffb25c', '#fff1d0'],
    root: 7, bias: 0.55,
    pad: { wave: 'triangle', spread: 6, q: 0.8, lo: 380, hi: 2400 },
    levels: { pad: 0.75, sub: 0.35, throat: 0, shepard: 0, cluster: 0, organ: 0.25, glints: 0.55, weather: 0.35, dream: 0.55, choir: 0.3, pulse: 0 },
    weather: 'wind', pulse: 'none', glint: 'kalimba', glintRange: [62, 86], reverb: 12, delay: 0.5,
    stretch: 24, dreamPitch: 12, tune: 0.85, chord: [16, 30], braam: false,
    scenes: ['dunes', 'cymatics', 'pulsar'],
  },
  'BLUE HOUR': {
    family: 'calm', blurb: 'the first stars, cool sand, a ribbon of sound across the sky',
    palette: ['#0b1030', '#2c4a8c', '#ff9fb2', '#c9f2ff'],
    root: 4, bias: 0.25,
    pad: { wave: 'triangle', spread: 9, q: 1.2, lo: 300, hi: 1800 },
    levels: { pad: 0.65, sub: 0.4, throat: 0, shepard: 0, cluster: 0.2, organ: 0, glints: 0.5, weather: 0.25, dream: 0.65, choir: 0.3, pulse: 0 },
    weather: 'wind', pulse: 'none', glint: 'chime', glintRange: [64, 88], reverb: 14, delay: 0.66,
    stretch: 30, dreamPitch: 0, tune: 0.8, chord: [18, 34], braam: false,
    scenes: ['dunes', 'horizon', 'cymatics'],
  },
  'FIRST LIGHT': {
    family: 'calm', blurb: 'pastel dawn, soft organ, little wooden notes',
    palette: ['#5b6fb5', '#f4a7b9', '#ffd6a0', '#fffaf0'],
    root: 2, bias: 0.8,
    pad: { wave: 'triangle', spread: 5, q: 0.7, lo: 450, hi: 3000 },
    levels: { pad: 0.55, sub: 0.3, throat: 0, shepard: 0, cluster: 0, organ: 0.45, glints: 0.6, weather: 0.2, dream: 0.5, choir: 0.3, pulse: 0 },
    weather: 'wind', pulse: 'none', glint: 'kalimba', glintRange: [67, 91], reverb: 10, delay: 0.42,
    stretch: 18, dreamPitch: 12, tune: 0.85, chord: [12, 24], braam: false,
    scenes: ['dunes', 'cymatics', 'pulsar'],
  },

  // ---------- dystopian ----------
  'NEON RAIN': {
    family: 'cyber', blurb: 'CS-80 brass pads, rain on neon, glass glints',
    palette: ['#07030d', '#5b0f73', '#ff2a8a', '#3ff0ff'],
    root: 2, bias: -0.15,
    pad: { wave: 'sawtooth', spread: 11, q: 4.5, lo: 240, hi: 2600 },
    levels: { pad: 0.9, sub: 0.45, throat: 0, shepard: 0, cluster: 0, organ: 0, glints: 0.75, weather: 0.6, dream: 0.55, choir: 0.35, pulse: 0 },
    weather: 'rain', pulse: 'none', glint: 'bell', glintRange: [70, 96], reverb: 10, delay: 0.43,
    stretch: 12, dreamPitch: 0, tune: 0.6, chord: [12, 24], braam: false,
    scenes: ['pulsar', 'esper', 'cymatics', 'horizon'],
  },
  'DEEP DESERT': {
    family: 'cyber', blurb: 'throat singing, overtone whistles, sub-bass, wind',
    palette: ['#0a0602', '#6b2a07', '#e0892b', '#4fb3ff'],
    root: 1, bias: -0.55,
    pad: { wave: 'sawtooth', spread: 5, q: 2, lo: 160, hi: 900 },
    levels: { pad: 0.35, sub: 0.85, throat: 0.85, shepard: 0, cluster: 0, organ: 0, glints: 0.35, weather: 0.7, dream: 0.45, choir: 0.25, pulse: 0.55 },
    weather: 'wind', pulse: 'heart', glint: 'pluck', glintRange: [70, 96], reverb: 7, delay: 0.6,
    stretch: 16, dreamPitch: -12, tune: 0.6, chord: [16, 32], braam: true,
    scenes: ['dunes', 'cymatics', 'horizon', 'esper', 'pulsar'],
  },
  'DREAM COLLAPSE': {
    family: 'cyber', blurb: 'the room slowed 20x, endless Shepard rise, BRAAAM',
    palette: ['#020409', '#16324f', '#86b0d4', '#ffc861'],
    root: 9, bias: -0.3,
    pad: { wave: 'sawtooth', spread: 8, q: 1.5, lo: 260, hi: 1700 },
    levels: { pad: 0.5, sub: 0.6, throat: 0, shepard: 0.6, cluster: 0, organ: 0, glints: 0.35, weather: 0, dream: 1, choir: 0.3, pulse: 0.35 },
    weather: 'none', pulse: 'heart', glint: 'bell', glintRange: [70, 96], reverb: 12, delay: 0.75,
    stretch: 22, dreamPitch: -12, tune: 0.6, chord: [14, 28], braam: true,
    scenes: ['cymatics', 'pulsar', 'horizon', 'esper'],
  },
  'EVENT HORIZON': {
    family: 'cyber', blurb: 'additive organ, a clock that ticks every 1.25 s',
    palette: ['#000000', '#3d2b10', '#ffb347', '#fff6e0'],
    root: 4, bias: 0.35,
    pad: { wave: 'sine', spread: 4, q: 1, lo: 300, hi: 1500 },
    levels: { pad: 0.2, sub: 0.55, throat: 0, shepard: 0.15, cluster: 0, organ: 0.85, glints: 0.4, weather: 0, dream: 0.5, choir: 0.3, pulse: 0.6 },
    weather: 'none', pulse: 'tick', glint: 'bell', glintRange: [70, 96], reverb: 14, delay: 0.625,
    stretch: 14, dreamPitch: 0, tune: 0.6, chord: [10, 20], braam: false,
    scenes: ['horizon', 'cymatics', 'pulsar'],
  },
  'MONOLITH': {
    family: 'cyber', blurb: 'Ligeti micropolyphony, formant choir, cold stone',
    palette: ['#050000', '#4a0000', '#d1001f', '#f2efe6'],
    root: 0, bias: -0.8,
    pad: { wave: 'triangle', spread: 22, q: 1, lo: 300, hi: 1400 },
    levels: { pad: 0.3, sub: 0.5, throat: 0.4, shepard: 0, cluster: 0.95, organ: 0, glints: 0.2, weather: 0, dream: 0.65, choir: 0.35, pulse: 0 },
    weather: 'none', pulse: 'none', glint: 'pluck', glintRange: [70, 96], reverb: 11, delay: 0.9,
    stretch: 26, dreamPitch: 0, tune: 0.6, chord: [20, 40], braam: false,
    scenes: ['pulsar', 'cymatics', 'esper', 'horizon'],
  },
};

export const LAYERS = ['pad', 'sub', 'throat', 'shepard', 'cluster', 'organ', 'glints', 'weather', 'dream', 'choir', 'pulse'];
