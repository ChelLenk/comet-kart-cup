// Tiny synthesized sound: engine hum, countdown beeps, item jingles, coin dings,
// boost whoosh and crash thumps. No audio files, everything is oscillators/noise.
let ctx = null, master = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  } catch (e) { ctx = null; }
}
export function setEngine(speedPercent, racing) {
  if (!ctx || !engineOsc) return;
  engineOsc.frequency.setTargetAtTime(55 + speedPercent * 190, ctx.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedPercent * 0.05 : 0, ctx.currentTime, 0.1);
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function tone(freq, dur, type = 'square', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.2); },
  coin() { tone(1320, 0.09, 'sine', 0.14); tone(1760, 0.14, 'sine', 0.12, null, 0.06); },
  itemGet() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.16, null, i * 0.07)); },
  roulette() { tone(900 + Math.random() * 500, 0.05, 'square', 0.05); },
  boost() { tone(300, 0.55, 'sawtooth', 0.14, 1400); },
  shield() { tone(520, 0.35, 'sine', 0.16, 1040); },
  magnet() { [440, 554, 659].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, null, i * 0.08)); },
  peel() { tone(700, 0.2, 'sine', 0.13, 240); },
  seeker() { tone(1500, 0.4, 'sawtooth', 0.08, 700); },
  crash() { tone(140, 0.3, 'sawtooth', 0.22, 55); tone(90, 0.35, 'square', 0.16, 45, 0.03); },
  spin() { tone(900, 0.6, 'triangle', 0.15, 180); },
  lap(finalLap) { [784, 988, 1175].forEach((f, i) => tone(f, 0.16, 'square', 0.13, null, i * 0.09)); if (finalLap) tone(1568, 0.3, 'square', 0.14, null, 0.3); },
  finish(win) { (win ? [659, 784, 988, 1319, 1568] : [523, 494, 440, 392]).forEach((f, i) => tone(f, 0.28, 'triangle', 0.17, null, i * 0.15)); },
  click() { tone(700, 0.06, 'square', 0.08); },
};
