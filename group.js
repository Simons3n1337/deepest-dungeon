// Your group on the screen: under your own portrait the others with their health, the colours of their window and a crown for whoever leads, and the board that asks whether you want to join. Inviting, leaving and the rest: right click (people.js) or the chat.
export const INK = "#8fc4ff";
export function group({ net, G, back }) {
  const F = G.F, { U } = G.H, box = document.createElement("div"); box.id = "ask"; box.className = "note"; box.hidden = true; box.setAttribute("role", "alertdialog"); box.innerHTML = `<p></p><button type="button" class="btn go">Join</button><button type="button" class="btn">No, thanks</button>`; U.root.append(box);
  let list = [], lead = false, inked = new Set(), was = ""; const say = o => net.say({ type: "group", ...o }), click = (el, fn) => el.addEventListener("click", () => { fn(); el.blur(); back(); }), pick = i => { const u = F.units.get(list[i]?.id); if (u && u !== F.me.target) { F.target(F.me, u); G.snd.play("pick"); } back(); };
  const [yes, no] = box.querySelectorAll("button"); click(yes, () => { box.hidden = true; say({ do: "accept" }); }); click(no, () => { box.hidden = true; say({ do: "decline" }); });
  net.on.group = m => { list = m.list; lead = m.lead; U.lead(lead && list.length > 0); if (list.length) box.hidden = true; };
  net.on.invited = m => { box.hidden = !m.by; if (m.by) { const b = document.createElement("b"); b.textContent = m.by; box.querySelector("p").replaceChildren(b, " invites you to a group."); G.snd.play("pick"); } };
  const place = net.on.place; net.on.place = (m, me) => { list = list.map(o => ({ ...o, id: 0 })); inked = new Set(); place(m, me); };      // numbers belong to a place; the new ones are on their way
  const state = net.on.state; net.on.state = s => { if (s !== "here") box.hidden = true; state(s); };
  return { get list() { return list; }, get lead() { return lead; }, box,
    draw() {
      const now = new Set(); for (const o of list) { const u = o.id && F.units.get(o.id); if (u) { u.ink = INK; now.add(u); } } for (const u of inked) if (!now.has(u)) delete u.ink; inked = now;
      const t = F.me.target, L = list.map(o => { const u = o.id ? F.units.get(o.id) : null; return { name: o.name, level: u?.level ?? o.level, hp: u ? u.hp : o.hp, max: (u ? u.max : o.max) || 1, panes: o.panes, far: !u, away: !!o.away, lead: !!o.lead, on: !!u && u === t }; }), is = JSON.stringify(L); if (is === was) return; was = is; U.group(L, pick);
    } };
}
