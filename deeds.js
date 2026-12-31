// deeds.js   what one sees and hears of abilities in the world: what the figure does, what flies, burns, bleeds and holds. For everybody, not only for you. The rules (combat.js, powers.js) decide when something hits; CAST there and the times here are the same.
//   const D = deeds({...});  D.use(v, e)  somebody begins one    D.landed(v, e)  it hit    D.step(dt, views)  what goes on burning. v = an entry of view in game.js: { unit, person, z }
import { SKILLS, SPECIALS } from "./growth.js"; import { effects } from "./ui/fx.js"; import { groundRing, floorLight } from "./ui/ring.js";
const R = Math.random, HOT = [2.2, 2.2, 2.2], GOLD = [1.5, .92, .26], DUST = [.105, .108, .125], WHITE = [1.8, 2.0, 2.7], SPECIAL = Object.fromEntries(Object.values(SPECIALS).map(s => [s.id, s]));
export function deeds({ scene, cam, F, S, snd, floorAt, later, of, flash, H }) {
  const FX = effects(scene, cam, floorAt), mine = v => v.unit === F.me, at = v => mine(v) ? S : { x: v.unit.x, y: v.unit.y, z: v.z, h: v.unit.h }, tall = v => v.person.tall ?? 1.8, wide = v => v.person.wide ?? .34;
  const hand = v => { const p = at(v), sn = Math.sin(p.h), cs = Math.cos(p.h); return [p.x + sn*.6 + cs*.28, p.y + cs*.6 - sn*.28, p.z + 1.32]; }, heart = v => { const p = at(v); return [p.x, p.y, p.z + (v.person.mid ?? 1.05)]; }, play = (v, name, gain = 1, pitch = 1) => snd.play(name, mine(v) ? null : at(v), gain, pitch), hot = v => mine(v) && F.me.learned?.has("white") ? WHITE : HOT;
  const light = (x, y, z, k, slow = 1.5) => { if (flash.k < k) Object.assign(flash, { x, y, z, k, slow }); };          // the one lamp that belongs to what happens: it lights the ground and the trees around
  // ---- rings that run over the ground. As many as are needed at once
  const rings = [], ripple = (tint, r, p) => { let q = rings.find(q => !q.of); if (!q) rings.push(q = { ring: groundRing(scene, floorAt, [.80, .93, 1.03]) }); q.ring.set(...tint); q.of = { t: 0, r, x: p.x, y: p.y, z: p.z }; };
  /** something is thrown at somebody; then() when it is there */
  function toss(what, v, to, then, from = hand(v)) {
    if (what === "knife") return FX.fly("knife", from, () => heart(to), 26, then, { size: .62, spin: -26, tint: [1.5, 1.5, 1.5], every: .24, trail: (x, y, z, t) => FX.add("glow", x, y, z, { t, s: .16, life: .16, tint: [.20, .23, .28] }) }); const c = hot(v);
    FX.fly("glow", from, () => heart(to), 19, () => { const p = heart(to); FX.puff("flame", ...p, { n: 9, r: .3, up: .5, out: 1.5, size: .55, life: .42, tint: c, drag: 3 }); FX.add("glow", ...p, { s: 2.0, life: .3, tint: [1.5, .55, .12] }); light(p[0], p[1], p[2], .34, 1.6); snd.play("burn", at(to), .9); then?.(); }, { size: .75, tint: [2.2, .9, .22], every: .11, trail: (x, y, z, t) => { FX.add("glow", x, y, z, { t, s: .52, grow: -2.6, life: .26, tint: c.map((q, i) => q*[.62, .22, .05][i]*(c[2] > c[0] ? [.5, 1.6, 6][i] : 1)) }); if (R() < .30) FX.add("flame", x + (R() - .5)*.16, y + (R() - .5)*.16, z + (R() - .5)*.16, { t, s: .26 + R()*.16, life: .26, vz: .5, tint: c }); if (R() < .12) FX.add("glint", x, y, z, { t, s: .10, life: .5, vx: R() - .5, vy: R() - .5, vz: R(), fall: 4, tint: [2.6, 1.1, .3] }); } });
  }
  const motes = (v, n, tint, r = .55) => { const p = at(v); FX.puff("glint", p.x, p.y, p.z + .15, { n, r, ring: true, up: 1.5, out: .05, size: .20, life: 1.0, tint, wait: .35, drag: .8 }); FX.add("glow", p.x, p.y, p.z + 1, { s: 2.1, life: .6, tint: tint.map(q => q*.09) }); };
  const DO = {
    rush(v) { v.person.play("call_go"); play(v, "blood"); later(.22, () => ripple([.42, .015, .01], 2.6, at(v))); },
    harvest(v, e, s, views) { v.person.play("call_go"); later(.25, () => { play(v, "blood"); play(v, "heavy", .5); ripple([.52, .02, .015], s.reach, at(v)); const p = at(v); for (const o of views()) { const u = o.unit; if (u.team === "foe" && u.bleed > 0 && Math.hypot(u.x - p.x, u.y - p.y) < s.reach + .4) for (let i = 0; i < 7; i++) FX.fly("drop", [u.x + (R() - .5)*.5, u.y + (R() - .5)*.5, o.z + tall(o)*(.3 + R()*.5)], () => heart(v), 7 + R()*6, null, { size: .15, arc: .3 + R()*.5 }); } }); },
    cinder(v, e) { v.person.play("cast_go"); later(.26, () => { play(v, "flare", .55, 1.25); toss("cinder", v, of(e.to) ?? v); }); },
    blaze(v, e, s) { v.person.play("call_go"); later(.24, () => { const p = at(v), c = hot(v); play(v, "burn"); play(v, "flare", .6); light(p.x, p.y, p.z + 1.2, .8, 1); ripple([.62, .20, .03], s.reach, p); for (let i = 1; i <= 5; i++) FX.puff("flame", p.x, p.y, p.z, { n: 5 + 6*i, r: s.reach*i/5, ring: true, floor: .36, size: .80 + .10*i, up: .7, out: .5, life: .50 + .05*i, wait: .6*(1 - Math.sqrt(1 - i/5.4)), tint: c }); }); },
    star(v, e, s) { v.person.play("call_go"); play(v, "flare", .5, .7); const to = of(e.to); if (!to) return; let p = { ...at(to) }; const mark = FX.lay("coal", p.x, p.y, p.z + .03, 2.4, { tint: [1.4, .8, .5], see: .55 });
      later(.45, () => FX.fly("rock", [p.x + 2.6, p.y - 1.8, p.z + 9.5], () => { if (!to.unit.gone && of(to.unit)) p = { ...at(to) }; mark.q.x = p.x; mark.q.y = p.y; return [p.x, p.y, p.z + .3]; }, 14, () => { mark.off(.1); const { x, y, z } = p; snd.play("burn", p); snd.play("hit_mace", p, 1, .42); snd.play("heavy", p, .7, .5); light(x, y, z + 1.4, 1, .9); ripple([.66, .22, .03], s.reach, p); FX.add("glow", x, y, z + 1.2, { s: 8.5, life: .40, tint: [.85, .34, .08] }); FX.add("glow", x, y, z + .8, { s: 3.2, life: .22, tint: [1.6, 1.0, .45] }); FX.puff("flame", x, y, z, { n: 34, r: s.reach*.85, floor: .35, size: .95, up: .8, out: .8, life: .7, wait: .16, tint: hot(v) }); FX.puff("chip", x, y, z + .3, { n: 16, r: .4, up: 4.5, out: 3.4, size: .14, life: 1.1, fall: 10, spin: 12, tint: [.35, .22, .14] }); FX.puff("dust", x, y, z + .3, { n: 8, r: 1.6, up: .9, out: 1.6, size: 1.8, grow: .5, life: 1.1, tint: DUST }); }, { size: 1.5, spin: 5, tint: [1.6, 1.6, 1.6], every: .20, trail: (x, y, z, t) => FX.add("flame", x + (R() - .5)*.3, y + (R() - .5)*.3, z + .3, { t, s: 1.1 + R()*.5, life: .34, tint: HOT }) })); },
    mend(v, e) { v.person.play("call_go"); play(v, "mend", .8); later(.24, () => motes(of(e.to) ?? v, 20, GOLD)); },
    ward(v, e) { v.person.play("call_go"); play(v, "ward", .8); later(.24, () => motes(of(e.to) ?? v, 8, [.55, .75, 1.3])); },
    dawn(v, e, s) { v.person.play("call_go"); play(v, "flare"); play(v, "level", .5); later(.24, () => { const p = at(v); if (mine(v)) H.day(); light(p.x, p.y, p.z + 2.2, .62, .9); ripple([.44, .25, .05], s.reach, p); motes(v, 20, GOLD); }); },
    knife(v, e) { const one = () => { const to = of(e.to); if (!to) return; play(v, "swing_sword", .8, 1.35); toss("knife", v, to, () => snd.play("hit_sword", at(to), .9, 1.15)); }; v.person.play("cast_go"); later(.24, one); if (e.twice) later(.46, one); },
    snare(v) { v.person.play("cast_go"); later(.3, () => play(v, "draw", .8, .8)); },
    quarry(v, e) { v.person.ready(true); v.person.play("stab"); play(v, "quarry", .8); const to = of(e.to); if (to) ripple([.10, .36, .04], 2.2, at(to)); },
    brace(v) { play(v, "brace"); if (!v.person.act && !v.unit.shield) v.person.play("parry"); if (mine(v) && F.me.learned.has("call")) ripple([.05, .13, .42], 10, at(v)); },
    stand(v) { play(v, "brace"); play(v, "heavy", .6); ripple([.10, .20, .46], 3.4, at(v)); },
    quake(v, e, s) { v.person.ready(true); v.person.play("slash"); play(v, `swing_${v.unit.weapon}`); later(.32, () => { const p = at(v); play(v, "hit_mace", 1, .5); play(v, "heavy", .8, .6); ripple([.34, .22, .46], s.reach, p); FX.puff("dust", p.x, p.y, p.z + .1, { n: 22, r: s.reach*.9, floor: .25, size: 1.1, grow: .5, up: .8, out: .4, life: .9, wait: .3, tint: DUST }); FX.puff("chip", p.x, p.y, p.z + .1, { n: 18, r: s.reach*.8, floor: .1, up: 3, out: .5, size: .11, life: .9, fall: 9, spin: 12, wait: .3, tint: [.30, .26, .24] }); }); },
    parry(v) { v.person.play(null); v.person.play("parry"); later(.05, () => play(v, "swing_fists", .7)); },
  }, special = (v, s) => { v.person.ready(true); v.person.play("slash"); play(v, `swing_${v.unit.weapon}`); later(.32, () => { const p = at(v); play(v, s.id); ripple(s.tint, s.reach, p); if (s.id === "toll") light(p.x, p.y, p.z + 1.3, .7, 1.1); if (mine(v)) H.burst(); }); };
  // what one sees and hears when a blow with something more to it lands
  const SEEN = {
    vein: v => { snd.play("bleed", at(v), .6); FX.puff("drop", ...heart(v), { n: 9, r: .12, up: 1.7, out: 1.6, size: .10, life: .8, fall: 9, turn: 0 }); },
    crack: v => { snd.play("heavy", at(v), .5, .8); FX.puff("chip", ...heart(v), { n: 9, r: .15, up: 2.2, out: 2.0, size: .10, life: .9, fall: 9, spin: 12, tint: [.5, .42, .6] }); FX.add("slash", ...heart(v), { s: 1.5, life: .22, tint: [1.2, .8, 1.6], a: .5 }); },
    ram: v => { const p = at(v); snd.play("hit_mace", p, .8, .7); FX.puff("dust", p.x, p.y, p.z + .2, { n: 5, r: .35, size: .7, up: .4, out: .9, life: .6, tint: DUST }); },
    last: v => { snd.play("heavy", at(v)); FX.add("slash", ...heart(v), { s: 2.1, life: .28, tint: [2.0, .5, .4], a: 1.2 }); FX.puff("drop", ...heart(v), { n: 14, r: .15, up: 2.2, out: 2.2, size: .11, life: .8, fall: 9, turn: 0 }); },
  };
  // ---- what goes on
  const lights = [], snares = new Map(), shells = new Map(), hunt = groundRing(scene, floorAt, [.98, 1.10, 1.24]); hunt.set(.10, .42, .05); let e_ = 0;
  function step(dt, views, near) {
    let prey = null; const fires = [], laid = new Set(), under = new Set(); e_ += dt; let beats = 0; while (e_ > .1) { e_ -= .1; beats++; } beats = Math.min(beats, 3);          // so many tenths of a second have gone by: what burns throws the same number of flames, however many pictures a second there are
    for (const v of views) { const u = v.unit; if (u.gone || v.far) continue; const p = at(v), d = near(v);
      if (u.trap) { laid.add(u); if (snares.get(u)?.at !== u.trap) { snares.get(u)?.q.off(.05); const [x, y, z] = u.trap.split(",").map(Number); snares.set(u, { at: u.trap, q: FX.lay("snare", x, y, z + .03, 1.15, { a: p.h }) }); } }
      if (u.coals) for (const c of u.coals.split(";")) if (c) fires.push(c);
      if (u.shell > 0 && u.hp > 0 && (!mine(v) || v.person.visible)) { under.add(u); let b = shells.get(u); if (!b) shells.set(u, b = { q: FX.add("shell", p.x, p.y, p.z + 1, { s: 2.35, life: 1e9, tint: [.42, .62, 1.1] }), was: u.shell, hit: 0, t: 0 }); b.t += dt; b.q.x = p.x; b.q.y = p.y; b.q.z = p.z + 1; b.hit = Math.max(0, b.hit - dt*3, u.shell < b.was - .5 ? 1 : 0); b.was = u.shell; b.q.see = .34 + .05*Math.sin(b.t*2.4) + .6*b.hit; }
      if (u.hp <= 0 || d > 40 || (!v.seen && !mine(v))) continue; if (u.marked > 0 && (!prey || u === F.me.target)) prey = v; const w = wide(v), h = tall(v);
      for (let i = 0; i < beats; i++) {
        if (u.burn > 0) FX.add("flame", p.x + (R() - .5)*w*2, p.y + (R() - .5)*w*2, p.z + h*(.18 + R()*.55), { s: .30 + h*.10 + R()*.12, life: .45, vz: .7, tint: HOT });
        if (u.bleed > 0 && R() < .45) FX.add("drop", p.x + (R() - .5)*w, p.y + (R() - .5)*w, p.z + h*(.3 + R()*.3), { s: .085, life: .8, fall: 8, a: 0 });
        if (u.daze > 0) { v.spin = (v.spin ?? 0) + .7; FX.add("glint", p.x + Math.cos(v.spin)*.32, p.y + Math.sin(v.spin)*.32, p.z + h + .10, { s: .20, life: .42, tint: [1.7, 1.45, .8], a: 0 }); }
        if (u.rush > 0) FX.puff("glint", p.x, p.y, p.z + .3, { n: 2, r: .42, ring: true, up: 1.5, out: .05, size: .13, life: .75, tint: [1.5, .10, .06], drag: .6 });
        if (u.stand > 0 && R() < .5) FX.puff("glint", p.x, p.y, p.z + .2, { n: 1, r: .5, ring: true, up: 1.2, out: .02, size: .16, life: .8, tint: [.5, .8, 1.6] });
      } }
    for (const [u, q] of snares) if (!laid.has(u)) { q.q.off(.05); snares.delete(u); } for (const [u, b] of shells) if (!under.has(u)) { b.q.life = 0; shells.delete(u); }
    for (const c of fires) if (!lights.some(l => l.at === c)) { let l = lights.find(l => !l.at && l.gone > 1); if (!l) lights.push(l = { light: floorLight(scene, floorAt) }); const [x, y, z] = c.split(",").map(Number); Object.assign(l, { at: c, x, y, z, gone: 0, e: 0 }); l.light.put(x, y, z, SKILLS.star.reach); }
    for (const l of lights) { if (l.at && !fires.includes(l.at)) { l.at = null; l.gone = 0; } if (!l.at) l.gone += dt; else { l.e += dt*26; while (l.e > 1) { l.e--; const a = R()*6.283, r = SKILLS.star.reach*.92*Math.sqrt(R()), x = l.x + Math.cos(a)*r, y = l.y + Math.sin(a)*r; FX.add("flame", x, y, floorAt(x, y, l.z + .4) + .26, { s: .5 + R()*.4, life: .7, vz: .25, tint: HOT }); } } l.light.step(dt, l.at ? 1 : 0, .36);          // the island's picture is brighter than a dungeon's
      }
    if (prey) { const p = at(prey); hunt.at(p.x, p.y, p.z, Math.max(.62, wide(prey) + .34), 1); } else hunt.off(); hunt.step(dt);
    for (const q of rings) { const o = q.of; if (o) { const f = (o.t += dt)/.6; if (f < 1) q.ring.at(o.x, o.y, o.z, .7 + (o.r - .7)*(1 - (1 - f)**2), .75*(1 - f*f)); else { q.ring.off(); q.of = null; } } q.ring.step(dt); } FX.step(dt);
  }
  return { FX, ripple, motes, toss, step, get snares() { return snares.size; }, get shells() { return shells.size; }, get fires() { return lights.filter(l => l.at).length; },
    use(v, e, views) { if (SPECIAL[e.skill]) return special(v, SPECIAL[e.skill]); if (!["parry", "brace", "stand", "quarry"].includes(e.skill)) v.person.ready(true); DO[e.skill]?.(v, e, SKILLS[e.skill], views); }, landed(v, skill) { SEEN[skill]?.(v); }, special: id => !!SPECIAL[id],
    leap(e) { const a = of(e.from), b = of(e.to); if (a && b) toss("cinder", of(e.who) ?? a, b, null, heart(a)); },
    sprung(e) { const p = { x: e.x, y: e.y, z: e.z }; snd.play("parry", p, .9, .72); snd.play("bleed", p, .5); const q = FX.lay("shut", e.x, e.y, e.z + .03, 1.0); later(e.lasts, () => q.off()); FX.puff("dust", e.x, e.y, e.z + .1, { n: 5, r: .4, size: .6, up: .5, life: .6, tint: DUST }); },
    clear() { FX.clear(); snares.clear(); shells.clear(); for (const l of lights) { l.at = null; l.gone = 9; } } };
}
