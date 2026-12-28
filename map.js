// The round map at the upper right: north is up, you are the arrow in the middle, your group are the dots. A click shows the group that spot. Looks: skin.css, places: map.css.
import "./skin.css"; import "./map.css";
// the picture is taken from the real island by tools/mapshot.mjs and tools/mapdraw.py: span = metres across, x and y = its lower left corner. The names are those of signs.js
import { placeAt } from "./signs.js"; import { ISLE } from "./solids.js";
const PIC = { file: "/map_round.webp", span: ISLE.n, x: ISLE.x0, y: ISLE.y0 }, ZOOM = [28, 45, 70, 110], LAST = ZOOM.length - 1, R = 86, KEEP = 6;      // m from the middle to the rim
const el = (tag, cls, text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; if (tag === "button") e.type = "button"; return e; };
// only G and S are needed; without a server nobody else is on it and a click does nothing
export function map({ G, S, net = { on: {}, say() {} }, party = { list: [] }, saved = () => null, keep = () => {}, back = () => {}, big = () => {} }) {
  const root = el("div"), disc = document.createElement("canvas"), name = el("button", "name"), clock = el("div", "clock"), more = el("button", "zoom in", "+"), less = el("button", "zoom out", "−"), tip = el("div", "t-frame hint"); root.id = "map"; disc.setAttribute("role", "img"); disc.setAttribute("aria-label", "Map"); more.setAttribute("aria-label", "Nearer"); less.setAttribute("aria-label", "Farther"); tip.hidden = true; root.append(disc, el("div", "ring"), name, clock, more, less, tip); document.body.append(root);
  const g = disc.getContext("2d"), im = new Image(); im.src = PIC.file; name.setAttribute("title", "Map (M)"); name.addEventListener("click", () => { big(); name.blur(); back(); }); let zoom = Math.max(0, Math.min(LAST, +(saved("zoom") ?? 1))), time = 0, due = 0, marks = [], spot0 = null, mouse = null, dots = [], range = ZOOM[zoom];
  const set = z => { zoom = Math.max(0, Math.min(LAST, z)); keep("zoom", zoom); more.disabled = zoom === 0; less.disabled = zoom === LAST; }; set(zoom);
  for (const [b, d] of [[more, -1], [less, 1]]) b.addEventListener("click", () => { set(zoom + d); b.blur(); back(); }); root.addEventListener("wheel", e => { e.preventDefault(); e.stopPropagation(); set(zoom + Math.sign(e.deltaY)); }, { passive: false }); root.addEventListener("contextmenu", e => e.preventDefault());
  const spot = e => { const r = disc.getBoundingClientRect(), x = (e.clientX - r.left)/r.width*2 - 1, y = 1 - (e.clientY - r.top)/r.height*2; return Math.hypot(x, y) <= 1 ? [x, y] : null; };
  disc.addEventListener("mousemove", e => { mouse = spot(e); }); disc.addEventListener("mouseleave", () => { mouse = null; }); disc.addEventListener("click", e => { const p = spot(e); if (p && party.list.length) net.say({ type: "group", do: "point", x: +(S.x + p[0]*range).toFixed(1), y: +(S.y + p[1]*range).toFixed(1) }); back(); });
  net.on.pointed = m => { marks = marks.filter(q => q.name !== m.name); marks.push({ ...m, at: time }); G.snd.play("pick"); };
  const place = net.on.place; net.on.place = (m, me) => { marks = []; place(m, me); };
  const where = () => (spot0 = placeAt(S.x, S.y, spot0))?.name ?? "The Island";
  return { root, get dots() { return dots; }, get marks() { return marks; }, get place() { return name.textContent; }, get zoom() { return zoom; }, get range() { return ZOOM[zoom]; }, get time() { return time; },
    draw(dt) {
      time += dt; range += (ZOOM[zoom] - range)*Math.min(1, dt*12); if ((due -= dt) > 0) return; due = 1/30;
      const px = Math.max(1, Math.round(disc.getBoundingClientRect().width*Math.min(2, devicePixelRatio || 1))); if (disc.width !== px) disc.width = disc.height = px; const h = px/2, k = h/range, u = h/R;      // k = dots per metre, u = one unit of the drawing
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#132330"; g.fillRect(0, 0, px, px); g.save(); g.beginPath(); g.arc(h, h, h, 0, 7); g.clip();
      if (im.complete && im.naturalWidth) { const q = im.naturalWidth/PIC.span, c = range*2*q; g.imageSmoothingQuality = "high"; g.drawImage(im, (S.x - range - PIC.x)*q, (PIC.y + PIC.span - S.y - range)*q, c, c, 0, 0, px, px); }
      // what a spot looks like on the disc; whoever is beyond the edge stands on it as a small arrow
      const at = (x, y) => { const dx = (x - S.x)/range, dy = (y - S.y)/range, d = Math.hypot(dx, dy), e = 1 - 9/R; return d > e ? { x: h + dx/d*e*h, y: h - dy/d*e*h, out: true, a: Math.atan2(dx, dy) } : { x: h + dx*h, y: h - dy*h, out: false }; };
      marks = marks.filter(m => time - m.at < KEEP); for (const m of marks) { const q = at(m.x, m.y), a = time - m.at, f = Math.min(1, (KEEP - a)/1.5); for (const o of [0, .5]) { const t = (a*.9 + o) % 1; g.globalAlpha = f*(1 - t); g.lineWidth = 2.2*u; g.strokeStyle = "#ffe08a"; g.beginPath(); g.arc(q.x, q.y, (3 + 15*t)*u, 0, 7); g.stroke(); } g.globalAlpha = f; g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(q.x, q.y, 2.6*u, 0, 7); g.fill(); } g.globalAlpha = 1;
      dots = party.list.filter(o => o.id && G.F.units.has(o.id)).map(o => { const v = G.F.units.get(o.id); return { name: o.name, ...at(v.x, v.y) }; });
      for (const q of dots) { g.save(); g.translate(q.x, q.y); g.lineWidth = 1.6*u; g.strokeStyle = "#0b1118"; g.fillStyle = "#6fb4f2"; g.beginPath(); if (q.out) { g.rotate(q.a); g.moveTo(0, -6.5*u); g.lineTo(5*u, 4*u); g.lineTo(-5*u, 4*u); g.closePath(); } else g.arc(0, 0, 4.4*u, 0, 7); g.stroke(); g.fill(); g.restore(); }
      g.save(); g.translate(h, h); g.rotate(S.h); g.lineJoin = "round"; g.lineWidth = 2.4*u; g.strokeStyle = "#15120c"; g.fillStyle = "#ffe9b0"; g.beginPath(); g.moveTo(0, -9*u); g.lineTo(6*u, 7*u); g.lineTo(0, 3.6*u); g.lineTo(-6*u, 7*u); g.closePath(); g.stroke(); g.fill(); g.restore(); g.restore();
      const n = where(), c = new Date().toTimeString().slice(0, 5); if (name.textContent !== n) name.textContent = n; if (clock.textContent !== c) clock.textContent = c;
      const over = mouse && dots.find(q => Math.hypot((mouse[0]*.5 + .5)*px - q.x, (.5 - mouse[1]*.5)*px - q.y) < 9*u); tip.hidden = !over; if (over) { tip.textContent = over.name; tip.style.left = 20 + over.x/px*2*R + "px"; tip.style.top = 40 + over.y/px*2*R - 12 + "px"; }
    } };
}
