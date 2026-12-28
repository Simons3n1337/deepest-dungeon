// The name of the place you come to, large in the picture for a few seconds, and how dangerous it is for you. The round map asks the same function. Looks: signs.css
import "./signs.css"; import { ISLE } from "./solids.js";
// which place is this? It stays what it was until another one is clearly nearer, so nothing flickers on a border
export function placeAt(x, y, was = null) { let best = null, bd = 1; const far = p => Math.hypot(x - p.x, y - p.y)/p.r; for (const p of ISLE.places) { const d = far(p); if (d < bd) { bd = d; best = p; } } return best && was && best !== was && far(was) < 1 && bd > far(was) - .08 ? was : best ?? was; }
export const risk = (p, level) => level === undefined ? "" : p.level[0] > level + 4 ? "deadly" : p.level[0] > level + 2 ? "hard" : p.level[1] < level - 5 ? "easy" : "fair";
export function signs({ S, door, level = () => undefined, note = () => {}, busy = () => false }) {
  const root = document.createElement("div"), name = document.createElement("b"), range = document.createElement("span"); root.id = "sign"; root.setAttribute("role", "status"); root.append(name, range); document.body.append(root);
  let at = null, wait = 0, near = false, left = 0;
  return { get place() { return at; }, draw(dt) { left -= dt; if (left > 0 && busy()) { left = 0; root.classList.remove("on"); at = null; }      // a new level is the bigger news: the name of the place comes again after it
    if ((wait -= dt) > 0 || busy()) return; wait = .3;
    const p = placeAt(S.x, S.y, at); if (p && p !== at) { at = p; name.textContent = p.name; range.textContent = `Levels ${p.level[0]} to ${p.level[1]}`; range.className = risk(p, level()); root.classList.remove("on"); void root.offsetWidth; root.classList.add("on"); left = 4; }
    // the vault under the ruins is shut to everybody who is not strong enough for it, and to the others until there is a dungeon behind the door
    const d = Math.hypot(S.x - door.x, S.y - door.y); if (d < 1.9 && S.z < door.z + 1.5) { if (!near) { near = true; note(level() >= door.level ? "The way down is still sealed." : `You must be at least level ${door.level} to enter.`); } } else if (d > 3.5) near = false; } };
}
