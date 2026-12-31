// The fighting rules, and nothing about how it looks: no drawing, no sound, no browser. A server can run this file as it is.
// Blender-style coordinates (x right, y away). Heading h points along (sin h, cos h).
import { push, blocked, gz } from "./solids.js"; import { SKILLS, NODES, KINDS, TOP as PEAK, BAG, WORN, PLACES, need, worth, find, hoard, load, known, asleep, onShield, barred, lost, colours, carry, place, special, vowed } from "./growth.js"; import { powers, View, CAST, ROOM, fresh } from "./powers.js";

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
// shields. parry: with this kind you can parry, at the right moment. block: this part of the blows from the front is softened to half
export const SHIELDS = { buckler: { name: "Arm shield", block: .15, parry: true } };
const CHAIN = { cross: .56, jab: .34, slash: .84, slashb: .66, stab: .76 };   // how long a move goes on before the next can follow without cutting it short
const FREELY = new Set(["parry", "counter", "brace", "stand"]);      // abilities that never wait for the breath after another one
export const WANES = ["free", "breath", "brace", "lit", "stand", "rush", "open", "daze", "held", "weak", "broke", "marked"];      // things that wear off: busy with a blow, out of breath after an ability; of players: bracing, lit blade, last stand, red mist, may strike back after a parry; of enemies: dazed, held fast, hits softer, takes more, somebody's quarry
export const RULES = {
  reach: 2.9, front: 70*Math.PI/180,      // how far a blow reaches (middle to middle) and how squarely you must face
  miss: .05, dodge: .05, crit: .07, critTimes: 2, soft: .5,   // dodging and blocking only what you can see coming; soft: what is left of a blow a shield takes
  parry: { up: .07, down: .42, stumble: 1.5, open: 3, late: .25 },   // the shield is in the way from .. to .. seconds after the key; how long the other one stumbles, how long you may strike back, and how much delay of the line is made up for at most
  close: 1.5, closeFists: 1.2, run: 7, walk: 1.6, stroll: 2.4, leash: 21, help: 4.5,   // enemies: where they stop, speeds, how far they wander, when they give up, who comes to help
  above: { miss: .02, most: .4, harm: .04, steep: 3, more: 3 },   // for every level they are above you: so much more of what you strike misses, and so much harder they hit. Every level beyond the third (steep) counts as much as four (more: three on top)
  wary: .5, wariest: 14, least: 3, asleep: 110,   // for every level they are above you they notice you from so much further away, up to .., at least from ..; with nobody that near they do nothing at all
  calm: 5, tick: 2, heal: .06,            // for players without skills: this long after the last blow they start to heal, every tick, this part of their health. Everybody else: powers.js
  chest: 2.8,                             // so near one has to stand to open a chest
  linger: 60, aid: 30, guard: 10, busy: .5, breath: 1.2,       // a body with something on it lies this long; so far you can help a friend; so far a Keeper stands in for one; so long an ability keeps your hands busy; so long after one ability before the next
  corpse: 14, sink: 2.5, away: 12,        // a body lies, sinks, and its owner is back after this long
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z === undefined || b.z === undefined ? 0 : a.z - b.z),      // gap: up and down count too, for whoever has a height
  toward = (a, b) => Math.atan2(b.x - a.x, b.y - a.y);
const above = (a, b) => { const n = Math.max(0, (a.level ?? 1) - (b.level ?? 1)); return n + RULES.above.more*Math.max(0, n - RULES.above.steep); };      // how far a stands above b, in levels, the far ones counted more than once
const isUnit = v => !!v && typeof v === "object" && "team" in v;
// an event with numbers instead of people, ready to send. A note has "to": only that player may see it
export const plain = ({ type, ...e }) => { if (type === "note") return { type, to: e.who.id, text: e.text }; const o = { type }; for (const k in e) o[k] = isUnit(e[k]) ? e[k].id : e[k]; return o; };

// events that are nobody's business but the player's they happen to (to, or who in pay)
export const PRIVATE = new Set(["note", "xp", "got", "drop", "grown", "pay", "wind"]);
const byHarm = (f, harm) => { const all = [...harm.values()].reduce((a, n) => a + n, 0); return [...harm].filter(([, n]) => n > 0).map(([p, n]) => [p, n/all]); };

export class Fight {
  // One Fight is one place. alone: one player is there from the start and is called me (the test page). A server passes alone: false and calls add and remove
  // map: { push, blocked, gz } of that place, the test island if left out. Everybody has a number: players bring theirs (1 to 59999), enemies and folk count from firstId
  constructor({ rnd = Math.random, start = { x: 0, y: 0, h: 0 }, foes = [], folk = [], chests = [], alone = true, map = { push, blocked, gz }, firstId = 60000, saved, grows = false, keepUp = false, luck = rnd, share = byHarm, friends = () => [], away = RULES.away } = {}) {
    // friends(player): the others of their group who are here. foes: { x, y, weapon, level, .. }; stroll: how far one wanders from its spot (0 = stands there, looking towards face); patrol: [[x, y], ..] = walks from point to point instead; away: s until it is back
    // grows: players have levels, skills and things, enemies leave something behind (growth.js). luck: the dice for that, if they should be others than rnd. share(enemy, harm) says who is rewarded: harm = Map of player and damage done, answer = [[player, part of the experience 0..1]]. keepUp: enemies who come back are about as strong as the players
    this.grows = grows; this.away = away; this.keepUp = keepUp; this.luck = luck; this.share = share; this.friends = friends;
    this.rnd = rnd; this.start = start; this.map = map; this.units = new Map(); this.time = 0; this.flying = []; this.plans = []; this.events = []; this.noted = new WeakMap(); this.players = []; this.ids = 0; this.nextId = firstId;
    const unit = this.unit = (team, u) => this.enter({ id: team === "player" ? this.freeId() : this.nextId++, team, name: "", weapon: "fists", hp: 1, max: 1, h: 0, speed: 0, cd: 0, n: 0, attacking: false, target: null, air: false, ...u });
    this.me = alone ? this.add({ name: "You", saved }) : null;
    this.foes = foes.map(f => unit("foe", { hate: new Map(), hp: 42, max: 42, might: .58, pace: 1.1 + rnd()*.15, aggro: 7.5, state: "home", wait: 1 + rnd()*4, sx: f.x, sy: f.y, h: rnd()*6.28, sink: 0, gone: false, ...f })); for (const f of this.foes) { f.first = f.level ?? 1; if (f.level) this.raise(f, f.level); }
    this.folk = []; for (const f of folk) this.addFolk(f);
    this.chests = chests.map((c, no) => ({ level: 1, ...c, id: "c" + no, no, chest: true, name: "Chest", open: false, loot: new Map(), got: new Map() }));      // loot: what still lies in it for whom; got: the same by the key of the player, so that nobody finds something twice
  }
  raise(f, level) { const was = f.level ?? 1; f.level = level; if (level === 1 && was === 1) return; const k = level - 1; f.max = Math.round(42*(1 + .38*k + .03*k*k)); f.hp = f.max; f.might = .58*(1 + .28*k); }   // an enemy of this level. An even fight costs a fifth to a third of your health at every level (tests/life.test.js, work/tune.mjs)
  enter(u) { if (this.units.has(u.id)) throw new Error("number already in use: " + u.id); this.units.set(u.id, u); return u; }
  freeId() { do this.ids++; while (this.units.has(this.ids)); return this.ids; }
  find(v) { const u = this.units.get(isUnit(v) ? v.id : v); return u && (!isUnit(v) || u === v) ? u : null; }   // a number or a person; null for anything that isn't here
  player(v) { const u = this.find(v); return u?.team === "player" ? u : null; }
  add(u = {}) { const { id, saved, ...rest } = u, p = this.unit("player", { hp: 80, max: 80, ...this.start, quiet: 99, tick: 0, ...rest, ...(id == null ? {} : { id }), weapon: Object.hasOwn(WEAPONS, u.weapon) ? u.weapon : "fists" }); if (this.grows) { Object.assign(p, load(saved), { own: fresh(), shell: 0, fires: [], snare: null, views: new Map() }); p.pw = powers(p, this.sight(p)); const { hp, max } = p; this.refresh(p); if (u.max) Object.assign(p, { hp, max }); else p.hp = p.max; } this.players.push(p); return p; }
  refresh(u) { u.pw.refresh(); u.panes = colours(u); u.weapon = u.gear.main?.kind ?? "fists"; u.shield = u.gear.off?.kind ?? null; }   // after anything worn or learned has changed
  addFolk(u) { const f = this.unit("folk", { hp: 50, max: 50, ...u }); this.folk.push(f); return f; }   // peaceful people: can be picked, not attacked
  remove(v) { const u = this.player(v); if (!u) return false; this.units.delete(u.id); this.players = this.players.filter(p => p !== u); this.flying = this.flying.filter(b => b.by !== u && b.to !== u); this.plans = this.plans.filter(q => q.u !== u); this.events = this.events.filter(e => e.type === "open" || e.who !== u && e.by !== u && e.to !== u); this.forget(u); for (const f of this.foes) { f.loot?.delete(u); if (f.hunter === u) f.hunter = null; } for (const c of this.chests) c.loot.delete(u); for (const p of this.players) if (p.target === u) this.target(p, null); return true; }
  say(type, o) { if ("hp" in o) o.hp = Math.ceil(o.hp); const e = { type, ...o, ...(this.ago > .001 ? { ago: +this.ago.toFixed(3) } : {}) }; this.events.push(e); return e; }          // ago: it happened so long before the step that tells it
  note(who, text) { let n = this.noted.get(who); if (!n) this.noted.set(who, n = {}); if ((n[text] ?? -9) < this.time - 1.6) { n[text] = this.time; this.say("note", { who, text }); } }   // only that player gets to read it
  alive(u) { return !!u && u.hp > 0 && !u.gone; }
  engaged(u) { return this.foes.some(f => f.state === "fight" && f.hate.has(u)); }

  // ---- what a player can do. Safe with rubbish: people who aren't here, weapons that don't exist, numbers that aren't numbers
  wield(u, weapon) { if (!(u = this.player(u)) || !Object.hasOwn(WEAPONS, weapon) || u.weapon === weapon) return; if (u.gear) { if (weapon === "fists") return this.unequip(u, "main"); const i = u.bag.findIndex(q => q.kind === weapon); if (i >= 0) this.equip(u, i); return; } u.weapon = weapon; if (u.attacking || this.engaged(u)) u.cd = this.beat(u); }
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
    Object.assign(m, this.start, { hp: m.max, attacking: false, target: null, cd: 0, quiet: 99, speed: 0, air: false, next: null, guard: null, ...Object.fromEntries(WANES.map(k => [k, 0])) }); if (m.pw) Object.assign(m, { own: { ...fresh(), wind: m.own.wind }, shell: 0, fires: [], snare: null, hp: m.pw.top() }); this.say("revive", { who: m, x, y, z, h }); return true;
  }
  sees(a, b) { const { blocked, gz } = this.map, d = far(a, b), n = Math.ceil(d/.5); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x)*i/n, y = a.y + (b.y - a.y)*i/n; if (blocked(x, y, gz(x, y) + 1.5)) return false; } return true; }

  // ---- one step of time
  step(dt) {
    this.time += dt;
    for (const f of this.foes) { f.z = this.map.gz(f.x, f.y); const { x, y } = f; if (f.state !== "home" || this.players.some(p => far(f, p) < RULES.asleep)) this.think(f, dt); else f.speed = 0; if (f.held > 0 && this.alive(f)) { f.x = x; f.y = y; f.speed = f.stuck = 0; } }      // held fast: it may turn and strike, but it stays where it is
    this.spread(dt);
    for (const list of [this.players, this.foes]) for (const u of list) for (const k of WANES) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt);
    if (this.grows) for (const u of this.players) { for (const k in u.cool) if ((u.cool[k] -= dt) <= 0) delete u.cool[k]; if (u.next) this.strike(u, dt); }
    if (this.plans.length) { const due = this.plans.filter(q => q.at <= this.time + 1e-9); if (due.length) { this.plans = this.plans.filter(q => !due.includes(q)); for (const q of due) { this.ago = Math.max(0, this.time - q.at); if (this.alive(q.u)) q.run(); this.ago = 0; } } }
    for (const u of this.players) this.swing(u, dt); for (const u of this.foes) this.swing(u, dt);
    for (const b of this.flying) if (b.fresh) b.fresh = false; else if ((b.t -= dt) <= 1e-9) { if (b.at === undefined) { b.at = this.time + Math.min(0, b.t); b.came = this.alive(b.by); const wait = b.came ? this.awaited(b.to) : 0; if (wait > 0 && (b.t += wait) > 1e-9) continue; } this.ago = this.time - b.at; this.land(b); this.ago = 0; } this.flying = this.flying.filter(b => b.t > 1e-9);
    for (const m of this.players) this.heal(m, dt);
    if (this.grows) this.wounds();
    const out = this.events; this.events = []; return out;
  }
  heal(m, dt) {                             // slowly, once nobody is after you
    const fight = this.engaged(m); m.quiet = fight ? 0 : m.quiet + dt;
    if (m.pw) { const moves = m.air || Math.hypot(m.x - (m.px ?? m.x), m.y - (m.py ?? m.y)) > .15*dt; m.px = m.x; m.py = m.y; return m.pw.step(dt, { fight, calm: m.quiet, moves }); }
    if (m.hp > 0 && m.hp < m.max && m.quiet > RULES.calm) { if ((m.tick += dt) >= RULES.tick) { m.tick -= RULES.tick; m.hp = Math.min(m.max, m.hp + Math.ceil(m.max*RULES.heal)); } } else m.tick = 0;
  }
  wounds() { for (const f of this.foes) f.bleed = f.burn = 0; for (const p of this.players) for (const [f, m] of p.views) { if (m.bleed > f.bleed) f.bleed = m.bleed; if (m.burn > f.burn) f.burn = m.burn; } }      // what everybody sees: is it bleeding, is it burning, and how much longer. Whose wounds they are, only the views know
  // what a player's skills know of the world, and how what they do gets into it (powers.js)
  view(u, f) { let m = u.views.get(f); if (!m) u.views.set(f, m = new View(f)); return m; }
  sight(u) {
    const near = (f, d) => this.alive(f) && f.state !== "back" && gap(u, f) - (f.rad ?? ROOM) < d;
    return {
      within: d => this.foes.filter(f => near(f, d) && this.sees(u, f)).map(f => this.view(u, f)), round: (at, d) => this.foes.filter(f => this.alive(f) && f.state !== "back" && gap(at, f) < d).map(f => this.view(u, f)),
      near: (m, d) => this.foes.filter(f => f !== m.f && this.alive(f) && f.state !== "back" && gap(m.f, f) < d && this.sees(m.f, f)).sort((a, b) => gap(m.f, a) - gap(m.f, b)).map(f => this.view(u, f)),
      far: m => Math.max(0, gap(u, m.f) - (m.f.rad ?? ROOM)), front: m => this.faces(u, m.f), unaware: m => m.unseen || (m.f.state !== "fight" && m.f.state !== "back"), target: () => u.target?.team === "foe" ? this.view(u, u.target) : null, roll: () => this.rnd(), special: () => special(u.gear.main),
      friends: d => this.friends(u).filter(q => this.alive(q) && gap(u, q) < d), healed: (to, n, shell = 0) => { n = Math.round(n); shell = Math.round(shell); if (n || shell) this.say("heal", { who: to, by: u, amount: n, hp: to.hp, ...(shell ? { shell } : {}) }); }, pay: n => { n = Math.min(Math.round(n), Math.ceil(u.hp) - 1); if (n > 0) { u.hp = Math.max(1, u.hp - n); this.say("pay", { who: u, amount: n, hp: u.hp }); } },
      lose: (m, n, kind) => this.lose(u, m, n, kind), stun: (m, t) => this.stun(m.f, t), hold: (m, t, at) => { m.f.held = Math.max(m.f.held ?? 0, t); this.wake(m.f, u); this.say("sprung", { who: m.f, x: at.x, y: at.y, z: at.z, lasts: +t.toFixed(2) }); }, mark: (m, t) => { m.f.marked = t; m.f.hunter = u; this.wake(m.f, u); },
      call: m => { const f = m.f; this.wake(f, u, true); if (f.state !== "fight") return; f.hate.set(u, 1 + 1.15*Math.max(0, ...f.hate.values())); f.target = u; }, leap: (a, b, then) => { const t = gap(a.f, b.f)/CAST.cinder.flies; this.say("leap", { who: u, from: a.f, to: b.f, skill: "cinder" }); this.after(u, t, () => { if (this.alive(b.f) && b.f.state !== "back") this.with(u, "cinder", then); }); },
    };
  }
  after(u, t, run) { this.plans.push({ u, at: this.time + (this.ago ? -this.ago : 0) + t, run }); }          // something a player began and that happens a moment later. Whoever is dead by then doesn't finish it
  with(u, skill, run, blow = false) { const was = this.how; this.how = { skill, blow }; try { run(); } finally { this.how = was; } }          // while this runs, everything that is hurt was hurt by that ability
  /** an enemy loses health through a player: by the blow that lands right now, or by fire, a wound, something thrown */
  lose(u, m, n, kind) {
    const f = m.f; if (!this.alive(f) || f.state === "back") return 0; n = this.hurt(f, Math.max(1, Math.round(n))); const { skill, blow } = this.how ?? {}, wound = kind === "bleed" || kind === "fire" || kind === "thorns"; this.wake(f, u);
    this.say(blow && !wound ? "land" : "tick", { by: u, to: f, kind, amount: n, hp: f.hp, ...(skill ? { skill } : {}) }); this.felt(u, f, n); if (f.hp <= 0) this.fall(f, u); return n;
  }
  stun(f, t) { if (!this.alive(f) || f.state === "back") return; f.daze = Math.max(f.daze ?? 0, t); f.cd = Math.max(f.cd, t + .25); f.speed = 0; this.flying = this.flying.filter(b => b.by !== f || b.at !== undefined); this.say("stumble", { who: f, again: this.comes(f) }); }      // whoever stands dazed doesn't finish the blow they had begun
  comes(u) { const L = WEAPONS[u.weapon].moves; return +(Math.max(0, u.cd) + L[u.n % L.length].lands).toFixed(2); }          // so many seconds until its next blow would land, if it can reach you by then. The page shows it coming over the enemy's head
  /** seconds from one blow to the next: the weapon's, made shorter or longer by what a player has lit and used. Enemies are a little slower and never quite regular */
  beat(u) { return WEAPONS[u.weapon].speed*(u.pw ? u.pw.pace() : u.pace ? u.pace*(.94 + this.rnd()*.12) : 1); }
  swing(u, dt) {                            // the weapon timer always runs down; a blow starts when it is empty and the target can be hit
    u.cd -= dt; const late = u.cd > -dt ? u.cd : 0; if (u.cd > 0) return; u.cd = Math.max(u.cd, -dt); if (u.free > 0 || u.daze > 0) return;
    const t = u.target; if (!u.attacking || !this.alive(u)) return; if (!this.alive(t)) { u.attacking = false; return; }
    if (gap(u, t) > RULES.reach) { if (u.team === "player") this.note(u, "Too far away."); return; }
    if (Math.abs(wrap(toward(u, t) - u.h)) > RULES.front) { if (u.team === "player") this.note(u, "You need to face your target."); return; }
    if (u.air) return;                      // no blow starts in the air
    const w = WEAPONS[u.weapon]; const said = this.blow(u, t, w.moves[u.n++ % w.moves.length]); u.cd = this.beat(u) + late; if (u.team === "foe") said.again = this.comes(u);
  }
  // whoever could still parry sees the blow a little later than it happens here, and the key takes its time to arrive: the blow waits for that long (late, told by the server) before it counts
  awaited(u) { return u.late > 0 && this.canParry(u) && !(u.cool.parry > 0) ? Math.min(u.late, RULES.parry.late) : 0; }
  canParry(u) { return this.alive(u) && !!u.cool && !!SHIELDS[u.shield]?.parry && u.weapon !== "fists"; }
  sees_(u, by) { return Math.abs(wrap(toward(u, by) - u.h)) < Math.PI/2; }
  faces(u, t) { return Math.abs(wrap(toward(u, t) - u.h)) < RULES.front; }
  parries(u, by, at) { const { up, down } = RULES.parry; return u.guard != null && this.canParry(u) && at - u.guard >= up - 1e-6 && at - u.guard <= down*(u.st?.parry ?? 1) + 1e-6 && this.sees_(u, by); }
  // whether it meets anything is decided now, felt when it lands. How hard a player hits is decided only then: by that time the wounds and dazes of others may have changed it
  blow(u, t, move, skill, times = 1, sure = false) {
    const kind = sure ? "hit" : this.outcome(u, t), st = u.st, a = st?.arms ?? u.arms ?? WEAPONS[u.weapon], roll = a.min + Math.floor(this.rnd()*(a.max - a.min + 1));
    const amount = !["hit", "crit", "block"].includes(kind) ? 0 : u.pw ? 1 : Math.max(1, Math.round(roll*(u.might ?? 1)*(u.team === "foe" ? 1 + RULES.above.harm*above(u, t) : 1)*(kind === "crit" ? RULES.critTimes : kind === "block" && !t.pw ? RULES.soft : 1)*times));
    if (this.grows) u.free = (CHAIN[move.name] ?? .8) + Math.max(0, move.lands - (LANDS[move.name] ?? move.lands));
    this.flying.push({ fresh: true, t: move.lands, by: u, to: t, kind, amount, skill, sure, unseen: t.team === "foe" && t.state !== "fight" && t.state !== "back" }); const said = this.say("swing", { by: u, to: t, move: move.name, lands: move.lands, kind, ...(skill ? { skill } : {}) });
    if (t.team === "foe") this.wake(t, u); if (u.team === "player") u.quiet = 0; return said;
  }
  outcome(u, t) {                           // one roll decides
    let r = this.rnd(); const sees = Math.abs(wrap(toward(t, u) - t.h)) < Math.PI/2, back = t.state === "back", over = above(t, u);
    for (const [kind, chance] of [["miss", RULES.miss + Math.min(RULES.above.most, over*RULES.above.miss)], ["dodge", (sees && !back ? RULES.dodge : 0) + (t.st?.dodge ?? 0)], ["block", sees && !back ? t.st?.block ?? 0 : 0], ["crit", u.pw ? 0 : RULES.crit]]) if ((r -= chance) < 0) return kind; return "hit";
  }
  land({ by, to, kind, amount, skill, sure, unseen, at = this.time, came = this.alive(by) }) {          // came: whoever struck was alive when the blow arrived. If it only waited since then, it counts
    if (!this.alive(to) || !came) return; if (to.state === "back") kind = "evade", amount = 0; else if (this.parries(to, by, at)) return this.parried(to, by, skill);
    if (amount && by.pw && to.team === "foe") { const m = this.view(by, to); m.unseen = unseen; this.with(by, skill, () => skill ? by.pw.use[skill](m) : by.pw.strike(m, 1, { sure }), true); m.unseen = false; return; }
    if (amount && to.pw) return this.struck(to, by, kind, amount, skill);
    amount = this.hurt(to, amount); this.say("land", { by, to, kind, amount, hp: to.hp, ...(skill ? { skill } : {}) }); this.felt(by, to, amount); if (kind === "miss" || kind === "dodge") to.pw?.missed(); if (to.hp <= 0) this.fall(to, by);
  }
  struck(u, by, kind, amount, skill) {      // a blow comes down on a player: what their skills and shield leave of it, and what a Keeper beside them takes
    const keeper = this.friends(u).filter(q => q.pw && this.alive(q) && q.learned.has("v_keeper") && gap(q, u) < RULES.guard).sort((a, b) => gap(a, u) - gap(b, u))[0], part = keeper ? .25*vowed(keeper, "v_keeper") : 0, m = by.team === "foe" ? this.view(u, by) : null;
    const r = u.pw.hurt(m, amount*(1 - part), { front: this.sees_(u, by), soft: kind === "block" }); this.say("land", { by, to: u, kind, amount: r.n, hp: Math.max(0, u.hp), ...(r.soft ? { soft: r.soft } : {}), ...(r.held ? { held: r.held } : {}), ...(skill ? { skill } : {}) }); this.felt(by, u, r.n);
    if (part) { const k = keeper.pw.carry(amount*part); this.say("tick", { by, to: keeper, kind: "kept", amount: k.n, hp: Math.max(0, keeper.hp) }); this.felt(by, keeper, 0); if (keeper.hp <= 0) this.fall(keeper, by); }
    if (u.hp <= 0) this.fall(u, by); else if (u.pw.notYet()) this.say("wind", { who: u }); if (m && r.back >= .5 && u.hp > 0 && this.alive(by)) this.lose(u, m, r.back, "thorns");      // the blow that kills you is not thrown back
  }
  parried(to, by, skill) {                  // the blow does nothing, whoever struck it stumbles, and you may strike back
    const { stumble, open } = RULES.parry, up = this.alive(by); if (up) { to.open = open; to.openTo = by; } to.free = Math.min(to.free ?? 0, .45); to.pw?.parried(); this.say("land", { by, to, kind: "parry", amount: 0, hp: to.hp, ...(skill ? { skill } : {}) }); this.felt(by, to, 0);
    if (!up) return; by.daze = Math.max(by.daze ?? 0, stumble); by.cd = Math.max(by.cd, stumble + .25); by.speed = 0; this.say("stumble", { who: by, ...(by.team === "foe" ? { again: this.comes(by) } : {}) });
  }
  hurt(to, amount) { to.hp = Math.max(0, to.hp - amount); return amount; }
  felt(by, to, amount) {
    if (to.team === "player") { to.quiet = 0; if (!this.alive(to.target) && this.alive(by)) this.target(to, by); }
    else if (to.state === "fight") { if (this.alive(by)) to.hate.set(by, (to.hate.get(by) || 0) + amount); to.target = this.hated(to); }      // the dead are nobody's enemy, even if a wound of theirs still bleeds
  }
  fall(to, by) {
    to.attacking = false; to.speed = 0; const near = new Set(by?.pw ? [by] : []); if (to.team === "foe") { to.state = "dead"; to.t = 0; if (this.grows) { for (const p of this.players) if (p.views?.get(to)?.hurts || to.hate.get(p) > 0) near.add(p); this.reward(to); } to.hate.clear(); } to.next = null; to.hp = 0;
    this.say("die", { who: to, by }); if (to.team === "player") { this.forget(to); if (to.pw) Object.assign(to, { shell: 0, fires: [], snare: null }); to.views?.clear(); }
    for (const p of this.players) { if (p.target === to) { p.attacking = false; if (to.team === "foe") this.target(p, null); } if (p.openTo === to) { p.open = 0; p.openTo = null; } }          // nobody left to strike back at, and nobody keeps a dead enemy as their target. Whoever wants the body clicks it
    if (to.team !== "foe") return; if (to.marked > 0 && to.hunter) for (const k in to.hunter.cool) if (k !== "quarry") delete to.hunter.cool[k]; for (const p of near) if (p.pw && this.alive(p)) p.pw.dies(this.view(p, to)); for (const k of WANES) to[k] = 0; to.hunter = null;      // last of all, because the fire of the dead may light the next one
  }
  // harm without a blow of its own. The skills have lose() for it; this is for everything else that hurts, and for the tests
  sting(by, to, amount, kind) { if (!this.alive(to) || to.state === "back") return; amount = this.hurt(to, Math.max(1, Math.round(amount))); this.say("tick", { by, to, kind, amount, hp: to.hp }); this.felt(by, to, amount); if (to.hp <= 0) this.fall(to, by); }

  // ---- abilities
  use(u, id) {
    if (!(u = this.player(u)) || !u.learned || !this.alive(u)) return false; if (id === "special") return this.unleash(u); if (!Object.hasOwn(SKILLS, id) || !(known(u).includes(id) || onShield(u) === id)) return false; const s = SKILLS[id], no = text => { this.note(u, text); return false; };
    if (asleep(u, id) && s.way) return no("Your vow lets it sleep."); if (u.cool[id] > 0) return no("Not ready yet."); if (s.armed && u.weapon === "fists") return no("You need a weapon in your hand for that.");
    if (id === "parry") return this.guard(u); if (id === "counter") { if (!this.alive(u.openTo)) { u.open = 0; return false; } if (u.target !== u.openTo) this.target(u, u.openTo); }
    if (s.strike) { if (!u.attacking) this.attack(u, true); if (!u.attacking || this.cant(u, u.target)) return false; const why = u.pw.refuse(id, this.view(u, u.target)); if (why) return no(why); u.next = id; u.nextT = 0; return true; }
    if (s.far) { if (!u.target || (u.target.team === "foe" && !this.alive(u.target))) this.nextTarget(u, u.h, s.far); const why = this.beyond(u, u.target, s.far); if (why) return no(why); }
    const to = id === "mend" || id === "ward" ? this.friend(u) : u; if (!to) return false; const why = u.pw.refuse(id, null); if (why) return no(why);
    if (!FREELY.has(id) && (u.breath > 0 || (!["mend", "ward", "dawn"].includes(id) && this.flying.some(b => b.by === u)))) { u.next = id; u.nextT = 0; return true; } this.cast(u, id, to); return true;          // a blow that is still on its way comes down first, or the figure would do two things at once. Help never waits
  }
  friend(u) { const t = u.target; if (!t?.pw || t === u) return u; if (!this.alive(t)) { this.note(u, "It is too late for that."); return null; } if (gap(u, t) > RULES.aid) { this.note(u, "Too far away."); return null; } if (!this.sees(u, t)) { this.note(u, "Something stands in the way."); return null; } return t; }
  beyond(u, t, d) { return !t ? "You have no target." : t.team !== "foe" ? "You can't attack a friend." : !this.alive(t) ? "Your target is dead." : gap(u, t) - (t.rad ?? ROOM) > d ? "Too far away." : !this.faces(u, t) ? "You need to face your target." : !this.sees(u, t) ? "Something stands in the way." : null; }
  // everything that is no blow with the weapon: you begin it now, and it happens when your figure has done its part and what you threw has arrived
  cast(u, id, to = u) {
    const s = SKILLS[id], c = CAST[id], t = s.far ? u.target : null, P = u.pw, spot = { x: u.x, y: u.y, z: u.z ?? this.map.gz(u.x, u.y) }, alive = () => this.alive(t) && t.state !== "back"; this.rest(u, id); P.begin(id); if (u.hp > 0 && s.way) u.quiet = 0; if (c.at > 0) { u.free = Math.max(u.free ?? 0, RULES.busy); u.cd = Math.max(u.cd, RULES.busy); }
    this.say("use", { who: u, skill: id, ...(t ? { to: t } : to !== u ? { to } : {}), ...(c.flies && u.learned.has("second") && id === "knife" ? { twice: true } : {}) });
    const go = run => this.with(u, id, run, id === "quake"); if (c.flies) { const one = (wait, part) => this.after(u, wait + gap(u, t)/c.flies, () => { if (alive()) go(() => P.use[id](this.view(u, t), null, part)); }); one(c.at, 1); if (id === "knife" && u.learned.has("second")) one(c.at + c.again, .5); return; }
    if (id === "star") { let at = { x: t.x, y: t.y, z: t.z ?? this.map.gz(t.x, t.y) }; return this.after(u, c.at, () => { if (!t.gone) at = { x: t.x, y: t.y, z: t.z ?? at.z }; go(() => P.use.star(at)); }); }          // it comes down where they are by then
    const run = () => { if (t && !alive()) return; go(() => P.use[id](id === "snare" ? spot : t ? this.view(u, t) : null, to)); }; if (c.at) this.after(u, c.at, () => { if (id === "snare") Object.assign(spot, { x: u.x, y: u.y, z: u.z ?? spot.z }); if (this.alive(to)) run(); }); else run();
  }
  // the special attack of the weapon in your hand, on a key of its own
  unleash(u) {
    const s = special(u.gear?.main); if (!s) { this.note(u, u.gear?.main ? "This weapon has no special attack." : "You have no weapon in your hand."); return false; } const key = "special_" + s.id; if (u.cool[key] > 0) { this.note(u, "Not ready yet."); return false; } if (u.breath > 0 || this.flying.some(b => b.by === u)) { u.next = "special"; u.nextT = 0; return true; }
    const hits = () => this.foes.filter(f => this.alive(f) && f.state !== "back" && gap(u, f) - (f.rad ?? ROOM) < s.reach && (s.around || this.faces(u, f)) && this.sees(u, f)); if (!hits().length) { this.note(u, s.around ? "There is nobody near enough." : "There is nobody in front of you."); return false; }
    u.cool[key] = u.pw.cool(key); u.breath = RULES.breath; u.quiet = 0; u.free = Math.max(u.free ?? 0, .9); u.cd = Math.max(u.cd, 1.1); this.say("use", { who: u, skill: s.id }); this.after(u, CAST.special.at, () => this.with(u, s.id, () => u.pw.use.special(s, hits().map(f => this.view(u, f))), true)); return true;
  }
  guard(u) {                                // up with the shield. A blow of your own that is still on its way is given up for it
    if (u.air || u.daze > 0) return false; this.rest(u, "parry"); u.guard = this.time - Math.min(u.late ?? 0, RULES.parry.late); u.next = null; u.free = Math.max(u.free ?? 0, .55); u.quiet = 0;
    const n = this.flying.length; this.flying = this.flying.filter(b => b.by !== u); if (this.flying.length < n) u.cd = Math.min(u.cd, .9); this.say("use", { who: u, skill: "parry" }); return true;
  }
  rest(u, id) { const c = u.pw.cool(id); if (c > 0) u.cool[id] = c; if (!FREELY.has(id)) u.breath = RULES.breath; }
  cant(u, t) { if (gap(u, t) > RULES.reach) { this.note(u, "Too far away."); return true; } if (Math.abs(wrap(toward(u, t) - u.h)) > RULES.front) { this.note(u, "You need to face your target."); return true; } return false; }
  strike(u, dt) {                           // waits until the blow before it is through, then goes
    const id = u.next, s = SKILLS[id]; if (!this.alive(u) || (u.nextT += dt) > 1.6) { u.next = null; return; } if (u.breath > 0 && !FREELY.has(id)) return; if (!s?.strike) { if (u.air && id === "quake" || this.flying.some(b => b.by === u)) return; u.next = null; this.use(u, id); return; }
    const t = id === "counter" ? u.openTo : u.target; if (!this.alive(t) || t.team !== "foe") { u.next = null; return; } if (u.free > 0 || u.air || u.daze > 0) return; u.next = null; if (this.cant(u, t)) return; const no = u.pw.refuse(id, this.view(u, t)); if (no) return this.note(u, no);
    const w = WEAPONS[u.weapon], move = w.moves.find(m => m.name === s.move) ?? w.moves[0], sure = id === "counter"; this.rest(u, id); if (sure) { if (!(u.open > 0)) return; u.open = 0; } this.blow(u, t, move, id, s.times, sure); u.cd = Math.max(u.cd, u.free + .15);
  }

  // ---- growing
  // light panes, one after the other: the page sends the whole way of the light. new abilities take a free place on the bar
  learn(u, ids) { if (!(u = this.player(u)) || !u.learned) return false; let last = null; const got = []; for (const id of [ids].flat().slice(0, 80)) { const no = barred(u, id); if (no) { if (!last) this.note(u, no); break; } u.learned.add(last = id); if (NODES[id].skill) got.push(NODES[id].skill); } if (!last) return false; carry(u, got); this.refresh(u); this.say("grown", { to: u, skill: last }); return true; }
  // take panes back, all of them if none are named, with everything the light no longer reaches. A frame that goes dark gives its glass back
  unlearn(u, ids) {
    if (!(u = this.player(u)) || !u.learned?.size) return false; if (this.engaged(u)) { this.note(u, "Not in the middle of a fight."); return false; } const was = u.learned, gone = ids === undefined ? [...was] : [ids].flat().filter(id => was.has(id)); if (!gone.length) return false;
    u.learned = new Set([...was].filter(id => !gone.includes(id))); for (const id of lost(u, "")) u.learned.delete(id); const back = Object.keys(u.glass).filter(k => !u.learned.has(k)); if (back.length > BAG - u.bag.length) { u.learned = was; this.note(u, "Your bag is too full for the glass in it."); return false; }
    for (const k of back) { u.bag.push(u.glass[k]); delete u.glass[k]; } return this.changedWindow(u);
  }
  // glass into a lit frame (n = its place in the bag) or out of it (n = null)
  pane(u, frame, n) {
    if (!(u = this.player(u)) || !u.learned || !Object.hasOwn(NODES, frame) || NODES[frame].kind !== "frame" || !u.learned.has(frame)) return false; if (this.engaged(u)) { this.note(u, "Not in the middle of a fight."); return false; } const old = u.glass[frame] ?? null;
    if (n === null) { if (!old) return false; if (u.bag.length >= BAG) { this.note(u, "Your bag is full."); return false; } u.bag.push(old); delete u.glass[frame]; } else { const g = Number.isInteger(n) ? u.bag[n] : null; if (g?.kind !== "glass") return false; u.glass[frame] = g; if (old) u.bag[n] = old; else u.bag.splice(n, 1); }
    for (const id of lost(u, "")) u.learned.delete(id); for (const k of Object.keys(u.glass)) if (!u.learned.has(k)) { if (u.bag.length < BAG) u.bag.push(u.glass[k]); else { u.learned.add(k); continue; } delete u.glass[k]; } return this.changedWindow(u);          // without the glass a greatest one may have too few panes of its colour
  }
  changedWindow(u) { u.next = null; carry(u); this.refresh(u); u.hp = Math.min(u.hp, u.pw.top()); this.say("grown", { to: u }); return true; }
  // which ability lies where on the bar
  bar(u, slot, id) { if (!(u = this.player(u)) || !u.learned || !Number.isInteger(slot) || slot < 0 || slot >= PLACES || (id !== null && !known(u).includes(id))) return false; place(u, slot, id); this.say("grown", { to: u, bar: true }); return true; }
  gain(u, n) { if (u.level >= PEAK) return; u.xp += n; this.say("xp", { to: u, amount: n }); let up = false; while (u.level < PEAK && u.xp >= need(u.level)) { u.xp -= need(u.level); u.level++; up = true; } if (u.level >= PEAK) u.xp = 0; if (up) { this.refresh(u); u.hp = u.max; this.say("level", { who: u, level: u.level, hp: u.hp, max: u.max }); } }
  reward(f) {                               // everybody who did harm gets their share of the experience, and their own things
    const harm = new Map([...f.hate].filter(([p, n]) => n > 0 && p.learned && this.players.includes(p) && this.alive(p))), list = this.share(f, harm).filter(([p]) => p.learned && this.players.includes(p) && this.alive(p)), level = f.level ?? 1; f.loot = new Map(); f.stay = RULES.corpse;
    for (const [p, part] of list) {
      const found = this.found(p, level), things = []; if (this.luck() < .6 || !p.kills) things.push(found(p.kills ? 0 : 2)); if (this.luck() < .08) things.push(found(0)); p.kills++;      // your very first kill always has something fine on it
      f.loot.set(p, { coins: Math.round((1 + Math.floor(this.luck()*(3 + 2*level)))*p.st.purse), things }); f.stay = RULES.linger; this.say("drop", { who: f, to: p }); this.gain(p, Math.max(1, Math.round(worth(level, p.level)*part*(f.pays ?? 1))));
    }
  }
  /** the dice for one thing that this player finds */
  found(p, level) { return least => { const i = find(level, this.luck, least); return p.learned.has("nose") && i.grade < 3 && this.luck() < 1/3 ? find(level, this.luck, i.grade + 1) : i; }; }
  /** a chest opens once and stays open; everybody who reaches into it finds their own things. Not while somebody is after you */
  open(u, no) {
    if (!(u = this.player(u)) || !u.learned || !this.alive(u)) return false; const c = Number.isInteger(no) ? this.chests[no] : null, n = text => { this.note(u, text); return false; }; if (!c) return false;
    if (far(u, c) > RULES.chest || Math.abs((u.z ?? c.z ?? 0) - (c.z ?? 0)) > 1.6) return n("Too far away."); if (!this.sees(u, c)) return n("Something stands in the way."); if (this.engaged(u)) return n("Not in the middle of a fight.");
    const who = u.player?.key ?? u; let pile = c.got.get(who); if (!pile) { pile = hoard(c.level, this.luck, this.found(u, c.level)); pile.coins = Math.round(pile.coins*u.st.purse); c.got.set(who, pile); }
    if (!c.open) { c.open = true; this.say("open", { by: u, chest: no }); } if (!pile.coins && !pile.things.length) return n("It is empty."); c.loot.set(u, pile); return true;
  }
  /** a body or a chest */
  holds(f) { return f?.chest ? f : typeof f === "string" ? this.chests[+f.slice(1)] ?? null : this.find(f); }
  loot(u, f) { u = this.player(u); f = this.holds(f); if (!u || !this.alive(u) || !f?.loot?.has(u) || f.gone) return null; if (far(u, f) > 3.4) { this.note(u, "Too far away."); return null; } return f.loot.get(u); }
  grab(u, f, what) {                        // what = the number of the thing, "coins" or "all"
    u = this.player(u); f = this.holds(f); const pile = this.loot(u, f); if (!pile) return false; const all = what === "all", got = { coins: 0, things: [] };
    if ((all || what === "coins") && pile.coins) { got.coins = pile.coins; u.coins += pile.coins; pile.coins = 0; }
    for (const i of all ? pile.things.map((_, i) => i).reverse() : Number.isInteger(what) && pile.things[what] ? [what] : []) { if (u.bag.length >= BAG) { this.note(u, "Your bag is full."); break; } const [t] = pile.things.splice(i, 1); u.bag.push(t); got.things.push(t); }
    if (!pile.coins && !pile.things.length) { f.loot.delete(u); if (!f.loot.size && !f.chest) f.stay = Math.max(RULES.corpse, f.t + 2.5); } if (got.coins || got.things.length) this.say("got", { to: u, ...got }); return true;
  }
  equip(u, i) {
    if (!(u = this.player(u)) || !u.gear || !this.alive(u) || !Number.isInteger(i) || !u.bag[i]) return false; const t = u.bag[i], s = KINDS[t.kind].slot; if (s === "frame") { const free = Object.keys(NODES).find(k => NODES[k].kind === "frame" && u.learned.has(k) && !u.glass[k]); if (!free) { this.note(u, "Light one of the round frames of your window first."); return false; } return this.pane(u, free, i); } const slot = s !== "ring" ? s : !u.gear.ring1 ? "ring1" : !u.gear.ring2 ? "ring2" : "ring1", old = u.gear[slot];
    if (old) u.bag[i] = old; else u.bag.splice(i, 1); u.gear[slot] = t; return this.changed(u, slot);
  }
  unequip(u, slot) { if (!(u = this.player(u)) || !u.gear || !this.alive(u) || !WORN.includes(slot) || !u.gear[slot]) return false; if (u.bag.length >= BAG) { this.note(u, "Your bag is full."); return false; } u.bag.push(u.gear[slot]); u.gear[slot] = null; return this.changed(u, slot); }
  changed(u, slot) { this.refresh(u); if (slot === "main") { u.next = null; if (u.weapon === "fists") u.brace = 0; u.pw && (u.own.on = null, u.own.row = 0); if (u.attacking || this.engaged(u)) u.cd = this.beat(u); } if (slot === "off") { u.guard = null; u.open = 0; if (this.engaged(u)) u.cool.parry = Math.max(u.cool.parry ?? 0, 3); } this.say("worn", { who: u, weapon: u.weapon, shield: u.shield, hp: u.hp, max: u.max }); return true; }
  discard(u, i) { if (!(u = this.player(u)) || !u.bag || !Number.isInteger(i) || !u.bag[i]) return false; u.bag.splice(i, 1); this.say("got", { to: u, coins: 0, things: [] }); return true; }

  // ---- enemies
  wake(f, who, alone) {
    if (f.state !== "home") return; f.state = "fight"; f.hate.set(who, 0); f.target = who; f.attacking = true; f.stuck = 0; f.cd = Math.max(f.cd, .5 + this.rnd()*.5); this.say("notice", { who: f });
    if (!alone) for (const o of this.foes) if (o !== f && o.state === "home" && o.aggro > 0 && far(f, o) < RULES.help) this.wake(o, who, true);
  }
  /** from how far this enemy notices this player */
  wary(f, p) { return Math.max(RULES.least, Math.min(RULES.wariest, (f.aggro + ((f.level ?? 1) - (p.level ?? 1))*RULES.wary)*(p.st?.noticed ?? 1))); }
  hated(f) { let best = null, top = -1; for (const [u, h] of f.hate) { const v = u === f.target ? h*1.1 + .1 : h; if (this.alive(u) && v > top) { top = v; best = u; } } return best; }   // whoever hurt it most; it only turns to somebody else who is clearly ahead
  forget(u) { for (const f of this.foes) if (f.hate.delete(u) && f.target === u) { f.target = this.hated(f); if (!f.target && f.state === "fight") this.giveUp(f); } }   // dead or gone
  giveUp(f) { for (const k of WANES) f[k] = 0; f.hunter = null; f.state = "back"; f.attacking = false; f.hate.clear(); f.target = null; f.hp = f.max; f.t = 0; }
  walk(f, x, y, speed, dt) {                // straight at it, sliding along walls; stuck counts the time it gets nowhere
    const d = Math.hypot(x - f.x, y - f.y), step = Math.min(d, speed*dt), h = Math.atan2(x - f.x, y - f.y) + (f.round || 0), ox = f.x, oy = f.y; this.turn(f, h, dt, 9);
    const n = Math.max(1, Math.ceil(step/.12)); const { push, gz, steep } = this.map; for (let i = 0; i < n; i++) { const ax = f.x, ay = f.y; f.x += Math.sin(h)*step/n; f.y += Math.cos(h)*step/n; push(f, gz(ax, ay), .3, ax, ay); if (steep?.(f.x, f.y) && !steep(ax, ay)) { f.x = ax; f.y = ay; } } f.z = gz(f.x, f.y); const got = Math.hypot(f.x - ox, f.y - oy); f.speed = got/dt;      // slopes and deep water stop them as they stop you, and none goes down a cliff
    if (got < step*.35 && step > 1e-4) { f.stuck = (f.stuck || 0) + dt; if (!f.round) f.round = (this.rnd() < .5 ? -1 : 1)*1.35; f.roundt = .7; } else f.stuck = Math.max(0, (f.stuck || 0) - dt*.5);
    if (f.round && (f.roundt -= dt) < 0) f.round = 0; return d - step;
  }
  turn(f, h, dt, rate) { const d = wrap(h - f.h); f.h = wrap(f.h + Math.sign(d)*Math.min(Math.abs(d), rate*dt)); }
  think(f, dt) {
    f.speed = 0;
    if (f.state === "dead") { f.t += dt; const stay = f.stay ?? RULES.corpse; f.sink = Math.max(0, Math.min(1, (f.t - stay)/RULES.sink)); if (!f.gone && f.sink >= 1) { f.gone = true; for (const p of this.players) if (p.target === f) this.target(p, null); this.say("gone", { who: f }); }
      if (f.t > stay + (f.away ?? this.away)) { f.loot = null; f.stay = undefined; if (this.keepUp && this.players.length) this.raise(f, Math.max(f.first, Math.round(this.players.reduce((a, p) => a + (p.level ?? 1), 0)/this.players.length) + Math.floor(this.luck()*3) - 1)); Object.assign(f, { x: f.sx, y: f.sy, hp: f.max, state: "home", gone: false, sink: 0, target: null, wait: 3, stuck: 0, goal: null }); this.say("return", { who: f }); } return; }
    if (f.daze > 0) return;
    if (f.state === "fight") {
      const m = f.target, d = m ? far(f, m) : 0; if (!this.alive(m) || Math.hypot(f.x - f.sx, f.y - f.sy) > RULES.leash || f.stuck > 4) return this.giveUp(f);
      const close = m.weapon === "fists" ? RULES.closeFists : RULES.close; f.still = Math.hypot(m.x - (f.mx ?? m.x), m.y - (f.my ?? m.y)) < .3*dt ? (f.still || 0) + dt : 0; f.mx = m.x; f.my = m.y; f.chase = d > (f.chase ? close : f.still > .35 ? close + .12 : RULES.close + .45);   // follows loosely while you move, steps in once you stand
      if (f.chase) { const k = 1 - close*.96/d; this.walk(f, f.x + (m.x - f.x)*k, f.y + (m.y - f.y)*k, RULES.run, dt); } else { this.turn(f, toward(f, m), dt, 8); f.stuck = gap(f, m) > RULES.reach ? (f.stuck || 0) + dt : 0; } return; }      // right below or above you and still out of reach: it gives up like one that can't get through
    if (f.state === "back") { f.t += dt; const left = this.walk(f, f.sx, f.sy, RULES.run, dt); if (f.t > 12) { f.x = f.sx; f.y = f.sy; } if (left < .1 || f.t > 12) { f.state = "home"; f.wait = 2; f.goal = null; f.stuck = 0; } return; }
    if (f.aggro > 0) { let m = null, d = 1e9; for (const p of this.players) { const g = gap(f, p); if (g < d && this.alive(p) && g < this.wary(f, p) && this.sees(f, p)) { m = p; d = g; } } if (m) return this.wake(f, m); }   // the nearest one it can see
    if (f.patrol) { if ((f.wait -= dt) < 0) { const [x, y] = f.patrol[f.leg ??= 0]; if (this.walk(f, x, y, RULES.walk, dt) < .15 || f.stuck > 1.2) { f.leg = (f.leg + 1) % f.patrol.length; f.wait = 1 + this.rnd()*2; f.stuck = 0; } f.sx = f.x; f.sy = f.y; } return; }   // on its round; after a fight it goes back to where it was
    const wide = f.stroll ?? RULES.stroll; if (!wide) { if (f.face !== undefined) this.turn(f, f.face, dt, 3); return; }
    if (f.goal) { if (this.walk(f, ...f.goal, RULES.walk, dt) < .05 || f.stuck > .5) { f.goal = null; f.stuck = 0; f.wait = 2.5 + this.rnd()*5; } } else if ((f.wait -= dt) < 0) { const a = this.rnd()*6.283, r = wide*Math.sqrt(this.rnd()); f.goal = [f.sx + Math.sin(a)*r, f.sy + Math.cos(a)*r]; }
  }
  spread(dt) { const L = this.foes; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!this.alive(a) || !this.alive(b)) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 1) continue; if (d < 1e-3) { dx = Math.cos(i); dy = Math.sin(i); d = 1; }
    const k = Math.min(1, dt*7)*(1 - d)/2/d; a.x -= dx*k; a.y -= dy*k; b.x += dx*k; b.y += dy*k; for (const u of [a, b]) this.map.push(u, this.map.gz(u.x, u.y), .3); } }   // nobody stands inside anybody
}
