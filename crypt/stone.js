import { carvingBounds } from './batches.js';
import { keepClear, keepRoomClear } from './stone-clearance.js';
import { C, SOLIDS, obb, place } from './solids.js';
// Buffers from the mason are already in GPU layout. Keep the 8-bit normals,
// painted tints and 16-bit sheet coordinates even on the large rooms.
import { Mesh, VertexBuffer as VB } from '@babylonjs/core';

function unpack(p, bin) {
  let offset = p.at;
  const read = (type, n) => {
    const a = new type(bin, offset, n);
    offset += a.byteLength;
    return a;
  };
  return {
    pos: read(Float32Array, 3*p.verts), nor: read(Int8Array, 4*p.verts),
    uv: read(Uint16Array, 2*p.verts), tone: read(Uint8Array, 4*p.verts),
    idx: read(Uint32Array, 3*p.tris)
  };
}

function stone(scene, name, data, material) {
  const mesh = new Mesh(name, scene);
  const buffer = (key, values, type, size, stride = size, normalized = true) => {
    mesh.setVerticesBuffer(new VB(scene.getEngine(), values, key, {
      type, size, stride, normalized, updatable: false
    }));
  };
  mesh.setVerticesData('position', data.pos, false, 3);
  // Carved normals also store a visibility lookup offset in centimetres.
  buffer('normal', data.nor, VB.BYTE, data.home ? 3 : 4, 4);
  buffer('uv', data.uv, VB.UNSIGNED_SHORT, 2);
  buffer('tone', data.tone, VB.UNSIGNED_BYTE, 4);
  if (data.home) buffer('cellHome', data.home, VB.SHORT, 4, 4, false);
  mesh.setIndices(data.idx);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}

// Ribs are offset along the vault normal, so they can be >60 cm
// below the web near their springing. A shared profile follows the
// actual underside and does not shorten the camera across the bay.
const cameraShapes = new Set([
  'nring', 'npier', 'nped', 'crib', 'cboss', 'cbow', 'ccorn', 'cpier1', 'cpier2', 'rail', 'rails',
  'raila', 'railb', 'railc', 'raild', 'raile', 'railm', 'railp', 'railq',
  // Bridge rails are thin for walking. Keep a low orbit out of the
  // crossbars, including the short returns beside a wall.
  'brail', 'blink', 'blink1', 'bstub', 'bstub1', 'brk',
  // The hood rises above the furnace box. The low pit rim only catches
  // the camera at shallow angles, so keep its open middle and actual lip.
  'hearth', 'pitseg1', 'pitseg2', 'tseat', 'ringpost', 'ringseg1', 'ringseg2'
]);

export function masonry({ hollow=false, scene, mat, T, at, meshes, casts, byPiece, laid = [], carved, rooms: planRooms }) {
  const materials = {};
  function paint(sheet, kind, wall = false, kerb = '') {
    const id = kerb || (wall ? 'stoneWall' : kind);
    return materials[id] ??= mat(id, [
      'TEX', 'TONE', 'HUE painted', 'NORMALMAP 1.0', 'SOFT_STONE',
      // The cliff has its own painted occlusion. The floor shade mask
      // would print a new dark stripe onto it at every storey.
      ...(kind==='CLIFF' ? ['LAID','CLIFF'] : ['FLOOR',kind]),
      'SHINE 18.', 'SHINEK .012', ...(wall ? ['INWALL'] : []),
      ...(kerb ? ['HOT_KERB'] : []), ...(kerb==='insideCorner' ? ['CORNER'] : [])
    ], { tAlb: T(sheet + '.png'), tNor: T(sheet + '_n.png') });
  }
  const batches = [], rooms = new Map();
  const galleries = new Set(planRooms?.filter(q=>q.big && q.kind!=='shaft' &&
    q.cells.some(c=>c.f===2 && c.k>q.k)).map(q=>q.id));
  const stages = new Set([...(at.throne ?? []), ...(at.ringseg1 ?? [])].map(e=>e.r));
  let clearanceBytes = 0;
  // A single rectangle over an arch closes the open space above the
  // player's head. In a hollow, use the built vault and timber instead.
  if(hollow)for(const s of SOLIDS)if(s.shellProxy)s.off=true;
  for (const data of laid) {
    if (!data.idx.length) continue;
    const room=planRooms?.[data.r];
    if (hollow) clearanceBytes += keepRoomClear(data,undefined,undefined,true);
    else if (stages.has(data.r) || room?.kind==='nave') clearanceBytes += keepRoomClear(data);
    else if (room && room.theme!=='vault' && room.kind!=='shaft') {
      // Corridors have no single floor. Preserve the free space above
      // each shelf, even when the passage doubles back on another level.
      const heights=room.k===undefined ? new Set(room.cells.filter(c=>c.f).map(c=>c.k)) : [room.k];
      for(const k of heights)clearanceBytes+=keepRoomClear(data,k*6);
    }
    // Each cliff face and the lid are separate batches, with the same
    // flag on every vertex. Keep their lighting off ordinary masonry.
    const cliff = data.home[3] === 1;
    const mesh = stone(scene, 'laid-' + data.r, data, paint('quarry', cliff ? 'CLIFF' : 'LAID'));
    mesh.metadata = { laid: true, room: data.r, cliff };
    mesh.freezeWorldMatrix();
    // Unlike the instances these have real world-space bounds. Babylon
    // can reject them in the camera frustum and on each shadow cube face.
    meshes.push(mesh);
    batches.push({ mesh, r: data.r, rs: data.rs });
    for (const r of new Set([data.r, ...(data.rs ?? [])])) {
      if (!rooms.has(r)) rooms.set(r, []);
      rooms.get(r).push(mesh);
    }
  }
  for (const p of carved?.parts ?? []) {
    const list = at[p.name];
    if (!list?.length || !p.tris) continue;
    const data = unpack(p, carved.bin);
    if(p.name==='tow'||p.name==='tbase')clearanceBytes+=keepRoomClear(data,undefined,list);
    else if (p.wall || cameraShapes.has(p.name)) keepClear(data, list);
    else if (/^(?:bow|piltx?|resptx?)$/.test(p.name)) {
      // Seen from a gallery, the projecting capitals and the springs
      // of the arches can reach the eye beyond the plain shaft box.
      const upper=list.filter(e=>galleries.has(e.r) && e.z>=(planRooms[e.r].k+1)*C);
      if (upper.length) keepClear(data, upper);
    }
    // The jambs are solid at either side. Fill the space above the
    // crown as well, or a steep upward view goes through the wall.
    if(p.crown && p.half)for(const e of list){
      const x=e.x-Math.sin(e.a)*C/2,y=e.y+Math.cos(e.a)*C/2;
      place(obb(x,y,e.a,p.half,.4,e.z+C,e.z+p.crown),{eye:true});
    }
    const kerb = p.name==='kerbc' ? 'insideCorner' : /^kerb[1-4]$/.test(p.name) ? 'insideKerb' : '';
    const mesh = stone(scene, p.name, data, paint('carved', 'CARVED', !!p.wall, kerb));
    mesh.metadata = { carved: true };
    mesh.alwaysSelectAsActiveMesh = true;
    const group = byPiece[p.name] ??= {
      ...carvingBounds(mesh,list), list, buf: new Float32Array(list.length*16), tint: new Float32Array(list.length*4), n: 0, meshes: []
    };
    mesh.thinInstanceSetBuffer('matrix', group.buf, 16, false);
    mesh.thinInstanceSetBuffer('stoneTint', group.tint, 4, false);
    group.meshes.push(mesh);
    meshes.push(mesh);
    casts.push(mesh);
  }
  return {
    batches, rooms, materials, clearanceBytes,
    show(seen) {
      for (const {mesh,r,rs} of batches) {
        mesh.setEnabled(!seen || seen.has(r) || !!rs?.some(x => seen.has(x)));
      }
    }
  };
}
