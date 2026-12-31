// The fight on a floor of the crypts: the game's own rules (combat.js), and enemies that are animals and dead instead of people. They sit or wander, notice somebody, rear up, follow round corners, bite with their own mouths, give up and go home.
// Ways and distances are those of crypt/early/life.js, which moves them where there is no server.
import { Fight, RULES } from "../combat.js"; import { Body, HEAVY } from "../shared/creatures.js";
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), toward = (a, x, y) => Math.atan2(x - a.x, y - a.y), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), TAU = Math.PI*2;
const REACH = .35, LOST = 4, STUCK = 2.5, TRACK = .6, TRAIL = 90;      // m more than its stopping place from which it bites; s without any way to you, s without getting anywhere before it gives up; m between two footprints, and how many of them it can follow
// How hard it is down here, measured with the sample players of tests/players.js on real floors. One enemy of your own level costs about a fifth of your health, two at once more than half of it; the first two floors are a little kinder.
// Every further player near a fight makes the enemy tougher, and it teaches that much more: a group gets on about as fast as somebody alone, and everybody in it learns about as much
export const HARD = { hp: 1.3, harm: 1.35, kind: .05, near: 30, most: 5, more: .8, fiercer: .09 };
export const hard = level => { const k = HARD.kind*Math.max(0, 3 - level); return { hp: HARD.hp - k, harm: HARD.harm - k }; }, crowd = n => 1 + HARD.more*(n - 1);
export class Den extends Fight {
  constructor(o) { super({ ...o, alone: false, grows: true, away: Infinity }); this.H = o.map.H; this.exits = o.exits ?? []; for (const f of this.foes) if (f.beast) { f.h = o.foes.find(q => q.x === f.sx && q.y === f.sy)?.h ?? f.h; f.z = o.map.gz(f.x, f.y); f.v = 0; f.hold = 0; f.back = []; f.wait = 1 + this.rnd()*6; } }
  raise(f, level) { super.raise(f, level); if (!f.beast) return; const h = hard(level); f.max = f.alone = Math.max(1, Math.round((level === 1 ? 42 : f.max)*f.tough*h.hp)); f.hp = f.max; f.level = level; f.fierce = f.might = .58*(1 + .28*(level - 1))*h.harm; f.many = f.pays = 1; }
  /** so many stand against it now. It only ever grows during a fight; what it has lost so far stays lost, as a part of the whole */
  against(f) { const n = Math.min(HARD.most, this.players.filter(p => this.alive(p) && far(f, p) < HARD.near).length); if (n <= f.many) return; const left = f.hp/f.max; f.many = n; f.pays = crowd(n); f.max = Math.round(f.alone*f.pays); f.hp = Math.max(1, Math.round(f.max*left)); f.might = f.fierce*(1 + HARD.fiercer*(n - 1)); }
  /** nothing but floor between two places */
  clear(x0, y0, x1, y1, r = .3) { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(l/.35); for (let i = 1; i < n; i++) if (this.H.field(x0 + (x1 - x0)*i/n, y0 + (y1 - y0)*i/n) < r) return false; return true; }
  step(dt) { for (const p of this.players) { const T = p.trail ??= [], l = T.at(-1); if (!l || Math.hypot(l[0] - p.x, l[1] - p.y) > TRACK) { T.push([p.x, p.y]); if (T.length > TRAIL) T.shift(); } } return super.step(dt); }
  wake(f, who, alone) {
    if (!f.beast) return super.wake(f, who, alone); if (f.state !== "home") return; const B = Body(f.beast), down = f.down;
    f.state = "fight"; f.hate.set(who, 0); f.target = who; f.attacking = true; f.stuck = f.lost = 0; f.goal = null; f.back = [[f.x, f.y]]; f.down = null;
    f.hold = down ? B.rise + .05 + (f.roof ? .48*(Math.max(.7, Math.min(2.4, Math.sqrt(Math.max(0, f.roof - 1.22)/1.1))) - 1) : 0) : B.calls; f.cd = Math.max(f.cd, f.hold + .1); this.say("notice", { who: f, ...(down ? { from: down } : {}) });
    if (!alone) for (const o of this.foes) if (o !== f && o.state === "home" && far(f, o) < RULES.help && this.clear(f.x, f.y, o.x, o.y)) this.wake(o, who, true);
  }
  giveUp(f) { if (f.beast) { f.max = f.alone; f.might = f.fierce; f.many = f.pays = 1; } super.giveUp(f); f.hold = 0; f.v = 0; f.lost = f.stuck = 0; }
  comes(u) { if (!u.beast) return super.comes(u); const B = Body(u.beast); return +(Math.max(0, u.cd, u.hold ?? 0, u.daze ?? 0) + (u.big ? B.heavy : B.bite).lands).toFixed(2); }
  swing(u, dt) {
    if (!u.beast) return super.swing(u, dt); u.cd -= dt; if (u.cd > 0) return; u.cd = Math.max(u.cd, -dt); const t = u.target; if (u.state !== "fight" || u.free > 0 || u.daze > 0 || u.hold > 0 || !this.alive(u) || !this.alive(t)) return;
    if (far(u, t) > u.stop + REACH || Math.abs((t.z ?? u.z) - u.z) > 1.6 || Math.abs(wrap(toward(u, t.x, t.y) - u.h)) > .55) return;
    const B = Body(u.beast), big = u.big ?? this.rnd() < HEAVY.odds, move = big ? B.heavy : B.bite, said = this.blow(u, t, move, undefined, big ? HEAVY.times : 1); u.free = move.len; u.cd = Math.max(move.len + .1, u.arms.speed*(big ? 1.2 : 1)*(.94 + this.rnd()*.2)); u.big = this.rnd() < HEAVY.odds; if (said) said.again = this.comes(u);      // it knows its next blow already: the page shows when that one lands
  }
  /** one step towards (x, y); true when it is there. A table in the way: round it, on the side where there is more room; if that does not help, on the other one */
  go(f, x, y, speed, dt, near = .12) {
    const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy); if (d <= near) { f.v = 0; return true; } let ux = dx/d, uy = dy/d; const M = this.map, veer = e => [ux*Math.cos(1.25) - uy*Math.sin(1.25)*e, uy*Math.cos(1.25) + ux*Math.sin(1.25)*e];
    if (f.round > 0) f.round -= dt; else if (f.stuck > .12 && d > .8) { const room = e => { const [a, b] = veer(e), q = { x: f.x + a*.9, y: f.y + b*.9 }, x0 = q.x, y0 = q.y; M.push(q, f.z, f.wide); return Math.hypot(q.x - x0, q.y - y0) + (this.H.field(x0, y0) < .4 ? 1 : 0); }; f.side = f.again > 0 ? -f.side : room(1) <= room(-1) ? 1 : -1; f.round = .55; f.again = 1.6; }
    f.again = (f.again ?? 0) - dt; if (f.round > 0) [ux, uy] = veer(f.side); const h = Math.atan2(ux, uy), rate = speed > 2 ? 9 : 3.5; this.turn(f, h, dt, rate); const off = Math.abs(wrap(h - f.h)), want = speed*Math.max(.12, Math.cos(Math.min(1.45, off))); f.v += Math.max(-14*dt, Math.min(11*dt, want - f.v));
    const s = Math.min(d, f.v*dt), n = Math.max(1, Math.ceil(s/.12)), ox = f.x, oy = f.y, p = { x: f.x, y: f.y }; for (let i = 0; i < n; i++) { p.x += ux*s/n; p.y += uy*s/n; M.push(p, f.z, f.wide); }
    if (this.H.field(p.x, p.y) < .12) { f.stuck += dt; f.v = 0; return false; } const got = Math.hypot(p.x - ox, p.y - oy); f.stuck = got < s*.25 ? f.stuck + dt : Math.max(0, f.stuck - dt*2); f.x = p.x; f.y = p.y; f.z = M.gz(p.x, p.y); f.speed = got/dt; return false;
  }
  think(f, dt) {
    if (!f.beast || f.state === "dead") return super.think(f, dt); f.speed = 0; if (f.daze > 0) { f.v = 0; return; }
    if (f.state === "fight") return this.hunt(f, dt);
    if (f.state === "back") { f.t += dt; let i = 0; while (i < f.back.length - 1 && !this.clear(f.x, f.y, ...f.back[i])) i++; const to = f.back[i] ?? [f.sx, f.sy], home = () => { f.state = "home"; f.wait = 1 + this.rnd()*3; f.back = []; f.stuck = 0; f.v = 0; }; if (this.go(f, to[0], to[1], f.fast, dt, .3)) { f.back.length = i; if (!i) home(); } else if (f.stuck > 3 || f.t > 20) { Object.assign(f, { x: f.sx, y: f.sy, z: this.map.gz(f.sx, f.sy) }); home(); } return; }
    let m = null, d = 1e9; for (const p of this.players) { if (!this.alive(p) || Math.abs((p.z ?? f.z) - f.z) > 2.2) continue; const g = far(f, p); if (g < d && g < this.wary(f, p) && this.clear(f.x, f.y, p.x, p.y)) { m = p; d = g; } } if (m) return this.wake(f, m);
    if (f.down) return; const roams = f.how === "roams";
    if (f.goal) { if (this.go(f, f.goal[0], f.goal[1], f.walk, dt) || f.stuck > .8) { f.goal = null; f.stuck = 0; f.v = 0; f.wait = 2 + this.rnd()*(roams ? 5 : 14); } }
    else if ((f.wait -= dt) < 0) { const a = this.rnd()*TAU, l = .8 + this.rnd()*(f.stroll - .8), x = f.sx + Math.cos(a)*l, y = f.sy + Math.sin(a)*l; f.wait = .4; if (this.H.field(x, y) > Math.max(.8, f.wide*2.3) && this.H.who(x, y).no === f.room && this.clear(f.x, f.y, x, y, .5) && this.exits.every(e => Math.hypot(x - e.x, y - e.y) > 2.6)) f.goal = [x, y]; }
  }
  hunt(f, dt) {
    this.against(f);
    const m = f.target; if (!this.alive(m) || Math.hypot(f.x - f.sx, f.y - f.sy) > RULES.leash || f.stuck > STUCK || f.lost > LOST || Math.abs((m.z ?? f.z) - f.z) > 2.2 && (f.lost += dt) > LOST) return this.giveUp(f);
    if (f.hold > 0) { f.hold -= dt; f.v = 0; if (!f.roof) this.turn(f, toward(f, m.x, m.y), dt, 6); return; }
    if (f.free > 0) { f.v = 0; this.turn(f, toward(f, m.x, m.y), dt, 3); return; }
    const d = far(f, m), sees = this.clear(f.x, f.y, m.x, m.y, .22); let to = sees ? [m.x, m.y] : null; if (!sees && m.trail) for (let i = m.trail.length - 1; i >= 0; i--) if (this.clear(f.x, f.y, m.trail[i][0], m.trail[i][1], .22)) { to = m.trail[i]; break; }      // round a corner it follows the way you went
    f.lost = to ? 0 : f.lost + dt; if (sees && d < f.stop + .25) { f.v = 0; f.stuck = 0; this.turn(f, toward(f, m.x, m.y), dt, 7); } else if (to) this.go(f, to[0], to[1], f.fast, dt, sees ? f.stop : .3);
    const b = f.back.at(-1); if (!b || Math.hypot(b[0] - f.x, b[1] - f.y) > 1) f.back.push([f.x, f.y]);
  }
}
