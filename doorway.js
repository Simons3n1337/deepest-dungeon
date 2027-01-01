// The line that says which key leads through a door, and the way from one page to the other: the island and the crypts are two pictures with a loading screen in between.
import "./doorway.css"; import { lookOf } from "./shared/hair.js";
const keep = (k, v) => { try { sessionStorage.setItem("thornwick-" + k, v); } catch {} };
export function doorway() {
  const e = document.createElement("div"), k = document.createElement("kbd"), t = document.createElement("span"); e.id = "doorway"; e.setAttribute("role", "status"); k.textContent = "F"; e.append(k, t); document.body.append(e); let was = null;
  return { say(text, key = true) { if (text === was) return; was = text; if (text) { t.textContent = text; k.hidden = !key; } e.classList.toggle("on", !!text); } };
}
/** floor: { place, seed, floor }, or null for the island. The server knows you by your key and has already moved you */
export function travel(net, floor, page = floor ? "/crypt.html" : "/") {
  const veil = document.createElement("div"); veil.id = "veil"; document.body.append(veil); void veil.offsetWidth; veil.classList.add("on"); keep("floor", floor ? JSON.stringify(floor) : ""); net.close();
  setTimeout(() => { location.href = page + location.search; }, 380);
}
/** to the great dungeon, to look round (crypt/deep.js). That page asks no server, so it is told here who you are. On the way back the server still knows where you were. look: hair, colours and face as they are on you now */
export function visit(net, me, look = lookOf(me)) { keep("deep", JSON.stringify({ name: me.name, level: me.level, max: me.max, sex: me.sex, look, wears: me.wears, weapon: me.weapon, shield: me.shield })); travel(net, null, "/deep.html"); }
