import { RawTexture, Texture, VertexData } from '@babylonjs/core';

// A horizontal section of the bath is bounded by the actual four corner
// stones. Never paint across the dry strip between two separate pools.
export function splitBaths(tiles,rooms,corners) {
  const baths=[], embers=[], hot=new Set();
  for(const e of tiles) {
    const k=rooms[e.r].kind;
    if(k==='casting'||k==='forge')hot.add(e);else embers.push(e);
  }
  while(hot.size){
    const first=hot.values().next().value, group=[first];
    hot.delete(first);
    for(const a of group)for(const e of hot) {
      if(e.r===a.r && e.z===a.z && Math.abs(e.x-a.x)+Math.abs(e.y-a.y)===6){
        hot.delete(e);group.push(e);
      }
    }
    const bounds=corners.filter(e=>e.r===first.r&&Math.abs(e.z-first.z)<.1&&
      group.some(g=>Math.max(Math.abs(e.x-g.x),Math.abs(e.y-g.y))<3));
    // Keep the original bed for an incomplete kit, never open a hole.
    if(bounds.length!==4){embers.push(...group);continue}
    const X=bounds.map(e=>e.x),Y=bounds.map(e=>e.y);
    const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y);
    baths.push({r:first.r,x:(x0+x1)/2,y:(y0+y1)/2,z:first.z-.32,
      a:0,s:1,w:x1-x0,d:y1-y0});
  }
  return {baths,embers};
}

// Intersect a convex flake with a half-plane. With the site-to-site
// bisectors this gives adjacent plates that cannot cross each other.
function clip(poly,u,v,h){
  const out=[];
  let a=poly.at(-1),d=u*a[0]+v*a[1]-h;
  for(const b of poly){
    const e=u*b[0]+v*b[1]-h;
    if((d<0)!==(e<0)){
      const t=d/(d-e);
      out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
    if(e<0)out.push(b);
    a=b;d=e;
  }
  return out;
}

// Roll a disc inside the convex outline. Its centre follows the sides
// offset inward by its radius. This removes a long point even when two
// neighbouring sides are nearly parallel, keeping the broad edges flat.
function roundPlate(poly,radius){
  for(let r=radius;r>.006;r*=.57){
    let core=poly;
    for(const [i,[x,y]] of poly.entries()){
      const [a,b]=poly.at(i-1),u=y-b,v=a-x,len=Math.hypot(u,v);
      if(len<.00001)continue;
      core=clip(core,u,v,u*x+v*y-r*len);
      if(core.length<3)break;
    }
    if(core.length<3)continue;
    const path=new Path2D();
    const normals=core.map(([x,y],i)=>{
      const [a,b]=core.at(i-1);
      return Math.atan2(a-x,y-b);
    });
    for(const [i,[x,y]] of core.entries())
      path.arc(x,y,r,normals[i],normals[(i+1)%core.length]);
    path.closePath();
    return path;
  }
  return null; // smaller than a texel
}

function slag(ctx,w,d,rng,impact){
  const sites=[];
  function cluster(x,y){
    sites.push([x,y]);
    // When the skin breaks it leaves a large remnant and a few small
    // pieces together, with long gaps before the next raft.
    if(rng()<.44)for(let j=0;j<2;j++){
      const a=rng()*Math.PI*2,r=.19+.28*rng(),m=x+r*Math.cos(a),n=y+r*Math.sin(a);
      if(m>.12 && m<w-.12 && n>.12 && n<d-.12)sites.push([m,n]);
    }
  }
  // Fragments on the cold side are closer together and almost touch.
  for(let i=0;i<2;i++){
    for(let x=.35;x<w;x+=.39+1.01*rng())cluster(x,i*d+(i?-1:1)*(.14+.97*rng()));
    for(let y=.6;y<d-.35;y+=.38+1.04*rng())cluster(i*w+(i?-1:1)*(.14+.97*rng()),y);
  }
  for(let i=0;i<w*d*.82;i++){
    const x=.94+rng()*(w-1.88),y=.94+rng()*(d-1.88);
    if(!sites.some(([a,b])=>(a-x)**2+(b-y)**2<.39))sites.push([x,y]);
  }
  for(const [x,y] of sites){
    const edge=Math.min(x,y,w-x,d-y);
    if(edge>1.46&&rng()<.21)continue;
    let shape=[[0,0],[w,0],[w,d],[0,d]];
    for(const [a,b] of sites){
      if(a===x&&b===y)continue;
      shape=clip(shape,a-x,b-y,(a*a+b*b-x*x-y*y)*.5);
    }
    // Shrink the whole polygon about its site so every outline stays
    // convex. A few fragments drift away from the packed, cooler edges.
    const drift=.074*Math.sin(x*2.7+y*.8)+.068*Math.sin(y*2.5+x*.5);
    // A pour clears space at impact and piles the fragments a little
    // closer together along the banks. Quiet pools leave wider gaps.
    const size=Math.min(.99,edge<1.10 ? .55+.43*rng()+drift :
      edge<1.65 ? .40+.29*rng()+drift : .21+.27*rng()) * (impact ? 1 : .945);
    const stone=shape.map(([a,b])=>[x+size*(a-x),y+size*(b-y)]);
    if(impact && stone.some(([a,b])=>(a-impact[0])**2+(b-impact[1])**2<.43))continue;
    const plate=roundPlate(stone,.052+.08*rng());
    if(!plate)continue;
    // Broad planes of oxide. The cut between tones runs across a
    // plate, with no little triangles drawn around its perimeter.
    const theta=rng()*Math.PI*2, u=Math.cos(theta), v=Math.sin(theta);
    function plane(nx,ny,q,colour){
      const cuts=stone.map(([a,b])=>a*nx+b*ny);
      const h=Math.min(...cuts)*(1-q)+Math.max(...cuts)*q;
      const patch=clip(stone,nx,ny,h);
      ctx.beginPath();
      for(const [a,b] of patch)ctx.lineTo(a,b);
      ctx.closePath();ctx.fillStyle=colour;ctx.fill();
    }
    ctx.fillStyle=rng()<.5?'#5c3732':'#763b2e';ctx.fill(plate);
    ctx.save();ctx.clip(plate);
    plane(u,v,.27+.36*rng(),rng()<.5?'#35202a':'#40242a');
    if(rng()<.76)plane(-u-.51*v,-v+.51*u,.14+.21*rng(),rng()<.5?'#a24c1d':'#833721');
    ctx.restore();
    // The thin hot lip is brightest towards the moving metal.
    const dx=.5-x/w,dy=.5-y/d;
    const rim=ctx.createLinearGradient(x-dx,y-dy,x+dx,y+dy);
    rim.addColorStop(0,'#ce4115');rim.addColorStop(1,'#ffe066');
    ctx.lineWidth=.018+.024*rng();ctx.strokeStyle=rim;ctx.stroke(plate);
  }
}

// Paint once, in metres. Blue holds the gold accents and alpha is spare.
// The shader advects this single filtered field a few centimetres.
function paint(scene,b,impact,seed){
  const {w,d}=b;
  let state=(Math.abs(Math.trunc(b.x*719+b.y*5381+b.r*11+seed*629))%2147483646)+1;
  const rng=()=>(state=state*48271%2147483647)/2147483647;
  const W=Math.ceil(w*52),D=Math.ceil(d*52);
  const surface=new OffscreenCanvas(W,D),ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.scale(W/w,D/d);
  ctx.fillStyle='#ff8926';ctx.fillRect(0,0,w,d);
  for(let i=0;i<w*d*.55;i++){
    const x=w*rng(),y=d*rng(),r=.68+2.6*rng(),g=ctx.createRadialGradient(x,y,0,x,y,r);
    const tone=['255,202,73','251,91,16','248,59,12','255,227,94'][i%4];
    g.addColorStop(0,'rgba('+tone+',.80)');g.addColorStop(1,'rgba('+tone+',0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  // Tapered strokes across the moving skin. Neighbouring strokes share
  // a direction but do not form repeated stripes down the length.
  for(let i=0;i<w*d*1.35;i++){
    const x=w*rng(),y=d*rng(),len=.24+rng()*1.42;
    ctx.save();ctx.translate(x,y);
    ctx.rotate((w<d?Math.PI/2:0)+.72*Math.sin(x+y*.78)+.35*rng());
    const r=.022+.18*rng(),a=len*(rng()-.5)*.49;
    ctx.beginPath();ctx.moveTo(-len,0);
    ctx.bezierCurveTo(-len*.34,a,len*.55,a+.11,len,0);
    ctx.bezierCurveTo(len*.42,a-.03,0,a-r,-len,0);
    ctx.fillStyle=['#ffe761ac','#ffe9736f','#eb55135e','#f873206e'][i%4];ctx.fill();
    ctx.restore();
  }
  if(impact){
    const [x,y]=impact,fan=ctx.createRadialGradient(x,y,.10,x,y,1.63);
    fan.addColorStop(0,'#ffec8b');fan.addColorStop(.31,'#ffb234e6');fan.addColorStop(1,'#ec4d0700');
    ctx.fillStyle=fan;ctx.fillRect(x-1.7,y-1.7,3.4,3.4);
    for(let i=0;i<8;i++){
      const a=rng()*Math.PI*2,r=.42+.85*rng(),d=.55+1.22*rng();
      ctx.beginPath();ctx.ellipse(x,y,r,.79*r,a,0,d);
      ctx.ellipse(x,y,r+.04,.825*r,a,d,0,true);
      ctx.fillStyle=i%2?'#ffeb8bb4':'#e66621a7';ctx.fill();
    }
  }
  slag(ctx,w,d,rng,impact);
  const pixels=ctx.getImageData(0,0,W,D).data;
  const t=RawTexture.CreateRGBATexture(new Uint8Array(pixels.buffer),W,D,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=4;
  t.name='bath-'+b.r+'-'+b.x+'-'+b.y;
  return t;
}

export function beds({scene,mat,at,rooms,seed,add}){
  const {baths,embers}=splitBaths(at.gember??[],rooms,at.kerbc??[]);
  for(const [i,b] of baths.entries()){
    const x=b.w/2,z=b.d/2,v=new VertexData();
    v.positions=[-x,0,-z,x,0,-z,x,0,z,-x,0,z];
    v.normals=[0,1,0,0,1,0,0,1,0,0,1,0];v.indices=[0,2,1,0,3,2];
    v.uvs=[0,0,1,0,1,1,0,1];v.colors=[];
    const p=at.cpour?.find(e=>e.r===b.r&&Math.abs(e.x-b.x)<x&&Math.abs(e.y-b.y)<z);
    const impact=p?[x+p.x-b.x+1.65*Math.sin(p.a)*p.s,z+b.y-p.y+1.65*Math.cos(p.a)*p.s]:null;
    for(let j=0;j<4;j++)v.colors.push(1/b.w,1/b.d,0,0);
    const surface=paint(scene,b,impact,seed);
    add('bath'+i,[b],v,mat('bath'+i,['PLANT','TEX','BATH'],{tAlb:surface}));
  }
  return embers;
}
