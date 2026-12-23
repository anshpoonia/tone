// Which print suits this music? Not a genre detector: a few honest measurements and the closest style.
const g = (x, m, w) => -0.5 * ((x - m) / w) ** 2, fit = (x, ...ms) => Math.max(...ms.map(([m, w]) => g(x, m, w)));
export function guess(f, bpm) {
  const p = f.pulse, four = f.four, back = f.back, flat = f.flat, busy = f.busy, loose = Math.max(0, p - 0.3) * 6;
  return {
    engraving: (f.heard > 11 ? 0.6 : -9) - loose - f.busy * 2.5 - back,
    mixtape: fit(bpm, [88, 13], [142, 14], [70, 8]) + g(four, 0.2, 0.32) + g(flat, 0.06, 0.09) + g(busy, 0.55, 0.3),
    bubblegum: fit(bpm, [108, 13]) + g(four, 0.55, 0.3) + g(flat, 0.07, 0.09) + g(back, 1, 0.5) - 0.1,
    mirrorball: fit(bpm, [116, 5.5]) + g(four, 1, 0.25) + g(back, 1, 0.45) + g(busy, 0.7, 0.3) - 0.1,
    afterglow: fit(bpm, [123.5, 3.5]) + g(four, 0.95, 0.25) + g(flat, 0.1, 0.09) + g(busy, 0.6, 0.25) - 0.1,
    machine: fit(bpm, [134, 6]) + g(four, 1, 0.22) + g(flat, 0.11, 0.1) + g(busy, 0.92, 0.2) + g(back, 0.4, 0.6),
    overdrive: fit(bpm, [128, 4], [150, 5], [174, 6]) + g(four, 0.95, 0.35) + g(flat, 0.24, 0.1) + g(back, 1, 0.5) - 0.1,
    xerox: fit(bpm, [142, 24], [115, 18]) + g(four, 0.4, 0.26) + g(flat, 0.27, 0.09) + g(back, 1, 0.45),
  };
}
export const best = (scores) => Object.keys(scores).reduce((a, k) => (scores[k] > scores[a] ? k : a));
