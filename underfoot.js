// underfoot.js   what the island sounds like at a place: what one walks on, how near the water is, which fires burn there
import { ISLE, GABLES, gz, landAt, deep } from "./solids.js"; import { PATHS } from "./plan.js"; import { into } from "./shared/doors.js"; import { DEEP, WIDE } from "./shared/gate.js";
const trodden = new Set(), key = (i, j) => i*4096 + j;
const tread = (pts, half) => { for (let n = 1; n < pts.length; n++) { const [x0, y0] = pts[n - 1], [x1, y1] = pts[n], dx = x1 - x0, dy = y1 - y0, l2 = dx*dx + dy*dy || 1; for (let i = Math.floor(Math.min(x0, x1) - half); i <= Math.max(x0, x1) + half; i++) for (let j = Math.floor(Math.min(y0, y1) - half); j <= Math.max(y0, y1) + half; j++) { const x = i + .5, y = j + .5, t = Math.max(0, Math.min(1, ((x - x0)*dx + (y - y0)*dy)/l2)); if (Math.hypot(x - x0 - dx*t, y - y0 - dy*t) < half) trodden.add(key(i + 512, j + 512)); } } };
for (const [name, pts] of Object.entries(ISLE.roads)) tread(pts, ISLE.wide[name] + .2); for (const [w, ...pts] of PATHS) tread(pts, w*.5 + .4);
const roof = (x, y, z) => GABLES.some(g => { const dx = x - g.x, dy = y - g.y, c = Math.cos(g.a), s = Math.sin(g.a); return Math.abs(dx*c + dy*s) < g.hx && Math.abs(dy*c - dx*s) < g.hy && z < g.zr; });
export function ground(x, y, z) {
  const [u, v] = into(x, y); if (Math.abs(u) < WIDE && v > -2.2 && v < DEEP) return "stone"; if (z - gz(x, y) > .12) return roof(x, y, z) ? "wood" : "stone"; if (deep(x, y) > .04) return "water";
  return trodden.has(key(Math.floor(x) + 512, Math.floor(y) + 512)) ? "dirt" : "grass"; }
// metres to the nearest water, looked for along sixteen rays; sea: the open sea, not the mere
const shore = (x, y) => { let best = 99, sea = false; for (let a = 0; a < 16; a++) for (let d = 0; d < Math.min(best, 72); d += 6) { const u = x + Math.cos(a*.3927)*d, v = y + Math.sin(a*.3927)*d; if (deep(u, v) > 0) { best = d; sea = landAt(u, v) < ISLE.sea; break; } } return { d: best, sea }; };
export function surroundings(lamps) {
  const fires = lamps.filter(l => l.kind === "fire").map(l => ({ x: l.p.x, y: -l.p.z, z: l.p.y }));
  // it comes and goes: gusts with calm between them, crickets for half a minute and then a minute of nothing, the sea only from the beach. What never stops is noise, not surroundings
  const t0 = Math.random()*400, ease = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3 - 2*x); };
  return (S, time) => { const t = time + t0, w = shore(S.x, S.y), sea = (w.sea ? .85 : .16)/(1 + (w.d/11)**2), inside = roof(S.x, S.y, S.z), gust = ease(.5 + .42*Math.sin(t*.19) + .33*Math.sin(t*.071 + 1.3) - .15), sing = ease((Math.sin(t*.068)*.62 + Math.sin(t*.0413 + 2)*.38 - .22)*2.4);
    return { wind: (.10 + .42*gust + .22*Math.max(0, Math.min(1, S.z/36)))*(inside ? .35 : 1), night: Math.max(0, .5 - sea)*sing*(inside ? .4 : 1), sea: sea < .03 ? 0 : sea, fires }; };
}
