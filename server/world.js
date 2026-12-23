// The world without any network: places, who is in them, and one step of time for all. server.js connects it to browsers; the tests drive it by hand.
import { Fight, WEAPONS, plain, PRIVATE } from "../combat.js"; import { step, newMover, packTurn, unpackTurn, UNIT } from "../shared/move.js"; import { MAPS, spawn } from "../shared/maps.js";
import { readFileSync } from "node:fs"; import { WORN } from "../growth.js"; import { pack } from "../shared/looks.js";
import { TICK, writeSamples, writeWorld, SELDOM } from "../shared/proto.js"; import { KINDS } from "./kinds.js"; import { Folk } from "./folk.js"; import { Groups } from "./groups.js"; import { save, need } from "../growth.js";

const LEAD = 1, DRIFT = 1.02;               // a player's steps may bunch up by 1 s of movement (a hiccup in the line), and clocks may differ by 2 %. More than that is dropped
const SILENT = 1, SIGHT = 40, REACH = 30, MEMORY = 600, EMPTY = 30, SAVE = 30;   // s without steps before somebody in mid-air is let down; m to pick a target; m to look at somebody's gear; s a name and spot are remembered; s an empty copy is kept; s between two saves
const CLOSE = 25, STILL = 10;       // whoever is further away than so many m is told only every 3rd tick; whoever stands still only every 10th
const LOOKS = JSON.parse(readFileSync(new URL("../public/looks.json", import.meta.url), "utf8")), START = "1,2,3,4";      // the starting outfit, until the rules have a slot for each piece
const AROUND = 30, SIGNS = ["brace", "lit", "safe", "dim", "daze"];      // m around an enemy in which players count for how strong it comes back; what wears off and is shown to all
const KEEPS = new Set(["xp", "level", "got", "grown", "worn"]), HEAR = 30, WORDS = 5, BREATH = 1.5, LONGEST = 200;   // m your voice carries; that many lines at once, then one every so many s; letters in a line
const SEXES = ["m", "f"], own = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
export const cleanText = s => (typeof s === "string" ? s : "").normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim();      // no line breaks, nothing invisible, nothing that turns the writing round
export const cleanName = s => String(s ?? "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N} '-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();

class Player {
  constructor(key, send) { this.key = key; this.send = send; this.name = ""; this.sex = "f"; this.weapon = "sword"; this.S = null; this.queue = []; this.ack = 0; this.epoch = 0; this.t = 0; this.credit = LEAD; this.heard = 0; this.dropped = 0; this.last = {}; this.home = null; this.id = 0; this.saved = 0; this.keptAt = 0; this.breath = -1e9; }     // saved: the number of the character in the store, 0 = a guest, forgotten after a while
  // carry out the steps that have arrived. Whoever sends more movement than time has passed gets no further than anybody else
  run(now, elapsed, map, out) {
    this.credit = Math.min(LEAD, this.credit + elapsed*DRIFT); const S = this.S, down = this.unit.hp <= 0, had = this.queue.length; let cuts = 0;
    const flags = () => (S.air ? 1 : 0) | (S.back ? 2 : 0) | (S.speed > .12 ? 4 : 0), sample = () => ({ id: this.id, t: this.t, x: S.x, y: S.y, z: S.z, turn: packTurn(S.h), want: S.want, air: S.air, back: S.back, go: S.speed > .12 });
    const go = c => { const was = flags(), { vx, vy, air } = S, before = cuts < 4 && sample(); if (down) { c.f = c.s = 0; c.jump = false; } S.h = unpackTurn(c.turn); step(S, c, map); this.t = this.t + c.n >>> 0;
      const veer = !S.air && Math.hypot(vx, vy) > 1 && Math.hypot(S.vx, S.vy) > 1 && (vx*S.vx + vy*S.vy)/Math.hypot(vx, vy)/Math.hypot(S.vx, S.vy) < .95;
      if ((was !== flags() || veer) && before) { cuts++; before.mark = true; if (before.t !== this.at) { out.push(before); this.at = before.t; } if (S.air !== air) { out.push(Object.assign(sample(), { mark: true })); this.at = this.t; } } };   // the exact moment of a jump, a landing, a start, a stop or a sharp turn is told, not only where you are at the next tick
    for (const c of this.queue) { this.ack = c.seq; const s = c.n*UNIT; if (s > this.credit) { this.dropped++; continue; } this.credit -= s; go(c); }
    this.queue.length = 0;
    if (had) this.heard = now; else if (S.air && now - this.heard > SILENT) go({ n: Math.round(TICK/UNIT), turn: packTurn(S.h), f: 0, s: 0, jump: false, walk: false }); else return;
    if (this.at !== this.t) { out.push(sample()); this.at = this.t; }
  }
}

// enemies who come back are about as strong as the players near their spot, not as everybody on the island: a newcomer must not pay for the strong ones elsewhere
class Arena extends Fight {
  raise(f, level) { super.raise(f, f.state === "dead" ? this.fitting(f) : level); }
  fitting(f) { const near = this.players.filter(p => Math.hypot(p.x - f.sx, p.y - f.sy) < AROUND); return near.length ? Math.max(f.first, Math.round(near.reduce((a, p) => a + p.level, 0)/near.length) + Math.floor(this.luck()*3) - 1) : f.first; }
}
const signs = u => Object.fromEntries(SIGNS.filter(k => u[k] > 0).map(k => [k, +u[k].toFixed(2)])), wounds = u => u.marks?.map(m => m.kind) ?? [];

export class Place {
  constructor(id, kind, members, rnd) { const k = KINDS[kind]; Object.assign(this, { id, kind, members, map: MAPS[k.map], mapName: k.map, rnd, players: new Set(), n: 0, tick: 0, emptied: 0, said: new Map(), close: CLOSE }); this.fight = new Arena({ alone: false, grows: true, keepUp: true, rnd, foes: k.foes, start: this.map.start, map: this.map }); this.folk = new Folk(this.fight, k.folk); this.units = this.fight.units; for (const u of this.units.values()) u.told = this.look(u); }
  freeId() { do this.n = this.n % 59999 + 1; while (this.units.has(this.n)); return this.n; }                      // players 1 to 59999, enemies from 60000 (combat.js)
  look(u) { return { hp: u.hp, weapon: u.weapon, state: u.state, gone: u.gone, sex: u.sex, name: u.name, level: u.level, max: u.max, wears: !u.player ? u.wears ?? "" : WORN.includes("chest") ? pack(u.gear, LOOKS) : START }; }       // what everybody may know about somebody
  card(u) { const S = u.player?.S; return { id: u.id, team: u.team, ...own(this.look(u)), ...signs(u), ...(u.marks?.length ? { marks: wounds(u) } : {}), x: u.x, y: u.y, z: S ? S.z : this.map.gz(u.x, u.y), h: u.h }; }
  tell(o, but) { const s = JSON.stringify(o); for (const p of this.players) if (p !== but) p.send(s); }

  add(p, at, now) {
    p.place = this; p.S = newMover(at); p.queue.length = 0; p.heard = now; p.epoch = p.epoch + 1 & 255; p.last = {}; p.at = undefined;
    const u = p.unit = this.fight.add({ id: p.id = this.freeId(), name: p.name, sex: p.sex, weapon: p.weapon, x: at.x, y: at.y, h: at.h, player: p, saved: p.grown }); if (p.hp > 0) u.hp = Math.min(p.hp, u.max); if (!p.grown && Object.hasOwn(WEAPONS, p.weapon) && p.weapon !== u.weapon) { this.fight.wield(u, p.weapon); this.fight.events = this.fight.events.filter(e => e.who !== u); }
    for (const k in p.cool?.left) { const left = p.cool.left[k] - (now - p.cool.at); if (left > 0) u.cool[k] = left; } for (const f of this.fight.foes) { const q = f.loot && !f.gone && p.piles?.find(([m]) => m === f.loot); if (q) f.loot.set(u, q[1]); } p.piles = p.piles?.filter(q => !this.fight.foes.some(f => f.loot === q[0]));      // a reload neither makes abilities ready nor loses what still lies there
    u.told = this.look(u); this.players.add(p);
    p.send(JSON.stringify({ type: "place", close: this.close, epoch: p.epoch, kind: this.kind, map: this.mapName, id: p.id, tick: this.tick, units: [...this.units.values()].map(v => this.card(v)) })); this.tell({ type: "enter", unit: this.card(u) }, p); p.fresh = true; p.cools = {}; p.piled = new Map(); this.self(p); this.piles();
  }
  remove(p, now) { if (!this.players.delete(p)) return; const u = p.unit; Object.assign(p, { hp: u.hp, weapon: u.weapon, grown: save(u), cool: { at: now, left: { ...u.cool } }, piles: [...this.fight.foes.filter(f => f.loot?.has(u)).map(f => [f.loot, f.loot.get(u), now]), ...(p.piles ?? []).filter(q => now - q[2] < 90)] }); this.fight.remove(u); this.said.delete(p.id); this.tell({ type: "leave", id: p.id }); p.place = p.unit = null; if (!this.players.size) this.emptied = now; }
  putAt(p, at) { p.S = newMover(at); p.queue.length = 0; p.epoch = p.epoch + 1 & 255; Object.assign(p.unit, { x: at.x, y: at.y, h: at.h }); p.send(JSON.stringify({ type: "moved", epoch: p.epoch, x: at.x, y: at.y, z: at.z, h: at.h })); }

  // what a player may ask of the rules. Everything is checked here: the browser only asks
  ask(p, m) { const F = this.fight, u = p.unit, t = m.id == null ? null : F.find(m.id); p.last = {};       // whatever comes of it, the answer is sent again
    if (m.type === "target") { if (m.id == null) F.target(u, null); else if (t && t !== u && !t.gone && Math.hypot(t.x - u.x, t.y - u.y) < SIGHT) F.target(u, t); }
    if (m.type === "attack") F.attack(u, m.on === true && !!u.target);
    if (m.type === "wield" && u.hp > 0) { F.wield(u, m.weapon); p.weapon = u.weapon; }
    if (m.type === "use") F.use(u, m.skill); if (m.type === "learn") F.learn(u, m.skill); if (m.type === "unlearn") F.unlearn(u); if (m.type === "grab" && t) F.grab(u, t, m.what); if (m.type === "equip") F.equip(u, m.slot); if (m.type === "unequip") F.unequip(u, m.slot); if (m.type === "discard") F.discard(u, m.slot);
    if (m.type === "cheat" && this.cheat) { while (u.level < Math.min(10, +m.level || 1)) F.gain(u, need(u.level) - u.xp); }      // only on test servers
    // looking at somebody's gear: only players, only nearby, and only what they wear; bag, coins and skills stay their own business
    if (m.type === "inspect" && t?.player && t !== u && this.tick - (p.peeked ?? -9) > 4) { p.peeked = this.tick; if (Math.hypot(t.x - u.x, t.y - u.y) < REACH) p.send(JSON.stringify({ type: "inspected", id: t.id, gear: t.gear })); }
    if (m.type === "revive") F.revive(u); }

  // what only the player may know: level, things, skills; when each ability is ready; what lies on the bodies for them
  self(p) {
    const u = p.unit; if (p.fresh) { p.fresh = false; p.send(JSON.stringify({ type: "self", level: u.level, xp: u.xp, coins: u.coins, learned: [...u.learned], gear: u.gear, bag: u.bag })); }
    let odd = false; for (const k of new Set([...Object.keys(u.cool), ...Object.keys(p.cools)])) if (Math.abs((u.cool[k] ?? 0) - Math.max(0, (p.cools[k] ?? 0) - TICK)) > .06) odd = true; p.cools = { ...u.cool }; if (odd) p.send(JSON.stringify({ type: "cool", cool: Object.fromEntries(Object.entries(u.cool).map(([k, v]) => [k, +v.toFixed(2)])) }));      // the page counts down by itself; only surprises are told
  }
  piles() { const now = new Map(); for (const f of this.fight.foes) if (f.loot && !f.gone) for (const [u, pile] of f.loot) { const p = u.player; if (!now.has(p)) now.set(p, new Map()); now.get(p).set(f.id, JSON.stringify(pile)); }
    for (const p of this.players) { const a = now.get(p) ?? new Map(), b = p.piled; if (!a.size && !b.size) continue; for (const [id, s] of a) if (b.get(id) !== s) p.send(`{"type":"pile","id":${id},"pile":${s}}`); for (const id of b.keys()) if (!a.has(id)) p.send(`{"type":"pile","id":${id},"pile":null}`); p.piled = a; } }
  // whoever stands still isn't told again and again. When they move on, their last moment of standing goes first, so that nobody sees them glide off early
  calm(out) {
    const list = [], A = .001; for (const s of out) { const rest = !s.go && !s.air, l = this.said.get(s.id);
      if (l && rest && l.rest && Math.abs(s.x - l.s.x) < A && Math.abs(s.y - l.s.y) < A && Math.abs(s.z - l.s.z) < A && s.turn === l.s.turn && s.want === l.s.want) { l.held = s; if (this.tick - l.tick < STILL) continue; } else if (l?.held && l.held.t !== s.t) { l.held.mark = true; list.push(l.held); }
      if (rest || !l || this.tick - l.wide >= SELDOM) s.mark = true; this.said.set(s.id, { s, rest, tick: this.tick, wide: s.mark ? this.tick : l.wide, held: null }); list.push(s); } return list; }      // mark: everybody gets it, however far away. wide: the last tick in which that was so
  // which entries this player gets: runs of [from, to) in the list, nothing about themselves
  pick(p, list) { const runs = [], { x, y } = p.S, R = this.close*this.close; let from = -1; list.forEach((s, i) => { const yes = s.id !== p.id && (s.mark || (s.x - x)**2 + (s.y - y)**2 < R); if (yes && from < 0) from = i; if (!yes && from >= 0) { runs.push(from, i); from = -1; } }); if (from >= 0) runs.push(from, list.length); return runs; }

  step(now, elapsed) {
    this.tick++; const out = [], F = this.fight;
    for (const p of this.players) { p.run(now, elapsed, this.map, out); const u = p.unit, S = p.S; u.x = S.x; u.y = S.y; u.h = S.h; u.speed = S.speed; u.air = S.air; }
    this.folk.step(TICK); const news = []; for (const e of F.step(TICK)) { if (e.type === "revive") this.putAt(e.who.player, spawn(this.map, this.rnd)); const p = (e.type === "note" || e.type === "pay" || e.type === "worn" || e.type === "level" ? e.who : e.to)?.player; if (p && KEEPS.has(e.type)) { p.fresh = true; if (e.type !== "xp") p.keptAt = Math.min(p.keptAt, now - SAVE + 2); }      // something worth saving soon
      if (e.type === "note") p.send(JSON.stringify(plain(e))); else if (PRIVATE.has(e.type)) (p.news ??= []).push(plain(e)); else news.push(plain(e)); }
    for (const u of this.units.values()) { const is = this.look(u), d = {}; let any = false; for (const k in is) if (is[k] !== u.told[k]) { d[k] = is[k]; any = true; }
      for (const k of SIGNS) { const v = u[k] > 0 ? u[k] : 0, t = u.timed ??= {}; if (Math.abs(v - Math.max(0, (t[k] ?? 0) - TICK)) > .06) { d[k] = +v.toFixed(2); any = true; } t[k] = v; } if (u.marks) { const w = wounds(u), s = w.join(); if (s !== (u.wounds ?? "")) { u.wounds = s; d.marks = w; any = true; } } if (any) { u.told = is; news.push({ type: "unit", id: u.id, ...d }); } }
    const t = this.tick*Math.round(TICK/UNIT) >>> 0; for (const f of F.foes) if (!f.gone) out.push({ id: f.id, t, x: f.x, y: f.y, z: this.map.gz(f.x, f.y) - f.sink*f.sink*.55, turn: packTurn(f.h), want: 0, air: false, back: false, go: f.speed > .12 });
    for (const f of F.folk) out.push({ id: f.id, t, x: f.x, y: f.y, z: this.map.gz(f.x, f.y), turn: packTurn(f.h), want: 0, air: false, back: false, go: f.speed > .12 });
    this.piles(); for (const p of this.players) { this.self(p); if (p.news) { p.send(JSON.stringify({ type: "news", tick: this.tick, news: p.news })); p.news = null; } }
    if (news.length) this.tell({ type: "news", tick: this.tick, news });
    const list = this.calm(out), block = writeSamples(list);
    for (const p of this.players) { const u = p.unit, me = { target: u.target?.id ?? null, attacking: u.attacking, engaged: F.engaged(u), next: u.next ?? null }, d = {}; let any = false; for (const k in me) if (me[k] !== p.last[k]) { d[k] = me[k]; any = true; } if (any || u.cd > (p.cd ?? 0)) p.send(JSON.stringify({ type: "me", ...d, cd: Math.max(0, u.cd) })); p.last = me; p.cd = u.cd;
      if (!p.full?.()) p.send(writeWorld(p.epoch, this.tick, p.ack, p.S, block, this.pick(p, list))); }
  }
}

export class World {
  constructor({ rnd = Math.random, store = null, close = CLOSE, cheat = false } = {}) { this.cheat = cheat; this.rnd = rnd; this.close = close; this.store = store; this.places = new Map(); this.players = new Map(); this.memory = new Map(); this.count = 0; this.strangers = 0; this.now = null; this.time = 0; this.groups = new Groups(this); this.open("island"); }
  open(kind, members = null) { const place = new Place(`${kind}-${++this.count}`, kind, members, this.rnd); place.emptied = this.time; place.close = this.close; place.cheat = this.cheat; place.fight.share = (f, harm) => this.groups.share(f, harm, place.fight.players); this.places.set(place.id, place); return place; }
  find(kind, key) { for (const p of this.places.values()) if (p.kind === kind && (!p.members || p.members.has(key))) return p; return this.open(kind, KINDS[kind].shared ? null : new Set([key])); }
  freeName(wish, me) { const taken = new Set([...this.players.values()].filter(p => p !== me).map(p => p.name.toLowerCase())), free = n => !taken.has(n.toLowerCase()) && !this.store?.taken(n, me?.saved), base = cleanName(wish); if (!base) { let n; do n = `Traveller ${++this.strangers}`; while (!free(n)); return n; } let n = base; for (let i = 2; !free(n); i++) n = `${base.slice(0, 13).trim()} ${i}`; return n; }

  // key: the secret this browser was given. again: a window that lost its line, or whose old line is dead, comes back as itself. A second window next to a living one is somebody new, a guest
  join(hello, send, now = this.time) {
    let key = typeof hello.key === "string" && hello.key.length <= 64 ? hello.key : null, guest = hello.guest === true; const old = key && this.players.get(key); if (old) { if (hello.again === true) { old.close?.("again"); this.leave(old, now); } else { key = null; guest = true; } }
    const lately = key && this.memory.get(key), kept = !lately && key && this.store?.find("browser", key), known = lately?.is ?? kept; if (!known) key = crypto.randomUUID(); const p = new Player(key, send);
    if (lately) Object.assign(p, lately.is); else if (kept) Object.assign(p, { name: kept.name, sex: kept.sex, weapon: kept.weapon, hp: kept.hp, grown: kept.growth, home: this.settle(kept.at), saved: kept.id });
    else { p.name = this.freeName(cleanName(hello.name), p); if (SEXES.includes(hello.sex)) p.sex = hello.sex; if (Object.hasOwn(WEAPONS, hello.weapon)) p.weapon = hello.weapon; }
    this.players.set(key, p); this.memory.delete(key); let place = lately && this.places.get(lately.place); if (!place || (place.members && !place.members.has(key))) place = null; const at = place ? lately.at : p.home ?? spawn(MAPS.island, this.rnd);
    if (!known && !guest && this.store) p.saved = this.store.create("browser", key, { name: p.name, sex: p.sex, weapon: p.weapon, hp: 80, at }); p.keptAt = now;
    send(JSON.stringify({ type: "welcome", key, name: p.name, guest: !p.saved })); (place ?? this.find("island", key)).add(p, at, now); this.groups.back(p); return p;
  }
  settle(at) { const m = MAPS.island, q = { ...at }; if (![at.x, at.y, at.z, at.h].every(Number.isFinite)) return spawn(m, this.rnd); m.push(q, q.z, .28); m.keepIn(q); q.z = m.floorAt(q.x, q.y, q.z + .3); return q; }      // the island may have been rebuilt since
  // what the store keeps: who you are, and your spot on the island. The dead get up at the start
  record(p) { const { x, y, z, h } = p.S, dead = p.unit.hp <= 0; return { id: p.saved, name: p.name, sex: p.sex, weapon: p.unit.weapon, growth: save(p.unit), hp: dead ? p.unit.max : p.unit.hp, at: dead ? spawn(MAPS.island, this.rnd) : KINDS[p.place.kind].shared ? { x, y, z, h } : p.home ?? spawn(MAPS.island, this.rnd) }; }
  keep(list) { const all = list.filter(p => p.saved && p.place); if (this.store && all.length) try { this.store.saveAll(all.map(p => this.record(p))); } catch (e) { console.error("saving:", e.message); } for (const p of list) p.keptAt = this.time; }
  leave(p, now = this.time) { if (this.players.get(p.key) !== p) return; this.keep([p]); this.groups.away(p); const { x, y, z, h } = p.S, dead = p.unit.hp <= 0, place = p.place.id; p.place.remove(p, now); this.players.delete(p.key); const start = dead && spawn(MAPS.island, this.rnd); this.memory.set(p.key, { until: now + MEMORY, place: dead ? null : place, is: { name: p.name, sex: p.sex, weapon: p.weapon, hp: p.hp, home: dead ? start : p.home, saved: p.saved, grown: p.grown, cool: p.cool, piles: p.piles }, at: { x, y, z, h } }); }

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
  go(p, kind) { if (!Object.hasOwn(KINDS, kind) || p.place.kind === kind || p.unit.hp <= 0) return false; const { x, y, z, h } = p.S; if (KINDS[p.place.kind].shared) p.home = { x, y, z, h }; p.place.remove(p, this.time); const place = this.find(kind, p.key); place.add(p, KINDS[kind].shared && p.home ? p.home : spawn(place.map, this.rnd), this.time); return true; }

  // your steps, in order. false = nonsense, hang up
  steps(p, m) { if (m.epoch !== p.epoch) return true; if (p.queue.length + m.steps.length > 600) return false; let seq = m.first; for (const c of m.steps) { if (seq > (p.queue.at(-1)?.seq ?? p.ack)) { c.seq = seq; p.queue.push(c); } seq++; } return true; }
  ask(p, m) {
    if (m.type === "go") this.go(p, m.kind); else if (m.type === "talk") this.talk(p, m); else if (m.type === "group") this.groups.ask(p, m); else if (m.type === "call") { if (cleanName(m.name)) p.name = p.unit.name = this.freeName(m.name, p); this.keep([p]); } else if (m.type === "look") { if (SEXES.includes(m.sex)) p.sex = p.unit.sex = m.sex; } else p.place.ask(p, m);
  }
  step(now) { const elapsed = this.now === null ? TICK : Math.max(0, now - this.now); this.now = this.time = now; for (const place of this.places.values()) { if (place.players.size) place.step(now, elapsed); else if (place.members && now - place.emptied > EMPTY) this.places.delete(place.id); } const due = [...this.players.values()].filter(p => now - p.keptAt > SAVE); if (due.length) this.keep(due); if (this.memory.size) for (const [k, m] of this.memory) if (m.until < now) { this.memory.delete(k); this.groups.forget(k); } this.groups.step(now); }
}
