// PAGE=5204 node walltest.mjs. Two real windows using their normal render
// loops. Set LINE=slow=80&shaky=40 to exercise ordered, uneven delivery.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:" + (process.env.PAGE ?? 5204);
const port = "5306";
const child = spawn("bun", ["tests/wall-server.js"], {
  env: { ...process.env, PAGES: origin, PORT: port, DB: ":memory:" },
  stdio: ["ignore", "ignore", "inherit"]
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error("Test server stopped");
    try {
      if ((await fetch("http://127.0.0.1:" + port + "/")).ok) break;
    } catch {}
    await wait(50);
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]
  });
  const errors = [];
  const open = async (name, sex) => {
    const p = await browser.newPage({ viewport: { width: 720, height: 480 } });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(origin + "/?port=" + port + "&name=" + name + "&sex=" + sex + "&" + (process.env.LINE ?? ""));
    await p.waitForFunction(() => window.__ready && __t.net.ready, null, { timeout: 60000 });
    return p;
  };
  const A = await open("Runner", process.env.SEX ?? "m"),
    B = await open("Observer", "f");
  const id = await A.evaluate(() => window.__t.net.id);
  await B.waitForFunction((id) => __t.G.view.some((v) => v.unit.id === id && v.person.footing), id);
  await wait(1000);
  for (const [page, mine] of [
    [A, true],
    [B, false]
  ])
    await page.evaluate(
      ({ mine, id }) => {
        const { G, net, me } = window.__t;
        const person = mine ? me : G.view.find((v) => v.unit.id === id).person;
        const remote = net.people.get(id);
        const step = person.step.bind(person);
        const frames = (window.framesSeen = []);
        person.step = (...args) => {
          step(...args);
          const t = mine ? net.own.time : remote.clock.now;
          frames.push({
            t,
            x: person.x,
            y: -person.z,
            z: person.y,
            go: person.go,
            air: person.air,
            leapt: person.leapt,
            weight: person.airk,
            motion: person.motion,
            dt: args[0],
            speed: args[5]
          });
        };
      },
      { id, mine }
    );
  await A.bringToFront();
  // Include idle frames on both screens. Otherwise the first sample
  // can already be moving, so the first recorded start is the reverse.
  for (const p of [A, B]) await p.waitForFunction(() => window.framesSeen.length >= 8 && !window.framesSeen.at(-1).go);
  await A.keyboard.down("w");
  await A.waitForFunction(() => (window.ran ||= __t.S.speed > 4) && __t.S.speed < 0.12, null, { timeout: 4000 });
  await wait(340);
  await A.keyboard.down("Space");
  await wait(510);
  assert.ok(await A.evaluate(() => __t.S.bumped && !__t.S.air), "The roof must interrupt the jump");
  await A.keyboard.up("Space");
  await A.keyboard.up("w");
  await wait(370);
  await A.keyboard.down("s");
  await wait(570);
  await A.keyboard.up("s");
  await wait(400);
  await A.keyboard.press("Space", { delay: 42 });
  await wait(1250);
  for (const code of ["a", "d", "a"]) {
    await A.keyboard.down(code);
    await wait(190);
    await A.keyboard.up(code);
  }
  await wait(1100);
  const record = async (p) =>
    p.evaluate(() => ({ frames: window.framesSeen, fixes: __t.own.fixes, connected: __t.net.ready }));
  const local = await record(A),
    remote = await record(B);
  const extract = ({ frames, fixes, connected }) => {
    assert.equal(fixes, 0);
    assert.ok(connected);
    assert.equal(frames[0].go, 0);
    const changes = (key, value) => frames.filter((r, i) => i && r[key] === value && frames[i - 1][key] !== value);
    const launches = changes("air", true),
      landings = changes("air", false);
    assert.ok(launches.every((q) => q.leapt));
    const at = (q, k) => Math.round((q.t - q.motion[k]) * 1000);
    const starts = changes("go", 1),
      stops = changes("go", 0);
    const held = frames.filter((f) => f.t > stops[0].t + 0.1 && f.t < launches[0].t - 0.01);
    const flight = frames.filter((f) => f.air && f.t < landings[0].t);
    assert.ok(held.length > 0 && held.every((q) => !q.go), "Idle at the wall");
    return {
      start: at(starts[0], "gait"),
      stop: at(stops[0], "gait"),
      pos: stops[0].y,
      ups: launches.map((f) => at(f, "airborne")),
      downs: landings.map((f) => at(f, "landed")),
      drawn: landings.map((f) => Math.round(f.t * 1000)),
      short: Math.max(...flight.map((f) => f.weight)),
      full: Math.max(...frames.filter((f) => f.air && f.t > landings[0].t + 0.7).map((f) => f.weight)),
      longest: Math.round(1000 * Math.max(...frames.map((f) => f.dt)))
    };
  };
  const a = extract(local),
    b = extract(remote);
  console.log("Player", a, "Observer", b);
  assert.deepEqual(errors, []);
  assert.equal(a.start, b.start);
  assert.equal(a.stop, b.stop);
  assert.ok(Math.abs(a.pos - b.pos) < 0.005);
  assert.equal(a.ups.length, 2);
  assert.equal(a.downs.length, 2);
  assert.deepEqual(a.ups, b.ups);
  assert.deepEqual(a.downs, b.downs);
  assert.ok(a.downs[0] - a.ups[0] < 250 && a.downs[1] - a.ups[1] > 760);
  for (const q of [a, b]) assert.ok(q.short < 0.25 && q.full > 0.95);
  console.log("Wall stop, short hop, full jump and both ground contacts matched. No position corrections.");
} finally {
  await browser?.close();
  child.kill();
}
