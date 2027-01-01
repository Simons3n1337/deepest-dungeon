// PAGE=<dev port> node footingtest.mjs
// Test both original characters in the browser, including the final skinned
// boot vertices, the movement and camera path, and the cloth bone palette.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { CRATE, BOX } from "./tests/spots.js";

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]
});
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${process.env.PAGE ?? 5202}/?bench&crowd=0`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  const result = await page.evaluate(async ({ CRATE, RIM }) => {
    window.__hold = true;
    const { me, crowd, swap, frame, scene, engine, S, K, own, gz, BONES, cam } = window.__t;
    engine.stopRenderLoop();
    const { surface } = await import("/footing.js");
    const solve = me.fitFeet;
    const palette = crowd.bones._bufferView ?? crowd.bones._texture._bufferView;
    const base = me.row * BONES * 12;

    // Reconstruct the positions fed to the skin shader from the equipped
    // swell layers, then transform by the bone texture actually used to draw.
    function sole(k, s, boot) {
      const g = k.geo[0].skin,
        indices = [s.f, s.g],
        vertices = [];
      for (let i = 0; i < g.pos.length / 3; i++) {
        const point = Array.from(g.pos.subarray(i * 3, i * 3 + 3));
        if (point[1] > 0.05) continue;
        const bones = [];
        for (let j = 0; j < 4; j++) if (g.bw[4 * i + j]) bones.push([g.bi[4 * i + j], g.bw[4 * i + j]]);
        if (!bones.some(([b]) => indices.includes(b))) continue;
        let delta = [0, 0, 0];
        for (const name of ["trousers", boot, "tunic"]) {
          const u = k.swell[0][name];
          if (u) delta = delta.map((d, j) => d * (1 - u[i * 8 + 3]) + u[i * 8 + j]);
        }
        vertices.push([point.map((v, j) => v + delta[j]), bones]);
      }
      return vertices;
    }
    function gap(vertices, height) {
      let min = Infinity;
      for (const [v, bones] of vertices) {
        const [x, y, z] = [0, 1, 2].map((j) =>
          bones.reduce((value, [b, w]) => {
            const i = base + b * 12 + 4 * j;
            return value + w * (palette[i + 3] + palette[i] * v[0] + palette[i + 1] * v[1] + palette[i + 2] * v[2]);
          }, 0)
        );
        const ground = surface(x, z, height);
        if (ground !== undefined) min = Math.min(min, y - ground);
      }
      return min;
    }
    // Independent check of the sampler against the actual near terrain
    // vertex/index buffers, including the half-metre cells round the beginning.
    const { isle } = window.__t;
    let triangles = 0,
      heightError = 0;
    for (const [x, y] of [
      [-43, 181],
      [-3, -5],
      [-1, -3]
    ]) {
      for (let i = 0; i < 20; i++) isle.see(x, y);
      const tile = isle.parts.find((t) => x >= t.x && x < t.x + 40 && y >= t.y && y < t.y + 40).m[0];
      const vertices = tile.getVerticesData("position"),
        faces = tile.getIndices();
      let count = 0;
      for (let i = 0; i < faces.length; i += 3) {
        const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
        if (Math.hypot(vertices[a] - x, vertices[a + 2] + y) > 0.85) continue;
        // The seam skirts are vertical and have no support area.
        const area =
          (vertices[b] - vertices[a]) * (vertices[c + 2] - vertices[a + 2]) -
          (vertices[b + 2] - vertices[a + 2]) * (vertices[c] - vertices[a]);
        if (!area) continue;
        const [X, Y, Z] = [0, 1, 2].map(
          (j) => 0.27 * vertices[a + j] + 0.31 * vertices[b + j] + 0.42 * vertices[c + j]
        );
        const sampled = surface(X, Z, Y);
        if (!Number.isFinite(sampled)) throw new Error("Missing floor at " + [X, Y, Z]);
        heightError = Math.max(heightError, Math.abs(Y - sampled));
        count++;
      }
      if (!count) throw new Error("Missing terrain triangles");
      triangles += count;
    }
    const checks = [];
    let finite = true,
      maxEdgeDrop = 0;
    for (const sex of ["m", "f"]) {
      if (me.sex !== sex) swap(sex);
      const k = crowd.kinds[sex];
      for (const [id, boot] of [
        [4, "boot_soft"],
        [7, "boot_tall"],
        [0, null]
      ]) {
        me.wear({ chest: 1, legs: 2, feet: id, waist: 3 });
        const shoes = k.soles.map((s) => sole(k, s, boot));
        const places = [
          ["hill", -43, 181],
          ["flat", -3, -5],
          ["crate", CRATE.x, CRATE.y],
          ["rim", RIM.x, RIM.y]
        ];
        for (const [name, x, y] of places) {
          const height = own.map.floorAt(x, y, gz(x, y) + 1.2);
          const samples = [];
          for (const on of [false, true]) {
            me.fitFeet = on ? solve : null;
            const offsets = [];
            for (let j = 0; j < 8; j++) {
              const h = (j * Math.PI) / 4;
              Object.assign(me, {
                footing: null,
                t: 0,
                ph: 0,
                fresh: true,
                st: null,
                dl: 0,
                dr: 0,
                rl: 0,
                rr: 0,
                quiet: 9,
                h,
                lh: h,
                y0: height,
                since: 9
              });
              for (let i = 0; i < 72; i++) me.step(1 / 60, x, height, -y, h, 0, false, false, 0);
              offsets.push(shoes.map((pts) => gap(pts, height)));
              finite &&= palette.subarray(base, base + BONES * 12).every(Number.isFinite);
              if (on && name === "rim")
                maxEdgeDrop = Math.max(maxEdgeDrop, me.footing.drop, ...me.footing.feet.map((f) => -f.dy));
            }
            samples.push(offsets);
          }
          if (name !== "rim") checks.push({ sex, id, name, samples });
        }
      }
    }

    // Repeat the exact same input and tick schedule on the real island.
    // Include a running jump, a stationary turn and a direction reversal.
    const replays = [];
    for (const sex of ["m", "f"]) {
      if (me.sex !== sex) swap(sex);
      me.wear({ chest: 1, legs: 2, feet: 4, waist: 3 });
      for (const hz of [30, 60, 144]) {
        function replay(on) {
          K.clear();
          const x = -43,
            y = 181,
            h = Math.PI / 2;
          own.reset(own.epoch + 1, { x, y, h, z: gz(x, y) });
          Object.assign(S, { off: 0, auto: false, walk: false, pitch: 0.6, dist: 5.6, cur: 5.6, cl: 0, cz: undefined });
          Object.assign(me, { fitFeet: on ? solve : null, footing: null, lh: h, fresh: true, t: 0, ph: 0 });
          for (let i = 0; i < 2 * hz; i++) frame(1 / hz);
          const out = [];
          for (let i = 0; i < 3 * hz; i++) {
            const t = i / hz;
            K.clear();
            if (t < 0.4) K.add("KeyW");
            if (t >= 0.13 && t < 0.24) K.add("Space");
            if (t > 1.3 && t < 1.6) K.add("ArrowLeft");
            if (t > 1.7 && t < 2.1) K.add("KeyS");
            frame(1 / hz);
            out.push({
              world: [S.x, S.y, S.z, S.vx, S.vy, S.vz, S.h, +S.air, S.touch?.z ?? 0, me.x, me.y, me.z],
              camera: cam.position.asArray(),
              pose: !!me.footing
            });
            finite &&= palette.subarray(base, base + BONES * 12).every(Number.isFinite);
          }
          scene.render();
          return out;
        }
        const a = replay(false),
          b = replay(true);
        const delta = (key) =>
          Math.max(...a.map((f, i) => Math.max(...f[key].map((x, j) => Math.abs(x - b[i][key][j])))));
        replays.push({
          sex,
          hz,
          world: delta("world"),
          camera: delta("camera"),
          air: b.some((f) => f.world[7] && !f.pose),
          land: !S.air,
          active: b.some((f) => f.pose)
        });
      }
    }
    return { checks, finite, maxEdgeDrop, replays, triangles, heightError };
  }, { CRATE: { x: CRATE.x, y: CRATE.y }, RIM: BOX.back(0.2) });
  assert.deepEqual(errors, []);
  console.log("Ground triangles", result.triangles, "worst error (m)", result.heightError);
  assert.ok(result.heightError < 0.00001);
  assert.equal(result.finite, true);
  assert.equal(result.maxEdgeDrop, 0);
  for (const { sex, id, name, samples } of result.checks) {
    const worst = samples.map((v) => Math.max(...v.flat().map(Math.abs)));
    const mm = (v) => +(v * 1000).toFixed(2);
    console.log(
      sex,
      id,
      name,
      "worst mm",
      ...worst.map(mm),
      "east",
      samples.map((v) => v[2].map(mm))
    );
    if (name === "flat") assert.deepEqual(samples[0], samples[1]);
    if (name === "hill") assert.ok(worst[0] > 0.065 && worst[1] < 0.006);
    if (name === "crate") assert.ok(worst[1] < 0.009);
  }
  console.table(result.replays);
  for (const { world, camera, air, land, active } of result.replays) {
    assert.ok(air && land && active);
    assert.equal(world, 0);
    assert.ok(camera < 0.00001);
  }
  console.log("Both rigs, clothing, eight headings and all path replays passed.");
} finally {
  await browser.close();
}
