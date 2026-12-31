// Paths through the furnished floor, in metres. Only used when creating the dens.
// Every passage has two ends tucked inside rooms. A blind drift has just one.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = ([x, y, z]) => ({ x, y, z });

export function routes(H) {
  const start = H.rooms.find(q => q.start), goal = H.rooms.find(q => q.goal);
  const doors = new Map(H.rooms.map(q => [q, []]));
  const drifts = [];
  for (const way of H.ways) {
    if (way.stairs) continue;
    const path = way.pts.map(point);
    const a = H.room(path[0].x, path[0].y)[1];
    if (way.blind) {
      drifts.push({ way, path });
      continue;
    }
    const b = H.room(path.at(-1).x, path.at(-1).y)[1];
    let length = distance(a, path[0]) + distance(path.at(-1), b);
    for (let i = 1; i < path.length; i++) length += distance(path[i - 1], path[i]);
    const out = { way, path, length, room: a, to: b };
    const back = { way, path: [...path].reverse(), length, room: b, to: a };
    doors.get(a).push(out);
    doors.get(b).push(back);
  }

  // A loop can shortcut most of a floor. Measure from the entry along the
  // passages actually present, without relying on room creation order.
  const costs = new Map([[start, 0]]), entry = new Map(), open = new Set(H.rooms);
  while (open.size) {
    let next, best = Infinity;
    for (const q of open) if (costs.get(q) < best) {
      next = q;
      best = costs.get(q);
    }
    if (!next) break;
    open.delete(next);
    for (const link of doors.get(next)) {
      const cost = best + link.length;
      if (cost >= (costs.get(link.to) ?? Infinity)) continue;
      costs.set(link.to, cost);
      entry.set(link.to, doors.get(link.to).find(l => l.way === link.way));
    }
  }
  const route = [];
  for (let q = goal; entry.has(q); q = entry.get(q).to) route.unshift(q);
  const rest = H.rooms.filter(q => q !== start && !route.includes(q));
  return { start, goal, doors, entry, route, rest, drifts };
}
