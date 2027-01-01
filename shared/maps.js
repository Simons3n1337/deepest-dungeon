// The ground of each kind of place. A place on the server and the page both look it up here by name.
import { BEGIN } from "./doors.js";
import { LOW, R, TALL } from "./contacts.js";
import { terrain } from "./island.js";
import { push, buried, blocked, gz, limit, deep, steep, ISLE } from "../solids.js";
const RIM = 3, { n, x0, y0 } = ISLE, within = (v, lo) => Math.max(lo + RIM, Math.min(lo + n - 1 - RIM, v));
export const MAPS = {
  // ax, ay: where the step began. Water deeper than your chest and slopes too steep to climb stop you there
  island: {
    travel(s, dt) { terrain.travel(s, dt); this.keepIn(s); },
    clearAbove(s, height) { return terrain.ceiling(s.x, s.y, s.z + TALL, height) >= height; },
    fits(x, y, z) {
      const q = { x, y };
      if (buried(x, y, z)) return false;
      push(q, z, R, true);
      return Math.hypot(q.x-x, q.y-y) < 1e-5 && terrain.fits(x, y, z);
    },
    floorAt(x, y, z) { return terrain.support(x, y, z + LOW + .06, R, z + .06) ?? (steep(x, y) ? gz(x, y) - 1 : gz(x, y)); },
    blocked, gz, steep, push(p, z, r, ax, ay) { push(p, z, r); if (ax !== undefined) limit(p, ax, ay, z); }, keepIn(p) { p.x = within(p.x, x0); p.y = within(p.y, y0); }, wet: (x, y, most = .4) => deep(x, y) > most,
    start: { x: BEGIN.x, y: BEGIN.y, h: BEGIN.h }, havens: [{ x: BEGIN.x, y: BEGIN.y, h: BEGIN.h, name: "the old lantern" }, { x: -58.5, y: 149.5, h: 0, name: "the village" }, { x: 128, y: 338, h: 0, name: "the graveyard" }] },      // havens: the dead get up at the nearest one
};
// can somebody stand here with some room around: nothing solid, no water, no steep slope?
export function roomy(map, x, y, room = .5) {
  const p = { x, y }, z = map.gz(x, y); map.push(p, z, room); map.keepIn(p); if (Math.hypot(p.x - x, p.y - y) > 1e-6 || map.wet?.(x, y) || map.fits?.(x, y, z) === false) return false;
  for (let a = 0; a < 8; a++) if (Math.abs(map.gz(x + Math.cos(a*Math.PI/4)*.5, y + Math.sin(a*Math.PI/4)*.5) - z) > .4) return false; return true;
}
// the nearest such spot, looking in a spiral; null = none for 40 m around
export function free(map, x, y, room = .5) { for (let i = 0; i < 6000; i++) { const a = i*2.39996, r = .52*Math.sqrt(i), u = x + Math.cos(a)*r, v = y + Math.sin(a)*r; if (roomy(map, u, v, room)) return { x: u, y: v, z: map.floorAt(u, v, map.gz(u, v)) }; } return null; }
// where somebody who fell at `from` gets up again
export const haven = (map, from) => (map.havens?.length ? map.havens : [map.start]).reduce((a, b) => Math.hypot(b.x - from.x, b.y - from.y) < Math.hypot(a.x - from.x, a.y - from.y) ? b : a);
// a free spot near the start (or near `from`, where somebody fell: at the nearest haven), so that people don't stand inside each other
export function spawn(map, rnd = Math.random, from = null, at = null) {
  const s = at ?? (from ? haven(map, from) : map.start), wide = map.spread ?? 2.6, off = map.spread ? 0 : 1;      // spread: how far from the way in, where that is a narrow place
  for (let i = 0; i < 40; i++) { const a = rnd()*Math.PI*2, r = Math.sqrt(rnd())*wide, x = s.x + Math.cos(a)*r, y = s.y - off + Math.sin(a)*r; if (roomy(map, x, y)) return { x, y, z: map.floorAt(x, y, map.gz(x, y)), h: s.h }; }
  return { ...(free(map, s.x, s.y) ?? { x: s.x, y: s.y, z: map.gz(s.x, s.y) }), h: s.h };
}
