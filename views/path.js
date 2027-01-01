// Developer comparison only. Run the keyboard controller once, then use
// exactly the same world pose and moment for each camera. The embedded
// page is a private solo bench, never a connection to a game server.
export const zooms = [5.6, 9, 13.7];
export const rate = 60;
export const routes = {
  run: {
    title: "Village run",
    x: -68,
    y: 136,
    pitch: 0.2,
    seconds: 4.6,
    marker: 2.1,
    note: "Watch the lanterns go by. Each view covers the same 29.44 m in 4.6 seconds."
  },
  jump: {
    title: "Running jump",
    x: -68,
    y: 136,
    pitch: 0.2,
    seconds: 4.6,
    marker: 2.05,
    note: "Watch how much ground passes under the character during the jump."
  },
  arch: {
    title: "Vault entrance",
    x: 95,
    y: 443,
    pitch: 0.52,
    seconds: 3.8,
    marker: 2.8,
    compare: true,
    note: "Watch the stone above the doorway. Step 5 moves in under the arch, then eases out on the stairs."
  },
  house: {
    title: "House in the village",
    x: -112.181,
    y: 171.649,
    h: 1.675,
    pitch: 0.2,
    seconds: 3.4,
    marker: 1.1,
    compare: true,
    note: "The player stands still. Watch the camera move back out as the wall clears."
  }
};
const outfit = { chest: 1, legs: 2, feet: 4, waist: 3 };
const bones = (crowd) => crowd.bones._bufferView ?? crowd.bones._texture._bufferView;

// The previous camera tested points at 12 cm intervals and eased out
// exponentially. Retain that calculation only for the two comparisons.
function previous(blocked, o, v, chosen, current, dt) {
  let free = chosen;
  for (let d = 0.3; d <= chosen; d += 0.12) {
    if (blocked(o.x + d * v.x, o.y + d * v.y, o.z + d * v.z)) {
      free = Math.max(0, d - 0.2);
      break;
    }
  }
  return free < current ? free : current + (free - current) * (1 - Math.exp(-dt * 6));
}

export function prepare(win, game, name, sex) {
  const { S, frame, K, me, own, gz, crowd, BONES, follow } = game;
  const { x, y, h = 0, pitch, seconds } = routes[name];
  const z = own.map.floorAt(x, y, gz(x, y)),
    dt = 1 / rate;
  delete win.__cam;
  K.clear();
  own.reset(own.epoch + 1, { x, y, z, h });
  Object.assign(S, { cl: 0, cz: z, pitch, off: 0, walk: false, auto: false, dist: 9, cur: 9 });
  follow.first = false;
  follow.velocity = 0;
  Object.assign(me, { sex, hairp: null, la: null, t: 0, ph: 0, lh: 0, fresh: true, act: null, footing: null });
  me.wear(outfit);
  const cameras = zooms.map((dist) => ({
    rig: new follow.constructor(),
    state: { h, off: 0, pitch, dist, cur: dist, cz: z, cl: 0 },
    old: dist
  }));
  const frames = [];
  const old = own.map.blocked;
  const palette = bones(crowd);
  let length = 0;
  // Frame zero ends exactly one second of rest. Start on a full 4 ms tick.
  for (let i = 1 - rate; i <= Math.round(rate * seconds); i++) {
    const t = i / rate;
    if (name === "house") {
      const u = Math.min(1, Math.max(0, (t - 0.35) / 2.25));
      S.off = -Math.PI * (1 - u * u * (3 - 2 * u));
    } else if (i > 0) K.add("KeyW");
    if (name === "jump" && t >= 1.65 && t < 1.78) K.add("Space");
    else K.delete("Space");
    frame(dt, ((i + rate) * 1000) / rate);
    const position = { x: me.x, y: -me.z, z: me.y };
    const origin = { ...follow.origin },
      axis = { ...follow.axis };
    const views = cameras.map(({ rig, state }, idx) => {
      const c = cameras[idx];
      state.h = S.h;
      state.off = S.off;
      state.air = S.air;
      const distance = rig.step(dt, state, position, me.q);
      c.old = previous(old, origin, axis, state.dist, c.old, dt);
      return { distance, old: c.old < 0.75 ? 0 : c.old };
    });
    if (i < 0) continue;
    const prev = frames.at(-1);
    if (prev) length += Math.hypot(position.x - prev.x, position.y - prev.y);
    frames.push({
      ...position,
      h: S.h,
      off: S.off,
      pitch,
      origin,
      axis,
      views,
      length,
      air: S.air,
      pose: palette.slice(0, BONES * 12)
    });
  }
  K.clear();
  own.reset(own.epoch + 1, { x, y, z, h });
  return frames;
}

export function renderView(win, game, f, d, canvas) {
  const { frame, S, cam, crowd, me, scene, engine, lampPos, B } = game;
  const o = f.origin,
    v = f.axis;
  const point = (s) => [o.x + s * v.x, o.y + s * v.y, o.z + s * v.z];
  win.__cam = [...point(d), ...point(d - 4)];
  Object.assign(S, { x: f.x, y: f.y, z: f.z, h: f.h, off: f.off, pitch: f.pitch, dist: d, cur: d, cz: f.z, cl: 0 });
  if (engine.getRenderWidth() !== canvas.width || engine.getRenderHeight() !== canvas.height)
    engine.setSize(canvas.width, canvas.height, true);
  frame(0);
  Object.assign(me, { x: f.x, y: f.z, z: -f.y, visible: d > 0 });
  bones(crowd).set(f.pose, 0);
  crowd.draw(
    cam.position,
    B(-v.x, -v.y, -v.z),
    [
      ["moon", cam.position, 17],
      ["lan", lampPos[0], 9]
    ],
    0
  );
  scene.render();
  canvas
    .getContext("2d", { alpha: false })
    .drawImage(win.document.getElementById("c"), 0, 0, canvas.width, canvas.height);
}
