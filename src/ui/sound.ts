// Battle sounds, made on the fly with the Web Audio API, so the game ships with no audio files.
// Every unit type has its own sound for moving (MOVE) and for firing (FIRE), plus one explosion for a destroyed unit.
import type { UnitType } from '../data/rules';

export let soundOn = true;
export const setSound = (on: boolean) => { soundOn = on };

/** Seconds a bomber's bombs whistle down before they burst. The explosions drawn on the map wait for this too. */
export const BOMB_FALL = 0.35;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

/** Make (or wake) the audio context. Browsers allow that only after a click or key press, so call it from one. */
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.7;
      const squash = ctx.createDynamicsCompressor(); // overlapping sounds (a shot and the return fire) must not clip
      squash.threshold.value = -12; squash.ratio.value = 8;
      master.connect(squash).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { ctx = null }
}

function play(voice: (ac: BaseAudioContext, to: AudioNode, t: number) => void) {
  if (!soundOn) return;
  unlockAudio();
  if (ctx && master) try { voice(ctx, master, ctx.currentTime + 0.01) } catch { /* audio not available */ }
}

/** A unit crossing `squares` squares, `step` seconds each. */
export const moveSound = (type: UnitType, squares: number, step: number) => play((ac, to, t) => MOVE[type](ac, to, t, squares * step, step));
export const fireSound = (type: UnitType) => play((ac, to, t) => FIRE[type](ac, to, t));
export const boomSound = () => play(boom);

/* ---------- building blocks ---------- */
type Ctx = BaseAudioContext;
interface Shape { gain: number; attack?: number; release?: number }
interface NoiseOpts extends Shape { filter: BiquadFilterType; f: number; f1?: number; q?: number }
interface ToneOpts extends Shape { wave: OscillatorType; f: number; f1?: number; lowpass?: number; wobble?: { rate: number; depth: number } }

const noiseCache = new WeakMap<Ctx, AudioBuffer>();
/** Two seconds of white noise, made once per audio context. */
function noiseBuffer(ac: Ctx) {
  let b = noiseCache.get(ac);
  if (!b) {
    b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ac, b);
  }
  return b;
}

/** Volume over time: fade in over `attack`, hold, fade out over `release`, silent at t + dur. Default: a hit that dies away. */
function envelope(ac: Ctx, t: number, dur: number, o: Shape) {
  const attack = o.attack ?? 0.003, release = o.release ?? dur - attack;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + attack);
  g.gain.setValueAtTime(o.gain, t + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

/** Filtered noise: crunch, hiss, rumble or blast, depending on the filter. The filter slides from f to f1. */
function noise(ac: Ctx, to: AudioNode, t: number, dur: number, o: NoiseOpts) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac); src.loop = true;
  const flt = ac.createBiquadFilter();
  flt.type = o.filter; flt.Q.value = o.q ?? 0.8;
  flt.frequency.setValueAtTime(o.f, t);
  if (o.f1) flt.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  src.connect(flt).connect(envelope(ac, t, dur, o)).connect(to);
  src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
}

/** A tone sliding from f to f1, optionally muffled (lowpass) and pulsing (wobble: a propeller or a diesel's beat). */
function tone(ac: Ctx, to: AudioNode, t: number, dur: number, o: ToneOpts) {
  const osc = ac.createOscillator();
  osc.type = o.wave;
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  let node: AudioNode = osc;
  if (o.lowpass) {
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = o.lowpass;
    node = node.connect(flt);
  }
  if (o.wobble) {
    const pulse = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    pulse.gain.value = 1 - o.wobble.depth; depth.gain.value = o.wobble.depth; lfo.frequency.value = o.wobble.rate;
    lfo.connect(depth).connect(pulse.gain);
    lfo.start(t); lfo.stop(t + dur + 0.02);
    node = node.connect(pulse);
  }
  node.connect(envelope(ac, t, dur, o)).connect(to);
  osc.start(t); osc.stop(t + dur + 0.02);
}

/** One gunshot: a sharp crack, with a short low thump under it for heavier guns. */
function shot(ac: Ctx, to: AudioNode, t: number, crack: number, gain: number, thump = 0) {
  noise(ac, to, t, 0.07, { filter: 'highpass', f: crack, gain });
  if (thump) tone(ac, to, t, 0.06, { wave: 'square', f: thump, f1: thump / 3, lowpass: 900, gain: gain * 0.5 });
}

/** An explosion: a burst of falling low noise and a deep thump. */
function blast(ac: Ctx, to: AudioNode, t: number, dur: number, gain: number) {
  noise(ac, to, t, dur, { filter: 'lowpass', f: 1500, f1: 110, gain });
  tone(ac, to, t, dur * 0.8, { wave: 'sine', f: 95, f1: 30, gain: gain * 0.9 });
}

/* ---------- the sounds ---------- */
type MoveVoice = (ac: Ctx, to: AudioNode, t: number, secs: number, step: number) => void;
type FireVoice = (ac: Ctx, to: AudioNode, t: number) => void;

/** Boots: a crunch on every square, alternating feet. */
const boots = (f: number, gain: number): MoveVoice => (ac, to, t, secs, step) => {
  for (let i = 0; i < Math.round(secs / step); i++) noise(ac, to, t + i * step, 0.06, { filter: 'bandpass', f: i % 2 ? f * 1.2 : f, q: 1.4, gain });
};

export const MOVE: Record<UnitType, MoveVoice> = {
  rifle: boots(800, 1.3),
  rocket: boots(560, 1.5), // heavier kit
  car: (ac, to, t, secs) => { // revving engine and tyres on gravel
    const d = secs + 0.2, hum = { attack: 0.05, release: 0.18 };
    tone(ac, to, t, d, { wave: 'sawtooth', f: 70, f1: 105, lowpass: 750, gain: 0.16, ...hum });
    tone(ac, to, t, d, { wave: 'square', f: 35, f1: 52, lowpass: 400, gain: 0.08, ...hum });
    noise(ac, to, t, d, { filter: 'lowpass', f: 600, gain: 0.08, ...hum });
  },
  tank: (ac, to, t, secs) => { // diesel rumble with clanking tracks
    const d = secs + 0.3, hum = { attack: 0.08, release: 0.25 };
    tone(ac, to, t, d, { wave: 'sawtooth', f: 42, f1: 50, lowpass: 300, gain: 0.3, wobble: { rate: 11, depth: 0.3 }, ...hum });
    noise(ac, to, t, d, { filter: 'lowpass', f: 240, gain: 0.35, ...hum });
    for (let k = 0; k * 0.075 < d - 0.15; k++) noise(ac, to, t + k * 0.075, 0.035, { filter: 'bandpass', f: 1500 + Math.random() * 700, q: 6, gain: 0.25 });
  },
  fighter: (ac, to, t, secs) => { // jet roar rising as it passes
    const d = secs + 0.35, hum = { attack: 0.12, release: 0.3 };
    noise(ac, to, t, d, { filter: 'bandpass', f: 500, f1: 2200, q: 0.6, gain: 0.5, ...hum });
    tone(ac, to, t, d, { wave: 'triangle', f: 900, f1: 1300, gain: 0.03, ...hum });
  },
  bomber: (ac, to, t, secs) => { // propeller drone
    const d = secs + 0.35;
    for (const f of [80, 82.5, 120]) tone(ac, to, t, d, { wave: 'sawtooth', f, f1: f * 1.05, lowpass: 650, gain: 0.16, attack: 0.15, release: 0.3, wobble: { rate: 17, depth: 0.45 } });
  },
};

export const FIRE: Record<UnitType, FireVoice> = {
  rifle: (ac, to, t) => { for (let i = 0; i < 5; i++) shot(ac, to, t + i * 0.075, 1500, 0.5, 170) }, // submachine-gun burst
  rocket: (ac, to, t) => { // launch whoosh, then the hit
    tone(ac, to, t, 0.18, { wave: 'sine', f: 130, f1: 45, gain: 0.5 });
    noise(ac, to, t, 0.16, { filter: 'bandpass', f: 500, f1: 3000, q: 1, gain: 0.7, attack: 0.02 });
    blast(ac, to, t + 0.12, 0.45, 0.6); // lands with the hit drawn on the map
  },
  car: (ac, to, t) => { for (let i = 0; i < 8; i++) shot(ac, to, t + i * 0.05, 1900, 0.4, 260) }, // machine gun
  tank: (ac, to, t) => { // main gun
    tone(ac, to, t, 0.55, { wave: 'sine', f: 120, f1: 32, gain: 0.9 });
    noise(ac, to, t, 0.8, { filter: 'lowpass', f: 2600, f1: 200, gain: 0.9 });
    blast(ac, to, t + 0.12, 0.4, 0.4);
  },
  fighter: (ac, to, t) => { // rapid cannon: brrrt
    for (let i = 0; i < 12; i++) shot(ac, to, t + i * 0.032, 1200, 0.4);
    tone(ac, to, t, 0.4, { wave: 'sawtooth', f: 31, lowpass: 1500, gain: 0.22 });
  },
  bomber: (ac, to, t) => { // falling whistle, then three bombs
    tone(ac, to, t, BOMB_FALL, { wave: 'sine', f: 1600, f1: 500, gain: 0.12, attack: 0.05, release: 0.05 });
    for (let i = 0; i < 3; i++) blast(ac, to, t + BOMB_FALL + i * 0.09, 0.5, 0.6);
  },
};

/** A unit destroyed: a big blast and some crackling debris. */
export function boom(ac: Ctx, to: AudioNode, t: number) {
  blast(ac, to, t, 1.1, 0.9);
  for (let i = 0; i < 6; i++) noise(ac, to, t + 0.15 + Math.random() * 0.6, 0.04, { filter: 'bandpass', f: 1800 + Math.random() * 2200, q: 2, gain: 0.25 });
}
