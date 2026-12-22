// Procedural WebAudio: a puttering engine whose pitch follows speed, a
// marimba-ish pentatonic race tune, and little synth stingers for pickups,
// boosts, spins and the finish fanfare. No audio files anywhere.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let tuneTimer = 0;
  let tuneStep = 0;

  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  const TUNE = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, -1,
                0, 2, 4, 2, 5, 4, 2, 1, 3, 2, 1, 0, -1, -1, 0, -1];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function blip(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },

    // Called every frame while racing: engine pitch + the looping tune.
    update(dt, speedRatio, racing) {
      if (!ctx) return;
      const target = racing ? 0.05 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165, ctx.currentTime, 0.06);
      if (racing) {
        tuneTimer -= dt;
        if (tuneTimer <= 0) {
          tuneTimer = 0.21;
          const note = TUNE[tuneStep % TUNE.length];
          tuneStep++;
          if (note >= 0) blip(SCALE[note], 0.24, 'triangle', 0.11);
          if (tuneStep % 8 === 0) blip(SCALE[0] / 2, 0.5, 'sine', 0.14);
        }
      }
    },

    countdown(final) { blip(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.16); },
    pickup() { blip(660, 0.12, 'triangle', 0.2); blip(990, 0.18, 'triangle', 0.2, null, 0.07); },
    boost() { blip(220, 0.45, 'sawtooth', 0.14, 920); },
    pad() { blip(330, 0.3, 'sawtooth', 0.12, 760); },
    spin() { blip(720, 0.55, 'square', 0.13, 140); },
    shieldPop() { blip(1180, 0.2, 'sine', 0.2, 420); },
    lap() { [523, 659, 784].forEach((f, i) => blip(f, 0.22, 'triangle', 0.18, null, i * 0.09)); },
    fanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => blip(f, 0.42, 'triangle', 0.22, null, i * 0.16));
    },
    click() { blip(520, 0.07, 'triangle', 0.14); },
  };
}
