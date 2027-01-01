// Growing stronger: levels, things to find, the tree of skills. Tables and sums only: no drawing, no browser. combat.js asks here, the screen reads the names and texts
import { WEAPONS, SHIELDS } from "./combat.js"; import { NODES, FRAMES, WAYS, SKILLS, GLASS, RARE, barred, gives, vowed } from "./tree.js";      // combat.js is used inside functions only: the two files need each other. TOP: the highest level
export const TOP = 30, BAG = 20, WORN = ["main", "off", "neck", "ring1", "ring2"];
export const need = level => Math.round((9 + 1.5*level + .1*level*level)*(20 + 5*level));                             // experience from this level to the next, as so many enemies of your own level: 11 at first, 19 at level 5, 34 at level 10. Made to match how many live on a floor (crowdOf in crypt/early/dens.js)
export const worth = (foe, level) => Math.max(1, Math.round((20 + 5*foe)*Math.max(.1, Math.min(1.3, 1 + (foe - level)*.15))));      // a stronger enemy teaches more, a weak one hardly anything

// ---- the skills are in tree.js: one great window. Everything it holds can be had from here too
export * from "./tree.js";
/** every ability this player has. More than the bar has places for: they choose */
export const known = u => ["blow", ...Object.keys(SKILLS).filter(k => SKILLS[k].way && u.learned.has(k))];
/** who swore the vow of the one blow has only Hard blow */
export const asleep = (u, k) => k !== "blow" && vowed(u, "v_one") === 1;
export const PLACES = 5;          // so many abilities lie on the bar, behind the weapon
/** the bar: five abilities or null. What you no longer have falls off it, what is new takes the first free place */
export function carry(u, fresh = []) { const K = known(u), old = Array.isArray(u.bar) ? u.bar : ["blow"], B = Array.from({ length: PLACES }, (_, i) => K.includes(old[i]) && old.indexOf(old[i]) === i ? old[i] : null); for (const k of fresh) if (K.includes(k) && !B.includes(k) && B.includes(null)) B[B.indexOf(null)] = k; return u.bar = B; }
/** puts an ability on a place. What lay there goes where the new one came from */
export function place(u, slot, id) { const B = carry(u), from = id ? B.indexOf(id) : -1, was = B[slot]; if (id && !known(u).includes(id)) return B; B[slot] = id; if (from >= 0 && from !== slot) B[from] = was; return B; }
export const onShield = u => !SHIELDS[u.shield]?.parry || u.weapon === "fists" ? null : u.open > 0 ? "counter" : "parry";          // what the shield's own key does right now. Without a weapon the shield hangs on the back

// ---- things. { kind, grade, level, lines: [[what, how much]], gift?, name? }
export const KINDS = { sword: { slot: "main", name: "Notched sword" }, axe: { slot: "main", name: "Bearded axe" }, mace: { slot: "main", name: "Six-bladed mace" }, buckler: { slot: "off", name: "Arm shield" }, ring: { slot: "ring", name: "Ring" }, charm: { slot: "neck", name: "Amulet" }, glass: { slot: "frame", name: "Glass" } };
export const GRADES = [{ name: "Worn", odds: .34, power: .9, lines: 0 }, { name: "Sturdy", odds: .38, power: 1, lines: 0 }, { name: "Fine", odds: .22, power: 1.08, lines: 1 }, { name: "Relic", odds: .06, power: 1.16, lines: 2 }];
const LINES = { might: { at: l => 1 + l*.35, top: 17, text: n => `+${n} damage with every blow` }, vigour: { at: l => 5 + l*2.2, top: 105, text: n => `+${n} health` }, keen: { at: l => 2 + l*.35, top: 10, text: n => `+${n}% critical hits` }, ward: { at: l => .8 + l*.18, top: 5, text: n => `+${n} armour: every blow hurts you ${n} less` }, mend: { at: l => 1 + l*.3, top: 8, text: n => `Heals ${n} every 5 seconds, even in a fight` }, leech: { at: l => .7 + l*.15, top: 4, text: n => `Heals ${n} with every blow that lands` } };
export const GIFTS = { first: "Your first blow against an unhurt enemy is always a critical hit.", feast: "Every kill gives back 12% of your health.", thorns: "Whoever hits you takes 3 damage.", quick: "Your abilities are ready 15% sooner." };
/** what some relic weapons can do beside their blow. It has a key of its own (E) and hangs in the middle of the bar. Two SAMPLES: which weapons get one, and what it does, is not decided */
export const SPECIALS = { mace1: { id: "toll", name: "Toll the bell", cool: 30, reach: 7, around: true, times: 1.4, daze: 3, tint: [.66, .25, .035], text: "The bell rings. Everybody within 7 m is hit and stands dazed for 3 seconds." }, sword1: { id: "tide", name: "Breaking wave", cool: 24, reach: 6, around: false, times: 1.8, daze: 2, tint: [.05, .42, .42], text: "A wave breaks over everybody in front of you, up to 6 m away, and leaves them dazed for 2 seconds." } };
export const special = i => i?.grade === 3 ? SPECIALS[i.kind + (i.name ?? 0)] ?? null : null;
const RELICS = { sword: ["Widow's Answer", "Low Tide", "Nightmarrow"], axe: ["Orchard's End", "Kindling", "The Long No"], mace: ["The Quiet Bell", "Toll", "Six Sorrows"], buckler: ["Last Word", "The Shut Gate", "Ask Again"], ring: ["Ninth Oath", "Cinder Band", "The Drowned Vow"], charm: ["Moth Lantern", "Saint's Tooth", "Salt and Ash"] }, ONES = { ring: ["Bone ring", "Silver ring"], charm: ["Bone amulet", "Silver amulet"] };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r()*list.length))];
const FITS = { blood: ["might", "leech"], fire: ["might", "keen"], mercy: ["mend", "vigour"], hunt: ["keen", "might"], iron: ["ward", "vigour"], ruin: ["might", "vigour"] };
/** glass for an empty frame: of one colour, or one of the three pieces there is only one of */
export function pane(level, r = Math.random, grade = null, least = 1) { grade ??= Math.max(least, r() < .62 ? 1 : r() < .86 ? 2 : 3); if (grade === 3) return { kind: "glass", grade, level, lines: [], name: Math.floor(r()*RARE.length) }; const tint = pick(Object.keys(GLASS), r), what = pick(FITS[tint], r); return { kind: "glass", grade, level, tint, lines: [[what, Math.max(1, Math.min(LINES[what].top, Math.round(LINES[what].at(level)*(.85 + r()*.3)*(grade === 2 ? 1.2 : .8))))]] }; }
export function find(level, r = Math.random, least = 0) {       // something an enemy of this level had on them. One thing in twelve is glass
  if (r() < 1/12) return pane(level, r, null, least);
  let k = r(), grade = 0; while (grade < 3 && (k -= GRADES[grade].odds) >= 0) grade++; grade = Math.max(least, grade); const kind = pick(["sword", "axe", "mace", "ring", "ring", "charm", "buckler"], r), trinket = !WEAPONS[kind] && !SHIELDS[kind]; if (trinket) grade = Math.max(1, grade);
  const lines = [], left = Object.keys(LINES), n = GRADES[grade].lines + (trinket ? 1 : 0) - (trinket && grade === 3 ? 1 : 0); while (lines.length < n) { const what = left.splice(Math.floor(r()*left.length), 1)[0]; lines.push([what, Math.max(1, Math.min(LINES[what].top, Math.round(LINES[what].at(level)*(.85 + r()*.3)*(grade === 3 ? 1.25 : 1))))]); }
  return { kind, grade, level, lines, ...(grade === 3 ? { gift: pick(Object.keys(GIFTS), r), name: Math.floor(r()*3) } : {}) };
}
/** what lies in a chest for one person: always something fine at least, often something else, and as many coins as four or five enemies have on them. found(least) = the dice for one thing */
export function hoard(level, r = Math.random, found = least => find(level, r, least)) { const things = [found(r() < .15 ? 3 : 2)]; if (r() < .6) things.push(found(1)); return { coins: Math.round((8 + 6*level)*(.75 + r()*.5)), things }; }
export const title = i => i.kind === "glass" ? (i.grade === 3 ? RARE[i.name].name : i.grade === 2 ? `Fine ${GLASS[i.tint].toLowerCase()} glass` : `${GLASS[i.tint]} glass`) : i.grade === 3 ? RELICS[i.kind][i.name ?? 0] : WEAPONS[i.kind] || SHIELDS[i.kind] ? `${GRADES[i.grade].name} ${{ sword: "sword", axe: "axe", mace: "mace", buckler: "arm shield" }[i.kind]}` : ONES[i.kind][i.grade - 1] ?? KINDS[i.kind].name;
export const arms = i => { const w = WEAPONS[i.kind], k = GRADES[i.grade].power*(1 + .09*(i.level - 1)); return { min: Math.max(1, Math.round(w.min*k)), max: Math.max(2, Math.round(w.max*k)) }; };
export const blocks = i => Math.round(SHIELDS[i.kind].block*100*[.8, 1, 1.2, 1.4][i.grade]);                      // so many blows in 100 are softened
export const tells = i => i.kind === "glass" ? (i.grade === 3 ? [RARE[i.name].text] : [`Counts as ${i.grade === 1 ? "one" : "two"} ${WAYS[i.tint].word} ${i.grade === 1 ? "pane" : "panes"}`, ...i.lines.map(([k, n]) => LINES[k].text(n))]) : [...(SHIELDS[i.kind] ? [`Blocks ${blocks(i)}% of blows from the front by half`, ...(SHIELDS[i.kind].parry ? ["You can parry with it"] : [])] : []), ...(WEAPONS[i.kind] ? [`${arms(i).min} to ${arms(i).max} damage`, `One blow every ${WEAPONS[i.kind].speed.toFixed(1)} seconds`] : []), ...i.lines.map(([k, n]) => LINES[k].text(n))];
export const perSecond = i => { const a = arms(i); return (a.min + a.max)/2/WEAPONS[i.kind].speed; };
const starts = kind => ({ kind, grade: 1, level: 1, lines: [] });

// ---- a player who can grow
export const fresh = () => ({ level: 1, xp: 0, coins: 0, kills: 0, deep: 0, learned: new Set(), glass: {}, gear: { main: starts("sword"), off: null, neck: null, ring1: null, ring2: null }, bag: [starts("axe"), starts("mace"), starts("buckler")], bar: ["blow", null, null, null, null], cool: {}, marks: [], stood: 0 });
/** the glass that is at work: in a frame, and the light reaches the frame */
export const set = u => FRAMES.filter(k => u.glass?.[k] && u.learned.has(k)).map(k => u.glass[k]);
export function sum(u) {                       // everything worn, lit and set into the window, added up. times: what the level does to the weapon; hit: what the window does to everything you deal, blows: only to blows with the weapon, plain: only to those that are no ability
  const worn = [...WORN.map(s => u.gear[s]).filter(Boolean), ...set(u)], add = k => worn.reduce((a, i) => a + i.lines.reduce((b, [n, v]) => b + (n === k ? v : 0), 0), 0), l = u.level - 1, g = gives(u), v = k => vowed(u, k), has = k => u.learned.has(k), max = Math.round((80 + 8*l + add("vigour"))*(1 + g.health/100)*(has("v_keeper") ? 1.4 : 1)*(1 - v("v_glass")/3)), own = { sword: g.swords, axe: g.axes, mace: g.maces }[u.gear.main?.kind] ?? 0;
  return { max, times: 1 + .07*l, might: add("might"), hit: (1 + (g.dmg + own)/100)*(1 - .2*v("v_keeper"))*(has("v_candle") ? 1.3 : 1), blows: (1 - .25*v("v_ash"))*(1 - .4*v("v_peace"))*(has("v_short") ? 1.2 : 1), plain: (has("v_weight") ? 2 : 1)*(1 - .5*v("v_far")), crit: (.07 + (add("keen") + g.crit)/100)*(has("v_glass") ? 2 : 1)*(1 - v("v_stone")), fierce: (has("keen") ? 2.5 : 2)*(1 + g.fierce/100),
    pace: 1/(1 + g.pace/100)*(has("v_short") ? .75 : 1)/(1 - v("v_weight")/3), skill: 1 + g.skill/100, blow: (1 + g.blow/100)*(has("v_one") ? 1.3 : 1), haste: 1 - Math.min(.4, g.haste/100), bleed: 1 + g.bleed/100, fire: (1 + g.fire/100)*(has("v_ash") ? 1.3 : 1), spark: g.spark/100, far: (1 + g.far/100)*(has("v_far") ? 1.6 : 1), unseen: 1 + g.unseen/100, daze: 1 + g.daze/100, crush: (1 + g.crush/100)*(has("down") ? 1.3 : 1),
    ward: add("ward"), tough: 1 - (1 - Math.min(.5, g.tough/100))*(has("v_stone") ? .7 : 1), dodge: Math.min(.5, g.dodge/100 + (has("v_road") ? .2 : 0)), thorn: g.thorn/100 + (has("rivet") ? .4 : 0), parry: (1 + g.parry/100)*(has("wrist") ? 1.5 : 1), mend: add("mend"), renew: g.mend/100, heal: (1 + g.heal/100)*(has("v_peace") ? 2 : 1), shell: 1 + g.shell/100, leech: add("leech"),
    run: (1 + g.run/100)*(has("feet") ? 1.1 : 1)*(has("v_road") ? 1.25 : 1)*(1 - .2*v("v_anchor")), purse: (1 + g.purse/100)*(has("nose") ? 1.5 : 1), noticed: has("v_silent") ? .5 : 1, gifts: new Set(worn.map(i => i.gift).filter(Boolean)), arms: u.gear.main ? arms(u.gear.main) : null, block: u.gear.off && u.gear.main ? (blocks(u.gear.off) + g.block)/100*(1 - v("v_nerve")) : 0 };
}
// deep: the deepest floor they have been on, counted from the gate; it opens the ways in further down (shared/doors.js STARTS)
// ---- keeping it. What comes back in is checked piece by piece: a saved game may be old, broken or made up
export const save = u => ({ v: 1, level: u.level, xp: u.xp, coins: u.coins, kills: u.kills, deep: u.deep, learned: [...u.learned], bar: carry(u), glass: u.glass, gear: u.gear, bag: u.bag });
const whole = (v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo;
export function clean(i) {
  if (!i || typeof i !== "object" || !Object.hasOwn(KINDS, i.kind)) return null; const grade = whole(i.grade, WEAPONS[i.kind] || SHIELDS[i.kind] ? 0 : 1, 3), seen = new Set(), lines = (Array.isArray(i.lines) ? i.lines : []).filter(l => Array.isArray(l) && Object.hasOwn(LINES, l[0]) && Number.isFinite(l[1]) && !seen.has(l[0]) && seen.add(l[0])).slice(0, 2).map(([k, n]) => [k, whole(n, 1, LINES[k].top)]);
  if (i.kind === "glass") { const g = Math.max(1, grade); if (i.tint === "light" || i.tint === "edge") i = { ...i, tint: i.tint === "light" ? "mercy" : "blood" }; return g === 3 ? { kind: "glass", grade: 3, level: whole(i.level, 1, TOP), lines: [], name: whole(i.name, 0, RARE.length - 1) } : Object.hasOwn(GLASS, i.tint) ? { kind: "glass", grade: g, level: whole(i.level, 1, TOP), tint: i.tint, lines: lines.slice(0, 1) } : null; }
  return { kind: i.kind, grade, level: whole(i.level, 1, TOP), lines, ...(grade === 3 ? { gift: Object.hasOwn(GIFTS, i.gift) ? i.gift : "first", name: whole(i.name, 0, 2) } : {}) };
}
export function load(data) {
  const g = fresh(); if (!data || typeof data !== "object" || data.v !== 1) return g; g.level = whole(data.level, 1, TOP); g.xp = g.level === TOP ? 0 : whole(data.xp, 0, need(g.level) - 1); g.coins = whole(data.coins, 0, 1e9); g.kills = whole(data.kills, 0, 1e9); g.deep = whole(data.deep, 0, 99);
  g.bag = (Array.isArray(data.bag) ? data.bag : []).map(clean).filter(Boolean).slice(0, BAG); for (const s of WORN) { const i = clean(data.gear?.[s]); g.gear[s] = i && KINDS[i.kind].slot === s.replace(/\d/, "") ? i : null; }
  for (const [k, v] of Object.entries(data.glass ?? {})) { const i = clean(v); if (i?.kind !== "glass") continue; if (FRAMES.includes(k)) g.glass[k] = i; else if (g.bag.length < BAG) g.bag.push(i); }          // glass from a frame that is no longer there goes back into the bag
  for (let again = true; again;) { again = false; for (const id of Array.isArray(data.learned) ? data.learned : []) if (typeof id === "string" && !barred(g, id)) { g.learned.add(id); again = true; } }
  for (const k of Object.keys(g.glass)) if (!g.learned.has(k)) { if (g.bag.length < BAG) g.bag.push(g.glass[k]); delete g.glass[k]; } g.bar = Array.isArray(data.bar) ? data.bar.slice(0, PLACES) : ["blow"]; carry(g, Array.isArray(data.bar) ? [] : known(g)); return g;
}
