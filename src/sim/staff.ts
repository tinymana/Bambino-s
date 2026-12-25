// The task board and the people who work it. The board is rebuilt from world state every quarter
// second, so a job can never be lost: if somebody drops it, it simply shows up again.
import type { Sim } from './sim';
import { finishPie } from './sim';
import type { Staff, Station, Step, Task, Item, Order, Group, Table } from './types';
import type { Role } from '../data/employees';
import { INGREDIENTS, ING_KEYS, SIDES, SIZES, type Ingredient } from '../data/menu';
import { crewParts } from './pizza';
import { clamp } from './rng';
import { GUESTS } from '../data/customers';

const PRIO: Record<Role, Record<string, number>> = {
  pizza: { fire: 9, pull: 10, finish: 9.5, pizza: 8, dough: 4, restock: 5, side: 2.2, sweep: .4 },
  line: { fire: 9, pull: 10, finish: 9, side: 8, restock: 7, dough: 6, box: 4.5, pizza: 3.6, run: 2, wash: 2.4, trash: 2.6, mop: 2, sweep: 1 },
  server: { run: 9, order: 8.5, check: 8, drinks: 7.5, seat: 5, bus: 5, box: 4, register: 3, mop: 2.5, phone: 2, complaint: 2, sweep: .8 },
  host: { phone: 9, seat: 8.5, register: 8.5, box: 7, complaint: 4, check: 3.5, order: 3, bus: 3, drinks: 2.4, sweep: 1.2, bath: 1 },
  dish: { fire: 7, wash: 8, bus: 8, mop: 7.5, bath: 6.5, trash: 6.5, restock: 3.5, sweep: 3, side: 1.2 },
  delivery: { drive: 10, box: 7, trash: 5, bus: 4, wash: 3, restock: 4, mop: 3, run: 2.5, sweep: 1.5 },
  float: { fire: 9, pull: 8, finish: 8, run: 6, bus: 6, box: 6, mop: 6, wash: 5.5, restock: 6, seat: 5.5, order: 5, check: 5, drinks: 5, register: 5, phone: 5, side: 4.5, bath: 4, trash: 5, dough: 4, pizza: 3, sweep: 2 },
};
export const TASK_LABEL: Record<string, string> = { seat: 'Seat guests', order: 'Take order', check: 'Drop the check', register: 'Ring up takeout', pizza: 'Make pizza', pull: 'Pull from oven', finish: 'Slice and plate', side: 'Cook side', drinks: 'Pour drinks', run: 'Run food', box: 'Pack order', drive: 'Deliver order', bus: 'Clear table', wash: 'Wash dishes', mop: 'Mop spill', bath: 'Clean bathroom', trash: 'Take out trash', restock: 'Restock', dough: 'Make dough', phone: 'Answer phone', complaint: 'Fix complaint', repair: 'Repair', fire: 'Put out fire', vent: 'Clear smoke', sweep: 'Sweep up' };

export function scanTasks(S: Sim): Task[] {
  const out: Task[] = [], seen = new Set<string>();
  const add = (kind: string, id: string | number, pri: number, x: number, z: number, label: string, urg: number, ref?: any, extra: Partial<Task> = {}) => { const key = kind + ':' + id; seen.add(key); let t0 = S.born.get(key); if (t0 === undefined) { t0 = S.t; S.born.set(key, t0); } out.push({ key, kind, pri, x, z, label, t0, urg: clamp(urg, 0, 1), ref, ...extra }); };
  for (const g of S.groups) {
    const m = g.members[0], u = 1 - g.patience / 100;
    if (g.state === 'queue' && m.z < 19) { const t = S.freeTable(g.size); if (t) add('seat', g.id, u * 4 + (g.reservation ? 2 : 0), 15.3, 17.4, `Seat ${g.name} (${g.size})`, u, g); }
    if (g.state === 'wantOrder') add('order', g.id, u * 4, g.table!.x, g.table!.z, `Take table ${g.table!.i + 1}'s order`, u, g);
    if (g.state === 'wantCheck') add('check', g.id, u * 3, g.table!.x, g.table!.z, `Check for table ${g.table!.i + 1}`, u, g);
    if (g.state === 'register' && g.slot === 0 && !m.path.length && m.z < 19) add('register', g.id, u * 4, 22.8, 13.8, 'Ring up takeout', u, g);
    if (g.complaint) add('complaint', g.id, 1 + u * 3, m.x, m.z, `${g.name}: ${({ wait: 'waited too long', wrong: 'wrong order', cold: 'cold food', loud: 'wants the manager' } as any)[g.complaint] ?? g.complaint}`, .6 + u * .4, g);
  }
  for (const o of S.orders) {
    if (o.state === 'done' || o.state === 'void' || o.state === 'out') continue; const late = clamp(1 - (o.due - S.t) / Math.max(30, o.due - o.t0), 0, 1.3); const lead = o.kind === 'catering' ? -2 : 0;
    if (o.kind === 'dine' && !o.drinksDone && o.drinks && S.line.drinks >= 1 && o.group?.table) add('drinks', o.id, 1, 12.7, 10.8, `Drinks for table ${o.group.table.i + 1}`, late * .6, o);
    let ready = true; for (const i of o.items) {
      if (i.state !== 'pass') ready = false; const nm = i.kind === 'pizza' ? `${SIZES[i.pie!.size].name} ${i.pie!.name.replace(/^The /, '')}` : SIDES[i.kind].name;
      if (i.state === 'wait') { if (i.kind === 'pizza') { const l = S.lacks(i.pie!); add('pizza', i.id, late * 4 + o.pri * .15 + lead, 5, 5.4, nm, late, i, l ? { blocked: l } : {}); } else if (!S.st[SIDES[i.kind].station].broken) { const k = SIDES[i.kind].ing; add('side', i.id, late * 3 + o.pri * .15, S.st[SIDES[i.kind].station].x, 5.4, nm, late, i, S.line[k] < 1 ? { blocked: k } : {}); } }
      if (i.state === 'oven') { const T = i.pie!.well ? 1.17 : 1; if (i.pie!.bake > .5) add('pull', i.id, (i.pie!.bake - T) * 14, 2.2, S.ovens[i.oven!].z + .6, `Pull the ${i.pie!.name}`, clamp((i.pie!.bake - T + .3) * 1.6, 0, 1), i, { blocked: undefined }); }
      if (i.state === 'baked') add('finish', i.id, 3, i.x, i.z, `Slice the ${i.pie!.name}`, .6, i);
    }
    if (ready && o.items.length) { if (o.kind === 'dine') { if (o.group?.state === 'waitFood') add('run', o.id, 2 + late * 3 + (1 - Math.min(...o.items.map(i => i.temp))) * 5, 8.3, 10.8, `Run food to table ${o.group.table!.i + 1}`, .5 + late * .5, o); } else add('box', o.id, 1.5 + late * 3 + (o.group ? 2 : 0), 8.3, 10.8, `Pack ${o.name || 'order'} #${o.id % 100}`, .4 + late * .5, o); }
    if (o.state === 'ready' && o.kind === 'delivery') add('drive', o.id, 3 + late * 3, 22.8, 16, `Deliver to ${o.name}`, .4 + late * .5, o);
  }
  for (const t of S.tables) if (t.dirty && !t.group) add('bus', t.i, 1 + (S.groups.some(g => g.state === 'queue') ? 3 : 0), t.x, t.z, `Clear table ${t.i + 1}`, S.groups.some(g => g.state === 'queue') ? .7 : .35, t);
  if (S.dirtyPlates >= (S.closed ? 1 : 5) && !S.st.dish.broken) { const u = clamp(1 - S.plates / 14); add('wash', 0, u * 6, 9.6, 1.6, 'Wash dishes', u * .9 + .1); if (S.dirtyPlates > 14) add('wash', 1, u * 5, 11, 1.6, 'Wash dishes', u * .9 + .1); }
  for (const s of S.spills) add('mop', s.id, 1.5, s.x, s.z, 'Mop the spill', .55, s);
  S.bath.forEach((b, i) => { if (b > 48 && !(i === 0 && S.bathLock > S.t)) add('bath', i, (b - 48) * .08, 19.6 + i * 3, 7.6, `Clean bathroom ${i + 1}`, (b - 30) / 75, i); });
  if (S.trash > 60) add('trash', 0, (S.trash - 60) * .07, 9, 8.4, 'Take out the trash', (S.trash - 40) / 80);
  if (S.grime > 26) add('sweep', 0, S.grime * .03, 9, 14.9, 'Sweep the floor', S.grime / 110);
  for (const k of ING_KEYS) { const c = S.cap(k), l = S.line[k]; if (l < c * .4 && S.back[k] >= 1) add('restock', k, (1 - l / c) * 5 + (l < 2 ? 5 : 0), INGREDIENTS[k].shelf === 'cold' ? 6.2 : 2, 1.6, `Restock ${INGREDIENTS[k].name.toLowerCase()}`, 1 - l / (c * .5), k); }
  if (S.line.dough + S.back.dough < (S.closed ? 0 : 16)) add('dough', 0, 5 - S.line.dough * .25, 5, 5.4, 'Make dough', 1 - S.line.dough / 16);
  S.phones.forEach(p => add('phone', p.id, 4 + p.t * .1, 22.8, 11.8, p.big ? 'Big phone order' : 'Answer the phone', .3 + p.t / p.limit * .7, p));
  for (const o of S.ovens) if (o.broken) add('repair', 'oven' + o.i, 5, 2.2, o.z + .6, 'Repair the oven', .8, 'oven' + o.i, { mgr: true });
  for (const s of S.stations) if (s.broken && s.kind !== 'oven') add('repair', s.id, 4, s.spots[0].x, s.spots[0].z, `Repair the ${s.kind === 'dish' ? 'dish pit' : s.kind}`, .7, s.id, { mgr: true });
  if (S.fridge) add('repair', 'walkin', 4, 6.2, 1.6, 'Fix the walk-in', .8, 'walkin', { mgr: true });
  if (S.fire) add('fire', 0, 20, 13.5, 5.4, 'PUT OUT THE FIRE', 1);
  if (S.smoke > 35) add('vent', 0, 3, 2.2, 8, 'Clear the smoke', S.smoke / 100, 0, { mgr: true });
  for (const k of S.born.keys()) if (!seen.has(k)) S.born.delete(k);
  return out;
}

// ---- job plumbing
export function startJob(S: Sim, a: Staff, t: Task) { S.claims.set(t.key, a); a.job = { key: t.key, kind: t.kind, label: t.label, gen: JOBS[t.kind](S, a, t), cur: null, t: 0, held: [], started: S.t }; a.seat = null; }
function endJob(S: Sim, a: Staff) { const j = a.job!; for (const h of j.held) if (h.s.spots[h.i].by === a.id) h.s.spots[h.i].by = 0; S.claims.delete(j.key); a.job = null; a.carry = null; a.anim = 'idle'; a.done[j.kind] = (a.done[j.kind] ?? 0) + 1; }
export function cancelJob(S: Sim, a: Staff) { const j = a.job; if (!j) return; try { j.gen.return(); } catch { /* finally blocks already ran */ } if (a.job) { for (const h of j.held) if (h.s.spots[h.i].by === a.id) h.s.spots[h.i].by = 0; S.claims.delete(j.key); a.job = null; } a.carry = null; a.path = []; a.anim = 'idle'; if (S.craft && a === S.mgr) { S.craft = null; } }
export function runJob(S: Sim, a: Staff, dt: number) {
  const j = a.job!; j.t += dt; let guard = 0;
  while (guard++ < 8) {
    if (!j.cur) { let n: IteratorResult<Step, void>; try { n = j.gen.next(); } catch (e) { if (e !== 'abort') throw e; cancelJob(S, a); return; } if (n.done) { endJob(S, a); return; } j.cur = n.value; j.t = 0; if (j.cur.k === 'go') { S.goto(a, j.cur.x, j.cur.z); a.anim = 'idle'; } }
    const c = j.cur;
    if (c.k === 'go') { if (a.path.length) { if (j.t > 40) { cancelJob(S, a); } return; } if (c.r !== undefined) a.rot = c.r; j.cur = null; }
    else if (c.k === 'work') { a.anim = c.anim; if (c.rot !== undefined) a.rot = c.rot; if (j.t < c.dur) return; a.anim = 'idle'; j.cur = null; }
    else { a.anim = c.anim ?? 'idle'; if (!c.until()) { if (j.t > c.max) { cancelJob(S, a); } return; } j.cur = null; }
  }
}
type G = Generator<Step, void, void>;
const go = (x: number, z: number, r?: number): Step => ({ k: 'go', x, z, r });
const rate = (S: Sim, a: Staff) => { const e = a.emp; let v = .46 + e.spd / 150; v *= 1 - Math.max(0, a.tired - 45) * .006; v *= a.hustle > S.t ? 1.3 : 1; v *= S.buff('speed'); if (a.slowUntil > S.t) v *= a.slow; if (e.morale < 35) v *= .86; if (S.smoke > 45) v *= .82; if (S.powerOut > 0) v *= .85; return a.kind === 'mgr' ? 1.35 * S.buff('mgr') : v; };
const work = (S: Sim, a: Staff, dur: number, anim: string, rot?: number): Step => ({ k: 'work', dur: dur / rate(S, a), anim, rot });
function* at(S: Sim, a: Staff, id: string, need = true): Generator<Step, { s: Station; i: number }, void> {
  const s = S.st[id]; let i = -1; const find = () => { let b = -1, bd = 1e9; s.spots.forEach((p, k) => { if (!p.by) { const d = (p.x - a.x) ** 2 + (p.z - a.z) ** 2; if (d < bd) { bd = d; b = k; } } }); return b; };
  i = find(); if (i < 0) { if (a.kind === 'mgr') { const o = S.staff.find(q => q.id === s.spots[0].by); if (o?.job && !o.carry) cancelJob(S, o); i = Math.max(0, find()); } else { const p = s.spots[0]; const n = S.grid.near(p.x + 1, p.z + (p.z < 9 ? 1 : .8)); yield go(n[0], n[1]); yield { k: 'wait', until: () => (i = find()) >= 0, max: need ? 14 : 5 }; } }
  if (i < 0) throw 'abort'; const h = { s, i }; s.spots[i].by = a.id; a.job!.held.push(h); yield go(s.spots[i].x, s.spots[i].z, s.spots[i].rot); return h;
}
const free = (a: Staff, h: { s: Station; i: number }) => { if (h.s.spots[h.i].by === a.id) h.s.spots[h.i].by = 0; };
const svcSpot = (S: Sim, a: Staff, t: Table) => { let b = t.svc[0], bd = 1e9; for (const p of t.svc) { if (!S.grid.ok(p[0], p[1])) continue; const d = (p[0] - a.x) ** 2 + (p[1] - a.z) ** 2; if (d < bd) { bd = d; b = p; } } return b; };
const face = (a: Staff, x: number, z: number) => Math.atan2(x - a.x, z - a.z);
const sfx = (S: Sim, s: string, a: { x: number; z: number }) => S.emit('sfx', { s, x: a.x, z: a.z });
const ovenSpace = (S: Sim) => { let b: { o: number; s: number } | null = null, bn = 9; for (const o of S.ovens) { if (o.broken || !o.slots.length) continue; const n = o.slots.filter(Boolean).length; const s = o.slots.findIndex(x => !x); if (s >= 0 && n < bn) { bn = n; b = { o: o.i, s }; } } return b; };

const JOBS: Record<string, (S: Sim, a: Staff, t: Task) => G> = {
  *seat(S, a, t) {
    const g = t.ref as Group; yield* at(S, a, 'host'); if (g.state !== 'queue') return; const tb = S.freeTable(g.size); if (!tb) return; S.seatAt(g, tb); a.carry = { type: 'menus' }; yield work(S, a, 1, 'talk', Math.atan2(12.4 - a.x, 0));
    if ((g.state as string) !== 'queue') return; S.setState(g, 'follow'); g.mood += (a.emp.svc - 60) * .06; for (const h of a.job!.held) free(a, h); const p = svcSpot(S, a, tb); yield go(p[0], p[1]); yield work(S, a, .7, 'talk', face(a, tb.x, tb.z));
  },
  *order(S, a, t) {
    const g = t.ref as Group, tb = g.table!; if (!tb) return; const p = svcSpot(S, a, tb); yield go(p[0], p[1]); if (g.state !== 'wantOrder') return; yield work(S, a, (2.2 + g.size * .35) * (S.up('pos') ? .65 : 1), 'write', Math.atan2(tb.x - p[0], tb.z - p[1])); if ((g.state as string) !== 'wantOrder') return;
    const def = GUESTS[g.type]; const reg = g.regular; g.svc = a.emp.svc; g.mood += (a.emp.svc - 60) * .14; g.order = S.makeOrder('dine', { group: g, name: 'Table ' + (tb.i + 1), size: g.size, spend: def.spend, picky: def.picky, fav: reg ? favOf(reg) : undefined, complex: g.type === 'picky' ? 1 : 0 }); g.patience = Math.min(100, g.patience + 35); S.setState(g, 'waitFood');
  },
  *drinks(S, a, t) {
    const o = t.ref as Order; const h = yield* at(S, a, 'drinks'); const n = Math.min(o.drinks, Math.floor(S.line.drinks)); if (!n || !o.group?.table) return; yield work(S, a, (1.2 + n * .35) / S.buff('drinks'), 'work', h.s.spots[h.i].rot); if (!o.group?.table) return; S.use('drinks', n); a.carry = { type: 'drinks', n }; free(a, h); sfx(S, 'glass', a);
    const tb = o.group.table; const p = svcSpot(S, a, tb); yield go(p[0], p[1]); if (o.group.table !== tb) return; o.drinksDone = true; tb.drinks = n; o.group.patience = Math.min(100, o.group.patience + 16); a.carry = null; yield work(S, a, .6, 'serve', face(a, tb.x, tb.z));
  },
  *check(S, a, t) { const g = t.ref as Group, tb = g.table!; if (!tb) return; const p = svcSpot(S, a, tb); yield go(p[0], p[1]); if (g.state !== 'wantCheck') return; yield work(S, a, 1.8 * (S.up('pos') ? .65 : 1) / S.buff('checkout'), 'write', face(a, tb.x, tb.z)); if ((g.state as string) !== 'wantCheck') return; g.mood += (a.emp.svc - 60) * .08; S.pay(g); },
  *register(S, a, t) { const g = t.ref as Group; yield* at(S, a, 'register'); if (g.state !== 'register') return; yield work(S, a, 3 * (S.up('pos') ? .65 : 1) / S.buff('checkout'), 'write'); if ((g.state as string) !== 'register') return; g.order = S.makeOrder('takeout', { group: g, name: 'Takeout', size: S.r.int(1, 4) }); g.order.paid = true; S.sale(g.order.total, g.order); g.patience = 100; S.setState(g, 'pickup'); g.slot = -1; },
  *phone(S, a, t) {
    const h = yield* at(S, a, 'phone'); const p = t.ref; const i = S.phones.indexOf(p); if (i < 0) return; S.phones.splice(i, 1); a.carry = { type: 'phone' }; yield work(S, a, p.big ? 5 : 3.4, 'phone', h.s.spots[h.i].rot);
    const deliv = S.r.chance(S.staff.some(s => s.here && s.emp.role === 'delivery') ? .55 : .1); const o = S.makeOrder(deliv ? 'delivery' : 'phone', { name: S.r.pick(NAMES), size: p.big ? 5 : S.r.int(1, 4), pies: p.big ? 3 : undefined }); if (!deliv) S.sendPickup(o, 'pickup', Math.max(20, o.due - S.t - 38));
  },
  *pizza(S, a, t) {
    const it = t.ref as Item, p = it.pie!; if (it.state !== 'wait') return; it.state = 'claimed'; let ok = false;
    try {
      const d = yield* at(S, a, 'dough'); const lack = S.lacks(p); if (lack) { S.sam.react('outOfStock', -3, `Out of ${INGREDIENTS[lack].name.toLowerCase()} on the line`, a); return; }
      const needs = S.pieNeeds(p); S.use('dough', 1); a.carry = { type: 'dough' }; it.by = a.name;
      if (a.kind === 'mgr' && S.handsOn) {
        S.craft = { mode: 'make', item: it, done: false }; const c = S.craft; S.emit('craft', { mode: 'make', item: it }); yield { k: 'wait', until: () => c.done, max: 240, anim: 'work' }; for (const [k, n] of needs.slice(1)) S.use(k, n); free(a, d);
      } else {
        const m = SIZES[p.size].mul; yield work(S, a, 3.1 * (.7 + m * .3), 'stretch', 0); free(a, d); a.carry = { type: 'rawpie', pie: p }; const as = yield* at(S, a, 'assembly'); a.carry = null; for (const [k, n] of needs.slice(1)) S.use(k, n); yield work(S, a, 1.6 + 1.1 * (.7 + m * .3) + new Set([...p.left, ...p.right]).size * .8 + (p.half ? .8 : 0), 'top', as.s.spots[as.i].rot);
        crewParts(p, S.r, a.emp.cook, a.emp.acc, a.stress, (a.emp.morale - 60) * .08 + S.buff('quality', 0), !!S.up('kds')); if (a.hustle > S.t) { p.parts.dist -= 7; p.parts.sauce -= 6; } free(a, as);
      }
      a.carry = { type: 'rawpie', pie: p }; let sp = ovenSpace(S); if (!sp) { yield go(3.4, 7.9); yield { k: 'wait', until: () => !!(sp = ovenSpace(S)), max: 60 }; }
      const o = S.ovens[sp!.o]; o.slots[sp!.s] = it; it.oven = o.i; it.slot = sp!.s; const h = yield* at(S, a, 'oven' + o.i, true); yield work(S, a, .9 / S.buff('load'), 'load', h.s.spots[h.i].rot); if (o.slots[it.slot!] !== it) { ok = true; return; } it.state = 'oven'; ok = true; a.carry = null; sfx(S, 'sizzle', a); p.bake = 0; a.emp.pies++; if (a.emp.id === 'marcus') S.stats.marcusPies++;
    } finally { if (!ok && it.state === 'claimed') { if (it.oven !== undefined && S.ovens[it.oven].slots[it.slot!] === it) S.ovens[it.oven].slots[it.slot!] = null; it.oven = undefined; it.state = 'wait'; } }
  },
  *pull(S, a, t) {
    const it = t.ref as Item, p = it.pie!; if (it.oven === undefined) return; const T = p.well ? 1.17 : 1; const h = yield* at(S, a, 'oven' + it.oven, true);
    if (a.kind !== 'mgr') { const aim = T - .02 + (S.r.next() - .5) * (1 - a.emp.cook / 130) * .16; yield { k: 'wait', until: () => p.bake >= aim || it.state !== 'oven', max: 25 }; }
    if (it.state !== 'oven') return; yield work(S, a, .55, 'load', h.s.spots[h.i].rot); if ((it.state as string) !== 'oven') return; S.ovens[it.oven!].slots[it.slot!] = null; it.oven = undefined; it.temp = 1; yield* finishing(S, a, it, h);
  },
  *finish(S, a, t) { const it = t.ref as Item; if (it.state !== 'baked') return; yield go(it.x, it.z); if (it.state !== 'baked') return; yield* finishing(S, a, it); },
  *side(S, a, t) {
    const it = t.ref as Item; if (it.state !== 'wait') return; const d = SIDES[it.kind as 'salad']; it.state = 'claimed'; let ok = false;
    try { const h = yield* at(S, a, d.station); if (S.line[d.ing] < 1) return; S.use(d.ing, 1); if (d.station === 'fryer') sfx(S, 'fry', a); it.by = a.name; yield work(S, a, d.time / (S.up('kitchen') ? 1.3 : 1), d.station === 'salad' ? 'top' : 'stir', h.s.spots[h.i].rot); it.score = clamp(S.r.norm(58 + a.emp.cook * .4, 8), 20, 100); free(a, h); if (it.order.kind === 'dine') { yield* plate(S, a); } a.carry = { type: 'plate' }; const q = yield* at(S, a, 'pass'); a.carry = null; if (it.state === 'claimed') { it.state = 'pass'; it.temp = 1; it.x = q.s.spots[q.i].x; it.z = 9.9; ok = true; S.emit('bell', { x: a.x, z: a.z }); } }
    finally { if (!ok && it.state === 'claimed') it.state = 'wait'; }
  },
  *run(S, a, t) {
    const o = t.ref as Order, g = o.group!; if (!g?.table) return; const h = yield* at(S, a, 'passout'); if (g.state !== 'waitFood' || !o.items.every(i => i.state === 'pass')) return; yield work(S, a, .5, 'serve', h.s.spots[h.i].rot); if (g.state !== 'waitFood' || !o.items.every(i => i.state === 'pass')) return; for (const i of o.items) i.state = 'carried'; const pz = o.items.find(i => i.pie); a.carry = { type: 'tray', pie: pz?.pie, n: o.items.length }; free(a, h); let ok = false;
    try { const tb = g.table!; const p = svcSpot(S, a, tb); yield go(p[0], p[1]); if (g.table !== tb || g.state !== 'waitFood') return; a.carry = null; ok = true; g.mood += (a.emp.svc - 60) * .05; if (!o.drinksDone && o.drinks) o.missing = true; S.serve(o); yield work(S, a, .8, 'serve', face(a, tb.x, tb.z)); }
    finally { if (!ok) for (const i of o.items) if (i.state === 'carried') i.state = 'pass'; }
  },
  *box(S, a, t) {
    const o = t.ref as Order; const h = yield* at(S, a, 'passout'); if (!o.items.every(i => i.state === 'pass')) return; const n = o.items.length; if (S.line.boxes < 1 && S.back.boxes < 1) S.sam.react('outOfStock', -2, 'Out of pizza boxes', a); yield work(S, a, .8 + n * .25, 'top', h.s.spots[h.i].rot); if (!o.items.every(i => i.state === 'pass') || o.state !== 'open') return; const nb = o.items.filter(i => i.pie).length; S.use('boxes', nb); for (const i of o.items) i.state = 'carried'; a.carry = { type: 'box', n: nb }; free(a, h); let ok = false;
    try { if (o.kind === 'catering' || o.kind === 'sam') { if (o.kind === 'sam') { ok = true; for (const i of o.items) i.state = 'served'; S.sam.gotPie(o.items[0]); S.complete(o); return; } yield go(12, 20.4); ok = true; for (const i of o.items) i.state = 'served'; S.stats.cateringDone += nb; S.complete(o); S.sam.react('sales', 6, 'The catering order went out'); return; }
      const q = yield* at(S, a, 'shelf'); if (o.state !== 'open') { ok = true; return; } if (o.drinks) { if ((a.emp.id === 'luis' && S.r.chance(.35)) || S.line.drinks < 1) o.missing = true; else S.use('drinks', o.drinks); } ok = true; a.carry = null; for (const i of o.items) i.state = 'shelf'; o.state = 'ready'; S.emit('bell', { x: q.s.x, z: q.s.z }); }
    finally { if (!ok) for (const i of o.items) if (i.state === 'carried') i.state = 'pass'; }
  },
  *drive(S, a, t) {
    const o = t.ref as Order; yield* at(S, a, 'shelf'); if (o.state !== 'ready') return; o.state = 'out'; for (const i of o.items) i.state = 'carried'; a.carry = { type: 'box', n: o.items.length }; for (const h of a.job!.held) free(a, h); let ok = false;
    try { yield go(19.5, 25.8); a.hidden = true; const tm = 34 / (1 + S.up('delivery') * .3) / (.6 + a.emp.spd / 160); yield { k: 'work', dur: tm, anim: 'idle' }; ok = true; a.carry = null; for (const i of o.items) i.state = 'served'; const q = o.items.reduce((s, i) => s + i.score, 0) / o.items.length + (S.t > o.due + 20 ? -18 : 0) + (o.missing ? -12 : 0); S.stats.deliveries++; S.rating = clamp(S.rating + (clamp(1 + q / 22, 1, 5) - S.rating) * .006, 1, 5); S.fin.tips += o.total * .1; S.complete(o); a.hidden = false; }
    finally { a.hidden = false; if (!ok) { o.state = 'ready'; for (const i of o.items) i.state = 'shelf'; } }
  },
  *bus(S, a, t) { const tb = t.ref as Table; const p = svcSpot(S, a, tb); yield go(p[0], p[1]); if (!tb.dirty || tb.group) return; yield work(S, a, 1.3 + tb.dirty * .3, 'wipe', face(a, tb.x, tb.z)); const n = tb.dirty; tb.dirty = 0; S.trash += 2.5; a.carry = { type: 'dirty', n }; let ok = false; try { yield* at(S, a, 'dishdrop', false); ok = true; } finally { S.dirtyPlates += n; if (!ok) S.grime += .5; } sfx(S, 'dishes', a); },
  *wash(S, a) { const h = yield* at(S, a, 'dish'); let n = 0; const boost = (S.up('dishwasher') ? 2 : 1); while (S.dirtyPlates > 0 && n < 12) { const k = Math.min(3, S.dirtyPlates); yield { k: 'work', dur: 2.1 / rate(S, a) / boost / S.buff('wash') / (.7 + a.emp.cln / 200), anim: 'wash', rot: h.s.spots[h.i].rot }; S.dirtyPlates -= k; n += k; if (S.r.chance(.3)) sfx(S, 'dishes', a); } free(a, h); a.carry = { type: 'plates', n }; try { yield* at(S, a, 'pass', false); } finally { S.plates += n; } },
  *mop(S, a, t) { yield go(t.x + .4, t.z); a.carry = { type: 'mop' }; const s = t.ref; while (S.spills.includes(s) && s.size > 0) { yield work(S, a, 1.6 / (.6 + a.emp.cln / 150), 'mop'); s.size -= .55; } const i = S.spills.indexOf(s); if (i >= 0) S.spills.splice(i, 1); },
  *bath(S, a, t) { const i = t.ref as number; yield* at(S, a, 'bath' + i); a.carry = { type: 'mop' }; while (S.bath[i] > 6) { yield work(S, a, 1.5 / (.6 + a.emp.cln / 150), 'mop'); S.bath[i] = Math.max(0, S.bath[i] - 24); } },
  *trash(S, a) { yield go(9.4, 8.6); yield work(S, a, 1, 'wipe'); const n = S.trash; S.trash = 0; a.carry = { type: 'trash' }; let ok = false; try { yield* at(S, a, 'dumpster', false); yield work(S, a, .7, 'serve'); ok = true; } finally { if (!ok) S.trash += n; } sfx(S, 'thud', a); },
  *restock(S, a, t) { const k = t.ref as Ingredient, d = INGREDIENTS[k]; const h = yield* at(S, a, d.shelf === 'cold' ? 'walkin' : 'dry'); yield work(S, a, 1.3, 'work', h.s.spots[h.i].rot); const n = Math.min(S.back[k], Math.max(0, S.cap(k) - Math.floor(S.line[k]))); if (n <= 0) return; S.back[k] -= n; a.carry = { type: 'crate', n }; free(a, h); let ok = false; const [x, z] = DROP[d.group === 'pizza' ? 'pizza' : k] ?? DROP.pizza; try { yield go(x, z); yield work(S, a, .7, 'top'); ok = true; S.line[k] += n; } finally { if (!ok) S.back[k] += n; } },
  *dough(S, a) { const h = yield* at(S, a, 'dough'); for (let i = 0; i < 3; i++) { yield work(S, a, 2.6, 'stretch', h.s.spots[h.i].rot); S.line.dough = Math.min(S.cap('dough'), S.line.dough + 4); S.fin.food += .8; } },
  *complaint(S, a, t) { const g = t.ref as Group; const m = g.members[0]; const p = g.table ? svcSpot(S, a, g.table) : S.grid.near(m.x + .8, m.z); yield go(p[0], p[1]); if (!g.complaint) return; yield work(S, a, 2.6, 'talk', face(a, m.x, m.z)); const good = a.kind === 'mgr' ? 1 : a.emp.svc / 100; g.mood += 24 * good; g.patience = Math.min(100, g.patience + 38 * good); g.complaint = ''; S.stats.resolved++; m.emote = 'ok'; m.emoteT = 3; if (a.kind === 'mgr') S.sam.react('resolved', 2, `You fixed ${g.name}'s complaint`, a); },
  *repair(S, a, t) { const id = t.ref as string; const s = S.st[id]; const h = yield* at(S, a, id); a.carry = { type: 'wrench' }; yield { k: 'work', dur: 8.5, anim: 'fix', rot: h.s.spots[h.i].rot }; if (id === 'walkin') S.fridge = 0; else { s.broken = false; s.downUntil = 0; if (s.kind === 'oven') S.ovens[+id.slice(4)].broken = false; } S.sam.react('resolved', 3, `You repaired the ${s.kind === 'walkin' ? 'walk-in' : s.kind}`, a); S.stats.resolved++; S.note('Fixed it', 'good', a.x, a.z); sfx(S, 'fix', a); },
  *fire(S, a) { a.carry = { type: 'extinguisher' }; const f = S.fire; if (!f) return; yield* at(S, a, f.st); yield { k: 'work', dur: 2.2, anim: 'spray', rot: 0 }; if (S.fire === f) { S.fire = null; S.sam.react('resolved', 3, 'The fire is out', a); S.note('Fire is out', 'good', a.x, a.z); } },
  *vent(S, a) { yield go(3.2, 8); const n = S.smoke; yield { k: 'work', dur: 3.5, anim: 'wipe', rot: -1.57 }; S.smoke = Math.max(0, S.smoke - 60); S.smokeOn = 0; if (n > 60) S.sam.react('resolved', 1.5, 'You cleared the smoke', a); },
  *sweep(S, a) { a.carry = { type: 'mop' }; for (const [x, z] of [[8, 14.9], [4, 14.9], [13.5, 15.4]] as const) { yield go(x + S.r.range(-.6, .6), z); yield work(S, a, 1.8 / (.6 + a.emp.cln / 150), 'mop'); S.grime = Math.max(0, S.grime - 6.5); } },
};
const DROP: Record<string, [number, number]> = { pizza: [8, 5.3], greens: [12.1, 5.3], fries: [13.5, 5.3], pasta: [14.8, 5.3], drinks: [12.8, 10.9], boxes: [9.4, 10.9] };
function* plate(S: Sim, a: Staff): G { if (S.plates < 1) { S.sam.react('dishes', -2.5, 'No clean plates at the pass', a); yield { k: 'wait', until: () => S.plates >= 1, max: 30 }; } S.plates--; }
function* finishing(S: Sim, a: Staff, it: Item, oh?: { s: Station; i: number }): G {
  const p = it.pie!; it.state = 'claimed'; a.carry = { type: 'pie', pie: p }; let ok = false; if (oh) free(a, oh);
  try {
    const c = yield* at(S, a, 'cut'); a.carry = null; if (a.kind === 'mgr' && S.handsOn) { S.craft = { mode: 'slice', item: it, done: false }; const k = S.craft; S.emit('craft', { mode: 'slice', item: it }); yield { k: 'wait', until: () => k.done, max: 90, anim: 'top' }; } else { if (p.hand && !p.parts.slice) p.parts.slice = clamp(S.r.norm(60 + a.emp.acc * .38, 6)); yield work(S, a, 1.3 / S.buff('cut'), 'top', c.s.spots[c.i].rot); }
    if (it.order.kind === 'dine') yield* plate(S, a); free(a, c); a.carry = { type: 'pie', pie: p }; const h = yield* at(S, a, 'pass'); a.carry = null; if (it.state !== 'claimed') return; it.x = h.s.spots[h.i].x; it.z = 9.9; it.state = 'pass'; ok = true; S.emit('bell', { x: a.x, z: a.z }); finishPie(S, it); S.sam.maybeInspect(it);
  } finally { if (!ok && it.state === 'claimed') { it.state = 'baked'; const n = S.grid.near(a.x, a.z); it.x = n[0]; it.z = n[1]; } }
}
import { REGULARS } from '../data/customers';
const favOf = (id: string) => REGULARS.find(r => r.id === id)?.fav;
const NAMES = ['Ruth', 'Carmine', 'Deb', 'Oscar', 'Leilani', 'Vince', 'Pat', 'Marisol', 'Hank', 'Joy', 'Theo', 'Bianca', 'Stu', 'Nadia', 'Gene', 'Paulette'];

// ---- crew brains
export function stepStaff(S: Sim, a: Staff, dt: number) {
  const e = a.emp;
  if (!a.here) { if (S.t < a.arriveAt) return; if (a.hidden) { a.hidden = false; S.goto(a, 14.5, 9.4); S.sam.react('late', -1.5, `${a.name} showed up late`, a); S.note(`${a.name} finally arrived`, 'info'); } if (!a.path.length) a.here = true; else return; }
  a.speed = (1.45 + e.spd / 85) * (a.hustle > S.t ? 1.22 : 1) * (1 - Math.max(0, a.tired - 55) * .005) * (a.slowUntil > S.t ? a.slow : 1);
  if (!a.leaving) { const c = e.wage * dt * MIN_H * PAID; a.paid += c; S.fin.labor += c; }
  if (a.leaving && !a.job) { if (a.goal?.[1] !== 25.8) S.goto(a, 30, 25.8); if (!a.path.length) { a.here = false; a.hidden = true; a.arriveAt = 1e9; } return; }
  const busy = !!a.job; a.tired = clamp(a.tired + dt * (busy ? .115 : .03) * (1.35 - e.sta / 130) * (S.up('vent') ? .8 : 1) * (S.weather === 'heat' ? 1.25 : 1)); const load = S.tasks.length / Math.max(3, S.staff.length); a.stress = clamp(a.stress + dt * ((load - 1.6) * .1 - .04)); e.morale = clamp(e.morale + dt * (a.stress > 70 ? -.05 : .003));
  if (busy) S.stats.busyT += dt; else S.stats.idle += dt;
  if (a.job) { runJob(S, a, dt); if (a.job) a.idleT = 0; return; }
  if (S.staffPause > S.t) { a.anim = 'look'; return; }
  if (a.breakUntil > S.t) { a.onBreak = true; const p = S.st.break.spots[a.id % 3]; if (!a.path.length && Math.hypot(a.x - p.x, a.z - p.z) > .3) S.goto(a, p.x, p.z); if (!a.path.length) { a.anim = 'sit'; a.rot = 0; a.tired = clamp(a.tired - dt * (S.up('espresso') ? 1.9 : 1.35)); a.stress = clamp(a.stress - dt * 1.2); e.morale = clamp(e.morale + dt * .07); } return; }
  if (a.onBreak) { a.onBreak = false; S.note(`${a.name} is back from break`, 'info'); }
  if (a.phoneUntil > S.t) { a.anim = 'scroll'; return; }
  a.idleT += dt; if (a.idleT < .15) return;
  const pr = PRIO[e.role]; let best: Task | null = null, bs = -1e9;
  for (const t of S.tasks) {
    const w = pr[t.kind]; if (w === undefined || t.mgr || t.blocked || S.claims.has(t.key) || S.mgrQueue.includes(t.key)) continue; if (t.kind === 'pull') { const i = t.ref as Item; if (i.pie!.bake < (i.pie!.well ? 1.17 : 1) - .22) continue; }
    if (t.kind === 'pizza') { const n = [...S.claims.keys()].filter(k => k.startsWith('pizza:')).length; if (n >= S.st.assembly.spots.length + 1) continue; if ((t.ref as Item).order.kind === 'catering' && S.tasks.some(q => q.kind === 'pizza' && q !== t && !S.claims.has(q.key) && q.urg > .5)) continue; }
    if (t.kind === 'complaint' && e.svc < 70) continue; const d = Math.hypot(t.x - a.x, t.z - a.z); const s = w * 3 + t.pri * 1.6 + Math.min(6, (S.t - t.t0) * .07) - d * .22; if (s > bs) { bs = s; best = t; }
  }
  if (best) { startJob(S, a, best); return; }
  if (e.id === 'brittany' && a.idleT > 5 && S.r.chance(dt * .06)) { a.phoneUntil = S.t + 9; return; }
  if (a.tired > 78 && a.idleT > 3 && S.r.chance(dt * .1) && !S.staff.some(s => s.onBreak)) { a.breakUntil = S.t + 24; S.note(`${a.name} is exhausted and took a break`, 'warn'); return; }
  if (a.idleT > 1.4 && !a.path.length) { const h = HOME[e.role]; const x = h[0] + ((a.id * 7) % 5) * .35 - .7; if (Math.hypot(a.x - x, a.z - h[1]) > 1.3) S.goto(a, x, h[1]); else a.anim = 'idle'; }
}
const MIN_H = .9 / 60, PAID = .7; // nobody is on the clock for all thirteen hours
const HOME: Record<Role, [number, number]> = { pizza: [6.4, 5.1], line: [12.8, 5.1], server: [10.6, 11.3], host: [15.6, 16.7], dish: [10.4, 2.8], delivery: [20.2, 10.4], float: [15.6, 9] };
