// Coordinates match the island (z is up). All distances are metres.
// No camera state is sent to the server or applied to player motion.
import { blocked } from "./solids.js";
import { terrain } from "./shared/island.js";
import { landHeight } from "./footing.js";

export const DEFAULT_DISTANCE = 5.6,
  MAX_DISTANCE = 14,
  FIRST_PERSON = 0.75;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export function readDistance(value) {
  if (value == null || String(value).trim() === "" || !Number.isFinite(+value)) return DEFAULT_DISTANCE;
  return clamp(+value, 0, MAX_DISTANCE);
}
export function wheelDistance(distance, delta) {
  if (!delta) return distance;
  return clamp(delta > 0 ? distance * 1.14 + 0.25 : distance * 0.877 - 0.25, 0, MAX_DISTANCE);
}

// Clip a moving lens to the space around each triangle. Both faces count.
// The two parallel planes protect the surface, and three edge planes leave
// room under an arch. Bound the corners too, especially on thin triangles.
const LENS = 0.1;
function meshLimit(near, o, v, limit, up = 0) {
  let enter, exit;
  // Keep the part of the ray on the positive side of a plane.
  function clip(offset, rate) {
    if (Math.abs(rate) < 1e-10) return offset >= 0;
    const t = -offset / rate;
    if (rate > 0) enter = Math.max(enter, t);
    else exit = Math.min(exit, t);
    return enter <= exit;
  }

  faces: for (const t of near) {
    enter = 0;
    exit = limit;
    if (
      !clip(o.z - t.lo + LENS + up, v.z) ||
      !clip(t.hi - o.z + LENS, -v.z) ||
      !clip(o.x - t.x0 + LENS, v.x) ||
      !clip(t.x1 - o.x + LENS, -v.x) ||
      !clip(o.y - t.y0 + LENS, v.y) ||
      !clip(t.y1 - o.y + LENS, -v.y)
    )
      continue;
    const { nx, ny, nz, p } = t;
    const d = nx * (o.x - p[0][0]) + ny * (o.y - p[0][1]) + nz * (o.z - p[0][2]);
    const rate = nx * v.x + ny * v.y + nz * v.z;
    if (!clip(LENS + d + Math.max(0, up * nz), rate) || !clip(LENS - d + Math.max(0, -up * nz), -rate)) continue;
    for (let i = 0; i < 3; i++) {
      const a = p[i],
        b = p[(i + 1) % 3];
      const x = b[0] - a[0],
        y = b[1] - a[1],
        z = b[2] - a[2];
      const u = ny * z - nz * y,
        w = nz * x - nx * z,
        h = nx * y - ny * x;
      const offset = u * (o.x - a[0]) + w * (o.y - a[1]) + h * (o.z - a[2]);
      if (!clip(offset + Math.max(0, up * h) + LENS * Math.sqrt(x * x + y * y + z * z), u * v.x + w * v.y + h * v.z))
        continue faces;
    }
    limit = enter;
  }
  return limit;
}

// Passing under stone or thatch: measure the space above the sightline
// as it closes. Ease in over that clearance instead of jumping to the
// underside the instant it reaches the centre of the screen. A side wall
// or a trunk still clamps the arm immediately.
const HEADROOM = 1;
const ramp = (t) => t * t * (3 - 2 * t);
function underCover(near, o, v, far) {
  if (v.z <= 0 || far <= 1.2 || !near.length) return far;
  const height = Math.min(HEADROOM, (1.25 * v.z) / Math.hypot(v.x, v.y));
  let lo = 0,
    hi = height;
  let hit = meshLimit(near, o, v, far, hi);
  if (hit === far) return far;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2,
      d = meshLimit(near, o, v, far, mid);
    if (d === far) lo = mid;
    else {
      hit = d;
      hi = mid;
    }
  }
  const f = lo / height;
  // Do not pull back into the player's head because of cover directly
  // overhead. The hard limit alone governs that space.
  const weight = ramp(clamp(hit / 1.2, 0, 1)) * (1 - ramp(f));
  return Math.max(1.2, far - (far - hit) * weight);
}

// A broad probe only decides whether a stretch deserves a closer look.
// Keeping its padding in the final answer made a close pass beside a tree
// collapse the view even with a clear line out from the player's shoulder.
const STEP = 0.16,
  GAP = 0.03;
export function cameraLimit(o, v, distance, near = []) {
  if (distance < FIRST_PERSON) return distance;
  const reach = distance + GAP;
  const end = { x: o.x + v.x * reach, y: o.y + v.y * reach, z: o.z + v.z * reach + (v.z > 0 ? HEADROOM : 0) };
  terrain.along(o, end, LENS, near);
  const hard = meshLimit(near, o, v, reach);
  const far = underCover(near, o, v, hard);
  let preferred = distance;
  function hit(d, pad) {
    const x = o.x + v.x * d,
      y = o.y + v.y * d,
      z = o.z + v.z * d;
    const clear = z - landHeight(x, y);
    // A ridge can approach the middle of the arm while both ends are
    // high above ground. Ease in before the terrain covers the target.
    if (clear < 0.68) {
      const blend = ramp(clamp((clear - 0.22) / 0.46, 0, 1));
      preferred = Math.min(preferred, d + (distance - d) * blend);
    }
    return blocked(x, y, z, pad) || clear < 0.18 + pad;
  }
  // Bisect only candidate intervals. Work from the player out, so the
  // first contact wins even when both ends of a chord are in the clear.
  function first(a, b) {
    const mid = (a + b) / 2,
      half = (b - a) / 2;
    if (!hit(mid, half)) return Infinity;
    if (half < 0.0005) return a;
    const left = first(a, mid);
    return left !== Infinity ? left : first(mid, b);
  }
  // The head can already be in the soft edge of a trunk or an eave.
  // Allow the view to look out from that edge, as in first person.
  for (let a = 0.3; a < far; a += STEP) {
    const d = first(a, Math.min(far, a + STEP));
    if (d !== Infinity) return Math.min(preferred, Math.max(0, d - GAP));
  }
  // An endpoint can be on a steep slope outside the previous interval's
  // height estimate. Keep the actual eye clear as well as the ray.
  let allowed = Math.min(preferred, far === reach ? distance : Math.max(0, far - GAP));
  while (allowed >= FIRST_PERSON && hit(allowed, 0)) allowed -= GAP;
  return allowed;
}

export class FollowCamera {
  constructor() {
    this.origin = { x: 0, y: 0, z: 0 };
    this.axis = { x: 0, y: 0, z: 0 };
    this.near = [];
    this.velocity = 0;
    this.first = false;
  }

  // Pull in immediately. Return from rest with a critically damped
  // spring integrated in seconds, so clearing a corner doesn't cause a
  // one-frame kick. A second obstruction always takes precedence.
  resolve(dt, current, request, limit) {
    if (limit <= current) {
      this.velocity = 0;
      current = limit;
    } else {
      const rate = 11,
        diff = current - limit,
        decay = Math.exp(-rate * dt);
      const change = (this.velocity + rate * diff) * dt;
      current = limit + (diff + change) * decay;
      this.velocity = (this.velocity - rate * change) * decay;
      if (limit - current < 0.0005) {
        current = limit;
        this.velocity = 0;
      }
    }
    // A little hysteresis at an obstruction keeps the body from flashing
    // on and off, but a chosen close zoom must always remain available.
    this.first = current < FIRST_PERSON || (this.first && request >= 1 && current < 0.9);
    this.distance = this.first ? 0 : current;
    return current;
  }

  step(dt, S, position, dip) {
    const o = this.origin,
      v = this.axis;
    const dz = clamp(position.z - (S.cz ?? position.z), -0.4, 0.4);
    S.cl = ((S.cl || 0) + (S.air ? 0 : dz * 0.34)) * Math.exp(-dt * 9);
    S.cz = position.z;
    o.x = position.x;
    o.y = position.y;
    o.z = position.z - S.cl - Math.min(0.31, dip || 0) * 0.22 + 1.62;
    const yaw = S.h + S.off,
      cp = Math.cos(S.pitch);
    v.x = -Math.sin(yaw) * cp;
    v.y = -Math.cos(yaw) * cp;
    v.z = Math.sin(S.pitch);
    this.limit = cameraLimit(o, v, S.dist, this.near);
    S.cur = this.resolve(dt, S.cur, S.dist, this.limit);
    return this.distance;
  }
}
