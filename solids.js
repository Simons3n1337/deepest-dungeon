// The land and everything you can bump into, trees and houses included. Blender-style coordinates: x right, y away, z up.
// The page and the server load this same file: what stops you is the same for both.
import { PLAN, PATHS } from "./plan.js"; import { GATE, STEPS, WALLS, GIANTS, PLINTH, STATUE, YARD, UP, TALL, EAVES, WIDE, DEEP, out, foot, open } from "./shared/gate.js";
const onServer = typeof window === "undefined"; export const file = async f => { if (!onServer) return (await fetch("/" + f)).arrayBuffer(); const { readFile } = await import(/* @vite-ignore */ "node:fs/promises"); const b = await readFile(new URL("./public/" + f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const [info, heights, stood, wild, extra, built] = await Promise.all(["land.json", "land.bin", "stand.json", "nature.json", "extra.json", "village.json"].map(file)), read = b => JSON.parse(new TextDecoder().decode(b));
export const ISLE = read(info); const HH = new Uint16Array(heights), { n: N, x0: X0, y0: Y0, lo: LO, hi: HI, sea: SEA, mere: MERE, arch: [AX, AY] } = ISLE, K = (HI - LO)/65535;
export const landAt = (x, y) => { const u = Math.max(0, Math.min(N - 1.001, x - X0)), v = Math.max(0, Math.min(N - 1.001, y - Y0)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j*N + i; return LO + K*((HH[o]*(1 - a) + HH[o + 1]*a)*(1 - b) + (HH[o + N]*(1 - a) + HH[o + N + 1]*a)*b); };
export const gz = (x, y) => { let z = landAt(x, y); if (x > AX - 2.2 && x < AX + 2.2 && y > AY + 2.5 && y < AY + 13.8) return z + .09*Math.min(1, (y - AY - 2.5)/.5, (AY + 13.8 - y)/.5); if (x > -4 && x < 13 && y > -4 && y < 8) { const hd = Math.hypot(Math.max(-.13 - x, x - 3.95, 0), Math.max(-.13 - y, y - 2.35, 0)), td = Math.max(0, Math.hypot(x - 7.9, y - 2.6) - .4); z += .075*Math.exp(-hd/.30) + .12*Math.exp(-td/.45); } return z; };
export const deep = (x, y) => { const z = landAt(x, y); return Math.hypot((x - MERE.x)/MERE.rx, (y - MERE.y)/MERE.ry) < 1.15 ? MERE.z - z : SEA - z; };       // metres of water over the ground
// ---- solid things. top: height of the upper side; tall: nobody gets on top; cam: up to where it stops the camera; plant, foot, low: trunks with roots
export const SOLIDS = [], CELL = 8, grid = new Map(), key = (i, j) => i*4096 + j, none = [];
export function add(s) { const m = (s.r ?? Math.hypot(s.hx, s.hy)) + 1.6; SOLIDS.push(s); for (let i = Math.floor((s.x - m)/CELL); i <= Math.floor((s.x + m)/CELL); i++) for (let j = Math.floor((s.y - m)/CELL); j <= Math.floor((s.y + m)/CELL); j++) { const k = key(i, j); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(s); } return s; }
const at = (x, y) => grid.get(key(Math.floor(x/CELL), Math.floor(y/CELL))) ?? none;
export const obb = (x, y, deg, hx, hy, top, more) => ({ x, y, a: deg*Math.PI/180, hx, hy, top, ...more }), round = (x, y, r, top, more) => ({ x, y, r, top, ...more });
export const box = (x0, y0, x1, y1, top, more) => obb((x0 + x1)/2, (y0 + y1)/2, 0, Math.abs(x1 - x0)/2, Math.abs(y1 - y0)/2, top, more);
export const wall = (x0, y0, x1, y1, top, more) => obb((x0 + x1)/2, (y0 + y1)/2, Math.atan2(y1 - y0, x1 - x0)*180/Math.PI, Math.hypot(x1 - x0, y1 - y0)/2, .07, top, more);
const T = { tall: true };
for (const s of [box(-.13, -.13, 3.95, 2.33, 9, { ...T, cam: 2.6 }), wall(-.16, .60, -1.76, .64, 1.25), wall(-1.76, .64, -3.42, .90, 1.25), wall(-3.42, .90, -5.0, 1.40, 1.25), round(.66, -.62, .30, .87), obb(-3.05, -.42, -22, .44, .33, .74), obb(2.72, -.62, 7, .44, .36, .66), obb(3.52, -.92, -21, .35, .28, .47), round(-1.75, -1.30, .10, 9, { ...T, cam: 2.6 }), round(7.9, 2.6, .46, 9, { ...T, cam: 2.6 })]) add(s);
// Navigation uses the coarse cottage props. Feet use the model's actual
// rail, post, barrel and crate triangles, under the same step rule as stairs.
for (const s of SOLIDS.slice(1,8)) s.detailed = true;
// the ruins stood behind the cottage once; now they crown the hill in the north. RUIN = how far they moved
export const RUIN = { x: ISLE.arch[0] + 3.55, y: ISLE.arch[1] - 30.4, z: 39.9 };
{ const x = RUIN.x, y = RUIN.y, m = { ...T, cam: 44 + 8.5 }; for (const s of [round(x - .4, y + 30, 2.05, 90, m), round(x + 6.2, y + 32, 1.45, 90, m), box(x - 9.8, y + 30, x - 5.55, y + 31.1, 90, m), box(x - 5.55, y + 30, x - 4.5, y + 31.1, 90, m), box(x - 2.75, y + 30, x - 1.85, y + 31.1, 90, m), box(x + 1.7, y + 30.4, x + 5.95, y + 31.5, 90, m)]) add(s); }
// ---- the houses of the village are the cottage again: turned, mirrored, longer or lower. Every one brings its walls, barrels, fence and roof
export const ROOFS = [], GABLES = [];      // GABLES: roofs of the village (village.js)
{ const cot = SOLIDS.slice(0, 9), cx = 1.91, cy = 1.1; for (const [X, Y, deg, sx, sy, sz, fence] of ISLE.houses) { const a = deg*Math.PI/180, c = Math.cos(a), n = Math.sin(a), g = gz(X, Y); cot.forEach((s, i) => { if (!fence && i > 0 && i < 4) return; const u = (s.x - cx)*sx, v = (s.y - cy)*sy, x = X + u*c - v*n, y = Y + u*n + v*c, m = { ...s, x, y, top: g + s.top*sz }; if (s.cam) m.cam = g + s.cam*sz; if (s.r) m.r = s.r*Math.abs(sx); else { m.a = a + s.a*Math.sign(sx); m.hx = s.hx*Math.abs(sx); m.hy = s.hy*sy; } add(m); }); ROOFS.push({ x: X, y: Y, a, hx: 2.45*Math.abs(sx), hy: 1.6*sy, g, sy, sz }); } }
// ---- the stairs down to the vault: walls on both sides, the door at the end
{ const m = { tall: true, cam: 44.7 }; for (const s of [box(AX - 3.2, AY + 1.0, AX - 2.03, AY + 17, 90, m), box(AX + 2.03, AY + 1.0, AX + 3.2, AY + 17, 90, m), box(AX - 3, AY + 15.85, AX - 1.28, AY + 17, 90, m), box(AX + 1.28, AY + 15.85, AX + 3, AY + 17, 90, m), box(AX - 2, AY + 16.3, AX + 2, AY + 17.3, 90, m)]) add(s); }
const local = (s, x, y) => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return [dx*c + dy*n, dy*c - dx*n, c, n]; };
// A saved character may be deep inside a closed volume, too far from
// any of its individual triangle faces for the surface query to detect it.
export function buried(x, y, z) {
  return at(x, y).some(s => {
    if (s.tall || s.detailed || z >= s.top - .06) return false;
    if (s.r) return Math.hypot(x - s.x, y - s.y) < s.r;
    const [u, v] = local(s, x, y);
    return Math.abs(u) < s.hx && Math.abs(v) < s.hy;
  });
}

// Players use triangle support for low objects. NPC navigation still uses
// the inexpensive blockers for all objects.
export function push(p, z, rad, wallsOnly = false) {
  for (let k = 0; k < 3; k++) for (const s of at(p.x, p.y)) { if (!s.tall && (wallsOnly || z >= s.top - .06)) continue;
    if (s.r) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), m = s.r + rad; if (d < m) { p.x = s.x + (d ? dx/d : 1)*m; p.y = s.y + (d ? dy/d : 0)*m; } continue; }
    const [u, v, c, n] = local(s, p.x, p.y), cu = Math.max(-s.hx, Math.min(s.hx, u)), cv = Math.max(-s.hy, Math.min(s.hy, v)); let du = u - cu, dv = v - cv, d = Math.hypot(du, dv), nu = u, nv = v; if (d >= rad) continue;
    if (d > 1e-6) { nu = cu + du/d*rad; nv = cv + dv/d*rad; } else if (s.hx - Math.abs(u) < s.hy - Math.abs(v)) nu = Math.sign(u || 1)*(s.hx + rad); else nv = Math.sign(v || 1)*(s.hy + rad);
    p.x = s.x + nu*c - nv*n; p.y = s.y + nu*n + nv*c; } }
export function floorAt(x, y, z) { let f = steep(x, y) ? gz(x, y) - 1 : gz(x, y); for (const s of at(x, y)) { if (s.tall || z < s.top - .06) continue; if (s.r) { if (Math.hypot(x - s.x, y - s.y) < s.r + .1) f = Math.max(f, s.top); } else { const [u, v] = local(s, x, y); if (Math.abs(u) < s.hx + .1 && Math.abs(v) < s.hy + .1) f = Math.max(f, s.top); } } return f; }
export const inside = (x, y, m) => at(x, y).some(s => !s.plant && (s.r ? Math.hypot(x - s.x, y - s.y) < s.r + m : (() => { const [u, v] = local(s, x, y); return Math.abs(u) < s.hx + m && Math.abs(v) < s.hy + m; })()));
// ---- the land under your feet. Steeper than 50 degrees holds nobody (as in WoW): run against it and you slip along its foot, fall on it and you slide down. It holds as long as anything within a foot's length is flat enough. Water deeper than your chest stops you
const WADE = 1.15, STEEP = 1.19175, E = .25, lean = (x, y) => [(gz(x + E, y) - gz(x - E, y))/(2*E), (gz(x, y + E) - gz(x, y - E))/(2*E)], hard = (x, y) => { const [u, v] = lean(x, y); return u*u + v*v > STEEP*STEEP; }, RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].map(q => q.map(v => v*.25)), ASIDE = [-.01, .01, -.03, .03, -.07, .07, -.15, .15];
export const steep = (x, y) => hard(x, y) && RING.every(([u, v]) => hard(x + u, y + v));
// ax, ay: where this short step began; z: the feet
export function limit(p, ax, ay, z) {
  const dx = p.x - ax, dy = p.y - ay, way = Math.hypot(dx, dy); if (way < 1e-9 && !p.air) return;
  if (p.air !== false) for (let k = 0; k < 4; k++) { const g = gz(p.x, p.y) - z; if (g <= 0) break; const [u, v] = lean(p.x, p.y), t = Math.hypot(u, v); if (t <= STEEP) break; p.x -= u/t*(g/t + 1e-4); p.y -= v/t*(g/t + 1e-4); }      // in the air you lie against the slope and it lets you through only downwards
  else if (steep(p.x, p.y) && gz(ax, ay) - gz(p.x, p.y) < .5*way && !steep(ax, ay)) { const [u, v] = lean(p.x, p.y), t = Math.hypot(u, v), x = p.x, y = p.y, k = ASIDE.find(k => !steep(x + u/t*k, y + v/t*k)); if (k === undefined) { p.x = ax; p.y = ay; } else { p.x = x + u/t*k; p.y = y + v/t*k; } }      // on foot you go down a steep slope, but neither up nor along it
  const w = deep(p.x, p.y); if (w <= WADE || w <= deep(ax, ay)) return;
  const [u, v] = lean(ax, ay), t = u*u + v*v, k = t > 1e-6 ? Math.min(0, ((p.x - ax)*u + (p.y - ay)*v)/t) : 0, x = p.x - u*k, y = p.y - v*k; if (deep(x, y) <= Math.max(WADE, deep(ax, ay))) { p.x = x; p.y = y; } else { p.x = ax; p.y = ay; } }      // along the shore
// The extra clearance belongs to a moving camera. Combat and visibility
// queries still test a single point with their original margins.
export function blocked(x, y, z, pad = 0) {
  if (z < gz(x, y) + .22 + pad) return true;
  const roofY = v => Math.max(0, Math.abs(v) - pad);
  if (x > -.5 - pad && x < 4.4 + pad && y > -.5 - pad && y < 2.7 + pad &&
      z - pad < 4.25 - roofY(y - 1.1)*1.22) return true;
  for (const s of ROOFS) {
    if (Math.abs(x - s.x) > 4 + pad || Math.abs(y - s.y) > 4 + pad) continue;
    const [u, v] = local(s, x, y);
    if (Math.abs(u) < s.hx + pad && Math.abs(v) < s.hy + pad &&
        z - s.g - pad < (4.25 - roofY(v)/s.sy*1.22)*s.sz) return true;
  }
  for (const s of GABLES) {
    if (Math.abs(x - s.x) > 14 + pad || Math.abs(y - s.y) > 14 + pad) continue;
    const [u, v] = local(s, x, y);
    if (Math.abs(u) < s.hx + .15 + pad && Math.abs(v) < s.hy + .15 + pad &&
        z - s.z0 + pad > s.ze - .3 &&
        z - s.z0 - pad < s.zr - (s.zr - s.ze)*roofY(v)/s.hy + .15) return true;
  }
  for (const s of at(x, y)) {
    if ((!s.tall && !s.plant && s.top - gz(s.x, s.y) < 1.2) ||
        (s.foot && s.r < .45) || z - pad > (s.cam ?? s.top)) continue;
    if (s.r) {
      const root = s.foot ? s.foot*Math.exp(-Math.max(0, z - pad - s.low)/.6) : 0;
      if (Math.hypot(x - s.x, y - s.y) < s.r + .15 + pad + root) return true;
    } else {
      const [u, v] = local(s, x, y);
      if (Math.abs(u) < s.hx + .15 + pad && Math.abs(v) < s.hy + .15 + pad) return true;
    }
  }
  return false;
}
// ---- what grows and lies about: [plant, x, y, turn, size]. PLANTS and HOUSES: how wide a trunk, how long a fence, where the walls of a house are
export const PLANTS = { ...read(wild).plants, ...read(extra).plants }, HOUSES = read(built).plants;
const turned = ([, x, y, deg, s = 1], u, w) => { const a = deg*Math.PI/180, c = Math.cos(a), n = Math.sin(a); return [x + (u*c - w*n)*s, y + (u*n + w*c)*s]; };
// nothing grows inside a house, a stall or a fence of the village; door steps and trodden ways stay free as well
function clear(list) {
  const boxes = PLAN.flatMap(p => (HOUSES[p[0]]?.boxes ?? []).map(([u, w, t, hx, hy]) => [...turned(p, u, w), (p[3] + t)*Math.PI/180, hx*(p[4] ?? 1), hy*(p[4] ?? 1)])), doors = PLAN.flatMap(p => (HOUSES[p[0]]?.bare ?? []).map(([u, w, r]) => [...turned(p, u, w), r*(p[4] ?? 1)]));
  const ways = PATHS.flatMap(([w, ...P]) => P.slice(1).map((b, i) => [...P[i], ...b, w/2])), off = (x, y, [a, b, c, d, w]) => { const t = Math.max(0, Math.min(1, ((x - a)*(c - a) + (y - b)*(d - b))/((c - a)**2 + (d - b)**2))); return Math.hypot(x - a - (c - a)*t, y - b - (d - b)*t) - w; };
  return list.filter(([k, x, y]) => { if (k === "camp") return true; if (open(x, y)) return false; const m = /^(oak|pine)/.test(k) ? 1.6 : /^(little|haw|gold|low)/.test(k) ? 1.1 : /^bush/.test(k) ? 1.0 : .35;
    if (k === "sign" && PLAN.some(p => p[0] === "signpost" && Math.hypot(p[1] - x, p[2] - y) < 8)) return false;
    if (doors.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + m*.6) || ways.some(s => Math.abs(s[0] - x) < 30 && Math.abs(s[1] - y) < 30 && off(x, y, s) < m)) return false;
    return !boxes.some(([bx, by, a, hx, hy]) => { const dx = x - bx, dy = y - by; if (Math.abs(dx) > 14 || Math.abs(dy) > 14) return false; return Math.abs(dx*Math.cos(a) + dy*Math.sin(a)) < hx + m && Math.abs(dy*Math.cos(a) - dx*Math.sin(a)) < hy + m; }); });
}
export const STAND = [...clear(read(stood)), ...YARD];
for (const [k, x, y, a, s = 1] of STAND) { const I = PLANTS[k], z = gz(x, y); if (!I) continue;
  if (I.r) { const t = I.top*s; add(I.top ? round(x, y, I.r*s*1.12, z + t, { plant: true, tall: t > 2.2, cam: z + t }) : round(x, y, I.r*s*1.28, z + 20, { plant: true, tall: true, cam: z + 8.5, foot: I.r*s*1.1, low: z })); }
  if (I.long) add(obb(x, y, a*180/Math.PI, I.long[0]/2*s, I.long[1]*s, z + I.long[2]*s, { plant: true })); }
// ---- the gate of the crypts (shared/gate.js): steps to walk on, walls, the giants, and its roof for the camera
{ const g = foot(gz), part = ([u0, u1, v0, v1], top, more) => add(obb(...out((u0 + u1)/2, (v0 + v1)/2), GATE.deg, (u1 - u0)/2, (v1 - v0)/2, top, more)); for (const q of STEPS) part(q, g + q[4]); for (const q of WALLS) part(q, g + 20, { tall: true, cam: g + EAVES });
  for (const [u, v, s] of GIANTS) { const [x, y] = out(u, v), z = gz(x, y); add(obb(x, y, GATE.deg, PLINTH.r*s, PLINTH.r*s, z + 20, { tall: true, cam: z + (PLINTH.h + STATUE)*s })); }
  { const [x, y] = out(0, DEEP/2); GABLES.push({ x, y, a: (GATE.deg + 90)*Math.PI/180, hx: DEEP/2, hy: WIDE, z0: g, ze: EAVES, zr: TALL }); } }
// ---- the village: walls, steps, fences, and the roofs for the camera
for (const p of PLAN) { const [k, x, y, deg, s = 1, dz] = p, I = HOUSES[k], z = dz?.z ?? gz(x, y) + (dz ?? 0); if (!I) continue;
  for (const [u, w, turn, hx, hy, top, kind] of I.boxes ?? []) add(obb(...turned(p, u, w), deg + turn, hx*s, hy*s, z + top*s, kind === "wall" ? { tall: true, cam: z + (I.roofs?.[0]?.[5] ?? 2.6)*s } : kind === "thin" ? { tall: true, cam: -9 } : {}));
  for (const [u, w, turn, hx, hy, ze, zr] of I.roofs ?? []) { const [px, py] = turned(p, u, w); GABLES.push({ x: px, y: py, a: (deg + turn)*Math.PI/180, hx: hx*s, hy: hy*s, z0: z, ze: ze*s, zr: zr*s }); } }
