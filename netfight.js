// The fighting rules as the browser sees them. It has the same commands as combat.js, but only asks: the server decides, and its answers come back as the same events.
import { Fight, PRIVATE } from "./combat.js"; import { TICK } from "./shared/proto.js"; import { load, sum } from "./growth.js"; const WANES = ["brace", "lit", "safe", "dim", "daze"], drawn = marks => marks.map(kind => ({ kind }));
export class NetFight extends Fight {
  constructor(net) {
    super({ alone: false }); this.net = net; this.due = []; this.hot = false; this.me = { id: 0, team: "player", name: "You", weapon: "sword", hp: 80, max: 80, x: 0, y: 0, h: 0, speed: 0, cd: 0, attacking: false, target: null, air: false, next: null, ...load(null) }; this.me.st = sum(this.me);
    Object.assign(net.on, { place: (m, me) => { this.units.clear(); this.foes = []; this.folk = []; this.players = []; this.due = []; this.hot = false; Object.assign(this.me, { attacking: false, target: null, cd: 0, next: null, cool: {}, ...Object.fromEntries(WANES.map(k => [k, 0])) }, me, { marks: drawn(me.marks ?? []) }); this.enter(this.me); this.players.push(this.me); this.on?.clear(); for (const u of m.units) if (u.id !== m.id) this.meet(u); this.on?.arrived(m); },
      enter: u => this.meet(u), leave: id => this.part(id), moved: () => this.on?.moved(), news: m => this.due.push(m), note: m => this.say("note", { who: this.me, text: m.text }),
      me: m => { const u = this.me; if ("target" in m) u.target = this.units.get(m.target) ?? null; if ("attacking" in m) u.attacking = m.attacking; if ("engaged" in m) this.hot = m.engaged; if ("next" in m) u.next = m.next; u.cd = m.cd; },
      self: ({ type, learned, ...m }) => { Object.assign(this.me, m, { learned: new Set(learned) }); this.me.st = sum(this.me); this.on?.self?.(); }, cool: m => { this.me.cool = m.cool; }, pile: m => { const f = this.units.get(m.id); if (f) f.loot = m.pile ? new Map([[this.me, m.pile]]) : null; this.on?.self?.(); } });
  }
  meet(card) { if (this.units.has(card.id)) return; const u = this.enter({ speed: 0, cd: 0, attacking: false, target: null, air: false, back: false, body: 0, sink: 0, gone: false, state: "home", ...card, marks: drawn(card.marks ?? []) }); ({ foe: this.foes, folk: this.folk })[u.team]?.push(u) ?? this.players.push(u); this.on?.meet(u); }
  part(id) { const u = this.units.get(id); if (!u || u === this.me) return; this.units.delete(id); this.players = this.players.filter(p => p !== u); if (this.me.target === u) this.target(this.me, null); this.on?.part(u); }
  engaged(u) { return u === this.me && this.hot; }
  // ---- asking
  target(u, t) { const was = u.target; super.target(u, t); if (u.target !== was) this.net.say({ type: "target", id: u.target?.id ?? null }); }
  attack(u, on) { super.attack(u, on); this.net.say({ type: "attack", on: u.attacking }); }
  wield(u, weapon) { if (u.weapon !== weapon) this.net.say({ type: "wield", weapon }); }
  use(u, id) { if ((u.cool[id] ?? 0) > .3) return this.note(u, "Not ready yet."); this.net.say({ type: "use", skill: id }); }
  learn(u, id) { this.net.say({ type: "learn", skill: id }); }
  unlearn() { this.net.say({ type: "unlearn" }); }
  grab(u, f, what) { this.net.say({ type: "grab", id: f.id, what }); }
  equip(u, i) { this.net.say({ type: "equip", slot: i }); }
  unequip(u, slot) { this.net.say({ type: "unequip", slot }); }
  discard(u, i) { this.net.say({ type: "discard", slot: i }); }
  revive() { this.net.say({ type: "revive" }); }
  // ---- one picture: where everybody is now, and what has happened by now. Your own deeds are shown as soon as they are known, those of others at the moment you see them there
  step(dt) {
    this.time += dt; this.me.cd -= dt; { const c = this.me.cool; for (const k in c) if ((c[k] -= dt) <= 0) delete c[k]; } for (const u of this.units.values()) for (const k of WANES) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt); for (const [id, p] of this.net.people) { const u = this.units.get(id); if (u) Object.assign(u, p.trail.is); }
    const now = this.net.shown ?? 0, out = this.events; this.events = [];
    for (const m of this.due) { const late = m.tick*TICK > now, wait = []; for (const e of m.news) { if (late && ![e.by ?? e.who ?? e.id, PRIVATE.has(e.type) ? this.me.id : 0].includes(this.me.id)) { wait.push(e); continue; } this.happen(e, out); } m.news = wait; } this.due = this.due.filter(m => m.news.length); return out;
  }
  happen({ type, ...e }, out) {
    if (type === "unit") { const u = this.units.get(e.id); if (!u) return; if (u === this.me) delete e.sex; if (e.marks) e.marks = drawn(e.marks); Object.assign(u, e); this.on?.changed(u); return; }
    for (const k of ["by", "to", "who"]) if (k in e && !(e[k] = this.units.get(e[k]))) return;
    if (type === "land") e.to.hp = e.hp; if (type === "swing" && e.by !== this.me) e.by.target = e.to; if (type === "tick") e.to.hp = e.hp; if (type === "heal" || type === "pay") e.who.hp = e.hp; if (type === "level" || type === "worn") for (const k of ["level", "hp", "max", "weapon"]) if (k in e) e.who[k] = e[k]; if (type === "die") e.who.hp = 0; if (type === "revive") e.who.hp = e.who.max; out.push({ type, ...e });
  }
}
