// SENJA GP — audio.js
// One job: every sound, synthesized with WebAudio. No audio files ship,
// so the game stays offline and the dossier stays small.

let ctx = null;
let engineOsc = null;
let engineOsc2 = null;
let engineGain = null;
let skidGain = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineGain.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineOsc.connect(engineGain);
    engineOsc.start();
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 90;
    const g2 = ctx.createGain();
    g2.gain.value = 0.4;
    engineOsc2.connect(g2);
    g2.connect(engineGain);
    engineOsc2.start();
    // Skid: looped noise through a bandpass, gain driven by drifting.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(filter);
    filter.connect(skidGain);
    skidGain.connect(ctx.destination);
    noise.start();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

function beep(freq, when, dur, type, vol) {
  const c = ensure();
  if (!c || muted) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol || 0.2, c.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + when + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(c.currentTime + when);
  osc.stop(c.currentTime + when + dur + 0.05);
}

export function playCountdownTick(final) {
  beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 'sine', 0.25);
}

export function playFinish() {
  beep(523, 0, 0.18, 'triangle', 0.25);
  beep(659, 0.18, 0.18, 'triangle', 0.25);
  beep(784, 0.36, 0.4, 'triangle', 0.25);
}

export function playBump() {
  beep(140, 0, 0.15, 'sawtooth', 0.2);
}

// Called every frame while racing: engine pitch follows speed, skid noise
// follows drifting. Silent when the tab has no audio gesture yet.
export function updateEngine(speedPercent, drifting, boosting, racing) {
  const c = ensure();
  if (!c || !engineGain) return;
  if (!racing || muted) {
    engineGain.gain.setTargetAtTime(0, c.currentTime, 0.1);
    if (skidGain) skidGain.gain.setTargetAtTime(0, c.currentTime, 0.1);
    return;
  }
  const base = 55 + speedPercent * 165 + (boosting ? 30 : 0);
  engineOsc.frequency.setTargetAtTime(base, c.currentTime, 0.05);
  engineOsc2.frequency.setTargetAtTime(base * 1.5, c.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(0.05 + speedPercent * 0.05, c.currentTime, 0.1);
  if (skidGain) skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, c.currentTime, 0.08);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
