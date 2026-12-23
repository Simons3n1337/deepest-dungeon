// One step of movement. The browser and the server both run this file, so they always agree.
// The rules are those of the approved page (tests/approved/move.txt), unchanged: tests/move.test.js runs both side by side.
//
// Every drawn picture is one step, with its own length. So your own movement is exactly what it was without a server,
// and the server repeats the very same steps. Lengths are whole numbers of UNIT, because they are sent as whole numbers.
export const UNIT = 1/20000, MAX_UNITS = 1000;                  // 0.05 ms; a step is never longer than 0.05 s

export const PACE = { run: 6.4, back: 4.1, walk: 1.95 };
const JUMP = 7.28, GRAVITY = 17.6, AIR = .35, RADIUS = .28, HOP = .12, EDGE = .35;

export const TURN = 65536/(2*Math.PI);                          // headings are sent as one of 65536 directions
export const packTurn = h => Math.round(h*TURN) & 65535;
export const unpackTurn = n => n/TURN;

// what the player wants during one step: f forward 1 / back -1, s right 1 / left -1, n length in units, turn = packed heading
export const packKeys = c => (c.f + 1) | (c.s + 1) << 2 | (c.jump ? 16 : 0) | (c.walk ? 32 : 0);
export const unpackKeys = (k, c = {}) => { c.f = Math.min(1, (k & 3) - 1); c.s = Math.min(1, (k >> 2 & 3) - 1); c.jump = !!(k & 16); c.walk = !!(k & 32); return c; };

export const newMover = at => ({ x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, air: false, back: false, want: 0, body: 0, bodyv: 0, speed: 0, idle: 9, tap: 9, side: 0, ...at });
export const PLACE = ["x", "y", "z", "vx", "vy", "vz", "air", "back"];     // what decides where you go next. The rest is only for show
export const SHOW = ["want", "body", "bodyv", "speed", "idle", "tap", "side"];      // idle: s without a key; tap: s since you last changed between left and right; side: which of the two it was

// the body whips round to S.want like a spring, in about .1 s on the ground: for yourself inside step(), for others in the browser (net.js)
export function swingLegs(S, dt) { const w = S.air ? 19 : 40, x = S.body - S.want, a = S.bodyv + w*x, e = Math.exp(-w*dt); S.body = S.want + (x + a*dt)*e; S.bodyv = (S.bodyv - w*a*dt)*e; }

export function step(S, c, map) {
  const dt = c.n*UNIT, h = unpackTurn(c.turn), f = c.f, s = c.s;
  // which way the legs turn (only for show, but other players see it too)
  const nudge = S.air && Math.hypot(S.vx, S.vy) < .5 && (f || s);
  S.idle = f || s ? 0 : S.idle + dt; S.tap = s && s !== S.side ? 0 : S.tap + dt; if (s) S.side = s;
  const between = S.idle && S.idle < .1 && S.tap < .5;      // no key for a moment between two quick taps: the body waits for the next one
  if ((!S.air || nudge) && !between) S.want = !s ? 0 : f > 0 ? s*Math.PI/4 : f < 0 ? -s*Math.PI/4 : s*Math.PI/2;
  swingLegs(S, dt);
  // speed over the ground; in the air you keep what you jumped with
  const len = Math.hypot(f, s), sp = !len ? 0 : c.walk ? PACE.walk : f < 0 ? PACE.back : PACE.run, sn = Math.sin(h), cs = Math.cos(h);
  const wx = len ? (sn*f + cs*s)/len*sp : 0, wy = len ? (cs*f - sn*s)/len*sp : 0;
  if (!S.air) { S.vx = wx; S.vy = wy; S.back = f < 0; }
  else if (Math.hypot(S.vx, S.vy) < .5 && len) { S.vx = wx*AIR; S.vy = wy*AIR; S.back = f < 0; }
  if (!S.air && c.jump) { S.vz = JUMP; S.air = true; }
  // in short hops, sliding along whatever is solid
  const n = Math.max(1, Math.ceil(Math.hypot(S.vx, S.vy)*dt/HOP)), ox = S.x, oy = S.y;
  for (let i = 0; i < n; i++) { S.x += S.vx*dt/n; S.y += S.vy*dt/n; map.push(S, S.z, RADIUS); }
  map.keepIn(S);
  // up and down
  const fl = map.floorAt(S.x, S.y, S.z);
  if (S.air) { S.z += S.vz*dt - GRAVITY/2*dt*dt; S.vz -= GRAVITY*dt; if (S.z <= fl && S.vz <= 0) { S.z = fl; S.air = false; S.vz = 0; } }
  else if (S.z - fl > EDGE) { S.air = true; S.vz = 0; }
  else S.z += (fl - S.z)*(1 - Math.exp(-dt*25));
  S.speed = dt ? Math.hypot(S.x - ox, S.y - oy)/dt : 0;
}
