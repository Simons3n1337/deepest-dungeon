// What you can bump into. Blender-style coordinates: x right, y away, z up.
const box = (x0, y0, x1, y1, top, base = -9) => ({ x: (x0 + x1)/2, y: (y0 + y1)/2, a: 0, hx: Math.abs(x1 - x0)/2, hy: Math.abs(y1 - y0)/2, top, base });
const obb = (x, y, deg, hx, hy, top) => ({ x, y, a: deg*Math.PI/180, hx, hy, top, base: -9 }), round = (x, y, r, top) => ({ x, y, r, top, base: -9 });
const wall = (x0, y0, x1, y1, top) => obb((x0 + x1)/2, (y0 + y1)/2, Math.atan2(y1 - y0, x1 - x0)*180/Math.PI, Math.hypot(x1 - x0, y1 - y0)/2, .07, top);
export const gz = (x, y) => { const hd = Math.hypot(Math.max(-.13 - x, x - 3.95, 0), Math.max(-.13 - y, y - 2.35, 0)), td = Math.max(0, Math.hypot(x - 7.9, y - 2.6) - .4), far = Math.max(0, Math.hypot(x - .5, y + 1) - 8);
  return .075*Math.exp(-hd/.30) + .12*Math.exp(-td/.45) + .035*Math.sin(x*1.7 + 1)*Math.cos(y*1.3) - .02 + far*.028*(1 + Math.sin(x*.35 + y*.2 + 2)) + 3.6*Math.exp(-(((x + .5)/11)**2 + ((y - 29)/8)**2)); };
const R = 30;
export const SOLIDS = [box(-.13, -.13, 3.95, 2.33, 9), wall(-.16, .60, -1.76, .64, 1.25), wall(-1.76, .64, -3.42, .90, 1.25), wall(-3.42, .90, -5.0, 1.40, 1.25), round(.66, -.62, .30, .87), obb(-3.05, -.42, -22, .44, .33, .74), obb(2.72, -.62, 7, .44, .36, .66), obb(3.52, -.92, -21, .35, .28, .47), round(-1.75, -1.30, .10, 9), round(7.9, 2.6, .46, 9), round(-.4, 30, 2.05, 20), round(6.2, 32, 1.45, 20),
  box(-9.8, R, -5.55, R + 1.1, 20), box(-5.55, R, -4.5, R + 1.1, 20), box(-2.75, R, -1.85, R + 1.1, 20), box(1.7, 30.4, 5.95, 31.5, 20)];
const local = (s, x, y) => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return [dx*c + dy*n, dy*c - dx*n, c, n]; };
export function push(p, z, rad) {                                        // slide out of anything solid; low things can be stood on
  for (let k = 0; k < 3; k++) for (const s of SOLIDS) { if (z >= s.top - .06) continue;
    if (s.r) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1e-6, m = s.r + rad; if (d < m) { p.x = s.x + dx/d*m; p.y = s.y + dy/d*m; } continue; }
    const [u, v, c, n] = local(s, p.x, p.y), cu = Math.max(-s.hx, Math.min(s.hx, u)), cv = Math.max(-s.hy, Math.min(s.hy, v)); let du = u - cu, dv = v - cv, d = Math.hypot(du, dv), nu = u, nv = v; if (d >= rad) continue;
    if (d > 1e-6) { nu = cu + du/d*rad; nv = cv + dv/d*rad; } else if (s.hx - Math.abs(u) < s.hy - Math.abs(v)) nu = Math.sign(u || 1)*(s.hx + rad); else nv = Math.sign(v || 1)*(s.hy + rad);
    p.x = s.x + nu*c - nv*n; p.y = s.y + nu*n + nv*c; } }
export function floorAt(x, y, z) { let f = gz(x, y); for (const s of SOLIDS) { if (s.top > 3 || z < s.top - .06) continue; if (s.r) { if (Math.hypot(x - s.x, y - s.y) < s.r + .1) f = Math.max(f, s.top); } else { const [u, v] = local(s, x, y); if (Math.abs(u) < s.hx + .1 && Math.abs(v) < s.hy + .1) f = Math.max(f, s.top); } } return f; }
export function blocked(x, y, z) {                                       // for the camera: inside the ground, the house and roof, walls or trunk
  if (z < gz(x, y) + .22) return true; if (x > -.5 && x < 4.4 && y > -.5 && y < 2.7 && z < 4.25 - Math.abs(y - 1.1)*1.22) return true;
  return SOLIDS.some(s => { if (s.top < 1.2 || z > (s.top > 15 ? 8.5 : s.top > 3 ? 2.6 : s.top)) return false; if (s.r) return Math.hypot(x - s.x, y - s.y) < s.r + .15; const [u, v] = local(s, x, y); return Math.abs(u) < s.hx + .15 && Math.abs(v) < s.hy + .15; }); }
