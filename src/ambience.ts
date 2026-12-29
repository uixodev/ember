/**
 * Nature sounds, made on the spot with the Web Audio API (no files): the crackle of the fires, wind, rain,
 * crickets at night and birds by day. The mix follows the scene: hot fires crackle louder, the wind and rain
 * follow the weather. It is quiet by design, and it stops when the page is hidden.
 */
import { audioBus } from './sound';

export interface Mix {
  /** 0 to 1: how much fire there is to hear. */
  heat: number;
  night: number;
  wind: number;
  rain: number;
  /** Crickets: warm clear nights only. */
  crickets: boolean;
  birds: boolean;
}

const IDLE: Mix = { heat: 0, night: 0, wind: 0.05, rain: 0, crickets: false, birds: false };

let mix: Mix = IDLE;
let wanted = false;
let engine: Engine | null = null;
let timer: number | null = null;

interface Engine {
  c: AudioContext;
  bus: GainNode;
  wind: GainNode;
  windFilter: BiquadFilterNode;
  rain: GainNode;
  roar: GainNode;
  buf: AudioBuffer;
  nextCrackle: number;
  nextCricket: number;
  nextBird: number;
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = (Math.random() * 2 - 1) * 0.5 + last * 6; }
  return b;
}

function loop(e: Engine, filter: BiquadFilterType, freq: number, q: number): { gain: GainNode; filter: BiquadFilterNode } {
  const src = e.c.createBufferSource();
  src.buffer = e.buf;
  src.loop = true;
  src.loopStart = Math.random() * 1.5;
  const f = e.c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = e.c.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(e.bus);
  src.start();
  return { gain: g, filter: f };
}

function start(): Engine | null {
  if (engine) return engine;
  const a = audioBus();
  if (!a) return null;
  const bus = a.c.createGain();
  bus.gain.value = 0;
  bus.connect(a.out);
  const e = { c: a.c, bus, buf: noiseBuffer(a.c), nextCrackle: 0, nextCricket: 0, nextBird: 0 } as Engine;
  const wind = loop(e, 'bandpass', 480, 0.6);
  e.wind = wind.gain;
  e.windFilter = wind.filter;
  // wind swells and fades slowly
  const lfo = a.c.createOscillator();
  const depth = a.c.createGain();
  lfo.frequency.value = 0.11;
  depth.gain.value = 120;
  lfo.connect(depth).connect(wind.filter.frequency);
  lfo.start();
  e.rain = loop(e, 'highpass', 2200, 0.5).gain;
  e.roar = loop(e, 'lowpass', 260, 0.7).gain;
  engine = e;
  return e;
}

function ramp(p: AudioParam, v: number, c: AudioContext, tc = 0.6): void { p.setTargetAtTime(v, c.currentTime, tc); }

function crackle(e: Engine, heat: number): void {
  const c = e.c, at = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = e.buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500 + Math.random() * 3800;
  f.Q.value = 1.2;
  const g = c.createGain();
  const loud = Math.random() < 0.12;
  const dur = loud ? 0.05 + Math.random() * 0.05 : 0.012 + Math.random() * 0.03;
  const peak = (loud ? 0.09 : 0.03 + Math.random() * 0.03) * (0.3 + 0.7 * heat);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(e.bus);
  src.start(at, Math.random() * 2, dur + 0.05);
}

function chirp(e: Engine, night: number): void {
  const c = e.c;
  const base = c.currentTime + 0.02;
  const pitch = 4100 + Math.random() * 500;
  const pulses = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < pulses; i++) {
    const at = base + i * 0.075;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = pitch;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.016 * night, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    o.connect(g).connect(e.bus);
    o.start(at);
    o.stop(at + 0.07);
  }
}

function bird(e: Engine, day: number): void {
  const c = e.c;
  const at = c.currentTime + 0.02;
  const n = 2 + Math.floor(Math.random() * 3);
  const base = 2300 + Math.random() * 1100;
  for (let i = 0; i < n; i++) {
    const t0 = at + i * 0.13;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base * (1 + 0.1 * i), t0);
    o.frequency.exponentialRampToValueAtTime(base * (1.35 + 0.1 * i), t0 + 0.09);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.018 * day, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
    o.connect(g).connect(e.bus);
    o.start(t0);
    o.stop(t0 + 0.13);
  }
}

function tick(): void {
  const e = engine;
  if (!e || !wanted || document.visibilityState !== 'visible') return;
  const now = e.c.currentTime;
  const m = mix;
  ramp(e.bus.gain, 1, e.c, 1.2);
  ramp(e.wind.gain, 0.012 + 0.11 * m.wind, e.c);
  ramp(e.rain.gain, 0.085 * m.rain, e.c, 1);
  ramp(e.roar.gain, 0.05 * m.heat, e.c, 1);
  if (m.heat > 0.03 && now >= e.nextCrackle) {
    crackle(e, m.heat);
    // hotter fires pop more often
    e.nextCrackle = now + (0.06 + Math.random() * 0.45) / (0.25 + 1.6 * m.heat);
  }
  if (m.crickets && m.night > 0.35 && m.rain < 0.3 && now >= e.nextCricket) {
    chirp(e, m.night);
    e.nextCricket = now + 0.5 + Math.random() * 1.6;
  }
  if (m.birds && m.night < 0.5 && m.rain < 0.3 && m.wind < 0.7 && now >= e.nextBird) {
    bird(e, 1 - m.night);
    e.nextBird = now + 2.5 + Math.random() * 6;
  }
}

/** Turn the nature sounds on or off. Needs a touch on the page first, like every sound (browsers insist). */
export function setAmbience(on: boolean): void {
  wanted = on;
  if (on) {
    if (!start()) return; // not allowed yet: try again after the next touch (see resumeAmbience)
    if (timer === null) timer = window.setInterval(tick, 160);
    tick();
  } else if (engine) {
    ramp(engine.bus.gain, 0, engine.c, 0.25);
    if (timer !== null) { window.clearInterval(timer); timer = null; }
  }
}

/** Call from a touch handler: starts the sounds if they were waiting for permission. */
export function resumeAmbience(): void { if (wanted && !timer) setAmbience(true); }

export function setMix(next: Partial<Mix>): void { mix = { ...mix, ...next }; }

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!engine) return;
    if (document.visibilityState === 'visible') { if (wanted) ramp(engine.bus.gain, 1, engine.c, 0.8); } else ramp(engine.bus.gain, 0, engine.c, 0.1);
  });
}
