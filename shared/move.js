// One step of movement: speeds, jump and rules of the air (settled on 2026-12-26, change nothing about how it feels without asking), over whatever simple
// obstacles a page has. With several players the browser and the server both run this file, so they always agree.
//
// The multiplayer island calls step once per 4 ms tick. Standalone pages can also pass a frame duration.
// Lengths are whole numbers of UNIT when they are sent.
export const UNIT = 1/20000, MAX_UNITS = 1000;                  // 0.05 ms; a step is never longer than 0.05 s

export const YARD = .9144, PACE = { run: 7*YARD, back: 4.5*YARD, walk: 2.5*YARD }, TURNING = .75;      // metres a second, as in WoW Classic. TURNING: with the keys you turn a quarter slower while you move or fly
export const GRAVITY = 19.2911*YARD, PART = .004;
const JUMP = 7.9555*YARD, RADIUS = .28, HOP = .12, EDGE = .35, LATE = 2000;      // 1.5 m high, .825 s in the air. LATE (in UNITs, .1 s): so long after you ran into a wall a jump still counts as a running jump

export const TURN = 65536/(2*Math.PI);                          // headings are sent as one of 65536 directions
export const packTurn = h => Math.round(h*TURN) & 65535;
export const unpackTurn = n => n/TURN;

// what the player wants during one step: f forward 1 / back -1, s right 1 / left -1, n length in units, turn = packed heading (or dt in seconds and h, where nothing is sent)
export const packKeys = c => (c.f + 1) | (c.s + 1) << 2 | (c.jump ? 16 : 0) | (c.walk ? 32 : 0);
export const unpackKeys = (k, c = {}) => { c.f = Math.min(1, (k & 3) - 1); c.s = Math.min(1, (k >> 2 & 3) - 1); c.jump = !!(k & 16); c.walk = !!(k & 32); return c; };

export const newMover = at => ({ x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, air: false, back: false, free: true, held: 2*LATE, loose: false, bumped: false, wedge: 0, lift: 0, want: 0, body: 0, bodyv: 0, speed: 0, idle: 9, tap: 9, side: 0, ...at });
export const PLACE = ["x", "y", "z", "vx", "vy", "vz", "air", "back", "free", "held", "loose", "bumped", "wedge"];     // what decides where you go next. The rest is only for show. free: off the ground with no direction key held, so one push is left. held: runs down while a wall holds you up
export const SHOW = ["want", "body", "bodyv", "speed", "idle", "tap", "side", "lift"];      // idle: s without a key; tap: s since you last changed between left and right; side: which of the two it was
// S.touch: the feet touched the ground during this step, where, and how long before its end (s); otherwise null. They may be off again already; the picture then still shows the landing (S.air && !S.touch)
// Is a direction key held? undefined: for a moment nobody can tell, between two quick taps
export const keysHeld = S => !S.idle ? true : S.idle < .1 && S.tap < .5 ? undefined : false;

// the body whips round to S.want like a spring, in about .1 s on the ground: for yourself inside step(), for others in the browser (net.js)
export function swingLegs(S, dt) { const w = S.air ? 19 : 40, x = S.body - S.want, a = S.bodyv + w*x, e = Math.exp(-w*dt); S.body = S.want + (x + a*dt)*e; S.bodyv = (S.bodyv - w*a*dt)*e; }

// a short way over the ground: slide along whatever is solid
function hop(S, d, map) { const ax = S.x, ay = S.y; S.x += S.vx*d; S.y += S.vy*d; map.push(S, S.z, RADIUS, ax, ay); map.keepIn?.(S); }
// The moment you jump. Whoever ran freely until just now takes the whole speed along. For everybody else: where would running really get you from here? What is held back goes into the jump only at walking speed
function takeoff(S, map) { if (S.held > LATE || (!S.vx && !S.vy)) return; const G = { ...S }, n = 12, t = n*PART; for (let i = 0; i < n; i++) { if (map.travel) { map.travel(G, PART); continue; } hop(G, PART, map); G.z += (map.floorAt(G.x, G.y, G.z) - G.z)*(1 - Math.exp(-PART*25)); }
  const bx = S.vx - (G.x - S.x)/t, by = S.vy - (G.y - S.y)/t, b = Math.hypot(bx, by); if (b > PACE.walk) { S.vx -= bx*(1 - PACE.walk/b); S.vy -= by*(1 - PACE.walk/b); } }

export function step(S, c, map) {
  const dt = c.dt ?? c.n*UNIT, h = c.h ?? unpackTurn(c.turn), f = c.f, s = c.s, len = Math.hypot(f, s), facing = !s ? 0 : f > 0 ? s*Math.PI/4 : f < 0 ? -s*Math.PI/4 : s*Math.PI/2; S.free ??= true; S.held ??= 2*LATE;
  // which way the legs turn (only for show, but other players see it too)
  S.idle = len ? 0 : S.idle + dt; S.tap = s && s !== S.side ? 0 : S.tap + dt; if (s) S.side = s;
  const between = S.idle && S.idle < .1 && S.tap < .5;      // no key for a moment between two quick taps: the body waits for the next one
  if ((!S.air || (S.free && len)) && !between) S.want = facing;
  swingLegs(S, dt);
  // speed over the ground. In the air you keep what you jumped with, and keys do nothing; only after a jump on the spot there is one push, at walking speed
  const sn = Math.sin(h), cs = Math.cos(h), ux = len ? (sn*f + cs*s)/len : 0, uy = len ? (cs*f - sn*s)/len : 0, sp = !len ? 0 : c.walk ? PACE.walk : f < 0 ? PACE.back : PACE.run;
  const ground = () => { S.vx = ux*sp*(S.fleet ?? 1); S.vy = uy*sp*(S.fleet ?? 1); S.back = f < 0; S.free = !len; };
  if (!S.air) ground(); else if (len && S.free) { S.vx = ux*PACE.walk; S.vy = uy*PACE.walk; S.back = f < 0; S.free = false; }
  // A held key must not hammer a low roof after a head strike. A new
  // press can always try again, and walking into the open restores repeats.
  if (!c.jump || (!S.air && S.bumped && map.clearAbove?.(S, JUMP*JUMP/(2*GRAVITY)))) S.bumped = false;
  const jump = c.jump && !S.bumped;
  const n = Math.max(1, Math.ceil(dt/PART - 1e-6), Math.ceil(Math.hypot(S.vx, S.vy)*dt/HOP)), d = dt/n, ox = S.x, oy = S.y, was = S.air || jump; S.touch = null;
  for (let i = 0; i < n && dt; i++) { if (!S.air && jump && !S.bumped) { takeoff(S, map); S.vz = JUMP; S.air = true; S.loose = false; S.wedge = 0; }      // also straight after touching down, with the key still held
    if (map.travel) {
      const wasAir = S.air;
      map.travel(S, d);
      if (wasAir && !S.air) {
        S.touch = { x: S.x, y: S.y, z: S.z, ago: (n - 1 - i)*d };
        ground();
        if (!between) S.want = facing;
      }
      continue;
    }
    hop(S, d, map); const fl = map.floorAt(S.x, S.y, S.z);
    if (S.air) { S.z += S.vz*d - GRAVITY/2*d*d; S.vz -= GRAVITY*d; if (S.z <= fl && S.vz <= 0) { S.z = fl; S.air = false; S.touch = { x: S.x, y: S.y, z: fl, ago: (n - 1 - i)*d }; S.vz = 0; ground(); if (!between) S.want = facing; } }      // feet down: from here on the keys count again
    else if (S.z - fl > EDGE) { S.air = true; S.vz = 0; }
    else S.z += (fl - S.z)*(1 - Math.exp(-d*25)); }
  const way = Math.hypot(S.x - ox, S.y - oy), u = c.n ?? Math.round(dt/UNIT); S.speed = dt ? way/dt : 0;
  if (!was && !S.air) S.held = len && way < .05*sp*dt ? Math.max(0, S.held - u) : len ? Math.min(2*LATE, S.held + u) : 2*LATE;
}

// Seconds until your feet touch the ground, 9 if that is far off, undefined on the ground: the legs reach for the ground just then (chars.js, `land`)
export function foresee(S, map, fixed = false) {
  if (!S.air) return undefined;
  const G = { x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz, air: true, loose: S.loose, wedge: S.wedge };
  const d = fixed ? PART : 1/90, count = Math.ceil(4/d);
  for (let i = 0; i < count; i++) {
    if (map.travel) {
      map.travel(G, d);
      if (!G.air) return (i+1)*d;
      continue;
    }
    const z = G.z, v = G.vz;
    hop(G, d, map);
    const fl = map.floorAt(G.x, G.y, z);
    G.z += v*d - GRAVITY/2*d*d;
    G.vz -= GRAVITY*d;
    if (G.z <= fl && G.vz <= 0) {
      // A ledge can first support the foot after it has already passed
      // the height of the ledge. Never backdate a fixed-tick contact.
      if (fixed) return (i + 1)*d;
      return Math.max(0, i*d + (v + Math.sqrt(Math.max(0, v*v + 2*GRAVITY*(z - fl))))/GRAVITY);
    }
  }
  return 9;
}
