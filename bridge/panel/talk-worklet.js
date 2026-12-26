// The sound of the microphone, as CanUEven hears it: 16,000 samples a second, 16 bit, one channel (panel/talk.js). It runs
// beside the page, sends pieces of a twentieth of a second to it, and keeps nothing. Where the browser gives more samples a
// second, each new one is the average of those in its place.
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
const RATE = 16000, PIECE = 800;
class ToSpeech extends AudioWorkletProcessor {
  constructor() { super(); this.piece = new Int16Array(PIECE); this.n = 0; this.sum = 0; this.weight = 0; this.step = sampleRate / RATE; }
  add(v) {
    this.piece[this.n++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    if (this.n === PIECE) { this.port.postMessage(this.piece.buffer, [this.piece.buffer]); this.piece = new Int16Array(PIECE); this.n = 0; }
  }
  process([input]) {
    const all = input?.length ?? 0, long = all ? input[0].length : 0;
    for (let i = 0; i < long; i++) {
      let v = 0; for (let c = 0; c < all; c++) v += input[c][i];
      v /= all;
      let left = 1;                                             // this sample may reach into the next place
      while (this.weight + left >= this.step) {
        const part = this.step - this.weight;
        this.add((this.sum + v * part) / this.step); left -= part; this.sum = 0; this.weight = 0;
      }
      this.sum += v * left; this.weight += left;
    }
    return true;
  }
}
registerProcessor('to-speech', ToSpeech);
