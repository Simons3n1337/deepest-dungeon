// Villagers: stroll, stop, turn round, stroll back. The same walk they had on the test pages, now one and the same for everybody.
const PACE = 1.6, WAY = 4, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Folk {
  constructor(fight, list) { this.list = list.map((f, i) => { const u = fight.addFolk({ name: "Villager", ...f }); u.stroll = { x: f.x, y: f.y, a: i*1.1, dir: 1, s: 0, wait: i, rest: 1.2 + i % 3 }; u.h = Math.atan2(Math.cos(u.stroll.a), Math.sin(u.stroll.a)); return u; }); }
  step(dt) {
    for (const u of this.list) { const w = u.stroll, c = Math.cos(w.a), s = Math.sin(w.a); u.speed = 0; w.wait -= dt;
      if (w.wait <= 0) { u.speed = PACE; w.s += w.dir*PACE*dt; if (Math.abs(w.s) > WAY) { w.s = WAY*w.dir; w.dir = -w.dir; w.wait = w.rest; } }
      u.x = w.x + c*w.s; u.y = w.y + s*w.s; if (w.wait < .9) { const d = wrap(Math.atan2(c*w.dir, s*w.dir) - u.h); u.h = wrap(u.h + Math.sign(d)*Math.min(Math.abs(d), 4.5*dt)); } }
  }
}
