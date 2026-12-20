// Generated pond sounds: wing hum, dew chimes, frog croaks. No audio files.
export function createAudio() {
  let ctx = null, hum = null, humGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    hum = ctx.createOscillator(); hum.type = "sawtooth"; hum.frequency.value = 92;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
    hum.connect(filter); filter.connect(humGain); humGain.connect(ctx.destination);
    hum.start();
    return true;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    setFlight(speed, altitude, playing) {
      if (!ctx || !hum) return;
      hum.frequency.value = 74 + speed * 1.15 + altitude * 0.22;
      humGain.gain.value = playing ? 0.016 : 0.004;
    },
    dew() { tone(1320, 0.16, "sine", 0.05, 1980); },
    flower() { tone(660, 0.22, "triangle", 0.07); setTimeout(() => tone(990, 0.3, "triangle", 0.07), 110); },
    croak() { tone(150, 0.24, "square", 0.035, 88); },
    hit() { tone(220, 0.3, "sawtooth", 0.06, 70); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.07), i * 130)); },
  };
}
