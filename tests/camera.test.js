import { test, expect } from "bun:test";
import { FollowCamera, cameraLimit, readDistance, wheelDistance } from "../camera.js";
import { blocked, gz } from "../solids.js";
import { MAPS } from "../shared/maps.js";
import { makeContacts } from "../shared/contacts.js";
import { newMover, PACE, packTurn } from "../shared/move.js";
import { Own } from "../net.js";
import { landHeight } from "../footing.js";
import { WALL } from "./spots.js";

const distances = [5.6, 9, 13.7];
const arm = (yaw = 0, pitch = 0.2) => ({
  x: -Math.sin(yaw) * Math.cos(pitch),
  y: -Math.cos(yaw) * Math.cos(pitch),
  z: Math.sin(pitch)
});
const head = (x, y) => ({ x, y, z: gz(x, y) + 1.62 });
function inside(o, v, d) {
  return blocked(o.x + d * v.x, o.y + d * v.y, o.z + d * v.z);
}

test("both tree contacts in the Step 4 walk land in the last two centimetres of the arm", () => {
  // Frames 3674 and 6763 of movetest's seed 7 with no fractional tick at start.
  for (const [x, y, z] of [
    [-9.4386019288, 76.6264695848, 2.4473248896],
    [-9.4368066238, 76.6248577783, 2.3736732226]
  ]) {
    const o = { x, y, z },
      v = arm();
    expect(inside(o, v, 5.58)).toBe(false);
    expect(inside(o, v, 5.6)).toBe(true);
    const d = cameraLimit(o, v, 5.6);
    expect(d).toBeGreaterThan(5.5);
    expect(d).toBeLessThan(5.58);
    expect(inside(o, v, d)).toBe(false);
    for (const request of [5.6, 9, 13.7]) expect(cameraLimit(o, v, request)).toBeCloseTo(d, 2);
  }
});

test("a near miss by the shoulder keeps the selected distance", () => {
  for (const [x, y, z] of [
    [6.802, 28.744, 3.419],
    [8.785, 46.823, 5.601],
    [5.487, 113.645, 4.132],
    [3.474, 54.183, 4.442]
  ]) {
    expect(cameraLimit({ x, y, z }, arm(), 5.6)).toBe(5.6);
  }
});

test("a house lets the camera look out from the eaves and stops the reverse view", () => {
  const spot = head(WALL.x, WALL.y);
  for (const d of distances) {
    expect(cameraLimit(spot, arm(WALL.h), d)).toBe(d);
    expect(cameraLimit(spot, arm(WALL.h + Math.PI), d)).toBeLessThan(0.75);
  }
});

test("the arch lintel blocks the sightline even when the eye is in the open", () => {
  const o = head(95, 460),
    v = arm(0, 0.52);
  expect(inside(o, v, 9)).toBe(false);
  const d = cameraLimit(o, v, 9);
  expect(d).toBeGreaterThan(3.9);
  expect(d).toBeLessThan(4.3);
  expect(o.y + v.y * d).toBeGreaterThan(456.32);
  expect(cameraLimit(head(95, 459), arm(), 9)).toBe(9);
});

test("the view triangle query finds each face once, without disturbing foot support", () => {
  const world = makeContacts(() => 0);
  world.add([-2, -2, 1, 2, -2, 1, 0, 3, 1], [0, 1, 2]);
  expect(world.floor(0, 0, 1.3)).toBeCloseTo(1, 8);
  const list = [];
  const a = { x: -3, y: -3, z: 0.5 },
    b = { x: 4, y: 3, z: 2 };
  for (let i = 0; i < 5; i++) {
    expect(world.along(a, b, 0.1, list)).toBe(list);
    expect(list).toHaveLength(1);
    expect(world.floor(0, 0, 1.3)).toBeCloseTo(1, 8);
    expect(world.along({ ...b, z: 2.5 }, b, 0.1, list)).toHaveLength(0);
  }
});

test("recovery takes the same time at every draw rate without overshooting or delaying a second obstruction", () => {
  let reference;
  for (const rate of [10, 30, 60, 90, 144, 240]) {
    const rig = new FollowCamera();
    let cur = rig.resolve(1 / rate, 13.7, 13.7, 1.2);
    expect(cur).toBe(1.2);
    for (let i = 0; i < rate / 2; i++) {
      const next = rig.resolve(1 / rate, cur, 13.7, 13.7);
      expect(next).toBeGreaterThanOrEqual(cur);
      expect(next).toBeLessThanOrEqual(13.7);
      cur = next;
    }
    expect(cur).toBeGreaterThan(13.3);
    reference ??= cur;
    expect(cur).toBeCloseTo(reference, 9);
    expect(rig.resolve(1 / rate, cur, 13.7, 2)).toBe(2);
    expect(rig.velocity).toBe(0);
  }
});

test("first person does not chatter at the threshold and a chosen close view remains usable", () => {
  const rig = new FollowCamera();
  let cur = rig.resolve(0.05, 5.6, 5.6, 0.72);
  expect(rig.first).toBe(true);
  for (let i = 0; i < 24; i++) {
    cur = rig.resolve(0.05, cur, 5.6, i % 2 ? 0.74 : 0.82);
    expect(rig.first).toBe(true);
    expect(rig.distance).toBe(0);
  }
  cur = rig.resolve(0.25, cur, 0.8, 0.8);
  expect(rig.first).toBe(false);
  expect(rig.distance).toBe(cur);
  expect(rig.resolve(0.01, cur, 0, 0)).toBe(0);
  expect(rig.first).toBe(true);
});

test("zoom restores saved first person and exact wheel distances with a safe fallback", () => {
  for (const value of [null, undefined, "", "  ", "abc", Infinity, NaN]) expect(readDistance(value)).toBe(5.6);
  for (const value of [0, 0.5, 5.6, 9, 9.23, 13.7, 14]) expect(readDistance(String(value))).toBe(value);
  expect(readDistance(-1)).toBe(0);
  expect(readDistance(25)).toBe(14);
  expect(wheelDistance(5.6, 0)).toBe(5.6);
  expect(wheelDistance(5.6, 100)).toBeCloseTo(6.634, 6);
  let d = 5.6;
  for (let i = 0; i < 20; i++) d = wheelDistance(d, -120);
  expect(d).toBe(0);
  for (let i = 0; i < 30; i++) d = wheelDistance(d, 120);
  expect(d).toBe(14);
});

// Run the actual island prediction and its sub-tick display interpolation.
function trace(x, y, pitch, seconds, dist, rate = 60) {
  const z = MAPS.island.floorAt(x, y, gz(x, y)),
    S = newMover({ x, y, z, h: 0, pitch, dist, cur: dist, off: 0 });
  const own = new Own(S),
    rig = new FollowCamera(),
    frames = [];
  for (let i = 0; i <= Math.round(rate * seconds); i++) {
    const dt = i === 0 ? 0 : 1 / rate;
    if (dt) own.move({ n: own.length(dt), turn: packTurn(0), f: 1, s: 0, jump: false, walk: false });
    const view = own.drawn(),
      d = rig.step(dt, S, view, 0);
    const p = rig.origin,
      v = rig.axis;
    frames.push({
      x: view.x,
      y: view.y,
      z: view.z,
      h: S.h,
      speed: S.speed,
      air: S.air,
      d,
      dist: S.dist,
      limit: rig.limit,
      eye: [p.x + d * v.x, p.y + d * v.y, p.z + d * v.z]
    });
  }
  return frames;
}

test("the entire village run has the same path and speed at all three zooms", () => {
  let reference;
  for (const dist of distances) {
    const frames = trace(-68, 136, 0.2, 4.6, dist);
    const path = frames.map(({ x, y, z, h, speed, air }) => [x, y, z, h, speed, air]);
    reference ??= path;
    expect(path).toEqual(reference);
    expect(frames.every((f) => f.d === dist && f.dist === dist)).toBe(true);
    expect(frames.at(-1).y - 136).toBeCloseTo(4.6 * PACE.run, 6);
  }
});

test("no sudden zoom on the vault approach or over the brow of the stairs", () => {
  for (const pitch of [0.2, 0.52, 0.72]) {
    const frames = trace(95, 443, pitch, 3.8, 9);
    const pull = frames.slice(1).map((q, i) => frames[i].d - q.d);
    expect(Math.max(...pull)).toBeLessThan(1.15);
    expect(Math.min(...frames.map((q) => q.d))).toBeLessThan(5.3);
    expect(frames.every((q) => q.dist === 9 && q.d <= q.limit + 0.0001 && q.d > 1)).toBe(true);
    for (const {
      eye: [x, y, z]
    } of frames) {
      expect(blocked(x, y, z)).toBe(false);
      expect(z - landHeight(x, y)).toBeGreaterThan(0.1);
    }
  }
});

test("rotating and pitching at roofs, tree roots, slopes and steps keeps the eye out of terrain and obstacles", () => {
  for (const [x, y] of [
    [-43, 181],
    [-67, 169],
    [-2.7, -4.4],
    [-9.44, 76.62],
    [95, 458],
    [95, 464]
  ]) {
    const o = head(x, y);
    for (const pitch of [-0.55, -0.25, 0.2, 0.7, 1.35])
      for (let i = 0; i < 32; i++) {
        const v = arm((i * Math.PI) / 16, pitch),
          d = cameraLimit(o, v, 13.7);
        expect(d >= 0 && d <= 13.7).toBe(true);
        if (d < 0.75) continue;
        expect(inside(o, v, d)).toBe(false);
        for (let q = 0.3; q < d; q += 0.05)
          if (inside(o, v, q)) throw Error("Crossed obstacle " + JSON.stringify({ x, y, i, pitch, d, q }));
      }
  }
});
