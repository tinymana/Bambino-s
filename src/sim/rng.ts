export class Rng {
  s: number;
  constructor(seed: number) { this.s = (seed >>> 0) || 1; }
  next() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  weighted<T>(a: readonly T[], w: (t: T) => number): T { let s = 0; for (const x of a) s += Math.max(0, w(x)); let r = this.next() * s; for (const x of a) { r -= Math.max(0, w(x)); if (r <= 0) return x; } return a[a.length - 1]; }
  norm(m = 0, sd = 1) { return m + sd * Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(6.28318 * this.next()); }
}
export const clamp = (v: number, a = 0, b = 100) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
