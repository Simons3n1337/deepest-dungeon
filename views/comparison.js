import { prepare, renderView, routes, zooms, rate } from "./path.js";
const el = (id) => document.getElementById(id);
const sceneNames = Object.keys(routes),
  labels = ["Near", "Middle", "Far"];
const win = el("island").contentWindow;
const options = new URLSearchParams(location.search);
const selected = zooms.indexOf(+options.get("zoom"));
let name = sceneNames.find((key) => key === options.get("route")) ?? "run";
let choice = selected < 0 ? 1 : selected;
let all = selected < 0,
  sex = options.get("sex") === "m" ? "m" : "f";
let playing = !options.has("frame") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let game,
  frames,
  items = [],
  requested = 0,
  lastPaint = -1,
  ready = false,
  previous = 0;
let clock = options.has("frame") ? routes[name].marker : 0;
const recordings = new Map();
const saved = () => {
  try {
    const v = localStorage.getItem("thornwick-dist");
    if (v == null || v.trim() === "" || !Number.isFinite(+v)) return "Default zoom · 5.6 m";
    return "Saved zoom · " + (+v < 0.75 ? "First person" : Math.min(14, +v) + " m");
  } catch {
    return "Browser storage is unavailable";
  }
};
function choosePlaying(on) {
  playing = on;
  el("play").textContent = on ? "Pause" : "Play";
  el("play").setAttribute("aria-label", on ? "Pause replay" : "Play replay");
  previous = performance.now();
}
function updateButtons() {
  const { compare, seconds, note, pitch, marker } = routes[name];
  for (const key of sceneNames) el("route-" + key).setAttribute("aria-pressed", String(name === key));
  el("all").hidden = !!compare;
  el("all").setAttribute("aria-pressed", String(all && !compare));
  for (const b of document.querySelectorAll("[data-zoom]"))
    b.setAttribute("aria-pressed", String((compare || !all) && +b.dataset.zoom === choice));
  el("saved").textContent = saved();
  el("use").hidden = all && !compare;
  el("use").textContent = "Save " + zooms[choice] + " m and play ↗";
  el("facts").textContent =
    (name === "cottage" ? "Standing" : "6.4 m/s") +
    "  ·  " +
    Math.round((pitch * 180) / Math.PI) +
    "° pitch  ·  54° vertical field of view";
  el("mark").style.left = (100 * marker) / seconds + "%";
  el("scrub").max = seconds;
  el("note").textContent = note;
}
function panels() {
  const compare = routes[name].compare;
  const ids = compare ? [choice, choice] : all ? [0, 1, 2] : [choice];
  const stage = el("panels");
  stage.style.setProperty("--count", ids.length);
  stage.dataset.size = ids.length;
  stage.replaceChildren();
  items = ids.map((index, j) => {
    const old = compare && j === 0;
    const box = document.createElement(compare ? "div" : "button");
    box.className = "panel";
    if (!compare) {
      box.setAttribute("aria-label", all ? "Focus on " + zooms[index] + " metres" : "Show all three distances");
      box.title = all ? "Focus on this view" : "Show all three";
      box.onclick = () => select(all ? index : -1);
    } else if (old) box.dataset.old = true;
    const canvas = document.createElement("canvas");
    const title = document.createElement("strong"),
      distance = document.createElement("output");
    title.textContent = compare ? (old ? "Step 4" : "Step 5") : labels[index];
    canvas.setAttribute("aria-hidden", "true");
    box.append(canvas, title, distance);
    stage.append(box);
    return { box, canvas, index, old, distance };
  });
  resize();
}
function resize() {
  lastPaint = -1;
  const scale = Math.min(1.5, Math.max(1, devicePixelRatio));
  for (const item of items) {
    const { box, canvas } = item;
    const factor = Math.min(scale, 1680 / Math.max(1, box.clientWidth), 950 / Math.max(1, box.clientHeight));
    canvas.width = Math.max(2, Math.round(box.clientWidth * factor));
    canvas.height = Math.max(2, Math.round(box.clientHeight * factor));
  }
}
function select(idx) {
  all = idx < 0;
  if (!all) choice = idx;
  updateButtons();
  panels();
  if (ready) paint();
}
function paint() {
  const idx = Math.min(frames.length - 1, Math.round(clock * rate));
  const current = frames[idx];
  el("time").textContent = clock.toFixed(2) + (innerWidth > 680 ? " / " + routes[name].seconds.toFixed(2) : "") + " s";
  el("scrub").value = clock;
  if (idx === lastPaint) return;
  for (const { old, index, canvas, distance } of items) {
    const view = current.views[index];
    const d = old ? view.old : view.distance;
    distance.textContent = d === 0 ? "First person" : d.toFixed(1) + " m";
    renderView(win, game, current, d, canvas);
  }
  lastPaint = idx;
}
function seek(t) {
  if (!ready) return;
  clock = Math.min(routes[name].seconds, Math.max(0, t));
  choosePlaying(false);
  paint();
}
function tick(now) {
  if (ready && !document.hidden) {
    if (playing)
      clock =
        (clock + Math.max(0, Math.min(0.1, (now - previous) / 1000)) * Number(el("speed").value)) %
        routes[name].seconds;
    paint();
  }
  previous = now;
  requestAnimationFrame(tick);
}
async function load(key, character) {
  const revision = ++requested;
  ready = false;
  window.cameraReady = false;
  if (key !== name) clock = 0;
  name = key;
  sex = character;
  el("loading").hidden = false;
  el("loading").textContent = game ? "Preparing the run…" : "Loading the island…";
  updateButtons();
  panels();
  if (!game) return;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (revision !== requested) return;
  try {
    const token = name + "-" + sex;
    if (!recordings.has(token)) recordings.set(token, prepare(win, game, name, sex));
    frames = recordings.get(token);
    const { me } = game;
    if (me.sex !== sex) {
      Object.assign(me, { sex, hairp: null, la: null });
      me.wear({ chest: 1, legs: 2, feet: 4, waist: 3 });
    }
    for (let i = 0; i < 3; i++) {
      lastPaint = -1;
      paint();
    }
    await game.scene.whenReadyAsync();
    if (revision !== requested) return;
    lastPaint = -1;
    paint();
    previous = performance.now();
    el("loading").hidden = true;
    ready = true;
    window.cameraReady = true;
  } catch (error) {
    console.error(error);
    el("loading").textContent = "Could not load the route. Reload the page to try again.";
  }
}
for (const [key, data] of Object.entries(routes)) {
  const button = document.createElement("button");
  button.id = "route-" + key;
  button.textContent = data.title;
  button.onclick = () => load(key, sex);
  el("routes").append(button);
}
for (const button of document.querySelectorAll("[data-zoom]")) button.onclick = () => select(+button.dataset.zoom);
el("all").onclick = () => select(-1);
el("frame").onclick = () => seek(routes[name].marker);
el("play").onclick = () => choosePlaying(!playing);
el("restart").onclick = () => {
  seek(0);
  choosePlaying(true);
};
el("scrub").oninput = (e) => seek(+e.target.value);
el("swap").onclick = () => load(name, sex === "m" ? "f" : "m");
el("use").onclick = () => {
  try {
    localStorage.setItem("thornwick-dist", String(zooms[choice]));
  } catch {
    el("saved").textContent = "Could not save your zoom in this browser.";
    return;
  }
  location.assign("/?port=5326");
};
addEventListener("keydown", (ev) => {
  if (!ready || ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.tagName === "SELECT") return;
  if (ev.code === "Space") {
    ev.preventDefault();
    if (!ev.repeat) choosePlaying(!playing);
  }
  if (["ArrowLeft", "ArrowRight"].includes(ev.code)) {
    ev.preventDefault();
    seek((Math.round(clock * rate) + (ev.code === "ArrowRight" ? 1 : -1)) / rate);
  }
  if (!ev.repeat && /^Digit[123]$/.test(ev.code)) select(+ev.code.slice(-1) - 1);
  if (!ev.repeat && ev.code === "KeyA" && !routes[name].compare) select(-1);
});
addEventListener("resize", resize);
addEventListener("pageshow", () => {
  el("saved").textContent = saved();
});
choosePlaying(playing);
await load(name, sex);
while (!win.__ready) await new Promise((r) => setTimeout(r, 40));
win.__hold = true;
win.__lod = 0;
game = win.__t;
game.engine.stopRenderLoop();
await load(name, sex);
requestAnimationFrame(tick);
window.focus();
