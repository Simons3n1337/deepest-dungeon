// What the review of the first public version found, each played through in the real rules
import { test, expect } from "bun:test"; import { rig } from "./rig.js"; import { Sim, told } from "./sim.js"; import { NODES } from "../growth.js"; import { Den } from "../server/den.js"; import { Crypts, GONE } from "../server/crypts.js"; import { NetFight } from "../netfight.js"; import { readFileSync } from "node:fs";
const lit = give => Object.values(NODES).filter(n => n.kind === "small" && !n.bead && n.give?.[give]).map(n => n.id);
/** seconds from one plain blow to the next, the middle one of a minute's fight */
const beat = (L, each = () => {}) => { const W = rig(L), F = W.F, u = W.p, f = F.foes[0], T = []; f.might = 0; F.attack(u, true); for (let i = 0; i < 1200; i++) { u.hp = u.max; f.x = 0; f.y = 1.5; each(u); for (const e of F.step(.05)) if (e.type === "swing" && e.by === u) T.push(i*.05); } const g = T.slice(1).map((v, i) => v - T[i]).sort((a, b) => a - b); return g.reduce((a, b) => a + b, 0)/g.length; };

test("what makes blows faster or slower does so in a real fight", () => {
  const plain = beat([]); expect(plain).toBeCloseTo(2.2, 1); const all = lit("pace"); expect(all.length).toBeGreaterThan(5);
  expect(beat(all)/plain).toBeCloseTo(rig(all).f.pace(), 1); expect(beat(["rush"], u => { u.rush = 5; })/plain).toBeCloseTo(1/1.4, 1); expect(beat(["v_weight"])/plain).toBeCloseTo(1.5, 1); expect(beat(["v_short"])/plain).toBeCloseTo(.75, 1);
});
test("no speed makes a blow begin before the last one is over", () => { const W = rig([...lit("pace"), "rush", "v_short"]), F = W.F, u = W.p; F.foes[0].might = 0; F.attack(u, true); let last = -9, least = 9; for (let i = 0; i < 1200; i++) { u.hp = u.max; u.rush = 5; u.own.thirst = 5; u.own.row = 5; F.foes[0].x = 0; F.foes[0].y = 1.5; for (const e of F.step(.05)) if (e.type === "swing" && e.by === u) { least = Math.min(least, i*.05 - last); last = i*.05; } } expect(least).toBeGreaterThan(.6); });
test("the blow that kills you is not thrown back, and the dead are on nobody's list", () => {
  const W = rig([...lit("thorn"), "rivet"], { friends: [[1, 1]] }), F = W.F, u = W.p, f = F.foes[0]; f.hate.set(W.friends[0], 5); const hp = f.hp; F.struck(u, f, "hit", 5); expect(f.hp).toBeLessThanOrEqual(hp); u.hp = 1; const h1 = f.hp; F.struck(u, f, "hit", 500);
  expect(u.hp).toBe(0); expect(f.hp).toBe(h1); expect(f.hate.has(u)).toBe(false); F.felt(u, f, 9); expect(f.hate.has(u)).toBe(false); F.revive(u); expect(F.engaged(u)).toBe(false); expect(f.state).toBe("fight");
});
test("the vow of silence counts in the crypts as it does on the island", () => {
  const at = noticed => { let near = 0; for (let y = 12; y > .5 && !near; y -= .1) { const f = { beast: "sleeper", state: "home", aggro: 8, level: 5, x: 0, y: 0, z: 0, hp: 9, how: "stands", wait: 9 }, p = { x: 0, y, z: 0, hp: 9, level: 5, st: { noticed } }, d = Object.assign(Object.create(Den.prototype), { players: [p], foes: [f], clear: () => true, rnd: () => .5, map: {}, wake: () => { near = y; } }); d.think(f, .05); } return near; };
  expect(at(1)).toBeCloseTo(8, 0); expect(at(.5)).toBeCloseTo(4, 0);
});

// ---- the page and the server together
/** a player with the page's own fight, which hears once more where they are, because it is only listening now */
const watch = () => { const s = new Sim(), a = s.join({ name: "Ann" }), G = new NetFight(a.net), again = a.heard.filter(x => typeof x === "string" && JSON.parse(x).type === "place").at(-1); a.ws.onmessage({ data: again }); return { s, a, G, F: a.p.place.fight, u: a.p.unit }; };
test("after dying and getting up you can go for the same enemy again", () => {
  const { s, a, G, F, u } = watch(), f = F.foes.find(f => f.hp > 0 && !f.patrol), step = c => { G.step(1/60); }, go = () => { a.net.say({ type: "cheat", at: [f.x, f.y - 1.5, 0] }); s.run(.3, step); a.h = Math.atan2(f.x - u.x, f.y - u.y); }; f.hp = f.max = 1e6; go();
  const mine = G.units.get(f.id); expect(mine).toBeTruthy(); G.target(G.me, mine); G.attack(G.me, true); s.run(.3, step); expect(u.target).toBe(f); expect(u.attacking).toBe(true);
  u.hp = 1; s.run(15, step); expect(u.hp).toBe(0); G.revive(); s.run(.5, step); expect(u.hp).toBeGreaterThan(0); expect(G.me.target).toBe(null); expect(u.target).toBe(null);
  u.hp = u.max = 1e6; go(); G.target(G.me, mine); G.attack(G.me, true); s.run(.3, step); expect(u.target).toBe(f); expect(u.attacking).toBe(true);
  F.target(u, null); u.attacking = false; s.run(.3, step); expect(G.me.target).toBe(mine); G.attack(G.me, true); s.run(.3, step); expect(u.target).toBe(f); expect(u.attacking).toBe(true);      // whatever makes the server forget it: the page says it again
});
test("whoever lies or hangs gets up on the page when they notice you", () => {
  const { G } = watch(); for (const [id, how] of [[60001, "lies"], [60002, "hangs"]]) { G.meet({ id, team: "foe", name: "x", hp: 9, max: 9, x: 0, y: 0, h: 0, down: how }); const u = G.units.get(id), out = []; G.happen({ type: "notice", who: id, from: how }, out); expect(out).toEqual([{ type: "notice", who: u, from: how }]); expect(u.down).toBe(null); }
  const out = []; G.happen({ type: "notice", who: 60001, from: 59 }, out); expect(out).toEqual([]);      // a number that is nobody: somebody who has just left
});

// ---- the queue for new crypts
const pretend = () => { const C = new Crypts(), sent = []; Object.defineProperty(C, "worker", { get: () => ({ postMessage: m => sent.push(m) }) }); C.w = { terminate() { C.ended = (C.ended ?? 0) + 1; } }; const seeds = () => sent.map(m => m.ask.seed); return { C, sent, seeds }; }, fail = p => p.then(() => "ok", e => e.message);
test("floors somebody waits for come before those built ahead, and what nobody wants is left out", async () => {
  const { C, sent, seeds } = pretend(), at = seed => ({ place: "crypt", floor: 1, seed }); let here = true; const first = C.build(at(1)), ahead = C.build(at(2), { spare: true }), left = C.build(at(3), { still: () => here }), last = C.build(at(4)); expect(seeds()).toEqual([1]); here = false;
  C.done({ no: sent[0].no, error: "no" }); expect(await fail(first)).toBe("no"); expect(await fail(left)).toBe(GONE); expect(seeds()).toEqual([1, 4]); const later = C.build(at(5), { spare: true }); later.job.spare = false; C.done({ no: sent[1].no, error: "no" }); expect(await fail(last)).toBe("no"); expect(seeds()).toEqual([1, 4, 5]); C.done({ no: sent[2].no, error: "no" }); await fail(later); expect(seeds()).toEqual([1, 4, 5, 2]); C.close(); fail(ahead);
});
test("three floors are ready beforehand, and whoever takes one that is still in the line moves it up", async () => { const { C, sent, seeds } = pretend(); let n = 0; C.dice = () => ++n; C.warm("crypt", 1); C.warm("crypt", 1); expect(C.line.length + sent.length).toBe(3); expect(seeds()).toEqual([1]); const other = C.build({ place: "crypt", floor: 2, seed: 50 }, { spare: true }); fail(other); const [a, b] = [C.take("crypt", 1), C.take("crypt", 1)]; for (const q of [a, b]) fail(q); C.done({ no: sent[0].no, error: "x" }); expect(seeds()).toEqual([1, 2]); expect(C.spares("crypt", 1).length).toBe(3); C.close(); });
test("a floor that can't be used is said to whoever asked, and the next one is built", async () => { const { C, sent } = pretend(), a = C.build({ seed: 1 }), b = C.build({ seed: 2 }); C.done({ no: sent[0].no, made: { D: null } }); expect(await fail(a)).not.toBe("ok"); expect(sent.length).toBe(2); C.broken(new Error("dead")); expect(await fail(b)).toBe("dead"); expect(C.ended).toBe(1); C.close(); });
test("time only counts from when a floor is begun", async () => { const { C, sent } = pretend(); C.late = 60; const a = C.build({ seed: 1 }), b = C.build({ seed: 2 }); expect(await fail(a)).toBe("the floor took too long"); expect(sent.length).toBe(2); C.done({ no: sent[1].no, error: "asked in time" }); expect(await fail(b)).toBe("asked in time"); C.close(); });

test("the big map has a heading, and the pages for looking lead to the game", () => { expect(readFileSync(new URL("../crypt/play.js", import.meta.url), "utf8")).toMatch(/fillAtlas\(\{[^`]*`[^`]*`, floor: `/); for (const f of ["camera.html", "footing.html", "transitions.html", "views/comparison.js"]) expect(readFileSync(new URL("../" + f, import.meta.url), "utf8")).not.toMatch(/port=\d/); });
test("between two lanterns the shadows stay with one of them", async () => {
  const { shadowed } = await import("../town.js"), A = { kind: "lantern", d: 6 }, B = { kind: "lantern", d: 5.5 }, fire = { kind: "fire", d: 1 };
  for (const lamps of [[A, B, fire], [B, fire, A]]) { let hung = shadowed(lamps, null); expect(hung).toBe(B); for (let i = 0; i < 20; i++) { const next = shadowed(lamps, hung); expect(next).toBe(hung); hung = next; } expect(shadowed(lamps, A)).toBe(A); }
  B.d = 3.9; expect(shadowed([A, B], A)).toBe(B);      // but 2 m nearer wins
});
