// Right click on another player: a small menu beside the pointer, and the window that shows what somebody wears: your own (key C) and that of others are the same.
import { lines } from "./ui/windows.js"; import { figure } from "./figure.js"; import { unpack } from "./shared/looks.js"; import { LOOK, lookOf } from "./shared/hair.js";
const MOST = 5, MODELS = { sword: "sword1", axe: "axe", mace: "mace" };
export const REACH = 30;      // m; the server checks the same
const el = (tag, cls, text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; if (tag === "button") e.type = "button"; return e; };
export function people({ net, G, chat, party, scene, crowd, ground, body, back }) {
  const F = G.F, { U, W } = G.H, looks = crowd.looks ?? [], menu = el("div", "note"); menu.id = "who"; menu.hidden = true; menu.setAttribute("role", "menu"); U.root.append(menu);
  const group = (what, name) => net.say({ type: "group", do: what, name }), here = u => !!u && F.units.get(u.id) === u, far = u => Math.hypot(u.x - F.me.x, u.y - F.me.y), byName = n => F.players.find(p => p.name === n);
  let shown = null, seen = "", asked = 0, time = 0, fresh = 0;
  // ---- the menu
  const hide = () => { if (menu.hidden) return false; menu.hidden = true; return true; };
  function open(name, x, y) {
    const u = byName(name), mine = name === F.me.name, mate = party.list.find(o => o.name === name), rows = [];
    if (mine) { if (party.list.length) rows.push(["Leave the group", () => net.say({ type: "group", do: "leave" })]); }
    else { rows.push(["Whisper", () => chat.open(`/w ${name} `), true], ["Look at their gear", () => inspect(u), false, !here(u) || far(u) > REACH]); if (!mate) rows.push(["Invite to your group", () => group("invite", name), false, party.list.length > 0 && (!party.lead || party.list.length >= MOST - 1)]); if (mate && party.lead) { rows.push(["Let them lead", () => group("lead", name), false, mate.away]); rows.push(["Put out of the group", () => group("kick", name)]); } }
    if (!rows.length) return; if (document.pointerLockElement) document.exitPointerLock();
    menu.replaceChildren(el("b", "", name), ...rows.map(([text, act, keeps, off]) => { const b = el("button", "", text); b.setAttribute("role", "menuitem"); b.disabled = !!off; b.addEventListener("click", () => { hide(); if (!keeps) back(); act(); }); return b; })); menu.hidden = false;
    const r = menu.getBoundingClientRect(); menu.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x + 2)) + "px"; menu.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, y + 2)) + "px"; menu.querySelector("button:not(:disabled)").focus({ preventScroll: true });
  }
  menu.addEventListener("contextmenu", e => e.preventDefault()); addEventListener("mousedown", e => { if (!menu.contains(e.target)) hide(); }, true); addEventListener("blur", hide); addEventListener("resize", hide);
  menu.addEventListener("keydown", e => { if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); hide(); back(); } if (["Enter", " "].includes(e.key)) e.stopPropagation(); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); const b = [...menu.querySelectorAll("button:not(:disabled)")], i = b.indexOf(document.activeElement); b[(i + (e.key === "ArrowDown" ? 1 : -1) + b.length) % b.length].focus(); } });
  // a name in a group bar or in the chat, wherever it stands: data-name says whose
  document.addEventListener("contextmenu", e => { const n = e.target.closest?.("[data-name]"); if (n) { e.preventDefault(); open(n.dataset.name, e.clientX, e.clientY); } });
  // ---- what somebody wears. The figure in the middle is alive: figure.js draws it by itself
  const now = u => [u.wears, u.weapon, u.shield, u.level, u.name, u.sex, ...LOOK.map(k => u[k])].join("|"), fig = figure({ scene, crowd, ground }), dress = wear => Object.fromEntries(Object.entries(wear).map(([s, id]) => [s, looks.find(l => l.look === id && l.slot === s)]).filter(e => e[1]).map(([s, l]) => [s, { name: l.name, pic: `/ic_look_${l.look}.png` }])); let on = null, is = "";
  fig.canvas.setAttribute("role", "img"); fig.canvas.setAttribute("aria-label", "Pull to turn");
  // o = { who: anything that tells people apart, name, level, sex, hair, beard, weapon, shield, gear: { slot: thing }, wear: { slot: look }, sums, mine }
  function show(o) { const fresh = !W.sheet.open || on?.who !== o.who, key = JSON.stringify(o); on = o; if (key === is && !fresh) return; is = key; W.fillSheet({ name: o.name, gear: o.gear, wear: dress(o.wear), sums: o.sums, figure: fig.canvas, mine: o.mine }); W.sheet.set(true); const q = U.k*Math.min(2, devicePixelRatio || 1)*1.25; fig.show({ who: o.who, sex: o.sex, ...lookOf(o), wear: o.wear, hold: o.weapon && o.weapon !== "fists" ? MODELS[o.weapon] : null, shield: o.shield ?? null }, Math.round(214*q), Math.round(304*q)); }
  W.sheet.closed = () => { on = null; is = ""; shown = null; fig.hide(); }; const shut = () => { if (!W.sheet.open) return false; W.sheet.set(false); return true; };
  function ask(u) { asked = time; seen = now(u); net.say({ type: "inspect", id: u.id }); }
  function inspect(u) { if (!here(u)) return; shown = u; ask(u); }
  const own = () => show({ who: "me", mine: true, name: F.me.name, level: F.me.level, sex: body.sex, ...body.locks, weapon: F.me.weapon, shield: F.me.shield, gear: F.me.gear, wear: unpack(F.me.wears, looks), sums: lines(F.me, F.me.st) }), me = () => { if (on?.mine) return void shut(); shown = null; own(); }; G.H.sheet = me;
  net.on.inspected = m => { const u = shown; if (!u || u.id !== m.id) return; asked = 0; show({ who: u.id, name: `${u.name}, level ${u.level}`, level: u.level, sex: u.sex, ...lookOf(u), weapon: u.weapon, shield: u.shield, gear: m.gear, wear: unpack(u.wears, looks) }); };
  return { open, inspect, me, hide, shut, menu, fig, close: () => { const a = hide(); return a || shut(); }, get shown() { return shown; }, get who() { return on; },
    draw(dt) { time += dt; fig.step(dt); if (on?.mine && time - fresh > .2) { fresh = time; own(); } if (!shown) return; if (!here(shown) || far(shown) > REACH + 3) { shown = null; return void shut(); } if (now(shown) !== seen || (asked && time - asked > 1)) ask(shown); } };      // changed clothes, or no answer: ask again
}
