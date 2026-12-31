// errand.js   the slate under the small map, out in the open: as long as the dungeon beside the start is one for you, it says so and how far it is
export function errand({ U, F, S, door }) {
  let was = "", wait = 0;
  return { draw(dt) { if ((wait -= dt) > 0) return; wait = .25; const me = F.me, d = Math.hypot(S.x - door.at.x, S.y - door.at.y), L = me && me.level <= door.level[1] ? [{ head: door.name }, { text: "Go down through the stone gate", n: `${Math.max(5, Math.round(d/5)*5)} m` }] : [], k = JSON.stringify(L); if (k !== was) { was = k; U.list(L); } } };
}
