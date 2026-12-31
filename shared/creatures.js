// What a creature is in a fight, body by body. How it looks and moves is in crypt/ (versions.js and the files of the bodies); the times here are those of its moves there: lands = when the jaws close or the blade arrives, len = how long the move takes.
// hp and arms are measured against a person of the same level (combat.js, raise). The small ones come in numbers, so each is weaker. stop: how near it comes. calls: s from noticing to running. rise: the same for one that lay on the floor or hung from the roof
import { VERSIONS } from "../crypt/versions.js";
const BODIES = {
  spider: { hp: .72, arms: { min: 3, max: 6, speed: 1.8 }, bite: { name: "bite", lands: .42, len: 1.05 }, heavy: { name: "heavy", lands: .74, len: 1.55 }, stop: s => .50 + .62*s, wide: s => .34*s + .06, tall: .95, calls: .95 },
  skeleton: { hp: 1, arms: { min: 6, max: 11, speed: 2.7 }, bite: { name: "strike", lands: .93, len: 1.75 }, heavy: { name: "heavy", lands: 1.27, len: 2.25 }, stop: (s, V) => V.wears.includes("sword") ? 1.20 : V.wears.some(w => w === "club" || w === "pick") ? 1.12 : .85, wide: s => .36*s, tall: 1.95, calls: 1.25, rise: 3.5 },
  rat: { hp: .6, arms: { min: 2, max: 5, speed: 1.6 }, bite: { name: "bite", lands: .30, len: .72 }, heavy: { name: "heavy", lands: .66, len: 1.56 }, stop: s => .61*s + .05, wide: s => .24*s, tall: .62, calls: 1 },
  beetle: { hp: 1.3, arms: { min: 6, max: 10, speed: 2.8 }, bite: { name: "bite", lands: .42, len: 1.05 }, heavy: { name: "heavy", lands: .98, len: 1.90 }, stop: s => .64*s + .05, wide: s => .32*s, tall: .72, calls: 1.45, sees: 5 },
  bat: { hp: .6, arms: { min: 3, max: 5, speed: 1.9 }, bite: { name: "bite", lands: .32, len: .78 }, heavy: { name: "heavy", lands: .88, len: 1.72 }, stop: s => .55*s + .05, wide: s => .46*s, tall: 1.75, calls: 1.25, rise: 1.24 },
};
export const SEES = { roams: 7.5, waits: 5.5, lies: 4.6, hangs: 4.6 }, HEAVY = { odds: .25, times: 1.35 };      // from how far it notices somebody of its own level; how often it takes the big swing, and what that does
export const bodyOf = v => VERSIONS[v].body.replace(/_.*/, ""), Body = v => BODIES[bodyOf(v)], tall = v => Body(v).tall*VERSIONS[v].size;
/** a place out of crypt/early/dens.js becomes an enemy for the rules. Animals count their headings the other way round */
export function creature(den) {
  const V = VERSIONS[den.version], B = Body(den.version), s = V.size, down = den.how === "lies" || den.how === "hangs";
  return { name: V.name, beast: den.version, level: den.level, weapon: "fists", x: den.x, y: den.y, h: -den.h, down: down ? den.how : null, roof: den.roof ?? 0, how: den.how, room: den.room, tough: B.hp, arms: B.arms, stop: B.stop(s, V), wide: B.wide(s), walk: V.walk, fast: Math.min(7, V.body.startsWith("spider") ? s*7.13 : V.run), aggro: B.sees && den.how === "roams" ? B.sees : SEES[den.how], stroll: den.how === "roams" ? 4.2 : 1.6 };
}
