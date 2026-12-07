// Senja Strikers — all sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let cheerLevel = 0; // 0 quiet .. 1 roaring

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.015;
      crowdGain.connect(ctx.destination);
      startCrowdBed();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // A soft looped bed of crowd murmur, built from filtered noise.
  function startCrowdBed() {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 0.6;
    source.connect(filter); filter.connect(crowdGain);
    source.start();
  }

  function blip(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(); osc.stop(c.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    kick(power) { blip(150 + power * 0.12, 0.09, 'sine', 0.25, 60); },
    pass() { blip(320, 0.07, 'triangle', 0.14, 210); },
    whistle(long) {
      blip(2100, long ? 0.7 : 0.25, 'square', 0.07);
      if (long) setTimeout(() => blip(2100, 0.7, 'square', 0.07), 120);
    },
    cheer() {
      cheerLevel = 1;
      if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
      setTimeout(() => {
        cheerLevel = 0;
        if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.015, ctx.currentTime + 1.4);
      }, 2200);
    },
    get cheerLevel() { return cheerLevel; },
  };
}
