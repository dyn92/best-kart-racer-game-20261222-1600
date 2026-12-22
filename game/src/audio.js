// Procedural sound: engine hum, a little marimba-ish race tune and the
// usual kart noises, all synthesised with WebAudio. No audio files, so
// the game stays a handful of static files that play offline.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  // Browsers only let audio start from a gesture; call on first input.
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.16, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.12, from = 400, to = 2400, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  }

  // speedPercent 0..1.15 (boost overshoots), racing gates the hum.
  engine(speedPercent, racing) {
    if (!this.ctx) return;
    const freq = 55 + speedPercent * 165;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedPercent * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedPercent * 0.03 : 0, t, 0.1);
  }

  // A sunny four-bar loop: bass on the beat, plucked melody over the top.
  music(dt, racing) {
    if (!this.ctx || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const bass = [110, 0, 110, 0, 130.8, 0, 98, 0, 87.3, 0, 87.3, 0, 98, 0, 123.5, 0];
    const tune = [440, 0, 523.3, 659.3, 0, 587.3, 523.3, 0, 392, 0, 440, 523.3, 587.3, 0, 659.3, 0,
      698.5, 0, 659.3, 587.3, 523.3, 0, 440, 0, 493.9, 0, 587.3, 0, 440, 0, 0, 0];
    const b = bass[this.step % bass.length];
    const m = tune[this.step % tune.length];
    if (b) this.tone(b, 0.2, { type: 'triangle', gain: 0.13 });
    if (m) this.tone(m, 0.24, { type: 'sine', gain: 0.055 });
    if (this.step % 4 === 2) this.noise(0.05, { gain: 0.02, from: 6000, to: 8000 });
    this.step++;
  }

  countdown(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, { type: 'square', gain: 0.1 }); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, { gain: 0.11, delay: i * 0.06 })); }
  boost() { this.noise(0.7, { gain: 0.16, from: 500, to: 3600 }); this.tone(220, 0.6, { type: 'sawtooth', gain: 0.05, slideTo: 660 }); }
  driftCharge(level) { this.tone(500 + level * 500, 0.12, { type: 'triangle', gain: 0.07 }); }
  bump() { this.noise(0.16, { gain: 0.18, from: 220, to: 90 }); this.tone(90, 0.18, { type: 'sine', gain: 0.16, slideTo: 50 }); }
  spin() { this.tone(700, 0.7, { type: 'square', gain: 0.07, slideTo: 140 }); }
  shieldPop() { this.tone(1200, 0.25, { gain: 0.12, slideTo: 500 }); this.noise(0.2, { gain: 0.08, from: 2000, to: 600 }); }
  lap() { [523.3, 659.3, 784].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.12, delay: i * 0.09 })); }
  fanfare() {
    [523.3, 659.3, 784, 1046.5, 784, 1046.5].forEach((f, i) =>
      this.tone(f, 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.15 }));
  }
  click() { this.tone(900, 0.06, { type: 'triangle', gain: 0.07 }); }
}
