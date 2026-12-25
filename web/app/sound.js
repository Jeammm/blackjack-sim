// Small synthesised sounds, so there is nothing to download.
let audio = null;
let muted = false;

export const setMuted = (value) => (muted = value);

function start() {
  if (muted) return null;
  try {
    audio ??= new AudioContext();
  } catch {
    return null;
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio.state === 'running' ? audio : null;
}
// Browsers only allow sound after the first press.
addEventListener('pointerdown', start, { once: true });

function ring(frequencies, volume, decay) {
  const context = start();
  if (!context) return;
  const now = context.currentTime;
  for (const [i, frequency] of frequencies.entries()) {
    const tone = context.createOscillator(), gain = context.createGain();
    tone.frequency.value = frequency * (0.985 + Math.random() * 0.03);
    gain.gain.setValueAtTime(volume / (i + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay / (1 + i * 0.4));
    tone.connect(gain).connect(context.destination);
    tone.start(now);
    tone.stop(now + decay);
  }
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
  coin: () => ring([4300, 6900, 9400, 11800], 0.05, 0.5),
  coinSoft: () => { ring([3900, 6400, 8800], 0.025, 0.25); knock(0.12, 0.06, 900); },
  press: () => knock(0.25, 0.03, 2600),
  release: () => knock(0.12, 0.025, 3400),
  detent: () => knock(0.12, 0.012, 5200),
  servo: () => knock(0.05, 0.18, 1400),
  board: () => knock(0.3, 0.12, 500),
};
