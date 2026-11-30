// audio.js — tiny synthesized WebAudio blips. No audio files, no network.
// A single AudioContext is created lazily on the first user gesture.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  _noise(dur, vol, low) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = low ? 'lowpass' : 'highpass';
    f.frequency.value = low ? 900 : 1800;
    const g = this.ctx.createGain();
    g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(t);
  }
  swing()  { this._noise(0.06, 0.06); this._tone(320, 0.06, 'sine', 0.05, 180); }
  hit()    { this._noise(0.09, 0.22, true); this._tone(160, 0.12, 'square', 0.14, 60); }
  heavy()  { this._noise(0.16, 0.3, true); this._tone(110, 0.22, 'sawtooth', 0.16, 40); }
  block()  { this._tone(520, 0.07, 'triangle', 0.12, 380); }
  ko()     { this._tone(220, 0.5, 'sawtooth', 0.18, 40); this._noise(0.4, 0.2, true); }
  jump()   { this._tone(240, 0.1, 'sine', 0.07, 480); }
  select() { this._tone(660, 0.07, 'square', 0.08); this._tone(880, 0.09, 'square', 0.08); }
  round()  { this._tone(440, 0.12, 'square', 0.1); this._tone(660, 0.14, 'square', 0.1); this._tone(880, 0.2, 'square', 0.12); }
  special(){ this._tone(180, 0.25, 'sawtooth', 0.12, 900); this._noise(0.18, 0.12); }
}
