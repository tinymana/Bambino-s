import type { Topping, Size, Ingredient } from '../data/menu';
import type { Role } from '../data/employees';
export interface Rules {
  traffic: number; missing: number; startHour: number; endHour: number; samStart: number; only: string; inspector: number; dirty: number;
  catering: number; extraCrew: number; extraOvens: number; stockMul: number; family: number; shirt: string; solo: boolean; noBuy: boolean; inspectMul: number;
  patience: number; samMul: number; events: number; canFail: boolean; endless: boolean; quiet: boolean;
}
export const DEFAULT_RULES: Rules = { traffic: 1, missing: 0, startHour: 10.75, endHour: 23, samStart: -1, only: '', inspector: 0, dirty: 0, catering: 0, extraCrew: 0, extraOvens: 0, stockMul: 1, family: 0, shirt: '', solo: false, noBuy: false, inspectMul: 1, patience: 1, samMul: 1, events: 1, canFail: true, endless: false, quiet: false };
export interface Stats { spd: number; acc: number; cook: number; svc: number; cln: number; rel: number; sta: number; loy: number }
export interface CrewState extends Stats { id: string; role: Role; wage: number; morale: number; xp: number; level: number; bonds: Record<string, number>; daysOff: number; pies: number; shifts: number }
export interface Demand { id: string; text: string; kind: string; n: number; reward: number }
export interface Reservation { hour: number; type: string; size: number; name: string; id?: string }
export interface SimConfig {
  seed: number; day: number; weekday: number; week: number; rating: number; trust: number; samStart: number; shirt: string;
  crew: CrewState[]; stock: Record<Ingredient, number>; upgrades: Record<string, number>; priceMul: number; supplierQ: number; supplierCost: number;
  demands: Demand[]; reservations: Reservation[]; catering: { pies: number; hour: number; name: string; pay: number } | null; marketing: number; rules: Rules;
  boost?: string; phoneMul: number; weather: string; clean: number; bath: number; skill: number; brokenOven?: number; regulars: Record<string, { visits: number; love: number }>; eventDay?: string;
}
export interface Parts { dough: number; sauce: number; cheese: number; acc: number; dist: number; cook: number; slice: number }
export interface Art { seed: number; spread: number; pts?: [number, number, number][]; r?: number[]; cuts?: number[]; missing?: number }
export interface Pie { name: string; size: Size; left: Topping[]; right: Topping[]; half: boolean; sauce: 'light' | 'normal' | 'extra'; cheese: 'normal' | 'extra'; well: boolean; pieces: number; ranch: boolean; no?: Topping; parts: Parts; bake: number; score: number; art: Art; hand: boolean; wrong: boolean }
export type ItemState = 'wait' | 'claimed' | 'oven' | 'baked' | 'pass' | 'inspect' | 'shelf' | 'carried' | 'served' | 'void';
export interface Item { id: number; order: Order; kind: 'pizza' | 'salad' | 'fries' | 'pasta'; pie?: Pie; state: ItemState; temp: number; score: number; by: string; oven?: number; slot?: number; x: number; z: number; remade: number; price: number }
export type OrderKind = 'dine' | 'takeout' | 'phone' | 'online' | 'third' | 'delivery' | 'catering' | 'sam';
export interface Order { id: number; kind: OrderKind; items: Item[]; group?: Group; name: string; t0: number; due: number; pri: number; rushed: boolean; drinks: number; drinksDone: boolean; ranch: boolean; state: 'open' | 'ready' | 'out' | 'done' | 'void'; total: number; paid: boolean; driver?: Group; doneAt: number; missing?: boolean }
export interface Agent {
  id: number; kind: 'staff' | 'guest' | 'sam' | 'mgr'; x: number; z: number; rot: number; path: [number, number][]; speed: number; moving: boolean; anim: string; animT: number;
  carry: Carry | null; seat: { x: number; z: number; rot: number } | null; stuck: number; ghost: number; hidden: boolean; lx: number; lz: number; vx: number; vz: number; look: number; face: string; goal: [number, number] | null;
  job: Job | null; emote: string; emoteT: number;
}
export interface Carry { type: 'pie' | 'rawpie' | 'box' | 'plates' | 'dirty' | 'crate' | 'drinks' | 'plate' | 'mop' | 'trash' | 'dough' | 'phone' | 'tray' | 'slice' | 'clipboard' | 'extinguisher' | 'wrench' | 'menus'; pie?: Pie; n?: number }
export interface Job { key: string; kind: string; label: string; gen: Generator<Step, void, void>; cur: Step | null; t: number; held: { s: Station; i: number }[]; started: number }
export type Step = { k: 'go'; x: number; z: number; r?: number } | { k: 'work'; dur: number; anim: string; rot?: number } | { k: 'wait'; until: () => boolean; max: number; anim?: string };
export interface Staff extends Agent { emp: CrewState; name: string; here: boolean; arriveAt: number; leaving: boolean; tired: number; stress: number; breakUntil: number; onBreak: boolean; phoneUntil: number; slow: number; slowUntil: number; idleT: number; paid: number; done: Record<string, number>; hustle: number; praised: number; temp: boolean }
export interface Station { id: string; kind: string; x: number; z: number; spots: { x: number; z: number; rot: number; by: number }[]; broken: boolean; downUntil: number; on: boolean }
export interface Table { i: number; x: number; z: number; cap: number; patio: boolean; group: Group | null; dirty: number; seats: { x: number; z: number; rot: number }[]; svc: [number, number][]; active: boolean; food: Item[]; drinks: number }
export type GState = 'arrive' | 'queue' | 'follow' | 'menu' | 'wantOrder' | 'waitFood' | 'eating' | 'wantCheck' | 'register' | 'pickup' | 'leaving' | 'gone';
export interface Group { id: number; type: string; name: string; regular?: string; size: number; members: Agent[]; state: GState; patience: number; mood: number; table: Table | null; order: Order | null; t: number; complaint: string; issues: string[]; kind: 'dine' | 'takeout' | 'pickup' | 'driver'; hue: string; reservation?: boolean; svc: number; slot: number; pieAvg: number; waited: number; stars: number; asked: boolean }
export interface Oven { i: number; slots: (Item | null)[]; broken: boolean; heat: number; z: number; pausedUntil: number }
export interface Task { key: string; kind: string; pri: number; x: number; z: number; label: string; t0: number; urg: number; ref?: any; mgr?: boolean; blocked?: string }
export interface Fin { rev: number; food: number; labor: number; rent: number; util: number; repairs: number; refunds: number; discounts: number; waste: number; commission: number; marketing: number; tips: number; other: number }
export interface Incident { t: number; cat: string; text: string; d: number }
export interface GameEvt { type: string; [k: string]: any }
