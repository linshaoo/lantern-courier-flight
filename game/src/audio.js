// Procedural WebAudio: engine hum tied to throttle, gate chimes, wind.
export function makeAudio() {
  let ctx = null, engine = null, gain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      gain = ctx.createGain(); gain.gain.value = 0;
      engine.connect(filter).connect(gain).connect(ctx.destination);
      engine.start();
    } catch { ctx = null; }
  }
  return {
    start: ensure,
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    update(throttle, flying) {
      if (!ctx || !engine) return;
      engine.frequency.value = 55 + throttle * 95;
      gain.gain.value = muted || !flying ? 0 : 0.018 + throttle * 0.035;
    },
    chime(good = true) {
      if (!ctx || muted) return;
      const notes = good ? [659, 880, 1318] : [220, 174];
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.5);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.11); o.stop(ctx.currentTime + i * 0.11 + 0.55);
      });
    },
  };
}
