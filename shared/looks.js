// What somebody visibly wears goes over the line as the numbers of the pieces only, "1,2,3": looks.json says which slot each belongs to.
export const SEEN = ["head", "shoulders", "back", "chest", "wrists", "hands", "waist", "legs", "feet"];      // main and off are shown through the weapon for now; neck and rings can't be seen
const known = new WeakMap(), slots = list => { let m = known.get(list); if (!m) known.set(list, m = new Map(list.filter(l => SEEN.includes(l.slot)).map(l => [l.look, l.slot]))); return m; };
// gear -> numbers. A piece that nobody knows or that lies in the wrong slot isn't sent
export const pack = (gear, list) => { const of = slots(list); return SEEN.map(s => gear[s]?.look).filter((n, i) => n && of.get(n) === SEEN[i]).join(); };
// numbers -> every slot that can be seen, 0 for empty: a person object is used again for others, so nothing may stay on
export const unpack = (wears, list) => { const of = slots(list), on = Object.fromEntries(SEEN.map(s => [s, 0])); for (const n of String(wears || "").split(",")) { const s = of.get(+n); if (s) on[s] = +n; } return on; };
