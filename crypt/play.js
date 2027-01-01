// The crypts in the game: the picture of the dungeon page (crypt/main.js, where light, fog and stone were made and approved) with the game's own connection, controls, fights and windows.
// Which floor this is stands in the session (doorway.js); page and server build it out of the same three numbers. Whoever has no floor belongs on the island.
import { PLACE } from "./gear.js"; import { airUniforms, makeBeltLantern } from "./air.js";
import { tonesOf } from "../tones.js"; import { visageOf } from "../visage.js";
import "@babylonjs/core/Materials/Textures/rawTexture2DArray"; import { Engine, Scene, FxaaPostProcess, FreeCamera, Vector3, Vector4, Matrix, Color4, Texture, RawTexture, RawTexture2DArray, ShaderMaterial, RenderTargetTexture, PostProcess, Constants, VertexData, Mesh } from "@babylonjs/core";
import "./shaders.js"; import { people as folk, BONES } from "./chars.js"; import { place, obb, push, floorAt, blocked, SOLIDS, CELLS, GRID } from "./solids.js"; import { early, build } from "./early/build.js"; import { mobs } from "./mobs.js"; import { beasts } from "./beasts.js"; import { VERSION } from "./early/dens.js"; 
import { addWeapons, game } from "../game.js"; import { Net } from "../net.js"; import { NetFight } from "../netfight.js"; import { serverFor } from "../settings.js"; import { talk } from "../talk.js"; import { group } from "../group.js"; import { menu } from "../menu.js"; import { people } from "../people.js"; import { barber, kept as lookKept } from "../barber.js"; import { unpack } from "../shared/looks.js"; import { keysHeld } from "../shared/move.js"; import { landing } from "../shared/fixed.js"; import { Input } from "../input.js"; import { MAPS } from "../shared/maps.js"; import { arrival, cryptMap, nameOf } from "../shared/crypt-map.js"; import { chests } from "./chests.js"; import { DOORS, UNDER, byLadder, byStairs, depth } from "../shared/doors.js"; import { doorway, travel } from "../doorway.js"; import { fork, spot } from "../ways.js"; import { readDistance, wheelDistance, FIRST_PERSON } from "../camera.js"; import { hud } from "../ui/hud.js"; import { learn, roomAt } from "../ui/chalk.js";
const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id), canvas = $("c"), mine = k => { try { return sessionStorage.getItem("thornwick-" + k); } catch { return null; } }, keep = (k, v) => { try { sessionStorage.setItem("thornwick-" + k, v); } catch {} }, store = (k, v) => { try { localStorage.setItem("thornwick-" + k, v); } catch {} };
const HERE = (() => { try { const f = JSON.parse(mine("floor")); return f && typeof f.place === "string" && f.seed > 0 && f.floor > 0 ? f : null; } catch { return null; } })(); if (!HERE) { location.replace("/" + location.search); await new Promise(() => {}); }
const EARLY = true, FILES = { json: f => fetch("/d" + f).then(r => r.json()), bytes: f => fetch("/d" + f).then(r => r.arrayBuffer()), image: f => fetch("/d" + f).then(r => r.blob()).then(b => createImageBitmap(b)) };
const engine = new Engine(canvas, false, { stencil: true, powerPreference: "high-performance" }); engine.setHardwareScalingLevel(Math.max(1/(window.devicePixelRatio || 1), .5)); const gl = engine._gl;
const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 1); scene.skipPointerMovePicking = true; scene.detachControl(); scene.autoClear = true;
const cam = new FreeCamera("cam", new Vector3(0, 2, 8), scene); cam.minZ = .08; cam.maxZ = 200; cam.inputs.clear(); cam.fov = .943;
const B = (x, y, z) => new Vector3(x, z, -y), saved = k => { try { return localStorage.getItem("thornwick-" + k); } catch { return null; } };
// The big pictures are fetched and decoded on the side while the page builds the stones; decoded only when the graphics card asks for them, they would stop everything for a second
const DECODED = new Map(), from = f => (/^c_/.test(f) ? "/" : "/d/") + f, decode = L => Promise.all(L.map(f => fetch(from(f)).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" })).then(p => p && DECODED.set(f, p)).catch(() => {})));
const tex = (f, mip = true) => { const buffer = DECODED.get(f); DECODED.delete(f); const t = new Texture(from(f), scene, { noMipmap: !mip, invertY: false, samplingMode: Texture.TRILINEAR_SAMPLINGMODE, ...(buffer ? { buffer, onLoad: () => setTimeout(() => buffer.close()) } : {}) }); t.anisotropicFilteringLevel = 8; return t; }, cache = {}, T = (f, ...a) => cache[f] ??= tex(f, ...a), made = {};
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
const all = [], U = [...airUniforms, "world", "viewProjection", "eye", "fog", "sig", "grid", "shade4", "shNo", "shK", "amb0", "amb1", "time", "solid", "emit", "who", "ember", "emberY","heelL","toeL","heelR","toeR","stage","stageAt"], TX = ["tAlb", "tTone", "tMark", "tFace", "tNor", "tLan", "tPly", "tLights", "tCells", "tDistrict", "tVis", "tShade", "tBones", "tSwell", "tGear", "tGearN", "tMoss"];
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
performance.mark("modules and pictures asked"); const t0 = performance.now(), PLAN = early(HERE.place, HERE.seed, new URLSearchParams({ floor: HERE.floor })), LEVELS = PLAN.D.levels ? "Levels " + PLAN.D.levels.join(" to ") : "", goal = PLAN.H.rooms.find(q => q.goal);
// An uninhabited floor uses the same pool in every passage and chamber.
// Only a mixed floor needs per-room bounds or a fade at the doorway.
const darkFloor = !!PLAN.D?.dark;
const shLan = shadowMap("lantern", 512, true, orgA, .10);
const shPly = shadowMap("player", 512, true, orgB, darkFloor ? .055 : .10);
const GLOOM = Object.freeze({rest: darkFloor ? .0008 : .00045, inner: 4, outer: darkFloor ? 20 : 9});
const darkHalls = PLAN.early && !darkFloor ? PLAN.rooms.filter(q=>q.place?.gloom).flatMap(({place:p})=>
  [p.x,-p.y,p.hx,p.hy]) : [];
const poolDefine = darkFloor ? "GLOOM_FLOOR" : darkHalls.length ? "GLOOM_HALLS "+darkHalls.length/4 : null;
const worldUniforms = darkFloor ? [...U,"gloomPool","hipLight","mateLamp","eyeAt","lidTab","faceT"] : darkHalls.length ? [...U,"gloomPool","gloomRooms"] : U;
const t1 = performance.now(), ahead = decode([`early/${PLAN.D.sheet}.png`, `early/${PLAN.D.sheet}_n.png`, ...["glaze", "bone", "skull", "linen", "rope", "metal", "brass", "wood", "iron"].flatMap(k => [`t_${k}.png`, `t_${k}_n.png`]), "t_moss.png", "t_web.png", ...["eye", "hair", "nor", "skin"].flatMap(k => [`c_${k}_f.png`, `c_${k}_m.png`]), ...["axe", "buckler", "mace", "sword"].flatMap(k => [`c_${k}.png`, `c_${k}_n.png`])]), kit = await build({ files: FILES, ahead, scene, Mesh, VertexData, RawTexture, RawTexture2DArray, ShaderMaterial, Texture, Constants, Vector3, mat, T, gl, plan: PLAN }), who = new Vector3(); kit.took = [t1 - t0, performance.now() - t1].map(Math.round);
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
// everybody blinks and looks about, as on the island (main.js)
const FACE = Object.fromEntries(await Promise.all(["m", "f"].map(async s => [s, (await fetch(`/char_${s}.json`).then(r => r.json())).face]))), alive = (m, s) => { const F = FACE[s]; if (F) { m.setVector4("eyeAt", new Vector4(...F.eye)); m.setFloats("lidTab", F.lids); m.onBindObservable.add(() => m.getEffect().setFloat("faceT", window.__blink ?? performance.now()/1000 % 1000)); } return m; }, eyes = (s, k) => FACE[s] ? [k] : [];
const charMat = (s, part, bones, extra) => made["c" + s + part] ??= (() => { const f = { skin: `c_skin_${s}.png`, eye: `c_eye_${s}.png`, hair: `c_hair_${s}.png`, sword: "c_sword.png", sword1: "c_sword.png", axe: "c_axe.png", mace: "c_mace.png", buckler: "c_buckler.png" }[part], d = ["SKINNED", "STAGE", "FROMGROUND"], set = { tBones: bones }; if (part === "lash") return alive(mat("lash", [...d, "SOLID", ...eyes(s, "LIDS 2"), ...visageOf(s, part, FACE[s]?.eye)], { ...set, tFace: extra.faces, solid: new Vector3(.018, .012, .010) }), s); if (PLACE[part] !== undefined) { const [a, b] = extra.stacks[s][part]; d.push("CLOTH", "ADDED " + PLACE[part]); if (part === "pad" || part === "helm") d.push("SHINE 22.", "SHINEK .030"); if (part === "hem") d.push("CARRY"); return mat("c_" + part, d, { ...set, tGear: a, tGearN: b }); } set.tAlb = T(f); if (["skin", "eye", "hair"].includes(part)) set.tFace = extra.faces; d.push("TEX", ...tonesOf(s, part), ...visageOf(s, part, FACE[s]?.eye)); if (part === "skin") { set.tTone = T(`c_tone_${s}.png`); set.tMark = T(`c_mark_${s}.png`); } if (part === "skin") { d.push("BODY", ...eyes(s, "LIDS 1")); set.tSwell = extra.sw; [set.tGear, set.tGearN] = extra.stacks[s].body; } if (part === "skin" && Q.has("holes")) d.push("HOLES"); if (part === "skin") { d.push(`NORMALMAP ${s === "m" ? ".45" : ".18"}`, "SHINE 14.", "SHINEK .010"); set.tNor = T(`c_nor_${s}.png`); } if (part === "eye") d.push("SHINE 90.", "SHINEK .10", ...eyes(s, "GAZE")); if (part === "sword") d.push("SHINE 30.", "SHINEK .035"); if (["sword1", "axe", "mace", "buckler"].includes(part)) { d.push("NORMALMAP .6", "SHINE 26.", "SHINEK .028"); set.tNor = T(`c_${part === "sword1" ? "sword" : part}_n.png`); } if (part === "hair") d.push("ALPHA " + HAIRCUT, "ASIZE vec2(2048.,2048.)", "SHINE 22.", "SHINEK .012"); const m = mat("c_" + part, d, set); return part === "skin" || part === "eye" ? alive(m, s) : m; })();
const orgs = { lan: [orgA, false, shLan], ply: [orgB, false, shPly] };
const fine = q => { q.onBeforeRenderObservable.add(() => gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)); q.onAfterRenderObservable.add(() => gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)); };      // soft edges for hair; every hairstyle is a mesh of its own and comes when somebody wears it
const crowd = await folk(scene, { onhair: fine, mat: charMat, depth: (L, s, p, bones, extra) => dmats[L + (p === "hair" ? s : p === "skin" ? "body" : p === "hem" ? p : "")] ??= skinDepth(orgs[L][0], orgs[L][1], p === "hair" ? T(`c_hair_${s}.png`) : null, bones, p === "skin" ? extra.sw : null, p === "hem"), lists: Object.fromEntries(Object.entries(orgs).map(([L, o]) => [L, (q, dm) => { o[2].t.renderList.push(q); o[2].t.setMaterialForRendering(q, dm); }])) });
// The enemies of the early floors: mobs.js draws them, early/dens.js says where they live, early/life.js what they do. ?mobs=no leaves them out, ?chase=7 is how fast they run after somebody.
performance.mark("people"); const zoo = await mobs(scene, { mat, T, only: Object.values(VERSION).flatMap(v => { const e = v[HERE.place]; return e?.mix ?? e ?? []; }), ground: floorAt, depth: (L, bones) => dmats["mob" + L] ??= skinDepth(orgs[L][0], orgs[L][1], null, bones), lists: Object.fromEntries(Object.entries(orgs).map(([L, o]) => [L, (q, dm) => { o[2].t.renderList.push(q); o[2].t.setMaterialForRendering(q, dm); }])) });
const charMeshes = scene.meshes.filter(q => q.name.startsWith("c_") && q.metadata?.char); for (const q of charMeshes) if (q._hair && !q._cut) fine(q);
addWeapons(crowd); const me = crowd.add(Q.get("sex") ?? saved("sex") ?? "f");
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
// ---------------- where you are ----------------
const FLOOR = depth(HERE), DEEP = DOORS.crypt.deep, { name: NAME, rest: REST } = UNDER.find(u => u.place === HERE.place) ?? UNDER[0], TREASURE = chests(kit); const STORE = { CELLS, SOLIDS, GRID }, start = arrival(PLAN.D, PLAN.H, STORE), map = MAPS[nameOf(HERE)] = cryptMap({ H: PLAN.H, store: STORE, start, named: PLAN.D.up.stairs ? "the foot of the stairs" : "the foot of the ladder" });
const distance = readDistance(saved("dist")), S = { ...start, vx: 0, vy: 0, vz: 0, air: false, auto: false, walk: false, off: 0, pitch: .20, dist: distance, cur: distance, speed: 0, back: false, body: 0 }, V = { x: S.x, y: S.y, z: S.z }, lowVaults = SOLIDS.some(s => s.overhead);
const UI = await hud(), opt = { mouse: +(saved("mouse") ?? 1) }, M = menu({ online: true, saved, keep: store, back: () => canvas.focus() }); for (const e of [$("moon")?.closest("label, .row, div"), $("place")]) e?.style.setProperty("display", "none");      // no moon and no empty place down here
S.foundDown = (mine("found") ?? "").split(" ").includes(nameOf(HERE));
// ---------------- the server ----------------
const SAY = { connecting: "Looking for the server…", again: "No answer from the server. Trying again…", elsewhere: "This character went on in another window. Reload to play here.", old: "There is a newer version. Reload the page.", here: "" }, line = s => { $("msg").textContent = SAY[s] || "Lighting the lantern…"; $("line").textContent = SAY[s]; $("line").hidden = !SAY[s]; };
const net = new Net({ later: true, url: serverFor(Q), S, who: { key: mine("key") ?? saved("key"), guest: mine("guest") === "1", name: Q.get("name") ?? mine("name") ?? saved("name") ?? "", sex: me.sex, ...lookKept(me.sex, saved), weapon: saved("weapon") ?? "sword" }, slow: +(Q.get("slow") ?? 0), shaky: +(Q.get("shaky") ?? 0), on: { state: line, welcome: m => { keep("key", m.key); keep("guest", m.guest ? "1" : ""); if (!m.guest) store("key", m.key); called(m.name); } } }), own = net.own;
function called(name) { keep("name", name); net.who.name = name; if (document.activeElement !== $("name")) $("name").value = name; }
// Whoever lives in a room one can't see into isn't moved or drawn: a floor holds forty of them. Near ones always are (their shadows, and those who come round a corner), and somebody just out of sight a little longer, so that turning round costs nothing
let inSight = null; const HIDE = { near: 16, after: 1.5 }, hides = (v, d, dt) => { const u = v.unit; if (!u.beast || !inSight || d < HIDE.near) { v.out = 0; return false; } const q = v.at ??= { x: 1e9, y: 0, r: null }; if (Math.hypot(q.x - u.x, q.y - u.y) > .4) { q.x = u.x; q.y = u.y; q.r = kit.P.H.who(u.x, u.y).no; } if (inSight.has(q.r)) { v.out = 0; return false; } v.out = (v.out ?? 9) + dt; return v.out > HIDE.after; };
const burning = kit.lamps.filter(l => l.k > 1.5 && l.size > .1).map(l => ({ x: l.x, y: l.y, z: l.z })); const zooFolk = beasts(zoo), G = game({ scene, cam, canvas, crowd, me, S, folk: [], volume: +(saved("sound") ?? .7), F: new NetFight(net), land: { blocked, gz: map.gz, map, about: (S, time) => ({ depth: .6, drops: 55, fires: burning }), hides }, beasts: zooFolk, U: UI, saved, keep: store }), door = doorway(); let leaving = false;
G.F.chests = TREASURE.list; own.map = map; delete MAPS.island; net.on.away = m => { if (!leaving) { leaving = true; G.snd.play("stairs"); travel(net, m.floor ?? null); } };      // the island or another floor: that is another page
{ const { arrived, changed, meet } = G.F.on, dress = u => G.view.find(v => v.unit === u)?.person.wear?.(unpack(u.wears, crowd.looks)); Object.assign(G.F.on, { meet: u => { meet(u); dress(u); },
  arrived: m => { arrived(m); TREASURE.again(); dress(G.F.me); if (me.sex !== G.F.me.sex) { Object.assign(me, { sex: G.F.me.sex, hairp: null, la: null }); bootContacts(); } looks.truth(G.F.me); Object.assign(V, { x: S.x, y: S.y, z: S.z }); window.__cut = true; },
  changed: u => { changed(u); dress(u); if (u === G.F.me) called(u.name); }, self: () => G.H.fill() }); }
const back = () => canvas.focus(), chat = talk({ net, G, cam, back }), party = group({ net, G, back }), P = people({ net, G, chat, party, scene, crowd, ground: () => 0, body: me, back }); G.H.menu = () => M.open ? M.hide() : M.show(); chat.line("note", "", "Press Escape for the keys and settings.");
$("name").addEventListener("change", e => { net.say({ type: "call", name: e.target.value }); store("name", e.target.value.trim()); e.target.blur(); back(); }); $("name").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
setInterval(() => { $("here").textContent = net.ready ? `${G.F.players.length} ${G.F.players.length === 1 ? "person" : "people"} here, answer in ${net.ping === null ? "…" : Math.round(net.ping*1000)} ms` : ""; }, 500);
// the character window lights its figure by itself (STAGE in shaders.js)
crowd.portrait = (mats, at) => { const P = [...at[0].asArray(), ...at[1].asArray()]; for (const m of mats) { m.setFloat("stage", 1); m.setArray3("stageAt", P); } return () => { for (const m of mats) m.setFloat("stage", 0); }; };
// ---------------- the map of the floor ----------------
// drawn with chalk, room by room as you walk (ui/chalk.js). What you have seen stays drawn as long as this window is open
const W = G.H.W, SPLIT = fork(FLOOR), rise = spot(W.fork, chosen => { if (!chosen) { W.fillFork(FLOOR); W.fork.set(true); } }); G.H.climb = out => { rise.done(out ? "out" : "up"); canvas.focus(); };      // where the cellars begin there are two ways up
const plan = learn({ name: nameOf(HERE), rooms: PLAN.H.rooms.map(q => ({ name: q.name, start: !!q.start, goal: !!q.goal, poly: q.poly.map(v => [v[0], v[1]]) })), ways: PLAN.H.ways.map(w => ({ w: w.w, stairs: w.stairs ?? 0, pts: w.pts.map(v => [v[0], v[1]]) })) }), slate = "slate " + nameOf(HERE), know = { rooms: new Set(JSON.parse(mine(slate) ?? "[]")), ways: new Set(), here: -1, marks: [] };
const mates = () => party.list.filter(o => o.id && G.F.units.has(o.id)).map(o => { const v = G.F.units.get(o.id); return { name: o.name, x: v.x, y: v.y, out: v.hp <= 0, panes: o.panes }; }), openMap = () => W.fillAtlas({ name: `${NAME}, floor ${FLOOR}`, floor: `Floor ${FLOOR} of ${DEEP}`, plan, know, at: { x: S.x, y: S.y, h: S.h }, friends: mates() }), showMap = on => { W.atlas.set(on); if (on) openMap(); };
G.H.atlas = () => showMap(!W.atlas.open); let mapped = 0, listed = "";
function charts(dt) {
  const i = roomAt(plan, S.x, S.y); if (i >= 0 && i !== know.here) { know.here = i; if (!know.rooms.has(i)) { know.rooms.add(i); keep(slate, JSON.stringify([...know.rooms])); } }
  if ((mapped -= dt) > 0) return; mapped = 1/30; const friends = mates(); UI.map(plan, know, { x: S.x, y: S.y, h: S.h, friends }, 70); if (W.atlas.open) openMap();
  const foes = G.F.foes.length, dead = G.F.foes.filter(f => f.hp <= 0).length, down = FLOOR < DEEP, boxes = TREASURE.list, L = [{ head: `Floor ${FLOOR} of ${DEEP}` }, { text: down ? "Find the stairs down" : "This is as deep as it goes, for now", done: down ? !!S.foundDown : false }, { text: REST, n: `${dead} / ${foes}`, done: foes > 0 && dead >= foes }, ...(boxes.length ? [{ text: boxes.length > 1 ? "Open the chests" : "Open the chest", n: `${boxes.filter(c => c.done || c.loot).length} / ${boxes.length}`, done: boxes.every(c => c.done || c.loot) }] : [])], key = JSON.stringify(L); if (key !== listed) { listed = key; UI.list(L); }
}
// ---------------- keys and mouse, as on the island ----------------
const K = new Set(), btn = [false, false], input = new Input(own, K, btn), typing = e => e.target instanceof HTMLInputElement && e.target.type !== "range"; let press = null;
const atLadder = () => G.F.me.hp > 0 && byLadder(PLAN.D.up, S), body = () => G.H.body || G.F.chests.some(c => !c.done && G.byChest(c)) || G.F.foes.some(f => f.loot?.has(G.F.me) && !f.gone && Math.hypot(f.x - S.x, f.y - S.y) < 3.4);
addEventListener("keydown", e => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; K.add(e.code); if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); if (e.repeat) return; input.key(e.timeStamp, e.code, true); if (e.code === "Escape") { if (M.open) M.hide(); else if (P.hide()); else if (G.H.close()); else if (G.F.me.target) G.key("Escape"); else M.show(); return; } if (e.code === "KeyM") G.H.atlas(); if (e.code === "KeyC") P.me(); if (e.code === "KeyF" && rise.waits && !body()) { rise.again(); return; } if (e.code === "KeyF" && atLadder() && !body()) { net.say({ type: "go", kind: "island" }); return; } if (G.key(e.code)) e.preventDefault(); });
addEventListener("keyup", e => { K.delete(e.code); input.key(e.timeStamp, e.code, false); });
addEventListener("blur", () => { K.clear(); btn[0] = btn[1] = false; press = null; input.reset(); });
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("mousedown", e => { document.activeElement?.blur?.(); canvas.focus(); if (e.button === 1) return; const r = e.button === 2; btn[r ? 1 : 0] = true; press = { x: e.clientX, y: e.clientY, t: performance.now(), d: 0, two: btn[0] && btn[1] }; input.key(e.timeStamp, r ? "Mouse2" : "Mouse0", true); });
addEventListener("mouseup", e => { if (e.button === 1) return; if (press && !press.two && press.d < 5 && performance.now() - press.t < 450 && e.target === canvas) { G.click(press.x, press.y, e.button === 2, e.shiftKey); const v = e.button === 2 && G.pick(press.x, press.y); if (v && v.unit.team === "player" && v.unit !== G.F.me) P.open(v.unit.name, press.x, press.y); } if (!(btn[0] && btn[1])) press = null; btn[e.button === 2 ? 1 : 0] = false; input.key(e.timeStamp, e.button === 2 ? "Mouse2" : "Mouse0", false); if (!btn[0] && !btn[1] && document.pointerLockElement) document.exitPointerLock(); });
addEventListener("pointermove", e => { if (!btn[0] && !btn[1]) return; if (press) { press.d += Math.abs(e.movementX) + Math.abs(e.movementY); if (press.d >= 5 && !document.pointerLockElement) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} }
  const samples = e.getCoalescedEvents?.(); for (const q of samples?.length ? samples : [e]) { input.look(q.timeStamp, Math.max(-120, Math.min(120, q.movementX))*.0042*opt.mouse, btn[1]); S.pitch = Math.max(-.55, Math.min(1.35, S.pitch + Math.max(-120, Math.min(120, q.movementY))*.0036*opt.mouse)); } });
let kept = 0; const saveZoom = () => { clearTimeout(kept); kept = 0; store("dist", S.dist.toFixed(2)); }; addEventListener("pagehide", () => { if (kept) saveZoom(); });
const showDistance = M.slide("dist", S.dist, v => { clearTimeout(kept); kept = 0; S.dist = v; }, v => v < FIRST_PERSON ? "First" : v.toFixed(1) + " m"); M.slide("sound", G.snd.volume, v => { G.snd.volume = v; }); M.slide("mouse", opt.mouse, v => { opt.mouse = v; });
canvas.addEventListener("wheel", e => { e.preventDefault(); S.dist = wheelDistance(S.dist, e.deltaY); showDistance(S.dist); clearTimeout(kept); kept = setTimeout(saveZoom, 300); }, { passive: false });
const looks = barber({ M, scene, crowd, me, net, ground: () => 0, saved, keep: store });      // your hair and beard
function swap(s) { me.sex = s || (me.sex === "m" ? "f" : "m"); bootContacts(); me.hairp = null; me.la = null; store("sex", me.sex); looks.swapped(); } $("swap").addEventListener("click", () => swap());
let epoch = own.epoch;
function move(dt, now) {
  if (epoch !== own.epoch) { epoch = own.epoch; input.reset(); window.__cut = true; }
  const down = me.act === "fall" || (me.act === "rise" && me.at < 1.3); if (down) K.delete("Space");
  input.run(dt, now, down || !net.ready, (c, last) => net.move(c, last)); net.others(dt); const view = own.drawn(); V.x = view.x + own.off.x; V.y = view.y + own.off.y; V.z = view.z + own.off.z;
  me.keys = keysHeld(S); me.motion = own.animation(); me.land = S.air ? Math.max(0, landing(S, own.map) - own.rest) : undefined; if (!S.air && (S.vx || S.vy)) me.heed = Math.atan2(S.vx, S.vy);
}
// ---------------- the camera of the dungeon page ----------------
const camTo = new Vector3(0, 0, -1); let releaseTime = 0;
function look(dt) {
  const angle=S.h+S.off, cp=Math.cos(S.pitch), sp=Math.sin(S.pitch);
  const px=V.x, py=V.y, body=V.z;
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
  const limit=free;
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

const v2 = (a, b) => ({ x: a, y: b }); let acc = 0, cnt = 0, lastDraw;
function frame(dt, now = performance.now()) {
  if (dt > .25) { input.reset(); dt = .05; } time += dt; move(dt, now); G.step(dt); me.step(dt, V.x, V.z, -V.y, S.h, S.speed, S.air && !S.touch, S.back, S.body); look(dt);
  if (window.__cam) { const c = window.__cam; cam.position.copyFrom(B(c[0], c[1], c[2])); cam.setTarget(B(c[3], c[4], c[5])); }
  cam.computeWorldMatrix();
  eye.copyFrom(cam.position);
  setEye(eye);
  // The boots still touch the same stone when we move a fixed camera.
  who.set(V.x, V.z + 1.25, -V.y);
  const VP = cam.getViewMatrix().multiply(cam.getProjectionMatrix()).m, home = kit.roomAt(S.x, S.y, S.z + .3)?.id ?? S.room ?? 0; const fixed = window.__cam;
  const district = fixed ? window.__home ?? kit.roomAt(fixed[0],fixed[1],fixed[2])?.id ?? home : home;
  enterRoom(district,dt,!!fixed || window.__cut);
  if (belt) { belt.update(me,dt,time,window.__cut,eye,PLAN.H); belt.light.w *= 1 + 2.4*G.flash.k**1.4; belt.others(G.view.filter(v => v.unit !== G.F.me && v.unit.team === "player").map(v => v.person), dt, time, eye); }      // Flare: your own lantern burns up
  window.__cut = false;
  const near = kit.shadowChoices(S.x, S.y, S.z + 1.1);
  if (goal && !S.foundDown && goal.s(S.x, S.y) > 0) { S.foundDown = true; keep("found", [...new Set([...(mine("found") ?? "").split(" "), nameOf(HERE)])].slice(-12).join(" ")); }
  S.room = home; const visible=kit.see(cam.position.x, -cam.position.z, cam.position.y, fixed ? district : home, VP, near); inSight = visible;
  kit.air.update(all,visible,eye,time);
  // Fade a world lamp against the first lamp without a cube. The belt
  // has its own persistent cube, independent of the world lamp order.
  const [a,b,c]=near, next=belt?b:c;
  const k=q=>q ? q.fade*Math.min(1,Math.max(0,((next?.d??q.d+9)-q.d)/1.4)) : 0;
  {
    shLan.near(a?.r);
    if(belt)shPly.around(12);else shPly.near(b?.r);
  }
  if(a)orgA.copyFrom(a.at);
  if(!belt && b)orgB.copyFrom(b.at);
  const no=v2(a?.no??-9,belt ? -9 : b?.no??-9),kk=v2(k(a),belt ? 0 : k(b));
  for(const m of all){
    m.setVector2("shNo",no);m.setVector2("shK",kk);m.setFloat("time",time);
    if(belt){m.setVector4("hipLight",belt.light);m.setArray4("mateLamp",belt.lamps)}
  }
  for(const m of depths)m.setFloat("time",time);
  for(const layer of kit.fireLayers)layer.setFloat("time",time);
  { const f = cam.getDirection(new Vector3(0, 0, -1)); if (Vector3.Dot(f, camTo) < 0) f.scaleInPlace(-1); crowd.draw(eye, f, [["lan", orgA, 9], ["ply", orgB, 9]], window.__lod); if (zoo) { if (fixed) f.set(...[0, 1, 2].map(i => -cam.getViewMatrix().m[2 + i*4])); zoo.draw(eye, f, window.__lod, { lan: a && orgA, ply: (belt || b) && orgB }); } }
  const way = G.F.me.hp > 0 && [[PLAN.D.down, 1], [PLAN.D.up, -1]].map(([d, to]) => ({ to, at: byStairs(d, S) })).find(w => w.at), floorNo = way && FLOOR + way.to, shut = floorNo > DEEP, two = SPLIT && way && way.to < 0, out = floorNo === 0 || two && rise.chosen === "out"; rise.step(two && way.at === 2);
  if (way?.at === 2 && (!two || rise.chosen) && now - (S.asked ?? -1e9) > 1500) { S.asked = now; if (shut) G.H.note("The way further down is still closed."); else net.say(out ? { type: "go", kind: "island" } : { type: "go", kind: "crypt", to: way.to }); }      // whoever has gone far enough is on the way to the next floor
  if (two && !rise.chosen) door.say(rise.waits ? "Choose the way up" : W.fork.open ? null : `Up to floor ${floorNo}, or out to the gate`, rise.waits); else if (way && !shut) door.say(out ? "Up into the open" : `${way.to > 0 ? "Down" : "Up"} to floor ${floorNo}`, false); else door.say(atLadder() && !body() ? "Climb up into the open" : null); TREASURE.draw(dt); G.draw(dt, btn[0] || btn[1]); chat.draw(dt); party.draw(); P.draw(dt); looks.step(dt); charts(dt); }
const faults = new Set(); scene.onBeforeRenderObservable.add(() => { const now = performance.now(), dt = lastDraw === undefined ? 0 : (now - lastDraw)/1000; lastDraw = now; if (!window.__hold) try { frame(dt, now); } catch (e) { if (!faults.has(e.message)) { faults.add(e.message); reportError(e); } }
  acc += engine.getDeltaTime(); if (++cnt === 30) { $("fps").textContent = `${Math.round(30000/acc)} frames a second`; window.__fps = 30000/acc; acc = cnt = 0; } });
performance.mark("scene made"); await scene.whenReadyAsync(); scene.resetCachedMaterial(); performance.mark("pictures and shaders ready"); net.connect(); while (!net.ready) await new Promise(r => setTimeout(r, 50)); if (leaving) await new Promise(() => {}); performance.mark("connected"); engine.runRenderLoop(() => scene.render()); addEventListener("resize", () => engine.resize()); window.__loaded?.();
setTimeout(() => { $("load").classList.add("off"); window.__ready = true; const L = G.F.foes.map(f => f.level), lo = Math.min(...L), hi = Math.max(...L); UI.place(`${NAME}, floor ${FLOOR}`); G.snd.play("arrive"); if (SPLIT && !saved(`been ${FLOOR} ${G.F.me.name}`)) setTimeout(() => { const t = "From now on you can begin here, straight from the gate"; store(`been ${FLOOR} ${G.F.me.name}`, "1"); G.H.note(t, true); chat.line("note", "", t + "."); }, 6500); G.H.arrive(NAME, NAME, `Floor ${FLOOR} of ${DEEP}, ${!L.length ? LEVELS : lo === hi ? `level ${lo}` : `levels ${lo} to ${hi}`}`); }, 400); canvas.focus(); window.__t = { BONES, me, crowd, zoo, beasts: zooFolk, swap, S, V, opt, cam, scene, engine, frame, K, G, net, own, talk: chat, party, menu: M, people: P, B, kit, plan: PLAN, map, solids: { SOLIDS, CELLS, push, floorAt, blocked }, belt, all };
