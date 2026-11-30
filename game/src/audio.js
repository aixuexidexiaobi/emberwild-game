// Tiny synthesized sound effects. No audio assets: a few WebAudio blips,
// created lazily on the first user gesture so browsers stay quiet until then.

let ctx = null;

function ensure() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, dur, type = 'sine', gain = 0.08) {
  const ac = ensure();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is garnish; a silent game is still a game.
  }
}

export const sfx = {
  chop() {
    blip(180, 0.09, 'square', 0.06);
  },
  pickup() {
    blip(660, 0.08, 'sine', 0.07);
  },
  cook() {
    blip(520, 0.12, 'triangle', 0.07);
    setTimeout(() => blip(780, 0.1, 'triangle', 0.05), 90);
  },
  hurt() {
    blip(110, 0.2, 'sawtooth', 0.08);
  },
  build() {
    blip(240, 0.1, 'square', 0.06);
    setTimeout(() => blip(320, 0.1, 'square', 0.05), 80);
  },
  dawn() {
    blip(440, 0.25, 'sine', 0.06);
    setTimeout(() => blip(554, 0.25, 'sine', 0.06), 160);
    setTimeout(() => blip(659, 0.35, 'sine', 0.06), 320);
  },
};
