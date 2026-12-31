// The chests of a floor in the picture: the lid goes up when somebody opens one, and what lies in it is gone when you have taken yours. What they hold and who may open them: combat.js (open), on the server.
import { chestAt } from "../shared/crypt-map.js";
const WIDE = 1.28, TAKES = .62;      // how far a lid opens (behind it is the wall), and how long that takes
/** at: the pieces of the floor (at.chest and at.chest_lid stand in the same order, chest n of the server is chest n here) */
export function chests({ at, stir }) {
  const lids = at.chest_lid ?? [], gold = at.chest_gold ?? [], L = (at.chest ?? []).map((c, no) => ({ id: "c" + no, no, chest: true, name: "Chest", ...chestAt(c), hp: 0, r: c.r, open: false, done: false, loot: null, lift: 0 })); let first = true;
  return {
    list: L,
    /** once a picture. now: the page has just come in, whatever is open already stands open */
    draw(dt) {
      let lid = false, inside = false;
      L.forEach((c, i) => {
        const to = c.open ? 1 : 0; if (c.lift !== to) { c.lift = first ? to : Math.max(0, Math.min(1, c.lift + Math.sign(to - c.lift)*dt/TAKES)); const t = c.lift, k = t < .8 ? (t/.8)**2*(3 - 2*t/.8)*1.05 : 1.05 - .05*Math.sin((t - .8)/.2*Math.PI/2); lids[i].tip = k*WIDE; lid = true; }      // it swings a little too far and settles
        const s = c.done ? 0 : at.chest[i].s; if (gold[i].s !== s) { gold[i].s = s; inside = true; }
      }); first = false; if (lid) stir("chest_lid"); if (inside) stir("chest_gold");
    },
    again() { first = true; },
  };
}
