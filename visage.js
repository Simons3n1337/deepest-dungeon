// visage.js   the faces: one sculpted head for him and one for her, and what makes somebody else of it. Soft pushes in the vertex shader (shaders.js, crypt/shaders.js) move skin, eyes, lids, lashes, brows, beard and the hair beside them
// together, so everything stays where it belongs, and the painting goes along. Needs nothing else.
// A push: [where, how far it reaches, which way, grow (optional)], in millimetres from the middle between the eyes: x to the side (both sides alike), y to the back (the tip of the nose is at about -55), z up. grow: larger or smaller around `where`.
// { one: 1 } after it: only on their left side, -1: only on the right. Rule: move whole areas softly, never iron out lips, lids and nostrils.
const EYES = (k, up = 0, tilt = 0, out = 0) => [[[34, -14, 0], [24, 40, 19], [out, 0, up], [k, k*.6, k]], ...(tilt ? [[[52, -8, 2], [13, 30, 15], [0, 0, tilt]], [[18, -14, -1], [11, 24, 13], [0, 0, -tilt*.55]]] : [])],
   NOSE = (z, { wide = 0, out = 0, tip = 0, hump = 0, bridge = 0 }) => [...(wide ? [[[0, -38, z], [26, 30, 15], [0, 0, 0], [wide, 0, 0]]] : []), ...(out || tip ? [[[0, -50, z], [15, 18, 13], [0, -out, tip]]] : []), ...(hump ? [[[0, -42, z + 22], [9, 20, 11], [0, -hump, 0]]] : []), ...(bridge ? [[[0, -36, z + 30], [14, 24, 18], [0, 0, 0], [bridge, 0, 0]]] : [])],
   LIPS = (wide, full, out = -1) => [[[0, -28, -68], [23, 19, 9], [0, out, 0], [wide, 0, full]]];
export const FACES = {
  m: [["Scowling", []],
    ["Lean", [[[52, 0, -62], [24, 36, 26], [-11, 5.5, 0]], [[62, 20, -92], [30, 46, 30], [-14, 0, 3]], [[56, -2, -26], [16, 25, 11], [4, -4.4, 2.6]], ...NOSE(-46, { wide: -.28, out: 4.5, tip: -6, hump: 5.5 }), [[0, -22, -118], [28, 32, 18], [0, -4.5, -9], [-.28, 0, 0]], [[30, -22, 14], [30, 20, 11], [0, 3.5, 3.5]]]],
    ["Stout", [[[58, -4, -58], [32, 42, 34], [14, -9, -1]], [[52, 10, -98], [42, 50, 32], [11, -6, -5]], ...NOSE(-46, { wide: .46, out: 4.5, tip: 3.5, bridge: .18 }), [[30, -22, 15], [34, 20, 13], [0, 4.5, 6.5]], [[0, -24, -112], [28, 30, 17], [0, 2.5, 4], [.16, 0, 0]], ...EYES(-.10, 0, -2)]],
    ["Hawkish", [...NOSE(-46, { wide: -.25, out: 9.5, tip: -9.5, hump: 9.5, bridge: -.18 }), ...EYES(-.05, 0, 5), [[28, -24, 15], [20, 20, 9], [0, -2, -3.4]], [[56, -2, 24], [18, 24, 13], [0, 0, 7]], [[56, 0, -32], [17, 25, 13], [5.6, -4.8, 3.6]], [[56, 20, -92], [30, 46, 30], [-13, 0, 0]], [[0, -26, -116], [22, 28, 17], [0, -6, -3.5], [-.36, 0, 0]], [[0, -34, -82], [26, 20, 9], [0, 0, 0], [-.16, 0, -.14]]]],
    ["Kind", [[[30, -24, 15], [32, 20, 12], [0, 8, 8]], [[18, -26, 14], [13, 20, 10], [0, 2, 5.5]], [[58, -8, 22], [16, 24, 13], [0, 0, -4.6]], ...EYES(.17, .8, -2.4), ...NOSE(-46, { wide: -.10, out: -2.5, tip: 4 }), [[27, -22, -80], [14, 20, 10], [2.4, -.6, 3.4]], [[46, -14, -46], [20, 26, 16], [2.6, -5.5, 3]], [[58, 20, -96], [32, 46, 30], [-9.5, 0, 3]], [[0, -24, -116], [26, 28, 17], [0, 2, 5]]]],
    ["Brutish", [[[30, -26, 16], [36, 20, 11], [0, -9, -6]], [[60, 12, -92], [40, 54, 38], [14, -4, -2]], [[0, -26, -112], [34, 32, 22], [0, -11, 3], [.26, 0, 0]], [[0, -34, -90], [30, 22, 8], [0, -4.5, 3.2]], ...NOSE(-46, { wide: .62, out: -8, tip: 4, hump: -3.5, bridge: .40 }), [[9, -42, -20], [14, 24, 20], [5.5, 0, 0], null, { one: 1 }], ...EYES(-.17, -1.6, 0)]],
    ["Mournful", [[[18, -26, 15], [13, 20, 10], [0, 0, 8.6]], [[56, -6, 20], [18, 24, 14], [0, 0, -8.6]], ...EYES(.05, 0, -5.6), ...NOSE(-48, { wide: .06, out: 4.5, tip: -9 }), [[28, -22, -82], [15, 20, 11], [0, 0, -4.4]], [[0, -24, -116], [36, 36, 22], [0, 0, -9], [-.14, 0, 0]], [[52, 2, -58], [22, 32, 26], [-6.5, 4.5, 0]], [[46, -8, -94], [18, 26, 18], [2.5, -2.5, -5]]]],
    ["Sly", [...EYES(-.13, 0, 3.6), [[22, -26, 14], [15, 20, 9], [0, 0, -4], null, { one: 1 }], [[40, -22, 18], [22, 24, 13], [0, 0, 8], null, { one: -1 }], [[28, -24, -80], [15, 20, 10], [3.4, -.5, 5.6], null, { one: -1 }], ...NOSE(-46, { wide: -.34, out: 7.5, tip: 1.5, bridge: -.24 }), [[54, -2, -34], [17, 25, 14], [4.5, -3.6, 3.4]], [[58, 20, -90], [32, 46, 30], [-15, 0, 3]], [[0, -26, -116], [20, 28, 17], [0, -7, -2.6], [-.42, 0, 0]]]]],
  // hers are all meant to be pretty: large eyes, a small nose, soft jaw; they differ in eyes, brows, cheekbones, lips and chin
  f: [["Warm", []],
    ["Sharp", [[[50, -2, -20], [16, 23, 11], [4.6, -4.6, 3.4]], [[46, 4, -54], [22, 30, 22], [-6, 2, 0]], [[0, -20, -90], [24, 28, 15], [0, -3, -1.6], [-.34, 0, 0]], ...EYES(.10, 0, 4.4), [[52, -6, 24], [18, 23, 12], [0, 0, 5]], [[18, -24, 20], [13, 18, 9], [0, 0, -.4]], ...NOSE(-36, { wide: -.22, out: .6, tip: 1.6 }), ...LIPS(-.04, .30)]],
    ["Sweet", [[[42, -8, -44], [22, 28, 20], [5, -4.5, 0]], [[38, 4, -78], [26, 34, 20], [3.5, 0, 3.5]], ...EYES(.21, -.6, .4), ...NOSE(-36, { wide: -.14, out: -4, tip: 4.4 }), ...LIPS(-.18, .38), [[30, -18, 22], [30, 18, 11], [0, 0, 4]], [[0, -20, -92], [26, 26, 14], [0, 0, 7], [-.06, 0, 0]]]],
    ["Cool", [[[18, -24, 20], [15, 18, 10], [0, -1, -4.4]], [[50, -6, 26], [18, 22, 12], [0, 0, 1.6]], ...EYES(.02, 0, 3.8), [[49, 14, -72], [26, 40, 24], [5.5, 0, 0]], [[50, 0, -24], [16, 23, 12], [3, -3.6, 2]], [[0, -22, -90], [24, 28, 15], [0, -3, -1], [.06, 0, 0]], ...NOSE(-36, { wide: -.18, out: 2, tip: -.4 }), ...LIPS(.10, .34)]],
    ["Noble", [...NOSE(-38, { wide: -.26, out: 3.4, tip: -.6, hump: 2 }), [[30, -18, 23], [32, 18, 11], [0, 0, 7]], ...EYES(.08, .8, 1.6), [[0, -20, -94], [30, 32, 20], [0, -1.6, -6], [-.18, 0, 0]], [[48, 4, -54], [22, 32, 26], [-6.4, 1.6, 0]], [[50, -2, -22], [15, 23, 11], [3, -3, 2.4]], ...LIPS(-.10, .24)]],
    ["Merry", [...EYES(.09, .6, 1.8), [[25, -20, -62], [13, 18, 9], [4.4, .4, 4.8]], [[39, -16, -32], [18, 24, 14], [2.4, -6, 4]], ...NOSE(-36, { wide: -.06, out: -2, tip: 3.6 }), [[30, -18, 23], [30, 18, 11], [0, 0, 5]], [[0, -20, -88], [20, 26, 14], [0, -1.6, 2.6], [-.22, 0, 0]], ...LIPS(.08, .20)]],
    ["Dreamy", [[[17, -24, 20], [14, 19, 10], [0, 0, 5]], [[52, -4, 24], [18, 23, 13], [0, 0, -2.4]], ...EYES(.20, 0, -3.4), ...NOSE(-36, { wide: -.20, out: -1.4, tip: 1.4 }), ...LIPS(-.18, .44), [[46, 6, -58], [22, 32, 26], [-5, 1, 0]], [[0, -20, -88], [22, 28, 15], [0, 0, 1], [-.22, 0, 0]]]],
    ["Bold", [...LIPS(.16, .62, -2.4), ...NOSE(-36, { wide: .17, out: -2.4, tip: 1.8 }), [[49, -2, -26], [18, 26, 14], [5.4, -5, 2.4]], [[46, 6, -60], [20, 30, 20], [-3, 0, 0]], ...EYES(.12, 0, 2.8, .8), [[32, -18, 23], [32, 18, 11], [0, 0, 4.6]], [[0, -20, -90], [24, 28, 15], [0, -2, 1.4], [-.16, 0, 0]]]]] };
/** what somebody carries on the skin: public/c_mark_<m|f>.png has a field for each, twelve of them, four across. The first is empty: the face as it was painted */
export const MARKS = { m: ["Small scar", "None", "Weathered", "Split brow", "Claw marks", "Scarred nose", "Freckles", "Blue stripes", "Red band", "Soot", "Runes"], f: ["Freckles", "None", "Weathered", "Split brow", "Claw marks", "Scarred nose", "More freckles", "Blue stripes", "Red band", "Soot", "Runes", "Kohl"] };
const PAINT = 7;      // fields from this one on lie on top of the skin, those before are part of it and take its colour
// The pushes lie in a small table the graphics card reads: a row for each face (his eight, then hers), four colours for each push: where + side, 1/reach + grow x, which way + grow y, grow z + 1 (0 = no more pushes).
// Written out in the shader they took the card a second to translate, and the game stood still for it right after arriving.
const PER = 4, HIS = FACES.m.length, MOST = Math.max(...[...FACES.m, ...FACES.f].map(f => f[1].length)) + 1;
export const faceTable = () => { const width = MOST*PER, height = HIS + FACES.f.length, data = new Float32Array(width*height*4); [...FACES.m, ...FACES.f].forEach(([, L], row) => L.forEach(([c, r, d, k, o], i) => { const [x, y, z] = k ?? [0, 0, 0]; data.set([...c, o?.one ?? 0, ...r.map(a => 1/a), x, ...d, y, z, 0, 0, 1], (row*MOST + i)*PER*4); })); return { data, width, height }; };
/** the numbers in world0.w above the colours (tones.js): face from bit 12, mark from bit 16 */
export const VISAGE_VERT = `#ifdef VISAGE
uniform highp sampler2D tFace;
void visage(inout vec3 p, inout vec3 nn){ int f = (int(world0.w + .5) >> 12) & 15; if (f == 0) return; vec3 q = vec3(p.x, p.z - EYEMID.y, p.y - EYEMID.x)*1000.; if (dot(q, q) > 40000.) return; float sg = q.x < 0. ? -1. : 1.; q.x *= sg; vec3 n = vec3(nn.x*sg, nn.z, nn.y);
#if VISAGE == 2
  f += ${HIS};
#endif
  for (int i = 0; i < ${MOST*PER}; i += ${PER}) { vec4 g = texelFetch(tFace, ivec2(i + 3, f), 0); if (g.w < .5) break; vec4 c = texelFetch(tFace, ivec2(i, f), 0), r = texelFetch(tFace, ivec2(i + 1, f), 0); if (c.w*sg < 0.) continue;
    vec3 a = q - c.xyz, u = a*r.xyz; float e = dot(u, u); if (e > 7.) continue; vec4 d = texelFetch(tFace, ivec2(i + 2, f), 0); vec3 k = vec3(r.w, d.w, g.x), D = d.xyz + a*k; float w = exp(-e); if (c.w != 0.) w *= smoothstep(0., 9., q.x); if (c.x > 0.) D.x *= smoothstep(0., 4., q.x);
    n += 2.*w*dot(D, n)*u*r.xyz - w*k*n; q += w*D; }      // how the surface leans after a push follows from how the push fades (its gradient), so light and shadow fit
  q.x = max(q.x, 0.)*sg; p = vec3(q.x/1000., q.z/1000. + EYEMID.x, q.y/1000. + EYEMID.y); nn = normalize(vec3(n.x*sg, n.z, n.y)); }
#endif
`;
export const MARK_VERT = `#ifdef MARKED
flat varying float MK;
#endif
`, MARK_FRAG = `#ifdef MARKED
flat varying float MK; uniform sampler2D tMark;
// the front of the head is the corner of the skin picture, MARKED of its width
vec4 mark(vec2 u){ vec2 c = u/MARKED; vec4 k = texture2D(tMark, (c + vec2(mod(MK, 4.), floor(MK*.25)))/vec2(4., 3.)); return MK < .5 || c.x > .995 || c.y > .995 ? vec4(0.) : k; }
#endif
`;
/** the colour of the skin with what is on it. before, after: around toned() of tones.js */
export const MARK = { vert: `#ifdef MARKED
MK = float((int(world0.w + .5) >> 16) & 15);
#endif
`, before: `#ifdef MARKED
  vec4 mk = mark(U); float mkl = clamp(dot(tx.rgb, vec3(.30, .55, .15))*1.65, .45, 1.25); if (MK < ${PAINT - .5}) tx.rgb = mix(tx.rgb, mk.rgb, mk.a);
#if VISAGE == 1
  else { vec4 b = texture2D(tMark, (min(U/MARKED, .995) + vec2(1., 0.))/vec2(4., 3.)); if (U.x < MARKED*.995 && U.y < MARKED*.995) tx.rgb = mix(tx.rgb, b.rgb, b.a); }      // paint covers his small scar: the second field is the face without it
#endif
#endif
`, after: `#ifdef MARKED
  if (MK > ${PAINT - .5}) tx.rgb = mix(tx.rgb, mk.rgb*mkl, mk.a);      // the light and dark of the face stay under the paint
#endif
` };
/** for a material of this part of this sex; eye: from char_<sex>.json */
export const visageOf = (s, part, eye) => eye && ["skin", "eye", "lash", "hair"].includes(part) ? [`VISAGE ${s === "m" ? 1 : 2}`, `EYEMID vec2(${eye[1].toFixed(5)}, ${eye[2].toFixed(5)})`, ...(part === "skin" ? ["MARKED .380859"] : [])] : [];
