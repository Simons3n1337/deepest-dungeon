// life.js   what the enemies of an early floor do: sit or wander about, notice somebody, run after them, bite, give up and go home. No fight yet: a bite hurts nobody, and nobody can hurt them. When the fight comes in, combat.js of the game takes over notice, run and leash; these are its numbers (RULES there).
import { VERSIONS } from "../versions.js"; import { dens } from "./dens.js"; import { dice } from "./timber.js";
export const RULES = { notice: 7.5, waits: 5.5, lies: 4.6, help: 4.5, leash: 21, chase: 7, bite: 1.8, calls: .95 };
const TAU = Math.PI*2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), toward = (x, y) => Math.atan2(-x, y);      // heading: 0 looks along +y, grows to the left
/** how fast a version runs after somebody. The legs would carry size * 8.33; it stays below that on purpose: one may outrun the small Dust spider of the first levels */
export const chaseOf = (v, k = RULES.chase) => Math.min(k, VERSIONS[v].body.startsWith("spider") ? VERSIONS[v].size*7.13 : VERSIONS[v].run);
/** what differs from body to body: its blows, the pause from one to the next, how near it comes, how wide it is, how long it takes from noticing to running */
const HOW = { spider: { blow: "bite", pause: RULES.bite, stop: s => .50 + .62*s, wide: s => .34*s + .06, room: .52, calls: RULES.calls }, skeleton: { blow: "strike", pause: 2.7, stop: (s, V) => V.wears.includes("sword") ? 1.20 : .85, wide: s => .36*s, room: .48, calls: 1.25, rise: 3.5 },
  rat: { blow: "bite", pause: 1.6, stop: s => .61*s + .05, wide: s => .24*s, room: .36, calls: 1.0 }, beetle: { blow: "bite", pause: 2.8, stop: s => .64*s + .05, wide: s => .32*s, room: .44, calls: 1.45, notice: 5 } }, BLOWS = new Set(["bite", "heavy", "strike", "claw", "maul"]);
export function life(P, zoo, { push, floorAt }, { chase = RULES.chase } = {}) { const { H, D } = P, R = dice(P.seed*131 + D.floor*17 + 3), list = dens(P, { push, floorAt }), pack = [], trail = [];
  for (const den of list) if (den.made && den.version) { const a = zoo.add(den.version, den.x, den.y, den.z, den.h); if (!a) break; a.led = true; const K = HOW[den.body]; if (den.how === "lies") a.lay(); pack.push({ a, den, K, down: den.how === "lies", x: den.x, y: den.y, z: den.z, h: den.h, v: 0, state: "home", wait: R.in(1, 7), cd: 0, back: [], goal: null, stuck: 0, rad: K.wide(VERSIONS[den.version].size), fast: chaseOf(den.version, chase), V: VERSIONS[den.version] }); }
  /** nothing but floor between two places */
  const clear = (x0, y0, x1, y1, r = .30) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(l/.35); for (let i = 1; i < n; i++) if (H.field(x0 + (x1 - x0)*i/n, y0 + (y1 - y0)*i/n) < r) return false; return true; };
  const turn = (m, h, dt, k = 7) => { const d = wrap(h - m.h); m.h = wrap(m.h + Math.max(-k*dt, Math.min(k*dt, d))); return Math.abs(d); };
  /** one step towards (x, y); true when it is there */
  const go = (m, x, y, speed, dt, near = .12) => { const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy); if (d <= near) { m.v = 0; return true; } let ux = dx/d, uy = dy/d; const veer = e => [ux*Math.cos(1.25) - uy*Math.sin(1.25)*e, uy*Math.cos(1.25) + ux*Math.sin(1.25)*e];
    // a table in the way: round it, on the side where there is more room; if that does not help, on the other one
    if (m.round > 0) m.round -= dt; else if (m.stuck > .12 && d > .8) { const room = e => { const [a, b] = veer(e), q = { x: m.x + a*.9, y: m.y + b*.9 }, x0 = q.x, y0 = q.y; push(q, m.z, m.rad); return Math.hypot(q.x - x0, q.y - y0) + (H.field(x0, y0) < .4 ? 1 : 0); }; m.side = m.again > 0 ? -m.side : room(1) <= room(-1) ? 1 : -1; m.round = .55; m.again = 1.6; } m.again = (m.again ?? 0) - dt; if (m.round > 0) [ux, uy] = veer(m.side);
    const off = turn(m, toward(ux, uy), dt, speed > 2 ? 9 : 3.5), want = speed*Math.max(.12, Math.cos(Math.min(1.45, off))); m.v += Math.max(-14*dt, Math.min(11*dt, want - m.v)); const s = Math.min(d, m.v*dt), p = { x: m.x + ux*s, y: m.y + uy*s }; push(p, m.z, m.rad);
    for (const o of pack) if (o !== m) { const ex = p.x - o.x, ey = p.y - o.y, e = Math.hypot(ex, ey) || 1e-6, r = m.V.size*m.K.room + o.V.size*o.K.room; if (e < r && Math.abs(o.z - m.z) < 1) { p.x += ex/e*Math.min(r - e, 2.5*dt); p.y += ey/e*Math.min(r - e, 2.5*dt); } }
    if (H.field(p.x, p.y) < .12) { m.stuck += dt; m.v = 0; return false; } m.stuck = Math.hypot(p.x - m.x, p.y - m.y) < s*.25 ? m.stuck + dt : Math.max(0, m.stuck - dt*2); m.x = p.x; m.y = p.y; m.z = floorAt(p.x, p.y, m.z); return false; };
  /** it has noticed somebody: a spider rears up, the dead one gets up from the floor first */
  const rouse = m => { m.up = m.down; m.wait = m.down ? m.K.rise + .05 : m.K.calls; m.a.play(m.down ? "rise" : "notice"); m.down = false; };
  const wake = (m, S, late = 0) => { if (m.state !== "home") return; m.state = "alert"; m.wait = m.K.calls + late; m.late = late; m.back = [[m.x, m.y]]; if (!late) rouse(m); for (const o of pack) if (o !== m && o.state === "home" && Math.hypot(o.x - m.x, o.y - m.y) < RULES.help && clear(m.x, m.y, o.x, o.y)) wake(o, S, .18 + R()*.3); };
  const leave = m => { m.state = "back"; m.stuck = 0; m.v = 0; };
  return { pack, dens: list, trail, clear,
    /** S = the player; every frame */
    step(dt, S) { const last = trail[trail.length - 1]; if (!last || Math.hypot(last[0] - S.x, last[1] - S.y) > .6) { trail.push([S.x, S.y]); if (trail.length > 90) trail.shift(); }
      for (const m of pack) { const dx = S.x - m.x, dy = S.y - m.y, d = Math.hypot(dx, dy), same = Math.abs(S.z - m.z) < 2.2 && !S.dead; m.a.visible = d < 38; if (d > 48 && m.state === "home") continue; m.cd -= dt;
        if (m.state === "home") { if (same && d < (m.down ? RULES.lies : m.K.notice ? m.K.notice : m.den.how === "roams" ? RULES.notice : RULES.waits) && clear(m.x, m.y, S.x, S.y)) wake(m, S);
          else if (m.down) m.v = 0;
          else if (m.goal) { if (go(m, m.goal[0], m.goal[1], m.V.walk, dt) || m.stuck > .8) { m.goal = null; m.stuck = 0; m.v = 0; m.wait = R.in(2, m.den.how === "roams" ? 7 : 16); } }
          else if ((m.wait -= dt) < 0) { const a = R()*TAU, l = R.in(.8, m.den.how === "roams" ? 4.2 : 1.6), x = m.den.x + Math.cos(a)*l, y = m.den.y + Math.sin(a)*l; m.wait = .4; if (H.field(x, y) > .8 && H.who(x, y).no === m.den.room && clear(m.x, m.y, x, y, .5) && Math.hypot(x - D.down.x, y - D.down.y) > 2.6) m.goal = [x, y]; } }
        else if (m.state === "alert") { if (!m.down && !m.up) turn(m, toward(dx, dy), dt, 6); m.v = 0; m.wait -= dt; if (m.late > 0 && (m.late -= dt) <= 0) rouse(m); if (m.wait < 0) { m.state = "chase"; m.goal = null; m.lost = 0; m.up = false; } }
        else if (m.state === "chase") { const stop = m.K.stop(m.V.size, m.V); if (!same || Math.hypot(m.x - m.den.x, m.y - m.den.y) > RULES.leash || m.stuck > 2.5 || m.lost > 4) { leave(m); }
          else { const sees = clear(m.x, m.y, S.x, S.y, .22); let to = null; if (sees) to = [S.x, S.y]; else for (let i = trail.length - 1; i >= 0; i--) if (clear(m.x, m.y, trail[i][0], trail[i][1], .22)) { to = trail[i]; break; }      // round a corner it follows the way the player went
            m.lost = to ? 0 : (m.lost ?? 0) + dt; const biting = BLOWS.has(m.a.act);
            if (biting) { m.v = 0; turn(m, toward(dx, dy), dt, 3); } else if (sees && d < stop + .25) { m.v = 0; if (turn(m, toward(dx, dy), dt) < .5 && m.cd < 0) { m.a.play(R() < .25 ? "heavy" : m.K.blow); m.cd = m.K.pause + R.in(0, .35); } } else if (to) go(m, to[0], to[1], m.fast, dt, sees ? stop : .3);
            const b = m.back[m.back.length - 1]; if (Math.hypot(b[0] - m.x, b[1] - m.y) > 1) m.back.push([m.x, m.y]); } }
        else { let i = 0; while (i < m.back.length - 1 && !clear(m.x, m.y, m.back[i][0], m.back[i][1], .3)) i++; const to = m.back[i] ?? [m.den.x, m.den.y]; if (go(m, to[0], to[1], m.V.run, dt, .3)) { m.back.length = i; if (!i) { m.state = "home"; m.wait = R.in(1, 4); m.back = []; } } else if (m.stuck > 3) { m.x = m.den.x; m.y = m.den.y; m.z = m.den.z; m.stuck = 0; m.state = "home"; m.back = []; } }
        m.a.step(dt, m.x, m.y, m.z, m.h); } } }; }
