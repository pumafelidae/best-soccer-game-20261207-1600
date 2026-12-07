// Aurora Cup — audio.js
// One clear job: every sound is synthesized live with WebAudio — kick thump,
// pass tick, referee whistle, goal cheer and UI clicks. No audio files, no
// network, nothing copied: all of it is original synthesis.

let ctx = null;
let muted = false;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    crowdGain.connect(ctx.destination);
    startCrowdBed();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t);
}

// A low crowd bed that swells after a goal and settles again.
function startCrowdBed() {
  if (!ctx || !crowdGain) return;
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  src.connect(filter);
  filter.connect(crowdGain);
  src.start();
  crowdGain.gain.value = muted ? 0 : 0.05;
}

export function playKick(power) {
  tone(150, 0.12, 'sine', 0.5, 55);
  noiseBurst(0.06, 0.25 * (power || 1), 1400);
}

export function playPass() {
  tone(420, 0.07, 'triangle', 0.22, 300);
}

export function playClick() {
  tone(660, 0.05, 'square', 0.1);
}

export function playWhistle(times) {
  const count = times || 1;
  for (let i = 0; i < count; i++) {
    const delay = i * 0.45;
    setTimeout(() => {
      if (!ctx || muted) return;
      tone(2350, 0.32, 'square', 0.12);
      tone(2450, 0.32, 'square', 0.08);
    }, delay * 1000);
  }
}

export function playGoalCheer() {
  if (!ctx || muted) return;
  noiseBurst(1.6, 0.5, 1100);
  noiseBurst(1.2, 0.35, 700);
  tone(523, 0.5, 'triangle', 0.16);
  setTimeout(() => tone(659, 0.5, 'triangle', 0.16), 160);
  setTimeout(() => tone(784, 0.8, 'triangle', 0.2), 320);
  if (crowdGain) {
    crowdGain.gain.cancelScheduledValues(ctx.currentTime);
    crowdGain.gain.setValueAtTime(0.22, ctx.currentTime);
    crowdGain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 3.5);
  }
}

export function playSave() {
  tone(300, 0.15, 'sine', 0.3, 140);
  noiseBurst(0.1, 0.2, 900);
}
