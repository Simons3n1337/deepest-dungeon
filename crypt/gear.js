// Everything a person can wear. looks.json lists the pieces; a piece may (1) swell the body under it, (2) paint on the body, (3) bring an added shape, only where the outline changes: a hem, a wide sleeve, the folded top of a boot.
// All paintings of one kind lie in one stack of pictures, so everybody can wear something different and is still drawn together.
import { RawTexture2DArray, RawTexture, Constants, Texture } from "@babylonjs/core";
export const SLOTS = ["head", "neck", "shoulders", "back", "chest", "wrists", "hands", "waist", "legs", "feet", "ring1", "ring2", "main", "off"], ON_BODY = ["legs", "feet", "chest", "waist", "wrists", "hands"], FAMILY = ["hem", "cuff", "top", "pad", "helm"],
  // where a person keeps the number of the picture on each added shape: see wears() in shaders.js
  PLACE = { hem: 16, cuff: 17, top: 18, pad: 14, helm: 15 };
export async function wardrobe(scene) {
  const engine = scene.getEngine(), gl = engine._gl, list = await fetch("/looks.json").then(r => r.json()), looks = new Map(list.map(l => [l.look, l])), stacks = {}, jobs = [];
  const picture = async f => createImageBitmap(await fetch("/gear/" + f).then(r => { if (!r.ok) throw new Error("no picture " + f); return r.blob(); }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const stack = (s, fam, size, n, end) => { const t = new RawTexture2DArray(null, size[0], size[1], Math.max(1, n), Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; return t; };
  const upload = (t, layer, bmp) => { const q = t.getInternalTexture(); engine._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, q, true); engine._unpackFlipY(false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, bmp.width, bmp.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); engine._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, null); };
  // the same layer number for him and her, counted per kind, so a person's numbers stay right when man and woman are switched
  const count = {}; for (const l of list) { l.layer = {}; for (const f of l.paint) { count[f] = (count[f] ?? 0) + 1; l.layer[f] = count[f]; } }
  return { list, looks, count,
    pictures(s, sizes) { const out = {}; for (const fam of Object.keys(count)) { const size = fam === "body" ? [1024, 1024] : sizes[fam], a = stack(s, fam, size, count[fam]), b = stack(s, fam, size, count[fam]); out[fam] = [a, b]; for (const l of list) if (l.layer[fam]) for (const [t, e] of [[a, ""], [b, "n"]]) jobs.push(picture(`${l.look}_${s}_${fam}${e}.png`).then(p => { upload(t, l.layer[fam] - 1, p); p.close(); })); } return stacks[s] = out; },
    stacks, ready: () => Promise.all(jobs),
    // how far every point of the body moves under each swell: one table for both bodies and all levels of detail. at[sex][level] = [start, points]
    swells(kinds) { const at = {}, names = kinds.m.swells; let n = 0; for (const s in kinds) at[s] = kinds[s].points.map(p => { const r = [n, p]; n += p*2*names.length; return r; }); const W = 2048, H = Math.ceil(n/W), d = new Float32Array(W*H*4); for (const s in kinds) kinds[s].swell.forEach((l, lv) => names.forEach((k, i) => d.set(l[k], (at[s][lv][0] + i*2*at[s][lv][1])*4))); return { at, names, tex: new RawTexture(d, W, H, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT) }; } };
}
