// The fighting rules as the browser sees them. It has the same commands as combat.js, but only asks: the server decides, and its answers come back as the same events.
import { Fight, PRIVATE, WANES as ALL } from "./combat.js"; import { TICK } from "./shared/proto.js"; import { LOOK } from "./shared/hair.js"; import { load, sum, colours, special, known, onShield } from "./growth.js"; import { powers, fresh, LASTING } from "./powers.js"; const WANES = ALL.filter(k => k !== "free" && k !== "breath").concat("bleed", "burn");
export class NetFight extends Fight {
  constructor(net) {
    super({ alone: false }); this.net = net; this.due = []; this.hot = false; this.me = { id: 0, team: "player", name: "You", weapon: "sword", hp: 80, max: 80, x: 0, y: 0, h: 0, speed: 0, cd: 0, attacking: false, target: null, air: false, next: null, ...load(null), own: fresh(), shell: 0, fires: [], snare: null, views: new Map() }; this.me.pw = powers(this.me, { special: () => special(this.me.gear.main), within: () => [], far: () => 9, target: () => null }); this.adds();
    Object.assign(net.on, { place: (m, me) => { this.units.clear(); this.foes = []; this.folk = []; this.players = []; this.due = []; this.hot = false; this.told = null; Object.assign(this.me, { attacking: false, target: null, cd: 0, next: null, cool: {}, own: fresh(), ...Object.fromEntries(WANES.map(k => [k, 0])) }, me); if (net.own) net.own.S.fleet = 1; this.enter(this.me); this.players.push(this.me); for (const c of this.chests) { const s = m.chests?.[c.no] ?? 0; c.open = s > 0; c.done = s > 1; c.loot = null; } this.on?.clear(); for (const u of m.units) if (u.id !== m.id) this.meet(u); this.on?.arrived(m); },
      enter: u => this.meet(u), leave: id => this.part(id), moved: () => this.on?.moved(), news: m => { for (const e of m.news) e.no = this.heard = (this.heard ?? 0) + 1; this.due.push(m); }, note: m => this.say("note", { who: this.me, text: m.text }),
      me: m => { const u = this.me, t = u.target; if ("target" in m) this.told = m.target; if ("target" in m && !(m.target === null && t?.team === "foe" && t.hp > 0 && !t.gone)) u.target = this.units.get(m.target) ?? null;      // the server lets go of the dead a moment before one sees them die: then happen() does it. And whoever has been picked since then stays
        if ("attacking" in m) u.attacking = m.attacking; if ("engaged" in m) this.hot = m.engaged; if ("next" in m) u.next = m.next; u.cd = m.cd; },
      self: ({ type, learned, ...m }) => { const was = this.me.level; Object.assign(this.me, m, { learned: new Set(learned) }); this.adds(); this.on?.self?.(was); }, cool: m => { this.me.cool = m.cool; }, own: ({ type, long = 0, ...m }) => { Object.assign(this.me.own, fresh(), m, { slow: long ? { t: long } : null }); }, fleet: m => { this.fleet = m.fleet; if (net.own) net.own.S.fleet = m.fleet; }, pile: m => { const f = typeof m.id === "string" ? this.chests[+m.id.slice(1)] : this.units.get(m.id); if (f?.chest) { f.open = true; if (!m.pile) f.done = true; } if (f) f.loot = m.pile ? new Map([[this.me, m.pile]]) : null; this.on?.self?.(); } });
  }
  meet(card) { if (this.units.has(card.id)) return; const u = this.enter({ speed: 0, cd: 0, attacking: false, target: null, air: false, back: false, body: 0, sink: 0, gone: false, state: "home", ...card }); ({ foe: this.foes, folk: this.folk })[u.team]?.push(u) ?? this.players.push(u); this.on?.meet(u); }
  part(id) { const u = this.units.get(id); if (!u || u === this.me) return; this.units.delete(id); this.players = this.players.filter(p => p !== u); if (this.me.target === u) this.target(this.me, null); this.on?.part(u); }
  adds() { this.me.st = sum(this.me); this.me.panes = colours(this.me); }
  engaged(u) { return u === this.me && this.hot; }
  // ---- asking
  target(u, t) { const was = u.target; super.target(u, t); if (u.target !== was) this.choose(); }
  choose() { this.told = this.me.target?.id ?? null; this.net.say({ type: "target", id: this.told }); }      // told: whom the server takes for your target
  attack(u, on) { super.attack(u, on); if (u.attacking && this.told !== u.target?.id) this.choose(); this.net.say({ type: "attack", on: u.attacking }); }
  wield(u, weapon) { if (u.weapon !== weapon) this.net.say({ type: "wield", weapon }); }
  use(u, id) { if ((u.cool[id === "special" ? "special_" + special(u.gear.main)?.id : id] ?? 0) > (id === "parry" ? .05 : .3)) return this.note(u, "Not ready yet."); if (id === "parry") { u.cool.parry = u.pw.cool("parry"); this.say("use", { who: u, skill: id }); } this.net.say({ type: "use", skill: id, ...(id === "parry" && this.net.shown ? { at: +this.net.shown.toFixed(3) } : {}) }); }
  learn(u, panes) { this.net.say({ type: "learn", panes: [panes].flat() }); }
  unlearn(u, panes) { this.net.say({ type: "unlearn", panes }); }
  pane(u, frame, slot) { this.net.say({ type: "glass", frame, slot }); }
  bar(u, slot, skill) { this.net.say({ type: "bar", slot, skill }); }
  open(u, c) { this.net.say({ type: "open", chest: c.no }); }
  grab(u, f, what) { this.net.say({ type: "grab", id: f.id, what }); }
  equip(u, i) { this.net.say({ type: "equip", slot: i }); }
  unequip(u, slot) { this.net.say({ type: "unequip", slot }); }
  discard(u, i) { this.net.say({ type: "discard", slot: i }); }
  revive() { this.net.say({ type: "revive" }); }
  // ---- one picture: where everybody is now, and what has happened by now. Your own deeds are shown as soon as they are known, those of others at the moment you see them there
  step(dt) {
    this.time += dt; if (this.me.shield && this.net.shown && this.time > (this.seenAt ?? 0)) { this.seenAt = this.time + 2; this.net.say({ type: "seen", at: +this.net.shown.toFixed(3) }); }          // how far behind this page is: a timed parry is judged by what you saw
 this.me.cd -= dt; { const c = this.me.cool; for (const k in c) if ((c[k] -= dt) <= 0) delete c[k]; } { const o = this.me.own; for (const k of LASTING) if (o[k] > 0) o[k] = Math.max(0, o[k] - dt); if (o.slow && (o.slow.t -= dt) <= 0) o.slow = null; } for (const u of this.units.values()) for (const k of WANES) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt); for (const [id, p] of this.net.people) { const u = this.units.get(id); if (u) Object.assign(u, p.trail.is); }
    const now = this.net.shown ?? 0, out = this.events; this.events = [];
    for (const m of this.due) { const wait = []; for (const e of m.news) { if (m.tick*TICK - (e.ago ?? 0) > now && ![e.by ?? e.who ?? e.id, PRIVATE.has(e.type) ? this.me.id : 0].includes(this.me.id)) { wait.push(e); continue; } this.happen(e, out); } m.news = wait; } this.due = this.due.filter(m => m.news.length); return out;
  }
  happen({ type, no = 0, ...e }, out) {          // no: in this order it happened on the server. A blow that waited is shown late, so its health may be older or newer than what is known: the newest counts
    const health = (u, hp) => { if (no < (u.hpNo ?? 0)) return; u.hp = hp; u.hpNo = no; };
    if (type === "unit") { const u = this.units.get(e.id); if (!u) return; if (u === this.me) { for (const k of ["sex", ...LOOK]) delete e[k]; if (e.open > 0) { if (this.struck === this.time) this.struck = null; else { this.opens = [this.time, e.open]; delete e.open; } } else if (e.open === 0) this.opens = null; } if ("hp" in e) { health(u, e.hp); delete e.hp; } Object.assign(u, e); this.on?.changed(u); return; }
    if (type === "open") { const c = this.chests[e.chest]; if (!c) return; c.open = true; e.chest = c; }      // even if whoever opened it has just left
    for (const k of ["by", "to", "who", "from"]) if (k in e && typeof e[k] !== "string" && !(e[k] = this.units.get(e[k]))) return;      // from can also be a word: how somebody lay who gets up now
    if (type === "notice") e.who.down = null; if (type === "revive" && e.who === this.me) { this.me.target = null; this.me.attacking = false; }
    if (type === "use" && e.skill === "parry" && e.who === this.me) return;
    if (type === "land" && e.kind === "parry" && e.to === this.me) { e.to.openTo = e.by; if (this.opens) { e.to.open = Math.max(0, this.opens[1] - this.time + this.opens[0]); this.opens = null; } else this.struck = this.time; }          // you may strike back from the moment you see it. On a slow line you see it as soon as you hear of it: then the time for it comes right after, in the same message
    if (type === "land" || type === "tick") health(e.to, e.hp); if (type === "swing" && e.by !== this.me) e.by.target = e.to; if (type === "heal" || type === "pay") health(e.who, e.hp); if (type === "level" || type === "worn") { for (const k of ["level", "max", "weapon", "shield"]) if (k in e) e.who[k] = e[k]; if ("hp" in e) health(e.who, e.hp); } if (type === "die") { health(e.who, 0); if (e.who.team === "foe" && this.me.target === e.who) { this.me.target = null; this.me.attacking = false; } if (this.me.openTo === e.who) this.me.open = 0; } if (type === "revive") health(e.who, e.who.max); out.push({ type, ...e });
  }
}
