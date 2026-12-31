// The creatures of the crypts for game.js: each looks like a person to it (step, play, visible), and is drawn by mobs.js. The rules count headings the other way round.
import { VERSIONS } from "./versions.js"; import { bodyOf, tall } from "../shared/creatures.js";
// what flies off when they are hit: bone dust, the pale juice of a spider, the dark one of a beetle; the others bleed as we do
const INK = { skeleton: [.42, .37, .28], spider: [.15, .20, .05], beetle: [.10, .075, .03] }, MID = { spider: .45, skeleton: 1.15, rat: .28, beetle: .38, bat: 1.35 };
const IRON = { sword: "sword", club: "mace", pick: "axe" };      // what a skeleton holds sounds like that when it hits
const DEEDS = { fall: "death", stagger: "hurt", hurt: "hurt", bite: "bite", strike: "strike", heavy: "heavy" };
class Beast {
  constructor(a, u) { const V = VERSIONS[u.beast], s = V.size, b = bodyOf(u.beast); Object.assign(this, { beast: true, a, body: b, sex: u.beast, tall: tall(u.beast), mid: MID[b]*s, long: .35*s, ink: INK[b], iron: V.wears?.map(w => IRON[w]).find(Boolean), fight: false, x: 0, z: 0, off: false, lv: 0 }); }
  get visible() { return this.a.visible; } set visible(v) { this.a.visible = v; }
  get act() { return this.a.act; } set act(v) {} get at() { return this.a.at; } set at(v) {}
  /** where its name stands: over the head, over the sleeper on the floor, under the roof for the bat that hangs there */
  get top() { return this.dead ? .35 : this.down === "hangs" ? Math.max(1, this.roof - .2) : this.down === "lies" ? .45 : this.tall; }
  appear(u) { this.dead = u.hp <= 0; this.down = this.dead ? null : u.down ?? null; this.roof = u.roof ?? 3; this.fresh = true; this.a.visible = !u.gone; }
  play(name) { const d = DEEDS[name]; if (!d || this.dead) return; if (d === "death") { this.dead = true; this.down = null; } this.a.play(d); }
  notice(from) { if (this.dead) return; this.down = null; this.a.play(from === "lies" ? "rise" : from === "hangs" ? "wake" : "notice"); }
  recoil() { if (!this.dead && !this.a.act) this.a.play("hurt"); }
  ready() {} arm() {} shield() {} bite() {}
  step(dt, x, y, z, h) { const a = this.a; if (this.fresh) { this.fresh = false; a.put(x, -z, y, -h); if (this.down === "lies") a.lay(); else if (this.down === "hangs") a.hang(this.roof); if (this.dead) { a.play("death"); for (let i = 0; i < 80; i++) a.step(.05, x, -z, y, -h); } } this.x = x; this.y = y; this.z = z; a.step(dt, x, -z, y, -h); }
}
/** a floor keeps its creatures: whoever comes back after a lost line finds the same animals */
export function beasts(zoo) { const known = new Map(); return { known, bodies: ["spider", "skeleton", "rat", "beetle", "bat"], take(u, z) { let p = known.get(u.id); if (!p || p.sex !== u.beast) known.set(u.id, p = new Beast(zoo.add(u.beast, u.x, u.y, z, -u.h), u)); p.appear(u); return p; } }; }
