// Generate encounters once, after room dressing and collision are in place.
// Choices here have their own dice and cannot affect a room or its furniture.
import { routes } from "./routes.js";
import { dice } from "./timber.js";
import { PLACES, MOODS } from "./plans.js";
import { VERSIONS } from "../versions.js";

export const MADE = ["spider", "skeleton", "rat", "beetle", "bat"];
// Lists advance with depth. A mix alternates variants on the same floor.
export const VERSION = {
  spider: { crypt: "dust", cellar: "cellar", mine: "copper", barrow: "bone" },
  skeleton: { crypt: ["dusty", "sleeper"], cellar: { mix: ["mason", "mossy"] }, mine: "miner", barrow: "mound" },
  rat: { crypt: "grave", cellar: "ratcellar", mine: "ratblind", barrow: "ratmound" },
  beetle: { crypt: "digger", cellar: "bugbarrel", mine: "bugcopper", barrow: "buggold" },
  bat: { crypt: "cryptbat", cellar: "batcellar", mine: "batcopper", barrow: "batmound" }
};

// Relative local weights. Scavengers fill the robbed stores while the
// planned human enemies have no models or combat moves.
const WHO = {
  crypt: { old: { spider: .4, skeleton: .35, rat: .25 }, webbed: { spider: 1 }, glowing: { spider: .5, beetle: .5 }, overgrown: { spider: .45, beetle: .35, rat: .2 }, broken: { spider: .3, skeleton: .7 } },
  cellar: { old: { spider: .4, rat: .35, beetle: .25 }, forgotten: { spider: .6, skeleton: .2, rat: .2 }, robbed: { spider: .2, rat: .55, beetle: .25 } },
  mine: { old: { spider: .4, beetle: .3, rat: .3 }, silent: { spider: .55, skeleton: .45 }, rich: { spider: .3, beetle: .7 } },
  barrow: { old: { spider: .4, skeleton: .4, rat: .2 }, glowing: { spider: .5, beetle: .5 }, overgrown: { spider: .45, beetle: .35, rat: .2 }, bones: { spider: .3, skeleton: .7 } } };
const BATS = { share: .36, most: 5 };

// How many live on a floor, by its level. Whoever lays three in four of them
// to rest on the way down is about as strong as each new floor when they
// arrive there: the experience for a level (growth.js) is made to match.
export const crowdOf = level => Math.round(MANY.first + MANY.more*(level - 1));
export const MANY = { first: 14, more: 3, vary: .08 };
// How far somebody strays from their place, and from how far away one calls
// another (server/den.js, combat.js). Two groups never come close enough.
export const STRAYS = { roams: 4.2, waits: 1.6, lies: 1.6, hangs: 1.6 }, CALLS = 4.5;

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const toward = (p, q) => Math.atan2(p.x - q.x, q.y - p.y);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x)*t, y: a.y + (b.y - a.y)*t });
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// The player can enter from either end. D.start changes on the way back.
// Keep the original population even then, and allow for a 4.2 m idle walk.
function clearance(H, D, { push, floorAt }, out) {
  const { up, down } = D, start = H.rooms.find(q => q.start);
  const from = (p, k) => ({ x: p.x - up.nx*k, y: p.y - up.ny*k });
  const first = up.stairs ? from(up, 1.7) : from(start, .6);
  const last = { x: D.below[0], y: D.below[1] };
  // A roamer can see 7.5 m. Two roamers can close by 8.4 m and call
  // neighbours within 4.5 m. Leave a small margin beyond both limits.
  // The later ones, who fill up a floor, stay where they are (still), so
  // they may live nearer to each other without being called.
  const safe = (p, mate) => far(p, first) >= 12.2 && far(p, last) >= 12.2 &&
    far(p, up) > 6 && far(p, down) > 6 &&
    out.every(o => o === mate || far(p, o) >= (checks.still ? CALLS + STRAYS.waits + STRAYS[o.how] + .3 : 13.2));

  const fits = ({ x, y, z }, r = .55) => {
    if (H.field(x, y) < r + .25) return false;
    const p = { x, y };
    push(p, z, r);
    return Math.hypot(p.x - x, p.y - y) < .02 && Math.abs(floorAt(x, y, z) - z) < .06;
  };
  const clear = (a, b) => {
    const n = Math.ceil(far(a, b)/.34);
    for (let i = 1; i < n; i++) {
      const { x, y } = mix(a, b, i/n);
      if (H.field(x, y) < .38) return false;
    }
    return true;
  };
  const bed = (p, h) => {
    for (let i = 0; i < 16; i++) {
      const a = h + i*Math.PI/8;
      if ([-1.4, -.9, -.4, .1, .5].every(k => fits({
        x: p.x - Math.sin(a)*k, y: p.y + Math.cos(a)*k, z: p.z
      }, .36))) return wrap(a);
    }
    return null;
  };
  const door = p => H.ways.some(w => w.s(p.x, p.y) > -.72);
  const checks = { safe, fits, bed, clear, door, still: false };
  return checks;
}

// A watch in a passage must be on the level, off the centre line, and clear
// of both doorways. Its home is the passage, so it can wander along it.
function inPassage({ way, path }, R, { safe, fits }, atEnd) {
  const candidates = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = far(a, b);
    if (a.z !== b.z || length < 2.8) continue;
    const dx = (b.x - a.x)/length, dy = (b.y - a.y)/length;
    const side = R.in(.28, Math.min(.9, way.w/2 - .8))*(R() < .5 ? 1 : -1);
    for (let t = 1.35; t < length - 1.35; t += .52) {
      const p = { x: a.x + dx*t - dy*side, y: a.y + dy*t + dx*side, z: a.z };
      if (far(p, path[0]) < 4 || far(p, path.at(-1)) < (way.blind ? 2 : 4)) continue;
      if (way.s(p.x, p.y) < .84 || !safe(p) || !fits(p)) continue;
      const end = atEnd ? path.at(-1) : path[0];
      candidates.push({ p, score: Math.abs(far(p, end) - 5) + R()*2 });
    }
  }
  return candidates.sort((a, b) => a.score - b.score)[0]?.p;
}

// Closest point on the likely walk between two openings.
function crossing(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x-a.x)*dx + (p.y-a.y)*dy)/(dx*dx + dy*dy || 1);
  return mix(a, b, Math.max(0, Math.min(1, t)));
}

function inRoom(q, anchor, face, R, checks, mate, exit) {
  const { safe, fits, clear } = checks;
  const [x0, y0, x1, y1] = q.box;
  let best, score = Infinity;
  for (let i = 0; i < 92; i++) {
    const spread = mate ? 3.6 : i < 38 ? 2.7 : 6;
    const near = mate || i < 68;
    const p = {
      x: near ? anchor.x + R.in(-spread, spread) : R.in(x0, x1),
      y: near ? anchor.y + R.in(-spread, spread) : R.in(y0, y1),
      z: q.z
    };
    const wall = q.s(p.x, p.y);
    if (wall < .96 || !safe(p, mate) || checks.door(p)) continue;
    const d = far(p, anchor);
    if (mate && (d < 2.05 || d > 3.45)) continue;
    let cost = (mate ? Math.abs(d - 2.55) : d) + R()*.7;
    // A group on the main route needs an open line to the crossing.
    // In a pillar hall, seeing the entrance itself is less important.
    const lane = exit && crossing(p, face, exit);
    if (lane) cost += 2*Math.max(0, far(p, lane) - 2.8);
    if (cost >= score || !fits(p)) continue;
    if (lane && !clear(p, lane)) cost += 3;
    if (mate && !clear(p, mate)) continue;
    if (!clear(p, face)) cost += exit ? 1.8 : 3.5;
    if (cost < score) { best = p; score = cost; }
  }
  return best;
}

// Only a solitary animal can become a bat. Check the whole drop from the
// actual vault, including roots and hanging lamps, before putting it to sleep.
function roost(H, version, out, leads, R, checks, push) {
  const size = VERSIONS[version].size;
  let left = Math.min(BATS.most, Math.ceil(out.length/3));
  for (const { o, face, exit } of leads) {
    if (!left || o.body === "skeleton" || R() >= BATS.share) continue;
    const q = H.places[o.room], asleep = o.how === "waits";
    let best, score = -Infinity;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const x = o.x + i*.35, y = o.y + j*.35, p = { x, y, z: o.z };
      if (q.s(x,y) < 1.13*size || checks.door(p) || !checks.safe(p, o) ||
          q.holes?.some(h => far(p, h) < h.r + 1) || !checks.fits(p, .755*size)) continue;
      // A higher perch behind a pillar might never see the player.
      if (exit) {
        const lane = crossing(p, face, exit);
        if (far(p, lane) > (asleep ? 3.65 : 5) || !checks.clear(p, lane)) continue;
      }
      const top = Math.min(H.roof(x,y), H.roof(x+.3,y), H.roof(x-.3,y), H.roof(x,y+.3), H.roof(x,y-.3));
      const k = (asleep ? top : 0) - far(p,o)*.08;
      if (top - p.z < 2.6 || k <= score) continue;
      if (asleep) {
        if (H.low?.some(([a,b,r]) => Math.hypot(x-a,y-b) < r + .33*size)) continue;
        let free = true;
        for (let z = p.z + 1.4; z < top - .9; z += 1.3) {
          const t = { x, y };
          push(t, z, .5*size);
          if (far(p,t) > .02) { free = false; break; }
        }
        if (!free) continue;
      }
      score = k;
      best = p;
    }
    if (!best) continue;
    Object.assign(o, best, { body: "bat", version, how: asleep ? "hangs" : "roams",
      roof: (H.vault ?? H.roof)(best.x, best.y) - best.z });
    left--;
  }
}

export function dens(P, solids) {
  const { H, D, early, seed } = P, place = PLACES[early];
  if (!D.floor || !place?.floors) return [];
  const { start, goal, doors, entry, route, rest, drifts } = routes(H);
  const mood = Object.keys(WHO[early]).find(k => MOODS[early][k] === D.visit) ?? "old";
  const roster = WHO[early][mood];
  const kinds = Object.keys(roster).filter(k => MADE.includes(k) && VERSION[k]?.[early]);
  if (!kinds.length) return [];
  const [lo, hi] = place.levels;
  const level = Math.round(lo + (hi-lo)*Math.min(1, (D.floor-1)/Math.max(1, (place.floors.deep ?? 5)-1)));
  const plan = dice(seed*6151 + D.floor*90001 + 5), pick = dice(seed*11003 + D.floor*5003 + 179);
  const out = [], singles = [];
  const checks = clearance(H, D, solids, out);
  const chests = new Map((H.chests ?? []).map(c => [H.places[c.r], c]));
  const count = body => out.filter(o => o.body === body).length;
  function version(body) {
    const v = VERSION[body][early];
    if (v.mix) return v.mix[(seed + D.floor + count(body)) % v.mix.length];
    return Array.isArray(v) ? v[Math.min(v.length, D.floor) - 1] : v;
  }
  let previous;
  function choose(q, role, mate) {
    // Grave rows suit the dead, store rooms the rats. Keep single-kind visits
    // intact, including a webbed crypt with no undead or bats.
    if (!mate && kinds.includes("skeleton") && (q.kindOf === "row" || q.mood === "bones") && pick() < .84) return "skeleton";
    if (!mate && role === "guard" && kinds.includes("skeleton") && early === "crypt" && count("skeleton") < 2) return "skeleton";
    if (!mate && kinds.includes("rat") && (role === "cache" || q.mood === "pantry") && pick() < .5) return "rat";
    if (kinds.includes("beetle") && !mate && q.mood === "seam" && pick() < .6) return "beetle";
    const choices = kinds.map(k => {
      const repeat = k === (mate?.body ?? previous);
      const heavy = mate && (k === "beetle" || k === "skeleton");
      return roster[k]*(repeat ? .42 : 1)*(heavy ? .35 : 1);
    });
    let r = pick()*choices.reduce((a,b) => a+b, 0);
    return kinds.find((k,i) => (r -= choices[i]) < 0) ?? kinds.at(-1);
  }
  function spawn(q, p, face, role, mate) {
    const body = choose(q, role, mate);
    let h = wrap(toward(p, face) + pick.in(-.75, .75));
    const roam = role === "first" ? .75 : role === "cache" ? .12 : .4;
    let how = pick() < roam && !mate && !checks.still ? "roams" : "waits";
    if (body === "skeleton" && !mate && role !== "first" &&
        (q.kindOf === "row" || (q.mood === "bones" && pick() < .68))) {
      const a = checks.bed(p, h);
      if (a !== null) { h = a; how = "lies"; }
    }
    const den = { body, version: version(body), level, ...p, h, room: q.no, how, made: true };
    if (mate) den.with = mate;
    else previous = body;
    out.push(den);
    return den;
  }

  function post(q, anchor, face, role, pair = false, exit) {
    const R = dice(seed*3343 + D.floor*1559 + q.no*131 + out.length*743);
    const p = inRoom(q, anchor, face, R, checks, null, exit);
    if (!p || (role === "cache" && far(p, anchor) > 3.8)) return 0;
    const lead = spawn(q, p, face, role);
    if (pair && lead.how !== "lies") {
      const mate = inRoom(q, lead, face, R, checks, lead);
      if (mate) {
        // Waiting companions shuffle locally instead of patrolling in
        // opposite directions and turning the encounter into two solos.
        lead.how = "waits";
        spawn(q, mate, face, role, lead);
        return 2;
      }
    }
    if (role !== "first") singles.push({ o: lead, face, exit });
    return 1;
  }
  function passage(link, role, atEnd = false) {
    const p = inPassage(link, plan, checks, atEnd);
    if (!p) return 0;
    spawn(link.way, p, atEnd ? link.path[0] : link.path.at(-1), role);
    return 1;
  }
  function watch(q, door, exit, role, pair) {
    const a = door.path[0], b = exit?.path[0] ?? q;
    if (!pair && role !== "guard" && plan() < (role === "first" ? .48 : .22)) {
      if (passage(door, role)) return 1;
    }
    // Alternate near and far sides of an opening. Offset the anchor toward
    // a pillar or an alcove, while keeping an approach visible from the door.
    const span = far(a, b);
    const t = role === "first" ? Math.min(.7, plan.in(2.5, 5)/Math.max(span, 1)) :
      role === "guard" ? plan.in(.52, .87) : plan.in(.25, .79);
    const anchor = mix(a, b, t), offset = plan.in(.6, 2.8)*(plan() < .5 ? 1 : -1);
    anchor.x += (b.y-a.y)*offset/(span || 1);
    anchor.y -= (b.x-a.x)*offset/(span || 1);
    return post(q, anchor, a, role, pair, b) || passage(door, role);
  }

  // Put the first solitary enemy in sight before a larger fight. A short
  // shortcut straight to the stairs may barely have room for a sentry.
  const approach = route.slice(0, -1);
  // A new character has a basic attack and no learned abilities. Leave
  // room to recover and introduce only one pair on the first direct walk.
  const beginner = early === "crypt" && D.floor === 1;
  if (!approach.length && entry.has(goal)) passage(entry.get(goal), "first");
  let streak = 0, sincePair = 0, pairs = 0;
  for (let i = 0; i < approach.length; i++) {
    const q = approach[i], door = entry.get(q), exit = doors.get(q).find(d => d.to === route[i+1]);
    const first = !i, last = i === approach.length-1, wide = q.kindOf === "dark";
    if (!first && !last && !wide && streak > 0) {
      const breakHere = beginner ? streak >= 2 || !sincePair :
        (q.kindOf === "room" && plan() < .26) || streak >= 4;
      if (breakHere && door.length + exit.length < (beginner ? 71 : 54)) {
        streak = 0;
        continue;
      }
    }
    const role = first ? "first" : last ? "guard" : "crossing";
    const canPair = !first && sincePair > 0 && (!beginner || (!pairs && sincePair >= 2));
    const pair = canPair && (plan() < (wide || last ? .64 : .34) || (last && !pairs));
    const n = watch(q, door, exit, role, pair);
    streak = n ? streak + 1 : 0;
    if (n === 2) { pairs++; sincePair = 0; } else if (n) sincePair++;
    // A long diagonal across a pillar hall can hold two separate encounters.
    if (!beginner && wide && far(door.path[0], exit.path[0]) > 21) {
      const anchor = mix(exit.path[0], q, .28);
      const n2 = post(q, anchor, door.path[0], "guard", !pair && plan() < .46, exit.path[0]);
      if (n2 === 2) { pairs++; sincePair = 0; }
    }
  }

  // Check especially long bends on the way to and from the largest
  // halls. A blind corner can hide a whole group from this route.
  for (const q of route) {
    const link = entry.get(q);
    if (link.length < 30 || beginner) continue;
    const a = link.path[0], b = link.path.at(-1), mid = mix(a,b,.5);
    if (out.some(o => far(o, mid) < 15 || (far(o,a) < 5 && checks.clear(o,a)))) continue;
    passage(link, "crossing");
  }

  // Cover alternative starts, then let side rooms have a different pace.
  // Some are quiet. At a chest the fight is on the approach to the chest.
  for (const q of rest) {
    const door = entry.get(q);
    if (door?.to === start) watch(q, door, null, "first", false);
  }
  for (const [q, chest] of chests) {
    if (!q?.room || q.start || q.goal || out.some(o => far(o, chest) < 6)) continue;
    if (beginner && route.includes(q)) continue;
    const face = entry.get(q)?.path[0] ?? q;
    post(q, mix(chest, face, Math.min(.7, 2.5/(far(chest, face) || 1))), face, "cache", plan() < .22);
  }
  for (const { way, path } of drifts) {
    if (chests.has(way) || plan() < .26) passage({ way, path }, "cache", true);
  }
  for (const q of rest) {
    const door = entry.get(q);
    if (!door || out.some(o => o.room === q.no) || door.to === start) continue;
    const options = doors.get(q).filter(d => d !== door);
    if (options.length && q.kindOf === "room" && plan() < .28) continue;
    watch(q, door, plan.of(options), "side", plan() < (q.kindOf === "room" ? .22 : .39));
  }
  // The way down is set. Now the floor fills up: first the places where nobody
  // lives yet, then the larger rooms get a second and a third group. On the
  // very first floor they are all alone, and keep off the direct way.
  const wanted = Math.round(crowdOf(level)*plan.in(1 - MANY.vary, 1 + MANY.vary));
  checks.still = true;
  const homes = [...H.rooms.filter(q => !q.start && !(beginner && route.includes(q))), ...(beginner ? [] : [...new Set(H.rooms.flatMap(q => doors.get(q)))].filter(d => d.length > 9))];
  for (let turn = 0, came = 1; turn < 5 && came; turn++) {
    came = 0;
    const order = homes.map(q => ({ q, k: plan() + (q.way ? .35 : 0) + out.filter(o => o.room === (q.way ?? q).no).length*.6 })).sort((a, b) => a.k - b.k);
    for (const { q } of order) {
      if (out.length >= wanted) break;
      if (q.way) { if (!turn && !out.some(o => o.room === q.way.no)) came += passage(q, "side", plan() < .5); continue; }
      const door = entry.get(q); if (!door) continue;
      const [x0, y0, x1, y1] = q.box, a = door.path[0], anchor = { x: plan.in(x0, x1), y: plan.in(y0, y1) };
      came += post(q, anchor, a, "side", !beginner && out.length + 1 < wanted && plan() < .36);
    }
  }
  if (kinds.length > 1 && MADE.includes("bat") && VERSION.bat[early]) {
    roost(H, version("bat"), out, singles, dice(seed*7919 + D.floor*104729 + 11), checks, solids.push);
  }
  return out;
}
