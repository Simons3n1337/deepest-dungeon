// The browser's side of the connection, without any drawing: the simulated players (bots.js) and the tests run this very file.
// Your own steps are carried out at once and sent; the server repeats them and answers where that left you. Only if it disagrees are you put right.
// Everybody else is shown a moment in the past (about a tenth of a second), where the way they moved is already known. That is what makes them smooth.
import { step, swingLegs, newMover, PLACE, SHOW, UNIT, MAX_UNITS, unpackTurn } from "./shared/move.js"; import { writeSteps, readWorld, VERSION, TICK, MAX_BATCH, SELDOM } from "./shared/proto.js"; import { MAPS } from "./shared/maps.js";
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), SEND = .03, NEAR = .004, JOLT = 3;

// ---- your own steps
export class Own {
  constructor(S) { for (const [k, v] of Object.entries(newMover())) S[k] ??= v; this.S = S; this.map = MAPS.island; this.seq = 0; this.epoch = 0; this.open = []; this.out = []; this.rest = 0; this.off = { x: 0, y: 0, z: 0 }; this.done = null; this.fixes = 0; this.worst = 0; }
  length(dt) { const n = Math.max(1, Math.min(MAX_UNITS, Math.round((dt + this.rest)/UNIT))); this.rest = Math.max(-UNIT, Math.min(UNIT, dt + this.rest - n*UNIT)); return n; }     // whole units; what is left over goes into the next step
  note(S) { const o = {}; for (const k of PLACE) o[k] = S[k]; return o; }
  move(c) { c.seq = ++this.seq; step(this.S, c, this.map); this.open.push({ c, is: this.note(this.S) }); this.out.push(c); const e = Math.exp(-c.n*UNIT*12); this.off.x *= e; this.off.y *= e; this.off.z *= e; if (this.open.length > 3000) this.open.shift(); }
  reset(epoch, at, map) { this.epoch = epoch; this.map = map ?? this.map; Object.assign(this.S, newMover(at)); this.open = []; this.out = []; this.off = { x: 0, y: 0, z: 0 }; this.done = { seq: this.seq, is: this.note(this.S) }; }
  // the server has done your steps up to `ack` and has you at `is`
  answer(ack, is) {
    while (this.open.length && this.open[0].c.seq <= ack) { const o = this.open.shift(); this.done = { seq: o.c.seq, is: o.is }; } const d = this.done; if (!d) return;
    const miss = Math.hypot(d.is.x - is.x, d.is.y - is.y, d.is.z - is.z); if (miss < NEAR && d.is.air === is.air && Math.hypot(d.is.vx - is.vx, d.is.vy - is.vy, d.is.vz - is.vz) < .02) return;
    const S = this.S, was = { x: S.x, y: S.y, z: S.z }, show = Object.fromEntries(SHOW.map(k => [k, S[k]])); this.fixes++; this.worst = Math.max(this.worst, miss);
    Object.assign(S, is); d.is = { ...is }; for (const o of this.open) { step(S, o.c, this.map); o.is = this.note(S); } Object.assign(S, show);
    for (const k of ["x", "y", "z"]) this.off[k] += was[k] - S[k]; if (Math.hypot(this.off.x, this.off.y, this.off.z) > JOLT) this.off = { x: 0, y: 0, z: 0 };      // the picture glides to the right spot, unless it is far
  }
}

// ---- what moment of somebody's past is being shown. Measures by itself how far back it has to be so that the next news always arrives in time
export class Clock {
  constructor() { this.seen = []; this.now = undefined; this.behind = .12; this.least = 0; }      // least: s to stay behind at least, because news is about to come less often
  arrive(t, at, rest = false) {                                 // t: their clock, at: ours, both in seconds. rest: they stand still, so the next news may take its time and that is no bad line
    const s = this.seen, l = s.at(-1); if (l && (at - l.at > (l.rest ? 2 : .7) || t < l.t)) { s.length = 0; this.now = undefined; } s.push({ t, at, rest }); this.rest = rest; while (s[0].at < at - 5) s.shift(); this.newest = t;
    let quick = Infinity; for (const q of s) quick = Math.min(quick, q.at - q.t); let need = .03; for (let i = 1; i < s.length; i++) need = Math.max(need, s[i - 1].rest ? s[i].at - s[i].t - quick + TICK : s[i].at - s[i - 1].t - quick); this.quick = quick; this.behind = s.length < 10 ? Math.max(.12, need + .01) : Math.min(.6, need + .01); }
  // still: they are standing, so nobody sees it when time runs faster. Otherwise at most 6 % faster (nobody sees that either) and 20 % slower
  advance(dt, at, still) {
    if (this.newest === undefined) return undefined; const goal = Math.min(at - this.quick - Math.max(this.behind, this.least), this.rest ? Infinity : this.newest + .1);
    if (this.now === undefined || Math.abs(goal - this.now) > 1) return this.now = goal; const e = goal - this.now - dt; return this.now += dt + Math.max(-.2*dt, Math.min((still ? .5 : .06)*dt, e*dt*3)); }
}
// ---- somebody else's way
export class Trail {
  constructor(at) { this.list = []; this.is = { x: at.x, y: at.y, z: at.z, h: at.h, speed: 0, air: false, back: false, want: 0, body: 0, bodyv: 0 }; }
  add(s) { const l = this.list.at(-1); if (l && s.t <= l.t) { if (l.t - s.t < 1) return; this.list.length = 0; } this.list.push(s); if (this.list.length > 200) this.list.shift(); }
  // where they were at moment t of their clock, dt after the last picture. Gives back t, or an earlier moment if the picture has to stop there:
  // a sharp turn is shown exactly, never blurred over two pictures, because the body reads its direction from the way it moves (chars.js).
  // And whoever lands and jumps again at once is shown on the ground for one picture (touch), or the landing would be missed
  at(t, dt) {
    const L = this.list, o = this.is; if (!L.length || t === undefined) return t; let touch = null;
    while (L.length > 1 && L[1].t <= t) { const a = L.shift(), b = L[0], c = L[1], T = b.t - a.t; this.v = { x: (b.x - a.x)/T, y: (b.y - a.y)/T };
      const v = this.v, w = c && { x: (c.x - b.x)/(c.t - b.t), y: (c.y - b.y)/(c.t - b.t) }, p = Math.hypot(v.x, v.y), q = w ? Math.hypot(w.x, w.y) : 0, veer = p > 1 && q > 1 && p < 14 && q < 14 && (v.x*w.x + v.y*w.y)/p/q < .95;
      if (a.air && !b.air) touch = b; else if (veer && t > b.t) { Object.assign(o, { x: b.x, y: b.y, z: b.z, h: b.h, want: b.want, back: b.back, air: b.air, speed: p < 14 ? p : 0 }); swingLegs(o, dt); return b.t; } }
    const a = L[0], b = L[1]; if (t < a.t) { swingLegs(o, dt); return t; }
    if (!b || Math.hypot(b.x - a.x, b.y - a.y) > 3) { const on = !b && this.v && (a.go || a.air) ? Math.min(.1, t - a.t) : 0; Object.assign(o, { x: a.x + (on && this.v.x*on), y: a.y + (on && this.v.y*on), z: a.z, h: a.h, want: a.want, back: a.back, air: a.air }); if (!a.go || t - a.t > .2) o.speed = 0; swingLegs(o, dt); return t; }      // no news yet: they go on as they were, but not for long
    const T = b.t - a.t, k = (t - a.t)/T; o.x = a.x + (b.x - a.x)*k; o.y = a.y + (b.y - a.y)*k; o.z = a.z + (b.z - a.z)*k; o.h = a.h + wrap(b.h - a.h)*k; o.air = a.air || b.air; if (touch && o.air) { o.air = false; o.z = touch.z; } o.back = b.back; o.want = b.want; o.speed = Math.hypot(b.x - a.x, b.y - a.y)/T; swingLegs(o, dt); return t;
  }
}

// ---- the line itself. on: { place, enter, leave, moved, news, me, note, state }
export class Net {
  constructor({ url, S, who = {}, on = {}, now = () => performance.now()/1000, slow = 0, shaky = 0, blind = false }) { Object.assign(this, { url, who, on, now, slow, shaky, blind, own: new Own(S), id: 0, people: new Map(), world: new Clock(), ready: false, state: "", tries: 0, sentAt: 0, ping: null, bytes: 0, late: [0, 0] }); this.connect(); }
  set(state) { if (this.state !== state) { this.state = state; this.on.state?.(state); } }
  // for trying out a bad line: ?slow=80&shaky=40 holds everything back by 80 to 120 ms each way, in order
  hold(way, fn) { if (!this.slow && !this.shaky) return fn(); const at = this.late[way] = Math.max(this.late[way], this.now() + (this.slow + Math.random()*this.shaky)/1000); setTimeout(fn, (at - this.now())*1000); }
  post(x) { const ws = this.ws; if (ws?.readyState === 1) this.hold(0, () => ws.readyState === 1 && ws.send(x)); }
  say(o) { for (const k of ["sex", "weapon"]) if (k in o) this.who[k] = o[k]; if (this.ready) { this.flush(); this.post(JSON.stringify(o)); } }      // `who` is what we say of ourselves when we come back
  connect() {
    this.set(this.tries ? "again" : "connecting"); const ws = this.ws = new WebSocket(this.url); ws.binaryType = "arraybuffer";
    ws.onopen = () => this.post(JSON.stringify({ type: "hello", version: VERSION, again: this.known === true, ...this.who }));
    ws.onmessage = e => this.hold(1, () => { if (this.ws !== ws) return; this.bytes += e.data.byteLength ?? e.data.length; typeof e.data === "string" ? this.hear(JSON.parse(e.data)) : this.look(readWorld(e.data, this.blind ? id => id >= 60000 : undefined)); });      // blind: most simulated players look only at enemies, or one computer couldn't run 200 of them
    ws.onclose = e => { if (this.ws !== ws) return; this.ready = false; clearInterval(this.beat); if (this.over) return; if (e.code === 4001 || e.code === 4003) return this.set(e.code === 4001 ? "elsewhere" : "old"); this.tries++; this.set("again"); setTimeout(() => this.over || this.connect(), Math.min(5000, 400*1.6**Math.min(8, this.tries))); };
  }
  close() { this.over = true; clearInterval(this.beat); this.ws.close(); }
  hear(m) {
    if (m.type === "welcome") { this.who.key = m.key; this.who.name = m.name; this.known = true; this.tries = 0; this.own.seq = 0; this.on.welcome?.(m); this.beat = setInterval(() => this.post(`{"type":"ping","n":${this.now()}}`), 2000); }
    else if (m.type === "pong") this.ping = this.now() - m.n;
    else if (m.type === "place") { this.id = m.id; this.edge = m.close ?? 25; this.people.clear(); this.world = new Clock(); for (const u of m.units) if (u.id !== m.id) this.meet(u); const me = m.units.find(u => u.id === m.id); this.own.reset(m.epoch, { x: me.x, y: me.y, z: me.z, h: me.h }, MAPS[m.map]); this.ready = true; this.set("here"); this.on.place?.(m, me); }
    else if (m.type === "enter") { this.meet(m.unit); this.on.enter?.(m.unit); }
    else if (m.type === "leave") { this.people.delete(m.id); this.on.leave?.(m.id); }
    else if (m.type === "moved") { this.own.reset(m.epoch, { x: m.x, y: m.y, z: m.z, h: m.h }); this.on.moved?.(m); }
    else this.on[m.type]?.(m);
  }
  meet(u) { this.people.set(u.id, { trail: new Trail(u), clock: u.team !== "player" ? this.world : new Clock(), foe: u.team !== "player" }); }
  look(w) {
    const at = this.now(); this.world.arrive(w.tick*TICK, at); if (w.epoch === this.own.epoch) this.own.answer(w.ack, w.own); const seen = new Map();
    for (const s of w.list) { if (s.id === this.id) continue; const p = this.people.get(s.id); if (!p) continue; if (p.t0 === undefined || s.t < p.last - 2**31) p.t0 = (p.t0 ?? 0) + (p.t0 === undefined ? 0 : 2**32); p.last = s.t; s.t = (s.t + p.t0)*UNIT; s.h = unpackTurn(s.turn); p.trail.add(s); if (!p.foe) seen.set(p, s); }
    for (const [p, s] of seen) p.clock.arrive(s.t, at, !s.go && !s.air);
  }
  // one picture: c = what you want (f, s, jump, walk, turn, n)
  move(c) { this.own.move(c); const at = this.now(); if (at - this.sentAt >= SEND || c.jump !== this.jump || this.own.out.length >= 200) this.flush(at); this.jump = c.jump; }
  flush(at = this.now()) { const out = this.own.out; this.sentAt = at; if (!this.ready) { out.length = 0; return; } while (out.length) { const part = out.splice(0, MAX_BATCH); this.post(writeSteps(this.own.epoch, part[0].seq, part)); } }
  others(dt) { const at = this.now(); this.shown = this.world.advance(dt, at); for (const p of this.people.values()) { if (p.foe) { p.trail.at(this.shown, dt); continue; }
    { const d = Math.hypot(p.trail.is.x - this.own.S.x, p.trail.is.y - this.own.S.y), k = Math.min(1, Math.max(0, (d - this.edge*.5)/(this.edge*.45 + .01))); p.clock.least = k*(SELDOM*TICK + .04); }      // whoever is running off gets the longer delay little by little, not all at once at the line
    if (!this.blind) p.clock.now = p.trail.at(p.clock.advance(dt, at, p.trail.is.speed < .1 && !p.trail.is.air), dt); } }
}
