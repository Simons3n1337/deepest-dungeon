// PAGE=5206 node cameratest.mjs. Use the actual controller, pose palette
// and projection. The comparison itself runs in a solo test window.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]
});
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("thornwick-dist", "9.23"));
  await page.goto("http://127.0.0.1:" + (process.env.PAGE ?? 5206) + "/camera.html?frame");
  const ready = () => page.waitForFunction(() => window.cameraReady, null, { timeout: 60000 });
  await ready();
  const ui = () =>
    page.evaluate(() => ({
      labels: Array.from(document.querySelectorAll(".panel output"), (e) => e.textContent),
      time: +document.getElementById("scrub").value,
      saving: !document.getElementById("use").hidden,
      width: document.documentElement.scrollWidth - innerWidth,
      saved: localStorage.getItem("thornwick-dist")
    }));
  const first = await ui();
  assert.deepEqual(first.labels, ["5.6 m", "9.0 m", "13.7 m"]);
  assert.ok(!first.saving);
  for (const [i, key] of ["1", "2", "3"].entries()) {
    await page.keyboard.press(key);
    const focused = await ui();
    assert.equal(focused.time, first.time);
    assert.deepEqual(focused.labels, [first.labels[i]]);
    assert.ok(focused.saving);
  }
  await page.keyboard.press("a");
  await page.keyboard.press("ArrowRight");
  assert.ok((await ui()).time > first.time);
  await page.click("#frame");
  assert.deepEqual(await ui(), first);
  await page.click("#route-arch");
  await ready();
  await page.click("#frame");
  const vault = await ui();
  assert.ok(parseFloat(vault.labels[0]) > parseFloat(vault.labels[1]) + 3);
  assert.equal(vault.saved, "9.23");
  await page.setViewportSize({ width: 393, height: 860 });
  assert.equal((await ui()).width, 0);
  await page.setViewportSize({ width: 1366, height: 900 });
  const data = await page.evaluate(async () => {
    const { prepare, rate, zooms } = await import("/views/path.js");
    const win = document.querySelector("iframe").contentWindow;
    const game = win.__t;
    const { cam, crowd } = game;
    // Project every high-detail body vertex. Exclude hair and equipment so
    // both characters are measured in the same way regardless of outfit.
    function heights(f, sex) {
      const g = crowd.kinds[sex].geo[0].skin,
        p = f.pose;
      const o = f.origin,
        v = f.axis,
        cp = Math.hypot(v.x, v.y);
      const min = zooms.map(() => Infinity),
        max = zooms.map(() => -Infinity);
      for (let i = 0; i < g.pos.length / 3; i++) {
        const a = g.pos[i * 3],
          b = g.pos[i * 3 + 1],
          c = g.pos[i * 3 + 2];
        let x = 0,
          y = 0,
          z = 0;
        for (let j = 0; j < 4; j++) {
          const idx = 4 * i + j,
            k = g.bi[idx] * 12,
            w = g.bw[idx];
          if (!w) continue;
          x += w * (p[k] * a + p[k + 1] * b + p[k + 2] * c + p[k + 3]);
          z += w * (p[k + 4] * a + p[k + 5] * b + p[k + 6] * c + p[k + 7]);
          y -= w * (p[k + 8] * a + p[k + 9] * b + p[k + 10] * c + p[k + 11]);
        }
        x -= o.x;
        y -= o.y;
        z -= o.z;
        const along = x * v.x + y * v.y;
        const up = z * cp - (v.z * along) / cp;
        for (let j = 0; j < zooms.length; j++) {
          const depth = f.views[j].distance - along - z * v.z;
          const h = up / (2 * Math.tan(cam.fov / 2) * depth);
          min[j] = Math.min(min[j], h);
          max[j] = Math.max(max[j], h);
        }
      }
      return max.map((m, i) => 100 * (m - min[i]));
    }
    const result = [];
    for (const sex of ["f", "m"]) {
      const rows = prepare(win, game, "run", sex);
      const body = rows.filter((f, i) => i >= rate * 0.25 && i % 6 === 0).map((f) => heights(f, sex));
      const size = zooms.map((_, j) => +(body.reduce((n, q) => n + q[j], 0) / body.length).toFixed(2));
      const fixed = rows.every((f) => f.views.every((v, i) => v.distance === zooms[i]) && f.pitch === 0.2);
      const jump = prepare(win, game, "jump", sex);
      const arch = prepare(win, game, "arch", sex);
      const pulls = arch.slice(1).map((f, i) => arch[i].views[1].distance - f.views[1].distance);
      const cottage = prepare(win, game, "cottage", sex);
      const distances = cottage.map((f) => f.views[1].distance);
      result.push({
        sex,
        size,
        fixed,
        fov: cam.fov,
        length: rows.at(-1).length,
        travelTime: (rows.length - 1) / rate,
        launch: jump.findIndex((f) => f.air),
        touch: jump.findIndex((f, i) => i > 0 && jump[i - 1].air && !f.air),
        jumpLength: jump.at(-1).length,
        peakPull: Math.max(...pulls),
        archDistance: arch[168].views[1].distance,
        cottageNear: Math.min(...distances),
        cottageEnd: distances.at(-1),
        stationary: cottage.at(-1).length
      });
    }
    return result;
  });
  for (const r of data) {
    console.log(r);
    assert.equal(r.fov, 0.943);
    assert.ok(r.fixed);
    assert.ok(Math.abs(r.length - 4.6 * 6.4008) < 1e-6 && r.travelTime === 4.6);
    assert.ok(r.size[0] > r.size[1] && r.size[1] > r.size[2] && r.size[2] > 8 && r.size[0] < 40);
    // The village road rises 18 cm in this jump. The 4 ms mover leaves
    // the ground at 1.632 s and lands at 2.432 s, displayed at 60 Hz.
    assert.deepEqual([r.launch, r.touch], [99, 146]);
    assert.ok(Math.abs(r.jumpLength - r.length) < 1e-6);
    assert.ok(r.peakPull < 1 && r.archDistance > 3 && r.archDistance < 5);
    assert.ok(r.cottageNear < 4 && r.cottageEnd === 9 && r.stationary < 0.0001);
  }
  assert.equal((await ui()).saved, "9.23");
  assert.deepEqual(errors, []);
  console.log(
    "Both characters, the three zooms, projection, movement, collision, recovery and preview isolation passed."
  );
} finally {
  await b.close();
}
