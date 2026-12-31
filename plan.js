// What stands in the village: [piece, x, y, degrees, size, z]. The front of every piece looks towards -y before it is turned. z: a number is added to the ground, { z: 4.2 } is a height of its own.
import { WAY } from "./shared/gate.js";
export const BARE = [];      // trodden places without grass: [x, y, radius], filled in by village.js
const row = (piece, L, pts, wob = .06) => pts.slice(1).flatMap(([x1, y1], i) => { const [x0, y0] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(d/L)), a = Math.atan2(y1 - y0, x1 - x0); return Array.from({ length: n }, (_, k) => { const t = (k + .5)/n, w = Math.sin(k*2.7 + x0*3.1 + y0)*wob; return [piece, x0 + (x1 - x0)*t - Math.sin(a)*w, y0 + (y1 - y0)*t + Math.cos(a)*w, a*180/Math.PI + (k*7 % 3 - 1)*1.2 + (k % 2 ? 180 : 0), d/n/L]; }); });      // a fence from corner to corner
// trodden ways: [width, points...]
export const PATHS = [WAY, [1.5, [-85.2, 170.0], [-82.0, 166.8], [-77.5, 163.0]], [1.2, [-56.3, 171.7], [-59.5, 169.4], [-65.5, 164.6]], [1.2, [-63.9, 180.2], [-66.0, 176.6], [-71.5, 173.4]], [1.3, [-76.7, 147.7], [-73.0, 149.0], [-68.0, 150.0]], [2.4, [-78.9, 152.1], [-77.0, 155.4], [-74.0, 160.6]], [1.2, [-102.1, 169.7], [-98.0, 168.4], [-95.4, 164.4], [-94.0, 160.0]], [1.2, [-56.6, 153.9], [-58.0, 157.0], [-60.6, 161.4]], [1.4, [-54.4, 140.2], [-56.6, 143.2], [-60.4, 143.6], [-65.0, 143.0]],
  [2.0, [-46.6, 187.2], [-53.0, 185.2], [-58.4, 180.0], [-61.8, 174.2], [-67.0, 168.4]], [1.0, [-60.4, 178.6], [-56.0, 183.4], [-50.0, 181.0], [-48.6, 178.8]], [1.4, [-46.6, 186.6], [-42.0, 182.6], [-36.0, 183.4], [-29.4, 188.0], [-26.4, 188.4]], [1.5, [59.4, 198.8], [58.6, 192.0], [52.0, 180.0], [48.0, 168.0], [47.0, 160.0]], [1.3, [161.6, 197.6], [162.4, 194.0], [165.8, 191.2]], [1.2, [166.0, 191.2], [170.6, 189.6], [175.6, 192.0], [180.0, 196.0]]];
// what grows on the fields, along the furrows of the painted ground (shaders.js: ridges every 2*PI/5.7 m, lying 8 degrees to x). [x, y, half width, half depth, degrees] like in land.json
const crop = (piece, [cx, cy, hx, hy, deg], from, to, every = 1, L = 3.1, gap = .06) => { const a = deg*Math.PI/180, out = [], R = q => (Math.sin(q*127.1 + cx*3.7)*43758.5453 % 1 + 1) % 1; let id = 0;
  for (let k = -260; k < 260; k++) { if ((k + 520) % every) continue; for (let i = -9; i <= 9; i++) { const x = cx + i*L + (k % 2)*L*.4, y = (.139*x - (Math.PI/2 + 2*Math.PI*k)/5.7)/.990, dx = x - cx, dy = y - cy, u = dx*Math.cos(a) + dy*Math.sin(a), v = dy*Math.cos(a) - dx*Math.sin(a); id++; if (Math.abs(u) > hx - 2.2 || Math.abs(v) > hy - 1.4 || v/hy < from || v/hy > to || R(id) < gap) continue; out.push([piece, x, y, 8 + (R(id*1.7) - .5)*4 + (R(id*2.3) < .5 ? 180 : 0), .88 + .24*R(id*3.1)]); } } return out; };
const FIELD = [[8, 176, 13, 17, 8], [36, 180, 11, 15, 4], [62, 172, 12, 16, -6], [24, 214, 15, 10, 6], [-22, 186, 10, 14, 14]], clear = (L, ...P) => L.filter(([, x, y]) => P.every(([u, v, r]) => Math.hypot(x - u, y - v) > r));
export const PLAN = [
  // houses
  ["inn", -88, 174.5, 61], ["smithy", -81, 148, 124], ["barn", -42, 192, 316], ["chapel", -50, 132, 208], ["cottage1", -53, 174, 298], ["cottage2", -62, 184.5, 338], ["cottage3", -106, 171, 84], ["cottage4", -54, 151.5, 227], ["mill", 58, 203, 20], ["fisher", 166.8, 197, 262],
  // the green
  ["well", -63.2, 168.6, 307], ["stall1", -67.0, 175.6, 278], ["stall2", -62.6, 156.6, 172], ["notice", -74.6, 157.0, 135], ["signpost", -66.3, 158.4, 15], ["lamppost", -74.9, 166.6, 200], ["lamppost", -57.2, 164.9, 190], ["lamppost", -64.2, 143.5, 175], ["lamppost", -79.9, 188.0, 15], ["lamppost", -91.5, 162.6, 270],
  ["benchtable", -79.2, 167.0, 58], ["benchtable", -82.4, 164.6, 71], ["trough", -79.4, 181.6, 72], ["barrels", -57.4, 182.6, 60], ["crates", -64.6, 172.6, 285],
  // behind and between the houses
  ["woodpile", -47.2, 177.4, 118], ["chop", -49.0, 179.8, 40], ["cart", -52.6, 188.2, 250], ["haystack", -52.0, 197.0, 0], ["haystack", -55.6, 199.4, 70, .82], ["haystack", -47.8, 200.8, 200, .9], ["barrels", -88.8, 145.6, 40], ["crates", -75.0, 144.0, 118], ["woodpile", -84.0, 141.6, 304], ["chop", -86.6, 140.6, 10],
  ["washing", -97.6, 178.8, 80], ["hives", -48.4, 153.6, 60], ["hives", -47.2, 151.0, 80], ["patch", -48.0, 153.6 - 6.4, 30], ["patch", -45.6, 168.2, 28], ["patch", -43.9, 171.4, 28], ["patch", -101.6, 163.2, 84],
  ...row("fence1", 2.4, [[-49.4, 165.3], [-43.6, 164.4], [-40.2, 171.4], [-42.6, 174.6]]), ...row("fence1", 2.4, [[-51.8, 155.6], [-46.0, 157.4], [-43.6, 152.6], [-44.8, 144.8], [-50.6, 145.4]]), ...row("fence1", 2.4, [[-100.0, 166.6], [-98.6, 161.6], [-104.6, 160.0]]),
  // the churchyard
  ...row("fence3", 2.6, [[-57.4, 141.6], [-60.2, 135.8], [-56.4, 125.2], [-48.6, 121.4]]), ...row("fence3", 2.6, [[-46.0, 121.8], [-40.2, 128.6], [-43.0, 138.6], [-50.6, 143.6]]),
  // the old fields
  ...row("fence2", 3.0, [[-30.0, 172.8], [-14.2, 174.0], [-11.2, 199.0], [-30.0, 200.6]]), ...row("fence2", 3.0, [[-30.0, 200.6], [-29.5, 189.4]]), ["gate", -29.4, 188.0, 92], ...row("fence2", 3.0, [[-29.3, 186.6], [-30.0, 172.8]]),
  ...clear(crop("stubble", FIELD[4], -1, 1, 1), [-21.5, 187, 1.2]), ...clear(crop("stook", FIELD[4], -1, 1, 4, 4.6, .22), [-21.5, 187, 2.6], [-28, 188, 3]), ...clear(crop("rowcab", FIELD[0], -1, .30, 2), [9, 177, 1.6]), ...clear(crop("rowpum", FIELD[1], -.45, 1, 2, 3.4, .12), [36, 181, 1.6]), ...crop("stubble", FIELD[2], -1, 1, 1), ...crop("stook", FIELD[2], -1, .8, 4, 5.2, .3), ...crop("rowcab", FIELD[3], -1, -.1, 2, 3.1, .2),
  ["scarecrow", -21.5, 187, 250], ["scarecrow", 9, 177, 200], ["scarecrow", 36, 181, 150],
  ...row("fence2", 3.0, [[-4.0, 158.0], [22.6, 161.6]]), ...row("fence2", 3.0, [[49.6, 155.0], [73.0, 157.4]]), ["haystack", -2.6, 196.4, 0], ["haystack", 1.4, 198.4, 120, .8],
  // the mill
  ["cart", 64.4, 197.4, 300], ["lamppost", 53.6, 196.6, 200], ["woodpile", 63.8, 205.4, 110], ["crates", 55.0, 198.2, 25],
  // the fisher's place
  ["pier", 165.6, 191.0, 270, 1, { z: 4.22 }], ["boat", 160.2, 188.4, 84, 1, { z: 3.42 }], ["boat", 167.6, 187.2, 238, .94], ["fishrack", 169.0, 202.8, 262], ["fishrack", 167.4, 205.6, 250], ["barrels", 169.4, 191.6, 200], ["lamppost", 176.4, 194.4, 180]];
