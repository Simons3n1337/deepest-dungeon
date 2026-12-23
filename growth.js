// Growing stronger: levels, things to find, the tree of skills. Tables and sums only: no drawing, no browser. combat.js asks here, the screen reads the names and texts
import { WEAPONS } from "./combat.js";      // used inside functions only: the two files need each other
export const TOP = 10, BAG = 20, WORN = ["main", "neck", "ring1", "ring2"];
export const need = level => 60*level + 15*level*level;                                                        // experience from this level to the next
export const worth = (foe, level) => Math.max(1, Math.round((20 + 5*foe)*Math.max(.1, Math.min(1.3, 1 + (foe - level)*.15))));      // a stronger enemy teaches more, a weak one hardly anything

// ---- what you can do. cool = seconds until you can do it again. Strikes use the weapon and need a target in reach
export const SKILLS = {
  blow: { name: "Hard blow", cool: 7, strike: true, times: 1.6, move: "slash", text: "One heavy blow for 160% of your weapon's damage." },
  vein: { name: "Open vein", cool: 9, strike: true, times: .8, move: "slashb", text: "A quick cut for 80% damage. The wound bleeds for another full blow over 8 seconds." },
  brace: { name: "Brace", cool: 16, lasts: 4, armed: true, text: "For 4 seconds you parry every blow that comes from in front of you. Needs a weapon in hand." },
  flare: { name: "Flare", cool: 14, reach: 5, text: "Your lantern flares up. It burns every enemy within 5 metres, and for 4 seconds they miss far more often." },
};
// ---- the tree: three paths, four steps down each. A step needs the one above it. Where a step has two skills you can only ever have one of them
export const PATHS = [
  { id: "edge", name: "The Edge", about: "Kill it before it kills you.", steps: [
    [{ id: "keen", name: "Keen edge", text: "Heavy blows come twice as often: 15 in 100 instead of 7." }],
    [{ id: "vein", skill: "vein" }],
    [{ id: "deep", name: "Slow death", text: "Open vein bleeds twice as long, and a second wound adds to the first." }, { id: "price", name: "Blood price", text: "Open vein does double damage, but costs you 8% of your own health each time." }],
    [{ id: "harvest", name: "Red harvest", text: "When an enemy dies bleeding or burning by your hand, you get 15% of your health back and every ability is ready again." }]] },
  { id: "iron", name: "The Iron", about: "Let them break themselves on you.", steps: [
    [{ id: "feet", name: "Set feet", text: "Stand still for a second and you take a quarter less damage, until you move." }],
    [{ id: "brace", skill: "brace" }],
    [{ id: "riposte", name: "Riposte", text: "Every time you parry, you strike back at once for half a blow." }, { id: "unbroken", name: "Unbroken", text: "Every time you parry, you get 6% of your health back." }],
    [{ id: "stand", name: "Last stand", text: "A blow that would kill you leaves you at 1 health, and nothing can hurt you for 3 seconds. Once every 90 seconds." }]] },
  { id: "light", name: "The Lantern", about: "The dark is full of things that hate the light.", steps: [
    [{ id: "warm", name: "Warm light", text: "You start to heal 2 seconds after a fight instead of 5, and twice as fast." }],
    [{ id: "flare", skill: "flare" }],
    [{ id: "wild", name: "Wildfire", text: "Whoever is caught in Flare burns for another 8 seconds." }, { id: "blind", name: "Blinding", text: "Whoever is caught in Flare stands dazed for 2.5 seconds." }],
    [{ id: "lit", name: "Lit blade", text: "For 8 seconds after Flare your blows do 20% more damage." }]] },
];
export const NODES = Object.fromEntries(PATHS.flatMap(p => p.steps.flatMap((s, row) => s.map(n => [n.id, { ...n, ...(n.skill ? { name: SKILLS[n.skill].name, text: SKILLS[n.skill].text } : {}), path: p.id, row, or: s.find(o => o !== n)?.id ?? null, above: row ? p.steps[row - 1].map(o => o.id) : null }]))));
export const points = u => u.level - 1 - u.learned.size;
// why a skill can't be learned now, or null if it can
export const barred = (u, id) => { const n = Object.hasOwn(NODES, id) ? NODES[id] : null; if (!n) return "No such skill."; if (u.learned.has(id)) return "You already have this."; if (n.or && u.learned.has(n.or)) return `You chose ${NODES[n.or].name} instead.`; if (n.above && !n.above.some(o => u.learned.has(o))) return `Needs ${n.above.map(o => NODES[o].name).join(" or ")} first.`; if (points(u) < 1) return u.level < TOP ? "You get a skill point with your next level." : "You have used all your skill points."; return null; };
export const known = u => ["blow", ...["vein", "brace", "flare"].filter(s => u.learned.has(s))];

// ---- things. { kind, grade, level, lines: [[what, how much]], gift?, name? }
export const KINDS = { sword: { slot: "main", name: "Notched sword" }, axe: { slot: "main", name: "Bearded axe" }, mace: { slot: "main", name: "Six-bladed mace" }, ring: { slot: "ring", name: "Ring" }, charm: { slot: "neck", name: "Amulet" } };
export const GRADES = [{ name: "Worn", odds: .34, power: .9, lines: 0 }, { name: "Sturdy", odds: .38, power: 1, lines: 0 }, { name: "Fine", odds: .22, power: 1.08, lines: 1 }, { name: "Relic", odds: .06, power: 1.16, lines: 2 }];
const LINES = { might: { at: l => 1 + l*.35, top: 12, text: n => `+${n} damage with every blow` }, vigour: { at: l => 5 + l*2.2, top: 60, text: n => `+${n} health` }, keen: { at: l => 2 + l*.35, top: 10, text: n => `+${n} in 100 blows are heavy` }, ward: { at: l => .8 + l*.18, top: 5, text: n => `Blows hurt you ${n} less` }, mend: { at: l => 1 + l*.3, top: 8, text: n => `Heals ${n} every 5 seconds, even in a fight` }, leech: { at: l => .7 + l*.15, top: 4, text: n => `Heals ${n} with every blow that lands` } };
export const GIFTS = { first: "Your first blow against an unhurt enemy is always a heavy one.", feast: "Every kill gives back 12% of your health.", thorns: "Whoever hits you takes 3 damage.", quick: "Your abilities are ready 15% sooner." };
const RELICS = { sword: ["Widow's Answer", "Low Tide", "Nightmarrow"], axe: ["Orchard's End", "Kindling", "The Long No"], mace: ["The Quiet Bell", "Toll", "Six Sorrows"], ring: ["Ninth Oath", "Cinder Band", "The Drowned Vow"], charm: ["Moth Lantern", "Saint's Tooth", "Salt and Ash"] }, ONES = { ring: ["Bone ring", "Silver ring"], charm: ["Bone amulet", "Silver amulet"] };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r()*list.length))];
export function find(level, r = Math.random, least = 0) {       // something an enemy of this level had on them
  let k = r(), grade = 0; while (grade < 3 && (k -= GRADES[grade].odds) >= 0) grade++; grade = Math.max(least, grade); const kind = pick(["sword", "axe", "mace", "ring", "ring", "charm"], r), trinket = !WEAPONS[kind]; if (trinket) grade = Math.max(1, grade);
  const lines = [], left = Object.keys(LINES), n = GRADES[grade].lines + (trinket ? 1 : 0) - (trinket && grade === 3 ? 1 : 0); while (lines.length < n) { const what = left.splice(Math.floor(r()*left.length), 1)[0]; lines.push([what, Math.max(1, Math.round(LINES[what].at(level)*(.85 + r()*.3)*(grade === 3 ? 1.25 : 1)))]); }
  return { kind, grade, level, lines, ...(grade === 3 ? { gift: pick(Object.keys(GIFTS), r), name: Math.floor(r()*3) } : {}) };
}
export const title = i => i.grade === 3 ? RELICS[i.kind][i.name ?? 0] : WEAPONS[i.kind] ? `${GRADES[i.grade].name} ${{ sword: "sword", axe: "axe", mace: "mace" }[i.kind]}` : ONES[i.kind][i.grade - 1] ?? KINDS[i.kind].name;
export const arms = i => { const w = WEAPONS[i.kind], k = GRADES[i.grade].power*(1 + .09*(i.level - 1)); return { min: Math.max(1, Math.round(w.min*k)), max: Math.max(2, Math.round(w.max*k)) }; };
export const tells = i => [...(WEAPONS[i.kind] ? [`${arms(i).min} to ${arms(i).max} damage`, `One blow every ${WEAPONS[i.kind].speed.toFixed(1)} seconds`] : []), ...i.lines.map(([k, n]) => LINES[k].text(n))];
export const perSecond = i => { const a = arms(i); return (a.min + a.max)/2/WEAPONS[i.kind].speed; };
const starts = kind => ({ kind, grade: 1, level: 1, lines: [] });

// ---- a player who can grow
export const fresh = () => ({ level: 1, xp: 0, coins: 0, kills: 0, learned: new Set(), gear: { main: starts("sword"), neck: null, ring1: null, ring2: null }, bag: [starts("axe"), starts("mace")], cool: {}, marks: [], stood: 0 });
export function sum(u) {                       // everything worn and learned, added up
  const worn = WORN.map(s => u.gear[s]).filter(Boolean), add = k => worn.reduce((a, i) => a + i.lines.reduce((b, [n, v]) => b + (n === k ? v : 0), 0), 0), l = u.level - 1;
  return { max: 80 + 8*l + add("vigour"), times: 1 + .07*l, might: add("might"), crit: .07 + (u.learned.has("keen") ? .08 : 0) + add("keen")/100, ward: add("ward"), mend: add("mend"), leech: add("leech"), gifts: new Set(worn.map(i => i.gift).filter(Boolean)), arms: u.gear.main ? arms(u.gear.main) : null };
}
// ---- keeping it. What comes back in is checked piece by piece: a saved game may be old, broken or made up
export const save = u => ({ v: 1, level: u.level, xp: u.xp, coins: u.coins, kills: u.kills, learned: [...u.learned], gear: u.gear, bag: u.bag });
const whole = (v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo;
export function clean(i) {
  if (!i || typeof i !== "object" || !Object.hasOwn(KINDS, i.kind)) return null; const grade = whole(i.grade, KINDS[i.kind].slot === "main" ? 0 : 1, 3), seen = new Set(), lines = (Array.isArray(i.lines) ? i.lines : []).filter(l => Array.isArray(l) && Object.hasOwn(LINES, l[0]) && Number.isFinite(l[1]) && !seen.has(l[0]) && seen.add(l[0])).slice(0, 2).map(([k, n]) => [k, whole(n, 1, LINES[k].top)]);
  return { kind: i.kind, grade, level: whole(i.level, 1, 20), lines, ...(grade === 3 ? { gift: Object.hasOwn(GIFTS, i.gift) ? i.gift : "first", name: whole(i.name, 0, 2) } : {}) };
}
export function load(data) {
  const g = fresh(); if (!data || typeof data !== "object" || data.v !== 1) return g; g.level = whole(data.level, 1, TOP); g.xp = g.level === TOP ? 0 : whole(data.xp, 0, need(g.level) - 1); g.coins = whole(data.coins, 0, 1e9); g.kills = whole(data.kills, 0, 1e9);
  g.bag = (Array.isArray(data.bag) ? data.bag : []).map(clean).filter(Boolean).slice(0, BAG); for (const s of WORN) { const i = clean(data.gear?.[s]); g.gear[s] = i && KINDS[i.kind].slot === s.replace(/\d/, "") ? i : null; }
  for (let again = true; again;) { again = false; for (const id of Array.isArray(data.learned) ? data.learned : []) if (typeof id === "string" && !barred(g, id)) { g.learned.add(id); again = true; } } return g;
}
