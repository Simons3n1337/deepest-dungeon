// Player collision queries from the physics trial. The capsule tapers below
// the shin so a narrow lip can support the foot without catching a shoulder.
// All lengths are in metres. Only contact, never pose smoothing, decides travel.
import { GRAVITY, YARD } from "./move.js";
const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const R = YARD / 3,
  TALL = 2.027777 * YARD,
  STEP = YARD,
  POINT = 1.849399;
const SNAP = YARD / 36,
  CATCH = YARD / 12;
export const TAN = 1.19175359259421,
  FLAT = 0.6427876096865394; // of 50 degrees
export const LOW = R * POINT;
const RINGS = [0.03, 0.1, 0.2, 0.32, 0.45].map((h) => [h, h / POINT - 0.004]),
  TIGHT = 0.012,
  NEAR = 0.31,
  PATCH = 0.125; // POINT: how steep the foot is (61.6 degrees), LOW: how high it reaches, SNAP: how far you are drawn down to the ground. CATCH: how far beside the point an edge may be to land on it. TIGHT: so much overlap is no overlap

// Visible height above the support point. The mover and remote playback
// share this decay. A continuous hillside needs no smoothing.
export function stepLift(lift, distance, dz, wasAir, air, dt) {
  if (!wasAir) {
    if (Math.abs(dz) > TAN * distance + .0001) lift += dz;
  } else if (!air) lift = Math.min(0, lift + dz);
  return decay(Math.max(-.35,Math.min(.25,lift)), dt);
}

function decay(lift, dt) {
  return Math.abs(lift) < 1e-6 ? 0 : lift * Math.exp(-dt * 25);
}

export function makeContacts(ground, constrain = () => {}, cell = 1) {
  const grid = new Map();
  let triangleId = 0;
  const key = (i, j) => (i + 4096) * 8192 + j + 4096,
    F = Math.floor;
  const blocks = new Map(),
    hands = new Map();
  let hand = [],
    mark = 0,
    hx = NaN,
    hy = NaN;
  // pos: x, y, z of every corner; idx: three corners per triangle, seen anticlockwise from outside
  function add(pos, idx) {
    if (queried) {
      resting = new WeakMap();
      queried = false;
    }
    hx = NaN;
    blocks.clear();
    hands.clear();
    for (let q = 0; q < idx.length; q += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => {
          const o = idx[q + k] * 3;
          return [pos[o], pos[o + 1], pos[o + 2]];
        }),
        u = b.map((v, i) => v - a[i]),
        w = c.map((v, i) => v - a[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        l = len(...n);
      if (l < 1e-9) continue;
      const X = [a[0], b[0], c[0]],
        Y = [a[1], b[1], c[1]],
        t = {
          p: [a, b, c],
          nx: n[0] / l,
          ny: n[1] / l,
          nz: n[2] / l,
          x0: Math.min(...X),
          x1: Math.max(...X),
          y0: Math.min(...Y),
          y1: Math.max(...Y),
          lo: Math.min(a[2], b[2], c[2]),
          hi: Math.max(a[2], b[2], c[2]),
          m: 0,
          id: triangleId++
        };
      t.walk = t.nz >= FLAT;

      for (let i = F(t.x0 / cell); i <= F(t.x1 / cell); i++)
        for (let j = F(t.y0 / cell); j <= F(t.y1 / cell); j++) {
          const k = key(i, j);
          let g = grid.get(k);
          if (!g) grid.set(k, (g = []));
          g.push(t);
        }
    }
  }
  // the triangles round a place, always in the same order. Every square metre keeps the list of what is in it and just beside it, for all players together; hands: the few within reach of every eighth of a metre
  function block(i, j) {
    const k = key(i, j);
    let b = blocks.get(k);
    if (!b) {
      mark++;
      b = [];
      for (let a = F((i - NEAR) / cell); a <= F((i + 1 + NEAR) / cell); a++)
        for (let c = F((j - NEAR) / cell); c <= F((j + 1 + NEAR) / cell); c++)
          for (const t of grid.get(key(a, c)) ?? [])
            if (t.m !== mark) {
              t.m = mark;
              if (t.x1 > i - NEAR && t.x0 < i + 1 + NEAR && t.y1 > j - NEAR && t.y0 < j + 1 + NEAR) b.push(t);
            }
      b.sort((a, b) => a.id - b.id);
      if (blocks.size >= 16000) blocks.clear();
      blocks.set(k, b);
    }
    return b;
  }
  function near(x, y, r, lo, hi, out = []) {
    const i = F(x / PATCH),
      j = F(y / PATCH);
    if (i !== hx || j !== hy) {
      hx = i;
      hy = j;
      const k = (i + 32768) * 65536 + j + 32768;
      hand = hands.get(k);
      if (!hand) {
        if (hands.size > 20000) hands.clear();
        const a = i * PATCH - NEAR,
          b = (i + 1) * PATCH + NEAR,
          c = j * PATCH - NEAR,
          d = (j + 1) * PATCH + NEAR;
        hand = block(F(x), F(y)).filter((t) => t.x1 > a && t.x0 < b && t.y1 > c && t.y0 < d);
        hands.set(k, hand);
      }
    }
    if (r > NEAR) throw new Error("near() reaches " + NEAR + " m at most");
    out.length = 0;
    for (const t of hand)
      if (t.hi > lo && t.lo < hi && t.x1 > x - r && t.x0 < x + r && t.y1 > y - r && t.y0 < y + r) out.push(t);
    return out;
  }
  // closest point of a flat polygon (x, y of its corners) to x, y: [distance, x, y]
  const spot = [0, 0, 0];
  function closest(P, x, y) {
    let best = 1e18,
      bx = 0,
      by = 0,
      pos = 0,
      neg = 0;
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i],
        b = P[i + 1 === n ? 0 : i + 1],
        ex = b[0] - a[0],
        ey = b[1] - a[1],
        l = ex * ex + ey * ey,
        s = ex * (y - a[1]) - ey * (x - a[0]);
      if (s > 1e-12) pos++;
      else if (s < -1e-12) neg++;
      const k = l ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l)) : 0,
        qx = a[0] + ex * k,
        qy = a[1] + ey * k,
        d = (x - qx) * (x - qx) + (y - qy) * (y - qy);
      if (d < best) {
        best = d;
        bx = qx;
        by = qy;
      }
    }
    if (n > 2 && !(pos && neg) && (pos || neg)) {
      spot[0] = 0;
      spot[1] = x;
      spot[2] = y;
    } else {
      spot[0] = Math.sqrt(best);
      spot[1] = bx;
      spot[2] = by;
    }
    return spot;
  }
  // Clip a triangle to two heights. Each plane can introduce at most two
  // intersections. The caller consumes this scratch polygon immediately.
  const cuts = Array.from({ length: 4 }, () => [0, 0, 0]);
  const lower = [],
    upper = [];
  function slab(P, lo, hi) {
    let count = 0;
    for (let pass = 0; pass < 2; pass++) {
      const z = pass ? hi : lo,
        sign = pass ? -1 : 1,
        Q = pass ? upper : lower;
      Q.length = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[i],
          b = P[i + 1 === P.length ? 0 : i + 1];
        const da = (a[2] - z) * sign,
          db = (b[2] - z) * sign;
        if (da >= 0) Q.push(a);
        if (da * db < 0) {
          const k = da / (da - db),
            v = cuts[count++];
          v[0] = a[0] + (b[0] - a[0]) * k;
          v[1] = a[1] + (b[1] - a[1]) * k;
          v[2] = z;
          Q.push(v);
        }
      }
      P = Q;
      if (!P.length) return P;
    }
    return P;
  }
  const level = (t, x, y) => t.p[0][2] - (t.nx * (x - t.p[0][0]) + t.ny * (y - t.p[0][1])) / t.nz;
  const lean = (x, y) => {
    const e = 0.05,
      gx = (ground(x + e, y) - ground(x - e, y)) / (2 * e),
      gy = (ground(x, y + e) - ground(x, y - e)) / (2 * e);
    return [gx, gy, len(gx, gy)];
  };

  // how far the body at x, y, z sticks into something sideways: the deepest place, as [depth, direction x, direction y]
  // aloft: in the air, where edges push the slanted foot aside; on the ground it rests on them
  let aloft = false;
  const L1 = [],
    L2 = [],
    L3 = [];
  function deepest(x, y, z) {
    let deep = 1e-6,
      dx = 0,
      dy = 0;
    const lo = z + 0.05,
      hi = z + TALL - 0.05,
      low = z + LOW;
    const take = (P, r, t) => {
      const [d, qx, qy] = closest(P, x, y);
      if (r - d <= deep) return;
      if (d > 1e-7) {
        dx = (x - qx) / d;
        dy = (y - qy) / d;
        deep = r - d;
      } else {
        const l = len(t.nx, t.ny);
        if (l < 0.05) return;
        dx = t.nx / l;
        dy = t.ny / l;
        deep = Math.min(r, 0.05);
      }
    };
    for (const t of near(x, y, R, lo, hi, L1)) {
      const d = closest(t.p, x, y)[0];
      if (R - d <= deep) continue;
      if (aloft && t.walk && d && t.lo < low) {
        const qx = spot[1],
          qy = spot[2],
          r = Math.min(R, (level(t, qx, qy) - z) / POINT);
        if (r - d > deep) {
          deep = r - d;
          dx = (x - qx) / d;
          dy = (y - qy) / d;
        }
      }
      if (t.hi > low) {
        const P = t.lo >= low && t.hi <= hi ? t.p : slab(t.p, low, hi);
        if (P.length) take(P, R, t);
      }
      if (!t.walk && t.lo < low)
        for (const [h, r] of RINGS) {
          if (r - d <= deep || t.lo > z + h || t.hi < z + h) continue;
          const Q = slab(t.p, z + h - 1e-7, z + h + 1e-7);
          if (Q.length) take(Q, r, t);
        }
    }
    return deep > 2e-6 ? [deep, dx, dy] : null;
  }
  // how far the head sticks into something level above it
  function above(x, y, z) {
    let deep = 0;
    const top = z + TALL - 0.05;
    for (const t of near(x, y, 0.2, z + LOW, top, L2)) {
      if (Math.abs(t.nz) < 0.2) continue;
      const [d, qx, qy] = closest(t.p, x, y);
      if (d > 0.2) continue;
      const h = level(t, qx, qy);
      if (h > z + LOW && h < top && top - h > deep) deep = top - h;
    }
    return deep;
  }
  const jam = (x, y, z) => {
      const d = deepest(x, y, z);
      return Math.max(d ? d[0] : 0, above(x, y, z));
    },
    fits = (x, y, z) => jam(x, y, z) <= TIGHT;
  // Slide out of everything solid. What cannot be is undone, but never a move that leaves you with as much room as before or more: so nothing can hold you for good.
  function push(S, z, ox, oy, oz) {
    const rx = S.x,
      ry = S.y;
    let d = null,
      best = 9,
      bx = rx,
      by = ry;
    for (let k = 0; k < 9; k++) {
      d = deepest(S.x, S.y, z);
      if (!d) break;
      if (d[0] < best) {
        best = d[0];
        bx = S.x;
        by = S.y;
      }
      if (k === 8) break;
      const s = k < 4 ? 1 : 0.5;
      S.x += d[1] * (d[0] * s + 1e-5);
      S.y += d[2] * (d[0] * s + 1e-5);
    }
    if (d && d[0] > TIGHT) {
      S.x = bx;
      S.y = by;
      d[0] = best;
    } /* no way out in one go: the best place on the way */
    const now = Math.max(d ? d[0] : 0, above(S.x, S.y, z));
    if (now <= TIGHT || ox === undefined) return now <= TIGHT;
    const was = Math.max(TIGHT, jam(ox, oy, oz));
    if (now <= was) return true;
    if (jam(rx, ry, z) <= was) {
      S.x = rx;
      S.y = ry;
      return true;
    }
    return false;
  }
  // being pushed aside never moves you further than you were moving anyway: no jerks
  function calm(S, z, ox, oy, most) {
    const dx = S.x - ox,
      dy = S.y - oy,
      m = len(dx, dy);
    if (m <= most) return;
    const was = jam(ox, oy, z);
    if (was > 0.03) return;
    const k = most / m,
      x = ox + dx * k,
      y = oy + dy * k;
    if (jam(x, y, z) <= Math.max(TIGHT, was)) {
      S.x = x;
      S.y = y;
    } else {
      S.x = ox;
      S.y = oy;
    }
  }
  // the walkable surface straight below, no higher than top: its height, and in under[] which way it faces
  const under = [0, 0, 1];
  function floor(x, y, top) {
    let z = -1e9;
    const g = ground(x, y);
    if (g <= top + 1e-6) {
      const [gx, gy, t] = lean(x, y);
      if (t <= TAN) {
        z = g;
        const l = len(gx, gy, 1);
        under[0] = -gx / l;
        under[1] = -gy / l;
        under[2] = 1 / l;
      }
    }
    for (const t of near(x, y, 1e-6, -1e9, top + 1e-5, L3)) {
      if (!t.walk || closest(t.p, x, y)[0] > 0) continue;
      const h = level(t, x, y);
      if (h <= top + 1e-6 && h > z) {
        z = h;
        under[0] = t.nx;
        under[1] = t.ny;
        under[2] = t.nz;
      }
    }
    return z;
  }
  // The height of the point when you stand here, or null. Edges count up to the height top; beside an edge the point hangs lower, as deep as the slant of the foot lets it. reach: how far beside the point
  function support(x, y, top, reach = R, maxFoot = top) {
    const zc = floor(x, y, maxFoot),
      E = [];
    for (const t of near(x, y, reach, zc, top + 1e-5, L3)) {
      if (!t.walk || t.lo > top) continue;
      const [d, qx, qy] = closest(t.p, x, y);
      if (!d || d >= reach) continue;
      const h = level(t, qx, qy),
        z = h - d * POINT;
      if (h <= top + 1e-6 && z <= maxFoot + 1e-6 && z > zc + 1e-9) E.push([z, t.id]);
    }
    for (const e of E.sort((a, b) => b[0] - a[0] || a[1] - b[1])) if (fits(x, y, e[0])) return e[0];
    return zc > -1e8 ? zc : null;
  }
  function ceiling(x, y, z, up) {
    let c = up;
    for (const t of near(x, y, 0.2, z - 0.05, z + up, L2)) {
      if (Math.abs(t.nz) < 0.2) continue;
      const [d, qx, qy] = closest(t.p, x, y);
      if (d > 0.2) continue;
      const h = level(t, qx, qy) - z;
      if (h > -0.05 && h < c) c = Math.max(0, h);
    }
    return c;
  }

  // Static geometry. Reuse an idle stance only while the same mover is
  // still at the last verified contact, including after a reconciliation.
  let resting = new WeakMap(),
    queried = false;
  // Resolve the proposed tick against the terrain and against solids. Keep
  // the true support height in z. lift is only used for the rendered body.
  function travel(S, dt) {
    queried = true;
    const { x, y, z } = S,
      flying = S.air;
    const idle = !flying && !S.vx && !S.vy;
    const saved = resting.get(S);
    if (idle && saved && saved.x === x && saved.y === y && saved.z === z) {
      S.lift = decay(S.lift || 0, dt);
      return;
    }
    if (saved) resting.delete(S);
    const ix = x + S.vx * dt,
      iy = y + S.vy * dt;
    const budget = len(ix - x, iy - y) * 1.02 + 0.002;
    S.x = ix;
    S.y = iy;
    constrain(S, x, y, z);
    const proposedX = S.x,
      proposedY = S.y;
    aloft = flying;
    if (flying) fly(S, dt, x, y, z, budget);
    else walk(S, x, y, z, budget);
    aloft = false;
    if (S.x !== proposedX || S.y !== proposedY) constrain(S, x, y, S.z);
    if (idle && !S.air && S.x === x && S.y === y && S.z === z) resting.set(S, { x, y, z });
    if (S.loose && S.air) {
      // Falling off a ledge or hitting a ceiling removes only the component
      // pointing into the wall. A normal jump retains its original momentum.
      const dx = S.x - ix,
        dy = S.y - iy,
        d2 = dx * dx + dy * dy;
      if (d2 > 4e-10) {
        const into = Math.min(0, (S.vx * dx + S.vy * dy) / d2);
        S.vx -= dx * into;
        S.vy -= dy * into;
      }
    }
    S.lift = stepLift(S.lift || 0, len(S.x-x,S.y-y), z-S.z, flying, S.air, dt);
  }

  function walk(S, x, y, z, budget) {
    let f = support(S.x, S.y, z + STEP);
    const tx = S.x,
      ty = S.y;
    if (!push(S, Math.max(z, f ?? z), x, y, z)) {
      S.x = x;
      S.y = y;
    }
    calm(S, z, x, y, budget);
    if (S.x !== tx || S.y !== ty) f = support(S.x, S.y, z + STEP);
    const dz = f === null ? -Infinity : f - z;
    if (dz < -len(S.x - x, S.y - y) * POINT - SNAP) {
      // A concave corner can support a player where neither face alone can.
      if (S.wedge && len(S.x - x, S.y - y) < 1e-3) return;
      S.air = S.loose = true;
      S.vz = S.wedge = 0;
      return;
    }
    if (
      (dz > 0 && ceiling(S.x, S.y, z + TALL, dz) < dz - 1e-6) ||
      (Math.abs(dz) > 1e-9 && jam(S.x, S.y, f) > Math.max(TIGHT, jam(S.x, S.y, z)))
    ) {
      S.x = x;
      S.y = y;
      return;
    }
    S.z = f;
    S.wedge = 0;
  }

  function land(S, height) {
    S.z = height;
    S.air = S.loose = false;
    S.vz = S.wedge = 0;
  }

  function fly(S, dt, x, y, z, budget) {
    if (!push(S, z, x, y, z)) {
      S.x = x;
      S.y = y;
    }
    calm(S, z, x, y, budget);
    let dz = S.vz * dt - (GRAVITY / 2) * dt * dt;
    S.vz -= GRAVITY * dt;
    if (dz > 0) {
      const room = ceiling(S.x, S.y, z + TALL, dz);
      if (room < dz) {
        dz = room;
        S.vz = 0;
        S.loose = S.bumped = true;
      }
    }
    let g = floor(S.x, S.y, z + LOW);
    if (g > z + 1e-6 && jam(S.x, S.y, g) > Math.max(TIGHT, jam(x, y, z))) {
      S.x = x;
      S.y = y;
      g = floor(x, y, z + LOW);
    }
    if (g >= z + dz) {
      // Running into an uphill surface can end a jump before the apex.
      const into = S.vx * under[0] + S.vy * under[1] + S.vz * under[2];
      if ((dz <= 0 || into < 0) && (g >= z || fits(S.x, S.y, g))) return land(S, g);
      dz = g - z;
    } else if (dz <= 0) {
      const edge = support(S.x, S.y, z + LOW, CATCH);
      if (edge !== null && edge >= z + dz && fits(S.x, S.y, edge)) return land(S, edge);
    }
    S.z = z + dz;
    const px = S.x,
      py = S.y;
    if (S.z < ground(px, py)) constrain(S, px, py, S.z);
    if (!push(S, S.z, px, py, z)) {
      S.x = px;
      S.y = py;
      S.z = z;
      if (dz > 0) {
        S.vz = 0;
        S.loose = S.bumped = true;
      }
    } else {
      const dx = S.x - px,
        dy = S.y - py,
        k = Math.max(budget, 0.03) / len(dx, dy);
      if (k < 1 && fits(px + dx * k, py + dy * k, z)) {
        S.x = px + dx * k;
        S.y = py + dy * k;
        S.z = z;
      }
    }
    S.z = Math.max(S.z, ground(S.x, S.y));
    S.wedge = dz < 0 && z - S.z < 0.1 * dt ? (S.wedge || 0) + 1 : 0;
    if (S.wedge >= 38) {
      land(S, S.z);
      S.wedge = 1;
    }
  }

  // Collect triangles once along a view segment. This uses the existing
  // metre grid without changing the last foot query or its support cache.
  function along(a, b, pad, out = []) {
    const x0 = Math.min(a.x, b.x) - pad, x1 = Math.max(a.x, b.x) + pad;
    const y0 = Math.min(a.y, b.y) - pad, y1 = Math.max(a.y, b.y) + pad;
    const z0 = Math.min(a.z, b.z) - pad, z1 = Math.max(a.z, b.z) + pad;
    out.length = 0;
    mark++;
    for (let i = F(x0 / cell); i <= F(x1 / cell); i++)
      for (let j = F(y0 / cell); j <= F(y1 / cell); j++) {
        const list = grid.get(key(i, j));
        if (!list) continue;
        for (const t of list) {
          if (t.m === mark) continue;
          t.m = mark;
          if (t.x1 >= x0 && t.x0 <= x1 && t.y1 >= y0 && t.y0 <= y1 && t.hi >= z0 && t.lo <= z1)
            out.push(t);
        }
      }
    return out;
  }

  return { add, travel, support, floor, fits, ceiling, along };
}
