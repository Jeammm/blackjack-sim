// The coins are recordings of real ones (see Licences in the README). The rest is synthesised.
import recordings from './coins.mp3';

let audio = null;
let muted = false;

export const setMuted = (value) => (muted = value);

function start() {
  if (muted) return null;
  try {
    if (!audio) {
      audio = new AudioContext();
      load();
    }
  } catch {
    return null;
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio.state === 'running' ? audio : null;
}
// Browsers only allow sound after the first press.
addEventListener('pointerdown', start, { once: true });

// Where each recording is in coins.mp3: [start, length] in seconds.
const LANDINGS = [[0.1, 0.32], [0.522, 0.328], [0.95, 0.154], [1.204, 0.205]];
const INSERTED = [1.509, 1.21]; // rattles down the acceptor, then drops
let coins = null;
let shift = 0; // MP3 decoders add a little silence at the start, not all the same
let lastLanding = -1;

async function load() {
  try {
    const file = await (await fetch(recordings)).arrayBuffer();
    const buffer = await audio.decodeAudioData(file);
    const first = buffer.getChannelData(0).findIndex((v) => Math.abs(v) > 0.2);
    shift = first / buffer.sampleRate - LANDINGS[0][0];
    coins = buffer;
  } catch { /* the game plays on without them */ }
}

function play([at, length], volume, pitch = 1) {
  const context = start();
  if (!context || !coins) return;
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = coins;
  source.playbackRate.value = pitch * (0.96 + Math.random() * 0.08);
  gain.gain.value = volume * (0.85 + Math.random() * 0.15);
  source.connect(gain).connect(context.destination);
  source.start(0, Math.max(0, at + shift - 0.002), length + 0.01);
}

// A different landing each time, so a row of coins does not sound like a machine gun.
function land(volume, pitch) {
  lastLanding = (lastLanding + 1 + Math.floor(Math.random() * (LANDINGS.length - 1))) % LANDINGS.length;
  play(LANDINGS[lastLanding], volume, pitch);
}

function knock(volume, length, cutoff) {
  const context = start();
  if (!context) return;
  const buffer = context.createBuffer(1, context.sampleRate * length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = buffer;
  filter.frequency.value = cutoff;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}

// Notes as [frequency, start, length], sliding to a second frequency if given.
function tune(notes, type, volume) {
  const context = start();
  if (!context) return;
  const now = context.currentTime;
  const filter = context.createBiquadFilter();
  filter.frequency.value = 2400;
  filter.connect(context.destination);
  for (const [frequency, at, length, slideTo] of notes) {
    const tone = context.createOscillator(), gain = context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(frequency, now + at);
    if (slideTo) tone.frequency.linearRampToValueAtTime(slideTo, now + at + length);
    gain.gain.setValueAtTime(0, now + at);
    gain.gain.linearRampToValueAtTime(volume, now + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + length);
    tone.connect(gain).connect(filter);
    tone.start(now + at);
    tone.stop(now + at + length);
  }
}

export const sound = {
  win: () => tune([[523, 0, 0.18], [659, 0.11, 0.18], [784, 0.22, 0.18], [1047, 0.33, 0.7], [784, 0.33, 0.7], [1319, 0.45, 0.6]], 'triangle', 0.13),
  lose: () => tune([[311, 0, 0.32], [294, 0.32, 0.32], [277, 0.64, 0.32], [262, 0.96, 0.9, 233]], 'sawtooth', 0.07),
  draw: () => tune([[587, 0, 0.25], [587, 0.2, 0.45]], 'triangle', 0.09),
  coinIn: () => play(INSERTED, 0.55),
  coinOut: () => { land(0.5); knock(0.4, 0.09, 260); }, // into the cardboard opening
  coinOnMetal: () => land(0.5),
  coinDown: () => land(0.16, 0.94), // back on the desk
  press: () => knock(0.25, 0.03, 2600),
  release: () => knock(0.12, 0.025, 3400),
  detent: () => knock(0.12, 0.012, 5200),
  servo: () => knock(0.05, 0.18, 1400),
  board: () => knock(0.3, 0.12, 500),
};
