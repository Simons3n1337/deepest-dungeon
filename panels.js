// The windows: searching a body, the bag with what you wear, and the skills. They only show what the rules say and pass on what you click.
import { PATHS, NODES, SKILLS, WORN, BAG, KINDS, GRADES, GIFTS, LAST, need, points, barred, title, tells, perSecond, known } from "./growth.js"; import { WEAPONS, SHIELDS } from "./combat.js";
export const TINT = ["#9d9d9d", "#ffffff", "#3fdc3f", "#ff9a2e"];                                  // Worn, Sturdy, Fine, Relic
export const picture = i => WEAPONS[i.kind] || SHIELDS[i.kind] ? `/ic_${i.kind}.png` : `/ic_${i.kind}${i.grade}.png`;
const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; if (tag === "button") e.type = "button"; return e; };
const PLACES = { main: "Weapon", off: "Off hand", neck: "Neck", ring1: "Ring", ring2: "Ring" };

export function panels(root, { onLearn, onUnlearn, onGrab, onEquip, onUnequip, onDiscard, onSound }) {
  const tip = el("div", "tipbox"); tip.hidden = true; let tipFor = null, z = 10, body = null, me = null, over = null;
  const back = () => document.getElementById("c").focus();
  // ---- the note that appears beside whatever the pointer is on
  const show = (at, html) => { tip.innerHTML = html; tip.hidden = false; tipFor = at; const r = at.getBoundingClientRect(), o = (at.closest(".win") ?? at).getBoundingClientRect(), t = tip.getBoundingClientRect(); if (at.closest("#dock")) { const b = root.querySelector("#bag"), left = b && !b.hidden ? b.getBoundingClientRect().left : innerWidth; tip.style.left = Math.max(6, left - t.width - 14) + "px"; tip.style.top = innerHeight - t.height - 14 + "px"; return; } const x = o.right + 10 + t.width < innerWidth ? o.right + 10 : o.left - 10 - t.width; tip.style.left = Math.max(6, x) + "px"; tip.style.top = Math.max(6, Math.min(innerHeight - t.height - 6, r.top - 4)) + "px"; };
  const hide = at => { if (!at || tipFor === at || !tipFor?.isConnected) { tip.hidden = true; tipFor = null; } };
  const hint = (e, words) => { for (const [on, f] of [["mouseenter", () => show(e, words())], ["focus", () => e.matches(":focus-visible") && show(e, words())], ["mouseleave", () => hide(e)], ["blur", () => hide(e)]]) e.addEventListener(on, f); return e; };
  const about = (i, last, compare) => { let h = `<strong style="color:${TINT[i.grade]}">${title(i)}</strong><span class="kind">${GRADES[i.grade].name} ${{ main: "weapon", off: "shield", ring: "ring", neck: "amulet" }[KINDS[i.kind].slot]}</span>${tells(i).map(t => `<span>${t}</span>`).join("")}${i.gift ? `<span class="gift">${GIFTS[i.gift]}</span>` : ""}`;
    if (compare && me.gear) { const s = KINDS[i.kind].slot, now = s === "ring" ? (me.gear.ring1 && me.gear.ring2 ? me.gear.ring1 : null) : me.gear[s]; if (now) { h += `<span class="now">You wear: <b style="color:${TINT[now.grade]}">${title(now)}</b></span>`; if (s === "main") { const a = perSecond(i), b = perSecond(now); h += `<span class="${a > b + .05 ? "more" : a < b - .05 ? "less" : ""}">${a.toFixed(1)} damage a second, yours does ${b.toFixed(1)}</span>`; } else if (s === "off") h += `<span>${tells(now)[0]}</span>`; else h += now.lines.map(l => `<span>${tells({ ...now, lines: [l] }).at(-1)}</span>`).join(""); } }
    return h + (last ? `<span class="do">${last}</span>` : ""); };

  // ---- a window: iron edge, leather inside, can be dragged by its top
  function make(id, name) {
    const w = el("section", "win"); w.id = id; w.hidden = true; w.setAttribute("aria-label", name); const top = el("header", "", `<h2>${name}</h2>`), shut = el("button", "shut", "×"); shut.setAttribute("aria-label", "Close"); top.append(shut); const inside = el("div", "inside"); w.append(top, inside); root.append(w);
    const self = { w, inside, top, get open() { return !w.hidden; }, set(on) { if (on === !w.hidden) return; w.hidden = !on; hide(); if (on) { w.style.zIndex = ++z; onSound("open"); fill(); } else if (id === "search") body = null; }, name: t => top.querySelector("h2").textContent = t };
    shut.addEventListener("click", () => { self.set(false); back(); }); w.addEventListener("mousedown", () => w.style.zIndex = ++z); w.addEventListener("contextmenu", e => e.preventDefault());
    top.addEventListener("pointerdown", e => { if (e.target === shut) return; const r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; top.setPointerCapture(e.pointerId); const go = q => { Object.assign(w.style, { left: Math.max(0, Math.min(innerWidth - r.width, q.clientX - dx)) + "px", top: Math.max(0, Math.min(innerHeight - 60, q.clientY - dy)) + "px", right: "auto", bottom: "auto", transform: "scale(var(--k,1))", transformOrigin: "0 0" }); hide(); }; top.addEventListener("pointermove", go); top.addEventListener("lostpointercapture", () => top.removeEventListener("pointermove", go), { once: true }); });
    return self;
  }
  const search = make("search", "Body"), bag = make("bag", "Bag"), tree = make("tree", "Skills"), all = [search, bag, tree]; root.append(tip);

  // ---- searching a body
  function fillSearch() {
    const pile = body?.loot?.get(me); if (!pile || (!pile.coins && !pile.things.length)) return search.set(false); search.name(body.name); search.inside.textContent = "";
    if (pile.coins) { const b = el("button", "row", `<img alt="" src="/ic_coins.png"><span>${pile.coins} ${pile.coins === 1 ? "coin" : "coins"}</span>`); b.addEventListener("click", () => { onGrab(body, "coins"); back(); }); search.inside.append(b); }
    pile.things.forEach((i, n) => { const b = el("button", "row", `<img alt="" src="${picture(i)}" style="--tint:${TINT[i.grade]};--glow:${[0, 0, 12, 20][i.grade]}px"><span style="color:${TINT[i.grade]}">${title(i)}</span>`); hint(b, () => about(i, "Click to take it", true)); b.addEventListener("click", () => { onGrab(body, n); back(); }); search.inside.append(b); });
    const a = el("button", "act", "Take all"); a.addEventListener("click", () => { onGrab(body, "all"); back(); }); search.inside.append(a);
  }
  // ---- the bag
  const thing = (i, last, click, compare) => { const b = el("button", "place", i ? `<img alt="${title(i)}" src="${picture(i)}"><i></i>` : ""); if (!i) { b.disabled = true; return b; } b.style.setProperty("--tint", TINT[i.grade]); b.style.setProperty("--glow", [0, 0, 10, 18][i.grade] + "px"); b.classList.add("full"); hint(b, () => about(i, last, compare)); b.addEventListener("click", () => { click(); back(); }); b.addEventListener("contextmenu", e => { e.preventDefault(); click(); back(); }); return b; };
  function fillBag() {
    const box = bag.inside; box.textContent = ""; const g = el("div", "places"); for (let n = 0; n < BAG; n++) { const i = me.bag[n], b = thing(i, "Click to wear it<br>Delete key to throw it away", () => onEquip(n), true); if (i) { b.addEventListener("mouseenter", () => over = n); b.addEventListener("mouseleave", () => over = null); } g.append(b); } box.append(g, el("p", "purse", `<img alt="" src="/ic_coins.png">${me.coins} ${me.coins === 1 ? "coin" : "coins"}`)); over = null;
  }
  // ---- the skills: one piece of ironwork for each path. What you have learned glows
  const AT = [[[125, 36]], [[125, 132]], [[60, 232], [190, 232]], [[125, 332]]], LINKS = { 1: ["M125 66V96"], 2: ["M111 162V181H60V196", "M139 162V181H190V196"], 3: ["M60 262V281H111V296", "M190 262V281H139V296"] }, nodes = {}, hot = [], left = el("span", "left"), again = el("button", "act", "Start over");
  { const box = el("div", "paths"); for (const p of PATHS) { const c = el("div", `path ${p.name.split(" ").at(-1).toLowerCase()}`, `<h3>${p.name}</h3><p>${p.about}</p>`), iron = el("div", "work"); c.append(iron);
      const ns = (tag, at, box) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); box.append(e); return e; }, art = ns("svg", { width: 250, height: 372, "aria-hidden": "true" }, iron);
      for (const [row, lines] of Object.entries(LINKS)) lines.forEach((d, side) => { const [x, y] = [d.match(/H(\d+)/)?.[1] ?? 125, d.match(/(\d+)$/)[1]], forked = p.steps[row === "3" ? 2 : row][side] ?? p.steps[row][0], on = u => row === "3" ? u.learned.has(p.steps[2][side].id) && u.learned.has(p.steps[3][0].id) : u.learned.has(forked.id); ns("path", { d, class: "under" }, art); for (const [tag, at] of [["path", { d, class: "link" }], ["path", { d: `M${x - 7} ${y - 2}h14l-7 8z`, class: "tipp" }]]) hot.push([ns(tag, at, art), on]); });
      p.steps.forEach((s, row) => s.forEach((n, side) => { const b = el("button", "node", `<img alt="" src="/ic_${n.id}.png">`), d = NODES[n.id]; b.setAttribute("aria-label", d.name); b.style.left = AT[row][side][0] + "px"; b.style.top = AT[row][side][1] + "px"; if (n.skill) b.classList.add("ability"); nodes[n.id] = b; iron.append(b);
        hint(b, () => { const no = barred(me, n.id), has = me.learned.has(n.id), s = n.skill && SKILLS[n.skill]; return `<strong>${d.name}</strong>${s ? `<span class="kind">New ability, ready again after ${s.cool} seconds</span>` : ""}<span>${d.text}</span>${d.or && !has && !me.learned.has(d.or) ? `<span class="gift">You can have this or ${NODES[d.or].name}, not both.</span>` : ""}<span class="${has ? "more" : no ? "less" : "do"}">${has ? "Learned" : no ?? "Click to learn it"}</span>`; });
        b.addEventListener("click", () => { onLearn(n.id); back(); if (tipFor === b) b.dispatchEvent(new Event("mouseenter")); }); })); iron.append(el("em", "or", "or")); box.append(c); }
    const foot = el("footer"); foot.append(left, again); again.addEventListener("click", () => { onUnlearn(); back(); }); tree.inside.append(box, foot); }
  function fillTree() { const n = points(me); left.textContent = n ? `${n} skill ${n === 1 ? "point" : "points"} to spend` : me.level < LAST ? `Next skill point at level ${me.level + 1}` : "All skill points used"; left.classList.toggle("some", n > 0); again.hidden = !me.learned.size; for (const [h, on] of hot) h.classList.toggle("on", on(me)); for (const [id, b] of Object.entries(nodes)) { const has = me.learned.has(id), no = barred(me, id); b.classList.toggle("fresh", has && b.was === false); b.was = has; b.classList.toggle("has", has); b.classList.toggle("can", !no); b.classList.toggle("next", /skill point/.test(no ?? "")); b.classList.toggle("lost", !!NODES[id].or && me.learned.has(NODES[id].or)); } }
  function fill() { if (!me?.learned) return; if (search.open) fillSearch(); if (bag.open) fillBag(); if (tree.open) fillTree(); if (tipFor && !tipFor.isConnected) hide(); }
  addEventListener("keydown", e => { if (e.code === "Delete" && bag.open && over !== null) { onDiscard(over); } });
  return {
    tip: { show, hide, about }, hint, fill: u => { me = u; fill(); }, bag: on => bag.set(on ?? !bag.open), tree: on => tree.set(on ?? !tree.open), get body() { return search.open ? body : null; },
    search(f, x, y) { body = f; const k = parseFloat(getComputedStyle(root).getPropertyValue("--k")) || 1; Object.assign(search.w.style, { left: Math.max(8, Math.min(innerWidth - 262*k, (x ?? innerWidth*.56) - 30)) + "px", top: Math.max(8, Math.min(innerHeight - 330*k, (y ?? innerHeight*.4) - 40)) + "px" }); if (search.open) fill(); else search.set(true); body = f; fill(); },
    shutSearch() { search.set(false); }, close() { const o = all.filter(w => w.open); for (const w of o) w.set(false); return o.length > 0; }, get open() { return all.filter(w => w.open).map(w => w.w.id); },
  };
}
