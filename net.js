// The browser's side of the connection, without any drawing: the simulated players (bots.js) and the tests run this very file.
// Your own steps are carried out at once and sent; the server repeats them and answers where that left you. Only if it disagrees are you put right.
// Everybody else is shown a moment in the past (about a tenth of a second), where the way they moved is already known. That is what makes them smooth.
import { PoseTime } from "./pose-time.js"; import { LOOK } from "./shared/hair.js";
import { Trail } from "./trail.js";
import { advance as step, QUANTUM, SECONDS, LIMIT } from "./shared/fixed.js";
import { newMover, PLACE, SHOW, UNIT, unpackTurn } from "./shared/move.js"; import { writeSteps, readWorld, VERSION, TICK, MAX_BATCH, SELDOM } from "./shared/proto.js"; import { MAPS } from "./shared/maps.js";
export { Trail };
const SEND = .03, NEAR = .004, JOLT = 3;

// ---- your own steps
export class Own {
  constructor(S) { for (const [k, v] of Object.entries(newMover())) S[k] ??= v; this.S = S; this.map = MAPS.island; this.seq = 0; this.epoch = 0; this.open = []; this.out = []; this.rest = 0; this.off = { x: 0, y: 0, z: 0 }; this.done = null; this.fixes = 0; this.worst = 0;
    this.resetPose();
    this.observe = elapsed => {
      const t = (this.units + elapsed)*UNIT;
      this.pose.record(t, S.air, S.speed > .12, S.back, S.vz);
    };
  }
  resetPose(units = 0) {
    this.units = units;
    this.pose = new PoseTime(this.S);
  }
  get time() { return this.units*UNIT + this.rest; }
  animation() { return this.pose.at(this.time); }
  // Keep the fraction for the next frame, even when no tick fits this one.
  length(dt) {
    const elapsed = this.rest + Math.min(.25, Math.max(0, dt));
    const ticks = Math.floor(elapsed / SECONDS + 1e-8);
    this.rest = Math.max(0, elapsed - ticks * SECONDS);
    return ticks * QUANTUM;
  }
  note(S) { const o = {}; for (const k of PLACE) o[k] = S[k]; return o; }
  move(c) {
    if (!c.n) return;
    if (c.n <= LIMIT) return this.one(c);
    let touch = null;
    for (let n = c.n; n > 0; n -= LIMIT) {
      const part = Math.min(n, LIMIT);
      this.one({ ...c, n: part });
      if (this.S.touch) {
        touch = this.S.touch;
        touch.ago += (n - part) * UNIT;
      }
    }
    this.S.touch = touch;
  }
  // Predict one more full tick on a copy and interpolate only the visible
  // position. This keeps 144/240 Hz motion smooth at fractional tick times.
  drawn() {
    const S = this.S, f = this.rest / SECONDS;
    if (!f || !this.last) return S.lift ? { ...S, z: S.z + S.lift } : S;
    const next = { ...S };
    step(next, { ...this.last, n: QUANTUM, jump: false }, this.map);
    for (const k of ["x", "y", "z"]) next[k] = S[k] + (next[k] - S[k]) * f;
    next.z += S.lift + (next.lift - S.lift)*f;
    return next;
  }
  one(c) { this.last = c; c.seq = ++this.seq; step(this.S, c, this.map, this.observe); this.units += c.n; this.open.push({ c, is: this.note(this.S) }); this.out.push(c); const e = Math.exp(-c.n*UNIT*12); this.off.x *= e; this.off.y *= e; this.off.z *= e; if (this.open.length > 3000) this.open.shift(); }
  reset(epoch, at, map) { this.epoch = epoch; this.rest = 0; this.last = null; this.S.touch = null; this.map = map ?? this.map; Object.assign(this.S, newMover(at)); this.resetPose(); this.open = []; this.out = []; this.off = { x: 0, y: 0, z: 0 }; this.done = { seq: this.seq, is: this.note(this.S) }; }
  // the server has done your steps up to `ack` and has you at `is`
  answer(ack, is) {
    while (this.open.length && this.open[0].c.seq <= ack) { const o = this.open.shift(); this.done = { seq: o.c.seq, is: o.is }; } const d = this.done; if (!d) return;
    const miss = Math.hypot(d.is.x - is.x, d.is.y - is.y, d.is.z - is.z); if (miss < NEAR && d.is.air === is.air && Math.hypot(d.is.vx - is.vx, d.is.vy - is.vy, d.is.vz - is.vz) < .02 && d.is.free === is.free && d.is.loose === is.loose && d.is.bumped === is.bumped && d.is.wedge === is.wedge && Math.abs(d.is.held - is.held) < 200) return;
    const S = this.S, was = { x: S.x, y: S.y, z: S.z }, show = Object.fromEntries(SHOW.map(k => [k, S[k]])); this.fixes++; this.worst = Math.max(this.worst, miss);
    Object.assign(S, is);
    d.is = { ...is };
    // Discard predicted transition markers, rewind to the acknowledged
    // tick and rebuild the pending ones without resetting the player clock.
    this.resetPose(this.units - this.open.reduce((n, o) => n + o.c.n, 0));
    for (const o of this.open) {
      step(S, o.c, this.map, this.observe);
      this.units += o.c.n;
      o.is = this.note(S);
    }
    Object.assign(S, show);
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
// ---- the line itself. on: { place, enter, leave, moved, news, me, note, state }
export class Net {
  constructor({ url, S, who = {}, on = {}, now = () => performance.now()/1000, slow = 0, shaky = 0, blind = false, later = false }) { Object.assign(this, { url, who, on, now, slow, shaky, blind, own: new Own(S), id: 0, people: new Map(), world: new Clock(), ready: false, state: "", tries: 0, sentAt: 0, ping: null, bytes: 0, late: [0, 0], rows: [[], []] }); if (!later) this.connect(); }      // later: the page calls connect() itself once its pictures are there
  set(state) { if (this.state !== state) { this.state = state; this.on.state?.(state); } }
  // for trying out a bad line: ?slow=80&shaky=40 holds everything back by 80 to 120 ms each way. In one row each way, as on a real line nothing overtakes: a timer for every message let one in eight arrive before the one in front of it
  hold(way, fn) { if (!this.slow && !this.shaky) return fn(); const r = this.rows[way], at = this.late[way] = Math.max(this.late[way], this.now() + (this.slow + Math.random()*this.shaky)/1000); r.push({ at, fn }); if (r.length === 1) this.pump(r); }
  pump(r) { setTimeout(() => { while (r.length && r[0].at <= this.now() + 5e-4) { const q = r.shift(); try { q.fn(); } catch (e) { console.error(e); } } if (r.length) this.pump(r); }, Math.max(0, (r[0].at - this.now())*1000)); }
  post(x) { const ws = this.ws; if (ws?.readyState === 1) this.hold(0, () => ws.readyState === 1 && ws.send(x)); }
  say(o) { for (const k of ["sex", ...LOOK, "weapon"]) if (k in o) this.who[k] = o[k]; if (this.ready) { this.flush(); this.post(JSON.stringify(o)); } }      // `who` is what we say of ourselves when we come back
  connect() {
    this.set(this.tries ? "again" : "connecting"); const ws = this.ws = new WebSocket(this.url); ws.binaryType = "arraybuffer";
    ws.onopen = () => this.hello();
    ws.onmessage = e => this.hold(1, () => { if (this.ws !== ws) return; this.bytes += e.data.byteLength ?? e.data.length; typeof e.data === "string" ? this.hear(JSON.parse(e.data)) : this.look(readWorld(e.data, this.blind ? id => id >= 60000 : undefined)); });      // blind: most simulated players look only at enemies, or one computer couldn't run 200 of them
    ws.onclose = e => { if (this.ws !== ws) return; this.ready = false; clearInterval(this.beat); if (this.over) return; if (e.code === 4001 || e.code === 4003) return this.set(e.code === 4001 ? "elsewhere" : "old"); this.tries++; this.set("again"); setTimeout(() => this.over || this.connect(), Math.min(5000, 400*1.6**Math.min(8, this.tries))); };
  }
  hello() { this.post(JSON.stringify({ type: "hello", version: VERSION, again: this.known === true, ...this.who })); }
  close() { this.over = true; clearInterval(this.beat); this.ws.close(); }
  hear(m) {
    if (m.type === "welcome") { this.who.key = m.key; this.who.name = m.name; delete this.who.fresh; this.known = true; this.tries = 0; this.own.seq = 0; this.on.welcome?.(m); this.beat = setInterval(() => this.post(`{"type":"ping","n":${this.now()}}`), 2000); }
    else if (m.type === "pong") this.ping = this.now() - m.n;
    else if (m.type === "place" && !MAPS[m.map]) { this.ready = false; this.on.away?.(m); }      // a place that this page cannot show: another page does (doorway.js)
    else if (m.type === "place") { this.id = m.id; this.edge = m.close ?? 25; this.people.clear(); this.world = new Clock(); for (const u of m.units) if (u.id !== m.id) this.meet(u); const me = m.units.find(u => u.id === m.id); this.own.reset(m.epoch, { x: me.x, y: me.y, z: me.z, h: me.h }, MAPS[m.map]); this.ready = true; this.set("here"); this.on.place?.(m, me); }
    else if (m.type === "enter") { this.meet(m.unit); this.on.enter?.(m.unit); }
    else if (m.type === "leave") { this.people.delete(m.id); this.on.leave?.(m.id); }
    else if (m.type === "moved") { this.own.reset(m.epoch, { x: m.x, y: m.y, z: m.z, h: m.h }); this.on.moved?.(m); }
    else this.on[m.type]?.(m);
  }
  meet(u) { this.people.set(u.id, { trail: new Trail(u, u.team === "player"), clock: u.team !== "player" ? this.world : new Clock(), foe: u.team !== "player" }); }
  look(w) {
    const at = this.now(); this.world.arrive(w.tick*TICK, at); if (w.epoch === this.own.epoch) this.own.answer(w.ack, w.own); const seen = new Map();
    for (const s of w.list) { if (s.id === this.id) continue; const p = this.people.get(s.id); if (!p) continue; if (p.t0 === undefined || s.t < p.last - 2**31) p.t0 = (p.t0 ?? 0) + (p.t0 === undefined ? 0 : 2**32); p.last = s.t; s.t = (s.t + p.t0)*UNIT; s.h = unpackTurn(s.turn); p.trail.add(s); if (!p.foe) seen.set(p, s); }
    for (const [p, s] of seen) p.clock.arrive(s.t, at, !s.go && !s.air);
  }
  // Send all commands in a slow frame together. Flushing on the first
  // command would leave the rest waiting behind another whole frame.
  move(c, last = true) {
    if (!c.n) return;
    this.own.move(c);
    if (c.jump !== this.jump) this.jumpChanged = true;
    this.jump = c.jump;
    if (!last) return;
    const at = this.now();
    if (at - this.sentAt >= SEND || this.jumpChanged || this.own.out.length >= 200) this.flush(at);
    this.jumpChanged = false;
  }
  flush(at = this.now()) { const out = this.own.out; this.sentAt = at; if (!this.ready) { out.length = 0; return; } while (out.length) { const part = out.splice(0, MAX_BATCH); this.post(writeSteps(this.own.epoch, part[0].seq, part)); } }
  others(dt) { const at = this.now(); this.shown = this.world.advance(dt, at); for (const p of this.people.values()) { if (p.foe) { p.trail.at(this.shown, dt); continue; } const map = this.blind ? null : this.own.map;
    { const d = Math.hypot(p.trail.is.x - this.own.S.x, p.trail.is.y - this.own.S.y), k = Math.min(1, Math.max(0, (d - this.edge*.5)/(this.edge*.45 + .01))); p.clock.least = k*(SELDOM*TICK + .04); }      // whoever is running off gets the longer delay little by little, not all at once at the line
    if (!this.blind) p.clock.now = p.trail.at(p.clock.advance(dt, at, p.trail.is.speed < .1 && !p.trail.is.air), dt, map); } }
}
