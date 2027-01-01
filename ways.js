// ways.js   choosing the way: at the gate, for whoever may begin further down (the window "The way down", ui/hill.js), and on the first floor of the cellars, where a second stair leads straight out.
import { STARTS, UNDER } from "./shared/doors.js";
const face = k => `/ui/face_${k}.webp`, who = (name, k) => ({ name, face: face(k) });
// what the window tells of the places. Names and numbers of floors: shared/doors.js
const TELL = {
  crypt: { about: "Rows of the old dead. Most of them lie still.", lives: [who("Crypt sleeper", "sleeper"), who("Dust spider", "dust"), who("Grave rat", "grave"), who("Crypt bat", "cryptbat")] },
  cellar: { about: "The barrels are still full. Nobody has come back up to say of what.", lives: [who("Walled-in mason", "mason"), who("Cellar spider", "cellar"), who("Cellar rat", "ratcellar"), who("Barrel beetle", "bugbarrel")] } };
/** A window that belongs to a spot. It opens when you come there and closes when you go. Shut by hand it stays shut until you have gone away, or ask for it again (waits).
 *  step(here): every frame. open(chosen) is called as long as you stand there and the window is shut: before you have chosen (null), and afterwards, until you are on your way */
export function spot(win, open) {
  let put = false, chosen = null, self = false; const closed = win.closed, shut = () => { self = true; win.set(false); self = false; }; win.closed = () => { closed?.(); if (!self) put = true; };
  return { step(here) { if (!here) { if (win.open) shut(); put = false; chosen = null; } else if (!win.open && !put) open(chosen); }, done(what) { shut(); chosen = what; }, again() { put = false; }, get waits() { return put; }, get chosen() { return chosen; } };
}
/** what the server says about the ways (message "ways") → what the window shows. last: the floor chosen the last time */
export function places(m, me, group, last) {
  const can = new Map(m.ways.map(w => [w.n, w.by])), P = UNDER.map((u, i) => { const n = STARTS[i], by = can.get(n); return { id: u.place, name: u.name, n, from: n, to: n + u.floors - 1, floors: u.floors, reached: Math.max(0, Math.min(u.floors, m.deep - n + 1)), free: can.has(n), by, ...TELL[u.place] }; });
  // where somebody of your group is already, that is where you want to go
  const mate = m.mates.find(q => q.floor > 0), want = mate ? STARTS.filter(n => n <= mate.floor && can.has(n)).at(-1) : can.has(last) ? last : Math.max(...can.keys()), look = new Map(group.map(o => [o.name, o]));
  return { places: P, at: Math.max(0, P.findIndex(p => p.n === want)), level: me.level, party: [{ name: me.name, level: me.level, panes: me.panes, ready: true, why: "here" }, ...m.mates.map(q => ({ name: q.name, level: look.get(q.name)?.level ?? "", panes: look.get(q.name)?.panes, ready: q.door || q.floor > 0, why: q.floor > 0 ? `on floor ${q.floor}` : q.door ? "here" : "not at the gate" }))] };
}
/** is this floor one that also leads straight out? (floor 1 does nothing else) */
export const fork = floor => floor > 1 && STARTS.includes(floor);
