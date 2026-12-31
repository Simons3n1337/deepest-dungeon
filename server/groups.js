// Groups: up to five who see each other's health and can talk wherever they are. Whether a group shares a dungeon copy is NOT decided here.
// Members are known by their key, so a reload or a lost line doesn't put anybody out. The key is a secret: it never leaves this file.
import { cleanName } from "./world.js";
const MOST = 5, ANSWER = 60, PAUSE = 30, LOST = 60, LOOK = .25, NEAR = 30, EXTRA = .1;      // people; s to answer an invitation; s before the same person may ask again after a no; s after which an absent leader is replaced; s between two looks at everybody's health; m around an enemy within which members share; what every further member adds to the experience
export class Groups {
  constructor(world) { this.world = world; this.of = new Map(); this.asked = new Map(); this.paused = new Map(); this.looked = 0; }      // of: key -> group { lead, members }; asked: key of the invited -> { by, name, until }; paused: "who asked>whom" -> until
  note(p, text) { p?.send(JSON.stringify({ type: "note", text, talk: true })); }
  online(key) { return this.world.players.get(key); }
  tell(g, text) { for (const m of g.members) this.note(this.online(m.key), text); }
  entry(p) { return { key: p.key, name: p.name, sex: p.sex, level: p.unit.level, hp: Math.ceil(p.unit.hp), max: p.unit.max, panes: p.unit.panes, away: null }; }
  ask(p, m) { const DO = { invite: this.invite, accept: this.accept, decline: this.decline, leave: this.leave, kick: this.kick, lead: this.hand, point: this.point }; if (typeof m.do === "string" && Object.hasOwn(DO, m.do)) DO[m.do].call(this, p, m); }

  invite(p, m) {
    const name = cleanName(typeof m.name === "string" ? m.name : "").toLowerCase(), q = typeof m.id === "number" ? [...p.place.players].find(o => o.id === m.id) : name && [...this.world.players.values()].find(o => o.name.toLowerCase() === name), g = this.of.get(p.key), no = text => this.note(p, text), now = this.world.time;
    if (!q) return no("Nobody by that name is here."); if (q === p) return no("You can't invite yourself."); if (g && g.lead !== p.key) return no("Only the leader can invite."); if (g && g.members.length >= MOST) return no("Your group is full.");
    if (this.of.has(q.key)) return no(this.of.get(q.key) === g ? `${q.name} is already in your group.` : `${q.name} is already in a group.`); if (this.asked.has(q.key)) return no(`${q.name} already has an invitation to answer.`); const pause = `${p.key}>${q.key}`; if (this.paused.get(pause) > now) return no(`${q.name} said no just now. Try again a little later.`);
    if (!this.world.breathe(p, "Not so many invitations at once.")) return; this.asked.set(q.key, { by: p.key, name: q.name, until: now + ANSWER }); q.send(JSON.stringify({ type: "invited", by: p.name })); no(`You invite ${q.name} to a group.`);
  }
  accept(p) {
    const a = this.asked.get(p.key); if (!a) return this.note(p, "Nobody has invited you."); this.asked.delete(p.key); const by = this.online(a.by); let g = this.of.get(a.by); if (this.of.has(p.key)) return this.note(p, "You are already in a group."); if (!by || (g && g.lead !== a.by)) return this.note(p, "That invitation no longer stands."); if (g && g.members.length >= MOST) return this.note(p, "That group is full by now.");
    if (!g) { g = { lead: a.by, members: [this.entry(by)] }; this.of.set(a.by, g); this.withdraw(a.by); } this.tell(g, `${p.name} joins the group.`); g.members.push(this.entry(p)); this.of.set(p.key, g); this.note(p, `You join ${by.name}'s group. /p words: to the group. /leave: leave it.`);
  }
  decline(p) { const a = this.asked.get(p.key); if (!a) return; this.asked.delete(p.key); this.paused.set(`${a.by}>${p.key}`, this.world.time + PAUSE); this.note(this.online(a.by), `${p.name} says no.`); }
  withdraw(key) { if (this.asked.delete(key)) this.online(key)?.send(JSON.stringify({ type: "invited", by: null })); }
  leave(p) { const g = this.of.get(p.key); if (!g) return this.note(p, "You are not in a group."); this.out(g, p.key, `${p.name} leaves the group.`, "You leave the group."); }
  leading(p, m, what) { const g = this.of.get(p.key), name = cleanName(typeof m.name === "string" ? m.name : "").toLowerCase(); if (!g) return this.note(p, "You are not in a group."); if (g.lead !== p.key) return this.note(p, `Only the leader can ${what}.`); const q = g.members.find(o => o.name.toLowerCase() === name); if (!q) return this.note(p, "Nobody by that name is in your group."); return [g, q]; }
  kick(p, m) { const [g, q] = this.leading(p, m, "remove somebody") ?? []; if (!q) return; if (q.key === p.key) return this.leave(p); this.out(g, q.key, `${q.name} is no longer in the group.`, "You are no longer in the group."); }
  hand(p, m) { const [g, q] = this.leading(p, m, "hand over") ?? []; if (!q || q.key === p.key) return; if (!this.online(q.key)) return this.note(p, `${q.name} is away.`); g.lead = q.key; this.tell(g, `${q.name} leads the group now.`); }
  // a click on the map: everybody of the group in the same place sees the spot. Not more often than twice a second
  point(p, m) { const g = this.of.get(p.key), ok = v => typeof v === "number" && Math.abs(v) < 1e4; if (!g || !ok(m.x) || !ok(m.y) || this.world.time - (p.pointed ?? -9) < .5) return; p.pointed = this.world.time; const s = JSON.stringify({ type: "pointed", name: p.name, x: m.x, y: m.y }); for (const o of g.members) { const q = this.online(o.key); if (q?.place === p.place) q.send(s); } }
  out(g, key, text, own) { g.members = g.members.filter(o => o.key !== key); this.of.delete(key); this.note(this.online(key), own); this.tell(g, text); if (g.members.length < 2) { this.tell(g, "The group has broken up."); for (const o of g.members) this.of.delete(o.key); g.members = []; return; } if (g.lead === key) this.next(g); }
  next(g) { const q = g.members.find(o => o.key !== g.lead && this.online(o.key)) ?? g.members.find(o => o.key !== g.lead); if (!q) return; g.lead = q.key; this.tell(g, `${q.name} leads the group now.`); }

  // the others of somebody's group who are in the same place
  friends(p, place) { const g = p && this.of.get(p.key), L = []; if (g) for (const o of g.members) { const q = o.key !== p.key && this.online(o.key); if (q && q.place === place && q.unit) L.push(q.unit); } return L; }

  // Who is rewarded for an enemy, for Fight's `share`: what a group did counts as done together and is divided equally among its living members nearby, whoever struck the blows.
  // Somebody outside the group is still paid by their own damage. Everybody on the list also gets their own things.
  share(f, harm, players) {
    const all = [...harm.values()].reduce((a, n) => a + n, 0), sides = new Map(), out = []; for (const [u, n] of harm) { const s = this.of.get(u.player?.key) ?? u; sides.set(s, (sides.get(s) ?? 0) + n); }
    for (const [s, n] of sides) { const who = s.members ? players.filter(u => u.hp > 0 && this.of.get(u.player?.key) === s && (harm.has(u) || Math.hypot(u.x - f.x, u.y - f.y) < NEAR)) : [s]; for (const u of who) out.push([u, n/all*(1 + EXTRA*(who.length - 1))/who.length]); } return out;
  }

  // ---- coming and going
  away(p) { this.look(p.key); const o = this.of.get(p.key)?.members.find(o => o.key === p.key); if (o) o.away = this.world.time; const a = this.asked.get(p.key); if (a) { this.asked.delete(p.key); this.note(this.online(a.by), `${p.name} is gone.`); } }
  back(p) { const o = this.of.get(p.key)?.members.find(o => o.key === p.key); if (o) o.away = null; }
  forget(key) { const g = this.of.get(key); if (g) this.out(g, key, `${g.members.find(o => o.key === key).name} is no longer in the group.`, ""); }
  look(key) { const p = this.online(key), o = p?.unit && this.of.get(key)?.members.find(o => o.key === key); if (o) Object.assign(o, { name: p.name, sex: p.sex, level: p.unit.level, hp: Math.ceil(p.unit.hp), max: p.unit.max, panes: p.unit.panes }); }
  // what one of them gets to see. id: the number by which the page knows that person, 0 if they are elsewhere
  view(p) { const g = this.of.get(p.key); return g ? { lead: g.lead === p.key, list: g.members.filter(o => o.key !== p.key).map(o => { const q = this.online(o.key); return { name: o.name, sex: o.sex, level: o.level, hp: o.hp, max: o.max, panes: o.panes, id: q?.place === p.place ? q.id : 0, away: !q, lead: g.lead === o.key }; }) } : { lead: false, list: [] }; }
  step(now) {
    if (now - this.looked < LOOK) return; this.looked = now; for (const [key, a] of this.asked) if (a.until < now) { this.withdraw(key); this.note(this.online(a.by), `${a.name} did not answer.`); } for (const [k, t] of this.paused) if (t < now) this.paused.delete(k);
    for (const g of new Set(this.of.values())) { for (const o of g.members) this.look(o.key); const l = g.members.find(o => o.key === g.lead); if (l.away !== null && now - l.away > LOST && g.members.some(o => this.online(o.key))) this.next(g); }
    for (const p of this.world.players.values()) { if (!p.grouped && !this.of.has(p.key)) continue; const v = JSON.stringify({ type: "group", ...this.view(p) }); if (v !== p.grouped) { p.grouped = v; p.send(v); } if (!this.of.has(p.key)) p.grouped = null; }
  }
}
