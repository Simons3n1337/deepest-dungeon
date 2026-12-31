// hearing.js   what one hears of people and creatures as they move: every footstep the moment the foot is set down, jumping and landing, voices; and the surroundings
//   Steps of others are heard from nearby only, or a whole village patters. drops: one drop of water every so many seconds, somewhere around
//   ground(x, y, z) -> grass, dirt, stone, wood, water.   about(S, time) -> what surrounds one (sound.js: around)
const STEP = { grass: 1, dirt: 1, stone: 1, wood: 1, water: 1 };
export function hearing({ snd, F, me, view, ground, about }) {
  let time = 0, next = 0, fall = 12 + Math.random()*40;
  // a: does it belong to oneself? Those sounds come from the middle
  const at = v => v.unit === F.me ? null : v.unit, kind = v => { const g = ground(v.unit.x, v.unit.y, v.unit === F.me ? me.y : v.z); return STEP[g] ? g : "stone"; };
  function feet(v) {
    const p = v.person, own = v.unit === F.me; if (p.beast || !p.visible || p.ph === undefined || v.unit.hp <= 0) { v.foot = v.sky = undefined; return; }
    const air = !!p.air; if (v.sky !== undefined && air !== v.sky) { if (air) { if (p.leapt) snd.play("jump", at(v), own ? .9 : .8); } else { const hard = Math.min(1, p.lw ?? .5); if (hard > .12) { const g = kind(v); snd.play(g === "water" ? "splash" : g === "stone" || g === "wood" ? "land_stone" : "land", at(v), .35 + .65*hard); } } } v.sky = air;
    if (air || !p.go) { v.foot = undefined; return; }
    // the clips set the left foot down at 0 and the right one at a half; at a walk a little later
    const k = Math.floor(((p.ph - .02*(1 - (p.runk ?? 1)) + 1) % 1)*2); if (v.foot !== undefined && k !== v.foot && !(p.since < .14) && (own || Math.hypot(v.unit.x - F.me.x, v.unit.y - F.me.y) < 15)) snd.play("step_" + kind(v), at(v), (.5 + .5*(p.runk ?? 1))*(own ? .85 : 1)); v.foot = k; }
  return {
    /** what: hurt, effort, die. chance: not everybody cries out at everything */
    voice(v, what, chance = 1) { const p = v?.person; if (!p || p.beast || Math.random() > chance || time - (v.said ?? -9) < (what === "die" ? 0 : 1.1)) return; v.said = time; snd.play(`${p.sex === "f" ? "f" : "m"}_${what}`, at(v), what === "die" ? 1 : .9); },
    step(dt, S) { time += dt; for (const v of view) if (v.unit === F.me || !v.far) feet(v); if (time > next) { next = time + .15; if (about) { const a = about(S, time); snd.around(a); if (a.drops && time > fall) { fall = time + a.drops*(.55 + Math.random()*.9); const w = Math.random()*6.283, d = 5 + Math.random()*9; snd.play("drop", { x: S.x + Math.sin(w)*d, y: S.y + Math.cos(w)*d }); } } } } };
}
