// A floor of the crypts as something to walk on, for the page and for the server. Both build it out of the same numbers (place, seed, floor), so nothing of it is ever sent.
// The way feet follow the floor is the one of the dungeon page: whole steps of 4 ms, stairs without lag, landings on whatever has a top.
import { push, floorAt, blocked, stepSupport, followNave, using } from "../crypt/solids.js"; import { GRAVITY } from "./move.js";
const R = .28, EDGE = .35;
/** the middle of a chest on the floor. c: { x, y, z, a, s } as it stands on the plan, with its back to the wall */
export const chestAt = ({ x, y, z, a, s = 1 }) => ({ x: x + Math.sin(a)*.38*s, y: y - Math.cos(a)*.38*s, z, h: Math.PI - a });
export const nameOf = ({ place, seed, floor }) => `${place}:${seed}:${floor}`;
/** where one stands after coming in: under the hole beside its ladder, looking the way on; further down at the top of the stairs. D: the plan of the floor */
export function arrival(D, H, store) {
  const [x, y, z, h] = D.start, s = { x, y, z: z ?? H.ground(x, y), h: h ?? 0 }, up = D.up; if (!up || up.stairs) return s; using(store);
  for (const d of [2.1, 1.9, 2.3]) for (const a of [0, .6, -.6]) { const p = { x: up.x - up.nx*d - up.ny*a, y: up.y - up.ny*d + up.nx*a }, q = { ...p }; if (H.field(p.x, p.y) < .4) continue; push(q, s.z, R + .1); if (Math.hypot(p.x - q.x, p.y - q.y) < 1e-5 && Math.abs(floorAt(p.x, p.y, s.z) - s.z) < .06) return { ...p, z: s.z, h: s.h }; }
  return s;
}
/** H: the hollow (crypt/early/shell.js); store: what one bumps into (blank() in solids.js); start: { x, y, z, h } */
export function cryptMap({ H, store, start, named }) {
  const on = f => (...a) => { using(store); return f(...a); };
  return {
    crypt: true, spread: .8, H, start, havens: [{ ...start, name: named ?? "the way in" }], keepIn() {},
    push: on((p, z, r) => { push(p, z, r); }), blocked: on(blocked), floorAt: on((x, y, z) => floorAt(x, y, z)),
    gz: (x, y) => H.ground(x, y),
    fits: on((x, y, z) => { if (H.field(x, y) < .4) return false; const p = { x, y }; push(p, z, R); return Math.hypot(p.x - x, p.y - y) < 1e-5 && Math.abs(floorAt(x, y, z) - z) < .06; }),
    travel: on((s, d) => {
      const x = s.x, y = s.y, support = s.air ? s.z : stepSupport(x, y, s.z);
      s.x += s.vx*d; s.y += s.vy*d; push(s, support, R);
      // Feet that sink a little below the edge of a tread are inside the step all at once, and the nearest way out of it may lie behind the wall. Such a push is no push: one stays where one was, lands, and climbs the tread. And nothing ever puts anybody outside the floor
      if ((s.air && Math.hypot(s.x - x, s.y - y) > R + Math.hypot(s.vx, s.vy)*d + 1e-8) || (H.field(s.x, s.y) < .05 && H.field(x, y) >= .05)) { s.x = x; s.y = y; }
      if (s.air) {
        const f = floorAt(s.x, s.y, s.z, true, x, y); s.z += s.vz*d - GRAVITY/2*d*d; s.vz -= GRAVITY*d;
        if (s.z <= f && s.vz <= 0) { s.z = f; s.vz = 0; s.air = false; }
        return;
      }
      const z = followNave(s.x, s.y, s.z, x, y), f = floorAt(s.x, s.y, z !== s.z ? z : support);
      if (z !== s.z) s.z = z;
      if (s.z - f > EDGE) { s.air = true; s.vz = 0; } else s.z += (f - s.z)*(1 - Math.exp(-d*25));
    }),
  };
}
