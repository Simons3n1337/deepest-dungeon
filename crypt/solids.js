// What you can bump into and stand on, over any number of storeys. Blender-style coordinates: x right, y away, z up. The builder (build.js) fills everything in.
export const C = 6, STEP = .32; export let CELLS = new Map(), SOLIDS = [], GRID = new Map();
// The page has one floor. The server has many at the same time: every question about a floor begins with using(that floor)
export const blank = () => ({ CELLS: new Map(), SOLIDS: [], GRID: new Map() }), using = f => { if (f.SOLIDS !== SOLIDS) ({ CELLS, SOLIDS, GRID } = f); };
const kk = (i, j, k) => i + "," + j + "," + k, ij = (i, j) => i + "," + j, near = (x, y) => GRID.get(ij(Math.round(x/C), Math.round(y/C))) ?? [];
export const cellAt = (x, y, z) => CELLS.get(kk(Math.round(x/C), Math.round(y/C), Math.floor(z/C + 1e-4)));
export const box = (x0, y0, x1, y1, top, base) => ({ x: (x0 + x1)/2, y: (y0 + y1)/2, a: 0, hx: Math.abs(x1 - x0)/2, hy: Math.abs(y1 - y0)/2, top, base }), obb = (x, y, a, hx, hy, top, base) => ({ x, y, a, hx, hy, top, base }), round = (x, y, r, top, base) => ({ x, y, r, top, base });
// Only usable tops support the feet. A bookshelf can be tall enough to
// block the camera and still take a landing from a gallery.
const flatTop = /^(?:shelf|bookcase2?|bookpile|books[12]|crates?[123]?|barrels?|casks|ingots|desk|counter|table2?|bench|stool|chest|cot|bunk|coffin2?|tomb2?)$/;
export function place(s, more) {
  Object.assign(s, more);
  // The bounding top stays conservative for broad-phase rejection.
  // A sloped box stores the two absolute heights along its local X axis.
  if (s.slope) s.top = Math.max(s.slope[0],s.slope[1]);
  s.stand = !!(s.low || s.slope) || (flatTop.test(s.prop) && (s.r ?? Math.min(s.hx,s.hy)) >= .125);
  SOLIDS.push(s);
  const c=Math.abs(Math.cos(s.a??0)), n=Math.abs(Math.sin(s.a??0));
  const ex=(s.r??s.hx*c+s.hy*n)+.7, ey=(s.r??s.hx*n+s.hy*c)+.7;
  for(let i=Math.round((s.x-ex)/C);i<=Math.round((s.x+ex)/C);i++)
    for(let j=Math.round((s.y-ey)/C);j<=Math.round((s.y+ey)/C);j++){
      const key=ij(i,j);
      let list=GRID.get(key);
      if(!list)GRID.set(key,list=[]);
      list.push(s);
      layers.delete(list);
    }
  return s;
}

// A shaft column spans many storeys. Index only the heights a walker or
// a predicted flight visits. Keep references so a gate can open in place.
const layers=new WeakMap(), empty={bodies:[],tops:[]};
function layer(x,y,z){
  const column=near(x,y);
  if(!column.length)return empty;
  let cache=layers.get(column);
  if(!cache)layers.set(column,cache=new Map());
  const k=Math.floor(z/C);
  let group=cache.get(k);
  if(group)return group;
  const lo=k*C,hi=lo+C;
  const bodies=[], tops=[];
  for(const s of column){
    if(!s.eye && s.top>=lo && !(s.base>hi+1.7))bodies.push(s);
    // A landing can be several storeys down. Retain every possible
    // support below us, including the low end of a rising coping.
    if(s.stand && (s.top<=hi || (s.slope && Math.min(...s.slope)<=hi)))tops.push(s);
  }
  tops.sort((a,b)=>b.top-a.top);
  group={bodies,tops};
  cache.set(k,group);
  return group;
}
const A = 2.38, arc = t => { const k = .35, r = 1 + k; return Math.sqrt(Math.max(0, r*r - (Math.min(1, Math.abs(t)) + k)**2))/Math.sqrt(r*r - k*k); }, hv = u => 3.05 + 2.55*arc(u/A), local = (s, x, y) => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return [dx*c + dy*n, dy*c - dx*n, c, n]; };
// a ramp belongs to four cells: two steps along, two storeys; u runs along it from the middle of its lower cell
const unit = t => Math.max(0, Math.min(1, t)), BR = 1.72;
export const NAVE = Object.freeze({ run: 5.05, landing: 1.90, rise: 3, steps: 12, ring: 6.40, inner: 2.05, lift: .095 });
export function naveBand(d) {
  // The band joins the leading edges of the treads. Its first bend is
  // therefore one tread earlier than the end of the smoothed slope.
  const {run,steps,landing,rise,lift} = NAVE;
  const tread = run/steps;
  return lift + rise*(unit((d+tread)/run)+unit((d+tread-run-landing)/run));
}
export function rampHeight(r,u,side=0) {
  const d = u - r.u0;
  if (u<=r.u0) return r.z;
  if (u>=r.u1) return r.z+C;
  if (!r.nave) return r.z + C*unit(d/(r.u1-r.u0));
  const mid = NAVE.rise*(unit(d/NAVE.run) + unit((d-NAVE.run-NAVE.landing)/NAVE.run));
  if (Math.abs(side) <= NAVE.inner-.15) return r.z + mid;
  // Blend over the width of one boot on either side of the change in
  // surface. Ease the first upstand so a runner can enter either way.
  const band = unit((Math.abs(side)-NAVE.inner+.15)/.3)*unit(d/.25);
  return r.z + mid + (naveBand(d)-mid)*band;
}
const slope = (r,x,y) => rampHeight(r, (x-r.x)*r.dx+(y-r.y)*r.dy, (y-r.y)*r.dx-(x-r.x)*r.dy);
// A running character can cover 32 cm in one frame. Advance the support
// height at each horizontal substep. Interpolating the body toward the old
// floor made it drag behind a climb and skip ahead on the descent.
export function followNave(x,y,z,prevX=x,prevY=y,continuous=false) {
  // A continuous coping needs no easing between risers. Follow the
  // same surface in both directions, including after landing mid-frame.
  for(const s of near(x,y)){
    if(!s.slope || s.off)continue;
    const prev=bootTop(s,prevX,prevY);
    // The top landing still supports the heel for the first 10 cm of a
    // descent. Pick up the incline once the heel clears it, otherwise the
    // usual step easing can trail the ramp for the entire flight.
    if(Math.abs(prev-z)>.001 && !(continuous && Math.abs(z-s.top)<.001 &&
       z-prev<=STEP && stepSupport(prevX,prevY,z,prev)===s.top))continue;
    const h=bootTop(s,x,y);
    if(Math.abs(h-z)<=STEP && stepSupport(x,y,z,h)===h)return h;
  }
  const high = Math.floor((z+STEP)/C);
  const i=Math.round(x/C), j=Math.round(y/C);
  const oldI=Math.round(prevX/C), oldJ=Math.round(prevY/C);
  for (let k=high;k>=Math.max(0,high-1);k--) {
    let r=CELLS.get(kk(i,j,k))?.ramp;
    // On the substep over the last riser the destination is already
    // a flat cell. Complete the climb before interpolating on the flat.
    if (!r && (oldI!==i || oldJ!==j)) r=CELLS.get(kk(oldI,oldJ,k))?.ramp;
    if (!r?.nave) continue;
    const side=Math.abs((y-r.y)*r.dx-(x-r.x)*r.dy);
    if(side>r.w) continue;
    const h=slope(r,x,y);
    if(Math.abs(h-z)<=STEP) return h;
  }
  return z;
}
// Boots stop at the rail. The camera must also clear the outer stone lip.
const EYE_DECK=1.98+.15;
function onBridge(c,x,y,width=BR){
  const u=x-c.i*C,v=y-c.j*C,a=Math.abs(u),b=Math.abs(v);
  if(a<width && b<width)return true;
  const Y=v>0?'n':'s',X=u>0?'e':'w';
  const alongY=c.arms[Y],alongX=c.arms[X],wallY=c.lean?.[Y],wallX=c.lean?.[X];
  // The wall stops the player at the outer edge. Continue the strip
  // into a connecting span or a second wall, never across an open end.
  if(a<width && (alongY||wallY))return true;
  if(b<width && (alongX||wallX))return true;
  if(a>=width && b>=width && ((wallY && (alongX||wallX)) || (wallX && alongY)))return true;
  // Only the last course before a door widens. Adjacent deck cells
  // still have open air beside the connecting span.
  return (alongY && b>=2.40 && a<=2.56 && CELLS.get(kk(c.i,c.j+Math.sign(v),c.k))?.r!==c.r) ||
         (alongX && a>=2.40 && b<=2.56 && CELLS.get(kk(c.i+Math.sign(u),c.j,c.k))?.r!==c.r);
}
// Corner order SW, SE, NW, NE. Older decks had all four caps.
const atBridgePost=(c,u,v)=>(c.posts?.[(u>0?1:0)+(v>0?2:0)]??true) &&
  Math.abs(Math.abs(u)-1.95)<.55 && Math.abs(Math.abs(v)-1.95)<.55;
export const HOT = { hot: false };                                       // true when the ground found last was glowing embers
export function ground(x, y, z, up = .55) { HOT.hot = false; const i = Math.round(x/C), j = Math.round(y/C); for (let k = Math.floor((z + up)/C); k >= 0; k--) { const c = CELLS.get(kk(i, j, k)); if (!c) continue; let h = null, hot = false; if (c.ramp) { if (c.k*C === c.ramp.z) {
      const r=c.ramp;
      // The outside strip is part of the lower storey. The boxed
      // breastwork separates it from the climbing lane.
      const side=Math.abs((y-r.y)*r.dx-(x-r.x)*r.dy);
      h=side>(r.out ?? (r.nave ? r.w : Infinity)) ? r.z : slope(r,x,y);
    } } else if (c.f === 1) h = k*C; else if (c.f === 2) h = !c.arms || onBridge(c, x, y) ? k*C : null; else if (c.f === 3) { h = k*C - .32; hot = true; } if (h !== null && h <= z + up) { HOT.hot = hot; return h; } } return -40; }
const topAt = (s,u) => s.slope
  ? s.slope[0] + (s.slope[1]-s.slope[0])*unit(.5+.5*u/s.hx)
  : s.top;

// The boot may overhang the side by ten centimetres. Use the same
// footprint when standing still, taking off and landing.
function bootTop(s,x,y) {
  if(s.r)return (x-s.x)**2+(y-s.y)**2 < (s.r+.1)**2 ? s.top : -Infinity;
  const [u,v]=local(s,x,y);
  return Math.abs(u)<s.hx+.1 && Math.abs(v)<s.hy+.1 ? topAt(s,u) : -Infinity;
}
// A boot that has already cleared a lip can step back onto it while
// descending. Never extend the jump above the apex that was reached.
const airStep=(z,peak=z)=>Math.min(STEP,Math.max(0,peak-z)+.0001);
export function push(p, z, rad, moving=false) {                                        // slide out of anything solid; low things can be stood on
  const up=p.air ? airStep(z,p.vz>0 ? z : p.peak) : STEP;
  for (let k = 0; k < 3; k++) {
    const x=p.x,y=p.y;
    for (const s of layer(x,y,z).bodies) {
      if (s.off || z + 1.7 < s.base) continue;
      const clearance=s.stand ? up : STEP;
      if(z>=s.top-clearance)continue;
      if (s.r) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1e-6, m = s.r + rad; if (d < m) { if(moving&&d<s.r)return true; p.x = s.x + dx/d*m; p.y = s.y + dy/d*m; } continue; }
      const [u, v, c, n] = local(s, p.x, p.y);
      if(s.slope && z>=topAt(s,u)-clearance)continue;
      const cu = Math.max(-s.hx, Math.min(s.hx, u)), cv = Math.max(-s.hy, Math.min(s.hy, v)); let du = u - cu, dv = v - cv, d = Math.hypot(du, dv), nu = u, nv = v; if (d >= rad) continue;
      if(moving&&d<=1e-6)return true;
      if (d > 1e-6) { nu = cu + du/d*rad; nv = cv + dv/d*rad; } else if (s.hx - Math.abs(u) < s.hy - Math.abs(v)) nu = Math.sign(u || 1)*(s.hx + rad); else nv = Math.sign(v || 1)*(s.hy + rad);
      p.x = s.x + nu*c - nv*n; p.y = s.y + nu*n + nv*c;
    }
    // Another pass can only change a contact if the previous pass moved
    // the centre. Almost every sample of a predicted jump is in open air.
    if(p.x===x && p.y===y)break;
  }
}
// A boot can already rest on the next tread while the model is still
// easing upwards. Keep the 32 cm step limit relative to that support.
export function stepSupport(x,y,z,highest=z,up=STEP,px=x,py=y) {
  for (const s of layer(x,y,z+up).tops) {
    if (s.top<=highest) break;
    if (s.off) continue;
    if (s.top>z+up && (!s.slope || (s.slope[0]>z+up && s.slope[1]>z+up))) continue;
    const h=bootTop(s,x,y);
    if(h<=highest)continue;
    // On a descending jump the slope can rise through the feet between
    // positions. Catch a crossing from above, never a jump from below.
    if(h>z+up && !(s.slope && (px!==x || py!==y) && topAt(s,local(s,px,py)[0])<=z+up))continue;
    highest=h;
  }
  return highest;
}
export function floorAt(x,y,z,air=false,px=x,py=y,peak=z) {
  const floor=ground(x,y,z), f=stepSupport(x,y,z,floor,air ? airStep(z,peak) : STEP,px,py);
  HOT.hot=HOT.hot && f===floor;
  return f;
}
// Full-height shell masks include the lintels, rafters and vaults. The
// flight predictor and real jump use the same head clearance.
export function headBlocked(x,y,z,side=false) {
  for(const s of near(x,y)){
    if(s.overhead?.(x-s.x,y-s.y,z+(side ? .58 : 1.71),z+1.71))return true;
  }
  return false;
}
export function blocked(x, y, z) {                                       // for the camera: floors, ceilings, walls, pillars and big things
  const c = cellAt(x, y, z); if (!c) return true; const b = c.k*C, u = x - c.i*C, v = y - c.j*C; if (c.ramp) { const h = slope(c.ramp, x, y), w = c.ramp.w; const side = Math.abs((x-c.ramp.x)*c.ramp.dy - (y-c.ramp.y)*c.ramp.dx);
    const outer=c.ramp.out ?? (c.ramp.nave ? 3.27 : undefined);
    if (z < (outer!==undefined && side>outer ? c.ramp.z : h) + .22) return true;
    if (outer!==undefined && side>w-.14 && side<outer+.13 && z<h+1.39) return true;
    if (c.ramp.tunnel) {
      if (side > .86*w) return true;
      const r = c.ramp;
      if (r.of) {
        // The mason raises the soffit by three courses at a time. Leave
        // space for the camera near both a slab and its vertical return.
        const along = (x-r.x)*r.dx + (y-r.y)*r.dy - r.u0;
        const slabs = Math.max(0, Math.min(8, Math.floor(along*8/(r.u1-r.u0))));
        if (z > r.z + 4.15 + slabs*.75 - .2) return true;
      } else if (z > h + 2.05 + 1.3*arc(side/w) - .2) return true;
    }
  } else if (c.f === 3 ? z < b - .1 : (c.f === 1 || (c.f === 2 && (!c.arms || onBridge(c, x, y, EYE_DECK)))) && z < b + .22) return true;
  // The ribs hang 36 cm below the vault. Allow for the near plane too.
  if (c.roof === "vault" ? z > b + Math.max(hv(u), hv(v)) - .42 : c.roof === "flat" ? z > b + 5.16 : false) return true;
  if(c.arms && z<b+1.42 && atBridgePost(c,u,v))return true;
  const up = c.roof ? null : CELLS.get(kk(c.i, c.j, c.k + 1));
  if(up?.arms && z>b+C-1.55 && (onBridge(up,x,y,EYE_DECK)||(z>b+C-.72 && atBridgePost(up,u,v))))return true;
  return near(x, y).some(s => { if (s.off || s.thin || z > s.top + .1 || z < s.base - .1) return false; if (s.r) return Math.hypot(x - s.x, y - s.y) < s.r + .15; const [u, v] = local(s, x, y); return Math.abs(u) < s.hx + .15 && Math.abs(v) < s.hy + .15 && (!s.slope || z <= topAt(s,u)+.1) && (!s.stone || s.stone(u,v,z)); }); }

// A shallow approach to a buttress follows a short bevel in the walking
// direction. Only steer on actual wall runs. Keep the true colliders for
// stopping, jumping, the camera and every test of a stationary point.
function alongWall(x,y,z,dx,dy,r) {
  const ax=Math.abs(dx),ay=Math.abs(dy),u=Math.max(ax,ay),v=Math.min(ax,ay);
  if(u<1e-8||v>u*.70)return;
  const tx=ax>ay?Math.sign(dx):0,ty=tx?0:Math.sign(dy);
  const cx=Math.round(x/C)*C,cy=Math.round(y/C)*C;
  const nx=ty?Math.sign(dx||x-cx):0,ny=tx?Math.sign(dy||y-cy):0;
  const along=x*tx+y*ty,across=x*nx+y*ny;
  const plane=cx*nx+cy*ny+C/2,depth=plane-.4-r-across;
  if(depth<-.02||depth>1.75)return;
  const nearby=layer(x,y,z).bodies;
  let onWall=false;
  for(const s of nearby){
    if(s.eye||s.off||s.prop||s.r||s.a||s.top<z+1.72||s.base>z+.01)continue;
    const ex=tx?s.hx:s.hy,ey=tx?s.hy:s.hx;
    // A perpendicular pair of short wall slabs forms a doorway.
    // Keep an approach inside the opening exactly on its chosen line.
    if(Math.abs(ex-.4)<.001 && ey<1.6 && Math.abs(along-s.x*tx-s.y*ty)<1.9 &&
       Math.abs(across-cx*nx-cy*ny)<3-2*ey &&
       Math.abs(Math.abs((s.x-cx)*nx+(s.y-cy)*ny)+ey-3)<.001)return;
    if(Math.abs(ey-.4)<.001 && ex>.5 && Math.abs(s.x*nx+s.y*ny-plane)<.01 &&
        Math.abs(s.x*tx+s.y*ty-along)<ex+.001)onWall=true;
  }
  if(!onWall)return;
  let rise=-v;
  for(const s of nearby){
    if(s.off||s.eye||s.slope||s.top<=z+STEP||s.base>z+1.7)continue;
    // Leave oblique props to the usual oriented collision.
    const flip=Math.abs(s.a??0)%Math.PI;
    const cross=Math.abs(flip-Math.PI/2)<.01;
    if(!cross && Math.min(flip,Math.PI-flip)>.01)continue;
    const ex=s.r??((!!tx!==cross)?s.hx:s.hy), ey=s.r??((!!tx!==cross)?s.hy:s.hx);
    const gap=s.x*tx+s.y*ty-along-ex-r;
    if(gap<-(s.r??r)-.02||gap>2.18)continue;
    const h=plane-.4-(s.x*nx+s.y*ny)+ey;
    if(h<.03||h>1.75||h-2*ey>.66)continue;
    // If the player is already in a passable lane behind the object,
    // a bevel toward the room would steer straight into its back.
    if(h-2*ey>=2*r && depth+r<h-ey)continue;
    rise=Math.max(rise,h-depth-Math.max(0,gap-u)/1.2);
  }
  if(rise<=-v+.00001)return;
  const d2=dx*dx+dy*dy,m=Math.min(rise,.67*Math.sqrt(d2));
  const f=Math.min(u,Math.sqrt(Math.max(0,d2-m*m)));
  const px=x+tx*f-nx*m,py=y+ty*f-ny*m;
  if(ground(px,py,z,STEP)<z-STEP||HOT.hot)return;
  return {x:px,y:py};
}
// A falling body can meet the side of a roof or a rock where it already
// stands. Projecting each box independently can push it through the next
// wall. In this rare case find the shortest clear exit on this side.
// Work in each obstacle's axes. Clip slopes at the same height as push.
const EXIT_RADIUS=2.8;
function exitObstacles(x,y,z,r,p) {
  const up=p.air ? airStep(z,p.vz>0 ? z : p.peak) : STEP;
  const seen=new Set(), hits=[];
  for(const i of [-EXIT_RADIUS,EXIT_RADIUS])for(const j of [-EXIT_RADIUS,EXIT_RADIUS]){
    for(const s of layer(x+i,y+j,z).bodies){
      if(seen.has(s)||s.off||z+1.7<s.base)continue;
      seen.add(s);
      const h=z+(s.stand ? up : STEP);
      if(h>=s.top)continue;
      if(s.r){
        const u=x-s.x,v=y-s.y,dist=Math.hypot(u,v);
        if(dist<s.r+r+EXIT_RADIUS)hits.push({u,v,rad:s.r+r,gap:dist-s.r});
        continue;
      }
      const [u,v,c,n]=local(s,x,y);
      let lo=-s.hx-r,hi=s.hx+r;
      if(s.slope && h>=Math.min(...s.slope)){
        const [a,b]=s.slope, cut=s.hx*(2*(h-a)/(b-a)-1);
        if(a<b)lo=cut; else hi=cut;
      }
      const du=u-Math.max(-s.hx,Math.min(s.hx,u));
      const dv=v-Math.max(-s.hy,Math.min(s.hy,v));
      const gap=Math.max(Math.hypot(du,dv),lo+r-u,u-hi+r);
      if(gap<r+EXIT_RADIUS)hits.push({u,v,c,n,lo,hi,b:s.hy+r,gap,du,dv});
    }
  }
  return hits;
}

// Intersect a ray with expanded boxes and circles. The exit of every
// containing obstacle must precede the entry into any other one.
function exitDistance(hits,dx,dy,r){
  let out=0,stop=EXIT_RADIUS;
  for(const a of hits){
    let enter,leave;
    const {u,v,gap}=a;
    if(a.rad){
      const t=-(u*dx+v*dy),q=a.rad*a.rad-(u*dy-v*dx)**2;
      if(q<=0)continue;
      const d=Math.sqrt(q);
      enter=t-d;leave=t+d;
      if(gap>0 && gap<r && t>1e-8)return Infinity;
    }else{
      const du=dx*a.c+dy*a.n,dv=dy*a.c-dx*a.n;
      // A ray tangent to the screen must be able to run along it.
      if((u<=a.lo+1e-7&&du<=1e-9)||(u>=a.hi-1e-7&&du>=-1e-9)||
         (v<=-a.b+1e-7&&dv<=1e-9)||(v>=a.b-1e-7&&dv>=-1e-9))continue;
      const t=du||1e-15,w=dv||1e-15;
      enter=Math.max(((t>0?a.lo:a.hi)-u)/t,((w>0?-a.b:a.b)-v)/w);
      leave=Math.min(((t>0?a.hi:a.lo)-u)/t,((w>0?a.b:-a.b)-v)/w);
      if(enter>=leave)continue;
      // Rounded corners and partial contacts. Never move deeper into
      // an adjacent face just because the shoulder already brushes it.
      if(enter<0 && gap>0 && a.du*du+a.dv*dv< -1e-8)return Infinity;
    }
    if(leave<=0)continue;
    if(enter>=-1e-7)stop=Math.min(stop,Math.max(0,enter));
    else out=Math.max(out,leave);
    if(out>stop+1e-7)return Infinity;
  }
  return out>0 && out<=stop+1e-7 ? out : Infinity;
}

function unstick(p,x,y,z,r,dt,previous){
  const hits=exitObstacles(x,y,z,r,p);
  if(!hits.some(a=>a.gap<r-1e-7))return false;
  let best=Infinity,dx,dy;
  const tryWay=(u,v)=>{
    const d=exitDistance(hits,u,v,r);
    if(d<best){best=d;dx=u;dy=v}
  };
  if(previous)tryWay(previous.dx,previous.dy);
  if(!isFinite(best)){
    for(let i=0;i<32;i++)tryWay(Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16));
  }
  if(!isFinite(best)){p.sealed=true;return true}
  const dist=Math.min(4*dt,best);
  p.x=x+dx*dist;p.y=y+dy*dist;
  if(dist<best)p.escape={x:p.x,y:p.y,dx,dy};
  return true;
}
export function slide(p,z,r,x,y,dt=0) {
  const dx=p.x-x,dy=p.y-y,prev=p.escape;
  p.sealed=false;
  if(prev){
    p.escape=null;
    if(prev.x===x && prev.y===y && dt>0){
      p.x=x;p.y=y;
      if(unstick(p,x,y,z,r,dt,prev))return;
      p.x+=dx;p.y+=dy;
    }
  }
  const guided=!p.air&&alongWall(x,y,z,dx,dy,r);
  if(guided){p.x=guided.x;p.y=guided.y}
  const inside=push(p,z,r,dt>0);
  const ax=p.x-x,ay=p.y-y,d2=ax*ax+ay*ay;
  if(inside || (d2>r*r && Math.sqrt(d2)>r+Math.sqrt(dx*dx+dy*dy)+1e-8)){
    p.x=x;p.y=y;
    if(dt>0)unstick(p,x,y,z,r,dt);
  }
}
