import { WALLS, BLOCKS, tableRect, type Rect } from './layout';
import type { Table } from './types';
const CS = .5, X0 = -6, Z0 = -1, NX = 76, NZ = 58;
export class Grid {
  cost = new Uint8Array(NX * NZ); // 0 blocked, else step cost
  g = new Float32Array(NX * NZ); from = new Int32Array(NX * NZ); stamp = new Int32Array(NX * NZ); closed = new Int32Array(NX * NZ); run = 0;
  constructor(tables: Table[], extra: Rect[] = []) {
    this.cost.fill(1);
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const cx = X0 + (x + .5) * CS, cz = Z0 + (z + .5) * CS;
      if (cz < 0 && cx < 24.6) this.cost[z * NX + x] = 0;             // behind the building
      if (cx < -.5 && cz < 24.4) this.cost[z * NX + x] = 0;           // west neighbour
      if (cx > 24.5 && cz > 6 && cz < 19) this.cost[z * NX + x] = 0;  // east neighbour strip
      if (cz > 27.2) this.cost[z * NX + x] = 0;                       // road
      if (cx > 24.5 && cz >= 19 && cz < 24.4) this.cost[z * NX + x] = tables.some(t => t.x > 23 && t.active) && cx < 28.6 ? 1 : 0;
    }
    for (const r of [...WALLS, ...BLOCKS, ...extra]) this.block(r, 0);
    for (const t of tables) if (t.active) { this.block(tableRect(t), 0); for (const s of t.seats) this.block({ x0: s.x - .25, x1: s.x + .25, z0: s.z - .25, z1: s.z + .25 }, 4); }
  }
  block(r: Rect, v: number) { for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { const cx = X0 + (x + .5) * CS, cz = Z0 + (z + .5) * CS; if (cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1) this.cost[z * NX + x] = v === 0 ? 0 : this.cost[z * NX + x] ? v : 0; } }
  idx(x: number, z: number) { const i = Math.floor((x - X0) / CS), j = Math.floor((z - Z0) / CS); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }
  ok(x: number, z: number) { const i = this.idx(x, z); return i >= 0 && this.cost[i] > 0; }
  near(x: number, z: number): [number, number] {
    if (this.ok(x, z)) return [x, z];
    let best: [number, number] = [x, z], bd = 1e9; const ci = Math.floor((x - X0) / CS), cj = Math.floor((z - Z0) / CS);
    for (let r = 1; r < 14; r++) { for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= NX || j >= NZ || !this.cost[j * NX + i]) continue; const px = X0 + (i + .5) * CS, pz = Z0 + (j + .5) * CS, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = [px, pz]; } } if (bd < 1e9) return best; }
    return best;
  }
  los(x0: number, z0: number, x1: number, z1: number) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .01) return true; const n = Math.ceil(L / .12), px = -dz / L * .2, pz = dx / L * .2;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + dx * t, z = z0 + dz * t; const a = this.idx(x + px, z + pz), b = this.idx(x - px, z - pz); if (a < 0 || b < 0 || this.cost[a] !== 1 || this.cost[b] !== 1) return false; }
    return true;
  }
  find(x0: number, z0: number, x1: number, z1: number): [number, number][] | null {
    [x0, z0] = this.near(x0, z0); const [gx, gz] = this.near(x1, z1);
    const s = this.idx(x0, z0), e = this.idx(gx, gz); if (s < 0 || e < 0) return null; if (s === e) return [[gx, gz]];
    if (this.los(x0, z0, gx, gz)) return [[gx, gz]];
    const run = ++this.run, heap: number[] = [], hf: number[] = []; const ex = e % NX, ez = (e / NX) | 0;
    const h = (i: number) => { const dx = Math.abs(i % NX - ex), dz = Math.abs(((i / NX) | 0) - ez); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
    const push = (i: number, f: number) => { let k = heap.length; heap.push(i); hf.push(f); while (k) { const p = (k - 1) >> 1; if (hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; } heap[k] = i; hf[k] = f; };
    const pop = () => { const r = heap[0], li = heap.pop()!, lf = hf.pop()!; const n = heap.length; if (n) { let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; heap[k] = heap[c]; hf[k] = hf[c]; k = c; } heap[k] = li; hf[k] = lf; } return r; };
    this.g[s] = 0; this.from[s] = -1; this.stamp[s] = run; push(s, h(s));
    while (heap.length) {
      const c = pop(); if (c === e) break; if (this.closed[c] === run) continue; this.closed[c] = run; const cx = c % NX, cz = (c / NX) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= NX || nz >= NZ) continue; const n = nz * NX + nx; if (!this.cost[n] || this.closed[n] === run) continue;
        if (dx && dz && (!this.cost[cz * NX + nx] || !this.cost[nz * NX + cx])) continue;
        const ng = this.g[c] + (dx && dz ? 1.414 : 1) * this.cost[n]; if (this.stamp[n] !== run || ng < this.g[n]) { this.stamp[n] = run; this.g[n] = ng; this.from[n] = c; push(n, ng + h(n)); }
      }
    }
    if (this.closed[e] !== run && this.stamp[e] !== run) return null;
    const pts: [number, number][] = []; for (let c = e; c !== -1; c = this.from[c]) pts.push([X0 + (c % NX + .5) * CS, Z0 + (((c / NX) | 0) + .5) * CS]); pts.reverse(); pts[0] = [x0, z0]; pts[pts.length - 1] = [gx, gz];
    const out: [number, number][] = []; let a = 0; while (a < pts.length - 1) { let b = Math.min(pts.length - 1, a + 24); while (b > a + 1 && !this.los(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--; out.push(pts[b]); a = b; }
    return out;
  }
}
