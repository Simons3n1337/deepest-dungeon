import { airUniforms, makeBeltLantern } from './air.js';
import { stoneSheets } from './sheets.js';
import "@babylonjs/core/Materials/Textures/rawTexture2DArray"; import { Engine, Scene, FxaaPostProcess, FreeCamera, Vector3, Matrix, Color4, Texture, RawTexture, RawTexture2DArray, ShaderMaterial, RenderTargetTexture, PostProcess, Constants, DynamicTexture, VertexData, Mesh } from "@babylonjs/core";
import "./shaders.js"; import { people as folk } from "./chars.js"; import { place, obb, slide, push, floorAt, stepSupport, ground, blocked, headBlocked, followNave, SOLIDS, CELLS, HOT } from "./solids.js"; import { foresee, keysHeld, swingLegs, PACE, YARD, GRAVITY, TURNING } from "./move.js"; import { plan, DIRS } from "./architect.js"; import { build } from "./build.js";
// First tuning pass. Distances are in metres, times in seconds.
const HEALTH = Object.freeze({
  max:100, tick:1, burn:12, slow:.6, free:12, perMetre:1.9,
  delay:5, regen:2, respawn:1.5, voidZ:-20
});
const pageURL=new URL(location.href), Q=pageURL.searchParams, $=id=>document.getElementById(id), canvas=$("c");
if(Q.has("clean"))document.body.classList.add("clean");
function visitSeed(previous=0) {
  // Choose uniformly from the remaining seeds, even at the ends of the range.
  const exclude=Number.isInteger(previous) && previous>=1 && previous<=99999;
  const n=1+Math.floor(Math.random()*(exclude ? 99998 : 99999));
  return exclude && n>=previous ? n+1 : n;
}
const requestedPlace=Q.get("place");
async function placeBuilder(name) {
  const { PLACES } = await import("./early/plans.js");
  if (!Object.hasOwn(PLACES, name)) {
    console.warn("Unknown place. Using the normal dungeon selection.", name);
    return null;
  }
  if(!Q.get("seed")){
    Q.set("seed",visitSeed());
    history.replaceState(history.state,"",pageURL);
  }
  return import("./early/build.js");
}
const EARLY=requestedPlace ? await placeBuilder(requestedPlace) : null;
const engine = new Engine(canvas, false, { stencil: true, powerPreference: "high-performance" }); engine.setHardwareScalingLevel(Math.max(1/(window.devicePixelRatio || 1), .5)); const gl = engine._gl;
const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 1); scene.skipPointerMovePicking = true; scene.detachControl(); scene.autoClear = true;
const cam = new FreeCamera("cam", new Vector3(0, 2, 8), scene); cam.minZ = .08; cam.maxZ = 200; cam.inputs.clear(); cam.fov = .943;
const B = (x, y, z) => new Vector3(x, z, -y), saved = k => { try { return localStorage.getItem("thornwick-" + k); } catch { return null; } };
const sheets = EARLY ? {} : await stoneSheets(engine, Q.get("sheets"));
const tex = (f, mip = true) => { const t = new Texture("/" + (sheets[f] ?? f).replace(/^(quarry|carved|early\/\w+?)(_n)?\.png$/, "$1$2.webp"), scene, { noMipmap: !mip, invertY: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE }); t.anisotropicFilteringLevel = 8; return t; }, cache = {}, T = (f, ...a) => cache[f] ??= tex(f, ...a), made = {};
// Two shadow cubes. The belt takes the second one on uninhabited floors.
const R32 = { generateMipMaps: false, generateDepthBuffer: true, type: Constants.TEXTURETYPE_FLOAT, format: Constants.TEXTUREFORMAT_RED, samplingMode: Texture.NEAREST_SAMPLINGMODE };
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 0, 1), prop = new Vector3(0, -1, 0), HALF = 16, dot = Vector3.Dot, I4 = Matrix.Identity(), orgA = new Vector3(0, 2, 0), orgB = new Vector3(0, 2, 0);
const restore = () => { scene.setTransformMatrix(cam.getViewMatrix(), cam.getProjectionMatrix()); scene.resetCachedMaterial(); };
const depths = []; function depthMats(org, ortho, kind) { const make = (alpha, map) => { const m = new ShaderMaterial("depth", scene, { vertex: "depth", fragment: "depth" }, { attributes: ["position", "uv"], uniforms: ["world", "viewProjection", "org", "dir", "ortho", "time"], samplers: ["tAlb"], defines: [...(alpha ? ["#define ALPHA " + alpha] : []), ...(kind ? ["#define " + kind] : [])] }); depths.push(m); m.backFaceCulling = false; m.setVector3("dir", prop); m.setFloat("ortho", ortho ? 1 : 0); m.setVector3("org", org); if (map) m.setTexture("tAlb", map); return m; }; const d = {}; return mesh => { const c = mesh.metadata?.cut, k = c ? c.file : ""; return d[k] ??= make(c?.at, c && T(c.file)); }; }
function shadowMap(name, size, cube, org, n = .03, half = HALF, deep = 40) { const t = new RenderTargetTexture(name, size, scene, { ...R32, isCube: cube }); t.clearColor = new Color4(1e4, 0, 0, 1); t.renderList = []; const mats = depthMats(org, !cube), leafy = depthMats(org, !cube, "PLANT"), carved = depthMats(org, !cube, "CARVED");
  const F = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]].map(f => f.map(a => new Vector3(...a))), f = 60, A = (f + n)/(f - n), Bz = -2*f*n/(f - n), m = new Matrix();
  t.onBeforeRenderObservable.add(i => { if (cube) { const [r, u, w] = F[i], o = org; Matrix.FromValuesToRef(r.x, u.x, w.x*A, w.x, r.y, u.y, w.y*A, w.y, r.z, u.z, w.z*A, w.z, -dot(r, o), -dot(u, o), -dot(w, o)*A + Bz, -dot(w, o), m); } else { const h = 1/half, z = 1/deep; Matrix.FromValuesToRef(X.x*h, Y.x*h, prop.x*z, 0, X.y*h, Y.y*h, prop.y*z, 0, X.z*h, Y.z*h, prop.z*z, 0, -dot(X, org)*h, -dot(Y, org)*h, -dot(prop, org)*z, 1, m); } scene.setTransformMatrix(m, I4); scene.resetCachedMaterial(); });
  t.onAfterUnbindObservable.add(restore);
  let fixed = 0, room = -1;
  return {
    t, add(...ms) {
      for (const q of ms) {
        t.renderList.push(q);
        t.setMaterialForRendering(q, (q.metadata?.carved ? carved : q.metadata?.plant ? leafy : mats)(q));
      }
      fixed = t.renderList.length;
    },
    // A carried lamp sees both sides of a door before the wearer crosses it.
    // Cull by the light sphere, independently of the direction of the camera.
    around(radius) {
      let n=fixed;
      for(const {mesh} of kit.stonework.batches){
        if(!mesh.isEnabled())continue;
        const {minimumWorld:a,maximumWorld:b}=mesh.getBoundingInfo().boundingBox;
        const x=Math.max(0,a.x-org.x,org.x-b.x),z=Math.max(0,a.z-org.z,org.z-b.z);
        if(x*x+z*z>radius*radius)continue;
        if(t.renderList[n]!==mesh){
          t.renderList[n]=mesh;
          t.setMaterialForRendering(mesh,mats(mesh));
        }
        n++;
      }
      t.renderList.length=n;
    },
    // Only the laid masonry in the lamp's own room needs to cast.
    near(r) {
      if (r === room) return;
      room = r;
      t.renderList.length = fixed;
      for (const q of kit.stonework.rooms.get(r) ?? []) {
        t.renderList.push(q);
        t.setMaterialForRendering(q, mats(q));
      }
    }
  }; }

// ---------------- surfaces ----------------
const all = [], U = [...airUniforms, "world", "viewProjection", "eye", "fog", "sig", "grid", "shade4", "shNo", "shK", "amb0", "amb1", "time", "solid", "emit", "who", "ember", "emberY","heelL","toeL","heelR","toeR"], TX = ["tAlb", "tNor", "tLan", "tPly", "tLights", "tCells", "tDistrict", "tVis", "tShade", "tBones", "tSwell", "tGear", "tGearN", "tMoss"];
function mat(name, defs, set = {}) {
  if (EARLY) defs = [...defs, "EARLY_GROUND"];
  if (poolDefine) defs = [...defs, poolDefine];
  const m = new ShaderMaterial(name, scene, { vertex: "world", fragment: "world" }, { attributes: ["position", "normal", "uv", ...(defs.includes("TONE") ? ["tone", defs.includes("LAID") ? "cellHome" : "stoneTint"] : []),
    ...(defs.includes("UV2") ? ["uv2"] : []), "matricesIndices", "matricesWeights", "carryl", "carryr", "carryw"], uniforms: worldUniforms, samplers: defs.includes("TEMPER") ? [...TX,"tForge"] : TX, defines: defs.map(d => "#define " + d) }); m.backFaceCulling = false;
  // Shield the iron and coals from the translucent halo. Nearer opaque
  // objects clear the stencil where they occlude the iron.
  m.stencil.enabled = true;
  m.stencil.funcRef = defs.includes("BRAZIER_IRON") || defs.includes("FIREWOOD") ? 1 : 0;
  for (const [k, q] of Object.entries(set)) typeof q === "number" ? m.setFloat(k, q) : q instanceof Vector3 ? m.setVector3(k, q) : m.setTexture(k, q); all.push(m); return m; }
const DEPTH = Math.max(1, Math.min(14, +(Q.get("depth") ?? 10))), SEED = Math.max(1, Math.floor(+(Q.get("seed") ?? 5)));
const requestedPlan = Q.get("plan");
const useStronghold = requestedPlan === "new" || (DEPTH >= 8 && requestedPlan !== "old");
const t0 = performance.now();
const PLAN = EARLY ? EARLY.early(requestedPlace, SEED)
  : Q.has("show") ? (await import("./gallery.js")).gallery(Q.get("show").split(","), Q.has("vault"))
  : useStronghold ? (await import("./stronghold.js")).plan(SEED, DEPTH)
  : plan(SEED, DEPTH, Q.get("nave") !== "0");
// An uninhabited floor uses the same pool in every passage and chamber.
// Only a mixed floor needs per-room bounds or a fade at the doorway.
const darkFloor = !!PLAN.D?.dark;
const shLan = shadowMap("lantern", 512, true, orgA, .10);
const shPly = shadowMap("player", 512, true, orgB, darkFloor ? .055 : .10);
const GLOOM = Object.freeze({rest: darkFloor ? .0008 : .00045, inner: 4, outer: darkFloor ? 20 : 9});
const darkHalls = PLAN.early && !darkFloor ? PLAN.rooms.filter(q=>q.place?.gloom).flatMap(({place:p})=>
  [p.x,-p.y,p.hx,p.hy]) : [];
const poolDefine = darkFloor ? "GLOOM_FLOOR" : darkHalls.length ? "GLOOM_HALLS "+darkHalls.length/4 : null;
const worldUniforms = darkFloor ? [...U,"gloomPool","hipLight"] : darkHalls.length ? [...U,"gloomPool","gloomRooms"] : U;
const t1 = performance.now(), kit = await (EARLY?.build ?? build)({ scene, Mesh, VertexData, RawTexture, RawTexture2DArray, ShaderMaterial, Texture, Constants, Vector3, mat, T, gl, plan: PLAN }), who = new Vector3(); kit.took = [t1 - t0, performance.now() - t1].map(Math.round);
// Broken vaults are open for the light. The lens still belongs
// below the rim so that the shaft cannot mask the room during a turn.
if(PLAN.early)for(const room of PLAN.H.rooms)for(const hole of room.holes??[]){
  const {x,y,r,edge}=hole, half=1.35*r+.15;
  place(obb(x,y,0,half,half,room.z+room.h+4,room.z),{
    eye:true,
    stone:(u,v,z)=>Math.hypot(u,v)<edge(Math.atan2(v,u))+.15 && z>PLAN.H.roof(x+u,y+v)-.15
  });
}
const dress = m => {
  if(darkHalls.length)m.setArray4("gloomRooms",darkHalls);
  if(poolDefine)m.setVector3("gloomPool",new Vector3(GLOOM.rest,GLOOM.inner,GLOOM.outer));
  if(belt)m.setVector4("hipLight",belt.light);
  kit.air.dress(m); m.setTexture("tLan", shLan.t); m.setTexture("tPly", shPly.t); m.setTexture("tLights", kit.tLights); m.setTexture("tCells", kit.tCells); m.setTexture("tDistrict",kit.tDistrict); m.setTexture("tVis", kit.tVis); m.setTexture("tShade", kit.tShade); m.setVector4("grid", kit.grid); m.setVector4("shade4", kit.shade4); m.setVector3("fog", FOG); m.setFloat("sig", SIG); m.setVector3("amb0", AMB0); m.setVector3("amb1", AMB1); m.setVector3("who", who); m.setFloat("time", 0); m.setVector4("ember", { x: .30, y: .060, z: .012, w: 0 }); m.setFloat("emberY", 0); };
const FOG = new Vector3(.0042, .0062, .0088), SIG = .022, AMB0 = new Vector3(.112, .140, .168), AMB1 = new Vector3(.046, .056, .070);
// Only the figure, fog and finishing grade travel with the viewer.
let blue = 0, lastDistrict;
function enterRoom(id,dt,cut) {
  const d = kit.district.colours[id];
  if (!d) return;
  const alpha = !lastDistrict || cut ? 1 : 1 - Math.exp(-dt*4.5);
  lastDistrict = d;
  AMB0.x += (d.value[0]-AMB0.x)*alpha;
  AMB0.y += (d.value[1]-AMB0.y)*alpha;
  AMB0.z += (d.value[2]-AMB0.z)*alpha;
  AMB0.scaleToRef(.41, AMB1);
  AMB0.scaleToRef(.055, FOG);
  blue += (d.blue-blue)*alpha;
}
// ---------------- people ----------------
const HAIRCUT = .42, dmats = {}, skinDepth = (org, ortho, map, bones, swell, carry) => { const q = new ShaderMaterial("depthS", scene, { vertex: "depth", fragment: "depth" }, { attributes: ["position", "uv", "matricesIndices", "matricesWeights", "carryl", "carryr", "carryw"], uniforms: ["world", "viewProjection", "org", "dir", "ortho"], samplers: ["tAlb", "tBones", "tSwell"], defines: ["#define SKINNED", ...(swell ? ["#define BODY"] : []), ...(carry ? ["#define CARRY"] : []), ...(map ? ["#define ALPHA " + HAIRCUT] : [])] }); q.backFaceCulling = false; q.setVector3("dir", prop); q.setFloat("ortho", ortho ? 1 : 0); q.setVector3("org", org); q.setTexture("tBones", bones); if (map) q.setTexture("tAlb", map); if (swell) q.setTexture("tSwell", swell); return q; };
const FAM = { hem: 0, cuff: 1, top: 2 }, charMat = (s, part, bones, extra) => made["c" + s + part] ??= (() => { const f = { skin: `c_skin_${s}.png`, eye: `c_eye_${s}.png`, hair: `c_hair_${s}.png`, sword: "c_sword.png", great: "c_sword.png" }[part], d = ["SKINNED", "FROMGROUND"], set = { tBones: bones }; if (part === "lash") return mat("lash", [...d, "SOLID"], { ...set, solid: new Vector3(.018, .012, .010) }); if (FAM[part] !== undefined) { const [a, b] = extra.stacks[s][part]; d.push("CLOTH", "ADDED " + FAM[part]); if (part === "hem") d.push("CARRY"); return mat("c_" + part, d, { ...set, tGear: a, tGearN: b }); } set.tAlb = T(f); d.push("TEX"); if (part === "skin") { d.push("BODY"); set.tSwell = extra.sw; [set.tGear, set.tGearN] = extra.stacks[s].body; } if (part === "skin" && Q.has("holes")) d.push("HOLES"); if (part === "skin") { d.push(`NORMALMAP ${s === "m" ? ".45" : ".18"}`, "SHINE 14.", "SHINEK .010"); set.tNor = T(`c_nor_${s}.png`); } if (part === "eye") d.push("SHINE 90.", "SHINEK .10"); if (part === "sword" || part === "great") d.push("SHINE 30.", "SHINEK .035"); if (part === "hair") d.push("ALPHA " + HAIRCUT, "ASIZE vec2(2048.,2048.)", "SHINE 22.", "SHINEK .012"); return mat("c_" + part, d, set); })();
const orgs = { lan: [orgA, false, shLan], ply: [orgB, false, shPly] };
const crowd = await folk(scene, { mat: charMat, depth: (L, s, p, bones, extra) => dmats[L + (p === "hair" ? s : p === "skin" ? "body" : p === "hem" ? p : "")] ??= skinDepth(orgs[L][0], orgs[L][1], p === "hair" ? T(`c_hair_${s}.png`) : null, bones, p === "skin" ? extra.sw : null, p === "hem"), lists: Object.fromEntries(Object.entries(orgs).map(([L, o]) => [L, (q, dm) => { o[2].t.renderList.push(q); o[2].t.setMaterialForRendering(q, dm); }])) });
// The enemies of the early floors: mobs.js draws them, early/dens.js says where they live, early/life.js what they do. ?mobs=no leaves them out, ?chase=7 is how fast they run after somebody.
const zoo = !PLAN.early || !PLAN.D.floor || Q.get("mobs") === "no" ? null : await (await import("./mobs.js")).mobs(scene, { mat, T, ground: floorAt, depth: (L, bones) => dmats["mob" + L] ??= skinDepth(orgs[L][0], orgs[L][1], null, bones), lists: Object.fromEntries(Object.entries(orgs).map(([L, o]) => [L, (q, dm) => { o[2].t.renderList.push(q); o[2].t.setMaterialForRendering(q, dm); }])) });
const charMeshes = scene.meshes.filter(q => q.name.startsWith("c_") && q.metadata?.char); for (const q of charMeshes) if (q._hair) { q.onBeforeRenderObservable.add(() => gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)); q.onAfterRenderObservable.add(() => gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)); }
const START = { chest: 1, legs: 2, waist: 3, feet: 4, wrists: 0, hands: 0 }, NAKED = { chest: 0, legs: 0, waist: 0, feet: 0, wrists: 0, hands: 0 };
const worn = () => { try { return JSON.parse(localStorage.getItem("thornwick-gear")) ?? START; } catch { return START; } }, asked = Q.get("wear")?.split(",").map(Number); // ?wear=5,2,7 puts these looks on
const outfit = nums => ({ ...NAKED, ...Object.fromEntries(crowd.looks.filter(l => nums.includes(l.look)).map(l => [l.slot, l.look])) });
const me = crowd.add(Q.get("sex") ?? saved("sex") ?? "f"); me.wear(asked ? outfit(asked) : worn());
{ // a stand-in for trying the two-handed moves: my trial sword stretched. The real weapons are made elsewhere
  const g = crowd.kinds.m.geo[0].sword, h = crowd.kinds.m.held, pos = [], nor = [], axes = [h.along, h.side, h.flat]; for (let i = 0; i < g.pos.length; i += 3) { const p = axes.map(a => a.reduce((t, v, j) => t + v*(g.pos[i + j] - h.at[j]), 0)), n = axes.map(a => a.reduce((t, v, j) => t + v*g.nor[i + j], 0)); p[0] = p[0] > .064 ? .064 + (p[0] - .064)*1.42 : p[0] < -.015 ? -.015 + (p[0] + .015)*2.9 + .0 : p[0]; p[1] *= 1.32; p[2] *= 1.12; pos.push(...p); nor.push(...n); } crowd.prop("great", { pos, nor, uv: g.uv, idx: g.idx }); }
const mixed = i => { const d = (k, n) => Math.floor(Math.abs(Math.sin(i*12.9898 + k*78.233)*43758.5453) % 1*n), of = (slot, k, none) => { const L = crowd.looks.filter(l => l.slot === slot), q = d(k, L.length + none); return L[q]?.look ?? 0; }; return { chest: of("chest", 1, .4), legs: of("legs", 2, 0), waist: of("waist", 3, .5), feet: of("feet", 4, .3), wrists: of("wrists", 5, 1), hands: of("hands", 6, 1) }; };
const foes = []; function populate(n) { while (foes.length < n) { const i = foes.length, a = i*2.4, r = 2.2 + i*.5; foes.push({ p: crowd.add(i % 2 ? "m" : "f").wear(mixed(i)), x: Math.cos(a)*r, y: 12 + Math.sin(a)*r, i }); } foes.length = n; crowd.trim(n + 1); }
const belt = darkFloor ? makeBeltLantern({scene,Mesh,VertexData,ShaderMaterial,Constants,Vector3,org:orgB,rigs:crowd.kinds}) : null;
function bootContacts() {
  const rig = crowd.kinds[me.sex];
  for (const material of all) {
    if (!material.options.defines.some(k=>k==='#define TONE'||k==='#define BOOT_CONTACT'))continue;
    material.setTexture('tBones', crowd.bones);
    for (const side of ['l','r']) for (const [label, joint] of [['heel','foot'], ['toe','ball']]) {
      const j = rig.I[joint + '_' + side], [x,,z] = rig.H[j];
      material.setVector4(label + side.toUpperCase(), {x, y:0, z, w:j*3});
    }
  }
}
bootContacts();
all.forEach(dress); shLan.add(...kit.casts); shPly.add(...kit.casts); scene.customRenderTargets.push(shLan.t, shPly.t);
const eye = new Vector3(), setEye = e => { for (const m of all) m.setVector3("eye", e); for (const layer of kit.fireLayers) layer.setVector3("eye", e); };
// ---------------- picture finish ----------------
const HF = Constants.TEXTURETYPE_HALF_FLOAT, BL = Texture.BILINEAR_SAMPLINGMODE, pp = (n, frag, un, sm, ratio) => new PostProcess(n, frag, un, sm, ratio, cam, BL, engine, false, null, HF);
// The default is full multisampling. &aa=fxaa trims the cost of the
// floating-point target on an integrated chip without lowering resolution.
const lightAA = Q.get("aa") === "fxaa";
const p1 = pp("bright", "bright", ["px"], [], 1); p1.samples = lightAA ? 1 : Math.min(4, engine.getCaps().maxMSAASamples); p1.onApply = e => e.setFloat2("px", 1/engine.getRenderWidth(), 1/engine.getRenderHeight());
const blur = (ratio, sig) => [0, 1].map(k => { const p = pp("blur", "blur", ["stepv", "sigma"], [], ratio); p.onApply = e => { const w = engine.getRenderWidth()*ratio, h = engine.getRenderHeight()*ratio; e.setFloat2("stepv", k ? 0 : 1/w, k ? 1/h : 0); e.setFloat("sigma", Math.max(.6, w*sig)); }; return p; });
blur(.25, .004); const c1 = pp("copy", "copy", [], [], .25); blur(.125, .014); const c2 = pp("copy", "copy", [], [], .125); blur(.0625, .045); const fin = pp("grade", "grade", ["ex", "glow", "time", "shaft"], ["tScene", "tB1", "tB2"], .0625); let time = 0;
if (lightAA) new FxaaPostProcess("fxaa", 1, cam, BL, engine);
fin.onApply = e => { e.setTextureFromPostProcess("tScene", p1); e.setTextureFromPostProcess("tB1", c1); e.setTextureFromPostProcess("tB2", c2); e.setFloat("ex", 2.15); e.setFloat("shaft",blue); e.setFloat("glow", .085); e.setFloat("time", Math.floor(time*30) % 64); };
// ---------------- moving about ----------------
const S = { hp:HEALTH.max, phase:0, rest:0, dead:0, pace:1, x: kit.start[0], y: kit.start[1], z: kit.start[2], h: kit.start[3], vx: 0, vy: 0, vz: 0, air: false, auto: false, walk: false, off: 0, pitch: .20, dist: 5.6, cur: 5.6, speed: 0, back: false, body: 0, bodyv: 0, want: 0, idle: 9, tap: 9, side: 0, free: true, held: .2, touch: null }; if (Q.has("at")) { const [x, y, h, z] = Q.get("at").split(",").map(Number); Object.assign(S, { x, y, h: (h || 0)*Math.PI/180, z: z ?? S.z }); }
// The cell under an early room is a fallback at zero. Its actual floor
// is an elevated slab or the local sloping passage.
S.z = EARLY ? floorAt(S.x, S.y, PLAN.H.ground(S.x, S.y)) : ground(S.x, S.y, S.z);
const K = new Set(), btn = [false, false]; const typing = e => e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement && e.target.type !== "range";
addEventListener("keydown", e => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; K.add(e.code); if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === "KeyR") S.auto = !S.auto; if (["KeyW", "KeyS", "ArrowUp", "ArrowDown"].includes(e.code)) S.auto = false; if (e.code === "KeyC") swap(); if (e.code === "KeyO") { me.wear(Object.values(me.gear).some(Boolean) ? NAKED : START); rack(); } if (e.code === "KeyF" && me.act !== "fall") me.ready(!me.fight); if (e.code === "Digit1" && me.act !== "fall" && !S.air) { if (!me.fight) { me.ready(true); } if (me.armed) { me.play(me.style === "two" ? "slash2" : S.back2 ? "slashb" : "slash"); S.back2 = !S.back2; } else { me.play(S.left ? "jab" : "cross"); S.left = !S.left; } } if (e.code === "Digit4" && me.act !== "fall") me.arm(!(me.armed && me.style === "one")); if ((e.code === "Digit7" || e.code === "Digit8") && me.act !== "fall" && !S.air) { me.ready(true); me.play(e.code === "Digit7" ? "dodge" : "parry"); } if (e.code === "Digit6" && me.act !== "fall" && !S.air) { if (!me.armed || me.style !== "one") me.arm(true); me.ready(true); me.play("stab"); } if (e.code === "Digit5" && me.act !== "fall") { if (me.armed && me.style === "two") me.arm(false); else me.arm(true, "great", "two"); } if (e.code === "Digit2" && me.act !== "fall" && !S.air) { me.ready(true); me.play("hurt"); } if (e.code === "Digit3" && !S.air) { if (me.act === "fall") { me.ready(false); me.play(null); } else me.play("fall"); } if (e.code === "KeyZ") S.walk = !S.walk; if (e.code === "KeyH") document.body.classList.toggle("clean"); });
addEventListener("keyup", e => K.delete(e.code)); addEventListener("blur", () => { K.clear(); btn[0] = btn[1] = false; }); canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("mousedown", e => { document.activeElement?.blur?.(); canvas.focus(); if (e.button === 1) return; const r = e.button === 2; btn[r ? 1 : 0] = true; if (r) { S.h += S.off; S.off = 0; } if (btn[0] && btn[1]) S.auto = false; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} });
addEventListener("mouseup", e => { if (e.button === 1) return; btn[e.button === 2 ? 1 : 0] = false; if (!btn[0] && !btn[1] && document.pointerLockElement) document.exitPointerLock(); });
addEventListener("mousemove", e => { if (!btn[0] && !btn[1]) return; const dx = Math.max(-120, Math.min(120, e.movementX))*.0042, dy = Math.max(-120, Math.min(120, e.movementY))*.0036; if (btn[1]) S.h += dx; else S.off += dx; S.pitch = Math.max(-.55, Math.min(1.35, S.pitch + dy)); });
canvas.addEventListener("wheel", e => { e.preventDefault(); S.dist = Math.max(0, Math.min(14, S.dist*(e.deltaY > 0 ? 1.14 : .877) + (e.deltaY > 0 ? .25 : -.25))); }, { passive: false });
// Speeds, jump and the rules of the air are the approved ones of all pages (move.js). What carries, stops and holds you is the dungeon's own.
const JUMP=7.9555*YARD, LATE=.1;
const lowVaults=SOLIDS.some(s=>s.overhead);
function checkRoof(p,x,y,part){
  if(!lowVaults)return;
  // The head can already be above the edge of a low arch. Include
  // the torso for lateral motion, and just the head on the way up.
  if((x!==p.x || y!==p.y) && headBlocked(p.x,p.y,p.z,true) && !headBlocked(x,y,p.z,true)){
    p.x=x; p.y=y;
  }
  if(p.vz>0 && headBlocked(p.x,p.y,p.z+p.vz*part) && !headBlocked(p.x,p.y,p.z))p.vz=0;
}
// Predict the landing pose with the same lip and wall rules as the
// actual flight. The prediction uses a temporary body from move.js.
const FLIGHT={
  push(p,z,r,x,y){
    p.air=true;
    p.peak??=p.vz>0 ? z+p.vz*p.vz/(2*GRAVITY) : S.peak??z;
    this.peak=p.vz>0 ? z : p.peak;
    this.x=x; this.y=y;
    slide(p,z,r,x,y,1/90);
    checkRoof(p,x,y,1/90);
  },
  floorAt(x,y,z){return floorAt(x,y,z,true,this.x,this.y,this.peak)}
};
// Whoever ran freely until just now takes the whole speed into a jump. For
// everybody else: where would running really get you from here? What a wall
// holds back goes into the jump only at walking speed.
function takeoff() {
  if(S.held>LATE || (!S.vx && !S.vy))return;
  const G={...S}, n=12, part=.004;
  for(let i=0;i<n;i++){
    const x=G.x, y=G.y, support=stepSupport(x,y,G.z);
    G.x+=S.vx*part;
    G.y+=S.vy*part;
    slide(G,support,.28,x,y,part);
    const z=followNave(G.x,G.y,G.z,x,y,lowVaults);
    G.z=z!==G.z ? z : G.z+(floorAt(G.x,G.y,support)-G.z)*(1-Math.exp(-part*25));
  }
  const bx=S.vx-(G.x-S.x)/(n*part), by=S.vy-(G.y-S.y)/(n*part), b=Math.hypot(bx,by);
  if(b>PACE.walk){S.vx-=bx*(1-PACE.walk/b); S.vy-=by*(1-PACE.walk/b)}
}
function move(dt) {
  S.drop=0;
  if(!S.air)S.peak=S.z;
  const k = (...c) => c.some(q => K.has(q)), left = k("ArrowLeft"), right = k("ArrowRight"); let f = (k("KeyW", "ArrowUp") || S.auto || (btn[0] && btn[1]) ? 1 : 0) - (k("KeyS", "ArrowDown") ? 1 : 0), s = (k("KeyD") ? 1 : 0) - (k("KeyA") ? 1 : 0); if (btn[1]) s += (right ? 1 : 0) - (left ? 1 : 0); else S.h += ((right ? 1 : 0) - (left ? 1 : 0))*Math.PI*dt*(f || s || S.air ? TURNING : 1); s = Math.max(-1, Math.min(1, s));
  if (me.act === "fall" || (me.act === "rise" && me.at < 1.3)) { f = s = 0; S.auto = false; K.delete("Space"); }
  const len=Math.hypot(f,s), sn=Math.sin(S.h), cs=Math.cos(S.h);
  const ux=len ? (sn*f+cs*s)/len : 0, uy=len ? (cs*f-sn*s)/len : 0;
  const speed=!len ? 0 : S.walk ? PACE.walk : f<0 ? PACE.back : PACE.run;
  const facing=!s ? 0 : f>0 ? s*Math.PI/4 : f<0 ? -s*Math.PI/4 : s*Math.PI/2;
  S.idle=len ? 0 : S.idle+dt;
  S.tap=s && s!==S.side ? 0 : S.tap+dt;
  if(s)S.side=s;
  // No key for a moment between two quick taps: the body waits for the next.
  const between=S.idle && S.idle<.1 && S.tap<.5;
  if((!S.air || (S.free && len)) && !between)S.want=facing;
  swingLegs(S,dt);
  const onFoot=()=>{const sp=speed*(S.pace??1); S.vx=ux*sp; S.vy=uy*sp; S.back=f<0; S.free=!len};
  if(!S.air)onFoot();
  else if(len && S.free){
    // After a jump on the spot one push at walking speed, only one.
    // Whoever jumped while moving keeps that, whatever the keys say.
    const v=PACE.walk*(S.pace??1);
    S.vx=ux*v; S.vy=uy*v; S.back=f<0; S.free=false;
  }
  // A flight goes in steps of 4 ms, however many pictures there are: a jump
  // reaches as far and as high at 30 as at 240 pictures a second.
  const jump=K.has("Space"), flew=S.air || jump, ox=S.x, oy=S.y;
  const n=Math.max(1, Math.ceil(Math.hypot(S.vx,S.vy)*dt/.12), flew ? Math.ceil(dt/.004-1e-6) : 0);
  let support=S.z;
  const part=dt/n;
  for (let i = 0; i < n; i++) {
    // Also straight after touching down, with the key still held.
    if(!S.air && jump){S.z=stepSupport(S.x,S.y,S.z); takeoff(); S.vz=JUMP; S.air=true}
    const x=S.x,y=S.y;
    support=S.air ? S.z : stepSupport(x,y,S.z);
    S.x+=S.vx*part;
    S.y+=S.vy*part;
    slide(S,support,.28,x,y,part);
    if(S.air){
      checkRoof(S,x,y,part);
      // Check the fall at each horizontal substep. A thin rail can lie
      // between the feet at impact and their position at frame end.
      const fl=floorAt(S.x,S.y,S.z,true,x,y,S.peak);
      // Include the apex even when it lies between two simulation steps.
      const rise=Math.max(0,Math.min(part,S.vz/GRAVITY));
      S.peak=Math.max(S.peak??S.z,S.z+rise*(S.vz-GRAVITY/2*rise));
      S.z+=S.vz*part-GRAVITY/2*part*part;
      S.vz-=GRAVITY*part;
      if(S.z<=fl && S.vz<=0){
        S.drop=Math.max(0,S.peak-fl);
        S.peak=support=S.z=fl;
        S.air=false;
        S.vz=0;
        // A held jump can take off again in this very frame. Use the
        // surface found by floorAt at touchdown for the next launch.
        S.pace=HOT.hot?HEALTH.slow:1;
        S.touch={ago:(n-1-i)*part};
        // Check a sealed impact before held Space can start a new jump.
        // At the landing height there may now be room to get out.
        if(S.sealed){slide(S,fl,.28,S.x,S.y,part);break}
        onFoot();
        if(!between)S.want=facing;
      }
    }else{
      const z=followNave(S.x,S.y,S.z,x,y,lowVaults);
      if(z!==S.z) support=S.z=z;
    }
  }
  if(!S.air){
    let fl=floorAt(S.x,S.y,support);
    // Between a barrel and a taller crate a grounded step can leave
    // the rim, then the stricter airborne clearance puts the feet
    // straight back. Resolve this once, before starting a false fall.
    if(lowVaults && S.z-fl>.35){
      const q={x:S.x,y:S.y,air:true,peak:S.z,vz:0};
      if(!push(q,S.z,.28,true) && Math.hypot(q.x-S.x,q.y-S.y)<.28 &&
         Math.abs(floorAt(q.x,q.y,S.z,true)-S.z)<.02){
        S.x=q.x; S.y=q.y; fl=floorAt(q.x,q.y,S.z);
      }
    }
    if(S.z-fl>.35){S.peak=S.z; S.air=true; S.vz=0}
    else {
      S.z+=(fl-S.z)*(1-Math.exp(-dt*25));
      if(!S.escape&&!S.sealed&&!HOT.hot)S.lastDry=[S.x,S.y,fl];
    }
  }
  const way=Math.hypot(S.x-ox,S.y-oy);
  S.speed=dt ? way/dt : 0;
  if(!flew && !S.air)S.held=!len ? 2*LATE : way<.05*speed*(S.pace??1)*dt ? Math.max(0,S.held-dt) : Math.min(2*LATE,S.held+dt);
  if ((len || left || right) && !btn[0]) { S.off = Math.atan2(Math.sin(S.off), Math.cos(S.off)); S.off *= Math.exp(-dt*3.2); } }
// ---------------- the dungeon answers: gates, the key, embers, names of the parts ----------------
const floorLevels=PLAN.D?.floor && PLAN.D.levels ? "Levels "+PLAN.D.levels.join("–") : "";
const measureTitle=floorLevels ? document.createElement("canvas").getContext("2d") : null;
function floorTitle(element,width){
  const name=PLAN.D.name,full=name+" · "+floorLevels;
  const style=getComputedStyle(element);
  measureTitle.font=style.fontSize+" "+style.fontFamily;
  const title=measureTitle.measureText(full).width+2<=width ? full : name;
  const start=name.lastIndexOf("floor ");
  if(start<0){element.textContent=title;return}
  // Preserve the text for copying, but keep the floor and its number together.
  const floor=document.createElement("span");
  floor.style.whiteSpace="nowrap";
  floor.textContent=title.slice(start);
  element.replaceChildren(title.slice(0,start),floor);
}
function fitZone(){
  const el=$("say");
  if(floorLevels && el.classList.contains("zone")){
    const width=innerWidth<=540 ? innerWidth*.95 : innerWidth<=950 ? innerWidth-320 : innerWidth-2*($("dun").offsetWidth+26);
    floorTitle(el,width);
  }
}
const say = (t, more = "") => { const e = $("say"); if (e.textContent === t && e.classList.contains("on")) return; e.textContent = t; e.className = "on " + more; if(more==="zone")fitZone(); clearTimeout(say.t); say.t = setTimeout(() => { e.className = more; }, more ? 3600 : 2600); }; let zone = null;
// Lava uses one clock for the entire dungeon. Crossing a threshold, jumping
// or respawning never restarts it. Split movement at the exact tick, even
// when the display is running below 20 frames per second.
const crossings = new Set();
for (const d of PLAN.doors) {
  if (d.fall || d.kind==="look" || d.kind==="bars") continue;
  const [dx,dy]=DIRS[d.d];
  for(const sign of [1,-1]){
    const i=d.i+(sign<0?dx:0), j=d.j+(sign<0?dy:0);
    crossings.add([i,j,d.k,sign*dx,sign*dy].join(","));
  }
}
function rememberDoor(x,y) {
  if (PLAN.early) {
    // The early map draws synthetic portals on a six-metre grid.
    // Save at the first clear position inside a room, at its own height.
    if(S.air)return;
    const H=PLAN.H, q=H.who(S.x,S.y);
    if(!q.room || S.safeRoom===q.no || q.s(S.x,S.y)<.45 || Math.abs(S.z-q.z)>.05)return;
    const p={x:S.x,y:S.y};
    push(p,q.z,.36);
    if(Math.hypot(p.x-S.x,p.y-S.y)<.001 && Math.abs(floorAt(p.x,p.y,q.z)-q.z)<.05){
      S.safeRoom=q.no;
      S.safe=[p.x,p.y,q.z,S.h];
    }
    return;
  }
  const i=Math.round(x/6),j=Math.round(y/6),dx=Math.round(S.x/6)-i,dy=Math.round(S.y/6)-j;
  if(!dx&&!dy)return;
  const k=Math.round(S.z/6),z=k*6;
  if(S.z<z-.1 || S.z>z+1.6 || !crossings.has([i,j,k,dx,dy].join(",")))return;
  // Save just inside the actual doorway. A window, a fall through the
  // shaft or a stone above an arch must never advance the checkpoint.
  const X=(i+.5*dx)*6,Y=(j+.5*dy)*6;
  const side=(S.y-Y)*dx-(S.x-X)*dy;
  for(const u of [1.15,.85,1.8]) for(const v of [side,0]){
    const x=X+u*dx-v*dy,y=Y+u*dy+v*dx,p={x,y};
    push(p,z,.36);
    if(Math.hypot(p.x-x,p.y-y)>.001)continue;
    if(![[0,0],[.36,0],[-.36,0],[0,.36],[0,-.36]].every(([a,b])=>
        Math.abs(floorAt(x+a,y+b,z)-z)<.05 && !HOT.hot))continue;
    S.safe=[x,y,z,Math.atan2(dx,dy)];
    return;
  }
}
const meter=$("health");
meter.setAttribute("aria-valuemax",HEALTH.max);
function showHealth(){
  const value=S.hp>=HEALTH.max ? HEALTH.max : Math.min(HEALTH.max-1,Math.ceil(S.hp));
  if(value===S.shown)return;
  S.shown=value;
  meter.hidden=value===HEALTH.max;
  meter.setAttribute("aria-valuenow",value);
  meter.style.setProperty("--hp",value/HEALTH.max*100+"%");
  meter.textContent=value+" / "+HEALTH.max;
}
function hurt(points){
  if(points<=0||S.dead)return;
  S.hp=Math.max(0,S.hp-points);
  S.rest=0;
  const red=$("burn");
  red.className="on";
  clearTimeout(hurt.timer);
  hurt.timer=setTimeout(()=>{red.className=""},90);
  if(S.hp===0){
    S.dead=HEALTH.respawn;
    K.clear(); S.speed=0; S.auto=false;
    say("You died");
  }
}
function respawnPlayer(){
  // Returning to a doorway in the same district raises no new title.
  // End the death notice here rather than letting it follow the player.
  if($("say").textContent==="You died"){
    clearTimeout(say.t);
    $("say").className="";
    $("say").textContent="";
  }
  const [x,y,z,h]=S.safe??kit.start;
  Object.assign(S,{x,y,z,h,cz:z,vx:0,vy:0,vz:0,body:0,bodyv:0,off:0,speed:0,
    held:2*LATE,free:true,touch:null,want:0,idle:9,tap:9,side:0,back:false,
    escape:null,sealed:false,lastDry:null,peak:z,drop:0,air:false,auto:false,dead:0,hp:HEALTH.max,rest:0,pace:1});
  K.clear();
  window.__cut=true;
}
// A sealed landing is different from hitting a wall. Only a body
// already inside an obstacle with no local exit can get here. Recheck
// the previous foothold in case a gate has closed since we left it.
function recoverFooting(){
  let [x,y,z]=S.lastDry??S.safe??kit.start;
  const probe={x,y};
  push(probe,z,.28);
  if(Math.hypot(probe.x-x,probe.y-y)>.001 || Math.abs(floorAt(x,y,z)-z)>.02 || HOT.hot){
    [x,y,z]=S.safe??kit.start;
  }
  Object.assign(S,{x,y,z,cz:z,peak:z,vx:0,vy:0,vz:0,speed:0,escape:null,
    sealed:false,lastDry:null,touch:null,auto:false,free:true,pace:1});
  if(typeof window!=="undefined")window.__cut=true;
}
function advance(dt){
  while(dt>1e-9){
    const step=Math.min(dt,.05,HEALTH.tick-S.phase);
    dt-=step;
    S.phase+=step;
    const tick=S.phase>=HEALTH.tick-1e-9;
    if(tick)S.phase=0;
    if(S.dead){
      S.dead-=step;
      if(S.dead<1e-9)respawnPlayer();
      continue;
    }
    const x=S.x,y=S.y;
    if(!S.air){
      floorAt(x,y,S.z);
      S.pace=HOT.hot?HEALTH.slow:1;
    }
    move(step);
    // floorAt reports the surface under the boots, including dry stones
    // above hot ground. Read it before any unrelated collision queries.
    const hot=!S.air&&HOT.hot;
    if(S.z<HEALTH.voidZ){respawnPlayer();continue}
    const fall=Math.round(Math.max(0,S.drop-HEALTH.free)*HEALTH.perMetre);
    const points=fall+(tick&&hot?HEALTH.burn:0);
    if(points)hurt(points);
    else {
      S.rest+=step;
      if(!me.fight && S.hp<HEALTH.max && S.rest>HEALTH.delay){
        S.hp=Math.min(HEALTH.max,S.hp+Math.min(step,S.rest-HEALTH.delay)*HEALTH.regen);
        if(HEALTH.max-S.hp<1e-8)S.hp=HEALTH.max;
      }
    }
    // Finish the damage tick before any recovery. A normal fall into
    // lava, even at the edge of a wall, never moves the player back.
    if(!S.dead&&!S.air&&S.sealed){recoverFooting();continue}
    if(!S.dead&&!S.escape&&!S.sealed)rememberDoor(x,y);
  }
  showHealth();
}

for (const q of PLAN.rooms) q.part ??= PLAN.parts.find(p => p.theme === q.theme)?.id;
function dungeon(dt) { const room = kit.roomAt(S.x, S.y, S.z + .3), k = kit.key; if (room) { const p = PLAN.parts[room.part]; if (p && p.name !== zone) { zone = p.name; say(zone, "zone"); } }
  if (k) { if (!S.key) { k.e.a += dt*1.1; k.e.z = k.z + Math.sin(time*1.7)*.05; kit.stir("gkey"); if (Math.hypot(k.x - S.x, k.y - S.y, k.z - S.z) < 1.9) { S.key = true; k.e.s = 0; kit.stir("gkey"); if (k.lamp) kit.dim(k.lamp); say("You found the key to the locked gate."); } } }
  for (const G of kit.gates) { if (G.how === "ajar" || G.open >= 1) continue; const near = Math.hypot(G.at[0] - S.x, G.at[1] - S.y) < 2.7 && Math.abs(G.z - S.z) < 1.5; if (!G.go && near) { if (G.how === "lock") { if (S.key) { G.go = true; say("The key turns. The gate is open."); } else say("The gate is locked. The key must be somewhere in here."); } else if (room?.id === G.back) { G.go = true; say("You push the gate open. A shorter way back."); } else say("This gate only opens from the other side."); } if (G.go) kit.swing(G, Math.min(1, G.open + dt*.75)); }
  const hot = room?.kind === "forge" || room?.kind === "casting"; emb.w += ((hot ? .35 : 0) - emb.w)*(1 - Math.exp(-dt*2.2)); const y = (room?.k ?? 0)*6; if (emb.w < .02 || hot) emb.y0 = y; for (const q of all) { q.setVector4("ember", emb); q.setFloat("emberY", emb.y0); } }
const emb = { x: .115, y: .026, z: .007, w: 0, y0: 0 };
const camTo = new Vector3(0, 0, -1);
// High stone can cross the sight line partway along the camera arm.
// Forecast only sustained motion. A click, reversal or cut invalidates
// the previous direction. The real obstruction always wins.
let previousAim, releaseTime=0;
// The two consecutive velocity samples have to agree in direction and scale.
const steadyMotion = (x,y,u,v) => 2*(x*u+y*v) >= Math.max(x*x+y*y,u*u+v*v);
function overheadLimit(free,dt,x,y,z,angle) {
  const pitch=S.pitch, last=previousAim;
  if (window.__cut || S.air || dt<=0 || free<=2 || pitch<=.12 ||
      kit.roomAt(x,y,S.z+.3)?.kind!=="shaft") {
    previousAim=null;
    releaseTime=0;
    return free;
  }
  const aim=previousAim={x,y,angle,pitch,vx:0,vy:0,yaw:0,tilt:0};
  if (!last) return free;
  const vx=aim.vx=(x-last.x)/dt, vy=aim.vy=(y-last.y)/dt;
  const yaw=aim.yaw=(angle-last.angle)/dt, tilt=aim.tilt=(pitch-last.pitch)/dt;
  if (vx*vx+vy*vy>=64 || Math.abs(yaw)>=5 || Math.abs(tilt)>=4 ||
      Math.abs(vx)+Math.abs(vy)+Math.abs(yaw)+Math.abs(tilt)<.01 ||
      !steadyMotion(vx,vy,last.vx,last.vy) || !steadyMotion(yaw,tilt,last.yaw,last.tilt)) return free;

  // Allow 35 cm of early pull-in per 60 Hz frame. Skip the lower part
  // of each ray and any future pose too far away to affect this frame.
  const rate=21, closest=Math.max(0,S.cur-rate*dt);
  if (free<=closest) return free;
  for (let j=1;j<=12;j++) {
    const t=j/60, allowance=t*rate, reach=free+.2-allowance;
    if (reach<=1.78) break;
    const up=Math.min(1.35,pitch+tilt*t), dz=Math.sin(up);
    if (dz*reach<1.78) continue;
    const a=angle+yaw*t, c=Math.cos(up);
    const px=x+vx*t, py=y+vy*t, dx=-Math.sin(a)*c, dy=-Math.cos(a)*c;
    // The projected player must not pass through the wall at a corner.
    if (vx || vy) {
      const step={x:px,y:py};
      push(step,S.z,.28);
      if (Math.abs(step.x-px)+Math.abs(step.y-py)>.001) break;
    }
    for (let d=.3+Math.ceil((1.78/dz-.3)/.12)*.12;d<reach;d+=.12) {
      if (blocked(px+dx*d,py+dy*d,z+dz*d)) {
        free=d-.2+allowance;
        if (free<=closest) return closest;
        break;
      }
    }
  }
  return free;
}
function look(dt) {
  const angle=S.h+S.off, cp=Math.cos(S.pitch), sp=Math.sin(S.pitch);
  const px=S.x, py=S.y, body=S.z;
  const dz=Math.max(-.4,Math.min(.4,body-(S.cz ?? body)));
  S.cl=((S.cl || 0)+(S.air ? 0 : dz*.34))*Math.exp(-dt*9);
  S.cz=body;
  const pz=body-S.cl-Math.min(.31, me.q || 0)*.22+1.62;
  const bx=-Math.sin(angle)*cp, by=-Math.cos(angle)*cp;
  const inside = d => blocked(px+bx*d, py+by*d, pz+sp*d);
  let free = S.dist;
  for (let d=.3;d<free;d+=.12) {
    if (inside(d)) { free=Math.max(0,d-.2); break; }
  }
  const limit=overheadLimit(free,dt,px,py,pz,angle);
  if (limit < S.cur) {
    S.cur=limit;
    releaseTime=limit<free ? 1 : 0;
  } else if (releaseTime && !window.__cut && !S.air) {
    // A turn can stop just shy of contact. Return from a prediction
    // with zero initial speed using the decay (1+t)*exp(-t).
    const t=10*dt;
    S.cur+=(limit-S.cur)*(1-(1+t/releaseTime)*Math.exp(-t));
    releaseTime=releaseTime+t>11 ? 0 : releaseTime+t;
  } else {
    releaseTime=0;
    S.cur+=(limit-S.cur)*(1-Math.exp(-dt*6));
  }
  // The actual eye can lie between samples during a smooth pull-back.
  // Check that exact point, including the last centimetres at full zoom.
  while (S.cur>=.75 && inside(S.cur)) S.cur-=.12;
  const first=S.cur<.75;
  const d=first?0:S.cur;
  let x=px+bx*d,y=py+by*d,z=pz+sp*d;
  // At the apex of a jump the lens can meet the sloped underside
  // of an arch. In a low passage look from below it, then ease back
  // up. A sideways search alone can leave the lens inside the beam.
  if(lowVaults && first && (S.air || S.vaultDip>0)){
    const previous=window.__cut ? 0 : S.vaultDip || 0;
    let dip=0;
    while(dip<.90 && blocked(px,py,pz-dip))dip+=.03;
    if(dip<.90){
      const eased=Math.max(dip,previous-dt*2.8);
      z=pz-(eased>dip && blocked(px,py,pz-eased) ? dip : eased);
    }
    S.vaultDip=pz-z;
  }else S.vaultDip=0;
  // At a projecting jamb the player may face parallel to the stone.
  // Search also across the wall, keeping the view direction unchanged.
  if (first && z===pz && inside(0)) {
    const rightX=Math.cos(angle),rightY=-Math.sin(angle);
    search: for(let i=1;i<=9;i++){
      const t=i*.04;
      for(const sign of [1,-1]){
        if(!inside(sign*t)){x+=bx*sign*t;y+=by*sign*t;z+=sp*sign*t;break search}
      }
      for(const [a,b] of [[rightX,rightY],[1,0],[0,1],[.707,.707],[.707,-.707]]){
        for(const sign of [1,-1]){
          const u=px+a*t*sign,v=py+b*t*sign;
          if(!blocked(u,v,pz)){x=u;y=v;break search}
        }
      }
    }
  }
  me.visible=!first;
  cam.position.copyFrom(B(x,y,z));
  camTo.copyFrom(B(-bx,-by,-sp));
  const target=B(x-bx*4,y-by*4,z-sp*4);
  // Babylon nudges the eye 1 mm when looking exactly east or west.
  // Keep the eye on the tested side of a jamb or a profile boundary.
  if(target.z===cam.position.z)target.z+=1e-8;
  cam.setTarget(target);
}
const CAM = Q.get("cam")?.split(",").map(Number);
const RACK = ["chest", "legs", "waist", "feet", "wrists", "hands"], rack = () => { $("rack").replaceChildren(...RACK.map(slot => { const b = document.createElement("button"), L = [0, ...crowd.looks.filter(l => l.slot === slot).map(l => l.look)], now = me.gear[slot] || 0; b.type = "button"; b.innerHTML = `<i>${slot}</i>${crowd.looks.find(l => l.look === now)?.name ?? "nothing"}`; b.className = now ? "on" : ""; b.addEventListener("click", () => { me.wear(slot, L[(L.indexOf(now) + 1) % L.length]); try { localStorage.setItem("thornwick-gear", JSON.stringify(me.gear)); } catch {} rack(); canvas.focus(); }); return b; })); }; rack();
function swap(s) { me.sex = s || (me.sex === "m" ? "f" : "m"); bootContacts(); me.hairp = null; me.la = null; try { localStorage.setItem("thornwick-sex", me.sex); } catch {} } $("swap").addEventListener("click", () => { swap(); canvas.focus(); }); // ---------------- choosing a dungeon, and the map ----------------
const placeSelect = $("place"), lvl = $("depth");
function goTo(place, depth, seed) {
  const u = new URL(location.href);
  if (place) u.searchParams.set("place", place);
  else u.searchParams.delete("place");
  u.searchParams.set("depth", depth);
  u.searchParams.set("seed", seed);
  for(const param of ["at","cam","show","floor","from"])u.searchParams.delete(param);
  location.href = u;
}
function showDepth() {
  const v=+lvl.value;
  $("depthv").textContent=v+(v<3?", a small vault":v<8?", several floors":v<12?", a city":", a huge city");
}
lvl.value=DEPTH;
placeSelect.value=PLAN.early??"";
$("depth-controls").hidden=!!PLAN.early;
$("current-place").textContent=PLAN.early ? PLAN.D.name : "Depth "+DEPTH;
$("current-seed").textContent="Seed "+SEED;
$("fresh").textContent=PLAN.early ? "New visit" : "New dungeon";
if(floorLevels){
  document.title=PLAN.D.name+" · "+floorLevels;
  const fitPanel=()=>floorTitle($("current-place"),$("num").clientWidth-$("current-seed").offsetWidth-6);
  const fitTitles=()=>{fitPanel();fitZone()};
  fitPanel();
  new ResizeObserver(fitTitles).observe($("num"));
  addEventListener("resize",fitTitles);
}
showDepth();
lvl.addEventListener("input",showDepth);
placeSelect.addEventListener("change",()=>goTo(placeSelect.value,+lvl.value,placeSelect.value ? visitSeed(SEED) : SEED));
$("fresh").addEventListener("click",()=>goTo(placeSelect.value,+lvl.value,visitSeed(SEED)));
const placeMap=PLAN.early ? (await import("./place-map.js")).drawPlaceMap : null;
// Ladder travel reloads the document. Remember this room in the same
// tab for this plan only, whether or not its map was open on entry.
const ladderRoom=PLAN.D?.floor && PLAN.H.rooms.find(q=>q.goal);
const ladderKey=ladderRoom && `thornwick-exit:${PLAN.early}:${SEED}:${PLAN.D.floor}`;
if(ladderKey)try{ S.foundDown=sessionStorage.getItem(ladderKey)==="1"; }catch{}

const TINT = { vault: "#8f8674", cells: "#64788a", foundry: "#b05d3c", quarter: "#96804a", archive: "#75709c", hall: "#a0988a", throne: "#a4434f", deep: "#4a3428" }, chart = $("map"), cx = chart.getContext("2d"); let mapOn = false;
function drawMap() {
  if(placeMap)return placeMap(chart,PLAN,S,floorLevels);
  const L = kit.cells, k = Math.max(0, Math.floor((S.z + .4)/6)), i0 = Math.min(...L.map(c => c.i)), i1 = Math.max(...L.map(c => c.i)), j0 = Math.min(...L.map(c => c.j)), j1 = Math.max(...L.map(c => c.j)), W = chart.width = innerWidth*.72, H = chart.height = innerHeight*.78, s = Math.min((W - 40)/(i1 - i0 + 1), (H - 80)/(j1 - j0 + 1), 34), ox = (W - s*(i1 - i0 + 1))/2, oy = 56 + (H - 70 - s*(j1 - j0 + 1))/2, X = i => ox + (i - i0)*s, Y = j => oy + (j1 - j)*s; cx.clearRect(0, 0, W, H);
  for (const [kk, dim] of [[k + 1, .10], [k - 1, .16], [k, 1]]) for (const c of L) { if (c.k !== kk) continue; const q = PLAN.rooms[c.r]; cx.globalAlpha = dim*(c.f === 0 ? .30 : c.stair ? .75 : 1); cx.fillStyle = c.f === 3 ? "#d9651f" : TINT[q.kind === "shaft" ? (c.f === 2 ? "hall" : "deep") : q.theme] ?? "#888"; cx.fillRect(X(c.i), Y(c.j), s + .5, s + .5); if (dim < 1) continue; cx.globalAlpha = 1; cx.strokeStyle = "#0b1017"; cx.lineWidth = 2; for (const [d, [x, y]] of Object.entries({ n: [0, 1], e: [1, 0], s: [0, -1], w: [-1, 0] })) { const n = PLAN.cells.get((c.i + x) + "," + (c.j + y) + "," + c.k); if (n?.r === c.r) continue; const o = PLAN.doors.some(e => e.k === c.k && e.kind !== "look" && ((e.i === c.i && e.j === c.j && e.d === d) || (n && e.i === n.i && e.j === n.j && e.i + { n: 0, e: 1, s: 0, w: -1 }[e.d] === c.i && e.j + { n: 1, e: 0, s: -1, w: 0 }[e.d] === c.j))), p = d === "n" ? [0, 0, 1, 0] : d === "s" ? [0, 1, 1, 1] : d === "e" ? [1, 0, 1, 1] : [0, 0, 0, 1], at = t => [X(c.i) + (p[0] + (p[2] - p[0])*t)*s, Y(c.j) + (p[1] + (p[3] - p[1])*t)*s], seg = (a, b) => { cx.beginPath(); cx.moveTo(...at(a)); cx.lineTo(...at(b)); cx.stroke(); }; if (o) { seg(0, .3); seg(.7, 1); } else seg(0, 1); } }
  cx.globalAlpha = 1; for (const e of PLAN.stairs) if (e.k === k || e.k + 1 === k) { const [x, y] = { n: [0, 1], e: [1, 0], s: [0, -1], w: [-1, 0] }[e.d]; cx.strokeStyle = "#e8d9a8"; cx.lineWidth = Math.max(1, s*.05); for (let t = 0; t < 8; t++) { const u = (t + .5)/8*2 - .5, px = X(e.i + x*u) + s/2, py = Y(e.j + y*u) + s/2; cx.beginPath(); cx.moveTo(px - y*s*.25, py - x*s*.25); cx.lineTo(px + y*s*.25, py + x*s*.25); cx.stroke(); } } for (const G of kit.gates) if (G.how !== "ajar" && Math.round(G.z/6) === k && G.open < 1) { cx.fillStyle = G.how === "lock" ? "#ffcf5a" : "#8fd19a"; cx.beginPath(); cx.arc(X(G.at[0]/6) + s/2, Y(G.at[1]/6) + s/2, Math.max(4, s*.18), 0, 7); cx.fill(); }
  const px = X(S.x/6) + s/2, py = Y(S.y/6) + s/2; cx.save(); cx.translate(px, py); cx.rotate(S.h); cx.fillStyle = "#fff"; cx.strokeStyle = "#0b1017"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(0, -11); cx.lineTo(7, 8); cx.lineTo(0, 4); cx.lineTo(-7, 8); cx.closePath(); cx.stroke(); cx.fill(); cx.restore(); cx.fillStyle = "#e2b878"; cx.font = "20px Palatino Linotype, Palatino, Georgia, serif"; cx.fillText(zone ?? "", 22, 34); cx.fillStyle = "#8d9aa5"; cx.font = "14px Palatino Linotype, Palatino, Georgia, serif"; const top = Math.max(...L.map(c => c.k)); cx.fillText(`Floor ${top - k + 1} of ${top + 1}`, 22, 54); cx.textAlign = "right"; cx.fillText("yellow: locked gate     green: gate that opens from one side", W - 22, 34); cx.textAlign = "left"; }
addEventListener("keydown", e => { if (e.code === "KeyM" && !e.repeat && !typing(e)) { mapOn = !mapOn; chart.classList.toggle("on", mapOn); if (mapOn) drawMap(); } }); setInterval(() => { if (mapOn) drawMap(); }, 120); window.__map = drawMap;
const setCrowd = n => { populate(n); $("crowdv").textContent = foes.length; $("crowd").value = foes.length; }; $("crowd").addEventListener("input", e => setCrowd(+e.target.value)); setCrowd(+(Q.get("crowd") ?? 0));
let acc = 0, cnt = 0; const v2 = (a, b) => ({ x: a, y: b });
function frame(dt, elapsed=dt) { time += dt; S.touch=null; advance(elapsed); if(!S.dead)dungeon(dt);
  me.keys=keysHeld(S); me.land=foresee(S,FLIGHT); if(!S.air && (S.vx || S.vy))me.heed=Math.atan2(S.vx,S.vy);
  me.step(dt, S.x, S.z, -S.y, S.h, S.speed, S.air && !S.touch, S.back, S.body); den?.step(dt, S); for (const q of foes) q.p.step(dt, q.x, S.z, -q.y, q.i*1.7, 0, false, false, 0, true); look(dt);
  if (window.__cam || CAM) { const c = window.__cam || CAM; cam.position.copyFrom(B(c[0], c[1], c[2])); cam.setTarget(B(c[3], c[4], c[5])); }
  cam.computeWorldMatrix();
  eye.copyFrom(cam.position);
  setEye(eye);
  // The boots still touch the same stone when we move a fixed camera.
  who.set(S.x, S.z + 1.25, -S.y);
  const VP = cam.getViewMatrix().multiply(cam.getProjectionMatrix()).m, home = kit.roomAt(S.x, S.y, S.z + .3)?.id ?? S.room ?? 0; const fixed = window.__cam || CAM;
  const district = fixed ? window.__home ?? kit.roomAt(fixed[0],fixed[1],fixed[2])?.id ?? home : home;
  enterRoom(district,dt,!!fixed || window.__cut);
  if(belt)belt.update(me,dt,time,window.__cut,eye,PLAN.H);
  window.__cut = false;
  const near = kit.shadowChoices(S.x, S.y, S.z + 1.1);
  if(ladderRoom && !S.foundDown && !S.dead && ladderRoom.s(S.x,S.y)>0){
    S.foundDown=true;
    try{sessionStorage.setItem(ladderKey,"1")}catch{}
  }
  S.room = home; const visible=kit.see(cam.position.x, -cam.position.z, cam.position.y, fixed ? district : home, VP, near);
  kit.air.update(all,visible,eye,time);
  // Fade a world lamp against the first lamp without a cube. The belt
  // has its own persistent cube, independent of the world lamp order.
  const [a,b,c]=near, next=belt?b:c;
  const k=q=>q ? q.fade*Math.min(1,Math.max(0,((next?.d??q.d+9)-q.d)/1.4)) : 0;
  if(Q.get("cast")!=="props"){
    shLan.near(a?.r);
    if(belt)shPly.around(12);else shPly.near(b?.r);
  }
  if(a)orgA.copyFrom(a.at);
  if(!belt && b)orgB.copyFrom(b.at);
  const no=v2(a?.no??-9,belt ? -9 : b?.no??-9),kk=v2(k(a),belt ? 0 : k(b));
  for(const m of all){
    m.setVector2("shNo",no);m.setVector2("shK",kk);m.setFloat("time",time);
    if(belt)m.setVector4("hipLight",belt.light);
  }
  for(const m of depths)m.setFloat("time",time);
  for(const layer of kit.fireLayers)layer.setFloat("time",time);
  { const f = cam.getDirection(new Vector3(0, 0, -1)); if (Vector3.Dot(f, camTo) < 0) f.scaleInPlace(-1); crowd.draw(eye, f, [["lan", orgA, 9], ["ply", orgB, 9]], window.__lod); if (zoo) { if (fixed) f.set(...[0, 1, 2].map(i => -cam.getViewMatrix().m[2 + i*4])); zoo.draw(eye, f, window.__lod, { lan: a && orgA, ply: (belt || b) && orgB }); } } }
scene.onBeforeRenderObservable.add(() => { const elapsed = Math.min(.25, engine.getDeltaTime()/1000); if (!window.__hold) frame(Math.min(.05,elapsed),elapsed); acc += engine.getDeltaTime(); if (++cnt === 30) { $("fps").textContent = `${Math.round(30000/acc)} frames a second`; window.__fps = 30000/acc; acc = cnt = 0; } });
const den = zoo ? (await import("./early/life.js")).life(PLAN, zoo, { push, floorAt }, { chase: +(Q.get("chase") ?? 7) }) : null;
await scene.whenReadyAsync(); engine.runRenderLoop(() => scene.render()); addEventListener("resize", () => engine.resize()); setTimeout(() => { $("load").classList.add("off"); window.__ready = true; }, 400); canvas.focus(); window.__t = { zoo, den, solids: { push, ground, floorAt, blocked, SOLIDS, CELLS, HOT }, plan: PLAN, kit, B, me, crowd, swap, setCrowd, S, cam, scene, engine, foes, frame, move, advance, HEALTH, K, all };
