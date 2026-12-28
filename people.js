// Right click on another player: a small menu beside the pointer, and the window that shows what somebody wears (sheet.js). Looks: skin.css, places: people.css.
import "./skin.css"; import "./people.css"; import { WEAPONS } from "./combat.js"; import { sheet, numbers } from "./sheet.js"; import { unpack } from "./shared/looks.js";
const MOST = 5;
export const REACH = 30;      // m; the server checks the same
const el = (tag, cls, text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; if (tag === "button") e.type = "button"; return e; };
export function people({ net, G, chat, party, scene, crowd, ground, sex, back }) {
  const F = G.F, looks = crowd.looks, menu = el("div", "t-frame"); menu.id = "who"; menu.hidden = true; menu.setAttribute("role", "menu"); document.body.append(menu);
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
  G.H.onFace = (u, x, y) => { if (u.team === "player") open(u.name, x, y); };      // the portraits of the new look
  // ---- what somebody wears: your own window (key C) and the one of others are the same
  const now = u => [u.wears, u.weapon, u.shield, u.level, u.name, u.sex].join("|"), S = sheet({ root: document.getElementById("hud"), scene, crowd, ground, tip: G.H.P.tip, back, onSound: n => G.snd.play(n), onUnequip: s => F.unequip(F.me, s) }), shut = () => { shown = null; return S.close(); };
  function ask(u) { asked = time; seen = now(u); net.say({ type: "inspect", id: u.id }); }
  function inspect(u) { if (!here(u)) return; shown = u; ask(u); }
  const own = () => S.show({ who: "me", mine: true, name: F.me.name, level: F.me.level, sex: sex(), weapon: F.me.weapon, shield: F.me.shield, gear: F.me.gear, wear: unpack(F.me.wears, looks), sums: numbers(F.me, WEAPONS[F.me.weapon]) }), me = () => { if (S.who?.mine) return void shut(); shown = null; own(); };
  net.on.inspected = m => { const u = shown; if (!u || u.id !== m.id) return; asked = 0; S.show({ who: u.id, name: u.name, level: u.level, sex: u.sex, weapon: u.weapon, shield: u.shield, gear: m.gear, wear: unpack(u.wears, looks) }); };
  return { open, inspect, me, hide, shut, menu, sheet: S, close: () => { const a = hide(); return a || shut(); }, get shown() { return shown; },
    draw(dt) { time += dt; S.step(dt); if (S.who?.mine && time - fresh > .2) { fresh = time; own(); } if (!shown) return; if (!here(shown) || far(shown) > REACH + 3) return void shut(); if (now(shown) !== seen || (asked && time - asked > 1)) ask(shown); } };      // changed clothes, or no answer: ask again
}
