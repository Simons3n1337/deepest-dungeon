// Talking: the lines at the lower left, the box you type in, and what people nearby say over their heads. All text is put in as text, never as HTML.
import { Matrix, Vector3 } from "@babylonjs/core"; import { visit } from "./doorway.js";
const STAY = 18, KEEP = 100, HOW = { all: " (to all)", group: " (group)", from: " whispers", to: "To " }, TYPING = e => e.target instanceof HTMLInputElement && e.target.type !== "range";
// what the box understands. Anything without a slash is said to those nearby
export function understand(line, last = "") {
  const t = line.trim(); if (!t) return null; if (t[0] !== "/") return { how: "near", text: t }; const [, word, rest] = t.match(/^\/(\S*)\s*(.*)$/), w = word.toLowerCase();
  if (["all", "a"].includes(w)) return rest ? { how: "all", text: rest } : null; if (["w", "whisper", "tell"].includes(w)) return rest ? { how: "to", text: rest } : null;
  if (["r", "reply"].includes(w)) return !last ? { error: "Nobody has whispered to you yet." } : rest ? { how: "to", text: `${last} ${rest}` } : null; if (["s", "say"].includes(w)) return rest ? { how: "near", text: rest } : null;
  if (["p", "g", "party", "group"].includes(w)) return rest ? { how: "group", text: rest } : null; if (["invite", "inv"].includes(w)) return rest ? { group: { do: "invite", name: rest } } : { error: "/invite name: ask somebody to join your group." };
  if (["accept", "decline", "leave"].includes(w)) return { group: { do: w } }; if (w === "kick" || w === "lead") return rest ? { group: { do: w, name: rest } } : { error: w === "kick" ? "/kick name: put somebody out of your group." : "/lead name: let somebody else lead the group." };
  if (w === "wear") /* for trying things out, see tryOn in server/world.js */ return { wear: rest.trim().toLowerCase() };
  if (w === "floor") /* for trying things out, see call in server/world.js */ return /^\d{1,2}$/.test(rest) ? { floor: +rest } : { error: "/floor number: to that floor of the dungeon at once. For trying things out." };
  if (w === "dungeon") /* to look round the great dungeon of the late game, see visit in server/world.js */ return { visit: true };
  return { error: "/all words: to everybody.  /w name words: to one person.  /r words: answer a whisper.  /p words: to your group.  /invite name, /leave: groups." }; }

export function talk({ net, G, cam, back }) {
  const { U } = G.H, root = U.root.querySelector("#chat"); root.innerHTML = `<div id="lines" role="log" aria-live="polite"></div><input id="say" class="field" type="text" maxlength="200" autocomplete="off" aria-label="Say something" placeholder="Say something, or /all, /w name" hidden>`;
  const lines = root.querySelector("#lines"), box = root.querySelector("#say"), fresh = [], speech = new Map(); let time = 0, last = "", sent = [], at = 0;
  const line = (kind, who, text, name, tint) => { const p = document.createElement("p"); p.className = kind; if (who) { const b = document.createElement("b"); b.textContent = who + ": "; if (name && name !== G.F.me.name) b.dataset.name = name; p.append(b); } p.append(text); if (tint) p.style.color = tint; lines.append(p); while (lines.children.length > KEEP) lines.firstChild.remove(); lines.scrollTop = lines.scrollHeight; fresh.push([time + STAY, p]); };
  G.H.say = (kind, text, tint) => line(kind, "", text, null, tint); for (const [k, t, c] of G.H.waiting) line(k, "", t, null, c);
  const open = (text = "") => { root.classList.add("open"); box.hidden = false; box.value = text; box.focus(); at = sent.length; lines.scrollTop = lines.scrollHeight; }, close = () => { root.classList.remove("open"); box.hidden = true; lines.scrollTop = lines.scrollHeight; };
  addEventListener("keydown", e => { if (TYPING(e) || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLButtonElement) return; if (e.key === "Enter" || e.key === "/") { e.preventDefault(); if (document.pointerLockElement) document.exitPointerLock(); open(e.key === "/" ? "/" : ""); } });
  box.addEventListener("keydown", e => {
    if (e.isComposing) return; if (e.key === "Escape") { box.value = ""; close(); back(); } if (e.key === "Tab") e.preventDefault();
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); at = Math.max(0, Math.min(sent.length, at + (e.key === "ArrowUp" ? -1 : 1))); box.value = sent[at] ?? ""; }
    if (e.key === "Enter") { e.preventDefault(); const m = understand(box.value, last); if (box.value.trim()) { sent.push(box.value.trim()); sent = sent.slice(-30); } if (m?.error) line("note", "", m.error); else if (m) { if (net.ready) net.say(m.visit ? { type: "go", kind: "deep", call: true } : m.wear !== undefined ? { type: "wear", what: m.wear } : m.group ? { type: "group", ...m.group } : m.floor !== undefined ? { type: "go", kind: "crypt", floor: m.floor, call: true } : { type: "talk", ...m }); else line("note", "", "Nobody hears you: there is no line to the server."); } box.value = ""; close(); back(); } });
  box.addEventListener("blur", () => close()); lines.addEventListener("mousedown", e => { if (e.target.dataset.name) e.preventDefault(); }); lines.addEventListener("click", e => { if (e.target.dataset.name) open(`/w ${e.target.dataset.name} `); });      // a click on a name whispers to them
  const say = (id, text) => { let s = speech.get(id); if (!s) { const el = document.createElement("div"); el.className = "speech note"; el.hidden = true; U.root.append(el); speech.set(id, s = { el }); } s.el.textContent = text.length > 110 ? text.slice(0, 108) + "…" : text; s.until = time + 3 + Math.min(6, text.length*.055); }, hush = id => { speech.get(id)?.el.remove(); speech.delete(id); };
  net.on.said = m => { if (m.how === "from") last = m.name; line(m.how, m.how === "to" ? HOW.to + m.name : m.name + (HOW[m.how] ?? ""), m.text, m.name); if (m.how === "near") say(m.id, m.text); };
  net.on.deep = () => { G.snd.play("stairs"); visit(net, G.F.me, G.view.find(v => v.unit === G.F.me)?.person.locks); };
  const note = net.on.note; net.on.note = m => m.talk ? line("note", "", m.text) : note(m); const place = net.on.place; net.on.place = (m, me) => { for (const id of [...speech.keys()]) hush(id); place(m, me); };
  const vp = new Matrix(), q = new Vector3();
  return { line, open, speech, get lines() { return [...lines.children].map(p => p.textContent); },
    draw(dt) {
      time += dt; while (fresh.length && fresh[0][0] < time) fresh.shift()[1].classList.add("old"); if (!speech.size) return; cam.getViewMatrix().multiplyToRef(cam.getProjectionMatrix(), vp);
      for (const [id, s] of speech) { const v = G.view.find(v => v.unit.id === id); if (!v || s.until < time) { hush(id); continue; } const { x, y } = v.unit, d = Math.hypot(x - cam.position.x, -y - cam.position.z); Vector3.TransformCoordinatesFromFloatsToRef(x, v.z + 2.05, -y, vp, q); const on = q.z > 0 && q.z < 1 && d < 32 && v.seen && v.person.visible; if (s.el.hidden === on) s.el.hidden = !on;
        if (on) s.el.style.transform = `translate(${((q.x*.5 + .5)*innerWidth).toFixed(1)}px,${((.5 - q.y*.5)*innerHeight).toFixed(1)}px) translate(-50%,-100%) translateY(-22px) scale(${Math.max(.8, Math.min(1, 9/Math.max(1, d))).toFixed(2)})`; } } };
}
