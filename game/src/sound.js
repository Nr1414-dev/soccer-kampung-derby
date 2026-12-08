// Synthesized sound only: no audio files, no network. A kick thump, a pass
// tick, the referee whistle, and a crowd cheer built from filtered noise.
// Everything is lazy: the AudioContext starts on the first user gesture.
export function createSound() {
  let context = null;
  let muted = false;
  let cheerNodes = null;
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }
  function tone(freq, dur, type, gain) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }
  function noise(dur, gain, filterFreq) {
    const ctx = ensure();
    if (!ctx || muted) return null;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
    return src;
  }
  return {
    unlock() {
      ensure();
    },
    kick(power) {
      tone(120 + power * 60, 0.09, 'sine', 0.5);
      noise(0.06, 0.25, 900);
    },
    pass() {
      tone(340, 0.06, 'triangle', 0.25);
    },
    bounce() {
      tone(180, 0.05, 'sine', 0.15);
    },
    whistle(long) {
      const ctx = ensure();
      if (!ctx || muted) return;
      tone(2350, long ? 0.7 : 0.25, 'square', 0.12);
      if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.12), 250);
    },
    cheer() {
      if (cheerNodes) return;
      const src = noise(2.4, 0.5, 1100);
      cheerNodes = src;
      if (src) src.onended = () => { cheerNodes = null; };
      tone(660, 0.4, 'triangle', 0.15);
      setTimeout(() => tone(880, 0.4, 'triangle', 0.15), 150);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
