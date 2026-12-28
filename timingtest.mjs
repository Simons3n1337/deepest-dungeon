// Run against a local client with PAGE=<port> node timingtest.mjs.
// Use the actual keyboard handlers, camera, animation and island in Chrome.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${process.env.PAGE ?? 5194}/?bench&crowd=0`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  await page.addStyleTag({ content: "body > *:not(canvas) {display:none!important}" });
  await page.evaluate(() => {
    window.__hold = true;
    const { engine, own, K, S, me, frame, gz } = window.__t;
    engine.stopRenderLoop();
    window.reset = (x, y, h = 0) => {
      K.clear();
      own.reset(own.epoch + 1, { x, y, h, z: gz(x, y) });
      Object.assign(S, { walk: false, auto: false, off: 0 });
      me.wear({ chest: 1, legs: 2, waist: 3, feet: 4 });
      for (let i = 0; i < 80; i++) frame(.02);
      me.ph = 0;
    };
    window.key = (code, down, t) => {
      const event = new KeyboardEvent(down ? "keydown" : "keyup", { code });
      Object.defineProperty(event, "timeStamp", { value: t });
      window.dispatchEvent(event);
    };
  });

  for (const fps of [10, 15, 30, 60, 120, 144, 240, 360]) {
    const result = await page.evaluate(fps => {
      const { S, frame, scene, own, me } = window.__t;
      reset(-2.5, -3.6);
      window.__cam = [-6.1, -3, 2.4, -2.5, .4, 1.45];
      const events = [[0, "KeyW", true], [0, "Space", true], [100, "Space", false], [500, "KeyW", false]];
      let contact, maxError = 0;
      for (let i = 1; i <= fps; i++) {
        const now = i * 1000 / fps;
        while (events.length && events[0][0] <= now) {
          const [t, code, on] = events.shift();
          key(code, on, t);
        }
        frame(1 / fps, now);
        if (S.air) maxError = Math.max(maxError, Math.abs(me.land + now / 1000 - .684));
        if (S.touch) contact = { time: now / 1000 - own.rest - S.touch.ago, height: S.touch.z };
      }
      scene.render();
      return { contact, maxError, height: S.z };
    }, fps);
    console.log("Fence", fps, result);
    assert.ok(Math.abs(result.contact?.height - .844) < .005);
    assert.ok(Math.abs(result.height - .848) < .005);
    assert.ok(Math.abs(result.contact.time - .684) < 1e-6);
    assert.ok(result.maxError < 1e-6);
    if (process.env.SHOTS && [60, 240].includes(fps))
      await page.screenshot({ path: process.env.SHOTS + "/fence-" + fps + ".jpg", quality: 95 });

    const distance = await page.evaluate(fps => {
      const { S, frame } = window.__t;
      window.__cam = null;
      reset(-3, -5, -Math.PI / 2);
      key("KeyW", true, 0);
      for (let i = 1; i <= fps; i++) frame(1 / fps, i * 1000 / fps);
      key("KeyW", false, 1001);
      return -3 - S.x;
    }, fps);
    assert.ok(Math.abs(distance - 6.4008) < .00001);
  }

  await page.evaluate(() => reset(-3, -5));
  await page.keyboard.press("Space");
  assert.ok(await page.evaluate(() => {
    window.__t.frame(.033, performance.now() + 4);
    return window.__t.S.air;
  }));
  assert.deepEqual(errors, []);
  console.log("All frame rates, prediction and short tap passed");
} finally {
  await browser.close();
}
