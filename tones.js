// tones.js   colours of skin, hair and eyes: the lists, and the piece of shading that lays them over the painted pictures (shaders.js, crypt/shaders.js). Needs nothing else.
// The painting stays: only its colour is exchanged, light by light. His own hair (1) and eyes (1), her own hair (2) and eyes (2) and the skin 1 are the pictures exactly as they were painted.
/** hair: shadow, body, light, shine */
export const HAIRS = [["Dark brown", [22, 13, 14], [65, 40, 30], [103, 67, 45], [150, 104, 70]], ["Red", [55, 12, 24], [130, 42, 30], [192, 84, 40], [232, 140, 70]], ["Black", [13, 9, 8], [37, 29, 25], [66, 56, 49], [122, 110, 98]], ["Chestnut", [38, 16, 14], [94, 48, 28], [142, 80, 46], [192, 128, 80]],
  ["Light brown", [56, 32, 20], [126, 82, 48], [174, 122, 74], [218, 172, 118]], ["Copper", [84, 32, 14], [178, 84, 32], [222, 130, 58], [248, 184, 108]], ["Golden", [102, 54, 22], [194, 126, 56], [232, 172, 88], [255, 220, 150]], ["Light blond", [112, 78, 46], [190, 148, 96], [226, 190, 136], [252, 230, 186]],
  ["Grey", [56, 48, 42], [122, 108, 95], [170, 155, 138], [220, 207, 190]], ["White", [120, 106, 92], [200, 184, 162], [235, 222, 202], [255, 248, 232]]];
/** skin: how the face looks in the picture, and how much light and dark is left of the painting (1 = all) */
export const SKINS = [["Fair", [203, 143, 104], 1], ["Pale", [232, 181, 146], .92], ["Rosy", [222, 158, 128], .95], ["Tanned", [186, 122, 80], 1], ["Olive", [184, 136, 92], .97], ["Bronze", [158, 98, 62], .96], ["Brown", [122, 74, 48], .92], ["Dark", [102, 64, 45], .88]];
export const EYES = [["Blue", [92, 140, 172]], ["Green", [122, 158, 96]], ["Brown", [128, 82, 48]], ["Dark brown", [78, 50, 36]], ["Grey", [136, 146, 152]], ["Amber", [184, 134, 56]]];
/** what each of them was painted with */
export const OWN = { m: { skin: 1, tint: 1, eyes: 1 }, f: { skin: 1, tint: 2, eyes: 2 } };
/** the order on the screen, light to dark */
export const ROW = { skin: [2, 3, 1, 5, 4, 6, 7, 8], tint: [10, 9, 8, 7, 5, 6, 2, 4, 1, 3], eyes: [1, 5, 2, 6, 3, 4] };
/** all numbers in one, as the shader gets them (world0.w, exact up to 24 bits): four bits each; face and mark belong to visage.js */
export const packed = ({ skin = 1, tint = 1, eyes = 1, face = 1, mark = 1 } = {}) => (skin - 1) + 16*(tint - 1) + 256*(eyes - 1) + 4096*(face - 1) + 65536*(mark - 1);
/** one colour for a button */
export const swatch = { skin: n => css(SKINS[n - 1][1]), tint: n => css(HAIRS[n - 1][3]), eyes: n => css(EYES[n - 1][1]) };
const css = c => `rgb(${c.join(",")})`, v = (c, k = 255) => `vec3(${[].concat(c).map(q => (q/k).toFixed(4)).join(",")})`, list = (name, L) => `const vec3 ${name}[${L.length}] = vec3[${L.length}](${L.join(", ")});\n`;
const REF = SKINS[0][1], rel = c => c.map((q, i) => q/REF[i]);
// how light and dark the painted hair is, per sex: darkest, brightest
const PAINT = { m: [.063, .422], f: [.077, .590] };
/** for a material of this part of this sex */
export const tonesOf = (s, part) => part === "hair" || part === "skin" || part === "eye" ? [`TONES ${ { hair: 1, skin: 2, eye: 3 }[part]}`, `OWNTINT ${OWN[s].tint - 1}`, `OWNEYES ${OWN[s].eyes - 1}`, `HAIRLO ${PAINT[s][0].toFixed(3)}`, `HAIRHI ${PAINT[s][1].toFixed(3)}`, `IRIS ${s === "m" ? "vec3(.502, .5368, .0585)" : "vec3(.5013, .5506, .0685)"}`, `IRISMID ${s === "m" ? ".47" : ".51"}`] : [];
export const TONES_VERT = `#ifdef TONES
flat varying vec3 TA, TB, TC, TD, TK; flat varying float TN;
${[0, 1, 2, 3].map(i => list("HAIR" + i, HAIRS.map(h => v(h[i + 1])))).join("")}${list("SKINTONE", SKINS.map(s => v(rel(s[1]), 1)))}${list("EYETONE", EYES.map(e => v(e[1])))}const float SKINDEEP[${SKINS.length}] = float[${SKINS.length}](${SKINS.map(s => s[2].toFixed(2)).join(", ")});
// flat varyings: looked up once a point, not once a pixel
void tones(float w){ int t = int(w + .5), s = min(t & 15, ${SKINS.length - 1}), h = min((t >> 4) & 15, ${HAIRS.length - 1}), e = min((t >> 8) & 15, ${EYES.length - 1}); TN = (h == OWNTINT ? 0. : 1.) + (e == OWNEYES ? 0. : 2.) + (s == 0 ? 0. : 4.); TA = HAIR0[h]; TB = HAIR1[h]; TC = HAIR2[h]; TD = HAIR3[h];
#if TONES == 3
  TA = EYETONE[e];
#endif
  TK = SKINTONE[s]; TN += SKINDEEP[s]*.5; }
#endif
`;
export const TONES_FRAG = `#ifdef TONES
flat varying vec3 TA, TB, TC, TD, TK; flat varying float TN;
#if TONES == 2
uniform sampler2D tTone;
#endif
vec3 strand(vec3 c){ float t = clamp((dot(c, vec3(.30, .55, .15)) - HAIRLO)/(HAIRHI - HAIRLO), 0., 1.06)*3.; return t < 1. ? mix(TA, TB, t) : t < 2. ? mix(TB, TC, t - 1.) : mix(TC, TD, t - 2.); }
/** c: the painted colour as it is in the picture, u: where */
vec3 toned(vec3 c, vec2 u){ float n = floor(TN), deep = fract(TN)*2.; bool hair = mod(n, 2.) > .5, eyes = mod(floor(n/2.), 2.) > .5, skin = n > 3.5;
#if TONES == 1
  return hair && u.y < .498 ? strand(c) : c;      // below: bands, beads and cords
#elif TONES == 3
  if (!eyes) return c; vec2 d = u - IRIS.xy; float k = smoothstep(IRIS.z, IRIS.z*.90, length(d)), l = dot(c, vec3(.30, .55, .15)), shine = smoothstep(.72, .86, min(c.r, min(c.g, c.b))); return mix(c, TA*l/IRISMID, k*(1. - shine));
#else
  if (!hair && !skin) return c; vec3 m = texture2D(tTone, u).rgb, k = c;
  // stubble is a glaze: first off with the old one, at the end on with the new one
  vec3 thin = 1. - m.g*vec3(.43, .53, .56); if (skin) { vec3 b = k/thin; k = b*TK*pow(max(b, .02)/vec3(.80, .56, .41), vec3(deep - 1.))*thin; k = mix(c, k, m.b); }
  if (hair) { vec3 g = 1. - clamp(.22 + 1.15*TB, 0., 1.); k = mix(k*(1. - m.g*g)/thin, strand(c), m.r); }
  return clamp(k, 0., 1.);
#endif
}
#endif
`;
