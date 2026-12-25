import { Rng, clamp } from './rng';
import { Grid } from './path';
import { makeStations, makeTables, QUEUE, REG_Q, PICK_Q, SPAWNS, OVEN_Z, OVEN_ORDER, W, D } from './layout';
import { INGREDIENTS, ING_KEYS, SIDES, SIZES, DRINK_PRICE, type Ingredient } from '../data/menu';
import { GUESTS, REGULARS, REVIEW_TEXT, REVIEW_ISSUE } from '../data/customers';
import { EMP, EMPLOYEES } from '../data/employees';
import type { Agent, Fin, GameEvt, Group, GState, Incident, Item, Order, OrderKind, Oven, Pie, SimConfig, Staff, Station, Table, Task, CrewState, Parts, Art } from './types';
import { newPie, piePrice, finalScore } from './pizza';
import { scanTasks, stepStaff, runJob, startJob, cancelJob } from './staff';
import { SamBrain } from './sam';
import { Director } from './director';

export const MIN = .9;            // game minutes per simulated second
export const DT = 1 / 20;
export interface Phone { id: number; t: number; limit: number; big: boolean }
export interface Spill { id: number; x: number; z: number; size: number }
export interface Buff { v: number; until: number }
export interface Craft { mode: 'make' | 'slice'; item: Item; done: boolean }

export class Sim {
  cfg: SimConfig; r: Rng; t = 0; min: number; grid: Grid; tables: Table[]; stations: Station[]; st: Record<string, Station> = {}; ovens: Oven[] = [];
  staff: Staff[] = []; mgr!: Staff; groups: Group[] = []; orders: Order[] = []; items: Item[] = []; tasks: Task[] = []; claims = new Map<string, Staff>(); born = new Map<string, number>();
  line: Record<Ingredient, number>; back: Record<Ingredient, number>; plates = 40; dirtyPlates = 0; spills: Spill[] = []; bath = [0, 0]; bathLock = 0; trash = 0; grime = 0; phones: Phone[] = [];
  fin: Fin = { rev: 0, food: 0, labor: 0, rent: 0, util: 0, repairs: 0, refunds: 0, discounts: 0, waste: 0, commission: 0, marketing: 0, tips: 0, other: 0 };
  cashDelta = 0; buffs: Record<string, Buff> = {}; evts: GameEvt[] = []; incidents: Incident[] = []; sam: SamBrain; dir: Director; rating: number; reviews: { stars: number; text: string; who: string; min: number }[] = [];
  open = false; closed = false; over = false; phase = 'prep'; queue: number[] = []; mgrQueue: string[] = []; craft: Craft | null = null; handsOn = false; joy = { x: 0, z: 0 };
  stats = { served: 0, walkouts: 0, pies: 0, pieSum: 0, handPies: 0, best: 0, burned: 0, remade: 0, orders: 0, late: 0, cleanSum: 0, cleanN: 0, inspections: 0, inspPassed: 0, inspector: null as number | null, cateringDone: 0, samLow: 100, events: 0, phonesMissed: 0, resolved: 0, idle: 0, busyT: 0, deliveries: 0, marcusPies: 0, readyReturn: 0, rushOK: false, waitSum: 0, waitN: 0 };
  power = 0; powerOut = 0; smoke = 0; smokeOn = 0; fire: { st: string; t: number } | null = null; fridge = 0; weather: string; nid = 1; scan = 0; special = 0; revHist: number[] = []; sample = 0; aid = 1; log: { t: number; text: string }[] = []; staffPause = 0; forceClose = 0;
  regLove: Record<string, number> = {}; cateringOrder: Order | null = null; inspector: Group | null = null; inspMood = 0; timers: { t: number; f: () => void; tag?: string }[] = [];

  constructor(cfg: SimConfig) {
    this.cfg = cfg; this.r = new Rng(cfg.seed); const R = cfg.rules; this.min = R.startHour * 60; this.rating = cfg.rating; this.weather = cfg.weather;
    this.tables = makeTables(cfg.upgrades); this.grid = new Grid(this.tables); this.stations = makeStations(cfg.upgrades); for (const s of this.stations) this.st[s.id] = s;
    const no = Math.min(4, 2 + (cfg.upgrades.oven || 0) + R.extraOvens);
    for (let i = 0; i < 4; i++) { const on = OVEN_ORDER.indexOf(i) < no; this.st['oven' + i].on = on; this.ovens.push({ i, slots: on ? [null, null, null] : [], broken: false, heat: 1, z: OVEN_Z(i), pausedUntil: 0 }); }
    if (cfg.brokenOven !== undefined && cfg.brokenOven >= 0) { this.ovens[cfg.brokenOven].broken = true; }
    this.line = {} as any; this.back = {} as any; for (const k of ING_KEYS) { const cap = this.cap(k), have = Math.max(0, Math.round((cfg.stock[k] ?? 0) * R.stockMul)); this.line[k] = Math.min(cap, have); this.back[k] = have - this.line[k]; }
    this.grime = 100 - cfg.clean + R.dirty * 35; this.bath = [100 - cfg.bath + R.dirty * 30, (100 - cfg.bath) * .8 + R.dirty * 35]; if (R.dirty) { for (let i = 0; i < 4; i++) this.spill(this.r.range(2, 19), this.r.range(11.5, 18), 1); this.trash = 55; this.tables[1].dirty = 3; this.tables[4].dirty = 4; this.tables[6].dirty = 4; }
    const crew: CrewState[] = R.solo ? [] : [...cfg.crew]; for (let i = 0; i < R.extraCrew; i++) { const d = EMPLOYEES.find(e => !crew.some(c => c.id === e.id) && (i % 2 ? e.role === 'pizza' : true)); if (d) crew.push(crewFrom(d.id)); }
    const out = new Set<string>(); for (let i = 0; i < R.missing && crew.length > 3; i++) out.add(this.r.pick(crew.filter(c => !out.has(c.id))).id);
    crew.filter(c => !out.has(c.id)).forEach((c, i) => { const late = this.r.chance((100 - c.rel) / 100 * .7) && !R.solo ? this.r.range(12, 55) : 0; const a = this.addStaff(c, late); a.x = 14 + (i % 4) * 1.1; a.z = 14.7 + (i % 2) * .4; });
    this.mgr = this.mkStaff({ ...crewFrom('dev'), id: 'manager', role: 'float', spd: 84, acc: 88, cook: 82 + cfg.skill, svc: 86, cln: 84, sta: 100, wage: 0 }, 'You'); this.mgr.kind = 'mgr'; this.mgr.here = true; this.mgr.x = 12; this.mgr.z = 15;
    this.sam = new SamBrain(this); this.dir = new Director(this);
    this.fin.rent = 95; this.fin.util = 38 + (cfg.upgrades.oven || 0) * 8; this.fin.marketing = cfg.marketing;
    if (cfg.catering || R.catering) { const n = R.catering || cfg.catering!.pies; this.timers.push({ t: 12, f: () => this.makeCatering(n, R.catering ? (R.endHour - .5) : cfg.catering!.hour, cfg.catering?.name ?? 'The Moretti wedding', cfg.catering?.pay ?? n * 17) }); }
    if (R.inspector) this.at((R.inspector - R.startHour) * 60 / MIN, () => this.dir.op(['inspector'], {}));
    if (R.family) for (let i = 0; i < R.family; i++) this.at(120 + i * 75, () => this.spawnGroup('samfamily'));
    for (const v of cfg.reservations) this.at(Math.max(4, (v.hour - R.startHour) * 60 / MIN), () => { const g = this.spawnGroup(v.type, v.size); if (g) { g.reservation = true; g.name = v.name + ' (reservation)'; g.patience = 100; } });
  }
  // ---- helpers
  at(s: number, f: () => void, tag?: string) { this.timers.push({ t: this.t + s, f, tag }); }
  emit(type: string, d: Record<string, any> = {}) { this.evts.push({ type, ...d }); if (this.evts.length > 400) this.evts.splice(0, 200); }
  note(text: string, tone = 'info', x?: number, z?: number) { this.log.push({ t: this.min, text }); if (this.log.length > 80) this.log.shift(); this.emit('note', { text, tone, x, z }); }
  buff(k: string, d = 1) { const b = this.buffs[k]; return b && b.until > this.t ? b.v : d; }
  hasBuff(k: string) { return !!this.buffs[k] && this.buffs[k].until > this.t; }
  up(k: string) { return this.cfg.upgrades[k] || 0; }
  cap(k: Ingredient) { return Math.round(INGREDIENTS[k].line * (1 + .35 * (this.cfg.upgrades.storage || 0))); }
  cash(n: number, cat: keyof Fin = 'other') { this.cashDelta += n; if (n < 0 && cat !== 'rev') this.fin[cat] += -n; else if (n > 0) { if (cat === 'other') this.fin.other -= n; else this.fin[cat] += n; } this.emit('cash', { n }); }
  get net() { const f = this.fin; return f.rev + f.tips * 0 - f.food - f.labor - f.rent - f.util - f.repairs - f.refunds - f.discounts - f.waste - f.commission - f.marketing - f.other; }
  get clean() { const act = this.tables.filter(t => t.active); const d = act.filter(t => t.dirty > 0 && !t.group).length; return clamp(100 - this.grime * .5 - this.spills.length * 5 - d * 3.5 - Math.max(0, this.trash - 60) * .3 - (Math.max(0, this.bath[0] - 40) + Math.max(0, this.bath[1] - 40)) * .12); }
  get hour() { return this.min / 60; }
  get laborPct() { return this.fin.rev > 80 ? this.fin.labor / this.fin.rev * 100 : 0; }
  mk(kind: Agent['kind'], x: number, z: number): Agent { return { id: this.aid++, kind, x, z, rot: 0, path: [], speed: 2, moving: false, anim: 'idle', animT: 0, carry: null, seat: null, stuck: 0, ghost: 0, hidden: false, lx: x, lz: z, vx: 0, vz: 0, look: 0, face: 'ok', goal: null, job: null, emote: '', emoteT: 0 }; }
  mkStaff(c: CrewState, name?: string): Staff { return { ...this.mk('staff', 12, 20), emp: c, name: name ?? EMP[c.id].name, here: false, arriveAt: 0, leaving: false, tired: 0, stress: clamp(40 - c.morale * .3), breakUntil: 0, onBreak: false, phoneUntil: 0, slow: 1, slowUntil: 0, idleT: 0, paid: 0, done: {}, hustle: 0, praised: -99, temp: false }; }
  addStaff(c: CrewState, late: number, temp = false) { const a = this.mkStaff(c); a.temp = temp; a.arriveAt = this.t + late; a.here = !late; if (late) { const s = this.r.pick(SPAWNS); a.x = s[0]; a.z = s[1]; a.hidden = true; } this.staff.push(a); return a; }
  spill(x: number, z: number, size = 1) { const [px, pz] = this.grid.near(x, z); if (this.spills.length < 12) { this.spills.push({ id: this.nid++, x: px, z: pz, size }); this.emit('sfx', { s: 'splat', x, z }); } }
  goto(a: Agent, x: number, z: number) { if (a.goal && Math.abs(a.goal[0] - x) < .05 && Math.abs(a.goal[1] - z) < .05 && a.path.length) return; a.seat = null; const p = this.grid.find(a.x, a.z, x, z); a.goal = [x, z]; a.path = p ?? []; a.stuck = 0; a.moving = a.path.length > 0; }
  atGoal(a: Agent) { return !a.path.length; }

  // ---- movement: follow waypoints, slide around people, recover if wedged
  move(a: Agent, dt: number) {
    a.animT += dt; if (a.emoteT > 0 && (a.emoteT -= dt) <= 0) a.emote = '';
    if (!a.path.length) { a.moving = false; return; }
    let [tx, tz] = a.path[0], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz); const last = a.path.length === 1; let sp = a.speed * dt;
    if (d < (last ? .06 : .22) || d <= sp) { if (last) { a.x = tx; a.z = tz; } a.path.shift(); if (!a.path.length) { a.moving = false; return; } [tx, tz] = a.path[0]; dx = tx - a.x; dz = tz - a.z; d = Math.hypot(dx, dz) || 1; }
    let ux = dx / d, uz = dz / d, sx = 0, sz = 0; a.moving = true;
    if (a.ghost <= 0) for (const o of this.walkers) { if (o === a || o.hidden || o.seat) continue; const ex = a.x - o.x, ez = a.z - o.z, q = ex * ex + ez * ez; if (q > .36 || q < 1e-5) continue; const l = Math.sqrt(q), f = (.6 - l) / .6; if (ex * ux + ez * uz > .1 * l && o.moving) continue; sx += ex / l * f + uz * f * .9; sz += ez / l * f - ux * f * .9; }
    else a.ghost -= dt;
    let nx = a.x + (ux + sx * .9) * sp, nz = a.z + (uz + sz * .9) * sp;
    if (!this.grid.ok(nx, nz) && this.grid.ok(a.x, a.z)) { nx = a.x + ux * sp; nz = a.z + uz * sp; }
    a.x = nx; a.z = nz; const want = Math.atan2(ux, uz); let dr = want - a.rot; while (dr > Math.PI) dr -= 6.28318; while (dr < -Math.PI) dr += 6.28318; a.rot += dr * Math.min(1, dt * 10);
    a.stuck += dt; if (a.stuck > .8) { const prog = Math.hypot(a.x - a.lx, a.z - a.lz); a.lx = a.x; a.lz = a.z; a.stuck = 0; if (prog < a.speed * .16) { a.ghost = 2.2; const g = a.goal; if (g) { const p = this.grid.find(a.x, a.z, g[0], g[1]); if (p) a.path = p; else { const n = this.grid.near(a.x, a.z); a.x = n[0]; a.z = n[1]; } } } }
  }
  walkers: Agent[] = [];

  // ---- orders
  makeOrder(kind: OrderKind, o: { group?: Group; name?: string; pies?: number; simple?: boolean; complex?: number; fav?: string; picky?: number; size?: number; spend?: number } = {}): Order {
    const r = this.r, sz = o.size ?? 2; const n = o.pies ?? (sz <= 1 ? 1 : sz <= 3 ? 1 : sz <= 4 ? (r.chance(.4) ? 2 : 1) : 2);
    const ord: Order = { id: this.nid++, kind, items: [], group: o.group, name: o.name ?? '', t0: this.t, due: 0, pri: 0, rushed: false, drinks: kind === 'dine' ? sz : kind === 'catering' || kind === 'sam' ? 0 : r.chance(.45) ? 2 : 0, drinksDone: false, ranch: false, state: 'open', total: 0, paid: false, doneAt: 0 };
    const special = this.special > this.t; const simple = o.simple || this.hasBuff('simple');
    for (let i = 0; i < n; i++) { const p = newPie(r, { simple: simple || kind === 'catering', complex: (o.complex ?? 0) > i, fav: i === 0 ? o.fav : undefined, special, picky: o.picky, size: sz === 1 ? 'S' : sz >= 4 && r.chance(.6) ? 'L' : undefined }); this.addItem(ord, 'pizza', p); }
    if (kind !== 'catering' && kind !== 'sam') { const sides = r.chance(.34 * (o.spend ?? 1)) ? 1 + (sz > 3 && r.chance(.4) ? 1 : 0) : 0; for (let i = 0; i < sides; i++) this.addItem(ord, r.weighted(['salad', 'fries', 'pasta'] as const, k => ({ salad: 4, fries: 5, pasta: 3 })[k])); }
    ord.ranch = ord.items.some(i => i.pie?.ranch); const pm = this.cfg.priceMul * this.buff('price');
    ord.total = (ord.items.reduce((s, i) => s + i.price, 0) + ord.drinks * (DRINK_PRICE + (this.up('espresso') ? 1.25 : 0))) * pm; if (this.buff('price') < 1) this.fin.discounts += 0;
    const p = ord.items.filter(i => i.kind === 'pizza').length; ord.due = this.t + (118 + p * 22 + (kind === 'dine' ? 0 : 20)) * this.cfg.rules.patience;
    this.orders.push(ord); this.stats.orders++; this.emit('ticket', { order: ord }); return ord;
  }
  addItem(o: Order, kind: Item['kind'], pie?: Pie) { const it: Item = { id: this.nid++, order: o, kind, pie, state: 'wait', temp: 1, score: 0, by: '', x: 0, z: 0, remade: 0, price: pie ? piePrice(pie) : SIDES[kind as 'salad'].price }; o.items.push(it); this.items.push(it); return it; }
  sendPickup(o: Order, kind: 'pickup' | 'driver', wait: number) { this.at(wait, () => { if (o.state === 'void' || o.state === 'done') return; const g = this.spawnGroup('regular', 1, kind, o); if (g) o.group = g; else this.sendPickup(o, kind, 6); }); }
  makeCatering(n: number, hour: number, name: string, pay: number) { const o = this.makeOrder('catering', { pies: n, name }); o.due = (hour * 60 - this.min) / MIN + this.t; o.total = pay; this.cateringOrder = o; this.note(`Catering: ${n} pies for ${name}`, 'warn'); }
  complete(o: Order) {
    if (o.state === 'done' || o.state === 'void') return; o.state = 'done'; o.doneAt = this.t; if (this.t > o.due) this.stats.late++;
    if (!o.paid && o.kind !== 'sam') { o.paid = true; this.sale(o.total, o); }
    if (o.kind === 'third' ) { const c = o.total * .22; this.fin.commission += c; this.cashDelta -= c; }
    this.emit('done', { order: o });
  }
  sale(n: number, o?: Order) { this.fin.rev += n; this.cashDelta += n; this.emit('sale', { n, order: o }); }
  voidOrder(o: Order, waste = true) { if (o.state === 'done' || o.state === 'void') return; o.state = 'void'; for (const i of o.items) { if (i.oven !== undefined) this.ovens[i.oven].slots[i.slot!] = null; if (waste && !['wait', 'claimed'].includes(i.state)) this.wasteItem(i); i.state = 'void'; } this.emit('void', { order: o }); }
  wasteItem(i: Item) { const c = i.kind === 'pizza' ? 5.5 * SIZES[i.pie!.size].mul : 2; this.fin.waste += c; this.trash += 6; }
  resetItem(i: Item) { this.wasteItem(i); if (i.oven !== undefined) { this.ovens[i.oven].slots[i.slot!] = null; i.oven = undefined; } i.state = 'wait'; i.temp = 1; i.remade++; this.stats.remade++; if (i.pie) { i.pie.bake = 0; i.pie.score = 0; i.pie.hand = false; i.pie.wrong = false; i.pie.art = { seed: this.r.int(1, 1e9), spread: 1 }; } }
  use(k: Ingredient, n: number) { this.line[k] = Math.max(0, this.line[k] - n); this.fin.food += INGREDIENTS[k].cost * n * this.cfg.supplierCost; }
  pieNeeds(p: Pie): [Ingredient, number][] { const m = SIZES[p.size].mul; const n: [Ingredient, number][] = [['dough', 1], ['sauce', p.sauce === 'light' ? .6 * m : p.sauce === 'extra' ? 1.4 * m : m], ['cheese', (p.cheese === 'extra' ? 1.5 : 1) * m]]; const s = new Map<Ingredient, number>(); for (const t of p.left) s.set(t, (s.get(t) ?? 0) + .5 * m); for (const t of p.right) s.set(t, (s.get(t) ?? 0) + .5 * m); return [...n, ...s]; }
  lacks(p: Pie): Ingredient | null { for (const [k, n] of this.pieNeeds(p)) if (this.line[k] < Math.min(n, 1) * .5) return k; return null; }
  gone(k: Ingredient) { return this.line[k] < .5 && this.back[k] < 1; }
  passed(i: Item) { finishPie(this, i); }

  // ---- guests
  spawnGroup(type: string, size?: number, kind: Group['kind'] = 'dine', order?: Order): Group | null {
    const g0 = GUESTS[type] ?? GUESTS.regular, r = this.r; if (this.groups.length > 34) return null; const n = kind === 'dine' ? size ?? r.int(g0.size[0], g0.size[1]) : 1; const sp = r.pick(SPAWNS);
    const g: Group = { id: this.nid++, type, name: g0.name, size: n, members: [], state: 'arrive', patience: 100, mood: 68, table: null, order: order ?? null, t: 0, complaint: '', issues: [], kind, hue: r.pick(g0.hue), svc: 60, slot: -1, pieAvg: 0, waited: 0, stars: 0, asked: false };
    if (type === 'regular' && kind === 'dine' && r.chance(.75)) { const free = REGULARS.filter(x => !this.regLove[x.id]); if (free.length) { const p = r.pick(free); g.regular = p.id; g.name = p.name; this.regLove[p.id] = 1; g.mood += Math.min(12, (this.cfg.regulars[p.id]?.love ?? 0) * .1); } }
    if (kind === 'driver') g.name = 'Delivery driver'; if (kind === 'pickup') g.name = 'Pickup'; if (kind === 'takeout') g.name = 'Walk-in takeout';
    for (let i = 0; i < n; i++) { const a = this.mk('guest', sp[0] + r.range(-.8, .8), sp[1] + r.range(-.2, .4)); a.speed = r.range(1.75, 2.15) * (kind === 'driver' ? 1.25 : 1); g.members.push(a); }
    this.groups.push(g); return g;
  }
  setState(g: Group, s: GState) { g.state = s; g.t = 0; }
  freeTable(size: number): Table | null { let b: Table | null = null; for (const t of this.tables) { if (!t.active || t.group || t.dirty || t.cap < size) continue; if (t.patio && this.weather === 'rain') continue; if (!b || t.cap < b.cap || (t.cap === b.cap && b.patio && !t.patio)) b = t; } return b; }
  seatAt(g: Group, t: Table) { t.group = g; g.table = t; }
  leave(g: Group, angry = false) {
    if (g.state === 'leaving' || g.state === 'gone') return; const t = g.table; if (t) { t.group = null; if (t.food.length || t.drinks || g.order) t.dirty = Math.max(t.dirty, 1 + g.size); for (const i of t.food) this.items.splice(this.items.indexOf(i), 1); t.food = []; t.drinks = 0; g.table = null; if (this.r.chance(.09 * GUESTS[g.type].mess)) this.spill(t.x + 1.1, t.z + .8); this.grime += .5 * GUESTS[g.type].mess; }
    if (angry) { this.stats.walkouts++; g.issues.push('walk'); g.mood = Math.min(g.mood, 14); if (g.order) this.voidOrder(g.order); for (const m of g.members) { m.emote = 'angry'; m.emoteT = 6; } this.emit('walkout', { g, x: g.members[0].x, z: g.members[0].z }); this.sam.react('wait', -3.6, `${g.name} gave up and walked out`, g.members[0]); }
    if (g.kind !== 'dine' && g.order && g.order.state !== 'done' && g.order.state !== 'void') this.voidOrder(g.order);
    this.setState(g, 'leaving'); const sp = this.r.pick(SPAWNS); g.members.forEach((m, i) => { this.goto(m, sp[0], sp[1] + (i % 2) * .4); m.anim = 'idle'; });
    if (g.kind === 'dine' && g.type !== 'inspector') this.review(g);
  }
  review(g: Group) {
    const def = GUESTS[g.type]; let m = g.mood + this.up('decor') * 2.2 + (this.clean - 72) * .16 - (this.cfg.priceMul * this.buff('price') - 1) * 42; const s = clamp(Math.round(1 + (m - (def.expect - 62) * .45) / 22.5 + this.r.range(-.25, .25)), 1, 5); g.stars = s; this.stats.served += g.issues.includes('walk') ? 0 : 1;
    const w = def.review ?? 1; this.rating = clamp(this.rating + (s - this.rating) * .011 * w, 1, 5); if (g.regular) { const c = this.cfg.regulars; c[g.regular] ??= { visits: 0, love: 30 }; c[g.regular].visits++; c[g.regular].love = clamp(c[g.regular].love + (s - 3) * 7); }
    if (this.r.chance(w > 1 ? 1 : s <= 2 ? .6 : .4)) { const iss = g.issues.find(i => REVIEW_ISSUE[i]); const text = (s <= 3 && iss ? REVIEW_ISSUE[iss] + ' ' : '') + this.r.pick(REVIEW_TEXT[s]); this.reviews.push({ stars: s, text, who: g.name, min: this.min }); this.emit('review', { stars: s, text, who: g.name }); this.at(this.r.range(6, 20), () => s >= 5 ? this.sam.react('goodReview', 2, `Five stars from ${g.name}`) : s <= 2 ? this.sam.react('badReview', -2.5 * Math.min(2, w), `${s}-star review from ${g.name}`) : 0); }
  }
  groupStep(g: Group, dt: number) {
    g.t += dt; if (g.type === 'inspector' && g.state !== 'leaving' && g.state !== 'gone') return; const def = GUESTS[g.type] ?? GUESTS.regular, lead = g.members[0]; const calm = this.cfg.rules.patience * def.pat * (this.up('furniture') ? 1.15 : 1) * (this.powerOut > 0 ? 1.2 : 1) / this.buff('patience') * (g.reservation && g.state === 'queue' ? .85 : 1);
    const drain = (sec: number) => { g.patience -= dt * 100 / (sec * calm); g.waited += dt; if (this.smoke > 45) g.patience -= dt * .8; };
    const here = g.members.every(m => this.atGoal(m));
    switch (g.state) {
      case 'arrive': if (g.t < .1) { if (g.kind === 'dine') { this.setState(g, 'queue'); g.slot = -1; } else if (g.kind === 'takeout') this.setState(g, 'register'); else this.setState(g, 'pickup'); g.slot = -1; } break;
      case 'queue': { this.slotWalk(g, QUEUE); if (lead.z < 24) { if (!g.asked) { g.asked = true; this.emit('door', { x: 12, z: 19 }); if (def.id === 'critic') this.sam.say('critic'); if (def.id === 'samfriend') this.sam.say('greetRegular'); } drain(96); } if (g.patience <= 0) this.leave(g, true); break; }
      case 'follow': { g.members.forEach((m, i) => { const s = g.table!.seats[i % g.table!.seats.length]; this.goto(m, s.x, s.z); }); if (here && g.t > .5) { this.setState(g, 'menu'); g.patience = Math.min(100, g.patience + 30); this.sit(g); } break; }
      case 'menu': this.sit(g); if (g.t > (g.type === 'business' ? 4 : 7)) this.setState(g, 'wantOrder'); break;
      case 'wantOrder': drain(74); if (g.patience <= 0) this.leave(g, true); break;
      case 'waitFood': drain(g.table?.drinks ? 172 : 138); if (g.patience < 45 && !g.complaint && g.t > 50 && this.r.chance(dt * .02)) { g.complaint = 'wait'; g.issues.push('wait'); this.emit('complaint', { g, x: lead.x, z: lead.z }); } if (g.patience <= 0) this.leave(g, true); break;
      case 'eating': if (g.t > 26 + g.size * 2) { this.setState(g, 'wantCheck'); g.patience = Math.min(100, g.patience + 25); } if (this.r.chance(dt * .006)) { const b = this.r.int(0, 1); this.bath[b] = Math.min(100, this.bath[b] + 7 * def.mess); if (this.bath[b] > 65) { g.mood -= 5; if (!g.issues.includes('bathroom')) g.issues.push('bathroom'); } } break;
      case 'wantCheck': drain(95); if (g.patience <= 0) { this.pay(g, .5); } break;
      case 'register': this.slotWalk(g, REG_Q); if (lead.z < 19) drain(82); if (g.patience <= 0) this.leave(g, true); break;
      case 'pickup': { this.slotWalk(g, PICK_Q); if (lead.z < 19) { if (!g.asked) { g.asked = true; this.emit('door', { x: 12, z: 19 }); } if (g.order!.state === 'open') { drain(g.kind === 'driver' ? 95 : 120); if (g.kind === 'driver' && g.patience < 45) this.sam.react('driverWait', -1.6, 'A delivery driver is stuck waiting', lead); } } if (g.order!.state === 'ready' && this.atGoal(lead)) { for (const i of g.order!.items) { i.state = 'served'; } lead.carry = { type: 'box', n: g.order!.items.length }; const q = g.order!.items.reduce((s, i) => s + i.score * (.7 + .3 * i.temp), 0) / g.order!.items.length; g.mood += (q - 70) * .5 + (g.patience - 50) * .2; if (g.order!.items.some(i => i.pie?.wrong)) { g.mood -= 20; this.sam.react('wrongOrder', -2, `Order ${g.order!.id % 100} went out wrong`); } if (g.order!.missing) { g.mood -= 10; this.note(`${g.order!.name || 'A customer'}: "Where are my drinks?"`, 'bad'); } this.complete(g.order!); this.quietReview(g); this.setState(g, 'leaving'); const sp = this.r.pick(SPAWNS); this.goto(lead, sp[0], sp[1]); } else if (g.patience <= 0) { if (g.order!.state !== 'done') this.voidOrder(g.order!); this.leave(g, true); this.quietReview(g); } break; }
      case 'leaving': if (here) { g.state = 'gone'; } break;
    }
    if (g.state === 'gone') { if (g.type === 'inspector') this.inspector = null; }
    lead.face = g.patience < 25 ? 'mad' : g.patience < 55 ? 'meh' : 'ok';
  }
  quietReview(g: Group) { const s = clamp(Math.round(1 + g.mood / 22.5), 1, 5); this.rating = clamp(this.rating + (s - this.rating) * .006, 1, 5); this.stats.served += g.issues.includes('walk') ? 0 : 1; }
  sit(g: Group) { g.members.forEach((m, i) => { const s = g.table!.seats[i % g.table!.seats.length]; if (!m.path.length) { m.x = s.x; m.z = s.z; m.seat = s; m.rot = s.rot; } }); }
  slotWalk(g: Group, slots: [number, number][]) {
    const same = this.groups.filter(o => o.state === g.state); const k = same.indexOf(g); if (g.slot !== k || g.t < .2) { g.slot = k; g.members.forEach((m, i) => { const s = slots[Math.min(slots.length - 1, k)] ?? slots[0]; const a = i * 2.4 + g.id, q = i ? .55 + .1 * i : 0; const over = Math.max(0, k - slots.length + 1); const [px, pz] = this.grid.near(s[0] + Math.cos(a) * q + over * .3, s[1] + Math.sin(a) * q); this.goto(m, px, pz); }); }
    const lead = g.members[0]; if (!lead.path.length) for (const m of g.members) if (!m.path.length) m.rot = Math.atan2((g.state === 'queue' ? 14.3 : 22) - m.x, (g.state === 'queue' ? 17.4 : 14.5) - m.z);
  }
  serve(o: Order) { // food hits the table
    const g = o.group!; let sum = 0, n = 0; for (const i of o.items) { i.state = 'served'; const temp = i.temp; let sc = i.score - Math.max(0, .75 - temp) * 45; sum += sc; n++; g.table!.food.push(i); if (temp < .45 && !g.issues.includes('cold')) { g.issues.push('cold'); } if (i.pie) { if (i.pie.wrong && !g.issues.includes('wrong')) { g.issues.push('wrong'); g.complaint = 'wrong'; this.sam.react('wrongOrder', -3, `Wrong toppings at table ${g.table!.i + 1}`, g.members[0]); } if (i.pie.bake > 1.3) g.issues.push('burnt'); if (i.pie.bake < .8) g.issues.push('raw'); if (i.score >= 92) g.issues.push('great'); } }
    const q = sum / n; g.pieAvg = q; const def = GUESTS[g.type]; g.mood += (q - def.expect) * .85 + (g.patience - 55) * .28; if (g.issues.includes('cold')) { g.mood -= 8; if (this.r.chance(.5)) g.complaint ||= 'cold'; } if (o.missing) g.mood -= 5; g.mood = clamp(g.mood, 0, 118); g.patience = Math.min(100, g.patience + 40); this.stats.waitSum += this.t - o.t0; this.stats.waitN++;
    for (const m of g.members) { m.emote = g.mood > 88 ? 'heart' : g.mood < 45 ? 'angry' : 'food'; m.emoteT = 4; } this.setState(g, 'eating'); o.state = 'out'; if (g.complaint) this.emit('complaint', { g, x: g.members[0].x, z: g.members[0].z });
  }
  pay(g: Group, speed = 1) { const o = g.order!; const def = GUESTS[g.type]; const tip = o.total * def.tip * clamp(g.mood / 80, 0, 1.4) * this.buff('tipbuff') * speed; this.fin.tips += tip; for (const s of this.staff) if (s.here && s.emp.role === 'server') s.emp.morale = clamp(s.emp.morale + tip * .02); if (o.state === 'void') { this.leave(g); return; } this.complete(o); this.emit('tip', { n: tip, x: g.members[0].x, z: g.members[0].z }); g.mood += speed < 1 ? -8 : 3; if (g.stars === 0 && this.bath[0] < 40 && this.clean > 85) g.mood += 3; this.leave(g); }

  // ---- the tick
  step(dt = DT) {
    if (this.over) return; this.t += dt; this.min += dt * MIN; const R = this.cfg.rules, r = this.r;
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].t <= this.t) { const f = this.timers[i].f; this.timers.splice(i, 1); f(); }
    const h = this.hour, ph = !this.open && !this.closed ? 'prep' : this.closed ? 'closing' : h < 14 ? 'lunch' : h < 17 ? 'afternoon' : h < 21 ? 'dinner' : 'late';
    if (ph !== this.phase) { const was = this.phase; this.phase = ph; this.emit('phase', { phase: ph, was }); if (was === 'dinner' && this.stats.walkouts <= 4) { this.stats.rushOK = true; this.sam.react('rushDone', 7, 'You got through the dinner rush'); } }
    if (!this.open && !this.closed && h >= Math.min(11, R.startHour + .25) && (h >= 11 || R.startHour + .25 <= h)) { this.open = true; this.emit('open'); }
    if (this.open && h >= R.endHour && !R.endless) { this.open = false; this.closed = true; this.forceClose = this.t + 110; this.emit('closing'); this.phones = []; for (const g of this.groups) if (g.state === 'queue' && g.members[0].z > 19) this.leave(g); }
    if (this.closed && ((!this.groups.some(g => !['leaving', 'gone'].includes(g.state)) && this.tables.every(t => !t.dirty) && !this.dirtyPlates && this.t > this.forceClose - 80) || this.t > this.forceClose)) { this.finish(); return; }
    // world decay and hazards
    this.grime = Math.min(100, this.grime + dt * .012 * (1 + this.groups.length * .12)); const temp = 1;
    for (const k in this.buffs) if (this.buffs[k].until <= this.t) delete this.buffs[k];
    if (this.powerOut > 0) { this.powerOut -= dt; if (this.powerOut <= 0) { this.emit('power', { on: true }); this.note('The lights are back', 'good'); } }
    if (this.fridge) { this.fridge += dt; if (r.chance(dt * (this.up('fridge') ? .1 : .22) * (this.buff('fridgeslow')))) { const k = r.pick(['cheese', 'pepperoni', 'sausage', 'greens', 'pasta', 'mushroom', 'dough'] as Ingredient[]); if (this.back[k] >= 1) { this.back[k]--; this.fin.waste += INGREDIENTS[k].cost; } } }
    if (this.fire) { this.fire.t += dt; this.smoke = Math.min(100, this.smoke + dt * 6); if (this.fire.t > 45) { this.note('The fire burned itself out. So did the fryer.', 'bad'); this.st[this.fire.st].broken = true; this.fire = null; this.cash(-90, 'repairs'); this.sam.react('smoke', -10, 'A fire burned until it got bored'); } }
    if (this.smokeOn > 0) { this.smokeOn -= dt; this.smoke = Math.min(100, this.smoke + dt * 7); } this.smoke = Math.max(0, this.smoke - dt * (this.up('vent') ? 5 : 1.8)); if (this.smoke > 45) this.sam.react('smoke', -2, 'The kitchen is full of smoke');
    this.bake(dt);
    for (const it of this.items) if (['pass', 'shelf', 'carried', 'baked', 'inspect'].includes(it.state)) it.temp = Math.max(0, it.temp - dt * (it.state === 'pass' ? .0075 : .0105) * temp);
    for (const s of this.stations) if (s.downUntil && s.downUntil < this.t) { s.downUntil = 0; s.broken = false; this.note(`${label(s)} is working again`, 'good'); }
    for (let i = this.phones.length - 1; i >= 0; i--) { const p = this.phones[i]; p.t += dt; if (p.t > p.limit * .55) this.sam.react('phone', -1.2, 'The phone is ringing off the hook'); if (p.t > p.limit) { this.phones.splice(i, 1); this.stats.phonesMissed++; this.note('Missed a phone order', 'bad'); this.rating = Math.max(1, this.rating - .004); } }
    if (this.up('mixer') && r.chance(dt * .07) && this.line.dough < this.cap('dough')) this.line.dough++;
    // people
    this.walkers = [this.mgr, this.sam.a, ...this.staff.filter(s => s.here || !s.hidden), ...this.groups.flatMap(g => g.members)];
    this.scan -= dt; if (this.scan <= 0) { this.scan = .25; this.tasks = scanTasks(this); }
    for (const g of this.groups) this.groupStep(g, dt); if (this.groups.some(g => g.state === 'gone')) this.groups = this.groups.filter(g => g.state !== 'gone');
    for (const s of this.staff) stepStaff(this, s, dt); this.mgrStep(dt); this.sam.step(dt); this.dir.step(dt);
    for (const a of this.walkers) this.move(a, dt);
    this.items = this.items.filter(i => i.state !== 'void' && !(i.state === 'served' && !i.order.group?.table)); if (this.orders.length > 60) this.orders = this.orders.filter(o => !['done', 'void'].includes(o.state) || this.t - o.doneAt < 60);
    this.sample += dt; if (this.sample > 15) { this.sample = 0; this.revHist.push(this.fin.rev); this.stats.cleanSum += this.clean; this.stats.cleanN++; }
    this.stats.samLow = Math.min(this.stats.samLow, this.sam.patience);
  }
  bake(dt: number) {
    for (const o of this.ovens) for (const it of o.slots) { if (!it || it.state !== 'oven') continue; const p = it.pie!; const sp = o.broken || o.pausedUntil > this.t || this.powerOut > 0 ? .12 : (1 + this.up('ovenfast') * .14) * this.buff('bake'); const was = p.bake; p.bake = Math.min(2.2, p.bake + dt / (25 * SIZES[p.size].bake) * sp); const T = p.well ? 1.17 : 1;
      if (was < T - .06 && p.bake >= T - .06) this.emit('ovenDing', { item: it, x: 1, z: o.z }); if (was < T + .3 && p.bake >= T + .3) { this.emit('burning', { item: it, x: 1, z: o.z }); } if (was < T + .62 && p.bake >= T + .62) { this.smokeOn = Math.max(this.smokeOn, 9); this.stats.burned++; this.sam.react('burned', -5, `A ${pn(p.name)} burned in the oven`, { x: 2.2, z: o.z }); } }
  }
  // ---- the player
  mgrStep(dt: number) {
    const m = this.mgr; m.speed = 3.15 * this.buff('mgr'); if (this.hasBuff('busy')) { m.anim = 'talk'; m.path = []; return; }
    if (this.joy.x || this.joy.z) { if (m.job && !this.craft) cancelJob(this, m); if (!m.job) { this.mgrQueue = []; m.path = []; const l = Math.hypot(this.joy.x, this.joy.z), k = Math.min(1, l) * m.speed * dt / l; const nx = m.x + this.joy.x * k, nz = m.z + this.joy.z * k; if (this.grid.ok(nx, m.z)) m.x = nx; if (this.grid.ok(m.x, nz)) m.z = nz; m.rot = Math.atan2(this.joy.x, this.joy.z); m.moving = true; m.anim = 'idle'; m.animT += dt; return; } }
    if (m.job) { runJob(this, m, dt); return; } m.anim = 'idle';
    while (this.mgrQueue.length) { const k = this.mgrQueue.shift()!; const t = this.tasks.find(t => t.key === k); if (t && !this.claims.has(k)) { startJob(this, m, t); return; } }
  }
  playerTask(key: string) { // the player always outranks the crew: taking a task bumps whoever was only walking to it
    const t = this.tasks.find(t => t.key === key); if (!t) return false; const c = this.claims.get(key); if (c === this.mgr) return false; if (c) { if (c.job && c.job.t < 6 && c.moving && !c.carry) cancelJob(this, c); else { this.emit('toast', { text: `${c.name} is already on it` }); return false; } }
    if (this.mgrQueue.includes(key)) { this.mgrQueue.splice(this.mgrQueue.indexOf(key), 1); return true; }
    if (this.mgr.job) { if (this.mgrQueue.length < 4) this.mgrQueue.push(key); } else startJob(this, this.mgr, t); return true;
  }
  playerWalk(x: number, z: number) { if (this.craft || this.hasBuff('busy')) return; if (this.mgr.job) cancelJob(this, this.mgr); this.mgrQueue = []; const [a, b] = this.grid.near(x, z); this.goto(this.mgr, a, b); }
  craftDone(parts: Partial<Parts>, art?: Partial<Art>, wrong = false) { const c = this.craft; if (!c) return; const p = c.item.pie!; Object.assign(p.parts, parts); if (art) Object.assign(p.art, art); if (c.mode === 'make') { p.hand = true; p.wrong = wrong; } c.done = true; this.craft = null; }
  assign(id: string, role: CrewState['role']) { const s = this.staff.find(s => s.emp.id === id); if (s) { s.emp.role = role; if (s.job && !s.carry) cancelJob(this, s); this.note(`${s.name} moved to ${role}`, 'info'); } }
  crewAct(id: string, act: string) {
    const s = this.staff.find(s => s.emp.id === id); if (!s || !s.here) return; const say = (e: string) => { s.emote = e; s.emoteT = 3; };
    if (act === 'break') { s.breakUntil = this.t + 38; if (s.job && !s.carry) cancelJob(this, s); this.note(`${s.name} is taking ten`, 'info'); }
    if (act === 'recall') { s.breakUntil = 0; s.phoneUntil = 0; s.emp.morale = clamp(s.emp.morale - 3); }
    if (act === 'praise') { if (this.t - s.praised > 90) { s.emp.morale = clamp(s.emp.morale + 7); s.stress = clamp(s.stress - 10); say('heart'); s.praised = this.t; } else { say('dots'); this.emit('toast', { text: `${s.name} has heard that one already` }); } }
    if (act === 'hustle') { s.hustle = this.t + 45; s.stress = clamp(s.stress + 14); s.emp.morale = clamp(s.emp.morale - 4); say('sweat'); }
    if (act === 'home') { s.leaving = true; if (s.job && !s.carry) cancelJob(this, s); this.note(`${s.name} is heading home`, 'info'); }
  }
  courier(k: Ingredient) { const n = Math.ceil(INGREDIENTS[k].line * .8), p = Math.round(n * INGREDIENTS[k].cost * 1.6 + 8); this.cash(-p); this.note(`Courier: ${n} ${INGREDIENTS[k].name.toLowerCase()} on the way ($${p})`, 'info'); this.at(20, () => { this.back[k] += n; this.note(`${INGREDIENTS[k].name} arrived`, 'good'); }); return p; }
  rush(id: number) { const o = this.orders.find(o => o.id === id); if (!o || o.rushed) return; o.rushed = true; o.pri += 30; for (const s of this.staff) if (s.here && ['pizza', 'line'].includes(s.emp.role)) s.stress = clamp(s.stress + 2.5); }
  bump(id: number, d: number) { const o = this.orders.find(o => o.id === id); if (o) o.pri += d * 12; }
  cancelOrder(id: number) { const o = this.orders.find(o => o.id === id); if (!o || ['done', 'void'].includes(o.state)) return; const g = o.group; this.voidOrder(o); if (g) { if (g.kind === 'dine' && g.table) { g.mood = 25; this.leave(g); } else { this.leave(g, false); } } this.sam.react('refund', -2, 'You cancelled an order'); }
  finish() { if (this.over) return; this.over = true; if (this.cateringOrder && this.cateringOrder.state === 'open') { this.sam.react('wrongOrder', -12, 'The catering order never went out'); this.rating = Math.max(1, this.rating - .15); } this.emit('over'); }
}
export const pn = (n: string) => n.replace(/^The /, '');
export const label = (s: Station) => ({ oven: 'The oven', fryer: 'The fryer', dish: 'The dish pit', dough: 'The dough bench' } as Record<string, string>)[s.kind] ?? s.id;
export function crewFrom(id: string): CrewState { const e = EMP[id]; return { id, role: e.role, wage: e.wage, spd: e.spd, acc: e.acc, cook: e.cook, svc: e.svc, cln: e.cln, rel: e.rel, sta: e.sta, loy: e.loy, morale: 70, xp: 0, level: 1, bonds: { ...(e.friend ? { [e.friend]: 40 } : {}), ...(e.rival ? { [e.rival]: -35 } : {}) }, daysOff: 0, pies: 0, shifts: 0 }; }
export function finishPie(S: Sim, i: Item) {
  const p = i.pie!; i.score = finalScore(p, S.cfg.supplierQ); S.stats.pies++; S.stats.pieSum += i.score; S.stats.best = Math.max(S.stats.best, i.score); if (p.hand) S.stats.handPies++;
  const at = { x: 6, z: 9 }; if (p.bake > 1.42) S.sam.react('burned', -4, `Served a burnt ${pn(p.name)}`, at); else if (p.bake < .78) S.sam.react('undercooked', -4, `A ${pn(p.name)} came out raw`, at); else if (p.parts.dist < 48 || p.parts.sauce < 42) S.sam.react('uneven', -2.5, `Uneven toppings on a ${pn(p.name)}`, at); else if (i.score >= 93) S.sam.react('perfect', p.hand ? 3.5 : 2, `A ${i.score}-point ${pn(p.name)}`, at);
  S.emit('pie', { item: i, score: i.score });
}
