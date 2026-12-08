// Tiny WebAudio sounds, all generated in code — there are no audio files.
// A kick is a short thump, a goal is a whistle and a rising cheer of noise,
// full time is three whistles. Browsers require a user gesture before audio
// can start, so the context is created lazily on the first start action.

export function createSound() {
  let ctx = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, seconds, type, gain, when = 0) {
    const audio = ensure();
    if (!audio) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start(audio.currentTime + when);
    osc.stop(audio.currentTime + when + seconds);
  }

  function noise(seconds, gain, when = 0) {
    const audio = ensure();
    if (!audio) return;
    const length = Math.floor(audio.sampleRate * seconds);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const amp = audio.createGain();
    amp.gain.value = gain;
    source.connect(amp).connect(audio.destination);
    source.start(audio.currentTime + when);
  }

  return {
    unlock() { ensure(); },
    kick() { blip(140, 0.09, 'square', 0.12); },
    goal() {
      blip(2200, 0.35, 'sawtooth', 0.06);
      noise(0.9, 0.16, 0.05);
      blip(523, 0.4, 'triangle', 0.1, 0.1);
      blip(784, 0.5, 'triangle', 0.1, 0.22);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) blip(2350, 0.16, 'sawtooth', 0.05, i * 0.22);
    },
  };
}
