// The round map at the upper right: north is up, you are the arrow in the middle, your group are the dots. A click shows the group that spot. Looks: skin.css, places: map.css.
import "./skin.css"; import "./map.css";
// one picture per ground, taken from the real place by tools/mapshot.mjs: span = metres across, mid = what lies in its middle. spots: what the place is called there, the first that fits
const MAPS = { island: { file: "/map_island.jpg", span: 120, mid: [.5, 11], name: "The Moor", spots: [{ name: "The Cottage", x: 1.6, y: -.6, r: 8 }, { name: "The Ruins", x: 1, y: 31, r: 13 }] } }, ZOOM = [15, 22, 32], R = 86, KEEP = 6;
const el = (tag, cls, text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; if (tag === "button") e.type = "button"; return e; };
// only G and S are needed; without a server nobody else is on it and a click does nothing
export function map({ G, S, net = { on: {}, say() {} }, party = { list: [] }, saved = () => null, keep = () => {}, back = () => {} }) {
  const root = el("div"), disc = document.createElement("canvas"), name = el("div", "name"), clock = el("div", "clock"), more = el("button", "zoom in", "+"), less = el("button", "zoom out", "−"), tip = el("div", "t-frame hint"); root.id = "map"; disc.setAttribute("role", "img"); disc.setAttribute("aria-label", "Map"); more.setAttribute("aria-label", "Nearer"); less.setAttribute("aria-label", "Farther"); tip.hidden = true; root.append(disc, el("div", "ring"), name, clock, more, less, tip); document.body.append(root);
  const g = disc.getContext("2d"), pics = {}; let zoom = Math.max(0, Math.min(2, +(saved("zoom") ?? 1))), time = 0, due = 0, marks = [], kind = "island", mouse = null, dots = [], range = ZOOM[zoom];
  const pic = k => pics[k] ??= (() => { const i = new Image(); i.src = MAPS[k].file; return i; })(), set = z => { zoom = Math.max(0, Math.min(2, z)); keep("zoom", zoom); more.disabled = zoom === 0; less.disabled = zoom === 2; }; set(zoom);
  for (const [b, d] of [[more, -1], [less, 1]]) b.addEventListener("click", () => { set(zoom + d); b.blur(); back(); }); root.addEventListener("wheel", e => { e.preventDefault(); e.stopPropagation(); set(zoom + Math.sign(e.deltaY)); }, { passive: false }); root.addEventListener("contextmenu", e => e.preventDefault());
  const spot = e => { const r = disc.getBoundingClientRect(), x = (e.clientX - r.left)/r.width*2 - 1, y = 1 - (e.clientY - r.top)/r.height*2; return Math.hypot(x, y) <= 1 ? [x, y] : null; };
  disc.addEventListener("mousemove", e => { mouse = spot(e); }); disc.addEventListener("mouseleave", () => { mouse = null; }); disc.addEventListener("click", e => { const p = spot(e); if (p && party.list.length) net.say({ type: "group", do: "point", x: +(S.x + p[0]*range).toFixed(1), y: +(S.y + p[1]*range).toFixed(1) }); back(); });
  net.on.pointed = m => { marks = marks.filter(q => q.name !== m.name); marks.push({ ...m, at: time }); G.snd.play("pick"); };
  const place = net.on.place; net.on.place = (m, me) => { kind = MAPS[m.map] ? m.map : "island"; marks = []; place(m, me); };
  const where = () => { const M = MAPS[kind]; return M.spots.find(s => Math.hypot(S.x - s.x, S.y - s.y) < s.r)?.name ?? M.name; };
  return { root, get dots() { return dots; }, get marks() { return marks; }, get place() { return name.textContent; }, get zoom() { return zoom; },
    draw(dt) {
      time += dt; range += (ZOOM[zoom] - range)*Math.min(1, dt*12); if ((due -= dt) > 0) return; due = 1/30;
      const px = Math.max(1, Math.round(disc.getBoundingClientRect().width*Math.min(2, devicePixelRatio || 1))); if (disc.width !== px) disc.width = disc.height = px; const h = px/2, M = MAPS[kind], im = pic(kind), k = h/range, u = h/R;      // k = dots per metre, u = one unit of the drawing
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#171a10"; g.fillRect(0, 0, px, px); g.save(); g.beginPath(); g.arc(h, h, h, 0, 7); g.clip();
      if (im.complete && im.naturalWidth) { const s = M.span*k; g.imageSmoothingQuality = "high"; g.drawImage(im, h - (S.x - M.mid[0])*k - s/2, h + (S.y - M.mid[1])*k - s/2, s, s); }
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
