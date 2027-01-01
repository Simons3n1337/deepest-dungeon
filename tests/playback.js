// Feed the real timestamped inputs through command packing, the server
// player's movement, visibility filtering, and a second client's clock.
// No wall-clock timers or drawing. Both rates and delivery times are controllable.
import { World } from "../server/world.js";
import { Input } from "../input.js";
import { Net } from "../net.js";
import { UNIT, newMover, keysHeld, step, unpackTurn } from "../shared/move.js";
import { QUANTUM, SECONDS, landing } from "../shared/fixed.js";
import { writeWorld, readWorld, writeSamples, readSteps, TICK } from "../shared/proto.js";
import { MAPS } from "../shared/maps.js";
import { field } from "./field.js";
import { EAVE, FENCE, CRATE } from "./spots.js";

const open = field(14);
export const routes = {
  changes: {
    ...open,
    keys: [
      [1208, "KeyW", 1568],
      [1788, "KeyS", 2056],
      [2324, "KeyA", 2636],
      [2636, "KeyD", 2868],
      [2868, "KeyA", 3200],
      [3604, "KeyW", 4148],
      [3724, "KeyD", 3976],
      [4204, "KeyS", 4476],
      [4592, "KeyZ", 4632],
      [4832, "KeyW", 5208],
      [5556, "KeyZ", 5596],
      [5736, "KeyW", 5988]
    ]
  },
  standing: {
    ...open,
    keys: [
      [1308, "Space", 1376],
      [2872, "Space", 2920],
      [4376, "Space", 4444]
    ]
  },
  running: {
    ...open,
    y: open.y - 10,
    keys: [
      [1160, "KeyW", 4316],
      [1452, "Space", 4540]
    ]
  },
  chain: { ...open, keys: [[1596, "Space", 5168]] },
  wall: {
    ...EAVE.back(4.065),
    keys: [
      [1184, "KeyW", 2344],
      [2032, "Space", 2244],
      [2700, "KeyS", 3024],
      [3208, "Space", 3280],
      [4540, "KeyW", 5000]
    ]
  },
  eaves: {
    ...EAVE.back(0.2),
    keys: [
      [1364, "Space", 3180],
      [3340, "Space", 3440],
      [4264, "KeyS", 4832],
      [4504, "Space", 4612]
    ]
  },
  arch: {
    x: 95,
    y: 456,
    keys: [
      [1256, "Space", 1324],
      [2752, "Space", 2824],
      [4432, "Space", 4504]
    ]
  },
  rail: {
    ...FENCE.back(4.425),
    keys: [
      [1368, "KeyW", 1868],
      [1368, "Space", 1468],
      [2552, "KeyS", 2992],
      [3616, "KeyA", 3896]
    ]
  },
  crate: {
    ...CRATE.back(1.98),
    keys: [
      [1476, "KeyW", 1844],
      [2912, "KeyS", 3612],
      [4228, "Space", 4292]
    ]
  }
};
const schedule = (fps, i) => (Array.isArray(fps) ? fps[i % fps.length] : 1000 / fps);
const sample = (t, S) => ({
  t,
  x: S.x,
  y: S.y,
  z: S.z,
  h: S.h,
  speed: S.speed,
  air: S.air,
  back: S.back,
  body: S.body,
  lift: S.lift,
  keys: keysHeld(S)
});
export function playback(
  name,
  { owner = 60, viewer = 60, lag = 0, jitter = 0, seed = 12, far = false, duration = 7000 } = {}
) {
  const route = typeof name === "string" ? routes[name] : name;
  const { x, y, h = 0 } = route,
    map = MAPS.island;
  const start = { x, y, z: map.floorAt(x, y, map.gz(x, y)), h };
  const events = route.keys
    .flatMap(([t, key, end]) => [
      [t, key, true],
      [end, key, false]
    ])
    .sort((a, b) => a[0] - b[0]);
  const world = new World({ rnd: () => 0.47 });
  const player = world.join({ name: "Runner", guest: true }, () => {}, 0),
    place = player.place;
  place.putAt(player, start);
  const simulate = newMover(start),
    S = newMover(start),
    keys = new Set();
  const watcher = newMover({ ...start, x: x + (far ? 35 : 3) });
  let now = 0;
  const make = (s) => new Net({ S: s, later: true, now: () => now / 1000 });
  const local = make(S),
    other = make(watcher);
  local.own.reset(player.epoch, start, map);
  local.ready = true;
  const input = new Input(local.own, keys, [false, false]);
  other.hear({
    type: "place",
    epoch: 0,
    map: "island",
    id: 999,
    close: place.close,
    units: [
      { id: player.id, team: "player", ...start },
      { id: 999, ...watcher }
    ]
  });
  const remote = other.people.get(player.id);
  const up = [],
    down = [],
    truth = [sample(0, simulate)],
    self = [],
    seen = [],
    packets = [],
    contacts = [];
  const deliver = (q, d) => {
    const delay = lag + jitter * ((seed = (seed * 16807) % 2147483647) / 2147483647);
    q.push([Math.max(now + delay, q.at(-1)?.[0] ?? 0), d]);
  };
  local.post = (bytes) => deliver(up, bytes);
  let frame = 0,
    draw = 0,
    stamp = 0,
    previous = 0,
    server = TICK * 1000,
    sent = 0;
  let next = schedule(owner, 0),
    view = schedule(viewer, 0);
  while (now < duration) {
    now = Math.min(next, view, server, up[0]?.[0] ?? Infinity, down[0]?.[0] ?? Infinity);
    if (now > duration + 1e-6) break;
    if (next <= now + 1e-6) {
      while (events.length && events[0][0] <= now + 1e-7) {
        const [time, key, on] = events.shift();
        if (on) keys.add(key);
        else keys.delete(key);
        input.key(time, key, on);
      }
      const dt = (next - stamp) / 1000;
      input.run(dt, next, false, (cmd, last) => {
        for (let i = 0; i < cmd.n; i += QUANTUM) {
          simulate.h = unpackTurn(cmd.turn);
          step(simulate, { ...cmd, n: QUANTUM }, map);
          const t = truth.length * SECONDS;
          truth.push(sample(t, simulate));
          if (simulate.touch) contacts.push(t);
        }
        local.move(cmd, last);
      });
      const d = local.own.drawn(),
        t = (truth.length - 1) * SECONDS + local.own.rest;
      self.push({
        motion: local.own.animation(),
        ...sample(t, S),
        x: d.x,
        y: d.y,
        z: d.z,
        air: S.air && !S.touch,
        dt,
        land: S.air ? Math.max(0, landing(S, map) - local.own.rest) : undefined,
        touch: S.touch?.ago
      });
      stamp = next;
      next += schedule(owner, ++frame);
    }
    while (up.length && up[0][0] <= now + 1e-6) {
      const [, bytes] = up.shift();
      if (!world.steps(player, readSteps(new DataView(bytes)))) throw Error("Invalid movement batch");
    }
    if (server <= now + 1e-6) {
      const out = [];
      place.tick++;
      player.run(server / 1000, TICK, map, out);
      const list = place.calm(out),
        bytes = writeSamples(list);
      const msg = writeWorld(0, place.tick, 0, watcher, bytes, place.pick({ S: watcher, id: 999 }, list));
      deliver(down, [msg, player.ack, { ...player.S }]);
      sent += msg.byteLength;
      server += TICK * 1000;
    }
    while (down.length && down[0][0] <= now + 1e-6) {
      const [, [msg, ack, state]] = down.shift(),
        w = readWorld(msg.buffer);
      packets.push(...w.list.map((s) => ({ ...s, at: now / 1000, t: s.t * UNIT })));
      local.own.answer(ack, state);
      other.look(w);
    }
    if (view <= now + 1e-6) {
      const dt = (view - previous) / 1000;
      other.others(dt);
      const t = remote.clock.now;
      if (t !== undefined && t >= 0)
        seen.push({
          ...remote.trail.is,
          t,
          at: view / 1000,
          dt,
          behind: remote.clock.behind,
          z: remote.trail.is.z + (remote.trail.is.lift || 0)
        });
      previous = view;
      view += schedule(viewer, ++draw);
    }
  }
  return { self, seen, truth, packets, contacts, fixes: local.own.fixes, dropped: player.dropped, sent };
}
