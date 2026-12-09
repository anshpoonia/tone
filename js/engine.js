// Audio graph: master chain, dynamic "speech-band carve", generated reverb, ping-pong delay.

export class Engine {
  constructor() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }));
    this.sr = ctx.sampleRate;

    // Everything musical -> mix -> carve (dynamic EQ that gets out of the speech band)
    // -> air shelf -> trim -> glue compressor -> limiter -> master volume -> speakers (+ analysis tap)
    // (volume sits after the dynamics because DynamicsCompressorNode adds automatic make-up gain)
    this.mix = ctx.createGain(); this.mix.gain.value = 0.5;
    this.carve = ctx.createBiquadFilter();
    this.carve.type = 'peaking'; this.carve.frequency.value = 1100; this.carve.Q.value = 0.5; this.carve.gain.value = 0;
    this.air = ctx.createBiquadFilter();
    this.air.type = 'highshelf'; this.air.frequency.value = 6000; this.air.gain.value = 0;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 12; this.comp.ratio.value = 2.5;
    this.comp.attack.value = 0.02; this.comp.release.value = 0.4;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -4; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.12;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.out = ctx.createGain(); // analysis tap of what we play (pre-volume)
    this.mix.connect(this.carve).connect(this.air).connect(this.comp).connect(this.limiter).connect(this.master);
    this.master.connect(ctx.destination);
    this.limiter.connect(this.out); // tap before the volume knob: visuals keep reacting even at volume 0

    // Reverb (convolution with a generated impulse response)
    this.verbIn = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.verbOut = ctx.createGain(); this.verbOut.gain.value = 0.9;
    this.verbIn.connect(this.convolver).connect(this.verbOut).connect(this.mix);

    // Ping-pong delay with damping in the loop
    this.delayIn = ctx.createGain();
    const dl = ctx.createDelay(3), dr = ctx.createDelay(3);
    dl.delayTime.value = 0.43; dr.delayTime.value = 0.64;
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 3200;
    this.delayFb = ctx.createGain(); this.delayFb.gain.value = 0.45;
    const fb2 = ctx.createGain(); fb2.gain.value = 0.45;
    this.delayIn.connect(dl);
    dl.connect(damp).connect(this.delayFb).connect(dr);
    dr.connect(fb2).connect(dl);
    const merger = ctx.createChannelMerger(2);
    dl.connect(merger, 0, 0); dr.connect(merger, 0, 1);
    this.delayOut = ctx.createGain(); this.delayOut.gain.value = 0.6;
    merger.connect(this.delayOut);
    this.delayOut.connect(this.mix);
    this.delayOut.connect(this.verbIn);
    this.dl = dl; this.dr = dr;

    this.noiseBuf = this.makePinkNoise(5);
    this.reverbSeconds = 0;
    this.setReverb(9);
  }

  get now() { return this.ctx.currentTime; }

  ramp(param, v, tau = 0.4) {
    param.cancelScheduledValues(this.ctx.currentTime);
    param.setTargetAtTime(v, this.ctx.currentTime, Math.max(0.005, tau));
  }

  // A layer bus with its own level and reverb/delay sends.
  bus(verb = 0.5, delay = 0) {
    const ctx = this.ctx;
    const inp = ctx.createGain();
    const level = ctx.createGain(); level.gain.value = 0;
    const vs = ctx.createGain(); vs.gain.value = verb;
    const ds = ctx.createGain(); ds.gain.value = delay;
    inp.connect(level);
    level.connect(this.mix);
    level.connect(vs).connect(this.verbIn);
    level.connect(ds).connect(this.delayIn);
    return { in: inp, level, verb: vs, delay: ds };
  }

  makePinkNoise(seconds) {
    const len = Math.floor(this.sr * seconds);
    const buf = this.ctx.createBuffer(2, len, this.sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) { // Paul Kellet's pink filter
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  noise(offset = Math.random() * 4) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    s.start(this.ctx.currentTime, offset);
    return s;
  }

  shaper(k = 2) {
    const ws = this.ctx.createWaveShaper();
    const n = 2048, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k); }
    ws.curve = curve; ws.oversample = '2x';
    return ws;
  }

  // PeriodicWave from harmonic amplitudes [h1, h2, ...]
  wave(amps) {
    const real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1);
    amps.forEach((a, i) => (imag[i + 1] = a));
    return this.ctx.createPeriodicWave(real, imag);
  }

  // Synthetic hall: decorrelated noise, exponential decay (T60), darkening over time.
  setReverb(seconds) {
    seconds = Math.max(1, Math.min(16, seconds));
    if (Math.abs(seconds - this.reverbSeconds) < 0.25) return;
    this.reverbSeconds = seconds;
    const sr = this.sr, len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(2, len, sr);
    const pre = Math.floor(0.025 * sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp((-6.9 * t) / seconds) * Math.min(1, i / (0.004 * sr));
        const a = 0.9 * Math.exp(-t / (seconds * 0.3)) + 0.04; // one-pole LP closes over time
        y += a * ((Math.random() * 2 - 1) - y);
        d[i] = i < pre ? 0 : y * env;
      }
      // a few early reflections
      for (let r = 0; r < 8; r++) {
        const at = pre + Math.floor(Math.random() * 0.08 * sr);
        d[at] += (Math.random() * 2 - 1) * 0.5;
      }
    }
    this.convolver.buffer = buf;
  }

  setDelayTime(sec) {
    this.ramp(this.dl.delayTime, sec, 0.5);
    this.ramp(this.dr.delayTime, sec * 1.5, 0.5);
  }

  async resume() { if (this.ctx.state !== 'running') await this.ctx.resume(); }
}
