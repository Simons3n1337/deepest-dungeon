// barber.js   how somebody looks: the rows one chooses it with (here and where a character is made, creator.js), and the page "Character" of the menu with your own head beside it. For both pages.
// How many there are: shared/hair.js; shapes and names of the hair: public/hair_<m|f>.json; colours: tones.js, faces and marks: visage.js
import { figure } from "./figure.js"; import { HAIR, BEARDS, LOOK, groomed } from "./shared/hair.js"; import { FACES, MARKS } from "./visage.js"; import { ROW, swatch, SKINS, HAIRS, EYES } from "./tones.js";
const HEAD = { m: [.10, 1.32], f: [.10, 1.20] }, num = v => v === null || v === undefined || v === "" ? undefined : +v;
/** the look this browser remembers for him or her: each has their own, only the beard is his alone */
export const kept = (sex, saved) => groomed(sex, Object.fromEntries(LOOK.map(k => [k, num(saved(k === "beard" ? k : `${k}-${sex}`))])));
export const remember = (sex, g, keep) => { for (const k of LOOK) keep(k === "beard" ? k : `${k}-${sex}`, String(g[k])); };
const PICK = [["skin", "Skin"], ["face", "Face"], ["eyes", "Eyes"], ["hair", "Hair"], ["tint", "Hair colour"], ["beard", "Beard"], ["mark", "Marks"]], NAMES = { skin: SKINS, tint: HAIRS, eyes: EYES };
/** the rows. get() -> { sex, hair, beard, skin, tint, eyes, face, mark }, set(k, n): one of them was chosen. paint() after anything else has changed it */
export function rows(root, { crowd, get, set, id = "" }) {
  const R = {}; for (const [k, text] of PICK) { const e = document.createElement("div"); e.className = NAMES[k] ? "pick dots" : "pick"; e.dataset.k = k; if (id) e.id = id + k; e.setAttribute("role", "group"); e.setAttribute("aria-label", text);
    e.innerHTML = `<b>${text}</b>` + (NAMES[k] ? `<span>${ROW[k].map(n => `<button type="button" data-n="${n}" aria-label="${NAMES[k][n - 1][0]}" title="${NAMES[k][n - 1][0]}" style="--c:${swatch[k](n)}"></button>`).join("")}</span>` : `<button type="button" class="btn" data-go="-1" aria-label="The one before">‹</button><output></output><button type="button" class="btn" data-go="1" aria-label="The next one">›</button>`);
    for (const b of e.querySelectorAll("button")) b.addEventListener("click", () => { const g = get(), most = { hair: HAIR[g.sex], beard: BEARDS, face: FACES[g.sex].length, mark: MARKS[g.sex].length }[k]; set(k, b.dataset.n ? +b.dataset.n : (g[k] - 1 + +b.dataset.go + most) % most + 1); }); root.append(R[k] = e); }
  const name = (g, k) => k === "face" ? FACES[g.sex][g.face - 1][0] : k === "mark" ? MARKS[g.sex][g.mark - 1] : crowd.kinds[g.sex].styles?.[k === "hair" ? "styles" : "beards"].find(q => q.n === g[k])?.name ?? g[k];
  return { R, paint() { const g = get(); for (const k of ["face", "hair", "beard", "mark"]) R[k].querySelector("output").textContent = name(g, k); R.beard.hidden = g.sex !== "m"; for (const k in NAMES) for (const b of R[k].querySelectorAll("button")) b.setAttribute("aria-pressed", +b.dataset.n === g[k]); } };
}
/** puts a look on a person who is already there */
export const put = (p, g) => { p.hair(g.hair).grow(g.beard); p.dye = {}; p.colours(g); return p; };
export function barber({ M, scene, crowd, me, net, ground, saved, keep }) {
  const page = M.root.querySelector("#page-you"), fig = figure({ scene, crowd, ground, head: HEAD }); let beard = kept("m", saved).beard, shown = false; page.querySelector(".who").append(fig.canvas); fig.canvas.setAttribute("role", "img"); fig.canvas.setAttribute("aria-label", "You. Pull to turn");
  const now = () => ({ ...me.locks, beard }), L = rows(page.querySelector(".looks"), { crowd, get: () => ({ sex: me.sex, ...now() }), set: (k, n) => { wear({ ...now(), [k]: n }); say(); }, id: "my-" });
  function wear(g) { beard = g.beard; put(me, g); remember(me.sex, g, keep); paint(); }
  function paint() { L.paint(); if (!shown) return; const r = page.querySelector(".who").getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1)*1.25; if (r.width > 1) fig.show({ who: "you" + me.sex, sex: me.sex, ...now(), wear: { ...me.gear } }, Math.round(r.width*q), Math.round(r.height*q)); }
  const say = () => net?.say({ type: "look", sex: me.sex, ...now() });
  M.you = on => { shown = on; if (on) paint(); else fig.hide(); };
  wear(kept(me.sex, saved));
  return { fig, now, wear, /** man and woman were switched: each keeps a look of their own */ swapped() { wear({ ...kept(me.sex, saved), beard }); say(); }, /** the server knows who you are */ truth(u) { wear(groomed(me.sex, u)); }, step(dt) { fig.step(dt); } };
}
