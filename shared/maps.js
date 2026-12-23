// The ground of each kind of place. A place on the server and the page both look it up here by name.
import { push, floorAt, blocked, gz } from "../solids.js";
const RIM = { x: .5, y: 11, r: 27 };
export const MAPS = {
  island: { push, floorAt, blocked, gz, start: { x: -2.7, y: -4.4, h: .35 },
    keepIn(p) { const r = Math.hypot(p.x - RIM.x, p.y - RIM.y); if (r > RIM.r) { p.x = RIM.x + (p.x - RIM.x)*RIM.r/r; p.y = RIM.y + (p.y - RIM.y)*RIM.r/r; } } },
};
// a free spot near the start, so that newcomers don't stand inside each other
export function spawn(map, rnd = Math.random) {
  for (let i = 0; i < 40; i++) { const a = rnd()*Math.PI*2, r = Math.sqrt(rnd())*2.6, p = { x: map.start.x + Math.cos(a)*r, y: map.start.y - 1 + Math.sin(a)*r }, q = { ...p }; map.push(q, map.gz(p.x, p.y), .5); map.keepIn(q); if (Math.hypot(q.x - p.x, q.y - p.y) < 1e-6) return { x: p.x, y: p.y, z: map.floorAt(p.x, p.y, map.gz(p.x, p.y)), h: map.start.h }; }
  const { x, y, h } = map.start; return { x, y, h, z: map.gz(x, y) };
}
