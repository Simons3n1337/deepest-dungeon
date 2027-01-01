// The world without any network: places, who is in them, and one step of time for all. server.js connects it to browsers; the tests drive it by hand.
import { Fight, WEAPONS, RULES, WANES, plain, PRIVATE } from "../combat.js"; import { LASTING, ADDING } from "../powers.js"; import { advance as step, QUANTUM } from "../shared/fixed.js";
import { motionSamples } from "./motion.js";
import { newMover, packTurn, unpackTurn, UNIT } from "../shared/move.js"; import { MAPS, spawn, free } from "../shared/maps.js";
import { readFileSync } from "node:fs"; import { WORN } from "../growth.js"; import { pack } from "../shared/looks.js"; import { groomed, lookOf } from "../shared/hair.js";
import { TICK, writeSamples, writeWorld, SELDOM } from "../shared/proto.js"; import { KINDS } from "./kinds.js"; import { Den } from "./den.js"; import { GONE } from "./crypts.js"; import { DOORS, STARTS, below, byDoor, byLadder, byStairs } from "../shared/doors.js"; import { Folk } from "./folk.js"; import { Groups } from "./groups.js"; import { save, need, TOP, BAG, clean } from "../growth.js";

const LEAD = 1, DRIFT = 1.02;               // a player's steps may bunch up by 1 s of movement (a hiccup in the line), and clocks may differ by 2 %. More than that is dropped
const SILENT = 1, SIGHT = 40, REACH = 30, MEMORY = 600, EMPTY = 30, SAVE = 30, CROWD = 4000;   // s without steps before somebody in mid-air is let down; m to pick a target; m to look at somebody's gear; s a name and spot are remembered; s an empty copy is kept; s between two saves
const CLOSE = 25, STILL = 10;       // whoever is further away than so many m is told only every 3rd tick; whoever stands still only every 10th
const LOOKS = JSON.parse(readFileSync(new URL("../public/looks.json", import.meta.url), "utf8")), START = "1,2,3,4", TRIED = {};      // the starting outfit, until the rules have a slot for each piece
const FAR = 170, SIGNS = WANES.filter(k => k !== "free" && k !== "breath").concat("bleed", "burn");      // enemies and villagers further away than so many m aren't told at all: nobody could see them; what wears off and is shown to all
const KEEPS = new Set(["xp", "level", "got", "grown", "worn"]), HEAR = 30, WORDS = 5, BREATH = 1.5, LONGEST = 200;   // m your voice carries; that many lines at once, then one every so many s; letters in a line
const SEXES = ["m", "f"], own = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
export const cleanText = s => (typeof s === "string" ? s : "").normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim();      // no line breaks, nothing invisible, nothing that turns the writing round
export const cleanName = s => String(s ?? "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N} '-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();

class Player {
  constructor(key, send) { this.key = key; this.send = send; this.name = ""; this.sex = "f"; this.hair = this.beard = 1; this.weapon = "sword"; this.S = null; this.queue = []; this.ack = 0; this.epoch = 0; this.t = 0; this.credit = LEAD; this.heard = 0; this.dropped = 0; this.last = {}; this.home = null; this.id = 0; this.saved = 0; this.keptAt = 0; this.breath = -1e9; }     // saved: the number of the character in the store, 0 = a guest, forgotten after a while
  // carry out the steps that have arrived. Whoever sends more movement than time has passed gets no further than anybody else
  run(now, elapsed, map, out) {
    this.credit = Math.min(LEAD, this.credit + elapsed*DRIFT); const S = this.S, down = this.unit.hp <= 0, had = this.queue.length;
    if (!had && (!S.air || now - this.heard <= SILENT)) return;
    const motion = motionSamples(this, out);
    const go = c => {
      if (down) { c.f = c.s = 0; c.jump = false; }
      S.h = unpackTurn(c.turn);
      step(S, c, map, motion.tick);
      this.t = (this.t + c.n) >>> 0;
    };
    for (const c of this.queue) { this.ack = c.seq; const s = c.n*UNIT; if (s > this.credit) { this.dropped++; continue; } this.credit -= s; go(c); }
    this.queue.length = 0;
    if (had) { this.heard = now; this.silentRest = 0; }
    else {
      // The 50 ms server interval alternates between 12 and 13 physics ticks.
      const units = Math.round(TICK / UNIT) + (this.silentRest ?? 0);
      this.silentRest = units % QUANTUM;
      go({ n: units - this.silentRest, turn: packTurn(S.h), f: 0, s: 0, jump: false, walk: false });
    }
    motion.finish();
  }
}

const signs = u => Object.fromEntries(SIGNS.filter(k => u[k] > 0).map(k => [k, +u[k].toFixed(2)])), spot = q => q ? [q.x, q.y, q.z].map(n => +n.toFixed(2)).join() : null;      // spot: where a snare lies or the floor burns

export class Place {
  constructor(id, kind, members, rnd, floor = null) { const k = KINDS[kind], name = floor?.name ?? k.map, map = floor?.map ?? MAPS[k.map]; Object.assign(this, { id, kind, members, floor, map, mapName: name, rnd, players: new Set(), n: 0, tick: 0, emptied: 0, said: new Map(), close: CLOSE }); this.fight = floor ? new Den({ rnd, foes: floor.foes, chests: floor.chests ?? [], start: map.start, map, exits: [floor.down, ...(floor.up.stairs ? [floor.up] : [])] }) : new Fight({ alone: false, grows: true, rnd, foes: k.foes, start: map.start, map, away: k.away }); this.folk = new Folk(this.fight, k.folk); this.units = this.fight.units; for (const u of this.units.values()) u.told = this.look(u); }
  freeId() { do this.n = this.n % 59999 + 1; while (this.units.has(this.n)); return this.n; }                      // players 1 to 59999, enemies from 60000 (combat.js)
  look(u) { return { hp: Math.ceil(u.hp), ...(u.pw ? { shell: Math.ceil(u.shell), trap: spot(u.snare), coals: u.fires.map(spot).join(";") } : {}), weapon: u.weapon, shield: u.shield ?? null, state: u.state, gone: u.gone, sex: u.sex, name: u.name, level: u.level, max: u.max, wears: !u.player ? u.wears ?? "" : TRIED[u.player.key] ? TRIED[u.player.key] : WORN.includes("chest") ? pack(u.gear, LOOKS) : START, ...(u.beast ? { beast: u.beast, down: u.down ?? null, roof: u.roof } : groomed(u.sex, u.player ?? u)) }; }       // what everybody may know about somebody
  card(u) { const S = u.player?.S; return { id: u.id, team: u.team, ...own(this.look(u)), ...signs(u), x: u.x, y: u.y, z: S ? S.z : this.map.gz(u.x, u.y), h: u.h }; }
  tell(o, but) { const s = JSON.stringify(o); for (const p of this.players) if (p !== but) p.send(s); }

  add(p, at, now) {
    p.place = this; p.S = newMover(at); p.queue.length = 0; p.held = false; p.heard = now; p.epoch = p.epoch + 1 & 255; p.last = {}; p.at = undefined;
    const u = p.unit = this.fight.add({ id: p.id = this.freeId(), name: p.name, sex: p.sex, weapon: p.weapon, x: at.x, y: at.y, h: at.h, player: p, saved: p.grown }); if (p.hp > 0) u.hp = Math.min(p.hp, u.max); if (!p.grown && Object.hasOwn(WEAPONS, p.weapon) && p.weapon !== u.weapon) { this.fight.wield(u, p.weapon); this.fight.events = this.fight.events.filter(e => e.who !== u); }
    for (const k in p.cool?.left) { const left = p.cool.left[k] - (now - p.cool.at); if (left > 0) u.cool[k] = left; } for (const f of this.fight.foes) { const q = f.loot && !f.gone && p.piles?.find(([m]) => m === f.loot); if (q) f.loot.set(u, q[1]); } p.piles = p.piles?.filter(q => !this.fight.foes.some(f => f.loot === q[0])); for (const c of this.fight.chests) { const pile = c.got.get(p.key); if (pile && (pile.coins || pile.things.length)) c.loot.set(u, pile); }      // a reload neither makes abilities ready nor loses what still lies there
    if (this.floor && this.floor.n > u.deep) { u.deep = this.floor.n; p.keptAt = Math.min(p.keptAt, now - SAVE + 2); } u.told = this.look(u); this.players.add(p); if (this.delve) this.delve.inside++;
    p.send(JSON.stringify({ type: "place", close: this.close, epoch: p.epoch, kind: this.kind, map: this.mapName, ...(this.floor ? { floor: { place: this.floor.place, seed: this.floor.seed, floor: this.floor.floor }, chests: this.fight.chests.map(c => { const q = c.got.get(p.key); return q && !q.coins && !q.things.length ? 2 : c.open ? 1 : 0; }) } : {}), id: p.id, tick: this.tick, units: [...this.units.values()].map(v => this.card(v)) })); this.tell({ type: "enter", unit: this.card(u) }, p); p.fresh = true; p.cools = {}; p.own = {}; p.fleet = 1; p.piled = new Map(); this.self(p); this.piles();
  }
  remove(p, now) { if (!this.players.delete(p)) return; if (this.delve && !--this.delve.inside) this.delve.emptied = now; const u = p.unit; Object.assign(p, { hp: u.hp, weapon: u.weapon, grown: save(u), cool: { at: now, left: { ...u.cool } }, piles: [...this.fight.foes.filter(f => f.loot?.has(u)).map(f => [f.loot, f.loot.get(u), now]), ...(p.piles ?? []).filter(q => now - q[2] < 90)] }); this.fight.remove(u); this.said.delete(p.id); this.tell({ type: "leave", id: p.id }); p.place = p.unit = null; if (!this.players.size) this.emptied = now; }
  putAt(p, at) { p.S = newMover(at); p.queue.length = 0; p.epoch = p.epoch + 1 & 255; Object.assign(p.unit, { x: at.x, y: at.y, h: at.h }); p.send(JSON.stringify({ type: "moved", epoch: p.epoch, x: at.x, y: at.y, z: at.z, h: at.h })); }

  // what a player may ask of the rules. Everything is checked here: the browser only asks
  ask(p, m) { const F = this.fight, u = p.unit, t = m.id == null ? null : F.find(m.id); p.last = {};       // whatever comes of it, the answer is sent again
    if (m.type === "target") { if (m.id == null) F.target(u, null); else if (t && t !== u && !t.gone && (Math.hypot(t.x - u.x, t.y - u.y) < SIGHT || F.friends(u).includes(t))) F.target(u, t); }      // the others of your group however far they are: you pick them from the list
    if (m.type === "attack") F.attack(u, m.on === true && !!u.target);
    if (m.type === "wield" && u.hp > 0) { F.wield(u, m.weapon); p.weapon = u.weapon; }
    if ((m.type === "seen" || m.type === "use") && Number.isFinite(m.at)) u.late = Math.max(0, Math.min(RULES.parry.late, this.tick*TICK - m.at));      // what this player sees happened so long ago
    if (m.type === "use") this.press(p, m.skill);
    if (m.type === "learn") F.learn(u, m.panes); if (m.type === "unlearn") F.unlearn(u, m.panes); if (m.type === "glass") F.pane(u, m.frame, m.slot ?? null); if (m.type === "bar") F.bar(u, m.slot, m.skill ?? null); if (m.type === "open") F.open(u, m.chest); if (m.type === "grab") { const f = t ?? (typeof m.id === "string" && /^c\d{1,3}$/.test(m.id) ? F.holds(m.id) : null); if (f) F.grab(u, f, m.what); } if (m.type === "equip") F.equip(u, m.slot); if (m.type === "unequip") F.unequip(u, m.slot); if (m.type === "discard") F.discard(u, m.slot);
    if (m.type === "cheat" && this.cheat) { if (Array.isArray(m.at) && m.at.every(Number.isFinite)) { const [x, y, h = 0] = m.at; this.putAt(p, { x, y, z: this.map.floorAt(x, y, this.map.gz(x, y) + .3), h }); } if (m.hp > 0 && u.hp > 0) u.hp = Math.min(u.max, +m.hp); while (u.level < Math.min(TOP, +m.level || 1)) F.gain(u, need(u.level) - u.xp); for (const i of Array.isArray(m.give) ? m.give : []) if (clean(i) && u.bag.length < BAG) { u.bag.push(clean(i)); if (!m.quiet) F.say("got", { to: u, coins: 0, things: [clean(i)] }); } if (m.hp > 0) u.hp = Math.min(u.pw.top(), Math.round(+m.hp)); if (m.cool) u.cool = {}; }      // only on test servers
    // looking at somebody's gear: only players, only nearby, and only what they wear; bag, coins and skills stay their own business
    if (m.type === "inspect" && t?.player && t !== u && this.tick - (p.peeked ?? -9) > 4) { p.peeked = this.tick; if (Math.hypot(t.x - u.x, t.y - u.y) < REACH) p.send(JSON.stringify({ type: "inspected", id: t.id, gear: t.gear })); }
    if (m.type === "revive") F.revive(u); }

  press(p, skill) {
    if (skill === "parry" && p.unit.air && p.queue.length) { p.held = true; return; }      // in the air here, but steps are waiting that came before the key: they may well have landed. Asked again once those are done
    if (!this.fight.use(p.unit, skill) && skill === "parry") p.cools = { ...p.cools, parry: 99 };      // the page has its shield up already: tell it that it isn't so
  }

  // what only the player may know: level, things, skills; when each ability is ready; what lies on the bodies for them
  self(p) {
    const u = p.unit; if (p.fresh) { p.fresh = false; p.send(JSON.stringify({ type: "self", level: u.level, xp: u.xp, coins: u.coins, learned: [...u.learned], glass: u.glass, bar: u.bar, gear: u.gear, bag: u.bag })); }
    let odd = false; for (const k of new Set([...Object.keys(u.cool), ...Object.keys(p.cools)])) if (Math.abs((u.cool[k] ?? 0) - Math.max(0, (p.cools[k] ?? 0) - TICK)) > .06) odd = true; p.cools = { ...u.cool }; if (odd) p.send(JSON.stringify({ type: "cool", cool: Object.fromEntries(Object.entries(u.cool).map(([k, v]) => [k, +v.toFixed(2)])) }));      // the page counts down by itself; only surprises are told
    const o = u.own, was = p.own ?? {}, now = {}; odd = false; for (const k of LASTING) { now[k] = o[k]; if (Math.abs(o[k] - Math.max(0, (was[k] ?? 0) - TICK)) > .06) odd = true; } for (const k of ADDING) { now[k] = o[k]; if (o[k] !== (was[k] ?? 0)) odd = true; } now.long = o.slow?.t ?? 0; now.worn = +o.worn.toFixed(3); if (now.long > (was.long ?? 0) || (!now.long && was.long) || now.worn !== (was.worn ?? 0)) odd = true; p.own = now; if (odd) p.send(JSON.stringify({ type: "own", ...Object.fromEntries(Object.entries(now).filter(([, v]) => v).map(([k, v]) => [k, +v.toFixed(2)])) }));      // the same for what works on you alone
    const fleet = +(u.pw.run()).toFixed(3); if (fleet !== (p.fleet ?? 1)) { p.fleet = fleet; p.send(JSON.stringify({ type: "fleet", fleet })); } p.S.fleet = fleet;      // how fast you walk: from here on for both sides
  }
  piles() { const now = new Map(); for (const f of [...this.fight.foes, ...this.fight.chests]) if (f.loot && !f.gone) for (const [u, pile] of f.loot) { const p = u.player; if (!now.has(p)) now.set(p, new Map()); now.get(p).set(f.id, JSON.stringify(pile)); }
    for (const p of this.players) { const a = now.get(p) ?? new Map(), b = p.piled; if (!a.size && !b.size) continue; for (const [id, s] of a) if (b.get(id) !== s) p.send(`{"type":"pile","id":${JSON.stringify(id)},"pile":${s}}`); for (const id of b.keys()) if (!a.has(id)) p.send(`{"type":"pile","id":${JSON.stringify(id)},"pile":null}`); p.piled = a; } }
  // whoever stands still isn't told again and again. When they move on, their last moment of standing goes first, so that nobody sees them glide off early
  calm(out) {
    const list = [], A = .001; for (const s of out) { const rest = !s.go && !s.air, l = this.said.get(s.id);
      // The tick before a change can be the last sample of the previous
      // batch. Nearby players got it already. Send it to distant players
      // as well, so they never start a jump in the middle of a long gap.
      if (s.mark && l && !l.s.mark && ((s.t - l.s.t) >>> 0) === QUANTUM)
        list.push({ ...l.s, mark: true, farOnly: true });
      if (!s.mark && l && rest && l.rest && s.keys === l.s.keys && Math.abs(s.x - l.s.x) < A && Math.abs(s.y - l.s.y) < A && Math.abs(s.z - l.s.z) < A && s.turn === l.s.turn && s.want === l.s.want) { l.held = s; if (this.tick - l.tick < STILL) continue; } else if (l?.held && l.held.t !== s.t) { l.held.mark = true; list.push(l.held); }
      if (rest || !l || this.tick - l.wide >= SELDOM) s.mark = true; this.said.set(s.id, { s, rest, tick: this.tick, wide: s.mark ? this.tick : l.wide, held: null }); list.push(s); } return list; }      // mark: everybody gets it, however far away. wide: the last tick in which that was so
  // which entries this player gets: runs of [from, to) in the list, nothing about themselves
  pick(p, list) { const runs = [], { x, y } = p.S, R = this.close*this.close; let from = -1; list.forEach((s, i) => { const d = (s.x - x)**2 + (s.y - y)**2, yes = s.id !== p.id && (d < R ? !s.farOnly : s.mark && (s.id < 60000 || d < FAR*FAR)); if (yes && from < 0) from = i; if (!yes && from >= 0) { runs.push(from, i); from = -1; } }); if (from >= 0) runs.push(from, list.length); return runs; }

  step(now, elapsed) {
    this.tick++; const out = [], F = this.fight;
    for (const p of this.players) { p.run(now, elapsed, this.map, out); const u = p.unit, S = p.S; u.x = S.x; u.y = S.y; u.z = S.z; u.h = S.h; u.speed = S.speed; u.air = S.air; if (p.held) { p.held = false; this.press(p, "parry"); } }
    this.folk.step(TICK); const news = []; for (const e of F.step(TICK)) { if (e.type === "revive") this.putAt(e.who.player, spawn(this.map, this.rnd, e.who.player.S)); const p = (e.type === "note" || e.type === "pay" || e.type === "worn" || e.type === "level" || e.type === "wind" ? e.who : e.to)?.player; if (p && KEEPS.has(e.type)) { p.fresh = true; if (e.type !== "xp") p.keptAt = Math.min(p.keptAt, now - SAVE + 2); }      // something worth saving soon
      if (e.type === "note") p.send(JSON.stringify(plain(e))); else if (PRIVATE.has(e.type)) (p.news ??= []).push(plain(e)); else news.push(plain(e)); }
    for (const u of this.units.values()) { const is = this.look(u), d = {}; let any = false; for (const k in is) if (is[k] !== u.told[k]) { d[k] = is[k]; any = true; }
      for (const k of SIGNS) { const v = u[k] > 0 ? u[k] : 0, t = u.timed ??= {}; if (Math.abs(v - Math.max(0, (t[k] ?? 0) - TICK)) > .06) { d[k] = +v.toFixed(2); any = true; } t[k] = v; } if (any) { u.told = is; news.push({ type: "unit", id: u.id, ...d }); } }
    const t = this.tick*Math.round(TICK/UNIT) >>> 0; for (const f of F.foes) if (!f.gone) out.push({ id: f.id, t, x: f.x, y: f.y, z: this.map.gz(f.x, f.y) - f.sink*f.sink*.55, turn: packTurn(f.h), want: 0, air: false, back: false, go: f.speed > .12 });
    for (const f of F.folk) out.push({ id: f.id, t, x: f.x, y: f.y, z: this.map.gz(f.x, f.y), turn: packTurn(f.h), want: 0, air: false, back: false, go: f.speed > .12 });
    this.piles(); for (const p of this.players) { this.self(p); if (p.news) { p.send(JSON.stringify({ type: "news", tick: this.tick, news: p.news })); p.news = null; } }
    if (news.length) this.tell({ type: "news", tick: this.tick, news });
    const list = this.calm(out), block = writeSamples(list);
    for (const p of this.players) { const u = p.unit, me = { target: u.target?.id ?? null, attacking: u.attacking, engaged: F.engaged(u), next: u.next ?? null }, d = {}; let any = false; for (const k in me) if (me[k] !== p.last[k]) { d[k] = me[k]; any = true; } if (any || u.cd > (p.cd ?? 0)) p.send(JSON.stringify({ type: "me", ...d, cd: Math.max(0, u.cd) })); p.last = me; p.cd = u.cd;
      if (!p.full?.()) p.send(writeWorld(p.epoch, this.tick, p.ack, p.S, block, this.pick(p, list))); }
  }
}

/** is anybody in this delve, or on the way into it? */
const wanted = d => d.inside > 0 || [...d.coming].some(f => f());
/** the deepest floor somebody has been on, also while they change places */
const deepest = p => p.unit?.deep ?? p.grown?.deep ?? 0;

export class World {
  constructor({ rnd = Math.random, store = null, close = CLOSE, cheat = false, floors = true, crypts = null } = {}) { this.crypts = crypts; this.floors = floors; this.building = new Map(); this.cheat = cheat; this.rnd = rnd; this.close = close; this.store = store; this.places = new Map(); this.players = new Map(); this.memory = new Map(); this.count = 0; this.strangers = 0; this.now = null; this.time = 0; this.groups = new Groups(this); this.open("island"); }
  open(kind, members = null, floor = null) { const place = new Place(`${kind}-${++this.count}`, kind, members, this.rnd, floor); place.emptied = this.time; place.close = this.close; place.cheat = this.cheat; place.fight.share = (f, harm) => this.groups.share(f, harm, place.fight.players); place.fight.friends = u => this.groups.friends(u.player, place); this.places.set(place.id, place); return place; }
  find(kind, key) { for (const p of this.places.values()) if (p.kind === kind && (!p.members || p.members.has(key))) return p; return this.open(kind, KINDS[kind].shared ? null : new Set([key])); }
  freeName(wish, me) { const taken = new Set([...this.players.values()].filter(p => p !== me).map(p => p.name.toLowerCase())), free = n => !taken.has(n.toLowerCase()) && !this.store?.taken(n, me?.saved), base = cleanName(wish); if (!base) { let n; do n = `Traveller ${++this.strangers}`; while (!free(n)); return n; } let n = base; for (let i = 2; !free(n); i++) n = `${base.slice(0, 13).trim()} ${i}`; return n; }

  /** may somebody new have this name? null = yes, else why not. Only the page where a character is made asks (hello.fresh); everybody else gets a number behind the name */
  refuse(hello) { const key = typeof hello.key === "string" && hello.key; if (key && (this.players.has(key) || this.memory.has(key) || this.store?.find("browser", key))) return null; const name = typeof hello.name === "string" ? cleanName(hello.name) : ""; return name.replace(/[^\p{L}]/gu, "").length < 2 ? "short" : this.freeName(name, null) !== name ? "taken" : null; }
  // key: the secret this browser was given. again: a window that lost its line, or whose old line is dead, comes back as itself. A second window next to a living one is somebody new, a guest
  join(hello, send, now = this.time) {
    let key = typeof hello.key === "string" && hello.key.length <= 64 ? hello.key : null, guest = hello.guest === true; const old = key && this.players.get(key); if (old) { if (hello.again === true) { old.close?.("again"); this.leave(old, now); } else { key = null; guest = true; } }
    const lately = key && this.memory.get(key), kept = !lately && key && this.store?.find("browser", key), known = lately?.is ?? kept; if (!known) key = crypto.randomUUID(); const p = new Player(key, send);
    if (lately) Object.assign(p, lately.is); else if (kept) Object.assign(p, { name: kept.name, sex: kept.sex, ...groomed(kept.sex, kept), weapon: kept.weapon, hp: kept.hp, grown: kept.growth, home: this.settle(kept.at), saved: kept.id });
    else { p.name = this.freeName(cleanName(hello.name), p); if (SEXES.includes(hello.sex)) p.sex = hello.sex; Object.assign(p, groomed(p.sex, hello)); if (Object.hasOwn(WEAPONS, hello.weapon)) p.weapon = hello.weapon; }
    this.players.set(key, p); this.memory.delete(key); let place = lately && this.places.get(lately.place); if (!place || (place.members && !place.members.has(key))) place = null; const at = place ? lately.at : p.home ?? spawn(MAPS.island, this.rnd);
    if (!known && !guest && this.store) p.saved = this.store.create("browser", key, { name: p.name, sex: p.sex, ...lookOf(p), weapon: p.weapon, hp: 80, at }); p.keptAt = now;
    send(JSON.stringify({ type: "welcome", key, name: p.name, guest: !p.saved })); (place ?? this.find("island", key)).add(p, at, now); this.groups.back(p); return p;
  }
  // the island may have been rebuilt since: a spot that is inside something now, or in deep water, or on a cliff, gives way to the nearest free one
  settle(at) {
    const m = MAPS.island, { x, y, z, h } = at;
    if (![x, y, z, h].every(Number.isFinite)) return spawn(m, this.rnd);
    const q = { x, y }, f = m.floorAt(x, y, z + .3);
    m.keepIn(q);
    if (q.x === x && q.y === y && !m.wet(x, y, 1.15) && f > m.gz(x, y) - .5 && m.fits(x, y, f))
      return { x, y, z: f, h };
    const n = free(m, x, y);
    return n ? { ...n, h } : spawn(m, this.rnd);
  }
  // what the store keeps: who you are, and your spot on the island. The dead get up at the start
  record(p) { const { x, y, z, h } = p.S, dead = p.unit.hp <= 0; return { id: p.saved, name: p.name, sex: p.sex, ...lookOf(p), weapon: p.unit.weapon, growth: save(p.unit), hp: dead ? p.unit.max : p.unit.hp, at: dead ? spawn(MAPS.island, this.rnd, KINDS[p.place.kind].shared ? p.S : null) : KINDS[p.place.kind].shared ? { x, y, z, h } : p.home ?? spawn(MAPS.island, this.rnd) }; }
  keep(list) { const all = list.filter(p => p.saved && p.place); if (this.store && all.length) try { this.store.saveAll(all.map(p => this.record(p))); } catch (e) { console.error("saving:", e.message); } for (const p of list) p.keptAt = this.time; }
  leave(p, now = this.time) { if (this.players.get(p.key) !== p) return; this.keep([p]); this.groups.away(p); const { x, y, z, h } = p.S, dead = p.unit.hp <= 0, place = p.place.id, start = dead && spawn(MAPS.island, this.rnd, KINDS[p.place.kind].shared ? p.S : null); p.place.remove(p, now); this.players.delete(p.key); this.memory.set(p.key, { until: now + MEMORY, place: dead ? null : place, is: { name: p.name, sex: p.sex, ...lookOf(p), weapon: p.weapon, hp: p.hp, home: dead ? start : p.home, saved: p.saved, grown: p.grown, cool: p.cool, piles: p.piles }, at: { x, y, z, h } }); }

  // everybody has breath for WORDS lines (or invitations) at once and gets it back little by little
  breathe(p, no) { const now = this.time; p.breath = Math.max(p.breath, now - WORDS*BREATH); if (p.breath + BREATH > now) { p.send(JSON.stringify({ type: "note", text: no, talk: true })); return false; } p.breath += BREATH; return true; }
  // ---- talking. group: your group, wherever they are; near: whoever is within HEAR metres; all: everybody in the game, wherever they are; to: one person, "name words"
  talk(p, m) {
    const note = text => p.send(JSON.stringify({ type: "note", text, talk: true })), text = cleanText(m.text); if (!text || !this.breathe(p, "You are talking too fast.")) return;
    const say = (list, how, o = {}) => { const s = JSON.stringify({ type: "said", how, id: p.id, name: p.name, text, ...o }); for (const q of list) q.send(s); };
    if (m.how === "group") { const g = this.groups.of.get(p.key); return g ? say(g.members.map(o => this.players.get(o.key)).filter(Boolean), "group") : note("You are not in a group."); }
    if (m.how === "all") return say(this.players.values(), "all");
    if (m.how === "to") { const low = text.toLowerCase(), q = [...this.players.values()].filter(q => low.startsWith(q.name.toLowerCase() + " ")).sort((a, b) => b.name.length - a.name.length)[0]; if (!q) return note("Nobody by that name is here."); if (q === p) return note("You mumble to yourself."); const words = text.slice(q.name.length + 1).trim(); say([q], "from", { text: words }); return say([p], "to", { text: words, name: q.name }); }
    say([...p.place.players].filter(q => Math.hypot(q.S.x - p.S.x, q.S.y - p.S.y) <= HEAR), "near");
  }
  // to another place. The island remembers where you stood
  go(p, kind, to, floor) {
    if (p.place.floor && kind === p.place.kind) { this.stairs(p, to < 0 ? -1 : 1); return true; }
    if (!Object.hasOwn(KINDS, kind) || p.place.kind === kind || p.unit.hp <= 0) return false; if (KINDS[kind].floors) { this.descend(p, kind, floor); return true; }
    if (p.place.floor && (!STARTS.includes(p.place.floor.n) || !byLadder(p.place.floor.up, p.S) && byStairs(p.place.floor.up, p.S) < 2)) return false;      // out of the crypts only the ways in lead: the stairs up from a floor one may begin on, or in other places the ladder
    const { x, y, z, h } = p.S; if (KINDS[p.place.kind].shared) p.home = { x, y, z, h }; p.place.remove(p, this.time); const place = this.find(kind, p.key); place.add(p, KINDS[kind].shared && p.home ? p.home : spawn(place.map, this.rnd), this.time); return true; }

  // ---- the way down. Everybody begins on floor 1. Whoever has been on the first floor of a place further down may begin there too, and takes their group along
  mates(p) { return (this.groups.of.get(p.key)?.members ?? []).filter(o => o.key !== p.key).map(o => this.players.get(o.key)).filter(Boolean); }
  starts(p) { const deep = Math.max(...[p, ...this.mates(p)].map(deepest)); return STARTS.filter(n => n === 1 || n <= deep); }
  atDoor(p, kind) { return this.players.get(p.key) === p && !!p.place && KINDS[p.place.kind].shared && p.unit.hp > 0 && byDoor(DOORS[kind], p.S, .5); }
  // whoever can only begin at the top goes straight down. Everybody else is asked, and asks again with the floor they want
  descend(p, kind, floor) {
    if (!this.crypts || p.entering || !this.atDoor(p, kind)) return; const S = this.starts(p); if (floor != null || S.length < 2) return this.enter(p, kind, floor ?? 1);
    p.send(JSON.stringify({ type: "ways", kind, deep: deepest(p), ways: S.map(n => ({ n, by: n > 1 && deepest(p) < n ? this.mates(p).find(q => deepest(q) >= n).name : null })), mates: this.mates(p).map(q => ({ name: q.name, floor: q.place?.floor?.n ?? 0, door: this.atDoor(q, kind) })) }));
  }
  // "/wear iron", "/wear old", "/wear helm" in the chat: puts new clothes on or takes them off again, for trying things out. Everybody sees it, nothing is kept. Goes with the same switch as /floor, and can go without anything else changing
  tryOn(p, word) {
    const note = text => p.send(JSON.stringify({ type: "note", text, talk: true })), NEW = { helm: 17, shoulders: 16, shirt: 10, bracers: 15, gloves: 14, belt: 12, legs: 11, boots: 13 }, slot = n => LOOKS.find(l => l.look === n)?.slot, all = Object.values(NEW); if (!this.floors) return note("There is no such command here.");
    const on = (TRIED[p.key] ?? START).split(",").map(Number).filter(Boolean); if (word === "old") TRIED[p.key] = null; else if (word === "iron") TRIED[p.key] = all.join(); else if (Object.hasOwn(NEW, word)) { const n = NEW[word], s = slot(n), rest = on.filter(q => slot(q) !== s), old = START.split(",").map(Number).find(q => slot(q) === s); TRIED[p.key] = (on.includes(n) ? old ? [...rest, old] : rest : [...rest, n]).join(); } else return note("/wear iron, /wear old, or one piece on and off: " + Object.keys(NEW).join(", ") + ".");
    note(word === "old" ? "Your old clothes again." : "Done.");
  }
  // "/floor 8" in the chat: to any floor at once, from the island or from another floor, for trying things out. Not part of the finished game: FLOORS=0 switches it off (server.js), and it can go without anything else changing. Not as a way out of a fight
  call(p, kind, n) {
    if (!Object.hasOwn(DOORS, kind) || !this.breathe(p, "One moment.")) return; const note = text => p.send(JSON.stringify({ type: "note", text, talk: true })), from = p.place, last = DOORS[kind].deep, can = () => this.players.get(p.key) === p && p.place === from && p.unit.hp > 0 && !from.fight.engaged(p.unit);
    if (!this.floors || !this.crypts) return note("There is no such command here."); if (!Number.isInteger(n) || n < 1 || n > last) return note(`There are floors 1 to ${last}.`); if (p.entering) return note("You are on your way already."); if (p.unit.hp <= 0) return note("The dead do not travel."); if (!can()) return note("Not in the middle of a fight.");
    if (from.floor?.n === n) return note("You are there already."); note(`To floor ${n}.`); return from.delve ? this.toFloor(p, n, true, can) : this.enter(p, kind, n, can);
  }
  // "/dungeon" in the chat: to the great dungeon of the late game, to look round. It is a page of its own without a server (crypt/deep.js); here one only asks whether one may leave now. Goes with the same switch as /floor
  visit(p) {
    if (!this.breathe(p, "One moment.")) return; const note = text => p.send(JSON.stringify({ type: "note", text, talk: true })); if (!this.floors) return note("There is no such command here."); if (p.entering) return note("You are on your way already."); if (p.unit.hp <= 0) return note("The dead do not travel."); if (p.place.fight.engaged(p.unit)) return note("Not in the middle of a fight.");
    p.send(JSON.stringify({ type: "deep" }));
  }
  // to the copy somebody of your group is in, or your own of a while ago, or a new one. A floor that isn't there yet has to be built first, so this can take a moment
  async enter(p, kind, n = 1, can = () => this.atDoor(p, kind) && this.starts(p).includes(n)) {
    const door = DOORS[kind], note = text => p.send(JSON.stringify({ type: "note", text })); if (!this.crypts || p.entering || !can()) return false; p.entering = true; const wait = setTimeout(() => can() && note("Many are on the stairs. It will be your turn in a moment."), CROWD); let delve = null;
    try {
      delve = this.delveFor(p, kind) ?? await this.dig(p, kind, n, can); if (!can()) return false; delve.coming.add(can); const place = await this.floorOf(delve, n); if (!can()) return false;
      place.members.add(p.key); p.home = { ...door.out, z: MAPS.island.floorAt(door.out.x, door.out.y, MAPS.island.gz(door.out.x, door.out.y) + .3) }; p.place.remove(p, this.time); place.add(p, spawn(place.map, this.rnd), this.time); this.ahead(place); return true;
    } catch (e) { if (e.message !== GONE) { console.error("crypt:", e.message); note("The way down is blocked. Try again in a moment."); } return false; } finally { clearTimeout(wait); delve?.coming.delete(can); p.entering = false; }
  }
  // which crypt: the one your group is in now, or one you or they have been in
  delveFor(p, kind) { const mates = this.mates(p), keys = new Set(this.groups.of.get(p.key)?.members.map(o => o.key).filter(k => k !== p.key)), all = [...new Set([...this.places.values()].filter(q => q.delve?.kind === kind).map(q => q.delve))].filter(d => d.members.has(p.key) || [...keys].some(k => d.members.has(k))), rank = d => (mates.some(q => q.place?.delve === d) ? 2 : 0) + (d.members.has(p.key) ? 1 : 0); return all.sort((a, b) => rank(b) - rank(a))[0] ?? null; }
  // a new crypt, begun on the nth floor. A group that goes in together waits for the same one, also if they begin on different floors
  dig(p, kind, n, can) {
    const side = this.groups.of.get(p.key) ?? p.key; let b = this.building.get(side);
    if (!b) { const who = new Set([can]), w = below(n); b = this.crypts.take(w.place, w.floor, null, { still: () => [...who].some(f => f()) }).then(floor => { const delve = { kind, seed: floor.seed, members: new Set(), floors: new Map(), inside: 0, coming: new Set(), emptied: this.time }; delve.floors.set(n, Promise.resolve(this.found(delve, floor))); return delve; }).finally(() => this.building.delete(side)); b.who = who; this.building.set(side, b); }
    b.who.add(can); return b;
  }
  // a delve is one crypt with all its floors: the same dice, the same people, and it is forgotten as a whole
  found(delve, floor) { const q = this.open(delve.kind, delve.members, floor); q.delve = delve; return q; }
  floorOf(delve, n, ahead = false) { let b = delve.floors.get(n); if (!b) { const w = below(n), q = this.crypts.take(w.place, w.floor, delve.seed, { spare: ahead, still: () => wanted(delve) }); b = q.then(floor => this.found(delve, floor)); b.job = q.job; delve.floors.set(n, b); b.catch(() => delve.floors.delete(n)); } if (!ahead && b.job) b.job.spare = false; return b; }
  ahead(place) { const n = place.floor.n + 1; if (n <= DOORS[place.kind].deep) this.floorOf(place.delve, n, true).catch(e => e.message !== GONE && console.error("crypt:", e.message)); }      // the next floor is built while you are still on this one
  async stairs(p, to) {
    const F = p.place.floor, n = F.n + to; return n > 0 && n <= DOORS[p.place.kind].deep && byStairs(to > 0 ? F.down : F.up, p.S) > 1 && this.toFloor(p, n, to > 0);
  }
  /** to the nth floor of the same delve. top: one comes in from above */
  async toFloor(p, n, top = true, can = () => true) {
    const from = p.place; if (p.entering || p.unit.hp <= 0) return false; p.entering = true;
    try {
      const place = await this.floorOf(from.delve, n); if (this.players.get(p.key) !== p || p.place !== from || p.unit.hp <= 0 || !can()) return false;
      from.remove(p, this.time); place.add(p, spawn(place.map, this.rnd, null, top ? place.map.start : place.floor.below), this.time); this.ahead(place); return true;
    } catch (e) { if (e.message !== GONE) { console.error("crypt:", e.message); p.send(JSON.stringify({ type: "note", text: "The stairs are blocked. Try again in a moment." })); } return false; } finally { p.entering = false; }
  }

  // your steps, in order. false = nonsense, hang up
  steps(p, m) { if (m.epoch !== p.epoch) return true; if (p.queue.length + m.steps.length > 600) return false; let seq = m.first; for (const c of m.steps) { if (seq > (p.queue.at(-1)?.seq ?? p.ack)) { c.seq = seq; p.queue.push(c); } seq++; } return true; }
  ask(p, m) {
    if (m.type === "go") m.call ? m.kind === "deep" ? this.visit(p) : this.call(p, m.kind, m.floor) : this.go(p, m.kind, m.to, m.floor); else if (m.type === "talk") this.talk(p, m); else if (m.type === "wear") this.tryOn(p, String(m.what)); else if (m.type === "group") this.groups.ask(p, m); else if (m.type === "call") { if (cleanName(m.name)) p.name = p.unit.name = this.freeName(m.name, p); this.keep([p]); } else if (m.type === "look") { if (SEXES.includes(m.sex)) p.sex = p.unit.sex = m.sex; Object.assign(p, groomed(p.sex, m, p)); } else if (m.type === "cheat" && m.floor && p.place.cheat && p.place.delve && below(+m.floor)) this.toFloor(p, +m.floor); else p.place.ask(p, m);
  }
  step(now) { const elapsed = this.now === null ? TICK : Math.max(0, now - this.now); this.now = this.time = now; for (const place of this.places.values()) { if (place.players.size) place.step(now, elapsed); else if (place.members && (place.delve ? !wanted(place.delve) && now - place.delve.emptied > KINDS[place.kind].keeps : now - place.emptied > EMPTY)) { this.places.delete(place.id); if (place.floor && ![...this.places.values()].some(q => q.mapName === place.mapName)) delete MAPS[place.mapName]; } } const due = [...this.players.values()].filter(p => now - p.keptAt > SAVE); if (due.length) this.keep(due); if (this.memory.size) for (const [k, m] of this.memory) if (m.until < now) { this.memory.delete(k); this.groups.forget(k); } this.groups.step(now); }
}
