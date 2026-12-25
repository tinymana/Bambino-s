// The pressure director. It reads the room and decides when to push and when to let you breathe.
import type { Sim } from './sim';
import type { Staff, Group } from './types';
import { crewFrom } from './sim';
import { cancelJob } from './staff';
import { EVENTS, type EventDef, type Op } from '../data/events';
import { GUESTS } from '../data/customers';
import { EMPLOYEES } from '../data/employees';
import { ING_KEYS } from '../data/menu';
import { clamp } from './rng';
export interface Active { def: EventDef; a?: Staff; b?: Staff; until: number; text: string; g?: Group }
type Ctx = { a?: Staff; b?: Staff; g?: Group };
const RATE = [[10.5, .3], [11.5, .85], [12.3, 1.35], [13.4, 1.1], [14.5, .5], [16.3, .45], [17.3, 1], [18.3, 1.7], [19.6, 1.75], [20.6, 1.2], [21.4, .65], [22.4, .55], [23, .2]] as const;
export class Director {
  pressure = 0; arrive = 6; phone = 40; online = 55; ev = 70; card: Active | null = null; used: Record<string, number> = {}; lull = 0; peak = 0; lastSev = 0; cool = 0; count = 0; spawnMul = 1;
  constructor(public S: Sim) { }
  rate() { const h = this.S.hour; let i = 0; while (i < RATE.length - 2 && RATE[i + 1][0] < h) i++; const [a, b] = [RATE[i], RATE[i + 1]]; const t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t; }
  measure() {
    const S = this.S; const open = S.orders.filter(o => o.state === 'open' && o.kind !== 'catering'); const late = open.filter(o => S.t > o.due).length; const crew = Math.max(1, S.staff.filter(s => s.here && !s.onBreak).length + 1); const pat = S.groups.length ? S.groups.reduce((s, g) => s + g.patience, 0) / S.groups.length : 100;
    const x = open.length / crew * .22 + late * .07 + (100 - pat) * .0045 + (100 - S.clean) * .003 + (50 - Math.min(50, S.sam.patience)) * .006 + (S.ovens.some(o => o.broken) ? .12 : 0) + (S.fire ? .2 : 0) + S.phones.length * .04 + S.spills.length * .02; this.pressure += (clamp(x, 0, 1.4) - this.pressure) * .1;
  }
  step(dt: number) {
    const S = this.S, R = S.cfg.rules, r = S.r; this.cool -= dt; if (this.cool <= 0) { this.cool = 1; this.measure(); }
    if (this.card && S.t > this.card.until) { this.card = null; S.emit('cardGone'); }
    if (!S.open) return; const endless = R.endless ? 1 + S.t / 1500 : 1;
    // after a peak, the door goes quiet for a moment. Then it does not.
    if (this.pressure > .85) this.peak = Math.min(1, this.peak + dt * .05); else if (this.peak > .5 && this.pressure < .6) { this.lull = 22; this.peak = 0; }
    this.lull -= dt; const relief = this.pressure > 1.05 ? .3 : this.pressure > .85 ? .6 : this.lull > 0 ? .55 : this.pressure < .28 ? 1.22 : 1; this.spawnMul = relief;
    const pop = (.52 + (S.rating - 2.5) * .2) * R.traffic * endless * (S.weather === 'rain' ? .85 : 1) * S.buff('arrive') * (1 + S.cfg.marketing / 420) * clamp(1.75 - S.cfg.priceMul * .75, .5, 1.3); const rate = this.rate() * pop * relief; const last = R.endHour - S.hour;
    if (last > .5) {
      this.arrive -= dt * rate; if (this.arrive <= 0) { this.arrive = r.range(10, 19); if (r.chance(.8)) this.guest(); else S.spawnGroup('regular', 1, 'takeout'); }
      this.phone -= dt * rate * S.cfg.phoneMul; if (this.phone <= 0) { this.phone = r.range(38, 76); this.ring(); }
      this.online -= dt * rate * (.8 + Math.min(.6, S.cfg.day * .03)); if (this.online <= 0) { this.online = r.range(42, 82); this.onlineOrder(); }
    }
    this.ev -= dt * R.events; if (this.ev <= 0 && last > .6) { const recovering = this.pressure > .9 || S.sam.patience < 14 || this.card; if (recovering) this.ev = 9; else { this.fire(); this.ev = r.range(46, 80) * (S.cfg.day <= 1 ? 1.35 : 1); } }
  }
  guest() { const S = this.S, r = S.r; if (S.groups.filter(g => g.state === 'queue').length > 6) return; const only = S.cfg.rules.only; const h = S.hour, k = h < 14 ? 0 : h < 17 ? 1 : h < 21 ? 2 : 3; const wk = S.cfg.weekday >= 4; const t = only && r.chance(.8) ? only : r.weighted(Object.values(GUESTS), g => g.w[k] * (wk ? g.weekend ?? 1 : 1) * (S.cfg.boost === g.id ? 3 : 1) * (g.id === 'critic' && S.rating < 3.8 ? 0 : 1)).id; S.spawnGroup(t); }
  ring(big = false) { const S = this.S; if (S.phones.length < 4) { S.phones.push({ id: S.nid++, t: 0, limit: 30 * S.cfg.rules.patience, big }); S.emit('ring', {}); } }
  onlineOrder(big = 0) { const S = this.S; const third = S.r.chance(.6); const o = S.makeOrder(third ? 'third' : 'online', { name: third ? 'Dashly' : 'Online', size: big || S.r.int(1, 3), pies: big || undefined }); S.sendPickup(o, third ? 'driver' : 'pickup', Math.max(24, o.due - S.t - 40)); S.emit('tablet', {}); }
  ok(e: EventDef) {
    const S = this.S, h = S.hour, w = h < 14 ? 'L' : h < 17 ? 'A' : h < 21 ? 'D' : 'N'; if (e.when && !e.when.includes(w)) return false; if (this.used[e.id]) return false; const crew = S.staff.filter(s => s.here && !s.leaving);
    if (/\{emp2\}/.test(e.text) && crew.length < 2) return false; if (/\{emp\}/.test(e.text) && crew.length < 2) return false; if (e.cat === 'sam' && (!S.sam.watching || S.sam.pending)) return false; if (e.cat === 'orders' && e.id === 'cancel' && !S.orders.some(o => o.state === 'open' && !o.group)) return false;
    if (e.if === 'nodishwasher' && S.up('dishwasher')) return false; if (e.if === 'crew5' && crew.length < 5) return false; if (e.if === 'lowmorale' && !crew.some(c => c.emp.morale < 38)) return false; if (e.if === 'novent' && S.up('vent')) return false; if (e.if === 'rep35' && S.rating < 3.5) return false; if (e.id === 'inspector' && (S.inspector || S.cfg.rules.inspector)) return false; if (e.id === 'samslice' && !S.tables.some(t => t.food.length)) return false;
    if (e.sev === 3) { if (S.t - this.lastSev < 170 || this.pressure > .62 || S.ovens.filter(o => o.slots.length && !o.broken).length < 2) return false; if (S.cfg.day <= 1 && S.t < 200) return false; } return true;
  }
  fire(id?: string) {
    const S = this.S, r = S.r; let e: EventDef; if (id) e = EVENTS.find(x => x.id === id)!; else { const c = EVENTS.filter(e => this.ok(e)); if (!c.length) return; e = r.weighted(c, e => (e.w ?? 1) * (e.sev === 3 ? .6 + S.cfg.day * .02 : 1) * (this.pressure < .3 && e.sev > 1 ? 1.5 : 1)); }
    this.used[e.id] = S.t; if (e.sev === 3) this.lastSev = S.t; this.count++; S.stats.events++; const crew = S.staff.filter(s => s.here && !s.leaving && !s.hidden); let a: Staff | undefined, b: Staff | undefined;
    if (/\{emp\}/.test(e.text) && crew.length) { a = e.id === 'walkout' ? [...crew].sort((p, q) => p.emp.morale - q.emp.morale)[0] : e.id === 'learn' ? crew.find(c => c.emp.role !== 'pizza') ?? crew[0] : e.id === 'phonebreak' ? crew.find(c => c.emp.id === 'brittany') ?? r.pick(crew) : r.pick(crew); b = crew.filter(c => c !== a).sort((p, q) => (e.id === 'argue' ? 1 : -1) * ((a!.emp.bonds[p.emp.id] ?? 0) - (a!.emp.bonds[q.emp.id] ?? 0)))[0]; }
    const text = e.text.replace('{emp}', a?.name ?? 'Somebody').replace('{emp2}', b?.name ?? 'somebody'); const ctx: Ctx = { a, b, g: S.groups.filter(g => g.table).sort(() => r.next() - .5)[0] }; for (const o of e.ops ?? []) this.op(o, ctx);
    if (e.ch?.length) { this.card = { def: e, text, until: S.t + 26, ...ctx }; } S.emit('event', { def: e, text, card: !!e.ch?.length, x: a?.x, z: a?.z });
  }
  choose(i: number) { const c = this.card; if (!c) return; this.card = null; for (const o of c.def.ch![i].ops) this.op(o, c); this.S.emit('chosen', { def: c.def, i }); }
  // ---- OPS: what events can actually do to the world
  op(o: Op, c: Ctx) {
    const S = this.S, r = S.r, [k, x, y, z] = o as [string, any, any, any]; const mor = (s: Staff | undefined, n: number) => { if (s) s.emp.morale = clamp(s.emp.morale + n); }; const each = (f: (s: Staff) => void) => S.staff.forEach(f); const waiting = () => S.groups.filter(g => ['queue', 'wantOrder', 'waitFood', 'wantCheck', 'register'].includes(g.state));
    switch (k) {
      case 'cash': S.cash(x); break; case 'refund': S.cash(-x, 'refunds'); S.sam.react('refund', -1.5, `You refunded $${x}`); break; case 'waste': S.fin.waste += x; break;
      case 'sam': if (x) { S.sam.adj(x, y ?? 'He noticed', 'talk'); } break; case 'rep': S.rating = clamp(S.rating + x, 1, 5); break;
      case 'morale': each(s => mor(s, x)); break; case 'moraleOne': mor(c.a, x); break; case 'moraleTwo': mor(c.b, x); break; case 'loyalOne': if (c.a) c.a.emp.loy = clamp(c.a.emp.loy + x); break; case 'stress': each(s => s.stress = clamp(s.stress + x)); break; case 'stressOne': if (c.a) c.a.stress = clamp(c.a.stress + x); break;
      case 'raise': if (c.a) c.a.emp.wage += x; break; case 'bond': if (c.a && c.b) { c.a.emp.bonds[c.b.emp.id] = (c.a.emp.bonds[c.b.emp.id] ?? 0) + x; c.b.emp.bonds[c.a.emp.id] = (c.b.emp.bonds[c.a.emp.id] ?? 0) + x; } break;
      case 'skillOne': case 'skillTwo': { const s = k === 'skillOne' ? c.a : c.b; if (s) (s.emp as any)[x] = clamp((s.emp as any)[x] + y); break; }
      case 'patience': for (const g of waiting()) g.patience = clamp(g.patience + x, 8); break; case 'patienceOne': if (c.g) { c.g.patience = clamp(c.g.patience + x, 8); c.g.mood = clamp(c.g.mood + x * .6, 5, 110); } break; case 'familyMood': for (const g of S.groups) if (g.type.startsWith('sam')) { g.patience = clamp(g.patience + x); g.mood += x * .6; } break;
      case 'groups': { for (let i = 0; i < x_n(y); i++) S.at(i === 0 ? .1 : r.range(1, Math.max(2, z ?? 6)), () => S.spawnGroup(x), 'arrivals'); break; }
      case 'phone': for (let i = 0; i < x; i++) S.at(i * 5 + .5, () => this.ring()); break; case 'online': for (let i = 0; i < x; i++) S.at(i * 2.2 + .3, () => this.onlineOrder()); break; case 'bulk': this.onlineOrder(x); break; case 'complex': for (let i = 0; i < x; i++) { const o = S.makeOrder('online', { name: 'Very specific', pies: 1, complex: 1 }); S.sendPickup(o, 'pickup', 70); } break;
      case 'cullQueue': S.groups.filter(g => g.state === 'queue').slice(-x).forEach(g => S.leave(g)); S.timers = S.timers.filter((t, i) => i % 2 || t.tag !== 'arrivals'); break; case 'cullOnline': S.orders.filter(o => o.state === 'open' && !o.group && ['online', 'third'].includes(o.kind) && o.items.every(i => i.state === 'wait')).slice(-x).forEach(o => S.voidOrder(o, false)); break; case 'cancelOne': { const o = S.orders.find(o => o.state === 'open' && !o.group && o.kind !== 'catering'); if (o) S.voidOrder(o); break; } case 'dropPhones': S.phones = []; break; case 'extend': for (const o of S.orders) if (o.state === 'open') o.due += x; for (const g of S.groups) if (g.kind !== 'dine') g.patience = clamp(g.patience + x); break;
      case 'wrongDelivery': { const o = S.orders.find(o => o.state === 'ready') ?? S.orders.find(o => o.state === 'open' && !o.group && o.kind !== 'catering'); if (o) { for (const i of o.items) if (i.state !== 'wait') S.resetItem(i); o.state = 'open'; o.due = S.t + 95; o.pri += 20; S.note(`Order #${o.id % 100} has to be made again`, 'bad'); } break; } case 'cancelWrong': { const o = S.orders.find(o => o.pri >= 20 && o.state === 'open'); if (o) S.voidOrder(o, false); break; }
      case 'spill': for (let i = 0; i < x; i++) { const p = y === 'dish' ? [r.range(8.8, 12.4), r.range(1.6, 4.5)] : y === 'kitchen' ? [r.range(4, 13), r.range(7.6, 8.8)] : y === 'front' ? [r.range(11, 14), r.range(19.8, 23)] : [r.range(2, 18), r.range(14.4, 15.4)]; S.spill(p[0], p[1], 1); } break;
      case 'grime': S.grime = clamp(S.grime + x); break; case 'trash': S.trash = Math.min(130, S.trash + x); break; case 'plates': S.plates = Math.max(0, S.plates + x); S.emit('sfx', { s: 'crash', x: 8, z: 9 }); break;
      case 'stock': { const n = k2(x); if (y < 0) { let d = -y; const l = Math.min(d, Math.floor(S.line[n] * .6)); S.line[n] -= l; d -= l; S.back[n] = Math.max(0, S.back[n] - d); } else S.back[n] += y; break; } case 'delivery': S.at(22, () => { S.back[k2(x)] += y; S.note('The courier made it', 'good'); }); break;
      case 'buff': if (['tipless', 'spot', 'special'].includes(x)) break; S.buffs[x] = { v: y, until: S.t + z }; break; case 'endbuff': delete S.buffs[x]; break; case 'tipbuff': S.buffs.tipbuff = { v: x, until: S.t + y }; break; case 'busy': S.buffs.busy = { v: 1, until: S.t + x }; if (S.mgr.job && !S.craft) cancelJob(S, S.mgr); break;
      case 'ovenBreak': { const l = S.ovens.filter(o => o.slots.length && !o.broken); if (l.length > 1) { const v = r.pick(l); v.broken = true; S.st['oven' + v.i].broken = true; S.emit('sfx', { s: 'breakdown', x: 1, z: v.z }); } break; } case 'repairIn': S.at(x, () => { for (const o of S.ovens) if (o.broken) { o.broken = false; S.st['oven' + o.i].broken = false; S.note('The technician fixed the oven', 'good'); } }); break; case 'pauseOven': for (const o of S.ovens) o.pausedUntil = S.t + x; break;
      case 'fridge': S.fridge = 1; break; case 'fridgeFix': S.fridge = 0; break; case 'fridgeSlow': S.buffs.fridgeslow = { v: .3, until: S.t + 900 }; break; case 'dishBreak': S.st.dish.broken = true; S.st.dish.downUntil = S.t + 70; break; case 'stationDown': S.st[x].broken = true; S.st[x].downUntil = S.t + y; break;
      case 'smoke': S.smokeOn = x; break; case 'smokeEnd': S.smokeOn = 0; S.smoke = Math.min(S.smoke, 25); break; case 'fire': S.fire = { st: x, t: 0 }; S.emit('fire', {}); break; case 'autoFire': { const s = S.staff.filter(s => s.here && !s.carry).sort((p, q) => Math.hypot(p.x - 13.5, p.z - 5.4) - Math.hypot(q.x - 13.5, q.z - 5.4))[0]; if (s?.job) cancelJob(S, s); break; }
      case 'power': S.powerOut = x; S.emit('power', { on: false }); break; case 'powerCut': S.powerOut = Math.max(0, S.powerOut - x); break;
      case 'staffLeave': case 'staffStorm': if (c.a) { if (c.a.job && !c.a.carry) cancelJob(S, c.a); c.a.leaving = true; c.a.emote = 'angry'; c.a.emoteT = 5; } break; case 'staffStay': if (c.a) { c.a.leaving = false; c.a.path = []; c.a.goal = null; } break; case 'staffGone': if (c.a) c.a.leaving = true; break; case 'staffBreak': if (c.a) { c.a.leaving = false; c.a.goal = null; c.a.path = []; if (c.a.job && !c.a.carry) cancelJob(S, c.a); c.a.breakUntil = S.t + x; } break; case 'staffBack': if (c.a) { c.a.breakUntil = 0; c.a.phoneUntil = 0; } break; case 'staffPhone': if (c.a) { if (c.a.job && !c.a.carry) cancelJob(S, c.a); c.a.phoneUntil = S.t + x; } break;
      case 'argue': for (const s of [c.a, c.b]) if (s) { if (s.job && !s.carry) cancelJob(S, s); s.slow = .2; s.phoneUntil = S.t + x; s.emote = 'angry'; s.emoteT = x; } if (c.a && c.b) { c.a.emp.bonds[c.b.emp.id] = (c.a.emp.bonds[c.b.emp.id] ?? 0) - 10; S.at(6, () => { if (c.a!.phoneUntil > S.t) S.sam.react('argue', -3, `${c.a!.name} and ${c.b!.name} argued on the floor`, c.a); }); } break; case 'argueEnd': for (const s of [c.a, c.b]) if (s) { s.phoneUntil = 0; s.emoteT = 0; s.emote = ''; } break;
      case 'slowOne': if (c.a) { c.a.slow = x; c.a.slowUntil = S.t + y; } break; case 'endslow': if (c.a) c.a.slowUntil = 0; break; case 'pauseCrew': S.staffPause = S.t + x; break;
      case 'temp': { const id = x === 'frankie' ? 'frankie' : EMPLOYEES.find(e => !S.staff.some(s => s.emp.id === e.id) && e.wage < 20 && e.id !== 'frankie')?.id; if (id && !S.staff.some(s => s.emp.id === id)) { const t = S.addStaff({ ...crewFrom(id), role: 'float' }, 9, true); S.note(`${t.name} is on the way to help`, 'good'); } break; } case 'tempEnd': S.staff.filter(s => s.temp && s.emp.id === 'frankie').forEach(s => s.leaving = true); break;
      case 'lockBath': S.bathLock = S.t + x; S.bath[1] = clamp(S.bath[1] + 12); break; case 'unlockBath': S.bathLock = 0; break; case 'unlockIn': S.bathLock = S.t + x; break;
      case 'complaint': { const g = S.groups.find(g => g.table && !g.complaint); if (g) { g.complaint = 'loud'; S.emit('complaint', { g, x: g.members[0].x, z: g.members[0].z }); } break; } case 'clearComplaint': for (const g of S.groups) if (g.complaint === 'loud') { g.complaint = ''; g.mood += 12; } break;
      case 'inspector': this.inspector(); break; case 'inspMood': S.inspMood += x; break;
      case 'retrain': if (c.a) { if (c.a.job && !c.a.carry) cancelJob(S, c.a); c.a.phoneUntil = S.t + x; S.sam.mode = 'busy'; S.sam.busyUntil = S.t + x; S.sam.target = c.a; S.sam.say('retrain', true); } break; case 'retrainEnd': if (c.a) c.a.phoneUntil = 0; S.sam.busyUntil = 0; break; case 'samBusy': S.sam.mode = 'busy'; S.sam.busyUntil = S.t + x; S.sam.target = S.mgr; break;
      case 'say': S.sam.say(x, true); break; case 'special': S.special = S.t + 170; break; case 'order': S.sam.give(x); break; case 'stealSlice': { const t = S.tables.find(t => t.food.length); if (t) { S.sam.sliceIn = true; S.sam.eatT = 14; const p = S.grid.near(t.x + 1.3, t.z + .9); S.goto(S.sam.a, p[0], p[1]); S.sam.dwell = 4; c.g = t.group ?? c.g; if (t.group) t.group.mood -= 10; } break; }
      case 'samPie': { const o = S.makeOrder('sam', { name: 'SAM', pies: 1 }); o.pri = 40; o.due = S.t + 90; break; } case 'samPieEnd': S.orders.filter(o => o.kind === 'sam').forEach(o => S.voidOrder(o)); break;
      case 'weather': S.weather = x; S.emit('weather', { w: x }); break; case 'patioIn': for (const t of S.tables) if (t.patio && t.group) { t.group.patience = clamp(t.group.patience - 12, 10); t.group.mood -= 6; } break;
      case 'luck': { const win = r.chance(x); const [, , w, wk, wv, l, lk, lv] = o as any[]; S.note(win ? w : l, win ? 'good' : 'bad'); this.op([win ? wk : lk, win ? wv : lv, win ? w : l], c); break; }
      case 'taskHint': S.emit('hint', { kind: x }); break;
    }
  }
  inspector() {
    const S = this.S; const g: Group = S.spawnGroup('mystery', 1, 'dine')!; if (!g) return; g.type = 'inspector'; g.name = 'Health inspector'; g.hue = '#5c6b5e'; g.state = 'eating'; S.inspector = g; const m = g.members[0]; m.carry = { type: 'clipboard' }; S.sam.say('inspector'); const spots: [number, number, () => number][] = [[4, 14.9, () => 100 - S.tables.filter(t => t.dirty).length * 9 - S.spills.length * 8], [8, 8.2, () => 100 - S.grime * .7 - (S.trash > 60 ? 18 : 0)], [6.2, 2.4, () => S.fridge ? 25 : 100], [10.4, 2.8, () => 100 - Math.max(0, S.dirtyPlates - 6) * 2.4], [19.6, 8.2, () => 100 - S.bath[0]], [22.6, 8.2, () => 100 - S.bath[1]]];
    const sc: number[] = []; let i = -1; const nxt = () => { if (S.over || g.state === 'leaving' || !S.groups.includes(g)) return; if (m.path.length) { S.at(.5, nxt); return; } if (i >= 0 && sc.length <= i) { sc.push(clamp(spots[i][2]())); S.emit('sfx', { s: 'pen', x: m.x, z: m.z }); } i++; if (i < spots.length) { S.goto(m, spots[i][0], spots[i][1]); S.at(5, nxt); } else { const v = Math.round(clamp(sc.reduce((a, b) => a + b, 0) / sc.length + S.inspMood)); S.stats.inspector = v; S.emit('inspectorDone', { score: v }); const ok = v >= 70; S.sam.adj(v >= 90 ? 12 : ok ? 6 : -14, `Health inspection: ${v} out of 100`, 'inspector'); if (!ok) { S.cash(-150); S.rating = clamp(S.rating - .12, 1, 5); S.sam.mem.push({ t: S.min, cat: 'inspector', text: `Failed a health inspection with ${v}`, d: -14 }); } else S.rating = clamp(S.rating + .05, 1, 5); S.setState(g, 'leaving'); S.goto(m, 30, 25.8); } };
    S.at(.6, nxt); g.members[0].speed = 1.7;
  }
}
const x_n = (n: any) => typeof n === 'number' ? n : 1; const k2 = (k: string) => (ING_KEYS as string[]).includes(k) ? k as (typeof ING_KEYS)[number] : 'cheese';
