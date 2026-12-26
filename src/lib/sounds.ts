// The band. All sounds are made here, so nothing has to be downloaded. They follow the parents' volume limit.

import { settings } from "./local";

export const INSTRUMENTS = ["drum", "bongo", "maracas", "clap", "bell", "piano", "guitar", "trumpet"] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

const LOUD = 0.5; // softer than the song
// five notes that fit together whatever a child taps, and four chords every children's song knows
const TUNE = [261.63, 293.66, 329.63, 392, 440, 523.25, 440, 392, 329.63, 293.66];
const CHORDS = [[261.63, 329.63, 392], [196, 246.94, 392], [220, 261.63, 440], [174.61, 261.63, 349.23]];

let ctx: AudioContext | null = null;
let out: GainNode;
let hiss: AudioBuffer;
let turn = 0;

function ready() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    out = ctx.createGain();
    // many taps at once must not get louder than one
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== "running") void ctx.resume();
  out.gain.value = (settings.get().volume / 100) * LOUD;
  return ctx;
}

/** A tone that starts at once and dies away. */
function tone(c: AudioContext, type: OscillatorType, from: number, sec: number, loud: number, o: { to?: number; at?: number; low?: number; rise?: number } = {}) {
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const vol = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + sec * 0.6);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(loud, t + (o.rise ?? 0.004));
  vol.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  let last: AudioNode = osc;
  if (o.low) {
    const low = c.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.setValueAtTime(o.low, t);
    low.frequency.exponentialRampToValueAtTime(o.low / 4, t + sec);
    last = last.connect(low);
  }
  last.connect(vol).connect(out);
  osc.start(t);
  osc.stop(t + sec + 0.02);
}

function noise(c: AudioContext, pass: BiquadFilterType, freq: number, sec: number, loud: number, at = 0) {
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  const band = c.createBiquadFilter();
  const vol = c.createGain();
  src.buffer = hiss;
  band.type = pass;
  band.frequency.value = freq;
  vol.gain.setValueAtTime(loud, t);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  src.connect(band).connect(vol).connect(out);
  src.start(t, Math.random() * 0.2, sec + 0.02);
}

export function play(what: Instrument, note = turn++) {
  const c = ready();
  const pitch = TUNE[note % TUNE.length];
  switch (what) {
    case "drum":
      tone(c, "sine", 170, 0.34, 1, { to: 48 });
      noise(c, "highpass", 1800, 0.09, 0.35);
      return;
    case "bongo":
      return tone(c, "sine", note % 2 ? 420 : 300, 0.2, 0.9, { to: note % 2 ? 330 : 225 });
    case "maracas":
      noise(c, "highpass", 5200, 0.05, 0.5);
      return noise(c, "highpass", 5200, 0.08, 0.6, 0.11);
    case "clap":
      for (const at of [0, 0.012, 0.026]) noise(c, "bandpass", 1300, at ? 0.16 : 0.03, 1.1, at);
      return;
    case "bell":
      for (const [x, loud] of [[1, 0.4], [2.76, 0.16], [5.4, 0.07]]) tone(c, "sine", pitch * 4 * x, 1.3 / Math.sqrt(x), loud);
      return;
    case "piano":
      tone(c, "triangle", pitch, 0.9, 0.7);
      return tone(c, "sine", pitch * 2, 0.5, 0.2);
    case "guitar":
      return CHORDS[note % CHORDS.length].forEach((f, i) => tone(c, "sawtooth", f, 1, 0.24, { at: i * 0.022, low: 2600 }));
    case "trumpet":
      tone(c, "sawtooth", pitch, 0.16, 0.34, { low: 2400, rise: 0.03 });
      return tone(c, "sawtooth", TUNE[(note + 2) % TUNE.length], 0.42, 0.4, { at: 0.15, low: 2600, rise: 0.03 });
  }
}
