import { batchStones, clipPlanes, upload, writeTransform } from './batches.js';
import { portals, throughDoors } from './portals.js';
import { onTripod } from './hearth.js';
// Draws what build.js has set up: one mesh per piece and material, drawn as often as it stands in the rooms one can see just now; which rooms those are; and the flames. Laid and carved stone have their own packed buffers.
import { masonry } from './stone.js';
import { makeAir } from './air.js';
import { keepClear } from './stone-clearance.js';
import { ironwork } from './iron.js';
import { foundry } from './foundry.js';
import { firewood } from './fuel.js';
import { C, place, round } from "./solids.js"; import { key } from "./architect.js";
const STONE = ["SHINE 18.", "SHINEK .012"], KIND = { ashlar: { bump: .9, d: [...STONE, "HUE vec3(0.87, 0.87, 0.82)"] }, trim: { bump: .9, d: [...STONE, "HUE vec3(0.91, 0.90, 0.83)"] }, flags: { bump: 1, d: ["SHINE 26.", "SHINEK .030", "FLOOR", "HUE vec3(0.57, 0.71, 0.84)"] }, vaultstone: { bump: .9, d: ["HUE vec3(0.52, 0.63, 0.72)"] },
  great: { bump: 1, d: [...STONE, "HUE vec3(0.82, 0.88, 1.01)"] }, gpost: { bump: 1, d: [...STONE, "HUE vec3(0.82, 0.88, 1.01)"] }, post: { bump: .9, d: [...STONE, "HUE vec3(0.87, 0.87, 0.82)"] }, gtrim: { bump: 1, d: [...STONE, "HUE vec3(1.01, 1.03, 1.10)"] }, gtile: { bump: 1, d: ["SHINE 30.", "SHINEK .035", "FLOOR", "HUE vec3(0.90, 0.97, 1.05)"] }, fplank: { bump: .8, d: ["SHINE 16.", "SHINEK .010", "FLOOR", "HUE vec3(0.74, 0.76, 0.80)"] }, fsand: { bump: .9, d: ["FLOOR"] }, long: { bump: 1, d: [...STONE, "HUE vec3(0.67, 0.78, 0.88)"] }, robe: { bump: 1, d: ["HUE vec3(0.70, 0.81, 0.92)", "SHINE 20.", "SHINEK .012"] }, bullion: { bump: .8, d: ["SHINEALL", "HUE vec3(1.10, 1.12, 1.20)", "SHINE 26.", "SHINEK .16"] }, crag: { bump: 1, d: ["WORLDUV 7.3", "HUE vec3(1.15, 1.10, 1.10)"] }, window: { bump: .5, emit: 2.2, d: ["CLEAN"] }, ember2: { emit: 2.4, d: ["EMBER", "CLEAN"] },
  wood: { bump: .8, d: ["HUE vec3(0.80, 0.87, 0.87)", "SHINE 14.", "SHINEK .012"] }, metal: { bump: .9, d: ["SHINEALL", "SHINE 20.", "SHINEK .075", "HUE vec3(1.03, 1.03, 1.03)"] }, rug: { bump: .7 }, blocks: { bump: 1, d: [...STONE, "HUE vec3(0.67, 0.78, 0.88)"] }, glaze: { bump: .6, d: ["SHINE 34.", "SHINEK .055"] }, bedding: { bump: .7 }, rope: { bump: .7 }, char: { bump: .8 }, sack: { bump: .7 }, carved: { bump: .8, d: ["HUE vec3(0.70, 0.81, 0.92)", "SHINE 20.", "SHINEK .016"] }, iron: { bump: .9, d: ["SHINEALL", "SHINE 22.", "SHINEK .08", "HUE vec3(0.64, 0.77, 0.86)"] }, brass: { bump: .8, d: ["SHINEALL", "HUE vec3(1.20, 1.15, 1.09)", "SHINE 26.", "SHINEK .13"] }, planks: { bump: .8, d: ["HUE vec3(0.91, 0.98, 0.98)"] }, bone: { bump: .6, d: ["SHINE 20.", "SHINEK .02"] }, skull: { bump: .7, d: ["SHINE 20.", "SHINEK .02"] }, clay: { bump: .6, d: ["SHINE 40.", "SHINEK .05"] }, linen: { bump: .7 }, cord: { cut: .42, w: 512, h: 256 }, cloth: { bump: .7 }, straw: { bump: .8 }, books: { bump: .8, d: ["HUE vec3(0.68, 0.84, 0.94)"] }, wax: { bump: .5, d: ["SHINE 30.", "SHINEK .04"], emit: .10 }, coal: { bump: .6, emit: 2.6, d: ["HOTONLY"] }, banner: { bump: .7, cut: .45, w: 512, h: 1024 }, web: { cut: .30, w: 512, h: 512, d: ["GROW .55"] }, fence: { bump: .8, cut: .45, w: 2048, h: 512, d: ["SHINEALL", "SHINE 22.", "SHINEK .06"] }, screen: { bump: .8, cut: .45, w: 2048, h: 3200, d: ["SHINEALL", "SHINE 22.", "SHINEK .06"] }, bars: { bump: .8, cut: .45, w: 1280, h: 1764, d: ["SHINEALL", "SHINE 22.", "SHINEK .06"] }, fan: { bump: .8, cut: .45, w: 2048, h: 1040, d: ["SHINEALL", "SHINE 22.", "SHINEK .06"] }, portal: { bump: .9, d: ["SHINE 20.", "SHINEK .03"] }, crane: { bump: .9, d: ["HUE vec3(.98, 1.08, 1.12)", "SHINE 20.", "SHINEK .02"] } };
const WALLS = /^(wall|niche|door$|graves|gwall|gniche|gdoor|ggreat|gmid|gmdoor)/, STONES = /^(floor|vault|cross|pier|flight|gflight|gpil|gleg|gfoot|garch|gfloor|gslab|gedge|gcorb|gceil|gcurb|gshore|gember|gb[acr]|grock|gfront|gchain|glantern)/, made = {};
// These props have thin or absent player boxes. Screen the camera
// against the faces of the objects, including the ones stacked above
// another object. Extracted single items carry their own size in the kit.
const eyeProps = new Set([
  'gsag','spikes','barrel','stool','mug','bucket','bottle','skull','bones',
  'candle','candles','urn1','urn2','ingots','anvil','trough','hay',
  'chest','chest_lid','desk','cot','shield','spear','shackles','shields','banner','banner2',
  'toolwall','arms','shelf','bookcase','bookcase2','lectern','coffin','coffin2','broken',
  'gfence','gfencea','gfenceb','gfencec','gfencel','gfences','gfencet','gfenceu',
  'gscreen','gscreenb','gbars','gfan'
]);
export function draw({ scene, Mesh, VertexData, ShaderMaterial, Constants, Vector3, mat, T, gl, P, info, bin, at, rooms, cell, side, lamps, flames, rnd, laid, carved, beams=[] }) {
  // ---- every piece is one mesh per material, drawn as often as it stands in the rooms one can see just now
  const meshes = [], casts = [], byPiece = {}; const stonework = masonry({ hollow:!!P.early, scene, mat, T, at, meshes, casts, byPiece, laid, carved, rooms });
  // A hanging basket clears a walking character but the camera can
  // pass right through the coals when following someone up the stair.
  for (const e of at.basket ?? []) {
    place(round(e.x,e.y,.94*e.s,e.z+2.88*e.s,e.z),{eye:true});
  }
  // One camera-only cylinder covers the bars, almost empty space
  // between them, and the neck. The walker still passes underneath.
  for (const e of at.cage ?? []) {
    place(round(e.x,e.y,.53*e.s,e.z+3.35*e.s,e.z-.055*e.s),{eye:true});
  }
  // The pit's iron prongs stand above its stone segments. Keep the eye
  // outside them and the rotating flame quads, even looking up from below.
  for (const e of at.firepit ?? []) {
    place(round(e.x,e.y,1.78*e.s,e.z+1.63*e.s,e.z),{eye:true});
    const c=Math.cos(e.a), s=Math.sin(e.a);
    for (const [u,v,h,,,size] of info.plants.firepit.fire) {
      const x=e.x+(c*u-s*v)*e.s, y=e.y+(s*u+c*v)*e.s;
      place(round(x,y,.72*size*e.s,e.z+(h+size)*e.s,e.z+(h-size)*e.s),{eye:true});
    }
  }
  if (at.brazier?.length || at.bowl?.length) {
    const list = [...(at.brazier ?? []), ...(at.bowl ?? []).map(onTripod)];
    const group = byPiece.brazier = { list, buf: new Float32Array(list.length*16), n: 0, meshes: [] };
    for (const m of [ironwork(scene, mat, T), firewood(scene, mat)]) {
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.doNotSyncBoundingInfo = true;
      m.metadata = { plant: true };
      m.thinInstanceSetBuffer('matrix',group.buf,16,false);
      group.meshes.push(m);
      meshes.push(m);
      casts.push(m);
    }
  }
  const embers=foundry({scene,mat,T,at,info,bin,byPiece,meshes,casts,rooms,seed:P.seed});
  for (const p of info.parts) { if (p.plant === 'crucible' || p.plant === 'brazier' || p.plant === 'bowl') continue; const list = p.plant==='gember' ? embers : at[p.plant]; if (!list?.length) continue; const K = KIND[p.mat] ?? {}, m = new Mesh(p.plant + "_" + p.mat, scene), v = new VertexData(); let o = p.at; const take = (A, n, w) => { const a = new A(bin.slice(o, o + n*w)); o += n*w; return a; };
    v.positions = take(Float32Array, p.verts*3, 4); v.normals = take(Float32Array, p.verts*3, 4); v.uvs = take(Float32Array, p.verts*2, 4); v.colors = Float32Array.from(take(Uint8Array, p.verts*4, 1), q => q/255); v.indices = take(Uint32Array, p.tris*3, 4); // Move each inside rail end by 6 cm, fading to zero at the
    // fixed outer join. The two caps now leave 4.112 m clear.
    if (p.plant === 'grailgap') {
      for (let j=0;j<v.positions.length;j+=3) {
        const x=v.positions[j];
        v.positions[j] += Math.sign(x)*.06*Math.min(1,Math.max(0,(3-Math.abs(x))/.65));
      }
    }
    // The thin crown and the iron scrolls reach past the seat's box.
    // Profile them independently so the camera still fits behind the seat.
    // The arena fence and spike tips also extend above their low boxes.
    // At a gallery rail the eye can dip below the deck, and orbiting
    // upward can put it inside the small chandelier over a reading desk.
    if (p.plant==='chandelier') {
      const upper=list.filter(e=>e.z>=(rooms[e.r]?.k+1)*C);
      if (upper.length) keepClear({pos:v.positions,idx:v.indices},upper);
    } else if ((p.plant==='throne' && (p.mat==='brass'||p.mat==='iron')) ||
        info.plants[p.plant]?.size || eyeProps.has(p.plant) || p.plant.startsWith('giron')) {
      keepClear({pos:v.positions,idx:v.indices},list);
    }
    v.applyToMesh(m); m.hasVertexAlpha = false; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
    const big = WALLS.test(p.plant), stone = big || STONES.test(p.plant), id = p.mat + (big ? "W" : stone ? "" : "S"); m.material = made[id] ??= mat("v_" + id, ["PLANT", "TEX", ...(p.mat === "rug" ? ["BOOT_CONTACT", "STANDS"] : big ? ["INWALL"] : stone ? [] : ["STANDS"]), ...(K.cut ? ["ALPHA " + K.cut.toFixed(2), `ASIZE vec2(${K.w}., ${K.h}.)`] : []), ...(K.bump ? ["NORMALMAP " + K.bump.toFixed(2)] : []), ...(K.emit ? ["EMIT"] : []), ...(K.d ?? [])], { tAlb: T(`t_${p.mat}.png`), tMoss: T("t_moss.png"), ...(K.bump ? { tNor: T(`t_${p.mat}_n.png`) } : {}), ...(K.emit ? { emit: K.emit } : {}) });
    m.metadata = { plant: true, ...(K.cut ? { cut: { file: `t_${p.mat}.png`, at: K.cut.toFixed(2) } } : {}) }; if (K.cut) { m.onBeforeRenderObservable.add(() => gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)); m.onAfterRenderObservable.add(() => gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)); }
    const M = byPiece[p.plant] ??= { list, buf: new Float32Array(list.length*16), n: 0, meshes: [] }; m.thinInstanceSetBuffer("matrix", M.buf, 16, false); M.meshes.push(m); meshes.push(m); if (!stone && !/^(torch|web|candle|banner|dead|cage|drape|rug)/.test(p.plant)) casts.push(m); }
  const carvings=Object.values(byPiece).filter(M=>M.bounds);
  const refill = (seen, only, defer=false) => {
    if (!only) stonework.show(seen);
    for(const [name,M] of Object.entries(byPiece)) {
      if(only && !only.includes(name))continue;
      if(M.bounds)M.eligible.length=0;
      let n=0;
      for(let i=0;i<M.list.length;i++){
        const e=M.list[i];
        if(seen && !seen.has(e.r) && !e.rs?.some(r=>seen.has(r)))continue;
        if(M.bounds)M.eligible.push(i);
        else writeTransform(M,n++,e);
      }
      if(!M.bounds)upload(M,n);
      else if(!defer)batchStones(M);
    }
  };
  // which rooms can be seen: from room to room through the doors, each door a smaller window than the one before
  const G = portals(P,side,carved);
  let shown = '', last = null;
  const stir = (...only) => refill(last, only);
  const see = (cx,cy,cz,home,V,near) => {
    const c = cell(Math.round(cx/C), Math.round(cy/C), Math.floor(cz/C));
    const seen = throughDoors(G, c?.r ?? home, home, cx, cy, cz, V);
    const id = [...seen].sort((a,b)=>a-b).join();
    if (id !== shown) {
      shown = id;
      last = seen;
      refill(seen,null,true);
    }
    const planes=near && clipPlanes(V);
    for(const M of carvings)batchStones(M,planes,near?.[0],near?.[1]);
    return seen;
  };
  // flames
  const fireLayers = [];
  // Only wall torches need to pull the flame past the solid head. Mark
  // those quads separately from bowls, sparks and candles of similar size.
  const mark=(x,y,z)=>[x,y,z].map(v=>Math.round(v*100)).join(',');
  const torches=new Set((at.torch??[]).map(e=>
    mark(e.x+.46*Math.sin(e.a),e.z+2.16,-e.y+.46*Math.cos(e.a))));
  if (lamps.length || flames.length) for (const halo of [false, true]) { const pos = [], uv = [], what = [], idx = [], quad = (p, k, s, no, w = 1) => { const b = pos.length/3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); what.push(k, s, no, w); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    if (!halo) for (const L of flames) { quad(L.at, torches.has(mark(L.at.x,L.at.y,L.at.z)) ? -1 : 0, L.size, L.no, L.size < .1 ? .55 : .72); if (L.size > .3) for (let k = 0; k < 4; k++) quad(L.at, 2, .011, L.no*.37 + k*.231); }
    if (halo) {
      // Keep one room light per chandelier. Each wick has its own small
      // glow at the flame centre, even on a purely decorative candle.
      for (const L of lamps) if (L.size >= 0 && !L.wicks)
        quad(L.at, 1, Math.sqrt(L.k)*.38, L.no, L.size > .30 || L.size === 0 ? .36 : .68);
      for (const flame of flames) if (flame.wick) {
        const lamp=lamps[flame.lampNo];
        const perWick=lamp ? lamp.k/Math.max(1,lamp.wicks) : 1;
        quad(flame.at, .75, 2.85*flame.size, flame.no, Math.min(1.05,.64*Math.sqrt(perWick)));
      }
    }
    if (P.lantern) { const L = lamps.find(l => l.wide); if (halo) quad(L.at, 1, 15, L.no); const A = P.city.A*C; if (!halo) for (let k = 0; k < 260; k++) { const p = new Vector3(rnd()*A - 3, rnd()*P.city.K*C*.8, -(rnd()*A - 3)); quad(p, 3, .02 + .02*rnd(), rnd()*50); } } if (!idx.length) continue; const name = halo ? "glow" : "fire", m = new Mesh(name, scene), v = new VertexData(); v.positions = pos; v.uvs = uv; v.indices = idx; v.applyToMesh(m); m.setVerticesData("what", new Float32Array(what), false, 4); m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
    const fire = new ShaderMaterial(name, scene, { vertex: "fire", fragment: "fire" }, { attributes: ["position", "uv", "what"], uniforms: ["viewProjection", "eye", "time", "sig"], needAlphaBlending: true }); fire.backFaceCulling = false; fire.alphaMode = Constants.ALPHA_PREMULTIPLIED; fire.disableDepthWrite = true; fire.setFloat("sig", .022); m.material = fire; m.alphaIndex = halo ? 11 : 10;
    if (halo) {
      fire.stencil.enabled = true;
      fire.stencil.func = fire.stencil.backFunc = Constants.NOTEQUAL;
      fire.stencil.funcRef = 1;
      fire.stencil.mask = 0;
    }
    fireLayers.push(fire); }
  const air=makeAir({scene,Mesh,VertexData,ShaderMaterial,Constants,rooms,cell,beams});
  return { air, beams, meshes, casts, byPiece, refill, stir, see, G, fire: fireLayers[0], fireLayers, stonework, laid, carved }; }
