// Runs the ear on the audio thread. Its output is always silence.
import { EarCore } from './ear-core.js';

registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.k = 0;
    this.core = new EarCore(sampleRate, (e) => {
      if (e.type !== 'frame') return this.port.postMessage(e);
      const f = { ...e, spec: e.spec.slice(), chroma: e.chroma.slice(), feel: { ...e.feel } };
      if (this.k++ % 2 === 0) f.waves = this.core.waves(new Float32Array(1792));
      this.port.postMessage(f);
    });
  }
  process(inputs) {
    const ch = inputs[0]; if (!ch.length) { this.core.push(this.none ??= new Float32Array(128)); return true; } // keep the clock running
    const a = ch[0], b = ch[1]; if (!b) this.core.push(a); else { const m = this.mix ??= new Float32Array(a.length); for (let i = 0; i < a.length; i++) m[i] = (a[i] + b[i]) * 0.5; this.core.push(m); }
    return true;
  }
});
