// What the lit panes of the great window (tree.js) do in a fight. Sums only: no drawing, no browser, no dice of its own. combat.js makes one of these for every player and asks it.
//   const f = powers(p, S)      p = the player: learned, gear, glass, hp, max, cool. S (sight in combat.js) knows where everybody stands and carries out what happens to enemies.
// On p itself lies what others may see: brace, lit, stand, rush, open (seconds, combat.js counts them down) and shell. In p.own lies what only this player is told: how long the shell holds, thirst, light, kind, slow and what adds up (eyes, hard, row).
// An enemy is seen through a View: wounds and fire belong to the one who made them, everything else (dazed, held, weak, broken, marked) lies on the enemy and counts for everybody.
import { SKILLS, sum, vowed, known, asleep } from "./growth.js";
export const FISTS = { min: 2, max: 4 }, FIRE = ["cinder", "blaze", "star"], ROOM = .35;      // ROOM: half the width of whoever doesn't say how wide they are
/** how it goes when you use what is no blow: seconds until it happens (the figure needs them), metres a second for what flies */
export const CAST = { rush: { at: .22 }, harvest: { at: .25 }, cinder: { at: .26, flies: 19 }, blaze: { at: .24 }, star: { at: 1.15 }, mend: { at: .24 }, ward: { at: .24 }, dawn: { at: .24 }, knife: { at: .24, flies: 26, again: .22 }, snare: { at: .3 }, quarry: { at: 0 }, brace: { at: 0 }, stand: { at: 0 }, quake: { at: .32 }, special: { at: .32 } };
export const fresh = () => ({ shellT: 0, thirst: 0, light: 0, kind: 0, wind: 0, eyes: 0, hard: 0, row: 0, slow: null, worn: 0, nth: 0, still: 0, on: null, sure: false, beat: 0, mend: 0, renew: 0 }), LASTING = ["shellT", "thirst", "light", "kind", "wind"], ADDING = ["eyes", "hard", "row"];      // what the page is told of it: seconds, and numbers that only change when something happens

export class View {
  constructor(f) { this.f = f; this.unseen = false; this.heal(); }
  heal() { this.bleed = this.blood = this.burn = this.heat = this.tick = this.rest = 0; }
  get hp() { return this.f.hp; } get max() { return this.f.max; } get hurts() { return this.bleed > 0 || this.burn > 0; }
  get dazed() { return this.f.daze ?? 0; } get held() { return this.f.held ?? 0; } get weak() { return this.f.weak ?? 0; } get broke() { return this.f.broke ?? 0; } get marked() { return this.f.marked ?? 0; }
}
const least = (o, k, n) => { if (!(o[k] >= n)) o[k] = n; };

export function powers(p, S) {
  const has = k => p.learned.has(k), v = k => vowed(p, k), O = () => p.own, f = {}, mean = () => { const s = p.st, a = s.arms ?? FISTS; return ((a.min + a.max)/2*s.times + s.might)*s.hit; };          // mean: one plain blow, on average
  /** new things, new panes: add everything up again. A larger window gives nobody health: it only makes room for it */
  f.refresh = () => { p.st = sum(p); p.max = p.st.max; p.hp = Math.min(p.hp, p.max); };
  /** how high healing can lift you */
  f.top = () => p.max*(1 - v("v_scars")/3)*(1 - O().worn);
  const shell = (n, most) => { if (!(n > 0)) return 0; const was = p.shell ?? 0; p.shell = Math.min(Math.max(most, was), was + n); O().shellT = SKILLS.ward.lasts; return p.shell - was; };
  /** healing arrives, as strong as it is. blood: it comes out of blood, from your blows or Red harvest, and a vow of hunger lets it through. over: what there is no room for becomes a shell. Gives back what it did: [health, shell] */
  f.take = (n, { blood = false, over = false } = {}) => { if (!(p.hp > 0)) return [0, 0]; if (!blood) n *= 1 - v("v_hunger"); if (!(n > 0)) return [0, 0]; const got = Math.min(Math.max(0, f.top() - p.hp), n); p.hp += got; return [got, (over || has("over")) && n > got ? shell(n - got, p.max*.2*p.st.shell) : 0]; };
  f.shelter = (n, most) => shell(n, most);
  const own = (n, blood = false) => f.take(n*p.st.heal, { blood }), tell = (to, [got, more]) => S.healed(to, got, more), warmed = () => { if (has("shared")) for (const o of S.within(5)) ignite(o); };          // warmed: whenever an ability has healed you
  /** an ability heals somebody, you or a friend, by a part of their own health */
  const heals = (to, part, long = false) => { tell(to, to.pw.take(to.max*part*p.st.heal, { over: has("over") })); if (has("kind")) least(to.own, "kind", 5); if (long && has("long")) to.own.slow = { n: to.max*part*p.st.heal, t: 10 }; if (to === p) warmed(); };
  /** seconds until an ability is back */
  f.cool = k => { let c = k.startsWith?.("special_") ? S.special()?.cool ?? 30 : SKILLS[k].cool; if (k === "cinder" && has("white")) c = 10; if (k === "mend" && has("quick")) c = 7; if (k === "parry" && has("wrist")) c -= 2; if (FIRE.includes(k) && has("v_tinder")) c *= .5; if (k === "blow" && has("v_one")) c *= .5; if (k !== "blow" && k !== "parry" && SKILLS[k] && v("v_one") === .5) c *= 2; return c*(k === "parry" ? 1 : p.st.haste)*(p.st.gifts.has("quick") ? .85 : 1); };
  /** how long you need for a blow, 1 = as long as the weapon says. And how fast you walk */
  f.pace = () => { let n = 0; if (has("fever")) for (const m of p.views.values()) if (m.hurts && S.far(m) < 8) n++; return p.st.pace/(p.rush > 0 ? 1.4 : 1)/(O().thirst > 0 ? 1.3 : 1)/(1 + .04*O().row)/(1 + .05*Math.min(5, n)); };
  f.run = () => p.st.run*(O().light > 0 ? 1.33 : 1);
  const cut = (m, part, secs) => { const b = mean()*part*p.st.bleed; if (has("deep")) { m.blood += b; least(m, "bleed", secs); } else if (!(m.bleed > 0) || b >= m.blood) { m.blood = b; m.bleed = secs; } }, ignite = (m, secs = 8) => { least(m, "burn", secs*(has("coals") ? 1.5 : 1)); least(m, "heat", mean()/8*p.st.fire); }, both = m => has("boil") && m.bleed > 0 && m.burn > 0 ? 2 : 1, daze = (m, s) => S.stun(m, s*p.st.daze);
  /** everything that takes health from an enemy goes through here: whoever is broken, or somebody's quarry, takes more */
  const deal = (m, n, kind) => m.hp > 0 ? S.lose(m, n*(m.broke > 0 ? 1 + (m.f.crack ?? .2) : 1)*(m.marked > 0 ? 1.4 : 1), kind) : 0;
  /** what is the same for every hit, whatever it is made with */
  const extra = m => { let n = 1; if (has("salt") && m.bleed > 0) n *= 1.2; if (has("v_scars")) n *= 1 + .6*(1 - p.hp/p.max); if (S.unaware(m)) n *= (1 + (has("ambush") ? 1 : 0) + (has("v_silent") ? 2 : 0))*p.st.unseen; else n *= 1 - .25*v("v_silent"); if (m.dazed > 0) n *= p.st.crush; if (has("giant") && m.hp > p.hp) n *= 1.25; if (has("v_duel")) n *= S.target() === m ? 1.3 : 1 - .5*v("v_duel"); if (O().eyes) { n *= 1 + .25*O().eyes; O().eyes = 0; } return n; };
  const crits = (m, sure) => { if (v("v_stone") === 1) return false; const c = S.roll() < p.st.crit || sure || O().sure || (p.st.gifts.has("first") && m.hp === m.max); O().sure = false; return c; };
  /** a blow with the weapon lands. times = 1 for a plain one */
  f.strike = (m, times = 1, { sure = false, plain = times === 1, blow = false } = {}) => {
    const s = p.st, a = s.arms ?? FISTS, crit = crits(m, sure), own_ = O(); let n = ((a.min + S.roll()*(a.max - a.min))*s.times*times + s.might)*s.hit*s.blows*(plain ? s.plain : s.skill)*(blow ? s.blow : 1)*extra(m);
    if (p.lit > 0 && has("lit")) n *= 1.2; if (has("fourth") && ++own_.nth % 4 === 0) n *= 2; if (crit) n *= s.fierce; if (has("flurry")) { own_.row = own_.on === m ? Math.min(5, own_.row + 1) : 0; own_.on = m; } if (p.rush > 0) p.hp = Math.max(1, p.hp - p.max*.01);
    const kind = p.gear.main?.kind, other = has("hand") && kind === "axe" ? S.near(m, 3).find(o => S.far(o) < 3.5) : null; n = deal(m, n, crit ? "crit" : "hit"); if (other) deal(other, n*.5, "hit");
    const back = s.leech + (has("v_hunger") ? n*.10 : 0); if (back && n) tell(p, own(back, true)); if (m.hp > 0 && s.spark && S.roll() < s.spark) ignite(m); if (crit && has("hand") && m.hp > 0) { if (kind === "sword") cut(m, .5, 4); if (kind === "mace") daze(m, 2); } return { n, crit };
  };
  /** something thrown, or fire: it does not touch them with the weapon, but it is as strong as you are */
  const bolt = (m, times, kind, { fire = false, thrown = false } = {}) => { const s = p.st, crit = crits(m); return deal(m, mean()*(.9 + S.roll()*.2)*times*s.skill*(fire ? s.fire : 1)*(thrown ? s.far*(has("arm") ? 1 + .03*Math.max(0, S.far(m)) : 1) : 1)*extra(m)*(crit ? s.fierce : 1), crit ? "crit" : kind); };
  /** why an ability can't be used although it is ready, or null. m = the one you fight */
  f.refuse = (k, m) => asleep(p, k) && SKILLS[k].way ? "Your vow lets it sleep." : k === "harvest" && ![...p.views.values()].some(o => o.bleed > 0 && S.far(o) < SKILLS.harvest.reach) ? "Nobody near you is bleeding." : k === "last" && m && m.hp > m.max/3 ? "It still has too much life in it." : null;
  /** the moment you use it */
  f.begin = k => { if (FIRE.includes(k)) { p.lit = 8; if (v("v_tinder") > 0) S.pay(p.max*.1*v("v_tinder")); } };
  /** what an ability does. m = the one you fight, for strikes and for everything thrown: called when it arrives. to = whom it heals */
  f.use = {
    blow: m => { for (const o of has("reap") ? [m, ...S.within(2.8).filter(o => o !== m && S.front(o))] : [m]) f.strike(o, 1.6, { blow: true }); },
    vein: m => { const k = has("price") ? 2 : 1; f.strike(m, .8*k, { plain: false }); if (m.hp > 0) cut(m, k*(has("deep") ? 2 : 1), has("deep") ? 16 : 8); if (k > 1) S.pay(p.max*.08); },
    rush: () => { p.rush = SKILLS.rush.lasts; },
    harvest: () => { let n = 0; for (const o of S.within(SKILLS.harvest.reach)) if (o.bleed > 0) { const b = o.blood*both(o); o.bleed = o.blood = 0; n += deal(o, b, "bleed"); } if (n) { tell(p, own(n*.5, true)); if (has("kind")) least(O(), "kind", 5); warmed(); } },
    cinder: m => { const t = SKILLS.cinder.times*(has("white") ? 1.6 : 1), hit = o => { bolt(o, t, "fire", { fire: true, thrown: true }); if (o.hp > 0) ignite(o); }, o = has("twin") ? S.near(m, 6)[0] : null; hit(m); if (o) S.leap(m, o, () => hit(o)); },
    blaze: () => { for (const o of S.within(SKILLS.blaze.reach)) { bolt(o, SKILLS.blaze.times, "fire", { fire: true }); if (o.hp > 0) ignite(o); } },
    star: at => { p.fires.push({ ...at, t: 8, r: SKILLS.star.reach }); for (const o of S.round(at, SKILLS.star.reach)) { bolt(o, SKILLS.star.times, "fire", { fire: true }); if (o.hp > 0) ignite(o); } },
    mend: (_, to) => heals(to, .25, true), ward: (_, to) => { const n = to.max*.3*p.st.shell; S.healed(to, 0, to.pw.shelter(n, n)); },
    dawn: () => { heals(p, .5); for (const o of S.friends(SKILLS.dawn.reach)) heals(o, .5); for (const o of S.within(SKILLS.dawn.reach)) { ignite(o); deal(o, mean()*.4*p.st.fire, "fire"); } },
    knife: (m, _, part = 1) => { bolt(m, SKILLS.knife.times*part, "skill", { thrown: true }); if (has("barb") && part === 1 && m.hp > 0) cut(m, 1, 8); },
    snare: at => { p.snare = { x: at.x, y: at.y, z: at.z, t: 60 }; }, quarry: m => S.mark(m, SKILLS.quarry.lasts),
    brace: () => { p.brace = SKILLS.brace.lasts + (has("dug") ? 3 : 0); if (has("call")) for (const o of S.within(10)) { S.call(o); least(o.f, "weak", 6); } },
    ram: m => { f.strike(m, SKILLS.ram.times, { plain: false }); if (m.hp > 0) daze(m, 3); }, stand: () => { p.stand = SKILLS.stand.lasts; },
    crack: m => { for (const o of has("splinter") ? [m, ...S.near(m, 3)] : [m]) { f.strike(o, SKILLS.crack.times, { plain: false }); if (o.hp > 0) { const c = has("worse") ? .35 : .2; o.f.crack = o.broke > 0 ? Math.max(c, o.f.crack ?? 0) : c; least(o.f, "broke", 10); } } },
    quake: () => { for (const o of S.within(SKILLS.quake.reach)) { f.strike(o, SKILLS.quake.times, { plain: false }); if (o.hp > 0) daze(o, 2); } },
    last: m => { f.strike(m, SKILLS.last.times, { plain: false }); if (!(m.hp > 0)) delete p.cool.last; },
    counter: m => f.strike(m, 2, { plain: false }),
    special: (s, L) => { for (const o of L) { f.strike(o, s.times, { plain: false }); if (o.hp > 0) daze(o, s.daze); } },
  };
  /** a parry has worked */
  f.parried = () => { if (has("v_nerve")) delete p.cool.parry; if (has("answer")) O().sure = true; };
  /** a blow did not hit you */
  f.missed = () => { if (has("miss")) tell(p, own(p.max*.04)); };
  /** somebody's blow comes down on you. n = how hard it is before anything helps you, front: did it come from there, soft: the shield caught it. Gives back what is left of it, what the shield and the shell took, and what goes back to whoever struck */
  f.hurt = (m, n, { front = true, soft = false } = {}) => {
    const s = p.st, own_ = O(), base = n; if (m?.weak > 0) n *= .75; if (has("hard")) { n *= 1 - .04*own_.hard; own_.hard = Math.min(5, own_.hard + 1); } if (p.brace > 0 && (front || has("dug"))) { n *= .4; if (has("unbroken") && front) tell(p, own(p.max*.05)); } if (own_.kind > 0) n *= .8; if (own_.still > .3) n *= (has("v_anchor") ? .6 : 1)*(1 + v("v_road")/3); if (soft) { n *= has("wall") ? .25 : .5; if (has("answer")) own_.sure = true; }
    n = Math.max(1, Math.round(n*(1 - s.tough) - s.ward)); if (has("hide")) n = Math.min(n, Math.ceil(p.max*.25)); const o = bear(n); if (has("eye")) own_.eyes = Math.min(3, own_.eyes + 1);
    return { ...o, soft: soft ? Math.max(0, Math.round(base - n)) : 0, back: (p.stand > 0 ? n : 0) + base*s.thorn + (s.gifts.has("thorns") ? 3 : 0) };
  };
  /** what comes through goes to the shell first, then to your health */
  const bear = n => { const whole = n, held = Math.min(p.shell ?? 0, n); if (held) p.shell -= held; n = Math.round(whole - held); p.hp -= n; if (p.stand > 0) p.hp = Math.max(1, p.hp); return { n, held: Math.round(held) }; };
  /** a part of a friend's blow that a Keeper takes */
  f.carry = n => bear(Math.max(1, Math.round(n*(1 - p.st.tough))));
  /** once in two minutes: near death, a second wind */
  f.notYet = () => { if (!has("wind") || O().wind > 0 || !(p.hp > 0) || p.hp >= p.max*.2) return false; O().wind = 120; tell(p, own(p.max*.4)); warmed(); return true; };
  /** somebody you fought has died: what was still at work in them goes on in others */
  f.dies = m => {
    if (p.st.gifts.has("feast")) tell(p, own(p.max*.12)); if (has("thirst")) O().thirst = 6; if (has("feet")) O().light = 4; if (has("fuel") && m.burn > 0) for (const k of FIRE) if (p.cool[k] > 0 && (p.cool[k] -= 4) <= 0) delete p.cool[k];
    if (has("trail") && m.bleed > 0 && m.blood > 0) { const o = S.near(m, 8)[0]; if (o) { o.blood += m.blood; least(o, "bleed", m.bleed); } } if (has("pyre") && m.burn > 0) for (const o of S.near(m, 4)) ignite(o); m.heal(); if (O().on === m) { O().on = null; O().row = 0; }
  };
  /** time goes on. fight = somebody is after you, calm = seconds since the last blow, moves = you are walking */
  f.step = (dt, { fight = false, calm = 0, moves = false } = {}) => {
    const o = O(), quiet = calm > (has("rest") ? 2 : 5); for (const k of LASTING) if (o[k] > 0) o[k] = Math.max(0, o[k] - dt); if (p.shell > 0 && !(o.shellT > 0)) p.shell = 0; o.still = moves ? 0 : o.still + dt; if (calm > 5) { o.hard = o.row = 0; o.on = null; } if (!(p.hp > 0)) return;
    // what goes on all the time is given once a second, so that not every tick has news of it
    if ((o.beat += dt) >= 1 - 1e-6) { o.beat -= 1; if (calm > 5) o.worn = Math.max(0, o.worn - .05); let n = 0; if (quiet) n += .03*(has("rest") ? 2 : 1); if (has("walk") && moves) n += .01; if (has("hearth") && [...p.views.values()].some(m => m.burn > 0 && S.far(m) < 8)) n += .01; if (n && p.hp < f.top()) own(p.max*n); if (o.slow) { f.take(o.slow.n/10); if (--o.slow.t <= 0) o.slow = null; }
      if (fight && v("v_short")) p.hp = Math.max(1, p.hp - p.max*.01*v("v_short")); if (fight && v("v_candle")) o.worn = Math.min(.6, o.worn + .004*v("v_candle")); if (o.worn && p.hp > f.top()) p.hp = Math.max(1, f.top()); }
    if (p.st.mend && (o.mend += dt) >= 5) { o.mend -= 5; tell(p, own(p.st.mend)); } if (p.st.renew && (o.renew += dt) >= 10) { o.renew -= 10; tell(p, own(p.max*p.st.renew)); }
    if (p.fires.length) { for (const q of p.fires) { q.t -= dt; for (const m of S.round(q, q.r)) ignite(m, 1.5); } p.fires = p.fires.filter(q => q.t > 0); }
    if (p.snare) { const at = p.snare, m = S.round(at, SKILLS.snare.reach)[0]; if (m) { p.snare = null; S.hold(m, SKILLS.snare.holds*p.st.daze, at); bolt(m, SKILLS.snare.times, "skill"); } else if ((at.t -= dt) <= 0) p.snare = null; }
    for (const [g, m] of p.views) { if (g.state === "back" || !(g.hp > 0)) { p.views.delete(g); continue; } if (!m.hurts) continue; for (const k of ["bleed", "burn"]) if (m[k] > 0) m[k] = Math.max(0, m[k] - dt); if ((m.tick += dt) < 1 - 1e-6) { if (!m.hurts) end(m); continue; } m.tick = Math.max(0, m.tick - 1);
      const b = m.blood > 0 ? m.blood/(Math.floor(m.bleed + 1e-6) + 1) : 0, n = (b + m.heat)*both(m) + m.rest; m.blood -= b; m.rest = n % 1; if (n >= 1) deal(m, Math.floor(n), b >= m.heat ? "bleed" : "fire"); if (!(m.bleed > 0)) m.blood = 0; if (!(m.burn > 0)) m.heat = 0; if (!m.hurts) end(m); }
  };
  const end = m => { m.tick = m.rest = m.blood = m.heat = 0; };
  return f;
}
