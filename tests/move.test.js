import { test, expect } from "bun:test"; import { readFileSync } from "node:fs";
import { step, newMover, UNIT, unpackTurn, packTurn, packKeys, unpackKeys } from "../shared/move.js"; import { MAPS } from "../shared/maps.js"; import { push, floorAt, gz } from "../solids.js";

// the original, cut out of the approved page, with its keys and mouse replaced by plain values
const page = readFileSync(new URL("./approved/move.txt", import.meta.url), "utf8");      // frozen on purpose: this is how moving has to feel
const original = (S, K) => new Function("S", "K", "btn", "me", "push", "floorAt", page + "; return move;")(S, K, [true, false], {}, push, floorAt);   // left button held: the view keeps still

function sideBySide(rate, seconds, seed) {
  const rnd = () => (seed = seed*16807 % 2147483647)/2147483647, at = { x: -3, y: -6, z: gz(-3, -6), h: .35 };
  const A = { ...at, vx: 0, vy: 0, vz: 0, air: false, auto: false, walk: false, off: 0, speed: 0, back: false, body: 0 }, B = newMover(at), K = new Set(), move = original(A, K), seen = { air: 0, wall: 0, far: 0 }; let worst = 0, worstBody = 0;
  for (let i = 0; i < rate*seconds; i++) {
    if (i % Math.round(rate/4) === 0) { K.clear(); if (rnd() < .8) K.add("KeyW"); for (const k of ["KeyA", "KeyD", "KeyS", "Space"]) if (rnd() < .22) K.add(k); A.walk = rnd() < .1; A.turning = (rnd() - .5)*4; }
    const n = Math.min(1000, Math.round((.8 + rnd()*.4)/rate/UNIT)); A.h += A.turning*n*UNIT; const turn = packTurn(A.h); A.h = unpackTurn(turn);
    const c = { n, turn, f: (K.has("KeyW") ? 1 : 0) - (K.has("KeyS") ? 1 : 0), s: (K.has("KeyD") ? 1 : 0) - (K.has("KeyA") ? 1 : 0), jump: K.has("Space"), walk: A.walk };
    move(n*UNIT); step(B, unpackKeys(packKeys(c), { n, turn }), MAPS.island);
    worst = Math.max(worst, Math.abs(A.x - B.x), Math.abs(A.y - B.y), Math.abs(A.z - B.z), Math.abs(A.speed - B.speed)); worstBody = Math.max(worstBody, Math.abs(A.body - B.body));
    if (A.air !== B.air || A.back !== B.back) worst = 99; if (A.air) seen.air++; if (A.speed < 6 && A.speed > .1 && !A.walk) seen.wall++; seen.far = Math.max(seen.far, Math.hypot(A.x + 3, A.y + 6));
  }
  return { worst, worstBody, seen };
}
for (const rate of [20, 60, 144, 240]) test(`the shared step is the approved movement, at ${rate} pictures a second`, () => {
  for (const seed of [5, 77, 4242]) { const r = sideBySide(rate, 240, seed); expect(r.worst).toBe(0); expect(r.worstBody).toBe(0); expect(r.seen.air).toBeGreaterThan(rate*10); expect(r.seen.wall).toBeGreaterThan(rate); expect(r.seen.far).toBeGreaterThan(15); }
});
test("keys and headings survive being packed", () => {
  for (const f of [-1, 0, 1]) for (const s of [-1, 0, 1]) for (const jump of [false, true]) for (const walk of [false, true]) expect(unpackKeys(packKeys({ f, s, jump, walk }))).toEqual({ f, s, jump, walk });
  for (const h of [0, 1, -1, 7, -40, 3.14159]) expect(Math.abs(Math.sin(unpackTurn(packTurn(h)) - h))).toBeLessThan(1e-4);
});
test("a page without a server starts with proper values", async () => { const { Own } = await import("../net.js"), S = { x: 0, y: -6, z: 0, h: 0, body: 0 }, o = new Own(S); for (let i = 0; i < 50; i++) o.move({ n: o.length(1/60), turn: 0, f: 1, s: 1, jump: false, walk: false }); for (const v of Object.values(S)) expect(Number.isNaN(v)).toBe(false); expect(S.body).toBeCloseTo(Math.PI/4, 3); });
