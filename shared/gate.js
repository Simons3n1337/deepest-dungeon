// The gate of the Old Crypts: a house of the dead over the stairs that go down, two hooded giants beside it, a fire on each side of the path. (What the stones look like: work/gate/gate.py, drawing: gate.js)
// Page and server take the shape from here, so that what you see is what stops you. u runs along the front, v into the house, heights are over the foot of the steps.
import { GATE, BEGIN, out, into } from "./doors.js"; export { GATE, out, into };
export const UP = .54, TALL = 7.6, EAVES = 3.05, WIDE = 3.9, DEEP = 6.3;
/** height the whole thing stands on */
export const foot = gz => gz(...out(0, -2.1)) + .06;
// what one walks on: three steps, the last one goes in as far as the stairs. [u0, u1, v0, v1, top]
export const STEPS = [[-3.2, 3.2, -2.28, 0, .18], [-2.8, 2.8, -1.82, 0, .36], [-2.38, 2.38, -1.36, .30, UP]];
// what nobody gets through: the two halves of the house, and the dark behind the stairs
export const WALLS = [[-3.72, -1.33, -.42, DEEP], [1.33, 3.72, -.42, DEEP], [-1.5, 1.5, 1.7, DEEP]];
// the giants: u, v, size, and the plinth's height and half width
export const GIANTS = [[-4.62, -1.05, .62], [4.62, -1.05, .62]], PLINTH = { h: 1.60, r: 1.74 }, STATUE = 8.05;
/** no tree and no bush here: nothing may hide the front, nor stand in the camera's way at the beginning */
export const open = (x, y) => { const [u, v] = into(x, y); if (Math.hypot(x - BEGIN.x, y - BEGIN.y + 2) < 5) return true; return Math.abs(u) < 7.4 && v > -7 && v < 8.4 || v > -30 && v <= -7 && Math.abs(u) < 3.4; };
// fires, the sign where the path leaves the road, and graves so old that nobody knows the names
const by = (k, u, v, turn, s, z = 0) => [k, ...out(u, v), turn + GATE.deg*Math.PI/180, s, z];
export const YARD = [by("brazier", -2.75, -3.5, .3, 1.05), by("brazier", 2.75, -3.5, 1.1, 1.05), by("grave2", -7.0, 1.2, .10, 1.05, -.05), by("grave4", 6.9, .4, -.12, 1.05, -.06), by("grave1", 7.7, 2.6, -.05, 1.0, -.08), by("grave5", 6.6, -2.2, .16, .95, -.05), by("grave3", -6.6, 3.7, .2, 1.05, -.1), by("grave5", 5.4, 4.0, -.1, 1.0, -.06), by("grave3", 7.5, 5.2, .1, .9, -.12)];
/** the trodden way from the road to the steps */
export const WAY = [1.9, [-8.2, 10.6], [-5.6, 12.4], [-2.6, 14.4], out(0, -2.6)];
