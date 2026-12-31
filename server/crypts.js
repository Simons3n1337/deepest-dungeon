// The floors of the crypts for the server: asked for by number, built in a worker, handed out as a kind of place (see kinds.js).
import { hollow } from "../crypt/early/shell.js"; import { blank, using, place as put, GRID } from "../crypt/solids.js"; import { arrival, chestAt, cryptMap, nameOf } from "../shared/crypt-map.js"; import { depth } from "../shared/doors.js"; import { creature } from "../shared/creatures.js"; import { MAPS } from "../shared/maps.js";
const READY = 3, LATE = 30000;      // ms one floor may take to build. Waiting for one's turn doesn't count
/** what the worker made becomes a place one can walk in */
export function settle(made) {
  const { D, solids, cells, dens, chests = [], ...is } = made, n = depth(is), store = blank(), H = hollow(D); using(store);
  for (const s of solids) put(s); for (const [k, c] of cells) store.CELLS.set(k, c);
  const name = nameOf(is), map = MAPS[name] = cryptMap({ H, store, start: arrival(D, H, store), named: D.up.stairs ? "the foot of the stairs" : "the foot of the ladder" });
  const [x, y, z, h] = D.below; return { ...is, n, name, title: D.name, walls: solids.length, map, D, below: { x, y, z, h }, down: D.down, up: D.up, foes: dens.map(creature), chests: chests.map(c => ({ ...chestAt(c), level: n })) };
}
/** what somebody hears whose floor was never built because nobody waits for it any more */
export const GONE = "nobody waits for it";
// One floor is built after the other. Floors somebody is waiting for come first, those built ahead (spare) when there is time, and what nobody waits for any longer is not built at all
export class Crypts {
  constructor() { this.line = []; this.busy = null; this.no = 0; this.late = LATE; }
  get worker() { if (!this.w) { const w = this.w = new Worker(new URL("./crypt-worker.js", import.meta.url), { name: "crypts" }); w.onmessage = e => { if (this.w === w) this.done(e.data); }; w.onerror = e => { if (this.w === w) this.broken(new Error(e.message)); }; w.unref?.(); } return this.w; }
  next() {
    while (!this.busy && this.line.length) { const i = Math.max(0, this.line.findIndex(q => !q.spare)), q = this.line.splice(i, 1)[0]; if (q.still && !q.still()) { q.no(new Error(GONE)); continue; }
      this.busy = q; q.timer = setTimeout(() => this.broken(new Error("the floor took too long")), this.late); this.worker.postMessage({ no: q.n, ask: q.ask }); }
  }
  /** the one being built is ready, or can't be built. Whatever goes wrong with it, whoever asked is told */
  done({ no, made, error }) { const q = this.busy; if (!q || q.n !== no) return; this.busy = null; clearTimeout(q.timer); try { if (error) throw new Error(error); q.yes(settle(made)); } catch (e) { q.no(e); } this.next(); }
  /** the worker itself is stuck or dead: a new one goes on with the rest */
  broken(why) { const q = this.busy; this.busy = null; this.w?.terminate(); this.w = null; if (q) { clearTimeout(q.timer); q.no(why); } this.next(); }
  /** { place, seed, floor } -> a promise of the floor. Its job can still be changed while it waits: spare, and still() = does anybody want it? */
  build(ask, { spare = false, still = null } = {}) { const job = { n: ++this.no, ask, spare, still }, p = new Promise((yes, no) => { job.yes = yes; job.no = no; }); p.job = job; this.line.push(job); this.next(); return p; }
  /** a new floor out of the dice. READY of them are always there beforehand, so the first few don't wait at the hole */
  take(place, floor, seed = null, how = {}) {
    if (seed !== null) return this.build({ place, floor, seed }, how); const ready = this.spares(place, floor).shift(); if (ready) Object.assign(ready.job, { spare: false, still: how.still ?? null });
    const q = ready ?? this.build({ place, floor, seed: this.dice() }, how); this.warm(place, floor); return q;
  }
  spares(place, floor) { const k = `${place}:${floor}`; this.spare ??= new Map(); if (!this.spare.has(k)) this.spare.set(k, []); return this.spare.get(k); }
  dice() { return this.seed ?? 1 + Math.floor(Math.random()*99999); }
  warm(place, floor) { const L = this.spares(place, floor); while (L.length < READY) { const q = this.build({ place, floor, seed: this.dice() }, { spare: true }); L.push(q); q.catch(() => { const i = L.indexOf(q); if (i >= 0) L.splice(i, 1); }); } }
  close() { this.w?.terminate(); this.w = null; clearTimeout(this.busy?.timer); this.busy = null; this.line = []; }
}
