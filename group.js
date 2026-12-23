// Your group on the screen: a bar for each of the others at the upper left, the box that asks whether you want to join, and the button for inviting the player you have chosen.
import "./skin.css"; import "./group.css";
export const INK = "#8cbde0"; const MOST = 5;
export function group({ net, G, back }) {
  const F = G.F, root = document.createElement("div"); root.id = "group"; root.hidden = true; root.innerHTML = `${`<button type="button" class="mate t-frame" hidden><span class="t-face"></span><span class="who"></span><span class="hp t-bar"><i></i><b></b></span></button>`.repeat(MOST - 1)}<button type="button" class="go t-btn">Leave the group</button>`; document.body.append(root);
  const box = document.createElement("div"); box.id = "ask"; box.className = "t-frame"; box.hidden = true; box.setAttribute("role", "alertdialog"); box.innerHTML = `<p></p><button type="button" class="t-btn">Join</button><button type="button" class="t-btn">No, thanks</button>`; document.body.append(box);
  const call = document.createElement("button"); call.type = "button"; call.className = "invite t-btn"; call.textContent = "Invite to your group"; call.hidden = true; document.getElementById("dock").append(call);
  const rows = [...root.querySelectorAll(".mate")].map(el => ({ el, who: el.querySelector(".who"), fill: el.querySelector(".hp i"), text: el.querySelector(".hp b"), was: "" })); let list = [], lead = false, inked = new Set();
  const say = o => net.say({ type: "group", ...o }), click = (el, fn) => el.addEventListener("click", () => { fn(); el.blur(); back(); }); rows.forEach((r, i) => click(r.el, () => { const u = F.units.get(list[i]?.id); if (u && u !== F.me.target) { F.target(F.me, u); G.snd.play("pick"); } }));
  const [yes, no] = box.querySelectorAll("button"); click(yes, () => { box.hidden = true; say({ do: "accept" }); }); click(no, () => { box.hidden = true; say({ do: "decline" }); }); click(root.querySelector(".go"), () => say({ do: "leave" })); click(call, () => { const u = F.me.target; if (u?.team === "player") say({ do: "invite", id: u.id }); });
  net.on.group = m => { list = m.list; lead = m.lead; root.hidden = !list.length; if (list.length) box.hidden = true; };
  net.on.invited = m => { box.hidden = !m.by; if (m.by) { const b = document.createElement("b"); b.textContent = m.by; box.querySelector("p").replaceChildren(b, " invites you to a group."); G.snd.play("pick"); } };
  const place = net.on.place; net.on.place = (m, me) => { list = list.map(o => ({ ...o, id: 0 })); inked = new Set(); place(m, me); };      // numbers belong to a place; the new ones are on their way
  const state = net.on.state; net.on.state = s => { if (s !== "here") box.hidden = true; state(s); };
  return { get list() { return list; }, get lead() { return lead; }, box, root, call,
    draw() {
      const now = new Set(); for (const o of list) { const u = o.id && F.units.get(o.id); if (u) { u.ink = INK; now.add(u); } } for (const u of inked) if (!now.has(u)) delete u.ink; inked = now;
      const t = F.me.target, may = !!t && t.team === "player" && t !== F.me && !now.has(t) && (!list.length || (lead && list.length < MOST - 1)); if (call.hidden === may) call.hidden = !may; if (!list.length) return;
      rows.forEach((r, i) => { const o = list[i], u = o?.id ? F.units.get(o.id) : null, hp = u ? u.hp : o?.hp, max = u ? u.max : o?.max, far = o && !u, is = !o ? "" : [o.name, hp, max, far, o.away, o.lead, o.level, u && u === t].join("|"); if (is === r.was) return; r.was = is; r.el.hidden = !o; if (!o) return; r.el.dataset.name = o.name;
        { const n = document.createElement("span"), l = document.createElement("i"); n.textContent = o.name; l.textContent = o.level ?? ""; r.who.replaceChildren(n, l); } r.fill.style.width = `${Math.max(0, hp/max*100)}%`; r.text.textContent = o.away ? "Away" : hp <= 0 ? "Dead" : far ? `${hp} / ${max}, elsewhere` : `${hp} / ${max}`; r.el.classList.toggle("far", !!far); r.el.classList.toggle("away", o.away); r.el.classList.toggle("lead", o.lead); r.el.classList.toggle("on", !!u && u === t); });
    } };
}
