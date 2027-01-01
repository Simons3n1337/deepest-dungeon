// Real things on the island that the movement tests run into: a house in the village, the low wall of the churchyard, a crate, a box.
// h: the heading that meets each of them square on.
import { gz } from "../solids.js";
import { packTurn, unpackTurn } from "../shared/move.js";
const heading = (deg) => unpackTurn(packTurn((deg * Math.PI) / 180));
// (x, y) is where the feet of a runner stop or what they step on, back(d) lies d metres before it
const spot = (x, y, deg, up = 0) => {
  const h = heading(deg);
  return { x, y, h, up, z: gz(x, y), back: (d) => ({ x: x - d * Math.sin(h), y: y - d * Math.cos(h), h }) };
};
export const WALL = spot(-108.799, 171.295, 95.97); // the camera looks out freely behind you
export const EAVE = spot(-51.296, 149.346, 294.999); // a low roof: a jump at the wall ends at once, one step back it is a whole jump
export const FENCE = spot(-57.88, 129.15, 69.1, 0.866); // 0.64 m thick
export const CRATE = spot(-49, 179.8, 50, 0.5); // 0.56 m square
export const BOX = spot(-65.153, 171.882, 75, 0.66); // 0.52 m square
