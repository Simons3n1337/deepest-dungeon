// The breastworks of the galleries, laid in whole runs, so that no corner is missing, none runs through another and nobody can walk beyond the railing.
// Before, every open side of a cell had a railing of its own, six metres long: at an inner corner two of them did not meet, at an outer one they ran through each other.
// Now all open sides in one line are one run from corner to corner. Where two runs meet stands a post with a cap, between them bays of about three metres. Nothing here rolls dice.
// This file only works out where; build.js puts the pieces, carved in quarry/carved.py (railings) and painted in chains.js (fence).
const V = { n: [0, 1], e: [1, 0], s: [0, -1], w: [-1, 0] }, OPP = { n: "s", s: "n", e: "w", w: "e" }, C = 6;
export const IN = -.18, OUT = .24;      // where the line of a railing lies: inside the edge of the floor, or on the ledge outside it
const BAYS = [["raila", 3, 0], ["railc", 2.1, .07], ["raild", 1.4, .16], ["raile", .7, .30]];
/** rims = [{ r, c, d, lo, hi, plain, ledge }]: the open sides. lo, hi = where it begins and ends along the world's axis, measured from the middle of the cell (-3 .. 3; anything else = it ends at the head of a stair). plain = no iron, ledge = a ledge half a metre wide lies outside.
 *  post(x, y, k) = does a pillar stand on this corner of the grid, joined(c, n) = can one go from cell to cell, cell(i, j, k).
 *  Gives { bays: [{ r, k, x, y, a, piece, sx, iron }], posts: [{ r, k, x, y, a, piece }], runs: [{ r, k, x0, y0, x1, y1 }] } */
export function railings({ rims, post, joined, cell }) {
  const id = (r, k, d, line, p) => [r, k, d, line, p].join(), segs = rims.map(e => { const flat = e.d === "n" || e.d === "s", [vx, vy] = V[e.d]; return { ...e, flat, k: e.c.k, w: vx + vy, line: flat ? e.c.j*C + 3*vy : e.c.i*C + 3*vx, p0: (flat ? e.c.i : e.c.j)*C + e.lo, p1: (flat ? e.c.i : e.c.j)*C + e.hi, n0: e.lo === -3, n1: e.hi === 3 }; });
  const at0 = new Map(), at1 = new Map(); for (const s of segs) { if (s.n0) at0.set(id(s.r, s.k, s.d, s.line, s.p0), s); if (s.n1) at1.set(id(s.r, s.k, s.d, s.line, s.p1), s); }
  const pillar = (s, p) => post(s.flat ? p : s.line, s.flat ? s.line : p, s.k);
  // ---- all open sides in one line that touch and have the same edge
  segs.sort((a, b) => a.p0 - b.p0); const runs = [], used = new Set(); for (const s of segs) { if (used.has(s)) continue; const L = [s]; used.add(s); for (let e = s, n; e.n1 && !pillar(e, e.p1) && (n = at0.get(id(e.r, e.k, e.d, e.line, e.p1))) && !used.has(n) && n.ledge === s.ledge; e = n) { L.push(n); used.add(n); } const q = { r: s.r, k: s.k, d: s.d, flat: s.flat, w: s.w, line: s.line, ledge: s.ledge, L, p0: s.p0, p1: L.at(-1).p1, n0: s.n0, n1: L.at(-1).n1 }; for (const e of L) e.run = q; q.off = s.ledge ? OUT : IN; runs.push(q); }
  const posts = new Map(), xy = (q, p, off = q.off) => q.flat ? [p, q.line + q.w*off] : [q.line + q.w*off, p], stand = (q, x, y, piece, a = 0) => { const n = [Math.round(x*50), Math.round(y*50), q.k].join(); if (!posts.has(n)) posts.set(n, { r: q.r, k: q.k, x, y, a, piece }); };
  // ---- how a run ends. e = -1 where it begins, 1 where it ends
  const end = (q, e) => { const s = e < 0 ? q.L[0] : q.L.at(-1), p = e < 0 ? q.p0 : q.p1; if (!(e < 0 ? q.n0 : q.n1)) return p; if (pillar(s, p)) return p - e*.45; const way = q.flat ? (e > 0 ? "e" : "w") : (e > 0 ? "n" : "s"), [vx, vy] = V[way], [dx, dy] = V[q.d];
    // the side round the corner: of the same cell where the floor sticks out, of the cell across where it stands back
    const out = segs.find(o => o.c === s.c && o.d === way && (q.w > 0 ? o.n1 : o.n0)), back = segs.find(o => o.r === s.r && o.d === OPP[way] && o.c.i === s.c.i + vx + dx && o.c.j === s.c.j + vy + dy && o.k === s.k && (q.w > 0 ? o.n0 : o.n1)), n = out ?? back;
    if (n) { const m = p + e*(out ? 1 : -1)*n.run.off; stand(q, ...xy(q, m), "railp"); return m; }
    const next = (e < 0 ? at1 : at0).get(id(q.r, q.k, q.d, q.line, p)); if (next) { stand(q, ...xy(q, p, (IN + OUT)/2), "railq", q.flat ? 0 : Math.PI/2); return p; }      // the line steps aside
    if (joined(s.c, cell(s.c.i + vx, s.c.j + vy, s.k))) { stand(q, ...xy(q, p - e*.23), "railp"); return p - e*.23; }      // it ends in the open
    return p - e*.30; };      // a wall
  const bays = [], lines = []; for (const q of runs) { const a = end(q, -1), b = end(q, 1), L = b - a; if (L < .30) continue; lines.push({ r: q.r, k: q.k, d: q.d, a: xy(q, a), b: xy(q, b), ledge: q.ledge });
    let best = null, least = 9; for (const [piece, l, dear] of BAYS) for (let n = Math.max(1, Math.floor(L/l)); n <= Math.ceil(L/l); n++) { const miss = Math.abs(Math.log(L/n/l)) + dear; if (miss < least) { least = miss; best = [piece, l, n]; } } const [piece, l, n] = best, w = L/n;
    for (let i = 0; i < n; i++) { const m = a + (i + .5)*w, [x, y] = xy(q, m), s = q.L.find(e => m >= e.p0 && m <= e.p1) ?? q.L[0], no = Math.abs(Math.round(x*3 + y*5) + q.k), turn = no & 1; bays.push({ r: q.r, k: q.k, x, y, a: (q.flat ? 0 : Math.PI/2) + turn*Math.PI, piece: piece === "raila" && no & 2 ? "railb" : piece, sx: w/l, face: { n: 0, e: -Math.PI/2, s: Math.PI, w: Math.PI/2 }[s.d] /* the painted side of the iron looks at the floor behind it */, iron: s.plain || piece === "raile" ? 0 : w - .36 }); if (i) stand(q, ...xy(q, a + i*w), "railm", (no & 3)*Math.PI/2); } }
  return { bays, posts: [...posts.values()], lines }; }
