// Dev-only viewer. The records contain movement samples, not rendered images.
// Rebuild the original skeleton and cloth at each draw on each client, then
// render the two poses from one camera on the actual island.
const byId = (id) => document.getElementById(id);
const win = byId("island").contentWindow;
const positions = {
  standing: [
    "Jump start",
    [2.78, 3.55, 1.14, 1.56],
    "Watch the knees at takeoff. In Step 3 the player could use the falling pose while the observer saw a jump.",
    "Uneven frames · 80–120 ms each way"
  ],
  changes: [
    "Starts & turns",
    [1.32, 2.95, 0.96, 0.93],
    "Watch which foot leads after stopping, then how quickly the legs turn through the left and right taps.",
    "Player 30 FPS · Observer 144 FPS"
  ],
  wall: [
    "Cottage wall",
    [-2.4, -2.2, 1.34, 0.9],
    "Watch the stop against the wall, then the short hop under the eaves. The low roof leaves little room for a knee tuck.",
    "Player 144 FPS · Observer 30 FPS"
  ],
  running: [
    "Running jumps",
    [4.1, 2.7, 1.37, 1.57],
    "Watch the front leg reach out just before each landing. The last jump ends after the movement key is released.",
    "Player 30 FPS · Observer 144 FPS"
  ],
  rail: [
    "Fence drop",
    [-3.6, -2.37, 1.44, 1.37],
    "The character jumps onto the fence, backs off the rail and lands. Compare when the supporting foot lets go.",
    "Player 30 FPS · Observer 144 FPS"
  ],
  chain: [
    "Repeat jumps",
    [-3.63, 2.9, 1.5, 1.61],
    "Hold Space in the game to jump again on contact. Watch the knees as each touchdown leads into the next rise.",
    "60 / 90 FPS · 80–120 ms each way"
  ]
};
const cases = Object.keys(positions);
// Open a paused comparison directly, for example ?pose=standing&step=3.
const cues = { standing: 0.61, changes: 2.295, wall: 1.202, running: 1.125, rail: 1.635, chain: 1.204 };
const options = new URLSearchParams(location.search);
const pose = cases.find((key) => key === options.get("pose"));
const renderer = Object.fromEntries(["local", "other"].map((id) => [id, byId(id).getContext("2d", { alpha: false })]));
const cache = new Map();
const clothes = { chest: 1, legs: 2, feet: 4, waist: 3 };
const timebar = byId("scrub");
const loading = byId("loading");
let name = pose ?? "standing",
  version = options.get("step") === "3" ? 0 : 1,
  sex = "f",
  current,
  clock = 0,
  playing = !pose && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let game,
  tracks,
  last = performance.now(),
  revision = 0,
  dirty = false,
  seenIndex = [],
  running = false;

function read(key) {
  if (!cache.has(key))
    cache.set(
      key,
      fetch(new URL("./" + key + ".json", import.meta.url)).then((r) => {
        if (!r.ok) throw Error("The " + key + " replay is unavailable.");
        return r.json();
      })
    );
  return cache.get(key);
}
function makeTrack(rows) {
  const { me, crowd, BONES } = game,
    rig = crowd.add(sex);
  const texture = crowd.bones._bufferView ?? crowd.bones._texture._bufferView;
  rig.wear(clothes);
  rig.fitFeet = me.fitFeet;
  rig.footDistance = 3;
  rig.ph = 0;
  rig.t = 0;
  const base = rig.row * BONES * 12;
  const frames = [];
  for (const [t, dt, x, y, z, h, speed, flags, body, land, gait, airborne, jumped, landed, vz, impact] of rows) {
    const air = !!(flags & 1),
      back = !!(flags & 2);
    rig.keys = flags & 16 ? undefined : !!(flags & 8);
    rig.land = land ?? undefined;
    rig.motion =
      gait === undefined
        ? undefined
        : {
            gait: gait ?? undefined,
            airborne: airborne ?? undefined,
            jumped: airborne === null ? undefined : !!jumped,
            landed: landed ?? undefined,
            vz: vz ?? undefined,
            impact: impact ?? undefined
          };
    rig.step(dt, x, z, -y, h, speed, air, back, body, true);
    const action = air
      ? rig.leapt
        ? rig.airk < 0.5
          ? "Short hop"
          : "Jump"
        : "Fall"
      : rig.since < 0.08
        ? "Landing"
        : rig.move
          ? back
            ? "Backpedal"
            : Math.abs(body) > 0.95
              ? "Strafe"
              : speed > 4
                ? "Run"
                : "Walk"
          : "Standing";
    frames.push({ t, x, y, z, h, action, pose: texture.slice(base, base + BONES * 12) });
  }
  crowd.trim(1);
  return frames;
}
function indexAt(frames, t) {
  let lo = 0,
    hi = frames.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  return lo;
}
function paint() {
  const t = current.start + clock;
  byId("readout").textContent =
    clock.toFixed(2) + (innerWidth > 600 ? " / " + (current.end - current.start).toFixed(2) : "") + " s";
  timebar.value = clock;
  const pair = tracks.map((frames) => indexAt(frames, t));
  if (!dirty && pair.every((idx, i) => idx === seenIndex[i])) return;
  dirty = false;
  seenIndex = pair;
  const { frame, S, cam, crowd, me, scene, gz, lampPos, B } = game;
  const data = crowd.bones._bufferView ?? crowd.bones._texture._bufferView;
  // Interpolate the camera only. Each character uses a real frame from
  // its own recording, including any repeated frame at a slower rate.
  const anchor = tracks[0][pair[0]],
    next = tracks[0][pair[0] + 1] ?? anchor;
  const f = Math.max(0, Math.min(1, (t - anchor.t) / Math.max(0.000001, next.t - anchor.t)));
  const x = anchor.x + f * (next.x - anchor.x),
    y = anchor.y + f * (next.y - anchor.y),
    h = anchor.h,
    z = gz(x, y);
  const [dx, dy, height, look] = positions[name][1];
  win.__cam = [x + dx, y + dy, z + height, x, y, z + look];
  Object.assign(S, { x, y, z, h, pitch: 0.6, off: 0, dist: 5.6, cur: 5.6 });
  frame(0);
  // Keep the inspection corridor clear of tall grass on the test field.
  // Only the replay's visible instances are affected.
  for (const type of ["grass1", "grass2", "grass3", "weed1"]) {
    const { view, views } = game.wood.sets[type];
    let changed = false;
    for (let j = 0; j < views[0].thinInstanceCount; j++) {
      const i = j * 16,
        px = view[i + 12] - x,
        py = -view[i + 14] - y;
      const a = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
      if ((px - a * dx) ** 2 + (py - a * dy) ** 2 < 1.6 && view[i + 13] > -90) {
        view[i + 13] = -100;
        changed = true;
      }
    }
    if (changed) for (const m of views) m.thinInstanceBufferUpdated("matrix");
  }
  const facing = B(-dx, -dy, look - height).normalize();
  for (const [i, id] of ["local", "other"].entries()) {
    const f = tracks[i][pair[i]];
    Object.assign(me, { x: f.x, y: f.z, z: -f.y, visible: true });
    data.set(f.pose, 0);
    crowd.draw(
      cam.position,
      facing,
      [
        ["moon", cam.position, 17],
        ["lan", lampPos[0], 9]
      ],
      0
    );
    scene.render();
    const c = renderer[id];
    c.drawImage(win.document.getElementById("c"), 0, 0, c.canvas.width, c.canvas.height);
    byId(id + "Pose").textContent = f.action;
  }
}
function setPlaying(on) {
  playing = on;
  last = performance.now();
  byId("play").textContent = on ? "Pause" : "Play";
  byId("play").setAttribute("aria-label", on ? "Pause replay" : "Play replay");
}
function tick(now) {
  if (!loading.hidden || document.hidden) {
    last = now;
  } else if (playing) {
    clock += Math.max(0, Math.min(0.1, (now - last) / 1000)) * Number(byId("rate").value);
    if (clock > current.end - current.start) clock = 0;
    paint();
  }
  last = now;
  requestAnimationFrame(tick);
}
function seek(t) {
  if (!current || !loading.hidden) return;
  clock = Math.min(Math.max(0, t), current.end - current.start);
  setPlaying(false);
  paint();
}
function interact() {
  for (const key of cases) {
    const b = document.createElement("button");
    b.id = "case-" + key;
    b.textContent = positions[key][0];
    b.onclick = () => load(key, version, sex);
    byId("cases").append(b);
  }
  byId("play").onclick = () => setPlaying(!playing);
  byId("cue").onclick = () => seek(cues[name]);
  byId("restart").onclick = () => {
    seek(0);
    setPlaying(true);
  };
  timebar.oninput = () => seek(+timebar.value);
  byId("swap").onclick = () => load(name, version, sex === "m" ? "f" : "m");
  byId("prev").onclick = () => load(name, 0, sex);
  byId("next").onclick = () => load(name, 1, sex);
  addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || !loading.hidden || event.target.tagName === "SELECT") return;
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) setPlaying(!playing);
    }
    if (event.code === "Digit3" || event.code === "Digit4") load(name, event.code === "Digit3" ? 0 : 1, sex);
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      event.preventDefault();
      const direction = event.code === "ArrowLeft" ? -1 : 1;
      const frames = tracks[0],
        step = indexAt(frames, current.start + clock) + direction;
      seek((frames[step]?.t ?? (direction < 0 ? current.start : current.end)) - current.start + 1e-6);
    }
  });
}
async function load(key, v, character) {
  const request = ++revision;
  const fresh = name !== key;
  name = key;
  version = v;
  sex = character;
  for (const id of cases) byId("case-" + id).setAttribute("aria-pressed", String(name === id));
  byId("prev").setAttribute("aria-pressed", String(version === 0));
  byId("next").setAttribute("aria-pressed", String(version === 1));
  byId("description").textContent = positions[name][2];
  byId("settings").textContent = positions[name][3];
  if (!game) return;
  loading.hidden = false;
  loading.textContent = "Preparing replay…";
  try {
    const clip = await read(name);
    if (request !== revision) return;
    current = clip;
    const source = current.versions[version];
    game.me.sex = sex;
    game.me.wear(clothes);
    tracks = [makeTrack(source.local), makeTrack(source.other)];
    if (!running) clock = name === pose ? cues[name] : 0;
    else if (fresh) clock = 0;
    timebar.max = clip.end - clip.start;
    const marks = byId("marks");
    marks.replaceChildren();
    for (const hit of source.contacts) {
      const dot = document.createElement("i");
      dot.style.left = (100 * (hit - current.start)) / (current.end - current.start) + "%";
      marks.append(dot);
    }
    for (let i = 0; i < 3; i++) {
      dirty = true;
      paint();
    }
    if (!running) {
      await game.scene.whenReadyAsync();
      if (request !== revision) return;
      running = true;
      requestAnimationFrame(tick);
    }
    dirty = true;
    paint();
    last = performance.now();
    loading.hidden = true;
    window.replayReady = true;
  } catch (e) {
    loading.textContent = "Could not load the replay. Reload the page to try again.";
    console.error(e);
  }
}
interact();
setPlaying(playing);
load(name, version, sex);
while (!win.__ready) await new Promise((r) => setTimeout(r, 40));
win.__hold = true;
game = win.__t;
game.engine.stopRenderLoop();
win.__lod = 0;
await load(name, version, sex);
window.focus();
