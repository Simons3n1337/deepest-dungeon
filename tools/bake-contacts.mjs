// Run node tools/bake-contacts.mjs after changing scene.glb.
// Only the tight contact surfaces need render triangles. Buildings, trees
// and the rest of the island already have separate collision volumes.
import { readFileSync, writeFileSync } from "node:fs";
const file = (name) => new URL("../public/" + name, import.meta.url);
const bytes = readFileSync(file("scene.glb"));
const size = bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.toString("utf8", 20, 20 + size));
const data = 28 + size;
function read(i) {
  const a = doc.accessors[i],
    v = doc.bufferViews[a.bufferView];
  const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
  if (!Type || v.byteStride || a.sparse) throw Error("Unexpected contact mesh layout");
  return new Type(
    bytes.buffer,
    bytes.byteOffset + data + (v.byteOffset || 0) + (a.byteOffset || 0),
    a.count * (a.type === "VEC3" ? 3 : 1)
  );
}
const groups = [[], []];
for (const node of doc.nodes) {
  if (node.mesh === undefined) continue;
  for (const p of doc.meshes[node.mesh].primitives) {
    const material = doc.materials[p.material].name;
    const ruin = node.name === "ruins";
    if (!ruin && !(node.name === "near" && ["yard", "barrel", "thatch", "fence", "rod"].includes(material))) continue;
    if (node.matrix || node.translation || node.scale || node.rotation)
      throw Error("Apply the object transform before baking");
    const v = read(p.attributes.POSITION),
      list = groups[Number(ruin)];
    for (const i of read(p.indices)) list.push(v[3 * i], -v[3 * i + 2], v[3 * i + 1]);
  }
}
if (groups.some((g) => !g.length || g.length % 9)) throw Error("Missing contact triangles");
const out = new Float32Array([groups[0].length, ...groups[0], ...groups[1]]);
writeFileSync(file("contacts.bin"), out);
console.log("Triangles of the lamp post and the arch", ...groups.map((g) => g.length / 9));
