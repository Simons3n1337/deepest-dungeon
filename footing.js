// Final pose pass for island players. Coordinates here are renderer coordinates
// (Y up, -Z north). No changes to the mover, the network or stored animation.
import { TAN } from "./shared/contacts.js";
import { terrain } from "./shared/island.js";
import { gz, ISLE } from "./solids.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const f = clamp((x - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => {
  const d = Math.max(1e-9, len(a));
  return [a[0] / d, a[1] / d, a[2] / d];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (p, b) => [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]];
const up = [0, 1, 0];

// Shortest swing between two unit directions, without changing bone twist.
function swing(a, b) {
  const c = clamp(dot(a, b), -1, 1);
  if (c < -0.999999) {
    // At 180 degrees a normalised cross product has no unique direction.
    const [x, y, z] = unit(cross(a, Math.abs(a[1]) < 0.9 ? up : [1, 0, 0]));
    return [
      2 * x * x - 1,
      2 * x * y,
      2 * x * z,
      2 * y * x,
      2 * y * y - 1,
      2 * y * z,
      2 * z * x,
      2 * z * y,
      2 * z * z - 1
    ];
  }
  const [x, y, z] = cross(a, b),
    k = 1 / (1 + c);
  return [
    c + x * x * k,
    x * y * k - z,
    x * z * k + y,
    x * y * k + z,
    c + y * y * k,
    y * z * k - x,
    x * z * k - y,
    y * z * k + x,
    c + z * z * k
  ];
}
function rotate(m, v, i = 0) {
  return [
    m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2],
    m[i + 3] * v[0] + m[i + 4] * v[1] + m[i + 5] * v[2],
    m[i + 6] * v[0] + m[i + 7] * v[1] + m[i + 8] * v[2]
  ];
}
function apply(m, b, q) {
  for (let i = b * 9; i < b * 9 + 3; i++) {
    const v = rotate(q, [m[i], m[i + 3], m[i + 6]]);
    m[i] = v[0];
    m[i + 3] = v[1];
    m[i + 6] = v[2];
  }
}

// Mirror ground.js at its nearest level of detail (the whole 20 m pose
// range fits inside the 58 m high-detail radius). The movement solver uses
// bilinear heights. Drawing uses two triangles, which differ on a ridge.
// footingtest.mjs checks this against the real terrain vertex buffers.
export function landHeight(x, y) {
  const tile = 40;
  const X = ISLE.x0 + tile * Math.floor((x - ISLE.x0) / tile),
    Y = ISLE.y0 + tile * Math.floor((y - ISLE.y0) / tile);
  const d = X < 5 && X + tile > 0 && Y < 3 && Y + tile > -3 ? 0.5 : 1;
  const u = Math.floor(x / d) * d,
    v = Math.floor(y / d) * d,
    a = (x - u) / d,
    b = (y - v) / d;
  return (
    gz(u + d, v) * Math.min(a, 1 - b) +
    gz(u, v + d) * Math.min(b, 1 - a) +
    (a + b <= 1 ? (1 - a - b) * gz(u, v) : (a + b - 1) * gz(u + d, v + d))
  );
}

export function surface(x, z, y, reach = 0.26) {
  const h = terrain.floor(x, -z, y + 0.24);
  if (h < y - 0.26) {
    // A long stride on a hillside can extend outside the vertical
    // window used for props. Only allow the terrain within reach.
    const land = gz(x, -z);
    if (Math.abs(land - y) > reach) return undefined;
    return landHeight(x, -z);
  }
  return h === gz(x, -z) ? landHeight(x, -z) : h;
}

// Rails, boards and barrel hoops are discontinuous. Sample across the
// sole for a lip the boot rests on, without pushing the knee up for a
// protruding post or reaching down to another surface over an edge.
function lip(heel, toe, at, y) {
  const along = sub(toe, heel);
  const across = unit(cross(along, up));
  let rise = 0;
  for (const t of [0, 0.33, 0.67, 1]) {
    const [x, , z] = add(heel, along, t);
    for (const w of [-0.045, 0, 0.045]) {
      const height = at(x + w * across[0], z + w * across[2]);
      if (height > y && height <= y + 0.08) rise = Math.max(rise, height - y);
    }
  }
  return rise;
}

// A sole target gives the ankle lift (dy), horizontal displacement
// (sx, sz) and tangent slopes for the boot rotation (dx, dz).
function target(p, leg, pos, m, query, strength, onProp) {
  const hip = point(pos, leg.t),
    knee = point(pos, leg.k),
    ankle = point(pos, leg.f),
    ball = point(pos, leg.g);
  const foot = { leg, hip, knee, ankle, ball, weight: 0, dx: 0, dz: 0, dy: 0, sx: 0, sz: 0 };
  if (!strength) return foot;
  const heel = add(ankle, rotate(m, leg.heel, leg.f * 9));
  const mid = add(ankle, rotate(m, leg.mid, leg.f * 9));
  const toe = add(ball, rotate(m, leg.toe, leg.g * 9));
  const low = Math.min(heel[1], mid[1], toe[1]) - p.y;
  // Do not pull a swinging foot down, or pin the toe while it rolls off.
  const planted = 1 - smooth(0.04, 0.32, low);
  if (planted === 0) return foot;
  const centre = add(heel, sub(toe, heel), 0.5);
  const at = (x, z) => {
    const reach = onProp ? 0.26 : clamp(TAN * Math.hypot(x - p.x, z - p.z) + 0.06, 0.26, 1.1);
    const y = query(x, z, p.y, reach);
    return y !== undefined && Math.abs(y - p.y) <= reach ? y : undefined;
  };
  // Both boot shapes add a few millimetres beneath the skin.
  const clearance = Number(p.gear?.feet) ? 0.004 : 0;
  if (onProp) {
    const rise = lip(heel, toe, at, p.y);
    foot.weight = strength * planted;
    if (rise > 0.003) {
      foot.dy = foot.weight * (rise + Math.max(0, clearance - low));
    }
    return foot;
  }
  const [x, , z] = centre,
    d = 0.08;
  const h = at(x, z);
  if (h === undefined) return foot;
  // Sample both sides of the boot. A missing side or a sudden height
  // change (box edge, barrel band) cannot support a downhill ankle roll.
  const west = at(x - d, z),
    east = at(x + d, z),
    north = at(x, z - d),
    south = at(x, z + d);
  const continuous = (a, b) =>
    a !== undefined &&
    b !== undefined &&
    Math.max(Math.abs(h - a), Math.abs(h - b)) <= d * TAN &&
    Math.abs(a + b - 2 * h) < 0.035;
  const solid = continuous(west, east) && continuous(north, south);
  const gradeX = solid ? (east - west) / (2 * d) : 0,
    gradeZ = solid ? (south - north) / (2 * d) : 0;
  const slope = Math.hypot(gradeX, gradeZ);
  if (slope > TAN || (!solid && h < p.y - 0.01)) return foot;
  // Ignore tiny undulations on the path. Do not disturb level-ground clips.
  // Even the foot on a level patch must resist any pelvis drop induced by
  // the other leg. Weight follows the stride, while grade governs tilt.
  foot.weight = strength * planted;
  const grade = strength * smooth(0.06, 0.14, Math.max(slope, Math.abs(h - p.y) * 5));
  const amount = grade * planted;
  if (!amount) return foot;
  const tilt = Math.min(1, 0.64 / Math.max(0.001, slope)) * amount;
  const q = swing(up, unit([-gradeX * tilt, 1, -gradeZ * tilt]));
  // On the steepest walkable ground a full horizontal stride would
  // be longer than the leg. Project its uphill component onto the
  // incline. Leave the cross-slope component and normal strides alone.
  if (p.move && slope > 0.55) {
    const along = ((centre[0] - hip[0]) * gradeX + (centre[2] - hip[2]) * gradeZ) / slope;
    const shorten = (1 - 1 / Math.hypot(1, slope)) * smooth(0.55, 1, slope) * grade;
    const shift = clamp(-along * shorten, -0.19, 0.19) / slope;
    foot.sx = gradeX * shift;
    foot.sz = gradeZ * shift;
  }
  let lift = -Infinity;
  for (const sample of [heel, mid, toe]) {
    const s = add(ankle, rotate(q, sub(sample, ankle)));
    s[0] += foot.sx;
    s[2] += foot.sz;
    const y = at(s[0], s[2]);
    // A long boot tilted uphill may span over 20 cm of height. Compare
    // with the local plane so its toe does not vanish halfway up a slope.
    if (y === undefined || Math.abs(y - h - gradeX * (s[0] - x) - gradeZ * (s[2] - z)) > 0.15) continue;
    lift = Math.max(lift, y - s[1] + Math.max(clearance, low));
  }
  if (!Number.isFinite(lift) || (!solid && lift < 0)) {
    foot.sx = foot.sz = 0;
    return foot;
  }
  foot.dx = gradeX * tilt;
  foot.dz = gradeZ * tilt;
  const maxRise = 0.58;
  foot.dy = clamp(lift, -0.33, maxRise) * amount;
  // A swinging boot should still clear rising ground as it passes.
  if (lift > 0 && p.move) foot.dy = Math.max(foot.dy, Math.min(maxRise, lift - Math.max(0, low) + 0.003) * grade);
  return foot;
}

// Two-link inverse kinematics. Both segment lengths and the original knee
// bend plane come from the blended pose, including crouches and combat.
function solve(foot, pos, m, drop) {
  const { leg, hip, knee, ankle, ball } = foot;
  const change = foot.dy + drop * foot.weight;
  if (Math.abs(change) < 1e-6 && Math.abs(foot.dx) + Math.abs(foot.dz) + Math.abs(foot.sx) + Math.abs(foot.sz) < 1e-6)
    return;
  const a = point(pos, leg.t),
    b = add(ankle, [foot.sx, change - drop, foot.sz]);
  const thigh = sub(knee, hip),
    calf = sub(ankle, knee),
    L = len(thigh),
    M = len(calf);
  const ab = sub(b, a);
  if (L < 0.003 || M < 0.003 || len(ab) < 0.003) return;
  const axis = unit(ab);
  const D = clamp(len(ab), Math.abs(L - M) + 0.002, L + M - 0.001);
  const projected = (L * L + D * D - M * M) / (2 * D);
  const bend = Math.sqrt(Math.max(0, L * L - projected * projected));
  const old = unit(sub(ankle, hip));
  const pole = add(thigh, old, -dot(thigh, old));
  // Near extension the animation's knee plane becomes ill-conditioned.
  const forward = rotate(m, [0, 0, -1], leg.t * 9);
  const guide = add(pole, forward, 0.025 * (1 - smooth(0.002, 0.035, len(pole))));
  let plane = add(guide, axis, -dot(guide, axis));
  if (len(plane) < 1e-6) plane = cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : up);
  plane = unit(plane);
  const nextKnee = add(add(a, axis, projected), plane, bend),
    nextAnkle = add(a, axis, D);
  apply(m, leg.t, swing(unit(thigh), unit(sub(nextKnee, a))));
  apply(m, leg.k, swing(unit(calf), unit(sub(nextAnkle, nextKnee))));
  const q = swing(up, unit([-foot.dx, 1, -foot.dz]));
  apply(m, leg.f, q);
  apply(m, leg.g, q);
  pos.set(nextKnee, leg.k * 3);
  pos.set(nextAnkle, leg.f * 3);
  pos.set(add(nextAnkle, rotate(q, sub(ball, ankle))), leg.g * 3);
}

export function fitFeet(p, rig, dt, pos, m, query = surface) {
  // Camera zoom never disables the local player's contact. Fade out
  // remote characters between 12 and 20 m from the camera.
  const distance = p.row === 0 ? 0 : (p.footDistance ?? p.away ?? 0);
  if (p.act === "fall" || p.act === "rise" || distance >= 20) {
    p.footing = null;
    return;
  }
  const gain = p.air ? 0 : (1 - smooth(12, 20, distance)) * smooth(0, 0.085, p.since);
  let state = p.footing;
  if (!state && !gain) return;
  if (!state || state.rig !== rig || Math.hypot(state.x - p.x, state.y - p.y, state.z - p.z) > 1.75)
    state = p.footing = { rig, feet: [{}, {}], drop: 0 };
  Object.assign(state, { x: p.x, y: p.y, z: p.z });
  // Leave the jump pose alone once the takeoff blend has finished.
  state.airtime = p.air ? (state.airtime ?? 0) + dt : 0;
  if (state.airtime >= 0.2 - 1e-8) {
    p.footing = null;
    return;
  }
  const alpha = 1 - Math.exp(-dt * (p.air ? 36 : p.move ? 62 : 26));
  // Detect a raised support once per pose. The two feet can straddle
  // its boundary, including the case where one has no floor beneath it.
  const onProp = gain > 0 && query === surface && p.y > gz(p.x, -p.z) + 0.1;
  let needed = 0;
  const feet = rig.soles.map((leg, i) => {
    const foot = target(p, leg, pos, m, query, gain, onProp),
      prev = state.feet[i];
    // A planted foot on an even grade stays at world height while its
    // owner travels uphill. Filtering this relative lift as if the body
    // were stationary causes a visible lag in both directions.
    const follow = p.move && !p.air ? smooth(0.65, 0.98, Math.min(prev.weight ?? 0, foot.weight)) : 0;
    for (const k of ["weight", "dx", "dz", "dy", "sx", "sz"]) {
      const v = prev[k] ?? foot[k];
      const blend = k === "dy" ? alpha + (1 - alpha) * follow * (1 - smooth(0.09, 0.2, Math.abs(foot[k] - v))) : alpha;
      const next = v + (foot[k] - v) * blend;
      foot[k] = prev[k] = Math.abs(next) < 0.0001 ? 0 : next;
    }
    const { hip, knee, ankle } = foot;
    if (foot.dy < 0) {
      const reach = len(sub(hip, knee)) + len(sub(knee, ankle)) - 0.004;
      const [x, y, z] = sub(hip, add(ankle, [foot.sx, 0, foot.sz]));
      needed = Math.max(needed, y - foot.dy - Math.sqrt(Math.max(0, reach * reach - x * x - z * z)));
    }
    return foot;
  });
  // A downhill foot may need more reach than a straight leg allows.
  // Lower the pose only as far as necessary, easing out between strides.
  const goal = p.air ? 0 : clamp(needed, 0, p.move ? 0.098 : 0.165);
  const onSlope = feet.some((f) => Math.hypot(f.dx, f.dz) > 0.07);
  const rate = p.air ? 25 : p.move && onSlope ? (goal > state.drop ? 19 : 3) : 20;
  const delta = (goal - state.drop) * (1 - Math.exp(-dt * rate));
  state.drop += clamp(delta, -dt * 1.1, dt * 1.1);
  if (state.drop < 0.0001) state.drop = 0;
  const drop = state.drop;
  if (drop > 0) for (let i = 1; i < rig.nb; i++) pos[i * 3 + 1] -= drop;
  for (const foot of feet) solve(foot, pos, m, drop);
}
