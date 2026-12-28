// Villagers go their rounds (life.js): from the door to the well, stay a while, look at something, and back. One and the same for everybody who watches.
const PACE = 1.6, EYES = 110, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));       // m a second; with nobody that near they rest
export class Folk {
  constructor(fight, list) { this.fight = fight; this.list = list.map((f, i) => { const { round, face, ...who } = f, [x, y] = round?.[0] ?? [f.x, f.y], u = fight.addFolk({ name: "Villager", ...who, x, y }); u.round = round ?? null; u.way = { at: 0, dir: 1, wait: 1 + i*1.7 % 4 }; u.h = face ?? this.view(round[0], round[1]); return u; }); }
  view([x, y, , u, v], next) { return u !== undefined ? Math.atan2(u - x, v - y) : Math.atan2(next[0] - x, next[1] - y); }
  step(dt) {
    for (const u of this.list) { u.speed = 0; if (!u.round || !this.fight.players.some(p => Math.hypot(p.x - u.x, p.y - u.y) < EYES)) continue; const w = u.way, R = u.round; if (w.at + w.dir < 0 || w.at + w.dir >= R.length) w.dir = -w.dir;
      w.wait -= dt; const go = R[w.at + w.dir], h = Math.atan2(go[0] - u.x, go[1] - u.y), goal = w.wait > .7 ? this.view(R[w.at], go) : h, d = wrap(goal - u.h); u.h = wrap(u.h + Math.sign(d)*Math.min(Math.abs(d), 4.5*dt)); if (w.wait > 0) continue;
      const left = Math.hypot(go[0] - u.x, go[1] - u.y), way = Math.min(left, PACE*dt); u.speed = PACE; u.x += Math.sin(h)*way; u.y += Math.cos(h)*way; if (left - way < .01) { w.at += w.dir; w.wait = go[2] ?? 0; } }
  }
}
