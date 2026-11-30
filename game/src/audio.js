// Synthesized sounds for Emberwood: every sound is built with WebAudio oscillators
// and filtered noise, so the game ships no audio files at all.
let ctx = null;
let master = null;
let muted = false;
let crackleTimer = null;

function ensure() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

// Unlock audio on the first user gesture; browsers block sound before one.
export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

// A short tone that slides from one frequency to another.
function tone(freqA, freqB, dur, type, vol, delay = 0) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// A burst of filtered noise, for chops, rustles and impacts.
function noiseBurst(dur, filterFreq, vol, delay = 0) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.09, 900, 0.5); tone(180, 90, 0.08, 'triangle', 0.25); },
  pickup() { tone(520, 780, 0.09, 'sine', 0.3); tone(780, 1040, 0.08, 'sine', 0.2, 0.07); },
  eat() { tone(300, 500, 0.1, 'sine', 0.3); tone(420, 620, 0.09, 'sine', 0.25, 0.1); },
  hurt() { tone(220, 70, 0.25, 'sawtooth', 0.35); noiseBurst(0.15, 300, 0.3); },
  swing() { noiseBurst(0.12, 1800, 0.25); },
  wolfHit() { tone(160, 60, 0.15, 'square', 0.25); noiseBurst(0.1, 500, 0.35); },
  wolfDie() { tone(320, 50, 0.5, 'sawtooth', 0.3); },
  craft() { tone(440, 440, 0.07, 'triangle', 0.3); tone(554, 554, 0.07, 'triangle', 0.3, 0.08); tone(659, 659, 0.12, 'triangle', 0.3, 0.16); },
  fire() { noiseBurst(0.5, 400, 0.15); tone(90, 140, 0.4, 'sine', 0.12); },
  dawn() { tone(392, 392, 0.15, 'sine', 0.2); tone(523, 523, 0.15, 'sine', 0.2, 0.14); tone(659, 659, 0.3, 'sine', 0.22, 0.28); },
  night() { tone(330, 220, 0.4, 'sine', 0.18); tone(220, 165, 0.5, 'sine', 0.15, 0.2); },
  growl() { tone(90, 60, 0.4, 'sawtooth', 0.22); tone(75, 55, 0.35, 'sawtooth', 0.18, 0.15); },
  click() { tone(700, 700, 0.04, 'square', 0.15); },
  gameOver() { tone(392, 392, 0.25, 'triangle', 0.3); tone(311, 311, 0.25, 'triangle', 0.3, 0.25); tone(233, 180, 0.6, 'triangle', 0.3, 0.5); },
};

// A soft looping campfire crackle while the player stands near a fire.
export function startCrackle() {
  if (!ensure() || crackleTimer !== null) return;
  crackleTimer = setInterval(() => {
    if (!muted) noiseBurst(0.06, 500 + Math.random() * 900, 0.06);
  }, 260);
}

export function stopCrackle() {
  if (crackleTimer !== null) {
    clearInterval(crackleTimer);
    crackleTimer = null;
  }
}
