// Collects mono PCM frames and reports a level for the meter.
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.active = false;
    this.port.onmessage = (e) => {
      if (e.data === 'start') this.active = true;
      if (e.data === 'stop') this.active = false;
    };
    this.frames = 0;
    this.peak = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) {
      let p = 0;
      for (let i = 0; i < ch.length; i++) {
        const v = Math.abs(ch[i]);
        if (v > p) p = v;
      }
      this.peak = Math.max(this.peak, p);
      if (this.active) this.port.postMessage({ pcm: ch.slice(0) });
      this.frames += ch.length;
      if (this.frames >= 2048) {
        this.port.postMessage({ level: this.peak });
        this.frames = 0;
        this.peak = 0;
      }
    }
    return true;
  }
}
registerProcessor('recorder-processor', RecorderProcessor);
