// The floors of the crypts for the server: asked for by number, built in a worker, handed out as a kind of place (see kinds.js).
import { hollow } from "../crypt/early/shell.js"; import { blank, using, place as put, GRID } from "../crypt/solids.js"; import { arrival, cryptMap, nameOf } from "../shared/crypt-map.js"; import { creature } from "../shared/creatures.js"; import { MAPS } from "../shared/maps.js";
const LATE = 30000;      // ms after which nobody waits for a floor any longer
/** what the worker made becomes a place one can walk in */
export function settle(made) {
  const { D, solids, cells, dens, ...is } = made, store = blank(), H = hollow(D); using(store);
  for (const s of solids) put(s); for (const [k, c] of cells) store.CELLS.set(k, c);
  const name = nameOf(is), map = MAPS[name] = cryptMap({ H, store, start: arrival(D, H, store), named: D.up.stairs ? "the foot of the stairs" : "the foot of the ladder" });
  const [x, y, z, h] = D.below; return { ...is, name, title: D.name, walls: solids.length, map, D, below: { x, y, z, h }, down: D.down, up: D.up, foes: dens.map(creature) };
}
export class Crypts {
  constructor() { this.waiting = new Map(); this.no = 0; }
  get worker() { if (!this.w) { this.w = new Worker(new URL("./crypt-worker.js", import.meta.url), { name: "crypts" }); this.w.onmessage = e => { const { no, made, error } = e.data, q = this.waiting.get(no); if (!q) return; this.waiting.delete(no); clearTimeout(q.late); error ? q.no(new Error(error)) : q.yes(settle(made)); }; this.w.onerror = e => { for (const q of this.waiting.values()) q.no(new Error(e.message)); this.waiting.clear(); this.w = null; }; this.w.unref?.(); } return this.w; }
  /** { place, seed, floor } -> a promise of the floor */
  build(ask) { return new Promise((yes, no) => { const n = ++this.no, late = setTimeout(() => { this.waiting.delete(n); no(new Error("the floor took too long")); }, LATE); this.waiting.set(n, { yes, no, late }); this.worker.postMessage({ no: n, ask }); }); }
  /** a new floor out of the dice. One is always ready beforehand, so nobody waits at the hole */
  take(place, floor, seed = null) { const k = `${place}:${floor}`, make = () => this.build({ place, floor, seed: this.seed ?? 1 + Math.floor(Math.random()*99999) }); if (seed !== null) return this.build({ place, floor, seed }); this.spare ??= new Map(); const q = this.spare.get(k) ?? make(); const next = make(); next.catch(() => this.spare.delete(k)); this.spare.set(k, next); return q; }
  warm(place, floor) { const k = `${place}:${floor}`; this.spare ??= new Map(); if (!this.spare.has(k)) { const q = this.build({ place, floor, seed: this.seed ?? 1 + Math.floor(Math.random()*99999) }); q.catch(() => this.spare.delete(k)); this.spare.set(k, q); } }
  close() { this.w?.terminate(); this.w = null; }
}
