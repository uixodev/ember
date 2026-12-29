/** Time of day, season and weather. Pure functions, so they can be tested. */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type Weather = 'clear' | 'rain' | 'snow' | 'wind';
export type WeatherSetting = 'auto' | Weather;
export type Phase = 'night' | 'dawn' | 'day' | 'dusk';

export interface Sky {
  /** 0 full day, 1 full night. */
  night: number;
  /** 0 to 1: how much the low sun colours the sky (around sunrise and sunset). */
  glow: number;
  phase: Phase;
  sunrise: number;
  sunset: number;
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function seasonOf(d: Date): Season {
  const m = d.getMonth();
  return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

function dayOfYear(d: Date): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86_400_000);
}

/** Sunrise and sunset in local hours. Days are longest in June and shortest in December (northern hemisphere, mid latitudes). */
export function sunTimes(d: Date): { sunrise: number; sunset: number } {
  const daylight = 12 + 4 * Math.sin((2 * Math.PI * (dayOfYear(d) - 80)) / 365);
  return { sunrise: 12.5 - daylight / 2, sunset: 12.5 + daylight / 2 };
}

export function skyAt(d: Date): Sky {
  const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const { sunrise, sunset } = sunTimes(d);
  const up = smooth(sunrise - 0.45, sunrise + 0.45, h) * (1 - smooth(sunset - 0.45, sunset + 0.45, h));
  const bump = (c: number) => Math.exp(-(((h - c) / 0.75) ** 2));
  const glow = Math.max(bump(sunrise), bump(sunset));
  const phase: Phase = up < 0.08 ? 'night' : up > 0.92 ? 'day' : h < 12.5 ? 'dawn' : 'dusk';
  return { night: 1 - up, glow, phase, sunrise, sunset };
}

/** A number from 0 to 1 that always comes out the same for the same input. */
function hash01(n: number): number {
  let x = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

export interface Conditions { weather: Weather; /** 0.4 to 1 */ intensity: number; season: Season; leaves: boolean }

/** The weather changes every three hours and is the same for everyone on the same date. The season sets what is likely. */
export function conditionsAt(d: Date, setting: WeatherSetting = 'auto'): Conditions {
  const season = seasonOf(d);
  const block = Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / (3 * 3_600_000));
  const r = hash01(block);
  const intensity = 0.4 + 0.6 * hash01(block + 7919);
  let weather: Weather;
  if (setting !== 'auto') weather = setting;
  else {
    const odds: Record<Season, [Weather, number][]> = {
      winter: [['snow', 0.24], ['wind', 0.14]],
      spring: [['rain', 0.22], ['wind', 0.12]],
      summer: [['rain', 0.1], ['wind', 0.08]],
      autumn: [['rain', 0.2], ['wind', 0.26]],
    };
    weather = 'clear';
    let acc = 0;
    for (const [w, p] of odds[season]) { acc += p; if (r < acc) { weather = w; break; } }
  }
  return { weather, intensity: setting === 'auto' ? intensity : Math.max(0.7, intensity), season, leaves: season === 'autumn' && weather !== 'snow' };
}

type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB): string => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;

const DAY: RGB[] = ['#6A62DC', '#5B53D3', '#4D45C6', '#4139B6'].map(hex) as RGB[];
const NIGHT: RGB[] = ['#2A2780', '#1F1C66', '#171452', '#0E0C3A'].map(hex) as RGB[];
const WARM: RGB[] = ['#8B63C9', '#B66FA4', '#E08A58', '#F0A857'].map(hex) as RGB[];

/** The page background for a sky: the usual lavender by day, deep indigo by night, amber at the horizon around sunrise and sunset. */
export function skyGradient(s: Pick<Sky, 'night' | 'glow'>, overcast = 0): string {
  const grey: RGB[] = [[96, 98, 150], [84, 86, 140], [74, 76, 128], [62, 64, 112]];
  const cols = DAY.map((d, i) => {
    let c = mix(d, NIGHT[i], s.night);
    c = mix(c, WARM[i], Math.min(0.85, s.glow * 0.9) * (1 - s.night * 0.35));
    return mix(c, mix(grey[i], NIGHT[i], s.night), Math.min(0.5, overcast) * 0.6);
  });
  return `radial-gradient(110% 50% at 50% 22%, ${css(cols[0])} 0%, ${css(cols[1])} 45%, ${css(cols[2])} 75%, ${css(cols[3])} 100%)`;
}

/** How windy it is, 0 to 1: it drives the sway of the flames and the sound of the wind. */
export function windAmount(c: Pick<Conditions, 'weather' | 'intensity' | 'leaves'>): number {
  return c.weather === 'wind' ? 0.5 + 0.5 * c.intensity : c.weather === 'rain' ? 0.25 * c.intensity : c.weather === 'snow' ? 0.15 : c.leaves ? 0.15 : 0.04;
}
