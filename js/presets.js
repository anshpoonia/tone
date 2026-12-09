// Atmospheres: every one is just numbers over the same engine.
// levels: base gain of each layer (the drawer's mix sliders multiply these).
export const ATMOS = {
  'NEON RAIN': {
    blurb: 'CS-80 brass pads, rain on neon, glass glints',
    palette: ['#07030d', '#5b0f73', '#ff2a8a', '#3ff0ff'],
    root: 2, bias: -0.15,
    pad: { wave: 'sawtooth', spread: 11, q: 4.5, lo: 240, hi: 2600 },
    levels: { pad: 0.9, sub: 0.45, throat: 0, shepard: 0, cluster: 0, organ: 0, glints: 0.75, weather: 0.6, dream: 0.55, choir: 0.35, pulse: 0 },
    weather: 'rain', pulse: 'none', glint: 'bell', reverb: 10, delay: 0.43,
    stretch: 12, dreamPitch: 0, chord: [12, 24], braam: false,
    scenes: ['pulsar', 'esper', 'cymatics', 'horizon'],
  },
  'DEEP DESERT': {
    blurb: 'throat singing, overtone whistles, sub-bass, wind',
    palette: ['#0a0602', '#6b2a07', '#e0892b', '#4fb3ff'],
    root: 1, bias: -0.55,
    pad: { wave: 'sawtooth', spread: 5, q: 2, lo: 160, hi: 900 },
    levels: { pad: 0.35, sub: 0.85, throat: 0.85, shepard: 0, cluster: 0, organ: 0, glints: 0.35, weather: 0.7, dream: 0.45, choir: 0.25, pulse: 0.55 },
    weather: 'wind', pulse: 'heart', glint: 'pluck', reverb: 7, delay: 0.6,
    stretch: 16, dreamPitch: -12, chord: [16, 32], braam: true,
    scenes: ['cymatics', 'horizon', 'esper', 'pulsar'],
  },
  'DREAM COLLAPSE': {
    blurb: 'the room slowed 20x, endless Shepard rise, BRAAAM',
    palette: ['#020409', '#16324f', '#86b0d4', '#ffc861'],
    root: 9, bias: -0.3,
    pad: { wave: 'sawtooth', spread: 8, q: 1.5, lo: 260, hi: 1700 },
    levels: { pad: 0.5, sub: 0.6, throat: 0, shepard: 0.6, cluster: 0, organ: 0, glints: 0.35, weather: 0, dream: 1, choir: 0.3, pulse: 0.35 },
    weather: 'none', pulse: 'heart', glint: 'bell', reverb: 12, delay: 0.75,
    stretch: 22, dreamPitch: -12, chord: [14, 28], braam: true,
    scenes: ['cymatics', 'pulsar', 'horizon', 'esper'],
  },
  'EVENT HORIZON': {
    blurb: 'additive organ, a clock that ticks every 1.25 s',
    palette: ['#000000', '#3d2b10', '#ffb347', '#fff6e0'],
    root: 4, bias: 0.35,
    pad: { wave: 'sine', spread: 4, q: 1, lo: 300, hi: 1500 },
    levels: { pad: 0.2, sub: 0.55, throat: 0, shepard: 0.15, cluster: 0, organ: 0.85, glints: 0.4, weather: 0, dream: 0.5, choir: 0.3, pulse: 0.6 },
    weather: 'none', pulse: 'tick', glint: 'bell', reverb: 14, delay: 0.625,
    stretch: 14, dreamPitch: 0, chord: [10, 20], braam: false,
    scenes: ['horizon', 'cymatics', 'pulsar'],
  },
  'MONOLITH': {
    blurb: 'Ligeti micropolyphony, formant choir, cold stone',
    palette: ['#050000', '#4a0000', '#d1001f', '#f2efe6'],
    root: 0, bias: -0.8,
    pad: { wave: 'triangle', spread: 22, q: 1, lo: 300, hi: 1400 },
    levels: { pad: 0.3, sub: 0.5, throat: 0.4, shepard: 0, cluster: 0.95, organ: 0, glints: 0.2, weather: 0, dream: 0.65, choir: 0.35, pulse: 0 },
    weather: 'none', pulse: 'none', glint: 'pluck', reverb: 11, delay: 0.9,
    stretch: 26, dreamPitch: 0, chord: [20, 40], braam: false,
    scenes: ['pulsar', 'cymatics', 'esper', 'horizon'],
  },
};

export const LAYERS = ['pad', 'sub', 'throat', 'shepard', 'cluster', 'organ', 'glints', 'weather', 'dream', 'choir', 'pulse'];
