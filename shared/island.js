// The island keeps inexpensive blockers for navigation. Player feet and
// headroom also use the post of the lamp, the arch and the tops of low solids.
import { makeContacts, R } from "./contacts.js";
import { SOLIDS, GABLES, RUIN, gz, push, limit, file } from "../solids.js";

function constrain(p, x, y, z) {
  push(p, z, R, true);
  limit(p, x, y, z);
}
export const terrain = makeContacts(gz, constrain);
const mesh = new Float32Array(await file("contacts.bin"));
const split = 1 + mesh[0];
if (split <= 1 || split >= mesh.length || (split - 1) % 9 || (mesh.length - split) % 9)
  throw new Error("Missing or invalid island contact triangles");
function faces(v, offset) {
  const pos = Float64Array.from(v);
  if (offset)
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += offset.x;
      pos[i + 1] += offset.y;
      pos[i + 2] += offset.z;
    }
  terrain.add(
    pos,
    Array.from({ length: pos.length / 3 }, (_, i) => i)
  );
}
faces(mesh.subarray(1, split));
faces(mesh.subarray(split), RUIN);

function transform(s) {
  const c = Math.cos(s.a || 0),
    n = Math.sin(s.a || 0);
  return (x, y, z) => [s.x + c * x - n * y, s.y + n * x + c * y, z];
}

function prism(s) {
  const at = transform(s),
    top = s.top;
  const ring = s.r
    ? Array.from({ length: 12 }, (_, i) => [s.r * Math.cos((i * Math.PI) / 6), s.r * Math.sin((i * Math.PI) / 6)])
    : [
        [-s.hx, -s.hy],
        [s.hx, -s.hy],
        [s.hx, s.hy],
        [-s.hx, s.hy]
      ];
  const n = ring.length,
    coords = [],
    indices = [];
  for (const z of [top - 12, top]) for (const [x, y] of ring) coords.push(...at(x, y, z));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(i, j, j + n, i, j + n, i + n);
    if (i > 0 && i < n - 1) indices.push(n, n + i, n + j);
  }
  terrain.add(coords, indices);
}
for (const s of SOLIDS) if (!s.tall && !s.detailed) prism(s);

// Sloping eaves. Both sides face down so the roof is a ceiling, never a step.
for (const roof of GABLES) {
  const at = transform(roof),
    { hx, hy, z0, ze, zr } = roof;
  for (const side of [-1, 1]) {
    const positions = [
      ...at(-hx, 0, z0 + zr),
      ...at(hx, 0, z0 + zr),
      ...at(hx, side * hy, z0 + ze),
      ...at(-hx, side * hy, z0 + ze)
    ];
    terrain.add(positions, side === 1 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  }
}
