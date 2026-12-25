import type { Campaign } from './campaign';
import { ING_KEYS, INGREDIENTS } from '../data/menu';
const DB = 'bambinos', ST = 'kv'; let db: IDBDatabase | null = null; const mem = new Map<string, any>();
const open = () => new Promise<IDBDatabase | null>(res => { if (db) return res(db); try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => res(null); setTimeout(() => res(db), 2500); } catch { res(null); } });
export async function get<T>(k: string): Promise<T | undefined> { const d = await open(); if (!d) return mem.get(k); return new Promise(res => { const q = d.transaction(ST).objectStore(ST).get(k); q.onsuccess = () => res(q.result ?? mem.get(k)); q.onerror = () => res(mem.get(k)); }); }
export async function set(k: string, v: any): Promise<boolean> { mem.set(k, JSON.parse(JSON.stringify(v))); const d = await open(); if (!d) return false; return new Promise(res => { try { const t = d.transaction(ST, 'readwrite'); t.objectStore(ST).put(JSON.parse(JSON.stringify(v)), k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch { res(false); } }); }
export async function del(k: string) { mem.delete(k); const d = await open(); if (d) await new Promise<void>(res => { const t = d.transaction(ST, 'readwrite'); t.objectStore(ST).delete(k); t.oncomplete = () => res(); t.onerror = () => res(); }); }
export const SLOTS = ['slot1', 'slot2', 'slot3'];
export async function saveSlot(slot: string, c: Campaign) { c.saved = Date.now(); return set(slot, c); }
export function exportCode(c: Campaign) { return 'BAMBINO1.' + btoa(unescape(encodeURIComponent(JSON.stringify(c)))); }
export function importCode(s: string): Campaign | null { try { const t = s.trim(); if (!t.startsWith('BAMBINO1.')) return null; const c = JSON.parse(decodeURIComponent(escape(atob(t.slice(9).replace(/\s/g, ''))))) as Campaign; if (c.v !== 1 || !Array.isArray(c.crew) || typeof c.day !== 'number' || typeof c.cash !== 'number') return null; for (const k of ING_KEYS) if (typeof c.stock[k] !== 'number') c.stock[k] = INGREDIENTS[k].start; return c; } catch { return null; } }
