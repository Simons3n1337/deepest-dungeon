import { test, expect } from "bun:test";
import { fitFeet, surface } from "../footing.js";
import { gz } from "../solids.js";
import { CRATE } from "./spots.js";

// Small independent rig. Baked animation normally supplies fresh world-space
// positions and rotations on every draw, before any terrain correction.
const rig = {
  nb: 10,
  soles: [2, 6].map((t) => ({
    t,
    k: t + 1,
    f: t + 2,
    g: t + 3,
    heel: [0, -0.08, 0.06],
    mid: [0, -0.08, -0.06],
    toe: [0, -0.05, -0.1]
  }))
};
function pose() {
  const pos = new Float32Array([
    0,
    0,
    0,
    0,
    1.04,
    0,
    ...[-0.18, 0.18].flatMap((x) => [x, 0.98, 0, x, 0.535, -0.1, x, 0.08, 0, x, 0.05, -0.13])
  ]);
  const m = new Float32Array(Array.from({ length: rig.nb }, () => [1, 0, 0, 0, 1, 0, 0, 0, 1]).flat());
  return { pos, m };
}
const person = () => ({ row: 0, x: 0, y: 0, z: 0, since: 5, air: false, move: 0, act: null });
const hill = (x, z) => 0.36 * x - 0.25 * z;
function draw(p, query = hill, n = 60, hz = 60, r = rig) {
  let a;
  for (let i = 0; i < n; i++) {
    a = pose();
    fitFeet(p, r, 1 / hz, a.pos, a.m, query);
  }
  return a;
}
const point = (a, b, offset = [0, 0, 0]) =>
  [0, 1, 2].map((j) => a.pos[3 * b + j] + offset.reduce((v, x, i) => v + x * a.m[b * 9 + j * 3 + i], 0));
const diff = (a, b) => a.map((v, i) => v - b[i]);
function valid(a) {
  expect(a.pos.every(Number.isFinite) && a.m.every(Number.isFinite)).toBe(true);
  const original = pose();
  for (const { t, k, f, g } of rig.soles) {
    for (const [b, c] of [
      [t, k],
      [k, f],
      [f, g]
    ]) {
      const arm = diff(point(original, c), point(original, b));
      // Check the transformed parent-to-child vector, not just its length.
      expect(Math.hypot(...diff(point(a, b, arm), point(a, c)))).toBeLessThan(1e-6);
    }
    for (const b of [t, k, f, g]) {
      const [x, y, z] = [0, 1, 2].map((j) => a.m.slice(9 * b + j * 3, 9 * b + j * 3 + 3));
      const det =
        x[0] * (y[1] * z[2] - y[2] * z[1]) + x[1] * (y[2] * z[0] - y[0] * z[2]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
      expect(det).toBeCloseTo(1, 5);
    }
  }
}

test("flat ground, missing support and drops leave the original pose untouched", () => {
  for (const query of [
    () => 0,
    () => undefined,
    () => -4,
    (x, z) => (Math.abs(z + 0.085) < 0.06 ? -0.17 : undefined)
  ]) {
    expect(draw(person(), query)).toEqual(pose());
  }
});
test("both legs meet the same plane from 15 to 240 Hz without stretching or moving the root", () => {
  for (const fps of [15, 30, 60, 120, 144, 240]) {
    const p = person(),
      a = draw(p, hill, fps, fps);
    valid(a);
    expect(point(a, 0)).toEqual([0, 0, 0]);
    expect(p.footing.drop).toBeGreaterThan(0.03);
    expect(p.footing.drop).toBeLessThan(0.1);
    const { footing, ...rest } = p;
    expect(rest).toEqual(person());
    for (const s of rig.soles) {
      for (const [b, v] of [
        [s.f, s.heel],
        [s.f, s.mid],
        [s.g, s.toe]
      ]) {
        const [x, y, z] = point(a, b, v);
        expect(y).toBeCloseTo(hill(x, z), 5);
      }
    }
  }
});
test("takeoff fades the old contact without probing the air, landing blends back in", () => {
  for (const hz of [30, 60, 144]) {
    const p = person();
    draw(p, hill, hz, hz);
    const drop = p.footing.drop;
    p.air = true;
    const none = () => {
      throw new Error("Sampled terrain during a jump");
    };
    draw(p, none, 1, hz);
    expect(p.footing.drop).toBeLessThan(drop);
    expect(p.footing.drop).toBeGreaterThan(0);
    expect(draw(p, none, Math.ceil(hz * 0.25), hz)).toEqual(pose());
    p.air = false;
    p.since = 0;
    expect(draw(p, none, 1, hz)).toEqual(pose());
    p.since = 0.1;
    expect(draw(p, hill, hz, hz)).not.toEqual(pose());
  }
});
test("a fresh rig, teleport, defeat, rise or a distant remote actor cannot inherit a slope", () => {
  for (const change of [{ x: 4 }, { act: "fall" }, { act: "rise" }, { row: 3, footDistance: 25 }, {}]) {
    const p = person();
    draw(p);
    Object.assign(p, change);
    const r = Object.keys(change).length ? rig : { ...rig };
    expect(draw(p, () => 0, 1, 60, r)).toEqual(pose());
  }
  const p = { ...person(), row: 5, footDistance: 4 };
  expect(draw(p)).toEqual(draw(person()));
  p.footDistance = 26;
  expect(
    draw(
      p,
      () => {
        throw new Error("Probed distant player");
      },
      1
    )
  ).toEqual(pose());
});
test("swinging feet are not pinned to terrain and straight knees retain a bend direction", () => {
  const a = pose();
  for (const s of rig.soles) {
    a.pos[s.k * 3 + 2] = 0;
    a.pos[s.f * 3 + 1] += 0.4;
    a.pos[s.g * 3 + 1] += 0.4;
  }
  const old = structuredClone(a);
  fitFeet(person(), rig, 1 / 60, a.pos, a.m, hill);
  expect(a).toEqual(old);
  const b = pose();
  for (const s of rig.soles) b.pos[s.k * 3 + 2] = 0;
  fitFeet(person(), rig, 1 / 60, b.pos, b.m, hill);
  for (const s of rig.soles) expect(b.pos[s.k * 3 + 2]).toBeLessThan(0);
  expect(b.m.every(Number.isFinite)).toBe(true);
});
test("ground triangles use the rendered diagonal and the top of a crate is separate from the soil", () => {
  const x = -43,
    y = 181,
    h = gz(x, y);
  expect(surface(x + 0.25, -y - 0.35, h)).toBeCloseTo(0.4 * h + 0.25 * gz(x + 1, y) + 0.35 * gz(x, y + 1), 6);
  expect(surface(x + 0.65, -y - 0.7, h + 0.32)).toBeCloseTo(
    0.35 * gz(x + 1, y + 1) + 0.3 * gz(x + 1, y) + 0.35 * gz(x, y + 1),
    6
  );
  expect(surface(CRATE.x, -CRATE.y, CRATE.z + CRATE.up)).toBeCloseTo(CRATE.z + CRATE.up, 4);
  expect(surface(CRATE.x + 0.7, -CRATE.y, CRATE.z + CRATE.up)).toBeUndefined();
});
test("an extreme incline only shortens the stride along the slope and keeps every bone connected", () => {
  for (const sign of [-1, 1]) {
    const p = { ...person(), move: 1 };
    const a = draw(p, (x, z) => sign * (0.98 * x + 0.26 * z));
    valid(a);
    for (const f of p.footing.feet) {
      expect(Math.hypot(f.sx, f.sz)).toBeLessThanOrEqual(0.19);
      const slope = Math.hypot(0.98, 0.26);
      // The centre of this sole is 8.5 cm ahead of the hip on the Z axis.
      const along = (-0.085 * 0.26) / slope;
      const shortened = along + (f.sx * 0.98 + f.sz * 0.26) / slope;
      expect(shortened * Math.hypot(1, slope)).toBeCloseTo(along, 6);
      expect(f.sx * 0.26 - f.sz * 0.98).toBeCloseTo(0, 5);
    }
    const b = draw(p, () => 0, 90);
    expect(b).toEqual(pose());
  }
});
