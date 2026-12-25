// The floor plan. One source of truth: the pathfinder blocks what the renderer draws.
import type { Station, Table } from './types';
export const W = 24, D = 19;
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface Wall extends Rect { h: 'n' | 's' | 'e' | 'w' | 'in'; low?: boolean }
const seg = (z: number, spans: [number, number][], h: Wall['h'], low = false): Wall[] => spans.map(([a, b]) => ({ x0: a, x1: b, z0: z - .25, z1: z + .25, h, low }));
const segV = (x: number, spans: [number, number][], h: Wall['h'], low = false): Wall[] => spans.map(([a, b]) => ({ x0: x - .25, x1: x + .25, z0: a, z1: b, h, low }));
export const WALLS: Wall[] = [
  ...seg(-.25, [[-.5, 24.5]], 'n'), ...seg(19.25, [[-.5, 11], [13, 24.5]], 's'),
  ...segV(-.25, [[0, 19]], 'w'), ...segV(24.25, [[0, 4], [5.5, 19]], 'e'),
  ...seg(3.75, [[0, 2], [3, 5.5], [6.5, 8], [13, 15], [16, 20], [21, 24]], 'in'),
  ...segV(4.25, [[0, 3.5]], 'in'), ...segV(8.25, [[0, 3.5]], 'in'), ...segV(12.75, [[0, 4]], 'in'), ...segV(17.75, [[0, 3.5]], 'in'),
  ...seg(5.75, [[18, 24]], 'in'), ...segV(18.25, [[6, 9.5]], 'in'), ...segV(21.25, [[6, 9.5]], 'in'), ...seg(9.25, [[18, 19], [20, 22], [23, 24]], 'in'),
  ...seg(10.25, [[0, 3]], 'in', true),
];
export const OVEN_Z = (i: number) => 4.5 + i * 1.4;
export const OVEN_ORDER = [1, 2, 3, 0];
// Solid furniture (blocks walking).
export const BLOCKS: Rect[] = [
  { x0: 0, z0: 4, x1: 1.75, z1: 10 },                 // oven bank
  { x0: 4, z0: 6, x1: 10, z1: 7 }, { x0: 11.5, z0: 6, x1: 15.5, z1: 7 }, // islands
  { x0: 3, z0: 9.5, x1: 14, z1: 10.25 },              // the pass
  { x0: 8.5, z0: 0, x1: 12.5, z1: 1 },                // dish pit
  { x0: 4.5, z0: 0, x1: 8, z1: 1 }, { x0: 0, z0: 0, x1: 4, z1: 1 }, // shelves
  { x0: 13, z0: 0, x1: 17.5, z1: 1 },                 // break room couch
  { x0: 21, z0: 1.2, x1: 23.5, z1: 2 },               // Sam's desk
  { x0: 18.5, z0: 6, x1: 20.9, z1: 6.7 }, { x0: 21.5, z0: 6, x1: 24, z1: 6.7 }, // bathroom fixtures
  { x0: 13.9, z0: 17.1, x1: 14.8, z1: 17.9 },         // host stand
  { x0: 21.4, z0: 11, x1: 22.2, z1: 17.5 },           // front counter
  { x0: 16, z0: 18.3, x1: 20.5, z1: 19 },             // waiting bench
  { x0: 26, z0: 2.5, x1: 28.4, z1: 5 },               // dumpster
  { x0: -.5, z0: 24, x1: 11, z1: 24.4 }, { x0: 13, z0: 24, x1: 24.6, z1: 24.4 }, // patio planters
];
const st = (id: string, kind: string, x: number, z: number, spots: [number, number, number][]): Station => ({ id, kind, x, z, spots: spots.map(([x, z, rot]) => ({ x, z, rot, by: 0 })), broken: false, downUntil: 0, on: true });
const N = Math.PI, S = 0, E_ = Math.PI / 2, W_ = -Math.PI / 2; // facing: rot 0 looks toward +z
export function makeStations(up: Record<string, number>): Station[] {
  const s = [
    ...[0, 1, 2, 3].map(i => st('oven' + i, 'oven', .9, OVEN_Z(i) + .6, [[2.2, OVEN_Z(i) + .35, W_], [2.2, OVEN_Z(i) + .95, W_]])),
    st('dough', 'dough', 5, 6.5, [[4.6, 5.4, S], [5.6, 5.4, S]]),
    st('assembly', 'assembly', 8, 6.5, up.prep ? [[7.1, 5.4, S], [8.8, 5.4, S], [7.1, 7.6, N], [8.8, 7.6, N]] : [[7.1, 5.4, S], [8.8, 5.4, S]]),
    st('salad', 'salad', 12.1, 6.5, [[12.1, 5.4, S]]), st('fryer', 'fryer', 13.5, 6.5, [[13.5, 5.4, S]]), st('pasta', 'pasta', 14.8, 6.5, [[14.8, 5.4, S]]),
    st('cut', 'cut', 4.2, 9.9, [[3.6, 8.9, S], [4.8, 8.9, S]]),
    st('pass', 'pass', 8.3, 9.9, [[6.4, 8.9, S], [7.6, 8.9, S], [8.8, 8.9, S], [10, 8.9, S]]),
    st('passout', 'passout', 8.3, 9.9, [[6.4, 10.8, N], [7.6, 10.8, N], [8.8, 10.8, N], [10, 10.8, N]]),
    st('drinks', 'drinks', 12.7, 9.9, [[12.1, 10.8, N], [13.3, 10.8, N]]),
    st('dish', 'dish', 10.5, .5, [[9.6, 1.6, N], [11, 1.6, N]]), st('dishdrop', 'dishdrop', 12, .8, [[12.1, 1.7, N], [12.1, 2.6, N]]),
    st('walkin', 'walkin', 6.2, .5, [[5.6, 1.6, N], [6.8, 1.6, N]]), st('dry', 'dry', 2, .5, [[1.4, 1.6, N], [2.6, 1.6, N]]),
    st('break', 'break', 15.2, .8, [[14, 1.6, S], [15.2, 1.6, S], [16.6, 1.6, S]]),
    st('host', 'host', 14.3, 17.5, [[15.3, 17.4, W_]]),
    st('phone', 'phone', 21.8, 11.8, [[22.8, 11.8, W_]]), st('register', 'register', 21.8, 13.8, [[22.8, 13.8, W_]]),
    st('shelf', 'shelf', 21.8, 16, [[22.8, 15.6, W_], [22.8, 16.4, W_]]),
    st('dumpster', 'dumpster', 27.2, 3.8, [[25.5, 4.6, E_]]),
    st('bath0', 'bath', 19.7, 7.4, [[19.6, 7.6, N]]), st('bath1', 'bath', 22.7, 7.4, [[22.6, 7.6, N]]),
    st('office', 'office', 22.2, 1.6, [[22.2, .75, S], [22.2, 2.7, N]]),
  ];
  return s;
}
const T: [number, number, number, boolean, string?][] = [
  [2.2, 13, 4, false], [5.7, 13, 4, false], [9.2, 13, 2, false], [12.7, 13.2, 2, false], [17, 13, 4, false],
  [2.2, 16.7, 6, false], [6, 16.7, 6, false], [9.4, 16.7, 2, false],
  [2.4, 21.6, 4, true], [6.2, 21.6, 4, true], [16.2, 21.6, 4, true], [20, 21.6, 6, true],
  [18.2, 16.1, 4, false, 'tables'], [9.7, 21.6, 2, true, 'tables'], [23.6, 21.6, 4, true, 'patio'], [27, 21.6, 4, true, 'patio'],
];
export function makeTables(up: Record<string, number>): Table[] {
  return T.map(([x, z, cap, patio, need], i) => {
    const hw = cap === 6 ? 1.35 : cap === 2 ? .95 : 1.02;
    const seats: Table['seats'] = [{ x: x - hw, z, rot: E_ }, { x: x + hw, z, rot: W_ }];
    if (cap === 4) seats.push({ x, z: z - 1.02, rot: S }, { x, z: z + 1.02, rot: N });
    if (cap === 6) seats.push({ x: x - .5, z: z - 1.02, rot: S }, { x: x + .5, z: z - 1.02, rot: S }, { x: x - .5, z: z + 1.02, rot: N }, { x: x + .5, z: z + 1.02, rot: N });
    const o = hw + .15;
    return { i, x, z, cap, patio, group: null, dirty: 0, seats, svc: [[x + o, z + .95], [x - o, z + .95], [x + o, z - .95], [x - o, z - .95]], active: !need || !!up[need], food: [], drinks: 0 };
  });
}
export const tableRect = (t: Table): Rect => { const hw = t.cap === 6 ? .95 : t.cap === 2 ? .45 : .55; return { x0: t.x - hw, x1: t.x + hw, z0: t.z - .5, z1: t.z + .5 }; };
export const QUEUE: [number, number][] = [[12.4, 17.4], [12.4, 18.4], [11.4, 17.7], [11.5, 18.7], [16.4, 17.8], [17.4, 17.9], [18.4, 17.9], [12, 20.2], [13.2, 20.4], [11, 20.6], [12, 21.6], [13.2, 22], [11.2, 22.4], [12.2, 23]];
export const REG_Q: [number, number][] = [[20.8, 13.8], [20, 14.2], [19.9, 13.2], [19.4, 14.9]];
export const PICK_Q: [number, number][] = [[20.8, 16], [20.8, 16.9], [20.7, 15.2], [20, 17.1], [19.9, 15.8], [19.6, 17.6]];
export const SPAWNS: [number, number][] = [[-5, 25.8], [30.5, 25.8], [-5, 26.4], [30.5, 26.4]];
export const CAR: [number, number] = [17.5, 27];
