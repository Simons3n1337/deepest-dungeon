// How somebody looks: face, marks, hairstyle, beard, colours. How many there are, for page and server. Shapes and names of the hair: public/hair_<m|f>.json (chars.js), colours: tones.js, faces and marks: visage.js; tests/hair.test.js compares them
export const HAIR = { m: 8, f: 10 }, BEARDS = 9, SKINS = 8, TINTS = 10, EYES = 6, FACES = 8, MARKS = { m: 11, f: 12 };
/** the colours each was painted with */
export const PAINTED = { m: { skin: 1, tint: 1, eyes: 1 }, f: { skin: 1, tint: 2, eyes: 2 } };
/** everything that belongs to a look, besides man or woman */
export const LOOK = ["hair", "beard", "skin", "tint", "eyes", "face", "mark"];
const MOST = s => ({ hair: HAIR[s], beard: BEARDS, skin: SKINS, tint: TINTS, eyes: EYES, face: FACES, mark: MARKS[s] }), fits = (n, most) => Number.isInteger(n) && n >= 1 && n <= most;
/** what somebody of this sex may wear: the wish if it exists, else what they had, else the first, in the painted colours. She keeps the number of a beard too, it shows when he is back */
export const groomed = (sex, wish, had = {}) => { const s = sex === "m" ? "m" : "f", most = MOST(s); return Object.fromEntries(LOOK.map(k => [k, fits(wish?.[k], most[k]) ? wish[k] : fits(had?.[k], most[k]) ? had[k] : PAINTED[s][k] ?? 1])); };
/** the look of somebody, or of a message about them, and nothing else */
export const lookOf = u => Object.fromEntries(LOOK.filter(k => u[k] !== undefined).map(k => [k, u[k]]));
/** is this somebody with the first face, in the colours of the picture? Then there is a finished portrait */
export const plain = (sex, u) => { const s = sex === "m" ? "m" : "f", g = groomed(s, u); return ["skin", "tint", "eyes", "face", "mark"].every(k => g[k] === (PAINTED[s][k] ?? 1)); };
/** the round portrait, or the one under spears, in the painted colours with the first face (others: faces.js) */
export const portrait = (sex, hair, beard, foe) => { const s = sex === "f" ? "f" : "m", g = groomed(s, { hair, beard }); return `/ui/face_${foe ? "foe" : "you"}_${s}${g.hair}${s === "m" ? "_" + g.beard : ""}.webp`; };
