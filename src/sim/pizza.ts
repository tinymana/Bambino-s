import { PIES, SIZES, TOPPINGS, type Topping, type Size } from '../data/menu';
import type { Parts, Pie } from './types';
import { Rng, clamp } from './rng';
export const WEIGHTS: Record<keyof Parts, number> = { dough: .12, sauce: .12, cheese: .12, acc: .17, dist: .12, cook: .25, slice: .1 };
export function newPie(r: Rng, opts: { size?: Size; simple?: boolean; complex?: boolean; fav?: string; special?: boolean; picky?: number } = {}): Pie {
  const def = opts.fav ? PIES.find(p => p.id === opts.fav)! : r.weighted(PIES, p => opts.simple && p.tops.length > 1 ? 0 : opts.special && p.id === 'margherita' ? 60 : p.w);
  const size = opts.size ?? r.weighted<Size>(['S', 'M', 'L'], s => ({ S: 3, M: 6, L: 3 })[s]);
  let left = [...def.tops], right = [...def.tops], half = false, name = def.name;
  if (opts.complex || (!opts.simple && r.chance(.1))) { const a = r.pick(TOPPINGS.slice(0, 7)); let b = r.pick(TOPPINGS.slice(0, 7)); if (a === b) b = a === 'mushroom' ? 'pepperoni' : 'mushroom'; left = [a]; right = [b]; half = true; name = 'Half and half'; }
  const cx = opts.complex ? 1 : opts.simple ? 0 : .12 + (opts.picky ?? 0) * .5;
  const no = r.chance(cx * .5) ? r.pick(TOPPINGS.filter(t => !left.includes(t) && !right.includes(t))) : undefined;
  return { name, size, left, right, half, sauce: r.chance(cx * .6) ? (r.chance(.6) ? 'light' : 'extra') : 'normal', cheese: r.chance(cx * .6) ? 'extra' : 'normal', well: r.chance(cx * .5), pieces: opts.complex ? 8 : size === 'S' ? 6 : 8, ranch: opts.complex || r.chance(.12), no, parts: { dough: 0, sauce: 0, cheese: 0, acc: 0, dist: 0, cook: 0, slice: 0 }, bake: 0, score: 0, art: { seed: Math.floor(r.next() * 1e9), spread: 1 }, hand: false, wrong: false };
}
export const piePrice = (p: Pie) => { const d = PIES.find(x => x.name === p.name); return SIZES[p.size].price + (d ? d.extra : 3.5) * (p.size === 'L' ? 1.3 : 1) + (p.cheese === 'extra' ? 2 : 0) + (p.ranch ? 1 : 0); };
export function describe(p: Pie): string[] {
  const o: string[] = []; if (p.half) o.push(`half ${p.left.join(', ')}, half ${p.right.join(', ')}`);
  if (p.cheese === 'extra') o.push('extra cheese'); if (p.sauce !== 'normal') o.push(p.sauce + ' sauce'); if (p.well) o.push('well done'); if (p.no) o.push(`NO ${p.no}`); if (p.pieces !== 8) o.push(p.pieces + ' slices'); if (p.ranch) o.push('ranch on the side'); return o;
}
// Bake runs 0 to 2. 1.0 is perfect (1.18 for well done).
export function cookScore(bake: number, well: boolean) { const t = well ? 1.17 : 1, d = bake - t; if (Math.abs(d) < .07) return 100 - Math.abs(d) * 40; return d < 0 ? clamp(97 + (d + .07) * 210) : clamp(97 - (d - .07) * 190); }
export function finalScore(p: Pie, supplierQ = 0) {
  p.parts.cook = cookScore(p.bake, p.well); let s = 0; for (const k in WEIGHTS) s += WEIGHTS[k as keyof Parts] * p.parts[k as keyof Parts];
  // One ruined part drags the pie down: you can't average your way out of a burnt crust.
  const worst = Math.min(p.parts.cook, p.parts.acc, p.parts.dist + 10, p.parts.dough + 10); if (worst < 55) s -= (55 - worst) * .45;
  return p.score = Math.round(clamp(s + supplierQ * .55));
}
export function crewParts(p: Pie, r: Rng, cook: number, acc: number, stress: number, q: number, kds: boolean) {
  const mean = 40 + cook * .53 - Math.max(0, stress - 40) * .16 + q, sd = 13 - acc * .06; const f = () => clamp(r.norm(mean, sd), 12, 100);
  p.parts.dough = f(); p.parts.sauce = f(); p.parts.cheese = f(); p.parts.dist = f(); p.parts.slice = clamp(r.norm(56 + acc * .42, 8), 20, 100);
  const slip = (1 - acc / 100) * .16 * (1 + stress / 60) * (kds ? .3 : 1) * (p.half || p.no ? 1.5 : 1); p.wrong = r.chance(slip); p.parts.acc = p.wrong ? r.range(8, 40) : clamp(r.norm(97, 4), 80, 100);
  p.art.spread = p.parts.dist / 100;
}
