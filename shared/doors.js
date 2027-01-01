// Where one place leads into another. The server lets nobody through who does not stand there.
// out: where one stands after coming back up, h = looking away from it
const deg = -12, C = Math.cos(deg*Math.PI/180), N = Math.sin(deg*Math.PI/180), X = .2, Y = 20;
/** the gate of the Old Crypts, straight ahead of where everybody begins. x, y: the middle of its door; u runs along its front, v into the house (shape: shared/gate.js) */
export const GATE = { x: X, y: Y, deg }, out = (u, v) => [X + u*C - v*N, Y + u*N + v*C], into = (x, y) => [(x - X)*C + (y - Y)*N, (y - Y)*C - (x - X)*N];
const spot = (u, v) => { const [x, y] = out(u, v); return { x, y }; };
// at: the first step down; way: one goes down by walking over it, this far to both sides of the middle, from so far in (the server takes it from a step earlier: the page is always a little ahead)
/** where everybody begins: on the road, looking at the gate */
export const BEGIN = { x: -8, y: -7, h: Math.atan2(X + 8, Y + 7) };
export const DOORS = { crypt: { kind: "crypt", name: "The Old Crypts", at: spot(0, .9), way: 1.32, from: .55, out: { ...spot(0, -4.4), h: Math.atan2(N, -C) }, level: [1, 10], deep: 10 } };
// What lies under what: the crypts, and under them the cellars. Everybody counts the floors from the gate (depth 6 = the first floor of the cellars); each place counts its own from 1
export const UNDER = [{ place: "crypt", floors: 5, name: "The Old Crypts", rest: "Lay the crypt to rest" }, { place: "cellar", floors: 5, name: "The Old Cellars", rest: "Clear out the cellars" }];
/** where one may begin: the first floor of every place, counted from the gate. All but the top one only once somebody has been there (server/world.js starts) */
export const STARTS = UNDER.map((u, i) => 1 + UNDER.slice(0, i).reduce((n, q) => n + q.floors, 0));
/** the nth floor below the gate -> { place, floor }, null if there is none */
export const below = n => { for (const u of UNDER) { if (n <= u.floors) return n > 0 ? { place: u.place, floor: n } : null; n -= u.floors; } return null; };
/** { place, floor } -> how many floors below the gate */
export const depth = ({ place, floor }) => { let n = floor; for (const u of UNDER) { if (u.place === place) return n; n += u.floors; } return floor; };
export const byDoor = (d, S, early = 0) => { const [u, v] = into(S.x, S.y); return Math.abs(u) < d.way + early && v > d.from - early && v < 3; };
const DEPTH = 3*.56;      // so far down (or up) the stairs one is on the way to the next floor; the rest of them lies in the dark (crypt/early/stairs.js)
/** how somebody stands to a staircase: 0 = not at it, 1 = before it, 2 = gone far enough. d: D.down or D.up of a floor */
export const byStairs = (d, S) => { if (!d?.stairs) return 0; const dx = S.x - d.x, dy = S.y - d.y, u = dx*d.nx + dy*d.ny; if (Math.abs(dy*d.nx - dx*d.ny) > 3.4 || u < -3.2 || u > 12) return 0; return u > 0 && (S.z - d.z)*d.stairs > DEPTH ? 2 : 1; };
/** the ladder one came down by. up = D.up of a floor */
export const byLadder = (up, S) => !!up && !up.stairs && Math.hypot(S.x - up.x, S.y - up.y) < 3 && Math.abs(S.z - up.z) < 1.2;
