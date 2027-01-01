// The name of the place you come to, large in the picture for a few seconds, and how dangerous it is for you. The maps ask the same function.
import { ISLE } from "./solids.js"; import { DOORS } from "./shared/doors.js";
const GATES = Object.values(DOORS).map(d => ({ name: d.name, x: d.at.x, y: d.at.y, r: 26, level: d.level })), PLACES = [...ISLE.places.map(p => p.name === "The Old Lantern" ? { ...p, r: 20 } : p), ...GATES];      // the ways down are places of their own; the lantern reaches as far as the spot where one begins
// which place is this? It stays what it was until another one is clearly nearer, so nothing flickers on a border
export function placeAt(x, y, was = null) { let best = null, bd = 1; const far = p => Math.hypot(x - p.x, y - p.y)/p.r; for (const p of PLACES) { const d = far(p); if (d < bd) { bd = d; best = p; } } return best && was && best !== was && far(was) < 1 && bd > far(was) - .08 ? was : best ?? was; }
export const risk = (p, level) => level === undefined ? "" : p.level[0] > level + 4 ? "deadly" : p.level[0] > level + 2 ? "hard" : p.level[1] < level - 5 ? "easy" : "fair";
export function signs({ S, door, level = () => undefined, note = () => {}, busy = () => false, arrive = () => {} }) {
  let at = null, due = null, wait = 0, near = false;
  return { get place() { return at; }, draw(dt) { if ((wait -= dt) > 0) return; wait = .3;
    const p = placeAt(S.x, S.y, at); if (p && p !== at) at = due = p; if (busy()) return; if (due) { arrive(due.name, due.name, `Levels ${due.level[0]} to ${due.level[1]}`, risk(due, level())); due = null; }
    // the vault under the ruins is shut to everybody who is not strong enough for it, and to the others until there is a dungeon behind the door
    const d = Math.hypot(S.x - door.x, S.y - door.y); if (d < 1.9 && S.z < door.z + 1.5) { if (!near) { near = true; note(level() >= door.level ? "The way down is still sealed" : `You must be at least level ${door.level} to enter`); } } else if (d > 3.5) near = false; } };
}
