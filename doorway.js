// The line that says which key leads through a door, and the way from one page to the other: the island and the crypts are two pictures with a loading screen in between.
import "./doorway.css";
const keep = (k, v) => { try { sessionStorage.setItem("thornwick-" + k, v); } catch {} };
export function doorway() {
  const e = document.createElement("div"), k = document.createElement("kbd"), t = document.createElement("span"); e.id = "doorway"; e.setAttribute("role", "status"); k.textContent = "F"; e.append(k, t); document.body.append(e); let was = null;
  return { say(text, key = true) { if (text === was) return; was = text; if (text) { t.textContent = text; k.hidden = !key; } e.classList.toggle("on", !!text); } };
}
/** floor: { place, seed, floor }, or null for the island. The server knows you by your key and has already moved you */
export function travel(net, floor) {
  const veil = document.createElement("div"); veil.id = "veil"; document.body.append(veil); void veil.offsetWidth; veil.classList.add("on"); keep("floor", floor ? JSON.stringify(floor) : ""); net.close();
  setTimeout(() => { location.href = (floor ? "/crypt.html" : "/") + location.search; }, 380);
}
