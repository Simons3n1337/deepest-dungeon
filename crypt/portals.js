// The portal is the hole in the carved frame. A ring is wider at eye
// level than at its feet. Each doorway keeps both directions in the graph.
import { C } from './solids.js';
export function portals(P, side, carved) {
  const links=P.rooms.map(()=>[]), mouths=new Map();
  for (const part of carved?.parts ?? []) {
    if (!part.mouth?.length) continue;
    const w=Math.max(...part.mouth.map(p=>p[1]));
    const h=Math.max(...part.mouth.map(p=>p[0]));
    mouths.set(part.name,[w+.06,h+.06]);
  }
  // Openings without a wall stand side by side and on top of each other.
  // All of them between the same two rooms in one plane are one window.
  const open=new Map();
  for (const d of P.doors) {
    if (d.kind!=='wide') continue;
    const [x,y]=side(d,d.d,0,3), alongX=d.d==='n'||d.d==='s';
    const id=[Math.min(d.a,d.b),Math.max(d.a,d.b),alongX,Math.round(alongX?y:x)].join();
    const u=alongX?x:y, g=open.get(id) ?? {a:d.a,b:d.b,alongX,at:alongX?y:x,u0:u,u1:u,k0:d.k,k1:d.k};
    g.u0=Math.min(g.u0,u); g.u1=Math.max(g.u1,u);
    g.k0=Math.min(g.k0,d.k); g.k1=Math.max(g.k1,d.k);
    open.set(id,g);
  }
  for (const g of open.values()) {
    const Q=[], z0=g.k0*C, z1=(g.k1+1)*C;
    for (const v of [-.6,.6]) for (const u of [g.u0-3.2,g.u1+3.2]) {
      const [x,y]=g.alongX?[u,g.at+v]:[g.at+v,u];
      for (const z of [z0,z1]) Q.push([x,z,-y]);
    }
    const m=(g.u0+g.u1)/2, half=(g.u1-g.u0)/2+3;
    const e={Q,x:g.alongX?m:g.at,y:g.alongX?g.at:m,z:z0,high:z1-z0,half,ux:g.alongX?1:0,uy:g.alongX?0:1};
    links[g.a].push({...e,to:g.b});
    links[g.b].push({...e,to:g.a});
  }
  for (const d of P.doors) {
    if (d.kind==='wide') continue;
    const [width,height]=mouths.get(d.frame) ?? (d.kind==='great'?[2.18,4.5]:[1.35,3.4]);
    const Q=[];
    for (const v of [2.55,3.45]) for (const u of [-width,width]) {
      const [x,y]=side(d,d.d,u,v);
      for (const z of [0,height]) Q.push([x,d.k*C+z,-y]);
    }
    const [x,y]=side(d,d.d,0,3), e={Q,x,y,z:d.k*C};
    links[d.a].push({...e,to:d.b});
    links[d.b].push({...e,to:d.a});
  }
  return links;
}

// Clip the 12 edges to the near plane before dividing by w. A door
// level with the eye but a hall away to one side used to count as an
// opening across the entire screen, making whole unseen rooms draw.
const clip = new Float64Array(24);
const near = .05;
function project(e,V,out) {
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,behind=0;
  function include(x,y,w) {
    const u=x/w,v=y/w;
    x0=Math.min(x0,u); x1=Math.max(x1,u);
    y0=Math.min(y0,v); y1=Math.max(y1,v);
  }
  for(let i=0;i<8;i++){
    const [x,y,z]=e.Q[i], j=i*3;
    const a=clip[j]=V[0]*x+V[4]*y+V[8]*z+V[12];
    const b=clip[j+1]=V[1]*x+V[5]*y+V[9]*z+V[13];
    const w=clip[j+2]=V[3]*x+V[7]*y+V[11]*z+V[15];
    if(w<near)behind++;
    else include(a,b,w);
  }
  if(behind===8) return false;
  if(behind) for(let i=0;i<8;i++) for(let bit=1;bit<=4;bit*=2) {
    if(i&bit)continue;
    const a=3*i,b=3*(i|bit),wa=clip[a+2],wb=clip[b+2];
    if((wa<near)===(wb<near))continue;
    const t=(near-wa)/(wb-wa);
    include(clip[a]+t*(clip[b]-clip[a]),clip[a+1]+t*(clip[b+1]-clip[a+1]),near);
  }
  out[0]=x0; out[1]=y0; out[2]=x1; out[3]=y1;
  return true;
}

export function throughDoors(links,from,home,cx,cy,cz,V) {
  const seen=new Set([from,home]), rect=new Float64Array(4);
  let steps=0;
  function go(r,x0,y0,x1,y1,depth,back) {
    if (steps++>900 || depth>9)return;
    for(const e of links[r]){
      if(e.to===back)continue;
      let a=x0,b=y0,c=x1,d=y1;
      // The trailing camera can straddle the threshold. In that case
      // retain both rooms even when it is looking back through the door.
      const dx=cx-e.x, dy=cy-e.y, along=e.half?Math.max(0,Math.abs(dx*e.ux+dy*e.uy)-e.half):0;
      const far=e.half?Math.hypot(along,dx*e.uy-dy*e.ux):Math.hypot(dx,dy);
      if(far>=1.2 || cz<e.z-.5 || cz>e.z+(e.high??5)) {
        if(!project(e,V,rect))continue;
        a=Math.max(x0,rect[0]); b=Math.max(y0,rect[1]);
        c=Math.min(x1,rect[2]); d=Math.min(y1,rect[3]);
        if(a>=c||b>=d) continue;
      }
      seen.add(e.to);
      go(e.to,a,b,c,d,depth+1,r);
    }
  }
  go(from,-1.02,-1.02,1.02,1.02,0,-1);
  if(from!==home)go(home,-1.02,-1.02,1.02,1.02,7,-1);
  return seen;
}
