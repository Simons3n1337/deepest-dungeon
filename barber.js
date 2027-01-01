// barber.js   your hair and beard: the choice in the menu under "Character", with your own head beside it. For both pages. How many there are: shared/hair.js; names and shapes: public/hair_<m|f>.json
import { figure } from "./figure.js"; import { HAIR, BEARDS, groomed } from "./shared/hair.js";
const HEAD = { m: [.10, 1.32], f: [.10, 1.20] };
export function barber({ M, scene, crowd, me, net, ground, saved, keep }) {
  const page = M.root.querySelector("#page-you"), rows = Object.fromEntries(["hair", "beard"].map(k => [k, page.querySelector("#" + k)])), fig = figure({ scene, crowd, ground, head: HEAD }), name = (k, n) => crowd.kinds[me.sex].styles?.[k === "hair" ? "styles" : "beards"].find(q => q.n === n)?.name ?? n;
  let beard = groomed("m", { beard: +saved("beard") }).beard, shown = false; page.querySelector(".who").append(fig.canvas); fig.canvas.setAttribute("role", "img"); fig.canvas.setAttribute("aria-label", "You. Pull to turn");
  const now = () => ({ hair: me.locks.hair, beard });
  function wear(g) { beard = g.beard; me.hair(g.hair).grow(beard); keep("hair-" + me.sex, String(g.hair)); keep("beard", String(beard)); paint(); }
  function paint() { const g = now(); rows.hair.querySelector("output").textContent = name("hair", g.hair); rows.beard.querySelector("output").textContent = name("beard", beard); rows.beard.hidden = me.sex !== "m"; if (!shown) return; const r = page.querySelector(".who").getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1)*1.25; if (r.width > 1) fig.show({ who: "you" + me.sex, sex: me.sex, ...g, wear: { ...me.gear } }, Math.round(r.width*q), Math.round(r.height*q)); }
  const say = () => net?.say({ type: "look", sex: me.sex, ...now() });
  for (const k in rows) for (const b of rows[k].querySelectorAll("button")) b.addEventListener("click", () => { const most = k === "hair" ? HAIR[me.sex] : BEARDS, g = now(); g[k] = (g[k] - 1 + +b.dataset.go + most) % most + 1; wear(g); say(); });
  M.you = on => { shown = on; if (on) paint(); else fig.hide(); };
  wear(groomed(me.sex, { hair: +saved("hair-" + me.sex), beard }));
  return { fig, now, /** man and woman were switched: each keeps a hairstyle of their own */ swapped() { wear(groomed(me.sex, { hair: +saved("hair-" + me.sex), beard })); say(); }, /** the server knows who you are */ truth(u) { wear(groomed(me.sex, u)); }, step(dt) { fig.step(dt); } };
}
