// Display somebody else's path on their own movement clock. The data
// arrives in batches. Boundaries within a batch can be just one tick apart.
import { GRAVITY, swingLegs } from "./shared/move.js";
import { landing, SECONDS } from "./shared/fixed.js";
import { TAN, stepLift } from "./shared/contacts.js";
import { PoseTime } from "./pose-time.js";

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const single = (dt) => dt <= SECONDS + 1e-7;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const velocity = (a, b) => ({ x: (b.x - a.x) / (b.t - a.t), y: (b.y - a.y) / (b.t - a.t) });
const vertical = (a, b) => (b.z - a.z) / (b.t - a.t) + (GRAVITY * (b.t - a.t)) / 2;
const length = (v) => Math.hypot(v.x, v.y);

export class Trail {
  constructor(at, player = true) {
    this.player = player;
    this.list = [];
    this.reset();
    this.is = { x: at.x, y: at.y, z: at.z, h: at.h, speed: 0, air: false, back: false, want: 0, body: 0, bodyv: 0 };
  }

  reset() {
    this.list.length = 0;
    this.pose = this.player ? new PoseTime() : null;
    this.fell = null;
    this.v = null;
    this.late = false;
    this.last = undefined;
  }

  add(s) {
    let a = this.list.at(-1);
    if (a && s.t <= a.t) {
      if (a.t - s.t < 1) return;
      this.reset();
      a = undefined;
    }
    if (this.player) {
      if (!a) this.pose = new PoseTime(s);
      // Integrate the leg turn and step easing on the sender's clock.
      // Rendering the same interval many times must not ease it again.
      const d = a ? distance(a, s) : 0;
      const connected = a && d <= 3;
      s.body = connected ? a.body : 0;
      s.bodyv = connected ? a.bodyv : 0;
      s.lift = 0;
      if (connected) {
        const dt = s.t - a.t;
        swingLegs(s, dt);
        // The server can group equal steps up a bevel. Apply each
        // small height change before its decay, as on the owning client.
        const dz = a.z - s.z;
        const n =
          !s.air && !a.air && Math.abs(dz) > d * TAN + 0.0001 ? Math.max(1, Math.min(64, Math.round(dt / SECONDS))) : 1;
        s.lift = a.lift;
        for (let i = 0; i < n; i++) s.lift = stepLift(s.lift, d / n, dz / n, a.air || s.air, s.air, dt / n);
      }
    }
    this.list.push(s);
    if (this.list.length > 200) this.list.shift();
  }

  at(t, dt, map) {
    const o = this.is,
      was = o.air,
      z = o.z;
    this.touch = null;
    const u = this.show(t, dt, map),
      [a, b] = this.list;
    if (u === undefined || !a) return u;
    this.last = u;
    const span = b ? b.t - a.t : 0;
    // Sparse samples from a newly visible actor may start partway through
    // a rise. Keep enough motion in the first frame to recognise a jump.
    this.late =
      !this.late &&
      o.air &&
      !was &&
      span > 0 &&
      o.z - z < 1.5 * dt &&
      vertical(a, b) - GRAVITY * (u - a.t) > 1 &&
      this.pose?.launch === undefined;
    if (this.late) {
      o.air = false;
      o.z = a.air ? z : a.z;
    }
    if (this.player) {
      o.motion = this.pose.at(u);
      const age = Math.max(0, u - a.t);
      o.lift = a.lift * Math.exp(-25 * age);
      if (b && span > 0 && u >= a.t) {
        // A step boundary contains the exact endpoint heights, including
        // the small part of a tick being drawn between them.
        const weight = single(span) ? age / span : Math.expm1(-25 * age) / Math.expm1(-25 * span);
        o.lift = a.lift + (b.lift - a.lift) * weight;
      }
    } else {
      const delta = !was && !o.air && Math.abs(z - o.z) > o.speed * dt * 1.192 && Math.abs(z - o.z) < 1 ? z - o.z : 0;
      o.lift = Math.max(-0.35, Math.min(0.25, (o.lift || 0) + delta)) * Math.exp(-dt * 25);
    }
    o.keys = a.keys;
    if (o.air) o.land = this.down(u, map);
    else {
      o.land = undefined;
      this.fell = null;
    }
    return u;
  }

  // Prefer an actual buffered landing. Before it arrives, forecast on
  // the same 4 ms island clock, discarding the forecast on impact.
  down(t, map) {
    const L = this.list,
      a = L[0],
      b = L[1],
      f = this.fell;
    for (let i = 1; i < L.length; i++) if (!L[i].air) return Math.max(0, L[i].t - t);
    if (!map || !a.air || !b) return f ? Math.max(0, f.at - t) : undefined;
    const { x: vx, y: vy } = velocity(a, b),
      vz = vertical(a, b);
    if (
      !f ||
      t > f.again ||
      Math.abs(vx - f.vx) + Math.abs(vy - f.vy) > 0.4 ||
      Math.abs(vz - f.vz + GRAVITY * (a.t - f.t)) > 0.5
    ) {
      const seconds = landing({ air: true, x: a.x, y: a.y, z: a.z, vx, vy, vz }, map);
      this.fell = { vx, vy, vz, t: a.t, at: a.t + seconds, again: a.t + Math.min(seconds, 1) + 0.05 };
    }
    return Math.max(0, this.fell.at - t);
  }

  // If the next packet is late, continue the current flight for at most
  // 100 ms. Use island collision for ceilings and ledges. Wait for the
  // server's sample before changing the airborne flag or starting a hop.
  predictFlight(a, span, map) {
    const vz = this.pose?.vz;
    if (!span || !Number.isFinite(vz)) return;
    if (!map?.travel) {
      const dt = this.fell ? Math.max(0, Math.min(span, this.fell.at - a.t)) : span;
      this.is.z = a.z + vz * dt - (GRAVITY * dt * dt) / 2;
      return;
    }
    const p = {
      x: a.x,
      y: a.y,
      z: a.z,
      vx: this.v.x,
      vy: this.v.y,
      vz,
      air: true,
      loose: !this.pose.jump,
      wedge: 0,
      lift: a.lift
    };
    for (let left = span; left > 1e-8 && p.air; left -= SECONDS) {
      const { x, y, z } = p;
      map.travel(p, SECONDS);
      const f = Math.min(1, left / SECONDS);
      this.is.x = x + (p.x - x) * f;
      this.is.y = y + (p.y - y) * f;
      this.is.z = z + (p.z - z) * f;
    }
  }

  show(t, dt, map) {
    const L = this.list,
      o = this.is;
    if (!L.length || t === undefined) return t;
    // Stop exactly on a sharp turn instead of drawing a shortcut
    // through the corner. A late packet must never rewind the clock.
    while (L.length > 1 && L[1].t <= t) {
      const a = L.shift(),
        [b, c] = L;
      const v = (this.v = velocity(a, b)),
        w = c && velocity(b, c),
        p = length(v),
        q = w ? length(w) : 0;
      const veer = p > 1 && q > 1 && p < 14 && q < 14 && (v.x * w.x + v.y * w.y) / (p * q) < 0.95;
      if (distance(a, b) > 3) {
        this.v = null;
        if (this.player) this.pose = new PoseTime(b);
        this.fell = null;
        this.touch = null;
        continue;
      } else if (this.player) {
        // The chord of a ballistic segment gives the exact velocity at
        // either end. Look forward at a ceiling strike where it changes.
        const vz = a.air && b.air && c?.air ? vertical(b, c) : vertical(a, b) - GRAVITY * (b.t - a.t);
        this.pose.record(b.t, b.air, b.go, b.back, vz);
      }
      if (a.air && !b.air) this.touch = b;
      else if (veer && t > b.t && (this.last === undefined || b.t > this.last)) {
        Object.assign(o, {
          x: b.x,
          y: b.y,
          z: b.z,
          h: b.h,
          want: b.want,
          back: b.back,
          air: b.air && !this.touch,
          speed: p
        });
        if (this.player) {
          o.body = b.body;
          o.bodyv = b.bodyv;
        } else swingLegs(o, dt);
        return b.t;
      }
    }
    const [a, b] = L;
    if (t < a.t) return t;
    const elapsed = t - a.t;
    if (this.player) {
      o.body = a.body;
      o.bodyv = a.bodyv;
    }
    if (!b || distance(a, b) > 3) {
      // For a brief gap continue horizontally at the last known speed.
      const on = !b && this.v && (a.go || a.air) ? Math.min(0.1, elapsed) : 0;
      Object.assign(o, {
        x: a.x + (on ? this.v.x * on : 0),
        y: a.y + (on ? this.v.y * on : 0),
        z: a.z,
        h: a.h,
        want: a.want,
        back: a.back,
        air: a.air
      });
      if (!a.go || elapsed > 0.2) o.speed = 0;
      else if (this.v) o.speed = length(this.v);
      if (a.air && on) this.predictFlight(a, on, map);
      swingLegs(o, this.player ? elapsed : dt);
    } else {
      const span = b.t - a.t,
        k = elapsed / span;
      o.x = a.x + (b.x - a.x) * k;
      o.y = a.y + (b.y - a.y) * k;
      o.z = a.z + (b.z - a.z) * k + (a.air || b.air ? (GRAVITY / 2) * elapsed * (b.t - t) : 0);
      o.h = a.h + wrap(b.h - a.h) * k;
      o.air = a.air || (b.air && !single(span));
      o.back = single(span) ? a.back : b.back;
      o.want = b.want;
      o.speed = distance(a, b) / span;
      if (this.player && single(span)) {
        if (!a.go) o.speed = 0;
        else if (!b.go && this.v) o.speed = length(this.v);
      }
      swingLegs(o, this.player ? elapsed : dt);
    }
    // While Space is held a new jump can start in this same frame.
    // Show one landing pose, with the position evaluated at draw time.
    if (this.touch) o.air = false;
    return t;
  }
}
