// Your group on the screen: portrait and health of each of the others below your own, a crown for whoever leads, and the box that asks whether you want to join. Inviting, leaving and the rest: right click (people.js) or the chat.
import "./skin.css"; import "./group.css";
export const INK = "#8fc4ff"; const MOST = 5;
export function group({ net, G, back }) {
  const F = G.F, root = document.createElement("div"); root.id = "group"; root.hidden = true; root.innerHTML = `${`<button type="button" class="mate t-frame" hidden><span class="t-face"></span><span class="hp t-bar"><i></i><b></b></span><span class="who"></span><span class="lv"></span></button>`.repeat(MOST - 1)}`; document.body.append(root);
  const box = document.createElement("div"); box.id = "ask"; box.className = "t-frame"; box.hidden = true; box.setAttribute("role", "alertdialog"); box.innerHTML = `<p></p><button type="button" class="t-btn">Join</button><button type="button" class="t-btn">No, thanks</button>`; document.body.append(box);
  const own = document.querySelector("#heads .you");
  const rows = [...root.querySelectorAll(".mate")].map(el => ({ el, who: el.querySelector(".who"), lv: el.querySelector(".lv"), face: el.querySelector(".t-face"), fill: el.querySelector(".hp i"), text: el.querySelector(".hp b"), was: "" })); let list = [], lead = false, inked = new Set();
  const say = o => net.say({ type: "group", ...o }), click = (el, fn) => el.addEventListener("click", () => { fn(); el.blur(); back(); }); rows.forEach((r, i) => click(r.el, () => { const u = F.units.get(list[i]?.id); if (u && u !== F.me.target) { F.target(F.me, u); G.snd.play("pick"); } }));
  const [yes, no] = box.querySelectorAll("button"); click(yes, () => { box.hidden = true; say({ do: "accept" }); }); click(no, () => { box.hidden = true; say({ do: "decline" }); });
  net.on.group = m => { list = m.list; lead = m.lead; root.hidden = !list.length; own?.classList.toggle("lead", lead && list.length > 0); if (list.length) box.hidden = true; };
  net.on.invited = m => { box.hidden = !m.by; if (m.by) { const b = document.createElement("b"); b.textContent = m.by; box.querySelector("p").replaceChildren(b, " invites you to a group."); G.snd.play("pick"); } };
  const place = net.on.place; net.on.place = (m, me) => { list = list.map(o => ({ ...o, id: 0 })); inked = new Set(); place(m, me); };      // numbers belong to a place; the new ones are on their way
  const state = net.on.state; net.on.state = s => { if (s !== "here") box.hidden = true; state(s); };
  return { get list() { return list; }, get lead() { return lead; }, box, root,
    draw() {
      const now = new Set(); for (const o of list) { const u = o.id && F.units.get(o.id); if (u) { u.ink = INK; now.add(u); } } for (const u of inked) if (!now.has(u)) delete u.ink; inked = now;
      if (!list.length) return; const t = F.me.target;
      rows.forEach((r, i) => { const o = list[i], u = o?.id ? F.units.get(o.id) : null, hp = u ? u.hp : o?.hp, max = u ? u.max : o?.max, far = o && !u, is = !o ? "" : [o.name, hp, max, far, o.away, o.lead, o.level, u?.sex ?? o.sex, u && u === t].join("|"); if (is === r.was) return; r.was = is; r.el.hidden = !o; if (!o) return; r.el.dataset.name = o.name;
        r.who.textContent = o.name; r.lv.textContent = o.level ?? ""; r.face.style.backgroundImage = `url(/face2_you_${(u?.sex ?? o.sex) === "f" ? "f" : "m"}.png)`; r.fill.style.width = `${Math.max(0, hp/max*100)}%`; r.text.textContent = o.away ? "Away" : hp <= 0 ? "Dead" : far ? "Elsewhere" : `${hp} / ${max}`; r.el.classList.toggle("far", !!far); r.el.classList.toggle("away", o.away); r.el.classList.toggle("lead", o.lead); r.el.classList.toggle("on", !!u && u === t); });
    } };
}
