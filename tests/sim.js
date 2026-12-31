// Browsers and the server in one process with a pretend clock, as in world.test.js
import { World } from "../server/world.js"; import { Net } from "../net.js"; import { readSteps, TICK } from "../shared/proto.js"; import { newMover, packTurn } from "../shared/move.js";
export const dice = seed => () => (seed = seed*16807 % 2147483647)/2147483647;
export class Sim {
  constructor(o = {}, seed = 3) { this.now = 0; this.world = new World({ rnd: dice(seed), close: 99, cheat: true, ...o }); this.tick = 0; this.people = []; }
  join(hello = {}) {
    const sim = this, S = newMover(), c = { S, next: this.now, h: 0, want: { f: 0, s: 0, jump: false, walk: false }, heard: [], due: [] }, real = globalThis.WebSocket;
    globalThis.WebSocket = class { constructor() { this.readyState = 1; c.ws = this; } send(x) { if (c.p) typeof x === "string" ? sim.world.ask(c.p, JSON.parse(x)) : sim.world.steps(c.p, readSteps(new DataView(x))); } close() {} };
    c.net = new Net({ url: "", S, now: () => sim.now }); globalThis.WebSocket = real; c.p = this.world.join(hello, x => { c.heard.push(x); const d = typeof x === "string" ? x : x.slice().buffer; if (c.ws) c.ws.onmessage({ data: d }); }, this.now); clearInterval(c.net.beat); this.people.push(c); return c;
  }
  leave(c) { this.world.leave(c.p, this.now); this.people = this.people.filter(q => q !== c); }
  run(seconds, each) { const end = this.now + seconds; while (this.now < end) { this.now += 1/120; for (const c of this.people) if (this.now >= c.next && c.net.ready) { c.next = this.now + 1/60 - 1e-6; each?.(c); c.net.move({ ...c.want, turn: packTurn(c.h), n: c.net.own.length(1/60) }); c.net.others(1/60); } if (this.now >= (this.tick + 1)*TICK) { this.tick++; this.world.step(this.now); } } }
  /** lets promises finish */
  async settle() { for (let i = 0; i < 6; i++) await Promise.resolve(); await new Promise(r => setTimeout(r, 0)); }
}
export const told = (c, type) => c.heard.filter(x => typeof x === "string").map(x => JSON.parse(x)).filter(m => m.type === type);
