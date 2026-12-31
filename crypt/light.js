import { spreadFeet } from './contact.js';
import { onTripod } from './hearth.js';
import { districts } from "./districts.js";
// Light of a dungeon: every lamp has its own plan of what it can see, every cell a short list of the lamps that reach it, and one plan per storey of how dark things make the floor. District colours and shadow levels are calculated once for each room.
import { C, SOLIDS, floorAt } from "./solids.js"; import { key, DIRS } from "./architect.js"; export const TILE = 80, ROWN = 32;
export function lightup({ scene, RawTexture, RawTexture2DArray, Texture, Constants, P, rooms, cell, lamps, blocks, at, kinds, SHEET }) {
  // These plans have a single continuous floor. A high lantern, a roof
  // or a jumping character still belongs to the same light list.
  const terrain = P.early ? P.H : null;
  if (terrain) lamps = lamps.map(l => l.kf ? {...l, kf:0} : l);
  const mode = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get("light");
  // The hearth shares the forge mesh and a chandelier can be brighter.
  // Only a tagged lamp can set the room's firelight. Leave other lamps,
  // their visibility and the eight entries in each cell unchanged.
  const fires = new Map();
  if (mode!=='flat' && mode!=='old') {
    for (const l of lamps) if (l.fireplace && l.k>(fires.get(l.r)?.k??0)) fires.set(l.r,l);
    if (fires.size) lamps = lamps.map(l=>fires.get(l.r)===l
      ? {...l, col:[l.col[0]*1.09,l.col[1],l.col[2]*.91]} : l);
  }
  // ---- light: every lamp has its own plan of what it can see, every cell a short list of the lamps that reach it
  // Keep the smaller visibility atlas on ordinary layouts.
  const columns = lamps.length <= 625 ? 25 : ROWN;
  const N = TILE*columns, canvas = new OffscreenCanvas(N, N), g = canvas.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, N, N); const vis = (() => { for (const L of lamps) { const ox = (L.no % columns)*TILE, oy = Math.floor(L.no/columns)*TILE, R = L.reach, m = TILE/(2*R), near = (blocks.get(L.kf) ?? []).filter(b => b[0] < L.x + R && b[2] > L.x - R && b[1] < L.y + R && b[3] > L.y - R).map(b => { const e = Math.min(.15, (b[2] - b[0])/3, (b[3] - b[1])/3); return [b[0] + e, b[1] + e, b[2] - e, b[3] - e]; }); L.near = near; let n = 5, pts = [0, 1, 2, 3, 4].map(k => [L.x + Math.cos(k*1.2566)*.22, L.y + Math.sin(k*1.2566)*.22]).filter(([x, y]) => !near.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3])); if (!pts.length) pts = [[L.x, L.y]]; if (L.wide) pts = pts.slice(0, 3); n = pts.length;
      g.save(); g.beginPath(); g.rect(ox, oy, TILE, TILE); g.clip(); g.globalCompositeOperation = "lighter"; g.fillStyle = `rgb(${Math.ceil(255/n)},0,0)`; const X = x => ox + (x - L.x + R)*m, Y = y => oy + (R - (y - L.y))*m; for (const [px, py] of pts) { g.beginPath(); for (const b of near) { const co = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; const poly = Q => { let s = 0; for (let k = 0; k < Q.length; k++) { const a = Q[k], e = Q[(k + 1) % Q.length]; s += a[0]*e[1] - e[0]*a[1]; } if (s < 0) Q.reverse(); Q.forEach((q, k) => k ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.closePath(); }; poly([...co]); for (let k = 0; k < 4; k++) { const a = co[k], e = co[(k + 1) % 4], far = ([x, y]) => { const dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1e-6; return [x + dx/l*R*3, y + dy/l*R*3]; }; poly([a, e, far(e), far(a)]); } } g.fill("nonzero"); } g.restore(); } return g.getImageData(0, 0, N, N).data; })(); const VI = new Uint8Array(N*N); for (let q = 0; q < N*N; q++) VI[q] = 255 - vis[q*4];
  const tex = (data, w, h, fmt, type, mode) => { const t = new RawTexture(data, w, h, fmt, scene, false, false, mode, type); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t; }, tVis = tex(VI, N, N, Constants.TEXTUREFORMAT_R, Constants.TEXTURETYPE_UNSIGNED_BYTE, Texture.BILINEAR_SAMPLINGMODE); const LW = Math.max(2, lamps.length*2), LT = new Float32Array(LW*4); lamps.forEach((L, i) => LT.set([L.at.x, L.at.y, L.at.z, L.reach, ...L.col.map(q => q*L.k), L.size < 0 ? 0 : 1], i*8)); const tLights = tex(LT, LW, 1, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_FLOAT, Texture.NEAREST_SAMPLINGMODE);
  const all = [...P.cells.values()], lo = q => Math.min(...all.map(c => c[q])), hi = q => Math.max(...all.map(c => c[q])), i0 = lo("i"), i1 = hi("i"), j0 = lo("j"), j1 = hi("j"), nx = i1 - i0 + 1, ny = j1 - j0 + 1, nk = hi("k") + 3, gx = i0*C - 3, gz = -(j1*C + 3), CT = new Float32Array(nx*2*ny*nk*4).fill(-1), lists = new Map(), byCell = new Map(); for (const L of lamps) { const i = Math.round(L.x/C), j = Math.round(L.y/C), n = Math.ceil(L.reach/C); for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) { const id = a + "," + b; if (!byCell.has(id)) byCell.set(id, []); byCell.get(id).push(L); } }
  let full = 0; const lost = []; const seeing = (c, L) => { let s = 0, tot = 0; const zc = c.k*C + 1.2; for (let a = -3; a <= 3; a += 1.5) for (let b = -3; b <= 3; b += 1.5) { const x = c.i*C + a*.96, y = c.j*C + b*.96, dx = x - L.x, dy = y - L.y, u = Math.floor((dx/L.reach*.5 + .5)*TILE), v = Math.floor((.5 - dy/L.reach*.5)*TILE), dz = Math.max(0, c.k*C - L.z, L.z - (c.k + 1)*C), d = Math.hypot(dx, dy, dz); if (u < 0 || v < 0 || u >= TILE || v >= TILE || d > L.reach) continue; let w = VI[(Math.floor(L.no/columns)*TILE + v)*N + (L.no % columns)*TILE + u]/255; if (w < .02) continue;
      if (c.k !== L.kf) for (let m = Math.min(c.k, L.kf) + 1; m <= Math.max(c.k, L.kf); m++) { const zt = c.k > L.kf ? c.k*C + 3 : c.k*C + 2, t = (m*C - L.z)/(zt - L.z), e = cell(Math.round((L.x + dx*t)/C), Math.round((L.y + dy*t)/C), m); if (e ? (e.f !== 0 && !e.arms) : true) { w = 0; break; } } s = Math.max(s, w*L.k/(1 + d*d)*(1 - (d/L.reach)**4)); } return s; };
  for (let k = 0; k < nk; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = cell(i, j, k), top = c ? null : [cell(i, j, k - 1), cell(i, j, k - 2)].find(e => e && rooms[e.r].kind === "shaft"); if (!c && !top) continue; const q = []; for (const L of byCell.get(i + "," + j) ?? []) { const r = (c ?? top).r; if (L.wide ? L.r !== r : (c?.k !== L.kf && L.r !== r)) continue; const s = c ? seeing(c, L) : L.wide ? L.k/(1 + Math.hypot(i*C - L.x, j*C - L.y, k*C - L.z)**2) : 0; if (s > .006) q.push([s, L]); } q.sort((a, b) => b[0] - a[0]); if (q.length > 8) { full++; const cut = q.slice(8).reduce((t, e) => t + e[0], 0), all = q.reduce((t, e) => t + e[0], 0); if (cut > all*.05) lost.push([cut/all, i, j, k]); } const l = q.slice(0, 8).map(e => e[1]); lists.set(key(i, j, k), l); l.forEach((L, n) => { CT[((k*ny + (j1 - j))*nx*2 + (i - i0)*2)*4 + n] = L.no; }); }
  const openings=joinLights(all,P,cell,lists,CT,nx,ny,i0,j1);
  const tCells = tex(CT, nx*2, ny*nk, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_FLOAT, Texture.NEAREST_SAMPLINGMODE);
  // darkness that gathers along walls (red) and under everything that stands there (green, baked from its real shape: shape.py floorshade), one plan for every storey
  const W = nx*C + 2, H = ny*C + 2, px = Math.min(18, 2048/Math.max(W, H), Math.sqrt(26e6/(W*H*nk))), sw = Math.ceil(W*px), sh = Math.ceil(H*px), SH = new Uint8Array(sw*sh*nk*2).fill(255);
  const feet=spreadFeet(SHEET,kinds,at);
  // The throne and its lamps stand on a solid dais. The floor beneath
  // is covered, so its green channel can carry their footprints too.
  const raised=new Map((at.throne??[]).map(e=>[e.r,e.z-rooms[e.r].k*C]));
  { const cv = new OffscreenCanvas(sw, sh), c = cv.getContext("2d", { willReadFrequently: true }), SX = x => (x - gx + 1)*px, SY = y => (-y - gz + 1)*px, stand = Array.from({ length: nk }, () => []);
    for (const [name, L] of Object.entries(at)) {
      const q = kinds[name==="bowl"?"brazier":name]?.shade;
      if (!q)continue;
      for(const e of L){
        const k=terrain ? 0 : Math.round(e.z/C);
        if(k<0 || k>=nk || e.lie)continue;
        const dz=e.z-(terrain ? terrain.ground(e.x,e.y) : k*C);
        const onStage=raised.has(e.r) && k===rooms[e.r].k && Math.abs(dz-raised.get(e.r))<.025;
        if(Math.abs(dz)<.25 || onStage)stand[k].push([q, name==="bowl" ? onTripod(e) : e]);
        // In single-level plans the spare layer is the stencil for
        // objects standing on the scaffold, altar or a stone slab.
        else if(terrain && dz>0 && Math.abs(e.z-floorAt(e.x,e.y,e.z))<.10)stand[1].push([q,e]);
      }
    }
    const take = (o, ch) => { const D = c.getImageData(0, 0, sw, sh).data; for (let q = 0; q < sw*sh; q++) SH[(o + q)*2 + ch] = D[q*4]; }, clean = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.filter = "none"; c.fillStyle = "#fff"; c.fillRect(0, 0, sw, sh); };
    for (let k = 0; k < (terrain ? 2 : nk); k++) { const B = blocks.get(k) ?? [], o = k*sw*sh;
      if (B.length) { clean(); for (const [blur, a, grow] of [[.55, .55, .05], [.16, .65, .02]]) { c.filter = `blur(${Math.max(.6, blur*px)}px)`; c.fillStyle = `rgba(0,0,0,${a})`; c.beginPath(); for (const b of B) c.rect(SX(b[0] - grow), SY(b[3] + grow), (b[2] - b[0] + 2*grow)*px, (b[3] - b[1] + 2*grow)*px); c.fill(); } take(o, 0); }
      if (stand[k].length || (terrain && k===0)) {
        clean();
        if (terrain && k===0) groundContacts(c,terrain,SX,SY,px);
        c.setTransform(1,0,0,1,0,0);
        c.globalCompositeOperation = "multiply";
        for (const [[ax, ay, w, h, x0, y1, st], e] of stand[k]) { const co = Math.cos(e.a), n = Math.sin(e.a), m = px*(e.s ?? 1); c.setTransform(m*st*co, -m*st*n, m*st*n, m*st*co, SX(e.x) + m*(x0*co - y1*n), SY(e.y) - m*(x0*n + y1*co)); c.drawImage(feet, ax, ay, w, h, 0, 0, w, h); }
        take(o, 1);
      }
    }
  }
  const pixels = terrain ? shadeOnSlope(SH,sw,sh,gx,gz,px,terrain) : SH;
  const tShade = new RawTexture2DArray(pixels, sw, sh, terrain ? 1 : nk,
    terrain ? Constants.TEXTUREFORMAT_RGBA : Constants.TEXTUREFORMAT_RG, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE); tShade.wrapU = tShade.wrapV = Texture.CLAMP_ADDRESSMODE;
  const district = districts({rooms, fires, all, lists, VI, ROWN:columns, TILE, SH, px, sw, sh, gx, gz, nx, ny, nk, i0, j1, mode, terrain});
  // District alpha is zero outside a cell and 1 + platform height inside.
  for(const [id,h] of raised)for(const c of rooms[id].cells){
    if(c.k===rooms[id].k)district.atlas[((c.k*ny+j1-c.j)*nx+c.i-i0)*4+3]=1+h;
  }
  // The low two bits and fraction retain the platform code. Higher
  // bits identify edges where stone can sample right up to the join.
  for(let i=0;i<openings.length;i++)district.atlas[4*i+3]+=4*openings[i];
  const tDistrict = tex(district.atlas, nx, ny*nk, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_FLOAT, Texture.NEAREST_SAMPLINGMODE);
  return { shadowChoices:(x,y,z)=>shadowChoices(lists,x,y,z,!!terrain), district, tDistrict, lists, full, lost, tVis, tLights, tCells, tShade, cells: all, grid: { x: gx, y: gz, z: nx, w: ny }, shade4: { x: gx - 1, y: gz - 1, z: sw/px, w: sh/px }, dim: L => { LT.fill(0, L.no*8 + 4, L.no*8 + 7); tLights.update(LT); } }; }

// Full scale of the blue byte in the early floor texture, in metres.
// The top of an exit stair can exceed the 6 m storey spacing.
export const EARLY_HEIGHT_RANGE = 10;

// A single RGBA layer replaces the stack of RG layers here. Blue stores
// the floor height and alpha the raised imprint. Floors are piecewise
// planes, so sample at about 30 cm and interpolate to the contact pixels.
function shadeOnSlope(src,w,h,gx,gz,px,H) {
  const step=Math.max(1,Math.round(px*.30)), n=Math.ceil(w/step)+1;
  const out=new Uint8ClampedArray(w*h*4);
  let row=new Float32Array(n), next=row.slice();
  function line(a,j){
    for(let i=0;i<n;i++)a[i]=H.ground(gx-1+(i*step+.5)/px,1-gz-(j+.5)/px)*255/EARLY_HEIGHT_RANGE;
  }
  line(next,0);
  for(let y=0;y<h;y++){
    if(y%step===0){[row,next]=[next,row];line(next,y+step);}
    const fy=(y%step)/step;
    for(let x=0;x<w;x++){
      const i=Math.floor(x/step),fx=(x%step)/step,p=y*w+x;
      const a=row[i]*(1-fx)+row[i+1]*fx, b=next[i]*(1-fx)+next[i+1]*fx;
      out[4*p]=src[2*p]; out[4*p+1]=src[2*p+1];
      out[4*p+2]=a*(1-fy)+b*fy; out[4*p+3]=src[(p+w*h)*2+1];
    }
  }
  return new Uint8Array(out.buffer);
}

// The posts, carts and standing stones are built into the shell mesh.
// Their cross sections at ground level supply the missing footprints.
// Skip walls, floors, the platform overhead and props with baked masks.
function groundContacts(c,H,SX,SY,px){
  c.save();
  c.beginPath();
  for(const s of SOLIDS){
    if(s.eye || s.slope || s.prop)continue;
    const floor=H.ground(s.x,s.y);
    if(s.top<floor+.10 || s.base>floor+.08 || H.field(s.x,s.y)<-.15)continue;
    c.setTransform(px,0,0,-px,SX(s.x),SY(s.y));
    if(s.r){c.moveTo(s.r,0);c.arc(0,0,s.r,0,Math.PI*2);}
    else {c.rotate(s.a);c.rect(-s.hx,-s.hy,2*s.hx,2*s.hy);}
  }
  c.setTransform(1,0,0,1,0,0);
  for(const [blur,amount] of [[.28,.45],[.085,.76]]){
    c.filter='blur('+blur*px+'px)';
    c.fillStyle='rgba(0,0,0,'+amount+')';
    c.fill();
  }
  c.restore();
}

// A shadow map is expensive, so only two lamps cast at once. A lamp
// remains a candidate for a short distance outside every cell that
// lists it. Its distance penalty grows continuously there. Keep the
// nearest such cell for each lamp, including at a four-way corner.
export function shadowChoices(lists,x,y,z,single=false) {
  const i=Math.round(x/C), j=Math.round(y/C), k=single ? 0 : Math.floor(z/C);
  const x0=x-i*C, y0=y-j*C, z0=z-(k+.5)*C;
  const dx=3-Math.abs(x0), dy=3-Math.abs(y0), dz=3-Math.abs(z0);
  const ax=dx<.66?1:0, ay=dy<.66?1:0, az=!single && dz<1?1:0;
  const near=new Map();
  for(let u=0;u<=ax;u++)for(let v=0;v<=ay;v++)for(let w=0;w<=az;w++){
    const t=u*(dx/.66)**2+v*(dy/.66)**2+w*dz*dz;
    if(t>=1)continue;
    const lamps=lists.get(key(i+u*Math.sign(x0),j+v*Math.sign(y0),k+w*Math.sign(z0)));
    if(!lamps)continue;
    for(const l of lamps)if(t<(near.get(l)??1))near.set(l,t);
  }
  const pick=[];
  for(const [l,t] of near){
    const d=Math.hypot(l.x-x,l.y-y,l.z-z)+1.4*t/(1-t);
    let at=0;
    while(at<pick.length && (pick[at].d<d || (pick[at].d===d && pick[at].no<l.no)))at++;
    if(at>=3)continue;
    pick.splice(at,0,{...l,d,fade:1-t});
    if(pick.length>3)pick.pop();
  }
  return pick;
}

export function joinLights(all,P,cell,lists,CT,nx,ny,i0,j1){
  // Store the exact integer light id and eight flags in one float.
  // A light missing from the list across an open edge must fade on the
  // approach. All four cells at a corner must also agree at that point.
  const openings=new Uint8Array(CT.length/8);
  const wide=new Map();
  for(const d of P.doors)if(d.kind==='wide'){
    const [u,v]=DIRS[d.d], a=cell(d.i,d.j,d.k), b=cell(d.i+u,d.j+v,d.k);
    if(!a||!b)continue;
    for(const [from,to] of [[a,b],[b,a]]){
      if(!wide.has(from))wide.set(from,new Set());
      wide.get(from).add(to);
    }
  }
  // A corridor can double back beside itself with a wall between its arms.
  const joined=(a,b)=>{
    if(!a||!b)return false;
    if(a.r!==b.r)return wide.get(a)?.has(b);
    if(!P.rooms[a.r].path)return true;
    const r=a.ramp||b.ramp;
    if(r&&((a.i!==b.i&&r.dx)||(a.j!==b.j&&r.dy)))return true;
    return P.opens.has([key(a.i,a.j,a.k),key(b.i,b.j,b.k)].sort().join('|'));
  };
  for(const {i,j,k} of all){
    const row=(k*ny+j1-j)*nx+i-i0, here=lists.get(key(i,j,k));
    const c=cell(i,j,k);
    const across=(dx,dy)=>{
      const q=cell(i+dx,j+dy,k);
      if(!q)return null;
      if(joined(c,q))return lists.get(key(q.i,q.j,k));
      if(dx&&dy)for(const m of [cell(i+dx,j,k),cell(i,j+dy,k)]){
        if(joined(c,m)&&joined(m,q))return lists.get(key(q.i,q.j,k));
      }
      return null;
    };
    const around=[across(-1,0),across(1,0),across(0,-1),across(0,1),
                  across(-1,-1),across(1,-1),across(-1,1),across(1,1)];
    for(let b=0;b<4;b++)if(around[b])openings[row]|=1<<b;
    for(let n=0;n<here.length;n++){
      let mask=0;
      for(let b=0;b<8;b++)if(around[b]&&!around[b].includes(here[n]))mask|=1<<b;
      CT[row*8+n]+=mask/256;
    }
  }
  return openings;
}
