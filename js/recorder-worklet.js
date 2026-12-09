// Streams mic samples to the main thread in 4096-sample blocks (for the dream layer).
class RoomtoneRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(4096);
    this.i = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let k = 0; k < ch.length; k++) {
        this.buf[this.i++] = ch[k];
        if (this.i === this.buf.length) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.buf = new Float32Array(4096);
          this.i = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('roomtone-recorder', RoomtoneRecorder);
