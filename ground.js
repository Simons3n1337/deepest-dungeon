// The ground in pieces of 40 m: fine near you, coarser far away. Sea and lake are one sheet each.
import { Mesh, VertexData } from "@babylonjs/core";
const S = 40, STEPS = [1, 2, 4, 8], REACH = [58, 125, 250];
export function ground({ scene, mat, T, clamp, gz, ISLE, land, meta }) {
  const C = Math.ceil(ISLE.n/S), parts = [];
  const build = (i, j, l) => { const x0 = ISLE.x0 + i*S, y0 = ISLE.y0 + j*S, home = !l && x0 < 5 && x0 + S > 0 && y0 < 3 && y0 + S > -3, st = home ? .5 : STEPS[l], n = S/st, p = [], idx = [], W = n + 3;
    for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) { const x = x0 + Math.max(0, Math.min(n, a))*st, y = y0 + Math.max(0, Math.min(n, b))*st, rim = a < 0 || b < 0 || a > n || b > n; p.push(x, gz(x, y) - (rim ? st*1.3 : 0), -y); }
    for (let b = 0; b < W - 1; b++) for (let a = 0; a < W - 1; a++) { const o = b*W + a; idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); }
    const m = new Mesh(`land_${i}_${j}_${l}`, scene), v = new VertexData(); v.positions = new Float32Array(p); v.normals = new Float32Array(p.length).map((_, k) => k % 3 === 1 ? 1 : 0); v.indices = n > 200 ? new Uint32Array(idx) : idx; v.applyToMesh(m); m.material = land; m.isPickable = false; m.freezeWorldMatrix(); m.setEnabled(false); return m; };
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = ISLE.x0 + i*S, y = ISLE.y0 + j*S; let top = -99; for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) top = Math.max(top, gz(x + a*5, y + b*5)); if (top > ISLE.sea - 5) parts.push({ i, j, x, y, m: [], on: null }); }
  const sheet = (name, z, x, y, hx, hy, which) => { const m = new Mesh(name, scene), v = new VertexData(), n = 24, p = [], idx = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) p.push(x + (a/n*2 - 1)*hx, z, -(y + (b/n*2 - 1)*hy)); for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const o = b*(n + 1) + a; idx.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); }
    v.positions = p; v.indices = idx; v.applyToMesh(m); const w = m.material = mat(name, [], { tDeep: clamp(T("l_d.png")), tSky: T("sky.png", false), skyMax: meta.sky, which }, "water"); w.needAlphaBlending = () => true; w.disableDepthWrite = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); return m; };
  const waters = [sheet("sea", ISLE.sea, 14, 240, 900, 900, 0), sheet("lake", ISLE.mere.z, ISLE.mere.x, ISLE.mere.y, 46, 36, 1)];
  let budget = 0; const see = (ex, ey) => { budget = 3; for (const c of parts) { const d = Math.hypot(Math.max(c.x - ex, ex - c.x - S, 0), Math.max(c.y - ey, ey - c.y - S, 0)); let l = d < REACH[0] ? 0 : d < REACH[1] ? 1 : d < REACH[2] ? 2 : 3; if (!c.m[l]) { if (budget-- > 0 || !c.on) c.m[l] = build(c.i, c.j, l); else continue; } const m = c.m[l]; if (m !== c.on) { c.on?.setEnabled(false); m.setEnabled(true); c.on = m; } } };
  return { see, waters, parts };
}
