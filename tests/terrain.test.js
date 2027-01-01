import { test, expect } from "bun:test";
import { makeContacts, R, STEP, POINT, TALL } from "../shared/contacts.js";
import { advance, QUANTUM, SECONDS, landing } from "../shared/fixed.js";
import { MAPS } from "../shared/maps.js";
import { newMover, packTurn, PACE, GRAVITY } from "../shared/move.js";
import { writeWorld, readWorld } from "../shared/proto.js";

import { EAVE, FENCE, CRATE, BOX } from "./spots.js";

const island = MAPS.island;
const scene = (...boxes) => {
  const world = makeContacts(() => 0);
  for (const [x0, y0, z0, x1, y1, z1] of boxes) {
    const p = [];
    for (const z of [z0, z1])
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1]
      ])
        p.push(x, y, z);
    world.add(
      p,
      [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]
    );
  }
  return world;
};

function play(map, s, count, controls = {}) {
  let high = s.z,
    first = null;
  for (let i = 0; i < count; i++) {
    advance(s, { n: QUANTUM, turn: 0, f: 0, s: 0, jump: false, ...controls }, map);
    high = Math.max(s.z, high);
    if (s.touch && !first) first = { i: i + 1, ...s.touch };
  }
  return { high, first };
}

test("automatic step stops at one yard, with the same cutoff at walking and running speed", () => {
  for (const h of [0.12, 0.47, 0.74, 0.9, STEP, STEP + 0.001, 1.3])
    for (const walk of [false, true]) {
      const map = scene([-2, 0, 0, 2, 8, h]),
        s = newMover({ y: -1 });
      play(map, s, 175, { f: 1, walk });
      if (h <= STEP) {
        expect(s.y).toBeGreaterThan(0.5);
        expect(s.z).toBeCloseTo(h, 7);
      } else {
        expect(s.y).toBeCloseTo(-R, 3);
        expect(s.z).toBe(0);
      }
    }
});

test("landing requires the tip of the foot near the ledge, even against a taller wall", () => {
  for (const width of [0.1, 0.2, 0.22, 0.24, 0.29]) {
    const m = scene([-2, 0, 0, 2, 1, 5], [-2, -width, 0, 2, 0, 1.2]);
    const s = newMover({ y: -1.6, vy: 3, vz: 7.275, air: true, free: false });
    play(m, s, 375);
    expect(s.air).toBe(false);
    expect(s.z).toBeCloseTo(width < 0.23 ? 0 : 1.2 - (R - width) * POINT, 3);
  }
  const post = scene([-0.02, -0.02, 0, 0.02, 0.02, 1]),
    s = newMover({ x: 0.05, y: 0.05, z: 1.3, air: true });
  play(post, s, 200);
  expect(s.z).toBeCloseTo(1 - Math.hypot(0.03, 0.03) * POINT, 4);
});

test("repeated jumping does not ratchet up a wall or an inside corner", () => {
  for (const h of [1.68, 1.8, 2, 3.8])
    for (const turn of [0, 0.45]) {
      const m = scene([-12, 0, 0, 12, 10, h], [0.6, -12, 0, 8, 0, h]);
      const s = newMover({ y: -0.6 });
      const { high } = play(m, s, 1100, { f: 1, jump: true, turn: packTurn(turn) });
      expect(high).toBeLessThan(1.51);
      expect(s.y).toBeLessThan(0);
    }
});

test("headroom limits both a step and the jump arc", () => {
  const m = scene([-3, -3, 2.2, 3, 3, 2.4], [-2, 0, 0, 2, 2, 0.75]);
  const s = newMover({ y: -1 });
  play(m, s, 100, { f: 1 });
  expect(s.y).toBeLessThan(0);
  expect(s.z + TALL).toBeLessThanOrEqual(2.2);
  const a = newMover({ y: -2 });
  play(m, a, 1, { jump: true });
  const eta = landing(a, m);
  const { high, first } = play(m, a, 250);
  expect(high).toBeCloseTo(2.2 - TALL, 6);
  expect(eta).toBeCloseTo(first.i * SECONDS, 6);
  expect(a.z).toBe(0);
});

test("a fall loses inward motion at a wall, but a normal jump keeps its momentum", () => {
  const m = scene([-2, 0, 4, 2, 0.5, 16]);
  for (const loose of [false, true]) {
    const s = newMover({ y: -0.4, z: 9, vy: PACE.run, vx: 1, loose, air: true, free: false });
    play(m, s, 40);
    expect(s.vy).toBeCloseTo(loose ? 0 : PACE.run, 5);
    expect(s.vx).toBeCloseTo(1, 5);
    expect(s.vz).toBeCloseTo(-GRAVITY * 40 * SECONDS, 6);
    play(m, s, 260);
    if (loose) expect(s.y).toBeLessThan(0);
    else expect(s.y).toBeGreaterThan(0);
  }
});

test("a ramp below 50 degrees supports feet, a steeper face does not", () => {
  for (const degrees of [35, 49, 51, 60]) {
    const m = scene(),
      h = 4 * Math.tan((degrees * Math.PI) / 180);
    m.add([-3, 0, 0, 3, 0, 0, 3, 4, h, -3, 4, h], [0, 1, 2, 0, 2, 3]);
    const s = newMover({ y: -0.6 });
    play(m, s, 130, { f: 1 });
    if (degrees < 50) {
      expect(s.y).toBeGreaterThan(2);
      expect(s.z).toBeCloseTo((s.y * h) / 4, 5);
    } else {
      expect(s.y).toBeLessThan(0.25);
      expect(s.z).toBeLessThan(0.5);
    }
  }
});

test("a real low wall, a crate and a box all take the player's weight", () => {
  for (const [on, half] of [
    [FENCE, 0.325],
    [CRATE, 0.28],
    [BOX, 0.26]
  ]) {
    const { x, y, h } = on.back(half + 2);
    const s = newMover({ x, y, h, z: island.gz(x, y) });
    const turn = packTurn(h);
    const steps = Math.round((half + 2) / PACE.run / SECONDS);
    const up = play(island, s, steps, { f: 1, turn });
    expect(s.z - on.z).toBeCloseTo(on.up, 2);
    expect(up.high - on.z).toBeLessThan(on.up + 0.05);
    expect(island.fits(s.x, s.y, s.z)).toBe(true);
    play(island, s, 120, { f: 1, turn });
    expect(Math.hypot(s.x - x, s.y - y)).toBeGreaterThan(half * 2 + 3);
    expect(s.z).toBeLessThan(island.gz(s.x, s.y) + 0.1);
  }
});

test("the stone arch has a real underside and walking under it still works", () => {
  const s = newMover({ x: 95, y: 456, z: island.gz(95, 456) }),
    ground = s.z;
  play(island, s, 1, { jump: true });
  const eta = landing(s, island);
  const { high, first } = play(island, s, 280);
  expect(high - ground).toBeGreaterThan(1.15);
  expect(high - ground).toBeLessThan(1.35);
  expect(first.i * SECONDS).toBeCloseTo(eta, 6);
  play(island, s, 130, { f: 1 });
  expect(s.y).toBeGreaterThan(458);
});

test("server corrections retain falling and wedge state, excluding display offsets", () => {
  const s = newMover({ loose: true, bumped: true, wedge: 19, air: true, lift: -0.25, z: 12 });
  const result = readWorld(writeWorld(1, 2, 3, s, new Uint8Array()).buffer).own;
  expect(result.loose).toBe(true);
  expect(result.bumped).toBe(true);
  expect(result.wedge).toBe(19);
  expect(result.z).toBe(12);
  expect(result.lift).toBeUndefined();
});

test("holding Space under the eave stops after one bump, then resumes outside", () => {
  const { x, y, h } = EAVE.back(0.2),
    turn = packTurn(h);
  const s = newMover({ x, y, h, z: island.gz(x, y) }),
    ground = s.z;
  let lands = 0;
  for (let i = 0; i < 760; i++) {
    advance(s, { n: QUANTUM, f: 0, s: 0, turn, jump: true }, island);
    if (s.touch) lands++;
  }
  expect(lands).toBe(1);
  expect(s.air).toBe(false);
  expect(s.bumped).toBe(true);
  play(island, s, 1, { turn });
  expect(s.bumped).toBe(false);
  expect(play(island, s, 100, { jump: true, turn }).first).not.toBeNull();
  const out = play(island, s, 300, { jump: true, f: -1, turn });
  expect(out.high - ground).toBeGreaterThan(1.3);
  expect(s.bumped).toBe(false);
});
