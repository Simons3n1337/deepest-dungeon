// The ground of the island and what stands on it, without a browser. The page and the server load the very same solids.js.
import { test, expect } from "bun:test"; import { readFileSync } from "node:fs"; import * as land from "../solids.js"; import { MAPS } from "../shared/maps.js"; import { step, newMover, packTurn, UNIT } from "../shared/move.js";
const { ISLE, SOLIDS, GABLES, gz, deep, steep, push } = land, M = MAPS.island, dice = (s = 1) => () => (s = s*16807 % 2147483647)/2147483647;
const inIt = (s, x, y, m = 0) => { if (s.r) return Math.hypot(x - s.x, y - s.y) < s.r + m; const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return Math.abs(dx*c + dy*n) < s.hx + m && Math.abs(dy*c - dx*n) < s.hy + m; };
// moves like a player does: heading, thousandths of a second for this step, keys
const go = (S, h, ms = 33, o = {}) => step(S, { n: Math.round(ms/1000/UNIT), turn: packTurn(h), f: 1, s: 0, jump: false, walk: false, ...o }, M);
const walk = (S, h, o) => { S.h = h; return go(S, h, 33, o); };

test("every solid thing the page shows is there without a browser too", () => {
  const seen = JSON.parse(readFileSync(new URL("./solids.json", import.meta.url), "utf8")), row = s => [s.x, s.y, s.r ?? s.hx, s.r ?? s.hy, s.a ?? 0, s.top, s.cam ?? 0, s.foot ?? 0, s.tall ? 1 : 0, s.plant ? 1 : 0], sort = L => L.map(row).sort((a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-4) return a[i] - b[i]; return 0; });
  expect(SOLIDS.length).toBe(seen.solids.length); expect(GABLES.length).toBe(seen.gables.length); const a = sort(SOLIDS), b = sort(seen.solids); let worst = 0; a.forEach((r, i) => r.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - b[i][k])); })); expect(worst).toBeLessThan(1e-6);
});

test("all roads can be run from end to end, both ways, without getting stuck", () => {
  const bad = []; for (const [name, way] of Object.entries(ISLE.roads)) for (const pts of [way, [...way].reverse()]) {
    const S = newMover({ x: pts[0][0], y: pts[0][1], z: gz(pts[0][0], pts[0][1]) }); let i = 1, t = 0, long = 0; for (let k = 1; k < pts.length; k++) long += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    while (i < pts.length && t < long/6.4*1.35 + 3) { const dx = pts[i][0] - S.x, dy = pts[i][1] - S.y; if (Math.hypot(dx, dy) < 2.2) { i++; continue; } walk(S, Math.atan2(dx, dy)); t += .033; } if (i < pts.length) bad.push(`${name}: stuck at ${S.x.toFixed(1)}, ${S.y.toFixed(1)} on the way to point ${i} of ${pts.length}`); }
  expect(bad).toEqual([]);
});
test("wherever you run and jump you stay out of deep water, out of solid things, on the ground and on the island", () => {
  const rnd = dice(7), bad = new Set(), { n, x0, y0 } = ISLE; let runs = 0;
  while (runs < 400) { const x = x0 + 5 + rnd()*(n - 10), y = y0 + 5 + rnd()*(n - 10); if (deep(x, y) > .8 || SOLIDS.some(s => inIt(s, x, y, .3))) continue; runs++; const S = newMover({ x, y, z: gz(x, y) }); let h = rnd()*6.28, turn = 0;
    for (let t = 0; t < 20; t += .04) { if (rnd() < .02) turn = (rnd() - .5)*4; h += turn*.04; S.h = h; const was = deep(S.x, S.y); go(S, h, 40, { jump: rnd() < .04, s: Math.floor(rnd()*3) - 1 }); const at = `${S.x.toFixed(1)}, ${S.y.toFixed(1)}`;
      if (![S.x, S.y, S.z].every(Number.isFinite)) { bad.add("lost at " + at); break; } const w = deep(S.x, S.y); if (w > 1.16 && w > was + 1e-6) bad.add("too deep at " + at); if (S.x < x0 || S.y < y0 || S.x > x0 + n || S.y > y0 + n) bad.add("off the island at " + at);
      if (!S.air && Math.abs(S.z - M.floorAt(S.x, S.y, S.z)) > .36) bad.add(`feet ${(S.z - M.floorAt(S.x, S.y, S.z)).toFixed(2)} m off the ground at ${at}`); } if (SOLIDS.some(s => s.tall && inIt(s, S.x, S.y, .15))) bad.add(`in something solid at ${S.x.toFixed(1)}, ${S.y.toFixed(1)}`); }
  expect([...bad]).toEqual([]);
});
test("a cliff and the sea stop you, also in a jump: nobody ever stands on a slope steeper than 50 degrees", () => {
  const rnd = dice(11), { n, x0, y0 } = ISLE, stood = []; let cliffs = 0, seas = 0, jumps = 0;
  for (let i = 0; i < 90000 && (cliffs < 80 || seas < 60); i++) { const x = x0 + 8 + rnd()*(n - 16), y = y0 + 8 + rnd()*(n - 16), h = Math.atan2(gz(x + .5, y) - gz(x - .5, y), gz(x, y + .5) - gz(x, y - .5)), u = Math.sin(h), v = Math.cos(h); if (deep(x, y) > .2 || steep(x, y) || SOLIDS.some(s => inIt(s, x, y, 1))) continue;
    const d0 = [1, 2, 3, 4, 5, 6, 7, 8].find(d => steep(x + u*d, y + v*d)), cliff = d0 && [1, 2].every(d => steep(x + u*(d0 + d), y + v*(d0 + d))), sea = [4, 7, 10, 14].some(d => deep(x - u*d, y - v*d) > 1.6); if (cliff ? cliffs >= 80 : sea ? seas >= 60 : true) continue; if (cliff) cliffs++; else seas++;
    const S = newMover({ x, y, z: gz(x, y) }), a = (cliff ? h : h + Math.PI) + (rnd() - .5)*1.6; let long = 0; for (let t = 0; t < 5; t += .033) { S.h = a; const was = S.air; go(S, a, 33, { jump: Math.floor(t*10) % 9 === 0 }); if (S.air && !was) jumps++; long = !S.air && steep(S.x, S.y) ? long + 1 : 0; if (long > 3) stood.push(`${S.x.toFixed(1)}, ${S.y.toFixed(1)}`); if (deep(S.x, S.y) > 1.16) throw Error(`in deep water at ${S.x.toFixed(1)}, ${S.y.toFixed(1)}`); } }
  expect(cliffs).toBeGreaterThan(40); expect(seas).toBeGreaterThan(40); expect(jumps).toBeGreaterThan(300); expect(stood.length).toBeLessThan(5);
});
// The island as a net of spots 1 m apart. ways: from which spot to which one can go on foot (a step up a slope, down anything)
const net = (() => { const { n, x0, y0 } = ISLE, N = n - 8, X = i => x0 + 4 + i % N, Y = i => y0 + 4 + Math.floor(i/N), ok = new Uint8Array(N*N); for (let i = 0; i < N*N; i++) { const x = X(i), y = Y(i), p = { x, y }; if (deep(x, y) > 1.1 || steep(x, y)) continue; push(p, gz(x, y), .28); ok[i] = Math.hypot(p.x - x, p.y - y) < .02 ? 1 : 0; }
  const near = i => { const a = i % N, o = []; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + u + v*N; if (a + u < 0 || a + u >= N || j < 0 || j >= N*N || !ok[j]) continue; const mx = (X(i) + X(j))/2, my = (Y(i) + Y(j))/2, p = { x: mx, y: my }; push(p, gz(mx, my), .28); if (Math.hypot(p.x - mx, p.y - my) < .3 && (!steep(mx, my) || gz(X(j), Y(j)) < gz(X(i), Y(i)))) o.push(j); } return o; };
  const at = (x, y) => Math.round(x - x0 - 4) + Math.round(y - y0 - 4)*N, flood = (from, back) => { const seen = new Uint8Array(N*N), list = [from]; seen[from] = 1; for (let k = 0; k < list.length; k++) for (const j of back ? back[list[k]] ?? [] : near(list[k])) if (!seen[j]) { seen[j] = 1; list.push(j); } return { seen, list }; };
  return { N, X, Y, ok, near, at, flood }; })();
test("every camp, the village, the graveyard and the door on the hill can be reached on foot, and there is always a way back", () => {
  const from = net.at(-2, -5); expect(net.ok[from]).toBe(1); const out = net.flood(from), by = (x, y, r = 4) => { for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) if (out.seen[net.at(x + u, y + v)]) return true; return false; };
  const goals = { ...Object.fromEntries(ISLE.camps.map(([x, y], i) => ["camp " + (i + 1), [x, y]])), village: ISLE.village, graveyard: ISLE.graves, door: [ISLE.arch[0], ISLE.arch[1] + 14], mill: [58, 197], fisher: [166, 192], ...Object.fromEntries(MAPS.island.havens.map((h, i) => ["haven " + i, [h.x, h.y]])) }; expect(Object.entries(goals).filter(([, [x, y]]) => !by(x, y)).map(([k]) => k)).toEqual([]);
  const back = {}; for (const i of out.list) for (const j of net.near(i)) (back[j] ??= []).push(i); const home = net.flood(from, back), lost = out.list.filter(i => !home.seen[i]); expect(lost.slice(0, 12).map(i => `${net.X(i)}, ${net.Y(i)}`)).toEqual([]); console.log(`      ${out.list.length} of ${net.N*net.N} square metres can be walked on`);
});
