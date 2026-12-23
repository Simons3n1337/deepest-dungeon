// The fighting rules, and nothing about how it looks: no drawing, no sound, no browser. A server can run this file as it is.
// Blender-style coordinates (x right, y away). Heading h points along (sin h, cos h).
import { push, blocked, gz } from "./solids.js"; import { SKILLS, KINDS, TOP as PEAK, BAG, WORN, need, worth, find, fresh, sum, load, known, barred } from "./growth.js";

// lands = when the blow of that move arrives, seconds after it starts (from the animation bench)
// The rhythm (up, hang there, a fast cut, through) is in the moves themselves; a heavier weapon only takes longer to get up. TOP = the end of the hang, LANDS = when the blade arrives
const TOP = .33, LANDS = { slash: .48, slashb: .41 };
export const swingTime = (name, heft = 1) => heft === 1 || !LANDS[name] ? null : t => t < TOP*heft ? t/heft : t - TOP*(heft - 1);
const swings = heft => ["slash", "slashb"].map(name => ({ name, lands: +(LANDS[name] + TOP*(heft - 1)).toFixed(3) }));   // out and back, in turn
export const WEAPONS = {
  fists: { name: "Bare fists", speed: 1.8, min: 2, max: 4, moves: [{ name: "cross", lands: .32 }, { name: "jab", lands: .17 }] },
  sword: { name: "Notched sword", speed: 2.2, min: 5, max: 9, moves: swings(1) },     // quick and even
  axe: { name: "Bearded axe", speed: 2.6, min: 4, max: 13, moves: swings(1.18) },        // anything can happen
  mace: { name: "Six-bladed mace", speed: 3.0, min: 8, max: 11, moves: swings(1.4) },   // slow, always heavy
};
const CHAIN = { cross: .56, jab: .34, slash: .84, slashb: .66, stab: .76 };   // how long a move goes on before the next can follow without cutting it short
const WANES = ["free", "brace", "safe", "lit", "dim", "daze"];                       // things that wear off: busy with a blow, bracing, can't be hurt, lit blade, dazzled, dazed
export const RULES = {
  reach: 2.9, front: 70*Math.PI/180,      // how far a blow reaches (middle to middle) and how squarely you must face
  miss: .05, dodge: .05, parry: .05, crit: .07, critTimes: 2,   // dodging and parrying only what you can see coming, parrying only with a weapon
  close: 1.5, closeFists: 1.2, run: 7, walk: 1.6, stroll: 2.4, leash: 21, help: 4.5,   // enemies: where they stop, speeds, how far they wander, when they give up, who comes to help
  calm: 5, tick: 2, heal: .06,            // this long after the last blow you start to heal, every tick, this part of your health
  bleed: 2, price: .08, dazzle: .4, linger: 60,   // a wound hurts this often; what Blood price costs; how much more the dazzled miss; a body with something on it lies this long
  corpse: 14, sink: 2.5, away: 12,        // a body lies, sinks, and its owner is back after this long
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), toward = (a, b) => Math.atan2(b.x - a.x, b.y - a.y);
const isUnit = v => !!v && typeof v === "object" && "team" in v;
// an event with numbers instead of people, ready to send. A note has "to": only that player may see it
export const plain = ({ type, ...e }) => { if (type === "note") return { type, to: e.who.id, text: e.text }; const o = { type }; for (const k in e) o[k] = isUnit(e[k]) ? e[k].id : e[k]; return o; };

// events that are nobody's business but the player's they happen to (to, or who in pay)
export const PRIVATE = new Set(["note", "xp", "got", "drop", "grown", "pay"]);
const byHarm = (f, harm) => { const all = [...harm.values()].reduce((a, n) => a + n, 0); return [...harm].filter(([, n]) => n > 0).map(([p, n]) => [p, n/all]); };

export class Fight {
  // One Fight is one place. alone: one player is there from the start and is called me (the test page). A server passes alone: false and calls add and remove
  // map: { push, blocked, gz } of that place, the test island if left out. Everybody has a number: players bring theirs (1 to 59999), enemies and folk count from firstId
  constructor({ rnd = Math.random, start = { x: 0, y: 0, h: 0 }, foes = [], folk = [], alone = true, map = { push, blocked, gz }, firstId = 60000, saved, grows = false, keepUp = false, luck = rnd, share = byHarm } = {}) {
    // grows: players have levels, skills and things, enemies leave something behind (growth.js). luck: the dice for that, if they should be others than rnd. share(enemy, harm) says who is rewarded: harm = Map of player and damage done, answer = [[player, part of the experience 0..1]]. keepUp: enemies who come back are about as strong as the players
    this.grows = grows; this.keepUp = keepUp; this.luck = luck; this.share = share;
    this.rnd = rnd; this.start = start; this.map = map; this.units = new Map(); this.time = 0; this.flying = []; this.events = []; this.noted = new WeakMap(); this.players = []; this.ids = 0; this.nextId = firstId;
    const unit = this.unit = (team, u) => this.enter({ id: team === "player" ? this.freeId() : this.nextId++, team, name: "", weapon: "fists", hp: 1, max: 1, h: 0, speed: 0, cd: 0, n: 0, attacking: false, target: null, air: false, ...u });
    this.me = alone ? this.add({ name: "You", saved }) : null;
    this.foes = foes.map(f => unit("foe", { hate: new Map(), hp: 42, max: 42, might: .58, pace: 1.1 + rnd()*.15, aggro: 7.5, state: "home", wait: 1 + rnd()*4, sx: f.x, sy: f.y, h: rnd()*6.28, sink: 0, gone: false, ...f })); for (const f of this.foes) { f.first = f.level ?? 1; f.marks = []; if (f.level) this.raise(f, f.level); }
    this.folk = []; for (const f of folk) this.addFolk(f);
  }
  raise(f, level) { const was = f.level ?? 1; f.level = level; if (level === 1 && was === 1) return; f.max = Math.round(42*(1 + .2*(level - 1))); f.hp = f.max; f.might = .58*(1 + .10*(level - 1)); }   // an enemy of this level
  enter(u) { if (this.units.has(u.id)) throw new Error("number already in use: " + u.id); this.units.set(u.id, u); return u; }
  freeId() { do this.ids++; while (this.units.has(this.ids)); return this.ids; }
  find(v) { const u = this.units.get(isUnit(v) ? v.id : v); return u && (!isUnit(v) || u === v) ? u : null; }   // a number or a person; null for anything that isn't here
  player(v) { const u = this.find(v); return u?.team === "player" ? u : null; }
  add(u = {}) { const { id, saved, ...rest } = u, p = this.unit("player", { hp: 80, max: 80, ...this.start, quiet: 99, tick: 0, ...rest, ...(id == null ? {} : { id }), weapon: Object.hasOwn(WEAPONS, u.weapon) ? u.weapon : "fists" }); if (this.grows) { Object.assign(p, load(saved)); const { hp, max } = p; this.refresh(p); if (u.max) Object.assign(p, { hp, max }); else p.hp = p.max; } this.players.push(p); return p; }
  refresh(u) { u.st = sum(u); u.max = u.st.max; u.hp = Math.min(u.hp, u.max); u.weapon = u.gear.main?.kind ?? "fists"; }   // after anything worn or learned has changed
  addFolk(u) { const f = this.unit("folk", { hp: 50, max: 50, ...u }); this.folk.push(f); return f; }   // peaceful people: can be picked, not attacked
  remove(v) { const u = this.player(v); if (!u) return false; this.units.delete(u.id); this.players = this.players.filter(p => p !== u); this.flying = this.flying.filter(b => b.by !== u && b.to !== u); this.events = this.events.filter(e => e.who !== u && e.by !== u && e.to !== u); this.forget(u); for (const f of this.foes) { f.marks = f.marks.filter(m => m.by !== u); f.loot?.delete(u); } for (const p of this.players) if (p.target === u) this.target(p, null); return true; }
  say(type, o) { this.events.push({ type, ...o }); }
  note(who, text) { let n = this.noted.get(who); if (!n) this.noted.set(who, n = {}); if ((n[text] ?? -9) < this.time - 1.6) { n[text] = this.time; this.say("note", { who, text }); } }   // only that player gets to read it
  alive(u) { return !!u && u.hp > 0 && !u.gone; }
  engaged(u) { return this.foes.some(f => f.state === "fight" && f.hate.has(u)); }

  // ---- what a player can do. Safe with rubbish: people who aren't here, weapons that don't exist, numbers that aren't numbers
  wield(u, weapon) { if (!(u = this.player(u)) || !Object.hasOwn(WEAPONS, weapon) || u.weapon === weapon) return; if (u.gear) { if (weapon === "fists") return this.unequip(u, "main"); const i = u.bag.findIndex(q => q.kind === weapon); if (i >= 0) this.equip(u, i); return; } u.weapon = weapon; if (u.attacking || this.engaged(u)) u.cd = WEAPONS[weapon].speed; }
  target(u, t) { if (!(u = this.player(u))) return; t = this.find(t); if (t?.gone) t = null; if (u.target === t) return; u.target = t; if (u.attacking && !(t && t.team === "foe" && this.alive(t))) u.attacking = false; }
  attack(u, on) {
    if (!(u = this.player(u))) return; if (!on || !this.alive(u)) { u.attacking = false; return; }
    if (!u.target) this.nextTarget(u, u.h, 14); const t = u.target;
    if (!t) return this.note(u, "You have no target.");
    if (t.team !== "foe") return this.note(u, "You can't attack a friend.");
    if (!this.alive(t)) return this.note(u, "Your target is dead.");
    u.attacking = true;
  }
  nextTarget(me, h, range = 24) { if (!(me = this.player(me))) return null;               // nearest in front of the camera first, then the one after it, round and round
    const list = this.foes.filter(f => this.alive(f) && far(me, f) < range && Math.abs(wrap(toward(me, f) - h)) < .95 && this.sees(me, f)).sort((a, b) => far(me, a) - far(me, b)); if (!list.length) return null;
    const t = list[(list.indexOf(me.target) + 1) % list.length]; this.target(me, t); return t;
  }
  revive(m) {                               // only the dead. The one case in which the rules move a player, so the event says where to
    if (!(m = this.player(m)) || m.hp > 0) return false; const { x, y, h = 0 } = this.start, z = this.start.z ?? this.map.gz(x, y);
    Object.assign(m, this.start, { hp: m.max, attacking: false, target: null, cd: 0, quiet: 99, speed: 0, air: false, next: null, ...Object.fromEntries(WANES.map(k => [k, 0])) }); if (m.marks) m.marks = []; this.say("revive", { who: m, x, y, z, h }); return true;
  }
  sees(a, b) { const { blocked, gz } = this.map, d = far(a, b), n = Math.ceil(d/.5); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x)*i/n, y = a.y + (b.y - a.y)*i/n; if (blocked(x, y, gz(x, y) + 1.5)) return false; } return true; }

  // ---- one step of time
  step(dt) {
    this.time += dt;
    for (const f of this.foes) this.think(f, dt);
    this.spread(dt);
    for (const list of [this.players, this.foes]) for (const u of list) { for (const k of WANES) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt); if (u.marks?.length) this.fester(u, dt); }
    if (this.grows) for (const u of this.players) { for (const k in u.cool) if ((u.cool[k] -= dt) <= 0) delete u.cool[k]; u.stood = Math.hypot(u.x - (u.px ?? u.x), u.y - (u.py ?? u.y)) < .15*dt && !u.air ? u.stood + dt : 0; u.px = u.x; u.py = u.y; if (u.next) this.strike(u, dt); }
    for (const u of this.players) this.swing(u, dt); for (const u of this.foes) this.swing(u, dt);
    for (const b of this.flying) if ((b.t -= dt) <= 1e-9) this.land(b); this.flying = this.flying.filter(b => b.t > 1e-9);
    for (const m of this.players) this.heal(m, dt);
    const out = this.events; this.events = []; return out;
  }
  heal(m, dt) {                             // slowly, once nobody is after you
    const warm = m.learned?.has("warm"), calm = warm ? 2 : RULES.calm; m.quiet += dt; if (this.engaged(m)) m.quiet = Math.min(m.quiet, calm - .01);
    if (m.st?.mend && m.hp > 0 && (m.mt = (m.mt ?? 0) + dt) >= 5) { m.mt = 0; this.mend(m, m.st.mend); }
    if (m.hp > 0 && m.hp < m.max && m.quiet > calm) { if ((m.tick += dt) >= RULES.tick) { m.tick -= RULES.tick; m.hp = Math.min(m.max, m.hp + Math.ceil(m.max*RULES.heal*(warm ? 2 : 1))); } } else m.tick = 0;
  }
  mend(u, n) { n = Math.min(Math.round(n), u.max - u.hp); if (n < 1 || u.hp <= 0) return; u.hp += n; this.say("heal", { who: u, amount: n, hp: u.hp }); }
  swing(u, dt) {                            // the weapon timer always runs down; a blow starts when it is empty and the target can be hit
    u.cd -= dt; const late = u.cd > -dt ? u.cd : 0; if (u.cd > 0) return; u.cd = Math.max(u.cd, -dt); if (u.free > 0 || u.daze > 0) return;
    const t = u.target; if (!u.attacking || !this.alive(u)) return; if (!this.alive(t)) { u.attacking = false; return; }
    if (far(u, t) > RULES.reach) { if (u.team === "player") this.note(u, "Too far away."); return; }
    if (Math.abs(wrap(toward(u, t) - u.h)) > RULES.front) { if (u.team === "player") this.note(u, "You need to face your target."); return; }
    if (u.air) return;                      // no blow starts in the air
    const w = WEAPONS[u.weapon]; this.blow(u, t, w.moves[u.n++ % w.moves.length]); u.cd = w.speed*(u.pace ? u.pace*(.94 + this.rnd()*.12) : 1) + late;   // enemies are a little slower and never quite regular
  }
  blow(u, t, move, skill, times = 1) {      // decided now, felt when it lands
    let kind = this.outcome(u, t); const st = u.st, a = st?.arms ?? WEAPONS[u.weapon], roll = a.min + Math.floor(this.rnd()*(a.max - a.min + 1)); if (kind === "hit" && st?.gifts.has("first") && t.hp === t.max) kind = "crit";
    const amount = kind !== "hit" && kind !== "crit" ? 0 : Math.max(1, Math.round((roll*(u.might ?? 1)*(st?.times ?? 1) + (st?.might ?? 0))*(kind === "crit" ? RULES.critTimes : 1)*times*(u.lit > 0 ? 1.2 : 1)));
    if (this.grows) u.free = (CHAIN[move.name] ?? .8) + Math.max(0, move.lands - (LANDS[move.name] ?? move.lands));
    this.flying.push({ t: move.lands, by: u, to: t, kind, amount, skill }); this.say("swing", { by: u, to: t, move: move.name, lands: move.lands, kind, ...(skill ? { skill } : {}) });
    if (t.team === "foe") this.wake(t, u); if (u.team === "player") u.quiet = 0;
  }
  outcome(u, t) {                           // one roll decides
    let r = this.rnd(); const sees = Math.abs(wrap(toward(t, u) - t.h)) < Math.PI/2, back = t.state === "back"; if (t.brace > 0 && sees && t.weapon !== "fists") return "parry";
    for (const [kind, chance] of [["miss", RULES.miss + (u.dim > 0 ? RULES.dazzle : 0)], ["dodge", sees && !back ? RULES.dodge : 0], ["parry", sees && !back && t.weapon !== "fists" ? RULES.parry : 0], ["crit", u.st?.crit ?? RULES.crit]]) if ((r -= chance) < 0) return kind; return "hit";
  }
  land({ by, to, kind, amount, skill }) {
    if (!this.alive(to) || !this.alive(by)) return; if (to.state === "back") kind = "evade", amount = 0;
    if (amount && to.st) { amount = Math.max(1, amount - to.st.ward); if (to.learned.has("feet") && to.stood > 1) amount = Math.max(1, Math.round(amount*.75)); }
    amount = this.hurt(to, amount); this.say("land", { by, to, kind, amount, hp: to.hp, ...(skill ? { skill } : {}) }); this.felt(by, to, amount); if (to.hp <= 0) return this.fall(to, by);
    if (amount && by.st?.leech) this.mend(by, by.st.leech); if (skill === "vein" && amount) this.wound(by, to);
    if (amount && to.st?.gifts.has("thorns")) this.sting(to, by, 3, "thorns");
    if (kind === "parry" && to.learned) { if (to.learned.has("unbroken")) this.mend(to, to.max*.06); if (to.learned.has("riposte") && this.alive(by)) { const a = to.st.arms ?? WEAPONS[to.weapon]; this.sting(to, by, ((a.min + a.max)/2*to.st.times + to.st.might)*.5*(to.lit > 0 ? 1.2 : 1), "riposte"); } }
  }
  hurt(to, amount) {                        // takes the health and says how much it really was
    if (!amount) return 0; if (to.safe > 0) return 0; if (amount >= to.hp && to.learned?.has("stand") && !to.cool.stand) { amount = to.hp - 1; to.hp = 1; to.cool.stand = 90; to.safe = 3; this.say("stand", { who: to }); return amount; }
    to.hp = Math.max(0, to.hp - amount); return amount;
  }
  felt(by, to, amount) {
    if (to.team === "player") { to.quiet = 0; if (!this.alive(to.target)) this.target(to, by); }
    else if (to.state === "fight") { to.hate.set(by, (to.hate.get(by) || 0) + amount); to.target = this.hated(to); }
  }
  fall(to, by) {
    to.attacking = false; to.speed = 0; if (to.team === "foe") { to.state = "dead"; to.t = 0; if (this.grows) this.reward(to); to.hate.clear(); } if (to.marks) to.marks = []; to.next = null;
    this.say("die", { who: to, by }); if (to.team === "player") this.forget(to);
    for (const p of this.players) if (p.target === to) p.attacking = false;
  }
  // harm without a blow of its own: wounds, fire, a riposte, thorns
  sting(by, to, amount, kind) { if (!this.alive(to) || to.state === "back") return; amount = this.hurt(to, Math.max(1, Math.round(amount))); this.say("tick", { by, to, kind, amount, hp: to.hp }); this.felt(by, to, amount); if (to.hp <= 0) this.fall(to, by); }
  fester(u, dt) { for (const m of [...u.marks]) { if (!u.marks.includes(m)) continue; if ((m.t -= dt) > 1e-9) continue; m.t += RULES.bleed; m.left--; if (m.left <= 0) u.marks = u.marks.filter(q => q !== m); const last = m.left <= 0 && !u.marks.some(q => q.by === m.by); if (last) u.marks.push(m); this.sting(m.by, u, m.each, m.kind); if (last) u.marks = u.marks.filter(q => q !== m); } }   // the last drop still counts as bleeding when it kills
  mark(by, to, kind, each, ticks, adds) { if (!this.alive(to) || to.state === "back") return; if (!adds) to.marks = to.marks.filter(m => m.kind !== kind || m.by !== by); to.marks.push({ kind, by, each: Math.max(1, Math.round(each)), left: ticks, t: RULES.bleed }); }
  wound(by, to) { const a = by.st.arms ?? WEAPONS[by.weapon], deep = by.learned.has("deep"); this.mark(by, to, "bleed", ((a.min + a.max)/2*by.st.times + by.st.might)/4*(by.learned.has("price") ? 2 : 1), deep ? 8 : 4, deep); }

  // ---- abilities
  use(u, id) {
    if (!(u = this.player(u)) || !u.learned || !Object.hasOwn(SKILLS, id) || !known(u).includes(id) || !this.alive(u)) return false; const s = SKILLS[id];
    if (u.cool[id] > 0) { this.note(u, "Not ready yet."); return false; } if (s.armed && u.weapon === "fists") { this.note(u, "You need a weapon in your hand for that."); return false; }
    if (s.strike) { if (!u.attacking) this.attack(u, true); if (!u.attacking) return false; if (this.cant(u, u.target)) return false; u.next = id; u.nextT = 0; return true; }
    this.rest(u, id); this.say("use", { who: u, skill: id }); u.quiet = 0;
    if (id === "brace") u.brace = s.lasts;
    if (id === "flare") { if (u.learned.has("lit")) u.lit = 8; for (const f of this.foes) if (this.alive(f) && f.state !== "back" && far(u, f) <= s.reach && this.sees(u, f)) { this.wake(f, u); f.dim = 4; if (u.learned.has("blind")) f.daze = 2.5; if (u.learned.has("wild")) this.mark(u, f, "burn", 2*u.st.times, 4); this.sting(u, f, 5*u.st.times, "flare"); } }
    return true;
  }
  rest(u, id) { u.cool[id] = SKILLS[id].cool*(u.st.gifts.has("quick") ? .85 : 1); }
  cant(u, t) { if (far(u, t) > RULES.reach) { this.note(u, "Too far away."); return true; } if (Math.abs(wrap(toward(u, t) - u.h)) > RULES.front) { this.note(u, "You need to face your target."); return true; } return false; }
  strike(u, dt) {                           // waits until the blow before it is through, then goes
    const t = u.target, id = u.next, s = SKILLS[id]; if (!this.alive(u) || !this.alive(t) || t.team !== "foe" || (u.nextT += dt) > 1.6) { u.next = null; return; } if (u.free > 0 || u.air || u.daze > 0) return; u.next = null; if (this.cant(u, t)) return;
    const w = WEAPONS[u.weapon], move = w.moves.find(m => m.name === s.move) ?? w.moves[0]; let times = s.times; if (id === "vein" && u.learned.has("price")) { times *= 2; const n = Math.min(u.hp - 1, Math.round(u.max*RULES.price)); if (n > 0) { u.hp -= n; this.say("pay", { who: u, amount: n, hp: u.hp }); } }
    this.rest(u, id); this.blow(u, t, move, id, times); u.cd = Math.max(u.cd, u.free + .15);
  }

  // ---- growing
  learn(u, id) { if (!(u = this.player(u)) || !u.learned) return false; const no = barred(u, id); if (no) { this.note(u, no); return false; } u.learned.add(id); this.refresh(u); this.say("grown", { to: u, skill: id }); return true; }
  unlearn(u) { if (!(u = this.player(u)) || !u.learned?.size) return false; if (this.engaged(u)) { this.note(u, "Not in the middle of a fight."); return false; } u.learned.clear(); u.next = null; u.brace = u.lit = 0; this.refresh(u); this.say("grown", { to: u }); return true; }
  gain(u, n) { if (u.level >= PEAK) return; u.xp += n; this.say("xp", { to: u, amount: n }); let up = false; while (u.level < PEAK && u.xp >= need(u.level)) { u.xp -= need(u.level); u.level++; up = true; } if (u.level >= PEAK) u.xp = 0; if (up) { this.refresh(u); u.hp = u.max; this.say("level", { who: u, level: u.level, hp: u.hp, max: u.max }); } }
  reward(f) {                               // everybody who did harm gets their share of the experience, and their own things
    const harm = new Map([...f.hate].filter(([p, n]) => n > 0 && p.learned && this.players.includes(p) && this.alive(p))), list = this.share(f, harm).filter(([p]) => p.learned && this.players.includes(p) && this.alive(p)), level = f.level ?? 1; f.loot = new Map(); f.stay = RULES.corpse;
    for (const [p, part] of list) {
      if (f.marks.some(m => m.by === p) && p.learned.has("harvest")) { this.mend(p, p.max*.15); for (const k in p.cool) if (k !== "stand") delete p.cool[k]; } if (p.st.gifts.has("feast")) this.mend(p, p.max*.12);
      const things = []; if (this.luck() < .6 || !p.kills) things.push(find(level, this.luck, p.kills ? 0 : 2)); if (this.luck() < .08) things.push(find(level, this.luck)); p.kills++;      // your very first kill always has something fine on it
      f.loot.set(p, { coins: 1 + Math.floor(this.luck()*(3 + 2*level)), things }); f.stay = RULES.linger; this.say("drop", { who: f, to: p }); this.gain(p, Math.max(1, Math.round(worth(level, p.level)*part)));
    }
  }
  loot(u, f) { u = this.player(u); f = this.find(f); if (!u || !this.alive(u) || !f?.loot?.has(u) || f.gone) return null; if (far(u, f) > 3.4) { this.note(u, "Too far away."); return null; } return f.loot.get(u); }
  grab(u, f, what) {                        // what = the number of the thing, "coins" or "all"
    u = this.player(u); f = this.find(f); const pile = this.loot(u, f); if (!pile) return false; const all = what === "all", got = { coins: 0, things: [] };
    if ((all || what === "coins") && pile.coins) { got.coins = pile.coins; u.coins += pile.coins; pile.coins = 0; }
    for (const i of all ? pile.things.map((_, i) => i).reverse() : Number.isInteger(what) && pile.things[what] ? [what] : []) { if (u.bag.length >= BAG) { this.note(u, "Your bag is full."); break; } const [t] = pile.things.splice(i, 1); u.bag.push(t); got.things.push(t); }
    if (!pile.coins && !pile.things.length) { f.loot.delete(u); if (!f.loot.size) f.stay = Math.max(RULES.corpse, f.t + 2.5); } if (got.coins || got.things.length) this.say("got", { to: u, ...got }); return true;
  }
  equip(u, i) {
    if (!(u = this.player(u)) || !u.gear || !this.alive(u) || !Number.isInteger(i) || !u.bag[i]) return false; const t = u.bag[i], s = KINDS[t.kind].slot, slot = s !== "ring" ? s : !u.gear.ring1 ? "ring1" : !u.gear.ring2 ? "ring2" : "ring1", old = u.gear[slot];
    if (old) u.bag[i] = old; else u.bag.splice(i, 1); u.gear[slot] = t; return this.changed(u, slot);
  }
  unequip(u, slot) { if (!(u = this.player(u)) || !u.gear || !this.alive(u) || !WORN.includes(slot) || !u.gear[slot]) return false; if (u.bag.length >= BAG) { this.note(u, "Your bag is full."); return false; } u.bag.push(u.gear[slot]); u.gear[slot] = null; return this.changed(u, slot); }
  changed(u, slot) { this.refresh(u); if (slot === "main") { u.next = null; if (u.weapon === "fists") u.brace = 0; if (u.attacking || this.engaged(u)) u.cd = WEAPONS[u.weapon].speed; } this.say("worn", { who: u, weapon: u.weapon, hp: u.hp, max: u.max }); return true; }
  discard(u, i) { if (!(u = this.player(u)) || !u.bag || !Number.isInteger(i) || !u.bag[i]) return false; u.bag.splice(i, 1); this.say("got", { to: u, coins: 0, things: [] }); return true; }

  // ---- enemies
  wake(f, who, alone) {
    if (f.state !== "home") return; f.state = "fight"; f.hate.set(who, 0); f.target = who; f.attacking = true; f.stuck = 0; f.cd = Math.max(f.cd, .5 + this.rnd()*.5); this.say("notice", { who: f });
    if (!alone) for (const o of this.foes) if (o !== f && o.state === "home" && o.aggro > 0 && far(f, o) < RULES.help) this.wake(o, who, true);
  }
  hated(f) { let best = null, top = -1; for (const [u, h] of f.hate) { const v = u === f.target ? h*1.1 + .1 : h; if (this.alive(u) && v > top) { top = v; best = u; } } return best; }   // whoever hurt it most; it only turns to somebody else who is clearly ahead
  forget(u) { for (const f of this.foes) if (f.hate.delete(u) && f.target === u) { f.target = this.hated(f); if (!f.target && f.state === "fight") this.giveUp(f); } }   // dead or gone
  giveUp(f) { f.marks = []; f.daze = f.dim = 0; f.state = "back"; f.attacking = false; f.hate.clear(); f.target = null; f.hp = f.max; f.t = 0; }
  walk(f, x, y, speed, dt) {                // straight at it, sliding along walls; stuck counts the time it gets nowhere
    const d = Math.hypot(x - f.x, y - f.y), step = Math.min(d, speed*dt), h = Math.atan2(x - f.x, y - f.y) + (f.round || 0), ox = f.x, oy = f.y; this.turn(f, h, dt, 9);
    const n = Math.max(1, Math.ceil(step/.12)); for (let i = 0; i < n; i++) { f.x += Math.sin(h)*step/n; f.y += Math.cos(h)*step/n; this.map.push(f, this.map.gz(f.x, f.y), .3); } const got = Math.hypot(f.x - ox, f.y - oy); f.speed = got/dt;
    if (got < step*.35 && step > 1e-4) { f.stuck = (f.stuck || 0) + dt; if (!f.round) f.round = (this.rnd() < .5 ? -1 : 1)*1.35; f.roundt = .7; } else f.stuck = Math.max(0, (f.stuck || 0) - dt*.5);
    if (f.round && (f.roundt -= dt) < 0) f.round = 0; return d - step;
  }
  turn(f, h, dt, rate) { const d = wrap(h - f.h); f.h = wrap(f.h + Math.sign(d)*Math.min(Math.abs(d), rate*dt)); }
  think(f, dt) {
    f.speed = 0;
    if (f.state === "dead") { f.t += dt; const stay = f.stay ?? RULES.corpse; f.sink = Math.max(0, Math.min(1, (f.t - stay)/RULES.sink)); if (!f.gone && f.sink >= 1) { f.gone = true; for (const p of this.players) if (p.target === f) this.target(p, null); this.say("gone", { who: f }); }
      if (f.t > stay + RULES.away) { f.loot = null; f.stay = undefined; if (this.keepUp && this.players.length) this.raise(f, Math.max(f.first, Math.round(this.players.reduce((a, p) => a + (p.level ?? 1), 0)/this.players.length) + Math.floor(this.luck()*3) - 1)); Object.assign(f, { x: f.sx, y: f.sy, hp: f.max, state: "home", gone: false, sink: 0, target: null, wait: 3, stuck: 0, goal: null }); this.say("return", { who: f }); } return; }
    if (f.daze > 0) return;
    if (f.state === "fight") {
      const m = f.target, d = m ? far(f, m) : 0; if (!this.alive(m) || Math.hypot(f.x - f.sx, f.y - f.sy) > RULES.leash || f.stuck > 4) return this.giveUp(f);
      const close = m.weapon === "fists" ? RULES.closeFists : RULES.close; f.still = Math.hypot(m.x - (f.mx ?? m.x), m.y - (f.my ?? m.y)) < .3*dt ? (f.still || 0) + dt : 0; f.mx = m.x; f.my = m.y; f.chase = d > (f.chase ? close : f.still > .35 ? close + .12 : RULES.close + .45);   // follows loosely while you move, steps in once you stand
      if (f.chase) { const k = 1 - close*.96/d; this.walk(f, f.x + (m.x - f.x)*k, f.y + (m.y - f.y)*k, RULES.run, dt); } else { this.turn(f, toward(f, m), dt, 8); f.stuck = 0; } return; }
    if (f.state === "back") { f.t += dt; const left = this.walk(f, f.sx, f.sy, RULES.run, dt); if (f.t > 12) { f.x = f.sx; f.y = f.sy; } if (left < .1 || f.t > 12) { f.state = "home"; f.wait = 2; f.goal = null; f.stuck = 0; } return; }
    if (f.aggro > 0) { let m = null, d = f.aggro; for (const p of this.players) if (this.alive(p) && far(f, p) < d && this.sees(f, p)) { m = p; d = far(f, p); } if (m) return this.wake(f, m); }   // the nearest one it can see
    if (f.goal) { if (this.walk(f, ...f.goal, RULES.walk, dt) < .05 || f.stuck > .5) { f.goal = null; f.stuck = 0; f.wait = 2.5 + this.rnd()*5; } } else if ((f.wait -= dt) < 0) { const a = this.rnd()*6.283, r = RULES.stroll*Math.sqrt(this.rnd()); f.goal = [f.sx + Math.sin(a)*r, f.sy + Math.cos(a)*r]; }
  }
  spread(dt) { const L = this.foes; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!this.alive(a) || !this.alive(b)) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 1) continue; if (d < 1e-3) { dx = Math.cos(i); dy = Math.sin(i); d = 1; }
    const k = Math.min(1, dt*7)*(1 - d)/2/d; a.x -= dx*k; a.y -= dy*k; b.x += dx*k; b.y += dy*k; } }   // nobody stands inside anybody
}
