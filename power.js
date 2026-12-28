// Weight in the blows, laid over the animation session's moves without changing them: when each part of a swing happens, the blade biting for a moment, and the body giving way when hit.
import { swingTime } from "./combat.js";
import { BONES } from "./chars.js";
const HEFT = { sword1: 1, axe: 1.18, mace: 1.4 };
export function power(crowd, p) {
  if (p.power) return; const step = p.step.bind(p), w = p.power = { act: null, last: 0, wall: 0, stop: 0, hit: null };
  p.bite = s => { w.stop = Math.max(w.stop, s); };                                   // the blade stops in what it met
  p.recoil = (k, dir) => { w.hit = { t: 0, k, x: Math.sin(dir), z: -Math.cos(dir) }; };   // dir = the way the blow travels
  p.step = (dt, x, y, z, h, speed, air, back, body = 0, full = true) => {
    if (p.act !== w.act || p.at < w.last - 1e-6) { w.act = p.act; w.wall = 0; w.stop = 0; }
    if (p.act && p.act !== "fall" && dt) { let d = dt; if (w.stop > 0) { const s = Math.min(w.stop, dt); w.stop -= s; d = dt - s*.94; }
      const before = w.wall; w.wall += d; const f = swingTime(p.act, HEFT[p.holding] ?? 1), want = f ? f(w.wall) - f(before) : d; p.at += want - dt; }   // step() itself adds dt
    step(dt, x, y, z, h, speed, air, back, body, full); w.act = p.act; w.last = p.at;
    const q = w.hit; if (!q) return; q.t += dt; if (q.t > .42) { w.hit = null; return; } if (!full || p.act === "fall") return;
    const t = q.t, a = q.k*(t < .045 ? t/.045 : Math.exp(-(t - .045)*9)*Math.cos((t - .045)*9.5)), K = crowd.kinds[p.sex], I = K.I, F = K.flat, D = crowd.bones._texture._bufferView, base = p.row*BONES*12;
    // spine first, head last: each joint carries everything above it
    const below = K.below ??= {}; for (const [n, k] of [["spine_01", .30], ["spine_02", .30], ["spine_03", .25], ["neck_01", .45]]) { const i = I[n]; if (i === undefined) continue;
      const set = below[n] ??= (() => { const o = []; for (let b = 0; b < K.nb; b++) { let c = b; while (c > 0 && c !== i) c = K.parent[c]; if (c === i) o.push(b); } if (n !== "neck_01") o.push(61, 63); return o; })();
      const o = base + i*12, c = [0, 1, 2].map(r => D[o + r*4]*F[i*3] + D[o + r*4 + 1]*F[i*3 + 1] + D[o + r*4 + 2]*F[i*3 + 2] + D[o + r*4 + 3]), g = a*k, s = Math.sin(g), co = Math.cos(g), ux = q.z, uz = -q.x, v = 1 - co;
      const R = [co + ux*ux*v, -uz*s, ux*uz*v, uz*s, co, -ux*s, ux*uz*v, ux*s, co + uz*uz*v];
      for (const b of set) { const m = base + b*12; for (let j = 0; j < 4; j++) { const X = D[m + j] - (j === 3 ? c[0] : 0), Y = D[m + 4 + j] - (j === 3 ? c[1] : 0), Z = D[m + 8 + j] - (j === 3 ? c[2] : 0); for (let r = 0; r < 3; r++) D[m + r*4 + j] = R[r*3]*X + R[r*3 + 1]*Y + R[r*3 + 2]*Z + (j === 3 ? c[r] : 0); } } }
  };
}
