// Builds one floor after the other, away from the game: that takes 2 to 3 seconds, and nobody's fight may stand still for it. Nothing is drawn; pictures are only pretended to be there.
import { readFileSync } from "node:fs"; import { blank, using, push, floorAt, SOLIDS, CELLS } from "../crypt/solids.js"; import { early, build } from "../crypt/early/build.js"; import { dens } from "../crypt/early/dens.js";
const PUB = new URL("../public/d", import.meta.url).pathname, log = console.log;
const nothing = new Proxy(function () {}, { get: (_, k) => k === "canvas" ? { width: 1, height: 1 } : nothing, apply: () => nothing, set: () => true });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return nothing; } };
const files = { json: async f => JSON.parse(readFileSync(PUB + f, "utf8")), bytes: async f => { const b = readFileSync(PUB + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, image: async () => ({ width: 4096, height: 4096 }) };
export async function make({ place, seed, floor }) {
  globalThis.location ??= { search: "" }; console.log = () => {};
  try {
    using(blank()); const P = early(place, seed, new URLSearchParams({ floor })), D = P.D; await build({ plan: P, files, bare: true });
    return { place, seed, floor, D: JSON.parse(JSON.stringify(D)), solids: SOLIDS.map(s => ({ ...s })), cells: [...CELLS], chests: P.H.chests.map(({ x, y, z, a, s }) => ({ x, y, z, a, s })), dens: JSON.parse(JSON.stringify(dens(P, { push, floorAt }).filter(d => d.made && d.version).map(({ with: _, ...d }) => d))) };
  } finally { console.log = log; }
}
