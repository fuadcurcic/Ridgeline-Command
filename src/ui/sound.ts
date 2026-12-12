let ctx: AudioContext | null = null;
export let soundOn = true;
export const toggleSound = () => (soundOn = !soundOn);

/** Tiny synthesized noise bursts, so the game ships with no audio files. */
export function sfx(kind: 'shot' | 'boom' | 'step') {
  if (!soundOn) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const secs = kind === 'boom' ? 0.6 : kind === 'shot' ? 0.18 : 0.05;
    const n = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kind === 'boom' ? 2 : 3);
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), vol = ctx.createGain();
    filter.type = 'lowpass'; filter.frequency.value = kind === 'boom' ? 500 : kind === 'shot' ? 2200 : 900;
    vol.gain.value = kind === 'step' ? 0.08 : 0.35;
    src.buffer = buf; src.connect(filter); filter.connect(vol); vol.connect(ctx.destination); src.start();
  } catch { /* audio not available */ }
}
