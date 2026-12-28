import { test, expect } from "bun:test";
import { playback, routes } from "./playback.js";
import { Trail, Own } from "../net.js";
import { advance, QUANTUM, SECONDS } from "../shared/fixed.js";
import { newMover, PACE, UNIT, GRAVITY } from "../shared/move.js";
import { motionSamples } from "../server/motion.js";

// Use the timestamps of actual movement boundaries. A slow draw can first
// display a landing several ticks later on one of the screens.
const ms = (t) => Math.round(t * 1000);
const changes = (rows, flag) => rows.filter((q, i) => i && flag(q) && !flag(rows[i - 1]));
function transitions(rows, air) {
  return changes(rows, (q) => q.air === air).map((q) => ms(q.t - (air ? q.motion.airborne : q.motion.landed)));
}
const profiles = [
  [30, 144, 0, 0],
  [60, 60, 0, 0],
  [144, 30, 0, 0],
  [60, 90, 80, 40],
  [[7, 9, 17, 28, 12, 35, 18, 24], [14, 13, 22, 10, 9, 35, 17], 80, 40],
  [144, 60, 100, 80],
  [10, 30, 0, 0],
  [240, 60, 0, 0]
];
for (const far of [false, true])
  test(
    (far ? "Distant" : "Nearby") + " observers see every takeoff and contact on the original tick",
    () => {
      for (const [owner, viewer, lag, jitter] of profiles)
        for (const route of Object.keys(routes)) {
          const { truth, self, seen, contacts, packets, fixes, dropped } = playback(route, {
            owner,
            viewer,
            lag,
            jitter,
            far
          });
          const launches = changes(truth, (q) => q.air).map((q) => ms(q.t - SECONDS));
          expect(launches.length).toBe(contacts.length);
          expect(fixes + dropped).toBe(0);
          expect(packets.every((s, i) => i === 0 || s.t > packets[i - 1].t)).toBe(true);
          for (const rows of [self, seen]) {
            expect(rows.length).toBeGreaterThan(30);
            expect(rows.every((r, i) => !i || r.t >= rows[i - 1].t)).toBe(true);
            expect(rows.every((q) => Number.isFinite(q.x + q.y + q.z + q.body + q.speed))).toBe(true);
            expect(transitions(rows, true)).toEqual(launches);
            expect(transitions(rows, false)).toEqual(contacts.map(ms));
            const jumps = changes(rows, (q) => q.air).map((q) => q.motion.jumped);
            expect(jumps).toEqual(launches.map((t, i) => !(route === "rail" && i === 1)));
          }
        }
    },
    40000
  );

test("an entire landing and relaunch inside a command remain two distinct boundaries", () => {
  const s = newMover(),
    map = { push() {}, floorAt: () => 0 };
  const start = { turn: 0, f: 1, s: 0, jump: true, walk: false };
  const own = new Own(s);
  own.map = map;
  own.move({ ...start, n: 204 * QUANTUM });
  expect(s.air).toBe(true);
  own.move({ ...start, n: 10 * QUANTUM });
  const { airborne, landed, jumped } = own.animation();
  expect(s.air && jumped).toBe(true);
  expect(airborne).toBeCloseTo(landed, 8);
  expect(landed).toBeCloseTo(s.touch.ago, 8);
  expect(landed).toBeGreaterThan(0.004);
  own.reset(8, { x: 4, y: 3, h: 0, z: 0 });
  expect(own.animation().airborne).toBeUndefined();
  expect(own.animation().landed).toBeUndefined();
});

test("pressing into the cottage reports the stop, and releasing against the wall reports the key change", () => {
  const { seen, truth } = playback("wall", { owner: 30, viewer: 144 });
  const moving = (q) => q.speed > 0.12;
  const stop = (rows) => rows.find((q, i) => i && q.t > 4.5 && moving(rows[i - 1]) && !moving(q));
  const blocked = stop(seen),
    real = stop(truth);
  expect(ms(blocked.t - blocked.motion.gait)).toBe(ms(real.t - SECONDS));
  expect(Math.abs(blocked.y - real.y)).toBeLessThan(0.001);
  expect(blocked.t - real.t).toBeLessThan(0.009);
  expect(seen.filter((q) => q.t >= 4.76 && q.t < 4.99).every((q) => q.keys && !moving(q))).toBe(true);
  expect(seen.filter((q) => q.t >= 5.01).every((q) => q.keys === false && !moving(q))).toBe(true);
});

test("tap direction and leg spring follow the player's clock at very different draw rates", () => {
  for (const [owner, viewer] of [
    [30, 144],
    [144, 30],
    [60, 90]
  ]) {
    const { seen, truth } = playback("changes", { owner, viewer, lag: 80, jitter: 40 });
    let worst = 0;
    for (const q of seen) {
      const n = q.t / SECONDS,
        i = Math.floor(n),
        f = n - i,
        a = truth[i],
        b = truth[i + 1];
      if (!a || !b) continue;
      worst = Math.max(worst, Math.abs(q.body - a.body - f * (b.body - a.body)));
    }
    expect(worst).toBeLessThan(0.02);
  }
});

test("crate ascent and the fence drop follow physical support with the same visual step easing", () => {
  for (const name of ["crate", "rail"]) {
    const { seen, truth } = playback(name, { owner: 30, viewer: 144 });
    let worst = 0;
    for (const q of seen) {
      const n = q.t / SECONDS,
        i = Math.floor(n),
        f = n - i,
        a = truth[i],
        b = truth[i + 1];
      if (!a || !b) continue;
      const height = (1 - f) * (a.z + a.lift) + f * (b.z + b.lift);
      worst = Math.max(worst, Math.abs(q.z - height));
    }
    expect(worst).toBeLessThan(0.026);
  }
});

test("a late packet under the arch continues the ballistic rise without penetrating the ceiling", () => {
  const { seen, truth, packets } = playback("arch", { owner: 144, viewer: 60, lag: 100, jitter: 80 });
  const missing = seen.filter((q) => q.air && !packets.some((p) => p.at <= q.at && p.t > q.t));
  expect(missing.length).toBeGreaterThan(0);
  for (const q of missing) {
    const n = q.t / SECONDS,
      i = Math.floor(n);
    expect(q.z).toBeCloseTo(truth[i].z + (truth[i + 1].z - truth[i].z) * (n - i), 3);
  }
  const top = Math.max(...truth.map((f) => f.z));
  expect(Math.max(...seen.map((q) => q.z))).toBeLessThan(top + 0.002);
});

test("a stalled line never invents an unconfirmed landing, and cannot extrapolate beyond 100 ms", () => {
  const trail = new Trail({ x: 0, y: 0, z: 0, h: 0 });
  const sample = (t, air, z) => ({ t, x: 0, y: t, z, h: 0, want: 0, back: false, keys: true, go: true, air });
  trail.add(sample(0, false, 0));
  trail.add(sample(0.004, true, 0.004 * (7 - GRAVITY * 0.002)));
  trail.add(sample(0.048, true, 0.048 * (7 - GRAVITY * 0.024)));
  trail.at(0.04, 0.04);
  trail.at(0.085, 0.045);
  expect(trail.is.z).toBeCloseTo(0.085 * (7 - (GRAVITY * 0.085) / 2), 5);
  trail.at(0.148, 0.063);
  const z = trail.is.z;
  trail.at(0.75, 0.05);
  expect(trail.is.z).toBeCloseTo(z, 6);
  expect(trail.is.air).toBe(true);
});

test("a delayed direction change or stale sample cannot rewind an observer", () => {
  const trail = new Trail({ x: 0, y: 0, z: 0, h: 0 });
  const q = (t, x) => ({ t, x, y: 0, z: 0, h: 0, want: 0, air: false, back: false, go: true });
  trail.add(q(0, 0));
  trail.add(q(0.04, 0.24));
  const shown = trail.at(0.078, 0.02);
  trail.add(q(0.06, 0.36));
  trail.add(q(0.05, -8));
  trail.add(q(0.1, 0.12));
  expect(trail.at(0.09, 0.012)).toBeGreaterThan(shown);
  expect(trail.list.some((q) => q.x === -8)).toBe(false);
});

test("additional samples are bounded even during a backlog of alternating commands", () => {
  const S = newMover(),
    player = { S, id: 2, t: 0 },
    out = [];
  const clock = motionSamples(player, out);
  for (let i = 0; i < 200; i++) {
    advance(
      S,
      { n: QUANTUM, f: 0, s: i % 2 ? 1 : -1, turn: 0, jump: false },
      { floorAt: () => 0, push() {} },
      clock.tick
    );
    player.t += QUANTUM;
  }
  clock.finish();
  expect(out.length).toBeLessThanOrEqual(9);
  expect(out.at(-1).t * UNIT).toBeCloseTo(200 * SECONDS, 6);
  expect(S.speed).toBeCloseTo(PACE.run, 5);
});

test("replaying a correction keeps the clock and rebuilds the unacknowledged takeoff", () => {
  const own = new Own(newMover());
  own.map = { push() {}, floorAt: () => 0 };
  const cmd = { f: 0, s: 0, jump: false, walk: false, n: QUANTUM * 5, turn: 0 };
  own.move({ ...cmd });
  const first = { ...own.open[0].is, x: 0.05 };
  own.move({ ...cmd, jump: true });
  const time = own.time,
    airborne = own.animation().airborne;
  own.answer(1, first);
  expect(own.fixes).toBe(1);
  expect(own.time).toBe(time);
  expect(own.animation().airborne).toBe(airborne);
  expect(own.animation().jumped).toBe(true);
  own.reset(8, { x: 1, y: 0, z: 2, vz: -4, air: true, loose: true });
  own.move({ ...cmd });
  expect(own.animation().jumped).toBeUndefined();
  expect(own.animation().airborne).toBeUndefined();
});

test("appearing in mid-air or teleporting never invents a fresh jump", () => {
  const t = new Trail({ x: 1, y: 0, z: 2, h: 0 });
  for (const [time, x, z] of [
    [0.1, 1, 2],
    [0.15, 1, 1.9],
    [0.2, 12, 4],
    [0.25, 12, 4.1]
  ])
    t.add({ t: time, x, y: 0, z, h: 0, want: 0, back: false, air: true, go: false });
  t.at(0.16, 0.016);
  expect(t.is.motion.airborne).toBeUndefined();
  t.at(0.25, 0.016);
  expect(t.is.x).toBe(12);
  expect(t.is.motion.airborne).toBeUndefined();
});
