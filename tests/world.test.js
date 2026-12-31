import { BEGIN } from "../shared/doors.js"; import { test, expect } from "bun:test";
import { World, cleanName } from "../server/world.js"; import { Net, Own, Clock, Trail } from "../net.js"; import { readSteps, writeSteps, readWorld, TICK } from "../shared/proto.js"; import { newMover, packTurn, UNIT } from "../shared/move.js"; import { field } from "./field.js";

const dice = seed => () => (seed = seed*16807 % 2147483647)/2147483647;
// a browser and the server in one process with a pretend clock: every message is late by `lag` plus up to `jitter` seconds, but in order
class Line { constructor(sim, lag, jitter) { Object.assign(this, { sim, lag, jitter, last: 0 }); } push(fn) { this.last = Math.max(this.last, this.sim.now + this.lag + this.sim.rnd()*this.jitter); this.sim.later.push([this.last, fn]); } }
class Sim {
  constructor(seed = 3, close = 99) { this.now = 0; this.rnd = dice(seed); this.world = new World({ rnd: this.rnd, close }); this.later = []; this.tick = 0; this.people = []; }
  join({ lag = 0, jitter = 0, fps = 60, hello = {}, on = {} } = {}) {
    const sim = this, up = new Line(this, lag, jitter), down = new Line(this, lag, jitter), S = newMover(), c = { S, down, fps, next: this.now, h: 0, want: { f: 0, s: 0, jump: false, walk: false }, heard: [] };
    const real = globalThis.WebSocket; globalThis.WebSocket = class { constructor() { this.readyState = 1; c.ws = this; } send(x) { const y = typeof x === "string" ? x : x.slice(0); up.push(() => c.p && (typeof y === "string" ? sim.world.ask(c.p, JSON.parse(y)) : sim.world.steps(c.p, readSteps(new DataView(y))))); } close() {} };
    c.net = new Net({ url: "", S, on, now: () => sim.now }); globalThis.WebSocket = real; clearInterval(c.net.beat); const hear = x => { c.heard.push(x); const d = typeof x === "string" ? x : x.slice().buffer; down.push(() => c.ws.onmessage({ data: d })); }; c.p = this.world.join({ ...hello }, hear, this.now); this.people.push(c); return c;
  }
  run(seconds, each) {
    const end = this.now + seconds; while (this.now < end) { this.now += 1/480; this.later.sort((a, b) => a[0] - b[0]); while (this.later.length && this.later[0][0] <= this.now) this.later.shift()[1]();
      for (const c of this.people) if (this.now >= c.next && c.net.ready && !c.hidden) { const dt = Math.min(.05, 1/c.fps); c.next = Math.max(c.next + 1/c.fps, this.now - 1/c.fps); each?.(c, this.now); c.net.move({ ...c.want, turn: packTurn(c.h), n: c.net.own.length(dt*(c.cheat ?? 1)) }); c.net.others(dt); c.drawn?.(dt); }
      if (this.now >= (this.tick + 1)*TICK) { this.tick++; this.world.step(this.now); } } for (const c of this.people) clearInterval(c.net.beat);
  }
}
const wander = rnd => c => { if ((c.k = (c.k ?? 0) + 1) % 20 === 0) { c.want = { f: rnd() < .75 ? 1 : rnd() < .4 ? -1 : 0, s: rnd() < .2 ? 1 : rnd() < .2 ? -1 : 0, jump: rnd() < .25, walk: rnd() < .1 }; c.spin = (rnd() - .5)*5; } c.h += (c.spin ?? 0)/c.fps; };
const news = c => c.heard.filter(x => typeof x === "string").map(x => JSON.parse(x)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("the server never has to put an honest player right, on a good line or a bad one", () => {
  for (const [lag, jitter, fps] of [[0, 0, 60], [.03, .01, 144], [.12, .08, 60], [.25, .3, 30]]) { const sim = new Sim(11), c = sim.join({ lag, jitter, fps }); sim.world.places.get("island-1").fight.foes.length = 0; sim.run(60, wander(dice(9))); expect(c.net.own.fixes).toBe(0); c.want = { f: 0, s: 0, jump: false, walk: false }; c.spin = 0; sim.run(3); expect(far(c.S, c.p.S)).toBeLessThan(.001); expect(c.p.dropped).toBe(0); expect(c.p.t*UNIT).toBeGreaterThan(55); }
});
test("sending more movement than time has passed gets nobody further", () => {
  const sim = new Sim(5), c = sim.join({ lag: .02 }), slow = sim.join({ lag: .02 }); c.cheat = 2.5; let way = 0, wayS = 0, x = null, xs = null; for (const q of [c, slow]) { q.want.f = 1; } sim.run(12, q => { q.h += 2/q.fps; const s = q.p.S; if (q === c) { if (x) way += far(s, x); x = { ...s }; } else { if (xs) wayS += far(s, xs); xs = { ...s }; } });
  expect(way).toBeLessThan(wayS + 6.4*1.4); expect(c.p.dropped).toBeGreaterThan(100); expect(slow.p.dropped).toBe(0);
});
test("others look smooth: even speed, no jumps, landings seen, also on a shaky line", () => {
  for (const [lag, jitter, most, off, close] of [[0, 0, .11, .1, 99], [.04, .03, .17, .4, 99], [.1, .08, .28, .9, 99], [0, 0, .23, .4, 0], [.04, .03, .28, .5, 0]]) {      // close 0: from so far away that news comes only every third tick
    const sim = new Sim(21, close), a = sim.join({ lag, jitter, fps: 75 }), b = sim.join({ lag, jitter, fps: 144 }); sim.world.places.get("island-1").fight.foes.length = 0; a.p.place.putAt(a.p, { ...field(14), h: .35 }); a.want.f = 1; a.h = .35; const v = []; let last = null, landed = 0, was = false;
    b.drawn = dt => { const p = b.net.people.get(a.p.id); if (!p || sim.now < 2) return; const o = p.trail.is; if (last) v.push(far(o, last)/dt); if (was && !o.air) landed++; was = o.air; last = { x: o.x, y: o.y }; };
    const real = []; let mine = null; a.drawn = dt => { if (sim.now < 2) return; const view = a.net.own.drawn(); if (mine) real.push(far(view, mine)/dt); mine = { x: view.x, y: view.y }; };
    sim.run(14, c => { if (c === a) { c.h += 1.1/c.fps; c.want.jump = sim.now > 6; } }); const share = (list, k) => list.toSorted((p, q) => p - q)[Math.floor(k*(list.length - 1))], seen = k => share(v, k), was_ = k => share(real, k); if (process.env.SHOW) console.log({ lag, jitter, close, seen: [0, .02, .1, .5, .9, .99, 1].map(k => +seen(k).toFixed(2)), real: [0, .02, .1, .5, .9, .99, 1].map(k => +was_(k).toFixed(2)), landed, behind: b.net.people.get(a.p.id).clock.behind });
    expect(was_(.02)).toBeGreaterThan(6.3); expect(was_(0)).toBeGreaterThan(6.4*Math.cos(1.1*1.02/2)); expect(seen(0)).toBeGreaterThan(6.4*.8 - .1);      // the slowest: touching down in the middle of a picture and off again in the new direction, the way has a corner there
    expect(seen(.01)).toBeGreaterThan(6.4 - off); expect(seen(.99)).toBeLessThan(6.4 + off); expect(seen(1)).toBeLessThan(6.4*1.2 + .1); expect(landed).toBeGreaterThan(7); expect(b.net.people.get(a.p.id).clock.behind).toBeLessThan(most);
  }
});
test("after a hiccup of the viewer's computer nobody is seen running too fast, or jumping ahead", () => {
  for (const stall of [.25, .4, .55]) { const sim = new Sim(13), a = sim.join({ fps: 75 }), b = sim.join({ fps: 60 }); sim.world.places.get("island-1").fight.foes.length = 0; a.p.place.putAt(a.p, { ...field(14), h: .35 }); a.h = .35; a.want.f = 1; const v = []; let last = null, held = false;
    b.drawn = dt => { const o = b.net.people.get(a.p.id)?.trail.is; if (!o) return; if (last && sim.now > 3 + stall + .3) v.push(far(o, last)/dt); last = { x: o.x, y: o.y }; };
    sim.run(16, c => { if (c === a) c.h += 1.1/c.fps; if (sim.now > 3 && !held) { held = true; b.down.last = sim.now + stall; } }); v.sort((p, q) => p - q); if (process.env.SHOW) console.log({ stall, slowest: +v[0].toFixed(2), middle: +v[v.length >> 1].toFixed(2), fast: +v[Math.floor(v.length*.9)].toFixed(2), fastest: +v.at(-1).toFixed(2), behind: +b.net.people.get(a.p.id).clock.behind.toFixed(3) }); expect(v.at(-1)).toBeLessThan(6.4*1.08); expect(v[0]).toBeGreaterThan(6.4*.75); }
});
test("running past the line from which news comes less often, out and back, shows no hitch", () => {
  for (const [lag, jitter] of [[0, 0], [.04, .03]]) { const sim = new Sim(23, 25), a = sim.join({ lag, jitter, fps: 75 }), b = sim.join({ lag, jitter, fps: 60 }); sim.world.places.get("island-1").fight.foes.length = 0; b.p.place.putAt(b.p, { x: -17, y: 13, z: .4, h: 0 }); a.p.place.putAt(a.p, { x: -15, y: 15, z: .4, h: Math.PI/2 }); a.h = Math.PI/2; const v = []; let last = null, most = 0;
    b.drawn = dt => { const o = b.net.people.get(a.p.id)?.trail.is; if (!o || sim.now < 2) return; if (last && o.speed > 1) v.push(far(o, last)/dt); last = { x: o.x, y: o.y }; most = Math.max(most, far(o, b.S)); }; sim.run(1.5, () => {}); a.want.f = 1; sim.run(11, c => { if (c === a) a.h = sim.now < 6.9 ? Math.PI/2 : -Math.PI/2; });
    v.sort((p, q) => p - q); const at = k => v[Math.floor(k*(v.length - 1))]; if (process.env.SHOW) console.log({ lag, jitter, most: +most.toFixed(1), slowest: +at(.01).toFixed(2), low: +at(.1).toFixed(2), middle: +at(.5).toFixed(2), fast: +at(.99).toFixed(2) }); expect(most).toBeGreaterThan(30); expect(at(.02)).toBeGreaterThan(6.4*.88); expect(at(.99)).toBeLessThan(6.4*1.09); }
});
test("quick taps left and right: the other sees full speed and only the two real directions, and legs that turn the same way", () => {
  for (const [lag, jitter] of [[0, 0], [.05, .04]]) for (const fps of [60, 144]) for (const beat of [.13, .21]) {
    const sim = new Sim(17), a = sim.join({ lag, jitter, fps: 75 }), b = sim.join({ lag, jitter, fps }); sim.world.places.get("island-1").fight.foes.length = 0; a.p.place.putAt(a.p, { ...field(14), h: .35 }); a.h = .35; let last = null, turns = 0, side = 0, slowest = 99, blurred = 0, n = 0, most = [0, 0];
    a.drawn = () => { if (sim.now > 1.5) most[0] = Math.max(most[0], Math.abs(a.S.body)); };
    b.drawn = dt => { const o = b.net.people.get(a.p.id)?.trail.is; if (!o || sim.now < 1.5) return; most[1] = Math.max(most[1], Math.abs(o.body)); if (last) { const dx = o.x - last.x, dy = o.y - last.y, d = Math.hypot(dx, dy); if (d > 1e-5) { n++; const across = (dx*Math.cos(.35) - dy*Math.sin(.35))/d; if (Math.abs(across) < .995) blurred++; if (Math.sign(across) !== side) { turns++; side = Math.sign(across); } slowest = Math.min(slowest, o.speed); } } last = { x: o.x, y: o.y }; };
    sim.run(6, c => { if (c === a) c.want.s = sim.now < 1 ? 0 : Math.floor(sim.now/beat) % 2 ? 1 : -1; }); expect(turns).toBeGreaterThan(4.3/beat); expect(turns).toBeLessThan(4.7/beat + 2); expect(blurred).toBe(0); expect(slowest).toBeGreaterThan(6.4*.97); expect(n).toBeGreaterThan(fps*4); expect(Math.abs(most[0] - most[1])).toBeLessThan(.12);
  }
});
test("a place of your own: nobody else in it, and the island remembers where you stood", () => {
  const sim = new Sim(8), a = sim.join(), b = sim.join(), c = sim.join(); a.want.f = 1; sim.run(1); a.want.f = 0; sim.run(.5); const stood = { ...a.p.S }; expect(b.net.people.has(a.p.id)).toBe(true); const old = a.p.id;
  a.net.say({ type: "go", kind: "own" }); b.net.say({ type: "go", kind: "own" }); sim.run(.5); expect(a.p.place).not.toBe(b.p.place); expect(a.net.people.size).toBe(0); expect(b.net.people.size).toBe(0); expect(c.net.people.has(old)).toBe(false); expect(sim.world.places.size).toBe(3);
  a.want.f = 1; sim.run(1); a.want.f = 0; expect(a.net.own.fixes).toBe(0); a.net.say({ type: "go", kind: "island" }); sim.run(.5); expect(far(a.p.S, stood)).toBeLessThan(.01); expect(far(a.S, stood)).toBeLessThan(.01); expect(a.net.people.has(c.p.id)).toBe(true); sim.run(32); expect(sim.world.places.size).toBe(2);
});
test("coming back after losing the line: same person, same spot. A copied window is somebody new", () => {
  const sim = new Sim(4), a = sim.join({ hello: { name: "Finn" } }), key = a.p.key; a.want.f = 1; sim.run(1); a.hidden = true; const spot = { ...a.p.S };
  const copy = sim.join({ hello: { key, name: "Finn" } }); expect(copy.p.name).toBe("Finn 2"); expect(copy.p.key).not.toBe(key); expect(sim.world.players.size).toBe(2);
  let hungUp = ""; a.p.close = w => hungUp = w; const again = sim.join({ hello: { key, again: true } }); expect(hungUp).toBe("again"); expect(again.p.name).toBe("Finn"); expect(far(again.p.S, spot)).toBeLessThan(.01); expect(sim.world.players.size).toBe(2);
});
test("somebody whose window goes to sleep in mid-air still comes down", () => { const sim = new Sim(6), a = sim.join(); sim.run(.2); a.want.jump = true; sim.run(.2); a.hidden = true; expect(a.p.S.air).toBe(true); sim.run(3); expect(a.p.S.air).toBe(false); a.hidden = false; a.want.jump = false; a.want.f = 1; sim.run(1.5); expect(far(a.S, a.p.S)).toBeLessThan(1); a.want.f = 0; sim.run(1); expect(far(a.S, a.p.S)).toBeLessThan(.01); });
test("a fight: everybody sees the same blows, falling keeps you down, getting up puts you at the start", () => {
  const sim = new Sim(31), a = sim.join(), b = sim.join(), f = sim.world.places.get("island-1").fight.foes[0]; sim.run(.3); Object.assign(a.p.S, { x: f.x + 1.4, y: f.y }); f.hp = 9; a.net.say({ type: "wield", weapon: "sword" }); a.net.say({ type: "target", id: f.id }); a.h = Math.atan2(f.x - a.p.S.x, f.y - a.p.S.y); a.net.say({ type: "attack", on: true });
  sim.run(12, c => { if (c === a) c.h = Math.atan2(f.x - a.p.S.x, f.y - a.p.S.y); }); const got = c => news(c).filter(m => m.type === "news").flatMap(m => m.news).filter(n => ["swing", "land", "die"].includes(n.type)).map(n => JSON.stringify(n)); expect(got(a).length).toBeGreaterThan(3); expect(got(a)).toEqual(got(b)); expect(got(a).some(n => n.includes('"die"') && n.includes(`"who":${f.id}`))).toBe(true); expect(a.net.own.fixes).toBeGreaterThan(0);      // it was moved by hand above
  a.p.unit.hp = 0; const lies = { ...a.p.S }; a.want.f = 1; a.want.jump = true; sim.run(1); expect(far(a.p.S, lies)).toBeLessThan(.01); a.net.say({ type: "go", kind: "own" }); sim.run(.2); expect(a.p.place.kind).toBe("island"); a.want.f = 0; a.want.jump = false; a.net.say({ type: "revive" }); sim.run(.5); expect(a.p.unit.hp).toBe(80); expect(far(a.p.S, { x: BEGIN.x, y: BEGIN.y - 1 })).toBeLessThan(3); expect(far(a.S, a.p.S)).toBeLessThan(.01);
});
test("you can't get up while you stand, nor pick somebody far away, nor hold what doesn't exist", () => { const sim = new Sim(2), a = sim.join(), F = sim.world.places.get("island-1").fight; sim.run(.2); a.p.unit.hp = 30; const at = { ...a.p.S }; a.p.S.x = 20; a.net.say({ type: "revive" }); sim.run(.2); expect(a.p.unit.hp).toBe(30); for (const id of [99999, "x", {}, -1, a.p.id]) a.net.say({ type: "target", id }); a.net.say({ type: "wield", weapon: "constructor" }); a.net.say({ type: "wield", weapon: "__proto__" }); a.net.say({ type: "go", kind: "toString" }); sim.run(.2); expect(a.p.unit.target).toBe(null); expect(a.p.unit.weapon).toBe("sword"); expect(a.p.place.kind).toBe("island"); });
test("rubbish is recognised", () => {
  expect(readSteps(new DataView(new ArrayBuffer(3)))).toBe(null); expect(readSteps(new DataView(new ArrayBuffer(11)))).toBe(null); const good = writeSteps(3, 70000, [{ f: 1, s: -1, jump: true, walk: false, n: 320, turn: 65535 }]); expect(readSteps(new DataView(good))).toEqual({ epoch: 3, first: 70000, steps: [{ f: 1, s: -1, jump: true, walk: false, n: 320, turn: 65535 }] }); expect(readSteps(new DataView(good.slice(0, 10)))).toBe(null);
  expect(cleanName("  <b>Finn</b>  \n of   the\u202e Hill and beyond ")).toBe("bFinnb of the Hi"); expect(cleanName(null)).toBe(""); expect(cleanName("Åsa O'Neil")).toBe("Åsa O'Neil");
});
