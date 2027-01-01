import { test, expect } from "bun:test";
import { Input } from "../input.js";
import { Net, Own } from "../net.js";
import { newMover, packTurn, PACE, UNIT, PLACE } from "../shared/move.js";
import { QUANTUM, LIMIT, landing, advance } from "../shared/fixed.js";
import { readSteps, writeSteps } from "../shared/proto.js";
import { MAPS } from "../shared/maps.js";
import { World } from "../server/world.js";
import { FENCE } from "./spots.js";

const flat = { push() {}, floorAt: () => 0 };
const rates = [10, 15, 20, 30, 60, 75, 120, 144, 165, 240, 360, [6, 9, 20, 85, 1, 120, 5]];
const fence = d => { const p = FENCE.back(.325 + d); return { ...p, z: MAPS.island.gz(p.x, p.y) }; };      // d metres before the low wall of the churchyard
const tap = [[0, "KeyW", true], [0, "Space", true], [100, "Space", false], [500, "KeyW", false]];

// Supply events only when a browser would have received them. Compare simulated
// time and first contacts, not the first picture drawn after a landing.
function run(rate, events, duration = 1000, at = {}, map = flat) {
  const S = newMover({ off: 0, walk: false, auto: false, ...at });
  const own = new Own(S), keys = new Set(), buttons = [false, false];
  own.map = map;
  const input = new Input(own, keys, buttons), contacts = [];
  let i = 0, time = 0, frame = 0, units = 0, minSpeed = Infinity, last = S.y;
  while (time < duration - 1e-7) {
    const next = Math.min(duration, time + (Array.isArray(rate) ? rate[frame++ % rate.length] : 1000 / rate));
    while (i < events.length && events[i][0] <= next + 1e-7) {
      const [t, code, on] = events[i++];
      if (code === "turn" || code === "orbit") input.look(t, on, code === "turn");
      else {
        if (code.startsWith("Mouse")) buttons[code === "Mouse2" ? 1 : 0] = on;
        else if (on) keys.add(code); else keys.delete(code);
        input.key(t, code, on);
      }
    }
    input.run((next - time) / 1000, next, false, c => {
      own.move(c);
      units += c.n;
    });
    if (S.touch) contacts.push([units - Math.round(S.touch.ago / UNIT), S.touch.z]);
    const y = own.drawn().y;
    // Above 250 Hz the very first frame may precede the first input tick.
    // Once moving, even frames without a tick must advance smoothly.
    if (time >= 4) minSpeed = Math.min(minSpeed, (y - last) * 1000 / (next - time));
    last = y;
    time = next;
  }
  return { own, contacts, units, minSpeed, state: [...PLACE, "h", "off", "auto", "walk"].map(k => S[k]) };
}

test("low wall: the same 402 approaches land on the same side of the lip", () => {
  // Both boundaries: just too far to get on top, and just near enough to fly over.
  const surfaces = new Set();
  for (const mm of [...Array.from({ length: 201 }, (_, i) => i+3600),
                    ...Array.from({ length: 201 }, (_, i) => i+4510)]) {
    const start = fence(mm / 1000);
    const jump = fps => run(fps, tap, 900, start, MAPS.island).contacts;
    const base = jump(60);
    expect(base.length).toBe(1);
    const up = base[0][1] - FENCE.z;
    surfaces.add(up > .5);
    if (mm === 3610) expect(up).toBeLessThan(.1);
    if (mm === 3790) expect(up).toBeCloseTo(FENCE.up, 2);
    for (const fps of [30, 120, 144, 240]) expect(jump(fps)).toEqual(base);
  }
  expect(surfaces.size).toBe(2);
}, 40000);

test("fixed input clock keeps both running speed and the displayed position smooth", () => {
  for (const rate of rates) {
    const r = run(rate, [[0, "KeyW", true]]);
    expect(r.units).toBe(20000);
    expect(r.own.S.y).toBeCloseTo(PACE.run, 8);
    expect(r.minSpeed).toBeCloseTo(PACE.run, 7);
    expect(r.own.out.every(c => c.n > 0 && c.n <= LIMIT && c.n % QUANTUM === 0)).toBe(true);
  }
});

test("press and release inside one tick still jumps once at every frame rate", () => {
  for (const rate of rates) {
    const r = run(rate, [[5, "Space", true], [6, "Space", false]]);
    expect(r.contacts).toEqual([[16640, 0]]);
    expect(r.own.out.filter(c => c.jump).map(c => c.n)).toEqual([QUANTUM]);
  }
});

test("timestamped turns, both mouse buttons, autorun, walk, strafing and hops", () => {
  const actions = [
    [2, "KeyR", true], [5, "KeyR", false], [11, "ArrowRight", true],
    [73, "Space", true], [140, "Mouse0", true], [150, "orbit", .4],
    [170, "Mouse2", true], [201, "turn", -.8], [232, "Mouse0", false],
    [250, "Mouse2", false], [381, "KeyZ", true], [398, "KeyZ", false],
    [412, "KeyD", true], [602, "KeyD", false], [726, "KeyW", true],
    [1093, "KeyW", false], [1910, "ArrowRight", false], [2021, "Space", false]
  ];
  const base = run(60, actions, 3000);
  expect(base.contacts.length).toBe(3);
  expect(base.own.S.auto).toBe(false);
  expect(base.own.S.walk).toBe(true);
  for (const rate of rates) {
    const r = run(rate, actions, 3000);
    expect(r.state).toEqual(base.state);
    expect(r.contacts).toEqual(base.contacts);
  }
});

test("forecast uses the same fence contact tick even when entering support below the top", () => {
  const S = newMover(fence(4.55)), map = MAPS.island, end = 176;
  for (let i = 1; i <= end; i++) {
    advance(S, { n: QUANTUM, turn: packTurn(FENCE.h), f: i <= 125 ? 1 : 0, s: 0, jump: i === 1 }, map);
    if (i < end) expect(landing(S, map)).toBeCloseTo((end - i) * .004, 8);
  }
  expect(S.touch.z - FENCE.z).toBeGreaterThan(.7);
  expect(S.touch.z - FENCE.z).toBeLessThan(FENCE.up - .03);
  expect(landing(S, map)).toBeUndefined();
});

test("wire rejects partial ticks, and server repeats the recorded fence jump exactly", () => {
  for (const n of [0, 1, 79, 81, 333, 961, 1000]) {
    expect(readSteps(new DataView(writeSteps(1, 1, [{ n, f: 1, s: 0, turn: 0 }])))).toBeNull();
  }
  const world = new World();
  world.step(1);
  const p = world.join({ name: "Runner", guest: true }, () => {}, world.time);
  for (const rate of rates) {
    const start = fence(4.1);
    p.place.putAt(p, start);
    const r = run(rate, tap, 900, start, MAPS.island);
    const first = p.ack + 1;
    for (let i = 0; i < r.own.out.length; i += 100) {
      const bytes = writeSteps(p.epoch, first + i, r.own.out.slice(i, i + 100));
      expect(world.steps(p, readSteps(new DataView(bytes)))).toBe(true);
    }
    const news = [];
    p.run(world.time + 1, 1, MAPS.island, news);
    expect(p.dropped).toBe(0);
    expect(news.some(q => q.mark && !q.air && Math.abs(q.z - FENCE.z - FENCE.up) < .01)).toBe(true);
    expect(r.own.note(p.S)).toEqual(r.own.note(r.own.S));
  }
});

test("a slow frame sends the whole turn in one batch, including a short jump", () => {
  const S = newMover({ off: 0 }), keys = new Set(["KeyW", "ArrowRight"]);
  const net = new Net({ S, later: true, now: () => .1 });
  net.ready = true;
  net.own.map = flat;
  const packets = [];
  net.post = bytes => packets.push(readSteps(new DataView(bytes)));
  const input = new Input(net.own, keys, []);
  input.key(42, "Space", true);
  input.key(43, "Space", false);
  input.run(.1, 100, false, (c, last) => net.move(c, last));
  expect(packets.length).toBe(1);
  expect(packets[0].steps.reduce((n, c) => n + c.n, 0)).toBe(2000);
  expect(packets[0].steps.filter(c => c.jump).length).toBe(1);
  expect(net.own.out.length).toBe(0);
});

test("prediction replay and a fresh placement discard fractional movement safely", () => {
  const S = newMover(), own = new Own(S);
  own.reset(1, {}, flat);
  const c = { f: 1, s: 0, jump: false, turn: 0, walk: false };
  own.move({ ...c, n: own.length(.101) });
  const corrected = { ...own.open[0].is, x: .125 };
  own.answer(1, corrected);
  expect(S.x).toBe(.125);
  expect(S.y).toBeCloseTo(PACE.run * .1, 8);
  expect(own.drawn().y).toBeCloseTo(PACE.run * .101, 8);
  own.reset(2, { x: 10, y: 1 }, flat);
  expect(own.length(.003)).toBe(0);
  expect(own.drawn().y).toBe(1);
  expect(own.open).toEqual([]);
});
