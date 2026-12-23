// Gets sound into the worklet. Nothing is ever sent to the speakers.
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

export class Ear {
  constructor(heard) { this.heard = heard; this.ctx = null; this.offset = null; this.kind = null; }
  async start() {
    if (this.ctx) return this.ctx.resume(); const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    await ctx.audioWorklet.addModule(new URL('./ear-worklet.js', import.meta.url)); this.node = new AudioWorkletNode(ctx, 'ear', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.node.port.onmessage = ({ data }) => { if (data.type === 'frame') { const o = data.t - performance.now() / 1000; this.offset = this.offset === null || Math.abs(o - this.offset) > 0.5 ? o : Math.max(this.offset - 0.0002, o); } this.heard(data); };
    this.node.connect(ctx.destination); // the worklet writes silence, this only keeps it running
    this.trim = ctx.createGain(); this.trim.connect(this.node); await ctx.resume();
  }
  // The ear's own clock, smooth between messages.
  now() { return this.offset === null ? null : performance.now() / 1000 + this.offset; }
  plug(node, kind) { this.unplug(); this.src = node; this.kind = kind; node.connect(this.trim); }
  unplug() { this.src?.disconnect(); this.stream?.getTracks().forEach((t) => t.stop()); this.src = this.stream = null; this.kind = null; }
  async mic(id) { const stream = await navigator.mediaDevices.getUserMedia({ audio: { ...RAW, ...(id ? { deviceId: { exact: id } } : {}) } }); await this.start(); this.plug(this.ctx.createMediaStreamSource(stream), 'mic'); this.stream = stream; this.device = stream.getAudioTracks()[0]?.getSettings().deviceId; }
  async tab() {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { ...RAW, suppressLocalAudioPlayback: false }, systemAudio: 'include' }); const a = stream.getAudioTracks();
    if (!a.length) { stream.getTracks().forEach((t) => t.stop()); throw new Error('That share had no sound in it. Pick a tab and switch on “Also share tab audio”.'); }
    await this.start(); this.plug(this.ctx.createMediaStreamSource(new MediaStream(a)), 'tab'); this.stream = stream; a[0].onended = () => { if (this.stream === stream) { this.unplug(); this.onlost?.(); } };
  }
  async devices() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.label); } catch { return []; } }
}
