class MicFrames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Int16Array(1600);
    this.index = 0;
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples)
      for (const value of samples) {
        this.frame[this.index++] = Math.round(
          Math.max(-1, Math.min(1, value)) * 32767,
        );
        if (this.index === this.frame.length) {
          this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
          this.frame = new Int16Array(1600);
          this.index = 0;
        }
      }
    return true;
  }
}
registerProcessor("hawa-mic", MicFrames);
