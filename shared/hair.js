// Hairstyles and beards: how many there are, for page and server. Their shapes and names: public/hair_<m|f>.json (chars.js); tests/hair.test.js compares the two
export const HAIR = { m: 8, f: 10 }, BEARDS = 9;
const fits = (n, most) => Number.isInteger(n) && n >= 1 && n <= most;
/** what somebody of this sex may wear: the wish if it exists, else what they had, else the first. She keeps the number of a beard too, it shows when he is back */
export const groomed = (sex, wish, had = {}) => ({ hair: fits(wish?.hair, HAIR[sex]) ? wish.hair : fits(had.hair, HAIR[sex]) ? had.hair : 1, beard: fits(wish?.beard, BEARDS) ? wish.beard : fits(had.beard, BEARDS) ? had.beard : 1 });
/** the round portrait, or the one under spears */
export const portrait = (sex, hair, beard, foe) => { const s = sex === "f" ? "f" : "m", g = groomed(s, { hair, beard }); return `/ui/face_${foe ? "foe" : "you"}_${s}${g.hair}${s === "m" ? "_" + g.beard : ""}.webp`; };
